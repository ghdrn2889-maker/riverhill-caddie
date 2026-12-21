import test from 'node:test';
import assert from 'node:assert/strict';
import {styleRequest,styleReply} from '../src/didi-style.mjs';

test('대화 방식만 따로 부탁할 때 말투를 바꾼다',()=>{
  const phrases={
    warm:['디디야, 말투가 너무 딱딱해.', '넌 말투가 왜 이렇게 딱딱해?', '조금만 더 다정하게 말해 줄래?',
      '말투를 따뜻하게 바꿔 줘', '다정하게', '너무 딱딱해', '대답이 로봇 같아', '사람처럼 이야기해 주세요',
      '좀 더 상냥하게 대답해 줘', '지금보다 약간 더 친절하게 얘기해 줄 수 있어?', '저한테 다정하게 말해줘','좀 더 다정하게 부탁할게'],
    brief:['답이 너무 길어요','디디야 부탁인데 짧게 해줘','대답을 좀 줄여 줘', '본론만',
      '앞으로는 핵심만 알려줘','답변 간단히 부탁해요', '너무 길어', '말이 길다', '한 줄로 말해줘'],
    normal:['평소처럼', '다시 원래 말투로 말해줘', '기본 말투로 돌아와', '답변을 원래대로 해 줘']
  };
  for(const [style,list] of Object.entries(phrases))
    for(const text of list)assert.equal(styleRequest(text),style,text);
});

test('조회·건강·날씨·인용·부정·혼합 질문에서는 말투 선호를 추정하지 않는다',()=>{
  for(const text of [null,'너는 무슨 일들을 할 수 있어?', '지금 너무 차가워', '그린이 딱딱하네',
    '목이 딱딱해', '옷 따뜻하게 입어야 할까?', '따뜻하게', '따뜻하게 해 줘', '내일 길이 많이 막힐까?',
    '설명은 짧게 하지마','딱딱한 게 아니야', '“짧게 말해 줘”', '아파서 짧게 말해줘', '말이야?',
    '날씨는 간단히 알려줘','휴무 말고 결론만', '더 자세히', '원래대로 내일도 일할까?', '좀'.repeat(70)])
    assert.equal(styleRequest(text),undefined,String(text));
});

test('승인된 말투만 적용하고 숫자·기간·예상·원본 자료·버튼을 보존한다',()=>{
  const work='본배치 기준 2부 18번으로 근무가 잡혔어요.\n티오프 10:15';
  const forecast='골프장 하루 예보를 보니 비 소식이 있네요.\n최저 -2°C · 최고 8°C · 최대 강수 확률 65%';
  const warning='본배치 기준 20팀이에요. 당일에 바뀔 수 있어요.';
  const rows=[
    {answer:'내일 · 12/22\n'+work+'\n\n'+forecast+'\n\n'+warning,context:{intent:'both'}},
    {answer:'내일 · 12/22\n2부 배치표 22번이시네요. 지금은 스페어 3번이고, 앞에 2명이 기다리고 있어요.\n본배치 기준 19팀이에요. 당일에 바뀔 수 있어요.',context:{intent:'work'}},
    {answer:'내일 · 12/22\n본배치 기준 2부 20번이고, 스페어 1번이에요.\n바로 다음 차례예요.',context:{intent:'work'}},
    {answer:'2026년 12월 24일\n'+forecast,context:{intent:'bundle',ids:['weather']}},
    {answer:'2026년 12월 23일\n순번 계산기에서는 1·2부 합산 예상 순번은 앞에서 2번째예요. 출근하실 경우 근무 가능성은 48%예요. 실제 배치 순서는 아직 미정이에요.',
      uncertain:true,context:{intent:'bundle',ids:['work']}},
    {answer:'2026년 12월\n순수익은 -25,000원이에요.\n수입 50,000원에서 지출 75,000원을 뺐어요.',
      context:{intent:'bundle',ids:['pay']},report:{key:'2026-12',o:{tip:true,exp:true}}},
    {answer:'2026년 12월 20일 카트 사진 2장이에요. 누르시면 크게 보실 수 있어요.',context:{intent:'photos'},photos:[{},{}]},
    {answer:'2026년 12월 20일\n0174번 카트를 타셨어요.\n사진은 모두 2장이에요.\n“전후 비교”를 누르면 두 사진을 나란히 볼 수 있어요.',
      context:{intent:'bundle',ids:['gallery']},photos:[{},{}]}
  ];
  const facts=s=>s.match(/-?\d+(?:[,:./]\d+)*[°%]?|스페어|순수익|예상|미정|당일에 바뀔 수 있어요|“.+?”/g);
  for(const row of rows){
    const base=Object.freeze({...row,followups:[{label:'선택'}]});
    for(const mode of ['normal',undefined,'unknown'])assert.equal(styleReply(base,mode),base);
    const short=styleReply(base,'brief');
    assert.ok(short.answer.length<base.answer.length,short.answer);
    for(const result of [short,...[0,1,2].map(n=>styleReply(base,'warm',n))]){
      assert.notEqual(result.answer,base.answer,base.answer);
      assert.deepEqual(facts(result.answer),facts(base.answer));
      assert.deepEqual(result,{...base,answer:result.answer});
      assert.doesNotMatch(result.answer,/[?？]|\p{Extended_Pictographic}/u);
    }
  }
  assert.equal(new Set([0,1,2].map(n=>styleReply(rows[0],'warm',n).answer)).size,3);
});

test('기능 안내는 간단히 물어봐도 주요 기능을 말하고 예문을 펼쳐 볼 수 있다',()=>{
  const intro='저는 캐디님 곁에서 일정을 챙기는 디디예요!';
  const body='근무 순번, 날씨, 휴무, 사진, 수익 PDF를 도와드려요.';
  const example='“내일 몇 번이야?”처럼 편하게 물어보세요.';
  const out={capabilities:true,answer:[intro,body,example].join('\n')};
  assert.deepEqual(styleReply(out,'brief'),{capabilities:true,answer:'디디가 '+body,details:example,detailsLabel:'자세히 보기'});
  const warm=styleReply(out,'warm').answer;
  assert.ok(warm!==out.answer&&warm.includes(body)&&warm.endsWith(example));
});

test('민감한 대화, 메모, 승인되지 않은 문구와 안전 안내에는 개입하지 않는다',()=>{
  const weather='골프장 하루 예보를 보니 비 소식이 있네요.';
  for(const out of [
    {answer:weather,context:{intent:'bundle',ids:['weather','memo']}},
    {answer:weather,context:{intent:'work',objective:'timeoff'}},
    {answer:weather+'\n예보만으로 근무 취소 여부를 알 수 없어요.',context:{intent:'weather'}},
    {answer:'“'+weather+'”',context:{intent:'weather'}},
    {answer:weather,context:{intent:'work'},choices:[{menu:'ask'}]},
    {answer:weather,context:{intent:'work'},details:'판단 근거'},
    {answer:weather,context:{intent:'work'},action:'submit'},
    {answer:'로그인 정보는 보내지 않아요.'}
  ])for(const mode of ['warm','brief'])assert.equal(styleReply(out,mode),out);
});
