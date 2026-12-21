import {kst} from './didi-ai.mjs';
import {dateFollowup,periodOf,validPeriod} from './didi-dates.mjs';
import {compact,label,lastOf,shift,settled,won} from './didi-target-data.mjs';

// A team count can also mean bookings, a standby gap, or a future goal.
const other=/예약|부킹|출발|순번|배치|티오프|대기|스페어|대바|당추|추가|당번|벌당|날씨|휴무|휴가|병가|사진|카트|클럽|점검|메모|신청|명단|연락|누구|다른사람|다른회원|동료|비교|차이|왜|이유|분석|평균|목표|계획|가정|예상|가능성|확률|앞으로|몇팀더|더뛰|더일|뛰어야|필요|했다면|했으면|뛰었다면|뛰었으면|팀당|일당|팀씩|지출|팁|경비|캐디피|순익|순수|pdf|정산서|신고|공지|사용법|무슨뜻|수정|변경|등록|삭제|저장|취소|입력|전송|기록해|설정|추천|월별|요일별|주말|평일|[123]부만/i;
const amount=/수익|수입|얼마벌|벌었|번돈/;
const workload=/근무(?:한)?횟수|출근(?:한)?횟수|일한횟수|근무일수|출근일수|(?:며칠|몇일|몇번|몇회)(?:이나|나|을|를)?(?:근무|일했|출근|뛰었|나갔)|(?:근무|출근|일한날)(?:를|은|는|이|가)?(?:총)?(?:몇번|몇회|며칠)|(?:라운드|라운딩)(?:한)?(?:수|횟수|몇번|몇회)|몇(?:라운드|라운딩)|(?:뛴|맡은|나간|일한|담당한)팀|(?:몇팀|몇부|몇탕)(?:을|이나|나|씩)?(?:뛰|뛴|돌|나갔|나간|맡|일했|했|근무|담당)|(?:뛰었|맡았|나갔).*몇팀/;
const interval=/이번달|이달|지난달|저번달|금월|전월|이번주|지난주|저번주|최근|올해|작년|지난해|금년|누적|지금까지|현재까지|그달|\d+년|\d+월(?!\d+일)/;
const shortCount=/몇팀|팀수|몇탕|몇라운드|라운드(?:는|도|만)$/;
const local=(answer,extra={})=>({source:'local',answer,...extra});
const dayLabel=d=>d.length===4?d+'년':label(d);
function scope(s,today,last,prior){
  const range=s.match(/(.+?)부터(.+?)까지/)||s.match(/(.+?)[~～](.+)/);
  if(range){
    const a=periodOf(range[1],today,last?.date);
    const b=periodOf(range[2],today,a);
    if(!validPeriod(a)||!validPeriod(b))return;
    const since=a.length===4?a+'-01-01':a.length===7?a+'-01':a;
    const period=b.length===4?b+'-12-31':b.length===7?lastOf(b):b;
    return since<=period?{since,period}:undefined;
  }
  const week=s.match(/이번주|지난주|저번주/)?.[0];
  const recent=s.match(/최근(\d{1,3})일/);
  if(week||recent){
    const n=recent?+recent[1]:7;
    if(!n||n>366)return;
    const since=recent?shift(today,1-n):shift(today,-((new Date(today).getUTCDay()+6)%7)-(week==='이번주'?0:7));
    return {since,period:recent||week==='이번주'?today:shift(since,6)};
  }
  if(prior&&last&&/그때|그기간|같은기간/.test(s)&&!interval.test(s))
    return {period:last.date,since:last.ctx.since};
  let period=periodOf(s.replace(/(?:지금|현재|오늘)까지/g,''),today,last?.date);
  if(period===undefined){
    if(/지금까지|현재까지|누적|전체기간/.test(s))return {since:'2000-01-01',period:today};
    if(prior&&last)return {period:last.date,since:last.ctx.since};
    if(/그때|그기간|같은기간/.test(s)&&!last)return;
    period=last?.date??today.slice(0,7);
  }
  if(!validPeriod(period))return;
  if(/^\d{1,2}월/.test(s)&&period.length===7&&period>today)return {period:String(+today.slice(0,4)-1)+period.slice(4)};
  return {period};
}

function count(deps,uid,now,from,to){
  const days=deps.journal.listJournal({},uid);
  if(!Array.isArray(days))throw Error('Missing journal');
  const seen=new Set(),finished=[];
  let pending=0,recorded=0;
  for(const day of days){
    const date=day?.date;
    if(!validPeriod(date)||date.length!==10)throw Error('Invalid date');
    if(date<from||date>to)continue;
    if(seen.has(date))throw Error('Duplicate date');
    seen.add(date);
    if(deps.wd.isWorkDay(day)){
      recorded++;
      if(deps.wd.isWorkDone(day,now))finished.push(day);
      else pending++;
    }else if(day.excluded||day.duty?.kind||['off','spare'].includes(day.kind))recorded++;
  }
  const groups=[0,0,0,0];
  let teams=0,short=0;
  if(finished.length){
    const read=deps.ledger?.roundReader?.(uid);
    for(const d of finished){
      const entry=read?.(d);
      const parts=entry?.parts??deps.ledger?.effPartsFor?.(d.date,uid)??
        Object.keys(d.rounds||{}).filter(p=>d.rounds[p]?.kind==='work');
      const holes=entry?entry.holes:deps.ledger?.holeSettleFor?.(d.date,uid);
      if(!Array.isArray(parts)||!parts.every(p=>['1','2','3'].includes(String(p)))||
          new Set(parts.map(String)).size!==parts.length){groups[0]++;continue;}
      groups[parts.length]++;
      teams+=parts.length;
      short+=parts.filter(p=>['front','back'].includes(holes?.[p])).length;
    }
  }
  return {days:finished.length,teams,groups,short,pending,recorded};
}

