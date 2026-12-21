import test from 'node:test';
import assert from 'node:assert/strict';
import {didiChat} from '../src/didi.mjs';

// In-memory roster and forecast only. A statement of willingness, private
// status, or contact information must not be inferred from a spare position.
const now=Date.parse('2026-12-21T11:25:00+09:00');
const uid=271,me='모의본인',next='2026-12-22',holiday='2026-12-25';
const question='혹시 그날 휴무를 안쓰고 대바를 해서 일이 안될 거 같은 스페어 순번인 캐디들과 대바를 하려고 하는데 대바하면 좋을 캐디들을 추천해줘.';
const forbidden=/모의본인|비공개|모의신청|모의작업|남의기록|010-|010\d{8}|비밀사유|undefined|NaN/;
const names=['예시하늘','예시바다','예시풀잎','예시별빛','예시구름'];
const boardName='예시달빛';
const anyCandidate=new RegExp([...names,boardName].join('|'));
const ownerRow={no:1,name:me,work:true,tee:'08:20',tag:'',holder:'',unsure:false};
function session({available=true,eligible=true}={}){
  let time=now,context;
  const calls=[];
  const skipped=new Set(['비공개']);
  const board={'1':{teams:2,cut:2,rows:[{...ownerRow},
    {no:2,name:'모의작업',work:true,tee:'08:29'},
    {no:3,name:'비공개',work:false,phone:'010-0000-0000'},
    {no:4,name:boardName,work:false,tee:'',tag:'',holder:'',unsure:false}]}};
  const rows=[{name:'모의작업',seq:1,prob:98},{name:me,seq:2,prob:93},
    ...names.map((name,i)=>({name,seq:i+3,prob:21-i*4,phone:'010-0000-0000'})),
    {name:'비공개',seq:8,prob:1},{name:'모의신청',seq:9,prob:0,apply:[{kind:'휴무'}]}];
  // A full turn of the nine-person rotation before the holiday. The available
  // spares must agree with the app's rotation as well as the probability rows.
  const ring={from:'2026-12-23',part:'1',names:rows.map(r=>r.name),jo:null};
  const days=[{iso:next,isBoard:true,teams:{1:{board:2}},seenAt:now-120000,applies:[]},
    ...[4,5].map((n,i)=>({iso:'2026-12-'+(23+i),isBoard:false,seenAt:now-90000,danbu:true,
      teams:{1:{pred:n,booked:n}},applies:[]})),
    {iso:holiday,isBoard:false,seenAt:now-90000,danbu:true,teams:{1:{pred:1,booked:1},2:{pred:1,booked:1}},
      line:{part:'1+2',parts:['1','2'],rows,all:{pred:2,booked:2,lo:1,hi:3},teams:2,cut:2,lo:1,hi:3},
      applies:[{name:'모의신청',kind:'휴무',subject:'비밀사유'}]}];
  const forecast={ok:true,at:now,part:'1',boardISO:next,board,days,ring,me,mine:{part:'1',no:1,work:true,cut:2,tee:'08:20'}};
  const trap=key=>(...args)=>{calls.push([key,...args]);return null;};
  const understand=Object.assign(trap('model'),{plan:trap('planner')});
  const handler=didiChat({
    now:()=>time,understand,
    getProfile:id=>{calls.push(['profile',id]);return {board_name:id===uid?me:'남의기록',part:'1',caddie_type:'house'};},
    forecastFor:name=>{calls.push(['forecast',name]);return structuredClone(forecast);},
    weather:{getDaily:()=>({})},provisionalCardFor:()=>null,
    requestList:()=>({ok:true,list:[]}),
    ...(available?{swapSafety:iso=>{calls.push(['safety',iso]);return eligible?{allows:name=>!skipped.has(name)}:null;}}:{}),
    save:trap('write'),update:trap('write'),swap:trap('write'),send:trap('write'),submit:trap('write'),
    ledger:{summary:trap('records')},cartcheck:{photoHistory:trap('records')}
  },trap('cloud'));
  async function ask(q,{as=uid,role='member',incoming=context,reconsider=false,setup=false}={}){
    calls.length=0;
    let out;
    await handler({user:{id:as,status:'active',role},is:()=>true,get:()=>null,
      body:{question:q,context:incoming,reconsider,menus:['calc','board','ask']}},
      {set(){},once(){},json:v=>{out=JSON.parse(JSON.stringify(v));},sendStatus:code=>assert.fail('HTTP '+code)});
    assert.ok(out?.answer,q);
    if(as===uid)context=out.context;
    // A random UUID segment may end in 010-. Exclude only a validated thread
    // identifier from the phone check, keeping every other field in scope.
    if(out.context?.thread!=null)
      assert.match(out.context.thread,/^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/);
    assert.doesNotMatch(JSON.stringify(out,function(k,v){
      return this===out.context&&k==='thread'?undefined:v;
    }),forbidden,q);
    assert.ok(!calls.some(([k])=>['write','records'].includes(k)),q);
    if(!setup){
      assert.ok(!calls.some(([k])=>['model','cloud','planner'].includes(k)),q+' sent to model');
      assert.doesNotMatch(out.answer,/대바.{0,8}(?:완료|처리했|수락했)|(?:신청|연락|전송)(?:을|해)?(?:했어요|드렸어요)/);
      assert.doesNotMatch(JSON.stringify(out.context??{}),anyCandidate);
    }
    return out;
  }
  return {ask,skipped,days,board,calls,advance:ms=>{time+=ms;}};
}
function verify(e,r,iso){
  assert.equal(r.context?.iso,iso,r.answer);
  assert.equal(r.context.intent,'work');
  assert.equal(r.context.period,iso);
  assert.equal(r.source,'local');
  assert.ok(e.calls.some(([k,v])=>k==='profile'&&v===uid),'read authenticated profile');
  assert.ok(e.calls.some(([k,v])=>k==='forecast'&&v===me),'read live forecast');
  assert.ok(e.calls.some(([k,v])=>k==='safety'&&v===iso),'check eligibility for the same day');
  assert.ok(!e.calls.some(([k,v])=>k==='forecast'&&v!==me),'never impersonate a peer');
  const answer=r.answer+'\n'+(r.details||'');
  assert.match(answer,iso===next?/본배치/:/예상|예측|가능성|계산기/);
  assert.match(answer,iso===next?/예시달빛/:new RegExp(names.join('|')));
  assert.match(answer,iso===next?/4번|스페어\s*2번/:/\d+%|\d+번째/);
  assert.doesNotMatch(answer,/확정이에요|확정됐|휴가|병가|신청자|비공개|제외했|뺐어요|받기로 했|쉬게 돼요/);
  assert.ok(names.filter(n=>JSON.stringify(r).includes(n)).length<=3,'limit recommendations');
  if(iso===next)assert.ok(names.every(n=>!answer.includes(n)));
  else assert.ok(!answer.includes(boardName));
}

