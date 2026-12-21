import test from 'node:test';
import assert from 'node:assert/strict';
import { didiChat } from '../src/didi.mjs';
import { createInterpreter } from '../src/didi-semantic.mjs';
import { prepareQuestion } from '../src/didi-turn.mjs';

const now=Date.parse('2026-12-20T00:00:00+09:00');
const day='2026-11-27',tomorrow='2026-12-21',later='2026-12-22';
const record=(date,no,list)=>({date,carts:[{no}],photos:Object.fromEntries(
  list.split(' ').filter(Boolean).map(k=>[k,['cart_'+date+'_'+k+'_0.jpg']]))});
const pairs='intake exit club_pre club_post';
const archive=[record('2026-12-19',28,''),record('2026-12-17',28,'intake'),
  record('2026-12-10',27,pairs),record('2026-12-07',28,pairs),record(day,28,pairs),record('2026-11-26',28,pairs)];
function fixture({understand,ai,weather=true,board,card}={}){
  const hits={wx:0,hourly:0,ledger:0,archive:0,board:0};
  let wages=100000;
  const deps={now:()=>now,understand,retainDays:()=>45,danbuPartOn:()=>'',
    weather:{getDaily:async()=>{
      hits.wx++;
      if(!weather)throw Error('weather offline');
      return {[tomorrow]:{lo:0,hi:10,pop:80,code:61},[later]:{lo:-7,hi:2,pop:0,code:1}};
    },getHourly:async()=>{hits.hourly++;return {hours:[{date:tomorrow,wind:34}]};}},
    forecastFor:()=>{hits.board++;return board??{ok:true,boardISO:tomorrow,mine:{no:37,part:2,work:true,tee:'10:00'}};},
    provisionalCardFor:()=>card,
    getProfile:id=>({board_name:'본인'+id}),commute:()=>({leave:'08:45',arrive:'09:20',standby:'09:40'}),
    cartcheck:{photoHistory:id=>{hits.archive++;return id===12?archive:[];}},
    ledger:{summary:({month},id)=>{
      hits.ledger++;
      const date=month===11?day:'2026-12-07',expense=month===11?7000:3000;
      const revenue=id===12?wages:190000;
      return {workRevenue:revenue,tipTotal:10000,expTotal:expense,expByCat:{식비:expense},
        rows:[{date,revenue,tip:10000,parts:['2']}],expenses:[{date,category:'식비',amount:expense}]};
    },effPartsFor:()=>['2']},workSettings:()=>({}),
    rounds:date=>({date,kind:'work',rounds:{2:{part:2,teeTime:'11:20'}}}),
    wd:{isWorkDay:()=>true,isWorkDone:()=>true},dutyForToday:()=>null};
  const chat=didiChat(deps,ai||(()=>null));
  async function ask(question,prev,id=12,reconsider=false) {
    let out;
    await chat({user:{id,status:'active'},is:()=>true,get:()=>null,
      body:{question,context:prev?.context,reconsider}},{
      set(){},json:r=>{out=JSON.parse(JSON.stringify(r));},sendStatus:n=>{out=n;}});
    assert.equal(typeof out,'object',question+' '+out);
    assert.doesNotMatch(out.answer,/undefined|NaN/);
    return out;
  }
  return {ask,hits,change:()=>{wages=140000;}};
}
test('정산과 일지 사이를 이동해도 이전 날짜와 달을 따른다',async()=>{
  const {ask}=fixture();
  const pay=await ask('지난달 수익 알려줘');
  const costs=await ask('지출은?',pay);
  assert.equal(costs.context.period,'2026-11');
  assert.match(costs.answer,/7,000원/);
  const date=await ask('11월 27일 수익');
  assert.equal((await ask('근무일지는?',date)).context.period,day);
  assert.equal((await ask('클럽 사진은?',date)).context.period,day);
  const newer=await ask('11월 27일 말고 26일은?',date);
  assert.equal(newer.context.period,'2026-11-26');
});
test('PDF의 팁·지출 조건은 날짜 변경 시 유지하고 명시적으로 바꾼 값만 덮어쓴다',async()=>{
  const {ask,hits}=fixture();
  const src=await ask('지난달 수익이랑 지출 알려줘');
  assert.equal(hits.ledger,1);
  const pdf=await ask('지출 제외하고 PDF 뽑아줘',src);
  assert.equal(pdf.report.key,'2026-11');
  assert.equal(pdf.report.o.exp,false);
  assert.equal(pdf.report.S.expenses.length,0);
  const edited=await ask('팁은 빼고 다시',pdf);
  assert.equal(edited.report.o.tip,false);
  assert.equal(edited.report.o.exp,false);
  const changed=await ask('이번 달은?',edited);
  assert.equal(changed.report.key,'2026-12');
  assert.equal(changed.report.S.rows[0].tip,0);
  assert.match((await ask('지난달 순수입 얼마야')).answer,/103,000원/);
});
test('근무·날씨·출발·옷차림·우산을 한 번에 조회하며 중복 예보를 피한다',async()=>{
  const {ask,hits}=fixture();
  const r=await ask('내일 근무 순번, 출발시간, 날씨, 바람, 우산, 옷차림을 알려줘');
  for(const fragment of ['37번','08:45','80%','34km/h','방한 장갑','우산'])assert.ok(r.answer.includes(fragment),r.answer);
  assert.equal(r.answer.match(/골프장 하루 예보/g).length,1);
  assert.deepEqual([hits.wx,hits.hourly,hits.board],[1,1,1]);
  assert.match((await ask('모레도 똑같이 알려줘',r)).answer,/-7°C/);
  const partial=await fixture({weather:false}).ask('내일 출발시간이랑 날씨 알려줘');
  assert.ok(partial.uncertain);assert.match(partial.answer,/08:45/);
});
test('배치 예상치로 출발 시각을 지어내지 않고 날씨와 함께 미정 사유를 설명한다',async()=>{
  const board={ok:true,me:'본인12',days:[{iso:later,line:{rows:[{name:'본인12',prob:70}]}}]};
  const {ask}=fixture({board});
  const r=await ask('모레 근무 순번이랑 출발시간, 날씨랑 우산 알려줘');
  for(const text of ['70%','미정','출발 시간을 계산할 수 없어요','본배치','-7°C','우산'])assert.ok(r.answer.includes(text),r.answer);
  const next=await ask('그럼 몇 시에 나가야 돼?',r);
  assert.equal(next.context.iso,later);
  assert.match(next.answer,/아직 출발/);
  assert.doesNotMatch(next.answer,/08:45/);
  assert.ok(next.uncertain);
  const fixed=await fixture().ask('내일 몇 시쯤 집에서 나서야 돼? 날씨는?');
  assert.match(fixed.answer,/08:45 출발/);
  assert.match(fixed.answer,/80%/);
});
test('가배치 티오프와 실제 출발 시각을 구분한다',async()=>{
  const {ask}=fixture({board:{ok:true},card:{date:tomorrow,part:'2부',pos:4,tee:'10:15'}});
  const r=await ask('내일 언제 나서야 해?');
  assert.match(r.answer,/가배치.*10:15/);
  assert.match(r.answer,/아직 출발 시간을 계산할 수 없어요/);
  assert.doesNotMatch(r.answer,/08:45/);
  assert.ok(r.uncertain);
  assert.doesNotMatch((await ask('내일 내 근무 순번 알려줘')).answer,/출발/);
});
test('일반 답변과 AI 분류 사이에 날짜를 보존하며 명시한 새 날짜가 우선이다',async()=>{
  const {ask}=fixture({understand:async()=>['기온날씨','옷차림'],ai:async()=>['gear','weather']});
  const first=await ask('내일 내 근무 순서랑 날씨 알려줘');
  const moved=await ask('모레도 똑같이 알려줘',first);
  assert.equal(moved.context.iso,later);
  const next=await ask('추울까? 패딩 입을까?',moved);
  assert.equal(next.context.iso,later);assert.match(next.answer,/-7°C/);
  assert.equal((await ask('그럼 내일은?',next)).context.iso,tomorrow);
});
test('범위 안의 전후 한 쌍 우선, 같은 조건으로 이전·순번·대상 변경과 날짜 정정',async()=>{
  const {ask,hits}=fixture();
  const r=await ask('28번 카트랑 2부 클럽 전후 비교');
  assert.equal(r.context.period,'2026-12-07');assert.equal(r.photos.length,4);
  assert.equal(hits.archive,1);
  const older=await ask('그 전 거 보여줘',r);
  assert.equal(older.context.period,day);assert.equal(older.photos.length,4);
  assert.equal(older.context.part,'2');assert.equal(older.context.cart,'28');
  const cart=await ask('클럽 말고 카트만',older);
  assert.equal(cart.context.part,'');assert.equal(cart.photos.length,2);
  const nov=await ask('11월 중에서 최근 28번 카트랑 클럽 전후 사진');
  assert.equal(nov.context.period,day);assert.equal(nov.photoDates.length,2);
  assert.equal((await ask('그중에 2번째',nov)).context.period,'2026-11-26');
  assert.ok(!(await ask('그 전 거',nov,17)).photos);
  const clubs=await ask('28번 카트를 탔던 날 클럽 사진만');
  assert.ok(clubs.photos.every(p=>p.kind==='club'));assert.equal(clubs.context.period,'2026-12-07');
  assert.ok(!(await ask('12월 19일 28번 카트 전후 비교')).photos);
  const relative=await ask('3일 전 카트 사진');
  assert.equal(relative.context.period,'2026-12-17');assert.equal(relative.photos.length,1);
  assert.match(prepareQuestion('일주일 전 클럽 사진',now),/2026-12-13/);
  assert.match(prepareQuestion('11월 3일 전 사진',now),/11월 3일 전 사진/);
});
test('기능 결정만 재사용하고 사용자, 날짜, 정산 자료, 다시 해석하기는 분리',async()=>{
  let local=0,cloud=0;
  const understand=createInterpreter({send:async()=>{local++;return {ok:true,json:async()=>({response:'{"topics":["net_income","pdf"]}'})};}});
  const {ask,change}=fixture({understand,ai:async()=>{cloud++;return ['net','pdf'];}});
  const q='11월에 실제 손에 쥔 액수 증빙용으로 한 장 만들어 줘';
  const r=await ask(q);assert.equal(r.source,'gemini');assert.match(r.answer,/103,000원/);
  change();
  const moved=await ask(q.replace('11','12'));assert.equal(moved.report.key,'2026-12');
  assert.match(moved.answer,/147,000원/);assert.deepEqual([local,cloud],[1,1]);
  const other=await ask(q,undefined,17);assert.match(other.answer,/193,000원/);
  assert.deepEqual([local,cloud],[2,1]);
  await ask(q,undefined,12,true);assert.deepEqual([local,cloud],[3,2]);
});
test('한도 소진 시 로컬 분류로도 제시한 촬영일 사이에서 같은 대상을 조회',async()=>{
  let local=0,cloud=0;
  const {ask}=fixture({understand:async()=>{local++;return ['카트','골프채','전후대조'];},ai:async()=>{cloud++;return null;}});
  const first=await ask('11월에 가장 최근 28번으로 운행 나갔을 때 골프채 맡기 전이랑 돌려줄 때 비교해줘');
  assert.equal(first.context.period,day);assert.equal(first.source,'local');
  assert.deepEqual(first.photos.map(p=>p.kind),['club','club']);
  const moved=await ask('아까 보여준 거 말인데 그중에 두 번째로 보여줘',first);
  assert.equal(moved.context.period,'2026-11-26');
  assert.deepEqual(moved.photos.map(p=>p.kind),['club','club']);
  assert.deepEqual([local,cloud],[1,1]);
  const correction=await ask('28번 말고 27번은?',first);
  assert.equal(correction.context.cart,'27');
  assert.equal(correction.uncertain,true);
});
