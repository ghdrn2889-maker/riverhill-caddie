import {validPeriod} from './didi-dates.mjs';

// Restart recovery for one open analysis. This is separate from optional
// feedback and has no training consumers. Persist no user-provided quantity,
// free text, health category, credentials, name, goal or previous result.
const month=m=>validPeriod(m)&&m.length===7;
const idOK=id=>typeof id==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id);
function checked(t){
  if(!t||!['income','net','expenses'].includes(t.metric)||typeof t.tip!=='boolean'||t.pendingSim||t.whatIf)return;
  const values={metric:t.metric,tip:t.tip};
  if(t.count!==undefined){
    if(!Number.isInteger(t.count)||t.count<3||t.count>12)return;
    values.count=t.count;
    values.includeCurrent=t.includeCurrent===true;
  }else{
    if(!month(t.from)||!month(t.until)||t.from>t.until)return;
    values.from=t.from;values.until=t.until;
  }
  if(t.focus!==undefined){
    if(!month(t.focus)||t.focus<t.from||t.focus>t.until)return;
    values.focus=t.focus;
  }
  for(const k of ['pendingReason','analysis','ranked'])if(t[k]===true)values[k]=true;
  return values;
}

export function createWindowStore(db){
  let initialized,pruned=0;
  const run=fn=>{
    try{
      const d=db();
      if(initialized!==d){
        d.exec('CREATE TABLE IF NOT EXISTS didi_windows(thread TEXT PRIMARY KEY, member INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL, filters TEXT NOT NULL)');
        initialized=d;
      }
      return fn(d);
    }catch{/* optional cache. An outage must not expose another room. */}
  };
  const remove=(uid,id)=>idOK(id)&&run(d=>d.prepare('DELETE FROM didi_windows WHERE thread=? AND member=?').run(id,uid));
  const prune=now=>run(d=>{
    if(pruned>now)return;
    d.prepare('DELETE FROM didi_windows WHERE expires<=?').run(now);
    pruned=now+60000;
  });
  return {
    remove,prune,
    clear:uid=>run(d=>d.prepare('DELETE FROM didi_windows WHERE member=?').run(uid)),
    load(uid,id,now){
      if(!idOK(id))return;
      return run(d=>{
        const r=d.prepare('SELECT filters,expires FROM didi_windows WHERE thread=? AND member=? AND expires>?').get(id,uid,now);
        if(!r||r.expires>now+1800000)return;
        const trend=checked(JSON.parse(r.filters));
        if(trend)return {uid,frames:[],expires:r.expires,agent:{current:'trend',trend}};
      });
    },
    save(uid,id,expires,agent){
      if(!idOK(id))return;
      const trend=agent?.current==='trend'?checked(agent.trend):undefined;
      if(!trend)return remove(uid,id);
      run(d=>d.prepare('INSERT INTO didi_windows(thread,member,expires,filters) VALUES(?,?,?,?) '+
        'ON CONFLICT(thread) DO UPDATE SET expires=excluded.expires,filters=excluded.filters WHERE member=excluded.member')
        .run(id,uid,expires,JSON.stringify(trend)));
    }
  };
}
