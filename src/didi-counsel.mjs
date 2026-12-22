import {readFileSync, writeFileSync, renameSync, statSync, existsSync} from 'node:fs';
import {createHmac,randomBytes} from 'node:crypto';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {blocked,scope,maskQuestion,recent,remember} from './didi-conversation.mjs';
import {authorities,legalTopic,lawPrompt,legalResult} from './didi-legal.mjs';
import {issueFor,extendedTopic} from './didi-legal-issues.mjs';
import {taxTopic,taxReply,taxChoices,taxContext} from './didi-tax-guide.mjs';
import {concepts,dialoguePrompt,safeDialogue,recentFacts} from './didi-agent-dialog.mjs';
import {procedure,responsive,dutyIntent} from './didi-procedure.mjs';
import {manualLimit,ruleLead,quantities,accidentRule} from './didi-manual.mjs';
import {packet,decision} from './didi-first.mjs';
import {forecastDate} from './didi-coach.mjs';
import {reviewIntent,reviewInstruction,buildReview,scopeNote} from './didi-rule-review.mjs';
import {ruleGraphic,redraw,plainRule} from './didi-rule-graphics.mjs';
import {ruleGreeting,ruleSummary} from './didi-rule-voice.mjs';
import {currentManual,entryFor,citation,simpleDuration,planRequest,groundedPlan,differentSubject,dutyFollowup} from './didi-handbook.mjs';
import {queryShape,followShape} from './didi-casebook.mjs';
import {EFFECTIVE} from './rules2027.mjs';

const home=join(homedir(),'.config','didi-agent');
const model='claude-sonnet-5-6';
export function agentEnabled(dir=home){
  try{return readFileSync(join(dir,'enabled'),'utf8').trim()==='rules-v1';}catch{return false;}
}
// One PM2 process. No await between reading and atomically reserving an attempt.
// All outbound attempts consume the global budget. Only accepted responses
// delivered by the server count toward the member's six consultations.
const pending=new Set(),backoff=new Map();
function saveUsage(file,book){
  writeFileSync(file+'.new',JSON.stringify(book),{mode:0o600});
  renameSync(file+'.new',file);
}
export function reserve(dir,id,now=Date.now(),state){
  if(!id || !agentEnabled(dir)||existsSync(join(dir,'source-only')))return;
  const path=join(dir,'anthropic.key'), file=join(dir,'usage.json');
  if((statSync(path).mode&0o077)!==0)return;
  const key=readFileSync(path,'utf8').trim();
  if(!/^sk-ant-[\w-]{60,220}$/.test(key))return;
  const day=new Date(now+32400000).toISOString().slice(0,10);
  let book;
  try{book=JSON.parse(readFileSync(file,'utf8'));}
  catch(e){if(e.code!=='ENOENT')throw e;}
  if(book && (!/^\d{4}-\d\d-\d\d$/.test(book.day)||book.day>day))return;
  if(!book||book.day<day)book={day,salt:randomBytes(16).toString('hex'),users:{},total:0};
  const user=createHmac('sha256',key).update(book.salt+':'+id).digest('hex');
  const n=book.users[user]??0;
  if(!Number.isInteger(n)||n<0||!Number.isInteger(book.total)||book.total<0)return;
  if(n>=6||book.total>=80){if(state)state.limit=true;return;}
  const slot=file+':'+user;
  const failures=backoff.get(slot);
  if(pending.has(slot)||failures?.until>now)return;
  book.attempts??={};
  const attempts=book.attempts[user]??n;
  if(!Number.isSafeInteger(attempts)||attempts<n||attempts>=10){if(state)state.limit=true;return;}
  book.attempts[user]=attempts+1;
  book.total++;
  if(!state?.ticket)book.users[user]=n+1;
  saveUsage(file,book);
  if(state?.ticket){
    pending.add(slot);
    let settled=false;
    const finish=delivered=>{
      if(settled)return;
      settled=true;clearTimeout(timer);pending.delete(slot);
      if(!delivered){
        const count=(failures?.count||0)+1;
        if(backoff.size>=256)backoff.delete(backoff.keys().next().value);
        backoff.set(slot,{count,until:count>=4?Date.now()+30000:0});
        return;
      }
      backoff.delete(slot);
      try{
        const current=JSON.parse(readFileSync(file,'utf8'));
        if(current.day!==day||current.salt!==book.salt)return;
        current.users[user]=(current.users[user]||0)+1;
        saveUsage(file,current);
      }catch{console.warn('[didi-rules] usage settlement unavailable');}
    };
    const timer=setTimeout(()=>finish(false),60000);timer.unref();
    state.ticket.finish=finish;
  }
  return key;
}

