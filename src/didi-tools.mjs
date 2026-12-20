import { kst } from './didi-ai.mjs';

// Read-only tools. Every call uses the authenticated member. Nothing here calls the model.
const validPeriod = s => typeof s === 'string' && /^20\d\d(?:-(?:0[1-9]|1[0-2])(?:-(?:0[1-9]|[12]\d|3[01]))?)?$/.test(s)
  && (s.length !== 10 || new Date(s+'T00:00:00Z').toISOString().slice(0,10) === s);
const pad = n => String(n).padStart(2,'0');
const won = n => Number(n).toLocaleString('ko-KR')+'원';
const askDay = {answer:'어느 날을 볼까요? “어제 카트 사진”처럼 날짜를 알려주세요.', uncertain:true};
const askPeriod = {answer:'한 번에 하루나 한 달, 한 해씩 볼 수 있어요. “지난달 수익”처럼 알려주세요.',uncertain:true};
function periodOf(s, today, prev) {
  const year=+today.slice(0,4), month=+today.slice(5,7);
  if (/부터|까지|주일|지난주|이번주|다음주|주말|최근|분기|상반기|하반기|요일|\d+개월|[~～]/.test(s)) return null;
  if ((s.match(/오늘|어제|그제|그저께|내일|모레|이번달|저번달|지난달|이달|다음달|\d+월|\d+일/g)||[]).length>1 && !/^\D*(?:\d{4}년)?\d+월\d+일\D*$/.test(s)) return null;
  if (/그저께|그제|어제|오늘|금일|내일|모레/.test(s)) {
    const offset = /그저께|그제/.test(s)?-2:/어제/.test(s)?-1:/모레/.test(s)?2:/내일/.test(s)?1:0;
    return kst(Date.parse(today),offset);
  }
  if (/지난달|저번달|전월/.test(s)) return (month===1?year-1:year)+'-'+pad(month===1?12:month-1);
  if (/이번달|이달|금월/.test(s)) return today.slice(0,7);
  if (/다음달/.test(s)) return null;
  const iso=s.match(/(?:^|[^\d])(?:(\d{4})[./-])?(\d{1,2})[./-](\d{1,2})(?!\d)/);
  if (iso) return (iso[1]||year)+'-'+pad(iso[2])+'-'+pad(iso[3]);
  if (/\d{4}-\d{2}(?!\d)/.test(s)) return s.match(/\d{4}-\d{2}/)[0];
  if (/^20\d\d(?!\d)/.test(s)) return s.slice(0,4);
  const y=s.match(/(\d+)년/), m=s.match(/(\d+)월/), d=s.match(/(\d+)일/);
  const yyyy=y?y[1]:/작년|지난해/.test(s)?year-1:year;
  if (m || d) return yyyy+'-'+pad(m?m[1]:month)+(d?'-'+pad(d[1]):'');
  if (y || /올해|작년|지난해|금년/.test(s)) return String(yyyy);
  if (/그날|그때|같은날|그달|같은달|해당일/.test(s)) {
    if (/그달|같은달/.test(s)) return prev?.length>=7?prev.slice(0,7):null;
    return prev?.length===10?prev:null;
  }
  return undefined;
}

