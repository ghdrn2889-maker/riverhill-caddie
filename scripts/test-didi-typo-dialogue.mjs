import test from 'node:test';
import assert from 'node:assert/strict';
import {didiChat} from '../src/didi.mjs';

// Real chat handler, fixed Korean dates and invented data. No network, member
// database, or model is needed to check which tools a noisy utterance uses.
const now=Date.parse('2026-12-21T10:00:00+09:00'),uid=503;
const tomorrow='2026-12-22',holiday='2026-12-25',owner='모의본인';
const candidates=['가상바다','가상언덕','가상별빛'];
const request='25일 대바할 순번 추천해줘';
const conditional='내가 25일에 쉬고 싶은데 휴무가 반영이 안됐을 때 일이 안될 순번하고 대바하고 싶거든. 대바하면 좋을 순번들을 추천해줘.';

function session(){
  let context;
  const lookups=[],ledgerReads=[],modelCalls=[];
  const rows=[owner,...candidates,'비공개'].map((name,i)=>({name,seq:i+1,prob:[82,25,15,5,0][i]}));
  const ring={from:'2026-12-23',names:rows.map(r=>r.name)};
  // One complete rotation before the 25th, so only the three eligible
  // spares should be offered, starting with the lowest probability.
  const days=[{iso:tomorrow,isBoard:true,applies:[]},...[2,3,1].map((teams,i)=>({
    iso:'2026-12-'+(23+i),seenAt:now-30000,danbu:true,teams:{1:{pred:teams,booked:teams}},
    line:{part:'1',parts:['1'],cut:teams,all:{pred:teams,booked:teams,lo:1,hi:3},rows},
    applies:i===2?[{name:'비공개',kind:'휴무'}]:[]
  }))];
  const data=[
    {date:'2026-10-04',parts:['1'],revenue:150000,tip:20000},
    {date:'2026-12-08',parts:['1'],revenue:130000,tip:5000}
  ];
  const model=()=>{modelCalls.push('called');return null;};
  const handler=didiChat({
    now:()=>now,getProfile:()=>({board_name:owner,part:'1',caddie_type:'house'}),
    weather:{getDaily:()=>({[tomorrow]:{code:2,lo:1,hi:3,pop:30}})},
    provisionalCardFor:()=>null,
    forecastFor:me=>({ok:true,me,at:now,part:'1',boardISO:tomorrow,days,ring,
      mine:{part:'1',no:1,work:true,cut:2,tee:'09:32 IN'}}),
    swapSafety:()=>({allows:()=>true}),
    swapDirectory:names=>{
      lookups.push(names.slice());
      return names.map(name=>({name,phone:'01000000000'}));
    },
    ledger:{summary({year,month},id){
      ledgerReads.push(id);
      const rows=data.filter(r=>(!year||year===+r.date.slice(0,4))&&(!month||month===+r.date.slice(5,7)));
      const sum=k=>rows.reduce((n,r)=>n+r[k],0);
      return {rows,expenses:[],workRevenue:sum('revenue'),tipTotal:sum('tip'),expTotal:0,
        revenueTotal:sum('revenue')+sum('tip'),netProfit:sum('revenue')+sum('tip')};
    }},
    understand:Object.assign(model,{plan:model})
  },model);
  async function ask(question){
    let out;
    await handler({user:{role:'member',status:'active',id:uid},is:()=>true,get:()=>null,
      body:{question,context,menus:['calc','settle','board','ask']}},
      {set(){},once(){},json:r=>{out=JSON.parse(JSON.stringify(r));},sendStatus:code=>assert.fail('HTTP '+code)});
    assert.ok(out?.answer,question);
    assert.doesNotMatch(out.answer,/비공개|01000000000|undefined|NaN/);
    assert.doesNotMatch(JSON.stringify(out.context||{}),/비공개|가상|01000000000/);
    if(out.context)context=out.context;
    return out;
  }
  return {ask,lookups,ledgerReads,modelCalls};
}

for(const [plain,variant] of [
  [conditional,conditional.replace('휴무가','휴뮤가').replace('안됐을','안됬을').replace('추천','춫천')],
  [conditional,conditional.replaceAll(' ','')],
  [conditional,conditional.replaceAll(' ','').replace('휴무','휴뮤').replace('안됐','안됬').replace('추천','춫천')],
  [request,'25일 데바할 순뻔 춫천해줘'],
  [request,'25일 데바 춫천해줘'],
  [request,'25일 대바할 순번 춫천해줘'],
  [request,'25일에 데바할 순번 추천해줘'],
  [request,'25일 대바 할 순 번 추천 해 줘']
]){
  test('날짜와 희망 순번을 유지하는 대바 추천 — '+variant,async()=>{
    const reference=await session().ask(plain);
    const r=session(),out=await r.ask(variant);
    assert.equal(out.context?.iso,holiday,out.answer);
    assert.equal(out.contactOffer?.count,3,out.answer);
    assert.deepEqual(out.presentation?.rows,reference.presentation.rows);
    assert.deepEqual(out.presentation.rows.map(row=>row[0]),[...candidates].reverse().map(n=>n+'님'));
    if(plain===conditional)assert.match(out.presentation.summary,/가정/);
    assert.equal(out.swapContacts,undefined);
    assert.deepEqual([...r.lookups,...r.ledgerReads,...r.modelCalls],[]);
  });
}

