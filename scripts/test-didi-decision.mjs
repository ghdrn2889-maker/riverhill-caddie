import assert from 'node:assert/strict';
import test from 'node:test';
import {didiChat} from '../src/didi.mjs';
import {selectServices} from '../src/didi-semantic.mjs';

const now=Date.parse('2026-12-21T10:00:00+09:00');
const q='크리스마스에 내가 휴무를 쓰는 게 나을까? 안 쓰는 게 나을까?';
function sandbox({status,model='출발시각'}={}){
  const me='모의본인',calls=[];
  const days=[['2026-12-24',30],['2026-12-25',70],['2026-12-26',29],['2027-01-01',69]].map(([iso,prob])=>({
    iso,danbu:true,seenAt:now-600000,
    line:{parts:['1','2'],all:{pred:14,booked:12},rows:[{name:me,seq:1,prob}]},
    applies:[{name:'모의비공개',kind:'휴가'},{name:'모의취소',kind:'휴무',cancelled:true},
      ...Array.from({length:iso.endsWith('25')?4:1},(_,i)=>({name:'모의'+i,kind:'휴무'}))]
  }));
  const run=didiChat({now:()=>now,getProfile:()=>({board_name:me}),
    forecastFor:()=>{calls.push('work');return {ok:true,at:now,me,boardISO:'2026-12-21',
      mine:{no:26,part:'2',work:false,cut:5},days:[...days,{iso:'2026-12-21',isBoard:true,danbu:true}]};},
    weather:{getDaily:async()=>({})},
    requestList:async(name,month)=>{assert.equal(name,me);calls.push(month);return {ok:true,list:status?[{kind:'휴무',date:'20261225',state:status}]:[]};},
    understand:model?async()=>{calls.push('model');return [model];}:undefined,
    ledger:{summary:()=>{calls.push('money');return {};}}
  },async()=>{calls.push('cloud');return null;});
  let context;
  async function ask(question){
    calls.length=0;
    let out;
    await run({user:{id:1,status:'active'},body:{question,context,menus:['board','ask','calc','cart','settle','worklog']},is:()=>true,get:()=>null},
      {set(){},once(){},json:r=>{out=r;},sendStatus:code=>assert.fail('HTTP '+code)});
    context=out.context;
    assert.doesNotMatch(JSON.stringify(out),/모의|NaN|undefined/);
    return out;
  }
  return {ask,calls,days};
}

test('휴무 양자택일은 전 대화와 모델 출발 오분류에 관계없이 질문한 날의 앱 자료로 먼저 답한다',async()=>{
  for(const model of [null,'출발시각','출근준비','휴무판단'])for(const text of [
    q,q.normalize('NFD'),q.replace('크리스','크리\u200b스').replace('휴무','휴\u200b무').replaceAll('나을까','낳을까'),
    '금요일 휴무 신청할지 말지','25일 쉬는 게 나아, 일하는 게 나아?', '성탄절에 쉴지 출근을 할지 고민돼',
    '12/25 안 쓸까, 휴무를 낼까?', '12월 25일에 연차 써 말아?'
  ]){
    const {ask,calls}=sandbox({model});
    await ask('오늘 몇 시에 출발해야 해?');
    const r=await ask(text);
    assert.equal(r.context?.iso,'2026-12-25',text);
    assert.equal(r.context.objective,'timeoff');
    assert.match(r.answer,/12월 25일.*미리 휴무/);
    assert.equal(r.detailsLabel,'판단 근거 보기');
    assert.match(r.details,/근무 가능성.*70%.*09:50/s);
    assert.match(r.details,/4명/);
    assert.doesNotMatch(r.answer,/70%|09:50|4명|평균|계산기/);
    assert.ok(r.answer.length<=85);
    assert.doesNotMatch(r.answer,/[?？]|출발|스페어|출근 시간|신청했어요|승인 확률/);
    assert.deepEqual(r.choices.map(c=>[c.menu,c.date]),[['ask','2026-12-25']]);
    assert.ok(!r.followups?.length);
    assert.deepEqual(calls.sort(),['202612','work']);
  }
});

