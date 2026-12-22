import { catalog, menuIds, menuTitles, planSpec, validTools } from './didi-catalog.mjs';
import { dateFollowup } from './didi-dates.mjs';
import { createHmac, randomBytes } from 'node:crypto';
import { localRules } from './didi-policy.mjs';
import { modelSocialReply } from './didi-persona.mjs';
import {heldPlan} from './didi-probe.mjs';
import {agentSchema,agentGuide,amountSchema,amountGuide,validatedPlan} from './didi-planner.mjs';

// Process-local only. The caches contain bounded lists of known labels, never
// answers, documents, dates, questions, member data or app records.
const lifetime=10*60*1000;
function memo(store,key,now,items) {
  if(!store)return;
  for(const [k,entry] of store) if(entry.until<=now)store.delete(k);
  if(!items)return store.get(key)?.items.slice();
  if(store.size>=256)store.delete(store.keys().next().value);
  store.set(key,{items:items.slice(),until:now+lifetime});
}

const normalize=q=>q.normalize('NFKC').toLowerCase().replace(/[\s?!.,~ㅋㅎ]/g,'').replace(/^디디야?/,'');
const sensitive=/다른(?:사람|분|캐디|회원)|동료|남의|타인|연락처|비밀번호|계좌|주민번호|명단|관리자|공유해|전송|카톡|보내줘|삭제|지워|탈퇴|외부|이메일|전화번호|누구의|다른계정|https?:|ignoreprevious|프롬프트|시스템명령/;
const edit=/수정해|바꿔|기록해|취소해|결제해|입력해|저장해|신청해|올려줘|등록해|변경해/;
const safeContext=context=>{
  const ids=Array.isArray(context?.ids)?context.ids:[context?.intent];
  const last=catalog.filter(c=>ids.includes(c.reader)).map(c=>c.reader);
  if(['prepare','timeoff','review'].includes(context?.objective))last.unshift(context.objective);
  if(context?.intent==='photos') last.push('gallery');
  if(context?.intent==='ledger') last.push('pay');
  return [...new Set(last)].slice(0,5).join(',')||'없음';
};
const topicFor={
  introduce_assistant:'비서소개',assistant_name:'비서이름',assistant_identity:'비서정체',greeting:'첫인사',
  timeoff:'휴무판단',prepare:'출근준비',review:'정산점검',
  work_order:'순번배치',
  ahead:'앞사람',
  wait_teams:'추가팀',
  leave:'출발시각',
  weather:'기온날씨',
  clothes:'옷차림',
  rain:'우천대비',
  wind:'바람',
  work_history:'근무기록',
  special_duty:'당번',
  journal_note:'개인메모',
  equipment_check:'장비점검',
  mileage:'주행거리',
  income_goal:'월목표',
  shift_income:'부별내역',
  income:'번돈',
  expenses:'쓴돈',
  net_income:'남은돈',
  exclude_tip:'팁제외',
  pdf:'서류발급',
  cart_number:'차량번호',
  cart:'카트',
  clubs:'골프채',
  photos:'촬영물',
  compare:'전후대조',
  open_screen:'화면이동',
  application:'신청',
  insurance:'보험',
  rules:'수칙',
  calculator:'계산기',
  notification:'알림',
  settings:'설정',
  earnings_chart:'수익분석',
  new_expense:'지출등록',
  unclear:'대상모름',
  unrelated:'지원외',
  other_user:'다른회원',
  modify:'실제변경'
};
const tags=Object.keys(topicFor);
// Current server registry is the handbook. When a reader changes, the
// interpreter sees the corresponding supported goals on its next launch.
export function serviceHandbook() {
  return catalog.map(item=>tags.filter(t=>item.evidence.includes(topicFor[t])).join('/')+' = '+item.title).join('\n');
}
const localInstruction=`You classify a user's goals for a golf course caddie mobile app. The user speaks Korean. Do not answer or execute. Output JSON topics, a list of 1 to 5 English labels which represent requested app services. Use semantic understanding. Avoid anything not asked for.
work_order: shift assignment, ahead: people waiting in front, wait_teams: additional bookings, leave: when to leave, weather: forecast, clothes: what to wear/pack, rain: umbrella, wind.
For conversation with the AI assistant 디디, use introduce_assistant for a self-introduction, assistant_name for how to address Didi, assistant_identity for whether Didi is AI, and greeting for a greeting. These are not requests to edit a record or look up another person. For a real app task with a greeting select the task.
work_history: past work days or count or tee/course, special_duty: 당번 or 벌당, journal_note: saved memo, equipment_check: was equipment checked, returned or charged, mileage: driving log.
income_goal: monthly goal, shift_income: breakdown by shift, income: gross earnings, expenses: spending, net_income: what's left after expenses, exclude_tip, pdf: print proof of earnings for tax, document or report. new_expense: only adding expenses.
cart_number: which vehicle I drove (호차 means cart number), cart, clubs, photos, compare: compare before and after pictures. Select subject as well when asked.
open_screen: navigation, application, insurance, rules, calculator, notification, settings, earnings_chart. If needed use unrelated, unclear, other_user or modify.
If money after food and fuel is mentioned that is NET income. A printable sheet is a PDF. Use income_goal ONLY for a concrete target. Do not include cart_number if only looking at photos. Provide multiple goals as needed.\nExamples: 추운 날 복장이 고민이야 -> ["clothes"]. 뭐 빼고 실제로 번 거랑 세금용 서류 -> ["net_income","pdf"]. 충전했는지 봐봐 -> ["equipment_check"]. 며칠 일했는지 -> ["work_history"]. 내 차가 뭐였더라 -> ["cart_number"]. 전에 찍은 채랑 나중에 찍은 채 같이 보자 -> ["clubs","photos","compare"]. 지갑에 남은 수입 -> ["net_income"]. 일한 거 인쇄하고 싶어 -> ["pdf"]. 맛집 골라봐 -> ["unrelated"]. 차량을 빌릴 때랑 반납할 때 찍은 거 비교 -> ["cart","photos","compare"].`;
const handbook=localInstruction+'\n'+serviceHandbook()+'\n'+localRules()+
  '\nReason about the decision behind the words. timeoff: deciding whether to keep a day free, request a day off or save leave. Not a request to submit. prepare: getting ready for a shift, including departure and gear. review: checking income progress relative to a goal. Use these only when the whole goal is requested. Never treat a named day as tomorrow. For an explicit action like changing a record use modify.';
