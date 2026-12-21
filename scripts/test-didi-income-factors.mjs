import test from 'node:test';
import assert from 'node:assert/strict';
import {explainMonth} from '../src/didi-income-reasons.mjs';

const today='2026-12-21',uid=901,now=Date.parse(today+'T11:00:00+09:00');
const base={from:'2026-07',until:'2026-12',metric:'income',tip:true};
function session({target={},others={},expenses=[],previous=base}={}){
  const rows=['07','08','09'].map(m=>({date:'2026-'+m+'-05',revenue:140000,tip:0,parts:['1'],
    ...(m==='08'?target:others)}));
  const reads=[];
  const deps={ledger:{summary(query,user){
    reads.push(user);
    return {rows,expenses};
  }}};
  const ask=async q=>explainMonth({s:q.replace(/[\s?!,.~…]/g,''),today,uid,now,deps,previous,remember:f=>{previous=f}});
  return {ask,reads,rows};
}

test('같은 근무일이라도 실제 팀 수와 팀당 단가를 구별하고 재질문 때 다시 계산한다',async()=>{
  const {ask,rows}=session({others:{revenue:280000,parts:['1','2']}});
  const first=await ask('8월엔왜수입이이렇게적어?');
  assert.match(first.answer,/하루 평균 1팀.*2팀/);
  rows[1]={date:rows[1].date,parts:['1','2'],revenue:210000,tip:0,hole:{2:'front'}};
  const next=await ask('왜?');
  assert.match(next.answer,/팀당 캐디피.*105,000원.*140,000원/);
  assert.match(next.details,/전반 정산 1팀/);
});
test('근무량이 같을 때는 팁 차이를 설명하고 팁 제외 그래프에서는 팁을 다시 넣지 않는다',async()=>{
  const args={others:{tip:20000}};
  const a=await session(args).ask('8월엔왜적어?');
  assert.match(a.answer,/팁이 평균보다 20,000원 적/);
  const b=await session({...args,previous:{...base,tip:false}}).ask('8월엔왜적어?');
  assert.match(b.answer,/팁 제외.*평균과 같/);
  assert.doesNotMatch(b.answer+b.details,/20,000원/);
});
test('지출과 순수익의 방향을 반대로 해석하며 상호명과 자유 입력을 보여주지 않는다',async()=>{
  const expenses=[{date:'2026-08-04',category:'주유',merchant:'가림',amount:170000},
    {date:'2026-08-06',category:'비공개업체',amount:2000}];
  const {ask}=session({expenses});
  const a=await ask('8월엔순수익이왜낮아?');
  assert.match(a.answer,/지출이 평균보다 172,000원 많/);
  assert.match(a.answer,/-32,000원/);
  const b=await ask('8월엔지출이늘어난원인은?');
  assert.match(b.answer,/주유 지출이 평균보다 170,000원 많/);
  assert.doesNotMatch(JSON.stringify([a,b]),/가림|비공개업체/);
});
test('연도가 겹치면 비교할 연도만 확인하고, 애매한 질문에서 월만 이어 말해도 해결한다',async()=>{
  const {ask,reads}=session({previous:{...base,from:'2025-06'}});
  const res=await ask('8월은왜적어?');
  assert.deepEqual(res.followups.map(f=>f.label),['2025년 8월','2026년 8월']);
  assert.deepEqual(reads,[]);
  assert.match((await ask('2026년8월')).answer,/2026년 8월/);
  const b=session();
  assert.match((await b.ask('왜이렇게적지?')).answer,/어느 달/);
  assert.match((await b.ask('8월')).answer,/2026년 8월/);
});
test('부분 월은 다른 달도 같은 날까지만 계산하고 중복·빈 자료로 원인을 단정하지 않는다',async()=>{
  const {ask,rows}=session();
  rows.push({date:'2026-12-10',revenue:75000,parts:['1']},{date:'2026-07-28',revenue:500000,parts:['1','2','3']});
  const a=await ask('이번달은왜이렇게적어?');
  assert.match(a.answer,/21일까지/);
  assert.match(a.details,/140,000원/);
  assert.doesNotMatch(a.details,/500,000원/);
  rows.push(rows[0]);
  assert.match((await ask('이번달은왜이렇게적어?')).answer,/겹쳐/);
});
test('이전 대화가 그래프여도 다른 관심사와 명시적인 두 달 비교는 가로채지 않는다',async()=>{
  const {ask,reads}=session();
  for(const q of ['8월엔왜비가많이왔지?','8월은왜휴장했어?','왜8월휴무신청이안돼?','8월수익을9월과비교하니왜그래?','8월수익목표가왜적어?','다른회원의8월수입은왜적지?'])
    assert.equal(await ask(q),undefined,q);
  assert.deepEqual(reads,[]);
});
