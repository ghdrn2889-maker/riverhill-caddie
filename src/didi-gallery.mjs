import { kst } from './didi-ai.mjs';

const legs = {cart:{before:'intake',after:'exit'},club:{before:'club_pre',after:'club_post'}};
// Four-character cart IDs are literal. Older short labels sometimes include
// padding ("028" for 28), but "0123" and "123" are distinct vehicles.
export function cartNumber(value) {
  if(!['number','string'].includes(typeof value)||!/^\d{1,4}$/.test(String(value))) return '';
  return String(value).length===4?String(value):String(Number(value));
}
const missing = answer => ({answer,photos:[],groups:[],uncertain:true});

// The storage slot is authoritative. Removing one cart shifts later slots but
// leaves their original filenames intact. Never attach a club slot to a cart.
function slotCount(day,kind) {
  let count=kind==='cart'?day.carts?.length:day.clubN;
  count=Number.isInteger(count)?Math.min(6,Math.max(1,count)):1;
  for (const key of Object.keys(day.photos||{})) {
    const m=/^(intake|exit|club_pre|club_post)#([2-6])$/.exec(key);
    if(m && Object.values(legs[kind]).includes(m[1])) count=Math.max(count,+m[2]);
  }
  return count;
}

function clubParts(deps,period,uid) {
  let rounds;
  try { rounds=Object.values(deps.rounds(period,uid)?.rounds||{}); }
  catch { return []; } // A missing journal must not hide the day's pictures.
  const tees=rounds.flatMap(r=>{
    const m=/^([01]?\d|2[0-3]):([0-5]\d)/.exec(r?.teeTime);
    if(!m) return [];
    const part=String(r.part||'').replace(/부$/,'');
    return [{minute:Number(m[1])*60+Number(m[2]),part:/^[123]$/.test(part)?part:''}];
  }).sort((a,b)=>a.minute-b.minute);
  return tees.map(t=>tees.filter(x=>x.minute===t.minute||x.part===t.part).length===1?t.part:'');
}

function slotFiles(day,leg,slot,seen) {
  const key=slot===1?leg:leg+'#'+slot;
  const raw=day.photos?.[key];
  return (Array.isArray(raw)?raw:[raw]).filter(file=>{
    if(typeof file!=='string'||seen.has(file)) return false;
    const match=/^cart_(\d{4}-\d{2}-\d{2})_(intake|exit|club_pre|club_post)(?:-[2-6])?_[\w-]+\.(?:jpg|png)$/.exec(file);
    if(!match||match[1]!==day.date||match[2]!==leg) return false;
    seen.add(file);
    return true;
  });
}

// Use the same source of truth for searching and displaying. Only a shift
// filter requires reading journals for days other than the selected day.
export function gallerySlots(deps,uid,day,kind,{cart='',cartSlot=0,part='',sides={}},display=false) {
  const isCart=kind==='cart', slots=[], seen=new Set();
  const parts=!isCart && (part||display)?clubParts(deps,day.date,uid):[];
  const count=slotCount(day,kind), side=sides[kind]||'all';
  for(let slot=1;slot<=count;slot++) {
    if(isCart && cartSlot && slot!==cartSlot) continue;
    const no=isCart?cartNumber(day.carts?.[slot-1]?.no):'';
    const p=parts[slot-1]||'';
    if(isCart && cart!=='' && no!==cartNumber(cart)) continue;
    if(!isCart && part!=='' && p!==String(part)) continue;
    slots.push({slot,no,part:p,count,
      before:side==='after'?[]:slotFiles(day,legs[kind].before,slot,seen),
      after:side==='before'?[]:slotFiles(day,legs[kind].after,slot,seen)});
  }
  return slots;
}

export function validGallery({cart='',cartSlot=0,part='',subjects=[],sides={}}) {
  return Number.isInteger(cartSlot) && cartSlot>=0 && cartSlot<=6 &&
    (cart===''||!!cartNumber(cart)) && (part===''||['1','2','3',1,2,3].includes(part)) &&
    !!sides && typeof sides==='object' && !Array.isArray(sides) && Array.isArray(subjects) &&
    subjects.every(k=>['cart','club'].includes(k)&&['before','after','all'].includes(sides[k]??'all'));
}

function describe(title,counts) {
  const topic=title+(title.endsWith('트')?'는':'은')+' 라운드 ';
  const available=counts.filter(c=>c.count);
  if(!available.length) return topic+counts.map(c=>c.when).join('·')+' 사진이 없어요.';
  if(available.length!==counts.length) {
    const saved=available[0], missing=counts.find(c=>!c.count);
    return topic+saved.when+' 사진이 '+saved.count+'장 있고, '+missing.when+' 사진은 없어요.';
  }
  return topic+counts.map(c=>c.when+' '+c.count+'장').join(', ')+'이에요.';
}

