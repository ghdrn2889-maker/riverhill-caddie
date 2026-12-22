import { kst } from './didi-ai.mjs';
import { findPhotos, continuesPhotos } from './didi-photos.mjs';
import { validPeriod, dateFollowup, periodOf } from './didi-dates.mjs';
export { validPeriod, periodOf };

// Read-only tools. Every call uses the authenticated member. Nothing here calls the model.
const won = n => Number(n).toLocaleString('ko-KR')+'원';
const askPeriod = {answer:'언제 수익을 살펴볼까요? 하루나 한 달, 한 해씩 볼 수 있어요. “지난달 수익”처럼 말씀해 주세요.',uncertain:true};
const hasSettlement = c=>c?.intent==='ledger' ||
  (c?.intent==='bundle' && Array.isArray(c.ids) && c.ids.includes('pay'));
const optionOnly = /^(?:그럼|그러면|다시|그거|그건|그걸|이건|그거만|그것만)*(?:빼고|빼줘|제외해줘|제외하고|빼면)(?:요|다시|해줘|얼마야)*$/;
const sameTerms = /^(?:그럼|그러면|다시)?(?:이거로|이걸로|그거로|그걸로|그대로|같은조건으로|똑같이)(?:요|다시|해줘|보여줘|알려줘|부탁해)*$/;
const editFlags = /^(?:그럼|그러면|다시|이번엔)?(?:팁|지출|경비|비용)(?:내역|항목|은|는|을|를|만|도|다시|좀|전부|다|모두)*(?:빼|빼고|제외|포함|넣어|넣고|없이)(?:줘|해|해서|하고|요|다시|만들어줘|부탁해)*$/;

// Repeat an existing export only on a date change or a narrowly scoped edit.
export function repeatSettlementPdf(s,context) {
  if (!hasSettlement(context) || context.pdf!==true) return false;
  const q=s.normalize('NFKC').replace(/[\s!?]/g,'').replace(/^디디야?/,'');
  return dateFollowup(q)||sameTerms.test(q)||optionOnly.test(q)||editFlags.test(q);
}

// Resolve the two flags independently. A plain follow-up (including a new
// date) must neither restore a hidden tip nor reveal previously omitted costs.
export function settlementOptions(s,context,selected) {
  const q=s.normalize('NFKC').toLowerCase().replace(/[\s!?.]/g,'');
  const prior=hasSettlement(context)?context.options:null;
  let tip,exp;
  const document=/pdf|피디에프|피디애프|피뎁|정산서|계산서|문서|인쇄|출력|뽑아|파일/.test(q)||repeatSettlementPdf(q,context);
  const net=/순수입|순수익|순이익|순익|실수입|실수익|남은돈|얼마남|남는돈|얼마나남/.test(q)||
    !document&&/손에(?:남|쥐|쥔)|(?:지출|비용|경비)(?:을|를)?(?:빼고|뺀|차감).*(?:수입|수익|순액)/.test(q);
  // Scope each operation to its own noun. In “팁과 지출 빼고” the
  // conjunction shares one operation, unlike “팁 빼고 지출 포함”.
  const fields=[...q.matchAll(/팁|지출|경비|비용/g)];
  let shared;
  for(let i=fields.length-1;i>=0;i--) {
    const field=fields[i], isTip=field[0]==='팁';
    const tail=q.slice(field.index+field[0].length,fields[i+1]?.index);
    const op=tail.replace(/^(?:내역|항목|만큼|만|은|는|도|을|를|까지|다시|모두|다|전부|좀|따로|아예)*/,'');
    let include;
    if(/^(?:이랑|랑|하고|와|과|및|,|·)$/.test(tail)) include=shared;
    else if(/^(?:빼지마|제외하지마)/.test(op)) include=true;
    else if(/^(?:포함하지|넣지|제외|없이|말고|없애)/.test(op)) include=false;
    else if(/^(?:빼|뺀)/.test(op)) {
      // “지출 빼고 번 돈” asks to subtract costs, while “지출 빼고 PDF”
      // edits the report. An explicit request to omit line items wins.
      const earnings=/^(?:빼고|뺀)(?:나서|뒤에?|후에?)?(?:내가|실제로?|진짜)*(?:번돈|얼마나?벌|벌었|벌어들인|받은돈)/.test(op);
      const itemized=/내역|항목/.test(tail.slice(0,tail.length-op.length));
      include=net||/^빼면/.test(op)||(!itemized&&earnings) ? 'subtract' : false;
    }
    else if(/^(?:포함|넣|더해|합쳐|반영|계산|차감|공제)/.test(op)) include=true;
    shared=include;
    // A shared subtraction excludes tips from income and deducts expenses.
    if(include==='subtract')include=!isTip;
    if(isTip) tip??=include;
    else exp??=include;
  }
  if (/캐디피(?:로)?만|기본급만/.test(q)) tip??=false;
  if(document&&/캐디피|기본급/.test(q)&&!net&&!/지출|비용|경비|팁|수입|수익|전체|부별/.test(q)){
    tip=false;exp=false;
  }
  if(/총수입|총수익|총얼마|전부얼마|다합치|합계/.test(q)&&!document&&!net&&!/지출|비용|경비|주유비|기름값|순익/.test(q))exp=false;
  if (net) exp??=true;
  if (prior && optionOnly.test(q) && prior.tip!==prior.exp) {
    if (prior.tip===true) tip=false;
    if (prior.exp===true) exp=false;
  }
  return {
    tip:tip??(selected?.noTip===true?false:prior?.tip!==false),
    exp:exp??(selected?.expenses===true || fields.some(m=>m[0]!=='팁') ||
      (typeof prior?.exp==='boolean'?prior.exp:/정산서|정산내역/.test(q)))
  };
}

