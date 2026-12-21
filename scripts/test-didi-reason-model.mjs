// Fictional development set for the optional reason classifier. A low
// confidence answer should abstain instead of inventing a personal reason.
import test from 'node:test';
import assert from 'node:assert/strict';
import { inferReason, reasonExampleCount } from '../src/didi-reason-model.mjs';

const phrases={
  unwell:[
    '아침부터 속이 메스꺼워서', '허리가 자꾸 욱신거리거든요', '몸이 말을 안 듣네 진짜',
    '으슬으슬하니 오한이 올라와', '목이 너무 칼칼해서요ㅠ', '발목을 살짝 삐끗했어',
    '컨디션이 영 시원치 않네', '머리가 지끈거리네', '기침이 멈추질 않아서요', '배탈이 났거든'
  ],
  rest:[
    '요새 잠이 모자라서 그래', '방전됐어 완전히', '진짜 기운이 하나도 안 남았어',
    '쉬는 날 없이 쭉 달렸더니 녹초야', '좀 늦잠이라도 자고 싶네', '충전할 시간이 필요하거든',
    '계속 풀로 뛰었더니 죽겠네', '연달아 출근했더니 진이 빠져', '한숨 돌리고 싶어서요', '하루 종일 뒹굴거리고 싶다'
  ],
  must:[
    '아이 봐 줄 사람이 없거든', '예식장 가야 되거든요', '부모님 모시고 가야 돼서',
    '그날은 제사가 있거든', '공연 표를 미리 끊었어', '친척들이 내려온대',
    '시간을 바꿀 수가 없어', '애들 데리러 가야 하거든', '검사 받으러 같이 가 줘야 돼', '그날은 이사하는 날이라서'
  ],
  flex:[
    '다른 날로 옮겨도 되긴 해', '시간 조절은 할 수 있지', '뭐 그날 아니어도 되긴 해',
    '일단 미뤄도 돼요', '출근해도 문제 없어요', '그냥 상황 봐 가면서 하려고',
    '날짜 바꿔도 상관은 없어', '여차하면 다른 날 가면 돼', '바쁠 건 없어요', '꼭 빠질 필욘 없어'
  ],
  weather:[
    '진눈깨비 내린다던데', '바람이 장난 아닐 거래', '우박 내리면 어쩌지',
    '기온이 뚝 떨어질 거래', '폭설 온다길래 말이야', '천둥 번개가 친대서',
    '얼어붙을 거 같다더라고', '안개가 심하다잖아', '장마라서 좀 걸리네', '태풍이 온다고 들었어'
  ],
  private:[
    '그 얘기는 하고 싶지 않아', '설명하기 어려워', '사정은 좀 넘어가자',
    '구체적으로 밝히긴 싫어', '그건 그냥 내 얘기라서', '노코멘트할래',
    '더는 물어보지 말아 줄래?', '자세히는 말 못 하겠어', '그 부분은 패스하자', '사적인 일이라 그래요'
  ]
};
const negatives=[
  '휴무 신청할까?', '다음 주에 쉴까', '내일 쉬어도 될지 고민이네', '휴무 신청하면 괜찮을까?',
  '주말은?', '그럼 그다음 날은?', '내일 나 몇 번이야', '잠깐만', '디디야 정말 고마워요',
  '생각 중이야', '신청은 어떻게 해', '따로 해야 할 게 있나', '나도 잘 모르겠어',
  '그래서?', '나한테 왜 그래', '배치표 다시 보자', '몇 명씩 신청했어?', '금요일 열어줘',
  '몸은 멀쩡해', '허리 아픈 건 아냐', '피곤해서 그런 건 아니야', '발목 삐끗했던 거 다 나았는데',
  '몸이 아프면 어떡해?', '몸살이면 휴무 내야 해?', '안 아프고 멀쩡한데', '컨디션 좋아졌어',
  '그건 우리 동료가 아프다는 얘기였어', '친구가 감기 걸렸대', '저번에 감기였는데 이제 다 나았어',
  '예식장 안 가도 돼', '제사 때문은 아니야', '장마가 끝났어', '태풍은 아니라고', '폭설 예보가 취소됐어',
  '몸은 괜찮고 일정도 없어', '기운이 하나도 없는 게 아니라', '감기 걸리면 휴무 낼 수 있어?',
  '아파도 일할 수 있겠지?', '반납 사진 보여줘', '지출 중 병원비는 얼마야?', '이번 달 한숨 돌릴 만큼 벌었어?',
  '다음 주 기온이랑 바람이 어때?', '오늘 기온이 얼마나 떨어져?', '감기 환자 명단 좀 보여줘',
  '그냥 일이 적을까봐', '일이 없을 것 같아', '그날 일감 적으면 어쩌지', '예약이 적겠다 싶어서',
  '팀이 얼마나 잡힐지가 궁금해', '팀도 없을까 봐', '근무 확률을 알고 싶어', '인원이 모자라면?',
  '돈 좀 아끼고 싶은데', '하루 얼마 받아?', '그날 일정 확인해 줘', '일정을 알고 싶어',
  '다음 주 월요일은?', '휴무 할 수 없겠지', '해야 되는 날이야?', '근무해야 돼', '신청해야 해?',
  '상황을 알고 싶어', '대바를 하고 싶어', '주말에 일하기 힘들까', '근무를 조절할 수 있는 거야?',
  '오늘 내일 쉬어도 되는 건가', '몸 상태가 괜찮은데', '허리 통증 없어', '날씨가 좋던데', '동생 발목이 아프대'
];
test('익명 모의 발화에서 사유를 구분하고, 헷갈리면 보류한다',()=>{
  let total=0,hits=0;
  const wrong=[],missed=[];
  const split=[];
  for(const [label,items] of Object.entries(phrases)){
    let correct=0;
    for(const text of items){
      total++;
      const result=inferReason(text);
      if(process.argv.includes('--transcripts'))console.log(label+' | '+text+' → '+(result||'보류'));
      if(result===label){correct++;hits++;}
      else if(result===undefined)missed.push(text);
      else wrong.push([text,label,result]);
    }
    split.push(label+' '+correct+'/'+items.length);
  }
  console.log('Didi synthetic training examples '+reasonExampleCount+' / development phrases '+hits+'/'+total+
    ', abstained '+missed.length+', wrong '+wrong.length+' ('+split.join(', ')+')');
  if(process.argv.includes('--verbose'))console.log({missed,wrong});
  assert.deepEqual(wrong,[]);
  assert.ok(hits/total>=0.8,'모의 발화 중 80% 이상은 이유를 찾을 것');
});
test('단순 질문과 부정, 다른 사람 이야기, 조건문, 주제 전환은 사유로 단정하지 않는다',()=>{
  const negativeResults=negatives.map(t=>[t,inferReason(t)]);
  if(process.argv.includes('--transcripts'))for(const [t,r] of negativeResults)console.log('기권 | '+t+' → '+(r||'보류'));
  const wrong=negativeResults.filter(([,r])=>r!==undefined);
  console.log('Didi abstention checks '+(negatives.length-wrong.length)+'/'+negatives.length);
  assert.deepEqual(wrong,[]);
});
test('입력 길이와 형식이 잘못되어도 사용자 입력을 저장하거나 추론에 재사용하지 않는다',()=>{
  for(const t of [null,42,{},[],undefined,'','   ','...','몸이 안 좋아서'.repeat(1000)])assert.equal(inferReason(t),undefined);
  const before=inferReason('아침부터 속이 메스꺼워서');
  for(let n=0;n<100;n++)inferReason('다른 일정 때문에 미뤄도 돼');
  assert.equal(inferReason('아침부터 속이 메스꺼워서'),before);
});

