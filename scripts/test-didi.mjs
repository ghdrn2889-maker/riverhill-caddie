// node scripts/test-didi.mjs   — synthetic data only, no API key or network.
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { didiChat, didiHandler } from '../src/didi.mjs';
import { reserve, LIMIT, createInterpreter, MODEL } from '../src/didi-ai.mjs';

let now = Date.parse('2026-12-31T14:59:00Z');
const database = new DatabaseSync(':memory:');
for (let i=0;i<60;i++) assert.equal(reserve(database,1+Math.floor(i/5),now), i<50);
assert.equal(reserve(database,1,now),false);
now += 60000; // KST 새해 · 전날 대화 유지
for(let j=0;j<10;j++) for(let i=0;i<50;i++) {
  assert(reserve(database,1+Math.floor(i/5),now+j*86400000));
}
assert.equal(reserve(database,55,now+10*86400000),false);
assert(reserve(database,55,now+31*86400000));
database.close();
console.log('PASS KST day/month rollover + limits', LIMIT);

const db = new DatabaseSync(':memory:');
now -= 60000;
let calls=0, status=200, returned='gear', no=26, cut=5, outage=false, assigned=false;
const iso='2027-01-01';
const deps={
  now:()=>now, getProfile:id=>({board_name:id===7?'테스트본인':'다른회원', commute_min:25}),
  weather:{getDaily:async()=>outage?null:{[iso]:{code:73,lo:-3,hi:5,pop:55},'2027-01-02':{code:0,lo:4,hi:14,pop:0}},
    getHourly:async()=>({hours:[{date:iso,wind:30},{date:'2026-12-31',wind:70}]})},
  forecastFor:name=>({ok:true,me:name,boardISO:iso,days:[{iso,isBoard:true,danbu:true}],
    mine:{part:'2',no:name==='테스트본인'?no:12,cut,work:assigned,tee:assigned?'10:16 OUT':''}}),
  provisionalCardFor:()=>null,
  commute:()=>({leave:'08:51',arrive:'09:16',standby:'09:26'})
};
const send=async(url,opts)=>{
  calls++;
  assert(url.endsWith(MODEL+':generateContent'));
  assert(!url.includes('secret'));
  assert(!/테스트본인|다른회원|21번째|10:16|스페어 21|55555|private|secret/.test(opts.body));
  assert.equal(JSON.parse(opts.body).generationConfig.maxOutputTokens,96);
  return {ok:status===200,status,json:async()=>({candidates:[{content:{parts:[{text:JSON.stringify({intent:returned,answer:'bad',iso:'bad'})}]}}]})};
};
const ai=createInterpreter({db:()=>db,key:'secret',send,clock:()=>now});
const handle=didiChat(deps,ai);
let context, user={id:7,status:'active'};
async function ask(question,expect,source,options={}) {
  let output,code;
  await handle({user,body:{question,context,user_id:21,board_name:'다른회원',...options},is:()=>true,get:()=>null},{
    set(k,v){assert(v.includes('no-store'));},sendStatus(n){code=n;},json(v){output=v;}
  });
  if(typeof expect==='number'){assert.equal(code,expect);return}
  assert.match(output.answer,expect,question+' => '+output.answer);
  assert(!/bad|다른회원/.test(output.answer));
  if(source)assert.equal(output.source,source,question);
  if(output.context) context=output.context;
  return output;
}
await ask('내일 내 근무 순서랑 날씨 알려줘',/내일 · 01\/01[\s\S]*26번[\s\S]*스페어 21번[\s\S]*20명[\s\S]*눈[\s\S]*-3°C[\s\S]*5°C[\s\S]*55%/,'local');
await ask('그럼 내 앞에 몇 명 있어?',/20명/,'local');
await ask('그럼 바람은?',/30km/,'local');
assert.equal(calls,0);
returned='gear';
await ask('그럼 그날 가방에 뭘 넣어 가면 좋을까?',/핫팩/,'gemini',{context:{...context,extra:'private'}});
returned='gap';
await ask('그럼 몇 팀 더 잡혀야 내 차례야?',/21팀/,'gemini');
returned='why';
await ask('왜 그런 거야?',/5자리를 빼면 스페어 21/,'gemini');
no=24;
await ask('내 앞에 몇 명이야?',/18명/,'local');
await ask('다른 사람 순번도 알려줘',/본인/);
await ask('내일 휴무 신청해줘',/신청/);
await ask('지난주 내 배치표는?',/하루/);
await ask('내일 비 오면 근무 취소야?',/경기과 공지/);
await ask('모레 날씨는?',/14°C/);
await ask('그날 우산 챙겨야 할까?',/01\/02[\s\S]*우산이 꼭 필요해 보이진/,'local');
await ask('그 다음날은?',/하루/);
await ask('내일은?',/55%/);
now+=120000;
await ask('그럼 기온은?',/오늘 · 01\/01[\s\S]*-3/);
outage=true;await ask('날씨는?',/불러올 수 없어요/);outage=false;
returned='unknown';
await ask('출발 언제 해야 돼?',/아직 출발/,'fallback');
assigned=true;no=3;
returned='leave';
await ask('그럼 집에서 언제 나가?',/08:51 출발/,'gemini');
assert.equal(calls,5);
for(let i=0;i<3;i++)assert(reserve(db,7,now)); // two AI requests after midnight
await ask('뭐 입고 갈까?',/핫팩/,'fallback');
await ask('그럼 그날 가방에 뭘 넣어 가면 좋을까?',/핫팩/,'fallback');
await ask('01055555555',/물어보세요/);
await ask('내 순번 알려줘',/3번/,'local');
assert.equal(calls,5);
user={id:8,status:'pending'};await ask('내일 근무',403);
user={id:8,status:'active'};context=null;assigned=false;
await ask('아'.repeat(161),400);await ask('  ',400);
await ask('오늘 내 순번',/12번/,'local');
status=429;
await ask('그럼 몇 팀 더?',/7팀/,'fallback');
await ask('그럼 몇 팀 더?',/7팀/,'fallback');
assert.equal(calls,6);
let output;
await didiHandler(deps)({user,query:{day:'0',topic:'both'}},{set(){},json(x){output=x;}});
assert.equal(output.iso,iso);assert.match(output.answer,/12번[\s\S]*55%/);
assert.equal(calls,6);
db.close();console.log('PASS personal data, follow-ups, refresh, midnight, bounds, invalid model, quota fallback, 429, old app');
