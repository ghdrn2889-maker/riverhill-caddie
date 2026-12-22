import {swapNote,rulesFor} from './rules2027.mjs';
import { kst } from './didi-ai.mjs';
import { calendarQuestion } from './didi-calendar.mjs';
import { forecastDate } from './didi-coach.mjs';
import { dateFollowup, validPeriod } from './didi-dates.mjs';
import { swapSteps, usableShift } from './didi-off.mjs';
import { forecastWindow, prepareQuestion } from './didi-turn.mjs';
import { sparePlan } from './didi-daba-plan.mjs';
import { swapPurpose } from './didi-guard.mjs';

const namesOnly = v => typeof v==='string' && /^[가-힣]{2,4}$/.test(v);
const positive = n => Number.isSafeInteger(n) && n>0;
const count = n => n===0 || positive(n);
const validDay = iso => validPeriod(iso) && iso.length===10;
const dateText = iso => +iso.slice(5,7)+'월 '+(+iso.slice(8))+'일';
const reply = answer => ({answer,source:'local',uncertain:true});
const unavailable = '지금은 대바 상대를 추천할 배치 자료가 없어요. 본배치가 올라오면 다시 살펴볼게요.';
const confirmed = '상대가 내 자리를 받아야 대바가 돼요.';
const current = a => !a.cancelOnly && !a.cancelled;
const distinct = (rows,key) => {
  const seen=new Set(), repeated=new Set();
  for(const row of rows){
    if(seen.has(row[key]))repeated.add(row[key]);
    seen.add(row[key]);
  }
  return v=>seen.has(v)&&!repeated.has(v);
};

// The application lists are never returned, logged, persisted or used as
// grounds for a sentence. No member details go to a planner or voice model.
function permitted(day,safety,me) {
  if(typeof safety?.allows!=='function'||!Array.isArray(day.applies)||
     (day.ga && !Array.isArray(day.ga.off)))return;
  const blocked=new Set([me,...Object.keys(day.res?.by||{})]);
  for(const row of [...day.applies.filter(current),...day.ga?.off||[]]){
    if(!namesOnly(row?.name))return;
    blocked.add(row.name);
  }
  return r=>namesOnly(r.name)&&!blocked.has(r.name)&&!r.tag&&!r.gaTag&&!r.gaOff&&
    !r.holder&&!r.unsure&&(!r.apply||Array.isArray(r.apply)&&!r.apply.some(current))&&safety.allows(r.name);
}

// Pass only the already approved positions to the renderer. A board number
// is not a percentage. In particular it must not be plotted as one.
function boardView(day,part,mine,picks,cut,more){
  const title=dateText(day.iso)+' 대바 후보';
  const summary=more?'근무를 원하시면 같은 부에서 근무가 잡힌 분께 여쭤보세요. 서로 동의해야 바뀌어요.':
    picks[0].name+'님께 먼저 여쭤보세요. 예약이 늘면 근무할 수도 있어요. '+confirmed;
  const rows=picks.map(r=>[r.name+'님',...(!more?[(r.no-cut)+'번']:[]),r.no+'번']);
  return {title,subtitle:mine,summary,defaultView:'table',
    columns:more?['캐디','본배치']:['캐디','스페어','본배치'],rows,
    map:{root:title,branches:[
      {label:more?'근무 자리':'뒤쪽 스페어',items:picks.map(r=>r.name+'님 · '+(more?'배치 '+r.no:'스페어 '+(r.no-cut))+'번')},
      {label:'바꾸기 전에',items:['같은 '+(day.danbu?'단부제':part+'부')+' 자리 확인','상대방 의사 확인']},
      {label:'합의한 뒤',items:['배치표 글에 댓글 남기기','또는 앱의 ‘순번 고치기’ 이용']}
    ]}};
}

