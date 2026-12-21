// Synthetic records only. Exercise the same selector as grouped and single photos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cartIn, choosePhotoDay, photoOrdinal } from '../src/didi-photos.mjs';
import { didiTools } from '../src/didi-tools.mjs';
import { dayGallery } from '../src/didi-gallery.mjs';

const uid=57, now=Date.parse('2026-12-20T00:01:00+09:00');
const cartLegs=['intake','exit'],clubLegs=['club_pre','club_post'],allLegs=[...cartLegs,...clubLegs];
const row=(mmdd,carts,legs)=>{
  const date='2026-'+mmdd;
  return {date,carts:carts.map(no=>({no})),photos:Object.fromEntries(legs.map(leg=>
    [leg,['cart_'+date+'_'+leg.replace('#','-')+'_123_0.jpg']]))};
};
function fixture() {
  const rows=[
    row('12-20',[26],cartLegs),
    row('12-19',[28],[]),
    row('12-18',[27],clubLegs),
    row('12-17',[28],['intake']),
    row('12-10',[28],allLegs),
    row('12-07',['128','028'],[...allLegs,...allLegs.map(k=>k+'#2')]),
    row('12-01',[26],[...cartLegs,'club_post']),
    row('11-27',[28],allLegs),
    row('11-26',[28],allLegs)
  ];
  const deps={
    retainDays:()=>45,
    rounds:(date,id)=>{
      assert.equal(id,uid);
      if(date==='2026-12-07') return {rounds:{late:{teeTime:'13:10',part:2},early:{teeTime:'8:40',part:1}}};
      return {rounds:{r:{teeTime:'8:40',part:['2026-12-10','2026-11-26'].includes(date)?2:1}}};
    },
    cartcheck:{photoHistory:(id,since,until)=>{
      assert.deepEqual([since,until],['2026-11-06','2026-12-20']);
      return id===uid?rows:[];
    }}
  };
  const ask=(q,prev,id=uid)=>didiTools(deps,id,q,prev?.context,now);
  const choose=(filters,opts={})=>choosePhotoDay({deps,uid,now,rows,filters,...opts});
  return {deps,rows,ask,choose};
}

const cart={cart:'28',subjects:['cart']};
const both={cart:'28',subjects:['cart','club']};
test('운행만 한 날, 한쪽 사진만 있는 날, 전후 비교가 가능한 날을 구분',()=>{
  const {choose}=fixture();
  assert.equal(choose({numbers:true,cart:'28'}).date,'2026-12-19');
  assert.equal(choose(cart).date,'2026-12-17');
  assert.equal(choose({...cart,sides:{cart:'after'}}).date,'2026-12-10');
  assert.equal(choose(cart,{compare:true}).date,'2026-12-10');
  assert.equal(choose(both).date,'2026-12-10');
  assert.equal(choose({...both,cart:''},{compare:true}).date,'2026-12-10');
  assert.equal(choose({...cart,cart:'27'}),null);
  assert.deepEqual(choose(both,{range:'2026-11',compare:true}),
    {date:'2026-11-27',dates:['2026-11-27','2026-11-26']});
});

test('비교는 같은 종류와 칸의 전후 사진이 있는 날을 우선하고 부분 기록도 보존',()=>{
  const {choose}=fixture();
  const split=row('12-20',[28,28],['intake','exit#2','club_pre','club_post#2']);
  const complete=row('12-19',[28],allLegs);
  assert.deepEqual(choose(both,{compare:true,rows:[complete,split]}),
    {date:'2026-12-19',dates:['2026-12-20','2026-12-19']});
  assert.equal(choose(both,{compare:true,rows:[split]}).date,split.date);
  assert.equal(choose(cart,{compare:true,rows:[row('12-17',[28],['intake'])]}).date,'2026-12-17');
});

test('번호로 날짜를 찾을 때 클럽은 티오프 순서로만 배정',()=>{
  const {ask,choose}=fixture();
  const result=ask('내가 28번 탔을 때 클럽 사진');
  assert.equal(result.context.period,'2026-12-10');
  assert.ok(result.photos.every(p=>p.kind==='club'));
  assert.deepEqual(result.photoDates.map(c=>c.date),['2026-12-10','2026-12-07','2026-11-27','2026-11-26']);
  const first=ask('12월 7일 28번 탔을 때 1부 클럽 사진');
  assert.equal(first.photos.length,2);
  assert.ok(first.photos.every(p=>p.slot===1 && !p.label.includes('28번')));
  assert.equal(choose({subjects:['club'],part:'1',cart:'28'}).date,'2026-12-07');
});

