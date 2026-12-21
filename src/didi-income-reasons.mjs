import {validPeriod,periodOf} from './didi-dates.mjs';
import {label,month,pad,reply,ask,won} from './didi-target-data.mjs';
import {monthlyHistory} from './didi-history.mjs';
import {calendarFacts} from './didi-calendar-facts.mjs';

const titles={income:'총수입',expenses:'지출',net:'순수익'};
const monthRef=/(?<!\d)(?:(?:20\d\d년|작년|지난해|금년|올해)?\d{1,2}월|20\d\d-\d\d|이번달|지난달|저번달|이달|전월|금월)/g;
const because=/왜|이유|어째서|원인|까닭|때문|탓인|어쩌다|무슨일|요인|분석해|설명해/;
const change=/적[었어은진지다네나냐구고을]|낮|많|차이|줄[어었고]|감소|저조|높|하락|올랐|늘[었어]|떨어|증가|덜벌|못벌|급락|급등|저래|이래/;
const attendance=/병가|휴무|휴가|스페어|근무일|근무가|일했|쉬었|며칠쉬|몇팀/;
const differentTopic=/비가|기온|비온|눈이|비왔|강수|바람|덥|추워|휴장|배치|순서|대바|특근|대기|당번|신청|승인|반려|진단|사유|질병|증상|아팠|보험|이름|기록해|저장|누구|신청자|신청서|제외해|열어|화면/;
const other=/목표|달성|예상|확률|예측|신고|계획|앞으로|추정|벌려면|명단|추천|순번|근무순서|날씨|예보|카트|클럽|사진|일기|메모|신청|예약|제출|삭제|등록해|저장|전송|공유|이체|수정|바꿔줘|취소|변경|방법|해킹|비밀|로그인|파일|엑셀|출력|pdf|정산서|영수증|하지마|지말|보지마|주지마|잊어|다른회원|타인|일별|주별|주말|평일|어제|오늘|내일|다음달|내년|\d+일|부터|까지|[./]\d/;
const bare=/^(?:그럼|그러면|그렇다면|그런데|이번엔|근데|그리고|아니|그중|그달|그때|같은달|이달)*(?:은|는|도|엔|에는|만|요|어때|어땠어|분석해줘|알려줘|봐줘|다시)*$/;
const calendarKinds={sick:'병가',vacation:'휴가',off:'휴무',spare:'스페어'};
const short=m=>Number(m.slice(5))+'월';
const num=n=>n.toLocaleString('ko-KR',{maximumFractionDigits:1});
const mean=(rows,key)=>rows.reduce((sum,r)=>sum+r[key],0)/rows.length;
const per=(a,b)=>b?a/b:0;
const finance=/수입|수익|소득|정산|벌이|벌었|벌어|번돈|덜벌|못벌|매출|순익|순이익|경비|쓴돈|지출|캐디피/;

