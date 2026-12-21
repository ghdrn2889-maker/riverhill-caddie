import test from 'node:test';
import assert from 'node:assert/strict';
import {capacity} from '../src/didi-capacity.mjs';

const base={today:'2026-12-21',start:'2027-01-01',end:'2027-06-30'};
const plan=opts=>capacity({...base,...opts});
const teams=p=>p.rows.map(r=>r.teams);
const sum=(rows,key)=>rows.reduce((n,row)=>n+row[key],0);
const row=(date,n=1)=>({date,parts:['1','2','3'].slice(0,n),revenue:150000*n,tip:0});
const month=(ym,n=1)=>['01','10','20'].map(d=>row(ym+'-'+d,n));
const record={
  rows:[
    {...row('2026-12-21',2),revenue:220000,tip:30000,hole:{1:'front'}},
    row('2026-12-10'),row('2026-12-09',0),row('2026-12-31',3),
  ],
  workRevenue:820000,tipTotal:30000,revenueTotal:850000,netProfit:770000,
  expenses:[{date:'2026-12-20',amount:40000,vendor:'비공개상호',memo:'비공개메모',photo:'비공개사진'},
    {date:'2026-12-31',amount:40000}],
  expTotal:80000,upcomingRevenue:999999,dutyDays:4,workedDays:6
};

test('근무일 대신 정산한 부를 세고 홀정산·팁·지출 선택을 반영한다',()=>{
  const before=JSON.stringify(record);
  for(const [tip,net,income] of [[true,false,400000],[false,false,370000],[true,true,360000],[false,true,330000]]){
    const p=plan({snapshot:record,tip,net,left:income});
    assert.equal(p.total,3);
    assert.equal(p.rate,Math.round(income/3));
    assert.equal(p.amount,income);
    assert.equal(sum(p.rows,'amount'),income);
    assert.match(p.rateSource,/3팀/);
    assert.doesNotMatch(JSON.stringify(p),/999999|비공개/);
    assert.equal(plan({snapshot:record,tip,net,left:income+1}).total,4);
  }
  assert.equal(JSON.stringify(record),before);
});

test('예상은 충분한 같은 달 과거 기록만 사용하고 목표 금액과 분리한다',()=>{
  const snapshot={rows:[...month('2025-01'),...month('2026-01'),...month('2026-02'),
    ...month('2026-03',2),...month('2026-04',2),...month('2027-03',3)]};
  const p=plan({snapshot,end:'2027-04-30',left:4500000,season:{peak:3}});
  assert.deepEqual(p.rows.map(r=>r.expected),[3,3,6,6]);
  assert.deepEqual(p.rows.map(r=>r.samples),[2,1,1,1]);
  assert.deepEqual(teams(p),[5,5,10,10]);
  assert.equal(p.illustrative,false);
  assert.match(p.source,/정산 팀 수에 비례/);
  assert.match(p.warning,/지난 같은 달/);
  const partial=plan({snapshot,teamGoal:90,season:{peak:3,ratio:0.25}});
  assert.deepEqual(partial.rows.map(r=>r.expected),[3,3,6,6,undefined,undefined]);
  assert.deepEqual(teams(partial),[5,5,20,20,20,20]);
  assert.match(partial.source,/충분한 달에만 참고/);
  assert.equal(partial.illustrative,false);
});

test('사용자의 계절 가정과 반대인 과거 실적은 그대로 보이고 임시 목표는 별도로 구분한다',()=>{
  const opts={snapshot:{rows:[...month('2026-01',3),...month('2026-02')]},end:'2027-02-28',teamGoal:24};
  const p=plan({...opts,season:{peak:2}});
  assert.deepEqual(p.rows.map(r=>r.expected),[9,3]);
  assert.deepEqual(teams(p),[8,16]);
  assert.equal(p.illustrative,true);
  assert.match(p.source,/달라요.*50%.*예시/);
  assert.deepEqual(teams(plan(opts)),[18,6]);
  const adjusted=plan({...opts,season:{peak:2,ratio:0.2}});
  assert.deepEqual(teams(adjusted),[4,20]);
  assert.equal(adjusted.illustrative,false);
});

