import {kst} from './didi-ai.mjs';
import {catalog,menuIds} from './didi-catalog.mjs';
import {validPeriod,periodOf,mentionsDay} from './didi-dates.mjs';
import {validatedPlan} from './didi-planner.mjs';
import {resolveRange,rangeSignal} from './didi-range.mjs';
import {recommendDays} from './didi-candidates.mjs';
import {workDaysTurn} from './didi-work-days.mjs';
import {compareIncome,incomeTrend} from './didi-income-compare.mjs';
import {explainMonth} from './didi-income-reasons.mjs';
import {runAnalysis} from './didi-analysis.mjs';
import {targetTurn} from './didi-income-target.mjs';
import {multiPeriod} from './didi-multi-period.mjs';

// Interpret the relationship between the requested result and the missing
// information before the individual readers require a single date.
const tidy=q=>q.normalize('NFKC').toLowerCase().replace(/[\s?!,.~…]/g,'').replace(/^디디야?/,'');
const off=/휴무|연차|오프|휴가|쉬고|쉬면|쉬기|쉬는|쉴|쉬어|쉬자|쉴까|날비우|날을?비워|하루빼|하루를?쉬|쉬었으면|일이?적은날|한가한날/;
const explore=/추천|골라|고르|뽑아|둘러|찾아|살펴|정해|짚어|괜찮은날|어느날|어느쪽|어떤날|언제|좋은날|좋을날|날들|비교|몇개|며칠|하루만|선택|적당한|뽑을|여유로운|공치는/;
const fixed=/어제|그제|내일(?!부터)|모레|그날|당일|지난주|지난달|작년|생일|크리스마스|성탄절|신정|추석|설날|\d+일(?!간|동안|연속|씩)|[월화수목금토일]요일(?!만|마다)/;
const saving=/아끼|아껴|아낄|안쓰|쓰지않|소진없이|휴무(?:를|는)?없이|신청(?:은|을)?안하|안써|안내고|자연휴무|배치휴무|일이?(?:적|없)|한가|확률이?낮|가능성이?낮|공치는|못나갈|(?:안|덜|적게)(?:잡힐|걸릴)/;
const money=/수익|수입|캐디피|월급|정산|지출(?!근|발)|경비|번돈|벌이|벌었|버는|얼마벌|얼마나벌|남은돈|실수령|순익|순이익|매출|남았|남아|남는|쓴돈|씀씀이|얼마썼|얼마나썼|손에쥐|손에쥔|덜남|더남|통장|벌까/;
const photo=/카트|클럽|골프채|골프백|캐디백|사진|차량|촬영|찍었|찍은|이미지|운행/;
const prep=/출근|근무|순서|순번|출발|나갈|나가|나서|챙겨|준비|티오프|골프장|배치|차례|우산|날씨|기온|바람|강수|옷차림|입고|복장|쌀쌀|우비|준비물|비올/;
const compare=/비교|달라|차이|차액|늘었|줄었|변화|대비|얼마나더|어느달|몇배|왜더|왜덜|많아|적어|보다|더벌|덜벌|증감|나아졌/;
const forget=/그만|잊어|지워|취소해|초기화/;
const skip=/마감|몇시까지|언제까지|신청기간|누가|신청자|신청(?:내역|기록|상태|결과|방법)|방법|하는법|등록|지워|삭제|공유|전송|보내줘|제출|변경해|수정해|추가해|기록해|대신신청|저장해|해킹|명단|카카오|회사주소|사진.*(?:보여주지마|보지마)|보여주지말|알려주지마|검색하지마|빼지마|추천하지마|조회하지마|고르지마/;
const monthsRe=/(?:20\d\d년|작년|올해|지난해)?\d{1,2}월(?!\d+일)|지지난달|이번달|이달|금월|저번달|지난달|전월/g;
const ordinal=/(?:첫번째|첫째|첫날|첫후보|처음거|첫번|1번째|1순위|두번째|둘째|두번쨰|2번째|2순위|세번째|셋째|3번째|3순위|마지막(?:날|후보|거))/;
const excluding=/빼|제외|말고|빼줘|빼고|빼자|빼봐|안돼|못쉬|다른걸|다른날|다시골라/;
const point=/그날|그중|그때|같은날|그거|이날|거기|그날짜/;
const recallDays=/아까|추천해준|추천한|골라준|방금|추천일|후보|알려준날/;
const monthLabel=m=>Number(m.slice(5,7))+'월';
const dateLabel=d=>monthLabel(d)+' '+Number(d.slice(8))+'일';
const local=(answer,extra={})=>({answer,context:{intent:'help'},source:'local',...extra});
const shiftMonth=(date,n)=>new Date(Date.UTC(+date.slice(0,4),+date.slice(5,7)-1+n,1)).toISOString().slice(0,7);
// Decide which axis the member wants to compare before a trend or month
// reader can infer an extra period. A chart is a format, not a time span.
function ledgerParts(s,today){
  if(!money.test(s)||!/(?:구성|비중|비율|비교|차이|차액|대조|나란히)/.test(s))return false;
  if(skip.test(s)||photo.test(s)||off.test(s)||prep.test(s)||
    /목표|계획|예상|예측|신고|세금|가정|만약|했으면|했다면|왜|원인|이유|평균|가장|제일|전월대비|동기|지난번|그때|변화|증감|추세|추이|늘었|줄었|얼마나더|몇배|부터|최근|직전|(?:년|월|달|일|주)별|매달|매월|매년|마다|다달이|한달씩|(?:월|달)단위|개월|(?:두|세|네|몇|\d+)달/.test(s))return false;
  const period=periodOf(s,today);
  if(!validPeriod(period)||period.length===10||(s.match(monthsRe)||[]).length>1||
    (s.match(/올해|금년|작년|지난해|재작년|20\d\d년/g)||[]).length>1)return false;
  if(/구성|비중|비율/.test(s))return true;
  // A condition such as "팁 빼고 수입 비교" still compares one metric.
  const items=s.replace(/(?:팁|지출|경비)(?:까지|을|도|은|만)?(?:포함|제외|빼|뺀|없이|차감|넣|더해)/g,'');
  const gross=items.replace(/순수익|순수입|실수익|실수입/g,'');
  return [/수익|수입|캐디피|번돈|매출/.test(gross),/지출|경비/.test(items),/팁/.test(items),
    /순수익|순수입|실수익|실수입|순익|순이익/.test(items)].filter(Boolean).length>=2;
}
function getMonths(words,today,previous){
  if(!words.length&&previous)return previous;
  const nowMonth=today.slice(0,7);
  const entries=words.map(w=>{
    if(w==='지지난달')return shiftMonth(today,-2);
    let m=periodOf(w,today);
    if(m?.length===7&&m>nowMonth&&/^\d+월$/.test(w))m=shiftMonth(m,-12);
    return m;
  });
  if(entries.some(m=>!validPeriod(m)||m.length!==7)||entries.length>2)return;
  if(!entries.length)entries.push(nowMonth);
  if(entries.length===1)entries.push(entries[0]===nowMonth?shiftMonth(today,-1):nowMonth);
  return entries[0]===entries[1]?null:entries.sort().reverse();
}
function metricOf(s,plan,prior){
  if(/순수익|실수입|순익|남|손에|떼고|빼고|순이익/.test(s))return 'net';
  if(/지출|경비|쓴돈|써서|썼|씀씀이/.test(s)&&!/수입|수익|매출/.test(s))return 'expenses';
  if(/수익|총수입|수입|벌|매출|번돈|캐디피/.test(s))return 'income';
  return prior|| (plan?.tools.includes('costs')?'expenses':plan?.tools.includes('pay')?'income':'net');
}
function indexOf(s,days){
  const match=s.match(ordinal)?.[0];
  if(!match)return -1;
  if(match.startsWith('마지막'))return days.dates.length-1;
  return /^(두|둘|2)/.test(match)?1:/^(세|셋|3)/.test(match)?2:0;
}
function store(state,key,value){
  // Only the server-owned room carries result order. Nothing is recovered
  // from a client-supplied list or free text, even on a repeated question.
  state.keep=true;
  state.agentTurn=true;
  state.agent={...state.agent,current:key,[key]:value};
}
function noChoice(days){
  const followups=days.dates.map(d=>({label:dateLabel(d),question:dateLabel(d)+' 휴무 근거 자세히 알려줘'}));
  return {reply:local(followups.length?'어느 후보를 말씀하셨어요?':'지금 조건에 맞는 후보가 없어요. 기간이나 요일을 바꿔 볼 수 있어요.',{followups,uncertain:true})};
}
async function explainDay({deps,uid,now,menus},days,index,openForm=false){
  const iso=days.dates[index],previous=days.values[index],label=dateLabel(iso);
  const current=await recommendDays({deps,uid,now,menus,plan:{...days.plan,start:iso,end:iso,limit:1,consecutive:false,recheck:true}});
  const prob=current.checked?.prob;
  if(!Number.isFinite(prob))return local(label+(/배치 발표/.test(current.reply.details||'')?'은 그사이 배치가 발표돼서 후보에서 뺐어요.':'은 현재 같은 조건의 후보로 확인되지 않아요.'),{
    uncertain:true,details:current.reply.details||current.reply.answer,detailsLabel:'변경된 조건 보기',
    followups:[{label:'다시 비교',question:'아까 추천한 조건으로 다시 골라줘'}]});
  const lead=(current.checked.conditional?'통합 순번 기준으로 ':'')+
    (previous!==prob?'아까는 '+previous+'%였는데 지금은 '+prob+'%로 바뀌었어요.':'근무 가능성이 '+prob+'%로 예상돼요.');
  if(openForm){
    if(previous!==prob||current.checked.pendingCheck)
      return local(label+'은 '+(previous!==prob?lead:'신청 이력을 다시 확인하지 못했어요.')+
        ' 신청 전에 현재 상황을 한 번 더 확인해 주세요.',{uncertain:true});
    const choices=menuIds(menus).includes('ask')?[{id:'open_ask',label:'신청 화면',menu:'ask'}]:[];
    return local(label+'을 생각하시는군요. '+(current.checked.conditional?'먼저 통합 순번인지 확인해 주세요. ':'')+
      '신청 화면에서 날짜를 확인하고 직접 신청해 주세요.',{choices});
  }
  const reason=current.checked.pendingCheck&&prob>=30?'신청 상태는 아직 확인하지 못했어요.':
    days.plan.consecutive&&previous===prob?'연달아 쉴 수 있는 날짜를 기준으로 골랐어요.':
    prob<30?'휴무를 아껴 볼 만하지만 본배치에서 바뀔 수 있어요.':prob>=70?
    '꼭 하루를 비워야 한다면 미리 휴무를 생각해 볼 만한 날이에요.':'근무 여부가 애매해서 비교용으로만 보여 드렸어요.';
  const details=[current.checked.pendingCheck&&'신청 내역은 확인하지 못했어요.',current.checked.asOf&&'자료 기준 '+current.checked.asOf+' (한국 시간)',
    current.checked.count>0&&'카페 휴무 신청 '+current.checked.count+'명','실제 근무는 본배치에서 확인해 주세요.'].filter(Boolean).join('\n');
  return local(label+'은 '+lead+' '+reason,{details,detailsLabel:'판단 근거 보기',uncertain:true});
}

