import {normalizeDidiInput,requestBoundary} from './didi-policy.mjs';
import {pad} from './didi-target-data.mjs';
import {validPeriod} from './didi-dates.mjs';

// Parse independent dimensions. Word order, repetition, connectors and the
// way someone asks to see the result are not part of the financial query.
const grouping=/월별|달별|매달|매월|달마다|월마다|다달이|달단위|월단위|한달씩|한달단위/;
const display=/그래프|차트|시각화|도표|표로|표형태|테이블|그림으로|추이|추세|흐름|변화|한눈에/;
const allTime=/지금까지|현재까지|오늘까지|이번달까지|이제까지|지금껏|여태(?:까지|껏)?|이제껏|그동안|그간|처음부터|시작(?:한날)?부터|첫(?:근무|기록|정산)(?:한날)?부터|전체(?:기간|내역)?|전기간|모든(?:달|기록|내역)|역대|누적|통틀어/g;
const years=/올해|금년|작년|지난해|재작년|20\d\d년/g;
const numbers={한:1,두:2,세:3,석:3,네:4,넉:4,다섯:5,여섯:6,일곱:7,여덟:8,아홉:9,열:10,열한:11,열두:12};
const rolling=/(최근|지난|직전|요근래)(\d+|한|두|세|석|네|넉|다섯|여섯|일곱|여덟|아홉|열두|열한|열)(?:개월|달)/g;
const metrics={
  net:/순수익|순이익|순익|순수입|실수입|실수익|실제로남은돈/,
  expenses:/지출|경비|쓴돈|사용한금액|얼마(?:나|씩)?썼|씀씀이/,
  income:/총수익|총수입|수익|수입|소득|매출|정산금액|정산액|번돈|벌어들|얼마(?:나|씩)?벌|벌었|벌어온|벌었던|벌어본|캐디피/
};
// A read of the whole ledger needs a single unambiguous retrospective task.
// Never silently drop a second service, date, unit, exclusion or write.
const otherTask=/목표|달성|예상|예측|계획|앞으로|미래|내년|다음달|남은기간|벌려면|벌어야|신고|세금|소득세|추천|휴무|휴가|날씨|순번|배치|사진|카트|클럽|팀수|몇팀|근무일수|당번|출근|일지|메모|영수증|비밀번호|로그인|해킹|다른사람|다른회원|타인|가족|동료|명단|일별|요일별|주별|주간|분기|연도별|연별|해마다|주말|평일|부별|항목별|매일|하루|평균|최대|최소|주유|식대|보험|톨비|주차|교통비|카드|현금|몇번|이상|이하|미만|초과|만원|천원/;
const nonRead=/pdf|엑셀|파일|인쇄|출력|다운로드|발급|저장|공유|전송|제출|보내|신청|취소|수정|추가|삭제|바꿔놓|정정|변경|지워|입력|등록해|기록해|열어|이동|방법|하는법|(?:하|보|주|읽|알리|찾|열|그리)지(?:는)?(?:마|말)|안보|금지|싫어|말고|아니라|빼지|포함하지|제외하지/i;
const noOtherPeriod=/크리스마스|성탄절|명절|연휴|새해|추석|설날|생일|요일|지난번|\d|년전|이번달|금월|이달|지난달|저번달|전월|어제|내일|그제|그날|오늘|지난주|이번주|주전|달전|개월|년간|최근|지난|이전|이후|부터|까지|상반기|하반기|봄|여름|가을|겨울|성수기/;

