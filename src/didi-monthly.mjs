import {won,label,month,lastOf,shift,reply,ask as clarification,bound,datePattern,settled,statedPair} from './didi-target-data.mjs';
import {validPeriod} from './didi-dates.mjs';
import {capacity} from './didi-capacity.mjs';
import {courseHistory} from './didi-course-history.mjs';

const byMonth=/월별|달별|달마다|매달|매월|개월별|각달|한달에|월마다|한달씩|달단위|월단위|다달이|달로|월로|각기간/;
const split=/나눠|나누|나눌|나눠서|배분|분배|분산|쪼개|쪼갤|분담|분할/;
const workload=/팀|라운드|탕씩|근무량|일감/;
const goal=/목표|계획|플랜|채우|채워|채울|달성|벌고싶|벌려면|벌어야|남기고싶|필요|뛰어야|짜줘|짜줄|스케줄|페이스/;
const seasonCue=/성수기|비수기|계절|겨울|한산|바빠|바쁜|바쁘|일감|일이?(?:없|적|많|늘|줄|잘안|잘되)|한가|몰아/;
const unitCue=/팀당|팀에|팀기준|한팀|1팀|탕당|라운드당|단가/;
const highCue='성수기|바빠|바쁜|바쁘|일(?:감)?이?(?:늘|많|잘되|되기시작)|많이|몰아';
const lowCue='비수기|한가|한산|일(?:감)?이?(?:줄|적|잘안|없)|잘안되|적게|가볍게';
const ratePrefix=/(?:팀당|한팀|1팀|탕당|한탕|한라운드|라운드당|단가|팀평균)(?:은|는|에|당|기준|금액|평균|약|을|이|한|으로|씩)*$/;
const ratioCue=/절반|반만|반으로|반정도|반씩|(-?\d+(?:\.\d+)?)\s*(?:%|퍼센트|프로)/;
const capsPattern=/(?:(20\d\d년|내년|올해))?(\d{1,2})월(?:은|을|는|엔|에는|만|에|의|목표는|최대|딱|한)*?(?:(제외|빼|쉬고|쉬자|쉬면|건너뛰|빼고|다시넣|다시포함|제한해제)|(\d+)팀(?:만|까지|이하|이내|한도|으로제한|으로고정))/g;
const dailyTeams=/하루(?:에|는|당)?(?:최대|평균)?([한두세123])팀/;
const includePast=/올해(?:의)?(?:수입|번돈|누적|정산)(?:액|수입|금액)?(?:까지|도|을|은)?(?:포함|반영|빼|차감)|지금까지번(?:돈|금액)(?:도|을)?(?:빼|차감|반영)/;
const range=/부터|까지|[~～]|개월|상반기|하반기/;
const compact=q=>q.replace(/\s/g,'').replace(/[!?…]+$/,'');
const monthNum=d=>Number(d.slice(5,7));
const endOf=(d)=>d.length===7?lastOf(d):d;
const shortMonth=d=>monthNum(d)+'월';

