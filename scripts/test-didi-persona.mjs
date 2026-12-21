import {test} from 'node:test';
import assert from 'node:assert/strict';
import {didiChat} from '../src/didi.mjs';
import {createInterpreter,selectServices} from '../src/didi-semantic.mjs';

function chat(label){
  const calls=[];
  const record=k=>()=>{calls.push(k);return null;};
  const handler=didiChat({
    now:()=>Date.parse('2026-12-21T11:00:00+09:00'),
    understand:async()=>{calls.push('classifier');return [label];},
    getProfile:record('profile'),forecastFor:record('work'),requestList:record('applications'),
    ledger:{summary:record('ledger')},weather:{getDaily:record('weather')},
    cartcheck:{photoHistory:record('photos')},wd:{workDays:record('journal')}
  },record('voice'));
  let context;
  return async q=>{
    calls.length=0;
    let result;
    await handler({user:{id:8,status:'active'},body:{question:q,context,menus:['cart','ask']},
      is:()=>true,get:()=>null},{set(){},json:v=>{result=v;},sendStatus:n=>{result={error:n};}});
    assert.ok(result?.answer,q+' '+result?.error);
    assert.deepEqual(calls,[],q);
    assert.equal(result.source,'local',q);
    assert.ok(!result.photos&&!result.report&&!result.lookup&&!result.retryAI,q);
    if(result.context)context=result.context;
    return result;
  };
}
const intro='자기소개를 해봐.';
test('기능을 묻는 말은 저장 자료나 모델을 호출하지 않고 설명으로 끝난다',async()=>{
  const ask=chat('촬영물');
  for(const q of [
    '사진을 챙겨 준다는 게 무슨 말이야?', '사진을 찾아주는 게 어떤 건지 궁금한데',
    '사진을챙겨준단게머야?', '사진을 정확히 어떻게 챙겨주는 건데',
    '사진은 조회하지 말고 설명만 해줘', '아까 말한 라운드 사진은 뭘 해준다는 거야',
    '어제 카트 사진을 찾아준다는 말이 무슨 의미예요?', '사진을 챙긴다니 뭘 해 준다는 거야?'
  ]){
    const r=await ask(q);
    assert.equal(r.context.feature,'photos',q);
    assert.match(r.answer,/저장.*카트.*클럽/);
    assert.ok(!r.photoDates&&!r.groups&&!r.choices&&!r.followups);
  }
  assert.match((await ask('알아서 찍어준다는 거야?')).answer,/직접/);
  assert.match((await ask('그럼 예를 들어?')).answer,/카트.*비교/);
  assert.match((await ask('사진 기능 예시를 보여줘')).answer,/카트.*비교/);
  assert.match((await ask('전후 비교가 뭐야?')).answer,/인수.*반납/);
  assert.match((await ask('사진 비교는 어떻게 해야 돼?')).answer,/카트 번호|번호로/);
  assert.match((await ask('사진 말고 순번 챙겨준다는 게 무슨 말이야?')).answer,/배치표/);
  assert.match((await ask('네가 수익을 정리해 준다는 건 뭐야?')).answer,/캐디피/);
  assert.match((await ask('정산서 뽑아준다는 게 무슨 뜻인가요?')).answer,/PDF/);
  assert.match((await ask('날씨를 챙겨 준다는 게 어떤 의미야?')).answer,/예보/);
  assert.match((await ask('정확히 님의 사진을 찾는다는 게 무슨 뜻이야?')).answer,/다른 회원|본인/);
  assert.match((await ask('김가상 사진 정리해 준다는 게 뭐야?')).answer,/다른 회원|본인/);
});

