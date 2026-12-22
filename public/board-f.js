// 출근 전광판(F) — app.js 다음에 읽힌다. app.js 의 renderBoard 를 감싸 홈 화면 판을 전광판으로 그린다.
//  ★켜는 사람: 12/11부터 전 회원(사용자 지시). 주소에 ?vx=0 을 붙이면 그 폰에서만 끄고, ?vx=F 면 다시 켠다.
//   꺼져 있으면 모든 감싸개가 app.js 원래 판으로 그대로 넘긴다(화면 변화 0).
//  ★이 파일이 원본이다. 샘플(tools/sample-multiday.py)은 이 파일을 읽어 만든다.
window.__VX = '0';
window.__boardFWanted = function () {
  try {
    var q = location.search || '';
    if (/[?&]vx=F\b/.test(q)) localStorage.setItem('boardF', '1');
    if (/[?&]vx=0\b/.test(q)) localStorage.setItem('boardF', '0');
    var ls = localStorage.getItem('boardF');
    if (ls === '0') return false;
    if (ls === '1') return true;
  } catch (e) { /* 저장 안 돼도 켠다 */ }
  return true;   // 전 회원(12/11). 되돌리려면 이 줄을 관리자만으로 바꾼다.
};
// ★단부제 날 — 그날 부가 하나뿐이라 'N부'가 아니라 '단부제'라고 부른다(12/14 사용자 지적). 서버가 lastToday.danbu 로 알려 준다.
window.__BU = function (p) { try { if (typeof lastToday !== 'undefined' && lastToday && lastToday.danbu) return '단부제'; } catch (e) { /* 없으면 N부 */ } return p + '부'; };
(function () {
  var orig = window.renderBoard;
  var WK = ['일', '월', '화', '수', '목', '금', '토'];
  window.__VX = window.__VX || 'F';
  var BOARD_IC = '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4M7 9h4M7 13h7"/></svg>';
  function data(bd) {
    var c = bd.commute, s = bd.state, d = new Date();
    var nowS = d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds();
    var L = toMin(c.leave) * 60, A = toMin(c.arrive) * 60, B = toMin(c.standby) * 60, T = toMin(c.tee) * 60;
    var off = Number(bd.dayOffset) || 0;
    var ph = off >= 1 ? 0 : nowS < L ? 0 : nowS < A ? 1 : nowS < B ? 2 : nowS < T ? 3 : 4;
    var m = String((lastToday && lastToday.date) || '').match(/(\d{4})년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/);
    var mo = m ? +m[2] : 0, dd = m ? +m[3] : 0, wd = m ? WK[new Date(Date.UTC(+m[1], mo - 1, dd)).getUTCDay()] : '';
    var rel = off <= 0 ? '오늘' : off === 1 ? '내일' : off === 2 ? '모레' : off + '일 뒤';
    var nextS = ph >= 4 ? T : [L, A, B, T][ph];
    var remMin = Math.max(0, Math.round((nextS + off * 86400 - nowS) / 60));
    var crs = s.course || (c.tee ? '코스 미정' : '');   // ★시각만 알고 코스는 모를 때(글로 온 1부 추가 — 1부 마지막 시각으로 예상)
    var mid = c.fixed ? '출석 확인' : '백대기';   // ★샷건(고정 시간표) 날의 가운데 지점은 출석 확인 — 늦으면 벌당
    var steps = [
      { k: '출발', sub: '집', t: c.leave }, { k: '도착', sub: '리버힐 CC', t: c.arrive },
      { k: mid, sub: c.fixed ? (c.note || '고정 시간표') : '티오프 ' + (c.backWaitMin || 50) + '분 전', t: c.standby }, { k: '티오프', sub: (s.course ? crs + ' 코스' : crs), t: c.tee }];
    steps.forEach(function (x, i) { x.st = i < ph ? 'done' : i === ph ? 'next' : ''; });
    var chk = Number(s.rosterAt || s.updatedAt) || 0, cd = chk ? new Date(chk) : null;
    return { mid: mid, c: c, s: s, ph: ph, off: off, rel: rel, mo: mo, dd: dd, wd: wd, remMin: remMin, steps: steps, crs: crs,
      part: bd.part || '2', pos: s.myBoardNo || s.myPosition, alarm: hhmm(toMin(c.leave) - 10),
      chk: cd ? ((cd.getMonth() + 1) + '/' + cd.getDate() + ' ' + String(cd.getHours()).padStart(2, '0') + ':' + String(cd.getMinutes()).padStart(2, '0')) : '' };
  }
  function rem(m) { if (m <= 0) return '지금'; var h = Math.floor(m / 60), r = m % 60; return h ? (h + '시간' + (r ? ' ' + r + '분' : '')) : r + '분'; }
  var I = 0;
  function flaps(str, cls) {
    return '<span class="flg">' + String(str).split('').map(function (ch) {
      if (ch === ':' || ch === '.') return '<span class="col">' + ch + '</span>';
      return '<span class="fl' + (cls ? ' ' + cls : '') + '" style="--i:' + (I++) + '">' + ch + '</span>';
    }).join('') + '</span>';
  }
  function kflap(ch) { return '<span class="wkc">' + ch + '요일</span>'; }
  function p2(n) { return String(n).padStart(2, '0'); }
  function stTxt(x, i) {
    var s = x.steps[i].st;
    if (s === 'done') return '<span class="st">완료</span>';
    if (s === 'next') return x.off >= 1 ? '<span class="st">' + x.rel + ' 첫 일정</span>' : '<span class="st blink">' + rem(x.remMin) + ' 남음</span>';
    return '<span class="st" style="color:var(--mut)">예정</span>';
  }
  function hd(x) {
    return '<div class="hd"><span class="ttl">' + BOARD_IC + '출근 안내</span><span class="dt"><span class="rel">' + x.rel + '</span>'
      + flaps(p2(x.mo) + '.' + p2(x.dd)) + kflap(x.wd) + '</span></div>';
  }
  var V = {
    A: function (x) {
      return '<div class="sb sbA">' + hd(x) + '<table><tr><th>시각</th><th>일정</th><th>상태</th></tr>'
        + x.steps.map(function (s, i) { return '<tr class="' + s.st + '"><td class="t">' + flaps(s.t) + '</td><td>' + s.k + '<small>' + s.sub + '</small></td><td>' + stTxt(x, i) + '</td></tr>'; }).join('')
        + '</table><div class="ft"><span>' + __BU(x.part) + ' <b>' + x.pos + '번</b></span><span>' + (x.ph === 0 ? '출발 알림 <b>' + x.alarm + '</b>' : '배치표 ' + x.chk + ' 확인') + '</span></div></div>';
    },
    B: function (x) {
      var k = Math.min(x.ph, 3), nx = x.ph >= 4 ? { k: '근무 중', t: x.c.tee, sub: '' } : x.steps[k];
      var others = x.steps.filter(function (s, i) { return i !== k; });
      return '<div class="sb sbB">' + hd(x)
        + '<div class="main"><div class="lab"><span class="nx"><em>다음</em>' + nx.k + (nx.sub ? ' · ' + nx.sub : '') + '</span><span class="cap">' + __BU(x.part) + ' ' + x.pos + '번</span></div>'
        + '<div class="bigf">' + flaps(nx.t) + '</div>'
        + '<div class="rem">' + (x.ph >= 4 ? '좋은 라운드 되세요' : nx.k + '까지 <b>' + rem(x.remMin) + '</b>' + (x.ph === 0 ? ' · ' + x.alarm + '에 알림' : '')) + '</div></div>'
        + '<div class="grid">' + others.map(function (s) { return '<div class="' + s.st + '"><span>' + s.k + '</span><b>' + s.t + (s.k === '티오프' && x.crs ? '<small>' + x.crs + '</small>' : '') + '</b></div>'; }).join('') + '</div></div>';
    },
    C: function (x) {
      var prog = x.ph === 0 ? 0 : x.ph >= 4 ? 100 : [0, 33, 66, 100][x.ph];
      return '<div class="sb sbC"><div class="datef">' + flaps(p2(x.mo) + '.' + p2(x.dd))
        + '<div class="side"><span class="rel">' + x.rel + ' 근무</span><div class="wk">' + x.wd + '요일</div></div></div>'
        + '<div class="route"><div class="p"><span>출발</span><b>' + x.c.leave + '</b></div><div class="ln"><i style="left:' + prog + '%"></i></div>'
        + '<div class="p r"><span>티오프 ' + x.crs + '</span><b>' + x.c.tee + '</b></div></div>'
        + '<div class="strip"><span>도착 <b>' + x.c.arrive + '</b> · 백대기 <b>' + x.c.standby + '</b></span><span>' + __BU(x.part) + ' <b>' + x.pos + '번</b></span></div></div>';
    },
    D: function (x) {
      var k = Math.min(x.ph, 3), nx = x.ph >= 4 ? { k: '근무 중', t: x.c.tee, sub: '' } : x.steps[k];
      var msg = x.rel + ' ' + x.mo + '월 ' + x.dd + '일 ' + x.wd + '요일 · ' + __BU(x.part) + ' ' + x.pos + '번 · 티오프 ' + x.c.tee + ' ' + x.crs + ' 코스'
        + (x.ph === 0 ? ' · ' + x.alarm + '에 출발 알림을 보내드립니다' : '') + (x.chk ? ' · 배치표 ' + x.chk + ' 확인' : '');
      return '<div class="sb sbD"><div class="row">' + flaps(nx.t) + '<div class="dest"><b>' + (x.ph === 0 ? '집 → 리버힐 CC' : nx.k + (nx.sub ? ' · ' + nx.sub : '')) + '</b>'
        + '<span>' + (x.ph >= 4 ? '좋은 라운드 되세요' : nx.k + '까지 ' + rem(x.remMin)) + '</span></div></div>'
        + '<div class="chips">' + x.steps.map(function (s) { return '<i class="' + (s.st === 'next' ? 'on' : s.st) + '">' + s.k + ' ' + s.t + '</i>'; }).join('') + '</div>'
        + '<div class="tick"><span><i>' + msg + '</i><i>' + msg + '</i></span></div></div>';
    },
    E: function (x) {
      var k = Math.min(x.ph, 3), nx = x.ph >= 4 ? { k: '근무 중', t: x.c.tee } : x.steps[k];
      return '<div class="sb sbE"><div class="scr"><div class="l1"><span class="led g d">' + x.rel + '</span><span class="led w d">' + x.mo + '월 ' + x.dd + '일 ' + x.wd + '요일</span></div>'
        + '<div class="dot big">' + nx.t + '</div>'
        + '<div class="l1"><span class="led w l3">' + nx.k + (x.ph === 0 ? ' · 집' : '') + '</span><span class="led l3' + (x.off >= 1 ? '' : ' blink') + '">' + (x.ph >= 4 ? '' : rem(x.remMin)) + '</span></div></div>'
        + '<div class="rows">' + x.steps.filter(function (s, i) { return i !== k; }).map(function (s) {
          return '<div><span>' + s.k + '</span><b class="led' + (s.st === 'done' ? ' w' : '') + '">' + s.t + '</b></div>'; }).join('') + '</div></div>';
    },
  };
  ['1', '2', '3', '4'].forEach(function (n) { V['E' + n] = function (x) { return V.E(x).replace('class="sb sbE"', 'class="sb sbE t' + n + '"'); }; });
  window.renderBoard = function (bd) {
    window.__lastBdAny = bd;
    var vx = window.__VX;
    var st = bd && bd.state && bd.state.status;
    var isWork = st === 'assigned' || st === 'work' || st === 'your_turn';
    var isSp = st === 'spare' || st === 'waiting' || st === 'near';
    document.body.classList.toggle('vxF', vx === 'F');   // F에선 다른 부를 판 안 띠로 보여 주므로 아래 옛 라운드 카드는 접는다
    // 스페어 판일 땐 히어로 아래 '아래에서 대기 순번과 확정선을 확인하세요.' 문구를 접고 그 자리만큼 판을 쓴다(12/10 사용자)
    document.body.classList.toggle('vxFsp', vx === 'F' && isSp);
    // ★판이 없는 날(순번 제외·배치 없음·배치표 전)과 근무 예정(티오프 전)도 같은 안내판으로
    if (vx === 'F' && window.__VXFN) {
      var kN = (st === 'off' && bd.state.offReason === 'removed') ? 'removed'
        : (isSp && window.notOnBoard && notOnBoard(bd.state)) ? 'noton'
        : (!st || st === 'unknown') ? 'wait' : '';
      var hN = kN ? window.__VXFN(bd, kN) : (isWork && (!bd.commute || !bd.state.teeTime) && window.__VXFP) ? window.__VXFP(bd) : '';
      if (hN) { var sN = $('boardSlot'), hrN = $('todayHero'); if (hrN) hrN.classList.remove('hero-off');
        window.__lastBd = null; if (sN._h === hN) return; var fN = sN._vx !== 'FN'; sN.innerHTML = hN; sN._h = hN; sN._vx = 'FN';
        var bN = sN.querySelector('.sb'); if (bN && fN) bN.classList.add('anim'); return; }
    }
    if (vx === 'F' && isSp && window.__VXFS) {
      window.__lastBdS = bd;
      var sh = window.__VXFS(bd);
      if (sh) { var sl = $('boardSlot'), fr = !sl.querySelector('.sbS') || sl._vx !== 'FS' + (window.__SV || '1');
        var he = $('todayHero'); if (he) he.classList.remove('hero-off');
        if (sl._h === sh && !fr) return; sl.innerHTML = sh; sl._h = sh; sl._vx = 'FS' + (window.__SV || '1');
        var bb = sl.querySelector('.sb'); if (bb && fr) bb.classList.add('anim'); return; }
    }
    // ★쉬는 날 저녁에 내일 배치표가 와도 자정까지는 엽서 — 내일 근무는 엽서의 '다음 근무' 줄에 적힌다. 자정이 지나면 근무 판.
    var offEve = vx === 'F' && window.__VXFO && window.__offToday && Number(bd.dayOffset) >= 1 && (isWork || isSp) && window.__offToday();
    if (vx === 'F' && (offEve || (st === 'off' && bd.state.offReason !== 'removed')) && window.__VXFO) {
      window.__lastBdO = bd;
      var oh = window.__VXFO(bd), so = $('boardSlot');
      if (oh) { var hO = $('todayHero'); if (hO) hO.classList.remove('hero-off');
        if (so._h === oh && so._vx === 'FO') return; var fo = so._vx !== 'FO'; so.innerHTML = oh; so._h = oh; so._vx = 'FO'; if (window.__paintLed) window.__paintLed(so); var bo = so.querySelector('.sb'); if (bo && fo) bo.classList.add('anim'); return; }
    }
    if (vx === '0' || !isWork || !bd.commute || (!V[vx] && !(vx === 'F' && window.__VXF))) return orig(bd);
    var heroEl = $('todayHero'); if (heroEl) heroEl.classList.remove('hero-off');
    var slot = $('boardSlot');
    var fresh = !slot.querySelector('.sb') || slot._vx !== vx;   // 처음 들어올 때만 판이 넘어가는 연출
    I = 0;
    window.__lastBd = bd;
    var html = vx === 'F' ? window.__VXF(data(bd), bd) : V[vx](data(bd));
    if (slot._h === html && !fresh) return;
    slot.innerHTML = html; slot._h = html; slot._vx = vx;
    var b = slot.querySelector('.sb'); if (b && fresh) b.classList.add('anim');
    if (vx === 'F' && window.__VXFtick) window.__VXFtick();
  };
  try { if (lastToday) renderToday(lastToday); } catch (e) {}
})();
(function () {
  var MEGA = '<svg viewBox="0 0 24 24"><path class="bd" d="M3 9.6c0-.6.4-1 1-1h3l4.6-3.8c.6-.5 1.4-.1 1.4.7v13c0 .8-.8 1.2-1.4.7L7 15.4H4c-.6 0-1-.4-1-1Z"/><path class="wv" d="M16 9.2a4 4 0 0 1 0 5.6"/><path class="wv w2" d="M18.8 6.6a7.6 7.6 0 0 1 0 10.8"/></svg>';
  var WXH = null, N = 26;
  function rem(m) { if (m <= 0) return '지금'; var h = Math.floor(m / 60), r = m % 60; return h ? (h + '시간' + (r ? ' ' + r + '분' : '')) : r + '분'; }
  function mmss(sec) { sec = Math.max(0, Math.round(sec)); var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
    return (h ? h + ':' : '') + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0'); }
  function cdText(lv) { return lv.ph >= 4 ? '' : (lv.left > 3600 ? rem(Math.round(lv.left / 60)) : mmss(lv.left)); }
  function live(bd) {
    var c = bd.commute, d = new Date(), nowS = d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds();
    var L = toMin(c.leave) * 60, A = toMin(c.arrive) * 60, B = toMin(c.standby) * 60, T = toMin(c.tee) * 60, off = Number(bd.dayOffset) || 0;
    var ph = off >= 1 ? 0 : nowS < L ? 0 : nowS < A ? 1 : nowS < B ? 2 : nowS < T ? 3 : 4;
    // ★라운드 끝 — 티오프 뒤 18홀 4시간 30분(전반만 9홀 2시간 30분). 그 뒤로는 '근무 중'이 아니라 '수고하셨어요'.
    var holes = Number(bd.holes) || 18, E = T + (holes <= 9 ? 150 : 270) * 60;
    if (bd.endAt != null) E = Number(bd.endAt) * 60;   // 하루 판(아래 감싸개)이 정한 '끝났다고 볼 때' — 다음 부 백대기 또는 티오프 5시간 뒤
    if (ph === 4 && nowS >= E) ph = 5;
    var target = off >= 1 ? L + 86400 * off : [L, A, B, T, T, E][ph];
    var frac = ph === 0 ? 0 : ph === 1 ? (nowS - L) / Math.max(1, A - L) : ph === 2 ? 0 : ph === 3 ? (nowS - B) / Math.max(1, T - B) : 1;
    return { ph: ph, off: off, left: target - nowS, frac: Math.max(0, Math.min(1, frac)), end: E };
  }
  function lampOf(x, lv) {
    if (lv.ph === 0) {
      if (lv.off >= 1) return '<span class="lamp ok"><i></i>' + x.rel + ' 출발 예정</span>';
      if (lv.left <= 30 * 60) return '<span class="lamp go bl"><i></i>탑승 안내 · 곧 출발</span>';
      return '<span class="lamp ok"><i></i>정시 출발 예정</span>';
    }
    if (lv.ph === 1) return '<span class="lamp go"><i></i>이동 중<span class="mv"><b></b><b></b><b></b></span></span>';
    if (lv.ph === 2) return '<span class="lamp ok"><i></i>' + (x.c.fixed ? '출석 확인 대기' : '도착 · 백대기 대기') + '</span>';
    if (lv.ph === 3) return '<span class="lamp go' + (lv.left <= 10 * 60 ? ' bl' : '') + '"><i></i>티오프 준비</span>';
    return '<span class="lamp ok"><i></i>근무 중</span>';
  }
  function dotsHTML(lv) {
    var lit = Math.round(lv.frac * N), moving = lv.ph === 1 || lv.ph === 3, out = '';
    for (var i = 0; i < N; i++) out += '<i class="' + (i < lit ? 'on' : '') + (moving && i === Math.min(N - 1, lit) ? ' hp' : '') + '"></i>';
    return out;
  }
  function endsHTML(x, lv) {
    return lv.ph <= 1 ? '<span>집<b>' + x.c.leave + '</b></span><span>리버힐 CC<b>' + x.c.arrive + '</b></span>'
      : '<span>' + x.mid + '<b>' + x.c.standby + '</b></span><span>티오프 ' + x.crs + '<b>' + x.c.tee + '</b></span>';
  }
  function news(x, lv) {
    var t = [];
    if (lv.ph === 0 && lv.off >= 1) t.push(['출발', x.rel + ' ' + x.mo + '/' + x.dd + ' (' + x.wd + ') ' + x.c.leave + ' 출발 · ' + x.alarm + ' 알림 예정']);
    else if (lv.ph === 0 && lv.left <= 30 * 60) t.push(['출발', '잠시 후 출발 · ' + x.c.leave + '에 집에서 나가세요']);
    else if (lv.ph === 0) t.push(['출발', '오늘 ' + x.c.leave + ' 출발 · ' + x.alarm + ' 알림 예정']);
    else if (lv.ph === 1) t.push(['이동', x.c.arrive + ' 도착 예정 · 안전 운전하세요']);
    else if (lv.ph === 2) t.push(x.c.fixed ? ['출석', x.c.standby + ' 출석 확인 · 늦으면 벌당이에요', 'r'] : ['대기', x.c.standby + ' 백대기 시작 · 카트와 백을 준비하세요']);
    if (x.c.fixed) t.push(['샷건', (x.c.note || '고정 시간표') + ' · 모두 ' + x.c.tee + '에 함께 출발', 'w']);
    else if (lv.ph === 3) t.push(['티오프', x.c.tee + ' ' + x.crs + ' · 곧 라운드가 시작됩니다']);
    else t.push(['근무', '좋은 라운드 되세요']);
    var w = WXH || {}, hrs = Array.isArray(w.hours) ? w.hours : [], nowH = new Date().getHours();
    var rain = hrs.filter(function (h) { return Number(h.pop) >= 50 && (lv.off >= 1 || Number(h.hour) >= nowH); })[0];
    if (rain) t.push(['날씨', (lv.off >= 1 ? x.rel + ' ' : '오늘 ') + rain.hour + '시부터 비 소식 · 강수 ' + rain.pop + '% · 우비를 챙기세요', 'w']);
    var feels = w.current && w.current.feels;
    if (feels != null && feels <= 3) t.push(['날씨', '체감 ' + feels + '° · 장갑과 손난로를 챙기세요', 'w']);
    t.push(['배치', __BU(x.part) + ' ' + x.pos + '번 · 티오프 ' + x.c.tee + ' ' + x.crs]);
    if (x.chk) t.push(['확인', '배치표 ' + x.chk + ' 확인 · 바뀌면 바로 알려드려요', 'w']);
    // 공지·전달(배치표 공지사항 칸 + 주임님 카톡)을 내 소식 사이사이에 끼운다 — 한데 몰리지 않게
    var nt = (ANN || []).map(function (a) { return [a.src === 'kakao' ? '전달' : '공지', a.text, a.level === 'must' ? 'r' : 'w']; });
    if (nt.length) { var mix = [], i = 0, j = 0; while (i < t.length || j < nt.length) { if (i < t.length) mix.push(t[i++]); if (j < nt.length) mix.push(nt[j++]); } t = mix; }
    var one = t.map(function (s) { return '<span class="an-m ' + (s[2] || '') + '"><u><b>' + s[0] + '</b></u>' + s[1] + '</span><i class="an-sep"></i>'; }).join('');
    return '<span class="an-rl">' + one + one + '</span>';
  }
  // ── 내 코스 앞뒤 팀(12/19 사용자): 순번 순서가 아니라 그날 내 코스(IN/OUT)에서 내 바로 앞·뒤로 나가는 팀 ──
  //  배치표 티오프 칸(teeGrid)에서 내 코스만 골라 시각 순으로 — 앞 둘·나·뒤 둘(끝에 걸리면 반대쪽으로 채워 다섯).
  var XN = 8;   // 키 맞추기용 덧줄 최대 수
  function crsNb(s, pos) {
    s = s || {}; pos = Number(pos) || 0;
    var g = Array.isArray(s.teeGrid) ? s.teeGrid : [], ros = Array.isArray(s.roster3) ? s.roster3 : [];
    var me = g.filter(function (t) { return Number(t.pos) === pos && t.time; })[0];
    if (!me || !me.course) return '';
    var C = String(me.course).toUpperCase(), seen = {};
    var same = g.filter(function (t) { var k = Number(t.pos); if (!t.time || String(t.course || '').toUpperCase() !== C || seen[k]) return false; seen[k] = 1; return true; })
      .sort(function (a, b) { return (toMin(a.time) - toMin(b.time)) || (Number(a.pos) - Number(b.pos)); });
    var i = -1; same.forEach(function (t, k) { if (Number(t.pos) === pos) i = k; });
    if (i < 0 || same.length < 2) return '';
    // 12/19 사용자: 내 앞 한 팀·내 뒤 두 팀만(그 이상은 판이 길어져 아래 '전체 보기'가 첫 화면에서 안 보였다)
    // 12/19 사용자(다시): 나를 가운데 — 앞 한 팀·나·뒤 한 팀. 내가 첫 팀이면 뒤 두 팀으로 세 줄을 채운다
    // 12/19 사용자(또): 내가 첫 팀이면 '뒤 2번째' 말고 앞 팀 자리에 '없음' — 늘 앞 팀·내 팀·뒷 팀 세 줄
    var a = Math.max(0, i - 1), b = Math.min(same.length, i + 2);
    var nm = function (p) { var c = ros[p - 1]; return c ? (typeof occName === 'function' ? occName(c) : String(c)) : ''; };
    var rows = '';
    var none = function (d) { return '<div class="fr none" data-d="' + d + '"><span class="no"></span><span class="nm">없음</span><span class="tm"></span><span class="rm">' + (d < 0 ? '앞 팀' : '뒷 팀') + '</span></div>'; };
    if (i === 0) rows += none(-1);
    for (var k = Math.max(0, a - XN); k < b; k++) {   // a 앞쪽은 키 맞출 때 켜는 줄(data-x, 처음엔 숨김)
      var t = same[k], p = Number(t.pos), d = k - i;
      rows += '<div class="fr' + (d === 0 ? ' me' : '') + '"' + (k < a ? ' data-x="' + (a - k) + '" hidden' : ' data-d="' + d + '"') + '><span class="no">' + p + '</span><span class="nm">' + esc(nm(p) || '-') + '</span>'
        + '<span class="tm">' + t.time + '<i>' + esc(C) + '</i></span><span class="rm">' + (d === 0 ? '내 팀' : d === -1 ? '앞 팀' : d === 1 ? '뒷 팀' : d < 0 ? '앞 ' + (-d) + '번째' : '뒤 ' + d + '번째') + '</span></div>';
    }
    if (i === same.length - 1) rows += none(1);
    return '<div class="cnb"><div class="fr h"><span style="text-align:right;padding-right:4px">순번</span><span>내 코스 <b class="cnb-c">' + esc(C) + '</b> 앞뒤</span><span>티오프</span><span style="text-align:right">순서</span></div>' + rows + '</div>';
  }
  window.__crsNb = crsNb;
  // 큰 시각 옆 코스 표시(12/19 사용자: 시간만 말고 어느 코스인지도) — 코스를 모르면 '미정'
  // 남은 시간이 큰 시각 옆에 붙는 판(본배치)은 자리가 없어 남은 시간 위에 한 줄로
  function crsLine(x) {
    var c = x && x.s && x.s.course ? String(x.s.course).toUpperCase() : '';
    return '<span class="crl led w">' + (c ? c + ' 코스' : '코스 미정') + '</span>';
  }
  function crsTag(x) {
    var c = x && x.s && x.s.course ? String(x.s.course).toUpperCase() : '';
    return '<div class="crt"><span class="led w">코스</span>' + (c ? '<b class="dot crd">' + c + '</b>' : '<b class="led w un">미정</b>') + '</div>';
  }
  // 남는 칸만큼만 보인다 — 넘치면 나에게서 먼 줄부터 숨긴다(앞뒤 고르게). 판을 그린 뒤·창 크기 바뀔 때 부른다.
  window.__fitCnb = function (root) {
    var c = root && root.querySelector('.cnb'); if (!c) return;
    var rs = [].slice.call(c.querySelectorAll('.fr[data-d]'));
    rs.forEach(function (r) { r.hidden = false; });
    rs.sort(function (x, y) { var a = Math.abs(+x.dataset.d), b = Math.abs(+y.dataset.d); return b - a || (+x.dataset.d) - (+y.dataset.d); });
    var k = 0; while (c.scrollHeight > c.clientHeight + 1 && k < rs.length - 1) { if (+rs[k].dataset.d !== 0) rs[k].hidden = true; k++; }
    // 내 줄조차 못 들어가면 목록을 통째로 안 보인다(점선만 남지 않게) — 큰 시각이 먼저다
    c.style.visibility = c.scrollHeight > c.clientHeight + 1 ? 'hidden' : '';
  };
  // 판은 '내용이 바뀔 때만' 다시 그린다 — 남은 시간·노선 점은 아래 1초 타이머가 갈아 끼운다(안내 띠가 끊기지 않게)
  window.__VXF = function (x, bd) {
    var lv = live(bd);
    if (lv.ph === 5 && window.__VXFend) return window.__VXFend(x, bd, lv);
    var k = Math.min(lv.ph, 3), nx = lv.ph >= 4 ? { k: '근무 중', t: x.c.tee } : x.steps[k];
    var others = x.steps.filter(function (s, i) { return i !== k; });
    return '<div class="sb sbE sbF"><div class="scr">'
      + '<div class="l1">' + lampOf(x, lv) + '<span class="l1r"><b class="ptg">' + __BU(x.part) + '</b>' + dtH(x.mo, x.dd, x.wd) + '</span></div>'
      + '<div class="mid"><div class="bgr"><div class="dot big">' + nx.t + '</div>' + crsTag(x) + '</div><div class="cd">' + crsLine(x) + '<small>' + (lv.ph >= 4 ? '' : nx.k + '까지') + '</small><b class="led" data-cd></b></div></div>'
      + '<div class="route"><div class="dots" data-dots></div><div class="ends">' + endsHTML(x, lv) + '</div></div>' + crsNb(bd.state, x.pos) + '</div>'
      + '<div class="rows">' + others.map(function (s) { return '<div><span>' + s.k + '</span><b class="led' + (s.st === 'done' ? ' w' : '') + '">' + s.t + '</b></div>'; }).join('') + '</div>'
      + (window.__rdStrip ? window.__rdStrip(x.part) : '')
      + fpFoot(bd.state, x.part, x.pos)
      + '<div class="annc"><div class="an-tag"><span class="an-bdg">' + MEGA + '<b>안내</b></span></div><div class="an-vp">' + news(x, lv) + '</div></div></div>';
  };
  setInterval(function () {
    if (window.__VX === 'F' && window.__lastBdS && document.querySelector('#boardSlot .sbS')) { try { window.renderBoard(window.__lastBdS); } catch (e) {} }
  }, 15000);
  function tick() {
    if (window.__VX !== 'F' || !window.__lastBd) return;
    var slot = $('boardSlot'), b = slot && slot.querySelector('.sbF'); if (!b) return;
    var cnb = b.querySelector('.cnb'), cw = b.clientHeight + 'x' + b.clientWidth + 'x' + (cnb ? cnb.clientHeight : 0);
    if (b._cnbW !== cw) { window.__fitCnb(b); b._cnbW = b.clientHeight + 'x' + b.clientWidth + 'x' + (cnb ? cnb.clientHeight : 0); }
    var lv = live(window.__lastBd);
    var cd = b.querySelector('[data-cd]'); if (cd) cd.textContent = cdText(lv);
    var ds = b.querySelector('[data-dots]'); if (ds) { var h = dotsHTML(lv); if (ds._h !== h) { ds.innerHTML = h; ds._h = h; } }
  }
  // ══ 스페어 판 — 출발 예정 항공편을 한 번에 보여 주는 안내판 (유형 1~5) ══
  // 날짜: 넓은 폰은 '12월 1일 화요일', 좁은 폰(380px 아래)은 '12/1 화' — 램프와 날짜가 두 줄로 꺾이지 않게
  function dtH(mo, dd, wd) { return '<span class="led w d dl">' + mo + '월 ' + dd + '일 ' + wd + '요일</span><span class="led w d ds">' + mo + '/' + dd + ' ' + wd + '</span>'; }
  function spRows(bd) {
    var s = bd.state, roster = Array.isArray(s.roster3) ? s.roster3 : [], grid = Array.isArray(s.teeGrid) ? s.teeGrid : [];
    var cut = Number(s.cutLine) || 0;
    var myName = String((meState && meState.profile && meState.profile.boardName) || '').trim(), mn = myName.replace(/\s/g, '');
    var idx = mn ? roster.findIndex(function (n) { return occName(n) === mn; }) : -1;
    if (idx < 0 && mn) idx = roster.findIndex(function (n) { return nameLooseEq(occName(n), myName); });
    var my = idx >= 0 ? idx + 1 : (Number(s.myPosition) || 0);
    // 내가 순번을 고친 날: 서버 순번이 정답. 명단 표시는 내 자리와 그 자리 사람을 맞바꿔 보여 준다(명단 원본은 배치표 그대로).
    if (s._selfPos && Number(s.myPosition) > 0 && my !== Number(s.myPosition)) {
      var to = Number(s.myPosition); roster = roster.slice();
      if (idx >= 0) { var tmp = roster[to - 1]; roster[to - 1] = roster[idx]; roster[idx] = tmp; }
      my = to;
    }
    // 내가 순번을 고친 날: 서버 순번이 정답. 명단 표시는 내 자리와 그 자리 사람을 맞바꿔 보여 준다(명단 원본은 배치표 그대로).
    if (s._selfPos && Number(s.myPosition) > 0 && my !== Number(s.myPosition)) {
      var to = Number(s.myPosition); roster = roster.slice();
      if (idx >= 0) { var tmp = roster[to - 1]; roster[to - 1] = roster[idx]; roster[idx] = tmp; }
      my = to;
    }
    if (!cut || !my || my <= cut) return null;
    var nm = function (p) { return roster[p - 1] ? occName(roster[p - 1]) : ''; };
    var tee = function (p) { var g = grid.filter(function (x) { return Number(x.pos) === p; })[0]; return g && g.time ? g : null; };
    return { cut: cut, my: my, rank: my - cut, ahead: my - cut - 1, nm: nm, tee: tee, total: roster.length };
  }
  var PLANE = '<svg viewBox="0 0 24 24"><path d="M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z"/></svg>';
  function hero(R) {
    // 몇 번째 스페어만 크게. ('내 앞 대기 n명'은 명단 속 알림 문장과 겹쳐 뺐다 — 12/10 사용자)
    return '<div class="hero2"><div class="rk"><span class="dot big">' + R.rank + '</span><small>번째<br>스페어</small></div></div>';
  }
  // 대기 줄에 보일 순번들: 확정선 다음부터 나까지(길면 가운데 접기) + 내 뒤 하나
  function waitList(R, max) {
    var a = [], from = R.cut + 1, to = R.my - 1;
    if (to - from + 1 <= max) { for (var p = from; p <= to; p++) a.push(p); }
    else { a.push(from); a.push(-(to - from - 1)); a.push(to); }
    return a;
  }
  // 티오프 T 기준 운항 상태 — 출근 중(T-120~T-50) · 백대기 중(~T-15) · 광장 대기(~T-10) · 코스 이동(~T) · 근무 중(T~)
  function liveOf(t) {
    if (!t || toMin(t.time) == null) return ['ok', '확정'];
    var d = new Date(), now = d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60, T = toMin(t.time), r = T - now;
    var mv = '<span class="mv"><b></b><b></b><b></b></span>';
    if (t.cancel) return ['cx', '캔슬'];
    if (lastToday && Number(lastToday.dayOffset) > 0) return ['pl', '예정'];   // 전날 보는 내일 판: 아직 아무도 안 움직인다
    if (r > 120) return ['pl', '예정'];
    if (r > 50) return ['wt2', '출근 중' + mv];
    if (new Date(Date.now()+9*3600000).toISOString().slice(0,10)>='2027-01-01') {
      if (r>45) return ['wt2','출근 보고'+mv];
      if (r>30) return ['bk','백대기 중'+mv];
      if (r>15) return ['cs','광장 이동 준비'+mv];
    }
    if (r > 15) return ['bk', '백대기 중' + mv];
    if (r > 10) return ['cs', '광장 대기' + mv];
    if (r > 0) return ['cs', '코스 이동' + mv];
    return ['wk', '근무 중'];
  }
  var LAY = {
    // 1 · 출발 안내판 표
    '1': function (R) {
      var i = 0, row = function (p, kind, rmk) {
        var t = kind === 'dn' ? R.tee(p) : null;
        var tm = t ? '<span class="tm">' + t.time + (t.course ? '<i>' + t.course + '</i>' : '<i class="un">코스 미정</i>') + '</span>' : '<span class="tm tba">대기 중</span>';
        return '<div class="fr ' + kind + ' sbS-r" style="--i:' + (i++) + '"><span class="no">' + p + '</span><span class="nm">' + esc(R.nm(p) || '대기') + (kind !== 'dn' && p - R.cut === 1 ? '<em class="nx">다음 차례</em>' : '') + '</span>' + tm + '<span class="rm ' + rmk[0] + '">' + rmk[1] + '</span></div>';
      };
      var rows = ['<div class="fr h"><span style="text-align:right;padding-right:4px">순번</span><span>이름</span><span>티오프</span><span style="text-align:right">상태</span></div>'];
      // 확정된 캐디는 티오프 시각으로 지금 상태를 짐작해 띄운다(비행기 운항 상태처럼)
      // 12/19 사용자(폰 한 화면에): 근무선 위는 두 팀만
      //  두 장(본배치·가배치) 키를 맞출 때 짧은 판은 빈칸 대신 위 줄을 하나씩 더 보인다(12/19 사용자) — 미리 숨겨 그려 두고 board-ga.js 가 켠다
      for (var q = Math.max(1, R.cut - 1 - XN); q < Math.max(1, R.cut - 1); q++) rows.push(row(q, 'dn', liveOf(R.tee(q))).replace('<div class="fr ', '<div data-x="' + (R.cut - 1 - q) + '" hidden class="fr '));
      for (var q = Math.max(1, R.cut - 1); q <= R.cut; q++) rows.push(row(q, 'dn', liveOf(R.tee(q))));
      rows.push('<div class="cutl sbS-r" style="--i:' + (i++) + '"><i></i><b>확정예약선</b><i></i></div>');
      // 확정예약선 바로 아래: 내 앞 대기가 적으면(2명 이하 — 12/19 3→2) 그 사람들을 그대로, 많으면 'n명 대기' 한 줄로 접고 바로 내 줄.
      //  상태 말은 캐디들이 쓰는 대로 '스페어 n번'(12/10 사용자).
      var ahead = R.my - R.cut - 1;
      //  접힌 자리는 줄(점선) 대신 알림 문자처럼 한 마디로 — 'OOO님 앞으로 n명이 대기 중입니다'(12/10 사용자)
      if (ahead > 2) rows.push('<div class="fr fold sbS-r" style="--i:' + (i++) + '"><span></span><span class="nm">' + esc(R.nm(R.my) || '내') + '님 앞으로 <b>' + ahead + '명</b>이 대기 중입니다</span></div>');
      else for (var w = R.cut + 1; w < R.my; w++) rows.push(row(w, '', ['wt', '스페어 ' + (w - R.cut) + '번']));
      rows.push(row(R.my, 'me', ['my', '스페어 ' + R.rank + '번']));
      // 내 뒤 캐디는 한 사람만(12/19 사용자: 폰 한 화면에 — 예전 세 사람)
      for (var bk = 1; bk <= 1 && R.my + bk <= R.total; bk++) rows.push(row(R.my + bk, 'dim', ['wt', '스페어 ' + (R.rank + bk) + '번']));
      return hero(R) + '<div class="fids">' + rows.join('') + '</div>';
    },
    // 2 · 탑승구 대기열
    '2': function (R) {
      var tl = function (p, kind, s) { return '<div class="q2t ' + kind + ' sbS-r"><span class="q2n">' + p + '</span><span class="q2m">' + esc(R.nm(p) || '') + '</span><span class="q2s">' + s + '</span></div>'; };
      var q = [];
      var t = R.tee(R.cut);
      q.push(tl(R.cut, 'q2d', t ? t.time : '확정'));
      q.push('<div class="q2g"><i></i><b>확정선</b><i></i></div>');
      waitList(R, 2).forEach(function (p) {
        if (p < 0) { q.push('<div class="q2t sbS-r"><span class="q2n">···</span><span class="q2m">' + (-p) + '명</span><span class="q2s">대기</span></div>'); return; }
        var k = p - R.cut; q.push(tl(p, k === 1 ? 'q2x' : '', k === 1 ? '다음' : k + '번'));
      });
      q.push(tl(R.my, 'q2me', R.rank + '번 · 나'));
      if (R.my + 1 <= R.total) q.push(tl(R.my + 1, 'q2dim', (R.rank + 1) + '번'));
      return hero(R) + '<div class="q2">' + q.join('') + '</div>'
        + '<div class="q2f"><span>팀이 하나 들어올 때마다 한 칸씩 앞으로</span><span class="q2a"><i></i><i></i><i></i></span></div>';
    },
    // 3 · 넘김판 전광판
    '3': function (R) {
      var I = 0;
      var fl = function (str, cls) { return '<span class="flg">' + String(str).split('').map(function (ch) {
        if (ch === ':') return '<span class="col">:</span>';
        if (ch === ' ') return '<span class="fl k" style="--i:' + (I++) + '"></span>';
        var k = /[가-힣]/.test(ch) ? ' k' : '';
        return '<span class="fl' + k + (cls ? ' ' + cls : '') + '" style="--i:' + (I++) + '">' + ch + '</span>'; }).join('') + '</span>'; };
      var pad = function (s, n) { s = String(s); while (s.length < n) s += ' '; return s; };
      var row = function (p, kind, st, stc) {
        var t = kind === 'f3d' ? R.tee(p) : null;
        return '<div class="f3r ' + kind + '">' + fl(String(p).padStart(2, '0'), 'a') + fl(pad(R.nm(p) || '', 3)) + fl(t ? t.time : '--:--', t ? 'a' : '') + '<span class="f3s">' + fl(pad(st, 4), stc) + '</span></div>';
      };
      var rows = [];
      rows.push(row(R.cut, 'f3d', '확정', 'g'));
      rows.push('<div class="f3c"><i></i><b>확정선</b><i></i></div>');
      waitList(R, 2).forEach(function (p) {
        if (p < 0) { rows.push('<div class="f3c" style="opacity:.6"><i style="opacity:.3"></i><b style="color:#9bb6cc">' + (-p) + '명 대기</b><i style="opacity:.3"></i></div>'); return; }
        var k = p - R.cut; rows.push(row(p, k === 1 ? 'f3x' : '', k === 1 ? '다음차례' : k + '번대기', k === 1 ? 'a' : ''));
      });
      rows.push(row(R.my, 'f3me', R.rank + '번 나', ''));
      if (R.my + 1 <= R.total) rows.push(row(R.my + 1, 'f3dim', (R.rank + 1) + '번대기', ''));
      return hero(R) + '<div class="f3h"><span>순번 · 이름</span><span>티오프 · 상태</span></div>' + rows.join('');
    },
    // 4 · 번호표 호출판
    '4': function (R) {
      var seg = ''; for (var k = 1; k <= Math.min(R.rank, 8); k++) seg += '<i class="' + (k === 1 ? 'on' : '') + '"></i>';
      var call = ['<b style="color:#9bb6cc">다음 호출</b>'];
      waitList(R, 3).forEach(function (p) { if (p < 0) { call.push('<span>… ' + (-p) + '명</span>'); return; } call.push('<span class="' + (p === R.cut + 1 ? 'c4x' : '') + '">' + p + ' ' + esc(R.nm(p)) + '</span>'); });
      call.push('<span class="c4me">' + R.my + ' 나</span>');
      return '<div class="c4">'
        + '<div class="c4b"><small>지금 확정</small><span class="dot g">' + R.cut + '</span><span class="c4m">' + esc(R.nm(R.cut)) + '까지</span></div>'
        + '<div class="c4g"><span class="c4s">' + seg + '</span><b>' + R.rank + '칸 남음</b></div>'
        + '<div class="c4b c4my"><small>내 번호</small><span class="dot">' + R.my + '</span><span class="c4m">' + R.rank + '번째 스페어</span></div></div>'
        + '<div class="c4c">' + call.join('') + '</div>';
    },
    // 5 · 활주로 대기
    '5': function (R) {
      var p5 = function (p, kind) { return '<div class="r5p ' + kind + ' sbS-r">' + PLANE + '<span class="r5n">' + p + '</span><span class="r5m">' + esc(R.nm(p) || '') + '</span></div>'; };
      var a = [];
      if (R.my + 1 <= R.total) a.push(p5(R.my + 1, 'r5dim'));
      a.push(p5(R.my, 'r5me'));
      waitList(R, 2).slice().reverse().forEach(function (p) {
        if (p < 0) { a.push('<div class="r5p sbS-r" style="opacity:.6"><span class="r5n" style="margin-top:6px">···</span><span class="r5m">' + (-p) + '명</span></div>'); return; }
        a.push(p5(p, p === R.cut + 1 ? 'r5x' : ''));
      });
      a.push('<div class="r5ln"><i></i></div>');
      a.push(p5(R.cut, 'r5d'));
      var t = R.tee(R.cut);
      return hero(R) + '<div class="r5w"><div class="r5l">' + a.join('') + '</div></div>'
        + '<div class="r5lb"><span>대기 줄 · 앞으로 <b>' + R.ahead + '대</b></span><span><b>이륙선 = 확정선</b></span><span><em>' + R.cut + '번 이륙' + (t ? ' ' + t.time : '') + '</em></span></div>';
    },
  };
  window.homeSpareRows = spRows;
  window.__VXFS = function (bd) {
    var R = spRows(bd); if (!R) return null;
    var sv = String(window.__SV || '1'); if (!LAY[sv]) sv = '1';
    var m = String((lastToday && lastToday.date) || '').match(/(\d{4})년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/);
    var mo = m ? +m[2] : 0, dd = m ? +m[3] : 0, wd = m ? '일월화수목금토'[new Date(Date.UTC(+m[1], mo - 1, dd)).getUTCDay()] : '';
    var lamp = R.rank === 1 ? '<span class="lamp go bl"><i></i>다음 차례 · 대기</span>' : '<span class="lamp go"><i></i>스페어 대기 중<span class="mv"><b></b><b></b><b></b></span></span>';
    var chk = Number(bd.state.rosterAt || bd.state.updatedAt) || 0, cd = chk ? new Date(chk) : null;
    var asof = cd ? (cd.getMonth() + 1) + '/' + cd.getDate() + ' ' + String(cd.getHours()).padStart(2, '0') + ':' + String(cd.getMinutes()).padStart(2, '0') : '';
    // 안내 띠 — 대기 소식 + 날씨 + 공지·전달을 섞는다
    var t = [['대기', (R.ahead ? '앞에 ' + R.ahead + '명 · ' : '바로 다음 차례 · ') + '팀이 ' + R.rank + '개 더 들어오면 근무입니다'],
      ['확인', '당일 추가·취소가 올라오면 바로 다시 계산해 알려드려요', 'w'],
      ['안내', '팀이 취소되면 대기 순번이 한 칸씩 뒤로 밀릴 수 있어요', 'w']];
    var w = WXH || {}, hrs = Array.isArray(w.hours) ? w.hours : [], nowH = new Date().getHours();
    var rain = hrs.filter(function (h) { return Number(h.pop) >= 50 && Number(h.hour) >= nowH; })[0];
    if (rain) t.push(['날씨', '오늘 ' + rain.hour + '시부터 비 소식 · 강수 ' + rain.pop + '% · 우비를 챙기세요', 'w']);
    var nt = (ANN || []).map(function (a) { return [a.src === 'kakao' ? '전달' : '공지', a.text, a.level === 'must' ? 'r' : 'w']; });
    if (nt.length) { var mix = [], a = 0, b = 0; while (a < t.length || b < nt.length) { if (a < t.length) mix.push(t[a++]); if (b < nt.length) mix.push(nt[b++]); } t = mix; }
    var one = t.map(function (s) { return '<span class="an-m ' + (s[2] || '') + '"><u><b>' + s[0] + '</b></u>' + s[1] + '</span><i class="an-sep"></i>'; }).join('');
    return '<div class="sb sbE sbF sbS sv' + sv + '"><div class="scr">'
      + '<div class="l1">' + lamp + '<span class="l1r"><b class="ptg">' + __BU((bd.part || '2')) + '</b>' + dtH(mo, dd, wd) + '</span></div>'
      + LAY[sv](R)
      + '<div class="asof"><i></i>' + __BU((bd.part || '2')) + ' 배치표 ' + asof + ' 기준</div>' + fpFoot(bd.state, bd.part || '2', R.my) + '</div>'
      + '<div class="annc"><div class="an-tag"><span class="an-bdg">' + MEGA + '<b>안내</b></span></div><div class="an-vp"><span class="an-rl">' + one + one + '</span></div></div></div>';
  };
  // ══ 내 순번 고치기 — 백대기 중 맞바꿈·경기과 변경을 본인이 직접 반영(내 화면만 바뀐다) ══
  function fpFoot(s, part, pos) {
    var sp = s && s._selfPos, bp = sp && sp.orig ? Number(sp.orig.myPosition) || 0 : 0;
    var l = sp ? '<span class="fp-mk">' + (sp.admin ? '관리자가 고침' : sp.by ? esc(sp.byName || '') + ' 님이 대바로 적음' : '내가 고침') + (bp ? ' · 배치표 ' + bp + '번' : '') + '</span>' : '<span class="fp-lb">' + (pos ? '순번 ' + pos + '번' : '배치표에 내 순번 없음') + '</span>';
    // 다른 캐디가 대바로 내 배치표 자리에 들어왔다고 적었으면 — 내 진짜 순번은 모른다(12/14)
    if (!sp && pos) {
      var me = typeof boardOwnerName === 'function' ? String(boardOwnerName() || '').replace(/\s/g, '') : '';
      var sws = (typeof lastToday !== 'undefined' && lastToday && lastToday.swaps && lastToday.swaps[String(part)]) || [];
      var hit = sws.filter(function (x) { return Number(x.to) === Number(pos) && x.name !== me && x.partner !== me; })[0];
      if (hit) l = '<span class="fp-mk wn">' + (hit.admin ? '관리자가 ' + esc(hit.name) + ' 님을 이 자리로 적음' : esc(hit.name) + ' 님이 이 자리로 대바했다고 적음') + ' · 내 순번 확인</span>';
    }
    return '<div class="fp-ft">' + l + '<button type="button" class="fp-bt" data-fixpos>순번 고치기</button></div>';
  }
  window.__fpFoot = fpFoot;
  function fpPreview(s, p) {
    var cut = Number(s.cutLine) || 0;
    if (!cut || !p) return '';
    if (p <= cut) {
      var g = (Array.isArray(s.teeGrid) ? s.teeGrid : []).filter(function (x) { return Number(x.pos) === p; })[0];
      return '<b class="g">근무</b>' + (g && g.time ? ' · 티오프 ' + g.time + (g.course ? ' ' + g.course : ' · 코스 미정') : '');
    }
    return '<b class="a">스페어 ' + (p - cut) + '번 대기</b> · 확정예약선 ' + cut + '번';
  }
  function fpOpen() {
    var bd = (document.querySelector('#boardSlot .sbS') ? window.__lastBdS : window.__lastBd) || window.__lastBdS || window.__lastBd;
    if (!bd || !bd.state) return;
    var s = bd.state, part = String(bd.part || bd.primaryPart || s.part || '3').replace(/\D/g, '') || '3';
    var sp = s._selfPos, bp = sp && sp.orig ? Number(sp.orig.myPosition) || 0 : Number(s.myPosition) || 0;
    var cur = Number(s.myPosition) || bp || 1, val = cur;
    // 대바 상대 — 내 자리에 들어간 사람(12/14 '상대 이름까지 적기'). 전에 적은 게 있으면 채워 둔다.
    var meNm = typeof boardOwnerName === 'function' ? String(boardOwnerName() || '').replace(/\s/g, '') : '';
    var mySw = ((typeof lastToday !== 'undefined' && lastToday && lastToday.swaps && lastToday.swaps[part]) || []).filter(function (x) { return x.name === meNm; })[0];
    var who0 = (mySw && mySw.partner) || '', who = who0;
    var names = []; (Array.isArray(s.roster3) ? s.roster3 : []).forEach(function (c) { var n = typeof occName === 'function' ? occName(c) : String(c || '').replace(/\(.*?\)/g, ''); if (n && n !== meNm && names.indexOf(n) < 0) names.push(n); });
    function dirty() { return val !== cur || (!!sp && who !== who0); }
    var el = document.createElement('div'); el.className = 'fp-ov';
    function draw() {
      el.innerHTML = '<div class="fp-sh" role="dialog" aria-label="내 순번 고치기"><div class="fp-hd"><b>내 순번 고치기</b><button type="button" class="fp-x" data-fpc aria-label="닫기"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>'
        + '<p class="fp-tx">맞바꿨거나 경기과에서 순번을 바꿨을 때 직접 고쳐요. <em>대바 상대를 적으면 그 캐디 화면도 같이 바뀌어요.</em></p>'
        + '<div class="fp-st"><button type="button" class="fp-pm" data-fpd="-1" aria-label="한 칸 앞으로"><svg viewBox="0 0 24 24"><path d="M5 12h14"/></svg></button>'
        + '<div class="fp-nv"><span class="fp-n">' + val + '</span><small>' + __BU(part) + ' 순번</small></div>'
        + '<button type="button" class="fp-pm" data-fpd="1" aria-label="한 칸 뒤로"><svg viewBox="0 0 24 24"><path d="M5 12h14M12 5v14"/></svg></button></div>'
        + '<div class="fp-pv">' + (fpPreview(s, val) || '&nbsp;') + '</div>'
        + '<div class="fp-ref">배치표 순번 <b>' + (bp || '—') + '번</b>' + (sp ? ' · 지금은 <b>' + cur + '번</b>' : '') + '</div>'
        + '<label class="fp-wl" for="fpWi">내 자리' + (bp ? '(' + bp + '번)' : '') + '에 들어간 사람 <small>대바 상대 · 모르면 비워 두세요</small></label>'
        + '<input id="fpWi" class="fp-wi" data-fpw list="fpWho" autocomplete="off" placeholder="이름" value="' + esc(who) + '">'
        + '<datalist id="fpWho">' + names.map(function (n) { return '<option value="' + esc(n) + '">'; }).join('') + '</datalist>'
        + '<button type="button" class="fp-go" data-fpgo' + (dirty() ? '' : ' disabled') + '>' + (dirty() ? val + '번으로 고치기' : '순번을 골라 주세요') + '</button>'
        + (sp ? '<button type="button" class="fp-un" data-fpun>배치표대로 되돌리기 (' + bp + '번)</button>' : '')
        + '<p class="fp-nt">오늘 하루만 적용돼요. 내일 배치표가 오면 다시 배치표 순번으로 보여요.</p></div>';
    }
    function send(pos) {
      el.classList.add('busy');
      fetch('/api/my-position', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ part: part, pos: pos, with: pos == null ? '' : String(who || '').replace(/\s/g, '') }) })
        .then(function (r) { return r.json(); })
        .then(function (j) { if (!j || !j.ok) throw new Error((j && j.error) || '고치지 못했어요'); close(); if (window.loadToday) window.loadToday(); })
        .catch(function (e) { el.classList.remove('busy'); var pv = el.querySelector('.fp-pv'); if (pv) pv.innerHTML = '<b class="r">' + esc(e.message) + '</b>'; });
    }
    function close() { el.classList.remove('on'); setTimeout(function () { el.remove(); }, 180); document.removeEventListener('keydown', key); }
    function key(e) { if (e.key === 'Escape') close(); }
    el.addEventListener('click', function (e) {
      var t = e.target.closest('button');
      if (e.target === el || (t && t.hasAttribute('data-fpc'))) return close();
      if (!t) return;
      if (t.hasAttribute('data-fpd')) { val = Math.max(1, Math.min(200, val + Number(t.getAttribute('data-fpd')))); draw(); return; }
      if (t.hasAttribute('data-fpgo') && dirty()) return send(val);
      if (t.hasAttribute('data-fpun')) return send(null);
    });
    document.addEventListener('keydown', key);
    el.addEventListener('input', function (e) {   // 상대 이름 — 다시 그리지 않고 단추만 바꾼다(입력 중 글자가 날아가지 않게)
      if (!e.target.hasAttribute || !e.target.hasAttribute('data-fpw')) return;
      who = String(e.target.value || '').replace(/\s/g, '');
      var go = el.querySelector('[data-fpgo]'); if (go) { go.disabled = !dirty(); go.textContent = dirty() ? val + '번으로 고치기' : '순번을 골라 주세요'; }
    });
    draw(); document.body.appendChild(el);
    requestAnimationFrame(function () { el.classList.add('on'); });
  }
  window.__fpOpen = fpOpen;
  if (!window.__fpBound) {
    window.__fpBound = true;
    document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-fixpos]')) fpOpen(); });
  }
  // ══ 휴무 — 계절 엽서. 쉬는 날은 분위기가 주인공: 그 계절 풍경 엽서 한 장에 우표·소인, 뒷면엔 한 줄 메모와 다음 근무.
  //  계절은 날짜로(3~5 봄 · 6~8 여름 · 9~11 가을 · 12~2 겨울), 하늘빛은 그날 시각(새벽·낮·노을·밤)으로.
  var OFJ = { y: 0, days: null, busy: false };
  function ofLoad(y) {
    if (OFJ.busy || (OFJ.y === y && OFJ.days)) return;
    OFJ.busy = true;
    fetch('/api/journal?year=' + y).then(function (r) { return r.json(); }).then(function (j) {
      OFJ.y = y; OFJ.days = {}; (j && j.days || []).forEach(function (d) { OFJ.days[d.date] = d; });
      OFJ.busy = false; var b = window.__lastBdAny || window.__lastBdO; if (b) window.renderBoard(b);   // 일지가 오면 다시 그린다(쉬는 날 저녁 판정이 일지를 본다)
    }).catch(function () { OFJ.busy = false; });
  }
  function isoOf(dt) { return dt.getUTCFullYear() + '-' + String(dt.getUTCMonth() + 1).padStart(2, '0') + '-' + String(dt.getUTCDate()).padStart(2, '0'); }
  // 초승달 — 달 원에서 비켜 놓은 원을 '가려서' 깎는다(마스크). 하늘색 원을 덮으면 달무리 위에 검은 원이 떠 보였다.
  function crescent(cx, cy, r, fill, id) {
    return '<mask id="' + id + '"><rect x="0" y="0" width="400" height="300" fill="#fff"/><circle cx="' + (cx + r * 0.5) + '" cy="' + (cy - r * 0.33) + '" r="' + (r * 0.92) + '" fill="#000"/></mask>'
      + '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + fill + '" mask="url(#' + id + ')"/>';
  }
  function skyMode() { try { return skyModeNow(); } catch (e) { return 'day'; } }
  function seasonOf(mo) { return window.__SEASON || (mo >= 3 && mo <= 5 ? 'spring' : mo >= 6 && mo <= 8 ? 'summer' : mo >= 9 && mo <= 11 ? 'autumn' : 'winter'); }
  // 하늘(시각) — 계절과 무관
  var SKY = {
    day:   { s1: '#7fbfea', s2: '#e3f2fb', orb: '#fff6d8', glow: 'rgba(255,240,190,.75)' },
    dawn:  { s1: '#f4a9a0', s2: '#fde3c6', orb: '#ffe2b8', glow: 'rgba(255,200,160,.8)' },
    dusk:  { s1: '#6d5a9c', s2: '#f6a86f', orb: '#ffc98a', glow: 'rgba(255,170,110,.85)' },
    night: { s1: '#0c1838', s2: '#2a3d6e', orb: '#f3f0dc', glow: 'rgba(230,235,255,.45)' },
  };
  // 땅(계절) — 시각은 위에 색 막을 덮어 어둡게/붉게
  var LAND = {
    spring: { far: '#a9bfd3', far2: '#8fa9c0', sea: '#5aa6d2', land: '#a9d48e', land2: '#8cc27a', road: '#f1e8d6', tree: '#f4b7c8', tree2: '#ee9fb6', trunk: '#8a6a55' },
    summer: { far: '#7fb2c9', far2: '#5f98b4', sea: '#1f95d4', land: '#f1dfb0', land2: '#5fae63', road: '#f6edd8', tree: '#4f9e52', tree2: '#3f8a45', trunk: '#7a5a40' },
    autumn: { far: '#c99477', far2: '#ad6e52', sea: '#4f8fb8', land: '#d8b06a', land2: '#c79650', road: '#efe4cf', tree: '#e2753a', tree2: '#c9512f', trunk: '#6e4a35' },
    winter: { far: '#a7b6c8', far2: '#8798ad', sea: '#5f88aa', land: '#eef3f8', land2: '#dbe5ee', road: '#b9c4cf', tree: '#3d6b5a', tree2: '#2f5747', trunk: '#5b4636' },
  };
  // 시각에 따라 땅을 물들인다 — 땅 그림 자체의 밝기·색을 바꾼다(위에 막을 덮으면 하늘 중간에 경계선이 생겼다).
  var LANDF = { day: '', dawn: 'saturate(.9) sepia(.18) brightness(.97)', dusk: 'sepia(.3) saturate(1.15) brightness(.82) hue-rotate(-12deg)', night: 'brightness(.42) saturate(.65) hue-rotate(8deg)' };
  function skyBits(c, mode, w, h) {
    var o = '';
    if (mode === 'night') {
      for (var i = 0; i < 18; i++) { var x = (i * 53 + 17) % w, y = (i * 29 + 11) % (h * 0.42); o += '<circle class="st" style="--d:' + (i % 5) * 0.6 + 's" cx="' + x + '" cy="' + y + '" r="' + (i % 3 ? 0.9 : 1.4) + '" fill="#fff"/>'; }
      o += '<circle cx="' + (w * 0.62) + '" cy="' + (h * 0.2) + '" r="30" fill="rgba(220,230,255,.12)"/>' + crescent(w * 0.62, h * 0.2, 12, c.orb, 'mc_p');
    } else {
      var sy = mode === 'day' ? h * 0.2 : h * 0.44;
      o += '<circle cx="' + (w * 0.62) + '" cy="' + sy + '" r="32" fill="' + c.glow + '" opacity=".55"/><circle cx="' + (w * 0.62) + '" cy="' + sy + '" r="14" fill="' + c.orb + '"/>';
      var f = mode === 'day' ? 'rgba(255,255,255,.92)' : 'rgba(255,236,220,.7)';
      o += '<g class="cl"><path fill="' + f + '" d="M30 36a10 10 0 0 1 19-4 8 8 0 0 1 13 6H24a6 6 0 0 1 6-2z"/><path fill="' + f + '" d="M120 22a8 8 0 0 1 15-3 6 6 0 0 1 10 5h-29a5 5 0 0 1 4-2z" opacity=".8"/></g>';
    }
    return o;
  }
  function tree(x, y, s, L, snow) {   // 둥근 나무(봄 벚꽃·여름·가을 단풍)
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><path d="M0 0 V-14" stroke="' + L.trunk + '" stroke-width="3" stroke-linecap="round"/><circle cx="0" cy="-20" r="10" fill="' + L.tree + '"/><circle cx="-7" cy="-14" r="7" fill="' + L.tree2 + '"/><circle cx="7" cy="-15" r="7.5" fill="' + L.tree2 + '"/></g>';
  }
  function pine(x, y, s, L) {   // 겨울 소나무 + 눈
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><path d="M0 0 V-6" stroke="' + L.trunk + '" stroke-width="3"/><path d="M0 -34 L11 -14 H-11Z M0 -26 L13 -6 H-13Z" fill="' + L.tree + '"/><path d="M0 -34 L5 -25 H-5Z M-7 -16 L-3 -20 L1 -16Z M3 -9 L7 -13 L11 -8Z" fill="#fff"/></g>';
  }
  function fall(season) {   // 떨어지는 것: 봄 꽃잎 · 가을 잎 · 겨울 눈. 여름은 없음
    if (season === 'summer') return '';
    var o = '<g class="fall">';
    for (var i = 0; i < 14; i++) {
      var x = (i * 37 + 13) % 320, d = (i * 0.83) % 7, dur = 6 + (i % 4) * 1.5, sh;
      if (season === 'winter') sh = '<circle r="' + (i % 3 ? 1.6 : 2.3) + '" fill="#fff" opacity=".9"/>';
      else if (season === 'spring') sh = '<ellipse rx="2.6" ry="1.6" fill="#f7c3d1"/>';
      else sh = '<path d="M0 -3 L2.5 0 L0 3 L-2.5 0Z" fill="' + (i % 2 ? '#e2753a' : '#d9a03a') + '"/>';
      o += '<g style="--x:' + x + 'px;--d:-' + d + 's;--t:' + dur + 's" class="fl">' + sh + '</g>';
    }
    return o + '</g>';
  }
  function scenePostcard(mode, season, vac) {
    var c = SKY[mode], L = LAND[season], w = 320, h = 190, winter = season === 'winter', summer = season === 'summer';
    var o = '<svg class="scn" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="sk_c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + c.s1 + '"/><stop offset="1" stop-color="' + c.s2 + '"/></linearGradient>'
      + '<pattern id="chk" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="#fff6ee"/><rect width="2" height="2" fill="#d8473a"/><rect x="2" y="2" width="2" height="2" fill="#d8473a"/></pattern></defs>'
      + '<rect width="' + w + '" height="' + h + '" fill="url(#sk_c)"/>' + skyBits(c, mode, w, h)
      + '<g' + (LANDF[mode] ? ' style="filter:' + LANDF[mode] + '"' : '') + '>'
      + '<path fill="' + L.far + '" d="M0 104 L46 68 L82 90 L128 54 L176 94 L214 74 L260 98 L320 78 V130 H0Z"/>'
      + (winter || season === 'spring' ? '<path fill="#fff" opacity="' + (winter ? '.95' : '.6') + '" d="M46 68 L38 75 L46 73 L54 76Z M128 54 L117 64 L126 61 L131 65 L139 63Z M214 74 L206 81 L215 79 L221 82Z M320 78 L306 86 L314 85 L320 87Z"/>' : '')
      + '<path fill="' + L.far2 + '" d="M0 116 L60 96 L110 112 L170 92 L230 112 L290 98 L320 106 V130 H0Z" opacity=".9"/>'
      + '<path fill="' + L.sea + '" d="M0 118 H320 V152 H0Z"/>'
      + '<path stroke="#fff" stroke-width="1.2" opacity=".55" stroke-linecap="round" d="M30 126h22M120 132h30M220 128h18"/>'
      + (summer ? '<path fill="' + L.land + '" d="M0 150 Q100 138 200 146 T320 142 V160 H0Z"/>' : '')
      + '<path fill="' + (summer ? L.land2 : L.land) + '" d="M0 ' + (summer ? 162 : 146) + ' Q90 ' + (summer ? 150 : 128) + ' 180 ' + (summer ? 158 : 142) + ' T320 ' + (summer ? 152 : 136) + ' V190 H0Z"/>'
      + '<path fill="none" stroke="' + L.road + '" stroke-width="9" stroke-linecap="round" d="M-10 186 Q70 176 130 160 T250 146 T330 140"/>';
    if (winter) o += pine(40, 170, .9, L) + pine(58, 176, .7, L) + pine(282, 150, .8, L) + pine(300, 156, .65, L);
    else if (summer) o += tree(96, 188, .8, L) + tree(284, 150, .9, L) + tree(304, 156, .7, L);
    else o += tree(42, 172, 1, L) + tree(64, 178, .8, L) + tree(284, 150, .9, L) + tree(304, 156, .7, L);
    // 여름: 파라솔은 길가가 아니라 바닷가 모래사장에 — 수건 한 장과 함께
    if (summer) o += '<g transform="translate(34 151)"><path d="M-12 1 L10 1 L14 5 L-8 5Z" fill="#ffd25a"/><path d="M-9 2.2 H11 M-7 3.8 H13" stroke="#ff8a4a" stroke-width=".8"/><path d="M0 2 V-17" stroke="#6a5a4a" stroke-width="1.6"/><path d="M-14 -15 Q0 -29 14 -15Z" fill="#ff6b5a"/><path d="M-5 -15 Q0 -28 5 -15" fill="#fff" opacity=".85"/></g>';
    // 겨울: 눈사람 — 길 아래 앞마당
    if (winter) o += '<g transform="translate(204 188)"><ellipse cx="0" cy="0" rx="11" ry="2.2" fill="#000" opacity=".08"/><circle cx="0" cy="-8" r="8.5" fill="#fff" stroke="#d5e0ea" stroke-width=".8"/><circle cx="0" cy="-20.5" r="6" fill="#fff" stroke="#d5e0ea" stroke-width=".8"/>'
      + '<path d="M-6 -15.5 Q0 -13 6 -15.5 L6 -13.6 Q0 -11 -6 -13.6Z M3 -14.5 l2 6 h-2.6Z" fill="#e2574c"/><rect x="-5" y="-31" width="10" height="5" rx="1" fill="#2d3644"/><rect x="-7" y="-26.6" width="14" height="1.8" rx=".9" fill="#2d3644"/>'
      + '<circle cx="-2.2" cy="-22" r=".9" fill="#2d3644"/><circle cx="2.2" cy="-22" r=".9" fill="#2d3644"/><path d="M0 -20.2 l5 1 l-5 1Z" fill="#f08a2c"/><circle cx="0" cy="-9" r=".9" fill="#2d3644"/><circle cx="0" cy="-5.5" r=".9" fill="#2d3644"/>'
      + '<path d="M-8 -11 l-7 -5 M-13.5 -15 l-2 -3 M8 -11 l7 -5 M13.5 -15 l2 -3" stroke="#6e4a35" stroke-width="1.1" stroke-linecap="round"/></g>';
    if (vac) { var pc = mode === 'night' ? '#e8ecf6' : '#ffffff', tr = mode === 'night' ? 'rgba(232,236,246,.5)' : 'rgba(255,255,255,.85)';
      o += '<path d="M28 62 Q70 54 104 40" fill="none" stroke="' + tr + '" stroke-width="1.6" stroke-dasharray="4 4" stroke-linecap="round"/>'
        + '<g transform="translate(116 35) rotate(-22)"><path d="M-12 0 Q-12 -2.6 -8 -2.6 H9 Q14 -2.4 15 0 Q14 2.4 9 2.6 H-8 Q-12 2.6 -12 0Z" fill="' + pc + '"/>'
        + '<path d="M-1 -2 L-6 -11 H-2.5 L5 -2Z M-1 2 L-6 11 H-2.5 L5 2Z M-12 -1 L-15 -6 H-12.5 L-9 -1Z" fill="' + pc + '"/>'
        + '<path d="M-5 -.6 H8" stroke="' + (mode === 'night' ? '#8b96b8' : '#9fc3df') + '" stroke-width="1.1" stroke-dasharray="1.6 1.4"/>'
        + (mode === 'night' ? '<circle class="st" cx="15" cy="0" r="1.1" fill="#ff6b5a"/>' : '') + '</g>'; }
    o += '<g class="car"><animateMotion dur="18s" begin="-7s" repeatCount="indefinite" rotate="auto" path="M-20 188 Q70 176 130 160 T250 146 T340 140"/><rect x="-13" y="-8" width="26" height="9" rx="3" fill="#e2574c"/><path d="M-8 -8 L-4 -14 H5 L9 -8Z" fill="#e2574c"/>'
      + (winter ? '<path d="M-4.6 -14 Q0.5 -16.8 5.6 -14 Q5.2 -13.4 4.6 -13.6 H-4Z" fill="#fff"/>' : '')
      + (vac ? '<rect x="-5" y="-20" width="10" height="6" rx="1.2" fill="#f2b33d"/><path d="M-2 -20 V-22 H2 V-20" stroke="#8a5a2a" stroke-width=".9" fill="none"/><path d="M-5 -17 H5" stroke="#c98a22" stroke-width=".8"/>' : '') + '<path d="M-5 -9 L-2.5 -12.5 H1 V-9Z M2.5 -9 V-12.5 H4.5 L7 -9Z" fill="#cfe8f7"/><circle cx="-7" cy="2" r="3" fill="#25303d"/><circle cx="7" cy="2" r="3" fill="#25303d"/></g>';
    o += '</g>';
    if (mode === 'night') o += '<path stroke="' + c.orb + '" stroke-width="1.5" opacity=".45" d="M190 124h26M196 130h16M200 136h10"/>';
    o += fall(season) + '</svg>';
    return o;
  }
  // 병가: 집 안 큰 창가. 창밖은 그 계절 풍경, 빛은 지금 시간대 —
  //  오전=따뜻한 아침 햇살 · 오후=맑고 환한 햇살 · 노을=붉고 쌀쌀한 빛 · 저녁=차갑고 어둑하지만 안은 스탠드로 포근하게.
  var MOOD = {
    morning:   { s1: '#9fd3f2', s2: '#ffe6c2', orb: '#fff1c6', ox: 70,  oy: 66, or: 9, beam: 'rgba(255,200,130,', bA: .42, wall: '#f4e2cc', sill: '#fbf4ea', tint: 'rgba(255,190,120,.06)', dim: 0 },
    afternoon: { s1: '#3ea8ee', s2: '#e4f5ff', orb: '#ffffff', ox: 236, oy: 34, or: 10, beam: 'rgba(255,250,215,', bA: .5, wall: '#f3eee5', sill: '#ffffff', tint: '', dim: 0 },
    sunset:    { s1: '#4e4478', s2: '#f2845a', orb: '#ffb27a', ox: 214, oy: 80, or: 12, beam: 'rgba(255,120,80,', bA: .36, wall: '#e8cbbb', sill: '#f7e6dc', tint: 'rgba(200,80,60,.08)', dim: .12 },
    evening:   { s1: '#0d1736', s2: '#34497a', orb: '#eef0dc', ox: 232, oy: 40, or: 8, beam: 'rgba(200,216,255,', bA: .26, wall: '#3a4360', sill: '#4a5372', tint: '', dim: .42 },
  };
  function moodNow() {
    var m = skyMode(); if (m === 'night') return 'evening'; if (m === 'dusk') return 'sunset';
    var hr = new Date(Date.now() + 9 * 3600e3).getUTCHours(); return hr < 12 ? 'morning' : 'afternoon';
  }
  function sceneSick(mode, season) {
    var md = window.__MOOD || moodNow(), R = MOOD[md], L = LAND[season], ev = md === 'evening', w = 320, h = 190;
    var frame = ev ? '#58618a' : '#fffdf8', cur = ev ? '#5a6596' : { spring: '#f3c6cf', summer: '#bfe3e6', autumn: '#e7b48e', winter: '#c9d3e6' }[season];
    var X0 = 30, Y0 = 14, X1 = 290, Y1 = 146;   // 창 안쪽
    var o = '<svg class="scn" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>'
      + '<linearGradient id="sk_s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + R.s1 + '"/><stop offset="1" stop-color="' + R.s2 + '"/></linearGradient>'
      + '<linearGradient id="beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + R.beam + R.bA + ')"/><stop offset="1" stop-color="' + R.beam + '0)"/></linearGradient>'
      + '<radialGradient id="lampg" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="rgba(255,196,120,.55)"/><stop offset="1" stop-color="rgba(255,196,120,0)"/></radialGradient>'
      + '<linearGradient id="glare" x1="0" y1="0" x2="1" y2="1"><stop offset=".3" stop-color="rgba(255,255,255,0)"/><stop offset=".45" stop-color="rgba(255,255,255,' + (ev ? .06 : .16) + ')"/><stop offset=".55" stop-color="rgba(255,255,255,0)"/></linearGradient>'
      + '<filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.4"/></filter>'
      + '<clipPath id="swin"><rect x="' + X0 + '" y="' + Y0 + '" width="' + (X1 - X0) + '" height="' + (Y1 - Y0) + '" rx="4"/></clipPath></defs>'
      + '<rect width="' + w + '" height="' + h + '" fill="' + R.wall + '"/>'
      // ── 창밖 풍경(이 장면의 주인공) ──
      + '<g clip-path="url(#swin)"><rect x="0" y="0" width="' + w + '" height="' + h + '" fill="url(#sk_s)"/>';
    if (ev) { for (var k = 0; k < 22; k++) o += '<circle class="st" style="--d:' + (k % 5) * 0.6 + 's" cx="' + (X0 + (k * 47 + 13) % (X1 - X0)) + '" cy="' + (Y0 + (k * 23 + 7) % 60) + '" r="' + (k % 3 ? .8 : 1.3) + '" fill="#fff"/>';
      o += '<circle cx="' + R.ox + '" cy="' + R.oy + '" r="' + (R.or * 3.2) + '" fill="rgba(220,230,255,.14)"/>' + crescent(R.ox, R.oy, R.or, R.orb, 'mc_s'); }
    else o += '<circle cx="' + R.ox + '" cy="' + R.oy + '" r="' + (R.or * 3) + '" fill="' + R.orb + '" opacity=".28"/><circle cx="' + R.ox + '" cy="' + R.oy + '" r="' + R.or + '" fill="' + R.orb + '"/>'
      + '<g class="cl" fill="rgba(255,255,255,' + (md === 'sunset' ? .45 : .85) + ')"><path d="M70 36a9 9 0 0 1 17-4 7 7 0 0 1 12 5H64a5 5 0 0 1 6-1z"/><path d="M160 26a7 7 0 0 1 13-3 5 5 0 0 1 9 4h-26a4 4 0 0 1 4-1z"/></g>';
    o += '<path fill="' + L.far + '" d="M0 104 L50 66 L90 88 L140 52 L190 92 L232 70 L280 96 L320 76 V150 H0Z"/>'
      + (season === 'winter' || season === 'spring' ? '<path fill="#fff" opacity="' + (season === 'winter' ? .95 : .6) + '" d="M50 66 L42 73 L50 71 L58 74Z M140 52 L128 63 L138 60 L144 64 L152 62Z M232 70 L224 77 L233 75 L239 78Z"/>' : '')
      + '<path fill="' + L.far2 + '" d="M0 118 L70 98 L130 114 L200 94 L262 114 L320 102 V150 H0Z" opacity=".9"/>'
      + '<path fill="' + L.land + '" d="M0 128 Q110 112 210 124 T320 118 V150 H0Z"/>'
      + '<path fill="' + L.land2 + '" d="M0 140 Q140 128 320 136 V150 H0Z"/>';
    // 먼 마을 — 벽 · 박공지붕(처마) · 굴뚝 · 문 · 십자 창. 저녁엔 창마다 불이 켜지고, 겨울엔 지붕에 눈과 굴뚝 연기.
    var HS = [[92, 126, 1, '#f4ede2', '#c4614a'], [114, 128, .82, '#e9e1d3', '#5f7f9a'], [206, 124, .95, '#efe6d8', '#8a5a44'], [228, 127, .78, '#f6efe4', '#c4614a']];
    HS.forEach(function (hh, k) {
      var x = hh[0], y = hh[1], sc = hh[2], wl = ev ? '#3a4466' : hh[3], wl2 = ev ? '#2e3756' : 'rgba(0,0,0,.08)', rf = season === 'winter' ? '#f4f7fb' : ev ? '#232a46' : hh[4];
      var lit = ev ? '#ffd27a' : '#a9c4d8';
      o += '<g transform="translate(' + x + ' ' + y + ') scale(' + sc + ')">'
        + '<rect x="4" y="-17" width="3" height="6" fill="' + (ev ? '#2a3150' : '#8a6a5a') + '"/>'
        + (season === 'winter' || ev ? '<path class="smk" style="--d:' + k * .8 + 's" d="M5.5 -18 q-2 -3 0 -6 q2 -3 0 -6" stroke="rgba(255,255,255,' + (ev ? .25 : .55) + ')" stroke-width="1.4" fill="none" stroke-linecap="round"/>' : '')
        + '<rect x="-8" y="-9" width="16" height="10" fill="' + wl + '"/><rect x="4" y="-9" width="4" height="10" fill="' + wl2 + '"/>'
        + '<path d="M-10 -8.5 L0 -16 L10 -8.5 Z" fill="' + rf + '"/><path d="M-10 -8.5 H10" stroke="rgba(0,0,0,.18)" stroke-width=".8"/>'
        + '<rect x="-6" y="-6.5" width="4" height="3.6" fill="' + lit + '"' + (ev ? ' class="lit" style="--d:' + k * .6 + 's"' : '') + '/><path d="M-4 -6.5 V-2.9 M-6 -4.7 H-2" stroke="' + wl + '" stroke-width=".6"/>'
        + '<rect x="0.5" y="-5" width="3.2" height="6" rx=".6" fill="' + (ev ? '#1e2540' : '#7a5240') + '"/><circle cx="3" cy="-2" r=".35" fill="#e8c27a"/>'
        + '<rect x="-9" y="1" width="18" height="1.2" fill="rgba(0,0,0,.12)"/></g>';
    });
    if (season === 'winter') o += pine(60, 142, .7, L) + pine(268, 140, .75, L) + pine(284, 144, .55, L);
    else o += tree(58, 142, .75, L) + tree(270, 140, .8, L) + tree(288, 144, .6, L);
    if (R.dim) o += '<rect width="' + w + '" height="' + h + '" fill="rgba(10,16,44,' + R.dim + ')"/>';
    if (ev) o += crescent(R.ox, R.oy, R.or, R.orb, 'mc_s2');   // 달은 어둠 막 위에 — 밤이 달까지 흐리게 덮지 않게
    o += '<g transform="translate(0 6)">' + fall(season) + '</g>'
      + '<rect x="' + X0 + '" y="' + Y0 + '" width="' + (X1 - X0) + '" height="' + (Y1 - Y0) + '" fill="url(#glare)"/></g>'
      // ── 창틀 · 창살 ──
      + '<rect x="' + (X0 - 4) + '" y="' + (Y0 - 4) + '" width="' + (X1 - X0 + 8) + '" height="' + (Y1 - Y0 + 8) + '" rx="6" fill="none" stroke="' + frame + '" stroke-width="8"/>'
      + '<path d="M' + ((X0 + X1) / 2) + ' ' + Y0 + ' V' + Y1 + ' M' + X0 + ' ' + ((Y0 + Y1) / 2 - 8) + ' H' + X1 + '" stroke="' + frame + '" stroke-width="4"/>'
      // 커튼(양옆으로 묶음)
      + '<path class="cur l" fill="' + cur + '" d="M0 0 H50 Q40 46 46 92 Q36 102 40 112 Q30 140 24 190 H0Z"/>'
      + '<path class="cur r" fill="' + cur + '" d="M320 0 H270 Q280 46 274 92 Q284 102 280 112 Q290 140 296 190 H320Z"/>'
      + '<path d="M14 0 Q8 60 14 112 M306 0 Q312 60 306 112" stroke="rgba(0,0,0,.08)" stroke-width="3" fill="none"/>'
      + '<path d="M36 100 q8 3 9 10 M284 100 q-8 3 -9 10" stroke="' + (ev ? '#8b93bd' : '#ffffff') + '" stroke-width="2" fill="none" opacity=".8"/>'
      + '<rect x="0" y="0" width="' + w + '" height="5" fill="' + (ev ? '#2c3450' : '#b98d63') + '"/>'
      // ── 창턱: 빛이 떨어지는 자리 · 머그잔 · 화분 · 개어 둔 담요 ──
      + '<rect x="14" y="152" width="292" height="12" rx="3" fill="' + R.sill + '"/><rect x="14" y="162" width="292" height="3" fill="rgba(0,0,0,.08)"/>'
      + '<rect y="165" width="' + w + '" height="25" fill="' + R.wall + '"/>'
      + (R.bA ? '<path class="bm" d="M' + X0 + ' ' + Y1 + ' L' + X1 + ' ' + Y1 + ' L' + (X1 + (md === 'morning' ? 30 : md === 'sunset' || ev ? -30 : 10)) + ' 190 L' + (X0 + (md === 'morning' ? 30 : md === 'sunset' || ev ? -30 : 10)) + ' 190Z" fill="url(#beam)" filter="url(#soft)"/>' : '')
      + '<g transform="translate(60 152)"><path d="M-12 0 H22 Q24 -6 18 -8 H-8 Q-14 -6 -12 0Z" fill="' + { spring: '#e9a7b2', summer: '#8fc9d6', autumn: '#d98f6a', winter: '#9aa6c8' }[season] + '"/><path d="M-10 -4 H20" stroke="rgba(255,255,255,.5)" stroke-width="1"/></g>'
      + '<g transform="translate(110 152)"><path d="M-6 0 L-5 -9 H5 L6 0Z" fill="#c77a52"/><path d="M0 -9 q-9 -10 -3 -19 M0 -9 q8 -10 3 -17 M0 -9 q0 -12 0 -21" stroke="#5f8f5a" stroke-width="2.4" fill="none" stroke-linecap="round"/></g>'
      + '<g transform="translate(244 140)"><rect x="0" y="0" width="12" height="12" rx="3" fill="' + (ev ? '#aab3cc' : '#ffffff') + '"/><path d="M12 3 q5 0 5 4 t-5 4" stroke="' + (ev ? '#aab3cc' : '#ffffff') + '" stroke-width="2" fill="none"/><path class="stm" d="M3 -3 q-2.4 -5 0 -9 M8 -3 q2.4 -5 0 -10" stroke="' + (ev ? 'rgba(255,255,255,.55)' : 'rgba(120,100,90,.4)') + '" stroke-width="1.3" fill="none" stroke-linecap="round"/></g>';
    if (R.tint) o += '<rect width="' + w + '" height="' + h + '" fill="' + R.tint + '"/>';
    return o + '</svg>';
  }
  var SEAS_KO = { spring: '봄', summer: '여름', autumn: '가을', winter: '겨울' };
  // 엽서 한 줄 — 종류 × 계절마다 셋. 날짜로 골라서 그날 하루는 같은 문장(새로고침해도 안 바뀐다).
  var MSG = {
    off: {
      spring: ['꽃 보러 가기 좋은 날.', '햇살 맞으며 걷기.', '창문 열고 봄바람.'],
      summer: ['바다가 부르는 날.', '시원한 거 하나 사 먹기.', '그늘에서 낮잠 한숨.'],
      autumn: ['단풍 따라 어디로든.', '따뜻한 커피 한 잔.', '낙엽 밟으며 산책.'],
      winter: ['따뜻한 데서 푹 쉬기.', '호빵 하나 사 먹기.', '전기장판 켜고 뒹굴기.'],
    },
    vac: {
      spring: ['봄나들이 다녀오세요.', '꽃길만 걷는 휴가.', '멀리, 천천히, 즐겁게.'],
      summer: ['좋은 바다, 시원한 하루.', '물놀이 실컷 하기.', '여름 휴가 잘 다녀와요.'],
      autumn: ['가을 여행 잘 다녀와요.', '맛있는 거 많이 먹기.', '하늘 높고 마음 넓게.'],
      winter: ['따뜻한 곳으로, 좋은 휴가.', '온천 가기 딱 좋은 날.', '눈 구경 실컷 하기.'],
    },
    sick: {
      spring: ['오늘은 푹 자고, 따뜻하게.', '물 많이 마시기.', '봄은 내일도 있어요.'],
      summer: ['시원하게 푹 자기.', '물 많이 마시고 쉬기.', '아무것도 안 해도 돼요.'],
      autumn: ['따뜻한 차 한 잔 하고 푹.', '오늘은 이불이 최고.', '얼른 나아요.'],
      winter: ['이불 속에서 푹 자기.', '따뜻한 죽 한 그릇.', '푹 자고 나면 괜찮아요.'],
    },
  };
  // 내일 근무가 잡힌 저녁 — 쉬는 날 끝자락의 한 줄(티오프 시각은 '다음 근무' 줄에 따로 적힌다)
  var MSG_TMR = {
    off: ['알람 맞추고 일찍 자기.', '내일 위해 푹 쉬기.', '오늘은 여기까지, 푹.'],
    vac: ['휴가 끝, 내일 봐요.', '잘 쉬었으니 내일 힘내기.', '알람 맞추고 일찍 자기.'],
    sick: ['무리하지 말고 푹 자기.', '몸 괜찮으면 내일 봐요.', '따뜻하게 자고 내일.'],
  };
  function pickOf(list, seed) { var h = 0; for (var i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0; return list[h % list.length]; }
  // 오늘이 쉬는 날인가 — 근무 일지의 '오늘' 칸(저녁에 내일 배치표가 와도 오늘은 여전히 쉬는 날이다)
  function kstISO() { if (window.__SAMPLE_TODAY) return window.__SAMPLE_TODAY; var k = new Date(Date.now() + 9 * 3600e3); return k.getUTCFullYear() + '-' + String(k.getUTCMonth() + 1).padStart(2, '0') + '-' + String(k.getUTCDate()).padStart(2, '0'); }
  window.__offToday = function () {
    var iso = kstISO(); ofLoad(+iso.slice(0, 4));
    var d = OFJ.days && OFJ.days[iso]; return d && d.kind === 'off' ? d : null;
  };
  window.__ofjReset = function () { OFJ.days = null; OFJ.y = 0; };
  // 승인 칸 — 인쇄된 '승인' 칸에 손으로 휘갈긴 서명. 화면에 들어올 때 펜이 한 번 지나가며 그려진다.
  function signBox() {   // 알아볼 수 없게 휘갈긴 사인 — 빠른 올려긋기, 좁고 뾰족한 꺾임, 크게 도는 고리, 길게 뻗는 꼬리, 가로로 긋는 한 획
    return '<div class="ofc-ok"><small>승인</small><svg viewBox="0 0 80 40" aria-label="승인 사인">'
      + '<path class="sg" pathLength="1" d="M5 31 L13 7 C14.5 3.5 17.5 5 16.5 10 C15.5 16 12.5 25 13.5 29 L20 18 L22.5 27 L28 15 L30 25 L35 14 L37 23 C40 19 44 9 49 5 C52 3 50 9 47 15 C45 20 44 27 47 28 C53 30 64 21 77 11"/>'
      + '<path class="sg s2" pathLength="1" d="M10 22 C26 18 48 17 74 19"/></svg></div>';
  }
  window.__VXFO = function (bd) {
    var s = bd.state || {}, off = Number(bd.dayOffset) || 0;
    var m = String((lastToday && lastToday.date) || s.date || '').match(/(\d{4})년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/);
    if (!m) return null;
    // ★저녁에 내일 배치표가 오면 카드는 내일 것이다 — 엽서의 '오늘'은 그 하루 전, 쉬는 날 그대로.
    //  ★단, 카드 자체가 휴무면 엽서는 그 휴무 날 것이다(12/13: 오늘 근무·내일 휴무인데 '휴무 12월 13일'이 찍혔다).
    var cardOff = s.status === 'off';
    var card = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])), today = cardOff ? card : new Date(card.getTime() - off * 864e5);
    var Y = today.getUTCFullYear(), M = today.getUTCMonth() + 1, D = today.getUTCDate(), tISO = isoOf(today), WD = '일월화수목금토';
    ofLoad(Y);
    var J = OFJ.days || {}, tj = J[tISO] || {}, nx = (('Notification' in window) && Notification.permission === 'granted') ? '배치표 오면 알려드려요' : '배치표 오면 여기 떠요', tmrWork = false;
    var isW = ['assigned', 'work', 'your_turn'].includes(s.status);
    if (off === 1 && isW) {   // 내일 근무 감지 — 내일 카드에서 바로
      tmrWork = true;
      nx = '내일 ' + __BU((bd.part || bd.primaryPart || '')) + '' + (s.teeTime ? ' · 티오프 ' + s.teeTime : '');
    } else if (off === 1 && ['spare', 'waiting', 'near'].includes(s.status)) {
      nx = '내일 ' + __BU((bd.part || bd.primaryPart || '')) + ' 스페어' + (s.myPosition ? ' ' + s.myPosition + '번' : '');
    } else {
      var tmr = isoOf(new Date(today.getTime() + 864e5)), nd = J[tmr];
      if (nd && nd.kind === 'work') {
        var ps = (nd.effParts && nd.effParts.length ? nd.effParts : Object.keys(nd.rounds || {})).sort(), r0 = (nd.rounds && nd.rounds[ps[0]]) || {};
        tmrWork = true; nx = '내일 ' + (nd.danbu ? '단부제' : ps.join('·') + '부') + (r0.teeTime ? ' · 티오프 ' + r0.teeTime : '');
      }
    }
    var ot = (off && !cardOff) ? tj.offType : s.offType;
    var kind = ot === 'sick' ? 'sick' : ot === 'vacation' ? 'vac' : 'off';
    var word = { off: '휴무', sick: '병가', vac: '휴가' }[kind], season = seasonOf(M), mode = skyMode();
    var line = tmrWork ? pickOf(MSG_TMR[kind], tISO + kind + 't') : pickOf(MSG[kind][season], tISO + kind);
    return '<div class="ofc k-' + kind + ' s-' + season + '"><div class="ofc-scn">' + (kind === 'sick' ? sceneSick(mode, season) : scenePostcard(mode, season, kind === 'vac'))
      + '<div class="ofc-stamp"><span>' + word + '</span><small>RIVERHILL</small></div>'
      + '</div><div class="ofc-back"><div class="ofc-msg"><div class="ofc-wd"><b>' + word + '</b><span>' + M + '월 ' + D + '일 ' + WD[today.getUTCDay()] + '요일</span></div>' + signBox() + '</div>'
      + '<div class="ofc-to' + (tmrWork ? ' tw' : '') + '"><small>다음 일정</small><span>' + nx + '</span><em>' + line + '</em></div></div></div>';
  };
  // ══ 그 밖의 상태 — 근무 끝·근무 예정·순번 제외·배치 없음·배치표 전, 두 부 뛰는 날 띠 ══
  //  모두 같은 안내판(검은 판 + 램프 + 부 표시 + 아래 안내 띠). 한글은 LED 점글씨로 쓰지 않는다(어색했음) — 숫자만 LED.
  var WKD = ['일', '월', '화', '수', '목', '금', '토'];
  function dayOf(bd) {
    var m = String((bd.state && bd.state.date) || bd.date || (typeof lastToday !== 'undefined' && lastToday && lastToday.date) || '').match(/(\d{4})년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/);
    if (!m) return '';
    return dtH(+m[2], +m[3], WKD[new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay()]);
  }
  function head(bd, lamp) {
    var part = String(bd.part || '3');
    return '<div class="l1">' + lamp + '<span class="l1r"><b class="ptg">' + __BU(part) + '</b>' + dayOf(bd) + '</span></div>';
  }
  function ticker(items) {
    var one = items.map(function (s) { return '<span class="an-m ' + (s[2] || '') + '"><u><b>' + s[0] + '</b></u>' + s[1] + '</span><i class="an-sep"></i>'; }).join('');
    return '<div class="annc"><div class="an-tag"><span class="an-bdg">' + MEGA + '<b>안내</b></span></div><div class="an-vp"><span class="an-rl">' + one + one + '</span></div></div>';
  }
  window.__fTicker = ticker;   // 당번·벌당 판(아래)도 같은 안내 띠를 쓴다
  function rel(bd) { var o = Number(bd.dayOffset) || 0; return o <= 0 ? '오늘' : o === 1 ? '내일' : o === 2 ? '모레' : o + '일 뒤'; }

  // ── 두 부 뛰는 날: 지금 판이 보여 주는 부 말고 다른 부를 판 안에 한 줄로 ──
  window.__rdStrip = function (part) {
    var t = (typeof lastToday !== 'undefined' && lastToday) || null, rs = (t && Array.isArray(t.rounds)) ? t.rounds : [];
    var others = rs.filter(function (r) { return String(r.part) !== String(part); });
    if (!others.length) return '';
    return '<div class="rds"><span class="rds-k">오늘 다른 부</span>' + others.map(function (r) {
      var w = r.kind === 'work' || ['assigned', 'work', 'your_turn'].indexOf(r.status) >= 0;
      var v = w ? (r.teeTime ? '<b class="led">' + r.teeTime + '</b>' + (r.course ? '<i>' + r.course + '</i>' : '<i class="un">코스 미정</i>') : '<em>근무 · 티오프 대기</em>')
        : (r.status === 'off' ? '<em>쉼</em>' : '<em>스페어' + (r.myPosition ? ' ' + r.myPosition + '번' : '') + '</em>');
      return '<span class="rds-r"><b class="ptg">' + __BU(r.part) + '</b>' + v + '</span>';
    }).join('') + '</div>';
  };

  // ── 근무 끝: 티오프 뒤 18홀 4시간 30분이 지나면 ──
  window.__VXFend = function (x, bd, lv) {
    var items = [['근무', __BU(x.part) + ' 근무 끝 · 오늘도 수고하셨어요'], ['기록', '티오프 ' + x.c.tee + (x.s.course ? ' ' + x.s.course : '') + ' · ' + __BU(x.part) + ' ' + x.pos + '번 · 근무 일지에 남았어요', 'w']];
    var nx = window.__nextWork ? window.__nextWork() : '';
    if (nx) items.push(['다음', nx]);
    return '<div class="sb sbE sbF sbX"><div class="scr">'
      + '<div class="l1"><span class="lamp dn"><i></i>라운드 종료</span><span class="l1r"><b class="ptg">' + __BU(x.part) + '</b>' + dtH(x.mo, x.dd, x.wd) + '</span></div>'
      + '<div class="xmsg"><b>수고하셨어요</b><span>오늘 ' + __BU(x.part) + ' 근무를 마쳤어요</span></div>'
      + '<div class="route"><div class="dots">' + Array(27).join('<i class="on"></i>') + '</div><div class="ends"><span>티오프<b>' + x.c.tee + '</b></span><span>끝 무렵<b>' + hhmm(Math.round(lv.end / 60)) + '</b></span></div></div></div>'
      + '<div class="rows"><div><span>출발</span><b class="led w">' + x.c.leave + '</b></div><div><span>도착</span><b class="led w">' + x.c.arrive + '</b></div><div><span>' + x.mid + '</span><b class="led w">' + x.c.standby + '</b></div></div>'
      + (window.__rdStrip ? window.__rdStrip(x.part) : '')
      + ticker(items) + '</div>';
  };

  // ── 근무 예정: 순번상 근무인데 티오프가 아직 안 붙었다 ──
  window.__VXFP = function (bd) {
    var s = bd.state, pos = Number(s.myBoardNo || s.myPosition) || 0, cut = Number(s.cutLine) || 0, part = String(bd.part || '3');
    var items = [['근무', '순번상 근무예요 · 티오프가 정해지면 바로 알려드려요'], ['배치', __BU(part) + ' ' + (pos ? pos + '번' : '') + (cut ? ' · 확정선 ' + cut + '번' + (s.cutoffName ? ' ' + s.cutoffName : '') : ''), 'w']];
    return '<div class="sb sbE sbF sbP"><div class="scr">' + head(bd, '<span class="lamp go"><i></i>근무 예정</span>')
      + '<div class="mid"><div class="pnum"><small>내 순번</small><b class="dot big">' + (pos || '-') + '</b></div><div class="cd"><small>티오프</small><b class="tba">정해지는 중</b></div></div>'
      + '<div class="route"><div class="ends"><span>확정선<b>' + (cut ? cut + '번' : '-') + '</b></span><span>' + (s.cutoffName ? s.cutoffName + '님까지 근무' : '') + '</span></div></div></div>'
      + (window.__rdStrip ? window.__rdStrip(part) : '')
      + fpFoot(s, part, pos) + ticker(items) + '</div>';
  };

  // ── 판이 없는 날: 순번 제외 · 배치 없음 · 배치표 오기 전 ──
  window.__VXFN = function (bd, kind) {
    var s = bd.state || {}, part = String(bd.part || '3'), r = rel(bd);
    var K = {
      removed: { lamp: '<span class="lamp rd"><i></i>순번 제외</span>', big: '근무 없음', sub: '최신 배치표에서 내 순번이 빠졌어요',
        items: [['확인', '배치표에 사유는 적혀 있지 않아요 · 잘못 빠졌다면 경기과에 확인해 주세요', 'r'], ['안내', '다시 들어가면 바로 알려드려요', 'w']] },
      noton: { lamp: '<span class="lamp go"><i></i>배치 없음</span>', big: '이름 없음', sub: r + ' ' + __BU(part) + ' 배치표에 내 이름이 아직 없어요',
        items: [['안내', '배치되면 바로 알려드려요'], ['확인', '맞바꾼 순번이 있으면 순번 고치기로 넣을 수 있어요', 'w']] },
      wait: { lamp: '<span class="lamp ok"><i></i>배치표 기다리는 중</span>', big: '배치표 전', sub: r + ' 배치표가 아직 올라오지 않았어요',
        items: [['안내', '본배치표는 보통 오후 6시 전후에 올라와요'], ['알림', '올라오면 내 순번과 티오프를 바로 알려드려요', 'w']] },
    }[kind];
    if (!K) return '';
    return '<div class="sb sbE sbF sbN k-' + kind + '"><div class="scr">' + head(bd, K.lamp)
      + '<div class="xmsg"><b>' + K.big + '</b><span>' + K.sub + '</span></div></div>'
      + (kind === 'noton' ? fpFoot(s, part, 0) : '')
      + ticker(K.items) + '</div>';
  };
  window.__VXFtick = tick;
  // 안내 띠: 시계 기준으로 흐른다 — 판을 다시 그려도 제자리에서 이어서 흐름(처음으로 튀지 않음)
  var RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches, PXS = 38;
  (function roll() {
    var r = document.querySelector('#boardSlot .an-rl');
    if (r && !RM) { var w = r.scrollWidth / 2; if (w > 0) r.style.transform = 'translateX(' + (-((Date.now() / 1000 * PXS) % w)).toFixed(1) + 'px)'; }
    requestAnimationFrame(roll);
  })();
  if (/dbg=1/.test(location.search)) setInterval(function () { var r = document.querySelector('.an-rl'); document.title = 'T' + (r ? r.style.transform : 'none'); var d = document.getElementById('dbgT') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'dbgT' })); d.textContent = document.title; d.style.cssText = 'position:fixed;left:0;bottom:0;background:#000;color:#0f0;font-size:20px;z-index:999'; }, 500);
  setInterval(tick, 1000);
  var ANN = [];   // 전체 공지(공지·전달) 기능은 지금 단계에서 뺀다(12/11 사용자). 안내 띠는 내 소식·날씨만.
  fetch('/api/weather').then(function (r) { return r.json(); }).then(function (w) { WXH = w || {}; window.__VXFreset = true; try { if (lastToday) renderToday(lastToday); } catch (e) {} });
})();
(function () {
  var ROUND = 270, HOMEOK = 150, TIGHT = 30;
  var PAGE = 0, PAGEAT = Date.now(), PAGE_MS = 5000;   // 0 = 지금, 1 = 다음 근무 — 5초마다 그 자리에서 바로 바뀐다
  setInterval(function () {
    var b = document.querySelector('#boardSlot .sb.mdfix');
    if (!b || b.querySelectorAll('.mdp').length < 2 || !window.__mdSetPage) return;
    if (Date.now() - PAGEAT >= PAGE_MS) window.__mdSetPage(PAGE ? 0 : 1);
  }, 200);
  var VIEW = null, SWITCH = false, FIXH = { sig: '', h: 0 }, SH = null;
  // 큰 시각 ↔ 오늘 근무 종류(54 / 1·3 …) — 출발 안내판처럼 글자가 잠깐 뒤섞였다가 자리 잡는다
  // 10초마다 그 자리에서 바로 바뀐다(뒤섞는 연출 없음)
  var TIME_MS = 10000, TYPE_MS = 10000;
  function shuffleTo(el, txt) { el.textContent = txt; }
  setInterval(function () {
    if (!SH || !document.body.contains(SH.big)) return;
    var el = Date.now() - SH.at;
    if (SH.mode === 'time' && el >= TIME_MS) { SH.mode = 'type'; SH.at = Date.now(); shuffleTo(SH.big, SH.typeTxt); }
    else if (SH.mode === 'type' && el >= TYPE_MS) { SH.mode = 'time'; SH.at = Date.now(); shuffleTo(SH.big, SH.timeTxt); }
  }, 200);
  // 오른쪽 남은 시간 — 시:분:초로 흐른다(출발·도착·백대기까지). 백대기가 시작되면 '오늘 근무 · N홀'
  function hms(sec) { sec = Math.max(0, Math.floor(sec)); var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
    return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0'); }
  var CD = null;
  setInterval(function () {
    if (!CD || !document.body.contains(CD.el)) return;
    var d = new Date(), left = CD.tgt * 60 - (d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds());
    CD.el.textContent = hms(CD.up ? -left : left);
    if (!CD.up && left <= 0 && !CD.fired) { CD.fired = true; var sl = $('boardSlot'); if (sl) sl._h = ''; window.renderBoard(null); }
  }, 200);
  function tm(x) { var m = String(x || '').match(/(\d{1,2}):(\d{2})/); return m ? +m[1] * 60 + +m[2] : null; }
  function hm(m) { m = ((Math.round(m) % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); }
  function dur(m) { m = Math.max(0, Math.round(m)); var h = Math.floor(m / 60), r = m % 60; return h ? (h + '시간' + (r ? ' ' + r + '분' : '')) : r + '분'; }
  function nowM() { var d = new Date(); return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60; }
  function works(t) {
    var a = (t && t.rounds) || [];
    if (!a.some(function (r) { return r.kind === 'work'; })) return [];   // 스페어만인 날 = 원래 스페어 판
    return a.filter(function (r) { return r.kind === 'work' || r.kind === 'spare'; }).sort(function (a, b) { return +a.part - +b.part; });
  }
  // 오늘 근무 종류 — '1·3부' · '54' · '1부 · 2부 스페어'
  function dayKind(M) {
    if (M.R.some(function (x) { return x.spare; })) return M.R.map(function (x) { return __BU(x.part) + '' + (x.spare ? ' 스페어' : ''); }).join(' · ');
    return M.R.length >= 3 ? '54' : M.R.length === 1 ? __BU(M.R[0].part) : M.R.map(function (x) { return x.part; }).join('·') + '부';
  }
  function myName() { try { return (meState && meState.profile && meState.profile.boardName) || ''; } catch (e) { return ''; } }
  //  ★끝나는 시각은 아무도 모른다(전반 뒤 대기에 따라 천차만별) — 화면에 시각으로 띄우지 않는다.
  //   속으로만 '이 부가 끝났나'를 정한다: 다음 부 백대기가 되면 끝(그때는 다음 부에 가 있어야 한다), 마지막 부는 티오프 5시간 뒤.
  //   est(티오프+4시간 30분)는 쉬는 시간이 집에 다녀올 만한지 가늠할 때만 쓴다.
  var LAST_END = 300;
  function model(t) {
    var off = Math.max(0, Number(t && t.dayOffset) || 0);
    var R = works(t).map(function (r) {
      var c = r.commute || {}, T = tm(r.teeTime);
      var sp = r.kind === 'spare', st0 = r.state || {}, cl = Number(r.cutLine || st0.cutLine || 0), rk = sp && cl ? Number(r.myPosition) - cl : null;
      return { src: r, part: String(r.part), tee: T, course: r.course || '', pos: r.myPosition, est: T == null ? null : T + ROUND, end: null, standby: tm(c.standby), spare: sp, rank: rk > 0 ? rk : null };
    });
    R.forEach(function (r, i) {
      if (r.tee == null) return;
      var n = R[i + 1], nsb = n ? (n.standby != null ? n.standby : (n.tee != null ? n.tee - 50 : null)) : null;
      r.end = nsb != null && nsb > r.tee ? Math.min(nsb, r.tee + LAST_END) : r.tee + LAST_END;
    });
    var gaps = [];
    for (var i = 0; i + 1 < R.length; i++) {
      var a = R[i], b = R[i + 1];
      if (a.est == null || b.tee == null) { gaps.push({ kind: 'unk' }); continue; }
      var gh = (b.standby != null ? b.standby : b.tee - 50) - a.est;
      if (gh >= HOMEOK) { gaps.push({ kind: 'home', g: gh }); continue; }
      var g = b.tee - a.est; gaps.push({ kind: g < TIGHT ? 'tight' : 'stay', g: g });
    }
    R.forEach(function (r, i) { r.chained = i > 0 && (gaps[i - 1].kind === 'tight' || gaps[i - 1].kind === 'stay'); });
    // 내일 판(dayOffset 1)이면 '지금'은 그날 0시보다 앞 — 아무것도 시작 전
    var s = nowM() - 1440 * off, cur = R.length - 1;
    for (var k = 0; k < R.length; k++) { if (R[k].tee == null || s < R[k].end) { cur = k; break; } }
    return { R: R, gaps: gaps, cur: cur, s: s, off: off };
  }
  // 판 안 '다음 부' 띠 — 지금 보는 부 다음에 무엇이 오는가
  window.homeRoundModel = model;
  window.homeRoundBoard = bdFor;
  function nextStrip() { return ''; }   // 판 밖 띠는 쓰지 않는다 — 판 화면 안 '다음' 줄(nextRow)로
  // 다음 근무까지 = 다음 부 '백대기 시작'까지(티오프가 아니라)
  function nextRow(M, v) {
    var r = M.R[v], n = M.R[v + 1], g = M.gaps[v];
    if (!n) return '<div class="mdnx last"><div class="l"><small>다음 근무</small><span class="v"><b class="led w nm">오늘 마지막 라운드</b></span></div>'
      + ''
      + '<div class="hint"><span class="an-m w"><u><b>근무</b></u>이 라운드가 끝나면 오늘 근무 끝</span></div></div>';
    var cls = g.kind === 'home' ? 'home' : g.kind === 'tight' ? 'tight' : g.kind === 'stay' ? 'stay' : 'unk';
    var tagT = g.kind === 'home' ? '휴식' : g.kind === 'tight' ? '이동' : g.kind === 'stay' ? '대기' : '확인';
    var hint = g.kind === 'unk' ? __BU(n.part) + ' 시각 나오면 알려드려요'
             : g.kind === 'home' ? '시간 넉넉 · 집에 가도 돼요'
             : g.kind === 'tight' ? '앞 부 끝나면 바로 ' + __BU(n.part) + '로'
             : '골프장에서 대기';
    var sb = n.standby != null ? n.standby : (n.tee != null ? n.tee - 50 : null), sbL = '백대기';
    var tee = n.tee == null ? '<b class="led w nm dim">시각 대기</b>' : '<b class="led nt">' + hm(n.tee) + '</b>' + (n.course ? '<b class="led w crs">' + n.course + '</b>' : '');
    var cd = sb == null ? '<div class="dot cdn">--:--:--</div>' : '<div class="dot cdn" data-nxt="' + (sb + 1440 * (M.off || 0)) + '">' + hms((sb + 1440 * (M.off || 0)) * 60 - nowSec()) + '</div>';
    return '<div class="mdnx ' + cls + '"><div class="l"><small>다음 근무</small><span class="v"><b class="ptg">' + __BU(n.part) + '</b>' + tee + '</span></div>'
      + '<div class="rt"><small>' + (sb != null ? sbL + ' ' + hm(sb) + '까지' : '다음 근무까지') + '</small>' + cd + '</div>'
      + '<div class="hint"><span class="an-m ' + (g.kind === 'tight' ? 'r' : g.kind === 'home' ? 'g' : g.kind === 'unk' ? 'w' : '') + '"><u><b>' + tagT + '</b></u>' + hint + '</span></div></div>';
  }
  // '다음 근무' 장 — 남은 시간을 판 가로 가득. 기준 = 다음 부 백대기 시작
  function nextPage(M, v) {
    var r = M.R[v], n = M.R[v + 1], g = M.gaps[v];
    // ★스페어는 '몇 팀 추가'보다 '지금 스페어 몇 번'이 쓸모 있다(12/19 사용자)
    if (n && n.spare) return '<div class="mdx unk"><div class="mdhd"><b class="ptg">' + __BU(n.part) + '</b><b class="led w nm">스페어 대기</b></div>'
      + '<div class="mdmid"><div class="lb">지금 ' + __BU(n.part) + ' 스페어</div><div class="dot cdn">' + (n.rank ? n.rank + '번' : '--') + '</div></div>'
      + '<div class="mdhn"><span class="an-m w"><u><b>대기</b></u>' + __BU(n.part) + ' 들어가면 바로 알려드려요</span></div></div>';
    if (!n) return '<div class="mdx last"><div class="mdmid"><div class="lb">다음 근무</div><div class="dot cdn">없음</div></div>'
      + '<div class="mdhn"><span class="an-m w"><u><b>근무</b></u>이 라운드로 오늘 근무 끝</span></div></div>';
    var cls = g.kind === 'home' ? 'home' : g.kind === 'tight' ? 'tight' : g.kind === 'stay' ? 'stay' : 'unk';
    var tagT = g.kind === 'home' ? '휴식' : g.kind === 'tight' ? '이동' : g.kind === 'stay' ? '대기' : '확인';
    var hint = g.kind === 'unk' ? __BU(n.part) + ' 시각 나오면 알려드려요'
             : g.kind === 'home' ? '시간 넉넉 · 집에 가도 돼요'
             : g.kind === 'tight' ? '앞 부 끝나면 바로 ' + __BU(n.part) + '로'
             : '골프장에서 대기';
    var sb = n.standby != null ? n.standby : (n.tee != null ? n.tee - 50 : null), sbL = '백대기';
    var tee = n.tee == null ? '<b class="led w nm dim">시각 대기</b>' : '<b class="led nt">' + hm(n.tee) + '</b>' + (n.course ? '<b class="led w crs">' + n.course + '</b>' : '');
    var cd = sb == null ? '<div class="dot cdn">--:--:--</div>' : '<div class="dot cdn" data-nxt="' + (sb + 1440 * (M.off || 0)) + '">' + hms((sb + 1440 * (M.off || 0)) * 60 - nowSec()) + '</div>';
    return '<div class="mdx ' + cls + '"><div class="mdhd"><b class="ptg">' + __BU(n.part) + '</b>' + tee + '</div>'
      + '<div class="mdmid"><div class="lb">' + (sb != null ? sbL + ' <b>' + hm(sb) + '</b>까지' : '다음 근무까지') + '</div>' + cd + '</div>'
      + '<div class="mdhn"><span class="an-m ' + (g.kind === 'tight' ? 'r' : g.kind === 'home' ? 'g' : g.kind === 'unk' ? 'w' : '') + '"><u><b>' + tagT + '</b></u>' + hint + '</span></div></div>';
  }
  function nowSec() { var d = new Date(); return d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds(); }
  setInterval(function () {
    document.querySelectorAll('#boardSlot [data-nxt]').forEach(function (el) { el.textContent = hms(+el.getAttribute('data-nxt') * 60 - nowSec()); });
  }, 1000);
  function bdFor(bd, M, i) {
    var r = M.R[i], c = r.src.commute ? JSON.parse(JSON.stringify(r.src.commute)) : null;
    if (c && r.chained) { var pe = hm(M.R[i - 1].end); c.leave = pe; c.arrive = pe; c.standby = pe; }
    var o = {}; for (var k in bd) o[k] = bd[k];
    o.state = stateFor(bd, r.src); o.commute = c; o.part = r.part; o.endAt = r.end;
    return o;
  }
  function stateFor(bd, src) {
    if (src.state) return src.state;   // (샘플 자료처럼 부마다 state 가 오면 그대로)
    var base = (bd && bd.state) || {};
    if (String(bd && bd.part) === String(src.part) && base.status === src.status) return base;
    var s = {}; for (var k in base) s[k] = base[k];
    var withBu = /부/.test(String(base.part || ''));
    s.part = withBu ? src.part + '부' : String(src.part);
    s.status = src.status; s.teeTime = src.teeTime || ''; s.course = src.course || ''; s.myPosition = src.myPosition;
    if (src.cutLine != null) s.cutLine = src.cutLine;
    if (src.cutoffName != null) s.cutoffName = src.cutoffName;
    if (src.roster3) s.roster3 = src.roster3;
    if (src.teeGrid) s.teeGrid = src.teeGrid;
    if (src.date) s.date = src.date;
    if (src.assign != null) s.assign = src.assign;
    // 본인이 고친 순번은 그 부 것만 — 대표 부 카드에서 베낀 걸 쓰면 안 된다(12/14)
    delete s._selfPos;
    var sp = typeof roundSelfPos === 'function' ? roundSelfPos(src, typeof lastToday !== 'undefined' ? lastToday : null) : null;
    if (sp) s._selfPos = sp;
    return s;
  }
  var prevRB = window.renderBoard, lastBd = null, curM = null, curV = 0;
  window.renderBoard = function (bd) {
    if (window.__VX !== 'F') return prevRB.apply(this, arguments);
    var t = lastToday;
    if (works(t).length < 1) {
      if (window.__rdStripOrig) window.__rdStrip = window.__rdStripOrig;
      var rv = prevRB.apply(this, arguments);
      return rv;
    }
    if (bd) lastBd = bd; bd = lastBd; if (!bd) return;
    if (!window.__rdStripOrig) window.__rdStripOrig = window.__rdStrip;
    var M = model(t), v = VIEW != null && VIEW < M.R.length ? VIEW : M.cur; curM = M; curV = v;
    window.__rdStrip = function () { return nextStrip(M, v); };
    var slot = $('boardSlot');
    var fsig = M.cur + '|' + slot.clientWidth + '|' + M.R.map(function (x) { return x.tee; }).join(',');
    if (FIXH.sig !== fsig) {
      var mx = 0;
      for (var q = 0; q < M.R.length; q++) {
        window.__rdStrip = (function (qq) { return function () { return nextStrip(M, qq); }; })(q);
        slot._h = ''; prevRB.call(this, bdFor(bd, M, q));
        var bq = slot.querySelector('.sb'); if (bq) { bq.classList.toggle('md3', M.R.length >= 3); deco(bq, M, q); if (!M.R[q].spare) mx = Math.max(mx, bq.offsetHeight); }
      }
      // 한 번 정한 높이는 줄이지 않는다(티오프가 나중에 붙어도 판이 들썩이지 않게) — 화면 폭이 바뀔 때만 새로 잰다
      FIXH = { sig: fsig, w: slot.clientWidth, h: FIXH.w === slot.clientWidth ? Math.max(FIXH.h, mx) : mx };
      window.__rdStrip = function () { return nextStrip(M, v); };
    }
    slot._h = '';
    prevRB.call(this, bdFor(bd, M, v));
    var b = slot.querySelector('.sb'); if (!b) return;
    deco(b, M, v);
    if (M.R[v].spare) {
      if (SWITCH) { b.classList.remove('anim'); SWITCH = false; }
      var r2s = $('round2Slot'); if (r2s) r2s.hidden = true;
      b.querySelectorAll('[data-mdv]').forEach(function (x) { x.onclick = function (e) { e.stopPropagation(); go(+x.dataset.mdv); }; });
      return;
    }
    b.classList.add('mdfix'); b.classList.toggle('md3', M.R.length >= 3); b.style.minHeight = FIXH.h + 'px';
    if (SWITCH) { b.classList.remove('anim'); SWITCH = false; }
    var dw = M.off >= 2 ? '모레' : M.off === 1 ? '내일' : '오늘';
    var allSet = M.R.every(function (x) { return x.spare || x.tee != null; });
    var ti = $('heroTitle'); if (ti) ti.textContent = dw + ' 근무 ' + (allSet ? '확정' : '예정');
    var su = $('heroSub'); if (su) su.textContent = M.R.length > 1 ? '부 단추를 누르면 그 부 시간표로 바뀌어요.' : '아래 시간에 맞춰 움직이면 됩니다.';
    var r2 = $('round2Slot'); if (r2) r2.hidden = true;
    b.querySelectorAll('[data-mdv]').forEach(function (x) { x.onclick = function (e) { e.stopPropagation(); go(x.dataset.mdv === 'now' ? null : +x.dataset.mdv); }; });
    // 판 화면 두 장 넘기기 — 아래 이름 누르기 또는 화면을 옆으로 밀기. 다시 그리지 않고 그 자리에서 바로 바꾼다
    function setPage(p, hold) {
      if (p && b.querySelectorAll('.mdp').length < 2) p = 0;
      PAGE = p; PAGEAT = Date.now() + (hold ? 10000 : 0);   // 손으로 넘기면 15초 동안 그 장에 머문다
      b.querySelectorAll('.mdp').forEach(function (x, i) { x.classList.toggle('on', i === p); });
      b.querySelectorAll('.mdtb [data-pg]').forEach(function (x, i) { x.classList.toggle('on', i === p); x.setAttribute('aria-selected', String(i === p)); });
    }
    b.querySelectorAll('.mdtb [data-pg]').forEach(function (x) { x.onclick = function (e) { e.stopPropagation(); setPage(+x.dataset.pg, true); }; });
    window.__mdSetPage = setPage;
    var sc = b.querySelector('.scr'), sx = null;
    if (sc) {
      sc.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; }, { passive: true });
      sc.addEventListener('touchend', function (e) { if (sx == null) return; var dx = e.changedTouches[0].clientX - sx; sx = null;
        if (Math.abs(dx) > 50) setPage(dx < 0 ? 1 : 0, true); });
    }
  };
  // 스페어 판도 같은 틀(화면 칸 186)에 — 1장: 몇 번째 스페어·몇 팀 더, 2장: 예약선 언저리 줄만. 5초마다 번갈아
  function deco(b, M, v) {
    if (!M.R[v].spare) return decorate(b, M, v);
    var tag = b.querySelector('.l1r .ptg');
    if (tag) {
      var sel = document.createElement('span'); sel.className = 'mdsel'; sel.setAttribute('role', 'tablist');
      sel.innerHTML = M.R.map(function (x, i) {
        var done = x.end != null && M.s >= x.end;
        return '<button type="button" role="tab" aria-selected="' + (i === v) + '" data-mdv="' + i + '" class="' + (i === v ? 'on' : done ? 'dn' : '') + (i === M.cur ? ' nw' : '') + '">' + __BU(x.part) + '</button>';
      }).join('');
      tag.replaceWith(sel);
    }
    b.querySelectorAll('.l1r .d').forEach(function (e) { e.style.display = 'none'; });
    // 스페어 부는 이미 만든 공식 스페어 판 그대로(줄 서 있는 안내판) — 판 길이는 그 판 길이
  }
  function spareFix(b, kdl) {
    if (b._sf) return; b._sf = 1;
    var scr = b.querySelector('.scr'); if (!scr) return;
    b.classList.remove('anim'); b.classList.add('mdfix', 'mdsp');
    var h2 = scr.querySelector('.hero2'), fids = scr.querySelector('.fids'), asof = scr.querySelector('.asof'), ft = scr.querySelector('.fp-ft');
    var pt = (b.querySelector('.l1r .ptg') || {}).textContent || '';
    var fr = fids ? [].slice.call(fids.children) : [];
    var cut = fr.filter(function (x) { return x.classList.contains('cutl'); })[0];
    var me = fr.filter(function (x) { return x.classList.contains('me'); })[0];
    var conf = fr.filter(function (x) { return x.classList.contains('fr') && x.classList.contains('dn'); });
    var lastC = conf[conf.length - 1];
    var waits = fr.filter(function (x) { return x.classList.contains('fr') && !x.classList.contains('h') && !x.classList.contains('dn'); });
    var mi = waits.indexOf(me);
    var noOf = function (x) { var n = x && x.querySelector('.no'); return n ? n.textContent : ''; };
    // 1장
    var wrap = document.createElement('div'); wrap.className = 'mdpgs';
    var pA = document.createElement('div'); pA.className = 'mdp' + (PAGE === 0 ? ' on' : '');
    var kl = document.createElement('div'); kl.className = 'mdkd'; kl.innerHTML = '<small>오늘 근무</small><b class="led">' + (kdl || pt + ' 스페어') + '</b>';
    pA.appendChild(kl); if (h2) pA.appendChild(h2);
    // 2장: 확정 마지막 한 줄 + 예약선 + 대기 줄(나까지, 길면 가운데 접기)
    var pB = document.createElement('div'); pB.className = 'mdp' + (PAGE === 1 ? ' on' : '');
    var nf = document.createElement('div'); nf.className = 'fids';
    var pick = [];
    if (lastC) pick.push(lastC);
    if (cut) pick.push(cut);
    if (mi < 0) pick = pick.concat(waits.slice(0, 3));
    else if (mi <= 2) pick = pick.concat(waits.slice(0, mi + 1));
    else { pick.push(waits[0]); var fd = document.createElement('div'); fd.className = 'fr fold'; fd.innerHTML = '<span class="no"></span><span class="nm">· · ' + (mi - 2) + '명 · ·</span><span></span><span></span>'; pick.push(fd); pick.push(waits[mi - 1]); pick.push(me); }
    pick.forEach(function (x) { if (x) { x.classList.remove('sbS-r'); nf.appendChild(x); } });
    pB.appendChild(nf);
    wrap.appendChild(pA); wrap.appendChild(pB);
    if (fids) fids.remove(); if (asof) asof.remove();
    scr.appendChild(wrap);
    // 아래 칸: 예약선 · 내 순번 · 내 앞 대기
    var rows = document.createElement('div'); rows.className = 'rows';
    rows.innerHTML = '<div><span>예약선</span><b class="led w">' + (noOf(lastC) ? noOf(lastC) + '번' : '--') + '</b></div><div><span>내 순번</span><b class="led">' + (noOf(me) ? noOf(me) + '번' : '--') + '</b></div><div><span>내 앞 대기</span><b class="led">' + (mi >= 0 ? mi + '명' : '--') + '</b></div>';
    var an = b.querySelector('.annc');
    if (an) { b.insertBefore(rows, an); if (ft) b.insertBefore(ft, an); } else { b.appendChild(rows); if (ft) b.appendChild(ft); }
    window.__mdSetPage = function (p, hold) { PAGE = p; PAGEAT = Date.now() + (hold ? 10000 : 0); b.querySelectorAll('.mdp').forEach(function (x, i) { x.classList.toggle('on', i === p); }); };
    var sx = null;
    scr.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; }, { passive: true });
    scr.addEventListener('touchend', function (e) { if (sx == null) return; var dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 50) window.__mdSetPage(dx < 0 ? 1 : 0, true); });
  }
  // 판 안을 내 판으로 꾸민다 — 부 넘김 단추·내 전용 머리줄·넘김 막대·바로 넘어가는 부의 칸
  function decorate(b, M, v) {
    var r = M.R[v];
    // 1) 부 딱지 → 판 안 부 넘김 단추
    var tag = b.querySelector('.l1r .ptg');
    if (tag) {
      var sel = document.createElement('span'); sel.className = 'mdsel'; sel.setAttribute('role', 'tablist');
      sel.innerHTML = M.R.map(function (x, i) {
        var done = x.end != null && M.s >= x.end;
        return '<button type="button" role="tab" aria-selected="' + (i === v) + '" data-mdv="' + i + '" class="' + (i === v ? 'on' : done ? 'dn' : '') + (i === M.cur ? ' nw' : '') + '">' + __BU(x.part) + '</button>';
      }).join('');
      tag.replaceWith(sel);
      if (M.R.length >= 3) b.querySelectorAll('.l1r .dl').forEach(function (e) { e.style.display = 'none'; }), b.querySelectorAll('.l1r .ds').forEach(function (e) { e.style.display = 'inline'; });
    }
    // 2) 넘김 막대(몇 번째 부) + 큰 시각 자리에 '오늘 몇 부'를 번갈아
    var scr = b.querySelector('.scr');
    if (scr) {
      var big = b.querySelector('.mid .dot.big'), cdv = b.querySelector('.mid .cd');
      if (big && cdv) {
        var kind = M.R.length >= 3 ? '54' : M.R.map(function (x) { return x.part; }).join('·');
        SH = null;   // 근무 종류는 판 위 명판으로 옮겼다 — 큰 숫자는 시각만
      } else SH = null;
      CD = null;
      var pv = v > 0 ? M.R[v - 1] : null;
      // 54처럼 앞 부에 바로 이어지는 부 — 티오프가 아직 안 나와도 '앞 부 끝나고 바로'
      var chn = r.chained || (M.R.length >= 3 && pv && r.tee == null && pv.end != null);
      var kd = dayKind(M);
      // 티오프가 아직 없는 판(내 순번 큰 글씨)도 같은 꼴로: 큰 숫자 + 오른쪽 칸
      var pn = scr.querySelector('.mid .pnum');
      if (pn) {
        var md1 = pn.parentNode;
        md1.innerHTML = '<div class="dot big">--:--</div><div class="cd"><small>티오프</small><b class="led">미정</b></div>';
        cdv = md1.querySelector('.cd');
        var lp = b.querySelector('.l1 .lamp');
        if (lp && chn) lp.innerHTML = '<i></i>' + __BU(pv.part) + ' 끝나고 바로';
        var ro = scr.querySelector('.route');   // 진행 점 줄도 다른 시간대와 같이(모두 꺼진 점)
        if (ro && !ro.querySelector('.dots')) ro.innerHTML = '<div class="dots">' + new Array(27).join('<i></i>') + '</div>';
      }
      if (cdv) {
        var cc = r.src.commute || {}, L = tm(cc.leave), A = tm(cc.arrive), B = tm(cc.standby);
        if (chn) { L = A = B = null; }   // 붙은 부는 출발·도착·백대기가 없다(앞 부가 언제 끝날지는 모른다)
        var vb = cdv.querySelector('b');
        // 모든 시간대가 같은 꼴: 위에 '오늘 근무', 큰 숫자, 오른쪽에 다음 고비까지 남은 시간
        //  끝나는 시각은 대기 시간·진행에 따라 천차만별 — 세지 않는다. 도는 중엔 티오프 후 지난 시간만.
        var T = r.tee, lab = '', tgt = null, up = false;
        if (B != null && M.s < B) { tgt = M.s < L ? L : M.s < A ? A : B; lab = M.s < L ? '출발까지' : M.s < A ? '도착까지' : '백대기까지'; }
        else if (T != null && M.s < T) { tgt = T; lab = '티오프까지'; }
        else if (T != null) { tgt = T; lab = '티오프 후'; up = true; }
        if (chn) { var bg = cdv.parentNode.querySelector('.dot.big'); if (bg) bg.textContent = T != null ? hm(T) : '--:--'; }
        if (tgt != null && vb) {
          vb.removeAttribute('data-cd'); vb.classList.add('mdhms');
          var sm = cdv.querySelector('small'); if (sm) sm.textContent = lab;
          CD = { el: vb, tgt: tgt + 1440 * M.off, up: up };
          var d0 = new Date(), l0 = CD.tgt * 60 - (d0.getHours() * 3600 + d0.getMinutes() * 60 + d0.getSeconds()); vb.textContent = hms(up ? -l0 : l0);
        }
        var kl = document.createElement('div'); kl.className = 'mdkd'; kl.innerHTML = '<small>오늘 근무</small><b class="led">' + kd + '</b>';
        var md0 = scr.querySelector('.mid'); if (md0) md0.parentNode.insertBefore(kl, md0);
        // 앞 부에 붙은 부: 출발이 없다 — 등불·안내 줄의 '출발' 말을 '앞 부 끝나고 바로'로
        if (chn && (T == null || M.s < T)) {
          var lp2 = b.querySelector('.l1 .lamp'); if (lp2) lp2.innerHTML = '<i></i>' + __BU(pv.part) + ' 끝나고 바로';
          b.querySelectorAll('.annc .an-m').forEach(function (m) { var u = m.querySelector('u b');
            if (u && u.textContent === '출발') m.innerHTML = '<u><b>이동</b></u>' + __BU(pv.part) + ' 끝나고 바로 ' + __BU(r.part) + '' + (r.tee != null ? ' · 티오프 ' + hm(r.tee) : ''); });
        }
      }
      // 꼭 필요한 것만 첫 장에: 큰 숫자 + 남은 시간 + 진행 점. 점 아래 백대기·티오프 줄은 판 아래 칸과 겹쳐 뺀다
      var mid = scr.querySelector('.mid'), route = scr.querySelector('.route');
      var ends = route && route.querySelector('.ends'); if (ends) ends.remove();
      var wrap = document.createElement('div'); wrap.className = 'mdpgs';
      var hasNx = !!M.R[v + 1];   // 마지막 부는 다음 근무가 없다 — 한 장만, 넘기지 않는다
      if (!hasNx) PAGE = 0;
      var pA = document.createElement('div'); pA.className = 'mdp' + (PAGE === 0 ? ' on' : '');
      var kdl = scr.querySelector('.mdkd'); if (kdl) pA.appendChild(kdl);
      if (mid) pA.appendChild(mid);
      var xm = scr.querySelector('.xmsg'); if (xm) pA.appendChild(xm);   // 끝난 부('수고하셨어요')도 같은 두 장 뼈대에
      if (route) pA.appendChild(route);
      var pB = document.createElement('div'); pB.className = 'mdp' + (PAGE === 1 ? ' on' : ''); pB.innerHTML = nextPage(M, v);
      wrap.appendChild(pA); if (hasNx) wrap.appendChild(pB);
      // ★다음 부가 스페어면, 그 장이 떠 있는 동안 맨 아래 왼쪽 '순번 N번'(지금 부 순번) 대신 '2부 스페어 N번'(12/19 사용자 — 헷갈린다)
      var nxS = hasNx && M.R[v + 1].spare ? M.R[v + 1] : null;
      if (nxS) {
        pB.classList.add('sp');
        var lb0 = b.querySelector('.fp-ft > .fp-lb, .fp-ft > .fp-mk');
        if (lb0 && !b.querySelector('.fp-ft > .pl1')) { lb0.classList.add('pl0');
          lb0.insertAdjacentHTML('afterend', '<span class="fp-lb pl1">' + __BU(nxS.part) + ' 스페어 ' + (nxS.rank ? nxS.rank + '번' : '') + '</span>'); }
      }
      // ★큰 시각이 먼저(12/19 사용자 '원래 시간이 바로 뜨는 디자인이 좋았는데') — 내 코스 앞뒤 팀 목록은 그 밑 남는 자리에만
      var nb0 = scr.querySelector(':scope > .cnb'); if (nb0) scr.insertBefore(wrap, nb0); else scr.appendChild(wrap);
      var tb = document.createElement('div'); tb.className = 'mdtb'; tb.setAttribute('role', 'tablist');
      tb.innerHTML = ['지금', M.R[v + 1] ? '다음 근무' : '마무리'].map(function (t, i) {
        return '<button type="button" role="tab" data-pg="' + i + '" aria-selected="' + (i === PAGE) + '" class="' + (i === PAGE ? 'on' : '') + '">' + t + '</button>'; }).join('');
      // scr.appendChild(tb);   // 아래 '지금 · 다음 근무' 선택 줄은 뺀다 — 5초마다 저절로 바뀐다(옆으로 밀기는 그대로)
    }
    // 판 높이를 시간대와 상관없이 고정 — '순번 고치기' 줄은 도는 중·끝난 부에서 빠진다. 빠질 때도 같은 높이의 줄(순번만)을 둔다
    if (!b.querySelector('.fp-ft')) {
      var ff = document.createElement('div'); ff.className = 'fp-ft';
      ff.innerHTML = '<span class="fp-lb">' + (r.pos ? '순번 ' + r.pos + '번' : '') + '</span><button type="button" class="fp-bt" tabindex="-1" aria-hidden="true" style="visibility:hidden">순번 고치기</button>';
      var an = b.querySelector('.annc'); if (an) b.insertBefore(ff, an); else b.appendChild(ff);
    }
    // 3) 앞 부에서 바로 넘어가는 부 — 출발·도착 칸 대신 '앞 부 끝 → 티오프'
    // 티오프 미정 판엔 아래 세 칸이 없다 — 같은 자리에 같은 칸을 둔다
    if (!b.querySelector('.rows')) {
      var rw = document.createElement('div'); rw.className = 'rows';
      rw.innerHTML = '<div><span>출발</span><b class="led w">--:--</b></div><div><span>백대기</span><b class="led w">--:--</b></div><div><span>티오프</span><b class="led">미정</b></div>';
      var ft = b.querySelector('.fp-ft'); if (ft) b.insertBefore(rw, ft); else b.appendChild(rw);
    }
    // 근무가 돌기 시작하면(이 부가 티오프를 지났거나, 앞 부에 붙은 부) 아래 칸 = 그날 부마다 티오프. 끝난 부는 꺼진 듯이
    if (chn || (r.tee != null && M.s >= r.tee)) {
      var rows = b.querySelector('.rows');
      if (rows) {
        rows.classList.remove('ch'); rows.classList.add('tl');
        // 왼쪽 = 지금(또는 막 끝난) 부, 가운데 = 다음 부 백대기, 오른쪽 = 다음 부 티오프
        //  아직 티오프 전인 붙은 부를 보고 있으면 = 앞 부 → 이 부
        var pre = pv && (r.tee == null || M.s < r.tee) || !M.R[v + 1];
        var a = pre ? pv : r, n2 = pre ? r : M.R[v + 1];
        if (!a) {   // 한 부만 하는 날: 출발 · 백대기 · 이 부(도는 중/완료)
          var cc1 = r.src.commute || {}, dn1 = r.end != null && M.s >= r.end;
          rows.innerHTML = '<div><span>출발</span><b class="led w">' + (cc1.leave || '--:--') + '</b></div><div><span>백대기</span><b class="led w">' + (cc1.standby || '--:--') + '</b></div>'
            + '<div class="' + (dn1 ? 'dn' : 'nw') + '"><span>' + __BU(r.part) + ' ' + (dn1 ? '완료' : '도는 중') + '</span><b class="led' + (dn1 ? ' w' : '') + '">' + hm(r.tee) + '</b></div>';
        } else {
        var dn = a.end != null && M.s >= a.end, nw = !dn && a.tee != null && M.s >= a.tee;
        var nsb = n2.standby != null ? hm(n2.standby) : n2.tee != null ? '바로' : '미정';
        if (n2.spare) { rows.innerHTML = '<div class="' + (dn ? 'dn' : nw ? 'nw' : '') + '"><span>' + __BU(a.part) + '' + (dn ? ' 완료' : nw ? ' 도는 중' : '') + '</span><b class="led' + (dn ? ' w' : '') + '">' + (a.tee != null ? hm(a.tee) : '미정') + '</b></div>'
          + '<div><span>' + __BU(n2.part) + ' 스페어</span><b class="led">' + (n2.rank ? n2.rank + '번' : '--') + '</b></div>'
          + '<div><span>' + __BU(n2.part) + ' 순번</span><b class="led w">' + (n2.pos ? n2.pos + '번' : '--') + '</b></div>'; } else
        rows.innerHTML = '<div class="' + (dn ? 'dn' : nw ? 'nw' : '') + '"><span>' + __BU(a.part) + '' + (dn ? ' 완료' : nw ? ' 도는 중' : '') + '</span><b class="led' + (dn ? ' w' : '') + '">' + (a.tee != null ? hm(a.tee) : '미정') + '</b></div>'
          + '<div><span>' + __BU(n2.part) + ' 백대기</span><b class="led">' + nsb + '</b></div>'
          + '<div><span>' + __BU(n2.part) + ' 티오프</span><b class="led">' + (n2.tee != null ? hm(n2.tee) : '미정') + '</b></div>';
        }
      }
      var e1 = pv && b.querySelector('.ends span'); if (e1 && e1.firstChild && e1.firstChild.nodeType === 3) e1.firstChild.nodeValue = __BU(M.R[v - 1].part) + ' 완료';
    }
  }
  function go(i) {
    var nv = i == null ? null : i;
    var target = nv == null ? (curM ? curM.cur : 0) : nv;
    if (target === curV && nv === VIEW) return;
    VIEW = (curM && target === curM.cur) ? null : nv; SWITCH = true;
    window.renderBoard(null);
  }
  // 부가 넘어가는 순간 판도 저절로 넘긴다
  var lastSig = '';
  setInterval(function () {
    var t = lastToday; if (works(t).length < 2) return;
    var M = model(t), sig = M.cur + '|' + M.R.map(function (r) { return (r.end != null && M.s >= r.end ? 'd' : r.tee != null && M.s >= r.tee ? 'n' : 'p'); }).join('');
    if (sig !== lastSig) { var first = !lastSig; lastSig = sig; if (!first) { VIEW = null; PAGE = 0; SWITCH = true; window.renderBoard(null); } }
  }, 1000);
  try { if (lastToday) renderToday(lastToday); } catch (e) {}
})();

