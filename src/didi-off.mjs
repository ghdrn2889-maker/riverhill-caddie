// Project only facts useful for this member. The raw roster, post titles, free
// text and other members' names must never become part of a chat response.
const list=value=>Array.isArray(value)?value:[];
const positive=n=>Number.isSafeInteger(n)&&n>0;
const kst=ms=>new Date(ms+9*3600000).toISOString();
const validTime=ms=>Number.isFinite(ms)&&ms>=Date.UTC(2000,0,1)&&ms<Date.UTC(2100,0,1);
function stamp(ms) {
  const date=kst(ms);
  return +date.slice(5,7)+'월 '+(+date.slice(8,10))+'일 '+date.slice(11,16);
}

function applications(day,name) {
  // Same group as the calculator. Order includes other kinds of applications
  // and cannot be used to infer priority or approval.
  const posts=list(day?.applies).filter(a=>a?.name&&['휴무','프리휴무'].includes(a.kind||a.group));
  const active=new Set(posts.filter(a=>!a.cancelled&&!a.cancelOnly).map(a=>a.name));
  return {count:Array.isArray(day?.applies)?active.size:null,pending:active.has(name),
    withdrawn:!active.has(name)&&posts.some(a=>a.name===name)};
}

// Compare people per day, once per future date. An empty feed may reflect
// incomplete collection. Neither this sample nor the calculator predicts approval.
function demandFor(days,iso,time,count) {
  if(!validTime(time)||!positive(count))return {};
  const today=kst(time).slice(0,10);
  if(iso<=today)return {};
  const sample=new Map();
  for(const day of list(days)) {
    const date=day?.iso;
    if(!/^20\d\d-\d\d-\d\d$/.test(date)||date<=today||date===iso||day.isBoard||sample.has(date))continue;
    const other=applications(day).count;
    if(positive(other))sample.set(date,other);
  }
  if(!sample.size)return {};
  const n=sample.size;
  const total=[...sample.values()].reduce((a,b)=>a+b,0);
  const average=Math.round(total*10/n)/10;
  const high=n>=2&&count>average;
  const basis=n===1?'신청 글이 있는 다른 하루는 '+total+'명이에요.':
    '신청 글이 있는 다른 날짜 '+n+'일의 하루 평균은 '+average+'명이에요.'+
    (high?' 이날은 평균보다 신청자가 많아요.':'');
  return {high,basis,average,n};
}

// A single winter shift can use both crews. Require the calculator's
// combined demand or its validated provisional order for a mixed line.
export function usableShift(day) {
  const line=day?.line;
  const parts=Array.isArray(line?.parts)?line.parts.map(String):String(line?.part||'').split('+').filter(Boolean);
  if(parts.some(p=>p!=='1'&&p!=='2'))return false;
  if(!day?.danbu||parts.length<=1)return true;
  return parts.length===2&&new Set(parts).size===2&&
    (!!line.gaOrder||Number.isFinite(line.all?.pred)&&line.all.pred>=0&&Number.isFinite(line.all.booked)&&line.all.booked>=0);
}

function prediction(f,day,row,card) {
  const line=day?.line;
  const parts=Array.isArray(line?.parts)?line.parts.map(String):String(line?.part||'').split('+').filter(Boolean);
  if([f.part,card?.part,line?.gaOrder&&row?.gaPart,...parts].some(p=>/^3(?:부)?$/.test(p))||/3부/.test(day?.stop||''))
    return {third:true,note:'3부는 순번 계산기에서 근무 가능성을 예측하지 않아요.'};
  if(day?.stop||!row||!Number.isFinite(row.prob)||row.prob<0||row.prob>100||
    !usableShift(day))
    return {note:'아직 근무 가능성을 가늠하기 어려워요.'};
  const rows=list(line.rows);
  // The API sorts by probability. The calculator's displayed position uses
  // crew sequence and excludes provisional absences before this member.
  const seq=rows.every(r=>positive(r?.seq))&&new Set(rows.map(r=>r.seq)).size===rows.length
    ?rows.filter(r=>!r.gaOff&&r.seq<row.seq).length+1:null;
  const part=day.danbu?'단부제':parts.length===2?'1·2부 합산':parts.length?parts[0]+'부':'';
  return {prob:row.prob,position:positive(seq)?(part?part+' ':'')+'예상 조 순서로 '+seq+'번째예요.':'',
    seat:positive(seq)?['예상 순번',(part?part+' ':'')+seq+'번째']:null};
}