function estimateView(day,basis,own,picks,more,ranked=false){
  const title=dateText(day.iso)+' 대바 후보';
  const summary=(more?'일을 더 원하시면 근무 가능성이 높은 쪽부터 여쭤보세요.':
    (ranked?'':'스페어 순번은 미정이에요. ')+picks[0].name+'님께 먼저 여쭤보세요.')+
    ' 본배치에서 달라질 수 있어요. '+confirmed;
  return {title,subtitle:basis+' · 내 근무 가능성 '+own+'%',summary,
    columns:ranked?['캐디','예상 스페어','근무 가능성']:['캐디','근무 가능성'],
    rows:picks.map(p=>[p.name+'님',...(ranked?[p.rank+'번']:[]),p.prob+'%']),
    bars:picks.map(p=>p.prob),unit:'%',defaultView:ranked?'table':'bars',
    map:{root:title,branches:[
      {label:'내 자리',items:['근무 가능성 '+own+'%',basis]},
      {label:more?'일할 가능성이 높은 자리':'일할 가능성이 낮은 자리',
        items:picks.map(p=>p.name+'님 · '+(ranked?'스페어 '+p.rank+'번 · ':'')+p.prob+'%')},
      {label:'바꾸기 전에',items:['본배치에서 순번 확인','상대방 의사 확인']}
    ]}};
}

function boardResult(f,day,allows,now,limit,more,commute) {
  const m=f.mine, part=String(m?.part), b=f.board?.[part];
  if(f.boardISO!==day.iso||!['1','2'].includes(part)||!positive(b?.cut)||!positive(m?.no)||
     !Array.isArray(b.rows)||m.unsure)return reply('본배치에서 내 자리를 먼저 확인해야 해요. 순번 계산기에서 배치를 확인해 주세요.');
  const rows=Object.values(f.board).flatMap(x=>x.rows);
  const unique=distinct(rows,'name'), slot=distinct(b.rows,'no');
  const occupied=new Set(rows.filter(r=>r.holder).map(r=>r.holder));
  const owner=b.rows.find(r=>r.no===m.no);
  if(!slot(m.no)||owner.name!==f.me||owner.unsure||owner.holder||owner.tag||occupied.has(f.me)||
    owner.work!==(m.no<=b.cut)||owner.work!==m.work||rows.some(r=>r!==owner&&r.name===f.me&&r.work))
    return reply('본배치에서 바꿀 자리를 하나로 확인하기 어려워요. 내 순번을 먼저 확인해 주세요.');
  const beforeStandby=r=>{
    if(day.iso!==kst(now))return true;
    const tee=String(r.tee||'').match(/^\d{1,2}:\d\d/)?.[0];
    const trip=commute?.(day.iso,part,tee,0);
    const at=trip?.report||trip?.standby;
    return /^\d\d:\d\d$/.test(at)&&Date.parse(day.iso+'T'+at+':00+09:00')>now;
  };
  if(!beforeStandby(owner))
    return reply(rulesFor(day.iso)?'출근 보고 마감 전인지 확인되지 않거나 시간이 지났어요. 배치자에게 먼저 확인해 주세요.':'지금은 백대기 전인지 확인하기 어렵거나 이미 시간이 지났어요. 경기과에 먼저 확인해 주세요.');
  const ad=b.added?.n??0;
  if(!count(ad))return reply(unavailable);
  const start=Math.max(b.cut+ad,m.no);
  const mine='본배치 '+(day.danbu?'단부제':part+'부')+'에서 캐디님은 '+
    (owner.work?m.no+'번':'스페어 '+(m.no-b.cut)+'번')+'이에요.';
  if(more&&owner.work)return reply(mine+' 이미 근무가 잡혀 있어요. 대바로 자리를 맞바꿔도 근무가 한 번 더 생기지는 않아요.');
  const result=b.rows.filter(r=>positive(r.no)&&slot(r.no)&&unique(r.name)&&!occupied.has(r.name)&&allows(r)&&
      (more?r.work===true&&r.no<=b.cut&&beforeStandby(r):r.work===false&&r.no>start))
    .sort((a,b)=>b.no-a.no).slice(0,limit);
  if(more){
    if(!result.length)return reply(mine+' 배치표 글에서 근무 자리를 내놓은 분이 있는지 먼저 살펴보세요.');
    return {...reply(mine+' 근무를 원하시면 같은 부에서 근무가 잡힌 분께 여쭤보세요.\n'+
      result.map(r=>r.name+'님 · 배치 '+r.no+'번').join('\n')+'\n대바 의사는 아직 몰라요. 서로 동의해야 바뀌어요.'),details:swapSteps,
      selected:result.map(r=>r.name),presentation:boardView(day,part,mine,result,b.cut,more)};
  }
  if(!result.length)return reply(mine+' 지금은 더 뒤쪽에서 대바를 권할 만한 자리가 없어요.');
  return {...reply('쉬고 싶으시면 본배치에서 뒤쪽 스페어인 '+result[0].name+'님께 먼저 여쭤보세요.\n'+
    result.map(r=>r.name+'님 · 스페어 '+(r.no-b.cut)+'번 (배치 '+r.no+'번)').join('\n')+
    '\n예약이 늘면 근무할 수도 있어요. '+confirmed),
    details:[mine,ad?'본배치 뒤 예약이 '+ad+'팀 더 늘었어요.':'',swapSteps].filter(Boolean).join('\n'),
    selected:result.map(r=>r.name),presentation:boardView(day,part,mine,result,b.cut,more)};
}

