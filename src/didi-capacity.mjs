import {validPeriod} from './didi-dates.mjs';

const day=d=>validPeriod(d)&&d.length===10;
const count=n=>Number.isSafeInteger(n)&&n>=0;
const monthNo=ym=>Number(ym.slice(5,7));
const monthDays=ym=>new Date(Date.UTC(Number(ym.slice(0,4)),monthNo(ym),0)).getUTCDate();
const check=(declared,actual)=>count(actual)&&(declared===undefined||declared===actual);
const tooLarge=Object.freeze({error:'목표가 너무 커서 정확히 나누기 어려워요. 금액과 팀 수를 확인해 주세요.'});

// ledger.summary({}, uid) returns one row per paid day. A two-part day is
// two teams, including partially settled rounds. Never infer teams from pay.
function history(snapshot,today,tip,net){
  if(!Array.isArray(snapshot?.rows)||net&&!Array.isArray(snapshot.expenses))return;
  const dates=new Set(),months=new Map();
  let wages=0,tips=0,costs=0,earned=0,teams=0;
  for(const row of snapshot.rows){
    if(!day(row?.date)||!count(row.revenue)||!count(row.tip??0)||dates.has(row.date))return;
    dates.add(row.date);
    wages+=row.revenue;
    tips+=row.tip??0;
    if(row.date>today)continue;
    const parts=row.parts;
    if(!Array.isArray(parts)||parts.length>3||![...parts].every(p=>['1','2','3',1,2,3].includes(p))||
       new Set(parts.map(String)).size!==parts.length)return;
    if(!parts.length&&!row.revenue&&!row.tip)continue;
    if(!parts.length||!row.revenue)return;
    earned+=row.revenue+(tip?row.tip??0:0);
    teams+=parts.length;
    const ym=row.date.slice(0,7),d=Number(row.date.slice(8));
    const m=months.get(ym)??{teams:0,days:0,first:32,last:0};
    m.teams+=parts.length;
    m.days++;
    m.first=Math.min(m.first,d);
    m.last=Math.max(m.last,d);
    months.set(ym,m);
  }
  if(!check(snapshot.workRevenue,wages)||!check(snapshot.tipTotal,tips)||
     !check(snapshot.revenueTotal,wages+tips))return;
  if(net){
    for(const e of snapshot.expenses){
      if(!day(e?.date)||!count(e.amount))return;
      costs+=e.amount;
      if(e.date<=today)earned-=e.amount;
    }
    if(!check(snapshot.expTotal,costs)||
       snapshot.netProfit!==undefined&&snapshot.netProfit!==wages+tips-costs)return;
  }

  // Compare like calendar months only. Ongoing months, an isolated round
  // and a short run of records are too little evidence to project a month.
  const comparable=new Map();
  for(const [ym,m] of months){
    if(ym>=today.slice(0,7)||m.days<3||m.last-m.first<14)continue;
    const key=monthNo(ym),sample=comparable.get(key)??{teams:0,months:0};
    sample.teams+=m.teams;
    sample.months++;
    comparable.set(key,sample);
  }
  return {earned,teams,comparable};
}

function calendar(start,end,season,comparable,caps){
  const result=[];
  const {peak,low=12}=season??{};
  const first=start.slice(0,7),last=end.slice(0,7);
  for(let month=first;month<=last;){
    const m=monthNo(month),length=monthDays(month);
    const days=(month===last?Number(end.slice(8)):length)-(month===first?Number(start.slice(8)):1)+1;
    const high=peak===undefined||(peak<low?m>=peak&&m<low:m>=peak||m<low);
    const sample=comparable.get(m);
    result.push({month,days,high,cap:caps?.[month],share:days/length,samples:sample?.months,
      estimate:sample?sample.teams/sample.months*days/length:undefined});
    if(month===last)break;
    month=new Date(Date.UTC(Number(month.slice(0,4)),m,1)).toISOString().slice(0,7);
  }
  return result;
}

