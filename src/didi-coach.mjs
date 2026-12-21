import { kst } from './didi-ai.mjs';
import { validPeriod, dateFollowup, periodOf } from './didi-dates.mjs';
import { forecastWindow, forecastGoals } from './didi-turn.mjs';
import { menuIds } from './didi-catalog.mjs';
import { offAdvice } from './didi-off.mjs';

const compact=q=>q.normalize('NFKC').toLowerCase().replace(/[\s!?ㅋㅎ]/g,'').replace(/^디디야?/,'');
const stayOut=/동료|다른(?:회원|캐디|사람|분)|타인|명단|남의|친구(?:의|가|는)|언니|오빠|누가|누구|비밀번호|님|연락처|전송|공유해|메일|대신|취소해|변경해|삭제|지워|올려줘|신청해줘|신청부탁|넣어줘|등록해|로그인/;
const nav=/화면|메뉴|신청방법|어디서|어디로|열어|이동해|보여줘.*버튼/;
const advice=/좋을|괜찮|될까|될지|해야|할까|말까|쓸까|쓸지|낫나|나을|나아|어때|어떨|유리|불리|추천|아끼|아까|아낄|고민|어떻게|필요|적당|해도|살펴|판단|해말아|빼둘|서둘|서두|빨리|미리|급해|빡빡|빡세|늦었|가능할|쉴까|쉬고싶|쉬어야|쉬려면|빼야|비워|신청하면|하면돼/;
const leave=/휴무|휴가|연차|하루쉬|쉬는게|쉬려고|쉬려면|쉬고싶|쉬어야|쉴까|쉴수|하루빼|하루비워|날을?비워|일을?뺄|출근(?:을)?못|못나가|오프(?:를|쓸|신청|낼)/;
const details=/왜|근거|이유가|신청자|몇명|몇분|얼마나|몰렸|경쟁|많아|많이|마감|언제까지|급해|서둘|빨리|자세히|내역은|승인됐|반려|지금신청|다른날에?비해|다른날과비교/;
const reasonOf=s=>{
  if(/중요하지않|필수는아|꼭.{0,8}(?:아니|없|않)|근무해도|일해도|일해두|나가도(?:괜찮|돼)|조정가능|아끼|아낄|상관없|옮길수|일정없|급하지|급한건아|아무때|아까워|취소해도|여유있/.test(s))return 'flex';
  if(/꼭|무조건|절대|중요|못나가|출근못|병원|진료|예약했|결혼식|가족행사|비행기|바꿀수없|고정일정|빼야|비워야|비워둬야|쉬어야만|반드시/.test(s))return 'must';
  if(/날씨|예보|비가|눈이|우천|한파|강풍|[비눈](?:온|올|오|내)|추울|춥/.test(s))return 'weather';
  if(/피곤|지쳐|지쳤|연속근무|쉬고싶|힘들|체력|푹쉬|회복|많이일|일많이|많이뛰|일이많/.test(s))return 'rest';
  return 'unknown';
};
const isPrior=c=>c?.objective==='timeoff'&&c.intent==='bundle'&&Array.isArray(c.ids)&&c.ids.includes('work');
const objectiveIds=['timeoff','prepare','review'];
export function recognizedGoal(question,context,model) {
  const s=compact(question);
  if(stayOut.test(s)||nav.test(s)||/내역을?보여|일지|카트|클럽|사진|급여명세/.test(s))return;
  const reason=reasonOf(s);
  const carry=isPrior(context);
  const decision=advice.test(s)||details.test(s)||reason!=='unknown';
  if(/(?:쉬어|쉴까|휴무|쉬고|쉬면|휴가)/.test(s)&&reason==='rest')return 'timeoff';
  if(/휴무/.test(s)&&/낫지|낼까|쓸까|내야|내도|써도|적어|없을|쉬어도/.test(s))return 'timeoff';
  if(leave.test(s)&&decision&&!/지난|휴무일수|휴가일수|며칠쉬었/.test(s))return 'timeoff';
  if(carry&&(dateFollowup(s)||/^(?:그럼|그러면)?(?:그날|그때|그중|다음날)?(?:왜|근거|마감|신청자|신청은|몇명|신청이|승인|대바|이유|많아|서둘|언제까지|자세히|얼마나|빨리|다른날에?비해|다른날과비교|경쟁|그렇게말한)/.test(s)
    ||reason!=='unknown'&&reason!=='weather'&&!/수익|수입|지출|목표|장비|분석/.test(s)))return 'timeoff';
  if(/(?:출근|라운드|근무|일하러|나가기)(?:을|를|전에|갈때|하러|할때|하는데)?(?:뭐부터|준비|뭘준비|어떻게준비|뭐챙|뭘챙)|(?:내일|모레|오늘)준비도와/.test(s))return 'prepare';
  if(/목표|목돈/.test(s)&&/따라|페이스|진도|잘벌|잘하고|괜찮|가능|점검|채울|모자|부족|달성할/.test(s))return 'review';
  if(objectiveIds.includes(model)&&!/(취소|승인해|예약해|등록해|신청해$|신청할게|신청하자|신청할래)/.test(s)){
    if(model==='review'&&!/돈|목표|수익|수입|정산|번거|벌|모으|모을|살림|지출|경비/.test(s))return;
    if(model==='timeoff'&&/휴무야|휴무인지|쉬는날이야|휴무로되어|휴무로됐|휴무맞|어제|했었/.test(s))return;
    return model;
  }
}
export function pendingOff(reason='unknown') {
  return {intent:'bundle',ids:['work'],objective:'timeoff',reason};
}
export function forecastDate(s,today,prior) {
  const period=periodOf(s,today,prior);
  if(period?.length===10&&period<today&&!/(?:년|작년|지난|저번|올해|전월|이번달|어제|전날|그날|그때|했|였|\d{2,4}[./-]\d{1,2}[./-])/.test(s)&&
      /(?:\d{1,2}월\d{1,2}일|\d{1,2}[./-]\d{1,2})/.test(s)){
    const next=String(+today.slice(0,4)+1)+period.slice(4);
    if(validPeriod(next)&&(next<=kst(Date.parse(today),11)||
      today.slice(5,7)==='12'&&next.slice(5,7)<='02'&&/휴무|신청|예약|근무할|쉬|쉴|일할|날씨|예상/.test(s)))return next;
  }
  return period;
}
function myStatus(list,iso) {
  if(!list?.ok||!Array.isArray(list.list))return;
  const rows=list.list.filter(x=>x?.date===iso.replaceAll('-','')&&x.kind==='휴무');
  if(!rows.length)return 'none';
  return ['ok','wait','no'].find(k=>rows.some(x=>x.state===k));
}
const displayDate=iso=>iso.slice(0,4)+'년 '+Number(iso.slice(5,7))+'월 '+Number(iso.slice(8))+'일';
function recentWork(deps,uid,now,week) {
  const today=kst(now),days=week?(new Date(today).getUTCDay()+6)%7:6;
  const dates=Array.from({length:days+1},(_,i)=>kst(now,-i));
  try{
    const records=[...new Set(dates.map(d=>d.slice(0,7)))].flatMap(ym=>{
      const [year,month]=ym.split('-').map(Number);
      return deps.wd.workDays({year,month},uid,now).done;
    });
    const n=new Set(records.map(d=>d.date).filter(d=>dates.includes(d))).size;
    return (week?'이번 주 월요일부터 오늘까지':'오늘까지 최근 일주일 동안')+' 일지에서 마친 근무는 '+n+'일이에요.';
  }catch{return '최근 근무 일수는 지금 확인할 수 없어요.';}
}
export async function timeoffTurn({question,context,now,deps,uid,menus,answer}) {
  const today=kst(now),s=compact(question);
  const prior=validPeriod(context?.iso)?context.iso:undefined;
  const carry=isPrior(context);
  const reason=reasonOf(s)!=='unknown'?reasonOf(s):carry&&['must','flex','rest','weather'].includes(context.reason)?context.reason:'unknown';
  const pending=pendingOff(reason);
  const available=menuIds(menus);
  const askMenu=available.includes('ask')?[{id:'open_ask',label:'신청 화면',menu:'ask'}]:[];
  const workload=reason==='rest'?recentWork(deps,uid,now,/이번주/.test(s)):'';
  if(/마감|언제까지|몇시까지|몇명까지|인원제한|허용인원/.test(s)&&!carry&&!/\d+일|내일|오늘|모레|\d+[-/.]\d+/.test(s)){
    return {answer:'12월과 1~2월은 휴무 비율이 달라요. 정확한 신청 마감과 허용 인원은 경기과에 확인해 주세요. 어느 날의 신청 현황을 볼까요?',
      uncertain:true,context:pending,choices:askMenu};
  }
  if(/주말/.test(s)&&!/\d+월\d+일/.test(s)){
    const dow=(new Date(today).getUTCDay()+6)%7;
    const shift=5-dow+(/다음주/.test(s)||dow>=5?7:0);
    const dates=[kst(now,shift),kst(now,shift+1)];
    const preview=await Promise.all(dates.map(async iso=>{
      try{return displayDate(iso)+' 예상\n'+await answer(deps,uid,now,{iso,intent:'work'});}
      catch{return displayDate(iso)+' 예상은 지금 확인할 수 없어요.';}
    }));
    return {answer:[workload,'꼭 쉬어야 하는 날이 있나요? 근무 예상은 달라질 수 있어요. 휴무가 필요하면 신청 화면에서 직접 확인해 주세요.',...preview].filter(Boolean).join('\n'),
      uncertain:true,context:pending,choices:askMenu,followups:dates.map(iso=>({label:displayDate(iso),question:iso+' 휴무 쓸까?'}))};
  }
  let iso=forecastDate(s.replace(/언제까지|몇시까지|몇명까지/g,''),today,prior);
  if(iso===undefined&&prior&&(carry||/그날|그때|그러면|그럼|휴무|신청|쉴까/.test(s)))iso=prior;
  if(iso?.length!==10) return {answer:[workload,
    reason==='unknown'?'어떤 이유로 쉬려고 하세요? 근무 가능성이 낮고 일정 조정이 된다면 휴무를 아껴 둘 수도 있어요.':'',
    reason==='rest'?'많이 일하셨다면 쉬고 싶은 날을 알려주세요. 휴무는 신청 화면에서 직접 확인해 주세요.':
      '휴무를 고민하는 날이 언제예요? 날짜나 요일을 알려주시면 신청 상황과 근무 가능성을 함께 볼게요.'].filter(Boolean).join('\n'),
    context:pending,uncertain:true,choices:askMenu,followups:['내일','모레'].map(label=>({label,question:label+'은?'}))};
  const ctx={...pending,iso,period:iso};
  const prefix=displayDate(iso)+'\n';
  if(iso<=today)return {answer:prefix+(iso===today?'앱에서는 내일 이후 날짜만 신청할 수 있어요. 오늘 꼭 쉬어야 한다면 경기과에 직접 확인해 주세요.':'지난 날의 휴무는 신청할 수 없어요. 근무 일지에서 기록을 확인해 보세요.'),context:ctx,uncertain:true};
  const window=forecastWindow(now,iso);
  const name=String(deps.getProfile?.(uid)?.board_name||'').trim();
  const [wx,status]=await Promise.all([
    window.daily?Promise.resolve().then(()=>deps.weather.getDaily()).catch(()=>null):null,
    name&&window.work&&typeof deps.requestList==='function'
      ?Promise.resolve().then(()=>deps.requestList(name,iso.slice(0,7).replace('-',''))).then(r=>myStatus(r,iso)).catch(()=>undefined):null]);
  let forecast,card;
  if(name&&window.work) {
    try {forecast=deps.forecastFor(name,{labelToISO:deps.labelToISO,now,wx});}catch{}
    try {card=deps.provisionalCardFor?.(name,now);}catch{}
  }
  const detail=details.test(s);
  const advice=offAdvice({forecast:forecast&&{...forecast,wx},card,iso,now,reason,detail,myState:status});
  const sections=[workload,advice.answer].filter(Boolean);
  if(!window.work)sections.push('순번 계산기는 오늘부터 11일 뒤까지 보여 줘요. 지금은 이 날짜의 예상과 신청 인원을 확인할 수 없어요.');
  else if(!name)sections.push('프로필에 배치표 이름을 등록하면 내 순서도 확인할 수 있어요.');
  if(/마감|언제까지|몇시까지|선착순|몇명까지|한도/.test(s))sections.push('신청 마감과 허용 인원은 경기과에 확인해 주세요. 신청 인원만으로 승인 여부를 알 수 없어요.');
  if(/대바/.test(s))sections.push('휴무를 쓰기 어렵다면 경기과에 대바가 가능한지 물어보세요. 상대방과 조율하고 변경된 배치도 확인하세요.');
  if(reason==='weather'||/날씨|비올|기온|눈올|강수|우산|날이추/.test(s)){
    const goals=forecastGoals(s).filter(x=>['gear','weather','rain'].includes(x));
    sections.push(await answer(deps,uid,now,{iso,goals:goals.length?goals:['weather']}));
  }else if(!window.daily)sections.push('그날은 아직 일기예보 범위 밖이에요.');
  const choices=[];
  if(available.includes('ask'))choices.push({id:'open_ask',label:'신청 화면',menu:'ask',...(!['wait','ok','no'].includes(status)?{date:iso}:{})});
  if(available.includes('calc'))choices.push({id:'open_calc',label:'순번 계산기',menu:'calc'});
  const followups=[];
  if(!['ok','wait','no'].includes(status)){
    if(reason!=='must')followups.push({label:'꼭 쉬어야 해요',question:iso+'에 꼭 쉬어야 해. 휴무 신청할까?'});
    if(reason!=='flex')followups.push({label:'일해도 괜찮아요',question:iso+'에 근무해도 괜찮아. 휴무 아낄까?'});
  }
  if(!detail&&window.work)followups.push({label:'판단 근거',question:iso+' 휴무 신청 판단 근거는?'});
  return {answer:prefix+sections.join('\n'),context:ctx,uncertain:advice.uncertain,followups,choices};
}
