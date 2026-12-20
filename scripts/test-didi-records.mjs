import assert from 'node:assert/strict';
import { readRecord } from '../src/didi-records.mjs';

const iso='2026-12-19', now=Date.parse('2026-12-24T03:00Z'), uid=7;
const day={date:iso, kind:'work', memo:'우산 챙기기', mood:'great', cutoffName:'비공개',
  duty:{kind:'당번',part:'2'},rounds:{1:{kind:'work',teeTime:'07:00',course:'OUT'},2:{kind:'work',teeTime:'12:30',course:'IN'}}};
const summary={goal:200000,revenueTotal:90000,goalRemaining:110000,daysLeft:5,perDay:22000,
  workRevenue:80000,byPart:{2:{days:1,amount:80000}},rows:[{date:iso,parts:['2'],revenue:80000,tip:10000,hole:{2:'front'}}],
  feeTable:[{from:'2027-01-01',fees:{2:170000},hole:{2:90000}},{from:'2026-01-01',fees:{2:150000},hole:{2:80000}}],
  expTotal:9000,expByCat:{식대:5000,기타:4000},expenses:[
    {date:iso,category:'식대',amount:5000,memo:'비공개'},{date:'2026-12-18',category:'기타',amount:4000}]};
const spanCheck=(span,u)=>{assert.equal(u,uid);assert.deepEqual(span,span.month?{year:2026,month:12}:{year:2026});};
const dayCheck=(date,u)=>{assert.equal(date,iso);assert.equal(u,uid);};
const check={updatedAt:1,stampedAt:2,carts:[{no:'28',chg:false,bad:true},{no:'3',chg:true,bad:false}],
  progress:{total:2,checked:1},checklist:{x:true},returnStatus:{allDone:true,checks:[{label:'무전기 충전',done:false}]}};
const deps={
  wd:{isWorkDay:d=>d.kind==='work',isWorkDone:(d,t)=>t===now,workDays:(s,u,t)=>{
    spanCheck(s,u);assert.equal(t,now);return {all:[day],done:[day],upcoming:[],duty:[day]};}},
  journal:{summary:(s,u)=>{spanCheck(s,u);return {spare:0,off:0,vacation:1,sick:0,removed:0};}},
  rounds:(d,u)=>{dayCheck(d,u);return day;},
  dutyForToday:(u,d)=>{dayCheck(d,u);return {...day.duty,start:'10:00',end:'17:00'};},
  danbuPartOn:d=>d===iso,
  ledger:{summary:(s,u)=>{spanCheck(s,u);return summary;},effPartsFor:(d,u)=>{dayCheck(d,u);return ['2'];}},
  worklog:{summary:(s,u)=>{spanCheck(s,u);return {workedDays:4,pendingDays:1,blankDays:0,totalKm:39.5,estFuel:5000};}},
  retainDays:()=>45,
  cartcheck:{getDay:(d,u)=>{dayCheck(d,u);return check;},getItems:u=>{assert.equal(u,uid);return [{key:'x',label:'완료항목'},{key:'y',label:'연습장 정리'}];}},
};
function read(id,period=iso) {
  const out=readRecord(id,{deps,uid,period,now});
  assert.doesNotMatch(out,/비공개|NaN|undefined/);
  return out;
}
for (const bad of [0,-1,7.3,'7',null,undefined]) assert.throws(()=>readRecord('memo',{deps,uid:bad,period:iso,now}),/Invalid member/);
for (const invalid of ['2026-02-29','2026-13','2026-00-01','2026-04-31','2026-12-19T00:00','../data',null]) assert.throws(()=>read('memo',invalid),/Invalid period/);
assert.throws(()=>read('not-a-tool'),/Unsupported/);
assert.match(read('journal'),/단부제.*12:30.*IN/);
assert.doesNotMatch(read('journal'),/우산|07:00|OUT/);
assert.match(read('memo'),/뿌듯.*\n.*우산/);
assert.match(read('duty'),/2부 당번.*10:00.*17:00/);
assert.match(read('check'),/28번 카트.*충전 미체크.*이상 표시 있음/);
assert.match(read('check'),/3번 카트.*충전 체크 완료/);
assert.match(read('check'),/장비 미체크.*무전기 충전[\s\S]*1\/2[\s\S]*연습장 정리/);
assert.doesNotMatch(read('check'),/완료항목/);
assert.match(read('check','2026-11-01'),/보관 기간/);
assert.match(read('check','2026-12-25'),/아직/);
assert.match(read('goal','2026-12'),/90,000원[\s\S]+110,000원[\s\S]+22,000원/);
assert.match(read('breakdown'),/2부.*80,000원/);
assert.match(read('costs'),/식대 5,000원/);
assert.doesNotMatch(read('costs'),/기타/);
for (const span of ['2026','2026-12']) {
  assert.match(read('journal',span),/마친 근무 1일[\s\S]+휴가 1일/);
  assert.match(read('duty',span),/12월 19일.*2부 당번/);
  assert.match(read('mileage',span),/39.5km[\s\S]+5,000원/);
  assert.match(read('breakdown',span),/2부.*80,000원/);
  assert.match(read('costs',span),/9,000원[\s\S]+기타 4,000원/);
  assert.match(read('memo',span),/날짜/);
  assert.match(read('check',span),/날짜/);
}
assert.match(read('goal','2026'),/월별/);
assert.match(read('mileage'),/월별/);
console.log('PASS Didi records (synthetic data)');
