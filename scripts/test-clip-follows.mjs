import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {DatabaseSync} from 'node:sqlite';
import {clipFollows} from '../src/clip-follows.mjs';
import {videoDesk} from '../src/video-briefs.mjs';
const db=new DatabaseSync(':memory:');
db.exec('PRAGMA foreign_keys=ON;CREATE TABLE users(id INTEGER PRIMARY KEY);INSERT INTO users VALUES(1),(2);');
const feeds=clipFollows(()=>db);
const user={id:1,role:'member',status:'active'},other={...user,id:2};
const channel='UCRC4xXYG7cBo4AhG-rZzpnQ',id='Abc1234_567';
let handle,visible=[{channel,id,by:'옛 이름'}];
let likeHandler;
feeds.register({post:(path,auth,fn)=>{
  if(path==='/api/news/clip-follow')handle=fn;
  if(path==='/api/news/clip-like')likeHandler=fn;
}},()=>{},()=>visible);
const res={set(){},sendStatus:n=>n,json:x=>x,status(){return this;}};
const follow=(who,yes=true,ch=channel,site='same-origin')=>handle({user:who,body:{channel:ch,follow:yes,user_id:2},is:()=>true,headers:{'sec-fetch-site':site}},res);
assert.equal(follow(user,true,channel,'cross-site'),403);
assert.equal(follow({...user,status:'pending'}),403);assert.equal(follow({...user,role:'tester'}),403);
assert.equal(follow(user,true,'bad'),400);assert.equal(follow(user,true,'UC'+'x'.repeat(22)),404);
assert.deepEqual(follow(user).following,[channel]);
const like=(who,video=id,value=true,site='same-origin')=>likeHandler({
  user:who,body:{id:video,like:value,user_id:2},is:()=>true,headers:{'sec-fetch-site':site}
},res);
assert.equal(like({...user,status:'pending'}),403);
assert.equal(like(user,id,true,'cross-site'),403);
assert.equal(like(user,'x'),400);assert.equal(like(user,id,'false'),400);
const second='Xbc1234_567';
assert.equal(like(user,second),404);
visible.push({id:second});
assert.deepEqual(like(user).likes,[id]);assert.deepEqual(feeds.listLikes(other),[]);
assert.deepEqual(like(user,second).likes,[second,id]);
assert.deepEqual(like(user).likes,[second,id]);
assert.deepEqual(like(other).likes,[id]);
visible[0].by='새 이름';
assert.deepEqual(follow(user).following,[channel]);assert.deepEqual(feeds.list(other),[]);
visible=[];assert.deepEqual(follow(user,false).following,[]);
assert.deepEqual(like(user,id,false).likes,[second]);
assert.deepEqual(like(user,id,false).likes,[second]);
visible=[{channel,id}];follow(user);db.exec('DELETE FROM users WHERE id=1');assert.deepEqual(feeds.list(user),[]);
assert.deepEqual(feeds.listLikes(user),[]);assert.deepEqual(feeds.listLikes(other),[id]);
db.close();
const now=Date.now();
let state={posts:[{id,checked:now,by:'동명'},{id:'Zbc1234_567',checked:now,by:'동명'}],deleted:[]};
const desk=videoDesk({clock:()=>now,idle:()=>true,read:()=>structuredClone(state),save:(_,s)=>state=s});
await desk.resolveChannels(async()=>({ok:true,details:{[id]:{channel}}}));
assert.equal(desk.list().videos[0].channel,channel);
assert.equal(desk.list().videos[1].channel,undefined);
await desk.resolveChannels(async()=>{desk.remove('Zbc1234_567',true);return {ok:true,details:{Zbc1234_567:{channel}}};});
assert.equal(desk.list().videos.length,1);
const source=readFileSync(new URL('../public/news.js',import.meta.url),'utf8');
const events={addEventListener(){}},storage=new Map(),meState={user:{id:1},profile:{boardName:'김캐디'}};
let sample,ms=100;
function advance(seconds){for(let i=0;i<seconds*2;i++){ms+=500;sample();}}
const api=vm.runInNewContext(source.replace(/\}\)\(\);\s*$/, `
 return {rank:personalizedOrder,init:(id,list,subs,likes=[])=>{owner=id;prefs={shorts:new Set(),wide:new Set()};data={videos:list,clipFollowing:subs,clipLikes:likes};openClipMemory();},
  story:caddieStory,mute:channel=>prefs.channelMuted=new Set([channel]),
  memory:()=>clipMemory,save:saveClipMemory,home:()=>{view={page:'clip'};plazaOrder=new Map();return clips();},
  stable:()=>clips(),queue:id=>queue(id,true).list,filter:id=>{view.filter='following';view.channel=id;return libraryVideos();},
  star:id=>prefs.wide.add(id),bind:(id,player)=>{view={page:'play',id};observePlay(clipSession={frame:{isConnected:true},player});},
  identity:memberIdentity,mix:subscriptionMix,next:id=>view.id=id};
})();`),{window:events,document:events,meState,performance:{now:()=>ms},URL,setInterval:cb=>{sample=cb;return 1;},
 localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}});