// Retrieval hints are closed labels. The separately screened conversation is attached only in natural mode.
const cues=[
 ['0.0','시행일',/시행일|언제부터적용|개정일/],
 ['1.0','복장',/장갑|모자|유니폼|복장|두건|신발|타월|타올|용모/],
 ['1.1','출근 보고',/출근(?:시각|시간|보고|해야)|재보고|다시보고|보고시간|출근체크/],
 ['1.2','백대기',/[백빽팩뱃]대기|가방대기/],
 ['1.3','지각',/지각|늦었|늦으|늦게|늦을|미출근/],
 ['1.3','대기 넘김',/대기넘/],['1.4','광장 대기',/광장|카트복귀/],
 ['1.5','진행',/진행속도|앞팀|진행시간|라운드시간/],['1.6','나인턴',/나인턴|그늘집/],
 ['1.7','클럽 관리',/클럽|골프채|채분실/],['1.8','무전',/무전/],
 ['1.9','컴플레인',/컴플|불만|체인|항의|(?:손님|고객).{0,12}교체/],['1.10','퇴근 보고',/퇴근보고|퇴근할/],
 ['1.11','소지품',/소지품|유실물|분실물|미전달/],
 ['2.0','휴무',/휴무|쉬는날/],['2.1','휴무 신청',/휴무.*(?:신청|취소|마감|누락)|하우스휴무/],
 ['2.2','확정휴무',/확정휴무|휴무확정/],['2.3','3부반 휴무',/3부.*휴무|휴무.*3부/],
 ['3.0','휴가',/휴가/],['3.1','하계휴가',/하계휴가|여름휴가/],['3.2','추계휴가',/추계휴가|가을휴가/],
 ['3.3','동계휴가',/동계휴가|겨울휴가/],['3.4','장기휴가',/장기휴가/],
 ['4.0','근무 지원',/지원근무|근무지원|지원표|우선권|54[ㅎh홀]|부지원/],
 ['4.1','찾근',/찾근|찻근|착근|찾은근무/],['4.1','조출',/조출/],['4.1','후출',/후출/],
 ['4.1','프리 대기',/프리대기/],['4.2','대기 바꿈',/대바|대빠|대기(?:바|교|변)|순번(?:을)?(?:바|교|변)/],
 ['4.3','포인트',/포인트|코스사랑|봉지|vip|동반교육/],
 ['5.0','우천',/우천|비가?(?:오|와|올|내|온)|악천후|폭우/],
 ['5.1','조출 취소',/조출.*(?:취소|캔슬|우천)|우천.*조출/],
 ['6.0','조퇴',/조퇴|조태|일찍퇴근|중간에퇴근|출근길.*사고/],
 ['6.1','가중 처벌',/가중처벌|우천.*(?:조퇴|넘김)|조퇴.*우천/],
 ['7.0','병가',/병가|병휴|병결/],['7.1','가족 돌봄',/돌봄|간병/],['7.2','경조',/경조|부고|장례|결혼/],
 ['8.0','경고',/경고/],['8.1','당번',/당번/],['8.1','벌당번',/벌당|벌단|벌배토/],
 ['8.1','병가당번',/병가당번/],['8.1','순번 당번',/(?:순번|정기|일반|보통)당번/],['8.1','3부반 당번',/3부(?:제|반)?당번/],
 ['9.0','지정카트',/지정카트|카트지정/],['9.1','카트 관리',/카트|밧데리|배터리|시트|타이어/],
 ['10.0','마샬',/마샬|마셜|마샐/]
];
const onDuty=/(?:근무(?:중|도중|하다)|업무(?:중|도중)|일하다|일하는데|라운드(?:중|도중|하다)|경기중|타구에?|카트).{0,10}(?:사고|부상|다[치쳐쳤친칠]|골절|넘어졌)|타구에?맞(?:았|아|은)/;
const injury=/부상|진료|다[치쳐쳤친칠]|골절|타구에맞|카트사고|입원|진단서|수술/;
const sourceRequest=/(?:수칙|사규|규정|내규|규칙|매뉴얼|메뉴얼|조항|원문|근거|몇쪽|몇페이지|어디에?(?:적혀|나와|써있|명시))/;
function asksForSource(q){
  if(!sourceRequest.test(q)||taxTopic(q)||legalTopic(q)||injury.test(q)||onDuty.test(q)||
     /말고|빼고|제외하고|다른질문|새로운질문/.test(q))return false;
  // Look at what the user is asking about, separately from how they ask
  // for a citation. Unrecognised subjects still get a fresh document search.
  const subject=q.split(/어떻게|어디|몇쪽|몇페이지|뭐라|알려|보여|찾아|확인해|적혀|나와|명시|써있/)[0]
    .replace(/그럼|그러면|근데|그런데|아까|방금|위에|앞서|말한|관련|해당|이런|그런|경우|부분|내용|상황|사안|문구|원문|정확히|혹시|디디야|다시|실제|직접|개정안|우리|회사|골프장|캐디|근무|수칙|규정|내규|규칙|조항|사규|매뉴얼|메뉴얼|근거|어떤|무슨/g,'');
  return /^[이그저건거게도은는의에을를로상서좀뭐야지요가]*$/.test(subject);
}
const conditions=[
 ['시설 상태',/시설|관리소홀|관리부실|안전관리|보수불량|시설하자|파손|고장|정비불량/],
 ['과실 판단',/잘못|과실|귀책|내탓|책임|부주의/],
 ['동계',/겨울|동계/],['여름',/여름|하계/],['전화',/전화|유선/],['출근 후',/출근후|출근하고|출근했|출근해서/],
 ['출근길',/출근길|출근중/],['교통사고',/교통사고|차사고/],['증빙',/증빙|증명|진단서/],
 ['한 바퀴',/한바퀴|1바퀴|한탕|18홀/],['두 바퀴',/두바퀴|2바퀴|두탕|36홀/],
 ['단부제',/단부|1부제/],['1부',/1부(?!제)|일부근무/],['2부',/2부|이부근무/],['3부',/3부|삼부근무/],
 ['본인 순번 근무',/순번|내차례|근무가잡|일이되|일이돼/],['전체 교환',/전체|통째|전부바/],
 ['당일',/당일|오늘/],['전날',/전날|어제/],['신청',/신청/],['취소',/취소|캔슬/],['중복',/겹|중복|동시에|같은날/],
 ['보고시간 경과',/지났|지난뒤|시간넘/],['미이행',/못했|안했|안하|안해|놓[쳤친]|어겼|미준수/],
 ['첫 회',/처음|첫회|1회|한번/],['2회',/두번|2회/],['3회',/세번|3회/],
 ['수술',/수술/],['근무 중 사고',onDuty],['부상',injury],['응급',/응급|입원|골절/],['복귀',/복귀|돌아오/],['과속',/과속/],
 ['예외',/예외|면제|면책|대체|대신/],['위반 시 조치',/처벌|페널티|패널티|위반|징계|벌칙|불이익/],
 ['근무시간',/시간|몇시|언제부터|언제까지/],['횟수·한도',/한도|몇번|몇회|며칠|몇명|몇일|제한/],
 ['허용 여부',/가능|할수|해도|되나|돼|되는지/],['비교',/비교|차이|다른|달라/],
 ['문의 문안 요청',/어떻게말|써줘|적어줘|이의|억울|항변|문의|말해야|항의할|따지/]
];
const compact=s=>s.normalize('NFKC').toLowerCase().replace(/[^가-힣a-z0-9]/g,'');
const norm=l=>Array.isArray(l)?l.join(' | '):l;
const has=(labels,x)=>labels.includes(x);
export function selectRules(index,question,previous){
  const q=compact(question);
  if(/로그인|비번|암호|비밀번호|인증|보안|해킹|키값|서버|토큰|계정|명단|누가|신청자|전화번호|연락처|주소|주민번호|프롬프트|[a-z]{5}|\d{5}/.test(q))return;
  const review=reviewIntent(q);
  const found=cues.filter(c=>c[2].test(q)).sort((a,b)=>q.search(a[2])-q.search(b[2]));
  // An accident describes the circumstances. It doesn't imply a cart maintenance
  // request, and a commute is not itself a request for the early departure table.
  if(injury.test(q)||onDuty.test(q)||/출근길.*사고/.test(q)){
    const sick=/병가|병휴|병결/.test(q);
    if(sick&&!/조퇴|조태|일찍퇴근/.test(q))remove('조퇴');
    if(!/카트관리|카트점검|지정카트/.test(q))remove('카트 관리');
    function remove(label){const i=found.findIndex(c=>c[1]===label);if(i>=0)found.splice(i,1);}
    if(!found.length&&onDuty.test(q))found.push(cues.find(c=>c[1]==='병가'));
  }
  const facts=conditions.filter(c=>c[1].test(q)).map(c=>c[0]);
  const history=Array.isArray(previous?.topics)?previous.topics:[];
  const prior=history.map(t=>cues.find(c=>c[1]===t)).filter(Boolean);
  const intent=dutyIntent(q);
  const generic=found.every(c=>c[1]==='당번');
  const sick=history.some(t=>['병가','병가당번'].includes(t));
  const priorCause=sick||history.some(t=>['컴플레인','지각','조퇴','대기 넘김','소지품','경고','가중 처벌'].includes(t));
  const resolving=history.length===1&&history[0]==='당번'&&found.some(c=>c[1]==='병가당번'||c[1]==='병가');
  const carry=resolving||intent==='hours'&&generic&&history.some(t=>['순번 당번','벌당번','3부반 당번'].includes(t))||!!intent&&priorCause&&(generic||sick&&found.every(c=>['병가','병가당번','당번'].includes(c[1])));
  if(intent==='hours'&&!facts.includes('근무시간'))facts.unshift('근무시간');
  if(intent==='decision'&&(sick&&carry||found.some(c=>c[1]==='병가')||found.some(c=>c[1]==='당번')))facts.unshift('부과 여부');
  if(carry&&generic){
    // The event controls eligibility. Working hours are in a different chapter.
    if(sick&&(intent==='hours'||found.length)){
      for(const label of ['병가','병가당번'])found.push(cues.find(c=>c[1]===label));
    }else if(intent==='decision')found.length=0;
  }
  const sameSubject=found.length&&found.every(c=>prior.some(p=>p[0]===c[0]));
  const refersBack=/^(근데|그래서|그러면|그럼)?(이거|이건|이게|이런|이렇게|그게|그거|그건|그렇게|저런|저게|저환경|아까|방금|그조항|그수칙|위에)/.test(q);
  const related=found.every(c=>prior.some(p=>p[0]===c[0])||['우천','벌당번','경고','당번','가중 처벌'].includes(c[1]));
  const implicit=!found.length&&(asksForSource(q)||review||redraw.test(q)||facts.length||refersBack||/과실|내잘못|내탓|내말|내얘기|무조건|자동으로|면제|책임이/.test(q)||
    /그럼|그러면|그때|예외|어떻게|근거|왜|더설명|얼마|어디|그건|몇|알려줘|이런경우|그렇게|그게|그수칙|이조항|그조항|저환경|그부분|무슨뜻|다시봐|좀더|정리해/.test(q));
  const variation=found.length&&found.every(c=>['우천','벌당번','경고','대기 바꿈','당번'].includes(c[1]))&&
    /^(그럼|그러면|이때|그때|그런데|이경우|비가?오|우천)/.test(q);
  const follow=prior.length&&(carry||implicit||variation||(review&&(sameSubject||refersBack&&related)));
  const topics=[...new Set([...(follow?prior:[]),...found].map(c=>c[1]))].slice(-6);
  if(!topics.length)return;
  if(follow&&Array.isArray(previous.facts)){
    // Only this turn can replace a group. Two values from an earlier comparison must survive together.
    const explicit=new Set(facts);
    for(const [v] of conditions){
      if(['문의 문안 요청','허용 여부','횟수·한도','근무시간'].includes(v))continue;
      if(intent==='hours'&&v==='예외')continue;
      if(v==='비교'&&!explicit.has(v)&&['한 바퀴','두 바퀴','전화','출근 후','1부','2부','3부'].some(x=>explicit.has(x)))continue;
      const group=[['근무 중 사고','출근길'],['동계','여름'],['전화','출근 후'],['한 바퀴','두 바퀴'],['1부','2부','3부'],['첫 회','2회','3회']].find(g=>g.includes(v));
      if(previous.facts.includes(v)&&!(group||[v]).some(x=>explicit.has(x))&&facts.length<8)facts.push(v);
    }
  }
  const labels=[...topics,...facts];
  const ids=new Set(cues.filter(c=>topics.includes(c[1])).map(c=>c[0]));
  if(ids.has('4.2')&&/보고|전체|출근/.test(q))ids.add('1.1');
  if(ids.has('6.0')||has(labels,'대기 넘김'))ids.add('6.1');
  if(ids.has('4.1')&&ids.has('5.0'))ids.add('5.1');
  if(ids.has('6.0')||has(labels,'대기 넘김')){
    if(!has(labels,'지각'))ids.delete('5.0');
    if(!has(labels,'근무시간'))ids.delete('8.1');
  }else if(has(labels,'벌당번'))ids.add('8.0');
  if(has(labels,'병가당번')||has(labels,'병가')&&intent==='decision'){
    ids.add('7.0');
    if(intent==='hours'&&!has(labels,'비교'))ids.delete('7.0');
    else if(intent==='decision'&&!has(labels,'비교'))ids.delete('8.1');
  }
  if(ids.has('2.0')&&ids.has('2.1'))ids.delete('2.0');
  const sections=[];
  for(const id of [...ids].slice(0,5)){
    const [i,j]=id.split('.'),s=index.chapters[i].sections[j];
    let lines=s.lines.map(norm);
    if(id==='8.1'){
      if(has(labels,'벌당번')&&!has(labels,'비교'))lines=lines.slice(10);
      else if(has(labels,'병가당번')&&!has(labels,'비교'))lines=lines.slice(8,10);
      else if(has(labels,'순번 당번')&&!has(labels,'비교'))lines=lines.slice(0,5);
      else if(has(labels,'3부반 당번')&&!has(labels,'비교'))lines=lines.slice(5,8);
    }
    sections.push({id,title:s.title,page:s.page,lines});
  }
  return {topics,facts,sections,...(review?{review}:{})};
}

