import test from 'node:test';
import assert from 'node:assert/strict';
import { guideMap } from '../src/didi-guide-map.mjs';
import { didiChat } from '../src/didi.mjs';

function picture(r){
  assert.ok(r?.answer);
  const p=r.presentation;
  assert.ok(p?.title&&p.summary&&p.map.root,r.answer);
  assert.ok(p.columns.length>=2&&p.columns.length<=4);
  assert.ok(p.rows.length>0&&p.rows.length<=8);
  assert.ok(p.map.branches.length>=2&&p.map.branches.length<=5);
  const text=x=>typeof x==='string'&&x.trim()&&!/[<>]|undefined|NaN|Infinity/.test(x);
  assert.ok(p.columns.every(text));
  for(const row of p.rows)assert.ok(row.length===p.columns.length&&row.every(text));
  for(const b of p.map.branches)assert.ok(text(b.label)&&b.items.length>0&&b.items.length<=4&&b.items.every(text));
  assert.doesNotMatch(JSON.stringify(r.context),/branches|rows|정산|병가|원|목표/);
  return p;
}

test('앱 안내는 같은 내용으로 마인드맵과 표를 만들고, 허용된 메뉴만 연다',()=>{
  for(const [q,root] of [
    ['디디로 뭘 할 수 있어? 기능을 마인드맵으로 보여줘','디디'],
    ['하루 근무 준비를 마인드맵으로 보여줘','근무하는 날'],
    ['근무 전 준비해야 하는 것들을 마인드맵으로 보여줘','근무하는 날'],
    ['대바하는 방법을 마인드맵으로 정리해줘','대바'],
    ['사진 비교 절차를 표로 정리해줘','전후 사진'],
    ['수입 관리 절차를 마인드맵으로 보여줘','내 정산'],
    ['휴무 신청 절차를 흐름도로 보여줄래?','휴무 신청']
  ]){
    const r=guideMap(q,[]),p=picture(r);
    assert.equal(p.map.root,root);
    assert.equal(r.source,'local');
    assert.equal(p.defaultView,q.includes('표로')?'table':'map');
    assert.equal(r.choices,undefined);
    assert.deepEqual(p.rows,p.map.branches.map(b=>[b.label,b.items.join('\n')]));
    assert.doesNotMatch(r.answer,/탕|신청했|수락했|등록했|확정됐/);
    if(root==='디디')for(const chip of r.followups)picture(guideMap(chip.question));
  }
  const swap=guideMap('대바 방법 마인드맵',['board','settle','다른메뉴']);
  assert.deepEqual(swap.choices.map(x=>x.menu),['board']);
  assert.match(swap.answer,/상대가 내 자리를 받아야/);
  assert.match(swap.answer,/순번 고치기/);
});

test('실제 기록 조회, 재질문, 신청과 민감한 요청은 일반 기능 안내로 가로채지 않는다',()=>{
  for(const q of [
    '디디가 할 수 있는 일이 뭐야?', '마인드맵으로 바꿔줘','오늘 내 사진 비교해줘',
    '그날 대바할 사람을 마인드맵으로 추천해줘','내일 근무 준비를 표로 보여줘',
    '8월 수익이 왜 이렇게 적지? 마인드맵으로 알려줘','내 수입을 월별로 표로 보여줘',
    '대바 방법과 휴가 명단을 마인드맵으로 보여줘','휴무 신청 절차를 표로 보고 신청해줘',
    '다른 회원의 수입 관리 내역을 표로 보여줘','디디 로그인 방법을 마인드맵으로 그려 줘'
  ])assert.equal(guideMap(q),undefined,q);
});

test('일반 기능 안내와 한글 설명은 회원 기록 조회나 모델 호출 없이 먼저 처리한다',async()=>{
  const ask=room();
  for(const [q,root] of [
    ['디디를 어떻게 사용하면 좋을지 마인드맵으로 정리해줘','디디'],
    ['대바하는 방법을 마인드맵으로 정리해줘','대바'],
    ['사진 비교하는 방법을 표로 정리해줘','전후 사진'],
    ['휴무 신청 방법을 마인드맵으로 보여줘','휴무 신청']
  ])assert.equal(picture(await ask(q,true)).map.root,root);
});

