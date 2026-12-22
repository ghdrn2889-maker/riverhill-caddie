import { randomUUID } from 'node:crypto';
import {createDialogue,resolveDialogue,clarifyRecent} from './didi-dialogue.mjs';
import {adaptDialogue} from './didi-adaptive.mjs';
import {styleRequest,styleReply} from './didi-style.mjs';
import {socialTurn,featureHelp,addressRequest,addressReply} from './didi-persona.mjs';
import {agentTurn} from './didi-agent.mjs';
import {swapTurn} from './didi-daba.mjs';
import {contactRequest,contactCards,offerContacts} from './didi-swap-contacts.mjs';
import {guideMap} from './didi-guide-map.mjs';
import {dayView} from './didi-day-view.mjs';
import { interpret } from './didi-intent.mjs';
import { didiTools } from './didi-tools.mjs';
import { recommendations, shortcutRequest, asksCapabilities } from './didi-routes.mjs';
import { executeRequest, directEarnings } from './didi-plan.mjs';
import { canInterpret, selectServices } from './didi-semantic.mjs';
import {ruleTurn} from './didi-rules.mjs';
import { kst } from './didi-ai.mjs';
import { prepareQuestion, turnData, fastFollowup, forecastGoals, forecastTurn, forecastWindow } from './didi-turn.mjs';
import { calendarQuestion } from './didi-calendar.mjs';
import { recognizedGoal, timeoffTurn, pendingOff, offDatePair } from './didi-coach.mjs';
import { sensitiveInput } from './didi-guard.mjs';
import { readSpelling } from './didi-spelling.mjs';
import { requestBoundary, normalizeDidiInput } from './didi-policy.mjs';
import { workGuidance } from './didi-work-guidance.mjs';
import { workloadTurn } from './didi-workload.mjs';
import { usableShift } from './didi-off.mjs';
import { validPeriod, dateFollowup } from './didi-dates.mjs';
import {groundTurn,matchesPeriod,boundedRead} from './didi-grounding.mjs';

