import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {advise,validate,requestBody} from '../src/didi-counsel.mjs';
import {taxTopic,taxContext} from '../src/didi-tax-guide.mjs';
import {concepts,recentFacts} from '../src/didi-agent-dialog.mjs';

const index={hashes:Array(12).fill('abcdef123456'),chapters:Array.from({length:11},(_,i)=>({
  sections:Array.from({length:12},(_,j)=>({title:'rule '+i+'.'+j,page:i+1,lines:['근거를 확인한다']}))
}))};
const dir=mkdtempSync(join(tmpdir(),'didi-topic-'));
const day=Date.parse('2026-12-22T03:00Z');
const ask=(question,previous,local=true)=>advise({index,question,previous,dir,local,id:'test',now:day});
const raw='내가 내년 소득세 신고일까지 수익을 3천만원 이상 찍어야 한다는데 소득세도 수익별로 구간이 있어?';
const prev={topics:['찾근','대기 바꿈'],facts:['1부','본인 순번 근무']};
const original=global.fetch;
const sent=[];
const response='종합소득세는 과세표준별로 초과한 부분에만 높은 세율을 적용해요. 일반적으로 전년도 소득을 다음 해에 신고해요.';
global.fetch=async(url,opts)=>{
  sent.push(JSON.parse(JSON.parse(opts.body).messages[0].content));
  return {ok:true,json:async()=>({stop_reason:'end_turn',content:[{type:'text',text:JSON.stringify({answer:response})}]})};
};
try{
  const local=await ask(raw,prev,false);
  assert.equal(local.guide,'income-tax');
  assert.match(local.answer,/과세표준/);assert.match(local.answer,/다음 해/);
  assert(!local.counsel&&!local.answer.includes('수칙'));
  const thanks=await ask('고마워',local.context);
  const next=await ask('그럼 전체에 붙는 거야?',thanks.context);
  assert.match(next.answer,/넘는 부분/);
  assert.match((await ask('예로 보여줘',next.context)).answer,/2025년 귀속/);
  const taxTurn=await ask('수입이 늘면 세금도 그만큼 늘어?',prev);
  assert.equal(taxTurn.guide,'income-tax');
  const base=await ask('내가 번 돈이 다 과세 대상은 아니란 거야?',taxTurn.context);
  assert.match(base.answer,/필요경비/);
  assert.match((await ask('그럼 주유비는?',base.context)).answer,/영수증/);
  assert(!(await ask('그럼 이번달 수익 얼마야?',base.context)).guide);
  assert(!(await ask('부가세도 세금이야?',base.context)).guide);
  assert.match((await ask('올해 수익도 포함돼?',local.context)).answer,/과세표준|소득/);
  assert.equal((await ask('벌당 근무시간은?',local.context)).counsel.sources[0].id,'8.1');
  assert.equal((await ask('오늘 지각이라는데?',prev)).counsel,undefined);
  assert.equal((await ask('지금 손님한테 어떻게 사과할까?',prev)).context.topics[0],'일반 상담');
  const q=raw.replace(/\s/g,'');
  const task={...taxTopic(q),concepts:concepts(q),previous:taxContext({topics:['종합소득세'],facts:['가상회원']})};
  assert(!requestBody(task).includes('가상회원'));
  assert.deepEqual(recentFacts({facts:['가상회원','저축']}),['저축']);
  assert(validate({answer:response},task));
  for(const period of ['올해 1년 동안','전년도 1월부터 12월까지','올해 1년치'])
    assert(validate({answer:'과세표준을 기준으로 구간을 넘는 부분을 봐요. '+period+' 번 소득이에요.'},task),period);
  for(const bad of ['15%','2년 동안','11년 동안','1년 동안 5만원','10월부터 12월까지','３천만 원'])
    assert(!validate({answer:response+' '+bad},task),bad);
  for(const answer of ['총수입에 15%예요.','저는 AI예요.','개정안 수칙을 확인해 주세요.','계좌번호를 주세요.'])assert(!validate({answer},task));
  writeFileSync(join(dir,'enabled'),'rules-v1');
  writeFileSync(join(dir,'anthropic.key'),'sk-ant-'+'x'.repeat(65),{mode:0o600});
  for(const prefix of ['로그인','비 밀 번 호','해킹','휴가 신청자 명단','휴무 신청한 사람','토큰','연락처','전화번호','010-1234-5678','API key']){
    const blocked=await ask(prefix+' '+raw,prev,false);assert.equal(blocked.guide,undefined);
  }
  assert.equal(sent.length,0);
  if(process.platform!=='win32'){
    const live=await ask(raw,prev,false);
    assert.equal(live.answer,response);
    assert.equal(sent.length,1);
    assert.deepEqual(sent[0].topics,['종합소득세']);
    assert(!/찾근|대기 바꿈|찍어야|3천만원/.test(JSON.stringify(sent)));
    await ask('손님이 화났을 때 어떻게 사과할까?',prev,false);
    assert.equal(sent.length,2);assert(sent[1].concepts.includes('사과'));
  }
  console.log('topic switch, context, privacy and tax guidance OK');
}finally{global.fetch=original;rmSync(dir,{recursive:true,force:true});}
