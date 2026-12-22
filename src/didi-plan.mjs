import { kst } from './didi-ai.mjs';
import {dayView} from './didi-day-view.mjs';
import { settlement, settlementOptions, repeatSettlementPdf, ledgerPresentation } from './didi-tools.mjs';
import { validPeriod, periodOf, dateFollowup, mentionsDay } from './didi-dates.mjs';
import { cartIn, cartPosition, choosePhotoDay, photoOrdinal, photoPair, photoSide as leg, resolvePhotoMonth } from './didi-photos.mjs';
import { forecastIds, forecastGoals, inheritedPeriod, forecastTurn, forecastWindow } from './didi-turn.mjs';
import { dayGallery } from './didi-gallery.mjs';
import { readRecord } from './didi-records.mjs';
import { forecastDate } from './didi-coach.mjs';

// Each reader is explicitly registered. A single utterance can select several.
// Client context contains filters only. Nothing from it is a record or a tool call.
const readers=[
  ['journal','근무일지',/일지(?!출)|일기|근무(내역|기록|일수|일자|했|상태|한날|한횟수)|몇일일했|며칠(?:이나)?(?:출근|근무|일했)|(?:몇번|얼마나)(?:근무|일했)|라운[드딩](내역|기록)|무슨코스|어느코스|몇부(였|했|뛰|돌)/],
  ['duty','당번',/당번|벌당/],
  ['memo','메모',/메모|기분기록|기분이(어땠|어땟)|남긴글/],
  ['check','점검',/체크리스트|점검|체크상태|체크했|미완료|체크항목|반납(은|을)?(상태|확인|완료|했|됐|처리)|인수(했|상태|확인)|충전(기|했|여부|상태)|고장|이상유무|반납증/],
  ['mileage','운행일지',/주행|운행(거리|일지)|유류비|기름값|몇킬로|몇km|누적거리/],
  ['goal','수입 목표',/목표(?!설정)|달성(률|율|했|도)/],
  // Removing whitespace joins “몇 시까지 출근” and “쉴지 출근할지”.
  ['costs','지출',/지출(?!근(?!거)|발(?!생))|쓴돈|얼마썼|경비|소비내역|비용내역/],
  ['breakdown','부별 캐디피',/부별|부마다|부당수익|부당수입/]
];
const allKinds=['cart','club'];
const safeIds=[...readers.map(r=>r[0]),'gallery','pay',...forecastIds];
const formatPeriod=p=>p.slice(0,4)+'년'+(p.length>=7?' '+Number(p.slice(5,7))+'월':'')+(p.length===10?' '+Number(p.slice(-2))+'일':'');
function askDate(ids) {
  const forecast=[...ids].some(id=>forecastIds.includes(id));
  const gallery=ids.has('gallery');
  const choices=forecast?['오늘','내일','모레']:gallery?['오늘','어제','그제']:['오늘','이번 달','지난달'];
  return {answer:forecast?'어느 하루를 확인할까요? 날짜나 요일을 알려주세요.':
    gallery?'어느 날 기록을 찾아드릴까요? 날짜 대신 카트 번호만 말씀해 주셔도 돼요.':
      '언제 기록을 살펴볼까요? 하루, 한 달 또는 한 해씩 볼 수 있어요.',
    followups:choices.map(label=>({label,question:label+'은?'})),uncertain:true};
}
const validSide=x=>['all','before','after'].includes(x)?x:'all';

