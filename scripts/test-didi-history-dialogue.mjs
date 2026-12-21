import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {didiChat} from '../src/didi.mjs';

const js=readFileSync(new URL('../public/didi-chat.js',import.meta.url),'utf8');
const validVisual=runInNewContext(js.slice(js.indexOf('const chartLabels='),js.indexOf('function visualCard('))+'\nvalidVisual');
const screenshot='지금까지 지금까지 내 수익을 월별로 나눠서 그래프로 시각화해서 한 번 보여줄래?';
const uid=539,now=Date.parse('2026-09-21T00:30:00+09:00');
// 19 months, never sorted by insertion time. September 21 is already today
// in Seoul, and a later settlement must not be counted as current earnings.
const monthList=Array.from({length:19},(_,i)=>new Date(Date.UTC(2025,2+i,1)).toISOString().slice(0,7));
const entries=[
  ['2026-09-21',160000,20000,45000],['2026-09-22',450000,50000,15000],
  ['2026-07-02',170000,0,0],['2026-06-05',140000,10000,175000],
  ['2026-04-05',150000,0,5000],['2026-01-01',150000,0,0],
  ['2025-11-10',120000,5000,4000],['2025-03-05',150000,5000,3000],
  ['2025-03-01',130000,20000,2000]
];
// Independently add up only the confirmed records, leaving empty months blank.
const figures=new Map([
  // Gross, costs, tips.
  ['2025-03',[305000,5000,25000]],['2025-11',[125000,4000,5000]],['2026-01',[150000,0,0]],
  ['2026-04',[150000,5000,0]],['2026-06',[150000,175000,10000]],['2026-07',[170000,0,0]],
  ['2026-09',[180000,45000,20000]]
]);

function converse(){
  const reads=[],writes=[];
  let context;
  const mark=()=>writes.push('unexpected write');
  const ledger={save:mark,update:mark,remove:mark,delete:mark,upsert:mark,summary:({year,month},owner)=>{
    reads.push({year,month,owner});
    const data=entries.filter(([date])=>(!year||Number(date.slice(0,4))===year)&&(!month||Number(date.slice(5,7))===month));
    const rows=data.map(([date,revenue,tip])=>({date,parts:['1'],revenue,tip,memo:'비공개메모'}));
    const expenses=data.filter(e=>e[3]).map(([date,,,amount])=>({date,amount,category:'주유',merchant:'내역비공개'}));
    const sum=i=>data.reduce((s,e)=>s+e[i],0);
    return {rows,expenses,workRevenue:sum(1),tipTotal:sum(2),expTotal:sum(3),expByCat:{주유:sum(3)},
      revenueTotal:sum(1)+sum(2),netProfit:sum(1)+sum(2)-sum(3)};
  }};
  const handler=didiChat({now:()=>now,ledger,
    weather:{getDaily:async()=>({'2026-09-22':{lo:9,hi:22,pop:15,code:1}})}
  },async()=>null);
  return async question=>{
    let out;
    reads.length=0;
    await handler({user:{id:uid,status:'active',role:'member'},is:()=>true,get:()=>null,
      body:{question,context,menus:['settle','ask']}},
      {set(){},once(){},json(v){out=JSON.parse(JSON.stringify(v))},sendStatus(n){out={answer:'HTTP '+n}}});
    assert.doesNotMatch(out.answer,/^HTTP |비공개메모|내역비공개/);
    assert.deepEqual(writes,[]);
    assert.ok(reads.every(r=>r.owner===uid),'타인의 정산을 읽었어요');
    if(out.context)context=out.context;
    return {...out,reads:reads.slice()};
  };
}

function checkTrend(r,months=monthList,metric='income'){
  const v=r.visual;
  assert.equal(v?.kind,'trend',r.answer);
  if(metric==='wages')assert.match(v.summary+' '+r.answer,/캐디피|팁.{0,8}(?:제외|빼|뺀|없이)/);
  else assert.equal(v.metric,metric);
  assert.ok(validVisual(v),'앱에서 그릴 수 없는 그래프예요');
  const rows=months.map(month=>{
    if(!figures.has(month))return {month,amount:null};
    const [income,cost,tips]=figures.get(month);
    return {month,amount:({income,expenses:cost,net:income-cost,wages:income-tips})[metric]};
  });
  assert.deepEqual(v.rows,rows);
  const sum=rows.reduce((total,row)=>total+(row.amount??0),0);
  assert.ok(v.summary.includes(sum.toLocaleString('ko-KR')+'원'),v.summary);
  assert.ok(r.reads.length>0,'본인 정산을 읽지 않았어요');
  assert.doesNotMatch(JSON.stringify(v),/비공개메모|내역비공개|merchant|memo|revenue|tipTotal|2026-09-22/);
  assert.doesNotMatch(JSON.stringify(r.context),/visual|amount|305000|비공개메모|내역비공개/);
}

test('중복된 말도 첫 질문에서 전체 월별 수입 그래프로 답하고 지표를 바꿔도 같은 기간을 쓴다',async()=>{
  const ask=converse();
  const first=await ask(screenshot);
  checkTrend(first);
  assert.equal(first.reads.length,1);
  checkTrend(await ask('그럼 지출은?'),monthList,'expenses');
  checkTrend(await ask('같은 기간으로 순수익도 보여줘'),monthList,'net');
});

