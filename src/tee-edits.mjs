// 당일 팀 변동을 판독값과 분리해 재생한다. 파일·알림·모델 호출 없이 후보를 만들고,
// 공지를 받을 때 직전 표로 계산한 예상값과 저장 직전 결과를 각각 검증한다.
import { createHash } from 'node:crypto';

const TAG = /^(찾근|조출|프조|포조|당조|포찾|당찾|후출|정출|선발|당번|프리|벌당|배치|콜|정근|휴무|휴가|병가|연차|월차|반차|격리|마감|54h?|[\d,.]+)$/;
const owner = c => String(c || '').replace(/\(.*$/, '').replace(/\s/g, '');
export function occupant(c) {
  const tag = String(c || '').match(/\(([^)]*)\)/)?.[1].trim();
  return tag && /^[가-힣]{2,4}$/.test(tag) && !TAG.test(tag) ? tag : owner(c);
}
const early = c => /\(\s*조출\s*\)/.test(c);
const hash = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const validKey = /^(?:[01]\d|2[0-3]):[0-5]\d\|(OUT|IN)$/;
export const teeCompare = (a, b) => a.slice(0,5).localeCompare(b.slice(0,5)) || Number(b.endsWith('OUT')) - Number(a.endsWith('OUT'));
const keyOf = t => String(t?.time || '').trim().padStart(5, '0') + '|' + String(t?.course || '').trim().toUpperCase();
const keysOf = d => (d.teeGrid || []).map(keyOf).sort(teeCompare);
const rosterOf = d => d.part3Roster || d.roster || [];
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const order = d => hash(rosterOf(d).map(owner)); // 대바 댓글로 점유자가 바뀌어도 원래 자리 주인을 기준으로 대조
const bad = reason => ({ reason });

// 같은 근무일에 빈틈없는 판이 있으면 티오프가 빠진 사진으로 덮지 않는다.
// 처음 받은 표 · 다른 날짜 · 일부러 비운 OUT/IN 반대쪽은 이 검사의 대상이 아니다.
export function missingAssigned(before, value) {
  if (!before || before.rosterReliable === false || shape(before)) return '';
  const cut = Number(value.cutoffPosition) || Number(value.teamCount);
  if (!(cut > 0) || !Number.isInteger(cut)) return '';
  const good = new Set((value.teeGrid || []).filter(t => /^(?:[01]?\d|2[0-3]):[0-5]\d$/.test(t?.time))
    .map(t => Number(t.pos)).filter(p => p >= 1 && p <= cut && Number.isInteger(p)));
  return good.size < cut ? '확정 ' + cut + '팀 중 ' + (cut - good.size) + '팀의 티오프가 비었습니다' : '';
}

function shape(d) {
  const keys = keysOf(d), n = keys.length, roster = rosterOf(d);
  if (!n || (Number(d.cutoffPosition) || Number(d.teamCount)) !== n ||
      (Number(d.teamCount) > 0 && Number(d.teamCount) !== n)) return '팀 수·티오프 수·확정선이 다릅니다';
  if (keys.some(k => !validKey.test(k)) || new Set(keys).size !== n) return '티오프 시각·코스가 불분명하거나 중복됩니다';
  const positions = new Set(d.teeGrid.map(t => Number(t.pos)));
  if (!keys.every((_, i) => positions.has(i + 1))) return '티오프 순번이 빠지거나 겹칩니다';
  const workers = roster.slice(0, n).map(occupant);
  if (workers.length !== n || workers.includes('')) return '근무 줄에 빈자리가 있습니다';
  if (new Set(workers).size !== n || new Set(roster.slice(0, n).map(owner)).size !== n) return '근무 줄에 같은 사람이 두 번 나옵니다';
  return '';
}

