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
  function partName(d, p) { return d && d.danbu ? '단부제' : String(p).split('+').join('·') + '부'; }
  function band(p) { return p >= 70 ? 'w' : p >= 30 ? 'h' : 's'; }
  function word(p) { return p >= 70 ? '근무 유력' : p >= 30 ? '반반' : '스페어 유력'; }
  function digits(n) { return String(n).split('').map(function (c) { return '<span class="fc-fl">' + c + '</span>'; }).join(''); }

  function myOf(d) {
    if (!J) return null;
    if (d.isBoard) return J.mine;
    if (!d.line) return null;
    // 휴가·병가·휴무로 빠진 칸은 차례를 세지 않는다(12/19 사용자)
    var i = -1, n = 0; d.line.rows.forEach(function (r, k) { if (i >= 0) return; if (r.name === J.me) i = k; else if (!r.gaOff) n++; });
    if (i < 0) return null;
    var r0 = d.line.rows[i];
    return r0.gaOff ? { off: r0.gaOff, prob: null } : { pos: n + 1, prob: r0.prob };
  }

  // ── 날짜 띠 ─────────────────────────────────────────
  function strip() {
    return '<div class="fc-days" role="tablist">' + J.days.map(function (d) {
      var m = myOf(d), sub;
      if (d.isBoard) sub = '<em class="r">본배치</em>';
      else if (m && m.off) sub = '<em class="n">' + e(m.off) + '</em>';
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
    else if (x.board != null) { big = '<div class="fc-big">' + digits(x.board) + '<small>팀</small></div>'; sub = '본배치 확정'; }
    else if (x.pred != null) { big = '<div class="fc-big">' + digits(x.pred) + '<small>팀</small></div>'; sub = x.lo + '~' + x.hi + '팀 사이로 어림'; g = gauge(x); }
    else { big = '<div class="fc-big"><span class="fc-none">못 셈</span></div>'; sub = x.why || ''; }
    var others = (LA ? keys : keys.slice(1)).map(function (q) {
      var y = d.teams[q];
      return '<span>' + e(partName(d, q)) + ' ' + (y.board != null ? y.board + '팀 확정' : y.pred != null ? '약 ' + y.pred + '팀' : '못 셈') + '</span>';
    }).join('');
    var m = myOf(d), me = '';
    if (d.isBoard && m) me = '내 자리 <b>' + m.no + '번</b>' + (m.work ? (m.tee ? ' · ' + e(m.tee) + ' 근무' : ' · 근무') : ' · 스페어 ' + Math.max(1, m.no - m.cut) + '번');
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
    var L = d.line, h = '', n = 0;
    // 가배치 휴가·병가·휴무로 빠진 사람은 차례 줄에 아예 안 그린다(12/19 사용자) — 이름은 아래 설명 한 줄에만
    var vis = function (c) { var x = 0; L.rows.slice(0, c).forEach(function (r) { if (!r.gaOff) x++; }); return x; };
    var cutAt = vis(L.cut), outN = L.rows.filter(function (r) { return r.gaOff; }).map(function (r) { return r.name; });
    L.rows.forEach(function (r) {
      if (r.gaOff) return;
      var pos = ++n, mine = r.name === J.me;
      var bot = '<em>' + r.prob + '%' + (r.back ? ' <span class="bk">복귀</span>' : '') + '</em>';
      var ap = (r.apply || []).map(function (a) {
        return '<u class="ap' + (a.cancelled || a.cancelOnly ? ' x' : '') + '">' + (a.cancelled || a.cancelOnly ? e(a.kind) + ' 취소' : e(a.kind) + ' 신청') + '</u>';
      }).join('');
      var apTxt = (r.apply || []).map(function (a) { return a.cancelled || a.cancelOnly ? a.kind + ' 취소' : '그날 ' + a.order + '번째로 ' + a.kind + ' 신청'; }).join(', ');
      h += tile(r.name, '<s>' + pos + (r.jo ? ' <span>' + r.jo + '조</span>' : '') + '</s><b>' + e(r.name) + '</b>' + bot + ap + '<i style="width:' + r.prob + '%"></i>', band(r.prob) + (mine ? ' me' : '') + (ap ? ' hasap' : ''),
        pos + '번째 ' + r.name + ' 근무 가능성 ' + r.prob + '%' + (apTxt ? ', ' + apTxt : ''));
      if (pos === cutAt) h += cutRow('어림 마감선 · ' + cutAt + '번째까지 <small>(' + vis(L.lo) + '~' + vis(L.hi) + ')</small>');
    });
    return '<div class="fc-lh"><b>' + e(partName(d, L.part)) + ' 줄 ' + n + '명</b>'
      + '<span class="fc-key"><i class="w"></i>근무 유력<i class="h"></i>반반<i class="s"></i>스페어</span></div>'
      + (L.tagged ? '<p class="fc-tagnote">조출·프조 같은 배지 칸 약 ' + L.tagged + '팀이 먼저 나가고, 줄은 그다음부터 차례로 나가요. 복귀는 오늘 쉬거나 배지로 빠졌다가 제자리로 돌아오는 사람이에요.</p>' : '')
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
  // ── 예상 배치표(12/19 사용자 "우리가 만드는 배치표") ─────────────────
  //  팀 수 = 프로그램 어림 그대로. 그날 휴무·조출을 몇 명 받아 줄지는 사람마다 자기 폰에서 정한다(남과 안 섞임).
  //  숫자를 넣으면 먼저 올린 순서대로 앞에서부터 받고, 이름을 눌러 한 사람씩 바꿀 수 있다.
  //  겨울 두부: 1부 = 받아 준 찾근 → 조출, 2부 = 조편성표 차례 줄. 단부제: 한 줄에 찾근·조출 먼저.
  //  휴무는 차례를 날리고(줄이 지나친다), 찾근·조출·후출은 그날만 빠졌다 제자리로 돌아온다. 날마다 앞날 결과를 이어 받는다.
  var VIEW = 'line', PG = ['휴무', '조출', '찾근', '후출', '휴가', '병가'];
  function plKey(iso) { return 'fcPlan:' + (J.me || '') + ':' + iso; }
  function plGet(iso) { try { return JSON.parse(localStorage.getItem(plKey(iso)) || '{}') || {}; } catch (x) { return {}; } }
  function plSet(iso, v) { try { localStorage.setItem(plKey(iso), JSON.stringify(v)); } catch (x) { /* 저장 못 해도 화면은 그린다 */ } }
  function grp(a) { return a.group || a.kind; }
  // 그날 종류별 신청자(먼저 올린 순서, 한 사람 한 번) + 받음 여부
  function picks(d) {
    var S = plGet(d.iso), K = S.k || {}, O = S.o || {}, G = {};
    (d.applies || []).filter(function (a) { return !a.cancelled && !a.cancelOnly; })
      .sort(function (x, y) { return (x.order || 0) - (y.order || 0); })
      .forEach(function (a) { var g = grp(a); if (PG.indexOf(g) < 0) return; var L = G[g] || (G[g] = []);
        if (!L.some(function (y) { return y.name === a.name; })) L.push({ name: a.name, kind: a.kind, at: a.at, g: g }); });
    Object.keys(G).forEach(function (g) {
      var k = K[g] != null ? K[g] : G[g].length;
      G[g].forEach(function (x, i) { var o = O[x.name + '|' + g]; x.on = o != null ? !!o : i < k; });
    });
    return G;
  }
  function planDay(d, ptr) {
    var R = J.ring, L = R.names.length, t = d.teams || {};
    var t1 = t['1'] && t['1'].pred, t2 = t['2'] && t['2'].pred;
    if (t1 == null && t2 == null) return { stop: '이날은 팀 수를 어림할 수 없어요.' };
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
    var spare = [];
    for (var k2 = k; spare.length < 6 && k2 < ptr + L && k < L; k2++) { var m = R.names[(ptr + k2) % L]; if (!off[m] && !skip[m] && !first[m]) spare.push({ name: m, jo: R.jo && R.jo[m] }); }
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
    return { parts: out, spare: spare, off: offAll, G: G, next: (ptr + k) % L, twice: ringSeats.filter(function (x) { return x.again; }).length };
  }
  function planChain(iso) {
    var R = J.ring; if (!R || !R.names || !R.names.length) return { stop: '차례 줄을 아직 못 받았어요.' };
    var ptr = 0, res = null;
    for (var i = 0; i < J.days.length; i++) { var d = J.days[i]; if (d.isBoard || d.iso < R.from) continue;
      res = planDay(d, ptr); if (d.iso === iso) return res;
      if (res.stop) return { stop: '앞날(' + d.label + ') 팀 수를 몰라서 여기부터는 그릴 수 없어요.' };
      ptr = res.next; }
    return { stop: '이날은 그릴 수 없어요.' };
  }
  function viewTabs(d) {
    if (d.isBoard) return '';
    return '<div class="fc-vt" role="tablist"><button type="button" role="tab" data-view="line" aria-selected="' + (VIEW === 'line') + '" class="' + (VIEW === 'line' ? 'on' : '') + '">차례 줄</button>'
      + '<button type="button" role="tab" data-view="plan" aria-selected="' + (VIEW === 'plan') + '" class="' + (VIEW === 'plan' ? 'on' : '') + '">예상 배치표</button></div>';
  }
  function planView(d) {
    if (!/겨울/.test(d.frame || '')) return '<p class="fc-empty">예상 배치표는 지금 겨울 모양(1·2부, 단부제)만 그려요.</p>';
    var P = planChain(d.iso);
    if (P.stop) return '<p class="fc-empty">' + e(P.stop) + '</p>';
    var S = plGet(d.iso), touched = !!(S.k || S.o);
    var ctl = PG.filter(function (g) { return P.G[g]; }).map(function (g) {
      var L = P.G[g], c = L.filter(function (x) { return x.on; }).length;
      return '<div class="fc-pc"><div class="fc-pc-h"><b>' + e(g) + '</b><span>신청 ' + L.length + '명 중</span>'
        + '<span class="fc-step"><button type="button" data-pk="' + e(g) + '" data-d="-1" aria-label="' + e(g) + ' 한 명 덜"' + (c ? '' : ' disabled') + '>−</button><output>' + c + '명</output>'
        + '<button type="button" data-pk="' + e(g) + '" data-d="1" aria-label="' + e(g) + ' 한 명 더"' + (c < L.length ? '' : ' disabled') + '>+</button></span></div>'
        + '<div class="fc-chips">' + L.map(function (x, i) { return '<button type="button" class="' + (x.on ? 'on' : '') + '" data-pn="' + e(x.name) + '" data-pg="' + e(g) + '" aria-pressed="' + x.on + '"><i>' + (i + 1) + '</i>' + e(x.name) + (x.kind !== g ? '<small>' + e(x.kind) + '</small>' : '') + '</button>'; }).join('') + '</div></div>';
    }).join('');
    var ctlBox = '<div class="fc-plc"><div class="fc-lh"><b>받아 줄 사람 정하기</b>' + (touched ? '<button type="button" class="fc-rst" data-preset="1">처음대로</button>' : '<span>내 폰에만 저장</span>') + '</div>'
      + (ctl || '<p class="fc-empty">이날 휴무·조출 신청 글이 아직 없어요.</p>')
      + '<p class="fc-tagnote">숫자를 바꾸면 먼저 올린 순서대로 앞에서부터 받아요. 이름을 누르면 그 사람만 받음·안 받음이 바뀌어요. 정한 값은 이 폰에만 남고 다른 사람 화면과 섞이지 않아요.</p></div>';
    var bd = P.parts.map(function (pt) {
      var h = pt.rows.map(function (r, i) { var mine = r.name === J.me;
        return '<li class="fc-tl w' + (mine ? ' me' : '') + '"><s>' + (i + 1) + (r.jo ? ' <span>' + r.jo + '조</span>' : '') + '</s><b>' + e(r.name) + '</b>' + (r.tag ? '<em class="tg">' + e(r.tag) + '</em>' : r.again ? '<em class="tg">한 번 더</em>' : '<em>줄</em>') + '</li>'; }).join('');
      return '<div class="fc-lh"><b>' + e(pt.p) + ' ' + pt.n + '팀</b><span>' + (pt.rows.length < pt.n ? '사람이 ' + (pt.n - pt.rows.length) + '명 모자라요' : '어림 팀 수 그대로') + '</span></div><ol class="fc-grid">' + h + '</ol>';
    }).join('');
    var tw = P.twice ? '<p class="fc-tagnote">가용 인원을 한 바퀴 다 돌고도 자리가 ' + P.twice + '개 남아, 그날 첫 주자부터 다시 채웠어요(\'한 번 더\' 칸).</p>' : '';
    var sp = P.spare.length ? '<div class="fc-lh"><b>스페어</b><span>다음 차례</span></div><ol class="fc-grid">' + P.spare.map(function (r, i) {
      return '<li class="fc-tl s' + (r.name === J.me ? ' me' : '') + '"><s>' + (i + 1) + (r.jo ? ' <span>' + r.jo + '조</span>' : '') + '</s><b>' + e(r.name) + '</b><em>스페어</em></li>'; }).join('') + '</ol>' : '';
    var offB = Object.keys(P.off).length ? '<div class="fc-ploff"><b>근무표</b>' + Object.keys(P.off).map(function (g) { return '<p><span>' + e(g) + ' ' + P.off[g].length + '</span>' + P.off[g].map(e).join(' · ') + '</p>'; }).join('') + '</div>' : '';
    return ctlBox + '<div class="fc-plb">' + bd + tw + (P.spare.length ? sp : '<div class="fc-lh"><b>스페어</b><span>없음 · 가용 인원 모두 근무</span></div>') + offB
      + '<p class="fc-tagnote">' + (d.danbu ? '단부제는 받아 준 조출이 1번부터 먼저 서고(그다음 찾근)' : '1부는 받아 준 찾근이 앞에, 조출은 1부 맨 끝에 서고, 그 사이 남는 1부 자리는 2부 차례 줄 앞사람을 당겨 채우고') + ', 나머지는 조편성표 차례 줄대로 채웠어요. 받아 준 휴무는 차례를 건너뛰고, 찾근·조출·후출은 다음 날 제자리로 돌아와요. 앞날에 정한 값이 다음 날 줄 시작을 바꿔요. 당번·대바·경기과 조정은 넣지 못했어요.</p></div>';
  }
  function planBind(root) {
    root.querySelectorAll('[data-view]').forEach(function (b) { b.addEventListener('click', function () { VIEW = b.getAttribute('data-view'); render(true); }); });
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
      S.o = S.o || {}; S.o[n + '|' + g] = x.on ? 0 : 1; plSet(d.iso, S); render(true); }); });
    var rs = root.querySelector('[data-preset]');
    if (rs) rs.addEventListener('click', function () { try { localStorage.removeItem(plKey(d.iso)); } catch (x) { /* 무시 */ } render(true); });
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
      + viewTabs(d)
      + (d.isBoard ? boardGrid(d) : VIEW === 'plan' ? planView(d) : d.line ? lineGrid(d) : '<p class="fc-empty">' + e(d.stop || '이날은 줄을 셀 수 없어요.') + '</p>')
      + (d.isBoard || VIEW === 'plan' ? '' : applies(d))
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
    planBind(root);
    root.querySelectorAll('[data-apk]').forEach(function (b) {
      b.addEventListener('click', function () { var g = b.getAttribute('data-apk'); APK = APK === g ? '' : g; render(true); });
    });
    root.querySelectorAll('.fc-day').forEach(function (b) {
      b.addEventListener('click', function () { SEL = b.getAttribute('data-iso'); PREV = {}; render(false); });
    });
  }
})();
