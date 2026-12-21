import { kst } from './didi-ai.mjs';
import { dateFollowup, validPeriod } from './didi-dates.mjs';
import { departureQuestion } from './didi-routes.mjs';

// Resolve relative dates before Korean spacing is collapsed. In particular,
// "3일 전" is a relative day, "11월 3일 전 사진" is the before view on Nov 3.
export function prepareQuestion(text, now) {
  const today=kst(now);
  const shift=n=>kst(Date.parse(today),n);
  const days={사흘:3,이틀:2,나흘:4,일주일:7};
  const q=text.normalize('NFKC').trim().replace(/내일\s*모레/g,'모레')
    // Resolve sky conditions only in a weather question. "하늘" alone may
    // be a name or the subject of a photograph. Keep all date/owner cues.
    .replace(/(^|필드|골프장|코스|리버힐|바깥|밖|오늘|내일|모레|그날|같은\s*날|아침|오전|오후|저녁|[0-9]일|요일)(\s*(?:의|쪽|에(?:서|는)?|은|는|도)?\s*)하늘(?:\s*상태)?(?=\s*(?:이|가|은|는|도)?\s*(?:좀\s*)?(?:어때|어떻|어떠|어떨|맑|흐리|흐려|흐린|흐릴|화창|괜찮|개었|개일|쨍쨍|꾸물))/g,'$1$2날씨')
    .replace(/(?:사흘|이틀|나흘|일주일|\d{1,4}\s*일|\d{1,2}\s*주(?:일)?)\s*(?:전(?!체|후|부터|까지|의?날짜)|뒤|후)/g,(v,index,source)=>{
      const prefix=source.slice(0,index).trimEnd();
      if(/(?:\d|월|달|년|[./-])$/.test(prefix))return v;
      const unit=v.replace(/\s/g,'').slice(0,-1);
      const count=days[unit]??(parseInt(unit,10)*(unit.includes('주')?7:1));
      return ' '+shift(v.endsWith('전')?-count:count)+' ';
    });
  // A replacement is a new filter, not a request to edit a stored record.
  return q.replace(/((?:\d{1,2}월\s*)?\d{1,2}일|어제|오늘|내일|모레|이번\s*달|지난\s*달|\d{1,2}월|\d{1,4}번(?:\s*카트)?|[123]부)\s*(?:(?:이\s*)?아니(?:라|고)|말고)\s*(?=(?:\d|어제|오늘|내일|모레|이번\s*달|지난\s*달|저번\s*달))/g,
    (v,old,i,source)=>old.includes('월')&&old.includes('일')&&/^\d{1,2}일/.test(source.slice(i+v.length))?old.split('월')[0]+'월 ':'');
}

// The booking timetable may be missing or older than the board. Use the
// posted format only for its own date, never to infer the crew mix.
function withBoardFormat(f,lookup) {
  const iso=f?.boardISO;
  const day=iso&&Array.isArray(f.days)&&f.days.find(d=>d?.iso===iso);
  if(!day)return f;
  const multiple=['1','2','3'].filter(p=>f.board?.[p]?.rows?.length).length>1;
  let single=!!day.danbu&&!multiple;
  try { single ||= !!lookup?.(iso); } catch { /* Use the available tables. */ }
  if(single===!!day.danbu)return f;
  return {...f,days:f.days.map(d=>d===day?{...day,danbu:single}:d)};
}

// Never memoize a record across requests. A multi-reader turn can reuse one
// immutable snapshot even when several tools ask for it with equal arguments.
export function turnData(deps) {
  const read=(owner,name,project=x=>x)=>{
    if(typeof owner?.[name]!=='function')return owner?.[name];
    const hits=new Map();
    return (...args)=>{
      const key=JSON.stringify(args);
      if(!hits.has(key)) hits.set(key,project(owner[name](...args)));
      return hits.get(key);
    };
  };
  const view=(owner,names)=>owner&&Object.create(owner,Object.fromEntries(names.map(n=>[n,{value:read(owner,n)}])));
  const data=view(deps,['rounds','getProfile','provisionalCardFor','dutyForToday']);
  const danbuPartOn=read(deps,'danbuPartOn');
  return Object.defineProperties(data,{
    danbuPartOn:{value:danbuPartOn},
    forecastFor:{value:read(deps,'forecastFor',f=>withBoardFormat(f,danbuPartOn))},
    cartcheck:{value:view(deps.cartcheck,['photoHistory','getDay'])},
    ledger:{value:view(deps.ledger,['summary'])},
    journal:{value:view(deps.journal,['listJournal'])},
    weather:{value:view(deps.weather,['getDaily','getHourly'])}
  });
}

