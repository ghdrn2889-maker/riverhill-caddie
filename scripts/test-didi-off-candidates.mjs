import test from 'node:test';
import assert from 'node:assert/strict';
import {recommendDays} from '../src/didi-candidates.mjs';
import {turnData} from '../src/didi-turn.mjs';

const now=Date.parse('2026-12-21T00:05:00+09:00');
const name='가상본인',uid=23;
const date=d=>d===1?'2027-01-01':'2026-12-'+d;
const key=d=>date(d).replaceAll('-','');
const week={23:48,24:36,25:81,26:13,27:59,28:77,29:43,30:52,31:19,1:68};
function setup(probabilities=week){
  const calls=[],requests=[];
  const wx={[date(25)]:{code:61,pop:95}};
  const data={ok:true,me:name,at:now,boardISO:date(22),days:Object.entries(probabilities).map(([key,prob])=>({
    iso:date(+key),seenAt:now-600000,
    line:{part:'1+2',parts:['1','2'],rows:[{seq:1,name:'가상동료',prob:99},{seq:2,name,prob}]},
    applies:[{kind:'휴가',name:'가상동료',subject:'사유비공개'},{kind:'휴무',name:'취소한분',cancelled:now},
      {kind:'프리휴무',name:'가상신청'},{kind:'휴무',name:'가상신청'}]
  }))};
  const sources={
    getProfile:id=>{calls.push(['profile',id]);return {part:'2',board_name:name};},
    weather:{getDaily:()=>{calls.push(['weather']);return wx;}},
    forecastFor:(who,options)=>{calls.push(['work',who,options.now,options.wx]);return data;},
    provisionalCardFor:(who,t)=>{calls.push(['card',who,t]);return null;},
    requestList:async(who,month)=>{
      calls.push(['applications',who,month]);
      return {ok:true,list:requests.filter(r=>r.date.startsWith(month))};
    }
  };
  const run=async(params={})=>{
    calls.length=0;
    const r=await recommendDays({deps:turnData(sources),uid,now,plan:{goal:'use',start:date(22),end:date(1),limit:2,...params}});
    assert.doesNotMatch(JSON.stringify(r),/가상|취소한분|사유비공개|undefined|NaN|Infinity|병가|신청했어요|비밀번호/);
    assert.equal(r.reply.source,'local');
    assert.doesNotMatch(r.reply.answer,/[?？]|어느 날 쉬실|사유를|어떤 이유/);
    assert.equal(r.values.length,r.dates.length);
    for(const [i,iso] of r.dates.entries()){
      const d=Number(iso.slice(-2)),m=Number(iso.slice(5,7));
      assert.ok(r.reply.answer.includes(m+'월 '+d+'일'));
      assert.ok(r.reply.details.includes(r.values[i]+'%'));
    }
    return r;
  };
  return {run,requests,calls,wx,sources,data,day:d=>data.days.find(x=>x.iso===date(d))};
}