const groups=[[0,1,1,2,3,2,3,3,0,0,0,4,0,4,0,4,0,0,5,0,0,5,0,0,5,0,2,0,5,2,2,2,5,2,5,1],
 [0,1,2,1,3,3,1,3,1,3,3,1,3,1,4,3,1,4,3,1,4,2,1,2,2,2,2,5]];
const ch=i=>'UC'+String(i).padStart(22,'0');
const list=groups.flatMap((g,k)=>g.map((c,i)=>({id:String(i+100*k).padStart(11,'0'),by:'동명',channel:ch(c),short:!k,title:'뉴스',published:now-20*864e5})));
const empty=()=>({enabled:true,played:new Map(),liked:new Map(),served:new Map()});
const mixed=api.mix(list);
assert.deepEqual([...mixed.wide],list.filter(v=>!v.short));
assert.equal(new Set(mixed.shorts.slice(0,6).map(v=>v.channel)).size,6);
assert.deepEqual(new Set(mixed.shorts),new Set(list.filter(v=>v.short)));
assert.equal(mixed.shorts.length+mixed.wide.length,list.length);
api.init(1,list,[ch(0)]);
assert.equal(api.home()[0].channel,ch(0));
assert.equal(api.filter(ch(0)).length,15);
assert.equal(api.filter(ch(1)).length,0);
const seed=api.memory();seed.enabled=true;seed.played.set(list[0].id,now);seed.resumeShort=[list[0].id,now];api.save();
api.init(2,list,[]);assert.equal(api.memory().played.size,0);assert.equal(api.memory().enabled,true);
assert.equal(api.identity().name,'마이페이지');
assert.equal(api.memory().resumeShort,undefined);
api.init(1,list,[ch(0)]);assert.equal(api.memory().played.size,1);
assert.equal(api.identity().name,'김캐디');
meState.profile={displayName:'<홍구>',avatarUrl:'//third-party.invalid/a.png'};
assert.ok(!api.identity().name.includes('<')&&!api.identity().face.includes('<img'));
meState.profile.avatarUrl='/api/profile/avatar/1.png';
assert.ok(api.identity().face.includes('src="/api/profile/avatar/1.png"'));
assert.ok(![...storage.values()].some(value=>value.includes('홍구')||value.includes('김캐디')));
assert.equal(api.memory().resumeShort[0],list[0].id);
api.memory().resumeShort=[list[1].id,now-29*864e5];api.save();api.init(1,list,[ch(0)]);
assert.equal(api.memory().resumeShort,undefined);
const stable=api.home();assert.equal(stable.at(35).id,list[0].id);
assert.deepEqual(api.stable(),stable);
for(const following of [[],[ch(0)],[ch(5)]]){
  const memory=empty(),seen=new Set();
  for(let i=0;i<5;i++){
    const ordered=api.rank(list,memory,following);
    assert.equal(new Set(ordered.map(v=>v.id)).size,list.length);
    const front=[...ordered.filter(v=>v.short).slice(0,4),...ordered.filter(v=>!v.short).slice(0,3)];
    for(const v of front){assert.ok(!seen.has(v.id));seen.add(v.id);memory.served.set(v.id,now+i);}
    memory.played.set(front[0].id,now+i);
  }
  assert.equal(seen.size,35);
}
assert.equal(api.rank([],empty(),[]).length,0);
const balanced=Array.from({length:40},(_,i)=>({id:String(i).padStart(11,'0'),channel:ch(i),
  title:i%4===1?'퍼트 연습':'뉴스',published:i%4===2?now:now-30*864e5,short:false}));
const picks=[balanced[0],balanced[1],{...balanced[3],channel:balanced[5].channel},balanced[5]];
const fixed=()=>api.rank(picks,empty(),[],()=>0,now);
api.init(3,picks,[],[balanced[5].id]);
assert.equal(fixed()[0],picks[2]); // Same channel, including when the channel isn't followed.
assert.equal(fixed()[1],picks[1]); // Same topic.
assert.equal(fixed().at(-1),picks[3]); // Don't immediately repeat the liked clip.
api.init(3,balanced,[]);
assert.equal(fixed()[0],picks[0]);
api.star(balanced[1].id);
const ranked=api.rank(balanced,empty(),balanced.filter((_,i)=>i%4===0).map(v=>v.channel));
assert.deepEqual([0,1,2,3].map(i=>ranked.slice(0,10).filter(v=>Number(v.id)%4===i).length),[4,3,2,1]);
assert.equal(api.rank(list.slice(0,1),empty(),[]).length,1);
const many=Array.from({length:500},(_,i)=>({...list[i%64],id:String(i).padStart(11,'0')}));
assert.equal(new Set(api.rank(many,empty(),[ch(1)]).map(v=>v.id)).size,500);
for(const title of ['노캐디 골프장 하루 체험','골프 매너와 조인 에티켓','보이스캐디 사용법','캐디백 고르기',
  '캐디님이 조용해진 백돌이들의 티샷 현실','스윙 연습 #캐디브이로그','캐디가 알려주는 드라이버 비거리 늘리기'])
  assert.equal(api.story({title,by:'프로캐디'}),false,title);
