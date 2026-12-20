// node scripts/test-didi-plan.mjs — exercise the chat boundary with synthetic fixtures only.
import assert from 'node:assert/strict';
import test from 'node:test';
import { didiChat } from '../src/didi.mjs';

const date='2026-11-27', next='2026-11-28', uid=57;
const exact='11월 27일 날 내가 탄 카트 번호하고 그날 카트 전 후 사진하고 클럽 전 후 사진을 제공해줘';
const legs=['intake','exit','club_pre','club_post'];
const album=(date,no,counts)=>({date,carts:[{no}],clubN:1,photos:Object.fromEntries(
  legs.map((leg,i)=>[leg,Array.from({length:counts[i]},(_,j)=>'cart_'+date+'_'+leg+'_'+j+'.jpg')])
)});
const records=[album(next,'28',[1,2,3,4]),album(date,'027',[6,6,5,7])];
const work={date,kind:'work',rounds:{2:{part:'2',kind:'work',teeTime:'11:45',course:'IN'}},
  memo:'합성 메모',duty:{kind:'당번',part:'1'},cutoffName:'PRIVATE'};
const ledger={
  rows:[{date,parts:['2'],revenue:150000,tip:14000,note:'PRIVATE'},
    {date:next,parts:['1'],revenue:150000,tip:6000}],
  expenses:[{date,amount:5000,category:'주차',photo:'PRIVATE'},{date:next,amount:8000,category:'식대'}],
  workRevenue:300000,tipTotal:20000,revenueTotal:320000,expTotal:13000,expByCat:{주차:5000,식대:8000},
  goal:500000,goalRemaining:180000,daysLeft:0,
  byPart:{1:{days:1,amount:150000},2:{days:1,amount:150000}},
  feeTable:[{from:'2026-01-01',fees:{1:150000,2:150000}}]
};
function fixture(fail='') {
  const reads=[], users=[], model=[];
  function member(id,source,value) {
    reads.push(source); users.push(id);
    if(source===fail) throw Error('PRIVATE storage failure');
    return value;
  }
  const deps={
    now:()=>Date.parse('2026-12-19T16:00:00Z'),retainDays:()=>45,danbuPartOn:()=>'',
    cartcheck:{
      photoHistory:(id,start,end)=>member(id,'photos',records.filter(r=>r.date>=start&&r.date<=end)),
      getDay:(iso,id)=>member(id,'check',iso===date?{date,updatedAt:1,stampedAt:1,carts:[{no:'27',chg:true,bad:false}],
        progress:{total:1,checked:0},returnStatus:{checks:[{label:'무전기 충전',done:false}]}}:null),
      getItems:id=>member(id,'items',[{key:'x',label:'장갑 확인'}])},
    rounds:(iso,id)=>member(id,'rounds',iso===date?work:null),
    dutyForToday:(id,iso)=>member(id,'duty',iso===date?work.duty:null),
    wd:{isWorkDay:d=>d.kind==='work',isWorkDone:()=>true,
      workDays:(span,id)=>member(id,'attendance',{all:[work],done:[work],upcoming:[],duty:[work]})},
    journal:{summary:(span,id)=>member(id,'journal',{off:0,spare:0,vacation:2,sick:0,removed:0})},
    worklog:{summary:(span,id)=>member(id,'distance',{workedDays:1,totalKm:53.8,estFuel:7500})},
    ledger:{effPartsFor:(iso,id)=>member(id,'parts',['2']),
      summary:(span,id)=>member(id,'ledger',span.year===2026&&span.month===11?ledger:{rows:[],expenses:[]})},
    workSettings:id=>member(id,'settings',{driverName:'합성 사용자',workplace:'테스트 골프장',phone:'PRIVATE'}),
    getProfile:id=>member(id,'profile',{board_name:'테스트'}),
    forecastFor:()=>({ok:true,boardISO:'2026-12-21',mine:{no:34,part:2,work:true,tee:'10:25'}}),
    weather:{getDaily:async()=>({'2026-12-21':{code:1,lo:4,hi:12,pop:15}})}
  };
  const handle=didiChat(deps,(...args)=>{model.push(args);throw Error('No model expected');});
  async function ask(question,context,opts={}) {
    let response,cache;
    await handle({
      user:'user' in opts?opts.user:{id:uid,status:'active'},
      is:m=>m==='application/json'&&!opts.badType,get:()=>opts.origin,
      body:{question,context,menus:opts.menus,uid:901,user_id:901}
    },{set(k,v){if(k.toLowerCase()==='cache-control') cache=v;},
      sendStatus(n){response=n;},json(x){response=JSON.parse(JSON.stringify(x));}});
    assert.match(cache,/private.*no-store/);
    assert.equal(model.length,0,question);
    assert.ok(users.every(id=>id===uid),'all member readers must receive the authenticated id');
    if(opts.status) {assert.equal(response,opts.status);return;}
    assert.equal(response?.source,'local',question+' → '+String(response));
    assert.doesNotMatch(JSON.stringify(response),/PRIVATE|undefined|NaN/);
    return response;
  }
  return {ask,reads};
}
function groups(r,expected) {
  assert.deepEqual(r.groups.map(g=>[g.kind,g.side,g.count]),expected);
  assert.equal(r.photos.length,expected.reduce((n,x)=>n+x[2],0));
  assert.equal(new Set(r.photos.map(x=>x.file)).size,r.photos.length);
  for(const g of r.groups) assert.equal(r.photos.filter(p=>p.kind===g.kind&&p.side===g.side).length,g.count);
  assert.ok(r.photos.every(p=>p.file.startsWith('cart_'+r.context.period+'_')));
}

