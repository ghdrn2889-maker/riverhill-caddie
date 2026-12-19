// 순번 계산기(관제판) — 메뉴의 한 장(12/17 사용자: "순번 계산기 기능을 우리 앱 안에", 전원·따로 메뉴,
//  "개인이더라도 그날 캐디들 전체 배치표가 어떤 식으로 움직일 건지 실시간으로 변동되는 관제 화면").
//  날짜마다 줄 전원의 차례·예상 마감선·사람마다 근무 가능성을 보여 주고, 열려 있는 동안 1분마다 새로 받는다.
//  서버 /api/forecast/me. ★참고용 어림이다 — 근무 기록·수입·알림에는 아무 데도 안 쓴다. 본배치가 나온 날은 본배치 그대로.
//  ★app.js 를 고치지 않고 메뉴 목록(MENU_ITEMS)·아이콘·하위 페이지(MENU_PAGES)에 한 칸 끼워 넣는다.
(function () {
  if (typeof MENU_ITEMS === 'undefined' || typeof MENU_PAGES === 'undefined') return;
  function $(id) { return document.getElementById(id); }
  function e(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // 계산기 — 몸통·숫자 창·단추 넷
  MENU_ICONS.calc = '<rect x="5" y="2.8" width="14" height="18.4" rx="2.4"/><rect x="8" y="6" width="8" height="3.6" rx=".8"/>'
    + '<circle cx="9.2" cy="13.4" r="1" fill="currentColor" stroke="none"/><circle cx="14.8" cy="13.4" r="1" fill="currentColor" stroke="none"/>'
    + '<circle cx="9.2" cy="17.4" r="1" fill="currentColor" stroke="none"/><circle cx="14.8" cy="17.4" r="1" fill="currentColor" stroke="none"/>';
  MENU_PAGES.fc = { t: '순번 계산기', html: '<div class="fc" id="fcRoot"><div class="fc-load">줄을 세는 중…</div></div>' };
  var at = MENU_ITEMS.findIndex(function (x) { return x.k === 'ask'; });
  MENU_ITEMS.splice(at >= 0 ? at + 1 : MENU_ITEMS.length - 1, 0, { k: 'calc', t: '순번 계산기', go: open });

  var J = null, SEL = '', PREV = {}, timer = 0;
  function open() { openMenuPage('fc'); J = null; SEL = ''; PREV = {}; load(); clearInterval(timer); timer = setInterval(tick, 60000); }
  function alive() { var r = $('fcRoot'), ov = $('mpgOv'); return !!(r && ov && !ov.hidden); }
  function tick() { if (!alive()) { clearInterval(timer); return; } if (document.visibilityState === 'visible') load(); }
  function load() {
    fetch('/api/forecast/me', { cache: 'no-store' }).then(function (r) { return r.json(); })
      .then(function (j) { var first = !J; J = j; render(!first); })
      .catch(function () { if (!J) render(false); });
  }
  window.fcOpen = open;

  function hm(ms) { if (!ms) return ''; var d = new Date(ms + 9 * 3600e3); return ('0' + d.getUTCHours()).slice(-2) + ':' + ('0' + d.getUTCMinutes()).slice(-2); }
  function partName(d, p) { return d && d.danbu ? '단부제' : p + '부'; }
  function band(p) { return p >= 70 ? 'w' : p >= 30 ? 'h' : 's'; }
  function word(p) { return p >= 70 ? '근무 유력' : p >= 30 ? '반반' : '스페어 유력'; }
  function digits(n) { return String(n).split('').map(function (c) { return '<span class="fc-fl">' + c + '</span>'; }).join(''); }

  function myOf(d) {
    if (!J) return null;
    if (d.isBoard) return J.mine;
    if (!d.line) return null;
    var i = -1; d.line.rows.forEach(function (r, k) { if (i < 0 && r.name === J.me) i = k; });
    return i < 0 ? null : { pos: i + 1, prob: d.line.rows[i].prob };
  }

  // ── 날짜 띠 ─────────────────────────────────────────
  function strip() {
    return '<div class="fc-days" role="tablist">' + J.days.map(function (d) {
      var m = myOf(d), sub;
      if (d.isBoard) sub = '<em class="r">본배치</em>';
      else if (m && m.prob != null) sub = '<em class="' + band(m.prob) + '">' + (m.prob >= 70 ? '근무' : m.prob >= 30 ? '반반' : '스페어') + '</em>';
      else sub = '<em class="n">' + (d.stop ? '못 셈' : '내 이름 없음') + '</em>';
      return '<button type="button" role="tab" class="fc-day' + (d.iso === SEL ? ' on' : '') + '" data-iso="' + d.iso + '" aria-selected="' + (d.iso === SEL) + '">'
        + '<b>' + e(d.label.replace(/\((.)\)/, ' $1')) + '</b>' + sub + '</button>';
    }).join('') + '</div>';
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
    var pa = d.past && d.past.avg, pastCap = '';
    if ((!x || (x.board == null && x.pred == null)) && pa && !d.isBoard) {   // 예약으로 못 세는 날 — 지난 두 해 이 무렵을 출발점으로
      big = '<div class="fc-big">' + digits(pa.mean) + '<small>팀</small></div>';
      sub = '하루 전체 · 보통 ' + pa.lo + '~' + pa.hi + '팀'; pastCap = '지난 해 이맘때로 본 하루 팀 수';
      if (x && x.why) sub += ' (예약으로는 ' + x.why + ')';
    }
    else if (!x) big = '<div class="fc-big"><span class="fc-none">어림 없음</span></div>';
    else if (x.board != null) { big = '<div class="fc-big">' + digits(x.board) + '<small>팀</small></div>'; sub = '본배치 확정'; }
    else if (x.pred != null) { big = '<div class="fc-big">' + digits(x.pred) + '<small>팀</small></div>'; sub = x.lo + '~' + x.hi + '팀 사이로 어림'; g = gauge(x); }
    else { big = '<div class="fc-big"><span class="fc-none">못 셈</span></div>'; sub = x.why || ''; }
    var others = keys.slice(1).map(function (q) {
      var y = d.teams[q];
      return '<span>' + e(partName(d, q)) + ' ' + (y.board != null ? y.board + '팀 확정' : y.pred != null ? '약 ' + y.pred + '팀' : '못 셈') + '</span>';
    }).join('');
    var m = myOf(d), me = '';
    if (d.isBoard && m) me = '내 자리 <b>' + m.no + '번</b>' + (m.work ? (m.tee ? ' · ' + e(m.tee) + ' 근무' : ' · 근무') : ' · 스페어 ' + Math.max(1, m.no - m.cut) + '번');
    else if (d.isBoard) me = '본배치에 내 이름이 없어요';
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
    return '<div class="fc-past"><div class="fc-past-h">작년 이맘때 <i>하루 전체 · 참고</i></div><div class="fc-past-c">' + same + avg + '</div></div>';
  }

  // ── 줄 전체 ─────────────────────────────────────────
  //  새로 받은 판에서 칸 모양이 바뀌면(근무 가능성·자리) 그 칸만 한 번 번쩍인다
  function tile(k, html, cls, label) {
    var key = SEL + '|' + k, sig = cls + html, ch = PREV[key] != null && PREV[key] !== sig;
    PREV[key] = sig;
    return '<li class="fc-tl ' + cls + (ch ? ' chg' : '') + '" aria-label="' + e(label) + '">' + html + '</li>';
  }
  function cutRow(txt) { return '<li class="fc-cut"><span>' + txt + '</span></li>'; }
  function boardGrid(d) {
    var main = J.part || Object.keys(J.board || {})[0], b = J.board && J.board[main];
    if (!b) return '<p class="fc-empty">본배치 줄이 없어요.</p>';
    var h = '';
    b.rows.forEach(function (r) {
      var mine = r.name === J.me || (r.holder && r.holder === J.me);
      var cls = (r.work ? 'w' : 's') + (mine ? ' me' : '');
      var bot = r.tag ? '<em class="tg">' + e(r.tag) + '</em>' : r.work && r.tee ? '<em>' + e(r.tee.split(' ')[0]) + '</em>' : r.work ? '' : '<em>스페어</em>';
      h += tile(r.no, '<s>' + r.no + '</s><b>' + e(r.name) + '</b>' + bot, cls,
        r.no + '번 ' + r.name + (r.work ? ' 근무' : ' 스페어'));
      if (r.no === b.cut) h += cutRow('본배치 마감 · ' + b.cut + '팀');
    });
    return '<div class="fc-lh"><b>' + e(partName(d, main)) + ' 줄 ' + b.rows.length + '명</b><span>본배치 그대로</span></div><ol class="fc-grid">' + h + '</ol>';
  }
  function lineGrid(d) {
    var L = d.line, h = '';
    L.rows.forEach(function (r, k) {
      var pos = k + 1, mine = r.name === J.me;
      var bot = '<em>' + r.prob + '%' + (r.back ? ' <span class="bk">복귀</span>' : '') + '</em>';
      var ap = (r.apply || []).map(function (a) {
        return '<u class="ap' + (a.cancelled || a.cancelOnly ? ' x' : '') + '">' + (a.cancelled || a.cancelOnly ? e(a.kind) + ' 취소' : e(a.kind) + ' 신청') + '</u>';
      }).join('');
      var apTxt = (r.apply || []).map(function (a) { return a.cancelled || a.cancelOnly ? a.kind + ' 취소' : '그날 ' + a.order + '번째로 ' + a.kind + ' 신청'; }).join(', ');
      h += tile(r.name, '<s>' + pos + (r.jo ? ' <span>' + r.jo + '조</span>' : '') + '</s><b>' + e(r.name) + '</b>' + bot + ap + '<i style="width:' + r.prob + '%"></i>', band(r.prob) + (mine ? ' me' : '') + (ap ? ' hasap' : ''),
        pos + '번째 ' + r.name + ' 근무 가능성 ' + r.prob + '%' + (apTxt ? ', ' + apTxt : ''));
      if (pos === L.cut) h += cutRow('어림 마감선 · ' + L.cut + '번째까지 <small>(' + L.lo + '~' + L.hi + ')</small>');
    });
    return '<div class="fc-lh"><b>' + e(partName(d, L.part)) + ' 줄 ' + L.rows.length + '명</b>'
      + '<span class="fc-key"><i class="w"></i>근무 유력<i class="h"></i>반반<i class="s"></i>스페어</span></div>'
      + (L.tagged ? '<p class="fc-tagnote">조출·프조 같은 배지 칸 약 ' + L.tagged + '팀이 먼저 나가고, 줄은 그다음부터 차례로 나가요. 복귀는 오늘 쉬거나 배지로 빠졌다가 제자리로 돌아오는 사람이에요.</p>' : '')
      + '<p class="fc-tagnote">줄은 조편성표 차례(1조 1번부터 4조 끝까지, 다시 1조)대로 돌아요. 칸 아래 노란 글씨는 그날 휴무·조출 같은 신청 글을 올린 사람이고, 누가 먼저 올렸는지는 아래 신청 글 목록에 순서대로 있어요. 받아 줬는지는 몰라서 줄은 원래 차례 그대로 두었어요.</p>'
      + (L.offPct ? '<p class="fc-tagnote">그날 휴무로 빠지는 사람도 셌어요. 지난 ' + (L.offN ? L.offN + '일 ' + e(L.offBy === '전체' ? '' : L.offBy + ' ') + '기록' : '기본 어림') + '으로 하루 약 ' + L.offPct + '%가 쉬어서, 마감선이 그만큼 뒤로 갑니다. 칸마다 가능성은 그 사람이 그날 나온다고 볼 때예요.</p>' : '')
      + '<ol class="fc-grid">' + h + '</ol>';
  }
  // 그날 신청 글 — 종류를 가리지 않고 올린 시각 순(선착순). 취소한 신청은 줄을 그어 남긴다.
  //  이름 밑에 그달 그 종류가 실제로 몇 번 나갔고 몇 번 반려됐는지(본배치 근무표로 셈), 위에 그달 한도(관리자 기재).
  function monthLine(d) {
    var M = d.month; if (!M) return '';
    var mo = Number(M.ym.slice(5)) + '월', q = M.quota || {};
    var lim = (q['휴무'] != null ? '휴무 ' + q['휴무'] + '개' : '') + (q['조출'] != null ? (q['휴무'] != null ? ' · ' : '') + '조출 ' + q['조출'] + '번' : '');
    var h = '<p class="fc-tagnote">' + mo + ' 한도 ' + (lim ? '<b class="q">' + lim + '</b>' : '<b class="q">아직 안 적음</b>')
      + '. 이름 밑 숫자는 ' + mo + '에 그 종류가 실제로 나간 날과, 신청했는데 배치표에 안 찍힌 날(반려)이에요'
      + (M.since ? ' (' + Number(M.since.slice(5, 7)) + '/' + Number(M.since.slice(8)) + ' 본배치부터 셈)' : ' (아직 센 본배치가 없어요)')
      + '. 조출은 원래 한 달 한 번이지만 포인트가 있으면 더 쓸 수 있어요.</p>';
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
  // 선착순 1~10번 — 올린 시각 순(취소한 신청은 빼고 센다). 위 칸을 누르면 그 종류만 따로 1번부터 센다.
  var APK = '';
  function first10(A) {
    var k = APK, L = A.slice().sort(function (x, y) { return (x.order || 0) - (y.order || 0); });
    if (k) L = L.filter(function (a) { return (a.group || a.kind) === k; });
    if (!A.length) return '';
    var tot = L.length; L = L.slice(0, 10);
    var hd = (k ? e(k) + ' 먼저 올린 순서' : '먼저 올린 순서')
      + '<span>' + (!tot ? '' : tot > 10 ? '1~10번째' : '전부 ' + tot + '명') + '</span>';
    var body = tot ? '<ol>' + L.map(function (a, i) { return '<li><b>' + (k ? i + 1 : a.order) + '</b><span class="t">' + md(a.at) + '</span><span class="n">' + e(a.name) + '</span><span class="k">' + e(a.kind) + '</span></li>'; }).join('') + '</ol>'
      : '<p class="fc-apt-e">이날 ' + e(k) + ' 신청 글은 아직 없어요.</p>';
    return '<div class="fc-apt-f"><div class="fc-apt-fh">' + hd + '</div>' + body
      + '<p class="fc-apt-tip">' + (k ? '같은 칸을 한 번 더 누르면 종류 모두로 돌아가요.' : '위 숫자 칸을 누르면 그 종류만 먼저 올린 순서로 봐요.') + '</p></div>';
  }
  function apTop(d) {
    var A = (d.applies || []).filter(function (a) { return !a.cancelled && !a.cancelOnly; });
    var by = {}, all = {};
    A.forEach(function (a) { var g = a.group || a.kind; (by[g] || (by[g] = {}))[a.name] = 1; all[a.name] = 1; });
    var gs = Object.keys(by).sort(function (x, y) { var i = AP_ORDER.indexOf(x), j = AP_ORDER.indexOf(y); return (i < 0 ? 99 : i) - (j < 0 ? 99 : j); });
    var n = Object.keys(all).length, nx = (d.applies || []).length - A.length;
    // 휴무·조출·찾근·후출은 0명이어도 늘 같은 자리에 — 날짜를 넘겨도 눈이 같은 칸을 본다
    ['휴무', '조출', '찾근', '후출'].forEach(function (g) { if (gs.indexOf(g) < 0) gs.push(g); });
    gs.sort(function (x, y) { var i = AP_ORDER.indexOf(x), j = AP_ORDER.indexOf(y); return (i < 0 ? 99 : i) - (j < 0 ? 99 : j); });
    var cells = gs.map(function (g) { var c = by[g] ? Object.keys(by[g]).length : 0;
      return '<li class="' + (c ? '' : 'z') + (APK === g ? ' on' : '') + '"><button type="button" data-apk="' + e(g) + '" aria-pressed="' + (APK === g) + '"><b>' + c + '</b><span>' + e(g) + '</span></button></li>'; }).join('');
    return '<div class="fc-apt" aria-label="' + e(d.label) + ' 신청자 ' + n + '명">'
      + '<div class="fc-apt-h"><b>' + e(d.label) + ' 신청 현황</b><span>' + (n ? '모두 <b>' + n + '명</b>' : '아직 없음') + (nx ? ' · 취소 ' + nx + '건' : '') + '</span></div>'
      + '<ul class="fc-apt-g' + (gs.length > 4 ? ' m' : '') + '">' + cells + '</ul>'
      + first10(A)
      + '<p class="fc-apt-n">카페 신청 글을 사람 수로 셌어요. 받아 줬는지는 본배치가 나와야 알아요.</p></div>';
  }
  function md(ms) { if (!ms) return ''; var t = new Date(ms + 9 * 3600e3); return (t.getUTCMonth() + 1) + '/' + t.getUTCDate() + ' ' + hm(ms); }
  function feed() {
    var rows = (J.feed || []).slice(0, 8).map(function (x) {
      return '<li><span class="t">' + hm(x.at) + '</span><span class="d">' + e(x.label) + ' ' + x.part + '부</span>'
        + '<b class="' + (x.delta > 0 ? 'up' : 'dn') + '">' + (x.delta > 0 ? '+' : '') + x.delta + '팀</b><span class="n">' + x.total + '팀</span></li>';
    }).join('');
    return '<div class="fc-feed"><div class="fc-lh"><b>예약 변동</b><span>예약 확인 ' + (hm(J.source && J.source.lastOk) || '—') + '</span></div>'
      + (rows ? '<ul>' + rows + '</ul>' : '<p class="fc-empty">최근 이틀 사이 예약이 늘거나 준 게 없어요. 15분마다 살펴서 바뀌면 여기에 떠요.</p>') + '</div>';
  }

  function render(again) {
    var root = $('fcRoot'); if (!root) return;
    if (!J || !J.ok || !(J.days || []).length) { root.innerHTML = '<div class="mpg-c"><p>지금은 어림할 수 없어요. 잠시 뒤에 다시 열어 주세요.</p></div>'; return; }
    if (!SEL || !J.days.some(function (d) { return d.iso === SEL; })) {
      var nx = J.days.filter(function (d) { return !d.isBoard && d.line; })[0];
      SEL = (nx || J.days[0]).iso;
    }
    var d = J.days.filter(function (x) { return x.iso === SEL; })[0];
    if (!again) PREV = {};
    var sc = root.closest('.mpg-sc'), keep = sc ? sc.scrollTop : 0;
    var s1 = root.querySelector('.fc-days'), sx = s1 ? s1.scrollLeft : 0;
    root.innerHTML =
      '<div class="fc-board">'
      + '<div class="fc-hd"><span class="fc-ttl">순번 관제</span><span class="fc-at">' + hm(J.at) + ' 기준 · 1분마다 새로</span></div>'
      + strip() + summary(d) + apTop(d)
      + (d.isBoard ? boardGrid(d) : d.line ? lineGrid(d) : '<p class="fc-empty">' + e(d.stop || '이날은 줄을 셀 수 없어요.') + '</p>')
      + (d.isBoard ? '' : applies(d))
      + feed()
      + '</div>'
      + '<p class="mpg-note">예약이 들어오는 걸 보고 줄이 어디까지 나갈지 어림한 거예요. 참고용이고, 본배치가 나오면 그게 정답이에요. '
      + '뒤 날짜로 갈수록 앞날의 어림이 겹쳐서 덜 맞아요. 휴무·조출 신청 글은 보이는 대로 적었지만 받아 줬는지는 모르고, 대바·경기과 조정은 미리 알 수 없어요.</p>';
    var s2 = root.querySelector('.fc-days');
    if (s2) { if (s1) s2.scrollLeft = sx; else { var on = s2.querySelector('.on'); if (on) s2.scrollLeft = Math.max(0, s2.scrollLeft + on.getBoundingClientRect().left - s2.getBoundingClientRect().left - 15); } }
    if (sc && again) sc.scrollTop = keep;
    var qf = root.querySelector('.fc-q');
    if (qf) qf.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var bt = qf.querySelector('button'); bt.disabled = true; bt.textContent = '저장 중';
      fetch('/api/forecast/quota', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ym: qf.getAttribute('data-ym'), '휴무': qf.q1.value === '' ? null : qf.q1.value, '조출': qf.q2.value === '' ? null : qf.q2.value }) })
        .then(function (r) { return r.json(); }).then(function (j) { if (!j.ok) throw 0; load(); })
        .catch(function () { bt.disabled = false; bt.textContent = '다시 저장'; });
    });
    root.querySelectorAll('[data-apk]').forEach(function (b) {
      b.addEventListener('click', function () { var g = b.getAttribute('data-apk'); APK = APK === g ? '' : g; render(true); });
    });
    root.querySelectorAll('.fc-day').forEach(function (b) {
      b.addEventListener('click', function () { SEL = b.getAttribute('data-iso'); PREV = {}; render(false); });
    });
  }
})();
