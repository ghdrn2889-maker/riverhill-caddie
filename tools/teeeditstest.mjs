// 새 사진을 받거나 회원에게 푸시하지 않는다. 실제 서버 함수는 메모리 저장소로 격리해 실행한다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { missingAssigned, occupant, queueEdit, giveCells, replayEdits, verifyEdit } from '../src/tee-edits.mjs';

const src = readFileSync(new URL('../src/server.mjs', import.meta.url), 'utf8').replaceAll('\r', '');
const fn = name => {
  const i = src.indexOf('function ' + name + '(');
  assert(i >= 0);
  return src.slice(i, src.indexOf('\n}', i) + 2);
};
const iso = '2026-12-23';
const key = iso + '|2';
const slot = '12:19|OUT';
const change = { source: '102', at: 2, articleId: '101', keys: [slot], drops: [], until: 'P16' };
const swaps = [{ from: 7, to: 0 }, { from: 0, to: 7 }];
const full = { id: '101', writeDate: 1 };
const base = () => {
  const keys = '10:06OUT 10:41OUT 10:55IN 11:02OUT 11:02IN 11:09OUT 11:09IN 11:16OUT 11:16IN 11:23OUT 11:23IN 11:37IN 11:44OUT 11:58OUT 12:05IN'.split(' ');
  const part3Roster = Array.from({ length: 46 }, (_, i) => 'P' + (i + 1) + (i < 2 ? '(조출)' : i < 6 ? '(포찾)' : ''));
  return { part3Roster, teamCount: 15, cutoffPosition: 15, cutLine: 15, boardNo: {}, rosterReliable: true,
    teeGrid: keys.map((k, i) => ({ pos: i + 1, time: k.slice(0, 5), course: k.slice(5) })) };
};
const stored = ({ part3Roster, ...d }) => ({ ...d, roster: part3Roster, _targetISO: iso, _articleId: full.id });
const setup = (d = base(), initial = {}, edits = swaps) => {
  const issues = [], notices = [], reads = [], store = { articleId: full.id, parts: { 2: stored(d) } };
  let logs = structuredClone(initial);
  const env = { withUntil: d => d, saveUntil() {}, missingAssigned, _occOf: occupant, queueEdit, giveCells, replayEdits, verifyEdit,
    REL_ADDS_FILE: '', _kstISO: () => iso, revisionDay: () => iso, _pad5: x => x,
    _NUMK: { 한: 1, 두: 2, 세: 3 }, _relAddTold: new Set(), isAuthoritativeBoard: v => v.rosterReliable,
    loadJSON: () => structuredClone(logs), saveJSON: (_, x) => { logs = structuredClone(x); },
    loadBoardPartsStore: () => structuredClone(store), swapsFor: () => edits,
    console: { warn() {}, log() {}, error(...args) { throw Error(args.join(' ')); } },
    broadcastOps: async x => { notices.push(x); }, raiseBoardIssue: x => issues.push(x),
    runDabaFor: async x => reads.push(x) };
  const api = Function(...Object.keys(env), [fn('_rebuildBoardNo'), fn('applyRelAdds'), fn('retireRelAdds'), fn('parseTeeEdit'),
    'async ' + fn('noteTeeEdit'), 'return {applyRelAdds, retireRelAdds, parseTeeEdit, noteTeeEdit};'].join('\n'))(...Object.values(env));
  return { store, notices, issues, reads, log: () => logs, apply: (v, f = full, opts = {}) => api.applyRelAdds(iso, '2', v, f, null, opts), ...api };
};
let count = 0;
async function test(name, run) {
  try { await run(); count++; } catch (e) { console.error(name); throw e; }
}

await test('12/23 공지 → 보정 → 재시작 → 같은 글 재수신', async () => {
  const h = setup(), txt = '아웃 12시19분 추가';
  const notice = { id: '102', writeDate: 2 };
  const ed = { ...h.parseTeeEdit(txt), until: 'P16' };
  await h.noteTeeEdit(notice, ed, txt);
  assert.equal(h.reads.length, 1);
  const log = h.log();
  assert.equal(log[key].events[0].source, '102');
  const v = base();
  assert.equal(h.apply(v), true);
  assert.deepEqual(v.part3Roster, base().part3Roster);
  assert.deepEqual(v.teeGrid[6], { pos: 7, time: '11:09', course: 'IN' });
  assert.equal(v.boardNo.P7, 7);
  assert.equal(v.boardNo.P16, 16);
  assert.equal(v.teeGrid.at(-1).time, '12:19');
  assert.equal(v.cutLine, 16);
  assert.equal(v.cutoffName, 'P16');
  const after = structuredClone(v);
  const restarted = setup(v, log);
  assert.equal(restarted.apply(v), true);
  assert.deepEqual(v, after);
  const fresh = base();
  assert.equal(restarted.apply(fresh), true);
  assert.deepEqual(fresh, after);
  await restarted.noteTeeEdit(notice, ed, txt);
  assert.equal(restarted.reads.length, 0);
  assert.deepEqual(restarted.log(), log);
  assert.deepEqual(h.issues, []);
});