// 켜기 — 로그인 정보(meState)가 들어오면 한 번 정해서 다시 그린다.
(function () {
  var tries = 0;
  function decide() {
    var on = window.__boardFWanted();
    var want = on ? 'F' : '0';
    if (window.__VX !== want) {
      window.__VX = want;
      document.body.classList.toggle('vxF', on);
      try { var sl = document.getElementById('boardSlot'); if (sl) { sl._h = ''; sl._vx = ''; } if (lastToday) renderToday(lastToday); } catch (e) {}
    }
  }
  var t = setInterval(function () {
    tries++;
    var ready = false; try { ready = !!meState; } catch (e) {}
    if (ready || tries > 60) { decide(); if (ready) clearInterval(t); }
  }, 500);
})();

// ══ 당번·벌당 날 — 근무 판과 같은 전광판 틀(화면 칸 186·판 높이 고정·밤 색) ══════════════════════
//  app.js 의 renderDutyHero(카트 차고 그림 + 잠금화면형 큰 시계)를 켜져 있을 때만 대신한다.
//  당번 시간은 경기과 고정 시간표(시작·끝)라 끝 시각을 띄워도 된다(라운드 끝처럼 짐작이 아님).
//  ★그날 라운드가 있는 사람(흡연실 당번 등)은 app.js 가 이 함수를 부르지 않는다 — 근무 판 + 당번 띠 그대로.
(function () {
  var orig = window.renderDutyHero;
  if (typeof orig !== 'function') return;
  function tm(x) { var m = String(x || '').match(/(\d{1,2}):(\d{2})/); return m ? +m[1] * 60 + +m[2] : null; }
  function hm(m) { m = ((Math.round(m) % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); }
  function hms(sec) { sec = Math.max(0, Math.floor(sec)); var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
    return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0'); }
  function nowSec() { var d = new Date(); return d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds(); }
  function e(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  setInterval(function () {
    document.querySelectorAll('#boardSlot [data-dtcd]').forEach(function (el) { el.textContent = hms(+el.getAttribute('data-dtcd') * 60 - nowSec()); });
    document.querySelectorAll('#boardSlot [data-dtup]').forEach(function (el) { el.textContent = hms(nowSec() - +el.getAttribute('data-dtup') * 60); });
  }, 1000);
  var lastSig = '';
  window.renderDutyHero = function (d, off) {
    if (window.__VX !== 'F' || !d || !d.kind) return orig.apply(this, arguments);
    var hero = $('todayHero'), slot = $('boardSlot');
    if (!hero || !slot) return orig.apply(this, arguments);
    var o = Math.max(0, Number(off) || 0);
    var S = tm(d.start), E = tm(d.end); if (E == null && S != null && d.hours) E = S + Number(d.hours) * 60;
    var n = new Date(), now = n.getHours() * 60 + n.getMinutes();
    // 벌당은 끝 시각이 없다(막팀이 근무를 마치고 들어올 때) — 시작 뒤로는 '근무 중', 끝을 지어내지 않는다
    var open = E == null;
    var ph = o > 0 || S == null ? 'before' : now < S ? 'before' : open ? 'during' : now < E ? 'during' : 'done';
    var dayW = o <= 0 ? '오늘' : o === 1 ? '내일' : o === 2 ? '모레' : o + '일 뒤';
    // 부는 붙이지 않는다 — 당번이면 '당번', 벌당이면 '벌당'만(12/10 사용자)
    var kind = String(d.kind), label = kind;
    var hrs = d.hours ? d.hours + '시간' : (S != null && E != null ? Math.round((E - S) / 60) + '시간' : '');
    // 히어로 글
    try { if (typeof stopOffTitle === 'function') stopOffTitle(); } catch (x) {}
    hero.classList.remove('hero-off', 'duty-on', 'duty-live');
    var hl = $('heroLabel'); if (hl) hl.textContent = dayW + ' 내 상황';
    $('heroTitle').textContent = ph === 'during' ? label + ' 근무 중' : ph === 'done' ? dayW + ' ' + label + ' 마쳤어요' : dayW + ' ' + label + '이에요';
    $('heroSub').textContent = open ? (ph === 'during' ? '막팀이 근무를 마치고 들어오면 끝나요.' : (d.start ? d.start + '까지 출근해요. 막팀이 들어오면 끝나요.' : '경기과가 시각을 적으면 바로 알려드려요.'))
      : ph === 'during' ? (d.end || hm(E)) + '에 끝나요.'
      : ph === 'done' ? (d.start || '') + '부터 ' + (d.end || '') + '까지 ' + hrs + ', 수고하셨어요.'
      : (d.start ? d.start + '까지 출근해서 카트대기장을 맡아요.' : '경기과가 시각을 적으면 바로 알려드려요.');
    // 판
    var lamp = ph === 'during' ? '<span class="lamp ok"><i></i>' + e(kind) + ' 근무 중</span>'
      : ph === 'done' ? '<span class="lamp dn"><i></i>' + e(kind) + ' 마침</span>'
      : '<span class="lamp go"><i></i>' + e(kind) + ' 출근 예정</span>';
    var tag = '';   // 오른쪽 위 작은 표는 뺀다 — 불빛 글자·위 줄에 이미 '당번'(12/10 사용자)
    var kd = '<div class="mdkd"><small>' + dayW + ' 근무</small><b class="led">' + e(label) + '</b></div>';
    var frac = ph === 'during' ? (open ? 1 : (now - S) / Math.max(1, E - S)) : ph === 'done' ? 1 : 0, on = Math.round(26 * frac);
    var dots = '<div class="route"><div class="dots">' + Array.apply(null, Array(26)).map(function (_, i) { return '<i class="' + (i < on ? 'on' : i === on && ph === 'during' ? 'hp' : '') + '"></i>'; }).join('') + '</div></div>';
    var page;
    if (ph === 'done') page = kd + '<div class="xmsg"><b>수고하셨어요</b><span>' + dayW + ' ' + e(label) + '을 마쳤어요</span></div>' + dots;
    else {
      var tgt = ph === 'during' ? E : S, big = ph === 'during' ? (open ? (d.start || '--:--') : (d.end || hm(E))) : (d.start || '--:--');
      var cd = (ph === 'during' && open) ? '<small>시작 후</small><b class="led mdhms" data-dtup="' + S + '">' + hms(nowSec() - S * 60) + '</b>'
        : tgt == null ? '<small>시작</small><b class="led">미정</b>'
        : '<small>' + (ph === 'during' ? '끝까지' : '시작까지') + '</small><b class="led mdhms" data-dtcd="' + (tgt + 1440 * o) + '">' + hms((tgt + 1440 * o) * 60 - nowSec()) + '</b>';
      page = kd + '<div class="mid"><div class="dot big">' + e(big) + '</div><div class="cd">' + cd + '</div></div>' + dots;
    }
    var rows = open ? '<div class="rows" style="grid-template-columns:repeat(2,minmax(0,1fr))"><div><span>시작</span><b class="led' + (ph !== 'before' ? ' w' : '') + '">' + e(d.start || '--:--') + '</b></div><div><span>끝</span><b class="led">막팀 끝나면</b></div></div>'
      : '<div class="rows"><div><span>시작</span><b class="led' + (ph !== 'before' ? ' w' : '') + '">' + e(d.start || '--:--') + '</b></div>'
      + '<div><span>끝</span><b class="led' + (ph === 'done' ? ' w' : '') + '">' + e(d.end || (E != null ? hm(E) : '--:--')) + '</b></div>'
      + '<div><span>근무</span><b class="led w">' + e(hrs || '--') + '</b></div></div>';
    var ft = '<div class="fp-ft"><span class="fp-lb">카트대기장 · 백대기 보조</span><button type="button" class="fp-bt" tabindex="-1" aria-hidden="true" style="visibility:hidden">순번 고치기</button></div>';
    var items = ph === 'done' ? [[kind, e(label) + ' 끝 · 오늘도 수고하셨어요'], ['기록', '근무 일지에 남았어요', 'w']]
      : open ? [[kind, (ph === 'during' ? '막팀이 들어오면 끝나요' : (d.start ? d.start + '까지 출근' : '시각은 경기과가 적으면 알려드려요') + ' · 막팀이 들어오면 끝나요') + ' · 카트대기장 청소 · 백대기 보조']]
      : ph === 'during' ? [[kind, (d.end || hm(E)) + '에 끝나요 · 카트대기장 청소 · 백대기 보조'], ['시간', (d.start || '') + ' ~ ' + (d.end || '') + ' · ' + hrs, 'w']]
      : [[kind, (d.start ? d.start + '까지 출근' : '시각은 경기과가 적으면 알려드려요') + ' · 카트대기장 청소 · 백대기 보조'], ['시간', (d.start || '--:--') + ' ~ ' + (d.end || '--:--') + (hrs ? ' · ' + hrs : ''), 'w']];
    var html = '<div class="sb sbE sbF mdfix sbDt"><div class="scr"><div class="l1">' + lamp + '<span class="l1r">' + tag + '</span></div>'
      + '<div class="mdpgs"><div class="mdp on">' + page + '</div></div></div>'
      + rows + ft + (window.__fTicker ? window.__fTicker(items) : '') + '</div>';
    // 1초마다 다시 부르지 않게 — 단계·분이 바뀔 때만 다시 그린다(남은 시간은 위 시계가 흐르게)
    var sig = [ph, d.kind, d.part, d.start, d.end, o, on].join('|');
    if (sig !== lastSig || !slot.querySelector('.sbDt')) { slot.innerHTML = html; slot._h = ''; slot._vx = 'FD'; lastSig = sig; }
    var r2 = $('round2Slot'); if (r2) r2.hidden = true;
    return true;
  };
})();

// 응원 한 줄 — 홈에서 걷었다(12/11 사용자). 화면에 안 쓰니 서버에 문구를 받으러 가지도 않는다.
(function () {
  if (typeof window.loadCheer === 'function') window.loadCheer = function () { var el = document.getElementById('heroCheer'); if (el) { el.hidden = true; el.innerHTML = ''; } };
  if (typeof window.pickCheer === 'function') window.pickCheer = function () {};
})();
