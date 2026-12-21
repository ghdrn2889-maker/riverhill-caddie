import assert from 'node:assert/strict';
import test from 'node:test';
import { didiChat } from '../src/didi.mjs';

// Exercise the real route with an in-memory forecast only. No model or external data.
const now=Date.parse('2026-12-21T10:00+09:00');
const me='모의본인',next='2026-12-22',holiday='2026-12-25';
const confidential=/모의|비공개|연락처|010-|사유|병가|휴가|NaN|undefined/;
const question='크리스마스에 휴무를 쓰는 게 좋을까?';
function session({status,third=false}={}){
  let context;
  const rows=[me,'예시별빛','예시하늘','예시구름','비공개','모의신청'].map((name,i)=>({
    name,seq:i+1,prob:[91,10,7,1,0,0][i],probB:[81,6,3,0,0,0][i],phone:'010-0000-0000'
  }));
  const boardRows=rows.slice(0,5).map((r,i)=>({...r,no:i+1,work:!i,tee:i?'':'09:35'}));
  const applications=n=>Array.from({length:n},(_,i)=>({name:'모의동'+'가나다라'[i],kind:'휴무',subject:'비공개 사유'}));
  const day={iso:holiday,danbu:true,seenAt:now-60000,teams:{1:{pred:1,booked:1}},
    line:{part:'1',rows,cut:1,cutB:1,all:{pred:1,booked:1}},
    applies:[...applications(4),{name:'모의신청',kind:'휴가',subject:'비공개 사유'},
      {name:'모의동료',kind:'휴무',cancelled:1}]};
  const days=[{iso:next,isBoard:true,applies:[],seenAt:now-10000},day,
    {iso:'2026-12-26',line:{part:'1',rows:[{name:me,seq:1,prob:10}]},applies:applications(1)},
    {iso:'2026-12-28',line:{part:'1',rows:[{name:me,seq:1,prob:72}]},applies:applications(2)}];
  const f={ok:true,me,part:'1',at:now,boardISO:next,board:{1:{rows:boardRows,cut:1,added:{n:1}}},
    mine:{part:'1',no:1,work:true},ring:{from:holiday,names:rows.map(r=>r.name)},days};
  const handler=didiChat({now:()=>now,getProfile:()=>({board_name:me,caddie_type:third?'part3':'house',part:'1'}),
    requestList:()=>({ok:true,list:status?[{date:'20261225',kind:'휴무',state:status}]:[]}),
    forecastFor:()=>structuredClone(f),provisionalCardFor:()=>null,weather:{getDaily:()=>({})},
    swapSafety:()=>({allows:n=>n!=='비공개'})});
  async function ask(q){
    let out;
    await handler({user:{id:4,role:'member',status:'active'},get:()=>null,is:()=>true,
      body:{question:q,context,menus:['board','ask','calc']}},
      {set(){},once(){},json:v=>{out=JSON.parse(JSON.stringify(v));},sendStatus:s=>assert.fail('HTTP '+s)});
    assert.ok(out?.answer,q);
    assert.doesNotMatch(JSON.stringify(out.presentation??null),confidential);
    assert.doesNotMatch(JSON.stringify(out.context??null),/예시|모의|presentation|branches/);
    context=out.context;
    return out;
  }
  return {ask,f,day,rows};
}

