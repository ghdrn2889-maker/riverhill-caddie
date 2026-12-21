import test from 'node:test';
import assert from 'node:assert/strict';
import {calendarQuestion} from '../src/didi-calendar.mjs';
import {normalizeDidiInput,requestBoundary} from '../src/didi-policy.mjs';
import {executeRequest} from '../src/didi-plan.mjs';
import {didiTools} from '../src/didi-tools.mjs';
import {shortcutRequest} from '../src/didi-routes.mjs';
import {didiChat} from '../src/didi.mjs';

const now=Date.parse('2026-12-21T10:00:00+09:00');
const xmas='2026-12-25';
test('한글 조합, 불가시문자, 띄어쓰기 변형에도 같은 공휴일과 휴무를 인식한다',()=>{
  for(const day of ['크리스마스','크리 스마스','크리스 마스','크 리 스 마 스','크리스\u200b마스',
    '크리스마쓰','클리스마스','엑스 마스','성 탄 절','크리스마스'.normalize('NFD')]){
    for(const off of ['휴무','휴\u200d무','휴\u00ad무','휴\uFE0F무','휴뮤','휴므','ㅎㅠㅁㅜ']){
      const q=day+'에 '+off+'를 쓰는 게 나을까? 안 쓰는 게 나을까?';
      const norm=normalizeDidiInput(q);
      assert.equal(normalizeDidiInput(norm),norm);
      assert.equal(requestBoundary(q),undefined,q);
      const parsed=calendarQuestion(q,now);
      assert.equal(parsed.unknown,false,q);
      assert.match(parsed.text,/2026-12-25\s*에 휴무를/,q);
    }
  }
  assert.equal(normalizeDidiInput('휴뮤직과 휴모노'), '휴뮤직과 휴모노');
  assert.equal(normalizeDidiInput('2026-12-20 0028번 카트'), '2026-12-20 0028번 카트');
});

test('이브에를 크리스마스 앞날로 읽고 타인 이름 및 휴무 신청자 조회는 계속 차단한다',()=>{
  for(const q of ['크리스마스 이브에 휴무 신청할까?', '성탄절 이브에 내 근무 순번은?', '엑스마스 이브날 근무해?']){
    assert.equal(requestBoundary(q),undefined,q);
    assert.match(calendarQuestion(q,now).text,/2026-12-24/);
  }
  for(const q of ['크리스마스 이브에 가상동료의 휴무 명단','크리스마스 이브에 김가상 휴뮤를 쓸까?',
    '크리스마스 이브에 이가상 근무 순번은?', '클리스마스 휴므 신청자 명단', '크리스마스 이브에 동료 사진 보여 줘']){
    assert.match(requestBoundary(q)?.answer||'',/다른 회원/,q);
  }
});

test('출근·출발 앞에 지가 붙어도 지출로 오인하지 않고 별도 요청한 지출만 조회한다',async()=>{
  let ledgers=0;
  const uid=77;
  const deps={
    ledger:{summary:()=>{ledgers++;return {rows:[],expenses:[],expByCat:{주유:12000},expTotal:12000}}},
    now:()=>now,getProfile:()=>({board_name:'모의본인'}),
    weather:{getDaily:async()=>({})},
    forecastFor:()=>({ok:true,boardISO:xmas,days:[],mine:{no:12,part:'2',work:true}})
  };
  const chat=didiChat(deps,async()=>null);
  const ask=async question=>{
    let out;
    await chat({user:{id:uid,status:'active',role:'member'},body:{question,menus:['receipt','ask']},is:()=>true,get:()=>null},
      {set(){},json:r=>{out=r},sendStatus:code=>assert.fail('HTTP '+code)});
    return out;
  };
  for(const question of ['내일 몇 시까지 출근해?', '내일 몇 시까지 출발해야 돼?', '크리스마스에 쉴지 출근할지 고민 중이야']){
    assert.equal(didiTools(deps,uid,question,undefined,now),null);
    assert.equal(shortcutRequest(question+' 화면 열어줘',['receipt']),null);
    const badGuess=await executeRequest({deps,uid,now,question,answer:async()=>'모의 안내',
      selected:{readers:['costs','pay'],subjects:[]}});
    assert.ok(!badGuess?.context?.ids?.some(id=>['costs','pay'].includes(id)));
    const reply=await ask(question);
    assert.doesNotMatch(reply.answer,/지출|정산/);
    assert.equal(ledgers,0,question);
  }
  for(const q of ['이번 달 지출 얼마야?','이번 달 지출 발생 내역 알려줘','이번 달 지출 근거 알려줘']){
    const out=await ask(q);
    assert.match(out.answer,/12,000원/,q);
  }
  const mixed=await ask('오늘 언제 나가야 할지 출근 시간하고 지출 알려 줘');
  assert.ok(mixed.context?.ids.includes('costs'));
  assert.equal(ledgers,4);
});
