// Opt-in failure types -> synthetic probes -> offline review. No runtime reader
// consults this queue. A proposal cannot modify the app or its prompt.
import {execFile} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const day=86400000,offset=9*3600000,version=1;
const kday=now=>Math.floor((now+offset)/day);
const script=fileURLToPath(new URL('../scripts/didi-check/v2-lab.mjs',import.meta.url));
const topics={money:'정산',notes:'근무일지',photo:'클럽 사진 비교',work:'근무 순번',weather:'날씨',off:'휴무 상담',other:'기능 소개'};
const issues={unknown:'의도 미확인',retry:'재해석',repeat:'재질문',correction:'정정',period:'날짜 불일치',
  missing:'근거 누락',negative:'부정 평가',clarify:'되묻기'};
const tools={money:'pay',notes:'journal',photo:'compare',work:'work',weather:'weather',off:'timeoff',other:'help'};
const choices={change:['date','topic','repeat','simulate','explain','rate'],voice:['field','polite','short'],tool:Object.values(tools)};
const changes=topic=>topic==='money'?choices.change:choices.change.slice(topic==='other'?1:0,3);
const outcomes=['passed','review','failed','unsafe'];
const sources=['rules','local'];
const label=(o,k)=>typeof k==='string'&&Object.hasOwn(o,k);
const valid=(topic,issue)=>label(topics,topic)&&label(issues,issue);
export function validRecipe(topic,p){
  return p&&typeof p==='object'&&Object.keys(p).length===3&&label(topics,topic)&&
    Object.entries(choices).every(([k,v])=>v.includes(p[k]))&&p.tool===tools[topic]&&
    changes(topic).includes(p.change);
}
export function recipe(topic,issue,seed=0){
  if(!valid(topic,issue)||!Number.isSafeInteger(seed))throw Error('unknown lab case');
  const change=topic==='money'&&issue==='missing'?'explain':topic==='money'&&['negative','clarify','unknown'].includes(issue)?
    choices.change[3+Math.abs(seed)%3]:topic==='other'?'topic':issue==='period'?'date':issue==='correction'?'topic':
    issue==='repeat'?'repeat':choices.change[Math.abs(seed)%3];
  return {change,voice:choices.voice[Math.floor(Math.abs(seed)/3)%3],tool:tools[topic]};
}

// Loopback only. Generate a dialogue plan from a closed grammar. No user
// string, date, numeric value, count, member identity or DB row is interpolated.
export async function propose(topic,issue,signal,send=fetch){
  if(!valid(topic,issue)||signal?.aborted)return;
  const format={type:'object',additionalProperties:false,required:Object.keys(choices),
    properties:Object.fromEntries(Object.entries({...choices,change:changes(topic),tool:[tools[topic]]}).map(([key,values])=>[key,{type:'string',enum:values}]))};
  // The aggregate has already identified the affected reader. The model
  // designs the conversational challenge, it cannot change the subject.
  const prompt='캐디 비서의 모의 대화 한 건을 설계하세요. 과제 '+topics[topic]+' ('+tools[topic]+'), 문제 유형 '+issues[issue]+
    '. change는 날짜 정정(date), 주제 전환(topic), 재질문(repeat)'+
    (topic==='money'?', 가정(simulate), 원인(explain), 평균(rate)':'')+
    ' 중 문제를 드러내기 좋은 한 가지. voice는 현장 말투(field), 존댓말(polite), 줄임말(short) 중 하나. 주어진 과제의 기능을 유지하세요. JSON만 출력하세요.';
  const res=await send('http://127.0.0.1:11434/api/generate',{method:'POST',redirect:'error',
    signal,headers:{'content-type':'application/json'},body:JSON.stringify({
      model:'qwen2.5vl:7b',stream:false,keep_alive:'1m',format,prompt,options:{num_predict:64,temperature:0.4}
    })});
  if(!res.ok||signal?.aborted)return;
  const {response}=await res.json();
  if(typeof response!=='string'||response.length>200)return;
  const p=JSON.parse(response);
  if(validRecipe(topic,p))return p;
}

function replay(topic,p,signal){
  return new Promise(resolve=>{
    const env={TZ:'Asia/Seoul',NODE_NO_WARNINGS:'1',...(process.platform==='win32'?{SystemRoot:process.env.SystemRoot}:{})};
    execFile(process.execPath,[script,'--probe',topic,JSON.stringify(p)],
      {env,signal,timeout:10000,maxBuffer:4096,windowsHide:true},(error,out)=>resolve(!error&&out.trim()));
  });
}

