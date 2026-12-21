import {kst} from './didi-ai.mjs';
import {calendarQuestion} from './didi-calendar.mjs';
import {validPeriod} from './didi-dates.mjs';
import {isHoliday} from './teamhist.mjs';

const all=[0,1,2,3,4,5,6], weekend=[0,6], weekdays=[1,2,3,4,5];
const dow='일월화수목금토';
const validDay=d=>validPeriod(d)&&d.length===10;
const shift=(date,n)=>kst(Date.parse(date),n);
const pad=n=>String(n).padStart(2,'0');
const monthOf=(date,n=0)=>new Date(Date.UTC(+date.slice(0,4),+date.slice(5,7)-1+n,1)).toISOString().slice(0,7);
const monthEnd=d=>shift(monthOf(d,1)+'-01',-1);
const compact=q=>String(q??'').normalize('NFKC').replace(/[\s\p{Cf}]/gu,'')
  .replace(/내일모레/g,'모레')
  .replace(/(?<!\d)(?:(20\d\d)[./-])?(\d{1,2})[./-](\d{1,2})(?!\d)일?/g,
    (_,y,m,d)=>(y?y+'년':'')+m+'월'+d+'일')
  .replace(/(?<!\d)(20\d\d)(\d\d)(\d\d)(?!\d)/g,'$1년$2월$3일');
const skip=/^(?:은|는|을|를|만|도|날)?(?:제외|빼|말고|아닌|피해|거르고|싫어|제끼|하지마|안돼|안되|못쉬)/;
const dateWord=/(?:20\d\d년)?(?:\d{1,2}월|이번달|다음달|이달)?\d{1,2}일|오늘|내일|모레|그?글피/;
const weekdayWord=/[월화수목금토일]요일/;
const windowWord=/다다음주|다음주|이번주|금주|차주|담주|다다음달|다음달|이번달|이달|금월|(?:20\d\d년)?\d{1,2}월|월말|연말/;
const holidayWord=/크리스마스|성탄절|신정|설날|한가위|추석|새해첫날|어린이날|한글날|근로자의날/;
const exclusion=new RegExp('(?:'+dateWord.source+'|'+weekdayWord.source+'|'+holidayWord.source+')'+skip.source.slice(1));
const joiner=/(?:,|·|와|과|이?랑|하고|또는|그리고|및)/;

// A date can be the answer rather than a required input. The caller still
// checks the goal (e.g. leave vs weather), explicit date pairs and safety.
export function rangeSignal(question){
  const s=compact(question);
  if(!s||/마감|기한|신청기간|언제까지(?:휴무)?신청|둘중|두날중|양일중|(?:얼마나|몇번|며칠)쉬었/.test(s))return false;
  if(/연달아|연속|잇달아|붙여서|이어지게|앞으로\d+(?:일|주)|향후\d+(?:일|주)|\d+일(?:동안|간)|[월화수목금토일][,~][월화수목금토일]/.test(s))return true;
  const dates=s.match(new RegExp(dateWord.source,'g'))||[];
  const names=s.match(new RegExp(weekdayWord.source,'g'))||[];
  if((dates.length||names.length||holidayWord.test(s))&&/부터|까지|~|사이/.test(s)||dates.length>2||names.length>1)return true;
  if(exclusion.test(s))return true;
  if(/(?:매주|매번)[월화수목금토일]요일|요일(?:만|중|위주)|주말|평일|주중|공휴일/.test(s))return true;
  if(dates.length||names.length||holidayWord.test(s)||/그날|그때|당일|아까그날|해당일/.test(s))return false;
  return windowWord.test(s)||/앞으로|향후|남은날|남은기간|언제|어느날|어떤날|어떤요일|무슨요일|아무때나|아무날|며칠|몇일|일주일|좋은날|좋을날|괜찮은날|적당한날|나은날|날짜|날들|하루(?:만|추천|골라)|이틀|사흘|[두세]날|휴무(?:일)?(?:좀)?(?:골라|추천)/.test(s);
}

function periodBounds(s,today,prior,hints){
  const tomorrow=shift(today,1), monday=shift(today,-((new Date(today).getUTCDay()+6)%7));
  const match=s.match(windowWord)?.[0];
  const explicit=/앞으로|향후|앞날|다가올/.test(s);
  // A model default must never erase a previous filter on a follow-up.
  const key=match||(explicit?'future':prior?'keep':hints?.period);
  if(['이번주','금주','this_week','다음주','차주','담주','next_week','다다음주'].includes(key)){
    const n=key==='다다음주'?2:/이번|금주|this/.test(key)?0:1;
    return [n?shift(monday,n*7):tomorrow,shift(monday,n*7+6)];
  }
  if(key==='연말')return [tomorrow,today.slice(0,4)+'-12-31'];
  if(['이번달','이달','금월','월말','this_month','다음달','next_month','다다음달'].includes(key)){
    const n=key==='다다음달'?2:/이번|이달|금월|월말|this/.test(key)?0:1;
    const start=n?monthOf(today,n)+'-01':tomorrow;
    return [start,monthEnd(n?start:today)];
  }
  if(match?.endsWith('월')&&/\d/.test(match)){
    const [,year,m]=match.match(/(?:(20\d\d)년)?(\d+)월/);
    const y=year?+year:+today.slice(0,4)+Number(+m<+today.slice(5,7));
    const start=y+'-'+pad(+m)+'-01';
    return validDay(start)?[start<tomorrow?tomorrow:start,monthEnd(start)]:[];
  }
  if(key==='keep'&&prior)return [prior.start,prior.end];
  return [tomorrow,shift(today,11)];
}

