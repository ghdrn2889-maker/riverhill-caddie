// Personal work likelihood and historical changes to the day's team count
// answer different questions. Neither one is an adjustment to the other.
import {kst} from './didi-ai.mjs';
import {resolveRange,rangeSignal} from './didi-range.mjs';
import {roster} from './didi-off.mjs';
import {dayNetHistory} from './teamhist.mjs';

const num=x=>Number.isSafeInteger(x)&&x>=0;
const pct=x=>num(x)&&x<=100;
const list=x=>Array.isArray(x)?x:[];
const dayName=iso=>+iso.slice(5,7)+'월 '+(+iso.slice(8))+'일('+'일월화수목금토'[new Date(iso).getUTCDay()]+')';
const sign=n=>(n>0?'+':'')+n+'팀';
const local=(answer,extra={})=>({source:'local',answer,context:{intent:'help'},...extra});
const read=async fn=>{try{return await fn();}catch{return null;}};
const netWords=/당추|당일(?:에)?(?:팀)?추가|추가(?:될|되는|예약|팀)|본배치(?:후|뒤)|순증|팀(?:이|수가)?(?:더)?(?:늘|붙)/;
const workWords=/근무|출근|일(?:이|을)?(?:나갈|잡히|잡힐|될|되는|잘(?:되|돼|될|잡)|될까|많|받|할|하는|걸릴|걸리)|일이?안(?:될|되는|잡힐)|내순번/;
const high=/높|많|잘되|유력|가망|유리|좋|쎈|센날|큰날|제일|가장/;
const low=/낮|최저|적[을은게어]|작[을은아]|드문|드물|덜|희박|안될|안되는|안잡|힘든|없을|어려운/;
const ordinal=/(?:첫|두|세|[123])번째|첫째|둘째|셋째|첫날|[123]순위|마지막(?:날)?/;
const hardDate=/오늘|내일|모레|글피|[0-9]일|[0-9]월|[월화수목금토일]요일|크리스마스|신정|성탄절/;
const limited=/주말|공휴일|평일|주중|이번주|다음주|이번달|다음달|앞으로|일주일|제외|빼고|날짜별|며칠|연말|요일만/;

// Keep only the ordered ISO dates and filters between turns. In particular,
// never retain yesterday's percentages, another member's row or a roster.
function intent(s,previous){
  if(/근무목표|목표치|팀당|만원|얼마벌|소득|월별|매달|달마다|매월|시즌|성수기|비수기/.test(s))return;
  if(/공지사항|당번|근무했|근무한날|출근한날|일했던|일한날|내역|일기|근무기록|주간결산/.test(s))return;
  if(/대바|휴무|쉬고|쉬는|쉬기|쉴|쉬어|휴가|신청|연차|오프날|일지|지난|저번|작년|어제|퇴근|출발|티오프|몇시|연락|사진|근무일수|근무시간|기록해|하지마|지말아|우산|옷차림/.test(s))return;
  const net=netWords.test(s),work=workWords.test(s);
  if(!previous&&!net&&/그날|그때|이날|해당일/.test(s)&&!rangeSignal(s))return;
  if(!net&&/날씨|강수|비가?오|비가?올|눈이?오|눈이?올|기온|풍속|미세먼지/.test(s)&&
    !/(?:근무|일할|일이?될)(?:가?될|할)?(?:확률|가능성)/.test(s))return;
  const rank=high.test(s)||low.test(s)||/확률|가능성|순위|추천|비교|언제쯤|날짜별|될만|잘될|잘돼|나갈수있|할수있|가능한날|잡힐|일할날|근무가?될날/.test(s);
  const search=rangeSignal(s)||limited.test(s)||/언제|날(?!씨)|어느쪽|비교|순위|중에|여러날/.test(s);
  const follow=previous&&(/^(?:그럼|그러면|그중|이중|그날|거기|두번째|첫번째|아까|다시|왜|이유|반대로|근거|다른날)/.test(s)||
    hardDate.test(s)&&/왜|근거|이유|확률|가능성/.test(s)||
    ordinal.test(s)||limited.test(s)||/낮은|높은|적은|많은|확률|가능성|표로|그래프|마인드맵|예약만|예상(?:팀수)?기준/.test(s));
  if(!net&&!work&&/날씨|비가|비올|기온|바람|눈이|강수|점검|도움말|기능|누구|안녕|좋아$|공지|기분|메모|규칙|수칙|출석|시간|신고|일정/.test(s))return;
  if(!net&&!(work&&search&&rank)&&!(follow&&(rank||ordinal.test(s)||limited.test(s)||
    /그날|왜|이유|근거|반대로|다시|표로|그래프|마인드맵|예약만|예상(?:팀수)?기준|다른날/.test(s))))return;
  if(!net&&!follow&&hardDate.test(s)&&!rangeSignal(s)&&!/(?:[0-9]일|내일|모레).*(?:[0-9]일|내일|모레)/.test(s))return;
  const mode=net&&!(work&&/근무|일할|일이?될/.test(s)&&/확률|가능성/.test(s))?'net':
    work?'work':previous?.mode||'work';
  const both=/(?:많|높).*(?:적|낮)|(?:적|낮).*(?:많|높)/.test(s);
  const ascending=/반대로/.test(s)?!previous?.ascending:low.test(s)&&!both?true:
    high.test(s)||both?false:previous?.mode===mode&&!!previous.ascending;
  return {mode,both,ascending,need:net&&/필요|몇팀(?:이|을)?(?:더|추가|늘|붙|있|오|와|들어)|얼마나.*(?:있어야|들어|필요|붙어야|늘어야)|내차례|내순번까지/.test(s),booked:/지금예약만|현재예약만|예약기준|예약만으로|잡힌예약만/.test(s)||
    !!(follow&&previous.booked&&!/예상|다시원래/.test(s))};
}

