// 회원 카드 전원 대조 — 배치표가 말하는 것과 회원 카드가 말하는 것이 같은가.
//
//  ★왜 있나(2026-12-08): 연승준·홍준표·장성원 카드가 어제 순번을 물려받아 틀렸는데, 본인이 폰을 보여주기
//   전까지 아무도 몰랐다. 김홍구(1번) 화면만 사람 눈이 매일 봤기 때문이다. 사람 눈 대신 기계가 매번
//   '전원'(1번 포함)을 같은 잣대로 본다 — 차별 없이(사용자 원칙).
//  ★판독 코드(judge.mjs)를 쓰지 않는다. 같은 코드로 검사하면 그 코드의 실수를 못 잡는다.
//   배치표 기록(명단·확정선·티오프)만 보고 '이 사람은 몇 번, 근무인가 대기인가, 몇 시인가'를 따로 센다.
//  ★고치지 않는다. 어긋남을 찾아 관리자에게 알린다. 잠깐 어긋나는 순간(반영 도중)을 경보로 만들지 않으려고
//   같은 어긋남이 두 번 연속(3분 이상 간격) 보일 때만 알린다.

const TAG = /^(찾근|조출|프조|포조|당조|포찾|당찾|후출|정출|선발|당번|프리|벌당|배치|콜|정근|중복|휴무|휴가|병가|연차|반차|월차|격리|\d.*)$/;
const OFF_RE = /휴무|휴가|병가|격리|연차|반차|월차/;
const WORKISH = ['work', 'assigned', 'your_turn'];

// 명단 칸 → { who: 실제로 이 칸에 서는 사람, tag }
//  "박수현(홍길동)" = 홍길동이 박수현 자리에 선다(대바) · "이지은(조출)" = 이지은, 조출
export function cellOccupant(cell) {
  const s = String(cell || '').replace(/\s/g, '');
  const m = s.match(/^([^()]*)\(([^)]*)\)(.*)$/);
  if (!m) return { who: s, tag: '' };
  const base = m[1], inner = m[2], tail = m[3];
  if (tail && /[가-힣]/.test(tail)) return { who: tail, tag: inner };
  if (TAG.test(inner) || !/^[가-힣]{2,4}$/.test(inner)) return { who: base, tag: inner };
  return { who: inner, tag: '' };
}

const hm = (t) => (String(t || '').match(/\d{1,2}:\d{2}/) || [''])[0];
const dayKey = (s) => {
  const m = String(s || '').match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일/);
  if (m) return `${Number(m[1])}-${Number(m[2])}`;
  const i = String(s || '').match(/^\d{4}-(\d{2})-(\d{2})$/);
  return i ? `${Number(i[1])}-${Number(i[2])}` : '';
};
const cardWord = (c) => (!c ? '카드 없음'
  : WORKISH.includes(c.status) ? '근무'
    : ['spare', 'waiting', 'near'].includes(c.status) ? '대기'
      : c.status === 'off' ? '휴무·제외' : '없음');