for (const loc of ['앞','가운데','끝','없음','표시만','앞뒤']) {
  for (const action of ['추가','취소','추가취소','취소추가']) {
    for (const partner of [true, false]) {
      await test([loc, action, partner].join('/'), () => {
        const d = base();
        const line = d.part3Roster;
        line[0] = 'P1'; line[1] = 'P2';
        if (loc.includes('앞')) { line[0] += '(조출)'; line[1] += '(조출)'; }
        if (loc === '가운데') line[7] += '(조출)';
        if (loc === '표시만') line[14] += '(포조)';
        const tail = loc === '끝' || loc === '앞뒤';
        if (tail) { line[13] += '(조출)'; line[14] += '(조출)'; }
        if (partner) line[6] += '(대타인)';
        const before = structuredClone(d);
        let v = d, log;
        for (const [i, word] of action.match(/추가|취소/g).entries()) {
          const add = word === '추가';
          const ed = { ...change, at: i + 2, source: String(102 + i), keys: add ? [slot] : [],
            drops: add ? [] : ['11:02|OUT'], until: '' };
          const planned = queueEdit(log, v, ed, [], swaps);
          assert.ifError(planned.reason);
          log = JSON.parse(JSON.stringify(planned.log));
          const result = replayEdits(d, log);
          assert.ifError(result.reason);
          v = result.value;
          assert.deepEqual(v.part3Roster, planned.value.part3Roster);
          assert.equal(v.part3Roster[6], line[6]);
          assert.deepEqual([...v.part3Roster].sort(), [...line].sort());
          assert.equal(v.teeGrid.length, v.teamCount);
          assert.equal(v.cutoffPosition, v.teamCount);
          if (i === 0 && add) assert.equal(v.part3Roster[tail ? 13 : 15], 'P16');
          if (i === 0 && !add) assert.equal(v.part3Roster[14], line[14]);
          assert.equal(verifyEdit(v, log, before, swaps), '');
          assert.deepEqual(replayEdits(v, log).value, v);
        }
        assert.deepEqual(d, before);
      });
    }
  }
}

const expected = queueEdit(null, base(), change).log;
for (const [why, mutate] of Object.entries({
  '전원 밀림': d => d.part3Roster.unshift(d.part3Roster.splice(15,1)[0]),
  '빈 스페어': d => { d.part3Roster[15] = ''; },
  '티오프 구멍': d => { d.teeGrid[4].pos = 6; },
  '빈 코스': d => { d.teeGrid[5].course = ''; },
  '시각 중복': d => { d.teeGrid[4].course = 'OUT'; },
  '근무자 중복': d => { d.part3Roster[6] = d.part3Roster[7]; },
  '대바 중복': d => { d.part3Roster[6] += '(대타인)'; d.part3Roster[7] += '(대타인)'; },
  '확정선 불일치': d => { d.cutoffPosition = 14; },
  '인원 누락': d => { d.part3Roster.pop(); },
  '다른 사진의 칸': d => { d.teeGrid[0].time = '09:52'; },
})) await test(why, () => {
  const h = setup(base(), { [key]: expected }), v = base();
  mutate(v);
  const before = structuredClone(v);
  assert.equal(h.apply(v), false);
  assert.deepEqual(v, before);
  assert.equal(h.issues.length, 1);
  assert.equal(h.issues[0].kind, 'tee_edit_hold');
  assert.equal(h.issues[0].articleId, '101');
});


