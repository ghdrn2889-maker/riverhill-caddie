import test from 'node:test';
import assert from 'node:assert/strict';
import {agentTurn} from '../src/didi-agent.mjs';
import {styleReply,styleRequest} from '../src/didi-style.mjs';

const now=Date.parse('2026-12-21T10:00:00+09:00'),name='모의회원';
function fixture(){
  const state={history:[],picks:[]};
  const days=[['24',91],['25',78],['28',0],['29',15]].map(([d,prob])=>({
    iso:'2026-12-'+d,seenAt:now-60000,applies:[],line:{parts:['1','2'],rows:[{name,seq:1,prob}]}
  }));
  const deps={
    getProfile:()=>({board_name:name,caddie_type:'part3'}),
    forecastFor:()=>({ok:true,me:name,at:now,days,ring:{names:[name]},board:{2:{rows:[{name,no:2}]}}}),
    weather:{getDaily:async()=>({})},requestList:async()=>null,
    ledger:{summary:({month})=>{
      const date='2026-'+month+'-17',revenue=month===12?80000:100000;
      return {workRevenue:revenue,tipTotal:0,expTotal:30000,rows:[{date,revenue,tip:0}],expenses:[{date,amount:30000}]};
    }}
  };
  async function ask(question){
    const {reply}=await agentTurn({deps,state,question,now,uid:5,menus:['ask']});
    assert.ok(reply?.agent,question);
    return reply;
  }
  return {ask,days,deps};
}
const facts=s=>s.match(/-?\d+(?:,\d+)*%?|통합 순번|신청 내역은 확인하지 못했어요\.|본배치에서 바뀔 수 있어요\.|신청 상태는 아직 확인하지 못했어요\.|이번 달이 아직 끝나지 않아.+/g);
function check(reply){
  const base=Object.freeze({...reply,followups:[{label:'근거'}]});
  assert.equal(styleReply(base,'normal'),base);
  const brief=styleReply(base,styleRequest('앞으로는 짧게 말해 줘'));
  assert.ok(brief.answer.length<base.answer.length,brief.answer);
  for(const out of [brief,...[0,1,2].map(i=>styleReply(base,styleRequest('다정하게 말해 줘'),i))]){
    assert.notEqual(out.answer,base.answer);
    assert.deepEqual(facts(out.answer),facts(base.answer));
    assert.deepEqual(out,{...base,answer:out.answer});
    assert.doesNotMatch(out.answer,/\?|신청했어요|확정이에요|undefined/);
  }
  return brief.answer;
}
test('휴무 추천과 아끼기에서 통합 순번 가정과 미확인 신청 내역을 유지한다',async()=>{
  const {ask,days}=fixture();
  assert.match(check(await ask('앞으로 휴무 쓸 날을 골라줘')),/24일.*25일.*높아요/);
  assert.match(check(await ask('두 번째는 왜?')),/25일.*78%/);
  days[1].line.rows[0].prob=18;
  assert.match(check(await ask('두 번째는 왜?')),/78%.*18%/);
  assert.match(check(await ask('이번엔 휴무를 아끼고 싶어')),/28일.*29일.*낮아/);
  assert.match(check(await ask('첫 번째는 왜?')),/0%.*본배치/);
});
test('정산 변화 방향과 같은 날짜까지 비교한 조건, 이유와 근거를 유지한다',async()=>{
  const {ask}=fixture();
  const result=await ask('지난달보다 이번 달에 덜 남은 이유가 뭐야?');
  assert.match(check(result),/20,000원 감소\n.*21일까지.*\n총수입은 20,000원 줄었어요/);
  assert.match(check(await ask('그럼 지출은?')),/등록한 지출은 각각 30,000원/);
});
test('누락된 정산·배치, 기존 후보 무효 처리, 실행과 다른 주제에는 개입하지 않는다',async()=>{
  const {ask,days,deps}=fixture();
  const search=await ask('휴무 쓸 날을 추천해줘');
  days[0].isBoard=true;
  const unavailable=await ask('첫 번째는 왜?');
  deps.ledger.summary=()=>null;
  deps.forecastFor=()=>null;
  const money=await ask('지난달보다 이번 달 수입이 늘었어?');
  const missing=await ask('휴무 쓸 날을 추천해줘');
  assert.match(unavailable.answer,/배치가 발표/);
  assert.match(money.answer,/확인하지 못했어요/);
  assert.match(missing.answer,/통합 순번 여부/);
  for(const row of [unavailable,money,missing,{...search,action:'pdf'},{...search,choices:[{menu:'ask'}]},
    {...search,lookup:true},{...search,agent:{operation:'multi_period'}},{...search,answer:'메모 '+search.answer}])
    for(const mode of ['warm','brief'])assert.equal(styleReply(row,mode),row);
});
