import {kst} from './didi-ai.mjs';
import {validPeriod} from './didi-dates.mjs';
import {offAdvice} from './didi-off.mjs';

const weekday=iso=>new Date(iso).getUTCDay();
const date=iso=>Number(iso.slice(5,7))+'월 '+Number(iso.slice(-2))+'일';
const label=iso=>date(iso)+'('+'일월화수목금토'[weekday(iso)]+')';
const month=iso=>iso.slice(0,7).replace('-','');
const validDate=s=>validPeriod(s)&&s.length===10;
const read=async fn=>{try{return await fn();}catch{return null;}};

// Retain the order used for "두 번째 날". Plot the chance of working, not
// the number of approvals. Empty application feeds are not a zero count.
function candidateView(chosen,{use,middle,block,conditional}){
  const title=middle?'날짜별 근무 예상':(block?'연속으로 ':'')+(use?'휴무를 고려할 날':'휴무를 아낄 만한 날');
  const subtitle=(conditional?'통합 순번인 경우 · ':'')+'출근을 가정한 예상이에요. 본배치에서 달라질 수 있어요.';
  const count=d=>d.count>0?d.count+'명':d.count===0?'글 없음':'미확인';
  const withPosts=chosen.some(d=>d.count>0);
  const columns=withPosts?['날짜','카페 휴무 신청','근무 가능성']:['날짜','근무 가능성'];
  const rows=chosen.map(d=>[label(d.iso),...(withPosts?[count(d)]:[]),d.prob+'%']);
  const branches=chosen.map(d=>({label:label(d.iso),items:['근무 가능성 '+d.prob+'%',
    ...(withPosts?['휴무 신청 '+count(d)]:[]),...(d.high?['다른 날 평균보다 많음']:[])]}));
  branches.push({label:'확인할 점',items:[...(conditional?['통합 순번 여부']:[]),'실제 근무는 본배치에서 확인']});
  const bars=chosen.map(d=>d.prob);
  const chartable=bars.every(n=>Number.isInteger(n)&&n>=0&&n<=100);
  return {title,subtitle,columns,rows,map:{root:title,branches},
    ...(chartable?{bars,unit:'%'}:{}),defaultView:chartable&&chosen.length>1?'bars':'table'};
}

// Only the ordered dates and work probabilities are needed for later turns.
// Never retain the roster, names, application texts or application reasons.
function response(answer,details,chosen=[]){
  return {
    reply:{answer,source:'local',context:{intent:'help'},uncertain:!chosen.length,
      ...(details?{details,detailsLabel:'판단 근거 보기'}:{})},
    dates:chosen.map(x=>x.iso),values:chosen.map(x=>x.prob)
  };
}

// One read per requested month. Unknown is distinct from no applications.
async function applications(deps,name,months){
  const occupied=new Set(),missing=new Set();
  await Promise.all([...months].map(async ym=>{
    const list=await read(()=>deps.requestList?.(name,ym));
    if(!list?.ok||!Array.isArray(list.list)){missing.add(ym);return;}
    for(const entry of list.list){
      const key=String(entry?.date||'').replaceAll('-','');
      if(!/^\d{8}$/.test(key)){missing.add(ym);continue;}
      // Even a withdrawn day off is evidence that this day was reconsidered.
      if(entry.kind==='휴무'||entry.kind==='프리휴무'||
         (!entry.cancelled&&entry.state!=='cancel'&&entry.state!=='no'))occupied.add(key);
    }
  }));
  return {occupied,missing};
}

// Compare entire windows when consecutive days are requested. Sorting the
// dates first would silently turn disjoint days into a consecutive break.
function pick(pool,use,consecutive,limit){
  const length=consecutive?limit:1;
  const groups=[];
  for(let i=0;i+length<=pool.length;i++){
    const days=pool.slice(i,i+length);
    if(days.at(-1).offset-days[0].offset!==length-1)continue;
    const sum=days.reduce((n,d)=>n+d.prob,0);
    const demand=days.reduce((n,d)=>n+(d.count??Infinity),0);
    groups.push({days,sum,demand});
  }
  groups.sort((a,b)=>(use?b.sum-a.sum:a.sum-b.sum)||a.demand-b.demand||a.days[0].offset-b.days[0].offset);
  return groups.slice(0,consecutive?1:limit).flatMap(g=>g.days);
}

