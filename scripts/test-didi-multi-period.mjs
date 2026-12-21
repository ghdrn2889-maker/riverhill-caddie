import test from 'node:test';
import assert from 'node:assert/strict';
import {multiPeriod} from '../src/didi-multi-period.mjs';
const now=Date.parse('2026-12-21T10:00:00+09:00'),uid=72;
const mixed='어제 카트 사진하고 이번 달 수익, 내일 출근 준비까지 알려줘';
async function ask(question,fail=false){
  const calls=[],remembered=[];
  const deps={
    retainDays:()=>45,
    cartcheck:{photoHistory(id){
      calls.push(['photo',id]);
      return [{date:'2026-12-20',carts:[{no:'28'}],photos:{intake:['cart_2026-12-20_intake_1.jpg'],exit:['cart_2026-12-20_exit_1.jpg']}}];
    }},
    ledger:{summary({year,month},id){
      calls.push(['pay',id,year,month]);
      if(fail)throw Error('private');
      return {rows:[{date:year+'-'+month+'-10',revenue:150000,tip:5000}],expenses:[],
        workRevenue:150000,tipTotal:5000,expTotal:0};
    }},
    workSettings:id=>{calls.push(['profile',id]);return {};},
    rounds:(date,id)=>{calls.push(['journal',id,date]);return null;},
    dutyForToday:()=>null
  };
  const answer=async(_,id,clock,{iso,goals})=>{calls.push(['forecast',id,iso,...goals]);return '날씨 맑음';};
  const r=await multiPeriod({question,uid,deps,now,answer,rememberPeriods:v=>remembered.push(...v)});
  return {r,calls,remembered};
}
test('각 요청에 명시된 날짜로만 본인 사진, 정산, 출근 준비를 실행한다',async()=>{
  const {r,calls,remembered}=await ask(mixed);
  assert.equal(r.source,'local');
  assert.match(r.answer,/12월 20일[\s\S]*28번 카트[\s\S]*12월\n수입은 155,000원[\s\S]*12월 22일\n날씨 맑음/);
  assert.deepEqual(calls,[['photo',uid],['pay',uid,2026,12],['forecast',uid,'2026-12-22','work','leave','weather','gear','rain']]);
  assert.equal(r.photos.length,2);
  assert.equal(r.context.iso,'2026-12-22');
  assert.deepEqual(remembered.map(c=>c.period),['2026-12-20','2026-12','2026-12-22']);
  assert(!r.report&&!r.action&&!r.followups);
});
test('사진과 PDF가 각각 지정된 날과 달을 유지한다',async()=>{
  const {r,calls}=await ask('지난달 수익 PDF랑 12월 20일 카트 전후 사진 보여줘');
  assert.equal(r.report.key,'2026-11');
  assert.equal(r.photos.length,2);
  assert.deepEqual(calls,[['pay',uid,2026,11],['profile',uid],['photo',uid]]);
});
test('한 도구가 실패해도 다른 결과를 버리지 않고 실패한 조회를 이어받지 않는다',async()=>{
  const {r,remembered}=await ask('어제 근무일지랑 내일 날씨, 지난달 수익도 알려 줘',true);
  assert.match(r.answer,/근무 일지[\s\S]*날씨 맑음[\s\S]*불러오지 못/);
  assert(r.uncertain);
  assert.doesNotMatch(JSON.stringify(r),/private/);
  assert.equal(remembered.at(-1).period,'2026-12-22');
});
test('독립된 복수 기간이 아니거나 원치 않는 실행 가능성이 있으면 조회하지 않는다',async()=>{
  for(const q of ['이번 달 수익','어제 카트 사진이랑 수익','어제 카트 사진이랑 어제 수입','지난달 수입과 이번 달 순수익 비교',
    '오늘 날씨 보고 내일 날씨 알려줘','어제 사진과 오늘 수입은 보여주지 마','그날 사진하고 내일 날씨',
    '어제 동료 카트 사진, 이번 달 수익','내일 휴무 신청하고 지난달 정산해줘','오늘 로그인 정보와 어제 사진',
    '어제 사진을 보낸 뒤 내일 날씨도 확인해','어제 사진과 내일 날씨를 기준으로 추천해줘','어제 사진은 됐고 내일 날씨 알려줘',
    '지난달 수익 PDF와 이번 달 수익 PDF','어제 사진하고 그제 사진','어제 사진하고 지난달 수익, 내일 날씨, 오늘 일지']){
    const {r,calls}=await ask(q);
    assert.equal(r,undefined,q);assert.deepEqual(calls,[],q);
  }
});