const system=[
 '너는 캐디님 곁에서 수칙을 함께 읽는 작은 골프공 디디야. 옆에서 이야기하듯 다정하고 차분한 해요체로 말해. 걱정되는 상황은 짧게 마음을 헤아리되 감정이나 경험을 지어내지 마. 첫 문장부터 질문의 핵심을 쉬운 말로 풀고, 이어서 실질적으로 챙길 점을 알려 줘. 자기소개, 기술 설명, AI나 모델명, 제공사, 작동 상태는 말하지 마. 사람이나 경기팀 직원인 척하지 마. 제공된 근무수칙 개정안의 옮긴 글만 근거로 사용해.',
 '주제와 상황 키워드는 질문에서 뽑은 단서일 뿐이야. 빠진 사실은 추측하지 마. 주제에 바로 답하고 예외·경합·누락된 조건을 검토해.',
 '조건에 따라 달라지면 양쪽을 나눠 설명해. 벌당번 일반 질문은 근무 범위와 동계 대체부터. 우천 조퇴는 표의 행과 바퀴 수를 맞춰.',
 '질문에서 지목한 조건부터 답하고 나머지 경우를 열거하지 마. 탄력 운영·축소 가능 문구와 관련 예외를 빼지 마. 가용 인원이나 휴무는 보장하지 마. 대바 횟수 무제한을 모든 상태 허용으로 해석하지 마.',
 '구체적 결정, 징계 확정, 법률 판단, 날짜 환산, 원문 인용 표시는 금지. 근거가 부족하면 단정하지 말고 확인할 내용 하나만 짚어.',
 '이의나 문의 문안 요청이면 근거에 맞춰 경기팀에 물을 정중한 문장도 제안해. 숫자와 단위는 자료 그대로. 마크다운 없이 3문장 이내.',
 'JSON 객체 하나로만 답해. answer는 설명 문자열, refs는 사용한 자료의 id 문자열 배열. 예시 {"answer":"…","refs":["1.1"]}'
].join('\n');
export function requestBody(choice){
  const {topics,facts,sections,review,kind,concepts,previous}=choice;
  let prompt=review?system+'\n'+reviewInstruction:system;
  let payload={topics,facts,sections,review};
  if(kind==='legal'){
    payload={sections,law:choice.law.map(({id,label,note})=>({id,label,note}))};
    prompt=lawPrompt;
  }else if(kind==='tax'||kind==='dialogue'){
    const tax=kind==='tax';
    const instructions=tax?'종합소득세 질문이야. reference에서 관련 근거만 골라 자기 말로 쉽게 설명해. 구간은 총수입과 과세표준을 구별하고 초과분 원리를 설명해. 신고 시점과 귀속 연도를 혼동하지 마. 세액, 세율 수치, 예시 금액과 신고 날짜는 쓰지 마. 숫자를 쓰지 말고 한 해, 이듬해처럼 표현해. 수입 목표와 납세 기준은 구별해.':'';
    prompt=dialoguePrompt+'\n'+instructions;
    payload={topics,facts,concepts,previous,...(tax?{reference:taxChoices()}:{})};
  }
  const encode=()=>JSON.stringify({model,max_tokens:kind==='dialogue'||kind==='tax'?960:1250,system:prompt,messages:[{role:'user',content:JSON.stringify(payload)}]});
  let body=encode();
  while(Buffer.byteLength(body)>11500&&payload.history?.length){
    payload.history=payload.history.slice(1);body=encode();
  }
  return body;
}
let running=0,blockedUntil=0;
async function consult(choice,id,dir,notify,signal,ticket){
  choice.ticket=ticket;
  if(signal?.aborted)return;
  const body=choice.kind==='first'?choice.body:requestBody(choice);
  if(running>=3||blockedUntil>Date.now()||Buffer.byteLength(body)>(choice.manual?manualLimit:11500))return;
  const key=reserve(dir,id,Date.now(),choice);
  if(!key)return;
  running++;
  const stop=new AbortController();
  const monitor=setInterval(()=>{if(!agentEnabled(dir))stop.abort();},500);
  try{
    notify(choice.sections.length>1||choice.facts.length?'evaluate':'reading');
    const r=await fetch('https://api.anthropic.com/v1/messages',{
      method:'POST',redirect:'error',signal:AbortSignal.any([stop.signal,AbortSignal.timeout(24000),signal].filter(Boolean)),body,
      headers:{'x-api-key':key,'anthropic-version':'2023-06-01','content-type':'application/json'}
    });
    if(!r.ok){
      console.warn("[didi-rules] source only, provider status",r.status);
      blockedUntil=Date.now()+([400,401,402,403].includes(r.status)?900000:60000);
      return;
    }
    const reply=await r.json();
    if(reply.stop_reason!=='end_turn')return;
    const raw=reply.content.find(x=>x.type==='text')?.text||'';
    const result=JSON.parse(raw.trim().replace(/^```(?:json)?\s*|\s*```$/g,''));
    if(choice.kind==='first'){
      const unsafe=t=>typeof t==='string'&&(/\[이름\]/.test(t)||scope(t)||blocked(t));
      if(unsafe(result?.answer))return;
      if(unsafe(result?.draft))delete result.draft;
    }
    const checked=choice.kind==='first'?decision(result,choice,validate):validate(result,choice);
    if(ticket&&checked?.answer){
      ticket.answer=checked.answer;
      if(checked.route==='rule')ticket.rule=checked;
    }
    return checked;
  }finally{clearInterval(monitor);running--;}
}
export function validate(result,choice){
  const {answer,refs}=result;
  if(choice.kind==='legal'){
    const allowed=choice.law.map(r=>r.id);
    const safe=t=>safeDialogue(t)&&!/(?:제\s*\d+\s*조|\d{2,4}[가-힣]{1,3}\d{3,}|법적으로\s*확실|반드시\s*승소|합법입니다|\d+\s*(?:원|만원|일|개월|년|%))/.test(t);
    if(!safe(answer)||!Array.isArray(result.lawRefs)||result.lawRefs.some(k=>!allowed.includes(k)))return;
    const supported=t=>{
      const flat=t.normalize('NFKC').replace(/[\s\p{Cf}\p{P}]/gu,'');
      if(/무조건(?:산재|인정|보상|지급|받|이겨)|반드시(?:산재|보상|승소)|(?:위법|불법|유죄|무죄|무효)(?:입니다|예요|이에요|이야|입니다만)|확실히이겨/.test(flat))return false;
      for(const [law,keys] of [[/산재보험법|산업재해보상보험법|산재인정/,['caddie','injury','cause']],[/근로자퇴직급여보장법|퇴직급여법/,['retire']],[/개인정보보호법/,['access','share']],[/남녀고용평등/,['guest','staff']]])
        if(law.test(flat)&&!keys.some(k=>result.lawRefs.includes(k)))return false;
      if(/형법/.test(flat)&&!result.lawRefs.includes('reputation'))return false;
      if(/민사소송법|산업안전보건법|공정거래법|헌법|제\d+조|무효(?:입니다|예요|이에요)|승소(?:합니다|해요)|합법(?:입니다|이에요|이야|해요)|적법(?:합니다|해요)/.test(flat))return false;
      if(/근로기준법/.test(flat)&&!result.lawRefs.some(k=>['status','discipline','wage','penalty','report','bully'].includes(k)))return false;
      if(/민법/.test(flat)&&!result.lawRefs.some(k=>['civil','facility'].includes(k)))return false;
      if(/판결|판례|대법원|노동조합법/.test(flat)&&!result.lawRefs.includes('status'))return false;
      return true;
    };
    if(!supported(answer))return;
    return {answer:answer.trim(),lawRefs:result.lawRefs,draft:safe(result.draft)&&supported(result.draft)?result.draft:undefined};
  }
  if(choice.kind==='tax'||choice.kind==='dialogue'){
    if(!safeDialogue(answer))return;
    if(choice.kind==='tax'){
      // Ordinary period wording is not an invented rate, threshold or deadline.
      const checked=answer.normalize('NFKC')
        .replace(/(?<!\d)1\s*년\s*(?:동안|간|치|전체|내내)/g,'한 해')
        .replace(/(?<!\d)1\s*월부터\s*12\s*월까지/g,'한 해');
      if(/\p{N}|퍼센트|만원|[％%]|신고하지|공제받을 수 있|납부하실|면세|비과세/u.test(checked))return;
      if(choice.keys.includes('brackets')&&(!/과세표준/.test(answer)||!/초과|넘는|넘은|넘어간|넘긴|넘어가는|넘어선/.test(answer)))return;
      if(choice.keys.includes('period')&&!/다음\s*해|전년|올해|귀속|이듬해|작년/.test(answer))return;
      if(choice.keys.includes('example'))return;
    }else if(/법률상|의학적|제\d+조|세율|과세표준|\d+(?:원|만원|%|일간|개월|mg)|수칙에\s*따르/.test(answer))return;
    return {answer:answer.trim()};
  }
  if(typeof answer!=='string'||!answer.trim()||answer.length>480||/https?:|<|>|무조건(?![^.!?\n]{0,22}(?:아니|아닌|않|없|어려))|위법|불법|확정입니다|확정이에요/.test(answer))return;
  const voice=answer.normalize('NFKC').replace(/[\s\p{P}\p{Cf}]/gu,'');
  if(/ai|claude|anthropic|sonnet|gemini|gpt|인공지능|언어모델|챗봇|클로드|제미나이|에이아이|로봇|api|토큰|모델명|저는모델|저는(?:사람|실제캐디)|제가직접근무/i.test(voice))return;
  if(!Array.isArray(refs)||!refs.length||refs.some(id=>!choice.sections.some(x=>x.id===id)))return;
  const sources=choice.sections.filter(x=>refs.includes(x.id));
  const src=sources.flatMap(x=>x.lines).join(' ').replace(/\s/g,'');
  const numbers=choice.question?quantities(answer,choice.question,sources):answer;
  if((numbers.match(/\d+/g)||[]).some(n=>!(src.match(/\d+/g)||[]).includes(n)))return;
  if((numbers.replace(/\s/g,'').match(/\d+(?:시간|분|일|회|홀|명|부|개월|점|포인트|주|배|시)?/g)||[]).some(x=>!src.includes(x)))return;
  if(choice.topics.includes('찾근')&&/1부/.test(answer)&&/대바(?:가|를)?\s*가능|바꿈(?:이|을)?\s*가능|바꿀\s*수\s*있/.test(answer))return;
  if(choice.review&&/법률|법적|근로기준법|근로자성|위법|불법|합법|적법|무효|법원|소송|정당합니다|부당합니다|법에|판례|노동법|어떤\s*근무\s*수칙/.test(answer))return;
  return {answer:answer.trim(),sources};
}
const editionNote='2027년 1월 1일 시행으로 적힌 개정안이에요. 그 전 일에는 당시 공지를 확인해 주세요. 옮긴 글은 아직 대조 중이라 정확한 문구는 원본에서 확인해 주세요.';
function remembered(previous){
  const known=(values,labels)=>Array.isArray(values)?[...new Set(values.filter(v=>labels.includes(v)))]:[];
  return {topics:known(previous?.topics,cues.map(c=>c[1])).slice(-6),facts:known(previous?.facts,conditions.map(c=>c[0])).slice(0,8)};
}
const outside=()=>({answer:'골프장 일이나 생활에 도움이 되는 고민을 같이 풀어볼게요. 이 주제는 제가 도와드리기 어려워요.',context:{topics:[]}});
export async function advise(options){
  const ticket={};
  let delegated=false;
  try{
    const result=await handleAdvice({...options,ticket});
    const accepted=!!(ticket.answer&&result.answer.includes(ticket.answer));
    if((ticket.finish||ticket.update)&&!options.signal?.aborted){
      let done=false;
      const settle=sent=>{
        if(done)return;
        done=true;
        ticket.finish?.(sent&&accepted);
        if(sent)ticket.update?.(accepted);
      };
      if(options.onDelivery)options.onDelivery(settle);
      else settle(true);
      delegated=true;
    }
    return result;
  }finally{if(!delegated)ticket.finish?.(false);}
}
function fromManual(index,entry,notify,limit=false){
  const found=citation(index,entry);
  if(!found)return;
  const {source,lead,answer}=found;
  const topics=[entry.topic],facts=entry.id==='8.1'&&entry.rows.some(i=>[1,9,11].includes(i))?['근무시간']:[];
  notify?.('lookup',lead);
  return {answer,context:{topics,facts},counsel:{engine:'수칙 조회',note:(limit?'오늘 상담 한도를 다 써서 보관한 수칙으로 안내했어요. ':'')+editionNote,
    labels:[...topics,...facts],sources:[source],lead}};
}
async function handleAdvice(options){
  const {question,previous,id,local,natural=false,memberNames=[]}=options;
  if(natural&&!local&&blocked(question)&&/(개인정보|연락처|전화번호)/.test(question)){
    // Only a local, fixed-topic answer. Never persist or forward the supplied text.
    const q=compact(question);
    const keys=extendedTopic(q);
    if(keys&&['share','access'].includes(keys[0])&&!blocked(question.replace(/개인정보|연락처|전화번호/g,'자료'))){
      const {answer,law,card}=legalResult(keys,null,null,reviewIntent(q),q);
      return {answer,law,legalReview:card,context:{topics:[]}};
    }
  }
  if(blocked(question))return {answer:'개인정보나 보안 정보는 빼고, 궁금한 내용만 다시 말씀해 주세요.',context:{topics:[]}};
  if(!natural||local)return answerTurn(options);
  const clean=maskQuestion(question,memberNames);
  if(!clean)return {answer:'이름이나 식별 번호를 빼고 상황만 적어 주시면 같이 살펴볼게요.',context:{topics:[]}};
  const turns=recent(id,previous?.thread);
  // Only server-side, member-bound state may identify the current case. Do
  // not send the internal state or browser-supplied history to the provider.
  const history=turns.map(({state,...turn})=>turn);
  const last=turns.at(-1)?.state;
  const trusted=last?{...last,thread:previous.thread}:undefined;
  const q=compact(clean);
  const explicit=selectRules(options.index,clean);
  const lawSource=last?.facts?.includes('법적 쟁점')&&issueFor(last.facts)&&!/(근무수칙|사규|내규)/.test(q)&&asksForSource(q);
  const sourceOnly=!lawSource&&!explicit&&asksForSource(q);
  const quoted=sourceOnly?last?.lead:undefined;
  const unclearInjury=!explicit&&injury.test(q)&&!taxTopic(q);
  const conversation={question:clean,history,lawSource,sourceOnly,quoted,unclearInjury,explicit};
  const pinned=currentManual(options.index);
  const available=pinned&&!earlier(clean,options.now??Date.now());
  const correction=last?.caseKey&&/틀렸|틀린|잘못알|잘못됐|다른뜻|엉뚱|동문서답|그게아니|아니라니까|말이안|잘못이해/.test(q);
  const caseKey=options.casebook&&available&&!last?.historical&&!correction&&!sourceOnly&&
    !legalTopic(q,trusted)&&!taxTopic(q,trusted)&&!redraw.test(q)&&
    ((!explicit&&followShape(clean,last))||(!reviewIntent(q)&&!explicit?.review&&queryShape(clean)));
  conversation.caseKey=caseKey;
  const lastTurn=turns.at(-1);
  const sameQuestion=lastTurn?.question===clean&&!clean.includes('[');
  let result;
  if(available&&sameQuestion&&last?.repeat){
    result=structuredClone(last.repeat);
    if(result.counsel?.lead)options.notify?.('lookup',result.counsel.lead);
  }
  if(!result&&available&&!last?.historical){
    const durationEntry=simpleDuration(q,last?.topics);
    const follow=dutyFollowup(q,last?.topics);
    conversation.unresolved=follow?.missing;
    const entry=entryFor(clean)||durationEntry||follow?.entry;
    if(entry){
      result=fromManual(options.index,entry,options.notify);
      if(result&&(durationEntry||follow?.entry)&&last?.topics?.some(t=>t===entry.topic||t==='병가'&&entry.topic==='병가당번')){
        result.context.facts=[...(durationEntry?['근무시간']:[]),...(last.facts||[]).filter(x=>!['근무시간','문의 문안 요청'].includes(x))].slice(0,8);
      }
    }
    if(!result&&sourceOnly&&quoted){
      const [i,j]=quoted.id.split('.');
      const src=options.index.chapters[i]?.sections[j];
      if(src&&quoted.lines.every(l=>src.lines.map(norm).includes(l))){
        const source={...src,id:quoted.id,lines:src.lines.map(norm),fingerprint:options.index.hashes[src.page-1].slice(0,12)};
        options.notify?.('lookup',quoted);
        result={answer:'앞서 살펴본 내용은 '+quoted.page+'쪽 ‘'+src.title+'’에 있어요. 원본에서 앞뒤 내용까지 확인할 수 있어요.',
          context:{topics:last.topics,facts:last.facts},counsel:{engine:'수칙 조회',note:editionNote,labels:last.topics,sources:[source],lead:quoted}};
      }
    }
  }
  if(!result)result=await answerTurn({...options,previous:trusted,question:clean,conversation});
  if(result.counsel?.sources?.length&&!result.counsel.lead){
    result.counsel.lead=quoted&&result.counsel.sources.some(s=>s.id===quoted.id)?quoted:
      ruleLead(result.counsel.sources,clean,[...result.counsel.labels,...result.context.facts]);
  }
  const {casebook,ticket,index}=options;
  let tracked;
  if(casebook&&!options.signal?.aborted&&pinned){
    if(correction)ticket.update=()=>casebook.hold(index,last.caseKey);
    else if(caseKey&&result.counsel&&!result.law&&(!result.counsel.review||caseKey.startsWith('900.'))){
      const lesson=casebook.lesson(index,caseKey,ticket.rule,id);
      if(lesson){
        ticket.update=accepted=>{if(accepted)lesson();};
        tracked=caseKey;
      }else if(conversation.reused){
        ticket.update=()=>casebook.hit(index,caseKey);
        tracked=caseKey;
      }
    }
  }
  if(!options.signal?.aborted&&result.context?.topics?.length){
    const answer=maskQuestion(result.answer,memberNames)?.slice(0,650)||'';
    const text=result.counsel?.review?.draft||result.legalReview?.draft;
    const draft=text&&maskQuestion(text,memberNames)?.slice(0,480);
    const refs=result.counsel?.sources?.map(s=>s.id);
    const context=result.context;
    const continuation=last&&(!explicit||explicit.topics.every(t=>t==='당번'))&&(dutyIntent(q)==='decision'||sourceOnly||ruleGreeting(clean)||reviewIntent(q)||/^(그럼|그러면|이걸|좀더|더|조금|다시|문안|짧게|정중|공손)/.test(q))&&!taxTopic(q);
    const state={caseKey:tracked,topics:context.topics,facts:context.facts||[],lead:result.counsel?.lead,
      injury:injury.test(q)||onDuty.test(q)||injury.test(draft||'')||!!(continuation&&last.injury),
      historical:earlier(clean,options.now??Date.now())||!!(continuation&&last.historical)};
    if(!result.law&&!refs&&continuation&&context.topics[0]!=='당번'){
      state.topics=last.topics;state.facts=last.facts;state.lead=last.lead;
    }else if(!result.law&&!refs&&explicit&&context.topics[0]!=='종합소득세'){
      state.topics=explicit.topics;state.facts=[...new Set([...explicit.facts,...state.facts])].slice(0,8);
    }
    // Only repeat a fully screened explanation with pinned material. Never
    // share a draft, names, questions or model response between accounts.
    if(available&&refs?.length&&!result.law&&!result.counsel.review&&!text&&!clean.includes('[')&&
       answer===result.answer.replace(/\s+/g,' ').trim()&&!sourceOnly){
      state.repeat=structuredClone({...result,answer,context:{topics:context.topics,facts:context.facts||[]}});
    }
    const thread=remember(id,previous?.thread,{question:clean,answer,...(draft?{draft}:{}),...(refs?{refs}:{}),
      state:{...state,topics:[...state.topics],facts:[...state.facts],lead:state.lead&&structuredClone(state.lead)}});
    if(thread)context.thread=thread;
  }
  return result;
}