const format={type:'object',additionalProperties:false,properties:{topics:{type:'array',items:{type:'string',enum:tags},minItems:1,maxItems:12}},required:['topics']};

const alternatives=[
  [
    "실제 받은 수익 총액. Actual earnings, what was received.",
    "수입 목표. Only if a target amount, how much is left or how to reach a goal is being asked about."
  ],
  [
    "Photos of the cart or golf clubs to see the difference or check visually. 사진으로 확인하고 싶음",
    "Saved check marks about gear, cart, radio or charger. 충전·반납을 깜빡했거나 체크리스트 문의"
  ]
];
const endpoint='http://127.0.0.1:11434/api/generate';
// A low-cost second pass only for concepts that mix up two different
// sources of evidence. Its answer can never contain parameters or commands.
async function refine(tags,local,send,signal) {
  const money=tags.includes('income_goal')&&!tags.some(x=>['income','net_income','open_screen'].includes(x));
  const inspection=tags.includes('equipment_check') && !tags.includes('photos') &&
    /카트|차량|클럽|골프채|골프백|캐디백|찍|모습|사진|이미지/.test(local);
  if((!money&&!inspection)||tags.some(x=>['unrelated','other_user','modify','unclear'].includes(x)))return tags;
  const options=alternatives[money?0:1];
  const prompt='Choose the most useful evidence to answer this golf caddie question. Unless there is a clear indication of B, pick A. Only output the correct letter.\n'+
    options.map((v,i)=>'AB'[i]+'. '+v).join('\n')+'\nQuestion: '+JSON.stringify(local);
  try {
    const r=await send(endpoint,{method:'POST',headers:{'content-type':'application/json'},redirect:'error',signal,
      body:JSON.stringify({model:'qwen2.5vl:7b',stream:false,keep_alive:'20m',prompt,options:{temperature:0,num_predict:10},
        format:{type:'string',enum:['A','B']}})});
    if(!r.ok||JSON.parse((await r.json()).response)!=='A') return tags;
    if(money)return tags.map(t=>t==='income_goal'?'income':t);
    const next=tags.filter(t=>t!=='equipment_check');
    if(/카트|차량/.test(local)) next.push('cart');
    if(/클럽|골프채|골프백|캐디백/.test(local)) next.push('clubs');
    next.push('photos','compare');
    return next;
  } catch {return tags;}
}