// The optional view uses the same filtered snapshot as the plain answer.
// Only approved labels and reconciled aggregates leave these helpers.
const moneyValue=n=>Number.isSafeInteger(n)&&n>=0;
const inSpan=(r,p)=>validPeriod(r?.date)&&r.date.length===10&&r.date.startsWith(p+'-');
const matches=(rows,key,total)=>moneyValue(total)&&rows.every(r=>moneyValue(r[key]))&&
  rows.reduce((n,r)=>n+r[key],0)===total;
const validWages=(s,p)=>Array.isArray(s.rows)&&s.rows.length>0&&s.rows.every(r=>inSpan(r,p))&&
  new Set(s.rows.map(r=>r.date)).size===s.rows.length&&matches(s.rows,'revenue',s.workRevenue);
const validCosts=(s,p)=>Array.isArray(s.expenses)&&s.expenses.every(r=>inSpan(r,p))&&matches(s.expenses,'amount',s.expTotal);
const plainPay=/글로만|텍스트로만|말로만|결론만|한줄|짧게|간단히|금액만|총액만|합계만|그림없이|(?:표|차트|그래프|마인드맵)(?:는|은)?(?:빼|제외|없이|보여주지마)/;
const payView=s=>/마인드맵|mindmap|생각지도|개념도|흐름도|순서도|관계도|다이어그램|도식/.test(s)?'map':
  /그래프|차트|도넛|도너츠/.test(s)?'bars':/(?<!목)표(?:로|를|형태|만|보기|보여|$)|도표|테이블/.test(s)?'table':null;

// A share is meaningful only for a partition of one positive total. In
// particular a negative net income must never be clamped to a 0% bar.
function composition(title,totalLabel,parts,q,shift=false) {
  const total=parts.reduce((n,p)=>n+p.amount,0);
  if(parts.length<2||!moneyValue(total)||!total)return;
  const bars=parts.map(p=>Math.round(p.amount/total*100));
  const values=parts.map(p=>[...(shift?[p.count+'회']:[]),won(p.amount)]);
  return {title,summary:totalLabel+'은 '+won(total)+'이에요.',
    subtitle:(shift?'팁을 제외한 캐디피 기준이에요. ':'')+'비중은 반올림했어요.',
    columns:['항목',...(shift?['횟수']:[]),'금액','비중'],
    rows:parts.map((p,i)=>[p.name,...values[i],bars[i]+'%']),bars,unit:'%',
    map:{root:totalLabel+' '+won(total),branches:parts.map((p,i)=>({
      label:p.name,items:[values[i].join(' · '),bars[i]+'%']}))},defaultView:payView(q)||'table'};
}

function costParts(s) {
  const parts=[];
  for(const name of ['주유','톨비','식대','주차','기타']){
    const amount=s.expByCat?.[name]??0;
    if(!matches(s.expenses.filter(r=>r.category===name),'amount',amount))return;
    if(amount)parts.push({name,amount});
  }
  if(matches(parts,'amount',s.expTotal))return parts.sort((a,b)=>b.amount-a.amount);
}

