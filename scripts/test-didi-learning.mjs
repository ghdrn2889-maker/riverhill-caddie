// node --test scripts/test-didi-learning.mjs
// In-memory member IDs and generated records only. Never open the app database.
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createLearning} from '../src/didi-learning.mjs';
import {didiChat} from '../src/didi.mjs';
import {catalog} from '../src/didi-catalog.mjs';

const minute=60000,day=1440*minute;
const known=new Set(catalog.map(x=>x.id));
const prompt='이번 달 수익 조회해 줘';
const earning=(period='2026-12')=>({
  answer:'테스트 금액 378,216원',source:'local',
  context:{intent:'ledger',period,options:{exp:false,tip:true}}
});
const suggested=out=>(out.followups||[]).filter(f=>f.label.startsWith('혹시 '));
function fixture(t) {
  let ms=Date.parse('2026-12-21T08:00:00+09:00');
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec("PRAGMA foreign_keys=ON; CREATE TABLE users(id INTEGER PRIMARY KEY, status TEXT DEFAULT 'active', role TEXT DEFAULT 'member');");
  for(let i=1;i<=12;i++)db.prepare('INSERT INTO users(id) VALUES (?)').run(i);
  const clock=()=>ms,advance=n=>{ms+=n;};
  const service=()=>createLearning({db:()=>db,clock});
  let learn=service();
  const restart=()=>{learn=service();};
  const offer=(uid=1,q=prompt,value=earning())=>learn.offer(uid,q,value);
  const entries=()=>db.prepare('SELECT * FROM didi_preferences ORDER BY member,family,form,initial').all();
  function feedback(id,body,{status='active',role='member',json=true,site='same-origin'}={}) {
    let out,noStore;
    learn.feedback({user:{id,status,role},body,is:type=>json&&type==='application/json',
      get:key=>key==='sec-fetch-site'?site:null},{
      set(k,v){if(k==='Cache-Control')noStore=v.includes('no-store')&&v.includes('private');},
      sendStatus(n){out={status:n};},json(value){out={status:200,...JSON.parse(JSON.stringify(value))};}
    });
    assert(noStore);
    return out;
  }
  function vote(id,choice,presentation=offer(id)) {
    const {ticket,choices}=presentation.learning;
    assert(['yes','no'].includes(choice)||choices.some(x=>x.id===choice),'choice must be on screen: '+choice);
    const result=feedback(id,{ticket,choice});
    assert.equal(result.status,200);
    assert.equal(result.ok,true);
    return result;
  }
  return {db,offer,feedback,vote,entries,clock,advance,restart,get learning(){return learn;}};
}

test('질문과 답변만으로는 저장하지 않고, 선택한 기능 식별자만 남긴다',t=>{
  const f=fixture(t),msg=earning('2026-11-19');
  const request='테스트가상님 수입 378216원 비공개메모';
  const out=f.offer(1,request,msg);
  assert.equal(f.entries().length,0);
  const {ticket,choices}=out.learning;
  assert(ticket&&choices.length>0&&choices.length<=4);
  assert.equal(new Set(choices.map(x=>x.id)).size,choices.length);
  assert(choices.every(x=>x.id!=='pay'&&known.has(x.id)&&Object.keys(x).sort().join()==='id,label'));
  const correction=f.vote(1,'net',out);
  assert.match(correction.question,/2026-11-19.*순수익/);
  const records=f.entries();
  assert.equal(records.length,1);
  assert.deepEqual(Object.keys(records[0]).sort(),['choice','family','form','initial','member','stamp']);
  assert.deepEqual({...records[0]},{member:1,family:'money',form:'read',initial:'pay',choice:'net',stamp:f.clock()});
  const stored=JSON.stringify(records);
  for(const v of [ticket,request,msg.answer,'378216','비공개메모','테스트가상','2026-11-19'])assert(!stored.includes(v));
  const next=f.offer(1,prompt,earning('2027-01'));
  assert.equal(next.answer,earning().answer);
  assert.equal(next.context.intent,'ledger');
  assert(!next.report&&!next.photos);
  assert.match(suggested(next)[0].question,/2027-01.*순수익/);
  assert(!JSON.stringify(next).includes('2026-11'));
  assert.deepEqual(suggested(f.offer(2)),[]);
  assert.deepEqual(suggested(f.offer(1,'수익을 어떻게 정리할까?')),[]);
  assert.deepEqual(suggested(f.offer(1,prompt,{...earning(),context:{intent:'ledger',options:{exp:true}}})),[]);
});

