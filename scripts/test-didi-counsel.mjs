import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {advise,agentEnabled,requestBody,reserve,selectRules,validate} from '../src/didi-counsel.mjs';

// A synthetic index only. No private rules, account data or production calls.
const index={hashes:Array(12).fill('abcdef123456'),chapters:Array.from({length:11},(_,i)=>({
  sections:Array.from({length:12},(_,j)=>({title:'section '+i+'.'+j,page:i+1,
    lines:Array.from({length:15},(_,k)=>'자료 행 번호 '+k+'일')}))
}))};
const dir=mkdtempSync(join(tmpdir(),'didi-test-'));
const ask=(question,previous)=>advise({index,question,previous,dir,local:true,now:Date.parse('2026-12-22T03:00Z')});
try{
 const activity=[];
 const first=await advise({index,question:'벌당 규정이 어떻게 되지?',dir,local:true,notify:k=>activity.push(k),now:Date.parse('2026-12-22T03:00Z')});
 assert.deepEqual(activity,['lookup']);
 assert.deepEqual(first.counsel.sources.map(x=>x.id),['8.1','8.0']);
 assert.equal(first.counsel.sources[0].lines.length,5);
 const winter=await ask('그럼 겨울에는?',first.context);
 assert.deepEqual(winter.counsel.labels,['벌당번','동계']);
 const rain=await ask('우천에 두 바퀴 전화 조퇴하면?');
 const one=await ask('그럼 한 바퀴?',rain.context);
 assert.deepEqual(one.counsel.sources.map(x=>x.id),['6.0','6.1']);
 assert(one.counsel.labels.includes('전화')&&!one.counsel.labels.includes('두 바퀴'));
 assert.equal((await ask('그럼 겨울에는?')).counsel,undefined);
 assert.equal((await ask('내일 벌당 규정')).counsel,undefined);
 assert.equal((await ask('배치 휴무면 대바 가능?')).counsel,undefined);
 assert((await ask('2027년 1월 1일 지각')).counsel);
 for(const q of ['비밀번호랑 벌당','휴가 신청자 명단','전화번호와 조퇴','로그인 후 출근 보고'])assert.equal(selectRules(index,q),undefined);
 const s=selectRules(index,'가상회원의 벌당 규정', {topics:['유출금지'],facts:['자료비공개']});
 assert(!/가상회원|유출금지|자료비공개/.test(requestBody(s)));
 assert(!validate({answer:'55일',refs:['8.1']},s));
 assert(!validate({answer:'1일',refs:['9.1']},s));
 assert(validate({answer:'11일',refs:['8.1']},s));
 const flag=join(dir,'enabled'),log=join(dir,'usage.json');
 assert(!agentEnabled(dir));
 writeFileSync(flag,'rules-v1');writeFileSync(join(dir,'anthropic.key'),'sk-ant-'+'x'.repeat(65),{mode:0o600});
 if(process.platform!=='win32'){
  for(let i=0;i<6;i++)assert(reserve(dir,'one'));
  assert(!reserve(dir,'one'));
  for(let i=6;i<80;i++)assert(reserve(dir,'member'+i));
  assert(!reserve(dir,'overflow'));
  assert(!readFileSync(log,'utf8').includes('member'));
  writeFileSync(log,'{');
  assert.throws(()=>reserve(dir,'two'));
 }
 writeFileSync(flag,'off');assert(!reserve(dir,'two'));
 console.log('Didi rules agent scope, privacy, context, guardrails, stop OK');
}finally{rmSync(dir,{recursive:true,force:true});}