export function ledgerPresentation(id,s,period,label,shifts,q) {
  if(period.length===10||plainPay.test(q))return;
  if(id==='costs'&&validCosts(s,period)) {
    const parts=costParts(s);
    if(parts)return composition(label+' 지출 구성','등록한 지출',parts,q);
  }
  if(id!=='breakdown'||!validWages(s,period))return;
  const all=['1','2','3'].map(p=>({name:p+'부',key:p,count:s.byPart?.[p]?.days,amount:s.byPart?.[p]?.amount}));
  if(!matches(all,'amount',s.workRevenue)||!all.every(p=>moneyValue(p.count)&&
    p.count===s.rows.filter(r=>Array.isArray(r.parts)&&r.parts.some(k=>String(k)===p.key)).length&&
    (p.count>0||!p.amount)))return;
  const parts=all.filter(p=>shifts.length?shifts.includes(p.key):p.count);
  if(parts.some(p=>!p.count))return; // Keep the reader's explicit missing-shift message.
  return composition(label+' 부별 캐디피',shifts.length?'요청하신 부의 합계 금액':'캐디피 합산 금액',parts,q,true);
}

function payPresentation(s,period,label,{tip,exp},q,showCosts) {
  if(plainPay.test(q)||!validWages(s,period)||tip&&!matches(s.rows,'tip',s.tipTotal))return;
  const earnings=[{name:'캐디피',amount:s.workRevenue}];
  if(tip)earnings.push({name:'팁',amount:s.tipTotal});
  const total=s.workRevenue+(tip?s.tipTotal:0);
  if(!moneyValue(total)||tip&&s.revenueTotal!=null&&s.revenueTotal!==total)return;
  if(!exp) {
    if(showCosts||!payView(q)&&/총수입|총수익|얼마|합계/.test(q)&&!/내역|구성|항목|상세/.test(q))return;
    return composition(label+' 수입 구성','총수입',earnings,q);
  }
  if(!validCosts(s,period)||tip&&s.netProfit!=null&&s.netProfit!==total-s.expTotal)return;
  const costs=showCosts&&s.expTotal?costParts(s):[{name:'등록 지출',amount:s.expTotal}];
  if(!costs)return;
  const net='순수익 '+won(total-s.expTotal);
  const detail=p=>p.name+' '+won(p.amount);
  const spending=costs.map(detail);
  if(spending.length>4)spending.splice(3,2,spending.slice(3).join(' · '));
  return {title:label+' 정산',summary:'순수익은 '+won(total-s.expTotal)+'이에요.',
    subtitle:(tip?'수입 ':'팁 제외 캐디피 ')+won(total)+'에서 등록한 지출 '+won(s.expTotal)+'을 뺐어요.',
    columns:['구분','항목','금액'],rows:[...earnings.map(p=>['수입',p.name,won(p.amount)]),
      ...costs.map(p=>['지출',p.name,won(p.amount)])],
    map:{root:net,branches:[{label:tip?'수입':'수입 · 팁 제외',items:earnings.map(detail)},
    {label:'지출',items:spending}]},cashflow:{income:total,expense:s.expTotal},defaultView:payView(q)||'table'};
}

export function settlement(deps,uid,period,pdf,options,q='',showCosts=false) {
  const [year,month,day]=period.split('-').map(Number);
  const S=deps.ledger.summary({year,month},uid);
  const rows=S.rows.filter(r=>!day || r.date===period);
  const costs=S.expenses.filter(e=>!day || e.date===period);
  const sum=(arr,k)=>arr.reduce((n,r)=>n+Number(r[k]||0),0);
  const wages=day?sum(rows,'revenue'):S.workRevenue, tips=day?sum(rows,'tip'):S.tipTotal;
  const exp=day?sum(costs,'amount'):S.expTotal;
  const total=wages+(options.tip?tips:0);
  const label=year+'년'+(month?' '+month+'월':'')+(day?' '+day+'일':'');
  const context={intent:'ledger',period,options};
  if (!rows.length && !(options.exp && costs.length)) {
    return {answer:label+' 정산표에는 아직 확정된 수입 내역이 없어요.',context,uncertain:true};
  }
  const income=options.tip?'수입':'팁을 뺀 캐디피';
  const breakdown=options.tip?'\n캐디피 '+won(wages)+' · 팁 '+won(tips):'';
  const answer=label+' '+(!rows.length?
    '정산표에 아직 확정된 수입 내역이 없어요.\n지출 '+won(exp)+'만 반영한 순수익은 '+won(total-exp)+'이에요.':
    options.exp?'순수익은 '+won(total-exp)+'이에요.\n'+income+' '+won(total)+'에서 지출 '+won(exp)+'을 뺐어요.'+breakdown:
    income+(options.tip?'은 ':'는 ')+won(total)+'이에요.'+breakdown);
  if (!pdf) {
    const presentation=!day&&payPresentation(S,period,label,options,q,showCosts);
    return {answer,context,action:'pdf',...(presentation?{presentation}:{})};
  }
  // Same ledger snapshot for the displayed figure and file. No receipt, URL, notes or other dates.
  const profile=deps.workSettings(uid);
  return {answer,context:{...context,pdf:true},report:{
    period:label, key:period, isYear:!month, o:{rev:true,...options},
    profile:{name:profile.driverName||'',workplace:profile.workplace||'리버힐CC'},
    S:{rows:rows.map(({date,parts,revenue,tip,hole})=>({date,parts,revenue,tip:options.tip?tip:0,hole})),
      expenses:options.exp?costs.map(({date,category,vendor,method,amount})=>({date,category,vendor,method,amount})):[],
      feeTable:S.feeTable,byPart:day?undefined:S.byPart}
  }};
}

