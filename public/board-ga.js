// 가배치 전체 배치표 — 전체 배치표 화면 안에서 본배치 옆 한 장으로 미끄러져 바뀐다(12/17 사용자).
//  ★새 화면을 띄우지 않는다 — 홈의 '본배치 | 내일 가배치'처럼 한 쪽에서 위 단추를 누르거나 옆으로 밀면 슬라이드.
//  생김새는 본배치 전체 배치표(board-fb)와 같고 색만 다르다: 본배치 = 남색 판·주황 불빛, 가배치 = 초록 판·연노랑 불빛 + 점선.
//  근무 기록·알림·수입과는 아무 상관 없는 참고용 표다. 서버 /api/provisional/board 가 순번·근무선·티오프만 준다.
//  가배치가 없으면(본배치가 올라와 내려갔거나 아직 없음) 단추 줄도 옆 장도 없다 — 예전 전체 배치표 그대로.
(function () {
  var data = null, loadedAt = 0, idx = 0, order = 'seq', page = 0, lastKey = '';
  function $(id) { return document.getElementById(id); }
  function e(s) { return typeof esc === 'function' ? esc(s) : String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function reduced() { return window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; }

  // ── 위 단추 줄(본배치 12/17 | 가배치 12/18) ──
  function mainShort() {
    try { var m = String((lastToday && lastToday.date) || '').match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일/); return m ? +m[1] + '/' + +m[2] : ''; } catch (x) { return ''; }
  }
  function paintSw() {
    window.teeSheet?.draft(data);
    var sw = $('fbSw'); if (!sw) return;
    var on = !!(data && data.parts && data.parts.length);
    sw.hidden = !on; $('fbPager').classList.toggle('solo', !on); $('fbGaPg').hidden = !on;
    if (!on) { if (page) go(0, false); return; }
    sw.querySelector('[data-w=main] .fbs-d').textContent = mainShort();
    sw.querySelector('[data-w=ga] .fbs-d').textContent = data.month + '/' + data.day;
    sw.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-selected', String(+b.dataset.p === page)); });
  }
  // ── 두 장 사이 미끄러지기 — 움직이는 건 transform 하나. 높이는 보는 장에 맞춘다(짧은 장 밑에 빈 자리가 안 생기게) ──
  function fit() {
    var pg = $('fbPager'); if (!pg) return;
    if (pg.classList.contains('solo')) { pg.style.height = ''; return; }
    var cur = pg.querySelectorAll('.fbp-pg')[page]; if (cur) pg.style.height = cur.offsetHeight + 'px';
  }
  function go(p, smooth) {
    var pg = $('fbPager'); if (!pg) return;
    var was = page; page = p;
    var tr = pg.querySelector('.fbp-tr');
    var anim = smooth !== false && !reduced() && was !== p;
    if (anim) {   // 넘어가는 동안은 두 장 중 긴 쪽 높이 — 끝나면 보는 장에 맞춘다
      var a = pg.querySelectorAll('.fbp-pg');
      pg.style.height = Math.max(a[0].offsetHeight, a[1].offsetHeight) + 'px';
    }
    tr.classList.toggle('anim', anim);
    tr.style.transform = p ? 'translateX(-50%)' : '';
    paintSw();
    setTimeout(fit, anim ? 300 : 0);
    // 표 위쪽이 화면 밖이면 표 머리로 올려 준다 — 다른 장의 아래쪽에 떨어지지 않게
    var sc = document.querySelector('main');
    if (sc && was !== p) { var top = pg.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop - 60; if (sc.scrollTop > top) sc.scrollTo({ top: Math.max(0, top), behavior: anim ? 'smooth' : 'auto' }); }
    if (p === 1) render();
  }

  // ── 가배치 장 그리기(본배치 전체 배치표와 같은 틀) ──
  function cells(r) {
    var c1 = r.cut ? '<b class="fbx-led">' + r.cut + '</b><small>팀</small>' : '<b class="fbx-led w">' + r.rows.length + '</b><small>명</small>';
    var c2 = r.cut ? '<b class="fbx-led">' + r.cut + '</b><small>번</small>' : '<b class="fbx-led w">--</b>';
    var c3k = '내 자리', c3, me = r.myPos ? r.rows[r.myPos - 1] : null;
    if (me && r.cut && r.myPos > r.cut) { c3k = '스페어'; c3 = '<b class="fbx-led">' + (r.myPos - r.cut) + '</b><small>번</small>'; }
    else if (me && me.tee) c3 = '<b class="fbx-led">' + e(me.tee) + '</b>';
    else if (me) c3 = '<b class="fbx-led">' + r.myPos + '</b><small>번</small>';
    else c3 = '<b class="fbx-word">명단 밖</b>';
    return '<div class="fbx-cells">'
      + '<div><span>' + (r.cut ? '편성' : '명단') + '</span><div class="v">' + c1 + '</div></div>'
      + '<div><span>근무선</span><div class="v">' + c2 + '</div></div>'
      + '<div class="me"><span>' + c3k + '</span><div class="v">' + c3 + '</div></div></div>';
  }
  function sub(r) {
    var bits = [];
    if (r.cut) bits.push(r.cut + '번까지 근무 예상');
    if (r.myPos && r.cut && r.myPos > r.cut) bits.push(r.myPos - r.cut - 1 <= 0 ? '바로 다음 차례' : '앞에 ' + (r.myPos - r.cut - 1) + '명');
    else if (r.myPos) { var mr = r.rows[r.myPos - 1]; bits.push('내 순번 ' + r.myPos + '번' + (mr && mr.crs && mr.tee ? ' · ' + e(mr.crs) + ' 코스' : '')); }
    return bits.join(' · ');
  }
  function head(r) {
    var ps = data.parts;
    var tabs = ps.length >= 2
      ? '<div class="fbx-parts">' + ps.map(function (x, i) { return '<button data-i="' + i + '" class="' + (i === idx ? 'on' : '') + '">' + e(x.label) + '</button>'; }).join('') + '</div>'
      : '<div class="fbx-parts one"><button class="on">' + e(r.label) + '</button></div>';
    var s = sub(r);
    return '<div class="fbx-head"><div class="fbx-l1"><span class="gaf-tag">가배치</span><span class="fbx-ttl">전체 배치표</span>' + tabs + '</div>'
      + '<div class="fbx-scr"><div class="fbx-date"><span>' + data.month + '월 ' + data.day + '일 <i>' + e(data.dow) + '</i>'
      + (data.dayWord ? ' · ' + e(data.dayWord) : '') + ' · <b>' + e(r.label) + '</b></span></div>'
      + cells(r) + (s ? '<div class="fbx-sub">' + s + '</div>' : '') + '</div></div>';   // 안내 문구는 뺐다(12/17 사용자)
  }
  function row(x, r) {
    var me = x.n === r.myPos, work = r.cut ? x.n <= r.cut : !!x.tee;
    var right = x.tee && work ? '<span class="fbx-tm">' + e(x.tee) + '</span>'
      : (!work && r.cut ? '<span class="fbx-tm sp">스페어 ' + (x.n - r.cut) + '</span>' : '<span class="fbx-tm dim">--:--</span>');
    return '<div class="fbx-row ' + (me ? 'me' : work ? 'wk' : 'sp') + '"' + (me ? ' data-me="1"' : '') + '><span class="fbx-nb">' + x.n + '</span><span class="fbx-nm">' + e(x.name || '—')
      + tagChip(x) + (me ? '<em>나</em>' : '') + '</span>' + (work && x.tee ? crsChip(x.crs) : '<span class="fbx-crs none"></span>') + right + '</div>';
  }
  // 근무 표시(찾근·조출·프조…) — 이름 옆 작은 꼬리표(12/18 사용자)
  function tagChip(x) { return x.tag ? '<i class="gaf-dt">' + e(x.tag) + '</i>' : ''; }
  // OUT/IN 칩 — 본배치 전체 배치표(board-fb.js)와 같은 모양
  function crsChip(c) {
    c = String(c || '').toUpperCase();
    return c === 'IN' || c === 'OUT' ? '<span class="fbx-crs ' + (c === 'IN' ? 'in' : 'out') + '">' + c + '</span>' : '<span class="fbx-crs none"></span>';
  }
  function list(r) {
    if (order === 'time') {
      var groups = [], seen = {};
      r.rows.forEach(function (x) {
        var t = r.cut && x.n > r.cut ? '' : x.tee, k = t || '__sp';
        if (!seen[k]) { seen[k] = { t: t, items: [] }; groups.push(seen[k]); }
        seen[k].items.push(x);
      });
      groups.sort(function (a, b) { var as = !a.t, bs = !b.t; if (as !== bs) return as ? 1 : -1; return a.t < b.t ? -1 : a.t > b.t ? 1 : 0; });
      return groups.map(function (g) {
        var hasMe = g.items.some(function (x) { return x.n === r.myPos; });
        return '<div class="fbx-grp' + (g.t ? '' : ' sp') + (hasMe ? ' me' : '') + '"><div class="fbx-gt">' + (g.t ? e(g.t) : '대기') + '</div><div class="fbx-gr">'
          + g.items.map(function (x) { var me = x.n === r.myPos; return '<div class="fbx-gi' + (me ? ' me' : '') + '"' + (me ? ' data-me="1"' : '') + '><span class="fbx-nb">' + x.n + '</span><span class="fbx-nm">' + e(x.name || '—') + tagChip(x) + '</span></div>'; }).join('')
          + '</div></div>';
      }).join('');
    }
    return r.rows.map(function (x, i) {
      var line = r.cut && x.n === r.cut && i < r.rows.length - 1 ? '<div class="fbx-cut"><span>근무선 · 여기까지 근무 예상</span></div>' : '';
      return row(x, r) + line;
    }).join('');
  }
  function tools(r) {
    // 순번순·시간순 바꾸기는 뺐다(12/17 사용자) — 가배치는 순번순 하나
    if (!r.myPos) return '';
    return '<div class="fbx-tools">'
      + (r.myPos ? '<button class="fbx-jump" type="button"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.2"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/></svg>내 줄로</button>' : '')
      + '</div>';
  }
  function jumpMe(smooth) {
    var me = document.querySelector('#gaFullIn [data-me]'), sc = document.querySelector('main');
    if (!me || !sc) return;
    var top = me.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop - sc.clientHeight * 0.4;
    sc.scrollTo({ top: Math.max(0, top), behavior: smooth ? 'smooth' : 'auto' });
  }
  function render() {
    var host = $('gaFullIn'); if (!host || !data || !data.parts || !data.parts.length) return;
    if (idx >= data.parts.length) idx = 0;
    var r = data.parts[idx];
    var html = '<div class="fbx-wrap">' + head(r) + tools(r) + '<div class="fbx-card' + (order === 'time' ? ' fbx-tlv' : '') + '">' + list(r) + '</div></div>';
    if (host._h !== html) { host.innerHTML = html; host._h = html; }
    host.querySelectorAll('.fbx-parts button[data-i]').forEach(function (b) { b.onclick = function () { idx = +b.dataset.i || 0; render(); }; });
    var jb = host.querySelector('.fbx-jump'); if (jb) jb.onclick = function () { jumpMe(true); };
    fit();
    // ★바꿀 때 내 줄로 저절로 내려가지 않는다 — 써 보니 어색하다(12/17 사용자). 내려가려면 '내 줄로'.
  }
  function load() {
    if (Date.now() - loadedAt < 60000) { paintSw(); render(); return Promise.resolve(); }
    return fetch('/api/provisional/board').then(function (x) { return x.json(); }).then(function (j) {
      loadedAt = Date.now();
      var nd = j && j.ok ? j.board : null;
      if (nd && (!data || data.date !== nd.date) && nd.parts) { var mi = nd.parts.findIndex(function (p) { return p.myPos; }); idx = mi >= 0 ? mi : 0; lastKey = ''; }
      data = nd;
      paintSw(); render();
    }).catch(function () { paintSw(); });
  }
  // 전체 배치표를 그릴 때마다 가배치 장도 맞춘다(본배치 그리기는 board-fb 그대로)
  var origRender = window.renderFullBoard;
  if (typeof origRender === 'function') window.renderFullBoard = function () {
    var r = origRender.apply(this, arguments);
    load(); setTimeout(fit, 0);
    return r;
  };
  // 홈 가배치 장의 '가배치 전체 보기' — 전체 배치표로 가서 가배치 장을 바로 펼친다
  var wantGa = false;
  function openGa() {
    wantGa = true;
    try { if (typeof showView === 'function') showView('board'); } catch (x) { /* 무해 */ }
    wantGa = false;
    load().then(function () { if (data && !window.teeSheet?.openDraft()) go(1, false); });
  }
  window.openGaFull = openGa;
  // 다른 길(홈 '전체 배치표' 등)로 들어오면 늘 본배치부터 — 지난번에 가배치를 보다 나갔어도
  var origShow = window.showView;
  if (typeof origShow === 'function') window.showView = function (name) {
    if (name === 'board' && !wantGa && page) go(0, false);
    return origShow.apply(this, arguments);
  };
  function init() {
    var b = $('gaAll'); if (b) b.onclick = openGa;
    // 가배치 대시보드 아무 데나 눌러도 가배치 전체 배치표로(12/19 사용자: 본배치 대시보드처럼 — 단추가 생겨도 이 길은 남긴다)
    var gh = $('gaHero');
    if (gh && !gh._tap) {
      gh._tap = 1;
      gh.tabIndex = 0; gh.setAttribute('role', 'button'); gh.setAttribute('aria-label', '내일 가배치 — 가배치 전체 배치표로 이동');
      gh.addEventListener('click', function (e) { if (e.target.closest('button,a,input,select,textarea,label')) return; openGa(); });
      gh.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target === gh) { e.preventDefault(); openGa(); } });
    }
    var sw = $('fbSw'); if (sw) sw.onclick = function (ev) { var t = ev.target.closest('button'); if (t) go(+t.dataset.p); };
    // 옆으로 밀기 — 본배치가 한 부뿐일 때만(두 부면 옆으로 밀기는 부 바꾸기 몫이다)
    var pg = $('fbPager'), sx = 0, sy = 0, on = false;
    if (pg) {
      pg.addEventListener('pointerdown', function (ev) { sx = ev.clientX; sy = ev.clientY; on = true; });
      pg.addEventListener('pointerup', function (ev) {
        if (!on) return; on = false;
        if (pg.classList.contains('solo')) return;
        var dx = ev.clientX - sx, dy = ev.clientY - sy;
        if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
        var multi = false; try { multi = page === 0 && typeof boardRounds === 'function' && boardRounds().length >= 2; } catch (x) { /* 무해 */ }
        if (multi) return;
        if (dx < 0 && page === 0) go(1); else if (dx > 0 && page === 1) go(0);
      });
      pg.addEventListener('pointercancel', function () { on = false; });
      if (window.ResizeObserver) { var ro = new ResizeObserver(function () { fit(); }); pg.querySelectorAll('.fbp-pg').forEach(function (c) { ro.observe(c); }); }
    }
    addEventListener('resize', fit);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

