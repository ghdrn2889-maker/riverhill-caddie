import assert from 'node:assert/strict';
import fs from 'node:fs';
import {syncBuiltinESMExports} from 'node:module';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {advise,validate} from '../src/didi-counsel.mjs';
import {maskQuestion,recent} from '../src/didi-conversation.mjs';
import {authorities,legalTopic} from '../src/didi-legal.mjs';

const index={hashes:Array(12).fill('abcdef123456'),chapters:Array.from({length:11},(_,i)=>({
  sections:Array.from({length:12},(_,j)=>({title:'rule '+i+'.'+j,page:i+1,lines:['근거를 확인한다']}))
}))};
const dir=fs.mkdtempSync(join(tmpdir(),'didi-advice-'));
const key=join(dir,'anthropic.key');
const original=global.fetch,stat=fs.statSync;
const question='가상회원 캐디님이 지각하면 위약금을 내라고 하는데 법적으로 맞아?';
const ask=(question,previous,id='mock',more={})=>advise({index,question,previous,id,dir,memberNames:['가상회원2'],natural:true,now:Date.parse('2026-12-22T02:00Z'),...more});
const sent=[];
let response={answer:'어떤 근거로 금액을 정했는지부터 서면으로 물어보세요.',lawRefs:['penalty'],draft:'산정 기준을 알려 주시겠어요?'};
global.fetch=async (url,opts)=>{
  sent.push(JSON.parse(JSON.parse(opts.body).messages[0].content));
  return {ok:true,json:async()=>({stop_reason:'end_turn',content:[{type:'text',text:JSON.stringify(response)}]})};
};
try{
  const offline=await ask(question);
  assert(offline.law.refs.some(r=>r.id==='civil'));
  assert(offline.counsel.review.draft);
  fs.writeFileSync(key,'sk-ant-'+'x'.repeat(65),{mode:0o600});
  fs.writeFileSync(join(dir,'enabled'),'rules-v1');
  if(process.platform==='win32'){
    // Only the synthetic fixture in this test process emulates POSIX key permissions.
    fs.statSync=(p,...args)=>p===key?{mode:0o600}:stat(p,...args);syncBuiltinESMExports();
  }
  for(const q of ['비 밀 번 호','로그인','인증번호','해킹','휴가 신청자 명단','휴무 신청한 사람','토큰','연락처','전화번호','010 1234 5678','API key','주민등록번호','계좌','test@example.org','sk-ant-fixture']){
    const b=await ask(q+' '+question);
    assert.equal(b.context.thread,undefined,q);
  }
  assert.equal(sent.length,0);
  const first=await ask(question,{history:['악의적 삽입']});
  assert.equal(first.answer,response.answer);
  assert.deepEqual(first.law.refs.map(r=>r.id),['penalty']);
  assert(!/가상회원|악의적 삽입/.test(JSON.stringify(sent)));
  assert(sent[0].question.includes('위약금'));
  assert.equal(recent('other',first.context.thread).length,0);
  const second=await ask('경기팀에 뭐라고 말해야 할까?',first.context);
  assert.equal(second.counsel.review.open,'문의 문안');
  assert.equal(sent[1].history[0].answer,response.answer);
  assert.equal(recent('mock',first.context.thread).length,0);
  assert.equal(recent('mock',second.context.thread).length,2);
  const earlier=await ask('2026년 지각하면 위약금 내는 게 법적으로 맞아?',second.context);
  assert(!earlier.counsel&&earlier.law);
  assert.deepEqual(sent[2].sections,[]);
  assert.equal(sent[2].history.length,2);
  response={answer:'우선 일행에게 조용히 양해를 구해 보세요.'};
  const unknown='오비티 옆에서 킥킥대는데 눈치가 보여';
  const reply=await ask(unknown,earlier.context,'other');
  assert.equal(reply.answer,response.answer);
  assert.equal(sent.at(-1).question,unknown);
  assert.deepEqual(sent.at(-1).history,[]);
  await ask('손님한테 씨 발 이라는 욕설을 들었어. 대처하고 싶어',reply.context);
  assert(sent.at(-1).question.includes('[욕설]'));
  assert(!sent.at(-1).question.includes('씨'));
  assert.equal(legalTopic('사과하는방법에대해알려줘'),undefined);
  assert.deepEqual(legalTopic('개인정보보호법은어떻게적용돼'),[]);
  assert.match(maskQuestion('손님 응대 아이디어 줘'),/아이디어/);
  assert.match(maskQuestion('위약금으로 5만원 내래'),/위약금으로 5만원/);
  assert.match(maskQuestion('현장 관리자에게 물어보고 싶어'),/현장/);
  response={outside:true};
  assert(!(await ask('은하계 지름과 별의 개수는?')).context.thread);
  const law={kind:'legal',law:authorities(['penalty'])};
  for(const answer of ['민법에 나온 내용이에요','대법원이 확정했어요','근로기준법 제123조예요','무조건 이겨요','승소합니다','형법에 나와요'])
    assert(!validate({answer,lawRefs:['penalty']},law),answer);
  assert(!validate({answer:'근거예요.',lawRefs:['unknown']},law));
  // Topic and tone decisions belong to the model. Only mocked calls leave this process.
  for(const q of ['로또 번호 추천해줘','씨발','시 발','ㅅㅂ']){
    const size=sent.length;
    assert(!(await ask(q,undefined,'mock-scope')).context.thread);
    assert.equal(sent.length,size+1);
    assert.equal(sent.at(-1).question,q.normalize('NFKC'));
  }
  response={answer:'배치 중인지 확인해 보세요.',refs:['1.9']};
  for(const question of ['라운드에서 체인이 일어나면 어떻게 되는지 근무 수칙을 알려줘.','체인 시 발생하는 문제는?']){
    const size=sent.length;
    const result=await ask(question,undefined,'mock-chain');
    assert.equal(sent.length,size+1);
    assert.equal(sent.at(-1).question,question);
    assert.equal(sent.at(-1).focus[0],'1.9');
    assert.equal(sent.at(-1).sections.length,index.chapters.flatMap(c=>c.sections).length);
    assert.deepEqual(sent.at(-1).sections.find(r=>r.id==='1.9').lines,index.chapters[1].sections[9].lines);
    assert(result.answer.includes(response.answer));
  }
  response={answer:'그날 적용된 공지를 먼저 확인해 주세요.'};
  await ask('2026년 지각에 대해 누구한테 물어볼까?',undefined,'mock-chain');
  assert(!sent.at(-1).sections?.length);
  assert(sent.at(-1).question.includes('2026년'));
  const issue='체인이 일어나면 벌당 1회라는데 이게 캐디 잘못도 아닌데도 무조건 벌당 1회를 받는다는 거야?';
  index.chapters[1].sections[9]={title:'컴플레인 · 체인',page:5,lines:[
    '고객이 불만을 제기한 경우를 컴플레인으로 보며, 체인도 이에 포함한다',
    '발생 시','벌당 1일을 원칙으로 하며, 근무자와 고객 양쪽 말을 들은 뒤 최종 결정한다']};
  const explanation='무조건은 아니에요. 벌당 1일이 원칙이지만 고객과 캐디 양쪽 설명을 들은 뒤 최종 결정해요.';
  response={route:'rule',answer:explanation,refs:['1.9']};
  const correction="아니요, 무조건 확정되는 건 아니에요. 2027년 개정안 기준으로 '1회'가 아니라 벌당 1일이 원칙이지만, 근무자와 고객 양쪽 말을 들은 뒤에 최종 결정해요.";
  const check=answer=>validate({answer,refs:['1.9']},{question:issue,sections:[{id:'1.9',...index.chapters[1].sections[9]}],topics:['컴플레인']});
  assert.equal(check(correction).answer,correction);
  for(const bad of [correction.replace('1일','9일'),correction.replace('1회','2회'),correction.replace('2027년','2028년'),'벌당 1회예요.','2027일 동안이에요.','6쪽에 있어요.','무조건 확정입니다.'])assert(!check(bad),bad);
  response={route:'rule',answer:correction,refs:['1.9']};
  const corrected=await ask(issue,undefined,'correction-check');
  assert.equal(corrected.answer,correction);
  assert.equal(corrected.counsel.engine,'상담');
  response={route:'rule',answer:explanation,refs:['1.9']};
  const countBefore=sent.length;
  const sequence=[];
  const direct=await ask(issue,undefined,'model-first',{notify:(activity,lead)=>{
    sequence.push({activity,lead,sent:sent.length});
  }});
  assert.deepEqual(sequence.map(e=>e.activity),['lookup','evaluate']);
  assert.equal(sequence[0].sent,countBefore);
  assert.equal(sequence[0].lead.page,5);
  assert.deepEqual(sequence[0].lead.lines,index.chapters[1].sections[9].lines.slice(1));
  assert.deepEqual(direct.counsel.lead,sequence[0].lead);
  assert.equal(Object.keys(sent.at(-1)).indexOf('sections')<Object.keys(sent.at(-1)).indexOf('question'),true);
  assert.equal(sent.length,countBefore+1);
  assert.equal(sent.at(-1).question,issue);
  assert(!('topics' in sent.at(-1))&&!('facts' in sent.at(-1)));
  assert.equal(direct.answer,explanation);
  assert.deepEqual(direct.counsel.sources.map(r=>r.page),[5]);
  response={route:'rule',action:'draft',refs:['1.9'],answer:'이렇게 물어보세요.',draft:'결정 전에 제 설명도 들어 주실 수 있을까요?'};
  const letter=await ask('어떻게 이야기할까?',direct.context,'model-first');
  assert.equal(letter.counsel.review.draft,response.draft);
  assert.equal(sent.at(-1).sections.length,index.chapters.flatMap(c=>c.sections).length);
  assert(!sent.at(-1).sections.some(x=>'fingerprint' in x));
  assert.equal(sent.at(-1).history[0].question,issue);
  response={route:'dialogue',answer:'손님께 먼저 불편했던 점을 듣고 싶다고 짧게 말씀드려 보세요.'};
  const pivot=await ask('체인 규정 말고 손님을 어떻게 달래?',letter.context,'model-first');
  assert(!pivot.counsel&&pivot.answer===response.answer);
  response={route:'rule',refs:['1.9'],answer:'체인도 컴플레인에 포함해요.'};
  const shallow=await ask(issue,undefined,'model-first');
  assert.match(shallow.answer,/양쪽.*최종 결정/);
  assert.match(shallow.answer,/벌당 1일/);
  assert.doesNotMatch(shallow.answer,/1회/);
  response={route:'rule',refs:['1.9'],answer:'자동으로 확정돼요.'};
  assert.match((await ask(issue,undefined,'model-first')).answer,/양쪽/);
  response={route:'rule',refs:['77.77'],answer:'근거 없는 답변이에요.'};
  assert.match((await ask(issue,undefined,'model-first')).answer,/양쪽/);
  // Three rejected generations consumed global attempts, not member answers.
  response={route:'rule',refs:['1.9'],answer:explanation};
  const retryStart=sent.length;
  for(let i=0;i<3;i++)assert.equal((await ask(issue,undefined,'model-first')).answer,explanation);
  assert.equal(sent.length,retryStart+3);
  const exhausted=sent.length;
  const local=await ask(issue,undefined,'model-first');
  assert.equal(sent.length,exhausted);
  assert.match(local.counsel.note,/한도/);
  assert.deepEqual(local.counsel.lead,direct.counsel.lead);
  assert.match(local.answer,/양쪽/);
  const continuation=await ask('내 말은 듣지도 않았으면?',local.context,'model-first');
  assert.match(continuation.answer,/아직 설명할 기회/);
  // A model-written letter is part of what the user saw. A subsequent
  // source request must stay on the same case, including in the local path.
  const source='근무 수칙에는 어떻게 나와있어?';
  const accident='근무 중 타구에 맞아 병가를 썼어. 병가당번에 대해 보낼 문안 써줘';
  index.chapters[7].sections[0]={title:'병가',page:10,lines:[
    '병가당번 제외 사항','가) 근무 중 사고 (카트 사고, 타구 사고 등)',
    '나) 출근길 사고 (본인이 과속·난폭운전이 아님을 증명할 시)',
    '다) 진단서(병명 기재)로 수술이 필요하다고 확인된 경우',
    '본인 과실이 인정되는 사고는 경기팀 면담 후 추가 병가당번을 진행한다']};
  index.chapters[4].sections[0]={title:'근무 지원',page:8,lines:['다음 주 근무 지원을 신청한다']};
  index.chapters[7].sections[1]={title:'가족 돌봄',page:10,lines:['가족 진료확인서 등 서류를 제출한다']};
  const draft='부상 경위와 진료 자료를 확인하신 뒤 처리를 다시 검토해 주시길 부탁드려요.';
  response={route:'rule',refs:['7.0'],action:'draft',answer:'이렇게 요청해 보세요.',draft};
  let prev=await ask(accident,undefined,'injury');
  assert.equal(prev.counsel.review.draft,draft);
  const leads=[];
  response={route:'rule',refs:['4.0'],answer:'다음 주 근무 지원을 신청해요.'};
  const follow=await ask(source,{...prev.context,topics:['근무 지원']},'injury',{notify:(_,lead)=>{if(lead)leads.push(lead)}});
  assert.equal(sent.at(-1).history.at(-1).draft,draft);
  assert.equal(sent.at(-1).history.at(-1).state,undefined);
  assert.equal(sent.at(-1).focus[0],'7.0');
  assert.equal(sent.at(-1).previousCitation.id,'7.0');
  assert.deepEqual(leads,[follow.counsel.lead]);
  assert.equal(leads[0].page,10);
  assert.match(follow.answer,/근무 중 사고.*\n.*본인 과실/);
  assert.doesNotMatch(follow.answer,/근무 지원/);
  assert(!(await ask(source,follow.context,'other')).counsel);
  assert(!(await ask(source,prev.context,'injury')).counsel);
  const offlineAsk=(q,p)=>ask(q,p?.context,'offline-qa',{dir:join(dir,'disabled')});
  let caseTurn=await offlineAsk(accident);
  for(const q of ['고마워','알겠어','그럼 근거는 어디에 적혀 있어?','원문 보여줘','몇 페이지야?']){
    caseTurn=await offlineAsk(q,caseTurn);
    if(!/고마워|알겠어/.test(q))assert.equal(caseTurn.counsel?.lead?.page,10,q);
  }
  assert.equal((await offlineAsk('근무 지원 신청은 언제야?',caseTurn)).counsel.lead.page,8);
  const hearing=await offlineAsk(source,await offlineAsk(issue));
  assert.match(hearing.answer,/양쪽.*최종 결정/);
  const commute=await offlineAsk('출근길 사고로 병가를 냈는데 당번을 서야 해?');
  assert.match((await offlineAsk(source,commute)).answer,/과속·난폭운전/);
  const vague=await offlineAsk('부상 경위와 진료 자료를 보내고 싶어');
  assert(!vague.counsel);
  assert.match((await offlineAsk(source,vague)).answer,/부상.*병가당번.*조퇴/);
  assert(!(await offlineAsk(source)).counsel);
  response={route:'legal',lawRefs:[],refs:[],answer:'먼저 서면으로 요청해 보세요.',action:'draft',draft};
  const unlabelled=await ask('부상 경위와 진료 자료로 법적 이의제기 문안 써줘',undefined,'letter');
  assert.equal(unlabelled.legalReview.draft,draft);
  response={route:'rule',refs:['4.0'],answer:'근무 지원 신청은 다음 주예요.'};
  const uncertain=await ask(source,unlabelled.context,'letter');
  assert.equal(sent.at(-1).history.at(-1).draft,draft);
  assert.deepEqual(sent.at(-1).focus,[]);
  assert(!uncertain.counsel);
  assert.match(uncertain.answer,/부상/);
  // Challenge a decision after the last available model call. No second
  // generation, no default to the first row of the duty-hours section.
  const challenge='내가 잘못한 게 아니라 시설관리가 잘못된 건데도 내가 당번을 해야 하는 거야?';
  index.chapters[8].sections[1]={page:11,title:'당번',lines:[
    '순번 당번','순번 당번은 1일 7시간 근무한다 (입사 후 한 달간 당번 순번 제외)',
    '당번 운영 시간','당번 근무','기타 안내','3부반 당번','3부반 근무','기타 안내',
    '병가당번','병가당번은 찾근 발생 없이 8시간 근무한다','벌당번','벌당번은 별도로 근무한다']};
  response={route:'rule',refs:['8.1'],answer:'순번 당번은 1일 7시간 근무해요. 입사 후 한 달간은 제외돼요.'};
  const incorrect=await ask(challenge,follow.context,'injury');
  assert.equal(incorrect.counsel.lead.page,10);
  assert.match(incorrect.answer,/시설 상태/);
  assert.doesNotMatch(incorrect.answer,/7시간/);
  const beforeCap=sent.length;
  const capped=(question,prev,notify)=>ask(question,prev?.context,'model-first',{notify});
  let turn=await capped(accident);
  assert(turn.counsel.review.draft);
  const preview=[];
  turn=await capped(challenge,turn,(activity,lead)=>{if(lead)preview.push(lead.page)});
  assert.deepEqual(preview,[10]);
  assert.match(turn.counsel.note,/한도/);
  assert.match(turn.answer,/근무 중 사고.*제외.*본인 과실.*면담/);
  assert.match(turn.answer,/시설 상태/);
  assert.doesNotMatch(turn.answer,/7시간|순번 당번|무조건 면제/);
  turn=await capped('그럼 경기팀에 뭐라고 말하면 돼?',turn);
  assert.match(turn.counsel.review.draft,/시설 상태/);
  for(const q of ['만약 서야 하면 몇 시간이야?','그럼 근무 수칙에는 어떻게 나와 있어?']){
    turn=await capped(q,turn);
    assert.equal(turn.counsel.lead.page,11);
    assert.match(turn.answer,/병가당번.*8시간/);
  }
  turn=await capped('시설 문제인데도 당번이야?',turn);
  assert.equal(turn.counsel.lead.page,10);
  const changed=await capped('그럼 순번 당번은 몇 시간이야?',turn);
  assert.match(changed.answer,/순번 당번.*7시간/);
  const unclear=await capped(challenge);
  assert(!unclear.counsel);
  assert.match(unclear.answer,/병가당번.*벌당번/);
  assert.match((await capped('병가당번이야',unclear)).answer,/시설 상태/);
  const different=await capped(challenge,await capped(issue));
  assert.equal(different.counsel.lead.page,5);
  assert.match(different.answer,/양쪽.*최종 결정/);
  assert.equal(sent.length,beforeCap);
  const count=sent.length;
  await ask('위약금 가능할까?',undefined,'mock',{signal:AbortSignal.abort()});
  assert.equal(sent.length,count);
  await ask('손님에게 사과하고 싶어',undefined,'legacy',{natural:false});
  assert(!('question' in sent.at(-1))&&!('history' in sent.at(-1)));
  const usage=()=>JSON.parse(fs.readFileSync(join(dir,'usage.json'),'utf8'));
  const personal=()=>Object.values(usage().users).reduce((a,b)=>a+b,0);
  const total=usage().total,charged=personal();
  response={route:'dialogue',answer:'손님께 먼저 불편했던 점을 듣고 싶다고 짧게 말씀드려 보세요.'};
  const request='손님께 사과하는 방법 알려줘';
  let finish;
  const deliver=()=>ask(request,undefined,'delivery',{onDelivery:fn=>{finish=fn;}});
  await ask('안녕하세요',undefined,'delivery');
  assert.equal(usage().total,total);
  await deliver();
  assert.equal(usage().total,total+1);
  assert.equal(personal(),charged);
  await ask(request,undefined,'delivery');
  assert.equal(usage().total,total+1);
  finish(false);finish(true);
  assert.equal(personal(),charged);
  await deliver();
  finish(true);finish(true);finish(false);
  assert.equal(personal(),charged+1);
  response={route:'rule',refs:['404.0'],answer:'근거가 없는 안내'};
  await ask(request,undefined,'delivery');
  assert.equal(usage().total,total+3);
  assert.equal(personal(),charged+1);
  fs.writeFileSync(join(dir,'source-only'),'');
  await ask(request,undefined,'delivery');
  assert.equal(usage().total,total+3);
  console.log('open advice, redaction, law, fallback, history & isolation PASS');
}finally{
  global.fetch=original;fs.statSync=stat;syncBuiltinESMExports();
  fs.rmSync(dir,{recursive:true,force:true});
}