export const forecastIds=['work','ahead','gap','leave','weather','gear','rain'];
// Parallel the app readers in forecast.mjs and weather.mjs, including today.
export function forecastWindow(now,iso) {
  const offset=(Date.parse(iso)-Date.parse(kst(now)))/86400000;
  return {work:offset>=0&&offset<12,daily:offset>=0&&offset<8,hourly:offset>=0&&offset<2};
}
export const forecastTurn=c=>forecastIds.includes(c?.intent)||['wind','both','why','cancel'].includes(c?.intent)||
  (c?.intent==='bundle'&&Array.isArray(c.ids)&&(!c.ids.length||c.ids.some(id=>forecastIds.includes(id))));

export function forecastGoals(s) {
  const ids=[];
  if(/순번|근무순서|내순서|배치표|몇순위|내차례는|내배치|몇번째|몇번스페어/.test(s)||
    /(?:그날|같은날|해당일|그때|일|근무)(?:은|는|에|내가|나|내|일|순서|이|가)*몇번/.test(s)&&!/카트|클럽|사진|탔|일했|몇번일/.test(s)||
    /업무|근무(?!일지|내역|기록|일수|일자|했|상태|한날|한횟수|요약|기간|수칙|표이름)|출근(?!일수|일지|기록)|일해|일하니|일할|일있|일(?:이)?(?:돼|되|될)|일나가|티오프|티타임|스페어|나가야돼|쉬는날|휴무|일정/.test(s)
    && !/며칠|몇번일|취소|우천휴장|휴장|신청|근무한|얼마나근무/.test(s)) ids.push('work');
  if(/앞에?(?:대기|기다리는사람|사람|남은사람|대기자)?(?:이|가|는)?(?:몇명|몇사람|몇분)|앞사람|앞에.*인원/.test(s)) ids.push('ahead');
  if(/몇팀.*(?:더|들어|늘|추가)|(?:더|추가|예약).*몇팀/.test(s)) ids.push('gap');
  if(departureQuestion.test(s)) ids.push('leave');
  if(/날씨|기온|기상|예보|강수|바람|풍속|몇도|비올|비가올|눈올|춥|추울|추워|덥|더울|더워|쌀쌀|한파|안개|[비눈](?:는|가|이|도)?(?:오|와|올|온대|온다고|내려|내린대)|우천|휴장/.test(s)) ids.push('weather');
  if(!ids.includes('weather')&&/[비눈]소식/.test(s)) ids.push('weather');
  if(/옷차림|준비물|뭐입|복장|패딩|외투|핫팩|입을까|입을옷|옷은|장갑/.test(s)) ids.push('gear');
  if(/우산|우비/.test(s)) ids.push('rain');
  return ids;
}

export function fastFollowup(q,context) {
  const s=q.replace(/[\s!?.,~]/g,'').replace(/^디디야?/,'');
  if(!context||!['photos','ledger','bundle'].includes(context.intent))return false;
  const album=context.intent==='photos'||(Array.isArray(context.ids)&&context.ids.includes('gallery'));
  // Inside an album, "when I returned it" is a filter, while a question
  // asking whether the return was completed still goes to the checklist.
  if(album && /^(?:그럼|그러면|아니|다시|그날|그때|그중|거기서|카트|클럽|라운딩?|라운드)*(?:인수|반납|반환|받을|받았을|타기전|끝난|끝나고|내릴|전|후)(?:할|한|했을|했을때|하던|때|당시|하고|나서|찍은|찍어둔|거|것|걸|꺼|사진|만|좀|도|을|를|으로|다시|보여줘|알려줘|볼래|요)*$/.test(s))return true;
  if(album && /^(?:아까|그럼|그러면|목록|중에?|그중에?|보여준|거|말인데|그거|사진|날짜|촬영일)*(?:첫|두|세|네|다섯|\d{1,2})번째(?:꺼|거|걸|만|로|도|보여줘|볼래|요)*$/.test(s))return true;
  if(dateFollowup(q.replace(/[\s!?]/g,'')))return true;
  const rest=s.replace(/아니|다시|그럼|그러면|이번엔|그날|그때|그중|그리고|말고|[123]부|\d{1,4}번|다른날|그전거|다음거|더이전|그이전|카트|클럽|골프채|전후|인수|반납|라운드전|라운드후|전부|전|후|모두|사진|비교|팁|수입|수익|경비|지출|순수익|순수입|pdf|포함|제외|빼고|빼줘|넣고|넣어|계산|정산|으로|만|은|는|도|해줘|해줄래|보여줘|줘|알려줘|부탁해|요/gi,'');
  return s.length>0&&!rest;
}

export function inheritedPeriod(context,ids,s,today) {
  const prior=validPeriod(context?.period)?context.period:validPeriod(context?.iso)?context.iso:null;
  if(!prior)return;
  const forecast=[...ids].some(id=>forecastIds.includes(id));
  if(/그날|그때|그달|그중|해당일|같은날/.test(s))return prior;
  if(forecast)return forecastTurn(context)&&prior.length===10?prior:undefined;
  if(forecastTurn(context)&&prior>today)return;
  if(!['bundle','ledger','photos'].includes(context.intent))return;
  if(prior.length<10&&[...ids].some(id=>['gallery','memo','check'].includes(id)))return;
  return prior;
}
