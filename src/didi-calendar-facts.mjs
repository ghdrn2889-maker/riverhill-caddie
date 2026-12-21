import {validPeriod} from './didi-dates.mjs';
import {kst} from './didi-ai.mjs';

const month=m=>validPeriod(m)&&m.length===7;

// Use the same completed-work test as the calendar and settlement screen.
// Duty without a round often has an "off" roster entry. It isn't a day off.
function category(day,wd,now){
  if(day.excluded||day.offReason==='removed')return;
  if(wd.isWorkDay(day))return wd.isWorkDone(day,now)?'worked':undefined;
  if(day.duty?.kind||day.offReason==='closed')return;
  if(day.kind==='spare')return 'spare';
  if(day.kind!=='off')return;
  if(day.offType==='sick'||day.offType==='vacation')return day.offType;
  if(!day.offType||day.offType==='off')return 'off';
}

// A missing month means no usable attendance evidence. Never infer days off
// from an empty cell, a memo, or the absence of paid work. Only counts leave
// this reader. throughDay optionally aligns partial-month comparisons.
export async function calendarFacts({deps,uid,from,until,today,now,throughDay=31}={}){
  const facts=new Map();
  if(!Number.isSafeInteger(uid)||uid<1||!validPeriod(today)||today.length!==10||
    !month(from)||!month(until)||from>until||until>today.slice(0,7)||
    !Number.isInteger(throughDay)||throughDay<1||throughDay>31||
    typeof deps?.journal?.listJournal!=='function'||
    typeof deps?.wd?.isWorkDay!=='function'||typeof deps.wd.isWorkDone!=='function')return facts;
  try{
    // In a date-only replay, never assume a round has already finished today.
    const clock=now??deps.now?.()??Date.parse(today+'T00:00:00+09:00');
    if(!Number.isFinite(clock)||kst(clock)!==today)return facts;
    const days=await deps.journal.listJournal({},uid);
    if(!Array.isArray(days))return facts;
    const seen=new Set();
    for(const day of days){
      const date=day?.date;
      if(!validPeriod(date)||date.length!==10)return new Map();
      const key=date.slice(0,7);
      if(key<from||key>until||date>today||Number(date.slice(8))>throughDay)continue;
      // The journal has a single final status per date, even on two rounds.
      if(seen.has(date))return new Map();
      seen.add(date);
      const kind=category(day,deps.wd,clock);
      if(!kind)continue;
      const row=facts.get(key)??{sick:0,off:0,vacation:0,spare:0,worked:0,recorded:0};
      row[kind]++;
      row.recorded++;
      facts.set(key,row);
    }
    return facts;
  }catch{
    // An unavailable calendar must not turn into a claim about attendance.
    return new Map();
  }
}