function dateValue(token,today,start,end){
  const rel={오늘:0,내일:1,모레:2,글피:3,그글피:4};
  if(Object.hasOwn(rel,token))return shift(today,rel[token]);
  const [,year,m,which,d]=token.match(/^(?:(20\d\d)년)?(?:(\d{1,2})월|(이번달|다음달|이달))?(\d{1,2})일$/);
  let month=start.slice(0,7);
  if(which)month=monthOf(today,which==='다음달'?1:0);
  else if(m)month=(year||+today.slice(0,4)+Number(+m<+today.slice(5,7)))+'-'+pad(+m);
  else if(+d<+start.slice(-2)&&monthOf(start,1)<=end.slice(0,7))month=monthOf(start,1);
  const iso=month+'-'+pad(+d);
  return validDay(iso)?iso:null;
}

// Parse a complete list before applying an exclusion; "목요일과 금요일
// 빼고" excludes both. Only an explicit weekday choice replaces a prior one.
function dayFilter(text,previous,hints){
  if(/요일(?:은|는)?(?:상관없|무관)|모든요일|요일제한없/.test(text))return all.slice();
  const s=text.replace(new RegExp(dateWord.source,'g'),'').replace(/(?:이번|다다음|다음|담)주(?!말)/g,'')
    .replace(/(?<![0-9요])([월화수목금토일])([,·와과])([월화수목금토일])(?:요일)?/g,'$1요일$2$3요일');
  const filter=new RegExp('주말|평일|주중|'+weekdayWord.source,'g');
  const choices=new Set(), omitted=new Set(), group=[];
  for(const m of s.matchAll(filter)){
    const suffix=s.slice(m.index+m[0].length);
    group.push(...(m[0]==='주말'?weekend:m[0].length===2?weekdays:[dow.indexOf(m[0][0])]));
    if(new RegExp('^(?:'+joiner.source+')?(?:'+filter.source+')').test(suffix))continue;
    const target=skip.test(suffix)?omitted:choices;
    if(/^(?:도|까지)?(?:포함|가능|괜찮)/.test(suffix))group.push(...(previous||all));
    group.forEach(d=>target.add(d));
    group.length=0;
  }
  let base=choices.size?[...choices]:previous;
  if(!choices.size&&omitted.size&&base?.every(d=>omitted.has(d)))base=all;
  if(!base)base=omitted.size?all:hints?.days==='weekdays'?weekdays:hints?.days==='weekend'?weekend:all;
  return all.filter(d=>base.includes(d)&&!omitted.has(d));
}

function limits(s,prior,hints){
  const linked=/연속|연달아|붙여서|이어지게|잇달아|붙여줘/.test(s);
  const separate=/(?:연속|연달아)(?:은|으로)?(?:말고|아니|제외|안해도)|따로|띄워서|떨어져/.test(s);
  const count=s.match(/하루|하나만|이틀|둘만|사흘|셋만|나흘|(?:한|두|세|네|\d+)(?:개|곳|번의휴무)|(?:두|세|네)날|\d+일(?=씩|연속|연달아|붙여)/)?.[0];
  const wanted=count?(/하루|하나|^한/.test(count)?1:/이틀|둘|^두/.test(count)?2:/사흘|셋|^세/.test(count)?3:/나흘|^네/.test(count)?4:parseInt(count,10)):null;
  if(wanted!==null&&![1,2,3].includes(wanted))return {error:'한 번에 세 날까지 비교해서 추천할 수 있어요.'};
  const suggested=prior?.limit??hints?.count;
  const limit=wanted??(linked&&!separate?2:[1,2,3].includes(suggested)?suggested:2);
  const consecutive=limit>1&&!separate&&(linked||(prior?.consecutive??hints?.consecutive)===true);
  return {limit,consecutive};
}

