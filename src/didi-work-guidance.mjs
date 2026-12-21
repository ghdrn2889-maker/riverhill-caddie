import {kst} from './didi-ai.mjs';
import {forecastDate} from './didi-coach.mjs';
import {dateFollowup,validPeriod} from './didi-dates.mjs';
import {forecastWindow,forecastGoals,forecastTurn} from './didi-turn.mjs';
import {menuIds,menuTitles} from './didi-catalog.mjs';

const shifts=['1','2','3'];
const count=n=>Number.isSafeInteger(n)&&n>=0;
const label=iso=>iso.slice(0,4)+'년 '+Number(iso.slice(5,7))+'월 '+Number(iso.slice(8))+'일';
const rowOf=(f,p)=>Array.isArray(f?.board?.[p]?.rows)?f.board[p].rows:null;
const endRule='끝나는 시각이나 쉬는 시간은 어림해서 알려 드리지 않아요. 티오프와 출근처럼 정해진 시각만 안내해요.';
const thirdRule='3부반은 평소 1·2부 순번에 서지 않아요. 겨울에 하우스와 함께 서는 통합 순번 날은 예외예요.';
const postOrder='단부제라서 순번 밖에 있는 경우는 배치 휴무예요. 본인이 직접 신청한 휴무와 달라요. 대바로 근무에 들어갈 수도 있어요.';

function specialist(s,ctx) {
  if(/카트|클럽|골프채|사진|찍은|반납|PDF|정산서|지출|수익|개인정보|다른사람|동료|등록해|변경해|신청해줘|예약해|명단|연락처/i.test(s))return;
  if(/당번|벌당/.test(s)&&/캐디피|수당|급여|보수|돈나|돈받|일당(?!번)/.test(s))return 'dutyFee';
  if(/단부제/.test(s)&&/(?:순번|배치)(?:이|에서|표에)?(?:밖|없|빠|제외)|배치휴무|휴무쓴/.test(s))return 'placement';
  if(/휴무|휴가|쉬고싶|쉴까|대바|신청|얼마벌|캐디피|수입|일지/.test(s))return;
  if(/(?:몇시|언제|시간|시각).*(?:끝나|끝날|마쳐|마치|종료|퇴근)|(?:끝나는|마치는|마칠|마쳐|종료|퇴근).*(?:시각|시간|언제|몇시)|쉬는시간|휴식시간|얼마나쉴/.test(s))return 'end';
  if(/(?:예약|부킹).*(?:몇팀|팀수|현황|상황|잡혔|잡혀|얼마|들어왔|많아)|(?:몇팀|팀수).*(?:예약|부킹)|예상팀수|총몇팀|몇팀(?:이야|이니|인가요|이에요|이지)?$|(?:오늘|내일|모레|그날|일)은?일이?많(?:아|을까|나요)$/.test(s)&&
    !/더|추가|필요|몇팀.*내차례/.test(s))return 'bookings';
  if(/단부제/.test(s)&&/통합순번/.test(s))return 'shape';
  if(/(?:3부반|삼부반).*(?:하우스|[12]부|조출|포조|순번|통합)|통합순번/.test(s))return 'third';
  if(/(?:몇|한|두|세|[123])탕|(?:두|세)부(?:뛰|돌|근무|야|인가)|몇부(?:나|를)?(?:뛰|돌|일했|근무했)|(?:18|36|54)홀(?:이야|뛰|돌|근무)/.test(s))return 'rounds';
  if(/단부제|두부제|몇부제|1[·,]2부(?:날|야|제)/.test(s))return 'shape';
  if(/본배치/.test(s)&&/확정|확실|바뀔|변동/.test(s))return 'final';
  const previous=ctx?.intent==='bundle'?ctx.ids:[ctx?.intent];
  if(!Array.isArray(previous)||!previous.some(k=>['work','both','ahead','gap','leave','journal'].includes(k)))return;
  if(ctx?.objective==='timeoff'||previous.some(k=>['pay','gallery'].includes(k)))return;
  if(/^(?:아니|그럼|그러면|그날|이번엔|,)*(?:[123]부(?:말고|가아니라|아니고))?[123]부(?:은|는|로|만|도|야|요|순번|몇번|알려줘|봐줘|보여줘|다시|해줘|,)*$/.test(s)
    &&previous.some(k=>k!=='journal'))return 'part';
  if(dateFollowup(s)&&['bookings','rounds','shape','part','third'].includes(ctx.guidance))return ctx.guidance;
}