export function didiTools(deps,uid,question,context,now) {
  // Preserve the boundary in e.g. "2026-12-21 28번 카트" before folding Korean spacing.
  const s=question.normalize('NFKC').toLowerCase().replace(/(\d)\s+(?=\d)/g,'$1,')
    .replace(/[\s!?ㅋㅎ]/g,'').replace(/^디디야?/, '');
  const photoPrev=context?.intent==='photos', revenuePrev=hasSettlement(context);
  const prev=photoPrev||revenuePrev?context.period:context?.iso;
  const earlier=validPeriod(prev)?prev:null;
  const today=kst(now);
  const dateOnly=dateFollowup(s);
  const same=revenuePrev && (sameTerms.test(s)||optionOnly.test(s));
  const pdf=/pdf|피디에프|피디애프|피뎁|정산서|계산서|문서|인쇄|출력|뽑아|파일로/.test(s) ||
    repeatSettlementPdf(s,context);
  const namedPhoto=/클럽|골프채|카트|사진|찍은거|찍은것/.test(s) || /(?:몇번|\d+번).*탄적|언제탄지|언제탔는지/.test(s);
  const money=/수익|수입|매출|번돈|얼마벌|얼마나벌|얼마받|벌었|캐디피|정산|순이익|순익|지출(?!근(?!거)|발(?!생))|경비|팁|남은돈|남는돈/.test(s);
  const follow=dateOnly||/^(그럼|그러면)?(\d+부|전|후|라운드전|라운드후|끝나고|전부|모두)(은|는|도|꺼|거|것|만|으로|줘|보여줘|알려줘|어때|얼마야)*[.]*$/.test(s);
  const wantsPhoto=namedPhoto || (photoPrev && (follow || continuesPhotos(s)) && !money && !pdf && !/순번|날씨|순서|근무|티오프|출근|기온|몇팀/.test(s));
  if (!wantsPhoto && !money && !pdf && !same && !(revenuePrev && follow)) return null;
  if (/다른(?!날|날짜|때|거|것|사진|카트)|남의|동료|언니|오빠|형님|친구|타인|님|전체회원|전직원|누구|회원번호|분실물|영수증|삭제|수정|변경|지워|입력|추가해|보내줘|전송|공유해|카톡|메일/.test(s) ||
      (/바꿔/.test(s) && !(revenuePrev && dateOnly)))
    return {answer:'디디는 본인 정산서와 클럽·카트 사진만 찾아드려요. 기록 변경이나 외부 전송은 하지 않아요.',uncertain:true};
  if (wantsPhoto) {
    if (money || pdf) return {answer:'사진과 정산서는 따로 볼 수 있어요. “어제 클럽 사진” 또는 “이번 달 수익 PDF”처럼 말씀해 주세요.',uncertain:true};
    const getPeriod=text=>{
      const p=periodOf(text,today,earlier,deps.retainDays());
      return p===undefined||validPeriod(p)?p:null;
    };
    const prior=photoPrev?{...context,period:earlier?.length===10?earlier:undefined}:null;
    return findPhotos(deps,uid,s,prior,now,getPeriod);
  }
  const period=periodOf(s,today,earlier);
  if (period===null || (period!==undefined && !validPeriod(period))) return askPeriod;
  if (!period && /그날|그달|그때/.test(s)) return askPeriod;
  const span=period || (revenuePrev&&earlier?earlier:today.slice(0,7));
  if (optionOnly.test(s) && context?.options?.tip===context?.options?.exp)
    return {answer:'팁과 지출 중 어느 항목을 빼 드릴까요? “팁 빼고” 또는 “지출 제외”처럼 말씀해 주세요.',uncertain:true};
  return settlement(deps,uid,span,pdf,settlementOptions(s,context),s);
}