export function roster(f,day,card,iso,row) {
  if(f.boardISO===iso||day?.isBoard) {
    const m=f.boardISO===iso?f.mine:null;
    const entries=list(f.board?.[m?.part]?.rows);
    const cell=entries.find(r=>r?.no===m?.no);
    if(!positive(m?.no)||m.unsure||entries.length&&(!cell||cell.unsure||cell.name!==f.me))
      return {state:'check',note:'본배치에서 내 자리를 확인하기 어려워요. 이름이 안 보여도 휴무로 단정할 수 없어요.'};
    const part=day?.danbu?'단부제 ':['1','2','3'].includes(String(m.part))?m.part+'부 ':'';
    const prefix='본배치 '+part+m.no+'번';
    const seat=['본배치',part+m.no+'번'];
    if(m.work===true)return {state:'work',seat,note:prefix+'에 근무가 잡혀 있어요.'};
    if(m.work===false&&positive(m.cut)&&m.no>m.cut)
      return {state:'spare',seat,spare:m.no-m.cut,note:prefix+'으로 스페어 '+(m.no-m.cut)+'번이에요. 대기 중에도 근무가 잡힐 수 있어요.'};
    return {state:'check',note:prefix+'이지만 근무 여부를 확인할 수 없어요.'};
  }
  const excluded=row?.gaOff||list(day?.ga?.off).some(x=>x?.name===f.me);
  const direct=card?.date===iso&&positive(card.pos)?card:null;
  const order=day?.line?.gaOrder;
  const pos=direct?.pos||(order&&positive(row?.gaPos)?row.gaPos:null);
  if(excluded) {
    if(pos)return {state:'check',note:'가배치와 순번 계산기의 근무 표시가 달라요.'};
    return {state:'check',note:day.ga?.carry||day.line?.gaCarry
      ?'이전 가배치 기록 때문에 계산에서 빠져 있어요. 그날의 휴무 여부는 아직 몰라요.'
      :'가배치상 근무 순번에서 빠져 있어요. 본배치에서 다시 확인해 주세요.'};
  }
  const estimate=prediction(f,day,row,direct);
  const gaAt=validTime(order?.at)?order.at:direct?.at;
  if(pos) {
    const work=!estimate.third&&direct?.status==='work'&&positive(direct.cut)&&pos<=direct.cut;
    const spare=direct?.status==='spare'&&positive(direct.spareRank);
    const part=direct?.part||row?.gaPart;
    const shift=day?.danbu||part==='단부제'?'단부제 ':/^[123](?:부)?$/.test(part)?String(part)[0]+'부 ':'';
    const position=shift+'가배치 '+pos+'번'+(work?'에 근무 예정이에요.':spare?'으로 대기 중이에요.':'이에요.');
    // A card alone does not prove that the calculator used this roster.
    // Never substitute the display sequence for an actual slot number.
    const seat=['가배치',shift+pos+'번'];
    if(order&&Number.isFinite(estimate.prob))return {state:'provisional',seat,position,prob:estimate.prob,gaAt};
    return {state:'provisional',seat,gaAt,note:position+' 본배치에서 달라질 수 있어요.'+(estimate.third?' '+estimate.note:'')};
  }
  if(order&&Number.isFinite(estimate.prob))return {...estimate,gaAt,
    position:'가배치 차례를 반영한 '+(estimate.position||'예상이에요.')};
  return estimate;
}

const why='어떤 이유로 쉬고 싶으세요?';
const weather='날씨에 따라 근무가 취소될 수 있어요. 경기과 공지를 참고해서 휴무는 직접 결정해 주세요.';
const swap='대바로 자리를 바꾸는 방법도 있어요. 상대가 자리를 받아야 바뀌어요.';