// The model supplies a bounded, validated plan. All ranking and claims use a
// single member-scoped snapshot, with the same evidence as single-day advice.
export async function recommendDays({deps,uid,now,plan}){
  // Neither the calculator's monthly cap nor the number of applications is
  // an authoritative remaining leave balance. The limit is a result count.
  const quota=plan?.checkQuota===true?'이번 달 남은 휴무 횟수는 확인되지 않아요. ':'';
  let conditional=false;
  const result=(answer,details,chosen)=>response(quota+(conditional&&details?'통합 순번이라면 ':'')+answer,
    conditional&&details?details+'\n본인 순번이 있는 계산기 기준이에요. 날짜별 통합 여부는 경기과에 확인해 주세요.':details,chosen);
  const {goal,start,end,weekdays=[0,1,2,3,4,5,6],excluded=[],limit=2,consecutive=false}=plan||{};
  if(!Number.isSafeInteger(uid)||uid<1||!Number.isFinite(now)||
     !['use','save'].includes(goal)||![1,2,3].includes(limit)||typeof consecutive!=='boolean'||
     !validDate(start)||!validDate(end)||start>end||!Array.isArray(weekdays)||
     !weekdays.every(n=>Number.isInteger(n)&&n>=0&&n<=6)||!Array.isArray(excluded)||!excluded.every(validDate))
    return result('비교할 기간과 조건을 확인하기 어려워요. 날짜를 임의로 고르지 않았어요.');
  const today=kst(now),tomorrow=kst(now,1),last=kst(now,11);
  const from=start<tomorrow?tomorrow:start,to=end>last?last:end;
  if(from>to)return result('요청하신 기간은 근무 예상 범위 밖이에요. 지금은 '+date(tomorrow)+'부터 '+date(last)+'까지 살펴볼 수 있어요.');
  const clipped=from!==start||to!==end;
  const span=from===to?date(from):date(from)+'부터 '+date(to)+'까지';
  const partial=clipped?'요청하신 기간 중 '+span+'만 살펴봤어요.':'';
  const targets=[];
  for(let offset=1;offset<=11;offset++){
    const iso=kst(now,offset);
    if(iso>=from&&iso<=to&&weekdays.includes(weekday(iso))&&!excluded.includes(iso))targets.push({iso,offset});
  }
  if(!targets.length)return result('조건에 맞는 날짜가 없어요. 지금 비교할 수 있는 범위는 '+span+'예요.');
  const profile=await read(()=>deps.getProfile(uid));
  const name=String(profile?.board_name||'').trim();
  if(!name)return result('배치표에서 캐디님을 찾을 이름이 없어요. 프로필의 배치표 이름을 확인해 주세요.');
  const third=profile.caddie_type==='part3'||!profile.caddie_type&&/^3(?:부)?$/.test(profile.part);
  const unavailable='3부반은 평소 하우스 순번에 서지 않아요. 겨울 통합 순번 여부는 배치표와 경기과에 확인해 주세요.';
  if(third&&!/^(12|01|02)$/.test(today.slice(5,7)))return result(unavailable);
  const [forecast,card,requests]=await Promise.all([
    read(async()=>{
      const wx=await read(()=>deps.weather?.getDaily?.());
      return deps.forecastFor(name,{labelToISO:deps.labelToISO,now,wx});
    }),
    read(()=>deps.provisionalCardFor?.(name,now)),
    applications(deps,name,new Set(targets.map(x=>month(x.iso))))
  ]);
  if(!forecast||forecast.ok===false||forecast.me!==name||!Array.isArray(forecast.days))
    return result(third?unavailable:'지금은 캐디님의 근무 예상표를 확인하지 못했어요. 자료가 돌아오면 다시 비교할 수 있어요.');
  if(/^3(?:부)?$/.test(forecast.part))return result('3부는 근무 가능성 예측이 없어 날짜를 추천하기 어려워요.');
  if(third){
    // A winter timetable alone does not establish integration. Require this
    // member in both the current rotation and an actual or provisional line.
    // Even then a later day can only be compared conditionally.
    const inRing=Array.isArray(forecast.ring?.names)&&forecast.ring.names.filter(n=>n===name).length===1;
    const inBoard=['1','2'].some(p=>Array.isArray(forecast.board?.[p]?.rows)&&
      forecast.board[p].rows.some(r=>r.name===name&&!r.unsure&&r.no>0));
    const inCard=card?.date>=today&&card.date<=kst(now,1)&&card.pos>0&&/^(?:단부제|[12]부?)$/.test(card.part);
    if(!inRing||!inBoard&&!inCard)return result(unavailable);
    conditional=true;
  }
  const available=[];
  const skipped={final:0,provisional:0,requested:0,unknown:0};
  for(const {iso,offset} of targets){
    const day=forecast.days.find(d=>d?.iso===iso);
    if(third&&(!/^(12|01|02)$/.test(iso.slice(5,7))||day?.teams?.['3']||!day?.line?.parts?.length)){
      skipped.unknown++;continue;
    }
    // A carried absence list is not a new provisional roster. offAdvice
    // still checks if the signed-in member is excluded by that list.
    if(forecast.boardISO===iso||day?.isBoard){skipped.final++;continue;}
    if(card?.date===iso||day?.line?.gaOrder||day?.ga&&!day.ga.carry){
      skipped.provisional++;continue;
    }
    const myPost=Array.isArray(day?.applies)&&day.applies.some(a=>a?.name===name&&
      ['휴무','프리휴무'].includes(a.kind||a.group));
    if(requests.occupied.has(iso.replaceAll('-',''))||myPost){skipped.requested++;continue;}
    if(!Array.isArray(day?.line?.rows)||day.line.rows.filter(r=>r?.name===name).length!==1){
      skipped.unknown++;continue;
    }
    const advice=offAdvice({forecast,card,iso,now,reason:'private'});
    if(advice.state||!Number.isFinite(advice.prob)){skipped.unknown++;continue;}
    const {prob,count,high,asOf,source}=advice;
    available.push({iso,offset,prob,count,high,asOf,source});
  }
  const block=consecutive&&limit>1;
  const alternative=plan.suggestAlternative&&goal==='use'&&!block&&available.some(d=>d.prob<30)&&!available.some(d=>d.prob>=70);
  const use=goal==='use'&&!alternative;
  // Recheck even when the new probability crossed the recommendation threshold.
  if(plan.recheck&&from===to&&available.length===1){
    const row=available[0];
    return {...result('근무 예상을 다시 확인했어요.'),checked:{prob:row.prob,count:row.count,asOf:row.asOf,
      conditional,pendingCheck:requests.missing.has(month(row.iso))}};
  }
  const pool=available.filter(d=>use?d.prob>=70:d.prob<30);
  // No low-probability day is ever proposed for spending a day off, even
  // as a fallback. Allow a clearly labelled comparison of middling days.
  const middle=available.length>0&&available.every(d=>d.prob>=30&&d.prob<70);
  const chosen=pick(middle?available:pool,use,block,limit);
  const notes=[];
  if(skipped.final)notes.push('본배치 발표 '+skipped.final+'일');
  if(skipped.provisional)notes.push('가배치 발표 '+skipped.provisional+'일');
  if(skipped.requested)notes.push('본인 신청 이력(취소 포함) '+skipped.requested+'일');
  if(skipped.unknown)notes.push('예상 자료 부족 '+skipped.unknown+'일');
  const details=[span+' 중 '+available.length+'일을 비교했어요.',
    notes.length?'제외한 날 · '+notes.join(' · '):''];
  if(!chosen.length){
    const reason=!available.length?'지금은 비교할 만한 날이 없어요.':
      block&&pool.length?'조건에 맞는 날이 '+limit+'일 연속으로 이어지지는 않아요.':
      use?'근무 가능성이 높은 날을 찾지 못했어요. 날짜가 자유로우시면 휴무는 아껴 두셔도 좋아요.':
      '근무 가능성이 낮은 날은 아직 없어요. 꼭 쉬셔야 한다면 미리 경기과에 확인해 주세요.';
    return result([reason,partial].filter(Boolean).join(' '),details.filter(Boolean).join('\n'));
  }
  const incomplete=chosen.some(x=>requests.missing.has(month(x.iso)));
  const names=chosen.map(x=>label(x.iso)).join(', ');
  const intro=middle?(use?'근무 가능성 70% 이상인 날은 없어요.':'근무 가능성 30% 미만인 날은 없어요.'):'';
  let suggestion;
  if(middle)suggestion='그중 '+(use?'높은':'낮은')+' 쪽은 '+names+'이에요. 조금 더 지켜봐도 좋겠어요.';
  else if(alternative)suggestion=names+'엔 일이 잡힐 가능성이 낮아 휴무를 아끼셔도 좋겠어요.';
  else if(incomplete&&use)suggestion=names+'에 일이 잡힐 가능성이 높아요.';
  else if(use)suggestion=names+'에 일이 잡힐 가능성이 높아요. 꼭 쉬셔야 한다면 미리 휴무를 생각해 보세요.';
  else suggestion=names+'엔 근무 가능성이 낮아 휴무를 아끼셔도 좋겠어요. 본배치에서 바뀔 수 있어요.';
  const caution=incomplete?'신청 내역은 확인하지 못했어요.':'';
  if(alternative)details.push('근무 가능성이 70% 이상인 날이 없어 30% 미만인 날을 찾아봤어요.');
  for(const d of chosen){
    details.push(label(d.iso)+' · 근무 예상 '+d.prob+'%'+(d.count>0?' · 카페 휴무 신청 '+d.count+'명':'')+
      (d.asOf?'\n'+d.source+' 기준 '+d.asOf+' (한국 시간)':''));
    if(d.high)details.push('신청 글이 있는 다른 날들의 평균보다 많아요. 꼭 쉬셔야 한다면 일찍 확인해 두세요.');
  }
  details.push('출근을 가정한 예상이에요. 실제 근무는 본배치에서 확인해 주세요.');
  const out=result([intro,suggestion,caution,partial].filter(Boolean).join(' '),details.filter(Boolean).join('\n'),chosen);
  out.reply.presentation=candidateView(chosen,{use,middle,block,conditional});
  return out;
}
