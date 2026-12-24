// ★"○○님까지 근무" — 글에 적힌 마지막 근무자를 배치표 위에 얹는다(12/24 사용자 결정).
//
//  왜 있나: 12/24 "2부 24팀 1명조퇴 박선하님까지" · "인11시44분추가 서동환님까지". 사진 줄에는 조퇴한 사람이 그대로 있고
//   이름도 안 적혀, 팀 수로만 끊으면 실제로 일하는 마지막 사람이 스페어로 보였다.
//  규칙:
//   · '까지'에 적힌 사람은 그날 근무다. 배치표 사진이든 글만 있는 공지든 같다.
//   · 누가 빠졌는지는 지어내지 않는다. 가능한 티오프가 둘이면 빠른 시각을 앞세우고 늦은 시각을 alt 로 같이 싣는다.
//   · 저장된 판독(board-parts-store)은 사진 그대로 둔다. 여기서 만든 값은 '읽을 때' 얹는다 —
//     관리자가 조퇴한 사람을 명단에서 빼면 줄이 당겨져 이 보정은 저절로 할 일이 없어진다.
import { loadJSON, saveJSON } from './store.mjs';
import { occupant } from './tee-edits.mjs';

const FILE = 'until-notes.json';
const MAX_GAP = 4;   // 공지는 몇 칸씩 움직인다 — 더 멀면 오독으로 보고 사람에게 넘긴다
const owner = (c) => String(c || '').replace(/\(.*$/, '').replace(/\s/g, '');
const rosterOf = (d) => d.part3Roster || d.roster || [];
export const cutOfRaw = (d) => Number(d.cutLine) || Number(d.cutoffPosition) || Number(d.teamCount) || 0;

// 이름이 선 칸 — 칸 주인·대바로 선 사람 둘 다 보고 지금 근무선에 가까운 쪽(같으면 뒤쪽).
export function posNear(roster, name, cut) {
  let best = 0;
  roster.forEach((c, i) => {
    if (owner(c) !== name && occupant(c) !== name) return;
    const a = Math.abs(i + 1 - cut), b = Math.abs(best - cut);
    if (!best || a <= b) best = i + 1;
  });
  return best;
}

// 글에서 '까지'에 걸린 이름 — 명단에 있는 이름만, 마지막에 적힌 것. 대기·신청 얘기는 근무가 아니다.
export function untilNameIn(text, roster) {
  const t = String(text || '').replace(/\s+/g, ' ');
  let hit = '', at = -1;
  for (const n of new Set(rosterOf({ roster }).flatMap((c) => [owner(c), occupant(c)]).filter((x) => /^[가-힣]{2,4}$/.test(x)))) {
    const re = new RegExp(`${n}\\s*(?:\\([^)]*\\)\\s*)?(?:님|씨)?\\s*(?:순번\\s*)?까지(.{0,14})`, 'g');
    let m;
    while ((m = re.exec(t)) !== null) {
      if (/^(?:는|만)?\s*(?:집\s*)?(?:백?대기|스페어\s*(?:입|예|대기|$)|휴무|쉬|신청|접수|마감|반납|제출|당번|벌당)/.test(m[1])) continue;
      if (m.index > at) { at = m.index; hit = n; }
    }
  }
  return hit;
}

export function loadUntil(iso, part) { return (loadJSON(FILE, {}) || {})[`${iso}|${part}`] || null; }
export function saveUntil(iso, part, entry) {
  const all = loadJSON(FILE, {}) || {};
  for (const k of Object.keys(all)) if (k.split('|')[0] < new Date(Date.now() - 3 * 864e5).toISOString().slice(0, 10)) delete all[k];
  if (entry) all[`${iso}|${part}`] = entry; else delete all[`${iso}|${part}`];
  saveJSON(FILE, all);
}

// 저장된 판(또는 판독 결과) + 공지 → 지금 화면·카드가 볼 판. 바꿀 게 없으면 받은 것을 그대로 돌려준다.
export function untilView(d, entry) {
  if (!d || !entry || !entry.name) return d;
  const roster = rosterOf(d), C = cutOfRaw(d);
  if (!roster.length || !C) return d;
  const P = posNear(roster, entry.name, C);
  if (P <= C || P - C > MAX_GAP) return d;
  const L = Math.min(Number(entry.n) || 0, P - C);          // 줄에 남아 있는 '빠진 사람' 수
  let teeGrid = d.teeGrid || [];
  if (L) {
    const by = new Map(teeGrid.map((g) => [Number(g.pos), g]));
    teeGrid = [];
    for (let i = 1; i <= C + L; i++) {
      const a = by.get(Math.max(1, i - L)), b = by.get(Math.min(C, i));
      if (!a || !b) continue;                               // 못 읽은 칸이 끼면 시각을 비운다
      const g = { ...a, pos: i };
      if (a.time !== b.time || a.course !== b.course) g.alt = { time: b.time, course: b.course || '' };
      teeGrid.push(g);
    }
  }
  return { ...d, teeGrid, cutLine: 0, cutoffPosition: P, cutoffName: occupant(roster[P - 1]),
    teamCount: C + (P - C - L), leaveGap: { n: L, more: P - C - L, until: entry.name } };
}
export const withUntil = (d, iso, part) => {
  try { return iso ? untilView(d, loadUntil(iso, String(part))) : d; } catch (e) { console.error('[님까지 얹기 오류]', e.message); return d; }
};
// 회원 카드 계산용 — 카드 쪽은 '공지로 온 근무선'으로 알아듣게 표식을 같이 준다.
export function untilVerdict(vp, iso, part) {
  const v = withUntil(vp, iso, part);
  if (v === vp) return vp;
  return { ...v, teamCount: v.cutoffPosition, cutoffAnnounced: true };
}

// 배치표 사진 글을 읽었을 때 장부를 맞춘다. prev = 저장돼 있던 그날 그 부(없으면 null).
//  돌려주는 값: { gap, name, pos, cut, fresh, far }
export function noteFromBoard({ iso, part, id, at, text, vp, prev }) {
  const roster = rosterOf(vp), C = cutOfRaw(vp), old = loadUntil(iso, part);
  if (!roster.length || !C || (old && at < old.at)) return null;
  const name = untilNameIn(text, roster);
  if (name) {
    const P = posNear(roster, name, C), gap = Math.max(0, P - C);
    if (gap > MAX_GAP) { if (old && old.src !== id) saveUntil(iso, part, null); return { gap, name, pos: P, cut: C, far: true }; }
    //  사진의 팀 수·티오프는 이미 그 사진의 것이다 — 남는 사람 수는 줄에 남은 '빠진 사람' 수다.
    saveUntil(iso, part, { name, n: gap, at, src: id });
    return { gap, name, pos: P, cut: C, fresh: !old || old.src !== id || old.name !== name };
  }
  if (old && old.src !== id) {
    // 새 사진에 '까지'가 없다 — 빠진 사람이 새 줄에도 그대로면 이어 간다. 명단이 바뀌었으면 내려놓는다.
    const n = Number(old.n) || 0;
    const line = prev ? rosterOf(prev).slice(0, posNear(rosterOf(prev), old.name, cutOfRaw(prev))).map(owner).filter(Boolean) : [];
    const here = new Set(roster.map(owner));
    const next = n && line.length && line.every((x) => here.has(x)) && roster[C + n - 1];
    saveUntil(iso, part, next ? { name: owner(next), n, at, src: id } : null);
  }
  return null;
}
