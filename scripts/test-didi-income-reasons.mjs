import test from 'node:test';
import assert from 'node:assert/strict';
import {didiChat} from '../src/didi.mjs';

const graph='올해 7월부터 지금까지 내 수익을 월별 그래프로 보여줘';
const question='8월에는 왜이렇게 수익이 적지?';
const now=Date.parse('2026-12-21T12:00:00+09:00');
const uid=769;
const days=(month,count)=>Array.from({length:count},(_,i)=>month+'-'+String(i+1).padStart(2,'0'));

// Only Jul/Sep/Nov are other completed months in this chart with records.
// Their mean is 9 days × 160,000원. The older June is outside the chart;
// October is unknown. December is unfinished and has a future record.
function room({calendar=true}={}){
  const rows=[['2026-06',20],['2026-07',9],['2026-08',2],['2026-09',12],['2026-11',6],['2026-12',1]]
    .flatMap(([m,n])=>days(m,n)).concat('2026-12-30')
    .map(date=>({date,revenue:150000,tip:10000,parts:['1'],memo:'정산원문'}));
  const entries=rows.map(({date})=>({date,kind:'work',memo:'비공개메모'}));
  for(const date of days('2026-08',7).slice(2))
    entries.push({date,kind:'off',offType:'sick',memo:'병가사유원문'});
  entries.push({date:'2026-08-08',kind:'off',offType:'sick',excluded:true});
  entries.push({date:'2026-08-09',kind:'off',offType:'off',duty:{kind:'당번'}},
    {date:'2026-08-10',kind:'off'});
  const reads=[],others=[];
  const read=(kind,records)=>({year,month}={},owner)=>{
    reads.push({kind,owner});
    return records.filter(({date})=>(!year||+date.slice(0,4)===year)&&(!month||+date.slice(5,7)===month));
  };
  const unexpected=()=>{others.push('unrelated tool');return null};
  const handler=didiChat({
    now:()=>now,
    // A suggested goal review cannot answer a causal follow-up about a chart.
    understand:{plan:async()=>({operation:'read',period:'keep',days:'keep',count:0,pick:0,
      consecutive:false,tools:['goal','net']})},
    wd:{isWorkDay:d=>d.kind==='work',isWorkDone:d=>d.kind==='work'&&d.date<'2026-12-21'},
    journal:calendar?{listJournal:read('calendar',entries)}:undefined,
    ledger:{summary(span,owner){
      const data=read('ledger',rows)(span,owner),n=data.length;
      return {rows:data,expenses:[],workRevenue:150000*n,tipTotal:10000*n,revenueTotal:160000*n,
        netProfit:160000*n,expTotal:0,goal:2000000,goalRemaining:2000000-160000*n,paidDays:n,workedDays:n};
    },save:unexpected,update:unexpected,delete:unexpected},
    getProfile:unexpected,requestList:unexpected,cartcheck:{getDay:unexpected,photoHistory:unexpected}
  },async()=>null);
  let context;
  return async text=>{
    let out;
    reads.length=0;
    await handler({user:{id:uid,status:'active',role:'member'},is:()=>true,get:()=>null,
      body:{question:text,context,menus:['settle','ask']}},
      {set(){},once(){},json:x=>{out=JSON.parse(JSON.stringify(x))},sendStatus:code=>{out={answer:'HTTP '+code}}});
    if(out.context)context=out.context;
    assert.doesNotMatch(out.answer,/^HTTP /);
    assert.ok(reads.every(r=>r.owner===uid));
    assert.deepEqual(others,[]);
    assert.doesNotMatch(JSON.stringify(out),/정산원문|비공개메모|병가사유원문|2026-12-30/);
    assert.doesNotMatch(JSON.stringify(context??{}),/320000|1440000|병가|offType|sick|memo|amount|rows/);
    return {...out,tools:reads.map(r=>r.kind),body:[out.answer,out.details].filter(Boolean).join('\n')};
  };
}

async function chart(options){
  const ask=room(options);
  const r=await ask(graph);
  assert.equal(r.visual?.kind,'trend',r.answer);
  assert.deepEqual(r.visual.rows.map(r=>r.amount),[1440000,320000,1920000,null,960000,160000]);
  return ask;
}

function explanation(r){
  assert.ok(r.tools.includes('ledger'),r.answer);
  assert.equal(r.report,undefined);
  assert.doesNotMatch(r.body,/달성률|목표|PDF|정산서를|병가 때문(?:입니다|이에요|이야)/);
  assert.match(r.body,/평균/);
}

