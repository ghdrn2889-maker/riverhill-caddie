import test from 'node:test';
import assert from 'node:assert/strict';
import {parseScenario,scenarioTurn} from '../src/didi-scenario.mjs';

const month='2025-04';
const today='2025-05-09';
const sample=()=>({
  rows:[
    {date:month+'-08',parts:['1','3'],revenue:280000,tip:15000},
    {date:month+'-10',parts:['1'],revenue:140000,tip:4000},
    {date:month+'-22',parts:['2'],revenue:70000,tip:1000,hole:{2:'front'}}
  ],
  expenses:[{date:month+'-14',amount:48000}],
  workedDays:4,paidDays:3,upcomingRevenue:300000,
  goal:1350000,workRevenue:490000,tipTotal:20000,revenueTotal:510000,expTotal:48000,netProfit:462000
});
function fixture(snapshot=sample()){
  const reads=[];
  const run=(question,extra={})=>scenarioTurn({question,month,today,uid:7295,deps:{ledger:{
    summary:async(span,uid)=>{reads.push({span,uid});return snapshot;},
    setGoal:()=>assert.fail('simulation is read only')
  }},...extra});
  return {run,reads,snapshot};
}

test('가정과 정산을 분리하고 한 달의 실제 행과 월 목표만 새로 조회한다',async()=>{
  const {run,reads,snapshot}=fixture();
  const q='그때 3일 더 뛰었으면 목표까지 얼마나 남았을까?';
  const r=await run(q);
  assert.match(r.answer,/2025년 4월.*3일 더.*가정.*1,020,000원/);
  assert.match(r.answer,/1,350,000원까지 330,000원/);
  assert.match(r.details,/정산표.*510,000원.*3일/);
  assert.deepEqual(reads,[{span:{year:2025,month:4},uid:7295}]);
  assert.deepEqual(snapshot,sample());
  snapshot.goal=1000000;
  assert.match((await run(q)).answer,/20,000원 넘어요/);
  assert.equal(reads.length,2);
});
test('부별 팀 수와 캐디피가 잡힌 날짜 수를 구별한다',async()=>{
  const {run}=fixture();
  const teams=await run('두 팀을 더 맡았으면 수입이 얼마야?');
  const days=await run('이틀만 더 일했다면 얼마야?');
  assert.match(teams.answer,/2팀 더.*765,000원/);
  assert.match(teams.details,/510,000원 ÷ 4팀/);
  assert.match(days.answer,/2일 더.*850,000원/);
  assert.match(days.details,/510,000원 ÷ 3일/);
  assert.match((await run('그때 2일 덜 출근했다면 수입은?')).answer,/2일 덜.*170,000원/);
  assert.match((await run('그럼 한 팀만 뛰었다면?')).answer,/1팀만.*127,500원/);
  assert.match((await run('그때 하루 더 쉬었다면 얼마나 덜 벌어?')).answer,/실제 정산보다 170,000원 적어요/);
  assert.match((await run('그 달 1팀 더 맡았다면 얼마나 더 벌었을까')).answer,/실제 정산보다 127,500원 많아요/);
});
test('팁, 지출 조건은 별개이며 명시한 조건이 우선이다',async()=>{
  const {run}=fixture();
  const r=await run('팁 빼고 사흘 더 뛰었다면 지출을 뺀 순수익은 얼마야?');
  assert.match(r.answer,/팁 제외 순수익.*932,000원/);
  assert.match(r.answer,/지출은 그대로/);
  assert.match(r.details,/48,000원/);
  assert.match(r.details,/목표는 팁 포함 총수입/);
  const a=parseScenario('추가로 한 팀 더 뛰었다면?');
  assert.match((await run('그럼 팁도 포함해서 총수입으로', {assumption:a,tip:false,metric:'net'})).answer,/팁 포함 총수입.*637,500원/);
  assert.match((await run('이번에는 팁 빼고', {assumption:a})).answer,/팁 제외 캐디피.*612,500원/);
  assert.match((await run('팁 빼지 말고 한 팀 더 뛰면 수입은?',{tip:false})).answer,/팁 포함 총수입.*637,500원/);
  assert.match((await run('팁은 포함하지 말고 한 팀 더 뛰면 수입은?')).answer,/팁 제외 캐디피.*612,500원/);
});
test('사용자가 명시한 단가와 목표액은 해당 가정에만 적용한다',async()=>{
  const {run}=fixture();
  const q='팀당 16만 5천 원씩 세 팀을 더 맡았다면 130만 원 목표까지 얼마 남아?';
  const r=await run(q);
  assert.match(r.answer,/1,005,000원/);
  assert.match(r.answer,/1,300,000원까지 295,000원/);
  assert.match(r.answer,/한 팀 165,000원/);
  assert.match((await run('하루 15만원으로 이틀 더 뛰면?')).answer,/810,000원/);
  assert.match((await run('다시 세 팀 더 뛰면?')).answer,/892,500원.*\n.*1,350,000원/);
});
test('실제와 가정의 차이는 마지막 원 단위에서만 반올림한다',async()=>{
  const {run}=fixture({...sample(),goal:980000});
  const r=await run('팁을 빼고 3일 더 뛰었으면 목표를 달성했어?');
  assert.match(r.answer,/980,000원.*\n.*딱 맞출 수/);
  assert.doesNotMatch(r.answer,/979,999|980,001/);
});
test('조건을 정정하거나 생략한 구어체도 수치와 단위를 보존한다',async()=>{
  const {run}=fixture();
  const correction=await run('아니 사흘이 아니라 한 팀 더 뛰었더라면 얼마야?');
  assert.match(correction.answer,/1팀 더.*637,500원/);
  const talked=await run('이틀 더 일해서 팁까지 받는다고 쳐. 얼마나 될까?',{tip:false});
  assert.match(talked.answer,/팁 포함.*850,000원/);
  assert.deepEqual(parseScenario('한 팀을 더 맡았을 땐 얼마나 벌었을까?'),{unit:'teams',op:'add',count:1});
  assert.match((await run('한 달 내내 일했으면 수입은 어떻게 될까?')).answer,/몇 팀/);
});
test('빈 정산, 월 목표 없음, 미완료 실적을 구분한다',async()=>{
  const blank=await fixture({rows:[],goal:500000}).run('사흘 더 뛰었으면 목표는?');
  assert.equal(blank.uncertain,true);
  assert.doesNotMatch(blank.answer,/\d원/);
  const noGoal=await fixture({...sample(),goal:0}).run('이틀 더 일하면 목표까지 얼마?');
  assert.match(noGoal.answer,/850,000원.+\n.*목표는 없어요/);
  const partial=await fixture().run('하루 더 일하면 얼마?',{today:'2025-04-09'});
  assert.match(partial.answer,/9일까지.*590,000원/);
  const unavailable=await fixture().run('하루 더 일하면 얼마?',{deps:{ledger:{summary(){throw Error('offline');}}}});
  assert.equal(unavailable.uncertain,true);
  assert.doesNotMatch(unavailable.answer,/원|offline/);
});
test('엉뚱한 월이나 유효하지 않은 계정으로는 조회도 하지 않는다',async()=>{
  const {run,reads}=fixture();
  for(const opt of [{uid:0},{uid:'7295'},{month:undefined},{month:'2025-13'},{month:'2025-06'},{today:'invalid'},
    {assumption:{unit:'teams',count:1.3,op:'add'}},{assumption:{unit:'paid',count:1,op:'add'}},
    {assumption:{unit:'days',count:1,op:'remove',rate:10,rateUnit:'teams'}},{tip:'false'}]){
    const r=await run('한 팀 더 일하면 얼마야?',opt);
    assert.equal(r.uncertain,true);
    assert.doesNotMatch(r.answer,/\d원/);
  }
  assert.deepEqual(reads,[]);
});
test('모호한 수량, 범위, 단가, 예상 단위가 다른 질문은 계산을 보류한다',async()=>{
  const {run,reads}=fixture();
  for(const q of ['하루에 두 팀씩 사흘 더 돌면?', '3일 더 일하고 한 팀 빼면?', '0일 더 뛰면?',
    '2~4일 더 일했다면?', '한두 팀 더 뛰었으면?', '팀당 10만원으로 이틀 더 일하면?', '1.5일 더 근무했다면?',
    '3일 더 뛰었다면 5만원으로 어때?', '병가 사흘을 근무했다면 손해가 얼마야?',
    '두 팀 더 뛰면 팁을 빼고 팁 포함 계산해 줘', '세 팀 더 뛰면 전반 정산으로 얼마야?']){
    const r=await run(q);
    assert.equal(r?.uncertain,true,q);
    assert.doesNotMatch(r.answer,/\d원/,q);
  }
  assert.deepEqual(reads,[]);
});
test('중복, 잘못된 합계, 알 수 없는 부별 팀 수와 달력 상한을 검증한다',async()=>{
  for(const mod of [{revenueTotal:0},{paidDays:4},{workRevenue:Number.MAX_SAFE_INTEGER},{tipTotal:0},
    {rows:sample().rows.map(r=>({...r,date:month+'-01'}))},
    {rows:sample().rows.map(r=>({...r,parts:undefined}))},
    {rows:sample().rows.map(r=>({...r,parts:[1,'1']}))},
    {rows:sample().rows.map(r=>({...r,date:'2025-03-22'}))}]){
    const r=await fixture({...sample(),...mod}).run('두 팀 더 일하면?');
    assert.equal(r.uncertain,true,JSON.stringify(mod));
    assert.doesNotMatch(r.answer,/\d원/);
  }
  assert.equal((await fixture().run('28일 더 근무하면?')).uncertain,true);
  assert.equal((await fixture().run('남은 기간에 4일 더 근무하면 얼마?',{today:'2025-04-28'})).uncertain,true);
  assert.equal((await fixture().run('5팀 덜 뛰면?')).uncertain,true);
});
test('날짜, 조회, 지시 및 월별 계획을 수익 가정으로 바꾸지 않는다',()=>{
  for(const q of ['저번 달에 며칠 일했어?', '그때 휴무는 며칠이었어?', '지난달 3일에 일했다면 사진 찾아줘',
    '4월 3일에 일했다면?', '4월 3일 일했다면?', '월별로 20팀씩 계획을 짜줘',
    '세금 신고할 때 하루 더 일하면 얼마지?', '이틀 더 근무한 걸로 저장해', '목표까지 하루에 얼마씩 벌어야 해?',
    '내일 2팀 더 배치되면 순번 바뀌어?', '어제 1팀만 일했어?', '하루 더 출근했다면 대바 가능해?']){
    assert.equal(parseScenario(q),null,q);
  }
});