function windowFor(s,today){
  const year=+today.slice(0,4),current=today.slice(0,7);
  // An inclusive period is a continuous series, unlike A월과 B월.
  const span=s.match(/(?:(20\d\d년|올해|작년|지난해))?(\d{1,2})월(?:부터|에서|~)(20\d\d년|올해|작년|지난해)?(\d{1,2})월(?:까지)?/);
  if(span&&grouping.test(s)&&!noOtherPeriod.test(s.replace(span[0],''))){
    const yy=t=>({올해:year,작년:year-1,지난해:year-1}[t]??parseInt(t,10));
    const endYear=span[3]?yy(span[3]):span[1]?yy(span[1]):year-(+span[4]>+current.slice(5)?1:0);
    const startYear=span[1]?yy(span[1]):endYear-(+span[2]>+span[4]?1:0);
    const from=startYear+'-'+pad(+span[2]),until=endYear+'-'+pad(+span[4]);
    const months=(endYear-startYear)*12+Number(span[4])-Number(span[2])+1;
    if(validPeriod(from)&&validPeriod(until)&&months>=3&&until<=current)return {from,until};
    return;
  }
  const durations=[...s.matchAll(rolling)];
  const named=[...new Set(s.match(years))];
  if(durations.length>1||named.length>1||durations.length&&named.length)return;
  // An open end (through today) can qualify a more precise start.
  const open=!!s.match(allTime);
  const rest=s.replace(allTime,'').replace(/팁까지/g,'팁')
    .replace(rolling,'').replace(/1번/g,'');
  if(durations.length){
    const [,which,n]=durations[0],count=numbers[n]??Number(n);
    if(noOtherPeriod.test(rest)||count<3)return;
    return {count,includeCurrent:which!=='지난'&&which!=='직전'};
  }
  const start=rest.match(/(?:(재작년|작년|지난해|올해|금년|20\d\d년))?(\d{1,2})월(?:부터|에서)/);
  const y=named[0];
  const n=y?({올해:year,금년:year,작년:year-1,지난해:year-1,재작년:year-2}[y]??parseInt(y,10)):year;
  if(start){
    if(y&&start[1]!==y||noOtherPeriod.test(rest.replace(start[0],'')))return;
    const m=pad(+start[2]),from=(!y&&m>current.slice(5)?n-1:n)+'-'+m;
    if(+m>0&&+m<=12&&validPeriod(from)&&from<=current)return {from,until:current};
    return;
  }
  if(y){
    const through=rest.includes(y+'부터');
    if(noOtherPeriod.test(rest.replaceAll(y+(through?'부터':''),''))||n>year||n<2000)return;
    return {from:n+'-01',until:through||n===year?current:n+'-12'};
  }
  if(noOtherPeriod.test(rest))return;
  return open?{until:current}:{};
}

export function trendScope(question,today,previous){
  if(typeof question!=='string'||question.length>160)return;
  const text=normalizeDidiInput(question),s=text.replace(/[\s,.!?…]/g,'')
    .replace(/이번에는/g,'이번엔').replace(/동일한?기간/g,'같은기간').replace(/(개월|달)까지(?=만|표로|그래프)/g,'$1')
    .replace(/첫(?:수입|소득|수익|캐디피)(?=부터)/g,'첫정산');
  if(!s||otherTask.test(s)||nonRead.test(s)||requestBoundary(text))return;
  const excluded=/팁(?:은|을|만|도)?(?:빼|뺀|없이|제외)|캐디피만/.test(s);
  const included=/팁(?:은|을|도|까지)?(?:같이|다시)?(?:넣|더해|포함|합쳐)/.test(s);
  if(excluded&&included||/팁/.test(s)&&!included&&!excluded||
    /빼|뺀|제외|없이/.test(s.replace(/팁(?:은|을|만|도)?(?:빼|뺀|없이|제외)/g,'')))return;
  const rest=s.replaceAll(new RegExp(metrics.net,'g'),'');
  const fields=Object.keys(metrics).filter(k=>metrics[k].test(k==='net'?s:rest));
  if(!fields.length&&/첫(?:수입|소득|수익|캐디피)\s*부터/.test(text))fields.push('income');
  if(fields.length>1)return;
  const window=windowFor(s,today);
  if(!window)return;
  const period=window.until||window.count;
  const group=grouping.test(s),view=display.test(s);
  const referring=/같은기간|그기간|그럼|그러면|이번엔|다시|그대로/.test(s);
  const continuation=previous&&(referring||!group&&!view||!fields.length||included||excluded);
  if(!fields.length){
    // Keep ellipsis narrow: "작년만" reuses the metric, but "작년 대바 내역"
    // and other new subjects must go back through the full service router.
    if(!continuation||!(period||included||excluded||group&&view))return;
    const tail=s.replace(allTime,'').replace(rolling,'').replace(years,'')
      .replace(/\d{1,2}월(?:부터|에서)/g,'').replace(/팁(?:은|을|만|도|까지)?(?:같이|다시)?(?:빼|뺀|없이|제외|넣|더해|포함|합쳐)/g,'')
      .replace(grouping,'').replace(display,'');
    if(!/^(?:디디야?|그럼|그러면|이번엔|같은기간|그기간|그대로|다시|만|으로|부터|까지|은|는|에|도|로|을|를|하|해|고|서|좀|바꿔|보여|그려|알려|정리해|줘|줄래|주세요|요)*$/.test(tail))return;
  }else{
    if(!group&&!window.count&&!(period&&(view||s.match(allTime)))&&!continuation)return;
    if(!period&&!group&&!(continuation&&(included||excluded||referring||
      /^(?:내)?(?:총수익|총수입|순수익|순수입|순이익|순익|수익|수입|실수입|지출|경비|쓴돈)(?:은|는|도|로|으로|만|을|를|보여줘|봐줘|알려줘|부탁해|요)*$/.test(s))))return;
  }
  const metric=fields[0]??previous.metric;
  const tip=excluded||s.includes('캐디피')&&!included?false:included?true:continuation?previous.tip:true;
  const range=period?window:continuation?previous:{count:6,includeCurrent:false};
  return {...range,metric,tip};
}
