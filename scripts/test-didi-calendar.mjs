import test from 'node:test';
import assert from 'node:assert/strict';
import {didiChat} from '../src/didi.mjs';
import {calendarQuestion} from '../src/didi-calendar.mjs';
import {kst} from '../src/didi-ai.mjs';

const now=Date.parse('2026-12-21T00:01:00+09:00'), xmas='2026-12-25';
function fixture(understand) {
  const hits={daily:0,hourly:0,work:0};
  const days=Array.from({length:12},(_,i)=>({iso:kst(now,i),line:{rows:[{name:'회원',prob:40+i}]}}));
  const t=didiChat({now:()=>now,understand,getProfile:()=>({board_name:'회원'}),
    forecastFor:()=>{hits.work++;return {ok:true,me:'회원',days,boardISO:'2026-12-22',mine:{no:87,work:true,tee:'06:32'}};},
    provisionalCardFor:()=>({date:'2026-12-23',part:'2부',pos:98,tee:'08:47'}),
    weather:{getDaily:async()=>{hits.daily++;return Object.fromEntries(days.map(({iso},i)=>[iso,{code:1,pop:20+i,lo:1,hi:10+i}]));},
      getHourly:async()=>{hits.hourly++;return {hours:[{date:xmas,wind:96}]};}},
    dutyForToday:()=>null,rounds:()=>null},async()=>null);
  async function ask(question,prev) {
    let result;
    await t({user:{id:1,status:'active'},is:()=>true,get:()=>null,body:{question,context:prev?.context}},
      {set(){},once(){},json(r){result=r;},sendStatus(n){result=n;}});
    assert.ok(result?.answer,question+' '+result);
    assert.doesNotMatch(result.answer,/undefined|NaN/);
    return result;
  }
  return {ask,hits,days};
}
test('KST 기준 명절과 요일은 모델이 없어도 같은 날짜의 자료만 조회한다',async()=>{
  for(const understand of [undefined,async()=>['근무기록'],async()=>['순번배치']]){
    const {ask,days}=fixture(understand);
    for(const q of ['크리스마스에 관한 업무 내용 좀 알려줘','성탄절에 내 근무 순서는?', '이번 주 금요일 출근해야 해?',
      '크리스마스에 나 일해?', 'X-mas 내 배치표','12월 25일 금요일 근무', '이번주 금요일 크리스마스 내 업무 알려줘','나 4일 뒤에 일해?']) {
      const r=await ask(q);
      assert.equal(r.context?.iso,xmas,q+' '+r.answer);
      assert.match(r.answer,/44%.*미정/);
      assert.doesNotMatch(r.answer,/87번|98번|06:32|08:47|12월 22일|근무일지/);
    }
    days[4].line.rows[0].prob=72;
    assert.match((await ask('성탄절 근무')).answer,/72%/);
  }
});
test('순번 계산기와 같은 조 순서를 쓰고 가배치 제외 인원을 세지 않는다',async()=>{
  const {ask,days}=fixture();
  const rows=[{name:'제외',prob:95,seq:1,gaOff:true},{name:'회원',prob:62,seq:4},
    {name:'다른사람',prob:50,seq:3},{name:'또다른사람',prob:10,seq:2}];
  days[4].line.rows=rows;
  const r=await ask('크리스마스 근무 순번은?');
  assert.match(r.answer,/예상 조 순서로 3번째.*62%.*미정/);
  assert.doesNotMatch(r.answer,/다른사람|제외/);
  assert.deepEqual(rows.map(r=>r.seq),[1,4,3,2]);
});
test('짧은 답변에서 날짜를 고치고 전날·다음날로 옮겨도 날짜와 대상이 유지된다',async()=>{
  const {ask}=fixture();
  const first=await ask('내일 내 근무 순번은?');
  assert.match(first.answer,/87번/);
  const r=await ask('그럼 크리스마스에는?',first);
  assert.match(r.answer,/44%/);
  const weather=await ask('그날 날씨는?',r);
  assert.equal(weather.context.iso,xmas);assert.match(weather.answer,/24%/);
  const eve=await ask('그럼 크리스마스 이브는?',weather);
  assert.equal(eve.context.iso,'2026-12-24');assert.match(eve.answer,/23%/);
  assert.equal((await ask('성탄절 다음날은?',eve)).context.iso,'2026-12-26');
  assert.equal((await ask('그 다음날은?',weather)).context.iso,'2026-12-26');
  assert.equal((await ask('오늘 말고 크리스마스에는?',weather)).context.iso,xmas);
});
test('기간과 개인 기념일은 내일로 대체하지 않고 날짜부터 확인한다',async()=>{
  const {ask,hits}=fixture(async()=>['근무기록']);
  for(const q of ['내 생일에 근무 있어?', '기념일에 출근해?', '이번 주말 내 근무는?', '설 연휴 근무는?']){
    const r=await ask(q);
    assert.match(r.answer,/어느 하루/);
    assert.ok(!r.context?.iso);
  }
  assert.equal(hits.work,0);
  const r=await ask('내 생일 근무 순번은?');
  assert.equal((await ask('25일이야',r)).context?.iso,xmas);
});
test('날짜부터 알려줘도 다음 질문이 해당 날짜를 사용한다',async()=>{
  const {ask}=fixture();
  const first=await ask('크리스마스');
  assert.match(first.answer,/12월 25일/);
  const r=await ask('근무는?',first);
  assert.match(r.answer,/44%/);
  const cold=await ask('그날 추울까?',r);
  assert.match(cold.answer,/24%/);
  const earlier=await ask('그 전날에는?',cold);
  assert.match(earlier.answer,/23%/);
  assert.match((await ask('크리스마스 때는?',earlier)).answer,/24%/);
  assert.match((await ask('크리스마스에 우천 취소되나?')).answer,/경기과 공지/);
});
test('근무 12일, 예보 8일, 풍속 2일을 독립적으로 확인한다',async()=>{
  const {ask,hits}=fixture();
  const r=await ask('크리스마스 근무랑 날씨랑 바람 알려줘');
  assert.match(r.answer,/44%/);assert.match(r.answer,/24%/);
  assert.doesNotMatch(r.answer,/96km/);assert.match(r.answer,/풍속 정보는 없어요/);
  assert.deepEqual(hits,{work:1,hourly:0,daily:1});
  const jan=await ask('그럼 신정은?',r);
  assert.equal(jan.context.iso,'2027-01-01');
  assert.match(jan.answer,/51%/);assert.match(jan.answer,/7일 뒤까지/);
  assert.equal(hits.daily,1);
  const beyond=await ask('그 다음날은?',jan);
  assert.equal(beyond.context.iso,'2027-01-02');assert.match(beyond.answer,/11일 뒤까지/);
  assert.equal(hits.work,2);
});
test('연도·음력·날짜 경계를 평년과 다른 해에도 계산한다',()=>{
  for(const [q,iso] of [['내년 설날','2027-02-07'],['추석','2026-09-25'],['작년 성탄절','2025-12-25'],
    ['2028년 한글날','2028-10-09'],['다음 주 금요일','2027-01-01'],['글피','2026-12-24'],['지난주 화요일','2026-12-15']])
    assert.equal(calendarQuestion(q,now).text.trim(),iso,q);
});
