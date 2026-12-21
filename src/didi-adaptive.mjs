// Closed vocabulary online ranking. No transcript, text features, facts,
// query dates, tools or reason for leave cross this boundary.
import {randomUUID} from 'node:crypto';
import {initEvidence,evidenceFor} from './didi-evidence.mjs';
const days=86400000, keep=90*days;
const topics=['off','work','weather','photo','money','notes'];
const modes=['back','vague','repair'];
const problems=['unknown','retry','repeat','correction','clarify','brief','warm','normal','missing','period','negative'];
const styles=['brief','warm','normal'];
const validPair=key=>{
  if(typeof key!=='string')return false;
  const [mode,a,b,...rest]=key.split('/');
  return !rest.length&&modes.includes(mode)&&topics.includes(a)&&topics.includes(b)&&a!==b;
};
const validIssue=key=>{
  if(typeof key!=='string')return false;
  const [problem,topic,...rest]=key.split('/');
  return !rest.length&&problems.includes(problem)&&(topic==='other'||topics.includes(topic));
};
const active="JOIN users u ON u.id=s.member AND u.status='active' AND u.role='member'";
const live='JOIN didi_adaptation a ON s.member=a.member';
function matrix(d,key,now) {
  return d.prepare('SELECT s.member,s.choice,s.applied FROM didi_signals s '+live+' '+active+
    ' WHERE s.pattern=? AND s.stamp>? AND a.stamp>? ORDER BY s.rowid DESC').all(key,now-keep,now-keep);
}
// Replay the unmodified order on real selections. A single member contributes
// at most two observations and has only one vote, even if they use Didi all day.
export function evaluateOrder(rows){
  const members=new Map();
  for(const r of rows){
    if(!members.has(r.member))members.set(r.member,[]);
    const recent=members.get(r.member);
    if(recent.length<2)recent.push(r.choice);
  }
  const votes=[...members.values()];
  const n=votes.length;
  const older=votes.filter(v=>v.every(x=>x===1));
  const evidence=older.reduce((sum,v)=>sum+v.length,0);
  const recent=rows.slice(0,5);
  const reversed=new Set(recent.filter(r=>r.applied&&r.choice===0).map(r=>r.member)).size>=2;
  // A tie, conflicting votes, expired evidence or two independent reversals
  // withdraw the change without waiting for a scheduled batch.
  const promote=!reversed&&older.length>=3&&evidence>=5&&older.length/n>=.8;
  return {n,promote,reversed};
}

export function createAdaptiveStore({storage,clock=Date.now,disabled=process.env.DIDI_ADAPTIVE_OFF==='1'}){
  let next=0,initialized=false;
  function open(){
    const d=storage(),now=clock();
    if(!initialized){
      d.exec('CREATE TABLE IF NOT EXISTS didi_adaptation(member INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, epoch TEXT NOT NULL, style TEXT NOT NULL, stamp INTEGER NOT NULL);'+
        'CREATE TABLE IF NOT EXISTS didi_signals(member INTEGER NOT NULL REFERENCES didi_adaptation(member) ON DELETE CASCADE, pattern TEXT NOT NULL, choice INTEGER NOT NULL, applied INTEGER NOT NULL, stamp INTEGER NOT NULL);'+
        'CREATE INDEX IF NOT EXISTS didi_signal_key ON didi_signals(pattern,member,stamp)');
      initEvidence(d);
      initialized=true;
    }
    if(now>=next){
      d.prepare('DELETE FROM didi_signals WHERE stamp<=?').run(now-keep);
      d.prepare('DELETE FROM didi_lessons WHERE stamp<=? OR member IN (SELECT member FROM didi_adaptation WHERE stamp<=?)').run(now-keep,now-keep);
      d.prepare('DELETE FROM didi_adaptation WHERE stamp<=?').run(now-keep);
      next=now+days;
    }
    return d;
  }
  function set(uid,enabled,style='normal'){
    if(!styles.includes(style)||typeof enabled!=='boolean'||disabled&&enabled)return false;
    const d=open();
    if(enabled){
      d.prepare('DELETE FROM didi_lessons WHERE member=? AND NOT EXISTS (SELECT 1 FROM didi_adaptation WHERE member=? AND stamp>?)').run(uid,uid,clock()-keep);
      d.prepare('DELETE FROM didi_adaptation WHERE member=? AND stamp<=?').run(uid,clock()-keep);
      d.prepare('INSERT INTO didi_adaptation(member,epoch,style,stamp) VALUES(?,?,?,?) ON CONFLICT(member) DO UPDATE SET style=excluded.style,stamp=excluded.stamp')
        .run(uid,randomUUID(),style,clock());
    }else {
      d.prepare('DELETE FROM didi_lessons WHERE member=?').run(uid);
      d.prepare('DELETE FROM didi_signals WHERE member=?').run(uid);
      d.prepare('DELETE FROM didi_adaptation WHERE member=?').run(uid);
    }
    return true;
  }
  function connect(uid){
    if(disabled)return;
    const d=open();
    const saved=d.prepare('SELECT style,epoch FROM didi_adaptation WHERE member=? AND stamp>?').get(uid,clock()-keep);
    const epoch=saved?.epoch;
    function record(pattern,choice=0,applied=false){
      if(!epoch||!(validPair(pattern)||validIssue(pattern))||![0,1].includes(choice))return;
      // A turn started before revocation cannot recreate the profile or vote.
      const now=clock();
      const result=d.prepare('INSERT INTO didi_signals(member,pattern,choice,applied,stamp) SELECT a.member,?,?,?,? FROM didi_adaptation a JOIN users u ON a.member=u.id '+
        "WHERE a.member=? AND a.epoch=? AND a.stamp>? AND u.status='active' AND u.role IN ('member','admin')")
        .run(pattern,choice,Number(applied===true),now,uid,epoch,now-keep);
      if(!result.changes)return;
      if(validPair(pattern))d.prepare('UPDATE didi_adaptation SET stamp=? WHERE member=? AND epoch=?').run(now,uid,epoch);
      d.prepare('DELETE FROM didi_signals WHERE rowid IN (SELECT rowid FROM didi_signals WHERE member=? AND pattern=? ORDER BY rowid DESC LIMIT -1 OFFSET 5)').run(uid,pattern);
    }
    return {epoch,style:saved?.style,record,evidence:evidenceFor(d,uid,epoch,clock),
      voice(style){
        if(epoch&&styles.includes(style))return d.prepare('UPDATE didi_adaptation SET style=?,stamp=? WHERE member=? AND epoch=?')
          .run(style,clock(),uid,epoch).changes===1;
      },
      order(key){
        if(!validPair(key))return;
        const mine=epoch?d.prepare('SELECT choice FROM didi_signals WHERE member=? AND pattern=? AND stamp>? ORDER BY rowid DESC LIMIT 2').all(uid,key,clock()-keep):[];
        if(mine.length)return mine.length===2&&mine.every(r=>r.choice===1)?'personal':'recent';
        return evaluateOrder(matrix(d,key,clock())).promote?'shared':'recent';
      }
    };
  }
  return {set,connect};
}

