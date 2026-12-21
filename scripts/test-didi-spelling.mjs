import test from 'node:test';
import assert from 'node:assert/strict';
import {readSpelling} from '../src/didi-spelling.mjs';
import {normalizeDidiInput} from '../src/didi-policy.mjs';
const read=q=>readSpelling(normalizeDidiInput(q));

// Generate vowel substitutions at every position, independently of the
// server's keyboard model. Changing the vocabulary exercises new variants.
const forms=[
  ['순번','내일 # 알려줘'],['날씨','내일 # 알려줘'],['근무','내일 # 알려줘'],
  ['대바','25일 # 후보 추천해줘'],['추천','26일 대바 상대 #해줘'],
  ['휴무','25일 # 신청할까'],['스페어','그날 # 중에 대바 추천'],
  ['캐디피','8월 # 얼마야'],['정산','이번 달 # 보여줘'],
  ['그래프','월별 수익을 #로 보여줘'],['카트','0028번 # 사진'],
  ['클럽','어제 # 사진'],['사진','28번 카트 # 비교해줘']
];
function* variants(word){
  for(let i=0;i<word.length;i++){
    const code=word.charCodeAt(i)-0xac00;
    const v=Math.floor(code/28)%21;
    const vowels={0:2,1:3,2:0,3:1,4:6,5:7,6:4,7:5,8:12,12:8,13:17,17:13,18:19,19:18,20:19};
    if(v in vowels)yield word.slice(0,i)+String.fromCharCode(0xac00+code+28*(vowels[v]-v))+word.slice(i+1);
  }
}
test('업무 용어의 각 음절에 모음 오타를 만들어 정상 문장과 대조',()=>{
  let n=0;
  for(const [word,form] of forms){
    const expected=form.replace('#',word);
    assert.equal(read(expected).changed,false,expected);
    for(const variant of variants(word)){
      const q=form.replace('#',variant);
      assert.equal(read(q).text,expected,q);
      n++;
    }
  }
  assert.ok(n>=29);
});

test('겹받침, 미완성 자모, 생략, 줄임말, 띄어쓰기와 여러 오타',()=>{
  for(const [q,expected] of [
    ['내일 순ㅂㅓㄴ','내일 순번'],['25일 대바 추처ㄴ해줘','25일 대바 추천해줘'],
    ['낼 순 뻔이랑 날 시 알려줘','내일 순번이랑 날씨 알려줘'],
    ['내일순뻔이랑낤씨','내일순번이랑날씨'],
    ['내일 순뻔ㅋㅋ 알려줘',normalizeDidiInput('내일 순번ㅋㅋ 알려줘')],
    ['날시좀 알려줘','날씨좀 알려줘'],
    ['월별 수익을 그랲프로 비교해','월별 수익을 그래프로 비교해'],
    ['지금까지 내 월별 수잌을 그래푸로 보여줘','지금까지 내 월별 수익을 그래프로 보여줘'],
    ['어제 카트 사지ㄴ','어제 카트 사진'],['25일 데바할 순뻔 춫천해줘','25일 대바할 순번 추천해줘'],
    ['휴뮤가 반영이 않됬을 때 대바 상대','휴무가 반영이 안됐을 때 대바 상대'],
    ['26일에휴뮤가반영이안됬을때누구랑대바','26일에휴무가반영이안됐을때누구랑대바'],
    ['낼모레 날시','낼모레 날씨'],['２０２７년 １월 １일 날시','2027년 1월 1일 날씨']
  ]){
    assert.equal(read(q).text,expected,q);
    assert.equal(read(expected).text,expected);
  }
});

test('정상 단어와 실명, 날짜, 금액, 앞자리 0을 보존한다',()=>{
  for(const q of ['이번 달 수익과 순익 비교','순수입과 실수익','오늘 차트랑 카드','25일 대박 날까',
    '내일 정상 근무','지난달 998877원 세무사에 제출할 자료','마진 비교','클립 사진','그래그만 보여줘',
    '대바 춘천 사는 사람','신청해줘','오늘 업무와 일정','휴무 낼까','매일 출근','낼 모레 대바',
    '내일 순뻔님과 대바','그 사람들 안락처 알려줘','출금 내역','25일 대바 연락해','이번달 수천만원']){
    assert.equal(read(q).text,q,q);
  }
  assert.equal(readSpelling('그날 순뻔이랑 대바',w=>w==='순뻔').text,'그날 순뻔이랑 대바');
  const q='2027-01-01 0028번 카투 사진 3,000만원 13.5%';
  assert.equal(read(q).text,q.replace('카투','카트'));
});

test('금액이나 숫자가 불분명할 때 추측하지 않는다',()=>{
  const a=read('이번 달 순입 얼마야').clarify;
  assert.deepEqual(a.followups.map(f=>f.question),['이번 달 수입 얼마야','이번 달 순수익 얼마야']);
  for(const q of ['2ㅅ일 순번','2O일 대바 추천','2O28번 카트 사진','3O만원 수익']){
    assert.equal(read(q).clarify?.uncertain,true,q);
  }
});

test('민감어와 거절 의사는 오타가 있어도 조회로 해석하지 않는다',()=>{
  for(const q of ['비밀 번로','인증번효','로그잉 확인','휴무 신청쟈 보여줘','병가 신청쟈 확인해줘'])
    assert.equal(read(q).sensitive,true,q);
  for(const q of ['25일 대바 추천하지먀','대바 상대 추천하디마','25일 대바 추천해주지 먀','25일 데바할 순뻔 춫천하지마'])
    assert.match(read(q).clarify?.answer,/찾지 않을게요/,q);
  assert.equal(read('휴무 신청자 수').changed,false);
  assert.equal(read('다른 회원 연락차').text,'다른 회원 연락차');
  assert.ok(read('연락쳐').clarify);
});