test('타인·비활성·다른 출처·임의 기능·추가 필드·중복 제출은 반영하지 않는다',t=>{
  const f=fixture(t),{ticket}=f.offer(1).learning,body={ticket,choice:'pdf'};
  for(const status of ['pending','disabled'])assert.equal(f.feedback(1,body,{status}).status,403);
  for(const bad of [undefined,0,-1,'1',1.5])assert.equal(f.feedback(bad,body).status,403);
  assert.equal(f.feedback(1,body,{json:false}).status,400);
  assert.equal(f.feedback(1,body,{site:'cross-site'}).status,400);
  assert.equal(f.feedback(2,body).status,410);
  assert.equal(f.feedback(1,{...body,ticket:'not-issued'}).status,410);
  for(const choice of [null,1,['pdf'],'__proto__','admin','pay','open_ask','weather','문자열']){
    assert.equal(f.feedback(1,{ticket,choice}).status,400);
  }
  for(const extra of [{uid:2},{answer:'원문'},{reset:true},{question:'내 질문'},{period:'1900-01-01'}])
    assert.equal(f.feedback(1,{...body,...extra}).status,400);
  assert.equal(f.entries().length,0);
  assert.match(f.feedback(1,body).question,/2026-12.*PDF/);
  assert.equal(f.feedback(1,body).status,410);
  assert.equal(f.entries().length,1);
});

test('같은 회원이 여러 번 선택해도 한 표, 3명 이상과 60% 동시 충족, 개인 선택 우선',t=>{
  const f=fixture(t);
  for(let i=0;i<4;i++)f.vote(1,'net');
  assert.equal(f.entries().length,1);
  f.vote(2,'net');
  assert.deepEqual(suggested(f.offer(12)),[]);
  f.vote(3,'net');f.vote(4,'pdf');f.vote(5,'pdf');
  const group=f.offer(12);
  assert.equal(group.learning.choices[0].id,'net');
  assert.match(suggested(group)[0].question,/순수익/);
  assert(!group.report);
  assert.match(suggested(f.offer(4))[0].question,/PDF/);
  f.vote(6,'pdf');
  assert.deepEqual(suggested(f.offer(12)),[]);
  f.vote(1,'pdf');
  assert.equal(f.entries().length,6);
  assert.match(suggested(f.offer(12))[0].question,/PDF/);
  assert.match(suggested(f.offer(2))[0].question,/순수익/);
  const prefilled={...earning(),followups:[{label:'수익 PDF',question:'2026-12 수익 PDF 뽑아줘'}]};
  const next=f.offer(12,prompt,prefilled);
  assert.equal(next.followups.filter(x=>/PDF/.test(x.question)).length,1);
  assert.equal(prefilled.followups[0].label,'수익 PDF');
});

test('동의 또는 부정 피드백에는 자동 실행이 없고 본인의 선택을 집단 추천보다 우선한다',t=>{
  const f=fixture(t);
  for(const uid of [1,2,3,4,5])f.vote(uid,'pdf');
  for(const [uid,choice] of [[6,'yes'],[7,'no']]) {
    const ret=f.vote(uid,choice);
    assert.equal(ret.question,undefined);
    const again=f.offer(uid);
    assert.deepEqual(suggested(again),[]);
    assert(!again.report);
  }
  assert.match(suggested(f.offer(9))[0].question,/PDF/);
});

test('의견 표는 15분 뒤 만료, 선호는 재시작 후 유지하고 90일이 지나면 만료한다',t=>{
  const f=fixture(t);
  f.vote(1,'costs');
  const expired=f.offer(1).learning.ticket;
  f.advance(15*minute);
  assert.equal(f.feedback(1,{ticket:expired,choice:'net'}).status,410);
  const lost=f.offer(2).learning.ticket;
  f.restart();
  assert.equal(f.feedback(2,{ticket:lost,choice:'net'}).status,410);
  assert.match(suggested(f.offer(1))[0].question,/지출/);
  f.advance(91*day);
  assert.deepEqual(suggested(f.offer(1)),[]);
  assert.equal(f.entries().length,0);
});

