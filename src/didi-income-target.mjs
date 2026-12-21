import {amountsIn} from './didi-won.mjs';
import {periodOf,validPeriod} from './didi-dates.mjs';
import {kst} from './didi-ai.mjs';

const pad=x=>String(x).padStart(2,'0');
const won=n=>n.toLocaleString('ko-KR')+'원';
const day=d=>validPeriod(d)&&d.length===10;
const label=d=>d.slice(0,4)+'년 '+(+d.slice(5,7))+'월'+(day(d)?' '+(+d.slice(8))+'일':'');
const lastOf=m=>m+'-'+new Date(Date.UTC(+m.slice(0,4),+m.slice(5),0)).getUTCDate();
const month=(d,n)=>new Date(Date.UTC(+d.slice(0,4),+d.slice(5,7)-1+n,1)).toISOString().slice(0,7);
const shift=(d,n)=>kst(Date.parse(d),n);
const compact=q=>q.replace(/[\s!?~…,]/g,'').replace(/\.+$/,'').replace(/^디디야?/,'');
const net=/순수익|순익|실수입|순수입|순이익|경비(?:를|까지|도)?(?:빼|제외|차감|떼)|지출(?:을|까지|도)?(?:빼|제외|차감|떼)|손에(?:쥐|남)|남기고싶/;
const gross=/총수입|총수익|매출|지출전|경비전|(?:지출|경비)(?:은|는|을|를)?(?:빼지마|안빼|넣지마)/;
const noTip=/팁(?:은|을|도|만)?(?:빼|뺀|제외|없이|말고|따로)|캐디피(?:로)?만/;
const withTip=/팁(?:도|을|까지|은)?(?:더|포함|넣|합|계산|치면|빼지마|안빼)|팁까지/;
const calculate=/목표|채우|채워|채울|달성|벌고싶|벌어야|벌려면|벌수있|벌려구|벌려고|남기고싶|더벌|벌면돼|찍으|찍고|넘기|도달/;
const other=/사진|카트|클럽|날씨|휴무|당번|메모|근무일지|티오프|순번|출근시간|정산서|다운로드|pdf|영수증|프로필|화면|메뉴|저장해|등록해|수정해|설정해|신청해|보내줘|제출해|지워|삭제|그만|이체|입금해|명단|조회하지마|알려주지마/i;
const event=/신고|마감일|납부|기한일|행사|기념일|생일|여행|결혼|휴가|이사날|방학|추석연휴/;
const goalBack=/아까|방금|앞에|아까말한|원래/;
const perDay=/매일|하루(?:에|당|평균|씩)|일평균|일당|일별/;
const perMonth=/매달|매월|한달에|월평균|월별로|달마다|한달씩/;
const perWork=/며칠(?:을|이나)?(?:더)?(?:일|근무|뛰|나가)|몇일(?:을|이나)?(?:더)?(?:일|근무|뛰|나가)|근무일수|몇번(?:을)?더(?:일|나가)/;
const startAgain=/지금부터|이제부터|새로(?:벌|시작|계산)|앞으로만|기존수입빼|번돈빼고/;
const tax=/세후|세금(?:을)?빼|세액|세율|세금은얼마|환급|공제후/;
const safe=n=>Number.isSafeInteger(n)&&n>=0;
const reply=(answer,extra={})=>({answer,source:'local',context:{intent:'help'},...extra});
const ask=answer=>reply(answer,{uncertain:true});

// A speaker identifying themself cannot grant access to another account.
// Do not pass a claimed name to a model or let an isolated pronoun enumerate tools.
function ownCorrection(text){
  const s=compact(text);
  if(/^(?:아니(?:요|야)?|그럼)?(?:내|제)(?:거|꺼|걸|껄|것)(?:는|야|예요|라고|잖아|말이야|라니까)$/.test(s))return true;
  return /^(?:(?:아니(?:요|야|지)?|그게아니라|내말은|다른사람말고|그니까|그러니까|난|제가|내가)){0,3}(?:[가-힣]{2,5}(?:인|인데|이야|야))?(?:나|저|내|제|본인|나자신|내자신)(?:의|가)?(?:계정|기록|자료|정보|수익|수입|정산|목표|얘기|이야기|걸|껄|거|꺼|것|것을|거를|꺼를|거야|거라고)(?:기준으로|으로|로|을|를|이|만|얘기)?(?:묻는|물어본|물어보는|물은|말하는|말한|얘기하는|질문한|알려|보여|봐|확인해|계산해|보라고|라고|말이|잖아|라니까|맞아|맞는데|야|요|예요)(?:거|거야|거지|거잖아|건데|거라고|거라니까|거예요|잖아|잖아요|라고|야|죠|요|줘|주세요)?$/.test(s)&&
    /^(?:아니|그게|내말은|다른사람말고|그니까|그러니까)|(?:인|인데)(?:내|제)|묻는|물어본|물어보는|말하는|말한|거잖아|라고|라니까|말이야/.test(s);
}

