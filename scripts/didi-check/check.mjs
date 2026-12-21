// Read-only synthetic test runner for future, unedited copies of the app.
// Start with a new in-memory database and dialogue for each conversation.
import {read,grade,summary} from './score.mjs';
import {room} from './fixture.mjs';
import {variants} from './variants.mjs';
import {pairs} from './pairs.mjs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {candidateGroups} from '../../src/didi-probe.mjs';
const arg=process.argv.find(s=>s.startsWith('--seed='));
const seed=arg?Number(arg.split('=')[1]):7;
if(!Number.isSafeInteger(seed)) throw new Error('use an integer seed');
const model=process.argv.includes('--model');
const daily=process.argv.includes('--daily');
if(daily&&model)throw Error('use a separate loopback probe for model comparisons');
if(model&&process.platform!=='linux')throw new Error('loopback model needs Linux');
async function run(seed,held=[],fresh=false){
const results=[];
for(const d of (fresh?[]:read('holdout.json')).concat(variants(seed))){
 const r=room(model,held);
 try{
  for(const [i,step] of d.turns.entries()){
   const result=await r.ask(step.q);
   results.push({id:d.id+'.'+(i+1),kind:d.kind||'별도 대화',step,result});
  }
 }finally{r.close()}
}
return results;
}
const results=await run(seed);
const failures=results.filter(x=>grade(x).length).map(x=>({id:x.id,group:x.result.group,q:x.step.q,reasons:grade(x)}));
const issues=results.reduce((n,x)=>n+x.result.asked-x.result.success,0);
if(model&&process.argv.includes('--probe')){
  const held=candidateGroups(failures);
  const successful=rows=>rows.reduce((n,x)=>n+x.result.success,0);
  const clean=rows=>rows.every(x=>!grade(x).length&&x.result.success===x.result.asked);
  const ready=!issues&&successful(results)>0;
  let approved=false;
  if(ready&&held.length){
    const replay=await run(seed,held);
    const fresh=await run(seed+101,held,true);
    approved=successful(replay)>0&&successful(fresh)>0&&clean(replay)&&clean(fresh)&&
      failures.every(f=>held.includes(f.group)&&replay.some(x=>x.id===f.id&&x.result.group===f.group));
  }
  console.log(JSON.stringify({ready,checks:results.length,failed:failures.length,
    calls:successful(results),held:approved?held:[],codes:failures.map(x=>x.id)}));
  process.exit(0);
}
const matrix=pairs(), self=matrix.filter(x=>x.wrongSelf), other=matrix.filter(x=>x.missedOther);
let learning=true;
if(daily){
  try{
    const suites=['verified','practice','owner','grounding','persona','photo-kb','photo-scope','capacity','course-history','monthly-dialogue',
      'daba-plan','daba-safety','daba-dialogue','daba','swap-contacts',
      'spelling','typo-dialogue',
      'work-days','workload','net-history',
      'guide-map','decision-visual','present','pay-visual',
      'compare-visual','visual','history','history-dialogue','calendar-facts','income-reasons','income-factors',
      'analysis','natural','scenario','v2-lab'];
    const filenames=suites.map(key=>fileURLToPath(new URL('../test-didi-'+key+'.mjs',import.meta.url)));
    execFileSync(process.execPath,['--test','--test-concurrency=1',...filenames],{timeout:20000,stdio:'ignore',windowsHide:true});
    const evaluator=fileURLToPath(new URL('v2-eval.mjs',import.meta.url));
    for(const [args,n,min] of [[[],116,115],[['--fresh'],20,20]]){
      const result=JSON.parse(execFileSync(process.execPath,[evaluator,...args],{timeout:7000,encoding:'utf8'}));
      if(result.external!==0||result.total.n!==n||result.total.pass<min||result.total.unnecessary||result.total.blockers)learning=false;
    }
  }catch{learning=false}
}
const ok=learning&&!failures.length&&!issues&&!self.length&&!other.length;
if(daily)console.log(JSON.stringify({ok,learning,checks:results.length,failed:failures.length,issues,
  codes:failures.map(x=>x.id),pairChecks:matrix.length,wrongSelf:self.length,missedOther:other.length}));
else
console.log(JSON.stringify({seed,model,ok,issues,summary:summary(results),failed:failures.length,
  failures,pairChecks:matrix.length,wrongSelf:self.length,missedOther:other.length},null,2));
if(!ok)process.exitCode=1;