function galleryFilters(s,context,repeat,numbers,check,summary) {
  const last=context?.intent==='bundle' && Array.isArray(context.ids) && context.ids.includes('gallery');
  const archive=context?.intent==='photos';
  const previous=last && Array.isArray(context.subjects)?allKinds.filter(x=>context.subjects.includes(x)):
    archive?allKinds.filter(k=>context.kind==='all'||context.kind===k):[];
  const priorSides=Object.fromEntries(allKinds.map(k=>[k,validSide(archive?context.side:context?.sides?.[k])]));
  const part=s.match(/([123])부(?!별)/)?.[1]||'';
  const cart=cartIn(s);
  const position=cartPosition(s);
  const normalized=s.replace(/골프채|골프백|캐디백/g,'클럽').replace(/카트기/g,'카트')
    .replace(/(?:라운[드딩]|운행|촬영)(전후|전|후)(카트|클럽)/g,'$2$1사진');
  const tagged=normalized.split(/말고|빼고|아니라|아니고/).at(-1);
  const mentions=[...tagged.matchAll(/카트|클럽/g)];
  const cuts={};
  for(let i=0;i<mentions.length;i++){
    const m=mentions[i], key=m[0]==='카트'?'cart':'club';
    const tail=tagged.slice(m.index+2,mentions[i+1]?.index);
    if(key==='cart' && numbers && /^(?:는|가|의)?(?:번호|몇번)/.test(tail) &&
      !/사진|이미지|인수|반납|전후/.test(tail)) continue;
    cuts[key]=leg(tail)||cuts[key]||'';
  }
  const side=leg(tagged);
  // A side-only correction keeps the named subject of the earlier clause.
  if(!mentions.length && side && tagged!==normalized) {
    const priorClause=normalized.slice(0,normalized.length-tagged.length).replace(/(?:말고|빼고|아니라|아니고)$/,'');
    if(leg(priorClause)) {
      if(priorClause.includes('카트'))cuts.cart=side;
      if(priorClause.includes('클럽'))cuts.club=side;
    }
  }
  const named=allKinds.filter(k=>k in cuts);
  const explicit=/사진|포토|이미지|찍은|촬영|찍었|찍어둔|찍어놓/.test(s);
  const select=explicit || (!check && !summary && (named.length>0 && (!numbers||!!side)
    || (last && (!!side||part||/^(그럼)?(클럽|카트|골프채)(만|도|은|는)/.test(s)))));
  let subjects=select?(named.length?named:previous.length?previous:allKinds):[];
  if(repeat) subjects=previous;
  if(/인수|반납/.test(s) && !named.length && !repeat && !check) subjects=['cart'];
  if(part && !named.length && !repeat && (last||explicit)) subjects=['club'];
  if(cart && !named.length && (last||explicit) && !repeat && !/클럽/.test(tagged)) subjects=['cart'];
  const sides={};
  for(const k of allKinds) sides[k]=repeat?priorSides[k]:cuts[k]||side||'all';
  const keep=repeat || ((last||archive) && !mentionsDay(s) && !numbers);
  const resetCart=/전체카트|다른카트|모든카트|카트(전체|전부)|번호상관없이/.test(s);
  const resetPart=/모든부|전체부|부상관없이|클럽(?:사진)?(?:전체|전부|모두)/.test(s);
  const cartSlot=position||(keep&&!cart&&!resetCart&&Number.isInteger(context.cartSlot)&&
    context.cartSlot>=1&&context.cartSlot<=6&&subjects.includes('cart')?context.cartSlot:0);
  return {numbers:repeat?context.numbers===true:numbers,subjects,sides,
    ...(cartSlot?{cartSlot}:{}),
    cart:cart || (keep && !position && !resetCart && typeof context.cart==='string' && /^\d{1,4}$/.test(context.cart)?context.cart:''),
    part:part || (keep && !resetPart && subjects.includes('club') && typeof context.part==='string' && /^[123]$/.test(context.part)?context.part:'')};
}

const compactRequest=question=>question.normalize('NFKC').toLowerCase().replace(/(\d)\s+(?=\d)/g,'$1,')
  .replace(/[\s!?ㅋㅎ]/g,'').replace(/^디디야?/,'');