const positive = n => Number.isInteger(n) && n > 0;
function duty(f, card, iso, intent, commute, minutes, slots,display={}) {
  const day = f?.days?.find(d => d.iso === iso);
  const pending = message => intent === 'leave'
    ? message + '\n아직 출발 시간을 계산할 수 없어요. 본배치에 티오프가 나오면 다시 물어봐 주세요.'
    : message;
  if (f?.boardISO === iso || day?.isBoard) {
    const m = f?.mine;
    if (f.boardISO !== iso || !positive(m?.no)) return pending('본배치에서 캐디님 순번을 찾지 못했어요. 배치표에 이름이 있는지 한 번 봐 주세요.');
    const part = day?.danbu ? '단부제' : m.part ? m.part + '부' : '';
    const intro = '본배치 기준 ' + (part ? part + ' ' : '') + m.no + '번';
    const board = (part ? part + ' ' : '') + '배치표 ' + m.no + '번';
    if (m.work) {
      const tee = m.tee?.match(/^\d{1,2}:\d{2}/)?.[0];
      const trip = commute?.(iso, m.part, tee, minutes);
      const time = trip?.fixed ? trip.tee : m.tee;
      const bag = trip?.report ? trip.report+' 출근 보고 · '+trip.standby+'~'+trip.bagEnd+' 백대기' :
        trip?.standby+(trip?.fixed?' 출석 확인':' 백대기');
      if (['work','both','leave'].includes(intent)) {
        slots.배치 = board;
        slots.근무 = '근무 배정';
        if (time) slots.티 = '티오프 ' + time;
        if (intent === 'leave' && trip?.leave) slots.출발 = trip.leave + ' 출발 · ' + trip.arrive + ' 도착 · ' + bag;
      }
      const assigned = intro + '으로 근무가 잡혔어요.' + (time ? '\n티오프 ' + time : '');
      if(['work','both','leave'].includes(intent)&&!m.unsure&&(intent!=='leave'||trip?.leave&&trip?.arrive&&trip?.standby))
        display.duty={position:board,basis:'본배치',status:'근무 배정',tee:time,
          trip:intent==='leave'?slots.출발:undefined,lead:intent==='leave'?trip.leave+' 출발로 준비하시면 돼요.':intro+'으로 근무가 잡혔어요.'};
      if (intent !== 'leave') return assigned;
      if (!trip?.leave) return assigned + '\n출발 시각은 아직 확인되지 않았어요.';
      return trip.leave + ' 출발로 준비하시면 돼요.\n' + trip.arrive + ' 도착 · ' + bag + ' 예정이에요.\n' + assigned;
    }
    if (!positive(m.cut) || m.no <= m.cut) return pending(intro + '이에요. 근무 여부는 아직 확인되지 않았어요.');
    const rank = m.no - m.cut;
    const ahead = rank === 1 ? '바로 다음 차례예요.' : '앞에 ' + (rank-1) + '명이 기다리고 있어요.';
    const spare = '스페어 ' + rank + '번';
    if(['work','both','leave'].includes(intent)&&!m.unsure)display.duty={position:board,basis:'본배치',
      status:spare+(rank===1?' · 다음 차례':' · 앞에 '+(rank-1)+'명 대기')+(intent==='leave'?'\n출발 시각 미정':''),
      lead:'지금은 '+spare+'이에요.'};
    if (rank > 1) {
      if (intent === 'ahead') Object.assign(slots, {앞:(rank-1)+'명',대기:spare});
      if (intent === 'gap') Object.assign(slots, {추가:rank+'팀',앞:(rank-1)+'명'});
      if (intent === 'why') Object.assign(slots, {배치:board,근무선:m.cut+'자리',대기:spare});
      if (['work','both'].includes(intent)) Object.assign(slots, {배치:board,대기:spare,앞:(rank-1)+'명'});
    }
    if (intent === 'ahead') return ahead + '\n캐디님은 ' + spare + '이고, 배치표에서는 ' + m.no + '번이에요.';
    if (intent === 'gap') return '지금 순서가 그대로라면 ' + rank + '팀이 더 필요해요.\n' + ahead + ' 취소나 순번 변경에 따라 예상은 달라질 수 있어요.';
    if (intent === 'why') return '배치표 ' + m.no + '번에서 근무가 잡힌 ' + m.cut + '자리를 빼면 ' + spare + '이에요.\n' + ahead;
    return intro + '이고, ' + spare + '이에요.\n' + ahead + (intent === 'leave' ? ' 아직 출발 시간이 정해지지 않았어요.' : '');
  }
  if (card?.date === iso && positive(card.pos)) {
    const status = card.status === 'spare' && positive(card.spareRank) ? '대기 ' + card.spareRank + '번째' :
      card.tee ? '티오프 ' + card.tee : positive(card.cut) && card.pos <= card.cut ? '근무 예상' : '티오프 미정';
    return pending('가배치 기준 ' + card.part + ' ' + card.pos + '번 · ' + status + '\n본배치에서 바뀔 수 있으니 한 번 더 확인해 주세요.');
  }
  if (!f?.me) return '배치표에서 캐디님 이름을 확인할 수 없어요. 프로필에 적힌 배치표 이름을 살펴봐 주세요.';
  const rows = day?.line?.rows ?? [];
  const me = rows.find(r => r.name === f.me);
  const parts=Array.isArray(day?.line?.parts)?day.line.parts.map(String):String(day?.line?.part||'').split('+').filter(Boolean);
  if(/^3(?:부)?$/.test(f.part)||parts.includes('3')||/3부/.test(day?.stop||''))
    return pending('3부는 순번 계산기에서 근무 가능성을 예측하지 않아요. 그날 배치표를 확인해 주세요.');
  if(day?.stop||!usableShift(day))return pending('그날 예상 순번은 아직 확인하기 어려워요. 본배치가 나오면 다시 살펴봐요.');
  if (me?.gaOff) return pending(day?.ga?.carry || day?.line?.gaCarry
    ? '이전 가배치 기준으로는 예상 순번에서 빠져 있어요. 이날 본배치는 아직 미정이에요.'
    : '가배치에서는 근무 순번에서 빠져 있어요. 본배치가 나오면 한 번 더 확인해 주세요.');
  if (!me) return pending('캐디님 순번은 아직 확인할 수 없어요. 휴무로 확정된 건 아니에요.');
  // Match the number on the calculator's tile (public/fc.js lineGrid).
  // The API returns rows sorted by probability, independent of crew order.
  const byCrew = rows.every(r => positive(r.seq));
  const visible = rows.filter(r => !r.gaOff);
  visible.sort(byCrew ? (a,b)=>a.seq-b.seq : (a,b)=>b.prob-a.prob);
  const pos = visible.indexOf(me) + 1;
  const line=day?.danbu?'단부제':parts.includes('1')&&parts.includes('2')?'1·2부 합산':
    parts.length===1&&['1','2'].includes(parts[0])?parts[0]+'부':'';
  const basis=byCrew?(line?line+' 예상 순번은 앞에서':'예상 조 순서로'):'근무 가능성 순으로';
  if(['work','both','leave'].includes(intent)&&Number.isInteger(me.prob)&&me.prob>=0&&me.prob<=100)
    display.duty={basis:'순번 계산기',position:basis+' '+pos+'번째',estimate:true,
      trip:intent==='leave'?'본배치에서 티오프 확인 후 출발 시각 계산':undefined,
      status:(day.wxAdj?'날씨 반영 · ':'')+'출근을 가정하면 '+me.prob+'%',lead:'근무 가능성은 '+me.prob+'%로 예상돼요.'};
  return pending('순번 계산기에서는 ' + basis + ' ' + pos + '번째예요.' +
    (Number.isFinite(me.prob) ? (day?.wxAdj?' 날씨까지 반영한':' 출근하실 경우')+' 근무 가능성은 ' + me.prob + '%예요.' : '') + ' 실제 배치 순서는 아직 미정이에요.');
}

