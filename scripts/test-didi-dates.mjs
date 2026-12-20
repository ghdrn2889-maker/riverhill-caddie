// node scripts/test-didi-dates.mjs — fixed clocks and invented per-day records only.
import assert from 'node:assert/strict';
import test from 'node:test';
import { didiChat } from '../src/didi.mjs';

const legs=['intake','exit','club_pre','club_post'];
const album='내가 탄 카트 번호하고 그날 카트 전 후 사진하고 클럽 전 후 사진을 제공해줘';
const cart='카트 사진 보여줘';
const shift=(iso,n)=>new Date(Date.parse(iso)+n*86400000).toISOString().slice(0,10);
const korean=iso=>Number(iso.slice(5,7))+'월 '+Number(iso.slice(-2))+'일';

function fixture(today='2026-12-20',missing=[]) {
  // Just after midnight in Korea, still the previous UTC day.
  const now=Date.parse(today+'T00:01:00+09:00'), uid=71;
  const dates=Array.from({length:45},(_,i)=>shift(today,-i));
  // Include decoys outside the query window so the boundary cannot pass by accident.
  const rows=[shift(today,1),...dates,shift(today,-45)].filter(d=>!missing.includes(d)).map((date,i)=>({
    date,carts:[{no:String(100+i)}],clubN:1,
    photos:Object.fromEntries(legs.map(leg=>[leg,['cart_'+date+'_'+leg+'_'+i+'.jpg']]))
  }));
  const calls=[], models=[];
  const handle=didiChat({
    now:()=>now,retainDays:()=>45,danbuPartOn:()=>'',
    rounds:(iso,id)=>{calls.push([id]);return {date:iso,rounds:{1:{part:'1',teeTime:'07:15',kind:'work'}}};},
    cartcheck:{photoHistory:(...args)=>{calls.push(args);return rows;}}
  },(...args)=>{models.push(args);throw Error('local lookup only');});

  async function ask(question,context) {
    let result;
    await handle({user:{status:'active',id:uid},is:t=>t==='application/json',get:()=>null,body:{question,context}},
      {set(){},json(value){result=JSON.parse(JSON.stringify(value));},sendStatus(code){result=code;}});
    assert.equal(models.length,0,question);
    assert.equal(result?.source,'local',question+' → '+String(result));
    for(const call of calls.splice(0)) assert.deepEqual(call,call.length===1?[uid]:[uid,dates[44],today]);
    return result;
  }
  async function expectDay(question,iso,context,cartOnly=false) {
    const r=await ask(question,context);
    const expected=rows.find(row=>row.date===iso);
    assert.equal(r.context?.period,iso,question+' → '+r.answer);
    const wanted=(cartOnly?legs.slice(0,2):legs).flatMap(k=>expected.photos[k]);
    assert.deepEqual((r.photos||[]).map(p=>p.file).sort(),wanted.sort(),question+' → '+r.answer);
    if(!cartOnly) assert.ok(r.answer.includes(expected.carts[0].no+'번'),question+' → '+r.answer);
    return r.context;
  }
  return {dates,ask,expectDay};
}

for(const today of ['2027-01-13','2028-03-12']) {
  for(const [format,print] of [['ISO',d=>d],['월·일',korean]]) {
    test(today+' 기준 45일 전체 '+format+' 조회',async()=>{
      const {dates,expectDay}=fixture(today);
      for(const iso of dates) {
        await expectDay(print(iso)+' 날 '+album,iso);
        await expectDay(print(iso)+' '+cart,iso,undefined,true);
      }
    });
  }
}

for(const cartOnly of [true,false]) {
  const label=cartOnly?'카트 사진':'카트 번호와 카트·클럽 전후 사진';
  const request=cartOnly?cart:album;
  test(label+'의 날짜를 바꿔도 요청 범위 유지',async()=>{
    const {expectDay}=fixture();
    let context=await expectDay('11월 27일 '+request,'2026-11-27',undefined,cartOnly);
    for(const [q,iso] of [
      ['26일은?','2026-11-26'],['그럼 12/1은?','2026-12-01'],
      ['26.11.26','2026-11-26'],['20261201','2026-12-01'],['그날도','2026-12-01'],
      ['11월 26일로 해줘','2026-11-26'],['그럼 다음날도','2026-11-27'],
      ['지난달 26일','2026-11-26'],['12월 1일은?','2026-12-01'],
      ['그 전날은?','2026-11-30'],['그럼 다음날도','2026-12-01']
    ]) context=await expectDay(q,iso,context,cartOnly);
  });
  for(const [q,iso] of [
    ['그럼 12/1은?','2026-12-01'],['11월 26일로 해줘','2026-11-26'],
    ['그럼 다음날도','2026-11-28'],['지난달 26일','2026-11-26']
  ]) test(label+' 11월 27일 조회 후 '+q,async()=>{
    const {expectDay}=fixture();
    const context=await expectDay('11월 27일 '+request,'2026-11-27',undefined,cartOnly);
    await expectDay(q,iso,context,cartOnly);
  });
  test(label+' 지난달 날짜 직접 지정',async()=>{
    const {expectDay}=fixture();
    await expectDay('지난달 26일 '+request,'2026-11-26',undefined,cartOnly);
    await fixture('2027-01-13').expectDay('지난달 26일 '+request,'2026-12-26',undefined,cartOnly);
  });
  test(label+'의 연말과 윤일 전후 이동',async()=>{
    for(const [today,start] of [['2027-01-13','2026-12-31'],['2028-03-12','2028-02-28']]) {
      const {expectDay}=fixture(today);
      let context=await expectDay(start+' '+request,start,undefined,cartOnly);
      for(let i=1;i<=2;i++) context=await expectDay('그럼 다음날도',shift(start,i),context,cartOnly);
      await expectDay('그 전날은?',shift(start,1),context,cartOnly);
    }
  });
  test(label+'의 미기록일·보관 기간 초과·미래·잘못된 날짜는 대체 사진 금지',async()=>{
    const {ask,expectDay}=fixture('2026-12-20',['2026-11-26']);
    const context=await expectDay('11월 27일 '+request,'2026-11-27',undefined,cartOnly);
    for(const value of ['2026-11-26','2026-11-05','2026-12-21','11월 31일','2026-02-29','2026-13-01','2026-12-00']) {
      const q=value+' '+request;
      const r=await ask(q,context);
      assert.equal(r.photos?.length||0,0,q+' → '+r.answer);
      assert.equal(r.uncertain,true,q);
    }
    const missing=await ask('26일은?',context);
    assert.equal(missing.photos?.length||0,0);
    assert.equal(missing.uncertain,true);
    assert.equal(missing.context?.period,'2026-11-26');
  });
}
