import { kst } from './didi-ai.mjs';
import { dateFollowup, mentionsDay, validPeriod } from './didi-dates.mjs';
import { cartNumber, galleryForRecord, gallerySlots, validGallery } from './didi-gallery.mjs';

const lostDate = /기억(?:이|은|도|나지|나질|나진|을|하질|하지)*안|기억.{0,5}(?:없|못|않|가물)|가물가물|생각이?안|언제(?:였|인|인지|탔|탄|찍|였는|쯤)|날짜.{0,5}(?:몰라|모르|잊|헷갈)|잘모르겠|모르겠어|언젠지|날이언제/;
const older = /그전(?:거|꺼|것|날|사진|기록|에탔)|그이전|이전(?:거|꺼|것|사진|날짜|기록)|더(?:옛날|전|오래)|다른날|그전$/;
const newer = /다음(?:거|것|꺼|사진|기록)|그다음|이후(?:거|것|사진|기록)|더최근/;
const latest = /최근|최신|마지막|제일나중|제일늦|가장나중/;
const paired = /전[·/,&와과및이랑하고]*후|비포애프터/;
const allSides = /전부|모두|전체|둘다|다보여/;
const handover=/(?:맡|맡아두|맡아놓|건네받|넘겨받|인계받|받)(?:을때|았을때|은(?:때|직후|당시)|았던|을당시|으면서)|(?:맡길|맡긴|맡겼을|맡아둘)때/;
const handback=/(?:돌려|건네|넘겨)(?:줄때|줬을때|드릴때|드렸을때|(?:준|드린)(?:때|뒤|후|거|것|걸|사진|장면|시점))|되돌려주|찾아갈때/;
const pre = /인수|나갈때|타기전|시작|(?:라운[드딩]|출발|운행|가기|치기|맡기)전|처음(?:이랑|에찍)|전(?=사진|것|꺼|거|만|은|을|도|,|에찍|이랑|$)/;
const post = /반납|반환|끝나|끝난|끝에찍|다타고|내릴때|마치|마친|종료|후(?!보)/;
// Both the archive reader and the multi-tool reader must honor the same
// explicit selection. A time of day or navigating dates is not a photo leg.
const legText=s=>s.replace(/\s/g,'').split(/말고|빼고|아니라|아니고/).at(-1)
  .replace(/오전|오후|(?:그전|이전|이후)(?:거|기록|사진|것|꺼|날짜)|충전|운전/g,'');
export function photoSide(s) {
  const text=legText(s);
  if(paired.test(text))return 'all';
  // Both the handover and return count when joined for comparison. A
  // narrative lead-in before an explicit return-only request does not.
  const after=post.test(text.replace(handover,''))||handback.test(text);
  const before=pre.test(text)||handover.test(text)||
    (after&&/(?:맡|받)고/.test(text)&&/나란히|비교|둘다|대조|양쪽|붙여서/.test(text)&&!/때만|사진만/.test(text));
  if(before!==after)return before?'before':'after';
  return before||allSides.test(text)?'all':'';
}
export function photoPair(s) { return paired.test(legText(s)); }
const order = /(?:첫|두|세|네|다섯|여섯|(?<!\d)\d{1,2})번째/;
export function photoOrdinal(s) {
  const nth=s.replace(/\s/g,'').match(order)?.[0].slice(0,-2);
  return nth?['첫','두','세','네','다섯','여섯'].indexOf(nth)+1||Number(nth):0;
}
// A position in a day's vehicle list is different from an ordinal in a
// list of matching dates. Never infer a day from a vehicle position.
export function cartPosition(s) {
  const text=s.replace(/\s/g,'').replace(/(첫|둘|셋|넷)째카트/g,(_,n)=>({첫:'첫',둘:'두',셋:'세',넷:'네'})[n]+'번째카트');
  const match=text.match(order);
  if(!match) return 0;
  const left=text.slice(0,match.index),right=text.slice(match.index+match[0].length);
  return /^(?:로)?(?:탄|탔던|사용한|바꾼)?카트/.test(right)||/카트(?:중에?|는)?$/.test(left)
    ? photoOrdinal(text) : 0;
}

