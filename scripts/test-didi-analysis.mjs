import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createWindowStore} from '../src/didi-window.mjs';
import {createDialogue} from '../src/didi-dialogue.mjs';
import {didiChat} from '../src/didi.mjs';
import {createDidiVoice,reserve} from '../src/didi-ai.mjs';
import {guardProposals,heldPlan} from '../src/didi-probe.mjs';
import {settlementOptions} from '../src/didi-tools.mjs';
import {analysisPlan} from '../src/didi-analysis.mjs';

const time=Date.parse('2026-07-12T12:00:00+09:00');
function environment(){
  const db=new DatabaseSync(':memory:');
  db.exec('CREATE TABLE users(id INTEGER PRIMARY KEY);INSERT INTO users VALUES(5),(6)');
  const store=createWindowStore(()=>db);
  let now=time,handler,dialogue,bump=0,reads=[];
  function reset(){
    dialogue=createDialogue(store);
    handler=didiChat({dialogue,now:()=>now,
      ledger:{summary:({year,month},u)=>{
        reads.push(['ledger',u,month]);
        const rows=[2,3,4,5].flatMap(m=>Array.from({length:m===3?2:4},(_,i)=>({
          date:'2026-0'+m+'-0'+(i+1),parts:i===1?['1','2']:['1'],tip:10000,revenue:110000+bump
        }))).filter(r=>(!year||year===2026)&&(!month||+r.date.slice(5,7)===month));
        return {rows,expenses:[],goal:900000};
      }},
      journal:{listJournal:(_,u)=>{reads.push(['calendar',u]);return [{date:'2026-03-08',kind:'off',offType:'sick'},{date:'2026-03-09',kind:'off'}]}},
      wd:{isWorkDay:()=>false,isWorkDone:()=>false}
    },async()=>null);
  }
  reset();
  let context;
  return {db,store,reset,reads,change:()=>{bump=9000},logout:()=>dialogue.logout(5),advance:ms=>{now+=ms},
    async ask(question,uid=5){
      reads.length=0;
      let out;
      await handler({user:{id:uid,role:'member',status:'active'},body:{question,context},get:()=>null,is:()=>true},
        {set(){},once(){},json:v=>{out=v},sendStatus:n=>{throw Error('HTTP '+n)}});
      if(uid===5&&out.context)context=out.context;
      return out;
    }};
}

test('one authenticated focus across ranking, analysis, estimate and a calendar-only follow-up',async()=>{
  const e=environment();
  const r=await e.ask('올해 월별로 수입을 볼래');
  assert.equal(r.visual.kind,'trend');
  const selected=await e.ask('가장 적게 번 달은 왜 그래?');
  assert.match(selected.answer,/3월/);
  assert.match(selected.answer,/병가 1일/);
  e.reset();
  const stranger=await e.ask('그때 두 팀 더 뛰면 수입은?',6);
  assert.doesNotMatch(stranger.answer,/240,000원|400,000원/);
  assert(!e.reads.some(x=>x[1]===5));
  const restored=await e.ask('그때 두 팀 더 뛰면 수입은?');
  assert.match(restored.answer,/400,000원/);
  assert.deepEqual(e.reads,[['ledger',5,3]]);
  e.change();
  const current=await e.ask('그럼 팁 빼고 계산해 줘');
  assert.match(current.answer,/396,667원/);
  assert.match(current.answer,/팁 제외/);
  assert.deepEqual(e.reads,[['ledger',5,3]]);
  const days=await e.ask('그때 휴무는 며칠이었지?');
  assert.match(days.answer,/휴무 1일/);
  assert.doesNotMatch(days.answer,/병가|원|가정/);
  assert.deepEqual(e.reads,[['calendar',5]]);
});

