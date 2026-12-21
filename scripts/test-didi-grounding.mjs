import test from 'node:test';
import assert from 'node:assert/strict';
import {room} from './didi-check/fixture.mjs';
import {matchesPeriod} from '../src/didi-grounding.mjs';
import {executeRequest} from '../src/didi-plan.mjs';

test('a proposed shift breakdown cannot displace an explicit total including tips',async()=>{
  const deps={ledger:{summary:()=>({rows:[{date:'2026-12-18',revenue:100000,tip:30000}],
    expenses:[{date:'2026-12-18',amount:5000}]})}};
  for(const question of ['12월 18일 팁을 포함해 총 얼마 받았어?','12월 18일 팁 포함 총수입은?']){
    const v=await executeRequest({deps,uid:1,question,now:Date.parse('2026-12-21T00:00Z'),
      selected:{readers:['breakdown'],subjects:[],expenses:true,noTip:true}});
    assert.deepEqual(v.context.ids,['pay']);assert.match(v.answer,/130,000원/);
    assert.doesNotMatch(v.answer,/125,000원/);
  }
});

async function ask(...questions){
  const r=room();
  try{let answer;for(const q of questions)answer=await r.ask(q);return answer}finally{r.close()}
}
test('말끝이 달라도 날짜 정정은 기존 목적만 이어받는다',async()=>{
  for(const q of ['내일이 아니라 모레 거야','정정할게 모레로 볼래','앗 잘못 말했어. 모레로 다시 알려줘']){
    const w=await ask('내일 내 순번',q);
    assert.equal(w.date,'2026-12-23');assert.ok(w.calls.includes('work'));assert.ok(!w.calls.includes('journal'));
    const t=await ask('내일 날씨',q);
    assert.deepEqual(t.calls,['weather']);assert.equal(t.date,'2026-12-23');
  }
  assert.equal((await ask('내일 날씨','아니 1월 1일 기준으로 다시 봐줘')).date,'2027-01-01');
});
test('다른 사진이나 없는 카트 참조로 정산을 열지 않는다',async()=>{
  const one='12월 12일 카트 사진';
  for(const q of ['아까 클럽 사진 본 날 내 수익은?','아까 31번 카트 사진 본 날 내 수익은?'])
    assert.deepEqual((await ask(one,q)).calls,[]);
  const v=await ask(one,'12월 18일 클럽 사진','아까 클럽 사진 본 날 팁 포함 수입은?');
  assert.equal(v.date,'2026-12-18');assert.match(v.answer,/190,000원/);
});
test('제외한 업무와 일지의 자료는 읽지 않는다',async()=>{
  for(const q of ['12월 18일 지출만 알려줘','12월 18일 카트 사진 말고 그날 수익 보여줘'])
    assert.deepEqual((await ask(q)).calls,['ledger']);
  assert.deepEqual((await ask('내 수입 말고 12월 18일 카트 번호만 알려줘')).calls,['photos']);
});
test('정산서의 지출 제외는 금액과 내역을 PDF에 싣지 않는다',async()=>{
  const a=await ask('이번 달 지출 빼고 수익만 PDF로 받아볼래');
  assert.ok(a.pdf);assert.equal(a.reportCosts,0);assert.equal(a.includeCosts,false);
  assert.match((await ask('12월 18일 지출을 빼고 실제로 손에 남은 수입은 얼마야?')).answer,/165,000원/);
});
test('날짜가 다른 정산서나 사진은 첨부할 수 없다',()=>{
  const d='2026-12-18';
  assert.equal(matchesPeriod({context:{period:d},report:{key:'2026-12'}},d),false);
  assert.equal(matchesPeriod({context:{period:d},photos:[{file:'cart_2026-12-12_x.jpg'}]},d),false);
  assert.equal(matchesPeriod({context:{period:'2026-12-12'}},d),false);
});