function outlook(w, hours, slots) {
  const bits = [];
  if (w) {
    const c = w.code;
    if (Number.isFinite(c)) bits.push(c <= 1 ? '맑음' : c === 2 ? '구름 조금' : c === 3 ? '흐림' :
      [45,48].includes(c) ? '안개' : c >= 95 ? '뇌우' : (c >= 71 && c <= 77 || [85,86].includes(c)) ? '눈' : '비');
    if (bits.length && [w.lo,w.hi,w.pop].every(Number.isFinite)) {
      slots.하늘 = bits[0] + ' 예보';
      slots.기온 = '최저 ' + w.lo + '°C·최고 ' + w.hi + '°C';
      slots.강수 = '최대 강수 확률 ' + w.pop + '%';
    }
    if (Number.isFinite(w.lo)) bits.push('최저 ' + w.lo + '°C');
    if (Number.isFinite(w.hi)) bits.push('최고 ' + w.hi + '°C');
    if (Number.isFinite(w.pop)) bits.push('최대 강수 확률 ' + w.pop + '%');
  }
  if (hours) {
    const winds = hours.map(h => h.wind).filter(Number.isFinite);
    if (winds.length) slots.바람 = '최대 풍속 ' + Math.max(...winds) + 'km/h';
    bits.push(winds.length ? '최대 풍속 ' + Math.max(...winds) + 'km/h' : '풍속 정보 없음');
  }
  if (!w && hours) bits.unshift('기온과 강수 예보 없음');
  if (!bits.length) return '골프장 예보를 아직 불러올 수 없어요. 잠시 후 다시 물어봐 주세요.';
  const sky = Number.isFinite(w?.code) ? bits.shift() : '';
  const phrase={'맑음':'맑음으로 나와 있어요.','구름 조금':'구름이 조금 끼겠어요.','흐림':'하늘이 좀 흐리겠어요.',
    '안개':'안개 소식이 있어요.','비':'비 소식이 있네요.','눈':'눈 소식이 있네요.','뇌우':'천둥과 번개 소식이 있어요.'};
  const line=sky?'골프장 하루 예보를 보니 '+phrase[sky]:'골프장 하루 예보를 살펴봤어요.';
  return line + (bits.length ? '\n' + bits.join(' · ') : '');
}

function gear(w, intent, slots) {
  if (!w) return '';
  if (intent === 'rain') {
    if (!Number.isFinite(w.pop)) return '\n강수 확률은 아직 확인되지 않았어요.';
    slots.우산 = w.pop >= 30 || w.code >= 51 ? '우산이나 우비를 챙기는 편' : '우산 없이 가도 될 만한 상황';
    if (w.pop >= 30 || w.code >= 51) return '\n비나 눈에 대비해 우산이나 우비를 챙겨 두시면 좋겠어요.';
    return '\n지금은 우산이 꼭 필요해 보이진 않아요. 나서기 전에 예보를 한 번 더 살펴봐 주세요.';
  }
  const items = [];
  if (Number.isFinite(w.lo)) {
    if (w.lo <= 3) items.push('핫팩과 방한 장갑');
    else if (w.lo <= 14) items.push('얇은 겉옷');
  }
  if ([71,73,75,77,85,86].includes(w.code)) items.push('방수 신발');
  if (w.pop >= 40 || (w.code >= 51 && w.code <= 67) || w.code >= 80) items.push('우비');
  if (w.hi >= 25) items.push('물과 햇빛 가리개');
  slots.준비 = items.length ? items.join(', ') : '가벼운 겉옷과 마실 물';
  return items.length ? '\n가방에 ' + slots.준비 + '부터 챙겨 보세요.' :
    '\n기온에 맞춰 입고 벗기 편한 겉옷과 마실 물을 챙겨 보세요.';
}