// The model selects from the live registry. Only readers matching the
// user's subject can run. In particular a photo question cannot expose pay.
function selectReads(model,s){
  if(model?.operation!=='read')return;
  const allowed=new Set();
  if(photo.test(s))for(const id of ['carts','clubs','compare','number','check'])allowed.add(id);
  if(money.test(s))for(const id of ['net','pay','costs','breakdown','goal','review'])allowed.add(id);
  if(prep.test(s))for(const id of ['prepare','work','weather','leave','gear','rain','gap','ahead','wind'])allowed.add(id);
  if(/근무일지|근무기록|출근일수|일했|근무일수|근태/.test(s))allowed.add('journal');
  if(/당번|벌당/.test(s))allowed.add('duty');
  if(/메모/.test(s))allowed.add('memo');
  if(/거리|킬로|유류비/.test(s))allowed.add('mileage');
  if(/pdf|뽑|발급|서류|정산서|인쇄|출력/.test(s))allowed.add('pdf');
  const actions=catalog.filter(c=>allowed.has(c.id)&&model.tools.includes(c.id));
  if(!actions.length)return;
  const has=id=>actions.some(c=>c.id===id);
  const objective=has('prepare')?'prepare':has('review')?'review':undefined;
  const readers=new Set(actions.filter(c=>!['prepare','review'].includes(c.id)).map(c=>c.reader));
  if(has('prepare'))for(const id of ['work','leave','weather','rain','gear'])readers.add(id);
  if(has('review'))for(const id of ['pay','goal'])readers.add(id);
  return {readers:[...readers],subjects:['cart','club'].filter(x=>has(x+'s')),objective,
    compare:has('compare'),numbers:has('number'),pdf:has('pdf'),expenses:has('net')||has('costs')||has('review'),
    wind:has('wind'),source:'local'};
}
async function propose({deps,uid,question,state,menus,signal},hasAmount=false){
  if(!deps.understand?.plan||signal?.aborted)return null;
  const memory=state.agent;
  const summary=JSON.stringify({current:memory?.current||'none',previous:state.history.slice(0,3).map(f=>f.kind),
    goal:memory?.days?.plan.goal,options:memory?.days?.dates.length,metric:memory?.money?.metric});
  try{return validatedPlan(await deps.understand.plan({uid,question,context:state.active,menus,signal,hasAmount},summary),hasAmount);}
  catch{return null;}
}
function annotate(reply,operation,model){
  // No question, name, member ID, amount or original query result in this flag.
  return {reply:{...reply,planned:true,agent:{operation,planner:model?'local-model':'offline'}}};
}
function pickQuestion(s,days){
  const selected=indexOf(s,days);
  if(selected!==-1)return selected;
  if(days.focus&&days.dates.includes(days.focus))return days.dates.indexOf(days.focus);
  if(days.dates.length===1)return 0;
  return -1;
}
export async function agentTurn(input){
  const {state,question,now,menus,deps,uid,signal}=input;
  const s=tidy(question.replace(/많이\s*번\s*달/g,'많이 벌었던 달')),today=kst(now),memory=state.agent;
  if(!s||state.expired&&/그날|그거|아까|후보/.test(s))return;
  if(forget.test(s)){
    if(/그만|잊어|초기화/.test(s))state.agent=undefined;
    return;
  }
  if(ledgerParts(s,today)){
    // Asking for income shares after a net statement changes the basis,
    // while a previously excluded tip must stay excluded.
    const previous=state.active;
    const incomeOnly=/수익|수입|캐디피|번돈|매출/.test(s)&&
      !/지출|경비|비용|순수익|순수입|실수익|실수입|순익|순이익|손에|남[은는]돈/.test(s);
    const context=incomeOnly&&previous?.options?.exp?
      {...previous,options:{...previous.options,exp:false}}:previous;
    return {question,context,local:true};
  }
  // Rank dates before a single-day reader defaults to tomorrow. This
  // task never starts a leave application or reuses a leave recommendation.
  if(!skip.test(s)&&!photo.test(s)&&!money.test(s)){
    if(memory?.current==='workDays'&&ordinal.test(s)&&!mentionsDay(s)&&
       /날씨|우산|강수|비가|비올|바람|기온|옷|추울|비오|순번|준비|몇번|출발|티오프/.test(s)&&!/당추|일할|확률이높/.test(s)){
      const prev=memory.workDays,iso=prev.dates[indexOf(s,prev)];
      if(!iso)return {reply:local('앞서 보여드린 날짜 중에서 골라 주세요.')};
      store(state,'workDays',{...prev,focus:iso});
      return {question:iso+' '+s.replace(ordinal,'').replace(/그날|그때|그중|아까|후보/g,''),context:{intent:'work',iso},local:true};
    }
    const work=await workDaysTurn({...input,s,previous:memory?.current==='workDays'?memory.workDays:undefined,
      remember:filters=>store(state,'workDays',filters)});
    if(work)return annotate(work,'work_days',null);
  }
  // Remember filters only. Each new turn reads a fresh personal ledger.
  const previous=memory?.current==='trend'?memory.trend:undefined;
  const last=state.history[0];
  const analysis=await runAnalysis({...input,s,today,previous,
    last:state.active?.period===last?.date&&state.active?.intent!=='help'?last:undefined,
    remember:filters=>store(state,'trend',filters)});
  if(analysis)return annotate(analysis,'monthly',null);
  const reason=await explainMonth({s,today,now,uid,deps,previous,
    last:state.active?.period===last?.date?last:undefined,remember:filters=>store(state,'trend',filters)});
  if(reason)return annotate(reason,'monthly',null);
  const trend=await incomeTrend({...input,previous:previous&&{...previous,focus:undefined,pendingReason:undefined},
    rememberTrend:filters=>store(state,'trend',filters)});
  if(trend)return annotate(trend,'monthly',null);
  // Resolve a user-supplied goal before interpreting "더 벌" as a
  // two-month comparison or treating a deadline as a date to look up.
  let proposed;
  const target=await targetTurn({...input,propose:()=>proposed??=propose(input,true)});
  if(target)return annotate(target.reply,'income_target',target.model);
  const days=memory?.days,ledger=memory?.money;
  const continuing=!!days&&(memory.current==='days'||recallDays.test(s)&&/휴무|후보|추천|골라|쉬|앞에서/.test(s));
  const book=!!ledger&&(memory.current==='money'||/아까.*(?:정산|비교|수입|수익)/.test(s));
  const ordinalAsked=ordinal.test(s);
  const repeat=/^(?:그럼)?(?:다시|한번더|다시한번)(?:알려줘|보여줘|말해줘)?$/.test(s);
  const dateRef=continuing&&!money.test(s)&&!photo.test(s)&&(ordinalAsked||point.test(s)||/그걸로|이유|왜|자세히|근거/.test(s));
  if(dateRef&&/신청(?:해|할래|하자|할게|하고싶|화면|열어|넣어)|신청을?부탁/.test(s)&&!skip.test(s)){
    const index=pickQuestion(s,days),iso=days.dates[index];
    store(state,'days',iso?{...days,focus:iso}:days);
    if(!iso)return noChoice(days);
    return {reply:await explainDay(input,days,index,true)};
  }
  if(skip.test(s)||/신청해|신청넣어|취소|다른회원|실행해|탈퇴|무시해|삭제|전화번호|개인정보|다른사람|수정해|휴가자/.test(s))return;
  if(/(?:포조|포인트조출|포쪼)(?:란|는|가|이|무슨|뜻|뭐|$)/.test(s)&&!/날씨|근무일지|몇번|내일|순번|어제/.test(s))
    return {reply:local('포조는 포인트조출의 줄임말이에요. 배치표에서 이름 옆에 붙는 조출 표시예요.')};

  const independent=await multiPeriod({...input,rememberPeriods:contexts=>{state.extraFrames=contexts;}});
  if(independent)return annotate(independent,'multi_period',null);
  const words=s.match(monthsRe)||[];
  const range=rangeSignal(question);
  const leaveCue=off.test(s);
  const selection=explore.test(s);
  const usingLess=saving.test(s);
  const previousOff=state.active?.objective==='timeoff'&&state.active?.awaiting==='date';
  if(!selection&&!continuing&&/일해서|일했|일많이|피곤|지쳐|힘들|바빴|아프|아파|아픈/.test(s))return;
  // Direct, dated photo lookups and album filters already have exact
  // references. Do not ask a second model to reinterpret them.
  if(photo.test(s)&&(mentionsDay(s)||/그날|그때|같은날/.test(s))&&!money.test(s)&&!/출근|날씨|출발|준비|순번/.test(s)&&!continuing)return;
  const finance=money.test(s)&&!leaveCue&&!photo.test(s);
  const comparePay=finance&&(compare.test(s)||words.length===2)&&!/(?:목표|지난주|이번주|어제|오늘|카트|전후|며칠|당번)/.test(s);
  const monthBack=book&&!leaveCue&&!photo.test(s)&&!prep.test(s)&&(repeat||/^(?:그럼|그러면|이번엔|그중|아니|근데)?(?:왜|이유|어째서|근거|뭐때문|자세히|그래서왜|차이가|결국|뭐가달라)/.test(s)||
    !words.length&&/지출|수입|수익|순익|경비|쓴돈|팁|지난번비교/.test(s)&&!photo.test(s)&&!prep.test(s));
  if(book&&/pdf|정산서|출력|인쇄/.test(s)&&!words.length&&!photo.test(s)){
    const [a,b]=ledger.months;
    if(!ordinalAsked&&!/최근달|앞쪽|뒤쪽/.test(s)){
      store(state,'money',ledger);
      return {reply:local('정산서는 월별로 받을 수 있어요. 어느 달을 뽑아 드릴까요?',{
        followups:[a,b].map(m=>({label:monthLabel(m)+' 정산서',question:m.slice(0,4)+'년 '+monthLabel(m)+' 수익 PDF'}))})};
    }
    const m=/두번째|둘째|2번째|뒤쪽/.test(s)?b:a;
    return {question:m.slice(0,4)+'년 '+monthLabel(m)+' 수익 PDF',local:true};
  }
  const fixedDate=fixed.test(s)&&!range;
  const explicitSearch=(leaveCue||previousOff||usingLess)&&
    !fixedDate&&!/둘중|양일중|둘을비교|두날짜|마감|근태|언제신청했|쉬었던|쉬었어|쉬었지/.test(s)&&
    (selection||usingLess&&/날|휴무|쉴|쉬/.test(s)||range&&/다음주|이번주|다음달|이번달|평일|연속|연달아|앞으로|기간|동안|이틀|사흘|주중/.test(s));
  const refine=continuing&&!photo.test(s)&&!finance&&
    (repeat||excluding.test(s)||usingLess||/후보|아까.*추천|다시추천|새로골라|한개만|하나만|이틀|사흘|연속|연달아|다른기간/.test(s)||
    range&&!/날씨|비올|우산|기온|배치|출근|아침|출발|순번/.test(s));
  const talk=continuing&&!photo.test(s)&&!finance&&/두번|첫번|그중|후보|추천|날짜|주중|평일|주말|요일|고른|연달아/.test(s);
  const newGoal=/(?:필요한|좋겠|도와|어쩌|알아서|너라면|어떻게|걱정|나을|고민|괜찮|뭘|뭐가|시간낼|챙길|비우|쉴만|비교|왜|차이|한꺼번|같이|한번에|보고싶|나란히|얼마나|여유|골라|한눈에|둘러|살펴|추천|한가|쉬고|찾아)/.test(s);
  const broad=newGoal&&!fixedDate&&!state.active?.awaiting&&!state.picks.length&&!/기념일|생일|다음날|전날|대바|선착순|미리신청|아까|둘중|왜그래|어떤이유/.test(s);
  const multiRead=(photo.test(s)||prep.test(s)||finance)&&!leaveCue&&(newGoal||/외투|챙기|챙겨|준비|비포|애프터|맡기|돌려|전후|대조/.test(s))&&
    !/아까|승인|지난번|휴가|창열|화면열|알림|설정|명세서|일지에|추천해줄사람/.test(s);
  // Let the local planner infer an unstated goal even when there is no
  // literal "휴무". Dates and allowed data sources remain server-bound.
  const possibleSearch=!fixedDate&&!photo.test(s)&&!finance&&
    (broad&&(selection||range||!state.history.length)||range&&s.length>=5&&/날|땐|중에|동안|시간|여유/.test(s));
  if(!dateRef&&!talk&&!refine&&!comparePay&&!monthBack&&!explicitSearch&&!possibleSearch&&!multiRead)return;
  if(!continuing&&/주말/.test(s)&&!selection&&!/평일|연달아/.test(s)&&/일많이|피곤|지쳐|힘들|바빴|아프|아파/.test(s))return;
  if(fixedDate&&leaveCue&&!comparePay&&!dateRef&&!ordinalAsked)return;
  const model=await (proposed??propose(input));
  if(signal?.aborted)return;
  const operation=model?.operation;
  if(operation==='deny')return {reply:local('본인 자료만 살펴볼 수 있어요. 신청과 변경은 해당 화면에서 직접 확인해 주세요.',{uncertain:true})};
  // A single stated month without a comparison cue must not turn into
  // a comparison with the previous month based on a model guess.
  if(comparePay||monthBack||operation==='monthly'&&(finance||book)&&!photo.test(s)&&
    (words.length>1||/월별|두달|달간|달마다|달사이|전월대비/.test(s))){
    if(!book&&!words.length&&!/월별|두달|달간|달마다|달사이/.test(s))return;
    const months=getMonths(words,today,monthBack?ledger.months:null);
    if(!months)return {reply:local('비교할 달을 두 개만 골라 주세요. 예를 들면 “11월과 12월 수입 비교”처럼요.')};
    const metric=metricOf(s,model,monthBack?ledger.metric:null);
    const reply=await compareIncome({deps,uid,now,months,metric});
    if(reply.details&&/왜|이유|어째서|뭐때문|어디서|뭐가달라/.test(s))
      reply.answer+='\n'+reply.details.split('\n')[0];
    store(state,'money',{months,metric});
    return annotate(reply,'monthly',model);
  }
  const isPick=continuing&&(dateRef||operation==='candidate'&&talk);
  const drop=isPick&&excluding.test(s)&&(ordinalAsked||!range&&!/주말|평일|요일|공휴일/.test(s));
  if(isPick&&!drop&&!usingLess&&!/다시추천|다시골라|다른후보/.test(s)&&!mentionsDay(s)&&(!refine||ordinalAsked||point.test(s)&&!range&&!excluding.test(s))){
    const index=ordinalAsked?indexOf(s,days):model?.pick&&talk?model.pick-1:pickQuestion(s,days);
    const iso=days.dates[index];
    store(state,'days',iso?{...days,focus:iso}:days);
    if(!iso)return noChoice(days);
    if(/날씨|우산|강수|비가|비올|바람|바람은|기온|옷|춥|더워|비오|순번|출근|준비|몇번|출발|티오프|신청몇|신청인원/.test(s)){
      const text=question.replace(ordinal,'').replace(/그날|그때|그중|아까|후보/g,'');
      return {question:iso+' '+text,context:{intent:'work',iso},local:true};
    }
    return annotate(await explainDay(input,days,index),'candidate',model);
  }
  const plannedSearch=['find_days','save_days','refine_days'].includes(operation)&&!fixedDate&&
    (leaveCue||continuing||previousOff||possibleSearch&&!prep.test(s));
  if(explicitSearch||refine||plannedSearch){
    const prior=continuing?days.plan:undefined;
    const goal=usingLess?'save':/휴무(?:를|는)?(?:쓰|쓴|쓸|사용|내|신청)|꼭쉬|하루확보/.test(s)?'use':
      operation==='save_days'&&(!prior||leaveCue)?'save':prior?.goal||'use';
    const hints=plannedSearch?{...model,period:model.period==='keep'&&!prior?'future':model.period}:undefined;
    const rangePlan=resolveRange({question,now,prior,hints});
    if(rangePlan.error)return {reply:local(rangePlan.error,{uncertain:true})};
    const plan={...rangePlan,goal,suggestAlternative:true,checkQuota:/남은휴무|한도|잔여|휴무가남/.test(s)||!!prior?.checkQuota};
    if(drop){
      const idx=pickQuestion(s,days);
      const omit=days.dates[idx];
      if(!omit&&!/다른날|다른후보/.test(s))return noChoice(days);
      plan.excluded=[...new Set([...plan.excluded,...(omit?[omit]:days.dates)])];
    }
    const {reply,dates,values}=await recommendDays({deps,uid,now,menus,plan});
    store(state,'days',{plan,dates,values,focus:dates.length===1?dates[0]:undefined});
    return annotate(reply,goal==='save'?'save_days':'find_days',model);
  }
  if(multiRead&&!state.picks.length&&!state.active?.awaiting){
    const selected=selectReads(model,s);
    if(selected)return {selected,local:true};
  }
}