// 한 부를 대조한다.
//  board: { part, iso, roster[], cut, teeGrid[], crewDuty{}, checkTee }
//  members: [{ id, name }] · cardOf(id) → 그 부 카드(없으면 null)
//  돌려주는 것: 어긋난 목록 [{ id, name, part, iso, want, got, sig }]
export function auditPart(board, members, cardOf) {
  const out = [];
  if (!board || !Array.isArray(board.roster) || !board.roster.length || !board.iso) return out;
  const cut = Number(board.cut) || 0;
  const bk = dayKey(board.iso);
  const pos = new Map();   // 이름 → { pos, tag }
  board.roster.forEach((cell, i) => {
    const o = cellOccupant(cell);
    if (o.who && !pos.has(o.who)) pos.set(o.who, { pos: i + 1, tag: o.tag });
  });
  const teeAt = new Map();
  for (const g of board.teeGrid || []) if (Number(g?.pos) > 0 && hm(g.time)) teeAt.set(Number(g.pos), hm(g.time));
  for (const m of members) {
    const nk = String(m.name || '').replace(/\s/g, '');
    if (!nk) continue;
    const raw = cardOf(m.id);
    const card = raw && dayKey(raw.date) === bk ? raw : null;   // 다른 날 카드 = 이 날 카드 없음
    const hit = pos.get(nk);
    const duty = String((board.crewDuty || {})[nk] || '');
    const dutyOff = OFF_RE.test(duty);
    const cpos = Number(card?.myPosition) || 0;
    const cw = cardWord(card);
    let want, bad = '';
    if (!hit) {
      // 배치표에 없다 → 카드도 이 부에 순번이 없어야 한다(근무·대기로 서 있으면 안 됨).
      want = dutyOff ? '휴무' : '없음';
      if (card && (cpos > 0 || cw === '근무' || cw === '대기')) bad = '배치표에 없는데 카드에 순번이 있음';
    } else {
      const guaranteed = /54|찾근/.test(hit.tag) || /54|찾근/.test(duty);
      const isWork = !dutyOff && (hit.pos <= cut || guaranteed);
      const tee = isWork ? (teeAt.get(hit.pos) || '') : '';
      want = dutyOff ? `휴무(${duty})` : `${isWork ? '근무' : '대기'} ${hit.pos}번${tee ? ` ${tee}` : ''}`;
      const offOk = card && card.status === 'off' && (dutyOff || card.offType || card.prevPosition || card._swappedOut || card._dabaLeft);
      if (dutyOff) {
        if (card && cw !== '휴무·제외') bad = '근태칸은 휴무인데 카드는 아님';
      } else if (offOk) {
        // 본인 취소·대바로 떠남·순번 빠짐 — 사유가 적힌 오프는 배치표 명단보다 나중 사실일 수 있다.
      } else if (!card) {
        bad = '배치표에 있는데 이 날 카드가 없음';
      } else if (cpos !== hit.pos) {
        bad = `순번이 다름(배치표 ${hit.pos}번 · 카드 ${cpos || '없음'})`;
      } else if (isWork && cw !== '근무') {
        bad = '배치표는 근무인데 카드는 아님';
      } else if (!isWork && cw === '근무') {
        bad = '배치표는 대기인데 카드는 근무';
      } else if (board.checkTee && isWork && tee && hm(card.teeTime) && hm(card.teeTime) !== tee) {
        bad = `티오프가 다름(배치표 ${tee} · 카드 ${hm(card.teeTime)})`;
      } else if (board.checkTee && isWork && tee && !hm(card.teeTime)) {
        bad = `카드에 티오프가 없음(배치표 ${tee})`;
      }
    }
    if (!bad) continue;
    const got = `${cw}${cpos ? ` ${cpos}번` : ''}${hm(card?.teeTime) ? ` ${hm(card.teeTime)}` : ''}`;
    out.push({ id: m.id, name: m.name, part: String(board.part), iso: board.iso, want, got, why: bad,
      sig: `${board.iso}|${board.part}|${m.id}|${want}|${got}` });
  }
  return out;
}

// ── 이름별 1대1 확인 결과와 본 판독을 맞춰 본다(12/8) ─────────────────────
//  nc: { found:{이름:[{part,no}]}, main:{이름:[{part,no}]}, parts:['1','2'] }
//  확인한 부(parts)마다, 그 이름이 찍힌 순번 집합이 두 판독에서 같은지 본다.
//  돌려주는 것: [{ name, part, main:[번호], found:[번호] }] — 다른 것만
export function compareNameCheck(nc) {
  const out = [];
  if (!nc || !nc.found || !nc.main) return out;
  for (const name of Object.keys(nc.main)) {
    for (const p of nc.parts || []) {
      const a = [...new Set((nc.main[name] || []).filter((h) => String(h.part) === String(p)).map((h) => Number(h.no)))].sort((x, y) => x - y);
      const b = [...new Set((nc.found[name] || []).filter((h) => String(h.part) === String(p)).map((h) => Number(h.no)))].sort((x, y) => x - y);
      if (a.join(',') !== b.join(',')) out.push({ name, part: String(p), main: a, found: b });
    }
  }
  return out;
}

// 두 번 연속 보인 어긋남만 경보로 올린다.
//  state: { seen: {sig: firstAt}, alerted: {sig: at} } — 호출자가 저장한다.
export function confirmMismatches(list, state, now = Date.now(), { minGapMs = 3 * 60 * 1000 } = {}) {
  const seen = state.seen || {}, alerted = state.alerted || {};
  const live = new Set(list.map((x) => x.sig));
  for (const k of Object.keys(seen)) if (!live.has(k)) delete seen[k];       // 사라졌으면 잊는다(스스로 고쳐짐)
  for (const k of Object.keys(alerted)) if (now - alerted[k] > 24 * 3600 * 1000) delete alerted[k];
  const fresh = [];
  for (const x of list) {
    if (!seen[x.sig]) { seen[x.sig] = now; continue; }
    if (now - seen[x.sig] < minGapMs) continue;
    if (alerted[x.sig]) continue;
    alerted[x.sig] = now;
    fresh.push(x);
  }
  state.seen = seen; state.alerted = alerted;
  return fresh;
}

