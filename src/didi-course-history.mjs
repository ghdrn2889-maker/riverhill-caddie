import {readFileSync,statSync} from 'node:fs';
import {validPeriod} from './didi-dates.mjs';

// The same packaged, course-wide daily totals used by teamhist.mjs. This
// optional detail never participates in personal estimates or allocation.
let cached;
function history(){
  if(cached!==undefined)return cached;
  const file=new URL('./team-history.json',import.meta.url);
  cached=null;
  try{
    const info=statSync(file);
    if(info.isFile()&&info.size<=1024*1024)
      cached=JSON.parse(readFileSync(file,'utf8'))?.days??null;
  }catch{/* A missing reference must not interrupt the member's plan. */}
  return cached;
}

// Use the last two completed occurrences of the same calendar month.
// Drop each sparse month separately so a few exceptional days in one
// year cannot distort a well-documented month in the other.
function sample(days,year,mm){
  const limit=new Date(Date.UTC(year,Number(mm),0)).getUTCDate();
  let count=0,sum=0;
  for(let i=1;i<=limit;i++){
    const day=days[year+mm+String(i).padStart(2,'0')];
    const n=day?.f??day?.b;
    if(!Number.isSafeInteger(n)||n<0)continue; // blanks are not zeros
    count++;
    sum+=n;
  }
  if(count*2>=limit&&Number.isSafeInteger(sum))return {year,count,sum};
}

export function courseHistory(rows,today,days=history()){
  if(!validPeriod(today)||today.length!==10||!Array.isArray(rows)||rows.length>24||
     !days||typeof days!=='object')return '';
  const current=today.slice(0,7),seen=new Set(),items=[];
  for(const row of rows){
    const ym=row?.month;
    if(!validPeriod(ym)||ym.length!==7||ym<current)continue;
    const mm=ym.slice(5);
    if(seen.has(mm))continue;
    seen.add(mm);
    const year=Number(today.slice(0,4))-(mm>=current.slice(5)?1:0);
    const pair=[sample(days,year,mm),sample(days,year-1,mm)].filter(Boolean);
    if(!pair.length)continue;
    const n=pair.reduce((a,x)=>a+x.count,0),total=pair.reduce((a,x)=>a+x.sum,0);
    if(!Number.isSafeInteger(total))continue;
    const basis=(pair.length===1?pair[0].year+'년 ':'')+n+'일치';
    items.push(Number(mm)+'월('+basis+') '+Math.round(total/n)+'팀');
  }
  return items.length?'골프장 전체 하루 평균 (개인 배치 아님)\n'+items.join(' · ')+
    '\n최근 두 번의 같은 달 중 절반 이상 기록된 달만 봤어요.':'';
}