const shiftPay=/(?:[123]부(?:랑|이랑|와|과|하고|및|[,·/])?){2,3}|[123][,·/][123]부|[123]부(?:를|는)?(?:각각|따로)|부별|부마다/;
const viewSuffix=/(?:도표|(?<!목|시간|배치|순번|일정|정산)표|테이블|막대그래프|(?:도넛|도너츠|원형|파이)(?:그래프|차트)?|그래프|차트|마인드맵|mindmap|생각지도|개념도|흐름도|순서도|관계도|다이어그램|도식)(?:형태|으로|로|를|을|도|만|다시|보기|보여|알려|바꿔|전환|그려|정리|해|줘|줄래|주세요|볼래|봐|요|\.)*$/;
const netPay=/순수입|순수익|순이익|순익|실수입|실수익|남[은는]돈|(?:기름값|주유비|유류비|지출|경비|비용)(?:을|를|도)?(?:빼고|빼면|뺀|제외|차감).*(?:얼마|남|벌|수입|수익)/;
// Only complete, single-purpose questions bypass the interpreter. Keep mixed
// requests (e.g. a report plus a photo) on the ordinary multi-reader path.
function earningsTopic(s) {
  const request=s.replace(/^(?:그럼|그러면|이번엔)?(?:내가|나는|내)?(?:그날|그달|오늘|어제|그제|올해|작년|(?:이번|저번|지난)달|이달|금월|전월|(?:20\d\d년)?\d{1,2}월(?:\d{1,2}일)?|20\d\d-\d\d(?:-\d\d)?)?(?:에는|에|은|는|의|도)?(?:내가|나는|내)?/,'')
    .replace(/(?:인지|좀|알려줘|알려주세요|보여줘|확인해줘|조회해줘|부탁해|요|\.)+$/,'');
  const formatted=viewSuffix.test(request);
  const q=formatted?request.replace(viewSuffix,'').replace(/[을를]$/,''):request;
  const parts=formatted?q.replace(/부별로/g,'부별').replace(/내역|나눠서|나누어서|구분해서|을|를/g,''):q;
  if(/^(?:수입|수익|월)?목표(?:액|금액)?(?:까지|는|의)?(?:얼마나?|얼만큼|얼마가|얼마나더)?(?:남았어|남았지|남아|남았나|남았는지|남은돈|남은금액|달성률|진행률|달성했어|달성했지)$/.test(q))return 'goal';
  if(shiftPay.test(parts)&&/얼마|캐디피|수익|수입|번돈/.test(parts)&&
    !parts.replace(/[123]부?|[,·/]|부별|부마다|이랑|랑|하고|와|과|및|따로|각각|얼마|캐디피|수익|수입|번돈|벌었어|벌었지|야|예요|씩|은|는|이|가/g,''))return 'breakdown';
  if(netPay.test(q)&&!q.replace(/기름값|주유비|유류비|지출|경비|비용|순수입|순수익|순이익|순익|실수입|실수익|남[은는]돈|빼고|빼면|뺀|제외하고|차감|얼마나?|남았어|남았지|남아|남지|남았는지|야|예요|이|가|은|는|을|를|도|만/g,''))return 'net';
  if(/^(?:총)?(?:수익|수입|번돈|매출|얼마나?(?:벌었|받았)(?:어|지|나|는지))(?:이|가|은|는)?(?:얼마(?:야|지|예요|였어|였지)?)?$/.test(q))return 'pay';
  return '';
}
export const directEarnings=question=>!!earningsTopic(compactRequest(question));