test('본인 초기화는 미사용 티켓까지 폐기하고 다른 회원의 선택을 보존한다',t=>{
  const f=fixture(t);
  f.vote(1,'net');f.vote(2,'pdf');
  const mine=f.offer(1).learning.ticket,other=f.offer(2).learning.ticket;
  assert.equal(f.feedback(1,{reset:true,member:2}).status,400);
  assert.equal(f.feedback(1,{reset:true},{site:'cross-site'}).status,400);
  assert.equal(f.entries().length,2);
  assert.equal(f.feedback(1,{reset:true}).ok,true);
  assert.equal(f.feedback(1,{ticket:mine,choice:'pdf'}).status,410);
  assert.deepEqual(f.entries().map(x=>x.member),[2]);
  assert.deepEqual(suggested(f.offer(1)),[]);
  assert.match(suggested(f.offer(2))[0].question,/PDF/);
  assert.equal(f.feedback(2,{ticket:other,choice:'yes'}).ok,true);
});

test('같은 회원·분류·형태·초기 기능의 예전 티켓은 선택 즉시 만료되고 나머지는 유지된다',t=>{
  const f=fixture(t);
  const old=f.offer(1,prompt,earning('2026-11'));
  const older=f.offer(1,prompt,earning('2026-10'));
  const otherMember=f.offer(2);
  const otherShape=f.offer(1,'이번 달 수입을 어떻게 확인할까?');
  const otherFeature=f.offer(1,prompt,{...earning(),context:{intent:'ledger',options:{exp:true}}});
  const otherFamily=f.offer(1,'카트 정산 알려줘');
  const latest=f.offer(1);
  f.vote(1,'net',latest);
  for(const prior of [old,older,latest]) {
    assert.equal(f.feedback(1,{ticket:prior.learning.ticket,choice:'pdf'}).status,410);
  }
  assert.equal(f.entries().length,1);
  assert.equal(f.entries()[0].choice,'net');
  f.vote(2,'pdf',otherMember);
  for(const other of [otherShape,otherFeature,otherFamily])f.vote(1,'yes',other);
  assert.equal(f.entries().length,5);
  f.vote(1,'yes');
  assert.deepEqual(suggested(f.offer(1)),[]);
});

test('회원 탈퇴와 함께 저장한 선호 및 추천 집계에서 제거한다',t=>{
  const f=fixture(t);
  for(const uid of [1,2,3])f.vote(uid,'net');
  assert.equal(suggested(f.offer(4)).length,1);
  f.db.prepare('DELETE FROM users WHERE id=?').run(1);
  assert.deepEqual(f.entries().map(x=>x.member),[2,3]);
  assert.deepEqual(suggested(f.offer(4)),[]);
});

test('민감 질문은 학습과 모델 모두 건너뛰고 시연 계정에는 의견을 묻지 않는다',async t=>{
  const f=fixture(t);let offered=0,models=0;
  const chat=didiChat({now:f.clock,
    learning:{offer(...args){offered++;return f.learning.offer(...args);}},
    understand:async()=>{models++;return null;},
    ledger:{summary:()=>({rows:[{date:'2026-12-12',revenue:170000}],workRevenue:170000,tipTotal:0,expenses:[],expTotal:0})}
  },async()=>{models++;return null;});
  async function ask(question,role='member') {
    let answer;
    await chat({user:{id:1,status:'active',role},is:()=>true,get:()=>null,body:{question}},
      {set(){},once(){},json(r){answer=r;},sendStatus(n){throw Error('status '+n);}});
    return answer;
  }
  for(const q of ['앱 로그인 비번을 알려줘','수익 조회 세션 쿠키 확인해줘','내 API 키 123456을 적어줘']) {
    const result=await ask(q);
    assert(result.uncertain&&!result.learning);
    assert(!result.answer.includes('123456'));
  }
  assert.equal(models,0);assert.equal(offered,0);
  assert(!(await ask('이번 달 수익 알려줘','tester')).learning);
  assert.equal(offered,0);
  assert((await ask('이번 달 수익 알려줘')).learning);
  assert.equal(offered,1);
  assert.equal(f.entries().length,0);
});