// Resolve bounds independently. An event month can label a target; it is
// never evidence of an exact tax, holiday, or personal filing deadline.
function bound(raw,today,side,prior){
  const end=side==='end',y=+today.slice(0,4);
  const s=raw.replace(/연말|(?<=년)말/g,'12월31일').replace(/연초|(?<=년)초/g,'1월1일')
    .replace(/월말/g,'월').replace(/월초/g,'월1일');
  if(!s)return;
  const explicitYear=/년|올해|지난해/.test(s);
  const relative=s.match(/이번달|이달|저번달|지난달|다음달|금월/);
  let d;
  if(relative&&!/\d+일/.test(s))d=month(today,/저번달|지난달/.test(s)?-1:/다음달/.test(s)?1:0);
  else if(/^\d{1,2}일/.test(s)&&prior?.length>=7)d=prior.slice(0,7)+'-'+pad(parseInt(s,10));
  else d=periodOf(s,today);
  if(d===undefined)return;
  if(!validPeriod(d))return null;
  if(d.length===4)d+=end?'-12':'-01';
  if(!explicitYear&&!relative&&/^\d{1,2}월/.test(s)){
    const ref=d.length===7?(end?lastOf(d):d+'-01'):d;
    if(end&&ref<today)d=(y+1)+d.slice(4);
    if(!end&&ref>today)d=(y-1)+d.slice(4);
  }
  if(!validPeriod(d))return null;
  if(d.length===7&&!end)d+='-01';
  return d;
}
const datePattern=/(?<!\d)(?:(?:20)?\d\d[./-])?\d{1,2}[./-]\d{1,2}(?!\d)|(?:(?:20\d\d|\d\d)년|올해|내년|작년|지난해|금년)?(?:\d{1,2}월(?:\d{1,2}일|말|초)?|연말|연초)|이번달|저번달|지난달|다음달|이달|금월|올해|내년[말초]?|작년[말초]?|지난해|금년|20\d\d년[말초]?|오늘|내일|어제|모레|(?<!\d)\d{1,2}일(?!간)/g;
function dates(s,today,prior){
  const found=[...s.matchAll(datePattern)];
  const froms=[],tos=[];
  for(const m of found){
    const after=s.slice(m.index+m[0].length);
    const from=/^(?:[에의]?(?:서|부터)|누적|기준|수입부터)/.test(after);
    const ends=/^(?:말|초)?(?:까지|안에|전까지|이내)/.test(after);
    if(from||!ends&&!event.test(after)&&!/(?:말|내년|다음달|내일|모레)/.test(m[0])&&
       (found.length>1&&m===found[0]||/^(?:올해|작년|지난해|이번달|이달|지난달|저번달|금월|\d+월초)$/.test(m[0])))froms.push(m[0]);
    else tos.push(m[0]);
  }
  if(froms.length>1||tos.length>1)return null;
  const reset=startAgain.test(s)||/^앞으로(?:는)?(?:딱|새로)?(?:이상|만|을|벌|추가)/.test(s);
  let from=reset?shift(today,1):froms.length?bound(froms[0],today,'start'):prior?.from;
  let until=tos.length?bound(tos[0],today,'end',prior?.until):prior?.until;
  if(from===null||until===null||froms.length&&!from||tos.length&&!until)return null;
  if(!from)from=today.slice(0,4)+'-01-01';
  if(froms.length&&from>today&&tos.length&&/^\d+월/.test(tos[0])&&until.slice(0,4)<from.slice(0,4))
    until=from.slice(0,4)+until.slice(4);
  if(until&&!validPeriod(until))return null;
  if(froms.length===1&&!reset&&from>today&&!until&&/내년/.test(froms[0]))until=from.slice(0,4)+'-12';
  const unknown=tos.length?event.test(s)&&!day(until):event.test(s)||!!prior?.unknown;
  if(unknown&&!tos.length&&event.test(s)&&!prior)until=undefined;
  if(until&&(until.length===7?lastOf(until):until)<from)return null;
  return {from,until,unknown};
}

