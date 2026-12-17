# -*- coding: utf-8 -*-
"""가배치 전체 배치표 샘플 — 진짜 앱(index.html + app.js + board-*.js/css)을 그대로 담고 서버 자리에만 가짜 가배치를 끼운다.
켜면 '가배치 전체 배치표'가 바로 열린다. 뒤로를 누르면 홈 가배치 장(전체 보기 단추)이 보인다.
명단 자료: 첫 인자로 JSON({"roster":[이름…]})을 주면 그걸, 없으면 지어낸 이름으로."""
import io, os, re, sys, json

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = sys.argv[1] if len(sys.argv) > 1 else ''
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(ROOT, '_sample_gaboard.html')
MAIN = sys.argv[3] if len(sys.argv) > 3 else ''   # 오늘 본배치 모양({"roster3","teeGrid","dateLabel"}) — 있으면 본배치 전체 배치표도 그린다
PUB = os.path.join(ROOT, 'public')

html = io.open(os.path.join(PUB, 'index.html'), encoding='utf-8').read()
head = html.split('<head>', 1)[1].split('</head>', 1)[0]
body = html.split('<body>', 1)[1].rsplit('</body>', 1)[0]
head = re.sub(r'<link rel="manifest"[^>]*>', '', head)
head = re.sub(r'<link rel="apple-touch-icon"[^>]*>', '', head)
body = re.sub(r'<script src="/html2pdf[^"]*"></script>', '', body)

def inline_css(m):
    p = os.path.join(PUB, m.group(1))
    return '<style>\n' + io.open(p, encoding='utf-8').read() + '\n</style>' if os.path.exists(p) else ''
def inline_js(m):
    p = os.path.join(PUB, m.group(1))
    return '<script>\n' + io.open(p, encoding='utf-8').read() + '\n</script>' if os.path.exists(p) else ''
head = re.sub(r'<link rel="stylesheet" href="/([\w.-]+\.css)">', inline_css, head)
body = re.sub(r'<link rel="stylesheet" href="/([\w.-]+\.css)">', inline_css, body)

if SRC and os.path.exists(SRC):
    names = json.load(io.open(SRC, encoding='utf-8'))['roster']
else:
    names = ['강아란', '박선하', '배문숙', '전호성', '정민철', '우정민', '박수현', '오동현', '김홍구', '김상미'] + ['캐디%02d' % i for i in range(11, 47)]
ME = '김홍구'
CUT = 17
times, h, m = [], 10, 6
while len(times) < CUT:
    if (h, m) not in [(10, 41), (11, 23)]:          # 빈 시각이 섞인 날
        times.append('%02d:%02d' % (h, m))
    m += 7
    if m >= 60: h, m = h + 1, m - 60
rows = [{'n': i + 1, 'name': nm, 'tee': times[i] if i < CUT else ''} for i, nm in enumerate(names)]
my = names.index(ME) + 1 if ME in names else 0
BOARD = {'date': '2026-12-18', 'month': 12, 'day': 18, 'dow': '금', 'dayWord': '내일', 'seenAt': '오늘 13:20',
         'parts': [{'part': '2', 'label': '단부제', 'danbu': True, 'cut': CUT, 'myPos': my, 'rows': rows}]}
i = my - 1
a = max(0, i - 3); b = min(len(names), a + 6); a = max(0, b - 6)
CARD = {'status': 'work' if my <= CUT else 'spare', 'part': '단부제', 'pos': my, 'cut': CUT, 'spareRank': 0,
        'tee': times[i] if 0 <= i < CUT else '', 'near': [{'n': k + 1, 'name': names[k]} for k in range(a, b)],
        'date': '2026-12-18', 'dateLabel': '12월 18일 (금) · 내일', 'dateShort': '12/18', 'seenAt': '오늘 13:20'}