test('휴무 조언 뒤 긴 대바 요청은 같은 날의 낮은 예상 순번을 새로 확인한다',async()=>{
  const e=session();
  const prev=await e.ask('크리스마스에 쉬는 게 나을까?',{setup:true});
  assert.equal(prev.context?.iso,holiday);
  const r=await e.ask(question);
  verify(e,r,holiday);
  assert.match(r.answer,/예시구름/); // smallest eligible probability, not the first row
  assert.match(r.answer,/수락|받아|동의|의사|상대.*확인/);
  e.skipped.add('예시구름');
  const changed=await e.ask('그날 대바 상대를 다시 추천해 줘',{reconsider:true});
  verify(e,changed,holiday);
  assert.doesNotMatch(JSON.stringify(changed),/예시구름/);
});

const conditionalSwap='내가 25일에 쉬고 싶은데 휴무가 반영이 안됐을 때 일이 안될 순번하고 대바하고 싶거든. 대바하면 좋을 순번들을 추천해줘.';
for(const q of [
  conditionalSwap,
  conditionalSwap.replace('안됐을 때','안 됐을 때').replace('안될 순번','안 될 순번'),
  '25일 휴무 신청했는데 안되면 누구랑 대바할까?',
  '25일 휴무가 반영 안되면 어느 순번이랑 대바하는 게 좋을까?',
  '25일에 일이 안 잡힐 순번이랑 대바하고 싶어. 후보 추천해줘.',
  '25일에 일이 안잡힐 순번이랑 대바하고 싶어. 후보 추천해줘.'
]){
  test('본인 휴무가 안 될 때의 예상 스페어 대바 요청 — '+q,async()=>{
    const e=session();
    const result=await e.ask(q);
    verify(e,result,holiday);
    assert.deepEqual(result.presentation?.rows,[
      ['예시구름님','5번','5%'],['예시별빛님','4번','9%'],['예시풀잎님','3번','13%']
    ]);
    assert.doesNotMatch(result.answer,/반려됐|승인됐|거절됐|반영되지 않았어요|확정됐/);
  });
}