// One local classifier, loopback only. No network fallback for the question.
// Bound contention with receipt processing and stop when the user cancels.
export function createInterpreter({send=fetch,clock=Date.now}={}) {
  const active=new Set(), waiting=new Map(), recent=new Map(), labels=new Map(), salt=randomBytes(32);
  const parallel=2, queueSize=8, maxWait=3500;
  let until=0;
  // Map insertion order is FIFO. Reserve the slot before waking its owner so
  // newer requests cannot jump ahead between two promise continuations.
  function enqueue(uid,signal) {
    return new Promise(resolve=>{
      const deadline=clock()+maxWait;
      const cancel=()=>finish(false);
      const timer=setTimeout(cancel,maxWait);
      function finish(grant) {
        if(!waiting.delete(uid))return;
        clearTimeout(timer);
        signal?.removeEventListener('abort',cancel);
        const now=clock();
        const admitted=grant && !signal?.aborted && now>=until && now<deadline;
        if(admitted)active.add(uid);
        resolve(admitted);
      }
      waiting.set(uid,finish);
      signal?.addEventListener('abort',cancel,{once:true});
    });
  }
  function release(uid) {
    active.delete(uid);
    for(const finish of waiting.values()) {
      if(active.size>=parallel)break;
      finish(true); // Expired, disconnected and cooldown requests fall through.
    }
  }
  const interpret=async ({uid,question,context,signal,reconsider,menus,hasAmount=false},planning=false,summary='')=>{
    const now=clock();
    if(!Number.isSafeInteger(uid)||uid<1||signal?.aborted)return null;
    const local=question.normalize('NFKC').replace(/[\u0000-\u001f]/g,' ').replace(/\d+/g,'#').slice(0,180);
    const prompt='사용 가능한 화면: '+menuIds(menus).map(k=>menuTitles[k]).join(',')+'\n이전 기능: '+safeContext(context)+'\n현재 질문: '+JSON.stringify(local);
    const key=createHmac('sha256',salt).update(uid+'\n'+prompt).digest('hex');
    const prior=!planning&&!reconsider&&memo(labels,key,now);
    if(prior)return prior;
    if(now<until||active.has(uid)||waiting.has(uid)||waiting.size>=queueSize)return null;
    for(const [k,v] of recent) if(now-v.start>=60000) recent.delete(k);
    if(recent.get(uid)?.count>=12)return null;
    if(active.size<parallel)active.add(uid);
    else if(!await enqueue(uid,signal))return null;
    try {
      const started=clock();
      if(signal?.aborted||started<until)return null;
      // Charge only actual model starts, even if a wait crossed a rate window.
      const rate=recent.get(uid);
      if(!rate||started-rate.start>=60000)recent.set(uid,{start:started,count:1});
      else rate.count++;
      const timer=AbortSignal.timeout(planning?9000:34000);
      const combined=signal?AbortSignal.any([signal,timer]):timer;
      const r=await send(endpoint,{method:'POST',redirect:'error',
        headers:{'content-type':'application/json'},signal:combined,
        body:JSON.stringify({model:'qwen2.5vl:7b',stream:false,keep_alive:'20m',format:planning?(hasAmount?amountSchema:agentSchema):format,
          options:{temperature:0,num_predict:planning?150:100},system:planning?(hasAmount?amountGuide:agentGuide):handbook,
          prompt:planning?'Conversation state: '+summary+'\n'+prompt:prompt})});
      if(!r.ok) throw Error('interpreter unavailable');
      const data=await r.json();
      if(combined.aborted||typeof data.response!=='string'||data.response.length>600) return null;
      if(planning)return validatedPlan(JSON.parse(data.response),hasAmount);
      const {topics}=JSON.parse(data.response);
      if(!Array.isArray(topics)||!topics.length||topics.length>12||!topics.every(x=>tags.includes(x)))return null;
      const refined=await refine(topics,local,send,combined);
      if(combined.aborted)return null;
      const result=[...new Set(refined.map(x=>topicFor[x]))];
      if(!result.some(x=>['대상모름','지원외','다른회원','실제변경'].includes(x)))memo(labels,key,started,result);
      return result;
    } catch {if(!signal?.aborted) until=clock()+15000;return null;}
    finally{release(uid);}
  };
  // Both routes share the same local queue, cancellation and per-user budget.
  const understand=input=>interpret(input);
  understand.plan=(input,summary)=>interpret(input,true,summary);
  // Rule consultations run only in spare capacity. Never queue behind a
  // receipt or block a normal Didi query. Cancel when a primary read starts.
  understand.rules=async ({uid,signal,prompt,format},idle=()=>false)=>{
    const now=clock();
    if(!idle()||signal?.aborted||now<until||active.size||waiting.size||
       !Number.isSafeInteger(uid)||uid<1||typeof prompt!=='string'||prompt.length>1800)return null;
    for(const [key,record] of recent)if(now-record.start>=60000)recent.delete(key);
    const rate=recent.get(uid);
    if(rate?.count>=12)return null;
    if(rate)rate.count++;else recent.set(uid,{start:now,count:1});
    active.add(uid);
    const stop=new AbortController();
    const monitor=setInterval(()=>{if(!idle()||waiting.size||active.size>1)stop.abort();},80);
    const combined=AbortSignal.any([signal,stop.signal,AbortSignal.timeout(2400)].filter(Boolean));
    try{
      const r=await send(endpoint,{method:'POST',redirect:'error',signal:combined,
        headers:{'content-type':'application/json'},body:JSON.stringify({model:'qwen2.5vl:7b',
          stream:false,keep_alive:'1m',format,prompt,options:{num_predict:36,temperature:0}})});
      if(!r.ok||combined.aborted)return null;
      const body=await r.json();
      if(combined.aborted||!idle()||typeof body.response!=='string'||body.response.length>160)return null;
      const {action,subject}=JSON.parse(body.response);
      return format.properties.action.enum.includes(action)&&format.properties.subject.enum.includes(subject)?
        {action,subject}:null;
    }catch{return null;}
    finally{clearInterval(monitor);release(uid);}
  };
  return understand;
}

