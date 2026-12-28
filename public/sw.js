// 서비스워커: (1)백그라운드 푸시 알림 (2)network-first로 항상 최신 앱 서빙 + 자동 갱신.
//  ★버전 문자열을 바꾸면 브라우저가 이 파일의 변경을 감지해 새 SW를 설치→활성화한다.
const SW_VERSION = 'v16-news';
const SHELL_CACHE = 'rh-shell-v5';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (e) => e.waitUntil((async () => {
  // 옛 셸 캐시 정리.
  try {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== SHELL_CACHE).map((k) => caches.delete(k)));
  } catch {}
  await self.clients.claim();
  // ★강제 새로고침(w.navigate) 제거 — network-first라 앱을 열 때마다(콜드 스타트) 이미 최신 코드를 받으므로
  //  불필요했고, 오히려 '로그인 화면 → 곧바로 재로딩'의 이중 로딩을 유발했다(테스터 링크 포함 모든 진입).
  //  열려 있던 PWA는 다음에 다시 열 때 network-first로 자연히 최신 코드로 갱신된다.
})()));

// network-first: 문서(HTML)·스크립트·스타일은 항상 서버에 물어본다.
//  ★'no-store'가 아니라 'no-cache'다. 둘 다 매번 서버에 묻지만 결과가 다르다.
//   no-store  = 캐시를 아예 안 쓴다 → 안 바뀌었어도 745KB를 통째로 다시 받는다.
//   no-cache  = 캐시를 쓰되 반드시 확인한다 → 안 바뀌었으면 304(본문 0바이트)로 끝난다.
//   '항상 최신'은 그대로고, 앱을 두 번째 열 때부터 받는 양만 사라진다.
//  네트워크 실패 시에만 마지막으로 받은 셸 캐시로 폴백(오프라인 최소 동작).
//  /api/* 는 SW가 관여하지 않는다(OAuth 리다이렉트·로그인 흐름을 그대로 통과).
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch { return; }
  if (url.origin !== location.origin) return;         // 외부(구글 OAuth 등)는 그대로
  if (url.pathname.startsWith('/api/')) return;        // API는 관여 안 함
  const isDoc = req.mode === 'navigate';
  const isAsset = /\.(js|css|webmanifest)$/.test(url.pathname);
  if (!isDoc && !isAsset) return;                      // 이미지 등은 브라우저 기본 처리
  event.respondWith(
    fetch(req, { cache: 'no-cache' })
      .then((res) => {
        try { const clone = res.clone(); caches.open(SHELL_CACHE).then((c) => c.put(req, clone)).catch(() => {}); } catch {}
        return res;
      })
      .catch(() => caches.match(req))
  );
});

// 알림 중요도별 진동 패턴 — 카톡처럼 중요한 알림은 길고 세게 울린다.
const VIBRATE = {
  high:   [600, 150, 600, 150, 900],
  check:  [400, 150, 400],
  normal: [300, 150, 300],
};

self.addEventListener('push', (event) => {
  let data = { title: '리버힐 알림', body: '새 소식이 있습니다.', url: '/', level: 'normal', badge: '/badge-flag.png' };
  try { if (event.data) data = { ...data, ...event.data.json() }; } catch {}
  const level = data.level || 'normal';
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: '/icon-192.png',
      badge: data.badge || '/badge-flag.png',
      data: { url: data.url },
      vibrate: VIBRATE[level] || VIBRATE.normal,
      requireInteraction: level === 'high',
      tag: data.tag || 'riverhill',
      renotify: true,
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  // 브리핑 알림(12/20)은 ?brief=1 로 열어 홈보다 먼저 브리핑. 다른 알림은 예전 그대로 앱 첫 화면
  const u = (event.notification.data && event.notification.data.url) || '';
  const appUrl = /[?&]news=1(?:&|$)/.test(u) ? new URL('?news=1', self.registration.scope).href :
    /[?&]brief=1/.test(u) ? new URL('?brief=1', self.registration.scope).href : self.registration.scope;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((wins) => {
      for (const w of wins) {
        if ('focus' in w) { w.navigate?.(appUrl); return w.focus(); }
      }
      return self.clients.openWindow(appUrl);
    })
  );
});
