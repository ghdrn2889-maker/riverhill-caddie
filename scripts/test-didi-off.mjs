import test from 'node:test';
import assert from 'node:assert/strict';
import {offAdvice} from '../src/didi-off.mjs';

const now=Date.parse('2026-12-21T00:10:00+09:00');
const iso='2026-12-25',me='예시본인',other='예시타인';
const leave={name:me,kind:'휴무',order:19,subject:'비공개 사정'};
function fixture(prob=12) {
  const mine={name:me,seq:3,prob};
  const day={iso,seenAt:now-120000,applies:[
    {...leave,name:other},{...leave,name:other,kind:'프리휴무'},
    {...leave,name:'가상가',cancelled:now},{...leave,name:'가상나',cancelOnly:true},
    {...leave,name:'가상다',kind:'휴가'},{...leave,name:'가상라',kind:'조출'}],
    line:{part:'1+2',parts:['1','2'],all:{booked:413},rows:[
      {name:'가상마',seq:4,prob:91},{name:other,seq:1,prob:62},mine,
      {name:'가상바',seq:2,prob:0,gaOff:'병가'}]}};
  const forecast={ok:true,me,part:'1',at:now,boardISO:'2026-12-21',mine:{part:1,no:74,work:true},days:[day]};
  function ask(opts={}) {
    const result=offAdvice({forecast,iso,now,...opts});
    assert.equal(typeof result.uncertain,'boolean');
    assert.doesNotMatch(result.answer,/가상|예시|비공개|병가|413팀|한도|마감|원이에요|안 나가|출근하지|undefined|NaN/);
    return result;
  }
  return {ask,day,mine,forecast};
}

test('예상 조 순서는 가능성순 배열에 의존하지 않고 가배치로 빠진 앞 순서를 제외한다',()=>{
  const {ask,day}=fixture();
  const before=structuredClone(day);
  const r=ask({reason:'flex'});
  assert.match(r.answer,/^[^\n]*아껴/);
  assert.match(r.answer,/1·2부 합산 예상 조 순서로 2번째/);
  assert.match(r.answer,/12%/);
  assert.match(r.answer,/휴무 신청자는 1명/);
  assert.doesNotMatch(r.answer,/74번|19번째|91%/);
  assert.ok(r.uncertain);
  assert.match(r.answer,/12월 21일 00:08/);
  assert.doesNotMatch(ask({detail:true}).answer,/빠진 1명/);
  assert.deepEqual(day,before);
  day.line.rows.reverse();
  assert.equal(ask({reason:'flex'}).answer,r.answer);
  delete day.line.rows[0].seq;
  assert.doesNotMatch(ask().answer,/번째/);
});

test('같은 가능성이라도 일정의 중요도와 피로, 해당 날짜의 날씨에 따라 판단한다',()=>{
  const {ask,forecast,mine}=fixture(0);
  assert.match(ask().answer,/아껴/);
  assert.match(ask().answer,/^어떤 이유로 쉬고 싶으세요\?[\s\S]*대바/);
  assert.match(ask({reason:'must'}).answer,/낮지만.*경기과에 미리 확인/);
  assert.doesNotMatch(ask({reason:'rest'}).answer,/신청해|신청을 서두/);
  assert.match(ask({reason:'rest'}).answer,/회복/);
  mine.prob=87;
  assert.match(ask().answer,/서두르/);
  assert.match(ask({reason:'rest'}).answer,/회복이 필요하다면 미리 휴무를 신청/);
  forecast.wx={'2026-12-22':{pop:95,code:75}};
  assert.match(ask({reason:'weather'}).answer,/예보는 아직/);
  forecast.wx[iso]={pop:70,code:61};
  const weather=ask({reason:'weather'}).answer;
  assert.match(weather,/취소될 수[\s\S]*직접 결정/);
  assert.doesNotMatch(weather,/아껴|추천|서두르|고려해|신청해|대바/);
  mine.prob=8;
  assert.doesNotMatch(ask({reason:'weather'}).answer,/아껴|추천|서두르|고려해|신청해/);
  assert.doesNotMatch(ask({reason:'weather',forecast:null}).answer,/신청해|고려해|서두르/);
});

test('표시 순서는 조 순서가 듬성듬성해도 계산기와 같다',()=>{
  const {ask,day}=fixture();
  for(const row of day.line.rows)row.seq*=13;
  assert.match(ask().answer,/예상 조 순서로 2번째/);
});

