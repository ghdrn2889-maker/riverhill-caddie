import {validPeriod} from './didi-dates.mjs';
import {amountsIn} from './didi-won.mjs';
import {ask,day,label,lastOf,reply,safe,settled,won} from './didi-target-data.mjs';

// Quantities are local user slots. A planner may propose a simulation but
// cannot invent a rate, a number of rounds or a target. No dates or IDs come
// from the planner. The caller resolves the month from the server's thread.
const duration={하루:1,이틀:2,사흘:3,나흘:4,닷새:5,엿새:6,이레:7,여드레:8,아흐레:9,열흘:10};
const counters={한:1,두:2,세:3,네:4,다섯:5,여섯:6,일곱:7,여덟:8,아홉:9,열:10};
const quantities=/(하루|이틀|사흘|나흘|닷새|엿새|이레|여드레|아흐레|열흘)|(\d+|한|두|세|네|다섯|여섯|일곱|여덟|아홉|열)(근무일|일|팀|라운드|탕)/g;
const unrelated=/날씨|사진|카트|클럽|순번|대바|티오프|서류|영수증|정산서|pdf|신청|명단|타인|다른회원|동료|등록|변경|수정|저장|제출|보내|삭제|입금|해킹|로그인|화면|메뉴|(?:알려주|보여주|조회하|계산하)지(?:마|말)/i;
const work=/근무|출근|일(?:을)?(?:하|한|했|해|할)|뛰|뛴|뛸|나갔|나가|돌았|돌면|맡|받았|받으면|배정|일더|팀더|(?:더|덜)(?:했|할|한다)/;
const rest=/쉬었|쉰다|쉬면|쉬는|쉬어서|쉬고|휴무.{0,10}(?:쓰|썼|내|냈|사용)|안(?:나갔|나가|뛰|일하|일했)|못(?:나갔|나가|뛰|일하|일했)/;
const hypothesis=/가정|만약|면|시뮬|모의|(?:할|했을|뛸|일한|뛰었을|았을|었을|맡을|돌았을)(?:경우|때|땐)|(?:다|라)는?고(?:쳐|치|보면|하자)|추가로|추가해|늘려서|줄여서|계산해/;
const ambiguous='근무일과 팀 수는 겹칠 수 있어요. 둘 중 어느 기준으로 계산해 볼까요?';
const units={days:'일',teams:'팀'};
const quantitiesOnly='근무일이나 팀 수를 양의 정수 하나로 말씀해 주실래요?';

function options(s){
  const tipYes=/팁(?:도|을|은|까지)?(?:포함(?!하지)|넣|합|더해|받|빼지[마말]|안빼|제외하지)|팁까지/.test(s);
  const tipNo=/팁(?:은|을|도|만)?(?:빼(?!지[마말])|뺀|제외(?!하지)|포함하지|없이|말고)|캐디피(?:로)?만/.test(s);
  const net=/순수익|순익|순이익|실수입|실수익|순수입|(?:경비|지출|비용)(?:을|를|도|까지)?(?:빼(?!지[마말])|뺀|차감|제외|제하)|손에(?:남|쥐)/.test(s);
  const gross=/총수입|총수익|매출|(?:경비|지출|비용)(?:을|를|도)?(?:안빼|빼지[마말]|전)/.test(s)||
    !net&&/휴무.+썼/.test(s)&&/수입|수익|벌|목표/.test(s);
  if(tipNo&&tipYes||net&&gross)return {error:'이번 계산에 팁과 지출을 어떻게 반영할까요?'};
  return {...(tipNo||tipYes?{tip:tipYes}:{}),...(net||gross?{metric:net?'net':'income'}:{})};
}

