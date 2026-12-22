import {authorities,baseKeys} from './didi-legal.mjs';
import {taxChoices} from './didi-tax-guide.mjs';
import {completeHandbook,manualIntent,manualLimit,ruleLead} from './didi-manual.mjs';
import {scopeInstruction} from './didi-conversation.mjs';

// A single generation owns both intent selection and the answer. Retrieval can
// offer passages but cannot select a response type or prewrite the answer.
const instructions=[
 '캐디 총무의 작은 골프공 디디야. 한국어 해요체로 옆에서 함께 고민하듯 답해. 이름·모델·작동 상태를 소개하지 마.',
 '우선 이번 질문에서 상대가 확인하고 싶은 결론과 걱정하는 조건을 파악해. 단어의 정의는 뜻을 물을 때만 말해. 앞선 답을 반박하거나 조건을 바꾼 경우 그 차이에 바로 답해. 첫 문장에 결론을 두고 근거, 필요하면 실제로 할 수 있는 다음 행동을 붙여. 보통 2~4문장. 질문이 충분하면 되묻지 마.',
 '사용자가 전제한 숫자와 단위를 근거와 대조해. 원칙과 자동 확정, 과실이 없다는 주장과 면제, 자격과 실제 승인 여부를 구별해. 당사자 의견을 듣거나 따로 판단하는 절차가 있으면 반드시 설명해. 명시되지 않은 면제나 처분을 보장하지 마.',
 '네가 답변 방식을 정해. rule은 sections의 해당 조항만 인용하고 숫자와 단위를 그대로 써. 2027년 개정안임을 구분해. legal은 law 범위에서만 계약과 실제 지휘 등 판단 조건을 안내해. 적법성, 승소, 근로자 여부를 확정하지 마. tax는 tax 자료로만 설명해. 법률과 세금은 번호·수치·기한을 만들지 마. dialogue는 일상 대화, 응대 조언, 자료 부족 시 확인 방법 등에 써. 개인 기록·실시간 조회나 실제 처리를 꾸미지 마.',
 'JSON 객체 하나만 줘. {"route":"rule|legal|tax|dialogue","answer":"바로 읽을 답","refs":["사용한 sections의 id"],"lawRefs":["사용한 law의 id"],"action":"reply|draft|evidence|review","draft":"문안을 원할 때 실제로 보낼 정중한 문장"} 빈 배열은 생략 가능. rule은 refs 필수. 무관한 자료는 무시해. 링크와 마크다운은 쓰지 마.',
 scopeInstruction
].join('\n');

const compact=s=>s.replace(/[^\p{L}\p{N}]/gu,'');
// Document names describe the search scope, never the subject of a clause.
const general=/^(근무|근무수칙|수칙|규정|규칙|지침|내규|매뉴얼|메뉴얼|조항|원문|관련|근거|내용|어떻게|어디|나와있어|확인|경위|자료|진료|경우|신청|사용|따라|경기팀|경기과|캐디|상황|해당|처리|문안|기준|필요|정리|영수증|어떻게하더라|그거|이거|하더라|그게|그건|하는지|어땠지)$/;
function retrieve(index,question,selected,prior){
  const sections=new Map();
  for(const item of [...selected,...prior])if(!sections.has(item.id))sections.set(item.id,item);
  // Search the document itself, including clauses absent from the topic dictionary.
  const words=new Set((question.match(/[가-힣]{2,}/g)||[]).map(w=>w.replace(/(?:으로|에서|에게|으로는|이랑|까지|인데|이라면|하면|에는|이라는데|라는|이나|에도|은|는|을|를|이|가|도|에|로|만)$/,'')).filter(w=>w.length>1&&!general.test(w)));
  const ranked=[];
  for(const [i,c] of index.chapters.entries())for(const [j,item] of c.sections.entries()){
    const id=i+'.'+j;
    if(!item?.title)continue;
    const lines=item.lines.map(x=>Array.isArray(x)?x.join(' | '):x);
    ranked.push({title:compact(item.title),body:lines.join(' '),score:0,item:{id,page:item.page,title:item.title,lines}});
  }
  for(const word of words){
    const matches=ranked.filter(r=>r.title.includes(word)||r.body.includes(word));
    // A term appearing throughout the handbook does not distinguish articles.
    for(const r of matches)r.score+=r.title.includes(word)?5:matches.length<=2?3:matches.length<=4?1:0;
  }
  for(const r of ranked.sort((a,b)=>b.score-a.score)){
    if(sections.size>=Math.max(selected.length+1,3))break;
    if(r.score>=3&&!sections.has(r.item.id))sections.set(r.item.id,r.item);
  }
  return [...sections.values()].slice(0,7);
}

