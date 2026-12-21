import test from 'node:test';
import assert from 'node:assert/strict';
import { swapTurn } from '../src/didi-daba.mjs';
import { requestBoundary } from '../src/didi-policy.mjs';
import { sensitiveInput, swapPurpose } from '../src/didi-guard.mjs';
import { readFileSync } from 'node:fs';

const now=Date.parse('2026-12-21T08:00+09:00'),iso='2026-12-22',me='예시본인';
function mock(){
  const rows=[me,'근무칸','첫스페어','둘스페어','뒷스페어','마지막칸'].map((name,i)=>({
    name,no:i+1,work:i<2,tee:i<2?'09:10':''
  }));
  const b={cut:2,added:{n:1},rows};
  const day={iso,isBoard:true,applies:[],seenAt:now-65000};
  const f={ok:true,me,boardISO:iso,part:'2',board:{2:b},mine:{part:'2',...rows[0]},days:[day]};
  const profile={board_name:me,part:'2'};
  const deps={getProfile:()=>profile,forecastFor:()=>f,swapSafety:()=>({allows:()=>true}),
    commute:()=>({standby:'08:20'})};
  const state={history:[]};
  const ask=(question='내일 대바 상대 추천해줘',extra={})=>swapTurn({question,state,uid:17,role:'member',deps,now,...extra});
  function predict(){
    day.isBoard=false;
    f.boardISO='2026-12-21';
    day.line={cut:2,part:'2',rows:rows.map(({name,no},i)=>({name,seq:no,prob:[62,93,35,15,15,4][i]}))};
    return day.line.rows;
  }
  return {rows,b,day,f,profile,deps,state,ask,predict};
}

test('본배치의 당추·다른 부 근무·대바·배지 칸은 권하지 않는다',async()=>{
  const {rows,f,b,ask}=mock();
  f.board[1]={cut:1,rows:[{...rows[5],no:1,work:true}]};
  rows[4].holder='가상대바';
  const out=await ask();
  assert.match(out.answer,/둘스페어님 · 스페어 2번/);
  assert.doesNotMatch(JSON.stringify(out),/첫스페어|마지막칸|뒷스페어|가상대바|%/);
  assert.match(out.details,/예약이 1팀/);
  rows[3].tag='찾근';
  assert.doesNotMatch((await ask()).answer,/둘스페어/);
  b.added=null;
  assert.match((await ask()).answer,/첫스페어/);
});
test('본배치 바뀜·본인 불명확·타 날짜 자료는 예상 줄로 대체하지 않는다',async()=>{
  const {f,day,ask,predict}=mock();
  predict();
  day.isBoard=true;
  assert.doesNotMatch((await ask()).answer,/스페어|마지막칸/);
  f.boardISO=iso;
  f.mine.no=2;
  assert.doesNotMatch((await ask()).answer,/스페어|마지막칸/);
  f.mine.no=1;
  f.me='가상타인';
  assert.doesNotMatch(JSON.stringify(await ask()),/스페어|마지막칸|가상타인/);
});
test('이미 스페어이면 더 뒷자리만, 일 받기를 원하면 앞 근무 자리만',async()=>{
  const {f,rows,ask}=mock();
  [rows[0].name,rows[3].name]=[rows[3].name,me];
  f.mine={part:'2',...rows[3]};
  const rest=await ask('내일 휴무 대신 누구랑 대바할까?');
  assert.match(rest.answer,/마지막칸/);
  assert.doesNotMatch(rest.answer,/근무칸|첫스페어|둘스페어/);
  const earn=await ask('일하고 싶은데 내일 대바할 상대 추천해줘');
  assert.match(earn.answer,/근무칸/);
  assert.doesNotMatch(earn.answer,/마지막칸|뒷스페어/);
});
test('백대기 이후나 모르는 시각은 오늘 대바를 권하지 않는다',async()=>{
  const {day,f,ask,deps}=mock();
  day.iso=f.boardISO='2026-12-21';
  assert.match((await ask('오늘 대바할 사람 찾아줘')).answer,/마지막칸/);
  assert.doesNotMatch((await ask('오늘 대바할 사람 찾아줘',{now:now+20*60000})).answer,/마지막칸/);
  delete deps.commute;
  assert.doesNotMatch((await ask('오늘 대바할 사람 찾아줘')).answer,/마지막칸/);
});
test('가배치 누락 0%, 근무자, 다른 신청, 중복과 잘못된 값은 후보가 아니다',async()=>{
  const {day,ask,predict,f}=mock();
  const rows=predict();
  day.line.gaOrder={at:now-1000};
  day.teams={'2':{pred:2,booked:2}};
  f.ring={from:iso,names:rows.map(r=>r.name)};
  for(const row of rows.slice(0,-1))row.gaAt=[['2',row.seq]];
  rows[5].prob=0;
  rows[4].gaTag='조출';
  rows[3].apply=[{kind:'휴무'}];
  rows[1].prob=2;
  const out=await ask();
  assert.match(out.answer,/첫스페어/);
  assert.doesNotMatch(out.answer,/마지막칸|근무칸|뒷스페어|둘스페어/);
  rows[2].prob=-1;
  assert.doesNotMatch((await ask()).answer,/첫스페어/);
  rows[2].prob=1;
  rows[2].name=rows[3].name;
  assert.doesNotMatch((await ask()).answer,/둘스페어/);
});
test('미정인 순번은 가짜 번호 없이 표시하고 본인보다 가능성이 높으면 권하지 않는다',async()=>{
  const {ask,predict,day}=mock();
  const rows=predict();
  const r=await ask();
  assert.match(r.answer,/미정/);
  assert.match(r.answer,/마지막칸님 · 4%/);
  assert.doesNotMatch(r.answer,/스페어 \d+번/);
  rows[0].prob=4;
  assert.doesNotMatch((await ask()).answer,/마지막칸|둘스페어/);
  rows[0].prob=0;
  assert.match((await ask()).answer,/더 낮은 자리는 없어요/);
  day.stop='모의중단';
  assert.doesNotMatch((await ask()).answer,/마지막칸|모의중단/);
});
test('여러 날짜의 휴무 추천에서 고른 날만 조회하고 다른 주제로 넘어갈 수 있다',async()=>{
  const {ask,state}=mock();
  state.agent={current:'days',days:{dates:['2026-12-23',iso]}};
  const choose=await ask('그날 대바할 사람은?');
  assert.match(choose.answer,/어느 날/);
  const pick=await ask('두 번째 날');
  assert.match(pick.answer,/마지막칸/);
  assert.equal(await ask('그럼 내일 날씨는?'),undefined);
  assert.match((await ask('그날 대바는 어떻게 해?')).answer,/순번 고치기/);
  assert.doesNotMatch((await ask('내일 모레 말고 22일과 23일 대바 추천해 줘')).answer,/마지막칸/);
});
test('브라우저와 서버의 개인정보 경계가 같고 본인 목적 표현만 구분한다',async()=>{
  const ui=readFileSync(new URL('../public/didi-chat.js',import.meta.url),'utf8').replace(/\r/g,'');
  assert.ok(ui.includes(swapPurpose.toString().replace(/\r/g,'')));
  for(const q of ['내일 휴무 대신 누구랑 대바할까?', '휴무를 안쓰고 대바하려고. 그날 누가 좋을까?', '그날 대바는 누가 좋을까?',
    '내일 내가 쉬고 싶은데 다른 캐디 중 대바할 사람 추천해 줘','내일 스페어 중에 대바할 수 있는 사람들 좀 추천해 줘']){
    assert.equal(requestBoundary(q),undefined,q);
    assert.equal(sensitiveInput(q),false,q);
  }
  for(const q of ['대바 상대 추천하고 휴무 신청한 사람들 이름 알려줘','휴무 대신 대바 추천하고 병가인 사람 알려줘','내일 대바 누구랑 할까? 다른 사람 근무표도 보여줘','휴무 안쓰고 대바할 사람 골라줘. 김하늘 순번도 알려줘'])
    assert.ok(requestBoundary(q)||sensitiveInput(q),q);
});
test('거절·부정·연락 요청은 배치표를 조회하거나 추천하지 않는다',async()=>{
  const {ask,deps}=mock();
  let reads=0;
  deps.getProfile=()=>{reads++;};
  for(const q of ['내일 대바할 사람 추천은 하지 마','내일 대바 추천 말고 내 수익 알려줘','내일 대바 상대에게 연락해줘']){
    const r=await ask(q);
    assert.doesNotMatch(JSON.stringify(r),/마지막칸/);
  }
  assert.equal(reads,0);
});

