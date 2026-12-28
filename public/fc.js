// 순번 계산기(관제판) — 메뉴의 한 장(12/17 사용자: "순번 계산기 기능을 우리 앱 안에", 전원·따로 메뉴,
//  "개인이더라도 그날 캐디들 전체 배치표가 어떤 식으로 움직일 건지 실시간으로 변동되는 관제 화면").
//  날짜마다 줄 전원의 차례·예상 마감선·사람마다 근무 가능성을 보여 주고, 열려 있는 동안 1분마다 새로 받는다.
//  서버 /api/forecast/me. ★참고용 어림이다 — 근무 기록·수입·알림에는 아무 데도 안 쓴다. 본배치가 나온 날은 본배치 그대로.
//  ★app.js 를 고치지 않고 메뉴 목록(MENU_ITEMS)·아이콘·하위 페이지(MENU_PAGES)에 한 칸 끼워 넣는다.
(function () {
  if (typeof MENU_ITEMS === 'undefined' || typeof MENU_PAGES === 'undefined') return;
  function $(id) { return document.getElementById(id); }
  function e(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // 전체 메뉴에서도 홈과 같은 예측 그래프와 계산기 아이콘을 사용한다.
  MENU_ICONS.calc = '<rect x="3" y="3" width="26" height="26" rx="6" fill="#e0f3ff"/><g stroke="none"><rect x="7.5" y="17" width="4" height="7" rx="1.6" fill="#56b6d7"/><rect x="14" y="12.5" width="4" height="11.5" rx="1.6" fill="#308eb5"/><rect x="20.5" y="8" width="4" height="16" rx="1.6" fill="#17668f"/></g>';
  MENU_PAGES.fc = { t: '근무 예측', html: '<div class="fc" id="fcRoot" data-theme="fc"><div class="fc-load"></div></div>' };
  var at = MENU_ITEMS.findIndex(function (x) { return x.k === 'ask'; });
  MENU_ITEMS.splice(at >= 0 ? at + 1 : MENU_ITEMS.length - 1, 0, { k: 'calc', t: '근무 예측', go: open });
  // 배치표 계산기(12/21 사용자 "순번 계산기 안의 배치표 계산을 따로") — 메뉴 한 칸 더, 순번 계산기 바로 밑. 같은 자료(J)를 같이 쓴다.
  MENU_ICONS.bpcalc = '<path d="M6 6v3q0 7 10 7T26 6M6 26v-3q0-7 10-7t10 10"/><rect x="2" y="3" width="8" height="6" rx="2.5" fill="#a7e6c7"/><rect x="22" y="3" width="8" height="6" rx="2.5" fill="#ffce87"/><rect x="2" y="23" width="8" height="6" rx="2.5" fill="#ffce87"/><rect x="22" y="23" width="8" height="6" rx="2.5" fill="#afdfff"/><rect x="10" y="11.5" width="12" height="9" rx="3.5" fill="#ffb655"/>';
  MENU_PAGES.bp = { t: '배치표 계산기', html: '<div class="fc" id="bpRoot" data-theme="fc"><div class="fc-load"></div></div>' };
  var at2 = MENU_ITEMS.findIndex(function (x) { return x.k === 'calc'; });
  MENU_ITEMS.splice(at2 + 1, 0, { k: 'bpcalc', t: '배치표 계산기', go: openBp });

  var J = null, SEL = '', PREV = {}, timer = 0, OPEN = {}, REST = false, MODE = 'fc';
  var FOCUS = '';
  function openAt(mode,iso,part) {
    swHide();
    MODE = mode; openMenuPage(mode); J = null; SEL = typeof iso === 'string' ? iso : '';
    FOCUS = SEL && /^[123]$/.test(String(part)) ? String(part) : '';
    PREV = {}; load(); clearInterval(timer); timer = setInterval(tick, 60000);
  }
  function open(iso,part) { openAt('fc',iso,part); }
  function openBp(iso,part) { openAt('bp',iso,part); }
  function rootEl() { return $(MODE === 'fc' ? 'fcRoot' : MODE === 'sw' ? 'swRoot' : 'bpRoot'); }
  function alive() { var r = rootEl(), ov = $('mpgOv'); return !!(r && ov && !ov.hidden); }
  function tick() { if (!alive()) { clearInterval(timer); return; } if (document.visibilityState === 'visible') load(); }
  function load() {
    var root = rootEl(), account = briefAccount;
    var slot = root && root.querySelector('.fc-load');
    var done = slot ? DidiWait.begin(MODE === 'bp' ? '배치표를 계산해요' : '근무 가능성을 살펴봐요', slot) : null;
    fetch('/api/forecast/me', { cache: 'no-store' }).then(function (r) { return r.json(); })
      .then(function (j) { if (account !== briefAccount || root !== rootEl() || !alive()) return; var first = !J; publishForecast(j); render(!first); })
      .catch(function () { if (root === rootEl() && alive() && !J) render(false); })
      .finally(function () { if (done) done(); });
  }
  window.fcOpen = open;
  window.homeProvisionalDay = function (today) {
    return J?.days?.find(d => d.iso > today && !d.isBoard && d.line?.gaOrder)?.iso;
  };
  window.homeForecast = function (iso) {
    var day = J && Array.isArray(J.days) && J.days.find(function (d) { return d.iso === iso; });
    if (!day || day.isBoard || !Array.isArray(day.line?.rows) || !J.me) return null;
    var mine = myOf(day);
    return mine && !mine.off && Number.isFinite(mine.prob) ? mine.prob : null;
  };
  window.homeBoardDay = function () { return J && J.boardISO || ''; };   // 본배치가 나온 마지막 날
  window.homeClosed = function (iso) { var d = J && Array.isArray(J.days) && J.days.find(function (x) { return x.iso === iso; }); return !!(d && d.closed); };
  window.bpOpen = openBp;

  function hm(ms) { if (!ms) return ''; var d = new Date(ms + 9 * 3600e3); return ('0' + d.getUTCHours()).slice(-2) + ':' + ('0' + d.getUTCMinutes()).slice(-2); }
  function partName(d, p) { return d && d.danbu ? '단부제' : String(p).split('+').join('·') + '부'; }
  // 그날 모양 — 단부제 / 1·2부 / 한 부만(12/19 사용자 "그날이 단부제인지 1부 2부인지 명확하게")
  function kindOf(d) {
    if (d.closed) return { k: 'none', t: '휴장', s: '이날은 휴장이에요' };
    var ks = Object.keys(d.teams || {}).filter(function (q) { return q === '1' || q === '2'; }).sort();
    if (d.danbu) return { k: 'danbu', t: '단부제', s: '하루에 한 부만 열고, 줄 하나로 나가요' };
    if (ks.length === 2) return { k: 'two', t: '1·2부', s: '1부와 2부로 나뉘고, 줄은 1부에서 2부로 이어져요' };
    if (ks.length === 1) return { k: 'one', t: ks[0] + '부만', s: ks[0] + '부 하나만 열어요' };
    return { k: 'none', t: '모름', s: '이날 열리는 부를 아직 몰라요' };
  }
  // 예상 팀 수 글자 — 근거가 적거나 많이 벌어진 날(서버 wide)은 하나로 못 박지 않고 범위로(12/27 사용자 승인)
  function predN(x) { return x.wide ? x.lo + '~' + x.hi : '약 ' + x.pred; }
  function predDay(d) {   // 그날 하루(부가 둘이면 더해서)
    if (d.isBoard) return null;
    var t = d.teams || {}, o = null;
    ['1', '2'].forEach(function (q) { var x = t[q]; if (!x || x.pred == null) return; o = o || { pred: 0, lo: 0, hi: 0, wide: 0 };
      o.pred += x.pred; o.lo += x.lo != null ? x.lo : x.pred; o.hi += x.hi != null ? x.hi : x.pred; if (x.wide) o.wide = 1; });
    return o;
  }
  function kindBand(d) {
    var K = kindOf(d), t = d.teams || {};
    var nOf = function (x) { return !x ? null : x.board != null ? x.board : x.pred != null ? x.pred : null; };
    var txt = function (x) { return !x ? '못 셈' : x.board != null ? '본배치 ' + x.board + '팀' : x.pred != null ? predN(x) + '팀' : '못 셈'; };
    var parts = K.k === 'danbu' ? [{ p: '단부제', x: t['2'] || t['1'] }]
      : ['1', '2'].filter(function (q) { return t[q]; }).map(function (q) { return { p: q + '부', x: t[q] }; });
    var cells = parts.map(function (q, i) { var n = nOf(q.x);
      return '<li class="fc-kp p' + (K.k === 'danbu' ? 'd' : q.p.charAt(0)) + '" style="flex-grow:' + Math.max(4, n || 0) + '"><b>' + e(q.p) + '</b><span>' + e(txt(q.x)) + '</span></li>'; }).join('');
    return '<section class="fc-kind k-' + K.k + '" aria-label="' + e(d.label + ' ' + K.t + ' 날') + '">'
      + '<div class="fc-kind-h"><b>' + e(K.t) + '</b><span>' + e(K.s) + '</span></div>'
      + (cells ? '<ol class="fc-kind-bar">' + cells + '</ol>' : '') + '</section>';
  }
  function sumTeams(d, key) { var t = d.teams || {}, n = 0, has = false;
    ['1', '2'].forEach(function (q) { var x = t[q]; if (x && x[key] != null) { n += x[key]; has = true; } }); return has ? n : null; }
  function cutPos(L) { var x = 0; L.rows.slice(0, L.cut).forEach(function (r) { if (!r.gaOff) x++; }); return x; }
  function hero(d) {
    var K = kindOf(d), m = myOf(d), t = d.teams || {}, pre = '', num = '', unit = '', pill = '', said = '';
    if (FOCUS && d.isBoard && J.board?.[FOCUS]) {
      var selected = J.board[FOCUS];
      var own = selected.rows.find(row => row.name === J.me && !row.unsure);
      if (!own && offOf(d)) return '<p class="fc-empty">본배치 근무표에 ' + e(offRo(d)) + ' 올라 있어요.</p>' + kindTiles(d, K);
      if (!own) {
        var unclear = !J.me || selected.rows.some(row => row.unsure && (row.name === J.me || row.holder === J.me));
        return '<p class="fc-empty">' + e(partName(d, FOCUS)) + ' · ' + (unclear ? '순번 확인 필요' : '순번 제외') + '</p>' + kindTiles(d, K);
      }
      m = { part:FOCUS, no:own.no, work:own.work, tee:own.tee, cut:selected.cut };
    }
    var tot = d.isBoard ? sumTeams(d, 'board') : (d.line && d.line.all ? d.line.all.pred : sumTeams(d, 'pred'));
    var kname = K.k === 'two' ? '1·2부 합쳐' : K.t;
    if (d.isBoard) {
      if (m) { pre = K.k === 'two' && m.part ? m.part + '부' : ''; num = m.no; unit = '번';
        pill = m.work ? '<span class="fc-pill w">본배치 근무</span>' : '<span class="fc-pill s">스페어 ' + Math.max(1, m.no - m.cut) + '번</span>';
        var bp = J.board && J.board[m.part];
        said = m.work ? (m.tee ? m.tee + (m.teeAlt ? ' 또는 ' + m.teeAlt : '') + ' 티오프예요.' : '근무예요.') : (pre ? pre + '는 ' : '') + (bp ? bp.cut + '팀' : '') + '까지 근무라 스페어예요.'; }
      else if (outOf(d)) { var O = outOf(d); num = 0; unit = '%'; pill = '<span class="fc-pill ' + band(0) + '">배치 휴무</span>';
        said = ''; }
      else if (offOf(d)) { num = offOf(d); said = '본배치 근무표에 ' + offRo(d) + ' 올라 있어요.'; }
      else { num = '없음'; said = '본배치에 내 이름이 없어요.'; }
    } else if (m && m.off) { num = m.off; said = '가배치 근무표에 ' + m.off + '(으)로 올라 있어 줄에서 빠져요.'; }
    else if (m) { var X0 = wxCalc(d); num = X0 && X0.A && X0.p0 != null && X0.p1 < X0.p0 ? X0.p0 : m.prob; unit = '%'; var bd = band(m.prob);
      pill = '<span class="fc-pill ' + bd + '">' + word(m.prob) + '</span>';
      said = ''; }
    else { num = '못 셈'; said = d.stop || '줄에서 내 이름을 못 찾았어요.'; }
    var big = (pre ? '<span class="pre">' + e(pre) + '</span>' : '') + '<b class="num' + (typeof num === 'number' ? '' : ' word') + '">' + e(num) + '</b>' + (unit ? '<span class="u">' + unit + '</span>' : '');
    return '<section class="fc-hero">'
      + '<div class="fc-hl"><span class="lb">' + e(d.label) + (d.isBoard ? ' 본배치 내 자리' : ' 내 근무 가능성') + '</span><span class="fc-kt k-' + K.k + '">' + e(K.t) + '</span></div>'
      + (function () { var ws = d.isBoard ? '' : wxSide(d);   // 날씨 확률이 붙는 날은 본 퍼센트를 흐린 회색으로(12/20 사용자)
          return '<div class="fc-hn' + (ws ? ' wxon' : '') + '">' + big + ws + pill + '</div>'; })()
      + (said ? '<p class="fc-hs">' + e(said) + '</p>' : '')
      + dayHint(d)
      + (wxOf(d) ? '<p class="fc-hw">' + wxLine(d, true) + '<i>골프장 예보</i></p>' : '')
      + '</section>'
      + kindTiles(d, K) + apBand(d);
  }
  // 그날 모양 — 홈 위젯처럼 옅은 색면 칸. 1·2부 = 두 칸, 단부제 = 한 칸
  function kindTiles(d, K) {
    var t = d.teams || {}, qs = K.k === 'danbu' ? [t['2'] ? '2' : '1'] : ['1', '2'].filter(function (q) { return t[q]; });
    if (!qs.length) return '';
    var nm = function (q) { return K.k === 'danbu' ? '단부제' : q + '부'; };
    if (d.isBoard) {
      return '<div class="fc-kw"><ul class="fc-tc bd">' + qs.map(function (q) { var x = t[q];
        return '<li><p class="tc-h"><b>' + e(nm(q)) + '</b><span>본배치 기준</span></p><p class="tc-n"><span class="now"><b>' + (x.board != null ? x.board : '—') + '</b><u>팀</u></span></p></li>'; }).join('') + '</ul></div>';
    }
    // 두 부의 막대는 같은 눈금(12/24 사용자 — 같은 6팀인데 길이가 달라 보였다). 끝 = 그날 부들 가운데 가장 많이 받을 수 있는 팀 수
    var scale = Math.max.apply(null, qs.map(function (q) { var y = t[q]; return Math.max(y.cap || 0, y.booked || 0, y.pred || 0, 1); }));
    var cards = qs.map(function (q) {
      var x = t[q], bk = x.booked, pr = x.pred, lo = x.lo, hi = x.hi, over = !x.wide && bk != null && pr != null && bk > pr && !(d.wxAdj && d.wxAdj.falling);   // 궂은 날 빠지는 중이면 예상이 지금보다 적은 게 맞다
      // 지금 예약(진하게) → 예상까지 찰 자리(옅게, 같은 굵기), 그 뒤는 비움
      var top = scale, pc = function (v) { return Math.max(0, Math.min(100, v / top * 100)).toFixed(1) + '%'; };
      var bar = '<span class="tc-bar" aria-hidden="true">'
        + (!over && pr != null && bk != null && (x.wide ? hi : pr) > bk ? '<i class="can" style="width:' + pc(x.wide ? hi : pr) + '"></i>' : '')
        + (bk != null ? '<i class="bk" style="width:' + pc(bk) + '"></i>' : '')
        + (!over && !x.wide && pr != null ? '<i class="pr" style="left:' + pc(pr) + '"></i>' : '') + '</span>';
      var right = over
        ? '<span class="pre tc-over"><small>예상보다</small><b>' + (bk - pr) + '</b><u>팀 많아요</u></span>'
        : '<span class="pre"><small>그날 예상</small><b>' + (pr != null ? predN(x) : '—') + '</b><u>팀</u></span>';
      var note = pr == null ? '예상을 못 셌어요' : over ? '벌써 예상을 넘었어요. 그날 팀이 더 많을 수 있어요' : bk != null && pr > bk ? '그날까지 ' + (pr - bk) + '팀쯤 더 들어올 걸로 봐요' : '지금 예약 그대로 갈 걸로 봐요';
      return '<li><p class="tc-h"><b>' + e(nm(q)) + '</b>' + (x.extra ? '<em class="tc-sh">시간표 바뀐 날</em>' : '') + (x.wide ? '<span>아직 어림이 커요</span>' : !over && lo != null && hi != null ? '<span>예상 ' + (lo === hi ? lo + '팀 안팎' : lo + '~' + hi + '팀 사이') + '</span>' : '') + '</p>'
        + '<p class="tc-n"><span class="now"><small>지금 예약</small><b>' + (bk != null ? bk : '—') + '</b><u>팀</u></span>'
        + '<svg class="tc-ar" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6"/></svg>'
        + right + '</p>'
        + bar + refLine(d, q) + '</li>';
    }).join('');
    return '<div class="fc-kw"><ul class="fc-tc">' + cards + '</ul>' + trendLine(d) + '</div>';
  }
  // 예약이 느는 중인지 빠지는 중인지 한 줄(12/24 사용자 승인) — 이틀 새 1팀은 흔한 흔들림이라 2팀부터
  function trendLine(d) {
    var n = d.trend, bk = d.line && d.line.all && d.line.all.booked != null ? d.line.all.booked : sumTeams(d, 'booked');
    if (n == null || bk == null || Math.abs(n) < 2) return '';
    return '<p class="tc-ref"><span>지금 ' + bk + '팀, 이틀 새 ' + Math.abs(n) + '팀 ' + (n < 0 ? '줄었어요' : '늘었어요') + '</span></p>';
  }
  // 지난 두 겨울 그 요일 보통 팀 수(12/20 사용자 조사) — 5일 뒤부터, 참고값
  function refLine(d, q) {
    var r = d.ref && d.ref.parts && d.ref.parts[q]; if (!r) return '';
    return '<p class="tc-ref"><span>지난 두 겨울 ' + e(d.ref.kind) + ' 보통</span><b>' + r.mid + '팀</b><small>' + r.lo + '~' + r.hi + '팀</small></p>';
  }
  // 펼쳐 보는 칸들 — 신청 글·작년 이맘때·예약 변동·읽는 법
  function fold(title, note, body, open) {
    return '<details class="fc-more"' + (open ? ' open' : '') + '><summary><b>' + title + '</b><span>' + note + '</span></summary><div class="fc-mb">' + body + '</div></details>';
  }
  function more(d) {
    return '';
  }
  function band(p) { return p >= 70 ? 'w' : p >= 30 ? 'h' : 's'; }
  // 개표 방송처럼 근무 가능성을 말 하나로(12/19 사용자 확정): 90↑ 근무 확실 · 70↑ 근무 유력 · 45↑ 유동적 · 30↑ 미지수 · 10↑ 불투명 · 그 밑 희박
  function word(p) { return p >= 90 ? '근무 확실' : p >= 70 ? '근무 유력' : p >= 45 ? '유동적' : p >= 30 ? '미지수' : p >= 10 ? '불투명' : '희박'; }
  function digits(n) { return String(n).split('').map(function (c) { return '<span class="fc-fl">' + c + '</span>'; }).join(''); }

  // 본배치 날 줄 밖 — 대바로 내 칸을 넘겼거나 순번 밖(배치 휴무). 근무 가능성 0%로 센다.
  function outOf(d) { return J && d && d.isBoard && !J.mine && J.mineOut ? J.mineOut : null; }
  // 본배치 근태칸에 휴무·휴가·병가·당번으로 올라 줄에 없는 날(12/26)
  function offOf(d) { return J && d && d.isBoard && !J.mine && !J.mineOut ? J.mineOff || '' : ''; }
  function offRo(d) { var o = offOf(d); return o + (o === '당번' ? '으로' : '로'); }
  function outSay(o) { return (o.gaveNo ? o.gaveNo + '번을 대바로 ' + (o.gaveTo ? o.gaveTo + '님에게 ' : '') + '넘겨 ' : '') + '순번 밖이에요'; }
  function myOf(d) {
    if (!J) return null;
    if (d.isBoard) return J.mine;
    if (!d.line) return null;
    // 휴가·병가·휴무로 빠진 칸은 차례를 세지 않는다(12/19 사용자)
    var i = -1, n = 0; d.line.rows.forEach(function (r, k) { if (i >= 0) return; if (r.name === J.me) i = k; else if (!r.gaOff) n++; });
    if (i < 0) return null;
    var r0 = d.line.rows[i];
    return r0.gaOff ? { off: r0.gaOff, prob: null } : { pos: d.line.gaOrder && r0.gaAt && r0.gaAt[0] ? r0.gaAt[0][1] : n + 1, prob: r0.prob };
  }

  // ── 관제판: 날마다 한 줄 ─────────────────────────
  //  막대 = 그날 줄. 초록 칠 = 근무로 나가는 자리(마감선까지), 점 = 나. 길이는 일주일 같은 눈금.
  function rowInfo(d) {
    var K = kindOf(d), m = myOf(d), t = d.teams || {}, r = { K: K, cut: null, me: null, big: '', small: '', cls: 'n', teams: '' };
    var tv = function (x) { return !x ? '?' : x.board != null ? x.board : x.pred != null ? predN(x) : '?'; };
    var tn = function (x) { return !x ? '?' : x.board != null ? x.board : x.pred != null ? (x.wide ? predN(x) : x.pred) : '?'; };
    r.teams = K.k === 'two' ? '1부 ' + tn(t['1']) + ' · 2부 ' + tn(t['2']) + '팀' : K.k === 'danbu' ? tv(t['2'] || t['1']) + '팀' : K.k === 'one' ? tv(t['1'] || t['2']) + '팀' : '';
    if (d.isBoard) {
      var bp = m && J.board && J.board[m.part];
      if (m) { r.cut = bp ? bp.cut : m.cut; r.me = m.no; r.big = (K.k === 'two' ? m.part + '부 ' : '') + m.no + '번';
        r.small = m.work ? (m.tee ? m.tee + ' 근무' : '근무') : '스페어 ' + Math.max(1, m.no - m.cut) + '번'; r.cls = m.work ? 'w' : 's'; }
      else if (outOf(d)) { r.big = '순번 밖'; r.small = '배치 휴무 · 0%'; r.cls = band(0); }
      else if (offOf(d)) { r.big = offOf(d); r.small = '줄에서 빠짐'; }
      else { r.big = '이름 없음'; }
      r.tag = '본배치';
    } else if (d.line) {
      r.cut = cutPos(d.line);
      if (m && m.off) { r.big = m.off; r.small = '줄에서 빠짐'; }
      else if (m) { r.me = m.pos; r.big = m.pos + '번째'; r.cls = band(m.prob); r.small = word(m.prob) + ' ' + m.prob + '%'; }
      else r.big = '—';
      r.tag = '어림';
    } else { r.big = '못 셈'; r.small = d.stop ? '팀 수 모름' : ''; r.tag = ''; }
    return r;
  }
  // 그날 줄 전체의 근무 가능성 곡선(높은 사람부터) — 종목 옆 작은 꺾은선 자리. 가파르면 또렷한 날, 납작하면 흐린 날.
  function curve(d) {
    if (d.isBoard) { var m = J.mine, bp = m && J.board && J.board[m.part]; if (!bp) return null;
      return { v: bp.rows.map(function (r) { return r.work ? 100 : 0; }), me: m.no - 1 }; }
    if (!d.line) return null;
    var v = [], me = -1; d.line.rows.forEach(function (r) { if (r.gaOff) return; if (r.name === J.me) me = v.length; v.push(r.prob); });
    return { v: v, me: me };
  }
  function spark(c, cls) {
    var W = 72, H = 30, P = 3;
    if (!c || !c.v.length) return '<svg class="r-sp" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true"><line x1="0" y1="' + (H - P) + '" x2="' + W + '" y2="' + (H - P) + '" class="nil"/></svg>';
    var n = c.v.length, x = function (i) { return n < 2 ? W / 2 : i / (n - 1) * W; }, y = function (p) { return P + (100 - p) / 100 * (H - 2 * P); };
    var pts = c.v.map(function (p, i) { return x(i).toFixed(1) + ',' + y(p).toFixed(1); }).join(' ');
    var dot = c.me >= 0 ? '<circle cx="' + x(c.me).toFixed(1) + '" cy="' + y(c.v[c.me]).toFixed(1) + '" r="3.6" class="me"/>' : '';
    return '<svg class="r-sp ' + cls + '" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true"><line x1="0" y1="' + y(50).toFixed(1) + '" x2="' + W + '" y2="' + y(50).toFixed(1) + '" class="mid"/>'
      + '<polygon points="0,' + (H - P) + ' ' + pts + ' ' + W + ',' + (H - P) + '" class="ar"/><polyline points="' + pts + '" class="ln"/>' + dot + '</svg>';
  }
  // 그날 팀 수가 최근 이틀 예약으로 얼마나 늘고 줄었나(예약 변동 목록에서 그 날짜만 더함)
  function teamMove(d) { var n = 0, has = false; (J.feed || []).forEach(function (f) { if (f.label === d.label) { n += f.delta; has = true; } }); return has ? n : null; }
  // 그날 골프장 예보(WMO 코드) — 선 그림 + 말. 못 받으면 빈 칸.
  // 본배치 날 당일 변동 귀띔(12/20 사용자) — 지난 기록: 배치표 뒤 보통 1~2팀 더 붙고, 비 5mm 넘는 날은 대개 줄었다. 귀띔일 뿐, 본배치 판정은 그대로
  function dayHint(d) {
    if (outOf(d) || offOf(d)) return '';
    if (!d.isBoard) return '';
    var w = wxOf(d), k = w ? wxKind(w.code) : '', wet = w && w.pop >= 60 && (k === 'rain' || k === 'storm' || k === 'snow');
    return wet ? '<p class="fc-dh wet">' + (k === 'snow' ? '눈' : '비') + ' 예보 · 당일 취소로 팀이 줄 수 있어요</p>'
      : '<p class="fc-dh">본배치 뒤에도 추가 팀·취소로 바뀔 수 있어요 · 보통 <b>1~2팀</b> 더 붙어요</p>';
  }
  function wxOf(d) { return J && J.wx && J.wx[d.iso] || null; }
  function wxKind(c) { return c <= 1 ? 'sun' : c === 2 ? 'part' : c === 3 ? 'cloud' : c === 45 || c === 48 ? 'fog' : (c >= 71 && c <= 77) || c === 85 || c === 86 ? 'snow' : c >= 95 ? 'storm' : (c >= 51 && c <= 67) || (c >= 80 && c <= 82) ? 'rain' : 'cloud'; }
  var WXW = { sun: '맑음', part: '구름 조금', cloud: '흐림', fog: '안개', rain: '비', snow: '눈', storm: '뇌우' };
  function wxIcon(k) {
    var cl = '<path d="M7 18h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7 11a3.5 3.5 0 0 0 0 7z"/>';
    var p = { sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/>',
      part: '<circle cx="8.5" cy="8.5" r="3"/><path d="M8.5 2.5v1.3M2.5 8.5h1.3M4.3 4.3l.9.9M12.7 4.3l-.9.9"/><path d="M9 20h8a3.5 3.5 0 0 0 .5-6.96A4.8 4.8 0 0 0 9 14a3 3 0 0 0 0 6z"/>',
      cloud: cl, fog: '<path d="M4 9h16M3 13h18M5 17h14"/>',
      rain: '<path d="M7 15h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7 8a3.5 3.5 0 0 0 0 7z"/><path d="M8.5 18l-1 2.5M12.5 18l-1 2.5M16.5 18l-1 2.5"/>',
      snow: '<path d="M7 15h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7 8a3.5 3.5 0 0 0 0 7z"/><path d="M8 19h.01M12 20.5h.01M16 19h.01"/>',
      storm: '<path d="M7 15h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7 8a3.5 3.5 0 0 0 0 7z"/><path d="M12.5 15.5l-2 3h3l-2 3"/>' }[k];
    return '<svg class="wx-i ' + k + '" viewBox="0 0 24 24" aria-hidden="true">' + p + '</svg>';
  }
  function wxLine(d, long) {
    var w = wxOf(d); if (!w) return '';
    var k = wxKind(w.code), rain = w.pop >= 30;
    return '<span class="wx' + (rain ? ' wet' : '') + '">' + wxIcon(k) + (long ? '<em>' + WXW[k] + '</em>' : '') + '<span class="t">' + w.lo + '° / ' + w.hi + '°</span>' + (rain ? '<span class="p">' + (k === 'snow' ? '눈' : '비') + ' ' + w.pop + '%</span>' : '') + '</span>';
  }
  // 통째 휴장인 날(12/24 축소 운영 공지) — 확률 대신 '휴장', 순번은 다음 영업일로 그대로 이어진다
  function nextOpen(d) { return J.days.find(function (x) { return x.iso > d.iso && !x.closed; }); }
  function closedSay(d) { var n = nextOpen(d); return n ? '다음 영업일은 ' + n.label + '이에요.' : ''; }
  function closedView(d) {
    return '<section class="fc-hero"><div class="fc-hl"><span class="lb">' + e(d.label) + '</span></div><div class="fc-hn"><b class="num word">휴장</b></div>'
      + '<p class="fc-hs">' + e(closedSay(d)) + ' 순번은 멈췄다가 그날 이어져요.</p>' + (wxOf(d) ? '<p class="fc-hw">' + wxLine(d, true) + '<i>골프장 예보</i></p>' : '') + '</section>';
  }
  // 맨 위 날짜 띠 — 날마다 '내 근무 가능성' 하나만 크게
  function strip() {
    var chips = J.days.map(function (d) {
      var r = rowInfo(d), K = r.K, wd = (d.label.match(/\((.)\)/) || [])[1] || '', md0 = d.label.replace(/\(.\)/, '');
      var m = myOf(d), val, wl;
      if (d.isBoard) { val = outOf(d) ? '0%' : r.cls === 'w' ? '근무' : r.cls === 's' ? '스페어' : offOf(d) || '—'; wl = outOf(d) ? '배치 휴무' : '본배치'; }
      else if (d.closed) { val = '휴장'; wl = ''; }
      else if (m && m.off) { val = m.off; wl = '줄에서 빠짐'; }
      else if (m && m.prob != null) { val = m.prob + '%'; wl = word(m.prob); }
      else { val = '—'; wl = '못 셈'; }
      var w = wxOf(d);
      // ★날씨로 내 근무 가능성이 내려가는 날 — 칸을 빨갛게, 떨어질 만큼(−N%)을 적는다(12/22 사용자). 값은 날씨 영향 카드와 같은 wxCalc.
      var X = !d.isBoard && m && !m.off && m.prob != null ? wxCalc(d) : null;
      var dn = X && X.p0 != null && X.p1 != null && X.p1 < X.p0 ? X.p0 - X.p1 : 0;
      // ★큰 값 = 날씨 전, 아래 화살표 = 날씨 반영 뒤 값(12/24 사용자 — '1% ↓17%'가 1%에서 더 내려간다로 읽혔다)
      if (dn) val = X.p0 + '%';
      var lab = d.label + ', ' + (d.isBoard ? '본배치 ' + val : '내 근무 가능성 ' + val + ' ' + wl) + (dn ? ', ' + X.why + (X.A ? ' 예보를 넣으면 ' : (X.why === '눈' ? '이면 ' : '면 ')) + X.p1 + '%' : '') + (w ? ', 예보 ' + WXW[wxKind(w.code)] + ' 최저 ' + w.lo + '도 최고 ' + w.hi + '도' + (w.pop >= 30 ? ' 비나 눈 ' + w.pop + '%' : '') : '');
      return '<button type="button" role="tab" class="fc-day fc-chip k-' + K.k + (dn ? ' wxd' : '') + (d.iso === SEL ? ' on' : '') + '" data-iso="' + d.iso + '" aria-selected="' + (d.iso === SEL) + '" aria-label="' + e(lab) + '">'
        + '<span class="c-d">' + e(md0) + ' <i>' + e(wd) + '</i></span>'
        + '<b class="c-v ' + r.cls + '">' + e(val) + '</b>'
        + (dn ? '<span class="c-dn" aria-hidden="true"><svg viewBox="0 0 12 12"><path d="M6 2v8M2.5 6.5L6 10l3.5-3.5"/></svg>' + X.p1 + '%</span>' : '')
        + '<span class="c-x">' + (w ? '<span class="c-x1">' + wxIcon(wxKind(w.code)) + (w.pop >= 30 ? '<em>' + w.pop + '%</em>' : '') + '</span><span class="c-x2">' + w.lo + '° / ' + w.hi + '°</span>' : '<span class="c-x1"></span><span class="c-x2">예보 없음</span>') + '</span>'
        + '</button>';
    }).join('');
    return '<section class="fc-top"><div class="fc-days" role="tablist">' + chips + '</div></section>';
  }

  // ── 그날 요약: 큰 숫자 + 예약 눈금 ─────────────────
  function gauge(x) {
    if (!x.cap) return '';
    var pc = function (v) { return Math.max(0, Math.min(100, v / x.cap * 100)); };
    return '<div class="fc-gauge" role="img" aria-label="칸 ' + x.cap + '개 중 지금 예약 ' + x.booked + '팀, 어림 ' + x.lo + '~' + x.hi + '팀">'
      + '<i class="bk" style="width:' + pc(x.booked) + '%"></i>'
      + '<i class="bd" style="left:' + pc(x.lo) + '%;width:' + Math.max(1.5, pc(x.hi) - pc(x.lo)) + '%"></i>'
      + '<i class="pd" style="left:' + pc(x.pred) + '%"></i></div>'
      + '<div class="fc-gl"><span>지금 예약 <b>' + x.booked + '팀</b></span><span>칸 ' + x.cap + '개</span></div>';
  }
  function summary(d) {
    var main = J.part || '2', keys = Object.keys(d.teams || {});
    keys.sort(function (a, b) { return (a === main ? -1 : 0) - (b === main ? -1 : 0) || a - b; });
    var p = keys[0], x = p ? d.teams[p] : null, big, sub = '', g = '';
    // 1·2부가 한 줄인 날 — 큰 숫자는 두 부를 더한 어림, 부마다 숫자는 옆에(12/19)
    var LA = !d.isBoard && d.line && d.line.parts && d.line.parts.length > 1 ? d.line.all : null;
    if (LA) { p = d.line.part; x = { pred: LA.pred, lo: LA.lo, hi: LA.hi, booked: LA.booked, cap: d.line.parts.reduce(function (a, q) { return a + ((d.teams[q] || {}).cap || 0); }, 0) }; }
    var pa = d.past && d.past.avg, pastCap = '';
    if ((!x || (x.board == null && x.pred == null)) && pa && !d.isBoard) {   // 예약으로 못 세는 날 — 지난 두 해 이 무렵을 출발점으로
      big = '<div class="fc-big">' + digits(pa.mean) + '<small>팀</small></div>';
      sub = '하루 전체 · 보통 ' + pa.lo + '~' + pa.hi + '팀'; pastCap = '지난 해 이맘때로 본 하루 팀 수';
      if (x && x.why) sub += ' (예약으로는 ' + x.why + ')';
    }
    else if (!x) big = '<div class="fc-big"><span class="fc-none">어림 없음</span></div>';
    else if (x.board != null) { big = '<div class="fc-big">' + digits(x.board) + '<small>팀</small></div>'; sub = '본배치 기준 · 추가·취소로 바뀔 수 있어요'; }
    else if (x.pred != null) { big = '<div class="fc-big">' + digits(x.pred) + '<small>팀</small></div>'; sub = x.lo + '~' + x.hi + '팀 사이로 어림' + (d.shifted ? ' · 시간표 바뀐 날' : ''); g = gauge(x); }
    else { big = '<div class="fc-big"><span class="fc-none">못 셈</span></div>'; sub = x.why || ''; }
    var others = (LA ? keys : keys.slice(1)).map(function (q) {
      var y = d.teams[q];
      return '<span>' + e(partName(d, q)) + ' ' + (y.board != null ? '본배치 ' + y.board + '팀' : y.pred != null ? predN(y) + '팀' : '못 셈') + '</span>';
    }).join('');
    var m = myOf(d), me = '';
    var bAd = d.isBoard && m && J.board && J.board[m.part] && J.board[m.part].added ? J.board[m.part].added.n : 0;
    if (d.isBoard && m) me = '내 자리 <b>' + m.no + '번</b>' + (m.work ? (m.tee ? ' · ' + e(m.tee) + (m.teeAlt ? ' 또는 ' + e(m.teeAlt) : '') + ' 근무' : ' · 근무') : ' · 스페어 ' + Math.max(1, m.no - m.cut) + '번' + (bAd && m.no - m.cut <= bAd ? ' · 늘어난 예약으로 <b>근무 유력</b>' : ''));
    else if (d.isBoard && outOf(d)) me = e(outSay(outOf(d))) + ' · 근무 가능성 <b>0%</b> · 배치 휴무';
    else if (offOf(d)) me = '본배치 근무표에 내가 <b>' + e(offOf(d)) + '</b> — 줄에서 빠져요';
    else if (d.isBoard) me = '본배치에 내 이름이 없어요';
    else if (m && m.off) me = '가배치 근무표에 내가 <b>' + e(m.off) + '</b> — 줄에서 빠져요';
    else if (m) me = '내 차례 <b>' + m.pos + '번째</b> · 근무 가능성 <b>' + m.prob + '%</b> · ' + word(m.prob);
    else if (d.stop) me = e(d.stop);
    return '<div class="fc-sum">'
      + '<div class="fc-sumL"><div class="fc-cap">' + (pastCap ? e(pastCap) : e(p ? partName(d, p) : '') + (d.isBoard ? ' 본배치' : ' 어림 팀 수')) + '</div>' + big
      + (sub ? '<div class="fc-sub">' + e(sub) + '</div>' : '') + '</div>'
      + '<div class="fc-sumR">' + g + (others ? '<div class="fc-oth">' + others + '</div>' : '') + '</div>'
      + (me ? '<div class="fc-me' + (m && m.prob != null ? ' ' + band(m.prob) : d.isBoard && m ? ' r' : '') + '">' + me + '</div>' : '')
      + pastLine(d)
      + '</div>';
  }
  // 작년 이맘때 — 하루 전체 팀 수(참고만, 부별 줄 어림엔 안 씀)
  function pastLine(d) {
    var P = d.past; if (!P) return '';
    var ago = ['', '작년', '재작년'];
    var same = (P.same || []).map(function (s) {
      return '<span>' + ago[s.ago] + ' ' + e(s.label) + ' <b>' + (s.teams != null ? s.teams + '팀' : '기록 없음') + '</b></span>';
    }).join('');
    var avg = P.avg ? '<span class="a">' + e(P.avg.years.join('·')) + '년 이 무렵 ' + e(P.avg.kind) + ' 평균 <b>' + P.avg.mean + '팀</b> · 보통 ' + P.avg.lo + '~' + P.avg.hi + '팀</span>' : '';
    // 어림이 지난 해 이 무렵 보통 범위를 벗어나면 한 줄 알린다(12/19 사용자) — 숫자는 안 고치고 알리기만
    var warn = '', A = P.avg, t = d.teams || {}, tot = 0, has = false;
    if (A && !d.isBoard) ['1', '2'].forEach(function (q) { if (t[q] && t[q].pred != null) { tot += t[q].pred; has = true; } });
    if (has && (tot > A.hi || tot < A.lo))
      warn = '<p class="fc-past-w">어림 하루 전체 <b>' + tot + '팀</b>은 지난 해 이 무렵 보통(' + A.lo + '~' + A.hi + '팀)보다 '
        + (tot > A.hi ? '많아요' : '적어요') + '. 지난 해와 많이 다르니 어림을 덜 믿고 보세요.</p>';
    return '<div class="fc-past"><div class="fc-past-h">작년 이맘때 <i>하루 전체 · 참고</i></div><div class="fc-past-c">' + same + avg + '</div>' + warn + '</div>';
  }

  // 작년 이맘때 카드(12/20 사용자 "세 막대 견주기") — 재작년·작년 같은 요일·올해 예상(본배치 날은 확정)을 막대로,
  //  뒤에 지난 두 해 이 무렵 보통 범위를 옅은 띠로. 하루 전체 팀 수이고 참고만(줄 어림엔 안 씀).
  // 날씨 영향 카드(12/20 사용자) — 0~3일 뒤 비·눈·한파 예보 날(본배치 날은 비·눈만). 지난 기록은 참고, 계산은 서버 wxFactor
  // 4~7일 뒤 나쁜 날씨 — 카드만 미리 보여 준다(12/20 사용자). 예보가 자주 바뀌어 계산엔 안 넣고, 3일 안으로 들어오면 서버가 반영한다.
  //  기준은 서버 wxFactor 와 같다: 비·눈 60% 이상, 또는 낮 최고 영하·아침 -10도 이하.
  function wxLead(d) { var t = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); return Math.round((Date.parse(d.iso + 'T12:00:00Z') - Date.parse(t + 'T12:00:00Z')) / 864e5); }
  function wxEarly(d) {
    if (d.isBoard || d.wxAdj) return '';
    var ld = wxLead(d); if (ld < 4 || ld > 7) return '';
    var w = wxOf(d); if (!w) return '';
    var k = wxKind(w.code);
    if ((k === 'rain' || k === 'storm' || k === 'snow') && w.pop >= 60) return k === 'snow' ? '눈' : '비';
    if (w.hi < 0 || w.lo <= -10) return '한파';
    return '';
  }
  function wxBad(d) {
    if (d.wxAdj) return d.wxAdj.why;
    if (!d.isBoard) return wxEarly(d);
    var w = wxOf(d), k = w ? wxKind(w.code) : '';
    return w && w.pop >= 60 && (k === 'rain' || k === 'storm' || k === 'snow') ? (k === 'snow' ? '눈' : '비') : '';
  }
  // 당추는 이미 예상 팀에 들어 있으니, 날씨 카드는 '빠질 쪽'만 — 취소될 팀·당일 취소 나온 날·휴장(12/20 사용자)
  // 날씨 계산 한 벌 — 날씨 카드와 맨 위 큰 숫자 옆 표시가 같은 값을 쓴다(12/20 사용자)
  //  cut = 취소될 팀, p0 = 날씨 빼고 내 가능성, p1 = 날씨대로 오면 내 가능성
  function wxCalc(d) {
    var why = wxBad(d); if (!why) return null;
    var A = d.wxAdj, w = (A && A.w) || wxOf(d) || {}, Hx = J.wxHist, cold = why === '한파';
    var early = !A && !d.isBoard;
    var ref = A && A.pred0 != null ? A.pred0 : early ? (d.line && d.line.all ? d.line.all.pred : sumTeams(d, 'pred')) : sumTeams(d, 'board');
    var list = Hx ? (cold ? Hx.cold : Hx.rain) : null;
    var key = cold ? (w.lo <= -10 ? 'c10' : w.lo <= -5 ? 'c5' : 'c0') : !(w.mm > 0) ? '' : w.mm < 5 ? 'r0' : w.mm < 15 ? 'r5' : 'r15';
    var cut = null;
    if (A && A.pred0 != null && d.line && d.line.all) cut = A.pred0 - d.line.all.pred;
    else if (list && ref) { var ck = key || (cold ? '' : 'r0'), hx = list.filter(function (x) { return x.key === ck; })[0];
      if (hx && hx.pct != null) cut = Math.round(ref * (100 - hx.pct) / 100); }
    var p0 = null, p1 = null;
    if (cut != null && !d.isBoard && d.line && d.line.rows) {
      var rows = d.line.rows, mi = -1; rows.forEach(function (x, k) { if (mi < 0 && x.name === J.me) mi = k; });
      if (mi >= 0 && !rows[mi].gaOff) {
        if (A) { p0 = rows[mi].prob0; p1 = rows[mi].prob; }
        else { p0 = rows[mi].prob; var k2 = mi, left = Math.max(0, cut);   // 팀이 c개 줄면 내 앞 줄이 c칸 짧아진 것과 같다 → c칸 뒤 사람의 가능성
          while (left > 0 && k2 < rows.length - 1) { k2++; if (!rows[k2].gaOff) left--; }
          p1 = left > 0 ? Math.min(rows[k2].prob, 5) : rows[k2].prob; }
      }
    }
    return { why: why, A: A, w: w, cold: cold, early: early, ref: ref, list: list, key: key, cut: cut, p0: p0, p1: p1 };
  }
  // 맨 위 큰 숫자 옆 — 날씨대로 오면 바뀔 내 가능성(4~7일 뒤 미리 보기 날만)
  function wxSide(d) {
    var X = wxCalc(d); if (!X || X.p0 == null || X.p1 == null || X.p0 === X.p1) return '';
    // 12/20 사용자: 같은 큰 퍼센트 모양에 색만 빨강, 앞에 > > > 가 차례로 켜졌다 꺼졌다(이렇게 바뀔 수 있다는 암시)
    //  ★12/24 사용자: 3일 안(계산에 넣은 날)도 똑같이 '날씨 전 > 날씨 뒤'로 — 앞 큰 숫자를 날씨 전 값으로 바꿔 적는다(hero)
    if (X.A && X.p1 >= X.p0) return '';
    var nm = X.why, say = nm + (nm === '눈' ? '이면' : '면') + ' ' + X.p1 + '%';
    var ch = '<svg viewBox="0 0 10 16" aria-hidden="true"><path d="M2 2l6 6-6 6"/></svg>';
    return '<span class="fc-hwx" role="img" aria-label="' + e(say) + '" title="' + e(say) + '"><span class="ch" aria-hidden="true">' + ch + ch + ch + '</span>'
      + '<b class="num" aria-hidden="true">' + X.p1 + '</b><span class="u" aria-hidden="true">%</span></span>';
  }
  function wxCard(d) {
    var X = wxCalc(d); if (!X) return '';
    var why = X.why, A = X.A, w = X.w, cold = X.cold, early = X.early, ref = X.ref, list = X.list, key = X.key, cut = X.cut;
    var head = cold ? '한파 · 최저 ' + w.lo + '° / 최고 ' + w.hi + '°'
      : why + ' ' + w.pop + '%' + (why === '눈' && w.snow > 0 ? ' · 예보 ' + w.snow + 'cm' : w.mm > 0 ? ' · 예보 ' + w.mm + 'mm' : '');
    // 게이지(비 온 양·추위 칸마다 이날 줄어들 팀) + 줄마다 당일 취소 확률·휴장(12/20 사용자 — 당추는 이미 예상에 들어 있으니 빠질 쪽만)
    var tiles = '';
    if (list && list.length && ref) {
      var dn = list.map(function (x) { return x.pct == null ? null : Math.round(ref * (100 - x.pct) / 100); });
      var top = Math.max(1, Math.max.apply(null, dn.map(function (v) { return v == null ? 0 : Math.max(0, v); })));
      tiles = '<p class="wt">이날 취소될 팀<span>' + (A || early ? '예상 ' : '본배치 ') + ref + '팀 기준</span></p><ul class="wb">'
        + list.map(function (x, k) { var v = dn[k];
          return '<li class="' + (x.key === key ? 'on' : '') + (v == null ? ' nil' : '') + '"><span>' + e(x.label) + '</span>'
            + '<em><i style="width:' + (v == null || v <= 0 ? 0 : (v / top * 100).toFixed(1)) + '%"></i></em>'
            + '<b>' + (v == null ? '—' : v > 0 ? '약 ' + v + '팀' : '거의 없음') + '</b>'
            + '</li>'; }).join('') + '</ul>';   // 당일 취소·휴장 줄은 뺐다(12/20 사용자 — 공간 확보)
    }
    // 한눈에(12/20 사용자 "바로 몇 팀 취소될지, 휴무 신청을 서둘러야겠다는 계산") — 취소 팀 수 + 내 근무 가능성 전후 + 권유 한 줄
    var verdict = '';
    if (cut != null) {
      var p0 = X.p0, p1 = X.p1;
      var big = cut > 0 ? '<b>약 ' + cut + '팀</b> 취소될 수 있어요' : '취소는 <b>거의 없을</b> 걸로 봐요';
      var sub = cut > 0 && ref && !(predDay(d) || {}).wide ? '<span>' + (A || early ? '예상 ' : '본배치 ') + ref + '팀 → 약 ' + Math.max(0, ref - cut) + '팀</span>' : '';
      var me = '';
      if (p0 != null && p1 != null) {
        me = '<p class="wm"><span>내 근무 가능성</span><s>' + p0 + '%</s><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6"/></svg><b class="' + band(p1) + '">' + p1 + '%</b><em>' + word(p1) + '</em></p>';
      }
      verdict = '<div class="wv"><p class="wn">' + big + sub + '</p>' + me + '</div>';   // 권유 문구는 뺐다(12/20 사용자 — 공간 확보)
    }
    if (tiles) tiles = tiles.replace('<p class="wt">이날 취소될 팀', '<p class="wt">지난 겨울 날씨별 취소');
    return '<section class="fc-wxc' + (early ? ' early' : '') + '"><div class="fc-pch"><b>날씨 영향' + (early ? ' 미리 보기' : '') + '</b><span>' + e(d.label) + '</span></div>'
      + '<p class="wh">' + e(head) + '</p>' + verdict + tiles + '</section>';   // 계산 반영 여부 문구도 뺐다(12/20 사용자)
  }
  function pastCard(d) {
    var P = d.past; if (!P || !(P.same || []).length) return '';
    var t = d.teams || {}, now = null, key = d.isBoard ? 'board' : 'pred';
    if (!d.isBoard && d.line && d.line.all && d.line.parts && d.line.parts.length > 1) now = d.line.all.pred;
    else ['1', '2'].forEach(function (q) { if (t[q] && t[q][key] != null) now = (now || 0) + t[q][key]; });
    var ago = ['', '작년', '재작년'], A = P.avg;
    var cols = P.same.slice().sort(function (a, b) { return b.ago - a.ago; }).map(function (s) {
      return { v: s.teams, top: ago[s.ago], sub: s.label, rain: s.rain > 0, shut: s.closed }; });
    cols.push({ v: now, top: d.isBoard ? '올해 본배치' : '올해 예상', sub: d.label, cur: true, rg: now != null && (predDay(d) || {}).wide ? predDay(d) : null });
    var mx = Math.max.apply(null, cols.map(function (c) { return c.rg ? c.rg.hi : c.v || 0; }).concat([A ? A.hi : 0, 1])) * 1.15;
    var pc = function (v) { return (Math.max(0, Math.min(100, v / mx * 100))).toFixed(1) + '%'; };
    var BH = 96, band = A ? '<i class="pb" style="top:' + (22 + BH * (1 - Math.min(A.hi, mx) / mx)).toFixed(1) + 'px;height:' + (BH * (Math.min(A.hi, mx) - A.lo) / mx).toFixed(1) + 'px" aria-hidden="true"><em>보통</em></i>' : '';
    var drop = '<svg class="rn" viewBox="0 0 24 24" aria-label="비 온 날"><path d="M12 3.5c3 4 5.5 7 5.5 10a5.5 5.5 0 0 1-11 0c0-3 2.5-6 5.5-10z"/></svg>';
    var bars = cols.map(function (c) {
      return '<li class="' + (c.cur ? 'cur' + (d.isBoard ? ' bd' : '') : '') + (c.v == null ? ' nil' : '') + '">'
        + '<span class="pv">' + (c.v == null ? (c.shut ? '휴장' : '기록 없음') : (c.rg ? predN(c.rg) : (c.cur && !d.isBoard ? '약 ' : '') + c.v) + '<small>팀</small>') + '</span>'
        + '<span class="pbar' + (c.rg ? ' rg' : '') + '">' + (c.rg ? '<i class="up" style="height:' + pc(c.rg.hi) + '"></i>' : '') + '<i style="height:' + (c.v == null ? '0' : pc(c.rg ? c.rg.lo : c.v)) + '"></i></span>'
        + '<b>' + e(c.top) + '</b><span class="pd">' + e(c.sub) + (c.rain ? drop : '') + '</span></li>'; }).join('');
    return '<section class="fc-pc2" aria-label="작년 이맘때 하루 팀 수">'
      + '<div class="fc-pch"><b>작년 이맘때</b>' + (A ? '<span>' + e(A.kind) + ' 보통 ' + A.lo + '~' + A.hi + '팀</span>' : '') + '</div>'
      + '<div class="fc-pcc">' + band + '<ol>' + bars + '</ol></div></section>';
  }

  // ── 줄 전체 ─────────────────────────────────────────
  //  새로 받은 판에서 칸 모양이 바뀌면(근무 가능성·자리) 그 칸만 한 번 번쩍인다
  // 티오프 칸(12/21 사용자) — 코스는 시각 왼쪽 고정 폭 칸(오른쪽 붙임), 시각은 오른쪽 끝. 상태는 이름 옆 배지
  function teeEm(t) { var a = String(t || '').split(' '); return '<em class="tt"><small>' + e(a[1] || '') + '</small><span>' + e(a[0]) + '</span></em>'; }
  // 상태 배지 색은 신청 배지와 같은 집안 색(휴무 주황·조출 분홍·찾근 초록·후출 파랑) + 한 번 더·확인 필요(12/21 사용자 "상태 고유의 색")
  function bdgCls(t) { return t === '한 번 더' ? 'k-ag' : t === '확인 필요' ? 'k-uk' : t === '프휴' ? 'k-off' : kcOf(t); }
  function bdg(t) { return t ? '<u class="ap ' + bdgCls(t) + '">' + e(t) + '</u>' : ''; }
  // 배치표 계산기에서 이름을 누르면 전화·문자(12/21 사용자) — 번호는 서버에서 한 번 받아 이 화면에만 둔다
  var CT = null, CTW = null;
  function nmAttr(nm) { return MODE !== 'fc' && nm && nm !== J.me ? ' data-nm="' + e(nm) + '" tabindex="0"' : ''; }
  function ctLoad(cb) {
    if (CT) return cb(CT);
    (CTW = CTW || fetch('/api/contacts', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) { CT = (j && j.phones) || {}; return CT; })
      .catch(function () { CTW = null; return null; })).then(cb);
  }
  function telFmt(v) { return v.length === 11 ? v.slice(0, 3) + '-' + v.slice(3, 7) + '-' + v.slice(7) : v.length === 10 ? v.slice(0, 3) + '-' + v.slice(3, 6) + '-' + v.slice(6) : v; }
  var IC_TEL = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6.6 3.5h2.6l1.5 4-2 1.3a11 11 0 0 0 6.5 6.5l1.3-2 4 1.5v2.6a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';
  var IC_SMS = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 5.5h16v10.5H9.5L5 19.5V16H4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';
  function ctClose() { var o = document.getElementById('fcCt'); if (o) o.remove(); document.removeEventListener('keydown', ctKey); }
  function ctKey(ev) { if (ev.key === 'Escape') ctClose(); }
  function ctOpen(nm) {
    ctClose();
    var o = document.createElement('div'); o.id = 'fcCt'; o.className = 'fc-ct'; o.setAttribute('data-theme', 'fc');
    o.innerHTML = '<div class="fc-ctbg" data-ctx></div><div class="fc-cts" role="dialog" aria-modal="true" aria-label="' + e(nm) + '에게 연락"><b class="nm">' + e(nm) + '</b><p class="no">번호 불러오는 중</p><div class="bt"></div>'
      + '<button type="button" class="x" data-ctx>닫기</button></div>';
    document.body.appendChild(o); document.addEventListener('keydown', ctKey);
    o.querySelectorAll('[data-ctx]').forEach(function (b) { b.addEventListener('click', ctClose); });
    ctLoad(function (P) {
      if (!o.isConnected) return;
      var v = P && P[nm], no = o.querySelector('.no'), bt = o.querySelector('.bt');
      if (!P) { no.textContent = '번호를 못 불러왔어요. 잠시 뒤 다시 눌러 주세요.'; return; }
      if (!v) { no.textContent = '등록된 번호가 없어요.'; return; }
      no.textContent = telFmt(v);
      bt.innerHTML = '<a class="call" href="tel:' + v + '">' + IC_TEL + '<span>전화하기</span></a><a class="sms" href="sms:' + v + '">' + IC_SMS + '<span>메시지 보내기</span></a>';
      var a = bt.querySelector('a'); if (a) a.focus();
    });
  }
  function ctBind(root) {
    if (MODE === 'fc') return;
    root.querySelectorAll('[data-nm]').forEach(function (li) {
      var go = function () { ctOpen(li.getAttribute('data-nm')); };
      li.addEventListener('click', go);
      li.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); go(); } });
    });
  }
  function tile(k, html, cls, label, nm) {
    var key = SEL + '|' + k, sig = cls + html, ch = PREV[key] != null && PREV[key] !== sig;
    PREV[key] = sig;
    return '<li class="fc-tl ' + cls + (ch ? ' chg' : '') + '"' + nmAttr(nm) + ' aria-label="' + e(label) + '">' + html + '</li>';
  }
  // 긴 줄은 lim 번째 칸까지만 펼치고 나머지는 '더 보기'로 접는다(칸 순서·번쩍임은 그대로)
  function splitList(h, lim) {
    var parts = h.split(/(?=<li class="fc-)/), out = '', rest = '', k = 0, more = 0;
    parts.forEach(function (p) { if (!p) return; var isTile = p.indexOf('<li class="fc-tl') === 0;
      if (isTile) k++; if (k > lim && isTile) { rest += p; more++; } else if (k > lim) rest += p; else out += p; });
    if (!more || REST) return out + rest;
    // 접힌 칸은 같은 줄 안에 숨겨 두고, 단추를 누르면 단추는 사라지고 그 자리에 바로 이어 붙는다
    return out + '<li class="fc-restw"><button type="button" class="fc-rest" data-rest>나머지 ' + more + '명 더 보기</button></li>'
      + rest.replace(/<li class="fc-/g, '<li hidden class="fc-rh fc-');
  }
  function cutRow(txt) { return '<li class="fc-cut"><span>' + txt + '</span></li>'; }
  function boardGrid(d) {
    var ks = Object.keys(J.board || {}).sort();
    if (FOCUS && ks.includes(FOCUS)) ks = [FOCUS].concat(ks.filter(k => k !== FOCUS));
    if (!ks.length) return '<p class="fc-empty">본배치 줄이 없어요.</p>';
    return ks.map(function (k) { return boardPart(d, k); }).join('');
  }
  function boardPart(d, main) {
    var b = J.board[main], h = '', ad = b.added && b.added.n > 0 ? b.added.n : 0;
    b.rows.forEach(function (r) {
      var mine = r.name === J.me || (r.holder && r.holder === J.me);
      // 대바 칸은 배치표 그대로 '자리 주인(나오는 사람)'(12/20 사용자 — 권미영(배문숙))
      var shown = r.holder ? r.holder + '(' + r.name + ')' : r.name;
      // 본배치 뒤 늘어난 예약만큼 스페어 앞사람은 '근무 유력'(12/20 사용자) — 귀띔일 뿐, 본배치 판정은 그대로
      var up = !r.work && ad && r.no > b.cut && r.no <= b.cut + ad;
      var cls = (r.work ? 'w' : up ? 'a' : 's') + (mine ? ' me' : '');
      // 당일도 배치표 계산기와 같은 꼴(12/21 사용자) — 상태는 이름 옆 배지, 티오프·코스는 오른쪽 끝
      var bg = r.unsure ? '확인 필요' : r.tag ? kShort(r.tag) : '';
      var bot = r.work && r.tee ? teeEm(r.tee) : r.work ? '' : up ? '<em>근무 유력</em>' : '<em>스페어</em>';
      h += tile(main + ':' + r.no, '<s>' + r.no + '</s><b>' + e(shown) + bdg(bg) + '</b>' + bot, cls,
        r.no + '번 ' + shown + (r.work ? ' 근무' : up ? ' 스페어, 본배치 뒤 늘어난 예약으로 근무 유력' : ' 스페어'), r.holder || r.name);
      if (r.no === b.cut) h += cutRow('본배치 근무선 · ' + b.cut + '팀');
    });
    var mineNo = 0; b.rows.forEach(function (r) { if (r.name === J.me || r.holder === J.me) mineNo = Math.max(mineNo, r.no); });
    h = splitList(h, Math.max(b.cut + ad, mineNo) + 4);
    return '<div class="fc-lh fc-ph p' + main + '"><b>' + e(partName(d, main)) + ' 줄 ' + b.rows.length + '명</b>' + (ad ? '<span class="fc-add">본배치 뒤 예약 +' + ad + '팀</span>' : '<span>본배치 그대로</span>') + '</div><ol class="fc-grid">' + h + '</ol>';
  }
  var LM = 'pred';   // 캐디 근무 예측: pred = 예상 팀 수로, book = 지금 예약으로
  // 줄 세우는 법(12/20 사용자): seq = 조 순서(기본) / hi = 가능성 높은 순 / lo = 낮은 순
  var SORT = 'seq', SORTOPEN = false, SORTS = [['seq', '조 순서'], ['hi', '높은 순'], ['lo', '낮은 순']];
  function sortLabel() { var x = SORTS.filter(function (s) { return s[0] === SORT; })[0]; return x ? x[1] : '조 순서'; }
  var SORT_ICON = '<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M3 5h14M5.5 10h9M8 15h4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  function sortBar() {
    return '<div class="fc-sort"><button type="button" class="fc-sortb' + (SORT !== 'seq' ? ' on' : '') + '" data-sortopen aria-expanded="' + SORTOPEN + '" aria-label="줄 세우는 법 고르기, 지금 ' + sortLabel() + '">' + SORT_ICON + '<span>' + sortLabel() + '</span></button>'
      + (SORTOPEN ? '<div class="fc-sortm" role="menu">' + SORTS.map(function (s) { return '<button type="button" role="menuitemradio" aria-checked="' + (SORT === s[0]) + '" data-sort="' + s[0] + '" class="' + (SORT === s[0] ? 'on' : '') + '">' + s[1] + '</button>'; }).join('') + '</div>' : '')
      + '</div>';
  }
  function lineGrid(d) {
    var L0 = d.line, h = '', n = 0, hasB = L0.cutB != null && L0.rows.some(function (r) { return r.probB != null; });
    var bk = hasB && LM === 'book';
    // 고른 셈(예상 팀 수 / 지금 예약)의 가능성을 칸에 얹는다 — 줄 자체는 같고 '몇 팀으로 치느냐'만 다르다
    var seqOf = function (r) { return r.seq || 0; };
    var hasSeq = L0.rows.every(function (r) { return r.seq; });
    var rows0 = L0.rows.map(function (r) { var c = {}; for (var k in r) c[k] = r[k]; if (bk) c.prob = r.probB || 0; return c; });
    // 조 순서 = 그날 줄이 가장 그럴듯하게 시작하는 자리부터 원래 차례대로. 마감선도 이 차례로 센 자리다.
    var bySeq = hasSeq ? rows0.slice().sort(function (p, q) { return seqOf(p) - seqOf(q); }) : rows0.slice().sort(function (p, q) { return q.prob - p.prob; });
    var mode = hasSeq ? SORT : 'hi';
    var rows = mode === 'seq' ? bySeq : rows0.slice().sort(function (p, q) { return mode === 'lo' ? (p.prob - q.prob || seqOf(q) - seqOf(p)) : (q.prob - p.prob || seqOf(p) - seqOf(q)); });
    var L = { rows: rows, cut: bk ? L0.cutB : L0.cut, lo: L0.lo, hi: L0.hi, gaOff: L0.gaOff, gaCarry: L0.gaCarry };
    // 가배치 휴가·병가·휴무로 빠진 사람은 차례 줄에 아예 안 그린다(12/19 사용자) — 이름은 아래 설명 한 줄에만
    var vis = function (c) { var x = 0; bySeq.slice(0, c).forEach(function (r) { if (!r.gaOff) x++; }); return x; };
    var cutAt = vis(L.cut), outN = L.rows.filter(function (r) { return r.gaOff; }).map(function (r) { return r.name; });
    // 칸 번호는 어떤 순으로 세워도 그 사람의 조 순서 자리(빠진 사람 뺀 번호)
    var noOf = {}, nq = 0; bySeq.forEach(function (r) { if (!r.gaOff) noOf[r.name] = ++nq; });
    if (L0.gaOrder) bySeq.forEach(function (r) { if (!r.gaOff && r.gaAt && r.gaAt[0]) noOf[r.name] = r.gaAt[0][1]; });   // 가배치 날은 가배치 번호 그대로
    // 전날 근무 가능성(12/20) — 앞 순번인데 %가 낮은 까닭: 전날 팀이 많으면 그 사람은 전날 근무가 되고 이날 줄은 그 뒤부터 선다
    var prevP = {}, ds = J.days || [], di = ds.indexOf(d), pd = di > 0 ? ds[di - 1] : null;
    if (pd && pd.line && !pd.isBoard) pd.line.rows.forEach(function (r) { if (!r.gaOff) prevP[r.name] = r.prob; });
    L.rows.forEach(function (r) {
      if (r.gaOff) return;
      ++n; var pos = noOf[r.name] || n, mine = r.name === J.me;
      var bot = '<em>' + r.prob + '%</em>';
      // 취소한 신청은 배지로 안 붙인다 — 다른 신청이 없으면 일반 상태(단계 말)로 돌아간다(12/19 사용자)
      var live = (r.apply || []).filter(function (a) { return !a.cancelled && !a.cancelOnly; });
      // 가배치가 나온 날은 결과가 발표된 것 — 신청 배지 대신 가배치에 적힌 배지(조출·포찾…)만(12/21 사용자)
      var gt = L0.gaOrder && r.gaTag ? '<u class="ap ' + kcOf(r.gaTag) + '">' + e(kShort(r.gaTag)) + '</u>' : '';
      if (L0.gaOrder) live = [];
      var ap = gt || live.map(function (a) {
        // 색(12/20 사용자): 조출 계열(조출·프조·당조) 분홍 / 찾근 계열(찾근·포찾·당찾) 녹차 / 후출 파랑 / 휴무 주황
        var kc = /휴무/.test(a.kind) ? 'k-off' : /조출|프조|포조|당조/.test(a.kind) ? 'k-jo' : /찾/.test(a.kind) ? 'k-ch' : /후출/.test(a.kind) ? 'k-hu' : 'k-etc';
        return '<u class="ap ' + kc + (a.cancelled || a.cancelOnly ? ' x' : '') + '">' + e(kShort(a.kind)) + (a.cancelled || a.cancelOnly ? ' 취소' : ' 신청') + '</u>';
      }).join('');
      if (!ap) ap = '<u class="ap lv ' + band(r.prob) + '">' + word(r.prob) + '</u>';   // 신청 없는 사람 = 그날 단계 말(12/19 사용자)
      var pv = prevP[r.name], pvOn = pv != null && pv >= 30;
      if (pvOn) bot = '<em class="haspv"><small class="pv">전날 ' + pv + '%</small>' + r.prob + '%</em>';   // 전날은 % 왼쪽에(12/20 사용자)
      var apTxt = gt ? '가배치 ' + r.gaTag : live.map(function (a) { return '그날 ' + a.order + '번째로 ' + a.kind + ' 신청'; }).join(', ');
      h += tile(r.name, '<s>' + pos + (r.jo ? ' <span>' + r.jo + '조</span>' : '') + '</s><b>' + e(r.name) + ap + '</b>' + bot + '<i style="width:' + r.prob + '%"></i>', band(r.prob) + (mine ? ' me' : '') + (live.length || gt ? ' hasap' : ''),
        pos + '번째 ' + r.name + ' 근무 가능성 ' + r.prob + '%' + (apTxt ? ', ' + apTxt : '') + (pvOn ? ', 전날 근무 가능성 ' + pv + '%' : ''));
      // 마감선 줄('예상 약 N팀이면 · n번째까지')은 뺐다(12/20 사용자) — 사람마다 %·단계 말·전날 %로 충분
    });
    var cutPos = mode === 'lo' ? 0 : cutAt, mp = 0, nn = 0; L.rows.forEach(function (r) { if (r.gaOff) return; nn++; if (r.name === J.me) mp = nn; });
    var lim = Math.max(cutPos, mp) + 4;
    h = splitList(h, lim);
    // 색 안내는 뺐다 — 사람마다 단계 말 배지가 붙어서 따로 풀 필요가 없다(12/19)
    return '<div class="fc-lh"><b>캐디 근무 예측</b>' + (hasSeq ? sortBar() : '') + '</div>'
      + (hasB ? '<div class="fc-lm" role="tablist">'
        + '<button type="button" role="tab" data-lm="pred" aria-selected="' + !bk + '" class="' + (bk ? '' : 'on') + '"><b>예상 팀 수로</b><span>' + predN(L0.all) + '팀</span></button>'
        + '<button type="button" role="tab" data-lm="book" aria-selected="' + bk + '" class="' + (bk ? 'on' : '') + '"><b>지금 예약으로</b><span>' + L0.all.booked + '팀</span></button></div>' : '')
      // 가배치로 줄에서 뺀 사람 이름 나열 문구는 지웠다(12/21 사용자)
      + '<ol class="fc-grid">' + h + '</ol>';
    // 아래는 예전 설명(읽는 법으로 옮김) — 쓰지 않는다
    return '' + (L.tagged ? '<p class="fc-tagnote">조출·프조 같은 배지 칸 약 ' + L.tagged + '팀이 먼저 나가고, 줄은 그다음부터 차례로 나가요.</p>' : '')
      + '<p class="fc-tagnote">줄은 조편성표 차례(1조 1번부터 4조 끝까지, 다시 1조)대로 돌아요. 칸 아래 노란 글씨는 그날 휴무·조출 같은 신청 글을 올린 사람이고, 누가 먼저 올렸는지는 아래 신청 글 목록에 순서대로 있어요. 받아 줬는지는 몰라서 줄은 원래 차례 그대로 두었어요.</p>'
      + (L.gaOff && L.gaCarry ? '<p class="fc-tagnote">가배치에서 휴가·병가였던 ' + L.gaOff + '명(' + outN.map(e).join(', ') + ')은 언제 끝나는지 몰라, 새 가배치가 와서 풀릴 때까지 줄에서 뺐어요. 휴무는 지난 기록으로 어림했어요.</p>' : '')
      + (L.gaOff && !L.gaCarry ? '<p class="fc-tagnote">가배치가 나온 날이라 가배치 근무표에서 휴무·휴가·병가인 ' + L.gaOff + '명(' + outN.map(e).join(', ') + ')을 줄에서 뺐어요. 카페 글 없이 경기과에 바로 낸 휴무도 들어 있어요. 나머지는 다 나온다고 봤어요.</p>' : '')
      + (L.offPct ? '<p class="fc-tagnote">그날 휴무로 빠지는 사람도 셌어요. 지난 ' + (L.offN ? L.offN + '일 ' + e(L.offBy === '전체' ? '' : L.offBy + ' ') + '기록' : '기본 어림') + '으로 하루 약 ' + L.offPct + '%가 쉬어서, 마감선이 그만큼 뒤로 갑니다. 칸마다 가능성은 그 사람이 그날 나온다고 볼 때예요.</p>' : '')
      + '<ol class="fc-grid">' + h + '</ol>';
  }
  // 그날 신청 글 — 종류를 가리지 않고 올린 시각 순(선착순). 취소한 신청은 줄을 그어 남긴다.
  //  이름 밑에 그달 그 종류가 실제로 몇 번 나갔고 몇 번 반려됐는지(본배치 근무표로 셈), 위에 그달 한도(관리자 기재).
  function monthLine(d) {
    var M = d.month; if (!M) return '';
    var mo = Number(M.ym.slice(5)) + '월', q = M.quota || {};
    var lim = (q['휴무'] != null ? '휴무 ' + q['휴무'] + '개' : '') + (q['조출'] != null ? (q['휴무'] != null ? ' · ' : '') + '조출 ' + q['조출'] + '번' : '');
    var h = '<p class="fc-apq">' + mo + ' 한도 <b>' + (lim || '아직 안 적음') + '</b></p>';
    if (J.admin) {
      h += '<form class="fc-q" data-ym="' + M.ym + '"><span>' + mo + ' 한도 적기</span>'
        + '<label>휴무 <input name="q1" type="number" min="0" max="31" inputmode="numeric" value="' + (q['휴무'] != null ? q['휴무'] : '') + '"></label>'
        + '<label>조출 <input name="q2" type="number" min="0" max="31" inputmode="numeric" value="' + (q['조출'] != null ? q['조출'] : '') + '"></label>'
        + '<button type="submit">저장</button></form>';
    }
    return h;
  }
  function tallyTxt(a) {
    var t = a.tally, g = a.group || a.kind;
    if (!t || (!t.out && !t.no)) return '이달 ' + e(g) + ' 아직 없음';
    return '이달 ' + e(g) + ' ' + t.out + '번 나감' + (t.no ? ' · ' + t.no + '번 반려' : '') + (a.full ? ' · <b class="full">한도 다 씀</b>' : '');
  }
  function applies(d) {
    var A = d.applies || [];
    if (!A.length) return '<div class="fc-feed fc-ap"><div class="fc-lh"><b>신청 글</b><span>선착순</span></div>' + monthLine(d) + '<p class="fc-empty">이날 휴무·조출 신청 글을 아직 못 봤어요.</p></div>';
    var rows = A.map(function (a) {
      var x = a.cancelled || a.cancelOnly;
      return '<li class="' + (x ? 'x' : '') + '"><span class="o">' + (x ? '-' : a.order) + '</span><span class="t">' + md(a.at) + '</span>'
        + '<span class="d">' + e(a.name) + (a.name === J.me ? ' <small>나</small>' : '') + '<i>' + (x ? (a.cancelOnly ? '취소 글만 봤어요' : '취소 ' + hm(a.cancelled)) : tallyTxt(a)) + '</i></span>'
        + '<b>' + e(a.kind) + '</b></li>';
    }).join('');
    return '<div class="fc-feed fc-ap"><div class="fc-lh"><b>신청 글 ' + A.filter(function (a) { return !a.cancelled && !a.cancelOnly; }).length + '건</b><span>올린 순서(선착순)</span></div>' + monthLine(d) + '<ul>' + rows + '</ul></div>';
  }
  // 맨 위 — 그날 지금까지 신청한 사람 수(종류별, 취소 뺌)
  var AP_ORDER = ['휴무', '조출', '찾근', '후출', '휴가', '병가', '54'];
  // 신청 띠(12/20 사용자 "존재감 있게") — 팀 수 칸 바로 밑에 늘 보인다. 종류 칸은 줄의 배지 색과 같다.
  //  칸을 누르면 그 종류만 먼저 올린 순서로 그 자리에서 펼치고, 같은 칸을 다시 누르면 접는다. 머리를 누르면 모두.
  var APOPEN = false;
  // 글자 줄임(12/20 사용자 — '프리휴무 신청'이 배지에서 잘림)
  function kShort(k) { return k === '프리휴무' ? '프휴' : k; }
  function kcOf(k) { return /휴무/.test(k) ? 'k-off' : /조출|프조|포조|당조/.test(k) ? 'k-jo' : /찾/.test(k) ? 'k-ch' : /후출/.test(k) ? 'k-hu' : 'k-etc'; }
  // ★가배치가 나온 날(12/21 사용자) — 결과가 발표됐으니 누가 언제 냈는지는 기록(d.applies)으로만 두고,
  //  화면엔 신청자마다 반영·반려만. 위 칸·머리는 가배치에 실제로 반영된 수(카페 글 없이 경기과로 낸 사람도 들어 있다).
  function famOf(k) { return /휴가/.test(k) ? '휴가' : /병가/.test(k) ? '병가' : /휴무/.test(k) ? '휴무' : /조출|프조|포조|당조/.test(k) ? '조출' : /찾/.test(k) ? '찾근' : /후출/.test(k) ? '후출' : k; }
  function gaResult(d) {
    // 본배치 날(12/21 사용자 "반려 표시가 다시 안 뜬다") — 본배치 근무표로 서버가 가른 반영·반려. 휴가·병가는 수만 온다.
    if (d.isBoard && d.res) {
      var bo = {}, bt = {}, by = d.res.by || {};
      Object.keys(by).forEach(function (n) { if (by[n] === '휴무') bo[n] = '휴무'; else bt[n] = by[n]; });
      return { lbl: '본배치', cnt: d.res.cnt || {}, off: bo, tag: bt, ok: function (a) { return a.res === 'ok'; } };
    }
    if (!d.line || !d.line.gaOrder) return null;
    var off = {}, tag = {}, cnt = {};
    ((d.ga && d.ga.off) || []).forEach(function (x) { off[x.name] = famOf(x.reason || '휴무'); });
    (d.line.rows || []).forEach(function (r) { if (r.gaOff && !off[r.name]) off[r.name] = famOf(r.gaOff); if (r.gaTag) tag[r.name] = famOf(r.gaTag); });
    Object.keys(off).forEach(function (n) { cnt[off[n]] = (cnt[off[n]] || 0) + 1; });
    Object.keys(tag).forEach(function (n) { cnt[tag[n]] = (cnt[tag[n]] || 0) + 1; });
    var isOff = function (f) { return f === '휴무' || f === '휴가' || f === '병가'; };
    return { lbl: '가배치', cnt: cnt, off: off, tag: tag, ok: function (a) { var f = famOf(a.group || a.kind); return isOff(f) ? !!off[a.name] : tag[a.name] === f; } };
  }
  function apBand(d) {
    var all = d.applies || [], A = all.filter(function (a) { return !a.cancelled && !a.cancelOnly; });
    var GR = gaResult(d);
    if (GR) return apBandGa(d, A, GR);
    var by = {}, ppl = {};
    A.forEach(function (a) { var g = a.group || a.kind; (by[g] || (by[g] = {}))[a.name] = 1; ppl[a.name] = 1; });
    var gs = Object.keys(by);
    ['휴무', '조출', '찾근', '후출'].forEach(function (g) { if (gs.indexOf(g) < 0) gs.push(g); });
    gs.sort(function (x, y) { var i = AP_ORDER.indexOf(x), j = AP_ORDER.indexOf(y); return (i < 0 ? 99 : i) - (j < 0 ? 99 : j); });
    var n = Object.keys(ppl).length, nx = all.length - A.length, k = APOPEN ? APK : '';
    var cells = gs.map(function (g) { var c = by[g] ? Object.keys(by[g]).length : 0;
      return '<li class="' + kcOf(g) + (c ? '' : ' z') + (APOPEN && APK === g ? ' on' : '') + '"><button type="button" data-apk="' + e(g) + '" aria-pressed="' + (APOPEN && APK === g) + '" aria-label="' + e(g) + ' ' + c + '명"><b>' + c + '</b><span>' + e(g) + '</span></button></li>'; }).join('');
    var body = '';
    if (APOPEN) {
      var L = A.slice().sort(function (x, y) { return (x.order || 0) - (y.order || 0); });
      if (k) L = L.filter(function (a) { return (a.group || a.kind) === k; });
      body = '<div class="fc-apl">' + (L.length ? '<ol>' + L.map(function (a, i) { var me = a.name === J.me;
          return '<li' + (me ? ' class="me"' : '') + '><b>' + (k ? i + 1 : a.order) + '</b><span class="n">' + e(a.name) + (a.full ? '<small>한도 다 씀</small>' : '') + '</span><span class="t">' + md(a.at) + '</span><u class="ap ' + kcOf(a.kind) + '">' + e(kShort(a.kind)) + '</u></li>'; }).join('') + '</ol>'
        : '<p class="fc-apt-e">' + (k ? e(k) + ' 신청은 아직 없어요.' : '신청 글이 아직 없어요.') + '</p>')
        + monthLine(d) + '</div>';
    }
    return '<section class="fc-apb' + (APOPEN ? ' open' : '') + '" aria-label="' + e(d.label) + ' 신청 ' + n + '명">'
      + '<button type="button" class="fc-apbh" data-apall aria-expanded="' + APOPEN + '"><b>신청 <em>' + n + '</em>명</b>'
      + '<span>' + (nx ? '취소 ' + nx : '') + '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></span></button>'
      + '<ul class="fc-apbg' + (gs.length > 4 ? ' m' : '') + '">' + cells + '</ul>'
      + body + '</section>';
  }
  function apBandGa(d, A, GR) {
    var by = {};
    A.forEach(function (a) { var g = famOf(a.group || a.kind); (by[g] || (by[g] = [])).push(a); });
    var gs = Object.keys(by);
    ['휴무', '조출', '찾근', '후출'].forEach(function (g) { if (gs.indexOf(g) < 0) gs.push(g); });
    gs.sort(function (x, y) { var i = AP_ORDER.indexOf(x), j = AP_ORDER.indexOf(y); return (i < 0 ? 99 : i) - (j < 0 ? 99 : j); });
    var k = APOPEN ? APK : '', tot = 0, no = {};
    A.forEach(function (a) { if (!GR.ok(a)) no[a.name] = 1; });
    var cells = gs.map(function (g) { var c = GR.cnt[g] || 0; tot += c;
      return '<li class="' + kcOf(g) + (c ? '' : ' z') + (APOPEN && APK === g ? ' on' : '') + '"><button type="button" data-apk="' + e(g) + '" aria-pressed="' + (APOPEN && APK === g) + '" aria-label="' + GR.lbl + ' ' + e(g) + ' ' + c + '명"><b>' + c + '</b><span>' + e(g) + '</span></button></li>'; }).join('');
    var nNo = Object.keys(no).length, body = '';
    if (APOPEN) {
      var L = A.slice();
      if (k) L = L.filter(function (a) { return famOf(a.group || a.kind) === k; });
      L.sort(function (x, y) { return (GR.ok(y) ? 1 : 0) - (GR.ok(x) ? 1 : 0) || (x.order || 0) - (y.order || 0); });
      // 카페 글 없이 경기과로 바로 내서 가배치에 오른 사람도 이름으로(12/21 사용자 — 휴무 6인데 1명만 보임).
      //  휴가·병가는 이름을 띄우지 않고 수만(휴가 명단 비공개 원칙).
      var mine = {}; A.forEach(function (a) { mine[a.name + '|' + famOf(a.group || a.kind)] = 1; });
      var X = [], addX = function (m) { Object.keys(m).forEach(function (n) { var f = m[n];
        if (f === '휴가' || f === '병가' || (k && f !== k) || mine[n + '|' + f]) return; X.push({ name: n, f: f }); }); };
      addX(GR.off); addX(GR.tag);
      X.sort(function (x, y) { return AP_ORDER.indexOf(x.f) - AP_ORDER.indexOf(y.f); });
      var row = function (i, cls, name, w, t, kind) { return '<li class="' + cls + (name === J.me ? ' me' : '') + '"><b>' + i + '</b><span class="n">' + e(name) + '</span><span class="w">' + w + '</span><span class="t">' + t + '</span><u class="ap ' + kcOf(kind) + '">' + e(kShort(kind)) + '</u></li>'; };
      var li = L.map(function (a, i) { var ok = GR.ok(a); return row(i + 1, ok ? 'ok' : 'no', a.name, md(a.at), ok ? '반영' : '반려', a.kind); })
        .concat(X.map(function (x, i) { return row(L.length + i + 1, 'ok ex', x.name, '확인 불가', '반영', x.f); }));
      body = '<div class="fc-apl ga">' + (li.length ? '<ol>' + li.join('') + '</ol>'
        : '<p class="fc-apt-e">' + (k ? e(k) + ' 신청도, ' + GR.lbl + ' 반영도 없었어요.' : '신청 글이 없었어요.') + '</p>')
        + monthLine(d) + '</div>';
    }
    return '<section class="fc-apb' + (APOPEN ? ' open' : '') + '" aria-label="' + e(d.label) + ' ' + GR.lbl + ' 반영 ' + tot + '명">'
      + '<button type="button" class="fc-apbh" data-apall aria-expanded="' + APOPEN + '"><b>' + GR.lbl + ' 반영 <em>' + tot + '</em>명</b>'
      + '<span>' + (nNo ? '반려 ' + nNo : '') + '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></span></button>'
      + '<ul class="fc-apbg' + (gs.length > 4 ? ' m' : '') + '">' + cells + '</ul>'
      + body + '</section>';
  }
  // ── 예상 배치표(12/19 사용자 "우리가 만드는 배치표") ─────────────────
  //  팀 수 = 프로그램 어림 그대로. 그날 휴무·조출을 몇 명 받아 줄지는 사람마다 자기 폰에서 정한다(남과 안 섞임).
  //  숫자를 넣으면 먼저 올린 순서대로 앞에서부터 받고, 이름을 눌러 한 사람씩 바꿀 수 있다.
  //  겨울 두부: 1부 = 받아 준 찾근 → 조출, 2부 = 조편성표 차례 줄. 단부제: 한 줄에 찾근·조출 먼저.
  //  휴무는 차례를 날리고(줄이 지나친다), 찾근·조출·후출은 그날만 빠졌다 제자리로 돌아온다. 날마다 앞날 결과를 이어 받는다.
  var PG = ['휴무', '조출', '찾근', '후출', '휴가', '병가'];
  function plKey(iso) { return 'fcPlan:' + (J.me || '') + ':' + iso; }
  function plGet(iso) { try { return JSON.parse(localStorage.getItem(plKey(iso)) || '{}') || {}; } catch (x) { return {}; } }
  function plSet(iso, v) { try { localStorage.setItem(plKey(iso), JSON.stringify(v)); } catch (x) { /* 저장 못 해도 화면은 그린다 */ } }
  function grp(a) { return a.group || a.kind; }
  // 그날 종류별 신청자(먼저 올린 순서, 한 사람 한 번) + 받음 여부
  function pickLimit(d,g,G) {
    if (!d.limits || !['조출','찾근','후출'].includes(g)) return Infinity;
    if (g==='후출'||!d.danbu) return d.limits.daily;
    return d.limits.singleCombined-(G[g==='조출'?'찾근':'조출']||[]).filter(function(x){return x.on;}).length;
  }
  function picks(d) {
    var S = plGet(d.iso), K = S.k || {}, O = S.o || {}, G = {};
    (d.applies || []).filter(function (a) { return !a.cancelled && !a.cancelOnly && !a.conflict; })
      .sort(function (x, y) { return (x.order || 0) - (y.order || 0); })
      .forEach(function (a) { var g = grp(a); if (PG.indexOf(g) < 0) return; var L = G[g] || (G[g] = []);
        if (!L.some(function (y) { return y.name === a.name; })) L.push({ name: a.name, kind: a.kind, at: a.at, g: g, o: a.order || 0 }); });
    // ★단부제는 조출+찾근 합쳐 6명(12/21 — 자율 근무 수칙 + 지난 두 겨울 단부제 73일 중 합이 6을 넘은 날 0, 6명 꽉 찬 날이 가장 많음).
    //  두 종류를 올린 순서로 한 줄에 세워 앞 6명까지 받는다.
    var dj = null;
    if (d.danbu) { dj = { '조출': 0, '찾근': 0 };
      (G['조출'] || []).concat(G['찾근'] || []).sort(function (x, y) { return x.o - y.o; }).slice(0, 6).forEach(function (x) { dj[x.g]++; }); }
    Object.keys(G).forEach(function (g) {
      // 받아 주는 수 기본값(12/19 실측 — 신청하면 거의 다 받아 줌): 조출은 많아야 6, 찾근도 많아야 6(12/21 — 1·2부 날 찾근 3~5명인 날 있음, 단부제는 둘 합쳐 6), 휴무·후출 등은 신청 전원. 사람마다 고칠 수 있다.
      var dflt = dj && dj[g] != null ? dj[g] : g === '조출' ? Math.min(G[g].length, 6) : g === '찾근' ? Math.min(G[g].length, 6) : g==='후출' && d.limits ? Math.min(G[g].length,d.limits.daily) : G[g].length;
      var k = K[g] != null ? K[g] : dflt;
      G[g].forEach(function (x, i) { var o = O[x.name + '|' + g]; x.on = o != null ? !!o : i < k; });
    });
    if(d.limits) {
      var counts={};
      ['조출','찾근','후출'].reduce(function(all,g){return all.concat(G[g]||[]);},[])
        .sort(function(a,b){return a.o-b.o;}).forEach(function(x){
          if(!x.on)return;
          var key=d.danbu&&x.g!=='후출'?'합계':x.g;
          counts[key]=(counts[key]||0)+1;
          if(counts[key]>(key==='합계'?d.limits.singleCombined:d.limits.daily)) x.on=false;
        });
    }
    return G;
  }
  // bk = 이날은 지금 예약 팀 수로 셈(12/20 사용자 — 캐디 근무 예측처럼 두 셈 전환). 앞날 이어받기는 늘 예상 팀 수로.
  // ★가배치가 나온 날은 발표된 그대로(12/21 사용자) — 가배치 순번 칸 자리·배지로 부마다 채우고, 신청 글 어림·받아 줄 사람 정하기는 안 쓴다.
  //  다음 날은 마지막 부에서 그날 일 못 한 첫 사람부터 이어 간다(서버 예측과 같은 규칙).
  function gaPlan(d, ptr, bk) {
    var R = J.ring, t = d.teams || {}, tf = bk ? 'booked' : 'pred';
    var rows = d.line.rows.filter(function (r) { return !r.gaOff && r.gaAt && r.gaAt.length; });
    var keys = []; rows.forEach(function (r) { r.gaAt.forEach(function (a) { if (keys.indexOf(a[0]) < 0) keys.push(a[0]); }); });
    keys.sort(function (a, b) { return a === 'd' ? 1 : b === 'd' ? -1 : Number(a) - Number(b); });
    var nOf = function (k) { if (k !== 'd') return t[k] && t[k][tf]; var v = null; ['1', '2'].forEach(function (q) { if (t[q] && t[q][tf] != null) v = (v || 0) + t[q][tf]; }); return v; };
    if (!keys.length || keys.some(function (k) { return nOf(k) == null; })) return { stop: bk ? '이날은 지금 예약 팀 수를 못 받았어요.' : '이날은 팀 수를 어림할 수 없어요.' };
    var seen = {}, last = null, parts = keys.map(function (k) {
      var n = nOf(k), list = [];
      rows.forEach(function (r) { r.gaAt.forEach(function (a) { if (a[0] === k) list.push({ r: r, pos: a[1] }); }); });
      list.sort(function (x, y) { return x.pos - y.pos; });
      var out = list.filter(function (x) { return x.pos <= n; }).map(function (x) { var again = !!seen[x.r.name]; seen[x.r.name] = 1; return { name: x.r.name, jo: x.r.jo, tag: x.r.gaTag || '', again: again, pos: x.pos }; });
      // 가배치엔 사람이 선 칸인데 이름을 못 알아본 칸(명단 밖 이름·흐린 판독) — 모자란 게 아니라 '확인 필요'로 자리만 둔다
      var top = list.length ? list[list.length - 1].pos : 0, have = {}; out.forEach(function (x) { have[x.pos] = 1; });
      for (var q = 1; q <= Math.min(n, top); q++) if (!have[q]) out.push({ name: '칸 확인 필요', tag: '', pos: q });
      out.sort(function (x, y) { return x.pos - y.pos; });
      last = { list: list, n: n };
      return { p: k === 'd' ? '단부제' : k + '부', n: n, rows: out };
    });
    var spareAll = last.list.filter(function (x) { return x.pos > last.n && !seen[x.r.name] && !x.r.gaTag; }).map(function (x) { return { name: x.r.name, jo: x.r.jo }; }), spare = spareAll.slice(0, 6);
    var nx = spare.length ? R.names.indexOf(spare[0].name) : -1;
    var offAll = {}; ((d.ga && d.ga.off) || []).forEach(function (x) { var g = /휴가|병가/.test(x.reason) ? x.reason : '휴무'; (offAll[g] || (offAll[g] = [])).push(x.name); });
    return { parts: parts, spare: spare, spareAll: spareAll, off: offAll, G: {}, ga: d.line.gaOrder, next: nx >= 0 ? nx : ptr, twice: 0 };
  }
  function planDay(d, ptr, bk) {
    if (d.line && d.line.gaOrder) return gaPlan(d, ptr, bk);
    var R = J.ring, L = R.names.length, t = d.teams || {};
    var tf = bk ? 'booked' : 'pred';
    var t1 = t['1'] && t['1'][tf], t2 = t['2'] && t['2'][tf];
    if (t1 == null && t2 == null) return { stop: bk ? '이날은 지금 예약 팀 수를 못 받았어요.' : '이날은 팀 수를 어림할 수 없어요.' };
    var G = picks(d), on = function (g) { return (G[g] || []).filter(function (x) { return x.on; }); };
    var off = {}; ['휴무', '휴가', '병가'].forEach(function (g) { on(g).forEach(function (x) { off[x.name] = g; }); });
    // 가배치가 나온 날은 그 근무표의 휴무·휴가·병가를 그대로(12/19 사용자 — 카페 글 없이 낸 휴무도 있다)
    ((d.ga && d.ga.off) || []).forEach(function (x) { off[x.name] = /휴가|병가/.test(x.reason) ? x.reason : '휴무'; });
    var pulled = on('찾근').concat(on('조출')).filter(function (x) { return !off[x.name]; });
    var late = on('후출').filter(function (x) { return !off[x.name] && !pulled.some(function (y) { return y.name === x.name; }); });
    var skip = {}; pulled.concat(late).forEach(function (x) { skip[x.name] = 1; });
    var parts = d.danbu ? [{ p: '단부제', n: (t1 || 0) + (t2 || 0) }] : [{ p: '1부', n: t1 || 0 }, { p: '2부', n: t2 || 0 }];
    var total = parts.reduce(function (s, x) { return s + x.n; }, 0);
    var need = Math.max(0, total - pulled.length - late.length), seq = [], passed = [], k = 0;
    // 차례 줄 앞사람부터 1부 남은 자리 → 2부 자리 순으로 채운다. 가용 인원 끝(마지막 후발)까지 가도 자리가 남으면
    //  다시 그날 첫 주자(선발)부터 한 바퀴 더 돌아 채운다 — 두 부 뛰는 사람이 그렇게 생긴다(12/19 사용자).
    var ringSeats = [], avail = R.names.filter(function (n) { return !off[n] && !skip[n]; }).length, first = {};
    while (ringSeats.length < need && avail && k < L * 4) { var n = R.names[(ptr + k) % L]; k++;
      if (off[n]) { if (k <= L) passed.push({ name: n, g: off[n] }); continue; } if (skip[n]) continue;
      ringSeats.push({ name: n, jo: R.jo && R.jo[n], again: !!first[n] }); first[n] = 1; }
    var spareAll = [];
    for (var k2 = k; k2 < L; k2++) { var m = R.names[(ptr + k2) % L]; if (!off[m] && !skip[m] && !first[m]) spareAll.push({ name: m, jo: R.jo && R.jo[m] }); }
    var spare = spareAll.slice(0, 6);
    // ★조출 자리(12/19 사용자): 단부제 = 조출이 1번부터 먼저. 부가 나뉘는 날 = 조출은 1부 맨 끝.
    //  찾근은 두 경우 다 조출과 붙어 1부(단부제는 조출 다음) 앞쪽에 둔다.
    var tg = function (x) { return { name: x.name, tag: x.kind }; };
    var jo = pulled.filter(function (x) { return x.g === '조출'; }).map(tg), ch = pulled.filter(function (x) { return x.g !== '조출'; }).map(tg);
    if (d.danbu) seq = jo.concat(ch, ringSeats);
    else { var r1 = Math.max(0, parts[0].n - ch.length - jo.length);
      seq = ch.concat(ringSeats.slice(0, r1), jo, ringSeats.slice(r1)); }
    late.forEach(function (x) { seq.push({ name: x.name, tag: x.kind }); });
    var at = 0, out = parts.map(function (x) { var rows = seq.slice(at, at + x.n); at += x.n; return { p: x.p, n: x.n, rows: rows }; });
    var offAll = {}; Object.keys(off).forEach(function (nm) { (offAll[off[nm]] || (offAll[off[nm]] = [])).push(nm); });
    return { parts: out, spare: spare, spareAll: spareAll, off: offAll, G: G, next: (ptr + k) % L, twice: ringSeats.filter(function (x) { return x.again; }).length };
  }
  function planChain(iso, bk) {
    var R = J.ring; if (!R || !R.names || !R.names.length) return { stop: '차례 줄을 아직 못 받았어요.' };
    var ptr = 0, res = null;
    for (var i = 0; i < J.days.length; i++) { var d = J.days[i]; if (d.isBoard || d.closed || d.iso < R.from) continue;
      if (d.iso === iso) return planDay(d, ptr, bk);
      res = planDay(d, ptr, false);
      if (res.stop) return { stop: '앞날(' + d.label + ') 팀 수를 몰라서 여기부터는 그릴 수 없어요.' };
      ptr = res.next; }
    return { stop: '이날은 그릴 수 없어요.' };
  }
  // 신청자 칸(12/21 사용자 "주석처럼 붙은 게 정돈 안 돼 보인다" → C안) — 한 줄에 두 사람, 번호·이름·종류 색 배지·체크 동그라미
  function plPeople(L, g, full) {
    return '<ul class="fc-prow fc-pcol">' + L.map(function (x, i) {
      return '<li><button type="button" class="' + (x.on ? 'on' : '') + '" ' + (full&&!x.on?'disabled ':'') + 'data-pn="' + e(x.name) + '" data-pg="' + e(g) + '" aria-pressed="' + x.on + '">'
        + '<i>' + (i + 1) + '</i><b>' + e(x.name) + (x.kind !== g ? bdg(kShort(x.kind)) : '') + '</b><span class="ck" aria-hidden="true"></span></button></li>'; }).join('') + '</ul>';
  }
  function planView(d) {
    if (!/겨울/.test(d.frame || '')) return '<p class="fc-empty">배치표 계산은 지금 겨울 모양(1·2부, 단부제)만 그려요.</p>';
    // 예상 팀 수로 / 지금 예약으로 — 캐디 근무 예측과 같은 전환(같은 값을 같이 씀)
    var tt = d.teams || {}, sumOf = function (f) { var v = null; ['1', '2'].forEach(function (q) { if (tt[q] && tt[q][f] != null) v = (v || 0) + tt[q][f]; }); return v; };
    var sP = sumOf('pred'), sB = sumOf('booked'), hasB = sP != null && sB != null, bk = hasB && LM === 'book';
    var lmBar = hasB ? '<div class="fc-lm" role="tablist">'
      + '<button type="button" role="tab" data-lm="pred" aria-selected="' + !bk + '" class="' + (bk ? '' : 'on') + '"><b>예상 팀 수로</b><span>' + predN(predDay(d) || { pred: sP }) + '팀</span></button>'
      + '<button type="button" role="tab" data-lm="book" aria-selected="' + bk + '" class="' + (bk ? 'on' : '') + '"><b>지금 예약으로</b><span>' + sB + '팀</span></button></div>' : '';
    var P = planChain(d.iso, bk);
    if (P.stop) return lmBar + '<p class="fc-empty">' + e(P.stop) + '</p>';
    var S = plGet(d.iso), touched = !!(S.k || S.o);
    var ctl = PG.filter(function (g) { return P.G[g]; }).map(function (g) {
      var L = P.G[g], c = L.filter(function (x) { return x.on; }).length;
      return '<div class="fc-pc"><div class="fc-pc-h"><b>' + e(g) + '</b><span>신청 ' + L.length + '명 중</span>'
        + '<span class="fc-step"><button type="button" data-pk="' + e(g) + '" data-d="-1" aria-label="' + e(g) + ' 한 명 덜"' + (c ? '' : ' disabled') + '>−</button><output>' + c + '명</output>'
        + '<button type="button" data-pk="' + e(g) + '" data-d="1" aria-label="' + e(g) + ' 한 명 더"' + (c < Math.min(L.length,pickLimit(d,g,P.G)) ? '' : ' disabled') + '>+</button></span></div>'
        + (/휴가|병가/.test(g) ? '' : plPeople(L, g, c>=pickLimit(d,g,P.G))) + '</div>';
    }).join('');
    // 신청자 명단 반영하기는 접었다 펼친다(12/21 사용자) — 처음엔 접힘, 펼친 상태는 이 폰에 기억
    var po = plOpen();
    // 접혀 있어도 눈에 띄게 — 테두리 카드 + 지금 반영 상태 한 줄 + 펼치기 단추. 초기화는 펼쳤을 때 칸 맨 아래(12/21 사용자)
    var sumTxt = PG.filter(function (g) { return P.G[g] && !/휴가|병가/.test(g); }).map(function (g) { return g + ' ' + P.G[g].filter(function (x) { return x.on; }).length; }).join(' · ');
    var ctlBox = P.ga ? '' : '<div class="fc-plc' + (po ? ' open' : '') + '"><button type="button" class="fc-plx" data-plx="1" aria-expanded="' + po + '" aria-controls="fcPlBody">'
      + '<span class="t"><b>신청자 명단 반영하기</b><small>' + (sumTxt ? e(sumTxt) + '명 반영' + (touched ? ' <em>내가 고침</em>' : '') : '아직 신청 글이 없어요') + '</small></span>'
      + '<span class="cv" aria-hidden="true"><svg viewBox="0 0 16 16" width="16" height="16"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span></button>'
      + '<div id="fcPlBody" class="fc-plbd"' + (po ? '' : ' hidden') + '>' + (ctl || '<p class="fc-empty">이날 휴무·조출 신청 글이 아직 없어요.</p>')
      + '<div class="fc-plf"><button type="button" class="fc-rst" data-preset="1"' + (touched ? '' : ' disabled') + '>초기화</button></div></div></div>';   // 펼치면 늘 보임, 고친 게 없으면 흐리게
    // 지금 찬 티오프 칸을 순번 1번부터 시각 순으로(12/21 사용자) — 단부제는 1·2부 칸을 한 줄로
    var TE = d.tees || null, teeList = function (p) {
      if (!TE) return null;
      if (p === '단부제') return (TE['1'] || []).concat(TE['2'] || []).sort(function (a, b) { var x = a.split(' '), y = b.split(' ');
        return x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : x[1] === y[1] ? 0 : x[1] === 'OUT' ? -1 : 1; });   // 같은 시각이면 OUT 먼저
      return TE[p.charAt(0)] || [];
    };
    var ordered = FOCUS ? P.parts.slice().sort((a,b) => Number(b.p.charAt(0)===FOCUS)-Number(a.p.charAt(0)===FOCUS)) : P.parts;
    var bd = ordered.map(function (pt) {
      var tl = teeList(pt.p);
      var h = pt.rows.map(function (r, i) { var mine = r.name === J.me, no = r.pos || i + 1;
        // 시각 + 코스(12/21 사용자). 시각은 모든 칸 오른쪽 끝, 코스는 고정 폭 칸이라 숫자가 위아래로 맞는다
        var t0 = tl && tl[no - 1] ? tl[no - 1].split(' ') : null;
        var tt = tl ? (t0 ? teeEm(tl[no - 1]) : '<em>예상</em>') : '<em>줄</em>';
        var bg = r.tag ? kShort(r.tag) : r.again ? '한 번 더' : '';   // 상태(조출·찾근·한 번 더)는 이름 옆 배지
        return '<li class="fc-tl w' + (mine ? ' me' : '') + '"' + nmAttr(r.name) + '><s>' + (i + 1) + (r.jo ? ' <span>' + r.jo + '조</span>' : '') + '</s><b>' + e(r.name) + bdg(bg) + '</b>' + tt + '</li>'; }).join('');
      return '<div class="fc-lh fc-ph p' + (pt.p === '단부제' ? 'd' : pt.p.charAt(0)) + '"><b>' + e(pt.p) + ' ' + pt.n + '팀</b><span>' + (pt.rows.length < pt.n ? '사람이 ' + (pt.n - pt.rows.length) + '명 모자라요' : bk ? '지금 예약 그대로' : '어림 팀 수 그대로') + '</span></div><ol class="fc-grid">' + h + '</ol>';
    }).join('');
    var tw = P.twice ? '<p class="fc-tagnote">가용 인원을 한 바퀴 다 돌고도 자리가 ' + P.twice + '개 남아, 그날 첫 주자부터 다시 채웠어요(\'한 번 더\' 칸).</p>' : '';
    var sp = P.spare.length ? '<div class="fc-lh"><b>스페어</b><span>다음 차례</span></div><ol class="fc-grid">' + P.spare.map(function (r, i) {
      return '<li class="fc-tl s' + (r.name === J.me ? ' me' : '') + '"' + nmAttr(r.name) + '><s>' + (i + 1) + (r.jo ? ' <span>' + r.jo + '조</span>' : '') + '</s><b>' + e(r.name) + '</b><em>스페어</em></li>'; }).join('') + '</ol>' : '';
    return lmBar + ctlBox + '<div class="fc-plb">' + bd + tw + (P.spare.length ? sp : '<div class="fc-lh"><b>스페어</b><span>없음 · 가용 인원 모두 근무</span></div>') + '</div>';
  }
  function plOpen() { try { return localStorage.getItem('fcPlOpen') === '1'; } catch (x) { return false; } }
  function planBind(root) {
    root.querySelectorAll('[data-plx]').forEach(function (b) { b.addEventListener('click', function () {
      var on = !plOpen(); try { localStorage.setItem('fcPlOpen', on ? '1' : '0'); } catch (x) { /* 저장 못 해도 이번엔 펼친다 */ }
      var box = b.closest('.fc-plc'), body = box && box.querySelector('#fcPlBody');
      if (box) box.classList.toggle('open', on); if (body) body.hidden = !on; b.setAttribute('aria-expanded', String(on)); }); });
    root.querySelectorAll('[data-lm]').forEach(function (b) { b.addEventListener('click', function () { LM = b.getAttribute('data-lm'); PREV = {}; render(true); }); });
    var d = J.days.filter(function (x) { return x.iso === SEL; })[0]; if (!d) return;
    root.querySelectorAll('[data-pk]').forEach(function (b) { b.addEventListener('click', function () {
      var g = b.getAttribute('data-pk'), S = plGet(d.iso), G = picks(d), L = G[g] || [];
      var c = L.filter(function (x) { return x.on; }).length + Number(b.getAttribute('data-d'));
      S.k = S.k || {}; S.k[g] = Math.max(0, Math.min(L.length, c));
      if (S.o) Object.keys(S.o).forEach(function (q) { if (q.slice(-g.length - 1) === '|' + g) delete S.o[q]; });   // 숫자를 바꾸면 그 종류는 선착순으로 다시
      plSet(d.iso, S); render(true); }); });
    root.querySelectorAll('[data-pn]').forEach(function (b) { b.addEventListener('click', function () {
      var g = b.getAttribute('data-pg'), n = b.getAttribute('data-pn'), S = plGet(d.iso), G = picks(d);
      var x = (G[g] || []).filter(function (y) { return y.name === n; })[0]; if (!x) return;
      if (!x.on && G[g].filter(function(y){return y.on;}).length>=pickLimit(d,g,G)) {
        return;
      }
      S.o = S.o || {}; S.o[n + '|' + g] = x.on ? 0 : 1; plSet(d.iso, S); render(true); }); });
    var rs = root.querySelector('[data-preset]');
    if (rs) rs.addEventListener('click', function () { try { localStorage.removeItem(plKey(d.iso)); } catch (x) { /* 무시 */ } render(true); });
  }
  function md(ms) { if (!ms) return ''; var t = new Date(ms + 9 * 3600e3); return (t.getUTCMonth() + 1) + '/' + t.getUTCDate() + ' ' + hm(ms); }
  // 예약 흐름(12/20 사용자 "고른 날의 예약 흐름") — 그날 찬 칸 수의 계단선, 끝에 지금. 뒤에 그날 예상(본배치 날은 확정) 점선.
  function flowCard(d) {
    var F = d.flow; if (!F || !F.length) return '';
    var K = kindOf(d), t = d.teams || {}, now = J.at || Date.now();
    var tot = function (x) { return K.k === 'danbu' ? (t['2'] ? x[2] : x[1]) : x[1] + x[2]; };
    var goal = null, key = d.isBoard ? 'board' : 'pred';
    if (!d.isBoard && d.line && d.line.all && d.line.parts && d.line.parts.length > 1) goal = d.line.all.pred;
    else ['1', '2'].forEach(function (q) { if (t[q] && t[q][key] != null) goal = (goal || 0) + t[q][key]; });
    var cur = tot(F[F.length - 1]);
    // 이틀 사이 늘고 준 것(전체 기록으로)
    var from = now - 48 * 3600e3, base = F[0];
    F.forEach(function (x) { if (x[0] <= from) base = x; });
    var net = cur - tot(base);
    // 그림엔 최근 바뀐 6번까지(12/20 사용자 "꺾이는 데가 언제인지") — 점마다 그때 팀 수(위)와 시각(아래)
    var G = F.slice(-6), n = G.length;
    var pd = predDay(d), rg = goal != null && pd && pd.wide ? pd : null;   // 범위로 보이는 날은 점선 하나 대신 옅은 띠
    var vs = G.map(tot).concat(rg ? [rg.lo, rg.hi] : goal != null ? [goal] : []), vmin = Math.min.apply(null, vs), vmax = Math.max.apply(null, vs);
    var pad = Math.max(2, Math.round((vmax - vmin) * 0.3)), lo = Math.max(0, vmin - pad), mx = vmax + pad;
    var W = 320, H = 110, PX = 18;
    var X = function (i) { return PX + i / n * (W - 2 * PX); }, Y = function (v) { return 8 + (H - 16) - (v - lo) / Math.max(1, mx - lo) * (H - 16); };
    var P = G.map(function (x, i) { return [X(i), Y(tot(x))]; }); P.push([X(n), Y(cur)]);
    var N = P.length, m = [], dk = [], i;
    for (i = 0; i < N - 1; i++) dk.push((P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0]));
    for (i = 0; i < N; i++) m.push(i === 0 ? dk[0] : i === N - 1 ? dk[N - 2] : (dk[i - 1] * dk[i] <= 0 ? 0 : (dk[i - 1] + dk[i]) / 2));
    for (i = 0; i < N - 1; i++) if (dk[i] === 0) { m[i] = 0; m[i + 1] = 0; }
    var dd = 'M' + P[0][0].toFixed(1) + ' ' + P[0][1].toFixed(1);
    for (i = 0; i < N - 1; i++) { var h3 = (P[i + 1][0] - P[i][0]) / 3;
      dd += ' C' + (P[i][0] + h3).toFixed(1) + ' ' + (P[i][1] + m[i] * h3).toFixed(1) + ' ' + (P[i + 1][0] - h3).toFixed(1) + ' ' + (P[i + 1][1] - m[i + 1] * h3).toFixed(1) + ' ' + P[i + 1][0].toFixed(1) + ' ' + P[i + 1][1].toFixed(1); }
    var area = dd + ' L' + P[N - 1][0].toFixed(1) + ' ' + H + ' L' + P[0][0].toFixed(1) + ' ' + H + ' Z';
    var gy = goal != null && !rg ? Y(goal) : null;
    var gl = gy != null ? '<line class="g' + (d.isBoard ? ' bd' : '') + '" x1="0" x2="' + W + '" y1="' + gy.toFixed(1) + '" y2="' + gy.toFixed(1) + '"/>' : '';
    if (rg) gl = '<rect class="rg" x="0" width="' + W + '" y="' + Y(rg.hi).toFixed(1) + '" height="' + (Y(rg.lo) - Y(rg.hi)).toFixed(1) + '" rx="4"/>';
    var vl = []; for (i = 0; i <= n; i++) vl.push('<line class="v" x1="' + P[i][0].toFixed(1) + '" x2="' + P[i][0].toFixed(1) + '" y1="' + P[i][1].toFixed(1) + '" y2="' + H + '"/>');
    var pc = function (v, tot0) { return (v / tot0 * 100).toFixed(2) + '%'; };
    var today = md(now).split(' ')[0];
    var dots = '', vals = '', ticks = '';
    G.forEach(function (x, j) {
      var v = tot(x), up = j > 0 ? v - tot(G[j - 1]) : 0, y = P[j][1];
      var below = gy != null && gy < y && y - gy < 22;   // 바로 위에 점선이 있으면 숫자를 점 밑으로
      dots += '<i class="d' + (up > 0 ? ' up' : up < 0 ? ' dn' : '') + '" style="left:' + pc(P[j][0], W) + ';top:' + pc(y, H) + '"></i>';
      vals += '<span class="' + (below ? 'b' : '') + (j === n - 1 ? ' last' : '') + '" style="left:' + pc(P[j][0], W) + ';top:' + pc(y, H) + '">' + v + '</span>';
      var dt = md(x[0]).split(' '), day = dt[0] === today ? '오늘' : dt[0];
      ticks += '<span style="left:' + pc(P[j][0], W) + '"><b>' + day + '</b><small>' + dt[1] + '</small></span>';
    });
    dots += '<i class="d now" style="left:' + pc(P[n][0], W) + ';top:' + pc(P[n][1], H) + '"></i>';
    ticks += '<span class="now" style="left:' + pc(P[n][0], W) + '"><b>지금</b><small>' + hm(now) + '</small></span>';
    var svg = '<svg class="fl" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true">'
      + '<defs><linearGradient id="flg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4c7be0" stop-opacity=".18"/><stop offset="1" stop-color="#4c7be0" stop-opacity="0"/></linearGradient></defs>'
      + (rg ? gl : '') + '<path class="ar" d="' + area + '"/>' + vl.join('') + (rg ? '' : gl) + '<path class="ln" d="' + dd + '"/></svg>';
    // ★본배치가 나온 날은 그날 숫자 = 본배치(12/22 사용자 (가)). 예약 사이트 숫자는 작게 — 사이트는 전화·단체 같은 밖 예약을 못 본다.
    var bd = d.isBoard && goal != null, gap = bd ? goal - cur : 0;
    var key2 = bd
      ? '<div class="fc-flk"><span class="g bd"><i></i>지금 <b>' + goal + '팀</b> 본배치</span><span class="c"><i></i>예약 사이트 <b>' + cur + '팀</b></span></div>'
        + (gap ? '<p class="fc-fln">' + (gap > 0 ? '예약 사이트엔 ' + cur + '팀만 잡혔어요. ' + gap + '팀은 전화·단체처럼 사이트 밖에서 잡힌 팀이에요.'
          : '예약 사이트보다 ' + (-gap) + '팀 적어요.') + ' 그날 기준은 본배치예요.</p>' : '')
      : '<div class="fc-flk"><span class="c"><i></i>지금 <b>' + cur + '팀</b></span>' + (goal != null ? '<span class="g' + (rg ? ' rg' : '') + '"><i></i>예상 ' + (rg ? '<b>' + predN(rg) : '약 <b>' + goal) + '팀</b></span>' : '') + '</div>';
    return '<section class="fc-flw" aria-label="' + e(d.label) + ' 예약 흐름, ' + (bd ? '본배치 ' + goal : '지금 ' + cur) + '팀">'
      + '<div class="fc-pch"><b>예약 흐름</b><span>' + (net ? '이틀 <em class="' + (net > 0 ? 'up' : 'dn') + '">' + (net > 0 ? '+' : '−') + Math.abs(net) + '팀</em>' : '이틀 그대로') + '</span></div>'
      + key2
      + '<div class="fc-flc">' + svg + '<div class="fc-fld">' + dots + vals + '</div></div>'
      + '<div class="fc-flt">' + ticks + '</div>'
      + '</section>';
  }
  function feed() {
    var rows = (J.feed || []).slice(0, 8).map(function (x) {
      return '<li><span class="t">' + hm(x.at) + '</span><span class="d">' + e(x.label) + ' ' + x.part + '부</span>'
        + '<b class="' + (x.delta > 0 ? 'up' : 'dn') + '">' + (x.delta > 0 ? '+' : '') + x.delta + '팀</b><span class="n">' + x.total + '팀</span></li>';
    }).join('');
    return '<div class="fc-feed"><div class="fc-lh"><b>예약 변동</b><span>예약 확인 ' + (hm(J.source && J.source.lastOk) || '—') + '</span></div>'
      + (rows ? '<ul>' + rows + '</ul>' : '<p class="fc-empty">최근 이틀 사이 예약이 늘거나 준 게 없어요. 15분마다 살펴서 바뀌면 여기에 떠요.</p>') + '</div>';
  }

  // ══ 대기바꿈 설계하기(12/21 사용자) — 배치표 계산기 안의 탭에서 들어가는 전용 화면 ══
  //  ① 내 대바: 일 더 하기(연결·투) / 쉬기(스페어 이름 옆 '일 안 될 가능성')
  //  ② 순번 짜기: 여러 명의 자리를 모아 쉬기·투·근무·상관없음을 맞춰 그 자리끼리 다시 짠다(박선하가 하던 일)
  //  ★폰 화면에서만 하는 어림 — 배치표·근무 기록·수입에 안 들어간다. 실제 반영은 카페 대바 댓글.
  //  ★끝 시각은 이 화면에서만 적는다(사용자 선택 12/21) — 사용자가 그날 넣은 근무 시간으로 셈한 것임을 밝힌다.
  //  ★디디가 나중에 배우도록 고른 근무 시간·도움·짠 결과는 이 폰에 날짜별로 남긴다(fcSw:*).
  var SWPICK = false, GRES = null, SWON = false;
  var BACK_MIN = 50, IN_BEFORE = 10;   // 백대기 = 티오프 50분 전, 백대기 도움을 받아도 티오프 10분 전엔 와 있어야
  function swKey(k, iso) { return 'fcSw:' + k + ':' + (J.me || '') + ':' + iso; }
  function swGet(k, iso, dv) { try { var v = JSON.parse(localStorage.getItem(swKey(k, iso)) || 'null'); return v == null ? dv : v; } catch (x) { return dv; } }
  function swSet(k, iso, v) { try { localStorage.setItem(swKey(k, iso), JSON.stringify(v)); } catch (x) { /* 화면은 그대로 */ } }
  function mOf(t) { var m = /^(\d{1,2}):(\d{2})/.exec(t || ''); return m ? Number(m[1]) * 60 + Number(m[2]) : null; }
  function tOf(m) { m = ((m % 1440) + 1440) % 1440; return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2); }
  function durTxt(m) { var h = Math.floor(m / 60), r = m % 60; return h + '시간' + (r ? ' ' + r + '분' : ''); }
  // 그날 1부 팀 수로 기본 근무 시간 — 적으면 4시간~4시간 30분, 많으면 5~6시간(사용자 12/21)
  function swBusy(d) { var t = (d.teams || {})['1'] || (d.teams || {})['2'] || {}; var n = t.board != null ? t.board : t.pred != null ? t.pred : t.booked; return n != null && n > 25; }
  var DUR_LITE = [240, 270], DUR_BUSY = [300, 360], DUR_PEAK = [300, 300];
  // 3부까지 도는 성수기는 한 부에 5시간쯤(12/25 사용자)
  function swPeak(d) { return !!(d.isBoard && J.board && J.board['3']); }
  function durBusy(d) { return swPeak(d) ? DUR_PEAK : DUR_BUSY; }
  function durR(D) { return D[0] === D[1] ? durTxt(D[0]) : durTxt(D[0]) + '~' + durTxt(D[1]); }
  function swDur(d) { var v = swGet('dur', d.iso, null); if (v && v.length === 2) return v; v = (swPeak(d) || swBusy(d) ? durBusy(d) : DUR_LITE).slice(); v.rec = true; return v; }
  // ★두 티오프 사이 간격(12/27) — 카페에 실제로 올라온 1부·2부 이음 134쌍(2024-05~2026-12, 16일)을 배치표 시각과 맞대어 셌다.
  //  1부 앞번호일수록 짧게 이었다(앞에 밀린 팀이 없어 일찍 들어온다). [1부 몇 번까지, 가장 짧았던 간격, 자주 있던 간격부터, 한가운데] 분
  //  예전 셈(근무 시간 + 백대기 50분)은 이 134쌍 가운데 105쌍을 '안 됨'으로 막았다. 직접 시간을 넣으면 예전 셈을 그대로 쓴다.
  var GAPR = [[3, 270, 270, 300], [8, 285, 298, 313], [15, 292, 299, 325], [22, 299, 307, 333], [999, 313, 313, 327]];
  function gapBand(a) { return a.part === '1' ? GAPR.filter(function (g) { return a.no <= g[0]; })[0] : GAPR[2]; }
  function swBasis(d) { var D = swDur(d); return D.rec ? '실제 대바 기록' : '한 부에 ' + durR(D); }
  // 스페어가 끝내 일이 될 가능성(본배치 날) — 아직 쌓인 기록이 적어 어림: 늘어난 예약 안쪽은 유력, 그 뒤는 한 칸마다 줄어든다
  //  ★서버가 지난 날들의 '배치표 뒤 늘어난 팀' 비율(p)을 주면 그것을 쓴다(12/24). 없을 때만 어림.
  function spareP(b, k) { if (k <= 0) return 90; var r = b.rows.filter(function (x) { return x.no === b.cut + k; })[0];
    return r && r.p != null ? Math.round(r.p) : Math.max(3, Math.round(55 * Math.pow(0.55, k - 1))); }
  // ★2027년 수칙(31101) — 바꾼 자리는 그 시각(티오프 50분 전)에 출근 보고를 다시 한다, 보고 시각이 지난 자리는 못 바꾼다,
  //  1부 찾근은 대기바꿈 불가, 당일엔 댓글이 아니라 배치자에게 알린다. 날짜로 가른다(오늘이 언제든 그날 규칙).
  function sw27(d) { return d.iso >= '2027-01-01'; }
  function swToday(d) { return d.iso === kstNow().toISOString().slice(0, 10); }
  function swGone(d, s) { var t = mOf(s.tee), n = kstNow(); return swToday(d) && t != null && n.getUTCHours() * 60 + n.getUTCMinutes() >= t - BACK_MIN; }
  function swTell(d) { return sw27(d) && swToday(d) ? '바꾸기로 했으면 배치자에게 바로 알려야 해요. 당일에는 댓글로 받지 않아요.' : '바꾸기로 했으면 카페 배치표 글에 대바 댓글을 달아야 반영돼요.' + (sw27(d) ? ' 당일에는 배치자에게 알려요.' : ''); }
  // 그날 자리 — 부마다 칸(번호·이름·티오프·근무 여부·근무 가능성)
  function swSlots(d) {
    var out = { parts: [], est: !d.isBoard, stop: '' };
    if (d.isBoard) {
      Object.keys(J.board || {}).sort().forEach(function (k) {
        var b = J.board[k], pk = d.danbu ? 'd' : k, ad = b.added && b.added.n > 0 ? b.added.n : 0;
        out.parts.push({ key: pk, label: partName(d, k), slots: b.rows.map(function (r) {
          var a = String(r.tee || '').split(' '), sp = r.no - (b.cut + ad);
          return { part: pk, no: r.no, name: r.unsure ? '칸 확인 필요' : r.name, tee: r.work ? (a[0] || '') : '', course: r.work ? (a[1] || '') : '',
            work: !!r.work, p: r.work ? 100 : spareP(b, sp), sp: r.work || sp < 1 ? 0 : sp, tag: r.tag || '' };
        }) });
      });
      if (!out.parts.length) out.stop = '본배치 줄이 없어요.';
      return swMark(d, out);
    }
    if (!/겨울/.test(d.frame || '')) { out.stop = '지금은 겨울 모양(1·2부, 단부제) 날만 짤 수 있어요.'; return out; }
    var P = planChain(d.iso, LM === 'book');
    if (P.stop) { out.stop = P.stop; return out; }
    var prob = {}; ((d.line && d.line.rows) || []).forEach(function (r) { prob[r.name] = LM === 'book' && r.probB != null ? r.probB : r.prob; });
    var TE = d.tees || {}, tl = function (p) {
      if (p === '단부제') return (TE['1'] || []).concat(TE['2'] || []).sort(function (a, b) { var x = a.split(' '), y = b.split(' ');
        return x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : x[1] === y[1] ? 0 : x[1] === 'OUT' ? -1 : 1; });
      return TE[p.charAt(0)] || [];
    };
    P.parts.forEach(function (pt) {
      var L = tl(pt.p), key = pt.p === '단부제' ? 'd' : pt.p.charAt(0);
      out.parts.push({ key: key, label: pt.p, slots: pt.rows.map(function (r, i) { var no = r.pos || i + 1, a = (L[no - 1] || '').split(' ');
        return { part: key, no: no, name: r.name, tee: a[0] || '', course: a[1] || '', work: true, p: r.tag ? Math.max(90, prob[r.name] || 0) : prob[r.name] != null ? prob[r.name] : 80, tag: r.tag || '' }; }) });   // 찾근·조출로 들어간 사람은 순번 확률이 아니라 신청으로 일한다
    });
    var last = out.parts[out.parts.length - 1];
    if (last) (P.spareAll || P.spare).forEach(function (r, i) { last.slots.push({ part: last.key, no: last.slots.length + 1, name: r.name, tee: '', course: '', work: false, sp: i + 1, p: prob[r.name] != null ? prob[r.name] : 10, tag: r.tag || '' }); });
    return swMark(d, out);
  }
  // ★바꿔 줄 만한 사람(12/24) — 휴무를 신청했는데 일하게 된 사람은 쉬고 싶어 했고, 조출·찾근을 신청했는데 못 들어간 스페어는 일하고 싶어 했다.
  //  카페 신청 글(이미 앱에 보이는 것)만 본다. 바꿔 준다는 약속은 아니라 '신청했던 분'이라고만 적는다.
  function swWish(d) { var W = {}; (d.applies || []).forEach(function (a) { if (a.cancelled || a.cancelOnly) return; var t = String(a.kind || '') + '|' + String(a.group || '');
      if (/휴무/.test(t)) W[a.name] = 'rest'; else if (/조출|찾|프조|포조|당조/.test(t) && !W[a.name]) W[a.name] = 'work'; }); return W; }
  // 못 바꾸는 까닭을 칸에 적어 둔다 — 보고 시각이 지난 자리, 2027년 1부 찾근
  function swMark(d, S) {
    S.parts.forEach(function (p) { p.slots.forEach(function (s) {
      s.no2 = swGone(d, s) ? '시각 지남' : sw27(d) && s.part === '1' && /찾근|포찾|당찾/.test(s.tag) ? '찾근' : ''; }); });
    return S;
  }
  // ★대바 되는 사이(12/21·12/24 사용자) — 휴무·휴가·병가는 대바가 안 된다. 조출끼리·찾근끼리·후출끼리만 된다.
  function swLock(s) { if (s && (s.no2 || s.name === '칸 확인 필요')) return 'off';   // 가배치에서 이름을 못 읽은 칸 — 누군지 몰라 대바 상대로 못 쓴다
    var t = String((s && s.tag) || ''); return /휴무|휴가|병가|프리/.test(t) ? 'off' : /조출|당조|프조|포조/.test(t) ? '조출' : /찾/.test(t) ? '찾근' : /후출/.test(t) ? '후출' : ''; }
  function canSwap(a, b) { var x = swLock(a), y = swLock(b); return x !== 'off' && y !== 'off' && x === y; }
  function swDanbu(d, S) { return !!d.danbu || (S.parts.length === 1 && S.parts[0].key === 'd'); }
  function swAll(S) { var a = []; S.parts.forEach(function (p) { a = a.concat(p.slots); }); return a; }
  // ★스페어 1~5번이라도 받겠다는 사람이 있다(12/24 사용자) — 앞 스페어는 '일이 될 수도 있는 자리'로 따로 다룬다
  var SP_NEAR = 5;
  function spNear(s) { return !!s && s.sp > 0 && s.sp <= SP_NEAR; }
  function slotTxt(s) { return (s.part === 'd' ? '단부제' : s.part + '부') + ' ' + s.no + '번' + (s.tee ? ' ' + (s.course ? s.course + ' ' : '') + s.tee : s.work ? '' : s.sp ? '(스페어 ' + s.sp + '번)' : ' 스페어'); }
  // 연결 판정 — 앞 자리 티오프 + 근무 시간(최소~최대) 과 뒷자리 백대기(티오프-50분)
  function connect(a, b, dur, helpN, r27) {
    if (r27) helpN = 0;   // 2027년부터는 바꾼 자리도 본인이 보고해야 해서 대신 받아 줄 수 없다
    var t1 = mOf(a.tee), t2 = mOf(b.tee);
    if (t1 == null || t2 == null) return { k: 'u', t: '시각 모름' };
    if (t2 <= t1) return { k: 'x', t: '안 됨', s: '앞 자리보다 이른 시각' };
    if (dur.rec) return connectRec(a, t2 - t1, t2 - BACK_MIN, helpN, r27);
    var e0 = t1 + dur[0], e1 = t1 + dur[1], back = t2 - BACK_MIN, lim = t2 - IN_BEFORE;
    var end = '끝 ' + tOf(e0) + (e1 > e0 ? '~' + tOf(e1) : '') + '쯤';
    var v = connect0(t1, t2, e0, e1, back, r27 ? -1 : lim, end, helpN);
    if (r27 && v.s) v.s = v.s.replace(/백대기/g, '출근 보고');
    // 4시간보다 짧게 잡았으면(12/21 사용자 — 더 일찍 들어올 자신 있는 캐디) 막지 않되, 4시간이면 못 맞추는 자리는 '위험'
    if (dur[0] < 240 && v.k !== 'x' && t1 + 240 > (v.k === 'help' ? lim : back))
      v = { k: 'risk', t: '위험', s: end + ' · 4시간 안에 들어와야 ' + (v.k === 'help' ? '티오프 ' + tOf(t2) : (r27 ? '출근 보고 ' : '백대기 ') + tOf(back)) + '에 맞춰요', end: end };
    return v;
  }
  // 기록으로 보는 이음 — 2027년부터는 보고를 대신 못 해 주니, 보고 시각까지 4시간이 안 되면 '위험'으로 따로 알린다
  function connectRec(a, gap, rep, helpN, r27) {
    var B = gapBand(a), g = '티오프 사이 ' + durTxt(gap), q = r27 ? '출근 보고' : '백대기', w = ' · ' + tOf(rep) + ' ' + q;
    if (gap < B[1]) return { k: 'x', t: '안 됨', s: g + ' · 이만큼 짧게 이은 적은 없어요', end: '', rec: '이 순번대에서 이만큼 짧게 이은 적은 없어요' };
    if (gap - BACK_MIN < 240 && (r27 || !helpN)) return { k: r27 ? 'risk' : 'tight', t: r27 ? '위험' : '빠듯', s: g + w + (r27 ? '까지 4시간 안에 들어와야 해요' : ' 도움이 있으면 편해요'), end: '',
      rec: r27 ? '4시간 안에 들어와야 출근 보고에 맞아요' : '이어진 적은 있지만 백대기를 받아 줄 사람이 있으면 편해요' };
    if (gap < B[2]) return { k: 'risk', t: '드묾', s: g + ' · 아주 가끔만 이어졌어요', end: '', rec: '아주 가끔만 이어진 짧은 간격이에요' };
    return gap < B[3] ? { k: 'tight', t: '조금 짧음', s: g + ' · 이어진 적 많음', end: '', rec: '보통보다 조금 짧지만 자주 이어진 간격이에요' } : { k: 'ok', t: '연결 됨', s: g + ' · 넉넉해요', end: '', rec: '실제 대바에서 흔히 이어진 간격이에요' };
  }
  function connect0(t1, t2, e0, e1, back, lim, end, helpN) {
    if (e1 <= back) return { k: 'ok', t: '연결 됨', s: end + ' · 백대기 ' + tOf(back) + '까지 ' + (back - e1) + '분 여유', end: end };
    if (e0 <= back) return { k: 'tight', t: '빠듯', s: end + ' · 늦으면 백대기 ' + tOf(back) + ' 넘김', end: end };
    if (e1 <= lim) return helpN ? { k: 'help', t: '백대기 도움으로 됨', s: end + ' · 백대기 ' + tOf(back) + '는 도움, 티오프 ' + tOf(t2) + ' 전 도착', end: end }
      : { k: 'x', t: '백대기 도움 필요', s: end + ' · 백대기 ' + tOf(back) + '를 대신 받아 줄 사람이 있으면 돼요', end: end };
    return { k: 'x', t: '안 됨', s: end + ' · 티오프 ' + tOf(t2) + '에 못 맞춰요', end: end };
  }
  function pBar(v, lbl) { v = Math.max(0, Math.min(100, Math.round(v)));
    return '<span class="sw-pb" aria-label="' + e(lbl) + ' ' + v + '%"><i style="width:' + v + '%"></i></span><b class="sw-pv">' + v + '%</b>'; }
  function swDurCard(d) {
    var D = swDur(d), pk = swPeak(d), busy = pk || swBusy(d), B = durBusy(d);
    var isL = !D.rec && D[0] === DUR_LITE[0] && D[1] === DUR_LITE[1], isB = !D.rec && D[0] === B[0] && D[1] === B[1];
    var st = function (i, lbl) { return '<span class="sw-st"><small>' + lbl + '</small><button type="button" data-dur="' + i + ':-10" aria-label="' + lbl + ' 10분 줄이기">−</button><output>' + durTxt(D[i]) + '</output><button type="button" data-dur="' + i + ':10" aria-label="' + lbl + ' 10분 늘리기">+</button></span>'; };
    return '<section class="sw-card"><div class="sw-ch"><b>이어지는지 보는 기준</b></div>'
      + '<div class="sw-seg sm one"><button type="button" data-durp="rec" class="' + (D.rec ? 'on' : '') + '">실제 대바 기록<small>카페 댓글에서 이어진 134번</small></button></div><p class="sw-note">또는 걸리는 시간을 직접 넣기</p>'
      + '<div class="sw-seg sm"><button type="button" data-durp="lite" class="' + (isL ? 'on' : '') + '">팀 적은 날<small>4시간~4시간 30분</small></button>'
      + '<button type="button" data-durp="busy" class="' + (isB ? 'on' : '') + '">' + (pk ? '성수기' : '팀 많은 날') + '<small>' + durR(B) + '</small></button></div>'
      + '<div class="sw-sts">' + st(0, '빠르면') + st(1, '늦으면') + '</div>'
      + (D[0] < 240 ? '<p class="sw-warn" role="alert">4시간보다 짧게 잡았어요. 조금만 밀려도 2부 백대기를 놓칠 수 있어요. 일찍 들어올 자신이 있을 때만 쓰세요. 4시간 안에 들어와야 맞는 자리는 \'위험\'으로 보여요.</p>' : '')
      + (D.rec ? '<p class="sw-note">1부와 2부 티오프 사이가 실제로 이어졌던 만큼 벌어졌는지 봐요. 1부 앞번호는 4시간 30분, 뒷번호는 5시간 13분까지 이은 적이 있어요.</p>' : '<p class="sw-note">이날은 ' + (pk ? '3부까지 있어' : '1부 팀이 ' + (busy ? '많아' : '적어')) + ' 보통 ' + durR(busy ? B : DUR_LITE) + ' 정도로 봐요. 넣은 값으로 끝 시각을 셈해요.</p>') + '</section>';
  }
  function swHelpCard(d, S) {
    if (sw27(d)) return '<p class="sw-note">2027년부터는 바꾼 자리도 티오프 50분 전에 본인이 출근 보고를 다시 해야 해서, 그 시각까지 들어오는 자리만 이어진다고 봐요.</p>';
    var H = swGet('help', d.iso, []), names = [];
    swAll(S).forEach(function (s) { if (names.indexOf(s.name) < 0 && H.indexOf(s.name) < 0) names.push(s.name); });
    names.sort();
    return '<section class="sw-card"><div class="sw-ch"><b>백대기 받아 줄 사람</b><span>' + (H.length ? H.length + '명' : '아직 없음') + '</span></div>'
      + (H.length ? '<ul class="sw-hl">' + H.map(function (n) { return '<li><span>' + e(n) + '</span><button type="button" data-hdel="' + e(n) + '" aria-label="' + e(n) + ' 빼기">빼기</button></li>'; }).join('') + '</ul>' : '')
      + '<label class="sw-add"><span>사람 넣기</span><select data-hadd><option value="">이름 고르기</option>' + names.map(function (n) { return '<option>' + e(n) + '</option>'; }).join('') + '</select></label>'
      + '<p class="sw-note">1부가 늦게 끝나 백대기를 놓쳐도, 이 사람들이 대신 받아 주면 티오프 10분 전까지만 들어오면 연결로 봐요.</p></section>';
  }
  // ★처음 봐도 쓰게(12/21 사용자 '어떻게 써야 할지 감이 안 잡혀') — 먼저 '오늘 뭘 하고 싶어요?'를 묻고, 답은 추천 3명부터
  var SWQ = '', SWMORE = false, SWSET = false;
  var CHEV = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M6 3.5l4.5 4.5L6 12.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function swMeOf(S) { return swAll(S).filter(function (s) { return s.name === J.me; })[0]; }
  function swHead(d, S, me) {
    var lr = !me && d.line && (d.line.rows || []).filter(function (r) { return r.name === J.me; })[0], rq = !me && swWish(d)[J.me] === 'rest';
    return '<section class="sw-me"><span>' + e(d.label) + ' · ' + (swDanbu(d, S) ? '단부제' : '1·2부') + (S.est ? ' · 본배치 전이라 어림' : '') + '</span>'
      + '<b>' + (me ? '내 자리 ' + e(slotTxt(me)) : rq ? '휴무를 신청해 둔 날이에요' : '줄에 내 이름이 없어요') + '</b>'
      + (me ? '<em>' + (me.p >= 100 ? '근무 확실' : (me.work ? '근무 가능성 ' : '일이 될 가능성 ') + me.p + '%') + '</em>' : '')
      + (rq ? '<p class="sw-note">그래서 줄에서 빼고 셈했어요.' + (lr && lr.prob != null ? ' 휴무가 안 되면 근무 가능성은 ' + lr.prob + '%예요.' : '') + '</p>' : '')
      + (me && swLock(me) === 'off' ? '<p class="sw-warn">' + (me.no2 === '시각 지남' ? '내 자리는 출근 시각이 지나 바꿀 수 없어요.' : me.no2 ? '1부 찾근은 대바가 안 돼요.' : e(me.tag) + '은 대바가 안 돼요.') + '</p>' : me && swLock(me) ? '<p class="sw-note">나는 ' + swLock(me) + '이라 ' + swLock(me) + '끼리만 대바할 수 있어요. 아래에는 ' + swLock(me) + '인 사람만 나와요.</p>' : '') + '</section>';
  }
  function swAsk(d, S, me) {
    var dan = swDanbu(d, S), canLink = !dan && me && me.work && me.tee;
    var opt = function (q, t, s) { return '<li><button type="button" class="sw-q" data-swq="' + q + '"><span><b>' + t + '</b><small>' + s + '</small></span>' + CHEV + '</button></li>'; };
    return '<h2 class="sw-qh">오늘 뭘 하고 싶어요?</h2><ul class="sw-qs">'
      + (me && me.p >= 100 ? '' : opt('work', '일하고 싶어요', '일이 될 자리를 가진 사람과 자리를 바꿔요'))
      + (canLink ? opt('link', '두 부 이어서 일하고 싶어요', '내 자리 앞뒤 부에서 이어지는 자리를 찾아요(연결·투)') : '')
      + opt('rest', '쉬고 싶어요', '일이 안 될 스페어 자리와 바꿔요')
      + opt('grp', '여러 명 순번을 같이 짜고 싶어요', '쉬고 싶은 사람, 일하고 싶은 사람을 모아 한 번에 맞춰요')
      + '</ul><p class="sw-note">고른 뒤 이름을 누르면 전화나 문자를 할 수 있어요. ' + swTell(d) + '</p>';
  }
  // 지금 어느 날을 짜는지 — 날짜 띠가 위로 밀려 올라가면 안 보여서, 안쪽 화면과 결과에도 적는다(12/24 사용자: 내일 단부제인 줄 알고 26일을 짰다)
  function swWhen(d, S) { return d.label + ' · ' + (swDanbu(d, S) ? '단부제' : S.parts.length ? S.parts.map(function (p) { return p.key; }).join('·') + '부' : '1·2부'); }
  function swBackQ(d, S, t, sub) { return '<div class="sw-ah">' + (SWQ === 'grp' ? '<span class="sw-dd">' + e(swWhen(d, S)) + '</span>' : '') + '<button type="button" class="sw-lnk" data-swq="">다시 고르기</button><h2>' + t + '</h2>' + (sub ? '<p class="sw-note">' + sub + '</p>' : '') + '</div>'; }
  function slotShort(s) { return s.part === 'd' ? s.no + '번' : s.part + '부 ' + s.no; }
  // 추천 3명(크게, 순위·연락) + 나머지는 '더 보기'로 접는다
  function swRec(list, fmt, emptyTxt, moreTxt) {
    if (!list.length) return '<p class="fc-empty">' + emptyTxt + '</p>';
    var rc = function (x, i) { var f = fmt(x), ct = nmAttr(f.s.name);
      return '<li class="sw-rc"' + ct + '><span class="rk">' + (i + 1) + '</span><span class="nm"><b>' + e(f.s.name) + '</b><small>' + e(f.st || slotTxt(f.s)) + '</small>' + (f.sub ? '<small class="s">' + f.sub + '</small>' : '') + '</span>'
        + '<span class="v">' + f.big + '</span>' + (ct ? '<span class="sw-ct">연락</span>' : '') + '</li>'; };
    var rw = function (x) { var f = fmt(x);
      return '<li class="sw-r"' + nmAttr(f.s.name) + '><span class="no">' + slotShort(f.s) + '</span><span class="nm"><b>' + e(f.s.name) + '</b>' + (f.sub ? '<small>' + f.sub + '</small>' : '') + '</span>' + f.small + '</li>'; };
    var top = list.slice(0, 3), rest = list.slice(3);
    return '<p class="sw-rh">추천</p><ol class="sw-rcs">' + top.map(rc).join('') + '</ol>'
      + (rest.length ? '<button type="button" class="sw-more" data-swmore="1" aria-expanded="' + SWMORE + '">' + (SWMORE ? '접기' : moreTxt.replace('N', rest.length)) + '</button>'
        + (SWMORE ? '<ol class="sw-list">' + rest.map(rw).join('') + '</ol>' : '') : '');
  }
  var near = function (me) { return function (s) { return me && s.part === me.part ? Math.abs(s.no - me.no) : 99; }; };
  function swWork(d, S, me) {
    var A = swAll(S), dn = near(me), W = swWish(d), wh = function (s) { return W[s.name] === 'rest' && !s.tag ? 1 : /찾|조출|프조|포조|당조/.test(s.tag) || W[s.name] === 'work' ? -1 : 0; };   // 일하려고 신청한 사람은 맨 뒤
    var T = A.filter(function (s) { return s.name !== J.me && canSwap(me, s) && (s.p >= 50 || (S.est && s.work)) && (!me || s.p > me.p); })
      .sort(function (x, y) { return wh(y) - wh(x) || y.p - x.p || dn(x) - dn(y) || x.no - y.no; });
    var from = me ? me.p : null;
    return swBackQ(d, S, '이 사람과 바꾸면 일이 돼요', (S.est ? '숫자는 그 자리가 일이 될 가능성이에요. ' : '모두 본배치에서 근무로 정해진 자리예요. 시각은 그 자리의 티오프예요. ') + '휴무를 신청했는데 일하게 된 분이 있으면 먼저 보여요. 그다음은 내 자리와 가까운 순서예요.')
      + swRec(T, function (s) { var sure = !S.est && s.p >= 100 && s.tee;   // 본배치로 정해진 근무 — 다 100%라 막대 대신 티오프 시각(12/24 사용자)
        return { s: s, st: sure ? (s.part === 'd' ? '단부제' : s.part + '부') + ' ' + s.no + '번' : '',
          big: sure ? '<small>' + e(s.course) + '</small> ' + e(s.tee) : (from != null ? '<small>' + from + '% →</small> ' : '') + s.p + '%',
          small: sure ? '<b class="sw-tt"><small>' + e(s.course) + '</small> ' + e(s.tee) + '</b>' : pBar(s.p, '일이 될 가능성'),
          sub: wh(s) > 0 ? '휴무를 신청했던 분이에요' : wh(s) < 0 ? '일하려고 신청한 분이에요' : '' }; },
        '내 자리보다 일이 될 자리가 없어요.', '다른 후보 N명 더 보기') + swNear(S, me, T);
  }
  function swNear(S, me, T) {
    if (me && (me.work || me.sp === 1)) return '';
    var L = swAll(S).filter(function (s) { return spNear(s) && s.name !== J.me && T.indexOf(s) < 0 && canSwap(me, s) && (!me || !me.sp || s.sp < me.sp); });
    if (!L.length) return '';
    return '<p class="sw-rh">스페어 앞번호라도 괜찮다면</p><p class="sw-note">아직 일이 정해진 자리는 아니에요. 팀이 더 들어오면 앞번호부터 일이 돼요. 숫자는 일이 될 가능성이에요.</p><ol class="sw-list">'
      + L.map(function (s) { return '<li class="sw-r"' + nmAttr(s.name) + '><span class="no">' + slotShort(s) + '</span><span class="nm"><b>' + e(s.name) + '</b><small>스페어 ' + s.sp + '번</small></span>' + pBar(s.p, '일이 될 가능성') + '</li>'; }).join('') + '</ol>';
  }
  function swRest(d, S, me) {
    var A = swAll(S), dn = near(me), W = swWish(d), wh = function (s) { return W[s.name] === 'work' ? 1 : 0; };
    var R = A.filter(function (s) { return s.name !== J.me && canSwap(me, s) && (!s.work || (S.est && s.p < 50)) && (!me || s.p < me.p); })
      .sort(function (x, y) { return wh(y) - wh(x) || x.p - y.p || dn(x) - dn(y); });
    return (me && !me.work && me.p < 20 ? '<p class="sw-sum">지금 자리로도 쉴 가능성이 <b>' + (100 - me.p) + '%</b>예요.</p>' : '')
      + swBackQ(d, S, '이 사람과 바꾸면 쉴 수 있어요', '숫자는 그 자리가 끝내 일이 안 될 가능성이에요.')
      + swRec(R, function (s) { return { s: s, big: '<small>쉴 가능성</small> ' + (100 - s.p) + '%', small: pBar(100 - s.p, '쉴 가능성'), sub: wh(s) ? '조출이나 찾근을 신청했던 분이에요' : '' }; },
        me ? '지금 내 자리(쉴 가능성 ' + (100 - me.p) + '%)보다 더 쉴 수 있는 자리가 없어요. 이 줄에서는 내 자리가 가장 쉬기 좋은 자리예요.' : '쉴 수 있는 스페어 자리가 없어요.', '다른 스페어 N명 더 보기');
  }
  function swLink(d, S, me) {
    var A = swAll(S), D = swDur(d), H = swGet('help', d.iso, []), mt = mOf(me.tee);
    var C = A.filter(function (s) { return s.work && s.name !== J.me && canSwap(me, s) && s.tee && s.part !== me.part; })
      .map(function (s) { var first = mOf(s.tee) < mt; return { s: s, v: first ? connect(s, me, D, H.length, sw27(d)) : connect(me, s, D, H.length, sw27(d)), first: first }; })
      .sort(function (x, y) { var o = { ok: 0, help: 1, tight: 2, risk: 3, u: 4, x: 5 }; return o[x.v.k] - o[y.v.k] || mOf(x.s.tee) - mOf(y.s.tee); });
    var good = C.filter(function (c) { return c.v.k !== 'x' && c.v.k !== 'u'; }), bad = C.filter(function (c) { return c.v.k === 'x' || c.v.k === 'u'; });
    var set = '<button type="button" class="sw-set" data-swset="1" aria-expanded="' + SWSET + '"><span><b>' + swBasis(d) + '</b>으로 봄'
      + (H.length ? ' · 백대기 도움 ' + H.length + '명' : '') + '</span><em>' + (SWSET ? '접기' : '바꾸기') + '</em></button>'
      + (D[0] < 240 && !SWSET ? '<p class="sw-warn" role="alert">4시간보다 짧게 잡았어요. 조금만 밀려도 백대기를 놓칠 수 있어요.</p>' : '')
      + (SWSET ? swDurCard(d) + swHelpCard(d, S) : '');
    var fmt = function (c) { return { s: c.s, big: '<span class="sw-k ' + c.v.k + '">' + e(c.v.t) + '</span>', small: '<span class="sw-k ' + c.v.k + '">' + e(c.v.t) + '</span>', sub: (c.first ? '이 자리가 먼저 · ' : '') + e(c.v.s || '') }; };
    return swBackQ(d, S, '이 사람 자리를 받으면 이어서 일해요', D.rec ? '실제 대바에서 이어졌던 간격만큼 벌어진 자리예요.' : '내 ' + e(me.tee) + ' 티오프에서 ' + durTxt(D[0]) + '~' + durTxt(D[1]) + ' 일하면 ' + tOf(mt + D[0]) + '~' + tOf(mt + D[1]) + '쯤 끝나요(내가 넣은 근무 시간으로 셈).')
      + set + swRec(good.concat(bad), fmt, '다른 부 근무 자리가 없어요.', '안 되는 자리까지 N명 더 보기');
  }
  function swMine(d, S) {
    var me = swMeOf(S);
    if (SWQ === 'link' && !(me && me.work && me.tee && !swDanbu(d, S))) SWQ = '';
    if (SWQ === 'work') return swHead(d, S, me) + swWork(d, S, me);
    if (SWQ === 'rest') return swHead(d, S, me) + swRest(d, S, me);
    if (SWQ === 'link') return swHead(d, S, me) + swLink(d, S, me);
    return swHead(d, S, me) + swAsk(d, S, me);
  }
  // ── 순번 짜기 ──
  var DEM = [['rest', '쉬기'], ['two', '투'], ['work', '근무'], ['near', '앞 스페어도'], ['any', '상관없음']];
  function grpGet(iso) { return swGet('grp', iso, {}); }
  function grpSet(iso, v) { swSet('grp', iso, v); GRES = null; }
  function grpSolve(d, S, G) {
    var A = swAll(S), D = swDur(d), H = swGet('help', d.iso, []);
    var who = Object.keys(G).filter(function (n) { return A.some(function (s) { return s.name === n; }); });
    var own = {}; A.forEach(function (s) { if (G[s.name] && !own[s.name]) own[s.name] = s; });
    var pool = who.map(function (n) { return own[n]; });
    var used = {}, give = {}, res = {}, edges = [];
    var key = function (s) { return s.part + ':' + s.no; };
    var free = function (n) { return pool.filter(function (s) { return !used[key(s)] && (!n || s === own[n] || canSwap(own[n], s)); }); };
    var take = function (n, s) { used[key(s)] = 1; (res[n] || (res[n] = [])).push(s); };
    // 남의 자리를 가져오면 그 사람이 밀려난다 — 쉬려는 사람·이미 자리 잡은 사람 자리부터 쓴다(괜히 줄줄이 옮기지 않게)
    var ownerOf = {}; who.forEach(function (n) { ownerOf[key(own[n])] = n; });
    var bump = function (n, s) { var o = ownerOf[key(s)]; return !o || o === n || res[o] || G[o] === 'rest' ? 0 : 1; };
    var restQ = who.filter(function (n) { return G[n] === 'rest'; }).sort(function (a, b) { return own[a].p - own[b].p; }).reverse();
    var anyQ = who.filter(function (n) { return G[n] === 'any'; });
    var miss = {};
    // ① 투 — 이어지는 두 자리(앞 자리 끝 ≤ 뒷자리 백대기, 도움 있으면 티오프 10분 전). 한 자리는 쉬는 사람이 통째로 넘긴다
    who.filter(function (n) { return G[n] === 'two'; }).forEach(function (n) {
      var F = free(n).filter(function (s) { return s.work && s.tee && s.p >= 50; }), best = null;
      F.forEach(function (a) { F.forEach(function (b) { if (a === b) return; var v = connect(a, b, D, H.length, sw27(d));
        if (v.k !== 'ok' && v.k !== 'help' && v.k !== 'tight' && v.k !== 'risk') return;
        var sc = (v.k === 'ok' ? 30 : v.k === 'help' ? 15 : v.k === 'tight' ? 5 : 1) + (a === own[n] || b === own[n] ? 20 : 0) + (a.p + b.p) / 20 - (bump(n, a) + bump(n, b)) * 12;
        if (!best || sc > best.sc) best = { a: a, b: b, v: v, sc: sc }; }); });
      var gv = function (x) { return !give[x] && !res[x] && canSwap(own[x], own[n]); };
      var giver = restQ.filter(gv)[0] || anyQ.filter(gv)[0];
      if (!best) { miss[n] = '이어지는 두 근무 자리가 없어요(근무 시간 설정 확인)'; return; }
      if (!giver) { miss[n] = '자리를 통째로 넘겨 줄 쉬는 사람이 없어요'; return; }
      take(n, best.a); take(n, best.b); give[giver] = n; res[giver] = [];
      var hp = best.v.k === 'help' ? H[0] : '';
      res[n].v = best.v; res[n].help = hp;
      edges.push({ a: giver, b: n, k: 'two' });
      if (hp) edges.push({ a: hp, b: n, k: 'help' });
    });
    var wk = function (s) { return !!s && (s.p >= 50 || (S.est && s.work)); };   // 본배치 전에는 예상 팀 수 안쪽이면 일하는 자리로 친다(혼자 찾기와 같은 자)
    // ② 근무 — 일이 유력한 자리부터(제 자리가 충분하면 그대로)
    who.filter(function (n) { return G[n] === 'work' && !res[n]; }).forEach(function (n) {
      var F = free(n).filter(wk).sort(function (x, y) { return (y.p >= 50) - (x.p >= 50) || bump(n, x) - bump(n, y) || y.p - x.p; }), mine = own[n];
      var s = !used[key(mine)] && wk(mine) ? mine : F[0];
      if (s) take(n, s);   // 일이 될 자리가 없으면 뒤에서 — 앞 스페어는 그걸 받겠다는 사람이 먼저다
    });
    // ②-2 스페어 1~5번이라도 받는 사람 — 일이 될 자리가 남으면 그 자리, 없으면 앞 스페어
    who.filter(function (n) { return G[n] === 'near' && !res[n]; }).sort(function (a, b) { return own[b].p - own[a].p; }).forEach(function (n) {
      var F = free(n).filter(function (s) { return wk(s) || spNear(s); }).sort(function (x, y) { return wk(y) - wk(x) || bump(n, x) - bump(n, y) || y.p - x.p || x.no - y.no; }), mine = own[n];
      var s = !used[key(mine)] && wk(mine) ? mine : F[0];
      if (s) take(n, s);
    });
    // ②-3 일이 될 자리를 못 받은 사람 — 남은 자리 중 가장 앞 스페어(제 자리보다 앞일 때만)
    who.filter(function (n) { return G[n] === 'work' && !res[n]; }).forEach(function (n) {
      var F = free(n).filter(function (s) { return spNear(s) && s.p > own[n].p; }).sort(function (x, y) { return bump(n, x) - bump(n, y) || y.p - x.p; });
      if (F[0]) take(n, F[0]);
    });
    // ③ 쉬기(통째로 넘기지 않은 사람) — 일이 안 될 자리부터
    who.filter(function (n) { return G[n] === 'rest' && !res[n]; }).forEach(function (n) {
      var F = free(n).sort(function (x, y) { return (x.p < 50 ? 0 : 1) - (y.p < 50 ? 0 : 1) || bump(n, x) - bump(n, y) || x.p - y.p; }), mine = own[n];
      var s = !used[key(mine)] && mine.p < 50 && mine.p <= (F[0] ? F[0].p + 15 : 100) ? mine : F[0];
      if (s) take(n, s); else miss[n] = '남은 자리가 없어요';
    });
    // ④ 상관없음 — 제 자리, 없으면 남은 자리
    who.filter(function (n) { return !res[n] && !used[key(own[n])]; }).forEach(function (n) { take(n, own[n]); });   // 제자리 먼저
    who.filter(function (n) { return !res[n]; }).forEach(function (n) {
      var mine = own[n], s = !used[key(mine)] ? mine : free(n)[0];
      if (s) take(n, s); else miss[n] = '남은 자리가 없어요';
    });
    // 자리 바꿈 선 — 새 자리의 원래 주인과 잇는다
    who.forEach(function (n) { (res[n] || []).forEach(function (s) { var o = ownerOf[key(s)];
      if (o && o !== n && !edges.some(function (x) { return (x.a === o && x.b === n) || (x.a === n && x.b === o); })) edges.push({ a: o, b: n, k: 'swap' }); }); });
    var ok = 0; who.forEach(function (n) { var R = res[n] || [], g = G[n];
      var good = g === 'two' ? R.length === 2 : g === 'rest' ? (!R.length || R[0].p < 50) : g === 'work' ? wk(R[0]) : g === 'near' ? (R[0] && (wk(R[0]) || spNear(R[0]))) : true;
      if (good && !miss[n]) ok++; else if (swLock(own[n]) === 'off') miss[n] = own[n].no2 === '시각 지남' ? '출근 시각이 지나 바꿀 수 없어요' : '바꿀 수 없는 자리예요';
      else if (swLock(own[n])) miss[n] = swLock(own[n]) + '은 ' + swLock(own[n]) + '끼리만 바꿀 수 있어요';
      else if (!miss[n]) miss[n] = g === 'rest' ? '일이 안 될 자리가 모자라요' : g === 'near' ? '일이 될 자리도, 스페어 1~5번도 모자라요' : g === 'work' && spNear(R[0]) && R[0] !== own[n] ? '일이 될 자리는 모자라요. 대신 스페어 ' + R[0].sp + '번으로 앞당겨져요' : '일이 될 자리가 모자라요'; });
    return { who: who, own: own, res: res, give: give, miss: miss, edges: edges, ok: ok };
  }
  // 그물망 — 사람은 점, 자리 바꿈·일 넘김·백대기 도움은 선(옵시디언 그래프처럼). 힘 모의로 한 번 자리 잡는다
  function grpGraph(R, G) {
    var N = R.who.slice(); R.edges.forEach(function (x) { if (N.indexOf(x.a) < 0) N.push(x.a); if (N.indexOf(x.b) < 0) N.push(x.b); });
    var W = 340, Hh = 260, P = N.map(function (n, i) { var a = i / N.length * Math.PI * 2; return { n: n, x: W / 2 + Math.cos(a) * 100, y: Hh / 2 + Math.sin(a) * 90, vx: 0, vy: 0 }; });
    var at = {}; P.forEach(function (p) { at[p.n] = p; });
    for (var it = 0; it < 220; it++) {
      P.forEach(function (p) { P.forEach(function (q) { if (p === q) return; var dx = p.x - q.x, dy = p.y - q.y, dd = Math.max(80, dx * dx + dy * dy), f = 1400 / dd; p.vx += dx * f / 40; p.vy += dy * f / 40; }); });
      R.edges.forEach(function (x) { var a = at[x.a], b = at[x.b], dx = b.x - a.x, dy = b.y - a.y, dl = Math.sqrt(dx * dx + dy * dy) || 1, f = (dl - 70) * 0.04;
        a.vx += dx / dl * f; a.vy += dy / dl * f; b.vx -= dx / dl * f; b.vy -= dy / dl * f; });
      P.forEach(function (p) { p.vx += (W / 2 - p.x) * 0.006; p.vy += (Hh / 2 - p.y) * 0.006; p.x += p.vx; p.y += p.vy; p.vx *= 0.5; p.vy *= 0.5;
        p.x = Math.max(34, Math.min(W - 34, p.x)); p.y = Math.max(18, Math.min(Hh - 22, p.y)); });
    }
    var ln = R.edges.map(function (x) { var a = at[x.a], b = at[x.b]; return '<line class="' + x.k + '" x1="' + a.x.toFixed(1) + '" y1="' + a.y.toFixed(1) + '" x2="' + b.x.toFixed(1) + '" y2="' + b.y.toFixed(1) + '"/>'; }).join('');
    var dt = P.map(function (p) { var g = G[p.n] || 'help', lone = !R.edges.some(function (x) { return x.a === p.n || x.b === p.n; });
      return '<g class="nd ' + g + (lone ? ' lone' : '') + (p.n === J.me ? ' me' : '') + '"><circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="' + (p.n === J.me ? 7 : 5.5) + '"/><text x="' + p.x.toFixed(1) + '" y="' + (p.y + 17).toFixed(1) + '">' + e(p.n) + '</text></g>'; }).join('');
    return '<figure class="sw-net"><svg viewBox="0 0 ' + W + ' ' + Hh + '" role="img" aria-label="순번 짜기 그물망, ' + N.length + '명 ' + R.edges.length + '줄">' + ln + dt + '</svg>'
      + '<figcaption><span class="k swap"><i></i>자리 바꿈</span><span class="k two"><i></i>자리 넘김(투)</span><span class="k help"><i></i>백대기 도움</span></figcaption></figure>';
  }
  // ★더 쉽게(12/21 사용자) — 한 화면: ① 원하는 것을 먼저 누르고 ② 그 사람 이름을 누르면 ③ 결과가 바로 아래에 나온다(단계 넘김·짜기 단추 없음)
  var SWW = 'rest';
  var DEMQ = { rest: '쉬고 싶은 사람', work: '일하고 싶은 사람', near: '스페어 1~5번이라도 받는 사람', two: '두 부 다 하고 싶은 사람', any: '아무 자리나 괜찮은 사람' };
  var DEMS = { rest: '쉬기', work: '근무', near: '앞 스페어도', two: '투', any: '상관없음' };
  function swGroup(d, S) {
    var dan = swDanbu(d, S), A = swAll(S), G = grpGet(d.iso);
    if (dan && SWW === 'two') SWW = 'rest';
    var who = Object.keys(G).filter(function (n) { return A.some(function (s) { return s.name === n; }) && !(dan && G[n] === 'two'); });
    var cnt = { rest: 0, work: 0, near: 0, two: 0, any: 0 }; who.forEach(function (n) { cnt[G[n]] = (cnt[G[n]] || 0) + 1; });
    var wants = '<div class="sw-ws" role="radiogroup" aria-label="원하는 것">' + DEM.map(function (x) { if (dan && x[0] === 'two') return '';
      return '<button type="button" role="radio" aria-checked="' + (SWW === x[0]) + '" data-gw="' + x[0] + '" class="' + x[0] + (SWW === x[0] ? ' on' : '') + '"><b>' + DEMQ[x[0]] + '</b><small>' + (cnt[x[0]] ? cnt[x[0]] + '명' : '아직 없음') + '</small></button>'; }).join('') + '</div>';
    var names = S.parts.map(function (pt) { return '<div class="sw-pg"><b>' + e(pt.label) + '</b><ul>' + pt.slots.map(function (s) {
      var w = dan && G[s.name] === 'two' ? '' : G[s.name] || '';
      var lk = swLock(s);
      return '<li><button type="button" data-gp="' + e(s.name) + '" class="' + (w ? 'on ' + w : '') + (s.work ? '' : ' sp') + '" aria-pressed="' + !!w + '"' + (lk === 'off' ? ' disabled' : '') + '><i>' + s.no + '</i>' + e(s.name) + (lk && (lk !== 'off' || s.no2 || s.tag) ? '<u>' + (lk === 'off' ? e(s.no2 || s.tag) : lk) + '</u>' : '') + (w ? '<em>' + DEMS[w] + '</em>' : '') + '</button></li>'; }).join('') + '</ul></div>'; }).join('');
    var pick = '<section class="sw-card"><div class="sw-ch"><b><i class="sw-n">1</i>원하는 것을 먼저 누르세요</b></div>' + wants
      + '<div class="sw-ch"><b><i class="sw-n">2</i>이름을 누르세요</b><span>' + (who.length ? '<button type="button" class="sw-lnk" data-gclr="1">모두 지우기</button>' : '') + '</span></div>'
      + '<p class="sw-note">지금 누르는 이름은 <b class="sw-now ' + SWW + '">' + DEMQ[SWW] + '</b>으로 들어가요. 다시 누르면 빠져요. 점선은 스페어 자리예요. 조출은 조출끼리, 찾근은 찾근끼리, 후출은 후출끼리만 바꿔요.</p>'
      + (A.length > 40 ? '<label class="sw-find"><span>이름 찾기</span><input type="search" data-gfind autocomplete="off" placeholder="이름 한두 글자"></label>' : '') + names + '</section>';
    var res;
    if (who.length < 2) {
      res = '<section class="sw-card"><div class="sw-ch"><b><i class="sw-n">3</i>결과</b></div><p class="sw-note">두 명 이상 고르면 누가 어느 자리로 가면 되는지 여기에 바로 나와요. 예: 쉬고 싶은 사람 한 명, 일하고 싶은 사람 한 명.</p></section>';
    } else {
      var R = grpSolve(d, S, G), lines = [], ch = [], bad = [], same = [];
      R.who.forEach(function (n) { var to = R.res[n] || [], g = G[n], from = R.own[n], txt;
        if (R.give[n]) txt = e(R.give[n]) + '에게 자리를 넘기고 쉼';
        else if (!to.length) txt = '자리 없음';
        else txt = to.map(function (s) { return e(slotTxt(s)); }).join(' + ');
        var moved = !!R.give[n] || to.length !== 1 || to[0] !== from;
        if (R.miss[n]) {   // 원하는 대로는 못 돼도 자리는 옮겨질 수 있다 — 숨기면 짠 순번이 안 맞는다(12/24)
          var mv = moved && to.length; if (mv) lines.push(n + ' ' + slotTxt(from) + ' → ' + to.map(slotTxt).join(' + '));
          bad.push('<li class="sw-r"' + nmAttr(n) + '><span class="nm"><b>' + e(n) + '</b><small>' + e(slotTxt(from)) + (mv ? ' → ' + txt : '') + ' · ' + DEMS[g] + ' 원함</small><small class="s">' + e(R.miss[n]) + '</small></span><span class="sw-k x">못 맞춤</span></li>'); return; }
        if (!moved) { same.push(n); return; }
        lines.push(n + ' ' + slotTxt(from) + ' → ' + (R.give[n] ? R.give[n] + '에게 넘김' : to.map(slotTxt).join(' + ')));
        var sub = g === 'rest' && to[0] ? '쉴 가능성 ' + (100 - to[0].p) + '%' : g === 'rest' ? '확실히 쉼' : g === 'two' && to.v ? e(to.v.t) + (to.help ? ' · 백대기 ' + e(to.help) : '') + ' · ' + e(to.v.end || '') : (g === 'work' || g === 'near') && to[0] ? '일이 될 가능성 ' + to[0].p + '%' : '';
        ch.push('<li class="sw-r' + (n === J.me ? ' me' : '') + '"' + nmAttr(n) + '><span class="nm"><b>' + e(n) + '</b><small>' + e(slotTxt(from)) + ' → ' + txt + '</small>' + (sub ? '<small class="s">' + sub + '</small>' : '') + '</span><span class="sw-k ok">' + DEMS[g] + '</span></li>'); });
      var D = swDur(d), H = swGet('help', d.iso, []);
      var set = !dan && cnt.two ? '<button type="button" class="sw-set" data-swset="1" aria-expanded="' + SWSET + '"><span>두 부 잇는 기준 <b>' + swBasis(d) + '</b>' + (H.length ? ' · 백대기 도움 ' + H.length + '명' : '') + '</span><em>' + (SWSET ? '접기' : '바꾸기') + '</em></button>'
        + (SWSET ? swDurCard(d) + swHelpCard(d, S) : '') : '';
      res = '<button type="button" class="sw-jump" data-gjump="1">' + R.who.length + '명 골랐어요 · 결과 보기</button>'
        + '<section class="sw-card" id="swRes"><div class="sw-ch"><b><i class="sw-n">3</i>결과</b><span>' + R.who.length + '명 중 ' + R.ok + '명 원하는 대로</span></div><p class="sw-dd">' + e(swWhen(d, S)) + '</p>'
        + (ch.length ? '<p class="sw-rh">이렇게 바꾸면 돼요</p><ol class="sw-list">' + ch.join('') + '</ol>' : '<p class="sw-note">자리를 바꿀 사람이 없어요. 쉬고 싶은 사람과 일하고 싶은 사람이 같이 있어야 맞바꿀 수 있어요.</p>')
        + (bad.length ? '<p class="sw-rh">못 맞춘 사람</p><ol class="sw-list">' + bad.join('') + '</ol>' : '')
        + (same.length ? '<p class="sw-note">제자리 그대로 ' + same.length + '명: ' + same.map(e).join(', ') + '</p>' : '')
        + (R.edges.length ? grpGraph(R, G) : '')
        + (lines.length ? '<button type="button" class="sw-copy" data-gcopy="' + e([swWhen(d, S)].concat(lines).join('\n')) + '">바뀐 ' + lines.length + '줄 글로 복사</button>' : '')
        + '<p class="sw-note">이름을 누르면 연락할 수 있어요. 이 폰에서 짠 어림이에요. ' + swTell(d) + '</p></section>' + set;
    }
    return swBackQ(d, S, '여러 명 순번 같이 짜기', '') + pick + res;
  }
  // ══ 성수기(1·2·3부) — 한 사람이 두 부, 세 부(54)에 같이 선다(12/24 사용자 샘플). 겨울 한 줄 날은 위 코드 그대로 ══
  var DEMX = [['rest', '쉬기'], ['two', '두 부'], ['p1', '1부만'], ['p2', '2부만'], ['p3', '3부만'], ['three', '54'], ['one', '아무 한 부'], ['near', '앞 스페어도'], ['any', '상관없음']];
  function demOf(S) { return DEMX.filter(function (x) { return x[0] === 'three' ? S.parts.length > 2 : /^p/.test(x[0]) ? S.parts.some(function (p) { return p.key === x[0].slice(1); }) : true; }); }
  function demC(w) { return /^p/.test(w) ? 'one' : w; }
  var DEMXQ = { rest: '쉬고 싶은 사람', p1: '1부만 하고 싶은 사람', p2: '2부만 하고 싶은 사람', p3: '3부만 하고 싶은 사람', one: '어느 부든 한 부만 하고 싶은 사람', two: '두 부 하고 싶은 사람', three: '세 부(54) 다 하고 싶은 사람', near: '스페어 1~5번이라도 받는 사람', any: '아무 자리나 괜찮은 사람' };
  var VR = { ok: 0, keep: 0, help: 1, tight: 2, risk: 3, u: 4, x: 5 };
  function xOf(S, n) { return swAll(S).filter(function (s) { return s.name === n; }); }
  function xWork(L) { return L.filter(function (s) { return s.work; }); }
  function xTxt(L) { return L.map(slotTxt).join(' + '); }
  function xSort(L) { return L.slice().sort(function (a, b) { return (mOf(a.tee) || 9999) - (mOf(b.tee) || 9999) || a.part - b.part; }); }
  // 받은 자리까지 이어지나 — 원래 배치표에서 한 사람이 하던 두 자리는 경기과가 짠 것이라 되는 걸로 본다
  function xChain(d, L) {
    var A = xSort(L), D = swDur(d), H = swGet('help', d.iso, []), worst = { k: 'ok', t: A.length > 1 ? '연결 됨' : '', s: '' };
    for (var i = 1; i < A.length; i++) { if (A[i - 1].name === A[i].name) continue;
      var v = connect(A[i - 1], A[i], D, H.length, sw27(d)); if (VR[v.k] > VR[worst.k] || !worst.s) worst = v; }
    return worst;
  }
  // ★3부반은 1·2부 자리를 못 받는다(12/25 사용자) — 경기과가 하우스 순번 지원을 세운 날만 된다.
  //  그날 1·2부 줄에 이름이 있으면 하우스거나 지원 나온 사람이다. 3부 줄에만 있으면 3부반으로 본다.
  function xBu3(S, n) { var o = xOf(S, n); return o.length > 0 && o.every(function (s) { return s.part === '3'; }); }
  function xTake(S, n, s) {   // 이 사람이 이 자리를 받을 수 있나 — 조출·찾근·후출은 같은 배지끼리만
    if (s.part !== '3' && xBu3(S, n)) return false;
    var L = swLock(s); if (L === 'off') return false; if (!L) return true;
    return xOf(S, n).some(function (o) { return swLock(o) === L; });
  }
  // ══ 처음 쓰는 사람 도우미(12/25 사용자 '뭘 해야 하는지, 어떻게 셈하는지 늘 보조') — 아래 띠·바꾼 뒤 모습·대바 메모·셈하는 법 ══
  var MST = [['want', '물어볼 사람'], ['wait', '답 기다림'], ['yes', '된대요'], ['no', '안 된대요']], MSTN = { want: '물어볼 사람', wait: '답 기다림', yes: '된대요', no: '안 된대요' };
  function xKey(s) { return s.part + ':' + s.no; }
  function xSlot(S, k) { return swAll(S).filter(function (s) { return xKey(s) === k; })[0]; }
  function xSeat(S) { return xOf(S, J.me).map(xKey).join(','); }
  function memGet(d, S) {   // 배치가 바뀌면(내 자리나 그 사람 자리) 옛 메모는 안 맞으니 뺀다
    var seat = xSeat(S), own = function (ks, n) { return ks.every(function (k) { var s = xSlot(S, k); return s && s.name === n; }); };
    return swGet('memo', d.iso, []).filter(function (m) { return m.seat === seat && own(m.take, m.n) && own(m.give, J.me); });
  }
  function memId(p) { return p.n + '|' + p.take.join(',') + '|' + p.give.join(','); }
  function memSet(d, S, p, st) {
    var id = memId(p), seat = xSeat(S), L = swGet('memo', d.iso, []).filter(function (m) { return !(m.seat === seat && memId(m) === id); });
    if (st) L.push({ n: p.n, take: p.take, give: p.give, seat: seat, st: st, at: Date.now() });
    swSet('memo', d.iso, L);
  }
  function memOf(M, p) { var id = memId(p); return M.filter(function (m) { return memId(m) === id; })[0]; }
  // 바꾼 뒤 — take 는 내가 받는 자리, give 는 내가 넘기는 자리
  function xAfter(S, p) {
    var pick = function (k) { return xSlot(S, k); }, T = p.take.map(pick), V = p.give.map(pick);
    var mv = function (n, out, inn) { return xOf(S, n).filter(function (s) { return out.indexOf(s) < 0; }).concat(inn); };
    return { me0: xOf(S, J.me), me1: mv(J.me, V, T), it0: xOf(S, p.n), it1: mv(p.n, T, V), T: T, V: V };
  }
  // 이어지는 두 자리마다 끝나는 시각 → 다음 출근 보고
  function xLinks(d, L) {
    var A = xSort(xWork(L)), D = swDur(d), H = swGet('help', d.iso, []).length, out = [];
    for (var i = 1; i < A.length; i++) { var a = A[i - 1], b = A[i], end = mOf(a.tee) + D[1], rep = mOf(b.tee) - BACK_MIN;
      out.push({ a: a, b: b, end: end, rep: rep, gap: D.rec ? mOf(b.tee) - mOf(a.tee) : rep - end, rec: !!D.rec, set: a.name === b.name, v: connect(a, b, D, H, sw27(d)) }); }
    return out;
  }
  function xRep(d) { return sw27(d) ? '출근 보고' : '백대기'; }
  function minTxt(m) { var h = Math.floor(m / 60), r = m % 60; return (h ? h + '시간' : '') + (h && r ? ' ' : '') + (r || !h ? r + '분' : ''); }
  function xGap(d, L) {
    var K = xLinks(d, L).filter(function (k) { return !k.set; }).sort(function (a, b) { return a.gap - b.gap; })[0];
    if (!K) return '';
    var c = K.v.k === 'ok' ? 'ok' : K.v.k === 'x' ? 'x' : K.v.k === 'risk' ? 'risk' : 'tight';
    if (K.rec) return '<span class="sw-k ' + c + '">간격 ' + minTxt(K.gap) + '</span>';
    return '<span class="sw-k ' + c + '">' + (K.gap >= 0 ? minTxt(K.gap) + ' 여유' : minTxt(-K.gap) + ' 모자람') + '</span>';
  }
  function xDay(L) {
    var w = xSort(xWork(L)), sp = L.filter(function (s) { return !s.work; });
    return (w.length ? w.map(function (s) { return '<li><b>' + s.part + '부</b>' + s.no + '번 ' + e(s.tee) + '</li>'; }).join('') : '<li class="z"><b>쉼</b></li>')
      + sp.map(function (s) { return '<li class="z"><b>' + s.part + '부</b>' + (s.sp ? '스페어 ' + s.sp + '번' : '스페어') + '</li>'; }).join('');
  }
  // 사람 줄 — 이름, 그 사람 자리, 여유 시간만. 누르면 바꾼 뒤 모습이 뜬다
  function xCard(d, S, M, c) {
    var A = xAfter(S, c), st = memOf(M, c), g = xGap(d, A.T.length && A.T[0].work ? A.me1 : A.it1);
    return '<li class="sw-pc" tabindex="0" role="button" data-plan="' + e(JSON.stringify({ n: c.n, take: c.take, give: c.give })) + '"><span class="nm"><b>' + e(c.n) + (st ? '<i class="sw-mst ' + st.st + '">' + MSTN[st.st] + '</i>' : '') + '</b><small>' + e(c.line) + '</small>'
      + (c.why ? '<small class="s">' + e(c.why) + '</small>' : '') + '</span>' + (g || (c.p != null ? '<span class="sw-k">가능성 ' + c.p + '%</span>' : '')) + CHEV + '</li>';
  }
  var XMORE = {};
  function xCards(d, S, L, id, none) {
    if (!L.length) return '<p class="fc-empty">' + none + '</p>';
    var M = memGet(d, S), op = !!XMORE[id];
    return '<ol class="sw-pcs">' + L.slice(0, op ? L.length : 3).map(function (c) { return xCard(d, S, M, c); }).join('') + '</ol>'
      + (L.length > 3 ? '<button type="button" class="sw-more" data-xmore="' + id + '" aria-expanded="' + op + '">' + (op ? '접기' : (L.length - 3) + '명 더 보기') + '</button>' : '');
  }
  // 늘 아래에 붙어 있는 띠 — 지금 할 일 한 줄, 대바 메모, 셈하는 법
  function xBar(d, S) {
    var M = memGet(d, S), by = function (st) { return M.filter(function (m) { return m.st === st; }); }, y = by('yes'), w = by('wait'), t, n;
    if (y.length) { n = 3; t = '<b>' + e(y[0].n) + '님이 된다고 했어요.</b> 메모를 열어 댓글 글을 복사하세요.'; }
    else if (SWQ) { n = 2; t = '<b>이름을 누르세요.</b> 바꾼 뒤 모습과 시간 셈이 나와요.'; }
    else if (w.length) { n = 3; t = '<b>' + e(w[0].n) + '님' + (w.length > 1 ? ' 등 ' + w.length + '명' : '') + ' 답을 기다리는 중.</b> 답이 오면 메모에 표시하세요.'; }
    else { n = 1; t = '<b>뭘 하고 싶은지 누르세요.</b> 바꿀 수 있는 사람을 찾아 드려요.'; }
    return '<div class="sw-bar"><p><i>' + n + '<small>/3</small></i><span>' + t + '</span></p><div><button type="button" data-xmemo="1">대바 메모' + (M.length ? ' <em>' + M.length + '</em>' : '') + '</button><button type="button" data-xhow="1">셈하는 법</button></div></div>';
  }
  function xSheet(html, lbl) {
    var o = $('swSh'), was = o && o.querySelector('.fc-cts'), y = was ? was.scrollTop : 0;
    if (!o) { o = document.createElement('div'); o.id = 'swSh'; o.className = 'fc-ct sw-sh'; o.setAttribute('data-theme', 'fc'); document.body.appendChild(o); document.addEventListener('keydown', xShKey); }
    o.innerHTML = '<div class="fc-ctbg" data-shx></div><div class="fc-cts" role="dialog" aria-modal="true" aria-label="' + e(lbl) + '" tabindex="-1">' + html + '<button type="button" class="x" data-shx>닫기</button></div>';
    o.classList.toggle('still', !!was);
    o.querySelectorAll('[data-shx]').forEach(function (b) { b.addEventListener('click', xShClose); });
    var c = o.querySelector('.fc-cts'); c.scrollTop = y; c.focus({ preventScroll: true });
    return o;
  }
  function xShClose() { var o = $('swSh'); if (o) o.remove(); document.removeEventListener('keydown', xShKey); }
  function xShKey(ev) { if (ev.key === 'Escape' && !$('fcCt')) xShClose(); }
  // 셈 한 묶음 — 티오프 + 근무 시간 = 끝, 다음 티오프 - 50분 = 보고
  function xSum(d, k) {
    if (k.rec) return '<div class="sw-sum"><p><span>' + k.a.part + '부 ' + e(k.a.tee) + ' → ' + k.b.part + '부 ' + e(k.b.tee) + '</span><b>' + minTxt(k.gap) + '</b><small>간격</small></p>'
      + '<p><span>' + k.b.part + '부 티오프 ' + e(k.b.tee) + ' - ' + BACK_MIN + '분</span><b>' + tOf(k.rep) + '</b><small>' + xRep(d) + '</small></p>'
      + '<p class="r ' + (k.set || k.v.k === 'ok' ? 'ok' : k.v.k === 'x' ? 'x' : 'tight') + '">' + (k.set ? '배치표에 원래 이어져 있는 자리예요' : k.v.rec) + '</p></div>';
    var c = k.set || k.gap >= 0 ? 'ok' : k.v.k === 'x' ? 'x' : 'tight';
    return '<div class="sw-sum"><p><span>' + k.a.part + '부 티오프 ' + e(k.a.tee) + ' + ' + durTxt(swDur(d)[1]) + '</span><b>' + tOf(k.end) + '</b><small>쯤 끝</small></p>'
      + '<p><span>' + k.b.part + '부 티오프 ' + e(k.b.tee) + ' - ' + BACK_MIN + '분</span><b>' + tOf(k.rep) + '</b><small>' + xRep(d) + '</small></p>'
      + '<p class="r ' + c + '">' + (k.set ? '배치표에 원래 이어져 있는 자리예요' : k.gap >= 0 ? minTxt(k.gap) + ' 여유가 있어요' : (k.v.k === 'x' ? '' : '늦게 끝나면 ') + minTxt(-k.gap) + ' 모자라요') + '</p></div>';
  }
  function xCopy(d, S, p) {
    var A = xAfter(S, p), t = function (L) { return L.map(function (s) { return s.part + '부 ' + s.no + '번'; }).join(', '); };
    return '대바 ' + d.label + '\n' + (A.V.length && A.T.length ? J.me + ' ' + t(A.V) + ' ↔ ' + p.n + ' ' + t(A.T) : A.T.length ? p.n + ' ' + t(A.T) + ' → ' + J.me : J.me + ' ' + t(A.V) + ' → ' + p.n);
  }
  function xTap(b, fn) { b.addEventListener('click', fn); b.addEventListener('keydown', function (ev) { if (b.tagName !== 'BUTTON' && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); fn(); } }); }
  function xPlan(d, S, p) {
    var A = xAfter(S, p), st = memOf(memGet(d, S), p), K = function (L) { return xLinks(d, L).filter(function (k) { return !k.set; }); };
    var mk = K(A.me1), ik = K(A.it1), lk = A.T.concat(A.V).map(swLock).filter(function (x) { return x && x !== 'off'; })[0];
    var two = function (t, a, b) { return '<div class="sw-ba"><h4>' + t + '</h4><div><ul>' + xDay(a) + '</ul>' + CHEV + '<ul class="n">' + xDay(b) + '</ul></div></div>'; };
    var sum = function (t, L) { return L.length ? '<h4 class="sw-shh">' + t + ' 시간이 이어지나</h4>' + L.map(function (k) { return xSum(d, k); }).join('') : ''; };
    var o = xSheet('<h3 class="sw-sht">' + e(p.n) + '님과 바꾸면</h3>' + two('나', A.me0, A.me1) + two(e(p.n) + '님', A.it0, A.it1) + sum('내', mk) + sum(e(p.n) + '님', ik)
      + (!mk.length && !ik.length ? '<p class="sw-note">새로 이어 뛰는 자리가 없어서 시간은 안 따져도 돼요.</p>' : '')
      + (lk ? '<p class="sw-note">' + lk + '끼리라 바꿀 수 있어요.</p>' : '')
      + '<h4 class="sw-shh">어디까지 됐나요</h4><div class="sw-msts" role="group" aria-label="어디까지 됐나요">' + MST.map(function (x) { return '<button type="button" data-mst="' + x[0] + '" aria-pressed="' + (!!st && st.st === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>'
      + '<p class="sw-note">누르면 대바 메모에 남아요. 이 폰에만 저장돼요.</p>'
      + (st && st.st === 'yes' ? '<button type="button" class="sw-done" data-xcp="' + e(xCopy(d, S, p)) + '">댓글 글 복사</button><p class="sw-note">' + swTell(d) + '</p>' : '<button type="button" class="sw-done" data-xct="1">' + e(p.n) + '님에게 연락</button>'), p.n + '님과 바꾸면');
    o.querySelectorAll('[data-mst]').forEach(function (b) { b.addEventListener('click', function () { var v = b.getAttribute('data-mst'); memSet(d, S, p, st && st.st === v ? '' : v); xPlan(d, S, p); render(true); }); });
    var c = o.querySelector('[data-xct]'); if (c) c.addEventListener('click', function () { if (!st) { memSet(d, S, p, 'want'); xPlan(d, S, p); render(true); } ctOpen(p.n); });
    var y = o.querySelector('[data-xcp]'); if (y) y.addEventListener('click', function () { if (navigator.clipboard) navigator.clipboard.writeText(y.getAttribute('data-xcp')).then(function () { y.textContent = '복사했어요'; }, function () { y.textContent = '복사 못 했어요'; }); });
  }
  function xMemo(d, S) {
    var ord = { yes: 0, wait: 1, want: 2, no: 3 }, M = memGet(d, S).sort(function (a, b) { return ord[a.st] - ord[b.st] || b.at - a.at; });
    var o = xSheet('<h3 class="sw-sht">대바 메모</h3><p class="sw-note">' + e(swWhen(d, S)) + '</p>' + (M.length ? '<ul class="sw-pcs">' + M.map(function (m, i) { var A = xAfter(S, m);
        return '<li class="sw-pc" role="button" tabindex="0" data-mi="' + i + '"><span class="nm"><b>' + e(m.n) + '</b><small>' + e(A.T.length && A.V.length ? '내 ' + xTxt(A.V) + ' ↔ ' + xTxt(A.T) : A.T.length ? xTxt(A.T) + ' 받기' : xTxt(A.V) + ' 넘기기') + '</small></span><i class="sw-mst ' + m.st + '">' + MSTN[m.st] + '</i>' + CHEV + '</li>'; }).join('') + '</ul>'
      : '<p class="fc-empty">아직 없어요. 사람 이름을 누르고 "답 기다림" 같은 표시를 누르면 여기에 모여요.</p>'), '대바 메모');
    o.querySelectorAll('[data-mi]').forEach(function (b) { xTap(b, function () { xPlan(d, S, M[+b.getAttribute('data-mi')]); }); });
  }
  function xHow(d, S) {
    var A = swAll(S), best = function (a) { return a && A.filter(function (s) { return s.work && s.part > a.part && s.name !== a.name; }).map(function (s) { return xLinks(d, [a, s])[0]; }).filter(function (k) { return k && k.v.k !== 'x'; }).sort(function (x, y) { return x.gap - y.gap; })[0]; };
    var k = best(xSort(xWork(xOf(S, J.me)))[0]) || best(A.filter(function (s) { return s.work && s.part === '1'; })[0]);
    xSheet('<h3 class="sw-sht">셈하는 법</h3><ol class="sw-how">' + (swDur(d).rec ? '<li><b>두 티오프 사이</b>앞 티오프부터 다음 티오프까지 몇 시간인지 재요.</li><li><b>실제 대바와 견주기</b>카페에 올라온 대바에서 이어진 간격 134개와 견줘요. 1부 앞번호는 일찍 들어와 짧아도 이어졌고, 뒷번호는 더 벌어져야 했어요.</li><li><b>다음 ' + xRep(d) + ' 시각</b>다음 티오프에서 ' + BACK_MIN + '분을 빼요. 그때까지 들어올 수 있는지 꼭 직접 보세요.</li></ol>' : '<li><b>끝나는 시각</b>티오프에 ' + durR(swDur(d)) + '을 더해요.</li><li><b>다음 ' + xRep(d) + ' 시각</b>다음 티오프에서 ' + BACK_MIN + '분을 빼요.</li><li><b>두 시각 견주기</b>끝나는 시각이 더 빠르면 두 부를 이어서 할 수 있어요.</li></ol>')
      + (k ? '<h4 class="sw-shh">' + (k.a.name === J.me ? '내 자리로 셈해 보면' : '셈해 보면') + '</h4>' + xSum(d, k) : '')
      + '<h4 class="sw-shh">바꿀 수 있는 사이</h4><ul class="sw-how r"><li>조출은 조출끼리, 찾근은 찾근끼리, 후출은 후출끼리만 돼요.</li><li>3부반은 3부 자리만 받아요. 하우스 순번 지원을 세운 날은 1·2부도 돼요.</li><li>휴무, 휴가, 병가인 분과는 안 돼요.</li><li>두 부나 54를 하는 분은 한 부만 넘겨도, 다 넘겨도 돼요.</li></ul>'
      + '<h4 class="sw-shh">정해진 뒤</h4><p class="sw-note">' + swTell(d) + '</p>', '셈하는 법');
  }
  function xHead(d, S, me) {
    var D = swDur(d);
    return '<section class="sw-me"><span>' + e(swWhen(d, S)) + '</span>' + (me.length ? '<b>내 자리</b><ul class="sw-sl">' + xSort(xWork(me)).map(function (s) { var lk = swLock(s); return '<li><b>' + s.part + '부</b><span>' + s.no + '번 ' + e(s.course) + ' <strong>' + e(s.tee) + '</strong>' + (lk && lk !== 'off' ? ' <u>' + lk + '</u>' : '') + '</span><em>' + tOf(mOf(s.tee) + D[1]) + '쯤 끝</em></li>'; }).join('')
      + me.filter(function (s) { return !s.work; }).map(function (s) { return '<li class="z"><b>' + s.part + '부</b><span>스페어' + (s.sp ? ' ' + s.sp + '번' : '') + '</span><em>일이 될 가능성 ' + s.p + '%</em></li>'; }).join('') + '</ul>' : '<b>줄에 내 이름이 없어요</b>') + '</section>';
  }
  function xMine(d, S) {
    var me = xOf(S, J.me), w = xWork(me), head = xHead(d, S, me), bar = xBar(d, S), b3 = xBu3(S, J.me);
    if (SWQ === 'work' || SWQ === 'link') return head + xMore(d, S, me, w) + bar;
    if (SWQ === 'rest' && w.length) return head + xLess(d, S, me, w) + bar;
    var opt = function (q, t, s) { return '<li><button type="button" class="sw-q" data-swq="' + q + '"><span><b>' + t + '</b><small>' + s + '</small></span>' + CHEV + '</button></li>'; };
    return head + '<h2 class="sw-qh">뭘 하고 싶어요?</h2><ul class="sw-qs">'
      + (!w.length ? opt('work', '일하고 싶어요', '근무 자리를 넘겨줄 사람 찾기') : w.length < S.parts.length && !b3 ? opt('link', '한 부 더 하고 싶어요', '내 자리와 이어지는 자리 찾기') : '')
      + (w.length ? opt('rest', w.length > 2 ? '쉬거나 덜고 싶어요' : w.length > 1 ? '쉬거나 한 부 덜고 싶어요' : '쉬고 싶어요', '내 자리를 받아 줄 사람 찾기') : '')
      + opt('grp', '여러 명을 같이 짜고 싶어요', '쉴 사람과 일할 사람을 골라 한 번에 맞추기') + '</ul>' + (b3 ? '<p class="sw-note">3부반은 3부 자리만 받을 수 있어요.</p>' : '') + bar;
  }
  function xSet(d, S) {
    return '<button type="button" class="sw-set" data-swset="1" aria-expanded="' + SWSET + '"><span><b>' + swBasis(d) + '</b>으로 봄</span><em>' + (SWSET ? '접기' : '바꾸기') + '</em></button>' + (SWSET ? swDurCard(d) + swHelpCard(d, S) : '');
  }
  function xNow(S, n) { var c = xWork(xOf(S, n)).length; return c === 3 ? '54 하는 분' : c === 2 ? '두 부 하는 분' : c === 1 ? '한 부 하는 분' : '일이 없는 분'; }
  // 더 하기 — 내가 안 서는 부의 근무 자리 중 이어지는 것을 부마다
  function xMore(d, S, me, w) {
    var W = swWish(d), have = w.map(function (s) { return s.part; }), mySp = function (p) { return me.filter(function (m) { return !m.work && m.part === p; })[0]; };
    var C = swAll(S).filter(function (s) { return s.work && s.name !== J.me && have.indexOf(s.part) < 0 && xTake(S, J.me, s); })
      .map(function (s) { return { s: s, v: xChain(d, w.concat(s)), c: xWork(xOf(S, s.name)).length }; })
      .sort(function (x, y) { return VR[x.v.k] - VR[y.v.k] || (W[y.s.name] === 'rest') - (W[x.s.name] === 'rest') || y.c - x.c || mOf(x.s.tee) - mOf(y.s.tee); });
    var good = C.filter(function (c) { return c.v.k !== 'x'; }), bad = C.length - good.length, near = xNear(S, me, have);
    var plan = function (s) { var b = mySp(s.part); return { n: s.name, take: [xKey(s)], give: b ? [xKey(b)] : [], line: slotTxt(s), why: s.work ? xNow(S, s.name) + (W[s.name] === 'rest' ? ', 휴무를 신청했던 분' : '') : '', p: s.work ? null : s.p }; };
    var secs = S.parts.map(function (p) { var L = good.filter(function (c) { return c.s.part === p.key; }).map(function (c) { return plan(c.s); });
      return L.length ? '<h3 class="sw-dd">' + e(p.label) + ' <small>' + L.length + '자리</small></h3>' + xCards(d, S, L, 'm' + p.key, '') : ''; }).join('');
    return swBackQ(d, S, w.length ? '한 부 더 하기' : '일할 자리 받기', w.length ? '시간이 이어지는 자리만 모았어요.' : '이미 근무로 정해진 자리예요.') + (w.length ? xSet(d, S) : '')
      + (secs || '<p class="fc-empty">시간이 이어지는 자리가 없어요. 걸리는 시간을 바꿔 보세요.</p>') + (bad ? '<p class="sw-note">시간이 안 맞는 ' + bad + '자리는 뺐어요.</p>' : '')
      + (near.length ? '<h3 class="sw-dd">스페어 앞번호 <small>아직 일이 정해지지 않은 자리</small></h3>' + xCards(d, S, near.map(plan), 'near', '') : '');
  }
  function xNear(S, me, have) {
    var mySp = {}; me.forEach(function (m) { if (!m.work && m.sp) mySp[m.part] = m.sp; });
    return swAll(S).filter(function (s) { return spNear(s) && s.name !== J.me && have.indexOf(s.part) < 0 && mySp[s.part] > s.sp; });
  }
  // 덜기 — 넘길 부를 고른다(하나만, 둘, 전부 다 된다 — 12/25 사용자). 한 사람이 다 받을 수도, 부마다 다른 사람이 받을 수도 있다
  var SWDROP = {};
  function xLess(d, S, me, w) {
    var names = {}, W = swWish(d); swAll(S).forEach(function (s) { names[s.name] = 1; });
    var P = w.filter(function (s) { return !SWDROP[s.part]; });
    var find = function (L) {   // 이 자리들을 한 번에 받을 수 있는 사람
      return Object.keys(names).filter(function (n) { return n !== J.me && n !== '칸 확인 필요' && L.every(function (s) { return xTake(S, n, s); }); }).map(function (n) {
        var o = xOf(S, n), ow = xWork(o), has = function (p) { return L.some(function (s) { return s.part === p; }); };
        if (ow.some(function (s) { return has(s.part); })) return null;
        var bk = o.filter(function (s) { return !s.work && has(s.part); });
        return { n: n, s: bk[0] || ow[0] || o[0], ow: ow, bk: bk, back: bk[0], v: xChain(d, ow.concat(L)) }; })
        .filter(function (c) { return c && c.v.k !== 'x'; })
        .sort(function (x, y) { return y.bk.length - x.bk.length || x.ow.length - y.ow.length || VR[x.v.k] - VR[y.v.k] || (W[y.n] === 'work') - (W[x.n] === 'work') || ((x.back && x.back.sp) || 99) - ((y.back && y.back.sp) || 99); }); };
    var list = function (L, none) { return xCards(d, S, find(L).map(function (c) { return { n: c.n, take: c.bk.map(xKey), give: L.map(xKey), line: xTxt(c.bk.length ? c.bk : c.ow.length ? c.ow : [c.s]), why: c.back && c.ow.length ? '지금 ' + xTxt(c.ow) + ' 근무' : '' }; }), 'l' + L.map(function (s) { return s.part; }).join(''), none); };
    var left = w.filter(function (s) { return P.indexOf(s) < 0; });
    return swBackQ(d, S, w.length > 1 ? '어느 부를 넘길까요?' : '내 자리 받아 줄 사람', w.length > 1 ? '그대로 할 부는 눌러서 빼세요.' : '')
      + (w.length > 1 ? '<div class="sw-dp" role="group" aria-label="넘길 부">' + w.map(function (s) { var y = P.indexOf(s) >= 0; return '<button type="button" data-drop="' + s.part + '" aria-pressed="' + y + '"><b>' + s.part + '부 ' + (y ? '넘김' : '그대로') + '</b><small>' + e(s.tee) + '</small></button>'; }).join('') + '</div>'
        + '<p class="sw-note">' + (!P.length ? '넘길 부를 눌러 주세요.' : left.length ? '넘기고 나면 ' + e(xTxt(left)) + ' 근무가 남아요.' : '다 넘기면 쉬는 날이 돼요.') + '</p>' : '') + xSet(d, S)
      + (P.length > 1 ? '<h3 class="sw-dd">' + P.map(function (s) { return s.part; }).join('·') + '부를 한 분에게 다</h3>' + list(P, '한 번에 다 받을 수 있는 사람이 없어요. 아래에서 부마다 찾아보세요.') : '')
      + P.map(function (mine) { return '<h3 class="sw-dd">' + e(slotTxt(mine)) + (P.length > 1 ? '만 넘기기' : '') + '</h3>'
          + list([mine], swLock(mine) ? swLock(mine) + '은 ' + swLock(mine) + '끼리만 바꿀 수 있어요. 지금 바꿀 사람이 없어요.' : '시간이 이어지는 사람이 없어요.'); }).join('');
  }
  // 여러 명 — 모인 사람들의 근무 칸을 한데 모아 다시 나눈다(12/27 — 카페 대바 댓글 486개 글을 분석해 바꿈).
  //  실제 대바는 둘씩 맞교환이 아니라, 내놓은 칸과 받은 칸이 딱 맞게 전부 다시 나누는 방식이었다. 칸은 하나도 비지 않는다.
  function xGoal(S, own, w) { var c = xWork(own).length; return w === 'rest' ? 0 : w === 'two' ? 2 : w === 'three' ? 3 : w === 'near' ? Math.min(S.parts.length, c + 1) : w === 'any' ? c : 1; }
  function xSolve(d, S, G) {
    var key = d.iso + JSON.stringify(G) + JSON.stringify([swGet('dur', d.iso, null), swGet('help', d.iso, []).length, S.parts.map(function (p) { return p.slots.map(function (s) { return s.name + s.work + s.tee; }); })]);
    if (GRES && GRES.key === key) return GRES.res;
    var who = Object.keys(G).filter(function (n) { return DEMXQ[G[n]] && xOf(S, n).length; }), N = who.length;
    var own = {}, now = {}, moves = [], edges = [], miss = {};
    who.forEach(function (n) { own[n] = xOf(S, n); });
    var P = [], at0 = []; who.forEach(function (n, i) { xWork(own[n]).forEach(function (s) { if (swLock(s) !== 'off') { P.push(s); at0.push(i); } }); });
    var M = P.length, H = at0.slice(), goal = who.map(function (n) { return xGoal(S, own[n], G[n]); });
    var D = swDur(d), hn = swGet('help', d.iso, []).length, r27 = sw27(d), LC = {}, TK = {};
    var take = function (i, k) { var c = i * 1000 + k; return TK[c] != null ? TK[c] : (TK[c] = at0[k] === i || xTake(S, who[i], P[k]) ? 1 : 0); };
    var TT = P.map(function (s) { return mOf(s.tee); }), PT = P.map(function (s) { return s.part; });
    var link = function (a, b) { var c = a * 1000 + b; if (LC[c]) return LC[c];
      var gap = mOf(P[b].tee) - mOf(P[a].tee), v = at0[a] === at0[b] ? { k: 'keep' } : connect(P[a], P[b], D, hn, r27);
      var x = { bad: v.k === 'x' || gap <= 0, c: ({ risk: 60, tight: 14, help: 14, u: 30 }[v.k] || 0) + Math.max(0, gap - gapBand(P[a])[3]) * 0.15 };
      return (LC[c] = x); };
    var ownIn = who.map(function (n) { var o = {}; xWork(own[n]).forEach(function (s) { o[s.part] = s; }); return o; });
    var ord = P.map(function (s, k) { return k; }).sort(function (a, b) { return TT[a] - TT[b]; }), WT = who.map(function (n) { return G[n]; }), WP = WT.map(function (w) { return /^p/.test(w) ? w.slice(1) : ''; });
    var MV = P.map(function (s, k) { return who.map(function (n, i) { if (at0[k] === i) return 0; var o = ownIn[i][s.part]; return o ? 4 + Math.abs(mOf(o.tee) - TT[k]) * 0.03 : 2; }); });
    var cost = function (i) {
      var L = [], c = 0, w = WT[i], g = goal[i], j; for (j = 0; j < M; j++) if (H[ord[j]] === i) L.push(ord[j]);
      var df = L.length - g; c += w === 'any' ? (df > 0 ? 300 * df : -40 * df) : w === 'near' ? (df > 0 ? 900 * df : -500 * df) : df > 0 ? 1000 * df + 120 : df < 0 ? -950 * df + 120 : 0;   // 못 맞추는 자리는 한 사람에게 모은다
      var nu = 0; for (j = 0; j < L.length; j++) { var pt = PT[L[j]];
        if (!take(i, L[j])) c += 5000;
        if (WP[i] && pt !== WP[i]) c += 700;
        c += MV[L[j]][i]; if (at0[L[j]] !== i) nu++;
        if (j) { var k = link(L[j - 1], L[j]); c += k.bad ? 1500 : k.c; }
        for (var q = 0; q < j; q++) if (PT[L[q]] === pt) c += 5000; }
      return df > 0 ? c + 420 * Math.min(df, nu) : c; };   // 남는 자리는 원래 주인에게 — 바란 것보다 많이 하게 될 사람에게 남의 자리를 새로 얹지 않는다
    var tot = function () { var t = 0; for (var i = 0; i < N; i++) t += cost(i); return t; };
    var best = H.slice(), bc = tot(), seed = 7, rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    // 조금씩 바꿔 보며 나은 쪽으로 — 같은 사람을 고르면 늘 같은 답이 나온다(씨앗 고정)
    if (N > 1 && M) for (var run = 0; run < 2; run++) {
      H = run === 1 ? best.slice() : at0.slice(); var cur = tot(), IT = Math.min(14000, 3000 + 350 * M);
      for (var it = 0; it < IT; it++) {
        var T = 400 * Math.pow(0.002, it / IT), a = Math.floor(rnd() * M), b = rnd() < 0.45 ? -1 : Math.floor(rnd() * M), x = H[a], y = b < 0 ? Math.floor(rnd() * N) : H[b];
        if (x === y) continue;
        var c0 = cost(x) + cost(y); H[a] = y; if (b >= 0) H[b] = x;
        var dc = cost(x) + cost(y) - c0;
        if (dc <= 0 || rnd() < Math.exp(-dc / T)) { cur += dc; if (cur < bc - 1e-6) { bc = cur; best = H.slice(); } } else { H[a] = x; if (b >= 0) H[b] = y; } } }
    H = best;
    who.forEach(function (n, i) { now[n] = P.filter(function (s, k) { return H[k] === i; }).concat(own[n].filter(function (s) { return !s.work || swLock(s) === 'off'; })); });
    var cnt = function (n) { return xWork(now[n]).length; };
    var tie = function (g, t, k) { if (!edges.some(function (z) { return (z.a === g && z.b === t) || (z.a === t && z.b === g); })) edges.push({ a: g, b: t, k: k }); };
    P.forEach(function (s, k) { if (H[k] !== at0[k]) { moves.push({ g: who[at0[k]], t: who[H[k]], s: s }); } });
    // 근무 칸을 받은 사람이 서 있던 같은 부 스페어 자리 — 그 부에서 빠진 사람에게(앞 스페어 원하는 사람, 덜 하는 사람, 쉬는 사람 차례)
    var rank = { near: 0, one: 1, p1: 1, p2: 1, p3: 1, any: 2, two: 2, three: 2, rest: 3 };
    // 한 사람이 한 줄에만 서는 날(겨울)은 부를 안 가린다 — 근무를 받은 사람의 스페어 자리는 근무를 내놓은 사람이 받는다
    var one = !swX(d, S); (one ? [{ key: '' }] : S.parts).forEach(function (pt) { var inP = function (s) { return one || s.part === pt.key; };
      var has = function (n) { return now[n].some(inP); };
      var fr = []; who.forEach(function (n) { var w = now[n].filter(function (s) { return inP(s) && s.work; })[0], sp = now[n].filter(function (s) { return inP(s) && !s.work && s.name === n; })[0];
        if (w && sp) { fr.push(sp); now[n] = now[n].filter(function (s) { return s !== sp; }); } });
      fr.sort(function (a, b) { return (a.sp || 99) - (b.sp || 99); });
      who.filter(function (n) { return !has(n) && own[n].some(function (s) { return inP(s) && s.work; }); }).sort(function (a, b) { return rank[G[a]] - rank[G[b]]; })
        .forEach(function (n) { var sp = fr.shift(); if (sp) { now[n].push(sp); moves.push({ g: sp.name, t: n, s: sp }); } }); });
    who.filter(function (n) { return G[n] === 'near' && cnt(n) < goal[who.indexOf(n)]; }).forEach(function (n) {   // 일이 될 자리를 못 받은 사람 — 스페어 1~5번
      var F = []; who.forEach(function (g) { if (g === n || ['rest', 'any', 'one', 'p1', 'p2', 'p3'].indexOf(G[g]) < 0) return; now[g].forEach(function (s) { if (!spNear(s) || s.name !== g) return;
        var mine = now[n].filter(function (o) { return !o.work && o.part === s.part; })[0]; if (mine && mine.sp > s.sp) F.push({ g: g, s: s, back: mine }); }); });
      F.sort(function (a, b) { return a.s.sp - b.s.sp; }); var f = F[0]; if (!f) return;
      now[f.g] = now[f.g].filter(function (o) { return o !== f.s; }).concat(f.back); now[n] = now[n].filter(function (o) { return o !== f.back; }).concat(f.s);
      moves.push({ g: f.g, t: n, s: f.s }, { g: n, t: f.g, s: f.back }); });
    moves.forEach(function (m) { tie(m.g, m.t, moves.some(function (z) { return z.g === m.t && z.t === m.g; }) ? 'swap' : 'two'); });
    var need = 0, ok = 0; who.forEach(function (n, i) { need += goal[i]; });
    who.forEach(function (n, i) { var c = cnt(n), g = G[n], w = xWork(now[n]), lk = own[n].map(swLock).filter(function (x) { return x && x !== 'off'; })[0];
      var bad = xLinks(d, w).filter(function (k) { return !k.set && k.v.k === 'x'; }).length;
      if (!bad && (g === 'any' || (g === 'near' ? c >= goal[i] || now[n].some(spNear) : /^p/.test(g) ? c === 1 && w[0].part === g.slice(1) : c === goal[i]))) { ok++; return; }
      miss[n] = c > goal[i] ? (lk ? lk + '은 ' + lk + '끼리만 바꿀 수 있어요' : '이 자리를 받을 사람이 모자라요') : c < goal[i] ? (xBu3(S, n) && (goal[i] > 1 || /^p[12]/.test(g)) ? '3부반은 하우스 순번 지원이 아니면 1·2부를 못 받아요' : need > M ? '나온 자리가 모자라요' : !c ? '받을 수 있는 자리가 없어요' : '남은 자리가 시간이 안 이어져요') : /^p/.test(g) ? g.slice(1) + '부 자리가 모자라요' : '시간이 안 이어져요'; });
    var res = { who: who, own: own, now: now, moves: moves, edges: edges, miss: miss, ok: ok, slots: M, need: need };
    GRES = { key: key, res: res };
    return res;
  }
  // 카페에 그대로 올리는 글 — 두 부 하는 사람, 한 부 하는 사람, 쉬는 사람 차례(지금까지 올라온 대바 댓글 모양 그대로)
  function xPost(d, S, R) {
    var ch = R.who.filter(function (n) { return R.moves.some(function (m) { return m.g === n || m.t === n; }); }), nm = function (n) { return n + (n === J.me ? '' : '님'); };
    var L = ch.map(function (n) { return { n: n, w: xSort(xWork(R.now[n])), sp: R.now[n].filter(function (s) { return !s.work && R.moves.some(function (m) { return m.t === n && m.s === s; }) && spNear(s) && R.who.indexOf(n) >= 0; }) }; });
    var G = grpGet(d.iso), on = L.filter(function (x) { return x.w.length || (x.sp.length && G[x.n] !== 'rest'); }), off = L.filter(function (x) { return on.indexOf(x) < 0; });
    on.sort(function (a, b) { return b.w.length - a.w.length || String(a.w[0] ? a.w[0].part : 9).localeCompare(String(b.w[0] ? b.w[0].part : 9)) || (a.w[0] ? a.w[0].no : 0) - (b.w[0] ? b.w[0].no : 0); });
    return ['대기바꿈합니다'].concat(on.map(function (x) { return nm(x.n) + ' ' + x.w.map(function (s) { return s.part + '부 ' + s.no + '번'; }).concat(G[x.n] === 'rest' ? [] : x.sp.map(function (s) { return s.part + '부 스' + s.sp; })).join(' ㅡ '); }))
      .concat(off.length ? [off.map(function (x) { return nm(x.n); }).join(' ') + ' 휴무입니다'] : []).join('\n');
  }
  // 여러 명 — 고르기와 결과를 두 장으로 나눈다. 원하는 것은 아래 띠에 늘 붙어 있다
  var SWTAB = '', SWGV = 'pick';
  function xGroup(d, S) {
    var G = grpGet(d.iso); var DX = demOf(S); if (!DX.some(function (x) { return x[0] === SWW; })) SWW = 'rest';
    var R = xSolve(d, S, G), who = R.who, nm = {}; DEMX.forEach(function (x) { nm[x[0]] = x[1]; });
    if (who.length < 2) SWGV = 'pick';
    if (SWGV === 'pick') {
      var tabs = S.parts.map(function (p) { return [p.key, p.label]; }).concat([['sel', '고른 사람 ' + who.length]]);
      if (!tabs.some(function (t) { return t[0] === SWTAB; })) SWTAB = S.parts[0].key;
      var chip = function (s) { var w = DEMXQ[G[s.name]] ? G[s.name] : '', lk = swLock(s), tg = lk === 'off' ? s.no2 || s.tag : lk || s.tag;
        return '<li><button type="button" data-gp="' + e(s.name) + '" class="' + (w ? 'on ' + demC(w) : '') + (s.work ? '' : ' sp') + '" aria-pressed="' + !!w + '"' + (lk === 'off' ? ' disabled' : '') + '><i>' + s.no + '</i>' + e(s.name) + (tg ? '<u>' + e(tg) + '</u>' : '') + (w ? '<em>' + nm[w] + '</em>' : '') + '</button></li>'; };
      var sel = !who.length ? '<p class="fc-empty">아직 고른 사람이 없어요.</p>' : DX.map(function (x) { var L = who.filter(function (n) { return G[n] === x[0]; });
        return L.length ? '<p class="sw-rh">' + DEMXQ[x[0]] + '</p><ul class="sw-sel">' + L.map(function (n) { return '<li><span><b>' + e(n) + '</b><small>' + e(xTxt(R.own[n])) + '</small></span><button type="button" class="sw-lnk" data-gdel="' + e(n) + '">빼기</button></li>'; }).join('') + '</ul>' : ''; }).join('') + '<button type="button" class="sw-more" data-gclr="1">모두 지우기</button>';
      return swBackQ(d, S, '여러 명 같이 짜기', '') + '<label class="sw-find"><span>이름 찾기</span><input type="search" data-gfind autocomplete="off" placeholder="이름 한두 글자"></label>'
        + '<div class="sw-ptabs" role="tablist">' + tabs.map(function (t) { return '<button type="button" role="tab" data-gt="' + t[0] + '" aria-selected="' + (t[0] === SWTAB) + '">' + e(t[1]) + '</button>'; }).join('') + '</div>'
        + S.parts.map(function (pt) { return '<div class="sw-pg" data-pg="' + pt.key + '"' + (SWTAB === pt.key ? '' : ' hidden') + '><b>' + e(pt.label) + '</b><ul>' + pt.slots.map(chip).join('') + '</ul></div>'; }).join('')
        + (SWTAB === 'sel' ? sel : '')
        + '<div class="sw-bar"><p><i>1<small>/2</small></i><span>누르는 이름은 <b class="sw-now ' + demC(SWW) + '">' + DEMXQ[SWW] + '</b>으로 담겨요.</span></p>'
        + '<div class="sw-pal" role="radiogroup" aria-label="원하는 것">' + DX.map(function (x) { var c = who.filter(function (n) { return G[n] === x[0]; }).length; return '<button type="button" role="radio" aria-checked="' + (SWW === x[0]) + '" data-gw="' + x[0] + '" class="' + demC(x[0]) + (SWW === x[0] ? ' on' : '') + '">' + x[1] + (c ? ' <em>' + c + '</em>' : '') + '</button>'; }).join('') + '</div>'
        + '<div><button type="button" class="go" data-gv="res"' + (who.length < 2 ? ' disabled' : '') + '>' + (who.length < 2 ? '두 명부터 결과가 나와요' : who.length + '명 결과 보기') + '</button><button type="button" data-xhow="1">셈하는 법</button></div></div>';
    }
    var ch = [], bad = [], same = [];
    var nms = function (L) { var o = []; L.forEach(function (n) { if (o.indexOf(n) < 0) o.push(n); }); return o; };
    who.forEach(function (n) {
      var a = xSort(xWork(R.own[n])), b = xSort(xWork(R.now[n])), mv = R.moves.filter(function (m) { return m.g === n || m.t === n; });
      var f = e(a.length ? xTxt(a) : xTxt(R.own[n])), got = mv.filter(function (m) { return m.t === n && !m.s.work && R.now[n].indexOf(m.s) >= 0 && (spNear(m.s) && G[n] === 'near' || !b.length); }).map(function (m) { return m.s; });
      var t = b.concat(got).length ? xTxt(b.concat(got)) : '쉼';
      var inn = mv.filter(function (m) { return m.t === n && m.s.work; }), out = mv.filter(function (m) { return m.g === n && m.s.work; });
      var how = inn.map(function (m) { return m.s.part + '부는 ' + e(m.g) + '님 자리'; }).concat(out.length ? [nms(out.map(function (m) { return m.t; })).map(function (x) { return e(x) + '님'; }).join(', ') + '에게 넘김'] : []).join(' · ');
      var body = '<span class="nm"><b>' + e(n) + '</b><small>' + f + (mv.length ? ' → ' + e(t) : '') + '</small>' + (how ? '<small class="s">' + how + '</small>' : '')
        + (G[n] === 'near' ? '' : R.now[n].filter(function (s) { return spNear(s) && s.name !== n; }).map(function (s) { return '<small class="s">' + s.part + '부 스페어 ' + s.sp + '번을 대신 맡아요. 팀이 늘면 일이 될 수 있어요.</small>'; }).join(''))
        + xLinks(d, b).filter(function (k) { return !k.set; }).map(function (v) { return '<small class="s' + (v.v.k === 'risk' || v.v.k === 'x' ? ' w' : '') + '">' + v.a.part + '부에서 ' + v.b.part + '부까지 ' + minTxt(v.rec ? v.gap : mOf(v.b.tee) - mOf(v.a.tee)) + ' · ' + e(v.v.t) + ' · ' + tOf(v.rep) + ' ' + xRep(d) + '</small>'; }).join('');
      if (R.miss[n]) bad.push('<li class="sw-r"' + nmAttr(n) + '>' + body + '<small class="s">' + nm[G[n]] + ' 원함 · ' + e(R.miss[n]) + '</small></span><span class="sw-k x">못 맞춤</span></li>');
      else if (!mv.length) same.push(n); else ch.push('<li class="sw-r' + (n === J.me ? ' me' : '') + '"' + nmAttr(n) + '>' + body + '</span><span class="sw-k ok">' + nm[G[n]] + '</span></li>'); });
    var gap = R.slots - R.need, tip = !bad.length ? '' : gap > 0 ? '근무 자리가 ' + gap + '개 남아요. 더 일할 사람을 골라 보세요.' : gap < 0 ? '근무 자리가 ' + (-gap) + '개 모자라요. 쉬거나 덜 할 사람을 골라 보세요.' : '자리 수는 맞지만 시간이나 부가 안 맞아요. 까닭을 보세요.';
    return '<div class="sw-ah"><span class="sw-dd">' + e(swWhen(d, S)) + '</span><h2>' + who.length + '명 중 ' + R.ok + '명이 원하는 대로 돼요</h2></div><section class="sw-card" id="swRes">' + xSet(d, S)
      + (ch.length ? '<p class="sw-rh">이렇게 바꾸면 돼요</p><ol class="sw-list">' + ch.join('') + '</ol>' : '<p class="sw-note">자리를 바꿀 사람이 없어요. 덜고 싶은 사람과 더 하고 싶은 사람이 같이 있어야 해요.</p>')
      + (bad.length ? '<p class="sw-rh">못 맞춘 사람</p><ol class="sw-list">' + bad.join('') + '</ol>' : '') + (same.length ? '<p class="sw-note">그대로 ' + same.length + '명: ' + same.map(e).join(', ') + '</p>' : '')
      + (!d.isBoard ? '<p class="sw-note">아직 본배치 전이라 번호가 바뀔 수 있어요. 카페 댓글로 올릴 글은 본배치가 나온 뒤에 나와요.</p>' : bad.length ? '<p class="sw-note">못 맞춘 사람이 없어지면 카페 댓글로 올릴 글이 여기에 나와요.</p>' : R.moves.length ? '<h3 class="sw-dd">카페 댓글로 올릴 글</h3><pre class="sw-post">' + e(xPost(d, S, R)) + '</pre><button type="button" class="sw-copy" data-gcopy="' + e(xPost(d, S, R)) + '">댓글 글 복사</button><p class="sw-note">모두가 된다고 한 뒤에 올리세요.</p>' : '') + (R.edges.length ? grpGraph(R, G) : '')
      + '<p class="sw-note">이름을 누르면 연락할 수 있어요. 이 폰에서 짠 어림이에요. ' + swTell(d) + '</p></section>'
      + '<div class="sw-bar"><p><i>2<small>/2</small></i><span>' + (bad.length ? '<b>못 맞춘 사람이 ' + bad.length + '명 있어요.</b> ' + tip : '<b>다 맞았어요.</b> 나온 자리 ' + R.slots + '개가 하나도 안 비어요.') + '</span></p><div><button type="button" class="go" data-gv="pick">사람 더 고르기</button><button type="button" data-xhow="1">셈하는 법</button></div></div>';
  }
  // 한 사람이 두 부에 서는 날(3부가 있거나, 1부 선 사람이 2부에도 선 날)
  function swX(d, S) { var seen = {}; return S.parts.length > 1 && (S.parts.some(function (p) { return p.key === '3'; }) || swAll(S).some(function (s) { if (!s.work) return false; if (seen[s.name]) return true; seen[s.name] = 1; return false; })); }
  function swDeep(d) { if (!SWQ || d.closed) return false; var S = swSlots(d); return !S.stop && (swX(d, S) || (SWQ === 'grp' && S.parts.length > 1)); }
  function swView(d) {
    var S = swSlots(d);
    if (S.stop) return '<div class="sw"><p class="fc-empty">' + e(S.stop) + '</p></div>';
    if (S.parts.length > 1 && SWQ === 'grp') return '<div class="sw">' + xGroup(d, S) + '</div>';
    if (swX(d, S)) return '<div class="sw">' + (SWQ === 'grp' ? xGroup(d, S) : xMine(d, S)) + '</div>';
    return '<div class="sw">' + (SWQ === 'grp' ? swGroup(d, S) : swMine(d, S)) + '</div>';
  }
  // 12/24 — 관리자가 먼저 써 보고, 승인하면 이 한 줄을 true 로 바꿔 모두에게 연다
  function swOpen() { return typeof meState !== 'undefined' && !!meState && !!meState.user && meState.user.role === 'admin'; }
  // 새 페이지로 뜬다(12/21 사용자 — 아래 화면이 바뀌는 게 아니라 새 페이지). 메뉴 페이지 위에 한 장 더 얹는다.
  function swHide() { SWON = false; var o = $('swOv'); if (o) { o.classList.remove('on'); o.hidden = true; } }
  function swOv() {
    var o = $('swOv'); if (o) return o;
    o = document.createElement('div'); o.className = 'mpg sw-ov'; o.id = 'swOv'; o.hidden = true;
    o.innerHTML = '<div class="mpg-hd"><button class="mpg-bk" id="swBack" type="button" aria-label="뒤로"><svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg></button><div class="mpg-t">대기바꿈 설계하기</div></div>'
      + '<div class="mpg-sc"><div class="fc" id="swRoot" data-theme="fc"></div></div>';
    document.body.appendChild(o);
    $('swBack').addEventListener('click', function () { history.back(); });
    return o;
  }
  function swEnter() {
    var o = swOv(); SWON = true; MODE = 'sw'; GRES = null; SWPICK = false; SWQ = ''; SWMORE = false; SWSET = false;
    try { history.pushState({ mpg: 1, sw: 1 }, ''); } catch (x) { /* 무시 */ }
    o.hidden = false; void o.offsetWidth; o.classList.add('on');
    render(false); var sc = o.querySelector('.mpg-sc'); if (sc) sc.scrollTop = 0;
  }
  function swLeave() {
    SWON = false; MODE = 'bp';
    var o = $('swOv'); if (o) { o.classList.remove('on'); setTimeout(function () { if (!o.classList.contains('on')) { o.hidden = true; var r = $('swRoot'); if (r) r.innerHTML = ''; } }, 280); }
    try { mpgPushed = true; } catch (x) { /* 무시 */ }
    render(true);
  }
  // 폰 뒤로가기 — 설계 화면이면 배치표 계산기로 돌아간다(메뉴 페이지를 닫지 않는다)
  if (typeof window.closeMenuPageUI === 'function') {
    var _cmUI = window.closeMenuPageUI;
    window.closeMenuPageUI = function () { if (SWON && $('swSh')) { ctClose(); xShClose(); try { history.pushState({ mpg: 1, sw: 1 }, ''); } catch (x) { /* 무시 */ } return; }
      if (SWON) { swLeave(); return; } return _cmUI.apply(this, arguments); };
  }
  function swBind(root) {
    var go = root.querySelector('[data-swgo]'); if (go) go.addEventListener('click', swEnter);
    if (MODE !== 'sw') return;
    var d = J.days.filter(function (x) { return x.iso === SEL; })[0]; if (!d) return;
    var on = function (sel, fn) { root.querySelectorAll(sel).forEach(function (b) { b.addEventListener(b.tagName === 'SELECT' ? 'change' : 'click', function (ev) { fn(b, ev); }); }); };
    on('[data-swq]', function (b) { SWQ = b.getAttribute('data-swq'); SWDROP = {}; XMORE = {}; SWGV = 'pick'; SWMORE = false; SWSET = false; SWPICK = false;
      render(true); var sc = root.closest('.mpg-sc'); if (sc) sc.scrollTop = 0; });
    if (root.querySelector('.sw-bar')) { var XS = swSlots(d);
      root.querySelectorAll('[data-plan]').forEach(function (b) { xTap(b, function () { xPlan(d, XS, JSON.parse(b.getAttribute('data-plan'))); }); });
      on('[data-xmemo]', function () { xMemo(d, XS); }); on('[data-xhow]', function () { xHow(d, XS); }); }
    on('[data-xmore]', function (b) { var k = b.getAttribute('data-xmore'); XMORE[k] = !XMORE[k]; render(true); });
    on('[data-gt]', function (b) { SWTAB = b.getAttribute('data-gt'); render(true); });
    on('[data-gv]', function (b) { SWGV = b.getAttribute('data-gv'); render(true); var sc = root.closest('.mpg-sc'); if (sc) sc.scrollTop = 0; });
    on('[data-gdel]', function (b) { var G = grpGet(d.iso); delete G[b.getAttribute('data-gdel')]; grpSet(d.iso, G); render(true); });
    on('[data-drop]', function (b) { var p = b.getAttribute('data-drop'); SWDROP[p] = !SWDROP[p]; render(true); });
    on('[data-swmore]', function () { SWMORE = !SWMORE; render(true); });
    on('[data-swset]', function () { SWSET = !SWSET; render(true); });
    on('[data-durp]', function (b) { swSet('dur', d.iso, b.getAttribute('data-durp') === 'rec' ? null : (b.getAttribute('data-durp') === 'busy' ? durBusy(d) : DUR_LITE).slice()); GRES = null; render(true); });
    on('[data-dur]', function (b) { var a = b.getAttribute('data-dur').split(':'), D = swDur(d), i = Number(a[0]);
      D[i] = Math.max(210, Math.min(480, D[i] + Number(a[1]))); if (D[0] > D[1]) { if (i) D[0] = D[1]; else D[1] = D[0]; }
      swSet('dur', d.iso, D); GRES = null; render(true); });
    on('[data-hadd]', function (b) { var v = b.value; if (!v) return; var H = swGet('help', d.iso, []); if (H.indexOf(v) < 0) H.push(v); swSet('help', d.iso, H); GRES = null; render(true); });
    on('[data-hdel]', function (b) { var v = b.getAttribute('data-hdel'), H = swGet('help', d.iso, []).filter(function (x) { return x !== v; }); swSet('help', d.iso, H); GRES = null; render(true); });
    on('[data-gw]', function (b) { SWW = b.getAttribute('data-gw'); render(true); });
    on('[data-gp]', function (b) { var n = b.getAttribute('data-gp'), G = grpGet(d.iso); if (G[n] === SWW) delete G[n]; else G[n] = SWW; grpSet(d.iso, G);
      // 디디가 배울 거리 — 넣은 근무 시간·도움·원하는 것(이 폰에만, 날짜별 마지막 상태)
      swSet('log', d.iso, { at: Date.now(), dur: swDur(d), help: swGet('help', d.iso, []).length, want: G });
      render(true); });
    on('[data-gclr]', function () { grpSet(d.iso, {}); render(true); });
    on('[data-gjump]', function () { var t = $('swRes'); if (t) t.scrollIntoView({ block: 'start' }); });
    var gf = root.querySelector('[data-gfind]');
    if (gf) gf.addEventListener('input', function () { var q = gf.value.trim();
      root.querySelectorAll('[data-pg]').forEach(function (p) { p.hidden = !q && p.getAttribute('data-pg') !== SWTAB; });   // 찾을 때는 모든 부에서
      root.querySelectorAll('.sw-pg li').forEach(function (li) { var b = li.querySelector('[data-gp]'); li.hidden = !!q && b.getAttribute('data-gp').indexOf(q) < 0 && !b.classList.contains('on'); }); });
    on('[data-gcopy]', function (b) { var t = b.getAttribute('data-gcopy');
      var done = function () { b.textContent = '복사했어요'; setTimeout(function () { if (b.isConnected) b.textContent = '다시 복사'; }, 1600); };
      if (navigator.clipboard) navigator.clipboard.writeText(t).then(done, function () { b.textContent = '복사 못 했어요'; }); });
  }
  function render(again) {
    var root = rootEl(); if (!root) return;
    if (!J || !J.ok || !(J.days || []).length) { root.innerHTML = '<div class="mpg-c"><p>지금은 어림할 수 없어요. 잠시 뒤에 다시 열어 주세요.</p></div>'; return; }
    if (!SEL || !J.days.some(function (d) { return d.iso === SEL; })) {
      if (FOCUS) { root.innerHTML = strip() + '<p class="fc-empty">' + e(SEL) + ' 자료가 아직 없어요. 배치표로 돌아가거나 다른 날짜를 선택하세요.</p>';
        root.querySelectorAll('.fc-day').forEach(b => b.onclick = function () { FOCUS = ''; SEL = b.dataset.iso; render(false); }); return; }
      var nx = J.days.filter(function (d) { return !d.isBoard && d.line; })[0];
      SEL = (nx || J.days[0]).iso;
    }
    var d = J.days.filter(function (x) { return x.iso === SEL; })[0];
    var checks = (d.checks || []).concat(d.rainGuide || [],d.limits && MODE==='bp' && !d.isBoard && !d.line?.gaOrder ? (d.danbu?'찾근·조출 합산 6명, 후출 6명까지':'찾근·조출·후출 각 6명까지')+' 반영해요. 실제 인원은 달라질 수 있어요.':'').filter(Boolean).map(function (msg) {
      return '<p class="fc-dh wet" style="text-align:left;line-height:1.55;padding:9px 12px">' + e(msg) + '</p>';
    }).join('');
    if (!again) PREV = {};
    var sc = root.closest('.mpg-sc'), keep = sc ? sc.scrollTop : 0;
    var s1 = root.querySelector('.fc-days'), sx = s1 ? s1.scrollLeft : 0;
    root.innerHTML = MODE === 'sw'
      // 대기바꿈 설계하기(12/21 사용자) — 배치표 계산기에서 들어오는 전용 화면
      ? (swDeep(d) ? '' : strip()) + '<div class="fc-body' + (swDeep(d) ? ' sw-deep' : '') + '">' + (d.closed ? closedView(d) : swView(d)) + '</div>'
      : d.closed ? strip() + '<div class="fc-det">' + closedView(d) + '</div>' : MODE === 'bp'
      // 배치표 계산기 — 날짜 띠 + 대기바꿈 설계하기 + 그날 배치표(본배치 날은 본배치 그대로)
      ? strip() + (!swOpen() ? '' : '<button type="button" class="sw-entry" data-swgo="1"><span><b>대기바꿈 설계하기</b><small>일하고 싶을 때, 쉬고 싶을 때 바꿀 사람 찾기</small></span>' + CHEV + '</button>')
        + checks + '<div class="fc-body">' + (d.isBoard ? boardGrid(d) : planView(d)) + '</div>'
      : strip()
      + '<div class="fc-det">' + hero(d) + checks + wxCard(d) + '</div>'   // 날씨 카드는 내 근무 가능성 바로 밑(12/20 사용자 — 줄 끝에 있어 안 보였다)
      + '<div class="fc-body">'
      + (d.isBoard ? boardGrid(d) : d.line ? lineGrid(d) : '<p class="fc-empty">' + e(d.stop || '이날은 줄을 셀 수 없어요.') + '</p>')
      + '</div>'
      + (d.past || d.flow ? '<div class="fc-pcw">' + (d.past ? pastCard(d) : '') + flowCard(d) + '</div>' : '')
      + more(d);
    var s2 = root.querySelector('.fc-days');
    if (s2) { if (s1) s2.scrollLeft = sx; else { var on = s2.querySelector('.on'); if (on) s2.scrollLeft = Math.max(0, s2.scrollLeft + on.getBoundingClientRect().left - s2.getBoundingClientRect().left - 15); } }
    if (sc && again) sc.scrollTop = keep;
    // 펼친 칸은 1분마다 새로 그려도 펼친 채로
    root.querySelectorAll('details').forEach(function (x, i) { x.addEventListener('toggle', function () { OPEN[i] = x.open; }); if (OPEN[i]) x.open = true; });
    var qf = root.querySelector('.fc-q');
    if (qf) qf.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var bt = qf.querySelector('button'); bt.disabled = true; bt.textContent = '저장 중';
      fetch('/api/forecast/quota', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ym: qf.getAttribute('data-ym'), '휴무': qf.q1.value === '' ? null : qf.q1.value, '조출': qf.q2.value === '' ? null : qf.q2.value }) })
        .then(function (r) { return r.json(); }).then(function (j) { if (!j.ok) throw 0; load(); })
        .catch(function () { bt.disabled = false; bt.textContent = '다시 저장'; });
    });
    planBind(root);
    ctBind(root);
    swBind(root);
    var so = root.querySelector('[data-sortopen]');
    if (so) so.addEventListener('click', function () { SORTOPEN = !SORTOPEN; render(true); });
    // 선택창 밖 아무 데나 누르면 닫힌다(12/20 사용자) — 문서에 한 번만 건다
    if (!window.__fcSortOut) { window.__fcSortOut = 1;
      document.addEventListener('click', function (ev) {
        if (!SORTOPEN || (ev.target.closest && ev.target.closest('.fc-sort'))) return;
        SORTOPEN = false; var m = document.querySelector('.fc-sortm'); if (m) m.remove();
        var bb = document.querySelector('[data-sortopen]'); if (bb) bb.setAttribute('aria-expanded', 'false');
      }, true);
    }
    root.querySelectorAll('[data-sort]').forEach(function (b) { b.addEventListener('click', function () { SORT = b.getAttribute('data-sort'); SORTOPEN = false; REST = false; PREV = {}; render(true); }); });
    root.querySelectorAll('[data-rest]').forEach(function (b) {
      b.addEventListener('click', function () { REST = true; var w = b.parentNode, ol = w.parentNode;
        ol.querySelectorAll('.fc-rh').forEach(function (x) { x.hidden = false; x.classList.add('fc-in'); }); w.remove(); });
    });
    root.querySelectorAll('[data-apk]').forEach(function (b) {
      b.addEventListener('click', function () { var g = b.getAttribute('data-apk');
        if (APOPEN && APK === g) { APOPEN = false; APK = ''; } else { APOPEN = true; APK = g; } render(true); });
    });
    root.querySelectorAll('[data-apall]').forEach(function (b) {
      b.addEventListener('click', function () { if (APOPEN && !APK) APOPEN = false; else { APOPEN = true; APK = ''; } render(true); });
    });
    root.querySelectorAll('.fc-day').forEach(function (b) {
      b.addEventListener('click', function () { FOCUS = ''; SEL = b.getAttribute('data-iso'); PREV = {}; OPEN = {}; REST = false; APOPEN = false; APK = ''; render(false);
      });
    });
  }

  // ══ 오늘의 브리핑(12/20 사용자 컨셉, 샘플 단계) ══
  //  알림을 누르면 홈 앞에 한 장 — 오늘(또는 내일) 근무·날씨와 챙길 것·다음 날·휴무 추천날·조출 추천날.
  //  숫자는 전부 계산기(J)와 같은 값. 맨 위 한 줄 요약은 나중에 서버 AI가 쓰고, 지금은 같은 숫자로 만든 문장.
  //  ★참고용 — 근무 기록·수입·배치표에 안 쓴다.
  function kstNow() { return new Date(Date.now() + 9 * 3600e3); }
  function gearOf(w) {
    if (!w) return [];
    var k = wxKind(w.code), g = [];
    if (w.lo <= -5 || w.hi < 3) g.push('핫팩', '방한 장갑', '넥워머', '내복');
    else if (w.lo <= 0) g.push('핫팩', '방한 장갑');
    if (w.lo <= -10) g.push('귀마개', '여벌 핫팩');
    if ((k === 'rain' || k === 'storm') && w.pop >= 50) g.push('우비', '여벌 장갑', '수건', '방수 신발');
    if (k === 'snow' && w.pop >= 40) g.push('방수 신발', '우비', '여벌 양말');
    if (w.hi >= 28) g.push('쿨토시', '물', '선크림');
    return g.filter(function (x, i) { return g.indexOf(x) === i; });
  }
  function offCount(d) { var n = {}; (d.applies || []).forEach(function (a) { if (!a.cancelled && !a.cancelOnly && /휴무/.test(a.group || a.kind)) n[a.name] = 1; }); return Object.keys(n).length; }
  function probOf(d) { var m = myOf(d); return m && m.prob != null ? m.prob : null; }
  // 휴무 추천(12/20 사용자 고침) — 캐디가 휴무를 쓰는 건 궂은 날씨이거나 일을 너무 많이 해서 쉬고 싶을 때.
  //  '근무가 어려운 날'은 어차피 안 나가는 날이라 휴무 추천이 아니다 → 근무가 잡힐 만한 날(50% 넘게)만 고른다.
  //  ① 비·눈·한파 예보인데도 근무가 잡힐 날 ② 근무 유력한 날이 닷새 넘게 이어질 때 그 가운데 쉬어 갈 날. 가까운 7일, 두 날까지
  // 조출 추천: 근무가 흔들리는 날(20~60%)인데 날씨 괜찮은 날 — 조출하면 근무 쪽. 팀 많은 날 먼저, 한 날
  function recs(from) {
    var days = J.days.filter(function (d) { return d.iso > from.iso && !d.isBoard; }).slice(0, 7);
    var off = [], jo = [], run = [];
    var wxWhy = function (d) { var w = wxOf(d); if (!w) return ''; var k = wxKind(w.code);
      if ((k === 'rain' || k === 'storm' || k === 'snow') && w.pop >= 60) return (k === 'snow' ? '눈' : '비') + ' 예보';
      if (w.hi < 0 || w.lo <= -10) return '한파(최저 ' + w.lo + '°)'; return ''; };
    var pw = function (d) { var p = probOf(d); if (p == null) return null; var X = wxCalc(d); return X && !X.A && X.p1 != null ? X.p1 : p; };   // 날씨대로 오면 값까지 넣은 근무 가능성
    var likely = function (d) { if (d.isBoard) { var m = myOf(d); return !!(m && m.work); } var p = pw(d); return p != null && p >= 70; };
    days.forEach(function (d) {
      var p = probOf(d); if (p == null) return;
      var X = wxCalc(d), p1 = X && !X.A && X.p1 != null ? X.p1 : p, ww = wxWhy(d);
      if (ww && p1 >= 50) off.push({ d: d, p: p1, why: ww + '인데 근무가 잡힐 날', n: offCount(d), w: 1 });
      else if (p >= 20 && p <= 60 && !wxBad(d)) jo.push({ d: d, p: p, t: (d.line && d.line.all && d.line.all.pred) || sumTeams(d, 'pred') || 0 });
    });
    // 연달아 근무 — 기준일부터 이어지는 근무 유력 날을 세고, 닷새째부터 쉬어 갈 날 하나
    var seq = [from].concat(J.days.filter(function (d) { return d.iso > from.iso; }).slice(0, 9)), prev = null;
    seq.forEach(function (d) {
      var gap = prev ? Math.round((Date.parse(d.iso) - Date.parse(prev.iso)) / 864e5) : 1; prev = d;
      if (gap !== 1 || !likely(d)) { run = []; return; }
      run.push(d);
      if (run.length >= 5 && !d.isBoard && !off.some(function (x) { return x.d === d || x.run; })) {
        off.push({ d: d, p: pw(d), why: run.length + '일째 연달아 근무', n: offCount(d), run: 1 });
      }
    });
    off.sort(function (a, b) { return (b.w || 0) - (a.w || 0) || b.p - a.p || (a.d.iso < b.d.iso ? -1 : 1); });
    jo.sort(function (a, b) { return b.t - a.t; });
    return { off: off.slice(0, 2).sort(function (a, b) { return a.d.iso < b.d.iso ? -1 : 1; }), jo: jo.slice(0, 1) };
  }
  // 문장 카드 — 제미나이 브리핑처럼 AI가 말로 풀어 주는 느낌(12/20 사용자). 굵게 = 핵심 숫자. 지금 문장은 같은 숫자로 만든 것, 나중에 서버 AI가 바꿔 씀
  function B(s) { return '<b>' + e(s) + '</b>'; }
  function dayName(d) { var w = (d.label.match(/\((.)\)/) || ['', ''])[1]; return d.label.replace(/\(.*/, '') + (w ? ' ' + w + '요일' : ''); }
  var BI = {
    work: '<path d="M4 20V9l8-5 8 5v11"/><path d="M9 20v-6h6v6"/>',
    wx: '<path d="M7 18h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7 11a3.5 3.5 0 0 0 0 7z"/>',
    next: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>',
    off: '<path d="M5 18c2-6 5-9 14-12-1 9-5 13-11 13"/><path d="M5 18l6-6"/>',
    jo: '<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>'
  };
  function card(k, title, body, src, acts, i) {
    return '<article class="bf-card" style="--i:' + i + '"><p class="bf-ct"><svg viewBox="0 0 24 24" aria-hidden="true">' + BI[k] + '</svg>' + e(title) + '</p>'
      + '<div class="bf-p">' + body + '</div>'
      + ((acts || []).length ? '<div class="bf-acts">' + acts.join('') + '</div>' : '')
      + (src ? '<p class="bf-src">' + e(src) + '</p>' : '') + '</article>';
  }
  function chip(t, attr) { return '<button type="button" class="bf-chip" ' + (attr || '') + '>' + e(t) + '</button>'; }
  function workSay(d, when) {
    var K = kindOf(d), m = myOf(d), kn = K.k === 'danbu' ? '단부제' : K.t;
    if (d.isBoard) {
      if (!m && outOf(d)) return when + ' ' + B(dayName(d)) + '은 ' + kn + ' 날이고, ' + e(outSay(outOf(d))) + '. ' + B('배치 휴무') + '라 근무 가능성은 0%예요.';
      if (!m && offOf(d)) return when + ' ' + B(dayName(d)) + '은 본배치 근무표에 ' + B(offRo(d)) + ' 올라 있어요.';
      if (!m) return when + ' ' + B(dayName(d)) + ' 본배치에 홍구님 이름이 안 보여요. 배치표를 한 번 확인해 보세요.';
      if (m.work) return when + ' ' + B(dayName(d)) + '은 ' + kn + ' 날이고, ' + B((K.k === 'two' && m.part ? m.part + '부 ' : '') + m.no + '번 근무') + '예요.' + (m.tee ? ' 티오프는 ' + B(m.tee) + '이에요.' : '');
      var bp = J.board && J.board[m.part];
      return when + ' ' + B(dayName(d)) + '은 ' + kn + ' 날이고, 홍구님은 ' + B('스페어 ' + Math.max(1, m.no - m.cut) + '번') + '이에요. ' + (bp ? bp.cut + '팀까지 근무라 ' : '') + '본배치 뒤에 팀이 더 붙으면 올라갈 수 있어요.';
    }
    if (m && m.off) return when + ' ' + B(dayName(d)) + '은 가배치 근무표에 ' + B(m.off) + '(으)로 올라 있어요.';
    if (m && m.prob != null) {
      var X = wxCalc(d), s = when + ' ' + B(dayName(d)) + '은 ' + kn + ' 날이고, 근무 가능성은 ' + B(m.prob + '%') + '(' + word(m.prob) + ')예요.';
      if (X && !X.A && X.p1 != null && X.p1 !== X.p0) s += ' 다만 ' + X.why + ' 예보대로 오면 ' + B(X.p1 + '%') + '까지 내려갈 수 있어요.';
      return s;
    }
    return when + ' ' + B(dayName(d)) + '은 아직 차례를 셀 수 없어요.';
  }
  function wxSay(d) {
    var w = wxOf(d); if (!w) return '아직 골프장 예보가 안 나왔어요.';
    var k = wxKind(w.code), g = gearOf(w), wet = (k === 'rain' || k === 'snow' || k === 'storm') && w.pop >= 30;
    var s = '골프장 예보는 ' + WXW[k] + ', 아침 ' + B(w.lo + '°') + ' 낮 ' + B(w.hi + '°') + '예요.' + (wet ? ' ' + (k === 'snow' ? '눈' : '비') + ' 올 확률은 ' + w.pop + '%예요.' : '');
    s += g.length ? ' ' + B(g.slice(0, 2).join(', ')) + (g.length > 2 ? ' 말고도 ' + g.slice(2).join(', ') : '') + ' 챙기세요.' : ' 특별히 더 챙길 건 없어요.';
    return s;
  }
  // 브리핑 v3(12/20 사용자 사진 두 장 — 하늘색→연두 바탕, 큰 제목, 섹션마다 한 줄 말 + 큰 둥근 카드: 파란 날씨 카드·막대그래프·목록)
  function md2(d) { return d.label.replace(/\(.*/, ''); }
  function wk(d) { return (d.label.match(/\((.)\)/) || ['', ''])[1]; }
  function bigWx(k) { return wxIcon(k).replace('class="wx-i ', 'class="bv-wi '); }
  function weekBars(list) {
    // 이번 주 근무 가능성 — 날마다 막대 하나(0~100%), 50% 점선, 날씨로 줄어들 날은 빨간 막대 + 줄어든 값
    var bars = list.map(function (x, k) {
      var v = x.v == null ? 0 : x.v, h = Math.max(4, v);
      return '<li class="' + (x.cls || '') + '" style="--k:' + k + '"><span class="bv-bt">' + e(x.top) + '</span><span class="bv-col"><i style="height:' + h + '%"></i>'
        + (x.v1 != null && x.v1 < v ? '<i class="dn" style="height:' + Math.max(4, x.v1) + '%"></i>' : '') + '</span>'
        + '<b>' + e(x.day) + '</b><small>' + e(x.date) + '</small></li>'; }).join('');
    return '<div class="bv-chart" role="img" aria-label="' + e(list.map(function (x) { return x.date + ' ' + x.top; }).join(', ')) + '"><span class="bv-mid" aria-hidden="true"><em>50%</em></span><ol>' + bars + '</ol></div>';
  }
  // 움직임 도우미(12/20 사용자 "나우 브리프처럼 자연스럽게") — 제목 낱말 차례로, 숫자는 0에서 올라감, 카드는 화면에 들어올 때 떠오름
  function words(t) { return String(t).split(' ').map(function (w, k) { return '<span class="wd" style="--w:' + k + '">' + e(w) + '</span>'; }).join(' '); }
  function cnt(t) { return e(t).replace(/\d+/, function (n) { return '<span class="bvn" data-to="' + n + '">' + n + '</span>'; }); }
  function countUp(el) {
    var to = +el.getAttribute('data-to'), t0 = 0; if (!(to > 0)) return;
    el.textContent = '0';
    setTimeout(function () {   // 카드가 거의 자리 잡은 뒤에 천천히 올라감
      var step = function (ts) { if (!t0) t0 = ts; var k = Math.min(1, (ts - t0) / 1500), v = Math.round(to * (1 - Math.pow(1 - k, 4))); el.textContent = v; if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }, 350);
  }
  // 나오는 차례(12/20 사용자 "글이 먼저 편안하게, 그다음 위젯") — 화면에 들어온 것을 줄 세워 하나씩 내보냄.
  // 처음 열 땐 제목·인사가 다 나온 뒤 시작, 한 줄 말 → (잠깐 쉼) → 그 카드 순서
  function reveal(ov) {
    var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var els = [].slice.call(ov.querySelectorAll('.bv-say:not(.rv), .bv-card:not(.rv), .bv-news:not(.rv)'));
    els.forEach(function (x) { x.classList.add('rv'); });
    var show = function (x) { x.classList.add('in'); if (!still) x.querySelectorAll('.bvn').forEach(countUp); };
    if (still || !('IntersectionObserver' in window)) { els.forEach(show); return; }
    var Q = ov._bvQ || (ov._bvQ = { list: [], busy: false, at: Date.now() + 1500 });   // 제목 끝날 때까지 대기
    var order = function (a, b) { return els.indexOf(a) - els.indexOf(b); };
    var pump = function () {
      if (Q.busy || !Q.list.length) return;
      var wait = Q.at - Date.now();
      if (wait > 0) { Q.busy = true; setTimeout(function () { Q.busy = false; pump(); }, wait); return; }
      var x = Q.list.shift(); show(x);
      var say = x.classList.contains('bv-say');
      Q.at = Date.now() + (say ? 520 : 650);   // 말을 읽을 틈을 주고 카드, 카드 뒤엔 짧게
      pump();
    };
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (x) { if (x.isIntersecting) { io.unobserve(x.target); Q.list.push(x.target); } });
      Q.list.sort(order); pump();
    }, { root: ov.querySelector('.bv-in'), threshold: .1, rootMargin: '0px 0px -4% 0px' });
    els.forEach(function (x) { io.observe(x); });
  }
  function briefStatus(ov, loading) {
    ov.innerHTML = '<section class="bv-in bf-status">' + (loading ? '<div class="brief-wait"></div>' : '<p role="status">브리핑을 불러오지 못했어요.</p>')
      + (loading ? '' : '<button type="button" class="bv-home" data-retry>다시 시도</button>')
      + '<button type="button" class="bv-home" data-bfclose>홈으로</button></section>';
    ov.querySelector('[data-bfclose]').onclick = function () { DidiWait.cancel(); ov.hidden = true; briefSeq++; briefUncover(); bfBack(); };
    if (!loading) ov.querySelector('[data-retry]').onclick = briefOpen;
  }
  var briefSeq = 0, coverT = 0;
  // 열기(12/20 사용자 "불러오는 중에 아직 덜 가려진 홈이 깜빡깜빡") — 브리핑이 스르르 덮이는 동안 밑의 홈도 같이 뿌옇게 물러나고,
  // 다 덮이면 홈을 아예 안 그린다. 그래야 브리핑 무늬를 폰이 그리는 사이 홈(띠의 움직이는 빛 등)이 비쳐 깜빡이지 않는다
  function briefCover() {
    var b = document.body; clearTimeout(coverT);
    b.classList.remove('bf-back', 'bf-wake', 'bf-under'); b.classList.add('bf-cover');
    coverT = setTimeout(function () { if (!$('bfOv') || $('bfOv').hidden) return; b.classList.add('bf-under'); }, 720);
  }
  // 폰 뒤로가기(12/20 사용자 "뒤로가기 누르면 앱이 나가져 당황 → 홈화면으로") — 브리핑을 열 때 히스토리에 한 칸 쌓아,
  // 뒤로가기는 그 칸만 되감고 브리핑을 [홈으로]처럼 닫는다. 직접 닫을 땐 쌓은 칸을 되감아 정리(메뉴와 같은 방식, app.js menuThen)
  var bfPushed = false;
  function bfBack(fn) {
    if (!(bfPushed && history.state && history.state.bf)) { bfPushed = false; if (fn) fn(); return; }
    bfPushed = false;
    var done = false, go = function () { if (done) return; done = true; window.removeEventListener('popstate', go); if (fn) fn(); };
    window.addEventListener('popstate', go);
    history.back();
    setTimeout(go, 250);
  }
  window.addEventListener('popstate', function () {
    var ov = $('bfOv'); if (!ov || ov.hidden || ov.classList.contains('out')) return;
    bfPushed = false;
    if (ov._shut) ov._shut(true); else { ov.hidden = true; briefSeq++; briefUncover(); }
  });
  function briefUncover() { clearTimeout(coverT); document.body.classList.remove('bf-cover', 'bf-under', 'bf-back', 'bf-wake'); }
  // ── 브리핑 네 판(12/21 사용자) ── 알림과 화면이 바뀌는 때를 넷으로 나눈다.
  //  ① 아침 6:30 '오늘 브리핑' — 오늘 일정 구조(그날 모양·부마다 팀 수와 티오프·내 자리·출발 시각)
  //  ② 백대기 '내일 브리핑' — 내 백대기 시각(티오프-50분)에 내일 예상 근무 환경. 오늘 근무가 없거나 스페어면 정오 정각
  //  ③ 가배치가 올라오면 '가배치 브리핑' — 내일 근무 환경 중심(가배치 번호·다시 구한 근무 가능성·반영된 휴무·조출 수)
  //  ④ 본배치가 올라오면 '본배치 브리핑' — 더 자세히(부·번호·티오프·코스·출발·도착·백대기, 스페어면 몇 번째)
  //  1부 근무자는 아침 6:30과 백대기가 30분 안으로 겹치면 한 장으로 합친다(12/21 사용자 — 겹치는 시간대 보고 뒤 결정).
  //  스페어에서 근무로 올라가면 서버가 바로 알림을 보내고, 화면은 오늘 근무로 바뀐다.
  function toMin(t) { var m = String(t || '').match(/(\d{1,2}):(\d{2})/); return m ? +m[1] * 60 + +m[2] : null; }
  function fromMin(n) { n = ((n % 1440) + 1440) % 1440; return ('0' + Math.floor(n / 60)).slice(-2) + ':' + ('0' + n % 60).slice(-2); }
  function dayAt(iso) { return (J.days || []).filter(function (x) { return x.iso === iso; })[0] || null; }
  var BF_DAWN = 390, BF_NOON = 720, BF_MERGE = 30;
  function briefEd() {
    var now = kstNow(), today = now.toISOString().slice(0, 10), mins = now.getUTCHours() * 60 + now.getUTCMinutes();
    var tom = new Date(Date.parse(today + 'T12:00:00Z') + 864e5).toISOString().slice(0, 10);
    var dT = dayAt(today), dN = dayAt(tom), sb = null;
    if (J.boardISO === today && J.mine && J.mine.work && toMin(J.mine.tee) != null) sb = J.trip ? toMin(J.trip.standby) : toMin(J.mine.tee) - (today>='2027-01-01'?45:50);
    var at = sb != null ? sb : BF_NOON, ed;
    if (sb != null && sb - BF_DAWN <= BF_MERGE) at = toMin(J.trip?.tee || J.mine.tee);   // 합친 판이면 화면은 티오프 뒤에 내일로 넘어간다
    if (J.boardISO === tom && dN) ed = 'main';
    else if (dN && dN.line && dN.line.gaOrder) ed = 'ga';
    else if (mins >= at && dN) ed = 'standby';
    else if (mins >= BF_DAWN && dT) ed = sb != null && sb - BF_DAWN <= BF_MERGE ? 'merge' : 'dawn';
    else ed = J.boardISO === today && dT ? 'main0' : dT ? 'dawn' : 'standby';
    if (window.BF_ED) ed = window.BF_ED;   // 샘플에서 판을 골라 볼 때만
    var tomorrow = ed === 'standby' || ed === 'ga' || ed === 'main';
    return { ed: ed, dT: dT, dN: dN, sb: sb, tomorrow: tomorrow, target: tomorrow ? dN : dT || dN };
  }
  // 그날 시각 — 백대기 = 티오프-50분, 도착 = 티오프-60분, 출발 = 도착 - 내 출근 시간(설정에 적은 값)
  function timesOf(tee,iso) {
    var trip=J.trip;
    if (trip && iso===J.boardISO) return {tee:trip.tee,crs:trip.fixed?'':(String(tee).match(/\b(IN|OUT)\b/i)||['',''])[1].toUpperCase(),lv:trip.leave,arr:trip.arrive,report:trip.report,fixed:trip.fixed,sb:trip.standby+(trip.bagEnd?'~'+trip.bagEnd:'')};
    var t = toMin(tee); if (t == null) return null;
    var c = +J.commute || 0;
    return { tee: fromMin(t), crs: (String(tee).match(/\b(IN|OUT)\b/i) || ['', ''])[1].toUpperCase(), report:iso>='2027-01-01'?fromMin(t-50):'', sb: iso>='2027-01-01'?fromMin(t-45)+'~'+fromMin(t-30):fromMin(t-50), arr: fromMin(t - 60), lv: c > 0 ? fromMin(t - 60 - c) : '' };
  }
  function kv(rows) { return '<ul class="bv-kv">' + rows.filter(Boolean).map(function (r, k) { return '<li style="--k:' + k + '"><span>' + e(r[0]) + '</span><b>' + e(r[1]) + '</b></li>'; }).join('') + '</ul>'; }
  function teamsTxt(d) {
    var K = kindOf(d), t = d.teams || {}, one = function (x) { return !x ? '' : x.board != null ? x.board + '팀' : x.pred != null ? predN(x) + '팀' + (!x.wide && x.lo != null && x.hi != null && x.hi > x.lo ? ' (' + x.lo + '~' + x.hi + ')' : '') : ''; };
    if (K.k === 'danbu') return one(t['2'] || t['1']);
    return ['1', '2'].filter(function (q) { return t[q]; }).map(function (q) { return q + '부 ' + one(t[q]); }).join(' · ');
  }
  // 부마다 티오프 첫·끝(본배치 칸에서)
  function partSpan(p) {
    var bp = J.board && J.board[p]; if (!bp) return '';
    var ts = bp.rows.filter(function (r) { return r.work && toMin(r.tee) != null; }).map(function (r) { return toMin(r.tee); });
    if (!ts.length) return bp.cut + '팀';
    return bp.cut + '팀 · ' + fromMin(Math.min.apply(null, ts)) + '~' + fromMin(Math.max.apply(null, ts));
  }
  function workCard(d, when, mode) {
    var K = kindOf(d), m = myOf(d), say = '', big = '', sub = '', track = '', extra = '', tag = '';
    if (d.isBoard && m) {
      var bp = J.board && J.board[m.part], cut = bp ? bp.cut : m.cut, T = m.work ? timesOf(m.tee,J.boardISO) : null;
      big = (K.k === 'two' && m.part ? m.part + '부 ' : '') + (m.work ? m.no + '번' : '스페어 ' + Math.max(1, m.no - m.cut) + '번');
      sub = m.work ? (T ? T.tee + ' 티오프' + (T.crs ? ' · ' + T.crs + '코스' : '') : '근무') : m.no + '번 · ' + cut + '팀까지 근무';
      var tot = Math.max(m.no + 4, cut + 4), pc = function (v) { return (v / tot * 100).toFixed(1) + '%'; };
      track = '<div class="bv-track" aria-hidden="true"><span class="w" style="width:' + pc(cut) + '"></span><span class="me" style="left:' + pc(m.no - .5) + '"></span></div>'
        + '<p class="bv-tl"><span>근무 ' + cut + '팀</span><span>나 ' + m.no + '번</span></p>';
      if (T && mode !== 'brief') extra = kv([T.lv ? ['집에서 출발', T.lv] : null, ['도착', T.arr], T.report?['출근 보고',T.report]:null, [T.fixed?'출석 확인':'백대기', T.sb], ['티오프', T.tee + (T.crs ? ' ' + T.crs : '')]]);
      if (!m.work) extra = '<p class="bv-note">본배치 뒤에 팀이 더 붙으면 올라갈 수 있어요. 올라가면 바로 알려 드려요.</p>';
      // 가배치 N번 → 본배치 M번(12/21 사용자). 부가 나뉘는 날 다른 부로 옮겼으면 부도 같이
      if (m.ga && m.ga.pos) {
        var gp = K.k === 'two' && m.ga.part !== 'd' ? m.ga.part + '부 ' : '', bpn = K.k === 'two' && m.part ? m.part + '부 ' : '';
        var mv = m.ga.pos === m.no && gp === bpn ? '가배치 때와 같은 ' + bpn + m.no + '번이에요.'
          : '가배치 ' + gp + m.ga.pos + '번 → 본배치 ' + bpn + m.no + '번' + (gp === bpn ? (m.no < m.ga.pos ? ' (' + (m.ga.pos - m.no) + '칸 앞으로)' : ' (' + (m.no - m.ga.pos) + '칸 뒤로)') : '');
        extra = '<p class="bv-note">' + e(mv) + '</p>' + extra;
      }
      say = when + '은 ' + B(K.t) + ' 날, ' + (m.work ? B((K.k === 'two' && m.part ? m.part + '부 ' : '') + m.no + '번 근무') + '예요.' : B('스페어') + '예요.');
      tag = '본배치';
    } else if (m && m.off) {
      big = m.off; sub = '가배치 근무표'; say = when + '은 가배치 근무표에 ' + B(m.off) + '(으)로 올라 있어요.'; tag = '가배치';
    } else if (m && m.prob != null) {
      var ga = d.line && d.line.gaOrder;
      big = ga ? '가배치 ' + m.pos + '번' : m.prob + '%';
      sub = ga ? '근무 가능성 ' + m.prob + '% · ' + word(m.prob) : '예상 ' + m.pos + '번째 · ' + word(m.prob);
      var X = wxCalc(d);
      say = when + '은 ' + B(K.t) + ' 날, ' + (ga ? B('가배치 ' + m.pos + '번') + '이고 근무 가능성은 ' + B(m.prob + '%') + '예요.' : '근무 가능성은 ' + B(m.prob + '%') + '(' + word(m.prob) + ')예요.');
      if (X && !X.A && X.p1 != null && X.p1 < m.prob) extra = '<p class="bv-note">' + e(X.why) + ' 예보대로 오면 ' + X.p1 + '%까지 내려갈 수 있어요.</p>';
      tag = ga ? '가배치' : '예상';
    } else if (outOf(d)) { big = '배치 휴무'; sub = outSay(outOf(d)); say = when + '은 ' + B('배치 휴무') + '예요. 대바로 다시 들어갈 수 있어요.'; tag = '본배치';
    } else if (offOf(d)) { big = offOf(d); sub = '본배치 근무표'; say = when + '은 본배치 근무표에 ' + B(offRo(d)) + ' 올라 있어요.'; tag = '본배치';
    } else if (d.isBoard) { big = '이름 없음'; sub = '배치표를 한 번 확인해 보세요'; say = when + ' 본배치에 내 이름이 없어요.'; tag = '본배치';
    } else if (d.closed) { big = '휴장'; sub = closedSay(d); say = when + '은 ' + B('휴장') + '이에요.'; tag = '';
    } else { big = '못 셈'; sub = d.stop || '줄에서 내 이름을 못 찾았어요'; say = when + ' 차례는 아직 셀 수 없어요.'; }
    return '<p class="bv-say">' + say + '</p><section class="bv-card glass"><p class="bv-ch">' + e(when) + ' 근무' + (tag ? '<span>' + tag + '</span>' : '') + '</p><p class="bv-big">' + cnt(big) + '</p><p class="bv-sub">' + e(sub) + '</p>' + track + extra
      + '<div class="bv-btns"><button type="button" class="bv-btn" data-bfgo="fc">배치표 보기</button></div></section>';
  }
  // ① 오늘 일정 구조 — 그날 모양과 부마다 팀 수·티오프
  function dayShape(d, when) {
    var K = kindOf(d), rows = [['그날 모양', K.t]];
    if (d.isBoard && J.board) {
      var ps = Object.keys(J.board).sort();
      ps.forEach(function (p) { rows.push([K.k === 'danbu' && p !== '3' ? '팀 수 · 티오프' : p + '부', partSpan(p)]); });
    } else { var tt = teamsTxt(d); if (tt) rows.push(['예상 팀 수', tt]); }
    return '<p class="bv-say">' + e(when) + ' 하루는 이렇게 흘러가요.</p><section class="bv-card glass"><p class="bv-ch">' + e(when) + ' 일정<span>' + (d.isBoard ? '본배치' : '예상') + '</span></p>' + kv(rows) + '</section>';
  }
  // ②③ 내일 근무 환경 — 예상 팀 수·마감선·신청(가배치면 실제 반영) 수
  function envCard(d, ga) {
    var K = kindOf(d), L = d.line, rows = [['그날 모양', K.t]];
    var tt = teamsTxt(d); if (tt) rows.push(['예상 팀 수', tt]);
    var bk = sumTeams(d, 'booked'); if (bk != null) rows.push(['지금 예약', bk + '팀']);
    if (L && L.cut) rows.push(['예상 근무선', '줄 ' + cutPos(L) + '번째까지' + (L.lo != null && L.hi != null ? ' (' + L.lo + '~' + L.hi + '팀)' : '')]);
    var cnts = {};
    if (ga) { var GR = gaResult(d); if (GR) cnts = GR.cnt; }
    else (d.applies || []).forEach(function (a) { if (a.cancelled || a.cancelOnly) return; var f = famOf(a.group || a.kind); (cnts[f] || (cnts[f] = {}))[a.name] = 1; });
    var parts = ['휴무', '조출', '찾근', '후출'].map(function (g) { var c = cnts[g]; var n = typeof c === 'number' ? c : c ? Object.keys(c).length : 0; return n ? g + ' ' + n : ''; }).filter(Boolean);
    rows.push([ga ? '가배치 반영' : '신청 글', parts.length ? parts.join(' · ') : '없음']);
    return '<p class="bv-say">' + (ga ? '가배치가 나와서 내일 줄을 다시 셌어요.' : '내일 근무 환경을 미리 봐 두세요.') + '</p><section class="bv-card glass"><p class="bv-ch">내일 근무 환경<span>' + (ga ? md(L.gaOrder.at) + ' 가배치' : '예상') + '</span></p>' + kv(rows) + '</section>';
  }
  // ★이름이 '날씨 영향' 카드(wxCard)와 겹쳐 근무 예측 화면의 날씨 영향 카드를 덮어썼다(12/22) — 브리핑용은 따로 부른다
  function wxBrief(d, when, i) {
    var w = wxOf(d); if (!w) return '';
    var k = wxKind(w.code), g = gearOf(w), nx = J.days[i + 1], wn = nx && wxOf(nx);
    var row = J.days.slice(i, i + 5).filter(function (x) { return wxOf(x); }).map(function (x, k2) { var y = wxOf(x);
      return '<li style="--k:' + k2 + '"><span>' + e(x === d ? when : wk(x)) + '</span>' + bigWx(wxKind(y.code)) + '<b>' + y.hi + '°</b><small>' + y.lo + '°</small></li>'; }).join('');
    return '<p class="bv-say">' + WXW[k] + (/(비|눈)/.test(WXW[k]) && w.pop >= 30 ? '(' + w.pop + '%)' : '') + ' 예보예요. 최저 기온은 ' + B(w.lo + '°') + '예요.</p>'
      + '<section class="bv-card sky"><p class="bv-ch">골프장 날씨</p><ol class="bv-wrow">' + row + '</ol><hr>'
      + '<p class="bv-k">챙길 것</p><p class="bv-v">' + e(g.length ? g.join(', ') : '특별히 더 챙길 건 없어요') + '</p>'
      + (wn ? '<p class="bv-k">' + e(wk(nx)) + '요일 날씨</p><p class="bv-v">' + e(WXW[wxKind(wn.code)] + ', 최저 ' + wn.lo + '° 최고 ' + wn.hi + '°') + '</p>' : '') + '</section>';
  }
  function weekCard(i) {
    var list = J.days.slice(i, i + 7).map(function (x) {
      var mm = myOf(x), v = null, top = '—', cls = '', v1 = null;
      if (x.isBoard) { v = mm && mm.work ? 100 : 8; top = mm ? (mm.work ? '근무' : '스페어') : offOf(x) || (outOf(x) ? '순번 밖' : '—'); cls = 'bd'; }
      else if (mm && mm.prob != null) { v = mm.prob; top = v + '%'; var X = wxCalc(x); if (X && !X.A && X.p1 != null && X.p1 < v) { v1 = X.p1; top = X.p1 + '%'; cls = 'cutx'; } }
      if (x.closed) top = '휴장';
      return { v: v, v1: v1, top: top, cls: cls, day: wk(x), date: md2(x) }; });
    var probs = list.filter(function (x) { return x.cls !== 'bd' && x.v != null; }), good = probs.filter(function (x) { return (x.v1 != null ? x.v1 : x.v) >= 70; }).length,
      shaky = probs.filter(function (x) { var v = x.v1 != null ? x.v1 : x.v; return v >= 30 && v < 70; }).length;
    return '<p class="bv-say">이번 주 근무 흐름을 확인해 보세요.</p><section class="bv-card glass"><p class="bv-big">' + cnt(String(good)) + '<small>일</small> <span class="bv-dim">근무 유력</span></p><p class="bv-sub">흔들리는 날 ' + shaky + '일 · 어려운 날 ' + (probs.length - good - shaky) + '일</p>'
      + weekBars(list) + '<ul class="bv-lg"><li><i class="a"></i>근무 가능성</li><li><i class="r"></i>날씨대로 오면</li></ul></section>';
  }
  function picksCard(d) {
    var R = recs(d), h = '';
    if (R.off.length) h += '<p class="bv-say">쉬어 갈 만한 날을 골라 봤어요.</p><section class="bv-card glass"><ul class="bv-pick">' + R.off.map(function (x, k) {
      return '<li style="--k:' + k + '"><b>' + e(md2(x.d)) + '<small>' + e(wk(x.d)) + '</small></b><span>' + e(x.why) + '</span><em>' + x.p + '%</em>' + (x.n ? '<i>휴무 신청 ' + x.n + '명</i>' : '') + '</li>'; }).join('') + '</ul><p class="bv-note">%는 근무 가능성이에요</p></section>';
    if (R.jo.length) { var j = R.jo[0];
      h += '<p class="bv-say">조출하면 근무를 챙길 수 있는 날이에요.</p><section class="bv-card glass"><ul class="bv-pick"><li><b>' + e(md2(j.d)) + '<small>' + e(wk(j.d)) + '</small></b><span>예상 ' + j.t + '팀, 근무가 흔들리는 날</span><em>' + j.p + '%</em></li></ul></section>'; }
    return h;
  }
  var BF_TITLE = { dawn: '오늘 브리핑', merge: '오늘 브리핑', main0: '오늘 브리핑', standby: '내일 브리핑', ga: '가배치 브리핑', main: '본배치 브리핑' };
  // Keep the preview on the same edition as the full briefing, even if the
  // user is looking at a different roster. checked is the fetch time.
  var briefAccount = 0, previewRequest = 0, checked = 0, checking = false, failed = false;
  function notifyHome() { window.dispatchEvent(new Event('home:forecast')); }
  function publishForecast(j) {
    if (!j || j.ok === false || !Array.isArray(j.days)) throw Error('forecast unavailable');
    J = j;
    checked = Date.now();
    failed = false;
    notifyHome();
  }
  window.addEventListener('home:reset', function () {
    briefAccount++; briefSeq++; previewRequest++;
    J = null; checked = 0; checking = failed = false;
    if ($('bfStrip')) briefStrip();
  });
  // 광장에는 휴장 일정만 제공한다. 개인별 순번과 출근 자료는 제외한다.
  window.plazaClosures = function () {
    if (!checked || failed || Date.now()-checked>360000 || !J?.days) return [];
    return J.days.filter(d=>d.closed===true||d.closed===1).map(d=>d.iso);
  };
  window.homeBriefInfo = function () {
    var facts = [], info = { facts: facts, checked: checked, checking: checking, failed: failed };
    if (!J || !Array.isArray(J.days)) return info;
    var p = briefEd(), d = p.target;
    if (!d) return info;
    info.title = BF_TITLE[p.ed]; info.iso = d.iso;
    var m = myOf(d), w = wxOf(d);
    if (d.closed) { facts.push('휴장'); var no = nextOpen(d); if (no) facts.push(no.label + ' 영업'); }
    else if (d.isBoard && d.iso === J.boardISO && m) {
      if (m.work) {
        var t = timesOf(m.tee, d.iso);
        if (t && t.lv && (p.tomorrow || toMin(t.lv) >= toMin(kstNow().toISOString().slice(11, 16)))) facts.push(t.lv + ' 출발');
        if (t && t.tee && !t.fixed) facts.push('티오프 ' + t.tee);
        if (m.no) facts.push('근무 순번 ' + m.no + '번');
      } else if (m.no > m.cut) facts.push('스페어 ' + (m.no - m.cut) + '번째');
    } else if (offOf(d) || (m && m.off)) facts.push(offOf(d) || m.off);
    else if (outOf(d)) facts.push('순번 제외');
    else if (m && m.prob != null) {
      facts.push('근무 가능성 ' + m.prob + '%');
      if (d.line.gaOrder && m.pos) facts.push('가배치 ' + m.pos + '번');
    }
    if (w && Number.isFinite(w.code)) {
      var temps = Number.isFinite(w.lo) && Number.isFinite(w.hi) ? ' ' + Math.round(w.lo) + '° / ' + Math.round(w.hi) + '°' : '';
      facts.push(WXW[wxKind(w.code)] + temps);
    }
    return info;
  };
  function briefHTML() {
    var P = briefEd(), ed = P.ed, now = kstNow(), nm = String(J.me || '').slice(1) || '캐디';
    var tomorrowEd = P.tomorrow, d = P.target;
    if (!d) return '<section class="bv-in bf-status"><p>아직 브리핑할 일정이 없어요.</p><button type="button" class="bv-home" data-bfclose>홈으로</button></section>';
    var i = J.days.indexOf(d), when = tomorrowEd ? '내일' : '오늘', sec = [], hello = '';
    if (ed === 'dawn' || ed === 'merge' || ed === 'main0') {
      hello = nm + '님, 오늘 하루를 먼저 그려 봤어요.';
      sec.push(workCard(d, '오늘', ed === 'main0' ? 'full' : 'full'));
      sec.push(dayShape(d, '오늘'));
      sec.push(wxBrief(d, '오늘', i));
      if (ed === 'merge' && P.dN) { var mN = myOf(P.dN), KN = kindOf(P.dN);
        sec.push('<p class="bv-say">백대기 전에 내일도 미리 봐 두세요.</p><section class="bv-card glass"><p class="bv-ch">내일 근무 환경<span>예상</span></p>'
          + kv([['그날 모양', KN.t], teamsTxt(P.dN) ? ['예상 팀 수', teamsTxt(P.dN)] : null, mN && mN.prob != null ? ['내 근무 가능성', mN.prob + '% · ' + word(mN.prob)] : null]) + '</section>'); }
    } else if (ed === 'standby') {
      hello = nm + '님, 내일 근무 환경을 미리 정리했어요.';
      sec.push(workCard(d, '내일', 'brief')); sec.push(envCard(d, false)); sec.push(wxBrief(d, '내일', i)); sec.push(weekCard(i)); sec.push(picksCard(d));
    } else if (ed === 'ga') {
      hello = nm + '님, 내일 가배치가 나왔어요.';
      sec.push(workCard(d, '내일', 'brief')); sec.push(envCard(d, true)); sec.push(wxBrief(d, '내일', i)); sec.push(weekCard(i)); sec.push(picksCard(d));
    } else {
      hello = nm + '님, 내일 본배치가 나왔어요.';
      sec.push(workCard(d, '내일', 'full')); sec.push(dayShape(d, '내일')); sec.push(wxBrief(d, '내일', i)); sec.push(weekCard(i)); sec.push(picksCard(d));
    }
    return '<div class="bv-in">'
      + '<header class="bv-hd"><h1 class="bv-t">' + words(BF_TITLE[ed] + ' 도착!') + '</h1><p class="bv-s">' + e(hello) + '</p></header>'
      + sec.join('')
      + '<p class="bv-foot">참고용 어림이에요. 그날 기준은 본배치예요. ' + (now.getUTCMonth() + 1) + '/' + now.getUTCDate() + ' ' + hm(Date.now()) + ' 기준</p>'
      + '<button type="button" class="bv-home" data-bfclose>홈으로</button></div>';
  }
  function briefOpen() {
    var ov = $('bfOv');
    if (!ov) { ov = document.createElement('div'); ov.id = 'bfOv'; ov.className = 'bf bv'; ov.setAttribute('data-theme', 'fc'); ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', '오늘의 브리핑'); document.body.appendChild(ov); }
    var seq = ++briefSeq;
    ov.classList.remove('out');
    ov._shut = null;
    briefStatus(ov, true); ov.hidden = false; briefCover();
    var doneLoading = DidiWait.begin('브리핑을 준비해요', ov.querySelector('.brief-wait'));
    if (!(history.state && history.state.bf)) { try { history.pushState({ bf: 1 }, ''); bfPushed = true; } catch (x) { /* 무해 */ } }
    fetch('/api/forecast/me', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
      if (seq !== briefSeq) return;
      if (!j || j.ok === false || !Array.isArray(j.days)) throw Error('forecast unavailable');
      publishForecast(j); ov._bvQ = null; ov.innerHTML = briefHTML();
      reveal(ov);
      // 닫기(12/20 사용자 2차 "뿌애지다가 서서히 선명하게 홈화면이") — 브리핑은 옅어지고, 그 밑의 홈은 흐린 채로 비쳐 나와 천천히 또렷해진다
      var shut = function (noBack) {
        if (ov.classList.contains('out')) return;
        if (noBack !== true) bfBack();
        var b = document.body, calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
        try { localStorage.setItem('bfSeen', briefKey()); } catch (x) { /* 무해 */ }
        clearTimeout(coverT); b.classList.remove('bf-cover', 'bf-under');
        var done = false, end = function () { if (done) return; done = true; b.classList.remove('bf-back', 'bf-wake'); if (seq !== briefSeq) return; ov.hidden = true; ov.classList.remove('out'); if ($('bfStrip')) briefStrip(); };
        if (calm) { end(); return; }
        b.classList.add('bf-back'); void b.offsetWidth;
        b.classList.add('bf-wake'); ov.classList.add('out');
        requestAnimationFrame(function () { requestAnimationFrame(function () { b.classList.remove('bf-back'); }); });
        setTimeout(end, 1150);
      };
      ov._shut = shut;
      ov.querySelector('[data-bfclose]').addEventListener('click', function () { shut(); });
      ov.querySelectorAll('[data-bfgo]').forEach(function (b) { b.addEventListener('click', function () { shut(true); bfBack(function () { if (window.menuOpen) try { menuOpen(); } catch (x) { /* 무해 */ } open(); }); }); });
      // 캐디 뉴스(12/20 사용자) — 이레 안에 올라온 새 글이 있으면 맨 끝에 큰 뉴스 카드
      if (window.newsCardHTML) fetch('/api/news?brief=1', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (nj) {
        if (seq !== briefSeq) return;
        var p = nj && (nj.posts || [])[0], ft = ov.querySelector('.bv-foot');
        if (!p || !ft || p.at > Date.now() || Date.now() - p.at > 7 * 864e5) return;
        ft.insertAdjacentHTML('beforebegin', '<p class="bv-say">캐디 일에 영향을 주는 소식이 있어요.</p>' + window.newsCardHTML(p));
        reveal(ov);
        var c = ov.querySelector('[data-newsgo]'), go = function () { shut(true); bfBack(function () { if (window.newsOpen) newsOpen(p.id); }); };
        c.addEventListener('click', go);
      }).catch(function () { /* 뉴스 없이도 브리핑은 그대로 */ });
    }).catch(function () { if (seq === briefSeq) briefStatus(ov, false); }).finally(doneLoading);
  }
  // 홈 맨 위 브리핑 띠(12/20 사용자 "딱 키자마자 존재감 있는 곳") — '오늘 내 상황' 카드 바로 위, 하늘색 판 + 떠다니는 빛.
  //  한 줄 요약(내 차례·날씨)만 보여 주고 누르면 브리핑 전체 화면
  function briefLine() {
    var bits = [], when = '오늘';
    if (J && Array.isArray(J.days)) {
      var P = briefEd(), d = P.target;
      when = BF_TITLE[P.ed].replace(' 브리핑', '');
      if (d) { var m = myOf(d), w = wxOf(d);
        if (d.isBoard && m) bits.push(m.work ? m.no + '번 근무' + (m.tee ? ' ' + String(m.tee).slice(0, 5) : '') : '스페어 ' + Math.max(1, m.no - m.cut) + '번');
        else if (d.closed) bits.push('휴장');
        else if (offOf(d)) bits.push(offOf(d));
        else if (outOf(d)) bits.push('배치 휴무 · 근무 가능성 0%');
        else if (m && m.prob != null) bits.push((d.line && d.line.gaOrder ? '가배치 ' + m.pos + '번, ' : '') + '근무 가능성 ' + m.prob + '%');
        if (w) bits.push(WXW[wxKind(w.code)] + ' ' + w.lo + '°'); }
    }
    return { when: when, txt: bits.join(', '), key: J && Array.isArray(J.days) ? briefKey() : '' };
  }
  // 판 열쇠 — 판·대상 날·가배치 시각·본배치 날이 바뀌면 '새로 도착'
  function briefKey() { var P = briefEd(), d = P.target;
    return P.ed + ':' + (d ? d.iso : '') + ':' + (d && d.line && d.line.gaOrder ? d.line.gaOrder.at : '') + ':' + (J.boardISO || '') + ':' + (J.mine && J.mine.work ? 'w' : ''); }
  function briefStrip() {
    var host = $('view-today'); if (!host) return;
    var b = $('bfStrip');
    if (!b) { b = document.createElement('button'); b.type = 'button'; b.id = 'bfStrip'; b.className = 'bfs'; b.addEventListener('click', briefOpen); host.insertBefore(b, host.firstChild); }
    var L = briefLine(), seen = '';
    try { seen = localStorage.getItem('bfSeen') || ''; } catch (x) { /* 무해 */ }
    var fresh = !!L.key && seen !== L.key;
    b.classList.toggle('new', fresh);
    b.setAttribute('aria-label', L.when + ' 브리핑 열기' + (L.txt ? ', ' + L.txt : ''));
    b.innerHTML = '<span class="bfs-l" aria-hidden="true"></span><span class="bfs-t"><b>' + e(L.when) + ' 브리핑' + (fresh ? '<i>새로 도착</i>' : '') + '</b>'
      + '<small>' + e(L.txt || '근무·날씨·쉬기 좋은 날을 한눈에') + '</small></span>'
      + '<svg class="bfs-c" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }
  function briefStripLoad() {
    briefStrip();
    var seq = briefSeq, id = ++previewRequest;
    checking = true; notifyHome();
    fetch('/api/forecast/me', { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw Error('forecast unavailable');
      return r.json();
    }).then(function (j) {
      if (id === previewRequest && !alive() && seq === briefSeq) publishForecast(j);
    }).catch(function () {
      if (id === previewRequest && !alive() && seq === briefSeq) failed = true;
    }).finally(function () {
      if (id !== previewRequest) return;
      checking = false; briefStrip(); notifyHome();
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', briefStripLoad); else setTimeout(briefStripLoad, 0);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && $('bfStrip')) briefStrip(); });
  window.briefOpen = briefOpen;
  window.refreshHomeForecast = function () {
    if (alive() || $('bfOv')?.matches(':not([hidden])')) return false;
    briefStripLoad();
    return true;
  };
  // 알림에서 열면 주소에 ?brief=1 — 홈보다 먼저 브리핑
  if (/[?&]brief=1/.test(location.search)) { setTimeout(briefOpen, 0); try { history.replaceState(history.state, '', location.pathname + location.search.replace(/[?&]brief=1/, '').replace(/^&/, '?') + location.hash); } catch (x) { /* 무해 */ } }   // 새로고침해도 또 뜨지 않게
})();
