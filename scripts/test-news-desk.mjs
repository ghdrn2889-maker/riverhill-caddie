import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'desk-unit-'));
try{
  fs.mkdirSync(path.join(dir,'src'));
  for(const mod of ['news','news-source','news-press','news-photo','news-local','video-briefs','clip-discovery','youtube-comments','news-desk','news-brief','news-stock','news-writer','caddie-facts','store','env']){
    fs.copyFileSync(new URL('../src/'+mod+'.mjs',import.meta.url),path.join(dir,'src',mod+'.mjs'));
  }
  Object.assign(process.env,{NEWS_AI:'1',NEWS_AUTO:'1',NEWS_AUTO_PUBLISH:'1',NEWS_LOCAL_DAILY_MAX:'5'});
  const load=name=>import(pathToFileURL(path.join(dir,'src',name+'.mjs')).href);
  const {registerNews}=await load('news');
  const {assemble}=await load('news-desk');
  const {saveJSON,loadJSON}=await load('store');
  const src={t:'시험',by:'정책브리핑 · 시험',date:'2026-12-25',u:'https://www.korea.kr/news/policyNewsView.do?newsId=148000001'};
  const d={headline:src.t,published:src.date,lines:[{id:1,text:'7%'},{id:2,text:'가나다'}]};
  const pad=x=>x.repeat(108);
  const copy={title:'캐디'+'검증용'.repeat(4),lead:'표제'.repeat(15),heading:'가나다',report:[{p:pad('가')+'7%',refs:[1]},{p:pad('나'),refs:[2]}]};
  const review={verified:true,heading:'다라마',analysis:pad('다'),case:'만약 캐디 '+pad('라'),impact:'마'.repeat(23),action:'바'.repeat(23),refs:[2]};
  for(const bad of [{verified:false},{refs:[3]},{action:'8%'+review.action},{analysis:pad('가')},{case:pad('사')},{case:review.case+'대출'+pad('마').slice(0,3)+'막힌다'}]){
    assert.throws(()=>assemble(d,copy,{...review,...bad},[src]));
  }
  let now=Date.parse('2026-12-28T05:00:00+09:00'),calls=0,busy=false,mode='';
  const original={id:'a',at:10,archive:true,photo:{test:true},src:[src],title:'old'};
  const posts='news-posts.json',list=()=>loadJSON(posts,[]);
  saveJSON(posts,[original]);
  saveJSON('news-desk-config.json',{enabled:true,archiveIds:['a']});
  const setup=()=>registerNews({get(){},post(){}},{
    idle:()=>!busy,localIdle:()=>true,clock:()=>now,schedule:false,readEdition:async()=>d,
    writer:async(prompt,idle,desk)=>{
      calls++;assert(desk&&idle());
      if(mode==='limit')throw Error('작성 도구 인증·한도 또는 연결 확인 필요');
      if(prompt.includes('취재기자 역할'))return copy;
      assert(prompt.includes('독립 분석가')&&prompt.includes(copy.title));
      if(mode==='delete')saveJSON(posts,[]);
      if(mode==='edit')saveJSON(posts,[{...original,title:'changed'}]);
      return {...review,verified:mode!=='hold'};
    },cpu:()=>assert.fail('unexpected CPU'),stock:async()=>null,collectNews:async()=>({
      stats:{},article:{text:'캐디',key:'unique',hash:'h',src:{...src,u:src.u.replace(/1$/,'2')}}
    })
  });
  const work=setup();
  busy=true;await work.archiveTick();assert.equal(calls,0);busy=false;
  await Promise.all([work.archiveTick(),work.archiveTick(),work.tick()]);
  assert.equal(calls,2);
  const [updated]=list();assert.equal(updated.edition.v,1);assert.equal(updated.at,10);
  assert.equal(updated.id,'a');assert(updated.photo.test&&updated.archive);
  assert.deepEqual(loadJSON('news-desk-originals.json',{}).a,original);
  await setup().archiveTick();assert.equal(calls,2);
  await work.tick();assert.equal(calls,4);assert.equal(list().length,2);
  assert(list().every(p=>p.edition.v===1));
  for(mode of ['delete','edit','hold','limit']){
    now+=3600000;saveJSON(posts,[original]);saveJSON('news-desk-state.json',{});
    await work.archiveTick();
    assert.deepEqual(list(),mode==='delete'?[]:mode==='edit'?[{...original,title:'changed'}]:[original]);
    const last=calls;now+=3600000;await setup().archiveTick();assert.equal(calls,last);
  }
  console.log('desk role isolation, review, restart, deletion, edit, quota and publication OK');
}finally{fs.rmSync(dir,{force:true,recursive:true});}
