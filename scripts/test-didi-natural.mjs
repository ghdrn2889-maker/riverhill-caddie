import {test} from 'node:test';
import assert from 'node:assert/strict';
import {room,now} from './didi-check/fixture.mjs';
import {prepareQuestion} from '../src/didi-turn.mjs';
import {photoSide} from '../src/didi-photos.mjs';
import {socialTurn} from '../src/didi-persona.mjs';

async function ask(...questions){
  const r=room(false);
  try{
    let result;
    for(const q of questions){
      result=await r.ask(q);
      assert.equal(result.invalid,false);
      assert.equal(result.asked,0);
      assert.doesNotMatch(JSON.stringify(result),/비공개신청인|모의회원|모의동료/);
    }
    return result;
  }finally{r.close()}
}

test('Addressing the assistant first does not resume prior work or read personal records',async()=>{
  for(const q of ['너부터 소개해 봐','디디야, 너부터 자기소개 부탁해!','당신부터 이름이 뭔지 알려 줘']){
    const r=await ask('모레 순번 알려줘',q);
    assert.match(r.answer,/디디/);
    assert.deepEqual(r.calls,[]);
  }
  assert.notEqual(socialTurn('너부터 소개하지 마')?.reply?.context?.social,'intro');
  assert.notEqual(socialTurn('다른 회원부터 소개해 줘')?.reply?.context?.social,'intro');
});

test('Sky conditions inherit the selected day without treating names or pictures as forecasts',async()=>{
  for(const q of ['같은 날 필드 하늘 어때?', '그날 골프장 하늘 상태는 좀 어떨까요?', '모레 코스에 하늘은 흐릴까?']){
    const r=await ask('모레 내 근무 순번은?',q);
    assert.equal(r.date,'2026-12-23');
    assert.match(r.answer,/54%/);
    assert.deepEqual(r.calls,['weather']);
  }
  for(const q of ['김하늘 수입은?','하늘 사진 보여줘','골프장 하늘이 왜 파란지 알아?'])
    assert.equal(prepareQuestion(q,now),q);
});

test('Seasonal format and one’s own turn use the same day and the actual source of each fact',async()=>{
  const r=await ask('내일 단부제라던데 제 순번은 몇 번인가요?');
  assert.match(r.answer,/본배치 기준 2부 18번/);
  assert.doesNotMatch(r.answer,/단부제예요/);
  const c=await ask('내일 내 차례는?', '아니, 모레 단부제면 제 차례가 어디쯤이에요?');
  assert.equal(c.date,'2026-12-23');
  assert.match(c.answer,/1·2부 합산 예상 순번.*48%/);
  assert.doesNotMatch(c.answer,/18번|단부제예요/);
  for(const q of ['내일 근무는 단부제야?', '내일 단부제인지 알려줘. 순번은 빼고', '내일 단부제면 내 순번 보지마']){
    assert.doesNotMatch((await ask(q)).answer,/18번|10:15/);
  }
});

test('Handover and return comparison keeps explicit before-only and after-only constraints',async()=>{
  for(const q of ['12월 18일 클럽 맡고 돌려줄 때 사진 나란히 봐 줘',
    '12월 18일 골프채 맡았을 때랑 돌려드릴 때 사진 비교해 주세요']){
    const r=await ask(q);
    assert.equal(r.compared,true);
    assert.deepEqual(r.photos,['club/before','club/after']);
  }
  assert.equal(photoSide('맡고 나서 돌려줄 때 사진만'),'after');
  assert.equal(photoSide('맡을 때 말고 돌려줄 때'),'after');
  assert.equal(photoSide('받았을 때 찍은 사진만'),'before');
  assert.equal(photoSide('건네받은 직후의 사진만'),'before');
  assert.deepEqual((await ask('12월 18일 클럽 맡을 때 사진만 보여주세요')).photos,['club/before']);
  assert.deepEqual((await ask('12월 18일 골프채 돌려드릴 때 사진만 보여줘')).photos,['club/after']);
});
