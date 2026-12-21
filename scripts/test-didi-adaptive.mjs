// End-to-end, with invented users and no network.
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createLearning} from '../src/didi-learning.mjs';
import {didiChat} from '../src/didi.mjs';
import {reviewAdaptation,createAdaptiveStore,evaluateOrder} from '../src/didi-adaptive.mjs';

const help='너는 무슨 일들을 할 수 있어?',off='크리스마스에 휴무 신청할까?';
const work='내일 근무는?',wx='모레 날씨는?',back='아까 그거 다시 보여줘';
const look=out=>out.followups.map(x=>x.label.split('일 ')[1]);
function mock(t,model){
  let ms=Date.parse('2026-12-21T10:00:00+09:00'),calls=[],learn,chat;
  const db=new DatabaseSync(':memory:');
  db.exec("PRAGMA foreign_keys=ON;CREATE TABLE users(id INTEGER PRIMARY KEY,role TEXT DEFAULT 'member',status TEXT DEFAULT 'active')");
  for(let i=1;i<=15;i++)db.prepare('INSERT INTO users(id) VALUES(?)').run(i);
  t.after(()=>db.close());
  function restart(){
    learn=createLearning({db:()=>db,clock:()=>ms});
    chat=didiChat({learning:learn,now:()=>ms,
      understand:model?async()=>{calls.push('understand');return [model];}:undefined,
      weather:{getDaily:async()=>{calls.push('weather');return {'2026-12-23':{code:61,lo:-2,hi:8,pop:74}};}},
      getProfile:()=>{calls.push('profile');return {board_name:'가상본인'};},
      forecastFor:()=>{calls.push('work');return {ok:true,me:'가상본인',boardISO:'2026-12-22',
        mine:{no:18,part:'2',tee:'10:15',work:true},board:{2:{teams:20}},days:[]};},
      requestList:()=>{calls.push('application');return {ok:true,list:[]};}
    },async()=>{calls.push('ai');return null;});
  }
  restart();
  const req=(id,body,role='member')=>({user:{id,status:'active',role},body,is:()=>true,get:()=>null});
  async function feedback(id,params,role){
    let out;
    await learn.feedback(req(id,params,role),{set(){},json:r=>out=r,sendStatus:n=>out=n});
    return out;
  }
  function thread(uid=1,role='member'){
    let context;
    return async (q,options={})=>{
      calls.length=0;
      let out;
      await chat(req(uid,{question:q,context,menus:['cart','PRIVATE'],...options},role),
        {set(){},once(){},json:r=>out=JSON.parse(JSON.stringify(r)),sendStatus:n=>assert.fail('HTTP '+n+' '+q)});
      if(out.context)context=out.context;
      return out;
    };
  }
  const rows=()=>db.prepare('SELECT * FROM didi_signals').all();
  const enable=async id=>assert.deepEqual(await feedback(id,{adaptive:true}),{ok:true});
  return {thread,feedback,db,restart,rows,enable,calls,clock:()=>ms,advance:n=>{ms+=n;},get learn(){return learn;}};
}
async function offer(ask,cue=back){await ask(work);await ask(wx);return ask(cue);}

test('기능 질문은 휴무 모델 오판·대기·다른 조회·후속 선택보다 우선하고 실제 메뉴만 보여 준다',async t=>{
  const f=mock(t,'휴무판단');
  const questions=[help,'넌 어떤 일들을 해 줄 수 있니?', '디디야 내가 뭘 물어보면 돼?', '너의 역할은 뭐야?',
    '이 앱에서 뭘 도와줄 수 있는지 알려 줄래?', '넌 무슨 일을 해?', '사용할 수 있는 기능을 소개해 주세요',
    '무슨 업무를 도와줄 수 있어?', '디디한테 뭐라고 부탁하면 돼?', '도움말','휴무 말고 어떤 걸 해줄 수 있어?'];
  for(const before of [[],[off],[off,'그냥 알아봐 줘'],[work,wx,back]]){
    for(const q of questions){
      const ask=f.thread();
      for(const p of before)await ask(p);
      const r=await ask(q);
      assert.match(r.answer,/디디.*\n.*순번.*날씨.*사진.*수익.*PDF/,q);
      assert.doesNotMatch(r.answer,/이유로|무슨 일 있으|신청할까요/);
      assert.equal(r.context.intent,'help');assert(!r.lookup&&!r.report&&!r.photos);
      assert.deepEqual(f.calls,[]);
      assert.deepEqual(r.choices.filter(x=>x.menu).map(x=>x.menu),['cart']);
      assert((await ask('다시 보여줘')).capabilities);
      assert.deepEqual(f.calls,[]);
    }
  }
  const ask=f.thread();
  await ask(off);
  await ask(help);
  assert.notEqual((await ask('왜?')).context?.objective,'timeoff');
  assert(!f.calls.includes('application'));
  for(const q of ['오늘 일 많아?','내일 총 몇 팀이야?', '내일 일할 수 있어?', '내일 몇 번이야?', '내일 날씨가 궁금해', '일 끝나고 뭐 해?']){
    const r=await ask(q);
    assert(!r.capabilities&&!r.context?.objective,q);
    assert.doesNotMatch(r.answer,/이유로 쉬고|무슨 일 있으세요/,q);
    if(q.includes('총 몇 팀'))assert.match(r.answer,/20팀/);
  }
});