// ══ 홈 '내일 가배치' 장 = 본배치 전광판 그대로(12/19 사용자 "우리가 만들어 놓은 전광판 그대로 대입하면 되잖아") ══
//  따로 그리지 않는다. board-f.js 의 본배치 판(__VXF 근무 · __VXFS 스페어)에 가배치 카드를 넣어 그대로 뽑는다.
//  그 판을 뽑는 잠깐 동안만 lastToday 를 가배치 날로 바꿔 끼운다(날짜·단부제·다른 부 띠가 오늘 것으로 섞이지 않게) — 뽑고 바로 되돌린다.
//  가배치에 맞지 않는 두 곳만 바꾼다: '순번 고치기' 단추(오늘 본배치를 고치는 단추라 뺀다) · 안내 띠(알림 예정 같은 말이 틀리므로 가배치 말로).
//  출발·도착·백대기는 본배치와 같은 셈(티오프 − 백대기 50분 − 도착 10분 − 내 출퇴근 시간). 참고용 — 알림·기록과 무관.
(function () {
  if (typeof window.renderGa !== 'function') return;
  var orig = window.renderGa, WK = '일월화수목금토', CD = null;
  function hm(m) { m = ((m % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); }
  function mn(t) { var m = String(t || '').match(/(\d{1,2}):(\d{2})/); return m ? +m[1] * 60 + +m[2] : null; }
  function kstISO() { return new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); }
  function nowMin() { var d = new Date(); return d.getHours() * 60 + d.getMinutes(); }
  function commute(tee, iso) {
    var T = mn(tee); if (T == null) return null;
    var cm = 60; try { var v = Number(meState && meState.profile && meState.profile.commuteMin); if (isFinite(v) && v > 0) cm = v; } catch (x) { /* 기본 60분 */ }
    var wait=iso>='2027-01-01'?45:50, B = T - wait, A = T - 60;
    return { leave: hm(A - cm), arrive: hm(A), standby: hm(B), tee: hm(T), backWaitMin: wait, report:wait===45?hm(T-50):'', bagEnd:hm(T-30) };
  }
  function build(c) {
    if (!window.__VXF || !window.__VXFS || !window.__fTicker) return '';
    var iso = String(c.date || ''); if (!/^\d{4}-\d\d-\d\d$/.test(iso)) return '';
    var y = +iso.slice(0, 4), mo = +iso.slice(5, 7), dd = +iso.slice(8, 10), wd = WK[new Date(Date.UTC(y, mo - 1, dd)).getUTCDay()];
    var off = Math.max(0, Math.round((Date.parse(iso + 'T00:00:00Z') - Date.parse(kstISO() + 'T00:00:00Z')) / 864e5));
    var rel = off <= 0 ? '오늘' : off === 1 ? '내일' : off === 2 ? '모레' : off + '일 뒤';
    var part = String(c.part || '').replace(/\D/g, '') || '1', spare = c.status === 'spare', cut = Number(c.cut) || 0, pos = Number(c.pos) || 0;
    var names = Array.isArray(c.names) ? c.names.slice() : [];
    if (!names.length) (c.near || []).forEach(function (x) { names[x.n - 1] = x.name || ''; });
    var roster = []; for (var i = 0; i < Math.max(names.length, pos); i++) roster.push(names[i] || '');
    var st = { status: spare ? 'spare' : 'assigned', myPosition: pos, myBoardNo: pos, cutLine: cut, roster3: roster,
      teeGrid: Array.isArray(c.grid) ? c.grid : [], course: c.course || '', teeTime: c.tee || '', rosterAt: Number(c.at) || 0 };
    var bd = { part: part, dayOffset: off, state: st, holes: 18 }, x = null, items;
    if (spare) {
      var ahead = Math.max(0, (Number(c.spareRank) || 1) - 1);
      items = [['대기', (ahead ? '앞에 ' + ahead + '명 · ' : '바로 다음 차례 · ') + '가배치대로면 팀이 ' + (c.spareRank || 1) + '개 더 들어오면 근무예요'],
        ['가배치', '카톡에 올라온 가배치 기준이에요 · 본배치에서 바뀔 수 있어요', 'w']];
    } else {
      var cm = commute(c.tee, iso); if (!cm) return '';
      bd.commute = cm;
      var L = mn(cm.leave), A = mn(cm.arrive), B = mn(cm.standby), T = mn(cm.tee), n = nowMin();
      var ph = off >= 1 ? 0 : n < L ? 0 : n < A ? 1 : n < B ? 2 : n < T ? 3 : 4;
      var crs = c.course || '코스 미정';
      var steps = [{ k: '출발', sub: '집', t: cm.leave }, { k: '도착', sub: '클럽하우스', t: cm.arrive },
        { k: '백대기', sub: cm.report?'출근 보고 '+cm.report:'티오프 50분 전', t: cm.standby }, { k: '티오프', sub: c.course ? crs + ' 코스' : crs, t: cm.tee }];
      steps.forEach(function (s, i) { s.st = i < ph ? 'done' : i === ph ? 'next' : ''; });
      x = { mid: '백대기', c: cm, s: st, ph: ph, off: off, rel: rel, mo: mo, dd: dd, wd: wd, remMin: 0, steps: steps, crs: crs,
        part: part, pos: pos, alarm: hm(L - 10), chk: '' };
      items = [['가배치', '카톡에 올라온 가배치 기준이에요 · 본배치에서 바뀔 수 있어요'],
        ['출발', rel + ' ' + mo + '/' + dd + ' (' + wd + ') ' + cm.leave + ' 출발 예정', 'w'],
        ['배치', (c.part || part + '부') + ' ' + pos + '번 · 티오프 ' + cm.tee + ' ' + crs, 'w']];
    }
    var keepT = lastToday, keepS = window.__rdStrip, html = '';
    try {
      lastToday = Object.assign({}, keepT || {}, { date: y + '년 ' + mo + '월 ' + dd + '일', dayOffset: off, danbu: c.part === '단부제', rounds: [], swaps: {} });
      window.__rdStrip = null;
      html = spare ? (window.__VXFS(bd) || '') : (window.__VXF(x, bd) || '');
    } catch (e) { html = ''; } finally { lastToday = keepT; window.__rdStrip = keepS; }
    if (!html) return '';
    html = html.replace(/<div class="fp-ft">[\s\S]*?<\/button><\/div>/, '')
      .replace(/(<div class="asof">[\s\S]*?) 배치표 /, '$1 가배치 ');
    html = html.replace('<b class="led" data-cd></b>', '<span class="dot cdn" data-cd></span>')   // 남은 시간도 점 글자로
      .replace(/<div class="cd"><small>([^<]*)<\/small>/, '<div class="cd"><span class="led w cdl">$1</span>');   // '출발까지' = 판 날짜와 같은 불빛 글자(12/19 — 점 글자는 스티커처럼 따로 놀았다)
    var k = html.indexOf('<div class="annc">');
    if (k > 0) html = html.slice(0, k) + window.__fTicker(items) + '</div>';
    CD = spare ? null : { leave: mn(x.c.leave), off: off, ph: x.ph, nx: [mn(x.c.leave), mn(x.c.arrive), mn(x.c.standby), mn(x.c.tee)] };
    return html;
  }
  // 남은 시간·노선 점 — 본배치는 1초 타이머가 #boardSlot 만 채우므로 이 장은 여기서 채운다(분 단위면 충분)
  // 키 맞추기 덧줄 — 판을 새로 그려도 켜 둔 수만큼 그대로(안 그러면 다시 그릴 때마다 판 키가 들썩인다)
  var XC = {};
  function applyX(slot) {
    if (!slot) return; var n = XC[slot.id] || 0;
    [].forEach.call(slot.querySelectorAll('[data-x]'), function (r) { var on = +r.dataset.x <= n; if (r.hidden === on) r.hidden = !on; });
  }
  var _rb = window.renderBoard;
  if (typeof _rb === 'function') window.renderBoard = function () { var r = _rb.apply(this, arguments); applyX(document.getElementById('boardSlot')); return r; };
  function fill(slot) {
    applyX(slot);
    var b = slot && slot.querySelector('.sbF'); if (!b) return;
    var cnb = b.querySelector('.cnb'), cw = b.clientHeight + 'x' + b.clientWidth + 'x' + (cnb ? cnb.clientHeight : 0);
    if (window.__fitCnb && b._cnbW !== cw) { window.__fitCnb(b); b._cnbW = b.clientHeight + 'x' + b.clientWidth + 'x' + (cnb ? cnb.clientHeight : 0); }
    var ds = b.querySelector('[data-dots]'); if (ds && !ds.firstChild) ds.innerHTML = Array(27).join('<i></i>');
    var cd = b.querySelector('[data-cd]'); if (!cd || !CD) return;
    var k = Math.min(CD.ph, 3), t = CD.ph >= 4 ? null : CD.nx[k];
    if (t == null) { cd.textContent = ''; return; }
    var d = new Date(), sec = Math.max(0, (t + CD.off * 1440) * 60 - (d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds()));
    var p2 = function (n) { return String(n).padStart(2, '0'); };
    cd.textContent = p2(Math.floor(sec / 3600)) + ':' + p2(Math.floor(sec % 3600 / 60)) + ':' + p2(sec % 60);
  }
  window.renderGa = function () {
    orig.apply(this, arguments);
    var c = (typeof gaCard !== 'undefined') ? gaCard : null, h = document.getElementById('gaHero');
    if (!h) return;
    // 12/19 사용자: '근무 예상·대기 예상' 대신 '내일 가배치'(가배치 배지는 뺀다 — board-ga.css)
    var gt = document.getElementById('gaTitle'); if (gt && c) gt.textContent = /내일/.test(c.dateLabel || '') ? '내일 가배치' : '가배치';
    var slot = document.getElementById('gaBoardF'), html = c ? build(c) : '';
    if (!html) { h.classList.remove('ga-fx'); if (slot) { slot.innerHTML = ''; slot._h = ''; } return; }
    if (!slot) { slot = document.createElement('div'); slot.id = 'gaBoardF'; var t = document.getElementById('gaTiles'); if (t) t.parentNode.insertBefore(slot, t); else h.appendChild(slot); }
    if (slot._h !== html) { slot.innerHTML = html; slot._h = html; if (window.__paintLed) window.__paintLed(slot); }
    fill(slot);
    h.classList.add('ga-fx');
    if (typeof gaFit === 'function') gaFit();
  };
  setInterval(function () {
    mainAll();
    var s = document.getElementById('gaBoardF'); if (s && s.firstChild) fill(s);
    // 글꼴·날씨 줄이 늦게 들어와 머리말 키가 바뀌면 판 윗줄이 어긋난다 → 어긋났을 때만 다시 맞춤
    var a = document.querySelector('#boardSlot .sbF'), g = s && s.querySelector('.sbF'), pg = document.getElementById('heroPager');
    if (a && g && pg && !pg.classList.contains('solo') && typeof gaFit === 'function') {
      var ha = a.closest('.hero'), hg = g.closest('.hero');
      var ma = document.getElementById('mainAll'), ga = document.getElementById('gaAll');
      var rel = function (e, h) { return e.getBoundingClientRect().top - h.getBoundingClientRect().top; };
      if (ha && hg && (Math.abs(rel(a, ha) - rel(g, hg)) > 1 || Math.abs(a.offsetHeight - g.offsetHeight) > 1 || (ma && ga && !ma.hidden && !ga.hidden && ma.offsetHeight && ga.offsetHeight && Math.abs(rel(ma, ha) - rel(ga, hg)) > 0.5))) gaFit();
    }
  }, 1000);
  // ── 배경 = 그날 내 티오프 시간대 날씨(12/19 사용자). 본배치 대시보드와 같은 하늘(맑음·구름·비·눈·뇌우 × 새벽·낮·노을·밤). ──
  //  근무면 내 티오프, 스페어면 근무선 사람의 티오프(들어가면 그 무렵) — 없으면 그 부 첫 티오프. 예보가 없으면 예전 바탕 그대로.
  var WX = { key: '', v: null, cat: '', mode: '' }, CATS = ['w-clear', 'w-cloud', 'w-rain', 'w-snow', 'w-storm'];
  function teeOf(c) {
    var g = Array.isArray(c.grid) ? c.grid : [], pick = function (p) { var r = g.filter(function (x) { return Number(x.pos) === p && x.time; })[0]; return r ? r.time : ''; };
    var t = c.status === 'spare' ? (pick(Number(c.cut) || 0) || (g.filter(function (x) { return x.time; })[0] || {}).time || '') : c.tee;
    return mn(t);
  }
  function skyAt(iso, m) {
    if (typeof sunTimesKST !== 'function') return 'day';
    var s = sunTimesKST(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
    if (m >= s.rise - 45 && m < s.rise + 45) return 'dawn';
    if (m >= s.set - 45 && m < s.set + 25) return 'dusk';
    if (m >= s.rise + 45 && m < s.set - 45) return 'day';
    return 'night';
  }
  function wxClear(h) {
    h.classList.remove('has-wx', 'wx-night', 'wx-dusk', 'wx-dawn'); CATS.forEach(function (k) { h.classList.remove(k); });
    var fx = document.getElementById('gaFx'); if (fx) fx.innerHTML = '';
    var r = document.getElementById('gaWxRef'); if (r) r.hidden = true;
    WX.cat = ''; WX.mode = '';
    if (typeof gaFit === 'function') gaFit();
  }
  function wxPaint(h, c, m) {
    var v = WX.v;
    if (!v || typeof wmoCategory !== 'function' || typeof wxFxHTML !== 'function') return wxClear(h);
    var cat = wmoCategory(v.code), mode = skyAt(c.date, m);
    var fx = document.getElementById('gaFx');
    if (!fx) { fx = document.createElement('div'); fx.className = 'fx'; fx.id = 'gaFx'; fx.setAttribute('aria-hidden', 'true'); h.insertBefore(fx, h.firstChild); }
    if (cat !== WX.cat || mode !== WX.mode) {
      CATS.forEach(function (k) { h.classList.remove(k); });
      h.classList.add('has-wx', 'w-' + cat);
      h.classList.toggle('wx-night', mode === 'night'); h.classList.toggle('wx-dusk', mode === 'dusk'); h.classList.toggle('wx-dawn', mode === 'dawn');
      fx.innerHTML = wxFxHTML(cat, mode); WX.cat = cat; WX.mode = mode;
    }
    var r = document.getElementById('gaWxRef'), top = h.querySelector('.ga-top');
    if (!r && top) { r = document.createElement('div'); r.className = 'wxref ga-wxref'; r.id = 'gaWxRef'; top.parentNode.insertBefore(r, top.nextSibling); }
    if (r) { r.innerHTML = '<small>내 티오프 ' + Math.floor(m / 60) + '시 무렵</small><b>' + v.temp + '°</b><em>' + (typeof wmoDesc === 'function' ? wmoDesc(v.code) : '') + '</em><small>강수 ' + v.pop + '%</small>'; r.hidden = false; }
    if (typeof gaFit === 'function') gaFit();   // 날씨 줄이 생기면 머리말 키가 바뀐다 → 판 윗줄 다시 맞춤
  }
  function wxFor(h, c) {
    var m = c && /^\d{4}-\d\d-\d\d$/.test(String(c.date || '')) ? teeOf(c) : null;
    if (m == null) { WX.key = ''; WX.v = null; return wxClear(h); }
    var key = c.date + '|' + Math.floor(m / 60);
    if (WX.key === key) return wxPaint(h, c, m);
    WX.key = key; WX.v = null;
    fetch('/api/weather?date=' + c.date + '&hour=' + Math.floor(m / 60)).then(function (r) { return r.json(); }).then(function (w) {
      if (WX.key !== key) return;
      WX.v = w && w.ok && w.at ? w.at : null;
      var hh = document.getElementById('gaHero'), cc = (typeof gaCard !== 'undefined') ? gaCard : null;
      if (hh && cc) wxPaint(hh, cc, m);
    }).catch(function () { /* 못 받으면 예전 바탕 그대로 */ });
    wxClear(h);
  }
  // ── 안내 띠: 본배치 판은 board-f.js 가 #boardSlot 띠만 흘린다 → 이 장 띠도 같은 셈(시계 기준 초당 38px)으로 흘린다 ──
  var RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  (function roll() {
    var r = document.querySelector('#gaBoardF .an-rl');
    if (r && !RM) { var w = r.scrollWidth / 2; if (w > 0) r.style.transform = 'translateX(' + (-((Date.now() / 1000 * 38) % w)).toFixed(1) + 'px)'; }
    requestAnimationFrame(roll);
  })();
  // ── 두 장 키 맞추기(12/19 사용자): 본배치·가배치 장을 둘 중 큰 키로 같게 — 넘길 때 판 아래가 들쭉날쭉하지 않게 ──
  //  app.js 의 gaFit(보고 있는 장 키에 칸을 맞춤)을 바꿔 낀다. 남는 자리는 장 아래로(가배치 장은 '전체 보기' 단추가 바닥에 붙는다).
  // ── 본배치 장에도 '본배치 전체 보기'(12/19 사용자) — 가배치 장의 '가배치 전체 보기'와 같은 모양·같은 자리(장 바닥) ──
  // 단추 속: 주황 점이 켜진 작은 전광판 + 제목 + 화살표(12/19 사용자 고름)
  var DOTS = 'bbbbbobbbbobboob'.split('').map(function (c) { return c === 'o' ? '<b class="o"></b>' : '<b></b>'; }).join('');
  function btnHTML(t) {   // 12/19 사용자: 아래 설명 줄은 뺀다 — 제목만
    return '<span class="bx-ic" aria-hidden="true"><i>' + DOTS + '</i></span><span class="bx-tx"><span class="bx-t">' + t + '</span></span>'
      + '<svg class="bx-ch" viewBox="0 0 24 24" aria-hidden="true"><polyline points="9 6 15 12 9 18"/></svg>';
  }
  function mainAll() {
    var h = document.getElementById('todayHero'), slot = document.getElementById('boardSlot'); if (!h || !slot) return;
    var b = document.getElementById('mainAll');
    if (!b) {
      b = document.createElement('button'); b.type = 'button'; b.id = 'mainAll'; b.className = 'ga-all main-all';
      b.onclick = function () { if (typeof showView === 'function') showView('board'); };
      h.appendChild(b);
    }
    var mh = btnHTML('본배치 전체 보기');
    if (b._h !== mh) { b.innerHTML = mh; b._h = mh; }
    var g = document.getElementById('gaAll'), gh = btnHTML('가배치 전체 보기');
    if (g && g._h !== gh) { g.innerHTML = gh; g._h = gh; }
    var on = !!slot.firstElementChild;
    if (b.hidden === on) b.hidden = !on;
  }
  if (typeof gaFit === 'function') {
    gaFit = function () {
      mainAll();
      var pg = document.getElementById('heroPager'); if (!pg) return;
      var hs = [].slice.call(pg.children).map(function (c) { return c.querySelector('.hero'); }).filter(Boolean);
      if (pg.classList.contains('solo')) { pg.style.height = ''; hs.forEach(function (h) { h.style.minHeight = ''; var b = h.querySelector('#boardSlot, #gaBoardF'); if (b) { b.style.marginTop = ''; b.style.removeProperty('--sbH'); } var x = h.querySelector('#mainAll, #gaAll'); if (x) x.style.marginTop = ''; }); return; }
      hs.forEach(function (h) { h.style.minHeight = ''; });
      // 판 키 맞추기(12/19) — 두 판을 제 내용 키로 잰 뒤 큰 쪽에 맞춘다(고정 553은 여백만 남겼다)
      var sl = [document.getElementById('boardSlot'), document.getElementById('gaBoardF')];
      sl.forEach(function (x) { if (x) x.style.removeProperty('--sbH'); });
      var bx = sl.map(function (x) { return x && x.firstElementChild && x.firstElementChild.offsetHeight ? x.firstElementChild : null; });
      XC = {};
      sl.forEach(function (x) { applyX(x); });
      if (bx[0] && bx[1]) {
        // 짧은 판은 빈칸 대신 위 순번 줄을 하나씩 더 보인다(12/19 사용자) — 긴 판을 넘지 않을 때까지, 남는 몇 px만 아래 칸으로
        var M0 = Math.max(bx[0].offsetHeight, bx[1].offsetHeight);
        bx.forEach(function (e, i) {
          if (e.offsetHeight >= M0) return;
          var id = sl[i].id, n = 0;
          while (n < 12) {
            var r = e.querySelector('[data-x="' + (n + 1) + '"]'); if (!r) break;
            r.hidden = false;
            if (e.offsetHeight > M0) { r.hidden = true; break; }
            n++;
          }
          XC[id] = n;
        });
        var M = Math.max(bx[0].offsetHeight, bx[1].offsetHeight);
        sl.forEach(function (x) { x.style.setProperty('--sbH', M + 'px'); });
        bx.forEach(function (e, i) { var d = e.offsetHeight - M; if (d) sl[i].style.setProperty('--sbH', (M - d) + 'px'); });   // 테두리·안쪽 여백만큼 덜어 정확히 M
      }
      // 판 윗줄 맞추기(12/19 사용자: 전광판 위치도 같아야) — 머리말이 짧은 장의 판을 그만큼 내린다
      var bs = hs.map(function (h) { var b = h.querySelector('#boardSlot, #gaBoardF'); if (b) b.style.marginTop = ''; return b; });
      if (bs.every(function (b) { return b && b.offsetHeight > 0; })) {
        var topOf = function () { return bs.map(function (b, i) { var f = b.querySelector('.sbF') || b; return f.getBoundingClientRect().top - hs[i].getBoundingClientRect().top; }); };
        // 장 안 배치(가운데 맞춤 등)가 밀어 준 만큼을 덜 반영할 수 있어 — 재 보고 남은 만큼 더 민다(최대 4번)
        for (var it = 0; it < 4; it++) {
          var tp = topOf(), T = Math.max.apply(null, tp), moved = false;
          bs.forEach(function (b, i) { var d = Math.round(T - tp[i]); if (d > 0) { b.style.marginTop = (parseFloat(getComputedStyle(b).marginTop) + d) + 'px'; moved = true; } });
          if (!moved) break;
        }
        // 단추도 같은 높이로(12/19 사용자: 본배치 단추가 1px 낮아 보였다 — 판 키가 1px 달라서) — 낮은 쪽에 맞춰 높은 쪽 단추를 내린다
        var ab = [document.getElementById('mainAll'), document.getElementById('gaAll')];
        ab.forEach(function (x) { if (x) x.style.marginTop = ''; });
        if (ab[0] && ab[1] && !ab[0].hidden && !ab[1].hidden && ab[0].offsetHeight && ab[1].offsetHeight) {
          var at = ab.map(function (x, i) { return x.getBoundingClientRect().top - hs[i].getBoundingClientRect().top; });
          var AT = Math.max(at[0], at[1]);
          ab.forEach(function (x, i) { var d = AT - at[i]; if (d > 0.5) x.style.marginTop = (parseFloat(getComputedStyle(x).marginTop) + d) + 'px'; });
        }
      }
      var H = Math.max.apply(null, hs.map(function (h) { return h.offsetHeight; }).concat([0]));
      hs.forEach(function (h) { h.style.minHeight = H + 'px'; });
      pg.style.height = (H + 20) + 'px';
    };
  }
  // 탭 알약이 넘기는 만큼 따라 움직인다(12/19 사용자) — 다 넘긴 뒤에 바뀌던 것을 손가락과 함께
  (function () {
    var sw = document.getElementById('gaSw'), pg = document.getElementById('heroPager'); if (!sw || !pg) return;
    if (!sw.querySelector('.ga-sw-ind')) { var ind = document.createElement('i'); ind.className = 'ga-sw-ind'; ind.setAttribute('aria-hidden', 'true'); sw.insertBefore(ind, sw.firstChild); }
    sw.classList.add('ga-sl');
    var b0 = sw.querySelector('button[data-p="0"]'); if (b0) b0.textContent = '오늘 본배치';   // 12/19 사용자
    var raf = 0;
    var put = function () { raf = 0; var w = pg.clientWidth; if (!w) return; var p = Math.max(0, Math.min(1, pg.scrollLeft / w)); sw.style.setProperty('--p', p.toFixed(4)); };
    pg.addEventListener('scroll', function () { if (!raf) raf = requestAnimationFrame(put); }, { passive: true });
    addEventListener('resize', function () { if (!raf) raf = requestAnimationFrame(put); });
    put();
  })();
  var _rg = window.renderGa;
  window.renderGa = function () {
    _rg.apply(this, arguments);
    var h = document.getElementById('gaHero'), c = (typeof gaCard !== 'undefined') ? gaCard : null;
    if (h) { if (c) wxFor(h, c); else { WX.key = ''; wxClear(h); } }
  };
  try { if (typeof gaCard !== 'undefined' && gaCard) window.renderGa(); } catch (x) { /* 처음 불러올 때 다시 그린다 */ }
})();
