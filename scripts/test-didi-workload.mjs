import test from 'node:test';
import assert from 'node:assert/strict';
import {didiChat} from '../src/didi.mjs';
import * as wd from '../src/workday.mjs';

const now=Date.parse('2026-12-21T15:00:00+09:00');
const work=(date,...parts)=>({date,kind:'work',memo:'비공개',rounds:Object.fromEntries(parts.map(p=>[p,{kind:'work'}]))});
function session(){
  const first=work('2026-12-01',1,2);
  const second=work('2026-12-02',3);
  second.rounds[2]={kind:'spare'};
  second.duty={kind:'당번'};
  const days=[first,second,{date:'2026-12-03',kind:'spare'},
    {...work('2026-12-04',1),excluded:true},{...work('2026-12-05',2),userKind:true,kind:'off'},
    {date:'2026-12-06',kind:'off',duty:{kind:'벌당'}},
    {...work('2026-12-21',2),teeTime:'13:00'}, {...work('2026-12-22',1),stampedAt:now},
    work('2026-11-30',1,2,3),work('2025-11-30',2)];
  const reads=[],corrections=new Map();
  const chat=didiChat({wd,now:()=>now,retainDays:()=>45,cartcheck:{photoHistory:()=>[]},journal:{listJournal:(_,uid)=>{
    reads.push(uid);return uid===92?[work('2026-12-10',1)]:days;
  }},ledger:{
    roundReader:uid=>{reads.push(uid);return d=>corrections.get(d.date)||{
      parts:Object.keys(d.rounds).filter(k=>d.rounds[k].kind==='work'),holes:{}};},
    summary:(_,uid)=>{reads.push('pay'+uid);return {rows:[{date:'2026-12-01',revenue:300000,tip:15000}]};}
  },getProfile:()=>({board_name:'가상본인'}),
    forecastFor:()=>{reads.push('forecast');return null;}
  });
  let context;
  const ask=async(question,id=91)=>{
    let out;
    await chat({user:{id,status:'active',role:'member'},get:()=>null,is:()=>true,body:{question,context,uid:500}},
      {set(){},once(){},json:x=>{out=x;},sendStatus:n=>assert.fail(question+' HTTP '+n)});
    assert.ok(out?.answer,question);
    assert.doesNotMatch(JSON.stringify(out),/비공개|가상본인|undefined|NaN/);
    if(out.context)context=out.context;
    return out;
  };
  return {ask,reads,days,corrections};
}
test('근무일과 라운드는 별도로 집계하고 대기, 휴무 보정, 제외, 당번만 선 날과 진행 중인 날을 빼요',async()=>{
  for(const q of ['이번 달 근무 횟수 알려줘','이번 달 몇 라운드 뛰었어?','이번 달 몇 팀 뛰었어?',
    '12월 근무일수와 팀 수 알려줘','이번 달 내가 맡은 팀은 몇 팀이지?','이번 달 총 몇 탕 뛰었지?',
    '이번달 몇 번 일했어?','이번 달 라운딩 횟수','이번 달 며칠 출근했지?','이번 달 일을 몇 번 했어?','근무 횟수 알려줘']){
    const r=session(),out=await r.ask(q);
    assert.match(out.answer,/근무는 2일.*라운드는 총 3회\(3팀\)/,q+' '+out.answer);
    assert.match(out.answer,/마치지 않은 1일/);
    assert.deepEqual(out.presentation.rows,[['한 부','1일','1팀'],['두 부','1일','2팀']]);
    assert.deepEqual(r.reads,[91,91]);
  }
});
test('일자 변경과 같은 기간의 재질문은 직전 수치 대신 변경한 기록을 다시 읽는다',async()=>{
  const r=session();
  await r.ask('이번 달 근무 횟수 알려줘');
  assert.match((await r.ask('그럼 지난달은?')).answer,/11월.*\n근무는 1일.*3회/);
  r.corrections.set('2026-11-30',{parts:['2'],holes:{2:'front'}});
  assert.match((await r.ask('그럼 몇 팀이야?')).answer,/11월.*\n근무는 1일.*1회.*\n홀 정산한 1팀/);
  assert.match((await r.ask('올해는?')).answer,/1월 1일.*12월 21일.*\n근무는 3일.*4회/);
  assert.match((await r.ask('12월 1일부터 12월 2일까지 몇 팀 뛰었어?')).answer,/근무는 2일.*3회/);
  assert.match((await r.ask('그럼 라운드는?')).answer,/근무는 2일.*3회/);
  assert.match((await r.ask('그때 몇 팀 뛰었어?')).answer,/근무는 2일.*3회/);
  assert.match((await r.ask('그럼 지난주는?')).answer,/확인할 기록이 없어요/);
});
test('기간만 바꾸면 함께 물었던 수입도 다시 조회한다',async()=>{
  const r=session();
  await r.ask('지난달 근무 횟수랑 수입 알려줘');
  assert.match((await r.ask('이번 달은?')).answer,/3회[\s\S]*315,000원/);
  assert.deepEqual(r.reads,[91,91,'pay91',91,91,'pay91']);
});
test('오늘 완료 도장은 반영하고 미확인 부를 기본 한 팀으로 대체하지 않는다',async()=>{
  const r=session();
  r.days.find(d=>d.date==='2026-12-21').stampedAt=now;
  r.days.push(work('2026-12-10'));
  const out=await r.ask('이번 달 근무 횟수는?');
  assert.match(out.answer,/마친 근무는 4일.*1일은.*확인된 라운드만 4회/);
  assert.doesNotMatch(out.answer,/5팀|5회/);
  assert.match((await r.ask('지난주 근무 횟수')).answer,/확인할 기록이 없어요/);
  r.days.push(work('2026-12-10',2));
  assert.match((await r.ask('이번 달 라운드 수')).answer,/정확히 확인하기 어려워요/);
});
test('두 회원이 같은 질문을 해도 각각 본인의 근무만 읽고 요청한 경우에만 수입도 계산한다',async()=>{
  const r=session();
  const [a,b]=await Promise.all([r.ask('이번달 근무 횟수랑 수입 알려줘'),r.ask('이번달 근무 횟수',92)]);
  assert.match(a.answer,/3회[\s\S]*315,000원/);
  assert.match(b.answer,/1일.*1회/);
  assert.doesNotMatch(b.answer,/315,000원/);
  assert.deepEqual(r.reads.sort(),[91,91,92,92,'pay91']);
});
test('예약·당추·타인·부정·근무 순번은 개인 라운드 수를 조회하지 않는다',async()=>{
  for(const q of ['내일 예약 몇 팀이야?','몇 팀 더 들어와야 나 일해?','그날 근무 몇 번이야?',
    '김가람 이번 달 몇 팀 뛰었어?','다른 회원 근무 횟수 알려줘','이번 달 근무 횟수 조회하지 마',
    '어제 라운드 사진 보여줘','이번 달 목표까지 몇 팀을 더 뛰어야 해?']){
    const r=session(),out=await r.ask(q);
    assert.notEqual(out.context?.guidance,'workload',q);
    assert.ok(!r.reads.includes(91),q);
  }
});