function asOf(day,f,now) {
  const known=t=>Number.isFinite(t)&&t>=Date.UTC(2000,0,1)&&t<=now;
  const live=known(day?.seenAt);
  const ms=live?day.seenAt:f?.at;
  if(!known(ms))return '자료 기준 시각은 확인되지 않아요.';
  const t=new Date(ms+9*3600000).toISOString();
  return (live?'예약 자료 기준 ':'계산기 조회 시각 ')+Number(t.slice(5,7))+'월 '+Number(t.slice(8,10))+'일 '+t.slice(11,16)+' (한국 시간)';
}

// fc.js uses the combined line for the current booking count. Never add the
// forecast to that count or turn a missing shift into zero teams.
function bookings(f,day,iso,part,single,now) {
  const board=f?.boardISO===iso;
  const slots=day?.teams||{};
  const keys=part&&!single?[part]:['1','2'].filter(p=>slots[p]||board&&f?.board?.[p]);
  const head=single?'단부제 ':keys.length===2?'1·2부 합계 ':keys.length?keys[0]+'부 ':'';
  const sum=values=>values.length&&values.every(count)?values.reduce((a,b)=>a+b,0):null;
  if(board||day?.isBoard) {
    const n=sum(keys.map(p=>slots[p]?.board??(board?f.board?.[p]?.teams:null)));
    return count(n)?'본배치 기준 '+head+n+'팀이에요. 당일 바뀔 수 있어요.':'본배치의 팀 수를 아직 확인할 수 없어요.';
  }
  if(!day||part==='3')return '예약 팀 수는 아직 확인할 수 없어요.';
  const all=(!part||single)?day.line?.all:null;
  const n=all?.booked??sum(keys.map(p=>slots[p]?.booked));
  const estimate=all?.pred??sum(keys.map(p=>slots[p]?.pred));
  const lines=[];
  if(count(n))lines.push('순번 계산기 기준 '+head+'예약 '+n+'팀으로 예상해요. 취소와 노쇼가 반영되지 않아 실제보다 많게 잡힐 수 있어요.');
  else lines.push('예약 팀 수는 아직 확인할 수 없어요.');
  if(count(estimate))lines.push('지난 기록까지 반영한 '+head+'예상 팀 수는 약 '+estimate+'팀이에요.');
  if(count(n)||count(estimate))lines.push(asOf(day,f,now));
  return lines.join('\n');
}

function shape(f,day,iso,single,today) {
  const board=f?.boardISO===iso;
  const head=board?'본배치 기준 ':iso<today?'기록상 ':'순번 계산기 예상으로는 ';
  if(single)return head+'단부제예요. 한 부만 열려요.';
  const parts=shifts.filter(p=>board?f?.board?.[p]||count(day?.teams?.[p]?.board):day?.teams?.[p]);
  if(parts.length>=2)return head+parts.join('·')+'부가 열려요.';
  if(/두부|1·2부/.test(day?.frame||''))return head+'1·2부 날이에요.';
  return '그날 단부제인지 판단할 시간표를 아직 확인할 수 없어요.';
}

function boardSeat(f,p,name) {
  const rows=rowOf(f,p);
  const seat=rows?rows.find(r=>r?.name===name):String(f?.mine?.part)===p?f.mine:null;
  return name&&seat&&!seat.unsure&&count(seat.no)&&seat.no>0?seat:null;
}

function myPart(f,card,iso,part,name,single,third) {
  const prefix=third?(single?thirdRule.replace('1·2부','하우스'):thirdRule)+'\n':'';
  if(single)return prefix+'이날은 단부제라 부별로 순번을 나누지 않아요.';
  // A joint 1+2 estimate or a short winter schedule is not evidence that
  // the third-shift crew has been integrated with the house crew.
  if(!part||third&&part!=='3')return prefix+'이날의 통합 순번 여부와 자리는 배치표와 경기과에 확인해 주세요.';
  if(f?.boardISO===iso) {
    const seat=boardSeat(f,part,name);
    return prefix+(seat?'본배치 기준 '+part+'부 '+seat.no+'번이에요. 당일 변경될 수 있어요.':
      '본배치에서 내 '+part+'부 순번을 확인할 수 없어요.');
  }
  if(card?.date===iso&&card.part===part+'부'&&count(card.pos)&&card.pos>0)
    return prefix+'가배치 기준 '+part+'부 '+card.pos+'번이에요. 본배치에서 바뀔 수 있어요.';
  return prefix+part+'부 순번을 지금은 확인할 수 없어요.';
}

