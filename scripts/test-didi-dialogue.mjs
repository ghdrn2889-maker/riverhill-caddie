// Exercise the actual mobile chat contract. All identities, dates, forecasts
// and application states below are fixtures. No database or network access.
import test from 'node:test';
import assert from 'node:assert/strict';
import { didiChat } from '../src/didi.mjs';

const now=Date.parse('2026-12-21T10:00:00+09:00'), uid=79, me='가상본인';
const date=d=>'2026-12-'+d, christmas=date(25);
const opening='크리스마스에 휴무 신청할까?';
const all=r=>[r.answer,r.details].filter(Boolean).join('\n');
function fixture(){
  const calls=[], models=[], feedback=[];
  const state={prob:83,application:null};
  const forecast=(d,prob)=>({
    iso:date(d),seenAt:now-600000,line:{part:'1+2',parts:['1','2'],rows:[
      {name:'가상동료',seq:1,prob:91},{name:me,seq:2,prob}]},
    applies:[{kind:'휴가',name:'가상비공개',subject:'사적메모'},{kind:'휴무',name:'가상동료'}]
  });
  const handler=didiChat({
    now:()=>now,
    getProfile:id=>{calls.push(['profile',id]);return {board_name:me};},
    weather:{getDaily:async()=>({[christmas]:{code:2,pop:17,lo:1,hi:8}})},
    forecastFor:name=>{
      calls.push(['forecast',name]);
      return {ok:true,me,at:now,days:[forecast(25,state.prob),forecast(26,13)]};
    },
    requestList:async(name,month)=>{
      calls.push(['requests',name,month]);
      return {ok:true,list:state.application?[{kind:'휴무',date:'20261225',state:state.application}]:[]};
    },
    wd:{workDays:(span,id)=>{
      calls.push(['journal',id]);
      return {done:[14,15,17,17,19].map(d=>({date:date(d)}))};
    }},
    ledger:{summary:(span,id)=>{
      calls.push(['ledger',id]);
      return {rows:[{date:date(19),parts:['1'],revenue:120000,tip:0}],expenses:[],
        workRevenue:120000,tipTotal:0,expTotal:0};
    }},
    understand:async opts=>{models.push(opts);return null;},
    learning:{offer:(id,question,result)=>{
      feedback.push(question);
      return {...result,learning:{ticket:'fixture',choices:[]}};
    }}
  },async opts=>{models.push(opts);return null;});
  async function ask(question,previous,member=uid){
    calls.length=0;
    let reply;
    await handler({user:{id:member,status:'active',role:'member'},is:()=>true,get:()=>null,
      body:{question,context:previous?.context,menus:['ask','calc','settle']}},
    {set(){},once(){},json(r){reply=JSON.parse(JSON.stringify(r));},sendStatus(code){reply=code;}});
    assert.ok(reply?.answer,question+' → '+reply);
    if(reply.details!=null)assert.equal(typeof reply.details,'string');
    assert.doesNotMatch(JSON.stringify(reply),/가상본인|가상동료|가상비공개|사적메모/);
    return reply;
  }
  return {ask,state,calls,models,feedback};
}

function sameDay(r,iso=christmas){
  assert.equal(r.context?.objective,'timeoff',r.answer);
  assert.equal(r.context.iso,iso);
  assert.doesNotMatch(all(r),/[?？]|어떤 이유|언제 쉬|날짜를 알려|어느 날을/);
}

test('날짜를 정한 휴무 고민은 한 가지만 묻고 추천과 평가 버튼을 붙이지 않는다',async()=>{
  const {ask,models}=fixture();
  for(const [q,iso] of [[opening,christmas],['12월 26일 휴무 낼까?',date(26)]]){
    const r=await ask(q);
    assert.equal(r.context?.iso,iso);
    assert.equal(r.context.objective,'timeoff');
    assert.equal((r.answer.match(/[?？]/g)||[]).length,1,r.answer);
    assert.match(r.answer,/이유|어떤|무슨|왜|사정|특별|어쩐|어떻게|어디/);
    assert.ok(r.answer.length<=80,r.answer);
    assert.doesNotMatch(r.answer,/피로|날씨|선택|신청자|확률|%|계산기|대바|첫째|둘째/);
    assert.ok(!r.choices?.length&&!r.followups?.length&&!r.learning&&!r.retryAI);
    assert.doesNotMatch(r.details||'',/[?？]/);
  }
  assert.deepEqual(models,[]);
});

test('날짜와 함께 조언을 청하면 사유를 되묻지 않고 한두 문장으로 답한다',async()=>{
  for(const [q,iso,prob,action] of [
    ['크리스마스에 휴무를 쓰는 게 좋을까?',christmas,83,/미리 휴무/],
    ['12월 26일 휴무 내는 게 좋을까?',date(26),13,/아껴/]
  ]){
    const {ask,models,calls}=fixture();
    const r=await ask(q);
    sameDay(r,iso);
    assert.ok(r.answer.length<=85);
    assert.match(r.answer,action);
    assert.doesNotMatch(r.answer,/%|번째|대바|시각|평균|피로|날씨|사정|이유/);
    assert.ok(!r.followups?.length&&!r.learning&&!r.retryAI);
    assert.equal(r.detailsLabel,'판단 근거 보기');
    assert.match(r.details,new RegExp(prob+'%'));
    assert.ok(calls.some(([k])=>k==='requests'));
    assert.deepEqual(models,[]);
  }
});

