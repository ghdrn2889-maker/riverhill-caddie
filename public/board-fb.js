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
  //  판마다 서버가 단 r.danbu 가 있으면 그것(구경용 옆 판 포함), 없으면 지금 보는 그날(lastToday.danbu).
  function fbBu(p, dan) { var on = dan; try { if (on === undefined) on = typeof lastToday !== 'undefined' && lastToday && lastToday.danbu; } catch (x) {} return on ? '단부제' : p + '부'; }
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
      var word = r.lost ? '확인 필요' : (d && d.kind) ? d.kind : r.status === 'off' && typeof boardOffLabel === 'function' ? boardOffLabel(r).badge : r.swappedOut ? '대바 넘김' : r.viewOnly ? '명단 밖' : '미배치';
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
    if (r.prev) return '<span class="fbx-lamp v"><i></i>지난 배치표</span>';
    if (r.viewOnly) return '<span class="fbx-lamp v"><i></i>구경 중</span>';
    if (r.status === 'work') return '<span class="fbx-lamp g"><i></i>근무</span>';
    if (r.status === 'spare') return '<span class="fbx-lamp a"><i></i>스페어</span>';
    return '<span class="fbx-lamp"><i></i>' + e(dayWord()) + '</span>';
  }
  function head(rounds, r) {
    var tabs = rounds.length >= 2
      ? '<div class="fbx-parts">' + rounds.map(function (x, i) { return '<button data-i="' + i + '" class="' + (i === boardActiveIdx ? 'on' : '') + (x.viewOnly ? ' vw' : '') + '">' + fbBu(x.part, x.danbu) + '</button>'; }).join('') + '</div>'
      : '<div class="fbx-parts one"><button class="on">' + fbBu(r.part, r.danbu) + '</button></div>';
    var dl = r.viewOnly && r.dateLabel ? r.dateLabel : (lastToday && lastToday.date) || r.dateLabel || '';
    var wx = (!r.prev && typeof lastWx !== 'undefined' && lastWx && (lastWx.hi != null || lastWx.lo != null))   // 날씨는 오늘 것 — 전날 배치표엔 안 붙인다
      ? '<span class="fbx-wx"><b>' + (lastWx.hi != null ? lastWx.hi : '-') + '°</b> / ' + (lastWx.lo != null ? lastWx.lo : '-') + '°</span>' : '';
    var warn = (r.viewOnly && r.dateMismatch) ? '<div class="fbx-warn">' + e(r.dateLabel || '') + ' 판독본이에요 · 오늘 것과 다를 수 있어요</div>' : '';
    var s = sub(r);
    return '<div class="fbx-head"><div class="fbx-l1">' + lampOf(r) + '<span class="fbx-ttl">전체 배치표</span>' + tabs + '</div>'
      + '<div class="fbx-scr"><div class="fbx-date"><span>' + dayHead(dl) + ' · <b>' + fbBu(r.part, r.danbu) + '</b></span>' + wx + '</div>'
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
    return '<div class="fbx-row ' + cls + (ADM ? ' adm' : '') + '"' + (x.me ? ' data-me="1"' : '') + (ADM ? ' data-p="' + x.p + '" role="button" tabindex="0"' : '') + '><span class="fbx-nb">' + x.p + '</span><span class="fbx-nm">' + e(x.nm || '—')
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
            return '<div class="fbx-gi' + (x.me ? ' me' : '') + (ADM && !x.intern ? ' adm' : '') + '"' + (x.me ? ' data-me="1"' : '') + (ADM && !x.intern ? ' data-p="' + x.p + '" role="button" tabindex="0"' : '') + '><span class="fbx-nb">' + (x.intern ? '인턴' : x.p) + '</span><span class="fbx-nm">' + (x.intern ? '' : e(x.nm || '—')) + (x.uk && !x.me ? '<i class="fbx-unk">확인 필요</i>' : '') + '</span>' + (g.t ? crsChip(x.crs) : '') + '</div>';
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
      + (ADM ? '<span class="fbx-admh">관리자 · 줄을 누르면 그 자리에 선 사람을 고쳐요</span>' : '')
      + prevBtn()
      + (hasMe ? '<button class="fbx-jump" type="button"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.2"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/></svg>내 줄로</button>' : '')
      + '</div>';
  }
  // ── 전날 배치표(12/20) — 서버가 날마다 남겨 둔 그날 마지막 배치표를 보기만 한다(app.js toggleBoardPrev) ──
  function prevOn() { return typeof boardPrevOn !== 'undefined' && !!boardPrevOn; }
  function prevBtn() {
    if (typeof toggleBoardPrev !== 'function') return '';
    return '<button class="fbx-prev" type="button">' + (prevOn() ? '지금 배치표로' : '전날 배치표') + '</button>';
  }
  function prevEmpty(host) {
    var wait = !(boardPrev && boardPrev.parts);
    var msg = wait ? '전날 배치표를 불러오는 중이에요.'
      : e(boardDayShort(boardPrev.iso)) + ' 배치표 기록이 없어요.<br>12월 19일부터 날마다 남겨 두고 있어요.';
    var html = '<div class="fbx-wrap"><div class="fbx-empty"><p>' + msg + '</p>' + prevBtn() + '</div></div>';
    host.classList.add('fbx');
    if (host._fbx !== html) { host.innerHTML = html; host._fbx = html; host._h = ''; }
    var b = host.querySelector('.fbx-prev'); if (b) b.onclick = toggleBoardPrev;
  }
  var lastKey = '';
  function jumpMe(smooth) {
    var me = document.querySelector('#boardFull [data-me]'); var sc = document.querySelector('main');
    if (!me || !sc) return;
    var top = me.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop - sc.clientHeight * 0.4;
    sc.scrollTo({ top: Math.max(0, top), behavior: smooth ? 'smooth' : 'auto' });
  }
  // ── 관리자가 대신 고치기(12/14) — 줄을 눌러 '이 자리에 실제로 선 사람'을 적는다. 회원이면 그 사람 화면도 바뀐다 ──
  var ADM = false;
  function isAdm() { try { return !!(meState && meState.user && meState.user.role === 'admin'); } catch (x) { return false; } }
  function occOf(c) { return typeof occName === 'function' ? occName(c) : String(c || '').replace(/\(.*?\)/g, ''); }
  function swapsOf(part) {
    var a = (typeof lastToday !== 'undefined' && lastToday && lastToday.swaps && lastToday.swaps[part]) || null;
    if (a) return a;
    var b = (typeof otherBoards !== 'undefined' && otherBoards || []).filter(function (x) { return String(x.part) === String(part); })[0];
    return (b && b.swaps) || [];
  }
  function admOpen(r, p) {
    var shown = r.roster[p - 1] || '', uk = (r.unsure || []).indexOf(p) >= 0;
    var placed = swapsOf(r.part).filter(function (x) { return x.admin && Number(x.to) === p; })[0] || null;
    var names = []; r.roster.forEach(function (c) { var n = occOf(c); if (n && names.indexOf(n) < 0) names.push(n); });
    var who = '';
    var el = document.createElement('div'); el.className = 'fp-ov';
    el.innerHTML = '<div class="fp-sh" role="dialog" aria-label="' + p + '번 자리 고치기"><div class="fp-hd"><b>' + fbBu(r.part, r.danbu) + ' ' + p + '번 자리 고치기 <span class="fp-adm">관리자</span></b><button type="button" class="fp-x" data-fpc aria-label="닫기"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>'
      + '<p class="fp-tx">이 자리에 실제로 선 사람을 적어요. <em>회원이면 그 사람 화면도 ' + p + '번으로 바뀌어요.</em> 회원이 아니면 전체 배치표에만 적혀요.</p>'
      + '<div class="fp-ref">지금 표에 보이는 이름 <b>' + e(shown || '—') + '</b>' + (uk ? ' · 확인 필요' : '') + '</div>'
      + '<label class="fp-wl" for="admWi">' + p + '번에 선 사람</label>'
      + '<input id="admWi" class="fp-wi" data-admw list="admWho" autocomplete="off" placeholder="이름">'
      + '<datalist id="admWho">' + names.map(function (n) { return '<option value="' + e(n) + '">'; }).join('') + '</datalist>'
      + '<div class="fp-pv" data-admmsg>&nbsp;</div>'
      + '<button type="button" class="fp-go" data-admgo disabled>이름을 적어 주세요</button>'
      + (placed ? '<button type="button" class="fp-un" data-admun>관리자가 적은 것 되돌리기 (' + e(placed.name) + ')</button>' : '')
      + '<p class="fp-nt">배치표 원본은 그대로예요. 그 회원이 직접 다시 고칠 수도 있어요.</p></div>';
    function close() { el.classList.remove('on'); setTimeout(function () { el.remove(); }, 180); }
    function msg(h) { var m = el.querySelector('[data-admmsg]'); if (m) m.innerHTML = h; }
    function send(body) {
      el.classList.add('busy');
      fetch('/api/admin/place', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
        .then(function (x) { return x.json(); })
        .then(function (j) {
          if (!j || !j.ok) throw new Error((j && j.error) || '고치지 못했어요');
          el.classList.remove('busy');
          msg('<b class="g">' + (body.undo ? e(body.name) + ' 님 것을 되돌렸어요'
            : j.card ? e(j.name) + ' 님 화면도 ' + p + '번으로 바꿨어요'
            : j.member ? '이 부 카드가 없어 배치표에만 적었어요' : '회원이 아니라 배치표에만 적었어요') + '</b>');
          setTimeout(function () { close(); try { if (window.loadToday) window.loadToday(); if (typeof loadBoards === 'function') loadBoards(); } catch (x) {} }, 900);
        })
        .catch(function (er) { el.classList.remove('busy'); msg('<b class="r">' + e(er.message) + '</b>'); });
    }
    el.addEventListener('click', function (ev) {
      var t = ev.target.closest('button');
      if (ev.target === el || (t && t.hasAttribute('data-fpc'))) return close();
      if (!t) return;
      if (t.hasAttribute('data-admgo') && who) return send({ part: r.part, pos: p, name: who });
      if (t.hasAttribute('data-admun') && placed) return send({ part: r.part, name: placed.name, undo: true });
    });
    el.addEventListener('input', function (ev) {
      if (!ev.target.hasAttribute || !ev.target.hasAttribute('data-admw')) return;
      // '박선하(곽호완)'처럼 배치표 칸 모양으로 적어도 된다 — 괄호 안이 실제로 선 사람(12/14)
      var raw = String(ev.target.value || '').replace(/\s/g, ''), pm = raw.match(/\(([^)]*)\)?/);
      who = pm ? pm[1] : raw;
      var ok = /^[가-힣]{2,4}$/.test(who), go = el.querySelector('[data-admgo]');
      if (go) { go.disabled = !ok; go.textContent = ok ? p + '번은 ' + who : '이름을 적어 주세요'; }
      var own = (String(shown).replace(/\s/g, '').match(/^[가-힣]{2,4}/) || [''])[0];
      msg(ok ? '표에는 <b>' + e(own && own !== who ? own + '(' + who + ')' : who) + '</b> 로 보여요' : '&nbsp;');
    });
    document.body.appendChild(el);
    requestAnimationFrame(function () { el.classList.add('on'); });
  }
  function renderF() {
    var host = $('boardFull'); if (!host) return;
    ADM = isAdm() && !prevOn();   // 지난 배치표는 보기만 — 관리자 고치기도 막는다
    var t = lastToday;
    var rounds = boardRounds();
    if (window.teeSheet && window.teeSheet.paint(rounds, entriesOf, ADM ? admOpen : null)) return;
    if (boardClosedToday()) return orig.apply(this, arguments);   // 휴장 안내는 원래 판 문구로
    if (!rounds.length && prevOn()) return prevEmpty(host);
    if (!rounds.length) { host.classList.remove('fbx'); return orig.apply(this, arguments); }   // 빈 안내는 원래 판 문구 그대로
    if (boardActiveIdx >= rounds.length) boardActiveIdx = 0;
    var r = rounds[boardActiveIdx];
    // 전날 배치표는 '꺼진 전광판' — 불 꺼진 회색 판·바랜 종이 순번표로 지금 판과 한눈에 갈린다(12/20 사용자 요청)
    var past = r.prev ? '<div class="fbx-pastnote"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>이미 지나간 날의 배치표예요</div>' : '';
    var html = '<div class="fbx-wrap' + (r.prev ? ' fbx-past' : '') + '">' + past + head(rounds, r) + tools(r) + '<div class="fbx-card' + (boardOrder === 'time' ? ' fbx-tlv' : '') + '">' + listHTML(r) + '</div>'
      + '</div>';   // '…는 구경용이에요 · 판독한 배치표 그대로 보여드려요' 안내는 뺐다(12/14 사용자 지시)
    host.classList.add('fbx');
    if (host._fbx !== html) { host.innerHTML = html; host._fbx = html; host._h = ''; }
    host.querySelectorAll('.fbx-parts button[data-i]').forEach(function (b) { b.onclick = function () { boardActiveIdx = +b.dataset.i || 0; renderFullBoard(); }; });
    host.querySelectorAll('.fbx-seg button').forEach(function (b) { b.onclick = function () { boardOrder = b.dataset.o; renderFullBoard(); }; });
    var jb = host.querySelector('.fbx-jump'); if (jb) jb.onclick = function () { jumpMe(true); };
    var pb = host.querySelector('.fbx-prev'); if (pb) pb.onclick = toggleBoardPrev;
    if (ADM) host.querySelectorAll('[data-p]').forEach(function (d) {
      d.onclick = function () { admOpen(r, +d.dataset.p); };
      d.onkeydown = function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); admOpen(r, +d.dataset.p); } };
    });
    // 들어올 때(또는 부를 바꿀 때) 한 번만 내 줄로 — 보는 중에 다시 끌어가지 않는다
    var key = r.part + '|' + (t && t.date) + '|' + boardOrder + '|' + (r.prev ? 'prev' : '');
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