// Fix binding limits first, then divide the balance using the same proportions.
// Only round after redistribution so a limit never becomes a minimum quota.
function divide(total,months,weight){
  const counts=months.map(()=>0);
  let active=months.map((m,i)=>({i,w:weight(m),cap:m.cap??Infinity})).filter(a=>a.w>0&&a.cap>0);
  let remaining=total;
  while(remaining>0){
    const sum=active.reduce((n,a)=>n+a.w,0);
    if(!sum)return;
    const shares=active.map(a=>({...a,value:remaining*a.w/sum}));
    const limited=shares.filter(a=>a.value>=a.cap);
    if(limited.length){
      for(const {i,cap} of limited){
        counts[i]=cap;
        remaining-=cap;
      }
      active=active.filter(a=>!counts[a.i]);
      continue;
    }
    // Largest remainders keep the sum exact for short periods and tiny goals.
    for(const {i,value} of shares){
      counts[i]=Math.floor(value);
      remaining-=counts[i];
    }
    if(!count(remaining)||remaining>shares.length)return null;
    const extra=a=>a.value-counts[a.i];
    shares.sort((a,b)=>extra(b)-extra(a)||Number(months[b.i].high)-Number(months[a.i].high));
    for(let j=0;j<remaining;j++)counts[shares[j].i]++;
    break;
  }
  return counts;
}

function allocate(total,months,season,even){
  const high=months.filter(m=>m.high),low=months.filter(m=>!m.high);
  const mixed=high.length>0&&low.length>0;
  const enough=months.every(m=>m.estimate!==undefined);
  const average=group=>group.reduce((a,m)=>a+m.estimate,0)/group.reduce((a,m)=>a+m.share,0);
  const basis=enough?'예상은 지난 같은 달에 정산한 팀 수의 평균이에요.':
    months.some(m=>m.estimate!==undefined)?'예상은 지난 같은 달의 정산 기록이 충분한 달에만 참고로 적었어요.':
    '같은 달 기록이 부족해 목표 팀 수만 잡았어요.';
  let counts,source,illustrative=false;
  if(!even&&season?.ratio!==undefined){
    counts=divide(total,months,m=>m.share*(m.high?1:season.ratio));
    source='비수기 목표를 성수기의 '+Number((season.ratio*100).toFixed(2))+'%로 잡았어요.';
  }else if(!even&&enough&&(!mixed||average(high)>average(low))){
    counts=divide(total,months,m=>m.estimate);
    source='지난 같은 달의 정산 팀 수에 비례해 목표를 나눴어요.';
  }else if(!even&&mixed){
    // This is a suggested target split. Never use the example ratio to
    // fabricate a historical estimate or persist it as the user's choice.
    illustrative=true;
    counts=divide(total,months,m=>m.share*(m.high?1:0.5));
    source=(enough?'과거 기록은 말씀하신 계절 흐름과 달라요. ':'')+
      '비수기 목표를 성수기의 절반(50%)으로 잡은 예시예요.';
  }else{
    counts=divide(total,months,m=>m.share);
    source='월별 목표를 고르게 나눴어요.';
  }
  if(months.some(m=>m.cap!==undefined))source+=' 말씀하신 월별 한도도 반영했어요.';
  if(months.some(m=>m.share<1))source+=' 일부만 포함된 달은 일수에 맞췄어요.';
  return {counts,source:source+' '+basis,illustrative};
}

