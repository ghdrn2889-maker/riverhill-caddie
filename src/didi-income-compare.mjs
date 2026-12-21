import { kst } from './didi-ai.mjs';
import { validPeriod } from './didi-dates.mjs';
import { normalizeDidiInput, requestBoundary } from './didi-policy.mjs';
import { label, month as offsetMonth } from './didi-target-data.mjs';

const labels={net:'순수익',income:'총수입',expenses:'등록한 지출'};
const won=n=>n.toLocaleString('ko-KR')+'원';
const money=n=>Number.isSafeInteger(n)&&n>=0;
const span=ym=>({year:Number(ym.slice(0,4)),month:Number(ym.slice(5))});
const lastDay=ym=>new Date(Date.UTC(span(ym).year,span(ym).month,0)).getUTCDate();
const reply=answer=>({source:'local',context:{intent:'help'},answer});
const unsure=answer=>({...reply(answer),uncertain:true});
const categoryNames=['주유','톨비','식대','주차','기타'];

// Use the settled rows (including the historical fee and any reduced rate).
// Never read a receipt, merchant, note, upcoming shift or projected income.
function summarize(s,ym,end,metric){
  if(!s||!Array.isArray(s.rows)||!Array.isArray(s.expenses))return;
  const inMonth=date=>validPeriod(date)&&date.length===10&&date.slice(0,7)===ym;
  const inRange=date=>Number(date.slice(8))<=end;
  let wages=0,tips=0,cost=0,paid=false,spent=false;
  const categories=new Map();
  if(metric!=='expenses'){
    let allWages=0,allTips=0;
    for(const row of s.rows){
      if(!inMonth(row?.date)||!money(row.revenue)||!money(row.tip))return;
      allWages+=row.revenue;allTips+=row.tip;
      if(!inRange(row.date))continue;
      paid=true;
      wages+=row.revenue;tips+=row.tip;
    }
    if(!money(allWages+allTips)||s.workRevenue!==allWages||s.tipTotal!==allTips||
      s.revenueTotal!==undefined&&s.revenueTotal!==allWages+allTips)return;
  }
  if(metric!=='income'){
    let allCosts=0;
    for(const row of s.expenses){
      if(!inMonth(row?.date)||!money(row.amount))return;
      allCosts+=row.amount;
      if(!inRange(row.date))continue;
      spent=true;
      cost+=row.amount;
      const cat=categoryNames.includes(row.category)?row.category:'기타';
      categories.set(cat,(categories.get(cat)||0)+row.amount);
    }
    if(!money(allCosts)||s.expTotal!==allCosts)return;
  }
  if(metric==='net'&&s.netProfit!==undefined&&s.netProfit!==s.workRevenue+s.tipTotal-s.expTotal)return;
  // An empty month is different from a month with a recorded zero or with
  // paid shifts but no registered expenses. Do not extrapolate missing pay.
  const paidDays=new Set(s.rows.filter(r=>inMonth(r?.date)&&inRange(r.date)).map(r=>r.date)).size;
  const recorded=metric==='expenses'?spent||paidDays>0:paid;
  if(!recorded)return {empty:true};
  return {wages,tips,income:wages+tips,expenses:cost,net:wages+tips-cost,categories,paidDays};
}

const change=n=>n===0?'같아요.':won(Math.abs(n))+(n>0?' 늘었어요.':' 줄었어요.');
function breakdown(a,b,metric){
  if(metric==='net')return '총수입은 '+change(a.income-b.income)+' 지출은 '+change(a.expenses-b.expenses);
  if(metric==='income')return '캐디피는 '+change(a.wages-b.wages)+' 팁은 '+change(a.tips-b.tips);
  const changes=categoryNames.map(cat=>[cat,(a.categories.get(cat)||0)-(b.categories.get(cat)||0)])
    .filter(([,diff])=>diff!==0).sort((x,y)=>Math.abs(y[1])-Math.abs(x[1]));
  return changes.map(([cat,diff])=>cat+' '+change(diff)).join('\n')||'항목별 지출도 같아요.';
}

