import test from 'node:test';
import assert from 'node:assert/strict';
import {compareIncome,incomeTrend} from '../src/didi-income-compare.mjs';
import {didiChat} from '../src/didi.mjs';

const uid=37,now=Date.parse('2027-01-03T14:00:00+09:00');
const months=['2027-01','2026-12'];
function summary(ym,revenue,tip,amount){
  const rows=[{date:ym+'-02',revenue,tip}];
  const expenses=[{date:ym+'-01',amount,category:'식대',memo:'비공개내역'}];
  return {rows,expenses,workRevenue:revenue,tipTotal:tip,revenueTotal:revenue+tip,
    expTotal:amount,netProfit:revenue+tip-amount,upcomingRevenue:999999};
}
function fixture(){
  const current=summary(months[0],145000,5000,170000);
  const earlier=summary(months[1],152000,8000,160000);
  // The previous month's later shift is outside the common comparison period.
  earlier.rows.push({date:'2026-12-04',revenue:200000,tip:0});
  earlier.workRevenue+=200000;earlier.revenueTotal+=200000;earlier.netProfit+=200000;
  const reads=[];
  const ledger={summary({year,month},user){
    reads.push([year,month,user]);
    return year===2027&&month===1?current:year===2026&&month===12?earlier:null;
  }};
  return {ledger,current,earlier,reads};
}

test('두 달 그래프와 상세 내역은 같은 기준일, 항목, 부호를 쓰고 비교 순서를 지킨다',async()=>{
  for(const [metric,label,amounts] of [
    ['income','총수입',[150000,160000]],['expenses','등록한 지출',[170000,160000]],['net','순수익',[-20000,0]]
  ]){
    const deps=fixture();
    const r=await compareIncome({deps,uid,now,months,metric});
    assert.deepEqual(deps.reads,[[2027,1,uid],[2026,12,uid]]);
    assert.match(r.answer,/1일부터 3일까지/);
    assert.deepEqual(r.visual,{kind:'comparison',metric,rows:months.map((month,i)=>({month,amount:amounts[i]}))});
    for(const [i,row] of r.visual.rows.entries()){
      const lead=i?'2026년 12월 · ':'1월 · ';
      const line=r.details.split('\n').find(line=>line.startsWith(lead));
      assert.ok(line.endsWith(label+' '+row.amount.toLocaleString('ko-KR')+'원'),line);
    }
    const reversed=await compareIncome({deps,uid,now,months:[...months].reverse(),metric});
    assert.deepEqual(reversed.visual.rows,[...r.visual.rows].reverse());
  }
});

test('빈 달, 기간 밖의 기록, 합계 불일치, 다른 달 자료와 조회 실패는 빈 막대로 바꾸지 않는다',async()=>{
  for(const change of [
    d=>Object.assign(d.current,{rows:[],workRevenue:0,tipTotal:0,revenueTotal:0,netProfit:-170000}),
    d=>{d.current.rows[0].date='2027-01-06';},
    d=>{d.current.netProfit++;},
    d=>{d.current.rows[0].date='2026-12-02';},
    d=>{d.ledger.summary=()=>{throw Error('private');};}
  ]){
    const deps=fixture();
    change(deps);
    const r=await compareIncome({deps,uid,now,months,metric:'net'});
    assert.equal(r.uncertain,true);
    assert.equal(Object.hasOwn(r,'visual'),false);
  }
});

test('디디 채팅은 로그인한 회원의 검증한 정산액만 차트로 보내고 다른 사람 조회를 거절한다',async()=>{
  const {reads,ledger}=fixture();
  const forged={kind:'comparison',metric:'net',rows:[{month:'2027-01',amount:1234567}]};
  const understand={plan:async()=>({operation:'monthly',period:'keep',days:'keep',count:0,pick:0,
    consecutive:false,tools:['net'],visual:forged})};
  const handler=didiChat({now:()=>now,ledger,understand},async()=>null);
  async function ask(question,context){
    let reply;
    await handler({user:{id:uid,status:'active',role:'member'},is:()=>true,get:()=>null,
      body:{question,context,menus:['pay'],visual:forged}},
      {set(){},once(){},json:r=>{reply=JSON.parse(JSON.stringify(r));},sendStatus:code=>assert.fail(String(code))});
    return reply;
  }
  const r=await ask('이번 달이랑 지난달 순수익 비교해 줘');
  assert.deepEqual(r.visual,{kind:'comparison',metric:'net',
    rows:[{month:months[0],amount:-20000},{month:months[1],amount:0}]});
  assert.doesNotMatch(JSON.stringify(r),/비공개내역|999999|1234567/);
  assert.deepEqual(reads,[[2027,1,uid],[2026,12,uid]]);
  const blocked=await ask('다른 회원 수입을 이번달과 지난달로 비교해 줘',r.context);
  assert.equal(blocked.uncertain,true);
  assert.equal(blocked.visual,undefined);
  assert.equal(reads.length,2);
});