// Reuse the chart's scope, not its values or a client-provided member/date.
// Separate month selection from the question of what to explain.
function selection(s,today,previous,last){
  const why=because.test(s)||change.test(s)&&/다른달|다른월|평소|유난히|유독|평균보다/.test(s);
  const focus=previous?.focus;
  if(!why&&!focus&&!previous?.pendingReason||other.test(s)||differentTopic.test(s))return;
  const refs=s.match(monthRef)??[];
  if(refs.length>1)return; // The explicit two-month comparison has its own reader.
  const ref=refs[0],rest=ref?s.replace(ref,''):s;
  if(/\d|지난주|올해|작년|지난해|최근|지난분기/.test(rest))return;
  const hasMoney=finance.test(s),calendar=attendance.test(s);
  const next=(focus||previous?.pendingReason)&&ref&&bare.test(rest);
  const follow=focus&&!ref&&/^(?:그럼|그건|근데|그러면)?(?:왜|이유|원인|근거|자세히)(?:그래|야|는|은|알려줘|말해줘|요)*$/.test(s);
  const calendarOnly=!!(focus&&!hasMoney&&calendar&&!/몇팀|쉴|쉬고싶|쉬려|쓸까|추천|얼마받/.test(s)&&
    /며칠|몇일|얼마나|많았|였어|내역|일수|기록|보여|때문|확인|알려|(?:병가|휴무|휴가|근무일|스페어)(?:는|은|도)?$/.test(s));
  const ellipsis=ref&&bare.test(rest.replace(/왜|이유|원인|그랬어|그랬지|그래|뭐야/g,''));
  const continuation=previous||last?.kind==='money'&&last.date?.length===7;
  if(!next&&!follow&&!calendarOnly&&!(why&&(hasMoney||continuation&&(change.test(s)||calendar||ellipsis))))return;
  if(!hasMoney&&!continuation)return;
  const current=today.slice(0,7);
  let from=previous?.from,until=previous?.until;
  if(previous?.count){
    until=month(today,previous.includeCurrent?0:-1);
    from=month(until,1-previous.count);
  }
  const metric=/순수익|순이익|순익|순수입|실수입/.test(s)?'net':
    /지출|경비|쓴돈/.test(s)?'expenses':hasMoney?'income':previous?.metric??(last?.ctx?.intent==='costs'?'expenses':'income');
  if(!Object.hasOwn(titles,metric))return;
  const tip=/팁(?:은|을|만)?(?:빼|제외|없이)|캐디피만/.test(s)?false:
    /팁(?:은|을|도)?(?:포함|넣)/.test(s)?true:previous?.tip??true;
  let target;
  const rank=previous&&!ref&&/가장|제일|최고|최저/.test(s)?
    (/적|낮|최저|못벌|덜벌/.test(s)?'min':/많|높|최고|잘벌/.test(s)?'max':null):null;
  if(ref){
    let m=/^20\d\d-\d\d$/.test(ref)?ref:periodOf(ref,today);
    if(!validPeriod(m)||m.length!==7)return {error:ask('어느 달인지 확인해 주세요. 1월부터 12월까지 볼 수 있어요.')};
    if(/^\d+월$/.test(ref)){
      const suffix='-'+pad(parseInt(ref,10));
      const options=[];
      if(from&&until)for(let y=+from.slice(0,4);y<=+until.slice(0,4);y++){
        const value=y+suffix;
        if(value>=from&&value<=until)options.push(value);
      }
      if(options.length>1)return {error:reply('그래프에 '+short(m)+'이 여러 번 있어요. 몇 년 기록을 살펴볼까요?',{
        uncertain:true,followups:options.slice(-4).map(v=>({label:label(v),question:label(v)+' '+titles[metric]+' 차이가 난 이유를 알려줘'}))})};
      m=options[0]??(m>current?month(m,-12):m);
    }
    target=m;
  }else if(!rank)target=focus??(!previous&&last?.kind==='money'&&last.date?.length===7?last.date:null);
  if(!target&&!rank){
    if(previous&&why&&change.test(s)&&from&&until)return {error:ask('그래프에서 어느 달이 궁금하세요? 월만 알려 주시면 정산과 달력을 함께 볼게요.')};
    return;
  }
  if(target&&target>current)return {error:ask('아직 오지 않은 달이라 확정된 정산 내역이 없어요.')};
  if(target&&(!from||target<from||target>until)){
    const year=target.slice(0,4);
    from=year+'-01';
    until=year===current.slice(0,4)?current:year+'-12';
  }
  if(!validPeriod(from)||!validPeriod(until)||from>until||until>current)return;
  return {metric,tip,from,until,target,rank,calendar,calendarOnly};
}