// The calculator's probability is already conditional on attending. For
// projected positions only, put the member back at their original turn if
// their own day-off request is assumed not to go through. Never edit the
// forecast, a prior day, the posted board or someone else's request.
function attendingPlan(f,day,booked,backup){
  if(!backup||day.line?.gaOrder)return sparePlan(f,day.iso,booked);
  const applies=day.applies.filter(a=>!(a.name===f.me&&current(a)&&
    (a.group||a.kind)==='휴무'&&a.res!=='ok'));
  if(applies.length===day.applies.length)return sparePlan(f,day.iso,booked);
  const days=f.days.map(d=>d===day?{...d,applies}:d);
  return sparePlan({...f,days},day.iso,booked);
}

// Match the calculator's *positions* separately from its probability-sorted
// list. A zero for a missing provisional slot never means “available”.
function estimateResult(f,day,allows,booked,limit,more,sparesOnly,backup) {
  const line=day.line, rows=line?.rows;
  if(day.isBoard||day.stop||!usableShift(day)||!Array.isArray(rows)||!rows.length||
    String(f.part)==='3'||(f.boardISO&&day.iso<=f.boardISO))return reply(unavailable);
  const unique=distinct(rows,'name'), seq=distinct(rows,'seq');
  const hasSlot=r=>!line.gaOrder||Array.isArray(r.gaAt)&&r.gaAt.length===1&&
    ['1','2','d'].includes(String(r.gaAt[0]?.[0]))&&positive(r.gaAt[0]?.[1]);
  // A fixed team count and the forecast distribution can have the same
  // centre but yield different probabilities. Never silently mix them.
  const field=booked?'probB':'prob';
  if(booked&&(!count(line.cutB)||!rows.some(r=>r.probB!=null)))
    return reply('지금 예약만으로 계산한 자료가 아직 없어요. 예상 팀 수 기준으로 볼 수 있어요.');
  const probability=r=>count(r?.[field])&&r[field]<=100?r[field]:null;
  const mine=rows.find(r=>r.name===f.me);
  const own=probability(mine);
  if(own==null||!unique(f.me)||mine.gaOff||!hasSlot(mine)||mine.unsure||mine.gaTag||mine.holder||mine.tag||
     day.ga?.off?.some(r=>r.name===f.me))
    return reply('순번 계산기에서 캐디님이 바꿀 자리를 확인하기 어려워요. 본배치에서 내 순번을 먼저 확인해 주세요.');
  const plan=attendingPlan(f,day,booked,backup);
  const cut=booked?line.cutB:line.cut;
  const assigned=new Set(plan?.assigned||[]);
  const basis=(line.gaOrder?'가배치를 반영한 ':'')+(booked?'현재 예약':'예상 팀 수')+' 기준';
  const prefix=basis+'으로 캐디님의 근무 가능성은 '+own+'%예요.';
  if(!own&&!more)return reply(prefix+' 지금보다 더 낮은 자리는 없어요. 예약이 바뀔 수 있으니 본배치는 꼭 확인해 주세요.');
  const options=[];
  for(const r of rows){
    if(!unique(r.name)||!positive(r.seq)||!seq(r.seq)||!hasSlot(r)||!allows(r))continue;
    const prob=probability(r);
    if(prob==null)continue;
    if(more){
      if(prob>50&&prob>own&&assigned.has(r.name))options.push({name:r.name,prob,seq:r.seq});
      continue;
    }
    if(assigned.has(r.name)||prob>=50||prob>=own)continue;
    const rank=(plan?.spare.indexOf(r.name)??-1)+1;
    // Positions outside the calculator's six projected spares are not
    // labelled as spares. Only use unassigned rows beyond a known cutoff.
    if(!rank&&(sparesOnly||line.gaOrder||!count(cut)||r.seq<=cut))continue;
    options.push({name:r.name,prob,rank,seq:r.seq});
  }
  if(more){
    if(!options.length)return reply(prefix+' 지금보다 일할 가능성이 높은 대바 자리는 아직 찾지 못했어요.');
    const top=options.sort((a,b)=>b.prob-a.prob||a.seq-b.seq).slice(0,limit);
    return {...reply(prefix+' 일을 더 원하시면 근무 가능성이 높은 쪽부터 여쭤보세요.\n'+
      top.map(p=>p.name+'님 · '+p.prob+'%').join('\n')+'\n본배치에서 달라질 수 있어요. 상대 의사는 직접 확인해 주세요.'),
      details:'순번 계산기에서 근무가 예상되고 캐디님보다 가능성이 높은 자리예요.\n'+swapSteps,
      selected:top.map(r=>r.name),presentation:estimateView(day,basis,own,top,more)};
  }
  const ranked=options.filter(x=>x.rank);
  const picks=(ranked.length?ranked:options)
    .sort((a,b)=>a.prob-b.prob||b.rank-a.rank||b.seq-a.seq).slice(0,limit);
  if(!picks.length)return reply(prefix+' 지금은 근무 가능성이 더 낮은 대바 상대를 추천하기 어려워요. 본배치가 나오면 다시 살펴볼게요.');
  const desc=ranked.length?'예상 스페어 중에선 ':'스페어 순번은 미정이에요. 근무 가능성만 보면 ';
  const text=picks.map(p=>p.name+'님 · '+(p.rank?'예상 스페어 '+p.rank+'번 · ':'')+p.prob+'%').join('\n');
  return {...reply(desc+picks[0].name+'님께 먼저 여쭤보세요.\n'+
    basis+' 근무 가능성 · 캐디님 '+own+'%\n'+text+'\n본배치에서 달라질 수 있어요. '+confirmed),
    details:[basis+'으로 캐디님보다 근무 가능성이 낮고 50% 미만인 자리부터 살폈어요.',
      '표시된 값은 그 자리에서 일할 가능성이에요. 상대가 대바에 응할 확률은 아니에요.',swapSteps].join('\n'),
    selected:picks.map(r=>r.name),presentation:estimateView(day,basis,own,picks,more,ranked.length>0)};
}

