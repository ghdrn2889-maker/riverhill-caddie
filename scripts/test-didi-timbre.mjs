// All replies use the real offline chat handler and synthetic records.
import test from 'node:test';
import assert from 'node:assert/strict';
import { didiChat } from '../src/didi.mjs';
import { settlement } from '../src/didi-tools.mjs';

const today='2026-12-21', tomorrow='2026-12-22';
function fixture(extra={}) {
  const run=didiChat({
    now:()=>Date.parse(today+'T10:00:00+09:00'),retainDays:()=>45,
    getProfile:()=>({board_name:'가상회원',part:'2',commute_min:25}),
    forecastFor:()=>({ok:true,me:'가상회원',boardISO:tomorrow,
      mine:{no:17,part:'2',work:true,tee:'11:35'},board:{2:{teams:22}},
      days:[{iso:tomorrow,isBoard:true}]}),
    commute:()=>({leave:'10:20',arrive:'10:45',standby:'11:15'}),
    weather:{getDaily:async()=>({[tomorrow]:{code:1,lo:-4,hi:5,pop:21}})},
    ...extra
  },async()=>null);
  return async(question,context)=>{
    let reply;
    await run({user:{id:731,status:'active',role:'member'},body:{question,context},
      is:()=>true,get:()=>null},{set(){},once(){},json:r=>{reply=r;},sendStatus:n=>assert.fail('HTTP '+n)});
    assert.ok(reply?.answer);
    assert.doesNotMatch(reply.answer,/가상회원|undefined|NaN|!!|\p{Extended_Pictographic}/u);
    return reply;
  };
}

test('인사와 응원은 짧게 하고 이어진 근무·날씨 조회에서는 인사를 반복하지 않는다',async()=>{
  const ask=fixture();
  for(const q of ['안녕','누구야','오늘 너무 힘들어']) {
    const r=await ask(q);
    assert.ok(r.answer.length<=90);
    assert.match(r.answer,/디디/);
    assert.match(r.answer,/요[.?]$/);
  }
  const a=await ask('내일 내 근무 순번은?');
  const b=await ask('날씨는?',a.context);
  assert.match(a.answer,/본배치.*17번[\s\S]*11:35/);
  assert.match(b.answer,/맑음[\s\S]*-4°C.*5°C.*21%/);
  assert.doesNotMatch(a.answer+b.answer,/반가워|안녕하세요|톡!|노란 가방/);
});

test('출발을 물으면 출발 시각부터 짚고 도착·백대기·티오프도 구분한다',async()=>{
  const r=await fixture()('내일 몇 시에 나가야 하고 뭐 입어?');
  assert.equal(r.answer.match(/\d\d:\d\d/)?.[0],'10:20');
  for(const t of ['10:20 출발','10:45 도착','11:15 백대기','티오프 11:35','방한 장갑'])assert.ok(r.answer.includes(t),t);
});

test('순수익을 먼저 말하고 지출만 등록된 기간은 확정 수입이 없다고 밝힌다',()=>{
  const rows=[{date:today,revenue:120000,tip:13000}];
  const deps={ledger:{summary:()=>({rows,expenses:[{date:today,amount:7000}]})}};
  const read=tip=>settlement(deps,731,today,false,{tip,exp:true}).answer;
  assert.match(read(true),/^.*순수익은 126,000원.*\n.*133,000원.*7,000원/);
  assert.match(read(false),/^.*순수익은 113,000원.*\n.*팁을 뺀.*120,000원/);
  rows.length=0;
  assert.match(read(true),/확정된 수입 내역이 없어요[\s\S]*7,000원.*-7,000원/);
  assert.doesNotMatch(read(true),/수입 0원|캐디피 0원/);
});

test('같은 카트의 전후 사진이 모두 있을 때만 나란히 보기 안내를 한다',async()=>{
  const photos={intake:['cart_'+today+'_intake_demo.jpg'],'exit#2':['cart_'+today+'_exit-2_demo.jpg']};
  const ask=fixture({cartcheck:{photoHistory:()=>[{date:today,carts:[{no:'28'},{no:'33'}],photos}]}});
  const q='오늘 카트 번호랑 카트 전후 사진 보여줘';
  const split=await ask(q);
  assert.equal(split.photos.length,2);
  assert.doesNotMatch(split.answer,/나란히/);
  assert.match(split.answer,/크게/);
  photos.exit=['cart_'+today+'_exit_demo.jpg'];
  const paired=await ask(q);
  assert.equal(paired.photos.length,3);
  assert.match(paired.answer,/전후 비교.*나란히/);
});
