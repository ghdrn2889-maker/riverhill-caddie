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
  const basis=n===1?'신청 글이 확인된 다른 하루는 '+total+'명이에요.':
    '신청 글이 확인된 다른 날짜 '+n+'일의 하루 평균은 '+average+'명이에요.'+
    (high?' 이날은 평균보다 신청자가 많아요.':'');
  return {high,basis};
}

function prediction(f,day,row) {
  const line=day?.line;
  const parts=Array.isArray(line?.parts)?line.parts.map(String):String(line?.part||'').split('+').filter(Boolean);
  if(/^3(?:부)?$/.test(f.part)||parts.includes('3')||/3부/.test(day?.stop||''))
    return {note:'3부는 순번 계산기에서 근무 가능성을 예측하지 않아요.'};
  if(day?.stop||!row||!Number.isFinite(row.prob)||row.prob<0||row.prob>100||
    parts.some(p=>p!=='1'&&p!=='2')||day.danbu&&parts.length>1)
    return {note:'해당 날짜의 근무 가능성을 아직 확인할 수 없어요.'};
  const rows=list(line.rows);
  // The API sorts by probability. The calculator's displayed position uses
  // crew sequence and excludes provisional absences before this member.
  const seq=rows.every(r=>positive(r?.seq))&&new Set(rows.map(r=>r.seq)).size===rows.length
    ?rows.filter(r=>!r.gaOff&&r.seq<row.seq).length+1:null;
  const part=day.danbu?'단부제':parts.length===2?'1·2부 합산':parts.length?parts[0]+'부':'';
  return {prob:row.prob,position:positive(seq)?(part?part+' ':'')+'예상 조 순서로 '+seq+'번째예요.':''};
}

function roster(f,day,card,iso,row) {
  if(f.boardISO===iso||day?.isBoard) {
    const m=f.boardISO===iso?f.mine:null;
    const entries=list(f.board?.[m?.part]?.rows);
    const seat=entries.find(r=>r?.no===m?.no);
    if(!positive(m?.no)||m.unsure||entries.length&&(!seat||seat.unsure||seat.name!==f.me))
      return {state:'check',note:'본배치에서 내 자리를 확인하기 어려워요. 이름이 안 보여도 휴무로 단정할 수 없어요.'};
    const part=day?.danbu?'단부제 ':['1','2','3'].includes(String(m.part))?m.part+'부 ':'';
    const prefix='본배치 '+part+m.no+'번';
    if(m.work===true)return {state:'work',note:prefix+'에 근무가 잡혀 있어요.'};
    if(m.work===false&&positive(m.cut)&&m.no>m.cut)
      return {state:'spare',note:prefix+'으로 스페어 '+(m.no-m.cut)+'번이에요. 대기 중에도 근무가 잡힐 수 있어요.'};
    return {state:'check',note:prefix+'이지만 근무 여부를 확인할 수 없어요.'};
  }
  const excluded=row?.gaOff||list(day?.ga?.off).some(x=>x?.name===f.me);
  const provisional=card?.date===iso&&positive(card.pos);
  if(excluded) {
    if(provisional)return {state:'check',note:'가배치와 순번 계산기의 근무 표시가 달라요.'};
    return {state:'check',note:day.ga?.carry||day.line?.gaCarry
      ?'이전 가배치 기록 때문에 계산에서 빠져 있어요. 그날의 휴무 여부는 아직 몰라요.'
      :'가배치상 근무 순번에서 빠져 있어요. 본배치에서 다시 확인해 주세요.'};
  }
  if(provisional) {
    const work=card.status==='work'&&positive(card.cut)&&card.pos<=card.cut;
    const spare=card.status==='spare'&&positive(card.spareRank);
    return {state:'provisional',note:'가배치 '+card.pos+'번'+(work?'에 근무 예정이에요.':spare?'으로 대기 중이에요.':'이에요.')+' 본배치에서 달라질 수 있어요.'};
  }
  return prediction(f,day,row);
}

