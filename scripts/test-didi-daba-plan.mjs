import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { sparePlan } from '../src/didi-daba-plan.mjs';

// Execute only the calculator functions, with synthetic J and no localStorage overrides.
const src = readFileSync(new URL('../public/fc.js', import.meta.url), 'utf8');
const start = src.indexOf('var PG ='), end = src.indexOf('function plPeople(', start);
assert.ok(start >= 0 && end > start);
const calculator = src.slice(start,end) + '\nplanChain';
const names = [...'가나다라마바사아자차카타파하거너더러머버서어저처커터퍼허'].map(c => '모의' + c);
const first = '2027-01-01', second = '2027-01-02';
const day = (iso, n, m = 0, extra = {}) => ({
  iso, frame: '겨울', teams: { 1:{pred:n,booked:n+1}, 2:{pred:m,booked:m} }, ...extra
});
const forecast = (...days) => ({
  ring:{from:first,names}, days:[{iso:'2026-12-31',isBoard:true}, ...days]
});
function parity(forecast, iso = first, booked = false) {
  const before = structuredClone(forecast);
  const client = runInNewContext(calculator, {J:structuredClone(forecast)})(iso,booked);
  assert.ok(!client.stop, client.stop);
  const result = sparePlan(forecast,iso,booked);
  assert.deepEqual(forecast,before);
  assert.deepEqual(result, {
    spare:Array.from(client.spare, r => r.name),
    assigned:Array.from(client.parts).flatMap(p => Array.from(p.rows, r => r.name))
      .filter(n => n !== '칸 확인 필요')
  });
  return result;
}

test('예상/예약 모두 앞날은 예상으로 이어 받고 여섯 자리만 표시', () => {
  const f = forecast(day(first,3,2), day(second,1,2));
  assert.deepEqual(parity(f,second).spare,names.slice(8,14));
  assert.deepEqual(parity(f,second,true).spare,names.slice(9,15));
});

test('단부제와 두 부의 조출·찾근·후출 배치, 선착순과 취소, 휴무와 이월 제외', () => {
  const app = (i,kind,extra = {}) => ({name:names[i],kind,order:i,...extra});
  const applies = [app(0,'휴무'), app(1,'병가'), app(2,'휴가'), app(4,'휴무',{cancelled:1}),
    app(5,'조출',{cancelOnly:true}), app(6,'후출'), app(7,'찾근'),app(8,'찾근'),app(9,'찾근'),
    app(10,'프조',{group:'조출'}),app(10,'조출'),...[11,12,13,14,15,16].map(i => app(i,'조출'))].reverse();
  const ga = { carry:1, off:[{name:names[3],reason:'휴가'}] };
  for (const danbu of [true,false]) {
    const f = forecast(day(first,9,3,{applies,danbu,ga}));
    const p = parity(f);
    assert.equal(p.assigned[0],names[danbu ? 10 : 7]);
    if(danbu)assert.deepEqual(p.assigned.slice(0,6),[10,11,12,7,8,9].map(i=>names[i]));
    assert.equal(p.assigned.at(-1), names[6]);
    assert.deepEqual(p.spare,names.slice(16,22));
  }
});

test('1·2부는 찾근과 조출을 각각 6명까지 받고 다음 날 순번도 계산기와 일치', () => {
  const jo = names.slice(21,27);
  for (const count of [2,3,4,5,6,7]) {
    const requests = names.slice(14,14+count);
    const applies = [
      ...jo.map((name,i) => ({name,kind:'조출',order:i})),
      ...requests.map((name,i) => ({name,kind:'찾근',order:i+6}))
    ].reverse();
    const f = forecast(day(first,12,2,{danbu:false,applies}),day(second,1,1));
    const accepted = requests.slice(0,6);
    const regular = 14 - jo.length - accepted.length;
    for (const booked of [false,true]) {
      const p = parity(f,first,booked);
      assert.deepEqual(p.assigned.slice(0,accepted.length),accepted);
      assert.ok(jo.every(name => p.assigned.includes(name)));
      const start = regular + Number(booked);
      assert.deepEqual(p.spare,names.slice(start,start+6));
      assert.deepEqual(parity(f,second,booked).assigned[0],names[regular]);
    }
  }
});

test('두 바퀴 근무와 다음 날 출발점, 시계열 끝에서 다시 처음으로', () => {
  const f = forecast(day(first,19,13),day(second,22));
  assert.deepEqual(parity(f).spare,[]);
  assert.deepEqual(parity(f,second).spare,[...names.slice(26),...names.slice(0,4)]);
});

test('가배치 순번 절대 위치, 첫 부 중복 근무와 배지·제외자 건너뛰기, 다음 날 이어받기', () => {
  const rows = names.map((name,i) => ({name, gaAt:[['2',i+1]]}));
  rows[0].gaAt.push(['1',1]);
  rows[4].gaAt.push(['1',2]);
  rows[1].gaAt = []; // unknown occupied slot stays at #2
  rows[3].gaTag = '조출';
  rows[5].gaOff = 1;
  const line = { gaOrder:{at:1}, rows:rows.reverse() };
  const f = forecast(day(first,2,3,{line}),day(second,1));
  assert.deepEqual(parity(f).spare,names.slice(6,12));
  assert.deepEqual(parity(f,second).assigned,[names[6]]);
});

test('가배치 단부제는 두 부 팀 수를 합산, 신청 추정 대신 가배치 사용', () => {
  const rows = names.map((name,i) => ({name, gaAt:[['d',i+1]]}));
  const f = forecast(day(first,3,2,{danbu:true,line:{gaOrder:true,rows},
    applies:[{name:names[5],kind:'조출'}]}));
  assert.deepEqual(parity(f).spare,names.slice(5,11));
  assert.deepEqual(parity(f,first,true).spare,names.slice(6,12));
});

test('누락·오류·지원하지 않는 자료로 순번을 만들지 않음', () => {
  for (const f of [null, {}, forecast(), forecast(day(second,4)),
      forecast(day(first,null),day(second,1)), forecast(day(first,-1)), forecast(day(first,2.5)),
      forecast(day(first,2,3,{frame:'여름'})), forecast(day(first,2,3,{line:{gaOrder:true,rows:[]}})),
      forecast(day(first,2,3,{line:{gaOrder:true,rows:names.map((name,i) => ({name,gaAt:[['2',i+1]]}))}})),
      forecast(day(first,2,3,{line:{gaOrder:true,rows:names.map(name => ({name,gaAt:[['d',1]]}))}})),
      {...forecast(day(first,1)),ring:{from:first,names:[names[0],names[0]]}}]) {
    assert.equal(sparePlan(f,first),null);
    assert.equal(sparePlan(f,second),null);
  }
  assert.equal(sparePlan(forecast(day(first,2)),'2026-12-31'),null);
});
