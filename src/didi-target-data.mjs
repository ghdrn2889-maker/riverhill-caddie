import {periodOf,validPeriod} from './didi-dates.mjs';
import {kst} from './didi-ai.mjs';

export const pad=x=>String(x).padStart(2,'0');
export const won=n=>n.toLocaleString('ko-KR')+'원';
export const day=d=>validPeriod(d)&&d.length===10;
export const label=d=>d.slice(0,4)+'년 '+(+d.slice(5,7))+'월'+(day(d)?' '+(+d.slice(8))+'일':'');
export const lastOf=m=>m+'-'+new Date(Date.UTC(+m.slice(0,4),+m.slice(5),0)).getUTCDate();
export const month=(d,n)=>new Date(Date.UTC(+d.slice(0,4),+d.slice(5,7)-1+n,1)).toISOString().slice(0,7);
export const shift=(d,n)=>kst(Date.parse(d),n);
export const compact=q=>q.replace(/[\s!?~…,]/g,'').replace(/\.+$/,'').replace(/^디디야?/,'');
export const safe=n=>Number.isSafeInteger(n)&&n>=0;
export const reply=(answer,extra={})=>({answer,source:'local',context:{intent:'help'},...extra});
export const ask=answer=>reply(answer,{uncertain:true});

export function bound(raw,today,side,prior){
  const end=side==='end',y=+today.slice(0,4);
  const s=raw.replace(/연말|(?<=년)말/g,'12월31일').replace(/연초|(?<=년)초/g,'1월1일')
    .replace(/월말/g,'월').replace(/월초/g,'월1일');
  if(!s)return;
  const explicitYear=/년|올해|지난해/.test(s);
  const relative=s.match(/이번달|이달|저번달|지난달|다음달|금월/);
  let d;
  if(relative&&!/\d+일/.test(s))d=month(today,/저번달|지난달/.test(s)?-1:/다음달/.test(s)?1:0);
  else if(/^\d{1,2}일/.test(s)&&prior?.length>=7)d=prior.slice(0,7)+'-'+pad(parseInt(s,10));
  else d=periodOf(s,today);
  if(d===undefined)return;
  if(!validPeriod(d))return null;
  if(d.length===4)d+=end?'-12':'-01';
  if(!explicitYear&&!relative&&/^\d{1,2}월/.test(s)){
    const ref=d.length===7?(end?lastOf(d):d+'-01'):d;
    if(end&&ref<today)d=(y+1)+d.slice(4);
    if(!end&&ref>today)d=(y-1)+d.slice(4);
  }
  if(!validPeriod(d))return null;
  if(d.length===7&&!end)d+='-01';
  return d;
}
export const datePattern=/(?<!\d)(?:(?:20)?\d\d[./-])?\d{1,2}[./-]\d{1,2}(?!\d)|(?:(?:20\d\d|\d\d)년|올해|내년|작년|지난해|금년)?(?:\d{1,2}월(?:\d{1,2}일|말|초)?|연말|연초)|이번달|저번달|지난달|다음달|이달|금월|올해|내년[말초]?|작년[말초]?|지난해|금년|20\d\d년[말초]?|오늘|내일|어제|모레|(?<!\d)\d{1,2}일(?!간)/g;
export function settled(snapshot,from,end,plan){
  if(from>end)return {fresh:true,earned:0};
  if(!Array.isArray(snapshot?.rows)||plan.net&&!Array.isArray(snapshot.expenses))return;
  const included=r=>r.date>=from&&r.date<=end;
  let count=0,wages=0,tips=0,costs=0,allWages=0,allTips=0,allCosts=0;
  for(const r of snapshot.rows){
    if(!day(r?.date)||!safe(r.revenue)||!safe(r.tip??0))return;
    allWages+=r.revenue;allTips+=r.tip??0;
    if(!included(r))continue;
    count++;wages+=r.revenue;tips+=r.tip??0;
  }
  if(plan.net)for(const r of snapshot.expenses){
    if(!day(r?.date)||!safe(r.amount))return;
    allCosts+=r.amount;
    if(included(r))costs+=r.amount;
  }
  const matches=(v,n)=>safe(n)&&(v===undefined||v===n);
  if(!matches(snapshot.workRevenue,allWages)||!matches(snapshot.tipTotal,allTips)||
    !matches(snapshot.revenueTotal,allWages+allTips)||plan.net&&!matches(snapshot.expTotal,allCosts))return;
  if(!count)return {empty:true};
  return {count,wages,tips,costs,earned:wages+(plan.tip?tips:0)-costs};
}

// When there are two amounts require distinct roles. Don't subtract two
// candidate targets or silently add an already earned figure to the ledger.
export function statedPair(q,hits){
  if(hits.length!==2||hits.some(h=>!safe(h.value)))return;
  const [a,b]=hits;
  const s=compact(q.slice(0,a.start)+'A'+q.slice(a.end,b.start)+'B'+q.slice(b.end));
  const earned=id=>new RegExp(id+'(?:은|을|정도|이나|까지)?(?:이미|벌써)?(?:벌었|벌어놨|벌었어|모았|채웠|벌어뒀)|(?:지금까지|현재까지|누적|이미|모은건|번돈)(?:는|은|이|가|총|약|한)*'+id).test(s);
  const goal=id=>new RegExp('목표(?:액|금액)?(?:가|는|를|은)?'+id+'|'+id+'(?:이|을|은)?(?:목표|까지|채우|채울|벌고싶|벌려면|달성)').test(s);
  if(earned('A')&&!earned('B')&&goal('B'))return {target:b,earned:a.value};
  if(earned('B')&&!earned('A')&&goal('A'))return {target:a,earned:b.value};
}