// ── 홈 화면 대조(12/14) ─────────────────────────────────────────────────────
//  ★왜 있나: 12/14 저녁 12/15 배치표(1·2부)가 맞게 읽혀 카드도 맞게 들어갔는데, 홈이 오늘 3부 '모름' 카드를
//   붙잡고 '대기중'으로 남았다. 카드 대조(auditPart)는 카드만 봐서 못 잡았다 — 회원이 실제로 보는 건 홈이다.
//  배치표 명단(또는 근태 휴무)에 이름이 있는 가장 뒷날보다 홈이 앞날을 보고 있으면 어긋남이다.
//  boards: auditPart와 같은 모양(지난 배치표는 호출자가 이미 뺌) · viewOf(id) → { tISO, primaryPart, base }
export function auditHome(boards, members, viewOf) {
  const out = [];
  const latest = new Map();   // 이름 → 가장 뒷날
  for (const b of boards || []) {
    if (!b || !b.iso) continue;
    const names = new Set();
    (b.roster || []).forEach((cell) => { const o = cellOccupant(cell); if (o.who) names.add(o.who); });
    for (const [nm, d] of Object.entries(b.crewDuty || {})) if (OFF_RE.test(String(d || ''))) names.add(String(nm).replace(/\s/g, ''));
    for (const nm of names) if (!latest.has(nm) || latest.get(nm) < b.iso) latest.set(nm, b.iso);
  }
  for (const m of members) {
    const nk = String(m.name || '').replace(/\s/g, '');
    const L = nk && latest.get(nk);
    if (!L) continue;
    let v = null; try { v = viewOf(m.id); } catch { v = null; }
    const seen = (v && v.tISO) || '';
    if (seen && seen >= L) continue;
    const st = v && v.base ? String(v.base.status || '') : '';
    const got = seen ? `홈 ${seen}${v.primaryPart ? ` ${v.primaryPart}부` : ''}${st ? ` ${st}` : ''}` : '홈 비어 있음';
    out.push({ id: m.id, name: m.name, part: '홈', iso: L, want: `홈 ${L}`, got,
      why: '배치표는 왔는데 홈 화면이 그 날을 안 보여 줌', sig: `${L}|home|${m.id}|${got}` });
  }
  return out;
}

// ── 이름 오독 대조(12/14) ───────────────────────────────────────────────────
//  ★왜 있나: 회원 이름을 잘못 읽으면(홍준표→홍준포) 그 회원은 배치표에 '없는 사람'이 되고, 카드 대조도
//   홈 대조도 그 사람을 건너뛴다 — 배치표에 없으니 맞춰 볼 게 없다. 그래서 거꾸로 본다:
//   그날 배치표에 회원 이름이 하나도 없는데, 그 이름과 한 글자만 다르거나 성만 빠진 '수상한 이름'이 있으면 알린다.
//  수상한 이름 = 정본 명단에 없는 이름 · 나간 사람 이름 · 한 부 명단에 두 번 나온 이름.
//   (정본에 있는 멀쩡한 이름끼리 한 글자 차이 — 서동명/서동환 — 는 둘 다 실존이라 의심하지 않는다.)
const oneOff = (a, b) => a.length === b.length && [...a].filter((c, i) => c !== b[i]).length === 1;
export function auditNames(boards, members, { official = [], retired = [] } = {}) {
  const out = [];
  const off = new Set(official), ret = new Set(retired);
  const byDay = new Map();
  for (const b of boards || []) { if (b && b.iso) { if (!byDay.has(b.iso)) byDay.set(b.iso, []); byDay.get(b.iso).push(b); } }
  for (const [iso, bs] of byDay) {
    const present = new Set();
    const spots = [];   // { name, part, pos, odd }
    for (const b of bs) {
      const cnt = new Map();
      const cells = (b.roster || []).map((cell, i) => ({ o: cellOccupant(cell), pos: i + 1 }));
      for (const { o } of cells) if (o.who && !o.tag) cnt.set(o.who, (cnt.get(o.who) || 0) + 1);
      for (const { o, pos } of cells) {
        if (!o.who) continue;
        present.add(o.who);
        const odd = !off.has(o.who) ? '정본에 없는 이름' : ret.has(o.who) ? '나간 사람 이름' : (cnt.get(o.who) || 0) > 1 ? '같은 부에 두 번' : '';
        spots.push({ name: o.who, part: String(b.part), pos, odd });
      }
      for (const nm of Object.keys(b.crewDuty || {})) {
        const k = String(nm).replace(/\s/g, ''); if (!k) continue;
        present.add(k);
        spots.push({ name: k, part: String(b.part), pos: 0, odd: !off.has(k) ? '정본에 없는 이름' : ret.has(k) ? '나간 사람 이름' : '' });
      }
    }
    for (const m of members) {
      const nk = String(m.name || '').replace(/\s/g, '');
      if (!nk || present.has(nk)) continue;
      const near = spots.filter((s) => s.odd && s.name !== nk && (oneOff(s.name, nk) || (s.name.length >= 2 && nk.length === s.name.length + 1 && nk.endsWith(s.name))));
      if (!near.length) continue;
      const s = near[0];
      const where = s.pos ? `${s.part}부 ${s.pos}번` : `${s.part}부 근태칸`;
      out.push({ id: m.id, name: m.name, part: '이름', iso, want: `${nk}`, got: `'${s.name}' ${where}`,
        why: `배치표에 이름이 없고 비슷한 '${s.name}'(${where}, ${s.odd})가 있음 — 잘못 읽었을 수 있음`,
        sig: `${iso}|name|${m.id}|${s.name}|${s.part}|${s.pos}` });
    }
  }
  return out;
}

