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
  for(const q of ['로또 번호 추천해줘','씨발','시 발','ㅅㅂ'])assert(!(await ask(q)).context.thread);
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
  const count=sent.length;
  await ask('위약금 가능할까?',undefined,'mock',{signal:AbortSignal.abort()});
  assert.equal(sent.length,count);
  await ask('손님에게 사과하고 싶어',undefined,'legacy',{natural:false});
  assert(!('question' in sent.at(-1))&&!('history' in sent.at(-1)));
  console.log('open advice, redaction, law, fallback, history & isolation PASS');
}finally{
  global.fetch=original;fs.statSync=stat;syncBuiltinESMExports();
  fs.rmSync(dir,{recursive:true,force:true});
}
