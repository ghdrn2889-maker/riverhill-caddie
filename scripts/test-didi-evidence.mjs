// Synthetic corrections only. No database, network or actual member records.
import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateEvidence} from '../src/didi-evidence.mjs';

const hour=3600000,day=24*hour;
const start=Date.parse('2026-12-21T11:00:00+09:00');
const threshold=start+day,ready=threshold+72*hour;
const vote=(member,stamp,choice='weather',offered='')=>({member,stamp,choice,offered});
const initial=()=>[vote(1,start),vote(2,start+1),vote(3,threshold)];
const active=()=>[...initial(),vote(4,ready),vote(5,ready+1)];

test('한 사람의 반복 정정은 날짜가 달라도 한 표로 센다',()=>{
  assert.equal(evaluateEvidence([]).stage,'observe');
  const repeated=Array.from({length:15},(_,i)=>vote(1,start+i*day));
  const one=evaluateEvidence(repeated);
  assert.equal(one.members,1);
  assert.equal(one.stage,'observe');
  assert.equal(evaluateEvidence([...repeated,vote(2,start+day)]).stage,'observe');
});

test('두 날짜는 한국 시간 자정으로 구분한다',()=>{
  // Different UTC dates, same Korean date.
  const morning=Date.parse('2026-12-21T07:00:00+09:00');
  const midnight=Date.parse('2026-12-22T00:00:00+09:00');
  const sameDay=[vote(1,morning),vote(2,start),vote(3,midnight-1)];
  assert.equal(evaluateEvidence(sameDay).stage,'observe');
  // Same UTC date, two Korean dates.
  const overnight=[vote(1,midnight-2),vote(2,midnight-1),vote(3,midnight)];
  assert.equal(evaluateEvidence(overnight).stage,'shadow');
});

test('서로 다른 회원의 동의 비율이 80%에 도달해야 검증을 시작한다',()=>{
  const split=[vote(1,start,'gear'),vote(2,start+1),vote(3,threshold),vote(4,threshold+1)];
  assert.equal(evaluateEvidence(split).stage,'observe');
  const exact=evaluateEvidence([...split,vote(5,threshold+2)]);
  assert.equal(exact.members,5);
  assert.equal(exact.stage,'shadow');
});

test('최초 투표가 아니라 검증 기준을 갖춘 때부터 72시간 뒤의 독립된 두 표가 필요하다',()=>{
  assert.equal(evaluateEvidence(initial()).stage,'shadow');
  const tooEarly=[...initial(),vote(4,ready-2),vote(5,ready-1)];
  assert.equal(evaluateEvidence(tooEarly).stage,'shadow');
  const single=[...initial(),vote(4,ready),vote(4,ready+day),vote(4,ready+2*day)];
  assert.equal(evaluateEvidence(single).stage,'shadow');
  const observed=evaluateEvidence(active());
  assert.equal(observed.stage,'active');
  assert.equal(observed.choice,'weather');
  assert.equal(observed.members,5);
});

test('뒤늦게 80%에 도달해도 이전의 75% 지지 기간을 검증 기간으로 소급하지 않는다',()=>{
  const before=[vote(1,start,'gear'),vote(2,start+1),vote(3,start+2),vote(4,threshold)];
  assert.equal(evaluateEvidence(before).stage,'observe');
  const qualified=[...before,vote(5,ready),vote(6,ready+1)];
  assert.equal(evaluateEvidence(qualified).stage,'shadow');
  const later=ready+3*day;
  const validated=[...qualified,vote(7,later),vote(8,later+1)];
  assert.equal(evaluateEvidence(validated).stage,'active');
});

test('디디가 먼저 제시한 기능의 수락만으로는 독립된 확인 표가 늘지 않는다',()=>{
  const shown=[...initial(),vote(4,ready,'weather','weather'),vote(5,ready+1,'weather','weather')];
  assert.equal(evaluateEvidence(shown).stage,'shadow');
});

test('입력 순서에 따라 검증 시작이나 적용 결과가 바뀌지 않는다',()=>{
  const [a,b,c,d,e]=active();
  const ordered=evaluateEvidence(active());
  for(const shuffled of [[e,d,c,b,a],[d,a,e,c,b],[b,c,e,a,d]]){
    const decision=evaluateEvidence(shuffled);
    assert.equal(decision.stage,ordered.stage);
    assert.equal(decision.choice,ordered.choice);
    assert.equal(decision.members,ordered.members);
  }
});

test('예전 지지가 많아도 실제 제안을 서로 다른 두 명이 거부하면 자동 철회한다',()=>{
  const history=[...active(),...Array.from({length:20},(_,i)=>vote(6+i,ready+100+i))];
  const later=ready+day;
  const first=[...history,vote(30,later,'gear','weather'),vote(30,later+1,'gear','weather')];
  assert.equal(evaluateEvidence(first).stage,'active');
  for(const rejection of ['gear','none']){
    const rows=[...first,vote(31,later+2,rejection,'weather')];
    assert.equal(evaluateEvidence(rows.reverse()).stage,'rollback');
  }
});