function settlement(deps,uid,period,pdf,options) {
  const [year,month,day]=period.split('-').map(Number);
  const S=deps.ledger.summary({year,month},uid);
  const rows=S.rows.filter(r=>!day || r.date===period);
  const costs=S.expenses.filter(e=>!day || e.date===period);
  const sum=(arr,k)=>arr.reduce((n,r)=>n+Number(r[k]||0),0);
  const wages=day?sum(rows,'revenue'):S.workRevenue, tips=day?sum(rows,'tip'):S.tipTotal;
  const exp=day?sum(costs,'amount'):S.expTotal;
  const total=wages+(options.tip?tips:0);
  const label=year+'년'+(month?' '+month+'월':'')+(day?' '+day+'일':'');
  const context={intent:'ledger',period,options};
  if (!rows.length && !(options.exp && costs.length)) {
    return {answer:label+' 정산표를 찾아봤는데, 아직 확정된 수입 내역이 없어요.',context,uncertain:true};
  }
  const answer=label+' 정산표를 펼쳐봤어요 ⛳\n'+
    (options.tip?'수입은 '+won(total)+'이에요.\n캐디피 '+won(wages)+' · 팁 '+won(tips):'팁을 뺀 캐디피는 '+won(wages)+'이에요.')+
    (options.exp?'\n지출 '+won(exp)+'을 빼면 순수익은 '+won(total-exp)+'이에요.':'');
  if (!pdf) return {answer,context,action:'pdf'};
  // Same ledger snapshot for the displayed figure and file. No receipt, URL, notes or other dates.
  const profile=deps.workSettings(uid);
  return {answer,context,report:{
    period:label, key:period, isYear:!month, o:{rev:true,...options},
    profile:{name:profile.driverName||'',workplace:profile.workplace||'리버힐CC'},
    S:{rows:rows.map(({date,parts,revenue,tip,hole})=>({date,parts,revenue,tip:options.tip?tip:0,hole})),
      expenses:options.exp?costs.map(({date,category,vendor,method,amount})=>({date,category,vendor,method,amount})):[],
      feeTable:S.feeTable,byPart:day?undefined:S.byPart}
  }};
}

