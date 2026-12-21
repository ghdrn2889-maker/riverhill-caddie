// Synthetic active-member records. No DB, network, browser, or model.
import test from 'node:test';
import assert from 'node:assert/strict';
import { didiChat } from '../src/didi.mjs';
import { directEarnings, executeRequest } from '../src/didi-plan.mjs';
import { periodOf } from '../src/didi-dates.mjs';

const uid=77, now=Date.parse('2026-12-21T15:00:00+09:00');
const cases=[
  ['m01','이번 달 얼마 벌었어?','pay',[/350,000원/,/320,000원/,/30,000원/]],
  ['m02','기름값 빼고 남은 돈','pay',[/350,000원/,/지출 15,000원/,/순수익은 335,000원/]],
  ['m04','목표까지 얼마 남았어?','goal',[/목표까지 150,000원/,/70%/]],
  ['m05','1부 2부 따로 얼마야?','breakdown',[/1부.{0,15}200,000원/,/2부.{0,15}120,000원/]]
];
function fixture(wrong=false) {
  const calls=[];
  const summary={
    rows:[{date:'2026-12-15',parts:['1'],revenue:100000,tip:30000},
      {date:'2026-12-18',parts:['1'],revenue:100000,tip:0},
      {date:'2026-12-20',parts:['2'],revenue:120000,tip:0}],
    byPart:{1:{amount:200000,days:2},2:{amount:120000,days:1}},
    expenses:[{date:'2026-12-15',category:'주유',amount:15000}],expTotal:15000,
    workRevenue:320000,revenueTotal:350000,tipTotal:30000,
    goal:500000,goalRemaining:150000,daysLeft:10,perDay:15000,
    pendingRevenue:76000,upcomingRevenue:99000,upcoming:[{date:'2026-12-25',revenue:99000}]
  };
  const deps={now:()=>now, ledger:{summary:(span,id)=>{calls.push({span,id});return summary;}},
    worklog:{summary:()=>{calls.push('mileage');return {totalKm:100,workedDays:3,estFuel:19000};}},
    workSettings:()=>{calls.push('profile');return {};},
    understand:wrong?async()=>{calls.push('model');return ['화면이동','월목표'];}:undefined};
  const service=didiChat(deps,async()=>{calls.push('planner');return ['open_goal'];});
  async function ask(question,context) {
    calls.length=0;
    let out;
    await service({user:{id:uid,status:'active'},body:{question,context,menus:['goal'],reconsider:wrong},
      is:()=>true,get:()=>null},{set(){},once(){},sendStatus(code){assert.fail('HTTP '+code);},json(reply){out=reply;}});
    return out;
  }
  return {calls,ask,deps,summary};
}
for(const [id,q,reader,patterns] of cases) {
  function verify(r) {
    assert.deepEqual(r.context.ids,[reader]);
    assert.equal(r.context.period,'2026-12');
    assert(!r.report&&!r.photos&&!r.choices?.length&&!r.uncertain);
    assert.doesNotMatch(r.answer,/19,000원|99,000원|76,000원|탕|NaN|undefined/);
    assert.equal(r.answer.match(/2026년 12월/g)?.length,1);
    for(const pattern of patterns)assert.match(r.answer,pattern);
  }
  test(id+' 명시한 정산 항목만 조회하고 오분류를 차단한다',async()=>{
    assert.equal(directEarnings(q),true);
    for(const wrong of [false,true]) {
      const {ask,calls}=fixture(wrong);
      verify(await ask(q));
      assert.deepEqual(calls,[{span:{year:2026,month:12},id:uid}]);
    }
    const {deps}=fixture();
    verify(await executeRequest({deps,uid,now,question:q,selected:{
      readers:['mileage','pay','memo','gallery','goal'],subjects:['cart'],pdf:true,noTip:true,expenses:true
    }}));
  });
}
test('모델이 PDF만 골라도 질문에서 지출 차감 조건을 유지한다',async()=>{
  for(const q of ['쓴 거 다 제하면 얼마나 돼? 증빙용으로 인쇄해줘','나간 돈을 전부 빼고 손에 쥔 금액을 PDF로','들어간 비용 모두 차감하고 찍어줘']){
    const {deps}=fixture();
    const r=await executeRequest({deps,uid,now,question:'이번 달 '+q,selected:{readers:['pay'],subjects:[],pdf:true}});
    assert.match(r.answer,/순수익은 335,000원/,q);
    assert.equal(r.report?.key,'2026-12',q);
    assert.equal(r.report?.S.expenses.length,1,q);
  }
});
test('주유비만 뺀 금액과 전체 지출을 뺀 순수익을 구분한다',async()=>{
  const {ask,summary,calls}=fixture();
  summary.expenses.push({date:'2026-12-18',category:'식대',amount:8000});
  summary.expTotal+=8000;
  const all=await ask('기름값 빼고 남은 돈');
  assert.match(all.answer,/주유비 15,000원만 빼면 335,000원/);
  assert.match(all.answer,/순수익은 327,000원/);
  assert.equal(calls.length,1);
  const day=await ask('12월 15일은?',all.context);
  assert.match(day.answer,/순수익은 115,000원/);
  assert.doesNotMatch(day.answer,/327,000원|335,000원/);
  const estimate=await ask('이번 달 예상 유류비 알려줘');
  assert.match(estimate.answer,/19,000원/);
  assert.deepEqual(calls,['mileage']);
});
test('1·2부만 요청하면 3부 수입과 이전 사진 조건을 제외한다',async()=>{
  const {ask,summary}=fixture();
  summary.byPart['3']={days:1,amount:140000};
  summary.workRevenue+=140000;
  const r=await ask('이번 달 1·2부 각각 얼마야?',{intent:'bundle',ids:['gallery'],period:'2026-12-18',subjects:['club']});
  assert.match(r.answer,/320,000원/);
  assert.doesNotMatch(r.answer,/3부|140,000원|460,000원/);
  assert.deepEqual(r.context.ids,['breakdown']);
  const repeated=await ask('지난 달은?',r.context);
  assert.deepEqual(repeated.context.shifts,['1','2']);
  assert.equal(repeated.context.period,'2026-11');
});
test('금액 목표와 기간 종료를 구별하고 메뉴·복합 질문을 가로채지 않는다',async()=>{
  assert.equal(periodOf('지난달목표액까지얼마남았어','2026-12-21'),'2026-11');
  assert.equal(periodOf('지난달부터이번달까지목표','2026-12-21'),null);
  assert.equal(periodOf('지난달까지수익','2026-12-21'),null);
  for(const q of ['수입 목표 설정 열어줘','이번 달 수입과 근무일수','어제 카트 사진이랑 수익 PDF','타인 이번 달 얼마 벌었어?'])
    assert.equal(directEarnings(q),false,q);
  const {ask,summary}=fixture();
  summary.goal=0;
  assert.match((await ask('목표까지 얼마 남았어?')).answer,/목표가 없어요/);
});