function teeOnly(deps,profile,f,iso,name,single) {
  if(f?.boardISO!==iso)return endRule;
  const times=[];
  for(const part of shifts) {
    const seat=boardSeat(f,part,name);
    if(!seat?.work)continue;
    const tee=seat.tee?.match(/^([01]?\d|2[0-3]):[0-5]\d\b/)?.[0];
    const plan=deps.commute?.(iso,part,tee,profile?.commute_min);
    const actual=plan?.fixed?plan.tee:tee;
    if(/^([01]?\d|2[0-3]):[0-5]\d$/.test(actual))times.push((single?'단부제':part+'부')+' '+actual);
  }
  return endRule+(times.length?'\n본배치 기준 내 티오프는 '+times.join(', ')+'예요.':'');
}

function roundCount(deps,uid,iso,today,now,f,name,single) {
  const day=deps.rounds?.(iso,uid);
  const recorded=day&&(!day.date||day.date===iso)&&!day.excluded&&
    (deps.wd?.isWorkDay?.(day)??(day.kind==='work'||!day.userKind&&Object.values(day.rounds||{}).some(r=>r?.kind==='work')));
  const parts=recorded?deps.ledger?.effPartsFor?.(iso,uid):null;
  const assigned=f?.boardISO===iso?shifts.filter(p=>boardSeat(f,p,name)?.work):[];
  const work=recorded?shifts.filter(p=>Array.isArray(parts)?parts.map(String).includes(p):day.rounds?.[p]?.kind==='work'):
    iso>=today&&!day?.excluded&&!day?.userKind?assigned:[];
  if(!work.length||single&&work.length>1)return '근무 일지에서 몇 부를 뛰었는지 아직 확인할 수 없어요. 한 부는 18홀, 두 부는 36홀 기준이에요.';
  const prefix=recorded?'근무 일지 기준 ':'본배치 기준 ';
  const done=recorded&&iso<=today&&(deps.wd?.isWorkDone?.(day,now)??iso<today);
  const holes=deps.ledger?.holeSettleFor?.(iso,uid);
  const short=work.some(p=>holes?.[p]==='front'||holes?.[p]==='back');
  const units=['','한 부','두 부','세 부'][work.length]+(short?'':'('+work.length*18+'홀)');
  return prefix+(single?'단부제':work.join('·')+'부')+', '+units+(done?'로 기록돼 있어요.':' 근무 예정이거나 진행 중이에요.')+
    (short?' 홀 정산 기록이 있어 실제로 마친 홀 수는 확인할 수 없어요.':'');
}