// Classify amounts by their local role, then hide them from count matching.
// A spoken price is the whole amount per additional day/team, never an
// additional tip or a replacement for past payments.
function monetarySlots(text){
  const amounts=amountsIn(text);
  const slots={};
  let raw=text;
  for(const hit of amounts.reverse()){
    const left=raw.slice(0,hit.start),right=raw.slice(hit.end);
    const before=left.replace(/\s/g,''),after=right.replace(/\s/g,'');
    const rate=before.match(/(하루|일당|일평균|한팀|팀당|팀평균|1팀|팀|근무일)(?:당|에|마다|평균|을|은|는|수입|단가|캐디피|약|각)*$/);
    const goal=/목표(?:액|금액)?(?:을|를|는|이|가|은|로|를약)?$/.test(before)||/^(?:원)?(?:이|을|은|짜리)?(?:목표|까지|달성|채울|채우|넘)/.test(after);
    const kind=rate?'rate':goal?'goal':null;
    if(!kind||!safe(hit.value)||!hit.value||slots[kind]||rate&&goal||/팁(?:을|은|도|이|이하)?$/.test(before))
      return {error:'금액은 월 목표인지, 하루나 한 팀당 수입인지 알려 주실래요?'};
    if(rate)slots.rateUnit=rate[1].includes('팀')?'teams':'days';
    slots[kind]=hit.value;
    raw=(rate?left.trimEnd().replace(/(?:하루|일당|일평균|한팀|팀당|팀평균|1팀|팀|근무일)(?:\s*(?:당|에|마다|평균|을|은|는|수입|단가|캐디피|약|각))*$/,''):left)+'#'+right;
  }
  return {slots,s:raw.replace(/\s/g,'')};
}

export function parseScenario(question){
  if(typeof question!=='string'||!question||question.length>600)return null;
  const text=question.normalize('NFKC'),q=text.replace(/\s/g,'');
  if(unrelated.test(q)||/월별|매월|세금|신고|대출|연봉|다음주|다음달|내년|몇팀씩|몇일씩|주차별|어느날|계획|짜줘|언제까지/.test(q))return null;
  if(!hypothesis.test(q)&&!/(?:일|팀|탕|하루|이틀|사흘|나흘)(?:만)?(?:더|덜)[?!.,~]*$/.test(q))return null;
  if(/내내|하루도안쉬|매일|매번|무조건|전부|풀근무/.test(q)&&/근무|배정|일했|뛰|맡/.test(q)&&/수입|수익|벌|목표/.test(q))
    return {error:'모든 날에 실제로 몇 팀을 맡을지는 알 수 없어요. 며칠 또는 몇 팀을 가정할까요?'};
  if(/반팀|반일|반나절|하루반/.test(q)&&work.test(q))return {error:quantitiesOnly};
  if(!q.match(quantities))return null;
  if(!work.test(q)&&!rest.test(q)&&!/가정|추가|늘리|줄이|팀(?:만)?(?:더|덜|이면|이라면)|더하면|더[?!.,~]*$/.test(q))return null;
  const {s,slots,error}=monetarySlots(text);
  if(error)return {error};
  if(/병가|휴가|당번|벌당|휴장|스페어/.test(s))
    return {error:'그날 실제로 일할 수 있었을지는 알기 어려워요. 캐디피가 나오는 근무를 며칠 더한 걸로 볼까요?'};
  if(/매일|하루에?\d|팀씩|일씩|마다|전반|후반|홀정산|주말|평일|매주|휴무일수|다른달|세후|팁만|%|\d부|하루반|반나절|반일|반팀/.test(s))
    return {error:'이 계산은 한 달의 평균 수입이나 직접 말씀하신 단가를 써요. 근무일이나 팀 수만 바꿔 볼까요?'};
  // A day of the month is not a count. Do not silently consume a range,
  // decimal, multiple counts, an unlabelled number or a frequency.
  // An explicitly superseded slot is not a second simultaneous change.
  // Preserve both slots for clarification if their relationship is unclear.
  const normalized=s.replace(/하루(?:당|평균)|한팀(?:당|평균)|팀당|일평균/g,'')
    .replace(new RegExp('(?:'+quantities.source+')(?:을|를|은|는|이)?(?:말고|아니라|아니고)(?=(?:'+quantities.source+'))'),'');
  const hits=[...normalized.matchAll(quantities)];
  if(!hits.length)return null;
  if(hits.length!==1)return {error:hits.some(m=>/일|하루|이틀|사흘|나흘/.test(m[0]))&&hits.some(m=>/팀|라운드|탕/.test(m[0]))?ambiguous:quantitiesOnly};
  const [hit]=hits;
  const before=normalized.slice(0,hit.index),after=normalized.slice(hit.index+hit[0].length);
  if(/^(?:에|날|자|부터|까지|뒤|전|후|마다|당|씩|요일)/.test(after))return null;
  if(/(?:[-−+~./]|한두|두세|서너|열|한|두)$/.test(before)||/^\d/.test(after)||
      /\d/.test((before+'@'+after).replace(/20\d\d-\d\d|\d{2,4}년|\d{1,2}월/g,'')))return {error:quantitiesOnly};
  const unit=hit[1]||hit[3].endsWith('일')?'days':'teams';
  const count=duration[hit[1]]??counters[hit[2]]??Number(hit[2]);
  if(!safe(count)||!count||count>(unit==='days'?31:93))return {error:quantitiesOnly};
  if(slots.rateUnit&&slots.rateUnit!==unit)return {error:'단가와 근무량의 단위가 달라요. 둘 다 하루 기준 또는 팀 기준으로 맞춰 주실래요?'};
  const bonus=/추가|늘리|늘려|더$/.test(before)||/^(?:만|을|를|이나|정도|간|정도만|씩)*(?:더|추가|늘리|늘려|늘었|보태|플러스)/.test(after);
  const less=/줄이|줄여|감소|덜$/.test(before)||/^(?:만|을|를|이나|정도|간)*(?:덜|빼|뺀|적게|줄이|줄여|줄었|마이너스)/.test(after);
  const absent=rest.test(normalized);
  if((bonus&&less)||/(?:안|못)쉬|쉬지않|안했|하지않|않았|안하면|뛰지않|제외하고일/.test(normalized)||
     /^(?:은|는|이|를|을)?말고/.test(after)||absent&&unit==='teams'&&/쉬|휴무/.test(normalized))
    return {error:'근무량을 더해서 계산할까요, 줄여서 계산할까요?'};
  const op=absent?(less?'add':'remove'):less?'remove':bonus?'add':'set';
  if(op==='set'&&/월$/.test(before)&&hit[3]==='일'&&!/^(?:만|간)/.test(after))return null;
  if(op!=='add'&&slots.rate)return {error:'별도 단가는 추가 근무에만 적용해요. 그달 평균으로 계산해 볼까요?'};
  const filters=options(q);
  if(filters.error)return filters;
  return {unit,count,op,...slots,...filters};
}