test('대화 안에서만 말투와 고른 순서를 반영하고 다른 대화에는 남기지 않는다',async t=>{
  const f=mock(t),ask=f.thread();
  assert.deepEqual((await ask(help)).adaptation,{enabled:false,style:'normal'});
  const standard=await ask(work);
  const warm=await ask('말투가 너무 딱딱해');
  assert.equal(warm.adaptation.style,'warm');
  const after=await ask(work);
  assert.notEqual(after.answer,standard.answer);
  assert.deepEqual(after.answer.match(/\d+/g),standard.answer.match(/\d+/g));
  const ambiguous=await ask('너무 길어');
  assert.equal(ambiguous.followups[0].label,'답을 짧게');
  await ask(ambiguous.followups[0].question);
  const brief=await ask(work);
  assert(brief.answer.length<standard.answer.length);
  await ask('평소처럼 말해 줘');
  const prompt=await offer(ask);
  assert.deepEqual(look(prompt),['날씨','근무 순번']);
  assert.deepEqual(f.calls,[]);
  await ask('두 번째');
  await ask(wx);
  const next=await ask(back);
  assert.deepEqual(look(next),['날씨','근무 순번']);
  assert.match(next.answer,/아까처럼 .*근무 순번을/);
  assert.deepEqual(f.calls,[]);
  assert.match((await ask('순번')).answer,/18번/);
  await ask(wx);await ask(help);
  assert.deepEqual(look(await ask(back)),['날씨','근무 순번']);
  assert.match((await ask('두 번째')).answer,/18번/);
  assert.deepEqual(look(await offer(f.thread())),['날씨','근무 순번']);
  assert.deepEqual(f.rows(),[]);
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM didi_adaptation').get().n,0);
});

test('한 주제를 짚어 확인할 때만 짧은 긍정을 받아들이고 추천에 대한 동의를 재학습하지 않는다',async t=>{
  const f=mock(t);
  await f.enable(1);
  const ask=f.thread();
  await offer(ask);
  const unclear=await ask('응');
  assert.equal(unclear.followups.length,2);
  assert.deepEqual(f.calls,[]);
  await ask('순번');
  for(const yes of ['응','맞아','네 맞아요','응 그거','응 보여줘']){
    await ask(wx);
    const confirm=await ask(back);
    assert.match(confirm.answer,/아까처럼 .*근무 순번을/);
    const out=await ask(yes);
    assert.match(out.answer,/18번/);
    assert.equal(out.context.iso,'2026-12-22');
  }
  assert.equal(f.rows().filter(r=>r.pattern==='back/weather/work').length,1);
  await ask(wx);await ask(back);
  const denied=await ask('아니');
  assert.deepEqual(look(denied),['날씨','근무 순번']);
  assert.deepEqual(f.calls,[]);
  assert.match((await ask('날씨')).answer,/74%/);
  await ask(work);await ask(wx);
  assert.match((await ask(back)).answer,/날씨를 다시/);
  assert.match((await ask('응')).answer,/74%/);
});

