import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveRange,rangeSignal} from '../src/didi-range.mjs';

const now=Date.parse('2026-12-20T15:01:00Z'); // Monday in Korea
const ask=(question,prior,hints)=>resolveRange({question,now,prior,hints});
const initial={start:'2026-12-22',end:'2027-01-01',weekdays:[0,1,2,3,4,5,6],excluded:[],limit:2,consecutive:false};

test('휴무 날짜를 찾는 요청과 특정일 상담, 기존 비교, 신청 기한을 구분한다',()=>{
  for(const q of ['앞으로 휴무를 쓰면 좋을 날들을 둘러본 뒤 나한테 추천해줘','다음 주 언제 쉬어야 할까?',
    '이번 달 남은 날', '며칠 쉴 수 있을까?', '주말 빼고', '평일만', '휴무 추천해 줘','휴무 쓰기 좋은 날들',
    '다음주 월요일부터 수요일까지','25일은 제외하고','크리스마스 빼고','주말에 하루만', '월말까지','아무 때나 골라 줘'])
    assert.equal(rangeSignal(q),true,q);
  for(const q of ['내일 쉬어도 돼?', '다음주 월요일에 휴무를 쓸까?', '금요일에 쉴까?', '25일이랑 26일 중 언제 쉬는 게 나아?',
    '둘 중엔 언제 쉬는 게 나아?', '크리스마스에 쉬면 좋을까?', '휴무 신청 마감 언제야?', '12월 25일 휴무 추천해?',
    '1월 1일 수입 얼마나 될까?', '이번달 24일', '그날은 어때?', '내일 출발은 언제야?'])
    assert.equal(rangeSignal(q),false,q);
});

test('모델 없이도 한국 날짜 기준 내일부터 11일, 주·월·연도 경계를 구한다',()=>{
  assert.deepEqual(ask('앞으로 휴무를 쓰면 좋을 날들을 둘러본 뒤 나한테 추천해줘'),initial);
  assert.deepEqual(ask('이번 주 남은 날'),{...initial,end:'2026-12-27'});
  assert.deepEqual(ask('다음 주 중 주말 빼고'),{...initial,start:'2026-12-28',end:'2027-01-03',weekdays:[1,2,3,4,5]});
  assert.deepEqual(ask('다음 주 월요일부터 수요일까지'),{...initial,start:'2026-12-28',end:'2026-12-30'});
  for(const q of ['이번 달 남은 날','월말까지','연말까지'])assert.deepEqual(ask(q),{...initial,end:'2026-12-31'});
  for(const q of ['다음 달','1월에','2027년 1월에'])assert.deepEqual(ask(q),{...initial,start:'2027-01-01',end:'2027-01-31'});
  assert.deepEqual(ask('12월 30일부터 1월 2일까지'),{...initial,start:'2026-12-30',end:'2027-01-02'});
  assert.deepEqual(ask('31일부터 2일까지'),{...initial,start:'2026-12-31',end:'2027-01-02'});
  assert.deepEqual(ask('2026-12-24~12/30'),{...initial,start:'2026-12-24',end:'2026-12-30'});
  assert.deepEqual(ask('내일부터 3일간'),{...initial,end:'2026-12-24'});
  assert.deepEqual(ask('일주일 동안'),{...initial,end:'2026-12-28'});
  assert.equal(resolveRange({question:'다음 달',now:Date.parse('2028-01-31T10:00:00Z')}).end,'2028-02-29');
});

test('제외한 날짜와 요일, 보여줄 개수와 연속 조건은 새 요청만 덮어쓴다',()=>{
  const first=ask('이번 주말 중에 골라 줘');
  assert.deepEqual(first,{...initial,end:'2026-12-27',weekdays:[0,6]});
  const only=ask('토요일만 빼고 딱 하루만',first);
  assert.deepEqual(only,{...first,weekdays:[0],limit:1});
  assert.deepEqual(ask('휴무는 아낄래',only),only);
  assert.deepEqual(ask('주말 빼고',first).weekdays,[1,2,3,4,5]);
  assert.deepEqual(ask('주말 중에 하나만 골라줘',first),{...first,limit:1});
  assert.deepEqual(ask('금요일은 안 돼',ask('평일만')).weekdays,[1,2,3,4]);
  assert.deepEqual(ask('공휴일 빼고').excluded,['2026-12-25','2027-01-01']);
  assert.deepEqual(ask('금요일만').weekdays,[5]);
  assert.deepEqual(ask('이번 주 금요일은 빼고',ask('평일만')).weekdays,[1,2,3,4]);
  assert.deepEqual(ask('목요일과 금요일 제외').weekdays,[0,1,2,3,6]);
  const except=ask('크리스마스와 26일은 빼고');
  assert.deepEqual(except,{...initial,excluded:['2026-12-25','2026-12-26']});
  assert.deepEqual(ask('25일도 포함해 줘',except),{...initial,excluded:['2026-12-26']});
  assert.deepEqual(ask('이틀 연달아',except),{...except,consecutive:true});
  assert.deepEqual(ask('연속 3일'),{...initial,limit:3,consecutive:true});
  assert.deepEqual(ask('이틀 따로 줘',ask('이틀 연달아')),initial);
  assert.deepEqual(first.weekdays,[0,6]);
  assert.deepEqual(except.excluded,['2026-12-25','2026-12-26']);
});

test('로컬 계획은 빠진 조건만 채우고 명시한 요청과 기존 필터를 보존한다',()=>{
  const hints={period:'next_month',days:'weekend',count:3,consecutive:true};
  assert.deepEqual(ask('찾아 봐',undefined,hints),
    {...initial,start:'2027-01-01',end:'2027-01-31',weekdays:[0,6],limit:3,consecutive:true});
  assert.deepEqual(ask('이번 주 평일 중 하나만 하루 골라 줘',undefined,hints),
    {...initial,end:'2026-12-27',weekdays:[1,2,3,4,5],limit:1});
  assert.deepEqual(ask('다시 골라 줘',initial,hints),initial);
  assert.deepEqual(ask('그럼?',undefined,{period:'keep',days:'keep',count:0}),initial);
  assert.deepEqual(ask('추천해 줘',undefined,{period:'invalid',days:'maybe',count:999,consecutive:'true'}),initial);
});

test('잘못된 날짜와 지난 기간을 다음 날로 대체하지 않는다',()=>{
  for(const q of ['지난주 중에','2026년 2월 29일부터','11월 31일까지', '13월에', '연속 4일', '2026-12-29부터 2026-12-26까지'])
    assert.ok(ask(q).error,q);
  assert.ok(resolveRange({question:'이번 달 남은 날',now:Date.parse('2026-12-31T12:00:00+09:00')}).error);
  assert.ok(resolveRange({question:'이번 주 중',now:Date.parse('2026-12-27T12:00:00+09:00')}).error);
});