test('휴무 신청자는 같은 계산기의 다른 미래 날짜 중 살아 있는 신청이 확인된 날과만 비교한다',()=>{
  const {ask,day,forecast}=fixture();
  const sample=(date,n)=>({iso:date,applies:Array.from({length:n},(_,i)=>({...leave,name:'가상'+i}))});
  day.applies.push(...sample(iso,5).applies);
  forecast.days.push(sample('2026-12-15',27),sample('2026-12-21',32),sample('2026-12-22',2),
    sample('2026-12-22',19),sample('2026-12-23',3),sample('2026-12-24',0),
    {iso:'2026-12-27',applies:[{...leave,cancelled:now}]},{iso:'2026-12-28'});
  const advice=ask({reason:'must',detail:true}).answer;
  assert.match(advice,/경기과에 미리 확인[\s\S]*신청자는 6명[\s\S]*다른 날짜 2일[\s\S]*평균은 2.5명[\s\S]*평균보다 신청자가 많아요/);
  assert.doesNotMatch(advice,/서두르|신청해 두/);
  assert.match(advice,/계산기 조회 시각 12월 21일 00:10/);
  assert.match(ask({reason:'flex'}).answer,/^[^\n]*아껴/);
  assert.doesNotMatch(ask({myState:'wait',reason:'must'}).answer,/서두르/);
  day.applies.push(leave);
  assert.doesNotMatch(ask({reason:'must'}).answer,/서두르/);
  delete day.applies;
  assert.doesNotMatch(ask({detail:true}).answer,/평균|신청자가 많|0명/);
});

test('취소된 신청은 빼고 프리휴무까지 사람별 집계하며 중복 신청을 피한다',()=>{
  const {ask,day}=fixture(88);
  day.applies.push({...leave,cancelled:now});
  assert.match(ask().answer,/취소한 기록[\s\S]*신청자는 1명/);
  day.applies.push({...leave,kind:'프리휴무'});
  const r=ask({reason:'must',myState:'none'});
  assert.match(r.answer,/이미 휴무 신청 글[\s\S]*앱의 신청 내역[\s\S]*신청자는 2명/);
  assert.doesNotMatch(r.answer,/서두르|취소한 기록|19번째/);
  assert.match(ask({myState:'wait'}).answer,/처리 대기 중/);
  assert.match(ask({myState:'no'}).answer,/반려/);
  assert.match(ask({myState:'ok'}).answer,/승인된 상태/);
  assert.match(ask({forecast:null,myState:'wait'}).answer,/처리 대기 중/);
});

test('본배치가 가배치와 예상보다 우선하며 스페어, 승인 충돌, 대바와 불확실한 자리를 구분한다',()=>{
  const {ask,forecast,day}=fixture();
  forecast.boardISO=iso;
  forecast.mine={no:7,part:3,work:true,cut:9};
  day.isBoard=true;
  const r=ask({card:{date:iso,pos:14,status:'spare',spareRank:2}});
  assert.match(r.answer,/대바[\s\S]*본배치 3부 7번/);
  assert.doesNotMatch(r.answer,/가배치|14번|%/);
  assert.equal(r.uncertain,false);
  assert.match(ask({myState:'ok'}).answer,/승인됐지만.*경기과/);
  forecast.mine={no:7,part:3,work:false,cut:5};
  assert.match(ask().answer,/스페어 2번/);
  forecast.board={3:{rows:[{no:7,name:me,unsure:true}]}};
  assert.match(ask().answer,/확인하기 어려워요/);
  forecast.boardISO='2026-12-21';
  assert.doesNotMatch(ask().answer,/7번|%/);
});

test('가배치 날짜, 이전 휴가의 추정 제외, 3부와 자료 부족을 구분한다',()=>{
  const {ask,day,mine,forecast}=fixture(72);
  const card={date:iso,cut:11,pos:9,status:'work'};
  assert.match(ask({card}).answer,/가배치 9번/);
  assert.match(ask({card:{...card,date:'2026-12-22'}}).answer,/72%/);
  mine.gaOff='병가';
  assert.match(ask({card}).answer,/표시가 달라/);
  assert.match(ask().answer,/근무 순번에서 빠져/);
  day.line.gaCarry=1;
  assert.match(ask().answer,/이전 가배치/);
  delete mine.gaOff;
  forecast.part='3';
  assert.match(ask().answer,/3부는/);
  forecast.part='1';
  day.stop='가상 원인';
  assert.doesNotMatch(ask().answer,/%|번째/);
  forecast.days=[];
  assert.match(ask({detail:true}).answer,/신청 인원은 확인할 수 없어요/);
  assert.match(ask({iso:'2026-12-20'}).answer,/지난 날짜/);
  assert.match(ask({iso:'2026-02-30'}).answer,/날짜를/);
});