// ── 폰 화면 대조(12/14) ─────────────────────────────────────────────────────
//  ★왜 있나: 홈 대조는 서버가 '보낼' 내용만 본다. 폰에 옛 앱이 떠 있거나 폰이 새 소식을 못 받아 오면
//   서버는 맞는데 회원 화면은 틀리다. 그래서 켜 둔 폰이 30초마다 '지금 무엇을 그렸는지'를 알려 오고,
//   여기서 서버가 지금 보낼 내용과 맞춰 본다. 지금 켜 둔 폰(2분 안에 소식)만 본다 — 꺼 둔 폰은 다시 열 때 새로 받는다.
//  phones: Map(id → { at, build, shown:{ kind, iso, status, title } }) · viewOf(id) → resolvePrimary 결과
export function auditPhones(phones, members, { build = '', buildSince = 0, now = Date.now(), viewOf, openMs = 2 * 60 * 1000, oldGraceMs = 15 * 60 * 1000 } = {}) {
  const out = [];
  for (const m of members) {
    const p = phones && (phones.get ? phones.get(m.id) : phones[m.id]);
    if (!p || !p.at || now - p.at > openMs) continue;
    if (build && p.build !== build) {
      // 새 판본이 나온 지 15분이 넘었는데 아직 옛 판본이 켜져 있다(다시 볼 때 스스로 새로 여는데도).
      if (now - buildSince > oldGraceMs) {
        out.push({ id: m.id, name: m.name, part: '앱', iso: '', want: `앱 ${build}`, got: p.build ? `앱 ${p.build}` : '판본 모름(아주 옛 앱)',
          why: '폰에 옛 앱이 떠 있음 — 앱을 껐다 켜야 함', sig: `app|${m.id}|${p.build || '-'}|${build}` });
      }
      continue;   // 옛 앱이면 화면 비교는 뜻이 없다
    }
    const s = p.shown;
    if (!s || s.kind === 'duty') continue;   // 당번 화면은 순번 카드와 날짜 잣대가 달라 맞춰 보지 않는다
    let v = null; try { v = viewOf(m.id); } catch { v = null; }
    const srvCard = !!(v && v.base && !v.stale);
    const want = srvCard ? `${v.tISO || '날짜 모름'} ${v.base.status || ''}`.trim() : '빈 화면';
    const phoneCard = s.kind === 'card';
    const got = phoneCard ? `${s.iso || '날짜 모름'} ${s.status || ''}`.trim() : '빈 화면';
    if (want === got) continue;
    out.push({ id: m.id, name: m.name, part: '폰', iso: srvCard ? (v.tISO || '') : '', want: `서버 ${want}`,
      got: `폰 ${got}${s.title ? ` '${s.title}'` : ''}`, why: '폰 화면이 서버가 보내는 내용과 다름', sig: `phone|${m.id}|${want}|${got}` });
  }
  return out;
}
