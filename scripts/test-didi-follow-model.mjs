// Offline development set for the follow-up role classifier. These phrases
// and expected labels are never imported by the runtime.
import assert from 'node:assert/strict';
import test from 'node:test';
import {classifyFollowup,followExampleCount} from '../src/didi-follow-model.mjs';

const examples={
  resume:[
    '아까 하던 얘기 이어서 해 봐', '원래 말하던 거로 돌아가자', '좀 전 얘기 계속하자',
    '아까 그걸로 다시 해', '하던 거 마저 볼래', '아까 물어봤던 걸로 다시',
    '그 얘기로 돌아갈래', '처음 얘기로 다시', '전에 하던 거 계속해 줘', '그걸로 다시 가자'
  ],
  explain:[
    '왜 그렇게 보는 건데?', '무슨 뜻인지 알려 줘', '그 말이 잘 이해가 안 돼', '어떻게 계산한 건지 궁금해',
    '좀 쉽게 풀어 주라', '그 이유가 뭘까', '그게 무슨 뜻이에요?', '근거를 설명해 줘',
    '어떤 기준으로 본 거야?', '왜 그런지 얘기해 줄래'
  ],
  recommend:[
    '그래서 너라면 어떻게 할 거야?', '그럼 니 생각은 어때', '뭘 추천해 줄래', '어떤 게 더 나아?',
    '나라면 어떻게 하는 게 좋겠어?', '디디가 하나만 골라 줄래', '결론은 할까 말까?', '그럼 너는 뭘 고를래',
    '조언 좀 해줄 수 있어?', '그래서 하는 편이 나을까'
  ],
  unclear:[
    '음, 그거는요?', '그게 좀...', '그건요?', '어쩌지 정말', '그럼 나는요',
    '그러면 그건?', '음 저기... 그거', '어떡하지요', '아 그거 말이야', '그래서요?'
  ],
  ack:[
    '아 그렇구나!', '응응, 알았어', '고마워요 ㅎㅎ', '이젠 알겠어', '그렇군, 고맙다',
    '아하 이제 이해했어', '감사합니다', '네네 알겠습니다', '이해됐어요', '도움이 됐네요'
  ],
  correct:[
    '아니 내가 말한 건 그게 아냐', '그런 얘기가 아닌데', '아니 잘못 알아들었네', '그게 아니라니까',
    '내가 말한 뜻이 아니야', '그거 말고 딴 거', '그건 틀린 얘기야', '디디야 질문을 잘못 이해한 것 같아',
    '그런 적 없다고', '내가 물어본 거랑 달라'
  ],
  repeat:[
    '그거 다시 한 번 알려줘', '뭐라고 그랬지?', '방금 대답을 다시 읽어줘', '한 번만 더 이야기해 줄래요',
    '못 들었는데 다시 말해 줄래?', '똑같은 거 다시 보여주세요', '아까 뭐라고 했었지?',
    '다시 한번 들려줘', '방금 답 다시 한 번', '조금 전에 한 말 다시 해줘'
  ]
};
const blocked=[
  '응','왜?', '네', '아니', '그래', '알겠는데 1월 1일은?', '오늘은?', '그럼 내일', '다음 주는?',
  '그날로 다시 할래', '금요일에 하던 거 이어서', '아까 물어봤던 11월 2일의 그걸로', '12/25',
  '그럼 크리스마스는?', '지난달 걸로 다시 알려 줘', '내일 근무가 궁금해', '그럼 날씨는요',
  '오늘 내 순번이 무슨 뜻이야', '그거 말고 내 수익 알려 줘', '고마워 근데 이번 달 정산은?',
  '병원 가야 해서', '조금 아파서', '너무 피곤해', '지쳐서 쉬고 싶어', '개인 사정이야',
  '가족이랑 약속이 있고', '몸이 안 좋아서 그래', '비가 와서 그래', '신청해 줘', '예보 다시 보여 줘',
  '아니 내 거 말고 다른 캐디 사진', '아까 카트 사진 보여줄래', '클럽 반납한 거로 다시',
  '결론은 휴무 신청을 하라는 거야?', '다시 말해주고 신청 화면 열어줘', '비밀번호 알려 줘',
  '네가 고르고 저장해 줘', '고마워 그리고 하나 더', '다시 말해 줘. 그런데 또 하나 있어',
  '그게 아니라 2부야', '정말 고마워. 근데 수입이랑 지출 차이는?', '휴가 명단 다시',
  '그냥 봐 줘', '앞에 몇 명이야', '결과 PDF로 보내줘', '다음에 볼게',
  '그 얘기 말고 다른 질문하고 싶어', '어떤 일을 할 수 있어?', '아직 안 했어', '잠깐 기다려'
];
test('가상 대화의 일곱 역할을 구분하고 비슷한 역할이 겹치면 기권한다',()=>{
  const missed=[],wrong=[],stats=[];
  let n=0,hits=0;
  for(const [label,items] of Object.entries(examples)){
    let correct=0;
    for(const text of items){
      const result=classifyFollowup(text);
      n++;
      if(result===label){hits++;correct++;}
      else if(!result)missed.push(text);
      else wrong.push({text,expected:label,result});
    }
    stats.push(label+' '+correct+'/'+items.length);
  }
  console.log('Didi follow-up training '+followExampleCount+' / development '+hits+'/'+n+
    ', abstained '+missed.length+', wrong '+wrong.length+' ('+stats.join(', ')+')');
  if(process.argv.includes('--verbose'))console.log({missed,wrong});
  assert.deepEqual(wrong,[]);
  assert.ok(hits>=0.8*n);
});
test('날짜·새 업무·휴무 사유·복합 발화는 기존 앱 처리 경로에 맡긴다',()=>{
  const failed=blocked.map(text=>[text,classifyFollowup(text)]).filter(([,id])=>id!==undefined);
  console.log('Didi follow-up abstentions '+(blocked.length-failed.length)+'/'+blocked.length);
  assert.deepEqual(failed,[]);
});
test('분류기는 과거 발화나 다른 사용자의 판단을 보관하지 않는다',()=>{
  for(const value of [null,undefined,{},[],12,'','   ','?','ㅎㅎㅎ','다시 말해 줘'.repeat(80)])
    assert.equal(classifyFollowup(value),undefined);
  const before=classifyFollowup('그게 무슨 말이에요?');
  assert.equal(before,'explain');
  for(const text of blocked)classifyFollowup(text);
  assert.equal(classifyFollowup('그게 무슨 말이에요?'),before);
});