// Count only the user's settled parts. Never estimate teams using today's
// fee; a two-part day, an old rate and a reduced round have distinct effects.
function factors(snapshot,rows,limit,metric,tip){
  const map=new Map(rows.filter(r=>r.amount!==null).map(r=>[r.month,{
    ...r,days:0,teams:0,wages:0,tips:0,costs:0,front:0,categories:new Map()
  }]));
  const pick=d=>Number(d.slice(8))<=limit?map.get(d.slice(0,7)):null;
  const seen=new Set();
  if(metric!=='expenses')for(const r of snapshot.rows){
    const row=pick(r.date);
    if(!row)continue;
    if(seen.has(r.date))return;
    seen.add(r.date);
    row.wages+=r.revenue;
    if(tip)row.tips+=r.tip??0;
    if(!r.revenue&&!r.tip&&!r.parts?.length)continue;
    row.days++;
    const parts=r.parts;
    if(!Array.isArray(parts)||!parts.length||parts.length>3||new Set(parts.map(String)).size!==parts.length||
        !parts.every(p=>['1','2','3',1,2,3].includes(p)))row.teams=null;
    else if(row.teams!==null){
      row.teams+=parts.length;
      row.front+=parts.filter(p=>r.hole?.[p]==='front').length;
    }
  }
  if(metric!=='income')for(const e of snapshot.expenses){
    const row=pick(e.date);
    if(!row)continue;
    row.costs+=e.amount;
    const k=['주유','주차','식대','톨비'].includes(e.category)?e.category:'기타';
    row.categories.set(k,(row.categories.get(k)||0)+e.amount);
  }
  return map;
}
// Rank only changes in the same direction as the amount being explained.
// The paid-day, team and fee components telescope to the wage difference.
// These are accounting comparisons, never causes inferred from absences.
function mainDifference(a,peers,metric){
  const direction=Math.sign(a.amount-mean(peers,'amount'));
  const parts=[];
  const add=(delta,text)=>{if(delta*direction>0.5)parts.push({delta,text})};
  const up=(x,y)=>x>y?'많았어요.':'적었어요.';
  const avg=k=>mean(peers,k);
  if(metric==='expenses'){
    const categories=new Set([a,...peers].flatMap(r=>[...r.categories.keys()]));
    for(const c of categories){
      const value=a.categories.get(c)??0;
      const ref=peers.reduce((sum,m)=>sum+(m.categories.get(c)??0),0)/peers.length;
      add(value-ref,c+' 지출이 평균보다 '+won(Math.round(Math.abs(value-ref)))+' '+up(value,ref));
    }
  }else{
    const d=avg('days'),w=avg('wages');
    const byDay=per(w,d),teamsKnown=[a,...peers].every(r=>r.teams!==null);
    const t=teamsKnown?avg('teams'):0;
    if(metric==='net'){
      const cost=avg('costs');
      add(cost-a.costs,'지출이 평균보다 '+won(Math.round(Math.abs(a.costs-cost)))+' '+up(a.costs,cost));
    }
    add(a.tips-avg('tips'),'팁이 평균보다 '+won(Math.round(Math.abs(a.tips-avg('tips'))))+' '+up(a.tips,avg('tips')));
    if(d){
      if(a.days!==+d.toFixed(1))
        add((a.days-d)*byDay,'캐디피를 받은 날이 '+a.days+'일로, 다른 달 평균 '+num(d)+'일보다 '+up(a.days,d));
      if(t&&a.teams){
        const rate=w/t;
        if(num(a.teams/a.days)!==num(t/d))
          add((a.teams-a.days*t/d)*rate,'하루 평균 '+num(a.teams/a.days)+'팀을 맡아 다른 달 평균 '+num(t/d)+'팀보다 '+up(a.teams/a.days,t/d));
        if(Math.round(a.wages/a.teams)!==Math.round(rate))
          add(a.wages-a.teams*rate,'팀당 캐디피가 '+won(Math.round(a.wages/a.teams))+'으로 다른 달 평균 '+won(Math.round(rate))+'보다 '+(a.wages/a.teams<rate?'낮았어요.':'높았어요.'));
      }else if(a.days){
        add(a.wages-a.days*byDay,'하루 평균 캐디피가 '+won(Math.round(a.wages/a.days))+'으로 다른 달 평균 '+won(Math.round(byDay))+'보다 '+up(a.wages/a.days,byDay));
      }
    }
  }
  return parts.sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta))[0]?.text;
}

