import assert from 'node:assert/strict';
import {mkdtempSync, mkdirSync, writeFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {projectBoard,loadPolicy} from '../src/verified-board.mjs';
const root=mkdtempSync(join(tmpdir(),'v8-clock-'));
try {
for (const dir of ['v2','v8/state']) mkdirSync(join(root,dir),{recursive:true});
const put=(path,obj)=>writeFileSync(join(root,path),typeof obj==='string'?obj:JSON.stringify(obj));
const now=Date.now();
const grid=[{pos:1,time:'10:06',course:'OUT'},{pos:2,time:'10:13',course:'IN'},{pos:3,time:'10:27',course:'IN'}];
const slots=Object.fromEntries(['10:06','10:13','10:20','10:27'].map(t=>[t,['OUT','IN']]));
const b={part:'2',at:now-3000,freshAt:now-3000,targetISO:'2026-12-24',articleId:'31157',partArticleId:'31157',
  teeGrid:grid,teeTimes:grid.map(r=>r.time),cut:3,teamCount:3,cutoffPosition:3,roster:['a','b','c'],rosterReliable:true};
const rule={basis:'local',part:b.part,day:b.targetISO,version:b.at,post:b.articleId,proof:['31130','31152','31157'],axis:[606,613,620,627],
  before:[[1,606,0],[2,613,1],[3,627,1]],after:[[1,606,0],[2,613,1],[3,627,1]]};
const original=structuredClone(b);
const data={schema:1,scope:'time-only',at:now,active:{2:rule}};
put('v2/mode','hybrid');put('v8/mode','enabled');put('v8/state/health.json',{at:now,mode:'validated-time',ok:true});
put('v8/state/policy.json',data);
const view=(at=now)=>projectBoard(b,loadPolicy(at,root)?.[2],slots);
assert.equal(view().teeGrid[1].time,'10:13');
assert.equal(view().teeGrid,b.teeGrid);
assert.equal(projectBoard(b,{...rule,basis:'pattern'},slots),b);
const promoted={...rule,basis:'pattern',proof:['1','2','3','4','5',...rule.proof]};
assert.deepEqual(projectBoard(b,promoted,slots).teeTimes,Object.keys(slots));
assert.equal(projectBoard(b,{...rule,after:[[1,606,0],[2,620,1],[3,627,1]]},slots),b);
assert.deepEqual(view().teeTimes,Object.keys(slots));
assert.equal(view().roster,b.roster);
assert.equal(view(now+76000),b);
for(const patch of [{at:now},{adminCorrected:true},{locked:true},{gridFlaw:'x'},{swaps:[1]},{uncertain:true},
    {part:'3'},{partArticleId:'31158'},{teamCount:4},{cut:4},{internCount:1},{targetISO:'2026-12-25'}]){
  const alt={...b,...patch};
  assert.equal(projectBoard(alt,rule,slots),alt);
}
assert.equal(projectBoard(b,rule,{}),b);
assert.equal(projectBoard(b,{...rule,after:[[1,606,1],...rule.after.slice(1)]},slots),b);
put('v8/state/policy.json',{...data,active:{}});
assert.equal(view(),b);
put('v8/state/policy.json','{');
assert.equal(view(),b);
put('v8/state/policy.json',data);
put('v2/mode','original');assert.equal(view(),b);
put('v2/mode','hybrid');assert.notEqual(view(),b);
put('v8/mode','off');assert.equal(view(),b);
assert.deepEqual(b,original);
console.log('verified read, stale guard, rollback, protected fields: OK');
} finally {rmSync(root,{recursive:true,force:true})}