TODAY = {'ok': True}
if MAIN and os.path.exists(MAIN):
    mb = json.load(io.open(MAIN, encoding='utf-8'))
    ros = mb['roster3']; grid = mb['teeGrid']
    mp = next((i + 1 for i, c in enumerate(ros) if re.sub(r'\(.*?\)', '', c).strip() == ME), 0)
    g = next((x for x in grid if x['pos'] == mp), {})
    st = {'part': '2부', 'status': 'assigned', 'myPosition': mp, 'cutLine': len(grid), 'roster3': ros, 'teeGrid': grid,
          'teeTime': g.get('time', ''), 'course': g.get('course', ''), 'date': mb.get('dateLabel', '')}
    TODAY = {'ok': True, 'date': mb.get('dateLabel', ''), 'dayOffset': 0, 'primaryPart': '2', 'danbu': True, 'state': st,
             'rounds': [dict(st, part='2', danbu=True)], 'swaps': {}}

FAKE = r"""
<script>
/* 샘플 전용 — 서버인 척하는 장부. 화면과 움직임은 배포될 앱 그대로입니다. */
(function () {
  var BOARD = @@BOARD@@, CARD = @@CARD@@, TODAY = @@TODAY@@;
  var ROUTES = {
    '/api/me': function () { return { ok: true, authed: true, googleEnabled: true, status: 'active',
      user: { id: 1, role: 'member', name: '김홍구' }, profile: { boardName: '김홍구', part: '3', caddieType: 'part3', commuteMin: 40 }, prefs: { texts: {} } }; },
    '/api/provisional': function () { return { ok: true, card: CARD }; },
    '/api/provisional/board': function () { return { ok: true, board: BOARD }; },
    '/api/today': function () { return TODAY; },
  };
  var realFetch = window.fetch;
  window.fetch = function (url, opt) {
    var u = String(url && url.url ? url.url : url);
    var p = u.split('?')[0].replace(/^https?:\/\/[^/]+/, '');
    var fn = ROUTES[p];
    if (!fn && p.indexOf('/api/') !== 0) return realFetch.apply(window, arguments);
    var o = fn ? fn() : { ok: true };
    return Promise.resolve({ ok: true, status: 200, json: function () { return Promise.resolve(o); },
      text: function () { return Promise.resolve(JSON.stringify(o)); } });
  };
  if (navigator.serviceWorker) { try { navigator.serviceWorker.register = function () { return Promise.reject(new Error('샘플')); }; } catch (e) { /* 무해 */ } }
  if (/shot/.test(location.search)) document.write('<style>#gaFull{transition:none!important}</style>');
  window.addEventListener('load', function () {
    setTimeout(function () {
      if (/home/.test(location.search)) { try { gaGo(1, false); } catch (e) {} return; }
      if (/ga/.test(location.search)) { if (window.openGaFull) openGaFull(); }
      else { try { showView('board'); } catch (e) { console.error(e); } }
      if (/top/.test(location.search)) setTimeout(function () { var sc = document.querySelector('#gaFull .gaf-sc'); if (sc) sc.scrollTop = 0; var mn = document.querySelector('main'); if (mn) mn.scrollTop = 0; }, 900);
      if (/time/.test(location.search)) setTimeout(function () { var b = document.querySelector('#gaFullIn .fbx-seg button[data-o=time]'); if (b) b.click(); }, 300);
    }, 600);
  });
})();
</script>
""".replace('@@BOARD@@', json.dumps(BOARD, ensure_ascii=False)).replace('@@CARD@@', json.dumps(CARD, ensure_ascii=False)).replace('@@TODAY@@', json.dumps(TODAY, ensure_ascii=False))

body = body.replace('<script src="/app.js"></script>', FAKE + '<script src="/app.js"></script>', 1)
body = re.sub(r'<script src="/([\w.-]+\.js)"></script>', inline_js, body)
io.open(OUT, 'w', encoding='utf-8').write(head + '\n' + body)
sys.stdout.write('%s  %d bytes\n' % (OUT, os.path.getsize(OUT)))
