import {validPeriod} from './didi-dates.mjs';
import {day,month as offsetMonth,safe} from './didi-target-data.mjs';

const validMonth=m=>validPeriod(m)&&m.length===7;
const matches=(declared,actual)=>safe(actual)&&(declared===undefined||declared===actual);

// One ledger.summary({}, uid) result covers every available year. Validate
// totals against the full snapshot, but only chart records inside the window.
export function monthlyHistory(snapshot,options){
  const {metric,today,from,until,tip=true,throughDay=31}=options??{};
  if(!Number.isInteger(throughDay)||throughDay<1||throughDay>31)return {error:true};
  if(!day(today)||typeof tip!=='boolean'||!['income','expenses','net'].includes(metric))return {error:true};
  const current=today.slice(0,7),last=until===undefined?current:until;
  if(!validMonth(last)||last>current||from!==undefined&&(!validMonth(from)||from>last))
    return {error:true};

  const values=new Map();
  let first=last;
  function record(date,amount){
    const month=date.slice(0,7);
    if(date>today||month>last||from!==undefined&&month<from||Number(date.slice(8))>throughDay)return;
    if(month<first)first=month;
    values.set(month,(values.get(month)??0)+amount);
  }

  let wages=0,tips=0,costs=0;
  if(!Array.isArray(snapshot?.rows))return {error:true};
  for(const row of snapshot.rows){
    if(!day(row?.date))return {error:true};
    if(metric==='expenses'){
      // A paid day establishes a recorded month even with no expenses.
      record(row.date,0);
      continue;
    }
    if(!safe(row.revenue)||!safe(row.tip??0))return {error:true};
    wages+=row.revenue;
    tips+=row.tip??0;
    record(row.date,row.revenue+(tip?row.tip??0:0));
  }
  if(metric!=='expenses'&&(!matches(snapshot.workRevenue,wages)||!matches(snapshot.tipTotal,tips)||
    !matches(snapshot.revenueTotal,wages+tips)))return {error:true};
  if(metric!=='income'){
    if(!Array.isArray(snapshot?.expenses))return {error:true};
    for(const item of snapshot.expenses){
      if(!day(item?.date)||!safe(item.amount))return {error:true};
      costs+=item.amount;
      record(item.date,metric==='net'?-item.amount:item.amount);
    }
    if(!matches(snapshot.expTotal,costs))return {error:true};
  }
  if(metric==='net'&&snapshot.netProfit!==undefined&&snapshot.netProfit!==wages+tips-costs)
    return {error:true};

  // A settled zero, including offsetting income and costs, differs from
  // a gap. Do not fill the latter with a zero or truncate to the last year.
  if(!values.size)return {rows:[]};
  const rows=[];
  for(let month=from??first;month<=last;month=offsetMonth(month,1))
    rows.push({month,amount:values.get(month)??null});
  return {rows};
}
