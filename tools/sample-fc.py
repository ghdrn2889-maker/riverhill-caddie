# -*- coding: utf-8 -*-
"""순번 계산기(메뉴 한 장) 샘플 — 진짜 앱(올라가 있는 index.html + app.js + 새 fc.js/fc.css)을 그대로 담고
서버 자리에만 /api/forecast/me 답을 끼운다. 켜면 메뉴 → '순번 계산기'가 바로 열린다.
첫 인자: 서버에서 뽑은 forecastFor 결과 JSON(없으면 안 만든다). 둘째 인자: 내보낼 파일."""
import io, os, re, sys, json, subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC, OUT = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else os.path.join(ROOT, '_sample_fc.html'))
PUB = os.path.join(ROOT, 'public')

def head_file(rel):   # 올라가 있는 판(깃 HEAD) — 작업 사본의 승인 안 된 고침이 샘플에 섞이지 않게
    return subprocess.run(['git', 'show', 'HEAD:' + rel], cwd=ROOT, capture_output=True).stdout.decode('utf-8')
def pub(name):
    p = os.path.join(PUB, name)
    # 디자인 시안 — FC_JS / FC_CSS 로 다른 판을 끼워 볼 수 있다(없으면 작업 사본)
    if name == 'fc.js' and os.environ.get('FC_JS'): p = os.environ['FC_JS']
    if name == 'fc.css' and os.environ.get('FC_CSS'): p = os.environ['FC_CSS']
    if name in ('fc.js', 'fc.css'): return io.open(p, encoding='utf-8').read()
    return head_file('public/' + name)

html = head_file('public/index.html')
if '/fc.css' not in html: html = html.replace('<link rel="stylesheet" href="/board-ga.css">', '<link rel="stylesheet" href="/board-ga.css">\n  <link rel="stylesheet" href="/fc.css">', 1)
if '/fc.js' not in html: html = html.replace('<script src="/board-ga.js"></script>', '<script src="/board-ga.js"></script>\n  <script src="/fc.js"></script>', 1)
head = html.split('<head>', 1)[1].split('</head>', 1)[0]
body = html.split('<body>', 1)[1].rsplit('</body>', 1)[0]
head = re.sub(r'<link rel="manifest"[^>]*>', '', head)
head = re.sub(r'<link rel="apple-touch-icon"[^>]*>', '', head)
body = re.sub(r'<script src="/html2pdf[^"]*"></script>', '', body)
css = lambda m: '<style>\n' + pub(m.group(1)) + '\n</style>'
js = lambda m: '<script>\n' + pub(m.group(1)) + '\n</script>'
head = re.sub(r'<link rel="stylesheet" href="/([\w.-]+\.css)">', css, head)
body = re.sub(r'<link rel="stylesheet" href="/([\w.-]+\.css)">', css, body)

FC = json.load(io.open(SRC, encoding='utf-8'))
FAKE = r"""
<script>
/* 샘플 전용 — 서버인 척하는 장부. 화면과 움직임은 배포될 앱 그대로입니다. 숫자는 12/18 아침 서버가(휴무 어림·신청 글·이달 셈 넣고) 실제로 계산한 줄 전체 어림입니다. */
(function () {
  var FC = @@FC@@;
  var ROUTES = {
    '/api/me': function () { return { ok: true, authed: true, googleEnabled: true, status: 'active',
      user: { id: 1, role: 'member', name: '김홍구' }, profile: { boardName: '김홍구', part: '3', caddieType: 'part3', commuteMin: 40 }, prefs: { texts: {} } }; },
    '/api/forecast/me': function () { return FC; },
    // 연락처 — 샘플은 가짜 번호(010-0000-0001부터). 진짜 번호는 서버에서만
    '/api/contacts': function () { var o = {}, k = 0; JSON.stringify(FC).replace(/"(?:name|holder)":"([가-힣]{2,4})"/g, function (m, n) { if (!o[n]) o[n] = '0100000' + String(++k + 10000).slice(1); return m; }); return { ok: true, phones: o }; },
    // 한도 저장 — 샘플에선 이 화면 안에서만 바뀐다(서버엔 안 감)
    '/api/forecast/quota': function (opt) {
      var q = {}; try { q = JSON.parse(opt.body); } catch (e) { /* 무해 */ }
      var v = {}; ['휴무', '조출'].forEach(function (g) { if (q[g] != null && q[g] !== '') v[g] = Number(q[g]); });
      FC.days.forEach(function (d) {
        if (!d.month || d.month.ym !== q.ym) return;
        d.month.quota = Object.keys(v).length ? v : null;
        (d.applies || []).forEach(function (a) { var lim = v[a.group]; a.full = lim != null && a.tally && a.tally.out >= lim ? 1 : 0; });
      });
      return { ok: true }; },
  };
  var realFetch = window.fetch;
  window.fetch = function (url, opt) {
    var u = String(url && url.url ? url.url : url);
    var p = u.split('?')[0].replace(/^https?:\/\/[^/]+/, '');
    var fn = ROUTES[p];
    if (!fn && p.indexOf('/api/') !== 0) return realFetch.apply(window, arguments);
    var o = fn ? fn(opt || {}) : { ok: true };
    return Promise.resolve({ ok: true, status: 200, json: function () { return Promise.resolve(o); },
      text: function () { return Promise.resolve(JSON.stringify(o)); } });
  };
  if (navigator.serviceWorker) { try { navigator.serviceWorker.register = function () { return Promise.reject(new Error('샘플')); }; } catch (e) { /* 무해 */ } }
  window.addEventListener('load', function () {
    setTimeout(function () {
      try { menuOpen(); } catch (e) { console.error(e); }
      if (!/menu/.test(location.search)) setTimeout(function () { if (window.fcOpen) fcOpen(); }, 500);
    }, 900);
  });
})();
</script>
""".replace('@@FC@@', json.dumps(FC, ensure_ascii=False))

body = body.replace('<script src="/app.js"></script>', FAKE + '<script src="/app.js"></script>', 1)
body = re.sub(r'<script src="/([\w.-]+\.js)"></script>', js, body)
io.open(OUT, 'w', encoding='utf-8').write(head + '\n' + body)
sys.stdout.write('%s  %d bytes\n' % (OUT, os.path.getsize(OUT)))