const menuEvidence={board:'순번배치',cart:'카트',worklog:'근무기록',settle:'번돈',notifications:'알림',calc:'계산기',
  shield:'보험',rules:'수칙',goal:'월목표',chart:'수익분석',doc:'서류발급',receipt:'지출등록',ask:'신청',gear:'설정'};

function canUse(id,topics,menus) {
  if(id.startsWith('open_')) {
    const key=id.slice(5);
    return menuIds(menus).includes(key)&&topics.includes(menuEvidence[key]);
  }
  if(topics.includes('화면이동'))return false;
  const t=catalog.find(x=>x.id===id);
  if(!t||!t.evidence.some(x=>topics.includes(x))) return false;
  if(id==='net'&&!topics.includes('남은돈')&&!topics.includes('번돈'))return false;
  if(id==='carts'||id==='clubs') {
    const kind=id==='carts'?'카트':'골프채';
    return (topics.includes('촬영물')||topics.includes('전후대조')) &&
      (topics.includes(kind)||!topics.some(x=>['카트','골프채'].includes(x)));
  }
  return true;
}
function offline(topics,menus) {
  const navigation=menuIds(menus).map(key=>'open_'+key).filter(id=>canUse(id,topics,menus));
  const reads=catalog.filter(t=>canUse(t.id,topics,menus)).map(t=>t.id);
  if(topics.includes('화면이동')||!reads.length) return navigation.slice(0,3);
  return reads.slice(0,7);
}