export async function compareIncome({deps,uid,now,months,metric}){
  if(!Number.isSafeInteger(uid)||uid<1||!Number.isFinite(now)||!Number.isFinite(new Date(now+32400000).getTime())||
    typeof metric!=='string'||!Object.hasOwn(labels,metric)||!Array.isArray(months)||months.length!==2||
    months[0]===months[1]||![months[0],months[1]].every(m=>validPeriod(m)&&m.length===7))
    return unsure('비교할 두 달과 정산 항목을 확인해 주세요.');
  const today=kst(now),current=today.slice(0,7);
  if(months.some(m=>m>current))return unsure('아직 오지 않은 달은 확정된 정산 내역이 없어 비교하기 어려워요.');
  const cutoff=months.includes(current)?Math.min(Number(today.slice(8)),...months.map(lastDay)):null;
  const names=months.map(ym=>(ym.slice(0,4)===today.slice(0,4)?'':ym.slice(0,4)+'년 ')+span(ym).month+'월');
  const basis=cutoff?'이번 달이 아직 끝나지 않아 두 달 모두 '+(cutoff===1?'1일만':'1일부터 '+cutoff+'일까지')+' 비교했어요.':'';
  const pair=await Promise.all(months.map(async ym=>{
    try{return summarize(await deps.ledger.summary(span(ym),uid),ym,cutoff??lastDay(ym),metric);}
    catch{return undefined;}
  }));
  if(pair.some(m=>!m))return unsure('두 달의 정산 내역을 정확히 확인하지 못했어요. 잠시 후 다시 말씀해 주세요.');
  if(pair.some(m=>m.empty)){
    const missing=names.filter((_,i)=>pair[i].empty).join('과 ');
    const period=cutoff?' '+(cutoff===1?'1일':'1~'+cutoff+'일'):'';
    return unsure(missing+period+'에 '+(metric==='expenses'?'정산 기록':'확정된 수입 기록')+'이 없어 비교하기 어려워요.');
  }
  const [a,b]=pair,diff=a[metric]-b[metric],title=labels[metric];
  if(!Number.isSafeInteger(diff))return unsure('정산 금액을 확인하기 어려워 비교를 멈췄어요.');
  const lead=diff===0?names.join('과 ')+'의 '+title+'은 '+won(a[metric])+'으로 같아요.':
    names[0]+' '+title+'은 '+names[1]+'보다 '+change(diff);
  const lines=pair.map((m,i)=>names[i]+' · '+(metric==='net'?
    '총수입 '+won(m.income)+' − 지출 '+won(m.expenses)+' = 순수익 '+won(m.net):
    metric==='income'?'캐디피 '+won(m.wages)+' + 팁 '+won(m.tips)+' = 총수입 '+won(m.income):
    '등록한 지출 '+won(m.expenses)));
  // Keep the same comparison window and signed amounts as the text. Only
  // the selected metric can leave this reader, never the underlying rows.
  const visual={kind:'comparison',metric,rows:pair.map((m,i)=>({month:months[i],amount:m[metric]}))};
  return {...reply([lead,basis].filter(Boolean).join('\n')),visual,detailsLabel:'자세히 보기',
    details:[breakdown(a,b,metric),...lines,metric!=='expenses'?'확정 수입이 있는 날 · '+pair.map((m,i)=>names[i]+' '+m.paidDays+'일').join(' / '):''].filter(Boolean).join('\n')};
}

