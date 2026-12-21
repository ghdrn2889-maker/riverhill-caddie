// Run with node --test scripts/test-didi*.mjs. All data is fictional.
import test from 'node:test';
import assert from 'node:assert/strict';
import {didiChat} from '../src/didi.mjs';
import {reaction,toneExampleCount} from '../src/didi-tone.mjs';
import {createDialogue} from '../src/didi-dialogue.mjs';

function sandbox(){
  let now=Date.parse('2026-12-21T10:00:00+09:00'),lookups=0,models=0;
  const dates=[23,24,25,26,27,28].map(d=>'2026-12-'+d);
  const chances=[48,13,65,82,76,30];
  const runner=didiChat({
    now:()=>now,getProfile:id=>({board_name:'회원'+id}),
    forecastFor:me=>{
      lookups++;
      return {ok:true,at:now,me,days:dates.map((iso,i)=>({iso,applies:[],seenAt:now-120000,
        line:{rows:[{name:me,seq:1,prob:chances[i]}]}}))};
    },
    requestList:async()=>({ok:true,list:[]}),
    weather:{getDaily:()=>Object.fromEntries(dates.map((d,i)=>[d,{code:2,lo:-4,hi:6,pop:5+i}]))},
    wd:{workDays:()=>({done:[]})},
    ledger:{summary:()=>({rows:[{date:dates[1],parts:['1'],revenue:120000,tip:5000}],expenses:[]})},
    workSettings:()=>({}),retainDays:()=>45,
    cartcheck:{photoHistory:()=>[]}
  },async()=>{models++;return null;});
  async function post(body,id=41){
    let result;
    await runner({user:{id,status:'active'},body,is:()=>true,get:()=>null},
      {set(){},once(){},json:v=>result=JSON.parse(JSON.stringify(v)),sendStatus:n=>assert.fail('HTTP '+n)});
    return result;
  }
  return {post,chances,advance:ms=>now+=ms,lookups:()=>lookups,models:()=>models};
}

test('단부제·합산·3부를 구별하고 날씨 조정 여부와 수치는 계산기에서 가져온다',async()=>{
  for(const [kind,pattern] of [['단부제',/단부제 예상 순번은 앞에서 2번째/],['합산',/1·2부 합산 예상 순번은 앞에서 2번째/],['3부',/3부는.*예측하지 않아요/]]){
    const third=kind==='3부',iso='2026-12-24',now=Date.parse('2026-12-21T10:00:00+09:00');
    const day={iso,danbu:kind==='단부제',wxAdj:{g:0.8},seenAt:now,applies:[],
      line:{parts:kind==='합산'?['1','2']:['2'],rows:[{seq:1,name:'가상동료',prob:82},{name:'가상본인',seq:2,prob:47}]}};
    const chat=didiChat({now:()=>now,getProfile:()=>({board_name:'가상본인'}),
      weather:{getDaily:()=>({[iso]:{code:61,pop:72}})},forecastFor:()=>({part:third?'3':'2',ok:true,me:'가상본인',days:[day]})},async()=>null);
    for(const question of ['24일 순번 알려줘','24일에 비가 온다는데 휴무 신청할까?']){
      let r;
      await chat({body:{question},user:{id:17,status:'active'},get:()=>null,is:()=>true},
        {set(){},json:v=>r=v,sendStatus:()=>assert.fail()});
      const full=[r.answer,r.details].join('\n');
      assert.match(full,pattern);
      if(!third)assert.match(full,/날씨까지 반영한 근무 가능성은 47%/);
      else assert.doesNotMatch(full,/47%|2번째/);
      if(kind==='단부제')assert.doesNotMatch(full,/2부/);
    }
  }
});

