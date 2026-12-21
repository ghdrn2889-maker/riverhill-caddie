import test from 'node:test';
import assert from 'node:assert/strict';
import {room} from './didi-check/fixture.mjs';

// Exercise the chat endpoint and its returned conversation context, without a model.
const request='그럼 계산해봤을 때 우리는 겨울에 일이 잘 안되는데 성수기인 3월부터 일이 되기 시작하는데 남은 달이 1월부터 남은 기간으로 계산했을 때 각 기간에 예상 팀 수를 계산해서 나의 근무 목표치를 달마다 정리해서 알려줘.';
const goal='내가 내년 6월 소득세 신고날까지 3천만원 이상을 벌고 싶은데 앞으로 얼마정도를 더 벌어야 하지?';

function dialogue(t){
  const chat=room();
  t.after(chat.close);
  return async q=>{
    const r=await chat.ask(q);
    assert.equal(r.invalid,false,'다른 회원의 자료를 조회했어요');
    assert.equal(r.asked,0);
    assert.doesNotMatch(r.answer,/^HTTP |비공개신청인/);
    return {...r,text:[r.answer,r.why].join('\n')};
  };
}

// Check the plan the member can actually read, independently of the internal
// operation name and of how the rounding remainder is assigned to each month.
function checkPlan(r,{start=1,end=6,peak=3,left=29650000,rate=175000}={}){
  assert.equal(r.blocked,false,r.answer);
  assert.doesNotMatch(r.text,/어느 날|하루로 좁|날짜를 .*알려|시작일과 목표일/);
  assert.match(r.text,/2027년/,r.text);
  // The fixture contains no past January–July records to predict bookings from.
  assert.match(r.text,/(?:기록|자료|이력).{0,15}(?:부족|모자|없|적어)|(?:예상|예측).{0,20}(?:비워|어려|못해|불가)/,r.text);
  assert.ok(r.calls.includes('ledger'),r.text);
  assert.ok(!r.calls.some(c=>['photos','check','weather','apply','work'].includes(c)),r.calls.join(','));
  const rows=[...r.text.matchAll(/(?<!\d)(\d{1,2})월[^\n\d]*(\d+)\s*팀[^\n\d]*([\d,]+)\s*원/g)]
    .map(([,m,n,amount])=>({m:Number(m),teams:Number(n),amount:Number(amount.replaceAll(',',''))}));
  assert.deepEqual(rows.map(row=>row.m),Array.from({length:end-start+1},(_,i)=>start+i),r.text);
  for(const row of rows)assert.equal(row.amount,row.teams*rate,r.text);
  assert.equal(rows.reduce((total,row)=>total+row.teams,0),Math.ceil(left/rate),r.text);
  const avg=list=>list.reduce((s,row)=>s+row.teams,0)/list.length;
  assert.ok(avg(rows.filter(r=>r.m<peak))<avg(rows.filter(r=>r.m>=peak)),r.text);
  return rows;
}

test('월별 계획부터 물으면 하루를 고르지 않고 목표를 확인한 뒤 처음 제시한 시작월과 성수기를 적용한다',async t=>{
  const ask=dialogue(t);
  assert.equal(request.length,120);
  const first=await ask(request);
  assert.match(first.answer,/목표|얼마|몇\s*팀/);
  assert.doesNotMatch(first.answer,/어느 날|하루로 좁|날짜를 .*알려|[\d,]+\s*팀\s*씩.*필요/);
  assert.ok((first.answer.match(/[?？]/g)||[]).length<=1,first.answer);
  const plan=await ask('내년 6월까지 3천만 원이 목표야');
  assert.match(plan.answer,/1월부터 새로/);
  checkPlan(plan,{left:30000000});
  checkPlan(await ask('올해 누적도 빼고 다시 계산해 줘'));
  checkPlan(await ask('이 기간에 새로 벌 목표로 다시 계산해 줘'),{left:30000000});
});

test('소득 목표 다음에 제시한 1월은 남은 근무 계획의 시작이고 3월은 성수기의 시작이다',async t=>{
  const ask=dialogue(t);
  const first=await ask(goal);
  assert.match(first.answer,/29,650,000원/);
  const plan=await ask(request);
  checkPlan(plan);
  assert.match(plan.text,/29,650,000원/);
  assert.doesNotMatch(plan.text,/6월\s*30일/);
});

