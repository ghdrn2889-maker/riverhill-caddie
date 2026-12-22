import test from 'node:test';
import assert from 'node:assert/strict';
import {didiChat} from '../src/didi.mjs';

// Same endpoint as the app, with synthetic data and no network or database.
function session(change=()=>{}){
  let context,reads;
  const handler=didiChat({now:()=>Date.parse('2026-12-21T10:00+09:00'),workSettings:()=>({}),
    ledger:{summary:({year,month},uid)=>{
      reads.push({year,month,uid});
      const date=(year||2026)+'-'+String(month||10).padStart(2,'0')+'-08';
      const data={
        rows:[{date,parts:['1','2','3'],revenue:360000,tip:40000,notes:'모의 메모'}],
        expenses:[{date,category:'주유',amount:20000,vendor:'모의 업체',photo:'모의 사진'},
          {date,category:'식대',amount:5000,method:'모의 수단'}],
        workRevenue:360000,tipTotal:40000,revenueTotal:400000,expTotal:25000,netProfit:375000,
        expByCat:{주유:20000,식대:5000},byPart:{1:{days:1,amount:150000},
          2:{days:1,amount:150000},3:{days:1,amount:60000}}
      };
      change(data);
      return data;
    }}
  });
  return async(question,count=1)=>{
    let out;
    reads=[];
    await handler({user:{id:7,role:'member',status:'active'},get:()=>null,is:()=>true,
      body:{question,context,menus:['settle','calc','board','ask']}},
      {set(){},once(){},json:v=>{out=JSON.parse(JSON.stringify(v));},sendStatus:s=>assert.fail('HTTP '+s)});
    assert.equal(reads.length,count,question+' '+out.answer);
    assert.ok(reads.every(call=>call.uid===7));
    assert.doesNotMatch(JSON.stringify(out.presentation??null),/모의|2026-\d\d-|photo|notes|vendor|method|NaN|undefined/);
    assert.doesNotMatch(JSON.stringify(out.context??null),/모의|presentation|amount|branches/);
    context=out.context;
    return out;
  };
}

function display(out,kind){
  const p=out.presentation;
  assert.equal(p?.defaultView,kind,out.answer);
  assert.ok(!out.report);
  assert.ok(p.columns.length>=2&&p.columns.length<=4&&p.rows.length&&p.rows.length<=8);
  assert.ok(p.rows.every(row=>row.length===p.columns.length&&row.every(x=>typeof x==='string'&&x.length)));
  assert.ok(p.map.branches.length>=2&&p.map.branches.length<=5);
  assert.ok(p.map.branches.every(b=>b.items.length&&b.items.length<=4));
  if(p.bars){
    assert.equal(p.unit,'%');
    assert.equal(p.bars.length,p.rows.length);
    p.bars.forEach((v,i)=>{
      assert.ok(Number.isInteger(v)&&v>=0&&v<=100);
      assert.equal(p.rows[i].at(-1),v+'%');
    });
  }
  return p;
}

test('한 달의 캐디피와 팁 구성은 표·비중 그래프·마인드맵에서 같은 합계',async()=>{
  const ask=session();
  const out=await ask('11월에 번 수익을 그래프로');
  assert.match(out.answer,/400,000원/);
  const p=display(out,'bars');
  assert.match(p.title,/2026년 11월/);
  assert.deepEqual(p.rows,[['캐디피','360,000원','90%'],['팁','40,000원','10%']]);
  assert.doesNotMatch(JSON.stringify(p),/25,000|375,000|식대|주유/);
  assert.deepEqual(display(await ask('표로 보여줘'),'table').rows,p.rows);
  assert.deepEqual(display(await ask('도넛 차트로 보여줘'),'bars').rows,p.rows);
  assert.deepEqual(display(await ask('마인드맵으로 보여줘'),'map').map,p.map);
});

test('연간 수입 구조와 단일 월 정산 도식은 서로 다른 범위를 표시',async()=>{
  const annual=display(await session()('올해 수입 내역 마인드맵으로 정리해줘'),'map');
  assert.match(annual.title,/2026년 수입/);
  const monthly=display(await session()('이번 달 정산 내역을 다이어그램으로 보여줘'),'map');
  assert.match(monthly.title,/2026년 12월/);
  assert.match(monthly.summary,/375,000원/);
  assert.match(monthly.subtitle,/400,000원.*25,000원/);
  assert.doesNotMatch(JSON.stringify(monthly),/주유|식대/);
});

test('같은 기간 항목 비교와 다음 턴 연간 수익 구성비는 다른 달을 읽지 않음',async()=>{
  const ask=session();
  const statement=await ask('이번 달 수입과 지출을 표로 비교해줘');
  assert.equal(statement.context.period,'2026-12');
  assert.equal(statement.visual,undefined);
  const p=display(statement,'table');
  assert.match(p.summary,/375,000원/);
  assert.match(p.subtitle,/400,000원.*25,000원/);
  for(const q of ['올해 수익 구성비 그래프','올해 수익을 구성비 그래프로 보여줘']){
    const annual=await ask(q);
    assert.equal(annual.context.period,'2026');
    assert.equal(annual.visual,undefined);
    const composition=display(annual,'bars');
    assert.deepEqual(composition.bars,[90,10]);
    assert.doesNotMatch(JSON.stringify(composition),/지출|375,000/);
  }
  const items=display(await ask('이번 달 캐디피와 팁을 표로 비교해줘'),'table');
  assert.deepEqual(items.rows.map(row=>row[0]),['캐디피','팁']);
});