function calendarCount(c,k,title){
  const extra=k==='off'?[c.dutyOff&&'당번·벌당 '+c.dutyOff+'일',c.closedOff&&'휴장 '+c.closedOff+'일'].filter(Boolean):[];
  return title+' '+c[k]+'일'+(extra.length?'('+extra.join(', ')+' 포함)':'');
}
function attendanceNote(c,peers,wantsCalendar){
  if(!c)return '그달 근무와 휴무 기록은 달력에서 확인하지 못했어요.';
  const kinds=Object.keys(calendarKinds).filter(k=>c[k]);
  const list=kinds.map(k=>calendarCount(c,k,calendarKinds[k]));
  if(wantsCalendar&&!list.length)return '달력에 마친 근무는 '+c.worked+'일이고, 따로 표시된 병가나 휴무는 없어요.';
  if(!list.length)return '';
  const salient=kinds.find(k=>peers.length>=2&&c[k]-mean(peers,k)>=1);
  if(salient)return '달력에는 '+calendarCount(c,salient,calendarKinds[salient])+'이 기록돼 있어요. 다른 달은 평균 '+num(mean(peers,salient))+'일이에요.';
  return '달력에는 '+list.slice(0,2).join(', ')+'이 기록돼 있어요.';
}

// Project only the aggregates already used by describe(). In particular, a
// calendar record can corroborate a difference in days, never establish that
// the member would otherwise have worked a particular number of teams.
function monthPicture({a,peers,plan,subject,title,summary,c,others,throughDay}){
  if(peers.length<2)return;
  const {metric,tip,target}=plan;
  const average=Math.round(mean(peers,'amount'));
  const rows=[[titles[metric],won(a.amount),won(average)]];
  const branches=[{label:'정산 비교',items:[short(target)+' '+won(a.amount),'평균 '+won(average)]}];
  const compare=(name,value,ref,format,items)=>{
    rows.push([name,format(value),format(ref)]);
    items.push(name+' '+format(value)+' · 평균 '+format(ref));
  };
  const money=value=>won(Math.round(value));
  if(metric==='expenses'){
    // factors() has already collapsed all custom labels into 기타.
    const kinds=new Set([a,...peers].flatMap(r=>[...r.categories.keys()]));
    const items=[];
    for(const k of kinds){
      const actual=a.categories.get(k)??0;
      const ref=peers.reduce((n,p)=>n+(p.categories.get(k)??0),0)/peers.length;
      compare(k,actual,ref,money,items);
    }
    if(!items.length)return;
    branches.push({label:'지출 항목',items:items.slice(0,3)});
    if(items.length>3)branches.push({label:'그 밖의 지출',items:items.slice(3)});
  }else{
    const workload=[],settlement=[];
    compare('근무일',a.days,mean(peers,'days'),v=>num(v)+'일',workload);
    if([a,...peers].every(r=>r.teams!==null))
      compare('팀 수',a.teams,mean(peers,'teams'),v=>num(v)+'팀',workload);
    compare('캐디피',a.wages,mean(peers,'wages'),money,settlement);
    if(tip)compare('팁',a.tips,mean(peers,'tips'),money,settlement);
    if(metric==='net')compare('지출',a.costs,mean(peers,'costs'),money,settlement);
    branches.push({label:'정산된 근무',items:workload},{label:'금액 구성',items:settlement});
    if(c){
      const entries=Object.entries(calendarKinds).filter(([key])=>c[key]);
      const calendar=['마친 근무 '+c.worked+'일'];
      for(const [key,name] of entries.slice(0,2)){
        // Missing calendars are unknown, never zero days off.
        const ref=others.every(Boolean)?num(mean(others,key))+'일':null;
        calendar.push(calendarCount(c,key,name)+(ref?' · 평균 '+ref:''));
        rows.push(['달력 '+name,c[key]+'일',ref??'기록 부족']);
      }
      branches.push({label:'달력 참고',items:calendar});
    }
  }
  const scope=throughDay<31?'각 달 1~'+throughDay+'일':'완료된 달 기준';
  return {
    title:subject+' '+title,subtitle:'다른 '+peers.length+'개월 평균과 비교 · '+scope,summary,
    columns:['항목',short(target),'다른 달 평균'],rows,
    map:{root:short(target)+' '+titles[metric],branches},defaultView:'map'
  };
}

