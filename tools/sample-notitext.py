# -*- coding: utf-8 -*-
"""알림 문구 수정 샘플 — 진짜 앱(index.html + app.js)을 그대로 담고 서버 자리에만 가짜 장부를 끼운다.
켜면 설정 > 알림 문구 수정 목록이 열린다. 고르고 저장하면 샘플 안에서만 기억한다."""
import io, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, '_sample_notitext.html')

html = io.open(os.path.join(ROOT, 'public', 'index.html'), encoding='utf-8').read()
appjs = io.open(os.path.join(ROOT, 'public', 'app.js'), encoding='utf-8').read()
head = html.split('<head>', 1)[1].split('</head>', 1)[0]
body = html.split('<body>', 1)[1].rsplit('</body>', 1)[0]
head = re.sub(r'<link rel="manifest"[^>]*>', '', head)
head = re.sub(r'<link rel="apple-touch-icon"[^>]*>', '', head)
body = re.sub(r'<script src="/html2pdf[^"]*"></script>', '', body)
assert '<script src="/app.js"></script>' in body

FAKE = r"""
<script>
/* 샘플 전용 — 서버인 척하는 장부. 화면과 움직임은 배포될 앱 그대로입니다. */
(function () {
  var prefs = { leaveBefore: 10, teeBefore: 15, texts: {} };
  var ROUTES = {
    '/api/me': function () { return { ok: true, authed: true, googleEnabled: true, status: 'active',
      user: { id: 1, role: 'member', name: '김홍구' }, profile: { boardName: '김홍구', part: '3', caddieType: 'part3', commuteMin: 40 }, prefs: prefs }; },
    '/api/prefs': function (b) {
      if (b.texts) for (var k in b.texts) { if (b.texts[k] == null) delete prefs.texts[k]; else prefs.texts[k] = b.texts[k]; }
      ['leaveBefore', 'teeBefore'].forEach(function (k) { if (b[k] !== undefined) prefs[k] = b[k]; });
      return { ok: true, prefs: JSON.parse(JSON.stringify(prefs)) };
    },
    // 근무 일지 보기(?journal) — 12월 일부. 14·16·17일은 단부제 날(서버가 danbu:true 를 얹어 준다)
    '/api/journal': function () {
      var W = function (d, tee, extra) { var o = { date: '2026-12-' + d, kind: 'work', teeTime: tee, rounds: { '2': { kind: 'work', teeTime: tee } },
        effParts: ['2'], work: true, settled: true, payable: true }; for (var k in extra || {}) o[k] = extra[k]; return o; };
      var S = function (d, extra) { var o = { date: '2026-12-' + d, kind: 'spare', rounds: { '2': { kind: 'spare' } } }; for (var k in extra || {}) o[k] = extra[k]; return o; };
      return { ok: true, days: [W('01', '12:40'), S('02'), W('03', '11:37'), W('04', '12:54'), W('05', '12:19'), S('06'), S('07'), S('08'), S('09'), S('10'),
        W('12', '13:36'), W('13', '13:01'), S('14', { danbu: true }), S('15'), S('16', { danbu: true }), W('17', '10:48', { danbu: true })] };
    },
  };
  var realFetch = window.fetch;
  window.fetch = function (url, opt) {
    var u = String(url && url.url ? url.url : url);
    var p = u.split('?')[0].replace(/^https?:\/\/[^/]+/, '');
    var fn = ROUTES[p];
    if (!fn && p.indexOf('/api/') !== 0) return realFetch.apply(window, arguments);
    var b = {}; try { b = JSON.parse((opt && opt.body) || '{}'); } catch (e) { b = {}; }
    var o = fn ? fn(b) : { ok: true };
    return Promise.resolve({ ok: true, status: 200, json: function () { return Promise.resolve(o); },
      text: function () { return Promise.resolve(JSON.stringify(o)); } });
  };
  if (navigator.serviceWorker) { try { navigator.serviceWorker.register = function () { return Promise.reject(new Error('샘플')); }; } catch (e) { /* 무해 */ } }
  // 그림 뜨기용(#shot) — 미끄러져 들어오는 움직임을 끈다. 평소 샘플엔 영향 없음
  if (/shot/.test(location.search)) document.write('<style>.mpg,.mpg *{transition:none!important;animation:none!important}</style>');
  window.addEventListener('load', function () {
    var n = 0, t = setInterval(function () {
      if (++n > 50) return clearInterval(t);
      if (typeof meState !== "undefined" && meState && meState.authed) { clearInterval(t); try { if (/journal/.test(location.search)) { jViewY = 2026; jViewM = 12; showView('worklog'); var jd = location.search.match(/jd(\d\d)/); if (jd) setTimeout(function () { openDayEditor('2026-12-' + jd[1]); }, 400); return; } openSettings(); openTxList(); var m = location.search.match(/ed(\d)/); if (m) openTxEd(+m[1]); } catch (e) { console.error(e); } }
    }, 100);
  });
})();
</script>
"""
body = body.replace('<script src="/app.js"></script>', FAKE + '<script>\n' + appjs + '\n</script>')
io.open(OUT, 'w', encoding='utf-8').write(head + '\n' + body)
sys.stdout.write('%s  %d bytes\n' % (OUT, os.path.getsize(OUT)))
