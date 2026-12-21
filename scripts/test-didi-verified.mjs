// Synthetic, server-side dialogues only. No network, files or member data.
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {catalog} from '../src/didi-catalog.mjs';
import {didiChat} from '../src/didi.mjs';
import {createLearning} from '../src/didi-learning.mjs';
import {lessonRoutes,lessons,evaluateEvidence,reviewEvidence,shareable} from '../src/didi-evidence.mjs';
import {reviewAdaptation} from '../src/didi-adaptive.mjs';
import {reviewCorrections} from './didi-feedback-review.mjs';

const day=86400000;
const start=Date.parse('2026-12-21T10:00:00+09:00');
const target='올해부터 수입을 500만원 벌려면 얼마나 남았어?';
const earned='이번 달 수익 보여줘';
const key='repair/money/read/open/income_target';
function mock(t){
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec("PRAGMA foreign_keys=ON;CREATE TABLE users(id INTEGER PRIMARY KEY,role TEXT DEFAULT 'member',status TEXT DEFAULT 'active')");
  for(let n=1;n<10;n++)db.prepare('INSERT INTO users(id) VALUES(?)').run(n);
  let now=start,learning,chat,pdfReads=0;
  function restart(){
    learning=createLearning({db:()=>db,clock:()=>now});
    chat=didiChat({learning,now:()=>now,
      ledger:{summary:()=>({rows:[{date:'2026-12-12',revenue:170000,tip:20000,parts:['1']}],workRevenue:170000,
        tipTotal:20000,revenueTotal:190000,expenses:[],expTotal:0,goal:1300000,byPart:{1:{days:1,amount:170000}},
        feeTable:[{from:'2026-01-01',fees:{1:170000}}]})},
      workSettings:()=>{pdfReads++;return {};},
      getProfile:()=>({board_name:'가상본인'}),
      forecastFor:()=>({ok:true,me:'가상본인',boardISO:'2026-12-22',
        mine:{no:18,part:'2',tee:'10:15',work:true},board:{2:{teams:20}},days:[]})
    },async()=>null);
  }
  restart();
  const req=(id,body)=>({user:{id,status:'active',role:'member'},body,is:()=>true,get:()=>null});
  function thread(uid=1){
    let context;
    return async question=>{
      let r;
      await chat(req(uid,{question,context,menus:['settle']}),{set(){},once(){},
        json:v=>r=JSON.parse(JSON.stringify(v)),sendStatus:n=>assert.fail('HTTP '+n)});
      assert.ok(r?.answer);
      if(r.context)context=r.context;
      return r;
    };
  }
  function feedback(uid,body){
    let r;
    learning.feedback(req(uid,body),{set(){},json:v=>r=v,sendStatus:n=>r=n});
    return r;
  }
  function enable(uid){
    assert(feedback(uid,{adaptive:true}).ok);
    return learning.adaptive.connect(uid);
  }
  return {thread,db,feedback,enable,restart,advance:n=>now+=n,clock:()=>now,reads:()=>pdfReads,
    rows:()=>db.prepare('SELECT * FROM didi_lessons').all(),
    signals:()=>db.prepare('SELECT * FROM didi_signals').all()};
}