// No shadow member table. Query eligible groups from live consent only,
// below threshold nothing leaves SQLite. Count distinct members, not turns.
function supported(d,now){
  if(!d.prepare("SELECT 1 FROM sqlite_master WHERE name='didi_signals' AND type='table'").get())return [];
  const rows=d.prepare("SELECT s.pattern FROM didi_signals s JOIN didi_adaptation a USING(member) JOIN users u ON u.id=s.member "+
    "WHERE u.status='active' AND u.role='member' AND a.stamp>? AND s.stamp>? AND s.stamp<=? GROUP BY s.pattern "+
    "HAVING count(DISTINCT s.member)>=3 AND count(DISTINCT CAST((s.stamp+32400000)/86400000 AS INTEGER))>=2 "+
    "ORDER BY count(DISTINCT s.member) DESC,s.pattern").all(now-90*day,now-30*day,now);
  return rows.flatMap(({pattern})=>{
    if(typeof pattern!=='string')return [];
    const [issue,topic,...rest]=pattern.split('/');
    return valid(topic,issue)&&!rest.length?[{topic,issue}]:[];
  });
}
const table='didi_lab_reviews';
function prune(d,today){
  if(d.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table))
    d.prepare('DELETE FROM didi_lab_reviews WHERE day<=?').run(today-30);
}
export function reviewQueue(d,now=Date.now()){
  const today=kday(now);
  if(!d.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table))return [];
  const rows=d.prepare('SELECT * FROM didi_lab_reviews WHERE version=? AND day>? AND day<=? ORDER BY day DESC').all(version,today-30,today);
  return rows.flatMap(({topic,issue,mode,voice,tool,source,result})=>{
    const p={change:mode,voice,tool};
    if(!valid(topic,issue)||!sources.includes(source)||!outcomes.includes(result)||!validRecipe(topic,p))return [];
    return [{version,topic,issue,source,plan:p,result}];
  });
}
export function createLab({db,canPractice,idle,clock=Date.now,generate=process.platform==='linux'?propose:null,
  evaluate=replay,timers=true,disabled=()=>['DIDI_LAB_OFF','DIDI_ADAPTIVE_OFF','DIDI_PRACTICE_OFF','DIDI_CHECK_OFF']
    .some(k=>process.env[k]==='1')}){
  let active,controller,timer,closed=false,lastPruned,uses=0,quietUntil=0;
  const allowed=()=>{
    try{return !closed&&!disabled()&&!uses&&clock()>=quietUntil&&canPractice()===true&&idle()===true}
    catch{return false}
  };
  function busy(){
    uses++;
    controller?.abort();
    let done=false;
    return ()=>{
      if(done)return;
      done=true;uses--;quietUntil=clock()+120000;
    };
  }
  async function run(){
    const now=clock(),today=kday(now),hour=Math.floor(((now+offset)%day)/3600000);
    if(closed)return;
    if(lastPruned!==today){prune(db(),today);lastPruned=today}
    // Avoid the 04:25 self-check and morning roster work. No catch-up by day.
    if(hour<2||hour>=4||!allowed())return;
    const d=db();
    d.exec("CREATE TABLE IF NOT EXISTS didi_lab_reviews(day INTEGER PRIMARY KEY,version INTEGER NOT NULL,"+
      "topic TEXT NOT NULL,issue TEXT NOT NULL,mode TEXT,voice TEXT,tool TEXT,source TEXT,result TEXT)");
    let row=d.prepare('SELECT * FROM didi_lab_reviews WHERE day=?').get(today);
    if(row&&(row.version!==version||row.result||!valid(row.topic,row.issue)))return;
    const tasks=supported(d,now);
    if(!tasks.length)return;
    const fresh=!row;
    if(fresh){
      const recent=d.prepare('SELECT issue,topic FROM didi_lab_reviews WHERE day>? AND version=?').all(today-7,version);
      row=tasks.find(t=>!recent.some(r=>r.topic===t.topic&&r.issue===t.issue));
      if(!row)return;
      // Reserve at most one loopback call per KST day even across restarts.
      const created=d.prepare('INSERT OR IGNORE INTO didi_lab_reviews(day,version,topic,issue) VALUES(?,?,?,?)')
        .run(today,version,row.topic,row.issue);
      if(!created.changes)return;
    }
    const {topic,issue}=row;
    const supportedNow=rows=>rows.some(r=>r.topic===topic&&r.issue===issue);
    if(!supportedNow(tasks))return;
    const ctl=controller=new AbortController();
    const guard=setInterval(()=>{if(!allowed())ctl.abort()},200);
    guard.unref();
    try{
      let p,source='rules';
      if(fresh&&generate){
        const time=AbortSignal.timeout(8500);
        try{
          const candidate=await generate(topic,issue,AbortSignal.any([time,ctl.signal]));
          if(!time.aborted&&validRecipe(topic,candidate)){p=candidate;source='local'}
        }catch{/* No retry or network fallback. */}
      }
      if(ctl.signal.aborted||!allowed())return;
      p??=recipe(topic,issue,today);
      const result=await evaluate(topic,p,ctl.signal);
      if(!outcomes.includes(result)||ctl.signal.aborted||!allowed()||kday(clock())!==today||
        !supportedNow(supported(d,clock())))return;
      const stored=d.prepare('UPDATE didi_lab_reviews SET mode=?,voice=?,tool=?,source=?,result=? '+
        'WHERE day=? AND version=? AND topic=? AND issue=? AND result IS NULL')
        .run(p.change,p.voice,p.tool,source,result,today,version,topic,issue);
      if(stored.changes)return {source,result};
    }finally{clearInterval(guard);controller=undefined}
  }
  function check(){
    return active??=run().catch(()=>undefined).finally(()=>{active=undefined});
  }
  if(timers){
    timer=setInterval(check,180000);
    timer.unref();
  }
  return {busy,check,stop(){closed=true;clearInterval(timer);controller?.abort()}};
}