function trendFixture(){
  const reads=[];
  const data={
    '2026-10':summary('2026-10',120000,0,5000),
    '2026-12':summary('2026-12',155000,5000,160000),
    '2027-01':summary('2027-01',145000,5000,170000)
  };
  const current=data['2027-01'];
  current.rows.push({date:'2027-01-04',revenue:50000,tip:0});
  current.workRevenue+=50000;current.revenueTotal+=50000;current.netProfit+=50000;
  const deps={ledger:{summary({year,month},user){
    const ym=year+'-'+String(month).padStart(2,'0');
    reads.push([ym,user]);
    return data[ym]??{rows:[],expenses:[],workRevenue:0,tipTotal:0,expTotal:0};
  }}};
  return {reads,data,ask:(question,options)=>incomeTrend({question,deps,uid,now,...options})};
}

test('최근 추이는 이번 달만 오늘까지 집계하고, 빈 달을 기록된 0원과 구분한다',async()=>{
  const {ask,reads}=trendFixture();
  const r=await ask('최근 6개월 수익을 그래프로 보여줘');
  const months=['2026-08','2026-09','2026-10','2026-11','2026-12','2027-01'];
  assert.deepEqual(reads,months.map(ym=>[ym,uid]));
  assert.equal(r.visual.kind,'trend');
  assert.equal(r.visual.metric,'income');
  assert.deepEqual(r.visual.rows,months.map((month,i)=>({month,amount:[null,null,120000,null,160000,150000][i]})));
  assert.match(r.visual.summary,/2026년 8월.*2027년 1월.*총수입\n이번 달.*3일까지/);
  assert.ok(r.answer.startsWith(r.visual.summary));
  assert.match(r.answer,/11월 · 기록 없음\n2026년 12월 · 160,000원/);
  const net=await ask('최근 3개월 순수익 추이');
  assert.deepEqual(net.visual.rows.map(r=>r.amount),[null,0,-20000]);
  assert.doesNotMatch(JSON.stringify(net),/비공개내역|999999/);
});

test('지난 기간과 월별 기본 6개월은 이번 달을 제외하고 완결된 달만 포함한다',async()=>{
  const {ask}=trendFixture();
  const expenses=await ask('지난 3개월 지출 추이');
  assert.equal(expenses.visual.metric,'expenses');
  assert.deepEqual(expenses.visual.rows.map(r=>r.amount),[5000,null,160000]);
  assert.doesNotMatch(expenses.answer,/이번 달|2027년|총수입/);
  const income=await ask('내 수익을 월별로 그래프로 보여줘');
  assert.equal(income.visual.rows.length,6);
  assert.match(income.visual.summary,/2026년 7월.*2026년 12월/);
  assert.equal((await ask('지난 12개월 수입 흐름')).visual.rows.length,12);
});

test('두 달 비교나 불명확한 범위, 타인·민감 정보·변경·금지 요청은 추이 조회를 시작하지 않는다',async()=>{
  const {ask,reads}=trendFixture();
  for(const q of ['이번 달과 지난달 수익 그래프로 비교','최근 2개월 수입 추이','지출 그래프',
    '11월부터 12월까지 월별 수입 추이','내년 3월부터 월별 근무 수익 목표 그래프','월별 수입과 지출 그래프',
    '다른 회원의 최근 6개월 수입 추이','최근 3개월 지출 추이를 저장해','월별 수입 그래프 보여주지 마',
    '로그인 정보와 월별 수익 추이','최근 6개월 수익 그래프 PDF','월별 수익 그래프와 내일 날씨',
    '월별 수입 추이를 지난 3개월과 최근 6개월로 보여줘'])assert.equal(await ask(q),undefined,q);
  assert.equal(await ask('최근 3개월 수입 추이',{uid:0}),undefined);
  assert.equal((await ask('최근 13개월 수입 추이')).uncertain,true);
  assert.deepEqual(reads,[]);
});

test('기록이 한 달뿐이거나 잘못된 자료가 있으면 추이를 그리지 않는다',async()=>{
  const {data,ask}=trendFixture();
  delete data['2026-10'];
  const one=await ask('지난 3개월 수익 추이');
  assert.equal(one.visual,undefined);
  assert.match(one.answer,/두 달 이상/);
  data['2026-12'].revenueTotal++;
  const error=await ask('최근 6개월 수입 추이');
  assert.equal(error.visual,undefined);
  assert.match(error.answer,/확인하지 못해/);
});