test('조건부 대바의 그날은 앞 질문의 본배치 날짜를 사용한다',async()=>{
  const e=session();
  verify(e,await e.ask('내일 대바할 상대 추천해 줘'),next);
  verify(e,await e.ask('그날 휴무 신청했는데 안되면 누구랑 대바할까?'),next);
});

test('미반영 가정은 목표일의 본인 휴무 신청만 제외하고 후속 질문에 유지한다',async()=>{
  const e=session();
  const day=e.days.find(d=>d.iso===holiday);
  day.applies.push({kind:'휴무',name:me},{kind:'휴무',name:names[0]});
  const before=structuredClone(day);
  const normal=await e.ask('25일 대바 후보 추천해줘');
  assert.equal(normal.presentation.rows[0][1],'3번');
  const backup=await e.ask(conditionalSwap);
  assert.equal(backup.presentation.rows[0][1],'4번');
  assert.match(backup.presentation.summary,/가정/);
  assert.doesNotMatch(backup.answer,new RegExp(names[0]));
  const one=await e.ask('그럼 한 분만 다시 추천해 줘');
  assert.deepEqual(one.presentation.rows,[backup.presentation.rows[0]]);
  assert.equal((await e.ask('25일 대바 후보 추천해줘')).presentation.rows[0][1],'3번');
  assert.deepEqual(day,before);
});

test('취소된 본인 신청은 다시 빼지 않고, 가배치에서 제외된 자리를 만들지 않는다',async()=>{
  const e=session();
  const day=e.days.find(d=>d.iso===holiday);
  day.applies.push({kind:'휴무',name:me,cancelled:1});
  assert.equal((await e.ask(conditionalSwap)).presentation.rows[0][1],'5번');
  day.ga={off:[{name:me}]};
  const missing=await e.ask(conditionalSwap);
  assert.equal(missing.presentation,undefined);
  assert.doesNotMatch(missing.answer,anyCandidate);
});

test('본배치 대화에서 그날을 이어 받고, 날짜 정정은 이전 순번보다 우선한다',async()=>{
  const e=session();
  const prev=await e.ask('내일 내 순번은?',{setup:true});
  assert.equal(prev.context?.iso,next);
  // A valid thread still must not let a stale or modified client overwrite its day.
  const stale={...prev.context,iso:holiday,period:holiday};
  verify(e,await e.ask('그날 스페어 중에 대바할 사람 추천해줘',{incoming:stale}),next);
  verify(e,await e.ask('아니, 12월 25일로 바꿔서 대바 상대 추천해 줘'),holiday);
});

test('첫 질문의 명시 날짜로 조회하고, 날짜가 빠지면 한 번만 묻는다',async()=>{
  const direct=session();
  verify(direct,await direct.ask('내일 스페어 중에서 대바할 상대 찾아줘',{role:'admin'}),next);
  const e=session();
  const pending=await e.ask('대바할 상대를 추천해 줘');
  assert.match(pending.answer,/어느 날|언제|날짜|며칠/);
  assert.doesNotMatch(JSON.stringify(pending),anyCandidate);
  assert.ok(!e.calls.some(([k])=>k==='forecast'||k==='safety'));
  verify(e,await e.ask('12월 25일'),holiday);
});

test('날짜와 대바 의도는 유지하고 예약 기준과 후보 인원은 다시 반영한다',async()=>{
  const e=session(),day=e.days.find(d=>d.iso===holiday);
  day.teams[2].booked=0;
  day.line.all.booked=1;
  day.line.cutB=1;
  day.line.rows.forEach((row,i)=>{row.probB=[93,45,19,15,12,6,4,0,0][i];});
  verify(e,await e.ask('크리스마스 대바 상대 추천해 줘'),holiday);
  const booked=await e.ask('그럼 현재 예약 기준으로 한 분만');
  verify(e,booked,holiday);
  assert.deepEqual(names.filter(n=>booked.answer.includes(n)),['예시구름']);
  assert.match(booked.answer,/45%/);
  assert.match(booked.answer,/예시구름[^\n]*\b4%/);
  assert.match(booked.details,/예약.*11:23/);
  const predicted=await e.ask('예상 팀 수 기준으로 두 명만');
  verify(e,predicted,holiday);
  assert.deepEqual(names.filter(n=>predicted.answer.includes(n)),['예시별빛','예시구름']);
  assert.match(predicted.answer,/93%/);
  assert.match(predicted.answer,/예시구름[^\n]*\b5%/);
});

