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
    load().then(function () { if (data) go(1, false); });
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