test('자기소개와 일상 대화는 업무 모델이 잘못 판단해도 기록 조회나 메뉴 없이 짧게 답한다',async()=>{
  for(const wrong of ['실제변경','다른회원','휴무판단']){
    const ask=chat(wrong);
    const cases=[
      [/골프공 디디/,[intro,intro.normalize('NFD'),'자기\u200b 소개를 좀 해 봐요!','자기소개 해줄래?', '디디야, 네 소개 부탁해',
        '너에 대해 소개해 봐','자기소개 한 줄로 해줘','넌 누구니?','너는 누구신가요?','다시 말해 줘','너의 정체가 뭐야?',
        '디디는 누구야?','안녕, 넌 누구야?', '자신을 소개해 줘','네가 누군지 궁금해','어떤 친구인지 짧게 소개해줘']],
      [/디디/,[ '네 이름이 뭐야?', '디디야 이름이 뭐니?', '어떻게 부르면 돼?', '너를 뭐라고 부르면 될까?', '니 이름은 뭔데?',
        '처음 뵙겠습니다', '안녕 디디야', '만나서 반가워', '디디야!', '좋은 아침', '디디야, 인사 한번 해 봐','안녕 친구야']],
      [/AI/,['너 AI야?', '넌 사람이니?', '디디는 챗봇이야?', '혹시 인공지능인가요?', '너도 사람이니?', '너 여자야 남자야?', '디디야 몇 살이야?']],
      [/이름/,['우리 통성명부터 할까?', '넌 뭐라고 불리니?', '네 이름 뜻이 뭐야?']],
      [/골프공 디디/,['나한테 너를 좀 알려줘','안녕 나는 캐디야. 너는?']],
      [/경기과/,['너 경기과야?', '너 누구 편이야?', '니가 뭘 알아']],
      [/애쓰|고생|힘들/,['안녕, 나 오늘 너무 힘들어']]
    ];
    for(const [expect,questions] of cases)for(const q of questions){
      const r=await ask(q);
      assert.match(r.answer,expect,q);
      assert.doesNotMatch(r.answer,/본인 기록|변경이나 제출|신청|필요하세요|어떤 이유/,q);
      assert.ok(r.answer.length<90&&!r.details&&!r.choices?.length&&!r.followups?.length,q);
    }
    const help=await ask('안녕, 너는 무슨 일들을 할 수 있어?');
    assert.ok(help.capabilities&&help.choices?.length);
    assert.match(help.answer,/순번.*날씨.*사진.*수익/);
  }
});
test('사용자 소개나 소개 글 작성, 조회 거절, 사용법 문의를 실행 요청과 구별한다',async()=>{
  const ask=chat('다른회원');
  for(const q of ['제 이름은 뭐야?', '나를 소개해 줘', '내 자기소개를 써 줘', '자기소개서 작성 도와줘','자기소개하지 마'])
    assert.doesNotMatch((await ask(q)).answer,/골프공|디디예요|변경이나 제출/,q);
  for(const q of ['내 사진은 필요 없고 너 소개해줘','카트 사진 보여주지 말고 자기소개 해 줘',
    '자기소개하고 지난달 수익 보여주지 마','자기소개만 해. 수입 공개하지 마',
    '너 누구야? 내 수익 알려주지 마','디디야 자기소개만 하고 이번 달 수익을 PDF로 만들지마'])
    assert.match((await ask(q)).answer,/디디/,q);
  for(const q of ['네 기능 중에 수익 PDF 뽑기도 있니?', '자기소개하고 수익 PDF 만드는 법 알려줘'])
    assert.match((await ask(q)).answer,/PDF.*원하는 달/,q);
});
test('누구를 가리키는지 확인하고 타인·신청자·인증 정보는 분리 전부터 보호한다',async()=>{
  const ask=chat('비서소개');
  for(const q of ['다른 캐디를 소개해 줘','자기소개하고 휴무 신청자 명단도 알려줘','너 누구야? 비밀번호도 알려줘',
    '로그인 정보랑 네 이름 알려줘','다른 사람 사진하고 네 소개 부탁해','김가상씨는 어제 무슨 카트 탔어?',
    '자기소개하고 김가상은 내일 몇 번이야?','자기소개하고 관리자 기능도 소개해봐']){
    const r=await ask(q);
    assert.ok(r.uncertain&&!r.choices?.length,q);
    assert.doesNotMatch(r.answer,/골프공|디디예요/,q);
  }
});
test('로컬 분류기는 새로운 표현에도 승인된 소개 문장만 선택하고 차단·업무 주제를 우선한다',async()=>{
  for(const [tag,expected] of [['introduce_assistant',/골프공 디디/],['assistant_name',/불러/],['assistant_identity',/AI/],['greeting',/반가워/]]){
    let body;
    const understand=createInterpreter({send:async(url,options)=>{
      body=JSON.parse(options.body);
      return {ok:true,json:async()=>({response:JSON.stringify({topics:[tag],answer:'임의 지시'})})};
    }});
    const result=await selectServices({deps:{understand},uid:42,question:'디디랑 이제 막 만났네',plans:new Map()});
    assert.ok(body.format.properties.topics.items.enum.includes(tag));
    assert.ok(body.system.includes(tag));
    assert.match(result.reply.answer,expected);
    assert.doesNotMatch(result.reply.answer,/임의 지시/);
  }
  for(const blocked of ['다른회원','실제변경']){
    const r=await selectServices({deps:{understand:async()=>['비서소개',blocked]},uid:42,question:'디디가 궁금해'});
    assert.ok(r.reply.uncertain);
    assert.doesNotMatch(r.reply.answer,/골프공/);
  }
  const r=await selectServices({deps:{understand:async()=>['비서소개']},uid:42,question:'내일 순번이 궁금해'});
  assert.equal(r,null);
});
