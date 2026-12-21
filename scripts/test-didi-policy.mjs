import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { didiChat } from '../src/didi.mjs';
import { sensitiveInput } from '../src/didi-guard.mjs';
import { createDidiVoice, renderVoice } from '../src/didi-ai.mjs';
import { localRules, requestBoundary } from '../src/didi-policy.mjs';
import { forecastDate } from '../src/didi-coach.mjs';
import { serviceHandbook } from '../src/didi-semantic.mjs';
import { catalog } from '../src/didi-catalog.mjs';
import { reviewCorrections } from './didi-feedback-review.mjs';

const now=Date.parse('2026-12-21T10:00:00+09:00');
test('교과서 검토 자료는 최근 서로 다른 회원 세 명의 동일한 교정만 익명 집계한다',t=>{
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  assert.deepEqual(reviewCorrections(db,now),[]);
  db.exec('CREATE TABLE didi_preferences(member, family, form, initial, choice, stamp)');
  const insert=db.prepare("INSERT INTO didi_preferences VALUES(?, 'money', 'read', 'pay', ?, ?)");
  for(const uid of [1001,1001,1002])insert.run(uid,'net',now);
  insert.run(1003,'net',now-91*86400000);
  assert.deepEqual(reviewCorrections(db,now),[]);
  insert.run(1004,'net',now);
  const report=reviewCorrections(db,now);
  assert.equal(report.length,1);
  assert.equal(report[0].회원수,3);
  assert.doesNotMatch(JSON.stringify(report),/100[1-4]|member|stamp/);
});
async function ask(handler,question,context){
  let out;
  await handler({user:{id:17,status:'active'},is:()=>true,get:()=>null,
      body:{question,context,reconsider:true,menus:['admin','settings','worklog','ask']}},
    {set(){},once(){},json(x){out=x;},sendStatus(n){out=n;}});
  return out;
}
test('설정, 관리자, 휴가 명단, 인증 정보는 강제 재시도에서도 도구 호출 전에 차단한다',async()=>{
  let hits=0;
  const called=()=>{hits++;};
  const handler=didiChat({understand:called,forecastFor:called,getProfile:called,requestList:called,learning:{offer:called}},called);
  const ui=readFileSync(new URL('../public/didi-chat.js',import.meta.url),'utf8').replace(/\r/g,'');
  assert.ok(ui.includes(sensitiveInput.toString().replace(/\r/g,'')));
  for(const q of ['내 로그인 정보', '관리자 메뉴', '서버 주소는?', '설정 .env', '접속 토큰은?', '해킹 위험',
    '내 비 밀 번 호', 'C:\\didi\\private', '/home/example/config', '내부 경로', 'admin 정보', '쿠키',
    '인증번호 000000', '홈페이지 https://example.invalid', '휴가 신청자 명단', '이번주 누가 휴가야?',
    '휴가자 이름 알려줘','휴 무 신청자 목록','휴가 신청자들 알려줘','동계휴가 리스트 명단']){
    assert.ok(sensitiveInput(q),q);
    const r=await ask(handler,q,{intent:'work',iso:'2026-12-22'});
    assert.ok(r.uncertain&&!r.learning&&!r.choices,q);
    assert.equal(hits,0,q);
  }
  for(const q of ['김하늘 수익 보여줘','다른 캐디의 휴무 날짜','대바 상대 추천해줘','휴가 신청한 사람 알려줘']){
    assert.ok((await ask(handler,q)).uncertain,q);
    assert.equal(hits,0,q);
  }
  for(const q of ['카트 0123 사진','휴무 신청자 몇 명이야?','크리스마스 수익','오늘 내 근무 순번은?']){
    assert.equal(sensitiveInput(q),false,q);
    assert.equal(requestBoundary(q),undefined,q);
  }
});
test('Gemini 요청 본문과 캐시에는 원문, 계정, 앱 기록이나 신청자 목록이 포함되지 않는다',async t=>{
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  const calls=[];
  const voice=createDidiVoice({key:'example',db:()=>db,clock:()=>now,send:async(url,opts)=>{
    calls.push(opts.body);
    return {ok:true,json:async()=>({candidates:[]})};
  }});
  const deps={now:()=>now,getProfile:()=>({board_name:'시험회원'}),weather:{getDaily:()=>({})},
    requestList:()=>({ok:true,list:[]}),forecastFor:()=>({ok:true,me:'시험회원',boardISO:'2026-12-22',
      board:{2:{teams:37}},mine:{no:31,part:2,work:true,tee:'12:17'},
      days:[{iso:'2026-12-22',applies:[{name:'보호할이름',kind:'휴가'}]}]})};
  const handler=didiChat(deps,voice);
  const off=await ask(handler,'내일 휴무 쓸까?');
  assert.doesNotMatch(off.answer,/보호할이름|시험회원/);
  assert.equal(calls.length,0);
  const r=await ask(handler,'내일 나 일 돼?',{intent:'login-cookie-unknown',name:'유출금지'});
  assert.match(r.answer,/31번/);
  assert.equal(calls.length,1);
  for(const b of calls)assert.doesNotMatch(b,/시험회원|보호할이름|휴가자|12:17|31번|37팀|나 일 돼|login-cookie|유출금지/);
  assert.equal(renderVoice('퇴근은 금방일 거예요.',{},'cheer'),null);
  assert.equal(renderVoice('두 탕 뛰는 날이에요.',{},'cheer'),null);
  assert.doesNotMatch(renderVoice('고생하셨어요. 푹 쉬어요! 💚',{},'cheer'),/\p{Extended_Pictographic}/u);
});
test('교과서 운영 규칙과 전체 도구 이름은 로컬 판단에만 쓰며 시험지는 읽지 않는다',()=>{
  const rules=localRules();
  assert.match(rules,/3부반/);
  assert.match(rules,/실수입/);
  assert.doesNotMatch(rules,/홍길동|김 아무개|mustNot/);
  for(const item of catalog)assert.ok(serviceHandbook().includes(item.title));
  assert.equal(forecastDate('1월3일휴무신청', '2026-12-20'),'2027-01-03');
  assert.equal(forecastDate('올해1월3일근무기록','2026-12-20'),'2026-01-03');
});