// Plan only the outstanding balance, never the entire goal a second time.
// All dates are inclusive KST calendar dates supplied by the caller.
export function capacity({snapshot,start,end,today,left,tip=true,net=false,season,rate,teamGoal,even=false,caps}={}){
  if(!day(today)||!day(start)||!day(end)||start<today||end<start)
    return {error:'앞으로 계획할 시작일과 마감일을 확인해 주세요.'};
  if((left==null)===(teamGoal==null)||!count(left??teamGoal))
    return {error:'앞으로 채울 금액이나 목표 팀 수를 알려 주실래요?'};
  if(rate!=null&&(!count(rate)||rate===0))return {error:'한 팀당 금액을 원 단위로 알려 주세요.'};
  const month=m=>Number.isInteger(m)&&m>=1&&m<=12;
  if(season!=null&&(!month(season.peak)||!month(season.low??12)||season.peak===(season.low??12)||
     season.ratio!==undefined&&(!Number.isFinite(season.ratio)||season.ratio<0||season.ratio>1)))
    return {error:'성수기와 비수기 시작 월, 목표 비율을 확인해 주세요.'};
  if(caps!=null&&(typeof caps!=='object'||![Object.prototype,null].includes(Object.getPrototypeOf(caps))||
     Object.entries(caps).some(([ym,n])=>ym.length!==7||!validPeriod(ym)||ym<start.slice(0,7)||ym>end.slice(0,7)||!count(n))))
    return {error:'계획 기간에 들어가는 달과 그달에 뛸 수 있는 최대 팀 수를 확인해 주세요.'};

  const records=history(snapshot??{rows:[],expenses:[]},today,tip,net&&!rate);
  if(!records)return {error:'정산 기록과 근무한 부를 확인하지 못했어요. 잠시 뒤에 다시 계산해 볼게요.'};
  const {teams,earned,comparable}=records;
  const unit=rate??(teams&&earned>=teams?earned:null);
  const divisor=rate||!unit?1:teams;
  if(!unit&&left)return {needRate:true,error:'정산 기록으로 팀당 금액을 구하기 어려워요. 한 팀에 얼마로 잡을까요?'};
  // Retain the exact average until after rounding *up* to whole teams.
  const total=teamGoal??(left?Number((BigInt(left)*BigInt(divisor)-1n)/BigInt(unit)+1n):0);
  if(!count(total)||!count(total*(unit??0)))return tooLarge;
  const months=calendar(start,end,season,comparable,caps);
  if(!count(total*months.length))return tooLarge;
  const {counts,source,illustrative}=allocate(total,months,season,even);
  if(counts===null)return tooLarge;
  if(!counts&&months.some(m=>m.cap!==undefined)){
    const possible=months.reduce((sum,m)=>sum+(!m.high&&season?.ratio===0?0:m.cap??Infinity),0);
    const gap=possible<total?(left?Math.ceil(left-possible*unit/divisor).toLocaleString('ko-KR')+'원':(total-possible)+'팀')+' 모자라요. ':'';
    return {error:'지금 정한 월별 한도와 비율로는 '+total+'팀을 채울 수 없어요. '+gap+'한도나 기간을 조정해 볼까요?'};
  }
  if(!counts)return {error:'선택한 기간의 목표 비율이 모두 0%예요. 기간이나 비율을 바꿔 볼까요?'};
  let planned=0,amount=unit?0:null;
  const rows=months.map(({month,estimate,samples,cap},i)=>{
    const before=amount;
    planned+=counts[i];
    amount=unit?Math.round(planned*unit/divisor):null;
    return {month,teams:counts[i],amount:unit?amount-before:null,
      ...(cap===undefined?{}:{cap}),
      ...(estimate===undefined?{}:{expected:Math.round(estimate),samples})};
  });
  if(planned!==total||left&&amount<left)return tooLarge;
  const rateSource=rate?'말씀하신 팀당 금액으로 계산했어요.':!unit?'팀당 금액은 정산 자료가 부족해 비워 뒀어요.':
    '오늘까지 정산한 '+teams+'팀의 평균이에요. '+(tip?'팁 포함':'팁 제외')+(net?', 지출 차감':'')+' 기준이에요.';
  const warning=rows.some((r,i)=>r.teams>months[i].days*3)?'하루에 세 부씩 뛰어도 모자라는 달이 있어요. 기간이나 목표를 조정해 보세요.':
    rows.some(r=>r.teams>r.expected)?'지난 같은 달보다 더 많이 뛰어야 하는 달이 있어요.':undefined;
  return {rows,total,amount,rate:unit?Math.round(unit/divisor):null,source,rateSource,illustrative,...(warning?{warning}:{})};
}