// Session learning is available without a database. Only an explicit opt-in
// allows evidence to survive the conversation. Read/write failures fail soft.
export function adaptDialogue(state,store,uid){
  let member;
  try{member=store?.connect(uid);}catch{}
  const epoch=member?.epoch;
  const local=state.personal?.epoch===epoch&&state.personal?state.personal:
    {epoch,style:'normal',order:new Map(),lastChoice:new Map(),variant:0};
  state.personal=local;
  if(epoch)local.style=member.style;
  const issue=(code,subject)=>{
    const topic=subject||(state.agent?.current==='days'?'off':['money','target','trend'].includes(state.agent?.current)?'money':state.history[0]?.kind||'other');
    try{member?.record(code+'/'+topic);}catch{}
  };
  state.rank=(picks,mode)=>{
    if(picks.length!==2)return picks;
    const [first,second]=picks;
    const key=[mode,first.kind,second.kind].join('/');
    if(!validPair(key))return picks;
    // Keep button positions stable for a repeated pair in this conversation.
    // A personal preference must never count as a shared experiment.
    if(!local.order.has(key)){
      let source;
      try{source=member?.order(key);}catch{}
      local.order.set(key,source||'recent');
    }
    const source=local.order.get(key);
    state.preferredKind=local.lastChoice.get(key);
    state.promptInfo={key,older:second.kind,applied:source==='shared',epoch};
    return source==='recent'?picks:[second,first];
  };
  state.picked=f=>{
    const info=state.lastPrompt;
    if(!info||info.epoch!==epoch||!state.picks.includes(f))return;
    state.lastPrompt=null;
    const older=f.kind===info.older;
    local.lastChoice.set(info.key,f.kind);
    try{member?.record(info.key,Number(older),info.applied);}catch{}
  };
  return {
    evidence:member?.evidence,
    get style(){return local.style;},
    get status(){return member?{enabled:!!epoch,style:local.style}:undefined;},
    variant(){const v=local.variant;local.variant=(v+1)%3;return v;},
    change(style){
      local.style=style;
      local.variant=0;
      issue(style);
      if(epoch)try{return member.voice(style);}catch{return false;}
      return true;
    },
    issue
  };
}

// Only thresholded, translated labels are shown to operators. Never display
// IDs, dates, per-person votes or unknown strings read out of a database.
export function reviewAdaptation(d,now=Date.now()){
  if(!d.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='didi_signals'").get())return [];
  const names={off:'휴무',work:'순번',weather:'날씨',photo:'사진',money:'정산',notes:'일지',other:'기타',
    negative:'다른 뜻으로 평가',missing:'근거 부족',period:'기간 불일치',
    back:'이전 이야기',vague:'모호한 지시',repair:'선택 정정',unknown:'의도 미확인',retry:'재해석 요청',repeat:'같은 조건으로 재질문',correction:'정정',clarify:'되묻기',
    warm:'다정한 말투 요청',brief:'짧은 말투 요청',normal:'기본 말투 요청'};
  const keys=d.prepare('SELECT s.pattern,count(DISTINCT s.member) AS n FROM didi_signals s '+live+' '+active+
    ' WHERE s.stamp>? AND a.stamp>? GROUP BY s.pattern HAVING count(DISTINCT s.member)>=3 ORDER BY n DESC').all(now-keep,now-keep);
  return keys.filter(r=>validPair(r.pattern)||validIssue(r.pattern)).map(({pattern,n})=>{
    const [mode,a,b]=pattern.split('/');
    const decision=b&&evaluateOrder(matrix(d,pattern,now));
    return {신호:names[mode],주제:b?names[a]+'·'+names[b]:names[a],회원수:n,
      반영:!b?'검토':decision.reversed?'기본 순서 복귀':decision.promote?names[b]+' 먼저':'기본 순서'};
  });
}