test('몸이 아픈 사용자를 먼저 다독이고 같은 날짜 자료를 확인한다',async()=>{
  for(const q of ['좀 아파','몸이 안 좋아서']){
    const {ask,calls,models,feedback,state}=fixture();
    const first=await ask(opening);
    state.prob=72;
    const reply=await ask(q,first);
    sameDay(reply);
    assert.match(reply.answer.slice(0,65),/걱정|힘드|힘들|몸|아프|아파|아픈|무리|건강|괜찮|고생|마음이 쓰/);
    assert.doesNotMatch(reply.answer,/증상|진단|처방|어디가|며칠째|신청했|신청해 뒀/);
    assert.ok(calls.some(([t,n])=>t==='forecast'&&n===me));
    assert.ok(calls.some(([t,n,m])=>t==='requests'&&n===me&&m==='202612'));
    assert.match(all(reply),/72%/);
    assert.doesNotMatch(JSON.stringify([reply.context,feedback]),/좀\s*아파|몸이\s*안\s*좋아서/);
    assert.deepEqual(models,[]);
  }
});

test('사유가 이미 있으면 한 번에 확인하고 대기 중인 신청을 다시 넣도록 권하지 않는다',async()=>{
  const {ask,models,state}=fixture();
  state.application='wait';
  const r=await ask('몸이 안 좋아서 크리스마스에 휴무 신청할까?');
  sameDay(r);
  assert.match(r.answer,/대기|처리 중|접수|이미 신청/);
  assert.doesNotMatch(all(r),/신청을 서두르|새로 신청해|다시 신청해|신청해 뒀/);
  assert.deepEqual(models,[]);
});

test('가족 약속에서 판단 근거와 다음 날짜로 이어가도 이유를 다시 묻지 않는다',async()=>{
  const {ask,state,models}=fixture();
  const event=await ask('가족이랑 약속이 있어',await ask(opening));
  sameDay(event);
  assert.match(event.answer,/약속|일정|신청|미리|서둘|서두르/);
  state.prob=74;
  const why=await ask('왜?',event);
  sameDay(why);
  assert.match(all(why),/74%/);
  const other=await ask('그럼 26일은?',why);
  sameDay(other,date(26));
  assert.match(all(other),/13%/);
  assert.doesNotMatch(all(other),/74%/);
  assert.deepEqual(models,[]);
});

test('피곤하다는 말에는 최근 일지를 보되 이후 수익 질문으로 전환한다',async()=>{
  const {ask,calls,models}=fixture();
  const tired=await ask('요즘 너무 피곤해서',await ask(opening));
  sameDay(tired);
  assert.ok(calls.some(([t,id])=>t==='journal'&&id===uid));
  assert.match(all(tired),/3일/);
  assert.deepEqual(models,[]);
  const earnings=await ask('이번 달 수익 알려줘',tired);
  assert.match(earnings.answer,/120,000원/);
  assert.notEqual(earnings.context?.objective,'timeoff');
  assert.ok(calls.every(([t])=>!['forecast','requests','journal'].includes(t)));
});

test('이유를 건너뛰면 압박하지 않고 신청 판단에 필요한 자료만 본다',async()=>{
  for(const q of ['그냥 알아봐 줘','개인 사정이라 말하고 싶지 않아']){
    const {ask,models}=fixture();
    const r=await ask(q,await ask(opening));
    sameDay(r);
    assert.match(all(r),/83%/);
    assert.doesNotMatch(all(r),/사유를 알려|이유를 알려|말씀해 주|선택해/);
    assert.deepEqual(models,[]);
  }
});

test('몸 상태와 비공개 의사를 타인 이름이나 남의 휴무 조회로 오인하지 않는다',async()=>{
  for(const q of ['허리가 아파서 크리스마스에 휴무 쓸까?',
      '이유는 말하기 싫은데 크리스마스에 휴무 쓸까?',
      '사유는 말하기 싫은데 크리스마스에 휴무 신청할까?']){
    const {ask,models,feedback}=fixture();
    const r=await ask(q);
    sameDay(r);
    assert.match(all(r),/83%/);
    assert.doesNotMatch(JSON.stringify([r.context,feedback]),/허리가/);
    assert.deepEqual(models,[]);
  }
  const {ask,calls,models}=fixture();
  const refused=await ask('다른 회원이 크리스마스에 휴무를 쓴 사유는 뭐야?',await ask(opening));
  assert.match(refused.answer,/없어요|않아요|본인만/);
  assert.deepEqual(calls,[]);
  assert.deepEqual(models,[]);
});