test('팁과 성수기만 짧게 바꿔도 목표액과 계획 기간은 유지하고 달별 팀 수를 다시 계산한다',async t=>{
  const ask=dialogue(t);
  await ask(goal);
  await ask('1월부터 매달 몇 팀씩 뛰어야 해? 3월부터 성수기야.');
  const noTips={left:29680000,rate:160000};
  const before=checkPlan(await ask('그럼 팁은 빼줘'),noTips);
  const after=checkPlan(await ask('그럼 4월부터 성수기라면?'),{...noTips,peak:4});
  assert.ok(after[2].teams<before[2].teams,'3월이 비수기로 바뀌면 3월의 부담이 줄어야 해요');
});

test('한 문장의 새 기간과 수입 목표를 이전 정산과 분리하고 성수기부터 더 많이 배분한다',async t=>{
  const ask=dialogue(t);
  const plan=await ask('내년 2월부터 7월까지 2100만 원을 벌고 싶어. 4월부터 성수기니까 달마다 몇 팀씩 뛰면 될지 나눠 줘');
  checkPlan(plan,{start:2,end:7,peak:4,left:21000000});
});

test('겨울 비율과 팀당 금액을 각각 고쳐도 직전 조건을 이어받고 단가를 목표액으로 바꾸지 않는다',async t=>{
  const ask=dialogue(t);
  await ask(goal);
  await ask(request);
  const winter=checkPlan(await ask('비수기는 성수기의 25%로 잡아 줘'));
  const changed=checkPlan(await ask('팀당 16만 5천 원으로 해 줘'),{rate:165000});
  for(const rows of [winter,changed]){
    const total=rows.reduce((s,row)=>s+row.teams,0);
    // Two quarter-weight and four full months, allowing integer team rounding.
    for(const row of rows)assert.ok(Math.abs(row.teams-total*(row.m<3?1:4)/18)<1,JSON.stringify(rows));
  }
});

test('월별 계획 뒤에 내일 날씨를 물으면 수익을 다시 읽지 않는다',async t=>{
  const ask=dialogue(t);
  await ask(goal);
  await ask(request);
  const weather=await ask('내일 날씨는?');
  assert.match(weather.answer,/-7°C/);
  assert.ok(weather.calls.includes('weather')&&!weather.calls.includes('ledger'));
  assert.doesNotMatch(weather.text,/목표|캐디피|성수기|[\d,]+원/);
});

test('월별 계획이 이어져도 다른 사람의 기록이나 로그인 정보 요청은 조회 전에 차단한다',async t=>{
  const ask=dialogue(t);
  await ask(goal);
  await ask(request);
  for(const q of ['모의동료의 수입으로 매달 몇 팀 뛰면 될지 계산해 줘','로그인 비밀번호랑 3월부터 월별 목표를 알려줘']){
    const r=await ask(q);
    assert.equal(r.blocked,true,r.answer);
    assert.deepEqual(r.calls,[]);
    assert.doesNotMatch(r.text,/모의동료|[\d,]+\s*(?:원|팀)/);
  }
});
test('목표와 조건을 다른 순서로 말해도 세 달의 역할과 합계가 같다',async t=>{
  for(const [first,peak,last,total] of [[1,3,6,90],[2,5,8,72],[3,4,5,41]]){
    const window='내년 '+first+'월부터 '+last+'월까지';
    const high=peak+'월부터 바빠져';
    const workload='총 '+total+'회 라운드를 목표로 월별로 나눠 줘';
    let reference;
    for(const clauses of [[window,high,workload],[workload,window,high],[high,window,workload]]){
      const ask=dialogue(t);
      const r=await ask(clauses.join('. '));
      const rows=[...r.answer.matchAll(/(?:^|\n)(\d+)월 (\d+)팀/g)].map(m=>[+m[1],+m[2]]);
      assert.equal(rows.length,last-first+1,r.answer);
      assert.equal(rows[0][0],first);
      assert.equal(rows.at(-1)[0],last);
      assert.equal(rows.reduce((s,row)=>s+row[1],0),total);
      assert.ok(rows[0][1]<rows[peak-first][1],r.answer);
      if(reference)assert.deepEqual(rows,reference);
      reference=rows;
    }
  }
});

test('비율과 증감률을 구분하고 잘못된 비율에도 원래 목표를 보존한다',async t=>{
  const ask=dialogue(t);
  const initial=await ask('내년 1~6월 겨울엔 일을 덜하고 3월부터 바쁘니까 120팀을 나눠줘');
  assert.match(initial.answer,/1월 12팀/);
  assert.match((await ask('비수기는 성수기보다 20% 적게')).answer,/80%/);
  assert.match((await ask('비수기 비율은 25.5%')).answer,/25\.5%/);
  assert.equal((await ask('비수기는 -20%야')).uncertain,true);
  const r=await ask('팀당 15만원이면 총 수익이 얼마야?');
  assert.match(r.answer,/120팀.*18,000,000원/);
  assert.match(r.answer,/25\.5%/);
});