// Only render evidence already available to the member. Never include
// names, post contents, private reasons or an inferred approval chance.
function decisionView(iso,job,posts,demand,facts){
  if(job.state==='check'||!job.seat&&!facts.chance)return;
  const title=Number(iso.slice(5,7))+'월 '+Number(iso.slice(8))+'일 휴무 판단';
  const duty=[];
  if(job.seat)duty.push(job.seat);
  if(job.state==='spare')duty.push(['스페어',job.spare+'번']);
  if(job.state==='work')duty.push(['배치 상태','근무']);
  if(facts.chance)duty.push(['근무 가능성',job.prob+'%']);
  const requests=[];
  if(posts.count>0)requests.push(['카페 휴무 신청',posts.count+'명']);
  if(facts.demand&&demand.n>1)requests.push(['다른 '+demand.n+'일 평균',demand.average+'명']);
  const rows=[...duty,...requests];
  if(rows.length<2)return;
  const final=job.state==='work'||job.state==='spare';
  const subtitle=final?'본배치 기준이에요.':(facts.chance?'출근을 가정한 예상이에요. ':'')+'본배치에서 달라질 수 있어요.';
  const branches=[{label:'내 순번과 근무',items:duty.map(r=>r.join(' '))}];
  if(requests.length)branches.push({label:'카페 휴무 신청',items:[
    '취소 제외 '+posts.count+'명',...requests.slice(1).map(r=>r.join(' ')),
    ...(demand.high?['평균보다 많은 편']:[])]});
  const checks=final?['대바는 상대방 동의 필요','조정은 경기과에 문의']:
    ['실제 순번은 본배치에서 확인',...(demand.high?['꼭 쉬어야 한다면 미리 확인']:[])];
  branches.push({label:'확인할 점',items:checks});
  return {title,subtitle,columns:['항목','내용'],rows,map:{root:title,branches},defaultView:'map'};
}
export const swapSteps='먼저 자리를 바꿀 분과 얘기해 보세요. 상대가 자리를 받아야 대바가 돼요. 배치 전에는 배치표 글에 댓글을 남기고 당일엔 배치자에게 직접 알려 주세요. 앱의 ‘순번 고치기’는 내 화면만 바꿔요.';
function recommendation(job,posts,reason,myState,high) {
  if(myState==='ok')return ['work','spare','provisional'].includes(job.state)
    ?'휴무는 승인됐지만 배치표에는 자리가 남아 있어요. 경기과에 바로 확인해 주세요.'
    :'휴무가 승인된 상태예요. 본배치에 반영됐는지만 한 번 더 살펴보세요.';
  if(myState==='wait')return '휴무 신청이 아직 처리 대기 중이에요. '+(job.state||reason==='must'
    ?'마음이 쓰이시면 경기과에 지금 확인해 보세요.':'다시 신청하실 필요는 없어요.');
  if(myState==='no')return '아쉽게도 휴무 신청이 반려됐어요. '+swapSteps;
  if(reason==='weather')return posts.pending?'이미 휴무 신청 글이 있어요. 경기과에 처리 결과를 확인해 주세요.':'';
  if(job.state==='work'||job.state==='spare')
    return '꼭 쉬셔야 한다면 대바도 방법이에요. '+swapSteps;
  if(job.state==='check')return '새로 신청하기 전에 경기과에 내 근무 상태부터 확인해 보세요.';
  if(posts.pending)return '이미 휴무 신청 글이 있어요. 다시 신청하시기 전에 경기과에 결과부터 확인해 보세요.';
  if(job.state==='provisional'&&(job.prob==null||job.prob>=30))return '쉬셔야 한다면 경기과에 지금 조정이 가능한지 물어보세요.';
  if(job.prob<30){
    if(reason==='must')return '가능성은 낮지만 꼭 비워 두셔야 한다면 경기과에 미리 확인해 두시면 마음이 놓이실 거예요.';
    if(reason==='rest')return '회복이 먼저예요. 여유가 있다면 휴무는 아껴 두고 본배치를 기다려 보셔도 돼요.';
    return '휴무는 아껴 두고 본배치를 조금 더 지켜보셔도 좋겠어요.';
  }
  if(reason==='must')return high
    ?'휴무를 원하는 분이 많은 편이에요. 미리 신청하시고 승인 여부도 살펴보세요.'
    :'미리 휴무를 신청해 두시면 마음이 한결 편하시겠어요. 승인 여부도 꼭 살펴보세요.';
  if(reason==='rest')return job.prob>=70
    ?'회복이 필요하다면 미리 휴무를 신청해 두시는 게 좋겠어요.'
    :'푹 쉬실 날이 필요하다면 휴무를 미리 신청해 두셔도 좋아요.';
  if(reason==='flex')return '그럼 휴무는 꼭 필요하실 때를 위해 아껴 두셔도 좋겠어요.';
  if(high)return '휴무 신청이 많은 편이에요. 꼭 쉬셔야 한다면 경기과에 지금 신청할 수 있는지 확인해 보세요.';
  if(job.prob>=70)return '꼭 쉬셔야 한다면 휴무 신청을 서두르는 게 좋겠어요.';
  return '꼭 쉬셔야 한다면 일찍 휴무를 신청하시고, 여유가 있다면 본배치를 기다려 보셔도 돼요.';
}

