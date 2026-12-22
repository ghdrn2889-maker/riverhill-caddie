import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
import {didiChat} from '../src/didi.mjs';
import {dayView} from '../src/didi-day-view.mjs';

const read=name=>readFileSync(new URL('../public/'+name,import.meta.url),'utf8');
const ui=runInNewContext(read('didi-present.js')+'\ndidiPresent',{});
const sample={title:'근무 예상',columns:['날짜','가능성'],rows:[['12월 22일','72%'],['12월 23일','0%']],
  bars:[72,0],unit:'%',defaultView:'bars'};
test('presentation is loaded before chat and the chat has a real page',()=>{
  const html=read('index.html');
  assert.match(html,/id="view-didi"/);
  assert.ok(html.indexOf('didi-present.js')>=0&&html.indexOf('didi-present.js')<html.indexOf('didi-chat.js'));
  assert.match(read('app.js'),/const VIEWS = \[.*'didi'/);
  assert.doesNotMatch(read('didi-present.js'),/\.innerHTML|insertAdjacentHTML|fetch\(|\.eval\(/);
});
test('malformed shapes and inconsistent percentages fall back to text',()=>{
  assert.equal(ui.valid(sample),true);
  for(const patch of [{title:' '},{bars:[72]},{bars:[50,0]},{bars:[NaN,0]},{unit:'원'},{rows:[['bad']]},
    {defaultView:'map'},{map:{root:'단계',branches:[]}},{summary:'x'.repeat(1601)},{columns:['','']}]) {
    const p={...sample,...patch};
    assert.equal(ui.valid(p),false);
    assert.equal(ui.render({},{presentation:p},'',{}),false);
  }
  for(const extra of [{lookup:true},{photos:[{}]},{report:{}}])
    assert.equal(ui.render({},{presentation:sample,...extra},'',{}),false);
  assert.equal(ui.render({},{presentation:sample},'그래프 없이 말로만',{}),false);
});
test('display preference does not confuse financial goals or schedules with tables',()=>{
  for(const [q,mode] of [['마인드맵으로 정리해 줘','map'],['표로 정리해줘','table'],['선그래프로','line'],
    ['막대그래프','bars'],['표 빼줘','plain'],['말로만','plain'],['목표를 보여줘',undefined],['배치표를 보여줘',undefined]])
    assert.equal(ui.preference(q),mode,q);
});
test('cash flow chart is derived from the same verified totals as the table',()=>{
  const p={title:'정산',columns:['구분','항목','금액'],rows:[['수입','캐디피','150,000원'],['수입','팁','2,000원'],['지출','등록 지출','179,000원']],
    cashflow:{income:152000,expense:179000},defaultView:'bars'};
  assert.ok(ui.valid(p));
  assert.equal(ui.valid({...p,cashflow:{income:152000,expense:0}}),false);
  assert.equal(ui.valid({...p,rows:p.rows.slice(1)}),false);
});

test('도넛은 정산 금액을 기준으로 그리고 독립 확률이나 잘못된 비중은 건너뛴다',()=>{
  const p={title:'지출',columns:['항목','금액','비중'],rows:['주유','식대','기타'].map(x=>[x,'1,200원','33%']),
    unit:'%',bars:[33,33,33],defaultView:'bars'};
  assert.equal(ui.shares(p).sum,3600);
  assert.equal(ui.shares(sample),undefined);
  assert.equal(ui.shares({...p,rows:[['주유','12원','33%'],...p.rows.slice(1)]}),undefined);
  assert.equal(ui.preference('도넛 차트로 보여줘'),'ring');
  assert.equal(ui.preference('원형 그래프 없이 글로만'),'plain');
  assert.equal(ui.renderRule({},{title:'시간',kind:'timeline',offsets:[1,2,3,0]},''),undefined);
});
const iso='2026-12-22';
function fixture({estimated=false,weather=true}={}){
  const now=Date.parse('2026-12-21T14:30:00+09:00');
  const chat=didiChat({
    now:()=>now,getProfile:()=>({board_name:'가상본인',part:'2',caddie_type:'house'}),
    weather:{getDaily:()=>weather?{[iso]:{code:2,lo:1,hi:3,pop:30}}:{}},
    provisionalCardFor:()=>null,
    forecastFor:me=>({ok:true,me,at:now,boardISO:estimated?'2026-12-21':iso,
      mine:{no:3,part:'2',work:true,cut:4,tee:'09:32 IN'},
      days:[{iso,danbu:true,isBoard:!estimated,seenAt:now-50000,teams:{'2':{pred:1,booked:1}},
        line:{rows:[{name:me,seq:1,prob:65}],part:'2',parts:['2'],cut:1,all:{pred:1,booked:1,lo:1,hi:2}},
        applies:[{kind:'휴무',name:'비공개'}]}]})
  },async()=>null);
  return async(question,context)=>{
    let res;
    await chat({user:{role:'member',status:'active',id:701},is:()=>true,get:()=>null,body:{question,context}},
      {set(){},once(){},json:r=>{res=r;},sendStatus:c=>assert.fail(String(c))});
    return res;
  };
}
test('confirmed board and weather share the same day but expose no roster',async()=>{
  const say=fixture();
  const {presentation:p,context}=await say('내일 순번이랑 날씨 알려줘');
  assert.ok(ui.valid(p));
  assert.match(p.subtitle,/본배치/);
  assert.match(JSON.stringify(p.rows),/09:32/);
  assert.match(JSON.stringify(p.map),/30%/);
  assert.doesNotMatch(JSON.stringify(p),/가상본인|비공개|undefined|NaN/);
  assert.doesNotMatch(JSON.stringify(context),/branches|rows|비공개/);
  const guide=await say('디디 기능 지도 보여줘',context);
  assert.ok(ui.valid(guide.presentation));
  assert.equal(guide.presentation.map.root,'디디');
  assert.doesNotMatch(JSON.stringify(guide.presentation),/09:32/);
});
test('estimated rank has no confirmed tee time or invented weather',async()=>{
  const {presentation:p}=await fixture({estimated:true})('내일 순번이랑 날씨 알려줘');
  assert.ok(ui.valid(p));
  assert.match(p.subtitle,/예상/);
  assert.match(JSON.stringify(p.rows),/65%/);
  assert.doesNotMatch(JSON.stringify(p),/09:32|비공개/);
  const missing=await fixture({weather:false})('내일 순번이랑 날씨 알려줘');
  assert.equal(missing.presentation,undefined);
  assert.equal(dayView(iso,{}),undefined);
  assert.equal(dayView(iso,{duty:{position:'1번'},weather:{하늘:'맑음',기온:'1도',강수:'10%'}},'한 줄로'),undefined);
});