test('월을 넘겨도 본인 자료만 한 번씩 읽으며 휴무 소진과 아끼기의 순서가 반대다',async()=>{
  const f=setup();
  const before=structuredClone(f.data);
  const a=await f.run();
  assert.deepEqual(a.dates,[date(25),date(28)]);
  assert.deepEqual(a.values,[81,77]);
  assert.ok(a.reply.answer.indexOf('25일')<a.reply.answer.indexOf('28일'));
  assert.match(a.reply.details,/휴무 신청 1명/);
  assert.match(a.reply.details,/예약 자료 기준 12월 20일 23:55/);
  assert.deepEqual(f.calls.slice().sort(),[
    ['profile',uid],['weather'],['work',name,now,f.wx],['card',name,now],
    ['applications',name,'202612'],['applications',name,'202701']
  ].sort());
  const b=await f.run({goal:'save'});
  assert.deepEqual(b.dates,[date(26),date(31)]);
  assert.deepEqual(b.values,[13,19]);
  assert.match(b.reply.answer,/아끼/);
  assert.deepEqual(f.data,before);
});
test('주말·제외 날짜·추천 수를 지키고 기간 밖의 후보를 임의로 붙이지 않는다',async()=>{
  const f=setup();
  const x=await f.run({goal:'save',weekdays:[1,2,3,4,5]});
  assert.deepEqual(x.dates,[date(31)]);
  assert.deepEqual(f.calls.filter(c=>c[0]==='applications'),[['applications',name,'202612'],['applications',name,'202701']]);
  assert.deepEqual((await f.run({excluded:[date(25)],limit:1,end:date(31)})).dates,[date(28)]);
  assert.deepEqual(f.calls.filter(c=>c[0]==='applications'),[['applications',name,'202612']]);
  const clipped=await f.run({start:date(23),end:'2027-02-10'});
  assert.match(clipped.reply.answer,/12월 23일부터 1월 1일까지/);
  assert.deepEqual(clipped.dates,[date(25),date(28)]);
  for(const p of [{start:'2027-01-02',end:'2027-01-20'},{start:date(29),end:date(22)},
      {end:'2027-02-31'},{weekdays:[7]},{weekdays:[]},{limit:6},{goal:'modify'}]){
    assert.deepEqual((await f.run(p)).dates,[]);
    assert.deepEqual(f.calls,[]);
  }
});
test('기존 신청·가배치·본배치와 충돌하면 높은 확률도 후보에서 제외한다',async()=>{
  const f=setup({22:100,23:99,24:98,25:97,26:96,27:95,28:94,29:93,30:92,31:91,1:90});
  f.requests.push(...['ok','wait','no'].map((state,i)=>({state,kind:'휴무',date:key(23+i)})));
  f.day(26).line.gaOrder={at:now};
  f.day(27).applies.push({kind:'휴무',name});
  f.day(28).ga={off:[]};
  f.day(29).ga={carry:1,off:[{name,reason:'병가'}]};
  f.day(30).ga={carry:1,off:[{name:'가상동료',reason:'병가'}]};
  f.day(31).applies.push({kind:'휴무',name,cancelled:now});
  f.sources.provisionalCardFor=()=>({date:date(1),part:'2',pos:4});
  const x=await f.run({limit:3});
  assert.deepEqual(x.dates,[date(30)]);
  assert.deepEqual(x.values,[92]);
  assert.match(x.reply.details,/본인 신청 이력/);
});
test('잔여 횟수와 요청한 후보 수를 혼동하지 않고 답변 첫머리에 한계를 알린다',async()=>{
  const f=setup();
  f.day(25).month={quota:{휴무:4}};
  f.day(25).applies.push({name:'가상동료',kind:'휴무',tally:{out:3}});
  const x=await f.run({checkQuota:true,limit:1});
  assert.deepEqual(x.dates,[date(25)]);
  assert.match(x.reply.answer,/^이번 달 남은 휴무 횟수는 확인되지 않아요\./);
  assert.doesNotMatch(x.reply.answer,/\d+번|\d+회|한 번|두 번/);
  assert.doesNotMatch((await f.run()).reply.answer,/남은 휴무/);
  f.sources.forecastFor=()=>null;
  assert.match((await f.run({checkQuota:true})).reply.answer,/이번 달 남은 휴무 횟수는 확인되지 않아요/);
});
test('본인이 카페나 장부에서 취소한 날을 다시 권하지 않는다',async()=>{
  const f=setup({23:98,24:92,25:90,26:81,27:70});
  f.day(23).applies.push({name,kind:'휴무',cancelled:now});
  f.day(24).applies.push({name,kind:'프리휴무',cancelOnly:true});
  f.requests.push({date:key(25),kind:'휴무',state:'cancel'},{date:key(26),kind:'휴무',cancelled:now});
  const x=await f.run();
  assert.deepEqual(x.dates,[date(27)]);
  assert.match(x.reply.details,/본인 신청 이력\(취소 포함\) 4일/);
});
test('후보 다시 조회 시 발표된 배치와 새로 낸 신청을 구별해 제외 근거를 남긴다',async()=>{
  const f=setup({23:93,24:81});
  const filter={start:date(22),end:date(24)};
  assert.deepEqual((await f.run(filter)).dates,[date(23),date(24)]);
  f.day(23).line.gaOrder={at:now};
  f.requests.push({date:key(24),kind:'휴무',state:'wait'});
  const x=await f.run(filter);
  assert.deepEqual(x.dates,[]);
  assert.match(x.reply.details,/본배치 발표 1일.*가배치 발표 1일.*본인 신청 이력.*1일/);
});
test('겨울 단부제만으로 3부반이 통합 순번이라고 가정하지 않는다',async()=>{
  const f=setup({23:98});
  f.day(23).danbu=true;
  f.day(23).line.all={booked:10,pred:20};
  f.sources.getProfile=()=>({board_name:name,part:'1',caddie_type:'part3'});
  const x=await f.run();
  assert.deepEqual(x.dates,[]);
  assert.match(x.reply.answer,/3부반.*통합 순번/);
  assert.equal(f.calls.filter(([k])=>k==='work').length,1);
  f.data.ring={names:[name]};
  assert.deepEqual((await f.run()).dates,[]);
  f.sources.provisionalCardFor=()=>({date:date(22),pos:4,part:'단부제'});
  const conditional=await f.run();
  assert.deepEqual(conditional.dates,[date(23)]);
  assert.match(conditional.reply.answer,/통합 순번이라면/);
  f.day(23).teams={'3':{booked:11}};
  assert.deepEqual((await f.run()).dates,[]);
});
test('목록 조회 실패를 빈 장부로 처리하지 않고 신청 흔적은 계속 제외한다',async()=>{
  const f=setup();
  f.sources.requestList=async()=>{throw Error('비밀번호');};
  f.sources.weather.getDaily=async()=>{throw Error('비밀번호');};
  f.day(25).applies.push({kind:'휴무',name});
  const x=await f.run();
  assert.deepEqual(x.dates,[date(28)]);
  assert.match(x.reply.answer,/신청 내역은 확인하지 못했어요/);
  assert.ok(x.reply.answer.length<85);
  assert.doesNotMatch(x.reply.answer,/신청하세요|추천해|서두/);
});
test('연속 휴무는 구간 전체를 비교하고 제외된 날을 건너뛰어 붙이지 않는다',async()=>{
  const f=setup({23:98,24:70,25:43,26:90,27:92,28:96,29:29,30:1,31:2,1:0});
  const z=await f.run({consecutive:true,limit:2});
  assert.deepEqual(z.dates,[date(27),date(28)]);
  assert.deepEqual(z.values,[92,96]);
  assert.deepEqual((await f.run({consecutive:true,limit:3,goal:'save'})).dates,[date(30),date(31),date(1)]);
  const gap=await f.run({consecutive:true,excluded:[date(24),date(27)]});
  assert.deepEqual(gap.dates,[]);
  assert.match(gap.reply.answer,/연속/);
});
test('모두 중간이면 단순 비교만 하고 낮은 날은 휴무를 쓰라고 권하지 않는다',async()=>{
  const f=setup({23:30,24:51,25:69});
  const mid=await f.run();
  assert.deepEqual(mid.values,[69,51]);
  assert.match(mid.reply.answer,/70% 이상인 날은 없어요/);
  assert.doesNotMatch(mid.reply.answer,/쓰세요|신청하세요|추천/);
  assert.deepEqual((await f.run({goal:'save'})).values,[30,51]);
  const low=setup({23:29,24:0,25:10});
  assert.deepEqual((await low.run()).dates,[]);
  const alternative=await low.run({suggestAlternative:true});
  assert.deepEqual(alternative.values,[0,10]);
  assert.match(alternative.reply.answer,/아끼/);
  assert.doesNotMatch(alternative.reply.answer,/미리 신청|쓰세요/);
  assert.deepEqual((await low.run({goal:'save'})).values,[0,10]);
});
test('동률이면 휴무 신청이 덜 몰리는 날을 먼저 제시하고 승인 수치를 만들지 않는다',async()=>{
  const f=setup({23:70,24:70,25:70});
  f.day(23).applies.push({kind:'휴무',name:'가상추가'});
  const r=await f.run({limit:3});
  assert.deepEqual(r.dates,[date(24),date(25),date(23)]);
  assert.doesNotMatch(r.reply.details,/승인 확률|선착순/);
});
test('조회 실패·본인 불일치·예상 누락·3부는 근무 확률 0%로 바꾸지 않는다',async()=>{
  const f=setup({23:NaN,24:null,25:-1,26:101,27:87,28:96,29:4});
  f.day(27).stop='자료 없음';
  f.day(28).line.parts=['3'];
  f.day(29).line.rows.push({name,prob:0});
  for(const goal of ['use','save'])assert.deepEqual((await f.run({goal})).dates,[]);
  const a=setup();
  a.data.me='가상동료';
  assert.deepEqual((await a.run()).dates,[]);
  a.sources.forecastFor=()=>{a.calls.push(['work']);throw Error('비밀번호');};
  assert.deepEqual((await a.run()).dates,[]);
  a.sources.getProfile=()=>({board_name:name,part:'3'});
  assert.match((await a.run()).reply.answer,/3부/);
  assert.equal(a.calls.filter(([k])=>k==='work').length,1);
});