// First resolve the role of each quantity. A unit price must never replace
// the outstanding goal, and a stated cumulative total isn't another target.
function quantities(question,hits,prior){
  let shape='',i=0,rate;
  const sums=[];
  for(const hit of hits){
    const left=compact(question.slice(0,hit.start)),right=compact(question.slice(hit.end));
    if(!Number.isSafeInteger(hit.value)||hit.value<=0)return {error:'금액을 원 단위로 다시 알려 주실래요?'};
    const unit=ratePrefix.test(left)||prior?.monthly?.awaitRate&&hits.length===1&&!goal.test(compact(question))||
      /^(?:씩)?(?:짜리|이|을|으로)?(?:한팀|팀당|단가)/.test(right)&&!goal.test(left);
    if(unit){
      if(rate)return {error:'한 팀에 얼마로 계산할까요?'};
      rate=hit.value;
    }else sums.push(hit);
    shape+=question.slice(i,hit.start)+(unit?'@':'#');
    i=hit.end;
  }
  shape=compact(shape+question.slice(i));
  shape=shape.replace(/((?:\d{1,2}월(?:이랑|하고|과|랑|,|·))+)(\d{1,2}월)(?:은|는|을|엔)?(제외|빼|쉬고|다시넣|다시포함)/g,
    (_,list,last,verb)=>[...list.matchAll(/\d+월/g)].map(m=>m[0]+verb).join('')+last+verb);
  const limits=[...shape.matchAll(capsPattern)];
  const daily=shape.match(dailyTeams);
  const perDay=daily&&({한:1,두:2,세:3}[daily[1]]??Number(daily[1]));
  shape=shape.replace(capsPattern,'월제약').replace(dailyTeams,'하루기준')
    .replace(/(\d+)(?:회|번)?라운드/g,'$1팀');
  const pair=statedPair(question,sums);
  if(sums.length>1&&!pair)return {error:'팀당 금액과 전체 목표액을 구분해 말씀해 주실래요?'};
  const teams=[...shape.matchAll(/(?<![\d.,])(\d+)팀(?!당|에|기준|으로계산한)/g)];
  if(teams.length>1||teams.length&&/(?:월|달|하루|매일|일)마다?\d+팀|(?:매달|매월|한달에|하루에|월)\d+팀|\d+팀씩/.test(shape))
    return {error:'남은 기간에 채울 전체 팀 수는 몇 팀인가요?'};
  const teamGoal=teams.length?Number(teams[0][1]):undefined;
  if(teamGoal!==undefined&&(!Number.isSafeInteger(teamGoal)||!teamGoal||sums.length))
    return {error:'전체 목표를 금액이나 팀 수 중 하나로 알려 주실래요?'};
  if(/(?:매달|매월|한달에|하루에|월평균)(?:약|최소|한)?#/.test(shape))
    return {error:'그 금액은 한 달 목표인가요, 기간 전체 목표인가요?'};
  const paid=!pair&&sums.length&&prior?.amount&&(/벌었|모았|누적|지금까지.*#/.test(shape)||
    prior.awaitPaid&&!goal.test(shape)&&!range.test(shape));
  return {shape,rate,teamGoal,limits,perDay,amount:paid?undefined:pair?.target.value??sums[0]?.value,
    earned:paid?sums[0].value:pair?.earned};
}

// A season is a recurring month boundary, independent of the future work
// window and the accounting period. Resolve nearby modifiers in either order.
function seasonalRole(before,after){
  const near=cue=>new RegExp('(?:'+cue+')(?:인|가|는|은|시작|이|로|을|를|이라|라|에는|인건|시작하는)*$').test(before)||
    new RegExp('^(?:말|부터|까지|쯤|이후|이|은|는|에|엔|로|가|이라|다시|좀|일이|보통|슬슬|본격적으로|더|확|한창)*(?:'+cue+')').test(after);
  return near(highCue)?'peak':near(lowCue)?'low':null;
}

function schedule(shape,today,prior,event){
  const previous=prior?.monthly;
  let season=previous?.season&&{...previous.season};
  const even=/균등|고르게|똑같이|동일하게|같은비율|골고루/.test(shape);
  const ratio=shape.match(ratioCue);
  const seasonFields={};
  let s=shape.replace(ratioCue,'비율').replace(/지금까지/g,'').replace(/까진/g,'까지는').replace(/([0-9]+)월?([~～])(?=\d+월)/g,'$1월~')
    .replace(/(\d{1,2})월?[,·](?=\d{1,2}월)/g,'$1월~')
    .replace(/상반기/g,'1월~6월').replace(/하반기/g,'7월~12월');
  // A specified lower-load interval can cover only part of the plan.
  if(ratio||seasonCue.test(s))s=s.replace(/(\d{1,2})월(?:~|부터)(\d{1,2})월(?:까지)?(?:은|는|엔|만|에는|동안)*(?=(?:성수기(?:의|대비)|평소의?|비수기|일이적|한가|잘안되|비율))/g,
    (v,a,b,index)=>{
      if(/년$/.test(s.slice(0,index))||!prior&&!/월.*(?:까지|~)/.test(s.slice(0,index)+s.slice(index+v.length)))return v;
      if(!/비수기|겨울|한가|적|잘안|비율/.test(s.slice(index+v.length,index+v.length+14)))return v;
      seasonFields.low=+a;
      seasonFields.peak=+b===12?1:+b+1;
      return '비수기조건';
    });
  const terms=[...s.matchAll(datePattern)];
  const starts=[],ends=[];
  let focus;
  for(const [i,m] of terms.entries()){
    const word=m[0],a=s.slice((terms[i-1]?.index??0)+(terms[i-1]?.[0].length??0),m.index);
    const b=s.slice(m.index+word.length,terms[i+1]?.index);
    const num=word.match(/(\d+)월/);
    const endsRange=a==='~'||/^까지/.test(b)&&starts.length===1&&
      (!/(?:까지는|까지만)/.test(b)||/감안|고려|반영|계획|목표/.test(b));
    const role=num&&!endsRange&&seasonalRole(a,b);
    if(role){
      const key=/^까지/.test(b)?(role==='peak'?'low':'peak'):role;
      const val=/^까지/.test(b)&&+num[1]<=12?+num[1]%12+1:+num[1];
      if(seasonFields[key]&&seasonFields[key]!==val)return {error:'성수기가 시작되는 달을 한 번만 알려 주실래요?'};
      seasonFields[key]=val;
    }else if(previous&&num&&/^(?:만|은|는|에는|엔)(?:다시|어때|몇팀|얼마|보여|따로|자세히|알려|$)/.test(b)){
      focus=+num[1];
    }else if(/^(?:부터|에서|~|시작)/.test(b)||/시작(?:은|을|이|월은)?$/.test(a)||/^(?:오늘|내일|다음달|이번달)$/.test(word)&&!/^까지/.test(b))starts.push(word);
    else ends.push(word);
  }
  if(starts.length>1||ends.length>1)return {error:'계획 기간과 계절이 바뀌는 달이 겹쳐요. 몇 월부터 몇 월까지로 나눌까요?'};
  const seasonal=seasonCue.test(s)||Object.keys(seasonFields).length||ratio;
  if(even)season=undefined;
  else if(seasonal){
    season={peak:3,...season,...seasonFields};
    if(/(?:겨울|비수기)(?:철|엔|에|에는|은|는|를|을|아예|다|전부)*(?:쉬|빼|제외|0팀|안뛰|일안)/.test(s))season.ratio=0;
    if(ratio){
      if(unitCue.test(shape)&&!seasonCue.test(shape))return {error:'팀당 금액은 원 단위로 알려 주실래요? 지금까지 정한 목표는 그대로 둘게요.'};
      const n=ratio[1]?Number(ratio[1])/100:0.5;
      if(n<0||n>1||ratioCue.test(s)||/(?:더많|늘려|늘리|증가|추가|인상)/.test(s))
        return {error:'비수기에 성수기의 몇 %를 목표로 할까요?'};
      season.ratio=/비율(?:만큼|만|정도)?(?:더)?(?:적게|덜|줄여|줄이|감소|낮게)/.test(s)?1-n:n;
    }
    if(![season.peak,season.low??12].every(n=>n>=1&&n<=12)||season.peak===(season.low??12))
      return {error:'비수기와 성수기가 각각 몇 월에 시작하나요?'};
  }
  const tomorrow=shift(today,1);
  let start=previous?.start??(prior?.from>today?prior.from:tomorrow);
  let until=prior?.until;
  const startWord=starts[0],endWord=ends[0];
  if(startWord){
    // For a plan, unqualified months point forward, unlike a ledger query.
    start=bound(startWord,today,'end');
    if(!start)return {error:'시작하는 달을 달력에서 확인하기 어려워요. 언제부터 볼까요?'};
    if(start.length===7)start+='-01';
    if(start<today&&start.slice(0,7)===today.slice(0,7))start=tomorrow;
  }
  if(endWord){
    until=bound(endWord,today,'end',prior?.until);
    if(!until)return {error:'마지막 달을 확인하기 어려워요. 언제까지로 볼까요?'};
    if(/^\d+월/.test(endWord)&&endOf(until)<start){
      const y=+start.slice(0,4)+(monthNum(until)<monthNum(start)?1:0);
      until=y+until.slice(4);
    }
  }
  if(!startWord&&!previous?.start&&!(prior?.from>today)&&until&&+until.slice(0,4)===+today.slice(0,4)+1&&
    !/오늘|지금부터|앞으로|남은달|다음달/.test(s))start=until.slice(0,4)+'-01-01';
  const length=s.match(/(\d+)(?:개월|달간)/);
  if(length&&!endWord){
    if(!+length[1]||+length[1]>24)return {error:'한 번에 1~24개월로 나눌 수 있어요. 몇 개월로 잡을까요?'};
    until=month(start,+length[1]-1);
  }
  if(!validPeriod(start)||start<today||until&&(!validPeriod(until)||endOf(until)<start))
    return {error:'시작보다 늦은 목표 시점이 필요해요. 언제까지로 볼까요?'};
  if(until&&until.slice(0,7)>month(start,23))return {error:'월별 계획은 최대 24개월까지 볼 수 있어요. 어느 기간으로 잡을까요?'};
  if(focus&&until){
    const hits=Array.from({length:24},(_,i)=>month(start,i)).filter(m=>m<=until.slice(0,7)&&monthNum(m)===focus);
    if(hits.length!==1)return {error:'계획 기간에서 어느 달을 볼지 연도와 월로 알려 주실래요?'};
  }
  return {start,until,season,even:even||!seasonal&&previous?.even,focus,explicitStart:!!startWord,
    unknown:endWord?event&&until.length===7:prior?.unknown||event};
}
// A single missing-argument question keeps the other constraints in the
// server's room. Do not put results, personal records, or text into state.
function missing(plan){
  const {monthly:{start,season,teamGoal},amount,until}=plan;
  const scope=shortMonth(start)+'부터 계획을 짜 볼게요.'+(season?' '+season.peak+'월부터 바빠지는 것도 반영할게요.':'');
  if(!amount&&!teamGoal)return scope+'\n'+(until?'':'언제까지 ')+'얼마가 목표세요? 총 팀 수로 말씀해 주셔도 돼요.';
  if(!until)return scope+' 몇 월까지로 잡을까요?';
}

// Match a monthly exception to exactly one month of this plan. If a
// revised window moves, never carry an old January into a different year.
function monthCaps(start,until,previous,limits,today){
  const months=[];
  for(let n=0;n<24;n++){
    const ym=month(start,n);
    if(until&&ym>until.slice(0,7))break;
    months.push(ym);
  }
  const caps=Object.fromEntries(Object.entries(previous??{}).filter(([ym])=>months.includes(ym)));
  for(const [,y,m,verb,n] of limits){
    const year=y==='내년'?+today.slice(0,4)+1:y==='올해'?+today.slice(0,4):parseInt(y,10);
    const matches=months.filter(ym=>monthNum(ym)===+m&&(!y||+ym.slice(0,4)===year));
    if(!matches.length||matches.length>1&&until)return {error:'제한할 달을 계획 기간 안에서 연도와 함께 알려 주실래요?'};
    if(/다시넣|다시포함|해제/.test(verb))delete caps[matches[0]];
    else caps[matches[0]]=Number(n??0);
  }
  return {caps};
}

function present(plan,totals,left,result,today){
  const {monthly:{start,season,focus,teamGoal},until,amount,tip,net}=plan;
  const {rows,total,source,rate,rateSource,warning,illustrative}=result;
  const from=label(start.slice(8)==='01'?start.slice(0,7):start);
  const intro=teamGoal?'총 '+total+'팀'+(result.amount==null?'을 달마다 나눠 봤어요.':'이면 약 '+won(result.amount)+'이에요.'):
    (totals.fresh?shortMonth(start)+'부터 새로 ':totals.manual?'말씀하신 누적을 뺀 ':'정산액을 뺀 ')+won(left)+
      (totals.fresh?'을 벌려면':'을 채우려면')+' 약 '+total+'팀이 필요해요.';
  const pace=plan.monthly.perDay;
  const countDays=pace&&rows.reduce((sum,row)=>sum+Math.ceil(row.teams/pace),0);
  const window=from+' ~ '+label(until)+(plan.unknown?' (월 전체 가정)':'')+' 목표';
  const info=season?(illustrative?season.peak+'월부터 더 뛰도록 비수기 목표를 성수기의 절반으로 잡은 예시예요.':
    season.ratio!=null?'비수기 목표는 성수기의 '+Number((season.ratio*100).toFixed(2))+'%로 잡았어요.':''):'';
  const observed=rows.some(r=>r.expected!==undefined);
  const line=r=>(rows[0].month.slice(0,4)!==rows.at(-1).month.slice(0,4)?r.month.slice(0,4)+'년 ':'')+
    shortMonth(r.month)+' '+r.teams+'팀'+(r.cap===0?' (제외)':r.cap?' (최대 '+r.cap+'팀)':'')+
    (pace?' · '+Math.ceil(r.teams/pace)+'일':'')+(r.amount==null?'':' · '+won(r.amount))+
    (r.expected==null?'':' · 예상 '+r.expected+'팀'+(r.expected<r.teams?' ('+(r.teams-r.expected)+'팀 부족)':''));
  const picked=focus&&rows.filter(r=>monthNum(r.month)===focus);
  const visible=picked?.length===1?picked:rows;
  const long=visible.length>12;
  const basis=teamGoal?'':(totals.fresh?'이 기간에 새로 버는 목표 '+won(amount)+'이에요.':
    '목표 '+won(amount)+'에서 '+(totals.manual?'말씀하신 누적액':label(plan.from)+'부터 오늘까지의 정산액')+' '+won(totals.earned)+'을 뺐어요.');
  const explanation=[
    basis,rate?'팀당 약 '+won(rate)+'으로 계산했어요. '+rateSource:rateSource,
    amount?'팀 단위로 올림한 합계는 '+won(result.amount)+'이에요.':'',
    amount&&!totals.fresh&&!totals.manual?'누적 기준은 '+(tip?'팁 포함':'팁 제외')+(net?', 지출 차감':'')+'이에요.':'',
    season?season.peak+'월부터 성수기, '+(season.low??12)+'월부터 비수기로 잡았어요.':'',
    source,observed?'예상은 개인 기록이 있는 달만 표시했어요. 실제 배치에 따라 달라져요.':'',
    plan.unknown?'신고일 등 실제 기한은 확인하지 않아 목표 달 전체로 나눴어요.':'',
    season&&rows.some(r=>r.expected==null)?courseHistory(rows,today):''
  ].filter(Boolean);
  const followups=[];
  if(amount&&!totals.manual&&start>today)followups.push(totals.fresh?
    {label:'올해 누적 빼기',question:'올해 누적도 빼고 다시 계산해 줘'}:
    {label:shortMonth(start)+'부터 새로',question:'이 기간에 새로 벌 목표로 다시 계산해 줘'});
  if(season)followups.push({label:'고르게 나누기',question:'이 목표를 월별로 고르게 나눠 줘'});
  if(!plan.monthly.rate&&amount&&!totals.manual)followups.push(tip?{label:'팁 빼고 계산',question:'팁은 빼고 다시 계산해 줘'}:
    {label:'팁 넣고 계산',question:'팁도 포함해서 다시 계산해 줘'});
  if(visible!==rows)followups.push({label:'전체 기간 보기',question:'월별 목표 전체를 다시 보여 줘'});
  const unit=rate?'팀당 약 '+won(rate)+(plan.monthly.rate?' 가정':(tip?' · 팁 포함':' · 팁 제외')+(net?' · 지출 차감':'')):'';
  const days=pace?'하루 '+pace+'팀씩 월별 목표를 채우려면 최소 '+countDays+'일이에요.':'';
  const note=[warning,!observed?'개인 기록이 적어 실제로 몇 팀을 뛸지는 아직 예상하기 어려워요.':''].filter(Boolean).join('\n');
  // The fallback and the chart share one computation. Do not copy journal
  // records, ledger rows, question text or the visual into conversation state.
  const visual=visible.length<2?undefined:{
    kind:'workload',period:window,summary:intro,unit,days,assumption:info,note,
    total,amount:result.amount,
    rows:visible.map(({month,teams,amount,expected,cap})=>({month,teams,amount,
      ...(expected==null?{}:{expected}),...(cap==null?{}:{cap}),...(pace?{days:Math.ceil(teams/pace)}:{})}))
  };
  const details=[...explanation,long||visible!==rows?rows.map(line).join('\n'):''].filter(Boolean).join('\n');
  return reply([intro,unit,days,window,info,long?'달별 팀 수와 금액은 자세히 보기에 정리했어요.':visible.map(line).join('\n'),note].filter(Boolean).join('\n'),
    {details,detailsLabel:'자세히 보기',followups,...(visual?{visual}:{})});
}

export async function monthlyTurn(input){
  const {question,prior,hits,state,today,deps,uid,correction,reset,tax,event}=input;
  const s=compact(question),previous=prior?.monthly;
  if(/세금얼마|저축|적금|저금|예금|모으고싶|실제신고|신고기한이|등록|변경해줘|입금|저장|신청|결제|환불|삭제|비교|어제|지난달|지난주|작년.*얼마벌었|기록보지마|쓰지마|기온|몇도|우산|옷차림|준비물|몇시|출발|배치표/.test(s))return;
  const monthly=byMonth.test(s),units=workload.test(s),allocation=split.test(s),seasonal=seasonCue.test(s);
  const topic=goal.test(s)||/수입|수익|벌|근무|일하|뛰/.test(s);
  const count=units&&/몇팀|팀수|팀씩|\d+팀|몇탕|라운드|근무량/.test(s);
  const active=previous&&(correction||reset||tax||includePast.test(s)||input.tip!=null||input.net!=null||seasonal||ratioCue.test(s)||
    unitCue.test(s)||dailyTeams.test(s)||/월(?:은|을|엔|에는|만|에)?(?:제외|빼|쉬|다시넣|다시포함|제한해제)|고르게|균등|다시계산|목표|다시보여|재계산|계획|몇팀|\d+팀|\d+(?:회|번)?라운드/.test(s)||
    /\d+월(?:부터|까지|만|말|은|로|$)|(?:달|일|년)까지|평균으로|단가초기화/.test(s)||hits.length);
  const askPlan=(monthly||allocation||seasonal||range.test(s)&&count)&&
    (goal.test(s)||count&&(topic||prior||monthly||seasonal||allocation)||prior||allocation&&hits.length)&&
    (units||seasonal||allocation||/월별|달별|달마다/.test(s)&&/계획|목표|짜|정리/.test(s));
  // Reuse the local typed planner for ambiguous future allocation language.
  // Neither the model nor client context can set a date, price or balance.
  let model;
  if(!askPlan&&!active){
    if(!hits.length||!(monthly||seasonal||units)||!topic||/매달|월평균|한달에|얼마씩/.test(s))return;
    model=await input.propose();
    if(model?.operation!=='income_target'||!range.test(s))return;
  }
  const ask=answer=>({reply:clarification(answer)});
  if(prior)state.keep=true;
  if(tax)return ask('세후 금액은 정산표로 확인할 수 없어요. 기록된 수입과 지출로 계산해 드릴게요.');
  const q=quantities(question,hits,prior);
  if(q.error)return ask(q.error);
  const {shape,amount,teamGoal,earned}=q;
  const renew=/새목표|새로운목표|다른목표|새계획|다른계획/.test(shape)||
    (amount||teamGoal)&&prior?.amount&&/부터.*까지|[~～]/.test(shape)&&!seasonal&&!/그럼|아까|다시|바꿔|정정/.test(shape);
  const base=renew?undefined:prior;
  const window=schedule(shape.replace(includePast,''),today,base,event);
  if(window.error)return ask(window.error);
  const {start,until,unknown,season,even,focus}=window;
  if(!season&&ratioCue.test(shape)&&!/균등|똑같이|고르게/.test(shape))return ask('비율을 적용할 기간을 알려 주실래요?');
  const limits=monthCaps(start,until,base?.monthly?.caps,q.limits,today);
  if(limits.error)return ask(limits.error);
  // A new window never imports the previous year's income implicitly.
  // A follow-up asking to split an existing balance keeps its accounting period.
  const fresh=reset||/추가로|새로|기존.*빼고/.test(s)||
    !base?.amount&&earned==null&&(window.explicitStart||start.slice(0,4)>today.slice(0,4));
  const net=input.net??base?.net??false,tip=input.tip??base?.tip??true;
  const rate=q.rate??(/평균으로|정산표기준|단가초기화/.test(s)?undefined:base?.monthly?.rate);
  const jan=today.slice(0,4)+'-01-01';
  const plan={from:includePast.test(s)?jan:fresh?start:base?.from??jan,until,unknown,
    amount:teamGoal?undefined:amount??base?.amount,tip,net,
    monthly:{start,season,even,focus,rate,caps:limits.caps,perDay:q.perDay??base?.monthly?.perDay,
      teamGoal:amount?undefined:teamGoal??base?.monthly?.teamGoal}};
  if(earned!=null)plan.stated=earned;
  else if(base?.stated!=null&&plan.from===base.from&&tip===base.tip&&net===base.net&&!/정산표|다시조회|앱기준/.test(s))
    plan.stated=base.stated;
  const save=reply=>{
    state.keep=true;state.agentTurn=true;
    state.agent={...state.agent,current:'target',target:plan};
    return {reply,model};
  };
  const questionLeft=missing(plan);
  if(questionLeft)return save(clarification(questionLeft));
  let snapshot;
  try{snapshot=await deps.ledger.summary({},uid);}catch{/* Preserve the goal for retry. */}
  if(!Array.isArray(snapshot?.rows))return save(clarification('정산표를 읽지 못했어요. 잠시 뒤에 다시 계산해 볼게요.'));
  let totals,left;
  if(plan.amount){
    totals=plan.stated==null?settled(snapshot,plan.from,today,plan):{manual:true,earned:plan.stated};
    if(!totals)return save(clarification('정산표 합계를 확인하지 못했어요. 잠시 뒤에 다시 계산해 볼게요.'));
    if(totals.empty){
      plan.awaitPaid=true;
      return save(clarification('정산표에 확정 수입이 없어요. 지금까지 번 금액을 알려 주시거나 “새로 시작”이라고 해 주세요.'));
    }
    left=Math.max(0,plan.amount-totals.earned);
    if(!left)return save(reply('누적 수입으로 목표 '+won(plan.amount)+'을 이미 채우셨어요! 더 채워야 할 팀은 없어요.',
      {followups:[{label:shortMonth(start)+'부터 새로',question:'이 기간에 새로 벌 목표로 다시 계산해 줘'}]}));
  }
  const result=capacity({snapshot,start,end:endOf(until),today,left,tip,net,season,even,rate,caps:limits.caps,teamGoal:plan.monthly.teamGoal});
  if(result.needRate)plan.monthly.awaitRate=true;
  if(result.error)return prior&&q.limits.length?ask(result.error):save(clarification(result.error));
  return save(present(plan,totals,left,result,today));
}
