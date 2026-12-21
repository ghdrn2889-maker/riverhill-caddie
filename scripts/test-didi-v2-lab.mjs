import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createLearning} from '../src/didi-learning.mjs';
import {createLab,recipe,propose,validRecipe,reviewQueue} from '../src/didi-v2-lab.mjs';

const day=86400000,at=Date.parse('2027-01-09T02:20:00+09:00');
function fixture(t,options={}){
  const d=new DatabaseSync(':memory:');
  d.exec("PRAGMA foreign_keys=ON; CREATE TABLE users(id INTEGER PRIMARY KEY,role TEXT,status TEXT);"+
    "INSERT INTO users VALUES (1,'member','active'),(2,'member','active'),(3,'member','active'),(4,'member','inactive'),(5,'admin','active')");
  let now=at;
  const clock=()=>now,db=()=>d;
  const {adaptive}=createLearning({db,clock});
  const members=new Map();
  function record(uid,pattern='repeat/money',when=at){
    const before=now;
    now=when;
    if(!members.has(uid)){
      assert.ok(adaptive.set(uid,true));
      members.set(uid,adaptive.connect(uid));
    }
    members.get(uid).record(pattern);
    now=before;
  }
  function seed(pattern){
    record(1,pattern,at-day);record(2,pattern);record(3,pattern);
  }
  const lab=createLab({db,clock,canPractice:()=>true,idle:()=>true,disabled:()=>false,timers:false,generate:null,...options});
  t.after(()=>{lab.stop();d.close()});
  return {lab,d,seed,record,adaptive,setTime:t=>{now=t},queue:()=>reviewQueue(d,now)};
}

test('Only consistent anonymous labels from three live members and two days trigger a probe',async t=>{
  let calls=0;
  const {lab,d,record,queue,adaptive}=fixture(t,{generate:async(...args)=>{
    calls++;assert.deepEqual(args.slice(0,2),['money','repeat']);
    return {tool:'pay',change:'repeat',voice:'polite'};
  }});
  adaptive.connect(1).record('repeat/money'); // never opted in
  record(2);record(3);record(4);record(5);
  record(2);record(2);record(2);
  assert.equal(await lab.check(),undefined);
  record(1);
  assert.equal(await lab.check(),undefined); // one day
  record(1,'repeat/money',at-day);
  const result=await lab.check(); // real isolated child + synthetic fixture
  assert.equal(result?.source,'local');
  assert.ok(['passed','review'].includes(result.result));
  assert.equal(calls,1);
  assert.equal(await lab.check(),undefined);
  assert.equal(queue().length,1);
  assert.deepEqual(Object.keys(d.prepare('SELECT * FROM didi_lab_reviews').get()).sort(),
    ['day','issue','mode','result','source','tool','topic','version','voice']);
  d.exec("UPDATE didi_lab_reviews SET topic='unexpected free text'");
  assert.deepEqual(queue(),[]);
});

test('Expired, disabled, revoked, unrelated and ineligible signals produce no lessons',async t=>{
  let calls=0;
  const {lab,d,record,seed,adaptive}=fixture(t,{evaluate:async()=>{calls++;return 'review'}});
  seed('warm/work');seed('repair/work/weather');seed('repeat/notes');
  adaptive.set(1,false);
  record(1,'repeat/notes',at-day); // stale connection cannot revive consent
  assert.equal(await lab.check(),undefined);
  d.prepare("INSERT INTO didi_signals(member,pattern,choice,applied,stamp) VALUES(2,'repeat/notes/EXTRA',0,0,?)").run(at-day);
  adaptive.set(1,true);
  adaptive.connect(1).record('repeat/notes');
  assert.equal(await lab.check(),undefined); // single day remains
  record(3,'retry/photo',at-30*day);record(2,'retry/photo');adaptive.connect(1).record('retry/photo');
  assert.equal(await lab.check(),undefined);
  assert.equal(calls,0);
});