// All figures are derived again from the signed-in member's settled rows.
// Never persist earnings, transactions, names, or text in conversation memory.
async function progress(deps,uid,from,end,plan){
  if(!Number.isSafeInteger(uid)||uid<=0)return;
  if(from>end)return {fresh:true,earned:0};
  const snapshot=await deps.ledger.summary(from.slice(0,4)===end.slice(0,4)?{year:+from.slice(0,4)}:{},uid);
  if(!Array.isArray(snapshot?.rows)||plan.net&&!Array.isArray(snapshot.expenses))return;
  const included=r=>r.date>=from&&r.date<=end;
  let count=0,wages=0,tips=0,costs=0,allWages=0,allTips=0,allCosts=0;
  for(const r of snapshot.rows){
    if(!day(r?.date)||!safe(r.revenue)||!safe(r.tip??0))return;
    allWages+=r.revenue;allTips+=r.tip??0;
    if(!included(r))continue;
    count++;wages+=r.revenue;tips+=r.tip??0;
  }
  if(plan.net)for(const r of snapshot.expenses){
    if(!day(r?.date)||!safe(r.amount))return;
    allCosts+=r.amount;
    if(included(r))costs+=r.amount;
  }
  const matches=(v,n)=>safe(n)&&(v===undefined||v===n);
  if(!matches(snapshot.workRevenue,allWages)||!matches(snapshot.tipTotal,allTips)||
    !matches(snapshot.revenueTotal,allWages+allTips)||plan.net&&!matches(snapshot.expTotal,allCosts))return;
  if(!count)return {empty:true};
  return {count,wages,tips,costs,earned:wages+(plan.tip?tips:0)-costs};
}

function speed(plan,totals,left,today){
  if(!plan.pace||!left)return '';
  if(plan.pace==='work'){
    if(!(totals.count&&totals.earned>0))return '비교할 근무일 수입이 부족해요.';
    const days=Math.ceil(left/(totals.earned/totals.count));
    return '기록된 '+totals.count+'일의 평균대로라면 약 '+days+'일 더 일할 금액이에요. 실제 배치에 따라 달라져요.';
  }
  if(!plan.until||plan.unknown&&plan.pace==='day')return '나눠 보려면 목표일이 며칠인지 알려 주실래요?';
  const start=plan.from>today?plan.from:shift(today,1);
  const end=day(plan.until)?plan.until:lastOf(plan.until);
  if(start>end)return '남은 기간이 없어요.';
  const daily=plan.pace==='day';
  const n=daily?1+(Date.parse(end)-Date.parse(start))/86400000:
    1+(+end.slice(0,4)- +start.slice(0,4))*12+(+end.slice(5,7)- +start.slice(5,7));
  return daily?'남은 달력일 '+n+'일로 나누면 하루 '+won(Math.ceil(left/n))+'씩이에요.':
    '시작·마지막 달도 한 달씩 쳐서 '+n+'개월로 나누면 한 달에 '+won(Math.ceil(left/n))+'씩이에요.';
}

function present(plan,totals,today,correction){
  const {from,until,unknown,amount,tip,net:afterCosts}=plan;
  const name=afterCosts?'실수입':tip?'총수입':'캐디피';
  const target=(until?label(until)+' ':'')+'목표 '+won(amount);
  const next=from<=today?[{label:'지금부터 새로',question:'지금부터 새로 계산해 줘'}]:[];
  if(!totals)return ask('지금 정산 내역을 확인하지 못했어요. '+target+'은 기억해 둘게요. 잠시 뒤에 다시 계산해 봐요.');
  if(totals.empty)return ask(label(from)+'부터 정산표에 확정된 수입이 없어요. 지금까지 번 금액을 알려 주시면 '+target+'에서 빼 볼게요.');
  const left=Math.max(0,amount-totals.earned);
  if(!safe(left))return ask('정확하게 계산하기 어려운 금액이에요. 목표액을 원 단위로 확인해 주세요.');
  const done=left===0;
  const intro=correction?'네, 캐디님 기준으로 다시 봤어요. ':'';
  const answer=intro+(done?target+'을 이미 달성하셨어요!':target+'까지 '+won(left)+' 더 벌면 돼요.');
  const basis=totals.fresh?label(from)+'부터 새로 버는 기준이에요.':totals.manual?'말씀하신 누적 '+won(totals.earned)+'을 뺐어요.':
    label(from)+'부터 오늘까지 '+(tip?'팁 포함 ':'팁 제외 ')+name+(name==='캐디피'?'는 ':'은 ')+won(totals.earned)+'이에요.';
  const lines=[answer,basis,speed(plan,totals,left,today)].filter(Boolean);
  const detail=totals.fresh||totals.manual?[]:[
    '계산 기간은 '+label(from)+'부터 '+label(today)+'까지예요.',
    '확정 캐디피 '+won(totals.wages)+(tip?' + 기록한 팁 '+won(totals.tips):'')+(afterCosts?' − 등록 지출 '+won(totals.costs):''),
    '예정 근무는 빼고 계산했어요.'
  ];
  if(unknown)detail.push('말씀하신 시점은 개인 목표 기준이에요. 실제 행사일이나 신고 기한은 확인하지 않았어요.');
  if(!plan.pace&&left)next.push({label:'한 달에 얼마씩?',question:'그 목표까지 한 달에 얼마씩 벌어야 해?'});
  if(!totals.fresh&&!totals.manual)next.push({label:afterCosts?'총수입으로':'지출 제외',question:afterCosts?'총수입으로 다시 계산해 줘':'지출을 빼고 다시 계산해 줘'});
  return reply(lines.join('\n'),{...(detail.length?{details:detail.join('\n'),detailsLabel:'자세히 보기'}:{}),followups:totals.manual?next.filter(x=>x.label.includes('얼마씩')):next});
}

