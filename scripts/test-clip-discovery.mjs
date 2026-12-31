import assert from 'node:assert/strict';
import {videoDesk,parseFeed,channelPictures} from '../src/video-briefs.mjs';

const day=86400000,channel='UC'+'c'.repeat(22),other='UC'+'x'.repeat(22),by='필드 일상';
const first='신입 캐디의 첫 출근 브이로그',second='골프장 캐디 백대기와 퇴근 일상';
const profile='캐디로 근무하며 제주 골프장 일상을 담습니다.';
let now=Date.parse('2026-12-31T09:00:00+09:00');
function clip(n,title,ch=channel){
  return {id:'V'+String(n).padStart(10,'0'),
    snippet:{title,channelTitle:by,channelId:ch,description:'캐디 이야기',publishedAt:new Date(now-day).toISOString(),liveBroadcastContent:'none'},
    status:{privacyStatus:'public',embeddable:true,uploadStatus:'processed'},contentDetails:{duration:n%2?'PT30S':'PT10M'}};
}
const feed=v=>'<feed>'+v.map(({id,snippet:s})=>'<entry><yt:videoId>'+id+'</yt:videoId><yt:channelId>'+s.channelId+
  '</yt:channelId><published>'+s.publishedAt+'</published><title>'+s.title+'</title><author><name>'+by+
  '</name></author><link rel="alternate" href="https://www.youtube.com/'+(id.endsWith('1')?'shorts/':'watch?v=')+id+'"/></entry>').join('')+'</feed>';
function run({bio=profile,rows=[clip(1,first)],result=rows,apiRows=rows,request,fail=false}={}){
  let db={posts:[],deleted:[]},idle=true;
  const calls=[];
  const options={idle:()=>idle,clock:()=>now,read:()=>structuredClone(db),save:(_,data)=>{db=structuredClone(data);},
    request:request||asyncFeed};
  async function asyncFeed(){return {status:200,value:feed(rows)};}
  const api=async(name,p)=>{
    calls.push(name);
    if(fail)throw Error('quota');
    if(name==='search')return {items:result.map(v=>({snippet:v.snippet}))};
    if(name==='channels')return {items:[{id:channel,snippet:{title:by,description:bio},statistics:{subscriberCount:1}}]};
    assert.equal(name,'videos');
    return {items:apiRows.filter(v=>p.id.split(',').includes(v.id))};
  };
  const desk=videoDesk(options);
  return {desk,calls,api,get db(){return db;},options,pause:()=>{idle=false;}};
}
const solo=run();
assert.equal(parseFeed(feed([clip(1,first)]),channel,now).length,0);
await Promise.all([solo.desk.discover(solo.api),solo.desk.discover(solo.api)]);
assert.equal(solo.calls.filter(x=>x==='search').length,1);
const video=solo.desk.list().videos[0];
assert.equal(video.short,true);assert.equal(video.channel,channel);
assert.equal(solo.desk.list().videoStatus,undefined);
assert(!JSON.stringify(solo.db).includes(profile));
const restarted=videoDesk(solo.options);
await restarted.discover(solo.api);
assert.equal(solo.calls.filter(x=>x==='search').length,1);
assert.equal(restarted.list().videos[0].channel,channel);
const url='https://yt3.ggpht.com/demo';
const pictures=await channelPictures([video],async()=>({items:[{id:channel,snippet:{thumbnails:{default:{url}}}}]}),restarted.creatorIds());
assert.equal(pictures[channel],url);
restarted.remove(video.id,true);
now+=day;
await restarted.discover(solo.api);
assert.equal(restarted.list().videos.length,0);
const update=run({rows:[clip(2,second)],result:[]});
update.options.read=solo.options.read;update.options.save=solo.options.save;
now+=day;
const next=videoDesk(update.options);
await next.discover(update.api);
assert.equal(next.list().videos[0].short,false);
const multi=run({bio:'',rows:[clip(1,first),clip(2,second)]});
await multi.desk.discover(multi.api);
assert.equal(multi.desk.list().videos.length,1);
const blocked=clip(1,first);blocked.contentDetails.regionRestriction={blocked:['KR']};
const disabled=clip(1,first);disabled.status.embeddable=false;
for(const test of [
  {bio:''},{bio:'',rows:[clip(1,first),clip(2,first+' #캐디')]},
  {rows:[clip(1,'신입 캐디 취업 모집 브이로그')]},{rows:[clip(1,'노캐디 라운딩 일상')]},
  {rows:[clip(1,'딸기 먹는 하루 #캐디브이로그')]},{rows:[clip(1,'골프장 캐디 브이로그 협찬')]},
  {rows:[clip(1,'내 출근 시간, 화면에서 바로 확인하세요 | 모두의CC 캐디 앱')]},
  {rows:[clip(1,'캐디일상툰')]},{bio:'캐디 근무 일상 가계부 어플 다운로드'},
  {bio:'',rows:[clip(1,'신입캐디 첫 실무교육'),clip(2,'신입캐디 엔터테인먼트에서 가능한 일')]},
  {bio:'캐디 일상으로 골프장 직원 모집'},{rows:[blocked]},{rows:[disabled]},
  {apiRows:[clip(1,first,other)]},{apiRows:[clip(1,'변경된 제목')]},
  {request:async()=>({status:200,value:feed([clip(1,first)]).replace('href=','unknown=')})}
]){
  const p=run(test);await p.desk.discover(p.api);assert.equal(p.desk.list().videos.length,0);assert.equal(p.desk.creatorIds().length,0);
}
const stopped=run();stopped.pause();await stopped.desk.discover(stopped.api);assert.equal(stopped.calls.length,0);
const interrupted=run();
await assert.rejects(interrupted.desk.discover(async(name,params)=>{
  const result=await interrupted.api(name,params);
  if(name==='videos')interrupted.pause();
  return result;
}),/판독 우선/);
assert.equal(interrupted.desk.list().videos.length,0);
const failed=run({fail:true});await assert.rejects(failed.desk.discover(failed.api),/quota/);
await failed.desk.discover(failed.api);assert.equal(failed.calls.length,1);
assert.equal(failed.desk.list().videos.length,0);
const race=run();
await race.desk.discover(async(name,p)=>{if(name==='videos')race.db.deleted.push(clip(1,first).id);return race.api(name,p);});
assert.equal(race.desk.list().videos.length,0);
assert.equal(race.desk.creatorIds().length,0);
console.log('Discovery passed: debut, topic consistency, privacy, ads, deletion races, missing data, idempotency, quotas, rotation, pictures.');
