// Synthetic records only. No live member records or writes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSwapSafety } from '../src/didi-daba-safety.mjs';

const iso = '2031-12-25';
const official = ['가가', '가나', '가다', '가라', '가마', '가바', '가사', '가아', '가자', '가차', '가카', '가타', '가파', '가하'];
function fixture() {
  const files = {
    'winter-leave-names.json': { list: [
      { name: '가나', from: '20311224', to: '20311225' },
      { name: '가다', from: '20311225', to: '20320102' },
    ] },
    'apply-posts.json': {},
    'rollcall-crew.json': { 20311224: { 가가: '휴무' }, 20311225: { 가라: '병가', 가마: '당번', 가바: '3부', 가가: '스페어' } },
    'provisional-board.json': { [iso]: {
      iso, offList: [{ name: '가사', reason: '휴무' }],
      parts: { 2: { cut: 1, roster: ['가아', '가자(가차)', '가카(찾근)', '가가'] } },
    } },
  };
  const deps = {
    official: [...official, '가하', '가하', 'x', '가 가'],
    retired: ['가파'],
    loadJSON: (key, fallback) => Object.hasOwn(files, key) ? files[key] : fallback,
    leaveCount: day => day === '20311225' ? 2 : 0,
    swapsOfDay: date => date === iso ? { 3: [{ name: '가 타', partner: '가차' }] } : {},
    readParts: () => ({ 1: { targetISO: '2031-12-24', crewDuty: { 가가: '휴가' } } }),
  };
  return { deps, files, check: (date = iso) => createSwapSafety(deps)(date) };
}

test('only unique eligible official names pass, no explanation or roster is returned', () => {
  const gate = fixture().check();
  assert.deepEqual([...official, 'x', '가 가', '없는', '가가(가나)', null].filter(gate.allows), ['가가']);
  assert.deepEqual(Object.keys(gate), ['allows']);
  assert.equal(JSON.stringify(gate), '{}');
});
test('only in take-work mode can a single untagged provisional worker be considered',()=>{
  const {deps,files}=fixture();
  const check=()=>createSwapSafety(deps)(iso,{takeWork:true});
  assert.ok(check().allows('가아'));
  assert.ok(!check().allows('가카'));
  files['provisional-board.json'][iso].parts[1]={cut:1,roster:['가아']};
  assert.ok(!check().allows('가아'));
});

test('look up only this date, handle year changes and inclusive end of leave', () => {
  const { check } = fixture();
  assert.equal(check('2032-01-02').allows('가다'), false);
  assert.equal(check('2032-01-03').allows('가다'), true);
  assert.equal(check('2031-12-26').allows('가타'), true);
  assert.equal(check('2031-12-26').allows('가사'), true);
  for (const bad of ['2031-02-29', '2031-2-28', '', null, ['2031-12-25']]) assert.equal(check(bad).allows('가가'), false);
});

test('each request sees updated official board duties and both sides of a self swap', () => {
  const { deps } = fixture();
  let swaps = {};
  let duty = '';
  deps.readParts = () => ({ 3: { targetISO: iso, crewDuty: { 가가: duty } } });
  deps.swapsOfDay = () => swaps;
  const check = createSwapSafety(deps);
  assert.equal(check(iso).allows('가가'), true);
  duty = '격리';
  assert.equal(check(iso).allows('가가'), false);
  duty = '';
  swaps = { 2: [{ name: '가타', partner: '가가' }] };
  assert.equal(check(iso).allows('가가'), false);
  assert.equal(check(iso).allows('가타'), false);
});

test('withhold names when data is unavailable, damaged or incomplete', () => {
  for (const file of Object.keys(fixture().files)) {
    const { files, check } = fixture();
    delete files[file];
    assert.equal(check().allows('가가'), false, file);
  }
  for (const mutate of [
    ({ files }) => files['winter-leave-names.json'].list.pop(),
    ({ files }) => { files['winter-leave-names.json'].list[0].to = '20310229'; },
    ({ files }) => { files['provisional-board.json'][iso].offList = {}; },
    ({ files }) => { files['apply-posts.json'].example = { p: { name: '가가', dates: [iso], acts: null } }; },
    ({ files }) => { files['rollcall-crew.json'][20311225] = null; },
    ({ deps }) => { deps.swapsOfDay = () => null; },
    ({ deps }) => { deps.readParts = () => { throw new Error('private'); }; },
    ({ deps }) => { deps.retired = null; },
  ]) {
    const f = fixture();
    mutate(f);
    assert.equal(f.check().allows('가가'), false);
  }
});

test('no winter file is needed outside winter unless leave is reported', () => {
  const { files, deps, check } = fixture();
  delete files['winter-leave-names.json'];
  assert.equal(check('2032-07-14').allows('가가'), true);
  deps.leaveCount = () => 1;
  assert.equal(check('2032-07-14').allows('가가'), false);
});
