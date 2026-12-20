import { kst } from './didi-ai.mjs';
import { settlement, didiTools } from './didi-tools.mjs';
import { validPeriod, periodOf, dateFollowup, mentionsDay } from './didi-dates.mjs';
import { cartIn, continuesPhotos } from './didi-photos.mjs';
import { dayGallery } from './didi-gallery.mjs';
import { readRecord } from './didi-records.mjs';

// Each reader is explicitly registered. A single utterance can select several.
// Client context contains filters only. Nothing from it is a record or a tool call.
const readers=[
  ['journal','근무일지',/일지|일기|근무(내역|기록|일수|일자|했|상태|한날|한횟수)|몇일일했|며칠(?:이나)?(?:출근|근무|일했)|(?:몇번|얼마나)(?:근무|일했)|라운[드딩](내역|기록)|무슨코스|어느코스|몇부(였|했|뛰|돌)/],
  ['duty','당번',/당번|벌당/],
  ['memo','메모',/메모|기분기록|기분이(어땠|어땟)|남긴글/],
  ['check','점검',/체크리스트|점검|체크상태|체크했|미완료|체크항목|반납(은|을)?(상태|확인|완료|했|됐|처리)|인수(했|상태|확인)|충전(기|했|여부|상태)|고장|이상유무|반납증/],
  ['mileage','운행일지',/주행|운행(거리|일지)|유류비|기름값|몇킬로|몇km|누적거리/],
  ['goal','수입 목표',/목표(?!설정)|달성(률|율|했|도)/],
  ['costs','지출',/지출|쓴돈|얼마썼|경비|소비내역|비용내역/],
  ['breakdown','부별 캐디피',/부별|부마다|부당수익|부당수입/]
];
const allKinds=['cart','club'];
const forecastReaders=[['work','근무 순번'],['weather','날씨'],['leave','출발'],['gear','준비물'],['rain','비 대비'],['ahead','대기 인원'],['gap','추가 팀']];
const safeIds=[...readers.map(r=>r[0]),'gallery','pay',...forecastReaders.map(r=>r[0])];
const formatPeriod=p=>p.slice(0,4)+'년'+(p.length>=7?' '+Number(p.slice(5,7))+'월':'')+(p.length===10?' '+Number(p.slice(-2))+'일':'');
const askDate=()=>({answer:'어느 날을 볼까요? “11월 27일”처럼 하루를 알려주세요. 날짜가 생각나지 않으면 카트 번호로도 사진을 찾을 수 있어요.',uncertain:true});
const validSide=x=>['all','before','after'].includes(x)?x:'all';