assert.equal(api.story({title:'오늘도 스페어 출근',by:'캐디일기'}),true);
assert.equal(api.story({title:'신입 캐디 실무와 백대기',by:'새 채널'}),true);
// 레슨을 좋아하고 구독해도 캐디 이야기를 발견할 수 있어야 한다.
const catalog=[true,false].flatMap((short,k)=>Array.from({length:82},(_,i)=>({
  short,id:String(2000+k*100+i).padStart(11,'0'),channel:ch(i%15),by:'채널'+i,
  title:i<36?'캐디의 하루와 근무 일지':'드라이버 스윙 레슨',published:now-i*86400000
})));
const subs=[ch(12),ch(13),ch(14)],prior=empty();
api.init(8,catalog,subs,[catalog[42].id]);api.mute(ch(0));
prior.played.set(catalog[1].id,now);
const feed=api.rank(catalog,prior,subs,()=>.3,now).filter(v=>v.channel!==ch(0));
const groupsByType=[true,false].map(short=>feed.filter(v=>v.short===short));
for(const front of [...groupsByType.map(g=>g.slice(0,10)),groupsByType[0].slice(0,7).concat(groupsByType[1].slice(0,3))]){
  const field=front.filter(v=>v.title.startsWith('캐디'));
  assert.ok(field.length>=5&&field.length<=6);
  assert.equal(new Set(field.map(v=>v.channel)).size,field.length);
  assert.ok(!front.some(v=>v.id===catalog[1].id));
  assert.ok(front.some(v=>subs.includes(v.channel)));
}
const sparse=catalog.slice(10,32);
assert.ok(api.story({title:'티샷부터 세컨 준비까지',fieldStory:true}));
for(const [fresh,expected] of [[30,6],[29,4],[10,4],[9,2],[2,2],[1,1],[0,0]]){
  const m=empty();
  api.init(12,catalog,[]);
  for(const short of [true,false]){
    const candidates=catalog.filter(v=>v.short===short&&api.story(v));
    for(const [i,v] of candidates.slice(fresh).entries())(i%2?m.served:m.played).set(v.id,now);
  }
  const order=api.rank(catalog,m,[],()=>0.25,now);
  for(const short of [true,false]){
    const first=order.filter(v=>v.short===short).slice(0,10);
    assert.equal(first.filter(api.story).length,expected);
    assert.ok(first.every(v=>!m.played.has(v.id)&&!m.served.has(v.id)));
  }
}
api.init(13,many.concat(catalog),[]);
for(const v of many)api.memory().served.set(v.id,now);
api.home();
api.init(13,many.concat(catalog),[]);
assert.ok(api.memory().served.size>500);
api.memory().paused=true;
const snapshot=[...api.memory().served];
api.home();assert.deepEqual([...api.memory().served],snapshot);
assert.equal(new Set(api.rank(sparse,empty(),[]).map(v=>v.id)).size,sparse.length);
api.init(4,list,[]);
let active=list[0].id,playing=1;
const player={getVideoUrl:()=>'https://www.youtube.com/watch?v='+active,getDuration:()=>60,getCurrentTime:()=>13,getPlayerState:()=>playing};
api.bind(active,player);
assert.equal(typeof sample,'function');
const memory=api.memory();
events.hidden=true;advance(10);events.hidden=false;playing=2;advance(10);playing=1;
advance(2);assert.equal(memory.played.size,0);
advance(1);assert.ok(memory.played.has(active));assert.equal(memory.liked.size,0);
advance(10);assert.ok(memory.liked.has(active));
api.next(list[36].id);advance(10);active=list[36].id;advance(8);
assert.equal(memory.played.size,1);advance(1);assert.ok(memory.played.has(active));
advance(35);assert.ok(memory.liked.has(active));
assert.deepEqual([...memory.progress.get(active)],[13,60]);
assert.ok(!memory.progress.has(list[0].id));
memory.paused=true;api.save();
api.init(5,list,[]);assert.equal(api.memory().paused,false);assert.equal(api.memory().played.size,0);
assert.equal(api.memory().progress.size,0);
api.init(4,list,[]);assert.equal(api.memory().paused,true);
assert.deepEqual([...api.memory().progress.get(active)],[13,60]);
active=list[1].id;api.bind(active,player);advance(12);assert.ok(!api.memory().played.has(active));
api.memory().paused=false;advance(12);assert.ok(api.memory().played.has(active));
console.log('Clip follows passed: auth, isolation, idempotency, identity, FK deletion, backfill, sparse feeds, stable order, 5 distinct batches, 500-item synthetic feed.');
