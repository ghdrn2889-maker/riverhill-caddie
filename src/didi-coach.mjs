import { kst } from './didi-ai.mjs';
import { validPeriod, dateFollowup, periodOf } from './didi-dates.mjs';
import { forecastWindow, forecastGoals } from './didi-turn.mjs';
import { menuIds } from './didi-catalog.mjs';
import { offAdvice } from './didi-off.mjs';
import { inferReason } from './didi-reason-model.mjs';
import { personalEvent } from './didi-policy.mjs';

const compact=q=>q.normalize('NFKC').toLowerCase().replace(/[\s!?ㅋㅎᄏᄒ~～…]/g,'').replace(/^디디야?/,'');
const stayOut=/동료|다른(?:회원|캐디|사람|분)|타인|명단|남의|친구(?:의|가|는)|언니|오빠|누가|누구|비밀번호|님|연락처|전송|공유해|메일|대신|취소해|변경해|삭제|지워|올려줘|신청해줘|신청부탁|넣어줘|등록해|로그인/;
const nav=/화면|메뉴|신청방법|어디서|어디로|열어|이동해|보여줘.*버튼/;
const advice=/좋을|괜찮|될까|될지|해야|할까|말까|쓸까|쓸지|낫나|나을|나아|어때|어떨|유리|불리|추천|아끼|아까|아낄|고민|어떻게|필요|적당|해도|살펴|판단|해말아|빼둘|서둘|서두|빨리|미리|급해|빡빡|빡세|늦었|가능할|쉴까|쉬고싶|쉬어야|쉬려면|빼야|비워|신청하면|하면돼/;
const leave=/휴무|휴가|연차|하루쉬|쉬는게|쉬려고|쉬려면|쉬고싶|쉬어야|쉴까|쉴수|하루빼|하루비워|날을?비워|일을?뺄|출근(?:을)?못|못나가|오프(?:를|쓸|신청|낼)/;
const details=/왜|근거|이유가|신청자|몇명|몇분|얼마나|몰렸|경쟁|많아|많이|마감|언제까지|급해|서둘|빨리|자세히|내역은|승인됐|반려|지금신청|다른날에?비해|다른날과비교/;
const privateReason=/(?:말|얘기|설명|이야기)(?:하기|하고|하고싶지)(?:가|는)?(?:좀)?(?:싫|않|그래|어려|힘들|곤란)|(?:이유|사유|사정)(?:는|은|을)?(?:묻지|생략|비밀|말안|빼고|상관없|없이|없어|모르|필요없)|묻지마|캐묻지|비공개|비밀이|개인(?:적인)?사정|말못해|말하기좀|대답하기싫/;
const bereavement=/부고|조문|장례|발인|상을당|상당했|돌아가셔|돌아가셨/;
const emotional=/마음이?(?:좀|너무|많이)*(?:힘들|힘드|무겁|지쳐|지쳤)|우울|스트레스|번아웃/;
const accompany=s=>/병원|수술|진료|입원|검진/.test(s)&&/동행|모시고|데리[러고]|간병|보호자로|같이가|돌봐|돌보/.test(s);
const proceed=/그냥|알아봐|알아보|확인해|봐줘|살펴봐|모르겠|글쎄|말해줘|넘어가|추천해|판단해|건너뛰|그런건없|딱히|뭔상관|^(?:응|어|그래|네|ㅇㅇ|아니|몰라|괜찮아)[요.]*$/;
const unwell=s=>{
  s=s.replace(/(?:몸살|통증|감기|독감|병원|수술|진료|열)(?:은|는|이|가|도|때문은)?(?:아니|아닌|아냐|없)/g,'');
  const t=s.replace(/(?:안|덜)아(?:파|프|픈|팠)|아(?:픈|파서그런|파서인)(?:게|건|것은|건데|건지)?(?:아니|아닌|아냐)|아프(?:면|지않|진않|지않아|지아니)|아픈데(?:는|가)?없|아프지마|아파도|몸이안좋은(?:게|건)(?:아니|아닌)|병원(?:은|에)?안가/g,'');
  return /아파|아프|아픈|아팠|몸살|감기|독감|통증|몸(?:이|상태가?)?(?:좀|너무|많이|영|계속|별로)*(?:안좋|좋지않|좋지못|불편|안따라|안돼|안되|무거|나빠|쑤시)|컨디션(?:이|도)?(?:좀|많이|너무|영)*(?:안좋|별로|나빠|좋지않|엉망)|몸이?안괜찮|열이나|열이올|다쳤|다쳐|편찮|몸져|몸상태가별로|골골|몸이?영아니|병원|진료|수술|몸이?성치않/.test(t);
};
const reasonOf=s=>{
  if(privateReason.test(s))return 'private';
  if(bereavement.test(s)||accompany(s))return 'must';
  if(unwell(s))return 'unwell';
  if(emotional.test(s))return 'rest';
  if(/(?:약속|일정|행사|모임)(?:이|은|도)?(?:취소|미뤄|없어졌)/.test(s))return 'flex';
  if(/중요하지않|필수는아|꼭.{0,8}(?:아니|없|않)|근무해도|일해도|일해두|나가도(?:괜찮|돼)|조정가능|아끼|아낄|상관없|옮길수|일정없|급하지|급한건아|아무때|아까워|취소해도|여유있/.test(s))return 'flex';
  if(/꼭|무조건|절대|중요|못나가|출근못|예약했|결혼식|가족행사|비행기|바꿀수없|고정일정|빼야|비워야|비워둬야|쉬어야만|반드시|약속|모임|여행|기념일|생일|행사|집안일|장례|학교|졸업|돌잔치|가족|아이랑|애들이랑|선약|개인일|볼일|일정(?:이)?있/.test(s))return 'must';
  if(/날씨|예보|비가|눈이|우천|한파|강풍|[비눈](?:온|올|오|내|와)|추울|춥|추워|더워/.test(s))return 'weather';
  if(/피곤|지쳐|지쳤|연속근무|힘들|힘드|체력|푹쉬|회복|많이일|일많이|많이뛰|일이많|과로|피로|못쉬|지치|휴식|그냥쉬|쉬고싶어(?:서|가지고)/.test(s))return 'rest';
  return 'unknown';
};
const isPrior=c=>c?.objective==='timeoff'&&c.intent==='bundle'&&Array.isArray(c.ids)&&c.ids.includes('work');
function consultationReason(s,context) {
  const direct=reasonOf(s);
  if(direct!=='unknown'||(!isPrior(context)&&!leave.test(s)))return direct;
  // A learned tag can change tone or suggest reading the member's work
  // history. It has no authority over dates, records, tools or submissions.
  return inferReason(s.replace(/20\d\d-\d\d-\d\d(?:에|은|날)?/g,''))||'unknown';
}
const objectiveIds=['timeoff','prepare','review'];
export function recognizedGoal(question,context,model) {
  const s=personalEvent(compact(question));
  if(stayOut.test(s)||nav.test(s)||/내역을?보여|일지|카트|클럽|사진|급여명세/.test(s))return;
  const reason=consultationReason(s,context);
  const carry=isPrior(context);
  if(carry&&!leave.test(s)&&/[?？]\s*$/.test(question)&&/(?:[비눈](?:가|이|는)?(?:온대|온다고|내린대)|춥대|덥대)(?:요)?$/.test(s))return;
  // A reply to our one question can be a fragment. Do not treat a new
  // request for another tool as the user's reason for taking time off.
  const other=/수익|수입|지출|목표|장비|분석|정산|날씨(?:는|어때|알려)|예보보여|몇도|우산|옷차림|순번알려|내일몇번|로그인|도움말|고마워|그만|^됐어|안녕|출발|티오프|당번|근무순서|근무몇번|순번몇번|운행거리|pdf/.test(s);
  if(carry&&!other&&deadline.test(s))return 'timeoff';
  if(carry&&!leave.test(s)&&/몇번|몇부|일해[요.]?$|일하니|배치표|순서|순번|날씨(?:좀|어때|궁금|알려|부터|는)|준비물|입을까|챙겨|당번|기온|기상|몇도|[비눈](?:가|는|도)?(?:올까|오나|와요|와|오니|오나요)[요.]*$/.test(s))return;
  if(carry&&!other&&(reason==='unwell'||reason==='private'||proceed.test(s)||
    context.awaiting==='reason'&&(reason!=='unknown'||(!/해줘|보여|알려|어디|어떻게|얼마|뭐야|누르|찾아|몇시|몇번|열어|언제야/.test(s)&&s.length<=80))))return 'timeoff';
  const decision=advice.test(s)||details.test(s)||reason!=='unknown';
  if(/(?:쉬어|쉴까|휴무|쉬고|쉬면|휴가)/.test(s)&&reason==='rest')return 'timeoff';
  if(/휴무/.test(s)&&/낫지|낼까|쓸까|내야|내도|써도|적어|없을|쉬어도/.test(s))return 'timeoff';
  if(leave.test(s)&&decision&&!/지난|휴무일수|휴가일수|며칠쉬었/.test(s))return 'timeoff';
  if(carry&&(dateFollowup(s)||/^(?:그럼|그러면)?(?:그날|그때|그중|다음날)?(?:왜|근거|마감|신청자|신청은|몇명|신청이|승인|대바|이유|많아|서둘|언제까지|자세히|얼마나|빨리|다른날에?비해|다른날과비교|경쟁|그렇게말한)/.test(s)
    ||reason!=='unknown'&&reason!=='weather'&&!other))return 'timeoff';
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
const shortDate=(iso,today)=>iso.slice(0,4)===today.slice(0,4)?displayDate(iso).slice(6):displayDate(iso);
const deadline=/마감|언제까지|몇시까지|몇명까지|인원제한|허용인원|선착순|한도/;
const askCount=/신청자|신청한사람|신청인원|몇명|신청현황|경쟁|신청이많|신청많|몰렸/;
const showWork=/확률|가능성|예약몇팀|순번|몇번째|몇번|서둘|신청상태|승인|반려|대바|판단근거|얼마나|빨리|자세히|근거|왜/;
const replyName=(raw,iso,today)=>{
  const holiday=raw.match(/크리스마스|성탄절|신정|설날|추석|어린이날|한글날/);
  if(holiday&&!/이브|전날|다음|이튿|내년|작년|하루|연휴/.test(raw))return holiday[0];
  return shortDate(iso,today);
};
function decisionText({advice:a,reason,unwellNow,workload,date,status,forecast,wx,iso,intro}) {
  const known=['ok','wait','no'].includes(status)||a.pending;
  const lead=known?a.lead:reason==='weather'?'날씨에 따라 근무가 취소될 수 있어요. 경기과 공지를 보고 휴무는 직접 결정해 주세요.':a.lead;
  const forecasted=Number.isFinite(a.prob)&&!known&&reason!=='weather';
  const chance=forecasted?'근무 가능성은 '+a.prob+'%로 예상돼요.'+(a.asOf?' ('+a.asOf+' 기준)':''):'';
  const weather=reason==='weather'&&Number.isFinite(wx?.[iso]?.pop)?'예보상 강수 확률은 '+wx[iso].pop+'%예요.':'';
  const note=known?'':weather||chance||(reason!=='weather'?a.note:'');
  if(unwellNow&&forecast?.ok&&forecast?.me){
    const key=known?lead:!forecasted?[note,lead].filter(Boolean).join(' '):
      a.prob<30?'근무 가능성은 낮아요. 무리하지 마시고, 꼭 쉬어야 한다면 경기과에 미리 알려 주세요.':
      (a.prob>=70?'근무가 잡힐 가능성이 높아요.':'근무가 잡힐 수도 있어요.')+' 무리하지 마시고 경기과에 미리 말씀해 두세요.';
    return intro+' 제가 '+date+' 근무를 확인해 봤어요.\n'+key;
  }
  const main=[date+(note?' '+note:'은'),lead].filter(Boolean).join(' ');
  return [intro,workload,main].filter(Boolean).join('\n');
}

export async function timeoffTurn({question,context,now,deps,uid,menus,answer,raw=question,priorChance}) {
  const today=kst(now),s=compact(question),carry=isPrior(context);
  const prior=validPeriod(context?.iso)&&context.iso.length===10?context.iso:undefined;
  const explicit=consultationReason(s,context);
  const unwellNow=explicit==='unwell';
  // The browser only needs the decision constraint, never a health label,
  // symptom, name, free-text reason or actual record.
  const fresh=carry&&leave.test(s)&&/(?:20\d\d-\d\d-\d\d|\d+월\d+일|내일|모레|오늘)/.test(s)&&
    !/그럼|그러면|대신|이번엔|아니|그날|그때|말고/.test(s);
  const previous=carry&&!fresh&&['rest','must','flex','weather','private'].includes(context.reason)?context.reason:'unknown';
  const reason=unwellNow?'rest':explicit!=='unknown'?explicit:previous;
  const pending=pendingOff(reason);
  const available=menuIds(menus);
  const askMenu=available.includes('ask')?[{id:'open_ask',label:'신청 화면',menu:'ask'}]:[];
  const fatigue=explicit==='rest'&&!emotional.test(s)&&/피곤|과로|지치|지쳐|지쳤|피로|체력|힘들|힘드|근무|일해|일했|바빴|못쉬|계속일|많이뛰|일많이|일이많/.test(s);
  const workload=fatigue?recentWork(deps,uid,now,/이번주/.test(s)):'';
  const aboutDeadline=deadline.test(s);
  if(aboutDeadline)return {
    answer:'12월과 1~2월은 휴무 비율이 달라요. 정확한 신청 마감과 허용 인원은 경기과에 확인해 주세요.',
    context:carry?{...pending,...(prior?{iso:prior,period:prior}:{})}:pending,uncertain:true,choices:askMenu};
  if(/주말/.test(s)&&!/\d+월\d+일/.test(s)){
    const dow=(new Date(today).getUTCDay()+6)%7;
    const shift=5-dow+(/다음주/.test(s)||dow>=5?7:0);
    const dates=[kst(now,shift),kst(now,shift+1)];
    const preview=await Promise.all(dates.map(async iso=>{
      try{
        const info=await answer(deps,uid,now,{iso,intent:'work'});
        const label=/^본배치|^가배치/.test(info)?'':' 예상';
        return displayDate(iso)+label+'\n'+info;
      }
      catch{return displayDate(iso)+' 예상은 지금 확인할 수 없어요.';}
    }));
    return {answer:[workload,'주말 배치와 근무 예상을 살펴봤어요. 휴무 신청은 직접 해 주세요.'].filter(Boolean).join('\n'),
      details:preview.join('\n'),uncertain:true,context:pending,choices:askMenu};
  }
  // A symptom's onset is not a request to move leave to that date.
  const narrative=(unwellNow||explicit==='rest')&&prior&&carry&&!/휴무|쉴까|대신|다시|바꿔|로해줘|오늘은어때/.test(s);
  const dates=s.replace(/(?:어제|오늘|요즘|그제|며칠전|최근|지난주)부터|오늘따라|요즘|최근/g,'')
    .replace(/(?:그저께|어제|오늘|그제)(?:아침|저녁|밤)?/g,m=>narrative?'':m);
  let iso=forecastDate(dates,today,prior);
  if(iso===undefined&&prior&&(carry||/그날|그때|그러면|그럼/.test(s)))iso=prior;
  const single=iso?.length===10;
  const ctx={...pending,...(single?{iso,period:iso}:{})};
  const date=single?shortDate(iso,today):'';
  const comfort=/아이|애가|부모|아버지|어머니|엄마|아빠|할머니|가족|아들|딸이|언니|오빠/.test(s)?
    '가족이 아프다니 걱정이 많으시겠어요.':/병원|진료|수술/.test(s)&&!/아프|아파|아픈|다쳤|몸이/.test(s)?
    '병원 일정이 있으시군요.':'몸이 안 좋으시다니 걱정돼요.';
  const intro=unwellNow?comfort:explicit==='must'&&bereavement.test(s)?'마음이 무거우시겠어요.':
    explicit==='must'&&accompany(s)?'병원에 함께 가셔야 하는군요.':
    explicit==='rest'?(emotional.test(s)?'마음이 많이 힘드셨겠어요.':fatigue?'많이 지치셨겠어요.':'하루 쉬고 싶으시군요.'):'';
  const concern=intro?intro+' ':'';
  if(single&&iso<=today)return {answer:concern+date+'은 '+(iso===today?'앱으로 신청할 수 없어 경기과에 직접 확인해 주세요.':'지난 날짜예요. 근무 일지에서 기록을 확인할 수 있어요.'),context:ctx,uncertain:true};
  const detail=showWork.test(s)||askCount.test(s);
  const answered=carry&&!fresh&&context.awaiting==='reason';
  // One conversational question before consulting any data source. A
  // non-answer is valid too. Do not require a private reason or a category.
  if(reason==='unknown'&&!answered&&!detail&&!proceed.test(s)&&(!carry||fresh)){
    const head=single?replyName(raw,iso,today)+'에 무슨 일 있으세요?':
      (/일(?:이)?별로없|한가|일(?:이)?적|근무가능성(?:이)?낮/.test(s)?'근무가 적다면 휴무를 아껴 둘 수도 있어요. ':'')+'어떤 이유로 쉬고 싶으세요?';
    return {answer:head,context:{...ctx,awaiting:'reason'},uncertain:false};
  }
  if(!single) {
    return {answer:[intro,workload,'어느 날을 봐 드릴까요?'].filter(Boolean).join('\n'),
      context:{...ctx,awaiting:'date'},uncertain:true,...(reason==='rest'?{choices:askMenu}:{})};
  }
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
  // Appointments and bad weather are tied to a particular day. A bare date
  // change must not make the next day another wedding or another rain day.
  const newDay=prior&&prior!==iso&&!/그날도꼭|그날도중요|똑같이|같은이유|같은사정/.test(s);
  const effective=reason==='unknown'||(newDay&&explicit==='unknown'&&['must','weather'].includes(reason))?'private':reason;
  ctx.reason=effective;
  const advice=offAdvice({forecast:forecast&&{...forecast,wx},card,iso,now,reason:effective,detail,myState:status});
  const sections=[displayDate(iso),...advice.answer.split('\n').filter(x=>x!==advice.lead)];
  if(!window.work)sections.push('근무 예상은 오늘부터 11일 뒤까지 볼 수 있어요.');
  else if(!name)sections.push('프로필에 배치표 이름을 등록하면 내 순서도 확인할 수 있어요.');
  if(effective==='weather'||/날씨|비올|기온|눈올|강수|우산|날이추/.test(s)){
    const goals=forecastGoals(s).filter(x=>['gear','weather','rain'].includes(x));
    sections.push(await answer(deps,uid,now,{iso,goals:goals.length?goals:['weather']}));
  }else if(!window.daily)sections.push('그날은 아직 일기예보 범위 밖이에요.');
  const choices=askMenu.map(c=>({...c,...(!advice.pending&&!['ok','wait','no'].includes(status)?{date:iso}:{})}));
  const full=sections.filter(Boolean).join('\n');
  const known=advice.pending||['ok','wait','no'].includes(status);
  const chance=known?undefined:advice.prob;
  if(askCount.test(s)&&!unwellNow&&!showWork.test(s)){
    const count=advice.count==null?'휴무 신청 인원은 아직 확인할 수 없어요.':
      !advice.count?'카페에 취소되지 않은 휴무 신청 글이 아직 없어요.':
      '카페에 올라온 휴무 신청은 취소를 빼고 '+advice.count+'명이에요.'+(advice.high?' 다른 날보다 많은 편이에요.':'');
    return {answer:date+' '+count,details:full,context:ctx,choices,uncertain:advice.count==null,chance};
  }
  const why=/왜|근거|그렇게말한|어째서/.test(s);
  if(detail&&!why&&!unwellNow)return {answer:[displayDate(iso),advice.lead,...sections.slice(1)].filter(Boolean).join('\n'),context:ctx,choices,uncertain:advice.uncertain,chance};
  let short=decisionText({advice,reason:effective,unwellNow,workload,date,status,forecast,wx,iso,intro});
  if(why&&!unwellNow){
    const changed=Number.isFinite(chance)&&priorChance?.iso===iso&&priorChance.chance!==chance;
    const observation=changed?'근무 예상이 아까 '+priorChance.chance+'%에서 지금 '+chance+'%로 바뀌었어요.':
      Number.isFinite(chance)?'근무 가능성이 '+chance+'%로 예상돼요.':advice.note;
    const basis=Number.isFinite(chance)&&advice.asOf?' ('+advice.asOf+' 기준)':'';
    const explanation=effective==='weather'&&!known?'예보만으로 근무 취소를 알 수 없어요. 경기과 공지가 기준이에요.':advice.lead;
    short=date+' '+[!known&&observation?observation+basis:'',explanation].filter(Boolean).join('\n');
  }
  if(privateReason.test(s))short='네, 말씀하지 않으셔도 괜찮아요.\n'+short;
  return {answer:short,details:full,context:ctx,choices,uncertain:advice.uncertain,chance};
}
