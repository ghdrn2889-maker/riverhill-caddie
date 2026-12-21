import test from 'node:test';
import assert from 'node:assert/strict';
import {monthlyHistory} from '../src/didi-history.mjs';

const today='2026-12-21';
function ledger(){
  const rows=[
    {date:'2026-12-22',revenue:170000,tip:1000},
    {date:'2026-12-21',revenue:150000,tip:20000},
    {date:'2026-12-01',revenue:80000,tip:0},
    {date:'2026-10-04',revenue:0,tip:0},
    {date:'2024-02-29',revenue:120000,tip:15000}
  ];
  const expenses=[
    {date:'2024-01-01',amount:9000,memo:'비공개'},
    {date:'2026-10-01',amount:0},
    {date:'2026-11-01',amount:20000},
    {date:'2026-12-21',amount:250000},
    {date:'2026-12-22',amount:50000}
  ];
  return {rows,expenses,workRevenue:520000,tipTotal:36000,revenueTotal:556000,expTotal:329000,
    netProfit:227000,upcomingRevenue:888888,pendingRevenue:999999,dutyDays:15};
}

test('전체 수입은 첫 확정 급여 달부터 오늘까지 연도와 공백을 보존한다',()=>{
  const s=ledger(),before=structuredClone(s);
  const {rows}=monthlyHistory(s,{metric:'income',today});
  assert.equal(rows.length,35);
  assert.deepEqual(rows[0],{month:'2024-02',amount:135000});
  assert.deepEqual(rows[11],{month:'2025-01',amount:null});
  assert.deepEqual(rows.slice(-3),[
    {month:'2026-10',amount:0},{month:'2026-11',amount:null},{month:'2026-12',amount:250000}
  ]);
  assert.deepEqual(s,before);
  assert.doesNotMatch(JSON.stringify(rows),/비공개|888888|999999|tip|revenue/);
});

test('지출과 순수익은 항목별로 시작 달을 잡고 비용만 있는 달과 0원인 달을 구분한다',()=>{
  const s=ledger();
  const expenses=monthlyHistory(s,{metric:'expenses',today}).rows;
  assert.deepEqual(expenses.slice(0,2),[
    {month:'2024-01',amount:9000},{month:'2024-02',amount:0}
  ]);
  assert.deepEqual(expenses.slice(-3).map(r=>r.amount),[0,20000,250000]);
  const net=monthlyHistory(s,{metric:'net',today}).rows;
  assert.equal(net.length,36);
  assert.deepEqual(net.slice(0,3).map(r=>r.amount),[-9000,135000,null]);
  assert.deepEqual(net.slice(-3).map(r=>r.amount),[0,-20000,0]);
  const fees=monthlyHistory(s,{metric:'income',today,tip:false}).rows;
  assert.equal(fees[0].amount,120000);
  assert.equal(fees.at(-1).amount,230000);
  assert.equal(monthlyHistory(s,{metric:'net',today,tip:false}).rows.at(-1).amount,-20000);
});

test('지정한 범위는 양끝을 포함하며 비어 있는 시작·마지막 달을 생략하지 않는다',()=>{
  const s=ledger();
  assert.deepEqual(monthlyHistory(s,{metric:'income',today,from:'2026-09',until:'2026-11'}),{rows:[
    {month:'2026-09',amount:null},{month:'2026-10',amount:0},{month:'2026-11',amount:null}
  ]});
  assert.deepEqual(monthlyHistory(s,{metric:'net',today,until:'2024-01'}),{rows:[{month:'2024-01',amount:-9000}]});
  assert.deepEqual(monthlyHistory(s,{metric:'income',today,from:'2026-12'}),{rows:[{month:'2026-12',amount:250000}]});
  assert.deepEqual(monthlyHistory(s,{metric:'income',today,from:'2025-01',until:'2025-12'}),{rows:[]});
});

test('예정과 당번만 있거나 해당 항목의 기록이 없으면 차트를 만들지 않는다',()=>{
  const s={rows:[],expenses:[],dutyDays:5,upcomingRevenue:160000,pendingRevenue:25000};
  for(const metric of ['income','expenses','net'])assert.deepEqual(monthlyHistory(s,{metric,today}),{rows:[]});
  s.expenses.push({date:'2026-12-22',amount:8000});
  assert.deepEqual(monthlyHistory(s,{metric:'expenses',today}),{rows:[]});
  s.rows.push({date:'2026-12-20',revenue:150000});
  assert.deepEqual(monthlyHistory(s,{metric:'expenses',today}),{rows:[{month:'2026-12',amount:0}]});
  assert.deepEqual(monthlyHistory(s,{metric:'net',today}),{rows:[{month:'2026-12',amount:150000}]});
});

test('가공된 금액, 잘못된 날짜, 정산표 전체 합계 불일치, 금액 범위 초과는 거절한다',()=>{
  const args={metric:'net',today,from:'2026-10'};
  for(const malformed of [null,{}, {rows:null},{expenses:null},{workRevenue:'520000'},{tipTotal:1},
    {revenueTotal:555999},{expTotal:1},{netProfit:-5},{rows:[null]},{expenses:[null]},
    {rows:[{date:'2026-12-20',revenue:'10000'}]},{rows:[{date:'2026-12-01',revenue:-1}]},
    {rows:[{date:'2024-01-01',revenue:1,tip:'100'}]},{rows:[{date:'2026-01-01',revenue:0.5}]},
    {expenses:[{date:'2023-02-29',amount:1}]},{expenses:[{date:'2026-11-09',amount:'4000'}]},
    {rows:[{date:'2026-01-02',revenue:Number.MAX_SAFE_INTEGER,tip:1}]}]){
    const snapshot=malformed&&Object.keys(malformed).length?{rows:[],expenses:[],...malformed}:malformed;
    assert.deepEqual(monthlyHistory(snapshot,args),{error:true});
  }
  const s=ledger();
  s.rows[0].tip++; // Outside today's cutoff but still part of the declared total.
  assert.deepEqual(monthlyHistory(s,args),{error:true});
});

test('잘못된 기간과 미래 날짜는 받아들이지 않는다',()=>{
  for(const overrides of [{today:'2026-02-29'},{today:'2026-12'},{metric:'total'},{from:'2024'},{tip:'false'},
    {from:null},{until:'2026-11-02'},{until:'2027-01'},{from:'2026-09',until:'2026-08'}]){
    assert.deepEqual(monthlyHistory(ledger(),{metric:'income',today,...overrides}),{error:true});
  }
});
