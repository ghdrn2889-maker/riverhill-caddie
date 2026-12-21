import test from 'node:test';
import assert from 'node:assert/strict';
import {dayNetHistory} from '../src/teamhist.mjs';

const target='2026-12-22',today='2026-12-21';
const change=(b,d)=>({b,f:b+d});

test('배치와 수정 공지의 하루 순변동만 계산하고 공지 누락과 0팀을 구분한다',()=>{
  const data={
    '20260105':change(20,2),'20260106':change(20,-3),'20260107':change(20,1),
    '20260108':change(20,7),'20260109':{b:20,f:0},'20260112':{b:20},
    '20260113':{b:20,f:null},'20260114':{b:20,f:'30'},'20260115':{b:20,f:-1},
    '20260116':{b:20,f:9.5},'20260119':{f:30},'20260120':{b:20,f:0,x:'휴장'}
  };
  assert.deepEqual(dayNetHistory(target,20,today,7,data),
    {total:10,n:5,median:1,lo:-3,hi:2,min:-20,max:7,down:2,atLeast:1,more:2,band:6});
});

test('같은 철의 평일만 비교하고 경계의 팀 수는 포함하되 징검다리와 휴장일은 제외한다',()=>{
  const data={
    '20251222':change(14,4),'20260105':change(26,3),'20260202':change(20,0),
    '20251223':change(13,9),'20260106':change(27,9),'20260303':change(20,9),
    '20251128':change(20,9),'20251225':change(20,9),'20251226':change(20,9),
    '20251227':change(20,9),'20260107':{b:20,f:29,x:'1부 휴장'}
  };
  assert.deepEqual(dayNetHistory(target,20,today,4,data),
    {total:3,n:3,median:null,lo:null,hi:null,min:null,max:null,down:0,atLeast:1,more:2,band:6});
});

test('평일 공휴일은 주말과 묶고 작은 배치에는 5팀 폭을 사용한다',()=>{
  const data={
    '20251225':change(2,3),'20251227':change(12,2),'20251228':change(7,-2),
    '20251226':change(7,7),'20251229':change(7,7),'20260103':change(13,7)
  };
  for(const date of ['2026-12-25','2026-12-26'])
    assert.deepEqual(dayNetHistory(date,7,today,null,data),
      {total:3,n:3,median:null,lo:null,hi:null,min:null,max:null,down:1,atLeast:null,more:2,band:5});
});

test('오늘과 대상일 중 더 이른 날부터는 계산에 넣지 않는다',()=>{
  const data={'20261218':change(25,2),'20261221':change(25,4),'20261222':change(25,5),'20261223':change(25,9)};
  for(const [date,asOf] of [[target,today],[today,target],[today,today]])
    assert.deepEqual(dayNetHistory(date,25,asOf,3,data),
      {total:1,n:1,median:null,lo:null,hi:null,min:null,max:null,down:0,atLeast:0,more:1,band:8});
});

test('잘못된 입력은 null이고 비교할 자료가 없는 경우는 빈 집계다',()=>{
  for(const bad of [null,'2026-02-29','20260102','2026-00-07','2026-13-01','2026-01-32','2026-01-2']){
    assert.equal(dayNetHistory(bad,5,today,null,{}),null);
    assert.equal(dayNetHistory(target,5,bad,null,{}),null);
  }
  for(const bad of [-1,'5',NaN,0,1.5]){
    assert.equal(dayNetHistory(target,bad,today,null,{}),null);
    assert.equal(dayNetHistory(target,5,today,bad,{}),null);
  }
  for(const bad of [null,[],false,''])assert.equal(dayNetHistory(target,5,today,null,bad),null);
  const data={'20260230':change(5,4),'20260105':{b:0,f:3},'20260106':{b:'5',f:9},'20260107':{b:5.5,f:9}};
  assert.deepEqual(dayNetHistory(target,5,today,null,data),
    {total:0,n:0,median:null,lo:null,hi:null,min:null,max:null,down:0,atLeast:null,more:0,band:5});
});
