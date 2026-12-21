import { kst } from './didi-ai.mjs';
import { validPeriod } from './didi-dates.mjs';
import { normalizeDidiInput } from './didi-policy.mjs';
import { isHoliday } from './teamhist.mjs';

// Resolve expressions to an actual day before selecting tools. All readers
// then use the same period, independently of the language model or its quota.
const fixed = {
  크리스마스:'12-25', 성탄절:'12-25', 성탄일:'12-25', 엑스마스:'12-25', 'x-mas':'12-25', xmas:'12-25', christmas:'12-25',
  신정:'01-01', 새해첫날:'01-01', 새해첫째날:'01-01', 삼일절:'03-01', 근로자의날:'05-01', 노동절:'05-01',
  어린이날:'05-05', 어버이날:'05-08', 현충일:'06-06', 제헌절:'07-17', 광복절:'08-15',
  개천절:'10-03', 한글날:'10-09', 올해마지막날:'12-31'
};
const lunar = {설날:[1,1],구정:[1,1],추석:[8,15],한가위:[8,15],부처님오신날:[4,8],석가탄신일:[4,8]};
const lunarCache=new Map();
function lunarISO(year,name) {
  const key=year+name;
  if(lunarCache.has(key))return lunarCache.get(key);
  const [month,day]=lunar[name];
  try {
    const format=new Intl.DateTimeFormat('ko-KR-u-ca-dangi',{month:'numeric',day:'numeric',timeZone:'Asia/Seoul'});
    if(format.resolvedOptions().calendar!=='dangi')return null;
    const first=Date.UTC(year,month-1,day);
    for(let d=0;d<65;d++){
      const ms=first+d*86400000;
      const parts=Object.fromEntries(format.formatToParts(ms).map(p=>[p.type,p.value]));
      if(Number(parts.month)===month&&Number(parts.day)===day){
        const iso=kst(ms);
        if(year>=2026&&year<=2028&&!isHoliday(iso.replaceAll('-','')))return null;
        lunarCache.set(key,iso);
        return iso;
      }
    }
  } catch { /* Missing ICU calendar. Ask instead of guessing. */ }
  return null;
}
const names=Object.keys({...fixed,...lunar}).sort((a,b)=>b.length-a.length).join('|');
// Leave the next word intact in both “성탄절 날씨” and “성탄절날 날씨”.
const event=new RegExp('(?:(20\\d\\d|\\d{2})\\s*년\\s*|(올해|올해의|금년|내년|작년|지난해|지난|다가오는|돌아오는|오는|이번)\\s*)?('+names+')(?:\\s*(이브|eve))?(?:\\s*날(?!씨|짜))?','gi');
const shift=(iso,n)=>kst(Date.parse(iso),n);
const WEEK='월화수목금토일';
export function calendarQuestion(raw,now) {
  const today=kst(now),year=+today.slice(0,4);
  let unknown=false;
  const date=iso=>{
    if(!validPeriod(iso)||iso.length!==10){unknown=true;return ' ';}
    return ' '+iso+' ';
  };
  const normalized=normalizeDidiInput(raw);
  const text=normalized
    .replace(/(?:새해\s*첫(?:째)?\s*날|근로자의\s*날|부처님\s*오신\s*날|올해\s*마지막\s*날)/g,v=>v.replace(/\s/g,''))
    .replace(/(?:성탄절?|크리스마스)\s*전야/g,'크리스마스 이브')
    .replace(/설(?=에|때|은|근무|\s*(?:당일|연휴|전날|다음날)|\s*$)/g,'설날')
    .replace(event,(_,y,relative,key,eve)=>{
      key=key.toLowerCase();
      const occurrence=yr=>{
        if(yr<2000||yr>2099)return null;
        const iso=fixed[key]?yr+'-'+fixed[key]:lunarISO(yr,key);
        return eve&&iso?shift(iso,-1):iso;
      };
      const yr=y?+y+(y.length===2?2000:0):year+(relative==='내년'?1:/작년|지난해/.test(relative)?-1:0);
      let iso=occurrence(yr);
      if(iso&&relative==='지난'&&iso>=today)iso=occurrence(yr-1);
      if(iso&&/오는/.test(relative)&&iso<today)iso=occurrence(yr+1);
      if(iso&&!y&&!relative&&iso<today&&today.slice(5,7)==='12'&&
        !/지난|기록|사진|일지|수입|수익|했|였/.test(normalized)) {
        const next=occurrence(yr+1);
        if(next&&(next<=shift(today,11)||lunar[key]&&/근무|순번|출근|날씨|휴무|일할|일해|일\s*돼/.test(normalized)))iso=next;
      }
      return date(iso);
    })
    .replace(/(이번|다음|다다음|저번|지난|지지난)?\s*(?:주(?:에|의)?\s*)?([월화수목금토일])요일(?:날(?!씨|짜))?/g,(_,which,wd)=>{
      const delta=WEEK.indexOf(wd)-(new Date(today).getUTCDay()+6)%7;
      const weeks=({이번:0,다음:1,다다음:2,저번:-1,지난:-1,지지난:-2})[which]??(delta<0?1:0);
      return date(shift(today,delta+weeks*7));
    })
    .replace(/그글피|글피/g,v=>date(shift(today,v==='글피'?3:4)))
    .replace(/(20\d\d-\d\d-\d\d)\s*[(]?\s*\1\s*[)]?/g,'$1 ')
    .replace(/(?:(20\d\d)년\s*)?(\d{1,2})월\s*(\d{1,2})일\s*[(]?\s*(20\d\d-\d\d-\d\d)\s*[)]?/g,
      (all,y,m,d,iso)=>+iso.slice(0,4)===+(y||year)&&+iso.slice(5,7)===+m&&+iso.slice(8)===+d?date(iso):all);
  // A span or a personal occasion cannot be silently mapped to tomorrow.
  const compact=text.replace(/\s/g,'');
  if(/연휴|명절|주말|생일|기념일|대체공휴일|공휴일|월말|월초|연말|연초|어느금요일|다음주|이번주|다다음주|(?:새해|설)(?:에|날|에는|은|때|근무)|휴가(?:전날|다음날)|특별한날/.test(compact)
     && !/\d+월\d+일|\d+[./-]\d+[./-]\d+/.test(compact))unknown=true;
  if(/연휴|주말|명절/.test(compact)&&/20\d\d-\d\d-\d\d/.test(compact)&&!/당일/.test(compact))unknown=true;
  return {text,unknown};
}
