// 리버힐 캐디 PWA — 확정 시안(행동 진행 보드)에 실데이터를 물린다.
// 화면/스타일은 sandbox/hybrid-prototypes.html(HYBRID 02)을 그대로 이식한 index.html을 따른다.
const $ = (id) => document.getElementById(id);
const WD = ['일', '월', '화', '수', '목', '금', '토'];

let swReg = null;
let lastToday = null;
// 홈 '전체 배치표' 단추 작은 글씨 — 단부제 날은 '1·2부 보기'가 아니라 '단부제 보기'(12/14 사용자 지시)
function syncAllBoardLabel(t) {
  const b = document.getElementById('hwAllBoard'); if (!b) return;
  const ts = b.querySelector('.ts'); const w = (t && t.danbu) ? '단부제 보기' : '1·2부 보기';
  if (ts && ts.textContent !== w) ts.textContent = w;
  b.setAttribute('aria-label', `전체 배치표 — ${w}`);
}
// ★단부제 날 — 그날 부가 하나뿐이라 'N부'가 아니라 '단부제'라고 부른다(12/14 사용자 지적).
//  dan 을 주면 그 값(전체 순번표의 판마다 서버가 단다), 안 주면 지금 보고 있는 그날(lastToday.danbu).
function buName(p, dan) { const on = dan === undefined ? !!(lastToday && lastToday.danbu) : !!dan; return on ? '단부제' : `${p}부`; }
let todayOk = false;

/* ── 시간 유틸(폰 로컬시각 = KST) ── */
const toMin = (hhmm) => { const m = String(hhmm || '').match(/(\d{1,2}):(\d{2})/); return m ? +m[1] * 60 + +m[2] : null; };
const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const hhmm = (min) => { const v = ((min % 1440) + 1440) % 1440; return `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`; };
const gap = (m) => m <= 0 ? '지금' : m < 60 ? `${m}분 남음` : (m % 60 ? `${Math.floor(m / 60)}시간 ${m % 60}분 남음` : `${Math.floor(m / 60)}시간 남음`);
function timeAgo(ts) {
  if (!ts) return '';
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 60) return '방금 전';
  if (s < 3600) return Math.floor(s / 60) + '분 전';
  if (s < 86400) return Math.floor(s / 3600) + '시간 전';
  return Math.floor(s / 86400) + '일 전';
}
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const postJSON = (url, body) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then((r) => r.json());

/* ── 헤더 날짜·시각 ── */
function tickDate() {
  const d = new Date();
  $('date').textContent = `${d.getMonth() + 1}월 ${d.getDate()}일 ${WD[d.getDay()]}요일 · ${hhmm(d.getHours() * 60 + d.getMinutes())}`;
}

/* ── 뷰 전환(홈이 허브 · 하단 탭바 없음) ── */
// Only foreground navigations own the mascot. Polling and cached refreshes stay quiet.
const DidiWait = (() => {
  let stop = null;
  function cancel() {
    if (stop) stop(true);
  }
  function begin(label, slot = null) {
    cancel();
    let node, expiry;
    const timer = setTimeout(() => {
      if (document.hidden || (slot && (!slot.isConnected || slot.closest('[hidden]')))) return;
      if (!slot && document.querySelector('.ov:not([hidden]), #mpgOv:not([hidden]), #bfOv:not([hidden])')) return;
      const mascot = document.querySelector('#splash .ldg-mascot');
      if (!mascot) return;
      node = document.createElement('div');
      node.className = slot ? 'ldg-in' : 'ldg-chip';
      node.setAttribute('role', 'status');
      const text = document.createElement('span');
      text.textContent = label;
      node.append(mascot.cloneNode(true), text);
      if (slot) slot.appendChild(node);
      else document.body.appendChild(node);
      // A stalled request must never trap the user or animate forever.
      expiry = setTimeout(() => {
        if (slot && node.isConnected) node.replaceWith('평소보다 오래 걸려요. 연결 상태를 확인해 주세요.');
        finish(true);
      }, 12000);
    }, 220);
    function finish(immediate) {
      if (stop !== finish) return;
      stop = null;
      clearTimeout(timer);
      clearTimeout(expiry);
      if (!node) return;
      if (immediate || slot || !node.isConnected) node.remove();
      else {
        node.classList.add('ldg-end');
        setTimeout(() => node.remove(), 160);
      }
    }
    stop = finish;
    return () => finish(false);
  }
  function track(task, label, slot) {
    const done = begin(label, slot);
    task.then(done, done);
    return task;
  }
  return { begin, track, cancel };
})();


const VIEWS = ['today', 'board', 'cart', 'worklog', 'settle', 'request', 'didi'];
let curView = 'today';
const _boxFxDone = new Set();   // 박스 스태거는 뷰별 최초 1회만(이후엔 가벼운 방향 슬라이드)
let _viewPushed = false;        // 홈 위에 뷰 한 칸만 쌓는다 → 뒤로가기 한 번이면 언제나 홈
let _homeBack = false;          // 홈 탭이 쌓아둔 칸을 회수하는 중(back()은 비동기라 표시해 둔다)
function showView(name, opts = {}) {
  DidiWait.cancel();
  if (!VIEWS.includes(name)) name = 'today';
  if (name !== 'cart' && $('rcFindSheet')?.open) rcCloseFind();
  // 정산을 떠나기 전에 팁을 보낸다 — 안 보내고 나가면 다시 들어올 때 서버값이 화면을 덮는다.
  if (curView === 'settle' && name !== 'settle') {
    if ($('lgAnalysisSheet')?.open) $('lgAnalysisSheet').close();
    if ($('lgModal')?.open) $('lgModal').close();
    if (lgDocPeriod==='year') lgChoosePeriod('month');
    if ($('lbBook')?.open) $('lbBook').close();
    ++lbMove; ++lbRequest; lbPending=null;
    if (lbPreview!==null) { lbPreview=null; refreshLgHero(); }
    try { if (lgOpenDate) lgCommitTip(lgOpenDate); lgFlushTips(); } catch { /* 무해 */ } }
  // 바로가기가 깔아둔 바닥은 탭을 옮기는 순간 걷는다 — 안 그러면 다시 돌아왔을 때 빈 공간만 남는다.
  //  (바로가기는 showView 뒤에 다시 깔므로 여기서 지워도 안전하다.)
  if (typeof dropScrollPad === 'function') dropScrollPad();
  // 탭 순서 기준 방향성 슬라이드: 오른쪽 탭으로 가면 오른쪽에서, 왼쪽 탭이면 왼쪽에서 들어옴.
  const from = VIEWS.indexOf(curView), to = VIEWS.indexOf(name);
  // 잔류 애니 클래스는 매 전환마다 전부 제거 → 뷰 재표시(hidden→display) 때 애니가 재시작되는 걸 원천 차단.
  VIEWS.forEach((v) => {
    const vw = $('view-' + v);
    vw.hidden = v !== name;
    vw.classList.remove('slide-l', 'slide-r', 'boxfx');
  });
  if (name !== curView && from >= 0 && to >= 0) {
    const el = $('view-' + name);
    if ((name === 'worklog') && !_boxFxDone.has(name)) {
      _boxFxDone.add(name);
      boxFx(el);                               // 최초 진입 1회: 카드 박스들이 순서대로 부드럽게 올라옴
    } else {
      const dir = to > from ? 'slide-r' : 'slide-l';         // 재방문·기타 탭: 가벼운 방향 슬라이드
      el.classList.add(dir);
      // 애니 끝나면 클래스 제거 → #view-cart가 애니 타깃으로 남지 않게(fixed 팝업이 뷰에 갇히는 것 방지)
      el.onanimationend = e => { if (e.target === el) { el.classList.remove(dir); el.onanimationend = null; } };
    }
  }
  curView = name;
  if (!opts.noHist) syncViewHistory(name);
  if (name !== 'didi') gwSeen(name === 'worklog' ? 'journal' : name);
  // ★근무 기록·라운드 점검도 같은 원칙 — 첫 진입만 그리고, 재진입은 조용히 확인만(바뀌면 갱신).
  if (name === 'worklog') { if (jCache.year == null) DidiWait.track(loadJournal(), '근무 기록을 보고 있어요'); else loadJournal(jViewY, { quiet: true }); }
  if (name === 'cart') { if (!ccDate) DidiWait.track(loadCartCheck(), '점검표를 준비해요'); else loadCartCheck(undefined, { quiet: true }); }
  if (name === 'request') {
    const task = loadRequests();
    if (rqState.ready === null) DidiWait.track(task, '신청 내역을 확인해요');
  }
  // ★달력에도 신청 배지가 뜬다 — 그 자료를 여기서도 받아 둔다.
  //  신청 화면을 먼저 봐야만 달력에 뜨면, 내가 낸 것을 내 달력에서 못 보는 셈이 된다.
  if (name === 'worklog' && rqState.ready === null) loadRequests();
  // ★정산 재진입은 '아무 일도 일어나지 않아야' 한다. 뷰는 display:none 으로 숨겨질 뿐 DOM이 그대로
  //  남아 있는데, 들어올 때마다 통째로 다시 그리고 금액을 0부터 세고 페이드인까지 돌려서
  //  '페이지를 새로 불러오는' 느낌이 났다(사용자 지적: "들어갈 때마다"). 첫 진입만 그렇게 하고,
  //  그 뒤엔 이미 그려진 화면을 그대로 두고 뒤에서 조용히 갱신 — 바뀐 게 있을 때만 화면을 손댄다.
  if (name === 'settle') {
    if (!lgData) { lgEnterNext = true; DidiWait.track(loadLedger(), '정산표를 준비해요', $('lgList')); }
    else loadLedger({ quiet: true });
  }
  // 홈 진입마다 위젯 갱신 — 다른 탭에서 카트 번호·팁·지출을 바꾸고 돌아와도 숫자가 어긋나지 않게.
  //  (가벼운 로컬 JSON 읽기 2건. curView는 위에서 이미 name으로 바뀌어 '이전 뷰' 비교는 못 쓴다.)
  if (name === 'today') loadHomeWidgets();
  // 배치표 탭: 날씨 하늘 백드롭 켜고 전체 순번표 렌더. 나갈 땐 백드롭·밤클래스 해제.
  document.body.classList.toggle('on-board', name === 'board');
  // 라운드 점검·근무 기록·정산: 상단바(알림·햄버거) 숨겨 공간 확보(오늘·배치표는 유지).
  document.body.classList.toggle('no-top', ['cart','worklog','settle','request','didi'].includes(name));
  document.body.classList.toggle('on-accounting', name === 'settle');
  document.body.classList.toggle('on-return', name === 'cart');
  document.body.classList.toggle('on-journal', name === 'worklog');
  document.body.classList.toggle('on-didi', name === 'didi');
  // ★옆 부 순번표는 배치표 탭에 들어올 때만 받아온다(홈·정산엔 불필요). 도착하면 loadBoards가 다시 그린다.
  if (name === 'board') {
    boardPrevOn = false;
    const boards = loadBoards();
    if (!boardRounds().length) DidiWait.track(boards, '배치표를 확인해요');
    boardActiveIdx = boardFocusIdx(); renderFullBoard(); applyBoardSky();
  }
  else document.body.classList.remove('sky-night');
  // 앱 셸: 스크롤 컨테이너는 body가 아니라 main → 탭 전환 시 main을 맨 위로.
  const _sc = document.querySelector('main');
  if (_sc) _sc.scrollTo(0, 0); else window.scrollTo(0, 0);
  // 홈이 허브 — 홈에서는 되돌이 단추를 감춘다.
  document.body.classList.toggle('has-vback', name !== 'today' && name !== 'didi' && name !== 'worklog' && name !== 'settle' && name !== 'cart');
  if (from !== to && (VIEWS[from] === 'didi' || name === 'didi'))
    $('view-didi').dispatchEvent(new Event('didi-view'));
}
// 근무 기록·정산: 상단 카드 블록들이 순서대로(스태거) 부드럽게 올라오는 등장 모션(뷰별 최초 1회).
//  잔류 클래스 제거는 showView가 매 전환마다 처리 → 여기선 부여만.
function boxFx(view) {
  const items = view.querySelectorAll(':scope > .sect, :scope > .hero, :scope > .lg-seg, :scope > .lg-pager, :scope > #lgList');
  items.forEach((el, i) => el.style.setProperty('--bi', i));
  view.classList.add('boxfx');
}
/* ── 뷰 전환과 '뒤로가기' ──
   홈이 바닥이고, 그 위에 뷰를 한 칸만 쌓는다(탭끼리 이동은 갈아끼우기). 그래서 어느 탭에 있든
   뒤로가기 한 번이면 홈, 홈에서 한 번 더 누르면 앱이 닫힌다 — 탭을 여러 번 옮겨 다녀도 스택이 깊어지지 않는다.
   ★뒤로가기 버튼이 없는 아이폰: 왼쪽 위 '홈' 단추가 언제나 한 번이고, 팝업은 저마다 ‹ 버튼을 갖는다.
     홈 화면에 설치한 경우엔 왼쪽 가장자리에서 쓸어넘기는 동작이 이 뒤로가기를 그대로 탄다
     (예전엔 그게 '앱 종료'였는데, 이제 '홈으로'가 된다). */
function syncViewHistory(name) {
  const url = '#' + name;
  if (name === 'today') {
    if (_viewPushed) { _viewPushed = false; _homeBack = true; history.back(); }   // 쌓아둔 칸 회수
    else if (location.hash !== url) history.replaceState({ v: 'today' }, '', url);
    return;
  }
  if (_viewPushed) history.replaceState({ v: name }, '', url);                    // 탭끼리 이동 — 깊이 1 유지
  else { history.pushState({ v: name }, '', url); _viewPushed = true; }
}
function onViewPop(e) {
  const st = e.state || null;
  // ★성장 공간이 열려 있으면 뒤로가기는 그것부터 닫는다 — 안 그러면 뒤에서 탭만 바뀌고 화면은 덮인 채 남는다.
  { const g = document.getElementById('growOv'); if (g && g.classList.contains('on')) { gwPushed = false; gwCloseUI(); return; } }
  if (st && (st.ov || st.mnu || st.mpg || st.set || st.rcgal || st.cn || st.didi)) return;        // 팝업이 쌓은 칸 — 각자의 리스너가 닫는다
  if (_homeBack) {                                                  // 홈 탭이 회수하려던 칸이 이제 돌아왔다
    _homeBack = false;
    if (curView !== 'today') { syncViewHistory(curView); return; }  // 그새 다른 탭을 눌렀다면 그 탭을 다시 쌓는다
  }
  const v = (st && st.v) || 'today';
  _viewPushed = !!(st && st.v && st.v !== 'today');
  if (v !== curView) showView(v, { noHist: true });
}
function initNav() {
  { const vb = document.getElementById('vbackBtn'); if (vb) vb.onclick = () => showView('today'); }
  // 뒤로가기로 해시가 바뀐 경우엔 popstate가 이미 뷰를 맞춰놨다 — 그때는 다시 그리지 않는다.
  window.addEventListener('hashchange', () => { const h = location.hash.slice(1) || 'today'; if (h !== curView) showView(h); });
  window.addEventListener('popstate', onViewPop);
  // ★히스토리의 바닥은 언제나 홈 — #board 링크로 열어도 뒤로가기 한 번이면 홈으로 온다.
  const start = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'today';
  history.replaceState({ v: 'today' }, '', '#today');
  showView(start);
}

/* ── 플랫폼 감지 + 설치 안내(iOS 사파리 전용 / 안드로이드 설치버튼) ── */
function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}
function iosInfo() {
  const ua = navigator.userAgent || '';
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isSafari = isIOS && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|mercury/i.test(ua);
  return { isIOS, isSafari };
}
// iOS 공유 아이콘(네모+위화살표) 인라인 SVG — 사파리 안내 문구에 그대로 삽입.
const SHARE_SVG = '<span class="ib-share"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3"/><path d="M8 7l4-4 4 4"/><path d="M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7"/></svg></span>';
// ── 이모지 대체용 인라인 SVG(스트로크·currentColor). 크기는 .eic 등 CSS로. ──
const svgIc = (p, sw = 2) => `<svg class="eic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const BELL_SVG = svgIc('<path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>');
const CLOCK_SVG = svgIc('<circle cx="12" cy="12" r="9"/><path d="M12 7.5V12l3 2"/>');
const CHECK_SVG = svgIc('<polyline points="4 12 10 18 20 6"/>', 3);
const WARN_SVG = svgIc('<path d="M12 3.2 1.8 20.8h20.4z"/><path d="M12 9.5v5"/><path d="M12 17.6h.01"/>');
const CAM_SVG = svgIc('<path d="M4 8.5h3l1.3-1.8h7.4L17 8.5h3v9.5H4z"/><circle cx="12" cy="13" r="3"/>', 1.9);
const FLAG_SVG = svgIc('<path d="M6 21V4"/><path d="M6 5h11l-2.2 3.1L17 11.4H6"/>');
const HOUSE_SVG = svgIc('<path d="M4 11 12 4l8 7"/><path d="M6 10.2V19h12v-8.8"/>');
const PIN_SVG = svgIc('<path d="M12 21s-6.3-5.7-6.3-10.4a6.3 6.3 0 0 1 12.6 0C18.3 15.3 12 21 12 21z"/><circle cx="12" cy="10.4" r="2.2"/>');
const COFFEE_SVG = svgIc('<path d="M4 9h13v5a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z"/><path d="M17 10h2.4a2.4 2.4 0 0 1 0 4.8H17"/><path d="M8 3v2.4M12 3v2.4"/>');
const REFRESH_SVG = svgIc('<path d="M20.5 12a8.5 8.5 0 1 1-2.4-6"/><path d="M20.5 4v5h-5"/>');
let deferredInstall = null;
function initInstallPrompt() {
  const bar = $('installBar'), txt = $('installText'), cta = $('installCta'), x = $('installClose');
  if (!bar || isStandalone()) return;                           // 이미 설치돼 실행 중이면 안내 불필요
  if (sessionStorage.getItem('installDismissed')) return;       // 이번 세션에 닫았으면 조용히
  const show = () => { bar.hidden = false; const px = bar.offsetHeight + 'px'; document.body.style.paddingTop = px; document.body.style.setProperty('--ibh', px); };
  x.onclick = () => { bar.hidden = true; document.body.style.paddingTop = ''; document.body.style.removeProperty('--ibh'); sessionStorage.setItem('installDismissed', '1'); };

  const { isIOS, isSafari } = iosInfo();
  if (isIOS && !isSafari) {
    txt.innerHTML = '아이폰은 <b>사파리(Safari)</b>로 열어야 앱 설치·알림이 됩니다. 이 주소를 사파리로 열어주세요.';
    cta.hidden = true; show(); return;
  }
  if (isIOS && isSafari) {
    txt.innerHTML = `앱으로 설치하고 <b>알림</b>을 받으려면: 아래 <b>공유</b> ${SHARE_SVG} 를 누르고 <b>‘홈 화면에 추가’</b>. 알림은 설치 후에만 옵니다.`;
    cta.hidden = true; show(); return;
  }
  // 안드로이드/데스크톱 크롬: beforeinstallprompt 가 뜨면 '설치' 버튼 노출.
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); deferredInstall = e;
    txt.innerHTML = '홈 화면에 <b>앱으로 설치</b>하면 더 편하고 알림도 잘 와요.';
    cta.hidden = false; show();
  });
  cta.onclick = async () => {
    if (!deferredInstall) return;
    deferredInstall.prompt();
    try { await deferredInstall.userChoice; } catch {}
    deferredInstall = null; bar.hidden = true; document.body.style.paddingTop = ''; document.body.style.removeProperty('--ibh');
  };
  window.addEventListener('appinstalled', () => { bar.hidden = true; document.body.style.paddingTop = ''; document.body.style.removeProperty('--ibh'); });
}

/* ── 서비스워커 + 알림 구독(자가복구) ── */
function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64); const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}
async function registerSW() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return null;
  try {
    swReg = await navigator.serviceWorker.register('/sw.js');
    try { await swReg.update(); } catch {}   // 접속할 때마다 SW 최신화 — 오래된 SW로 인한 알림 오류(중복 tag·구 badge) 방지
  } catch { swReg = null; }
  return swReg;
}
async function healSubscription() {
  try {
    if (!swReg) return;
    const sub = await swReg.pushManager.getSubscription();
    if (sub) await fetch('/api/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(sub) });
  } catch {}
}
// 알림 구독 켜기 — 계정 팝업의 버튼 또는 '첫 방문 자동 요청'에서 호출. (msg/btn 없어도 안전)
async function enableNotifications(btnId, msgId) {
  const btn = $(btnId || 'ovEnableBtn'), msg = $(msgId || 'ovEnableMsg');
  try {
    if (btn) btn.disabled = true;
    if (msg) msg.textContent = '';
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      const { isIOS } = iosInfo();
      if (msg) msg.textContent = (isIOS && !isStandalone())
        ? '아이폰은 홈 화면에 설치한 뒤, 설치된 앱에서 알림을 켜주세요.'
        : '이 브라우저는 웹푸시를 지원하지 않아요(안드로이드 크롬 권장).';
      if (btn) btn.disabled = false; return;
    }
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { if (msg) msg.textContent = '알림이 꺼져 있어요. 기기 설정에서 이 앱 알림을 허용할 수 있어요.'; await updateNotifyButton(); return; }
    if (!swReg) await registerSW();
    const { vapidPublicKey } = await (await fetch('/api/config')).json();
    const sub = await swReg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(vapidPublicKey) });
    await fetch('/api/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(sub) });
    await refreshPushHealth();
    if (msg) msg.textContent = '알림이 켜졌어요. 승인되면 바로 알려드릴게요.';
    if (btn) { btn.disabled = true; btn.className = 'ov-notify on'; btn.textContent = '알림 켜짐'; }
  } catch (e) { if (msg) msg.textContent = '알림 켜기 실패: ' + e.message; if (btn) btn.disabled = false; }
}

// 계정 팝업의 알림 버튼 상태 갱신(켜기 / 켜짐 / 차단됨 / 설치필요).
async function updateNotifyButton() {
  const btn = $('ovEnableBtn'), msg = $('ovEnableMsg');
  if (!btn) return;
  if (msg && Notification.permission !== 'denied') msg.textContent = '';
  const supported = ('serviceWorker' in navigator) && ('PushManager' in window) && ('Notification' in window);
  const { isIOS } = iosInfo();
  if (!supported) {
    if (isIOS && !isStandalone()) { btn.hidden = false; btn.disabled = true; btn.className = 'ov-notify on'; btn.textContent = '설치 후 알림 가능'; }
    else { btn.hidden = true; }
    return;
  }
  if (Notification.permission === 'denied') {
    btn.hidden = false; btn.disabled = true; btn.className = 'ov-notify on'; btn.textContent = '알림 차단됨';
    if (msg) msg.textContent = '기기 설정에서 이 앱 알림을 허용해주세요.'; return;
  }
  let sub = null; try { sub = swReg && await swReg.pushManager.getSubscription(); } catch {}
  if (Notification.permission === 'granted' && sub) { btn.hidden = false; btn.disabled = true; btn.className = 'ov-notify on'; btn.textContent = '알림 켜짐'; }
  else { btn.hidden = false; btn.disabled = false; btn.className = 'ov-notify'; btn.textContent = '알림 켜기'; }
}

let pushSubscribed = false;   // 이 기기 구독 여부(캐시) — 알림유도 카드·텔레메트리에서 사용
async function refreshPushHealth() {
  const el = $('hPush');
  const set = (cls, txt) => { el.className = cls; el.textContent = txt; };
  const supported = ('serviceWorker' in navigator) && ('PushManager' in window) && ('Notification' in window);
  const { isIOS } = iosInfo();
  pushSubscribed = false;
  if (!supported) { set(isIOS && !isStandalone() ? 'warn' : 'bad', isIOS && !isStandalone() ? '● 설치하면 알림 가능' : '● 알림 미지원'); }
  else if (Notification.permission === 'denied') { set('bad', '● 알림 권한 꺼짐'); }
  else {
    let sub = null;
    try { sub = swReg && await swReg.pushManager.getSubscription(); } catch {}
    pushSubscribed = !!sub;
    if (Notification.permission === 'granted' && sub) { set('', ''); healSubscription(); }
    else set('warn', '● 이 폰 알림 꺼짐');
  }
  await updateNotifyButton();
  syncHealthVisibility();
  renderNotifyNudge();
  sendTelemetry();
}

// 오늘 화면 상단 알림 유도 카드 — 알림 미설정 회원에게 기기별 안내로 켜기를 유도(리텐션 핵심).
function renderNotifyNudge() {
  const el = $('notifyNudge'); if (!el) return;
  if (!(meState && meState.authed) || meState.needsOnboarding) { el.hidden = true; return; }
  const supported = ('serviceWorker' in navigator) && ('PushManager' in window) && ('Notification' in window);
  const permGranted = ('Notification' in window) && Notification.permission === 'granted';
  if (permGranted && pushSubscribed) { el.hidden = true; return; }         // 이미 켜짐 → 숨김
  if (sessionStorage.getItem('nudgeDismissed')) { el.hidden = true; return; }
  const { isIOS } = iosInfo();
  let title, body, cta = '';
  if (isIOS && !isStandalone()) {
    title = '아이폰은 설치해야 알림이 와요';
    body = `사파리 아래 <b>공유</b> ${SHARE_SVG} → <b>‘홈 화면에 추가’</b> 로 설치하면, 설치된 앱에서 알림을 켤 수 있어요.`;
  } else if (!supported) {
    title = '이 브라우저는 알림 미지원';
    body = '안드로이드 <b>크롬</b>으로 열면 알림을 받을 수 있어요.';
  } else if (Notification.permission === 'denied') {
    title = '알림이 차단돼 있어요';
    body = '기기 <b>설정 &gt; 이 앱 알림</b>을 허용하면 배정·차례 소식을 받아요.';
  } else {
    title = '알림을 켜야 소식을 받아요';
    body = '근무 배정·내 차례·티오프 변경을 <b>폰으로 바로</b> 알려드려요. 이 앱의 핵심이에요.';
    cta = '알림 켜기';
  }
  el.innerHTML = `<div class="nudge-x" id="nudgeX" role="button" aria-label="닫기">✕</div>`
    + `<div class="nudge-ic">${BELL_SVG}</div>`
    + `<div class="nudge-tx"><b>${title}</b><span>${body}</span></div>`
    + (cta ? `<button class="nudge-cta" id="nudgeCta">${cta}</button>` : '');
  el.hidden = false;
  $('nudgeX').onclick = () => { el.hidden = true; sessionStorage.setItem('nudgeDismissed', '1'); };
  if (cta) $('nudgeCta').onclick = async () => { await enableNotifications(); await refreshPushHealth(); };
}

// 기기·알림 상태 텔레메트리 — iOS/안드 비율·설치·권한·구독 추적(상태 변할 때만 전송).
let _telemetrySig = '';
async function sendTelemetry() {
  try {
    if (!(meState && meState.authed)) return;
    const { isIOS, isSafari } = iosInfo();
    const platform = isIOS ? 'ios' : (/Android/i.test(navigator.userAgent) ? 'android' : 'desktop');
    const perm = ('Notification' in window) ? Notification.permission : 'unsupported';
    const sig = `${platform}|${isStandalone() ? 1 : 0}|${perm}|${pushSubscribed ? 1 : 0}`;
    if (sig === _telemetrySig) return;      // 변화 없으면 재전송 안 함
    _telemetrySig = sig;
    await fetch('/api/telemetry', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ platform, standalone: isStandalone(), perm, subscribed: pushSubscribed, browser: isSafari ? 'safari' : '', ua: (navigator.userAgent || '').slice(0, 180) }) });
  } catch { /* 무시 */ }
}

// 화면 크기 점검 — 앱이 화면을 꽉 채우는지 재서 서버에 남긴다(관리자 모니터에서 봄).
//  12/9 아이폰 홈 화면 앱에서 아래가 비고 잘리던 일 — 누가 어떤 기종을 쓰든 물어보지 않고 알기 위해.
//  화면은 아무것도 안 바뀐다. 값이 바뀔 때만 보낸다(같은 폰·같은 결과면 한 번).
function measureScreen() {
  const b = document.body, de = document.documentElement;
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;' +
    'padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)';
  b.appendChild(probe);
  const cs = getComputedStyle(probe);
  const safeTop = Math.round(parseFloat(cs.paddingTop) || 0), safeBottom = Math.round(parseFloat(cs.paddingBottom) || 0);
  probe.remove();
  const sw = screen.width || 0, sh = screen.height || 0;
  const iw = window.innerWidth || 0, ih = window.innerHeight || 0;
  const portrait = ih >= iw;
  const fullH = portrait ? Math.max(sw, sh) : Math.min(sw, sh);    // 이 방향에서 화면 전체 높이
  const bodyH = Math.round(b.getBoundingClientRect().height);
  const standalone = isStandalone();
  const { isIOS } = iosInfo();
  const m = (navigator.userAgent || '').match(/OS (\d+)[_.](\d+)/);
  // 기준 높이: 아이폰 홈 화면 앱은 화면 전체(상태바까지 앱이 깐다). 안드로이드·그 밖은 시스템 막대를 뺀 창 높이.
  const ref = isIOS ? fullH : ih;
  return {
    platform: isIOS ? 'ios' : (/Android/i.test(navigator.userAgent) ? 'android' : 'desktop'),
    ios: isIOS && m ? `${m[1]}.${m[2]}` : '',
    standalone, portrait,
    screenW: sw, screenH: sh, innerW: iw, innerH: ih,
    vvH: window.visualViewport ? Math.round(window.visualViewport.height) : null,
    bodyH, docH: de.clientHeight || 0, dpr: window.devicePixelRatio || 1,
    safeTop, safeBottom, ref,
    // 홈 화면 앱은 기준 높이를 다 써야 한다 — 모자라는 만큼이 '아래 빈 띠'. 브라우저 안에선 주소창 몫이라 판정 안 함.
    gap: standalone ? ref - bodyH : null,
  };
}
let _screenTimer = null;
function sendScreenCheck(delay = 1500) {
  clearTimeout(_screenTimer);
  _screenTimer = setTimeout(async () => {
    try {
      if (!(meState && meState.authed)) return;
      const s = measureScreen();
      const sig = [s.platform, s.ios, s.standalone ? 1 : 0, s.portrait ? 1 : 0, s.screenW, s.screenH, s.bodyH, s.safeTop, s.safeBottom].join('|');
      let last = '';
      try { last = localStorage.getItem('screenCheckSig') || ''; } catch { /* 저장 안 돼도 보낸다 */ }
      if (sig === last) return;
      const r = await fetch('/api/screen-check', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(s) });
      if (r.ok) { try { localStorage.setItem('screenCheckSig', sig); } catch { /* 무시 */ } }
    } catch { /* 무시 */ }
  }, delay);
}
window.addEventListener('orientationchange', () => sendScreenCheck(1200));

// 설치 후 첫 실행 시 자동으로 알림 허용 요청(1회).
//  · 안드로이드 크롬 등: 앱을 열자마자 즉시 프롬프트를 띄운다.
//  · iOS 등 사용자 제스처가 필요한 환경: 즉시 시도는 조용히 무시되므로 '첫 탭'에 자동 재시도.
function maybeAutoAskNotifications() {
  try {
    if (localStorage.getItem('autoAskedPush')) return;
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return;
    if (Notification.permission !== 'default') return;         // 이미 허용/거부면 안 물음
    const { isIOS } = iosInfo();
    if (isIOS && !isStandalone()) return;                       // iOS는 설치된 앱에서만

    let done = false;
    const finish = () => {
      if (done) return true;
      done = true;
      document.removeEventListener('pointerdown', arm, true);
      localStorage.setItem('autoAskedPush', '1');
      return false;
    };
    const arm = () => { if (finish()) return; enableNotifications(); };   // 첫 탭 폴백
    document.addEventListener('pointerdown', arm, true);

    // 즉시 시도: 프롬프트가 바로 뜨는 환경이면 여기서 끝. 제스처가 필요하면 리스너가 첫 탭을 잡는다.
    (async () => {
      try {
        const perm = await Notification.requestPermission();
        if (perm === 'default') return;                         // 제스처 필요 → 첫 탭 폴백 유지
        if (finish()) return;
        if (perm === 'granted') await enableNotifications();
      } catch { /* 제스처 필요 → 첫 탭 폴백 유지 */ }
    })();
  } catch {}
}

// 감시·알림 표시가 모두 '정상(빈 값)'이면 상태 바 자체를 숨김 — 문제가 있을 때만 노출.
function syncHealthVisibility() {
  const box = $('health'), w = $('hWatch'), p = $('hPush');
  if (!box) return;
  const empty = (!w || !w.textContent.trim()) && (!p || !p.textContent.trim());
  box.style.display = empty ? 'none' : '';
}

/* ── 감시 상태 ── */
async function loadWatchHealth() {
  const el = $('hWatch');
  try {
    const h = await (await fetch('/api/health')).json();
    if (h.alive) { el.className = ''; el.textContent = ''; } // 정상이면 표시 숨김(사용자용) — 문제일 때만 노출
    else { el.className = 'bad'; el.textContent = h.failStreak >= 2 ? '● 감시 오류(쿠키 확인)' : '● 감시 지연'; }
  } catch { el.className = 'warn'; el.textContent = '● 상태 확인 실패'; }
  syncHealthVisibility();
}

/* ── 오늘: 상황판 히어로 + 행동 보드 ── */
// ★테스터 킷(role='tester') — 프로필 버튼에서 고른 회원 기준으로 배치표 대시보드를 본다. 일반 사용자엔 null(무영향).
let testerAsMember = Number(localStorage.getItem('testerAsMember')) || null;
// ★테스터가 회원을 선택해 볼 때 그 회원의 실명(순번 리스트에서 '나'를 찾는 기준). 일반 사용자는 빈 값(자기 프로필 이름 사용).
let _boardOwnerName = '';
// ★폰 화면 대조(12/14) — 홈이 지금 무엇을 그렸는지 서버에 알려, 서버가 보내는 내용과 같은지 감시가 맞춰 본다.
//  옛 앱이 남은 폰·소식을 못 받아 오는 폰은 서버만 보는 감시로는 안 보였다. 고치지는 않는다 — 재기만 한다.
const APP_BUILD = (document.querySelector('meta[name="app-build"]') || {}).content || '';
let _homeShown = null;
function noteHomeShown(t) {
  try {
    const hasRound = Array.isArray(t && t.rounds) && t.rounds.some((r) => r && (r.kind === 'work' || r.kind === 'spare'));
    const title = String(($('heroTitle') || {}).textContent || '').trim().slice(0, 40);
    if (t && t.duty && !hasRound) _homeShown = { kind: 'duty', title };
    else if (!t || t.empty || !t.state) _homeShown = { kind: t && t.stale ? 'stale' : 'empty', title };
    else _homeShown = { kind: 'card', date: String(t.date || ''), status: String(t.state.status || ''), title };
    _homeShown.at = Date.now();
  } catch { _homeShown = null; }
}
// ★새 판본 받기 — 켜 둔 앱(백그라운드에서 돌아온 앱)은 옛 코드를 붙든다. 서버 판본이 바뀌었으면
//  다시 볼 때(또는 홈에서 2분 넘게 손대지 않을 때) 한 번 새로 연다. 쓰는 도중(창·입력)엔 건드리지 않는다.
let _newBuild = '', _lastTouch = Date.now();
['pointerdown', 'keydown'].forEach((ev) => document.addEventListener(ev, () => { _lastTouch = Date.now(); }, { passive: true }));
function noteServerBuild(b, resume) {
  if (!b || !APP_BUILD || b === APP_BUILD) return;
  _newBuild = b;
  // 광장·클립은 홈 위에 열린다. 유튜브 안에서의 터치는 홈의 타이머에 잡히지 않는다.
  // 복귀 직후와 미니플레이어도 보호하고, 닫은 뒤 다음 하트비트에서 갱신을 재검토한다.
  if (document.hidden || $('cn-page')) {
    _lastTouch = Date.now();
    return;
  }
  try { if (sessionStorage.getItem('rlBuild') === b) return; } catch { /* 무해 */ }   // 같은 판본으로 한 번 열었는데도 다르면 더 안 연다(무한 새로고침 방지)
  const ae = document.activeElement;
  const typing = !!(ae && (/^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) || ae.isContentEditable));
  const busy = typing || (typeof ovIsOpen === 'function' && ovIsOpen()) || ($('menuOv') && !$('menuOv').hidden);
  const idleHome = curView === 'today' && !document.body.classList.contains('on-board') && Date.now() - _lastTouch > 120000;
  if (busy || !(resume || idleHome)) return;
  try { sessionStorage.setItem('rlBuild', b); } catch { /* 무해 */ }
  location.reload();
}
async function loadToday() {
  const q = testerAsMember ? ('?asMember=' + testerAsMember) : '';
  try { const t = await (await fetch('/api/today' + q)).json(); lastToday = t; todayOk = true; _boardOwnerName = (testerAsMember && t && t.ownerName) ? t.ownerName : ''; renderToday(t); noteHomeShown(t); syncAllBoardLabel(t); if (document.body.classList.contains('on-board')) renderFullBoard(); }
  catch { if (!todayOk) { $('heroTitle').textContent = '일정을 확인하지 못했어요'; $('heroSub').textContent = '잠시 후 다시 시도합니다.'; } }
  loadWeather();
  loadCheer();
  loadGa();
}
// ── 내일 가배치(맛보기) — 본배치 대시보드 옆 한 장 ──
//  가배치는 카톡에 사진으로만 올라오는 '참고용' 배치표다. 근무 기록·알림·수입에는 절대 안 쓴다 — 이 한 장에만 보인다.
//  서버가 내 이름을 가배치에서 찾았을 때만 card 를 준다(못 찾으면 없음 → 예전 홈과 똑같다).
//  그날 본배치가 반영되면 서버가 그날 가배치를 내린다 → 다음 불러오기에서 이 장이 사라진다.
let gaCard = null, gaPage = 0;
async function loadGa() {
  try { const r = await (await fetch('/api/provisional')).json(); gaCard = r && r.ok && r.card ? r.card : null; } catch { /* 못 받으면 지난 것 그대로 */ }
  renderGa();
}
function gaGo(p, smooth = true) {
  const pg = $('heroPager'); if (!pg) return;
  gaPage = p;
  pg.scrollTo({ left: p * pg.clientWidth, behavior: smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto' });
  gaSyncSw();
}
// 보고 있는 장의 키에 칸을 맞춘다 — 안 그러면 짧은 장 밑에 빈 자리가 생긴다
function gaFit() {
  const pg = $('heroPager'); if (!pg || pg.classList.contains('solo')) { if (pg) pg.style.height = ''; return; }
  const cur = pg.children[gaPage]; if (cur) pg.style.height = (cur.offsetHeight + 20) + 'px';
}
function gaSyncSw() { gaFit(); $('gaSw').querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(Number(b.dataset.p) === gaPage))); }
function renderGa() {
  const c = gaCard, on = !!c;
  $('gaSw').hidden = !on; $('gaPg').hidden = !on; $('heroPager').classList.toggle('solo', !on);
  if (!on) { if (gaPage) gaGo(0, false); return; }
  const spare = c.status === 'spare';
  $('gaHero').classList.toggle('spare', spare);
  $('gaSwD').textContent = c.dateShort || '';
  $('gaDate').textContent = c.dateLabel || '';
  $('gaTitle').textContent = spare ? '대기 예상' : '근무 예상';
  $('gaSub').textContent = spare ? '가배치대로면 대기예요. 앞에서 빠지면 들어갈 수 있어요.' : '가배치대로면 근무예요. 본배치에서 바뀔 수 있어요.';
  const tile = (k, v, u, me) => `<div class="ga-tile${me ? ' me' : ''}"><div class="k">${k}</div><div class="v">${esc(String(v))}${u ? `<small>${u}</small>` : ''}</div></div>`;
  $('gaTiles').innerHTML = tile('부', c.part || '—', '')
    + tile('내 순번', c.pos || '—', c.pos ? '번' : '', true)
    + (spare ? tile('대기', c.spareRank || '—', c.spareRank ? '번째' : '') : tile('티오프', c.tee || '—', c.tee && c.course ? ' ' + c.course : ''));
  // 가배치 순번에서 내 앞뒤 몇 명 — 근무선이 사이에 있으면 줄로 긋는다
  const cut = Number(c.cut) || 0, near = Array.isArray(c.near) ? c.near : [];
  $('gaNear').hidden = !near.length;
  $('gaNear').innerHTML = near.length ? `<div class="ga-near-h">가배치 순번 · 내 앞뒤</div>` + near.map((x, i) => {
    const line = cut && i > 0 && near[i - 1].n <= cut && x.n > cut ? `<div class="ga-cut">근무선 ${cut}번</div>` : '';
    const me = x.n === c.pos;
    return line + `<div class="ga-nr${me ? ' me' : ''}"><span class="n">${x.n}</span><span class="nm">${esc(x.name || '')}</span>${me ? '<span class="me-t">나</span>' : ''}</div>`;
  }).join('') : '';
  $('gaFoot').textContent = `${c.seenAt ? c.seenAt + ' ' : ''}카톡에 올라온 가배치 기준이에요. 본배치가 올라오면 이 화면은 사라져요.`;
  gaFit();
}
function initGa() {
  $('gaSw').onclick = (e) => { const b = e.target.closest('button'); if (b) gaGo(Number(b.dataset.p)); };
  let t = 0;
  $('heroPager').addEventListener('scroll', () => {
    clearTimeout(t);
    t = setTimeout(() => { const pg = $('heroPager'); const p = Math.round(pg.scrollLeft / Math.max(1, pg.clientWidth)); if (p !== gaPage) { gaPage = p; gaSyncSw(); } }, 60);
  }, { passive: true });
  if (window.ResizeObserver) { const ro = new ResizeObserver(() => gaFit()); [...$('heroPager').children].forEach((c) => ro.observe(c)); }
  addEventListener('resize', () => gaGo(gaPage, false));
}
// WMO 코드 → 배경 카테고리 / 한글 설명.
function wmoCategory(code) {
  if (code === 0 || code === 1) return 'clear';
  if (code === 2 || code === 3 || code === 45 || code === 48) return 'cloud';
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
  if ((code >= 71 && code <= 77) || (code >= 85 && code <= 86)) return 'snow';
  if (code >= 95) return 'storm';
  return 'cloud';
}
function wmoDesc(code) {
  const M = { 0: '맑음', 1: '대체로 맑음', 2: '구름 많음', 3: '흐림', 45: '안개', 48: '안개',
    51: '이슬비', 53: '이슬비', 55: '이슬비', 56: '어는 이슬비', 57: '어는 이슬비',
    61: '약한 비', 63: '비', 65: '강한 비', 66: '어는 비', 67: '어는 비',
    71: '약한 눈', 73: '눈', 75: '많은 눈', 77: '싸락눈',
    80: '소나기', 81: '소나기', 82: '강한 소나기', 85: '소나기눈', 86: '소나기눈',
    95: '뇌우', 96: '우박 뇌우', 99: '우박 뇌우' };
  return M[code] || '흐림';
}
// 맑은 밤 하늘: 크레이터 보름달 + 반짝이는 별(달 우상단과 안 겹치게 좌·하단 위주).
function moonStarsHTML() {
  const pts = [[10, 18], [22, 34], [14, 52], [30, 14], [38, 44], [26, 62], [44, 26], [52, 58], [46, 72], [60, 40], [64, 66], [35, 80], [18, 72]];
  let s = '<div class="moon"></div>';
  for (const [x, y] of pts) {
    const dl = (Math.random() * 3).toFixed(2), sz = (2 + Math.random() * 1.8).toFixed(1);
    s += `<span class="star" style="left:${x}%;top:${y}%;width:${sz}px;height:${sz}px;animation-delay:${dl}s"></span>`;
  }
  return s;
}
// 배경 효과 파티클 HTML(비·눈은 무작위 생성). mode: 'day'|'dusk'|'night'.
//  ★노을(dusk): 맑음=흐릿한 해만, 흐림/비/눈/뇌우=떠다니는 구름(c1/c2)+강수(해 없음).
function wxFxHTML(cat, mode) {
  const dusk = mode === 'dusk', day = mode === 'day', dawn = mode === 'dawn';
  const soft = dusk || dawn;   // 노을·일출: 흐릿한 해 + 떠다니는 구름(같은 fx 패턴)
  if (cat === 'clear') {
    if (soft) return '<div class="sun"></div>';                          // 흐릿한 노을·새벽 해(우측 상단)
    return day ? '<div class="rays"></div><div class="sun"></div>' : moonStarsHTML();
  }
  if (cat === 'cloud') return '<div class="cloud c1"></div><div class="cloud c2"></div>';
  let s = '';
  if (cat === 'rain' || cat === 'storm') {
    const clouds = soft ? '<div class="cloud c1"></div><div class="cloud c2"></div>' : '<div class="cloud rc"></div>';
    s += (cat === 'storm' ? '<div class="flash"></div>' : '') + clouds;
    for (let i = 0; i < 42; i++) { const l = Math.random() * 100, d = (0.5 + Math.random() * 0.5).toFixed(2), dl = Math.random().toFixed(2);
      s += `<span class="drop" style="left:${l}%;animation-duration:${d}s;animation-delay:${dl}s"></span>`; }
    return s;
  }
  if (cat === 'snow') {
    if (soft) s += '<div class="cloud c1"></div><div class="cloud c2"></div>';          // 노을·새벽 눈엔 구름 추가(더 흐릿하게)
    for (let i = 0; i < 26; i++) { const l = Math.random() * 100, sz = (8 + Math.random() * 10).toFixed(0), d = (3 + Math.random() * 3).toFixed(2), dl = (Math.random() * 4).toFixed(2);
      s += `<span class="flake" style="left:${l}%;font-size:${sz}px;animation-duration:${d}s;animation-delay:${dl}s"><svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M12 2v20M3.3 7l17.4 10M20.7 7L3.3 17M12 5.5 9.6 3.9M12 5.5l2.4-1.6M12 18.5l-2.4 1.6M12 18.5l2.4 1.6M4.6 8.7 4.9 5.9M4.6 8.7 1.9 8.4M19.4 15.3l.3 2.8M19.4 15.3l2.7.3"/></svg></span>`; }
    return s;
  }
  return '';
}
// ★하늘 모드는 '그날 골프장의 실제 해' 기준 — 고정 시각(새벽5~7·낮7~18·노을18~19)은 여름에만 맞았다.
//  12월 안동은 7:18에 해가 뜨고 17:10에 진다 — 5시 반이면 깜깜한데 화면은 낮이었다(사용자 11/30).
//  일출 ±45분 = 새벽, 일몰 45분 전 ~ 25분 뒤 = 노을, 그 밖 = 밤/낮. 시각은 폰 시간대와 무관하게 한국 시각.
const SKY_LAT = 36.57, SKY_LON = 128.73;   // 안동 리버힐
function sunTimesKST(y, mo, d) {             // → { rise, set } (자정부터 분)
  const N = Math.round((Date.UTC(y, mo, d) - Date.UTC(y, 0, 0)) / 864e5);
  const g = 2 * Math.PI / 365 * (N - 1);
  const eqt = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const lat = SKY_LAT * Math.PI / 180;
  const ha = Math.acos(Math.cos(90.833 * Math.PI / 180) / (Math.cos(lat) * Math.cos(decl)) - Math.tan(lat) * Math.tan(decl)) * 180 / Math.PI;
  const noon = 720 - 4 * SKY_LON - eqt + 540;
  return { rise: noon - 4 * ha, set: noon + 4 * ha };
}
function skyModeNow() {
  const k = new Date(Date.now() + 9 * 3600e3);                 // 한국 시각
  const m = k.getUTCHours() * 60 + k.getUTCMinutes();
  const s = sunTimesKST(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate());
  if (m >= s.rise - 45 && m < s.rise + 45) return 'dawn';
  if (m >= s.set - 45 && m < s.set + 25) return 'dusk';
  if (m >= s.rise + 45 && m < s.set - 45) return 'day';
  return 'night';
}
let lastWxCat = null, lastSkyMode = '';
// 하늘 모드(낮/노을/밤)+날씨를 히어로에 적용. 배경이 바뀌면 부드럽게 크로스페이드.
function applySky(cat, mode) {
  const hero = $('todayHero'), fx = $('wxFx');
  if (!hero || !cat) return;
  const CATS = ['w-clear', 'w-cloud', 'w-rain', 'w-snow', 'w-storm'];
  const changed = (cat !== lastWxCat) || (mode !== lastSkyMode);
  const swap = () => {
    hero.classList.remove(...CATS);
    hero.classList.add('has-wx', 'w-' + cat);
    hero.classList.toggle('wx-night', mode === 'night');
    hero.classList.toggle('wx-dusk', mode === 'dusk');
    hero.classList.toggle('wx-dawn', mode === 'dawn');
    if (fx) fx.innerHTML = wxFxHTML(cat, mode);
  };
  if (changed && lastWxCat) crossfadeSky(hero, swap); else swap();
  lastWxCat = cat; lastSkyMode = mode;
  if (document.body.classList.contains('on-board')) applyBoardSky();   // 배치표 하늘 백드롭도 함께 갱신
}
// 현재 배경을 스냅샷한 오버레이를 덮고 새 배경으로 바꾼 뒤 오버레이를 페이드아웃 → 시간대·날씨 전환이 자연스럽게.
function crossfadeSky(hero, swap) {
  let prevBg = 'none';
  try { prevBg = getComputedStyle(hero).backgroundImage; } catch { /* 무해 */ }
  swap();                                              // 새 배경·효과로 교체(오버레이 아래에서 준비)
  if (!prevBg || prevBg === 'none') return;
  const ov = document.createElement('div');
  ov.className = 'sky-xfade';
  ov.style.backgroundImage = prevBg;                   // 옛 배경 스냅샷
  hero.appendChild(ov);
  requestAnimationFrame(() => requestAnimationFrame(() => { ov.style.opacity = '0'; }));
  setTimeout(() => ov.remove(), 1000);
}
// 앱을 켜둔 채로도 정시 경계에서 낮→노을→밤이 바뀌게(날씨 재요청 없이 모드만 재적용).
function refreshSky() {
  if (!lastWxCat) return;
  const m = skyModeNow();
  if (m !== lastSkyMode) applySky(lastWxCat, m);
}
// 오늘 화면 히어로 대시보드 배경을 '현재 날씨+시각'으로 칠하고, 좌상단에 현재 날씨를 참고 표기.
async function loadWeather() {
  const hero = $('todayHero'), fx = $('wxFx'), ref = $('wxRef');
  if (!hero) return;
  const CATS = ['w-clear', 'w-cloud', 'w-rain', 'w-snow', 'w-storm'];
  try {
    const w = await (await fetch('/api/weather')).json();
    const cur = w && w.ok && w.current;
    if (!cur) { hero.classList.remove('has-wx', 'wx-night', 'wx-dusk', 'wx-dawn', ...CATS); if (fx) fx.innerHTML = ''; if (ref) ref.hidden = true; lastWxCat = null; lastWx = null; return; }
    const cat = wmoCategory(cur.code);
    applySky(cat, skyModeNow());
    if (ref) { ref.innerHTML = `<b>${cur.temp}°</b><em>${esc(wmoDesc(cur.code))}</em><small>강수 ${cur.pop}%</small>`; ref.hidden = false; }
    // 배치표 히어로용 당일 최고/최저·체감(요약은 낮 시간대 창 기준).
    lastWx = { hi: (w.summary && w.summary.hi != null) ? w.summary.hi : null,
               lo: (w.summary && w.summary.lo != null) ? w.summary.lo : null,
               feels: (cur.feels != null ? cur.feels : cur.temp) };
    if (document.body.classList.contains('on-board')) renderFullBoard();
  } catch { /* 실패 시 기존 배경 유지 */ }
}

// ── 응원 한 줄(수호천사 아이/걱정 많은 엄마 · 존댓말) — 히어로 하단 ──
//  서버가 '장면(scene)'별로 문구 풀을 캐시. 여기선 그 풀에서 최근 것 제외하고 하나만 표시.
//  30초 폴링에도 안 깜빡이게: 풀(key)이 바뀔 때만 새로 뽑고, 앱을 다시 열 때(가시성 복귀)만 새 문구로 교체.
const CHEER_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4.8 H20 a2.2 2.2 0 0 1 2.2 2.2 V14 a2.2 2.2 0 0 1-2.2 2.2 H10.5 L6 20 V16.2 H4 a2.2 2.2 0 0 1-2.2-2.2 V7 A2.2 2.2 0 0 1 4 4.8 Z" fill="#8ac6a1"/><path d="M12 8.6 C11.3 7.6, 9.5 7.7, 9.5 9.2 C9.5 10.4, 12 11.9, 12 11.9 C12 11.9, 14.5 10.4, 14.5 9.2 C14.5 7.7, 12.7 7.6, 12 8.6 Z" fill="#fff"/></svg>';
let cheerPool = [], cheerKey = null, cheerShown = false;
async function loadCheer(forcePick = false) {
  const el = $('heroCheer'); if (!el) return;
  let key = null, lines = [];
  try { const r = await (await fetch('/api/cheer')).json(); if (r && r.ok) { key = r.key; lines = Array.isArray(r.lines) ? r.lines : []; } } catch { /* 무시 */ }
  const changed = key !== cheerKey;
  cheerPool = lines; cheerKey = key;
  if (!lines.length) { el.hidden = true; el.innerHTML = ''; cheerShown = false; return; }
  if (changed || forcePick || !cheerShown) pickCheer();
}
function pickCheer() {
  const el = $('heroCheer'); if (!el || !cheerPool.length) return;
  const last = localStorage.getItem('cheerLast') || '';
  let pool = cheerPool.filter((l) => l !== last);
  if (!pool.length) pool = cheerPool;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  localStorage.setItem('cheerLast', pick);
  el.innerHTML = `<span class="ic">${CHEER_ICON}</span><span>${esc(pick)}</span>`;
  el.hidden = false; cheerShown = true;
}
// 앱을 다시 볼 때마다 새 한마디(보는 도중엔 유지).
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  loadCheer(true);
  if (offTitleActive) setOffTitle(nextOffTitle(), true); // 재진입 시 휴무 제목도 새로
});

// 오늘 휴무일 때 히어로 제목 — 10문구 랜덤, 진입/재진입/일정시간마다 아래→위 슬라이드로 교체.
const OFF_TITLES = [
  '오늘은 온전히 당신의 하루예요',
  '잘 달려온 당신에게 주는 쉼표',
  '오늘 코스는 잠시 내려놓아도 돼요',
  '오늘은 페어웨이 대신 쉼표 하나',
  '푹 쉬어요, 그게 오늘 할 일이에요',
  '오늘은 걸음을 멈춰도 되는 날',
  '내일을 위해 잠시 숨 고르는 날',
  '오늘만큼은 당신을 먼저 챙겨요',
  '카트도 캐디백도 오늘은 쉬어가요',
  '수고한 당신, 오늘은 마음껏 쉬어요',
];
const OFF_ROTATE_MS = 300000;  // 5분마다 교체(보는 도중)
let offTitleActive = false, offTitleTimer = null, offTitleCur = '';
function nextOffTitle() {
  const last = offTitleCur || localStorage.getItem('offTitleLast') || '';
  let pool = OFF_TITLES.filter((tt) => tt !== last);
  if (!pool.length) pool = OFF_TITLES;
  return pool[Math.floor(Math.random() * pool.length)];
}
function setOffTitle(text, animate) {
  const el = $('heroTitle'); if (!el) return;
  offTitleCur = text;
  try { localStorage.setItem('offTitleLast', text); } catch (_) {}
  if (!animate || !el.querySelector('.tt')) {
    el.innerHTML = `<span class="tt">${esc(text)}</span>`; return;
  }
  // ★이전 전환이 안 끝나 남은 스트래글러 제거 — 가장 최근 것만 out으로 남긴다(문구가 쌓이던 버그 방지).
  const spans = el.querySelectorAll('.tt');
  for (let i = 0; i < spans.length - 1; i++) spans[i].remove();
  const out = el.querySelector('.tt');
  const inc = document.createElement('span');
  inc.className = 'tt enter';
  inc.textContent = text;
  el.appendChild(inc);
  void inc.offsetWidth;                 // 시작 상태 확정
  out.classList.add('leave');           // 기존 문구: 위로 빠짐
  inc.classList.remove('enter');        // 새 문구: 아래→제자리
  setTimeout(() => { if (out.parentNode) out.remove(); }, 520);
}
function startOffTitle() {
  if (!offTitleActive) { offTitleActive = true; setOffTitle(nextOffTitle(), false); }
  if (!offTitleTimer) {
    offTitleTimer = setInterval(() => {
      if (!document.hidden && offTitleActive) setOffTitle(nextOffTitle(), true);
    }, OFF_ROTATE_MS);
  }
}
function stopOffTitle() {
  offTitleActive = false;
  if (offTitleTimer) { clearInterval(offTitleTimer); offTitleTimer = null; }
}

// 휴무 코스 일러스트 — 카드 바닥까지 꽉 차는 언덕(풀블리드) + 깃발. 하늘은 기존 날씨 배경 재사용.
//  ★깃발: 폴대 쪽(왼쪽)은 고정, 자유단(오른쪽)이 물결치는 SMIL 부드러운 모프(펄럭). 자연스럽고 끊김 없음.
//   '한 사이클 후 정지' 버그는 renderBoard가 이미 뜬 off-course를 다시 안 꽂게 해 해결(SVG를 안 갈아치움 → SMIL 지속).
// 진행파 나부낌 — 폴대(x9) 고정, S자 주름이 폴대→자유단으로 흘러가며 끝단이 뒤늦게 펄럭.
//  전체가 한꺼번에 늘었다 줄었다(고무 느낌) 대신 물결이 지나가도록 24위상을 등속 보간(선형)으로 재생.
//  offwavegen.cjs 산출(XS 9..33, cloth y8~18, 진폭 3.1, 위상 1.9π).
const OFF_WAVE = [
  'M9 8C9.66 8.06 11.66 8.2 12.98 8.33C14.31 8.46 15.59 8.82 16.93 8.8C18.26 8.78 19.67 8.59 20.97 8.22C22.27 7.84 23.49 7 24.73 6.55C25.97 6.11 27.1 5.49 28.43 5.57C29.77 5.65 32.02 6.8 32.73 7.04L32.73 17.04C32.02 16.8 29.77 15.65 28.43 15.57C27.1 15.49 25.97 16.11 24.73 16.55C23.49 17 22.27 17.84 20.97 18.22C19.67 18.59 18.26 18.78 16.93 18.8C15.59 18.82 14.31 18.46 12.98 18.33C11.66 18.2 9.66 18.06 9 18Z',
  'M9 8C9.66 8.04 11.67 8.12 12.99 8.26C14.31 8.41 15.6 8.81 16.92 8.87C18.24 8.92 19.61 8.89 20.92 8.57C22.23 8.25 23.55 7.45 24.8 6.94C26.05 6.43 27.13 5.59 28.41 5.49C29.7 5.38 31.84 6.17 32.53 6.31L32.53 16.31C31.84 16.17 29.7 15.38 28.41 15.49C27.13 15.59 26.05 16.43 24.8 16.94C23.55 17.45 22.23 18.25 20.92 18.57C19.61 18.89 18.24 18.92 16.92 18.87C15.6 18.81 14.31 18.41 12.99 18.26C11.67 18.12 9.66 18.04 9 18Z',
  'M9 8C9.67 8.03 11.67 8.03 12.99 8.18C14.31 8.32 15.6 8.75 16.92 8.87C18.23 8.99 19.55 9.12 20.88 8.88C22.21 8.63 23.63 7.95 24.89 7.4C26.15 6.85 27.19 5.86 28.43 5.57C29.68 5.29 31.7 5.68 32.35 5.7L32.35 15.7C31.7 15.68 29.68 15.29 28.43 15.57C27.19 15.86 26.15 16.85 24.89 17.4C23.63 17.95 22.21 18.63 20.88 18.88C19.55 19.12 18.23 18.99 16.92 18.87C15.6 18.75 14.31 18.32 12.99 18.18C11.67 18.03 9.67 18.03 9 18Z',
  'M9 8C9.67 8.01 11.68 7.95 13 8.08C14.32 8.22 15.62 8.64 16.92 8.82C18.23 8.99 19.5 9.28 20.84 9.13C22.18 8.98 23.71 8.45 24.98 7.9C26.26 7.35 27.28 6.27 28.49 5.82C29.7 5.38 31.6 5.34 32.23 5.24L32.23 15.24C31.6 15.34 29.7 15.38 28.49 15.82C27.28 16.27 26.26 17.35 24.98 17.9C23.71 18.45 22.18 18.98 20.84 19.13C19.5 19.28 18.23 18.99 16.92 18.82C15.62 18.64 14.32 18.22 13 18.08C11.68 17.95 9.67 18.01 9 18Z',
  'M9 8C9.67 8 11.68 7.86 13 7.98C14.32 8.1 15.63 8.49 16.93 8.71C18.24 8.93 19.49 9.35 20.82 9.3C22.15 9.25 23.63 8.92 24.92 8.4C26.22 7.89 27.38 6.8 28.59 6.22C29.79 5.65 31.56 5.18 32.15 4.97L32.15 14.97C31.56 15.18 29.79 15.65 28.59 16.22C27.38 16.8 26.22 17.89 24.92 18.4C23.63 18.92 22.15 19.25 20.82 19.3C19.49 19.35 18.24 18.93 16.93 18.71C15.63 18.49 14.32 18.1 13 17.98C11.68 17.86 9.67 18 9 18Z',
  'M9 8C9.67 7.98 11.67 7.79 12.99 7.88C14.32 7.97 15.65 8.3 16.95 8.55C18.25 8.8 19.49 9.33 20.81 9.39C22.12 9.44 23.52 9.32 24.84 8.88C26.15 8.44 27.49 7.41 28.71 6.74C29.92 6.08 31.56 5.21 32.13 4.9L32.13 14.9C31.56 15.21 29.92 16.08 28.71 16.74C27.49 17.41 26.15 18.44 24.84 18.88C23.52 19.32 22.12 19.44 20.81 19.39C19.49 19.33 18.25 18.8 16.95 18.55C15.65 18.3 14.32 17.97 12.99 17.88C11.67 17.79 9.67 17.98 9 18Z',
  'M9 8C9.66 7.96 11.66 7.73 12.99 7.78C14.32 7.84 15.66 8.09 16.97 8.36C18.27 8.62 19.51 9.22 20.81 9.38C22.11 9.54 23.42 9.64 24.76 9.3C26.1 8.96 27.61 8.06 28.85 7.35C30.08 6.64 31.62 5.43 32.17 5.05L32.17 15.05C31.62 15.43 30.08 16.64 28.85 17.35C27.61 18.06 26.1 18.96 24.76 19.3C23.42 19.64 22.11 19.54 20.81 19.38C19.51 19.22 18.27 18.62 16.97 18.36C15.66 18.09 14.32 17.84 12.99 17.78C11.66 17.73 9.66 17.96 9 18Z',
  'M9 8C9.66 7.95 11.66 7.68 12.99 7.71C14.32 7.73 15.68 7.88 16.99 8.14C18.29 8.4 19.54 9.03 20.82 9.28C22.11 9.53 23.33 9.84 24.7 9.63C26.06 9.42 27.74 8.71 29 8C30.26 7.29 31.73 5.83 32.27 5.4L32.27 15.4C31.73 15.83 30.26 17.29 29 18C27.74 18.71 26.06 19.42 24.7 19.63C23.33 19.84 22.11 19.53 20.82 19.28C19.54 19.03 18.29 18.4 16.99 18.14C15.68 17.88 14.32 17.73 12.99 17.71C11.66 17.68 9.66 17.95 9 18Z',
  'M9 8C9.66 7.94 11.65 7.66 12.98 7.65C14.32 7.63 15.68 7.67 16.99 7.91C18.3 8.15 19.57 8.76 20.85 9.09C22.13 9.41 23.32 9.92 24.65 9.85C25.99 9.78 27.55 9.3 28.85 8.65C30.14 8 31.82 6.38 32.42 5.93L32.42 15.93C31.82 16.38 30.14 18 28.85 18.65C27.55 19.3 25.99 19.78 24.65 19.85C23.32 19.92 22.13 19.41 20.85 19.09C19.57 18.76 18.3 18.15 16.99 17.91C15.68 17.67 14.32 17.63 12.98 17.65C11.65 17.66 9.66 17.94 9 18Z',
  'M9 8C9.66 7.94 11.65 7.67 12.98 7.61C14.31 7.56 15.65 7.48 16.97 7.69C18.29 7.89 19.61 8.45 20.89 8.82C22.16 9.2 23.33 9.87 24.64 9.94C25.94 10.01 27.38 9.82 28.71 9.26C30.03 8.7 31.96 7.04 32.61 6.59L32.61 16.59C31.96 17.04 30.03 18.7 28.71 19.26C27.38 19.82 25.94 20.01 24.64 19.94C23.33 19.87 22.16 19.2 20.89 18.82C19.61 18.45 18.29 17.89 16.97 17.69C15.65 17.48 14.31 17.56 12.98 17.61C11.65 17.67 9.66 17.94 9 18Z',
  'M9 8C9.66 7.93 11.66 7.69 12.98 7.61C14.31 7.52 15.63 7.34 16.95 7.48C18.28 7.63 19.65 8.1 20.93 8.5C22.21 8.9 23.37 9.69 24.64 9.9C25.92 10.12 27.22 10.2 28.59 9.78C29.95 9.35 32.11 7.76 32.82 7.36L32.82 17.36C32.11 17.76 29.95 19.35 28.59 19.78C27.22 20.2 25.92 20.12 24.64 19.9C23.37 19.69 22.21 18.9 20.93 18.5C19.65 18.1 18.28 17.63 16.95 17.48C15.63 17.34 14.31 17.52 12.98 17.61C11.66 17.69 9.66 17.93 9 18Z',
  'M9 8C9.66 7.94 11.66 7.74 12.98 7.62C14.31 7.51 15.6 7.23 16.94 7.32C18.27 7.41 19.69 7.74 20.98 8.15C22.27 8.55 23.42 9.39 24.68 9.73C25.93 10.07 27.11 10.44 28.49 10.18C29.87 9.92 32.21 8.5 32.95 8.16L32.95 18.16C32.21 18.5 29.87 19.92 28.49 20.18C27.11 20.44 25.93 20.07 24.68 19.73C23.42 19.39 22.27 18.55 20.98 18.15C19.69 17.74 18.27 17.41 16.94 17.32C15.6 17.23 14.31 17.51 12.98 17.62C11.66 17.74 9.66 17.94 9 18Z',
  'M9 8C9.66 7.94 11.66 7.8 12.98 7.67C14.31 7.54 15.59 7.18 16.93 7.2C18.26 7.22 19.67 7.41 20.97 7.78C22.27 8.16 23.49 9 24.73 9.45C25.97 9.89 27.1 10.51 28.43 10.43C29.77 10.35 32.02 9.2 32.73 8.96L32.73 18.96C32.02 19.2 29.77 20.35 28.43 20.43C27.1 20.51 25.97 19.89 24.73 19.45C23.49 19 22.27 18.16 20.97 17.78C19.67 17.41 18.26 17.22 16.93 17.2C15.59 17.18 14.31 17.54 12.98 17.67C11.66 17.8 9.66 17.94 9 18Z',
  'M9 8C9.66 7.96 11.67 7.88 12.99 7.74C14.31 7.59 15.6 7.19 16.92 7.13C18.24 7.08 19.61 7.11 20.92 7.43C22.23 7.75 23.55 8.55 24.8 9.06C26.05 9.57 27.13 10.41 28.41 10.51C29.7 10.62 31.84 9.83 32.53 9.69L32.53 19.69C31.84 19.83 29.7 20.62 28.41 20.51C27.13 20.41 26.05 19.57 24.8 19.06C23.55 18.55 22.23 17.75 20.92 17.43C19.61 17.11 18.24 17.08 16.92 17.13C15.6 17.19 14.31 17.59 12.99 17.74C11.67 17.88 9.66 17.96 9 18Z',
  'M9 8C9.67 7.97 11.67 7.97 12.99 7.82C14.31 7.68 15.6 7.25 16.92 7.13C18.23 7.01 19.55 6.88 20.88 7.12C22.21 7.37 23.63 8.05 24.89 8.6C26.15 9.15 27.19 10.14 28.43 10.43C29.68 10.71 31.7 10.32 32.35 10.3L32.35 20.3C31.7 20.32 29.68 20.71 28.43 20.43C27.19 20.14 26.15 19.15 24.89 18.6C23.63 18.05 22.21 17.37 20.88 17.12C19.55 16.88 18.23 17.01 16.92 17.13C15.6 17.25 14.31 17.68 12.99 17.82C11.67 17.97 9.67 17.97 9 18Z',
  'M9 8C9.67 7.99 11.68 8.05 13 7.92C14.32 7.78 15.62 7.36 16.92 7.18C18.23 7.01 19.5 6.72 20.84 6.87C22.18 7.02 23.71 7.55 24.98 8.1C26.26 8.65 27.28 9.73 28.49 10.18C29.7 10.62 31.6 10.66 32.23 10.76L32.23 20.76C31.6 20.66 29.7 20.62 28.49 20.18C27.28 19.73 26.26 18.65 24.98 18.1C23.71 17.55 22.18 17.02 20.84 16.87C19.5 16.72 18.23 17.01 16.92 17.18C15.62 17.36 14.32 17.78 13 17.92C11.68 18.05 9.67 17.99 9 18Z',
  'M9 8C9.67 8 11.68 8.14 13 8.02C14.32 7.9 15.63 7.51 16.93 7.29C18.24 7.07 19.49 6.65 20.82 6.7C22.15 6.75 23.63 7.08 24.92 7.6C26.22 8.11 27.38 9.2 28.59 9.78C29.79 10.35 31.56 10.82 32.15 11.03L32.15 21.03C31.56 20.82 29.79 20.35 28.59 19.78C27.38 19.2 26.22 18.11 24.92 17.6C23.63 17.08 22.15 16.75 20.82 16.7C19.49 16.65 18.24 17.07 16.93 17.29C15.63 17.51 14.32 17.9 13 18.02C11.68 18.14 9.67 18 9 18Z',
  'M9 8C9.67 8.02 11.67 8.21 12.99 8.12C14.32 8.03 15.65 7.7 16.95 7.45C18.25 7.2 19.49 6.67 20.81 6.61C22.12 6.56 23.52 6.68 24.84 7.12C26.15 7.56 27.49 8.59 28.71 9.26C29.92 9.92 31.56 10.79 32.13 11.1L32.13 21.1C31.56 20.79 29.92 19.92 28.71 19.26C27.49 18.59 26.15 17.56 24.84 17.12C23.52 16.68 22.12 16.56 20.81 16.61C19.49 16.67 18.25 17.2 16.95 17.45C15.65 17.7 14.32 18.03 12.99 18.12C11.67 18.21 9.67 18.02 9 18Z',
  'M9 8C9.66 8.04 11.66 8.27 12.99 8.22C14.32 8.16 15.66 7.91 16.97 7.64C18.27 7.38 19.51 6.78 20.81 6.62C22.11 6.46 23.42 6.36 24.76 6.7C26.1 7.04 27.61 7.94 28.85 8.65C30.08 9.36 31.62 10.57 32.17 10.95L32.17 20.95C31.62 20.57 30.08 19.36 28.85 18.65C27.61 17.94 26.1 17.04 24.76 16.7C23.42 16.36 22.11 16.46 20.81 16.62C19.51 16.78 18.27 17.38 16.97 17.64C15.66 17.91 14.32 18.16 12.99 18.22C11.66 18.27 9.66 18.04 9 18Z',
  'M9 8C9.66 8.05 11.66 8.32 12.99 8.29C14.32 8.27 15.68 8.12 16.99 7.86C18.29 7.6 19.54 6.97 20.82 6.72C22.11 6.47 23.33 6.16 24.7 6.37C26.06 6.58 27.74 7.29 29 8C30.26 8.71 31.73 10.17 32.27 10.6L32.27 20.6C31.73 20.17 30.26 18.71 29 18C27.74 17.29 26.06 16.58 24.7 16.37C23.33 16.16 22.11 16.47 20.82 16.72C19.54 16.97 18.29 17.6 16.99 17.86C15.68 18.12 14.32 18.27 12.99 18.29C11.66 18.32 9.66 18.05 9 18Z',
  'M9 8C9.66 8.06 11.65 8.34 12.98 8.35C14.32 8.37 15.68 8.33 16.99 8.09C18.3 7.85 19.57 7.24 20.85 6.91C22.13 6.59 23.32 6.08 24.65 6.15C25.99 6.22 27.55 6.7 28.85 7.35C30.14 8 31.82 9.62 32.42 10.07L32.42 20.07C31.82 19.62 30.14 18 28.85 17.35C27.55 16.7 25.99 16.22 24.65 16.15C23.32 16.08 22.13 16.59 20.85 16.91C19.57 17.24 18.3 17.85 16.99 18.09C15.68 18.33 14.32 18.37 12.98 18.35C11.65 18.34 9.66 18.06 9 18Z',
  'M9 8C9.66 8.06 11.65 8.33 12.98 8.39C14.31 8.44 15.65 8.52 16.97 8.31C18.29 8.11 19.61 7.55 20.89 7.18C22.16 6.8 23.33 6.13 24.64 6.06C25.94 5.99 27.38 6.18 28.71 6.74C30.03 7.3 31.96 8.96 32.61 9.41L32.61 19.41C31.96 18.96 30.03 17.3 28.71 16.74C27.38 16.18 25.94 15.99 24.64 16.06C23.33 16.13 22.16 16.8 20.89 17.18C19.61 17.55 18.29 18.11 16.97 18.31C15.65 18.52 14.31 18.44 12.98 18.39C11.65 18.33 9.66 18.06 9 18Z',
  'M9 8C9.66 8.07 11.66 8.31 12.98 8.39C14.31 8.48 15.63 8.66 16.95 8.52C18.28 8.37 19.65 7.9 20.93 7.5C22.21 7.1 23.37 6.31 24.64 6.1C25.92 5.88 27.22 5.8 28.59 6.22C29.95 6.65 32.11 8.24 32.82 8.64L32.82 18.64C32.11 18.24 29.95 16.65 28.59 16.22C27.22 15.8 25.92 15.88 24.64 16.1C23.37 16.31 22.21 17.1 20.93 17.5C19.65 17.9 18.28 18.37 16.95 18.52C15.63 18.66 14.31 18.48 12.98 18.39C11.66 18.31 9.66 18.07 9 18Z',
  'M9 8C9.66 8.06 11.66 8.26 12.98 8.38C14.31 8.49 15.6 8.77 16.94 8.68C18.27 8.59 19.69 8.26 20.98 7.85C22.27 7.45 23.42 6.61 24.68 6.27C25.93 5.93 27.11 5.56 28.49 5.82C29.87 6.08 32.21 7.5 32.95 7.84L32.95 17.84C32.21 17.5 29.87 16.08 28.49 15.82C27.11 15.56 25.93 15.93 24.68 16.27C23.42 16.61 22.27 17.45 20.98 17.85C19.69 18.26 18.27 18.59 16.94 18.68C15.6 18.77 14.31 18.49 12.98 18.38C11.66 18.26 9.66 18.06 9 18Z',
];
OFF_WAVE.push(OFF_WAVE[0]);  // 마지막→처음 위상까지 이어 재생해 루프 이음매 제거(끊김 방지)
const OFF_WAVE_KEYTIMES = OFF_WAVE.map((_, i) => (i / (OFF_WAVE.length - 1)).toFixed(4)).join(';');
// ── 미니 골프 카트 레이어 — 병가·휴무 보드의 언덕 능선(far-hill 상단선)을 따라 지나가는 카트. ──
//  낮/밤 두 벌을 함께 넣고 CSS(.hero.wx-night)로 토글. prefers-reduced-motion이면 CSS로 숨김.
//  경로=능선과 동일 곡선(양끝 접선 연속). 오르막 감속·내리막 가속(keyPoints/keyTimes), 살짝 통통(bounce), 능선 접선 회전(rotate=auto).
const CART_MOTION = '<animateMotion dur="15s" repeatCount="indefinite" rotate="auto" calcMode="linear"'
  + ' keyPoints="0;0.0851;0.1489;0.2128;0.2766;0.3404;0.4043;0.4681;0.5319;0.5957;0.6596;0.7234;0.7872;0.8511;0.9149;1"'
  + ' keyTimes="0;0.0818;0.1568;0.2281;0.2959;0.3604;0.4218;0.4803;0.536;0.5914;0.6493;0.71;0.7743;0.8433;0.9182;1"'
  + ' path="M-40 76.2 L0 66 Q110 38 210 54 Q310 70 390 48 L430 37"/>';
const CART_BOUNCE = '<animateTransform attributeName="transform" type="translate" values="0 0;0 -1.3;0 .2;0 -.9;0 0" dur=".5s" repeatCount="indefinite" additive="sum"/>';
const CART_DAY = '<rect x="-25" y="-23" width="6.6" height="14.6" rx="2.4" fill="#2f7d55"/><rect x="-24.2" y="-16" width="4.6" height="3.6" rx="1" fill="#256444"/>'
  + '<g stroke="#c2a86e" stroke-width="1" stroke-linecap="round"><line x1="-23.6" y1="-22" x2="-24.6" y2="-31"/><line x1="-21.8" y1="-22.4" x2="-21.8" y2="-32"/><line x1="-20" y1="-22" x2="-19" y2="-30.6"/></g>'
  + '<circle cx="-24.6" cy="-31" r="1.1" fill="#e2e7ea"/><circle cx="-21.8" cy="-32" r="1.1" fill="#e2e7ea"/><circle cx="-19" cy="-30.6" r="1.1" fill="#e2e7ea"/>'
  + '<rect x="-17" y="-30.4" width="39" height="3.6" rx="1.8" fill="#4fae7f"/><path d="M21 -30 L24.5 -29.2 L24.5 -27.4 L21 -26.6 Z" fill="#4fae7f"/>'
  + '<rect x="-15.6" y="-28" width="1.9" height="12.2" rx=".95" fill="#d7e4db"/><rect x="17.6" y="-28" width="1.9" height="10.5" rx=".95" fill="#d7e4db"/>'
  + '<path d="M-18 -8 L-18 -14 Q-18 -17 -15 -17 L14 -17 Q17 -17 18.6 -14.6 L24 -12 Q25.6 -11.2 25.6 -9.5 L25.6 -8.4 Q25.6 -7 24 -7 L-16.4 -7 Q-18 -7 -18 -8 Z" fill="#fbfdfb"/>'
  + '<rect x="-18" y="-9.3" width="43.6" height="1.8" rx=".9" fill="#3f9e73"/>'
  + '<rect x="-16" y="-25.6" width="3.7" height="9.7" rx="1.6" fill="#e7d9bd"/><rect x="-14.6" y="-18.6" width="15.2" height="3.5" rx="1.4" fill="#e7d9bd"/><rect x="-14.6" y="-16.4" width="15.2" height="1" rx=".5" fill="#d8c39f"/>'
  + '<line x1="11.5" y1="-16.5" x2="15.5" y2="-20.8" stroke="#cfd8d0" stroke-width="1.1" stroke-linecap="round"/><circle cx="16" cy="-21.2" r="1.7" fill="none" stroke="#cfd8d0" stroke-width="1"/>'
  + '<circle cx="24.7" cy="-10.4" r="1.1" fill="#ffdf86"/>'
  + '<circle cx="-11" cy="-5.1" r="5.1" fill="#374a41"/><circle cx="-11" cy="-5.1" r="2.5" fill="#cfe0d5"/><circle cx="-11" cy="-5.1" r=".9" fill="#374a41"/>'
  + '<circle cx="16" cy="-5.1" r="5.1" fill="#374a41"/><circle cx="16" cy="-5.1" r="2.5" fill="#cfe0d5"/><circle cx="16" cy="-5.1" r=".9" fill="#374a41"/>';
const CART_NIGHT = '<defs><radialGradient id="gcBeam" cx=".5" cy=".5" r=".5" fx=".2" fy=".5"><stop offset="0" stop-color="#fff1b6" stop-opacity=".8"/><stop offset=".4" stop-color="#ffe38f" stop-opacity=".34"/><stop offset="1" stop-color="#ffdf86" stop-opacity="0"/></radialGradient>'
  + '<filter id="gcBeamBlur" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="1.7"/></filter>'
  + '<radialGradient id="gcHl"><stop offset="0" stop-color="#fff6cc" stop-opacity=".95"/><stop offset="1" stop-color="#fff6cc" stop-opacity="0"/></radialGradient></defs>'
  + '<g filter="url(#gcBeamBlur)" transform="rotate(7 24.7 -10.4)"><ellipse cx="42" cy="-9.6" rx="25" ry="6.4" fill="url(#gcBeam)"/><ellipse cx="33" cy="-9.8" rx="12" ry="3.6" fill="#fff2b8" opacity=".42"/></g>'
  + '<rect x="-25" y="-23" width="6.6" height="14.6" rx="2.4" fill="#2f7d55"/><rect x="-24.2" y="-16" width="4.6" height="3.6" rx="1" fill="#215c3e"/>'
  + '<g stroke="#c2a86e" stroke-width="1" stroke-linecap="round"><line x1="-23.6" y1="-22" x2="-24.6" y2="-31"/><line x1="-21.8" y1="-22.4" x2="-21.8" y2="-32"/><line x1="-20" y1="-22" x2="-19" y2="-30.6"/></g>'
  + '<circle cx="-24.6" cy="-31" r="1.1" fill="#cdd6dc"/><circle cx="-21.8" cy="-32" r="1.1" fill="#cdd6dc"/><circle cx="-19" cy="-30.6" r="1.1" fill="#cdd6dc"/>'
  + '<rect x="-17" y="-30.4" width="39" height="3.6" rx="1.8" fill="#57b98a"/><path d="M21 -30 L24.5 -29.2 L24.5 -27.4 L21 -26.6 Z" fill="#57b98a"/>'
  + '<rect x="-15.6" y="-28" width="1.9" height="12.2" rx=".95" fill="#7f9f8f"/><rect x="17.6" y="-28" width="1.9" height="10.5" rx=".95" fill="#7f9f8f"/>'
  + '<path d="M-18 -8 L-18 -14 Q-18 -17 -15 -17 L14 -17 Q17 -17 18.6 -14.6 L24 -12 Q25.6 -11.2 25.6 -9.5 L25.6 -8.4 Q25.6 -7 24 -7 L-16.4 -7 Q-18 -7 -18 -8 Z" fill="#e9f2ea"/>'
  + '<rect x="-18" y="-9.3" width="43.6" height="1.8" rx=".9" fill="#4fae7f"/>'
  + '<rect x="-16" y="-25.6" width="3.7" height="9.7" rx="1.6" fill="#d6c8aa"/><rect x="-14.6" y="-18.6" width="15.2" height="3.5" rx="1.4" fill="#d6c8aa"/><rect x="-14.6" y="-16.4" width="15.2" height="1" rx=".5" fill="#c0af8e"/>'
  + '<line x1="11.5" y1="-16.5" x2="15.5" y2="-20.8" stroke="#9fb0a4" stroke-width="1.1" stroke-linecap="round"/><circle cx="16" cy="-21.2" r="1.7" fill="none" stroke="#9fb0a4" stroke-width="1"/>'
  + '<circle cx="-11" cy="-5.1" r="5.1" fill="#22322b"/><circle cx="-11" cy="-5.1" r="2.5" fill="#bcd3c4"/><circle cx="-11" cy="-5.1" r=".9" fill="#22322b"/>'
  + '<circle cx="16" cy="-5.1" r="5.1" fill="#22322b"/><circle cx="16" cy="-5.1" r="2.5" fill="#bcd3c4"/><circle cx="16" cy="-5.1" r=".9" fill="#22322b"/>'
  + '<circle cx="24.7" cy="-10.4" r="3.6" fill="url(#gcHl)"/><circle cx="24.7" cy="-10.4" r="1.5" fill="#fff4c2"/>';
function cartLayerSVG() {
  const wrap = (cls, shapes) => `<g class="${cls}">${CART_MOTION}<g transform="scale(0.5) translate(0,1.3)"><g>${CART_BOUNCE}${shapes}</g></g></g>`;
  return wrap('gc-day', CART_DAY) + wrap('gc-night', CART_NIGHT);
}

/* ══════ ★당번·벌당 보드 ══════
   순번 근무와 별개인 '그날의 역할'. 근무 전=부감 대기장(내 자리가 기다림) / 근무 중=차고(택시 대기장 큐).
   시각·근무시간은 서버 duty.mjs의 고정 시간표에서 온다(여기선 표시만). */
const DT_CART_S = '<g id="dtCartS">'                                   // 측면 카트
  + '<rect x="-26" y="-34" width="52" height="5" rx="2.5" fill="#4fae7f"/>'
  + '<rect x="-22" y="-31" width="3" height="14" rx="1.5" fill="#d7e4db"/><rect x="19" y="-31" width="3" height="14" rx="1.5" fill="#d7e4db"/>'
  + '<path d="M-26 -9 L-26 -18 Q-26 -22 -21 -22 L16 -22 Q20 -22 22 -18 L27 -14 Q29 -13 29 -11 L29 -10 Q29 -8 27 -8 L-24 -8 Q-26 -8 -26 -9 Z" fill="#fbfdfb"/>'
  + '<rect x="-26" y="-11" width="55" height="2.4" rx="1.2" fill="#3f9e73"/>'
  + '<rect x="-23" y="-31" width="12" height="9" rx="2" fill="#e7d9bd"/>'
  + '<circle cx="-15" cy="-4" r="6" fill="#374a41"/><circle cx="-15" cy="-4" r="2.8" fill="#cfe0d5"/>'
  + '<circle cx="18" cy="-4" r="6" fill="#374a41"/><circle cx="18" cy="-4" r="2.8" fill="#cfe0d5"/></g>';
const DT_CART_T = '<g id="dtCartT">'                                   // 부감(위에서 본) 카트
  + '<rect x="-22" y="-38" width="44" height="76" rx="10" fill="#3f9e73"/>'
  + '<rect x="-17" y="-30" width="34" height="34" rx="7" fill="#e9f6ef"/>'
  + '<rect x="-17" y="10" width="34" height="20" rx="6" fill="#cfe7da"/>'
  + '<g fill="#2c7a59"><rect x="-26" y="-26" width="5" height="14" rx="2.5"/><rect x="21" y="-26" width="5" height="14" rx="2.5"/>'
  + '<rect x="-26" y="12" width="5" height="14" rx="2.5"/><rect x="21" y="12" width="5" height="14" rx="2.5"/></g></g>';

// 이동 경로 생성 — [시작초,끝초,시작x,끝x,이동여부]. ★달달달(엔진 진동)은 '이동 구간에만' 심는다
//  (상시 진동 애니를 따로 돌리면 정차 중에도 떨린다). 화면 밖 복귀는 같은 keyTime 2개로 순간 점프
//  — 보간하면 카트가 화면을 가로질러 날아간다.
function dtPath(segs, dur, y) {
  const STEP = 0.2, BOUNCE = [0, -1.2, 0, 0.5], kt = [], vs = [];
  const push = (t, x, dy) => { kt.push((t / dur).toFixed(5)); vs.push(x.toFixed(1) + ',' + (y + dy).toFixed(1)); };
  segs.forEach(([t0, t1, x0, x1, mv]) => {
    if (!mv) { push(t0, x0, 0); push(t1, x1, 0); return; }
    for (let t = t0, i = 0; t < t1 - 1e-9; t += STEP, i++) push(t, x0 + (x1 - x0) * ((t - t0) / (t1 - t0)), BOUNCE[i % 4]);
    push(t1, x1, 0);
  });
  return { kt: kt.join(';'), vs: vs.join(';') };
}
// 차고 큐 — 오른쪽 칸이 1번(먼저 출발). 모든 이동은 오른쪽으로만(후진 없음).
//  정차 시간은 반드시 주기(30초) 이하 — 넘으면 다음 카트가 올 때까지 안 비켜서 같은 칸에 두 대가 겹친다.
const DT_Q_CYCLE = 30, DT_Q_PERIOD = 120, DT_Q_SLOTS = [105, 285];
const DT_Q_SEGS = [[0, 12, -20, 105, true], [12, 40, 105, 105, false], [40, 48, 105, 285, true],
  [48, 76, 285, 285, false], [76, 88, 285, 430, true]];
function dtQueueCart(i, rm) {
  if (rm) return i >= 2 ? '' : `<g transform="translate(${DT_Q_SLOTS[i]},150)"><use href="#dtCartS"/></g>`;
  const p = dtPath(DT_Q_SEGS, DT_Q_PERIOD, 150);
  const kt = `${p.kt};${(88 / DT_Q_PERIOD).toFixed(5)};1`, vs = `${p.vs};-20,150;-20,150`;
  return `<g><animateTransform attributeName="transform" type="translate" dur="${DT_Q_PERIOD}s" repeatCount="indefinite"`
    + ` calcMode="linear" begin="${-DT_Q_CYCLE * i}s" keyTimes="${kt}" values="${vs}"/><use href="#dtCartS"/></g>`;
}
// 대기장 위 통로를 지나는 카트 — 손님을 기다리듯 들쭉날쭉 멈췄다 가다 화면 밖으로.
const DT_PASS_SEGS = [[0, 5, -60, 120, true], [5, 9, 120, 120, false], [9, 12, 120, 84, true], [12, 15, 84, 84, false],
  [15, 20, 84, 222, true], [20, 23, 222, 222, false], [23, 26, 222, 180, true], [26, 29, 180, 180, false], [29, 34, 180, 470, true]];
function dtPassCart(rm) {
  if (rm) return '';
  const p = dtPath(DT_PASS_SEGS, 34, 26);
  // ★회전 g에 animateTransform을 걸면 정적 transform을 덮어써 회전이 사라진다 → 레이어를 나눈다.
  return `<g><animateTransform attributeName="transform" type="translate" dur="34s" repeatCount="indefinite"`
    + ` calcMode="linear" keyTimes="${p.kt}" values="${p.vs}"/><g transform="rotate(90)"><use href="#dtCartT"/></g></g>`;
}
// 근무 전 — 부감 대기장
function dutyYardHTML(rm) {
  return '<div class="dt-scene"><svg viewBox="0 0 390 190" preserveAspectRatio="xMidYMid slice" aria-hidden="true">'
    + `<defs>${DT_CART_T}</defs><rect class="yd-ground" x="0" y="0" width="390" height="190"/>`
    + '<g class="yd-line" stroke-width="3" stroke-linecap="round" opacity=".9">'
    + '<line x1="30" y1="62" x2="30" y2="178"/><line x1="102" y1="62" x2="102" y2="178"/>'
    + '<line x1="174" y1="62" x2="174" y2="178"/><line x1="246" y1="62" x2="246" y2="178"/>'
    + '<line x1="318" y1="62" x2="318" y2="178"/><line x1="30" y1="62" x2="360" y2="62"/></g>'
    + '<g class="carts"><g transform="translate(66,120)"><use href="#dtCartT"/></g>'
    + '<g transform="translate(138,120)"><use href="#dtCartT"/></g>'
    + `<g transform="translate(282,120)"><use href="#dtCartT"/></g>${dtPassCart(rm)}</g>`
    + '</svg></div>';
}
// 근무 중 — 카트 차고(2칸). 3칸이면 리듬상 늘 한 칸이 비어 허전해서 2칸으로 고정.
function dutyBarnHTML(rm) {
  return '<div class="dt-scene"><svg viewBox="0 0 390 190" preserveAspectRatio="xMidYMid slice" aria-hidden="true">'
    + `<defs>${DT_CART_S}</defs>`
    + '<rect class="bn-ground" x="0" y="150" width="390" height="40"/><rect class="bn-curb" x="0" y="150" width="390" height="4"/>'
    + '<path class="bn-roof" d="M14 62 L376 62 L358 84 L32 84 Z"/><rect class="bn-roof2" x="32" y="84" width="326" height="6" rx="3"/>'
    + '<g class="bn-col"><rect x="42" y="90" width="9" height="62" rx="2"/><rect x="191" y="90" width="9" height="62" rx="2"/>'
    + '<rect x="340" y="90" width="9" height="62" rx="2"/></g>'
    + '<g class="bn-div" stroke-width="2" stroke-linecap="round"><line x1="195" y1="152" x2="195" y2="186"/></g>'
    + `<g class="carts">${dtQueueCart(0, rm)}${dtQueueCart(1, rm)}${dtQueueCart(2, rm)}${dtQueueCart(3, rm)}</g>`
    + '</svg></div>';
}
function dutyDoneHTML() {
  return '<div class="dt-scene" style="height:120px"><svg viewBox="0 0 390 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true">'
    + `<defs>${DT_CART_S}</defs><rect class="bn-ground" x="0" y="86" width="390" height="34"/>`
    + '<g class="carts"><g transform="translate(200,86) scale(.9)"><use href="#dtCartS"/></g></g></svg></div>';
}
const _dtMin = (s) => { const m = String(s || '').match(/^(\d{1,2}):(\d{2})$/); return m ? (Number(m[1]) * 60 + Number(m[2])) : null; };
// 지금이 근무 전/중/후 어디인가. ★앞날이면 시계와 무관하게 늘 '전'이다 —
//  내일 당번을 오늘 밤 시계로 재면 "이미 마쳤어요"가 떠버린다.
function dutyPhaseNow(d, off) {
  if ((Number(off) || 0) > 0) return 'before';
  const s = _dtMin(d && d.start), e = _dtMin(d && d.end);
  if (s == null || e == null) return 'before';
  const n = new Date(), now = n.getHours() * 60 + n.getMinutes();
  return now < s ? 'before' : (now < e ? 'during' : 'done');
}
// 히어로를 통째로 당번 보드로. 처리했으면 true(호출부는 이후 일반 렌더를 건너뛴다).
function renderDutyHero(d, off) {
  const hero = $('todayHero'), slot = $('boardSlot');
  if (!hero || !slot || !d || !d.kind) return false;
  const rm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dayOff = Number(off) || 0;
  const ph = dutyPhaseNow(d, dayOff);
  // 나머지 화면과 같은 말을 쓴다(오늘·내일·모레) — 여기만 '오늘'로 굳으면 내일 당번이 오늘 일처럼 읽힌다.
  const dayW = dayOff <= 0 ? '오늘' : dayOff === 1 ? '내일' : dayOff === 2 ? '모레' : `${dayOff}일 뒤`;
  // 경기과가 부를 안 적는 당번도 있다(당번 상자에는 부 칸이 없다).
  //  그럴 때 그대로 붙이면 '부 당번'이 된다 — 서버가 이미 맞게 지어 내려준 이름을 쓴다.
  // 단부제 날 당번은 '2부 당번'이 아니라 '단부제 당번'(지금 보는 그날의 당번일 때만)
  const danToday = !!(lastToday && lastToday.danbu && (Number(lastToday.dayOffset) || 0) === dayOff);
  const label = danToday ? (d.label || `${d.part}부 ${d.kind}`).replace(/(^|[^0-9])[123]부/, '$1단부제') : (d.label || `${d.part}부 ${d.kind}`);
  stopOffTitle();
  // ★hero-off 제거 — 휴무 전용 스타일(#heroTitle 18px·응원문구 배치·제목 로테이션)이 당번 보드를 덮어쓴다.
  //  당번인 사람은 배치표상 '휴무'로 잡혀 있을 수 있어(순번 근무가 아니므로) 이 클래스가 붙어 있다.
  hero.classList.remove('hero-off');
  hero.classList.add('duty-on');
  hero.classList.toggle('duty-live', ph === 'during');
  if (ph === 'during') {
    const n = new Date(), now = n.getHours() * 60 + n.getMinutes(), s = _dtMin(d.start);
    const el = Math.max(0, now - s), h = Math.floor(el / 60), m = el % 60;
    const doneTx = h > 0 ? `${h}시간${m ? ` ${m}분` : ''}` : `${m}분`;
    const hh = String(n.getHours()).padStart(2, '0'), mm = String(n.getMinutes()).padStart(2, '0');
    $('heroTitle').innerHTML = `${hh}:${mm}<small>${n.getHours() < 12 ? 'AM' : 'PM'}</small>`;
    $('heroSub').innerHTML = `<b>${esc(doneTx)}</b>째 근무 중<span class="dot">·</span>${esc(d.end)} 종료`;
    if (!slot.querySelector('.bn-roof')) slot.innerHTML = dutyBarnHTML(rm);
  } else if (ph === 'before') {
    $('heroLabel').textContent = `${dayW} 내 상황`;
    $('heroTitle').textContent = `${dayW} ${label}이에요`;
    $('heroSub').textContent = `${d.start}까지 출근해서 카트대기장을 맡아요.`;
    if (!slot.querySelector('.yd-ground')) slot.innerHTML = dutyYardHTML(rm);
  } else {
    $('heroLabel').textContent = `${dayW} 내 상황`;
    $('heroTitle').textContent = `${dayW} ${label} 마쳤어요`;
    $('heroSub').textContent = `${d.start}부터 ${d.end}까지 ${d.hours}시간, 수고하셨어요.`;
    if (!slot.querySelector('.dt-scene')) slot.innerHTML = dutyDoneHTML();
  }
  return true;
}

function offCourseHTML() {
  const rm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wave = rm ? '' : `<animate attributeName="d" dur="3.4s" repeatCount="indefinite" calcMode="linear"
      keyTimes="${OFF_WAVE_KEYTIMES}" values="${OFF_WAVE.join(';')}"/>`;
  return `<div class="off-course">
    <svg class="oc-hills" viewBox="0 0 390 200" preserveAspectRatio="none" aria-hidden="true">
      <path class="hill-far" d="M0 66 Q110 38 210 54 T390 48 V200 H0 Z"/>
      <path class="hill-near" d="M0 104 Q140 72 260 90 T390 84 V200 H0 Z"/>
      ${cartLayerSVG()}
    </svg>
    <svg class="oc-flag" viewBox="0 0 44 60" aria-hidden="true">
      <ellipse class="ftuft" cx="9" cy="55" rx="12" ry="3.4"/>
      <line class="fp" x1="9" y1="8" x2="9" y2="55" stroke-width="2.6" stroke-linecap="round"/>
      <circle class="fpc" cx="9" cy="9.5" r="1.8"/>
      <path class="fcloth" fill="#c85449" d="${OFF_WAVE[0]}">${wave}</path>
    </svg>
  </div>`;
}

// 병가 — 앱의 언덕·깃발 장면(off-course)을 그대로 쓰되 깃발을 '초록 십자(케어 깃발)'로 바꾼 보드.
//  언덕·깃발은 공용 클래스(.oc-hills/.oc-flag)를 재사용 → 날씨 배경·밤(어두운 언덕·밝은 깃발)·노을/새벽(지면 숨김) 규칙이 그대로 적용됨.
function sickBoardHTML() {
  return `<div class="off-sick">
    <svg class="oc-hills" viewBox="0 0 390 200" preserveAspectRatio="none" aria-hidden="true">
      <path class="hill-far" d="M0 66 Q110 38 210 54 T390 48 V200 H0 Z"/>
      <path class="hill-near" d="M0 104 Q140 72 260 90 T390 84 V200 H0 Z"/>
      ${cartLayerSVG()}
    </svg>
    <svg class="sick-flag" viewBox="0 0 70 84" aria-hidden="true">
      <line class="fp" x1="35" y1="40" x2="35" y2="80" stroke-width="2.8" stroke-linecap="round"/>
      <circle class="sign-ring" cx="35" cy="22" r="18"/>
      <circle class="sign-face" cx="35" cy="22" r="13"/>
      <rect class="sign-cross" x="31.5" y="13" width="7" height="18" rx="2"/>
      <rect class="sign-cross" x="25" y="19" width="20" height="7" rx="2"/>
    </svg>
  </div>`;
}

// 순번 제외(off:removed) — 이전엔 배치표에 있었는데 최신 판에서 이름이 사라짐(사유 미상).
//  쉼·사유를 단정하지 않고 '사실만'. 날씨 배경 위 글래스 카드 + 은은한 언덕 스트립(노을/새벽엔 CSS로 숨김).
function removedBoardHTML(s) {
  const prev = Number(s.prevPosition) || 0;
  const line = prev > 0
    ? `<span class="rm-chip">순번 ${prev}번</span><span class="rm-arrow">→</span>최신 배치표에서 제외`
    : '최신 배치표에서 순번이 빠졌어요';
  return `<div class="rm-scene">
    <svg class="oc-hills" viewBox="0 0 390 132" preserveAspectRatio="none" aria-hidden="true">
      <path class="hill-far" d="M0 54 Q100 30 200 44 T390 40 V132 H0 Z"/>
      <path class="hill-near" d="M0 80 Q130 58 250 72 T390 66 V132 H0 Z"/>
    </svg>
    <div class="rm-card">
      <div class="rm-h">오늘 배치에서 빠졌어요 <span class="rm-tag">근무 없음</span></div>
      <div class="rm-line">${line}</div>
      <div class="rm-foot"><span class="rm-fi">${REFRESH_SVG}</span><span>배치표에 이름이 다시 오르면 근무 화면으로 바로 돌아와요.</span></div>
    </div>
  </div>`;
}

// 대기(스플래시) 화면 감추기 — 준비되면 페이드아웃. 여러 곳에서 불려도 무해(idempotent).
// 대기화면 내리기 — 페이드가 끝나면 레이아웃에서도 완전히 빼낸다(다시 띄우는 경로는 없음).
//  ★안 빼면 화면 밖에 남아 애니메이션·합성 비용을 세션 내내 계속 문다.
function hideSplash() {
  const s = document.getElementById('splash');
  if (!s || s.classList.contains('hide')) return;
  s.classList.add('hide');
  setTimeout(() => { s.style.display = 'none'; }, 260);   // 스플래시가 사라지면 애니메이션도 중지
}
let _heroEntered = false;   // 실행 등장 모션은 첫 렌더(히어로가 실제 콘텐츠로 채워질 때) 1회만.
// 보고 있는 board의 '나' 이름(테스터면 선택한 회원, 아니면 내 프로필).
function boardOwnerName() {
  return ((testerAsMember && _boardOwnerName) ? _boardOwnerName : (meState && meState.profile && meState.profile.boardName || '')).trim();
}
// board(순번표)는 확보됐는데 그 안에 내 이름이 없고 순번도 0 → '오늘 미배치'(스페어 아님, 로딩도 아님).
//  ★로딩(roster 없음)·이름미상엔 발동 안 함(오탐 방지). 근무·휴무 등 스페어 아닌 상태도 제외.
function notOnBoard(s) {
  if (!s || !['spare', 'waiting', 'near'].includes(s.status)) return false;
  if (Number(s.myPosition) > 0) return false;
  const roster = Array.isArray(s.roster3) ? s.roster3 : [];
  if (roster.length === 0) return false;
  const owner = boardOwnerName();
  const mn = owner.replace(/\s/g, '');
  if (!mn) return false;
  const norm = (x) => String(x || '').replace(/\s/g, '');
  const found = roster.some((nm) => norm(nm) === mn) || roster.some((nm) => nameLooseEq(nm, owner));
  return !found;
}
// ── 근무와 겹치는 당번 띠 ──────────────────────────────────────
//  ★흡연실 당번처럼 '순번에 같이 세우는' 당번은 그날 근무를 나간다. 그래서 당번 보드로
//   히어로를 덮지 않고(그러면 제 티오프를 못 본다) 제목 밑에 띠 하나로만 말한다.
//  ★시각은 경기과가 적어 준 것만 쓴다. 안 적었으면 시각 자리를 통째로 비운다 —
//   고정 시간표로 지어내면 그 사람이 엉뚱한 시각에 나온다.
const SMOKE_SVG = '<svg class="smkico" viewBox="0 0 24 24" aria-hidden="true">'
  + '<rect x="2" y="14.5" width="13" height="4" rx="1.4"/>'
  + '<rect x="16.4" y="14.5" width="2.2" height="4" rx="1"/>'
  + '<rect x="20" y="14.5" width="2" height="4" rx="1"/>'
  + '<path class="wv" d="M8 10.6c2.1-1.1 2.1-2.6 0-3.7S5.9 4.3 8 3.2"/>'
  + '<path class="wv" d="M13 10.6c2.1-1.1 2.1-2.6 0-3.7s-2.1-2.6 0-3.7"/></svg>';
const DUTY_SVG = '<svg class="smkico" viewBox="0 0 24 24" aria-hidden="true">'
  + '<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="2"/>'
  + '<circle cx="12" cy="12" r="3.2"/></svg>';
function dutyIcon(kind) { return /흡연/.test(String(kind || '')) ? SMOKE_SVG : DUTY_SVG; }
function renderDutyBanner(d) {
  const el = $('dutyBanner'); if (!el) return;
  if (!d || !d.kind) { el.hidden = true; el.innerHTML = ''; return; }
  // 경기과가 시각을 적었을 때만 시각을 쓴다. 끝 시각은 근무시간까지 적었을 때만 나온다.
  const when = d.start ? esc(d.start) + (d.end ? '~' + esc(d.end) : '~') : '';
  el.innerHTML = dutyIcon(d.kind)
    + '<span class="tx"><b class="t1">' + esc(d.label || d.kind) + '</b>'
    + '<span class="t2">근무는 그대로 나갑니다</span></span>'
    + (when ? '<span class="tm">' + when + '</span>' : '');
  el.hidden = false;
}
function renderToday(t) {
  _lastBoardArgs = null;   // 아래에서 히어로 보드를 그릴 때만 다시 채운다(빈 화면·당번 화면에 옛 보드가 되살아나지 않게)
  if (!_heroEntered) {
    _heroEntered = true; document.body.classList.add('anim-play');
    // 실행 등장 모션(reveal·아이리스)은 1회만 — 등장이 끝나면 클래스를 떼서 탭 복귀 때 재생되지 않게 고정.
    setTimeout(() => document.body.classList.remove('anim-play'), 1500);
  }
  // ★당번·벌당 — 순번 근무와 별개인 '그날의 역할'. 있으면 히어로를 통째로 당번 보드로 바꾸고 끝낸다.
  //  (당번인 사람은 당번 시간까지만 일하므로 순번 라운드 카드는 띄우지 않는다.)
  //  ★'화면이 보는 날짜'의 당번만 온다 — 서버가 tISO 기준으로 골라 내려준다.
  //   그래서 오늘 끝난 당번이 내일 화면에 '마쳤어요'로 남지 않는다(그 걱정 때문에 옛 빗장이 있었다).
  // ★예전엔 dayOffset<=0(오늘)일 때만 그렸다. 서버가 오늘 당번만 내려보내던 시절의 빗장인데,
  //  저녁엔 화면이 내일 배치표를 보고 있어서 내일 당번이 어느 날에도 못 떴다(2026-08-23 홍준표 2부 당번).
  //  이제 서버가 '화면이 보는 날짜'의 당번을 내려준다 → 빗장을 풀고 말(오늘·내일)만 맞춘다.
  // ★다만 그날 라운드가 있는 사람은 덮지 않는다 — 일하는 사람에게는 티오프가 먼저다.
  //  흡연실 당번처럼 '순번에 같이 세우는' 당번이 생기면서 당번과 근무가 한 사람에게 겹친다.
  //  그때 히어로를 당번 보드로 덮으면 그 사람은 제 티오프를 아예 못 본다.
  //  당번은 배지와 라운드 카드로 말한다(아래 일반 그리기가 그걸 한다).
  const _hasRound = Array.isArray(t && t.rounds) && t.rounds.some((r) => r && (r.kind === 'work' || r.kind === 'spare'));
  if (t && t.duty && !_hasRound && renderDutyHero(t.duty, t.dayOffset)) { renderDutyBanner(null); renderRoundsStack(null); return; }
  $('todayHero').classList.remove('duty-live', 'duty-on');
  // 근무와 당번이 겹치는 날 — 근무 화면은 그대로 두고 제목 밑에 띄 하나로 알린다
  renderDutyBanner(_hasRound ? (t && t.duty) : null);
  if (!t || t.empty || !t.state) {
    // ★최신 배치표(내일 것)는 이미 왔는데 내 카드가 없을 때 — '확보 못 했다'가 아니라 사실대로(12/10)
    const lb = t && t.latestBoard;
    if (lb && lb.iso) {
      const lo = Number(lb.dayOffset) || 0, lw = lo <= 0 ? '오늘' : lo === 1 ? '내일' : lo === 2 ? '모레' : `${lo}일 뒤`;
      const md = `${Number(lb.iso.slice(5, 7))}월 ${Number(lb.iso.slice(8, 10))}일`;
      if (lb.lineOut) {   // 대바로 자리를 넘겨 줄 밖 — 배치 휴무(본인 휴무 아님, 다시 대바로 들어갈 수 있음)
        $('heroTitle').textContent = `${lw} 배치 휴무예요`;
        $('heroSub').textContent = `${md} ${lb.lineOut.gaveTo ? `자리를 대바로 ${lb.lineOut.gaveTo}님에게 넘겼어요.` : '자리를 대바로 넘겼어요.'} 다시 대바로 들어갈 수 있어요.`;
      } else {
      $('heroTitle').textContent = lb.onBoard ? `${lw} 내 자리 확인 중` : `${lw} 배치에 이름이 없어요`;
      $('heroSub').textContent = lb.onBoard ? `${md} 배치표에서 내 순번을 확인하고 있어요. 확인되면 바로 바뀌어요.`
        : `${md} 배치표에 내 이름이 없어요. 이름이 오르면 바로 알려드려요.`;
      }
    } else if (t && t.closed) {
      $('heroTitle').textContent = '오늘은 휴장이에요';
      $('heroSub').textContent = t.closed.reopen ? `${jDateText(t.closed.reopen)}부터 영업해요.` : '';
    } else if (t && t.stale) {
      $('heroTitle').textContent = '오늘 배치표 확인 중';
      $('heroSub').textContent = t.message || '아직 오늘 배치표를 확보하지 못했어요. 확인되면 바로 갱신됩니다.';
    } else {
      $('heroTitle').textContent = '아직 오늘 정보가 없어요';
      $('heroSub').textContent = '배치표나 3부 소식이 올라오면 여기에 표시됩니다.';
    }
    $('boardSlot').innerHTML = ''; renderRoundsStack(null); return;
  }
  // ── focus(현재 활성 라운드)가 히어로+실시간 게이지를 이끈다 — 부별 동일 수준. ──
  //  3부 단독일: focus=3부=대표 → 실제 t.state/t.commute 그대로(기존과 100% 동일, 회귀 0).
  //  다중 라운드: 아침 1부→저녁 3부로 게이지·제목이 자동 이동. 1·2부 단독일도 같은 리치 게이지.
  const off = Number(t.dayOffset) || 0;
  const rounds = (Array.isArray(t.rounds) ? t.rounds.slice() : []).sort((a, b) => roundOrd(a) - roundOrd(b));
  const focus = pickFocus(t, rounds, off >= 1);
  const s = focus ? focus.state : t.state, st = s.status;
  const commuteV = focus ? focus.commute : t.commute;
  const isWork = st === 'assigned' || st === 'work' || st === 'your_turn';
  const isSpare = st === 'spare' || st === 'waiting' || st === 'near';
  const posTxt = s.myPosition ? ` · ${s.myPosition}번째` : '';
  // 히어로가 담당하는 부 — focus 라운드의 부(보통 저녁 3부, 아침엔 1·2부).
  const focusPart = focus ? String(focus.part) : String((t.primaryPart) || (s.part ? String(s.part).replace('부', '') : '3'));
  const heroPart = buName(focusPart, t.danbu);
  // ★1부 '단독' 근무가 조출이면 '1부(조출)'로 표기(사용자 규칙). 복수 라운드면 그냥 '1부'.
  const soloChulgn = focusPart === '1' && s.assign === 'chulgn' && rounds.length <= 1;
  const heroPfx = soloChulgn ? '1부(조출) ' : (focusPart !== '3') ? `${heroPart} ` : ''; // 비3부 focus면 제목에 부 표기
  const dayW = off <= 0 ? '오늘' : off === 1 ? '내일' : off === 2 ? '모레' : (t.date || `${off}일 뒤`);
  $('heroLabel').textContent = `${dayW} 내 상황`;
  // 근무 '확정'은 티오프가 실제 매칭됐을 때만. 그 전(순번상 근무권)은 '근무 예정'으로 스페어와 구분.
  const isConfirmed = isWork && s.teeTime;
  // ★순번 제외(off:removed) — 이전엔 배치표에 있었는데 최신 판에서 사라짐(사유 미상). 평소 휴무의 시적 쉼 문구 대신 사실만.
  const offRemoved = st === 'off' && s.offReason === 'removed';
  const offSick = st === 'off' && s.offType === 'sick';
  const offVac = st === 'off' && s.offType === 'vacation';
  const offBoard = st === 'off' && !!s._boardOff && !offRemoved && !offSick && !offVac;   // 배치 휴무 — 순번 밖, 대바 가능
  const offClosed = st === 'off' && s.offReason === 'closed' && !offSick && !offVac;   // 그 부가 휴장 — '휴무'가 아니라 '휴장'으로(12/24 사용자)
  const offToday = st === 'off' && off < 1 && !offRemoved && !offSick && !offVac && !offBoard && !offClosed;   // 평소 휴무만 랜덤 쉼 문구 로테이션
  const notOn = notOnBoard(s);   // board는 확보됐는데 내 이름이 없음 → 오늘 미배치
  if (offToday) {
    startOffTitle();                    // 랜덤 문구 + 슬라이드 로테이션 시작
  } else {
    stopOffTitle();
    $('heroTitle').textContent = st === 'your_turn' ? '지금 출근 차례!'
      : isConfirmed ? `${dayW} ${heroPfx}근무 확정`
      : isWork ? `${dayW} ${heroPfx}근무 예정`
      : offRemoved ? '오늘은 근무가 없어요'
      : offSick ? `${dayW} 병가예요`
      : offVac ? `${dayW} 휴가예요`
      : offClosed ? `${dayW} ${heroPart} 휴장이에요`
      : offBoard ? `${dayW} 배치 휴무예요`
      : st === 'off' ? `${dayW} 휴무예요`
      : notOn ? `${dayW} 배치 없음`
      : isSpare ? `${dayW} ${heroPart} 스페어${posTxt}` : '대기 중';
  }
  $('heroSub').textContent = st === 'your_turn' ? '앞 순번이 모두 찼어요. 지금 바로 출근 준비하세요.'
    : (isWork && !s.teeTime) ? '순번상 근무권에 들었어요. 티오프가 매칭되면 시간을 알려드릴게요.'
    : (isWork && off >= 1) ? `${dayW} 근무예요. 아직 여유 있으니 출발 시각을 확인해두세요.`
    : isWork ? '아래 시간에 맞춰 움직이면 됩니다.'
    : offRemoved ? '최신 배치표에서 순번이 빠졌어요.'
    : offSick ? '무리하지 말고 몸부터 잘 회복해요.'
    : offVac ? (off >= 1 ? '잘 다녀오세요. 배치표 걱정은 내려놓고요.' : '오늘은 푹 놀다 오세요.')
    : offClosed ? `${heroPart}가 휴장이라 근무가 없어요.`
    : offBoard ? '팀이 적어 순번 밖이에요. 본인 휴무가 아니라 대바로 들어갈 수 있어요.'
    : st === 'off' ? (off >= 1 ? `${dayW}은 예정된 근무가 없어요. 미리 푹 쉬어요.` : '예정된 근무가 없어요. 오늘은 푹 쉬어요.')
    : notOn ? `${dayW} ${heroPart} 배치표에 이름이 아직 없어요. 배치되면 바로 알려드릴게요.`
    : isSpare ? '아래에서 대기 순번과 확정선을 확인하세요.'
    : '아직 상황이 확정되지 않았어요.';
  // ★부별 동일 수준: focus 라운드의 리치 보드(근무 게이지 or 스페어 순번리스트)를 항상 그린다.
  //  3부 단독일은 focus=대표 → 기존과 동일. 1·2부 단독/다중 라운드도 같은 수준의 보드를 받는다.
  _lastBoardArgs = { state: s, commute: commuteV, dayOffset: off, date: (s.date || t.date), part: focusPart };
  renderBoard(_lastBoardArgs);
  renderRoundsStack(t);
}
// ── 하루 흐름(다중 라운드) — 미니맵 + 라운드 사이(현장/자유) + 비대표 라운드 카드 ──
//  ★대표 라운드(히어로)는 위 실시간 게이지가 담당 → 카드는 비대표만(중복 방지). 미니맵엔 전체 라운드.
//   라운드가 하나(단독일)면 숨김 → 히어로만, 기존과 100% 동일(회귀 0).
const PART_KO = { '1': '1부', '2': '2부', '3': '3부' };
const durKo = (m) => { m = Math.max(0, Math.round(m)); const h = Math.floor(m / 60), mi = m % 60; return (h ? `${h}시간 ` : '') + (mi || !h ? `${mi}분` : ''); };
const roundOrd = (r) => { const m = toMin(r.teeTime); return m != null ? m : ({ '1': 360, '2': 700, '3': 1027 }[r.part] || 1200); };
const roundEnd = (r) => roundOrd(r) + 150;   // 티오프 + ~2.5h = 종료 근사
// ── focus(현재 활성 라운드) — 히어로·실시간 게이지가 담당할 라운드. 아침엔 1부, 저녁엔 3부로 자동 이동. ──
//  아직 안 끝난 첫 라운드(=지금 향하는 곳). 전부 종료면 마지막 라운드(막 라운드/근무 중 잔상).
function focusIdx(rounds, future) {
  const d = new Date(); const now = d.getHours() * 60 + d.getMinutes();
  let i = rounds.findIndex((r) => future || now < roundEnd(r));
  if (i < 0) i = rounds.length - 1;
  return i;
}
// 라운드 1장 → 대표 상태(state)로 재구성. 비대표 focus 라운드를 대표부처럼 리치 렌더하기 위함.
//  ★대표부 focus는 재구성하지 않고 실제 t.state를 그대로 씀(회귀 0) — pickFocus 참고.
function roundState(r) {
  const s = {
    part: `${r.part}부`, status: r.status, teeTime: r.teeTime || '', course: r.course || '',
    myPosition: r.myPosition || null, cutLine: r.cutLine || null, cutoffName: r.cutoffName || '',
    roster3: Array.isArray(r.roster3) ? r.roster3 : [], teeGrid: Array.isArray(r.teeGrid) ? r.teeGrid : [],
    assign: r.assign || '', date: r.date || '',
  };
  const sp = roundSelfPos(r, lastToday); if (sp) s._selfPos = sp;
  return s;
}
// 대표가 아닌 부의 '본인이 고친 순번' — 서버 라운드엔 _selfPos 가 안 실린다. 그날 적은 대바 기록(swaps)으로 되살린다(12/14).
//  이게 빠지면 화면이 배치표 순번(대바 칸 '윤형수(김홍구)' 9번)을 내 자리로 보고, 스페어 판을 못 그려 '순번 고치기'가 사라진다.
function roundSelfPos(r, t) {
  if (r && r._selfPos) return r._selfPos;
  const sws = (t && t.swaps && t.swaps[String(r && r.part)]) || [];
  const me = String(boardOwnerName() || '').replace(/\s/g, ''), pos = Number(r && r.myPosition) || 0;
  if (!me || !pos || !sws.length) return null;
  const m = sws.find((x) => x && x.name === me && Number(x.to) === pos);
  if (m) return { pos, orig: { myPosition: Number(m.from) || 0 }, admin: !!m.admin };
  const p = sws.find((x) => x && x.partner === me && Number(x.from) === pos);
  if (p) return { pos, orig: { myPosition: Number(p.to) || 0 }, by: true, byName: p.name || '' };
  return null;
}
// 히어로·게이지가 담당할 focus 라운드 선택. { part, state, commute } 또는 null(라운드 없음=휴무/미상).
//  ★focus가 대표부면 실제 t.state/t.commute를 그대로(기존 3부 경로 100% 보존). 비대표만 재구성.
function pickFocus(t, rounds, future) {
  if (!rounds.length) return null;
  const primary = String((t && t.primaryPart) || '3');
  // ★대표가 휴무(off)면 그날은 쉬는 날 — 비대표 라운드(잘못 잡힌 2부 스페어 등)가 히어로를 뺏지 못하게
  //  실제 근무(work)로 확정된 라운드가 아니면 focus를 포기하고 t.state(휴무)를 그대로 쓴다.
  if (t && t.state && t.state.status === 'off') {
    const w = rounds.find((r) => r.kind === 'work' && r.teeTime);
    if (!w) return null;
    if (String(w.part) === primary) return { part: primary, state: t.state, commute: t.commute };
    return { part: String(w.part), state: roundState(w), commute: w.commute };
  }
  const i = focusIdx(rounds, future);
  const r = rounds[i]; if (!r) return null;
  if (String(r.part) === primary) return { part: String(r.part), state: t.state, commute: t.commute };
  return { part: String(r.part), state: roundState(r), commute: r.commute };
}
function renderRoundsStack(t) {
  const el = $('round2Slot');
  if (!el) return;
  const rounds = (Array.isArray(t && t.rounds) ? t.rounds.slice() : []).sort((a, b) => roundOrd(a) - roundOrd(b));
  if (rounds.length <= 1) { el.hidden = true; el.innerHTML = ''; return; }   // 단독일 → 히어로만(기존 동일)
  const off = Number(t && t.dayOffset) || 0;
  const dayW = off <= 0 ? '오늘' : off === 1 ? '내일' : off === 2 ? '모레' : '';
  const future = off >= 1;
  const d = new Date(); const now = d.getHours() * 60 + d.getMinutes();
  let curIdx = rounds.findIndex((r) => future || now < roundEnd(r));
  if (curIdx < 0) curIdx = rounds.length;   // 전부 종료
  // 히어로 게이지가 담당하는 focus 라운드(= 카드에서 제외해 중복 방지). active 없으면 마지막.
  const focusPart = String((rounds[curIdx] || rounds[rounds.length - 1] || {}).part || (t && t.primaryPart) || '3');

  // 요약(라운드 수·홀) — '탕' 표현 금지
  const works = rounds.filter((r) => r.kind === 'work').length;
  const summary = works >= 2 ? `${dayW} · <b>${works}라운드 · ${works * 18}홀</b>` : `${dayW} 라운드`;

  // 미니맵
  let mini = '<div class="df-map">';
  rounds.forEach((r, i) => {
    const done = !future && now >= roundEnd(r);
    const cur = i === curIdx;
    const sp = r.kind === 'spare';
    const tee = sp ? '대기' : (r.teeTime || '미정');
    mini += `<div class="df-node${done ? ' done' : ''}${cur ? ' cur' : ''}${sp ? ' sp' : ''}"><span class="df-dot">${done ? CHECK_SVG : (i + 1)}</span><span class="df-lbl"><span class="pc${r.part}">${PART_KO[r.part] || ''}</span> ${esc(tee)}</span></div>`;
    if (i < rounds.length - 1) {
      const gm = roundOrd(rounds[i + 1]) - roundEnd(r);
      mini += `<span class="df-link${done ? ' done' : ''}${gm >= 180 ? ' free' : ' onsite'}"></span>`;
    }
  });
  mini += '</div>';

  // 라운드 사이(현재 이전 끝 ~ 다음 시작 전) — 붙음=현장대기 / 뜸=자유시간
  let between = '';
  if (!future && curIdx > 0 && curIdx < rounds.length) {
    const cur = rounds[curIdx], prev = rounds[curIdx - 1];
    const c = cur.commute; const eng = c ? (toMin(c.standby) ?? toMin(c.leave)) : roundOrd(cur);
    if (eng != null && now >= roundEnd(prev) && now < eng) {
      const gm = roundOrd(cur) - roundEnd(prev), free = gm >= 180, left = eng - now;
      between = free
        ? `<div class="df-gap free"><span class="df-gi">${COFFEE_SVG}</span><div class="df-gt"><b>자유시간 · 공백 ${durKo(gm)}</b><span>집에 다녀오거나 근처에서 볼 일 보세요 · 복귀 목표 ${esc(hhmm(eng))}</span></div><div class="df-gc">복귀까지<b>${durKo(left)}</b></div></div>`
        : `<div class="df-gap onsite"><span class="df-gi">${FLAG_SVG}</span><div class="df-gt"><b>골프장에서 백대기하며 대기</b><span>${PART_KO[prev.part]} 끝 · 바로 이어서 ${PART_KO[cur.part]} · 공백 ${durKo(gm)}</span></div><div class="df-gc">백대기까지<b>${durKo(left)}</b></div></div>`;
    }
  }

  const cards = rounds.filter((r) => String(r.part) !== focusPart).map(roundCard).join('');
  el.innerHTML = `<div class="df-wrap"><div class="df-sum">${summary}</div>${mini}${between}${cards}</div>`;
  el.hidden = false;
}
// 라운드 1장 카드 — 근무면 티오프·집/도착/백대기, 스페어면 순번·앞에 N명. 부별 색(1부 분홍·2부 하늘·3부 보라).
//  ★복수 근무 표시라 1부는 배정유형 무관하게 그냥 '1부'(조출 접미사 없음 — 사용자 규칙).
function roundCard(r) {
  const partHtml = `<span class="pc${r.part} df-pp">${PART_KO[r.part] || ''}</span>`;
  const isWork = r.kind === 'work';
  if (isWork) {
    const c = r.commute || null;
    const crsKo = r.course === 'IN' ? '인' : r.course === 'OUT' ? '아웃' : '';
    const crs = crsKo ? `<span class="df-crs">${crsKo}코스</span>` : '';
    const legs = (r.teeTime && c) ? `<div class="df-legs"><span>${HOUSE_SVG} ${esc(c.leave)}</span><span>${PIN_SVG} ${esc(c.arrive)}</span><span>${FLAG_SVG} ${esc(c.standby)}</span></div>` : '';
    return `<div class="df-card"><div class="df-ch">${partHtml}<span class="df-tag work">근무</span></div><div class="df-tee">티오프 <b>${esc(r.teeTime || '미정')}</b> ${crs}</div>${legs}</div>`;
  }
  const pos = Number(r.myPosition) || 0, cut = Number(r.cutLine) || 0;
  const sparePos = (cut && pos > cut) ? (pos - cut) : pos;
  const ahead = (cut && pos > cut) ? Math.max(0, pos - cut - 1) : Math.max(0, pos - 1);
  const posTxt = pos ? `스페어 ${sparePos}번 · 앞에 ${ahead}명` : '대기';
  return `<div class="df-card sp"><div class="df-ch">${partHtml}<span class="df-tag spare">스페어</span></div><div class="df-note">${posTxt} — 팀이 차면 알려드릴게요.</div></div>`;
}
// 오른쪽(백대기 방향)을 향한 자동차 SVG. driving=true면 바퀴 회전·배기 연기·바람 라인 모션.
function carSVG(driving) {
  const spin = driving ? '<animateTransform attributeName="transform" attributeType="XML" type="rotate" from="0 0 0" to="360 0 0" dur="0.55s" repeatCount="indefinite"/>' : '';
  const wheel = (cx) => `<g transform="translate(${cx} 17.9)"><circle r="3.3" fill="#242a26"/><circle r="1.2" fill="#93998f"/><g stroke="#c9cec7" stroke-width=".7">${spin}<line x1="-2.9" x2="2.9"/><line y1="-2.9" y2="2.9"/><line x1="-2" y1="-2" x2="2" y2="2"/><line x1="-2" y1="2" x2="2" y2="-2"/></g></g>`;
  const puff = (begin) => `<circle cx="7" cy="16.5" r="1"><animate attributeName="opacity" values="0;.6;0" dur="1.3s" begin="${begin}" repeatCount="indefinite"/><animate attributeName="cy" values="16.5;11" dur="1.3s" begin="${begin}" repeatCount="indefinite"/><animate attributeName="cx" values="7;2" dur="1.3s" begin="${begin}" repeatCount="indefinite"/><animate attributeName="r" values=".7;2.3" dur="1.3s" begin="${begin}" repeatCount="indefinite"/></circle>`;
  const line = (y, begin) => `<line x1="2" y1="${y}" x2="6" y2="${y}"><animate attributeName="opacity" values=".7;0" dur="0.6s" begin="${begin}" repeatCount="indefinite"/><animate attributeName="x1" values="6;-1" dur="0.6s" begin="${begin}" repeatCount="indefinite"/><animate attributeName="x2" values="10;3" dur="0.6s" begin="${begin}" repeatCount="indefinite"/></line>`;
  const smoke = driving ? `<g fill="#aeb9b0">${puff('0s')}${puff('0.65s')}</g>` : '';
  const speed = driving ? `<g stroke="#c98b8b" stroke-width="1.2" stroke-linecap="round">${line(8, '0s')}${line(12, '0.3s')}</g>` : '';
  return `<svg class="carsvg${driving ? ' drv' : ''}" viewBox="0 0 44 24" width="42" height="23" aria-hidden="true">
    ${speed}${smoke}
    <path d="M6 16.4 L6 14.6 Q6 13.2 7.6 13.1 L12 12.9 Q14.6 9 19.4 8.9 L26.5 8.9 Q30.6 9.1 32.6 12.7 L36.2 13 Q38.8 13.3 38.8 15.2 L38.8 16.6 Q38.8 17.7 37.4 17.7 L7.4 17.7 Q6 17.7 6 16.4 Z" fill="#c0392b"/>
    <path d="M14 12.6 Q15.9 9.9 19.5 9.8 L22.8 9.8 L22.8 12.6 Z M24.1 9.8 L26.2 9.9 Q29.2 10.1 30.8 12.6 L24.1 12.6 Z" fill="#e8eef0"/>
    <circle cx="37.4" cy="15.5" r="1" fill="#ffe08a"/>
    ${wheel(14.5)}${wheel(31)}
  </svg>`;
}

// 골프백 SVG — 백대기(도착·준비) 단계 아이콘. 클럽이 위로 삐죽, 초록 백·황토 클럽헤드.
function golfBagSVG() {
  return `<svg class="bagsvg" viewBox="0 0 24 30" width="19" height="24" aria-hidden="true">
    <defs><linearGradient id="mtl" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#eef1f3"/><stop offset=".5" stop-color="#bcc2c7"/><stop offset="1" stop-color="#8f979d"/>
    </linearGradient></defs>
    <g stroke="#8a7350" stroke-width="1.5" stroke-linecap="round">
      <line x1="9" y1="9" x2="7.4" y2="2.2"/><line x1="12" y1="8.6" x2="12" y2="1.3"/><line x1="15" y1="9" x2="16.6" y2="2.6"/>
    </g>
    <circle cx="7.2" cy="2.1" r="1.6" fill="url(#mtl)"/><circle cx="12" cy="1.3" r="1.6" fill="url(#mtl)"/><circle cx="16.8" cy="2.6" r="1.6" fill="url(#mtl)"/>
    <rect x="6.4" y="8.6" width="11.2" height="19.2" rx="5.6" fill="#26292b"/>
    <ellipse cx="12" cy="9.1" rx="5.6" ry="1.9" fill="#111315"/>
    <rect x="8.4" y="15.5" width="7.2" height="6.2" rx="2.2" fill="#3a3f42"/>
    <path d="M7 11.5 Q2.6 18 7.6 25.5" stroke="#c3c8c4" stroke-width="1.3" fill="none"/>
  </svg>`;
}

// 집 SVG — 출발 전(집에 있음) 상태 아이콘. 초록 지붕·크림 벽·문·창·굴뚝.
function homeSVG() {
  return `<svg class="homesvg" viewBox="0 0 28 26" width="22" height="20" aria-hidden="true">
    <rect x="19.4" y="5" width="2.4" height="5.6" fill="#7a4a3a"/>
    <path d="M1.6 13.4 L14 3 L26.4 13.4 Z" fill="#c0392b" stroke="#96271d" stroke-width=".6" stroke-linejoin="round"/>
    <rect x="6" y="12.6" width="16" height="11.4" rx="1.3" fill="#f4ecda" stroke="#b79b6e" stroke-width=".9"/>
    <rect x="7.8" y="15" width="3.8" height="3.8" rx=".5" fill="#bcd6e0" stroke="#9fb9c4" stroke-width=".4"/>
    <rect x="12.6" y="16.6" width="5.2" height="7.4" rx=".8" fill="#8a5a2b"/>
    <circle cx="16.6" cy="20.3" r=".65" fill="#e8c877"/>
  </svg>`;
}

// bd = { state, commute, dayOffset, date, part } — focus(활성) 라운드 뷰. 어느 부든 동일 수준으로 렌더.
// ★20초 시계가 다시 그릴 때도 히어로가 보여 주는 바로 그 부(focus)로 그린다(12/9). 예전엔 대표 부(3부) 자료를 그대로 넘겨,
//  1부·3부를 같이 뛰는 날 아침이면 제목은 '1부 근무 확정'인데 20초 뒤 출발·티오프 시각이 3부 것으로 바뀌었다.
//  (12/14 대표 3부·2부 스페어인 날엔 20초마다 '배치표 전' 판으로 바뀌었다 30초 뒤 돌아오기를 되풀이했다.)
let _lastBoardArgs = null;
function renderBoard(bd) {
  const slot = $('boardSlot'); if (!slot) return;
  const s = bd.state, st = s.status;
  const partLabel = buName(bd.part || '3');
  // 휴무=코스 일러스트 모드. 단, 순번 제외(removed)는 시적 쉼 모드가 아니라 담백한 글래스 안내 → hero-off 끔.
  const heroEl = $('todayHero'); if (heroEl) heroEl.classList.toggle('hero-off', st === 'off' && s.offReason !== 'removed');
  const isWork = st === 'assigned' || st === 'work' || st === 'your_turn';
  const c = bd.commute;

  if (isWork && c && toMin(c.leave) != null && toMin(c.arrive) != null && toMin(c.standby) != null && toMin(c.tee) != null) {
    // 초 단위까지 반영해 실시간으로 게이지·아이콘이 함께 채워지며 이동하도록.
    const d = new Date();
    const nowS = d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds();
    const L = toMin(c.leave) * 60;    // 출발(집)
    const A = toMin(c.arrive) * 60;   // 도착(백대기 10분 전)
    const B = toMin(c.standby) * 60;  // 백대기(티오프 50분 전)
    const T = toMin(c.tee) * 60;      // 티오프
    const nowMinNow = Math.floor(nowS / 60);
    const off = Number(bd.dayOffset) || 0;
    const dayW = off <= 0 ? '오늘' : off === 1 ? '내일' : off === 2 ? '모레' : (bd.date || `${off}일 뒤`);
    // 5단계: 0 출발전 / 1 이동중(집→도착) / 2 도착(백대기 대기 10분) / 3 백대기중(→티오프) / 4 근무중
    //  ★가운데 지점은 '도착'(도착 전) ↔ '백대기'(도착 이후)로 라벨·시각이 전환된다.
    //  ★미래 근무일(off>=1)은 아직 시작 전 → '출발 전' 고정(게이지 0).
    let phase;
    if (off >= 1)      phase = 0;
    else if (nowS < L) phase = 0;
    else if (nowS < A) phase = 1;
    else if (nowS < B) phase = 2;
    else if (nowS < T) phase = 3;
    else               phase = 4;
    // 가운데 지점 morph: 도착 전이면 '도착'(=출근시각), 도착 이후면 '백대기'
    //  ★샷건처럼 고정 시간표인 날(c.fixed)의 가운데 지점은 백대기가 아니라 '출석 확인'이다 — 늦으면 벌당.
    const midKo = c.fixed ? '출석 확인' : '백대기';
    const midLabel = phase <= 1 ? '도착' : midKo;
    const midTime  = phase <= 1 ? c.arrive : c.standby;
    // 게이지·타깃(초 단위 실시간 이동). animate=true인 구간만 실시간 채움.
    let big, cap, pct, targetPct, targetS, animate;
    if (phase === 0)      { big = c.leave;   cap = off >= 1 ? `${dayW} ${c.leave} 출발` : `출발까지 ${gap(Math.round((L - nowS) / 60))}`; pct = 0;  targetPct = 0;   targetS = L; animate = false; }
    else if (phase === 1) { big = c.arrive;  cap = `도착까지 ${gap(Math.round((A - nowS) / 60))}`;   pct = 50 * (nowS - L) / Math.max(1, A - L); targetPct = 50;  targetS = A; animate = true; }
    else if (phase === 2) { big = c.standby; cap = `백대기까지 ${gap(Math.round((B - nowS) / 60))}`; pct = 50;                                   targetPct = 50;  targetS = B; animate = false; }
    else if (phase === 3) { big = c.tee;     cap = `티오프까지 ${gap(Math.round((T - nowS) / 60))}`; pct = 50 + 50 * (nowS - B) / Math.max(1, T - B); targetPct = 100; targetS = T; animate = true; }
    else                  { big = c.tee;     cap = '근무 중';                                        pct = 100; targetPct = 100; targetS = T; animate = false; }
    pct = Math.max(0, Math.min(100, pct));
    const act = off >= 1 ? `${dayW} 출발 준비`
      : ['집에서 출발 준비', '골프장으로 이동 중', `도착 · ${midKo} 대기`, `${midKo} · 티오프 준비`, '근무 중'][phase];
    const crs = s.course ? ` ${esc(s.course)}` : '';
    // 지점 상태(done=지남·노랑, next=다음 목표·글로우)
    const pStart = phase === 0 ? 'next' : 'done';
    const pMid   = (phase === 1 || phase === 2) ? 'next' : (phase >= 3 ? 'done' : '');
    const pEnd   = phase === 3 ? 'next' : (phase >= 4 ? 'done' : '');
    // 🏠 출발전(0) / 🚗 이동(1) / 골프백 백대기(2·3) / 🏌️ 근무중(4)
    const homeHtml = phase === 0 ? `<span class="ricon home" style="left:0%">${homeSVG()}</span>` : '';
    const carHtml = phase === 1 ? `<span class="ricon car" style="left:${pct}%">${carSVG(true)}</span>` : '';
    const bagHtml = (phase === 2 || phase === 3) ? `<span class="ricon prep" style="left:${phase === 2 ? 50 : pct}%">${golfBagSVG()}</span>` : '';
    const golferHtml = phase === 4 ? `<span class="ricon golfer" style="left:100%">${golfBagSVG()}</span>` : '';
    const filling = animate ? ' filling' : '';
    // ★출발 미리 알림은 회원이 설정에서 고른다(안 받음·10·20·30분 전). 안 받으면 출발 시각 정각 알림만 온다.
    const lb = Math.max(0, Number(((meState && meState.prefs) || {}).leaveBefore ?? 10) || 0);
    const alert = phase === 0 ? [`${off >= 1 ? dayW + ' ' : ''}${hhmm(Math.round(L / 60) - lb)}에 출발 알림을 보내드릴게요`, off >= 1 ? '출발 전' : (lb ? lb + '분 전' : '출발 시각')]
      : phase === 1 ? [`곧 골프장 도착 예정(${c.arrive})`, '이동 중']
      : phase === 2 ? [`${midKo} 시간(${c.standby})까지 잠시 대기`, '도착']
      : phase === 3 ? [`티오프(${c.tee}) 준비 시간이에요`, c.fixed ? '출석 확인 후' : '백대기 중']
      : ['좋은 라운드 되세요!', '근무 중'];
    slot.innerHTML = `<div class="actionboard">
      <div class="actiontop"><b>다음 행동 · ${act}</b><span class="clock">현재 ${hhmm(nowMinNow)}</span></div>
      <div class="nextline"><strong>${esc(big)}</strong><span>${cap}</span></div>
      <div class="rail2">
        <i class="track"></i><i class="fill${filling}" style="width:${pct}%"></i>
        ${bagHtml}${carHtml}${homeHtml}${golferHtml}
        <i class="rp ${pStart}" style="left:0"></i>
        <i class="rp ${pMid}" style="left:50%"></i>
        <i class="rp ${pEnd}" style="left:100%"></i>
      </div>
      <div class="railtext3">
        <div class="rt l ${phase >= 1 ? 'done' : (phase === 0 ? 'next' : '')}"><b>출발</b><time>${esc(c.leave)}</time></div>
        <div class="rt c ${phase >= 3 ? 'done' : ((phase === 1 || phase === 2) ? 'next' : '')}"><b>${midLabel}</b><time>${esc(midTime)}</time></div>
        <div class="rt r ${phase >= 4 ? 'done' : (phase === 3 ? 'next' : '')}"><b>티오프</b><time>${esc(c.tee)}</time></div>
      </div>
      <div class="alert"><span>${alert[0]}</span><b>${alert[1]}</b></div>
      <div class="minirow">
        <div class="mini"><span>${midKo} <small>${c.fixed ? esc(c.note || '고정 시간표') : `티오프 ${c.backWaitMin || 50}분 전`}</small></span><b>${esc(c.standby)}</b></div>
        <div class="mini"><span>티오프</span><b>${esc(c.tee)}<small>${crs}</small></b></div>
      </div>
    </div>`;
    // ★실시간 진행: 현재 위치에서 다음 지점까지 남은 시간 동안 게이지·아이콘을 선형으로 이동.
    if (animate) {
      const remMs = Math.max(0, (targetS - nowS) * 1000);
      const fillEl = slot.querySelector('.fill');
      const iconEl = slot.querySelector(phase === 1 ? '.ricon.car' : '.ricon.prep');
      if (fillEl && remMs > 0) {
        fillEl.style.transition = 'none'; fillEl.style.width = pct + '%';
        if (iconEl) { iconEl.style.transition = 'none'; iconEl.style.left = pct + '%'; }
        void fillEl.offsetWidth; // reflow — 시작점 고정 후 목표로 선형 이동
        fillEl.style.transition = `width ${remMs}ms linear`; fillEl.style.width = targetPct + '%';
        if (iconEl) { iconEl.style.transition = `left ${remMs}ms linear`; iconEl.style.left = targetPct + '%'; }
      }
    }
    return;
  }
  // 티오프 미배정(스페어/휴무/미상) — 시간 지어내지 않음.
  //  ★순번 제외(removed)는 평소 휴무(시적 일러스트)와 달리 사실만 담은 글래스 안내 카드.
  //  ★휴무 일러스트는 이미 떠 있으면 다시 안 꽂는다 — 깃발 SMIL이 폴링마다 리셋/정지되지 않게(끊김 없는 펄럭).
  if (st === 'off') {
    if (s.offReason === 'removed') slot.innerHTML = removedBoardHTML(s);
    else if (s.offType === 'sick') { if (!slot.querySelector('.off-sick')) slot.innerHTML = sickBoardHTML(); }
    else if (!slot.querySelector('.off-course')) slot.innerHTML = offCourseHTML();
  }
  else if (st === 'spare' || st === 'waiting' || st === 'near') slot.innerHTML = renderSpareBoard(s, partLabel);
  else if (st === 'your_turn') slot.innerHTML = `<div class="board-plain"><b style="color:#bd312d">지금 바로 출근 준비하세요.</b> 티오프가 올라오면 시간 안내로 바뀝니다.</div>`;
  else slot.innerHTML = '';
}

// 이름 느슨한 일치 — 판독 글자변형(예: 김홍구↔김흥구) 허용. 공백 제거 후 완전일치 또는 같은 길이 1글자 차.
// ★배치표 칸 "원래(바뀐 사람)"이면 그 칸 사람은 괄호 안이다(대바). "김정미(찾근)"처럼 괄호가 근무 태그면 앞 이름.
//  서버(boardreader parseCell·judge)와 같은 규칙 — 이걸 몰라 괄호 칸에서 '나'를 못 찾고 순번표가 사라졌다(11/23).
const CELL_TAG_RE = /^(찾근|조출|프조|포조|당조|포찾|당찾|후출|정출|선발|당번|프리|벌당|배치|콜|정근|휴무|휴가|병가|연차|반차|월차|격리|54|[123](,[123])*)$/;
function occName(cell) {
  const c = String(cell || '').replace(/\s/g, '');
  const m = c.match(/^([^()]*)\(([^)]*)\)/);
  if (m && /^[가-힣]{2,4}$/.test(m[2]) && !CELL_TAG_RE.test(m[2])) return m[2];
  return c.replace(/\(.*?\)/g, '');
}
// ★회원이 적은 대바를 배치표 위에 얹는다(12/14 사용자 결정 '상대 이름까지 적기').
//  간 자리 = '주인(나)', 떠난 자리 = '주인(상대)'. 두 사람이 배치표에 서 있던 그 밖의 자리는 누가 섰는지 모르니 '확인 필요'.
//  배치표 칸 글자 형식('주인(대체자)')을 그대로 써서, 대바 댓글로 바뀐 칸과 똑같이 읽힌다.
function swapView(roster, swaps) {
  const out = Array.isArray(roster) ? roster.slice() : [];
  const unsure = new Set();
  if (!Array.isArray(swaps) || !swaps.length) return { roster: out, unsure: [] };
  const own = (c) => (String(c || '').replace(/\s/g, '').match(/^[가-힣]{2,4}/) || [''])[0];
  const put = (p, who) => { if (!(p >= 1 && p <= out.length) || !who) return; const o = own(out[p - 1]); out[p - 1] = (o && o !== who) ? `${o}(${who})` : who; unsure.delete(p); };
  // 누가 '나 여기 섰다'고 적은 자리(to)는 아는 자리 — 다른 사람이 거길 떠났다고 적어도 '확인 필요'로 돌리지 않는다.
  //  (12/14 곽호완 29→22: 29번은 김홍구가 들어갔다고 적은 자리인데 '확인 필요'가 붙었다)
  const said = (who) => new Set(swaps.filter((x) => x && x.name !== who).map((x) => Number(x.to) || 0));
  for (const s of swaps) {
    const to = Number(s.to) || 0, from = Number(s.from) || 0;
    const movers = [s.name, s.partner].filter(Boolean);
    out.forEach((c, i) => { const p = i + 1; if (p !== to && p !== from && movers.includes(occName(c))) unsure.add(p); });
    put(to, s.name);
    if (from && from !== to) { if (s.partner) put(from, s.partner); else if (!said(s.name).has(from)) unsure.add(from); }
  }
  return { roster: out, unsure: [...unsure] };
}
function nameLooseEq(a, b) {
  const na = String(a || '').replace(/\s/g, ''), nb = String(b || '').replace(/\s/g, '');
  if (!na || !nb) return false;
  if (na === nb) return true;
  if (na.length !== nb.length) return false;
  let diff = 0;
  for (let i = 0; i < na.length; i++) if (na[i] !== nb[i]) diff++;
  return diff <= 1;
}

// 스페어(대기) 대시보드 — '대기 순번 리스트'(깔끔 리스트 확정안). 실데이터로 그림.
//  ★partLabel(1부/2부/3부) — focus 라운드의 부에 맞춰 헤더 라벨을 표기(부별 동일 수준).
function renderSpareBoard(s, partLabel = '3부') {
  const roster = Array.isArray(s.roster3) ? s.roster3 : [];
  const nameAt = (p) => (typeof p === 'number' && p >= 1 && roster[p - 1]) ? roster[p - 1] : '';
  // 티오프표(순번→시각) — 확정된 사람 이름 옆에 매칭 티오프 시간을 함께 보여준다.
  const grid = Array.isArray(s.teeGrid) ? s.teeGrid : [];
  const teeAt = (p) => { const g = grid.find((x) => Number(x.pos) === p); return g && g.time ? g.time : ''; };
  const cut = Number(s.cutLine) || 0;

  // ★명단에서 내 이름을 직접 찾아 순번을 확정한다(정확·자기일관 우선).
  //  서버가 잠가둔 myPosition과 최신 명단이 한 칸 어긋나도, '표시 이름'과 '내 위치'가
  //  같은 배열(roster)에서 나오므로 순번 리스트가 간헐적으로 숨겨지던 문제를 없앤다.
  // ★테스터가 회원을 골라 볼 땐 그 회원 실명으로 '나'를 찾는다(테스터 이름으로 찾으면 명단에 없어 리스트가 안 뜸).
  const myName = ((testerAsMember && _boardOwnerName) ? _boardOwnerName : (meState && meState.profile && meState.profile.boardName || '')).trim();
  const norm = (x) => String(x || '').replace(/\s/g, '');
  const mn = norm(myName);
  let myIdx = mn ? roster.findIndex((nm) => occName(nm) === mn) : -1;   // 정확 일치 우선(괄호 칸은 괄호 안 사람)
  if (myIdx < 0 && mn) myIdx = roster.findIndex((nm) => nameLooseEq(occName(nm), myName)); // 없으면 1글자 오차 허용
  // 아직 내 이름(프로필)을 못 받았지만 서버 순번이 명단 안이면, 서버 순번을 임시로 신뢰해 리스트를 그린다.
  //  (프로필 로드되면 loadMe가 재렌더 → 이름 기준으로 정밀화). 부팅 레이스로 폴백 뜨던 문제 방지.
  const serverPos = Number(s.myPosition) || 0;
  // ★이름으로 못 찾아도 서버 순번이 명단 안이면 그 순번으로 그린다 — 숫자 요약 화면으로 떨어지지 않게(11/23).
  const trustByPos = myIdx < 0 && serverPos >= 1 && roster.length >= serverPos;
  const myPos = myIdx >= 0 ? myIdx + 1 : serverPos;

  const rowHTML = (p, kind) => {
    const nm = nameAt(p);
    const tee = teeAt(p);
    let st, badge;
    if (kind === 'done') { st = nm || '확정'; badge = '<span class="sp-badge sp-b-work">근무</span>'; }
    else if (kind === 'me') { st = nm || myName || '나'; badge = '<span class="sp-badge sp-b-me">나</span>'; }
    else { st = nm || '대기'; badge = '<span class="sp-badge sp-b-wait">스페어</span>'; }
    const teeHtml = tee ? `<span class="sp-tee">${esc(tee)}</span>` : '';
    return `<div class="sp-row ${kind}"><span class="no">${p}</span><span class="st">${esc(st)}</span>${teeHtml}${badge}</div>`;
  };

  // 명단에서 내 이름을 못 찾고(정확 우선 미충족), 서버 순번으로도 신뢰 못하면 → 숫자 요약 폴백.
  if (myIdx < 0 && !trustByPos) {
    const mp = Number(s.myPosition) || 0;
    if (!mp) {
      // ★board(순번표)가 확보됐는데 내 이름이 없으면 '오늘 미배치', 아직 board 자체가 없으면 '불러오는 중'.
      if (roster.length) return `<div class="sp-board"><div class="sp-foot" style="border-top:0"><span class="sp-fi">${CLOCK_SVG}</span><span>오늘 <b>${esc(partLabel)} 배치표</b>에 이름이 아직 없어요. 배치되면 바로 알려드릴게요.</span></div></div>`;
      return `<div class="sp-board"><div class="sp-foot" style="border-top:0"><span class="sp-fi">${CLOCK_SVG}</span><span>대기 정보를 불러오는 중이에요. 배치표 소식이 오면 순번을 표시할게요.</span></div></div>`;
    }
    const ahead = (cut && mp > cut) ? Math.max(0, mp - cut - 1) : 0;
    if (!cut || mp <= cut) {
      return `<div class="sp-board"><div class="sp-foot" style="border-top:0"><span class="sp-fi">${CLOCK_SVG}</span>` +
        `<span>아직 <b>근무 확정 전</b>이에요 · 순번 <b>${mp}번</b>. 확정선 소식이 오면 앞으로 몇 명 남았는지 계산해 알려드릴게요.</span></div></div>`;
    }
    return `<div class="sp-board">
      <div class="sp-head">
        <div><div class="lbl">${partLabel} 대기 순번</div><div class="sp-cutinfo">현재 확정선 ${cut}번</div></div>
        <div class="sp-ahead"><b>${ahead}</b><span>내 앞</span></div>
      </div>
      <div class="sp-foot" style="border-top:0"><span class="sp-fi">${CLOCK_SVG}</span><span>내 순번 <b>${mp}번</b> · 확정선 <b>${cut}번</b> · 앞으로 <b>${ahead}명</b> 남았어요. 배치표 이름이 또렷이 읽히면 순번별로 표시할게요.</span></div>
    </div>`;
  }

  // ── 여기부터 명단 신뢰 O: 순번별 이름 리스트를 그린다 ──
  const hasCut = cut >= 1 && cut < myPos;
  const rows = [];
  if (hasCut) {
    const ahead = Math.max(0, myPos - cut - 1);
    // 확정 구간(커트라인 직전 2행)
    if (cut - 1 >= 1) rows.push(rowHTML(cut - 1, 'done'));
    rows.push(rowHTML(cut, 'done'));
    rows.push(`<div class="sp-cut"><i></i><b>확정선 · 여기까지 근무</b><i></i></div>`);
    // 대기 구간(길면 가운데 ⋯로 접기)
    const waitStart = cut + 1;
    if (myPos - 1 - waitStart <= 2) {
      for (let p = waitStart; p <= myPos - 1; p++) rows.push(rowHTML(p, 'wait'));
    } else {
      rows.push(rowHTML(waitStart, 'wait'));
      rows.push(`<div class="sp-row"><span class="no">⋯</span><span class="st">대기</span><span class="sp-badge sp-b-wait">스페어</span></div>`);
      rows.push(rowHTML(myPos - 1, 'wait'));
    }
    rows.push(rowHTML(myPos, 'me'));
    if (myPos + 1 <= roster.length) rows.push(rowHTML(myPos + 1, 'wait')); // 내가 마지막이면 뒤 행 없음
    return `<div class="sp-board">
      <div class="sp-head">
        <div><div class="lbl">${partLabel} 대기 순번</div><div class="sp-cutinfo">현재 확정선 ${cut}번</div></div>
        <div class="sp-ahead"><b>${ahead}</b><span>내 앞</span></div>
      </div>
      <div class="sp-list">${rows.join('')}</div>
    </div>`;
  }

  // 확정선 미정 — 순번은 아는데 확정선 소식이 아직. 내 주변 순번을 창(window)으로 보여준다.
  const start = Math.max(1, myPos - 3);
  for (let p = start; p < myPos; p++) rows.push(rowHTML(p, 'wait'));
  rows.push(rowHTML(myPos, 'me'));
  if (myPos + 1 <= roster.length) rows.push(rowHTML(myPos + 1, 'wait'));
  return `<div class="sp-board">
    <div class="sp-head">
      <div><div class="lbl">${partLabel} 대기 순번</div><div class="sp-cutinfo">확정선 소식 대기 중</div></div>
      <div class="sp-ahead"><b>${myPos}</b><span>내 순번</span></div>
    </div>
    <div class="sp-list">${rows.join('')}</div>
    <div class="sp-foot"><span class="sp-fi">${CLOCK_SVG}</span><span>확정선(“○○님까지”) 소식이 오면 앞으로 몇 명 남았는지 계산해 알려드릴게요.</span></div>
  </div>`;
}

/* ── 배치표 뷰(우리 부 전체 순번표) — 소식 피드를 대체. 이미 내려오는 roster3·teeGrid·cutLine만으로 그린다.
     날씨 씬(하늘+언덕) 배경 + 히어로(큰 티오프·최고/최저·체감) + 글래스 카드/타일 + 부 스위처(중복근무). ── */
let boardOrder = 'seq';   // 'seq'(순번순) | 'time'(시간순)
let boardActiveIdx = 0;   // 중복근무 시 활성 부(스위처·스와이프)
let boardSlideDir = 0;    // 부 전환 슬라이드 방향(−1 왼쪽/이전 · +1 오른쪽/다음 · 0 없음)
// 본배치 날짜를 기준으로 하루 전과 이틀 전의 마지막 배치표를 읽기 전용으로 연다.
let boardPrevOn = false;
let boardPrev = null;     // { iso, parts } — /api/boards?date=
const isoAddDays = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
function boardDayISO() {
  const t = lastToday, a = (t && !t.empty && t.date) ? isoOfLabel(t.date) : '';
  if (a) return a;
  const b = (otherBoards || []).map((x) => x.targetISO).filter(Boolean).sort().pop();
  if (b) return b;
  const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
}
function boardDayShort(iso) { const d = new Date(iso + 'T12:00:00Z'); return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일(${'일월화수목금토'[d.getUTCDay()]})`; }
function toggleBoardPrev() {
  if (!boardPrevOn) return showBoardPast(1);
  DidiWait.cancel();
  const originalPart = boardPrev?.originalPart;
  boardPrevOn = false; boardPrev = null;
  const i = boardRounds().findIndex(x => x.part === originalPart);
  boardActiveIdx = i < 0 ? boardFocusIdx() : i;
  renderFullBoard();
}
async function showBoardPast(offset) {
  if (offset !== 1 && offset !== 2) return;
  const prior = boardPrevOn ? boardPrev : null;
  const part = boardRounds()[boardActiveIdx]?.part;
  const baseISO = prior?.baseISO || boardDayISO();
  const iso = isoAddDays(baseISO, -offset);
  if (prior?.iso === iso && !prior.failed) return;
  const request = { iso, baseISO, offset, parts: null, originalPart: prior ? prior.originalPart : part };
  boardPrev = request;
  boardPrevOn = true; boardActiveIdx = 0;
  renderFullBoard();
  const done = DidiWait.begin(boardDayShort(iso) + ' 배치표를 찾아봐요', document.body.classList.contains('teeMode') ? $('teePending') : null);
  try {
    const res = await fetch('/api/boards?date=' + iso);
    const result = await res.json();
    if (!res.ok || !result.ok || result.date !== iso || !Array.isArray(result.parts)) throw new Error('Invalid board response');
    request.parts = result.parts;
  } catch {
    request.failed = true;
    request.parts = [];
  } finally { done(); }
  // 응답 순서가 바뀌어도 마지막으로 선택한 날짜만 반영한다.
  if (!boardPrevOn || boardPrev !== request) return;
  const i = boardPrevRounds().findIndex(x => x.part === (part || request.originalPart));
  boardActiveIdx = i < 0 ? 0 : i;
  renderFullBoard();
}
function boardPrevRounds() {
  const src = (boardPrev && boardPrev.parts) || [];
  return boardViewOnlyRounds(new Set(), '', boardOwnerName(), src)
    .map((r, i) => ({ ...r, prev: true, danbu: !!(src.find((b) => String(b.part) === r.part) || {}).danbu, dateMismatch: false }));
}
let lastWx = null;        // { hi, lo, feels } — loadWeather가 채움(히어로 온도)
// ★옆 부 배치표 — 내가 안 뛰는 부의 순번표(1·2·3부 전부 볼 수 있게). /api/boards = 각 부 판독 정본.
//  내 부는 절대 여기서 안 그린다(대시보드가 쓰는 today가 우선) — 두 소스가 같은 부를 그리면 화면이 갈라진다.
let otherBoards = null;
async function loadBoards() {
  // ★목록에 옆 부가 끼면 인덱스가 밀린다 — 보고 있던 '부'를 기억했다가 그 부로 되돌린다.
  //  (안 그러면 3부를 보다가 옆 부 도착 순간 1부로 튄다.)
  try {
    const r = await (await fetch('/api/boards')).json();
    const keepPart = boardRounds()[boardActiveIdx]?.part;
    otherBoards = Array.isArray(r.parts) ? r.parts : [];
    if (boardPrevOn) return;
    const i = keepPart ? boardRounds().findIndex((x) => x.part === keepPart) : -1;
    boardActiveIdx = i >= 0 ? i : boardFocusIdx();
  } catch { otherBoards = otherBoards || []; }   // 실패해도 내 부 배치표는 그대로 보인다
  if (document.body.classList.contains('on-board')) renderFullBoard();
}
// 날씨 하늘 백드롭 — 히어로 날씨 CSS(.hero.has-wx.w-*.wx-*)를 #skyBg에 그대로 재사용.
function applyBoardSky() {
  const sky = $('skyBg'); if (!sky) return;
  const cat = lastWxCat || 'clear';                 // 날씨 미확보 시에도 예쁜 하늘(기본 맑음)
  const mode = skyModeNow();
  const CATS = ['w-clear', 'w-cloud', 'w-rain', 'w-snow', 'w-storm'];
  sky.classList.remove(...CATS);
  sky.classList.add('has-wx', 'w-' + cat);
  sky.classList.toggle('wx-night', mode === 'night');
  sky.classList.toggle('wx-dusk', mode === 'dusk');
  sky.classList.toggle('wx-dawn', mode === 'dawn');
  const fx = $('skyFx'); if (fx) fx.innerHTML = wxFxHTML(cat, mode);
  document.body.classList.toggle('sky-night', mode === 'night');   // 카드 글래스 낮/밤 대비 전환
}
// t.rounds → 배치표 표시용 라운드 목록. roster3가 있는 라운드를 부 순서로. 각 라운드에 status/myPos/tee/course/cut 부여.
function boardStatusNorm(st) {
  if (st === 'assigned' || st === 'work' || st === 'your_turn') return 'work';
  if (st === 'spare' || st === 'waiting' || st === 'near') return 'spare';
  if (st === 'off') return 'off';
  return st || 'none';
}
function boardStatusKo(s) { return s === 'work' ? '근무' : s === 'spare' ? '스페어' : s === 'off' ? '휴무' : '미배치'; }
// ★인턴 칸은 언제나 /api/boards에서 가져온다 — 내 부든 옆 부든 한 출처.
//  화면 셋(앱·검수·대조)이 다른 걸 보면 "대조표엔 있는데 앱엔 없다"가 그대로 생긴다.
function internsOfPart(part) {
  const b = (otherBoards || []).find((x) => String(x.part) === String(part));
  return b && Array.isArray(b.interns) ? b.interns : [];
}
function boardRounds() {
  if (boardPrevOn) return boardPrevRounds();
  if (boardClosedToday()) return [];   // 휴장일엔 지난 영업일 배치표를 오늘 것처럼 안 띄운다(지난 배치표는 '전날 보기'로)
  const t = lastToday;
  // ★내 배치표가 없어도(휴무·미확보) 옆 부는 볼 수 있어야 한다 — 구경용만 그려서 돌려준다.
  if (!t || t.empty || !t.state) return boardViewOnlyRounds(new Set(), '');
  const myName = boardOwnerName();
  const norm = (x) => String(x || '').replace(/\s/g, '');
  const mn = norm(myName);
  const myPosOf = (roster, fallback) => {
    if (!mn) return Number(fallback) || 0;
    let i = roster.findIndex((nm) => occName(nm) === mn);
    if (i < 0) i = roster.findIndex((nm) => nameLooseEq(occName(nm), myName));
    return i >= 0 ? i + 1 : (Number(fallback) || 0);
  };
  const rounds = (Array.isArray(t.rounds) ? t.rounds.slice() : []).sort((a, b) => roundOrd(a) - roundOrd(b));
  // ★서버 라운드는 roster3·teeGrid 를 r 에 바로 싣는다(r.state 는 없다) — r.state 만 보던 탓에 대표 부(3부)가 아닌
  //  내 근무 부(대바로 들어간 2부 등)가 '구경용 옆 부'로 떨어져 내 자리가 '명단 밖'으로 보였다(12/14 사용자 지적).
  let src = rounds.map((r) => ({ r, st: r.state || (Array.isArray(r.roster3) && r.roster3.length ? roundState(r) : null) }))
    .filter((x) => x.st && Array.isArray(x.st.roster3) && x.st.roster3.length)
    .map(({ r, st }) => ({ part: String(r.part), s: st, status: boardStatusNorm(st.status || r.status) }));
  if (!src.length && Array.isArray(t.state.roster3) && t.state.roster3.length) {
    const prt = String(t.primaryPart || (t.state.part ? String(t.state.part).replace('부', '') : '3'));
    src = [{ part: prt, s: t.state, status: boardStatusNorm(t.state.status) }];
  }
  const mine = src.map((b) => {
    // 회원이 적은 대바를 얹는다 — '확인 필요' 줄은 내 자리 찾기에서 뺀다(그 칸에 누가 섰는지 모른다)
    const sw = swapView(b.s.roster3, ((lastToday && lastToday.swaps) || {})[b.part]);
    const roster = sw.roster, unsure = sw.unsure;
    const grid = Array.isArray(b.s.teeGrid) ? b.s.teeGrid : [];
    const teeMap = {}; grid.forEach((g) => { teeMap[Number(g.pos)] = g; });
    // 다른 캐디가 대바로 내 배치표 자리에 들어왔다고 적었으면 그 줄은 내 자리가 아니다 — 내 순번은 '확인 필요'
    const lostTo = ((((lastToday && lastToday.swaps) || {})[b.part]) || []).some((x) => Number(x.to) === Number(b.s.myPosition) && x.name !== mn && x.partner !== mn);
    const myPos = myPosOf(roster.map((c, i) => (unsure.includes(i + 1) ? '' : c)), lostTo ? 0 : b.s.myPosition);
    const myTee = myPos && teeMap[myPos] ? teeMap[myPos] : null;
    return { part: b.part, status: b.status, roster, unsure, lost: !myPos && lostTo, teeMap, cut: Number(b.s.cutLine) || 0,
      interns: internsOfPart(b.part),
      myPos, tee: myTee && myTee.time ? myTee.time : '', course: myTee && myTee.course ? myTee.course : '',
      offType: b.s.offType || '', offReason: b.s.offReason || '', boardOff: !!b.s._boardOff, swappedOut: !!b.s._swappedOut };   // 병가·휴가·순번제외·배치휴무 구분(홈 대시보드와 일치)
  });
  // ★내가 안 뛰는 부를 덧붙인다(구경용). 내 부가 이미 있으면 절대 덮지 않는다 — 회원별 교정이 반영된 today가 정답.
  const have = new Set(mine.map((x) => x.part));
  const myISO = (lastToday && lastToday.date) ? isoOfLabel(lastToday.date) : '';
  return mine.concat(boardViewOnlyRounds(have, myISO, myName)).sort((a, b) => Number(a.part) - Number(b.part));
}
// 옆 부(내가 안 뛰는 부) 순번표 — /api/boards 판독 정본 그대로. 내 상태는 없고 '표'만 보여준다.
function boardViewOnlyRounds(have, myISO, myName, list) {
  const norm = (x) => String(x || '').replace(/\s/g, '');
  const mn = norm(myName || boardOwnerName());
  return (list || otherBoards || []).filter((b) => !have.has(String(b.part))).map((b) => {
    const sw = swapView(b.roster, b.swaps);   // 회원이 적은 대바(12/14)
    const roster = sw.roster, unsure = sw.unsure;
    const teeMap = {}; (b.teeGrid || []).forEach((g) => { teeMap[Number(g.pos)] = g; });
    // 옆 부 명단에 내 이름이 있으면(대바·조출 등) 그 줄은 짚어준다 — 없으면 0.
    let myPos = 0;
    // 대바 칸 '윤형수(김홍구)'는 괄호 안 사람이 그 자리에 선다 — occName 으로 본다(12/14)
    if (mn) { const i = roster.findIndex((nm, k) => !unsure.includes(k + 1) && (norm(nm) === mn || occName(nm) === mn)); myPos = i >= 0 ? i + 1 : 0; }
    return { part: String(b.part), status: 'view', viewOnly: true, roster, unsure, teeMap,
      interns: Array.isArray(b.interns) ? b.interns : [],
      cut: Number(b.cut) || 0, cutoffName: b.cutoffName || '', teamCount: Number(b.teamCount) || 0,
      myPos, tee: '', course: '', offType: '', offReason: '',
      dateLabel: b.dateLabel || '', targetISO: b.targetISO || '',
      // 근무일이 내 배치표와 다르면(옆 부 판독이 아직 어제 것) 숫자를 그냥 믿게 두지 않는다.
      dateMismatch: !!(myISO && b.targetISO && b.targetISO !== myISO) };
  });
}
// '2026년 8월 15일 토요일' → '2026-08-15'
function isoOfLabel(label) {
  const m = String(label || '').match(/(\d{4})년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/);
  return m ? `${m[1]}-${String(m[2]).padStart(2, '0')}-${String(m[3]).padStart(2, '0')}` : '';
}
// 진입 시 기본 활성 부 = focus 라운드(보통 저녁 3부, 아침엔 1·2부)와 같은 부.
function boardFocusIdx() {
  const rounds = boardRounds(); if (rounds.length < 2) return 0;
  const t = lastToday;
  if (t && !t.empty && t.state) {
    const all = (Array.isArray(t.rounds) ? t.rounds.slice() : []).sort((a, b) => roundOrd(a) - roundOrd(b));
    const focus = pickFocus(t, all, (Number(t.dayOffset) || 0) >= 1);
    const fp = focus ? String(focus.part) : null;
    const i = fp ? rounds.findIndex((r) => r.part === fp) : -1;
    if (i >= 0) return i;
  }
  // ★옆 부가 붙으면서 0번이 남의 부일 수 있다 — 내 부를 먼저 연다(구경은 탭해서).
  const mineIdx = rounds.findIndex((r) => !r.viewOnly);
  return mineIdx >= 0 ? mineIdx : 0;
}
// off 세분 — 병가/휴가/순번제외/휴무. 홈 대시보드(renderToday)의 판별과 일치.
function boardOffLabel(r) {
  if (r.offType === 'sick') return { badge: '병가', line: '몸조리 잘 하세요' };
  if (r.offType === 'vacation') return { badge: '휴가', line: '오늘은 휴가예요' };
  if (r.offReason === 'removed') return { badge: '배치 없음', line: '순번에서 빠졌어요' };
  if (r.offReason === 'closed' && !/병가|휴가/.test(String(r.offType)) && r.offType !== 'sick' && r.offType !== 'vacation') return { badge: '휴장', line: '이 부는 휴장이에요' };
  if (r.boardOff) return { badge: '배치 휴무', line: '순번 밖이에요 · 대바로 들어갈 수 있어요' };
  return { badge: '휴무', line: '오늘은 푹 쉬어요' };
}
function boardHeroFor(r) {
  if (r.status === 'work' && r.tee) return { big: r.tee, word: false, cond: (r.course ? `${r.course} 코스` : '근무') };
  if (r.status === 'work') return { big: '근무', word: true, cond: '티오프가 매칭되면 알려드려요' };
  if (r.status === 'spare') return { big: '스페어', word: true, cond: r.myPos ? `내 순번 ${r.myPos}번 · 대기` : '대기 중' };
  if (r.status === 'off') { const o = boardOffLabel(r); return { big: o.badge, word: true, cond: o.line }; }
  if (r.swappedOut) return { big: '대바 넘김', word: true, cond: '대바로 이 부 자리를 넘겼어요' };
  return { big: '미배치', word: true, cond: '배치되면 바로 알려드려요' };
}
// 스페어 지표 — 확정선(cut) 밖 대기 기준. { rank: 몇 번째 스페어, ahead: 내 앞 대기 인원 } 또는 null.
function spareInfo(r) {
  if (!r.cut || !r.myPos || r.myPos <= r.cut) return null;
  return { rank: r.myPos - r.cut, ahead: r.myPos - r.cut - 1 };
}
// 히어로 코어 — 숫자가 있으면 큰 숫자(티오프·스페어 순번)를 주인공으로, 없으면 배지+문장 상태 히어로.
function boardStateHero(badge, line, kind) {
  return `<div class="fb-state fb-state-${kind}"><span class="fb-state-badge">${esc(badge)}</span><div class="fb-state-line">${esc(line)}</div></div>`;
}
function boardHeroCore(r) {
  // ★옆 부 — '내 티오프'가 없으니 그 부의 규모(팀 수)를 주인공으로. 내 상태인 척하지 않는다.
  if (r.viewOnly) {
    // ★인턴도 티오프를 받아 나가는 한 팀이다 — 순번을 안 쓴다고 팀 수에서 빼면 실제와 어긋난다.
    //  집계 전(teamCount 0)에는 더하지 않는다. 인턴 수만으로 '2팀 편성'이라고 말하면 거짓이 된다.
    const teams = r.teamCount ? r.teamCount + (r.interns || []).length : 0;
    const head = teams
      ? `<div class="fb-bigtee"><span class="fb-teenum">${teams}</span><span class="fb-teeunit">팀<br>편성</span></div>`
      : `<div class="fb-bigtee"><span class="fb-teenum">${r.roster.length}</span><span class="fb-teeunit">명<br>명단</span></div>`;
    // 한 줄로 유지(줄바꿈되면 아래가 밀린다) — 컷오프 이름은 바로 아래 확정선 타일에 이미 있다.
    const sub = r.cut ? `확정선 ${r.cut}번` : '확정선 집계 중';
    return `${head}<div class="fb-cond">${buName(r.part, r.danbu)} · ${sub}</div>`;
  }
  if (r.status === 'work' && r.tee) {
    return `<div class="fb-bigtee">${esc(r.tee)}</div><div class="fb-cond">${r.course ? `${esc(r.course)} 코스` : '근무'}</div>`;
  }
  if (r.status === 'spare') {
    const sp = spareInfo(r);
    if (sp) {   // 큰 숫자 = 몇 번째 스페어. 앞 대기 인원은 카드 헤더로 이동(히어로는 깔끔하게).
      return `<div class="fb-bigtee"><span class="fb-teenum">${sp.rank}</span><span class="fb-teeunit">번째<br>스페어</span></div>`;
    }
    if (r.myPos) return `<div class="fb-bigtee"><span class="fb-teenum">${r.myPos}</span><span class="fb-teeunit">번<br>순번</span></div><div class="fb-cond">스페어 · 대기 중</div>`;
    return boardStateHero('스페어', '대기 순번 확인 중', 'spare');
  }
  if (r.status === 'work') return boardStateHero('근무 예정', '티오프 확인 중', 'work');
  if (r.status === 'off') {
    // ★당번·벌당인 날은 순번표상 휴무여도 '푹 쉬어요'가 아니다 — 그날의 역할을 말한다(전체 배치표, 12/10)
    const d = lastToday && lastToday.duty;
    if (d && d.kind) {
      const o = Number(lastToday.dayOffset) || 0, w = o <= 0 ? '오늘' : o === 1 ? '내일' : o === 2 ? '모레' : `${o}일 뒤`;
      return boardStateHero(d.kind, `${w} ${d.kind}${d.start ? ` · ${d.start} 출근` : ''}`, 'off');
    }
    const ol = boardOffLabel(r); return boardStateHero(ol.badge, ol.line, 'off');
  }
  return boardStateHero('미배치', '배치되면 알려드려요', 'none');
}
// 오늘이 통째 휴장이고 다음 영업일 배치표도 아직 — 지난 영업일 배치표를 오늘 것처럼 띄우지 않는다
function boardClosedToday() { const t = lastToday; return !boardPrevOn && !!(t && t.empty && t.closed && !t.latestBoard); }
function renderFullBoard() {
  const host = $('boardFull'); if (!host) return;
  const t = lastToday;
  if (boardClosedToday()) {
    host.classList.remove('fbx'); host._fbx = '';
    host.innerHTML = `<div class="fb-empty"><b>오늘은 휴장이에요</b><br>${t.closed.reopen ? jDateText(t.closed.reopen) + '부터 영업해요.<br>' : ''}배치표가 올라오면 여기에 보여드려요.</div>`;
    return;
  }
  // ★전날 배치표 — 받아오는 중이거나 그날 기록이 없으면 안내 + 돌아가기
  if (boardPrevOn && !boardRounds().length) {
    const wait = !(boardPrev && boardPrev.parts);
    host.innerHTML = `<div class="fb-empty">${wait ? '전날 배치표를 불러오는 중이에요.' : `${boardDayShort(boardPrev.iso)} 배치표 기록이 없어요.<br>12월 19일부터 날마다 남겨 두고 있어요.`}<br><button type="button" class="fb-prevbtn fb-prevback">지금 배치표로</button></div>`;
    const bb = host.querySelector('.fb-prevback'); if (bb) bb.onclick = toggleBoardPrev;
    return;
  }
  // ★당번·휴무·배치 없음처럼 내 카드가 없어도 전체 배치표(판독 정본)는 볼 수 있어야 한다(12/10 사용자) —
  //  구경용 순번표가 하나라도 있으면 아래 일반 그리기로 간다. 정말 아무 표도 없을 때만 빈 안내.
  if ((!t || t.empty || !t.state) && !boardRounds().length) {
    host.innerHTML = `<div class="fb-empty">${t && t.closed ? '오늘은 휴장이라 배치표가 없어요.' : t && t.stale ? '오늘 배치표를 확인하는 중이에요.<br>확보되면 전체 순번표가 표시됩니다.' : '아직 오늘 배치표가 없어요.<br>배치표가 올라오면 여기에 우리 부 전체 순번표가 표시됩니다.'}</div>`;
    return;
  }
  const rounds = boardRounds();
  if (!rounds.length) {
    const off = Number(t.dayOffset) || 0;
    const dayW = off <= 0 ? '오늘' : off === 1 ? '내일' : off === 2 ? '모레' : (t.date || `${off}일 뒤`);
    host.innerHTML = `<div class="fb-empty">${dayW} 우리 부 순번표가 아직 확보되지 않았어요.<br>이름이 또렷이 읽히면 전체 순번을 표시할게요.</div>`;
    return;
  }
  if (boardActiveIdx >= rounds.length) boardActiveIdx = 0;
  const r = rounds[boardActiveIdx];
  // ★통째 innerHTML 재작성 금지 — 순번표 카드는 2,000px짜리 backdrop-filter(글래스) 레이어다.
  //  통째로 갈아끼우면 그 블러를 매번 처음부터 다시 래스터화한다(폰에서 '정보가 실시간으로 그려지는' 느낌의 정체).
  //  진입 직후에만 3번(showView·날씨·옆부 도착) 재렌더되던 것도 여기서 걷어낸다 — 바뀐 조각만 갈아끼운다.
  const heroH = boardHeroHTML(rounds, r);
  const wxH = boardPrevOn ? '' : boardWxHTML();   // 날씨는 오늘 것이라 전날 배치표엔 안 붙인다
  const chdH = boardChdHTML(r, rounds);
  const segH = boardSegHTML(r);
  const listH = boardListHTML(r);
  const tilesH = boardTilesHTML(r);
  let hero = host.querySelector('.fb-hmain');
  if (!hero) {   // 첫 렌더(또는 빈 상태에서 복귀)에서만 뼈대를 세운다
    // ★날씨(최고/최저·체감)는 히어로 안에서 따로 둔다 — 부가 바뀌어도 날씨는 그대로라
    //  같이 슬라이드시키면 안 바뀐 정보가 움직이는 것처럼 보인다(사용자 지적).
    host.innerHTML = '<div class="fb-hero"><div class="fb-hmain"></div><div class="fb-hwx"></div></div>'
      + '<div class="fb-cards"><div class="fb-card">'
      + '<div class="fb-chd"></div><div class="fb-segrow"></div><div class="fb-list"></div>'
      + '</div><div class="fb-tiles"></div></div>';
    hero = host.querySelector('.fb-hmain');
  }
  const put = (el, html) => { if (el && el._h !== html) { el.innerHTML = html; el._h = html; } };
  put(hero, heroH);
  put(host.querySelector('.fb-hwx'), wxH);
  put(host.querySelector('.fb-chd'), chdH);
  put(host.querySelector('.fb-segrow'), segH);
  put(host.querySelector('.fb-list'), listH);
  put(host.querySelector('.fb-tiles'), tilesH);
  if (boardSlideDir) {   // 부 전환(스와이프·탭) 방향에 맞춰 슬라이드-인
    // ★애니메이션은 '글래스가 아닌' 안쪽(히어로 내용·명단·타일)에만 건다. 카드 자체를 움직이면
    //  2,000px 블러를 매 프레임 다시 뜬다 — 그게 전환 때 버벅이던 원인.
    // ★날씨(.fb-hwx)는 제외 — 부가 바뀌어도 안 바뀌는 정보라 움직이면 안 된다.
    const cls = boardSlideDir > 0 ? 'fb-in-r' : 'fb-in-l';
    host.querySelectorAll('.fb-hmain, .fb-list, .fb-tiles').forEach((n) => {
      n.classList.remove('fb-in-r', 'fb-in-l');
      void n.offsetWidth;            // 같은 방향으로 연속 전환해도 애니메이션이 다시 돌게
      n.classList.add(cls);
    });
    boardSlideDir = 0;
  }
  host.querySelectorAll('.fb-parts button').forEach((b) => { b.onclick = () => { const ni = Number(b.dataset.i) || 0; boardSlideDir = ni > boardActiveIdx ? 1 : ni < boardActiveIdx ? -1 : 0; boardActiveIdx = ni; renderFullBoard(); }; });
  host.querySelectorAll('.fb-seg button').forEach((b) => { b.onclick = () => { boardOrder = b.dataset.o; renderFullBoard(); }; });
  const pb = host.querySelector('.fb-hmain .fb-prevbtn'); if (pb) pb.onclick = toggleBoardPrev;
}
function boardHeroHTML(rounds, r) {
  const my = rounds.filter((x) => !x.viewOnly);   // 위치줄은 '내가 뛰는 부'만 — 구경 부까지 세면 내 근무처럼 읽힌다
  const mine = my.length ? my : rounds;
  const parts = mine.length === 1 ? buName(mine[0].part, mine[0].danbu) : `${mine.map((x) => x.part).join('·')}부`;
  // ★부 전환 칩은 히어로가 아니라 순번표 카드 머리(‘N부 전체 순번표’ 줄)로 내렸다 —
  //  표를 보면서 부를 바꾸는 동작이라, 표 바로 위에 있는 게 손과 눈이 덜 움직인다.
  // 옆 부는 칩(점선·부 색)과 히어로 내용(팀 수·확정선)만으로 이미 구분된다 — 배지는 군더더기라 뺐다.
  const loc = r.prev ? `${boardDayShort(boardPrev.iso)} 배치표` : r.viewOnly ? `리버힐 CC · ${buName(r.part, r.danbu)}` : `리버힐 CC · ${parts}`;
  const prevBtn = `<button type="button" class="fb-prevbtn">${r.prev ? '지금 배치표로' : '전날 배치표'}</button>`;
  const warn = (r.viewOnly && r.dateMismatch)
    ? `<div class="fb-vwwarn">${esc(r.dateLabel || '')} 판독본이에요 — 오늘 것과 다를 수 있어요</div>` : '';
  // ★.fb-hero 껍데기는 renderFullBoard가 세운 뼈대에 이미 있다 — 여기서 또 감싸면 이중 패딩이 된다.
  //  ★코어는 높이 고정(.fb-hcore) — 티오프(한 줄)와 팀 편성(숫자+두 줄 단위)의 높이가 달라
  //   부를 바꿀 때마다 아래 날씨·카드가 통째로 밀려 화면이 흔들렸다(사용자 지적).
  return `<div class="fb-loc"><svg viewBox="0 0 24 24"><path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6a2.5 2.5 0 0 1 0 5.5Z"/></svg><span class="fb-loctx">${loc}</span>${prevBtn}</div>
    <div class="fb-hcore">${boardHeroCore(r)}</div>
    ${warn}`;
}
// 날씨(최고/최저·체감) — 부와 무관한 정보라 히어로 안에서 따로 그리고, 부 전환 애니메이션에서 제외한다.
function boardWxHTML() {
  if (!lastWx || (lastWx.hi == null && lastWx.lo == null)) return '';
  const arUp = '<svg class="fb-ar up" viewBox="0 0 12 12" aria-hidden="true"><path d="M6 1 L11 10 H1 Z"/></svg>';
  const arDn = '<svg class="fb-ar dn" viewBox="0 0 12 12" aria-hidden="true"><path d="M6 11 L1 2 H11 Z"/></svg>';
  return `<div class="fb-hilo"><span class="up">${arUp}${lastWx.hi != null ? lastWx.hi : '—'}°</span><span class="dn">${arDn}${lastWx.lo != null ? lastWx.lo : '—'}°</span></div>`
    + (lastWx.feels != null ? `<div class="fb-feels">체감온도 ${lastWx.feels}°</div>` : '');
}
// 표 머리 — 'N부 전체 순번표' + 부 전환 칩(옛 확정선 자리). 칩 색은 부 고유색(1부 분홍·2부 하늘·3부 보라).
function boardChdHTML(r, rounds) {
  const all = rounds || boardRounds();
  const sw = all.length >= 2
    ? `<div class="fb-parts">${all.map((x, i) => `<button data-i="${i}" class="p${x.part}${i === boardActiveIdx ? ' on' : ''}${x.viewOnly ? ' vw' : ''}">${buName(x.part, x.danbu)}</button>`).join('')}</div>`
    : '';
  return `<span>${buName(r.part, r.danbu)} 전체 순번표</span>${sw}`;
}
// 정렬 토글 + 확정선(스페어면 '내 앞 N명').
function boardSegHTML(r) {
  const sp = r.status === 'spare' ? spareInfo(r) : null;
  const chip = r.viewOnly ? (r.cut ? `확정선 ${r.cut}번` : '집계 중')
    : sp ? (sp.ahead <= 0 ? '바로 다음 차례' : `내 앞 ${sp.ahead}명`) : (r.cut ? `확정선 ${r.cut}번` : '집계 중');
  // ★인턴이 있으면 확정선 옆에 붙인다 — 순번을 안 쓰는 자리라 명단만 세면 팀 수가 안 맞는다.
  const ic = (r.interns || []).length;
  return `<div class="fb-seg"><button data-o="seq" class="${boardOrder !== 'time' ? 'on' : ''}">순번순</button><button data-o="time" class="${boardOrder === 'time' ? 'on' : ''}">시간순</button></div>`
    + `<span class="fb-cutchip">${chip}${ic ? ` · 인턴 ${ic}` : ''}</span>`;
}
//  ★인턴 칸 — 티오프는 차지하되 순번을 안 쓴다(배치표의 노란 칸). 순번이 없으니 명단에 없고,
//   그래서 지금까지 앱에서는 통째로 안 보였다. 대조표엔 있는데 앱엔 없던 자리가 여기다.
//   명단 줄이 아니므로 번호를 주지 않고, 시각 순서에 맞는 자리에 끼워 넣는다.
const teeMin = (t) => { const m = String(t || '').match(/(\d{1,2}):(\d{2})/); return m ? Number(m[1]) * 60 + Number(m[2]) : NaN; };
function withInterns(list, interns) {
  for (const it of (interns || [])) {
    const time = (String(it && it.time || '').match(/\d{1,2}:\d{2}/) || [''])[0];
    if (!time) continue;
    const crs = /IN/i.test(String(it.course)) ? 'IN' : 'OUT';
    const tm = teeMin(time);
    let at = list.length;
    for (let i = 0; i < list.length; i++) {
      const om = teeMin(list[i].tee);
      if (!Number.isFinite(om) || om > tm) { at = i; break; }   // 대기(시각 없음) 줄보다는 앞
    }
    list.splice(at, 0, { p: 0, nm: '인턴', tee: time, crs, intern: true, work: true, me: false });
  }
  return list;
}
function boardListHTML(r) {
  const { roster, teeMap, cut, myPos } = r;
  const entries = withInterns(roster.map((nm, i) => {
    const p = i + 1; const g = teeMap[p] || null;
    return { p, nm, tee: g && g.time ? g.time : '', alt: g && g.alt ? [g.alt.time !== g.time ? g.alt.time : '', g.alt.course !== g.course ? g.alt.course : ''].filter(Boolean).join(' ') : '', crs: g && g.course ? g.course : '', work: cut ? p <= cut : !!(g && g.time), me: p === myPos };
  }), r.interns);
  if (boardOrder === 'time') {
    // 타임라인 레일 — 티오프 시각별 그룹(스페어는 '대기' 밴드로 맨 뒤).
    const groups = []; const seen = {};
    entries.forEach((e) => { const key = e.tee || '__sp'; if (!seen[key]) { seen[key] = { t: e.tee, items: [] }; groups.push(seen[key]); } seen[key].items.push(e); });
    groups.sort((a, b) => { const as = !a.t, bs = !b.t; if (as !== bs) return as ? 1 : -1; return a.t < b.t ? -1 : a.t > b.t ? 1 : 0; });
    return groups.map((g) => {
      const sp = !g.t;
      const rows = g.items.map((e) => `<div class="fb-brow ${e.me ? 'me' : ''}"><span class="fb-nb${e.intern ? ' it' : ''}">${e.intern ? '인턴' : e.p}</span><span class="fb-nm">${e.intern ? '' : esc(e.nm || '—')}</span>${e.crs ? `<span class="fb-crs ${e.crs === 'IN' ? 'in' : 'out'}">${esc(e.crs)}</span>` : ''}</div>`).join('');
      return `<div class="fb-band${sp ? ' spare' : ''}"><div class="fb-bt"><span class="fb-btime">${sp ? '대기' : esc(g.t)}</span></div><div class="fb-brows">${rows}</div></div>`;
    }).join('');
  }
  const rowHTML = (e) => {
    if (e.intern) {
      // 번호 자리에 번호 대신 '인턴' 한 단어. 이름 칸은 비운다 — 인턴은 명단에 없는 사람이다.
      const ic = e.crs ? `<span class="fb-crs ${e.crs === 'IN' ? 'in' : 'out'}">${esc(e.crs)}</span>` : '';
      return `<div class="fb-row"><span class="fb-nb it">인턴</span><span class="fb-nm"></span>${ic}<span class="fb-big">${esc(e.tee)}</span></div>`;
    }
    const cls = e.me ? 'me' : e.work ? 'work' : 'wait';
    const crs = e.crs ? `<span class="fb-crs ${e.crs === 'IN' ? 'in' : e.crs === 'OUT' ? 'out' : ''}">${esc(e.crs)}</span>` : '';
    const big = e.tee ? `<span class="fb-big">${esc(e.tee)}${e.alt ? `<small style="display:block;font-size:12px;font-weight:600;line-height:1.2;opacity:.7">또는 ${esc(e.alt)}</small>` : ''}</span>` : '<span class="fb-big dim">—</span>';
    return `<div class="fb-row ${cls}"><span class="fb-nb">${e.p}</span><span class="fb-nm">${esc(e.nm || '—')}</span>${crs}${big}</div>`;
  };
  // ★확정선은 '순번 몇 번'이 아니라 '어디까지 근무하는가'의 선이다. 인턴도 티오프를 받아
  //  그날 실제로 나가는 한 팀이므로, 마지막 근무 줄이 인턴이면 선은 그 아래에 그어져야 한다.
  //  (2026-08-26: 인턴 18:38 OUT이 그날 마지막 칸이었는데 선을 순번으로만(e.p === cut) 그어
  //   인턴이 선 아래 대기 구역에 놓였다 — 근무하는 캐디를 안 하는 사람처럼 보이게 했다.)
  let lastWork = -1;
  entries.forEach((e, i) => { if (e.intern || (cut && e.p > 0 && e.p <= cut)) lastWork = i; });
  return entries.map((e, i) => rowHTML(e) + (cut && i === lastWork ? '<div class="fb-cut"><span>확정선 · 여기까지 근무</span></div>' : '')).join('');
}
function boardTilesHTML(r) {
  const h = boardHeroFor(r);
  const cutTile = `<div class="fb-tile"><div class="fb-tk">확정선</div><div class="fb-tv">${r.cut || '—'}${r.cut ? '<span style="font-size:17px">번</span>' : ''}</div><div class="fb-tsub">${r.cutoffName ? `${esc(r.cutoffName)}님까지` : '여기까지 근무'}</div></div>`;
  // 옆 부는 '내 상태'가 없다 — 대신 그 부 규모(명단 인원)와, 명단에 내 이름이 있으면 그 순번을.
  if (r.viewOnly) {
    const spare = Math.max(0, r.roster.length - (r.cut || 0));
    const t2 = r.myPos
      ? `<div class="fb-tile"><div class="fb-tk">명단 속 내 이름</div><div class="fb-tv">${r.myPos}<span style="font-size:17px">번</span></div><div class="fb-tsub">${r.cut && r.myPos <= r.cut ? '확정선 안' : '확정선 밖'}</div></div>`
      : `<div class="fb-tile"><div class="fb-tk">명단 인원</div><div class="fb-tv">${r.roster.length}<span style="font-size:17px">명</span></div><div class="fb-tsub">${spare ? `확정선 밖 ${spare}명` : '전원 확정'}</div></div>`;
    return cutTile + t2;
  }
  let myTile;
  if (r.status === 'work' && r.tee) myTile = `<div class="fb-tile"><div class="fb-tk">내 티오프</div><div class="fb-tv">${esc(r.tee)}</div><div class="fb-tsub">${r.course ? `${esc(r.course)} 코스 · ` : ''}${r.myPos ? `${r.myPos}번` : ''}</div></div>`;
  else if (r.status === 'spare') {
    const sp = spareInfo(r);
    if (sp) myTile = `<div class="fb-tile"><div class="fb-tk">내 스페어</div><div class="fb-tv">${sp.rank}<span style="font-size:17px">번째</span></div><div class="fb-tsub">${sp.ahead <= 0 ? '바로 다음 차례' : `내 앞 ${sp.ahead}명`}</div></div>`;
    else myTile = `<div class="fb-tile"><div class="fb-tk">내 순번</div><div class="fb-tv">${r.myPos || '—'}${r.myPos ? '<span style="font-size:17px">번</span>' : ''}</div><div class="fb-tsub">스페어 · 대기</div></div>`;
  } else myTile = `<div class="fb-tile"><div class="fb-tk">내 상태</div><div class="fb-tv" style="font-size:24px">${esc(h.big)}</div><div class="fb-tsub">${esc(h.cond)}</div></div>`;
  return cutTile + myTile;
}
// 배치표에서 좌우 스와이프로 부 전환(중복근무 시). 세로 스크롤과 충돌하지 않게 수평 우세 제스처만.
function initBoardSwipe() {
  const el = $('view-board'); if (!el) return;
  let sx = 0, sy = 0, tracking = false;
  el.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && e.button !== 0) return; sx = e.clientX; sy = e.clientY; tracking = true; });
  const end = (e) => {
    if (!tracking) return; tracking = false;
    if (!document.body.classList.contains('on-board')) return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.3) return;   // 수평 우세 + 최소 이동
    const rounds = boardRounds(); if (rounds.length < 2) return;
    const dir = dx < 0 ? 1 : -1;                                          // 왼쪽으로 밀면 다음 부
    const next = Math.min(rounds.length - 1, Math.max(0, boardActiveIdx + dir));
    if (next === boardActiveIdx) return;
    boardSlideDir = dir; boardActiveIdx = next; renderFullBoard();
  };
  document.addEventListener('pointerup', end);
  document.addEventListener('pointercancel', () => { tracking = false; });
}

/* ── 일일 근무 일지 = 달력(통합): 날짜 탭 → 근무/부 기록·수정, 정산 자동 연동 ── */
let jCache = { year: null, days: [] };
let jMap = {};                     // 'YYYY-MM-DD' -> day
let jViewY = null, jViewM = null;  // 표시 중인 월
let jSelDate = null;               // 편집 중 날짜(하나만)
let jEdit = null;                  // { kind, parts }
const WDX = ['일', '월', '화', '수', '목', '금', '토'];

let jClosed = new Set();   // 통째 휴장인 날들(서버가 준다)
let jSig = '';   // 마지막으로 화면에 그린 응답의 지문 — 같으면 달력을 다시 안 그린다.
let jRequest = 0;
async function loadJournal(year, opts = {}) {
  const request = ++jRequest;
  const now = new Date();
  if (jViewY == null) { jViewY = now.getFullYear(); jViewM = now.getMonth() + 1; }
  const y = year || jViewY;
  let sig = '';
  try {
    const r = await (await fetch(`/api/journal?year=${y}`)).json();
    if (request !== jRequest || y !== jViewY) return;
    if (!r.ok || !Array.isArray(r.days)) throw Error('journal');
    sig = y + '|' + JSON.stringify([r.days || [], r.closed || []]);
    jClosed = new Set(r.closed || []);
    jCache = { year: y, days: r.days || [] };
    jMap = {}; jCache.days.forEach((d) => { jMap[d.date] = d; });
  } catch {
    if (request !== jRequest || y !== jViewY) return;
    if (!opts.quiet || jCache.year !== y) {
      jSig = '';
      $('jCal').replaceChildren();
      $('jDetail').innerHTML = '<p>기록을 불러오지 못했어요.</p><button class="jr-action">다시 불러오기</button>';
      $('jDetail').querySelector('button').onclick = () => loadJournal(jViewY);
      $('jBack').onclick = () => showView('today');
    }
    return;
  }
  // ★조용한 갱신(재진입): 내용이 그대로면 달력을 다시 그리지 않는다.
  if (opts.quiet && sig === jSig && $('jCal').childElementCount) return;
  jSig = sig;
  renderJournalCal();
}

// 부 조합 → 배지 색 클래스(1부 연분홍·2부 하늘·3부 보라·1·3 핫핑크·2·3 하늘·54 연두).
function jComboClass(parts) {
  if (!parts || !parts.length) return 'jc-p3';
  const k = parts.length >= 3 ? '54' : parts.slice().sort().join('');
  return { '1': 'jc-p1', '2': 'jc-p2', '3': 'jc-p3', '13': 'jc-13', '23': 'jc-23', '12': 'jc-12', '54': 'jc-54' }[k] || 'jc-p3';
}
// 부 조합 라벨: 3부↑=54, 2개=1·3/2·3, 1개=3부. (탕 표현 안 씀)
// 일지 편집기의 부 이름 — 단부제 날이면 '단부제'.
function jBu(p) { return (typeof jEdit !== 'undefined' && jEdit && jEdit.danbu) ? '단부제' : `${p}부`; }
function jPartList(cur) { return (typeof jEdit !== 'undefined' && jEdit && jEdit.danbu) ? [cur || '2'] : ['1', '2', '3']; }
function jCombo(parts) { if (!parts || !parts.length) return ''; if (parts.length >= 3) return '54'; if (parts.length === 2) return parts.slice().sort().join('·'); return parts[0] + '부'; }

// 하루 → [배지 색클래스, 라벨]. 기록 없으면 null.
function jDayBadge(d) {
  if (!d) return null;
  // ★당번·벌당이 최우선 — 순번상으론 휴무로 잡히지만 그날 7·13시간을 실제로 일한 날이다.
  //  '휴무'로만 남으면 일한 사실이 기록에서 사라진다.
  // ★다만 라운드를 나간 날은 근무가 이긴다 — 흡연실 당번처럼 '순번에 같이' 서는 당번이다.
  //  그날은 캐디피가 나오는 날인데 당번으로 덮으면 '무보수'로 잎혔 그달 수입이 빈다.
  if (d.duty && d.duty.kind && d.kind !== 'work') return [d.duty.kind === '벌당' ? 'beoldang' : 'dangbeon', d.duty.kind];
  if (d.excluded) return ['removed', '제외'];   // 셀은 좁아 짧게(편집기 칩은 '순번 제외' 그대로)
  if (d.kind === 'off') return d.offType === 'sick' ? ['sick', '병가'] : d.offType === 'vacation' ? ['vac', '휴가'] : d.offType === 'board' ? ['off', '배치휴무'] : ['off', '휴무'];
  if (d.kind === 'spare') return ['spare', '스페어'];
  if (d.kind === 'work') { const eff = (d.effParts && d.effParts.length) ? d.effParts : ['3']; return (d.danbu && eff.length === 1) ? ['jc-p1', '단부제'] : [jComboClass(eff), jCombo(eff)]; }   // ★단부제 날은 '2부'가 아니라 '단부제' — 색은 1부처럼 분홍(12/17 사용자)
  return null;
}
// 날짜 → 배지. 휴장인 날은 기록이 없거나 자동 '휴무'로만 남았을 때 '휴장'으로 — 직접 적은 기록·휴가·병가·당번이 이긴다.
function jBadgeOn(key) {
  const d = jMap[key], b = jDayBadge(d);
  const auto = !b || (d.kind === 'off' && (!d.offType || d.offType === 'off') && !d.excluded && !d.userKind && !(d.duty && d.duty.kind));
  return jClosed.has(key) && auto ? ['shut', '휴장'] : b;
}
// 하루 → 편집기 초기 상태.
function jDayToEdit(d) {
  const base = (!d) ? { kind: 'work', parts: ['3'] }
    // ★당번·벌당이 최우선 — 순번상 휴무로 잡혀 있어도 편집기는 그날의 실제 역할을 보여야 한다.
    : (d.duty && d.duty.kind && d.kind !== 'work') ? { kind: d.duty.kind === '벌당' ? 'beoldang' : 'dangbeon', parts: [d.duty.part || '3'] }
    : d.excluded ? { kind: 'removed', parts: [] }
    : d.kind === 'off' ? { kind: d.offType === 'sick' ? 'sick' : d.offType === 'vacation' ? 'vacation' : 'off', parts: [] }
    : d.kind === 'spare' ? { kind: 'spare', parts: [] }
    : d.kind === 'work' ? { kind: 'work', parts: ((d.effParts && d.effParts.length) ? d.effParts : ['3']).slice() }
    : { kind: 'work', parts: ['3'] };
  base.memo = (d && d.memo) || '';
  base.mood = (d && d.mood) || '';
  base.danbu = !!(d && d.danbu);   // ★단부제 날 — 부 단추는 '단부제' 하나(12/17 사용자)
  return base;
}

// ── ★그날의 기분(표정) — SVG 얼굴 5종. 위치 고정 + 눈 깜빡임·입 움직임(index.html CSS) ──
const JMOODS = [
  { k: 'great', l: '뿌듯', c: '#e8952e', t: '#fdeccb' },
  { k: 'good', l: '좋아', c: '#6fae4a', t: '#e6f2d6' },
  { k: 'ok', l: '그냥', c: '#9aa1a8', t: '#eef0f2' },
  { k: 'tired', l: '힘듦', c: '#5f92cf', t: '#dce9fa' },
  { k: 'hard', l: '지침', c: '#c07d7d', t: '#f6e3e3' },
];
function jMoodOf(k) { return JMOODS.find((m) => m.k === k) || null; }
function jFaceSVG(k, size, delay) {
  const m = jMoodOf(k); if (!m) return ''; const ink = '#4d4436'; let eyes; let mouth; let extra = '';
  if (k === 'great') { eyes = `<circle class="meye" cx="13.5" cy="17" r="1.9" fill="${ink}"/><circle class="meye" cx="26.5" cy="17" r="1.9" fill="${ink}"/>`; mouth = `<path class="mmouth" d="M11.5 22.5 Q20 32 28.5 22.5" fill="none" stroke="${ink}" stroke-width="2" stroke-linecap="round"/>`; }
  else if (k === 'good') { eyes = `<circle class="meye" cx="13.5" cy="17.5" r="1.8" fill="${ink}"/><circle class="meye" cx="26.5" cy="17.5" r="1.8" fill="${ink}"/>`; mouth = `<path class="mmouth" d="M13.5 24.5 Q20 29.5 26.5 24.5" fill="none" stroke="${ink}" stroke-width="2" stroke-linecap="round"/>`; }
  else if (k === 'ok') { eyes = `<circle class="meye" cx="13.5" cy="18" r="1.8" fill="${ink}"/><circle class="meye" cx="26.5" cy="18" r="1.8" fill="${ink}"/>`; mouth = `<path class="mmouth" d="M14 26 H26" fill="none" stroke="${ink}" stroke-width="2" stroke-linecap="round"/>`; }
  else if (k === 'tired') { eyes = `<circle class="meye" cx="13.5" cy="18" r="1.8" fill="${ink}"/><circle class="meye" cx="26.5" cy="18" r="1.8" fill="${ink}"/>`; mouth = `<path class="mmouth" d="M13.5 28 Q20 23.5 26.5 28" fill="none" stroke="${ink}" stroke-width="2" stroke-linecap="round"/>`; }
  else { eyes = `<path d="M11 17.5 H16" stroke="${ink}" stroke-width="2" stroke-linecap="round"/><path d="M24 17.5 H29" stroke="${ink}" stroke-width="2" stroke-linecap="round"/>`; mouth = `<path class="mmouth" d="M13 27.5 Q16.5 24.5 20 27.5 Q23.5 30.5 27 27.5" fill="none" stroke="${ink}" stroke-width="2" stroke-linecap="round"/>`; extra = '<ellipse class="mdrop" cx="30.6" cy="17.5" rx="1.6" ry="2.3" fill="#7fb0e0"/>'; }
  const st = 'display:block' + (delay ? `;--d:${delay}s` : '');
  return `<svg class="mface mface-${k}" viewBox="0 0 40 40" width="${size}" height="${size}" style="${st}"><circle cx="20" cy="20" r="18.5" fill="${m.t}" stroke="${m.c}" stroke-width="1.5"/>${eyes}${mouth}${extra}</svg>`;
}
function jTodayISO() { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`; }
// ── ★연/월 점프 피커 ── 제목을 탭하면 연도(‹ ›)와 월(1~12)을 바로 골라 이동. 일지·정산 공용.
function injectJumpStyle() {
  if (document.getElementById('mjStyle')) return;
  const s = document.createElement('style'); s.id = 'mjStyle';
  s.textContent = '.mj-ov{position:fixed;inset:0;z-index:9000;background:rgba(16,40,26,.42);display:flex;align-items:center;justify-content:center;padding:20px}'
    + '.mj-sheet{width:100%;max-width:322px;background:#fff;border-radius:16px;padding:16px 16px 18px;box-shadow:0 16px 46px rgba(16,40,26,.3)}'
    + '.mj-yr{display:flex;align-items:center;justify-content:center;gap:18px;margin-bottom:14px}'
    + '.mj-yr b{font-size:17px;font-weight:800;color:#153f29;min-width:80px;text-align:center;font-variant-numeric:tabular-nums}'
    + '.mj-ystep{font-family:inherit;width:34px;height:34px;border-radius:9px;border:1px solid #dbe2d9;background:#f4f8f4;color:#2f6b45;font-size:16px;cursor:pointer}'
    + '.mj-ystep:disabled{opacity:.3;cursor:default}'
    + '.mj-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}'
    + '.mj-m{font-family:inherit;padding:12px 0;border-radius:10px;border:1px solid #e3ebe3;background:#fff;color:#3a453d;font-weight:700;font-size:14px;cursor:pointer;font-variant-numeric:tabular-nums}'
    + '.mj-m.on{background:#0c8f6a;border-color:#0c8f6a;color:#fff}'
    + '.mj-m:disabled{opacity:.32;cursor:default}'
    + '.wl-mlabel{cursor:pointer}.wl-mlabel b::after{content:" ▾";font-size:10px;opacity:.75}';
  document.head.appendChild(s);
}
function openMonthJump(cur, onPick, preview=false) {
  injectJumpStyle();
  const now = new Date(), realY = now.getFullYear(), realM = now.getMonth() + 1;
  const st = { y: cur.y };
  const ov = document.createElement('div'); ov.className = 'mj-ov';
  ov.innerHTML = '<div class="mj-sheet"><div class="mj-body"></div></div>';
  document.body.appendChild(ov);
  ov.addEventListener('click', (e) => { if (e.target === ov) ov.remove(); });
  function render() {
    let ms = '';
    for (let m = 1; m <= 12; m++) {
      const fut = !preview && ((st.y > realY) || (st.y === realY && m > realM));
      const on = (st.y === cur.y && m === cur.m);
      ms += `<button type="button" class="mj-m${on ? ' on' : ''}" data-m="${m}"${fut ? ' disabled' : ''}>${m}월</button>`;
    }
    ov.querySelector('.mj-body').innerHTML = `<div class="mj-yr"><button type="button" class="mj-ystep" data-d="-1" aria-label="이전 해">‹</button><b>${st.y}년</b><button type="button" class="mj-ystep" data-d="1" aria-label="다음 해"${st.y >= realY + Number(preview) ? ' disabled' : ''}>›</button></div><div class="mj-grid">${ms}</div>`;
    ov.querySelectorAll('.mj-ystep').forEach((b) => { b.onclick = () => { if (b.disabled) return; st.y += Number(b.getAttribute('data-d')); render(); }; });
    ov.querySelectorAll('.mj-m').forEach((b) => { b.onclick = () => { if (b.disabled) return; ov.remove(); onPick(st.y, Number(b.getAttribute('data-m'))); }; });
  }
  render();
}

function jDateText(key) {
  const d = new Date(key + 'T12:00:00');
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WDX[d.getDay()]})`;
}

function jSelectMonth(y, m, date = null) {
  jViewY = y; jViewM = m; jSelDate = date;
  return renderJournalCal();
}

function jPickToday() {
  const n = new Date();
  return jSelectMonth(n.getFullYear(), n.getMonth() + 1, jTodayISO());
}

async function jWriteToday() {
  await jPickToday();
  if (curView === 'worklog' && jSelDate === jTodayISO() && jCache.year === jViewY) openDayEditor();
}

function jBadgeHTML(b, detail = false) {
  if (!b) return '';
  const name = b[0] === 'wait' && detail ? b[1] + ' 신청 대기'
    : b[0] === 'removed' && detail ? '순번 제외'
    : /^\d·\d$/.test(b[1]) ? b[1] + '부' : b[1] === '54' ? '54홀' : b[1];
  return `<span class="jcbd ${b[0]}${name.length >= 4 ? ' long' : ''}">${esc(name)}</span>`;
}

function jShowDetail() {
  const key = jSelDate, day = jMap[key], box = $('jDetail');
  const badge = jBadgeOn(key), request = rqBadgeOn(key);
  const mood = jMoodOf(day?.mood);
  const face = mood ? `<span role="img" aria-label="${mood.l}">${jFaceSVG(mood.k, 29)}</span>`
    : '<svg width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.7"><path d="M18 3H6q-3 0-3 3v12q0 3 3 3h8l7-7V6q0-3-3-3ZM14 21v-5q0-2 2-2h5M8 8h8M8 12h3"/></svg>';
  const icon = day ? 'm14 5 5 5m-16 11 5-1L21 7Q23 5 19 2q-1-1-2 0L4 15Z' : 'M5 12h14M12 5v14';
  box.innerHTML = `<div class="jr-line"><b>${jDateText(key)}</b>${jBadgeHTML(badge || request, true)}
    ${badge && request?.[0] === 'wait' ? jBadgeHTML(request, true) : ''}
    ${day?.upcoming ? '<span class="jcbd">근무 예정</span>' : ''}</div>
    <p>${face}<span>${esc(day?.memo || '아직 남긴 한 줄이 없어요.')}</span></p>
    <button class="jr-action" id="jModify"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"><path d="${icon}"/></svg>${day ? '기록 수정하기' : '근무 기록하기'}</button>
    ${rqCanAsk(key) && !jClosed.has(key) ? '<button class="jed-req" id="jedReq">이날 근무·휴무 신청하기</button>' : ''}`;
  $('jModify').onclick = openDayEditor;
  if ($('jedReq')) $('jedReq').onclick = () => openRequest(key);
}

async function renderJournalCal() {
  const cal = $('jCal');
  if (!cal || !jViewY) return;
  $('jPrev').onclick = () => jMonthShift(-1);
  $('jNext').onclick = () => jMonthShift(1);
  $('jToday').onclick = jPickToday;
  $('jBack').onclick = () => showView('today');
  $('jTitle').textContent = `${jViewY}년 ${jViewM}월`;
  $('jTitle').onclick = () => openMonthJump({ y: jViewY, m: jViewM }, jSelectMonth);
  if (jCache.year !== jViewY) {
    cal.replaceChildren();
    $('jDetail').textContent = '근무 기록을 불러오고 있어요.';
    await DidiWait.track(loadJournal(jViewY), '근무 기록을 찾아봐요');
    return;
  }
  const pre = `${jViewY}-${String(jViewM).padStart(2, '0')}`;
  const first = new Date(jViewY, jViewM - 1, 1).getDay();
  const ndays = new Date(jViewY, jViewM, 0).getDate();
  const today = jTodayISO();
  if (!jSelDate?.startsWith(pre)) jSelDate = today.startsWith(pre) ? today : pre + '-01';
  let h = WDX.map((w, i) => `<div class="jcal-wd${i === 0 ? ' sun' : i === 6 ? ' sat' : ''}">${w}</div>`).join('');
  for (let i = 0; i < Math.ceil((first + ndays) / 7) * 7; i++) {
    const d = i - first + 1, dt = new Date(jViewY, jViewM - 1, d);
    const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    const outside = d < 1 || d > ndays;
    const day = outside ? null : jMap[key];
    const b = outside ? null : jBadgeOn(key) || rqBadgeOn(key);
    const dot = day && (day.memo || day.mood) ? `<span class="jc-memodot" style="background:${jMoodOf(day.mood)?.c || '#89bd97'}"></span>` : '';
    const cls = (i % 7 === 0 ? ' sun' : i % 7 === 6 ? ' sat' : '') + (outside ? ' outside' : '') + (key === today ? ' today' : '') + (key === jSelDate ? ' sel' : '');
    const label = jDateText(key) + (b ? ' ' + b[1] : '') + (b?.[0] === 'wait' ? ' 신청 대기' : '') + (dot ? ' 일지 있음' : '');
    h += `<button class="jcell${cls}" data-d="${key}" aria-label="${esc(label)}" aria-pressed="${key === jSelDate}">${dot}<span class="jcn">${dt.getDate()}</span>${jBadgeHTML(b)}</button>`;
  }
  cal.innerHTML = h;
  cal.querySelectorAll('.jcell').forEach(c => {
    c.onclick = async () => {
      const key = c.dataset.d;
      await jSelectMonth(Number(key.slice(0,4)), Number(key.slice(5,7)), key);
      if (curView === 'worklog') $('jDetail').scrollIntoView({ block: 'nearest' });
    };
  });
  jShowDetail();

  // 달 넘김 슬라이드(탭·스와이프 공통): 다음달=오른쪽에서, 이전달=왼쪽에서 들어옴.
  if (jSlideDir) { cal.classList.remove('slide-l', 'slide-r'); void cal.offsetWidth; cal.classList.add(jSlideDir > 0 ? 'slide-r' : 'slide-l'); jSlideDir = 0; }
  // 좌우 스와이프로 달 넘기기(왼쪽으로 밀면 다음달, 오른쪽으로 밀면 이전달).
  let sx = 0, sy = 0, tracking = false;
  cal.ontouchstart = (e) => { const t = e.touches[0]; sx = t.clientX; sy = t.clientY; tracking = true; };
  cal.ontouchmove = (e) => { if (!tracking) return; const t = e.touches[0]; if (Math.abs(t.clientX - sx) > Math.abs(t.clientY - sy) && Math.abs(t.clientX - sx) > 12) e.preventDefault(); };
  cal.ontouchend = (e) => {
    if (!tracking) return; tracking = false;
    const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) jMonthShift(dx < 0 ? 1 : -1);
  };

}

let jSlideDir = 0;   // 다음 렌더에서 달력에 적용할 슬라이드 방향(+1 다음달 / -1 이전달)
function jMonthShift(delta) {
  jViewM += delta;
  if (jViewM < 1) { jViewM = 12; jViewY--; } else if (jViewM > 12) { jViewM = 1; jViewY++; }
  jSlideDir = delta > 0 ? 1 : -1;
  jSelectMonth(jViewY, jViewM);
}

let jSaving = false;
function openDayEditor() {
  const ed = $('jEditor');
  if (!jSelDate || ed.open) return;
  jEdit = jDayToEdit(jMap[jSelDate]);
  const original = JSON.stringify(jEdit);
  ed.oncancel = (event) => {
    if (jSaving || (JSON.stringify(jEdit) !== original && !confirm('저장하지 않고 닫을까요?'))) event.preventDefault();
  };
  drawDayEditor();
  ed.showModal();
  ed.scrollTop = 0;
}

function drawDayEditor() {
  const key = jSelDate, ed = $('jEditor'); if (!ed || !jEdit) return;
  const mdL = jDateText(key);
  const isWork = jEdit.kind === 'work';
  const exists = !!jMap[key];
  // ★당번·벌당 — 순번 근무는 아니지만 그날 7·13시간을 일한 날. '휴무'로만 남으면 일한 사실이 사라진다.
  const KINDS = [['work', '근무', 'work'], ['spare', '스페어', 'spare'], ['dangbeon', '당번', 'dangbeon'], ['beoldang', '벌당', 'beoldang'],
    ['off', '휴무', 'off'], ['vacation', '휴가', 'vac'], ['sick', '병가', 'sick'], ['removed', '순번 제외', 'removed']];
  const isDuty = jEdit.kind === 'dangbeon' || jEdit.kind === 'beoldang';
  const dutyKo = jEdit.kind === 'beoldang' ? '벌당' : '당번';
  const dutyHrs = jEdit.kind === 'beoldang' ? 13 : 7;
  const res = isWork ? `${(jEdit.danbu ? '단부제' : jCombo(jEdit.parts)) || '부 선택'} · 캐디피 정산 자동 반영`
    : isDuty ? `${jEdit.parts[0] || '부 선택'}${jEdit.parts.length ? '부' : ''} ${dutyKo} · ${dutyHrs}시간 · 무보수(정산 미반영)`
    : ({ spare: '스페어', off: '휴무', vacation: '휴가', sick: '병가', removed: '순번 제외' })[jEdit.kind];
  const showMood = jEdit.kind !== 'removed';
  ed.innerHTML = `<div class="jed-h"><span id="jEdTitle">${mdL}</span>
      ${exists ? '<button aria-label="기록 지우기" id="jRemove"><svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6m4-6v6"/></svg></button>' : ''}
      <button aria-label="닫기" id="jClose"><svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
    <h3>근무 상태</h3>
    <div class="jkinds">${KINDS.map(([k, lab, c]) => `<button class="jkbtn ${c}${jEdit.kind === k ? ' on' : ''}" aria-pressed="${jEdit.kind === k}" data-k="${k}">${lab}</button>`).join('')}</div>
    ${isWork || isDuty ? `<div class="jparts"><span class="jplabel">근무 부</span>${jPartList(jEdit.parts[0]).map(p => `<button class="jpchip${jEdit.parts.includes(p) ? ' on' : ''}" aria-pressed="${jEdit.parts.includes(p)}" data-p="${p}">${jBu(p)}</button>`).join('')}
      ${isWork && !jEdit.danbu ? '<div class="jphint">근무한 부를 모두 선택해 주세요.</div>' : ''}</div>` : ''}
    ${showMood ? `<div class="jmood"><h3>오늘의 기분</h3><div class="jmoods">${JMOODS.map((m) => `<button class="jmoodbtn${jEdit.mood === m.k ? ' on' : ''}" aria-pressed="${jEdit.mood === m.k}" data-m="${m.k}"><span class="fw">${jFaceSVG(m.k, 36)}</span><em>${m.l}</em></button>`).join('')}</div><div class="jmemo-ip"><input id="jMemoIn" aria-label="한 줄 메모" maxlength="60" placeholder="그날의 순간을 한 줄로…" value="${esc(jEdit.memo || '')}"><span class="jmemo-cnt" id="jMemoCnt"></span></div></div>` : ''}
    <div class="jed-res${isWork && !jEdit.parts.length ? ' muted' : ''}">→ ${res}</div>
    <div class="jr-error" role="alert"></div>
    <button class="jr-action jed-save">기록 저장하기</button>`;
  $('jClose').onclick = () => {
    if (ed.dispatchEvent(new Event('cancel', {cancelable:true}))) ed.close();
  };
  if ($('jRemove')) $('jRemove').onclick = () => {
    if (confirm(mdL + ' 기록과 정산 부 보정을 지울까요?')) saveDayEditor(true);
  };
  ed.querySelectorAll('.jkbtn[data-k]').forEach((b) => { b.onclick = () => { jSyncMemo(); jEdit.kind = b.dataset.k;
    if (jEdit.kind === 'work' && !jEdit.parts.length) jEdit.parts = ['3'];
    // 당번·벌당은 한 부만(부에 따라 출근 시각이 정해짐) — 복수 선택 상태로 넘어왔으면 하나로 줄인다.
    if ((jEdit.kind === 'dangbeon' || jEdit.kind === 'beoldang')) jEdit.parts = [jEdit.parts[0] || '3'];
    drawDayEditor(); }; });
  ed.querySelectorAll('.jpchip[data-p]').forEach((b) => { b.onclick = () => { jSyncMemo(); const p = b.dataset.p;
    if (isDuty) { jEdit.parts = [p]; drawDayEditor(); return; }        // 당번·벌당 = 단일 선택
    const i = jEdit.parts.indexOf(p); if (i >= 0) jEdit.parts.splice(i, 1); else jEdit.parts.push(p);
    if (!jEdit.parts.length) jEdit.parts = [p]; drawDayEditor(); }; });
  ed.querySelectorAll('.jmoodbtn[data-m]').forEach((b) => { b.onclick = () => { jSyncMemo(); jEdit.mood = (jEdit.mood === b.dataset.m ? '' : b.dataset.m); drawDayEditor(); }; });
  const mi = $('jMemoIn'); if (mi) { const cnt = $('jMemoCnt'); const upd = () => { jEdit.memo = mi.value; if (cnt) cnt.textContent = `${mi.value.length}/60`; }; mi.oninput = upd; upd(); }
  ed.querySelector('.jed-save').onclick = () => saveDayEditor();
}
function jSyncMemo() { const mi = $('jMemoIn'); if (mi && jEdit) jEdit.memo = mi.value; }

async function saveDayEditor(remove = false) {
  const date = jSelDate, e = jEdit, ed = $('jEditor');
  if (!date || !e || jSaving) return;
  jSyncMemo();
  jSaving = true;
  ed.querySelectorAll('button,input').forEach(b => { b.disabled = true; });
  const send = async (url, body) => {
    const result = await postJSON(url, body);
    if (!result?.ok) throw Error('journal');
  };
  try {
    const original = jDayToEdit(jMap[date]);
    const noteOnly = jDayBadge(jMap[date]) && original.kind === e.kind &&
      original.parts.slice().sort().join() === e.parts.slice().sort().join() &&
      (original.memo !== e.memo || original.mood !== e.mood);
    if (remove) { await send('/api/journal/remove', { date }); }
    // 메모만 고칠 때 배치휴무 등 서버 판정과 정산 부를 수동 지정으로 덮지 않는다.
    else if (noteOnly) { await send('/api/journal/note', { date, memo: e.memo, mood: e.mood }); }
    else {
      if (e.kind === 'work') { await send('/api/journal/kind', { date, kind: 'work' }); await send('/api/ledger/dayparts', { date, parts: e.parts.slice().sort() }); }
      // ★당번·벌당 — 순번 근무가 아니므로 kind는 휴무로 두고 duty를 얹는다(무보수라 정산 부는 비운다).
      else if (e.kind === 'dangbeon' || e.kind === 'beoldang') {
        await send('/api/journal/kind', { date, kind: 'off' });
        await send('/api/journal/duty', { date, kind: e.kind === 'beoldang' ? '벌당' : '당번', part: e.parts[0] || '3' });
        await send('/api/ledger/dayparts', { date, parts: [] });
      }
      else { await send('/api/journal/kind', { date, kind: e.kind }); await send('/api/journal/duty', { date, kind: '' }); await send('/api/ledger/dayparts', { date, parts: [] }); }
      if (e.kind !== 'removed') await send('/api/journal/note', { date, memo: e.memo || '', mood: e.mood || '' });   // ★그날 기분·메모(비파괴적)
    }
  } catch {
    ed.querySelector('.jr-error').textContent = '변경을 완료하지 못했어요. 연결을 확인하고 다시 시도해 주세요.';
    return;
  } finally {
    jSaving = false;
    ed.querySelectorAll('button,input').forEach(b => { b.disabled = false; });
  }
  ed.close();
  jEdit = null;
  await loadJournal(jViewY);
}

/* ── 근무·세무 기록 (월 단위 · 요약 카드 · 정리 필터) ── */
let wlYear = null, wlMonth = null, wlFilter = 'all', wlFuelOn = false, wlOpenDate = null;
let wlCache = { year: null, days: [], settings: {} }; // 연 단위로 한 번만 로드 → 월 이동은 재요청 없이

const wlIsAsk = (d) => d.worked == null;
const wlIsBlank = (d) => d.worked === true
  && !(d.photos && Object.keys(d.photos).length) && !(d.odo && Object.keys(d.odo).length);
function wlDayKm(d, roundKm) {
  const o = d.odo || {};
  if (o.start != null && o.home != null && o.home >= o.start) return o.home - o.start;
  return roundKm;
}

async function loadWorklog() {
  if (!$('wlMLabel')) return;   // ★세무·차량 기록 섹션 제거됨 — 죽은 코드 방어(요소 없으면 no-op)
  const now = new Date();
  if (wlYear == null) { wlYear = now.getFullYear(); wlMonth = now.getMonth() + 1; }
  if (wlCache.year !== wlYear) {
    try {
      const r = await (await fetch(`/api/worklog?year=${wlYear}`)).json();
      wlCache = { year: wlYear, days: r.days || [], settings: r.settings || {} };
    } catch { $('wlMLabel').textContent = '불러오기 실패'; return; }
  }
  renderWorklog();
}
function reloadWorklog() { wlCache.year = null; return loadWorklog(); } // 변경 후 강제 새로고침

function renderWorklog() {
  const now = new Date(), realY = now.getFullYear(), realM = now.getMonth() + 1;
  const s = wlCache.settings || {};
  const roundKm = (Number(s.homeGolfKmOneway) || 30) * 2;
  const kmPerL = Number(s.kmPerL) || 12, price = Number(s.fuelPrice) || 1700;

  // 설정 입력칸(포커스 중 아니면 갱신)
  if (document.activeElement !== $('wlKm')) $('wlKm').value = s.homeGolfKmOneway ?? 30;
  if (document.activeElement !== $('wlName')) $('wlName').value = s.driverName || '';
  if (document.activeElement !== $('wlCar')) $('wlCar').value = s.carNo || '';

  // 월 라벨·네비
  $('wlMLabel').textContent = `${wlYear}년 ${wlMonth}월`;
  const isNow = wlYear === realY && wlMonth === realM;
  $('wlMSub').textContent = isNow ? '이번 달' : '지난 기록';
  $('wlMSub').style.opacity = isNow ? '.72' : '.5';
  $('wlThisMo').hidden = isNow;
  $('wlNext').disabled = (wlYear > realY) || (wlYear === realY && wlMonth >= realM);
  $('wlSc1').textContent = $('wlSc2').textContent = `${wlMonth}월`;

  const yearDays = wlCache.days;
  const monthDays = yearDays.filter((d) => Number(d.date.slice(5, 7)) === wlMonth);

  // 연 누적
  const yWorked = yearDays.filter((d) => d.worked === true);
  $('wlYrY').textContent = `${wlYear}년`;
  $('wlYrDays').textContent = yWorked.length;
  $('wlYrKm').textContent = yWorked.reduce((a, d) => a + wlDayKm(d, roundKm), 0).toLocaleString();

  // 월 통계
  const mWorked = monthDays.filter((d) => d.worked === true);
  const mKm = mWorked.reduce((a, d) => a + wlDayKm(d, roundKm), 0);
  $('wlSDays').textContent = mWorked.length;
  $('wlSKm').textContent = mKm.toLocaleString();

  // 세 번째 칸: 기본 '증빙 사진 있는 날', 켜면 '예상 유류비 어림값'
  if (wlFuelOn) {
    const fuel = Math.round(mKm / kmPerL * price);
    $('wlS3k').innerHTML = `예상 유류비 <span class="tg">어림값</span>`;
    $('wlS3v').innerHTML = fuel >= 10000 ? `${(fuel / 10000).toFixed(1)}<small>만</small>` : fuel.toLocaleString();
    $('wlS3u').textContent = '원';
    $('wlAssume').hidden = false;
    $('wlAssume').innerHTML = `※ 유류비는 <b>주행거리 ÷ 연비(${kmPerL}km/L) × 평균유가(${price.toLocaleString()}원)</b> 로 낸 <b>어림값</b>이에요. 기름값은 매일·주유소마다 달라 정확할 수 없고, <b>실제 공제는 주유 영수증 기준</b>입니다.`;
    $('wlFuelToggle').textContent = '예상 유류비 어림값 끄기';
  } else {
    $('wlS3k').textContent = '증빙 사진';
    $('wlS3v').textContent = mWorked.filter((d) => d.photos && Object.keys(d.photos).length).length;
    $('wlS3u').textContent = `/ ${mWorked.length}일`;
    $('wlAssume').hidden = true;
    $('wlFuelToggle').textContent = '예상 유류비 어림값 켜기';
  }

  // 정리 상태 + 세그먼트 카운트
  const nAsk = monthDays.filter(wlIsAsk).length, nPhoto = monthDays.filter(wlIsBlank).length;
  $('wlCAll').textContent = monthDays.length; $('wlCAsk').textContent = nAsk; $('wlCPhoto').textContent = nPhoto;
  const tidy = $('wlTidy');
  if (nAsk + nPhoto === 0) {
    tidy.className = 'wl-tidy ok'; tidy.querySelector('.ic').innerHTML = CHECK_SVG;
    $('wlTidyTxt').textContent = '모두 정리됐어요';
  } else {
    tidy.className = 'wl-tidy warn'; tidy.querySelector('.ic').innerHTML = WARN_SVG;
    const parts = []; if (nAsk) parts.push(`확인 대기 ${nAsk}일`); if (nPhoto) parts.push(`사진 미입력 ${nPhoto}일`);
    $('wlTidyTxt').innerHTML = parts.join(' · ') + `<span class="go">아래에서 정리 ↓</span>`;
  }

  // 목록(필터 적용)
  let list = monthDays;
  if (wlFilter === 'ask') list = monthDays.filter(wlIsAsk);
  else if (wlFilter === 'photo') list = monthDays.filter(wlIsBlank);
  $('wlDays').innerHTML = list.length ? list.map((d) => wlCard(d, roundKm)).join('')
    : `<div class="empty">${wlFilter === 'all' ? '이 달 기록이 아직 없어요.' : '해당 항목이 없어요.'}</div>`;
  wlBind();
}

const WL_LEG = [['start', '집출발'], ['work', '직장도착'], ['home', '집복귀']];
function wlCard(d, roundKm) {
  const dt = new Date(d.date + 'T00:00:00'), day = Number(d.date.slice(8, 10)), dow = dt.getDay();
  const wc = dow === 0 ? 'sun' : dow === 6 ? 'sat' : '';
  const attn = wlIsAsk(d) || wlIsBlank(d);
  const nPhoto = d.photos ? Object.keys(d.photos).length : 0;
  let right, meta;
  if (d.excluded) {
    right = `<div class="wl-right"><span class="wl-chip x">순번 제외</span><button class="wl-change" data-d="${d.date}">변경</button></div>`;
    meta = `<span>배치표 순번에서 빠져 근무 없음</span>`;
  } else if (d.worked == null) {
    right = `<div class="wl-right"><button class="wl-btn wl-yes" data-w="1" data-d="${d.date}">예</button><button class="wl-btn wl-no" data-w="0" data-d="${d.date}">아니오</button></div>`;
    meta = `<span>근무 확정 감지 · 근무하셨나요?</span>`;
  } else if (d.worked === false) {
    right = `<div class="wl-right"><span class="wl-chip x">안 함</span><button class="wl-change" data-d="${d.date}">변경</button></div>`; meta = `<span>근무 안 한 날</span>`;
  } else {
    right = `<div class="wl-right"><span class="wl-chip ok">근무</span><button class="wl-change" data-d="${d.date}">변경</button></div>`;
    const ph = nPhoto > 0 ? `<span class="ph">사진 ${nPhoto}장</span>` : `<span class="ph miss">사진 미입력</span>`;
    const odo = d.odo && Object.keys(d.odo).length ? `<span>· 계기판 입력됨</span>` : '';
    meta = `${ph}${odo}`;
  }
  const teeLegs = (!d.excluded && d.twoRounds && d.rounds) ? ['1', '2', '3'].filter((p) => d.rounds[p] && d.rounds[p].teeTime) : [];
  const tripBadge = (d.tripsManual ?? d.trips ?? 1) >= 2 ? ' · 왕복 2회' : '';
  const tee = d.excluded
    ? (d.prevPosition ? `순번 ${d.prevPosition}번 → 배치표에서 제외` : '순번 제외 · 근무 없음')
    : teeLegs.length
      ? teeLegs.map((p) => `${p}부 ${d.rounds[p].teeTime}`).join(' · ') + tripBadge
      : d.teeTime ? `${d.teeTime}${d.teeAlt ? ` 또는 ${d.teeAlt}` : ''}${d.course ? ' ' + d.course : ''}` : (d.worked === false ? '—' : (d.source === 'manual' ? '수동 입력' : ''));
  const expandable = d.worked !== false && !d.excluded;
  let panel = '';
  if (expandable) {
    const odo = d.odo || {};
    const slots = WL_LEG.map(([leg, lab]) => {
      const has = d.photos && d.photos[leg];
      const inner = has ? `<img src="/api/worklog/photo/${d.photos[leg]}?t=${d.confirmedAt || 0}">` : '<svg class="wl-camic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8.5h3l1.3-1.8h7.4L17 8.5h3v9.5H4z"/><circle cx="12" cy="13" r="3"/></svg>';
      return `<label class="wl-slot"><span class="box${has ? ' done' : ''}">${inner}</span><span class="lab">${lab}</span>
        <input type="file" accept="image/*" data-d="${d.date}" data-leg="${leg}" hidden></label>`;
    }).join('');
    panel = `<div class="wl-panel">
      <div class="wl-slots">${slots}</div>
      <div class="wl-odo">계기판 km(선택):
        <input type="number" inputmode="numeric" placeholder="출발" data-odo="${d.date}" data-leg="start" value="${odo.start ?? ''}">
        <input type="number" inputmode="numeric" placeholder="복귀" data-odo="${d.date}" data-leg="home" value="${odo.home ?? ''}">
        <button class="wl-btn wl-no" data-odosave="${d.date}">저장</button>
      </div><div class="wl-up" id="up-${d.date}"></div></div>`;
  }
  const open = d.date === wlOpenDate ? ' open' : '';
  return `<div class="wl-card${attn ? ' attn' : ''}${open}" data-card="${d.date}">
    <div class="wl-crow">
      <div class="wl-badge"><div class="dd">${day}</div><div class="ww ${wc}">${WD[dow]}</div></div>
      <div class="wl-cmid"><div class="tee">${esc(tee)}</div><div class="meta">${meta}</div></div>
      ${right}
      ${expandable ? `<span class="wl-caret">▾</span>` : ''}
    </div>${panel}</div>`;
}

// 예/아니오 선택 배선 — 최초 카드와 '변경' 후 재선택 모두에 공용. 취소는 원래 확정값으로 복원.
function wlBindChoice(scope) {
  scope.querySelectorAll('button[data-w]').forEach((b) => {
    b.onclick = async (e) => { e.stopPropagation(); await postJSON('/api/worklog/confirm', { date: b.dataset.d, worked: b.dataset.w === '1' }); reloadWorklog(); };
  });
  scope.querySelectorAll('.wl-cancel').forEach((b) => {
    b.onclick = (e) => { e.stopPropagation(); reloadWorklog(); };
  });
}
function wlBind() {
  // 카드 펼침/접힘(버튼 클릭은 제외)
  $('wlDays').querySelectorAll('.wl-card').forEach((el) => {
    const row = el.querySelector('.wl-crow');
    if (!el.querySelector('.wl-caret')) return;
    row.onclick = (e) => {
      if (e.target.closest('button')) return;
      const d = el.dataset.card;
      wlOpenDate = el.classList.contains('open') ? null : d;
      el.classList.toggle('open');
    };
  });
  // 예/아니오 (최초 선택 + 재선택 공용)
  wlBindChoice($('wlDays'));
  // 확정 후 '변경' → 그 자리에서 예/아니오 다시 고르기(취소하면 원래대로 복원)
  $('wlDays').querySelectorAll('.wl-change').forEach((b) => {
    b.onclick = (e) => {
      e.stopPropagation();
      const box = b.closest('.wl-right'); if (!box) return;
      box.innerHTML = `<button class="wl-btn wl-yes" data-w="1" data-d="${b.dataset.d}">예</button><button class="wl-btn wl-no" data-w="0" data-d="${b.dataset.d}">아니오</button><button class="wl-cancel" data-d="${b.dataset.d}">취소</button>`;
      wlBindChoice(box);
    };
  });
  // 계기판 사진 업로드
  $('wlDays').querySelectorAll('input[type=file][data-leg]').forEach((inp) => {
    inp.onchange = async () => {
      if (!inp.files || !inp.files[0]) return;
      const dt = inp.dataset.d, up = $('up-' + dt); if (up) up.textContent = '업로드 중…';
      wlOpenDate = dt;
      try { const image = await compressImage(inp.files[0]); await postJSON('/api/worklog/photo', { date: dt, leg: inp.dataset.leg, image }); await reloadWorklog(); }
      catch (e) { if (up) up.textContent = '업로드 실패: ' + e.message; }
    };
  });
  // 계기판 숫자 저장
  $('wlDays').querySelectorAll('button[data-odosave]').forEach((b) => {
    b.onclick = async () => {
      const dt = b.dataset.odosave, odo = {};
      $('wlDays').querySelectorAll(`input[data-odo="${dt}"]`).forEach((i) => { if (i.value !== '') odo[i.dataset.leg] = Number(i.value); });
      wlOpenDate = dt;
      await postJSON('/api/worklog/odo', { date: dt, odo }); await reloadWorklog();
    };
  });
}
function compressImage(file, maxSide = 1280, quality = 0.7) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => { let w = img.width, h = img.height; if (Math.max(w, h) > maxSide) { const r = maxSide / Math.max(w, h); w = Math.round(w * r); h = Math.round(h * r); } const cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').drawImage(img, 0, 0, w, h); resolve(cv.toDataURL('image/jpeg', quality)); };
    img.onerror = reject;
    const fr = new FileReader(); fr.onload = () => { img.src = fr.result; }; fr.onerror = reject; fr.readAsDataURL(file);
  });
}
function initWorklogButtons() {
  if (!$('wlSave')) return;   // ★세무·차량 기록 섹션 제거됨 — 버튼 없으면 바인딩 건너뜀(init 중단 방지)
  $('wlSave').onclick = async () => { await postJSON('/api/worklog/settings', { homeGolfKmOneway: Number($('wlKm').value) || 0, driverName: $('wlName').value.trim(), carNo: $('wlCar').value.trim() }); reloadWorklog(); };
  // 월 이동 (연 경계 넘으면 자동으로 연도도 이동 → 필요 시 재요청)
  $('wlPrev').onclick = () => { wlMonth--; if (wlMonth < 1) { wlMonth = 12; wlYear--; } wlOpenDate = null; loadWorklog(); };
  $('wlNext').onclick = () => { if ($('wlNext').disabled) return; wlMonth++; if (wlMonth > 12) { wlMonth = 1; wlYear++; } wlOpenDate = null; loadWorklog(); };
  $('wlJump').onclick = () => { const n = new Date(); wlYear = n.getFullYear(); wlMonth = n.getMonth() + 1; wlOpenDate = null; loadWorklog(); };
  $('wlFuelToggle').onclick = () => { wlFuelOn = !wlFuelOn; renderWorklog(); };
  $('wlSeg').querySelectorAll('button').forEach((b) => {
    b.onclick = () => { wlFilter = b.dataset.f; $('wlSeg').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); renderWorklog(); };
  });
  // 내보내기 — 지금 보는 그 달 기준
  $('wlExport').onclick = () => window.open(`/api/worklog/export.csv?year=${wlYear}&month=${wlMonth}`, '_blank');
  $('wlReport').onclick = () => window.open(`/api/worklog/report.html?year=${wlYear}&month=${wlMonth}`, '_blank');
}

let lgYear = null, lgMonth = null, lgData = null, lgProfile = { name: '', workplace: '리버힐CC' };
let lgOpenDate = null;    // 펼쳐진 날짜(ISO)
let lgExpForm = null;     // 지출 폼 { date, id?, category, amount, vendor, method, photoData?, scanned?, _scanned?, freeDate? }
let lgFilter='all', lbSort='day', lbDir=-1;
let lgDocPeriod = 'month';
let lgDocCtx = null;
let lgGoal = 0;

// ★'탭에 막 들어왔다' 표시 — 등장 모션(카운트업·페이지 페이드인)을 진입 때 한 번만 돌리기 위한 것.
//  데이터가 바뀔 때마다(팁·지출·홀정산 저장) 다시 돌면 조작할 때마다 화면이 출렁인다.
let lgEnterNext = false, lgPageInNext = false;
const lgTipDirty = new Set();
const wonKo = (n) => `${(Number(n) || 0).toLocaleString('ko-KR')}원`;
const fmtN = (n) => Math.round(Number(n) || 0).toLocaleString('ko-KR');
const manKo = (n) => { const v = Number(n) || 0; return v >= 10000 ? `${(v / 10000).toLocaleString('ko-KR', { maximumFractionDigits: 1 })}만` : v.toLocaleString('ko-KR'); };
// ══ 캐디피 단가 — 날짜로 갈린다 ══════════════════════════════════
//  ★서버가 표째로 내려 준다(lgData.feeTable). 폰이 한 값만 들고 있으면
//   9월 6일 근무를 9월 7일 단가로 고쳐 보여 준다 — 화면과 문서가 어긋난다.
//  ★서버가 표를 안 줬을 때 쓸 붙박이도 같은 표로 둔다(옛 서버와 섞여 돌 때).
const LG_FEE_TABLE = [
  // 2026-12-05 — 1·2부 홀정산도 8만(사용자 확인 12/5).
  { from: '2026-12-05', fees: { 1: 150000, 2: 150000, 3: 150000 }, hole: { 1: 80000, 2: 80000, 3: 80000 } },
  // 홀정산(전반 중단) 감액은 안 올랐다 — 1·2부 7만 그대로.
  { from: '2026-09-07', fees: { 1: 150000, 2: 150000, 3: 150000 }, hole: { 1: 70000, 2: 70000, 3: 80000 } },
  { from: '0000-00-00', fees: { 1: 140000, 2: 140000, 3: 150000 }, hole: { 1: 70000, 2: 70000, 3: 80000 } },
];
function lgFeeRow(date) {
  const tb = (lgData && Array.isArray(lgData.feeTable) && lgData.feeTable.length)
    ? lgData.feeTable : LG_FEE_TABLE;
  const d = String(date || '') || new Date().toLocaleDateString('en-CA');
  return tb.find((x) => d >= x.from) || tb[tb.length - 1];
}
const lgFEES = (date) => lgFeeRow(date).fees;
const lgFeeHole = (p, st, F, date) => (st === 'front'
  ? (lgFeeRow(date).hole[p] || 0)
  : ((F || lgFEES(date))[p] || 0));
// ★날짜를 꼭 넘긴다. 안 넘기면 오늘 단가로 옛 날을 계산한다(9월 6일이 15만원이 된다)
const lgDayRev = (d, F, date) => d.parts.reduce((s, p) => s + lgFeeHole(p, d.hole && d.hole[p], F, date || d.date), 0);
const lgDow = (iso) => WD[new Date(iso + 'T00:00:00').getDay()];
const lgDayNum = (iso) => Number(iso.slice(8, 10));
const lgReduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
const lgPartLabel = (parts) => (parts.length >= 3 ? '54' : parts.join('·') + '부');
const lgWorkByDate = (date) => (lgData && lgData.rows || []).find((r) => r.date === date) || null;
const lgExpsByDate = (date) => (lgData && lgData.expenses || []).filter((e) => e.date === date);
const lgExpSumDate = (date) => lgExpsByDate(date).reduce((s, e) => s + (Number(e.amount) || 0), 0);

// ── ★홈 위젯(배치표 대시보드 아래 2분할) — 왼쪽 오늘 카트 번호, 오른쪽 이번 달 수입 ──
//  요약만 보여주고 탭하면 각각 라운드 점검·정산으로 들어가는 진입점.
//  ★데이터 소스는 각 탭과 '완전히 동일'(/api/cartcheck·/api/ledger) — 위젯 전용 계산을 새로 만들지 않는다.
//   따로 계산하면 위젯과 실제 탭 숫자가 갈라져 신뢰를 잃는다(1·2부 판독이 3부와 갈라졌던 것과 같은 함정).
let hwCartNo = null, hwPay = null, hwJournal = null;

// 오늘의 기록 — 안 썼으면 한 줄을 청하고, 썼으면 표정과 그 말이 그대로 남는다.
//  ★표정·기분 정의는 기록 탭의 JMOODS·jFaceSVG를 그대로 재사용(위젯용 얼굴을 따로 만들지 않는다).
function renderHomeJournal() {
  const rule = $('hwJRule'), foot = $('hwJFoot'); if (!rule || !foot) return;
  const memo = (hwJournal && hwJournal.memo) ? String(hwJournal.memo).trim() : '';
  const mood = (hwJournal && hwJournal.mood) ? hwJournal.mood : '';
  foot.classList.remove('saved');
  if (!memo && !mood) {
    rule.innerHTML = '<span class="jw2-ask">오늘 하루, 한 줄 남겨볼까요…</span>'
      + '<span class="jw2-pen"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg></span>';
    foot.textContent = hwJOpen ? '기분을 고르고 한 줄을 적은 뒤 저장을 눌러요' : '탭하면 여기서 바로 적을 수 있어요';
    return;
  }
  const m = jMoodOf(mood);
  const fw = m ? `<span class="jw2-fw">${jFaceSVG(mood, 42)}<span class="jw2-mlab">${esc(m.l)}</span></span>` : '';
  const tx = memo
    ? `<span class="jw2-tx"><span class="q">“</span>${esc(memo)}<span class="q">”</span></span>`
    : '<span class="jw2-tx none">기분만 남겼어요 — 한 줄도 적어볼까요</span>';
  rule.innerHTML = tx + fw;
  foot.textContent = hwJOpen ? '고치고 저장을 누르면 바로 반영돼요' : '탭하면 여기서 바로 고칠 수 있어요';
}

// ── ★제자리 쓰기 — 위젯을 탭하면 탭 이동 없이 카드 안에서 바로 기분·한 줄을 남긴다 ──
//  ★기분 버튼·입력칸은 기록 탭 편집기의 JMOODS·jFaceSVG·.jmoods/.jmemo-ip를 그대로 재사용.
//   위젯 전용 얼굴·입력칸을 새로 만들면 두 화면의 모양과 규칙이 갈라진다(위젯 숫자를 따로 계산하지 않는 것과 같은 이유).
let hwJOpen = false, hwJDraft = null, hwJSaveTm = null;

function hwJDirty() {
  if (!hwJDraft) return false;
  const om = (hwJournal && hwJournal.memo) ? String(hwJournal.memo) : '';
  const od = (hwJournal && hwJournal.mood) ? String(hwJournal.mood) : '';
  return hwJDraft.memo.trim() !== om.trim() || hwJDraft.mood !== od;
}
function hwJPaint() {
  const box = $('hwJMoods'); if (!box || !hwJDraft) return;
  box.innerHTML = JMOODS.map((m) => `<button class="jmoodbtn${hwJDraft.mood === m.k ? ' on' : ''}" type="button" data-m="${m.k}"><span class="fw">${jFaceSVG(m.k, 34)}</span><em>${esc(m.l)}</em></button>`).join('');
  box.querySelectorAll('.jmoodbtn[data-m]').forEach((b) => {
    b.onclick = () => { hwJDraft.mood = (hwJDraft.mood === b.dataset.m ? '' : b.dataset.m); hwJPaint(); };  // 다시 누르면 해제
  });
  const cnt = $('hwJCnt'); if (cnt) cnt.textContent = `${hwJDraft.memo.length}/60`;
  const sv = $('hwJSave'); if (sv) sv.disabled = !hwJDirty();
}
function hwJClose() {
  hwJOpen = false; hwJDraft = null;
  const ed = $('hwJEd'), card = $('hwJournal'), tap = $('hwJTap');
  if (ed) ed.hidden = true;
  if (card) card.classList.remove('open');
  if (tap) tap.setAttribute('aria-expanded', 'false');
  renderHomeJournal();
}
function hwJToggle() {
  if (hwJOpen) { hwJClose(); return; }
  const ed = $('hwJEd'), card = $('hwJournal'), tap = $('hwJTap'), ip = $('hwJIn');
  if (!ed || !ip) { showView('worklog'); jWriteToday().catch(() => {}); return; }   // 마크업이 옛 버전이면 종전대로 탭 이동
  hwJOpen = true;
  hwJDraft = { memo: (hwJournal && hwJournal.memo) ? String(hwJournal.memo) : '', mood: (hwJournal && hwJournal.mood) || '' };
  ip.value = hwJDraft.memo;
  ip.oninput = () => { hwJDraft.memo = ip.value; const c = $('hwJCnt'); if (c) c.textContent = `${ip.value.length}/60`; const s = $('hwJSave'); if (s) s.disabled = !hwJDirty(); };
  ip.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); ip.blur(); hwJSave(); } };
  ed.hidden = false;
  if (card) card.classList.add('open');
  if (tap) tap.setAttribute('aria-expanded', 'true');
  hwJPaint(); renderHomeJournal();
  // 키보드가 올라오며 카드가 가려지지 않게 — 펼친 뒤 한 박자 두고 화면 안으로.
  setTimeout(() => { try { ed.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); ip.focus({ preventScroll: true }); } catch { /* 무해 */ } }, 90);
}
async function hwJSave() {
  if (!hwJDraft) return;
  const sv = $('hwJSave'); const memo = hwJDraft.memo.trim().slice(0, 60), mood = hwJDraft.mood;
  if (sv) { sv.disabled = true; sv.textContent = '저장 중…'; }
  try {
    await postJSON('/api/journal/note', { date: jTodayISO(), memo, mood });
  } catch {
    if (sv) { sv.textContent = '저장'; sv.disabled = false; }
    const f = $('hwJFoot'); if (f) { f.classList.remove('saved'); f.textContent = '저장하지 못했어요 — 잠시 뒤 다시 눌러주세요'; }
    return;
  }
  if (sv) sv.textContent = '저장';
  // 홈 위젯 즉시 반영 + 기록 탭 캐시도 같이 맞춘다(홈에서 쓴 글이 기록 탭엔 없던 어긋남 방지).
  hwJournal = { ...(hwJournal || { date: jTodayISO() }), memo, mood };
  const iso = jTodayISO();
  if (typeof jMap === 'object' && jMap) {
    if (jMap[iso]) { jMap[iso].memo = memo; jMap[iso].mood = mood; }
    else if (jCache && Array.isArray(jCache.days)) { const d = { date: iso, memo, mood }; jCache.days.push(d); jMap[iso] = d; }
  }
  hwJClose();
  const f = $('hwJFoot');
  if (f) {
    f.classList.add('saved');
    f.textContent = memo || mood ? '오늘 기록을 저장했어요' : '오늘 기록을 비웠어요';
    clearTimeout(hwJSaveTm);
    hwJSaveTm = setTimeout(() => renderHomeJournal(), 2600);
  }
}

function renderHomeWidgets() {
  const nEl = $('hwCartNum'), fEl = $('hwCartFt');
  if (nEl && fEl) {
    const v = String(hwCartNo == null ? '' : hwCartNo).trim();
    if (v) { nEl.className = 'hw-num'; nEl.innerHTML = `${esc(v)}<small>번</small>`; fEl.textContent = '탭하여 번호 수정'; }
    else { nEl.className = 'hw-num noval'; nEl.textContent = '번호 없음'; fEl.textContent = '탭하여 입력'; }
  }
  const lab = $('hwPayLab'); if (lab) lab.textContent = `${new Date().getMonth() + 1}월 수입`;
  const pEl = $('hwPayNum'), pf = $('hwPayFt');
  if (pEl && pf) {
    if (hwPay) {
      pEl.className = 'hw-num m';
      pEl.innerHTML = `${fmtN(hwPay.revenueTotal)}<small>원</small>`;
      const bits = [];
      if (hwPay.workedDays) bits.push(`근무 ${hwPay.workedDays}일`);
      if (Number.isFinite(hwPay.mom)) bits.push(`지난달 대비 ${hwPay.mom >= 0 ? '+' : ''}${hwPay.mom}%`);
      pf.textContent = bits.join(' · ') || '아직 기록이 없어요';
    } else { pEl.className = 'hw-num m'; pEl.textContent = '—'; pf.textContent = '불러오는 중…'; }
  }
  // ── 이번 달 근무 ──
  //  ★수입과 '같은 응답'에서 꺼낸다(/api/ledger의 workedDays). 근무일을 따로 세면 정산 화면과 갈라진다 —
  //   같은 사실이 두 곳에서 다르게 보이는 순간 회원은 둘 다 안 믿는다(1·2부 판독이 3부와 갈라졌던 것과 같은 함정).
  const wLab = $('hwWorkLab'); if (wLab) wLab.textContent = `${new Date().getMonth() + 1}월 근무`;
  const wEl = $('hwWorkNum'), wf = $('hwWorkFt');
  if (wEl && wf) {
    if (hwPay) {
      wEl.className = 'hw-num'; wEl.innerHTML = `${fmtN(hwPay.workedDays)}<small>일</small>`;
      const bits = [];
      if (Number.isFinite(hwPay.prevWorked)) bits.push(`지난달 ${hwPay.prevWorked}일`);
      if (hwPay.pendingDays) bits.push(`확인 대기 ${hwPay.pendingDays}일`);
      wf.textContent = bits.join(' · ') || '근무 일지 열기';
    } else { wEl.className = 'hw-num'; wEl.textContent = '—'; wf.textContent = '불러오는 중…'; }
  }
}

async function loadHomeWidgets() {
  const owner = meState?.user?.id;
  // 카트 번호 — 라운드 점검과 같은 소스(그날 기록 우선, 없으면 배치표 배정 카트).
  try {
    const r = await (await fetch('/api/cartcheck')).json();
    if (owner !== meState?.user?.id || !meState?.authed) return;
    hwCartNo = (r.day && r.day.cartNo) || (r.work && r.work.cartNo) || '';
  } catch { /* 무해 — 직전 값 유지 */ }
  // 이번 달 수입 — 정산과 같은 소스(캐디피+팁 = revenueTotal). 지난달은 비교용이라 실패해도 그냥 생략.
  try {
    const now = new Date(), y = now.getFullYear(), m = now.getMonth() + 1;
    const cur = (await (await fetch(`/api/ledger?year=${y}&month=${m}`)).json()).summary || {};
    let mom = null, prevWorked = null;
    try {
      const py = m === 1 ? y - 1 : y, pm = m === 1 ? 12 : m - 1;
      const prev = (await (await fetch(`/api/ledger?year=${py}&month=${pm}`)).json()).summary || {};
      const p = Number(prev.revenueTotal) || 0, c = Number(cur.revenueTotal) || 0;
      if (p > 0) mom = Math.round(((c - p) / p) * 100);   // 지난달 0원이면 증감률이 무의미 → 표시 안 함
      if (Number.isFinite(Number(prev.workedDays))) prevWorked = Number(prev.workedDays);
    } catch { /* 비교 생략 */ }
    if (owner !== meState?.user?.id || !meState?.authed) return;
    hwPay = { owner, month: y + '-' + String(m).padStart(2, '0'),
      rounds: cur.byPart ? ['1','2','3'].reduce((n,p) => n + (Number(cur.byPart[p]?.days) || 0), 0) : null,
      valid: cur.revenueTotal != null && cur.workedDays != null,
      revenueTotal: Number(cur.revenueTotal) || 0, workedDays: Number(cur.workedDays) || 0,
      pendingDays: Number(cur.pendingDays) || 0, prevWorked, mom };
  } catch { /* 무해 — 직전 값 유지 */ }
  // 오늘의 기록 — 기록 탭과 같은 소스. 이번 달만 받아 오늘 하루치만 꺼낸다(연 전체는 불필요).
  //  ★쓰는 중에는 건너뛴다 — 갱신이 들어오면 입력 중인 초안의 기준값이 바뀌어 저장 버튼이 어긋난다.
  if (!hwJOpen) try {
    const n = new Date(), y = n.getFullYear(), mo = n.getMonth() + 1;
    const r = await (await fetch(`/api/journal?year=${y}&month=${mo}`)).json();
    const iso = jTodayISO();
    hwJournal = (r.days || []).find((d) => d.date === iso) || null;
  } catch { /* 무해 — 직전 값 유지 */ }
  renderHomeWidgets();
  renderHomeJournal();
}

function initHomeWidgets() {
  const c = $('hwCart'), p = $('hwPay');
  if (c) c.onclick = () => showView('cart');
  if (p) p.onclick = () => showView('settle');
  // ★위젯 = 이동 버튼. 하단 탭바를 걷어낸 뒤로는 배치표·라운드 점검·근무 기록·정산으로 가는 길이 여기뿐이다 —
  //  약 80명이 쓰고 연령·성별이 다양해서, 한 사람에게 자연스러운 길이 다른 사람에겐 아니다(사용자 설계).
  const ins = $('hwIns'); if (ins) ins.onclick = () => openMenuPage('ins');
  const wk = $('hwWork'); if (wk) wk.onclick = () => showView('worklog');
  const ru = $('hwRule'); if (ru) ru.onclick = () => openMenuPage('rule');
  const ab = $('hwAllBoard'); if (ab) ab.onclick = () => showView('board');
  // ★배치표 대시보드(히어로) 자체가 배치표로 가는 문.
  //  버튼으로 감싸지 않는다 — 안에 게이지·문구가 계속 바뀌는 '장면'이라 버튼 의미론과 안 맞고,
  //  나중에 안에 조작 요소가 생기면 버튼 안의 버튼이 된다. 그래서 탭만 받고, 조작 요소 위 탭은 흘려보낸다.
  const hero = $('todayHero');
  if (hero) {
    const go = (e) => { if (e.target.closest('button,a,input,select,textarea,label')) return; showView('board'); };
    hero.onclick = go;
    hero.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); showView('board'); } };
  }
  // ★기록 위젯 → 탭 이동 없이 카드 안에서 바로 쓴다. 더 손볼 게 있을 때만 '기록 탭에서 자세히'로 이동.
  const jt = $('hwJTap'); if (jt) jt.onclick = hwJToggle;
  const jm = $('hwJMore'); if (jm) jm.onclick = async () => { hwJClose(); showView('worklog'); try { await jWriteToday(); } catch { /* 무해 */ } };
  const js = $('hwJSave'); if (js) js.onclick = hwJSave;
}

let lgSig = '';   // 마지막으로 화면에 그린 응답의 지문 — 같은 내용이면 화면을 아예 안 건드린다.
async function loadLedger(opts = {}) {
  if (opts.quiet && (lbPending!==null || lbPreview!==null)) return;
  const request = ++lbRequest, now = new Date();
  const year = opts.year ?? lgYear ?? now.getFullYear(), month = opts.month ?? lgMonth ?? now.getMonth()+1;
  const changed = year !== lgYear || month !== lgMonth;
  if (!lgData) { lgYear=year; lgMonth=month; }
  try {
    await lgFlushTips();
    const response = await fetch('/api/ledger?year='+year+'&month='+month,{cache:'no-store'});
    if (!response.ok) throw Error();
    const r = await response.json();
    if (request !== lbRequest) return;
    if (!Array.isArray(r.summary?.rows) || !Array.isArray(r.summary.expenses)) throw Error();
    const sig = JSON.stringify(r.summary);
    if (opts.quiet && sig===lgSig && JSON.stringify(lgData)===sig) { lbLoadHistory(false); return; }
    if (opts.select) lbPreview=null;
    if (changed) {
      lgYear=year; lgMonth=month; lbSort='day'; lbDir=-1; lgFilter='all'; lgOpenDate=null; lgExpForm=null;
    }
    lgData = r.summary; lgProfile = r.profile || { name: '', workplace: '리버힐CC' };
    lgSig = sig;
    if (lgDocPeriod==='year') lgChoosePeriod(changed?'month':'year');
    lgGoal=Number(lgData.goal)||0;
    lgPageInNext=lgEnterNext; lgEnterNext=false;
    if (opts.reset || lbEnd == null || opts.quiet || lbIndex(year,month)>lbEnd || lbIndex(year,month)<lbEnd-5 || !lbHistory.has(lbIndex(year,month))) lbLoadHistory(!!opts.reset);
    renderLedger();
  } catch (err) {
    if (request !== lbRequest || opts.quiet) return;
    if (!lgData) $('lgMLabel').textContent='다시 불러오기';
    else alert('해당 월을 불러오지 못했어요. 잠시 후 다시 선택해 주세요.');
  }
}
// 팁은 '누르는 순간' 서버로 간다 — 홀정산과 같은 규칙.
//  ★실사고 2026-08-21: 칩을 눌러도 화면만 바뀌고 저장은 '다른 날짜를 열 때/입력칸에서 포커스가 빠질 때'만
//   일어났다. 팁만 찍고 탭을 옮기면 아무것도 안 보내고, 정산에 다시 들어오면 loadLedger가 서버값으로
//   화면을 덮어 그대로 사라졌다 — 쓰는 사람 눈에는 '저장이 안 되는' 것이다.
function lgSaveTip(date) {
  const d = lgWorkByDate(date); if (!d) return;
  lgTipDirty.delete(date);
  postJSON('/api/ledger/tip', { date, amount: d.tip || 0 }).catch(() => lgTipDirty.add(date));
}
let lgTipTimer = null;
function lgTipLater(date) { clearTimeout(lgTipTimer); lgTipTimer = setTimeout(() => lgSaveTip(date), 800); }
// 앱을 덮거나 화면을 내릴 때 — 남은 팁을 마지막으로 보낸다(fetch는 이때 끊길 수 있어 beacon 우선).
function lgBeaconTips() {
  try {
    if (typeof lgOpenDate !== 'undefined' && lgOpenDate) lgCommitTip(lgOpenDate);
    if (!lgTipDirty.size) return;
    const dates = [...lgTipDirty]; lgTipDirty.clear();
    for (const dt of dates) {
      const d = lgWorkByDate(dt); if (!d) continue;
      const body = { date: dt, amount: d.tip || 0 };
      const blob = new Blob([JSON.stringify(body)], { type: 'application/json' });
      if (!(navigator.sendBeacon && navigator.sendBeacon('/api/ledger/tip', blob))) postJSON('/api/ledger/tip', body);
    }
  } catch { /* 무해 */ }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) lgBeaconTips(); });
window.addEventListener('pagehide', lgBeaconTips);
async function lgFlushTips() {
  if (!lgTipDirty.size) return;
  const dates = [...lgTipDirty]; lgTipDirty.clear();
  await Promise.all(dates.map((dt) => { const d = lgWorkByDate(dt); if (d) return postJSON('/api/ledger/tip', { date: dt, amount: d.tip || 0 }); }));
}
async function lgReload() { await lgFlushTips(); await loadLedger(); }

// 정산 내역과 그래프에 같은 금액을 쓴다.
const lgIncome = () => (lgData.rows || []).reduce((s, r) => s + (Number(r.revenue) || 0) + (Number(r.tip) || 0), 0);
const lgExpTotal = () => (lgData.expenses || []).reduce((s, e) => s + (Number(e.amount) || 0), 0);

function renderLedger() {
  if (!lgData) return;
  refreshLgHero();
  renderLgList();
  if ($('lgAnalysisSheet').open) lgRenderAnalysis();
  // ★등장 모션은 '탭에 들어올 때' 한 번만. 예전엔 renderLedger가 불릴 때마다(팁 수정·지출 추가·
  //  월 이동 등 데이터가 바뀔 때마다) 페이지 전체가 다시 페이드인해, 조작할 때마다 화면이 출렁였다.
  if (lgPageInNext) {
    lgPageInNext = false;
    const root = $('s2Root'); root.classList.remove('pgin'); void root.offsetWidth; root.classList.add('pgin');
    setTimeout(() => root.classList.remove('pgin'), 1000);
  }
}

// Chart values are sums of the signed-in member's ledger rows, including hole adjustments.
const lbNames = { income: '수입', net: '순이익', expense: '지출' };
let lbMetric = 'income', lbEnd, lbHistory = new Map(), lbRevision = 0, lbRequest = 0;
const lbIndex = (year, month) => Number(year) * 12 + Number(month) - 1;
const lbYear = i => Math.floor(i / 12);
const lbMonth = i => i % 12 + 1;

// The six-month graph and yearly selector share the same per-member sums.
async function lbReadYear(year,signal) {
  const res=await fetch('/api/ledger?year='+year,{cache:'no-store',signal});
  if(!res.ok) throw Error('ledger');
  const data=await res.json(), {summary}=data;
  if(!Array.isArray(summary?.rows) || !Array.isArray(summary.expenses)) throw Error('ledger');
  return data;
}
async function lbYearTotals(year,signal) {
  const {summary}=await lbReadYear(year,signal);
  const totals=new Map();
  for(let m=1;m<=12;m++) totals.set(lbIndex(year,m),{income:0,expense:0});
  const monthOf=r=>totals.get(lbIndex(r.date.slice(0,4),r.date.slice(5,7)));
  for(const r of summary.rows) {
    const t=monthOf(r);
    if(t) t.income+=Number(r.revenue||0)+Number(r.tip||0);
  }
  for(const r of summary.expenses) {
    const t=monthOf(r);
    if(t) t.expense+=Number(r.amount||0);
  }
  for(const t of totals.values()) {
    t.net=t.income-t.expense;
    if(!Number.isFinite(t.net)) throw Error('ledger');
  }
  return totals;
}

async function lbLoadHistory(reset) {
  const index = lbIndex(lgYear, lgMonth);
  if (reset || lbEnd == null || index > lbEnd || index < lbEnd - 5) lbEnd = index;
  const end = lbEnd, revision = ++lbRevision;
  const years = [...new Set([lbYear(end - 6), lbYear(end)])];
  // 추이 여섯 달과 첫 달의 전월 비교용 한 달은 합계만 보관한다.
  for (const i of lbHistory.keys()) if (reset || i<end-6 || i>end) lbHistory.delete(i);
  await Promise.all(years.map(async year => {
    try {
      const totals=await lbYearTotals(year);
      if (revision !== lbRevision) return;
      for (const [i,t] of totals) if (i>=end-6 && i<=end) lbHistory.set(i,t);
    } catch {
      if (revision !== lbRevision) return;
      for (let i=end-6;i<=end;i++) if (lbYear(i)===year) lbHistory.delete(i);
    }
  }));
  if (revision === lbRevision) lbDraw();
}

let lbLastDot=null;
function lbDraw() {
  if (!lgData || lbEnd == null) return;
  const selected = lbIndex(lgYear,lgMonth);
  const income = lgIncome(), expense = lgExpTotal();
  lbHistory.set(selected, {income,expense,net:income-expense});
  if ($('lgAnalysisSheet').open) lgAnalysisDiff();
  const months = Array.from({length:6}, (_,i) => lbEnd-5+i);
  const nums = months.map(m => lbHistory.get(m)?.[lbMetric]);
  const vals = nums.filter(Number.isFinite);
  const min = Math.min(0,...vals), max = Math.max(0,...vals);
  // Keep the exact amount on the selected month and in each accessible label.
  const magnitude=Math.max(max,-min);
  const [unit,scale]=magnitude>=100000000?[ '억 원',1e8 ]:magnitude>=10000?[ '만 원',10000 ]:magnitude>=1000?[ '천 원',1000 ]:[ '원',1 ];
  $('lbUnit').textContent='('+unit+')';
  function short(v) {
    if (!v) return '0';
    const abs=Math.abs(v)/scale;
    const digits=scale===1||abs>=1000?0:abs>=10?1:2;
    if (abs<0.01) return v<0?'&gt;−0.01':'&lt;0.01';
    return (v<0?'−':'')+String(+abs.toFixed(digits));
  }
  const y = v => 99 - (v-min)*70/(max-min || 1);
  let anchor=0, point=null, line='',dots='',fill='',segment='';
  const ticks=months.map((m,i)=>{
    const x=i*56+28, v=nums[i], on=m===selected, valid=Number.isFinite(v);
    const cy=valid?y(v):99;
    // Leave the downsloping line clear of the number at a trough.
    const rise=Math.max(0,...[nums[i-1],nums[i+1]].filter(Number.isFinite).map(n=>cy-y(n)));
    const labelY=cy-Math.max(0,rise*.35-8);
    if (valid) {
      if (!segment) anchor=x;
      segment+= (segment?' L':'M')+x+' '+cy;
      if (!Number.isFinite(nums[i+1])) {
        line+=segment+' ';
        fill+=segment+' V'+y(0)+' H'+anchor+' Z ';
        segment='';
      }
      if (on) {
        point={x,y:cy};
        dots+='<g id="lbMarker"><circle cx="'+x+'" cy="'+cy+'" r="9" fill="#079078" opacity=".14"/>';
      }
      dots+='<circle cx="'+x+'" cy="'+cy+'" r="'+(on?5:3.3)+'" fill="'+(on?'#007864':'white')+'" stroke="'+(on?'white':'#108975')+'" stroke-width="1.8"/>';
      if (on) dots+='</g>';
    }
    const label=lbYear(m)+'년 '+lbMonth(m)+'월 '+lbNames[lbMetric]+' '+(valid?fmtN(v)+'원':'조회 전');
    return '<button data-lmonth="'+m+'" aria-pressed="'+on+'" aria-label="'+label+'"'+(valid?'':' data-unavailable')+'>'+
      '<b style="top:'+labelY+'px">'+(valid?short(v):'—')+'</b><span>'+lbMonth(m)+'월</span></button>';
  }).join('');
  const plot=$('lbPlot');
  const was=plot.contains(document.activeElement);
  plot.innerHTML='<svg aria-hidden="true" viewBox="0 0 336 110" preserveAspectRatio="none"><defs><linearGradient id="lbFade" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#13b590" stop-opacity=".16"/><stop offset="1" stop-color="#13b590" stop-opacity=".015"/></linearGradient></defs>'+
    '<path d="M9 29H327M9 64H327M9 99H327" stroke="#e4ebed" stroke-dasharray="3 4"/>'+
    (min<0?'<path d="M9 '+y(0)+'H327" stroke="#aabaca"/>':'')+
    '<path d="'+fill+'" fill="url(#lbFade)"/><path d="'+line+'" fill="none" stroke="#098471" stroke-linejoin="round" stroke-width="2.1" vector-effect="non-scaling-stroke"/>'+dots+'</svg><div class="lbTicks">'+ticks+'</div>';

  if (point && lbLastDot && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const dx=lbLastDot.x-point.x, dy=lbLastDot.y-point.y;
    if (dx || dy) $('lbMarker').animate?.([{transform:'translate('+dx+'px,'+dy+'px)'},{transform:'translate(0,0)'}],
      {duration:300,easing:'cubic-bezier(.2,.7,.25,1)'});
  }
  lbLastDot=point;
  if (was) plot.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
}

function refreshLgHero() {
  if (!lgData) return;
  const income=lgIncome(), expense=lgExpTotal(), amounts={income,expense,net:income-expense};
  lbDates();
  if (lbPreview!==null) return;
  updateDocDesc();
  const shown=fmtN(amounts[lbMetric]);
  lbRefreshTotals(income,expense);
  $('lgInc').textContent=shown;
  $('lgInc').parentElement.classList.toggle('long',shown.length>9);
  $('lgInc').parentElement.classList.toggle('wide',shown.length>11);
  $('lgHlab').textContent=(lbMetric==='income'?'총수입':lbNames[lbMetric])+' · 근무 '+(lgData.workedDays||0)+'일';
  for(const [key,id] of [['income','lbIncome'],['expense','lbSpend'],['net','lbNet']]) {
    $(id).parentElement.hidden=lbMetric===key;
    $(id).textContent=fmtN(amounts[key])+'원';
  }
  $('lgAnalysisRow').classList.toggle('compact',Object.keys(amounts).some(k=>k!==lbMetric && fmtN(amounts[k]).length>9));
  $('lbSpend').classList.toggle('zero',expense===0);
  const pct=lgGoal>0?Math.floor(income*100/lgGoal):0;
  const goal=lgGoal%10000===0?fmtN(lgGoal/10000)+'만 원':fmtN(lgGoal)+'원';
  $('lgGoalNum').textContent=lgGoal>0?'수입 목표 '+goal:'수입 목표 설정';
  $('lbPct').textContent=lgGoal>0?pct+'%':'';
  $('lgGoalBtn').querySelector('em').style.width=Math.min(100,Math.max(0,pct))+'%';
  for(const b of $('lbMetrics').children) b.setAttribute('aria-pressed',b.dataset.lm===lbMetric);
  if (lgOpenDate) lgUpdateRow(lgOpenDate);
  lbDraw();
}

// Future months are a read-only preview. Keep the loaded ledger and its edit targets intact.
let lbPreview=null, lbPending=null, lbMove=0;
function lbNow() {
  const now=new Date();
  return lbIndex(now.getFullYear(),now.getMonth()+1);
}
function lbPeriod() { return lbPreview ?? lbIndex(lgYear,lgMonth); }
function lbDates() {
  const n=lbPeriod(), future=lbPreview!==null;
  $('s2Root').classList.toggle('lbAhead',future);
  $('lbFuture').hidden=!future;
  $('lbDoc').disabled=future;
  $('lgMLabel').textContent=lbYear(n)+'년 '+lbMonth(n)+'월';
  for(const [id,i] of [['lbPrev',n-1],['lbNext',n+1]]) {
    const b=$(id);
    b.querySelector('span').textContent=lbMonth(i)+'월';
    b.setAttribute('aria-label',lbYear(i)+'년 '+lbMonth(i)+'월 보기');
    b.disabled=lbYear(i)>lbYear(lbNow())+1 || lbYear(i)<1;
  }
  if(future) {
    $('lbFuture').querySelector('h2').textContent=$('lgMLabel').textContent+' 기록';
    $('lgHlab').textContent='집계 전';
    $('lgInc').textContent='—';
  }
}

async function lbPick(year,month,reset=false) {
  const target=lbIndex(year,month);
  if (lbYear(target)>lbYear(lbNow())+1 || lbYear(target)<1) return;
  if (!reset && lbPending===null && lgData && lbPeriod()===target) return;
  const move=++lbMove, scroller=$('view-settle').closest('main');
  lbPending=target;
  ++lbRequest;
  try {
    if (lgOpenDate) lgCommitTip(lgOpenDate);
    await lgFlushTips();
    if (move!==lbMove) return;
    if (target>lbNow() && lgData) {
      dropScrollPad();
      lbPreview=target;
      lbDates();
    } else {
      await DidiWait.track(loadLedger({year,month,reset,select:true}), '정산표를 준비해요');
    }
    if (move===lbMove && curView==='settle' && lbPeriod()===target && (reset || lbPreview!==null)) {
      scroller?.scrollTo({top:0,behavior:'instant'});
    }
  } finally {
    if(move===lbMove) lbPending=null;
  }
}

function lbBindBook() {
  const book=$('lbBook');
  if (!book?.showModal) {
    // A cached page can still have the preceding version of the markup.
    $('lgMoBtn').onclick=()=>{
      if (!lgData) return loadLedger();
      const n=lbPeriod();
      openMonthJump({y:lbYear(n),m:lbMonth(n)},(y,m)=>lbPick(y,m,true),true);
    };
    return;
  }
  const scene=$('bookScene'), home=$('lgHero').querySelector('.lbTop');
  const sky=home.querySelector('.courseSky'), pet=$('lbPet');
  const rows=$('bookRows'), steps=book.querySelectorAll('[data-step]');
  let year, request;
  function pick(n) {
    book.close();
    lbPick(lbYear(n),lbMonth(n),true);
  }
  function populate(totals,failed=false) {
    const now=lbNow(), current=lbPeriod();
    const income=Array.from({length:12},(_,i)=>{
      const n=lbIndex(year,i+1);
      if (!totals || n>now) return null;
      return totals.get(n).income;
    });
    const max=Math.max(0,...income), total=income.reduce((s,v)=>s+(v??0),0);
    const shown=fmtN(total);
    $('bookTotal').classList.toggle('long',shown.length>10);
    $('bookTotal').innerHTML=year>lbYear(now)?'집계 전':totals?shown+'<i>원</i>':failed?'조회 실패':'…';
    $('bookRetry').hidden=!failed;
    for(const button of rows.children) {
      const m=Number(button.dataset.m), n=lbIndex(year,m);
      const active=n===current, v=income[m-1];
      const label=n>now?'집계 전':v!==null?fmtN(v)+'원':failed?'조회 실패':'…';
      button.classList.toggle('pending',v===null);
      button.setAttribute('aria-pressed',String(active));
      button.setAttribute('aria-label',year+'년 '+m+'월'+(n===now?', 이번 달':'')+', '+label);
      if(n===now) button.setAttribute('aria-current','date');
      else button.removeAttribute('aria-current');
      button.querySelector('i').style.width=(max>0 && v>0?100*v/max:0)+'%';
      button.querySelector('b').textContent=label;
      button.querySelector('path').setAttribute('d',active?'m4 12 5 5L20 6':'m9 5 7 7-7 7');
    }
  }
  async function showYear(y) {
    request?.abort();
    const controller=request=new AbortController();
    year=y;
    $('bookYear').textContent=year+'년';
    $('bookLabel').textContent=year===lbYear(lbNow())?'누적 수입':'연간 수입';
    for(const step of steps) {
      const next=y+Number(step.dataset.step);
      step.disabled=next<1 || next>lbYear(lbNow())+1;
    }
    populate(null);
    rows.scrollTop=0;
    const selected=rows.querySelector('[aria-pressed=true]');
    if(selected) selected.scrollIntoView({block:'nearest'});
    if(y>lbYear(lbNow())) return;
    try {
      const totals=await lbYearTotals(y,controller.signal);
      if(!book.open || controller.signal.aborted) return;
      populate(totals);
    } catch {
      if(book.open && !controller.signal.aborted) populate(null,true);
    }
  }
  for(let m=12;m>=1;m--) {
    const button=document.createElement('button');
    button.type='button';
    button.dataset.m=m;
    button.innerHTML='<span>'+m+'월</span><span class="bar"><i></i></span><b></b><svg viewBox="0 0 24 24" aria-hidden="true"><path/></svg>';
    button.onclick=()=>pick(lbIndex(year,m));
    rows.appendChild(button);
  }
  for(const step of steps) step.onclick=()=>showYear(year+Number(step.dataset.step));
  $('bookRetry').onclick=()=>showYear(year);
  $('bookNow').onclick=()=>pick(lbNow());
  $('bookBack').onclick=()=>book.close();
  book.onclose=()=>{
    if(book.open) return;
    request?.abort();
    home.prepend(sky);
    home.append(pet);
    $('bookTotal').textContent='';
    rows.querySelectorAll('b').forEach(b=>b.textContent='');
  };
  $('lgMoBtn').onclick=()=>{
    if (!lgData) return loadLedger();
    scene.prepend(sky);
    scene.append(pet);
    book.showModal();
    showYear(lbYear(lbPeriod()));
  };
}

function lbNavigation() {
  const go=(n,reset=false)=>lbPick(lbYear(n),lbMonth(n),reset);
  const step=d=>{if(lgData)go((lbPending ?? lbPeriod())+d)};
  $('lbPrev').onclick=()=>step(-1);
  $('lbNext').onclick=()=>step(1);
  $('lbToday').onclick=$('lbReturn').onclick=()=>go(lbNow(),true);
  lbBindBook();
  // Restrict swipes to the date strip and chart, leaving ledger inputs and vertical scrolling alone.
  for(const host of [$('lbDates'),$('lgHero'),$('lbTrend')]) {
    let start=null, suppressUntil=0;
    host.addEventListener('pointerdown',e=>{
      suppressUntil=0;
      start=e.isPrimary && e.button===0 ? {id:e.pointerId,x:e.clientX,y:e.clientY} : null;
    });
    host.addEventListener('pointercancel',()=>{start=null});
    host.addEventListener('pointerup',e=>{
      if(start?.id!==e.pointerId) return;
      const dx=e.clientX-start.x, dy=e.clientY-start.y;
      start=null;
      // Some mobile browsers coalesce rapid taps after a swipe. Handle the date buttons once.
      const button=e.target.closest('#lbPrev,#lbNext');
      if (button && e.pointerType==='touch' && Math.hypot(dx,dy)<12) {
        suppressUntil=performance.now()+400;
        button.click();
        return;
      }
      if(Math.abs(dx)<42 || Math.abs(dx)<1.4*Math.abs(dy)) return;
      suppressUntil=performance.now()+400;
      step(dx<0?1:-1);
    });
    host.addEventListener('click',e=>{
      if(e.detail && performance.now()<suppressUntil) {e.preventDefault();e.stopImmediatePropagation();}
    },true);
  }
}

function lbBind() {
  $('lbBack').onclick=()=>showView('today');
  $('lbDoc').onclick=()=>scrollToCard('lgDocSeg',68);
  lbNavigation();
  $('lbMetrics').onclick=e=>{
    const button=e.target.closest('[data-lm]');
    if(button){lbMetric=button.dataset.lm;refreshLgHero();}
  };
  $('lbPlot').onclick=e=>{
    const button=e.target.closest('[data-lmonth]');
    if(!button)return;
    const n=Number(button.dataset.lmonth);
    lbPick(lbYear(n),lbMonth(n));
  };
  lbBindColumns();
  $('lbAdd').onclick=()=>{if(lgData)lgOpenExpenseToday(true)};
  lbMountPet();
}

function lbRefreshTotals(income,expense) {
  $('lbTotalIn').textContent=wonKo(income);
  $('lbTotalOut').textContent=wonKo(expense);
  $('lbTotalNet').textContent=wonKo(income-expense);
  $('lbTotalNet').classList.toggle('loss',income<expense);
  $('lbTotals').classList.toggle('compact',Math.max(income,expense)>=10000000);
}

function lbPay(d) {
  return lgFilter==='tip'?Number(d.tip):Number(d.revenue)+Number(d.tip);
}

function lbRowCells(d) {
  const cols=[lbPay(d),d.expSum].map((value,i)=>{
    const hasValue=i?d.expN:d.worked;
    const amount=hasValue?fmtN(value):'—';
    const color=hasValue?(i?'lbOut':'lbIn'):'na';
    return '<span class="lbAmount '+color+(amount.length>9?' compact':'')+'">'+amount+'</span>';
  });
  return `<span>${lgDayNum(d.date)}<em>${lgDow(d.date)}</em></span>
    <span>${d.worked?esc(lgPartLabel(d.parts)):'—'}</span>${cols.join('')}`;
}

function lgRowHTML(d) {
  const open=d.date===lgOpenDate;
  return `<button class="row lbCols" data-day="${d.date}" aria-expanded="${open}" aria-controls="dexp-${d.date}">${lbRowCells(d)}</button>
    <div class="dexp" id="dexp-${d.date}"${open?'':' hidden'}>${open?lgPanelHTML(d.date):''}</div>`;
}

function lbEntries() {
  const value=lbSort==='income'?lbPay:lbSort==='expense'?d=>d.expSum:d=>lgDayNum(d.date);
  return lgBuildEntries().filter(d=>{
    if(lgFilter==='days' || (lgExpForm?.freeDate && d.date===lgOpenDate)) return true;
    if(lgFilter==='tip') return d.tip || d.date===lgOpenDate;
    if(lgFilter==='exp') return d.expN;
    if(lgFilter==='work') return d.worked;
    return d.worked || d.expN;
  }).sort((a,b)=>lbDir*(value(a)-value(b)) || b.date.localeCompare(a.date));
}

function lbBindColumns() {
  const head=$('lbColumns');
  if(!head)return;
  function refresh() {
    if(!lgData)return;
    if(lgOpenDate) lgCommitTip(lgOpenDate);
    lgFlushTips();
    lgOpenDate=null;
    lgExpForm=null;
    renderLgList();
    // Bring the first sorted entries back below the pinned month bar.
    if(head.getBoundingClientRect().top<=$('lbDates').getBoundingClientRect().bottom+1) {
      const main=head.closest('main');
      main.scrollTop+=$('lgList').getBoundingClientRect().top-head.getBoundingClientRect().bottom;
    }
  }
  $('lbFilter').onchange=e=>{
    lgFilter=e.target.value;
    lbSort='day'; lbDir=-1;
    refresh();
  };
  head.onclick=e=>{
    const key=e.target.closest('[data-sort]')?.dataset.sort;
    if(!key)return;
    lbDir=key===lbSort?-lbDir:-1;
    lbSort=key;
    refresh();
  };
}

function lbRenderColumns() {
  const filter=$('lbFilter');
  filter.value=lgFilter;
  $('lbFilterName').textContent=filter.selectedOptions[0].textContent;
  $('lbPayTitle').textContent=lgFilter==='tip'?'팁':'수입';
  for(const b of $('lbColumns').querySelectorAll('button')) {
    const active=b.dataset.sort===lbSort;
    b.setAttribute('aria-pressed',String(active));
    b.classList.toggle('ascending',active && lbDir>0);
    b.setAttribute('aria-label',b.textContent+(active?(lbDir>0?' 오름차순':' 내림차순'):' 정렬'));
  }
}

function lbMountPet() {
  const host=$('lbPet');
  if(host.firstChild) return;
  const root=document.createElement('span');
  host.append(root);
  root.style.cssText='display:block;width:100%;height:100%;pointer-events:none';
  const shadow=root.attachShadow({mode:'open'});
  shadow.innerHTML=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-29 -1 293 242" width="100%" height="100%" role="img" aria-label="서서 접은 노트북을 옆구리에 끼고 안경을 고쳐 쓰는 디디" stroke="#073624" stroke-width="5" fill="#fffdf8" stroke-linecap="round" stroke-linejoin="round">
<defs>
<linearGradient id="alloy" x1="0" y1="0" x2=".9" y2="1"><stop stop-color="#e5faf5"/><stop offset=".36" stop-color="#b1d5d6"/><stop offset="1" stop-color="#6c9ea8"/></linearGradient>
<linearGradient id="edge" x2=".8" y2=".2"><stop stop-color="#67909a"/><stop offset=".8" stop-color="#426972"/><stop offset="1" stop-color="#9ababa"/></linearGradient>
<radialGradient id="ground"><stop stop-color="#6cb1bb" stop-opacity=".34"/><stop offset="1" stop-color="#55adc5" stop-opacity="0"/></radialGradient>
<clipPath id="glassLenses"><rect x="63" y="114" width="45" height="29" rx="12"/><rect x="131" y="114" width="45" height="29" rx="12"/></clipPath>
</defs>
<g stroke="none"><ellipse cx="118" cy="220" rx="107" ry="19" fill="url(#ground)"/><ellipse cx="120" cy="221" rx="66" ry="6" fill="#061c23" opacity=".54"/></g>
<g id="shoes"><g transform="translate(94 210) rotate(-6)"><path fill="#ffd342" d="M-17 1Q-16-10 0-10T18 2Q20 11 1 11T-17 1Z"/><path d="M-8-3l5-2" stroke="white" stroke-width="3"/></g><g transform="translate(146 210) rotate(6) scale(-1 1)"><path fill="#ffd342" d="M-17 1Q-16-10 0-10T18 2Q20 11 1 11T-17 1Z"/><path d="M-8-3l5-2" stroke="white" stroke-width="3"/></g></g>
<g id="body"><circle id="skin" cx="120" cy="133" r="73"/>
        <path d="M52 151Q97 233 180 163Q162 205 119 203Q67 202 52 151" stroke="none" fill="#f6eae1"/>
        <g fill="#cfcbcd" opacity=".74" stroke="none">
          <ellipse cx="74" cy="110" rx="4" ry="3" transform="rotate(-48 74 110)"/><circle cx="83" cy="104" r="3.5"/>
          <circle cx="170" cy="103" r="3.5"/><circle cx="179" cy="110" r="3"/><circle cx="164" cy="95" r="3"/>
          <ellipse cx="92" cy="187" rx="4" ry="3"/><ellipse cx="106" cy="191" rx="4" ry="3"/><circle cx="113" cy="184" r="3"/>
        </g><g id="look">
          <g fill="#ffb49c" stroke="none"><ellipse cx="79" cy="142" rx="10" ry="6"/><ellipse cx="161" cy="142" rx="10" ry="6"/></g>
          <g fill="#fff0d8" stroke="none"><circle cx="75" cy="141" r="1.9"/><circle cx="157" cy="141" r="1.9"/></g>
          <g id="eyes" fill="#092c20" stroke="none">
            <ellipse cx="92" cy="128" rx="6" ry="10"/><ellipse id="farEye" cx="148" cy="128" rx="6" ry="10"/>
            <g fill="white"><circle cx="90.4" cy="124" r="1.7"/><circle id="glint" cx="146.4" cy="124" r="1.7"/></g>
          </g>

          <path id="happy" d="M83 131q9-17 18 0m38 0q9-17 18 0" fill="none" stroke-width="5.5"/>
          <path id="mouth" fill="#ff907d" stroke-width="4"/>
        </g><g id="leaf" fill="#bbed36" stroke-width="4">
          <path d="M111 60Q106 12 165 15Q132 24 121 58Z"/>
          <path id="blade" d="M118 59Q142 20 177 39Q142 38 126 62Z"/>
        </g><g id="usualCap"><path d="M63 85Q72 50 118 50Q164 49 177 81L167 94Q124 76 64 100Z" fill="#008653"/>
        <path d="M73 79Q96 62 137 66" fill="none" stroke="#48bf83" stroke-width="3"/>
        <path d="M111 73V57L129 62L113 67" fill="white" stroke="white" stroke-width="2.5"/>
        <path d="M52 103Q100 66 174 78Q185 79 186 91Q183 98 172 94Q118 80 60 111Q47 115 52 103Z" fill="#0a9d62"/></g>
<g id="specs"><g stroke="#123e34" fill="#bfe6d9" stroke-width="4.5">
   <rect x="61" y="112" width="49" height="33" rx="14" fill-opacity=".14"/>
   <rect x="129" y="112" width="49" height="33" rx="14" fill-opacity=".14"/>
   <path d="M110 123Q120 117 129 123M60 118L50 111M177 118L190 109" fill="none"/>
  </g><path d="M70 126q0-6 7-6m61 6q0-6 7-6" fill="none" stroke="white" stroke-width="3"/><g clip-path="url(#glassLenses)"><path id="reflection" d="M-4 149L14 108H24L6 149ZM12 149L30 108H33L15 149Z" stroke="none" fill="#fff" opacity=".72"/></g></g>

<g id="hold">
 <g transform="translate(1 7) rotate(-10 47 164)" stroke="#0a3434">
 <path d="M24 134Q24 130 27 131L47 138H54Q58 138 58 143V201Q58 206 54 206H47L25 192Q23 191 23 187Z" fill="url(#edge)" stroke-width="4"/>
 <path d="M24 134Q24 130 27 131L47 138Q49 139 49 143V201Q49 206 46 205L25 192Q23 191 23 187Z" fill="url(#alloy)" stroke-width="3"/>
 <path d="M28 136L45 142V198" fill="none" stroke="#e5ffff" stroke-width="2"/>
 <path d="M52 141V202" stroke="#daf2ec" stroke-width="2.3"/>
 <path d="M55 149v7m0 7v3m0 18v9" stroke-width="2.4" stroke="#0b2a2b"/>
 <path d="M45 201L27 189" stroke="#64979b" stroke-width="2"/>
 </g>
 <path d="M54 139C35 130 14 134 11 154C9 172 19 185 32 183C45 181 46 168 41 160Q38 155 39 151" fill="#fffdf8" stroke-width="4.7"/>
</g>
<path id="freeArm" fill="#fffdf8" stroke-width="4.7"/>
<g id="star" fill="#ffdf77" stroke="none"><path d="M0-13Q1-2 11 0Q1 2 0 13Q-1 2-11 0Q-1-2 0-13"/><path d="M12-16Q12-11 17-11Q12-10 12-5Q11-10 7-11Q11-11 12-16" fill="#fffceb"/></g>
</g></svg>`;
  host.onclick=createAccountant(shadow.firstElementChild).play;
  function createAccountant(svg){
   const refs=Object.fromEntries([...svg.querySelectorAll('[id]')].map(e=>[e.id,e]))
   const attr=(id,k,v)=>refs[id].setAttribute(k,v),t=(id,v)=>attr(id,'transform',v),op=(id,v)=>attr(id,'opacity',v)
   const move=(x,y)=>'translate('+x+' '+y+') ',rot=(v,x,y)=>'rotate('+v+' '+x+' '+y+') '
   const reduced=matchMedia('(prefers-reduced-motion:reduce)'),clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>clamp(x)**2*(3-2*clamp(x))
   let visible=false,raf=0,start=0,last=-1000,prev,from
   function paint(a,b=a,blend=1){
    const s=(x,y)=>ease((a-x)/(y-x)),pulse=(l,m,n,r)=>s(l,m)-s(n,r)
    const look=pulse(.06,.56,1.32,1.73),lift=pulse(.52,1.12,1.71,2.35),push=pulse(1.12,1.39,1.56,2.17),slip=pulse(.1,.86,1.12,1.39),nod=pulse(.36,.91,1.13,1.6),proud=pulse(1.12,1.57,1.78,2.54)
    const relax=pulse(2.14,2.39,2.5,2.86),hold=pulse(.62,.93,1.63,2.13)
    const wave=Math.sin(b*Math.PI*.8),sway=Math.sin(b*Math.PI*.4)
    const p={lift,push,slip,nod,hold,relax,proud,dx:-2.5*nod+1.9*proud+sway*1.4,dy:1.6*wave+3.8*nod-2.8*proud+1.35*relax,angle:-4*nod+3*proud-1.2*relax+sway*1.1,
      gx:-3.3*look-3.8*pulse(3.03,3.47,4,4.56),gy:look*3.4-proud*1.6+2*pulse(3.08,3.5,4.04,4.54),
      blink:pulse(.68,.76,.8,.9)+pulse(1.24,1.32,1.37,1.48)+pulse(3.7,3.79,3.84,3.95),shine:pulse(1.44,1.66,1.76,2.09),
      leaf:wave*3-8*pulse(.54,.89,1.2,1.56)+10*pulse(1.24,1.56,1.69,1.91)-5*pulse(1.65,1.92,2,2.34),
      stretch:Math.sin(Math.PI*lift),breath:wave}
    if(from&&blend<1)for(const k in p)p[k]=from[k]+(p[k]-from[k])*blend
    prev=p
    t('body',move(p.dx,205)+'scale('+(1+p.dy*.0024)+' '+(1-p.dy/101)+') '+move(0,-205)+rot(p.angle,120,162))
    t('leaf',rot(p.leaf,119,58));t('blade',rot(2*p.breath-p.leaf*.28,119,58))
    t('look',move(.4*p.gx,.4*p.gy));t('eyes',move(.6*p.gx,128+.6*p.gy)+'scale(1 '+Math.max(.14,1-p.blink)+') translate(0 -128)')
    op('happy',0)
    attr('mouth','d','M111 144q9 '+(7-5*p.proud)+' 18 0q-9 '+(10+11*p.proud)+' -18 0Z')
    const delta=5*p.slip-3.2*p.push
    t('specs',move(0,delta)+rot(.7*p.slip-.8*p.push,120,123))
    t('reflection',move(33+154*s(1.32,1.87),0));op('reflection',p.shine*.7)
    t('star',move(199,99)+rot(-16+28*s(1.44,2.09),0,0)+'scale('+p.shine+')')
    t('hold',move(.7*p.hold,-1.5*p.hold-.45*p.breath)+rot(-p.angle*.35,51,156))
    const amt=p.lift
    const rest=[189,149,204,157,210,179,196,184,183,189,172,176,170,166]
    const mid=[188,143,205,138,219,144,218,157,217,170,201,175,180,168]
    const top=[172,153,168,144+delta,173,132+delta,185,131+delta,202,129+delta,207,150+delta,188,161]
    const pts=rest.map((v,i)=>v*(1-amt)+top[i]*amt+(mid[i]-(v+top[i])/2)*4*amt*(1-amt)+(i%2&&i>2?(1-amt)*p.breath:0))
    attr('freeArm','d','M'+pts.slice(0,2).join(' ')+'C'+pts.slice(2).join(' '))
   }
   function loop(now){
    if(!svg.isConnected || !visible || document.hidden)return
    if(now-last>=1000/50){
     const elapsed=(now-start)/1000
     paint(elapsed%10,elapsed,ease(elapsed/.34));last=now
    }
    raf=requestAnimationFrame(loop)
   }
   function play(){
    cancelAnimationFrame(raf);from=prev;start=performance.now();last=-1000
    if(reduced.matches){paint(1.63);return}
    loop(start)
   }
   reduced.addEventListener('change',play)
   const visibility=()=>{if(visible&&!document.hidden)play();else cancelAnimationFrame(raf)}
   new IntersectionObserver(entries=>{visible=entries[entries.length-1].isIntersecting;visibility()}).observe(svg)
   document.addEventListener('visibilitychange',visibility)
   return {play,frame:(k,a)=>{cancelAnimationFrame(raf);from=null;paint(a)},stop:()=>cancelAnimationFrame(raf)}
  }

}

// ── 목표 수위 시트(딥오션·빛점·목표 세우면 그 달 잠금) ──
let lgwWorkGoal = 0;      // 원, 작업 중 목표
let lgwLocked = false;    // 그 달 목표 확정 여부
let lgwPastLock = false;  // 지난 달(마감) → 목표 설정 불가
let lgwOpenState = false;
let lgwFishes = [], lgwRAF = null, lgwLast = 0, lgwTsec = 0, lgwGW = 380, lgwGH = 300;
let lgwCheerTimer = null, lgwCheerIdx = 0;

const lgwCurrent = () => Math.max(0, lgIncome());       // 원, 지금까지 순수입
const lgwPctVal = () => { if (lgwWorkGoal <= 0) return 0; return Math.max(0, Math.min(100, Math.round(lgwCurrent() / lgwWorkGoal * 100))); };
const lgwLevel = () => { if (lgwWorkGoal <= 0) return 3; return Math.max(3, Math.min(100, lgwCurrent() / lgwWorkGoal * 100)); };
const lgwRemainMan = () => (lgwWorkGoal <= 0 ? 0 : Math.max(0, Math.round((lgwWorkGoal - lgwCurrent()) / 10000)));
// 지난 달(마감된 달)인지 — 현재 연·월보다 이전이면 목표 설정 불가
const lgIsPastMonth = () => { const n = new Date(); return lgYear < n.getFullYear() || (lgYear === n.getFullYear() && lgMonth < n.getMonth() + 1); };
function lgwFill(level) { $('lgwWater').style.transform = 'translateY(' + (100 - level).toFixed(2) + '%)'; }
function lgwEmpty() { const w = $('lgwWater'); w.classList.remove('drop'); w.style.transition = 'none'; w.style.transform = 'translateY(100%)'; void w.offsetWidth; w.style.transition = ''; }

const LGW_CHEERS = {
  low:  ['천천히 가도 괜찮아요. 시작이 반이에요.', '한 마리씩, 이 바다를 채워가요.', '오늘 하루도 한 걸음, 그거면 충분해요.'],
  mid:  ['벌써 <b>절반</b>이 눈앞이에요.', '이 리듬이면 무리 없이 닿아요.', '물고기가 제법 모였어요.', '꾸준함이 제일 큰 무기예요.'],
  high: ['이제 <b>조금만</b> 더 채우면 돼요.', '거의 다 왔어요. 마무리까지 힘내요.', '바다가 반짝임으로 가득해요.'],
  done: ['목표를 <b>가득</b> 채웠어요. 멋져요.', '이번 달, 해냈어요.']
};
function lgwPool() { const p = lgwPctVal(); return p >= 100 ? LGW_CHEERS.done : p >= 75 ? LGW_CHEERS.high : p >= 40 ? LGW_CHEERS.mid : LGW_CHEERS.low; }
function lgwShowCheer(html) { const c = $('lgwCheer'); c.classList.add('fade'); setTimeout(() => { c.innerHTML = html; c.classList.remove('fade'); }, 500); }
function lgwStartCheer() { lgwStopCheer(); const pool = lgwPool(); lgwCheerIdx = 0; $('lgwCheer').innerHTML = pool[0]; if (lgReduce) return; lgwCheerTimer = setInterval(() => { const pl = lgwPool(); lgwCheerIdx = (lgwCheerIdx + 1) % pl.length; lgwShowCheer(pl[lgwCheerIdx]); }, 4600); }
function lgwStopCheer() { if (lgwCheerTimer) { clearInterval(lgwCheerTimer); lgwCheerTimer = null; } }
function lgwCountPct() { const node = $('lgwPct'), to = lgwPctVal(); if (lgReduce) { node.textContent = to; return; } let t0 = null; function s(ts) { if (t0 === null) t0 = ts; const pr = Math.min(1, (ts - t0) / 900), e = 1 - Math.pow(1 - pr, 3); node.textContent = Math.round(to * e); if (pr < 1) requestAnimationFrame(s); } node.textContent = '0'; requestAnimationFrame(s); }

// 빛점(물 채운 %에 따라 구간별로 마릿수)
function lgwCount(p) { if (p >= 90) return 26; if (p >= 70) return 18; if (p >= 50) return 12; if (p >= 30) return 8; if (p >= 15) return 5; return 3; }
function lgwMeasure() { const r = $('lgwGlass').getBoundingClientRect(); if (r.width) lgwGW = r.width; if (r.height) lgwGH = r.height; }
function lgwBand() { const lv = lgwLevel(); let t = lgwGH * (1 - lv / 100) + 16, b = lgwGH - 14; if (b < t + 10) b = t + 10; return { t, b }; }
function lgwAddFish() {
  const bb = lgwBand(), size = 3.5 + Math.random() * 4;
  const f = { vx: (0.5 + Math.random() * 0.9) * 15 * (Math.random() < 0.5 ? -1 : 1), x: Math.random() * lgwGW, y0: bb.t + Math.random() * (bb.b - bb.t), bobAmp: 3 + Math.random() * 6, bobSpd: 0.4 + Math.random() * 0.7, phase: Math.random() * 6.28 };
  const d = document.createElement('div'); d.className = 'lgwfish';
  d.style.width = size.toFixed(1) + 'px'; d.style.height = size.toFixed(1) + 'px';
  d.style.setProperty('--tw', (2.2 + Math.random() * 2.2).toFixed(2) + 's');
  d.style.transform = 'translate(' + f.x.toFixed(1) + 'px,' + f.y0.toFixed(1) + 'px)';
  d.innerHTML = '<i></i>'; $('lgwFish').appendChild(d); f.el = d; lgwFishes.push(f);
  requestAnimationFrame(() => d.classList.add('in'));
}
function lgwRemoveFish() { const f = lgwFishes.pop(); if (!f) return; f.el.classList.remove('in'); setTimeout(() => { if (f.el.parentNode) f.el.parentNode.removeChild(f.el); }, 900); }
function lgwAdjustFish() { const target = lgwCount(lgwPctVal()); while (lgwFishes.length < target) lgwAddFish(); while (lgwFishes.length > target) lgwRemoveFish(); const bb = lgwBand(); lgwFishes.forEach((f) => { if (f.y0 < bb.t) f.y0 = bb.t + Math.random() * 10; if (f.y0 > bb.b) f.y0 = bb.b - Math.random() * 10; }); }
function lgwFishLoop(ts) {
  if (!lgwOpenState) { lgwRAF = null; return; }
  if (!lgwLast) lgwLast = ts; const dt = Math.min(0.05, (ts - lgwLast) / 1000); lgwLast = ts; lgwTsec += dt;
  for (let i = 0; i < lgwFishes.length; i++) { const f = lgwFishes[i]; f.x += f.vx * dt; if (f.x < -36) f.x = lgwGW + 36; else if (f.x > lgwGW + 36) f.x = -36; const y = f.y0 + Math.sin(lgwTsec * f.bobSpd + f.phase) * f.bobAmp; f.el.style.transform = 'translate(' + f.x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)'; }
  lgwRAF = requestAnimationFrame(lgwFishLoop);
}
function lgwStartFish() { lgwMeasure(); lgwAdjustFish(); if (!lgReduce && !lgwRAF) { lgwLast = 0; lgwRAF = requestAnimationFrame(lgwFishLoop); } }
function lgwStopFish() { if (lgwRAF) { cancelAnimationFrame(lgwRAF); lgwRAF = null; } lgwFishes.forEach((f) => f.el.classList.remove('in')); setTimeout(() => { $('lgwFish').innerHTML = ''; lgwFishes = []; }, 400); }

function lgwApplyLock() {
  const set = $('lgwSet');
  if (lgwLocked) {
    $('lgwInput').readOnly = true; $('lgwInput').tabIndex = -1; $('lgwInput').blur();
    set.classList.add('locked');
    if (lgwPastLock) {
      $('lgwLab').textContent = lgGoal > 0 ? '지난 달 목표' : '지난 달 · 목표 미설정';
      $('lgwTail').innerHTML = ' · <b>지난 달은 설정할 수 없어요</b>';
    } else {
      $('lgwLab').textContent = '이 달 목표 · 확정';
      $('lgwTail').innerHTML = ' · <b>다음 달까지 고정</b>';
    }
    $('lgwSave').textContent = '확인';
  } else {
    $('lgwInput').readOnly = false; $('lgwInput').tabIndex = 0;
    set.classList.remove('locked');
    $('lgwLab').textContent = '이 달 목표';
    $('lgwTail').textContent = ' · 숫자를 눌러 고쳐요';
    $('lgwSave').textContent = '이 목표를 세운다';
  }
}
function lgwLiveUpdate() {
  $('lgwRem').textContent = lgwRemainMan();
  $('lgwPct').textContent = lgwPctVal();
  if (lgwOpenState) { lgwFill(lgwLevel()); lgwAdjustFish(); }
}
function lgwOpen() {
  if (!lgData) return;
  lgwOpenState = true;
  lgwPastLock = lgIsPastMonth();
  lgwLocked = lgGoal > 0 || lgwPastLock;
  if (lgwPastLock && lgGoal <= 0) lgwWorkGoal = 0;               // 지난 달·목표 미설정
  else lgwWorkGoal = lgGoal > 0 ? lgGoal : Math.max(5000000, Math.ceil((lgwCurrent() || 0) / 1000000) * 1000000) || 5000000;
  $('lgwInput').value = lgwWorkGoal > 0 ? Math.round(lgwWorkGoal / 10000) : '';
  lgwApplyLock();
  $('lgwRem').textContent = lgwRemainMan();
  $('lgwDays').textContent = lgData.daysLeft || 0;
  const bg = $('lgGoalSheet'), sh = $('lgwSheet');
  bg.classList.remove('fast'); bg.classList.add('on');
  lgwEmpty();
  requestAnimationFrame(() => requestAnimationFrame(() => {   // 팝업과 물이 동시에 올라옴
    sh.classList.add('up'); lgwFill(lgwLevel()); lgwCountPct(); lgwStartCheer();
  }));
  setTimeout(lgwStartFish, 340);                               // 물 차오른 뒤 빛점 등장
}
function lgwClose() {
  lgwOpenState = false; lgwStopCheer(); lgwStopFish();
  const bg = $('lgGoalSheet'), sh = $('lgwSheet');
  bg.classList.add('fast'); sh.classList.remove('up'); bg.classList.remove('on');
  // 물은 담긴 채 시트와 함께 내려감 → 화면 밖으로 사라진 뒤 조용히 비움(팍 사라지는 현상 방지)
  setTimeout(() => { lgwEmpty(); }, 380);
}
async function lgwSave() {
  if (!lgwLocked) {
    const man = parseInt(($('lgwInput').value || '').replace(/[^\d]/g, ''), 10) || 0;
    const amount = Math.max(0, man * 10000);
    lgGoal = amount; lgwWorkGoal = amount || lgwWorkGoal;
    if (amount > 0) lgwLocked = true;
    lgwApplyLock(); refreshLgHero();
    try { await postJSON('/api/ledger/goal', { year: lgYear, month: lgMonth, amount }); } catch {}
  }
  lgwClose();
}

// ── 평면 내역(날짜별 1행) ──
// 그 달의 모든 날(이번 달은 오늘까지)을 한 행씩 — 근무한 날은 부·순수입, 아닌 날은 '기록 없음'.
function lgBuildEntries() {
  const workMap = new Map((lgData.rows || []).map((r) => [r.date, r]));
  const expMap = {}; (lgData.expenses || []).forEach((e) => { (expMap[e.date] = expMap[e.date] || []).push(e); });
  const now = new Date();
  const isCur = Number(lgYear) === now.getFullYear() && Number(lgMonth) === (now.getMonth() + 1);
  const lastDay = new Date(lgYear, lgMonth, 0).getDate();
  const cap = isCur ? Math.min(lastDay, now.getDate()) : lastDay;
  const arr = [];
  for (let day = 1; day <= cap; day++) {
    const iso = `${lgYear}-${String(lgMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const w = workMap.get(iso), exps = expMap[iso] || [];
    arr.push({ date: iso, worked: !!w, parts: w ? w.parts.slice() : [], revenue: w ? w.revenue : 0, tip: w ? (w.tip || 0) : 0, hole: w ? (w.hole || null) : null, holed: w ? w.holed : false, expSum: exps.reduce((s, e) => s + (Number(e.amount) || 0), 0), expN: exps.length });
  }
  return arr;
}

function renderLgList() {
  const entries = lbEntries();
  lbRenderColumns();
  if(lgOpenDate && !entries.some(d=>d.date===lgOpenDate)) {
    lgOpenDate=null; lgExpForm=null;
  }
  $('lgList').innerHTML=entries.length?entries.map(lgRowHTML).join(''):'<div class="lbEmpty">해당하는 내역이 없어요.</div>';
  // 근무일수는 상단에 표시하고, 정산에서 제외한 내역만 표 위에 안내한다.
  const notes=[];
  if (Number(lgData.upcomingDays)>0) notes.push('예정 '+Number(lgData.upcomingDays)+'일(미반영)');
  if (Number(lgData.dutyDays)>0) notes.push('당번·벌당 '+Number(lgData.dutyDays)+'일(무보수)');
  $('lgListCount').hidden=!notes.length;
  $('lgListCount').textContent=notes.join(' · ');
  bindLgList();
}

// ── 이 날 정산 패널 ──
function lgPanelHTML(date) {
  const w = lgWorkByDate(date);
  let cutTxt = '';
  if (w) { const FW = lgFEES(date);
    const cut = w.parts.reduce((s, p) => s + FW[p], 0)
      - lgDayRev({ parts: w.parts, hole: w.hole, date }, FW);
    cutTxt = cut > 0 ? '· ' + fmtN(cut) + '원 감액' : ''; }
  const workBlock = w ? `
    <div class="dsub">캐디피 · 홀정산</div><div id="hollo-${date}">${lgHoleHTML(date)}</div>
    <div id="tipwrap-${date}">${lgTipHTML(date)}</div>` : '';
  const exps = lgExpsByDate(date);
  const expList = exps.length ? `<div class="dexps">${exps.map((e) => lgExpRow(e)).join('')}</div>` : '';
  const showForm = lgExpForm && (lgExpForm.freeDate || lgExpForm.date === date);
  const stage = showForm ? '' : lgStageHTML(date);
  const btns = showForm ? '' : `<div class="xbtns2" id="xbtns-${date}"><button class="v5 xscan2" data-day="${date}"><span class="badge"><svg viewBox="0 0 24 24"><use href="#ic-cam"/></svg></span><span class="lb5">영수증·가격표 스캔</span></button><button class="v5 xmanual2" data-day="${date}"><span class="plus">＋</span><span class="lb5" style="color:#8b948d">직접 입력</span></button></div>`;
  return `<div class="dexp-in">
    <div class="dexp-h">${lgMonth}월 ${lgDayNum(date)}일 <span class="cut" id="cut-${date}">${cutTxt}</span>${lbDayNet(date)}</div>
    ${workBlock}
    <div class="dsub x">지출 · 영수증</div>${expList}${stage}${btns}<div id="xform-${date}">${showForm ? lgFormHTML() : ''}</div>
  </div>`;
}

function lgHoleHTML(date) {
  const w = lgWorkByDate(date); if (!w || !w.parts.length) return '';
  const F = lgFEES(date), sel = (lgSelPart[date] = lgSelPart[date] || w.parts[0]);
  const single = w.parts.length < 2;
  const chips = w.parts.map((p) => { const holed = w.hole && w.hole[p] === 'front'; return `<button class="pchip${p === sel ? ' on' : ''}${holed ? ' holed' : ''}" data-hchip="${date}|${p}">${p}부 <b>${manKo(lgFeeHole(p, w.hole && w.hole[p], F, date))}</b></button>`; }).join('');
  const cur = (w.hole && w.hole[sel]) || 'full', holed = cur === 'front';
  const OPTS = [['full', '정상'], ['front', '전반 중단'], ['back', '후반 이후']];
  const segs = OPTS.map((o) => `<button class="pz-o${cur === o[0] ? ' on' : ''}" data-hset="${date}|${sel}|${o[0]}" data-v="${o[0]}">${o[1]}</button>`).join('');
  return `${single ? '' : '<div class="pchips">' + chips + '</div>'}<div class="pstate"><div class="pstate-h">${sel}부 캐디피 <b class="${holed ? 'holed' : ''}">${fmtN(lgFeeHole(sel, w.hole && w.hole[sel], F, date))}원</b></div><div class="pz-seg">${segs}</div><div class="pnote">우천·천재지변 중단 시만 · <b>전반</b>=반값, <b>후반</b>=전액</div></div>`;
}
const lgSelPart = {};
// 팁 · 퀵 칩(없음/1·2·3·5만)으로 누르면 아래 입력칸에 반영. 입력칸은 항상 보이고 기본 0원, 직접 수정 가능.
function lgTipHTML(date) {
  const w = lgWorkByDate(date); if (!w) return '';
  const won = w.tip ? Math.max(0, Math.round(w.tip)) : 0;
  const man = won / 10000;
  const presets = [0, 1, 2, 3, 5];
  const chips = presets.map((v) => `<button class="tchip${man === v ? ' on' : ''}" data-tip="${date}|${v}">${v === 0 ? '없음' : v + '만'}</button>`).join('');
  return `<div class="dsub">팁 <span class="dim">· 그 날 받은 팁</span></div>
    <div class="tchips">${chips}</div>
    <div class="tcustom show"><input inputmode="numeric" placeholder="0" id="lgTipI-${date}" value="${won ? fmtN(won) : ''}"><span class="u">원</span></div>`;
}
function lgRerenderTip(date) { const el = document.getElementById('tipwrap-' + date); if (el) { el.innerHTML = lgTipHTML(date); bindLgList(); } }

function lgExpRow(e) {
  const sub = [e.vendor, e.method].filter(Boolean).join(' · ');
  const photo = e.photo ? `<img class="ephoto" src="/api/ledger/photo/${e.photo}?t=${e.at || 0}" alt="영수증" data-lb="/api/ledger/photo/${e.photo}?t=${e.at || 0}">` : '';
  return `<div class="dxrow"><span class="dxcat">${esc(e.category)}</span><div class="dxinfo"><b>−${fmtN(e.amount)}원</b>${sub ? `<span>${esc(sub)}</span>` : ''}</div>${photo}<button class="edel" data-eedit="${e.id}">수정</button><button class="edel" data-edel="${e.id}">✕</button></div>`;
}

// 스캔 무대
const SF_SL = ['<span class="ok">idle</span> · <span class="dim">await capture()</span>', 'const <span class="k">receipt</span> = <span class="v">null</span>', '{ <span class="k">amount</span>: <span class="v">?</span>, <span class="k">vendor</span>: <span class="v">?</span> }', 'await <span class="dim">ocr.ready(</span><span class="v">img</span><span class="dim">)</span>', 'if (<span class="k">total</span> == <span class="v">null</span>) <span class="dim">retry</span>', 'parse <span class="dim">₩</span> ▸ <span class="k">line_items</span>[]', '<span class="dim">for</span> (<span class="k">row</span> <span class="dim">of</span> lines) <span class="dim">detect()</span>', 'regex <span class="dim">/₩?[0-9,]+/</span> → <span class="v">match</span>', '<span class="k">category</span> = <span class="dim">classify(</span><span class="v">text</span><span class="dim">)</span>', 'tokens <span class="ok">✓</span> · <span class="dim">confidence</span> <span class="v">0.9</span>', '<span class="dim">map</span> vendor → <span class="k">store_id</span>', 'scan <span class="dim">ready</span> · <span class="k">tap</span> ▸ 촬영'];
const SF_SR = ['<span class="dim">buffer receipt.stream…</span>', '0x1F <span class="dim">·</span> <span class="v">OCR</span> <span class="dim">warm</span> <span class="ok">✓</span>', '{ <span class="k">tax</span>: <span class="v">?</span>, <span class="k">date</span>: <span class="v">?</span> }', 'normalize(<span class="dim">amount</span>) → <span class="v">₩</span>', '<span class="k">total</span> = <span class="dim">sum(</span><span class="v">items</span><span class="dim">)</span>', 'validate(<span class="dim">date</span>) <span class="ok">ok</span>', 'queue.<span class="k">flush</span>() <span class="ok">ok</span>', '<span class="dim">infer</span> method → <span class="v">card</span>', 'decode <span class="k">bytes</span>[<span class="v">1024</span>]', 'trim <span class="dim">whitespace</span> · <span class="ok">✓</span>', '<span class="dim">standby</span> · <span class="k">await</span> <span class="v">input</span>', 'model <span class="dim">loaded</span> <span class="ok">✓</span> ₩ <span class="v">--</span>'];
const sfLi = (a) => [...a, ...a].map((s) => '<li>' + s + '</li>').join('');
function lgStageHTML(date) { return `<div class="sf-stage" id="sfStage-${date}"><div class="sf-stream sL"><ul>${sfLi(SF_SL)}</ul></div><div class="sf-stream sR"><ul>${sfLi(SF_SR)}</ul></div><div class="sf-rc"><div class="sl"></div><svg viewBox="0 0 40 48"><use href="#sf-rcpt"/></svg></div><div class="sf-term" id="sfTerm-${date}"></div></div>`; }
function sfStart(stage, term) {
  stage.classList.add('scan');
  const T = [{ t: '$ scan receipt.jpg', c: '' }, { t: '▸ OCR 분석…', c: 'p' }, { t: '▸ 항목 추출 중…', c: 'dim' }, { t: '▸ 금액·사용처 파싱…', c: 'dim' }];
  const VIS = 4; let li = 0, ci = 0, lines = [], stop = false;
  (function tick() {
    if (stop) return; const cur = T[li]; if (!cur) return;
    if (ci <= cur.t.length) { let h = lines.slice(-(VIS - 1)).map((o) => '<div class="sf-ln ' + (o.c || '') + '">' + o.t + '</div>').join(''); h += '<div class="sf-ln ' + (cur.c || '') + '">' + cur.t.slice(0, ci) + '<span class="sf-cur"></span></div>'; term.innerHTML = h; ci++; setTimeout(tick, 32); return; }
    lines.push(cur); li++; ci = 0; if (li < T.length) setTimeout(tick, 150);
  })();
  return { stop() { stop = true; } };
}
function sfFinish(stage, term, ok) {
  return new Promise((resolve) => {
    const msg = ok ? 'SCAN SUCCESS!' : 'SCAN FAILED';
    term.innerHTML = '<div class="sf-succ' + (ok ? '' : ' fail') + '"><span class="s"></span><span class="sf-cur"></span></div>';
    const sp = term.querySelector('.s'); let k = 0;
    (function ty() { if (k <= msg.length) { sp.textContent = msg.slice(0, k); k++; setTimeout(ty, 62); } else setTimeout(() => { stage.classList.remove('scan'); resolve(); }, 880); })();
  });
}
const sfWait = (ms) => new Promise((r) => setTimeout(r, ms));

async function lgScan(inp) {
  if (!inp.files || !inp.files[0]) return;
  const date = inp.id.replace('lgScanIn-', ''); const file = inp.files[0]; inp.value = '';
  const stage = document.getElementById('sfStage-' + date), term = document.getElementById('sfTerm-' + date);
  const ctrl = (stage && term) ? sfStart(stage, term) : null;
  const t0 = performance.now(); let failed = false;
  try {
    const image = await compressImage(file, 1400, 0.75);
    const r = await postJSON('/api/ledger/scan', { image });
    if (r.ok && r.parsed) lgExpForm = { date, category: r.parsed.category || '기타', amount: r.parsed.amount || '', vendor: r.parsed.vendor || '', method: r.parsed.method || '', photoData: image, scanned: true, _scanned: true };
    else { failed = true; lgExpForm = { date, category: '기타', amount: '', vendor: '', method: '', photoData: image }; }
  } catch { failed = true; lgExpForm = { date, category: '기타', amount: '', vendor: '', method: '' }; }
  if (ctrl) { ctrl.stop(); const spent = performance.now() - t0; if (spent < 1100) await sfWait(1100 - spent); if (stage && term) await sfFinish(stage, term, !failed); }
  lgRefreshPanel(date);
}

// 지출 폼
const LG_CATS = ['주유', '톨비', '식대', '주차', '기타'], LG_METHODS = ['', '카드', '현금영수증', '현금', '세금계산서', '간이영수증'];
function lgFormHTML() {
  const f = lgExpForm;
  const cats = LG_CATS.map((c) => `<button class="xcat${f.category === c ? ' on' : ''}" data-xcat="${c}">${c}</button>`).join('');
  const meths = LG_METHODS.map((m) => `<option value="${m}"${f.method === m ? ' selected' : ''}>${m || '결제수단'}</option>`).join('');
  const dateRow = f.freeDate ? `<div class="xr"><input type="date" id="lgeDate" min="${f.date.slice(0,7)}-01" max="${lgBuildEntries().at(-1).date}" value="${f.date}" style="flex:1;"></div>` : '';
  return `<div class="xform"><div class="eh">${f._scanned ? '스캔 결과 — 확인 후 추가' : (f.id ? '지출 수정' : '지출 직접 입력')}</div>
    ${dateRow}<div class="xcats" id="lgeCats">${cats}</div>
    <div class="xr"><input class="amt2" id="lgeAmt" inputmode="numeric" placeholder="금액" value="${f.amount || ''}"><span class="won">원</span><input class="vd" id="lgeVendor" placeholder="사용처(선택)" value="${esc(f.vendor || '')}"></div>
    <div class="xr"><select id="lgeMethod">${meths}</select></div>
    <div class="xfoot"><button class="cx" id="lgeCancel">취소</button><button class="ok" id="lgeOk">${f.id ? '저장' : '추가'}</button></div></div>`;
}
function lgSyncForm() {
  if (!lgExpForm) return;
  const a = document.getElementById('lgeAmt'), v = document.getElementById('lgeVendor'), m = document.getElementById('lgeMethod'), d = document.getElementById('lgeDate');
  if (a) lgExpForm.amount = a.value; if (v) lgExpForm.vendor = v.value; if (m) lgExpForm.method = m.value; if (d && d.value) lgExpForm.date = d.value;
}
async function lgSaveExpense() {
  lgSyncForm();
  const amt = Math.max(0, Number(String(lgExpForm.amount).replace(/[^\d]/g, '')) || 0);
  if (!amt) { alert('금액을 입력하세요.'); return; }
  const date = lgExpForm.date;
  if (lgExpForm.freeDate && !lgBuildEntries().some(r=>r.date===date)) { alert("선택한 달의 날짜를 확인해 주세요."); return; }
  const body = { date, category: lgExpForm.category || '기타', amount: amt, vendor: lgExpForm.vendor || '', method: lgExpForm.method || '', scanned: !!lgExpForm.scanned };
  let id = lgExpForm.id;
  if (id) await postJSON('/api/ledger/expense/' + id, body);
  else { const r = await postJSON('/api/ledger/expense', body); id = r.expense && r.expense.id; }
  if (id && lgExpForm.photoData) await postJSON('/api/ledger/expense/' + id + '/photo', { image: lgExpForm.photoData });
  const jump=lgExpForm.freeDate;
  lgExpForm = null; lgOpenDate = date; await lgReload();
  if(jump) lbRevealDate(date);
}

// 패널만 다시 그림(리스트 전체 재렌더 없이)
function lgRefreshPanel(date) {
  const el = document.getElementById('dexp-' + date); if (!el) return;
  el.innerHTML = lgPanelHTML(date); bindLgList();
}

function lgToggleDate(date) {
  if (lgOpenDate && lgOpenDate !== date) { lgCommitTip(lgOpenDate); }
  lgOpenDate = lgOpenDate === date ? null : date; lgExpForm = null;
  lgFlushTips(); renderLgList();
  if(lgOpenDate)lbRevealDate(date);
}

function lbRevealDate(date) {
  const row=$('dexp-'+date)?.previousElementSibling;
  if(!row)return;
  const rect=row.getBoundingClientRect();
  const main=row.closest('main');
  const top=$('lbColumns').getBoundingClientRect().bottom;
  if(rect.top<top || rect.bottom+180>main.getBoundingClientRect().bottom) {
    main.scrollTop+=rect.top-top;
  }
}

function lbDayNet(date) {
  const work=lgWorkByDate(date);
  const total=Number(work?.revenue||0)+Number(work?.tip||0)
    -lgExpsByDate(date).reduce((sum,e)=>sum+Number(e.amount||0),0);
  return '<b class="dayNet'+(total<0?' loss':'')+'">순이익 '+wonKo(total)+'</b>';
}
function lgCommitTip(date) {
  const el = document.getElementById('lgTipI-' + date), d = lgWorkByDate(date);
  if (el && d) { d.tip = Math.max(0, Math.round(parseFloat(String(el.value).replace(/[^\d]/g, '')) || 0)); lgTipDirty.add(date); }
}

function lgApplyHole(date, part, state) {
  const d = lgWorkByDate(date); if (!d) return;
  const previous = d.revenue;
  d.hole = d.hole || {};
  if (state === 'front' || state === 'back') d.hole[part] = state; else delete d.hole[part];
  if (!Object.keys(d.hole).length) d.hole = null;
  d.revenue = lgDayRev(d, lgFEES(date), date); d.holed = !!(d.hole && d.parts.some((p) => d.hole[p] === 'front'));
  if(lgData.byPart?.[part]) lgData.byPart[part].amount += d.revenue - previous;
  postJSON('/api/ledger/holesettle', { date, part, state: state || '' });
  document.getElementById('hollo-' + date).innerHTML = lgHoleHTML(date);
  const cutEl = document.getElementById('cut-' + date);
  if (cutEl) { const FC = lgFEES(date); const c = d.parts.reduce((s, p) => s + FC[p], 0) - d.revenue;
    cutEl.textContent = c > 0 ? '· ' + fmtN(c) + '원 감액' : ''; }
  refreshLgHero(); bindLgList();
}
function lgUpdateRow(date) {
  const row=$('lgList').querySelector('.row[data-day="'+date+'"]');
  if(!row)return;
  // Keep the editor in place while typing. Apply the new sort position on collapse.
  const entry=lgBuildEntries().find(d=>d.date===date);
  if(entry)row.innerHTML=lbRowCells(entry);
  const net=$('dexp-'+date)?.querySelector('.dayNet');
  if(net)net.outerHTML=lbDayNet(date);
}

function bindLgList() {
  const list = $('lgList');
  // 행 헤더 클릭(패널 토글). 패널(.dexp)은 .row의 형제라 여기 안 걸림.
  list.querySelectorAll('.row[data-day]').forEach((r) => { r.onclick = () => lgToggleDate(r.dataset.day); });
  // 홀정산 부칩
  list.querySelectorAll('[data-hchip]').forEach((b) => b.onclick = (e) => { e.stopPropagation(); const [date, p] = b.dataset.hchip.split('|'); lgSelPart[date] = p; document.getElementById('hollo-' + date).innerHTML = lgHoleHTML(date); bindLgList(); });
  list.querySelectorAll('[data-hset]').forEach((b) => b.onclick = (e) => { e.stopPropagation(); const [date, p, v] = b.dataset.hset.split('|'); lgApplyHole(date, p, v === 'full' ? '' : v); });
  // 팁 · 퀵 칩(누르면 아래 입력칸에 그대로 반영)
  list.querySelectorAll('[data-tip]').forEach((b) => b.onclick = (e) => {
    e.stopPropagation();
    const [date, v] = b.dataset.tip.split('|');
    const d = lgWorkByDate(date); if (d) { d.tip = Number(v) * 10000; lgSaveTip(date); }
    lgRerenderTip(date); refreshLgHero();
  });
  // 팁 · 직접 입력(원 단위, 기본 0)
  list.querySelectorAll('[id^="lgTipI-"]').forEach((inp) => { inp.onclick = (e) => e.stopPropagation(); inp.oninput = () => { const date = inp.id.replace('lgTipI-', ''), d = lgWorkByDate(date); if (!d) return; d.tip = Math.max(0, Math.round(parseFloat(String(inp.value).replace(/[^\d]/g, '')) || 0)); lgTipDirty.add(date); refreshLgHero(); lgTipLater(date); }; inp.onblur = () => { lgCommitTip(inp.id.replace('lgTipI-', '')); lgFlushTips(); }; });
  // 스캔 / 직접입력
  list.querySelectorAll('[id^="lgScanIn-"]').forEach((inp) => inp.onchange = () => lgScan(inp));
  list.querySelectorAll('.xscan2').forEach((b) => b.onclick = (e) => { e.stopPropagation(); lgTriggerScan(b.dataset.day); });
  list.querySelectorAll('.xmanual2').forEach((b) => b.onclick = (e) => { e.stopPropagation(); lgExpForm = { date: b.dataset.day, category: '', amount: '', vendor: '', method: '' }; lgRefreshPanel(b.dataset.day); });
  list.querySelectorAll('[data-xcat]').forEach((c) => c.onclick = (e) => { e.stopPropagation(); lgSyncForm(); lgExpForm.category = c.dataset.xcat; document.getElementById('lgeCats').querySelectorAll('.xcat').forEach((x) => x.classList.toggle('on', x === c)); });
  list.querySelectorAll('#lgeCancel').forEach((b) => b.onclick = (e) => { e.stopPropagation(); const jump=lgExpForm.freeDate; lgExpForm=null; if(jump){lgOpenDate=null;renderLgList();} else lgRefreshPanel(lgOpenDate); });
  list.querySelectorAll('#lgeOk').forEach((b) => b.onclick = (e) => { e.stopPropagation(); lgSaveExpense(); });
  list.querySelectorAll('#lgeAmt').forEach((a) => a.oninput = () => { const n = a.value.replace(/[^0-9]/g, ''); a.value = n ? Number(n).toLocaleString('ko-KR') : ''; });
  list.querySelectorAll('[data-eedit]').forEach((b) => b.onclick = (e) => { e.stopPropagation(); const id = b.dataset.eedit, all = lgData.expenses || [], ex = all.find((x) => String(x.id) === id); if (ex) { lgExpForm = { id: ex.id, date: ex.date, category: ex.category, amount: ex.amount, vendor: ex.vendor || '', method: ex.method || '' }; lgRefreshPanel(ex.date); } });
  list.querySelectorAll('[data-edel]').forEach((b) => b.onclick = async (e) => { e.stopPropagation(); if (!confirm('이 지출을 삭제할까요?')) return; await fetch('/api/ledger/expense/' + b.dataset.edel, { method: 'DELETE' }); await lgReload(); });
  list.querySelectorAll('[data-lb]').forEach((img) => img.onclick = (e) => { e.stopPropagation(); $('lgLbImg').src = img.dataset.lb; $('lgLb').classList.add('on'); });

}

// 숨은 파일 입력을 만들어 카메라/갤러리 열기 → lgScan
function lgTriggerScan(date) {
  let inp = document.getElementById('lgScanIn-' + date);
  if (!inp) { inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.id = 'lgScanIn-' + date; inp.hidden = true; inp.onchange = () => lgScan(inp); document.body.appendChild(inp); }
  inp.click();
}

/* ── 바텀시트 손잡이: 아래로 밀면 내려가고, 그냥 눌러도 내려간다 ──
 *  ★손잡이에서만 잡는다 — 본문에서 잡으면 시트 안 스크롤과 싸운다.
 *  ★닫기는 넘겨받은 close()에 맡긴다(목표 시트는 물을 비우는 뒷정리가 따로 있다). */
function attachSheetGrip(grip, sheet, scrim, close) {
  if (!grip || !sheet || grip._gripOn) return;
  grip._gripOn = true;
  grip.style.touchAction = 'none';
  let pid = null, y0 = 0, t0 = 0, dy = 0, moved = false;
  const H = () => sheet.offsetHeight || 520;
  const clear = () => { sheet.style.transition = ''; sheet.style.transform = ''; if (scrim) { scrim.style.transition = ''; scrim.style.opacity = ''; } };
  const put = (y) => {
    sheet.style.transform = y ? `translateY(${y}px)` : 'translateY(0)';
    if (scrim) scrim.style.opacity = String(Math.max(0, 1 - (y / H()) * 1.5));
  };
  grip.addEventListener('pointerdown', (e) => {
    if (pid !== null) return;
    pid = e.pointerId; y0 = e.clientY; t0 = Date.now(); dy = 0; moved = false;
    sheet.style.transition = 'none'; if (scrim) scrim.style.transition = 'none';
    try { grip.setPointerCapture(pid); } catch {}
  });
  grip.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pid) return;
    dy = Math.max(0, e.clientY - y0);
    if (dy > 3) moved = true;
    if (moved) { e.preventDefault(); put(dy); }
  });
  const end = (e) => {
    if (e.pointerId !== pid) return;
    try { grip.releasePointerCapture(pid); } catch {}
    pid = null;
    const v = dy / Math.max(1, Date.now() - t0);            // px/ms
    // 그냥 누른 것 · 충분히 내린 것 · 짧아도 튕겨 내린 것 — 셋 다 닫는다.
    const go = !moved || dy > 80 || (dy > 24 && v > 0.5);
    if (scrim) scrim.style.transition = 'opacity .26s ease';
    if (go) {
      sheet.style.transition = 'transform .26s cubic-bezier(.4,0,.9,.4)';
      put(H() + 40);
      setTimeout(() => { close(); clear(); }, 260);
    } else {
      sheet.style.transition = 'transform .26s cubic-bezier(.22,1,.36,1)';
      put(0);
      setTimeout(clear, 280);
    }
  };
  grip.addEventListener('pointerup', end);
  grip.addEventListener('pointercancel', end);
}

function initLedgerButtons() {
  // 바텀시트·라이트박스는 body 직속으로 옮겨 position:fixed가 뷰 스크롤/transform에 안 갇히게(오프스크린 방지).
  ['lgGoalSheet', 'lgAnalysisSheet', 'lgLb'].forEach((id) => { const el = $(id); if (el && el.parentElement !== document.body) document.body.appendChild(el); });
  lbBind();
  // 목표 시트(수위·딥오션)
  $('lgGoalBtn').onclick = lgwOpen;
  $('lgwClose').onclick = lgwClose;
  $('lgwSave').onclick = lgwSave;
  $('lgwScrim').onclick = lgwClose;
  $('lgwInput').oninput = () => { if (lgwLocked) return; const v = $('lgwInput').value.replace(/[^\d]/g, ''); $('lgwInput').value = v; lgwWorkGoal = Math.max(0, (Number(v) || 0) * 10000); lgwLiveUpdate(); };
  lgBindAnalysis();
  attachSheetGrip($('lgwSheet').querySelector('.lgw-grip'), $('lgwSheet'), $('lgwScrim'), lgwClose);
  // 라이트박스
  $('lgLb').onclick = () => $('lgLb').classList.remove('on');
  // 정산서
  $('lgDocSeg').querySelectorAll('button').forEach(b => b.onclick = () => {
    if (b.dataset.per !== lgDocPeriod) lgChoosePeriod(b.dataset.per);
  });
  $('lgDocOpts').querySelectorAll('button').forEach(b => b.onclick = () => {
    const k=b.dataset.opt;
    lgIncluded[k]=!lgIncluded[k];
    if (!lgIncluded.rev && !lgIncluded.exp) lgIncluded[k==='rev'?'exp':'rev']=true;
    updateDocDesc();
  });
  $('lgPreview').onclick = () => lgOpenDoc();
  $('lgPdf').onclick = () => lgOpenDoc('pdf');
  $('lgWord').onclick = () => lgOpenDoc('word');
  $('lgMPdf').onclick = () => lgExport(lgDocCtx,'pdf',$('lgMPdf'));
  $('lgMWord').onclick = () => lgExport(lgDocCtx,'word',$('lgMWord'));
  $('lgMPrint').onclick = () => lgPrintDoc(lgDocCtx);
  $('lgMClose').onclick = () => $('lgModal').close();
  $('lgModal').onclose = () => { $('lgMFrame').replaceChildren(); lgDocCtx=null; };
  $('lgZoom').onclick = () => lgScalePreview($('lgZoom').getAttribute('aria-pressed')!=='true');
  $('lgMFrame').onclick = (e) => { if (e.target.closest('.lgdoc-wrap')) $('lgZoom').click(); };
}

// 상세 분석은 회계 본문과 같은 조회 월, 일자별 단가, 수정 중인 팁을 사용한다.
function lgBindAnalysis() {
  const sheet=$('lgAnalysisSheet');
  $('lgAnalysisRow').onclick=async()=>{
    if (!lgData || lbPending!==null || sheet.open) return;
    if (lbPreview!==null) await lbPick(lbYear(lbNow()),lbMonth(lbNow()),true);
    if (lbPreview!==null || curView!=='settle' || sheet.open) return;
    lgRenderAnalysis();
    sheet.showModal();
    sheet.scrollTop=0;
  };
  $('lgAnaClose').onclick=()=>sheet.close();
  sheet.onclose=()=>{
    if (sheet.open) return;
    $('lgAnaGroups').replaceChildren();
    sheet.removeAttribute('data-month');
  };
  const shift=async step=>{
    const target=lbPeriod()+step;
    if (lbPending!==null || target>lbNow() || lbYear(target)<1) return;
    $('lgAnaPrev').disabled=$('lgAnaNext').disabled=$('lgAnaDoc').disabled=true;
    sheet.setAttribute('aria-busy','true');
    try {
      await lbPick(lbYear(target),lbMonth(target));
    } finally {
      sheet.removeAttribute('aria-busy');
      if (sheet.open) lgAnalysisControls();
    }
  };
  $('lgAnaPrev').onclick=()=>shift(-1);
  $('lgAnaNext').onclick=()=>shift(1);
  $('lgAnaDoc').onclick=()=>{
    if (lbPending!==null) return;
    sheet.close();
    lgChoosePeriod('month');
    requestAnimationFrame(()=>scrollToCard('lgDocSeg',68));
  };
}

function lgAnalysisControls() {
  const busy=$('lgAnalysisSheet').hasAttribute('aria-busy');
  $('lgAnaPrev').disabled=busy || lbYear(lbPeriod()-1)<1;
  $('lgAnaNext').disabled=busy || lbPeriod()>=lbNow();
  $('lgAnaDoc').disabled=busy;
}

// 이미 불러온 추이 자료만 사용한다. 내려오지 않은 전월을 0원으로 간주하지 않는다.
function lgAnalysisDiff() {
  const n=lbPeriod(), before=lbHistory.get(n-1), label=lbMonth(n-1)+'월';
  const gap=lgIncome()-lgExpTotal()-before?.net;
  const current=n===lbNow();
  let text=current?'오늘까지 집계했어요':lgMonth+'월 결산';
  if (Number.isFinite(gap) && (before.income || before.expense)) {
    const amount=wonKo(Math.abs(gap));
    text=current ? '오늘까지 · '+label+' 전체 대비 '+(gap?(gap>0?'+':'−')+amount:'동일')
      : label+(gap?'보다 '+amount+(gap>0?' 늘었어요':' 줄었어요'):'과 순이익이 같아요');
  } else if (before && !current) text=label+'은 비교할 기록이 없어요';
  $('lgAnaDiff').textContent=text;
}

function lgAnalysisGroup(title,items,total) {
  const bars=items.map(i=>`<span style="flex-grow:${i.amount};background:${i.color}"></span>`).join('');
  const lines=items.map(i=>{
    const ratio=total ? Number((100*i.amount/total).toFixed(1))+'%' : '—';
    const days=i.days.map(d=>`<div><span>${lgMonth}월 ${lgDayNum(d.date)}일 (${lgDow(d.date)})${d.cut?' · 홀 정산':''}</span><b>${wonKo(d.amount)}</b></div>`).join('');
    return `<details data-group="${i.key}" name="lgBreakdown">
      <summary class="irow"><i style="background:${i.color}"></i><span>${esc(i.label)}</span>
        <small>${i.days.length}${i.unit}</small><em>${ratio}</em><b>${wonKo(i.amount)}</b>
        <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24"><path d="m5 9 7 7 7-7"/></svg>
      </summary><div class="imore" tabindex="0">${days}</div>
    </details>`;
  }).join('');
  return `<section class="iblock"><h2>${title}<b>${wonKo(total)}</b></h2>`+
    (lines?`<div class="iseg" aria-hidden="true">${bars}</div>${lines}`:'<p>기록이 없어요.</p>')+'</section>';
}

function lgRenderAnalysis() {
  const sheet=$('lgAnalysisSheet'), groups=$('lgAnaGroups');
  const same=sheet.dataset.month===String(lbPeriod());
  const opened=same && groups.querySelector('details[open]');
  const scroll=opened && opened.querySelector('.imore').scrollTop;
  const income=lgIncome(), expense=lgExpTotal(), net=income-expense;
  const shifts=['#007968','#52baa5','#457a9b'].map((color,k)=>({
    key:'shift'+(k+1), label:(k+1)+'부', color, unit:'회', days:[], amount:0
  }));
  const tips={key:'tips', label:'팁', color:'#edb950', unit:'건', days:[], amount:0};
  const costs=new Map(), colors=['#c66242','#f2aa74','#567d9f','#9bafc6','#9ac5ba'];
  const record=(item,date,amount,cut=false)=>{
    item.days.push({date,amount,cut});
    item.amount+=amount;
  };
  for (const r of lgData.rows) {
    for (const p of r.parts) {
      const item=shifts[Number(p)-1];
      if (item) record(item,r.date,lgFeeHole(p,r.hole?.[p],null,r.date),r.hole?.[p]==='front');
    }
    if (r.tip>0) record(tips,r.date,Number(r.tip));
  }
  for (const e of lgData.expenses) {
    const label=LG_CATS.includes(e.category)?e.category:'기타';
    if (!costs.has(label)) costs.set(label,{key:'cost'+LG_CATS.indexOf(label),label,unit:'건',days:[],amount:0});
    record(costs.get(label),e.date,Number(e.amount)||0);
  }
  const expenses=[...costs.values()].sort((a,b)=>b.amount-a.amount);
  expenses.forEach((item,i)=>item.color=colors[i%colors.length]);
  const days=Number(lgData.workedDays)||0;
  sheet.dataset.month=String(lbPeriod());
  $('lgAnaTitle').textContent=lgYear+'년 '+lgMonth+'월';
  $('lgAnaNet').textContent=fmtN(net);
  $('lgAnaNet').parentElement.classList.toggle('long',fmtN(net).length>9);
  $('lgAnaDays').textContent=days+'일';
  $('lgAnaRounds').textContent=shifts.reduce((sum,i)=>sum+i.days.length,0)+'회';
  $('lgAnaAverage').textContent=days?wonKo(Math.round(income/days)):'—';
  $('lgAnaDoc').querySelector('span').textContent=lgMonth+'월 정산서 보기';
  lgAnalysisDiff();
  lgAnalysisControls();
  groups.innerHTML=lgAnalysisGroup('부별 수입',[...shifts,tips].filter(i=>i.days.length),income)
    +lgAnalysisGroup('항목별 지출',expenses,expense);
  if (opened) {
    const row=groups.querySelector('[data-group="'+opened.dataset.group+'"]');
    if (row) { row.open=true; row.querySelector('.imore').scrollTop=scroll; }
  }
  if (!same) sheet.scrollTop=0;
}
const lgIncluded = { rev:true, tip:true, exp:true };
let lgAnnual = null, lgYearRequest = null, lgExporting = false;
function lgDocOpts() {
  return { ...lgIncluded, tip:lgIncluded.rev && lgIncluded.tip };
}

// 연간 조회는 연간 탭에서만 시작하고 이전 기간의 응답은 폐기한다.
async function lgChoosePeriod(period) {
  lgYearRequest?.abort();
  lgYearRequest = null;
  lgDocPeriod = period;
  lgAnnual = null;
  if (period === 'month') return updateDocDesc();
  const req = lgYearRequest = new AbortController();
  updateDocDesc();
  try {
    const result = await lbReadYear(lgYear, req.signal);
    if (lgYearRequest !== req) return;
    lgAnnual = result;
  } catch {
    if (lgYearRequest !== req) return;
    lgDocPeriod = 'month';
    alert('연간 자료를 불러오지 못해 월별 정산서로 돌아왔어요. 다시 시도해 주세요.');
  } finally {
    if (lgYearRequest === req) {
      lgYearRequest = null;
      updateDocDesc();
    }
  }
}

function lgReportSource() {
  if (lgDocPeriod === 'month') return lgData;
  if (!lgAnnual) return null;
  // 현재 화면에서 바로 고친 팁·홀 정산은 서버가 저장 중이어도 같은 값으로 표시한다.
  const S = lgAnnual.summary;
  const initial = new Map((lgSig ? JSON.parse(lgSig).rows : []).map(r=>[r.date,r]));
  const rows = S.rows.map(r => {
    const current=lgWorkByDate(r.date), before=initial.get(r.date);
    if (!current || !before) return r;
    const row={ ...r };
    if (current.tip!==before.tip) row.tip=current.tip;
    if (current.revenue!==before.revenue || JSON.stringify(current.hole)!==JSON.stringify(before.hole)) {
      row.revenue=current.revenue;
      row.hole=current.hole;
    }
    return row;
  });
  return {...S, rows};
}
function lgReportPeriod() {
  return lgYear+'년 '+(lgDocPeriod==='year'?'전체':lgMonth+'월');
}
function updateDocDesc() {
  const o=lgDocOpts(), S=lgReportSource();
  for (const b of $('lgDocSeg').querySelectorAll('button')) {
    b.textContent=b.dataset.per==='month'?lgMonth+'월만':lgYear+'년 전체';
    b.setAttribute('aria-pressed',String(b.dataset.per===lgDocPeriod));
  }
  const sums = lgReportSums(S);
  const income=sums.rev+(o.tip?sums.tip:0);
  const amount=o.rev?income-(o.exp?sums.exp:0):sums.exp;
  const kind=o.exp && o.rev?'순이익':o.rev?'수입':'지출';
  $('lgDocTitle').textContent=lgReportPeriod()+' '+kind;
  const value=$('lgDocAmount'), text=fmtN(amount);
  value.classList.toggle('long',text.length>9);
  value.classList.toggle('wide',text.length>11);
  value.textContent=S?text:'불러오는 중…';
  if(S) value.append(Object.assign(document.createElement('em'),{textContent:'원'}));
  for(const b of $('lgDocOpts').querySelectorAll('button')) {
    const k=b.dataset.opt;
    b.disabled=k==='tip'&&!o.rev;
    b.setAttribute('aria-pressed',String(o[k]));
    b.querySelector('small').textContent=!o[k]?'제외':S?wonKo(sums[k]):'—';
  }
  for(const id of ['lgPreview','lgPdf','lgWord']) $(id).disabled=!S||lgExporting;
}
function lgReportSums(S) {
  const sum=(rows,k)=>(rows||[]).reduce((s,r)=>s+(Number(r[k])||0),0);
  return {rev:sum(S?.rows,'revenue'),tip:sum(S?.rows,'tip'),exp:sum(S?.expenses,'amount')};
}

/* ── 수익계산서 문서 ── */
// 문서 본문(head/style 제외) — 미리보기·PDF·Word 공용
function lgReportInner(o, S, opts) {
  const rows = (S.rows || []).slice().sort((a, b) => (a.date < b.date ? -1 : 1));
  const period = opts.period, isYear = opts.isYear, profile = opts.profile || { name: '', workplace: '리버힐CC' };
  const title = o.rev && o.exp ? '수입·지출 정산서' : o.rev ? '수입 정산서' : '지출 정산서';
  // ★날마다 그날 단가로 더한다. 기간이 2026-09-07을 가로지르면 단가가 둘이다 —
  //  한 값으로 곱하면 날수 × 단가 = 금액이 안 맞는 표가 세무 문서로 나간다.
  const byPart = { 1: { days: 0, amt: 0, fee: 0, units: [] },
    2: { days: 0, amt: 0, fee: 0, units: [] },
    3: { days: 0, amt: 0, fee: 0, units: [] } };
  rows.forEach((r) => r.parts.forEach((p) => {
    if (!byPart[p]) return;
    const rate = S.feeTable?.find(f => r.date >= f.from) || lgFeeRow(r.date);
    const u = (r.hole?.[p] === 'front' ? rate.hole : rate.fees)[p] || 0;
    byPart[p].days++; byPart[p].amt += u;
    if (u && byPart[p].units.indexOf(u) < 0) byPart[p].units.push(u);
  }));
  const F = lgFEES(rows.length ? rows[rows.length - 1].date : '');
  for (const p of ['1', '2', '3']) {
    byPart[p].units.sort((a, b) => a - b);
    byPart[p].fee = byPart[p].units.length ? byPart[p].units[byPart[p].units.length - 1] : (F[p] || 0);
  }
  const {rev:workRev, tip:tipTot, exp:expTot} = lgReportSums(S);
  const w = (n) => wonKo(n), tk = (parts) => parts.length >= 3 ? '54(1·2·3부)' : parts.map((p) => p + '부').join('·');

  let revBlock = '';
  if (o.rev) {
    let detTitle, detHead, detBody;
    if (isYear) {
      const bm = {}; rows.forEach((r) => { const mk = r.date.slice(0, 7); (bm[mk] = bm[mk] || { days: 0, rev: 0, tip: 0 }); bm[mk].days++; bm[mk].rev += r.revenue; bm[mk].tip += (r.tip || 0); });
      const keys = Object.keys(bm).sort();
      detTitle = '월별 요약';
      detHead = `<tr><th>월</th><th>근무일</th><th>캐디피</th>${o.tip ? '<th>팁</th>' : ''}</tr>`;
      detBody = keys.length ? keys.map((k) => `<tr><td>${Number(k.slice(5, 7))}월</td><td class="num">${bm[k].days}일</td><td class="num st">${w(bm[k].rev)}</td>${o.tip ? `<td class="num">${bm[k].tip ? w(bm[k].tip) : '-'}</td>` : ''}</tr>`).join('') : `<tr><td colspan="${o.tip ? 4 : 3}" class="mid">확정된 근무가 없습니다.</td></tr>`;
    } else {
      detTitle = '근무일별 내역';
      detHead = `<tr><th>No</th><th>근무일</th><th>근무(부)</th><th>캐디피</th>${o.tip ? '<th>팁</th>' : ''}</tr>`;
      detBody = rows.length ? rows.map((r, i) => `<tr><td>${i + 1}</td><td>${r.date}(${lgDow(r.date)})</td><td>${tk(r.parts)}</td><td class="num st">${w(r.revenue)}</td>${o.tip ? `<td class="num">${r.tip ? w(r.tip) : '-'}</td>` : ''}</tr>`).join('') : `<tr><td colspan="${o.tip ? 5 : 4}" class="mid">확정된 근무가 없습니다.</td></tr>`;
    }
    // ★기간 안에서 단가가 바뀌었으면 둘 다 적는다. 한 값만 적으면
    //  읽는 사람이 '날수 × 단가'를 해 보고 금액이 안 맞는다고 본다.
    const unitTxt = (p) => (byPart[p].units.length > 1
      ? byPart[p].units.map((u) => w(u)).join(' → ') : w(byPart[p].fee));
    const partRows = ['1', '2', '3'].filter((p) => byPart[p].days).map((p) => `<tr><td>${p}부</td><td class="num">${byPart[p].days}일</td><td class="num">${unitTxt(p)}</td><td class="num st">${w(byPart[p].amt)}</td></tr>`).join('') || `<tr><td colspan="4" class="mid">-</td></tr>`;
    const totalRev = o.tip ? workRev + tipTot : workRev;
    revBlock = `<h2>1. 수입</h2><h3>${detTitle}</h3>
      <table class="log"><thead>${detHead}</thead><tbody>${detBody}</tbody></table>
      <h3>부별 요약</h3>
      <table class="log"><thead><tr><th>구분</th><th>근무일</th><th>캐디피(1회)</th><th>금액</th></tr></thead><tbody>${partRows}</tbody>
      <tfoot><tr class="sub"><td colspan="3">근무 수입 소계</td><td class="num st">${w(workRev)}</td></tr>
      ${o.tip ? `<tr class="sub"><td colspan="3">팁 합계</td><td class="num st">${w(tipTot)}</td></tr>` : ''}
      <tr class="tot"><td colspan="3">수입 합계</td><td class="num">${w(totalRev)}</td></tr></tfoot></table>`;
  }
  let expBlock = '';
  if (o.exp) {
    const exps = (S.expenses || []).slice().sort((a, b) => (a.date < b.date ? -1 : 1));
    const byCat = {}; exps.forEach((e) => { const c = e.category || '기타'; byCat[c] = (byCat[c] || 0) + (Number(e.amount) || 0); });
    const catRows = Object.keys(byCat).length ? Object.entries(byCat).map(([c, a]) => `<tr><td>${esc(c)}</td><td class="num st">${w(a)}</td></tr>`).join('') : `<tr><td colspan="2" class="mid">등록된 지출이 없습니다.</td></tr>`;
    const detRows = exps.length ? exps.map((e, i) => `<tr><td>${i + 1}</td><td>${e.date}(${lgDow(e.date)})</td><td>${esc(e.category)}</td><td>${esc(e.vendor || '')}</td><td>${esc(e.method || '')}</td><td class="num st">${w(e.amount)}</td></tr>`).join('') : `<tr><td colspan="6" class="mid">—</td></tr>`;
    // 지출 내역이 있을 때만 '지출 상세(증빙)' 표를 넣는다(없으면 빈 표가 페이지를 넘겨 순이익이 다음 장으로 밀림).
    const detailTable = exps.length ? `<h3>지출 상세(증빙)</h3>
      <table class="log"><thead><tr><th>No</th><th>일자</th><th>항목</th><th>사용처</th><th>결제</th><th>금액</th></tr></thead><tbody>${detRows}</tbody></table>` : '';
    expBlock = `<h2${o.rev ? ' class="pb-before"' : ''}>${o.rev ? '2' : '1'}. 지출(업무 경비)</h2>
      <table class="log half"><thead><tr><th>항목</th><th>금액</th></tr></thead><tbody>${catRows}</tbody><tfoot><tr class="tot"><td>지출 합계</td><td class="num">${w(expTot)}</td></tr></tfoot></table>
      ${detailTable}`;
  }
  let netBlock = '';
  // 순이익 표 — 수입·지출 둘 다 선택 시 항상(지출 페이지에 함께 표시).
  if (o.rev && o.exp) {
    const inc = o.tip ? workRev + tipTot : workRev;
    netBlock = `<table class="net"><tbody><tr><td>수입 합계</td><td class="num">${w(inc)}</td></tr><tr><td>지출 합계</td><td class="num">− ${w(expTot)}</td></tr><tr class="tot"><td>순이익</td><td class="num">${w(inc - expTot)}</td></tr></tbody></table>`;
  }
  return `<h1>${title}</h1><div class="sub">대상 기간: ${period} · 사업소득(캐디) 종합소득세 참고자료</div>
    <table class="meta"><tr><td class="k">성명</td><td>${esc(profile.name || '(설정에서 입력)')}</td><td class="k">사업장</td><td>${esc(profile.workplace || '리버힐CC')}</td></tr>
    <tr><td class="k">확정 근무</td><td>${rows.length}일</td><td class="k">작성 구분</td><td>${title}</td></tr></table>
    ${revBlock}${expBlock}${netBlock}
    <div class="note">※ ${o.rev ? '수입은 확정 근무일 × 부별 캐디피 자동 합산입니다(2026-09-07부터 1·2·3부 각 15만원, 그 전에는 1·2부 14만원·3부 15만원). ' : ''}${o.exp ? '지출의 실제 증빙은 영수증·카드매출전표·현금영수증(지출증빙용)·세금계산서이며, 본 문서는 이를 정리한 소명자료입니다. 세무사 상담을 권장합니다.' : ''}</div>`;
}

const LG_WORD_CSS = `body{font-family:-apple-system,"Malgun Gothic",sans-serif;color:#1a201d;margin:0;padding:24px;background:#fff;font-size:12.5px;}
h1{font-size:21px;margin:0 0 3px;} .sub{color:#666;font-size:12px;margin-bottom:16px;}
h2{font-size:15px;border-top:2px solid #0c8f6a;padding-top:11px;margin:20px 0 8px;} h3{font-size:12.5px;color:#0c8f6a;margin:13px 0 6px;}
table{width:100%;border-collapse:collapse;margin-bottom:8px;}
table.meta td{border:1px solid #ccc;padding:6px 9px;font-size:12px;} table.meta .k{background:#f4f6f5;font-weight:700;width:84px;}
table.log{font-size:12px;} table.log.half{width:64%;}
table.log th,table.log td{border:1px solid #bbb;padding:5px 8px;text-align:left;} table.log th{background:#0c8f6a;color:#fff;font-size:11.5px;}
td.num{text-align:right;} td.st{font-weight:700;} td.mid{text-align:center;color:#999;}
table.log tfoot td{background:#eef2f0;font-weight:700;} table.log tfoot tr.tot td{background:#0c8f6a;color:#fff;font-size:13px;}
table.net{width:64%;} table.net td{border:1px solid #bbb;padding:8px 10px;font-size:13px;} table.net td.num{text-align:right;font-weight:700;} table.net tr.tot td{background:#0c8f6a;color:#fff;font-size:14px;}
.note{font-size:10.5px;color:#777;margin-top:14px;line-height:1.65;}
.pb-before{page-break-before:always;break-before:page;}
.bar{position:sticky;top:0;background:#0c8f6a;padding:10px;text-align:center;margin:-24px -24px 18px;} .bar button{font-size:14px;font-weight:700;padding:9px 18px;border:0;border-radius:8px;background:#fff;color:#0c8f6a;}
@media print{.bar{display:none;}}`;

function lgFullDoc(forWord,ctx) {
  const { o, S, period, isYear, profile } = ctx;
  const title = o.rev && o.exp ? '수입·지출 정산서' : o.rev ? '수입 정산서' : '지출 정산서';
  const mso = forWord ? '<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View></w:WordDocument></xml><![endif]-->' : '';
  const bar = forWord ? '' : '<div class="bar"><button onclick="window.print()">인쇄 / PDF로 저장</button></div>';
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>${title} ${period}</title>${mso}<style>${LG_WORD_CSS}</style></head><body>${bar}${lgReportInner(o, S, { period, isYear, profile })}</body></html>`;
}

const LG_PAPER_WIDTH = 718; // A4, 양쪽 10mm 여백 (96dpi)
function lgOpenDoc(kind) {
  const S=lgReportSource();
  if (!S || lbPreview!==null || lgExporting) return;
  const isYear=lgDocPeriod==='year';
  const ctx={o:lgDocOpts(),S,period:lgReportPeriod(),isYear,profile:lgAnnual?.profile||lgProfile,
    stamp:isYear?String(lgYear):lgYear+'-'+String(lgMonth).padStart(2,'0')};
  // 같은 시점의 데이터를 미리보기·인쇄·저장에 함께 쓴다.
  const snapshot=JSON.parse(JSON.stringify(ctx));
  if(kind) return lgExport(snapshot,kind,$(kind==='pdf'?'lgPdf':'lgWord'));
  lgDocCtx=snapshot;
  $('lgMFrame').innerHTML='<div class="lgdoc-wrap"><div class="lgdoc" id="lgDocEl" style="width:'+LG_PAPER_WIDTH+'px;max-width:none;margin:0;padding:24px;box-sizing:border-box;">'+lgReportInner(snapshot.o,snapshot.S,snapshot)+'</div></div>';
  $('lgModal').showModal();
  lgScalePreview(false);
}
function lgScalePreview(large) {
  if (!$('lgModal')?.open) return;
  const frame=$('lgMFrame'), page=$('lgDocEl'), wrap=page.parentElement;
  const scale=large?1:Math.min(1,Math.max(120,frame.clientWidth-30)/LG_PAPER_WIDTH);
  page.style.transform='scale('+scale+')';
  wrap.style.width=Math.ceil(LG_PAPER_WIDTH*scale)+'px';
  wrap.style.height=Math.ceil(page.offsetHeight*scale)+'px';
  wrap.style.cursor=large?'zoom-out':'zoom-in';
  $('lgZoom').setAttribute('aria-pressed',String(large));
  $('lgZoom').querySelector('span').textContent=large?'폭에 맞추기':'크게 보기';
  $('lgZoom').querySelector('path').setAttribute('d','M7 10h6'+(large?'':'M10 7v6')+'M21 21l-6-6M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0');
  frame.scrollTo(0,0);
}
window.addEventListener('resize', () => {
  if ($('lgModal')?.open) lgScalePreview($('lgZoom').getAttribute('aria-pressed')==='true');
});
async function lgExport(ctx,kind,button) {
  if (!ctx || lgExporting) return;
  const pdf=kind==='pdf', name='정산서_'+ctx.stamp+(pdf?'.pdf':'.doc');
  const label=button.innerHTML;
  lgExporting=true;
  $('lgMPdf').disabled=$('lgMWord').disabled=true;
  updateDocDesc();
  button.textContent='준비 중…';
  try {
    const mime=pdf?'application/pdf':'application/msword';
    const blob=pdf?await lgMakePdf(ctx,name):new Blob(['\uFEFF'+lgFullDoc(true,ctx)],{type:mime});
    if (blob) await lgDeliver(blob,name,mime);
    else lgPrintDoc(ctx);
  } catch {
    alert('파일을 만들지 못했어요. 잠시 후 다시 시도해 주세요.');
  } finally {
    lgExporting=false;
    button.innerHTML=label;
    $('lgMPdf').disabled=$('lgMWord').disabled=false;
    updateDocDesc();
  }
}
function lgPrintDoc(ctx) {
  const html = lgFullDoc(false,ctx);
  const f = document.createElement('iframe');
  f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
  document.body.appendChild(f);
  const doc = f.contentWindow.document; doc.open(); doc.write(html); doc.close();
  setTimeout(() => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { /* noop */ } setTimeout(() => f.remove(), 2000); }, 350);
}

async function lgDeliver(blob, name, mime) {
  try {
    const file = new File([blob], name, { type: mime });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); return; }
  } catch (e) { if (e.name === 'AbortError') return; }
  try {
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 600);
  } catch (e) { alert('이 환경에선 저장이 지원되지 않아요.'); }
}

// 디디와 정산 탭이 같은 양식으로 파일을 만든다. 공유는 별도 버튼에서만 실행한다.
async function lgMakePdf(ctx, name) {
  if (typeof html2pdf === 'undefined') return null;
  // ★캡처 컨테이너 = 0×0 overflow:hidden(fixed·left0·top0)로 감싸 화면엔 전혀 안 보이게 한다.
  //  - 문서가 화면 밖으로 삐져나와 '뒤 배경이 확대돼 보이던' 현상 제거(0×0가 클리핑).
  //  - left:0/top:0 + html2canvas scrollX/scrollY:0 → x 치우침·상단 여백(스크롤 오프셋) 둘 다 방지.
  const { o, S, period, isYear, profile } = ctx;
  const holder = document.createElement('div');
  holder.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;overflow:hidden;z-index:-1;';
  holder.innerHTML = '<div class="lgdoc" style="width:'+LG_PAPER_WIDTH+'px;max-width:none;margin:0;box-shadow:none;padding:24px;box-sizing:border-box;background:#fff;">' + lgReportInner(o, S, { period, isYear, profile }) + '</div>';
  document.body.appendChild(holder);
  const el = holder.querySelector('.lgdoc');
  const opt = {
    margin: 10, filename: name, image: { type: 'jpeg', quality: 0.96 },   // 균일 여백 → 좌우 대칭
    html2canvas: { scale: 2, backgroundColor: '#ffffff', useCORS: true, scrollX: 0, scrollY: 0 },
    jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
    pagebreak: { mode: ['avoid-all', 'css', 'legacy'], before: '.pb-before' },   // 행 잘림 방지 + 지출은 새 페이지로
  };
  let blob = null;
  try { blob = await html2pdf().set(opt).from(el).outputPdf('blob'); } catch (e) { /* 실패 → 아래 폴백 */ }
  holder.remove();   // ★공유(share) 시트가 뜨기 '전에' 반드시 제거 — 뒤에 컨테이너가 비치지 않게
  return blob;
}

/* ── 라운드 점검(반납 점검) — 전·후 사진 갤러리 + 반납 4종 체크 ── */
let ccDate = null;
let ccEditMode = false;
let ccDay = null;                         // 마지막 로드한 하루 기록(photos·returnStatus 포함)
let rcJustTapped = null;                   // 방금 탭해서 켠 반납 항목 key(충전 팝 애니메이션 1회성 대상)
const RC_LEG = { cart: { before: 'intake', after: 'exit' }, club: { before: 'club_pre', after: 'club_post' } };
// ★제목은 이제 칸마다 다르다(12번 카트 · 2부 클럽) — rcSlotTitle 이 짓는다.
// ★사진 칸 이름은 첫 칸이 옛 이름 그대로다(intake·exit·club_pre·club_post).
//  두 번째 칸부터만 '#2'가 붙는다 — 여태 쌓인 기록이 안 깨지게.
let rcSlot = 0;                                       // 지금 열어 둔 칸(카트/클럽 몇 번째)
const rcLeg = (subject, side, slot) => {
  const b = RC_LEG[subject][side];
  return (slot || 0) > 0 ? `${b}#${(slot || 0) + 1}` : b;
};
function rcShots(subject, side, slot) {               // 그 칸 그 구간의 사진 파일명 배열
  const c = (ccDay && ccDay.photos) ? ccDay.photos[rcLeg(subject, side, slot)] : null;
  return Array.isArray(c) ? c : (c ? [c] : []);
}
function rcArr(subject, side) { return rcShots(subject, side, rcSlot); }
// ★사진 이름이 곧 그림일 때도 있다(샘플은 서버가 없어 그림을 통째로 들고 다닌다).
//  진짜 앱에서는 늘 파일 이름이라 이 갈림은 안 탄다.
const rcUrl = (f) => (String(f).slice(0, 5) === 'data:' ? f : `/api/cartcheck/photo/${f}`);
// 반납 확인 효과음(웹오디오 합성 — 외부파일 X, 오프라인 OK). 켤 때=밝은 2음 상승 딩, 끌 때=짧고 낮은 틱.
//  obActx()가 사용자 제스처(탭) 안에서 resume하므로 자동재생 정책에 안 걸린다.
function rcChime(on) {
  const c = obActx(); if (!c) return;
  const t0 = c.currentTime;
  if (on) {
    [660, 990].forEach((f, i) => {
      const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f;
      const s = t0 + i * 0.075;
      g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(0.15, s + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, s + 0.16);
      o.connect(g); g.connect(c.destination); o.start(s); o.stop(s + 0.18);
    });
  } else {
    const o = c.createOscillator(), g = c.createGain(); o.type = 'sine';
    o.frequency.setValueAtTime(420, t0); o.frequency.exponentialRampToValueAtTime(280, t0 + 0.08);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.08, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.11);
    o.connect(g); g.connect(c.destination); o.start(t0); o.stop(t0 + 0.13);
  }
}
/* ── 오늘 탄 카트 · 오늘 받은 클럽 ─────────────────────────────
   ★캐디가 고르는 것은 둘뿐이다 — 충전 중 · 문제 있음.
    '타는 중'은 앱이 안다(부마다 티오프 시각을 이미 쥐고 있다). 놓치기 쉬운 것을
    사람에게 맡기면 안 눌리고, 안 눌리면 경기과가 빈 카트를 못 찾는다.
   ★막는 것은 번호뿐. 사진은 도장을 안 막는다. */
const RC_ORD = ['첫', '두', '세', '네', '다섯', '여섯'];
const RC_ROUND_MIN = 250;                             // 한 라운드가 도는 데 드는 대략 시간(분)
let rcTees = [];                                      // [{part:'1부', teeTime:'06:50', m:410}] — 서버가 일지에서 꺼내 준다
const rcMin = (t) => { const m = String(t || '').match(/^(\d{1,2}):(\d{2})/); return m ? Number(m[1]) * 60 + Number(m[2]) : -1; };
const rcHm = (ts) => { const d = new Date(ts); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
const rcIsToday = () => !rcTodayISO || !ccDate || ccDate === rcTodayISO;

// 이 카트가 지금 무엇을 하고 있나 — 앱이 스스로 적는 줄.
//  ★번호가 없으면 아무 말도 안 적는다. 적을 사실이 아직 없고,
//   '적어 주세요' 같은 말은 빈 칸이 이미 하고 있다.
function rcAutoOf(c, i, n) {
  if (!c.no) return null;
  if (c.outAt) return { k: 'out', lb: '내놓음', de: rcHm(c.outAt) + ' 넘김' };
  if (i < n - 1) return { k: 'out', lb: '내놓음', de: '' };       // 뒤에 다른 칸이 있으면 이미 넘긴 것
  if (ccDay && ccDay.stampedAt) return { k: 'out', lb: '내놓음', de: '근무 마침' };
  if (!rcIsToday()) return { k: 'out', lb: '내놓음', de: '' };    // 지난 날은 다 끝난 날이다
  const now = new Date(); const cur = now.getHours() * 60 + now.getMinutes();
  const run = rcTees.find((t) => cur >= t.m && cur < t.m + RC_ROUND_MIN);
  if (run) return { k: 'run', lb: '타는 중', de: `${run.part} ${run.teeTime} 티오프` };
  const next = rcTees.find((t) => cur < t.m);
  if (next) return { k: 'wait', lb: `${next.part} 예정`, de: `${next.teeTime} 티오프` };
  return { k: 'run', lb: '타는 중', de: '아직 안 넘김' };
}
// 그 클럽이 어느 부의 것인가 — 티오프 표에서 차례대로. 부보다 칸이 많으면 번호로 부른다.
//  ★티오프를 아직 모르는 날(근무 아닌 날·판독 전)도 줄은 카트 줄과 같은 꼴로 선다.
function rcClubOf(i) {
  const t = rcTees[i];
  if (!t) return { nm: i > 0 ? (i + 1) + '번째' : '클럽',
    a: { k: 'wait', lb: '티오프 미정', de: '' }, plain: i === 0 };
  if (!rcIsToday()) return { nm: t.part, a: { k: 'out', lb: '끝남', de: `${t.teeTime} 티오프` } };
  const now = new Date(); const cur = now.getHours() * 60 + now.getMinutes();
  const k = cur < t.m ? 'wait' : (cur < t.m + RC_ROUND_MIN ? 'run' : 'out');
  const lb = k === 'wait' ? '예정' : (k === 'run' ? '라운드 중' : '끝남');
  return { nm: t.part, a: { k, lb, de: `${t.teeTime} 티오프` } };
}

function rcTimeline(kind, i) {
  const { I } = ReturnArt;
  const shot = (side, label) => {
    const files = rcShots(kind, side, i);
    const n = files.length;
    return `<button type="button" class="rt-shot${n ? ' filed' : ''}" data-open="${kind}:${i}" data-side="${side}"
      aria-label="${esc(rcSlotTitle(kind, i))} ${label} ${n ? n + '장 보기' : ccDay.stampedAt ? '사진 없음' : '사진 추가'}"${ccDay.stampedAt && !n ? ' disabled' : ''}>
      <span class="rt-ring">${n ? `<img src="${esc(rcUrl(files[n - 1]))}" alt="" loading="lazy"><i>${I('check',13)}</i>` : I('camera',24)}</span>
      <span>${label}${n ? ` <b>${n}장</b>` : ''}</span></button>`;
  };
  const paired = rcShots(kind,'before',i).length && rcShots(kind,'after',i).length;
  return `<div class="rt-line${paired ? ' paired' : ''}">${shot('before','라운드 전')}<i aria-hidden="true"></i>${shot('after','라운드 후')}</div>`;
}
function rcWireOpen(box) {
  box.querySelectorAll('[data-open]').forEach((el) => {
    el.onclick = () => {
      const [kind, slot] = el.dataset.open.split(':');
      const side = el.dataset.side;
      rcOpenGallery(kind, Number(slot), !!ccDay.stampedAt);
      if (!side) return;
      const count = rcArr(kind, side).length;
      if (count) rcSelectThumb(side, count - 1);
      else if (!rcViewOnly) rcTapAdd(side);
    };
  });
  box.querySelectorAll('[data-remove]').forEach((el) => {
    el.onclick = () => {
      const [kind, slot] = el.dataset.remove.split(':');
      const i = Number(slot);
      const has = rcShots(kind,'before',i).length + rcShots(kind,'after',i).length;
      if (confirm(rcSlotTitle(kind,i) + (has ? ' 칸과 사진을 모두 지울까요?' : ' 칸을 지울까요?')))
        rcChange(kind + '/remove', { i });
    };
  });
}
const rcOwnerName = no => rcOwners[String(parseInt(no, 10))] || '';
function rcOwnerTx(no) {
  const nm = rcOwnerName(no);
  return nm ? `${nm} 님 카트` : '';
}


let rcSaving = false;
// 장비를 연달아 누르면 앞의 저장 응답이 도착한 순서와 무관하게 모든 탭을 반영한다.
let rcCheckQueue = Promise.resolve();
function rcQueueCheck(key) {
  const date = ccDate;
  rcCheckQueue = rcCheckQueue.then(async () => {
    if (ccDate !== date || ccDay.stampedAt) return;
    const check = ccDay.returnStatus.checks.find(c => c.key === key);
    if (!check) return;
    rcJustTapped = check.done ? null : key;
    await rcChange('return', {key, done: !check.done});
  });
}
async function rcChange(path, fields) {
  if (rcSaving || !ccDay || ccDay.stampedAt) return false;
  const date = ccDate;
  rcSaving = true;
  try {
    const r = await postJSON('/api/cartcheck/' + path, { date, ...fields });
    if (!r.ok || !r.day?.returnStatus) throw Error();
    if (date !== ccDate) return false;
    ccDay = r.day; ccSig = ''; rcRenderDash();
    if (path.startsWith('cart/') && rcIsToday()) {
      hwCartNo = ccDay.carts[0]?.no || ''; renderHomeWidgets();
    }
    return true;
  } catch { alert('점검 내용을 저장하지 못했어요. 다시 시도해 주세요.'); return false; }
  finally { rcSaving = false; }
}

function rcEditCart(i, issue) {
  const c = ccDay.carts[i], dlg = $('rtEditor'), input = $('rtValue');
  const date = ccDate;
  $('rtTitle').textContent = issue ? rcSlotTitle('cart',i) + ' 문제 등록' : '카트 번호';
  input.maxLength = issue ? 60 : 4;
  input.inputMode = issue ? 'text' : 'numeric';
  input.value = (issue ? c.note : c.no) || '';
  input.placeholder = issue ? '예) 배터리가 빨리 닳아요' : '번호 입력';
  input.oninput = () => {
    if (!issue) input.value = input.value.replace(/\D/g,'');
    $('rtOwner').textContent = issue ? '경기과에 문제 상태가 표시됩니다.' : rcOwnerTx(input.value);
  };
  input.oninput();
  $('rtClear').hidden = !issue || !c.bad;
  $('rtClear').onclick = async () => {
    if (date === ccDate && await rcChange('cart/set', {i, bad:false, note:''})) dlg.close();
  };
  $('rtForm').onsubmit = async (e) => {
    e.preventDefault();
    const value = input.value.trim();
    if (date === ccDate && await rcChange('cart/set', issue ? {i, bad:true, note:value} : {i, no:value})) dlg.close();
  };
  dlg.showModal(); input.select();
}
function rcInitTimeline() {
  if (typeof ReturnArt === 'undefined') {
    $('rtHeadline').textContent = '점검 화면을 불러오지 못했어요. 새로고침해 주세요.';
    $('rcHome').onclick = () => showView('today');
    return;
  }
  const { I } = ReturnArt;
  document.querySelectorAll('#view-cart [data-rt-icon]').forEach(el => {
    el.innerHTML = I(el.dataset.rtIcon, Number(el.dataset.size) || 19);
  });
  $('rtMascot').innerHTML = ReturnArt.didi;
  $('rcHome').onclick = () => showView('today');
  $('rcDateOpen').onclick = rcOpenFind;
  $('rcAddSlot').onclick = () => $('rtSlots').showModal();
  for (const kind of ['cart','club']) {
    $(kind === 'cart' ? 'rcCartAdd' : 'rcClubAdd').onclick = async () => {
      $('rtSlots').close();
      if (await rcChange(kind + '/add', {})) {
        const last = $(kind === 'cart' ? 'rcCartBox' : 'rcClubBox').lastElementChild;
        last?.scrollIntoView({block:'center'});
        if (kind === 'cart') rcEditCart(ccDay.carts.length - 1, false);
      }
    };
  }
  document.querySelectorAll('.rt-dialog').forEach(dlg => {
    dlg.querySelector('[data-cancel]').onclick = () => dlg.close();
    dlg.onclick = e => { if (e.target === dlg) dlg.close(); };
  });
}
function rcRemoveBtn(kind,i,count) {
  return count > 1 && !ccDay.stampedAt ? `<button type="button" class="rt-remove" data-remove="${kind}:${i}" aria-label="${esc(rcSlotTitle(kind,i))} 칸 삭제">${ReturnArt.I('x',17)}</button>` : '';
}
const rcChargeTime = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
function rcChargeButton(c, i, locked) {
  const on = !!c.chg, start = c.chgAt && new Date(c.chgAt);
  const time = on && start && Number.isFinite(start.getTime()) ? rcChargeTime.format(start) : '';
  const label = on ? '충전 중' : '충전 시작';
  return `<button class="rt-charge" data-charge="${i}" aria-pressed="${on}"${locked}
    aria-label="${esc(rcSlotTitle('cart',i))} ${label}${time ? ', ' + time + '부터' : ''}${on && !locked ? ', 누르면 충전 표시 해제' : ''}">
    <span>${label}${time ? `<small>${time}부터</small>` : ''}</span>
    ${ReturnArt.jack}
  </button>`;
}

// 플러그가 닿고 걸쇠가 잠기는 두 번의 짧은 충격. 파일 다운로드 없이 기기에서 합성한다.
function rcJackSound(ctx, connected, delay) {
  if (!ctx || ctx.state !== 'running') return;
  const rate = ctx.sampleRate;
  const buf = ctx.createBuffer(1, Math.ceil(rate * .15), rate);
  const data = buf.getChannelData(0);
  function knock(start, level, freq, decay) {
    const offset = Math.round(rate * start);
    let noise = 0;
    for (let j = offset; j < data.length; j++) {
      const t = (j - offset) / rate, angle = 2 * Math.PI * freq * t;
      noise = .62 * noise + .38 * (2 * Math.random() - 1);
      const contact = noise * Math.exp(-t / .004);
      const shell = (.42 * Math.sin(angle) + .25 * Math.sin(angle * 2.37) +
        .17 * Math.sin(angle * 5.14)) * Math.exp(-t / decay);
      data[j] += level * Math.min(1, t * 5500) * (contact + shell);
    }
  }
  if (connected) {
    knock(0, .19, 1150, .005);
    knock(.031, .49, 485, .013);
    knock(.037, .20, 1720, .007);
  } else {
    knock(0, .27, 910, .008);
    knock(.026, .10, 620, .006);
  }
  const source = ctx.createBufferSource();
  source.buffer = buf;
  source.connect(ctx.destination);
  source.start(ctx.currentTime + delay);
}

function rcJackFeedback(btn, connected, ctx) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduced) btn.classList.add(connected ? 'rt-connecting' : 'rt-disconnecting');
  if (connected && !reduced) btn.closest('.rt-cart-head').classList.add('rt-joined');
  // 420ms 동작의 62% 지점에서 플러그가 맞물린다.
  try { rcJackSound(ctx, connected, reduced ? 0 : connected ? .23 : .04); } catch { /* 소리를 지원하지 않는 환경 */ }
}

function rcRenderCarts() {
  const box = $('rcCartBox'); if (!box || !ccDay) return;
  const {art,I} = ReturnArt, locked = ccDay.stampedAt ? ' disabled' : '';
  const carts = ccDay.carts || [];
  $('rcCartAdd').disabled = carts.length >= 6;
  box.innerHTML = carts.map((c,i) => {
    const a = rcAutoOf(c,i,carts.length);
    const owner = c.no && rcOwnerName(c.no);
    // 실제 충전 표시가 있으면 추정한 '타는 중' 대신 확인 가능한 티오프 정보만 남긴다.
    const status = c.chg && a?.k === 'run' ? (a.de.includes('티오프') ? a.de : '')
      : [a?.lb, a?.de].filter(Boolean).join(' · ');
    return `<div class="rt-entry">
      <div class="rt-cart-head${c.chg ? ' rt-charging' : ''}">
        <button class="rt-name" data-edit="${i}"${locked} aria-label="${c.no ? esc(c.no)+'번 카트, 소유자 '+esc(owner || '정보 없음') : '카트 번호 입력'}${locked || !c.no ? '' : ', 번호 수정'}">
          ${art('t')}<span class="rt-identity">
            <span>${c.no ? esc(c.no)+'번 카트' : '번호 입력'}${locked ? '' : I('edit',14)}</span>
            ${owner ? `<span class="rt-owner">${ReturnArt.keyring}<b>${esc(owner)} 님</b></span>`
              : c.no ? '<span class="rt-owner unknown">소유자 정보 없음</span>' : ''}
          </span>
        </button>
        ${rcChargeButton(c, i, locked)}
      </div>
      <div class="rt-row rt-cart-meta">
        ${status ? `<span>${I('clock',14)}${esc(status)}</span>` : ''}
        <div class="rt-actions">
          ${!locked || c.bad ? `<button data-problem="${i}" aria-pressed="${!!c.bad}"${locked}>${I('warn',16)}${c.bad ? '문제 있음' : '문제 등록'}</button>` : ''}
          ${rcRemoveBtn('cart',i,carts.length)}
        </div>
      </div>
      ${c.bad && c.note ? `<div class="rt-problem-note">${esc(c.note)}</div>` : ''}
      ${rcTimeline('cart',i)}</div>`;
  }).join('');
  rcWireOpen(box);
  box.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => rcEditCart(+b.dataset.edit,false));
  box.querySelectorAll('[data-problem]').forEach(b => b.onclick = () => rcEditCart(+b.dataset.problem,true));
  box.querySelectorAll('[data-charge]').forEach(b => b.onclick = async () => {
    if (rcSaving || ccDay.stampedAt) return;
    const i = +b.dataset.charge;
    const chg = !carts[i].chg;
    const ctx = obActx(); // 모바일은 탭 이벤트 안에서 오디오를 준비해야 한다.
    const saved = await rcChange('cart/set', {i, chg});
    if (!saved || curView !== 'cart' || document.hidden) return;
    const updated = box.querySelector(`[data-charge="${i}"]`);
    if (updated?.getAttribute('aria-pressed') === String(chg)) rcJackFeedback(updated, chg, ctx);
  });
}
function rcRenderClubs() {
  const box = $('rcClubBox'), n = ccDay.clubN || 1, {art,I} = ReturnArt;
  $('rcClubAdd').disabled = n >= 6;
  $('rcAddSlot').hidden = !!ccDay.stampedAt || (n >= 6 && $('rcCartAdd').disabled);
  box.innerHTML = Array.from({length:n},(_,i) => {
    const o = rcClubOf(i);
    return `<div class="rt-entry">
      <div class="rt-row">
        <button class="rt-name" data-open="club:${i}">${art('g')}${esc(rcSlotTitle('club',i))}${I('next',14)}</button>
        <div class="rt-actions"><button data-open="club:${i}">${I('compare',16)}전후 비교</button>${rcRemoveBtn('club',i,n)}</div>
      </div>
      ${o.a.de ? `<div class="rt-detail">${esc(o.a.de)} · ${esc(o.a.lb)}</div>` : ''}
      ${rcTimeline('club',i)}</div>`;
  }).join('');
  rcWireOpen(box);
}

// 대시보드(카트·클럽 상자 + 반납 4종) 렌더 — 완료 판정은 서버 returnStatus 기준.
function rcRenderDash() {
  const st = (ccDay && ccDay.returnStatus) || { cart: {}, club: {}, checks: [], doneCount: 0, total: 5 };
  rcRenderCarts(); rcRenderClubs();
  const grid = $('rcReturnGrid');
  const checks = st.checks || [], missing = checks.filter(c => !c.done);
  const names = missing.map(c => c.label.split(' ')[0]);
  const left = missing.length;
  const headline = ccDay.stampedAt ? (rcIsToday() ? '오늘' : '이날') + ' 점검을<br>마쳤어요'
    : !left ? '장비 네 가지를<br>모두 확인했어요'
    : left === checks.length ? '사용한 장비를<br>함께 확인해요'
    : left === 1 ? esc(names[0]) + '만<br>남았어요'
    : names.join() === '무전기,유도키' ? '무전기와 유도키가<br>남았어요'
    : `장비 ${left}개를 더<br>확인해 주세요`;
  $('rtHeadline').innerHTML = headline;
  $('rcProgTxt').innerHTML = `<b>${checks.length - left}</b> / ${checks.length}`;
  grid.innerHTML = checks.map(c => {
    const [title,...action] = c.label.split(' ');
    const idx = ['battery','tablet','radio','guidekey'].indexOf(c.key);
    return `<button class="rt-item${c.done ? ' on' : ''}${c.done && rcJustTapped === c.key ? ' just' : ''}" data-rk="${esc(c.key)}"
      aria-pressed="${!!c.done}"${ccDay.stampedAt ? ' disabled' : ''}>
      ${ReturnArt.equipment(idx)}<i>${c.done ? ReturnArt.I('check',13) : ''}</i>
      <span>${esc(title)}</span><small>${esc(action.join(' '))}</small></button>`;
  }).join('');
  rcJustTapped = null;
  grid.querySelectorAll('[data-rk]').forEach(el => {
    el.onclick = () => {
      const done = !el.classList.contains('on');
      rcChime(done);
      rcQueueCheck(el.dataset.rk);
    };
  });
  $('rcLostAdd').disabled = !!ccDay.stampedAt;
  $('rcLostItems').inert = !!ccDay.stampedAt;
  $('rcStampBtn').disabled = false;
  // ★당번·벌당인 날 — 라운드에 카트를 끌고 나가지 않으므로 카트·클럽 사진 점검은 면제(4칸만 완료 판정).
  const duty = !!st.dutyDay;
  ['rcPhotoSect', 'rcCartBox', 'rcClubSect', 'rcClubBox'].forEach((id) => { const el = $(id); if (el) el.hidden = duty; });
  const dn = $('rcDutyNote');
  if (dn) {
    dn.hidden = !duty;
    if (duty) dn.innerHTML = '<b>당번 근무일이에요</b><span>장비 반납만 확인해 주세요. 카트 번호와 사진은 필요 없어요.</span>';
  }
  rcSyncStamp(st);
}

// 미완료 항목 목록(사진 전·후 + 반납 4종) — 미완료 안내에 콕 집어 보여준다.
// 아직 못 적은 것 — ★카트 번호뿐이다. 사진도 장비도 도장을 막지 않는다.
function rcMissingList(st) {
  const n = ((st.nums && st.nums.need) || []);
  const many = ((st.carts || []).length) > 1;
  return n.map((i) => (many ? RC_ORD[i] + ' 번째 ' : '') + '카트 번호');
}
// 도장 날짜 = 한국어 스택("8월 11일" + 아래 작은 "2026").
function rcSetStampDate(iso) {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const dEl = $('rcStampDate'), yEl = $('rcStampYear');
  if (!m) return;
  if (dEl) dEl.textContent = `${Number(m[2])}월 ${Number(m[3])}일`;
  if (yEl) yEl.textContent = m[1];
}

// 완료 도장 오버레이 '쿵' — 밝게+뿌옇게 뒤로 깔고 도장이 슬램. 기존 도장음(obThunk) 재사용.
let rcStampJustShown = false;   // 방금 찍어서 띄운 오버레이인지 — 렌더가 곧바로 지우지 않게
// 도장 오버레이 닫기 — 전체를 덮는 레이어라 반드시 빠져나올 수단이 있어야 한다(닫기·배경탭·ESC).
function rcCloseStamp() { const ov = $('rcStampOverlay'); if (ov) ov.classList.remove('on', 'slam'); }
function rcShowStampAnimated() {
  const ov = $('rcStampOverlay'); if (!ov) return;
  rcSetStampDate(ccDate);
  rcStampJustShown = true;
  ov.classList.add('on');
  ov.classList.remove('slam'); void ov.offsetWidth; ov.classList.add('slam');   // 리플로우로 애니메이션 재기동
  try { obThunk(); } catch { /* noop */ }
}

// '완료 도장 찍기' 버튼·오버레이 상태 동기화 + 핸들러 부착(렌더마다 idempotent).
function rcSyncStamp(st) {
  const btn = $('rcStampBtn'), miss = $('rcMiss'), ov = $('rcStampOverlay'); if (!btn || !ov) return;
  rcSetStampDate(ccDate);
  // ★이미 찍힌 날을 열 때 오버레이를 '자동으로' 띄우지 않는다 — 전체를 덮는 fixed 레이어라
  //  하단 탭·다른 조작이 전부 막혀 갇히던 문제(닫는 수단이 수정하기·다른날짜뿐이었다).
  //  도장은 '찍는 순간의 축하'로만 띄우고, 다시 보고 싶으면 완료 버튼을 눌러 확인한다.
  if (!rcStampJustShown) ov.classList.remove('on', 'slam');
  rcStampJustShown = false;
  // 완료 표식 — 도장을 닫아도 '저장됐다'가 남게. 저장 시각까지 보여줘야 기록으로 믿긴다.
  //  ★도장이 찍힌 날은 화면을 잠근다. 안 그러면 체크 하나만 잘못 눌러도 완료 기록이 조용히 풀린다.
  const at = ccDay && ccDay.stampedAt;
  const view = $('view-cart'); if (view) view.classList.toggle('rc-locked', !!at);
  const db = $('rcDoneBar');
  if (db) {
    db.hidden = !at;
    if (at) {
      const t = new Date(at), hh = String(t.getHours()).padStart(2, '0'), mm = String(t.getMinutes()).padStart(2, '0');
      db.innerHTML = '<span class="ic"><svg viewBox="0 0 24 24"><path d="M20 6L9 17l-5-5"/></svg></span>'
        + `<span class="tx"><b>근무 완료로 저장됐어요</b><span>${esc(rcDateKo(ccDate))} · ${hh}:${mm} 저장 · 잠김</span></span>`
        + '<button class="lockbtn" id="rcUnlock" type="button">수정하기</button>';
      db.onclick = (e) => { if (!e.target.closest('#rcUnlock')) rcShowStampAnimated(); };
      const ub = $('rcUnlock');
      if (ub) ub.onclick = async (e) => {
        e.stopPropagation();
        if (!confirm('수정하려면 근무 완료를 해제해야 해요.\n해제 후 고치고 다시 완료 도장을 찍어주세요.')) return;
        try { const r = await postJSON('/api/cartcheck/stamp', { date: ccDate, stamped: false }); if (r && r.day) ccDay = r.day; } catch { /* noop */ }
        rcCloseStamp(); rcRenderDash();
      };
    }
  }
  if (miss) miss.classList.remove('on');                                         // 못 적은 것 안내는 저장 시도 때만 노출
  // 남긴 사진 셈 — 압박이 아니라 셈이다(0장이면 아예 안 뜬다).
  const tal = $('rcTally');
  if (tal) { const np = st.nPhoto || 0; tal.hidden = !np; tal.innerHTML = np ? `남긴 사진 <b>${np}장</b>` : ''; }
  $('rcStampLbl').textContent = at ? '근무 완료 · 도장 보기' : '완료 도장 찍기';
  btn.onclick = async () => {
    const selected = ccDate;
    await rcCheckQueue;
    if (selected !== ccDate) return;
    if (rcSaving) return;
    if (ccDay.stampedAt) { rcShowStampAnimated(); return; }
    const cur = ccDay.returnStatus;
    if (cur.allDone) {
      const date = ccDate;
      rcSaving = true;
      try {
        const r = await postJSON('/api/cartcheck/stamp', { date, stamped: true });
        if (date !== ccDate) return;
        if (!r.ok || !r.day?.stampedAt) throw Error();
        ccDay = r.day; ccSig = ''; rcRenderDash();
      } catch { alert('저장하지 못했어요. 점검 기록을 확인해 주세요.'); return; }
      finally { rcSaving = false; }
      rcShowStampAnimated();
    } else {
      const l = rcMissingList(cur);
      if (miss) {
        miss.innerHTML = '<svg viewBox="0 0 24 24" stroke-linecap="round"><path d="M12 8v5M12 16.5v.01"></path><circle cx="12" cy="12" r="9"></circle></svg>'
          + `<div><b>${l.map(esc).join(' · ')}</b>를 아직 안 적으셨어요.<br>번호가 있어야 경기과가 이 카트를 다음 캐디에게 줄 수 있습니다.</div>`;
        miss.classList.add('on');
        miss.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }
    }
  };
  const eb = $('rcEditBtn');
  if (eb) eb.onclick = async () => {
    try { const r = await postJSON('/api/cartcheck/stamp', { date: ccDate, stamped: false }); if (r && r.day) ccDay = r.day; } catch { /* noop */ }
    ov.classList.remove('on', 'slam'); rcRenderDash();
  };
  // ★도장 상태에서도 다른 날짜로 이동 — 파인더 시트(z-1300)가 오버레이(z-100) 위로 열린다(도장 후 날짜 못 바꾸던 문제 해결).
  const sf = $('rcStampFind');
  if (sf) sf.onclick = () => rcOpenFind();
  // 닫기 — 버튼·배경 탭 둘 다. 전체를 덮는 레이어라 빠져나올 길이 없으면 앱에 갇힌다.
  const cb = $('rcStampClose');
  if (cb) cb.onclick = () => rcCloseStamp();
  ov.onclick = (e) => { if (e.target === ov) rcCloseStamp(); };
}
// 상단 날짜 선택바 — 유예기간(최근 N일)만 롤링으로 보여주고, 누르면 그날 점검을 연다.
//  (사진이 30일 뒤 자동 삭제되므로 그 이전 날은 열람 대상이 아니라 표시하지 않음)
const RC_WD = ['일', '월', '화', '수', '목', '금', '토'];
async function loadRcStrip() {
  const strip = $('rcDayStrip'); if (!strip) return;
  let recDays = new Map(), todayISO = new Date().toISOString().slice(0, 10), retain = 30;
  try {
    const r = await (await fetch('/api/cartcheck/recent')).json();
    recDays = new Map((r.days || []).map((d) => [d.date, d]));
    if (r.today) todayISO = r.today;
    if (r.retainDays) retain = r.retainDays;
  } catch { /* 네트워크 실패 시 빈 스트립 */ }
  const title = $('rcBarTitle'); if (title) title.textContent = `최근 ${retain}일`;
  const [ty, tm, td] = todayISO.split('-').map(Number);
  const base = new Date(Date.UTC(ty, tm - 1, td));
  let html = '';
  for (let i = retain - 1; i >= 0; i--) {          // 오래된→오늘 순 (오늘이 맨 오른쪽)
    const dt = new Date(base); dt.setUTCDate(dt.getUTCDate() - i);
    const date = dt.toISOString().slice(0, 10);
    const dow = dt.getUTCDay();
    const rec = recDays.get(date);
    const md = `${dt.getUTCMonth() + 1}/${dt.getUTCDate()}`;
    const mark = rec ? (rec.done ? CHECK_SVG : (rec.nPhoto ? CAM_SVG : '·')) : '';
    const cls = [dow === 0 ? 'sun' : (dow === 6 ? 'sat' : ''), date === ccDate ? 'sel' : '', date === todayISO ? 'today' : ''].filter(Boolean).join(' ');
    html += `<button class="rc-day ${cls}" data-date="${date}"><span class="dn">${md}</span><span class="dw">${RC_WD[dow]}</span><span class="dm">${mark}</span></button>`;
  }
  strip.innerHTML = html;
  strip.querySelectorAll('button[data-date]').forEach((b) => { b.onclick = () => DidiWait.track(loadCartCheck(b.dataset.date), '점검 기록을 찾아봐요'); });
  const selEl = strip.querySelector('.rc-day.sel') || strip.querySelector('.rc-day.today');
  if (selEl) selEl.scrollIntoView({ inline: 'center', block: 'nearest' });
}

// ── 지난 반납 기록 · 월간 달력 ──
let rcTodayISO = '';
let rcRecordsCache = [];
let rcKbApply = null;                                 // visualViewport 키보드-가림 방지 리페인트
const rcDowOf = (iso) => { const [y, m, d] = String(iso).split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };
const rcDateKo = (iso) => { const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? `${Number(m[2])}월 ${Number(m[3])}일` : ''; };

// 상단 오늘 헤더 동기화 — 오늘이면 '오늘 · 반납 점검', 과거면 '지난 기록' + '오늘로' 버튼.
function rcSyncFindBar() {
  const dEl = $('rcSelDate'), tag = $('rcSelTag'), back = $('rcBackToday'); if (!dEl) return;
  const wd = RC_WD[rcDowOf(ccDate)] || '';
  const isToday = ccDate === rcTodayISO;
  dEl.textContent = `${isToday ? "오늘 · " : ""}${rcDateKo(ccDate)} (${wd})`;
  if (tag) tag.textContent = isToday ? '오늘 · 반납 점검' : '지난 기록';
  if (back) back.hidden = isToday;
}

// 달력은 회원별 최근 기록 요약만 사용한다. 상세 점검표는 '이날 기록 보기'에서 연다.
let rhSelected = '', rhRequest = 0;
function rhSearchMode(on) {
  $('rcFindSheet').querySelector('.rh-error')?.remove();
  $('rhHeading').hidden = on;
  $('rhSearch').hidden = on;
  $('rhSearch').setAttribute('aria-expanded', String(on));
  $('rcFindInput').parentElement.hidden = !on;
  $('rcFindInput').value = '';
  $('rcFindClear').hidden = true;
}
async function rcOpenFind() {
  const sheet = $('rcFindSheet');
  const request = ++rhRequest;
  rcRecordsCache = [];
  rhSearchMode(false);
  $('rhSearch').disabled = true;
  $('rcFindList').innerHTML = '<div class="rh-empty" role="status">불러오는 중…</div>';
  if (!sheet.open) sheet.showModal();
  $('rhScroll').scrollTop = 0;
  try {
    const res = await fetch('/api/cartcheck/records', { cache: 'no-store' });
    const r = await res.json();
    if (!res.ok || !Array.isArray(r.records)) throw Error('records');
    if (request !== rhRequest || !sheet.open) return;
    if (r.today) rcTodayISO = r.today;
    rcRecordsCache = r.records;
    rhSelected = r.records.find(row => row.date === ccDate)?.date || r.records[0]?.date || '';
    $('rhSearch').disabled = !rhSelected;
    rhRenderMonth();
  } catch {
    if (request !== rhRequest || !sheet.open) return;
    $('rcFindList').innerHTML = '<div class="rh-empty" role="alert">지난 기록을 불러오지 못했어요.<button type="button" id="rhRetry">다시 시도</button></div>';
    $('rhRetry').onclick = rcOpenFind;
  }
}
function rcCloseFind() {
  ++rhRequest;
  $('rcFindSheet').close();
}
function rhBack() {
  if (!$('rhSearch').hidden) return rcCloseFind();
  rhSearchMode(false);
  rhRenderMonth();
  $('rhSearch').focus();
}
function rhCartTitle(r) {
  const numbers = r.cartNos?.length ? r.cartNos : (r.cartNo ? [r.cartNo] : []);
  return numbers.length ? numbers.join('·') + '번 카트' : r.dutyDay ? '당번 점검' : '반납 점검';
}
const rhBadge = r => `<span class="rh-badge${r.stamped ? ' done' : ''}">${r.stamped ? '완료' : '점검 중'}</span>`;
function rhRenderMonth() {
  const list = $('rcFindList');
  if (!rhSelected) {
    list.innerHTML = '<div class="rh-empty">아직 점검 기록이 없어요.</div>';
    return;
  }
  const month = rhSelected.slice(0, 7);
  const [y, m] = month.split('-').map(Number);
  const months = [...new Set(rcRecordsCache.map(r => r.date.slice(0, 7)))];
  const pos = months.indexOf(month);
  const rows = new Map(rcRecordsCache.filter(r => r.date.startsWith(month)).map(r => [r.date, r]));
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const start = rcDowOf(month + '-01');
  const arrow = (step, label) => `<button type="button" data-shift="${step}" aria-label="${label}" ${months[pos + step] ? '' : 'disabled'}>${ReturnArt.I('next',18)}</button>`;
  const cells = Array.from({length: count}, (_, i) => {
    const date = month + '-' + String(i + 1).padStart(2, '0');
    const r = rows.get(date);
    const style = i ? '' : ` style="grid-column-start:${start + 1}"`;
    const label = rcDateKo(date) + ' ' + RC_WD[(start+i)%7] + '요일';
    if (!r) return `<span${style}>${i+1}</span>`;
    return `<button type="button"${style} data-date="${date}" data-weekday="${(start+i)%7}" aria-pressed="${date === rhSelected}" aria-label="${label} ${r.stamped ? '완료' : '점검 중'}">${i+1}<i class="rh-dot${r.stamped ? ' done' : ''}"></i></button>`;
  });
  list.innerHTML = `<section class="rh-month">
    <div class="rh-nav">${arrow(1,'이전 달')}<strong aria-live="polite">${y}년 ${m}월</strong>${arrow(-1,'다음 달')}</div>
    <div class="rh-days">${RC_WD.map((wd,i) => `<b data-weekday="${i}">${wd}</b>`).join('')}${cells.join('')}</div>
    <div class="rh-key"><b>점검 기록 ${rows.size}일</b><i class="rh-dot done"></i>완료<i class="rh-dot"></i>점검 중</div>
  </section><section id="rhSummary" aria-live="polite"></section>`;
  function select(date) {
    $('rcFindSheet').querySelector('.rh-error')?.remove();
    rhSelected = date;
    for (const btn of list.querySelectorAll('[data-date]')) btn.setAttribute('aria-pressed', String(btn.dataset.date === date));
    const r = rows.get(date);
    const shots = r.nPhoto === 0 ? '촬영한 사진 없음' : r.beforeCount == null ? `사진 ${r.nPhoto}장` : `라운드 전 ${r.beforeCount}장 · 후 ${r.afterCount}장`;
    $('rhSummary').innerHTML = `<div class="rh-title"><strong>${rcDateKo(date)} (${RC_WD[rcDowOf(date)]})</strong>${rhBadge(r)}</div>
      <div class="rh-cart"><div aria-hidden="true">${r.dutyDay && !r.cartNos?.length ? ReturnArt.equipment(1) : ReturnArt.art('t')}</div>
        <div><b>${esc(rhCartTitle(r))}</b><span>${shots}</span></div></div>
      <div class="rh-totals"><div>사진<b>${r.nPhoto}장</b></div><div>장비 반납<b>${r.equipmentCount} / ${r.equipmentTotal ?? 4}</b></div><div>분실물<b>${r.lostCount}건</b></div></div>
      <button type="button" id="rhView">이날 기록 보기 ${ReturnArt.I('next',16)}</button>`;
    $('rhView').onclick = () => rhOpenDay(date);
  }
  select(rhSelected);
  list.querySelector('.rh-days').onclick = e => {
    const btn = e.target.closest('button[data-date]');
    if (btn) select(btn.dataset.date);
  };
  list.querySelectorAll('[data-shift]').forEach(b => b.onclick = () => {
    const target = months[pos + Number(b.dataset.shift)];
    if (!target) return;
    rhSelected = rcRecordsCache.find(r => r.date.startsWith(target)).date;
    rhRenderMonth();
  });
}
function rhRenderSearch() {
  $('rcFindSheet').querySelector('.rh-error')?.remove();
  const q = $('rcFindInput').value.replace(/\s/g, '');
  $('rcFindClear').hidden = !$('rcFindInput').value;
  const rows = rcRecordsCache.filter(r => {
    const [y, m, d] = r.date.split('-').map(Number);
    const dates = [r.date, `${m}/${d}`, `${m}.${d}`, `${m}월${d}일`, `${y}년${m}월${d}일`];
    return dates.some(t => t.includes(q)) || rhCartTitle(r).replace(/\s/g,'').includes(q)
      || r.cartNos?.some(n => [n+'번','카트'+n,'카트'+n+'번'].includes(q));
  });
  const list = $('rcFindList');
  $('rhScroll').scrollTop = 0;
  list.innerHTML = rows.map(r => `<button type="button" class="rh-result" data-date="${r.date}"><span><b>${rcDateKo(r.date)} (${RC_WD[rcDowOf(r.date)]})</b><small>${esc(rhCartTitle(r))} · 사진 ${r.nPhoto}장</small></span>${rhBadge(r)}${ReturnArt.I('next',16)}</button>`).join('') || '<div class="rh-empty">검색 결과가 없어요.</div>';
  list.querySelectorAll('[data-date]').forEach(b => b.onclick = () => rhOpenDay(b.dataset.date));
}
async function rhOpenDay(date) {
  const sheet = $('rcFindSheet');
  if (sheet.hasAttribute('aria-busy')) return;
  sheet.setAttribute('aria-busy','true');
  const request = rhRequest;
  const ok = await loadCartCheck(date, { historyRequest: request });
  sheet.removeAttribute('aria-busy');
  if (!sheet.open || request !== rhRequest) return;
  if (!ok) {
    const msg = document.createElement('div');
    msg.className = 'rh-error';
    msg.setAttribute('role','alert');
    msg.textContent = '기록을 열지 못했어요. 다시 시도해 주세요.';
    sheet.querySelector('.rh-error')?.remove();
    $('rhScroll').before(msg);
    return;
  }
  rcStampJustShown = false;
  rcCloseStamp();
  rcCloseFind();
  document.querySelector('main')?.scrollTo(0,0);
}

function ccRenderList(items, checklist, progress) {
  const list = $('ccList'), prog = $('ccProg'), editBtn = $('ccEdit');
  if (ccEditMode) {
    editBtn.textContent = '편집 완료';
    prog.textContent = '항목 편집 중'; prog.classList.remove('done');
    list.innerHTML =
      items.map((it) => `<div class="cc-edit-item"><input value="${esc(it.label)}" data-key="${it.key}" aria-label="항목 이름"><button class="cc-del" data-del="${it.key}" title="삭제">✕</button></div>`).join('') +
      `<div class="cc-add-row"><input id="ccNewItem" placeholder="새 점검 항목 입력" aria-label="새 항목"><button id="ccAddItem" class="wl-btn wl-yes">추가</button></div>` +
      `<div class="cc-edit-foot"><button id="ccResetItems" class="wl-btn wl-no">항목 추천 받기</button><span class="cc-hint">추천 항목을 목록에 더해줘요(기존 항목은 그대로).</span></div>`;
    list.querySelectorAll('.cc-edit-item input').forEach((inp) => {
      inp.onchange = async () => { const v = inp.value.trim(); if (v) await postJSON('/api/cartcheck/items/rename', { key: inp.dataset.key, label: v }); };
    });
    list.querySelectorAll('button[data-del]').forEach((b) => {
      b.onclick = async () => { await postJSON('/api/cartcheck/items/remove', { key: b.dataset.del }); loadCartCheck(ccDate); };
    });
    $('ccAddItem').onclick = async () => { const v = $('ccNewItem').value.trim(); if (!v) return; await postJSON('/api/cartcheck/items/add', { label: v }); loadCartCheck(ccDate); };
    $('ccNewItem').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); $('ccAddItem').click(); } };
    $('ccResetItems').onclick = async () => { await postJSON('/api/cartcheck/items/recommend', {}); loadCartCheck(ccDate); };
  } else {
    editBtn.textContent = '항목 편집';
    list.innerHTML = items.length
      ? items.map((it) => { const on = !!checklist[it.key]; return `<div class="cc-item ${on ? 'on' : ''}" data-key="${it.key}"><span class="box">${on ? CHECK_SVG : ''}</span><span>${esc(it.label)}</span></div>`; }).join('')
      : `<div class="wl-sub">항목이 없어요. ‘항목 편집’에서 추가하세요.</div>`;
    list.querySelectorAll('.cc-item').forEach((el) => {
      el.onclick = async () => { const on = el.classList.contains('on'); await postJSON('/api/cartcheck/check', { date: ccDate, key: el.dataset.key, done: !on }); loadCartCheck(ccDate); };
    });
    prog.textContent = `${progress.checked}/${progress.total}${progress.done ? ' 완료' : ''}`;
    prog.classList.toggle('done', !!progress.done);
  }
}
let ccSig = '';   // 마지막으로 화면에 그린 응답의 지문 — 같으면 다시 안 그린다(재진입이 '새로고침'처럼 보이던 원인).
async function loadCartCheck(date, opts = {}) {
  try {
    const q = date ? `?date=${encodeURIComponent(date)}` : '';
    const r = await (await fetch('/api/cartcheck' + q)).json();
    if (opts.historyRequest != null && (opts.historyRequest !== rhRequest || !$('rcFindSheet').open)) return false;
    if (!r?.day?.returnStatus || !r.date || (opts.historyRequest != null && r.date !== date)) throw Error('cartcheck');
    const sig = JSON.stringify(r);
    ccDate = r.date;
    if (r.today) rcTodayISO = r.today;
    ccDay = r.day || {};
    const work = r.work || {};
    // ★조용한 갱신(재진입): 내용이 그대로면 화면을 손대지 않는다 — 상태값은 위에서 이미 최신으로 맞췄다.
    if (opts.quiet && sig === ccSig) return;
    ccSig = sig;
    rcTees = (r.tees || []).map((t) => ({ ...t, m: rcMin(t.teeTime) })).filter((t) => t.m >= 0).sort((a, b) => a.m - b.m);
    rcRenderDash();
    rcRenderLost(ccDay.lostItems || []);
    if ($('rcGallery').classList.contains('on')) { ['before', 'after'].forEach(rcRenderRail); rcRenderPane('top'); rcRenderPane('bot'); }
    rcSyncFindBar();
    return true;
  } catch {
    if (opts.historyRequest != null) return false;
    const pt = $('rcProgTxt');
    if (pt) pt.textContent = '불러오기 실패';
  }
}

/* ── 전·후 갤러리(사진 올리기·삭제·핀치 확대·좌우 슬라이드) ── */
let rcSubject = 'cart', rcViewOnly = false, rcPendingAdd = null, rcPendingDel = null;
let rcGalPushed = false;                              // 갤러리 열 때 history 항목 1개 push → 기기 뒤로가기로 앱 대신 갤러리만 닫힘
const rcSel = { cart: { before: 0, after: 0 }, club: { before: 0, after: 0 } };
const rcZ = { top: { s: 1, x: 0, y: 0 }, bot: { s: 1, x: 0, y: 0 } };
const rcSideOf = (w) => (w === 'top' ? 'before' : 'after');
const rcPaneEl = (w) => $(w === 'top' ? 'rcPaneTop' : 'rcPaneBot');
const rcTrk = (w) => $(w === 'top' ? 'rcTrkTop' : 'rcTrkBot');
const rcDots = (w) => $(w === 'top' ? 'rcDotsTop' : 'rcDotsBot');
const rcMeta = (w) => $(w === 'top' ? 'rcMetaTop' : 'rcMetaBot');

function rcOpenGallery(subject, slot, vo) {
  rcSubject = subject; rcSlot = Number(slot) || 0; rcViewOnly = !!vo;
  rcSel[subject].before = 0; rcSel[subject].after = 0;              // 칸이 바뀌면 보던 자리도 처음으로
  const g = $('rcGallery'); g.classList.toggle('viewonly', rcViewOnly); g.classList.add('mini');   // 기본=접힘(4)
  $('rcGvTitle').textContent = rcSlotTitle(subject, rcSlot);
  $('rcGvFoot').innerHTML = '<b>두 손가락으로 확대</b> · 좌우로 넘기면 다음/이전 사진';
  ['before', 'after'].forEach(rcRenderRail);
  rcRenderPane('top'); rcRenderPane('bot');
  rcUpdateGalDone();
  g.classList.add('on'); document.body.style.overflow = 'hidden';
  if (!rcGalPushed) { try { history.pushState({ rcgal: 1 }, ''); rcGalPushed = true; } catch { /* noop */ } }
}
// 무엇의 사진인지 제목으로 못 박는다 — 칸이 여럿일 때 '어느 카트'인지가 제일 중요하다.
function rcSlotTitle(subject, slot) {
  if (subject === 'club') { const o = rcClubOf(slot); return o.plain ? o.nm : o.nm + ' 클럽'; }
  const c = ((ccDay && ccDay.carts) || [])[slot];
  return (c && c.no) ? `${c.no}번 카트` : (slot > 0 ? `${RC_ORD[slot]} 번째 카트` : '오늘 카트');
}
// ★사진은 도장을 안 막는다 → 닫기 단추는 언제나 '완료'다(미완료로 가두지 않는다).
function rcUpdateGalDone() {
  const btn = $('rcGvDone'); if (!btn) return;
  btn.disabled = false; btn.textContent = '완료';
}
function rcCloseGalleryUI() {                         // UI만 닫기(히스토리 조작 없음) — popstate에서 호출
  $('rcGallery').classList.remove('on'); $('rcChooser').classList.remove('on'); $('rcConfirm').classList.remove('on');
  document.body.style.overflow = '';
}
function rcCloseGallery() {                           // 사용자가 닫기(‹/완료) → 뒤로가기 소비 → popstate가 UI 닫음
  if (rcGalPushed) { rcGalPushed = false; history.back(); } else rcCloseGalleryUI();
}

function rcRenderRail(side) {
  const arr = rcArr(rcSubject, side);
  const strip = $(side === 'before' ? 'rcStripB' : 'rcStripA');
  $(side === 'before' ? 'rcRnB' : 'rcRnA').textContent = arr.length + '장';
  const slides = arr.length + (rcViewOnly ? 0 : 1);   // ★레일은 사진만이지만 rcSel은 추가 프레임(=arr.length)을 가리킬 수 있음 → 슬라이드 수 기준으로 클램프(안 그러면 추가 프레임에서 rcSel이 마지막 사진으로 몰래 당겨져 '두 칸 이동' 버그)
  if (rcSel[rcSubject][side] >= slides) rcSel[rcSubject][side] = Math.max(0, slides - 1);
  let h = '';
  if (!rcViewOnly) h += `<div class="rc2-add" data-add="${side}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"></path></svg><span>올리기</span></div>`;
  if (!arr.length && rcViewOnly) h += '<div class="noshot">사진 없음</div>';
  arr.forEach((f, i) => { h += `<div class="rc2-th ${i === rcSel[rcSubject][side] ? 'sel' : ''}" data-sel="${side}" data-i="${i}"><img loading="lazy" decoding="async" src="${rcUrl(f)}" alt=""><span class="ix">${i + 1}</span>${rcViewOnly ? '' : `<button class="del" data-del="${side}" data-i="${i}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"></path></svg></button>`}</div>`; });
  strip.innerHTML = h;
  strip.querySelectorAll('[data-add]').forEach((b) => { b.onclick = () => rcTapAdd(b.dataset.add); });
  strip.querySelectorAll('[data-sel]').forEach((t) => { t.onclick = () => rcSelectThumb(t.dataset.sel, +t.dataset.i); });
  strip.querySelectorAll('[data-del]').forEach((b) => { b.onclick = (e) => { e.stopPropagation(); rcAskDel(b.dataset.del, +b.dataset.i); }; });
  rcUpdateGalDone();
}
function rcUpdatePaneMeta(w, sel, nPhoto) {           // 추가 프레임 위면 '사진 추가', 아니면 n/n
  const onAdd = sel >= nPhoto;
  rcPaneEl(w).classList.toggle('onadd', onAdd);
  rcMeta(w).textContent = onAdd ? '사진 추가' : (nPhoto ? `${sel + 1}/${nPhoto}` : '');
}
function rcUpdateNav(w) {                             // 좌우 넘기기 버튼: 슬라이드(사진+추가프레임) 2개 이상일 때, 끝단은 해당 방향 숨김
  const side = rcSideOf(w); const n = rcArr(rcSubject, side).length + (rcViewOnly ? 0 : 1); const sel = rcSel[rcSubject][side]; const pane = rcPaneEl(w);
  const prev = pane.querySelector('.rc2-nav.prev'), next = pane.querySelector('.rc2-nav.next');
  if (prev) prev.disabled = n <= 1 || sel <= 0;
  if (next) next.disabled = n <= 1 || sel >= n - 1;
}
function rcRenderPane(w) {
  const side = rcSideOf(w); const arr = rcArr(rcSubject, side);
  const pane = rcPaneEl(w), trk = rcTrk(w), dots = rcDots(w);
  const addable = !rcViewOnly;                        // 편집모드면 맨 뒤에 '사진 추가' 프레임 1칸
  const slides = arr.length + (addable ? 1 : 0);
  if (rcSel[rcSubject][side] >= slides) rcSel[rcSubject][side] = Math.max(0, slides - 1);
  if (!slides) {                                      // 조회모드 + 사진 0 → 빈 프레임
    pane.classList.add('empty'); pane.classList.remove('onadd');
    trk.innerHTML = ''; dots.innerHTML = ''; rcMeta(w).textContent = '';
    const np = pane.querySelector('.np');
    if (np) { const s = np.querySelector('span'), sm = np.querySelector('small'); if (s) s.textContent = '사진 없음'; if (sm) sm.textContent = ''; np.onclick = null; }
    rcSetLv(w, 1); rcZ[w] = { s: 1, x: 0, y: 0 }; return;
  }
  pane.classList.remove('empty');
  let html = arr.map((f) => `<div class="sl"><div class="zm"><img loading="lazy" decoding="async" src="${rcUrl(f)}" alt=""></div></div>`).join('');
  if (addable) html += `<div class="sl addsl"><button type="button" class="rc2-addbig"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"></path></svg>사진 추가<small>${w === 'top' ? '라운드 전' : '라운드 후'} 사진을 올려요</small></button></div>`;
  trk.innerHTML = html;
  const addbtn = trk.querySelector('.rc2-addbig');
  if (addbtn) {
    addbtn.onclick = () => rcTapAdd(side);              // ★탭 = 추가(프레임 전체 네이티브 button, 모바일 어디든 확실)
    let ax = 0, amv = 0, atrk = false;                  // ★오른쪽으로 밀면 이전 사진 — 캡처 안 하므로 탭 클릭과 공존(큰 이동만 넘기고, 작은 탭은 click이 추가 처리)
    addbtn.onpointerdown = (e) => { ax = e.clientX; amv = 0; atrk = true; };
    addbtn.onpointermove = (e) => { if (atrk) amv = e.clientX - ax; };
    const aend = () => { const go = atrk && amv > 40; atrk = false; if (go) rcGoIndex(w, rcSel[rcSubject][side] - 1); };
    addbtn.onpointerup = aend; addbtn.onpointercancel = aend;
  }
  const sel = rcSel[rcSubject][side];
  let dh = arr.map((f, i) => `<i class="${i === sel ? 'on' : ''}"></i>`).join('');
  if (addable) dh += `<i class="hollow ${sel >= arr.length ? 'on' : ''}"></i>`;
  dots.innerHTML = slides > 1 ? dh : '';
  rcUpdatePaneMeta(w, sel, arr.length); rcUpdateNav(w);
  rcZ[w] = { s: 1, x: 0, y: 0 }; rcSetLv(w, 1); rcPosTrack(w, false); rcApplyZoom(w);
}
function rcSelectThumb(side, i) {
  const w = side === 'before' ? 'top' : 'bot';
  const slides = rcArr(rcSubject, side).length + (rcViewOnly ? 0 : 1);
  if (rcTrk(w).children.length === slides) rcGoIndex(w, i);
  else { rcSel[rcSubject][side] = i; rcRenderPane(w); rcRenderRail(side); }
}
function rcPosTrack(w, anim) { const side = rcSideOf(w); const trk = rcTrk(w); trk.style.transition = anim ? '' : 'none'; trk.style.transform = `translateX(-${rcSel[rcSubject][side] * 100}%)`; if (!anim) requestAnimationFrame(() => { trk.style.transition = ''; }); }
function rcCurZoom(w) { const side = rcSideOf(w); const sl = rcTrk(w).children[rcSel[rcSubject][side]]; return sl ? sl.querySelector('.zm') : null; }
function rcApplyZoom(w) { const z = rcCurZoom(w); if (!z) return; const s = rcZ[w]; z.style.transform = `translate(${s.x}px,${s.y}px) scale(${s.s})`; }
function rcSetLv(w, s) { const lv = rcPaneEl(w).querySelector('.ctl .lv'); if (lv) lv.textContent = Math.round(s * 100) + '%'; }
function rcZoomBtn(w, f) { const s = rcZ[w]; s.s = Math.max(1, Math.min(6, s.s * f)); if (s.s === 1) { s.x = 0; s.y = 0; } rcApplyZoom(w); rcSetLv(w, s.s); }
function rcGoIndex(w, ni) {
  const side = rcSideOf(w); const arr = rcArr(rcSubject, side);
  const slides = arr.length + (rcViewOnly ? 0 : 1);
  ni = Math.max(0, Math.min(slides - 1, ni));
  if (ni === rcSel[rcSubject][side]) { rcPosTrack(w, true); return; }
  rcSel[rcSubject][side] = ni; rcZ[w] = { s: 1, x: 0, y: 0 }; rcSetLv(w, 1);
  rcUpdatePaneMeta(w, ni, arr.length);
  [...rcDots(w).children].forEach((d, i) => d.classList.toggle('on', i === ni));
  rcPosTrack(w, true); rcRenderRail(side); rcApplyZoom(w); rcUpdateNav(w);
}
function rcDelCurrent(w) { const side = rcSideOf(w); if (!rcArr(rcSubject, side).length) return; rcAskDel(side, rcSel[rcSubject][side]); }
function rcTapAdd(side) {
  rcPendingAdd = { subject: rcSubject, side, slot: rcSlot, date: ccDate };
  $('rcChTitle').textContent = `${rcSlotTitle(rcSubject, rcSlot)} · ${side === 'before' ? '라운드 전' : '라운드 후'} 사진 추가`;
  $('rcChooser').classList.add('on');   // 네이티브 클릭이라 유령클릭 없음 → 즉시 사용 가능
}
function rcAskDel(side, i) { rcPendingDel = { side, i }; $('rcDelTitle').textContent = `${side === 'before' ? '라운드 전' : '라운드 후'} ${i + 1}번째 사진`; $('rcConfirm').classList.add('on'); }
async function rcDoUpload(files) {
  if (!rcPendingAdd || !files.length) return;
  const { subject, side, slot, date } = rcPendingAdd; const leg = rcLeg(subject, side, slot);
  const CAP = 10, room = Math.max(0, CAP - rcShots(subject, side, slot).length);
  let pick = files.filter((f) => /^image\//.test(f.type));
  if (pick.length > room) { alert(`사진은 최대 ${CAP}장까지예요. ${room}장만 올릴게요.`); pick = pick.slice(0, room); }
  const add = document.querySelector(`[data-add="${side}"]`); const span = add && add.querySelector('span'); const orig = span ? span.textContent : '';
  try {
    for (let i = 0; i < pick.length; i++) { if (span) span.textContent = `${i + 1}/${pick.length}`; const image = await compressImage(pick[i], 1400, 0.75); const result = await postJSON('/api/cartcheck/photo', { date, leg, image }); if (!result.ok) throw Error(); }
  } catch { alert('사진을 모두 저장하지 못했어요. 저장된 사진을 확인해 주세요.');
  } finally {
    if (span) span.textContent = orig;
    if (date === ccDate) await loadCartCheck(date);
    if (date === ccDate && subject === rcSubject && slot === rcSlot) {
      rcSel[subject][side] = Math.max(0, rcArr(subject, side).length - 1);
      rcRenderRail(side); rcRenderPane(side === 'before' ? 'top' : 'bot');
    }
  }
}
async function rcConfirmDel() {
  $('rcConfirm').classList.remove('on'); if (!rcPendingDel) return;
  const { side, i } = rcPendingDel; const f = rcArr(rcSubject, side)[i]; const leg = rcLeg(rcSubject, side, rcSlot);
  if (f) { await postJSON('/api/cartcheck/photo/remove', { date: ccDate, leg, fname: f }); await loadCartCheck(ccDate); }
  rcRenderRail(side); rcRenderPane(side === 'before' ? 'top' : 'bot'); rcPendingDel = null;
}
let rcBound = false;
function rcInitGallery() {
  if (rcBound) return; rcBound = true;
  $('rcGvBack').onclick = rcCloseGallery;
  $('rcGvTog').onclick = () => $('rcGallery').classList.toggle('mini');
  $('rcGvDone').onclick = () => { if (!$('rcGvDone').disabled) rcCloseGallery(); };   // 완료(2)
  window.addEventListener('popstate', () => { if ($('rcGallery').classList.contains('on')) { rcGalPushed = false; rcCloseGalleryUI(); } });  // 기기 뒤로가기 → 앱 대신 갤러리만 닫힘(1)
  $('rcChCancel').onclick = () => $('rcChooser').classList.remove('on');
  $('rcChooser').onclick = (e) => { if (e.target === $('rcChooser')) $('rcChooser').classList.remove('on'); };   // 팝업 바깥(스크림) 탭 → 닫힘
  $('rcConfirm').onclick = (e) => { if (e.target === $('rcConfirm')) { $('rcConfirm').classList.remove('on'); rcPendingDel = null; } };   // 삭제 확인도 바깥 탭 → 취소
  $('rcPickCam').onclick = () => { $('rcChooser').classList.remove('on'); $('rcCamIn').click(); };
  $('rcPickAlb').onclick = () => { $('rcChooser').classList.remove('on'); $('rcAlbIn').click(); };
  const onPick = async (e) => { const files = Array.from(e.target.files || []); e.target.value = ''; await rcDoUpload(files); };
  $('rcCamIn').onchange = onPick; $('rcAlbIn').onchange = onPick;
  $('rcDelYes').onclick = rcConfirmDel;
  $('rcDelNo').onclick = () => { $('rcConfirm').classList.remove('on'); rcPendingDel = null; };
  document.querySelectorAll('#rcGallery .ctl [data-z]').forEach((b) => { b.onclick = () => rcZoomBtn(b.dataset.z, b.dataset.f === 'in' ? 1.5 : 1 / 1.5); });
  document.querySelectorAll('#rcGallery .ctl [data-del]').forEach((b) => { b.onclick = () => rcDelCurrent(b.dataset.del); });
  document.querySelectorAll('#rcGallery [data-nav]').forEach((b) => { const w = b.dataset.nav, d = +b.dataset.d; b.onclick = () => rcGoIndex(w, rcSel[rcSubject][rcSideOf(w)] + d); });   // 좌우 넘기기 버튼(네이티브 클릭)
  ['top', 'bot'].forEach((w) => {
    const pane = rcPaneEl(w); const pts = new Map(); let startDist = 0, startScale = 1, lx = 0, ly = 0, swipeStartX = 0, swipeStartY = 0, maxMove = 0;
    pane.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.ctl') || e.target.closest('.rc2-nav') || e.target.closest('.addsl') || e.target.closest('.np')) return;   // 컨트롤·넘기기 버튼·추가 프레임 전체·빈프레임은 네이티브 클릭 → 캡처 안 함(추가 프레임 뒤로가기는 '이전' 버튼)
      pane.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 1) { lx = e.clientX; ly = e.clientY; swipeStartX = e.clientX; swipeStartY = e.clientY; maxMove = 0; pane.classList.add('drag'); }
      else if (pts.size === 2) { const p = [...pts.values()]; startDist = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y); startScale = rcZ[w].s; }
    });
    pane.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); const s = rcZ[w];
      if (pts.size >= 2) { const p = [...pts.values()]; const d = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y); if (startDist > 0) s.s = Math.max(1, Math.min(6, startScale * d / startDist)); if (s.s === 1) { s.x = 0; s.y = 0; } rcApplyZoom(w); rcSetLv(w, s.s); return; }
      maxMove = Math.max(maxMove, Math.hypot(e.clientX - swipeStartX, e.clientY - swipeStartY));
      const dx = e.clientX - lx, dy = e.clientY - ly; lx = e.clientX; ly = e.clientY;
      if (s.s > 1) { s.x += dx; s.y += dy; rcApplyZoom(w); }
      else if (!pane.classList.contains('empty')) { const side = rcSideOf(w); const off = e.clientX - swipeStartX; const trk = rcTrk(w); trk.style.transition = 'none'; trk.style.transform = `translateX(calc(-${rcSel[rcSubject][side] * 100}% + ${off}px))`; }
    });
    const up = (e) => {
      if (!pts.has(e.pointerId)) return; const wasSize = pts.size; pts.delete(e.pointerId);
      if (wasSize === 1) {
        pane.classList.remove('drag');
        // 트랙엔 사진만 존재(추가는 독립 버튼). 여기선 사진 간 넘기기만 담당.
        if (rcZ[w].s <= 1 && !pane.classList.contains('empty')) {
          const side = rcSideOf(w); const off = e.clientX - swipeStartX; const th = (pane.clientWidth || 1) * 0.18;
          if (off < -th) rcGoIndex(w, rcSel[rcSubject][side] + 1);                     // 왼쪽 스와이프 → 다음
          else if (off > th) rcGoIndex(w, rcSel[rcSubject][side] - 1);                 // 오른쪽 스와이프 → 이전
          else rcPosTrack(w, true);                                                    // 작은 이동(탭 포함) → 제자리
        }
      }
      if (pts.size === 1) { const p = [...pts.values()][0]; lx = p.x; ly = p.y; swipeStartX = p.x; swipeStartY = p.y; maxMove = 0; }
    };
    pane.addEventListener('pointerup', up); pane.addEventListener('pointercancel', up);
    pane.addEventListener('wheel', (e) => { if (pane.classList.contains('empty')) return; e.preventDefault(); rcZoomBtn(w, e.deltaY < 0 ? 1.15 : 1 / 1.15); }, { passive: false });
  });
  document.addEventListener('keydown', (e) => { if ($('rcGallery').classList.contains('on') && e.key === 'Escape') { if ($('rcConfirm').classList.contains('on')) $('rcConfirm').classList.remove('on'); else if ($('rcChooser').classList.contains('on')) $('rcChooser').classList.remove('on'); else rcCloseGallery(); } });
}
/* ── 카트 주인표 — 번호를 치면 줄에 '누구 님 카트'로 붙는다 ──
   ★큰 히어로(오늘 카트 번호 하나 + 표정)는 걷었다. 카트가 하루에 둘 셋이 되는 순간
    번호 하나를 크게 세우는 것이 거짓이 되고, 고치려면 팝업을 또 열어야 했다.
    번호는 이제 카트 줄에서 바로 친다. */
let rcOwners = {};                                   // 번호→소유자 이름 (서버 seed, data/cart-owners.json)

/* ── 고객 분실물 로그(이름 + 선택 사진) ── */
const RC_XSVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"></path></svg>';
function rcRenderLost(items) {
  const box = $('rcLostItems'); if (!box) return;
  box.innerHTML = (items || []).map((it) => {
    const thumb = it.photo
      ? `<div class="lf-thumb" style="background-image:url(${rcUrl(it.photo)})"></div>`
      : '<div class="lf-thumb ph"><span>사진</span></div>';
    // ★경기과 판에 떴는지를 한 줄로 알린다. 못 갔으면 못 갔다고 적는다 —
    //  '갔다'고 거짓말하면 손님이 찾을 때 경기과엔 없고 캐디만 억울해진다.
    const tick = '<svg viewBox="0 0 24 24" fill="none"><path d="M20 6L9 17l-5-5"></path></svg>';
    const bang = '<svg viewBox="0 0 24 24" fill="none"><path d="M12 8v5M12 16.5v.01"></path><circle cx="12" cy="12" r="9"></circle></svg>';
    const sent = it.sentAt
      ? `<div class="sent">${tick}${esc(rcHm(it.sentAt))} · 경기과에 뜸</div>`
      : `<div class="sent wait">${bang}경기과에 아직 못 알림</div>`;
    return `<div class="lf-item">${thumb}<div><div class="nm">${esc(it.name || '')}</div>${sent}</div><button class="lf-del" data-id="${esc(it.id)}" type="button" aria-label="삭제">${RC_XSVG}</button></div>`;
  }).join('');
  box.querySelectorAll('.lf-del').forEach((b) => {
    b.onclick = async () => {
      const r = await postJSON('/api/cartcheck/lost/remove', { date: ccDate, id: b.dataset.id });
      // 경기과가 이미 받아 뒀으면 앱에서 지워도 거기 장부는 남는다 — 그 사실을 숨기지 않는다.
      if (r && r.held) alert('경기과가 이미 받아 두었어요.\n앱에서는 지웠지만 경기과 장부에는 남아 있습니다 — 경기과에 말씀해 주세요.');
      loadCartCheck(ccDate);
    };
  });
}
let rcAddPhoto = null;
function rcResetAdd() { rcAddPhoto = null; $('rcAddName').value = ''; $('rcAddFile').value = ''; $('rcAddCamIn').value = ''; const im = $('rcAddImg'); im.hidden = true; im.src = ''; $('rcAddEmpty').hidden = false; rcCheckAdd(); }
function rcCheckAdd() { $('rcAddConfirm').disabled = !$('rcAddName').value.trim(); }
function rcOpenAdd() { rcResetAdd(); $('rcAddWrap').classList.add('on'); setTimeout(() => { $('rcAddName').focus({ preventScroll: true }); if (rcKbApply) rcKbApply(); }, 320); }
function rcCloseAdd() { $('rcAddChooser').classList.remove('on'); $('rcAddWrap').classList.remove('on'); if (rcKbApply) rcKbApply(); }
async function rcConfirmAdd() {
  const name = $('rcAddName').value.trim(); if (!name) return;
  const btn = $('rcAddConfirm'); btn.disabled = true; btn.textContent = '저장 중…';
  try { await postJSON('/api/cartcheck/lost/add', { date: ccDate, name, image: rcAddPhoto || null }); } finally { btn.textContent = '추가'; }
  rcCloseAdd(); loadCartCheck(ccDate);
}
async function rcAddOnPick(e) {                       // 카메라·파일 공용 핸들러
  const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return;
  try { rcAddPhoto = await compressImage(f, 1400, 0.75); const im = $('rcAddImg'); im.src = rcAddPhoto; im.hidden = false; $('rcAddEmpty').hidden = true; } catch { /* noop */ }
}
function rcCloseAddChooser() { $('rcAddChooser').classList.remove('on'); }
function rcInitLost() {
  $('rcLostAdd').onclick = rcOpenAdd;
  $('rcAddCancel').onclick = rcCloseAdd;
  $('rcAddConfirm').onclick = rcConfirmAdd;
  $('rcAddName').oninput = rcCheckAdd;
  $('rcAddWrap').onclick = (e) => { if (e.target === $('rcAddWrap')) rcCloseAdd(); };
  // 사진 영역 탭 → 카메라/파일 선택 시트
  $('rcAddPhotoBox').onclick = () => $('rcAddChooser').classList.add('on');
  $('rcAddPhotoBox').onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('rcAddChooser').classList.add('on'); } };
  $('rcAddChCancel').onclick = rcCloseAddChooser;
  $('rcAddChooser').onclick = (e) => { if (e.target === $('rcAddChooser')) rcCloseAddChooser(); };
  $('rcAddPickCam').onclick = () => { rcCloseAddChooser(); $('rcAddCamIn').click(); };
  $('rcAddPickFile').onclick = () => { rcCloseAddChooser(); $('rcAddFile').click(); };
  $('rcAddCamIn').onchange = rcAddOnPick;
  $('rcAddFile').onchange = rcAddOnPick;
}

/* 모바일 키보드 회피 — 유일한 역할은 --kbh(키보드 높이) CSS 변수를 실시간 갱신하는 것.
   실제 위치 보정은 전부 CSS가 --kbh만 보고 처리(스크림 전체화면 유지 + 카드만 키보드 위로).
   overlay-mode(레이아웃 뷰포트 불변)든 resize-mode(레이아웃 축소)든 같은 CSS로 수렴. */
function rcInitKbAvoid() {
  const root = document.documentElement;
  const vv = window.visualViewport;
  const upd = () => {
    const kb = vv ? Math.max(0, window.innerHeight - vv.height - vv.offsetTop) : 0;
    root.style.setProperty('--kbh', kb + 'px');
  };
  if (vv) { vv.addEventListener('resize', upd); vv.addEventListener('scroll', upd); }
  window.addEventListener('resize', upd);
  rcKbApply = upd;
  upd();
}

function initCartButtons() {
  rcInitTimeline();
  $('rcBackToday').onclick = () => DidiWait.track(loadCartCheck(), '오늘 점검표를 준비해요'); // 오늘로
  $('rcFindOpen').onclick = rcOpenFind;
  $('rcFindClose').onclick = rhBack;
  $('rcFindSheet').oncancel = e => {
    if ($('rhSearch').hidden) { e.preventDefault(); rhBack(); }
  };
  $('rcFindSheet').onclose = () => {
    if ($('rcFindSheet').open) return;
    rcRecordsCache = [];
    $('rcFindList').replaceChildren();
    $('rcFindSheet').querySelector('.rh-error')?.remove();
    $('rcFindInput').value = '';
  };
  $('rhSearch').onclick = () => {
    rhSearchMode(true);
    rhRenderSearch();
    $('rcFindInput').focus();
  };
  $('rcFindInput').oninput = rhRenderSearch;
  $('rcFindClear').onclick = () => { $('rcFindInput').value = ''; rhRenderSearch(); $('rcFindInput').focus(); };
  // 카트 주인표(번호→이름) — 줄마다 '누구 님 카트'로 붙는다
  fetch('/api/cart-owners').then((x) => x.json()).then((x) => { rcOwners = (x && x.owners) || {}; rcRenderCarts(); }).catch(() => { /* noop */ });
  rcInitLost();       // 고객 분실물 로그(추가 시트)
  rcInitGallery();
  rcInitKbAvoid();    // 키보드 가림 방지(visualViewport)
}

/* ── 사진 확대 보기(라이트박스) — 카트 점검 사진 탭 시 전체화면, 좌우로 넘김 ── */
let ccLb = { srcs: [], i: 0 };
function openCcLightbox(srcs, i) {
  if (!srcs || !srcs.length) return;
  ccLb = { srcs, i: Math.max(0, i) };
  ccLbShow();
  const lb = $('ccLightbox'); if (lb) { lb.hidden = false; document.body.style.overflow = 'hidden'; }
}
function ccLbShow() {
  const img = $('ccLbImg'); if (img) img.src = ccLb.srcs[ccLb.i] || '';
  const cnt = $('ccLbCount'); if (cnt) cnt.textContent = `${ccLb.i + 1} / ${ccLb.srcs.length}`;
  const multi = ccLb.srcs.length > 1;
  document.querySelectorAll('#ccLightbox .cc-lb-nav').forEach((b) => { b.style.display = multi ? '' : 'none'; });
}
function ccLbMove(d) { if (!ccLb.srcs.length) return; ccLb.i = (ccLb.i + d + ccLb.srcs.length) % ccLb.srcs.length; ccLbShow(); }
function closeCcLightbox() { const lb = $('ccLightbox'); if (lb) lb.hidden = true; const img = $('ccLbImg'); if (img) img.src = ''; document.body.style.overflow = ''; }
function initCcLightbox() {
  const lb = $('ccLightbox'); if (!lb || lb.dataset.bound) return;
  lb.dataset.bound = '1';
  $('ccLbClose').onclick = closeCcLightbox;
  $('ccLbPrev').onclick = (e) => { e.stopPropagation(); ccLbMove(-1); };
  $('ccLbNext').onclick = (e) => { e.stopPropagation(); ccLbMove(1); };
  lb.onclick = (e) => { if (e.target === lb) closeCcLightbox(); }; // 배경(사진 바깥) 탭 → 닫기
  document.addEventListener('keydown', (e) => {
    if (!lb || lb.hidden) return;
    if (e.key === 'Escape') closeCcLightbox();
    else if (e.key === 'ArrowLeft') ccLbMove(-1);
    else if (e.key === 'ArrowRight') ccLbMove(1);
  });
  // 모바일 스와이프로 넘기기
  let tx = 0;
  lb.addEventListener('touchstart', (e) => { tx = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', (e) => { const dx = e.changedTouches[0].clientX - tx; if (Math.abs(dx) > 40) ccLbMove(dx < 0 ? 1 : -1); });
}

/* ── 계정 · 가입(온보딩) ── */
let meState = null;
async function loadMe() {
  try { meState = await (await fetch('/api/me')).json(); } catch { meState = null; }
  // 회원제 모드에서 비로그인이면 로그인 게이트, 로그인했으면 앱 사용.
  if (meState && !meState.authed) { showLogin(); renderAccount(); return; }
  // ★테스터 세션은 일시적 — 앱/창을 닫으면(=sessionStorage 갱신마커 소멸) 자동 로그아웃 → 로그인부터 다시.
  //  같은 세션 안 새로고침(F5)엔 마커가 남아 유지된다. 실제 회원/관리자에겐 해당 없음(role==='tester'만).
  if (meState.authed && meState.user && meState.user.role === 'tester' && !isFreshLogin()) {
    try { await postJSON('/api/logout', {}); } catch { /* 무해 */ }
    try { testerAsMember = null; localStorage.removeItem('testerAsMember'); } catch { /* 무해 */ }
    meState = { ...meState, authed: false };
    hidePending(); renderAccount(); showLogin();
    return;
  }
  hideLogin();
  // ★차단(disabled): '승인 대기'가 아니라 별도 '차단됨' 화면 + 사유 + 관리자 문의 안내.
  if (meState && meState.status === 'disabled') { hidePending(); renderAccount(); showBlocked(meState.blockReason); return; }
  // ★가입 승인 대기(pending): 이름부터 입력(온보딩) → 이후엔 '승인 대기' 화면. 앱 데이터는 게이트에서 잠김.
  if (meState && meState.pending) {
    renderAccount();
    if (meState.needsOnboarding) { hidePending(); await enterOnboarding(); }
    else showPending();
    return;
  }
  hidePending();
  renderAccount();
  if (lastToday) renderToday(lastToday); // 내 이름(profile)이 늦게 로드돼도 보드를 다시 그려 순번 리스트가 뜨게(레이스 방지)
  if (lastToday && document.body.classList.contains('on-board')) renderFullBoard();
  renderNotifyNudge();               // 알림 미설정이면 유도 카드 노출
  sendTelemetry();                   // 기기·알림 상태 기록
  sendScreenCheck();                 // 화면을 꽉 채우는지(아이폰 아래 빈 띠 감시)
  if (meState && meState.authed && meState.needsOnboarding) await enterOnboarding();
  else if (meState && meState.authed) { maybeAutoAskNotifications(); checkNotice(); }  // 온보딩 끝난 회원 → 알림 요청 + 미열람 공지 팩스
}
// '방금 로그인함' 판별 — 콜백의 ?new 마커(부팅 때 캡처) 또는 이번 세션 플래그.
//  새로고침엔 세션 플래그가 남아 폼 유지, 앱을 완전히 닫으면 sessionStorage가 비워져 자동 로그아웃된다.
let _freshLogin = false;
function isFreshLogin() {
  try { return _freshLogin || sessionStorage.getItem('rhFresh') === '1'; }
  catch { return true; }   // 저장소가 막혀 있으면 안전하게 폼을 보여줌(로그아웃 루프 방지)
}
// 미완료 가입(이름 미제출) 진입 — 방금 로그인이면 신청서, 아니면(닫았다 다시 엶) 자동 로그아웃→로그인 화면.
async function enterOnboarding() {
  if (!isFreshLogin()) {
    try { await postJSON('/api/logout', {}); } catch { /* 무해 */ }
    location.reload();     // 쿠키 지워진 뒤 재부팅 → /api/me 비로그인 → 로그인 화면
    return;
  }
  try { sessionStorage.setItem('rhFresh', '1'); } catch { /* 무해 */ }
  openOnboarding();
}
let _pendTimer = null;
function showPending() {
  hideSplash();
  $('pendName').textContent = (meState.profile && meState.profile.boardName) || '회원';
  $('pendingOv').hidden = false;
  // ★승인되면 자동 전환 — 대기 중 주기적으로 /api/me 재확인(승인 알림을 안 눌러도 넘어가게).
  if (!_pendTimer) _pendTimer = setInterval(async () => {
    try {
      const me = await (await fetch('/api/me')).json();
      if (me && me.authed && !me.pending && me.status === 'active') { clearInterval(_pendTimer); _pendTimer = null; location.reload(); }
    } catch (_) { /* 무해 — 다음 폴링 재시도 */ }
  }, 8000);
}
function hidePending() { $('pendingOv').hidden = true; if (_pendTimer) { clearInterval(_pendTimer); _pendTimer = null; } }
// 차단됨 화면 — 사유(명부없음/기타) + 관리자 문의 안내.
function showBlocked(reason) {
  hideSplash();
  const txt = reason === 'roster'
    ? '캐디 명부에 없는 이름으로 확인되었습니다.'
    : '관리자에 의해 이용이 제한되었습니다.';
  $('blockedReason').textContent = '사유 · ' + txt;
  $('blockedOv').hidden = false;
}
// ── 회원 관리 → 관리자 모니터(:3100 · 승인 탭)로 이관됨. ──
//  실시간 승인신청·명부대조·승인 즉시 알림 발송은 모두 모니터에서 처리한다(앱에서는 제거).
// 계정 오버레이(#ov) 닫기 제어 — 계정 화면은 닫기 가능, 가입(온보딩) 화면은 닫기 금지.
let ovDismissable = false;
function ovIsOpen() { return !$('ov').hidden; }
// 오버레이를 열 때 히스토리에 한 칸 쌓아, 폰 뒤로가기가 '앱 종료'가 아니라 '팝업 닫기'가 되게 한다.
function pushOvHistory() { if (!(history.state && history.state.ov)) history.pushState({ ov: 1 }, ''); }
function closeOv() {
  $('ov').hidden = true;
  ovDismissable = false;
  if (history.state && history.state.ov) history.back(); // 쌓아둔 히스토리 정리
  // ★진입 직후 자동으로 열린 '회원 선택' 팝업이 닫히면(닫기·선택 무관) 코치마크로 '언제든 여기서 변경' 안내.
  if (_testerPickerAuto) { _testerPickerAuto = false; setTimeout(maybeShowTesterGuide, 340); }
}
// 폰 뒤로가기: 오버레이가 열려 있으면 앱을 나가지 않고 팝업만 닫는다.
window.addEventListener('popstate', () => {
  if (ovIsOpen() && ovDismissable) { $('ov').hidden = true; ovDismissable = false; }
});
function showLogin() {
  DidiWait.cancel();
  hideSplash();
  // ★비공개 링크(?tester=<토큰>)로 들어온 테스터만 무인증 '체험' 버튼을 본다. 값 검증은 서버가 함.
  const tp = new URLSearchParams(location.search).get('tester');
  const tb = $('testerDemoBtn');
  const gb = $('googleLoginBtn');
  const terms = document.querySelector('#loginOv .dl-terms');
  if (tp && tb) {
    // 테스터 링크 — 구글 로그인은 감추고 '체험' 버튼만 단독(메인)으로 남긴다.
    gb.style.display = 'none';
    $('loginErr').textContent = '';
    if (terms) terms.style.display = 'none';
    tb.hidden = false; tb.disabled = false; tb.classList.add('solo');
    tb.onclick = () => startTesterDemo(tp);
  } else {
    gb.style.display = meState.googleEnabled ? 'flex' : 'none';
    $('loginErr').textContent = !meState.googleEnabled ? '구글 로그인 준비 중입니다. 잠시만요.' : '';
    if (terms) terms.style.display = '';
    if (tb) { tb.hidden = true; tb.classList.remove('solo'); }
  }
  $('loginOv').hidden = false;
}
// 테스터 체험 시작 — OAuth 없이 세션을 받고, 실제 가입과 동일한 온보딩(이름·소요시간 입력 → 앱)으로 진입.
//  ★세션마다 별도 격리 계정이라 두 사람 이상이 동시에 써도 안 겹친다. 이름은 하드코딩하지 않고 테스터가 직접 입력.
async function startTesterDemo(token) {
  const btn = $('testerDemoBtn'); if (btn) btn.disabled = true;
  let r;
  try { r = await postJSON('/api/tester/enter?t=' + encodeURIComponent(token), {}); }
  catch (e) { if (btn) btn.disabled = false; $('loginErr').textContent = '체험 시작에 실패했어요. 잠시 후 다시.'; return; }
  if (!r || !r.ok) { if (btn) btn.disabled = false; $('loginErr').textContent = (r && r.error) || '유효하지 않은 체험 링크예요.'; return; }
  try { sessionStorage.setItem('rhFresh', '1'); } catch { /* 무해 */ }
  try { testerAsMember = null; localStorage.removeItem('testerAsMember'); } catch { /* 무해 */ }
  // 새 체험 진입마다 자동팝업·코치마크 1회 안내를 다시 켠다(같은 탭에서 재진입해도 안내가 뜨도록).
  try { sessionStorage.removeItem('testerAutoPicked'); sessionStorage.removeItem('testerGuideShown'); } catch { /* 무해 */ }
  _testerPickerAuto = false;
  try { meState = await (await fetch('/api/me')).json(); } catch { /* 무해 */ }  // 세션 반영(meState=tester)
  hideLogin();
  openOnboarding();   // 실제 가입과 동일: 이름·소요시간 입력 → 제출 → 앱
}
// 구글 버튼은 <a href="/api/auth/google"> 그대로 → 일반 리다이렉트 로그인(자연스러운 흐름). 팝업·핸드오프 없음.
function hideLogin() { $('loginOv').hidden = true; }
// 빠른 로그아웃 — 전체 리로드(스플래시·재부팅)로 몇 초씩 걸리던 것을, 세션만 지우고 즉시 로그인 화면으로 전환.
async function doLogout() {
  const btn = $('obLogout'); if (btn) btn.disabled = true;
  try { await postJSON('/api/logout', {}); } catch { /* 무해 */ }
  finishLogout();
  if (btn) btn.disabled = false;
}
function finishLogout() {
  DidiWait.cancel();
  window.dispatchEvent(new Event('home:reset'));
  hwCartNo = hwPay = gaCard = null;
  try { testerAsMember = null; localStorage.removeItem('testerAsMember'); } catch { /* 무해 */ }
  lastToday = null;
  ['ov', 'pendingOv', 'blockedOv', 'obOv'].forEach((id) => { const e = $(id); if (e) { e.hidden = true; e.style.opacity = ''; } });
  if (typeof _pendTimer !== 'undefined' && _pendTimer) { clearInterval(_pendTimer); _pendTimer = null; }
  if (meState) meState.authed = false;
  renderAccount();               // 계정 버튼 숨김
  showLogin();                   // 즉시 로그인 화면(테스터 링크면 체험 버튼 유지)
}
function renderAccount() {
  const btn = $('acctBtn');
  if (!meState || !meState.authed) { btn.hidden = true; return; }
  btn.hidden = false;
  $('acctName').textContent = (meState.profile && meState.profile.boardName) || '회원';
}
// ── 캐디 구분 토글(하우스/3부) 공용 헬퍼 ──
function bindToggle(id) {
  const c = $(id); if (!c) return;
  c.querySelectorAll('button[data-t]').forEach((b) => {
    b.onclick = () => { c.querySelectorAll('button[data-t]').forEach((x) => x.classList.remove('on')); b.classList.add('on'); };
  });
}
function setToggle(id, val) { const c = $(id); if (c) c.querySelectorAll('button[data-t]').forEach((b) => b.classList.toggle('on', b.dataset.t === val)); }
function toggleVal(id) { const on = $(id) && $(id).querySelector('button.on'); return on ? on.dataset.t : 'part3'; }
const caddieTypeOf = (p) => p.caddieType || (String(p.part) === '3' ? 'part3' : 'house');

function fillProfileForm() {
  const p = (meState && meState.profile) || {};
  $('obName').value = p.boardName || '';
  setToggle('acType', caddieTypeOf(p));
  $('obCommute').value = p.commuteMin != null && p.commuteMin !== 0 ? p.commuteMin : '';
  $('obKm').value = p.homeKm != null && p.homeKm !== 0 ? p.homeKm : '';
  $('obCar').value = p.carNo || '';
}
// 공지 팩스와 홈에서 공유하는 효과음
const obSleep = (ms) => new Promise((r) => setTimeout(r, ms));
// ── 오디오(웹오디오 합성) ──
let obAc;
function obActx() {
  if (!obAc) { try { obAc = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (obAc.state === 'suspended') obAc.resume();
  return obAc;
}
function obTick(c, at) {
  const d = 0.02, buf = c.createBuffer(1, Math.max(1, c.sampleRate * d), c.sampleRate), ch = buf.getChannelData(0);
  for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / ch.length);
  const s = c.createBufferSource(); s.buffer = buf; const g = c.createGain(); g.gain.value = 0.05; s.connect(g); g.connect(c.destination); s.start(at);
}
function obSound(dur) {                                      // 프린터 인쇄음
  const c = obActx(); if (!c) return;
  const t0 = c.currentTime, d = (dur || 1600) / 1000;
  const osc = c.createOscillator(), g = c.createGain();
  osc.type = 'square'; osc.frequency.value = 112; osc.connect(g); g.connect(c.destination);
  osc.start(t0); osc.stop(t0 + d + 0.05);
  const step = 0.072;
  for (let x = 0; x < d; x += step) { g.gain.setValueAtTime(0.05, t0 + x); g.gain.setValueAtTime(0.0, t0 + x + step * 0.5); obTick(c, t0 + x); }
  g.gain.setValueAtTime(0.0, t0 + d);
}
function obThunk() {                                         // 도장 '쿵'
  const c = obActx(); if (!c) return;
  const t0 = c.currentTime;
  const o = c.createOscillator(), g = c.createGain(); o.type = 'sine';
  o.frequency.setValueAtTime(190, t0); o.frequency.exponentialRampToValueAtTime(58, t0 + .12);
  g.gain.setValueAtTime(.2, t0); g.gain.exponentialRampToValueAtTime(.001, t0 + .19);
  o.connect(g); g.connect(c.destination); o.start(t0); o.stop(t0 + .22);
  const b = c.createBuffer(1, Math.max(1, c.sampleRate * .03), c.sampleRate), ch = b.getChannelData(0);
  for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / ch.length);
  const s = c.createBufferSource(); s.buffer = b; const ng = c.createGain(); ng.gain.value = .12; s.connect(ng); ng.connect(c.destination); s.start(t0);
}
function obEjectSound() {                                    // 영수증 뽑는 '쫙' — 뜯기는 결의 그레인
  const c = obActx(); if (!c) return;
  const t0 = c.currentTime, dur = .4, N = Math.floor(c.sampleRate * dur);
  const b = c.createBuffer(1, N, c.sampleRate), ch = b.getChannelData(0);
  for (let i = 0; i < N; i++) {
    const e = i / N;
    const buzz = (Math.sin(2 * Math.PI * e * 95) > -0.25) ? 1 : 0.28;
    const env = Math.pow(1 - e, 1.35) * (e < 0.035 ? e / 0.035 : 1);
    ch[i] = (Math.random() * 2 - 1) * buzz * env;
  }
  const s = c.createBufferSource(); s.buffer = b;
  const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.setValueAtTime(1200, t0); hp.frequency.linearRampToValueAtTime(2300, t0 + dur);
  const g = c.createGain(); g.gain.value = .34;
  s.connect(hp); hp.connect(g); g.connect(c.destination); s.start(t0); s.stop(t0 + dur + .02);
}
// 프린터 출력음(연속 루프, 페이드아웃 가능) — 가입완료 출력~확대 내내 지속하다 화면 가득 차면 서서히 꺼짐.
let obPrLoop = null;
function obPrinterLoopStart(maxSec) {
  const c = obActx(); if (!c) return;
  const t0 = c.currentTime, secs = maxSec || 8;
  const master = c.createGain(); master.gain.value = 1; master.connect(c.destination);
  const inner = c.createGain(); inner.connect(master);
  const osc = c.createOscillator(); osc.type = 'square'; osc.frequency.value = 112; osc.connect(inner); osc.start(t0);
  const step = 0.072, N = Math.ceil(secs / step);
  for (let i = 0; i < N; i++) {
    const t = t0 + i * step;
    inner.gain.setValueAtTime(0.05, t); inner.gain.setValueAtTime(0.0, t + step * 0.5);
    const dn = 0.02, buf = c.createBuffer(1, Math.max(1, Math.floor(c.sampleRate * dn)), c.sampleRate), ch = buf.getChannelData(0);
    for (let k = 0; k < ch.length; k++) ch[k] = (Math.random() * 2 - 1) * (1 - k / ch.length);
    const sn = c.createBufferSource(); sn.buffer = buf; const ng = c.createGain(); ng.gain.value = 0.05; sn.connect(ng); ng.connect(master); sn.start(t);
  }
  osc.stop(t0 + secs + 0.2);
  obPrLoop = { master, osc };
}
function obPrinterLoopFade(dur) {
  const c = obActx(); if (!c || !obPrLoop) return;
  const d = dur || 1.5, t = c.currentTime, g = obPrLoop.master;
  g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value || 1, t);
  g.gain.linearRampToValueAtTime(0.0001, t + d);
  try { obPrLoop.osc.stop(t + d + 0.1); } catch (e) { /* 이미 정지 */ }
  obPrLoop = null;
}
// ── 출력 유틸 ──
// ── 테스터 유도 가이드(코치마크) — 프로필 버튼으로 회원 배치표를 볼 수 있음을 세션당 1회 안내 ──
function maybeShowTesterGuide() {
  return;   // 상단 프로필 버튼 숨김(나중에 재배치) — 프로필을 가리키는 가이드는 잠시 비활성화
  if (!(meState && meState.user && meState.user.role === 'tester')) return;
  if (!$('acctBtn') || $('acctBtn').hidden) return;              // 프로필 버튼이 떠 있을 때만
  try { if (sessionStorage.getItem('testerGuideShown') === '1') return; } catch { /* 무해 */ }
  const g = $('testerGuide'); if (!g) return;
  g.hidden = false;
  requestAnimationFrame(() => g.classList.add('show'));
  $('acctBtn').classList.add('tguide-pulse');
  try { sessionStorage.setItem('testerGuideShown', '1'); } catch { /* 무해 */ }
}
function hideTesterGuide() {
  const g = $('testerGuide'); if (!g || g.hidden) return;
  g.classList.remove('show');
  const a = $('acctBtn'); if (a) a.classList.remove('tguide-pulse');
  setTimeout(() => { g.hidden = true; }, 280);
}
// 테스트캐디 데모 홈(서버 미저장) — 실제 회원 홈과 같은 리치 진입 모션을 보여주기 위한 표본 데이터.
function demoHomeToday() {
  const st = { status: 'assigned', myPosition: 14, teeTime: '17:21', course: 'OUT', part: '3', date: '8월 1일 토요일' };
  const cm = { leave: '15:51', arrive: '16:21', standby: '16:31', tee: '17:21' };
  return { empty: false, dayOffset: 1, date: '8월 1일 토요일', primaryPart: '3', state: st, commute: cm,
    rounds: [{ part: '3', teeTime: '17:21', state: st, commute: cm }] };
}
// 가입 화면은 이름과 소요 시간만 보낸다. 기존 회원의 소속과 승인 여부는 서버가 관리한다.
function openOnboarding() {
  hideSplash();
  hidePending();
  $('ov').hidden = true;
  ovDismissable = false;
  const p = meState?.profile || {};
  $('sgName').value = p.boardName || '';
  $('sgCommute').value = p.boardName ? (p.commuteMin ?? '') : (p.commuteMin || '');
  $('sgErr').textContent = '';
  for (const input of [$('sgName'), $('sgCommute')]) setSignupError(input, '');
  $('obOv').hidden = false;
  $('obOv').scrollTop = 0;
  syncCommuteChoice();
}

function setSignupError(input, message) {
  if (message) input.setAttribute('aria-invalid', 'true');
  else input.removeAttribute('aria-invalid');
  $(input.getAttribute('aria-describedby')).textContent = message;
  if (message) input.focus();
}
function syncCommuteChoice() {
  for (const b of $('sgChoices').querySelectorAll('button')) {
    b.setAttribute('aria-pressed', String(b.dataset.choice === $('sgCommute').value));
  }
}
async function submitSignup(event) {
  event.preventDefault();
  const submit = $('sgSubmit'), name = $('sgName'), time = $('sgCommute');
  if (submit.disabled) return;
  const boardName = name.value.trim();
  if (!boardName) return setSignupError(name, '배치표에 적힌 이름을 입력해 주세요.');
  if (!/^\d{1,3}$/.test(time.value) || Number(time.value)>300)
    return setSignupError(time, '0분에서 300분 사이로 입력해 주세요.');
  const commuteMin = Number(time.value);
  $('sgErr').textContent = '';
  submit.disabled = $('sgBack').disabled = name.disabled = time.disabled = true;
  submit.textContent = '확인 중…';
  try {
    const r = await postJSON('/api/profile', { boardName, commuteMin });
    if (!r?.ok) {
      $('sgErr').textContent = r?.error || '가입 신청을 완료하지 못했어요. 다시 시도해 주세요.';
      return;
    }
    if (r.test) {
      renderToday(demoHomeToday());
    } else if (!r.approved && meState.pending) {
      meState.profile = r.profile || { boardName, commuteMin };
      meState.needsOnboarding = false;
      showPending();
    } else {
      await loadMe();
      if (meState?.authed && meState.needsOnboarding && meState.status !== 'disabled') return;
      if (meState?.authed && !meState.pending && meState.status === 'active') {
        loadToday();
        loadHomeWidgets();
        if (meState.user?.role === 'tester') setTimeout(autoOpenTesterPicker,650);
      }
    }
    $('obOv').hidden = true;
    $('sgForm').reset();
  } catch (_) {
    $('sgErr').textContent = '연결을 확인하고 다시 시도해 주세요.';
  } finally {
    submit.disabled = $('sgBack').disabled = name.disabled = time.disabled = false;
    submit.textContent = '가입 신청하기';
  }
}
function initSignup() {
  const name = $('sgName'), time = $('sgCommute');
  $('sgForm').onsubmit = submitSignup;
  $('sgBack').onclick = async () => {
    $('sgBack').disabled = $('sgSubmit').disabled = true;
    try {
      const result = await postJSON('/api/logout', {});
      if (!result?.ok) throw new Error('logout');
      finishLogout();
      $('sgForm').reset();
    } catch (_) {
      $('sgErr').textContent = '로그아웃하지 못했어요. 연결을 확인하고 다시 시도해 주세요.';
    } finally { $('sgBack').disabled = $('sgSubmit').disabled = false; }
  };
  $('pendEdit').onclick = () => { openOnboarding(); name.focus(); name.select(); };
  for (const input of [name,time]) {
    input.oninput = () => {
      $('sgErr').textContent = '';
      setSignupError(input, '');
      syncCommuteChoice();
    };
  }
  name.onkeydown = e => {
    if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); time.focus(); }
  };
  $('sgChoices').onpointerdown = e => { if (e.target.closest('button')) e.preventDefault(); };
  $('sgChoices').onclick = e => {
    const button = e.target.closest('[data-choice]');
    if (!button || time.disabled) return;
    time.value = button.dataset.choice;
    time.oninput();
    time.blur(); button.blur();
  };
  for (const button of document.querySelectorAll('.gate [data-tip]')) {
    button.onclick = () => {
      const signup = button.dataset.tip === 'profile';
      $('gateHelpTitle').textContent = signup ? '가입 도움말' : '로그인 도움말';
      $('gateGuide').textContent = signup
        ? '배치표에 적힌 이름과 집에서 골프장까지 걸리는 시간을 분 단위로 입력해 주세요.\n\n명부에서 이름이 확인되면 바로 가입돼요. 이름을 찾지 못하면 관리자가 확인해요.'
        : '이미 회원이라면 가입할 때 사용한 Google 계정을 선택해 주세요.\n\n처음 오셨다면 Google로 계속한 뒤 이름과 출근 소요 시간을 입력해 주세요.';
      $('gateHelp').showModal();
    };
  }
  $('gateClose').onclick = () => $('gateHelp').close();
}


// ── 관리자 공지(팩스 출력지) 연출 — 회원 앱 열 때 미열람 공지 1건을 팩스 출력으로 표시 ──
//  audience 'admin'(테스트=관리자만) / 'all'(전체). 확인하면 /api/notice/seen 기록 → 다시 안 뜸.
//  오디오 합성(obActx·obPrinterLoop·obEjectSound). 출력/배출은 전용(display 제어).
let _noticeChecked = false, _faxId = null;
// 로컬 열람 캐시 — 서버 seen 반영 전(콜드 재시작·앱 종료 레이스)에도 재출력 방지.
function noticeSeenSet() {
  try { const a = JSON.parse(localStorage.getItem('noticeSeen') || '[]'); return Array.isArray(a) ? a : []; }
  catch { return []; }
}
// 표시 즉시 '본 것'으로 확정 — localStorage 즉시 + keepalive POST(앱을 바로 닫아도 서버 도달).
function markNoticeSeen(id) {
  if (!id) return;
  try {
    const a = noticeSeenSet();
    if (!a.includes(id)) { a.push(id); while (a.length > 300) a.shift(); localStorage.setItem('noticeSeen', JSON.stringify(a)); }
  } catch { /* 무해 */ }
  try { fetch('/api/notice/seen', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }), keepalive: true }).catch(() => {}); }
  catch { /* 무해 */ }
}
async function checkNotice() {
  if (_noticeChecked) return; _noticeChecked = true;
  try {
    await obSleep(700);
    // 홈에 있을 때만 — 로그인·온보딩·승인대기·이미 팩스 중이면 방해하지 않음.
    if (!$('obOv').hidden) return;
    if ($('loginOv') && !$('loginOv').hidden) return;
    if ($('pendingOv') && !$('pendingOv').hidden) return;
    if (!$('faxOv').hidden) return;
    const r = await (await fetch('/api/notice/pending')).json();
    const n = r && r.notice;
    if (n && n.id && !noticeSeenSet().includes(n.id)) playFax(n);   // 로컬 가드 — 서버 반영 전 재출력 차단
  } catch { /* 무해 */ }
}
function fmtNoticeDate(ts) {
  try { const d = ts ? new Date(ts) : new Date(); const p = (x) => String(x).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); } catch { return ''; }
}
function playFax(n) {
  _faxId = n.id;
  markNoticeSeen(n.id);   // 표시 즉시 열람 확정 — 콜드 재시작/앱 종료에도 재출력 방지(핵심)
  const nm = (meState && meState.profile && meState.profile.boardName) || '회원';
  $('fxTo').textContent = nm + ' 님';
  $('fxAdmin').textContent = n.admin || '관리자';
  $('fxDate').textContent = n.noticeDate || fmtNoticeDate(n.createdAt);   // 관리자가 지정한 날짜 우선
  $('fxTitle').textContent = n.title || '';
  $('fxBody').textContent = n.body || '';
  // 출력지 태그(회람·긴급·확인요망) — 관리자 선택 반영. 구버전(배열 없음)은 기본값.
  const tags = Array.isArray(n.tags) ? n.tags : ['회람', '확인요망'];
  document.querySelectorAll('#fxTags span').forEach((s) => s.classList.toggle('on', tags.includes(s.getAttribute('data-tag'))));
  $('fxDisp').textContent = nm + '님께 새 팩스가 도착했어요';
  faxReset();
  $('faxOv').hidden = false;
}
function faxReset() {
  const feed = $('fxFeed'), m = $('fxMachine'), ok = $('fxOk'), btn = $('fxPrintBtn');
  feed.style.display = 'none'; feed.style.transition = 'none'; feed.style.transform = ''; feed.style.transformOrigin = '';
  feed.firstElementChild.style.transition = 'none'; feed.firstElementChild.style.transform = '';
  ok.classList.remove('pulse'); ok.disabled = false;
  m.classList.remove('printing');
  btn.disabled = false; btn.classList.remove('pressed'); btn.classList.add('await');
  $('fxReady').textContent = '수신';
  const ov = $('faxOv'); ov.style.overflow = ''; ov.scrollTop = 0;   // 스크롤 위치·오버플로 초기화(긴 본문 대비)
}
// 용지가 슬롯에서 아래로 밀려나옴(display 명시 — #faxOv .feed 기본 none이라 ''로는 안 보임)
function faxPrintOut(feedEl, dur) {
  const p = feedEl.firstElementChild;
  feedEl.style.display = 'block'; feedEl.style.transition = 'none'; feedEl.style.transform = ''; feedEl.style.transformOrigin = '';
  p.style.transition = 'none';
  const H = p.scrollHeight + 6; p.style.transform = 'translateY(-' + H + 'px)';
  void p.offsetWidth;
  requestAnimationFrame(() => { p.style.transition = 'transform ' + (dur || 1900) + 'ms steps(24)'; p.style.transform = 'translateY(0)'; });
}
function faxEjectFeed(feedEl) {
  obEjectSound();
  feedEl.style.transformOrigin = 'left top';
  feedEl.style.transition = 'transform .8s cubic-bezier(.42,.03,.58,1)';
  requestAnimationFrame(() => { feedEl.style.transform = 'translate(-52px, calc(100vh + 560px)) rotate(7.5deg)'; });
}
async function faxPrint() {
  const btn = $('fxPrintBtn'); if (btn.disabled) return; btn.disabled = true;
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  obActx(); obSound(110);                          // 탭 제스처 → 오디오 잠금 해제 + 버튼 딸깍
  btn.classList.remove('await'); btn.classList.add('pressed');
  await obSleep(150); btn.classList.remove('pressed');
  const m = $('fxMachine'); m.classList.add('printing');
  $('fxReady').textContent = '출력'; $('fxDisp').textContent = '공지 출력 중…';
  obPrinterLoopStart(reduce ? 0.6 : 3.4);
  faxPrintOut($('fxFeed'), reduce ? 200 : 1950);
  await obSleep(reduce ? 260 : 2100);
  m.classList.remove('printing'); obPrinterLoopFade(0.5);
  $('fxReady').textContent = '완료'; $('fxDisp').textContent = '출력 완료 · 확인하세요';
  $('fxOk').classList.add('pulse');
}
async function faxConfirm() {
  const ok = $('fxOk'); if (ok.disabled) return; ok.disabled = true; ok.classList.remove('pulse');
  $('faxOv').style.overflow = 'hidden';             // 배출 애니메이션이 스크롤 영역을 늘리지 않게 잠금
  faxEjectFeed($('fxFeed'));                        // 뜯겨 배출
  if (_faxId) markNoticeSeen(_faxId);   // 표시 때 이미 기록됨 — 확인 시 재확정(멱등)
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  await obSleep(reduce ? 150 : 760);
  const ov = $('faxOv'); ov.style.transition = 'opacity .5s ease'; ov.style.opacity = '0';
  await obSleep(reduce ? 30 : 520);
  ov.hidden = true; ov.style.opacity = ''; ov.style.transition = '';
  $('fxFeed').style.display = 'none';
}
function initFax() {
  const btn = $('fxPrintBtn'), stage = $('fxStage'), ok = $('fxOk');
  if (!btn || !stage || !ok) return;
  btn.addEventListener('click', faxPrint);
  stage.addEventListener('click', faxPrint);       // 버튼 못 찾아도 화면 아무 데나 탭하면 출력(faxPrint가 가드)
  ok.addEventListener('click', faxConfirm);
}
// ★프로필을 처음 연 날 = 업적 '나의 자리'. 한 번만 기록된다.
function openAccount() {
  gwSeen('profile');
  $('obOv').hidden = true;           // 가입 화면과 겹치지 않게
  hideTesterGuide();                 // 프로필을 열면 유도 가이드는 닫기
  // ★테스터: 계정/프로필 옵션 대신 '어떤 회원 배치표로 볼지' 선택 UI를 바로 띄운다.
  if (meState && meState.user && meState.user.role === 'tester') { openTesterPicker(); return; }
  $('ov').classList.remove('pickonly');
  $('ovTitle').textContent = '내 계정 · 프로필';
  const p = (meState && meState.profile) || {};
  const label = caddieTypeOf(p) === 'house' ? '하우스 캐디' : '3부 캐디';
  const who = p.boardName ? `${p.boardName} · ${label}` : '회원';
  $('ovDesc').innerHTML = `현재 <b>${esc(who)}</b>로 로그인됨. 정보를 수정할 수 있어요.`;
  $('obSubmit').textContent = '저장';
  fillProfileForm();
  $('ovActions').hidden = false;
  $('obSwitch').hidden = true;       // '다른 계정으로 로그인' 미노출(프로필 팝업에서 제거)
  updateNotifyButton();              // 계정 팝업 열 때 알림 버튼 상태(켜기/켜짐/차단) 갱신
  $('ovErr').textContent = '';
  ovDismissable = true;              // 계정 화면: 배경 클릭·뒤로가기로 닫힘
  $('ov').hidden = false;
  renderTesterPicker();              // ★테스터 계정이면 배치표 대시보드 회원 선택기 노출(일반 사용자엔 무동작)
  pushOvHistory();
}
// ★진입 직후 자동으로 열린 '회원 선택' 팝업인지 표시 — 이 팝업이 닫히면 코치마크를 띄운다(세션당 1회).
let _testerPickerAuto = false;
function autoOpenTesterPicker() {
  if (!(meState && meState.user && meState.user.role === 'tester')) return;
  try { if (sessionStorage.getItem('testerAutoPicked') === '1') return; } catch { /* 무해 */ }
  try { sessionStorage.setItem('testerAutoPicked', '1'); } catch { /* 무해 */ }
  _testerPickerAuto = true;
  openTesterPicker();
}
// ★테스터 전용 — 프로필 버튼을 누르면 계정 옵션 대신 '배치표 대시보드 회원 선택'만 바로 뜬다(폼은 pickonly로 숨김).
function openTesterPicker() {
  $('ov').classList.add('pickonly');
  $('ovTitle').textContent = '배치표 대시보드 · 회원 선택';
  $('ovDesc').innerHTML = '어떤 회원의 배치표로 볼지 선택하세요. <b>정산·일지</b>는 체험 계정 기준으로 표시됩니다.';
  $('obSwitch').hidden = true;
  $('ovErr').textContent = '';
  $('ovActions').hidden = false;     // 로그아웃/닫기는 유지
  ovDismissable = true;
  $('ov').hidden = false;
  renderTesterPicker();
  pushOvHistory();
}
// ★테스터 킷 — 프로필 팝업 안에 '배치표 대시보드 회원 선택' 드롭다운을 주입. role='tester'가 아니면 아무것도 안 함.
async function renderTesterPicker() {
  const old = document.getElementById('testerPick'); if (old) old.remove();
  const role = meState && meState.user && meState.user.role;
  if (role !== 'tester') return;
  const box = document.createElement('div');
  box.id = 'testerPick';
  box.style.cssText = 'margin:14px 0 2px;padding:12px 13px;border:1px solid var(--line,#e4e8ec);border-radius:12px;background:rgba(120,140,180,.07)';
  box.innerHTML = '<div style="font-size:12px;font-weight:800;margin-bottom:8px">테스터 · 배치표 대시보드 회원 선택</div>'
    + '<select id="testerSel" style="width:100%;padding:9px 10px;border-radius:9px;border:1px solid var(--line,#ccc);font:inherit;font-size:14px;background:transparent;color:inherit"></select>';
  const desc = $('ovDesc'); if (desc && desc.parentNode) desc.parentNode.insertBefore(box, desc.nextSibling);
  try {
    const j = await (await fetch('/api/tester/members')).json();
    const sel = document.getElementById('testerSel');
    const opts = ['<option value="">— 내 계정(기본) —</option>'].concat(((j && j.members) || []).map((m) =>
      '<option value="' + m.id + '"' + (String(testerAsMember) === String(m.id) ? ' selected' : '') + '>' + esc(m.name) + ' · ' + esc(m.part) + '부</option>'));
    sel.innerHTML = opts.join('');
    sel.onchange = function () {
      testerAsMember = Number(sel.value) || null;
      if (testerAsMember) localStorage.setItem('testerAsMember', String(testerAsMember));
      else localStorage.removeItem('testerAsMember');
      closeOv(); loadToday();
    };
  } catch { /* 무해 — 목록 못 받으면 선택기 비움 */ }
}
async function submitProfile() {
  const boardName = $('obName').value.trim();
  if (!boardName) { $('ovErr').textContent = '배치표에 뜨는 실명을 입력해주세요.'; return; }
  const body = { boardName, caddieType: toggleVal('acType'), commuteMin: Number($('obCommute').value) || 0, homeKm: Number($('obKm').value) || 0, carNo: $('obCar').value.trim() };
  $('obSubmit').disabled = true;
  try {
    const r = await postJSON('/api/profile', body);
    if (!r || !r.ok) throw new Error((r && r.error) || '저장 실패');
    if (ovDismissable) closeOv(); else $('ov').hidden = true; // 가입완료 직후엔 히스토리 없음
    await loadMe();
    loadToday();
  } catch (e) { $('ovErr').textContent = e.message || '저장 실패'; }
  finally { $('obSubmit').disabled = false; }
}
function initAccount() {
  $('acctBtn').onclick = openAccount;
  const tgOk = $('tguideOk'); if (tgOk) tgOk.onclick = hideTesterGuide;
  const tgSc = $('tguideScrim'); if (tgSc) tgSc.onclick = hideTesterGuide;
  $('obSubmit').onclick = submitProfile;
  bindToggle('acType');
  initSignup();
  $('ovEnableBtn').onclick = enableNotifications;
  initMenu();
  initGrowth();
  { const t = $('hwTrophy'); if (t) {
      if (trophyLocked()) { t.hidden = true; const tl = $('homeTiles'); if (tl) tl.classList.add('tl2'); }
      else t.onclick = () => gwOpen();
    } }
  $('obClose').onclick = () => closeOv();
  // 카드 바깥(어두운 배경) 클릭 시 닫기 — 계정 화면에서만(가입 화면은 무시).
  $('ov').addEventListener('click', (e) => { if (e.target === $('ov') && ovDismissable) closeOv(); });
  $('obLogout').onclick = () => doLogout();
  $('pendReload').onclick = () => location.reload();
  $('pendEnableBtn').onclick = () => enableNotifications('pendEnableBtn', 'pendEnableMsg');
  $('pendLogout').onclick = async () => { try { await postJSON('/api/logout', {}); } catch {} location.reload(); };
  $('blockedLogout').onclick = async () => { try { await postJSON('/api/logout', {}); } catch {} location.reload(); };
}

/* ── 부팅 ── */
async function main() {
  // 로그인 콜백의 '방금 로그인함' 마커(?new) 캡처 후 URL에서 제거(주소창 깔끔 + 이후 판별은 sessionStorage로).
  try {
    const q = new URLSearchParams(location.search);
    if (q.has('new')) { _freshLogin = true; q.delete('new'); const s = q.toString(); history.replaceState(null, '', location.pathname + (s ? '?' + s : '') + location.hash); }
  } catch { /* 무해 */ }
  tickDate(); initNav(); initBoardSwipe(); initWorklogButtons(); initLedgerButtons(); initCartButtons(); initHomeWidgets(); initGa(); initAccount(); initFax();
  initInstallPrompt();
  // ★렌더를 서비스워커·푸시 준비보다 먼저 — 초기 화면(홈)이 최대한 빨리 뜨게(SW register/update 대기로 스플래시가 길어지던 문제).
  const accountReady = loadMe().then(() => {
    if (meState?.authed && !meState.pending && meState.status !== 'disabled') {
      loadHomeWidgets();
      const url = new URL(location.href);
      if (url.searchParams.get('news') === '1' && window.newsOpen) {
        url.searchParams.delete('news');
        history.replaceState(history.state, '', url);
        window.newsOpen(null, meState.user?.role === 'admin');
      }
    }
  });
  // 두 요청은 동시에 시작한다. 로그인 화면은 사용자 확인 즉시 따로 열린다.
  Promise.allSettled([accountReady, loadToday()]).then(hideSplash);
  loadWatchHealth();
  setTimeout(hideSplash, 2000);   // 안전장치: 어떤 이유로든 2초 뒤엔 대기화면 해제(무한 대기 방지)
  if (!trophyLocked()) setTimeout(() => { gwBootCheck(); }, 2600);   // 업적 축하 — 첫 화면이 뜬 뒤에(부팅을 막지 않는다)
  // 서비스워커 등록·푸시 상태는 렌더를 막지 않게 백그라운드로.
  registerSW().then(() => refreshPushHealth()).catch(() => { /* 무해 */ });
  setInterval(() => { loadToday(); loadWatchHealth(); refreshPushHealth(); }, 30000);
  // ★당번이 잡힌 날엔 renderBoard를 부르면 안 된다 — boardSlot에 휴무·근무 보드를 다시 그려 당번 장면을 덮어썼다
  //  (시계는 당번 것, 그림은 휴무 것으로 섞이던 원인). 대신 당번 보드를 갱신해 시계도 최신으로 유지한다.
  setInterval(() => {
    tickDate(); refreshSky();
    const _lr = Array.isArray(lastToday && lastToday.rounds) && lastToday.rounds.some((r) => r && (r.kind === 'work' || r.kind === 'spare'));
    if (lastToday && lastToday.duty && !_lr && renderDutyHero(lastToday.duty, lastToday.dayOffset)) { /* 당번 보드 유지·시계 갱신 */ }
    else if (_lastBoardArgs) renderBoard(_lastBoardArgs);
    if (document.body.classList.contains('on-board')) applyBoardSky();
  }, 20000);
  startHeartbeat();
}

/* ══ 햄버거 메뉴(전체화면) ══
   맨 위 이름줄 = 프로필 수정(기존 계정 팝업 재사용), 오른쪽 두 아이콘 = 로그아웃·닫기.
   그 아래는 바로가기 — 홈 위젯만으로는 몇 단계 들어가야 닿는 곳(목표·정산서·지출)을 한 번에 연다.
   ★아이콘은 타일 없이 글리프만(C안). 타일이 없으니 '눌리는 자리'는 누르는 순간 깔리는 민트 원이 대신한다. */
/* ══ 신청 — 휴무 · 휴가 · 병가 · 54 · 1·3 · 2·3 ═══════════════════════
   ★장부는 앱에 없다. 경기과 배치표 프로그램이 쥐고 있고, 앱은 캐디 대신 두드린다.
    둘이 각자 적으면 언젠가 서로 다른 말을 한다 — 폰엔 '됐습니다'가 뜨는데
    경기과 화면엔 아직 기다리는 중으로 남는 식이다.

   ★경기과 화면은 종류마다 페이지를 갈랐고 여기는 한 자리에 모았다. 일부러 다르다.
    경기과는 여러 건을 놓고 고르는 사람이고, 캐디는 한 건을 내는 사람이다.
    캐디는 '휴무 페이지에 가야지'라고 생각하지 않는다 — '19일에 쉬고 싶은데'가 먼저다.
    그래서 날짜가 먼저고 종류는 그다음이다.

   ★장부는 '1,3'으로 적고 화면은 '1·3'으로 읽는다. 앱 달력 배지가 가운뎃점이라 거기 맞췄다.
    양쪽 글자를 억지로 통일하면 이미 쌓인 장부를 건드려야 한다 — 옮기는 표를 두는 게 싸다. */
/* ══ 신청 — 날이 먼저다 ══════════════════════════════════════════════
   ★장부는 여기 없다. 경기과 배치표 프로그램이 쥐고 있고 앱은 옆문을 두드릴 뿐이다.
   ★열 가지, 세 갈래. 가름은 '그날 근무를 하느냐'다 —
    쉼(휴무·휴가·병가) · 일(54·1,3·2,3·조출·후출·찾근) · 자유(프리).
    프리만 따로 선다. 하든 안 하든 본인이 정하는 것이라 어느 쪽도 아니다.
   ★걸음은 셋이다: 달력 → 확인 → 내 신청.
    캐디가 정하는 단위는 종류가 아니라 날이다 — "26일에 뭘 하지?"이지
    "조출을 언제 하지?"가 아니다. 그리고 26일에 뭘 할지는 그날 중복 근무가 몇인지를
    보고 셈한다. 종류를 먼저 고르게 하면 그 셈을 할 자리가 없어진다.
   ★적는 꼴은 장부 그대로('1,3')를 들고 다니고, 화면에만 '1·3'으로 곱게 적는다.
    여기서만 '1·3'으로 바꿔 보내면 장부와 두 화면이 딴말을 하게 된다. */
const RQ_K = {
  '휴무': { lab: '휴무', c: '#c79a2e', t: '#c79a2e', lt: 0, cls: 'off',   pool: 'rest',
    d: '그날 순번에서 빠집니다',         ph: '예) 집안 일이 있습니다' },
  '휴가': { lab: '휴가', c: '#5d9450', t: '#5d9450', lt: 0, cls: 'vac',   pool: 'rest',
    d: '미리 정해 둔 휴가를 씁니다',      ph: '예) 집안 일이 있습니다' },
  '병가': { lab: '병가', c: '#3f7f66', t: '#3f7f66', lt: 0, cls: 'sick',  pool: 'rest',
    d: '아파서 못 섭니다',               ph: '예) 몸이 안 좋아 못 섭니다' },
  '54':   { lab: '54',  c: '#7d9438', t: '#7d9438', lt: 0, cls: 'jc-54',  pool: 'more',
    d: '1 · 2 · 3부를 다 섭니다',        ph: '예) 그날 종일 설 수 있습니다' },
  '1,3':  { lab: '1·3', c: '#b8577e', t: '#b8577e', lt: 0, cls: 'jc-13',  pool: 'more',
    d: '1부와 3부를 섭니다',             ph: '예) 그날 두 번 설 수 있습니다' },
  '2,3':  { lab: '2·3', c: '#4d7ca8', t: '#4d7ca8', lt: 0, cls: 'jc-23',  pool: 'more',
    d: '2부와 3부를 섭니다',             ph: '예) 그날 두 번 설 수 있습니다' },
  // 아래 넷은 배치표 배지 색 그대로다 — 밝은 면과 짙은 글씨가 한 짝이라 둘 다 들고 온다
  '조출': { lab: '조출', c: '#ffcb9a', t: '#8f3f00', lt: 1, cls: 'jc-jo',  pool: '조출',
    d: '순번을 앞으로 당겨 일찍 나갑니다', ph: '예) 오후에 일이 있습니다' },
  '후출': { lab: '후출', c: '#9ed8ff', t: '#03446e', lt: 1, cls: 'jc-hu',  pool: '후출',
    d: '순번을 뒤로 미뤄 늦게 나갑니다',   ph: '예) 오전에 일이 있습니다' },
  '찾근': { lab: '찾근', c: '#d2da55', t: '#3d4708', lt: 1, cls: 'jc-cg',  pool: '찾근',
    d: '순번을 직접 골라 옵니다',         ph: '예) 시간 맞춰 골라 오겠습니다' },
  '프리': { lab: '프리', c: '#d8e13f', t: '#3b4300', lt: 1, cls: 'jc-pr',  pool: '프리',
    d: '그날 순번에 서지 않습니다',       ph: '예) 그날 다른 일을 맡습니다' },
};
const RQ_GROUPS = [
  ['쉼',   '그날 근무를 안 합니다',        ['휴무', '휴가', '병가']],
  ['일',   '그날 근무를 합니다',           ['54', '1,3', '2,3', '조출', '후출', '찾근']],
  ['자유', '하든 안 하든 본인이 정합니다', ['프리']],
];
// 그날 판 위에 두 줄로 서는 여섯 장부. 칸 밑 숫자는 이 가운데 앞의 둘이다
const RQ_FACTS = [['rest', '쉬는 분'], ['more', '더 서는 분'], ['조출', '조출'],
  ['후출', '후출'], ['찾근', '찾근'], ['프리', '프리']];
const RQ_WD = ['일', '월', '화', '수', '목', '금', '토'];
const RQ_CK = '<svg viewBox="0 0 24 24"><path d="m5 13 4 4 10-10"/></svg>';
const RQ_IC = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>';
const RQ_XX = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>';
const RQ_LABEL = Object.fromEntries(Object.entries(RQ_K).map(([k, v]) => [k, v.lab]));
const RQ_CLS = Object.fromEntries(Object.entries(RQ_K).map(([k, v]) => [k, v.cls]));

let rqState = { ready: null, mon: '', list: [], tally: {}, mat: null,
  cart: [], why: '', step: 1, sheet: '', err: '', msg: '', busy: false, loading: false };

const rqKey = (iso) => String(iso || '').replace(/-/g, '');          // 2026-09-19 → 20260919
const rqIso = (key) => `${key.slice(0, 4)}-${key.slice(4, 6)}-${key.slice(6, 8)}`;
function rqTodayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const rqThisMon = () => rqKey(rqTodayISO()).slice(0, 6);
// 앞날만 신청한다. 지난 날은 부탁이 아니라 기록이다.
function rqCanAsk(iso) { return rqState.ready !== false && String(iso || '') > rqTodayISO(); }

// 그 날 신청이 있으면 근무 일지 달력이 쓸 배지를 돌려준다.
// ★기다리는 것은 점선(wait), 정해진 것은 꽉 찬 색. 둘을 같은 모양으로 두면
//  '부탁한 것'과 '정해진 것'이 구분되지 않는다 — 그게 제일 무서운 어긋남이다.
//  안 된 것은 아무것도 안 그린다. 그날은 아무 일도 없는 날이다.
function rqBadgeOn(iso) {
  const k = rqKey(iso);
  const r = (rqState.list || []).find((x) => x.date === k && x.state !== 'no');
  if (!r) return null;
  const lab = RQ_LABEL[r.kind] || r.kind;
  return r.state === 'ok' ? [RQ_CLS[r.kind] || 'off', lab] : ['wait', lab];
}

// 근무 일지의 '이 날 신청하기'가 부른다 — 그 날 판을 바로 연다
function openRequest(iso) {
  rqState.step = 1; rqState.err = ''; rqState.msg = '';
  const k = rqKey(iso || '');
  if (k) rqState.mon = k.slice(0, 6);
  showView('request');
  if (k && rqCanAsk(iso)) setTimeout(() => { rqOpenSheet(k); }, 60);
}

// ── 셈 ────────────────────────────────────────────────
const rqPool = (k) => (RQ_K[k] || {}).pool || 'rest';
// 쉼·일은 여럿이 한 장부에 모이니 넷부터 붐빈다. 줄 갈래는 원래 인원이 적어 셋부터다
const rqBusyOf = (p) => ((p === 'rest' || p === 'more') ? 4 : 3);
const rqBookOn = (key) => (rqState.list || []).find((x) => x.date === key && x.state !== 'no');
const rqCartOn = (key) => rqState.cart.find((x) => x.d === key);
// ★남이 낸 수는 서버가 준다(제 이름은 빼고 세어 온다). 내 것만 여기서 더한다 —
//  같은 장부에 든 것만 더한다. 22일에 휴무를 내 두었다고 조출 장부에 내가 선 것은 아니다.
function rqCnt(pool, key) {
  const base = (rqState.tally[key] || {})[pool] || 0;
  const b = rqBookOn(key), c = rqCartOn(key);
  const mine = (b && rqPool(b.kind) === pool) || (c && rqPool(c.k) === pool);
  return base + (mine ? 1 : 0);
}
function rqNum(pool, key) {
  const t = rqCnt(pool, key);
  return `<i class="${t >= rqBusyOf(pool) ? 'busy' : (t ? '' : 'zero')}">${t}</i>`;
}
function rqDayFull(key) {
  const d = new Date(+key.slice(0, 4), +key.slice(4, 6) - 1, +key.slice(6, 8));
  return `${+key.slice(4, 6)}월 ${+key.slice(6, 8)}일 ${RQ_WD[d.getDay()]}요일`;
}
function rqAway(key) {
  const a = new Date(rqIso(key)), b = new Date(rqTodayISO());
  const n = Math.round((a - b) / 86400000);
  return n === 1 ? '내일' : n === 2 ? '모레' : n > 0 ? `${n}일 뒤` : '';
}

// ── 들여오기 ──────────────────────────────────────────
// A calendar prefetch may still be running when the user opens the requests page.
function loadRequests(mon) {
  if (rqState.loading) return rqState.loading;
  rqState.loading = fetchRequests(mon).finally(() => { rqState.loading = false; });
  return rqState.loading;
}
async function fetchRequests(mon) {
  if (!rqState.mon) rqState.mon = rqThisMon();
  const want = mon || rqState.mon;
  try {
    const j = await (await fetch(`/api/request?month=${encodeURIComponent(want)}`)).json();
    rqState.ready = j.ready !== false;
    rqState.list = j.list || [];
    rqState.tally = j.tally || {};
    rqState.mat = j.mat || null;
    rqState.closed = j.closed || [];
    rqState.needName = !!j.needName;
    rqState.mon = want;
  } catch (e) {
    rqState.ready = false;
  }
  if (!$('view-request').hidden) renderRequest();
  // 일지 달력에도 신청 배지가 서니 같이 다시 그린다
  const wl = $('view-worklog');
  if (wl && !wl.hidden && typeof renderJournalCal === 'function') renderJournalCal();
}

// ── 그리기 ────────────────────────────────────────────
function renderRequest() {
  const w = $('rqWrap');
  if (!w) return;
  if (rqState.ready === false) {
    w.innerHTML = `<h1 class="rq-h1">신청</h1><div class="rq-empty">${rqState.needName
      ? '배치표 이름이 아직 없습니다.<br>메뉴의 설정에서 이름을 채우면 신청할 수 있어요.'
      : '아직 경기과 프로그램과 이어지지 않았습니다.<br>이어지면 여기서 바로 신청할 수 있어요.'}</div>`;
    return;
  }
  if (rqState.ready === null) { w.innerHTML = '<div class="rq-empty">불러오는 중…</div>'; return; }
  w.innerHTML = rqState.step === 2 ? rqDrawCheck() : rqState.step === 9 ? rqDrawMine() : rqDrawCal();
  rqBind(w);
  rqSheet();
}

function rqDrawCal() {
  const mon = rqState.mon, y = +mon.slice(0, 4), m = +mon.slice(4, 6);
  const first = new Date(y, m - 1, 1).getDay(), ndays = new Date(y, m, 0).getDate();
  const today = rqKey(rqTodayISO());
  let h = `<h1 class="rq-h1">언제 신청하시겠어요?</h1>
    <p class="rq-lead">날을 누르면 그날 사정과 할 수 있는 것이 나옵니다.</p>
    <div class="rq-mon">
      <button type="button" data-mv="-1"${mon <= rqThisMon() ? ' disabled' : ''}>&lsaquo;</button>
      <b>${y}년 ${m}월</b>
      <button type="button" data-mv="1"${mon >= rqMonAdd(rqThisMon(), 2) ? ' disabled' : ''}>&rsaquo;</button>
    </div>
    <div class="rq-cal">${RQ_WD.map((d) => `<div class="rq-cw">${d}</div>`).join('')}`;
  for (let i = 0; i < first; i++) h += '<div></div>';
  for (let d = 1; d <= ndays; d++) {
    const key = mon + String(d).padStart(2, '0');
    const past = key <= today, bk = rqBookOn(key), ct = rqCartOn(key), shut = (rqState.closed || []).includes(key);
    const st = ct ? ` style="background:${RQ_K[ct.k].c};color:${RQ_K[ct.k].lt ? RQ_K[ct.k].t : '#fff'}"` : '';
    // ★이미 낸 날과 담은 날은 수 대신 '무엇'을 적는다. 칸이 칠해져 눌리지도 않는데
    //  밑에 숫자만 있으면 왜 그런지 알 길이 없다 — '휴무'라 적으면 곧장 안다
    h += `<button class="rq-cd${past ? ' dim' : ''}${bk ? ' mine' : ''}${ct ? ' got' : ''}" type="button"${
      (past || bk || shut) ? ' disabled' : ` data-day="${key}"`}>
      <span class="n"${st}>${d}</span>${past ? ''
        : bk ? `<span class="c">${esc(RQ_LABEL[bk.kind] || bk.kind)}</span>`
        : shut ? '<span class="c">휴장</span>'
        : ct ? `<span class="c" style="color:${RQ_K[ct.k].t}">${esc(RQ_K[ct.k].lab)}</span>`
        : `<span class="c">${rqNum('rest', key)}<s>·</s>${rqNum('more', key)}</span>`}
    </button>`;
  }
  h += `</div>
    <p class="rq-hint">칸 밑은 그날 <b>쉬는 분 · 더 서는 분</b> 수예요.
      조출 · 후출 · 찾근 · 프리는 날을 누르면 나옵니다.
      <b>노란 날</b>은 이미 낸 날, <b>색칠한 날</b>은 담은 날입니다.</p>`;
  if (rqState.cart.length) {
    const c = rqState.cart.slice().sort((a, b) => a.d < b.d ? -1 : 1);
    h += `<div class="rq-cart"><div class="tp">${c.length}건 담으셨어요
      <button type="button" id="rqClr">비우기</button></div><ul>${c.map((x) =>
      `<li><i style="background:${RQ_K[x.k].t}"></i>${esc(RQ_K[x.k].lab)}
        <em>${esc(rqDayFull(x.d))}</em></li>`).join('')}</ul></div>`;
  }
  h += `<div class="rq-foot">
    <button class="rq-cta" type="button" id="rqNext"${rqState.cart.length ? '' : ' disabled'}>${
      rqState.cart.length ? `${rqState.cart.length}건 신청하기` : '날을 눌러 골라 주세요'}</button>
    <button class="rq-cta quiet" type="button" id="rqToMine">내 신청 ${(rqState.list || []).length}건 보기</button>
  </div>`;
  return h;
}
function rqMonAdd(mon, n) {
  const y = +mon.slice(0, 4), m = +mon.slice(4, 6) + n;
  const d = new Date(y, m - 1, 1);
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function rqDrawCheck() {
  const c = rqState.cart.slice().sort((a, b) => a.d < b.d ? -1 : 1);
  const need = c.some((x) => x.k === '병가');
  return `<p class="rq-eye">확인</p><h1 class="rq-h1">${c.length}건을 신청할게요</h1>
    <div style="height:14px"></div>
    ${c.map((x) => {
      const p = rqPool(x.k), t = rqCnt(p, x.d), b = t >= rqBusyOf(p);
      return `<div class="rq-sum"><span class="ln" style="background:${RQ_K[x.k].t}"></span>
        <span class="k">${esc(RQ_K[x.k].lab)}<s>${esc(rqDayFull(x.d))}</s></span>
        <span class="v${b ? ' b' : ''}">${t}명이 됩니다</span></div>`;
    }).join('')}
    ${c.length > 1 ? `<div class="rq-apart">${RQ_IC}<div><b>경기과는 건마다 따로 정합니다.</b><br>
      ${+c[0].d.slice(6, 8)}일은 되고 ${+c[c.length - 1].d.slice(6, 8)}일은 안 될 수 있어요.</div></div>` : ''}
    <div class="rq-lab">까닭을 적어 두시겠어요?
      ${need ? '<span class="req">병가가 있어 꼭 적어 주세요</span>'
        : `<span>${c.length > 1 ? '모든 건에 같이 붙습니다' : '선택'}</span>`}</div>
    <textarea class="rq-why" id="rqWhy" maxlength="60"
      placeholder="${esc(RQ_K[c[0] ? c[0].k : '휴무'].ph)}">${esc(rqState.why)}</textarea>
    ${rqState.err ? `<div class="rq-err">${esc(rqState.err)}</div>` : ''}
    <div class="rq-foot">
      <button class="rq-cta" type="button" id="rqSend"${
        (rqState.busy || (need && !rqState.why.trim())) ? ' disabled' : ''}>${
        rqState.busy ? '보내는 중…' : `${c.length}건 신청하기`}</button>
      <button class="rq-cta quiet" type="button" id="rqBack2">달력으로 돌아가기</button>
    </div>`;
}

function rqDrawMine() {
  const today = rqKey(rqTodayISO());
  const rows = (rqState.list || []).slice().sort((a, b) => {
    const fa = a.date > today, fb = b.date > today;
    if (fa !== fb) return fa ? -1 : 1;
    return fa ? (a.date < b.date ? -1 : 1) : (a.date > b.date ? -1 : 1);
  });
  const P = { wait: ['w', '기다리는 중'], ok: ['o', '됐습니다'], no: ['n', '안 됐습니다'] };
  return `${rqState.msg ? `<div class="rq-done">${RQ_CK}${esc(rqState.msg)}</div>` : ''}
    <p class="rq-eye">내 신청</p><h1 class="rq-h1">낸 것과 정해진 것</h1>
    <p class="rq-lead">경기과가 정하면 알려 드릴게요.</p>
    ${rqState.err ? `<div class="rq-err">${esc(rqState.err)}</div>` : ''}
    ${rows.length ? rows.map((r) => {
      const o = RQ_K[r.kind] || { lab: r.kind, t: '#8b95a1' };
      const s = P[r.state] || P.wait;
      const sub = r.state === 'no' ? (r.note || '') : (r.why || rqAway(r.date));
      return `<div class="rq-r"><span class="ln" style="background:${o.t}"></span>
        <span class="tx"><b>${esc(o.lab)}</b><em>${esc(rqDayFull(r.date))}${sub ? ' · ' + esc(sub) : ''}</em></span>
        <span class="rq-st2"><span class="p ${s[0]}">${s[1]}</span>${
          r.state === 'wait' ? `<button class="un" type="button" data-un="${r.id}">무르기</button>` : ''}</span></div>`;
    }).join('') : '<div class="rq-empty">아직 낸 신청이 없어요.</div>'}
    <div class="rq-foot">
      <button class="rq-cta" type="button" id="rqAgain">새로 신청하기</button>
    </div>`;
}

// ── 그날 판 ───────────────────────────────────────────
//  몸(body)에 붙인다 — 뷰 안에 두면 탭 슬라이드 애니가 가둬 스크롤에 딸려 움직인다
function rqOpenSheet(key) { rqState.sheet = key; rqSheet(); }
function rqShut() { rqState.sheet = ''; rqSheet(); }
function rqSheet() {
  const old = document.getElementById('rqSheetWrap');
  if (old) old.remove();
  const key = rqState.sheet;
  if (!key || rqState.step !== 1) return;
  const ct = rqCartOn(key);
  const w = document.createElement('div');
  w.id = 'rqSheetWrap';
  w.innerHTML = `<div class="rq-back" id="rqBackdrop"></div>
    <div class="rq-sheet"><div class="rq-sh"><b>${esc(rqDayFull(key))}</b>
      <button type="button" id="rqClose" aria-label="닫기">${RQ_XX}</button></div>
    <div class="rq-sb">
      <div class="rq-facts">${RQ_FACTS.map((f) => {
        const t = (rqState.tally[key] || {})[f[0]] || 0;
        return `<div><span>${f[1]}</span><b class="${
          t >= rqBusyOf(f[0]) ? 'busy' : (t ? '' : 'zero')}">${t}명</b></div>`;
      }).join('')}</div>
      <p class="rq-fh">남들이 낸 수예요. 내가 넣으면 한 분씩 늘어납니다.</p>
      <p class="rq-ask">무엇을 하시겠어요?</p>
      ${RQ_GROUPS.map((g) => `<div class="rq-grp">${g[0]}<span>${g[1]}</span></div>
        ${g[2].map((k) => rqKindRow(k, key, ct)).join('')}`).join('')}
    </div></div>`;
  document.body.appendChild(w);
  document.getElementById('rqBackdrop').onclick = rqShut;
  document.getElementById('rqClose').onclick = rqShut;
  w.querySelectorAll('[data-pick]').forEach((b) => {
    b.onclick = () => {
      const k = b.dataset.pick;
      // 한 날에 한 건이다. 같은 것을 또 누르면 뺀다
      rqState.cart = rqState.cart.filter((x) => x.d !== key);
      if (!ct || ct.k !== k) rqState.cart.push({ d: key, k });
      rqState.sheet = ''; renderRequest();
    };
  });
}
function rqKindRow(k, key, ct) {
  const o = RQ_K[k], p = o.pool;
  const t = (rqState.tally[key] || {})[p] || 0, to = t + 1;
  const on = ct && ct.k === k;
  return `<button class="rq-o${on ? ' on' : ''}" type="button" data-pick="${esc(k)}">
    <span class="ln" style="background:${o.t}"></span>
    <span class="tx"><b>${esc(o.lab)}</b><em>${esc(o.d)}</em></span>
    <span class="to"><s>${t}명 →</s> <i class="${to >= rqBusyOf(p) ? 'busy' : ''}">${to}명</i></span>
    <span class="ck">${on ? RQ_CK : ''}</span></button>`;
}

// ── 손 ────────────────────────────────────────────────
function rqBind(w) {
  w.querySelectorAll('[data-day]').forEach((b) => { b.onclick = () => rqOpenSheet(b.dataset.day); });
  w.querySelectorAll('[data-mv]').forEach((b) => {
    b.onclick = () => { const m = rqMonAdd(rqState.mon, +b.dataset.mv); rqState.mon = m; renderRequest(); DidiWait.track(loadRequests(m), '신청 내역을 확인해요'); };
  });
  w.querySelectorAll('[data-un]').forEach((b) => { b.onclick = () => rqCancel(b.dataset.un); });
  const g = (id) => document.getElementById(id);
  if (g('rqClr')) g('rqClr').onclick = () => { rqState.cart = []; renderRequest(); };
  if (g('rqNext')) g('rqNext').onclick = () => { rqState.step = 2; rqState.err = ''; renderRequest(); };
  if (g('rqToMine')) g('rqToMine').onclick = () => { rqState.step = 9; rqState.msg = ''; rqState.err = ''; renderRequest(); };
  if (g('rqBack2')) g('rqBack2').onclick = () => { rqState.step = 1; rqState.err = ''; renderRequest(); };
  if (g('rqAgain')) g('rqAgain').onclick = () => { rqState.step = 1; rqState.msg = ''; rqState.err = ''; renderRequest(); };
  if (g('rqSend')) g('rqSend').onclick = rqSubmit;
  const why = g('rqWhy');
  if (why) why.oninput = (e) => {
    const was = !!rqState.why.trim();
    rqState.why = e.target.value;
    // 병가가 낀 묶음은 까닭이 있어야 보낸다 — 켜고 끄는 것만 손대고 화면은 다시 안 그린다
    if (was !== !!rqState.why.trim() && rqState.cart.some((x) => x.k === '병가')) {
      const s = g('rqSend'); if (s) s.disabled = !rqState.why.trim();
    }
  };
}

async function rqSubmit() {
  if (rqState.busy || !rqState.cart.length) return;
  rqState.busy = true; rqState.err = ''; renderRequest();
  const items = rqState.cart.slice().sort((a, b) => a.d < b.d ? -1 : 1)
    .map((x) => ({ date: x.d, kind: x.k }));
  let j = {};
  try {
    j = await (await fetch('/api/request', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ items, why: rqState.why.trim() }),
    })).json();
  } catch (e) { j = { ok: false, error: '보내지 못했습니다 — 잠시 뒤 다시 해 주세요' }; }
  rqState.busy = false;
  if (!j.ok) { rqState.err = j.error || '신청이 받아들여지지 않았습니다'; renderRequest(); return; }
  // ★하나가 막혀도 나머지는 들어간다. 막힌 것이 있으면 감추지 않고 그대로 말한다
  const n = j.n || (j.recs || []).length || 1;
  rqState.msg = `${n}건을 넣었습니다`;
  rqState.err = (j.failed && j.failed.length) ? j.failed.join(' · ') : '';
  rqState.cart = []; rqState.why = ''; rqState.step = 9;
  renderRequest();
  loadRequests();
}

async function rqCancel(id) {
  if (rqState.busy) return;
  rqState.busy = true;
  let j = {};
  try {
    j = await (await fetch('/api/request/cancel', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: Number(id) }),
    })).json();
  } catch (e) { j = { ok: false, error: '무르지 못했습니다 — 잠시 뒤 다시 해 주세요' }; }
  rqState.busy = false;
  rqState.err = j.ok ? '' : (j.error || '무르지 못했습니다');
  rqState.msg = j.ok ? '무르셨습니다' : rqState.msg;
  renderRequest();
  loadRequests();
}

const MENU_ICONS = {
  news:'<path d="M3 5h15v14a2 2 0 0 0 2 2H5a2 2 0 0 1-2-2zM18 9h4v10a2 2 0 0 1-2 2M7 9h7M7 13h3v3H7zM13 13h1m-1 3h1"/>',
  settle: '<rect x="2" y="5" width="20" height="15" rx="4" fill="#ffe0a4"/><path d="M22 10h-5a2.5 2.5 0 0 0 0 5h5Z" fill="white"/>',
board: '<rect x="3" y="5.5" width="26" height="23" rx="5" fill="#fff"/><path d="M3 13V10q0-4.5 5-4.5h16q5 0 5 5V13z" fill="#77d8ad"/><path d="M10 3v5m12-5v5M9 18h2m4 0h2m4 0h2M9 23h2m4 0h2"/><path d="m21 23 1 1 3-3" stroke="#009360"/>',
  brief: '<rect x="2.5" y="4.5" width="27" height="23" rx="7" fill="#4659a8" stroke="#21386a"/><path d="M3 20q4-3 12 1t14-4v3q0 7-7 7H10q-7 0-7-7" stroke="none" fill="#72bbea"/><path d="M3 23q6-4 14 0t12-3" stroke="#b2f8e8" stroke-width="1.3"/><path d="M14 7q1 6 7 7-6 1-7 7-1-6-7-7 6-1 7-7M22 6q0 3 4 4-4 1-4 4-1-4-4-4 4-1 4-4" fill="#fff" stroke="none"/>',
  cart: '<rect x="4" y="4" width="16" height="18" rx="3" fill="#b1e9cd"/><rect x="8" y="2" width="8" height="4" rx="1.5" fill="white"/><path d="m8 13 3 3 5-6"/>',
  journal: '<rect x="4" y="3" width="16" height="18" rx="3" fill="#b7dff7"/><path d="M8 3v18M12 8h5m-5 4h3"/>',
  notify: '<path d="M4 17h16l-2-3V9a6 6 0 0 0-12 0v5ZM12 2v1" fill="#ffdc88"/><path d="M10 20q2 3 4 0"/>',
  buddy: '<path d="M3 10a7 7 0 0 1 7-7h4a7 7 0 0 1 7 7v2a7 7 0 0 1-7 7h-3l-6 3 .6-5A7 7 0 0 1 3 12Z" fill="#94e0bf"/><path d="M8 10v1m8-1v1m-6 2q2 2 4 0"/>',
  gear: '<circle fill="#d1dfe5" cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  shield: '<path fill="#add6ff" d="M12 2.6 20 6v5.6c0 4.9-3.3 8.5-8 9.8-4.7-1.3-8-4.9-8-9.8V6z"/><polyline points="9 12 11.2 14.2 15.4 10"/>',
  rules: '<rect fill="#ffe6aa" x="5" y="3" width="14" height="18" rx="2"/><path d="M9 3h6v3H9z"/><line x1="9" y1="11" x2="15" y2="11"/><line x1="9" y1="15" x2="13" y2="15"/>',
  // 과녁 — 이 달 얼마를 겨누고 있나
  goal: '<circle fill="#ffb6a4" cx="12" cy="12" r="8.4"/><circle cx="12" cy="12" r="4.6"/><circle cx="12" cy="12" r="1.1" fill="currentColor" stroke="none"/>',
  // 막대 — 부별·지출·세무를 갈라 보는 곳
  chart: '<line x1="4" y1="20" x2="20" y2="20"/><rect fill="#95d7c0" x="6" y="12" width="3.4" height="6"/><rect fill="#95d7c0" x="11.3" y="8" width="3.4" height="10"/><rect fill="#95d7c0" x="16.6" y="14.5" width="3.4" height="3.5"/>',
  // 접힌 귀가 있는 문서 — 출력해서 내는 종이
  doc: '<path fill="#e0d5ff" d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><polyline points="14 3 14 8 19 8"/><line x1="9" y1="13" x2="15" y2="13"/><line x1="9" y1="17" x2="13" y2="17"/>',
  // 아래가 톱니인 영수증
  receipt: '<path fill="#ffdb9b" d="M6 3h12v18l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4L6 21z"/><line x1="9.5" y1="8.5" x2="14.5" y2="8.5"/><line x1="9.5" y1="12.5" x2="14.5" y2="12.5"/>',
  // 종이와 연필 — 적어서 내는 곳
  ask: '<path fill="#c7d5ff" d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h6"/><path d="M8.5 8h4.5"/><path d="M8.5 12h3"/><path d="M19.6 12.4 14.5 17.5l-2.7.7.7-2.7 5.1-5.1a1.45 1.45 0 0 1 2 2z"/>',
  trophy: '<path fill="#ffda7c" d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 5.5H5.5V7a3 3 0 0 0 3 3"/><path d="M16 5.5h2.5V7a3 3 0 0 1-3 3"/><line x1="12" y1="13" x2="12" y2="17"/><path d="M8.5 20h7"/><path d="M10 17h4v3h-4z"/>',
};

// ★정산 탭 안쪽으로 데려가는 바로가기들 — 탭을 켜는 것만으로는 안 된다. 그 안에서 시트를 열거나
//  카드까지 굴려줘야 '한 번에 닿는다'가 성립한다. 그런데 정산 데이터는 탭에 들어가야 비로소 불러온다.
//  그래서 데이터가 준비될 때까지 잠깐 기다렸다가 마저 한다 — 안 기다리면 시트가 빈 채로 열린다.
/* ★메뉴에서 탭으로 건너뛸 때는 menuClose()를 쓰면 안 된다.
 *   menuClose()는 메뉴가 쌓아둔 히스토리 칸을 history.back()으로 비우는데, 그 pop이 '다음 차례'에
 *   뒤늦게 도착해 onViewPop이 뷰를 홈으로 되돌린다 — 바로가기를 눌렀는데 홈으로 튕기던 원인.
 *   되돌리는 대신 메뉴 칸을 목적지 탭으로 '갈아끼운다'. 되돌림도 깜빡임도 없다.
 *   같은 탭으로 가는 경우엔 back()이 그 탭 칸에 그대로 내려앉으니 원래대로 둔다. */
function menuGoView(view) {
  const menuEntry = !!(menuPushed && history.state && history.state.mnu);
  if (!menuEntry || curView === view) { menuClose(); showView(view); return; }
  menuPushed = false;
  menuCloseUI();
  history.replaceState({ v: view }, '', '#' + view);
  _viewPushed = true;
  showView(view, { noHist: true });
}
function goSettle(then) {
  menuGoView('settle');
  if (typeof then !== 'function') return;
  const t0 = Date.now();
  const tick = () => {
    if (lgData) { try { then(); } catch (e) { console.error('[메뉴] 정산 바로가기 오류:', e.message); } return; }
    if (Date.now() - t0 > 4000) return;          // 못 불러오면 정산 탭에 그냥 둔다(빈 시트를 열지 않는다)
    setTimeout(tick, 120);
  };
  tick();
}
/* ★부드러운 스크롤(behavior:'smooth')은 '탭이 열린 뒤 아래로 훑어 내려가는' 두 번째 움직임을 만든다.
 *   바로가기는 목적지에 '이미 도착해 있어야' 한다 — 즉시 자리를 잡고, 칸을 화면 맨 위에 붙인다.
 * ★그런데 정산서는 정산 탭의 '마지막 카드'다. 아래에 밀어 올릴 내용이 없어 아무리 내려도 화면
 *   가운데쯤에 선다(실측 412×915: 스크롤 여유 269px뿐, 카드는 508px에 섬 = '맨 아래로 갔다'로 보인다).
 *   그래서 잠깐 바닥을 깔아 카드를 위로 올려놓고, 사용자가 다시 스크롤해 카드를 지나치면 걷어낸다 —
 *   빈 공간이 계속 남지 않고, 걷는 순간에도 화면이 안 튄다(이미 그 위로 올라간 뒤에만 걷으므로).
 * ★진입 페이드(.s2.pgin)가 도는 동안은 rect가 16px 뜬 채로 잡히므로 다음 프레임·페이드 종료 뒤 한 번씩 더 앉힌다. */
const SCROLL_PAD_ID = 'lgScrollPad';
function dropScrollPad() { const p = document.getElementById(SCROLL_PAD_ID); if (p) p.remove(); }
const scrollToCard = (id, gap = 10) => {
  const el = $(id); if (!el) return;
  const card = el.closest('.card') || el;
  const sc = card.closest('main'); if (!sc) return;
  const host = card.parentElement; if (!host) return;
  dropScrollPad();
  const topInContent = () => sc.scrollTop + card.getBoundingClientRect().top - sc.getBoundingClientRect().top;
  const place = () => {
    if (!document.body.contains(card) || !card.getClientRects().length) return;
    const at = topInContent();
    // 카드 윗금 아래로 남은 내용이 화면 한 장에 못 미치면, 모자란 만큼만 바닥을 깐다.
    const need = Math.max(0, sc.clientHeight - (sc.scrollHeight - ($('lgScrollPad')?.offsetHeight || 0) - at) - gap);
    let pad = document.getElementById(SCROLL_PAD_ID);
    if (need > 0) {
      if (!pad) { pad = document.createElement('div'); pad.id = SCROLL_PAD_ID; pad.setAttribute('aria-hidden', 'true'); host.appendChild(pad); }
      pad.style.height = need + 'px';
    } else if (pad) pad.remove();
    sc.scrollTo({ top: Math.max(0, topInContent() - gap), behavior: 'auto' });
  };
  place();
  requestAnimationFrame(place);
  setTimeout(place, 460);
  // 카드보다 위로 올라가면 바닥을 걷는다 — 그 아래는 이미 화면 밖이라 걷어도 안 튄다.
  const off = () => {
    if (!document.getElementById(SCROLL_PAD_ID)) { sc.removeEventListener('scroll', off); return; }
    if (sc.scrollTop < Math.max(0, topInContent() - gap) - 8) { dropScrollPad(); sc.removeEventListener('scroll', off); }
  };
  setTimeout(() => sc.addEventListener('scroll', off, { passive: true }), 520);
};

// ★업적(성장 공간) 잠금 — 서버가 /api/me로 내려주는 값 하나만 본다. 화면이 스스로 정하지 않는다.
//  판정이 아직 여러 군데서 틀려서 잠갔다. 잠긴 동안엔 홈 타일·바로가기·축하 팝업이 전부 나오지 않는다.
function trophyLocked() { return !(meState && meState.trophyOn); }

// The menu registry is also used by Didi. Keep its keys stable.
const MENU_ITEMS = [
  { k: 'board', t: '전체 배치표', go: () => menuGoView('board') },
  { k: 'brief', t: '브리핑', go: () => menuThen(() => window.briefOpen()) },
  { k: 'journal', t: '근무 일지', go: () => menuGoView('worklog') },
  { k: 'cart', t: '라운드 점검', go: () => menuGoView('cart') },
  { k: 'settle', t: '회계 보기', go: () => menuGoView('settle') },
  { k: 'buddy', t: '디디와 대화', go: () => menuGoView('didi') },
  { k: 'notify', t: '알림 설정', go: () => { openSettings(); $('setNotifyTitle').scrollIntoView({block:'start'}); } },
  { k: 'news', t: '오늘의 뉴스', go: () => menuThen(() => window.newsOpen()) },
  { k: 'shield', t: '캐디 보험', page: 'ins' },
  { k: 'rules', t: '근무 수칙', page: 'rule' },
  { k: 'goal', t: '이번 달 목표', go: () => goSettle(() => lgwOpen()) },
  { k: 'chart', t: '수익 분석', go: () => goSettle(() => { const r = $('lgAnalysisRow'); if (r) r.click(); }) },
  { k: 'doc', t: '정산서', go: () => goSettle(() => scrollToCard('lgDocSeg',68)) },
  { k: 'receipt', t: '지출 등록', go: () => goSettle(() => lgOpenExpenseToday()) },
  { k: 'ask', t: '근무 신청', go: () => menuGoView('request') },
  { k: 'trophy', t: '업적', go: () => gwOpen() },
  // ★설정은 바로가기 맨 끝 — 따로 오른쪽 위에 두면 아이콘이 두 갈래로 흩어진다(12/15 사용자 지시)
  { k: 'gear', t: '설정', go: () => openSettings() },
];

// 새 지출은 정렬과 무관하게 조회 월의 마지막 입력 가능일에 열고, 날짜 변경을 허용한다.
async function lgOpenExpenseToday(inMonth=false) {
  const now = new Date();
  if (!inMonth && (lgYear!==now.getFullYear() || lgMonth!==now.getMonth()+1)) {
    await lbPick(now.getFullYear(),now.getMonth()+1,true);
    if(lgYear!==now.getFullYear()||lgMonth!==now.getMonth()+1)return;
  }
  if(lgOpenDate)lgCommitTip(lgOpenDate);
  await lgFlushTips();
  lgFilter='all';
  const iso=lgBuildEntries().at(-1)?.date;
  if(!iso)return;
  lgOpenDate=iso;
  lgExpForm={date:iso,category:'',amount:'',vendor:'',method:'',freeDate:true};
  renderLgList();
  setTimeout(() => {
    const el = $('lgeAmt')?.closest('.xform');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, 80);
}

// ★테스터인가 — 이 판단은 한 곳에서만 한다. 여기저기 흩어놓으면 한 군데만 빠져도 실제 회원 화면에 샌다.
function isTesterRole() { return !!(meState && meState.user && meState.user.role === 'tester'); }
// 회원 목록 한 번 받아 캐시(선택기·전환 카드가 같이 쓴다).
let _testerMembers = [];
async function testerMembers() {
  if (_testerMembers.length) return _testerMembers;
  if (!isTesterRole()) return [];
  try {
    const j = await (await fetch('/api/tester/members')).json();
    _testerMembers = (j && j.members) || [];
  } catch { /* 무해 — 못 받으면 빈 목록 */ }
  return _testerMembers;
}
// ★테스터 전용 — 메뉴의 '배치표로 보는 회원' 전환 카드.
//  로그인한 사람(위 이름줄)과 보고 있는 회원을 나눠 보여준다. 시연에서 둘을 헷갈리지 않게.
//  ★잠금 ② — 메뉴를 열 때마다 role을 다시 본다. 테스터가 아니면 즉시 숨기고 끝낸다.
async function renderTesterSwap() {
  const el = $('mnuSwap'); if (!el) return;
  if (!isTesterRole()) { el.hidden = true; return; }   // 실제 회원·관리자에겐 여기서 끝
  el.hidden = false;
  const who = $('mnuSwapWho'); if (!who) return;
  if (!testerAsMember) {
    who.innerHTML = '내 계정<em>고르면 그 회원 배치표로 보여요</em>';
    return;
  }
  // 이름은 방금 읽은 배치표 주인이 가장 정확하다. 없으면 목록에서 찾는다.
  const list = await testerMembers();
  const m = list.find((x) => String(x.id) === String(testerAsMember));
  const name = _boardOwnerName || (m && m.name) || '회원';
  // 부·순번은 지금 화면이 보고 있는 그 근무에서 그대로 가져온다(따로 세지 않는다).
  let sub = m ? (m.part + '부') : '';
  const t = lastToday;
  if (t && Array.isArray(t.rounds)) {
    const work = t.rounds.filter((r) => r && r.kind === 'work');
    const pr = work.find((r) => String(r.part) === String(t.primaryPart)) || work[0];
    if (pr) sub = buName(pr.part) + (Number(pr.myPosition) > 0 ? ' · 순번 ' + pr.myPosition + '번' : '');
  }
  who.innerHTML = esc(name) + (sub ? '<em>' + esc(sub) + '</em>' : '');
}
const menuGroups = [
  ['바로가기', ['board','brief','calc','bpcalc']],
  ['근무 관리', ['ask','journal','cart','rules']],
  ['수익과 지출', ['chart','receipt','goal','doc'], 'settle'],
  ['도움과 설정', ['news','buddy','shield','notify','gear','trophy']],
];
const menuWords = {
  board:'가배치 본배치 순번 티오프 시간순 스페어', brief:'오늘 내일 날씨 출발 백대기 브리핑',
  calc:'내일 확률 가능성 예측', bpcalc:'배치표 계산기 시뮬레이션',
  ask:'휴무 휴가 병가 조출 후출 찾근 프리 지원', journal:'기록 달력 메모 근무일지',
  rules:'규정 규칙 벌당 당번 대바 매뉴얼', cart:'카트 클럽 사진 전후 비교 체크리스트',
  settle:'정산 장부 수입 캐디피 팁', chart:'통계 그래프 수입', goal:'수익 수입 목표',
  doc:'PDF 다운로드 출력 내보내기', receipt:'비용 경비 영수증', buddy:'비서 AI 채팅 상담 에이전트',
  news:'소식 언론 기사 헤드라인 세금 제도', shield:'산재 보상', notify:'푸시 출발 티오프', gear:'내 정보 관리 계정 이름 출퇴근 로그아웃',
};
const menuText = s => s.toLowerCase().replace(/\s+/g,'');
function renderMenu() {
  const p = meState?.profile || {};
  $('mnuName').textContent = p.boardName || '회원';
  $('mnuTag').textContent = isTesterRole() ? '체험 계정 전환' : '내 정보 관리';
  renderTesterSwap();
  // Preserve the registry indices used by Didi and the forecast module.
  const items = new Map(MENU_ITEMS.map((x,i)=>[x.k,{...x,i}]));
  if(trophyLocked()) items.delete('trophy');
  const button = (key,quick=false) => {
    const x=items.get(key);
    if(!x)return '';
    items.delete(key);
    const name=key==='bpcalc'?'계산기':x.t;
    const disabled=x.off?' aria-disabled="true" aria-label="'+esc(x.t+' — '+x.off+' 중')+'"':'';
    const arrow=key==='settle'?'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3 5 5-5 5"/></svg>':'';
    const art='<span class="g"><svg viewBox="0 0 '+(quick?'32 32':'24 24')+'" aria-hidden="true">'+(MENU_ICONS[key]||'')+'</svg>'+
      (x.off?'<span class="bg">'+esc(x.off)+'</span>':'')+'</span>';
    const label='<span class="lb">'+esc(name)+'</span>';
    return '<button type="button" class="mnu-q'+(x.off?' off':'')+'" data-i="'+x.i+'" data-key="'+esc(key)+'"'+disabled+'>'+
      art+label+arrow+'</button>';
  };
  const group = (title,keys,more,quick) => {
    const buttons=keys.map(key=>button(key,quick)).join('');
    const heading=quick?'':'<div class="mnu-line"><h3>'+title+'</h3>'+(more?button(more):'')+'</div>';
    return '<section class="mnu-section'+(quick?' mnu-top':'')+'" aria-label="'+title+'">'+heading+
      '<div class="mnu-options">'+buttons+'</div></section>';
  };
  let html=menuGroups.map(([title,keys,more],i)=>group(title,keys,more,i===0)).join('');
  if(items.size) html+=group('기타',[...items.keys()]);
  $('mnuGrid').innerHTML=html;
  filterMenu();
}
function filterMenu(){
  const q=menuText($('mnuQuery').value);
  let count=0;
  for(const group of $('mnuGrid').children){
    let hits=0;
    for(const b of group.querySelectorAll('.mnu-q')){
      const x=MENU_ITEMS[Number(b.dataset.i)];
      b.hidden=!!q&&!menuText(x.t+' '+(menuWords[x.k]||'')).includes(q);
      if(!b.hidden)hits++;
    }
    group.hidden=!hits;
    count+=hits;
  }
  $('mnuGrid').classList.toggle('matches',!!q);
  $('mnuResults').hidden=!q||!count;
  $('mnuResults').textContent='검색 결과 '+count+'개';
  $('mnuEmpty').hidden=!!count;
}
function menuSearch(on){
  $('menuOv').classList.toggle('finding',on);
  $('mnuFind').setAttribute('aria-expanded',String(on));
  $('mnuSearch').hidden=!on;
  $('mnuQuery').value='';
  filterMenu();
  $('menuOv').querySelector('.mnu-sc').scrollTop=0;
  (on?$('mnuQuery'):$('mnuFind')).focus({preventScroll:true});
}

/* ── 하위 페이지 본문 ──
   ★캐디 보험: 사장님이 준 도메인 지식 그대로. 이 페이지의 원칙은 하나 —
    산재를 '가입할까 말까'로 묻지 않는다. 예/아니오 토글로 두면 캐디가 자기 권리를 스스로 접게 된다.
    캐디는 이미 법적 적용 대상이고, 문제는 '가입 여부'가 아니라 '어떻게 청구하느냐'다. */
const MENU_PAGES = {
  ins: {
    t: '캐디 보험',
    html: `
      <div class="mpg-lead">
        <b>산재보험은 고르는 상품이 아닙니다.<br>이미 적용받고 있습니다.</b>
        <p>골프장이 신고를 안 했더라도, 일하다 다쳤다면 <b>본인이 근로복지공단에 직접 신청</b>할 수 있습니다.
           가입 여부를 확인하느라 시간을 보낼 이유가 없습니다.</p>
      </div>

      <div class="mpg-h">왜 그런가</div>
      <div class="mpg-c">
        <h5>법이 캐디를 "근로자로 본다"고 못 박아 뒀습니다</h5>
        <p>캐디는 근로기준법상 근로자는 아닙니다(노무제공자). 그런데 <b>산재보험법은 별도로 "근로자로 본다"</b>고
           규정합니다. 그래서 산재 영역에서만큼은 일반 근로자와 똑같이 보호받습니다.</p>
        <p>2021년 7월부터 특고는 원칙적으로 의무가입이 됐고, 2023년 7월 개정으로 '노무제공자'로 다시 정의되면서
           전속성 요건도 없어졌습니다.</p>
      </div>
      <div class="mpg-c">
        <h5>골프장이 미가입이면 내가 손해인가</h5>
        <p><b>아닙니다.</b> 공단이 먼저 요양급여·휴업급여를 지급하고, 그 뒤에 사업주에게 청구합니다.
           미가입 상태에서 재해가 나면 골프장이 지급액의 50%와 과태료, 밀린 보험료를 부담합니다.</p>
        <p>캐디가 손해 보는 구조가 아닙니다. 신청을 망설일 이유로 삼지 마세요.</p>
      </div>

      <div class="mpg-h">다쳤다면 — 무엇부터</div>
      <div class="mpg-c">
        <p style="margin-bottom:13px">미가입 상태라면 <b>"업무 중에 다쳤다"는 것을 내가 보여야 하는 부담</b>이 큽니다.
           기억은 흐려지고 기록은 지워지니, 다친 그날 모아두는 게 가장 확실합니다.</p>
        <ol class="mpg-steps">
          <li><b>그날 배정 기록</b> — 몇 부 몇 번, 어느 팀이었는지. 앱의 그날 화면을 캡처해 두면 됩니다.</li>
          <li><b>같이 있던 사람</b> — 동료·마샬 등 상황을 본 사람의 진술.</li>
          <li><b>경위서</b> — 몇 시에 어디서 무엇을 하다 어떻게 다쳤는지, 짧아도 구체적으로.</li>
          <li><b>진단서</b> — 병원에서 받은 진단명과 소견.</li>
          <li><b>공제 내역</b> — 캐디피에서 무엇이 얼마나 빠졌는지 캡처.</li>
        </ol>
      </div>

      <div class="mpg-h">돈 문제</div>
      <div class="mpg-c">
        <h5>병원비</h5>
        <p>산재로 승인되면 공단이 병원과 직접 정산합니다. 내가 영수증을 챙겨 필요경비로 넣을 일이 줄어듭니다.</p>
        <p>본인부담분은 <b>사업에 쓴 치료비가 아니라</b> 개인 의료비입니다. 필요경비가 아니라
           종합소득세 <b>의료비 세액공제</b>로 처리하세요.</p>
      </div>
      <div class="mpg-c">
        <h5>다른 보험과 겹치나</h5>
        <p><b>실손</b>은 원칙적으로 중복 청구가 안 됩니다(비급여 부분만 따로).
           <b>정액형</b>(진단비·수술비·입원일당)은 산재와 별개로 받을 수 있습니다.</p>
      </div>
      <div class="mpg-c">
        <h5>보험료는 누가 내나</h5>
        <p>산재보험료는 <b>사업주 부담</b>입니다. 내 월 비용에 넣어 계산하지 마세요.</p>
      </div>

      <p class="mpg-note">이 내용은 제도의 큰 줄기입니다. 실제 신청은 사안마다 다르니
        근로복지공단(1588-0075)에 확인하세요.</p>`,
  },
  rule: { t: '근무 수칙', html: '<div id="rulesHost"></div>' },
};
let mpgPushed = false, releaseRules = null;
function openMenuPage(key) {
  DidiWait.cancel();
  const p = MENU_PAGES[key]; if (!p) return;
  releaseRules?.(); releaseRules = null;
  $('mpgOv').classList.toggle('rulesPage', key === 'rule');
  $('mpgTitle').textContent = p.t;
  $('mpgBody').innerHTML = p.html;
  if (key === 'rule') {
    if (window.WorkRules) releaseRules = window.WorkRules.mount($('rulesHost'));
    else $('rulesHost').textContent = '수칙 화면을 불러오지 못했어요. 앱을 새로고침해 주세요.';
  }
  $('mpgBody').scrollTop = 0;
  const el = $('mpgOv');
  el.hidden = false;
  void el.offsetWidth;
  el.classList.add('on');
  if (!(history.state && history.state.mpg)) { history.pushState({ mpg: 1 }, ''); mpgPushed = true; }
}
function closeMenuPageUI() {
  DidiWait.cancel();
  releaseRules?.(); releaseRules = null;
  const el = $('mpgOv');
  el.classList.remove('on');
  setTimeout(() => { if (!el.classList.contains('on')) el.hidden = true; }, 280);
}
function closeMenuPage() {
  closeMenuPageUI();
  if (mpgPushed && history.state && history.state.mpg) { mpgPushed = false; history.back(); }
}
let menuPushed = false;
function menuOpen() {
  if (!(meState && meState.authed)) return;      // 로그인 전에는 열지 않음
  renderMenu();
  const el = $('menuOv');
  el.hidden = false;
  void el.offsetWidth;                            // 리플로우 → 페이드인 재생 보장
  el.classList.add('on');
  menuSearch(false);
  if (!(history.state && history.state.mnu)) { history.pushState({ mnu: 1 }, ''); menuPushed = true; }
}
function menuCloseUI() {                          // 화면만 닫기(히스토리 조작 없음) — popstate에서 호출
  const el = $('menuOv');
  el.classList.remove('on');
  setTimeout(() => { if (!el.classList.contains('on')) el.hidden = true; }, 220);
}
function menuClose() {                            // 사용자가 닫기 → 쌓아둔 히스토리 정리
  menuCloseUI();
  if (menuPushed && history.state && history.state.mnu) { menuPushed = false; history.back(); }
}
// ★메뉴에서 다른 팝업으로 넘어갈 때는 메뉴가 쌓아둔 히스토리를 먼저 되감고, 그 popstate가
//  도착한 뒤에 다음 팝업을 연다.
//  (2026-08-29: 테스터가 회원을 한 번 고르면 다시는 못 바꾸던 원인이 여기였다.
//   menuClose()의 history.back()은 '나중에 처리되는' 일이라, 그 전에 팝업이 pushState를 하면
//   되감기가 한 칸 밀려 방금 연 팝업을 되감는다. 팝업은 열리자마자 자기 것도 아닌 popstate를
//   맞고 그 자리에서 닫힌다 — 눌러도 아무 일이 안 일어나는 것처럼 보인다.
//   테스터의 회원 선택기는 진입 직후 자동으로 한 번 열리므로, 그 한 번만 되고 그 뒤로 막혔다.)
function menuThen(fn) {
  if (!(menuPushed && history.state && history.state.mnu)) { menuClose(); fn(); return; }
  menuPushed = false;
  let done = false;
  const go = () => { if (done) return; done = true; window.removeEventListener('popstate', once); fn(); };
  const once = () => go();
  window.addEventListener('popstate', once);
  menuCloseUI();
  history.back();
  setTimeout(go, 250);   // 되감기가 안 오는 경우(되돌아갈 칸이 없음)에도 버튼이 죽지 않게
}
function initMenu() {
  const mb = $('menuBtn'); if (mb) mb.onclick = menuOpen;
  $('mnuClose').onclick = () => $('mnuSearch').hidden ? menuClose() : menuSearch(false);
  $('mnuFind').onclick = () => menuSearch(true);
  $('mnuCancel').onclick = () => menuSearch(false);
  $('mnuQuery').oninput = () => {
    filterMenu();
    $('menuOv').querySelector('.mnu-sc').scrollTop=0;
  };
  $('mnuQuery').onkeydown = e => {
    if (e.isComposing) return;
    if (e.key === 'Escape') { e.preventDefault(); menuSearch(false); }
    if (e.key === 'Enter') {
      const hits = $('mnuGrid').querySelectorAll('.mnu-q:not([hidden]):not(.off)');
      if (hits.length === 1) hits[0].click(); else e.target.blur();
    }
  };
  $('mnuBuddy').onclick = () => menuGoView('didi');
  // ★이름줄·바로가기의 '설정' 둘 다 설정으로 간다. 설정은 메뉴 위로 밀려 들어오고, 뒤로가기면 메뉴로 돌아온다.
  //  테스터는 예전처럼 이름줄이 '보는 회원 고르기'를 연다(테스터의 내 정보는 고칠 일이 없다).
  $('mnuWho').onclick = () => { if (isTesterRole()) menuThen(openAccount); else openSettings(); };
  // ★잠금 ③ — 숨겨져 있어도 눌린 척할 수 있다. 테스터가 아니면 아무 일도 일어나지 않는다.
  $('mnuSwap').onclick = () => { if (!isTesterRole()) return; menuThen(openTesterPicker); };
  initSettings();
  $('mnuGrid').onclick = (e) => {
    const b = e.target.closest('.mnu-q'); if (!b) return;
    const it = MENU_ITEMS[Number(b.dataset.i)];
    if (!it) return;
    if (it.off) return;                            // 아직 화면이 없는 것 — 눌러도 아무 데도 안 간다
    if (it.page) openMenuPage(it.page);
    else if (typeof it.go === 'function') it.go();
  };
  $('mpgBack').onclick = closeMenuPage;
  // 폰 뒤로가기: 하위 페이지가 열려 있으면 그것부터, 아니면 메뉴를 닫는다(앱은 안 나감).
  window.addEventListener('popstate', () => {
    if (!$('txEdOv').hidden && $('txEdOv').classList.contains('on')) {
      // 폰 뒤로가기로 나가려는데 안 저장한 게 있으면 — 화면을 그대로 두고(기록 다시 쌓기) 한 번 묻는다
      if (txDirty()) { history.pushState({ set: 1, tx: 1, txed: 1 }, ''); $('txConfirm').hidden = false; return; }
      $('txConfirm').hidden = true; txSlideOut($('txEdOv')); return;
    }
    if (!$('txOv').hidden && $('txOv').classList.contains('on')) { txSlideOut($('txOv')); return; }
    if ($('setPanel').open) { $('setPanel').close(); return; }
    if (!$('setOv').hidden) { setPushed = false; closeSettingsUI(); return; }
    if (!$('mpgOv').hidden) { mpgPushed = false; closeMenuPageUI(); return; }
    if (!$('menuOv').hidden) { menuPushed = false; menuCloseUI(); }
  });
}

/* 설정에서 쓰는 예시 시각은 실배치와 분리한다. 알림 문구 예시도 같은 시각을 쓴다. */
let setPushed = false, _setBase = null, setSaving = false;
const SET_EXAMPLE = { tee: 485, arrive: 425, standby: 435 };
const SET_PREF_DEF = { leaveBefore: 10, teeBefore: 15 };
function setPrefs() { return Object.assign({}, SET_PREF_DEF, meState?.prefs || {}); }
function exampleClock(min) {
  return [Math.floor(min / 60), min % 60].map(n => String(n).padStart(2,'0')).join(':');
}
function exampleDeparture() {
  const commute = Number(meState?.profile?.commuteMin);
  return commute > 0 ? SET_EXAMPLE.arrive - commute : null;
}
function alarmGap(min) { return min ? min + '분 전' : '안 받음'; }
const reminderTypes = {
  leave: { label:'출발', key:'leaveBefore', times:[0,10,20,30], host:'setLeave' },
  tee: { label:'티오프', key:'teeBefore', times:[0,10,15,30], host:'setTee' }
};
function setFormVals() {
  return { boardName:$('setName').value.trim(), commuteMin:Number($('setCommute').value) || 0 };
}
function fillSettings() {
  const p = meState?.profile || {};
  $('setName').value = p.boardName || '';
  $('setCommute').value = p.commuteMin || '';
  _setBase = setFormVals();
  $('setWho').textContent = p.boardName || '이름 등록';
  $('stCommute').textContent = p.commuteMin ? p.commuteMin+'분' : '시간 설정';
}
function setRefreshSave() {
  const v = setFormVals();
  const dirty = v.boardName !== _setBase.boardName || v.commuteMin !== _setBase.commuteMin;
  $('setSave').disabled = $('setUndo').disabled = !dirty || setSaving;
  const d = SET_EXAMPLE.arrive - v.commuteMin, gap=Number(setPrefs().leaveBefore);
  $('stPreview').textContent = !$('stCommuteField').hidden && Number.isInteger(v.commuteMin) && v.commuteMin > 0 && v.commuteMin <= 300
    ? '예시 · '+exampleClock(d)+' 출발'+(gap?' / '+exampleClock(d-gap)+' 알림':'') : '';
}
function renderSetPrefs() {
  const p=setPrefs(), depart=exampleDeparture();
  const leave=Number(p.leaveBefore), tee=Number(p.teeBefore);
  $('stDepart').textContent=depart==null?'출근 시간 필요':'출발 '+exampleClock(depart);
  $('stLeaveAt').textContent=!leave?'꺼짐':depart==null?'—':exampleClock(depart-leave);
  $('stLeaveGap').textContent=alarmGap(leave);
  $('stTeeAt').textContent=tee?exampleClock(SET_EXAMPLE.tee-tee):'꺼짐';
  $('stTeeGap').textContent=alarmGap(tee);
  if (!$('txOv').hidden) renderTxList();
}
function settingsMessage(title,hint,block) {
  $('stTitle').textContent=title;
  $('stHint').textContent=hint;
  $('setErr').textContent='';
  for (const id of ['setLeave','setTee','stForm','setConfirm','stDone','stReload','stExit']) $(id).hidden=id!==block;
}
function showSettingsPanel(mode) {
  const el=$('setPanel');
  if (el.open || setSaving) return;
  if (mode==='name'||mode==='commute') {
    if(isTesterRole())return;
    fillSettings();
    $('stNameField').hidden=mode!=='name' && !!_setBase.boardName;
    $('stCommuteField').hidden=mode!=='commute' && !!_setBase.commuteMin;
    settingsMessage(mode==='name'?'배치표 이름':'출근 소요 시간',
      mode==='name'?'배치표와 이름이 같아야 내 순번을 찾을 수 있어요.':'집에서 골프장까지 걸리는 시간을 입력해 주세요.','stForm');
    setRefreshSave();
  } else if (mode==='leave'||mode==='tee') {
    const item=reminderTypes[mode], target=mode==='leave'?exampleDeparture():SET_EXAMPLE.tee;
    const current=Number(setPrefs()[item.key]);
    const hint=target==null?'출근 소요 시간을 등록하면 예시 시각을 볼 수 있어요.':'예시 · '+exampleClock(target)+' '+item.label;
    settingsMessage(item.label+' 미리 알림',hint,item.host);
    $(item.host).innerHTML=item.times.map(min=>{
      const at=min && target!=null?exampleClock(target-min)+' 알림':'';
      return '<button type="button" class="st-choice" data-v="'+min+'" aria-pressed="'+(min===current)+'">'+alarmGap(min)+'<small>'+at+'</small><svg aria-hidden="true" class="st-icon st-tick" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.65" aria-hidden="true"><path d="m5 12 5 5 10-11"/></svg></button>';
    }).join('');
  } else if (mode==='status') {
    settingsMessage('근무 알림 · '+$('setNotiPill').textContent,$('setNotiMsg').textContent ||
      ($('setNotiPill').classList.contains('on')?'‘안 받음’을 선택해도 출발 시각과 도착 알림은 계속 받아요.':'이 기기에서는 근무 알림을 받을 수 없어요.'),'stDone');
  } else if (mode==='reload') {
    settingsMessage('앱을 새로 받을까요?',(APP_BUILD?'현재 버전 '+String(APP_BUILD).slice(0,7)+' · ':'')+'화면 파일을 다시 받아 앱을 새로고침해요.','stReload');
  } else if (mode==='exit') {
    settingsMessage('로그아웃할까요?','이 기기에서 다시 이용하려면 로그인해야 해요.','stExit');
  } else return;
  el.showModal();
  el.scrollTop=0;
  history.pushState({set:1,setPanel:1},'');
  if(mode==='name'||mode==='commute') $(mode==='name'?'setName':'setCommute').focus();
  else el.querySelector('.st-options:not([hidden]) [aria-pressed="true"]')?.focus();
}
function dismissSettingsPanel() {
  if(!$('setPanel').open || setSaving)return;
  if(history.state?.setPanel)history.back();
  else $('setPanel').close();
}
async function saveSetPref(key,v) {
  const before=setPrefs()[key];
  if(Number(before)===v)return;
  const member=meState;
  member.prefs={...member.prefs,[key]:v};
  renderSetPrefs();
  $('setErr2').textContent='';
  $('setLeaveBtn').disabled=$('setTeeBtn').disabled=true;
  try {
    const r=await postJSON('/api/prefs',{[key]:v});
    if(!r?.ok)throw new Error(r?.error || '');
    if(member!==meState)return;
    // Only merge this choice. Other preferences can be edited independently.
    member.prefs[key]=r.prefs?.[key] ?? v;
  } catch(e) {
    if(member!==meState)return;
    member.prefs[key]=before;
    $('setErr2').textContent=e.message || '저장하지 못했어요. 잠시 뒤 다시 눌러 주세요.';
  } finally {
    $('setLeaveBtn').disabled=$('setTeeBtn').disabled=false;
    if(member===meState)renderSetPrefs();
  }
  if(key==='leaveBefore' && lastToday)renderToday(lastToday);
}
/* ── 알림 문구 수정 — 근무 날 시간 맞춰 오는 네 가지(곧 출발·출발 시간·도착·곧 티오프)와 배치표 소식 둘을 내 말로 ──
   ★배치표 소식은 근무 배정·티오프 변경 둘만(12/17 사용자). 첫 줄만 바뀌고, 그 밑 티오프·백대기·도착·출발 줄은
    늘 그대로 붙는다(내용이 정확해야 해서). 휴무·스페어 같은 다른 소식은 손대지 않는다.
   ★제목(곧 출발 등)은 그대로 두고 본문만 바꾼다 — 잠금 화면에서 무슨 알림인지 한눈에 알아야 한다.
   ★[출발 시각] 같은 자리는 보낼 때 그날 값으로 채운다(서버가 같은 표를 쓴다). 읽히는 말로 둔다.
   ★'기본'으로 두면 아무것도 저장하지 않는다 — 나중에 기본 문구를 다듬으면 그대로 따라온다. */
const SET_TX = [
  { k: 'leave10', name: '곧 출발 알림', title: '곧 출발', min: 'leaveBefore', toks: ['이름', '몇 분', '출발 시각', '티오프 시각'], pre: [
    ['기본', '[이름]님, [몇 분]분 뒤 [출발 시각] 출발입니다. 준비해주세요.'],
    ['짧게', '[몇 분]분 뒤 출발 ([출발 시각])'],
    ['부드럽게', '[이름]님, 곧 나설 시간이에요. [출발 시각]에 출발해요.'] ] },
  { k: 'leave', name: '출발 시간 알림', title: '출발 시간', toks: ['이름', '출발 시각', '도착 시각', '티오프 시각'], pre: [
    ['기본', '[이름]님, 지금 출발하세요. 도착 [도착 시각] · 티오프 [티오프 시각].'],
    ['짧게', '지금 출발 · 티오프 [티오프 시각]'],
    ['부드럽게', '[이름]님, 이제 나설 시간이에요. 조심히 운전하세요.'] ] },
  { k: 'arrive', name: '도착 알림', title: '도착·백대기', toks: ['이름', '도착 시각', '백대기 시각', '티오프 시각'], pre: [
    ['기본', '[이름]님, 골프장 도착 시간입니다. 백대기 [백대기 시각]까지 준비해주세요.'],
    ['짧게', '도착 · 백대기 [백대기 시각]'],
    ['부드럽게', '[이름]님, 잘 도착했나요? [백대기 시각]까지 천천히 준비해요.'] ] },
  { k: 'tee', name: '곧 티오프 알림', title: '곧 티오프', min: 'teeBefore', toks: ['이름', '몇 분', '티오프 시각'], pre: [
    ['기본', '[이름]님, [몇 분]분 뒤 [티오프 시각] 티오프입니다. 코스로 이동해주세요.'],
    ['짧게', '[몇 분]분 뒤 티오프 ([티오프 시각])'],
    ['부드럽게', '[이름]님, 곧 티오프예요. 오늘 라운드도 힘내요.'] ] },
  { k: 'work', grp: 'b', name: '근무 배정 알림', title: '근무 배정', sub: '새 배치표가 올라왔을 때', line: true, pre: [
    ['기본', '[이름]님, [날짜] 근무 배정됐어요!'],
    ['짧게', '[날짜] [부] 근무 · 티오프 [티오프 시각] [코스]'],
    ['부드럽게', '[이름]님, [날짜] [부] 근무가 잡혔어요. 미리 준비해 두세요.'] ] },
  { k: 'teechg', grp: 'b', name: '티오프 변경 알림', title: '티오프 변경', sub: '당일 변동으로 시간이 바뀌었을 때', line: true, pre: [
    ['기본', '[날짜] [부] 티오프가 [이전 티오프] → [티오프 시각] [코스](으)로 바뀌었습니다.'],
    ['짧게', '티오프 변경 [이전 티오프] → [티오프 시각] [코스]'],
    ['부드럽게', '[이름]님, 티오프 시간이 바뀌었어요. [이전 티오프] → [티오프 시각] [코스]'] ] },
  { k: 'settle', grp: 'c', name: '수익 기록 알림', title: '오늘 수익이 자동 기록되었습니다', ptitle: true, sub: '그날 근무를 마쳐 일당이 정산에 들어갔을 때', pre: [
    ['기본', '[부] [금액] — 정확하게 기재되었는지 확인하세요.'],
    ['짧게', '오늘 [부] [금액] 기록'],
    ['부드럽게', '[이름]님, 오늘도 수고했어요. [부] [금액] 기록했어요. 맞는지 한 번 봐 주세요.'] ] },
];
// 배치표 소식 밑에 늘 붙는 시간 줄 — 고른 문구와 상관없이 그대로 온다(보기용 시각).
function settingsExampleLine() {
  const depart=exampleDeparture();
  return '티오프 08:05 (OUT코스) · 백대기 07:15 · 도착 07:05'+(depart==null?'':' · 집에서 '+exampleClock(depart)+' 출발');
}
const SET_TX_RE = /\[(이름|몇 분|출발 시각|도착 시각|백대기 시각|티오프 시각|날짜|부|이전 티오프|코스|금액)\]/g;
let _txCur = null, _txSel = 0, _txBase = '', _txOkT = 0;
function setTxMine(k) { const t = (setPrefs().texts || {})[k]; return typeof t === 'string' && t.trim() ? t : null; }
function setTxText(it) { return setTxMine(it.k) || it.pre[0][1]; }
function setTxFill(t, it) {
  const p = setPrefs(), nm = ((meState && meState.profile) || {}).boardName || '회원';
  const v = { '이름': nm, '몇 분': it.min ? String(p[it.min] || SET_PREF_DEF[it.min]) : '', '출발 시각': exampleDeparture()==null?'[출발 시각]':exampleClock(exampleDeparture()), '도착 시각': exampleClock(SET_EXAMPLE.arrive), '백대기 시각': exampleClock(SET_EXAMPLE.standby), '티오프 시각': exampleClock(SET_EXAMPLE.tee),
    '날짜': it.k === 'work' ? '내일' : '오늘', '부': setTxPart().trim() || '3부', '이전 티오프': '07:58', '코스': 'OUT', '금액': '14만원' };
  return String(t).replace(SET_TX_RE, (m, x) => v[x]);
}
function renderSetTxRow() {
  const n = SET_TX.filter((it) => setTxMine(it.k)).length;
  const v = $('setTxV'); v.textContent = n ? n + '개 바꿈' : '기본'; v.classList.toggle('base', !n);
}
function renderTxList() {
  const p = setPrefs();
  const row = (it, i) => {
    const off = it.min && Number(p[it.min]) === 0;     // 미리 알림을 '안 받음'으로 둔 것 — 고쳐도 오지 않는다
    return `<button class="set-r tx-it${off ? ' tx-off' : ''}" type="button" data-i="${i}">
      <span class="set-l"><span class="k">${esc(it.name)}${off ? '<em class="tx-offt">안 받음</em>' : (setTxMine(it.k) ? '<em class="tx-mine">내 문구</em>' : '')}</span>
        ${it.sub ? `<span class="tx-sub">${esc(it.sub)}</span>` : ''}<span class="tx-cur">${esc(setTxFill(setTxText(it), it))}</span></span>
      <span class="tx-go">수정<svg class="set-chev" viewBox="0 0 24 24" aria-hidden="true"><polyline points="9 6 15 12 9 18"/></svg></span></button>`;
  };
  const grp = (g) => SET_TX.map((it, i) => (it.grp === g ? row(it, i) : '')).join('');
  $('txList').innerHTML = `<div class="set-h">근무 날 알림</div><div class="set-c">${grp(undefined)}</div>`
    + `<div class="set-h">배치표 소식</div><div class="set-c">${grp('b')}</div>`
    + '<p class="tx-note">배치표 소식은 첫 줄만 바뀌어요. 티오프·백대기·도착·출발 시간 줄은 그대로 함께 와요.</p>'
    + `<div class="set-h">정산 소식</div><div class="set-c">${grp('c')}</div>`;
}
function txSlideIn(el, st) {
  el.querySelector('.mpg-sc').scrollTop = 0;
  el.hidden = false; void el.offsetWidth; el.classList.add('on');
  history.pushState(st, '');
}
function txSlideOut(el) { el.classList.remove('on'); setTimeout(() => { if (!el.classList.contains('on')) el.hidden = true; }, 280); }
function openTxList() { renderTxList(); txSlideIn($('txOv'), { set: 1, tx: 1 }); }
// 뒤로 — 쌓아 둔 기록이 있으면 뒤로가기에 맡긴다(popstate가 닫는다). 먼저 닫고 뒤로가면 한 칸 더 닫힌다.
function closeTxList() { if (history.state && history.state.tx && !history.state.txed) history.back(); else txSlideOut($('txOv')); }
function closeTxEd() { if (history.state && history.state.txed) history.back(); else txSlideOut($('txEdOv')); }
// 고른 문구를 저장하지 않았는가 — 저장 단추가 떠 있는 상태와 같은 뜻
function txDirty() { if (!_txCur || $('txBar').classList.contains('ok')) return false; const t = txNow(); return !!t && t !== _txBase; }
// 뒤로(화면 단추·폰 뒤로가기) — 안 저장한 게 있으면 한 번 묻는다
function leaveTxEd() { if (txDirty()) { $('txConfirm').hidden = false; $('txCfSave').focus(); return; } closeTxEd(); }
function setTxPart() {
  const pf = (meState && meState.profile) || {};
  const pt = pf.caddieType === 'part3' ? '3' : String(pf.part || '');
  return pt === '1' ? '1부(조출) ' : (pt ? pt + '부 ' : '');
}
function txNow() { return _txCur.pre[_txSel][1]; }
function renderTxEd() {
  const it = _txCur;
  $('txOpts').querySelectorAll('.tx-op').forEach((b) => b.setAttribute('aria-checked', String(Number(b.dataset.j) === _txSel)));
  const t = txNow();
  $('txPvT').textContent = it.ptitle ? it.title : setTxPart() + it.title;   // 정산 알림 제목엔 부가 안 붙는다   // 실제 폰에는 '3부 곧 출발'처럼 부가 앞에 붙는다
  $('txPvB').textContent = setTxFill(t, it) + (it.line ? '\n' + settingsExampleLine() : '');
  const bar = $('txBar'), b = $('txSave');
  clearTimeout(_txOkT); bar.classList.remove('ok'); b.textContent = '저장'; b.disabled = false;
  bar.hidden = t === _txBase;
}
function openTxEd(i) {
  const it = _txCur = SET_TX[i];
  $('txEdT').textContent = it.name + ' 수정';
  _txBase = setTxText(it);
  const j = it.pre.findIndex((x) => x[1] === _txBase);
  _txSel = j >= 0 ? j : 0;      // 고르는 문구에 없는 옛 문구면 '기본'이 골라져 있다(저장하면 기본으로)
  $('txOpts').innerHTML = it.pre.map((x, j) =>
    `<div class="set-r tx-op" role="radio" tabindex="0" data-j="${j}"><span class="tx-rd"></span><span class="set-l"><span class="k">${esc(x[0])}</span><span class="d">${esc(setTxFill(x[1], it))}</span></span></div>`).join('');
  $('txErr').textContent = '';
  $('txConfirm').hidden = true;
  renderTxEd();
  txSlideIn($('txEdOv'), { set: 1, tx: 1, txed: 1 });
}
function pickTxOpt(j) {
  _txSel = j; $('txErr').textContent = '';
  renderTxEd();
}
async function saveTx() {
  const it = _txCur; if (!it) return;
  const t = txNow();
  const send = t === it.pre[0][1] ? null : t;     // 기본과 같으면 저장하지 않는다(기본을 따라가게)
  const bar = $('txBar'), b = $('txSave'); b.disabled = true; b.textContent = '저장하는 중';
  try {
    const r = await postJSON('/api/prefs', { texts: { [it.k]: send } });
    if (!r || !r.ok) throw new Error((r && r.error) || '저장하지 못했어요. 잠시 뒤 다시 눌러 주세요.');
    meState.prefs = r.prefs || meState.prefs;
    _txBase = t;
    renderSetTxRow(); renderTxList();
    bar.classList.add('ok'); b.textContent = '저장했어요';
    _txOkT = setTimeout(() => { bar.hidden = true; bar.classList.remove('ok'); closeTxEd(); }, 900);   // 보여 주고 목록으로
  } catch (e) { $('txErr').textContent = e.message || '저장하지 못했어요.'; b.disabled = false; b.textContent = '저장'; }
}
function initSetTx() {
  $('setTxGo').onclick = openTxList;
  $('txBack').onclick = closeTxList;
  $('txEdBack').onclick = leaveTxEd;
  $('txCfLeave').onclick = () => { $('txConfirm').hidden = true; _txBase = txNow(); closeTxEd(); };   // 안 저장하고 나감 — 다시 열면 저장된 문구로 시작
  $('txCfSave').onclick = () => { $('txConfirm').hidden = true; saveTx(); };
  $('txConfirm').onclick = (e) => { if (e.target === $('txConfirm')) $('txConfirm').hidden = true; };
  $('txList').onclick = (e) => { const b = e.target.closest('.tx-it'); if (b) openTxEd(Number(b.dataset.i)); };
  $('txOpts').onclick = (e) => { const b = e.target.closest('.tx-op'); if (b) pickTxOpt(Number(b.dataset.j)); };
  $('txOpts').onkeydown = (e) => { const b = e.target.closest('.tx-op'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pickTxOpt(Number(b.dataset.j)); } };
  $('txUndo').onclick = () => { const j = _txCur.pre.findIndex((x) => x[1] === _txBase); _txSel = j >= 0 ? j : 0; $('txErr').textContent = ''; renderTxEd(); };
  $('txSave').onclick = saveTx;
}
// 앱 새로 받기 — 폰에 남은 옛 화면 파일을 지우고 다시 연다.
//  ★서비스워커는 지우지 않는다 — 알림 구독이 거기 붙어 있어서 지우면 근무 알림이 끊긴다. 받아 둔 파일만 비운다.
async function setReloadApp() {
  const b = $('setReload');
  b.disabled = true; b.textContent = '받는 중';
  try { if (window.caches) { const ks = await caches.keys(); await Promise.all(ks.map((k) => caches.delete(k))); } } catch { /* 무해 */ }
  try { if (swReg) await swReg.update(); } catch { /* 무해 */ }
  try { sessionStorage.removeItem('rlBuild'); } catch { /* 무해 */ }
  location.reload();
}
function openSettings() {
  if (!(meState && meState.authed)) return;
  gwSeen('profile');                       // 업적 '나의 자리' — 예전 프로필 창을 처음 연 날과 같은 뜻
  $('setMe').hidden = isTesterRole();
  fillSettings();
  $('setErr').textContent = '';
  $('setConfirm').hidden = true;
  setRefreshSave();
  renderSetNotify();
  renderSetPrefs();
  renderSetTxRow();
  ['txOv', 'txEdOv'].forEach((id) => { const e = $(id); e.classList.remove('on'); e.hidden = true; });
  $('setErr2').textContent = '';
  const el = $('setOv');
  el.querySelector('.mpg-sc').scrollTop = 0;
  el.hidden = false;
  void el.offsetWidth;
  el.classList.add('on');
  if (!(history.state && history.state.set)) { history.pushState({ set: 1 }, ''); setPushed = true; }
}
function closeSettingsUI() {
  const el = $('setOv');
  el.classList.remove('on');
  setTimeout(() => { if (!el.classList.contains('on')) el.hidden = true; }, 280);
}
function closeSettings() {
  closeSettingsUI();
  if (setPushed && history.state && history.state.set) { setPushed = false; history.back(); }
}
async function saveSettings() {
  if(setSaving || isTesterRole())return;
  const v=setFormVals();
  if(!v.boardName){$('setErr').textContent='배치표에 뜨는 이름을 적어 주세요.'; $('setName').focus();return}
  if(!Number.isInteger(v.commuteMin)||v.commuteMin<1||v.commuteMin>300){
    $('setErr').textContent='출근 시간은 1~300분 사이의 정수로 적어 주세요.';
    $('setCommute').focus();return;
  }
  if(_setBase.boardName && v.boardName!==_setBase.boardName && $('setConfirm').hidden) {
    $('setCfOld').textContent=_setBase.boardName;
    $('setCfNew').textContent=v.boardName;
    settingsMessage('배치표 이름을 바꿀까요?','배치표와 이름이 다르면 순번을 찾지 못하고 근무 알림도 오지 않아요.','setConfirm');
    $('setCfNo').focus();
    return;
  }
  const b=$('setConfirm').hidden?$('setSave'):$('setCfYes'), label=b.textContent;
  const member=meState;
  setSaving=true;
  $('setErr').textContent='';
  b.textContent='저장하는 중';
  const controls=$('setPanel').querySelectorAll('button,input');
  controls.forEach(el=>{el.disabled=true});
  try {
    const r=await postJSON('/api/profile',v);
    if(!r?.ok)throw new Error(r?.error || '저장하지 못했어요. 잠시 뒤 다시 눌러 주세요.');
    if(member!==meState)return;
    await loadMe();
    if(!meState?.authed)return;
    fillSettings();
    renderSetPrefs();
    if(!$('menuOv').hidden)renderMenu();
    loadToday();
  } catch(e) {
    $('setErr').textContent=e.message || '저장하지 못했어요.';
    return;
  } finally {
    setSaving=false;
    b.textContent=label;
    controls.forEach(el=>{el.disabled=false});
  }
  dismissSettingsPanel();
}
// 알림 줄 — 켜짐 / 꺼짐(켜기 단추) / 막힘 / 설치해야 됨
async function renderSetNotify() {
  const pill = $('setNotiPill'), btn = $('setNotiBtn'), msg = $('setNotiMsg');
  const put = (cls, txt, sub, showBtn) => {
    pill.className = 'set-pill ' + cls; pill.textContent = txt; pill.hidden = !!showBtn;
    msg.textContent = sub || ''; btn.hidden = !showBtn; btn.disabled = false; btn.textContent = '켜기';
  };
  const supported = ('serviceWorker' in navigator) && ('PushManager' in window) && ('Notification' in window);
  const { isIOS } = iosInfo();
  if (!supported) {
    if (isIOS && !isStandalone()) return put('no', '설치하면 가능', '홈 화면에 설치한 앱에서만 받아요', false);
    return put('no', '못 받음', '', false);
  }
  if (Notification.permission === 'denied') return put('no', '막힘', '폰 설정에서 이 앱 알림을 허용해 주세요', false);
  let sub = null; try { sub = swReg && await swReg.pushManager.getSubscription(); } catch { /* 무해 */ }
  if (Notification.permission === 'granted' && sub) return put('on', '켜짐', '', false);
  put('', '', '', true);
}
function initSettings() {
  $('setBack').onclick = closeSettings;
const panel=$('setPanel');
  $('setOv').querySelectorAll('[data-panel]').forEach(btn=>{
    btn.onclick=()=>showSettingsPanel(btn.dataset.panel);
  });
  panel.addEventListener('cancel',e=>{e.preventDefault();dismissSettingsPanel()});
  panel.addEventListener('click',e=>{
    if(e.target.closest('[data-dismiss]'))return dismissSettingsPanel();
    if(e.target===panel && e.clientY<panel.getBoundingClientRect().top)dismissSettingsPanel();
  });
  $('stForm').onsubmit=e=>{e.preventDefault();saveSettings()};
  ['setName','setCommute'].forEach(id=>$(id).oninput=()=>{$('setErr').textContent='';setRefreshSave()});
  $('setUndo').onclick=()=>{fillSettings();$('setErr').textContent='';setRefreshSave()};
  $('setCfNo').onclick=()=>{
    settingsMessage('배치표 이름','배치표와 이름이 같아야 내 순번을 찾을 수 있어요.','stForm');
    $('setName').focus();
  };
  $('setCfYes').onclick=saveSettings;
  for(const item of Object.values(reminderTypes)){
    $(item.host).onclick=e=>{
      const b=e.target.closest('button[data-v]');
      if(!b)return;
      dismissSettingsPanel();
      saveSetPref(item.key,Number(b.dataset.v));
    };
  }
  $('setNotiBtn').onclick = async () => {
    await enableNotifications('setNotiBtn', 'setNotiMsg');
    // 허락·거절이 정해졌으면 줄을 다시 그린다. 아직 못 정했으면(오류) 오류 글을 그대로 남긴다
    if ('Notification' in window && Notification.permission !== 'default') renderSetNotify();
    else $('setNotiBtn').textContent = '켜기';
  };
  $('setReload').onclick = setReloadApp;
  initSetTx();
  // 로그아웃 — 설정과 메뉴를 함께 닫고 로그인 화면으로
  $('setLogout').onclick = () => {
    $('setPanel').close();
    setPushed = false; menuPushed = false;
    ['txEdOv', 'txOv', 'setOv', 'menuOv'].forEach((id) => { const e = $(id); e.classList.remove('on'); e.hidden = true; });
    doLogout();
  };
}

// 접속 하트비트 — 앱이 화면에 떠 있는 동안 30초마다 핑(운영 모니터의 접속중/나감 표시).
//  앱을 닫거나 화면을 가리면 즉시 '나감' 신호(sendBeacon)를 보내 실시간 반영.
function startHeartbeat() {
  const alive = (resume) => {
    if (document.hidden) return;
    const body = JSON.stringify({ build: APP_BUILD, shown: testerAsMember ? null : _homeShown });
    fetch('/api/ping', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body })
      .then((r) => r.json()).then((j) => noteServerBuild(j && j.build, resume === true)).catch(() => {});
  };
  const leave = () => { try { (navigator.sendBeacon && navigator.sendBeacon('/api/ping?leave=1')) || fetch('/api/ping?leave=1', { method: 'POST', keepalive: true }).catch(() => {}); } catch (e) {} };
  alive();
  setInterval(alive, 30000);
  document.addEventListener('visibilitychange', () => (document.hidden ? leave() : alive(true)));
  window.addEventListener('pagehide', leave);
}


/* ★부팅 순서 — 정의는 전부 main() "앞"에 둔다.
   성장 공간 블록을 main() 뒤에 붙였다가 앱이 로딩 화면에서 멈췄다:
   main() → initNav() → showView() → gwSeen()이 아직 초기화되지 않은 const를 건드려
   ReferenceError가 났고, 그 예외가 main()을 끊어 hideSplash 안전장치까지 못 돌았다.
   const/let은 선언줄을 지나야 살아난다(호이스팅되는 function과 다르다) — node --check로는 안 잡힌다. */
// ══ 성장 공간(업적) ══════════════════════════════════════════════════════
//  ★진열장·등급·경험치. 데이터는 서버가 판정한다(src/trophy.mjs) — 화면은 그리기만 한다.
//   판정을 화면에서 하면 회원마다 다른 결과가 나오고, 무엇보다 되짚기(retroactive)가 불가능하다.
//  ★아래 '그림' 함수들(rankMedal·ART·CUP·CHALICE…)은 시안 trophy-space-v3.html에서 그대로 가져왔다.
//   손대야 하면 시안을 고치고 다시 뽑아라(tools/growbuild) — 두 벌을 각자 고치면 반드시 갈라진다.
  function fmt(n){ return String(n).replace(/\B(?=(\d{3})+(?!\d))/g,','); }
  // ── 티어 명예 메달 렌더러(확정 디자인: 금속 프레임 + 우주 일러스트 인레이) ──
  function mhx(c){ c=c.replace('#',''); return [parseInt(c.substr(0,2),16),parseInt(c.substr(2,2),16),parseInt(c.substr(4,2),16)]; }
  function mToHex(a){ return '#'+a.map(function(v){ v=Math.max(0,Math.min(255,Math.round(v))); return ('0'+v.toString(16)).slice(-2); }).join(''); }
  function mMix(c,w,amt){ var a=mhx(c); return mToHex(a.map(function(v){ return v+((w?255:0)-v)*amt; })); }
  function mLighten(c,a){ return mMix(c,true,a); } function mDarken(c,a){ return mMix(c,false,a); }
  var MR=Math.PI/180;
  function mStar(cx,cy,r,fill,op){ var i=r*0.34; return '<path d="M'+cx+' '+(cy-r)+' L'+(cx+i)+' '+(cy-i)+' L'+(cx+r)+' '+cy+' L'+(cx+i)+' '+(cy+i)+' L'+cx+' '+(cy+r)+' L'+(cx-i)+' '+(cy+i)+' L'+(cx-r)+' '+cy+' L'+(cx-i)+' '+(cy-i)+' Z" fill="'+fill+'"'+(op?' opacity="'+op+'"':'')+'/>'; }
  function mSP(cx,cy,rO,rI,n,fill){ var p=''; for(var i=0;i<2*n;i++){ var r=i%2?rI:rO; var a=(i*180/n-90)*MR; p+=(i?'L':'M')+(cx+r*Math.cos(a)).toFixed(1)+' '+(cy+r*Math.sin(a)).toFixed(1)+' '; } return '<path d="'+p+'Z" fill="'+fill+'"/>'; }
  function mBg(){ return '<g fill="#fff"><circle cx="17" cy="20" r=".7" opacity=".6"/><circle cx="40" cy="18" r=".6" opacity=".5"/><circle cx="19" cy="38" r=".6" opacity=".45"/><circle cx="41" cy="38" r=".7" opacity=".55"/><circle cx="33" cy="15" r=".5" opacity=".5"/><circle cx="14" cy="29" r=".5" opacity=".4"/></g>'; }
  var ART={
    moon:function(){ return mBg()+'<circle cx="28" cy="28" r="10" fill="#c8ced6"/><circle cx="28" cy="28" r="10" fill="url(#gShade)"/><path d="M28 18a10 10 0 0 1 0 20 7.6 10 0 0 0 0-20z" fill="#fff" opacity=".16"/><circle cx="24.5" cy="24.5" r="1.9" fill="#9aa2ab" opacity=".55"/><circle cx="31.5" cy="31" r="1.5" fill="#9aa2ab" opacity=".5"/><circle cx="30" cy="23" r="1.1" fill="#9aa2ab" opacity=".45"/>'; },
    planet:function(){ return mBg()+'<ellipse cx="28" cy="28" rx="14.5" ry="4.2" fill="none" stroke="#a9c2ee" stroke-width="2.1" opacity=".55" transform="rotate(-18 28 28)"/><circle cx="28" cy="27.5" r="9" fill="url(#gPlanet)"/><path d="M20 25 Q28 23 36 25" stroke="#3f63ac" stroke-width="1.4" fill="none" opacity=".5"/><path d="M19.5 30 Q28 32.5 36.5 30" stroke="#2c4a86" stroke-width="1.6" fill="none" opacity=".5"/><ellipse cx="24.5" cy="24" rx="2.2" ry="3" fill="#fff" opacity=".3" transform="rotate(-20 24.5 24)"/><path d="M14.2 30.4A14.5 4.2 0 0 0 41.8 32.2" fill="none" stroke="#d6e6ff" stroke-width="2.1" transform="rotate(-18 28 28)"/>'; },
    star:function(){ var r=''; for(var k=0;k<12;k++){ var a=k*30*MR; r+='<line x1="'+(28+8*Math.cos(a)).toFixed(1)+'" y1="'+(28+8*Math.sin(a)).toFixed(1)+'" x2="'+(28+(k%2?14:11)*Math.cos(a)).toFixed(1)+'" y2="'+(28+(k%2?14:11)*Math.sin(a)).toFixed(1)+'"/>'; } return mBg()+'<circle cx="28" cy="28" r="14" fill="url(#gSunGlow)"/><g stroke="#ffd35a" stroke-width="1.5" stroke-linecap="round" opacity=".8">'+r+'</g><circle cx="28" cy="28" r="7.2" fill="url(#gSun)"/><circle cx="25.4" cy="25.4" r="2" fill="#fff" opacity=".55"/>'; },
    giant:function(){ return mBg()+'<circle cx="28" cy="28" r="15" fill="url(#gGiantGlow)"/><circle cx="28" cy="28" r="10" fill="url(#gGiant)"/><circle cx="24" cy="24.5" r="2.4" fill="#fff" opacity=".4"/><circle cx="32" cy="31" r="2.6" fill="#c23a22" opacity=".28"/><circle cx="26" cy="32" r="1.9" fill="#c23a22" opacity=".22"/>'; },
    nova:function(){ var sp=''; for(var k=0;k<16;k++){ var a=k*22.5*MR; sp+='<line x1="'+(28+5*Math.cos(a)).toFixed(1)+'" y1="'+(28+5*Math.sin(a)).toFixed(1)+'" x2="'+(28+(k%2?15:11)*Math.cos(a)).toFixed(1)+'" y2="'+(28+(k%2?15:11)*Math.sin(a)).toFixed(1)+'"/>'; } return mBg()+'<circle cx="28" cy="28" r="15.5" fill="url(#gNovaGlow)"/><circle cx="28" cy="28" r="11.5" fill="none" stroke="#ffd0e4" stroke-width="1" opacity=".5"/><g stroke="#ffd8e8" stroke-width="1.1" stroke-linecap="round" opacity=".85">'+sp+'</g>'+mStar(28,28,11,'#fff','.95')+mStar(28,28,6,'#ffe4f0','1')+'<circle cx="28" cy="28" r="3" fill="#fff"/>'; },
    cluster:function(){ return '<circle cx="28" cy="28" r="15" fill="url(#gClusterGlow)"/>'+mStar(28,20.5,4.6,'#f6ecff','.98')+mStar(19.5,30,3.4,'#ddccff','.9')+mStar(36.5,31,3.6,'#e6d8ff','.92')+mStar(26,37,2.6,'#d4c2ff','.82')+mStar(35,23,2.2,'#efe4ff','.86')+mStar(30,29,2,'#fff','.95')+mStar(23,25,1.7,'#e6d8ff','.72')+'<circle cx="40" cy="27" r="1" fill="#fff" opacity=".7"/><circle cx="17" cy="26" r=".9" fill="#fff" opacity=".6"/>'; },
    nebula:function(){ return '<ellipse cx="24" cy="26" rx="14" ry="10.5" fill="url(#gNeb1)" transform="rotate(-22 24 26)"/><ellipse cx="34" cy="31" rx="11.5" ry="9" fill="url(#gNeb2)" transform="rotate(14 34 31)"/><ellipse cx="29" cy="24" rx="9" ry="8" fill="url(#gNeb3)"/>'+mStar(21,22,2.2,'#fff','.95')+mStar(38,25,1.8,'#fff','.85')+mStar(35,37,1.9,'#fff','.9')+mStar(24,37,1.5,'#fff','.8')+'<circle cx="41" cy="30" r="1" fill="#fff" opacity=".65"/><circle cx="18" cy="32" r=".9" fill="#fff" opacity=".6"/>'; },
    apex:function(){ var r=''; for(var k=0;k<12;k++){ var a=k*30*MR; r+='<line x1="'+(28+8*Math.cos(a)).toFixed(1)+'" y1="'+(28+8*Math.sin(a)).toFixed(1)+'" x2="'+(28+(k%2?15:11.5)*Math.cos(a)).toFixed(1)+'" y2="'+(28+(k%2?15:11.5)*Math.sin(a)).toFixed(1)+'"/>'; } return '<circle cx="28" cy="28" r="15.5" fill="url(#apexGlow)"/>'+mStar(14,17,1.6,'#e6eef8','.9')+mStar(42,18,1.4,'#e6eef8','.8')+mStar(41,39,1.5,'#e6eef8','.85')+mStar(16,39,1.3,'#e6eef8','.75')+'<g stroke="#dfe8f4" stroke-width="1.5" stroke-linecap="round" opacity=".85">'+r+'</g><circle cx="28" cy="28" r="11.5" fill="none" stroke="#eaf1fa" stroke-width="1" opacity=".5"/>'+mSP(28,28,12,4.4,4,'url(#apexStar)')+'<g transform="rotate(45 28 28)">'+mSP(28,28,7,2.6,4,'url(#apexStar)')+'</g><circle cx="28" cy="28" r="3" fill="#fff"/>'; }
  };
  function rankMedal(t){
    var master=t.apex, base=master?'url(#apexG)':t.c, body=master?'apex':t.body;
    var edge=master?'#727c88':mDarken(t.c,.32), bezel=master?'#6a7480':mDarken(t.c,.26), bezelHi=master?'#f2f6fa':mLighten(t.c,.5);
    var s='<svg viewBox="0 0 56 56">';
    if(master) s+='<circle cx="28" cy="28" r="26.5" fill="url(#apexGlow)" opacity=".55"/>';
    s+='<circle cx="28" cy="28" r="22" fill="'+base+'"/><circle cx="28" cy="28" r="22" fill="url(#mLo)"/><circle cx="28" cy="28" r="22" fill="url(#mHi)"/>';
    s+='<circle cx="28" cy="28" r="22" fill="none" stroke="'+edge+'" stroke-width="1.4"/>';
    s+='<circle cx="28" cy="28" r="15.5" fill="#0e1330"/>';
    s+='<g clip-path="url(#mfld)">'+ART[body]()+'<circle cx="28" cy="28" r="15.5" fill="url(#fieldRecess)"/></g>';
    s+='<circle cx="28" cy="28" r="15.5" fill="none" stroke="'+bezel+'" stroke-width="1.8"/><circle cx="28" cy="28" r="16.6" fill="none" stroke="'+bezelHi+'" stroke-width="1" opacity=".5"/>';
    return s+'</svg>';
  }
  var TKO={bronze:'브론즈',silver:'실버',gold:'골드',hidden:'히든',platinum:'플래티넘'};
  var TGRAD={bronze:'linear-gradient(90deg,#a2632f,#c9873f)',silver:'linear-gradient(90deg,#8a95a2,#b7bec6)',gold:'linear-gradient(90deg,#a9781c,#dcac37)',hidden:'linear-gradient(90deg,#9aa0a8,#b8bec6)',platinum:'linear-gradient(90deg,#6a5cd6,#4ac6ff)'};
  var TINT={
    gold:{hero:'linear-gradient(180deg,#fdf6e6,#f9eed4)',spot:'radial-gradient(circle,rgba(220,171,60,.34),transparent 66%)'},
    silver:{hero:'linear-gradient(180deg,#f5f8fb,#e8edf2)',spot:'radial-gradient(circle,rgba(150,165,180,.3),transparent 66%)'},
    bronze:{hero:'linear-gradient(180deg,#fbf2e9,#f4e5d3)',spot:'radial-gradient(circle,rgba(190,125,66,.3),transparent 66%)'},
    hidden:{hero:'linear-gradient(180deg,#eef0f3,#e3e7ec)',spot:'radial-gradient(circle,rgba(150,160,175,.22),transparent 66%)'},
    platinum:{hero:'linear-gradient(180deg,#efeaff,#e1dbf8)',spot:'radial-gradient(circle,rgba(123,108,255,.34),transparent 66%)'}
  };
  var PLAT_LOCK={orbSym:'orbLock',galSym:'galLock',tessSym:'tessLock'};
  var CUP='<svg class="cup" viewBox="0 0 48 60"><use href="#t2"/></svg>';
  var CHALICE='<svg class="cup" viewBox="0 0 48 60"><use href="#t2"/><g clip-path="url(#dsShineClip)"><g transform="rotate(18 24 20)"><rect class="dsShine" x="6" y="-1" width="8" height="44" fill="url(#shineG)"/></g></g></svg>';
  var LKB='<div class="lk"><svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg></div>';
  var LKC='<svg class="lkc" viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  // 등급색·XP는 서버(src/trophy.mjs TIER_XP)와 같은 값이어야 한다 — 화면에만 있는 숫자가 아니다.
  var ACC = { bronze: '#bd7a41', silver: '#b7bec6', gold: '#dcac37', hidden: '#9aa0a8', platinum: '#8b7bea' };
  var XP_MAP = { bronze: 20, silver: 60, gold: 160, hidden: 100, platinum: 500 };
  const GW_RANKC = { moon: '#9099a2', planet: '#5f7ba0', star: '#c9a24a', giant: '#b8862f',
    nova: '#b05a6a', cluster: '#8a6fa8', nebula: '#5f5ba0', apex: '#c3ccd6' };
  const GW_SYM = { orb: 'orbSym', galaxy: 'galSym', cube: 'tessSym' };

  let gwData = null, gwFilter = 'all', gwGotExp = false, gwLockExp = false, gwPushed = false;
  const GW_LIMIT = 10;
  const gwEsc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const gwDot = (d) => String(d || '').replace(/-/g, '.');

  // 한 줄 그리기 — 획득/미획득/플래티넘/히든이 각기 다른 모양이다.
  function gwRow(a) {
    const got = !!a.date;
    if (a.tier === 'platinum') {
      const sym = got ? (GW_SYM[a.sym] || 'orbSym') : (PLAT_LOCK[GW_SYM[a.sym] || 'orbSym'] || 'orbLock');
      return `<div class="trow platrow${got ? '' : ' locked'}" data-id="${gwEsc(a.id)}" style="--acc:#8b7bea">`
        + `<div class="thero plat${got ? '' : ' platlock'}"><svg viewBox="0 0 48 60"><use href="#stand" style="color:#aab4bd"/><use href="#${sym}"/></svg></div>`
        + `<div class="tinfo"><div class="tn">${gwEsc(a.name)}</div><div class="td">${gwEsc(a.short)}</div></div>`
        + `<div class="tside"><span class="platTag">연간 1인</span></div></div>`;
    }
    if (!got && a.tier === 'hidden') {
      return `<div class="trow locked" data-id="${gwEsc(a.id)}"><div class="hq"><div>?</div></div>`
        + `<div class="tinfo"><div class="tn">숨겨진 이야기</div><div class="td">특별한 순간에 조용히 찾아오는 트로피예요.</div></div>`
        + `<div class="tside">${LKC}</div></div>`;
    }
    if (got) {
      const yr = (a.rep === 'year') ? `<span class="yr">${String(a.date).slice(0, 4)}</span>` : '';
      const cnt = (a.rep === 'month' && a.round) ? `<span class="cntb">${a.round}회</span>` : '';
      return `<div class="trow" data-id="${gwEsc(a.id)}" style="--acc:${ACC[a.tier] || '#bd7a41'}">`
        + `<div class="thero ${a.tier}">${CUP}</div>`
        + `<div class="tinfo"><div class="tn">${yr}${gwEsc(a.name)}${cnt}</div><div class="td">${gwEsc(a.msg || a.short)}</div></div>`
        + `<div class="tside"><div class="dt">${gwEsc(gwDot(a.date).slice(2))}</div></div></div>`;
    }
    return `<div class="trow locked" data-id="${gwEsc(a.id)}"><div class="thero lock ${a.tier}">${CUP}${LKB}</div>`
      + `<div class="tinfo"><div class="tn">${gwEsc(a.name)}</div><div class="td">${gwEsc(a.short)}</div></div>`
      + `<div class="tside">${LKC}</div></div>`;
  }

  function gwGroup(listEl, arr, exp, moreEl, hdEl, cntEl) {
    cntEl.textContent = arr.length;
    const shown = exp ? arr : arr.slice(0, GW_LIMIT);
    listEl.innerHTML = shown.map(gwRow).join('');
    hdEl.style.display = arr.length ? '' : 'none';
    listEl.style.display = arr.length ? '' : 'none';
    const rem = arr.length - shown.length;
    if (exp && arr.length > GW_LIMIT) { moreEl.style.display = ''; moreEl.textContent = '접기'; }
    else if (rem > 0) { moreEl.style.display = ''; moreEl.textContent = rem + '개 더 보기'; }
    else { moreEl.style.display = 'none'; }
  }

  function gwPaint() {
    const d = gwData; if (!d) return;
    const fits = (a) => gwFilter === 'all' || a.tier === gwFilter;
    // ★진열장은 '최근에 딴 것'이 위로 온다 — 오래된 첫걸음보다 지금의 성취가 먼저 보이게.
    const got = (d.earned || []).filter(fits).slice().reverse();
    const lock = (d.locked || []).filter(fits);
    gwGroup($('gotList'), got, gwGotExp, $('gotMore'), $('gotHd'), $('gotCnt'));
    gwGroup($('lockList'), lock, gwLockExp, $('lockMore'), $('lockHd'), $('lockCnt'));
    $('totCount').textContent = (d.earned || []).length + ' / ' + (d.catalogTotal || 0);

    const r = d.rank || {};
    const medal = { c: GW_RANKC[r.body] || '#9099a2', body: r.body || 'moon', apex: !!r.apex };
    $('lvlEmblem').innerHTML = rankMedal(medal);
    $('lvlRank').textContent = r.name || '위성 캐디';
    $('lvlNo').textContent = 'Lv.' + (r.level || 1);
    $('lvlPct').textContent = (r.pct || 0) + '%';
    $('lvlGot').textContent = (d.earned || []).length;
    $('xpFill').style.width = (r.pct || 0) + '%';
    $('xpNums').textContent = fmt(d.xp || 0) + (r.next ? ' / ' + fmt(r.next.min) : '') + ' XP';
    //  ★정점은 XP만으로 오르지 않는다(플래티넘 보유가 조건) — 그 사실을 숨기지 않고 적는다.
    $('xpNext').textContent = r.next ? ('다음 · ' + r.next.name + (r.next.locked ? ' (플래티넘 필요)' : '')) : '최고 등급';
    const c = d.counts || {};
    $('cupPlat').textContent = c.platinum || 0; $('cupGold').textContent = c.gold || 0;
    $('cupSilver').textContent = c.silver || 0; $('cupBronze').textContent = c.bronze || 0;
    $('gwHallCnt').textContent = d.season + ' · ' + (c.platinum || 0) + ' / 3';
    // 명예의 전당 명패는 셋 — id가 아니라 class다(같은 id를 셋 붙이면 문서가 어긋난다).
    document.querySelectorAll('#growOv .gwYear').forEach((e) => { e.textContent = d.season; });
    $('gwWho').textContent = (d.name ? d.name + ' 캐디의 ' : '') + '발자취';
    $('lvlSeason') && ($('lvlSeason').textContent = d.season + ' 시즌');
  }

  // ── 상세 ──
  function gwFind(id) {
    const d = gwData; if (!d) return null;
    return (d.earned || []).find((x) => x.id === id) || (d.locked || []).find((x) => x.id === id) || null;
  }
  function gwDetail(id) {
    const a = gwFind(id); if (!a) return;
    if (a.tier === 'platinum') return gwPlat(a);
    const got = !!a.date, hiddenLocked = (a.tier === 'hidden' && !got);
    $('dsHero').style.background = TINT[a.tier].hero;
    const spot = $('dsSpot');
    spot.style.background = TINT[a.tier].spot;
    spot.style.opacity = got ? '1' : '.4';
    $('dsSpk').style.display = got ? '' : 'none';
    const dt = $('dsDate');
    if (got) { dt.style.color = '#0b5d34'; dt.innerHTML = '<span class="dot"></span>' + gwDot(a.date) + (a.round ? ' · ' + a.round + '회 획득' : ' 획득'); }
    else { dt.style.color = '#9aa0a8'; dt.textContent = a.pending ? '기준 준비 중' : '미획득'; }
    const cup = $('dsCup');
    if (hiddenLocked) { cup.className = 'ds-cup'; cup.innerHTML = '<div class="ds-q">?</div>'; }
    else { cup.className = 'ds-cup ' + a.tier + (got ? '' : ' dslock'); cup.innerHTML = CHALICE; }
    const rb = $('dsRibbon'); rb.textContent = TKO[a.tier]; rb.style.background = TGRAD[a.tier];
    const yr = (a.rep === 'year' && got) ? '<span class="yr">' + String(a.date).slice(0, 4) + '</span>' : '';
    $('dsName').innerHTML = hiddenLocked ? '???' : (yr + gwEsc(a.name));
    let cond = hiddenLocked ? '조건은 아직 비밀이에요. 특별한 순간에 조용히 찾아옵니다.' : a.cond;
    if (!hiddenLocked && a.rep === 'year') cond += ' 해마다 다시 도전할 수 있어요.';
    if (!hiddenLocked && a.rep === 'month') cond += ' 달마다 다시 쌓을 수 있어요.';
    $('dsCond').textContent = cond;
    const xpSec = $('dsXpSec');
    if (hiddenLocked) xpSec.style.display = 'none';
    else {
      xpSec.style.display = '';
      const per = XP_MAP[a.tier] || 0;
      $('dsXp').textContent = (a.rep === 'month')
        ? ('회당 +' + fmt(per) + ' XP · 반복할수록 조금씩 줄어요')
        : ('+' + fmt(a.xp || per) + ' XP');
    }
    const msgSec = $('dsMsgSec');
    if (got && a.msg) { msgSec.style.display = ''; $('dsMsg').innerHTML = '<span class="q">“</span>' + gwEsc(a.msg) + '<span class="q">”</span>'; }
    else msgSec.style.display = 'none';
    $('dsOv').classList.add('on');
  }

  let gwStarsDrawn = false;
  function gwStars() {
    if (gwStarsDrawn) return; gwStarsDrawn = true;
    const seed = [[8,10],[20,6],[33,13],[48,7],[62,11],[74,5],[86,12],[92,22],[14,24],[27,30],[41,20],[55,26],[70,22],[83,32],[6,40],
      [19,46],[36,42],[52,50],[66,44],[80,52],[90,60],[11,58],[24,66],[44,62],[60,70],[76,66],[88,74],[16,78],[30,84],[50,80],
      [64,88],[82,86],[38,74],[58,58],[72,38],[46,36],[26,54],[68,54],[34,64],[54,44]];
    $('platStars').innerHTML = seed.map((p, i) =>
      `<i class="${i % 4 === 0 ? 'b ' : ''}${i % 3 !== 0 ? 'tw' : ''}" style="left:${p[0]}%;top:${p[1]}%;animation-delay:${((i * 0.17) % 2.6).toFixed(2)}s"></i>`).join('');
  }
  const GW_PLAT_TINT = {
    orbSym: { halo: 'rgba(123,108,255,.4)', a: 'rgba(123,108,255,.52)', b: 'rgba(90,110,230,.3)', c: 'rgba(160,92,255,.24)' },
    galSym: { halo: 'rgba(226,92,196,.38)', a: 'rgba(226,92,196,.5)', b: 'rgba(255,143,206,.28)', c: 'rgba(154,92,255,.26)' },
    tessSym: { halo: 'rgba(74,198,255,.4)', a: 'rgba(74,198,255,.5)', b: 'rgba(122,244,255,.26)', c: 'rgba(90,120,255,.26)' },
  };
  const GW_PLAT_COPY = {
    orbSym: { hero: '“완벽한 하나의 구(球). 흔들림 없이 빛나는 이에게.”', about: '한 해 동안 가장 단단하고 한결같았던 캐디에게 바치는, 우주에서 가장 귀한 오브예요. 주인을 만나면 비로소 스스로 빛을 냅니다.' },
    galSym: { hero: '“수억 개의 순간이 모여 이룬 하나의 나선.”', about: '한 해의 모든 라운드가 별처럼 모여 하나의 은하가 된, 그 광활한 여정에게 바치는 트로피예요. 주인을 만나면 비로소 나선이 돌기 시작합니다.' },
    tessSym: { hero: '“차원을 넘어 쌓아 올린 성취의 탑.”', about: '누구도 쉬이 닿지 못한 높이까지 쌓아 올린, 한 차원 위의 성취에게 바치는 트로피예요. 주인을 만나면 비로소 큐브가 차원을 엽니다.' },
  };
  function gwPlat(a) {
    gwStars();
    const key = GW_SYM[a.sym] || 'orbSym';
    const locked = !a.date, tint = GW_PLAT_TINT[key], copy = GW_PLAT_COPY[key];
    const sheet = $('platSheet');
    sheet.style.setProperty('--phalo', tint.halo);
    sheet.style.setProperty('--pnebA', tint.a);
    sheet.style.setProperty('--pnebB', tint.b);
    sheet.style.setProperty('--pnebC', tint.c);
    $('platHalo').style.background = 'radial-gradient(circle,' + tint.halo + ',transparent 62%)';
    $('platStatus').textContent = locked ? '아직 주인을 기다리는 트로피예요' : (gwDot(a.date) + ' 수상');
    const tr = $('platTrophy');
    tr.className = 'pl-trophy ' + (locked ? 'locked' : 'lit');
    tr.innerHTML = '<svg viewBox="0 0 48 60"><use href="#stand" style="color:#aab4bd"/><use href="#' + (locked ? PLAT_LOCK[key] : key) + '"/></svg>';
    $('platName').textContent = a.name;
    $('platTag').textContent = a.short;
    $('platHero').textContent = copy.hero;
    $('platCond').textContent = a.cond;
    $('platAbout').textContent = copy.about + ' 수여 시 +' + fmt(XP_MAP.platinum) + ' XP의 경험치를 얻어요.';
    const sc = $('platOv').querySelector('.plat-scroll'); if (sc) sc.scrollTop = 0;
    $('platOv').classList.add('on');
  }

  // ── 해금 팝업 ─────────────────────────────────────────
  //  ★대표 하나를 크게, 함께 열린 나머지는 그 아래 한 번에. 하나씩 넘기게 하면
  //   축하가 '확인 버튼 누르기'가 된다. 순서(등급 → 최신)는 서버가 정해서 보낸다.
  //  ★소급분은 여기 오지 않는다 — 서버가 첫 판정 때 전부 '본 것'으로 덮는다.
  let gwShown = [];
  function gwCelebrate(list) {
    const arr = (list || []).filter(Boolean);
    const host = $('gwToastHost');
    if (!arr.length || !host) return;
    gwShown = arr;
    const head = arr[0], rest = arr.slice(1);

    host.querySelector('.t-cup').className = 't-cup ' + head.tier;
    host.querySelector('.t-cup').innerHTML = CUP;
    const rb = host.querySelector('.t-ribbon');
    rb.textContent = TKO[head.tier] || '';
    rb.style.background = TGRAD[head.tier] || '';
    const yr = (head.rep === 'year' && head.date) ? String(head.date).slice(0, 4) + ' ' : '';
    host.querySelector('.t-name').textContent = yr + head.name;
    host.querySelector('.t-xp').textContent = '경험치 +' + fmt(arr.reduce((n, a) => n + (a.xp || 0), 0)) + ' XP';
    host.querySelector('.t-msg').textContent = head.msg || head.short || '';
    $('gwTEyebrow').textContent = rest.length ? `새 트로피 ${arr.length}개` : '새 트로피';

    const also = $('gwAlso');
    if (rest.length) {
      also.hidden = false;
      also.innerHTML = '<div class="k">함께 달성한 업적</div>' + rest.map((a) => {
        const y = (a.rep === 'year' && a.date) ? String(a.date).slice(0, 4) + ' ' : '';
        return `<div class="t-also-r"><span class="c ${a.tier}">${CUP}</span>`
          + `<span class="n">${gwEsc(y + a.name)}</span>`
          + `<span class="x">+${fmt(a.xp || 0)}</span></div>`;
      }).join('');
    } else { also.hidden = true; also.innerHTML = ''; }

    host.hidden = false;
    void host.offsetWidth;
    host.classList.add('on');
  }

  // 닫으면 '봤다'고 서버에 알린다 — 다 보여준 뒤에 지워야 중간에 꺼져도 다시 축하한다.
  function gwCelebrateClose() {
    const host = $('gwToastHost'); if (!host) return;
    host.classList.remove('on');
    setTimeout(() => { if (!host.classList.contains('on')) host.hidden = true; }, 280);
    const ids = gwShown.map((a) => a.id).filter(Boolean);
    gwShown = [];
    if (ids.length) postJSON('/api/trophies/ack', { ids }).catch(() => {});
    if (gwData) { gwData = { ...gwData, new: [] }; }
  }

  // 그 화면을 '처음' 열 날만 서버에 남긴다. 브라우저에도 표시를 남겨 매번 요청하지 않는다.
  //  ★몇 번 봤는지는 세지 않는다 — 업적은 자부심의 공간이지 이용 감시 장부가 아니다.
  //  ★showView()가 부팅 중에 곧바로 부른다. 이게 없으면 main()이 거기서 끊기고 앱은 로딩 화면에서 멈춘다.
  const GW_SEEN = ['board', 'journal', 'settle', 'profile'];
  function gwSeen(what) {
    if (!GW_SEEN.includes(what)) return;
    const k = 'gwseen:' + what;
    try { if (localStorage.getItem(k)) return; localStorage.setItem(k, '1'); } catch { /* 사생활 모드 */ }
    postJSON('/api/first-view', { what }).catch(() => {});
  }

  // 못 불러왔을 때 — 왜 비었는지 말해준다.
  function gwFail(e) {
    const box = $('gotList');
    if (box) box.innerHTML = '<div class="gw-fail">업적을 불러오지 못했어요.<br>잠시 뒤에 다시 열어보세요.</div>';
    if ($('gotHd')) $('gotHd').style.display = 'none';
    if ($('lockHd')) $('lockHd').style.display = 'none';
    if ($('lockList')) $('lockList').innerHTML = '';
    if ($('gotMore')) $('gotMore').style.display = 'none';
    if ($('lockMore')) $('lockMore').style.display = 'none';
    if ($('totCount')) $('totCount').textContent = '—';
  }

  // 앱을 열자마자 — 성장 공간에 들어가지 않아도 축하는 뜬다.
  //  부팅을 막지 않게 뒤로 미룬다(첫 화면이 먼저 떠야 한다).
  async function gwBootCheck() {
    try {
      const d = await (await fetch('/api/trophies')).json();
      if (!d || !d.ok) return;
      gwData = d;
      if (d.new && d.new.length && !$('gwToastHost').classList.contains('on')) gwCelebrate(d.new);
    } catch { /* 업적은 앱을 막지 않는다 */ }
  }

  // ── 열고 닫기 ──
  async function gwOpen() {
    if (trophyLocked()) return;          // ★잠김 — 어느 경로로 불려도 열리지 않는다
    const ov = $('growOv'); if (!ov) return;
    ov.hidden = false;
    void ov.offsetWidth;
    ov.classList.add('on');
    ov.scrollTop = 0;
    if (!(history.state && history.state.gw)) { history.pushState({ gw: 1 }, ''); gwPushed = true; }
    // ★앱의 방식 그대로 부른다(getJSON 같은 건 이 앱에 없다).
    //  전에 없는 이름을 불렀다가 조용히 실패해 진열장이 빈 채로 떴다 — 화면은 멀쩡한데 아무것도 없었다.
    try {
      const d = await (await fetch('/api/trophies')).json();
      if (!d || !d.ok) throw new Error(d && d.error ? d.error : '응답 없음');
      gwData = d; gwPaint();
      if (d.new && d.new.length) gwCelebrate(d.new);
    } catch (e) {
      console.warn('[업적] 조회 실패', e);
      // ★빈 화면으로 두지 않는다. 아무것도 없는 진열장은 '아직 못 땄나 보다'로 읽혀 오해를 낳는다.
      gwFail(e);
    }
  }
  function gwCloseUI() {
    const ov = $('growOv'); if (!ov) return;
    ov.classList.remove('on');
    setTimeout(() => { if (!ov.classList.contains('on')) ov.hidden = true; }, 260);
  }
  function gwClose() {
    gwCloseUI();
    if (gwPushed && history.state && history.state.gw) { gwPushed = false; history.back(); }
  }

  function initGrowth() {
    const ov = $('growOv'); if (!ov) return;
    $('gwBack').onclick = gwClose;
    ['gotList', 'lockList'].forEach((id) => {
      $(id).addEventListener('click', (e) => {
        const row = e.target.closest('.trow'); if (row) gwDetail(row.getAttribute('data-id'));
      });
    });
    ov.querySelectorAll('.fchip').forEach((c) => {
      c.onclick = () => {
        ov.querySelectorAll('.fchip').forEach((x) => x.classList.remove('on'));
        c.classList.add('on'); gwFilter = c.getAttribute('data-f');
        gwGotExp = false; gwLockExp = false; gwPaint();
      };
    });
    $('gotMore').onclick = () => { gwGotExp = !gwGotExp; gwPaint(); };
    $('lockMore').onclick = () => { gwLockExp = !gwLockExp; gwPaint(); };
    const dsOv = $('dsOv'), platOv = $('platOv');
    $('dsClose').onclick = () => dsOv.classList.remove('on');
    dsOv.addEventListener('click', (e) => { if (e.target === dsOv) dsOv.classList.remove('on'); });
    $('platClose').onclick = () => platOv.classList.remove('on');
    $('platX').onclick = () => platOv.classList.remove('on');
    platOv.addEventListener('click', (e) => { if (e.target === platOv) platOv.classList.remove('on'); });
    const host = $('gwToastHost');
    if (host) host.querySelector('.t-btn').onclick = gwCelebrateClose;
  }

main();
