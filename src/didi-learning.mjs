// Feedback learns preferences between reviewed tools. It cannot write a rule,
// a prompt or an answer. Only a one-use, member-bound ticket is sent back.
// The date lives in memory for a correction, never in the feedback table.
import {randomUUID} from 'node:crypto';
import {validPeriod} from './didi-dates.mjs';
import {catalog} from './didi-catalog.mjs';
import {createAdaptiveStore} from './didi-adaptive.mjs';
import {createPractice} from './didi-practice.mjs';
const paths={
  find_days:['휴무 쓸 날','휴무를 쓰면 좋을 날을 골라줘'],save_days:['휴무 아낄 날','휴무를 아낄 날을 찾아줘'],
  monthly:['두 달 정산 비교','지난달과 이번 달 순수익을 비교해 줘'],
  work:['근무 순번','내 근무 순번 알려줘'],timeoff:['휴무 신청 판단','휴무 신청을 하면 좋을까?'],
  leave:['출발 시간','출발 시간 알려줘'],weather:['날씨','골프장 날씨 알려줘'],
  prepare:['출근 준비','출근 준비 어떻게 할까?'],gear:['옷차림','옷차림 알려줘'],
  rain:['우산 여부','우산 챙길까?'],duty:['당번','당번 알려줘'],journal:['근무일지','근무일지 알려줘'],
  check:['반납 점검','반납 점검 상태 알려줘'],memo:['내 메모','일지 메모 알려줘'],
  number:['카트 번호','내 카트 번호 알려줘'],compare:['전후 사진 비교','카트와 클럽 전후 사진 비교'],
  carts:['카트 사진','카트 사진 보여줘'],clubs:['클럽 사진','클럽 사진 보여줘'],
  pay:['총수입','수익 알려줘'],net:['순수익','순수익 알려줘'],costs:['지출','지출 내역 알려줘'],
  pdf:['수익 PDF','수익 PDF 뽑아줘'],goal:['목표 달성률','목표 달성률 알려줘'],
  review:['월 정산 점검','수입 목표 달성할 수 있을까?'],breakdown:['부별 캐디피','부별 캐디피 보여줘'],
  mileage:['운행 거리','운행 거리 알려줘']
};
const groups={
  duty:['timeoff','work','prepare','leave','weather','duty','journal'],
  forecast:['weather','prepare','gear','rain','leave','timeoff'],
  photos:['compare','carts','clubs','number','check','journal'],
  history:['journal','memo','check','mileage','duty','work'],
  money:['net','pdf','pay','costs','review','goal','breakdown'],
  general:['work','timeoff','compare','pay']
};
const form=s=>/할까|좋을|할지|될까|괜찮|해야|이득|어떻게|어때|필요|나을|낫나|고민/.test(s)?'decide':
  /문서|서류|뽑|증빙|인쇄|pdf/.test(s)?'document':/언제|몇시|시간/.test(s)?'time':
  /이유|왜|근거/.test(s)?'explain':/비교|차이|전후|나란히/.test(s)?'compare':'read';