test('Guarded loopback sees only the closed labels and refuses wrong tools or additional data',async()=>{
  const p=recipe('money','period');
  let calls=0;
  const send=async(url,opts)=>{
    calls++;
    assert.equal(url,'http://127.0.0.1:11434/api/generate');
    assert.equal(opts.redirect,'error');
    assert.doesNotMatch(opts.body,/SECRET|member|사용자|https:|UID/);
    const payload=JSON.parse(opts.body);
    assert.equal(payload.model,'qwen2.5vl:7b');
    const response=JSON.stringify([p,{...p,uid:1},{...p,tool:'weather'},{...p,voice:'SECRET'}][calls-1]);
    return {ok:true,json:async()=>({response})};
  };
  assert.equal(await propose('money','period/SECRET',undefined,send),undefined);
  assert.equal(await propose('money','period',AbortSignal.abort(),send),undefined);
  assert.equal(calls,0);
  assert.deepEqual(await propose('money','period',undefined,send),p);
  for(let i=0;i<3;i++)assert.equal(await propose('money','period',undefined,send),undefined);
  assert.equal(validRecipe('toString',p),false);
});

test('One failed loopback call falls back locally, duplicate checks join, old rows expire in 30 days',async t=>{
  let calls=0,checked=0,disabled=false;
  const {lab,d,seed,setTime,queue}=fixture(t,{disabled:()=>disabled,generate:async()=>{calls++;throw Error('offline')},
    evaluate:async(topic,p)=>{checked++;assert.ok(validRecipe(topic,p));return 'review'}});
  seed();
  const one=lab.check(),two=lab.check();
  assert.equal(one,two);
  assert.deepEqual(await one,{source:'rules',result:'review'});
  setTime(at+day);
  assert.equal(await lab.check(),undefined);
  assert.equal(calls,1);assert.equal(checked,1);
  assert.equal(queue().length,1);
  setTime(at+30*day);
  disabled=true;
  await lab.check();
  assert.equal(d.prepare('SELECT count(*) AS n FROM didi_lab_reviews').get().n,0);
});

test('Practice pauses during primary work, resumes without another model call, and rechecks consent',async t=>{
  let available=false,passed=false,calls=0,allowed=true;
  const {lab,adaptive,seed,setTime,queue}=fixture(t,{
    canPractice:()=>passed,idle:()=>available,disabled:()=>!allowed,
    generate:(topic,issue,signal)=>new Promise(resolve=>{
      calls++;signal.addEventListener('abort',()=>resolve(recipe(topic,issue)),{once:true});
    }),
    evaluate:async()=>{adaptive.set(2,false);return 'review'}
  });
  seed();
  assert.equal(await lab.check(),undefined);
  passed=true;
  assert.equal(await lab.check(),undefined);
  available=true;
  allowed=false;
  assert.equal(await lab.check(),undefined);
  allowed=true;
  setTime(at+4*3600000);
  assert.equal(await lab.check(),undefined);
  assert.equal(calls,0);
  setTime(at);
  const pending=lab.check();
  const done=lab.busy(),done2=lab.busy();
  assert.equal(await pending,undefined);
  done();done();
  setTime(at+150000);
  assert.equal(await lab.check(),undefined);
  done2();
  assert.equal(await lab.check(),undefined);
  setTime(at+300000);
  assert.equal(await lab.check(),undefined);
  assert.equal(calls,1);
  assert.deepEqual(queue(),[]);
  assert.equal(adaptive.connect(2).epoch,undefined);
});

test('A change in roster availability aborts the local model before any evidence is accepted',async t=>{
  let idle=true,evaluated=false;
  const {lab,seed,queue}=fixture(t,{idle:()=>idle,
    generate:(topic,issue,signal)=>new Promise(resolve=>{
      idle=false;
      const timeout=setTimeout(()=>resolve(recipe(topic,issue)),750);
      signal.addEventListener('abort',()=>{clearTimeout(timeout);resolve(null)},{once:true});
    }),evaluate:async()=>{evaluated=true;return 'passed'}});
  seed();
  assert.equal(await lab.check(),undefined);
  assert.deepEqual(queue(),[]);
  assert.equal(evaluated,false);
});