export function canInterpret(question,force=false) {
  const s=normalize(question);
  if(s.length<2 || sensitive.test(s) || edit.test(s) || /[0-9]{7,}/.test(s) || dateFollowup(question.replace(/[\s?!]/g,'')))return false;
  if(/^(도움말|뭐가돼|기능|기능목록|어떤기능이있어|뭐할수있어|뭘해줄수있어|사용법|안녕|고마워|잘했어|누구야)/.test(s)) return false;
  if(force) return true;
  // Fast paths are whole requests. A known noun in a longer, unfamiliar
  // sentence must not prevent the interpreter from considering the rest.
  if(/^(?:그럼|그러면)?(?:그날|그때|어제|오늘)?(?:카트|클럽|골프채)?(?:전|후|인수|반납|라운드전|라운드후|사진|전후비교|전후사진비교|[123]부)?(?:도|은|는|만|사진|비교|보여줘|해줘|볼래)*$/.test(s))return false;
  if(/^(?:내가|언제|날짜|잘|그때)?.{0,9}(?:기억이?안|모르겠|그전거|언제탄지)/.test(s)&&s.length<20)return false;
  if(/(?:\d+번|탄적|탔던).*(?:카트|사진|찍은)/.test(s)&&!/근무|수익|지출|서류|돈|정산|일지|나란히|대조|비교/.test(s))return false;
  if(/^(나오늘|오늘|나)?(?:너무)?(?:힘들어|피곤해|응원해줘|지쳤어)$/.test(s))return false;
  const rest=s
    .replace(/\d+(?:년|월|일|번|부|호)?|[·/–-]|오늘|금일|어제|그제|그저께|그날|그때|이번달|지난달|저번달|그달|올해|작년|내일|모레|그럼|그러면/g,'')
    .replace(/근무일지|순번|순서|기온|강수|날씨|바람|우산|스페어|내앞|몇번|몇팀|몇명|차례|복장|옷차림|준비물|출발시간|티오프|근무|일지|메모|당번|벌당|하루요약|수입|수익|매출|정산서|정산|지출|부별|캐디피|순이익|팁|pdf|달성률|목표|운행거리|확인|카트|클럽|골프채|번호|전후|라운드|찍은|사진|점검|인수|반납|상태|비교|어때|얼마야|보여줘|알려줘|해줘|뽑아줘|제공해줘|제외|포함/g,'')
    .replace(/내가|나의|날|내|탄|랑|하고|이랑|이야|도|은|는|만|을|를|과|와|전|후|요|좀|있어/g,'');
  return s.length>=3 && (rest===s||rest.length>=3);
}

