import test from 'node:test';
import assert from 'node:assert/strict';
import {didiChat} from '../src/didi.mjs';
import {createDialogue} from '../src/didi-dialogue.mjs';
import {createSwapDirectory,contactRequest,contactCards} from '../src/didi-swap-contacts.mjs';

// All names and phone numbers in this test are synthetic.
const me='가상본인',a='가상가',b='가상나',c='가상다',d='가상라';
const iso='2026-12-22', request='내일 대바 상대 추천해 줘';
const phones={[a]:'010-0000-0000',[b]:'011-000-0000',[d]:'01000000000'};
const names=[c,b,a];
function room(){
  let now=Date.parse('2026-12-21T10:00:00+09:00'),context;
  const calls=[],saved=[],sent=[];
  const dialogue=createDialogue({prune(){},load(){},clear(){},save(...args){saved.push(args);}});
  const directory=createSwapDirectory({official:[me,a,b,c,d],retired:[],
    loadJSON:key=>{assert.equal(key,'roster-phones.json');return phones;}});
  const model=async input=>{sent.push(input);return null;};
  const rows=[me,a,b,c,d].map((name,i)=>({no:i+1,name,work:i===0,phone:'010-9999-9999'}));
  const f={ok:true,me,boardISO:iso,part:'1',board:{1:{cut:1,teams:1,rows}},
    mine:{part:'1',no:1,work:true,cut:1},days:[{iso,isBoard:true,applies:[{name:d,kind:'휴무'}]}]};
  const handler=didiChat({now:()=>now,dialogue,
    getProfile:()=>({board_name:me,caddie_type:'house',part:'1'}),weather:{getDaily:()=>({})},
    swapSafety:()=>({allows:()=>true}),forecastFor:()=>f,
    swapDirectory:chosen=>{calls.push([...chosen]);return directory(chosen);},
    understand:model,ledger:{summary(){assert.fail('unrelated ledger read');}}
  },model);
  async function ask(question,{id=1,status='active',role='member',incoming=context,forget}={}){
    let result;
    await handler({user:{id,status,role},is:()=>true,get:()=>null,body:{question,context:incoming,forget}},
      {set(){},once(){},sendStatus:code=>{result={code};},json:r=>{result=JSON.parse(JSON.stringify(r));}});
    assert.ok(result);
    assert.notEqual(result.code,503);
    const {swapContacts,...other}=result;
    assert.doesNotMatch(JSON.stringify(other),/010-?\d{4}|011-?\d{3}|가상라|selected|swapContacts/);
    assert.doesNotMatch(JSON.stringify(result.context||{}),/가상|phone|names|pending|until/);
    if(id===1&&result.context)context=result.context;
    return result;
  }
  return {ask,calls,rows,dialogue,saved,sent,advance:ms=>{now+=ms;}};
}