export function resolvePhotoMonth(s,today) {
  return s.replace(/(?<!\d)(한|두|세|네|다섯|여섯|\d{1,2})(?:달|개월)전(?!후|체)/g,(_,n)=>{
    const months=['한','두','세','네','다섯','여섯'].indexOf(n)+1||Number(n);
    const [y,m,d]=today.split('-').map(Number);
    const last=new Date(Date.UTC(y,m-months,0)).getUTCDate();
    return new Date(Date.UTC(y,m-1-months,Math.min(d,last))).toISOString().slice(0,10);
  });
}
const dateLabel = iso=>Number(iso.slice(5,7))+'월 '+Number(iso.slice(8))+'일';
export function cartIn(s) {
  const corrected=s.split(/아니고|아니라|말고|대신/).at(-1);
  return cartNumber(corrected.match(/(?:^|[^\d])(\d{1,4})(?:번(?!째)|호)/)?.[1] ||
    corrected.match(/(?:^|[^\d./-])(\d{1,4})카트/)?.[1] ||
    corrected.match(/카트(?:번호|는|가|#)?(\d{1,4})(?!\d|월|일|년|부|번째|[./-]\d)/)?.[1]);
}

export function continuesPhotos(s) {
  return lostDate.test(s)||older.test(s)||newer.test(s)||latest.test(s)||allSides.test(s)||photoPair(s)||order.test(s)||
    /(?:아니고|아니라|말고|아니)\d+번|번호가?\d+번|^(\d+월)?\d+일(?:걸로|거|꺼|것|걸|걸보여줘|걸로보여줘)/.test(s)||
    /반납|인수|타기전|받을때|운행|라운[드딩](전|후)|끝나고|찍은|촬영|첫번째|두번째|세번째|다음거|옛날거|이전거/.test(s)||
    /^(?:그럼|아니|그러면|그중에?|그때|그날)?(?:전|후|이전|다음|다시|그때|\d{1,4}(?:번|호차)|\d+월\d+일|\d+일|[123]부)(?:거|꺼|것|사진|만|도|으로|이야|은|는|보여줘|줘|요|였어|말고|\.)*$/.test(s);
}

function eligibleRows(deps,uid,now,rows,range='') {
  const days=deps.retainDays();
  if(!Number.isSafeInteger(uid)||uid<1||!Number.isFinite(now)||!Array.isArray(rows)||
    !Number.isSafeInteger(days)||days<1||
    (range!=='' && (!validPeriod(range)||range.length>7))) return [];
  const today=kst(now), cutoff=kst(now,1-days);
  const seen=new Set();
  return rows.filter(day=>{
    const date=day?.date;
    if(!validPeriod(date)||date.length!==10||date<cutoff||date>today||!date.startsWith(range)||seen.has(date)) return false;
    seen.add(date);
    return true;
  }).sort((a,b)=>b.date.localeCompare(a.date));
}

// Count only displayable evidence, before choosing a date. A cart number can
// identify a day for clubs without claiming that its slot identifies a club.
function candidates(deps,uid,rows,filters) {
  if(!filters||!validGallery(filters)) return [];
  const {subjects=[],cart='',cartSlot=0,part=''}=filters;
  const wanted=[...new Set(subjects)];
  const found=[];
  for(const day of rows) {
    const numbers=Array.isArray(day.carts)?day.carts.slice(0,6).map(c=>cartNumber(c?.no)):[];
    if(cart!==''&&!numbers.includes(cartNumber(cart))) continue;
    if(cartSlot&&cart!==''&&numbers[cartSlot-1]!==cartNumber(cart)) continue;
    if(!wanted.length) {
      if(cartSlot?numbers[cartSlot-1]:numbers.some(Boolean)) found.push({day,kinds:0,pairs:0,count:0});
      continue;
    }
    let kinds=0,pairs=0,count=0,matchedPart=false;
    for(const kind of wanted) {
      const slots=gallerySlots(deps,uid,day,kind,filters);
      const n=slots.reduce((sum,slot)=>sum+slot.before.length+slot.after.length,0);
      if(!n) continue;
      if(kind==='club') matchedPart=true;
      count+=n;
      kinds++;
      if(slots.some(slot=>slot.before.length&&slot.after.length)) pairs++;
    }
    if(count && (!part||matchedPart)) found.push({day,kinds,pairs,count});
  }
  return found;
}

function pick(found,compare,move,anchor) {
  if(move) {
    if(!validPeriod(anchor)||anchor.length!==10) return;
    if(move==='older') return found.find(c=>c.day.date<anchor);
    if(move==='newer') return found.findLast(c=>c.day.date>anchor);
    return;
  }
  // Prefer actual pairs for a comparison, then cover as many requested
  // subjects as possible. Dates stay newest-first when quality is equal.
  const rank=c=>(compare?3*c.pairs:0)+c.kinds;
  return found.reduce((best,c)=>!best||rank(c)>rank(best)?c:best,null);
}

export function choosePhotoDay({deps,uid,now,rows,filters,compare=false,range='',move='',anchor}) {
  const found=candidates(deps,uid,eligibleRows(deps,uid,now,rows,range),filters);
  const selected=pick(found,compare,move,anchor);
  return selected?{date:selected.day.date,dates:found.map(c=>c.day.date)}:null;
}

// Re-read the account's current records for every follow-up. No filenames,
// member identifiers or date lists received from a client are used as evidence.
export function findPhotos(deps,uid,s,prior,now,periodOf) {
  if(!Number.isSafeInteger(uid)||uid<=0) return {answer:'로그인한 계정을 확인해 주세요.',uncertain:true};
  const today=kst(now), days=deps.retainDays(), cutoff=kst(now,1-days);
  s=resolvePhotoMonth(s,today);
  const prev=prior?.intent==='photos'?prior:null;
  const anchor=validPeriod(prev?.period)&&prev.period.length===10?prev.period:undefined;
  const isClub=/클럽|골프채|골프백|캐디백/.test(s), isCart=/카트/.test(s);
  const explicitNo=cartIn(s);
  const shift=s.match(/([123])부(?!별)/)?.[1];
  const kind=isClub?(isCart?'all':'club'):isCart||explicitNo||(!prev && /탄지|탔는지/.test(s))?'cart':
    shift?'club':/^(오늘|어제)사진[.]?$/.test(s)?'all':
    ['club','cart'].includes(prev?.kind)?prev.kind:'all';
  const same=prev?.kind===kind;
  const forget=lostDate.test(s);
  const dayGiven=mentionsDay(s), dateOnly=dateFollowup(s);
  const back=!dayGiven && (older.test(s)||/^이전[.]?$/.test(s));
  const forward=!dayGiven && newer.test(s);
  const ordinal=photoOrdinal(s);
  const browse=back||forward||latest.test(s)||!!ordinal;
  const forgotNumber=/번호.{0,6}(?:기억|몰라|모르)|번호상관없이|모든카트|카트전부|다른카트/.test(s);
  const cart=forgotNumber?'':explicitNo || (same&&(!dayGiven||dateOnly)?cartNumber(prev.cart):'');
  const useSide=same && (dateOnly||browse||forget||!!explicitNo&&!isCart);
  // "이후 기록" and "그전 사진" navigate days, not before/after legs.
  const side=photoSide(s.replace(older,'').replace(newer,''))||
    (useSide && ['before','after'].includes(prev.side)?prev.side:'all');
  const clearPart=/모든부|전체부|부상관없이|클럽(?:사진)?(?:전부|전체|모두)/.test(s);
  const part=shift || (same && kind==='club' && !clearPart && (!dayGiven||dateOnly) && ['1','2','3'].includes(prev.part)?prev.part:'');
  const topic=kind==='club'?(cart?cart+'번 탄 날의 ':'')+(part?part+'부 ':'')+'클럽':kind==='cart'?(cart?cart+'번 ':'')+'카트':'라운드';
  const which=side==='all'?'':(kind==='all'?' ':' 라운드 ')+(side==='before'?'전':'후');
  const context={intent:'photos',kind,cart,side,part,period:anchor};
  const miss=(answer,extra={})=>({answer,context,uncertain:true,...extra});
  const broad=forget || browse || /예전|탄적|탔던|탄날|탔을때|지난번|언젠가|찾아봐|모든날|지난기록|전에탔|타본|언제|언젠/.test(s);
  const dated=dayGiven||/년|월|지난달|이번달|이달|저번달|다음달|주말|요일|지난주|이번주/.test(s);
  const ref=/그날|그때|같은날|해당일/.test(s);
  const dateText=s.replace(/(?:가장|제일)?최근(?!\d+(?:일|주|개월|년간))|부터보여|부터찾/g,'').replace(/\d+번(?:카트)?/g,'');
  let span=dated ? periodOf(dateText) : undefined;
  if(!dated && !broad && !(explicitNo && !(/그날|같은날|그중/.test(s)))) {
    if(ref||/그중/.test(s)) span=periodOf('그날');
    else if(same && anchor) span=anchor;
    else if(!cart) span=periodOf('그날')||today;
  }
  if(span===null && dated) return miss('날짜를 한 번에 하나씩 알려주세요. 기억이 안 나시면 보관된 사진을 찾아드릴게요.');
  if(span===null && !cart) return miss('그날이 언제인지 아직 모르겠어요. 날짜나 카트 번호 중 하나만 알려주세요.');
  if(span?.length===10 && span>today) return miss('아직 지나지 않은 날이에요. 기억이 안 나시면 지난 사진을 찾아드릴게요.');
  if(span && span<cutoff.slice(0,span.length)) return miss('라운드 사진은 '+days+'일간 보관해요. 이 날짜는 보관 기간이 지났어요.');
  if(part && kind==='cart') return miss('카트는 근무 부와 연결되지 않아요. 카트 번호로 찾아드릴게요.');
  const exact=span?.length===10;
  const previousRange=!dated && !/전체기간|기간상관없이|전체에서/.test(s) && validPeriod(prev?.range) && prev.range.length<=7?prev.range:'';
  const range=span&&!exact?span:previousRange;
  if(range) context.range=range;
  if(exact) context.period=span;
  const archive=eligibleRows(deps,uid,now,deps.cartcheck.photoHistory(uid,cutoff,today),range);
  const filters={cart,part,subjects:kind==='all'?['cart','club']:[kind],sides:{cart:side,club:side}};
  const found=candidates(deps,uid,archive,filters);
  const choices=found.map(({day:{date},count})=>({date,label:dateLabel(date)+' · '+count+'장',
    question:date+' '+topic+which+' 사진 보여줘'}));
  if(!found.length) {
    const prefix=exact?dateLabel(span)+'에':range?range+'에':('최근 '+days+'일 동안');
    const rows=exact?archive.filter(d=>d.date===span):archive;
    if(side!=='all' && candidates(deps,uid,rows,{...filters,sides:{}}).length)
      return miss(topic+which+' 사진은 없지만 다른 시간에 찍은 사진이 있어요. “전부 보여줘”라고 해보세요.',
        {photoDates:[{label:'전후 사진 모두 보기',question:(span?span+' ':'최근 ')+topic+' 전후 사진 보여줘'}]});
    if(part) return miss(prefix+' '+topic+' 사진을 찾지 못했어요. 티오프와 촬영 기록을 확인하거나 클럽 사진 전체로 찾아보세요.');
    if(cart) {
      const record=rows.find(r=>Array.isArray(r.carts)&&r.carts.some(c=>cartNumber(c?.no)===cart));
      if(record) return miss(dateLabel(record.date)+'에 '+cart+'번 카트 기록이 있지만 저장된 '+(kind==='club'?'클럽':'카트')+' 사진은 없어요.');
      const options=new Map();
      for(const day of rows) {
        for(const slot of gallerySlots(deps,uid,day,'cart',{})) {
          const n=slot.no;
          if(n && !options.has(n) && (slot.before.length||slot.after.length))
            options.set(n,{label:n+'번 · '+dateLabel(day.date),question:day.date+' '+n+'번 카트 사진'});
        }
        if(options.size>=4) break;
      }
      if(options.size) return miss(prefix+' '+topic+' 사진은 찾지 못했어요. 최근에 사진을 남긴 카트 중에 혹시 찾는 번호가 있나요?',
        {photoDates:[...options.values()].slice(0,4)});
    }
    return miss(prefix+' '+topic+which+' 사진을 찾지 못했어요. 보관 기간이 지났거나 저장된 사진이 없을 수 있어요.');
  }
  const move=anchor?(back?'older':forward?'newer':''):'';
  const selected=exact?found.find(r=>r.day.date===span):ordinal?found[ordinal-1]:pick(found,photoPair(s),move,anchor);
  if(!selected) {
    const message=exact?dateLabel(span)+'에는 '+topic+which+' 사진이 없어요.':
      back?'보관된 사진 중 더 이전 사진은 없어요.':forward?'더 최근 사진은 없어요.':'그 순서의 사진은 없어요.';
    return miss(message+' 아래 날짜에서 골라 보세요.',{photoDates:choices});
  }
  const date=selected.day.date;
  context.period=date;
  const {photos,groups}=galleryForRecord(deps,uid,selected.day,filters);
  if(!photos.length) return miss(dateLabel(date)+'에 '+topic+' 사진을 확인하지 못했어요.');
  let answer=date.slice(0,4)+'년 '+dateLabel(date)+' '+topic+which+' 사진 '+photos.length+'장이에요. 누르시면 크게 보실 수 있어요.';
  if(!exact && found.length>1 && !move && !ordinal) {
    const total=found.reduce((n,r)=>n+r.count,0);
    const list=found.slice(0,3).map(r=>dateLabel(r.day.date)).join(', ')+(found.length>3?' 등':'');
    answer=(forget?'날짜는 몰라도 괜찮아요. ':'')+topic+which+' 사진을 '+total+'장 찾았어요.\n'+
      '촬영일은 '+list+'이에요. '+dateLabel(date)+' 사진부터 보여드릴게요.';
  }
  return {answer,context,photos,groups,photoDates:!exact&&choices.length>1?choices:undefined};
}