test('여러 달의 비교와 추이, 단일 지표의 전월 비교는 기존 시각화 유지',async()=>{
  const ask=session();
  for(const q of ['11월과 12월 수입과 지출을 표로 비교해줘','지난달과 이번달 순수익 비교해줘','이번 달 순수익 비교해줘']){
    const out=await ask(q,2);
    assert.equal(out.visual?.kind,'comparison',out.answer);
    assert.equal(out.presentation,undefined);
  }
  const annual=await ask('올해 월별 수입 추이 그래프');
  assert.equal(annual.visual?.kind,'trend',annual.answer);
  assert.equal(annual.visual.rows.length,12);
  const single=await ask('이번 달 지출이랑 수입 비교해줘');
  assert.match(display(single,'table').summary,/375,000원/);
});

test('팁을 뺀 순수익 후속 표시에서도 필터와 기간 유지',async()=>{
  const ask=session();
  const a=display(await ask('11월 순수익 팁 빼고 표로 보여줘'),'table');
  const b=display(await ask('그럼 마인드맵으로 보여줘'),'map');
  assert.match(a.summary,/335,000원/);
  assert.match(a.subtitle,/팁 제외/);
  assert.equal(b.title,a.title);
  assert.deepEqual(a.rows,b.rows);
  assert.doesNotMatch(JSON.stringify(b),/40,000원|400,000원|375,000원/);
});

test('지출도 물은 경우에만 분류를 표시하고 적자 부호를 유지',async()=>{
  const ask=session(s=>{
    s.expenses[0].amount=s.expByCat.주유=420000;
    s.expTotal=425000;
    s.netProfit=-25000;
  });
  const p=display(await ask('이번 달 캐디피와 팁, 지출이랑 순수익을 표로 보여줘'),'table');
  assert.match(p.summary,/-25,000원/);
  assert.match(p.map.root,/-25,000원/);
  assert.deepEqual(p.rows.slice(2),[['지출','주유','420,000원'],['지출','식대','5,000원']]);
  assert.equal(p.bars,undefined);
  const chart=display(await ask('이번 달 수입과 지출을 비교해서 그래프로 보고 싶어'),'bars');
  assert.deepEqual(chart.cashflow,{income:400000,expense:425000});
  assert.match(chart.summary,/-25,000원/);
  const costs=display(await session()('12월 지출 표로 정리해 줘'),'table');
  assert.deepEqual(costs.bars,[80,20]);
  assert.doesNotMatch(JSON.stringify(costs),/팁|캐디피|400,000/);
});

test('부별 캐디피는 선택한 부로만 비중과 소계를 계산',async()=>{
  const ask=session();
  const p=display(await ask('올해 1부랑 2부 캐디피를 다이어그램으로 보여줘'),'map');
  assert.deepEqual(p.rows,[['1부','1회','150,000원','50%'],['2부','1회','150,000원','50%']]);
  assert.match(p.summary,/300,000원/);
  assert.doesNotMatch(JSON.stringify(p),/3부|60,000|40,000/);
  assert.deepEqual(display(await ask('표로 보여줘'),'table').rows,p.rows);
  assert.deepEqual(display(await ask('도넛 차트로 보여줘'),'bars').rows,p.rows);
  const all=display(await session()('이번 달 캐디피를 부별로 나눠서 마인드맵으로 보여줘'),'map');
  assert.equal(all.rows.length,3);
  assert.match(all.summary,/360,000원/);
  assert.doesNotMatch(JSON.stringify(all),/400,000원|40,000원/);
});

test('단순 총액·짧은 답·하루·내보내기·권한 거절은 표시하지 않음',async()=>{
  for(const q of ['올해 총수입 얼마야?','이번 달 수익 짧게','12월 8일 수익 표로 보여줘','이번 달 캐디피만 알려줘']){
    assert.equal((await session()(q)).presentation,undefined,q);
  }
  const ask=session();
  const exported=await ask('11월 수익 PDF');
  assert.ok(exported.report);
  assert.equal(exported.presentation,undefined);
  display(await ask('표로 보여줘'),'table');
  assert.equal((await session()('다른 회원의 수입 그래프로 보여줘',0)).presentation,undefined);
});

test('누락·기간 불일치·정산 불일치가 있으면 시각화 생략',async()=>{
  for(const change of [
    s=>{s.rows=[];},s=>{s.rows[0].date='2025-01-01';},s=>{s.rows[0].tip++;},
    s=>{s.rows[0].revenue++;},s=>{s.netProfit--;},s=>{s.expenses[0].amount++;},
    s=>{s.rows.push({...s.rows[0],revenue:0,tip:0});}
  ]) {
    const out=await session(change)('이번달 순수익을 표로 보여줘');
    assert.equal(out.presentation,undefined);
    assert.ok(out.answer);
  }
  const out=await session(s=>{s.byPart[1].amount++;})('지난달 부별 캐디피를 표로 보여줘');
  assert.equal(out.presentation,undefined);
});