function calendarAnswer(s,calendar,target,throughDay){
  const c=calendar.get(target);
  if(!c)return ask(label(target)+' 달력에 확인할 수 있는 근태 기록이 없어요.');
  const keys={...calendarKinds,worked:'마친 근무'};
  const wanted=Object.entries(keys).filter(([k,v])=>s.includes(v)||k==='worked'&&/근무|일했/.test(s));
  const lines=(wanted.length?wanted:Object.entries(keys)).map(([k,v])=>c[k]?calendarCount(c,k,v):v+' 기록 없음');
  return reply(label(target)+(throughDay<31?' '+throughDay+'일까지':'')+' 달력 기준이에요.\n'+lines.join(' · ')+
    (/때문/.test(s)?'\n그중 실제로 몇 팀을 더 맡을 수 있었을지는 기록만으로 알기 어려워요.':''));
}
function describe({a,peers,calendar,plan,throughDay,current}){
  const {target,metric,tip}=plan;
  const title=titles[metric]+(tip||metric==='expenses'?'':'(팁 제외)');
  const subject=label(target)+(target===current?' '+throughDay+'일까지':'');
  const c=calendar.get(target),others=peers.map(r=>calendar.get(r.month));
  const note=metric==='expenses'?'':attendanceNote(c,others.every(Boolean)?others:[],plan.calendar);
  if(!a)return ask([subject+'에는 확정된 정산 기록이 없어 '+title+' 차이를 계산하기 어려워요.',note].filter(Boolean).join('\n'));
  const facts=[];
  if(metric!=='expenses'){
    facts.push('캐디피가 잡힌 근무 '+a.days+'일'+(a.teams!==null?' · '+a.teams+'팀':'')+(a.front?' · 전반 정산 '+a.front+'팀':''));
    facts.push('캐디피 '+won(a.wages)+(tip?' · 팁 '+won(a.tips):''));
    if(c)facts.push('달력에 마친 근무 '+c.worked+'일 · '+Object.entries(calendarKinds).map(([k,name])=>calendarCount(c,k,name)).join(' · '));
  }
  if(metric!=='income')facts.push('등록한 지출 '+won(a.costs));
  const enough=peers.length>=2;
  const intro=title+'은 '+won(a.amount);
  let first=intro+'이에요.',cause='';
  const details=[];
  if(enough){
    const average=Math.round(mean(peers,'amount')),delta=a.amount-average;
    first=delta?intro+'으로, 다른 '+peers.length+'개월 평균보다 '+won(Math.abs(delta))+' '+(delta<0?'적었어요.':'많았어요.'):
      intro+'으로 다른 달 평균과 같아요.';
    cause=mainDifference(a,peers,metric);
    details.push('비교한 달의 평균 '+title+'은 '+won(average)+'이에요.');
    const sameYear=peers.every(p=>p.month.slice(0,4)===target.slice(0,4));
    details.push('비교 기간 · '+(peers.length<=12?peers.map(p=>sameYear?short(p.month):label(p.month)).join(', '):
      label(plan.from)+' ~ '+label(plan.until)+' 중 다른 '+peers.length+'개월'));
    details.push(target===current?'각 달의 1일부터 '+throughDay+'일까지 비교했어요.':'이번 달과 정산 기록이 없는 달은 평균에서 뺐어요.');
    if(metric!=='expenses'){
      const teams=[a,...peers].every(r=>r.teams!==null);
      facts.push('다른 달 평균 · 근무 '+num(mean(peers,'days'))+'일'+(teams?' · '+num(mean(peers,'teams'))+'팀':'')+' · 캐디피 '+won(Math.round(mean(peers,'wages')))+(tip?' · 팁 '+won(Math.round(mean(peers,'tips'))):''));
    }
  }else cause='비교할 다른 달의 정산 기록이 두 달 미만이라 차이를 설명하기 어려워요.';
  if(c&&metric!=='expenses'){
    const length=Math.min(throughDay,new Date(Date.UTC(+target.slice(0,4),+target.slice(5),0)).getUTCDate());
    if(c.recorded<length)facts.push('근태를 확인할 수 없는 날은 휴무로 세지 않았어요.');
    if(c.worked<a.days)facts.push('달력과 정산의 근무일 수가 달라요. 누락된 기록이 있을 수 있어요.');
    if(c.recorded<length/2)facts.push('달력에 빈 날이 많아 실제 근무와 다를 수 있어요.');
  }
  const lead=subject+(target===current?'는 ':'엔 ');
  const lines=enough&&cause?[lead+cause,note,first]:[subject+' '+first,cause,note];
  const presentation=monthPicture({a,peers,plan,subject,title,c,others,throughDay,
    summary:[lines[0],cause&&first,(!c||plan.calendar)&&note].filter(Boolean).join('\n')});
  return reply(lines.filter(Boolean).join('\n'),{
    detailsLabel:'판단 근거 보기',details:[...details,...facts].join('\n'),
    ...(presentation?{presentation}:{})
  });
}

