// Learn where to offer a repair, or which same-day task to offer next.
// No arbitrary text is retained, parsed from an answer or executed. The
// question for a button is built anew from app phrases and THIS turn's date.
import {lessons} from './didi-evidence.mjs';
import {periodOf,validPeriod} from './didi-dates.mjs';
import {kst} from './didi-ai.mjs';

const known=id=>Object.hasOwn(lessons,id);
const duty=['work','prepare','leave','find_days','save_days','weather'];
const weather=['weather','gear','rain','prepare','leave'];
const photo=['number','carts','clubs','compare','journal'];
const money=['pay','net','costs','pdf','monthly'];
const allowed={duty,forecast:weather,photos:photo,money,history:['journal','number','work'],general:['work','weather','prepare']};
const byDay=['work','weather','gear','rain','leave','prepare'];
const archive=['journal','pay','net','costs','carts','clubs','compare','number'];
const special=['find_days','save_days','monthly'];
const explicit=/^(?:디디야?)?(?:그게|그런게|그건|응그게|아그게|내말은|내가말한건)?(?:아니(?:야|요|고|라|라니까|에요)?(?!면)|잘못알아|잘못이해|말한건|다른뜻)|말한거야|말한거예요|뜻이었어|뜻이었어요/;
const stop=/명단|신청자|아프|병원|병가|개인사정|메모|대바|가족|수술|건강|몸살|우울|등록해|수정해|공유해|전송|신청해|취소해|삭제|잊어|그만|초기화|기억하지마/;
const point=/그날|같은날|그때|해당일/;
const validDate=d=>validPeriod(d)&&d.length===10;
function categoryOf(q,initial,category){
  if(['find_days','save_days'].includes(initial))return 'duty';
  if(initial==='monthly')return 'money';
  if(initial==='unknown'){
    // Coarse, reviewed meaning labels only. No hashes, substrings or word
    // vectors from a question are stored. A wholly ungrounded guess is local.
    if(/하늘|바깥|밖에|바람|추위|더위|나들이|쌀쌀|햇살|장갑|겉옷/.test(q))return 'forecast';
    if(/손에|실속|벌이|남는돈|통장|나간돈|쓴돈/.test(q))return 'money';
    if(/골프백|라운드전|라운드후|앨범|찍어|찍었/.test(q))return 'photos';
    if(/쉴|쉬고|쉬면|근무|순서|순번|출근|비우|여유|차례/.test(q))return 'duty';
  }
  return category(q,initial);
}
const topic={duty:'off',forecast:'weather',photos:'photo',money:'money',history:'notes',general:'other'};
const timeName=iso=>Number(iso.slice(5,7))+'월'+(iso.length===10?' '+Number(iso.slice(8))+'일':'');
function note(session,evidence,key,choice,offered=''){
  if(!key||!known(choice)&&choice!=='none'||choice===offered)return;
  const prior=session.get(key);
  const count=prior?.choice===choice?prior.count+1:1;
  if(session.size>=20&&!session.has(key))session.delete(session.keys().next().value);
  session.set(key,{choice,count});
  try{evidence?.learn(key,choice,offered);}catch{/* local only */}
}
function suggest(session,evidence,key){
  if(!key)return;
  const own=session.get(key);
  if(own)return known(own.choice)&&(key.startsWith('repair/')||own.count>=2)?own.choice:undefined;
  try{return evidence?.hint(key)?.choice;}catch{}
}
function safeOptions(family,scope,initial,when,today){
  return allowed[family].filter(id=>{
    if(id===initial)return false;
    if(special.includes(id))return scope!=='day'&&(id!=='monthly'||scope!=='month');
    if(scope==='span'||scope==='month'&&!money.includes(id))return false;
    if(scope==='day'&&(id==='pdf'||when<today&&byDay.includes(id)||when>today&&archive.includes(id)))return false;
    return true;
  });
}
const toQuestion=(id,iso,paths)=>(validPeriod(iso)&&!special.includes(id)?iso+' ':'')+paths[id][1];
const repeatable=(out,id)=>known(id)&&!out.uncertain&&!out.lookup&&!out.context?.awaiting&&
  !out.context?.guidance&&!out.context?.social&&!out.capabilities&&!out.context?.objective?.includes('timeoff')&&
  out.agent?.operation!=='multi_period'&&(!out.context?.ids||out.context.ids.length<=1||id==='prepare');

