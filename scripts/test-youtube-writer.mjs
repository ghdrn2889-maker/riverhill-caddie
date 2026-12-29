import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {youtubeWriter} from '../src/youtube-writer.mjs';

const scope='https://www.googleapis.com/auth/youtube.force-ssl',origin='https://clips.example';
const env={YOUTUBE_OAUTH_CLIENT_ID:'test',YOUTUBE_OAUTH_CLIENT_SECRET:'secret',GOOGLE_CALLBACK:origin+'/api/auth/google/callback'};
const video='ABCDEFGHIJK',parent='Ugz123',user={id:42,status:'active',google_id:'sub42',role:'admin'};
let time=Date.now(),cost={},sub=user.google_id,granted=true,verifiedVideo=video,refreshed=[],route,challenge,timeout=false;
const posts=[];
let root=parent,canReply=true;
const response=json=>({ok:true,json:async()=>json});
async function request(url,opts){
  if(url==='https://oauth2.googleapis.com/token'){
    assert.equal(createHash('sha256').update(opts.body.get('code_verifier')).digest('base64url'),challenge);
    assert.equal(opts.body.get('redirect_uri'),env.GOOGLE_CALLBACK);
    return response({access_token:'access_secret',scope:granted?scope:'openid',expires_in:3600});
  }
  assert.equal(opts.headers.Authorization,'Bearer access_secret');
  if(url.endsWith('/userinfo'))return response({sub});
  if(url.includes('/channels?'))return response({items:[{id:'UC123',snippet:{title:'채널'}}]});
  if(opts.method==='POST'){
    posts.push([new URL(url).pathname.split('/').pop(),JSON.parse(opts.body)]);
    if(timeout)throw Error('network');
    return response({id:'posted'});
  }
  assert.equal(new URL(url).searchParams.get('id'),parent);
  assert.equal(new URL(url).pathname,'/youtube/v3/commentThreads');
  assert.equal(new URL(url).searchParams.get('fields'),'items(id,snippet(videoId,topLevelComment(id),canReply))');
  return response({items:[{id:parent,snippet:{videoId:verifiedVideo,topLevelComment:{id:root},canReply}}]});
}
const w=youtubeWriter({env,request,now:()=>time,session:t=>t==='s'||t==='other'?user:null,
  read:()=>cost,write:n=>cost=n,limit:110});
w.register({post:(path,auth,h)=>{route=h;}},null,()=>[video],v=>refreshed.push(v));
const req={headers:{origin},is:()=>true,_sessionToken:'s',user};
function res(){return {set(){return this;},status(n){this.n=n;return this;},send(){return this.n;},json(x){return x;},redirect(n,path){assert.equal(path,'/youtube-connected.html');return n;}};}
const run=(action,body={},extra={})=>route({...req,body,params:{action},...extra},res());
const status=()=>run('status');
const start=async()=>{
  const r=await run('connect');
  const q=new URL(r.url).searchParams;
  assert.equal(q.get('scope'),'openid '+scope);
  assert.equal(q.get('code_challenge_method'),'S256');
  assert.equal(q.get('access_type'),'online');
  assert.ok(!r.url.includes('secret'));
  challenge=q.get('code_challenge');
  return q.get('state');
};
const finish=(state,code='code')=>w.callback({query:{code,state}},res());
assert.equal((await run('connect',{},{headers:{origin:'https://elsewhere.example'}})).code,'forbidden');
assert.equal((await run('connect',{},{_sessionToken:'invalid'})).code,'login');
for(const role of ['tester','member',undefined]){
  for(const op of ['connect','publish','status'])assert.equal((await run(op,{},{user:{...user,role}})).code,'review');
}
assert.equal(youtubeWriter({env:{GOOGLE_CLIENT_ID:'basic',GOOGLE_CLIENT_SECRET:'basic',GOOGLE_CALLBACK:env.GOOGLE_CALLBACK}}).allowed(user),false);
assert.equal(youtubeWriter({env:{...env,YOUTUBE_WRITE_REVIEW:'approved'}}).allowed({role:'member'}),true);
assert.equal(await finish('yt_fake'),400);
const cancelled=await start();
assert.equal(await finish(cancelled,''),303);
assert.equal(await finish(cancelled),400);
assert.equal((await status()).code,'cancel');
sub='another';await finish(await start());assert.equal((await status()).code,'account');
sub=user.google_id;granted=false;await finish(await start());assert.equal((await status()).code,'permission');
granted=true;await finish(await start());
const info=await status();
assert.equal(info.channel,'채널');
assert.ok(!JSON.stringify(info).includes('access_secret'));
assert.deepEqual(await run('connect'),info,'a redundant connect must reuse the existing channel');
assert.equal((await run('status',{},{_sessionToken:'other'})).code,'connect');
assert.equal(posts.length,0);
const draft={grant:info.grant,nonce:randomUUID(),video,text:' 감사합니다. '};
const send=body=>run('publish',{...draft,...body});
assert.equal((await send({video:'12345678901'})).code,'missing');
assert.equal((await send({text:'  '})).code,'invalid');
assert.equal((await send({grant:'other'})).code,'connect');
verifiedVideo='another';assert.equal((await send({parent})).code,'missing');time+=5000;
assert.equal(posts.length,0);
verifiedVideo=video;
root='unrelated';assert.equal((await send({parent})).code,'missing');time+=5000;
root=parent;canReply=false;assert.equal((await send({parent})).code,'forbidden');time+=5000;
canReply=true;
assert.equal(posts.length,0);
const [a,b]=await Promise.all([send(),send()]);
assert.equal(a.ok,true);assert.equal(b.code,'duplicate');
assert.deepEqual(await status(),info,'posting must preserve the channel');
assert.deepEqual(await run('connect'),info,'another tab cannot replace an active connection');
assert.equal((await send({nonce:randomUUID()})).code,'duplicate');
assert.deepEqual(posts[0],['commentThreads',{snippet:{videoId:video,topLevelComment:{snippet:{textOriginal:'감사합니다.'}}}}]);
time+=5000;
assert.ok((await send({nonce:randomUUID(),parent})).ok);
assert.deepEqual(posts[1],['comments',{snippet:{parentId:parent,textOriginal:'감사합니다.'}}]);
assert.deepEqual(await status(),info,'replying must preserve the channel');
assert.deepEqual(refreshed,[video,video]);
assert.equal(cost.n,105);
time+=5000;
assert.equal((await send({nonce:randomUUID(),text:'한도 확인'})).code,'quota');
assert.equal(posts.length,2);
time+=3600000;
assert.equal((await status()).code,'connect');
time+=86400000;await finish(await start());
const again={...draft,grant:(await status()).grant};
timeout=true;
assert.equal((await send(again)).code,'uncertain');
assert.equal((await send(again)).code,'duplicate');
assert.equal(posts.length,3);
await run('release');assert.equal((await status()).code,'connect');
const stale=await start();w.logout(req);assert.equal(await finish(stale),400);
await finish(await start());w.logout(req);assert.equal((await status()).code,'connect');
console.log('Clip writer passed: OAuth state, PKCE, account & session, permission, consent, targets, deduplication, quota, timeout, expiry, logout. Mock only.');