function category(s,chosen) {
  if(/쉬어|쉬는|휴무|휴가|신청|출근|배치|근무순|일할/.test(s))return 'duty';
  if(/날씨|기온|예보|옷차림|준비물|우산|날이|추울/.test(s))return 'forecast';
  if(/카트|사진|클럽|골프채|인수|반납|촬영/.test(s))return 'photos';
  if(/목표|수익|수입|금액|지출|식비|캐디피|정산|돈|급여/.test(s))return 'money';
  if(/일지|당번|거리|메모|몇일|며칠/.test(s))return 'history';
  return Object.keys(groups).find(k=>groups[k].includes(chosen))||'general';
}
function target(result) {
  if(['find_days','save_days','monthly','income_target','candidate','multi_period'].includes(result.agent?.operation))return result.agent.operation;
  const c=result.context;
  if(c?.objective&&Object.hasOwn(paths,c.objective))return c.objective;
  if(result.report)return 'pdf';
  if(c?.intent==='photos'||c?.ids?.includes('gallery')){
    if(c.compare||c.subjects?.length===2)return 'compare';
    if(c.numbers&&!c.subjects?.length)return 'number';
    return (c.kind||c.subjects?.[0])==='club'?'clubs':'carts';
  }
  if(c?.intent==='ledger'||c?.ids?.includes('pay'))return c.options?.exp?'net':'pay';
  const id=c?.intent==='bundle'?c.ids?.[0]:c?.intent;
  return Object.hasOwn(paths,id)?id:({both:'work',ahead:'work',gap:'work',why:'work',wind:'weather'})[id];
}
const enabled=new Set(catalog.map(t=>t.id));
const alternatives={
  find_days:['save_days','work','weather'],save_days:['find_days','work','weather'],
  candidate:['find_days','save_days'],monthly:['net','pay','costs','pdf'],
  income_target:['goal','pay','net','monthly'],
  multi_period:['journal','compare','pay','prepare']
};
const participate=createPractice({target,paths,category,form});
const ttl=15*60000,retention=90*86400000;
export function createLearning({db,clock=Date.now}) {
  let initialized=false;
  const pending=new Map();
  function storage(){
    const d=db();
    if(!initialized){
      d.exec('CREATE TABLE IF NOT EXISTS didi_preferences (member INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, family TEXT NOT NULL, form TEXT NOT NULL, initial TEXT NOT NULL, choice TEXT NOT NULL, stamp INTEGER NOT NULL, PRIMARY KEY(member,family,form,initial))');
      d.exec('CREATE INDEX IF NOT EXISTS didi_choice_lookup ON didi_preferences(family,form,initial,stamp)');
      initialized=true;
    }
    return d;
  }
  let nextCleanup=0;
  const adaptive=createAdaptiveStore({storage,clock});
  function cleanup(now) {
    for(const [key,row] of pending)if(row.expire<=now)pending.delete(key);
    if(now>=nextCleanup){
      storage().prepare('DELETE FROM didi_preferences WHERE stamp<?').run(now-retention);
      nextCleanup=now+86400000;
    }
  }
  function offer(uid,question,result) {
    if(!Number.isSafeInteger(uid)||uid<1||!result?.answer)return result;
    const initial=target(result)||(result.lookup?'unknown':'');
    if(!initial||typeof initial!=='string')return result;
    const clean=question.toLowerCase().replace(/\s/g,'');
    const compact=Object.hasOwn(alternatives,initial);
    if(compact&&process.env.DIDI_PRACTICE_OFF==='1')return result;
    const family=compact?(['monthly','income_target'].includes(initial)?'money':initial==='multi_period'?'general':'duty'):category(clean,initial),shape=form(clean);
    const ids=compact?[...alternatives[initial]]:groups[family].filter(k=>k!==initial&&enabled.has(k));
    const c=result.context;
    const period=compact?'':validPeriod(c?.period)?c.period:validPeriod(c?.iso)?c.iso:'';
    const now=clock();
    cleanup(now);
    const prefs=storage().prepare("SELECT p.choice,sum(u.role='member') AS n,max(p.member=?) AS mine FROM didi_preferences p JOIN users u ON u.id=p.member AND u.status='active' AND (u.role='member' OR (u.role='admin' AND u.id=?)) WHERE p.family=? AND p.form=? AND p.initial=? AND p.stamp>=? GROUP BY p.choice ORDER BY n DESC")
      .all(uid,uid,family,shape,initial,now-retention);
    const mine=prefs.find(p=>p.mine)?.choice;
    const votes=prefs.reduce((n,p)=>n+p.n,0);
    const best=mine||(!compact&&initial!=='unknown'&&prefs[0]?.n>=3&&prefs[0]?.n/votes>=0.6?prefs[0].choice:null);
    const prefix=id=>period&&(period.length===10||family==='money'||['journal','mileage'].includes(id))
      ?(id==='goal'||id==='review'?period.slice(0,7):period)+' ':'';
    const pick=id=>prefix(id)+paths[id][1];
    // Display the learned alternative in context, never silently substitute
    // another reader, fetch money or perform a write because of another vote.
    if(ids.includes(best)){
      ids.splice(ids.indexOf(best),1);ids.unshift(best);
      const label=paths[best][0];
      const followups=(result.followups||[]).filter(x=>x.label!==label&&x.question!==pick(best));
      result={...result,followups:[{label:'혹시 '+label+'?',question:pick(best)},...followups].slice(0,5)};
    }
    if(pending.size>=1024)pending.delete(pending.keys().next().value);
    const ticket=randomUUID(), offered=ids.slice(0,4);
    pending.set(ticket,{uid,family,shape,initial,expire:now+ttl,options:new Map(offered.map(id=>[id,pick(id)]))});
    return {...result,learning:{ticket,...compact?{compact:true}:{},choices:offered.map(id=>({id,label:paths[id][0]}))}};
  }
  function feedback(req,res) {
    res.set('Cache-Control','private, no-store');
    const uid=req.user?.id;
    if(req.user?.status!=='active'||req.user?.role==='tester'||!Number.isSafeInteger(uid)||uid<1)return res.sendStatus(403);
    if(!req.is('application/json')||req.get('sec-fetch-site')==='cross-site')return res.sendStatus(400);
    const body=req.body||{},now=clock();
    try{
      cleanup(now);
      if(typeof body.adaptive==='boolean'){
        if(Object.keys(body).some(k=>k!=='adaptive'&&!(body.adaptive&&k==='style')))return res.sendStatus(400);
        if(!adaptive.set(uid,body.adaptive,body.style))return res.sendStatus(400);
        if(!body.adaptive)for(const [key,row] of pending)if(row.uid===uid)pending.delete(key);
        return res.json({ok:true});
      }
      if(body.reset===true&&Object.keys(body).length===1){
        adaptive.set(uid,false);
        storage().prepare('DELETE FROM didi_preferences WHERE member=?').run(uid);
        for(const [key,row] of pending)if(row.uid===uid)pending.delete(key);
        return res.json({ok:true});
      }
      const {ticket,choice}=body;
      if(typeof ticket!=='string'||typeof choice!=='string'||Object.keys(body).length!==2)return res.sendStatus(400);
      const row=pending.get(ticket);
      if(!row||row.uid!==uid)return res.sendStatus(410);
      if(choice!=='yes'&&choice!=='no'&&!row.options.has(choice))return res.sendStatus(400);
      storage().prepare('INSERT INTO didi_preferences(member,family,form,initial,choice,stamp) VALUES(?,?,?,?,?,?) ON CONFLICT(member,family,form,initial) DO UPDATE SET choice=excluded.choice, stamp=excluded.stamp')
        .run(uid,row.family,row.shape,row.initial,choice,now);
      if(row.lesson&&choice!=='yes')try{
        const {epoch,key,offered}=row.lesson;
        const member=adaptive.connect(uid);
        if(epoch&&member?.epoch===epoch)member.evidence.learn(key,choice==='no'?'none':choice,offered);
      }catch{/* A failed optional lesson never blocks a valid correction. */}
      for(const [key,other] of pending){
        if(other.uid===uid&&other.family===row.family&&other.shape===row.shape&&other.initial===row.initial)pending.delete(key);
      }
      return res.json({ok:true,question:row.options.get(choice)});
    }catch{return res.sendStatus(503);}
  }
  function practice(input){
    const step=participate(input);
    if(!step)return;
    return {...step,finish(out){
      const value=step.finish(out);
      const ticket=pending.get(value.learning?.ticket);
      const {lastLesson:lesson,epoch}=input.state.personal;
      if(epoch&&ticket&&lesson&&ticket.uid===input.uid){
        ticket.lesson={epoch,key:lesson.key,offered:lesson.applied===lesson.key?lesson.offered:''};
      }
      return value;
    }};
  }
  return {offer,feedback,adaptive,practice};
}