function rangeFor(question,s,previous,now){
  const pick=s.match(ordinal)?.[0], prior=previous?.plan;
  const index=pick?/마지막/.test(pick)?(previous?.dates?.length||0)-1:/두|둘|2/.test(pick)?1:/세|셋|3/.test(pick)?2:0:-1;
  if(pick&&previous&&!previous.dates[index])return {error:'앞서 보여드린 날짜 중에서 골라 주세요.'};
  const pinned=previous&&!hardDate.test(s)&&!limited.test(s)&&
    (pick||/그날|그때|그이유|이유가|왜|근거|좀더자세히/.test(s));
  const focus=pinned?(previous.dates[index]||previous.focus):undefined;
  if(focus&&!/빼고|제외|말고/.test(s))return {focus,plan:prior};
  const reset=/처음부터|전체기간|앞으로|이번주|다음주|이번달|다음달/.test(s)||hardDate.test(s)&&!/제외|빼고/.test(s);
  const q=/이번주(?:랑|하고|와|부터|에서)다음주/.test(s)?question.replace(/이번\s*주.*?다음\s*주/,'앞으로 2주'):question;
  const plan=resolveRange({question:q,now,prior:reset?undefined:prior,hints:{count:3}});
  if(plan.error)return {error:plan.error.replace('휴무','근무')};
  if(previous&&/다른날|빼고|제외|말고/.test(s)&&!hardDate.test(s)&&!limited.test(s.replace(/빼고|제외/g,''))){
    if(pick)plan.excluded.push(previous.dates[index]);
    else if(/다른날/.test(s))plan.excluded.push(...previous.dates);
  }
  return {plan};
}

