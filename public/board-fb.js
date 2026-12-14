// 전체 배치표 — 출근 전광판과 '같은 집안, 다른 역할'(12/11 사용자 승인 방향).
//  머리는 전광판과 같은 밤 남색 판(날짜·부 단추·팀 수·확정선·내 자리), 몸통은 밝고 또렷한 순번표.
//  색의 뜻은 홈 전광판과 같다: 내 줄 = 주황, 확정선 = 주황 점선, 스페어 = 흐림.
//  app.js 의 renderFullBoard 를 감싼다. 꺼져 있으면 원래 판 그대로(화면 변화 0).
//  ★켜는 사람: 12/11부터 전 회원(사용자 승인). 주소에 ?fbx=0 이면 그 폰만 예전 판, ?fbx=1 이면 다시 새 판.
(function () {
  var orig = window.renderFullBoard, origSky = window.applyBoardSky;
  if (typeof orig !== 'function') return;
  function wanted() {
    try {
      var q = location.search || '';
      if (/[?&]fbx=1\b/.test(q)) localStorage.setItem('fbx', '1');
      if (/[?&]fbx=0\b/.test(q)) localStorage.setItem('fbx', '0');
      var ls = localStorage.getItem('fbx');
      if (ls === '0') return false;
      if (ls === '1') return true;
    } catch (e) {}
    return window.__SAMPLE_FBX !== false;   // 12/11 사용자 승인 — 전 회원. 샘플의 '지금 판과 비교'만 끈다.
  }
  function e(s) { return typeof esc === 'function' ? esc(s) : String(s == null ? '' : s); }
  // ★단부제 날은 'N부'가 아니라 '단부제'(12/14 사용자 지적 — 전체 배치표에 아직 2부)
  function fbBu(p) { try { if (typeof lastToday !== 'undefined' && lastToday && lastToday.danbu) return '단부제'; } catch (x) {} return p + '부'; }
  var WK = ['일', '월', '화', '수', '목', '금', '토'];
  function dayHead(label) {
    var m = String(label || '').match(/(\d{4})년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/);
    if (!m) return '';
    var wd = WK[new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay()];
    return +m[2] + '월 ' + +m[3] + '일 <i>' + wd + '</i>';
  }
  function dayWord() {
    var o = Number(lastToday && lastToday.dayOffset) || 0;
    return o <= 0 ? '오늘' : o === 1 ? '내일' : o === 2 ? '모레' : o + '일 뒤';
  }
  // 머리 판의 세 칸 — 편성 · 확정선 · 내 자리. 숫자만 전광판 글씨, 한글은 보통 글씨.
  function cells(r) {
    var teams = r.viewOnly ? (r.teamCount ? r.teamCount + (r.interns || []).length : 0) : (r.cut ? r.cut + (r.interns || []).length : 0);
    var c1 = teams ? '<b class="fbx-led">' + teams + '</b><small>팀</small>' : '<b class="fbx-led w">' + r.roster.length + '</b><small>명</small>';
    var c1k = teams ? '편성' : '명단';
    var c2 = r.cut ? '<b class="fbx-led">' + r.cut + '</b><small>번</small>' : '<b class="fbx-led w">--</b>';
    var c3k = '내 자리', c3;
    var sp = (!r.viewOnly && r.status === 'spare' && typeof spareInfo === 'function') ? spareInfo(r) : null;
    if (sp) { c3k = '스페어'; c3 = '<b class="fbx-led">' + sp.rank + '</b><small>번</small>'; }
    else if (r.myPos && r.tee) c3 = '<b class="fbx-led">' + e(r.tee) + '</b>';
    else if (r.myPos) c3 = '<b class="fbx-led">' + r.myPos + '</b><small>번</small>';
    else {
      var d = lastToday && lastToday.duty;
      var word = r.lost ? '확인 필요' : (d && d.kind) ? d.kind : r.status === 'off' && typeof boardOffLabel === 'function' ? boardOffLabel(r).badge : r.viewOnly ? '명단 밖' : '미배치';
      c3 = '<b class="fbx-word">' + e(word) + '</b>';
    }
    return '<div class="fbx-cells">'
      + '<div><span>' + c1k + '</span><div class="v">' + c1 + '</div></div>'
      + '<div><span>확정선</span><div class="v">' + c2 + '</div></div>'
      + '<div class="me"><span>' + c3k + '</span><div class="v">' + c3 + '</div></div></div>';
  }
  function sub(r) {
    var bits = [];
    if (r.cut) bits.push(r.cutoffName ? e(r.cutoffName) + '님까지 근무' : r.cut + '번까지 근무');
    var sp = (!r.viewOnly && r.status === 'spare' && typeof spareInfo === 'function') ? spareInfo(r) : null;
    if (sp) bits.push(sp.ahead <= 0 ? '바로 다음 차례' : '앞에 ' + sp.ahead + '명');
    else if (r.myPos && r.tee) bits.push(r.myPos + '번 · ' + (r.course ? e(r.course) + ' 코스' : '티오프'));
    var ic = (r.interns || []).length; if (ic) bits.push('인턴 ' + ic);
    return bits.join(' · ');
  }
  function lampOf(r) {
    if (r.viewOnly) return '<span class="fbx-lamp v"><i></i>구경 중</span>';
    if (r.status === 'work') return '<span class="fbx-lamp g"><i></i>근무</span>';
    if (r.status === 'spare') return '<span class="fbx-lamp a"><i></i>스페어</span>';
    return '<span class="fbx-lamp"><i></i>' + e(dayWord()) + '</span>';
  }
  function head(rounds, r) {
    var tabs = rounds.length >= 2
      ? '<div class="fbx-parts">' + rounds.map(function (x, i) { return '<button data-i="' + i + '" class="' + (i === boardActiveIdx ? 'on' : '') + (x.viewOnly ? ' vw' : '') + '">' + fbBu(x.part) + '</button>'; }).join('') + '</div>'
      : '<div class="fbx-parts one"><button class="on">' + fbBu(r.part) + '</button></div>';
    var dl = r.viewOnly && r.dateLabel ? r.dateLabel : (lastToday && lastToday.date) || r.dateLabel || '';
    var wx = (typeof lastWx !== 'undefined' && lastWx && (lastWx.hi != null || lastWx.lo != null))
      ? '<span class="fbx-wx"><b>' + (lastWx.hi != null ? lastWx.hi : '-') + '°</b> / ' + (lastWx.lo != null ? lastWx.lo : '-') + '°</span>' : '';
    var warn = (r.viewOnly && r.dateMismatch) ? '<div class="fbx-warn">' + e(r.dateLabel || '') + ' 판독본이에요 · 오늘 것과 다를 수 있어요</div>' : '';
    var s = sub(r);
    return '<div class="fbx-head"><div class="fbx-l1">' + lampOf(r) + '<span class="fbx-ttl">전체 배치표</span>' + tabs + '</div>'
      + '<div class="fbx-scr"><div class="fbx-date"><span>' + dayHead(dl) + ' · <b>' + fbBu(r.part) + '</b></span>' + wx + '</div>'
      + cells(r) + (s ? '<div class="fbx-sub">' + s + '</div>' : '') + '</div>' + warn + '</div>';
  }
  function entriesOf(r) {
    var cut = r.cut, myPos = r.myPos, teeMap = r.teeMap;
    var list = r.roster.map(function (nm, i) {
      var p = i + 1, g = teeMap[p] || null;
      return { p: p, nm: nm, tee: g && g.time ? g.time : '', crs: g && g.course ? String(g.course).toUpperCase() : '', work: cut ? p <= cut : !!(g && g.time), me: p === myPos,
        uk: (r.unsure || []).indexOf(p) >= 0 };   // 회원이 적은 대바로 누가 섰는지 모르게 된 칸(12/14)
    });
    return typeof withInterns === 'function' ? withInterns(list, r.interns) : list;
  }
  function crsChip(c) { return c ? '<span class="fbx-crs ' + (c === 'IN' ? 'in' : 'out') + '">' + e(c) + '</span>' : '<span class="fbx-crs none"></span>'; }
  function row(x, r) {
    if (x.intern) return '<div class="fbx-row it"><span class="fbx-nb">인턴</span><span class="fbx-nm"></span>' + crsChip(x.crs) + '<span class="fbx-tm">' + e(x.tee) + '</span></div>';
    var cls = (x.me ? 'me' : x.work ? 'wk' : 'sp') + (x.uk && !x.me ? ' uk' : '');
    var right = x.tee ? '<span class="fbx-tm">' + e(x.tee) + '</span>'
      : (!x.work && r.cut ? '<span class="fbx-tm sp">스페어 ' + (x.p - r.cut) + '</span>' : '<span class="fbx-tm dim">--:--</span>');
    return '<div class="fbx-row ' + cls + '"' + (x.me ? ' data-me="1"' : '') + '><span class="fbx-nb">' + x.p + '</span><span class="fbx-nm">' + e(x.nm || '—')
      + (x.me ? '<em>나</em>' : x.uk ? '<i class="fbx-unk">확인 필요</i>' : '') + '</span>' + crsChip(x.crs) + right + '</div>';
  }
  function cutLine(r) {
    return '<div class="fbx-cut"><span>확정선 · ' + (r.cutoffName ? e(r.cutoffName) + '님까지' : '여기까지') + ' 근무</span></div>';
  }
  function listHTML(r) {
    var ents = entriesOf(r);
    if (boardOrder === 'time') {
      var groups = [], seen = {};
      ents.forEach(function (x) { var k = x.tee || '__sp'; if (!seen[k]) { seen[k] = { t: x.tee, items: [] }; groups.push(seen[k]); } seen[k].items.push(x); });
      groups.sort(function (a, b) { var as = !a.t, bs = !b.t; if (as !== bs) return as ? 1 : -1; return a.t < b.t ? -1 : a.t > b.t ? 1 : 0; });
      return groups.map(function (g) {
        var hasMe = g.items.some(function (x) { return x.me; });
        return '<div class="fbx-grp' + (g.t ? '' : ' sp') + (hasMe ? ' me' : '') + '"><div class="fbx-gt">' + (g.t ? e(g.t) : '대기') + '</div><div class="fbx-gr">'
          + g.items.map(function (x) {
            return '<div class="fbx-gi' + (x.me ? ' me' : '') + '"' + (x.me ? ' data-me="1"' : '') + '><span class="fbx-nb">' + (x.intern ? '인턴' : x.p) + '</span><span class="fbx-nm">' + (x.intern ? '' : e(x.nm || '—')) + (x.uk && !x.me ? '<i class="fbx-unk">확인 필요</i>' : '') + '</span>' + (g.t ? crsChip(x.crs) : '') + '</div>';
          }).join('') + '</div></div>';
      }).join('');
    }
    var last = -1;
    ents.forEach(function (x, i) { if (x.intern || (r.cut && x.p > 0 && x.p <= r.cut)) last = i; });
    return ents.map(function (x, i) { return row(x, r) + (r.cut && i === last && i < ents.length - 1 ? cutLine(r) : ''); }).join('');
  }
  function tools(r) {
    var hasMe = !!r.myPos;
    return '<div class="fbx-tools"><div class="fbx-seg"><button data-o="seq" class="' + (boardOrder !== 'time' ? 'on' : '') + '">순번순</button><button data-o="time" class="' + (boardOrder === 'time' ? 'on' : '') + '">시간순</button></div>'
      + (hasMe ? '<button class="fbx-jump" type="button"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.2"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/></svg>내 줄로</button>' : '')
      + '</div>';
  }
  var lastKey = '';
  function jumpMe(smooth) {
    var me = document.querySelector('#boardFull [data-me]'); var sc = document.querySelector('main');
    if (!me || !sc) return;
    var top = me.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop - sc.clientHeight * 0.4;
    sc.scrollTo({ top: Math.max(0, top), behavior: smooth ? 'smooth' : 'auto' });
  }
  function renderF() {
    var host = $('boardFull'); if (!host) return;
    var t = lastToday;
    var rounds = boardRounds();
    if (!rounds.length) { host.classList.remove('fbx'); return orig.apply(this, arguments); }   // 빈 안내는 원래 판 문구 그대로
    if (boardActiveIdx >= rounds.length) boardActiveIdx = 0;
    var r = rounds[boardActiveIdx];
    var html = '<div class="fbx-wrap">' + head(rounds, r) + tools(r) + '<div class="fbx-card' + (boardOrder === 'time' ? ' fbx-tlv' : '') + '">' + listHTML(r) + '</div>'
      + '</div>';   // '…는 구경용이에요 · 판독한 배치표 그대로 보여드려요' 안내는 뺐다(12/14 사용자 지시)
    host.classList.add('fbx');
    if (host._fbx !== html) { host.innerHTML = html; host._fbx = html; host._h = ''; }
    host.querySelectorAll('.fbx-parts button[data-i]').forEach(function (b) { b.onclick = function () { boardActiveIdx = +b.dataset.i || 0; renderFullBoard(); }; });
    host.querySelectorAll('.fbx-seg button').forEach(function (b) { b.onclick = function () { boardOrder = b.dataset.o; renderFullBoard(); }; });
    var jb = host.querySelector('.fbx-jump'); if (jb) jb.onclick = function () { jumpMe(true); };
    // 들어올 때(또는 부를 바꿀 때) 한 번만 내 줄로 — 보는 중에 다시 끌어가지 않는다
    var key = r.part + '|' + (t && t.date) + '|' + boardOrder;
    if (key !== lastKey) { lastKey = key; if (r.myPos) setTimeout(function () { jumpMe(false); }, 30); else { var sc = document.querySelector('main'); if (sc) sc.scrollTop = 0; } }
  }
  window.renderFullBoard = function () {
    var on = wanted();
    document.body.classList.toggle('fbxOn', on);
    if (!on) { var h = $('boardFull'); if (h && h.classList.contains('fbx')) { h.classList.remove('fbx'); h.innerHTML = ''; h._fbx = ''; } return orig.apply(this, arguments); }
    return renderF.apply(this, arguments);
  };
  if (typeof origSky === 'function') window.applyBoardSky = function () {
    var r = origSky.apply(this, arguments);
    if (wanted()) document.body.classList.remove('sky-night');   // 밝은 바탕 — 홈 단추도 밝은 색으로
    return r;
  };
  // 홈에서 들어갈 때 이미 감싼 판을 쓰도록 — 다른 곳에서 이름으로 불러도 window 쪽을 탄다
  window.addEventListener('pageshow', function () { lastKey = ''; });
})();
