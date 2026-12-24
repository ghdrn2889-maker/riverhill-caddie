// Disposable read projection for the live timetable. No persistence, jobs or notification side effects.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const directory = path.join(os.homedir(), 'caddy-board-shadow');
const hm = n => String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
const minute = s => /^(?:[01]?\d|2[0-3]):[0-5]\d$/.test(s) ? Number(s.split(':')[0])*60+Number(s.slice(-2)) : -1;
const same = (a,b) => JSON.stringify(a) === JSON.stringify(b);
export function loadPolicy(now = Date.now(), root = directory) {
  try {
    const read = file => fs.readFileSync(path.join(root,file),'utf8').trim();
    if (read('v2/mode') !== 'hybrid' || read('v8/mode') !== 'enabled') return null;
    const h = JSON.parse(read('v8/state/health.json'));
    const r = JSON.parse(read('v8/state/policy.json'));
    if (r.schema!==1 || r.scope!=='time-only' || h.ok!==true || h.mode!=='validated-time' ||
        h.at!==r.at || !Number.isSafeInteger(r.at) || now<r.at || now-r.at>75000) return null;
    return r.active;
  } catch { return null; }
}
export function projectBoard(b, rule, slots) {
  try {
    if (!rule || !slots || rule.day!==b.targetISO || rule.part!==b.part || !/^[123]$/.test(b.part) ||
        rule.post!==b.partArticleId || rule.post!==b.articleId || rule.version!==b.at || b.at!==b.freshAt ||
        !Number.isSafeInteger(b.at) || !b.rosterReliable || b.adminCorrected || b.gridFlaw || b.uncertain ||
        b.internTees?.length || b.internCount || b.leaveGap || b.swaps?.length || b.locked ||
        !['local','calendar','pattern'].includes(rule.basis) || !Array.isArray(rule.proof) ||
        rule.proof.length<({local:3,calendar:7,pattern:8})[rule.basis] || new Set(rule.proof).size!==rule.proof.length ||
        rule.proof.at(-1)!==rule.post || rule.proof.some(v=>!(/^\d+$/.test(v)))) return b;
    const axis = rule.axis;
    if (!Array.isArray(axis) || axis.length<4 || axis.length>100 ||
        axis.some((m,i)=>!Number.isInteger(m)||m<300||m>=1260||(i&&axis[i-1]>=m)) ||
        !same(Object.keys(slots).sort(),axis.map(hm)) ||
        axis.some(m=>!Array.isArray(slots[hm(m)]) || !slots[hm(m)].length)) return b;
    const before=b.teeGrid.map(t=>[t.pos,minute(t.time),['OUT','IN'].indexOf(t.course)]);
    const n=before.length;
    if (!n || n>180 || n!==b.cut || n!==b.teamCount || n!==b.cutoffPosition || b.roster.length<n ||
        !same(before,rule.before) || rule.after.length!==n) return b;
    if (!same(before, rule.after)) return b;
    let last=-1;
    for(let i=0;i<n;i++){
      const [pos,t,side]=rule.after[i];
      if(pos!==i+1 || before[i][0]!==pos || before[i][2]!==side || (side!==0&&side!==1) ||
          !axis.includes(t) || !slots[hm(t)].includes(side?'IN':'OUT') || t*2+side<=last)return b;
      last=t*2+side;
    }
    const times=b.teeTimes.map(minute);
    if(times.some(t=>!axis.includes(t)))return b;
    const tick=axis.map(hm);
    return same(tick,b.teeTimes) ? b : {...b,teeTimes:tick};
  } catch {return b;}
}