const clarifySource=injured=>({answer:injured?'아까 말씀하신 부상과 관련해서, 병가당번 기준을 볼까요, 조퇴 처리 기준을 볼까요?':'어떤 상황에 대한 수칙인지 한 가지만 알려주시면 해당 조항을 찾아볼게요.',context:{topics:[]}});
const priorEdition=()=>({answer:'그날은 제가 확인한 개정안의 시행일인 2027년 1월 1일 전이에요. 그때 적용된 공지와 근거 조항을 경기팀에 확인해 주세요.',context:{topics:[]}});
function earlier(q,now){
  const today=new Date(now+32400000).toISOString().slice(0,10);
  // Predicate endings like "시간이 달라?" are not the relative month 이달.
  const date=forecastDate(q.replace(/이\s*달(?=라|랐)/g,''),today);
  return /202[0-6]년|202[0-6][.\/-]|26년/.test(q)||
    (date?.length>=4&&date.slice(0,4)<EFFECTIVE.slice(0,4))||
    (today<EFFECTIVE&&/오늘|어제|지난|지금|현재|올해/.test(q));
}

async function answerTurn({index,question,previous,id,dir=home,local=false,now=Date.now(),notify=()=>{},signal,conversation,ticket,localPlan,casebook}){
  const q=question.normalize('NFKC').replace(/\s/g,'');
  const s=compact(q);
  const tax=taxTopic(s,previous);
  const greeting=conversation&&!tax&&/^(?:디디야?)?(?:안녕|안녕하세요|반가워|고마워요?|감사해요?|감사합니다|응|네|알겠어|알겠어요|너는누구야|네이름이뭐야)?$/.test(s)&&s&&ruleGreeting(question);
  if(greeting)return {answer:greeting,context:previous?{topics:previous.topics,facts:previous.facts}:{topics:['일반 상담'],facts:[]}};
  const terms=concepts(s);
  const independent=terms.some(t=>/^(?:손님|고객|연습|응대|저축|예산|면접|사과|정산|수익|매출|스윙|골프공|퍼팅|그린|에티켓|인사|위로|스트레스|갈등|긴장|응원|기름값|지출|보험료)$/.test(t));
  const prior=remembered(previous);
  const actor=previous?.facts?.includes('행위자 확인')&&/^(?:상대는|그사람은|그건)?(?:손님|고객|상사|동료|팀장|경기과)(?:분|님|이었|였|이야|이에요|예요|입니다|쪽|어|요|이|가)*$/.test(s);
  const legal=!tax&&conversation?legalTopic(actor?s+'성희롱':s,previous):undefined;
  const refers=/^(?:그럼|그러면|근데|아까|그|이거|이런|이때|저|위|방금|만약|예외|왜|더|다시|한번|좀|두바퀴|한바퀴|[123]부|겨울|여름|법적|안되|내가말한)|^(?:신청|취소|위반|처벌|가능|얼마|어떻게|언제|몇|시간|증빙|예시|근거|날짜|반대로|문안|증거)/.test(s);
  const sourceOnly=conversation?.sourceOnly;
  const intent=dutyIntent(s);
  const followCase=!!intent&&!!prior.topics.length&&!/새질문|다른질문|화제전환|별개로/.test(s)&&
    (!conversation||!independent||/당번|벌당|과실|잘못/.test(s))&&
    !tax&&(!conversation?.explicit||conversation.explicit.topics.every(t=>t==='당번'||prior.topics.includes(t)));
  const fresh=!followCase&&!sourceOnly&&(independent||conversation&&!refers&&!reviewIntent(s)&&s.length>11&&!/과실|내잘못|내탓|내말|내얘기|무조건|자동으로|면제|책임이/.test(s));
  let choice=tax&&!conversation?null:selectRules(index,question,fresh?undefined:previous);
  if(sourceOnly){
    choice=selectRules(index,previous?.lead?.id==='8.1'&&prior.facts.includes('근무시간')?'몇 시간이야?':'그럼',previous);
  }
  const historyHearing=prior.topics.includes('컴플레인')&&(intent==='decision'||/물어보|의견|소명|듣고|들어주|내말|제말|해명/.test(s))&&
    (!conversation?.explicit||conversation.explicit.topics.every(t=>['컴플레인','당번','벌당번'].includes(t)));
  if(historyHearing&&!/말고|아니고|다른질문/.test(s))choice=selectRules(index,'체인 최종 결정 '+question.replace(/벌당번?/g,''),previous);
  const historical=!!conversation&&(earlier(q,now)||(sourceOnly||followCase)&&previous?.historical);
  const unknownDuty=(intent==='decision'||intent==='hours')&&choice?.topics.every(t=>t==='당번');
  let accident=choice&&!historical&&accidentRule(choice.sections,[...choice.topics,...choice.facts]);
  const clarifyDuty=()=>({answer:intent==='hours'?'당번 종류에 따라 시간이 달라요. 순번 당번, 병가당번, 벌당번 중 어느 쪽인가요?':previous?.injury||injury.test(s)?
      '다치신 일과 관련해 병가당번인지 벌당번인지에 따라 기준이 달라요. 어느 쪽으로 안내받으셨어요?':
      '어떤 당번인지에 따라 적용할 수칙이 달라요. 병가당번인가요, 벌당번인가요?',
      context:{topics:['당번'],facts:choice.facts.slice(0,8)}});
  if(unknownDuty&&(historical||!conversation))return historical?priorEdition():clarifyDuty();
  const fixed=/고정시간표|고정시간/.test(q)&&choice?.topics.every(t=>['출근 보고','백대기'].includes(t));
  const law=conversation&&!tax&&!sourceOnly?(actor?legal:legalTopic(s,previous,choice)||legal):undefined;
  const issue=issueFor(law||[]);
  const legalOnly=issue&&!/수칙|개정안|내규|당번|벌당|조퇴|지각|병가|징계|대바|컴플레인/.test(s);
  if(legalOnly)choice=null;
  let first,process,limit=false;
  if(conversation){
    if(sourceOnly&&!conversation.history.length&&!historical)return clarifySource();
    if(sourceOnly&&historical)return priorEdition();
    const related=!legalOnly&&previous?.thread&&conversation.history.length&&!fresh?selectRules(index,'그럼',previous):undefined;
    const learned=conversation.caseKey&&!law&&!tax&&!historical&&
      casebook?.match(index,conversation.caseKey);
    const usable=learned&&!learned.review&&!choice?.review&&(!choice||choice.sections.some(x=>x.id===learned.id));
    const nextAction=learned?.review&&!choice?.review&&previous?.lead?.id===learned.id?
      selectRules(index,learned.review==='문의 문안'?'그럼 문의 문안 작성해줘':'그럼 준비 자료',previous):null;
    const input=packet({model,index,conversation,choice,prior:related,historical,fixed,tax,law,legalOnly});
    const personalData=/카트사진|사진보여|내순번|어제저장한|카트번호/.test(s)&&!/(?:규정|위반|벌당|규칙|증빙|수칙|근거)/.test(s);
    const travel=/갈때|가는데|걸리|걸려|도착까지/.test(s)&&intent==='hours';
    const switched=differentSubject(s)&&!tax&&!law&&(!conversation.explicit||travel||personalData||
      /수면|잤|통근|잠을|치료비|쉬는시간|휴게시간|식사시간|요양신청/.test(s));
    const personalDraft=/가족|부모님|남편|아내|친구|동료|손님|고객/.test(s)&&/(?:에게|한테|께).*(?:뭐라|말하|전하|보내|문자)/.test(s)&&!/(경기팀|경기과|프런트)/.test(s);
    const onlySchedule=choice?.topics.every(t=>['당번','병가당번','순번 당번','벌당번','3부반 당번'].includes(t));
    const lacksGrounds=onlySchedule&&!sourceOnly&&!choice.review&&(intent==='decision'||/꼭해야|반드시해야|과실|내책임|부과사유/.test(s));
    if(usable)input.lead=citation(index,learned)?.lead;
    if(nextAction?.sections.some(s=>s.id===learned.id))input.lead=previous.lead;
    if(unknownDuty||switched||conversation.unresolved||personalDraft||lacksGrounds)input.lead=undefined;
    if(input.manual&&!signal?.aborted)notify('lookup',input.lead);
    const request={...input,kind:'first',facts:[],taxKeys:tax?.keys};
    try{if(!conversation.lawSource&&!(redraw.test(s)&&choice))first=await consult(request,id,dir,notify,signal,ticket);}catch{/* Use the reviewed material below. */}
    limit=request.limit===true;
    if(law?.length===0&&first?.route==='legal'&&first.lawRefs?.length)first=undefined;
    if(issue&&first&&(first.route!=='legal'||!first.lawRefs?.some(k=>issue.keys.includes(k)&&k!=='status')||
      first.lawRefs.some(k=>!law.includes(k))))first=undefined;
    if(intent==='decision'&&first&&['rule','dialogue'].includes(first.route)){
      const reply=compact(first.answer);
      const hours=/순번당번|[0-9]+시간근무|첫팀.*막팀/.test(reply);
      const decision=/과실|면담|제외|면제|판단|경위|책임|예외|부과|사유|확정|결정/.test(reply);
      if(hours&&(!decision||unknownDuty)||accident?.draft&&first.route==='rule'&&
        (!first.sections.some(x=>x.id==='7.0')||!decision))first=undefined;
    }
    if(!first&&!historical&&!tax&&!law&&currentManual(index)){
      if(personalDraft)return {answer:'상대에게 어떤 내용을 전하고 싶으세요? 전달할 요점 한 가지만 알려주세요.',context:{topics:['일반 상담'],facts:[]}};
      if(conversation.unresolved)return {answer:conversation.unresolved,context:prior};
      if(lacksGrounds&&!unknownDuty&&!accident?.draft)return {
        answer:'당번 시간 조항만으로는 꼭 서야 하는지 판단하기 어려워요. 어떤 이유로 당번을 맡으라고 했나요?',
        context:{topics:choice.topics,facts:choice.facts}
      };
    }
    if(!first&&switched&&currentManual(index)){
      if(/쉬는시간|휴게시간/.test(s))return {answer:'당번 근무시간과 별도로 쉴 수 있는 시간은 이 조항에서 확인되지 않아요. 교대나 휴게 시간이 따로 정해져 있는지 경기팀에 확인해 보세요.',context:prior};
      const answer=/수면|잠을|잤|휴식/.test(s)?'근무시간과 실제 쉬거나 주무신 시간은 따로 봐야 해요. 언제부터 언제까지 쉬셨나요?':
        /치료비|요양신청|보험청구/.test(s)?'이 수칙으로는 치료비 청구처를 확인할 수 없어요. 사고 접수 기록과 함께 담당 부서에 청구 절차를 확인해 보세요.':
        '이 질문은 근무 수칙에서 확인하기 어려워요. 개인 기록이나 날씨는 일반 디디에서 확인할 수 있어요.';
      return {answer,context:{topics:[]}};
    }
    if(!first&&!historical&&!tax&&!law&&!sourceOnly&&currentManual(index)){
      if(nextAction?.sections.some(s=>s.id===learned.id)&&input.lead){
        choice=nextAction;
        conversation.reused=true;
      }
      if(usable&&input.lead){
        const reused=fromManual(index,learned,null,limit);
        if(reused){
          conversation.reused=true;
          return reused;
        }
      }
      if(!conversation.reused&&localPlan&&!signal?.aborted&&!existsSync(join(dir,'source-only'))&&!existsSync(join(dir,'local-off'))){
        const requestPlan=planRequest(question,prior.topics,conversation.history.at(-1)?.question);
        if(requestPlan){
          let proposal;
          try{proposal=await localPlan({uid:id,signal,...requestPlan});}catch{/* local-only, fail closed */}
          const plan=groundedPlan(s,prior.topics,proposal);
          if(plan?.entry&&!choice?.review){
            const matched=fromManual(index,plan.entry,notify,limit);
            if(matched){
              if(prior.topics.includes(plan.entry.topic)||plan.entry.topic==='병가당번'&&prior.topics.includes('병가'))
                matched.context.facts=['근무시간',...prior.facts.filter(x=>!['근무시간','문의 문안 요청'].includes(x))].slice(0,8);
              return matched;
            }
          }
          if(plan?.query){
            const revised=selectRules(index,plan.query,previous);
            if(revised&&(!choice?.review||revised.review===choice.review)&&(!choice||unknownDuty||choice.topics.every(t=>revised.topics.includes(t)||t==='당번'||t==='벌당번'))){
              choice={...revised,facts:[...new Set([...(choice?.facts||[]),...revised.facts])].slice(0,8)};
            }
          }
        }
      }
    }
    if(unknownDuty&&!first&&choice?.topics.every(t=>t==='당번'))return clarifyDuty();
    if(sourceOnly){
      // A request for the source of the last explanation cannot silently
      // change the subject. Don't show a mismatched preview or final card.
      if(choice&&first&&(first.route!=='rule'||!choice.sections.some(s=>s.id===first.sections[0]?.id)))first=undefined;
      if(!choice&&first?.sections?.length&&previous?.injury&&
        !first.sections.some(r=>r.lines.some(line=>/부상|사고|병가|응급|수술|진단서/.test(line))))first=undefined;
      if(!first&&!choice)return clarifySource(previous?.injury);
    }
    if(!first&&!choice&&!tax&&!law&&!historical&&conversation.unclearInjury)
      return {...clarifySource(true),context:{topics:['일반 상담'],facts:[]}};
    if(first?.outside)return outside();
    // Check default-vs-final decisions after generation, never as an intent gate.
    if(!historical){
      const decision=historyHearing||conversation.quoted?.lines.some(line=>/양쪽 말을 들.*최종 결정/.test(line));
      if(!first&&choice)accident=accidentRule(choice.sections,[...choice.topics,...choice.facts]);
      process=accident?.draft?accident:procedure(choice,decision?question+' 최종 결정':question);
    }
    if(first&&process?.hearing&&['rule','dialogue'].includes(first.route)&&!['문의 문안','준비 자료'].includes(first.review)&&
       (!first.sections.some(item=>item.id===process.section.id)||!responsive(first.answer,process)))first=undefined;
    if(first?.route==='dialogue')return {answer:first.answer,context:{topics:['일반 상담'],facts:terms.slice(0,8)}};
    if(first?.route==='tax')return taxReply(tax||taxTopic('종합소득세'),first);
    if(!first&&tax)choice=null;
    if(!first&&!tax&&!choice&&input.lead&&!differentSubject(s)){
      const item=input.sections.find(entry=>entry.id===input.lead.id);
      if(item)choice={topics:[cues.find(c=>c[0]===item.id)?.[1]||item.title.slice(0,24)],facts:[],sections:[item]};
    }
    if(first?.sections.length){
      const topics=first.sections.map(r=>cues.find(c=>c[0]===r.id&&c[1]!=='당번'&&choice?.topics.includes(c[1]))?.[1]||
        cues.find(c=>c[0]===r.id)?.[1]||r.title.slice(0,24)).slice(0,6);
      choice={topics,sections:first.sections,facts:choice?.facts||[],review:first.review};
      if(!choice.review&&first.draft)choice.review='문의 문안';
    }else if(first?.route==='legal'&&first.explicitRefs)choice=null;
    if(historical)choice=null;
  }
  if(conversation&&(first?first.route==='legal':law&&(issue||!process||choice?.review==='법적 쟁점'))){
    const ids=issue?law:first?.lawRefs??law??[];
    const opening=first?.review||(!/어디|누구한테|창구/.test(s)?reviewIntent(s):undefined);
    const result=first;
    const advice=legalResult(ids,result,choice,opening,conversation.lawSource?'원문':s);
    const clarifyActor=!ids.length&&/성희롱|성추행/.test(s);
    const ctx={topics:choice?.topics||['법률 상담'],facts:['법적 쟁점',...(clarifyActor?['행위자 확인']:[]),...ids,...(choice?.facts||[])].slice(0,8)};
    const response={answer:advice.answer,context:ctx,law:advice.law};
    if(!choice){
      response.legalReview=advice.card;
      return response;
    }
    const review=buildReview({...choice,review:'법적 쟁점'}).card;
    response.counsel={engine:result?'상담':'수칙 조회',note:(limit?'오늘 상담 한도를 다 써서 보관한 수칙으로 안내했어요. ':'')+editionNote,labels:ctx.topics,
      sources:choice.sections.map(r=>({...r,fingerprint:index.hashes[r.page-1].slice(0,12)})),
      review:{...review,legal:'',open:opening,records:[...new Set([...advice.card.records,...review.records])].slice(0,9),
        draft:result?.draft||(issue?advice.card.draft:review.draft)}};
    return response;
  }
  if(!conversation&&!earlier(q,now))process=accident?.draft?accident:procedure(choice,question);
  if(!first&&process&&choice){
    choice={...choice,sections:[process.section],topics:choice.topics.filter(t=>cues.some(c=>c[0]===process.section.id&&c[1]===t))};
    if(!choice.topics.length)choice.topics=[process.section.title.slice(0,24)];
  }
  const basic=!first&&!choice&&!tax&&ruleGreeting(question);
  if(basic){
    const memory=conversation&&previous?.facts?.includes('법적 쟁점')?
      {topics:prior.topics.length?prior.topics:['법률 상담'],facts:['법적 쟁점',...authorities(previous.facts).map(r=>r.id),...prior.facts].slice(0,8)}:
      previous?.topics?.[0]==='종합소득세'?{topics:['종합소득세'],facts:taxContext(previous)}:
      previous?.topics?.[0]==='일반 상담'?{topics:['일반 상담'],facts:recentFacts(previous)}:prior;
    return {answer:basic,context:memory};
  }
  if(!conversation&&!tax&&/배치휴무|순번밖|대바넘김|넘겨준날/.test(q))return {answer:'배치에서 빠진 날과 직접 신청한 휴무는 구분해야 해요. 이 개정안만으로는 그날의 처리 결과를 확인할 수 없어요. 본배치와 대바 기록을 함께 확인해 주세요.',context:{topics:[]}};
  if(!choice){
    const intent=independent?undefined:reviewIntent(s);
    const follow=previous?.topics?.[0]==='일반 상담'&&/^(?:그|아까|방금|좀|다시|더|그러|예를|조금|짧|이번엔|다른|예시|정중하게|쉽게|부드럽게)/.test(s);
    const task=tax||{kind:'dialogue',topics:['일반 상담'],facts:terms.slice(0,8),sections:[]};
    task.concepts=terms;
    task.previous=tax?taxContext(previous):follow?recentFacts(previous):[];
    const context={topics:task.topics,facts:[...new Set([...task.facts,...task.previous])].slice(0,8)};
    let reply;
    if(!local&&!conversation&&(task.concepts.length||task.previous.length||tax)&&!task.keys?.includes('example')){
      try{reply=await consult(task,id,dir,notify,signal,ticket);}catch{/* No sensitive logging. */}
    }
    if(reply?.outside)return outside();
    if(tax)return taxReply(tax,reply);
    if(reply)return {answer:reply.answer,context};
    if(historical)return priorEdition();
    if(limit&&!intent)return {answer:'오늘 추가 상담 한도에 도달했어요. 수칙은 계속 찾아볼 수 있지만, 이 질문에 맞는 근거는 찾지 못했어요. 어떤 상황에서 생긴 일인가요?',context};
    const answer=intent==='법적 쟁점'?(/캐디|노무제공|근로자성/.test(q)?scopeNote:'관련 법령을 직접 확인하지 못해서 지금은 단정하기 어려워요.')+'\n어떤 조치를 받으셨나요?':
      intent?'불이익이 걱정되시는군요. 어떤 일이 있었는지 한 가지만 말씀해 주시면 확인할 수칙과 대응 방법을 정리해 드릴게요.':
      /수익|수입|정산|사진|순번|날씨/.test(s)?'내 기록을 직접 보려면 위에서 일반 디디로 바꿔 주세요. 정산이나 배치표를 확인할 수 있어요.':
      (terms.length||conversation)?'지금은 이 질문을 충분히 살펴보지 못했어요. 잠시 뒤에 다시 물어봐 주세요.':'제가 질문의 뜻을 놓쳤어요. 어떤 점이 가장 궁금하세요?';
    return {answer,context};
  }
  const today=new Date(now+32400000).toISOString().slice(0,10);
  const before=earlier(q,now);
  if(before)return priorEdition();
  if(!conversation)notify('lookup');
  const {sections,topics,facts}=choice;
  let result=first;
  if(!conversation&&!local&&!fixed&&!redraw.test(s)&&!['준비 자료','문의 문안'].includes(choice.review)){
    try{result=await consult(choice,id,dir,notify,signal,ticket);}catch{/* Never log questions, credentials or provider errors. */}
  }
  if(result?.outside)return outside();
  if(fixed&&(!result||/\d+\s*분/.test(result.answer)))return {answer:'고정 시간표가 있는 날은 일반 근무 시간으로 계산하면 달라질 수 있어요. 그날 배치표에 적힌 출석 확인 시간을 먼저 확인해 주세요.',context:{topics,facts:facts.slice(0,8)}};
  const review=choice.review?buildReview(choice,result?.answer):null;
  const visual=ruleGraphic(choice,index,q);
  const cited=review?sections:result?.sources||sections;
  const all=new Map([...cited,...(visual?.support||[])].map(s=>[s.id,s]));
  const sources=[...all.values()].map(s=>({...s,fingerprint:index.hashes[s.page-1].slice(0,12)}));
  const simpleView=plainRule.test(q);
  const customDraft=first?.draft||(!result&&process?.draft);
  if(customDraft&&review)review.card.draft=customDraft;
  const processAnswer=!result&&process&&!['문의 문안','준비 자료'].includes(choice.review)?process.answer:undefined;
  const message=first?.answer||processAnswer||review?.answer||result?.answer||visual?.summary||ruleSummary(choice,question);
  const continuing=topics.some(t=>prior.topics.includes(t));
  const answer=today<EFFECTIVE&&!conversation&&!review&&!continuing?'2027년 개정안을 같이 볼게요.\n'+message:message;
  return {answer,context:{topics,facts:facts.slice(0,8)},counsel:{
    engine:result?'상담':'수칙 조회',note:(limit?'오늘 상담 한도를 다 써서 보관한 수칙으로 안내했어요. ':'')+editionNote,
    labels:[...topics,...facts].slice(0,8),sources,...(visual&&!simpleView?{graphic:visual.graphic}:{}),
    ...(review?{review:simpleView?{...review.card,comparison:null}:review.card}:{})
  }};
}