// One exact day, authenticated account only. Return all requested buckets,
// including empty ones, so the client can distinguish partial results.
export function dayGallery({deps,uid,period,now,cart='',cartSlot=0,part='',subjects=[],sides={},numbers=false}) {
  if(!Number.isSafeInteger(uid)||uid<=0) return missing('로그인한 계정을 확인해 주세요.');
  if(typeof period!=='string'||!/^20\d\d-\d{2}-\d{2}$/.test(period)||
      !Number.isFinite(Date.parse(period))||new Date(period).toISOString().slice(0,10)!==period)
    return missing('조회할 날짜를 다시 알려주세요.');
  if(!validGallery({cart,cartSlot,part,subjects,sides}))
    return missing('카트 번호나 클럽 촬영 조건을 다시 알려주세요.');
  const days=Number(deps.retainDays());
  if(!Number.isSafeInteger(days)||days<1||!Number.isFinite(now)||!Number.isFinite(new Date(now + 32400000).getTime())||
     !Number.isFinite(new Date(now + 32400000 + 86400000*(1-days)).getTime()))
    return missing('지금은 보관 기간을 확인할 수 없어요.');
  const today=kst(now), cutoff=kst(now,1-days);
  if(period>today) return missing('아직 지나지 않은 날이라 라운드 기록이 없어요.');
  if(period<cutoff) return missing('라운드 기록과 사진은 '+days+'일간 보관해요. 이 날짜는 보관 기간이 지났어요.');
  const day=deps.cartcheck.photoHistory(uid,cutoff,today).find(r=>r?.date===period)||{date:period};
  return galleryForRecord(deps,uid,day,{cart,cartSlot,part,subjects,sides,numbers});
}

// The caller has already validated the filters and read the authenticated
// snapshot. Archive searches can display it without making a second read.
export function galleryForRecord(deps,uid,day,{cart='',cartSlot=0,part='',subjects=[],sides={},numbers=false}) {
  const photos=[], groups=[], lines=[];
  let uncertain=false;
  const wantCart=numbers||subjects.includes('cart')||!subjects.length;
  const wantClub=subjects.includes('club');
  let danbu='';
  if(wantClub) {
    try { danbu=String(deps.danbuPartOn?.(day.date)||''); } catch { /* use the journal */ }
  }
  for(const kind of ['cart','club']) {
    const isCart=kind==='cart';
    if(isCart?!wantCart:!wantClub) continue;
    const entries=gallerySlots(deps,uid,day,kind,{cart,cartSlot,part,sides},true);
    for(const entry of entries) {
      const {slot,no,part:p,count}=entry;
      const label=isCart ? (no?no+'번 카트':'카트') : (p?(p===danbu?'단부제':p+'부')+' 클럽':'클럽');
      entry.label=label+(count>1||!(isCart?no:p)?' ('+slot+'번 칸)':'');
    }
    if(!entries.length) {
      uncertain=true;
      lines.push(isCart?(cartSlot?cartSlot+'번째':cartNumber(cart)+'번')+' 카트 기록을 찾지 못했어요.':
        String(part)+'부 클럽을 구분할 수 없어요. 그날 클럽 사진 전체로 찾아보세요.');
      continue;
    }
    if(isCart && (numbers||!subjects.length)) {
      if(entries.length===1) lines.push(entries[0].no?entries[0].no+'번 카트를 타셨어요.':'카트 번호 기록이 없어요.');
      else lines.push('카트 기록은 '+entries.map(e=>e.no?e.no+'번':e.slot+'번 칸 번호 미기록').join(' → ')+' 순서예요.');
      if(entries.some(e=>!e.no)) uncertain=true;
    }
    if(!subjects.includes(kind)) continue;
    for(const entry of entries) {
      const counts=[];
      for(const side of ['before','after']) {
        if(sides[kind] && sides[kind]!=='all' && sides[kind]!==side) continue;
        const when=side==='before'?'전':'후';
        const info={kind,slot:entry.slot,side,label:entry.label+' · 라운드 '+when};
        const files=entry[side];
        groups.push({...info,count:files.length});
        for(const file of files) photos.push({...info,file});
        if(!files.length) uncertain=true;
        counts.push({when,count:files.length});
      }
      const title=isCart&&numbers&&entry.count===1?'카트':entry.label;
      lines.push(describe(title,counts));
    }
  }
  if(photos.length && groups.length>1) lines.push('사진은 모두 '+photos.length+'장이에요.');
  return {answer:lines.join('\n'),photos,groups,uncertain};
}
