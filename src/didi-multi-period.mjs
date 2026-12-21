import {kst} from './didi-ai.mjs';
import {calendarQuestion} from './didi-calendar.mjs';
import {forecastDate} from './didi-coach.mjs';
import {periodOf,validPeriod} from './didi-dates.mjs';
import {sensitiveInput} from './didi-guard.mjs';
import {executeRequest} from './didi-plan.mjs';
import {requestBoundary} from './didi-policy.mjs';
import {prepareQuestion,forecastGoals,forecastIds} from './didi-turn.mjs';

// Only disjoint, explicitly dated tasks belong here. A comparison, a
// correction, or a request to look up something based on an earlier result
// must be interpreted as a whole by the ordinary planner.
const anchor=/(?<!\d)(?:20\d\d-\d{2}(?:-\d{2})?|(?:20\d\d\s*년\s*)?\d{1,2}월(?:\s*\d{1,2}일)?|\d{1,2}[./]\d{1,2}|(?:이번|지난|저번)\s*달(?:\s*\d{1,2}일)?|금월|이달|전월|오늘|금일|어제|그저께|그제|내일|모레)/g;
const unsafe=/신청|휴무|휴가|대바|삭제|취소|변경|수정|입력|업로드|등록|추가해|저장해|지워|외부|보내|보낸|공유|전송|대신|메일|카톡|동료|남의|다른|타인|친구|누가|누구|명단|사람|회원|관리자|영수증|계정|비밀|권한|담당자|연락처|개인정보|로그인/;
const dependent=/이후|다음날|전날|그날|그달|그때|그중|같은|그걸|거기|토대로|기준으로|조건|참고|면|보고나서|한뒤|본뒤|추천|비교|차이|대비|보다|대조|말고|빼고|싫어|취소|필요없|제외|됐고|됐어|생략|그만|하지|아니|않|안보|안봐|안알|안해|지마|지말|부터|개월|주간|올해|작년|내년|지지난달|지난주|이번주|[~～]/;
const compact=s=>s.toLowerCase().replace(/\s/g,'');
const blocked=q=>requestBoundary(q)||sensitiveInput(q)||unsafe.test(compact(q));
const names={photo:'라운드 기록',pay:'정산',journal:'근무일지',forecast:'근무와 예보'};

function taskFor(date,tail,today){
  // "준비까지" is an additional topic. "내일까지" is a range.
  if(/^\s*까지/.test(tail))return;
  tail=tail.replace(/(준비|수익|수입|사진|날씨|일지|순번|시간|번호|정산서|pdf)\s*까지/gi,'$1');
  const s=compact(tail);
  if(!s||/까지|\d+일|목표|달성|부별|주행|운행일지|당번|메모|점검|주유|충전|고장|상태|체크|마지막|이전|최근|언제탄|탄날|기억|이용법|사용법|하는법/.test(s))return;
  const goals=forecastGoals(s);
  const photo=/사진|카트번호|몇번카트|카트몇번|촬영|찍은/.test(s);
  const pdf=/pdf|피디에프|정산서|계산서|출력|인쇄|파일로|뽑아|문서로/.test(s);
  const pay=pdf||/수입|수익|캐디피|돈|순익|순이익|벌었|지출(?!근|발)|정산|경비/.test(s);
  const journal=/근무(?:일지|내역|기록|일수)|근태|일한날/.test(s);
  if([photo,pay,journal,goals.length>0].filter(Boolean).length!==1||pdf&&!/수입|수익|캐디피|정산|계산서|지출|경비|순익|순이익/.test(s))return;
  const kind=photo?'photo':pay?'pay':journal?'journal':'forecast';
  const period=kind==='forecast'?forecastDate(compact(date),today):periodOf(compact(date),today);
  if(!validPeriod(period)||period.length<7||((photo||goals.length)&&period.length!==10))return;
  if(kind==='forecast'?period<today:period>today)return;
  const prepare=/출근준비|근무준비/.test(s);
  const readers=photo?['gallery']:pay?(!pdf&&/지출|경비/.test(s)&&!/수익|수입|순익|순이익|남은돈/.test(s)?['costs']:['pay']):
    journal?['journal']:prepare?[...new Set([...goals,'work','leave','weather','gear','rain'])]:goals;
  return {kind,period,question:period+' '+tail.trim(),selected:{readers,subjects:[],pdf}};
}

const allowed={photo:['gallery'],pay:['pay','costs'],journal:['journal'],forecast:forecastIds};
function validResult(r,t){
  const ids=r?.context?.ids;
  return typeof r?.answer==='string'&&r.answer.includes('\n')&&!/NaN|undefined/.test(r.answer)&&
    r.context?.period===t.period&&Array.isArray(ids)&&ids.length&&ids.every(k=>allowed[t.kind].includes(k))&&
    (!r.report||t.kind==='pay'&&t.selected.pdf&&r.report.key===t.period)&&
    (!r.photos||t.kind==='photo'&&r.photos.every(p=>p.file?.startsWith('cart_'+t.period+'_')));
}
export async function multiPeriod({question,uid,deps,now,answer,rememberPeriods}){
  if(typeof question!=='string'||question.length>160||!Number.isSafeInteger(uid)||uid<1||
     !Number.isFinite(now)||blocked(question)||dependent.test(compact(question)))return;
  const calendar=calendarQuestion(question,now);
  if(calendar.unknown)return;
  const text=prepareQuestion(calendar.text,now);
  const dates=[...text.matchAll(anchor)];
  if(dates.length<2||dates.length>3||!/^(?:디디야?|그럼|그리고|혹시|내|나|좀|저기|이번엔|[,，!\s])*$/u.test(text.slice(0,dates[0].index)))return;
  const today=kst(now);
  const tasks=dates.map((m,i)=>taskFor(m[0],text.slice(m.index+m[0].length,dates[i+1]?.index),today));
  if(tasks.some(t=>!t||blocked(t.question))||
    new Set(tasks.map(t=>t.kind)).size!==tasks.length||new Set(tasks.map(t=>t.period)).size!==tasks.length)return;
  const messages=[],contexts=[],out={source:'local',uncertain:false};
  for(const task of tasks){
    let result;
    try {result=await executeRequest({deps,uid,now,answer,...task});}catch{/* Keep successful, independent sections. */}
    if(!validResult(result,task)){
      messages.push(task.period+' '+names[task.kind]+' 조회가 어려워요.');
      out.uncertain=true;
      continue;
    }
    messages.push(result.answer);
    out.uncertain ||= !!result.uncertain;
    if(result.photos){out.photos=result.photos;out.groups=result.groups;}
    if(result.report)out.report=result.report;
    if(!result.uncertain||result.photos?.length||result.report)contexts.push(result.context);
  }
  if(contexts.length)rememberPeriods?.(contexts);
  return {...out,answer:messages.join('\n\n'),context:contexts.at(-1)||{intent:'help'}};
}