export async function explainMonth({s,today,now,uid,deps,previous,last,remember,planOverride}){
  if(!Number.isSafeInteger(uid)||uid<1||!validPeriod(today)||today.length!==10)return;
  const plan=planOverride??selection(s,today,previous,last);
  if(!plan)return;
  if(plan.error){
    if(previous)remember({...previous,pendingReason:true});
    return plan.error;
  }
  const {from,until,metric,tip,rank}=plan;
  const current=today.slice(0,7);
  const throughDay=plan.target===current?Number(today.slice(8)):31;
  if(plan.calendarOnly){
    const calendar=await calendarFacts({deps,uid,from:plan.target,until:plan.target,today,now,throughDay});
    remember({from,until,metric,tip,focus:plan.target});
    return calendarAnswer(s,calendar,plan.target,throughDay);
  }
  let snapshot;
  try{snapshot=await deps.ledger.summary({},uid)}catch{/* Fail closed on a read error. */}
  const history=monthlyHistory(snapshot,{today,from,until,metric,tip,throughDay});
  if(history.error)return ask('정산 내역을 확인하지 못해 지금은 비교하기 어려워요.');
  const map=factors(snapshot,history.rows,throughDay,metric,tip);
  if(!map)return ask('같은 날의 정산 기록이 겹쳐서 정확히 비교하기 어려워요.');
  const closed=[...map.values()].filter(r=>r.month!==current);
  if(rank){
    if(!closed.length)return ask('아직 비교할 수 있는 완료된 달의 기록이 없어요.');
    const value=Math[rank](...closed.map(r=>r.amount));
    const choices=closed.filter(r=>r.amount===value);
    if(choices.length!==1)return ask('금액이 같은 달이 여러 개예요. 어느 달을 살펴볼까요?');
    plan.target=choices[0].month;
  }
  const calendar=metric==='expenses'?new Map():await calendarFacts({deps,uid,from,until,today,now,throughDay});
  remember({from,until,metric,tip,focus:plan.target});
  const peers=closed.filter(r=>r.month!==plan.target);
  return describe({a:map.get(plan.target),peers,calendar,plan,throughDay,current});
}
