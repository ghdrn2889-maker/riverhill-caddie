import assert from 'node:assert/strict';
import fs from 'node:fs';
import {syncBuiltinESMExports} from 'node:module';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {advise,validate} from '../src/didi-counsel.mjs';
import {queryShape,createCasebook} from '../src/didi-casebook.mjs';
import {authorities,legalKeys} from '../src/didi-legal.mjs';

const path=process.argv[2]||'data/reader-31101-20261222-153620.json';
if(!fs.existsSync(path)&&!process.argv[2]){console.log('SKIP requires private pinned reader');process.exit(0);}
const file=fs.readFileSync(path);
assert.equal(createHash('sha256').update(file).digest('hex'),'a3ba89201c133696760e485ff334eba47ec11d723e438cca30f25ad9795d7bb5');
const index=JSON.parse(file);
const dir=fs.mkdtempSync(join(tmpdir(),'casebook-'));
const key=join(dir,'anthropic.key'),db=join(dir,'rule-cases.json');
const original=global.fetch,stat=fs.statSync;
let now=Date.parse('2026-12-23T02:00Z');
const casebook=createCasebook(dir,()=>now);
const ask=(question,id,previous,extra={})=>advise({index,dir,id,question,natural:true,now,casebook,previous:previous?.context,...extra});
const sent=[];
const model={route:'rule',refs:['3.1'],answer:'여름휴가는 하루 최대 5명이고, 신청이 많은 날은 조율해요.'};
let response=model;
global.fetch=async(url,opts)=>{
  sent.push(JSON.parse(JSON.parse(opts.body).messages[0].content));
  return {ok:true,json:async()=>({stop_reason:'end_turn',content:[{type:'text',text:JSON.stringify(response)}]})};
};
try{
  fs.writeFileSync(key,'sk-ant-'+'x'.repeat(65),{mode:0o600});
  fs.writeFileSync(join(dir,'enabled'),'rules-v1');
  if(process.platform==='win32'){
    fs.statSync=(p,...args)=>p===key?{mode:0o600}:stat(p,...args);syncBuiltinESMExports();
  }
  const question='여름휴가는 하루에 몇 명씩 가는 거야?',similar='하계휴가는 도대체 몇 사람까지 갈 수 있지?';
  const shape=queryShape(question);
  assert(shape);assert.equal(shape,queryShape(similar));
  for(const q of ['여름휴가는 몇 명? 근데 예외도 있나?','겨울휴가는 몇 명이야?','여름휴가 기간이 언제야?','여름휴가는 몇 명이고 조퇴는 몇 회?', '여름휴가 인원 위반하면 법적으로?'])assert.notEqual(queryShape(q),shape);
  const first=await ask(question,'member-one');
  assert.equal(first.answer,model.answer);
  assert.equal(casebook.report(index).length,1);
  assert(!casebook.match(index,shape));
  await ask(similar,'member-one');
  assert(!casebook.match(index,shape));
  let finish;
  await ask(similar,'cancel',null,{onDelivery:f=>{finish=f}});
  finish(false);finish(true);assert(!casebook.match(index,shape));
  response={...model,answer:'최대 88명으로 조율해요.'};
  await ask(similar,'invented');assert(!casebook.match(index,shape));
  response={...model,refs:['3.2']};
  await ask(similar,'wrong');assert(!casebook.match(index,shape));
  response=model;
  await ask(similar,'member-two',null,{onDelivery:f=>{finish=f}});
  assert(!casebook.match(index,shape));
  finish(true);finish(true);
  assert.equal(casebook.match(index,shape)?.id,'3.1');
  assert.equal(casebook.report(index)[0].observations,3);
  assert(!/여름|하계|회원|member|sk-ant|answer|question|아무개|thread|user|5명/.test(fs.readFileSync(db,'utf8')));
  assert(!casebook.match({...index,edition:0},shape));
  assert(!casebook.match({...index,hashes:[index.hashes[0],'different']},shape));
  const reopened=createCasebook(dir,()=>now);
  assert.equal(reopened.match(index,shape)?.id,'3.1');
  fs.writeFileSync(join(dir,'learning-off'),'');assert(!reopened.match(index,shape));fs.unlinkSync(join(dir,'learning-off'));
  const seed='대바 횟수',follow='경기과에 톡으로 한마디 남기고 싶은데';
  response={route:'rule',refs:['4.2'],action:'draft',answer:'대기 바꿈 규정을 확인하는 글을 준비했어요.',draft:'교대 일정 문의드립니다. 그날 바꿈 절차를 확인해 주시겠어요?'};
  for(const id of ['writer-a','writer-b']){
    const r=await ask(follow,id,await ask(seed,id));
    assert.equal(r.counsel.review.draft,response.draft);
  }
  assert(casebook.report(index).some(row=>row.group==='문의 문안 4.2'&&row.active));
  const quota=join(dir,'usage.json');
  const book=JSON.parse(fs.readFileSync(quota));book.total=80;fs.writeFileSync(quota,JSON.stringify(book));
  const count=sent.length;
  const composed=await ask('톡으로 좀 남기고 싶어','writer-c',await ask(seed,'writer-c'));
  assert(composed.counsel.review?.draft);
  assert.notEqual(composed.counsel.review.draft,response.draft);
  assert.match(composed.counsel.review.draft,/대기 바꿈/);
  assert(!fs.readFileSync(db,'utf8').includes('교대 일정'));
  const reused=await ask('여름휴가는 하루 기준으로 몇 사람까지 가능해?','new',null,{casebook:reopened});
  assert.equal(reused.counsel.lead.page,index.chapters[3].sections[1].page);
  assert.match(reused.answer,/5명/);assert.notEqual(reused.answer,model.answer);
  assert.equal(reopened.report(index)[0].hits,1);
  await ask('그게 아니라 다른 뜻인데','not-owner',reused);
  assert(reopened.match(index,shape));
  await ask('내 말은 그게 아니라니까','new',reused);
  assert(!reopened.match(index,shape));assert(reopened.report(index)[0].review);
  assert.equal(sent.length,count);
  console.log('Grounding, second member, delivery, re-open, reuse, correction and isolation PASS');
  const originalDB=fs.readFileSync(db,'utf8');
  const issues=[
    ['라운드 도중 타구에 맞아 다쳤어. 산재 신청 가능해?','caddie',/산재/],
    ['시설 관리 하자로 넘어졌어. 손해배상 책임은?','facility',/점유/],
    ['경기과에서 반복적으로 폭언하고 따돌려. 직장 내 괴롭힘이야?','bully',/우위/],
    ['손님이 성희롱을 했어. 분리 요청이 가능해?','guest',/배치전환/],
    ['팀장에게 성희롱을 당했어','staff',/조사/],
    ['단체방에 올린 글이 명예훼손이 될까?','reputation',/공공의 이익/],
    ['내 CCTV 영상을 열람할 수 있어?','access',/열람/],
    ['내 개인정보가 동의 없이 제공됐어','share',/동의/],
    ['퇴직금 받을 수 있을까?','retire',/소정근로/]
  ];
  for(const [q,id,re] of issues){
    const r=await ask(q,101);
    assert.equal(r.law?.refs[0]?.id,id,q);assert.match(r.answer,re);
    assert(r.legalReview?.draft||r.counsel?.review?.draft);
  }
  const ambiguous=await ask('성희롱을 겪었어',111);
  assert.match(ambiguous.answer,/고객/);
  const answered=await ask('손님이었어',111,ambiguous);
  assert.equal(answered.law.refs[0].id,'guest');
  const injury=await ask(issues[0][0],102);
  const proof=await ask('뭘 챙겨야 해?',102,injury);
  assert.match(proof.answer,/진료 기록/);
  const place=await ask('어디에 문의하면 될까?',102,proof);
  assert.match(place.answer,/근로복지공단/);
  const source=await ask('근거 원문 다시 보여줘',102,place);
  assert(source.law.refs.some(a=>a.id==='injury'));
  const changed=await ask('퇴직금도 가능해?',102,source);
  assert(!changed.counsel);assert.equal(changed.law.refs[0].id,'retire');
  const claimant=await ask(issues[2][0],103);
  const retaliation=await ask('신고하면 불이익은?',103,claimant);
  assert.match(retaliation.answer,/불리한 처우/);
  assert(!(await ask('그럼 우천 조퇴는?',103,retaliation)).law);
  const person=await ask('고객이 아니라 상사였어',104,await ask(issues[3][0],104));
  assert.equal(person.law.refs[0].id,'staff');
  const dual=await ask('시설 하자로 다쳤어. 산재와 손해배상은 어떻게 달라?',106);
  assert.match(dual.answer,/산재와 시설/);
  const unknown=await ask('상표권 침해로 소송할 수 있을까?',107);
  assert.equal(unknown.law.refs.length,0);assert.match(unknown.answer,/어려워요/);
  assert.equal(fs.readFileSync(db,'utf8'),originalDB);
  assert.equal(sent.length,count);
  assert(authorities(legalKeys).every(r=>new URL('/'+r.url,'https://www.law.go.kr').origin==='https://www.law.go.kr'));
  const law={kind:'legal',law:authorities(['injury'])};
  for(const answer of ['무조건 산재 인정이에요','민법에 나오는 내용이에요','형법에 있어요','승소합니다','무효입니다'])
    assert(!validate({answer,lawRefs:['injury']},law),answer);
  book.total=20;fs.writeFileSync(quota,JSON.stringify(book));
  response={route:'legal',lawRefs:['injury'],answer:'업무와 다친 경위의 관련성을 확인해 보세요.'};
  assert.equal((await ask(issues[0][0],108)).answer,response.answer);
  assert(sent.at(-1).law.some(a=>a.id==='injury'));
  response={route:'legal',lawRefs:['retire'],answer:'관계없는 자료예요.'};
  assert.notEqual((await ask(issues[0][0],109)).answer,response.answer);
  const noSend=sent.length;
  await ask('내 개인정보가 공유됐어',110);await ask('비밀번호와 내 개인정보가 공유됐어',110);
  assert.equal(sent.length,noSend);
  now+=91*86400000;
  assert.deepEqual(casebook.report(index),[]);
  fs.writeFileSync(db,'{');assert(!casebook.match(index,shape));
  console.log('Legal issue handling, evidence, source isolation, stale data and fail-safe PASS');
}finally{
  global.fetch=original;fs.statSync=stat;syncBuiltinESMExports();fs.rmSync(dir,{recursive:true,force:true});
}
