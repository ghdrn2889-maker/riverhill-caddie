import test from 'node:test';
import assert from 'node:assert/strict';
import {calendarFacts} from '../src/didi-calendar-facts.mjs';

const uid=801,today='2026-09-04',now=Date.parse(today+'T00:15:00+09:00');
const opts={from:'2026-08',until:'2026-09',today,uid,now};
const wd={
  isWorkDay:d=>d.kind==='work'||(!d.userKind&&d.rounds?.[1]?.kind==='work'),
  isWorkDone:(d,t)=>t===now&&(d.date<today||!!d.stampedAt)
};
function fixture(days){
  const reads=[],deps={wd,journal:{listJournal:async(...args)=>{reads.push(args);return days;}}};
  return {reads,get:(params={})=>calendarFacts({...opts,deps,...params})};
}

test('근무 달력은 본인 일지를 한 번만 읽고 분류별 날짜 수만 돌려준다',async()=>{
  const days=[
    {date:'2026-07-31',kind:'off',offType:'sick'},
    {date:'2026-08-01',kind:'off',offType:'sick',memo:'외부 전달 금지'},
    {date:'2026-08-02',kind:'off',offType:'vacation'},
    {date:'2026-08-03',kind:'off'},
    {date:'2026-08-04',kind:'spare'},
    {date:'2026-08-05',kind:'off',offType:'sick',excluded:true},
    {date:'2026-08-06',kind:'off',duty:{kind:'벌당'}},
    {date:'2026-08-07',kind:'work',duty:{kind:'당번'},twoRounds:true},
    {date:'2026-08-08',kind:'off',offReason:'closed'},
    {date:'2026-08-09',memo:'병가',mood:'hard'},
    {date:'2026-08-10',kind:'off',userKind:true,offType:'sick',rounds:{1:{kind:'work'}}},
    {date:'2026-09-01',kind:'work'},
    {date:today,kind:'work'},
    {date:'2026-09-05',kind:'off',offType:'sick'},
    {date:'2026-09-06',kind:'work',stampedAt:now}
  ];
  const before=structuredClone(days),{get,reads}=fixture(days);
  const facts=await get();
  assert.deepEqual(reads,[[{},uid]]);
  assert.deepEqual(days,before);
  assert.deepEqual([...facts],[
    ['2026-08',{sick:2,off:3,dutyOff:1,closedOff:1,vacation:1,spare:1,worked:1,recorded:8}],
    ['2026-09',{sick:0,off:0,vacation:0,spare:0,worked:1,recorded:1}]
  ]);
  days.find(d=>d.date===today).stampedAt=now;
  const partial=await get({throughDay:4});
  assert.equal(partial.get('2026-08').recorded,4);
  assert.equal(partial.get('2026-09').worked,2);
});

test('당번만 있거나 메모만 있는 달, 비어 있거나 불완전한 일지에는 추정치를 넣지 않는다',async()=>{
  const off={date:'2026-08-11',kind:'off'};
  for(const input of [undefined,{},[],[{date:'2026-08-01',memo:'휴가'}],
    [{date:'2026-08-11',duty:{kind:'당번'}}],[off,{date:'2026-08-32'}],[off,{...off,kind:'work'}]])
    assert.equal((await fixture(input).get()).size,0);
  const deps={wd,journal:{listJournal(){throw Error('unavailable')}}};
  assert.equal((await calendarFacts({...opts,deps})).size,0);
});

test('본인과 날짜 범위가 확인되지 않으면 일지를 열지 않는다',async()=>{
  const {get,reads}=fixture([]);
  for(const args of [{uid:0},{uid:'801'},{uid:1.1},{from:'2026-09-01'},{until:'2026-07'},
    {until:'2026-10'},{today:'2026-09-31'},{throughDay:0},{throughDay:32},{now:now-86400000}])
    assert.equal((await get(args)).size,0);
  assert.deepEqual(reads,[]);
});
