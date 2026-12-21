import test from 'node:test';
import assert from 'node:assert/strict';
import {didiChat} from '../src/didi.mjs';
import {createInterpreter} from '../src/didi-semantic.mjs';

const initial='내가 내년 6월 소득세 신고날까지 3천만원 이상을 벌고 싶은데 앞으로 얼마정도를 더 벌어야 하지?';
const correction='아니 김가람인 내 걸 묻는 거잖아';
const now=Date.parse('2026-12-21T18:00:00+09:00');
function fixture(read,understand){
  const calls=[];
  let time=now;
  const ledger={summary:({year,month},uid)=>{
    calls.push({year,month,uid});
    if(read)return read();
    const rows=[['2025-12-25',100000,30000],['2026-01-01',180000,20000],['2026-10-01',300000,50000],
      ['2026-12-21',140000,10000],['2026-12-22',500000,10000]]
      .filter(([date])=>!year||date.startsWith(year+'-')).map(([date,revenue,tip])=>({date,revenue,tip}));
    const expenses=[{date:'2026-06-20',amount:50000},{date:'2026-12-21',amount:25000},{date:'2026-12-25',amount:10000}];
    return {rows,expenses,upcomingRevenue:1500000,goal:6000000,goalRemaining:900000};
  }};
  const wrong=async()=>{calls.push('unrelated');return ['개인메모','장비점검','쓴돈','부별내역','번돈','순번배치'];};
  const handler=didiChat({ledger,now:()=>time,understand:understand||wrong,
    weather:{getDaily:()=>{calls.push('wx');return {'2026-12-22':{code:1,lo:2,hi:6,pop:8}};}}},
    async()=>{calls.push('external');return null;});
  let context;
  return {calls,expire(){time+=31*60000;},async ask(question,uid=83,ctx=context){
    calls.length=0;let out;
    await handler({user:{id:uid,status:'active',role:'member'},is:()=>true,get:()=>null,body:{question,context:ctx}},
      {set(){},once(){},json(v){out=JSON.parse(JSON.stringify(v));},sendStatus(code){out=code;}});
    assert.equal(typeof out,'object',question+' '+out);
    if(out.context)context=out.context;
    return out;
  }};
}

test('목표액은 본인 정산만, 본인 정정은 목표와 기한을 유지하고 사적인 일지를 묶어 읽지 않는다',async()=>{
  const {ask,calls}=fixture();
  for(const q of [initial,correction,'아니 내 거 얘기하는 거야','그럼 얼마 더?']){
    const r=await ask(q);
    assert.match(r.answer,/2027년 6월 목표 30,000,000원까지 29,300,000원/,q+' '+r.answer);
    assert.match(r.answer,/2026년 1월 1일.*팁 포함.*700,000원/);
    assert.doesNotMatch(r.answer,/김가람|메모|점검|6월 30일|다른 회원|휴무|순번/);
    assert.deepEqual(calls,[{year:2026,month:undefined,uid:83}]);
    assert.deepEqual(Object.keys(r.context).sort(),['intent','thread']);
    assert.equal(r.agent.operation,'income_target');
  }
});

test('금액과 조건을 독립적으로 고치고 오늘 이후의 지출과 예정 수익은 빼 둔다',async()=>{
  const {ask}=fixture();
  await ask(initial);
  for(const [q,match] of [
    ['지출을 빼고 다시 계산해 줘',/29,375,000원/],
    ['팁은 제외해 줘',/29,455,000원/],
    ['지출 빼지 마',/29,380,000원/],
    ['팁 빼지마',/29,300,000원/],
    ['그럼 사천만 원이면?',/39,300,000원/],
    ['올해 10월부터 계산해 줘',/39,500,000원/],
    ['오늘부터 계산하면?',/39,850,000원/],
    ['지금부터 새로 계산해 줘',/40,000,000원까지 40,000,000원/],
  ]){const r=await ask(q);assert.match(r.answer,match,q+' '+r.answer);}
});

test('미확인 신고일은 지어내지 않고 하루 기준을 물을 때만 날짜를 요청한다',async()=>{
  const {ask}=fixture();
  await ask(initial);
  const r=await ask('하루에 얼마씩 벌어야 해?');
  assert.match(r.answer,/며칠/);assert.doesNotMatch(r.answer,/달력일|6월 30일/);
  assert.match((await ask('6월 10일이야')).answer,/171일.*171,346원/);
  assert.match((await ask('아니 6월 20일까지야')).answer,/181일/);
});

test('새로 버는 경우, 연도를 넘는 경우와 이미 달성한 경우',async()=>{
  const {ask,calls}=fixture();
  const r=await ask('내년 1월부터 6월까지 3천만 원 벌려면 매달 얼마가 필요해?');
  assert.match(r.answer,/6개월.*5,000,000원/);assert.deepEqual(calls,[]);
  assert.match((await ask('작년 12월부터 내년 6월까지 목표는 1,000,000원')).answer,/170,000원/);
  assert.match((await ask('올해 50만원 벌려면 얼마나 남았지?')).answer,/이미 달성/);
  assert.match((await ask('2027.06.01까지 1억 2천만 원 벌려면?')).answer,/2027년 6월 1일.*119,300,000원/);
});