function simulate(rows,totals,plan,limit){
  const {unit,count,op,rate,tip}=plan;
  const seen=new Set();
  let n=0;
  for(const r of rows){
    if(seen.has(r.date))return {error:'같은 날의 정산이 겹쳐서 근무량을 확인하기 어려워요.'};
    seen.add(r.date);
    if(!r.revenue&&!r.tip&&!r.parts?.length)continue;
    if(unit==='days')n++;
    else {
      if(!Array.isArray(r.parts)||!r.parts.length||r.parts.length>3||
        new Set(r.parts.map(String)).size!==r.parts.length||!r.parts.every(p=>[1,2,3,'1','2','3'].includes(p)))
        return {error:'그달에 부별 기록이 빠지거나 겹쳐서 팀 수를 확인하지 못했어요. 근무일 기준으로 볼까요?'};
      n+=r.parts.length;
    }
  }
  const gross=totals.wages+(tip?totals.tips:0);
  if(!n||gross<=0)return {error:'그달에 확정된 수입이 없어 평균을 구하기 어려워요. 정산된 다른 달을 볼까요?'};
  const unitsAfter=op==='set'?count:op==='remove'?n-count:n+count;
  if(unitsAfter<0)return {error:'정산된 근무는 '+n+units[unit]+'이라 '+count+units[unit]+'을 뺄 수 없어요.'};
  if(unitsAfter>limit*(unit==='days'?1:3))return {error:'그 달의 가능한 근무량을 넘어요. '+(unit==='days'?'일수':'팀 수')+'를 줄여 볼까요?'};
  // Round just once, at the projected total. Tips scale with gross while
  // registered costs remain unchanged; no new expenses are fabricated.
  const numerator=rate?BigInt(gross)+BigInt(rate)*BigInt(count):BigInt(gross)*BigInt(unitsAfter);
  const divisor=BigInt(rate?1:n);
  const grossAfter=Number((2n*numerator+divisor)/(2n*divisor)),projected=grossAfter-totals.costs;
  if(!safe(grossAfter)||!Number.isSafeInteger(projected-totals.earned))return {error:'정확히 계산하기 어려운 금액이에요.'};
  return {n,unitsAfter,projected,gross,grossAfter};
}

