import test from 'node:test';
import assert from 'node:assert/strict';
import { calendarQuestion } from '../src/didi-calendar.mjs';
import { didiChat } from '../src/didi.mjs';

const now=Date.parse('2026-12-21T10:00:00+09:00');
test('휴일과 요일 뒤의 날짜·날씨 낱말을 보존한다',()=>{
  for(const q of ['성탄절 날씨','크리스마스날씨','금요일날씨','금요일날 날씨','성탄절날 날씨','크리스마스 날짜']){
    assert.equal(calendarQuestion(q,now).text.trim().replace(/\s+/g,' '),'2026-12-25 '+q.slice(-2),q);
  }
  assert.equal(calendarQuestion('성탄절 날에 근무해?',now).text.trim().replace(/\s+/g,' '),'2026-12-25 에 근무해?');
});

test('순번을 물은 뒤 휴일·요일·날짜로 날씨를 요청하면 그날 예보만 조회한다',async()=>{
  let boardReads=0;
  const handler=didiChat({
    now:()=>now,getProfile:()=>({board_name:'모의본인'}),
    forecastFor:()=>{boardReads++;return {ok:true,boardISO:'2026-12-22',mine:{no:18,part:'2',work:true}}},
    weather:{getDaily:async()=>({
      '2026-12-22':{code:1,pop:12,lo:2,hi:10},
      '2026-12-25':{code:61,pop:77,lo:1,hi:6},
      '2026-12-26':{code:1,pop:23,lo:0,hi:7}
    })}
  },async()=>null);
  async function ask(question,context){
    let out;
    await handler({user:{id:87,status:'active',role:'member'},body:{question,context},is:()=>true,get:()=>null},
      {set(){},json:r=>{out=r},sendStatus:code=>assert.fail('HTTP '+code)});
    return out;
  }
  for(const [first,q,d,p] of [
    ['내일 몇 번이야?','크리스마스 날씨',25,77],
    ['내일 근무','12월 25일 날씨',25,77],
    ['내일 순번','토요일날씨',26,23]
  ]){
    const start=await ask(first);
    assert.equal(start.context?.iso,'2026-12-22',first);
    const before=boardReads;
    const wx=await ask(q,start.context);
    assert.equal(wx.context?.iso,'2026-12-'+d,q+' → '+wx.answer);
    assert.match(wx.answer,new RegExp(p+'%'));
    assert.equal(boardReads,before,q);
  }
});

test('오늘 팀 수는 본배치를 사용하고 지난 날짜는 새 휴무 상담에 암묵적으로 대입하지 않는다',async()=>{
  const today='2026-12-21', next='2026-12-22';
  let ready=true,reads=0;
  const handler=didiChat({
    now:()=>now,getProfile:()=>({board_name:'모의본인'}),weather:{getDaily:async()=>({})},
    forecastFor:()=>{
      reads++;
      return {ok:true,boardISO:ready?today:next,board:{1:{teams:8},2:{teams:13}},days:[]};
    }
  },async()=>null);
  async function ask(question,context){
    let out;
    await handler({user:{id:87,status:'active',role:'member'},body:{question,context},is:()=>true,get:()=>null},
      {set(){},json:r=>{out=r},sendStatus:code=>assert.fail('HTTP '+code)});
    return out;
  }
  const work=await ask('오늘 일 많아?');
  assert.match(work.answer,/본배치 기준 1·2부 합계 21팀/);
  ready=false;
  const unknown=await ask('오늘 일 많아?');
  assert.match(unknown.answer,/예약 팀 수는 아직/);
  assert.doesNotMatch(unknown.answer,/그날의|21팀/);
  for(const ctx of [undefined,work.context,unknown.context,{intent:'photos',period:'2026-12-20',iso:'2026-12-20'},
    {intent:'bundle',ids:['pay'],iso:next,period:next}]){
    const before=reads;
    const pending=await ask('휴무 신청할까?',ctx);
    assert.equal(pending.context?.awaiting,'date',pending.answer);
    assert.equal(pending.context.iso,undefined);
    assert.match(pending.answer,/어느 날/);
    assert.doesNotMatch(pending.answer,/무슨 일|이유|사유|경기과/);
    assert.equal(reads,before);
    const follow=await ask('내일',pending.context);
    assert.equal(follow.context.iso,next,follow.answer);
    assert.equal(follow.context.objective,'timeoff');
    assert.doesNotMatch(follow.answer,/[?？]/);
  }
  const explicit=await ask('그날 휴무 신청할까?',work.context);
  assert.equal(explicit.context?.iso,today);
  assert.match(explicit.answer,/경기과/);
  const future=await ask('내일 순번');
  for(const q of ['휴무 신청할까?','그날 휴무 신청할까?']){
    const follow=await ask(q,future.context);
    assert.equal(follow.context?.iso,next);
    assert.equal(follow.context.awaiting,'reason');
  }
});