export async function executeRequest({deps,uid,question,context,now,answer,selected}) {
  let s=compactRequest(question);
  const previous=context?.intent==='bundle' && Array.isArray(context.ids);
  const prior=validPeriod(context?.period)?context.period:validPeriod(context?.iso)?context.iso:undefined;
  // Older clients can ask for another view without resending personal data.
  // Repeat only the previous ledger readers. Never repeat a PDF or a mixed task.
  const reformat=prior&&prior.length<10&&viewSuffix.test(s)&&
    /^(?:그럼|그러면|그거|이거|그걸|이걸|다시|이번엔|방금거|같은내용)*$/.test(s.replace(viewSuffix,''))&&
    (context.intent==='ledger'||previous&&context.ids.length&&context.ids.every(id=>['pay','costs','breakdown'].includes(id))&&!context.fuel);
  const direct=earningsTopic(s);
  if(direct||reformat)selected=undefined;
  const today=kst(now);
  if(/사진|촬영|카트|클럽|골프채/.test(s)||context?.intent==='photos'||previous&&context.ids.includes('gallery'))
    s=resolvePhotoMonth(s,today);
  const ids=new Set();
  const summary=/하루(기록|정리|요약|리포트|보고|내역)|그날(자료|기록|어땠|뭐했)|(?:일간|일일|근무|라운드|오늘|어제)요약|하루를?한눈에/.test(s);
  const numbers=summary || /카트(?:는|가|의|가대체)?(?:번호|몇번|몇호|뭐였)|몇번(?:짜리)?카트|무슨카트|어떤카트|몇호차|카트뭐탔|탄카트가뭐|몇번탔|(?:탄|탔던|운전한|사용한)카트(?:는|가|뭐야|알려줘|뭔지|였지|\.)*$/.test(s);
  const repeat=previous && (reformat||dateFollowup(s));
  const pdf=selected?.pdf||/pdf|피디에프|피디애프|피뎁|정산서|계산서|인쇄|출력|파일로/.test(s)||
    repeatSettlementPdf(s,context);
  const money=/수익|수입|매출|번돈|얼마벌|얼마나벌|얼마받|벌었|캐디피|정산|순이익|순익|팁|벌이/.test(s);
  const optionChange=(context?.intent==='ledger'||previous&&context.ids.includes('pay'))&&/(?:경비|지출|팁)(?:은|도|을|만)?(?:빼|포함|넣|제외|없이)/.test(s);
  // The expense and the deduction can be separated by particles. Keep that
  // arithmetic even if a model selected only the document or gross pay.
  const subtract=/(?:쓴(?:돈|것|거|비용|금액)|나간(?:돈|금액)|들어간(?:돈|비용)|씀씀이|지출한(?:돈|금액))(?:들|은|는|이|을|를|도|만큼|다|모두|전부|싹)*(?:빼|뺀|제하|제한뒤|차감|공제|떼)/.test(s);
  const net=(netPay.test(s)||subtract)&&!/목표/.test(s);
  const split=shiftPay.test(s)&&/얼마|캐디피|수익|수입|번돈/.test(s);
  // Shift totals exclude tips by definition. A planner must not silently
  // substitute that reader for a gross/net amount or an edited tip filter.
  if(selected?.readers?.includes('breakdown')&&!split&&money&&
    !/부별|부마다|몇부|각부|[123]부|나눠|나누|따로따로|구분/.test(s)){
    const readers=selected.readers.filter(k=>k!=='breakdown');
    selected={...selected,readers:[...new Set([...readers,'pay'])]};
  }
  const shifts=split?[...new Set([...s.matchAll(/(?<!\d)([123])(?=부|[,·/][123]부)/g)].map(m=>m[1]))]:
    repeat&&Array.isArray(context.shifts)?['1','2','3'].filter(p=>context.shifts.includes(p)):[];
  const fuel=net&&/기름값|주유비|유류비/.test(s)&&!/톨비|식대|주차|밥값/.test(s)||repeat&&context.fuel===true;
  const income=money || net || pdf || optionChange || (previous && /뽑아|문서로/.test(s));
  if (repeat) for(const id of safeIds) if(context.ids.includes(id)) ids.add(id);
  if(reformat&&context.intent==='ledger')ids.add('pay');
  if(summary) for(const id of ['journal','check','pay']) ids.add(id);
  for (const [id,,cue] of readers) if (cue.test(s)) ids.add(id);
  if(split)ids.add('breakdown');
  if(net && !/주행|운행|거리|킬로|km|예상유류비/.test(s))ids.delete('mileage');
  if(ids.has('mileage') && !/근무|근태|일했/.test(s)) ids.delete('journal');
  if(/(?:지출|경비)(?:은|을)?(?:제외|빼|없이)/.test(s) || ((pdf||optionChange)&&!/지출내역|항목별/.test(s))) ids.delete('costs');
  if(/근무일수|출근일수|근무한날|일한날|몇번일|근태/.test(s)) ids.add('journal');
  const image=/사진|찍은|촬영|카트|클럽|골프채|이미지|포토|골프백|캐디백/.test(s);
  const both=/카트/.test(s)&&/클럽|골프채|골프백|캐디백/.test(s);
  const fromAlbum=previous && context.ids.includes('gallery');
  const filters=galleryFilters(s,context,repeat,numbers,ids.has('check'),summary);
  // A predicted comparison is only a suggestion. It cannot widen a narrow
  // request (including different sides requested for carts and clubs).
  const singleSide=filters.subjects.some(k=>filters.sides[k]!=='all');
  const wantsCompare=!singleSide && (selected?.compare || /전후(?:사진)?비교|비포애프터/.test(s) || (/전후비교|나란히|비교|대조|양쪽|붙여서/.test(s) &&
    (image || fromAlbum || context?.intent==='photos') && !/수입|수익|지출/.test(s)));
  if(wantsCompare) {
    const target=/카트|클럽|골프채|골프백|캐디백/.test(s);
    const last=fromAlbum&&Array.isArray(context.subjects)?allKinds.filter(k=>context.subjects.includes(k)):
      allKinds.filter(k=>context?.kind===k);
    filters.subjects=target&&filters.subjects.length?filters.subjects:last.length?last:allKinds;
    filters.sides={cart:'all',club:'all'};
    ids.add('gallery');
  }
  const dated=mentionsDay(s)||/같은날/.test(s);
  const position=cartPosition(s);
  const ordinal=fromAlbum&&!position&&!/순서|순번|배치|대기|근무/.test(s)?photoOrdinal(s):0;
  const goals=ordinal?[]:forecastGoals(s);
  // Keep the original topic when the previous reply was a short spoken
  // answer and the user changes only the date, including named holidays.
  const fromVoice=!previous && forecastTurn(context) && dateFollowup(s);
  if(fromVoice) {
    const when=forecastDate(s,today,prior);
    if(!when || when>kst(now,2) || when<today || /\d{4}-\d{2}-\d{2}/.test(s)) {
      const topic=context.intent;
      if(topic==='both')goals.push('work','weather');
      else if(forecastIds.includes(topic))goals.push(topic);
      else if(topic==='wind')goals.push('weather');
      else if(topic==='why')goals.push('work');
      for(const id of goals)ids.add(id);
    }
  }
  const nextRide=/(?:담|다음)에?탄날/.test(s);
  const move=nextRide||/다음(?:거|것|사진|기록)|더최근|이후기록/.test(s)?'newer':
    /그전(?!날)|이전(?:거|기록|사진)|다른날|더이전|더오래|그이전/.test(s)?'older':'';
  const browsing=!!move||!!ordinal||/최근|마지막|최신|언제|모르겠|기억|예전|지난번|탄적|탔던|탔을때|탄날|탔을적/.test(s);
  const changeNo=fromAlbum&&!!cartIn(s)&&!dated&&!image;
  const unknownCart=/그카트|그때그차/.test(s) && (nextRide||/언제탔|언제탄|언제였/.test(s)) && !filters.cart;
  const trips=!!filters.cart && (((cartIn(s)||/카트|그차/.test(s)) && !/사진|이미지|찍은|촬영|비교|클럽|골프채/.test(s) &&
    /언제(?:탔|탄|였|탔는지)|탄날짜|탔던날짜|운행날짜/.test(s)) || (!!move&&fromAlbum&&context.trips===true));
  const returnAfterShift=/[123]부(?:가|를)?(?:끝|후|마치|마친|종료)/.test(s)&&
    /반납|반환/.test(s)&&!/클럽|골프채|골프백/.test(s);
  if(position||unknownCart||trips||returnAfterShift) ids.add('gallery');
  const browseFollow=fromAlbum && !dated && !income && !numbers && !goals.length &&
    !ids.size && (browsing||changeNo);
  if(browseFollow) {
    if(!/카트|클럽|골프채|골프백|캐디백/.test(s) && (!leg(s)||move) && !/[123]부/.test(s)) {
      Object.assign(filters,galleryFilters(s,context,true,false,false,false));
    }
    ids.add('gallery');
  }
  // Preserve the archive search (including vague dates, previous/next and cart corrections).
  const narrowed=fromAlbum && (image || !!filters.cart&&/\d+번/.test(s) || !split&&
    /^(그럼|그러면)?(그날|그때|그중|거기서|둘다)?(라운[드딩])?(전|후|인수|반납|끝나고|[123]부|모두)/.test(s));
  if(numbers || (image && (both||income||ids.size||previous||context?.intent==='ledger'&&prior?.length===10||(/전후|전·후|전\/후/.test(s)&&dated))) || narrowed) {
    if(numbers || filters.subjects.length) ids.add('gallery');
  }
  const payFollow=(previous||context?.intent==='photos'&&prior?.length===10)&&!/분석|차트|그래프|설정|비교/.test(s);
  const payChart=money&&viewSuffix.test(s)&&!image&&!/목표|합쳐서|비교|추세|추이|(?:월|일|연도)별|예상|계획/.test(s);
  if (direct==='pay'||net||(!direct && income && (ids.size||payFollow||payChart))) ids.add('pay');
  if(selected) {
    // The only model effects are validated reader IDs and bounded options.
    // All identifiers, dates, cart numbers, slots and data remain server-resolved.
    if(!selected.readers.includes('mileage')&&!/운행|주행|거리|km/.test(s))ids.delete('mileage');
    const commuteOnly=/지출(?:근|발)/.test(s)&&!ids.has('costs')&&!money&&!net&&!subtract&&
      !/영수증|얼마쓴|얼마나썼|씀씀이|지불|식대|주유|톨비|기름값|보고서|pdf|피디에프|정산서|명세서|차감/.test(s);
    for(const id of selected.readers) {
      if(commuteOnly&&(id==='costs'||id==='pay'))continue;
      if(safeIds.includes(id))ids.add(id);
    }
    if(selected.numbers) filters.numbers=true;
    if(selected.subjects.length && !browseFollow && !both && !/말고|빼고|아니라|아니고/.test(s) &&
      (!filters.subjects.length||(!filters.cart&&!filters.part&&!/클럽|카트|골프채|골프백|캐디백|인수|반납/.test(s))))filters.subjects=selected.subjects;
    if(selected.numbers&&!selected.subjects.length&&!/사진|찍|촬영/.test(s))filters.subjects=[];
  }
  if(ids.has('pay')&&!settlementOptions(s,context,selected).exp&&/(경비|지출)(?:은|을|도)?(?:제외|빼|없이)/.test(s))ids.delete('costs');
  if(filters.cart && /(?:탄|탔던|사용한|운전한)(?:그)?날|탔을때/.test(s)
    && /클럽|골프채|골프백/.test(s) && !/카트(?:랑|와|하고|사진|전후)|카트.*(?:인수|반납).*(?:클럽|골프채)/.test(s))filters.subjects=['club'];
  if(trips) {
    filters.numbers=true;
    filters.subjects=['cart'];
    filters.part='';
  }
  // A late shift explains when the user returned the cart. It cannot tell
  // us which vehicle slot it was, so show only returns on the work date.
  if(returnAfterShift) {
    filters.subjects=['cart'];
    filters.sides.cart='after';
    filters.part='';
  }
  const sameDay=prior?.length===10 && /그날|그때|같은날/.test(s);
  const simpleBoth=goals.length===2&&goals.includes('work')&&goals.includes('weather');
  // Keep simple, supported conversational answers on the existing voice path.
  // Several forecast tasks need a single day and the union of all requested data.
  if(ids.size || (goals.length>1&&!simpleBoth) || (forecastTurn(context)&&(previous||prior>kst(now,2)||prior<today)) ||
    /(?:\d+일|\d+[./-]\d+)/.test(s) && !/지난주|이번주|주말/.test(s) ||
    (sameDay&&context?.intent==='photos'))for(const id of goals) ids.add(id);
  if(!ids.size){
    if(dateFollowup(s)&&!context?.intent&&dated){
      const iso=periodOf(s,today,prior);
      if(iso?.length===10)return {answer:formatPeriod(iso)+'에 무엇을 확인해 볼까요?',uncertain:true,
        context:{intent:'bundle',ids:[],iso,period:iso},
        followups:(iso<today?['근무일지','카트 사진','수익']:['근무 순번','날씨','출발 시간'])
          .map(label=>({label,question:iso+' '+label+' 알려줘'}))};
    }
    return null;
  }
  // "손님 골프채" refers to the clubs in the member's own check photos.
  const scope=image?s.replace(/(?:손님|고객님)(?=골프채|클럽|골프백|캐디백)/g,''):s;
  if (/다른(?!날|날짜|때|거|것|사진|카트)|동료|타인|남의|언니|오빠|형님|친구|님|회원번호|누구|누가|명단|관리자|전직원|전체회원|연락처|비밀번호|전화번호|분실물|개인정보|영수증|계좌|삭제|취소해|지워|수정해|변경해|카톡|보내줘|전송|공유해|이메일/.test(scope))
    return {answer:'디디는 로그인한 본인 기록만 찾아드려요. 기록을 변경하거나 외부로 보내지는 않아요.',uncertain:true};
  if(unknownCart) return {answer:'카트 번호를 알려주시겠어요? 기억나지 않으시면 최근에 타신 카트부터 같이 찾아봐요.',
    uncertain:true,followups:[
      {label:'카트 번호 확인',question:'최근 내가 탄 카트 번호 알려줘'},
      {label:'최근 카트 사진',question:'최근 카트 사진 보여줘'}
    ]};
  const pastOnly=ids.has('gallery')||ids.has('check');
  const parseText=ids.has('gallery')&&browsing?s.replace(/최근(?!\d+(?:일|주|개월|년간))|그때/g,'') :s;
  let period=!pastOnly&&[...ids].some(k=>forecastIds.includes(k))
    ?forecastDate(parseText,today,prior):periodOf(parseText,today,prior,pastOnly?deps.retainDays?.():0);
  // A cart number without a date is evidence for which day to read. Do
  // not pair its photos with today's clubs or settlement by default.
  if(position && !period && prior?.length!==10)
    return {...askDate(ids),context:{intent:'bundle',ids:[...ids],...filters}};
  const compare=!filters.subjects.some(k=>filters.sides[k]!=='all') &&
    (!!wantsCompare||photoPair(s)||((browseFollow||repeat)&&context?.compare===true));
  const search=ids.has('gallery') && !dated && !position && !(sameDay&&!move&&!browsing) &&
    (browsing || (compare && !repeat && prior?.length!==10) || (period&&period.length<10&&filters.subjects.length) ||
      (cartIn(s) && !/그중/.test(s) && (both||changeNo||!fromAlbum||!/만$/.test(s))));
  let foundDay,range='';
  if(search && period!==null) {
    const days=deps.retainDays();
    if(!Number.isSafeInteger(days)||days<1) return {answer:'지금은 사진 보관 기간을 확인할 수 없어요.',uncertain:true};
    const since=kst(now,1-days);
    range=validPeriod(period)&&period.length<10?period:
      validPeriod(context?.range)&&context.range.length<10&&(browseFollow||move)?context.range:'';
    try {
      const rows=deps.cartcheck.photoHistory(uid,since,today);
      // "When did I drive this cart?" includes trips without images.
      foundDay=choosePhotoDay({deps,uid,now,rows,filters:trips?{...filters,subjects:[]}:filters,compare,range,move,anchor:prior});
      if(foundDay&&ordinal){
        const date=foundDay.dates[ordinal-1];
        if(!date)return {answer:'기록이 있는 날은 모두 '+foundDay.dates.length+'일이에요. 아래에서 보실 날짜를 골라 주세요.',uncertain:true,
          photoDates:foundDay.dates.map(d=>({date:d,label:formatPeriod(d),question:d+' 보여줘'}))};
        foundDay.date=date;
      }
    }
    catch {return {answer:'지금은 기록이 있는 날짜를 확인할 수 없어요. 잠시 후 다시 물어봐 주세요.',uncertain:true};}
    if(!foundDay) {
      const scope=range?formatPeriod(range)+' 기록 중 보관 기간이 남은 자료에서':'최근 '+days+'일 동안';
      const what=(filters.cart?filters.cart+'번 카트 ':'')+(filters.part?filters.part+'부 ':'')+(filters.subjects.length?'사진':'운행 기록');
      return {answer:scope+' '+(move==='older'?'더 이전의 ':move?'더 최근의 ':'')+what+'을 찾지 못했어요.'+
        (!move&&filters.cart&&filters.cart.length<4?' 네 자리 번호라면 맨 앞의 0도 넣어 주세요.':''),
        uncertain:true,context:{intent:'bundle',ids:[...ids],...filters,compare,range,period:move?prior:undefined}};
    }
    period=foundDay.date;
  }
  const forecasts=forecastIds.filter(id=>ids.has(id));
  const daily=['check','gallery','memo',...forecastIds].some(x=>ids.has(x))||summary;
  const monthly=ids.has('goal')||ids.has('mileage')||ids.has('breakdown')||ids.has('costs')||ids.has('pay')||/며칠|일수/.test(s);
  if(period===undefined) period=inheritedPeriod(context,ids,s,today);
  if(period===undefined) period=forecasts.length===ids.size?kst(now,1):!daily && monthly ? today.slice(0,7):today;
  if(!validPeriod(period)) return {...askDate(ids),context:{intent:'bundle',ids:[...ids],...filters,
    ...(ids.has('pay')?{pdf:!!pdf,options:settlementOptions(s,context,selected)}:{})}};
  if(period.length===10 && period>=today && forecasts.includes('work') &&
     !/일지|근무기록|근무내역|근무일수|당번|몇번일|근태/.test(s) && !summary)ids.delete('journal');
  const result={context:{intent:'bundle',period,ids:[...ids]},uncertain:false};
  if(ids.has('breakdown')&&shifts.length) result.context.shifts=shifts;
  if(ids.has('pay')&&fuel) result.context.fuel=true;
  if(selected?.choices?.length) {result.choices=selected.choices;result.signals=['shortcut'];}
  if(period.length===10) result.context.iso=period;
  const parts=[];
  const append=(title,body)=>{if(body) parts.push((title?'['+title+'] ':'')+body);};
  async function run(title,fn) {
    try {await fn();}
    catch {append(title,'지금은 불러오지 못했어요. 잠시 후 다시 확인해 주세요.');result.uncertain=true;}
  }
  if(ids.has('gallery')) {
    Object.assign(result.context,filters,{compare,range});
    if(trips) result.context.trips=true;
    if(foundDay?.dates.length>1){
      const labels={cart:'카트',club:'클럽'};
      const query=filters.subjects.map(k=>(k==='club'&&filters.part?filters.part+'부 ':'')+
        labels[k]+({before:' 전',after:' 후',all:' 전후'})[filters.sides[k]]+' 사진').join(' 및 ');
      const subject=(filters.cart?filters.cart+'번 탄 날 ':'')+(filters.cartSlot?filters.cartSlot+'번째 ':'')+(filters.numbers?'카트 번호 ':'')+query;
      result.photoDates=foundDay.dates.map(date=>({date,label:formatPeriod(date),question:date+' '+subject}));
    }
    await run('라운드',()=>{
      if(period.length!==10) {append('라운드','카트 번호와 사진은 하루씩 찾아드려요. 어느 날을 볼까요?');result.uncertain=true;return;}
      if(filters.part && filters.subjects.length===1 && filters.subjects[0]==='cart') {
        append('카트','근무하신 부만으로는 카트를 구분하기 어려워요. 번호를 알려주시거나 “그날 카트 사진 전부”라고 말씀해 주세요.');result.uncertain=true;return;
      }
      const data=dayGallery({deps,uid,period,now,...filters});
      const paired=data.groups.some(a=>a.side==='before'&&a.count&&data.groups.some(b=>
        b.side==='after'&&b.count&&a.kind===b.kind&&a.slot===b.slot));
      const hint=paired?'“전후 비교”를 누르면 두 사진을 나란히 볼 수 있어요.':
        data.photos.length?'사진을 누르면 크게 볼 수 있어요.':'';
      append('',data.answer+(hint?'\n'+hint:''));
      if(data.photos.length) result.photos=data.photos;
      if(data.groups.length) result.groups=data.groups;
      result.uncertain ||= data.uncertain;
    });
  }
  for(const [id,title] of readers) if(ids.has(id)) await run(title,()=>{
    const span=id==='goal'||id==='mileage'?period.slice(0,7):period;
    const label=span!==period?formatPeriod(span)+' '+title:title;
    const single=ids.size===1&&!pdf&&period.length<10&&(id==='breakdown'||id==='costs');
    // Capture exactly the snapshot authorized and read by readRecord.
    let snapshot;
    const source=single?{ledger:{summary:(...args)=>(snapshot=deps.ledger.summary(...args))}}:deps;
    append(label,readRecord(id,{deps:source,uid,period:span,now,shifts}));
    if(snapshot) {
      const view=ledgerPresentation(id,snapshot,period,formatPeriod(period),shifts,s);
      if(view)result.presentation=view;
    }
  });
  if(ids.has('pay')) await run('정산',()=>{
    const options=settlementOptions(s,context,net?{...selected,expenses:true}:selected);
    const response=settlement(deps,uid,period,pdf||/뽑아|문서로/.test(s),options,s,ids.has('costs'));
    result.context.options=options;
    // The bundle already labels the period. Avoid reading the same date twice.
    const prefix=formatPeriod(period)+' ';
    append('',response.answer.startsWith(prefix)?response.answer.slice(prefix.length):response.answer);
    if(fuel&&options.exp&&!response.uncertain)append('',readRecord('fuel',{deps,uid,period,now,tip:options.tip}));
    if(response.report) {result.report=response.report;result.context.pdf=true;}
    if(response.action) result.action=response.action;
    if(response.presentation&&!fuel&&!result.uncertain&&[...ids].every(id=>id==='pay'||id==='costs'))
      result.presentation=response.presentation;
    result.uncertain ||= !!response.uncertain;
  });
  if(forecasts.length) await run('근무와 예보',async()=>{
    const wind=!!selected?.wind||/바람|풍속/.test(s)||((repeat||fromVoice)&&context.wind===true);
    result.context.wind=wind;
    if(period.length!==10) {
      append('','근무 순번과 예보는 날짜를 하루로 좁혀 주세요.');result.uncertain=true;return;
    }
    if(period<today) {
      if(forecasts.includes('work')&&!ids.has('journal'))await run('근무일지',()=>append('근무일지',readRecord('journal',{deps,uid,period,now})));
      if(forecasts.some(id=>id!=='work')||/순번|순서/.test(s))append('','지난 날짜의 배치 순번과 예보는 확인할 수 없어요.');
      result.uncertain=true;return;
    }
    if(/취소|우천휴장|휴장|안나가도|안가도/.test(s)){
      append('','예보만으로 근무 취소 여부를 알 수 없어요. 경기과 공지를 확인해 주세요.');
      result.uncertain=true;
    }
    const display={};
    const text=await answer(deps,uid,now,{goals:forecasts,iso:period,wind,display});
    if(!result.uncertain&&forecasts.length===ids.size&&!ids.has('gap')&&!ids.has('ahead')){
      const view=dayView(period,display,question);
      if(view)result.presentation=view;
    }
    append('',text);
    if(/못했어요|없어요|미정|정보 없음/.test(text))result.uncertain=true;
  });
  const heading=foundDay?formatPeriod(period)+' 기록을 찾았어요.':formatPeriod(period);
  result.answer=heading+'\n'+parts.join('\n\n');
  if(fromVoice&&forecasts.length===ids.size&&period.length===10) {
    result.context={intent:context.intent,iso:period,wind:result.context.wind};
  }
  const next=[];
  if(forecasts.length&&period.length===10&&forecastWindow(now,period).work) {
    if(!ids.has('leave'))next.push(['출발 시간','출발시간 알려줘']);
    if(forecastWindow(now,period).daily) {
      if(!ids.has('gear'))next.push(['옷차림','옷차림 알려줘']);
      if(!ids.has('rain'))next.push(['우산 필요해요?','우산 필요해?']);
    }
  } else if(period.length===10 && period<=today) {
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