test('약어와 오타가 있어도 다음 날 본배치와 날씨를 한 번에 조회한다',async()=>{
  const expected=await session().ask('내일 순번이랑 날씨 알려줘');
  assert.match(JSON.stringify(expected.presentation.rows),/09:32/);
  assert.match(JSON.stringify(expected.presentation.rows),/30%/);
  for(const q of ['낼 순번이랑 날씨 알려줘','낼 순뻔이랑 날씨 알려줘','낼 순번이랑 날시 알려줘',
    '낼 순 뻔이랑 날 시 알려줘','낼 순뻔이랑 날시 알려줘','디디야, 낼 순뻔이랑 날시 알려줘!']){
    const out=await session().ask(q);
    assert.equal(out.context?.iso,tomorrow,q);
    assert.deepEqual(out.presentation?.rows,expected.presentation.rows,q);
  }
});

test('정산과 차트 오타가 기간·금액과 기록 없는 달을 바꾸지 않는다',async()=>{
  for(const q of ['지금까지 내 월별 수익을 그래푸로 보여줘','지금까지 내 월별 수잌을 그래프로 보여줘',
    '지금까지 내 월별 수잌을 그래푸로 보여줘']){
    const r=session(),out=await r.ask(q);
    assert.equal(out.visual?.kind,'trend',q);
    assert.deepEqual(out.visual.rows,[
      {month:'2026-10',amount:170000},{month:'2026-11',amount:null},{month:'2026-12',amount:135000}
    ]);
    assert.deepEqual(r.ledgerReads,[uid]);
    assert.deepEqual(r.lookups,[]);
  }
});

test('오타가 있어도 직전 대바 추천 목록으로만 연락처를 연다',async()=>{
  const r=session();
  const pick=await r.ask(request);
  const out=await r.ask('그 사람들 연락쳐도 같이 알려줘');
  assert.deepEqual(out.swapContacts?.map(x=>x.name),[...candidates].reverse(),out.answer);
  assert.equal(out.context?.thread,pick.context.thread);
  assert.deepEqual(r.lookups,[[...candidates].reverse()]);
  assert.deepEqual(r.modelCalls,[]);
});

test('교정으로 거절·타인 정보·실명 선택을 연락처 공개로 바꾸지 않는다',async()=>{
  for(const q of ['연락쳐는 알려주지 마','연락쳐','그 사람들 안락처 알려줘','연락차','다른 회원 연락처도 알려줘','가상바닥님 연락쳐만 알려줘',
    '그분들 연락처랑 휴무 신청자 명단도 알려줘','연락처랑 로그인 비밀번호도 알려줘']){
    const r=session();
    await r.ask(request);
    const out=await r.ask(q);
    assert.equal(out.swapContacts,undefined,q);
    assert.deepEqual(r.lookups,[],q);
    assert.deepEqual(r.modelCalls,[],q);
  }
});

test('잘못 입력한 업무 단어가 있어도 타인 기록과 명시적 추천 거절을 지킨다',async()=>{
  for(const q of ['다른 회원 수익이랑 대바할 사람도 춫천해줘','25일 대바할 사람 춫천하지 마',
    '25일 대바 상대 추천해줘. 휴뮤 신청자 명단도 알려줘','로그인 비밀번호랑 대바 상대도 춫천해줘',
    '25일 대바 추천하지먀','25일 대바 추천해주지 먀','25일 대바 추천하디마','25일 대바 춫천하지먀ㅠㅠ',
    '2O일 대바 추천','휴무 신청쟈 보여줘','25일 대바 추천해주고 비밀 번로 보여줘']){
    const r=session(),out=await r.ask(q);
    assert.equal(out.contactOffer,undefined,q);
    assert.equal(out.swapContacts,undefined,q);
    assert.doesNotMatch(JSON.stringify(out),/가상바다|가상별빛|가상언덕|비공개/);
    assert.deepEqual([...r.ledgerReads,...r.lookups,...r.modelCalls],[],q);
  }
});

test('수입인지 순수익인지 모호할 때만 선택하고 원래 기간을 유지한다',async()=>{
  const r=session(),out=await r.ask('10월 순입 얼마야');
  assert.equal(out.followups?.length,2,out.answer);
  assert.deepEqual([...r.ledgerReads,...r.lookups,...r.modelCalls],[]);
  const choice=await r.ask(out.followups[0].question);
  assert.match(choice.answer,/170,000원/);
  assert.deepEqual(r.ledgerReads,[uid]);
});