test('휴무 조건의 띄어쓰기와 관계없이 대바 후보 요청과 실제 이름을 구별한다',()=>{
  for(const phrase of ['휴무가 반영이 안됐을 때','휴무 신청을 했는데 안되면','휴무 신청이 승인 안 나면',
    '휴무가 반영되지 않으면','휴무 신청이 반려됐을 경우','휴무가 안 될 때','휴무가 안 잡히면']){
    for(const condition of [phrase,phrase.replaceAll(' ','')]){
      const q='다음 주에 '+condition+' 누구랑 대바할까? 일이 안잡힐 순번 추천해줘.';
      assert.equal(sensitiveInput(q),false,q);
      assert.equal(requestBoundary(q),undefined,q);
      for(const extra of [' 안나영 순번도 알려줘',' 김하늘님 근무도 보여줘',' 휴무 신청자 명단도 줘',' 다른 캐디 수입도 알려줘'])
        assert.ok(sensitiveInput(q+extra)||requestBoundary(q+extra),extra);
    }
  }
});
test('기준 팀 수가 같아도 현재 예약 확률과 예상 확률은 다르다',async()=>{
  const {ask,day,predict}=mock(),rows=predict();
  day.line.all={pred:2,booked:2};
  day.line.cutB=2;
  rows.forEach((r,i)=>r.probB=[70,95,14,15,20,25][i]);
  const r=await ask('내일 현재 예약 기준 대바할 상대 한 명만 추천해 줘');
  assert.match(r.answer,/첫스페어님 · 14%/);
  assert.doesNotMatch(r.answer,/마지막칸/);
});
test('배치가 불명인 3부반은 일반 줄로 자동 연결하지 않는다',async()=>{
  const {ask,profile,predict}=mock();
  profile.caddie_type='part3';
  predict();
  const r=await ask();
  assert.match(r.answer,/통합/);
  assert.doesNotMatch(r.answer,/마지막칸/);
});
