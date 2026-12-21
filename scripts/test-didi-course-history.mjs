import test from 'node:test';
import assert from 'node:assert/strict';
import {courseHistory} from '../src/didi-course-history.mjs';

const rows=[{month:'2027-01'},{month:'2027-02'},{month:'2027-03'}];
const today='2026-12-21';
const month=(ym,length,b)=>Object.fromEntries(Array.from({length},(_,i)=>
  [ym+String(i+1).padStart(2,'0'),{b}]));

test('골프장 팀 수는 공지 우선, 공란 제외, 0팀 포함으로 기록일당 평균을 구한다',()=>{
  const days={...month('202501',20,20),...month('202601',16,40),
    '20250101':{b:20,f:0},'20260101':{b:40,f:60},'20260117':{r:0}};
  const text=courseHistory(rows,today,days);
  assert.match(text,/골프장 전체 하루 평균 \(개인 배치 아님\)/);
  assert.match(text,/1월\(36일치\) 29팀/);
  assert.doesNotMatch(text,/2월|3월/);
});

test('월별 기록이 절반에 못 미치면 해당 연도만 빼고 남은 연도를 밝힌다',()=>{
  const days={...month('202503',22,59),...month('202603',4,100),
    ...month('202502',14,31),...month('202602',13,100),...month('202702',28,99)};
  const text=courseHistory(rows,today,days);
  assert.match(text,/3월\(2025년 22일치\) 59팀/);
  assert.match(text,/2월\(2025년 14일치\) 31팀/);
  assert.doesNotMatch(text,/1월|99팀|100팀/);
});

test('완료된 최근 두 번의 같은 달만 집계하고 개인 팀 수와 계획은 건드리지 않는다',()=>{
  const days={...month('202301',31,1),...month('202401',31,2),
    ...month('202501',31,20),...month('202601',31,30),...month('202701',31,95)};
  const input=Object.freeze([Object.freeze({month:'2027-01',teams:5,expected:11}),{month:'2028-01'}]);
  const text=courseHistory(input,'2027-01-31',days);
  assert.equal(text.match(/1월/g)?.length,1);
  assert.match(text,/1월\(62일치\) 25팀/);
  assert.doesNotMatch(text,/11팀|95팀/);
});

test('불충분하거나 잘못된 자료와 범위는 개인 계획에 부가 설명을 붙이지 않는다',()=>{
  for(const data of [null,{},month('202601',15,20),month('202601',31,-2),month('202601',31,'20')])
    assert.equal(courseHistory(rows,today,data),'');
  const days=month('202601',31,30);
  assert.equal(courseHistory(rows,'2026-02-29',days),'');
  assert.equal(courseHistory(Array(25).fill(rows[0]),today,days),'');
  assert.equal(courseHistory([{month:'2026-01'},null,{month:'2027-13'}],today,days),'');
});
