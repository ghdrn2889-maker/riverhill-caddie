// Run with node scripts/test-news.mjs. Copies only source into a disposable directory.
import { strict as assert } from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { setImmediate as tick } from 'node:timers/promises';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'caddie-news-'));
try {
  fs.mkdirSync(path.join(dir,'src'));
  for(const file of ['news','news-source','news-press','news-photo','news-local','video-briefs','clip-discovery','youtube-comments','news-desk','news-brief','news-stock','news-writer','caddie-facts','env','store'])
    fs.copyFileSync(new URL('../src/'+file+'.mjs',import.meta.url),path.join(dir,'src',file+'.mjs'));
  process.env.NEWS_AI='1';process.env.NEWS_AUTO='0';
  process.env.NEWS_DAILY_MAX='2';
  const mod=file=>import(pathToFileURL(path.join(dir,'src',file+'.mjs')).href);
  const {registerNews}=await mod('news'),{saveJSON}=await mod('store');
  const routes=new Map();
  const route=(url,gate,fn)=>routes.set(url,{gate,fn});
  const requireAdmin=()=>{}, requireAuth=()=>{};
  let busy=true,fail=false,readyCount=0,count=0;
  const post={title:'검증용 기사',link:'간접 영향',short:'확인하세요',body:[{p:['내용']}],
    src:[{by:'테스트',t:'안내',u:'https://www.nts.go.kr/example'}],notes:['내부'],secret:'내부'};
  registerNews({get:route,post:route},{requireAdmin,requireAuth,idle:()=>!busy,ready:()=>{readyCount++;},
    stock:async()=>null,run:async()=>{if(fail) throw Error('중단'); return ++count===1?post:{relevant:true,post,notes:['내부 검토']};}});
  function call(name='',body={},role='admin',brief=false){
    const {gate,fn}=routes.get(name?'/api/admin/news/'+name:'/api/news');
    assert.equal(gate,name?requireAdmin:requireAuth);
    const res={statusCode:200,status(code){this.statusCode=code;return this;},set(k,v){assert.equal(v,'no-store');return this;},json(data){this.data=data;}};
    fn({user:{role},body,query:brief?{brief:'1'}:{},is:()=>true},res);
    return res.data;
  }
  const member=()=>call('',{},'member');
  assert.equal(routes.size,10);
  assert.equal(routes.get('/api/news/comments/:video').gate,requireAuth);
  assert.equal(call('deleteVideo',{id:'missing',confirmed:true}).ok,false);
  assert.deepEqual(member(),{ok:true,posts:[]});
  for(const u of ['file:///tmp/x','https://127.0.0.1/a','http://www.nts.go.kr/example','https://www.nts.go.kr.evil.example/a','https://www.nts.go.kr@localhost/x','https://[::1]/x','javascript:void(0)']){
    assert.equal(call('draft',{post:{...post,src:[{t:'x',by:'x',u}]}}).ok,false);
    assert.equal(call('draft',{q:'x',links:[u]}).ok,false);
  }
  assert.equal(call('draft',{post:{...post,src:[]}}).ok,false);
  assert.equal(call('draft',{post:{...post,status:'논의 중'}}).ok,false);
  assert.equal(call('draft',{q:'x'}).ok,false);
  busy=false;
  assert.equal(call('draft',{q:'주제'}).started,true);
  assert.equal(call('draft',{q:'두 번째'}).ok,false);
  await tick();
  const d=call().drafts[0];assert.equal(d.notes[0],'내부 검토');assert.equal(readyCount,1);
  assert.deepEqual(member(),{ok:true,posts:[]});
  const id=d.id;
  assert.equal(call('publish',{id,post}).ok,false);
  assert.equal(call('publish',{id,post:{...post,src:[]},confirmed:true}).ok,false);
  const edited={...post,sum:'추진 중인 계획입니다.',why:['적용 대상은 아직 미정입니다.'],todo:['시행일을 확인하세요.'],digest:[['위조','확정된 사실입니다.']]};
  assert.deepEqual(call('draft',{id,post:edited}).draft.digest,[
    ['주요 내용',edited.sum],['내 근무',edited.why[0]],['확인할 점',edited.todo[0]]
  ]);
  assert.equal(count,2);
  assert.ok(call('publish',{id,post,confirmed:true}).ok);
  assert(!JSON.stringify(member()).includes('추진 중인 계획'));
  assert.equal(member().posts[0].digest[2][1],post.short);
  assert.equal(count,2);
  assert.equal(call('publish',{id,post,confirmed:true}).ok,false);
  assert.equal(member().posts.length,1);assert(!JSON.stringify(member()).includes('내부'));
  assert.equal(call('photo',{id,upload:'data:image/jpeg;base64,AAAA'}).ok,false);
  const brief=()=>call('',{},'admin',true);
  assert.deepEqual(brief(),member());
  fail=true;
  assert.ok(call('draft',{q:'새 주제'}).ok);
  await tick();assert.equal(call().left,0);assert.equal(call().err,'중단');assert.equal(member().posts.length,1);
  assert.equal(call('draft',{q:'초과'}).ok,false);
  saveJSON('news-posts.json',[{...member().posts[0],at:Date.now()-8*864e5}]);
  assert.equal(brief().posts.length,0);
  assert.ok(call('remove',{id}).ok);
  assert.equal(member().posts.length,0);
  assert.ok(call('drop',{id:call().drafts[0].id}).ok);
  assert.ok(call('draft',{post}).ok);
  assert.equal(call().drafts.length,1);
  const pubId=call().drafts[0].id;
  assert.ok(call('publish',{id:pubId,confirmed:true}).ok);
  assert.equal(call('delete',{id:pubId}).ok,false);
  assert.equal(brief().posts.length,1);
  assert.ok(call('delete',{id:pubId,confirmed:true}).ok);
  assert.equal(call('delete',{id:pubId,confirmed:true}).ok,false);
  assert.equal(brief().posts.length,0);
  assert.equal(member().posts.length,0);
  assert.equal(call().drafts.length,0);
  console.log('News route checks passed (isolated store, stub generation and middleware).');
} finally {
  if(path.dirname(dir)===os.tmpdir() && path.basename(dir).startsWith('caddie-news-')) fs.rmSync(dir,{recursive:true,force:true});
}