function dataFor(f,d,card,name,today,now){
  const iso=d.iso,line=d.line,final=d.isBoard||f.boardISO===iso;
  const rows=list(line?.rows).filter(x=>x?.name===name);
  const row=rows[0];
  if(!final&&(d.stop||rows.length!==1||row.unsure||row.gaOff||row.tag||
     (line.gaOrder?!(num(row.gaPos)&&row.gaPos>0):row.gaTag)||
     d.teams?.['3']||f.boardISO&&iso<=f.boardISO||d.seenAt&&(!num(d.seenAt)||d.seenAt>now||now-d.seenAt>6*3600000)))return;
  const job=roster(f,d,card,iso,row);
  if(final){
    if(!['work','spare'].includes(job.state)||!['1','2'].includes(String(f.mine?.part)))return;
    const m=f.mine,b=f.board?.[m.part],gap=job.spare;
    // roster checks the member and cell when rows exist. A missing or
    // ambiguous row must not become evidence of a call from standby.
    const seats=list(b?.rows).filter(r=>r?.no===m.no);
    if(seats.length!==1||seats[0].work!==m.work||b.cut!==m.cut)return;
    const added=num(b?.added?.n)&&(!b.added.at||b.added.at<=now)?b.added.n:0;
    // The only board where a day's aggregate can be compared with one
    // spare line is a single shift. A new booking isn't an official call.
    const net=d.danbu?dayNetHistory(iso,m.cut,today,gap||null):null;
    let note=dayName(iso)+' '+job.note,brief=note;
    if(gap){
      const seat=dayName(iso)+' 본배치 기준 '+job.seat[1]+', 스페어 '+gap+'번이에요.';
      note=seat+'\n'+m.cut+'번까지 배정돼 순번이 그대로라면 '+gap+'팀이 더 필요해요.';
      if(added)note+=' 예약은 '+added+'팀 늘어 '+(gap>added?'그대로 반영되면 '+(gap-added)+'팀이 더 필요해요.':'반영되면 내 차례까지 닿아요.')+' 경기과 공지를 확인해 주세요.';
      if(net?.median!=null)note+=' 비슷한 날의 변동 공지 '+net.n+'건 중 '+gap+'팀 이상 늘어난 경우는 '+(net.atLeast?net.atLeast+'건이었어요.':'없었어요.');
      brief=seat+' '+(added?
        '예약 순증 '+added+'팀이 반영되면 '+(gap>added?(gap-added)+'팀 더 필요해요.':'내 차례에 닿아요.'):
        '현재 순번대로라면 '+gap+'팀이 더 필요해요.');
    }
    return {iso,final,note,brief,gap,added,net,base:m.cut};
  }
  if(!pct(job.prob))return;
  const a=line.all||{},pos=job.seat?.[1]||'순서 미확인';
  const pred=num(a.pred)?a.pred:null, booked=num(a.booked)?a.booked:null;
  // Historic notices are whole-day totals. Never apply them to part 1
  // or part 2 alone or infer the volume of individual tee insertions.
  const whole=d.danbu||(/겨울|두부|2부제/.test(d.frame||'')&&list(line.parts).length===2);
  const net=whole&&pred>0?dayNetHistory(iso,pred,today):null;
  return {iso,prob:job.prob,probB:pct(row.probB)?row.probB:null,net,base:pred,pred,booked,
    pos,ga:!!line.gaOrder,wx:!!d.wxAdj,asOf:d.seenAt,off:!d.ga&&num(line.offPct)?line.offPct:null,
    cut:num(line.cut)&&line.cut>0&&!line.gaOrder&&!list(line.rows).some(x=>x?.gaOff)?line.cut:null,
    spread:num(a.lo)&&num(a.hi)&&a.lo<=pred&&pred<=a.hi&&a.lo!==a.hi?a.lo+'~'+a.hi+'팀':''};
}

const hasNet=d=>d.net?.median!=null;
const chance=(d,plan)=>plan.booked?d.probB:d.prob;
const counts=d=>d.booked==null?d.pred==null?'미확인':'예상 '+d.pred+'팀':
  d.pred==null?'예약 '+d.booked+'팀':d.booked+'→'+d.pred+'팀';
function historyFor(d){
  const h=d.net;
  if(!h)return '하루 전체 팀 수를 맞춰 볼 자료가 부족해요.';
  if(!hasNet(d))return '비슷한 날 중 변동 공지를 확인한 날이 '+h.n+'일이라 당추 경향을 판단하기 어려워요.';
  return '비슷한 '+h.total+'일 중 변동 공지를 확인한 '+h.n+'일의 순변동 중앙값은 '+sign(h.median)+'이에요. '+
    '2팀 이상 늘어난 날은 '+h.more+'일, 줄어든 날은 '+h.down+'일이에요.';
}
function reasoning(d){
  const lines=[];
  if(d.booked!=null&&d.pred!=null)lines.push('지금 예약은 '+d.booked+'팀, 본배치 예상은 '+d.pred+'팀'+(d.spread?'('+d.spread+')':'')+'이에요.');
  if(d.probB!=null&&d.probB!==d.prob)lines.push('지금 예약만 보면 '+d.probB+'%, 예상 팀 수로 보면 '+d.prob+'%예요.');
  else if(d.cut!=null&&!d.ga&&d.pos!=='순서 미확인')lines.push('내 조 순서는 '+d.pos+', 예상 근무선은 '+d.cut+'번째까지예요.');
  else if(d.ga)lines.push('가배치 순번을 반영했어요.');
  return lines.join(' ');
}
const notice='당추와 취소가 함께 반영된 하루 전체 순변동이에요. 공지가 확인된 날만 비교했어요.';
function historyDetail(d){
  const h=d.net,extra=hasNet(d)?' (배치 '+d.base+'팀 ±'+h.band+'팀, 최소 '+sign(h.min)+' ~ 최대 '+sign(h.max)+')':'';
  return historyFor(d)+extra;
}
function detail(d){
  const facts=d.final?d.note:dayName(d.iso)+' · '+(d.ga?'가배치 ':'')+d.pos+' · 근무 예상 '+d.prob+'%\n'+reasoning(d)+
    (d.wx?' 날씨가 이미 반영됐어요.':'')+(d.off?' 계산기에서 휴무 비율은 약 '+d.off+'%로 봤어요.':'');
  const stamp=d.asOf?new Date(d.asOf+32400000).toISOString():'';
  return facts+'\n'+historyDetail(d)+(stamp?'\n예약 기준 '+stamp.slice(5,10).replace('-','/')+' '+stamp.slice(11,16)+' (한국 시간)':'');
}