const why='어떤 이유로 쉬고 싶으세요?';
const weather='날씨에 따라 근무가 취소될 수 있지만 예보만으로는 알 수 없어요. 취소 여부는 경기과 공지로 확인해 주세요. 휴무는 직접 결정해 주세요.';
const swap='휴무 대신 대바도 가능해요. 상대가 자리를 받아야 실제로 바뀌어요.';
function recommendation(job,posts,reason,myState,high) {
  if(myState==='ok')return ['work','spare','provisional'].includes(job.state)
    ?'휴무 신청은 승인됐지만 배치표에도 자리가 있어요. 경기과에 바로 확인해 주세요.'
    :'휴무 신청이 승인된 상태예요. 본배치에도 반영됐는지 확인해 주세요.';
  if(myState==='wait')return '휴무 신청이 처리 대기 중이에요. '+(job.state||reason==='must'
    ?'경기과에 바로 진행 상황을 확인해 보세요.':'중복 신청은 피하고 처리 결과를 확인해 주세요.');
  if(myState==='no')return '휴무 신청이 반려됐어요. 꼭 쉬어야 한다면 경기과에 '+(job.state==='work'||job.state==='spare'
    ?'근무 조정이나 대바가 가능한지 확인해 보세요.':'다른 방법이 있는지 문의해 보세요.');
  if(reason==='weather')return posts.pending?'이미 휴무 신청 글이 있어요. 경기과에 처리 결과를 확인해 주세요.':'';
  if(job.state==='work'||job.state==='spare')
    return '쉬어야 한다면 경기과에 바로 연락해서 근무 조정이나 대바가 가능한지 확인해 보세요.';
  if(job.state==='check')return '새로 신청하기 전에 경기과에 내 근무 상태부터 확인해 보세요.';
  if(posts.pending)return '이미 휴무 신청 글이 있어요. 다시 신청하기 전에 경기과에 처리 결과를 확인해 보세요.';
  if(job.state==='provisional')return '가배치가 나왔으니 쉬어야 한다면 지금 경기과에 조정이 가능한지 물어보세요.';
  if(job.prob<30){
    if(reason==='must')return '근무 가능성은 낮지만 꼭 비워야 하는 날이라면 경기과에 미리 확인해 주세요.';
    if(reason==='rest')return '회복이 우선이에요. 근무 가능성이 낮으니 휴무는 아껴 두고 본배치를 지켜봐도 돼요. 쉬어야 한다면 경기과에 먼저 알려 주세요.';
    return '일정을 조정할 수 있다면 휴무를 아껴 두고 본배치를 지켜봐도 좋아요.';
  }
  if(reason==='must')return high
    ?'중요한 일정이라면 미리 휴무를 신청하고 승인 여부를 확인해 주세요. 신청자가 많아도 선착순인지는 알 수 없어요.'
    :'꼭 비워 둬야 하는 날이라면 미리 휴무를 신청하고 승인 여부도 확인해 주세요.';
  if(reason==='rest')return job.prob>=70
    ?'회복이 필요하다면 미리 휴무를 신청해 두는 게 좋겠어요.'
    :'회복이 우선이라면 근무 예상에 기대지 말고 휴무 신청이 가능한지 확인해 보세요.';
  if(reason==='flex')return '근무해도 괜찮다면 휴무를 아껴 두세요. 쉬어야 할 사정이 생기면 일찍 신청해 보세요.';
  if(high)return '휴무 신청자가 많은 편이에요. 꼭 비워야 하는 날이라면 경기과에 신청 가능 여부를 확인해 주세요.';
  if(job.prob>=70)return '근무가 잡힐 가능성이 커요. 중요한 일정이 있다면 휴무 신청을 서두르는 게 좋아요.';
  return '꼭 쉬어야 한다면 일찍 휴무를 신청해 보세요. 근무해도 괜찮다면 본배치를 더 지켜봐도 좋아요.';
}

