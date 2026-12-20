import { kst } from './didi-ai.mjs';
import { findPhotos, continuesPhotos } from './didi-photos.mjs';
import { validPeriod, dateFollowup, periodOf } from './didi-dates.mjs';
export { validPeriod, periodOf };

// Read-only tools. Every call uses the authenticated member. Nothing here calls the model.
const won = n => Number(n).toLocaleString('ko-KR')+'원';
const askPeriod = {answer:'한 번에 하루나 한 달, 한 해씩 볼 수 있어요. “지난달 수익”처럼 알려주세요.',uncertain:true};
export function settlement(deps,uid,period,pdf,options) {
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
    return {answer:label+' 정산표를 찾아봤는데, 아직 확정된 수입 내역이 없어요.',context,uncertain:true};
  }
  const answer=label+' 정산표를 펼쳐봤어요 ⛳\n'+
    (options.tip?'수입은 '+won(total)+'이에요.\n캐디피 '+won(wages)+' · 팁 '+won(tips):'팁을 뺀 캐디피는 '+won(wages)+'이에요.')+
    (options.exp?'\n지출 '+won(exp)+'을 빼면 순수익은 '+won(total-exp)+'이에요.':'');
  if (!pdf) return {answer,context,action:'pdf'};
  // Same ledger snapshot for the displayed figure and file. No receipt, URL, notes or other dates.
  const profile=deps.workSettings(uid);
  return {answer,context,report:{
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
  const photoPrev=context?.intent==='photos', revenuePrev=context?.intent==='ledger';
  const prev=photoPrev||revenuePrev?context.period:context?.iso;
  const earlier=validPeriod(prev)?prev:null;
  const today=kst(now);
  const pdf=/pdf|피디에프|피디애프|피뎁|정산서|계산서|문서|인쇄|출력|뽑아|파일로/.test(s);
  const namedPhoto=/클럽|골프채|카트|사진|찍은거|찍은것/.test(s) || /(?:몇번|\d+번).*탄적|언제탄지|언제탔는지/.test(s);
  const money=/수익|수입|매출|번돈|얼마벌|얼마나벌|얼마받|벌었|캐디피|정산|순이익|순익|지출|경비|팁/.test(s);
  const follow=dateFollowup(s)||/^(그럼|그러면)?(\d+부|전|후|라운드전|라운드후|끝나고|전부|모두)(은|는|도|꺼|거|것|만|으로|줘|보여줘|알려줘|어때|얼마야)*[.]*$/.test(s);
  const wantsPhoto=namedPhoto || (photoPrev && (follow || continuesPhotos(s)) && !money && !pdf && !/순번|날씨|순서|근무|티오프|출근|기온|몇팀/.test(s));
  if (!wantsPhoto && !money && !pdf && !(revenuePrev && follow)) return null;
  if (/다른(?!날|날짜|때|거|것|사진)|남의|동료|언니|오빠|형님|친구|타인|님|전체회원|전직원|누구|회원번호|분실물|영수증|삭제|바꿔|수정|변경|지워|입력|추가해|보내줘|전송|공유해|카톡|메일/.test(s))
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
  const keep=revenuePrev && !money;
  const tip=keep?context.options?.tip!==false:!/팁(?:은|을)?(?:제외|빼|없이)|캐디피만/.test(s);
  const exp=keep?context.options?.exp===true:/지출|경비|순이익|순수익|순익|정산서|정산내역/.test(s) && !/지출(?:은|을)?(?:빼|제외|없이)/.test(s);
  return settlement(deps,uid,span,pdf,{tip,exp});
}