function display(ranked,plan){
  const net=plan.mode==='net',first=ranked[0],last=ranked.at(-1);
  const all=plan.all||net&&plan.both;
  let shown=ranked.slice(0,all?10:plan.limit);
  if(!net&&plan.both&&ranked.length>plan.limit&&plan.limit>1)
    shown=[...ranked.slice(0,plan.limit-1),last];
  const title=net?'당추 참고 · 비슷한 날의 순변동':(plan.booked?'현재 예약만 본 ':'내 ')+'근무 가능성';
  const columns=net?['날짜','과거 중앙값','2팀 이상 증가','감소']:['날짜','내 순서','예약→예상','근무 가능성'];
  const rows=shown.map(d=>net?[dayName(d.iso),sign(d.net.median),d.net.n+'일 중 '+d.net.more+'일',d.net.down+'일']:
    [dayName(d.iso),(d.ga?'가배치 ':'')+d.pos,counts(d),chance(d,plan)+'%']);
  const branches=shown.slice(0,4).map(d=>({label:dayName(d.iso),items:net?
    [historyFor(d),'내 근무 예상 '+d.prob+'%']:[d.pos,'근무 가능성 '+chance(d,plan)+'%',reasoning(d)].filter(Boolean)}));
  branches.push({label:'어떻게 봤나요?',items:net?[notice]:['출근을 가정한 순번 계산기 예상','실제 근무는 본배치에서 확인']});
  const presentation={title,columns,rows,subtitle:net?'과거 공지가 확인된 날 기준 · 하루 합계':
    '출근을 가정한 예상이에요. 실제 근무는 본배치에서 확인해 주세요.',
    map:{root:title,branches},defaultView:net?'table':'bars',
    ...(!net?{unit:'%',bars:shown.map(d=>chance(d,plan))}:{})};
  return {shown,presentation};
}
function summary(ranked,plan){
  const a=ranked[0],b=ranked.at(-1),date=dayName(a.iso),several=ranked.length>1;
  if(plan.mode==='net'){
    if(!several)return date+' 기준으로 볼게요. '+historyFor(a)+'\n'+notice;
    const m=a.net.median,k=b.net.median;
    if(m===k)return '비슷한 날의 순변동 중앙값이 모두 '+sign(m)+'으로 같아요. 당추가 많고 적을 날을 가르기 어려워요.\n'+notice;
    const lead=plan.ascending?'작은':'큰';
    const ties=ranked.filter(d=>d.net.median===m).length;
    return '비슷한 날의 순증이 '+lead+' 쪽은 '+date+(ties>1?' 등 '+ties+'일':'')+'이에요. 과거 중앙값은 '+sign(m)+', '+dayName(b.iso)+' 쪽은 '+sign(k)+'이었어요.\n'+notice;
  }
  const score=chance(a,plan),equal=ranked.filter(d=>chance(d,plan)===score).length;
  const head=!several?date+' 근무 예상은 '+score+'%예요.':equal===ranked.length?'비교한 날이 모두 '+score+'%로 같아요.':
    date+(equal>1?' 등 '+equal+'일이':'이')+' '+score+'%로 가장 '+(plan.ascending?'낮아요.':'높아요.');
  const warning=!plan.ascending&&score<30?' 그래도 근무보다는 대기할 가능성이 커요.':'';
  const why=plan.booked||!several||a.ga||a.cut==null||a.pos==='순서 미확인'?reasoning(a):
    '내 조 순서는 '+a.pos+', 예상 근무선은 '+a.cut+'번째까지예요.';
  return head+warning+'\n'+why;
}