export function offAdvice({forecast:f,card,iso,now,reason='unknown',detail=false,myState}={}) {
  const time=Number(now);
  if(!/^20\d\d-\d\d-\d\d$/.test(iso)||!Number.isFinite(Date.parse(iso))||new Date(iso).toISOString().slice(0,10)!==iso)
    return {answer:'어느 날 쉬고 싶으세요? 날짜를 알려주세요.',uncertain:true};
  if(validTime(time)&&iso<kst(time).slice(0,10))return {answer:'이미 지난 날짜예요. 그날 근무 여부는 근무 일지에서 확인해 주세요.',uncertain:true};
  const known=['ok','wait','no'].includes(myState);
  const lines=[];
  if(reason==='weather')lines.push(weather);
  if(!f?.me||f.ok===false) {
    if(reason==='unknown'&&!known)lines.push(why);
    if(known)lines.push(recommendation({},{},reason,myState));
    else if(reason!=='weather')lines.push('꼭 쉬어야 한다면 경기과에 휴무 신청 가능 여부를 먼저 확인해 보세요.',swap);
    lines.push('지금은 내 근무 정보를 확인할 수 없어요.');
    return {answer:lines.join('\n'),lead:known?lines.find(line=>/승인|반려|처리 대기/.test(line)):lines.at(-1),uncertain:true};
  }
  const day=list(f.days).find(d=>d?.iso===iso);
  const row=list(day?.line?.rows).find(r=>r?.name===f.me);
  const job=roster(f,day,card,iso,row);
  const posts=applications(day,f.me);
  const demand=demandFor(f.days,iso,time,posts.count);
  const wx=f.wx?.[iso]||day?.wxAdj?.w;
  if(reason==='unknown'&&!known&&!posts.pending)lines.push(why);
  const lead=recommendation(job,posts,reason,myState,demand.high);
  if(lead)lines.push(lead);
  if(job.note)lines.push(job.note);
  if(job.prob!=null&&(myState!=='ok'||detail)) {
    lines.push((job.position?job.position+' ':'')+'순번 계산기에서 출근을 가정한 근무 가능성은 '+job.prob+'%예요.');
    if(myState==='ok')lines.push('계산기에 승인 결과가 아직 반영되지 않았을 수 있어요.');
    else lines.push('실제 배치는 본배치에서 확인해 주세요.');
    if(reason==='weather'&&!wx)lines.push('그날 골프장 예보는 아직 확인할 수 없어요.');
  }
  if(posts.withdrawn)lines.push('카페에는 내 휴무 신청을 취소한 기록이 있어요.');
  if(posts.pending&&myState==='none')lines.push('앱의 신청 내역에는 보이지 않으니 카페 글과 함께 확인해 주세요.');
  if(posts.pending&&!known&&!lead.includes('신청 글')&&myState!=='none')
    lines.push('내 휴무 신청 글은 보이지만 글만으로는 승인 여부를 알 수 없어요.');
  if(detail||posts.count!=null) {
    lines.push(posts.count==null?'그날 휴무 신청 인원은 확인할 수 없어요.':
      posts.count?'카페에서 취소를 빼고 확인한 휴무 신청자는 '+posts.count+'명이에요.':'카페에서 취소되지 않은 휴무 신청 글은 아직 보이지 않아요.');
  }
  if(demand.basis&&(detail||demand.high))lines.push(demand.basis);
  if(reason!=='weather'&&!known&&!posts.pending&&!lead.includes('대바')&&job.state!=='check')lines.push(swap);
  if(validTime(time)) {
    const times=[];
    if(job.prob!=null&&validTime(day.seenAt)&&day.seenAt<=time)times.push('예약 자료 기준 '+stamp(day.seenAt));
    if((detail||!times.length)&&validTime(f.at)&&f.at<=time)times.push('계산기 조회 시각 '+stamp(f.at));
    if(times.length)lines.push(times.join(' · ')+' (한국 시간)');
  }
  // Only scalar, member-safe facts are offered for the short chat reply.
  const observed=validTime(day?.seenAt)&&day.seenAt<=time?day.seenAt:validTime(f.at)&&f.at<=time?f.at:null;
  return {answer:lines.join('\n'),lead,note:job.note,prob:job.prob,pending:posts.pending,
    asOf:observed?stamp(observed):'',high:demand.high,count:posts.count,
    uncertain:!['work','spare'].includes(job.state)||myState==='ok'||myState==='wait'};
}
