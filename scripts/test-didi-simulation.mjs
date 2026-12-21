// This is a conversation generator for QA, never a source of training labels.
// Cross dates, ways of asking, reasons and changing records so an answer
// memorised for one fixture cannot pass the other conversations.
import {didiChat} from '../src/didi.mjs';
import {kst} from '../src/didi-ai.mjs';
import assert from 'node:assert/strict';

const now=Date.parse('2026-12-21T11:00:00+09:00');
const days=[['모레',2],['이번주 금요일',4],['12월 28일',7],['신정',11]];
const openings=['{day}에 휴무 신청할까?', '디디야 {day} 하루 쉴까', '{day} 휴무 내는 게 좋을까요?', '{day}에휴무쓸까',
  '디디야 {day} 하루 쉴까 말까', '{day}에 내가 휴무를 쓰는 게 나을까? 안 쓰는 게 나을까?',
  '{day}에 휴무를 쓰는 게 좋을까?', '{day}에 쉬는 게 나을까?', '{day} 휴무 신청 어때?'];
const reasons=[
  ['몸이 너무 안 좋아서 그래','care'],['며칠째 목소리가 안 나와서 그래','care'],
  ['가족 약속이 잡혔어','event'],['그날은 일해도 돼','flex'],
  ['이유는 굳이 말하고 싶지 않아','private'],['그냥 네가 확인해 줘','private'],
  ['요즘 계속 일해서 지쳤어','rest'],['비가 오면 어쩌나 해서','weather']
];
let total=0,turns=0,hits=0;
const errors=new Map();
async function play(offset,q,reason,intent,initial,index){
  const iso=kst(now,offset),uid=3000+index;
  let chance=initial,context,reads=0,applications=0;
  const runner=didiChat({
    now:()=>now,getProfile(id){assert.equal(id,uid);return {board_name:'모의회원'};},
    forecastFor(){
      reads++;
      return {ok:true,at:now,me:'모의회원',days:Array.from({length:12},(_,i)=>({
        iso:kst(now,i),seenAt:now-15*60000,applies:[{kind:'휴가',name:'모의비공개'}],
        line:{rows:[{seq:1,name:'모의회원',prob:i===offset?chance:11}]}}))};
    },
    weather:{getDaily:()=>({[iso]:{pop:54,lo:1,hi:8,code:61}})},
    wd:{workDays:()=>({done:[0,1,3,3].map(n=>({date:kst(now,-n)}))})},
    requestList:async(name,month)=>{
      applications++;assert.equal(name,'모의회원');assert.equal(month,iso.slice(0,7).replace('-',''));
      return {ok:true,list:[]};
    }
  },async()=>null);
  async function ask(question){
    let out;
    await runner({body:{question,context,menus:['ask','calc']},user:{id:uid,status:'active'},
      get:()=>null,is:()=>true},{set(){},once(){},json(x){out=JSON.parse(JSON.stringify(x));},sendStatus(){}});
    turns++;
    assert.ok(out?.answer,'no answer');
    context=out.context;
    assert.equal(context?.iso,iso,'wrong date');
    assert.equal(context?.objective,'timeoff','lost topic');
    assert.doesNotMatch(JSON.stringify(out),/모의비공개|모의회원|NaN|undefined|신청해 뒀/);
    if(process.argv.includes('--transcripts'))console.log(JSON.stringify({index,question,answer:out.answer,details:out.details||'',actions:out.choices?.map(c=>c.label)||[]}));
    return {main:out.answer,details:out.details||'',all:[out.answer,out.details].filter(Boolean).join('\n')};
  }
  const first=await ask(q);
  if(/말까|안 쓰는|좋을|나을|어때/.test(q)){
    assert.doesNotMatch(first.all,/[?？]|출발|옷차림|이유를/,'unrelated first response');
    assert.ok(first.details.includes(initial+'%'),'ground the advice immediately');
    assert.doesNotMatch(first.main,/%|번째|계산기|평균|기준|대바/,'unsolicited evidence');
    assert.ok(first.main.length<=85&&(first.main.match(/\./g)||[]).length<=2,'long recommendation');
    assert.match(first.main,initial<30?/아껴/:initial>=70?/미리 휴무/:/기다려/);
    assert.equal(reads,1,'comparison forecast');
    assert.equal(applications,1,'comparison status');
    reads=applications=0;
  }else{
    assert.ok(first.main.length<=80&&first.main.match(/[?？]/g)?.length===1,'first question');
    assert.equal(reads+applications,0,'premature lookup');
  }
  const second=await ask(reason);
  assert.doesNotMatch(second.all,/[?？]/,'duplicate question');
  assert.ok(second.all.includes(initial+'%'),'initial forecast');
  assert.equal(reads,1,'forecast not read once');
  assert.equal(applications,1,'application not read once');
  if(initial<30&&intent!=='weather'){
    assert.doesNotMatch(second.all,/신청을? ?서두|미리 신청|휴무를? ?신청해|쉬기 좋은|신청이 가능한지/,'pressure at low probability');
  }
  if(intent==='care')assert.doesNotMatch(second.all,/중요한 일정|꼭 비워|신청자가 많아서|일정이라면/,'wrong rationale');
  if(intent==='care')assert.match(second.main,/걱정|마음이 쓰/,'care');
  if(intent==='event')assert.match(second.all,/미리|서두|서둘|일찍/,'event');
  if(intent==='rest')assert.match(second.main,/지치|힘드|힘들/,'rest');
  if(intent==='flex')assert.match(second.all,/아껴|아끼|지켜/,'flex');
  if(intent==='weather')assert.match(second.all,offset<=7?/54%/:/예보.{0,30}(?:없어요|까지만|까지 볼)/,'weather');
  if(intent==='private')assert.doesNotMatch(second.main,/말씀해|알려주|이유|사정/,'privacy');
  chance=100-initial;
  const third=await ask('왜 그렇게 생각해?');
  assert.equal(reads,2,'stale forecast');
  assert.ok(third.main.includes('아까 '+initial+'%에서 지금 '+chance+'%')&&
    third.details.includes(chance+'%')&&!third.details.includes(initial+'%'),'changed forecast');
  assert.doesNotMatch(third.all,/[?？]/);
  assert.ok(third.main.split('\n').length<=3&&third.main.length<175,'long explanation');
  if(chance<30)assert.doesNotMatch(third.all,/신청을? ?서두|미리 신청|휴무를? ?신청해|신청이 가능한지/,'pressure after update');
}
for(const [day,offset] of days)for(const format of openings)for(const [reason,intent] of reasons)for(const initial of [17,49,82]){
  const q=format.replace('{day}',day);
  total++;
  try {await play(offset,q,reason,intent,initial,total);hits++;}
  catch(e){const key=e.message.split('\n')[0];if(!errors.has(key))errors.set(key,{q,reason,count:0});errors.get(key).count++;}
}
console.log('Didi simulations '+hits+'/'+total+' conversations, '+turns+' turns, '+errors.size+' types of failure');
if(errors.size){for(const [k,v] of errors)console.log('FAIL',k,v);process.exitCode=1;}