// Only a standalone retrospective chart can open several months of records.
// Consume one metric and one window, declining requests with any unmatched
// constraints, other dates, names, negations, write actions or mixed topics.
function trendScope(question){
  if(typeof question!=='string'||question.length>160)return;
  const text=normalizeDidiInput(question);
  const s=text.replace(/\s/g,'').replace(/^디디야?[,，]?/,'').replace(/[.!?~…]+$/,'');
  if(!/최근|지난|월별|달별|다달이/.test(s)||requestBoundary(text))return;
  const period=s.match(/(최근|지난)(\d+|세|석|네|넉|다섯|여섯|일곱|여덟|아홉|열두|열한|열)(?:개월|달)(?:간|동안)?/);
  if(!period&&!/월별|달별|다달이/.test(s))return;
  const term=s.match(/순수익|순이익|순익|순수입|실수입|등록한지출|지출|경비|쓴돈|총수익|총수입|수익|수입|번돈/);
  if(!term)return;
  const rest=s.replace(term[0],'').replace(period?.[0]??'','')
    .replace(/월별|달별|다달이|추이|흐름|변화|비교|막대그래프|그래프|차트|시각화|표형태|표로/g,'')
    .replace(/내가|나의|내|제가|저의|제|본인|으로|로|은|는|을|를|의|좀|한눈에|보기쉽게|보기좋게|한번|,|，/g,'');
  if(!/^(?:보여|그려|나타내|정리해|만들어|알려|해|부탁해|보고싶어)?(?:줘|주세요|줄래|줄수있어|줄수있을까)?요?$/.test(rest))return;
  const word=period?.[2];
  const count=word?({세:3,석:3,네:4,넉:4,다섯:5,여섯:6,일곱:7,여덟:8,아홉:9,열:10,열한:11,열두:12}[word]??Number(word)):6;
  if(count<3)return;
  const metric=/^순|실수입/.test(term[0])?'net':/지출|경비|쓴돈/.test(term[0])?'expenses':'income';
  return {metric,count,includeCurrent:period?.[1]==='최근'};
}

export async function incomeTrend({question,deps,uid,now}){
  const scope=trendScope(question);
  if(!scope||!Number.isSafeInteger(uid)||uid<1||!Number.isFinite(now)||
    !Number.isFinite(new Date(now+32400000).getTime()))return;
  const {metric,count,includeCurrent}=scope;
  if(count>12)return unsure('월별 추이는 한 번에 3~12개월까지 볼 수 있어요. 몇 개월로 볼까요?');
  const today=kst(now),last=offsetMonth(today,includeCurrent?0:-1);
  const months=Array.from({length:count},(_,i)=>offsetMonth(last,1+i-count));
  if(!months.every(validPeriod))return;
  const rows=[];
  // Completed months use their full totals. For the current month cap both
  // charges and earnings at today's KST date, without prorating older months.
  for(const month of months){
    let data;
    try{
      const end=includeCurrent&&month===last?Number(today.slice(8)):lastDay(month);
      data=summarize(await deps.ledger.summary(span(month),uid),month,end,metric);
    }catch{/* A failed read is not a month without records. */}
    if(!data)return unsure(label(month)+' 정산 내역을 확인하지 못해 추이를 만들지 못했어요.');
    rows.push({month,amount:data.empty?null:data[metric]});
  }
  const known=rows.filter(r=>r.amount!==null);
  const period=label(months[0])+' ~ '+label(last);
  const basis=includeCurrent?'\n이번 달은 오늘 '+Number(today.slice(8))+'일까지의 기록만 담았어요.':'';
  const sum=known.reduce((total,row)=>total+BigInt(row.amount),0n);
  const total=known.length>=2?'\n기록이 있는 '+known.length+'개월 합계는 '+sum.toLocaleString('ko-KR')+'원이에요.':'';
  const summary=period+' · '+labels[metric]+basis+total;
  if(!known.length)return unsure(summary+'\n이 기간에 확인할 수 있는 정산 기록이 없어요.');
  const lines=rows.map(r=>label(r.month)+' · '+(r.amount===null?'기록 없음':won(r.amount)));
  const answer=[summary,...lines].join('\n');
  if(known.length<2)return unsure(answer+'\n추이를 보려면 두 달 이상의 기록이 필요해요.');
  return {...reply(answer),visual:{kind:'trend',metric,rows,summary}};
}