test('휴무 의견은 신청 추이와 근무 예상을 따르되 자세한 수치는 펼쳐 볼 때만 제공한다',async()=>{
  const {ask,days}=sandbox();
  const day=days[1],row=day.line.rows[0];
  const question='크리스마스에 휴무를 쓰는 게 좋을까?';
  row.prob=53;
  row.seq=70;
  day.line.rows.push(...Array.from({length:69},(_,i)=>({name:'모의'+i,seq:i+1,prob:81})));
  day.applies=Array.from({length:19},(_,i)=>({name:'모의'+i,kind:'휴무'}));
  const r=await ask(question);
  assert.match(r.answer,/12월 25일.*많.*미리/);
  assert.ok(r.answer.length<=80);
  assert.doesNotMatch(r.answer,/[?？%]|번째|평균|19명|대바|시각|[0-9]:|사유|이유/);
  assert.equal(r.detailsLabel,'판단 근거 보기');
  for(const fact of ['70번째','53%','19명','09:50'])assert.equal(r.details.split(fact).length,2);
  day.applies=[];
  const flexible=await ask(question);
  assert.match(flexible.answer,/기다려/);
  assert.doesNotMatch(flexible.answer,/많|서두/);
  row.prob=8;
  const brief=await ask('그냥 결론만 말해줘');
  assert.match(brief.answer,/12월 25일.*아껴/);
  assert.equal(brief.answer.split('.').length,2);
  assert.match(brief.details,/8%/);
  assert.match((await ask('안 써도 될까?')).answer,/신청하지 않아도.*낮/);
  const hypothetical=await ask('아프면?');
  assert.match(hypothetical.answer,/12월 25일.*무리하지/);
  assert.doesNotMatch(hypothetical.answer,/아프시다니|[?？]/);
});

test('비교 뒤에 이유, 신청 여부, 새 날짜와 새로운 주제를 구분한다',async()=>{
  const {ask,days}=sandbox();
  await ask(q);
  days[1].line.rows[0].prob=20;
  assert.match((await ask('왜?')).answer,/아까 70%에서 지금 20%/);
  assert.match((await ask('그럼 안 쓰면?')).answer,/신청하지 않아도.*낮아요/);
  assert.match((await ask('그럼 쓰면?')).answer,/승인 여부/);
  const low=await ask('그럼 26일은?');
  assert.match(low.answer,/12월 26일.*낮아/);
  assert.match(low.details,/12월 26일.*29%/s);
  assert.match(low.answer,/아껴/);
  assert.match((await ask('그날 신청자 몇 명이야?')).answer,/12월 26일.*1명/);
  assert.match((await ask('너는 무슨 일들을 할 수 있어?')).answer,/디디.*순번/s);
});

test('신청 대기와 승인을 먼저 확인하고 예측을 승인 가능성으로 쓰지 않는다',async()=>{
  for(const [status,pattern] of [['ok',/승인/],['wait',/대기/],['no',/반려/]]){
    const {ask}=sandbox({status});
    const r=await ask(q);
    assert.match(r.answer,pattern);
    assert.doesNotMatch(r.answer,/%|미리 휴무|미리 신청/);
    assert.ok(!r.choices.some(c=>c.date));
  }
});

test('두 날짜를 한 번에 비교하고 근거를 다시 볼 수 있다',async()=>{
  const {ask}=sandbox();
  for(const text of ['25일이랑 26일 중 언제 쉬는 게 나아?', '크리스마스와 26일 중에 어느 날 쉴까?']){
    const r=await ask(text);
    assert.match(r.answer,/26일은 29%.*25일은 70%/);
    assert.equal(r.followups.length,2);
    assert.equal((await ask(r.followups[1].question)).context.iso,'2026-12-25');
  }
  assert.match((await ask('그날이랑 26일 중 언제가 나아?')).answer,/26일은 29%.*25일은 70%/);
});

test('모델의 출발시각 표지가 휴무 질문에 출발 도구를 붙이지 않는다',async()=>{
  const r=await selectServices({deps:{understand:async()=>['출발시각']},uid:1,question:'휴무인지 궁금해',ai:()=>assert.fail('cloud')});
  assert.equal(r,null);
});
