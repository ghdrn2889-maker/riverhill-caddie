import { kst } from './didi-ai.mjs';
import { dateFollowup, mentionsDay } from './didi-dates.mjs';

const lostDate = /기억(?:이|은|도|나지|나질|나진|을|하질|하지)*안|기억.{0,5}(?:없|못|않|가물)|가물가물|생각이?안|언제(?:였|인|인지|탔|탄|찍|였는|쯤)|날짜.{0,5}(?:몰라|모르|잊|헷갈)|잘모르겠|모르겠어|언젠지|날이언제/;
const older = /그전(?:거|꺼|것|날|사진|에탔)|그이전|이전(?:거|꺼|것|사진|날짜|기록)|더(?:옛날|전|오래)|다른날|그전$/;
const latest = /최근|최신|마지막|제일나중|제일늦|가장나중/;
const post = /끝나|끝난|후|반납|반환|다타고|내릴때|내린후|마치고|종료/;
const pre = /타기전|받을때|받았을때|라운[드딩]전|출발전|운행전|시작|인수|가기전|치기전|전사진|전것|전꺼|^전(?:만|도|은|$)/;
const allSides = /전후|전부|모두|전체|전이랑후|전과후|둘다|다보여/;
const digits = v => typeof v==='string' && /^\d{1,4}$/.test(v)?String(Number(v)):'';
const dateLabel = iso=>Number(iso.slice(5,7))+'월 '+Number(iso.slice(8))+'일';
export function cartIn(s) {
  const corrected=s.split(/아니고|아니라|말고/).at(-1);
  return digits(corrected.match(/(?:^|[^\d])(\d{1,4})(?:번(?!째)|호)/)?.[1] ||
    corrected.match(/카트(?:번호|는|가|#)?(\d{1,4})(?!\d|월|일|년|부|[./-]\d)/)?.[1]);
}

export function continuesPhotos(s) {
  return lostDate.test(s)||older.test(s)||latest.test(s)||allSides.test(s)||
    /(?:아니고|아니라|말고|아니)\d+번|번호가?\d+번|^(\d+월)?\d+일(?:걸로|거|꺼|것|걸|걸보여줘|걸로보여줘)/.test(s)||
    /반납|인수|타기전|받을때|운행|라운[드딩](전|후)|끝나고|찍은|촬영|첫번째|두번째|세번째|다음거|옛날거|이전거/.test(s)||
    /^(?:그럼|아니|그러면)?(?:전|후|이전|다음|다시|그때|\d{1,4}번|\d+월\d+일|\d+일|[123]부)(?:거|꺼|것|사진|만|도|으로|이야|은|는|보여줘|줘|요|였어|말고|\.)*$/.test(s);
}

function matches(day,kind,cart,side) {
  const found=[];
  for(const [leg,raw] of Object.entries(day.photos||{})) {
    const match=/^(intake|exit|club_pre|club_post)(?:#([2-6]))?$/.exec(leg);
    if(!match) continue;
    const idx=Number(match[2]||1)-1, club=match[1].startsWith('club');
    const before=match[1]==='intake'||match[1]==='club_pre';
    const no=day.carts?.[idx]?.no;
    if ((kind==='cart'&&club)||(kind==='club'&&!club)||(side==='before'&&!before)||(side==='after'&&before)) continue;
    if (cart && (club || digits(String(no))!==cart)) continue;
    for (const file of Array.isArray(raw)?raw:[raw]) {
      if (typeof file==='string' && /^cart_[\w.-]+\.(jpg|png)$/.test(file) && file.startsWith('cart_'+day.date+'_'))
        found.push({file,idx,before,club,no});
    }
  }
  return found.sort((a,b)=>a.idx-b.idx || Number(b.before)-Number(a.before));
}

// Re-read the account's current records for every follow-up. No filenames,
// member identifiers or date lists received from a client are used as evidence.
export function findPhotos(deps,uid,s,prior,now,periodOf) {
  const today=kst(now), days=deps.retainDays(), cutoff=kst(now,1-days);
  const prev=prior?.intent==='photos'?prior:null;
  const anchor=prev?.period;
  const isClub=/클럽|골프채/.test(s), isCart=/카트/.test(s);
  const explicitNo=cartIn(s);
  const kind=isClub?(isCart?'all':'club'):isCart||explicitNo||(!prev && /탄지|탔는지/.test(s))?'cart':
    /^(오늘|어제)사진[.]?$/.test(s)?'all':
    ['club','cart'].includes(prev?.kind)?prev.kind:'all';
  const same=prev?.kind===kind;
  const forget=lostDate.test(s);
  const dayGiven=mentionsDay(s), dateOnly=dateFollowup(s);
  const back=!dayGiven && (older.test(s)||/^이전[.]?$/.test(s));
  const forward=!dayGiven && /다음(?:거|것|꺼|사진)|그다음/.test(s);
  const ordinal=/두번째/.test(s)?1:/세번째/.test(s)?2:/첫번째/.test(s)?0:-1;
  const browse=back||forward||latest.test(s)||ordinal!==-1;
  const forgotNumber=/번호.{0,6}(?:기억|몰라|모르)|번호상관없이|모든카트|카트전부/.test(s);
  const cart=kind==='cart'&&!forgotNumber ? explicitNo || (same&&(!dayGiven||dateOnly)?digits(prev.cart):'') : '';
  const useSide=same && !explicitNo && (dateOnly||browse||forget||/그날|그때/.test(s));
  const side=allSides.test(s)?'all':post.test(s)?'after':pre.test(s)&&!back?'before':
    useSide && ['before','after'].includes(prev.side)?prev.side:'all';
  const part=s.match(/([123])부/)?.[1] || (same && kind==='club' && (dateOnly||side!=='all') && /^[123]$/.test(prev.part)?prev.part:'');
  const topic=(cart?cart+'번 카트':kind==='cart'?'카트':kind==='club'?'클럽':'라운드');
  const which=side==='before'?' 라운드 전':side==='after'?' 라운드 후':'';
  const context={intent:'photos',kind,cart,side,part,period:anchor};
  const miss=(answer,extra={})=>({answer,context,uncertain:true,...extra});
  const broad=forget || browse || /예전|탄적|탔던|탄날|탔을때|지난번|언젠가|찾아봐|모든날|지난기록|전에탔|타본|언제|언젠/.test(s);
  const dated=dayGiven||/년|월|지난달|이번달|이달|저번달|다음달|주말|요일|지난주|이번주/.test(s);
  const ref=/그날|그때|같은날|해당일/.test(s);
  const dateText=s.replace(/최근|가장최근|제일최근|부터보여|부터찾/g,'').replace(/\d+번(?:카트)?/g,'');
  let span=dated ? periodOf(dateText) : undefined;
  if(!dated && !broad && !(explicitNo && !(/그날|같은날/.test(s)))) {
    if(ref) span=periodOf(s);
    else if(same && anchor) span=anchor;
    else if(!cart) span=periodOf('그날')||today;
  }
  if(span===null && !cart) return miss('그날이 언제인지 아직 모르겠어요. 날짜나 카트 번호 중 하나만 알려주세요.');
  if(span===null && dated) return miss('날짜를 한 번에 하나씩 알려주세요. 기억이 안 나시면 보관된 사진을 찾아드릴게요.');
  if(span?.length===10 && span>today) return miss('아직 지나지 않은 날이에요. 기억이 안 나시면 지난 사진을 찾아드릴게요.');
  if(span && span<cutoff.slice(0,span.length)) return miss('라운드 사진 보관 기간은 '+days+'일이에요. 이 날짜는 조회 기간이 지났어요.');
  if(part && kind!=='club') return miss('카트는 근무 부와 연결되지 않아요. 카트 번호로 찾아드릴게요.');
  const exact=span?.length===10;
  const inRange=span && !exact?span:'';
  const archive=deps.cartcheck.photoHistory(uid,cutoff,today);
  const records=archive.filter(r=>r.date>=cutoff&&r.date<=today&&r.date.startsWith(inRange))
    .filter(r=>!cart||r.carts?.some(c=>digits(String(c.no))===cart));
  const daysFound=records.map(day=>({date:day.date,items:matches(day,kind,cart,side)}))
    .filter(r=>r.items.length).sort((a,b)=>b.date.localeCompare(a.date));
  const choices=daysFound.map(({date,items})=>({date,label:dateLabel(date)+' · '+items.length+'장',
    question:date+' '+(part?part+'부 ':'')+topic+which+' 사진 보여줘'}));
  if(!daysFound.length) {
    if (exact) context.period=span;
    const prefix=inRange?inRange+'에':('최근 '+days+'일 동안');
    const alt=side!=='all' && records.some(r=>matches(r,kind,cart,'all').length);
    if(alt) return miss(topic+which+' 사진은 없지만 다른 시간에 찍은 사진이 있어요. “전부 보여줘”라고 해보세요.',
      {photoDates:[{label:'전후 사진 모두 보기',question:(exact?span+' ':'최근 ')+topic+' 전후 사진 보여줘'}]});
    if(cart && records.length) return miss(dateLabel(records[0].date)+'에 '+topic+' 기록이 있지만 저장된 카트 사진은 없어요.');
    if(cart) {
      const options=new Map();
      for(const day of archive) {
        if(day.date<cutoff || day.date>today || !day.date.startsWith(inRange)) continue;
        for(const shot of matches(day,'cart','','all')) {
          const n=digits(String(shot.no));
          if(n && !options.has(n)) options.set(n,{label:n+'번 · '+dateLabel(day.date),question:day.date+' '+n+'번 카트 사진'});
        }
        if(options.size>=4) break;
      }
      if(options.size) return miss(prefix+' '+topic+' 사진은 찾지 못했어요. 최근에 사진을 남긴 카트 중에 혹시 찾는 번호가 있나요?',
        {photoDates:[...options.values()].slice(0,4)});
    }
    return miss(prefix+' '+topic+which+' 사진을 찾지 못했어요. 보관 기간이 지났거나 저장된 사진이 없을 수 있어요.');
  }
  let selected=exact?daysFound.find(r=>r.date===span):daysFound[0];
  if(!exact && back && anchor) selected=daysFound.find(r=>r.date<anchor);
  if(!exact && forward && anchor) selected=daysFound.filter(r=>r.date>anchor).at(-1);
  if(!exact && ordinal!==-1) selected=daysFound[ordinal];
  if(!selected) {
    if(exact) context.period=span;
    const message=exact?dateLabel(span)+'에는 '+topic+which+' 사진이 없어요.':
      back?'보관된 사진 중 더 이전 사진은 없어요.':forward?'더 최근 사진은 없어요.':'그 순서의 사진은 없어요.';
    return miss(message+' 아래 날짜에서 골라 보세요.',{photoDates:choices});
  }
  const date=selected.date;
  context.period=date;
  const rounds=selected.items.some(x=>x.club)?Object.values(deps.rounds(date,uid)?.rounds||{})
    .filter(r=>/^\d{1,2}:\d{2}/.test(r?.teeTime)).map(r=>({
      m:r.teeTime.split(':').slice(0,2).map(x=>x.padStart(2,'0')).join(':'), part:String(r.part||'').replace(/부$/,'')
    })).sort((a,b)=>a.m.localeCompare(b.m)):[];
  if(part && (rounds.filter(r=>r.part===part).length!==1 || new Set(rounds.map(r=>r.m)).size!==rounds.length))
    return miss('근무일지에서 그 부의 티오프를 구분하기 어려워요. “그날 클럽 사진 전부”라고 하시면 모두 보여드릴게요.');
  const photos=selected.items.filter(x=>!part||rounds[x.idx]?.part===part).map(({file,idx,before,club,no})=>{
    const p=rounds[idx]?.part;
    const label=(club?(p?p+'부 클럽':'클럽 '+(idx+1)):(no?no+'번 카트':'카트 '+(idx+1)))+' · 라운드 '+(before?'전':'후');
    return {file,label,kind:club?'club':'cart',slot:idx+1,side:before?'before':'after'};
  });
  if(!photos.length) return miss(dateLabel(date)+'에 그 부의 클럽 사진은 없어요.');
  let answer=date+' '+topic+which+' 사진 '+photos.length+'장이에요. 누르면 크게 볼 수 있어요!';
  if(!exact && daysFound.length>1 && !back && !forward && ordinal<0) {
    const total=daysFound.reduce((n,r)=>n+r.items.length,0);
    const list=daysFound.slice(0,3).map(r=>dateLabel(r.date)).join(', ')+(daysFound.length>3?' 등':'');
    answer=(forget?'날짜는 몰라도 괜찮아요. ':'')+topic+which+' 사진을 '+total+'장 찾았어요! ⛳\n'+
      '촬영일은 '+list+'이에요. '+dateLabel(date)+' 사진부터 보여드릴게요.';
  }
  return {answer,context,photos,photoDates:!exact && !part && choices.length>1?choices:undefined};
}
