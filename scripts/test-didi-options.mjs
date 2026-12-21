// node scripts/test-didi-options.mjs — synthetic records, no disk DB or model.
import assert from 'node:assert/strict';
import { didiTools, settlementOptions, repeatSettlementPdf } from '../src/didi-tools.mjs';

const now=Date.parse('2026-12-20T05:00:00Z');
const records=[
  ['2026-11-27',110000,23000,5480],
  ['2026-11-01',130000,7300,3220],
  ['2026-12-19',150000,34000,7600]
];
const deps={
  ledger:{summary({year,month},uid){
    assert.equal(uid,7);
    const entries=records.filter(([date])=>date.startsWith(year+'-'+String(month).padStart(2,'0')));
    const rows=entries.map(([date,revenue,tip])=>({date,revenue,tip,parts:['2']}));
    const expenses=entries.map(([date,,,amount])=>({date,amount,vendor:'PRIVATE_VENDOR',note:'PRIVATE_NOTE'}));
    const sum=i=>entries.reduce((v,r)=>v+r[i],0);
    return {rows,expenses,workRevenue:sum(1),tipTotal:sum(2),expTotal:sum(3)};
  }},
  workSettings(uid){assert.equal(uid,7);return {driverName:'가상'};}
};
const ask=(q,c)=>didiTools(deps,7,q,c,now);
const flags=(tip,exp)=>({tip,exp});
const ledger={intent:'ledger',period:'2026-11',options:flags(false,true)};
const bundle={...ledger,intent:'bundle',ids:['costs','pay']};
for(const ctx of [ledger,bundle]) {
  assert.deepEqual(settlementOptions('이번 달도',ctx),flags(false,true));
  assert.deepEqual(settlementOptions('팁도 다시 포함',ctx),flags(true,true));
  assert.deepEqual(settlementOptions('팁은 빼고 경비도 포함',ctx),flags(false,true));
  assert.deepEqual(settlementOptions('지출 제외하고 팁은 포함',ctx,{expenses:true,noTip:true}),flags(true,false));
  assert.deepEqual(settlementOptions('지출 빼고 PDF 뽑아줘',ctx),flags(false,false));
  assert.deepEqual(settlementOptions('팁과 경비 모두 제외',ctx),flags(false,false));
  assert.deepEqual(settlementOptions('경비도 포함',ctx),flags(false,true));
  assert.deepEqual(settlementOptions('팁은 넣지 말고 지출은 빼지 마',ctx),flags(false,true));
  const pdf=ask('지출 제외하고 PDF 뽑아줘',ctx);
  assert.deepEqual(pdf.report.o,{rev:true,tip:false,exp:false});
  assert.equal(pdf.report.S.expenses.length,0);
  assert(pdf.report.S.rows.every(r=>r.tip===0));
  assert(!JSON.stringify(pdf).includes('PRIVATE'));
  assert.equal(repeatSettlementPdf('지난 달은?',ctx),false);
  for (const follow of ['그럼 이번 달도', '팁은 빼고 다시', '경비도 포함', '지출 제외해줘']) {
    assert.equal(repeatSettlementPdf(follow,{...ctx,pdf:true}),true,follow);
  }
  for (const fresh of ['이번 달 수익 얼마야?', '팁은 얼마야?', '다른 카트 사진', '근무일지는?']) {
    assert.equal(repeatSettlementPdf(fresh,{...ctx,pdf:true}),false,fresh);
  }
  assert.equal(ask('경비도 포함',pdf.context).report.S.expenses.length,2);
}
assert.deepEqual(settlementOptions('수익 알려줘'),flags(true,false));
assert.deepEqual(settlementOptions('정산서'),flags(true,true));
assert.deepEqual(settlementOptions('이번 달 순수입'),flags(true,true));
assert.deepEqual(settlementOptions('지출 빼고 남는 돈'),flags(true,true));
const earned='지난달에 지출 빼고 번 돈을 파일로 받아 보고 싶은데 가능해?';
for(const selected of [undefined,{expenses:true}]) {
  assert.deepEqual(settlementOptions(earned,null,selected),flags(true,true));
  assert.deepEqual(settlementOptions('팁은 빼고 경비를 뺀 뒤 실제로 얼마 벌었어?',null,selected),flags(false,true));
  assert.deepEqual(settlementOptions('팁과 경비 모두 빼고 번 돈',null,selected),flags(false,true));
  assert.deepEqual(settlementOptions('지출이랑 팁 빼고 번 돈',null,selected),flags(false,true));
  for(const text of ['지출 제외하고 PDF 뽑아줘','지출 빼고 PDF 뽑아줘','지출 내역 빼고 번 돈만 PDF로']) {
    assert.deepEqual(settlementOptions(text,null,selected),flags(true,false),text);
  }
}
const earnedFile=ask(earned);
assert.match(earnedFile.answer,/순수익은 261,600원/);
assert.equal(earnedFile.report.key,'2026-11');
assert.equal(earnedFile.report.S.expenses.length,2);
assert.deepEqual(settlementOptions('얼마 벌었지',null,{expenses:true,noTip:true}),flags(false,true));
assert.deepEqual(settlementOptions('정산', {...bundle,ids:['memo']}),flags(true,false));
assert.deepEqual(settlementOptions('정산', {...ledger,options:{tip:'false',exp:'true'}}),flags(true,false));
assert.equal(ask('이거로'),null);
assert.equal(ask('빼고'),null);
const income=ask('지난달 수익 알려줘');
assert.match(income.answer,/270,300원/);
const noTip=ask('빼고',income.context);
assert.match(noTip.answer,/240,000원/);
const net=ask('그럼 지출도 빼면?',noTip.context);
assert.match(net.answer,/231,300원/);
const next=ask('이거로 PDF 뽑아줘',net.context);
assert.equal(next.report.key,'2026-11');
assert.equal(next.report.S.expenses.length,2);
assert(!JSON.stringify(next).includes('PRIVATE_NOTE'));
assert(next.report.S.rows.every(r=>r.tip===0));
for(const q of ['그럼 이번 달은?','이번 달로 바꿔 줘','12월도 똑같이 보여줘']) {
  const december=ask(q,next.context);
  assert.equal(december.report.key,'2026-12',q);
  assert.deepEqual(december.report.o,next.report.o);
  assert.match(december.answer,/142,400원/);
}
assert.equal(ask('이거로',next.context).report.key,'2026-11');
assert(!ask('이번 달은?',income.context).report);
const day=ask('11월 27일 수입 PDF 팁은 빼고 경비도 포함');
assert.equal(day.report.key,'2026-11-27');
assert.match(day.answer,/104,520원/);
assert.deepEqual(day.report.S.expenses.map(e=>e.date),['2026-11-27']);
const moved=ask('1일은?',day.context);
assert.equal(moved.report.key,'2026-11-01');
assert.match(moved.answer,/126,780원/);
assert(!ask('11월 31일은?',day.context).report);
assert(!ask('다른 사람 수익 PDF 보여줘',day.context).report);
const total=ask('이번달 순수입 얼마야?');
assert.match(total.answer,/176,400원/);
assert(ask('빼고',total.context).uncertain);
console.log('PASS ledger and bundle flags, PDF redaction, option edits, net income, date changes and scope');
