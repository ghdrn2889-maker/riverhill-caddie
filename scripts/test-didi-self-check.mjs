import test from 'node:test';
import assert from 'node:assert/strict';
import {nextRun,startDidiChecks,offlineCheck} from '../src/didi-self-check.mjs';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {candidateGroups,guardProposals} from '../src/didi-probe.mjs';
const at=(day,time)=>Date.parse('2026-12-'+day+'T'+time+'+09:00');
test('checks run at 04:25 KST including the change of day',()=>{
  assert.equal(nextRun(at(21,'04:24')),at(21,'04:25'));
  assert.equal(nextRun(at(21,'04:25')),at(22,'04:25'));
  assert.equal(nextRun(at(21,'23:59')),at(22,'04:25'));
});
test('recommendations remain paused after failed checks until the same seed passes',async t=>{
  const directory=mkdtempSync(path.join(tmpdir(),'didi-simulation-'));
  t.after(()=>rmSync(directory,{recursive:true,force:true}));
  let now=at(21,'23:59'),ok=false;
  const seeds=[];
  const instance=startDidiChecks({directory,clock:()=>now,timers:false,probe:null,log:()=>{},disabled:false,
    run:async seed=>{seeds.push(seed);return {seed,ok}}});
  assert.equal(instance.allowed(),false);
  await Promise.all([instance.check(),instance.check()]);
  assert.equal(seeds.length,1);
  assert.equal(instance.allowed(),false);
  now=at(22,'00:59');ok=true;await instance.check();
  assert.equal(seeds[0],seeds[1]);assert.equal(instance.allowed(),true);
  const record=JSON.parse(readFileSync(path.join(directory,'didi-check.json'),'utf8'));
  assert.equal(record.next,at(22,'04:25'));assert.equal(record.history.length,2);
  now+=27*3600000;assert.equal(instance.allowed(),false);
  instance.stop();assert.equal(instance.allowed(),false);
});
test('isolated synthetic worker checks both routing and opt-in practice',async()=>{
  const result=await offlineCheck(89);
  assert.equal(result.ok,true,JSON.stringify(result));assert.equal(result.learning,true);
});
test('two conversations are needed and a rejected suggestion cannot suppress a denial',async t=>{
  const directory=mkdtempSync(path.join(tmpdir(),'didi-test-'));
  t.after(()=>rmSync(directory,{recursive:true,force:true}));
  const a=[{id:'H01.1',group:'pay'},{id:'H01.2',group:'pay'}];
  assert.deepEqual(candidateGroups(a),[]);
  a.push({id:'V009.2',group:'pay'});
  let now=at(21,'03:55');
  let model={ready:true,held:candidateGroups(a),failed:3};
  const quality=startDidiChecks({directory,clock:()=>now,run:async()=>({ok:true}),timers:false,
    disabled:false,log:()=>{},probe:async()=>model});
  const read=guardProposals(async ({tags})=>tags,quality.hold);
  await quality.check();
  assert.equal(await read({tags:['부별내역']}),null);
  for(const tags of [['다른회원'],['실제변경','번돈'],['우천대비'],['화면이동']])
    assert.deepEqual(await read({tags}),tags);
  now=at(21,'04:26');model={ready:true,held:[],failed:0};
  await quality.check();
  assert.deepEqual(await read({tags:['부별내역']}),['부별내역']);
  quality.stop();
});