for(const q of [question,'8월은 다른 달에 비해 왜 이렇게 수입이 적었어?', '8월은 왜 이렇게 낮아?']){
  test('월별 그래프에서 다른 완료 월의 실적과 본인 달력을 함께 설명한다 — '+q,async()=>{
    const ask=await chart();
    const result=await ask(q);
    explanation(result);
    assert.ok(result.tools.includes('calendar'));
    assert.match(result.answer,/8월/);
    assert.match(result.body,/320,000원/);
    assert.match(result.answer,/2(?:일|팀)/);
    assert.match(result.answer,/병가.{0,10}5일|5일.{0,10}병가/);
    assert.match(result.body,/1,440,000원|1,120,000원/);
    assert.match(result.body,/9(?:\.0)?(?:일|팀)/);
  });
}

test('가장 적은 달을 물으면 빈 달이나 아직 끝나지 않은 달을 고르지 않는다',async()=>{
  const ask=await chart();
  const r=await ask('제일 적게 번 달은 왜 수익이 낮았어?');
  explanation(r);
  assert.match(r.answer,/8월/);
  assert.match(r.body,/320,000원/);
});

test('진행 중인 달은 오늘까지의 정산만 포함하고 다른 달도 같은 기간으로 맞춘다',async()=>{
  const ask=await chart();
  const r=await ask('이번 달 수입이 왜 적어?');
  explanation(r);
  assert.match(r.answer,/12월/);
  assert.match(r.answer,/160,000원/);
  assert.match(r.body,/21일까지/);
  assert.match(r.body,/1,160,000원|1,000,000원/);
});

test('이유를 설명한 직후 월만 바꿔도 새 달로 다시 계산한다',async()=>{
  const ask=await chart();
  await ask(question);
  const r=await ask('그럼 9월은?');
  explanation(r);
  assert.match(r.answer,/9월/);
  assert.match(r.body,/1,920,000원|12(?:일|팀)/);
  assert.doesNotMatch(r.answer,/병가.{0,10}5일/);
});

test('이유 다음에 그때의 병가 일수만 물으면 그 달의 달력만 답한다',async()=>{
  const ask=await chart();
  await ask(question);
  const r=await ask('그때 병가가 며칠이었어?');
  assert.ok(r.tools.includes('calendar'),r.answer);
  assert.match(r.answer,/8월/);
  assert.match(r.answer,/병가.{0,10}5일|5일.{0,10}병가/);
  assert.doesNotMatch(r.body,/[\d,]+원|목표|수입|수익|캐디피|순익|팁|PDF/);
  assert.equal(r.report,undefined);
});

test('달력이 없어도 정산 근무량은 설명하며 병가나 휴무를 만들어 내지 않는다',async()=>{
  const ask=await chart({calendar:false});
  const r=await ask(question);
  explanation(r);
  assert.match(r.body,/2(?:일|팀)/);
  assert.doesNotMatch(r.body,/병가.{0,10}\d+일|휴무.{0,10}\d+일|병가 때문/);
});

test('달력상 휴무와 당번이 겹쳐도 휴무 수는 달력과 일치하고 겹친 횟수를 구분한다',async()=>{
  const ask=await chart();
  const result=await ask(question);
  assert.match(result.details,/휴무 2일\(당번·벌당 1일 포함\)/);
  const rest=await ask('그때 휴무는 며칠이었어?');
  assert.match(rest.answer,/휴무 2일\(당번·벌당 1일 포함\)/);
  assert.deepEqual(rest.tools,['calendar']);
});

test('월별 기록 공백은 수입 0원이나 병가로 추정하지 않는다',async()=>{
  const ask=await chart();
  const r=await ask('10월에는 수익이 왜 적지?');
  assert.match(r.body,/기록|자료|내역|확인/);
  assert.doesNotMatch(r.body,/(?<![\d,])0원|병가 때문|목표/);
});

test('그래프를 보고 있어도 타인과 휴가 신청자 명단은 조회할 수 없다',async()=>{
  const ask=await chart();
  for(const q of ['다른 회원의 8월 수익은 왜 적지?', '8월 수익이 낮은 이유와 병가 신청자 명단 보여줘']){
    const r=await ask(q);
    assert.deepEqual(r.tools,[]);
    assert.doesNotMatch(r.body,/[\d,]+원|병가 \d+일/);
  }
});
