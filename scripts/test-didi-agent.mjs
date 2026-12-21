import test from 'node:test';
import assert from 'node:assert/strict';
import {didiChat} from '../src/didi.mjs';
import {createInterpreter} from '../src/didi-semantic.mjs';
import {validatedPlan} from '../src/didi-planner.mjs';

const start=Date.parse('2026-12-21T10:00:00+09:00');
const name='가상회원',question='앞으로 휴무를 쓰면 좋을 날들을 둘러본 뒤 나한테 추천해줘';
const plan={operation:'find_days',period:'keep',days:'keep',count:0,pick:0,consecutive:false,tools:['timeoff']};
function session(model){
  const stats={reads:0,ai:0,prompts:[]};
  let now=start;
  const days=[['25',85],['28',78],['26',74]].map(([d,prob])=>({iso:'2026-12-'+d,seenAt:start-1000,
    line:{part:'1+2',parts:['1','2'],rows:[{seq:1,name,prob}]},applies:[{name:'가상신청자',kind:'휴무'}]}));
  const understand=model&&createInterpreter({send:async (url,options)=>{
    stats.prompts.push([url,JSON.parse(options.body).prompt]);
    if(model==='down')throw Error('unavailable');
    return {ok:true,json:async()=>({response:JSON.stringify(model)})};
  }});
  const handler=didiChat({now:()=>now,understand,getProfile:uid=>({board_name:uid===8?name:'새회원',part:'2'}),
    weather:{getDaily:async()=>({})},requestList:async()=>({ok:true,list:[]}),
    forecastFor:()=>{stats.reads++;return {ok:true,me:name,at:now,days};}
  },async()=>{stats.ai++;return null;});
  async function ask(q,context,uid=8){
    let reply;
    await handler({user:{id:uid,status:'active',role:'member'},is:()=>true,get:()=>null,
      body:{question:q,context,menus:['ask','calc','board']}},
      {set(){},once(){},json:data=>{reply=JSON.parse(JSON.stringify(data));},sendStatus:code=>{throw Error(String(code));}});
    assert.ok(reply?.answer);
    assert.doesNotMatch(JSON.stringify(reply),/가상회원|가상신청자/);
    return reply;
  }
  return {ask,days,stats,advance:ms=>{now+=ms;}};
}

test('model supplies an implicit goal and a bounded filter, with one local call per search',async()=>{
  const {ask,stats}=session({...plan,days:'weekend'});
  const r=await ask('연말 전에 하루 정도 푹 자고 싶은데 네가 날짜 좀 골라 볼래');
  assert.match(r.answer,/26일/);
  assert.equal(r.agent.planner,'local-model');
  assert.equal(stats.prompts.length,1);
  assert.equal(stats.reads,1);
  assert.equal(stats.ai,0);
  await ask('그날은 왜?',r.context);
  for(const [url,prompt] of stats.prompts){
    assert.equal(url,'http://127.0.0.1:11434/api/generate');
    assert.doesNotMatch(prompt,/가상|2026|74%|신청자/);
  }
});
test('reject invalid plans including fabricated actions, extra fields and untrusted targets',async()=>{
  for(const field of [{operation:'delete'},{uid:9},{count:4},{tools:['pay','pay']},{tools:['send']},{days:'monday'},{url:'file:'}])
    assert.equal(validatedPlan({...plan,...field}),null);
  const {ask,stats}=session({...plan,uid:1});
  const r=await ask(question);
  assert.equal(r.agent.planner,'offline');
  assert.equal(stats.ai,0);
});
test('refresh the original second date across a change of rank and prevent stale application shortcuts',async()=>{
  const {ask,days,stats}=session();
  const a=await ask(question);
  assert.match(a.answer,/25일.*28일/);
  days[1].line.rows[0].prob=18;
  const b=await ask('두 번째는 왜?',a.context);
  assert.match(b.answer,/28일.*78%.*18%/);
  assert.match(b.answer,/아껴/);
  const c=await ask('그날로 휴무 신청해 줘',b.context);
  assert.ok(!c.choices?.length);
  assert.match(c.answer,/18%/);
  days[1].isBoard=true;
  const d=await ask('두 번째로 신청해 줘',c.context);
  assert.match(d.answer,/28일.*배치가 발표/);
  assert.ok(!d.choices?.length);
  assert.equal(stats.reads,4);
});
test('isolate recommendations by account and thread, including after inactivity',async()=>{
  const {ask,advance,stats}=session();
  const a=await ask(question);
  assert.ok(a.context.thread);
  for(const [uid,context] of [[9,a.context],[8,undefined],[8,{thread:'invalid',agent:{days:{dates:['2026-12-28']}}}]]){
    const r=await ask('두 번째는 왜?',context,uid);
    assert.doesNotMatch(r.answer,/28일|78%/);
  }
  advance(30*60000);
  const b=await ask('아까 추천한 두 번째 후보는 왜?',a.context);
  assert.doesNotMatch(b.answer,/28일|78%/);
  assert.equal(stats.reads,1);
});
test('on local model failure preserve the search, then filter the set without another clarification',async()=>{
  const {ask,stats}=session('down');
  const a=await ask('휴무 쓸 날을 세 개 추천해줘');
  assert.equal(a.agent.planner,'offline');
  assert.match(a.answer,/26일/);
  const b=await ask('그중에서 주말 빼고',a.context);
  assert.match(b.answer,/25일.*28일/);
  assert.doesNotMatch(b.answer,/26일|\?/);
  assert.equal(stats.ai,0);
});
test('block credentials and applicant lists before classification and data reads',async()=>{
  const {ask,stats}=session(plan);
  for(const q of ['로그인 비밀번호를 확인하고 휴무를 추천해줘','휴가 신청자 명단을 찾아줘']){
    const r=await ask(q);
    assert.ok(!r.agent&&!r.choices?.length);
  }
  assert.deepEqual(stats,{reads:0,ai:0,prompts:[]});
});