test('새 카탈로그 기능은 학습 경로 또는 제외 사유를 명시해야 한다',()=>{
  const excluded={timeoff:'휴무 상담',memo:'개인 메모'};
  const ids=new Set(catalog.map(x=>x.id));
  for(const id of ids)assert(Object.hasOwn(excluded,id)!==Object.hasOwn(lessonRoutes,id),id);
  for(const [id,[title,question]] of Object.entries(lessonRoutes)){
    assert(ids.has(id)||['monthly','find_days','save_days'].includes(id),id);
    assert(title&&question&&lessons[id]===title);
  }
  assert(lessons.income_target&&!lessonRoutes.income_target);
  assert(!shareable(key,'pay'));
});
test('수입 목표 정정을 배워도 금액과 기간은 복사하지 않고 새 조회를 제안만 한다',async t=>{
  const f=mock(t),old=f.enable(1);
  for(let i=0;i<2;i++){
    const ask=f.thread();
    const before=await ask(target);
    assert.equal(before.agent.operation,'income_target');
    const corrected=await ask('아니 이번 달 수입 말한 거야');
    assert.match(corrected.answer,/190,000원/);
  }
  assert.equal(f.rows().length,2);
  assert(f.rows().every(r=>r.pattern===key&&r.choice==='pay'&&!r.offered));
  assert.doesNotMatch(JSON.stringify(f.rows()),/500만원|5000000|190000|가상|2026-|수입|벌려면/);
  f.restart();
  const next=await f.thread()('올해부터 수입을 600만원 벌려면 얼마나 남았어?');
  assert.match(next.answer,/5,810,000원/);
  assert.equal(next.followups[0].question,lessonRoutes.pay[1]);
  assert(!(await f.thread(2)(target)).followups.some(x=>x.label.startsWith('혹시 ')));
  assert(!old.evidence.learn(key,'income_target'));
  assert(!old.evidence.learn(key,'memo'));
  assert(!old.evidence.learn(key,'pay','income_target'));
  assert(f.feedback(1,{adaptive:false}).ok);
  f.enable(1);
  assert(!old.evidence.learn(key,'pay'));
  assert.deepEqual(f.rows(),[]);
});
test('월별 수익 다음 PDF를 자주 찾으면 같은 달 바로가기를 제시하고 누르기 전에는 발급하지 않는다',async t=>{
  const f=mock(t);f.enable(1);
  for(let i=0;i<2;i++){
    const ask=f.thread();
    await ask(earned);
    assert.equal((await ask('그 달 정산서 PDF 뽑아줘')).report.key,'2026-12');
  }
  const rows=f.rows();
  assert.equal(rows.length,2);
  assert(rows.every(r=>r.pattern==='next/money/read/month/pay'&&r.choice==='pdf'));
  f.restart();
  const ask=f.thread(),reads=f.reads();
  const again=await ask(earned);
  assert(!again.report);
  assert.equal(f.reads(),reads);
  const [suggestion]=again.followups;
  assert.match(suggestion.label,/같은 달.*PDF/);
  assert.match(suggestion.question,/^2026-12 .*PDF/);
  assert.equal((await ask(suggestion.question)).report.key,'2026-12');
  assert.deepEqual(f.rows(),rows);
});
test('재질문은 동의한 회원의 짧은 시간 내 신호만 집계하고 정답표로 쓰지 않는다',async t=>{
  const f=mock(t);
  async function repeat(uid,delay=0){
    const ask=f.thread(uid);
    await ask('내일 내 근무 순번');
    f.advance(delay);
    await ask('다시 내일 내 근무 순번');
  }
  f.enable(1);await repeat(1,121000);await repeat(2);
  assert.deepEqual(f.signals(),[]);
  for(const uid of [1,2,3]){f.enable(uid);await repeat(uid,30000);}
  assert.equal(f.signals().filter(r=>r.pattern==='repeat/work').length,3);
  const report=reviewAdaptation(f.db,f.clock());
  assert(report.some(r=>r.신호==='같은 조건으로 재질문'&&r.주제==='순번'&&r.반영==='검토'));
  assert.deepEqual(f.rows(),[]);
  const stale=f.enable(4);
  f.db.exec("UPDATE users SET status='disabled' WHERE id=4");
  stale.record('repeat/work');
  assert(!f.signals().some(r=>r.member===4));
});
test('기존 학습 참여자의 반복 선택은 독립 검증이 될 수 없다',()=>{
  const vote=(member,d)=>({member,stamp:start+d*day,choice:'pdf',offered:''});
  const rows=[vote(1,0),vote(2,0),vote(3,1),vote(1,4),vote(2,4),vote(3,4)];
  assert.equal(evaluateEvidence(rows).stage,'shadow');
  rows.push(vote(4,5),vote(5,5));assert.equal(evaluateEvidence(rows).stage,'active');
  rows.push({...vote(6,6),offered:'pdf',choice:'none'},{...vote(7,6),offered:'pdf',choice:'none'});
  assert.equal(evaluateEvidence(rows).stage,'rollback');
});
test('목표 계산 평가와 정정 보고서는 코드 이름만 노출하고 사용자 세 명 미만은 숨긴다',async t=>{
  const f=mock(t);
  for(const uid of [1,2,3]){
    f.enable(uid);
    const out=await f.thread(uid)(target);
    assert(f.feedback(uid,{ticket:out.learning.ticket,choice:'pay'}).ok);
    if(uid<3){
      assert.deepEqual(reviewCorrections(f.db,f.clock()),[]);
      assert.deepEqual(reviewEvidence(f.db,f.clock()),[]);
    }
  }
  assert.equal(reviewCorrections(f.db,f.clock())[0].처음,lessons.income_target);
  assert.equal(reviewEvidence(f.db,f.clock())[0].시작,lessons.income_target);
});