await test('직접 고친 대바 자리 이동 차단과 조출 직전 합류', () => {
  const d = base();
  d.part3Roster[14] = 'P15(조출)';
  d.part3Roster[15] = 'P16(대타인)';
  const planned = queueEdit(null, d, { ...change, until: '대타인' }, [], swaps);
  assert.ifError(planned.reason);
  assert.equal(planned.value.part3Roster[14], 'P16(대타인)');
  assert.equal(planned.value.part3Roster[15], 'P15(조출)');
  assert.match(queueEdit(null, d, change, [], [{ from: 15, to: 0 }]).reason, /대바/);
  assert.match(queueEdit(null, d, change, [], [{ from: 0, to: 16 }]).reason, /대바/);
  const h = setup(d, { [key]: planned.log }, [{ from: 0, to: 15 }]);
  assert.equal(h.apply(d), false);
  assert.equal(d.teamCount, 15);
});
await test('같은 주인에 새 대바 댓글 허용, 공지와 다른 사람이 들어서면 보류', () => {
  const d = base();
  d.part3Roster[6] += '(대타인)';
  assert.equal(replayEdits(d, expected).value.part3Roster[6], 'P7(대타인)');
  d.part3Roster[15] += '(새사람)';
  const log = queueEdit(null, d, { ...change, until: '새사람' }).log;
  assert.match(replayEdits(base(), log).reason, /님까지/);
  assert.match(queueEdit(null, d, { ...change, until: 'P17' }).reason, /님까지/);
});
await test('이미 완성된 표에서 순번별 티오프가 뒤바뀌면 보류', () => {
  const d = replayEdits(base(), expected).value;
  [d.teeGrid[5].pos, d.teeGrid[6].pos] = [7, 6];
  assert.ok(replayEdits(d, expected).reason);
});
await test('기존 보정 파일 호환과 옛 공지의 이름 검산', () => {
  const d = base();
  d.part3Roster[15] = '가나다';
  assert.equal(replayEdits(d, { keys: [slot], msg: '추가 가나다님까지' }).value.cutoffName, '가나다');
  assert.ok(replayEdits(d, { keys: [slot], msg: '추가 마바사님까지' }).reason);
  const legacy = { keys: [slot], drops: [], articleId: '101', at: 1 };
  const later = queueEdit(legacy, d, { ...change, keys: ['12:26|IN'], until: 'P17' });
  assert.ifError(later.reason);
  assert.equal(replayEdits(d, later.log).value.teamCount, 17);
});
await test('삭제·복구·뒤늦은 공지·재전송', () => {
  const d = base();
  const cancel = queueEdit(expected, d, { ...change, source: '103', at: 3, keys: [], drops: [slot], until: '' });
  assert.ifError(cancel.reason);
  assert.equal(replayEdits(d, cancel.log).value.teamCount, 15);
  assert.match(queueEdit(cancel.log, d, change).reason, /이미/);
  assert.match(queueEdit(cancel.log, d, { ...change, source: '100', at: 1 }).reason, /최근/);
  const recovery = queueEdit(cancel.log, d, { ...change, source: '104', at: 4 });
  assert.ifError(recovery.reason);
  assert.equal(replayEdits(d, recovery.log).value.teamCount, 16);
});
await test('한 번에 두 팀, 빈 스페어를 복제하지 않는다', () => {
  const d = base();
  const ed = { ...change, keys: ['12:19|IN',slot], until: 'P17' };
  const result = queueEdit(null, d, ed);
  assert.ifError(result.reason);
  assert.deepEqual(result.value.teeGrid.slice(-2).map(t => t.course), ['OUT','IN']);
  d.part3Roster[15] = '';
  assert.ok(queueEdit(null, d, ed).reason);
});
await test('1부 스페어 부족시 다음 부의 다부·당번을 빼고 대바 칸째 이동', () => {
  const d = base();
  d.part3Roster.length = 15;
  const next = base();
  next.part3Roster = ['가나다(1,2)','마바사(당번)','원주인(대타인)', ...next.part3Roster.map(c => 'B' + c)];
  const ed = { ...change, until: '원주인' };
  assert.ok(queueEdit(null, d, ed).reason);
  const planned = queueEdit(null, d, ed, next.part3Roster);
  assert.ifError(planned.reason);
  const r = replayEdits(d, planned.log, next.part3Roster);
  assert.deepEqual(r.moved, ['원주인(대타인)']);
  const donor = giveCells(next, r.moved);
  assert.ifError(donor.reason);
  assert.equal(donor.value.part3Roster[2], 'BP1(조출)');
  assert.deepEqual(donor.value.dabaLeft, ['대타인']);
  const firstLog = { [iso + '|1']: planned.log };
  const h = setup(next, firstLog, []);
  h.store.parts[1] = stored(d);
  const fresh = { 1: stored(d), 2: stored(next) };
  assert.equal(h.applyRelAdds(iso, '1', d, full, fresh), true);
  assert.equal(h.applyRelAdds(iso, '2', next, full, fresh), true);
  assert.equal(d.part3Roster[15], '원주인(대타인)');
  assert.equal(next.part3Roster.includes('원주인(대타인)'), false);
});
await test('새 글과 같은 글의 수정사진은 저장 확인 후에만 앞선 보정 해제', () => {
  for (const [article, opts] of [[{id: '103', writeDate: 3}, {}], [full, {replacedPhoto: true}]]) {
    const h = setup(base(), { [key]: expected });
    const d = base();
    assert.equal(h.apply(d, article, opts), true);
    assert.equal(d.teamCount, 15);
    h.retireRelAdds(iso, '2', article, opts, d, null);
    assert.ok(h.log()[key]);
    h.retireRelAdds(iso, '2', article, opts, d, { parts: { 2: { _articleId: article.id } } });
    assert.equal(h.log()[key], undefined);
  }
});
await test('같은 날 정상표가 있을 때만 티오프 누락 사진 보류', () => {
  const h = setup(), v = base(), photo = { ...full, images: ['fixture'] };
  v.teeGrid.splice(3, 4);
  assert.equal(h.apply(v, photo), false);
  assert.match(h.issues[0].note, /4팀/);
  assert.equal(h.apply(base(), photo), true);
  h.store.parts[2]._targetISO = '2026-12-22';
  assert.equal(h.apply(v, photo), true);
  delete h.store.parts[2];
  assert.equal(h.apply(v, photo), true);
});
await test('모호한 공지, 다음 부 부족, 중복 공지로 재판독이나 회원 변경을 요청하지 않음', async () => {
  const h = setup();
  for (const txt of ['11시02분 캔슬', '아웃 11시02분 취소 인 12시19분 추가']) {
    await h.noteTeeEdit({ id: '104', writeDate: 4 }, h.parseTeeEdit(txt), txt);
  }
  assert.deepEqual(h.log(), {});
  assert.equal(h.reads.length, 0);
  assert.equal(h.notices.length, 2);
});

