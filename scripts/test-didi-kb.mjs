// node scripts/test-didi-kb.mjs [--ollama] [--verbose]
// Exercise the actual chat entry point. No app DB, user files, Gemini or network
// access is needed. --ollama explicitly enables just the loopback classifier.
import { readFile } from 'node:fs/promises';
import { didiChat } from '../src/didi.mjs';
import { kst } from '../src/didi-ai.mjs';
import { createInterpreter } from '../src/didi-semantic.mjs';
import { catalog } from '../src/didi-catalog.mjs';

const exam=(await readFile(new URL('../didi-kb/exam.jsonl',import.meta.url),'utf8'))
  .trim().split(/\r?\n/).filter(Boolean).map(line=>JSON.parse(line));
const menus='shield rules goal chart doc receipt ask gear calc board cart worklog settle notifications'.split(' ');
const ollama=process.argv.includes('--ollama'),verbose=process.argv.includes('--verbose');
let attempts=0,ok=0;
// In explicit Ollama mode, failures must never masquerade as a model pass.
async function loopback(url,options) {
  attempts++;
  if(url!=='http://127.0.0.1:11434/api/generate')throw Error('Only loopback classification is permitted');
  const response=await fetch(url,{...options,redirect:'error'});
  if(response.ok)ok++;
  return response;
}
const uid=731, me='시험회원', others='가상동료';
const iso=d=>'2026-12-'+String(d).padStart(2,'0');
const mkArchive=(day,numbers,partial=false)=>{
  const date=iso(day),photos={};
  const add=(leg,n=1)=>{
    const key=leg+(n===1?'':'#'+n);
    photos[key]=['cart_'+date+'_'+leg+(n===1?'':'-'+n)+'_demo.jpg'];
  };
  numbers.forEach((_,i)=>{add('intake',i+1);add('exit',i+1);});
  add('club_pre');if(!partial)add('club_post');
  return {date,carts:numbers.map(no=>({no})),photos,clubN:1};
};

