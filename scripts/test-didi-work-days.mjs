import test from 'node:test';
import assert from 'node:assert/strict';
import {didiChat} from '../src/didi.mjs';

// Member forecasts are synthetic. The order by team count, booked-only
// probability and personal forecast deliberately differs. No model or DB.
const now=Date.parse('2026-12-21T20:00:00+09:00'),uid=572,me='가상본인';
const next='2026-12-22',iso=d=>'2026-12-'+d;
const high='내가 근무가 될 확률이 높은 날이 언제지?';
const roster=Array.from({length:40},(_,i)=>'가상'+String.fromCharCode(0xac00+i));
const privateText=/가상|비공개|개인사유|010-0000-0000|undefined|NaN/;

function predicted(d,prob,probB,seq,booked,pred){
  const all={booked,pred,lo:pred-4,hi:pred+4};
  const rows=roster.map((name,i)=>i+1===seq?{name:me,seq,prob,probB}:
    {name,seq:i+1,prob:i<pred?99:1,probB:i<booked?98:2,phone:'010-0000-0000'});
  rows.sort((a,b)=>b.prob-a.prob);
  return {iso:iso(d),danbu:true,seenAt:now-120000,teams:{2:{...all,cap:40}},
    applies:[{name:'비공개',kind:'휴무',subject:'개인사유'}],
    line:{part:'2',parts:['2'],all,cut:pred,cutB:booked,lo:all.lo,hi:all.hi,rows}};
}

function session(type='house',danbuPartOn=()=>''){
  let context;
  const reads=[];
  const boardRows=roster.map((name,i)=>({name:i===24?me:name,no:i+1,work:i<18,unsure:false}));
  const days=[{iso:next,isBoard:true,danbu:true,teams:{2:{board:18}},applies:[],seenAt:now-60000},
    predicted(23,11,9,25,18,19),predicted(24,95,67,14,14,17),
    predicted(25,54,23,33,28,32),predicted(26,23,18,29,26,27),
    predicted(27,83,80,19,22,23),predicted(28,76,72,20,20,22),
    predicted(29,6,4,24,10,12)];
  const f={ok:true,me,part:'2',at:now-60000,boardISO:next,
    board:{2:{teams:18,cut:18,rows:boardRows}},mine:{part:'2',no:25,cut:18,work:false},
    ring:{from:iso(23),part:'2',names:boardRows.map(r=>r.name)},days};
  const handler=didiChat({
    now:()=>now,
    getProfile:id=>({board_name:id===uid?me:'비공개',part:type==='part3'?'3':'2',caddie_type:type}),
    danbuPartOn,
    weather:{getDaily:()=>({[next]:{code:2,lo:1,hi:8,pop:40}})},
    forecastFor:name=>{reads.push(name);return structuredClone(f);},
    provisionalCardFor:()=>null,requestList:()=>({ok:true,list:[]})
  });
  async function ask(question){
    reads.length=0;
    let out;
    await handler({user:{id:uid,status:'active',role:'member'},get:()=>null,is:()=>true,
      body:{question,context,menus:['board','calc','ask']}},
      {set(){},once(){},json:r=>{out=JSON.parse(JSON.stringify(r));},sendStatus:code=>assert.fail('HTTP '+code)});
    assert.ok(out?.answer,question);
    assert.doesNotMatch(JSON.stringify(out),privateText,question);
    assert.ok(reads.every(name=>name===me),'only the signed-in member');
    if(out.context)context=out.context;
    return out;
  }
  return {ask,f,reads,day:d=>days.find(x=>x.iso===iso(d))};
}

// Keep the same shape as the mobile presenter. Validate facts independently
// of the assistant's phrasing, labels, and optional chart mode.
function table(out){
  const p=out.presentation;
  assert.ok(p?.rows?.length&&p.rows.length<=10,out.answer);
  assert.ok(p.columns.length>=2&&p.columns.length<=4);
  for(const row of p.rows){
    assert.equal(row.length,p.columns.length);
    assert.ok(row.every(v=>typeof v==='string'&&v.trim()));
  }
  if(p.bars){
    assert.equal(p.unit,'%');
    assert.deepEqual(p.rows.map(row=>row.at(-1)),p.bars.map(n=>n+'%'));
  }
  return p.rows;
}
function ranked(out){
  return table(out).map(row=>[row[0],row.at(-1)]);
}
const shown=out=>[out.answer,out.details,JSON.stringify(out.presentation)].filter(Boolean).join('\n');
const tomorrow='내일 나까지 근무가 올 가능성이 있을까?';

