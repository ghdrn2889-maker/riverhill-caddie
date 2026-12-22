import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {rulesFor, rainGuide, myChecks, markConflicts, timeNote} from '../src/rules2027.mjs';
import {commuteInfo} from '../src/judge.mjs';
import {planCommute} from '../src/dayplan.mjs';
import {didiChat} from '../src/didi.mjs';
import {tagRule} from '../src/forecast.mjs';
const old='2026-12-31', iso='2027-01-01', me='가회원';
const data=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
assert.equal(rulesFor(old),null);
assert.equal(rulesFor('2027-02-29'),null);
const before=commuteInfo('08:00',40,old),after=commuteInfo('08:00',40,iso);
assert.equal(before.standby,'07:10');
assert.ok(!before.report);
assert.deepEqual([after.leave,after.arrive,after.report,after.standby,after.bagEnd],['06:20','07:00','07:10','07:15','07:30']);
const fixed=planCommute({tee:'09:00',arrive:'08:10',standby:'08:30'},40);
assert.equal(timeNote(fixed),'출석 확인 08:30');
const server=data('src/server.mjs');
const rem=vm.runInNewContext(server.slice(server.indexOf('const TEE_REMIND_BEFORE ='),server.indexOf('// 한 라운드(3부=today.json')).replace(/^import .*$/mg,'')+'\ntimelineReminders',{process:{env:{}},timeNote});
for(const c of [fixed,before,after]) {
  const notices=rem(c,me,{});
  assert.deepEqual(Array.from(notices,n=>n.at),c.report?[370,380,420,430,435,465]:c===fixed?[440,450,490,525]:[370,380,420,465]);
  if(c.report)assert.match(notices[2].body,/07:10.*07:15~07:30/);
}
const day={iso,applies:[{name:me,kind:'휴무',at:1}],ga:{verified:true,at:2,off:[]},line:{gaOrder:{at:2},rows:[{name:me,gaPos:4}]},wxAdj:{why:'비'}};
const count=d=>myChecks(d,me,null,old).length;
assert.equal(count(day),1);
for(const patch of [{iso:old},{ga:{...day.ga,verified:false}},{isBoard:true},{ga:{...day.ga,carry:true}},{ga:{...day.ga,off:[{name:me}]}},{ga:{...day.ga,at:3}},{line:{gaOrder:{at:2},rows:[{name:me}]}},{applies:[{...day.applies[0],cancelled:1}]},{applies:[{...day.applies[0],at:3}]}])assert.equal(count({...day,...patch}),0);
assert.equal(myChecks(day,'다른이',null,old).length,0);
for(const [kind,cancelled,n] of [['조출',0,1],['조출',1,0],['휴무',0,0],['프리휴무',0,1]])assert.equal(count({...day,ga:null,applies:[...day.applies,{name:me,kind,cancelled}]}),n);
for(const [pred,cap] of [[29,55],[30,60]])assert.ok(rainGuide({...day,teams:{1:{pred:30},2:{pred}}}).includes(cap+'명'));
assert.match(rainGuide({...day,danbu:true}),/48명/);
assert.match(rainGuide({...day,frame:'3부제'}),/67명/);
assert.match(rainGuide({...day,teams:{1:{pred:30,lo:29},2:{pred:30}}}),/55~60명/);
const mixed=markConflicts([{name:me,kind:'휴무'},{name:me,kind:'후출'},{name:'다른이',kind:'후출'}]);
assert.deepEqual(mixed.map(a=>!!a.conflict),[true,true,false]);
assert.equal(tagRule(mixed,1,false,iso).mean,1);
assert.equal(myChecks(day,me,{days:4,people:{[me]:{휴무:{out:2}}},quota:{휴무:6}},old).at(-1).includes('4일'),true);
const applies=['조출','찾근','후출'].flatMap((kind,g)=>Array.from({length:8},(_,i)=>({name:'test'+(g*8+i),kind,order:g*8+i})));
const fc=data('public/fc.js');
let saved={};
const picks=vm.runInNewContext(fc.slice(fc.indexOf('  var PG ='),fc.indexOf('  // bk ='))+'\npicks',{localStorage:{getItem:()=>JSON.stringify(saved)},J:{me}});
const limits={daily:6,singleCombined:6};
for(const danbu of [true,false]) {
  const d={iso,applies,danbu,limits};
  const sum=()=>Object.values(picks(d)).flat().filter(x=>x.on).length;
  assert.equal(sum(),danbu?12:18);
  saved={k:{조출:8,찾근:8,후출:8},o:{'test23|후출':1}};
  assert.equal(sum(),danbu?12:18); saved={};
  assert.equal(tagRule(applies,1,danbu,iso).mean,danbu?12:18);
  assert.equal(tagRule(applies,1,danbu,old).mean,danbu?6:12);
}
let clock=Date.parse(old+'T12:00:00+09:00');
const chat=didiChat({now:()=>clock, getProfile:()=>({board_name:me,commute_min:40}),
  forecastFor:()=>({ok:true,boardISO:iso,me,mine:{no:3,work:true,part:'2',tee:'08:00'},board:{2:{teams:12}},days:[{isBoard:true,iso,danbu:true}]}),
  weather:{getDaily:async()=>null},commute:(date,part,t,m)=>commuteInfo(t,m,date)});
async function ask(question,context){
  let out;
  await chat({is:()=>true,get:()=>'',body:{question,context,menus:['rules','board']},user:{id:7,role:'member',status:'active'}},
    {set(){},json(x){out=x;},sendStatus(code){throw Error(question+' '+code)}});
  if(process.argv.includes('--verbose'))console.log(question,out.answer);
  return out;
}
const intro=await ask('2027년 개정안에서 찾근은 몇 명까지야?');
assert.match(intro.answer,/6명/);
assert.match((await ask('그럼 단부제는?',intro.context)).answer,/합해 6명/);
for(const question of ['내일 출근 보고 몇 시야?','내일 백대기는 몇 시야?']) assert.match((await ask(question)).answer,/07:10.*07:15.*07:30/);
clock=Date.parse(iso+'T00:00:00+09:00');
for(const [q,re] of [['우천 가용 인원 기준 알려줘',/55명/],['당일 대바는 어떻게 해?',/직접/],['확정휴무 한도는?',/3일/],['3부반 확정휴무 가능해?',/쓸 수 없/],['병가 휴무 차감 기준',/1일/],['동계휴가는 몇 명까지 돼?',/12명/],['휴무 취소는 언제까지야?',/낮 12시/],['장갑 색깔 규정',/흰색/],['지정카트 기준은?',/입사/],['당번 근무 몇 시간이야?',/7시간/]])assert.match((await ask(q)).answer,re);
assert.match((await ask('다른 캐디 휴가 명단 보여줘')).answer,/없어요/);
assert.match((await ask('우천 조퇴 기준은?')).answer,/14일/);
assert.match((await ask('대바 후 재보고 해야 해?')).answer,/30일/);
console.log('2027 rules, forecast, calculator, timeline and chat PASS');
