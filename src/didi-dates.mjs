import { kst } from './didi-ai.mjs';

// One KST calendar for single photos, grouped galleries, journals and reports.
// Never let an invalid calendar day roll over to a different record.
export const validPeriod = s => typeof s==='string' && /^20\d\d(?:-(?:0[1-9]|1[0-2])(?:-(?:0[1-9]|[12]\d|3[01]))?)?$/.test(s)
  && (s.length!==10 || new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s);
const pad=n=>String(n).padStart(2,'0');
const shift=(iso,n)=>kst(Date.parse(iso),n);
const offsetMonth=(today,n)=>{
  const year=Number(today.slice(0,4)), month=Number(today.slice(5,7));
  return new Date(Date.UTC(year,month-1+n,1)).toISOString().slice(0,7);
};
const relativeDay=/그다음날|다음날|그담날|이튿날|전날|하루전(?!체)|하루뒤/;
export const mentionsDay=s=>relativeDay.test(s)||/오늘|금일|어제|그제|그저께|내일|모레|\d+일|\d+[./-]\d+|(?<!\d)20\d{6}(?!\d)/.test(s);
export function dateFollowup(s) {
  const core=s.replace(/^(?:그럼|그러면|이번엔|이번에는|아니|이제|다시)[,，]?/,'')
    .replace(/^(20\d\d-\d\d-\d\d|\d+월\d+일|\d+일|내일|모레|오늘|그?다음날|그?전날|그날|이튿날)(?:의?(?:다음날|전날|이튿날|하루뒤|하루전))?(?:당일|날|때)?에?/,'$1')
    .replace(/(?:은|는|도|(?<=일)날|날짜|의|걸|거|꺼|것|만|으로|로|이야|인데|입니다|이에요|이요|요|어때|줘|보여줘|알려줘|부탁해|같이|똑같이|다시|해줘|바꿔줘|얼마야|조회해줘|확인해줘|보여주세요|해줄래|볼래|\.)+$/,'');
  return /^(?:그날|그때|그달|같은날|그?다음날|그담날|이튿날|그?전날|하루전|하루뒤|오늘|어제|그제|그저께|내일|모레|(?:이번달|이달|지난달|저번달)(?:\d+일)?|올해|작년|(?:(?:20)?\d{2}년|작년|올해|지난해)?(?:\d+월(?:\d+일)?|\d+일|(?:(?:20)?\d{2}[./-])?\d{1,2}[./-]\d{1,2}일?)|20\d{6}|20\d\d(?:-\d\d)?)$/.test(core);
}

function calendarDate(s,today,prev,pastDays) {
  const year=+today.slice(0,4);
  const rel=s.match(/그저께|그제|어제|오늘|금일|내일|모레/)?.[0];
  if(rel) return shift(today,({그저께:-2,그제:-2,어제:-1,오늘:0,금일:0,내일:1,모레:2})[rel]);
  if(/지난달|저번달|전월/.test(s)) return offsetMonth(today,-1);
  if(/이번달|금월|이달/.test(s)) return today.slice(0,7);
  if(/다음달/.test(s)) return null;
  const isoMonth=s.match(/(?:^|[^\d])(\d{4}-\d{2})(?!\d)/);
  if(isoMonth) return isoMonth[1];
  const y=s.match(/(\d+)년/),m=s.match(/(\d+)월/),d=s.match(/(\d+)일/);
  const explicitYear=!!y||/작년|지난해|올해|금년|내년/.test(s);
  const yyyy=y?Number(y[1]):/작년|지난해/.test(s)?year-1:/내년/.test(s)?year+1:year;
  if(m||d) {
    const sameMonth=!m&&!explicitYear&&prev?.length>=7;
    const month=sameMonth?prev.slice(0,7):yyyy+'-'+(m?pad(m[1]):today.slice(5,7));
    if(!d) return month;
    const chosen=month+'-'+pad(d[1]);
    // Past-only records can cross New Year. Only infer the previous occurrence
    // when no year was given and it lies inside this service's retention period.
    if(!explicitYear&&!sameMonth&&Number.isSafeInteger(pastDays)&&pastDays>0&&chosen>today) {
      const past=(m?(year-1)+'-'+pad(m[1]):offsetMonth(today,-1))+'-'+pad(d[1]);
      if(validPeriod(past)&&past>=shift(today,1-pastDays)&&past<=today) return past;
    }
    return chosen;
  }
  if(explicitYear) return String(yyyy);
  if(/^20\d\d(?!\d)/.test(s)) return s.slice(0,4);
  if(/그달|같은달/.test(s)) return prev?.length>=7?prev.slice(0,7):null;
  if(/그날|그때|같은날|해당일/.test(s)) return prev?.length===10?prev:null;
  return undefined;
}

export function periodOf(s,today,prior,pastDays=0) {
  const prev=validPeriod(prior)?prior:null;
  // Additive 까지 attached to an income component is not a calendar boundary.
  s=s.replace(/(팁|캐디피|지출|경비|수당|수수료|보너스|기름값)까지/g,'$1포함')
    .replace(/이날(?!짜)/g,'그날');
  if(/부터|까지|주일|지난주|이번주|다음주|주말|최근|분기|상반기|하반기|요일|\d+개월|[~～]/.test(s.replace(/목표(?:금액|액)?까지/g,'목표'))) return null;
  const t=s.replace(/그날짜/g,'그날')
    .replace(/(?<!\d)(20\d\d)(\d\d)(\d\d)(?!\d)/g,'$1년$2월$3일')
    .replace(/(?<!\d)(?:(\d{4}|\d{2})[./-])?(\d{1,2})[./-](\d{1,2})(?!\d)일?/g,
      (_,year,month,day)=>(year?year+'년':'')+month+'월'+day+'일')
    .replace(/(?<!\d)(\d\d)년(?=\d+월)/g,'20$1년')
    .replace(/(이번달|이달|금월|저번달|지난달|전월|다음달)의?(\d{1,2})일/g,(_,which,day)=>{
      const offset=/저번달|지난달|전월/.test(which)?-1:which==='다음달'?1:0;
      return offsetMonth(today,offset).replace('-','년')+'월'+day+'일';
    });
  if((t.match(/오늘|금일|어제|그제|그저께|내일|모레|이번달|저번달|지난달|이달|다음달|\d+월(?:\d+일)?|\d+일/g)||[]).length>1) return null;
  const parsed=calendarDate(t,today,prev,pastDays);
  if(parsed!==undefined&&!validPeriod(parsed)) return null;
  const relative=t.match(relativeDay)?.[0];
  if(!relative) return parsed;
  const anchor=parsed||prev;
  if(anchor?.length!==10) return null;
  const date=shift(anchor,relative.includes('전')?-1:1);
  return validPeriod(date)?date:null;
}