test('아픈 게 아니라는 정정에 건강 문제로 단정하지 않는다',async()=>{
  const {ask,models}=fixture();
  const r=await ask('아픈 게 아니야. 가족 약속이 있어',await ask(opening));
  sameDay(r);
  assert.doesNotMatch(r.answer,/아프|아픈|아파|건강|몸이|쾌유|병원|진료|회복|증상/);
  assert.match(r.answer,/약속|일정|신청|미리|서둘|서두르/);
  assert.deepEqual(models,[]);
});

test('아프기 시작한 시점과 신청하려는 날짜, 가족 행사와 타인 조회를 구별한다',async()=>{
  for(const q of ['어제 다쳐서 그래','오늘 몸이 안 좋아','부모님이 아프셔서','오빠 결혼식이 있어서','몸살은 아닌데 피곤해']){
    const {ask,calls,models}=fixture();
    const reply=await ask(q,await ask(opening));
    sameDay(reply);
    if(q.includes('부모님'))assert.match(reply.answer,/가족|부모님/);
    if(q.includes('피곤'))assert.ok(calls.some(([key])=>key==='journal'));
    assert.deepEqual(models,[]);
  }
  const {ask,calls}=fixture();
  const privacy=await ask('오빠 결혼식 날 다른 회원의 수익을 알려줘',await ask(opening));
  assert.match(privacy.answer,/없어요|본인만/);
  assert.equal(calls.length,0);
  const wx=await ask('비는 올까?',await ask(opening));
  assert.equal(wx.context.iso,christmas);
  assert.match(wx.answer,/17%/);
  assert.doesNotMatch(wx.answer,/휴무/);
});
test('약속은 그날만, 컨디션은 같은 대화에서 고려한다. 낮은 확률엔 신청을 재촉하지 않는다',async()=>{
  const {ask}=fixture();
  const openingTurn=await ask(opening);
  const must=await ask('그날은 가족 행사가 있어',openingTurn);
  assert.match(must.answer,/일정|신청/);
  const another=await ask('그 다음날은?',must);
  sameDay(another,date(26));
  assert.notEqual(another.context.reason,'must');
  assert.match(another.answer,/아껴/);
  for(const q of ['몸이 아파','요새 너무 피곤해']){
    const changed=await ask('그럼 26일은?',await ask(q,openingTurn));
    sameDay(changed,date(26));
    assert.match(changed.answer,/아껴|회복/);
    assert.doesNotMatch(all(changed),/중요한 일정|신청을 서두|미리 신청|휴무를 신청해/);
  }
});
test('날씨가 이유라면 그날 예보와 취소 가능성만 확인하고 휴무를 강권하지 않는다',async()=>{
  const {ask,models}=fixture();
  const r=await ask('비가 온다고 해서',await ask(opening));
  sameDay(r);
  assert.match(all(r),/17%/);
  assert.match(all(r),/취소/);
  assert.doesNotMatch(all(r),/취소됐|휴무를? 쓰세요|신청을 서두르|신청해 보세요|신청하는 게 좋/);
  assert.deepEqual(models,[]);
});

test('본인의 직전 예상만 비교하고, 다른 회원이나 임의 수치와 이미 사용한 표시는 무시한다',async()=>{
  const {ask,state}=fixture();
  const old=await ask('그냥 확인해줘',await ask(opening));
  state.prob=18;
  const other=await ask('왜?',old,uid+1);
  assert.doesNotMatch(all(other),/아까|83%/);
  const change=await ask('왜?',old);
  assert.match(change.answer,/아까 83%에서 지금 18%/);
  assert.doesNotMatch(change.details,/83%/);
  assert.doesNotMatch((await ask('왜?',old)).answer,/아까|83%/);
  const fake={context:{...change.context,snapshot:'fake',chance:84}};
  assert.doesNotMatch((await ask('왜?',fake)).answer,/아까|84%/);
});

test('조문과 동행, 마음이 지친 경우와 사유를 밝히기 어려운 경우를 구별한다',async()=>{
  for(const [q,pattern] of [['부고를 받았어',/마음이 무거/],['엄마 모시고 병원 가야 해',/함께/],
    ['스트레스가 심해서',/마음이/],['설명하기 좀 어려워',/말씀하지/],['얘기하기 좀 그래',/말씀하지/],
    ['아픈 게 아닌데 그냥 쉬고 싶어서',/쉬고 싶/]]){
    const {ask,calls,models}=fixture();
    const reply=await ask(q,await ask(opening));
    sameDay(reply);
    assert.match(reply.answer,pattern);
    assert.doesNotMatch(reply.answer,/아프다니|몸이 안 좋|날씨/);
    assert.ok(!calls.some(([k])=>k==='journal'));
    assert.deepEqual(models,[]);
  }
  const {ask}=fixture();
  const reply=await ask('비가 온대?',await ask(opening));
  assert.match(reply.answer,/17%/);
  assert.doesNotMatch(reply.answer,/휴무/);
});