// When there are two amounts require distinct roles. Don't subtract two
// candidate targets or silently add an already earned figure to the ledger.
function statedPair(q,hits){
  if(hits.length!==2||hits.some(h=>!safe(h.value)))return;
  const [a,b]=hits;
  const s=compact(q.slice(0,a.start)+'A'+q.slice(a.end,b.start)+'B'+q.slice(b.end));
  const earned=id=>new RegExp(id+'(?:은|을|정도|이나|까지)?(?:이미|벌써)?(?:벌었|벌어놨|벌었어|모았|채웠|벌어뒀)|(?:지금까지|현재까지|누적|이미|모은건|번돈)(?:는|은|이|가|총|약|한)*'+id).test(s);
  const goal=id=>new RegExp('목표(?:액|금액)?(?:가|는|를|은)?'+id+'|'+id+'(?:이|을|은)?(?:목표|까지|채우|채울|벌고싶|벌려면|달성)').test(s);
  if(earned('A')&&!earned('B')&&goal('B'))return {target:b,earned:a.value};
  if(earned('B')&&!earned('A')&&goal('A'))return {target:a,earned:b.value};
}

// The model may select the operation for unfamiliar wording. Only explicit
// monetary spans and validated calendar filters can become tool arguments.
export async function targetTurn({question,state,deps,uid,now,propose}){
  const s=compact(question);
  const today=kst(now);
  const correction=ownCorrection(question);
  const memory=state.agent;
  const prior=memory?.current==='target'||goalBack.test(s)&&/목표|벌|금액/.test(s)?memory?.target:undefined;
  if(correction&&!prior)return {reply:ask('본인 기록을 말씀하셨군요. 어떤 내용을 확인할까요?')};
  if(!correction&&other.test(s))return;
  const hits=amountsIn(question);
  if(!hits.length&&!correction&&/비교|지난달|이번달|이달|저번달|목표달성률|오늘수입|어제|정산표|이번주|지난주/.test(s)&&!/부터|까지|아까.*목표/.test(s))return;
  const simple=prior&&/^(?:그럼|그러면|아니|다시|그|내|그거|아까|말한|방금)*(?:다시|계산|얼마|목표|남은금액|얼마나남|얼마남|얼마더|근거|왜|자세히|한번더|다시계산|바꿔)(?:해|해줘|인가|지|줘|알려줘|야|았어|았지|이야|인데|요|볼래|맞아|로|으로)*$/.test(s);
  const pace=perWork.test(s)?'work':perDay.test(s)?'day':perMonth.test(s)?'month':undefined;
  const scoped=prior&&(correction||simple||pace||tax.test(s)||startAgain.test(s)||net.test(s)||gross.test(s)||noTip.test(s)||withTip.test(s)||
    /부터|까지|목표|아까.*(?:돈|수입)|(?:지출|경비)(?:은|는|을|를)?빼|^\d+일(?:이야|로)?$/.test(s)||
    (prior.unknown||prior.pace)&&/\d+월\d+일/.test(s));
  const pair=statedPair(question,hits);
  const amount=pair?.target??hits[0];
  let withoutMoney=question;
  for(const hit of [...hits].reverse())withoutMoney=withoutMoney.slice(0,hit.start)+'#'+withoutMoney.slice(hit.end);
  const shape=compact(withoutMoney);
  const bareChange=prior&&amount&&/^(?:그럼|그러면|아니|목표[는를]?|금액[을은]|목표액은|다시|일단|지금은|지금까지)*#(?:으로|로|이면|이라면|은|는|으로하면|으로바꿔(?:줘|서)?|으로해줘|으로계산해줘|이야|이요|정도|벌었어|모았어)?$/.test(shape);
  const credited=/벌었|모았|이미.{0,10}(?:있|벌|채웠)|지금까지.{0,12}(?:이야|있어)|누적(?:은|이)/.test(s);
  if(!amount&&!scoped)return;
  if(/저축|예금|적금|모으고싶|모아야|모을수/.test(s)&&!/수입|수익|벌|실수입/.test(s))
    return {reply:ask('정산표에는 실제 저축액이 없어요. 지금까지 모은 금액을 포함한 수입 목표로 말씀해 주세요.')};
  const intent=calculate.test(s)||/수입|수익|캐디피|손에|순익|버는|벌까/.test(s)&&/까지|되려면|만들|기한/.test(s)||
    /#(?:원)?(?:까지|이면|이려면|이되려면).*(?:남|더|얼마|필요)/.test(shape);
  if(!prior&&credited&&!pair&&!/목표|더벌|채우/.test(s))return;
  let model;
  if(!intent&&!scoped&&!bareChange&&!(prior&&credited)){
    if(!amount||!/(?:까지|수입|수익|벌|벌이|달성|매출|캐디피|목돈|희망|바라)/.test(s))return;
    model=await propose();
    if(model?.operation!=='income_target')return;
  }
  // A clarification is still part of this goal. Keep previous validated
  // filters, but never replace them with an ambiguous or invalid amount.
  if(prior)state.keep=true;
  const save=(plan,out)=>{
    state.keep=true;state.agentTurn=true;
    state.agent={...memory,current:'target',target:plan};
    return {reply:out,model};
  };
  if(hits.length>1&&!pair||amount&&!(amount.value>0))
    return {reply:ask('금액을 헷갈리지 않게 목표액 하나만 원 단위로 알려 주실래요?')};
  if(tax.test(s))return {reply:ask('정산표로는 세후 금액을 확인할 수 없어요. 세전 수입과 기록된 지출 기준으로만 계산할 수 있어요.')};
  if(amount&&pace&&/(?:매달|매월|한달에|매일|하루에|하루당)(?:최소|약|한)?#/.test(shape))
    return {reply:ask('그 금액이 기간 전체 목표인가요, 아니면 '+(pace==='day'?'하루':'한 달')+' 목표인가요?')};
  const paid=prior&&amount&&!pair&&(credited||prior.awaitPaid&&!intent&&!/바꿔/.test(s));
  const freshRequest=amount&&intent&&!paid&&!/그럼|바꿔|아니|그목표|다시|아까/.test(s);
  const keep=freshRequest?undefined:prior;
  const clean=shape.replaceAll('#','').replaceAll('지금까지','');
  const parsed=dates(clean,today,keep);
  if(!parsed)return {reply:ask('시작일과 목표일을 확인하기 어려워요. 날짜를 한 번만 알려 주실래요?')};
  const plan={...parsed,amount:paid?prior.amount:amount?.value??prior?.amount,
    tip:withTip.test(s)?true:noTip.test(s)?false:keep?.tip??true,
    net:gross.test(s)?false:net.test(s)?true:keep?.net??false,
    pace:pace||keep?.pace};
  if(!plan.amount)return;
  if(plan.until&&(day(plan.until)?plan.until:lastOf(plan.until))<today)
    return {reply:ask('그 기한은 이미 지났어요. 새 목표일을 알려 주실래요?')};
  let totals;
  if(pair)plan.stated=pair.earned;
  else if(paid)plan.stated=amount.value;
  else if(keep?.stated!=null&&keep.from===plan.from&&plan.net===keep.net&&plan.tip===keep.tip&&!/정산표|다시조회|앱기준/.test(s)&&!correction)
    plan.stated=keep.stated;
  if(plan.stated!=null)totals={manual:true,earned:plan.stated};
  else try{totals=await progress(deps,uid,plan.from,today,plan);}catch{/* Don't turn failed reads into a zero. */}
  return save({...plan,awaitPaid:!!totals?.empty},present(plan,totals,today,correction));
}