function rememberedDate(state,s) {
  const a=state.agent;
  if(a?.current==='swap'&&!a.swap?.fromDays)return a.swap?.iso;
  if(a?.current==='days'||a?.current==='swap'&&a.swap?.fromDays){
    const {dates=[],focus}=a.days||{};
    const i=/첫(?:날|번)|1번째/.test(s)?0:/두번|둘째|2번째/.test(s)?1:/세번|셋째|3번째/.test(s)?2:
      /마지막/.test(s)?dates.length-1:-1;
    return i>=0?dates[i]:dates.includes(focus)?focus:dates.length===1?dates[0]:undefined;
  }
  const prior=state.history[0];
  return ['work','off','weather'].includes(prior?.kind)&&validDay(prior.date)?prior.date:undefined;
}

export async function swapTurn({question,uid,role,state,deps,now,onSelection}){
  const s=question.replace(/[\s?!,…]/g,'').replace(/[.]+$/,'');
  const prev=state.agent?.current==='swap'?state.agent.swap:null;
  const swap=/대바|대기바꿈|대기바꾸|대기를?바꿀|자리(?:를)?(?:바꿀|맞바꾸|바꾸고|교환)/.test(s);
  let conditional=false;
  const purpose=swapPurpose(s.replaceAll('.',''),()=>{conditional=true;});
  const find=/추천|후보|상대|누구|누가|(?:어떤|어느|몇번)(?:분|자리|순번)|사람|할분|할만한|찾아|소개|골라|스페어|뒤쪽|뒷순번|가능한분|(?:안될|안되는|안잡힐|낮은)(?:자리|순번)|대바(?:하(?:기|면)|할)?(?:좋을|좋은|괜찮은|가능한|해줄)(?:캐디|분|순번|자리)/.test(s);
  const how=/방법|어떻게(?:해|하|신청)|절차|어디에|어디서|어떡해/.test(s);
  if(swap&&how&&!/추천|찾아|누구|누가|골라/.test(s))return reply(swapSteps);
  const calendar=prev||swap||find&&/스페어/.test(s)?calendarQuestion(question,now):null;
  if(!calendar)return;
  const q=prepareQuestion(calendar.text,now).replace(/[\s?!,…]/g,'').replace(/[.]+$/,'');
  const requestWork=/일하고싶|일을?더하고|근무(?:를)?(?:받|더하|하고싶)|일을?받|내가(?:일|근무)하고|근무(?:가|할)?(?:확률|가능성)이?높/.test(s);
  const rest=conditional||/쉬고싶|쉬려|쉴수|일하고싶지않|일하고싶진않|일이?안(?:될|잡힐)|근무(?:할)?(?:확률|가능성)이?낮은/.test(s);
  const more=!rest&&(requestWork||!!prev?.more&&!swap&&!/쉬고|쉴|낮은/.test(s));
  const sparesOnly=/스페어(?:인사람|순번|중에서|중에|중|자리|인분)?만/.test(s)||!!prev?.sparesOnly&&!swap;
  const refine=prev&&!/날씨|내순번|출근시간|수익|정산|사진|일지|신청자|신청할까|휴무쓸까|비올|비와|기온/.test(s)&&
    (dateFollowup(q.replace(/^(?:그러면|그럼|아니|다시|혹시)/,''))||
      prev.fromDays&&/^(?:그럼)?(?:첫|두|세|1|2|3|둘|셋|마지막)(?:번?째)?날/.test(s)||
      /^(?:그러면|그럼|그중|그날|거기서|딱|혹시|다시|이제|아니|지금)*(?:(?:현재|실제)?예약(?:팀수)?(?:으로|기준)|예상(?:팀수)?(?:으로|기준)|[한두세123](?:명|분)만|다시추천|누구랑|누구한테|왜추천|제일뒤|가장뒤|한사람만)/.test(s));
  if(!(swap&&find||refine||find&&/스페어/.test(s)&&/바꿔|바꾸|바꿀|쉬고싶|넘기|넘길/.test(s)))return;
  if(!['member','admin'].includes(role)||!deps.swapSafety)return reply(unavailable);
  if(/(?:대바|추천|후보|상대|명단|이름|찾|알려|조회|확인|보여)(?:은|는|을|를)?(?:(?:해주|하|주)?지(?:는)?(?:마|말)|말고|빼고|필요없|안해)/.test(s))
    return reply('네, 대바 상대는 찾지 않을게요.');
  if(/신청해줘|바꿔줘|연락해|보내줘|등록해|댓글달|대신해줘|전송|신청했|이름전부|전부알려|명단|연락처|휴가|병가/.test(purpose))
    return reply('디디가 대신 연락하거나 자리를 바꿀 수는 없어요. '+swapSteps);
  const prior=rememberedDate(state,s);
  const date=calendar.unknown?null:forecastDate(q,kst(now),prior);
  const iso=date===undefined?prior:date;
  const booked=/예상(?:팀수)?(?:으로|기준)/.test(s)?false:/(?:지금|현재|실제)?예약(?:팀수)?(?:으로|기준)/.test(s)?true:prev?.booked??false;
  const limit=/한(?:분|명|사람)만|1(?:분|명)만/.test(s)?1:/두(?:분|명)만|2(?:분|명)만/.test(s)?2:3;
  const pending=!validDay(iso);
  const fromDays=pending&&(state.agent?.current==='days'||!!prev?.fromDays);
  const backup=conditional||!!prev?.backup&&!swap&&!more&&(prev.pending||prev.iso===iso);
  state.agent={...state.agent,current:'swap',swap:{iso:pending?undefined:iso,booked,pending,more,sparesOnly,fromDays,backup}};
  state.agentTurn=state.keep=true;
  if(pending)return {...reply('어느 날 대바를 알아볼까요? 날짜만 알려주시면 '+(more?'근무가 유력한 자리':'뒤쪽 스페어')+'부터 살펴볼게요.'),context:{intent:'help'}};
  const finish=out=>({...out,answer:dateText(iso)+'\n'+out.answer,context:{intent:'work',iso,period:iso}});
  if(!forecastWindow(now,iso).work)return finish(reply(iso<kst(now)?'이미 지난 날이라 대바를 권하기 어려워요.':'아직 순번 계산기에서 볼 수 있는 날짜가 아니에요.'));
  try{
    const profile=deps.getProfile(uid),me=profile?.board_name?.trim();
    if(!namesOnly(me))return finish(reply('내 배치표 이름을 먼저 확인해 주세요. 이름이 있어야 바꿀 자리를 찾을 수 있어요.'));
    let wx=null;
    try{wx=await deps.weather?.getDaily();}catch{/* same fallback as the calculator */}
    const f=deps.forecastFor(me,{labelToISO:deps.labelToISO,now,wx});
    const day=f?.days?.find(d=>d.iso===iso);
    if(!f?.ok||f.me!==me||!day)return finish(reply(unavailable));
    const third=profile.caddie_type==='part3'||!profile.caddie_type&&/^3(?:부)?$/.test(profile.part);
    if(third&&(!/^(12|01|02)$/.test(iso.slice(5,7))||!f.ring?.names?.includes(me)||
       !['1','2'].some(p=>f.board?.[p]?.rows?.some(r=>r.name===me&&positive(r.no)&&!r.unsure))))
      return finish(reply('3부반은 겨울 통합 순번인지 먼저 확인해야 해요. 경기과에 확인해 주세요.'));
    const actual=iso===f.boardISO||day.isBoard;
    const allows=permitted(day,deps.swapSafety(iso,{takeWork:more&&!actual&&!!day.line?.gaOrder}),me);
    if(!allows)return finish(reply(unavailable));
    const {selected,...out}=actual?boardResult(f,day,allows,now,limit,more,deps.commute):estimateResult(f,day,allows,booked,limit,more,sparesOnly,backup);
    if(selected)onSelection?.(selected,iso);
    if(out.details){
      if(swapNote(iso)) out.details=out.details.replace(swapSteps,swapNote(iso));
      const qualify=text=>(backup?'휴무가 반영되지 않을 경우를 가정했어요.\n':'')+
        (third&&!actual?'겨울 통합 순번일 때의 예상이에요.\n':'')+text+
        (day.shifted&&!actual?' 시간표가 바뀐 날이라 오차가 클 수 있어요.':'');
      out.answer=qualify(out.answer);
      if(out.presentation){
        if(/결론만|한줄로|한마디로|답만|요점만|짧게|간단히|글로만/.test(s))delete out.presentation;
        else out.presentation.summary=qualify(out.presentation.summary);
      }
      out.detailsLabel='추천 기준과 대바 방법';
      if(Number.isFinite(day.seenAt)&&day.seenAt>=Date.UTC(2000,0)&&day.seenAt<=now){
        const t=new Date(day.seenAt+32400000).toISOString();
        out.details+='\n예약 자료 기준 '+dateText(t.slice(0,10))+' '+t.slice(11,16)+' (한국 시간)';
      }
    }
    return finish(out);
  }catch{return finish(reply(unavailable));}
}
