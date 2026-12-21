// Photo examples from didi-kb. No stored user data or network needed.
import assert from 'node:assert/strict';
import test from 'node:test';
import { didiChat } from '../src/didi.mjs';
import { cartIn, resolvePhotoMonth } from '../src/didi-photos.mjs';

const day=n=>'2026-12-'+String(n).padStart(2,'0');
const photoRow=(n,numbers,legs)=>({
  date:day(n),carts:numbers.map(no=>({no})),
  photos:Object.fromEntries(legs.map(k=>[k,['cart_'+day(n)+'_'+k.replace('#','-')+'_1.jpg']]))
});
const carts=['intake','exit'];
const archive=[
  photoRow(22,['123'],[...carts,'club_pre']),
  photoRow(21,['503','807'],[...carts,'intake#2','exit#2']),
  photoRow(20,['123'],[...carts,'club_pre','club_post']),
  photoRow(17,['0123'],carts),
  photoRow(14,['123'],carts),
  photoRow(12,['0123'],['exit']),
  photoRow(10,['0123'],[])
];
function fixture(rows=archive,understand) {
  const uid=67,reads=[];
  const handle=didiChat({
    now:()=>Date.parse('2026-12-22T00:10:00+09:00'),retainDays:()=>45,
    cartcheck:{photoHistory:(member,start,end)=>{
      reads.push({member,start,end});
      return member===uid?rows.filter(r=>r.date>=start&&r.date<=end):[];
    }},
    rounds:()=>({rounds:{first:{teeTime:'07:45',part:1}}}),understand
  },async()=>null);
  const ask=async(question,previous)=>{
    let result;
    await handle({user:{id:uid,status:'active'},is:()=>true,get:()=>null,body:{question,context:previous?.context}},
      {set(){},sendStatus(code){result=code;},json(r){result=r;}});
    assert.equal(typeof result,'object',question);
    assert.doesNotMatch(result.answer,/\p{Extended_Pictographic}/u);
    for(const {member,end} of reads){assert.equal(member,uid);assert.equal(end,day(22));}
    for(const p of result.photos||[]) {
      const record=rows.find(row=>row.date===result.context.period);
      const leg=p.kind==='cart'?(p.side==='before'?'intake':'exit'):(p.side==='before'?'club_pre':'club_post');
      assert.ok(record.photos[leg+(p.slot===1?'':'#'+p.slot)]?.includes(p.file),p.file);
    }
    return result;
  };
  return {ask,reads};
}
for(const [scenario,lead] of [['새 대화',''],['자기소개 뒤','자기소개해줘'],['사진 조회 뒤','12월 20일 클럽 사진 보여줘']]){
  test(scenario+'에 사진을 챙긴다는 말의 뜻만 물으면 앨범을 열지 않는다',async()=>{
    for(const offline of [true,false]){
      const calls=[];
      const understand=Object.assign(async()=>{calls.push('classify');return ['카트','클럽','촬영물','전후대조'];},{
        plan:async()=>{
          calls.push('plan');
          return {operation:'read',period:'keep',days:'keep',count:0,pick:0,consecutive:false,tools:['carts','clubs','compare']};
        }
      });
      const {ask,reads}=fixture(archive,offline?undefined:understand);
      const previous=lead?await ask(lead):undefined;
      if(lead.includes('클럽'))assert.equal(previous.photos?.length,2);
      const before=reads.length;
      calls.length=0;
      const r=await ask('사진을 챙겨준다는 게 무슨 말이야?',previous);
      assert.equal(reads.length,before);
      assert.deepEqual(calls,[]);
      assert.equal(r.source,'local');
      assert.equal(r.context?.intent,'help');
      assert.match(r.answer,/카트/);
      assert.match(r.answer,/클럽/);
      assert.match(r.answer,/저장|보관|남긴|남겨|찍|등록|올린|올려|기록/);
      assert.match(r.answer,/찾|보여|비교|확인/);
      assert.ok(!r.photos&&!r.photoDates&&!r.groups&&!r.lookup&&!r.context.period);
      const requested=await ask('어제 카트 사진 보여줘',r);
      assert.ok(reads.length>before);
      assert.equal(requested.context.period,day(21));
      assert.equal(requested.photos?.length,4);
      assert.ok(requested.photos.every(p=>p.kind==='cart'));
    }
  });
}
test('사용 예시는 실행하지 않고 다음 턴의 날짜와 명시적 조회 지시로 사진을 연다',async()=>{
  const {ask,reads}=fixture();
  const help=await ask('사진을 챙겨준다는 게 무슨 말이야?');
  const example=await ask('그럼 예를 들어?',help);
  assert.match(example.answer,/비교/);
  assert.equal(reads.length,0);
  const yesterday=await ask('그럼 어제 거 보여줘',example);
  assert.equal(yesterday.context.period,day(21));
  assert.equal(yesterday.photos.length,4);
  const actual=await ask('무슨 말이야? 12월 20일 클럽 사진 보여줘',help);
  assert.equal(actual.context.period,day(20));
  assert.ok(actual.photos?.every(p=>p.kind==='club'));
});