test('offers only after eligible picks, exact screenshot follow-up and tap read the same names',async()=>{
  for(const q of ['그 사람들 연락처도 함께 알려줘.','응','네 보여줘','추천한 분들 연락처 보여줘','그분들 전화번호도 알려줘',
     '추천자 연락처 알려줘','그 세 명 다 번호 좀','위에 3명의 전화번호가 뭐야?']){
    const r=room();
    const first=await r.ask(request);
    assert.equal(first.contactOffer.count,3);
    assert.match(first.contactOffer.prompt,/연락처.*까요/);
    assert.equal(first.swapContacts,undefined);
    assert.equal(r.calls.length,0);
    assert.deepEqual(first.presentation.rows.map(row=>row[0]),names.map(name=>name+'님'));
    const second=await r.ask(q);
    assert.deepEqual(second.swapContacts,[{name:c,phone:null},{name:b,phone:'0110000000'},{name:a,phone:'01000000000'}],q);
    assert.equal(second.context.iso,iso);
    assert.equal(second.context.thread,first.context.thread);
    assert.deepEqual(r.calls,[names]);
    assert.deepEqual(r.sent,[]);
    assert.deepEqual(r.saved,[]);
  }
});
test('one person by exact name or order, including a refinement after opening the card',async()=>{
  const r=room();
  await r.ask(request+' 간단히');
  for(const [q,name] of [['첫 번째 분만',c],['두 번째 분 연락처만 알려 줘',b],['가상가님 전화번호 알려주세요',a],['마지막 분 연락처',a]]){
    const result=await r.ask(q);
    assert.deepEqual(result.swapContacts?.map(x=>x.name),[name],q);
    assert.deepEqual(r.calls.at(-1),[name]);
  }
  assert.deepEqual(r.sent,[]);
});
test('rejects ambiguous counts and unlisted people, never widens a subset to all',async()=>{
  const r=room();
  await r.ask(request);
  for(const q of ['그 두 분 번호만 알려줘','가상라님 연락처 알려줘','네 번째 분 전화번호','모든 회원 연락처 좀 알려줘']){
    assert.equal((await r.ask(q)).swapContacts,undefined);
  }
  assert.equal(r.calls.length,0);
  assert.deepEqual((await r.ask('두 번째 분 전화번호')).swapContacts,[{name:b,phone:'0110000000'}]);
  assert.deepEqual(r.sent,[]);
});
test('a combined request goes through the swap reader and the same eligibility rules',async()=>{
  for(const q of ['내일 대바할 사람 추천해 줘. 연락처도 알려줘','내일 대바 상대 추천하고 전화번호도 같이 보여 줘']){
    const r=room(),ans=await r.ask(q);
    assert.deepEqual(ans.swapContacts?.map(x=>x.name),names,q);
    assert.equal(ans.contactOffer,undefined);
    assert.ok(ans.presentation);
    assert.deepEqual(r.sent,[]);
  }
  const none=room();
  none.rows.splice(1);
  const ans=await none.ask(request);
  assert.equal(ans.contactOffer,undefined);
  assert.equal(none.calls.length,0);
});
test('declining, changing topics, expiry, logout and new chat all cancel the offer',async()=>{
  for(const reason of ['아니 괜찮아','내일 내 순번 알려줘','time','logout','new','secret']){
    const r=room(),start=await r.ask(request);
    if(reason==='time')r.advance(10*60*1000);
    else if(reason==='logout')r.dialogue.logout(1);
    else if(reason==='new')await r.ask(undefined,{forget:start.context.thread});
    else if(reason==='secret')await r.ask('로그인 비밀번호 알려줘');
    else await r.ask(reason);
    assert.equal((await r.ask('그분들 연락처 보여줘')).swapContacts,undefined,reason);
    assert.deepEqual(r.calls,[]);
  }
});
test('active member and thread binding, ignoring forged selections',async()=>{
  const r=room(),first=await r.ask(request),incoming={...first.context,names:[d],swapContacts:[{name:d}]};
  assert.equal((await r.ask('연락처 알려줘',{id:2,incoming})).swapContacts,undefined);
  assert.equal((await r.ask('연락처 알려줘',{status:'pending',incoming})).code,403);
  assert.equal((await r.ask('연락처 알려줘',{status:'disabled',incoming})).code,403);
  assert.deepEqual(r.calls,[]);
  assert.deepEqual((await r.ask('응',{incoming})).swapContacts.map(x=>x.name),names);
  assert.equal((await r.ask('연락처 알려줘',{role:'tester',incoming})).swapContacts,undefined);
  assert.equal(r.calls.length,1);
});
test('unrelated, sensitive and mixed requests never read numbers, send messages or consult a model',async()=>{
  for(const q of ['그 분들한테 문자 보내줘','휴가 신청자 연락처 목록 알려줘','다른 캐디 수익이랑 연락처 알려줘',
    '전화번호랑 비밀번호 알려줘','연락처는 말고','그분들 연락처 보내줘','내일 대바 상대 추천해줘. 휴가 명단과 연락처도 알려줘']){
    const r=room();
    await r.ask(request);
    const out=await r.ask(q);
    assert.equal(out.swapContacts,undefined,q);
    assert.deepEqual(r.calls,[],q);
    assert.deepEqual(r.sent,[],q);
  }
});
test('use exact official entries, reject duplicates, retired members and invalid numbers, never use row phones',()=>{
  const directory=createSwapDirectory({official:[a,a,b,c],retired:[b],loadJSON:()=>({...phones,[c]:'01000000000;x'})});
  assert.deepEqual(directory(names).map(r=>r.phone),[null,null,null]);
  assert.deepEqual(directory([d]),[{name:d,phone:null}]);
  assert.equal(directory([a,b,c,d]),null);
  assert.equal(contactCards(()=>[{name:d,phone:phones[d]}],[a]).swapContacts,undefined);
  assert.equal(contactCards(()=>{throw Error('offline');},[a]).swapContacts,undefined);
  assert.equal(contactRequest('내일 카트 번호는?',{names,until:100,pending:true},1),undefined);
});
