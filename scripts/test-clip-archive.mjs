import assert from 'node:assert/strict';
import {videoDesk, archiveBatch, playable,channelPictures} from '../src/video-briefs.mjs';
const ch='UCDfXh91L46ycYR2zZbjz2Nw',now=Date.now(),id=n=>'V'+String(n).padStart(10,'0');
const pic=(id,url)=>({id,snippet:{thumbnails:{default:{url}}}});
const good='https://yt3.ggpht.com/demo';
assert.deepEqual(await channelPictures([{channel:ch},{channel:ch}],async(name,params)=>{
  assert.equal(name,'channels');assert.equal(params.id,ch);
  return {items:[pic(ch,good),pic('other',good),pic(ch,'https://yt3.ggpht.com.invalid/demo')]};
}),{[ch]:good});
const video=n=>({id:id(n),snippet:{channelId:ch,channelTitle:'캐디데이',title:'골프 라운드 기록 '+n,
  publishedAt:new Date(now-3600000).toISOString(),liveBroadcastContent:'none'},
  contentDetails:{duration:'PT8M'},status:{privacyStatus:'public',embeddable:true,uploadStatus:'processed'}});
const rows=Array.from({length:13},(_,i)=>video(i));
rows[0].status.embeddable=false;
rows[1].contentDetails.regionRestriction={blocked:['KR']};
rows[2].status.privacyStatus='private';
rows[3].snippet.liveBroadcastContent='upcoming';
rows[4].contentDetails.contentRating={ytRating:'ytAgeRestricted'};
assert.ok(rows.slice(0,5).every(v=>!playable(v)));
rows[5].snippet.channelId='other';
rows[6].snippet.title='골프 특가 할인';
rows[7].contentDetails.duration='PT30S';
rows[8].contentDetails.duration='PT1M';
rows[11].snippet.title=rows[10].snippet.title;
let calls=0;
const api=async(name,params)=>{
  calls++;
  if(name==='channels')return {items:[{id:ch,contentDetails:{relatedPlaylists:{uploads:'PL'}}}]};
  if(name==='playlistItems')return {items:rows.map(v=>({contentDetails:{videoId:v.id}}))};
  return {items:rows.filter(v=>params.id.split(',').includes(v.id))};
};
let state={posts:[],deleted:[id(9)]};
const items=await archiveBatch({api,now,state,target:500,feeds:[ch],formats:new Map([[id(8),true]])});
assert.deepEqual(items.map(v=>v.id),[id(8),id(10),id(12)]);
assert.equal(items[0].short,true);
assert.equal((await archiveBatch({api,now,state,target:1,feeds:[ch]})).length,1);
let idle=true;
const desk=videoDesk({read:()=>state,save:(_,s)=>state=s,idle:()=>idle,clock:()=>now,request:async()=>({status:404})});
let deleted=false;
await desk.fill(async(...args)=>{
  if(!deleted){deleted=true;state.deleted.push(id(10));}
  return api(...args);
});
assert.deepEqual(desk.list().videos.map(x=>x.id),[id(12)]);
const individual='UC'+'a'.repeat(22);
const curated=videoDesk({read:()=>({posts:[{...items[0],channel:individual,fieldStory:true}],deleted:[]}),clock:()=>now});
assert.equal(curated.list().videos[0].fieldStory,true);
assert.equal(curated.list().videos[0].channel,individual);
assert.deepEqual(curated.creatorIds(),[individual]);
const before=calls;
await desk.fill(api);
assert.equal(calls,before);
idle=false;state.archiveAttempt=0;
await desk.fill(api);
assert.equal(calls,before);
console.log('Archive checks passed: format, availability, restricted regions, duplicates, deletions, target, cooldown and idle');

// A full day of rotation should cover the field channels without fetching them all on every poll.
const sources=new Set(), field='UCVgoUSIOMvpP8tMXISNMcIw';
let time=now, catalog={posts:[],deleted:[]};
const rotation=videoDesk({read:()=>structuredClone(catalog),save:(_,s)=>catalog=s,
  clock:()=>time,idle:()=>true,request:async url=>{
    sources.add(new URL(url).searchParams.get('channel_id'));
    return {status:200,value:'<feed></feed>'};
  }});
for(let i=0;i<12;i++){
  await rotation.tick();
  time+=7200000;
}
assert(sources.has(field)&&sources.size>=100);
const profiles=[...sources].map(channel=>({channel}));
const sizes=[];
await channelPictures(profiles,async(name,params)=>{
  sizes.push(params.id.split(',').length);
  return {items:[]};
});
assert(sizes.every(n=>n<=50)&&sizes.reduce((a,b)=>a+b,0)===sources.size);
const daily=[{...video(25),snippet:{...video(25).snippet,channelId:field,title:'오늘의 데일리 메이크업',description:'저는 골프장 캐디입니다'}},
  {...video(26),snippet:{...video(26).snippet,channelId:field,title:'골프장 캐디의 출근 브이로그'}}];
const personal=await archiveBatch({state:{posts:[],deleted:[]},target:2,now,feeds:[field],api:async(name)=>{
  if(name==='channels')return {items:[{id:field,contentDetails:{relatedPlaylists:{uploads:'PL'}}}]};
  if(name==='playlistItems')return {items:daily.map(v=>({contentDetails:{videoId:v.id}}))};
  return {items:daily};
}});
assert.deepEqual(personal.map(v=>v.id),[id(26)]);
console.log('Field channels passed: rotation, channel pictures and unrelated personal uploads',sources.size);