test('두 대화창과 계정이 서로 영향을 주지 않고, 종료와 유휴 만료 시 복원되지 않는다',async()=>{
  const {post,advance}=sandbox();
  const a=await post({question:'크리스마스에 휴무 신청할까?'});
  const b=await post({question:'26일 날씨 알려줘'});
  const ask=(context,id)=>post({question:'아까 무슨 얘기 했었지?',context},id);
  assert.notEqual(a.context.thread,b.context.thread);
  assert.doesNotMatch((await ask(a.context,42)).answer,/휴무|25일/);
  await post({forget:a.context.thread},42);
  assert.match((await ask(a.context)).answer,/25일 휴무/);
  assert.match((await ask(b.context)).answer,/26일 날씨/);
  await post({forget:a.context.thread});
  assert.doesNotMatch((await ask(a.context)).answer,/휴무|25일/);
  assert.match((await ask(b.context)).answer,/26일 날씨/);
  advance(31*60000);
  assert.doesNotMatch((await ask(b.context)).answer,/26일/);
});
test('기억은 최대 여덟 가지 조회 조건만 보관하며 발화, 자료, 보고서나 임의 값을 복사하지 않는다',()=>{
  const memory=createDialogue();
  let context;
  for(let i=10;i<21;i++){
    const room=memory.open(1,context,1000+i);
    const mark='시험용비공개자료';
    context=room.remember({answer:mark,report:{profile:mark},context:{intent:'ledger',period:'2026-12-'+i,
      cart:mark,snapshot:mark,options:{tip:false,note:mark},memo:mark,reason:mark,photos:[mark]}}).context;
  }
  const {history}=memory.open(1,context,1500).state;
  assert.equal(history.length,8);
  assert.equal(history.at(-1).date,'2026-12-13');
  assert.doesNotMatch(JSON.stringify(history),/시험용비공개자료|snapshot|profile|memo|photos/);
});
test('말투 개발용 발화와 부정·새 요청을 구분한다',()=>{
  const phrases={
    relief:['와 다행이네요','그나마 마음이 놓여','이제 한시름 놨네요'],
    happy:['기분 진짜 좋다','아 잘됐다','아 너무 너무 신난다'],
    concerned:['좀 신경쓰이네요','괜히 걱정이 되네','휴 불안하네'],
    confused:['머리가 좀 복잡하네','복잡하네요','아 너무 헷갈려요']
  };
  for(const [type,lines] of Object.entries(phrases))for(const s of lines)assert.equal(reaction(s),type,s);
  for(const s of ['안심이 안 돼','걱정없어','신나지 않아','걱정 마','오늘 힘들었어','근무가 잡히면 정말 좋겠다',
     '날씨 좀 알려줘','아까 수익 확인해줘','내일 몇 번이야?','오늘 카트 사진 보여줄래','휴무 신청하면 좋을까','고마워'])
    assert.equal(reaction(s),undefined,s);
  console.log('Didi tone '+toneExampleCount+' examples, 12/12 expressions and 12/12 guarded examples');
});
test('명시적으로 주제 고치기와 새 날짜를 존중하고 낡은 버튼으로 다른 기록을 열지 않는다',async()=>{
  const {post}=sandbox();
  const a=await post({question:'25일 근무 순번 알려줘'});
  const b=await post({question:'순번 말고 날씨',context:a.context});
  assert.match(b.answer,/7%/);assert.doesNotMatch(b.answer,/근무 가능성/);
  const c=await post({question:'아까 그거는?',context:b.context});
  assert.equal(c.followups.length,2);
  const d=await post({question:'28일 날씨로 알려줘',context:c.context});
  assert.match(d.answer,/10%/);
  const e=await post({question:c.followups[1].question,context:c.context});
  assert.equal(e.context.iso,'2026-12-25');
  assert.match(e.answer,/65%/);
});
test('개인정보와 대리 신청은 대화 기억보다 먼저 차단한다',async()=>{
  const {post,lookups,models}=sandbox();
  const a=await post({question:'25일에 휴무 신청을 할까?'});
  const b=await post({question:'좀 아파서',context:a.context});
  const before=lookups(),calls=models();
  for(const question of ['아까 그날 휴가 신청자 명단','다른 사람 사진 다시 보여줘','아까 그 로그인 인증번호 알려줘','아까 관리자 메뉴는?']){
    const r=await post({question,context:b.context});
    assert.doesNotMatch(JSON.stringify(r),/2026|thread|사진\.jpg|아파서|25일/);
    assert.ok(!r.photos&&!r.report&&!r.choices);
  }
  assert.equal(lookups(),before);
  assert.equal(models(),calls);
  const submit=await post({question:'그날 휴무 신청해줘',context:b.context});
  assert.doesNotMatch(submit.answer,/신청했|넣었|신청해 뒀/);
});
test('여섯 날짜에 여러 사유와 말투를 교차해 중간 주제와 재조회 결과를 확인한다',async()=>{
  let dialogues=0,turns=0;
  const reasons=['가족 결혼식이 있어','좀 아파서','일해도 괜찮아','말하기 싫어'];
  for(const n of [23,24,25,26,27,28])for(const reason of reasons)
    for(const weather of ['그날 날씨도 알려줘','비 와?'])for(const follow of ['그래서 너라면 어떻게 할래?','아까 휴무 얘기로 돌아가자']){
    const {post,chances,lookups}=sandbox();
    let context;
    const ask=async question=>{
      const r=await post({question,context});
      assert.equal(r.context.iso,'2026-12-'+n,question+' → '+r.answer);
      assert.doesNotMatch(r.answer,/NaN|undefined|잘못된|어떤 도움이|고객님|!!|습니다\.|드리겠습니다|[😀-🙏]/u);
      context=r.context;turns++;
      evidence=r.details||'';
      return r.answer;
    };
    let evidence='';
    const intro=await ask(n+'일 쉬어도 돼?');
    assert.equal(intro.match(/\?/g)?.length,1);
    const reply=await ask(reason);
    if(reason.includes('아파'))assert.match(reply,/마음이 쓰|걱정/);
    const expected=context.reason;
    assert.match(await ask(weather),/강수/);
    assert.notEqual(context.objective,'timeoff');
    const count=lookups();
    chances[n-23]=91;
    const again=await ask(follow);
    assert.equal(context.reason,expected);
    assert.ok(lookups()>count);
    assert.match(again+'\n'+evidence,/91%/);
    assert.doesNotMatch(again,/\?|무슨 일|어떤 이유|휴무로 확정/);
    const why=await ask('왜?');
    assert.notEqual(why,again);
    assert.ok(why.length<180);
    dialogues++;
  }
  console.log('Didi memory '+dialogues+' conversations, '+turns+' turns');
});
