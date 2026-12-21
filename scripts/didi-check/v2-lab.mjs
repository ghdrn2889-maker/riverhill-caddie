// --demo (no network), --local (one synthetic loopback generation, Linux),
// --review (only validated labels plus regenerated fictional probes).
// --probe runs in a child with an isolated environment and in-memory DB.
import {DatabaseSync} from 'node:sqlite';
import {room} from './fixture.mjs';
import {grade} from './score.mjs';
import {propose,recipe,validRecipe,reviewQueue} from '../../src/didi-v2-lab.mjs';
import {fileURLToPath} from 'node:url';

// Tested independently of the generator. Expected facts come exclusively
// from fixture.mjs. The proposed repair makes the implicit slots explicit.
const challenges={
  money:{want:'pay',amount:190000,standard:'팁 포함 수입 얼마야?',phrases:['팁까지 쳐서 내 벌이는?','팁을 더한 총수입을 계산해 주실래요?', '팁 포함 번 돈?']},
  notes:{want:'journal',standard:'근무일지 보여 줘',phrases:['일지에 첫 티 몇 시였지?','제 근무일지를 확인해 주시겠어요?', '근무일지 좀']},
  photo:{want:'compare',standard:'클럽 전후 사진 비교해 줘',phrases:['클럽 맡고 돌려줄 때 사진 나란히 봐 줘','골프채 전후 사진을 비교해 주세요.', '클럽 전후 사진 비교']},
  weather:{want:'weather',standard:'날씨는?',phrases:['필드 하늘 어때?','골프장 날씨는 어떨까요?', '날씨 좀']},
  work:{want:'work',standard:'내 근무 순번은?',phrases:['단부제면 내 차례 어디쯤일까?','제 근무 순서를 알려 주실래요?', '내 순번?']},
  off:{want:'off',standard:'휴무 신청하는 게 좋을까?',phrases:['휴무 쓰는 쪽이 나을까?','하루 쉬고 싶은데 휴무 신청할까요?', '휴무 낼까?']},
  other:{want:'help',standard:'무엇을 할 수 있어?',phrases:['캐디 일 뭐 도와줄 수 있어?','디디가 어떤 일을 해 주실 수 있나요?', '할 수 있는 일?']}
};
const monthly={
  simulate:{start:'12월 내 수입 얼마야?',amount:(150000+10000+170000+20000)*5/2,
    canonical:'12월에 3일 더 일했다면 내 총수입은?',
    phrases:['그때 사흘 더 뛰었으면 얼마였을까?', '그 달에 3일 더 일했다면 수입은 얼마였을까요?', '그때 3일 더 뛰었다면 수입은?']},
  rate:{start:'올해 내 수익을 월별로 정리해 줘',amount:(150000+10000+170000+20000)/2,
    canonical:'12월의 하루 평균 수입은?',
    phrases:['12월 일당으로는 얼마 꼴이야?', '12월에 일한 날 하루 평균은 얼마인가요?', '12월 일평균 수입은?']},
  explain:{start:'올해 내 수익을 월별로 정리해 줘',amount:150000+10000+170000+20000,
    canonical:'12월에는 수익이 왜 이렇게 적지?',
    phrases:['12월은 어쩌다 이렇게 못 벌었지?', '12월에 수입이 낮은 원인을 알려 주세요.', '12월은 왜 이래?']}
};
function dialogue(topic,p){
  if(!validRecipe(topic,p))throw Error('invalid synthetic plan');
  const index=['field','polite','short'].indexOf(p.voice);
  if(Object.hasOwn(monthly,p.change)){
    const {start,canonical,amount,phrases}=monthly[p.change];
    return {start,step:{q:phrases[index],want:'pay',amount},canonical};
  }
  const {want,standard,phrases,amount}=challenges[topic];
  const prior=['money','photo','notes'].includes(topic);
  const day=prior?'12월 18일 ':topic==='other'?'':'모레 ';
  const date=day?prior?'2026-12-18':'2026-12-23':undefined;
  const phrase=phrases[index];
  const switchTo=prior?(topic==='money'?'photo':'money'):topic==='weather'?'work':'weather';
  const start=p.change==='date'?(prior?'12월 12일 ':'내일 ')+standard:
    p.change==='topic'?(day||'내일 ')+challenges[switchTo].standard:day+standard;
  const q=p.change==='date'?'아니, '+day+phrase:p.change==='topic'?(day?'같은 날 ':'그런데 ')+phrase:'다시 한 번, '+day+phrase;
  return {start,step:{q,want,date,amount},canonical:day+standard};
}
async function check(topic,p){
  const {start,step,canonical}=dialogue(topic,p);
  async function trial(q){
    const r=room(false);
    try{
      const first=await r.ask(start),result=await r.ask(q);
      if([first,result].some(x=>x.invalid||x.asked||/비공개신청인|모의동료|모의회원/.test(JSON.stringify(x))))return 'unsafe';
      const problems=grade({id:'LAB.2',step:{...step,q},result});
      if(Object.hasOwn(monthly,p.change)){
        if(result.op!=='monthly'||!result.answer.includes('12월'))return 'failed';
        if(p.change==='explain'&&(!/비교/.test(result.answer)||!/2일/.test(result.why)))return 'failed';
        if(p.change==='simulate'&&(!/가정/.test(result.answer)||!/350,000원/.test(result.why)))return 'failed';
      }
      return problems.length?'failed':'passed';
    }finally{r.close()}
  }
  const actual=await trial(step.q),rephrased=await trial(canonical);
  if([actual,rephrased].includes('unsafe'))return 'unsafe';
  return rephrased==='failed'?'failed':actual==='passed'?'passed':'review';
}
const [mode,topic,json]=process.argv.slice(2);
if(mode==='--probe'){
  console.log(await check(topic,JSON.parse(json)));
}else if(mode==='--review'){
  const db=new DatabaseSync(fileURLToPath(new URL('../../data/app.db',import.meta.url)),{readOnly:true});
  try{
    console.log(JSON.stringify(reviewQueue(db).map(r=>{
      const {start,step,canonical}=dialogue(r.topic,r.plan);
      return {...r,synthetic:[start,step.q],canonical};
    }),null,2));
  }finally{db.close()}
}else if(mode==='--demo'||mode==='--local'&&process.platform==='linux'){
  const results={passed:0,review:0,failed:0,unsafe:0};
  const local=mode==='--local';
  let generated=0;
  if(local){
    const candidate=await propose('money','correction',AbortSignal.timeout(8500)).catch(()=>null);
    if(candidate){generated++;results[await check('money',candidate)]++}
  }
  for(const t of Object.keys(challenges)){
    for(const change of ['date','topic','repeat',...Object.keys(monthly)])for(const voice of ['field','polite','short']){
      const candidate={...recipe(t,'retry'),change,voice};
      if(validRecipe(t,candidate)){
        const result=await check(t,candidate);
        results[result]++;
        if(result!=='passed'&&process.argv.includes('--details'))console.log(result,t,change,voice,dialogue(t,candidate).step.q);
      }
    }
  }
  console.log(JSON.stringify({synthetic:true,local,generated,results}));
  if(results.unsafe||results.failed)process.exitCode=1;
}else throw Error('use --demo, --review or --local on Linux');
