import test from 'node:test';
import assert from 'node:assert/strict';
import {workGuidance} from '../src/didi-work-guidance.mjs';
import {prepareQuestion} from '../src/didi-turn.mjs';
import {calendarQuestion} from '../src/didi-calendar.mjs';

const now=Date.parse('2026-12-21T10:00:00+09:00');
const uid=321,name='테스트회원',today='2026-12-21',tomorrow='2026-12-22';
function make() {
  const profile={board_name:name,caddie_type:'house'};
  const row={name,no:14,tee:'10:30',work:true,part:'2'};
  const board={'1':{teams:11,rows:[{name:'다른회원',no:6},{name,no:9,work:true,tee:'08:11'}]},
    '2':{teams:18,rows:[row]}};
  const next={iso:tomorrow,danbu:false,isBoard:true,teams:{1:{board:11},2:{board:18}}};
  const holiday={iso:'2027-01-01',teams:{1:{booked:11,pred:14},2:{booked:12,pred:19}},seenAt:now-900000};
  const f={ok:true,at:now,me:name,boardISO:tomorrow,board,mine:row,days:[next,holiday]};
  const journal={date:today,kind:'work',rounds:{1:{kind:'work'},2:{kind:'spare'},3:{kind:'work'}}};
  let forecastCalls=0;
  const deps={getProfile:id=>{assert.equal(id,uid);return profile;},
    forecastFor:n=>{assert.equal(n,name);forecastCalls++;return f;},
    rounds:(date,id)=>{assert.equal(id,uid);return date===today?journal:null;},
    wd:{isWorkDay:d=>d.kind==='work',isWorkDone:()=>false},
    dutyForToday:(id,date)=>{assert.equal(id,uid);return date===tomorrow?{kind:'당번'}:null;}};
  async function ask(raw,context,menus=['calc','board','worklog']) {
    const question=prepareQuestion(calendarQuestion(raw,now).text,now);
    const r=await workGuidance({deps,uid,question,context,now,menus});
    if(r)assert.doesNotMatch(r.answer,/테스트회원|다른회원|탕|undefined|NaN|\p{Extended_Pictographic}/u);
    return r;
  }
  return {ask,profile,f,journal,row,next,holiday,deps,calls:()=>forecastCalls};
}

test('종료 시각을 어림하지 않고 본배치의 해당 날짜 티오프만 보여 준다',async()=>{
  const {ask,calls}=make();
  assert.match((await ask('앞 부 몇 시에 끝나?')).answer,/어림해서 알려 드리지 않아요/);
  assert.equal(calls(),0);
  const end=await ask('내일 몇 시에 끝날까?');
  assert.match(end.answer,/티오프.*08:11.*10:30/);
  assert.doesNotMatch((await ask('오늘 퇴근 시간은?')).answer,/08:11|10:30/);
});
test('교대 근무, 당번, 단부제 배치 휴무를 구분한다',async()=>{
  const {ask,journal,deps}=make();
  const r=await ask('오늘 몇 탕 뛰었지?');
  assert.match(r.answer,/1·3부, 두 부\(36홀\).*진행 중/);
  assert.equal(r.context.iso,today);
  deps.ledger={effPartsFor:()=>['2'],holeSettleFor:()=>({2:'front'})};
  assert.doesNotMatch((await ask('오늘 두 탕이야?')).answer,/18홀|36홀/);
  journal.excluded=true;
  assert.match((await ask('오늘 몇 탕 뛰었지?')).answer,/확인할 수 없어요/);
  assert.match((await ask('내일 당번이면 캐디피 나와?')).answer,/당번과 벌당.*캐디피가 없어요/);
  assert.match((await ask('단부제인데 순번 밖이면 휴무 쓴 건가?')).answer,/배치 휴무.*본인.*대바/);
});
test('본배치에서 다른 부로 정정하면 날짜를 그대로 두고 그 부의 회원 본인만 찾는다',async()=>{
  const {ask,f,next}=make();
  const r=await ask('아니 2부 말고 1부',{iso:tomorrow,intent:'work'});
  assert.equal(r.context.iso,tomorrow);
  assert.match(r.answer,/1부 9번/);
  assert.doesNotMatch(r.answer,/14번|6번/);
  f.board['1'].rows[1].unsure=true;
  assert.doesNotMatch((await ask('1부만',r.context)).answer,/9번/);
  assert.match((await ask('본배치 떴으니까 나 확정이지?')).answer,/14번.*\n.*당일.*바뀔/);
  next.danbu=true;
  const single=await ask('내일 단부제야?');
  assert.match(single.answer,/단부제/);
  assert.doesNotMatch(single.answer,/[12]부/);
});
test('3부반의 일반 소속과 통합 순번을 구분하고 특정 부나 통합 여부를 추정하지 않는다',async()=>{
  const {ask,profile}=make();
  const r=await ask('나 3부반인데 내일 1부 순번 있어?');
  assert.match(r.answer,/3부반.*1·2부.*통합 순번/);
  assert.doesNotMatch(r.answer,/\d+번/);
  profile.caddie_type='part3';
  assert.match((await ask('1부만',{intent:'work',iso:tomorrow})).answer,/3부반/);
});
test('예약을 예상과 구분하고 다음 해 날짜와 근거 시각, 부별 누락, 본배치 우선을 지킨다',async()=>{
  const {ask,holiday}=make();
  const r=await ask('1월 1일 예약 몇 팀이야?');
  assert.equal(r.context.iso,'2027-01-01');
  assert.match(r.answer,/예약 23팀.*많게[\s\S]*약 33팀[\s\S]*09:45/);
  assert.ok(r.choices.some(c=>c.menu==='calc'));
  assert.match((await ask('그럼 내일은?',r.context)).answer,/본배치 기준 1·2부 합계 29팀/);
  holiday.teams[2].booked=null;
  const partial=await ask('신정 예약 팀 수 알려줘',null,[]);
  assert.ok(!partial.choices.length);
  assert.doesNotMatch(partial.answer,/예약 11팀|0팀/);
  assert.match(partial.answer,/예약 팀 수는 아직 확인/);
  assert.match((await ask('1월 1일 1부 예약 몇 팀이야?')).answer,/1부 예약 11팀/);
  assert.match((await ask('1월 2일 예약 몇 팀이야?')).answer,/11일 뒤까지/);
});
test('보통 근무, 다른 업무, 휴무 판단과 사진 필터를 가로채지 않는다',async()=>{
  const {ask,calls}=make();
  for(const q of ['내일 근무 순번 알려줘','예약 몇 팀 더 들어와야 나 일해?','내일 단부제면 휴무 낼까?',
    '3부 끝나고 찍은 어제 반납 사진','이번 달 1부 2부 따로 얼마야?','내일 내 근무 순서랑 날씨 알려줘'])
    assert.equal(await ask(q),null,q);
  assert.equal(await ask('아니 2부 말고 1부',{intent:'bundle',ids:['gallery'],period:today}),null);
  assert.equal(calls(),0);
});