test('카트 번호와 두 종류 전후 사진을 한 답변으로 제공',async()=>{
  const {ask}=fixture();
  const r=await ask(exact);
  assert.equal(r.context.period,date);
  assert.equal(r.uncertain,false);
  assert.match(r.answer,/27번/);
  assert.match(r.answer,/24장/);
  groups(r,[['cart','before',6],['cart','after',6],['club','before',5],['club','after',7]]);
  assert.deepEqual(r.photos.map(x=>x.file),Object.values(records[1].photos).flat());
  const onlyNo=await ask('그날 카트 번호만',r.context);
  assert.match(onlyNo.answer,/27번/);
  assert.ok(!onlyNo.photos?.length);
  assert.ok(r.followups.length && r.followups.every(x=>x.question.startsWith(date)));
  for(const f of r.followups) assert.equal((await ask(f.question,r.context)).context.period,date);
});

test('사진 대상을 별도로 좁히고 날짜를 이동해도 선택을 유지',async()=>{
  const {ask}=fixture(), r=await ask(exact);
  groups(await ask('후만 보여줘',r.context),[['cart','after',6],['club','after',7]]);
  groups(await ask('클럽만',r.context),[['club','before',5],['club','after',7]]);
  const split=await ask('카트 전 사진과 클럽 후 사진만',r.context);
  groups(split,[['cart','before',6],['club','after',7]]);
  const d=await ask('그 다음날은?',split.context);
  assert.equal(d.context.period,next);
  groups(d,[['cart','before',1],['club','after',4]]);
  const back=await ask('그 전날은?',d.context);
  assert.equal(back.context.period,date);
  groups(back,[['cart','before',6],['club','after',7]]);
  const moved=await ask('28일은?',r.context);
  assert.equal(moved.context.period,next);
  assert.match(moved.answer,/28번/);
  groups(moved,[['cart','before',1],['cart','after',2],['club','before',3],['club','after',4]]);
});

test('일별 정산, 기간을 지킨 PDF 자료, 사진과 정산 동시 조회',async()=>{
  const {ask}=fixture(), r=await ask(exact);
  const pay=await ask('그날 수익이랑 지출 알려줘',r.context);
  assert.equal(pay.context.period,date);
  assert.match(pay.answer,/164,000원/);
  assert.match(pay.answer,/159,000원/);
  assert.equal(pay.action,'pdf');
  const pdf=(await ask('그럼 PDF로 뽑아줘',pay.context)).report;
  assert.equal(pdf.key,date);
  assert.equal(pdf.profile.name,'합성 사용자');
  assert.deepEqual(pdf.S.rows.map(x=>x.date),[date]);
  assert.deepEqual(pdf.S.expenses.map(x=>x.amount),[5000]);
  const mixed=await ask('그날 카트 반납 사진과 클럽 전 사진이랑 수익 PDF도 보여줘',r.context);
  groups(mixed,[['cart','after',6],['club','before',5]]);
  assert.equal(mixed.report.key,date);
  assert.equal(mixed.report.S.expenses.length,0);
  assert.equal(mixed.report.S.rows[0].tip,14000);
});

test('하루 요약, 개인 기록과 월별 묶음',async()=>{
  const {ask}=fixture(), r=await ask(exact);
  const day=await ask('그날 하루 요약',r.context);
  assert.equal(day.context.period,date);
  assert.ok(!day.photos?.length);
  for(const s of ['27번','11:45','무전기 충전','164,000원']) assert.ok(day.answer.includes(s),s);
  assert.doesNotMatch(day.answer,/합성 메모/);
  assert.match((await ask('그날 메모랑 당번도',day.context)).answer,/합성 메모/);
  const monthly=await ask('그달 근무일수, 목표 달성률, 운행 거리, 부별 캐디피, 지출이랑 수익도',day.context);
  assert.equal(monthly.context.period,'2026-11');
  for(const id of ['journal','goal','mileage','breakdown','costs','pay']) assert.ok(monthly.context.ids.includes(id),id);
  for(const s of ['53.8km','180,000원','150,000원','13,000원','320,000원']) assert.ok(monthly.answer.includes(s),s);
  const pdf=await ask('PDF로 뽑아줘',monthly.context);
  assert.equal(pdf.report.key,'2026-11');
  assert.equal(pdf.report.S.rows.length,2);
  assert.ok(monthly.followups.every(x=>x.question.startsWith('2026-11')));
});