test('c01·c02 네 자리 앞의 0을 보존하고 같은 카트의 운행일을 거슬러 찾기',async()=>{
  const {ask}=fixture();
  for(const q of ['0123카트','카트0123','0123번카트','0123호차'])assert.equal(cartIn(q),'0123');
  assert.equal(cartIn('2026-12-20카트'),'');
  const first=await ask('0123 카트 언제 탔지?');
  assert.equal(first.context.cart,'0123');
  assert.equal(first.context.period,day(17));
  assert.deepEqual(first.photoDates.map(d=>d.date),[day(17),day(12),day(10)]);
  assert.match(first.answer,/0123번/);
  assert.equal(first.photos.length,2);
  const earlier=await ask('그 전 거',first);
  assert.equal(earlier.context.cart,'0123');
  assert.equal(earlier.context.period,day(12));
  assert.equal(earlier.photos.length,1);
  const noPhoto=await ask('그 전 거',earlier);
  assert.equal(noPhoto.context.period,day(10));
  assert.match(noPhoto.answer,/0123번/);
  assert.ok(!noPhoto.photos);
  assert.equal((await ask('123 카트 언제 탔지?')).context.period,day(22));
  assert.equal((await ask('0123 카트 사진 보여줘')).context.period,day(17));
});
test('사진 필터를 점검 도구로 잘못 분류할 때 이전 날짜와 대상 유지',async()=>{
  const {ask}=fixture(archive,async()=>['장비점검']);
  const album=await ask('어제 카트 사진');
  for(const q of ['반납할 때 것만','그럼 반납 당시 찍은 사진으로','그중 인수할 때 찍어둔 거만']){
    const r=await ask(q,album);
    assert.equal(r.context.period,day(21),q);
    assert.equal(r.photos?.length,2,q);
    assert.ok(r.photos.every(p=>p.side===(q.includes('인수')?'before':'after')),q);
    assert.doesNotMatch(r.answer,/점검/);
  }
});
test('c03·c07 자정이 지나도 어제 근무한 날의 반납 사진만',async()=>{
  const {ask}=fixture();
  const yesterday=await ask('어제 카트 사진');
  assert.equal(yesterday.photos.length,4);
  for(const r of [await ask('반납할 때 것만',yesterday),await ask('3부 끝나고 찍은 어제 반납 사진')]) {
    assert.equal(r.context.period,day(21));
    assert.deepEqual(r.photos.map(p=>[p.kind,p.slot,p.side]),[['cart',1,'after'],['cart',2,'after']]);
    assert.doesNotMatch(r.answer,/3부 카트/);
  }
  assert.ok(!(await ask('어제 2부 카트 사진')).photos);
});
test('c04 보관 기간을 지난 자료에는 대체 사진을 붙이지 않음',async()=>{
  const {ask}=fixture();
  for(const q of ['두 달 전 카트 사진 보여줘','2개월 전 클럽 전후 비교']) {
    const r=await ask(q);
    assert.match(r.answer,/45일.*보관 기간이 지났/);
    assert.ok(!r.photos&&!r.photoDates);
  }
  assert.equal(resolvePhotoMonth('한달전카트사진','2028-03-31'),'2028-02-29카트사진');
});
test('c05 두 번째 카트는 두 번째 날짜와 다름. 날짜 미상은 먼저 확인',async()=>{
  const {ask,reads}=fixture();
  const q='그날 카트 바꿨는데 두 번째 카트 사진';
  const missing=await ask(q);
  assert.ok(missing.uncertain&&!missing.photos);
  assert.match(missing.answer,/어느 날/);
  assert.equal(reads.length,0);
  const previous=await ask('12월 21일 카트 사진');
  for(const r of [await ask('어제',missing),await ask(q,previous),await ask('어제 2번째 카트 사진')]) {
    assert.equal(r.context.period,day(21));
    assert.equal(r.context.cartSlot,2);
    assert.equal(r.photos.length,2);
    assert.ok(r.photos.every(p=>p.slot===2 && p.label.includes('807')));
    const after=await ask('반납 사진만',r);
    assert.equal(after.photos.length,1);
    assert.equal(after.photos[0].slot,2);
  }
  assert.ok(!(await ask('오늘 두 번째 카트 사진')).photos);
});
test('c06 날짜가 없으면 최근의 온전한 클럽 전후 사진을 선택. 부분 자료에는 실제 장수만 표시',async()=>{
  const q='클럽 전후 비교해줘';
  const {ask}=fixture();
  const pair=await ask(q);
  assert.equal(pair.context.period,day(20));
  assert.deepEqual(pair.photos.map(p=>[p.kind,p.side]),[['club','before'],['club','after']]);
  for(const r of [await ask('오늘 '+q),await fixture(archive.slice(0,2)).ask(q)]) {
    assert.equal(r.context.period,day(22));
    assert.equal(r.photos.length,1);
    assert.deepEqual(r.groups.map(g=>[g.kind,g.count]),[['club',1],['club',0]]);
    assert.match(r.answer,/후 사진은 없어요/);
  }
  assert.ok(!(await fixture([]).ask(q)).photos);
});
test('q02 어떤 카트인지 모르면 무료 한도 소진 여부와 관계없이 먼저 확인',async()=>{
  const {ask,reads}=fixture(archive,async()=>['차량번호','카트','촬영물']);
  const result=await ask('그 카트 담에 탄 날 언제였는지 기억나?');
  assert.equal(reads.length,0);
  assert.ok(result.uncertain&&!result.context?.period&&!result.context?.cart&&!result.photos);
  const next=result.followups.find(f=>/카트 번호/.test(f.label));
  assert.ok(next);
  assert.match((await ask(next.question,result)).answer,/123번/);
});
