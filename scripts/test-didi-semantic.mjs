// node scripts/test-didi-semantic.mjs — fake records, in-memory quota, stubbed models.
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { catalog, menuIds, planSpec, validTools } from '../src/didi-catalog.mjs';
import { selectServices } from '../src/didi-semantic.mjs';
import { createDidiVoice, LIMIT, reserve } from '../src/didi-ai.mjs';

const uid=84726193;
const question='샘플캐디 윤가상 2037년 11월 27일 968번 타고 번 729431원 정산이랑 채 사진 찾아줄래';
const context={intent:'bundle',ids:['memo','gallery','bogus-reader'],period:'2037-11-27',
  cart:'968',note:'지난 대화의 비공개 내용',file:'secret-image.jpg',email:'fake@example.invalid'};
const menus=['goal','gear','admin','inactive-unlisted','secret-menu','__proto__'];
const topics=['차량번호','카트','골프채','촬영물','전후대조','남은돈','서류발급','팁제외'];
const actions=['number','carts','clubs','compare','net','pdf'];
const selection={topics,menus,follow:true};
const spec=planSpec(selection);
assert.deepEqual(menuIds(menus).sort(),['gear','goal']);
assert.deepEqual(new Set(spec.allowed),new Set([...catalog.map(t=>t.id),'open_goal','open_gear','clarify']));
assert.deepEqual(validTools({tools:actions},spec),actions);
for (const bad of [null,{}, {tools:[]},{tools:'pay'},{tools:[123]},{tools:['weather','weather']},
  {tools:['open_board']},{tools:['__proto__']},{tools:['pay'],args:{uid}},{tools:[...catalog.slice(0,8).map(t=>t.id)]}]) {
  assert.equal(validTools(bad,spec),null);
}
for (const t of [[],['번돈','윤가상'],['다른회원'],['실제변경'],['대상모름'],['지원외'],Array(13).fill('번돈')]) {
  assert.equal(planSpec({topics:t,menus}),null);
}

const run=(labels,ai,extra={})=>selectServices({
  deps:{understand:async()=>labels},uid,question,context,menus,ai,...extra
});
const choose=(labels,ids,extra)=>run(labels,async()=>ids,extra);
const db=new DatabaseSync(':memory:');
const calls=[];
let content=JSON.stringify({tools:actions}),finishReason='STOP';
const send=async(url,options)=>{
  calls.push({url,body:JSON.parse(options.body),headers:options.headers});
  return {ok:true,json:async()=>({candidates:[{finishReason,content:{parts:[{text:content}]}}]})};
};
let now=Date.parse('2037-10-01T11:03:00Z');
const clock=()=>now;
const voice=createDidiVoice({key:'dummy-test-only',db:()=>db,send,clock});
try {
  const result=await run(topics,voice);
  assert.equal(result.source,'gemini');
  assert.deepEqual(result.readers.sort(),['gallery','pay']);
  assert.deepEqual(result.subjects,['cart','club']);
  for (const flag of ['numbers','compare','pdf','expenses','noTip']) assert.equal(result[flag],true,flag);
  assert.equal(calls.length,1);
  const {body}=calls[0];
  const {responseMimeType,responseSchema}=body.generationConfig;
  assert.equal(responseMimeType,'application/json');
  assert.deepEqual(responseSchema.required,['tools']);
  const field=responseSchema.properties.tools;
  assert.equal(field.type,'ARRAY');
  assert.equal(field.items.type,'STRING');
  assert.equal(field.minItems,1);
  assert.equal(field.maxItems,7);
  assert.deepEqual(field.items.enum,spec.allowed);
  assert.equal(body.contents[0].parts[0].text,spec.prompt);
  // Different identity, dates, amounts and dialogue but identical concepts must
  // yield an identical remote request, including its URL and all headers.
  await run(topics,voice,{uid:93841672,question:'전혀다른문장 283571원',context:{intent:'ledger',period:'2039-03'}});
  assert.deepEqual(calls[1],calls[0]);
  const before=calls.length;
  assert.equal(await voice({uid,selection:{topics:['샘플캐디'],menus}}),null);
  assert.equal(calls.length,before);

  const invalid=['not-json','{"tools":["pay"],"raw":"unsafe"}','{"tools":["open_board"]}',
    '{"tools":["wrong-id"]}','{"tools":["pay","pay"]}','{"tools":[]}'];
  for(const [i,text] of invalid.entries()) {
    content=text;
    assert.equal(await voice({uid:100+i,selection}),null,text);
  }
  content=JSON.stringify({tools:['pay']});
  finishReason='MAX_TOKENS';
  assert.equal(await voice({uid:205,selection}),null);
  finishReason='STOP';
  const start=calls.length;
  const one={uid:306,selection:{topics:['번돈']}};
  for(let n=0;n<LIMIT.member;n++) assert.deepEqual(await voice(one),['pay']);
  const capped=await run(['번돈'],voice,{uid:306});
  assert.equal(capped.source,'local');
  assert.deepEqual(capped.readers,['pay']);
  assert.equal(calls.length-start,LIMIT.member);
  const noKey=createDidiVoice({key:'',db:()=>db,send,clock});
  assert.deepEqual((await run(['근무기록'],noKey)).readers,['journal']);
  assert.equal(calls.length-start,LIMIT.member);
  // Existing voice and semantic requests share one quota. Fill the remaining
  // reservations directly, without sending a request for each one.
  let count=calls.length;
  for (let day=0;count<LIMIT.month;day++) {
    const dayEnd=Math.min((day+1)*LIMIT.total,LIMIT.month);
    while(count<dayEnd) assert(reserve(db,10000+count++,clock()));
    const cappedResult=await run(['옷차림'],voice,{uid:1032});
    assert.equal(cappedResult.source,'local');
    assert.deepEqual(cappedResult.readers,['gear']);
    now+=86400000;
  }
  assert.equal((await run(['옷차림'],voice,{uid:1032})).source,'local');
  assert.equal(calls.length-start,LIMIT.member);
  for (const token of [question,'샘플캐디','윤가상','2037','11월','27일','968','729431',String(uid),
    '93841672','전혀다른문장','283571',context.note,context.email,context.file,'bogus-reader',
    'inactive-unlisted','secret-menu','admin','__proto__']) {
    assert(!JSON.stringify(calls).includes(token),'Unexpected private value in model request: '+token);
  }
} finally { db.close(); }
console.log('PASS semantic request privacy, constrained schema, model validation, quota and no-key fallback');