function display(out,kind){
  const p=out.presentation;
  assert.equal(p?.defaultView,kind,out.answer);
  assert.ok(p.columns.length>=2&&p.columns.length<=4&&p.rows.length&&p.rows.length<=8);
  assert.ok(p.rows.every(row=>row.length===p.columns.length&&row.every(x=>typeof x==='string'&&x.length)));
  assert.ok(p.map.branches.length>=2&&p.map.branches.length<=5);
  for(const b of p.map.branches)assert.ok(b.label&&b.items.length>=1&&b.items.length<=4);
  if(p.bars){
    assert.equal(p.unit,'%');
    assert.ok(p.bars.every(n=>Number.isInteger(n)&&n>=0&&n<=100));
    assert.deepEqual(p.rows.map(row=>row.at(-1)),p.bars.map(n=>n+'%'));
  }
  return p;
}
test('휴무 후보는 추천 순으로 비교하고 후속 질문은 원래 순서를 따른다',async()=>{
  const {ask}=session();
  const out=await ask('앞으로 휴무를 쓰면 좋을 날들을 둘러본 뒤 나한테 추천해줘');
  const p=display(out,'bars');
  assert.deepEqual(p.rows,[['12월 25일(금)','4명','91%'],['12월 28일(월)','2명','72%']]);
  assert.match(p.subtitle,/본배치/);
  assert.match((await ask('두 번째는 왜?')).answer,/28일.*72%/);
});
test('상담은 짧은 결론을 보존하며 마인드맵에는 출근 가정과 집계된 숫자만 보인다',async()=>{
  const {ask}=session();
  const out=await ask(question),p=display(out,'map');
  assert.match(out.answer,/미리/);
  assert.doesNotMatch(out.answer,/91%|4명/);
  assert.deepEqual(p.rows,[['예상 순번','단부제 1번째'],['근무 가능성','91%'],['카페 휴무 신청','4명'],['다른 2일 평균','1.5명']]);
  assert.match(p.subtitle,/출근을 가정/);
  assert.match(JSON.stringify(p.map),/평균보다 많은/);
  assert.equal((await ask('그냥 결론만 말해줘')).presentation,undefined);
});
test('처리 중인 신청, 몸이 아픈 사정, 누락된 자료에는 예측 그림을 덧붙이지 않는다',async()=>{
  for(const status of ['wait','ok','no'])assert.equal((await session({status}).ask(question)).presentation,undefined);
  const {ask,f}=session();
  assert.equal((await ask('몸이 아파서 크리스마스에 쉴까?')).presentation,undefined);
  f.days=[];
  assert.equal((await ask(question)).presentation,undefined);
  assert.equal((await ask('대바할 사람 추천해줘')).presentation,undefined);
});
test('대바는 같은 대화의 날짜만 이어받고 현재 예약과 예상 수치를 새로 그린다',async()=>{
  const {ask,day,rows}=session({third:true});
  day.shifted=1;
  await ask('크리스마스에 내 근무 순번 알려줘');
  const out=await ask('그날 휴무를 안쓰고 대바하면 좋을 스페어를 추천해줘');
  const p=display(out,'table');
  assert.deepEqual(p.rows,[['예시구름님','3번','1%'],['예시하늘님','2번','7%'],['예시별빛님','1번','10%']]);
  assert.match(p.summary,/통합 순번/);
  assert.match(p.summary,/받아야.*시간표/);
  assert.match(p.subtitle,/예상 팀 수.*91%/);
  rows[3].gaOff='병가';
  const refreshed=display(await ask('그럼 현재 예약 기준으로 한 분만'),'table');
  assert.deepEqual(refreshed.bars,[3]);
  assert.match(refreshed.subtitle,/현재 예약.*81%/);
  assert.doesNotMatch(JSON.stringify(refreshed),/예시구름|예시별빛/);
});
test('본배치의 뒤쪽 자리는 번호 표만 제공하고 근무 확률을 만들지 않는다',async()=>{
  const {ask}=session();
  const p=display(await ask('내일 대바하기 좋은 캐디를 표로 보여줘'),'table');
  assert.deepEqual(p.rows,[['예시구름님','3번','4번'],['예시하늘님','2번','3번']]);
  assert.equal(p.bars,undefined);
  assert.doesNotMatch(JSON.stringify(p),/%|예시별빛/);
  assert.match(p.summary,/예약.*받아야/);
});
test('예상 순번을 모르는 날은 숫자로 지어내지 않고 확인된 근무 가능성만 그린다',async()=>{
  const {ask,f}=session();
  delete f.ring;
  const p=display(await ask('크리스마스에 대바할 분을 그래프로 보여줘'),'bars');
  assert.deepEqual(p.columns,['캐디','근무 가능성']);
  assert.deepEqual(p.bars,[1,7,10]);
  assert.match(p.summary,/미정/);
  assert.doesNotMatch(JSON.stringify(p),/스페어 \d+번/);
});