test('고르게 나눠 달라면 과거 예상치는 유지하고 목표만 기간 비례로 나눈다',()=>{
  const snapshot={rows:[...month('2026-01',1),...month('2026-02',2),...month('2026-03',3)]};
  const opts={snapshot,left:3600000,end:'2027-03-31'};
  const historical=plan(opts);
  assert.deepEqual(teams(historical),[4,8,12]);
  const p=plan({...opts,even:true});
  assert.deepEqual(teams(p),[8,8,8]);
  assert.deepEqual(p.rows.map(r=>r.expected),[3,6,9]);
  assert.equal(p.illustrative,false);
  assert.match(p.source,/고르게/);
  const partial=plan({...opts,even:true,end:'2027-02-14'});
  assert.deepEqual(teams(partial),[16,8]);
  assert.deepEqual(partial.rows.map(r=>r.expected),[3,3]);
  assert.match(partial.source,/일수/);
});

test('제외한 달의 과거 예상치를 유지하고 남은 달에 실적 비율대로 재배분한다',()=>{
  const snapshot={rows:[...month('2026-01'),...month('2026-02',2),...month('2026-03',3)]};
  const caps=Object.freeze({'2027-01':10,'2027-02':0});
  const p=plan({snapshot,end:'2027-03-31',left:3600000,caps});
  assert.deepEqual(teams(p),[6,0,18]);
  assert.deepEqual(p.rows.map(r=>r.amount),[900000,0,2700000]);
  assert.deepEqual(p.rows.map(r=>r.cap),[10,0,undefined]);
  assert.deepEqual(p.rows.map(r=>r.expected),[3,6,9]);
  assert.match(p.source,/월별 한도/);
  const year=plan({start:'2027-02-01',end:'2028-02-29',teamGoal:12,even:true,caps:{'2027-02':0}});
  assert.equal(year.rows[0].teams,0);
  assert.equal(year.rows[12].teams,1);
  assert.ok(!('cap' in year.rows[12]));
});

test('재배분 도중 한도에 도달한 달도 고정하고 남은 계절 비중과 총액을 지킨다',()=>{
  const p=plan({left:29650000,rate:175000,season:{peak:3,ratio:0.5},caps:{'2027-02':0,'2027-03':10,'2027-04':40}});
  assert.deepEqual(teams(p),[24,0,10,40,48,48]);
  assert.equal(sum(p.rows,'teams'),170);
  assert.equal(sum(p.rows,'amount'),29750000);
  assert.equal(p.illustrative,false);
  const partial=plan({teamGoal:7,end:'2027-03-31',even:true,caps:{'2027-01':1,'2027-02':3,'2027-03':3}});
  assert.deepEqual(teams(partial),[1,3,3]);
});

test('모든 달을 제외하거나 한도 합이 부족하면 초과 배분하지 않는다',()=>{
  const opts={teamGoal:5,end:'2027-02-28'};
  const none={'2027-01':0,'2027-02':0};
  assert.match(plan({...opts,caps:none}).error,/한도.*5팀/);
  assert.match(plan({...opts,caps:{'2027-01':3,'2027-02':1}}).error,/한도/);
  assert.match(plan({...opts,caps:{'2027-02':4},season:{peak:2,ratio:0}}).error,/한도/);
  assert.deepEqual(teams(plan({...opts,teamGoal:0,caps:none})),[0,0]);
  for(const caps of [{'2027-01':-1},{'2027-01':1.5},{'2027-01':'2'},{'2027-01':null},
    {'2027-01-01':0},{'2027-13':1},{'2027-03':0},{'2026-12':1},['2027-01'],'2027-01']){
    assert.match(plan({...opts,caps}).error,/최대 팀 수/);
  }
});

test('단편적인 기록이나 진행 중인 달을 한 달치 실적으로 가정하지 않는다',()=>{
  const snapshot={rows:[row('2026-01-01'),row('2026-02-01',2),row('2026-02-02',2),
    row('2026-02-03',2),...month('2026-12',2)]};
  const p=plan({snapshot,teamGoal:170,season:{peak:3}});
  assert.deepEqual(teams(p),[17,17,34,34,34,34]);
  assert.ok(p.rows.every(r=>!('expected' in r)));
  assert.equal(p.illustrative,true);
  assert.match(p.source,/50%.*예시/);
  assert.match(p.source,/부족/);
  const dec=plan({snapshot,teamGoal:1,start:'2027-12-01',end:'2027-12-31'});
  assert.ok(!('expected' in dec.rows[0]));
});