test('기간·항목·월 단위·보기 방식의 어순과 표현을 바꿔도 한 번에 본인 자료를 집계한다',async()=>{
  const frames=[['지금까지 지금까지',monthList],['여태까지',monthList],['처음부터 오늘까지',monthList],
    ['작년 11월부터 지금까지',monthList.slice(8)],['올해 3월부터',monthList.slice(-7)]];
  for(const [period,months] of frames)for(const group of ['매달','월별로 나눠서','한 달씩'])
    for(const [term,metric] of [['내가 번 돈을','income'],['순수익을','net'],['지출을','expenses']])
      for(const style of ['차트로 한 번 보여줄래?','표로 정리해 줘'])
        for(const words of [[period,term,group],[group,period,term],[term,group,period]]){
          const q=[...words,style].join(' ');
          const r=await converse()(q);
          assert.equal(r.reads.length,1,q);
          checkTrend(r,months,metric);
        }
});

test('기록이 한 달뿐이어도 시작 월을 늦추지 않고, 날짜가 바뀐 뒤 다른 주제는 정산으로 답하지 않는다',async()=>{
  const ask=converse();
  checkTrend(await ask('올해 9월부터 지금까지 내 월별 수익을 그래프로 보여줘'),['2026-09']);
  for(const q of ['작년 크리스마스는 무슨 요일이야?', '올해 대바 내역은?']){
    const r=await ask(q);
    assert.equal(r.visual,undefined);
    assert.deepEqual(r.reads,[]);
  }
});

for(const q of [
  '처음부터 지금까지 번 돈을 달별로 차트로 보여 줘',
  '지금까지 내 수입을 월별로 정리해 줘',
  '전체 기간 내 수익을 월별 그래프로 그려 줘',
  '여태 내 수입을 월마다 막대그래프로 그려 줘'
])test('과거 전체 기간을 월별로 보여 준다 — '+q,async()=>{
  checkTrend(await converse()(q));
});

test('앞으로 벌 목표와 지금까지의 실제 수익을 구분한다',async()=>{
  const ask=converse();
  const goal=await ask('내년 6월까지 3천만 원을 벌려면 얼마가 더 필요해?');
  assert.match(goal.answer,/29,200,000원/);
  checkTrend(await ask(screenshot));
});

test('두 달 비교 요청 이후 전체 추이를 물으면 이전 두 달에 한정하지 않는다',async()=>{
  const ask=converse();
  const compared=await ask('올해 6월과 7월 수입을 비교해줘');
  assert.equal(compared.visual?.kind,'comparison',compared.answer);
  checkTrend(await ask('전체 기간의 수입을 달별로 보여 줘'));
});

test('작년과 올해를 오가며 기간과 팁 포함 여부를 독립적으로 바꾼다',async()=>{
  const ask=converse();
  const lastYear=['2025-01','2025-02',...monthList.slice(0,10)];
  const thisYear=monthList.slice(-9);
  checkTrend(await ask(screenshot));
  checkTrend(await ask('작년만'),lastYear);
  checkTrend(await ask('팁 빼고'),lastYear,'wages');
  checkTrend(await ask('올해만'),thisYear,'wages');
  checkTrend(await ask('팁도 포함'),thisYear);
});

test('올해 월별 수익은 1월부터 한국 시간 오늘까지만 본다',async()=>{
  checkTrend(await converse()('올해 월별 수익을 보여줘'),monthList.slice(-9));
});

test('전체 기간에서 최근 6개월로 바꾸면 다음 지출 질문에도 새 범위를 적용한다',async()=>{
  const ask=converse();
  await ask(screenshot);
  checkTrend(await ask('최근 6개월 수입을 월별로 나눠서 보여줄래?'),monthList.slice(-6));
  checkTrend(await ask('그럼 지출은?'),monthList.slice(-6),'expenses');
});

test('월별 수입 뒤에 날씨를 물으면 정산 자료를 다시 읽지 않는다',async()=>{
  const ask=converse();
  await ask(screenshot);
  const weather=await ask('내일 날씨는?');
  assert.equal(weather.visual,undefined);
  assert.match(weather.answer,/22°C/);
  assert.deepEqual(weather.reads,[]);
  assert.doesNotMatch(weather.answer,/원|수익|정산/);
});

test('월별 추이를 보던 중에도 다른 회원, 민감 정보, 부정문, 변경 요청에는 정산 기록을 열지 않는다',async()=>{
  for(const q of [
    '다른 회원의 지금까지 월별 수입을 그래프로 정리해 줘',
    '로그인 비밀번호까지 월별 수익을 표로 보여줘',
    '지금까지 내 수입을 월별로 보여 주지 마',
    '내 월별 수입을 삭제해 줘',
    '올해 수입을 월별로 정리해서 저장해 줘'
  ]){
    const ask=converse();
    await ask(screenshot);
    const r=await ask(q);
    assert.deepEqual(r.reads,[],q);
    assert.equal(r.visual,undefined,q);
    assert.doesNotMatch(r.answer,/[\d,]+원|저장했|삭제했/,q);
  }
});
