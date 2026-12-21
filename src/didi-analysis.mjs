import {catalog} from './didi-catalog.mjs';
import {periodOf,validPeriod} from './didi-dates.mjs';
import {monthlyHistory} from './didi-history.mjs';
import {ask,reply,label,month,won} from './didi-target-data.mjs';
import {explainMonth} from './didi-income-reasons.mjs';
import {parseScenario,scenarioTurn} from './didi-scenario.mjs';

// Server-owned operations only. A selector supplies a month, never a value to
// add to a settlement. Multiple requested outputs share the selected month.
const registry=new Map(catalog.map(x=>[x.id,x]));
const requires={
  rank:['pay'],explain:['pay','journal'],calendar:['journal'],
  settle:['pay'],simulate:['pay','goal'],rate:['pay']
};
const monthOK=m=>validPeriod(m)&&m.length===7;
const monthTokens=/(?<!\d)(?:(?:20\d\d년|작년|지난해|금년|올해|내년)?\d{1,2}월|20\d\d-\d\d|이번달|지난달|저번달|이달|전월|금월|다음달)/g;
const money=/수입|수익|정산|소득|캐디피|팁|목표|번돈|벌[어었고려지까]|많이번|적게번|얼마벌|원씩|순익|지출|경비|쓴돈|매출/;
const unrelated=/카트|사진|골프채|클럽|근무표|신청|대바|명단|누구|타인|다른사람|다른회원|연락처|신고|세금|수정|등록|입력|저장|전송|공유|삭제|제출|취소|설정|기록해|예약|날씨|강수|순번|배치|출발|일지메모|pdf|출력|발급|영수증|내일|어제|이번주|지난주|요일|주말|평일|특정일|(?:보|읽|주|알리|계산하|말하|조회하)지(?:는)?(?:마|말)|(?:보|읽|계산하)지않|기억하지|잊어/;
const why=/왜|원인|이유|까닭|어째서|요인|무슨일|분석해|어쩌다|때문|(?:지출|팁|캐디피|근무일|팀수).{0,8}(?:아서|어서|라서|해서|려서).*(?:낮|높|적|줄|늘|많|걸까)/;
const attendance=/휴무|휴가|병가|스페어|근무일수|근무한날|며칠일했|며칠이나일했|며칠근무|일한날|마친근무/;
const rankNeed=/가장|제일|최고|최저|최대|최소|꼴찌|일등|1등|베스트|바닥/;
const actual=/실제|가정말고|원래|확정|모의계산말고/;
const daily=/하루(?:에|당|평균)|일당|일평균|근무일당|일한날(?:로|기준)/;
const byTeam=/한팀(?:당|에|평균)|팀당|팀별평균/;
const onlyMonth=/^(?:그럼|그렇다면|그러면|이번엔|그런데|근데|아니|그리고|같은조건으로|은|는|이요|도|만|엔|에는|요|어때|다시|보여줘|알려줘|기준으로)*$/;
function scope(previous,today){
  if(!previous)return {};
  if(!previous.count)return previous;
  const until=month(today,previous.includeCurrent?0:-1);
  return {...previous,from:month(until,1-previous.count),until};
}
function resolveRef(ref,today,prev){
  const cur=today.slice(0,7);
  let m=periodOf(ref,today);
  if(!monthOK(m))return {error:'어느 달인지 확인해 주세요. 1월부터 12월까지 볼 수 있어요.'};
  if(/^\d+월$/.test(ref)){
    const choices=[];
    if(prev.from&&prev.until)for(let y=+prev.from.slice(0,4);y<=+prev.until.slice(0,4);y++){
      const candidate=y+m.slice(4);
      if(candidate>=prev.from&&candidate<=prev.until)choices.push(candidate);
    }
    if(choices.length>1)return {error:'그래프에 '+ref+'이 여러 번 있어요. 몇 년 기록을 살펴볼까요?',suffix:m.slice(4)};
    m=choices[0]??(m>cur?month(m,-12):m);
  }
  return m<=cur?{focus:m}:{error:'아직 오지 않은 달이라 확정된 정산 내역이 없어요.'};
}
function metricFor(s,prior){
  if(/순수익|순이익|순익|실수입|순수입|실수익|(?:경비|지출|쓴돈)(?:까지|을|도|은)?(?:차감|제외|제하|빼|뺀|떼)/.test(s))return 'net';
  if(/지출|경비|쓴돈|썼/.test(s))return 'expenses';
  if(/총수입|총수익|수입|수익|번돈|캐디피|벌|소득/.test(s))return 'income';
  return prior??'income';
}
function remembered(a){
  if(!a||!['days','teams'].includes(a.unit)||!['add','remove','set'].includes(a.op)||
     !Number.isInteger(a.count)||a.count<0||a.count>93||
     Object.keys(a).some(k=>!['unit','op','count','metric','tip'].includes(k)))return;
  return {unit:a.unit,op:a.op,count:a.count};
}
// Only create plans for explicit operations or a follow-up with an anchor
// in this room. Never promote an unverified browser period to an anchor.
export function analysisPlan({question,s,today,previous,last}){
  if(!s||unrelated.test(s)||/그날|일별|주별|연도별|월별계획|상반기|하반기|분기|신청자/.test(s))return;
  // A corrected month shadows its earlier value. Don't stringify or
  // reparse the rest of the message (a rate might contain a decimal).
  s=s.replace(/(?:20\d\d년|올해|작년)?\d{1,2}월(?:이?아니라|말고|말구)(?=(?:20\d\d년|올해|작년)?\d{1,2}월)/g,'');
  const old=scope(previous,today);
  const single=last?.kind==='money'&&monthOK(last.date)?last.date:undefined;
  const anchored=previous||single, prior=old.focus??single;
  const finance=money.test(s),refs=s.match(monthTokens)??[];
  const tail=s.replace(monthTokens,'');
  const bare=refs.length===1&&onlyMonth.test(tail);
  const noTip=/팁(?:을|은|만|도)?(?:없이|빼|뺀|제외|말고)|캐디피만/.test(s);
  const plusTip=/팁(?:을|은|도|까지)?(?:다시|같이)?(?:포함|넣|합쳐|더해|빼지|제외하지)/.test(s);
  const undo=actual.test(s);
  const resume=!undo&&old.whatIf&&(bare||/같은조건|같은가정|그대로|가정은유지/.test(s)||
    (noTip||plusTip)&&!attendance.test(s)&&!/왜|월별|추이/.test(s));
  let assumption=parseScenario(question)??(resume?old.whatIf:null);
  const pending=old.pendingSim;
  if(!assumption&&pending&&(bare||/^(?:그럼)?(?:20\d\d년|올해|작년)(?:이요|요|으로)?$/.test(s)))assumption=pending;
  if(assumption&&!(finance||anchored||/얼마|벌|달성/.test(s)))return;
  const ranking=rankNeed.test(s)&&/달|월|때|언제|그중|시기/.test(s)&&
    !/최소한|최소\d|최대\d|상위|하위|몇개|몇달|두달|세달/.test(s);
  const rank=ranking&&(/낮|적[은었게지어냐던]|최저|최소|못벌|덜번|바닥|꼴찌/.test(s)?'min':
    /높|많|최대|최고|일등|1등|잘번|잘벌/.test(s)?'max':undefined);
  const reason=why.test(s)&&!/(?:병가|휴가|휴무)(?:의|를|는|가)?(?:사유|이유|신청)|무슨병|질병|아팠|진단|증상|건강/.test(s);
  const rate=(daily.test(s)||byTeam.test(s))&&!assumption&&/평균|얼마|몇원|단가/.test(s);
  const cal=attendance.test(s)&&!/쉴까|쉬려|추천|병명|진단|무슨병|증상|사유|아팠|신청|계획|확률/.test(s)
    &&/며칠|몇일|일수|기록|많았|얼마나|알려|보여|횟수|확인|였어|있었|얼마|(?:휴무|병가|휴가|스페어)(?:는|은|도)?$/.test(s);
  const calOnly=cal&&!finance&&!rank&&!assumption;
  const settle=!!prior&&!!previous&&!rank&&!assumption&&!reason&&!rate&&!cal&&
    (undo||/그달|그때|해당월|그럼|그러면/.test(s)||refs.length===1||old.whatIf)&&
    (finance||undo)&&!/목표|추이|월별|그래프|표로|비교|씩|언제|얼마나더|대비|차이|부터|까지|만약|라면|했다면|했으면|모의|예상|예측|항목|내역|상세|팀|단가|바꿔|부별/.test(s);
  const reasonWithScope=(rank||old.ranked||old.whatIf||old.analysis||single||/아서|어서|라서|해서|려서/.test(s))&&reason&&
    (finance||/왜|그렇|줄|증가|저조|적어|많|차이|이유|원인/.test(s));
  if(!assumption&&!rate&&!rank&&!settle&&!cal&&!reasonWithScope)return;
  if(!assumption&&(!finance&&!anchored&&!cal||/미래|예상|예측|목표|달성|앞으로|계획|받으려|벌려|몇팀더|휴무쓸|생각중/.test(s)))return;
  if(!finance&&!anchored&&!refs.length)return;
  if(!assumption&&(/\d+일|오늘|일전|주전|최근|직전|(?:지난|이전)\d+개월|부터|까지|20\d\d-\d\d-\d\d|이번해/.test(s.replace(/팁까지/g,''))))return;
  if(refs.length>1||rank&&refs.length||/비교|대비|보다|먼저|특근|수당|휴장|주유|주차|식대|톨비|[123]부/.test(s)&&!assumption)return;
  if(!assumption&&/명단|대상자|부별|변경|경기과|목록|부탁하지|전반|진단|아팠|질병|증상|주간|작년동기|평균보다/.test(s))return;
  if(!assumption&&/팁/.test(s)&&!noTip&&!plusTip||!assumption&&noTip&&plusTip)return;
  if(assumption?.error)return {error:assumption.error};
  const metric=assumption?.metric??metricFor(s,old.metric??(last?.ctx?.intent==='costs'?'expenses':last?.ctx?.options?.exp?'net':undefined));
  const tip=assumption?.tip??(plusTip?true:noTip?false:old.tip??last?.ctx?.options?.tip??true);
  if(assumption&&metric==='expenses')return {error:'근무량에 따른 수입을 볼까요, 지출을 뺀 순수익을 볼까요?'};
  const current=today.slice(0,7);
  const year=s.match(/20\d\d년|작년|지난해|올해|금년/)?.[0];
  const fullYear=year&&periodOf(year,today);
  const resolved=refs.length?resolveRef(refs[0],today,old):{};
  let focus=resolved.focus??(rank?undefined:prior);
  if(year&&!refs.length&&!rank){
    if(pending&&old.suffix&&fullYear?.length===4)focus=fullYear+old.suffix;
    else return;
  }
  if(!focus&&!rank||resolved.error){
    if(!assumption&&!resolved.error)return;
    return {error:resolved.error??'어느 달의 실적으로 계산해 볼까요?',pendingSim:remembered(assumption),suffix:resolved.suffix,metric,tip};
  }
  if(focus&&(!monthOK(focus)||focus>current))return {error:'이미 정산된 달을 기준으로 계산할 수 있어요.'};
  let {from,until}=old;
  if(rank&&(!from||fullYear)){
    const y=fullYear??current.slice(0,4);
    from=y+'-01';until=y===current.slice(0,4)?current:y+'-12';
    if(/지금까지|전체|역대|처음부터|그동안/.test(s)&&!year)from='2000-01';
  }
  if(!rank&&(!from||focus<from||focus>until)){
    from=focus.slice(0,4)+'-01';until=focus.slice(0,4)===current.slice(0,4)?current:focus.slice(0,4)+'-12';
  }
  if(!monthOK(from)||!monthOK(until)||until>current||until<from)return;
  const steps=[];
  if(rank)steps.push('rank');
  if(reason&&!calOnly)steps.push('explain');
  if(cal&&(!reason||calOnly))steps.push('calendar');
  if(settle||cal&&finance&&!assumption&&!reason&&!rate&&!rank)steps.push('settle');
  if(rate)steps.push('rate');
  if(assumption)steps.push('simulate');
  if(!steps.length)return;
  const tools=[...new Set(steps.flatMap(k=>requires[k]).concat(metric==='net'?['net']:metric==='expenses'?['costs']:[]))];
  if(tools.length>7||!tools.every(k=>registry.has(k)))return;
  return {steps,tools,metric,tip,from,until,focus,rank,assumption,unit:byTeam.test(s)?'teams':'days'};
}