test('다른 사람, 민감 정보, 조회 금지 요청과 다른 방에서는 사용자 수입을 조회하지 않는다',async()=>{
  for(const q of ['다른 회원 수입 3천만원까지 얼마나 남았어?', '김가상 캐디 수입 3천만 원 목표',
      '내 로그인 정보로 3천만원 목표 확인',initial+' 수입은 보지 마',initial+' 정산내역은 보여주지마']){
    const {ask,calls}=fixture();
    const r=await ask(q);
    assert.ok(r.uncertain||r.answer.includes('열어 보지 않을게요'),q);
    assert.doesNotMatch(r.answer,/700,000|29,300,000/);
    assert.deepEqual(calls,[],q);
  }
  for(const mode of ['new','other','expired','forged']){
    const {ask,calls,expire}=fixture();
    if(mode!=='new')await ask(initial);
    if(mode==='expired')expire();
    const r=await ask(correction,mode==='other'?84:83,mode==='forged'?{target:{amount:42},agent:{current:'target'}}:undefined);
    assert.match(r.answer,/어떤 내용/);assert.deepEqual(calls,[]);
  }
});

test('정산 내역이 비면 0원으로 가정하지 않고 직접 알려준 누계만 대화 안에서 사용한다',async()=>{
  const {ask,calls}=fixture(()=>({rows:[],expenses:[]}));
  assert.match((await ask(initial)).answer,/확정된 수입이 없어요/);
  assert.match((await ask('지금까지 550만 원 벌었어')).answer,/24,500,000원/);
  assert.match((await ask('그럼 매달 얼마씩?')).answer,/24,500,000원.*\n.*5,500,000원/);
  assert.deepEqual(calls,[]);
  assert.match((await ask('3천만 원 이상을 벌고 싶어')).answer,/확정된 수입이 없어요/);
});

test('사용자가 누계와 목표를 함께 주면 정산표와 중복 합산하지 않는다',async()=>{
  for(const q of ['목표가 3000만원이야. 지금까지 1200만원 벌었어. 얼마나 남았어?',
    '1200만원 벌었는데 내년 6월까지 3천만 원이 목표야. 더 얼마나 벌어야 해?']){
    const {ask,calls}=fixture();
    const r=await ask(q);
    assert.match(r.answer,/18,000,000원/);
    assert.match(r.answer,/말씀하신 누적 12,000,000원/);assert.deepEqual(calls,[]);
  }
});

test('모호한 정정에 모델이 무관한 주제를 늘어놔도 실제 도구를 일괄 실행하지 않는다',async()=>{
  const {ask,calls}=fixture();
  const r=await ask('아니 지금 그게 무슨 말이야 내 거라고 했잖아');
  assert.doesNotMatch(r.answer,/메모|점검|지출|정산표|캐디피|순번/);
  assert.equal(calls.some(x=>typeof x==='object'||x==='wx'||x==='external'),false);
});

test('오류, 모호한 금액, 세후 질문에서 계산값을 만들지 않는다',async()=>{
  const {ask}=fixture(()=>{throw Error('unavailable');});
  assert.match((await ask(initial)).answer,/확인하지 못했어요/);
  assert.match((await ask('세후로는?')).answer,/세후 금액을 확인할 수 없어요/);
  assert.match((await ask('매달 5백만원 정도면 돼?')).answer,/전체 목표/);
  assert.match((await ask('3천만원에서 4천만원 목표')).answer,/하나만/);
  assert.match((await ask('2027년 2월 29일까지 4천만원 벌고 싶어')).answer,/날짜/);
  assert.match((await fixture(()=>({rows:[{date:'2026-10-01',revenue:100000,tip:10}],workRevenue:8000})).ask(initial)).answer,/확인하지 못했어요/);
});

test('새 주제에 수익 목표가 끼어들지 않고, 명시적으로 돌아오면 재조회한다',async()=>{
  const {ask,calls}=fixture(undefined,async()=>null);
  await ask(initial);
  const next=await ask('내일 날씨');
  assert.match(next.answer,/6°C/);assert.doesNotMatch(next.answer,/목표/);
  assert.equal(calls.includes('wx'),true);
  assert.match((await ask('아까 목표까지 얼마나 남았지?')).answer,/29,300,000원/);
  assert.notEqual((await ask('이번달과 지난달 순수익 비교해줘')).agent?.operation,'income_target');
});

test('낯선 표현은 로컬 모델이 도구만 선택하고 액수와 기간은 검증된 입력에서만 얻는다',async()=>{
  const modelCalls=[];
  const real=process.argv.includes('--ollama');
  const understand=createInterpreter({send:async(url,options)=>{
    assert.equal(url,'http://127.0.0.1:11434/api/generate');
    const req=JSON.parse(options.body);modelCalls.push(req);
    if(real)return fetch(url,{...options,redirect:'error'});
    return {ok:true,json:async()=>({response:JSON.stringify({operation:'income_target',period:'keep',days:'keep',count:0,pick:0,consecutive:false,tools:['pay']})})};
  }});
  const {ask,calls}=fixture(undefined,understand);
  const r=await ask('내년 4월까지 2천만 원을 바라보고 있어. 지금 페이스로는 얼마나 모자라지?');
  assert.equal(modelCalls[0].format.properties.operation.enum.includes('income_target'),true);
  assert.doesNotMatch(modelCalls[0].prompt,/20,000,000|2천만/);
  assert.equal(r.agent?.planner,'local-model',r.answer);
  assert.match(r.answer,/2027년 4월.*19,300,000원/);
  assert.deepEqual(calls,[{year:2026,month:undefined,uid:83}]);
});