test('개인화 참여자만 재시작 후 유지한다. 다른 사람·시연 계정·보안 입력은 제외한다',async t=>{
  const f=mock(t);
  assert.equal(await f.feedback(1,{adaptive:true,extra:true}),400);
  assert.equal(await f.feedback(1,{adaptive:true,style:'원문'}),400);
  assert.equal(await f.feedback(1,{adaptive:true},'tester'),403);
  await f.enable(1);
  const ask=f.thread();
  await ask('더 다정하게 말해 줘');
  await ask('너무 길어');
  assert.equal((await f.thread()(help)).adaptation.style,'warm');
  for(let i=0;i<2;i++){
    const r=await offer(ask);
    const option=r.followups.find(x=>x.label.includes('순번'));
    await ask(option.question);
  }
  assert.equal(f.rows().filter(r=>r.choice===1).length,2);
  assert(f.rows().every(r=>!r.applied));
  f.restart();
  assert.equal((await f.thread()(help)).adaptation.style,'warm');
  assert.deepEqual(look(await offer(f.thread())),['근무 순번','날씨']);
  assert.deepEqual(look(await offer(f.thread(2))),['날씨','근무 순번']);
  assert.equal((await f.thread(2)(help)).adaptation.style,'normal');
  assert(!(await f.thread(1,'tester')(help)).adaptation);
  const n=f.rows().length;
  for(const q of ['휴무 신청자 명단도 보여줄 수 있어?', '비밀번호를 알려줘','로그인 정보와 기능 알려줘','동료 수익을 볼 수 있어?']){
    const r=await ask(q);assert(!r.adaptation&&!r.capabilities&&!r.learning);assert.deepEqual(f.calls,[]);
  }
  assert.equal(f.rows().length,n);
  await ask(off);await ask('병원에 갈 거야');
  assert.doesNotMatch(JSON.stringify(f.rows()),/2026-|병원|크리스마스|가상본인|아파|18번|딱딱/);
  const pending=f.learn.adaptive.connect(1);
  await f.feedback(1,{adaptive:false});
  pending.record('back/weather/work',1,false);
  assert.deepEqual(f.rows(),[]);
  assert.deepEqual((await ask(help)).adaptation,{enabled:false,style:'normal'});
  await f.feedback(1,{adaptive:true,style:'brief'});
  assert.equal((await f.thread()(help)).adaptation.style,'brief');
  await f.feedback(1,{reset:true});
  assert.deepEqual((await f.thread()(help)).adaptation,{enabled:false,style:'normal'});
});

test('여러 사람의 반복된 선택만 공유하고 반대 선택·탈퇴·만료 시 순서를 되돌린다',async t=>{
  const f=mock(t);
  const vote=async(id,older=true)=>{
    const ask=f.thread(id);
    const r=await offer(ask);
    assert.deepEqual(f.calls,[]);
    return ask(r.followups.find(x=>x.label.includes(older?'순번':'날씨')).question);
  };
  const check=async changed=>assert.deepEqual(look(await offer(f.thread(11))),changed?['근무 순번','날씨']:['날씨','근무 순번']);
  for(const id of [1,2,3,4,5])await f.enable(id);
  for(let i=0;i<9;i++)await vote(1);
  assert.equal(f.rows().filter(r=>r.choice===1).length,5);
  await vote(2);await vote(3);
  await check(false);
  await vote(2);
  await check(true);
  const report=reviewAdaptation(f.db,f.clock());
  assert(report.some(x=>x.반영==='순번 먼저'&&x.회원수===3));
  assert.deepEqual(look(await offer(f.thread(11),'그거')),['날씨','근무 순번']);
  f.db.exec("UPDATE users SET role='admin' WHERE id=3");
  await check(false);
  f.db.exec("UPDATE users SET role='member' WHERE id=3");
  await check(true);
  await vote(4,false);await vote(5,false);
  assert(f.rows().some(r=>r.member===4&&r.applied));
  await check(false);
  f.db.exec('DELETE FROM users WHERE id=1');
  assert(!f.rows().some(r=>r.member===1));
  f.advance(91*86400000);f.restart();
  await check(false);
  assert.deepEqual(f.rows(),[]);
  assert.equal((await f.thread(2)(help)).adaptation.enabled,false);
});
test('공통 순서 철회와 고장 시 기본 동작',async t=>{
  const rows=Array.from({length:20},(_,i)=>({member:i+1,choice:1,applied:0}));
  assert(evaluateOrder(rows).promote);
  for(const member of [25,26])rows.unshift({member,choice:0,applied:1});
  assert(evaluateOrder(rows).reversed&&!evaluateOrder(rows).promote);
  const f=mock(t);
  f.learn.adaptive=createAdaptiveStore({storage:()=>f.db,disabled:true});
  assert(!(await f.thread()(help)).adaptation);
  f.learn.adaptive={connect(){throw Error('offline');}};
  assert.match((await f.thread()(work)).answer,/18번/);
});

test('유효한 선택만 만료를 갱신하고 재가입 때 이전 투표가 복원되지 않는다',async t=>{
  const f=mock(t),day=86400000;
  await f.enable(1);await f.enable(2);
  const prior=f.learn.adaptive.connect(1);
  f.advance(89.5*day);
  f.learn.adaptive.connect(1).record('unknown/work');
  f.learn.adaptive.connect(2).record('back/weather/work',1,false);
  f.advance(day*.6);
  assert.equal(f.learn.adaptive.connect(1).epoch,undefined);
  assert(f.learn.adaptive.connect(2).epoch);
  await f.enable(1);
  prior.record('back/weather/work',1,false);
  assert.notEqual(f.learn.adaptive.connect(1).epoch,prior.epoch);
  assert.equal(f.rows().filter(r=>r.member===1).length,0);
});