export function resolveRange({question,now=Date.now(),prior,hints}){
  const today=kst(now);
  const prev=validDay(prior?.start)&&validDay(prior?.end)&&Array.isArray(prior.weekdays)?prior:null;
  // Mask weekday words until after holiday conversion. Otherwise the calendar
  // reader would resolve the two ends of a weekday span in different weeks.
  let s=compact(calendarQuestion(compact(question).replace(/요일/g,'曜'),now).text).replace(/曜/g,'요일');
  const invalid={error:'비교할 날짜 범위를 달력에서 확인하기 어려워요. 시작일과 마지막 날을 알려 주세요.'};
  if(/지난주|지난달|저번달|저번주|어제|그저께|작년/.test(s)&&!/앞으로|향후|다음|남은|이번/.test(s))
    return {error:'앞으로의 휴무는 내일부터 근무 예상이 있는 날 중에 찾아볼 수 있어요.'};
  s=s.replace(/(?:연속(?:으로)?|연달아|붙여서)(\d+)일(?:간|동안)?/g,'$1일연속')
    .replace(/(\d+)일(?:이상)?(?:연속(?:으로)?|연달아|붙여서)/g,'$1일연속');
  const period=s.replace(new RegExp(dateWord.source,'g'),'');
  let [start,end]=periodBounds(period,today,prev,hints);
  if(!start||!end)return invalid;
  const excluded=new Set(Array.isArray(prev?.excluded)?prev.excluded.filter(validDay):[]);
  const duration=s.match(/(일주일|\d+주(?:일)?|\d+일|하루|이틀|사흘)(간|동안|내에|이내|내로)/)||
    s.match(/(?:앞으로|향후)(일주일|\d+주(?:일)?|\d+일|이틀(?=중|안에)|사흘(?=중|안에))(?!부터|까지|연속|연달아)/)||s.match(/(일주일)/);
  let span;
  if(duration){
    const unit=duration[1];
    span=({하루:1,이틀:2,사흘:3,일주일:7})[unit]??parseInt(unit,10)*(unit.includes('주')?7:1);
    if(!Number.isInteger(span)||span<1||span>366)return invalid;
    s=s.replace(unit+(duration[2]||''),'');
  }
  const wdRange=s.match(/(?<![0-9내요])([월화수목금토일])(?:요일)?(?:부터|~)([월화수목금토일])(?:요일)?(?:까지)?/);
  if(wdRange){
    const a=dow.indexOf(wdRange[1]),b=dow.indexOf(wdRange[2]);
    if(/이번주|금주/.test(s))start=shift(today,-((new Date(today).getUTCDay()+6)%7));
    start=shift(start,(a-new Date(start).getUTCDay()+7)%7);
    end=shift(start,(b-a+7)%7);
    s=s.replace(wdRange[0],'');
  }

  const bounds=[],group=[];
  const dates=new RegExp(dateWord.source,'g');
  for(const m of s.matchAll(dates)){
    const suffix=s.slice(m.index+m[0].length);
    if(/^(?:씩|연속|연달아|붙여)/.test(suffix)&&/^\d+일$/.test(m[0]))continue;
    const from=bounds.at(-1)?.iso||start;
    const iso=dateValue(m[0],today,from,from>end?shift(from,31):end);
    if(!iso)return invalid;
    group.push({iso,suffix});
    if(new RegExp('^(?:'+joiner.source+')(?:'+dates.source+')').test(suffix))continue;
    if(skip.test(suffix))group.forEach(x=>excluded.add(x.iso));
    else if(/^(?:도|은|는)?(?:포함|넣어)/.test(suffix))group.forEach(x=>excluded.delete(x.iso));
    else bounds.push(...group);
    group.length=0;
  }
  if(bounds.length){
    const [first,last]=[bounds[0],bounds.at(-1)];
    if(bounds.length===1){
      if(/^(?:지나고|지나서|지난)(?:부터|나서|이후)?/.test(first.suffix))start=shift(first.iso,1);
      else if(/^(?:부터|~|이후|뒤)/.test(first.suffix))start=first.iso;
      else if(/^까지/.test(first.suffix))end=first.iso;
      else if(/^전/.test(first.suffix))end=shift(first.iso,-1);
      else start=end=first.iso;
    }else if(/^(?:부터|~|이후|사이)/.test(first.suffix)||/^(?:까지|사이)/.test(last.suffix)){
      start=first.iso;end=last.iso;
    }else{
      const selected=bounds.map(x=>x.iso).sort();
      start=selected[0];end=selected.at(-1);
      // The caller will intersect the requested range with the forecast window.
      for(let i=1;i<=11;i++){
        const iso=kst(now,i);
        if(start<iso&&iso<end&&!selected.includes(iso))excluded.add(iso);
      }
    }
  }
  if(span)end=shift(start,span-1);
  if(end<=today)return {error:'그 기간에는 앞으로 남은 날짜가 없어요. 내일부터 근무 예상이 있는 날 중에 찾아볼 수 있어요.'};
  if(!validDay(start)||!validDay(end)||start>end)return invalid;
  const holiday=s.match(/(?:공휴일|빨간날)(.*)$/)?.[1];
  if(holiday!==undefined&&(skip.test(holiday)||/^만/.test(holiday))){
    const only=holiday.startsWith('만')&&!skip.test(holiday);
    for(let i=1;i<=11;i++){
      const iso=kst(now,i);
      if(iso<start||iso>end)continue;
      if(iso>'2028-12-31')return {error:'그 기간의 공휴일 자료가 아직 부족해요.'};
      if(isHoliday(iso.replaceAll('-',''))!==only)excluded.add(iso);
    }
  }
  const days=dayFilter(s,prev?.weekdays,hints);
  if(!days.length)return {error:'지금 조건에는 비교할 요일이 없어요.'};
  const options=limits(s,prev,hints);
  if(options.error)return options;
  return {start,end,weekdays:days,excluded:[...excluded].sort(),...options};
}