function leg(s) {
  const both=/전[·/,&와과및이랑하고]*후/.test(s);
  const before=/인수|받을때|받았을때|타기전|시작|전(?:사진|것|꺼|거|만|은|을|도|,|에찍|$)/.test(s);
  const after=/반납|반환|끝나|끝난|마치|종료|내릴때|후(?!보)/.test(s);
  if(both || before&&after) return 'all';
  return before?'before':after?'after':/전부|전체|모두|둘다/.test(s)?'all':'';
}
function galleryFilters(s,context,repeat,numbers,check,summary) {
  const last=context?.intent==='bundle' && Array.isArray(context.ids) && context.ids.includes('gallery');
  const archive=context?.intent==='photos';
  const previous=last && Array.isArray(context.subjects)?allKinds.filter(x=>context.subjects.includes(x)):[];
  const priorSides=Object.fromEntries(allKinds.map(k=>[k,validSide(context?.sides?.[k])]));
  const part=s.match(/([123])부(?!별)/)?.[1]||'';
  const cart=cartIn(s);
  const tagged=s.split(/(?:말고|빼고|아니라)/).at(-1).replace(/골프채|골프백|캐디백/g,'클럽').replace(/카트기/g,'카트')
    .replace(/(?:라운[드딩]|운행|촬영)(전후|전|후)(카트|클럽)/g,'$2$1사진');
  const mentions=[...tagged.matchAll(/카트|클럽/g)];
  const cuts={};
  for(let i=0;i<mentions.length;i++){
    const m=mentions[i], key=m[0]==='카트'?'cart':'club';
    const tail=tagged.slice(m.index+2,mentions[i+1]?.index);
    if(key==='cart' && numbers && /^(?:는|가|의)?(?:번호|몇번)/.test(tail) &&
      !/사진|이미지|인수|반납|전후/.test(tail)) continue;
    cuts[key]=leg(tail)||cuts[key]||'';
  }
  const named=allKinds.filter(k=>k in cuts);
  const explicit=/사진|포토|이미지|찍은|촬영|찍었|찍어둔|찍어놓/.test(s);
  const side=leg(tagged);
  const select=explicit || (!check && !summary && (named.length>0 && (!numbers||!!side)
    || (last && (!!side||part||/^(그럼)?(클럽|카트|골프채)(만|도|은|는)/.test(s)))));
  let subjects=select?(named.length?named:previous.length?previous:allKinds):[];
  if(repeat) subjects=previous;
  if(/인수|반납/.test(s) && !named.length && !repeat && !check) subjects=['cart'];
  if(part && !named.length && !repeat && (last||explicit)) subjects=['club'];
  if(cart && !named.length && last && !repeat && !/클럽/.test(tagged)) subjects=['cart'];
  const sides={};
  for(const k of allKinds) sides[k]=repeat?priorSides[k]:cuts[k]||side||'all';
  const reset=mentionsDay(s)||/\d+[년월]|전체카트|다른카트|모든카트|카트(전체|전부)|모든부|전체부|번호상관없이/.test(s);
  const keep=repeat || ((last||archive) && !reset && !numbers);
  return {numbers:repeat?context.numbers===true:numbers,subjects,sides,
    cart:cart || (keep && typeof context.cart==='string' && /^\d{1,4}$/.test(context.cart)?context.cart:''),
    part:part || (keep && typeof context.part==='string' && /^[123]$/.test(context.part)?context.part:'')};
}

