// "○○님까지" 검사 — 이름도 부(9)도 가짜라 실제 장부를 건드리지 않는다.
import assert from 'node:assert';
const { untilView, untilNameIn, noteFromBoard, loadUntil, withUntil, saveUntil } = await import('../src/until.mjs');
const { planEdit } = await import('../src/tee-edits.mjs');
const N = ['가일이', '나일이', '다일이', '라일이', '마일이', '바일이', '사일이'];
const grid = (n) => Array.from({ length: n }, (_, i) => ({ pos: i + 1, time: `10:0${Math.floor(i / 2)}`, course: i % 2 ? 'IN' : 'OUT' }));
const d = { roster: N, teeGrid: grid(4), cutoffPosition: 4, teamCount: 4 };
let v = untilView(d, { name: '마일이', n: 1 });
assert.equal(v.cutoffPosition, 5); assert.equal(v.teamCount, 4);
assert.equal(v.teeGrid[0].alt, undefined); assert.equal(v.teeGrid[4].alt, undefined); assert.equal(v.teeGrid[4].time, '10:01');
assert.deepEqual([v.teeGrid[2].time, v.teeGrid[2].alt.time], ['10:00', '10:01']);
v = untilView(d, { name: '마일이', n: 0 }); assert.equal(v.cutoffPosition, 5); assert.equal(v.teamCount, 5); assert.equal(v.teeGrid.length, 4);
assert.equal(untilView(d, { name: '다일이', n: 1 }), d);
// 빠진 사람을 명단에서 빼면 저절로 풀린다
const gone = { ...d, roster: N.filter((x) => x !== '나일이') };
assert.equal(untilView(gone, { name: '마일이', n: 1 }), gone);
// 대바: 칸 주인으로 부른다
const sw = ['가일이', '나일이', '다일이', '라일이', '마일이(사일이)', '바일이', '사일이(마일이)'];
assert.equal(untilView({ ...d, roster: sw }, { name: '마일이', n: 1 }).cutoffPosition, 5);
// 글 읽기
assert.equal(untilNameIn('2부 4팀 1명조퇴 마일이님까지 스페아분들은 집대기잘해주세요', N), '마일이');
assert.equal(untilNameIn('인11시44분추가바일이님까지', N), '바일이');
assert.equal(untilNameIn('오늘 바일이까지 근무', N), '바일이');
assert.equal(untilNameIn('바일이님까지 대기해주세요', N), '');
assert.equal(untilNameIn('바일이님까지 신청 받았습니다', N), '');
// 사진 → 다음 사진
const iso = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
noteFromBoard({ iso, part: '9', id: '1', at: 10, text: '1명조퇴 마일이님까지', vp: d, prev: null });
assert.equal(withUntil(d, iso, '9').cutoffPosition, 5);
const d5 = { ...d, teeGrid: grid(5), cutoffPosition: 5, teamCount: 5 };
noteFromBoard({ iso, part: '9', id: '2', at: 20, text: '2부 5팀', vp: d5, prev: d });
assert.equal(loadUntil(iso, '9').name, '바일이'); assert.equal(withUntil(d5, iso, '9').cutoffPosition, 6);
noteFromBoard({ iso, part: '9', id: '1', at: 10, text: '1명조퇴 마일이님까지', vp: d, prev: d5 });
assert.equal(loadUntil(iso, '9').name, '바일이');   // 옛 글은 못 덮는다
noteFromBoard({ iso, part: '9', id: '3', at: 30, text: '2부 5팀', vp: { ...d5, roster: gone.roster }, prev: d5 });
assert.equal(loadUntil(iso, '9'), null);           // 빠진 사람이 새 줄에서 사라졌다
noteFromBoard({ iso, part: '9', id: '4', at: 40, text: '사일이님까지', vp: { ...d, roster: [...N.slice(0, 6), '아일이', '자일이', '사일이'] }, prev: null });
assert.equal(loadUntil(iso, '9'), null);           // 너무 멀면 안 적는다
// 팀 추가 글 — 빠진 사람 수만큼 '님까지'가 뒤에 있다
const e = { source: 'x', at: 1, keys: ['10:02|OUT'], drops: [], until: '바일이' };
assert.ok(planEdit(d, e, [], []).reason); assert.ok(!planEdit(d, { ...e, slack: 1 }, [], []).reason);
saveUntil(iso, '9', null);
console.log('untiltest 통과');