let attempts=0;
const forbidden=async()=>{attempts++;return ['pay'];};
for(const label of ['지원외','대상모름','미등록주제']) assert.equal(await run(['번돈',label],forbidden),null);
for(const label of ['다른회원','실제변경']){
  const blocked=await run(['번돈',label],forbidden);
  assert(blocked.reply?.uncertain);
  assert.equal(blocked.readers,undefined);
  assert(!blocked.reply.choices?.length);
  assert(!JSON.stringify(blocked).includes(context.note));
}
assert.equal(await run(['번돈'],forbidden,{signal:AbortSignal.abort()}),null);
assert.equal(attempts,0);
for (const ids of [['clarify'],['clarify','pay']]) assert.equal(await choose(['번돈'],ids),null);
const wrong=await choose(['기온날씨'],['pay','memo']);
assert.equal(wrong.source,'local');
assert.deepEqual(wrong.readers,['weather']);
assert.deepEqual((await choose(['카트','촬영물'],['clubs'])).subjects,['cart']);
assert.deepEqual((await run(['근무기록','주행거리'],async()=>{throw Error('offline');})).readers.sort(),['journal','mileage']);
assert.equal(await choose(['화면이동','보험'],['open_shield']),null);
for (const [read,topic,navigate] of [['gear','옷차림','설정'],['goal','월목표','월목표']]){
  const lookup=await choose([topic],[read]);
  assert.deepEqual(lookup.readers,[read]);
  assert(!lookup.choices.length);
  const nav=await choose(['화면이동',navigate],['open_'+read]);
  assert.equal(nav.reply.choices[0].menu,read);
  assert(!nav.readers);
  const mistaken=await choose(['화면이동',navigate],[read]);
  assert(!mistaken?.readers?.length,'Screen navigation must not disclose a private record');
}
console.log('PASS unknown/access guards, clarify, wrong-reader recovery, menu visibility, goal and gear separation');

