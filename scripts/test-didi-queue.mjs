import test from 'node:test';
import assert from 'node:assert/strict';
import {createInterpreter} from '../src/didi-semantic.mjs';
import {didiChat} from '../src/didi.mjs';

const response=(...topics)=>({ok:true,json:async()=>({response:JSON.stringify({topics})})});
const names='가나다라마바사아자차카타파하';
function fixture() {
  const jobs=[];
  let now=0;
  const understand=createInterpreter({clock:()=>now,send:(_url,{body,signal})=>{
    const name=JSON.parse(body).prompt.at(-2);
    return new Promise((resolve,reject)=>{
      jobs.push({name,done:()=>resolve(response('weather')),fail:()=>resolve({ok:false})});
      signal.addEventListener('abort',()=>reject(signal.reason),{once:true});
    });
  }});
  const ask=(uid,signal)=>understand({uid,question:names[uid-1],signal,reconsider:true});
  return {jobs,ask,advance:ms=>{now+=ms;}};
}

test('새 해석은 두 건씩 대기 순으로 처리하고 대기자 8명과 회원당 한 건을 넘지 않는다',async()=>{
  const {jobs,ask}=fixture();
  const pending=Array.from({length:10},(_,i)=>ask(i+1));
  assert.equal(jobs.length,2);
  assert.equal(await ask(11),null);
  for(let i=0;i<10;i++) {
    assert.equal(jobs.length,Math.min(i+2,10));
    assert.equal(jobs[i].name,names[i]);
    jobs[i].done();
    assert.deepEqual(await pending[i],['기온날씨']);
  }
});

test('연결이 끊긴 회원은 즉시 대기에서 빠지고 진행 중 취소도 다음 회원을 막지 않는다',async()=>{
  const {jobs,ask}=fixture();
  const active=new AbortController(),waiting=new AbortController();
  const a=ask(1,active.signal),b=ask(2),c=ask(3,waiting.signal),d=ask(4);
  assert.equal(await ask(1),null);
  assert.equal(await ask(3),null);
  waiting.abort();
  assert.equal(await c,null);
  const again=ask(3);
  active.abort();
  assert.equal(await a,null);
  assert.equal(jobs[2].name,names[3]);
  jobs[1].done();
  await b;
  assert.equal(jobs[3].name,names[2]);
  jobs[2].done();jobs[3].done();
  assert.deepEqual(await Promise.all([d,again]),[['기온날씨'],['기온날씨']]);
});

test('3.5초 대기 만료와 늦어진 타이머를 모두 처리하고 실제 시작만 분당 12건으로 센다',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const {jobs,ask,advance}=fixture();
  const a=ask(1),b=ask(2),c=ask(3);
  let settled=false;
  c.then(()=>{settled=true;});
  advance(3499);t.mock.timers.tick(3499);
  await Promise.resolve();
  assert.equal(settled,false);
  advance(1);t.mock.timers.tick(1);
  assert.equal(await c,null);
  const late=ask(3);
  advance(3501); // Busy event loop, no timer callback before the slot opens.
  jobs[0].done();await a;
  assert.equal(await late,null);
  assert.equal(jobs.length,2);
  jobs[1].done();await b;
  for(let i=0;i<12;i++) {
    const next=ask(3);
    jobs[2+i].done();
    assert.deepEqual(await next,['기온날씨']);
  }
  assert.equal(await ask(3),null);
  advance(60000);
  const next=ask(3);
  jobs.at(-1).done();
  assert.deepEqual(await next,['기온날씨']);
});

test('모델 장애 시 대기 중인 모든 요청이 바로 기본 처리로 돌아가고 복구 뒤 재시도할 수 있다',async()=>{
  const {jobs,ask,advance}=fixture();
  const pending=Array.from({length:10},(_,i)=>ask(i+1));
  jobs[0].fail();
  assert.equal(await pending[0],null);
  assert.deepEqual(await Promise.all(pending.slice(2)),Array(8).fill(null));
  assert.equal(jobs.length,2);
  assert.equal(await ask(3),null);
  jobs[1].done();await pending[1];
  advance(15000);
  const fresh=ask(3);
  jobs[2].done();
  assert.deepEqual(await fresh,['기온날씨']);
});

test('Gemini 없이 동시에 들어온 10명의 정산과 PDF가 각 회원 기록을 사용한다',async()=>{
  let running=0,peak=0,calls=0;
  const understand=createInterpreter({send:async()=>{
    calls++;
    peak=Math.max(peak,++running);
    await new Promise(resolve=>setImmediate(resolve));
    running--;
    return response('net_income','pdf');
  }});
  const chat=didiChat({understand,now:()=>Date.parse('2026-12-21T00:00:00+09:00'),
    workSettings:()=>({}),ledger:{summary:(_span,id)=>({
      rows:[{date:'2026-11-10',parts:['2'],revenue:150000+id,tip:20000}],
      expenses:[{date:'2026-11-10',amount:3000}],workRevenue:150000+id,tipTotal:20000,expTotal:3000
    })}},async()=>null);
  const question='지난달 기름 넣고 밥 먹고 난 뒤 내 손에 얼마 쥐었는지랑 세무사한테 낼 종이 한 장도 마련해 줘';
  await Promise.all(Array.from({length:10},async(_,i)=>{
    const id=i+1;
    let result;
    await chat({user:{id,status:'active'},body:{question},is:()=>true,get:()=>null},
      {set(){},json:r=>{result=r;},sendStatus:n=>{result=n;}});
    assert.equal(result.planned,true);
    assert.ok(result.answer.includes((167000+id).toLocaleString('ko-KR')+'원'));
    assert.equal(result.report.key,'2026-11');
    assert.equal(result.report.S.rows[0].revenue,150000+id);
  }));
  assert.equal(peak,2);
  assert.equal(calls,10);
});