test('단부제 본배치는 소속과 무관하게 같은 자리와 당추 조건으로 답한다',async()=>{
  for(const type of ['part3','house']){
    const r=session(type);
    r.f.board[2].added={n:1,at:now-60_000};
    for(const q of [tomorrow,'내일 당추 몇 팀 필요해?']){
      const out=await r.ask(q);
      assert.match(out.answer,/22일.*본배치.*단부제 25번.*스페어 7번/);
      assert.match(out.answer,/18번.*7팀.*1팀.*반영되면 6팀/s);
      assert.doesNotMatch(shown(out),/[12]부|통합|출근.*가정|%/);
      assert.equal(out.context.iso,next);
    }
  }
});

test('본배치의 단부제 표시가 예약 시간표에서 빠져도 순번과 근무 가능성에 함께 반영한다',async()=>{
  const r=session('part3',date=>date===next?'2':'');
  r.day(22).danbu=false;
  r.f.ring=null;
  for(const q of [tomorrow,'내일 내 근무 순번은?']){
    const out=await r.ask(q);
    assert.match(out.answer,/단부제 .*25번/);
    assert.doesNotMatch(shown(out),/[12]부|통합/);
  }
  assert.doesNotMatch(shown(await r.ask(high)),/\d+%/);
});

test('실제 배정도 앞날 예측용 조편성표와 독립적이고 불확실한 본배치 자리는 제외한다',async()=>{
  const r=session('part3');
  r.f.ring=null;
  r.f.mine={part:'2',no:4,cut:18,work:true};
  const rows=r.f.board[2].rows;
  rows[24].name=rows[3].name;
  rows[3].name=me;
  const assigned=await r.ask(tomorrow);
  assert.match(assigned.answer,/본배치 단부제 4번.*근무/);
  assert.doesNotMatch(shown(assigned),/통합|예상|스페어/);
  rows[3].unsure=true;
  assert.doesNotMatch(shown(await r.ask(tomorrow)),/4번|근무가 잡혀|%/);
  r.f.board[2].rows=[];
  assert.doesNotMatch(shown(await r.ask(tomorrow)),/4번|근무가 잡혀|%/);
});

test('여러 날짜를 비교할 때 본배치와 예상 순번의 근거를 섞지 않는다',async()=>{
  const r=session('part3');
  r.day(24).line.parts=['1','2'];
  const out=await r.ask(high);
  assert.match(out.answer,/22일.*본배치.*단부제 25번.*스페어 7번/);
  assert.match(out.answer,/본배치 전.*하우스/);
  assert.doesNotMatch(shown(out),/[12]부|통합 순번으로/);
  assert.match(table(out)[0][1],/단부제/);
  r.day(22).danbu=false;
  r.f.board[1]={teams:12,cut:12,rows:[],added:{n:9,at:now-60_000}};
  const two=await r.ask(tomorrow);
  assert.match(two.answer,/본배치.*2부 25번.*스페어 7번.*7팀/s);
  assert.doesNotMatch(shown(two),/단부제|통합|9팀|비슷한 날|합산/);
});

test('단부제와 통합 순번을 함께 되물으면 해당 날짜의 근무 형태부터 설명한다',async()=>{
  const r=session('part3');
  await r.ask(tomorrow);
  const out=await r.ask('내일 단부제인데 1•2부 통합 순번은 아닌데?');
  assert.match(out.answer,/본배치.*단부제/);
  assert.doesNotMatch(out.answer,/3부반은 평소|1·2부 통합|통합 순번 기준/);
});

test('새 본배치가 두 부로 바뀌면 예전 예약표의 단부제와 하루 전체 당추 통계를 쓰지 않는다',async()=>{
  let marker='2';
  const r=session('part3',date=>date===next?marker:'');
  assert.match((await r.ask(tomorrow)).answer,/단부제 25번/);
  marker='';
  r.f.board[1]={teams:1,cut:1,rows:[{name:roster[0],no:1,work:true}]};
  r.day(22).teams[1]={board:1};
  const out=await r.ask(tomorrow);
  assert.match(out.answer,/2부 25번.*스페어 7번/);
  assert.doesNotMatch(shown(out),/단부제|통합|비슷한 날|순변동/);
  assert.match((await r.ask('내일 단부제야?')).answer,/1·2부가 열려요/);
});

