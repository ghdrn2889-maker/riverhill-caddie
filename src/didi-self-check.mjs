// Offline quality control is deliberately independent of the production chat.
// A child runs synthetic conversations against its own in-memory storage.
// Never pass the server's environment, session, account or question to it.
import {execFile} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {writeFileSync,renameSync,readFileSync} from 'node:fs';
import {reviewable} from './didi-probe.mjs';
const job=fileURLToPath(new URL('../scripts/didi-check/check.mjs',import.meta.url));
const day=86400000;
const kstOffset=9*3600000;
export function nextRun(now){
  const local=now+kstOffset;
  const slot=Math.floor(local/day)*day+4*3600000+25*60000;
  return slot+(local>=slot?day:0)-kstOffset;
}
export function offlineCheck(seed){
  return new Promise(resolve=>{
    const opts={timeout:45000,maxBuffer:128*1024,windowsHide:true,
      env:{TZ:'Asia/Seoul',NODE_NO_WARNINGS:'1',...(process.platform==='win32'?{SystemRoot:process.env.SystemRoot}:{})}};
    execFile(process.execPath,[job,'--daily','--seed='+seed],opts,(error,stdout)=>{
      try{
        const {ok,failed,checks,pairChecks,wrongSelf,missedOther,issues,learning,codes}=JSON.parse(stdout);
        const metrics=[failed,checks,pairChecks,wrongSelf,missedOther,issues];
        if(!metrics.every(v=>Number.isSafeInteger(v)&&v>=0)||checks<153||pairChecks<288)throw Error();
        const clean=(codes||[]).filter(x=>/^(?:H|V)\d{2,4}\.[1-9]\d?$/.test(x)).slice(0,20);
        resolve({ok:!error&&ok===true&&learning===true&&!failed&&!wrongSelf&&!missedOther&&!issues,
          seed,checks,failed,pairChecks,wrongSelf,missedOther,learning:learning===true,codes:clean});
      }catch{resolve({seed,ok:false,fault:'incomplete'})}
    });
  });
}
export function loopbackCheck(seed){
  return new Promise(resolve=>{
    const opts={timeout:180000,maxBuffer:8192,env:{TZ:'Asia/Seoul',NODE_NO_WARNINGS:'1'}};
    execFile(process.execPath,[job,'--probe','--model','--seed='+seed],opts,(error,stdout)=>{
      try{
        const {ready,checks,failed,calls,held,codes}=JSON.parse(stdout);
        if(error||![checks,failed,calls].every(x=>Number.isSafeInteger(x)&&x>=0)||checks<153||
          !Array.isArray(held)||!held.every(reviewable)||!Array.isArray(codes))throw Error();
        resolve({ready:ready===true&&calls>0,checks,failed,calls,held,
          codes:codes.filter(x=>/^(H|V)\d{2,4}\.\d+$/.test(x)).slice(0,20)});
      }catch{resolve({ready:false})}
    });
  });
}
export function startDidiChecks({directory,clock=Date.now,run=offlineCheck,disabled=process.env.DIDI_CHECK_OFF==='1',
  probe=process.platform==='linux'&&process.env.DIDI_PROBE_OFF!=='1'?loopbackCheck:null,
  timers=true,log=console.log}){
  let timer,active,closed=false,retrySeed,lastPassed;
  let held=[],until=0;
  const hold=k=>!closed&&!disabled&&clock()<until&&held.includes(k);
  const history=[];
  const statusFile=path.join(directory,'didi-check.json');
  // A restart must never load an active override from a previous build.
  // Use the last successful evaluation time solely to avoid redundant probes.
  let probed;
  if(timers)try{
    const previous=JSON.parse(readFileSync(statusFile,'utf8'));
    if(Number.isSafeInteger(previous.probed)&&previous.probed<=clock()&&!previous.held?.length&&
      !previous.history[0]?.model?.failed)probed=previous.probed;
  }catch{}
  const allowed=()=>!closed&&!disabled&&Number.isFinite(lastPassed)&&clock()-lastPassed<26*3600000;
  const later=ms=>{
    if(timers&&!disabled&&!closed){
      clearTimeout(timer);
      timer=setTimeout(check,ms);
      timer.unref?.();
    }
  };
  async function test(){
    const stamp=clock();
    const seed=retrySeed??Math.floor((stamp+kstOffset)/day);
    let result;
    try{result=await run(seed);}catch{result={seed,ok:false,fault:'runner'}}
    if(closed)return;
    lastPassed=result.ok?clock():undefined;
    retrySeed=result.ok?undefined:seed;
    if(result.ok&&probe&&(!probed||nextRun(probed)<=stamp)){
      let model;
      try{model=await probe(seed)}catch{model={ready:false}}
      if(closed)return;
      result={...result,model};
      if(model.ready){
        probed=stamp;
        if(!model.failed||model.held.length){
          held=model.held;
          until=stamp+26*3600000;
        }
      }
    }
    if(!result.ok)held=[];
    history.unshift({...result,stamp});
    history.length=Math.min(history.length,14);
    const next=result.ok?nextRun(clock()):clock()+3600000;
    later(next-clock());
    // Only synthetic failure IDs. Never persist the prompts or responses.
    try{
      const file=statusFile,tmp=file+'.'+process.pid+'.tmp';
      writeFileSync(tmp,JSON.stringify({next,history,probed,held,until}),{mode:0o600});
      renameSync(tmp,file);
    }catch{log('[didi-check] status write failed')}
    log('[didi-check] '+(result.ok?'pass':'practice paused')+' seed='+seed+' failed='+(result.failed??'incomplete')+
      ' modelFailed='+(result.model?.failed??'not-tested')+' held='+held.join(','));
    return result;
  }
  function check(){
    if(disabled||closed)return;
    return active??=test().finally(()=>{active=undefined});
  }
  later(20000);
  return {allowed,hold,check,stop(){closed=true;clearTimeout(timer)}};
}
