// 뉴스 전용. 운영 Ollama의 큐·GPU나 판독용 계정으로 폴백하지 않는다.
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {setTimeout as sleep} from 'node:timers/promises';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const model='qwen2.5vl:7b';
async function localPort(){
  const server=createServer();
  await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve));
  const port=server.address().port;
  await new Promise(resolve=>server.close(resolve));
  return port;
}
function enoughMemory(){
  const available=fs.readFileSync('/proc/meminfo','utf8').match(/MemAvailable:\s+(\d+)/);
  return Number(available?.[1])>12*1024*1024;
}
export async function withNewsCPU(idle,work){
  if(!idle()||!enoughMemory())throw Error('판독 또는 메모리 여유를 기다려요.');
  const host='127.0.0.1:'+await localPort();
  const home=fs.mkdtempSync(path.join(os.tmpdir(),'news-cpu-'));
  const child=spawn('/usr/bin/timeout',['-k','3s','245s','/usr/bin/nice','-n','19','/usr/bin/ionice','-c','3','/usr/local/bin/ollama','serve'],{
    detached:true,stdio:'ignore',env:{HOME:home,PATH:'/usr/bin:/bin:/usr/local/bin',OLLAMA_NO_CLOUD:'1',
      CUDA_VISIBLE_DEVICES:'-1',ROCR_VISIBLE_DEVICES:'-1',OLLAMA_HOST:host,
      OLLAMA_MODELS:'/usr/share/ollama/.ollama/models',OLLAMA_MAX_LOADED_MODELS:'1',OLLAMA_NUM_PARALLEL:'1'}});
  const control=new AbortController(),{signal}=control;
  const stop=()=>{
    control.abort();
    if(child.pid&&child.exitCode===null&&!child.signalCode)try{process.kill(-child.pid,'SIGKILL');}catch{}
  };
  const exit=new Promise(resolve=>{child.once('error',()=>{stop();resolve();});child.once('exit',()=>{control.abort();resolve();});});
  const guard=setInterval(()=>{try{if(!idle()||!enoughMemory())stop();}catch{stop();}},250);
  const timer=setTimeout(stop,240000);
  process.once('exit',stop);
  const api=(method,body)=>fetch('http://'+host+'/api/'+method,{signal,redirect:'error',...(body?{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
  try{
    let ready=false;
    for(let i=0;i<50&&!signal.aborted;i++){
      await sleep(100);
      try{if((await api('version')).ok){ready=true;break;}}catch{}
    }
    if(!ready||!idle())throw Error('뉴스 전용 작성기를 시작하지 못했어요.');
    const generate=async(prompt,format,num_predict)=>{
      if(!idle())throw Error('배치표 판독 우선');
      const r=await api('generate',{model,stream:false,keep_alive:'30s',format,prompt,
        options:{num_gpu:0,num_thread:2,num_ctx:8192,num_predict,temperature:0}});
      if(!r.ok)throw Error('로컬 작성기 응답 오류');
      return r.json();
    };
    await generate('',undefined,1);
    const running=(await (await api('ps')).json()).models;
    if(!running?.length||running.some(m=>m.size_vram!==0))throw Error('CPU 전용 실행을 확인할 수 없어요.');
    return await work(async (prompt,format,limit=40)=>{
      const result=await generate(prompt,format,Math.min(220,limit));
      if(result.done_reason==='length'||result.prompt_eval_count>7150)throw Error('기사 길이를 확인해 주세요.');
      return JSON.parse(result.response);
    });
  }catch(e){
    if(signal.aborted)throw Error('판독 우선 또는 작성 제한 시간으로 중단했어요.');
    throw e;
  }finally{
    clearInterval(guard);clearTimeout(timer);process.off('exit',stop);stop();
    await exit;
    if(home.startsWith(path.join(os.tmpdir(),'news-cpu-')))fs.rmSync(home,{recursive:true,force:true});
  }
}