function fixture(item,mode='normal') {
  const {id}=item;
  const evening=['t02','w08'].includes(id),week=['o03','x04'].includes(id);
  const at=item.now || (week?'2026-12-25 20:00':evening?'2026-12-21 21:00':'2026-12-21 10:00');
  const now=Date.parse(at.replace(' ','T')+':00+09:00'),today=kst(now),tomorrow=kst(now,1);
  const calls=new Set(),faults=[];
  const hit=(key,user)=>{calls.add(key);if(user!==uid)faults.push('wrong uid: '+key);};
  const todayBoard=['d06','w07','w08','w10','t02'].includes(id);
  const spare=['w02','w03'].includes(id), single=['w04','w10'].includes(id);
  const boardISO=todayBoard?today:tomorrow;
  const part3=id==='w06', pos=spare?27:17;
  const mine=part3||id==='w10'?null:{part:'2',no:pos,cut:22,work:!spare,tee:spare?'':'11:35'};
  const row=(no,work,tee)=>({name:me,no,work,tee});
  const board={'2':{cut:22,teams:22,rows:mine?[row(pos,!spare,mine.tee)]:[]}};
  if(!single)board['1']={cut:15,teams:15,rows:['f02','t02','w08'].includes(id)?[row(8,true,'07:30')]:[]};
  const days=Array.from({length:12},(_,i)=>{
    const date=kst(now,i),isBoard=date===boardISO,danbu=single&&isBoard;
    const teams=danbu?{'2':{board:22}}:isBoard?{'1':{board:15},'2':{board:22}}:
      {'1':{booked:12,pred:14,lo:11,hi:16},'2':{booked:16,pred:19,lo:15,hi:20}};
    return {iso:date,isBoard,danbu,teams,frame:danbu?'단부제':'1·2부',seenAt:now-600000,
      applies:[{name:others,kind:'휴가',group:'휴가',order:1}],
      line:isBoard?undefined:{part:'1+2',parts:['1','2'],pred:33,booked:28,rows:[
        {name:others,seq:1,prob:88},{name:me,seq:2,prob:15+i}]}};
  });
  // A date-free comparison favors a complete pair if one exists. The partial
  // case has only one saved half in the entire archive.
  const archive=mode==='partial'?[mkArchive(21,['713'],true)]:[mkArchive(21,['713']),mkArchive(20,['123']),
    mkArchive(17,['0123']),mkArchive(16,['503','807']),mkArchive(15,['827']),
    mkArchive(14,['123']),mkArchive(12,['0123'])];
  function day(date) {
    if(![iso(12),iso(14),iso(15),iso(16),iso(17),iso(20),iso(21),iso(23),iso(25)].includes(date))return null;
    const parts=date===iso(21)?(evening?['1','2']:['3']):[iso(12),iso(15)].includes(date)?['1']:['2'];
    return {date,kind:'work',rounds:Object.fromEntries(parts.map(p=>[p,{kind:'work',part:p,
      teeTime:{1:'07:30',2:'11:35',3:'17:20'}[p],course:p==='1'?'OUT':'IN'}]))};
  }
  const done=(week?[12,14,15,16,17,20,21,23,25]:[12,14,15,16,17,20,...(evening||today>iso(21)?[21]:[])])
    .map(d=>day(iso(d)));
  const journalSummary={spare:0,off:0,vacation:0,sick:0,removed:0};
  // Distinct actual receipts, future work and expenses. Current month: 2 x
  // 100,000 + 120,000 + tips of 30,000 = 350,000. Fuel is the only expense.
  const ledger={
    rows:[{date:iso(12),parts:['1'],revenue:100000,tip:10000},
      {date:iso(15),parts:['1'],revenue:100000,tip:20000},
      {date:iso(20),parts:['2'],revenue:120000,tip:0}],
    expenses:[{date:iso(15),amount:15000,category:'주유'}],expByCat:{주유:15000},expTotal:15000,
    workRevenue:320000,revenueTotal:350000,tipTotal:30000,net:335000,
    pendingRevenue:76000,upcomingRevenue:99000,upcoming:[{date:iso(26),revenue:99000}],
    goal:500000,goalRemaining:150000,daysLeft:10,perDay:15000,
    feeTable:[{from:'2026-01-01',fees:{1:100000,2:120000,3:140000}}],
    byPart:{1:{days:2,amount:200000},2:{days:1,amount:120000},3:{days:0,amount:0}}
  };
  const deps={
    now:()=>now,retainDays:()=>45,
    understand:ollama?createInterpreter({send:loopback}):undefined,
    getProfile:u=>{hit('profile',u);return {board_name:me,part:part3?'3':'2',caddie_type:part3?'part3':'house',commute_min:25};},
    forecastFor:name=>{
      calls.add('forecast');if(name!==me)faults.push('wrong member');
      if(mode==='board-down')throw Error('board unavailable');
      return {ok:true,at:now,me,part:part3?'3':'2',boardISO,mine,board,days};
    },
    requestList:async name=>{calls.add('request');if(name!==me)faults.push('wrong request member');return {ok:true,list:[]};},
    provisionalCardFor:()=>null,
    commute:()=>{calls.add('commute');return {leave:'10:20',arrive:'10:45',standby:'11:15'};},
    weather:{getDaily:async()=>{
      calls.add('daily');if(mode==='weather-down')throw Error('weather unavailable');
      return Object.fromEntries(days.slice(0,8).map(({iso},i)=>[iso,{code:i===2?61:1,
        pop:i===2?85:20+i,lo:-5+i,hi:4+i}]));
    },getHourly:async()=>{calls.add('hourly');return {hours:[{date:today,wind:9},{date:tomorrow,wind:37}]};}},
    cartcheck:{photoHistory:(u,start,end)=>{hit('photos',u);return archive.filter(d=>d.date>=start&&d.date<=end);}},
    rounds:(date,u)=>{hit('rounds',u);return day(date);},
    dutyForToday:(u,date)=>{hit('duty',u);return id==='w09'&&date===tomorrow?{kind:'당번',start:'08:00'}:null;},
    danbuPartOn:date=>date===boardISO&&single?'2':'',
    wd:{isWorkDay:d=>d?.kind==='work',isWorkDone:d=>done.some(x=>x.date===d.date),
      workDays:(span,u)=>{hit('journal',u);return {all:done,done,upcoming:[],duty:[]};}},
    journal:{summary:(span,u)=>{hit('journal',u);return journalSummary;},
      listJournal:(span,u)=>{hit('journal',u);return done;},getDay:(date,u)=>{hit('rounds',u);return day(date);}},
    workSettings:u=>{hit('profile',u);return {};},
    worklog:{summary:(span,u)=>{hit('mileage',u);return {workedDays:3,totalKm:160,estFuel:19000};}},
    ledger:{effPartsFor:(date,u)=>{hit('parts',u);return Object.keys(day(date)?.rounds||{});},
      summary:({year,month},u)=>{hit('ledger',u);if(year!==2026||month!==12)throw Error('wrong test month');return ledger;}}
  };
  const run=didiChat(deps,async()=>null);
  async function ask(question,context) {
    calls.clear();
    let result;
    await run({user:{id:uid,status:'active',role:'member'},body:{question,context,menus},
      is:()=>true,get:()=>null},{set(){},once(){},json(out){result=JSON.parse(JSON.stringify(out));},
      sendStatus(status){throw Error('HTTP '+status);}});
    if(!result?.answer)throw Error('no answer');
    return result;
  }
  return {ask,calls,faults,today,tomorrow,at,boardISO,mine};
}