export function packet({index,conversation,choice,prior,historical,fixed,tax,law,model,legalOnly}){
  const {question,history}=conversation;
  const candidates=legalOnly||historical||tax&&!choice?[]:conversation.sourceOnly?(choice?.sections||[]):conversation.unclearInjury?[]:retrieve(index,question,choice?.sections||[],tax?[]:prior?.sections||[]);
  const manual=!legalOnly&&!historical&&(conversation.sourceOnly||conversation.unclearInjury||manualIntent({question,history,choice,prior,historical,tax,law,sections:candidates}));
  const handbook=manual?completeHandbook(index):[];
  const focus=manual?candidates.map(s=>s.id):[];
  const payload={...(manual?{edition:'2027년 1월 1일 시행으로 적힌 개정안 · 대조 중인 전사본',sections:handbook,focus}: {sections:[]}),
    question,history:[...history],law:[],tax:[]};
  if(manual&&conversation.quoted)payload.previousCitation={id:conversation.quoted.id,lines:conversation.quoted.lines};
  let system=instructions;
  if(manual)system='먼저 sections에 제공된 근무 수칙 매뉴얼 전체를 읽고 질문에 적용되는 본문과 예외, 결정 절차를 대조해. focus는 앱의 검색 후보일 뿐이야. 더 맞는 조항을 직접 선택해. 수칙과 관련된 답은 rule 또는 legal로, 실제 근거 id를 refs에 가장 중요한 순서로 넣어. 관련 근거가 없으면 수칙에서 확인할 수 없다고 말하고 추측하지 마. 사내 규정과 법률은 구분해. 페이지와 시행일은 앱이 표시하므로 반복하지 마. 잘못된 수치를 바로잡을 때는 수칙에 실제로 적힌 수치만 말해. 앱이 수칙 원문을 먼저 보여 주니 그 문구를 반복하지 말고 사용자 상황에서 의미하는 바와 다음 행동을 설명해.\n'+system;
  if(conversation.sourceOnly)system+='\n직전 상담의 근거를 묻는 후속 질문이야. history의 사용자 질문과 직전 답변, 문안을 이어서 같은 사안에 해당하는 수칙과 예외만 확인해. previousCitation은 직전에 보여 준 원문이야. 문안은 작성 예시이므로 그 내용을 새로운 사실로 확정하지 마. 문서 이름을 새 상담 주제로 해석하지 마. 쟁점이 모호하면 필요한 한 가지만 물어봐.';
  if(law)system+='\n법률 쟁점은 legal로 답하고 질문에 직접 맞는 law 근거만 골라. 사건 시점과 적용 요건이 불분명하면 필요한 자료와 확인 질문을 줘. 자료가 없으면 법적 결론을 만들지 마. 근무 수칙과 법의 판단 기준을 분리해.';
  if(historical)system+='\n시행 전 사건이므로 개정안이나 대화 중의 조항을 적용하지 말고 당시 공지를 확인하도록 안내해.';
  if(fixed)system+='\n고정 시간표는 일반 보고 시간으로 계산하지 말고 그날의 출석 확인 시간을 안내해.';
  const encode=()=>JSON.stringify({model,max_tokens:1250,system,messages:[{role:'user',content:JSON.stringify(payload)}]});
  const full=()=>Buffer.byteLength(encode())>(manual?manualLimit:11500);
  while(full()&&payload.history.length>1)payload.history.shift();
  if(full()&&payload.history.length){
    const last=payload.history[0];
    payload.history=[{question:last.question.slice(0,250),answer:last.answer.slice(0,140),draft:last.draft?.slice(0,120)}];
    if(full())payload.history=[];
  }
  function add(field,item,essential=false){
    payload[field].push(item);
    while(essential&&full()&&payload.history.length>1)payload.history.shift();
    if(essential&&full()&&payload.history.length){
      const last=payload.history.at(-1);
      payload.history=[{question:last.question.slice(0,250),answer:last.answer.slice(0,140)}];
    }
    if(full())payload[field].pop();
  }
  const laws=authorities([...new Set([...(law||[]),...baseKeys])]).map(({id,label,note})=>({id,label,note}));
  const taxes=taxChoices();
  if(tax)for(const t of taxes)add('tax',t,true);
  if(law)for(const l of laws.filter(l=>law.includes(l.id)))add('law',l,true);
  if(!tax&&!manual&&!law)for(const t of taxes)add('tax',t);
  if(!tax&&!law&&!manual)for(const l of laws)if(!law?.includes(l.id))add('law',l);
  const lead=manual?(conversation.quoted||ruleLead(candidates.slice(0,choice?.sections.length||1),question,[...(choice?.topics||[]),...(choice?.facts||[])])):undefined;
  return {body:encode(),manual,lead,...payload};
}

// Read the model's decision only after generation. It can use only sources
// actually present in the budgeted request, and cannot invent an action.
export function decision(result,task,validate){
  if(result?.outside===true)return {outside:true};
  if(!result||typeof result.answer!=='string')return;
  const route=result.route??(result.lawRefs?'legal':result.refs?.length?'rule':'dialogue');
  const refs=result.refs??[];
  if(!Array.isArray(refs)||refs.length>6||refs.some(id=>!task.sections.some(s=>s.id===id)))return;
  const sections=[...new Set(refs)].map(id=>task.sections.find(s=>s.id===id));
  const review=new Map([['draft','문의 문안'],['evidence','준비 자료'],['review','공정성 검토']]).get(result.action);
  let checked;
  if(route==='rule'){
    if(!task.manual||!sections.length||/근로기준법|판례|민법|세율|법률상/.test(result.answer))return;
    const criteria={sections,question:task.question,topics:sections.some(s=>s.id==='4.1')?['찾근']:[]};
    checked=validate(result,criteria);
    if(checked&&result.draft)checked.draft=validate({answer:result.draft,refs},criteria)?.answer;
  }else if(route==='legal'){
    if(task.manual&&task.lead&&!sections.length&&result.route==='legal')return;
    checked=validate({...result,lawRefs:result.lawRefs??[]},{kind:'legal',law:task.law});
  }else if(route==='tax'&&task.tax.length){
    checked=validate(result,{kind:'tax',keys:task.taxKeys||[]});
  }else if(route==='dialogue'){
    if(task.manual&&/(수칙|규정|규칙|개정안|벌당|경고|[0-9]+(?:일|회|분|명))/.test(result.answer)&&!/근거가 없|확인할 수 없|찾지 못|명시되어 있지|확인되지 않/.test(result.answer))return;
    if(/근로기준법|법원 판결|민법 제|대법원|승소|무효입니다/.test(result.answer))return;
    checked=validate(result,{kind:'dialogue'});
  }
  if(checked)return {...checked,route,sections,review,explicitRefs:Array.isArray(result.refs)};
}