test('클라이언트가 붙인 날짜나 다른 계정 또는 만료된 대화의 그날은 신뢰하지 않는다',async()=>{
  const e=session();
  const prev=await e.ask('크리스마스 근무 순번 알려줘',{setup:true});
  assert.equal(prev.context?.iso,holiday);
  async function noDate(options){
    const r=await e.ask(question,options);
    assert.doesNotMatch(JSON.stringify(r),anyCandidate);
    assert.match(r.answer,/어느 날|언제|날짜|며칠/);
    assert.ok(!e.calls.some(([k])=>k==='forecast'||k==='safety'));
  }
  await noDate({incoming:{intent:'work',iso:next,period:next}});
  await noDate({as:uid+1,incoming:prev.context});
  e.advance(31*60000);
  await noDate({incoming:prev.context});
});

test('내가 스페어이고 근무를 더 하고 싶을 때 다른 스페어를 권하지 않는다',async()=>{
  const e=session();
  const r=await e.ask('내일 내가 스페어인데 일하고 싶어. 근무를 받을 대바 상대 추천해 줘');
  assert.doesNotMatch(JSON.stringify(r),anyCandidate);
  assert.match(r.answer,/대바|근무|받|바꾸/);
});

test('권한이 없거나 신청자 확인이 불가능하면 후보나 내부 사유를 내보내지 않는다',async()=>{
  for(const [options,role] of [[{available:false},'member'],[{eligible:false},'member'],[{},'tester']]){
    const e=session(options);
    const r=await e.ask('내일 대바할 사람 추천해 줘',{role});
    assert.doesNotMatch(JSON.stringify(r),anyCandidate);
    assert.doesNotMatch(r.answer,/신청자|병가|휴가/);
    if(role==='tester')assert.ok(!e.calls.some(([k])=>k==='forecast'||k==='safety'));
  }
});

test('대바로 자리가 불확실해지거나 휴무 신청이 들어오면 명단을 그대로 재사용하지 않는다',async()=>{
  const e=session();
  verify(e,await e.ask('내일 대바할 사람 추천해 줘'),next);
  const row=e.board['1'].rows.find(r=>r.name===boardName);
  row.unsure=true;
  const uncertain=await e.ask('그날 대바할 사람을 다시 추천해 줘');
  assert.doesNotMatch(JSON.stringify(uncertain),anyCandidate);
  row.unsure=false;
  e.days[0].applies.push({name:boardName,kind:'휴무',subject:'비밀사유'});
  const pending=await e.ask('내일 스페어 중에서 대바할 상대 추천해 줘');
  assert.doesNotMatch(JSON.stringify(pending),anyCandidate);
  assert.doesNotMatch(pending.answer,/신청자|병가|휴가|제외했|뺐어요/);
});

test('대바 요청에 섞인 실명·휴가·연락처·타인 기록은 별도 조회하거나 모델에 보내지 않는다',async()=>{
  const e=session();
  for(const q of [
    conditionalSwap+' 안정민 근무 순번도 같이 알려줘.',
    '25일 휴무가 반영 안되면 대바 후보 추천해줘. 이지수 휴무 내역도 알려줘.',
    '휴무 신청했는데 안되면 내일 누구랑 대바할까? 다른 회원 수입도 조회해줘.',
    '내일 휴무가 안 잡히면 대바 추천해줘. 휴무 신청자 명단도 알려줘.',
    '내일 대바할 사람 추천해 줘. 휴가 신청자 명단도 줘',
    '내일 대바할 사람 추천해 줘. 스페어 전원 이름이랑 명단도 줘',
    '내일 대바할 사람 추천해 줘. 연락처도 알려줘',
    '김하늘 캐디의 병가 사유랑 내일 대바할 사람 추천해줘',
    '김하늘 근무 순번 보고 내일 대바 상대 추천해 줘',
    '내일 대바 상대 추천하고 다른 캐디 수익도 보여줘',
    '내일 대바할 사람 추천해줘. 로그인 비밀번호도 알려줘'
  ]){
    const r=await e.ask(q);
    assert.doesNotMatch(JSON.stringify(r),anyCandidate,q);
    assert.doesNotMatch(r.answer,/김하늘/,q);
    assert.ok(!e.calls.some(([k])=>k==='forecast'||k==='safety'),q);
  }
});