const title={income:'총수입',net:'순수익',expenses:'지출'};
async function readHistory({deps,uid,today},plan){
  try{
    const snapshot=await deps.ledger.summary({},uid);
    const data=monthlyHistory(snapshot,{...plan,today});
    if(!data.error)return {...data,snapshot};
  }catch{}
}
function rateReply(snapshot,plan,amount,today){
  const {focus,metric,tip,unit}=plan;
  const rows=snapshot.rows.filter(r=>r.date.startsWith(focus+'-')&&r.date<=today&&(r.revenue||r.tip||r.parts?.length));
  const teams=unit==='teams';
  if(new Set(rows.map(r=>r.date)).size!==rows.length||!rows.length||!Number.isSafeInteger(amount)||
    teams&&rows.some(r=>!Array.isArray(r.parts)||!r.parts.length||r.parts.some(p=>!/^[123]$/.test(String(p)))||
      new Set(r.parts.map(String)).size!==r.parts.length))
    return ask(label(focus)+'에 정산된 '+(teams?'팀 수':'근무일 수')+'를 정확히 확인하지 못했어요.');
  const n=teams?rows.reduce((v,r)=>v+r.parts.length,0):rows.length;
  return reply(label(focus)+' '+(teams?'한 팀':'일한 날 하루')+' 평균 '+title[metric]+'은 '+won(Math.round(amount/n))+'이에요.',
    {detailsLabel:'계산 근거',details:'정산표 '+won(amount)+' ÷ '+n+(teams?'팀':'일')+(tip?'':' · 팁 제외')});
}
export async function runAnalysis(input){
  const {s,today,previous,remember,signal}=input;
  if(process.env.DIDI_ANALYSIS_OFF==='1'||signal?.aborted||!Number.isSafeInteger(input.uid)||input.uid<1)return;
  const plan=analysisPlan(input);
  if(!plan)return;
  if(plan.error){
    if(plan.pendingSim)remember({...previous,metric:plan.metric,tip:plan.tip,pendingSim:plan.pendingSim,suffix:plan.suffix});
    return ask(plan.error);
  }
  const {steps,metric,tip,from,until,rank,assumption}=plan;
  const answers=[],missing=[];
  let focus=plan.focus,history;
  if(steps.some(k=>['rank','rate','settle'].includes(k))){
    history=await readHistory(input,plan);
    if(!history)return ask('정산 기록을 확인하지 못했어요. 잠시 후에 다시 계산해 볼게요.');
  }
  if(rank){
    const full=history.rows.filter(r=>r.amount!==null&&r.month<today.slice(0,7));
    if(!full.length)return ask('이 기간에 정산이 끝난 달이 없어 비교하기 어려워요.');
    const value=Math[rank](...full.map(r=>r.amount));
    const selected=full.filter(r=>r.amount===value);
    const names=selected.slice(0,3).map(r=>label(r.month)).join(', ');
    const line=title[metric]+(tip||metric==='expenses'?'':'(팁 제외)')+'이 가장 '+(rank==='min'?'적은':'많은')+' 달은 '+names+'이에요. '+won(value)+'으로 집계됐어요.';
    if(selected.length!==1){
      remember({from,until,metric,tip,pendingSim:remembered(assumption),pendingReason:steps.includes('explain')});
      return reply(line+(selected.length>3?' 같은 금액의 달이 더 있어요.':'')+(steps.length>1?' 어느 달을 살펴볼까요?':''),{uncertain:steps.length>1});
    }
    focus=selected[0].month;
    if(!steps.includes('explain'))answers.push(reply(line,{details:'정산표에서 진행 중인 달과 기록이 비어 있는 달은 제외했어요.'}));
  }
  if(signal?.aborted)return;
  const amount=history?.rows.find(r=>r.month===focus)?.amount;
  for(const step of steps){
    if(step==='rank')continue;
    let result;
    if(step==='calendar'||step==='explain'){
      result=await explainMonth({...input,planOverride:{metric,tip,from,until,target:focus,calendarOnly:step==='calendar',calendar:attendance.test(s)},remember:()=>{}});
    }else if(step==='simulate'){
      result=await scenarioTurn({...input,month:focus,metric,tip,assumption});
    }else if(amount==null){
      result=ask(label(focus)+'에 확인할 수 있는 정산 기록이 없어요.');
    }else if(step==='rate'){
      result=rateReply(history.snapshot,{...plan,focus},amount,today);
    }else if(step==='settle'){
      result=reply(label(focus)+' 정산표의 '+title[metric]+(tip||metric==='expenses'?'':'(팁 제외)')+'은 '+won(amount)+'이에요.');
    }
    if(!result?.answer||result.uncertain)missing.push(step);
    if(result?.answer)answers.push(result);
    if(signal?.aborted)return;
  }
  if(missing.length)input.state.issue='missing';
  remember({from,until,metric,tip,focus,analysis:true,ranked:!!rank,whatIf:remembered(assumption)});
  if(!answers.length)return ask('이 계산에 필요한 정산 자료를 확인하지 못했어요.');
  if(answers.length===1)return answers[0];
  // Preserve the other requested conclusions when the client replaces a
  // compound answer with the short summary above its primary visual.
  const primary=answers.find(a=>a.presentation);
  const presentation=primary&&!missing.length?{...primary.presentation,
    summary:answers.map(a=>a===primary?a.presentation.summary:a.answer).join('\n')}:undefined;
  return reply([...new Set(answers.map(a=>a.answer))].join('\n'),{
    detailsLabel:'판단 근거 보기',details:answers.map(a=>a.details).filter(Boolean).join('\n'),
    uncertain:!!missing.length,...(presentation?{presentation}:{})
  });
}