function room({missing=false}={}){
  const uid=72,now=Date.parse('2026-12-21T11:00+09:00');
  const rows=[7,8,9].flatMap(m=>Array.from({length:m===8?1:3},(_,i)=>({
    date:'2026-0'+m+'-0'+(i+1),parts:['1'],revenue:140000,tip:10000,memo:'숨긴메모'
  })));
  const expenses=[{date:'2026-08-01',amount:200000,category:'숨긴항목',merchant:'숨긴상호'}];
  const journal=rows.map(({date})=>({date,kind:'work'}));
  journal.push({date:'2026-08-04',kind:'off',offType:'sick',memo:'숨긴사유'});
  const reads=[],calls=[];
  const chat=didiChat({
    now:()=>now,
    wd:{isWorkDay:r=>r.kind==='work',isWorkDone:r=>r.kind==='work'},
    journal:{listJournal:(_,id)=>{reads.push(id);return journal;}},
    ledger:{summary:({month},id)=>{
      reads.push(id);
      const include=x=>(!month||month===+x.date.slice(5,7))&&(!missing||x.date.startsWith('2026-08'));
      return {rows:rows.filter(include),expenses:expenses.filter(include),goal:900000};
    }}
  },async()=>{calls.push('model');return null;});
  let context;
  return async (question,noReads=false)=>{
    let result;
    await chat({user:{id:uid,status:'active',role:'member'},body:{question,context},is:()=>true,get:()=>null},
      {set(){},once(){},sendStatus:assert.fail,json:r=>{result=JSON.parse(JSON.stringify(r));}});
    assert.ok(reads.every(id=>id===uid));
    if(noReads)assert.equal(reads.length,0,question);
    assert.equal(calls.length,0);
    assert.doesNotMatch(JSON.stringify(result),/숨긴/);
    context=result.context;
    return result;
  };
}

test('월별 그래프를 이어받아 수입의 차이와 달력 기록을 분리하고, 불충분한 자료로 비교표를 만들지 않는다',async()=>{
  const ask=room();
  assert.equal((await ask('올해 월별로 수입을 볼래')).visual.kind,'trend');
  const p=picture(await ask('8월에는 왜이렇게 수익이 적지?'));
  assert.equal(p.defaultView,'map');
  assert.deepEqual(p.rows[0],['총수입','150,000원','450,000원']);
  assert.deepEqual(p.rows.find(r=>r[0]==='근무일'),['근무일','1일','3일']);
  assert.match(JSON.stringify(p.map),/병가 1일/);
  assert.doesNotMatch(JSON.stringify(p),/병가 때문|병가로 .*벌/);
  const empty=await room({missing:true})('8월에는 왜이렇게 수익이 적지?');
  assert.equal(empty.presentation,undefined);
});
test('지출, 음수 순수익, 팁 제외 조건을 구별하며 상호나 사용자 문구를 넣지 않는다',async()=>{
  const ask=room();
  const expense=picture(await ask('8월 지출이 왜 많았어?'));
  assert.deepEqual(expense.rows.find(r=>r[0]==='기타'),['기타','200,000원','0원']);
  assert.doesNotMatch(JSON.stringify(expense),/병가|휴무|캐디피/);
  const net=picture(await ask('8월엔 왜 순수익이 낮아?'));
  assert.deepEqual(net.rows[0],['순수익','-50,000원','450,000원']);
  const fee=picture(await ask('8월 팁 빼고 수익이 왜 적어?'));
  assert.deepEqual(fee.rows[0],['총수입','140,000원','420,000원']);
  assert.ok(!fee.rows.some(r=>r[0]==='팁'));
});
test('실제 정산과 모의 계산을 나누고 여러 단계를 거쳐도 요약에 목표와 기준이 남는다',async()=>{
  const ask=room();
  const p=picture(await ask('올해 수입이 가장 적은 달에 이틀 더 일했다면 목표까지 얼마 남아?'));
  assert.equal(p.defaultView,'table');
  assert.match(p.summary,/8월.*\n.*450,000원/);
  assert.match(p.summary,/900,000원까지 450,000원/);
  assert.deepEqual(p.rows,[['근무일','1일','3일'],['총수입','150,000원','450,000원']]);
  const net=picture(await ask('그 달 팁 빼고 한 팀 더 맡으면 순수익은?'));
  assert.deepEqual(net.rows.find(r=>r[0]==='지출'),['지출','200,000원','200,000원']);
  assert.deepEqual(net.rows.at(-1),['순수익','-60,000원','80,000원']);
});
