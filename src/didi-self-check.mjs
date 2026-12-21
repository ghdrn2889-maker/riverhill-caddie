// Offline quality control is deliberately independent of the production chat.
// A child runs synthetic conversations against its own in-memory storage.
// Never pass the server's environment, session, account or question to it.
import {execFile} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {writeFileSync,renameSync} from 'node:fs';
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
export function startDidiChecks({directory,clock=Date.now,run=offlineCheck,disabled=process.env.DIDI_CHECK_OFF==='1',
  timers=true,log=console.log}){
  let timer,active,closed=false,retrySeed,lastPassed;
  const history=[];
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
    history.unshift({...result,stamp});
    history.length=Math.min(history.length,14);
    const next=result.ok?nextRun(clock()):clock()+3600000;
    later(next-clock());
    // Only synthetic failure IDs. Never persist the prompts or responses.
    try{
      const file=path.join(directory,'didi-check.json'),tmp=file+'.'+process.pid+'.tmp';
      writeFileSync(tmp,JSON.stringify({next,history}),{mode:0o600});
      renameSync(tmp,file);
    }catch{log('[didi-check] status write failed')}
    log('[didi-check] '+(result.ok?'pass':'practice paused')+' seed='+seed+' failed='+(result.failed??'incomplete'));
    return result;
  }
  function check(){
    if(disabled||closed)return;
    return active??=test().finally(()=>{active=undefined});
  }
  later(20000);
  return {allowed,check,stop(){closed=true;clearTimeout(timer)}};
}