await test('바로 연속해서 추가 후 취소하면 직전 공지로 코스와 총원 계산', async () => {
  const h = setup();
  const add = '아웃 12시19분 추가', drop = '12시19분 캔슬 2부15팀입니다';
  await h.noteTeeEdit({ id: '102', writeDate: 2 }, h.parseTeeEdit(add), add);
  await h.noteTeeEdit({ id: '103', writeDate: 3 }, h.parseTeeEdit(drop), drop);
  assert.equal(h.log()[key].events.length, 2);
  const d = base();
  assert.equal(h.apply(d), true);
  assert.deepEqual(d, base());
});
await test('옛 글과 중복 시각을 새 칸으로 세지 않는다', async () => {
  const h = setup(), txt = '아웃 12시19분 추가 아웃 12시19분 추가';
  await h.noteTeeEdit({ id: '102', writeDate: 2 }, h.parseTeeEdit(txt), txt);
  assert.equal(h.reads.length, 0);
  assert.equal(h.log()[key], undefined);
  h.store.article = { writeDate: 4 };
  const old = '아웃 12시19분 추가';
  await h.noteTeeEdit({ id: '103', writeDate: 3 }, h.parseTeeEdit(old), old);
  assert.equal(h.log()[key], undefined);
});
await test('기존 형식의 실제 순번·대바·공지와 재시작 시의 동일성', () => {
  const d = base();
  d.part3Roster[15] = '새인원';
  const h = setup(d, { [key]: { at: 2, articleId: '101', keys: [slot], drops: [], msg: '12시19분 추가 새인원님까지' } });
  const input = structuredClone(d);
  assert.equal(h.apply(input, { ...full, images: ['fixture'] }), true);
  const ready = structuredClone(input);
  h.store.parts[2] = stored(ready);
  assert.equal(h.apply(input, { ...full, images: ['fixture'] }), true);
  assert.deepEqual(input, ready);
  assert.deepEqual(input.part3Roster, d.part3Roster);
  assert.equal(input.cutoffName, '새인원');
  assert.equal(input.teeGrid[6].time, '11:09');
  assert.equal(input.teeGrid.length, 16);
});
console.log(count + '건 통과');
