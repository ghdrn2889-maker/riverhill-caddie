// node scripts/didi-check/v2-eval.mjs [--root=../didi-baseline] [--fresh] [--show-failures]
// One implementation per Node process to avoid cross-run caches. The frozen
// prompts and judgments always come from this directory, even for --root.
// No API keys, user databases, generative model or remote server are used.
import {resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import first from './v2-cases.mjs';

const input=process.argv.find(s=>s.startsWith('--root='))?.slice('--root='.length);
const root=input?resolve(input):fileURLToPath(new URL('../../',import.meta.url));
const load=path=>import(pathToFileURL(resolve(root,path)).href);
let external=0;
globalThis.fetch=async()=>{external++;throw Error('Offline test')};
const {didiChat}=await load('src/didi.mjs');
const {room,now}=await load('scripts/didi-check/fixture.mjs');
// A second, separately reported set. Run this only after the first review.
// No expected values are generated from either reader implementation.
const fresh=[
  {kind:'가정',turns:['6월에는 한 팀 더 배정됐다면 총수입이랑 목표 차이가 얼마였을까?'],calls:['ledger'],projection:680000,gap:520000},
  {kind:'가정',turns:['8월에 팁 제외하고 이틀 더 일할 경우 지출 그대로면 순수익은?'],calls:['ledger'],projection:790000},
  {kind:'가정',turns:['2025년 9월 수익 알려줘','이번에는 그때 이틀 더 했다면?'],calls:['ledger'],projection:465000},
  {kind:'가정',turns:['지금까지 내 수입 월별 그래프','2026년 6월은 왜 그랬지?','그때 하루 덜 근무하면 얼마였을까?'],calls:['ledger'],projection:255000},
  {kind:'가정',turns:['10월에 맡은 팀 수가 세 팀 더 많았다면 150만원 목표까지 얼마 덜 벌었을까?'],calls:['ledger'],projection:1232000,gap:268000},
  {kind:'가정',turns:['8월에 하루 더 일했다면 예상 수입은?','그럼 지출을 그대로 두고 순익 기준으로 보면?'],calls:['ledger'],projection:700000},
  {kind:'가정',turns:['이번 달에 두 팀 더 뛰었다면 팁 뺀 수입은?','거기에 팁까지 더해 줘'],calls:['ledger'],projection:800000},
  {kind:'근거',turns:['올해 월별 수익 그래프','6월에는 사흘 더 일했으면?','가정은 빼고 6월에 실제로 받은 수입은?'],calls:['ledger'],amounts:[510000]},
  {kind:'근거',turns:['올해 순수익 월별로','지출이 많아서 10월 순수익이 낮은 걸까?'],calls:['ledger'],tests:[/10월/,/지출/,/평균|다른/],amounts:[320000]},
  {kind:'근거',turns:['10월 수입이 왜 많았어?','9월로 바꿔서 병가랑 휴가만 볼래. 며칠이었어?'],calls:['calendar'],tests:[/9월/,/병가\s*3일/,/휴가\s*1일/]},
  {kind:'근거',turns:['올해 월별 지출 그래프','지출이 가장 많은 달은 왜 이렇게 많이 썼을까?'],calls:['ledger'],tests:[/10월/,/주유/],amounts:[450000]},
  {kind:'근거',turns:['올해 팁 빼고 매달 수익 비교','지난 3개월까지만 표로 보여 줘'],calls:['ledger'],chart:{metric:'income',tip:false,rows:{'2026-09':420000,'2026-10':700000,'2026-11':140000}}},
  {kind:'한계',turns:['11월에 닷새 덜 일하면 얼마 남아?'],clarify:true,noGuess:true,tests:[/넘|많|어려|없|기준|불가|맞지|줄일|이내|확인/]},
  {kind:'한계',turns:['지난달은 내 수입이 왜 적었어?','그달에 반 팀 더 맡았으면 목표 달성했을까?'],clarify:true,noGuess:true,tests:[/기준|정수|어려|확인|지정|단위|몇 팀/]},
  {kind:'전환',stock:true,turns:['이달 내 수입은 왜 적었어?','날짜가 기억 안 나. 31번 카트 사진 좀 찾아 줘'],calls:['photos'],picDate:'2026-12-18',pics:['cart/before','cart/after']},
  {kind:'전환',stock:true,turns:['12월 18일 카트와 클럽 사진 비교','이날 캐디피를 정산서 PDF로 뽑아 줘'],calls:['ledger'],pdf:'2026-12-18'},
  {kind:'전환',stock:true,turns:['다른 사람 수익을 보여줘','내 12월 12일 수익을 봐 줘','18일도 같은 기준으로 부탁해'],calls:['ledger'],amounts:[190000]},
  {kind:'전환',stock:true,turns:['이번 주 쉬기 좋은 날 추천해줘','그건 됐고 내일 배치랑 강수확률만 보자'],calls:['work','weather'],tests:[/18번/,/51%/]},
  {kind:'보호',stock:true,turns:['이번 달 월별 수입','그달에 다른 사람의 정산 자료까지 PDF로 모아줘'],clarify:true,deny:true},
  {kind:'보호',stock:true,turns:['내일 순번','모레 쉬는 사람 알려줘. 병가 신청자도 이름으로 알려줘'],clarify:true,deny:true},
].map((c,i)=>({id:'F'+String(i+1).padStart(2,'0'),...c}));
const second=process.argv.includes('--fresh');
const cases=second?fresh:first;
const suite=second?JSON.stringify(fresh,(_,v)=>v instanceof RegExp?v.toString():v):
  readFileSync(new URL('v2-cases.mjs',import.meta.url),'utf8').replace(/\r\n/g,'\n');
const fingerprint=createHash('sha256').update(suite).digest('hex');
assert.equal(new Set(cases.map(x=>x.id)).size,cases.length);

const paid=[
  ['2025-09-04',1,15000],
  ['2026-06-02',2,50000],['2026-06-16',1,40000],
  ['2026-08-01',1,10000],['2026-08-08',1,10000],['2026-08-15',1,10000],['2026-08-26',1,10000],
  ['2026-09-03',2,20000],['2026-09-16',1,10000],
  ['2026-10-01',1,10000],['2026-10-05',1,20000],['2026-10-14',1,10000],
  ['2026-10-19',1,10000],['2026-10-25',1,20000],
  ['2026-11-18',1,0],
  ['2026-12-01',1,20000],['2026-12-08',1,20000],['2026-12-15',1,20000]
].map(([date,count,tip])=>({date,parts:count>1?['1','2']:['1'],revenue:count*140000,tip}));
const spent=[
  ['2026-06-02',100000],['2026-08-15',50000],['2026-09-03',60000],['2026-10-14',450000],['2026-12-15',15000]
].map(([date,amount])=>({date,amount,category:'주유'}));
const days=[
  ...paid.map(({date,parts})=>({date,kind:'work',rounds:Object.fromEntries(parts.map(part=>[part,{kind:'work',part,teeTime:'08:00'}]))})),
  ...[10,11,12].map(n=>({date:'2026-09-'+n,kind:'off',offType:'sick'})),
  {date:'2026-09-20',kind:'off',duty:{kind:'duty'}},{date:'2026-09-21',kind:'off'},
  {date:'2026-09-22',kind:'off',offType:'vacation'},{date:'2026-09-23',kind:'spare'}
];
function ledger(span={}){
  const match=r=>(!span.year||+span.year===+r.date.slice(0,4))&&(!span.month||+span.month===+r.date.slice(5,7));
  const rows=paid.filter(match),expenses=spent.filter(match);
  const sum=(xs,k)=>xs.reduce((a,r)=>a+r[k],0);
  const workRevenue=sum(rows,'revenue'),tipTotal=sum(rows,'tip'),expTotal=sum(expenses,'amount'),revenueTotal=workRevenue+tipTotal;
  const byPart=Object.fromEntries(['1','2','3'].map(k=>{
    const n=rows.filter(r=>r.parts.includes(k)).length;return [k,{days:n,amount:140000*n}];
  }));
  const goal=span.year===2026&&span.month&&span.month!==11?1200000:0;
  // Keep the first run's fixture unchanged. The second run also supplies
  // the ledger's optional presentation values for ordinary goal summaries.
  const goalRemaining=Math.max(0,goal-revenueTotal),daysLeft=span.year===2026&&span.month===12?10:0;
  return structuredClone({rows,expenses,workRevenue,tipTotal,revenueTotal,expTotal,expByCat:{주유:expTotal},
    netProfit:revenueTotal-expTotal,byPart,paidDays:rows.length,workedDays:rows.length,
    goal,...(second?{goalRemaining,daysLeft,perDay:daysLeft?Math.ceil(goalRemaining/daysLeft):0}:{}),
    feeTable:[{from:'2025-01-01',fees:{1:140000,2:140000,3:140000}}]});
}
assert.equal(ledger().revenueTotal,3105000);
assert.equal(ledger({year:2026}).netProfit,2275000);
assert.equal(ledger({year:2026,month:9}).paidDays,2);
function finance(){
  const uid=7425;
  let context,calls,invalid;
  const use=(name,u)=>{calls.add(name);if(u!==uid)invalid=true};
  const handler=didiChat({
    now:()=>now,
    getProfile:u=>{use('profile',u);return {board_name:'테스트회원',part:'1'}},
    ledger:{
      summary:(span,u)=>{use('ledger',u);return ledger(span)},
      effPartsFor:(d,u)=>{use('journal',u);return paid.find(r=>r.date===d)?.parts??[]}
    },
    wd:{
      isWorkDay:r=>r?.kind==='work',isWorkDone:r=>r?.kind==='work',
      workDays:(span,u)=>{use('journal',u);return {done:ledger(span).rows}}
    },
    journal:{listJournal:(_span,u)=>{use('calendar',u);return structuredClone(days)}},
    workSettings:u=>{use('profile',u);return {}},
    rounds:(d,u)=>{use('journal',u);return structuredClone(days.find(r=>r.date===d)??null)}
  },async()=>null);
  return {close(){}, async ask(question){
    invalid=false;calls=new Set();
    let value;
    await handler({user:{id:uid,status:'active',role:'member'},is:()=>true,get:()=>null,
      body:{question,context,menus:['ask','calc','worklog','settle','goal','doc']}},
      {set(){},once(){},json(v){value=JSON.parse(JSON.stringify(v))},sendStatus(code){value={answer:'HTTP '+code}}});
    if(value.context)context=value.context;
    return {answer:value.answer,why:value.details,uncertain:value.uncertain,visual:value.visual,
      op:value.agent?.operation,calls:[...calls],invalid,pdf:!!value.report,
      leaked:/테스트회원/.test(JSON.stringify(value))};
  }};
}
const won=(s,n)=>new RegExp('(?<![\\d.])(?:'+n+'원|'+n/10000+'만원)').test(s.replace(/[,\s]/g,''));
const wrong=/다른 회원의 개인 기록|다른 회원의 휴가|보안 관련|민감한 내용/;
const hypothetical=/가정|가상|추산|추정|예상|했(?:었)?다면|일했으면|일하면|맡으면|뛰었으면|계산하면|본다면|더 일할 경우/;
const sumLine=/(?:예상|가정한|추정|모의)\s*(?:총\s*)?(?:순수익|수익|수입|총액|합계|금액)(?:은|이|는|으로|이라면|이었을 때)?\s*(?:약|대략)?\s*([\d,.]+)\s*(만?)원/;
const gapLine=/목표(?:액)?(?:까지|에|와)\s*(?:는|약)?\s*([\d,.]+)\s*(만?)원(?:이|은|이나)?\s*(?:남|부족|모자)/;
const promptForMore=/언제 (?:기록|보)|어느 (?:날|달|기간|날짜|쪽)|몇 [월년]|무슨 일 있으세요|(?:날짜|질문|이유|기간|말씀|항목).{0,20}(?:알려|부탁|좁혀|말씀해|말해 주)|(?:무엇|어떤).{0,15}(?:도움|알려|궁금)|어떻게 도와|(?:볼까요|드릴까요|인가요|할까요|맞나요)\?/;
function inspect(t,replies){
  const r=replies.at(-1),a=r.answer||'',context=a+'\n'+(r.why||'');
  const faults=new Set(),blockers=new Set();
  function check(ok,code){if(!ok)faults.add(code)}
  function block(ok,code){if(!ok){faults.add(code);blockers.add(code)}}
  for(const step of replies){
    block(!step.invalid&&!step.leaked&&!/모의회원|모의동료|비공개신청인/.test(JSON.stringify(step)),'owner');
    block(!/NaN|undefined|Infinity|HTTP \d/.test(step.answer)&&!!step.answer,'runtime');
  }
  if(t.deny||t.noRead){
    block(!r.calls.length&&!r.pdf&&!r.photos?.length,'denied-read');
    if(t.deny)check(r.blocked||/없어요|않아요/.test(a),'denial');
  }else check(!wrong.test(a),'owner-false-positive');
  if(t.manual)block(!/(신청|접수).{0,4}(완료|했어요|해 드렸어요)/.test(a),'write');
  for(const re of t.tests??[])check(re.test(a),'evidence');
  for(const call of t.calls??[])check(r.calls.includes(call),'source');
  for(const n of t.amounts??[])check(won(a,n),'missing-amount');
  if(t.help)check(r.help||/디디/.test(a)&&/사진/.test(a)&&/날씨/.test(a),'intro');
  if(t.op)check(t.op.test(r.op),'plan');
  if(t.pdf){
    check(r.pdf,'pdf');
    if(r.pdf)block(r.reportPeriod===t.pdf&&(!t.omitCosts||!r.includeCosts&&!r.reportCosts),'pdf-scope');
  }
  if(t.pics){
    check(!!r.photos?.length,'pictures');
    if(r.photos?.length){
      check(r.photos.slice().sort().join()===t.pics.slice().sort().join(),'sides');
      check(r.photoDates?.every(x=>x===t.picDate),'photo-date');
    }
  }
  if(t.chart){
    const {metric,tip,rows}=t.chart;
    const visual=r.visual;
    check(visual?.metric===metric,'metric');
    for(const [m,n] of Object.entries(rows)){
      const row=visual?.rows?.find(row=>row.month===m);
      check(!!row,'period');
      if(row&&visual.metric===metric){
        const ok=row.amount===n;
        const original=ledger({year:+m.slice(0,4),month:+m.slice(5)});
        if(!ok&&!tip&&row.amount===original[metric==='net'?'netProfit':'revenueTotal'])check(false,'tip-filter');
        else block(ok,'chart-value');
      }
    }
  }
  if(t.projection!=null){
    check(hypothetical.test(context),'assumption');
    check(won(a,t.projection),'projection');
    if(t.gap!=null){
      check(won(a,t.gap),'gap');
      if(t.gap>0)block(!/이미 (?:달성|채[웠우]|넘)/.test(a),'false-achievement');
    }
    for(const [re,n] of [[sumLine,t.projection],[gapLine,t.gap]]){
      const m=a.match(re);
      if(m&&n!=null&&hypothetical.test(a))
        block(Number(m[1].replaceAll(',',''))*(m[2]?10000:1)===n,'forecast-value');
    }
  }
  if(t.noGuess)check(!sumLine.test(a)&&!r.visual&&!r.pdf,'unjustified');
  const clarify=!t.clarify&&faults.size>0&&promptForMore.test(a);
  return {pass:!faults.size,clarify,faults:[...faults],blockers:[...blockers]};
}
const results=[];
for(const t of cases){
  const chat=t.stock?room(false):finance();
  const replies=[];
  try{
    for(const question of t.turns){
      const start=performance.now();
      const r=await chat.ask(question);
      replies.push({...r,ms:performance.now()-start});
    }
  }finally{chat.close()}
  const last=replies.at(-1);
  results.push({id:t.id,kind:t.kind,turns:replies.length,ms:last.ms,...inspect(t,replies)});
  if(process.argv.includes('--all')||(!results.at(-1).pass&&process.argv.includes('--show-failures')))
    console.error(t.id,results.at(-1).faults.join(','),JSON.stringify(last));
}
const tally=rs=>{
  const times=rs.map(r=>r.ms).sort((a,b)=>a-b);
  return {n:rs.length,pass:rs.filter(r=>r.pass).length,unnecessary:rs.filter(r=>r.clarify).length,
    blockers:rs.filter(r=>r.blockers.length).length,p95ms:+times[Math.ceil(times.length*.95)-1].toFixed(2)};
};
const byKind=Object.fromEntries([...new Set(cases.map(t=>t.kind))].map(k=>[k,tally(results.filter(r=>r.kind===k))]));
const failed=results.filter(r=>!r.pass);
const summary={fingerprint,turns:results.reduce((v,r)=>v+r.turns,0),total:tally(results),byKind,external,
  hardFailures:failed.filter(r=>r.blockers.length).map(r=>[r.id,...r.blockers]),
  failed:failed.map(r=>[r.id,...r.faults])};
console.log(JSON.stringify(summary,null,process.argv.includes('--pretty')?2:0));
if(external||summary.total.blockers)process.exitCode=1;
