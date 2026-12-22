// Run on the application host. Never print prompts, answers or account ids.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {createCasebook} from '../src/didi-casebook.mjs';
const bytes=readFileSync('data/reader-31101-20261222-153620.json');
if(createHash('sha256').update(bytes).digest('hex')!=='a3ba89201c133696760e485ff334eba47ec11d723e438cca30f25ad9795d7bb5')
  throw Error('Check the handbook edition before inspecting lessons.');
const rows=createCasebook(join(homedir(),'.config','didi-agent')).report(JSON.parse(bytes));
if(!process.argv.includes('--summary'))console.table(rows);
console.log(JSON.stringify({groups:rows.length,active:rows.filter(r=>r.active).length,
  review:rows.filter(r=>r.review).length,uses:rows.reduce((n,r)=>n+r.hits,0)}));
