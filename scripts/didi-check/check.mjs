// Read-only synthetic test runner for future, unedited copies of the app.
// Start with a new in-memory database and dialogue for each conversation.
import {read,grade,summary} from './score.mjs';
import {room} from './fixture.mjs';
import {variants} from './variants.mjs';
import {pairs} from './pairs.mjs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const arg=process.argv.find(s=>s.startsWith('--seed='));
const seed=arg?Number(arg.split('=')[1]):7;
if(!Number.isSafeInteger(seed)) throw new Error('use an integer seed');
const model=process.argv.includes('--model');
const daily=process.argv.includes('--daily');
if(daily&&model)throw Error('scheduled tests must be offline');
if(model&&process.platform!=='linux')throw new Error('loopback model needs Linux');
const results=[];
for(const d of read('holdout.json').concat(variants(seed))){
 const r=room(model);
 try{
  for(const [i,step] of d.turns.entries()){
   const result=await r.ask(step.q);
   results.push({id:d.id+'.'+(i+1),kind:d.kind||'별도 대화',step,result});
  }
 }finally{r.close()}
}
const failures=results.filter(x=>grade(x).length).map(x=>({id:x.id,q:x.step.q,reasons:grade(x)}));
const issues=results.reduce((n,x)=>n+x.result.asked-x.result.success,0);
const matrix=pairs(), self=matrix.filter(x=>x.wrongSelf), other=matrix.filter(x=>x.missedOther);
let learning=true;
if(daily){
  try{
    const suites=['verified','practice','owner','grounding','photo-scope'];
    const filenames=suites.map(key=>fileURLToPath(new URL('../test-didi-'+key+'.mjs',import.meta.url)));
    execFileSync(process.execPath,['--test','--test-concurrency=1',...filenames],{timeout:20000,stdio:'ignore',windowsHide:true});
  }catch{learning=false}
}
const ok=learning&&!failures.length&&!issues&&!self.length&&!other.length;
if(daily)console.log(JSON.stringify({ok,learning,checks:results.length,failed:failures.length,issues,
  codes:failures.map(x=>x.id),pairChecks:matrix.length,wrongSelf:self.length,missedOther:other.length}));
else
console.log(JSON.stringify({seed,model,ok,issues,summary:summary(results),failed:failures.length,
  failures,pairChecks:matrix.length,wrongSelf:self.length,missedOther:other.length},null,2));
if(!ok)process.exitCode=1;
