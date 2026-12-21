import assert from 'node:assert/strict';
import test from 'node:test';
import { timeoffTurn } from '../src/didi-coach.mjs';

const now=Date.parse('2026-12-21T11:15:00+09:00');
const iso='2026-12-24';
const context={objective:'timeoff',intent:'bundle',ids:['work'],awaiting:'reason',iso};
function consult(question,{seenAt=now-600000,card=null,prob=83}={}){
  const deps={
    getProfile:()=>({board_name:'가상본인'}),
    forecastFor:()=>({ok:true,me:'가상본인',at:now,days:[{
      iso,seenAt,line:{rows:[{name:'가상본인',prob,seq:1}]},
      applies:[{kind:'휴무',name:'모의가'},{kind:'휴무',name:'모의나'},{kind:'휴가',name:'모의다'}]
    }]}),
    weather:{getDaily:()=>({})},provisionalCardFor:()=>card
  };
  return timeoffTurn({deps,uid:71,now,context,question,menus:['ask']});
}

test('진지한 사정은 차분히 공감하고 이유를 다음 질문에 남기지 않는다',async()=>{
  const replies=[];
  for(const [q,match] of [['어제 다쳤어',/걱정/],['부모님이 편찮으셔서',/부모님/],
    ['가족 장례식이야',/마음이 무거/],['엄마를 모시고 병원에 가야 해',/함께/]]){
    const r=await consult(q);
    assert.match(r.answer.split('\n')[0],match);
    assert.match(r.answer,/12월 24일/);
    assert.doesNotMatch(r.answer,/[!?？]|\p{Extended_Pictographic}|축하|다른 회원|증상/u);
    assert.doesNotMatch(JSON.stringify(r.context),/장례|엄마|부모|병원|사유|아파|다쳤/);
    replies.push(r.answer);
  }
  assert.equal(new Set(replies).size,replies.length);
});

test('약속과 취소는 같은 수치에도 조언이 달라지며 계산 근거와 시각은 한 번씩만 읽힌다',async()=>{
  const event=await consult('가족과 약속이 있어');
  const flexible=await consult('약속이 미뤄졌어');
  assert.match(event.answer,/미리/);
  assert.match(flexible.answer,/아껴/);
  for(const r of [event,flexible]){
    const rendered=r.answer+'\n'+r.details;
    assert.equal(rendered.match(/83%/g)?.length,1);
    assert.equal(rendered.match(/11:05/g)?.length,1);
    assert.match(rendered,/예약 자료/);
    assert.match(rendered,/가정/);
    assert.doesNotMatch(rendered,/모의|가상/);
  }
  const noBookings=await consult('친구와 약속이 있어',{seenAt:null});
  assert.match(noBookings.answer,/11:15 계산기 조회 기준/);
});

test('신청자 수와 가배치 확인 결과가 상세 보기에 중복되지 않는다',async()=>{
  const count=await consult('그날 휴무 신청자 몇 명이야?');
  assert.match(count.answer,/2명/);
  assert.doesNotMatch(count.details,/2명/);
  const provisional=await consult('일정이 있어',{card:{date:iso,pos:9,status:'work',cut:14}});
  assert.match(provisional.answer,/가배치 9번/);
  assert.doesNotMatch(provisional.details,/가배치 9번/);
  assert.doesNotMatch(provisional.answer+provisional.details,/83%/);
});