async function answer(deps, uid, time, {iso,intent,wind,goals,extras=[intent],display={}}, slots = {}, basis = []) {
  if(goals?.length) {
    // One forecast and one board snapshot, even if the user asks for
    // temperature, wind, an umbrella, position and departure in one turn.
    const has=x=>goals.includes(x);
    const jobs=[];
    if(has('leave')||has('work'))jobs.push(has('leave')?'leave':'work');
    if(has('gap'))jobs.push('gap');
    else if(has('ahead')&&!jobs.length)jobs.push('ahead');
    if(has('weather')||has('gear')||has('rain'))jobs.push('weather');
    const parts=await Promise.all(jobs.map(async key=>{
      try{return await answer(deps,uid,time,{iso,intent:key,wind,extras:key==='weather'?goals:[],display});}
      catch{return key==='weather'?'예보를 불러오지 못했어요.':'근무표를 불러오지 못했어요.';}
    }));
    return [...new Set(parts)].join('\n\n');
  }
  const { weather, forecastFor, provisionalCardFor, labelToISO, getProfile, commute } = deps;
  const withWork = !['weather','wind','gear','rain'].includes(intent);
  const withWeather = ['weather','wind','gear','rain','both','cancel'].includes(intent);
  const window=forecastWindow(time,iso);
  const [wx, hourly] = await Promise.all([
    window.daily ? Promise.resolve().then(()=>weather.getDaily()).catch(() => null) : null,
    wind && withWeather && window.hourly ? Promise.resolve().then(()=>weather.getHourly()).catch(() => null) : null
  ]);
  const lines = [];
  if (intent === 'cancel') lines.push('예보만으로 근무 취소 여부를 알 수 없어요. 경기과 공지를 확인해 주세요.');
  if(withWork && !window.work) lines.push('근무 예상은 오늘부터 11일 뒤까지 볼 수 있어요. 이 날짜의 예상 순번은 확인할 수 없어요.');
  else if (withWork) {
    const profile = getProfile(uid);
    const name = String(profile?.board_name || '').trim();
    if (!name) lines.push('프로필에 배치표 이름을 등록하면 내 순번을 볼 수 있어요.');
    else {
      try {
        const f = forecastFor(name, { labelToISO, now:time, wx });
        if (!f?.ok) throw Error('forecast unavailable');
        let card;
        if (f.boardISO !== iso) {
          try { card = provisionalCardFor(name,time); } catch { /* estimate remains available */ }
        }
        lines.push(duty(f,card,iso,intent,commute,profile.commute_min,slots,display));
        const info=f.days?.find(day=>day.iso===iso);
        if(info?.rainGuide && ['work','both','ahead'].includes(intent))basis.push(info.rainGuide);
        const teams=f.boardISO===iso?f.board?.[f.mine?.part]?.teams:null;
        if(positive(teams)&&['work','both','leave'].includes(intent)){
          basis.push('본배치 기준 '+teams+'팀이에요. 당일에 바뀔 수 있어요.');
        }
        if(['ahead','gap'].includes(intent)){
          const at=new Date(time+9*3600000).toISOString().slice(11,16);
          basis.push(at+' 조회 기준'+(intent==='gap'?' 예상':'')+'이에요.');
        }
      } catch { lines.push('근무표를 불러오지 못했어요. 잠시 후 다시 물어보세요.'); }
    }
  }
  if(withWeather && !window.daily) lines.push('골프장 일기예보는 오늘부터 7일 뒤까지 볼 수 있어요. 이 날짜의 예보는 확인할 수 없어요.');
  else if (withWeather) {
    const w = wx?.[iso];
    const hours = wind && window.hourly ? (hourly?.hours || []).filter(h => h.date === iso) : null;
    lines.push(outlook(w,hours,slots) + ['gear','rain'].filter(i=>extras.includes(i)).map(i=>gear(w,i,slots)).join('')+
      (wind && !window.hourly?'\n풍속은 오늘과 내일만 확인할 수 있어요. 이 날짜의 풍속 정보는 없어요.':''));
    if(!wind||slots.바람)display.weather=slots;
  }
  return [...lines,...basis].join('\n\n');
}

// Backwards compatible with installed clients. This path never invokes Gemini.
export function didiHandler(deps) {
  return async (req,res) => {
    res.set('Cache-Control','private, no-store');
    const {day,topic,wind} = req.query;
    if (!['0','1','2'].includes(day) || !['work','weather','both'].includes(topic)) return res.sendStatus(400);
    const time = (deps.now || Date.now)(), iso = kst(time,Number(day));
    try {
      res.json({iso,answer:await answer(deps,req.user.id,time,{iso,intent:topic,wind:wind==='1'})});
    } catch { res.sendStatus(503); }
  };
}