export function offAdvice({forecast:f,card,iso,now,reason='unknown',detail=false,myState}={}) {
  const time=Number(now);
  if(!/^20\d\d-\d\d-\d\d$/.test(iso)||!Number.isFinite(Date.parse(iso))||new Date(iso).toISOString().slice(0,10)!==iso)
    return {answer:'어느 날 쉬고 싶으세요? 날짜를 알려주세요.',uncertain:true};
  if(validTime(time)&&iso<kst(time).slice(0,10))return {answer:'이미 지난 날짜예요. 그날 근무 여부는 근무 일지에서 확인해 주세요.',uncertain:true};
  const known=['ok','wait','no'].includes(myState);
  // Keep each piece of evidence separate. The chat can omit a fact already
  // shown in the short reply without trying to parse the Korean prose.
  const facts={};
  const write=lead=>[lead,...Object.values(facts)].filter(Boolean).join('\n');
  if(reason==='weather')facts.weather=weather;
  if(!f?.me||f.ok===false) {
    const missing='아직 근무 정보를 확인할 수 없어요.';
    const lead=known?recommendation({},{},reason,myState):missing;
    if(known)facts.availability=missing;
    else if(reason!=='weather'){
      facts.action='꼭 쉬셔야 한다면 경기과에 먼저 확인해 보세요.';
      facts.swap=swap;
    }
    return {answer:(reason==='unknown'&&!known?why+'\n':'')+write(lead),facts,lead,uncertain:true};
  }
  const day=list(f.days).find(d=>d?.iso===iso);
  const row=list(day?.line?.rows).find(r=>r?.name===f.me);
  const job=roster(f,day,card,iso,row);
  const posts=applications(day,f.me);
  const demand=demandFor(f.days,iso,time,posts.count);
  const wx=f.wx?.[iso]||day?.wxAdj?.w;
  const ask=reason==='unknown'&&!known&&!posts.pending;
  const lead=recommendation(job,posts,reason,myState,demand.high);
  if(job.note)facts.roster=job.note;
  if(job.prob!=null&&(myState!=='ok'||detail)) {
    if(job.position)facts.position=job.position;
    facts.chance='순번 계산기에서 출근을 가정한 근무 가능성은 '+job.prob+'%예요.';
    facts.caution=myState==='ok'?'계산기에 승인 결과가 아직 반영되지 않았을 수 있어요.':'실제 순번은 본배치에서 달라질 수 있어요.';
    if(reason==='weather'&&!wx)facts.noForecast='그날 골프장 예보는 아직 확인할 수 없어요.';
  }
  if(posts.withdrawn)facts.withdrawn='카페에는 내 휴무 신청을 취소한 기록이 있어요.';
  if(posts.pending&&myState==='none')facts.pending='앱의 신청 내역에는 보이지 않으니 카페 글과 함께 확인해 주세요.';
  if(posts.pending&&!known&&!lead.includes('신청 글')&&myState!=='none')
    facts.pending='내 휴무 신청 글은 보이지만 글만으로는 승인 여부를 알 수 없어요.';
  if(detail||posts.count!=null) {
    facts.count=posts.count==null?'그날 휴무 신청 인원은 확인할 수 없어요.':
      posts.count?'카페에서 취소를 뺀 휴무 신청자는 '+posts.count+'명이에요.':'카페에서 취소되지 않은 휴무 신청 글은 아직 보이지 않아요.';
  }
  if(demand.basis&&(detail||demand.high))facts.demand=demand.basis;
  if(reason!=='weather'&&!known&&!posts.pending&&!lead.includes('대바')&&job.state!=='check'&&
      (reason==='unknown'||reason==='private'||job.prob>=70))facts.swap=swap;
  if(day?.wxAdj&&Number.isFinite(job.prob))facts.weatherApplied='날씨가 이미 반영된 순번 계산기 예상이에요.';
  const provisional=validTime(job.gaAt)&&job.gaAt<=time;
  const booked=validTime(day?.seenAt)&&day.seenAt<=time;
  if(validTime(time)) {
    const times=[];
    if(provisional)times.push('가배치 기준 '+stamp(job.gaAt));
    if(job.prob!=null&&booked&&(!provisional||detail&&day.seenAt!==job.gaAt))times.push('예약 자료 기준 '+stamp(day.seenAt));
    if((detail||!times.length)&&validTime(f.at)&&f.at<=time)times.push('계산기 조회 시각 '+stamp(f.at));
    if(times.length)facts.timing=times.join(' · ')+' (한국 시간)';
  }
  const observed=provisional?job.gaAt:booked?day.seenAt:validTime(f.at)&&f.at<=time?f.at:null;
  const presentation=!known&&!posts.pending&&!ask&&reason!=='weather'&&reason!=='rest'
    &&decisionView(iso,job,posts,demand,facts);
  return {answer:(ask?why+'\n':'')+write(lead),facts,lead,note:job.note,state:job.state,prob:job.prob,pending:posts.pending,
    ...(presentation?{presentation}:{}),
    asOf:observed?stamp(observed):'',source:provisional?'가배치':booked?'예약 자료':'계산기 조회',high:demand.high,count:posts.count,
    uncertain:!['work','spare'].includes(job.state)||myState==='ok'||myState==='wait'};
}