export async function workDaysTurn({question,s,previous,state,deps,uid,now,remember}){
  if(netWords.test(s)&&/뜻|의미|뭐야|뭐예|뭔지|어디서|어디에서|설명해|무슨말/.test(s))
    return local('당추는 본배치 뒤에 추가로 잡힌 팀을 뜻해요. 순번 계산기에서는 예약 변화를 볼 수 있어요. 내 차례가 됐는지는 배치표와 경기과 공지에서 확인해 주세요.');
  const request=intent(s,previous);
  if(!request)return;
  if(request.mode==='net'&&/[123]부(?!제|터)/.test(s)&&!request.need)
    return local('지난 변동 공지는 하루 전체 팀 수로 남아 있어 부별 당추를 비교하기 어려워요.',{
      followups:[{label:'하루 전체 비교',question:'당추 많은 날과 적은 날을 하루 전체 기준으로 비교해 줘'}]});
  if(!previous&&request.mode==='net'&&!hardDate.test(s)&&!limited.test(s)&&
     /그날|그때/.test(s)&&state.active?.intent==='work'&&state.active.iso)
    question=state.active.iso+' '+question;
  const {plan:range,focus,error}=rangeFor(question,s,previous,now);
  if(error)return local(error);
  const plan={...range,...request,all:/전부|모든날|전체|날짜별/.test(s)};
  const today=kst(now);
  if(previous&&/그중|이중|그날들|위에서|이중에서|보여준날/.test(s)){
    plan.excluded=[...new Set([...plan.excluded,...Array.from({length:11},(_,i)=>kst(now,i+1)).filter(iso=>!previous.dates.includes(iso))])];
  }
  const targets=[];
  for(let i=1;i<=11;i++){
    const iso=kst(now,i);
    if(focus?iso===focus:iso>=plan.start&&iso<=plan.end&&plan.weekdays.includes(new Date(iso).getUTCDay())&&!plan.excluded.includes(iso))targets.push(iso);
  }
  if(!targets.length)return local('그 조건으로 비교할 날짜가 없어요. 내일부터 11일 앞까지 살펴볼 수 있어요.');
  const profile=await read(()=>deps.getProfile(uid)),name=String(profile?.board_name||'').trim();
  if(!name)return local('프로필의 배치표 이름을 확인해 주세요. 그래야 내 순번으로 비교할 수 있어요.');
  const wx=await read(()=>deps.weather?.getDaily?.());
  const [f,card]=await Promise.all([read(()=>deps.forecastFor(name,{labelToISO:deps.labelToISO,now,wx})),
    read(()=>deps.provisionalCardFor?.(name,now))]);
  if(!f||f.ok===false||f.me!==name||!Array.isArray(f.days))return local('지금은 캐디님의 순번 계산기 자료를 확인하기 어려워요.');
  const third=profile.caddie_type==='part3'||!profile.caddie_type&&/^3(?:부)?$/.test(profile.part);
  // The rotation starts *after* the posted board. Neither membership nor
  // winter operations tell us how a given day's roster was organized.
  const canPredict=!/^3(?:부)?$/.test(f.part)&&(!third||list(f.ring?.names).includes(name)&&
    ['1','2'].some(p=>list(f.board?.[p]?.rows).some(r=>r.name===name&&!r.unsure&&r.no>0)));
  const data=[];
  for(const iso of targets){
    const matches=f.days.filter(d=>d?.iso===iso);
    if(matches.length!==1)continue;
    if(iso!==f.boardISO&&(!canPredict||third&&!/^(12|01|02)$/.test(iso.slice(5,7))))continue;
    const row=dataFor(f,matches[0],card,name,today,now);
    if(row)data.push(row);
  }
  const board=data.find(d=>d.final),net=plan.mode==='net';
  const future=data.filter(d=>!d.final);
  const metric=d=>net?d.net.median:chance(d,plan);
  const ranked=future.filter(d=>net?hasNet(d):pct(metric(d))).sort((a,b)=>
    (plan.ascending?1:-1)*(metric(a)-metric(b))||a.iso.localeCompare(b.iso));
  const notes=[];
  if(!board&&targets.length===1&&targets[0]===f.boardISO)
    return local('그날 본배치에서 캐디님 순번을 정확히 확인하기 어려워요. 배치표를 한 번 확인해 주세요.');
  if(!board&&!canPredict)
    return local('3부 근무 가능성은 계산하지 않아요. 그날 배치표에서 순번을 확인해 주세요.');
  if(board&&plan.need){
    remember({plan,dates:[board.iso],focus:board.iso,...request});
    return local(board.note,{details:board.net?historyDetail(board)+' '+notice:undefined,detailsLabel:'판단 근거 보기',
      context:{intent:'work',iso:board.iso,period:board.iso}});
  }
  if(plan.need&&targets.length===1&&!board&&future.length){
    const d=future[0];
    return local(dayName(d.iso)+'은 아직 본배치가 없어 몇 팀이 더 필요한지는 정해지지 않았어요. '+reasoning(d),
      {details:detail(d),detailsLabel:'판단 근거 보기',context:{intent:'work',iso:d.iso,period:d.iso}});
  }
  if(!ranked.length){
    if(board)notes.push(board.note);
    if(net&&board&&!plan.need&&targets.length===1)notes.push(historyFor(board)+' '+notice);
    if(net&&future.length)notes.push('비슷한 날의 변동 공지가 5일 미만이거나 하루 전체를 비교할 수 없어 당추 경향을 판단하기 어려워요.');
    else if(!board||targets.length>1)notes.push('요청하신 범위에 비교할 수 있는 '+(plan.booked?'현재 예약 기준 ':'')+'근무 예상이 없어요.');
    if(board||future.length)remember({plan,dates:previous?.dates||[],focus:board?.iso||future[0].iso, ...request});
    const details=board&&!future.length?(!net&&board.net?historyDetail(board)+' '+notice:undefined):data.map(detail).join('\n\n');
    return local(notes.join('\n'),{details,detailsLabel:'판단 근거 보기',
      ...(board?{context:{intent:'work',iso:board.iso,period:board.iso}}:{})});
  }
  const {shown,presentation}=display(ranked,plan),first=shown[0];
  notes.unshift(summary(ranked,plan));
  if(third&&!net)notes.push('본배치 전 근무 가능성은 그날 3부반이 하우스와 함께 순번에 설 때의 예상이에요.');
  if(!net&&hasNet(first)){
    const h=first.net,other=shown.find(d=>hasNet(d)&&d.net.median!==h.median);
    if(other&&!focus)notes.push('비슷한 날의 당추와 취소를 합친 중앙값은 '+dayName(first.iso)+' 쪽이 '+sign(h.median)+', '+dayName(other.iso)+' 쪽이 '+sign(other.net.median)+'이었어요.');
    else notes.push('비슷한 날의 변동 공지 '+h.n+'건 중 당추와 취소를 합쳐 2팀 이상 늘어난 건 '+h.more+'건이에요.');
  }
  if(board)notes.push(board.brief);
  const missing=targets.length-ranked.length-Number(!!board);
  const details=['선택한 기간 '+dayName(targets[0])+' ~ '+dayName(targets.at(-1))+' 중 '+ranked.length+'일을 비교했어요.'+
      (missing?' 자료가 부족한 '+missing+'일은 뺐어요.':''),
    '순번 계산기의 근무 가능성은 출근을 가정한 예상이에요. 예약에서 본배치까지의 변화와 본배치 뒤 당추는 따로 봐요.',
    '같은 계절, 평일 또는 주말·공휴일 중 배치 팀 수가 비슷한 날을 골랐어요. '+notice+' 이 기록을 근무 확률에 더하지 않아요.',
    ...(board?[detail(board)]:[]),...ranked.map(detail)];
  const dates=focus?previous.dates:shown.map(d=>d.iso);
  remember({plan,dates,focus:first.iso,...request});
  return local(notes.join('\n'),{presentation,details:details.join('\n\n'),detailsLabel:'판단 근거 보기',
    context:{intent:'work',iso:first.iso,period:first.iso},
    followups:net?[{label:'내 근무 가능성',question:'그럼 근무 확률이 높은 날은 언제야?'}]:
      [{label:'당추 비교',question:'당추 많은 날과 적은 날 비교해 줘'},
       {label:plan.ascending?'높은 날':'낮은 날',question:plan.ascending?'그럼 높은 날은?':'그럼 낮은 날은?'}]});
}
