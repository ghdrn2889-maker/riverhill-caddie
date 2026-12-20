// node scripts/test-didi-tools.mjs — synthetic member records only.
import assert from 'node:assert/strict';
import { didiChat } from '../src/didi.mjs';

const date='2026-12-31';
const photo=(leg)=>'cart_'+date+'_'+leg+'_0.jpg';
const deps={
  now:()=>Date.parse('2026-12-31T16:00:00Z'), retainDays:()=>45, workSettings:id=>({driverName:'테스트'+id}),
  rounds:(d,uid)=>({rounds:{late:{part:3,teeTime:'14:10'},early:{part:2,teeTime:'07:20'}}}),
  cartcheck:{photoHistory:(uid,since,until)=>{
    if(uid!==7||date<since||date>until) return [];
    return [{date,carts:[{no:'27'},{no:'22'}],photos:{
      intake:photo('intake'),exit:[photo('exit')],'intake#2':[photo('intake-2')],
      club_pre:photo('club_pre'),club_post:[photo('club_post')],'club_pre#2':[photo('club_pre-2')],
      'club_post#2':['../../bad','cart_2025-01-01_1.jpg','lost_0.jpg'],lost:photo('lost')
    }}];
  }},
  ledger:{summary:({year,month},uid)=>{
    assert.equal(uid,7);
    const rec=year===2026 && (!month||month===12);
    return {workRevenue:rec?80000:0,tipTotal:rec?20000:0,expTotal:rec?6000:0,
      rows:rec?[{date,parts:['2'],hole:{2:'front'},revenue:80000,tip:20000}]:[],
      expenses:rec?[{date,amount:6000,vendor:'식당',note:'private',photo:'receipt.jpg'}]:[]};
  }}
};
const handle=didiChat(deps,()=>{throw Error('tools must not use model');});
let context;
async function ask(question,id=7,status='active') {
  let j;
  await handle({user:{id,status},is:()=>true,get:()=>null,body:{question,context,user_id:87}},
    {set(){},sendStatus(code){j=code;},json(r){j=r;}});
  if(id===7 && status==='active') assert.equal(j.source,'local',question+' '+JSON.stringify(j));
  if(j.context)context=j.context;
  return j;
}
let a=await ask('디디야 지난달 수익 얼마야?');
assert.equal(a.context.period,'2026-12');
assert.match(a.answer,/100,000원/);
assert(!a.report);
a=await ask('그럼 PDF로 뽑아줘');
assert.equal(a.report.key,'2026-12');assert.equal(a.report.profile.name,'테스트7');
assert.equal((await ask('2026-12 수익 PDF')).report.key,'2026-12');
assert(!a.report.o.exp && a.report.o.tip);assert.equal(a.report.S.expenses.length,0);
a=await ask('작년 정산서 지출 포함');
assert(a.report.isYear);assert.equal(a.report.S.expenses.length,1);
assert.match(a.answer,/94,000원/);assert(!/private|receipt/.test(JSON.stringify(a)));
a=await ask('그날 사진 보여줘');assert(a.uncertain && !a.photos);
a=await ask('12월 31일 수익 PDF');assert(!a.report);
a=await ask('어제 수익 PDF 팁 빼줘');
assert.equal(a.report.key,date);assert.equal(a.report.S.rows[0].tip,0);assert.match(a.answer,/80,000원/);
a=await ask('그날 클럽 사진은?');assert.equal(a.photos.length,3);assert(!JSON.stringify(a).includes('lost'));
a=await ask('그럼 2부는?');assert.equal(a.photos.length,2);assert(a.photos.every(r=>r.label.startsWith('2부')));
a=await ask('카트도 보여줘');assert.equal(a.photos.length,3);
a=await ask('27번 카트 라운드 후 사진');assert.equal(a.photos.length,1);assert.equal(a.photos[0].file,photo('exit'));
assert(!(await ask('2부 카트 사진')).photos);
assert(!(await ask('어제 1부 클럽 사진')).photos);
assert.match((await ask('2026-10-01 카트 사진')).answer,/45일/);
assert((await ask('2026-02-30 수익 PDF')).uncertain);
assert(!(await ask('다른 사람 정산서')).report);
assert(!(await ask('오늘 사진 삭제해줘')).photos);
assert(!(await ask('어제 사진 보여줘',8)).photos);
assert.equal(await ask('어제 사진 보여줘',7,'pending'),403);
assert.equal(await ask('정산서',0),403);
console.log('PASS ledger, redacted PDF, slots, dates, KST, scope, retention, no AI');
const {recommendations,decisionPrompt}=await import('../src/didi-routes.mjs');
let seen;
const choose=async({choice})=>{seen=decisionPrompt(choice);return 'statement';};
const suggested=await recommendations({question:'지난달 998877원 세무사에 제출할 자료',menus:['doc','trophy','admin'],uid:7,ai:choose});
assert(!/998877|지난달|세무사|admin|trophy/.test(JSON.stringify(seen)));
assert.equal(suggested.choices[0].id,'statement');assert.equal(suggested.source,'gemini');
assert.equal((await ask(suggested.choices[0].question)).report.key,'2026-12');
const restricted=await recommendations({question:'도움말',menus:['shield','admin','trophy'],uid:7,ai:choose});
assert.deepEqual(restricted.choices.filter(x=>x.menu).map(x=>x.menu),['shield']);
assert.equal((await recommendations({question:'내 벌이 얼마야',menus:[],uid:7,ai:async()=>null})).source,'local');
console.log('PASS recommendation privacy, follow-through, active shortcuts, fallback');