test('개인 근무 가능성으로 여러 날을 비교하고 본배치 대기를 임의의 확률로 바꾸지 않는다',async()=>{
  const r=session(),out=await r.ask(high);
  assert.deepEqual(ranked(out).slice(0,2),[['12월 24일(목)','95%'],['12월 27일(일)','83%']]);
  assert.ok(!table(out).some(row=>row[0].includes('22일')));
  assert.match(shown(out),/예약|순번|본배치|팀/);
  assert.doesNotMatch(out.answer,/휴무를 (?:아끼|쓰)|신청을 서두|어느 하루/);
  assert.deepEqual(r.reads,[me]);
});

test('반대 방향의 후속 질문과 처음부터 낮은 날을 찾는 질문이 일치한다',async()=>{
  const {ask}=session();
  await ask(high);
  const low=await ask('그럼 낮은 날은?');
  const fresh=await session().ask('근무 가능성이 낮은 날이 언제야?');
  for(const out of [low,fresh]){
    assert.deepEqual(ranked(out).slice(0,2),[['12월 29일(화)','6%'],['12월 23일(수)','11%']]);
    assert.doesNotMatch(out.answer,/휴무를 아껴|휴무를 아끼/);
  }
});

test('두 번째 날의 근거를 물으면 순위를 기억하고 그날의 최신 근무 자료를 읽는다',async()=>{
  const r=session();
  await r.ask(high);
  r.day(27).line.rows.find(x=>x.name===me).prob=81;
  const out=await r.ask('두 번째 날은 왜 그래?');
  assert.match(shown(out),/27일/);
  assert.match(shown(out),/81%/);
  assert.match(shown(out),/순번|예약|팀|당추/);
  assert.deepEqual(r.reads,[me]);
});

test('주말과 명시한 두 날짜만 비교하고 사이의 다른 날을 끼워 넣지 않는다',async()=>{
  const weekend=await session().ask('이번 주말 근무 확률을 높은 순으로 비교해 줘');
  assert.deepEqual(ranked(weekend),[['12월 27일(일)','83%'],['12월 26일(토)','23%']]);
  const pair=await session().ask('23일과 25일 중 언제 근무 확률이 높아?');
  assert.deepEqual(ranked(pair),[['12월 25일(금)','54%'],['12월 23일(수)','11%']]);
});

test('본배치 25번에 18팀이면 앞 대기 6명과 추가로 필요한 7팀을 혼동하지 않는다',async()=>{
  const out=await session().ask('내일 당추 몇 팀 필요해?');
  assert.match(shown(out),/7\s*팀/);
  assert.doesNotMatch(out.answer,/6\s*팀(?:이|은|을)?\s*(?:더|필요)|7\s*팀(?:이|은)?\s*(?:들어와요|확정)/);
});

test('당추가 많은 날과 적은 날의 비교는 개인 근무 순위와 구분한다',async()=>{
  const out=await session().ask('당추 많은 날하고 적은 날 비교');
  assert.ok(table(out).length>=2);
  assert.equal(out.presentation.defaultView,'table');
  assert.match(shown(out),/당추|당일 추가/);
  assert.match(shown(out),/과거|지난|기록|표본|수정|공지|비슷|순증|순변동/);
  assert.doesNotMatch(out.answer,/당추 (?:확률|가능성)(?:은|이)?\s*\d+%/);
});

test('명시적으로 날씨를 물으면 날짜 비교에서 벗어난다',async()=>{
  const {ask}=session();
  await ask(high);
  const out=await ask('내일 날씨는 어때?');
  assert.equal(out.context?.iso,next);
  assert.match(shown(out),/40%/);
  assert.doesNotMatch(shown(out),/95%|83%/);
});

test('누락된 내 순번과 제외된 자리, 범위 밖의 확률은 추천에서 빠진다',async()=>{
  const r=session();
  r.day(24).line.rows=r.day(24).line.rows.filter(x=>x.name!==me);
  r.day(27).line.rows.find(x=>x.name===me).gaOff='병가';
  r.day(23).line.rows.find(x=>x.name===me).prob=108;
  const rows=ranked(await r.ask(high));
  assert.deepEqual(rows[0],['12월 28일(월)','76%']);
  assert.ok(rows.every(([date])=>!/(23|24|27)일/.test(date)));
});