export function workloadTurn({question,state,deps,uid,now,unknown}){
  const s=compact(question.replace(/([일월년\d])\s*~\s*(?=\d)/g,'$1～'))
    .replace(/(?:라운드|라운딩)(?:를|을)?몇번/g,'몇라운드')
    .replace(/(?<![\d내])일(?:을|은)?(?=몇(?:번|회)(?:이나|나)?했)/g,'근무');
  if(other.test(s)||!Number.isSafeInteger(uid)||uid<1)return;
  const last=state.history[0],prior=last?.ctx?.guidance==='workload'&&state.active?.guidance==='workload';
  const follow=prior&&(dateFollowup(s)||/^(?:그럼|그러면)?(?:다시|표로|구체적으로|자세히|근거|(?:이번주|지난주|저번주|최근\d+일)(?:은|는|도)?)(?:보여줘|알려줘)?$/.test(s));
  if(!workload.test(s)&&!follow&&!(shortCount.test(s)&&(prior||interval.test(s)||/내가|내팀|저는|제가|나도/.test(s))))return;
  // "근무 몇 번이야?" on a particular day asks for the board number.
  if(/(?:근무|출근)(?:는|은|가|이)?몇번(?!했|뛰|나갔)/.test(s)&&!interval.test(s)&&!prior)return;
  if(/지(?:는)?(?:마|말)|하지않|필요없|보지않|안보여|됐어/.test(s))
    return local('네, 근무 기록은 열지 않을게요.');
  // Keep the existing day-specific shift and hole explanation.
  if(/몇탕|몇부/.test(s)&&!interval.test(s)&&!prior)return;
  if(/내일|모레|다음주|나갈까|뛸까|뛰게|뛸수/.test(s))return;
  const today=kst(now);
  const ref=last&&state.active?.intent!=='help'&&last.date===(state.active?.period||state.active?.iso)&&
    ['notes','money'].includes(last.kind)?last:undefined;
  const plan=(!unknown||/이번주/.test(s))&&scope(s,today,ref,prior);
  if(!plan)return local('어느 기간의 근무를 셀까요? “지난달”이나 “올해”처럼 알려 주세요.',{uncertain:true});
  const {period,since}=plan;
  const from=since??(period.length===4?period+'-01-01':period.length===7?period+'-01':period);
  const end=since?period:period.length===4?period+'-12-31':period.length===7?lastOf(period):period;
  if(from>today)return local('아직 오지 않은 기간이라 마친 근무를 셀 수 없어요.');
  const to=end>today?today:end;
  const title=since?(since==='2000-01-01'?'전체 기록 · '+label(today)+'까지':label(from)+' ~ '+label(to)):
    end>today?label(from)+' ~ '+label(to):dayLabel(period);
  const context={intent:'bundle',ids:['journal'],period,guidance:'workload',...(since?{since}:{})};
  let c;
  try{c=count(deps,uid,now,from,to);}catch{
    return local(title+' 근무 기록을 정확히 확인하기 어려워요. 근무일지를 확인해 주세요.',{context,uncertain:true});
  }
  if(!c.recorded)return local(title+' 근무일지에 확인할 기록이 없어요.',{context,uncertain:true});
  const missing=c.groups[0];
  const lines=[title+' 근무일지 기준이에요.'];
  if(!c.days)lines.push('마친 근무로 기록된 날은 없어요.');
  else if(missing)lines.push('마친 근무는 '+c.days+'일이에요. '+missing+'일은 부 기록이 없어 '+(c.teams?'확인된 라운드만 '+c.teams+'회예요.':'총 라운드 수는 확인하기 어려워요.'));
  else lines.push('근무는 '+c.days+'일, 라운드는 총 '+c.teams+'회('+c.teams+'팀)예요.');
  if(c.short)lines.push('홀 정산한 '+c.short+'팀도 포함했어요.');
  if(c.pending)lines.push('아직 마치지 않은 '+c.pending+'일은 뺐어요.');
  if(amount.test(s)||follow&&last.ctx.ids?.includes('pay')){
    let money;
    try{money=settled(deps.ledger.summary({},uid),from,to,{tip:true});}catch{}
    lines.push(money&&!money.empty?'팁 포함 수입은 '+won(money.earned)+'이에요.':'이 기간의 확정 수입을 확인하지 못했어요.');
    context.ids.push('pay');
  }
  const rows=[1,2,3].filter(n=>c.groups[n]).map(n=>[['','한 부','두 부','세 부'][n],c.groups[n]+'일',n*c.groups[n]+'팀']);
  if(missing)rows.push(['부 미확인',missing+'일','미확인']);
  const presentation=rows.length>1||rows.length&&/표로|자세히/.test(s)?
    {title:'하루에 맡은 팀 수별 근무',columns:['하루 근무','일수','팀 수'],rows,defaultView:'table'}:undefined;
  return local(lines.join('\n'),{context,presentation,uncertain:!!missing});
}