// The interpreter is local. The external model chooses only typed actions.
// Check the resulting records, not just successful structured output.
{
const {createInterpreter}=await import('../src/didi-semantic.mjs');
const {didiChat}=await import('../src/didi.mjs');
let loops=0,decisions=0;
const now=Date.parse('2026-12-15T01:00:00Z'),date='2026-12-14';
let tags=[], commands=[];
const understand=createInterpreter({send:async(url,opts)=>{
  assert.equal(url,'http://127.0.0.1:11434/api/generate');
  assert.equal(opts.redirect,'error');
  assert(!opts.body.includes('secret-image.jpg'));
  loops++;
  return {ok:true,json:async()=>({response:JSON.stringify({topics:tags})})};
}});
const service=didiChat({now:()=>now,understand,retainDays:()=>45,workSettings:()=>({}),
  ledger:{summary:({year,month},id)=>{
    assert.equal(id,uid);assert.equal(year,2026);assert.equal(month,11);
    return {rows:[{date:'2026-11-12',parts:['1'],revenue:150000,tip:10000}],
      expenses:[{date:'2026-11-12',amount:5000}],workRevenue:150000,expTotal:5000,tipTotal:10000};
  }},
  rounds:()=>null,
  cartcheck:{photoHistory:id=>{
    assert.equal(id,uid);
    return [{date,carts:[{no:17}],photos:Object.fromEntries(['intake','exit','club_pre','club_post'].map(k=>[k,'cart_'+date+'_'+k+'_0.jpg']))}];
  }}},async({selection})=>{
    decisions++;
    assert(planSpec(selection));
    assert(!JSON.stringify(selection).includes('고객님'));
    return commands;
  });
async function request(q,prev) {
  let result;
  await service({user:{id:uid,status:'active'},body:{question:q,context:prev,selected:{readers:['memo']}},
    get:()=>null,is:()=>true},{set(){},sendStatus(s){result=s;},json(r){result=r;}});
  assert.equal(typeof result,'object',q);return result;
}
tags=['net_income','pdf'];commands=['net','pdf'];
let r=await request('지난달 기름 넣고 밥 먹고 난 뒤 내 손에 얼마 쥐었는지랑 세무사한테 낼 종이 한 장도 마련해 줘');
assert.equal(r.source,'gemini');assert.equal(r.report.key,'2026-11');assert.equal(r.report.o.exp,true);
assert.match(r.answer,/155,000원/);
tags=['cart','photos','compare'];commands=['compare'];
r=await request('어제 카트 받아서 나갈 때랑 돌려줄 때 모습 나란히 놓아 볼래');
assert.equal(r.context.period,date);assert.equal(r.photos.length,2);assert(r.photos.every(p=>p.kind==='cart'));
assert.equal(r.source,'gemini');assert.equal(decisions,2);
const direct=await request('그날 클럽 전후 사진 비교해줘',r.context);
assert.equal(direct.context.period,date);assert.equal(direct.photos.length,2);
assert(direct.photos.every(p=>p.kind==='club'));assert.equal(loops,2);
tags=['other_user'];commands=['memo'];
r=await request('팀장 자료를 대신 들여다보고 싶어');
assert.equal(r.uncertain,true);assert.equal(decisions,2);assert(!r.report&&!r.photos);
const incomplete=await choose(['차량번호','카트','골프채','촬영물','전후대조','서류발급'],['carts']);
assert(incomplete.pdf&&incomplete.numbers&&incomplete.compare);
assert.deepEqual(incomplete.subjects,['cart','club']);
console.log('PASS end-to-end local interpretation, model-selected net PDF, comparison, follow-up and scope');
}

{
  const {createInterpreter}=await import('../src/didi-semantic.mjs');
  const runLocal=async(question,topics,decision)=>{
    const understand=createInterpreter({send:async(url,opts)=>{
      assert.equal(url,'http://127.0.0.1:11434/api/generate');
      const input=JSON.parse(opts.body);
      return {ok:true,json:async()=>({response:JSON.stringify(input.format.type==='string'?decision:{topics})})};
    }});
    return understand({uid,question});
  };
  assert.deepEqual(await runLocal('지난달 일한 날이랑 총 얼마 받았지?',['work_history','income_goal'],'A'),['근무기록','번돈']);
  assert.deepEqual(await runLocal('이달 목표 대비 부족분',['income_goal'],'B'),['월목표']);
  assert.deepEqual(await runLocal('골프채를 내 눈으로 확인하고 싶어',['equipment_check'],'A'),['골프채','촬영물','전후대조']);
  assert.deepEqual(await runLocal('운전한 카트 점검 표시 했나?',['equipment_check'],'B'),['장비점검']);
  assert.equal(await runLocal('무효 응답',['arbitrary'],null),null);
  console.log('PASS local evidence disambiguation, earnings vs goals and visual comparison vs checks');
}