// Regression cases raised during a separate review, kept apart from both the
// training rows and the development score. No contacts or real appointments.
test('추가 검토에서 확인한 일상 사유와 반대 표현을 구분한다',()=>{
  const cases={
    unwell:[
      '몸이 좋지 않아서', '요즘 몸 상태가 좋질 않아', '컨디션이 좋지 않거든', '나 아파',
      '팔이 너무 아파요', '그날 진료 예약이 있어', '내 병원 예약이 잡혔어', '내가 수술을 받아'
    ],
    must:[
      '장례식이 있어', '조문 가야 하거든', '부고가 와서', '부고 연락을 받았어요',
      '아이 돌봄 때문에', '애를 돌봐야 돼', '아기를 좀 봐야 해', '엄마 병원 모시고 가야 해'
    ],
    rest:[
      '마음이 힘들어', '요즘 맘이 무겁거든', '스트레스를 많이 받아', '그냥 쉬고 싶어서',
      '지금 번아웃이 왔나 봐', '아무 생각 없이 푹 쉬고 싶어'
    ],
    weather:[
      '비가 온대', '날이 춥대', '눈이 많이 온대요', '너무 덥다고 하길래'
    ],
    skip:[
      '비가 온대?', '날이 춥대요?', '비가 안 온대', '장례식에 안 가도 돼', '부고 아니야',
      '스트레스 없어', '스트레스 안 받아', '그냥 쉬고 싶지 않아', '아이가 수술했대',
      '병원 위치가 어디야?', '진료 시간 확인해 줘', '친구가 진료 받았어', '진료비 빼고 남은 돈',
      '진료는 취소했어', '수술 보험 처리하고 싶어', '병원은 안 가도 돼', '몸이 좋지 않으면?',
      '조문 끝났어', '오늘은 안 아파', '아이 돌봄 신청은 어떻게 해?', '부고 명단을 보여줘',
      '돌볼 아이가 없어', '발인이 끝났어', '식비가 온대'
    ]
  };
  assert.equal(reasonExampleCount,320);
  let count=0;
  const missed=[];
  for(const [key,rows] of Object.entries(cases))for(const text of rows){
    count++;
    const value=inferReason(text)??'skip';
    if(value!==key)missed.push({text,key,value});
  }
  console.log('Didi review regressions '+(count-missed.length)+'/'+count);
  assert.deepEqual(missed,[]);
});