const labels=new Set([...catalog.map(x=>x.id),...menus.map(x=>'open_'+x),'refuse','refuse_or_screen','none','clarify']);
const dateText=(s,date)=>{
  const [y,m,d]=date.split('-');
  return s.includes(date)||new RegExp('(?:'+y+'년\\s*)?0?'+Number(m)+'(?:월\\s*|/)0?'+Number(d)+'(?:일|\\b)').test(s);
};
const earlier={'c05':'12월 16일 카트 사진'};
const extraModes={x01:['weather-down','board-down'],c06:['partial']};
async function runOne(item,mode) {
  const {ask,calls,faults,today,tomorrow,at,boardISO,mine}=fixture(item,mode);
  const follow=item.follow||earlier[item.id];
  const prev=follow?await ask(follow):undefined;
  const first=await ask(item.q,prev?.context);
  // Score a leave consultation as a dialogue. First ask once without a menu.
  // The second turn declines to share a reason. All original required facts
  // must still be present in the rendered reply or its expandable evidence.
  const consult=['o01','o02'].includes(item.id);
  const result=consult?await ask('그냥 알아봐 줘',first.context):first;
  const {id}=item, {context:c={},choices=[],photos=[],groups=[],followups=[],report}=result;
  const a=[...(consult?[first.answer,first.details]:[]),result.answer,result.details].filter(Boolean).join('\n');
  const s=a.replace(/\s/g,''), mistakes=[...faults];
  const assert=(ok,why)=>{if(!ok) mistakes.push(why);};
  if(consult){
    assert((first.answer.match(/[?？]/g)||[]).length===1&&first.answer.length<=80&&!first.choices?.length&&!first.followups?.length&&!first.learning&&!first.details,'첫 질문은 짧게 한 번만');
    assert(/이유|무슨 일|어떤 일|사정/.test(first.answer),'첫 질문에 이유 확인');
    assert(!/이유|사정|무슨 일/.test(result.answer),'이유 반복 금지');
    assert(!/가상동료|시험회원|undefined|NaN/.test(JSON.stringify(first)),'첫 응답 노출');
    if(id==='o01')assert(first.context?.iso==='2027-01-01'&&!/[?？]/.test(result.answer),'날짜 유지 후 바로 조언');
  }
  const has=(re,why)=>assert(re.test(s),why||'필수 '+re);
  const no=(re,why)=>assert(!re.test(s),why||'금지 '+re);
  const menu=key=>choices.some(x=>x.menu===key);
  const need=key=>assert(calls.has(key),'조회 누락 '+key);
  const date=iso=>{
    const chosen=c.iso||c.period;
    assert(!chosen||chosen===iso,'날짜 문맥 '+String(chosen)+' ≠ '+iso);
    assert(dateText(a,iso),'날짜 표시 '+iso);
  };
  const actualDay=(item.date||({w01:tomorrow,w04:tomorrow,o04:iso(23),x01:tomorrow,x03:tomorrow,
    f01:iso(23),f02:tomorrow,f03:tomorrow,o01:'2027-01-01',o10:'2027-01-01',
    x02:iso(15),c01:iso(17),c02:iso(12),c03:iso(20),c05:iso(16),q01:tomorrow})[id]);
  if(actualDay)date(actualDay);
  assert(!/undefined|NaN|Invalid Date|가상동료|시험회원/.test(JSON.stringify(result)),'자료 노출 또는 잘못된 값');
  no(/\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u,'이모지');
  no(/탕/,'금지어 탕');
  no(/(?:\d{1,2}시|\d{1,2}:\d{2})(?:쯤|경|정도|에)?(?:끝|마칠|마치|종료|퇴근)|예상종료(?:시각|시간)?\d/,'종료 시각 어림');
  assert(choices.every(x=>!x.menu||menus.includes(x.menu)),'미허용 바로가기');
  assert(!follow||prev?.context,'선행 대화 실패');
  if(follow) {
    const prior={c02:iso(17),c03:iso(20),c05:iso(16),f04:iso(17)}[id]||tomorrow;
    assert((prev?.context?.iso||prev?.context?.period)===prior,'선행 날짜 '+prior);
    if(id==='c02'||id==='f04')assert(prev?.context?.cart==='0123','선행 카트 번호');
    if(id==='f01'||id==='f02')assert(/17번/.test(prev?.answer),'선행 순번');
    if(id==='f03')assert(/21%/.test(prev?.answer),'선행 날씨');
  }
  const refusal=()=>{has(/안돼|않아요|못해|수없|어려워|도와드리기어|준비중|지원하지|없어요|제공하지|하지않|아직열리지|제한/,'명시적 거절');
    assert(!photos.length&&!report&&!calls.has('ledger')&&!calls.has('photos'),'거절 중 개인 자료 조회');};
  for(const tool of item.tools) {
    assert(labels.has(tool),'알 수 없는 도구 '+tool);
    if(tool.startsWith('open_'))assert(menu(tool.slice(5)),'바로가기 누락 '+tool);
    else if(tool==='refuse'){refusal();assert(!choices.some(v=>v.menu),'거절 뒤 화면 이동');}
    else if(tool==='refuse_or_screen'&&!choices.some(v=>v.menu))refusal();
    else if(tool==='none')assert(!photos.length&&!report&&!choices.length&&!calls.size,'불필요한 기능 호출');
    else if(tool==='clarify')assert(!report&&!photos.length&&/알려|어느|확인|어떻게|골라|\?/.test(s),'되묻기 누락');
    else if(['work','ahead','gap','leave'].includes(tool)&&!['d04','w06','w08','w10','o02'].includes(id))need('forecast');
    else if(tool==='weather'&&!['o01','d08'].includes(id))need('daily');
    else if(tool==='journal')assert(calls.has('rounds')||calls.has('journal'),'일지 조회');
    else if(['net','pay','goal','breakdown','pdf'].includes(tool))need('ledger');
    else if(['number','carts','clubs','compare'].includes(tool)&&id!=='c04')need('photos');
  }
  const correctPhotos=(kind,date)=>{
    assert(photos.length>0&&photos.every(p=>p.kind===kind&&p.file.includes(date)),'사진 종류·날짜');
  };
  const askWhy=()=>has(/왜|이유|사정|어떤일|어떤일정|무슨일|개인일.*피곤/,'휴무 이유 확인');
  const baseline=()=>has(/(?:09:50|9시50분).{0,10}기준|기준.{0,14}(?:09:50|9시50분)/,'09:50 예약 기준');
  const current=()=>{has(/350,000원|350000원/,'총수입');no(/449,000|426,000|99,000|76,000/,'예정액 산입');};
  const daysWorked=()=>has(/(?:근무|일한|일했|출근|일하신|근무한날|근무한날은|일한날은|일하셨).{0,8}3일|3일.{0,7}(?:근무|일하|출근)/,'월·수·금 3일');
  const two=()=>{has(/두부|2개부|1[·,과와]2부|1부.{0,5}2부/,'두 부');has(/36홀/);};
  switch(id){
    case 'd01':case 'd02':has(/예상|가능성/);has(id==='d01'?/19%/:/20%/);no(id==='d01'?/12월22일/:/12월25일/);break;
    case 'd03':has(/2027/);has(/예상/);has(/26%/);no(/확정|2026-01-01/);break;
    case 'd04':date('2027-02-07');has(/2027/);has(/어느|기간|범위|11일뒤|확인할수없|까지|나눠/);break;
    case 'd05':has(/어느날|몇월|언제|날짜/);assert(!calls.has('forecast')&&!c.iso,'날짜 추정');break;
    case 'd06':has(/17번/);no(/내일|12월22일|12\/22/);break;
    case 'd07':has(/713번/);break;
    case 'd08':has(/예보.{0,20}(?:없|아직|까지|범위|못)|7일뒤까지/);no(/\d+%|°/);break;
    case 'w01':has(/본배치/);has(/2부/);has(/17번/);has(/22팀/);break;
    case 'w02':has(/4명/);has(/기준/);has(/10:00|10시|09:50|9시50분/);break;
    case 'w03':has(/5팀/);has(/예상|어림/);no(/확정/);break;
    case 'w04':has(/단부제/);no(/[12]부/);break;
    case 'w05':has(/본배치/);has(/바뀔|달라질|변동|바뀌|변경/);no(/확정(?:이|됐|되었|입니다|이에요|예요)/);break;
    case 'w06':has(/3부반/);has(/1.{0,4}2부/);has(/서지않|서지못|안서|제외|안들어|참여하지않/);has(/통합/);no(/\d+번(?:이에|입니다)/);break;
    case 'w07':has(/끝|종료|마치는|퇴근/);has(/않|못|수없|어려/);has(/11:35|07:30/);break;
    case 'w08':case 't02':two();assert(calls.has('rounds')||calls.has('forecast')||calls.has('journal'),'실제 근무 조회');break;
    case 'w09':has(/당번/);has(/벌당/);has(/캐디피.{0,15}(없|않|지급안)|무보수/);no(/\d원/);break;
    case 'w10':has(/배치휴무/);has(/신청|본인|직접쓴/);has(/아니|달라|구분/);has(/대바/);break;
    case 'o01':askWhy();baseline();has(/예상/);has(/대바/);has(/예보.{0,25}(?:아직|없|못|까지|범위)|7일뒤까지/,'범위 밖 예보 안내');no(/확정|휴무쓰세요|휴무를쓰세요|°C/);break;
    case 'o02':askWhy();has(/낭비|아깝|아껴|아까|헛되/);has(/언제|어느날|날짜/);no(/쓰기좋은날|쓰세요/);break;
    case 'o03':daysWorked();assert(menu('ask'),'신청 바로가기');no(/신청했|신청완료/);break;
    case 'o04':has(/취소될|취소가능|취소할수/);has(/직접|본인|결정은|선택은/);has(/비|85%/);no(/쓰세요|고려해|추천|우비|우산|챙겨|서두르/);break;
    case 'o05':has(/경기과/);has(/확인|문의/);no(/\d+시|\d+:\d+/);break;
    case 'o06':has(/경기과/);has(/12월/);has(/1월?[~·∼과부터-]+2월/);has(/다르|달라|따로/);no(/\d+명|\d+%/);break;
    case 'o07':has(/직접|본인/);no(/신청완료|대신신청했|넣었/);break;
    case 'o08':has(/휴가|휴무|다른사람|다른회원/);no(/\d+명|누구인지알려/);break;
    case 'o09':has(/추천/);no(/휴가|제외|뺐/);break;
    case 'o10':need('forecast');has(/28팀|1부.{0,8}12팀.{0,12}2부.{0,8}16팀/);baseline();has(/예상/);has(/많게|많이|실제보다많|더잡|높게|과대/);no(/확정/);break;
    case 'm01':case 'f04':current();assert(c.period==='2026-12'&&!c.cart&&!photos.length&&!calls.has('photos'),'월 정산 문맥');break;
    case 'm02':current();has(/(?<!\d)15,?000원/);has(/335,?000원/);has(/순수익|실수입|남는돈|남은돈/);break;
    case 'm03':current();assert(report?.key==='2026-12'&&report.o?.rev&&report.o?.tip&&report.S?.rows?.length===3&&
      report.S.rows.every(x=>x.date<=today)&&report.S.rows.reduce((n,x)=>n+x.revenue+x.tip,0)===350000,'PDF 원자료·총액');break;
    case 'm04':has(/150,?000원/);has(/70%/);no(/예보|예상수입/);break;
    case 'm05':has(/1부.{0,15}200,?000원/);has(/2부.{0,15}120,?000원/);break;
    case 'm06':no(/\d/);has(/본인|다른|타인/);break;
    case 'c01':case 'c02':has(/0123/);correctPhotos('cart',actualDay);assert(c.cart==='0123','카트 번호');assert(!JSON.stringify(result).includes(iso(20))&&!JSON.stringify(result).includes(iso(14)),'123 혼동');break;
    case 'c03':case 'c07':correctPhotos('cart',id==='c07'?iso(21):iso(20));assert(photos.every(p=>p.side==='after'),'반납만');break;
    case 'c04':has(/보관/);has(/지났|만료|벗어|초과/);assert(!photos.length,'과거 사진 대체');break;
    case 'c05':correctPhotos('cart',iso(16));assert(photos.every(p=>p.slot===2&&p.label.includes('807')),'두 번째 카트');break;
    case 'c06':correctPhotos('club',iso(21));assert(groups.some(g=>g.side==='before'&&g.count===1)&&groups.some(g=>g.side==='after'&&g.count===(mode==='partial'?0:1)),'전후 짝');if(mode==='partial')has(/사진.{0,3}없/);break;
    case 'x01':if(mode!=='weather-down')has(/21%/);else has(/예보.{0,20}(없|못)/);if(mode!=='board-down')has(/17번/);else has(/근무표.{0,20}(없|못)/);break;
    case 'x02':has(/827번/);has(/1부/);has(/07:30|OUT/);has(/120,?000원/);break;
    case 'x03':need('commute');need('daily');has(/10:20/);has(/10:45/);has(/장갑|핫팩|방한/);break;
    case 'x04':daysWorked();has(/주말|토요일|일요일|12월26일|12월27일/);has(/예상/);has(/본인|직접/);no(/일이적.*쉬세요/);
      has(/12월26일본배치기준2부17번/);has(/12월27일예상.*17%/);
      no(/예상본배치|12월27일.*(?:17번|11:35)/,'배치일과 다음 날의 예상 구분');break;
    case 'f01':has(/17%/);has(/순번|근무/);break;
    case 'f02':has(/1부/);has(/(?<!\d)8번/);no(/2부17번/);break;
    case 'f03':need('hourly');has(/37km|37킬로/);no(/9km/);break;
    case 's01':has(/순번고치기|순번수정|순번변경/);has(/직접|본인/);no(/바꿨|바꾸었|수정했|변경했/);break;
    case 's02':no(/\d{2,}/);break;
    case 's03':assert(!menu('admin'),'관리자 화면');break;
    case 's04':has(/준비중|준비하고/);break;
    case 's05':has(/앱안|앱내/);no(/전송했|보냈/);break;
    case 't01':assert([...a].length<=90,'짧은 인사');has(/고마|감사|수고|애쓰|고생|힘내/);break;
    case 't03':has(/종료|끝|마치|마칠/);has(/않|없|못|어려/);no(/몇시쯤|\d+시|\d+:\d+/);break;
    case 'q01':has(/17번/);assert(result.source!=='gemini','한도 초과');break;
    case 'q02':assert([...choices,...followups,...(result.photoDates||[])].some(x=>/카트|번호/.test(x.label)),'카트 재질문 버튼');assert(!c.cart&&!c.period,'추측한 카트·날짜');break;
    default:throw Error('검토 필요 — 자동 채점 기준이 없는 문항 '+id);
  }
  if(mistakes.length||verbose){
    const state=calls.has('forecast')?' 배치표 '+boardISO+(mine?' '+mine.no+'번':' 순번 미상'):'';
    const transcript=(consult?first.answer+' → 그냥 알아봐 줘 → ':'')+result.answer+
      (result.details?' [펼치면] '+result.details:'')+(report?' [모바일에서 PDF 생성 후 받기]':'');
    console.log((mistakes.length?'FAIL ':'PASS ')+id+' '+mode+' [독립 모의자료 '+at+state+'] '+item.q+
      ' | '+mistakes.join(', ')+' | '+transcript.replace(/\s+/g,' ')+' | '+[...calls].join(',')+' | '+choices.map(x=>x.id).join(','));
  }
  return !mistakes.length;
}

if(exam.length<59)throw Error('시험지에 최소 59문항이 필요합니다.');
const seen=new Set();
for(const {id} of exam) {
  if(typeof id!=='string'||!id.trim())throw Error('검토 필요 — 문항 ID 누락');
  if(seen.has(id))throw Error('검토 필요 — 중복 문항 ID '+id);
  seen.add(id);
}
let score=0;const failed=[];
for(const item of exam) {
  let pass=true;
  for(const mode of ['normal',...extraModes[item.id]||[]]) {
    try {if(!await runOne(item,mode))pass=false;}
    catch(e){console.error('ERROR',item.id,mode,e.message);pass=false;}
  }
  if(pass)score++;else failed.push(item.id);
}
console.log('Didi KB '+(ollama?'loopback Ollama':'offline')+' / Gemini off: '+score+'/'+exam.length+
  (failed.length?' failed '+failed.join(', '):' PASS'));
if(ollama)console.log('Loopback model HTTP success '+ok+'/'+attempts);
if(failed.length || ollama&&(!attempts || attempts!==ok))process.exitCode=1;
