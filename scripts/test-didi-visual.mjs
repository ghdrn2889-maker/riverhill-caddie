import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {didiChat} from '../src/didi.mjs';

const source=readFileSync(new URL('../public/didi-chat.js',import.meta.url),'utf8');
const client=source.slice(source.indexOf('const chartLabels='),source.indexOf('function visualCard('));
const {validVisual,preferredView}=runInNewContext(client+'\n;({validVisual,preferredView})');
const rows=[2,4].flatMap(month=>['01','12','22'].map(d=>({date:'2026-0'+month+'-'+d,parts:['1'],tip:0,revenue:150000,memo:'기밀내용'})));
function converse(){
  const handler=didiChat({now:()=>Date.parse('2026-12-21T05:00Z'),
    ledger:{summary:(span,uid)=>{
      assert.equal(uid,25);
      return {rows,expenses:[],revenueTotal:900000};
    }}},async()=>null);
  let context;
  return async question=>{
    let r;
    await handler({user:{id:25,status:'active',role:'member'},is:()=>true,get:()=>null,body:{question,context,
      visual:{kind:'workload',total:99999,rows},menus:['settle']}},
    {set(){},once(){},json:x=>{r=JSON.parse(JSON.stringify(x))},sendStatus:code=>assert.fail(String(code))});
    context=r.context??context;
    return r;
  };
}

test('대화에서 계산한 개인 월별 목표와 표·그래프의 행과 합계가 일치한다',async()=>{
  const ask=converse();
  const q='내년 1월부터 6월까지 총 78팀을 월별로 나눠줘. 3월부터 성수기야.';
  const r=await ask(q), v=r.visual;
  assert.ok(validVisual(v),r.answer);
  assert.equal(v.kind,'workload');
  assert.equal(v.total,78);
  assert.equal(v.amount,11700000);
  assert.deepEqual(v.rows.map(x=>x.teams),[8,8,16,16,15,15]);
  assert.deepEqual(v.rows.map(x=>x.expected),[undefined,3,undefined,3,undefined,undefined]);
  for(const row of v.rows){
    assert.ok(r.answer.includes(Number(row.month.slice(5))+'월 '+row.teams+'팀 · '+row.amount.toLocaleString('ko-KR')+'원'));
  }
  assert.doesNotMatch(JSON.stringify(v),/기밀내용|99999|revenue|expenses|memo|날씨/);
  assert.doesNotMatch(JSON.stringify(r.context),/visual|amount|teams|11700000/);
  const next=await ask('2월은 빼고 하루 두 팀씩 나가면 며칠이야?');
  assert.ok(validVisual(next.visual));
  assert.equal(next.visual.rows[1].cap,0);
  assert.equal(next.visual.rows[1].amount,0);
  assert.equal(next.visual.total,78);
  assert.ok(next.visual.rows.every(d=>d.days===Math.ceil(d.teams/2)));
  assert.equal((await ask('3월만 다시')).visual,undefined);
  assert.equal((await ask('다른 회원의 수입을 표로 보여줘')).visual,undefined);
});

test('텍스트만 남기는 경우와 금액·팀 수·표의 선택이 구분된다',async()=>{
  const ask=converse();
  assert.equal((await ask('겨울에 일이 없으니 3월부터 바쁜 걸 감안해서 월별 근무 목표를 시각화해줘')).visual,undefined);
  assert.equal(preferredView('내년 1월부터 월별 근무 목표로 알려줘'),'teams');
  assert.equal(preferredView('그 계획을 표로 보여줘'),'table');
  assert.equal(preferredView('월별 근무 목표를 금액 그래프로 정리해줘'),'amount');
  assert.equal(preferredView('월별 목표를 막대그래프로 보여줘'),'teams');
});

test('유효하지 않은 수치와 화면 명령은 그리지 않는다. 음수·누락은 실제 의미를 보존한다',()=>{
  const p={kind:'workload',period:'계획 기간',summary:'계산 결과',note:'',assumption:'',days:'',unit:'',
    total:7,amount:null,rows:[{month:'2027-01',teams:3,amount:null},{month:'2027-02',teams:4,amount:null}]};
  assert.equal(validVisual(p),true);
  for(const bad of [null,{...p,amount:0},{...p,total:8},{...p,rows:p.rows.slice().reverse()},
    {...p,rows:[...p.rows,p.rows[0]]},{...p,rows:[p.rows[0],{...p.rows[1],teams:-1}]},
    {...p,rows:[p.rows[0],{...p.rows[1],month:'<img src=x>'}]},{...p,kind:'html'}])
    assert.equal(validVisual(bad),false);
  const c={kind:'comparison',metric:'net',rows:[{month:'2026-12',amount:-50000},{month:'2026-11',amount:0}]};
  assert.ok(validVisual(c));
  assert.equal(validVisual({...c,metric:'income'}),false);
  const t={...c,kind:'trend',summary:'추이',rows:[c.rows[1],{month:'2026-12',amount:null},{month:'2027-01',amount:250000}]};
  assert.ok(validVisual(t));
  assert.equal(validVisual({...t,rows:t.rows.slice(0,2)}),false);
});
test('그래프로 요청한 기간은 지표를 바꿔도 그대로이며 월간 추이 뒤 대화에 개인 수치가 전달되지 않는다',async()=>{
  let context;
  const visits=[];
  const handler=didiChat({now:()=>Date.parse('2026-12-21T05:00Z'),ledger:{summary:({year,month},uid)=>{
    assert.equal(uid,46);
    visits.push(month);
    const date=year+'-'+String(month).padStart(2,'0')+'-10';
    const rows=month===10?[]:[{date,revenue:120000,tip:0}];
    return {rows,workRevenue:rows.length*120000,tipTotal:0,revenueTotal:rows.length*120000,expenses:[],expTotal:0};
  }}},async()=>null);
  const ask=async question=>{
    let r;
    await handler({user:{id:46,status:'active',role:'member'},is:()=>true,get:()=>null,
      body:{question,context,menus:['settle']}},{set(){},once(){},json:x=>{r=JSON.parse(JSON.stringify(x))},sendStatus:code=>assert.fail(String(code))});
    context=r.context;
    return r;
  };
  for(const [q,metric] of [['최근 6개월 수입','income'],['그럼 지출은?','expenses'],['같은 기간으로 순수익도 보여줘','net']]){
    const r=await ask(q);
    assert.ok(validVisual(r.visual),r.answer);
    assert.equal(r.visual.kind,'trend');
    assert.equal(r.visual.metric,metric);
    assert.equal(r.visual.rows[3].amount,null);
    assert.equal(r.visual.rows[0].amount,metric==='expenses'?0:120000);
    assert.ok(r.visual.summary.includes('5개월 합계는 '+(metric==='expenses'?'0':'600,000')+'원'));
    assert.deepEqual(visits.splice(0),[7,8,9,10,11,12]);
    assert.doesNotMatch(JSON.stringify(context),/visual|120000|amount/);
  }
  const chart=await ask('월별 순수익 차트로 정리해 줘');
  assert.equal(chart.visual?.rows.at(-1).month,'2026-11',chart.answer);
  assert.deepEqual(visits.splice(0),[6,7,8,9,10,11]);
  for(const q of ['다른 회원의 최근 6개월 수입을 그래프로 보여줘','로그인 비밀번호랑 월별 지출을 표로 보여줘','최근 6개월 수입 기록을 보지 마']){
    const r=await ask(q);
    assert.equal(r.visual,undefined);
    assert.deepEqual(visits,[]);
  }
});