test('내일 당번, 근무 순서와 날씨를 같은 날짜로 조회',async()=>{
  const {ask}=fixture();
  const r=await ask('내일 당번이랑 내 근무 순서랑 날씨도 알려줘');
  assert.equal(r.context.period,'2026-12-21');
  for(const id of ['duty','work','weather']) assert.ok(r.context.ids.includes(id));
  assert.match(r.answer,/34번/);
  assert.match(r.answer,/15%/);
});

test('사진이나 정산 한쪽의 장애가 다른 결과를 숨기지 않음',async()=>{
  const q='11월 27일 카트 사진과 수익 PDF';
  const noPhotos=await fixture('photos').ask(q);
  assert.equal(noPhotos.uncertain,true);
  assert.equal(noPhotos.report.key,date);
  assert.ok(!noPhotos.photos?.length);
  const noPay=await fixture('ledger').ask(q);
  assert.equal(noPay.uncertain,true);
  groups(noPay,[['cart','before',6],['cart','after',6]]);
  assert.ok(!noPay.report);
});

test('로그인, 요청 형식, 타인과 외부 전송 및 유효하지 않은 날짜 차단',async()=>{
  const {ask,reads}=fixture();
  for(const user of [null,{id:uid,status:'inactive'},{id:'57',status:'active'},{id:0,status:'active'}])
    await ask(exact,null,{user,status:403});
  await ask(exact,null,{badType:true,status:400});
  await ask(exact,null,{origin:'cross-site',status:400});
  await ask('가'.repeat(161),null,{status:400});
  for(const q of ['동료의 '+exact,'11월 27일 카트 번호랑 클럽 사진 이메일로 보내줘','11월 31일 카트 번호 알려줘','9월 1일 카트 번호 알려줘']) {
    const r=await ask(q);
    assert.equal(r.uncertain,true,q);
    assert.ok(!r.photos?.length&&!r.report);
  }
  assert.deepEqual(reads,[]);
});

test('허용된 메뉴만 제안하고 화면 이동 요청은 기록을 건드리지 않음',async()=>{
  const {ask,reads}=fixture();
  const q='근무일지 화면 열어줘';
  const r=await ask(q,null,{menus:['worklog','PRIVATE']});
  assert.deepEqual(r.choices.map(c=>c.menu),['worklog']);
  assert.ok(!(await ask(q,null,{menus:['cart']})).choices?.length);
  const help=await ask('도움말',null,{menus:['cart','PRIVATE']});
  assert.deepEqual(help.choices.filter(c=>c.menu).map(c=>c.menu),['cart']);
  assert.ok(help.choices.some(c=>c.id==='overview'&&c.question));
  assert.deepEqual(reads,[]);
});

test('조작된 대화 문맥이 데이터, 계정, 명령으로 사용되지 않음',async()=>{
  const {ask}=fixture();
  const invalid={intent:'bundle',period:'../../PRIVATE',ids:['gallery','PRIVATE'],subjects:['cart'],
    sides:{cart:'PRIVATE'},part:'99',uid:901,cart:'../PRIVATE',report:{key:'PRIVATE'},photos:['PRIVATE']};
  const r=await ask('그날 카트 번호 알려줘',invalid);
  assert.equal(r.uncertain,true);
  assert.ok(!r.photos?.length&&!r.report);
  const replay=await ask('11월 27일은?',invalid);
  assert.equal(replay.context.period,date);
  assert.deepEqual(replay.context.ids,['gallery']);
  groups(replay,[['cart','before',6],['cart','after',6]]);
  const broken=await ask(exact,{...invalid,ids:{includes:false}});
  assert.equal(broken.context.period,date);
  assert.equal(broken.photos.length,24);
});

test('날짜를 모르는 복합 조회는 카트 운행일에만 연결하고, 되물은 날짜를 기억함',async()=>{
  const {ask}=fixture();
  const found=await ask('언제인지 몰라 27번 카트랑 클럽 사진 보여줘');
  assert.equal(found.context.period,date);
  groups(found,[['cart','before',6],['cart','after',6],['club','before',5],['club','after',7]]);
  const miss=await ask('언제인지 몰라 88번 카트랑 클럽 사진 보여줘');
  assert(miss.uncertain&&!miss.photos);
  const noDate=await ask('그날 내가 탄 카트 번호랑 카트 클럽 전후 사진');
  assert(noDate.uncertain&&!noDate.photos);
  const retry=await ask('2026년 11월 27일',noDate.context);
  assert.equal(retry.context.period,date);
  assert.equal(retry.photos.length,24);
  assert.match((await ask('그날 내가 탄 카트는?',retry.context)).answer,/27번/);
  groups(await ask('클럽 말고 카트만',retry.context),[['cart','before',6],['cart','after',6]]);
  groups(await ask('라운드 후 카트랑 라운드 전 클럽 사진',retry.context),[['cart','after',6],['club','before',5]]);
  assert.match((await ask('그달 목표 달성률',retry.context)).answer,/64%/);
});
