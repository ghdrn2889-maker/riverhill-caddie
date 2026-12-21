// Deliberately bias the proposed plan toward the broadest possible gallery.
// Neither a model vote nor the existence of a better pair may trump the request.
import test from 'node:test';
import assert from 'node:assert/strict';
import { didiChat } from '../src/didi.mjs';
import { executeRequest } from '../src/didi-plan.mjs';
import { didiTools } from '../src/didi-tools.mjs';

const uid=55, now=Date.parse('2026-12-21T14:00:00+09:00');
const album=(date,no,legs)=>({date,carts:[{no}],clubN:1,
  photos:Object.fromEntries(legs.map(k=>[k,['cart_'+date+'_'+k+'_1.jpg']]))});
const records=[
  album('2026-12-10','57',['intake','exit','club_pre','club_post']),
  album('2026-12-14','57',['exit']),
  album('2026-12-17','57',['intake']),
  album('2026-12-20','81',['intake','exit','club_pre','club_post'])
];
const deps={now:()=>now,retainDays:()=>45,rounds:()=>null,
  cartcheck:{photoHistory:id=>id===uid?records:[]}};
const selected={readers:['gallery'],subjects:['cart','club'],compare:true};
const planned=(question,context)=>executeRequest({deps,uid,now,question,context,selected});
const archive=(question,context)=>didiTools(deps,uid,question,context,now);
function verify(r,period,expected,q) {
  assert.equal(r.context.period,period,q);
  assert.deepEqual(r.photos?.map(p=>p.kind+'/'+p.side),expected,q);
  assert.ok(r.photos.every(p=>p.file.startsWith('cart_'+period+'_')),q);
}

test('날짜가 없을 때 요청한 구간이 있는 가장 최근 날을 재조회',async()=>{
  const handle=didiChat({...deps,understand:async()=>['카트','촬영물','전후대조']},async()=>null);
  for(const [phase,period,side] of [['반납할 때','2026-12-14','after'],['인수할 때','2026-12-17','before']]) {
    const q='57호 카트 '+phase+' 찍어 둔 사진 찾고 있어. 날짜는 생각 안 나.';
    let reply;
    await handle({user:{id:uid,status:'active'},is:()=>true,get:()=>null,body:{question:q}},
      {set(){},sendStatus(n){assert.fail(String(n))},json(value){reply=value}});
    for(const r of [reply,archive(q),await planned(q)]) {
      verify(r,period,['cart/'+side],q);
      assert.ok(!r.context.compare);
    }
  }
  const q='57호 카트 전후 사진 비교';
  const pair=await planned(q);
  verify(pair,'2026-12-10',['cart/before','cart/after'],q);
  assert.equal(pair.context.compare,true);
});

test('구간과 사진 장수는 별개이며 모델이 지정 구간을 넓히지 않음',async()=>{
  for(const [subject,kind] of [['카트','cart'],['클럽','club'],['골프채','club']]) {
    for(const [scope,sides] of [
      ['라운드 전 사진만 볼 수 있을까요?',['before']],['라운딩 후 사진 전부',['after']],
      ['라운드 전 사진 말고 후 사진',['after']],['전후 사진',['before','after']],
      ['오전 사진',['before','after']],['오후 사진',['before','after']],['사진',['before','after']]
    ]) {
      const q='12월 10일 '+subject+' '+scope;
      for(const r of [archive(q),await planned(q)]) {
        verify(r,'2026-12-10',sides.map(side=>kind+'/'+side),q);
        if(sides.length===1)assert.ok(!r.context.compare,q);
      }
    }
  }
});

test('카트·클럽마다 지정한 구간을 그대로 유지하고 새 비교 요청에만 확장',async()=>{
  const q='12월 10일 카트 전 사진과 클럽 후 사진만';
  const split=await planned(q);
  verify(split,'2026-12-10',['cart/before','club/after'],q);
  assert.equal(split.context.compare,false);
  const next=await planned('그날 골프채 전후 사진을 나란히 비교해 줘',split.context);
  verify(next,'2026-12-10',['club/before','club/after'],'전후 비교');
  assert.equal(next.context.compare,true);
});

test('명시한 날짜에 요청 구간이 없으면 다른 구간이나 날짜로 대체하지 않음',async()=>{
  const q='12월 17일에 찍은 카트 반납 사진';
  for(const r of [archive(q),await planned(q)]) {
    assert.equal(r.context.period,'2026-12-17');
    assert.ok(r.uncertain&&!r.photos?.length);
  }
});