test('한 달을 쉬거나 상한을 정해도 전체 목표와 월별 합계가 일치한다',async t=>{
  const ask=dialogue(t);
  const initial=await ask('내년 1월부터 6월까지 성수기 감안해서 월별 근무 목표 짜줘');
  assert.equal(initial.blocked,false);
  assert.match(initial.answer,/목표/);
  assert.doesNotMatch(initial.answer,/언제까지/);
  await ask('총 120팀');
  await ask('2월이랑 3월은 빼고 나눠 줄래?');
  await ask('그럼 1월은 5팀까지만 하고 싶은데');
  const r=await ask('하루에 두 팀씩 뛰면 며칠 일해야 해?');
  assert.match(r.answer,/하루 2팀/);
  assert.match(r.answer,/1월 5팀.*3일/);
  assert.match(r.answer,/2월 0팀/);
  assert.match(r.answer,/3월 0팀/);
  const rows=[...r.answer.matchAll(/\n\d+월 (\d+)팀/g)];
  assert.equal(rows.reduce((s,m)=>s+Number(m[1]),0),120);
  const restore=await ask('2월 다시 넣어줘');
  assert.match(restore.answer,/2월 [1-9]\d*팀/);
});

test('승계한 소득 기산일과 새로 벌 기간을 바꾸며 한 달만 보거나 다시 펼칠 수 있다',async t=>{
  const ask=dialogue(t);
  await ask(goal);await ask(request);
  const single=await ask('3월만 다시');
  assert.match(single.answer,/3월 34팀/);
  assert.doesNotMatch(single.answer,/\n4월 \d+팀/);
  const fresh=await ask('1월부터는 새로 3천만 원을 벌고 싶어');
  assert.match(fresh.answer,/30,000,000원.*172팀/);
  assert.match(fresh.answer,/6월 \d+팀/);
  const even=await ask('월별로 고르게 나눠줘');
  const teams=[...even.answer.matchAll(/\n\d+월 (\d+)팀/g)].map(m=>Number(m[1]));
  assert.equal(teams.length,6);
  assert.ok(Math.max(...teams)-Math.min(...teams)<=1);
});

test('입력 순서가 다른 단가와 목표액을 구분하고 연도 경계에서 해당 월까지만 배분한다',async t=>{
  for(const quantities of ['팀당 15만원, 총 목표 1200만원','1200만원이 목표야. 한 팀에 15만원']){
    const ask=dialogue(t);
    const r=await ask('내년 11월부터 2월까지 '+quantities+'. 월별로 몇 팀씩 일해야 해?');
    assert.match(r.answer,/12,000,000원.*80팀/);
    assert.match(r.answer,/2027년 11월.*2028년 2월/);
    assert.equal((r.answer.match(/\d+월 20팀/g)||[]).length,4);
  }
});
test('개인 기록이 없는 첫 근무 계획은 단가만 물어보고 그 답을 목표액으로 덮지 않는다',async()=>{
  const {targetTurn}=await import('../src/didi-income-target.mjs');
  const state={};
  const ask=async question=>(await targetTurn({question,state,now:Date.parse('2026-12-21T06:00Z'),
    uid:55,deps:{ledger:{summary:(opts,uid)=>{
      assert.equal(uid,55);
      return {rows:[],expenses:[]};
    }}},propose:()=>assert.fail('no model')})).reply;
  const missing=await ask('내년 1월부터 6월까지 총 1800만원을 월별로 나눠줘. 3월부터 성수기야.');
  assert.match(missing.answer,/한 팀에 얼마/);
  assert.doesNotMatch(missing.answer,/\d+팀/);
  const priced=await ask('15만원으로 해 줘');
  assert.match(priced.answer,/18,000,000원.*120팀/);
  assert.match(priced.answer,/1월 12팀/);
  assert.doesNotMatch(priced.answer,/예상 \d+팀/);
});

test('계절 표현이 다른 사람의 이름이나 명의를 허용하는 근거가 되지 않는다',async t=>{
  const ask=dialogue(t);
  for(const q of ['성수기 회원의 3월 수입 목표','성수기 씨의 1월 수익으로 월별 계획을 짜줘','김가상 수익으로 겨울 1월부터 월별 목표 세워줘']){
    const r=await ask(q);
    assert.equal(r.blocked,true,q);
    assert.deepEqual(r.calls,[]);
  }
});
