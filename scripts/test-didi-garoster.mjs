import assert from 'node:assert/strict';
import test from 'node:test';
import {offAdvice} from '../src/didi-off.mjs';
import {timeoffTurn} from '../src/didi-coach.mjs';

const iso='2026-12-23',me='가상본인';
const now=Date.parse('2026-12-21T16:00:00+09:00');
const gaAt=now-68*60000;
function sample(prob=26){
  const row={name:me,seq:8,prob,prob0:87,probB:100};
  const day={iso,danbu:true,seenAt:now-600000,applies:[],wxAdj:{g:.75},
    line:{parts:['1','2'],gaOrder:{at:gaAt},rows:[
      {name:'가상동료',seq:2,prob:94},row,{name:'가상휴가',seq:4,prob:0,gaOff:'병가'}]}};
  const forecast={ok:true,me,part:'2',at:now,boardISO:'2026-12-21',days:[day]};
  const card={date:iso,pos:38,part:'단부제',status:'spare',spareRank:2,cut:36,at:gaAt};
  const ask=(params={})=>offAdvice({forecast,card,iso,now,reason:'flex',...params});
  return {row,day,forecast,card,ask};
}

test('겨울 단부제도 가배치로 다시 계산한 내 근무 가능성과 카드의 실제 자리를 함께 쓴다',()=>{
  const {ask,row,day}=sample();
  const before=structuredClone(day);
  const r=ask();
  assert.equal(r.state,'provisional');
  assert.equal(r.prob,26);
  assert.equal(r.source,'가배치');
  assert.equal(r.asOf,'12월 21일 14:52');
  assert.match(r.facts.position,/단부제 가배치 38번.*대기/);
  assert.match(r.answer,/26%/);
  assert.match(r.answer,/날씨가 이미 반영/);
  assert.match(r.lead,/아껴/);
  assert.doesNotMatch(r.answer,/1·2부|가상|병가|94%|87%|100%|가배치 8번|2번째|15:50/);
  assert.deepEqual(day,before);
  row.prob=0;
  assert.equal(ask().prob,0);
  assert.match(ask({reason:'must'}).lead,/미리 확인/);
  row.prob=91;
  assert.equal(ask().prob,91);
  assert.doesNotMatch(ask({myState:'ok'}).answer,/91%/);
});

test('다른 날 카드와 표시용 seq를 실제 가배치 번호로 말하지 않는다',()=>{
  const {ask,row,day,card}=sample();
  card.date='2026-12-22';
  card.at=now-60_000;
  const s=ask();
  assert.equal(s.prob,26);
  assert.match(s.facts.position,/단부제 예상.*2번째/);
  assert.doesNotMatch(s.answer,/가배치 \d+번|38번|15:59/);
  row.gaPos=49;
  assert.match(ask().facts.position,/단부제 가배치 49번/);
  delete day.line.gaOrder;
  assert.doesNotMatch(ask().answer,/26%|49번|38번/);
  card.date=iso;
  assert.match(ask().answer,/38번/);
  assert.equal(ask().prob,undefined);
  assert.equal(ask().asOf,'12월 21일 15:59');
});

test('본배치가 우선이고 가배치 제외·자료 부족·3부에는 예상 수치를 붙이지 않는다',()=>{
  const {ask,row,day,forecast,card}=sample();
  forecast.boardISO=iso;
  forecast.mine={part:2,no:4,work:true};
  assert.equal(ask().state,'work');
  assert.match(ask().answer,/본배치 단부제 4번/);
  assert.doesNotMatch(ask().answer,/가배치|%|14:52/);
  forecast.boardISO='2026-12-21';
  row.gaOff='병가';
  assert.equal(ask().state,'check');
  assert.doesNotMatch(ask().answer,/병가|38번|%/);
  delete row.gaOff;
  day.stop='자료 확인 중';
  assert.equal(ask().prob,undefined);
  delete day.stop;
  for(const change of [()=>forecast.part='3',()=>card.part='3부',()=>day.line.parts=['3']]){
    forecast.part='2'; card.part='단부제'; day.line.parts=['1','2'];
    change();
    const r=ask();
    assert.match(r.answer,/3부는.*예측하지 않아요/);
    assert.doesNotMatch(r.answer,/%|번째|근무 예정/);
  }
});

test('휴무 상담 한 번에 가배치 시간, 실제 번호와 계산기 확률을 한 번씩만 알려 준다',async()=>{
  const {forecast,card}=sample(41);
  const deps={getProfile:()=>({board_name:me}),forecastFor:()=>forecast,provisionalCardFor:()=>card,
    weather:{getDaily:()=>({})}};
  const context={objective:'timeoff',intent:'bundle',ids:['work'],awaiting:'reason',iso};
  const r=await timeoffTurn({deps,uid:3,now,context,question:'가족과 약속이 있어',menus:[]});
  const visible=[r.answer,r.details].join('\n');
  assert.equal(r.chance,41);
  for(const text of ['41%','14:52','38번'])assert.equal(visible.split(text).length,2,visible);
  assert.doesNotMatch(visible,/가상|병가|1·2부|15:50|가배치 8번/);
});
