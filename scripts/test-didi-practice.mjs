// No production data. Use --ollama on the Linux app host to exercise a
// real planner, with all external voice services disabled.
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createLearning} from '../src/didi-learning.mjs';
import {didiChat} from '../src/didi.mjs';
import {createInterpreter} from '../src/didi-semantic.mjs';
import {reviewEvidence} from '../src/didi-evidence.mjs';

const hour=3600000,day=24*hour;
const initial=Date.parse('2026-12-21T10:00:00+09:00');
const askDay='내일 바깥은 어떨까',correct='아니 내일 날씨를 말한 거야',later='모레 바깥은 어떨까';
const leave='앞으로 휴무를 쓰면 좋을 날을 추천해 줘';
const date=d=>'2026-12-'+d,name='가상회원';
const key='repair/forecast/read/day/unknown';
function setup(t,real=false){
  const db=new DatabaseSync(':memory:');
  db.exec("PRAGMA foreign_keys=ON;CREATE TABLE users(id INTEGER PRIMARY KEY,role TEXT DEFAULT 'member',status TEXT DEFAULT 'active')");
  for(let i=1;i<=20;i++)db.prepare('INSERT INTO users(id) VALUES(?)').run(i);
  let now=initial,learn,handler;
  t.after(()=>db.close());
  const calls=[];
  function restart(){
    learn=createLearning({db:()=>db,clock:()=>now});
    handler=didiChat({learning:learn,now:()=>now,
      understand:real?createInterpreter({send:async(url,options)=>{
        if(url!=='http://127.0.0.1:11434/api/generate')throw Error('loopback only');
        calls.push('model');
        return fetch(url,{...options,redirect:'error'});
      }}):undefined,
      weather:{getDaily:()=>{calls.push('weather');return Object.fromEntries([22,23,24,25,26,27,28,29,30,31].map(d=>[date(d),{code:61,lo:1,hi:7,pop:d}]));}},
      getProfile:()=>{calls.push('profile');return {board_name:name,part:'2'};},
      forecastFor:()=>{calls.push('work');return {ok:true,me:name,at:now,days:[25,26].map(d=>({
        iso:date(d),seenAt:now-1000,line:{part:'1+2',parts:['1','2'],rows:[{name,seq:1,prob:d===25?88:14}]},
        applies:[{name:'제외회원',kind:'휴가',subject:'사유비공개'}]}))};},
      requestList:async()=>({ok:true,list:[]}),retainDays:()=>45,
      ledger:{summary:()=>{calls.push('pay');return {workRevenue:300000,tipTotal:0,expTotal:0,expenses:[],
        rows:[{date:date(19),revenue:125000,tip:0},{date:date(20),revenue:175000,tip:0}]};}},
      cartcheck:{photoHistory:()=>{calls.push('photo');return [19,20].map(d=>({date:date(d),carts:[{no:'317'}],
        photos:{intake:['cart_'+date(d)+'_intake_1.jpg'],exit:['cart_'+date(d)+'_exit_1.jpg']}}));}}
    },async()=>{calls.push('voice');return null;});
  }
  restart();
  const req=(uid,body,role)=>({user:{id:uid,role,status:'active'},body,is:()=>true,get:()=>null});
  function thread(uid=1,role='member'){
    let context;
    return async(question,extra={})=>{
      calls.length=0;let out;
      await handler(req(uid,{question,context,menus:['ask','cart','settle'],...extra},role),
        {set(){},once(){},json:r=>out=JSON.parse(JSON.stringify(r)),sendStatus:status=>assert.fail(String(status))});
      assert.ok(out.answer);
      if(out.context)context=out.context;
      return out;
    };
  }
  function feedback(uid,body,role='member'){
    let result;
    learn.feedback(req(uid,body,role),{set(){},json:r=>result=r,sendStatus:s=>result=s});
    return result;
  }
  function connect(uid){
    assert.ok(feedback(uid,{adaptive:true}).ok);
    return learn.adaptive.connect(uid).evidence;
  }
  const rows=()=>db.prepare('SELECT * FROM didi_lessons').all();
  return {db,thread,feedback,connect,calls,rows,restart,advance:delta=>now+=delta,
    evidence:uid=>learn.adaptive.connect(uid).evidence,review:()=>reviewEvidence(db,now)};
}
test('첫 질문이 미해결이어도 정정 후 새 날짜로 재질문하고, 수락만으로는 다시 학습하지 않는다',async t=>{
  const f=setup(t),ask=f.thread();
  const a=await ask(askDay);
  assert(a.lookup&&a.context.thread);
  await ask(correct);
  const recovered=await ask(later);
  assert.ok(recovered.recovery);
  assert.match(recovered.answer,/23일 날씨/);
  assert.match(recovered.followups[0].question,/2026-12-23/);
  assert.deepEqual(f.calls,[]);
  const yes=await ask('응');
  assert.match(yes.answer,/23%/);
  assert(!f.calls.includes('voice'));
  assert.deepEqual(f.rows(),[]);
  assert(!(await f.thread()(later)).recovery);
});
test('처음 놓친 날짜를 짧은 정정에서도 살리고, 다른 날짜를 직접 지정하면 새 날짜가 우선한다',async t=>{
  const f=setup(t),ask=f.thread();
  await ask(later);
  const r=await ask('아니, 날씨 말이야');
  assert.match(r.answer,/23%/);
  assert((await ask(askDay)).recovery);
  const other=f.thread();
  await other(later);
  assert.match((await other('아니, 내일 날씨 말한 거야')).answer,/22%/);
});
test('주제 변경·명시 날짜 변경·침묵·단순 긍정·민감 입력은 정답 신호가 아니다',async t=>{
  const f=setup(t);f.connect(1);
  for(const q of ['내일 날씨는?','아니 모레 날씨 말이야','네','자기소개를 해봐','여기까지','로그인 비밀번호 알려줘','휴가 신청자 명단 보여줘']){
    const ask=f.thread();await ask(askDay);await ask(q);
  }
  const ask=f.thread();await ask(askDay);
  f.advance(6*60000);await ask(correct);
  assert.deepEqual(f.rows(),[]);
});
test('같은 날 사진에서 수입을 자주 요청하면 다음에는 실제 읽기 없이 다른 날짜의 바로가기를 제시한다',async t=>{
  const f=setup(t);f.connect(1);
  const ask=f.thread();
  await ask('어제 카트 사진');await ask('그날 수익은?');
  await ask('그제 카트 사진');await ask('그날 수익은?');
  const saved=f.rows();
  assert.equal(saved.length,2);
  assert(saved.every(x=>x.choice==='pay'&&x.pattern.startsWith('next/photos/')));
  f.restart();
  const a=f.thread();
  const suggested=await a('어제 카트 사진');
  assert.match(suggested.followups[0].label,/같은 날 총수입/);
  assert(!f.calls.includes('pay'));
  assert.match((await a(suggested.followups[0].question)).answer,/175,000원/);
  assert.deepEqual(f.rows(),saved);
  assert.doesNotMatch(JSON.stringify(saved),/175000|2026-|가상|317번|카트|수익|사진/);
});
test('두 차례 정정은 본인에게만 이어지고 설정 해제·재동의·초기화로 철회된다',async t=>{
  const f=setup(t),stale=f.connect(1);
  for(let i=0;i<2;i++){const ask=f.thread();await ask(askDay);await ask(correct);}
  f.restart();
  assert((await f.thread()(later)).recovery);
  assert(!(await f.thread(2)(later)).recovery);
  assert(!(await f.thread(1,'tester')(later)).recovery);
  const pending=await f.thread()(leave);
  assert(pending.learning.compact);
  assert(f.feedback(1,{adaptive:false}).ok);
  assert.equal(f.feedback(1,{ticket:pending.learning.ticket,choice:'save_days'}),410);
  f.connect(1);
  assert(!stale.learn(key,'weather'));
  assert(!(await f.thread()(later)).recovery);
  assert.equal(f.rows().length,0);
  f.evidence(1).learn(key,'weather');
  assert(f.feedback(1,{reset:true}).ok);
  assert.equal(f.rows().length,0);
});
test('새 에이전트 평가는 일회용이며 회원별 질문과 실제 실행 결과를 분리한다',async t=>{
  const f=setup(t);f.connect(1);
  const ask=f.thread(),out=await ask(leave);
  assert(out.learning.compact);
  const {ticket,choices}=out.learning;
  assert(choices.some(c=>c.id==='save_days'));
  assert.equal(f.feedback(2,{ticket,choice:'save_days'}),410);
  assert.equal(f.feedback(1,{ticket,choice:'open_ask'}),400);
  const used=f.feedback(1,{ticket,choice:'save_days'});
  assert.match(used.question,/아낄 날/);
  assert.equal(f.feedback(1,{ticket,choice:'save_days'}),410);
  assert.match((await ask(used.question)).answer,/26일/);
  const again=await ask(leave);
  assert.equal(again.agent.operation,'find_days');
  assert.match(again.answer,/25일/);
  assert.match(again.followups[0].label,/아낄 날/);
  assert.doesNotMatch(JSON.stringify(f.rows()),/12월|25일|26일|신청자|가상|사유비공개|2026-|%/);
});
test('검증 전에는 기본 안내, 검증 후 새 회원에게 제안, 두 명이 거절하면 자동 중지',async t=>{
  const f=setup(t);
  async function fix(uid){
    f.connect(uid);const ask=f.thread(uid);
    await ask(askDay);await ask(correct);
  }
  await fix(1);await fix(2);
  f.advance(day);await fix(3);
  assert.equal(f.review()[0].상태,'검증 중');
  assert(!(await f.thread(8)(later)).recovery);
  f.advance(3*day);await fix(4);await fix(5);
  const r=await f.thread(8)(later);
  assert(r.recovery);
  assert.match(r.answer,/27일 날씨/);
  assert.equal(f.review()[0].상태,'안내 적용');
  assert.doesNotMatch(JSON.stringify(f.review()),/member|stamp|pattern|2026|가상/);
  for(const id of [6,7]){
    f.connect(id);const ask=f.thread(id);
    await ask(later);await ask('아니야');
  }
  assert.equal(f.review()[0].상태,'자동 중지');
  assert(!(await f.thread(10)(later)).recovery);
});
test('철회·비활성·관리자·만료는 공유 자료에서 제외하며 근무 판단은 공유하지 않는다',t=>{
  const f=setup(t);
  const duty='repair/duty/read/span/find_days';
  const add=uid=>{const l=f.connect(uid);l.learn(key,'weather');l.learn(duty,'save_days');};
  add(1);add(2);f.advance(day);add(3);f.advance(day*3);add(4);add(5);
  assert(f.evidence(6).hint(key));
  assert(!f.evidence(6).hint(duty));
  f.db.exec("UPDATE users SET role='admin' WHERE id=4");
  assert(!f.evidence(6).hint(key));
  f.db.exec("UPDATE users SET role='member' WHERE id=4");
  assert(f.evidence(6).hint(key));
  f.db.exec("UPDATE users SET status='disabled' WHERE id=5");
  assert(!f.evidence(6).hint(key));
  f.db.exec("UPDATE users SET status='active' WHERE id=5");
  f.feedback(4,{adaptive:false});
  assert(!f.evidence(6).hint(key));
  f.advance(91*day);f.restart();
  assert(!f.evidence(6).hint(key));
  assert.deepEqual(f.rows(),[]);
});
test('잘못된 기능·원문·비활성화·저장소 장애는 학습에 반영하지 않는다',async t=>{
  const f=setup(t),lesson=f.connect(1);
  assert(!lesson.learn('질문원문','weather'));
  assert(!lesson.learn(key,'데이터'));
  assert(!lesson.learn(key,'weather','weather'));
  process.env.DIDI_PRACTICE_OFF='1';
  try{
    assert(!lesson.learn(key,'weather'));
    const ask=f.thread();await ask(askDay);await ask(correct);
    assert(!(await ask(later)).recovery);
    assert.match((await ask(leave)).answer,/25일/);
  }finally{delete process.env.DIDI_PRACTICE_OFF;}
  f.db.exec('DROP TABLE didi_lessons');
  assert.match((await f.thread()('내일 날씨는?')).answer,/22%/);
});
if(process.argv.includes('--ollama'))test('서버 로컬 모델로만 휴무 기준 정정 후 다음 검색에 대안 제안',async t=>{
  assert.equal(process.platform,'linux');
  const f=setup(t,true),ask=f.thread();
  f.connect(1);
  const first=await ask(leave);
  assert.equal(first.agent.planner,'local-model');
  assert(!f.calls.includes('voice'));
  const corrected=await ask('아니 휴무를 아끼고 싶은 거야');
  assert.equal(corrected.agent.operation,'save_days');
  assert.match(corrected.answer,/26일/);
  const next=await ask(leave);
  assert.match(next.answer,/25일/);
  assert.match(next.followups[0].label,/아낄 날/);
  assert(!f.calls.includes('voice'));
});
