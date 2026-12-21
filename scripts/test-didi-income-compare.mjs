import test from 'node:test';
import assert from 'node:assert/strict';
import {compareIncome} from '../src/didi-income-compare.mjs';

const now=Date.parse('2026-12-21T10:00:00+09:00');
const months=['2026-12','2026-11'];
const uid=73;
function ledger(ym,days=[],costs=[]){
  const date=d=>ym+'-'+String(d).padStart(2,'0');
  const rows=days.map(([d,revenue,tip=0])=>({date:date(d),revenue,tip}));
  const expenses=costs.map(([d,amount,category='주유'])=>({date:date(d),amount,category,
    vendor:'비공개상호',photo:'비공개사진',memo:'비공개메모'}));
  const sum=(items,key)=>items.reduce((a,r)=>a+r[key],0);
  const workRevenue=sum(rows,'revenue'),tipTotal=sum(rows,'tip'),expTotal=sum(expenses,'amount');
  return {rows,expenses,workRevenue,tipTotal,expTotal,revenueTotal:workRevenue+tipTotal,
    netProfit:workRevenue+tipTotal-expTotal,upcomingRevenue:790007,pendingRevenue:830003};
}
function data(){
  return {
    '2026-12':ledger('2026-12',[[1,80000],[21,150000,5000]],[[20,10000],[21,30000,'식대'],[31,880001]]),
    '2026-11':ledger('2026-11',[[1,150000,10000],[9,150000],[23,910001]],[[1,10000],[22,890001]])
  };
}
async function run(values,overrides={}){
  const calls=[];
  const deps={ledger:{summary({year,month},user){
    calls.push([year,month,user]);
    const result=values[year+'-'+String(month).padStart(2,'0')];
    if(result instanceof Error)throw result;
    return result;
  }}};
  const r=await compareIncome({deps,now,uid,months,metric:'net',...overrides});
  assert.equal(r.source,'local');
  assert.deepEqual(r.context,{intent:'help'});
  assert(!r.report&&!r.photos&&!r.action);
  assert.doesNotMatch(JSON.stringify(r),/비공개|NaN|undefined|790,?007|830,?003/);
  return {r,calls};
}
test('순수익은 본인의 두 달을 한 번씩만 읽고 같은 일자까지 총수입과 지출의 영향을 나눠 설명한다',async()=>{
  const {r,calls}=await run(data());
  assert.deepEqual(calls,[[2026,12,uid],[2026,11,uid]]);
  assert.match(r.answer,/12월 순수익은 11월보다 105,000원 줄었어요/);
  assert.match(r.answer,/아직 끝나지 않아.*1일부터 21일까지/);
  assert.match(r.details,/총수입은 75,000원 줄었어요. 지출은 30,000원 늘었어요/);
  assert.match(r.details,/235,000원.*40,000원.*195,000원/);
  assert.match(r.details,/310,000원.*10,000원.*300,000원/);
  assert(!r.uncertain);
});
test('총수입에 팁을 포함하고 지출 항목이나 예정 수입을 섞지 않는다',async()=>{
  const {r}=await run(data(),{metric:'income',months:[...months].reverse()});
  assert.match(r.answer,/11월 총수입은 12월보다 75,000원 늘었어요/);
  assert.match(r.details,/캐디피는 70,000원 늘었어요. 팁은 5,000원 늘었어요/);
  assert.doesNotMatch(r.details,/지출|910,001/);
});
test('지출은 허용된 항목으로만 계산하며 가맹점명이나 알 수 없는 항목을 그대로 노출하지 않는다',async()=>{
  const values=data();
  values['2026-12'].expenses[1].category='비공개가맹점';
  const {r}=await run(values,{metric:'expenses'});
  assert.match(r.answer,/12월 등록한 지출은 11월보다 30,000원 늘었어요/);
  assert.match(r.details,/기타 30,000원 늘었어요/);
  assert.doesNotMatch(r.details,/총수입|지출 880,001|캐디피/);
});
test('완료된 두 달은 각 말일까지 반영하며 음수 순수익과 기록된 0원도 비교한다',async()=>{
  const values={'2026-10':ledger('2026-10',[[31,100000]],[[31,120000]]),
    '2026-09':ledger('2026-09',[[30,100000]],[[30,100000]])};
  const {r}=await run(values,{months:Object.keys(values)});
  assert.match(r.answer,/20,000원 줄었어요/);
  assert.match(r.details,/순수익 -20,000원[\s\S]*순수익 0원/);
  assert.doesNotMatch(r.answer,/이번 달/);
  const {r:same}=await run(values,{months:Object.keys(values),metric:'income'});
  assert.match(same.answer,/100,000원으로 같아요/);
});
test('한국 날짜 경계와 윤년에는 이미 지나간 공통 날짜만 비교한다',async()=>{
  const a={'2027-01':ledger('2027-01',[[1,150000]]),'2026-12':ledger('2026-12',[[1,100000],[2,300000]])};
  const {r}=await run(a,{months:Object.keys(a),now:Date.parse('2026-12-31T15:00Z')});
  assert.match(r.answer,/1월 순수익은 2026년 12월보다 50,000원 늘었어요.*\n.*1일만/);
  const b={'2024-03':ledger('2024-03',[[1,100000],[30,200000]]),'2024-02':ledger('2024-02',[[29,150000]])};
  const {r:leap}=await run(b,{months:Object.keys(b),now:Date.parse('2024-03-31T01:00Z')});
  assert.match(leap.answer,/50,000원 줄었어요.*\n.*29일까지/);
});
test('빈 달과 조회 실패, 누락, 다른 달 기록, 합계 불일치나 비정상 금액을 0원으로 계산하지 않는다',async()=>{
  for(const bad of [null,new Error('비공개'),ledger('2026-11'),ledger('2026-11',[[26,100]]),
    ledger('2026-10',[[1,1000]]),ledger('2026-11',[[31,1000]]),ledger('2026-11',[[1,-1000]]),
    ledger('2026-11',[[1,100,Infinity]]),ledger('2026-11',[[1,100]],[[1,NaN]]),
    {...data()['2026-11'],tipTotal:0},{...data()['2026-11'],expTotal:null},{...data()['2026-11'],netProfit:0},
    {...data()['2026-11'],rows:undefined},{...data()['2026-11'],expenses:undefined}]){
    const {r}=await run({...data(),'2026-11':bad});
    assert(r.uncertain&&!r.details);
    assert.doesNotMatch(r.answer,/\d원|늘었|줄었|같아요/);
  }
  const {r}=await run({'2026-12':ledger('2026-12',[[2,0]]),'2026-11':ledger('2026-11',[[3,0]])});
  assert.match(r.answer,/0원으로 같아요/);
});
test('본인 확인 실패, 무효한 기간·미래 월·허용되지 않은 지표는 조회 전에 보류한다',async()=>{
  for(const overrides of [{uid:null},{uid:0},{now:NaN},{metric:'__proto__'},{months:null},{months:new Array(2)},
    {months:[months[1],months[1]]},{months:[months[0],'2026-13']},{months:[months[0],'2027-01']},
    {months:[months[0],'2026-10-04']},{months:[...months,'2026-10']}]){
    const {r,calls}=await run(data(),overrides);
    assert.deepEqual(calls,[]);
    assert(r.uncertain);
  }
});
