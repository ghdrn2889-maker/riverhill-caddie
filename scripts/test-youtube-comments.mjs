import assert from 'node:assert/strict';
import {commentReader} from '../src/youtube-comments.mjs';
let time=Date.parse('2026-12-28T18:00:00Z'),count={},calls=0,reason;
const video='X1234567890',other='Y1234567890';
const comment={id:'top',snippet:{videoId:video,authorDisplayName:'이름',textDisplay:'<br> & "hello"',publishedAt:new Date().toISOString(),likeCount:1234}};
const fixture={key:'test-only',catalog:()=>[video,other],read:()=>count,write:x=>count=x,now:()=>time,
  async request(url,options){
    calls++;
    assert.equal(url.origin,'https://www.googleapis.com');
    assert.equal(url.searchParams.get('textFormat'),'plainText');
    assert.ok(url.searchParams.get('fields').includes('likeCount'));
    assert.equal(options.headers['X-Goog-Api-Key'],'test-only');
    assert.ok(!url.href.includes('test-only'));
    if(reason)return {ok:false,status:403,json:async()=>({error:{errors:[{reason}]}})};
    if(url.pathname.endsWith('/comments')){
      assert.equal(url.searchParams.get('parentId'),'top');
      return {ok:true,json:async()=>({items:[{...comment,id:'reply',snippet:{...comment.snippet,parentId:'top',likeCount:0}},{id:'wrong',snippet:{...comment.snippet,parentId:'other'}}]})};
    }
    assert.equal(url.searchParams.get('videoId'),video);
    if(url.searchParams.has('pageToken')){
      assert.equal(url.searchParams.get('pageToken'),'secret-token');
      return {ok:true,json:async()=>({items:[]})};
    }
    return {ok:true,json:async()=>({items:[{snippet:{topLevelComment:comment,totalReplyCount:2}}],nextPageToken:'secret-token'})};
  }};
let get=commentReader(fixture);
assert.equal((await get('A1234567890')).code,'missing');
assert.equal((await get(video,'unknown')).code,'expired');
const [first,second]=await Promise.all([get(video),get(video)]);
assert.equal(first,second);
assert.equal(first.items[0].likes,1234);
assert.equal((await get(video)).items[0].text,comment.snippet.textDisplay);
assert.equal(calls,1);
assert.ok(!JSON.stringify(first).includes('secret-token'));
assert.equal((await get(other,first.next)).code,'expired');
assert.equal((await get(video,first.next)).items.length,0);
assert.deepEqual((await get(video,first.items[0].replies)).items.map(x=>[x.id,x.likes]),[['reply',0]]);
assert.equal(count.n,3);
get=commentReader({...fixture,limit:3});
assert.equal((await get(video)).code,'quota');
time+=86400000;
reason='commentsDisabled';
assert.equal((await get(video)).code,'disabled');
assert.equal(count.n,1);
time+=3601000;
assert.equal((await get(video,first.next)).code,'expired');
reason='quotaExceeded';
assert.equal((await get(video)).code,'quota');
assert.equal((await get(other)).code,'quota');
assert.equal(count.n,2);
assert.equal((await commentReader({...fixture,key:''})(video)).code,'unavailable');
let requests=0;
const batch=commentReader({...fixture,request:async url=>{
  requests++;
  assert.equal(url.pathname,'/youtube/v3/videos');
  assert.equal(url.searchParams.get('id'),[video,other].join(','));
  return {ok:true,json:async()=>({items:[{id:video,statistics:{commentCount:'0'}},{id:other,statistics:{commentCount:'15',viewCount:'1012',likeCount:'0'},contentDetails:{duration:'PT1H13S'}}]})};
}});
assert.deepEqual((await batch(video,'',1,true)).counts,{[video]:0,[other]:15});
assert.equal((await batch(other,'',2,true)).counts[other],15);
assert.equal(requests,1);
assert.deepEqual((await batch(other,'',2,true)).details[other],{views:1012,likes:0,seconds:3613});
const orders=[];
const sorted=commentReader({...fixture,request:async url=>{
  orders.push(url.searchParams.get('order'));
  return {ok:true,json:async()=>({items:[],nextPageToken:'next'})};
}});
await sorted(video,'',1);
const byTime=await sorted(video,'',1,false,'time');
await sorted(video,byTime.next,1);
await sorted(video,'',1,false,'invalid');
assert.deepEqual(orders,['relevance','time','time']);
console.log('YouTube comments: published clips, concurrent cache, reply scoping, pagination, disabled comments, quota and reset passed.');