function takeNext(next, roster, need) {
  const here = new Set(roster.map(occupant)), cells = [];
  for (const c of next || []) {
    if (cells.length >= need) break;
    const o = occupant(c);
    if (!o || here.has(o) || /\(\s*(?:\d|54|당번|벌당)/.test(c)) continue;
    cells.push(c);
    here.add(o);
  }
  return cells;
}

function step(d, edit, next) {
  const problem = shape(d);
  if (problem) return bad(problem);
  const grid = keysOf(d), have = new Set(grid);
  const add = [...new Set(edit.keys || [])].filter(k => !have.has(k));
  const drop = new Set((edit.drops || []).filter(k => have.has(k)));
  if (!add.length && !drop.size) return { value: d, moved: [] };
  const keys = [...grid.filter(k => !drop.has(k)), ...add].sort(teeCompare);
  if (!keys.length || keys.some(k => !validKey.test(k))) return bad('변경 뒤 티오프 칸을 확인할 수 없습니다');
  const roster = rosterOf(d), cut = grid.length - drop.size;
  // 취소는 맨 끝에서부터 스페어로 내려간다. 빈 스페어를 압축하면 지정한 순번까지 바뀐다.
  const work = roster.slice(0, cut), rest = roster.slice(cut);
  const incoming = rest.slice(0, add.length);
  if (incoming.some(c => !occupant(c))) return bad('근무로 올라올 스페어 순번이 비었습니다');
  const moved = takeNext(next, roster, add.length - incoming.length);
  incoming.push(...moved);
  if (incoming.length !== add.length) return bad('추가 팀에 들어갈 스페어와 다음 부 인원을 확인할 수 없습니다');
  let at = work.length;
  while (at && early(work[at - 1])) at--;
  const line = [...work.slice(0, at), ...incoming, ...work.slice(at), ...rest.slice(add.length)];
  const value = { ...d, part3Roster: line, _relAdjusted: true,
    teeGrid: keys.map((k, i) => ({ pos: i + 1, time: k.slice(0, 5), course: k.slice(6) })),
    teeTimes: [...new Set([...(d.teeTimes || []), ...keys.map(k => k.slice(0,5))])].sort(),
    teamCount: keys.length, cutoffPosition: keys.length, cutoffName: occupant(line[keys.length - 1]) };
  if (d.cutLine != null) value.cutLine = keys.length;
  const error = shape(value);
  if (error) return bad(error);
  return { value, moved, promoted: incoming, last: at + incoming.length };
}

// 번호 지정 대바는 숫자를 임의로 옮기지 않는다. 바뀐 자리만 보류해 운영자가 확인하게 한다.
function checkSwaps(before, after, swaps) {
  for (const swap of swaps || []) {
    for (const pos of [Number(swap.from), Number(swap.to)]) {
      if (!(pos > 0)) continue; // 순번 밖 대바
      const prior = owner(rosterOf(before)[pos - 1]);
      if (!prior || prior !== owner(rosterOf(after)[pos - 1])) return pos + '번의 자리 주인이 앱 대바 기록과 달라집니다';
    }
  }
  return '';
}

function untilMatches(cell, name) {
  return !!name && (owner(cell) === name || occupant(cell) === name);
}

export function planEdit(before, edit, next, swaps) {
  const result = step(before, edit, next);
  if (result.reason) return result;
  if (!result.promoted) return bad('이미 반영된 칸입니다');
  const { value, last } = result;
  const error = checkSwaps(before, value, swaps);
  if (error) return bad(error);
  const untilPos = last + (Number(edit.slack) || 0);   // 조퇴한 사람이 줄에 남아 있으면 그만큼 뒤
  if (edit.until && !untilMatches(rosterOf(value)[untilPos - 1], edit.until)) return bad('공지의 ‘님까지’와 새 근무자가 다릅니다');
  return { ...result, event: { ...edit, before: keysOf(before), after: keysOf(value),
    beforeOrder: order(before), afterOrder: order(value), fromNext: result.moved.length, untilPos: edit.until ? untilPos : 0 } };
}

function checkEvent(d, event) {
  if (!same(keysOf(d), event.after)) return '공지와 보정한 티오프 칸이 다릅니다';
  if (d.teeGrid.some(t => event.after[Number(t.pos) - 1] !== keyOf(t))) return '보정한 순번별 티오프가 맞지 않습니다';
  if (order(d) !== event.afterOrder) return '직전 표에서 예상한 자리 주인 순서와 다릅니다';
  if (event.until && !untilMatches(rosterOf(d)[event.untilPos - 1], event.until)) return '공지의 ‘님까지’와 보정한 근무자가 다릅니다';
  return '';
}

export function verifyEdit(value, log, before, swaps) {
  const error = shape(value);
  if (error) return error;
  const last = log?.events?.at(-1);
  if (last) {
    const mismatch = checkEvent(value, last);
    if (mismatch) return mismatch;
  }
  if (before) return checkSwaps(before, value, swaps);
  return '';
}

export function replayEdits(d, log, next = []) {
  const events = log?.events || [];
  if (!events.length) {
    // 도입 전 기록은 원문에 남은 ‘님까지’ 단서를 사용한다.
    const result = step(d, log, next);
    if (result.reason) return result;
    const until = log.until || String(log.msg || '').match(/([가-힣]{2,4})\s*님\s*까지/)?.[1];
    if (until && log.keys?.length && !log.drops?.length) {
      const r = rosterOf(result.value);
      let end = result.last || result.value.cutoffPosition;
      if (!result.last) while (end && early(r[end - 1])) end--;
      if (!untilMatches(r[end - 1], until)) return bad('기존 공지의 ‘님까지’와 새 근무자가 다릅니다');
    }
    return result;
  }
  let value = d, start = 0;
  const moved = [];
  // 같은 사진/재시작, 이미 일부 반영된 수정본, 추가 후 취소로 원상복구된 경우를 구분한다.
  for (let i = events.length - 1; i >= 0; i--) {
    if (!checkEvent(value, events[i])) { start = i + 1; break; }
  }
  if (!start && log.legacy) {
    const prior = step(value, log.legacy, next);
    if (prior.reason) return prior;
    value = prior.value;
    moved.push(...prior.moved);
  }
  for (const e of events.slice(start)) {
    if (!same(keysOf(value), e.before) || order(value) !== e.beforeOrder)
      return bad('공지 직전 표와 재판독한 티오프 또는 자리 순서가 다릅니다');
    const result = step(value, e, next);
    if (result.reason) return result;
    value = result.value;
    moved.push(...result.moved);
    const error = checkEvent(value, e);
    if (error) return bad(error);
  }
  const reason = verifyEdit(value, log);
  return reason ? bad(reason) : { value, moved };
}

// 같은 글 재전송, 뒤늦게 도착한 옛 공지, 직전 변동을 반영하기 전의 다음 공지를 구분한다.
export function queueEdit(prev, d, change, next, swaps) {
  const { source, at, articleId, msg, keys, drops, until, slack } = change;
  if (prev && source && prev.events?.some(e => e.source === source)) return bad('이미 처리한 공지입니다');
  if (prev && prev.at > at) return bad('더 최근 팀 변동이 먼저 등록되었습니다');
  if (prev && prev.articleId && prev.articleId !== articleId) return bad('앞선 변동의 기준 배치표가 다릅니다');
  let base = d;
  if (prev) {
    const pending = replayEdits(d, prev, next);
    if (pending.reason) return pending;
    base = pending.value;
  }
  if (keys.some(k => keysOf(base).includes(k)) || drops.some(k => !keysOf(base).includes(k)))
    return bad('앞선 공지와 칸이 겹칩니다');
  const result = planEdit(base, { source, at, keys, drops, until, ...(slack ? { slack } : {}) }, next, swaps);
  if (result.reason) return result;
  const legacy = prev?.events?.length ? prev.legacy : prev && { keys: prev.keys || [], drops: prev.drops || [] };
  const add = [...new Set([...(prev?.keys || []), ...keys])].filter(k => !drops.includes(k));
  const remove = [...new Set([...(prev?.drops || []), ...drops])].filter(k => !keys.includes(k));
  return { ...result, log: { at, articleId, msg, n: add.length, keys: add, drops: remove,
    ...(legacy ? { legacy } : {}), events: [...(prev?.events || []), result.event] } };
}

// 1부 스페어가 모자란 경우 같은 판의 2부에서도 동일한 칸을 정확히 한 번 뺀다.
export function giveCells(d, moved) {
  const line = rosterOf(d).slice();
  for (const c of moved) {
    const i = line.findIndex(x => owner(x) === owner(c) && occupant(x) === occupant(c));
    if (i < 0 || line.filter(x => owner(x) === owner(c)).length !== 1) return bad('다음 부에서 이동할 자리를 하나로 확인할 수 없습니다');
    line.splice(i, 1);
  }
  const cut = Number(d.cutoffPosition) || Number(d.teamCount) || 0;
  const value = { ...d, part3Roster: line, _relAdjusted: true,
    dabaLeft: [...new Set([...(d.dabaLeft || []), ...moved.map(occupant)])],
    cutoffName: occupant(line[cut - 1]) };
  const reason = shape(value);
  return reason ? bad(reason) : { value };
}