export async function workGuidance({deps,uid,question,context,now,menus,answer}) {
  const s=question.normalize('NFKC').replace(/(\d)\s+(?=[123]부)/g,'$1,').replace(/[\s!?ㅋㅎ]/g,'').replace(/^디디야?/,'');
  const kind=specialist(s,context);
  if(!kind)return null;
  // A winter format is often just a condition in a question about the
  // member's place. Read the real position too, never infer it from "단부제".
  const requested=forecastGoals(s);
  const order=kind==='shape'&&!/빼고|말고|필요없|지마|지말|안봐|안보|생략|그만|누구|다른|동료|이름|명단/.test(s)&&
    (!/통합순번/.test(s)||/내순번|내가|몇번|몇번째|스페어/.test(s))&&
    /순번|(?:내|제|근무)(?:차례|순서|자리|배치)|몇(?:번|째|번째|순위)|스페어/.test(s);
  if(kind==='end'&&/앞부|앞팀|다른부|쉬는시간|휴식시간/.test(s))return {answer:endRule,uncertain:false};
  if(kind==='placement')return {answer:postOrder,uncertain:false};
  const today=kst(now);
  const prior=[context?.iso,context?.period].find(x=>validPeriod(x)&&x.length===10);
  const date=forecastDate(s,today,prior);
  if(date===null||date!==undefined&&date.length!==10)
    return {answer:'어느 날을 확인할까요? 날짜를 하루로 좁혀 주세요.',uncertain:true};
  const part=[...s.matchAll(/([123])부(?!반)/g)].at(-1)?.[1]||(['part','third'].includes(kind)&&shifts.includes(context?.part)?context.part:'');
  let iso=date??(prior&&(/그날|그때/.test(s)||kind==='part'||forecastTurn(context))?prior:undefined);
  const available=menuIds(menus);
  const menu=kind==='bookings'||kind==='shape'?'calc':kind==='rounds'?'worklog':'board';
  const choices=available.includes(menu)?[{id:'open_'+menu,menu,label:menuTitles[menu]}]:[];
  const lines=[];
  const profile=deps.getProfile?.(uid);
  const name=String(profile?.board_name||'').trim();
  let f,card;
  if(kind!=='dutyFee'&&(!iso||forecastWindow(now,iso).work)) {
    let wx=null;
    if((kind==='bookings'||order)&&(!iso||forecastWindow(now,iso).daily)) {
      try {wx=await deps.weather?.getDaily();}catch{}
    }
    try {f=deps.forecastFor(name,{labelToISO:deps.labelToISO,now,wx});}catch{}
    if(f?.ok===false||f?.me&&f.me!==name)f=null;
    if(kind==='part'&&name)try {card=deps.provisionalCardFor?.(name,now);}catch{}
  }
  if(!iso)iso=kind==='final'&&validPeriod(f?.boardISO)&&f.boardISO.length===10?f.boardISO:
    ['rounds','final','dutyFee','end'].includes(kind)?today:kst(now,1);
  const day=Array.isArray(f?.days)?f.days.find(d=>d?.iso===iso):null;
  const single=!!(day?.danbu||deps.danbuPartOn?.(iso)||f?.boardISO!==iso&&card?.date===iso&&card.part==='단부제');
  const third=kind==='third'||profile?.caddie_type==='part3'||!profile?.caddie_type&&String(profile?.part)==='3';
  const ids=[kind==='rounds'?'journal':kind==='dutyFee'?'duty':'work'];
  if(kind==='dutyFee') {
    lines.push('당번과 벌당 자체에는 캐디피가 없어요. 따로 라운드에 나갔다면 해당 근무는 별도로 정산돼요.');
    const duty=deps.dutyForToday?.(uid,iso);
    if(['당번','벌당'].includes(duty?.kind))lines.push('이날은 '+duty.kind+'으로 기록돼 있어요.');
  }
  else if(kind==='end')lines.push(teeOnly(deps,profile,f,iso,name,single));
  else if(kind==='rounds')lines.push(roundCount(deps,uid,iso,today,now,f,name,single));
  else if(!forecastWindow(now,iso).work&&!(kind==='shape'&&single))lines.push('순번 계산기는 오늘부터 11일 뒤까지 볼 수 있어요. 이 날짜의 자료는 확인할 수 없어요.');
  else if(kind==='bookings')lines.push(bookings(f,day,iso,part,single,now));
  else if(kind==='shape'){
    lines.push(shape(f,day,iso,single,today));
    if(/통합순번/.test(s))lines.push('운영하는 부의 수만으로 통합 순번인지 알 수는 없어요.');
  }
  else if(kind==='final') {
    const m=f?.boardISO===iso&&name?f.mine:null;
    if(m&&count(m.no)&&m.no>0&&boardSeat(f,String(m.part),name))lines.push('본배치 기준 '+(single?'단부제 ':shifts.includes(String(m.part))?m.part+'부 ':'')+m.no+'번'+(m.work?'에 근무가 잡혀 있어요.':'이에요.'));
    else lines.push('그날 내 본배치 순번을 지금은 확인할 수 없어요.');
    lines.push('본배치가 기준이지만 당일에도 바뀔 수 있어요.');
  } else lines.push(myPart(f,card,iso,part,name,single,third));
  const goals=requested.filter(k=>['weather','gear','rain'].includes(k));
  if(goals.length&&typeof answer==='function') {
    ids.push(...goals);
    try {lines.push(await answer(deps,uid,now,{iso,goals,wind:/바람|풍속/.test(s)}));}
    catch {lines.push('골프장 예보를 불러오지 못했어요.');}
  }
  if(order&&forecastWindow(now,iso).work&&typeof answer==='function'){
    try{lines.unshift(await answer(deps,uid,now,{iso,intent:'work'}));}
    catch{lines.unshift('근무 순번을 확인하지 못했어요.');}
  }
  return {answer:label(iso)+'\n'+lines.join('\n'),choices,context:{intent:'bundle',ids,iso,period:iso,guidance:kind,part},
    uncertain:lines.some(x=>/수없어요|수 없어요|못했어요|확인되지|경기과에 확인/.test(x))};
}