// Called only in a real member's chat after authorization and safety checks.
// The short-lived personal object belongs to the server's conversation room.
export function createPractice({target,paths,category,form}){
  return function participate({state,adaptation,now,question,reconsider}){
    const local=state.personal;
    if(!local||process.env.DIDI_PRACTICE_OFF==='1'||process.env.DIDI_ADAPTIVE_OFF==='1')return;
    const evidence=adaptation.evidence;
    const session=local.lessons??=new Map();
    const prev=local.lastLesson?.until>now?local.lastLesson:null;
    // Consume at most the immediately preceding turn, including when a style
    // change, greeting or app command bypasses the normal response path.
    delete local.lastLesson;
    const q=question.normalize('NFKC').replace(/[\s!?,.~…]/g,'').toLowerCase();
    const corrected=explicit.test(q);
    const decline=/^(?:아니|아니요|아니야|그거아니야|그뜻아니야|틀렸어|그게아니야|다른뜻이야)$/.test(q);
    if(stop.test(q)||reconsider||state.expired)return;
    const today=kst(now);
    const compact=question.replace(/\s/g,'');
    const period=periodOf(compact,today);
    // A correction of a missed question often omits its day ("아니, 날씨").
    // Carry only an unambiguous calendar reference from this server room.
    // Never rescue a malformed or newly supplied date with an old one.
    const carry=prev?.unresolved&&corrected&&!decline&&validPeriod(prev.iso)&&
      (period===undefined||point.test(q)&&periodOf(compact,today,prev.iso)===prev.iso)&&
      !/지난|다음|이번주|요즘|최근|주말|평일|요일|다른날|어느날|언제|부터|까지|그전|아까|취소|신청|저장|변경/.test(q)
      ?prev.iso+' '+question:null;
    const yes=/^(응|네|맞아|그래|맞아요|응맞아|그래줘|그거야|그거맞아)$/.test(q);
    // A bare yes is never consent for photos, money, time off or an action.
    const confirmed=yes&&prev?.confirm&&['work','weather'].includes(prev.confirm)&&validDate(prev.iso)
      ?toQuestion(prev.confirm,prev.iso,paths):null;
    if(decline&&prev?.offered)note(session,evidence,prev.applied,'none',prev.offered);
    return {confirmed,carry,
      finish(out){
        if(!out?.answer||out.capabilities||out.context?.social||out.context?.awaiting||out.context?.objective==='timeoff'||
           out.context?.guidance||out.agent?.operation==='multi_period'||out.agent?.operation==='candidate'||decline||yes)return out;
        const initial=out.lookup?'unknown':target(out);
        if(initial!=='unknown'&&!known(initial))return out;
        const current=out.context?.period||out.context?.iso;
        const iso=validPeriod(current)?current:validPeriod(period)?period:undefined;
        const family=categoryOf(q,initial,category),shape=form(q);
        const scope=iso?.length===10?'day':iso?.length===7?'month':
          /이번주|다음주|주말|앞으로|기간|언제|평일/.test(q)||special.includes(initial)?'span':'open';
        const key=['repair',family,shape,scope,initial].join('/');
        const choices=safeOptions(family,scope,initial,iso,today);
        const concrete=repeatable(out,initial);
        const linked=prev&&validDate(iso)&&prev.iso===iso;
        if(prev&&concrete&&!state.lastPrompt){
          if(corrected&&prev.choices.includes(initial)&&(!prev.iso||prev.iso===iso)){
            note(session,evidence,prev.key,initial,prev.applied===prev.key?prev.offered:'');
            adaptation.issue('correction',topic[prev.family]);
          }else if(!corrected&&linked&&point.test(q)&&prev.nextOptions.includes(initial)){
            // Suggestions are rendered with an explicit date, never this
            // anaphoric form. Do not train on accepting our own recommendation.
            note(session,evidence,prev.next,initial,prev.applied===prev.next?prev.offered:'');
          }
        }
        if(corrected)return out;
        const nextOptions=concrete&&validDate(iso)?(byDay.includes(initial)?byDay:archive.includes(initial)?archive:[])
          .filter(id=>id!==initial):[];
        const next=nextOptions.length?['next',family,shape,scope,initial].join('/'):undefined;
        const pending={key,iso,choices,family,next,nextOptions,unresolved:!!out.lookup,until:now+5*60000};
        local.lastLesson=pending;
        if(out.lookup&&!state.active?.thread){
          state.keep=true;
          out={...out,context:{intent:'help'}};
        }
        // Do not override a deliberate evaluation, an open question, an
        // explicitly chosen action or a user's correction of this turn.
        if(out.followups?.some(f=>f.label.startsWith('혹시 '))||state.picks.length||state.choices?.length||out.report)return out;
        let id=suggest(session,evidence,key),applied=key;
        if(!choices.includes(id)){
          id=suggest(session,evidence,next);applied=next;
          if(!nextOptions.includes(id))return out;
        }
        const prompt=toQuestion(id,iso,paths);
        const label=lessons[id],when=validPeriod(iso)&&iso.length>=7?timeName(iso)+' ':'';
        const lookup=out.lookup===true;
        const confirm=lookup&&['weather','work'].includes(id)&&validDate(iso)&&!out.choices?.length;
        Object.assign(pending,{offered:id,applied,confirm:confirm?id:undefined});
        const extra=(out.followups||[]).filter(f=>f.question!==prompt&&f.label!==label&&
          !(applied===next&&id==='pay'&&f.label==='수익 확인'));
        return {...out,...lookup?{recovery:true,answer:confirm?'혹시 '+when+label+(id==='work'?'을':'를')+' 살펴볼까요?':
          '혹시 '+when+label+' 말씀이세요? 맞으면 아래에서 골라 주세요.'}:{},
          followups:[{label:(applied===next?'같은 날 ':'혹시 ')+label+(applied===next?'':'?'),question:prompt},...extra].slice(0,5)};
      }};
  };
}