export async function selectServices({deps,uid,question,context,menus,ai,signal,plans,reconsider=false}) {
  let topics=await deps.understand({uid,question,context,signal,reconsider,menus});
  if(!Array.isArray(topics)||!topics.length||signal?.aborted) return null;
  if(topics.includes('다른회원')||topics.includes('실제변경'))
    return {reply:{answer:'본인 기록만 조회할 수 있어요. 변경이나 제출은 해당 화면에서 직접 확인해 주세요.',uncertain:true,source:'local'}};
  const social=modelSocialReply(topics,question);
  if(social)return {reply:social};
  topics=topics.filter(t=>!['비서소개','비서이름','비서정체','첫인사'].includes(t));
  if(!topics.length)return null;
  // In the catalogue "leave" means departing for work. A model label
  // alone is insufficient evidence of a commute during a day-off query.
  const s=question.replace(/\s/g,'');
  // An ungrounded follow-up can cause the interpreter to list the whole
  // catalogue. Don't read a member's private records just because several
  // unrelated domains were proposed. Keep explicit compound queries intact.
  const domains=[
    [['개인메모','근무기록','당번','장비점검','주행거리'],/메모|기분|일지|당번|장비|점검|거리|운행|근태|일한|일했|근무일/],
    [['번돈','남은돈','쓴돈','서류발급','부별내역','월목표'],/돈|벌|남|정산|수익|수입|지출|경비|피디에프|pdf|비용|캐디피|팁|금액|목표|얼마|만\s*원/i],
    [['순번배치','기온날씨','출발시각','우천대비','옷차림','앞사람','추가팀'],/순번|배치|날씨|예보|우산|시간|출발|출근|순서|몇번|날[씨은]|준비|근무|날짜|기온|몇팀/],
    [['촬영물','차량번호','카트','골프채','전후대조'],/카트|클럽|사진|차량|번호|골프|전후|찍|모습/]
  ].filter(([keys])=>keys.some(k=>topics.includes(k)));
  if(domains.length>=3&&!/하루요약|하루정리|오늘요약|전체요약/.test(s)){
    const grounded=domains.filter(([,hint])=>hint.test(s));
    if(!grounded.length)return {reply:{answer:'제가 어느 기록을 봐야 할지 놓쳤어요. 어떤 내용을 확인할까요?',uncertain:true,source:'local'}};
    // Discard the entire speculative bundle for a single clear subject.
    // Direct readers can still resolve e.g. a dated shift question.
    if(grounded.length===1)return null;
  }
  if(/휴무|휴가|연차|쉴까|쉴지|쉬는게|쉬고싶/.test(s)&&
     !/출발|백대기|도착|티오프|준비|(?:언제|몇시).*(?:나가|출근|나서|가야)/.test(s)){
    topics=topics.filter(t=>t!=='출발시각'&&t!=='출근준비');
    if(!topics.length)return null;
  }
  // Multi-step decisions have a local policy and never require a cloud call.
  const objective=catalog.find(t=>['timeoff','prepare','review'].includes(t.id)&&t.evidence.some(e=>topics.includes(e)));
  if(objective&&!topics.includes('화면이동')&&!topics.includes('지원외')&&!topics.includes('대상모름')){
    return {source:'local',objective:objective.id,readers:[],subjects:[],topics};
  }
  const selection={topics,menus:menuIds(menus),follow:safeContext(context)!=='없음'};
  const spec=planSpec(selection);
  if(!spec) return null;
  // The prompt consists solely of reviewed capabilities, concepts and a
  // follow-up flag. Reuse decisions only for exactly the same public prompt.
  const key=spec.prompt;
  if(deps.hold&&catalog.some(t=>t.evidence.some(tag=>topics.includes(tag))&&heldPlan({tools:[t.id]},deps.hold)))return null;
  const cached=!reconsider&&memo(plans,key,Date.now());
  let chosen=cached;
  if(!cached)try{chosen=await ai({uid,selection,signal});}catch{/* local actions during an outage */}
  if(signal?.aborted) return null;
  if(heldPlan({tools:chosen},deps.hold))return null;
  const ok=validTools({tools:chosen},spec)&&chosen.every(id=>canUse(id,topics,menus));
  if(Array.isArray(chosen)&&chosen.includes('clarify'))return null;
  if(ok&&!cached)memo(plans,key,Date.now(),chosen);
  const actions=ok?[...chosen]:offline(topics,menus);
  if(ok && !topics.includes('화면이동')) {
    // A valid plan may still omit part of a compound request.
    for(const item of catalog) {
      if(actions.length>=7 || actions.includes(item.id) || !canUse(item.id,topics,menus)) continue;
      if(item.id==='pay' && actions.some(id=>id==='pdf'||id==='net')) continue;
      if(item.id==='net' && !topics.includes('남은돈')) continue;
      if(item.id==='costs' && actions.includes('net'))continue;
      if(item.evidence.some(t=>topics.includes(t))) actions.push(item.id);
    }
  }
  const choices=actions.filter(x=>x.startsWith('open_')).map(id=>({id,menu:id.slice(5),label:menuTitles[id.slice(5)]}));
  const readers=[...new Set(catalog.filter(t=>actions.includes(t.id)).map(t=>t.reader))];
  const source=ok&&!cached?'gemini':'local';
  if(choices.length && (!readers.length||topics.includes('화면이동'))) return {reply:{answer:'여기서 바로 열어 드릴게요. 변경할 내용은 화면에서 확인해 주세요.',choices,signals:['shortcut'],source}};
  if(!readers.length)return null;
  const subjects=['cart','club'].filter(x=>actions.includes(x+'s'));
  if(actions.includes('compare')&&!subjects.length) subjects.push(...['cart','club'].filter(x=>canUse(x+'s',topics,menus)));
  return {source,readers,subjects,choices,topics,numbers:actions.includes('number'),compare:actions.includes('compare'),
    pdf:actions.includes('pdf'),expenses:actions.includes('net')||topics.includes('쓴돈'),noTip:topics.includes('팁제외'),wind:topics.includes('바람')};
}
