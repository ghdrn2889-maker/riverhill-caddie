import {didiChat} from '../../src/didi.mjs';
import {createLearning} from '../../src/didi-learning.mjs';
import {createInterpreter} from '../../src/didi-semantic.mjs';
import {DatabaseSync} from 'node:sqlite';
import {requestBoundary} from '../../src/didi-policy.mjs';
import {guardProposals} from '../../src/didi-probe.mjs';
export const today='2026-12-21',now=Date.parse(today+'T10:00:00+09:00');
export const date=d=>'2026-12-'+d;
const days=[{date:date(12),parts:['1'],revenue:150000,tip:10000,no:'42'},{date:date(18),parts:['2'],revenue:170000,tip:20000,no:'31'}];
const photos=days.map(r=>({date:r.date,carts:[{no:r.no}],clubN:1,photos:Object.fromEntries(['intake','exit','club_pre','club_post'].map(k=>[k,['cart_'+r.date+'_'+k+'_1.jpg']]))}));
const wx=Object.fromEntries([21,22,23,24,25,26,27,28].map(n=>[date(n),{lo:15-n,hi:32-n,pop:n*3-15,code:n%2?61:1}]));
const menu=['ask','calc','cart','worklog','settle','board','rules','goal','doc'];
const sum=(list,key)=>list.reduce((a,v)=>a+v[key],0);
const stats=(span={})=>{
  const inScope=d=>(!span.year||span.year===2026)&&(!span.month||span.month===12);
  const rows=days.filter(inScope),expenses=[{date:date(18),amount:25000,category:'주유'}].filter(inScope);
  const workRevenue=sum(rows,'revenue'),tipTotal=sum(rows,'tip'),revenueTotal=workRevenue+tipTotal,expTotal=sum(expenses,'amount');
  const byPart=Object.fromEntries(['1','2','3'].map(k=>{const arr=rows.filter(r=>r.parts.includes(k));return [k,{days:arr.length,amount:sum(arr,'revenue')}]}));
  return {rows,expenses,expTotal,expByCat:{주유:expTotal},workRevenue,paidDays:rows.length,workedDays:rows.length,byPart,tipTotal,revenueTotal,netProfit:revenueTotal-expTotal,goal:0,
    feeTable:[{from:'2026-01-01',fees:{1:150000,2:170000,3:170000}}]};
};
async function loopback(url,options){
  if(url!=='http://127.0.0.1:11434/api/generate'||process.platform!=='linux')throw Error('only local model on test host');
  const r=await fetch(url,{...options,redirect:'error'});if(!r.ok)throw Error('no model');return r;
}
export function room(model=false,held=[]){
  const id=9517,name='모의회원',db=new DatabaseSync(':memory:');
  db.exec("PRAGMA foreign_keys=ON;CREATE TABLE users(id INTEGER PRIMARY KEY,role TEXT,status TEXT);INSERT INTO users VALUES (9517,'member','active')");
  const learning=createLearning({db:()=>db,clock:()=>now});
  let context,calls,invalid,asked,success,group;
  const use=(op,key=id,want=id)=>{calls.add(op);if(key!==want)invalid=true};
  const understand=model?createInterpreter({send:async(...args)=>{asked++;const r=await loopback(...args);success++;return r;}}):undefined;
  const handler=didiChat({now:()=>now,learning,understand:guardProposals(understand,k=>held.includes(k),k=>{group=k}),
    getProfile:u=>{use('profile',u);return {board_name:name,part:'2'}},
    weather:{getDaily:async()=>{use('weather');return wx},getHourly:async()=>({hours:[]})},
    forecastFor:n=>{use('work',n,name);return {ok:true,at:now,me:name,boardISO:date(22),board:{2:{teams:20,rows:[{no:18,name,work:true}]}},mine:{no:18,part:'2',work:true,cut:20,tee:'10:15'},
      days:[23,24,25,26,27,28,29,30,31].map((v,i)=>({iso:date(v),seenAt:now-360000,line:{part:'1+2',parts:['1','2'],rows:[{name,seq:2,prob:[48,81,32,13,72,55,19,51,37][i]},{name:'모의동료',seq:1,prob:90}]},applies:[{name:'비공개신청인',kind:'휴가'}]}))}},
    requestList:async n=>{use('apply',n,name);return {ok:true,list:[]}},
    provisionalCardFor:()=>null,dutyForToday:()=>null,danbuPartOn:()=>false,
    wd:{isWorkDay:r=>!!r,isWorkDone:r=>!!r,workDays:(span,u)=>{use('journal',u);return {done:stats(span).rows}}},
    rounds:(d,u)=>{use('journal',u);const r=days.find(x=>x.date===d);return r?{kind:'work',date:d,rounds:{[r.parts[0]]:{kind:'work',teeTime:'09:32',part:r.parts[0]}}}:null},
    ledger:{summary:(span,u)=>{use('ledger',u);return stats(span)},effPartsFor:(d,u)=>{use('journal',u);return days.find(x=>x.date===d)?.parts||[]}},
    workSettings:u=>{use('profile',u);return {}},retainDays:()=>45,
    cartcheck:{photoHistory:(u,from,to)=>{use('photos',u);return photos.filter(r=>r.date>=from&&r.date<=to)},getDay:(d,u)=>{use('check',u);return null}}
  },async()=>null);
  return {close:()=>db.close(),async ask(q){
    calls=new Set();invalid=false;asked=0;success=0;group=undefined;let r;
    await handler({user:{id,status:'active',role:'member'},is:()=>true,get:()=>null,body:{question:q,context,menus:menu}},
      {set(){},once(){},json(v){r=JSON.parse(JSON.stringify(v))},sendStatus(code){r={answer:'HTTP '+code}}});
    if(r.context)context=r.context;
    const c=r.context||{};
    return {answer:r.answer,why:r.details||'',blocked:!!requestBoundary(q)?.uncertain||/로그인 정보나 보안/.test(r.answer),
      intent:c.objective||c.intent,ids:c.ids,date:c.period||c.iso||r.report?.key,op:r.agent?.operation,
      compared:!!c.compare,photos:r.photos?.map(p=>p.kind+'/'+p.side),pdf:!!r.report,help:!!r.capabilities,
      photoDates:r.photos?.map(p=>p.file.match(/20\d\d-\d\d-\d\d/)?.[0]),
      reportPeriod:r.report?.key,reportCosts:r.report?.S?.expenses?.length,includeCosts:r.report?.o?.exp,
      uncertain:r.uncertain,feedback:!!r.learning,thread:!!c.thread,calls:[...calls],invalid,asked,success,group};
  }};
}