test('티오프 검증 뒤 날짜와 장수를 집계하고 다른 날로 이동해도 부는 유지',()=>{
  const {ask,choose,deps}=fixture();
  const result=ask('최근 2부 클럽 사진');
  assert.equal(result.context.period,'2026-12-10');
  assert.match(result.answer,/6장/);
  assert.deepEqual(result.photoDates.map(c=>c.date),['2026-12-10','2026-12-07','2026-11-26']);
  const older=ask('그 전 거',result);
  assert.equal(older.context.part,'2');
  assert.ok(older.photos.every(p=>p.slot===2));
  assert.equal(ask('다른 날도 보여줘',older).context.period,'2026-11-26');
  assert.equal(ask('그날 클럽 사진 전부',older).photos.length,4);
  assert.equal(ask('그날 카트 사진',older).photos.length,4);
  const ambiguous={...deps,rounds:()=>({rounds:{a:{teeTime:'08:30',part:1},b:{teeTime:'8:30',part:2}}})};
  assert.equal(choose({subjects:['club'],part:'2'},{deps:ambiguous}),null);
  assert.equal(choose(cart,{deps:ambiguous}).date,'2026-12-17');
});

test('목록 순서와 탐색 범위를 지키고 보관 기한·잘못된 날짜·중복을 배제',()=>{
  const {ask,choose,rows}=fixture();
  const first=ask('11월 28번 카트 사진');
  assert.equal(first.context.period,'2026-11-27');
  assert.equal(first.context.range,'2026-11');
  for(const q of ['두 번째','그중에 2번째','그 전 거']) assert.equal(ask(q,first).context.period,'2026-11-26',q);
  assert.ok(!ask('그 다음 거',first).photos);
  assert.equal(ask('12월 7일은?',first).context.period,'2026-12-07');
  assert.equal(choose(cart,{move:'newer',anchor:'2026-11-27'}).date,'2026-12-07');
  assert.equal(choose(cart,{move:'older',anchor:'2026-12-07'}).date,'2026-11-27');
  assert.equal(choose(cart,{move:'newer',anchor:'2026-11-27',range:'2026-11'}),null);
  const noisy=[row('12-21',[28],allLegs),row('11-05',[28],allLegs),row('11-31',[28],allLegs),...rows,...rows];
  assert.deepEqual(choose(cart,{rows:noisy.reverse()}),choose(cart));
  assert.equal(choose(cart,{range:'2026-13'}),null);
  assert.equal(choose(cart,{uid:0}),null);
});

test('자리수가 다른 카트와 번호 정정, 날짜를 잊은 후속 대화, 다른 회원은 분리',()=>{
  const {ask}=fixture();
  assert.equal(cartIn('128번말고028번'), '28');
  assert.equal(cartIn('카트128번'), '128');
  assert.equal(cartIn('카트2026-12-17'), '');
  assert.equal(cartIn('카트12345번'), '');
  const first=ask('내가 28번 카트를 탄 적이 있는데 그때 저장한 사진을 보여줘');
  assert.equal(first.context.period,'2026-12-17');
  assert.equal(ask('언제 탄지 기억이 안 나.',first).context.cart,'28');
  const changed=ask('그럼 128번은?',first);
  assert.equal(changed.context.period,'2026-12-07');
  assert.ok(changed.photos.every(p=>p.slot===1));
  assert.ok(ask('그중 28번만',changed).photos.every(p=>p.slot===2));
  assert.ok(!ask('그 전 거',changed,77).photos);
});

test('명시한 날짜에 다른 날 사진을 대체하지 않고 잘못된 파일은 집계하지 않음',()=>{
  const {ask,choose,rows,deps}=fixture();
  const missing=ask('12월 19일 28번 카트 사진');
  assert.equal(missing.context.period,'2026-12-19');
  assert.ok(!missing.photos);
  assert.equal(dayGallery({deps,uid,now,period:'2026-12-19',...cart}).photos.length,0);
  const wrong=row('12-20',[28],['exit']);
  wrong.photos.intake=['../bad.jpg','cart_2026-12-19_intake_0.jpg',...wrong.photos.exit];
  assert.equal(choose({...cart,sides:{cart:'before'}},{rows:[wrong,...rows]}).date,'2026-12-17');
  assert.equal(choose(cart,{rows:[wrong,...rows],compare:true}).date,'2026-12-10');
});

test('날짜 이동과 전후 구간, 목록 순서와 카트 번호를 구분',()=>{
  const {ask}=fixture();
  assert.equal(photoOrdinal('그중에 두 번째'),2);
  assert.equal(photoOrdinal('12번째 보여줘'),12);
  assert.equal(photoOrdinal('28번 카트'),0);
  assert.equal(cartIn('카트2번째'), '');
  const first=ask('11월 27일 28번 카트 사진');
  const older=ask('그 전 사진',first);
  assert.equal(older.context.period,'2026-11-26');
  assert.equal(older.photos.length,2);
  assert.equal(ask('이후 기록',older).photos.length,2);
  const before=ask('라운드 전 사진만',older);
  const later=ask('이후 기록',before);
  assert.equal(later.context.period,'2026-11-27');
  assert.equal(later.context.side,'before');
  assert.equal(later.photos.length,1);
  assert.equal(ask('그 전 사진',later).context.side,'before');
  assert.notEqual(ask('최근 3일간 카트 사진').context.period,'2026-12-03');
});