// A replacement cart can be absent from the day's first-cart summary.
const latest='2026-12-30', older='2026-12-21';
const ask28='내가 28번 카트를 탄 적이 있는데 그때 저장한 사진을 보여줘';
const forgot='언제 탄지 기억이 안 나.';
const archive=[
  {date:latest,carts:[{no:'128'},{no:'028'}],photos:{
    intake:'cart_'+latest+'_intake_0.jpg','intake#2':'cart_'+latest+'_intake-2_0.jpg',
    'exit#2':['cart_'+latest+'_exit-2_0.jpg','cart_'+latest+'_exit-2_1.jpg'],
    'club_pre#2':'cart_'+latest+'_club_pre-2_0.jpg'
  }},
  {date:older,carts:[{no:'28'}],photos:{
    intake:['cart_'+older+'_intake-3_0.jpg'],exit:'cart_'+older+'_exit-3_0.jpg'
  }},
  {date:'2026-11-17',carts:[{no:'28'}],photos:{intake:'cart_2026-11-17_intake_0.jpg'}},
  {date:'2027-01-02',carts:[{no:'28'}],photos:{intake:'cart_2027-01-02_intake_0.jpg'}}
];
deps.cartcheck.photoHistory=(uid,since,until)=>{
  assert.equal(since,'2026-11-18');assert.equal(until,'2027-01-01');
  return uid===7?archive:[];
};
context=null;
a=await ask(ask28);
assert.equal(a.context.cart,'28');assert.equal(a.context.period,latest);
assert.deepEqual(a.photoDates.map(c=>c.date),[latest,older]);
assert.equal(a.photos.length,3);assert(a.photos.every(p=>p.file.includes('-2_')&&!p.file.includes('club')));
assert.match(a.answer,/5장/);
const selectOlder=a.photoDates[1].question;
a=await ask(forgot);
assert.match(a.answer,/날짜는 몰라도/);assert.equal(a.context.cart,'28');assert.equal(a.photos.length,3);
a=await ask('그 전 거 보여줘');assert.equal(a.context.period,older);assert.equal(a.photos.length,2);
a=await ask('반납할 때 것만');assert.equal(a.photos.length,1);assert(a.photos[0].file.includes('_exit-3_'));
a=await ask('그럼 인수할 때는?');assert.equal(a.photos.length,1);assert(a.photos[0].file.includes('_intake-3_'));
a=await ask('그 전 거');assert(!a.photos);assert.match(a.answer,/더 이전/);
a=await ask('28번 카트 사진');assert.equal(a.photos.length,3);
a=await ask(selectOlder);assert.equal(a.context.period,older);assert.equal(a.photos.length,2);
a=await ask('오늘 28번 카트 사진');assert(a.uncertain);assert(!a.photos);assert.equal(a.photoDates.length,2);
a=await ask(forgot);assert.equal(a.context.period,latest);
a=await ask('29번은?');assert(!a.photos);assert.match(a.answer,/29번/);
assert(a.photoDates.some(r=>r.label.startsWith('28번')));
a=await ask('29번 말고 28번');assert.equal(a.photos.length,3);
a=await ask('카트 28 사진 최근 거');assert.equal(a.photos.length,3);
a=await ask('다른 사람 28번 카트 사진');assert(!a.photos);
a=await ask('지난달 28번 카트 사진');assert.equal(a.photos.length,3);
assert(!(await ask(ask28,8)).photos);
assert.equal(await ask(ask28,7,'pending'),403);
console.log('PASS missing date, follow-ups, exact cart slots, retention, member isolation');