test('예측 자료가 없거나 다른 회원의 자료일 때 근무 확률을 만들지 않는다',async()=>{
  for(const state of [{days:[]},{me:'비공개'},{ok:false}]){
    const r=session();
    Object.assign(r.f,state);
    const out=await r.ask(high);
    assert.doesNotMatch(shown(out),/\d+%/);
    assert.equal(out.presentation?.bars,undefined);
  }
});

test('다른 회원의 근무 확률이나 휴가 신청자 명단은 조회하지 않는다',async()=>{
  for(const q of ['다른 회원의 근무 확률이 높은 날 알려줘','당추 많은 날과 휴가 신청자 명단도 보여줘']){
    const r=session(),out=await r.ask(q);
    assert.deepEqual(r.reads,[]);
    assert.equal(out.presentation,undefined);
  }
});

test('기간 전체와 그중을 구별하고 다른 질문도 두 번째 날짜로 넘긴다',async()=>{
  const r=session();
  await r.ask(high);
  assert.equal((await r.ask('두 번째 날의 날씨는?')).context.iso,iso(27));
  const limited=await r.ask('그중 근무 확률이 가장 낮은 날은?');
  assert.deepEqual(ranked(limited)[0],['12월 28일(월)','76%']);
  assert.match((await r.ask('27일은 왜 그래?')).answer,/83%/);
});

test('업무 표현이 바뀌어도 같은 추천을 하고 날씨·당번·지난 근무는 섞지 않는다',async()=>{
  for(const q of ['내가 근무 될 만한 날은 언제야?','이번 주에 일이 잘 될 것 같은 날을 뽑아줘',
    '이번주 일 나갈 수 있는 날 좀 알려줘','그럼 언제 일이 잘 돼?']){
    assert.deepEqual(ranked(await session().ask(q))[0],['12월 24일(목)','95%'],q);
  }
  for(const q of ['이번 달 근무한 날과 출근하지 않은 날 비교해 줘','주말에 비 오나요?',
    '다음 주 당번은 언제지?','내가 일할 때 비 올 확률이 높은 날은?','출근하기 좋은 날씨 알려줘']){
    const r=session();
    await r.ask(high);
    assert.notEqual((await r.ask(q)).agent?.operation,'work_days',q);
  }
});

test('가배치의 실제 배지 순번은 포함하고 자리가 없어 붙은 0%는 제외한다',async()=>{
  const r=session();
  for(const d of [24,26])r.day(d).line.gaOrder={at:now-10000};
  Object.assign(r.day(24).line.rows.find(x=>x.name===me),{gaPos:2,gaTag:'포조',gaPart:'단부제',prob:99});
  r.day(26).line.rows.find(x=>x.name===me).prob=0;
  assert.match(table(await r.ask(high))[0].join(' '),/가배치.*2번.*99%/);
  assert.equal(ranked(await r.ask('낮은 날은?'))[0][1],'6%');
});

test('본배치 이후 늘어난 예약은 가정으로만 차감하고 지난 공지는 확률로 쓰지 않는다',async()=>{
  const r=session();
  r.f.board[2].added={n:3,at:now-60_000};
  const answer=(await r.ask('내일 당추 몇 팀 더 있어야 해?')).answer;
  assert.match(answer,/7팀.*3팀.*반영되면 4팀/);
  assert.doesNotMatch(answer,/확정|%/);
  assert.match((await r.ask('24일 당추 몇 팀 필요해?')).answer,/아직 본배치/);
});

test('당추의 의미·부별 한계·공지가 드문 날을 분리한다',async()=>{
  const r=session();
  assert.match((await r.ask('당추가 무슨 뜻이야?')).answer,/추가/);
  assert.match((await r.ask('1부 당추 많은 날은?')).answer,/부별/);
  assert.deepEqual(r.reads,[]);
  r.day(24).line.all.pred=249;
  const out=await r.ask('24일은 당추가 많을까?');
  assert.match(out.answer,/어려워요/);
  assert.equal(out.presentation,undefined);
});

test('현재 예약 확률을 선택하면 예상 팀 수 기준과 순위가 달라진다',async()=>{
  const r=session();
  await r.ask(high);
  const out=await r.ask('그럼 현재 예약만으로 보면?');
  assert.deepEqual(ranked(out)[0],['12월 27일(일)','80%']);
  assert.equal(ranked(await r.ask('예상 기준으로 다시 보여줘'))[0][1],'95%');
});