// A failed draft, an exhausted quota or missing data must never suppress the local answer.
const smallTalk = {
  hello:'반가워요, 캐디님. 골프공 디디예요. 순번이랑 날씨, 뭐부터 살펴볼까요?',
  who:'초록 모자에 노란 가방을 멘 골프공 디디예요. 근무 순번과 날씨를 살피고, 라운드 사진을 찾거나 수익 정산서를 준비해 드려요.',
  cheer:'많이 애쓰셨어요, 캐디님. 물 한 모금 마시며 잠깐 숨 돌리셔도 돼요. 디디가 곁에서 응원할게요.'
};
function ready(plan, slots) {
  if (plan.wind && !slots.바람) return false;
  switch (plan.intent) {
    case 'both': return slots.배치 && slots.기온;
    case 'work': return slots.배치;
    case 'ahead': return slots.앞;
    case 'gap': return slots.추가;
    case 'why': return slots.근무선;
    case 'leave': return slots.출발;
    case 'weather': return slots.기온;
    case 'gear': return slots.준비 && slots.기온;
    case 'wind': return slots.바람 && slots.기온;
    case 'rain': return slots.우산 && slots.기온;
    default: return false;
  }
}
export function didiChat(dataSources, voice, memberName) {
  const plans=new Map();
  const dialogue=dataSources.dialogue??createDialogue();
  // Keep at most one short-lived comparison per member. Never trust a
  // probability supplied by the browser or store a conversation or reason.
  const forecasts=new Map();
  return async (req,res) => {
    res.set('Cache-Control','private, no-store');
    if (!req.user || req.user.status !== 'active') return res.sendStatus(403);
    if (!req.is('application/json') || req.get('sec-fetch-site') === 'cross-site') return res.sendStatus(400);
    const {question:input,context:incoming,forget} = req.body || {};
    if(typeof forget==='string'&&forget.length===36&&input===undefined){
      dialogue.close(req.user.id,forget);
      return res.json({ok:true});
    }
    if (typeof input !== 'string'||input.length>160) return res.sendStatus(400);
    const original=normalizeDidiInput(input);
    if (!original.trim() || original.length > 160) return res.sendStatus(400);
    const uid=req.user.id, now=(dataSources.now||Date.now)();
    if(!Number.isSafeInteger(uid)||uid<1)return res.sendStatus(403);
    // Resolve keyboard errors once, before selecting any tool. Keep the
    // unmodified question for the security checks, never for learning.
    const spelling=readSpelling(original,dataSources.isDidiName);
    const raw=spelling.text;
    if(raw.length>160)return res.sendStatus(400);
    const previousContacts=dialogue.takeContacts?.(uid,incoming?.thread,now);
    const directory=['member','admin'].includes(req.user.role)?dataSources.swapDirectory:null;
    const sensitiveReply=()=>res.json({source:'local',uncertain:true,
      answer:'로그인 정보나 보안 관련 내용은 AI로 보내지 않아요. 민감한 내용을 빼고 다시 물어보세요.'});
    if(spelling.sensitive||sensitiveInput(raw)||original!==raw&&sensitiveInput(original)||input!==original&&sensitiveInput(input)){
      const refusal=requestBoundary(raw);
      return refusal?res.json(refusal):sensitiveReply();
    }
    const deliver=(out,request)=>res.json(addressReply(out,()=>memberName?.(req),request));
    const address=addressRequest(original);
    if(address)return deliver({},address);
    const contact=typeof directory==='function'?contactRequest(raw,previousContacts,now):null;
    if(contact?.reply&&!contact.retry)return res.json(contact.reply);
    if(!contact?.names&&!contact?.retry){
      // A public limit has no member subject. Only a closed question may
      // take this path, which cannot call any record, AI or network tool.
      if(/^(?:디디야?)?(?:2027년|개정안에서)?(?:하계|동계|추계|겨울|여름|가을)휴가(?:는|가|에)?(?:하루에?|일일)?(?:최대)?몇명까지(?:돼|돼요|야|가능해|가능해요|받아|받아요)?[?？.]*$/.test(original.replace(/\s/g,''))){
        const {state,remember}=dialogue.open(uid,incoming,now);
        const limits=ruleTurn(original,state,now);
        if(limits)return deliver(remember(limits));
      }
      const refusal=requestBoundary(contact?.combined||raw);
      if(refusal)return deliver(refusal);
    }
    if(spelling.clarify)return res.json(spelling.clarify);
    try {
      const done=dataSources.lab?.busy();
      if(done){res.once?.('finish',done);res.once?.('close',done);}
      // One external proposal at most, even when a reader abstains.
      let attempted=false;
      const ai=async options=>{
        if(attempted||!voice)return null;
        attempted=true;
        return voice(options);
      };
      const {state,remember}=dialogue.open(uid,incoming,now);
      if(contact?.names||contact?.retry){
        const iso=previousContacts.iso;
        state.agentTurn=true;
        const result=contact.reply||contactCards(directory,contact.names);
        return res.json(remember({...result,context:{intent:'work',iso,period:iso}},
          {...previousContacts,pending:false}));
      }
      const rule=ruleTurn(original,state,now);
      if(rule) return deliver(remember(rule));
      const deps=turnData(dataSources);
      const adaptation=adaptDialogue(state,req.user.role!=='tester'?deps.learning?.adaptive:undefined,uid);
      // Resolve explanations before recommendations, learned choices or record readers.
      const guide=guideMap(raw,req.body.menus)||featureHelp(raw,state.active);
      if(guide){
        delete state.personal.lastLesson;
        return deliver(remember(guide));
      }
      let contacts;
      const swap=await swapTurn({question:contact?.combined||raw,uid,role:req.user.role,state,deps,now,
        onSelection:directory?(names,iso)=>{contacts=offerContacts(names,iso,now);}:undefined});
      if(swap){
        delete state.personal.lastLesson;
        if(contacts&&contact?.combined){
          const cards=contactCards(directory,contacts.selection.names);
          if(cards.swapContacts)swap.swapContacts=cards.swapContacts;
          else {
            swap.answer+='\n'+cards.answer;
            if(swap.presentation)swap.presentation.summary+=' '+cards.answer;
          }
          contacts.selection.pending=false;
        }else if(contacts)swap.contactOffer=contacts.offer;
        return deliver(remember(swap,contacts?.selection));
      }
      if(contact?.combined)return res.json({source:'local',answer:'어느 날 대바할지 알려주시면 후보와 연락처를 같이 살펴볼게요.'});
      const social=socialTurn(raw,state.active,adaptation.style);
      if(social?.reply){
        delete state.personal.lastLesson;
        return deliver(remember(social.reply));
      }
      const task=(social?.question||raw).replace(/(이번\s*달|이달|금월)\s*(?:들어|시작(?:한\s*날)?부터)?\s*(?:오늘|현재|지금|이제)까지(?=[^?]*(?:번\s*돈|정산|벌|수입|수익|지출|경비))/,'$1')
        .replace(/벌이(?=[는은가도야?.,!]|$)/g,'수입');
      const compactTask=task.replace(/\s/g,'');
      if(/수입|수익|정산|지출|목표|캐디피|만원|원.*벌/.test(compactTask)&&/(?:보|보여주|알려주|조회하|읽|찾아보|계산하|열어보|불러오|확인하)지(?:는)?(?:마|말)/.test(compactTask))
        return res.json({source:'local',uncertain:true,answer:'네, 정산 기록은 열지 않을게요.'});
      if(social?.question){
        const denial=requestBoundary(task);
        if(denial)return res.json(denial);
        if(sensitiveInput(task))return sensitiveReply();
      }
      const corrected=task.replace(/(?:\d{1,2}월)\s*(?:이?아니라|말고|말구)\s*(?=\d{1,2}월)/g,'');
      const calendar=calendarQuestion(corrected,now);
      let question=prepareQuestion(calendar.text,now);
      // Completed rounds belong to the journal, before either the live
      // booking count or a forecast can apply a default date.
      const workload=workloadTurn({question,state,deps,uid,now,unknown:calendar.unknown});
      if(workload)return deliver(remember(workload));
      let practice;
      if(['member','admin'].includes(req.user.role)&&deps.learning?.practice){
        try{practice=deps.learning.practice({state,uid,adaptation,now,question,reconsider:req.body.reconsider===true});}
        catch{/* Optional, never required to read a record. */}
      }
      const custom=adaptation.style!=='normal';
      let grounding;
      const send=value=>{
        if(!matchesPeriod(value,grounding?.expected)){
          adaptation.issue('period');
          return res.json(remember({source:'local',uncertain:true,answer:'확인한 기록의 날짜가 달라서 다시 여쭐게요. 어느 날짜로 볼까요?'}));
        }
        const problem=state.issue||(req.body.reconsider===true?'retry':value.lookup?'unknown':null);
        if(problem)adaptation.issue(problem);
        try{if(practice)value=practice.finish(value);}catch{/* Keep the original reply. */}
        const out=custom?styleReply(value,adaptation.style,adaptation.variant()):value;
        if(social?.prefix&&out.context?.intent&&out.context.intent!=='help'&&!out.lookup)
          return deliver(remember({...out,answer:social.prefix+'\n'+out.answer}));
        return deliver(remember(out));
      };
      const preference=styleRequest(raw);
      // A request to shorten this answer should produce the answer now.
      // It is not consent to persist a different speaking style.
      const wording=raw.replace(/[\s!?,.~…]/g,'');
      const recap=state.active?.objective==='timeoff'&&state.active.iso&&
        !/앞으로|다음부터|계속|이제부터|지금부터|말투|바꿔|설정|기억해/.test(wording)&&
        (preference==='brief'||/^(?:그럼|그냥|그래서|좀|너무|답변이|말이|설명이)*(?:장황해|길잖아|짧게좀|요약해줘|결론은|답만|결론만|한줄요약|다시묻지마|묻지말고|사유묻지마|이유묻지마)(?:요|말해줘|해줘|알려줘)?$/.test(wording));
      if(recap)question='휴무 결론만 말해줘';
      if(preference&&!recap){
        state.keep=true;
        state.choices=state.picks;
        state.promptInfo=state.lastPrompt;
        // "길어" can refer to the wait, "딱딱해" to a frozen green.
        // Never persist an ambiguous reaction without a deliberate choice.
        if(!/말투|어투|답변|대답|설명|말이|말은|답이|답은/.test(raw.replace(/\s/g,''))&&/길[어다]|딱딱/.test(raw)){
          const brief=preference==='brief';
          return res.json(remember({source:'local',answer:brief?'제 답이 길었다면 짧게 줄여 드릴게요.':'제 말투가 딱딱했다면 더 다정하게 바꿀 수 있어요.',
            followups:[brief?{label:'답을 짧게',question:'짧게 말해 줘'}:{label:'말투를 다정하게',question:'더 다정하게 말해 줘'}],
            context:state.active?undefined:{intent:'help'}}));
        }
        const saved=adaptation.change(preference);
        const line={
          warm:'그럼요! 곁에서 같이 이야기 나누듯, 좀 더 다정하게 말씀드릴게요.',
          brief:'네, 다음 답부터 핵심만 짧게 말씀드릴게요.',
          normal:'네, 다시 평소 말투로 이야기할게요.'
        }[preference];
        return res.json(remember({answer:saved?line:'말투를 저장하지 못했어요. 잠시 뒤에 다시 말씀해 주세요.',
          source:'local',context:state.active?undefined:{intent:'help'},adaptation:adaptation.status}));
      }
      if(asksCapabilities(task)||!state.agent?.current&&state.active?.intent==='help'&&/^(?:다시|한번더|다시한번)(?:알려줘|보여줘|말해줘)?$/.test(task.replace(/[\s!?.,]/g,''))){
        const help=await recommendations({question:'도움말',menus:req.body.menus});
        return send({...help,capabilities:true,context:{intent:'help'},adaptation:adaptation.status});
      }
      if(/^(?:아니|이제|그|휴무|얘기|이야기|상담|는|은|잠깐)*(?:그만|그만하자|됐어|다른얘기할게|다른질문할게)(?:요)?$/.test(question.replace(/[\s!?.]/g,'')))
        return send({source:'local',answer:'네, 여기서 멈출게요. 다른 얘기도 편하게 꺼내 주세요.',context:{intent:'help'}});
      const explicitPair=!calendar.unknown&&offDatePair(question,state.active,now);
      if(!calendar.unknown&&!explicitPair&&!recap&&!practice?.confirmed&&!practice?.carry&&req.body.reconsider!==true){
        grounding=groundTurn(question,state,now);
        if(grounding?.correction)state.issue='correction';
      }
      const agentController=new AbortController();
      let agent;
      if(!grounding&&!practice?.confirmed&&!practice?.carry&&!explicitPair&&!recap&&process.env.DIDI_AGENT_OFF!=='1'){
        res.once?.('close',()=>agentController.abort());
        agent=await agentTurn({question:corrected,state,deps,uid,now,menus:req.body.menus,answer,signal:agentController.signal});
        if(agentController.signal.aborted)return;
        if(agent?.reply){
          let out=agent.reply;
          if(out.agent&&deps.learning&&req.user.role!=='tester'){
            try{out=deps.learning.offer(uid,task,out);}catch{/* Optional feedback. */}
          }
          return send(out);
        }
      }
      const turn=grounding||(practice?.confirmed||practice?.carry?{question:practice.confirmed||practice.carry,context:{intent:'help'},local:true}:
        agent?.question?agent:req.body.reconsider===true||explicitPair||recap?null:resolveDialogue(state,question,now));
      if(turn?.reply)return send({...turn.reply,source:'local'});
      const context=turn?.context||state.active;
      if(turn?.question)question=turn.question;
      const pair=turn?.compare||explicitPair;
      if(pair){
        const entries=await Promise.all(pair.map(async c=>{
          const r=await timeoffTurn({question:'그냥 알아봐 줘',context:c,now,deps,uid,menus:req.body.menus,answer});
          return {date:Number(c.iso.slice(5,7))+'월 '+Number(c.iso.slice(8))+'일',chance:r.chance,answer:r.answer,context:r.context};
        }));
        const [a,b]=entries.sort((x,y)=>x.chance-y.chance);
        const available=entries.every(e=>Number.isFinite(e.chance));
        const note=available?a.date+'은 '+a.chance+'%, '+b.date+'은 '+b.chance+'%로 근무가 예상돼요.\n'+
          (a.chance===b.chance?'두 날이 같아서, 쉬시기 편한 날을 고르셔도 좋겠어요.':
            '일정을 옮기실 수 있다면 '+a.date+' 쪽이 근무 가능성이 낮아요. 꼭 쉬셔야 한다면 본배치 전에 경기과에 확인해 주세요.'):
          '두 날짜에 같은 기준으로 나온 근무 예상이 없어요. 날짜별 상황을 따로 살펴봤어요.';
        return send({source:'local',answer:note,details:entries.map(e=>e.answer).join('\n\n'),uncertain:true,
          ...(available?{presentation:{title:'두 날의 근무 가능성',subtitle:'출근을 가정한 예상이에요.',summary:note.split('\n')[1],
            columns:['날짜','근무 가능성'],rows:entries.map(e=>[e.date,e.chance+'%']),bars:entries.map(e=>e.chance),unit:'%',defaultView:'bars'}}:{}),
          ...(available&&a.chance!==b.chance?{context:a.context}:{}),
          followups:entries.map(e=>({label:e.date+' 자세히',question:e.context.iso+' 휴무 근거 자세히 알려줘'}))});
      }
      if(turn?.explainWork&&context?.iso){
        const {iso}=context;
        const note=await answer(deps,uid,now,{iso,intent:'why'});
        return send({source:'local',answer:Number(iso.slice(5,7))+'월 '+Number(iso.slice(8))+'일 순번을 같이 짚어 볼게요.\n'+note,context,uncertain:/없어요|미정|못했/.test(note)});
      }
      const concise=question.replace(/[\s!?]/g,'');
      if(!context?.intent&&/^20\d\d-\d\d-\d\d/.test(concise)&&dateFollowup(concise)&&/다음날|전날|이튿날|하루뒤|하루전/.test(concise))question+=' 근무';
      const directGoal=recognizedGoal(question,context);
      const respond=value=>{
        let out=value;
        const consulting=value.context?.objective==='timeoff';
        if(!consulting&&/설날|설\s*연휴|구정|추석|한가위/.test(raw)&&!/(?:연휴|당일|전날|다음날|이튿날)/.test(raw)&&value.context?.iso){
          out={...value,answer:value.answer+'\n명절 당일 기준이에요. 연휴 중 다른 날이라면 어느 날인지 알려주세요.'};
        }
        if(!consulting&&deps.learning&&req.user.role!=='tester'){
          try{out=deps.learning.offer(uid,question,out);}catch{/* feedback is optional */}
        }
        return send(out);
      };
      const noDate=/그날|해당일|같은날/.test(concise)&&![context?.iso,context?.period].some(d=>validPeriod(d)&&d.length===10)
        && !/카트|클럽|사진|일지|수입|수익|정산|오늘|내일|모레|어제|\d+일|\d+[./-]\d+/.test(concise);
      if(noDate||calendar.unknown&&!(directGoal==='timeoff'&&(/주말|이번주/.test(concise)||
        context?.objective==='timeoff'&&context.iso&&/생일|기념일/.test(concise)))) {
        const goals=forecastGoals(question.replace(/\s/g,''));
        const pending=directGoal==='timeoff'?pendingOff():goals.length?{intent:'bundle',ids:goals}:undefined;
        return send({source:'local',uncertain:true,answer:'어느 하루를 확인할까요? 날짜나 요일만 살짝 알려 주시면 제가 찾아볼게요.',context:pending});
      }
      const menus=req.body.menus;
      const advise=async()=>{
        const old=forecasts.get(uid);
        const priorChance=old&&old.snapshot===context?.snapshot&&old.expires>now?old:undefined;
        const {chance,...out}=await timeoffTurn({question,context,now,deps,uid,menus,answer,raw,priorChance});
        forecasts.delete(uid);
        if(Number.isFinite(chance)&&out.context?.iso){
          const snapshot=randomUUID();
          out.context={...out.context,snapshot};
          if(forecasts.size>=512)forecasts.delete(forecasts.keys().next().value);
          forecasts.set(uid,{iso:out.context.iso,chance,snapshot,expires:now+15*60000});
        }
        return respond({...out,source:'local',planned:true});
      };
      if(directGoal==='timeoff')return await advise();
      const guidance=await workGuidance({deps,uid,question,context,now,menus,answer});
      if(guidance)return respond({...guidance,source:'local'});
      const shortcut=shortcutRequest(question,menus);
      if(shortcut) return send({...shortcut,context:{intent:'help'}});
      const reconsider=req.body.reconsider===true;
      const interpretMore=!agent && !turn?.local && !social?.question && deps.understand && !directEarnings(question) && (!directGoal||reconsider) && (reconsider||!boundedRead(question)&&!fastFollowup(question,context)) && canInterpret(question,reconsider);
      let selected=agent?.selected;
      if(interpretMore) {
        const controller=new AbortController();
        res.once?.('close',()=>controller.abort());
        try {selected=await selectServices({deps,uid,question,context,menus,ai,signal:controller.signal,plans,reconsider});}
        catch { /* The regular app readers remain available. */ }
        if(controller.signal.aborted)return;
        if(selected?.reply) return send({context:{intent:'help'},...selected.reply});
      }
      const objective=directGoal||agent?.selected?.objective||recognizedGoal(question,context,selected?.objective);
      if(selected?.objective==='timeoff'&&!objective)selected=undefined;
      if(objective==='timeoff')return await advise();
      if((objective==='prepare'||objective==='review')&&!agent?.selected){
        const review=objective==='review';
        selected={source:'local',objective,readers:review?['pay','goal']:['work','leave','weather','rain','gear'],subjects:[],expenses:review};
      }
      const result=await executeRequest({deps,uid,question,context,now,answer,selected});
      if(objective&&result?.context)result.context.objective=objective;
      if(result) return respond({...result,source:selected?.source||'local',planned:!!selected,
        retryAI:!selected&&!!result.uncertain&&!result.photos?.length&&canInterpret(question,true)});
      const suggestion = turn?.local?null:await recommendations({uid,question,context,menus,ai:interpretMore?null:ai});
      if (suggestion) return send({...suggestion,context:{intent:'help'}});
      const tool = didiTools(deps,uid,question,context,now);
      if (tool) return respond({...tool,source:'local'});
      const plan = interpret({question,context,now});
      if(plan.lookup&&state.history.length&&!reconsider&&state.active?.intent!=='help'&&
        /아까|그거|그걸|그건|그쪽|다시|이전|방금|그날|그때|저거|이거/.test(question))
        return send({...clarifyRecent(state),source:'local'});
      if(plan.lookup)return respond({answer:plan.text,uncertain:true,source:'local',lookup:true,context:{intent:'help'}});
      if (plan.text) return respond({answer:plan.text,uncertain:true,source:'local',lookup:plan.lookup});
      const previous = context?.intent;
      if (plan.chat) {
        const draft = custom||social?.question?null:await ai({uid,intent:plan.chat,previous,slots:{}});
        return send({answer:draft || smallTalk[plan.chat],source:draft?'gemini':social?.question?'local':'fallback',uncertain:false});
      }
      const {iso,intent} = plan, slots = {},basis=[];
      const display={};
      const data = await answer(deps,uid,now,{...plan,display},slots,basis);
      const day = ['오늘','내일','모레'].find((_,i) => kst(now,i) === iso);
      const uncertain = /없어요|못했어요|등록하면|미정|미확인|않았어요/.test(data);
      const canGenerate = !uncertain && !!ready(plan,slots);
      let reused=false;
      const draft = canGenerate && !turn?.local && !custom && !social?.question ? await ai({uid,intent,previous,slots,onReuse:()=>{reused=true;}}) : null;
      const source = draft && !reused ? 'gemini' : canGenerate ? 'fallback' : 'local';
      let reply=draft || data;
      if (!draft && canGenerate && slots.대기 && slots.앞) {
        if (intent==='ahead') reply='앞에 '+slots.앞+'이 기다리고 있어요. 캐디님은 '+slots.대기+'이에요.';
        if (intent==='both'||intent==='work') {
          reply=slots.배치+'이시네요. 지금은 '+slots.대기+'이고, 앞에 '+slots.앞+'이 기다리고 있어요.';
          if(intent==='both') reply+='\n'+slots.하늘+'에 '+slots.기온+', '+slots.강수+(slots.바람?', '+slots.바람:'')+'예요.';
        }
      }
      if(reply!==data&&basis.length)reply+='\n'+basis.join('\n');
      let out={answer:day + ' · ' + iso.slice(5).replace('-','/') + '\n' + reply,
        context:{iso,intent,wind:plan.wind},source,uncertain};
      if(intent==='both'){
        const view=dayView(iso,display,question);
        if(view)out.presentation=view;
      }
      return respond(out);
    } catch { res.sendStatus(503); }
  };
}
