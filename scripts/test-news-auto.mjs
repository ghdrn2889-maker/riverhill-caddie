import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cn-auto-'));
try{
  fs.mkdirSync(path.join(dir,'src'));
  for(const mod of ['news','news-source','news-press','news-photo','news-local','video-briefs','clip-discovery','youtube-comments','news-desk','news-brief','news-stock','news-writer','caddie-facts','store','env']){
    fs.copyFileSync(new URL('../src/'+mod+'.mjs',import.meta.url),path.join(dir,'src',mod+'.mjs'));
  }
  Object.assign(process.env,{NEWS_AI:'1',NEWS_AUTO:'1',NEWS_AUTO_PUBLISH:'0',NEWS_DAILY_MAX:'1',NEWS_LOCAL_DAILY_MAX:'0'});
  const load=name=>import(pathToFileURL(path.join(dir,'src',name+'.mjs')).href);
  const {registerNews}=await load('news');
  const {collect,kstDay,readArticle,parseList}=await load('news-source');
  const {compose}=await load('news-writer');
  const {saveJSON,loadJSON}=await load('store');
  const base=Date.parse('2026-12-28T05:00:00+09:00');
  let clock=base, busy=false,notices=0,writerCalls=0,mode='';
  const title='노무제공자 안내',url='https://www.korea.kr/news/policyNewsView.do?newsId=148000001';
  const row=(id,t=title,date='2026-12-25')=>'<a href="/news/policyNewsView.do?newsId='+id+'"><strong>'+t+'</strong><span class="source"><span>'+date+'</span><span>시험기관</span></span></a>';
  const list=row(148000001)+row(148000002,'야구 경기')+row(148000003,title,'2025-11-01')+row(148000004,title,'2027-01-05');
  const text='노무제공자의 신청 방법을 확인하세요. ';
  const html='<link rel="canonical" href="'+url+'">"datePublished":"2026-12-25T09:00:00"<h1>'+title+'</h1><div class="view_cont"><figure><p>사진</p></figure><p>'+text.repeat(12)+'</p><p>문의: 비공개</p><div class="article_footer">open_type_01.png 공공누리 제1유형';
  const rows=parseList(list,base);
  assert.equal(rows.length,1);
  assert.equal(kstDay(base-5*3600e3),'2026-12-28');
  for(const s of [html.replace('open_type_01','open_type_02'),html.replace('2026','2025'),html.replace('148000001','148000002'),'깨짐'])assert.equal(readArticle(rows[0],s),null);
  const a=readArticle(rows[0],html);
  assert(!a.text.includes('비공개')&&!a.text.includes('사진'));
  const post={title:'신청 창구 안내',topic:'보험',status:'소식',short:'신청 자격을 확인하세요.',link:'조건에 따라',body:[{p:['내 상황에 따라 확인하세요.']}],src:[{u:'https://untrusted.example/link'}]};
  const response={post,photoScene:'서류',relevant:true,evidence:['노무제공자의 신청 방법']};
  assert.equal((await compose(a,async()=>response)).post.src[0].u,url);
  for(const bad of [null,{}, {...response,evidence:['근거와 다른 문구입니다']},{...response,post:{...post,short:'999만원'}},{...response,post:{...post,link:'바로 적용'}}]){
    let i=0;
    await assert.rejects(compose(a,async()=>++i===1?response:bad));
  }
  let read,del;
  const setup=()=>registerNews({get:(_,auth,fn)=>{read=(role='admin')=>fn({user:{role}},{set(){return this;},json(j){read.output=j;}});},post:(path,gate,fn)=>{if(path.endsWith('/delete'))del=id=>{
    let result;fn({body:{id,confirmed:true},is:()=>true},{json(x){result=x;}});
    assert.ok(result.ok);
  };}},{
    stock:async(p,hint)=>{assert.equal(hint,'서류');return {stockId:'ABCDEF1234',key:'b'.repeat(64)+'.jpg',source:'https://stocksnap.io/photo/pen-paper-ABCDEF1234'};},
    schedule:false, clock:()=>clock,idle:()=>!busy,ready:()=>{notices++;},
    collectNews:opt=>collect({...opt,get:async u=>{
      if(mode==='network')throw Error('offline');
      if(mode==='empty')return row(148000002,'야구 경기');
      return u===url?html:list;
    }}),
    writer:async()=>{
      writerCalls++;
      if(mode==='busy')busy=true;
      if(mode==='timeout')throw Error('작성 시간 초과');
      if(mode==='review'&&writerCalls===2)return null;
      if(mode==='flag')return {...response,post:{...post,short:'누구나 확인하세요.'}};
      if(mode==='none')return {relevant:false};
      return response;
    }
  });
  const reset=()=>{for(const f of ['news-auto','news-state'])saveJSON(f+'.json',{});saveJSON('news-drafts.json',[]);clock=base;busy=false;writerCalls=notices=0;};
  const tick=()=>setup().tick();
  const state=()=>loadJSON('news-auto.json',{});
  const drafts=()=>loadJSON('news-drafts.json',[]);
  for(mode of ['busy','timeout','review','none']){
    reset();await tick();busy=false;clock+=660000;await tick();
    assert.equal(drafts().length,0);assert.equal(notices,0);assert.equal(writerCalls,mode==='review'?2:1);
    assert.equal(state().phase,mode==='none'?'done':'held');
  }
  mode='network';reset();await tick();assert.equal(state().phase,'retry');assert.equal(writerCalls,0);
  clock+=600001;await tick();assert.equal(state().phase,'held');assert.equal(state().attempt,2);
  mode='';reset();clock--;await tick();assert.equal(writerCalls,0);
  clock++;busy=true;await tick();assert.equal(writerCalls,0);busy=false;
  const scheduler=setup();
  await Promise.all([scheduler.tick(),scheduler.tick()]);await tick();
  assert.equal(drafts().length,1);assert.equal(writerCalls,2);assert.equal(notices,1);
  read('member');assert.deepEqual(read.output,{ok:true,posts:[]});
  read();assert.equal(read.output.drafts[0].auto.hash,a.hash);assert.equal(read.output.left,0);
  assert.equal(read.output.automation.stats.found,1);
  assert(!JSON.stringify(state()).includes(text));
  // A discarded story remains suppressed on the next day even after restart.
  saveJSON('news-drafts.json',[]);saveJSON('news-state.json',{});
  clock+=86400000;await tick();assert.equal(writerCalls,2);assert.equal(state().stats.duplicates,1);
  process.env.NEWS_AUTO_PUBLISH='1';
  reset();mode='flag';await tick();read('member');assert.equal(read.output.posts.length,0);
  assert.equal(drafts().length,1);assert.equal(notices,1);
  reset();mode='empty';await tick();assert.equal(state().phase,'empty');
  mode='';clock+=3600000;await tick();assert.equal(writerCalls,0);
  clock+=6*3600000;
  const noon=setup();await Promise.all([noon.tick(),noon.tick()]);
  assert.equal(writerCalls,2);assert.equal(notices,0);assert.equal(drafts().length,0);
  read();assert.equal(read.output.automation.autoPublish,true);
  read('member');const pub=read.output.posts[0];
  assert.equal(pub.photo.stockId,'ABCDEF1234');assert.equal(pub.title,post.title);assert.equal(pub.src[0].u,url);assert.ok(pub.digest.length);
  assert(!('notes' in pub)&&!('auto' in pub));
  clock+=6*3600000;await tick();assert.equal(writerCalls,2);
  del(pub.id);read('member');assert.equal(read.output.posts.length,0);assert.equal(drafts().length,0);
  reset();await tick();assert.equal(writerCalls,0);assert.equal(state().stats.duplicates,1);
  assert(loadJSON('news-excluded.json',[]).includes(a.hash));
  saveJSON('news-excluded.json',[]);reset();clock+=13*3600000;
  saveJSON('news-drafts.json',Array.from({length:20},()=>({src:[]})));
  await tick();read('member');assert.equal(read.output.posts.length,1);
  assert.equal(drafts().length,20);assert.equal(notices,0);
  // Independent CPU writing: no board writer or shared quota, including after restarts.
  process.env.NEWS_LOCAL_DAILY_MAX='5';
  reset();saveJSON('news-posts.json',[]);saveJSON('news-drafts.json',[]);
  let runs=0,external=0,fetches=0,interrupt=false;
  const isolated=()=>registerNews({get(){},post(){}},{
    schedule:false,clock:()=>clock,idle:()=>false,localIdle:()=>!busy,
    writer:()=>{external++;throw Error('board');},stock:async()=>null,
    cpu:async(idle,write)=>{
      runs++;
      return write(async prompt=>{
        assert(prompt.includes('캐디'));
        if(interrupt){busy=true;throw Error('판독');}
        return {choice:1,relevant:true};
      });
    },
    collectNews:async()=>{fetches++;return {article:{...a,text:'노무제공자의 신청 방법을 안내합니다.',hash:'day'+fetches,key:'key'+fetches,src:{...a.src,u:url+fetches}},stats:{}};}
  });
  const localTick=()=>isolated().tick();
  busy=true;await localTick();assert.equal(fetches,0);busy=false;
  interrupt=true;await localTick();assert.equal(state().tries,0);interrupt=busy=false;clock+=1800000;
  await localTick();await localTick();assert.equal(state().published,1);
  for(const h of [9,12,15,18,19,20,21]){clock=base+(h-5)*3600000;await localTick();}
  assert.equal(state().published,5);assert.equal(runs,6);assert.equal(external,0);
  assert.equal(loadJSON('news-posts.json',[]).length,5);assert.deepEqual(loadJSON('news-state.json',null),{});
  clock=base+86400000;await localTick();assert.equal(state().published,1);
  saveJSON('news-auto.json',{day:kstDay(clock),phase:'done',message:'원문 대조를 마친 기사 한 편을 자동 게시했어요.'});
  await localTick();assert.equal(runs,7);
  clock+=86400000;
  saveJSON('news-auto.json',{day:kstDay(clock),phase:'empty',slot:5,started:clock,published:0,tries:0});
  const before=fetches;
  clock+=3599999;await localTick();assert.equal(fetches,before);
  clock+=1;await localTick();assert.equal(fetches,before+1);assert.equal(state().published,1);
  clock+=3600000;await localTick();assert.equal(fetches,before+1);assert.equal(external,0);
  // Only the most recent legacy rejection can be reconsidered. Stored exclusions remain authoritative.
  clock+=86400000;
  const legacy='https://www.hankyung.com/article/202612170001K';
  const previous={day:kstDay(clock),phase:'done',started:clock,slot:5,tries:1,published:0,
    message:'캐디와의 관련성이 낮아 이번 글은 건너뛰었어요.',
    history:[{at:clock-3600000,keys:['older']},{at:clock,keys:[legacy,'lastHash']}]};
  saveJSON('news-auto.json',previous);
  saveJSON('news-excluded.json',[legacy]);
  const checks=[];
  const review=()=>registerNews({get(){},post(){}},{schedule:false,clock:()=>clock,idle:()=>true,
    collectNews:async({seen})=>{checks.push(seen);return {article:null,stats:{failed:0}};}}).tick();
  await review();assert(checks[0].includes(legacy));assert(checks[0].includes('older'));assert(!checks[0].includes('lastHash'));
  await review();assert.equal(checks.length,1);
  saveJSON('news-auto.json',{...previous,pressScreen:2});await review();assert.equal(checks.length,1);
  console.log('News automation passed: schedule, extraction, rights, data isolation, source, numbers, busy, failure, restart, deduplication, caps.');
}finally{
  if(path.dirname(dir)===os.tmpdir()&&path.basename(dir).startsWith('cn-auto-'))fs.rmSync(dir,{recursive:true,force:true});
}