test('직접 제시한 단가·비수기 비중을 적용하고 팀 수는 올림한다',()=>{
  const p=plan({snapshot:record,rate:175000,left:29650000,season:{peak:3,low:12,ratio:0.5}});
  assert.deepEqual(teams(p),[17,17,34,34,34,34]);
  assert.equal(p.illustrative,false);
  assert.equal(p.total,170);
  assert.equal(p.amount,29750000);
  assert.match(p.source,/50%/);
  assert.match(p.rateSource,/말씀하신/);
  const winter=plan({start:'2027-10-01',end:'2028-03-31',teamGoal:20,season:{peak:11,low:3,ratio:0}});
  assert.deepEqual(teams(winter),[0,5,5,5,5,0]);
  assert.equal(winter.amount,null);
  assert.equal(winter.rate,null);
  assert.deepEqual(winter.rows.map(r=>r.month),['2027-10','2027-11','2027-12','2028-01','2028-02','2028-03']);
  assert.ok(winter.rows.every(r=>r.amount===null));
  assert.ok(plan({teamGoal:20,end:'2027-02-28',season:{peak:3,ratio:0}}).error);
});

test('윤년·월말·당일을 양끝 포함하고 일부 달의 일수를 비례 반영한다',()=>{
  const p=plan({start:'2028-02-29',end:'2028-03-31',teamGoal:30});
  assert.deepEqual(teams(p),[1,29]);
  assert.match(p.source,/일수/);
  const short=plan({start:base.today,end:base.today,teamGoal:4});
  assert.deepEqual(teams(short),[4]);
  assert.match(short.warning,/세 부/);
  const partial=plan({end:'2027-02-14',teamGoal:12,snapshot:{rows:[...month('2026-01',2),...month('2026-02',2)]}});
  assert.deepEqual(teams(partial),[8,4]);
  assert.deepEqual(partial.rows.map(r=>r.expected),[6,3]);
});

test('비정상 기간·금액·비율과 일치하지 않는 정산 자료는 계산하지 않는다',()=>{
  for(const opts of [{start:'2026-12-20'},{start:'2027-02-29'},{end:'2027-04-31'},{end:'2026-12-31'},
    {today:'어제'},{rate:0},{rate:1.1},{left:-1},{left:1.1},{teamGoal:1},{season:{peak:13}},
    {season:{peak:3,low:3}},{season:{peak:3,ratio:-1}},{season:{peak:3,ratio:1.5}}]){
    assert.ok(plan({left:1000,rate:100,...opts}).error);
  }
  for(const snapshot of [{...record,workRevenue:810000},{...record,revenueTotal:1},{...record,expTotal:1},
    {...record,netProfit:1},{...record,expenses:undefined},{...record,rows:undefined},
    {rows:[row('2026-12-01'),row('2026-12-01')]},
    ...[{date:'2026-02-30'},{parts:['1',1]},{parts:undefined},{parts:['4']},{tip:-1},{revenue:NaN}]
      .map(bad=>({rows:[{...row('2026-10-10'),...bad}]}))]){
    assert.ok(plan({snapshot:{expenses:[],...snapshot},net:true,left:100}).error);
  }
  assert.match(plan({left:100}).error,/한 팀/);
  assert.ok(plan({teamGoal:Number.MAX_SAFE_INTEGER,season:{peak:3,ratio:1/7},end:'2034-03-31'}).error);
  assert.match(plan({left:100,net:true,snapshot:{rows:[row('2026-11-15')],expenses:[{date:'2026-11-16',amount:150000}]}}).error,/한 팀/);
});

test('월별 팀 수와 원 단위 합계가 작은 목표부터 긴 기간까지 항상 일치한다',()=>{
  for(const season of [undefined,{peak:3},{peak:3,ratio:0},{peak:4,low:10,ratio:0.35}]){
    for(let n=0;n<=120;n++){
      const left=n*123456;
      const p=plan({left,snapshot:record,season,start:'2026-12-31',end:'2028-02-04'});
      assert.ok(!p.error);
      assert.equal(p.total,Math.ceil(left*3/400000));
      assert.equal(sum(p.rows,'teams'),p.total);
      assert.equal(sum(p.rows,'amount'),p.amount);
      assert.ok(p.amount>=left);
      assert.ok(p.rows.every(r=>Number.isSafeInteger(r.teams)&&r.teams>=0&&Number.isSafeInteger(r.amount)&&r.amount>=0));
    }
  }
});