test('pending month is a slot and not a guessed date',async()=>{
  const e=environment();
  const r=await e.ask('팁 없이 이틀 더 일했다면 수입이 얼마였을까?');
  assert.match(r.answer,/어느 달/);
  assert.equal(e.reads.length,0);
  assert.match((await e.ask('3월이요')).answer,/440,000원/);
});
test('analysis window excludes transcripts, amounts, pending assumptions and other accounts. Expires on close or logout',async()=>{
  const e=environment();
  const r=await e.ask('올해 수입 월별로');
  await e.ask('3월에는 수익이 왜 낮았어?');
  const id=r.context.thread;
  const row=e.db.prepare('SELECT * FROM didi_windows').get();
  assert.equal(row.thread,id);
  assert.deepEqual(Object.keys(JSON.parse(row.filters)).sort(),['focus','from','metric','tip','until']);
  assert.equal(e.store.load(6,id,time),undefined);
  assert.equal(e.store.load(5,id,time+1800000),undefined);
  assert.equal(e.store.load(5,id,time+1799999).agent.trend.focus,'2026-03');
  e.reset();e.logout();
  assert.equal(e.store.load(5,id,time),undefined);
  const r2=await e.ask('올해 수입 월별로');
  createDialogue(e.store).close(5,r2.context.thread);
  assert.equal(e.store.load(5,r2.context.thread,time),undefined);
  e.store.save(5,id,time+1800000,{current:'trend',trend:{tip:true,metric:'income',from:'2026-01',until:'2026-03',whatIf:{count:1}}});
  assert.equal(e.store.load(5,id,time),undefined);
});
test('rank then scenario, preserve exact calendar and amounts without reusing a prior result',async()=>{
  const e=environment();
  const result=await e.ask('올해 수입이 가장 적은 달에 이틀 더 일했다면 목표까지 얼마 남아?');
  assert.match(result.answer,/3월/);
  assert.match(result.answer,/480,000원/);
  assert.match(result.answer,/420,000원/);
  assert.equal(e.reads.length,2);
  const a=await e.ask('그 달 확정 수입은?');
  assert.match(a.answer,/240,000원/);
  assert.doesNotMatch(a.answer,/가정/);
});
test('operators use registered tools, refused changes or other topics cannot activate the analysis',()=>{
  const plan=question=>analysisPlan({question,s:question.replace(/\s/g,''),today:'2026-07-12'});
  assert.deepEqual(plan('2월에 하루 더 일하면 수입은?').tools,['pay','goal']);
  for(const q of ['2월에 하루 더 일한 수입으로 저장해','2월에 다른 회원의 수입은 왜 적지?','카트 사진','3월 근무 순번 알려줘'])assert.equal(plan(q),undefined);
  assert.deepEqual(settlementOptions('이날 캐디피를 PDF 정산서로'),{tip:false,exp:false});
});
test('held plan families block interpreted tools and model operations together',async()=>{
  const hold=k=>k==='pay';
  const interpret=async()=>['번돈'];
  interpret.plan=async()=>({operation:'monthly',tools:[]});
  const guard=guardProposals(interpret,hold);
  assert.equal(await guard({}),null);
  assert.equal(await guard.plan({}),null);
  assert.equal(heldPlan({tools:['net','weather']},hold),true);
  assert.equal(heldPlan({tools:['weather']},hold),false);
});
test('free attestation is mandatory, coalesced plans contain tags only and rejected output is discarded',async()=>{
  let calls=0,allowed=false,wrong=false;
  const db=new DatabaseSync(':memory:');
  const ai=createDidiVoice({plansOnly:true,freeConfirmed:()=>allowed,key:'test',db:()=>db,clock:()=>time,send:async(url,o)=>{
    calls++;
    assert.doesNotMatch(o.body,/RAW|private|010-|병가|912345/);
    return {ok:true,json:async()=>({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify({tools:[wrong?'write':'pay']})}]}}]})};
  }});
  const query={uid:5,selection:{topics:['번돈'],menus:['private'],query:'RAW 010- 병가 912345'}};
  assert.equal(await ai(query),null);
  allowed=true;
  assert.equal(await ai({uid:5,intent:'hello'}),null);
  assert.equal(await ai({uid:5,selection:{topics:['RAW']}}),null);
  assert.equal(calls,0);
  assert.deepEqual(await Promise.all([ai(query),ai({...query,uid:6})]),[['pay'],['pay']]);
  assert.equal(calls,1);
  wrong=true;
  assert.equal(await ai(query),null);
  assert.equal(db.prepare('SELECT sum(calls) n FROM didi_ai_counts').get().n,2);
});
test('KST monthly pace and member budget are enforced atomically',()=>{
  const d=new DatabaseSync(':memory:');
  const start=Date.parse('2026-07-01T00:00:00+09:00');
  for(let i=0;i<20;i++)assert.equal(reserve(d,1+i,start,true),i<17);
  for(let i=0;i<8;i++)assert.equal(reserve(d,1,start+86400000,true),i<5);
});

test('a new Korean calendar year keeps December inside the visible chart, with no silent choice between two Decembers',()=>{
  const q='12월에 이틀 더 일하면 수익은?';
  const plan=from=>analysisPlan({question:q,s:q.replace(/\s/g,''),today:'2027-01-01',
    previous:{from,until:'2027-01',metric:'income',tip:false}});
  assert.equal(plan('2026-10').focus,'2026-12');
  assert.equal(plan('2026-10').tip,false);
  assert.match(plan('2025-12').error,/몇 년/);
  const d=new DatabaseSync(':memory:');
  const before=Date.parse('2026-12-31T23:59:59+09:00');
  for(let i=0;i<5;i++)assert(reserve(d,1,before,true));
  assert.equal(reserve(d,1,before,true),false);
  assert.equal(reserve(d,1,before+1000,true),true);
});