function photos(deps,uid,period,kind,side,part,cart,now) {
  const context={intent:'photos',period,kind,side,part,cart};
  const missing=answer=>({answer,context,uncertain:true});
  const days=deps.retainDays();
  if (period>kst(now)) return missing('아직 지나지 않은 날이에요. 촬영한 날짜를 알려주세요.');
  if (period<kst(now,1-days)) return missing('라운드 사진 보관 기간은 '+days+'일이에요. 이 날짜는 조회 기간이 지났어요.');
  const day=deps.cartcheck.getDay(period,uid);
  const rounds=Object.values(deps.rounds(period,uid)?.rounds||{})
    .filter(r=>/^\d{1,2}:\d{2}/.test(r?.teeTime)).map(r=>({
      m:r.teeTime.slice(0,5).padStart(5,'0'), part:String(r.part||'').replace(/부$/,'')
    })).sort((a,b)=>a.m.localeCompare(b.m));
  const result=[];
  if (part && kind!=='club') return missing('카트는 근무 부와 연결되지 않아요. “그날 카트 사진”이나 “12번 카트 사진”처럼 물어봐 주세요.');
  if (part && (rounds.filter(r=>r.part===part).length!==1 || new Set(rounds.map(r=>r.m)).size!==rounds.length))
    return missing('근무일지에서 그 부의 티오프를 구분하기 어려워요. “그날 클럽 사진 전부”라고 하시면 모두 보여드릴게요.');
  for (const [leg,files] of Object.entries(day?.photos||{})) {
    const m=/^(intake|exit|club_pre|club_post)(?:#([2-6]))?$/.exec(leg);
    if (!m) continue;
    const i=Number(m[2]||1)-1, club=m[1].startsWith('club'), before=['intake','club_pre'].includes(m[1]);
    if ((kind==='club'&&!club)||(kind==='cart'&&club)||(side==='before'&&!before)||(side==='after'&&before)) continue;
    const no=day.carts?.[i]?.no, p=rounds[i]?.part;
    if ((part && part!==p) || (cart && String(no)!==cart)) continue;
    const label=(club?(p?p+'부 클럽':'클럽 '+(i+1)):(no?no+'번 카트':'카트 '+(i+1)))+' · 라운드 '+(before?'전':'후');
    for (const f of (Array.isArray(files)?files:[files])) {
      if (typeof f==='string' && /^cart_[\w.-]+\.(?:jpg|png)$/.test(f) && f.startsWith('cart_'+period+'_'))
        result.push({file:f,label});
    }
  }
  if (!result.length) return missing(period+'에 해당하는 사진을 못 찾았어요. 날짜나 촬영 전후를 확인해 주세요.');
  return {answer:period+' 사진 '+result.length+'장을 찾았어요. 누르면 크게 볼 수 있어요!',context,photos:result};
}

export function didiTools(deps,uid,question,context,now) {
  const s=question.normalize('NFKC').toLowerCase().replace(/[\s!?ㅋㅎ]/g,'').replace(/^디디야?/, '');
  const photoPrev=context?.intent==='photos', revenuePrev=context?.intent==='ledger';
  const prev=photoPrev||revenuePrev?context.period:context?.iso;
  const earlier=validPeriod(prev)?prev:null;
  const today=kst(now);
  const pdf=/pdf|피디에프|피디애프|피뎁|정산서|계산서|문서|인쇄|출력|뽑아|파일로/.test(s);
  const namedPhoto=/클럽|골프채|카트|사진|찍은거|찍은것/.test(s);
  const money=/수익|수입|매출|번돈|얼마벌|얼마나벌|얼마받|벌었|캐디피|정산|순이익|순익|지출|경비|팁/.test(s);
  const follow=/^(그럼|그러면)?(그날|그달|오늘|어제|그제|그저께|이번달|올해|작년|지난달|저번달|\d+월(?:\d+일)?|\d+일|\d+부|전|후|라운드전|라운드후|끝나고|전부|모두)(은|는|도|꺼|거|것|만|으로|줘|보여줘|알려줘|어때|얼마야)*[.]*$/.test(s);
  const wantsPhoto=namedPhoto || (photoPrev && follow && !money && !pdf);
  if (!wantsPhoto && !money && !pdf && !(revenuePrev && follow)) return null;
  if (/다른|남의|동료|언니|오빠|형님|친구|타인|님|전체회원|전직원|누구|회원번호|분실물|영수증|삭제|바꿔|수정|변경|지워|입력|추가해|보내줘|전송|공유해|카톡|메일/.test(s))
    return {answer:'디디는 본인 정산서와 클럽·카트 사진만 찾아드려요. 기록 변경이나 외부 전송은 하지 않아요.',uncertain:true};
  const period=periodOf(s,today,earlier);
  if (period===null || (period!==undefined && !validPeriod(period))) return wantsPhoto?askDay:askPeriod;
  if (wantsPhoto) {
    if (money || pdf) return {answer:'사진과 정산서는 따로 볼 수 있어요. “어제 클럽 사진” 또는 “이번 달 수익 PDF”처럼 말씀해 주세요.',uncertain:true};
    const date=period || (earlier?.length===10?earlier:today);
    if (date.length!==10) return askDay;
    const kind=/클럽|골프채/.test(s)?(/카트/.test(s)?'all':'club'):/카트/.test(s)?'cart':
      photoPrev&&['club','cart'].includes(context.kind)?context.kind:'all';
    const side=/전후|전부|모두|전체|전이랑후/.test(s)?'all':/끝나|끝난|후|반납/.test(s)?'after':
      /전|시작|인수/.test(s)?'before':'all';
    const keepSlots=photoPrev&&date===earlier&&kind===context.kind&&side!=='all';
    const part=s.match(/([123])부/)?.[1]||(keepSlots&&/^[123]$/.test(context.part)?String(context.part):'');
    const cart=kind==='cart'?s.match(/(\d{1,4})번/)?.[1]||(keepSlots&&/^\d{1,4}$/.test(context.cart)?String(context.cart):''):'';
    return photos(deps,uid,date,kind,side,part,cart,now);
  }
  if (!period && /그날|그달|그때/.test(s)) return askPeriod;
  const span=period || (revenuePrev&&earlier?earlier:today.slice(0,7));
  const keep=revenuePrev && !money;
  const tip=keep?context.options?.tip!==false:!/팁(?:은|을)?(?:제외|빼|없이)|캐디피만/.test(s);
  const exp=keep?context.options?.exp===true:/지출|경비|순이익|순수익|순익|정산서|정산내역/.test(s) && !/지출(?:은|을)?(?:빼|제외|없이)/.test(s);
  return settlement(deps,uid,span,pdf,{tip,exp});
}