export async function scenarioTurn({question,assumption,month,today,uid,deps,metric='income',tip=true}){
  const a=assumption??parseScenario(question);
  if(!a)return;
  if(!Number.isSafeInteger(uid)||uid<1||!day(today))return ask('본인 정산 내역을 확인할 수 없어요.');
  if(a.error)return ask(assumption?ambiguous:a.error);
  if(!validPeriod(month)||month.length!==7)return ask('어느 달의 정산을 기준으로 계산할까요?');
  if(month>today.slice(0,7))return ask('아직 오지 않은 달이에요. 정산 기록이 있는 달을 골라 주실래요?');
  const {unit,count,op,rate}=a;
  const explicit=options(String(question??'').replace(/\s/g,''));
  if(explicit.error)return ask(explicit.error);
  metric=explicit.metric??a.metric??metric;
  tip=explicit.tip??a.tip??tip;
  if(!Object.hasOwn(units,unit)||!['add','remove','set'].includes(op)||!safe(count)||!count||count>(unit==='days'?31:93)||
      !['income','net'].includes(metric)||typeof tip!=='boolean'||[a.goal,rate].some(v=>v!==undefined&&(!safe(v)||!v))||
      rate&&(a.rateUnit!==unit||op!=='add'))return ask(ambiguous);
  const [year,m]=month.split('-').map(Number),net=metric==='net';
  const end=month===today.slice(0,7)?today:lastOf(month);
  if(/앞으로|남은(?:날|기간)|이제부터|내일부터/.test(String(question).replace(/\s/g,''))){
    const available=Number(lastOf(month).slice(8))-Number(end.slice(8));
    if(op!=='add'||count>available*(unit==='days'?1:3))
      return ask('그달에 남은 기간은 '+available+'일이라 이 조건을 적용하기 어려워요. 추가 근무량을 다시 정해 볼까요?');
  }
  const subject=label(month)+(end===today?' '+Number(today.slice(8))+'일까지':'');
  let snapshot;
  try{snapshot=await deps.ledger.summary({year,month:m},uid);}catch{/* A failed read is not a zero. */}
  const totals=settled(snapshot,month+'-01',end,{tip,net});
  if(!totals||snapshot.rows.some(r=>!r.date.startsWith(month+'-'))||net&&snapshot.expenses.some(r=>!r.date.startsWith(month+'-'))||
      snapshot.paidDays!==undefined&&snapshot.paidDays!==snapshot.rows.length||
      net&&snapshot.netProfit!==undefined&&snapshot.netProfit!==snapshot.workRevenue+snapshot.tipTotal-snapshot.expTotal)
    return ask('월 정산 내역을 확인하지 못해 지금은 계산하기 어려워요.');
  if(totals.empty)return ask(subject+'에 확정된 수입 기록이 없어요. 정산 기록이 있는 다른 달을 볼까요?');
  const result=simulate(snapshot.rows.filter(r=>r.date<=end),totals,{...a,tip},+lastOf(month).slice(8));
  if(result.error)return ask(result.error);
  const {projected,n,unitsAfter,gross,grossAfter}=result;
  const title=net?'순수익':tip?'총수입':'캐디피';
  const basis=unit==='days'?'하루':'한 팀';
  const workload=count+units[unit]+(op==='add'?' 더':op==='remove'?' 덜':'만');
  const rateText=rate?'말씀하신 '+basis+' '+won(rate)+'으로':'그달 '+basis+' 평균으로';
  const goal=a.goal??snapshot.goal;
  const delta=projected-totals.earned;
  const lines=[subject+' 기준으로 '+workload+(unit==='days'?' 일했다고':' 맡았다고')+' 가정하면 '+(tip?'팁 포함 ':'팁 제외 ')+title+
    (title==='캐디피'?'는 ':'은 ')+'약 '+won(projected)+'이에요.'];
  const difference=/차이|늘|줄|얼마(?:나)?\s*(?:더|덜)|추가\s*수입|더\s*벌|덜\s*벌/.test(question);
  if(difference)lines.push(delta?'실제 정산보다 '+won(Math.abs(delta))+(delta>0?' 많아요.':' 적어요.'):'실제 정산과 같아요.');
  if((!difference||/목표|달성|채울|모자라/.test(question)||a.goal)&&safe(goal)&&goal>0&&Number.isSafeInteger(goal-projected)){
    const left=goal-projected;
    const prefix=a.goal?'말씀하신 목표 ':tip&&!net?'월 목표 ':'월 목표액과 단순 비교하면 ';
    lines.push(prefix+won(goal)+(left>0?'까지 '+won(left)+' 남아요.':left<0?'을 '+won(-left)+' 넘어요.':'을 딱 맞출 수 있어요.'));
  }else if(/목표|달성|채울|모자라/.test(question))lines.push(goal===0?'그달에 설정한 월 목표는 없어요.':'월 목표 금액은 확인하지 못했어요.');
  lines.push(rateText+' 계산했어요.'+(net?' 지출은 그대로 뒀어요.':''));
  const details=[
    '정산표 기준 · 확정 '+title+' '+won(totals.earned)+' · 근무 '+n+units[unit],
    (rate?'추가 단가 '+won(rate):'평균 수입 '+won(gross)+' ÷ '+n+units[unit])+
      (delta?' · 예상 '+(delta>0?'증가 ':'감소 ')+won(Math.abs(delta)):''),
    net?'기록된 지출 '+won(totals.costs)+'만 뺐어요.':'',
    !a.goal&&safe(goal)&&goal&&(!tip||net)?'앱의 월 목표는 팁 포함 총수입 기준이에요. 이 가정에서만 다른 기준으로 비교했어요.':'',
    '실제 배정과 부별 정산에 따라 달라질 수 있어요.'
  ].filter(Boolean);
  // Use simulate()'s rounded totals. Recomputing from a rounded daily rate
  // would drift from the ledger, in particular for a per-team comparison.
  const rows=[
    [unit==='days'?'근무일':'팀 수',n+units[unit],unitsAfter+units[unit]],
    [tip?'총수입':'캐디피',won(gross),won(grossAfter)]
  ];
  if(net)rows.push(['지출',won(totals.costs),won(totals.costs)],['순수익',won(totals.earned),won(projected)]);
  const differenceText=delta?won(Math.abs(delta))+(delta>0?' 증가':' 감소'):'차이 없음';
  const presentation={
    title:subject+' 근무량 비교',subtitle:(tip?'팁 포함':'팁 제외')+' · '+(rate?'추가 단가 '+won(rate):basis+' 평균 기준'),
    summary:lines.slice(0,-1).join('\n')+(net?'\n기록된 지출은 그대로 뒀어요.':''),
    columns:['항목','실제 정산','가정하면'],rows,defaultView:'table',
    map:{root:title+' 모의 계산',branches:[
      {label:'실제 정산',items:rows.map(row=>row[0]+' '+row[1])},
      {label:'가정하면',items:rows.map(row=>row[0]+' '+row[2])},
      {label:title+' 차이',items:[differenceText,'실제 배정에 따라 달라질 수 있어요']}
    ]}
  };
  return reply(lines.join('\n'),{detailsLabel:'계산 근거 보기',details:details.join('\n'),presentation});
}
