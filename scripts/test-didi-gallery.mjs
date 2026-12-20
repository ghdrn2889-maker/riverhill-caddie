import assert from 'node:assert/strict';
import {dayGallery} from '../src/didi-gallery.mjs';

const period='2026-11-27', uid=57, now=Date.parse('2026-12-19T16:00:00Z');
const files=(leg,n)=>Array.from({length:n},(_,i)=>'cart_'+period+'_'+leg+'_123_'+i+'.jpg');
const day={date:period,carts:[{no:'027'}],photos:{
  club_post:files('club_post',7),intake:files('intake',6),
  club_pre:files('club_pre',5),exit:files('exit',6)
}};
let records=[{date:'2026-11-28',carts:[{no:'999'}]},day];
let rounds={first:{part:'2부',teeTime:'8:20'}};
let reads=0, journals=0;
const deps={
  retainDays:()=>45,
  cartcheck:{photoHistory(...args){
    reads++;
    assert.deepEqual(args,[uid,'2026-11-06','2026-12-20']);
    return records;
  }},
  rounds(...args){
    journals++;
    assert.deepEqual(args,[period,uid]);
    return {rounds};
  }
};
const ask=opts=>dayGallery({deps,uid,now,period,numbers:true,subjects:['club','cart'],...opts});
const full=ask();
assert.equal(full.uncertain,false);
assert.equal(full.photos.length,24);
assert.match(full.answer,/27번 카트를 타셨어요/);
assert.match(full.answer,/2부 클럽은 라운드 전 5장, 후 7장/);
assert.match(full.answer,/24장/);
assert.deepEqual(full.groups.map(g=>[g.kind,g.slot,g.side,g.count]),[
  ['cart',1,'before',6],['cart',1,'after',6],['club',1,'before',5],['club',1,'after',7]
]);
assert.deepEqual(full.photos.map(p=>p.file),[...day.photos.intake,...day.photos.exit,...day.photos.club_pre,...day.photos.club_post]);
assert.equal(ask({subjects:[]}).photos.length,0);
assert.equal(journals,1);
assert.equal(ask({subjects:['club'],numbers:false}).answer.includes('카트'),false);
assert.match(ask({deps:{...deps,danbuPartOn:()=>2}}).answer,/단부제 클럽/);
const before=reads;
for(const bad of [{uid:undefined},{uid:0},{uid:'57'},{period:'2026-12-21'},{period:'2026-11-05'},
  {period:'2026-11-31'},{period:'2026-11'}, {cart:'../'}, {sides:{cart:'bogus'}}, {part:5}, {subjects:['other']}]) {
  assert.equal(ask(bad).uncertain,true);
}
assert.equal(reads,before);

records=[{date:period,carts:[{no:27}]}];
const empty=ask();
assert.equal(empty.uncertain,true);
assert.match(empty.answer,/27번/);
assert.deepEqual(empty.groups.map(g=>g.count),[0,0,0,0]);
assert.equal(ask({subjects:[]}).uncertain,false);
records=[{date:period,photos:{intake:files('intake',1)[0]}}];
assert.equal(ask().photos.length,1);
assert.match(ask().answer,/카트 번호 기록이 없어요/);
records=[{date:period,carts:[{no:12},{no:'27'}],photos:{
  intake:files('intake',1), 'intake#2':files('intake-3',2), 'exit#2':files('exit-2',1),
  club_pre:files('club_pre',1), 'club_post#2':files('club_post-2',3),
}}];
rounds={late:{part:3,teeTime:'12:40'},first:{part:2,teeTime:'7:15'}};
const filtered=ask({cart:'27',part:'2',sides:{club:'before',cart:'after'}});
assert.deepEqual(filtered.groups.map(g=>[g.kind,g.slot,g.count]),[['cart',2,1],['club',1,1]]);
assert.match(filtered.groups[1].label,/2부 클럽/);
assert.doesNotMatch(filtered.groups[1].label,/27번/);
assert.equal(ask({cart:'27',part:'3'}).photos.length,6);
assert.deepEqual(ask().groups.map(g=>g.count),[1,0,2,1,1,0,0,3]);
rounds.late.teeTime='07:15';
assert.deepEqual(ask({cart:'27',part:'2'}).photos.map(p=>p.kind),['cart','cart','cart']);
assert.match(ask().groups[4].label,/1번 칸/);

const valid=files('intake',1)[0];
records=[{date:period,carts:[{no:'<invalid>'}],photos:{intake:[valid,valid,null,{},'../'+valid,
  valid.replace(period,'2026-11-26'),valid.replace('intake','exit'),valid+'.exe','data:image/png',
  'cart_'+period+'_intake_../file.jpg'], 'intake#7':files('intake',2)}}];
assert.deepEqual(ask().photos.map(p=>p.file),[valid]);
assert.doesNotMatch(ask().answer,/invalid/);
records=[];
assert.equal(ask().photos.length,0);
console.log('Didi day gallery OK');