export async function executeRequest({deps,uid,question,context,now,answer,selected}) {
  const s=question.normalize('NFKC').toLowerCase().replace(/(\d)\s+(?=\d)/g,'$1,')
    .replace(/[\s!?ㅋㅎ]/g,'').replace(/^디디야?/,'');
  const previous=context?.intent==='bundle' && Array.isArray(context.ids);
  const prior=validPeriod(context?.period)?context.period:validPeriod(context?.iso)?context.iso:undefined;
  const today=kst(now);
  const ids=new Set();
  const summary=/하루(기록|정리|요약|리포트|보고|내역)|그날(자료|기록|어땠|뭐했)|(?:일간|일일|근무|라운드|오늘|어제)요약|하루를?한눈에/.test(s);
  const numbers=summary || /카트(?:는|가|의|가대체)?(?:번호|몇번|몇호|뭐였)|몇번(?:짜리)?카트|무슨카트|어떤카트|몇호차|카트뭐탔|탄카트가뭐|몇번탔|(?:탄|탔던|운전한|사용한)카트(?:는|가|뭐야|알려줘|뭔지|였지|\.)*$/.test(s);
  const pdf=selected?.pdf||/pdf|피디에프|피디애프|피뎁|정산서|계산서|인쇄|출력|파일로/.test(s);
  const money=/수익|수입|매출|번돈|얼마벌|얼마나벌|얼마받|벌었|캐디피|정산|순이익|순익|팁|벌이/.test(s);
  const income=money || pdf || (previous && /뽑아|문서로/.test(s));
  const repeat=previous && dateFollowup(s);
  if (repeat) for(const id of safeIds) if(context.ids.includes(id)) ids.add(id);
  if(summary) for(const id of ['journal','check','pay']) ids.add(id);
  for (const [id,,cue] of readers) if (cue.test(s)) ids.add(id);
  if(ids.has('mileage') && !/근무|근태|일했/.test(s)) ids.delete('journal');
  if(/(?:지출|경비)(?:은|을)?(?:제외|빼|없이)/.test(s) || (pdf&&!/지출내역|항목별/.test(s))) ids.delete('costs');
  if(/근무일수|출근일수|근무한날|일한날|몇번일|근태/.test(s)) ids.add('journal');
  const image=/사진|찍은|촬영|카트|클럽|골프채|이미지|포토|골프백|캐디백/.test(s);
  const both=/카트/.test(s)&&/클럽|골프채|골프백|캐디백/.test(s);
  const fromAlbum=previous && context.ids.includes('gallery');
  const filters=galleryFilters(s,context,repeat,numbers,ids.has('check'),summary);
  const wantsCompare=selected?.compare || /전후(?:사진)?비교|비포애프터/.test(s) || (/전후비교|나란히|비교|대조|양쪽|붙여서/.test(s) &&
    (image || fromAlbum || context?.intent==='photos') && !/수입|수익|지출/.test(s));
  if(wantsCompare) {
    const target=/카트|클럽|골프채|골프백|캐디백/.test(s);
    const last=fromAlbum&&Array.isArray(context.subjects)?allKinds.filter(k=>context.subjects.includes(k)):
      allKinds.filter(k=>context?.kind===k);
    filters.subjects=target&&filters.subjects.length?filters.subjects:last.length?last:allKinds;
    filters.sides={cart:'all',club:'all'};
    ids.add('gallery');
  }
  const dated=mentionsDay(s)||/같은날/.test(s);
  const browsing=/최근|마지막|최신|언제|모르겠|기억|예전|지난번|탄적|탔던|탔을때|그전(?!날)|이전거|다른날|다음거/.test(s);
  const archiveFollow=!selected && fromAlbum && !dated && !income && !ids.size && !numbers && !both &&
    (browsing||(!image&&!leg(s)&&!filters.cart&&continuesPhotos(s)));
  if(archiveFollow) {
    const kind=filters.subjects.length===1?filters.subjects[0]:context.subjects?.length===1?context.subjects[0]:'all';
    return didiTools(deps,uid,question,{intent:'photos',period:prior,kind,cart:filters.cart,part:filters.part,
      side:validSide(context.sides?.[kind])},now);
  }
  // Preserve the archive search (including vague dates, previous/next and cart corrections).
  const narrowed=fromAlbum && (image || !!filters.cart&&/\d+번/.test(s) ||
    /^(그럼|그러면)?(그날|그때|그중|거기서|둘다)?(라운[드딩])?(전|후|인수|반납|끝나고|[123]부|모두)/.test(s));
  if(numbers || (image && (both||income||ids.size||previous||(/전후|전·후|전\/후/.test(s)&&dated))) || narrowed) {
    if(numbers || filters.subjects.length) ids.add('gallery');
  }
  if (income && (ids.size || (previous && !/분석|차트|그래프|설정|비교/.test(s)))) ids.add('pay');
  if(selected) {
    // The only model effects are validated reader IDs and bounded options.
    // All identifiers, dates, cart numbers, slots and data remain server-resolved.
    if(!selected.readers.includes('mileage')&&!/운행|주행|거리|km/.test(s))ids.delete('mileage');
    for(const id of selected.readers) if(safeIds.includes(id)) ids.add(id);
    if(selected.numbers) filters.numbers=true;
    if(selected.subjects.length && !wantsCompare) filters.subjects=selected.subjects;
    if(selected.subjects.length===1 && wantsCompare) filters.subjects=selected.subjects;
    if(selected.numbers&&!selected.subjects.length&&!/사진|찍|촬영/.test(s))filters.subjects=[];
  }
  const sameDay=prior?.length===10 && /그날|그때|같은날/.test(s);
  if (!ids.size && !(sameDay && (previous||context.intent==='photos'||context.intent==='ledger'))) return null;
  if (/다른(?!날|날짜|때|거|것|사진|카트)|동료|타인|남의|언니|오빠|형님|친구|님|회원번호|누구|누가|명단|관리자|전직원|전체회원|연락처|비밀번호|전화번호|분실물|개인정보|영수증|계좌|삭제|취소해|지워|수정해|변경해|카톡|보내줘|전송|공유해|이메일/.test(s))
    return {answer:'디디는 로그인한 본인 기록만 찾아드려요. 기록을 변경하거나 외부로 보내지는 않아요.',uncertain:true};
  if (/근무순서|근무순번|배치표|순번|내순서|앞에몇명/.test(s)) ids.add('work');
  if (/날씨|기온|기상|예보|강수|바람|풍속|몇도|비올/.test(s)) ids.add('weather');
  if (/출발시간|언제출발|언제나가/.test(s)) ids.add('leave');
  if (/옷차림|준비물/.test(s)) ids.add('gear');
  if(!ids.size) return null;
  const pastOnly=ids.has('gallery')||ids.has('check');
  let period=periodOf(s,today,prior,pastOnly?deps.retainDays?.():0);
  // A cart number without a date is evidence for which day to read. Do
  // not pair its photos with today's clubs or settlement by default.
  const search=ids.has('gallery') && !dated && !repeat && !sameDay &&
    (browsing || (cartIn(s) && (both || !fromAlbum || !/그중|만$/.test(s))));
  let foundDay=false;
  if(search && (period!==null || /최근|그때/.test(s))) {
    const days=deps.retainDays();
    if(!Number.isSafeInteger(days)||days<1) return askDate();
    const since=kst(now,1-days);
    const range=validPeriod(period)&&period.length<10?period:'';
    let rows;
    try { rows=deps.cartcheck.photoHistory(uid,since,today); }
    catch {return {answer:'지금은 날짜를 찾을 수 없어요. 잠시 후 다시 시도해 주세요.',uncertain:true};}
    const selected=rows.filter(row=>validPeriod(row?.date)&&row.date.length===10 && row.date>=since &&
      row.date<=today && row.date.startsWith(range) && (filters.cart ?
        row.carts?.some(c=>Number(c.no)===Number(filters.cart)) : Object.values(row.photos||{}).flat().some(Boolean)))
      .sort((a,b)=>b.date.localeCompare(a.date))[0];
    if(!selected) return {answer:(filters.cart?filters.cart+'번 카트와 일치하는 ':'')+'라운드 기록을 보관 기간 안에서 찾지 못했어요.',uncertain:true};
    period=selected.date;
    foundDay=true;
  }
  const daily=['check','gallery','memo',...forecastReaders.map(r=>r[0])].some(x=>ids.has(x))||summary;
  const monthly=ids.has('goal')||ids.has('mileage')||ids.has('breakdown')||ids.has('costs')||ids.has('pay')||/며칠|일수/.test(s);
  if(period===undefined && prior && (previous || context?.intent==='photos' || /그날|그때|그중|그럼|그달|도보여|같이/.test(s))) {
    const nextService=selected&&!/그날|그때|그중|그럼|그달|도보여|같이|거기|그래서|도해줘|그리고/.test(s);
    if(!nextService || wantsCompare)period=prior;
  }
  if(period===undefined) period=!daily && monthly ? today.slice(0,7):today;
  if(!validPeriod(period)) return {...askDate(),context:{intent:'bundle',ids:[...ids],...filters}};
  const result={context:{intent:'bundle',period,ids:[...ids]},uncertain:false};
  if(selected?.choices?.length) {result.choices=selected.choices;result.signals=['shortcut'];}
  if(period.length===10) result.context.iso=period;
  const parts=[];
  const append=(title,body)=>{if(body) parts.push((title?'['+title+'] ':'')+body);};
  async function run(title,fn) {
    try {await fn();}
    catch {append(title,'지금은 불러오지 못했어요. 잠시 후 다시 확인해 주세요.');result.uncertain=true;}
  }
  if(ids.has('gallery')) {
    Object.assign(result.context,filters);
    await run('라운드',()=>{
      if(period.length!==10) {append('라운드','카트 번호와 사진은 날짜를 하루로 좁혀 주세요.');result.uncertain=true;return;}
      if(filters.part && filters.subjects.length===1 && filters.subjects[0]==='cart') {
        append('카트','카트는 근무 부와 자동으로 연결되지 않아요. 번호를 알려주시거나 그날 카트 전체로 찾아보세요.');result.uncertain=true;return;
      }
      const data=dayGallery({deps,uid,period,now,...filters});
      append('',data.answer);
      if(data.photos.length) result.photos=data.photos;
      if(data.groups.length) result.groups=data.groups;
      result.uncertain ||= data.uncertain;
    });
  }
  for(const [id,title] of readers) if(ids.has(id)) await run(title,()=>{
    const span=id==='goal'||id==='mileage'?period.slice(0,7):period;
    const label=span!==period?formatPeriod(span)+' '+title:title;
    append(label,readRecord(id,{deps,uid,period:span,now}));
  });
  if(ids.has('pay')) await run('정산',()=>{
    const keep=previous && context.ids.includes('pay') && !money;
    const options={
      tip:keep?context.options?.tip!==false:!/팁(?:은|을)?(?:제외|빼|없이)|캐디피만/.test(s),
      exp:keep?context.options?.exp===true:/지출|경비|순이익|순수익|순익|정산서|정산내역/.test(s)&&!/지출(?:은|을)?(?:제외|빼|없이)/.test(s)
    };
    if(selected?.expenses) options.exp=true;
    if(selected?.noTip) options.tip=false;
    const response=settlement(deps,uid,period,pdf||/뽑아|문서로/.test(s),options);
    result.context.options=options;
    append('',response.answer);
    if(response.report) result.report=response.report;
    if(response.action) result.action=response.action;
    result.uncertain ||= !!response.uncertain;
  });
  for(const [intent,title] of forecastReaders) {
    if(ids.has(intent)) await run(title,async()=>{
      if(period.length!==10||period<today||period>kst(now,2)) {
        append(title,'오늘부터 모레까지 하루씩 확인할 수 있어요.');result.uncertain=true;return;
      }
      append(title,await answer(deps,uid,now,{intent,iso:period,wind:selected?.wind||/바람|풍속/.test(s)}));
    });
  }
  result.answer=(foundDay?'최근 기록을 찾았어요. ':'')+formatPeriod(period)+' ⛳\n'+parts.join('\n\n');
  const next=[];
  if(period.length===10 && period<=today) {
    if(!ids.has('gallery') || !filters.subjects.length) next.push(['전후 사진 보기','카트 번호와 카트·클럽 전후 사진 보여줘']);
    if(!ids.has('journal')) next.push(['근무일지','근무일지 알려줘']);
    if(!ids.has('check')) next.push(['반납 점검','카트 반납 점검 상태 알려줘']);
    if(!ids.has('pay')) next.push(['수익 확인','수익 알려줘']);
  } else if(period.length===7) {
    if(!ids.has('journal')) next.push(['근무일수','근무일수 알려줘']);
    if(!ids.has('goal')) next.push(['목표 달성률','목표 달성률 알려줘']);
    if(!ids.has('costs')) next.push(['지출','지출 알려줘']);
    if(!ids.has('pay')) next.push(['수익 확인','수익 알려줘']);
  }
  result.followups=next.map(([label,q])=>({label,question:period+' '+q}));
  return result;
}
