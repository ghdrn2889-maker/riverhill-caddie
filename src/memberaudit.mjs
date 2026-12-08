// 회원 카드 전원 대조 — 배치표가 말하는 것과 회원 카드가 말하는 것이 같은가.
//
//  ★왜 있나(2026-12-08): 연승준·홍준표·장성원 카드가 어제 순번을 물려받아 틀렸는데, 본인이 폰을 보여주기
//   전까지 아무도 몰랐다. 김홍구(1번) 화면만 사람 눈이 매일 봤기 때문이다. 사람 눈 대신 기계가 매번
//   '전원'(1번 포함)을 같은 잣대로 본다 — 차별 없이(사용자 원칙).
//  ★판독 코드(judge.mjs)를 쓰지 않는다. 같은 코드로 검사하면 그 코드의 실수를 못 잡는다.
//   배치표 기록(명단·확정선·티오프)만 보고 '이 사람은 몇 번, 근무인가 대기인가, 몇 시인가'를 따로 센다.
//  ★고치지 않는다. 어긋남을 찾아 관리자에게 알린다. 잠깐 어긋나는 순간(반영 도중)을 경보로 만들지 않으려고
//   같은 어긋남이 두 번 연속(3분 이상 간격) 보일 때만 알린다.

const TAG = /^(찾근|조출|후출|정출|선발|당번|프리|벌당|배치|콜|정근|중복|휴무|휴가|병가|연차|반차|월차|격리|\d.*)$/;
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
