import { randomUUID } from 'node:crypto';
import { interpret } from './didi-intent.mjs';
import { didiTools } from './didi-tools.mjs';
import { recommendations, shortcutRequest } from './didi-routes.mjs';
import { executeRequest, directEarnings } from './didi-plan.mjs';
import { canInterpret, selectServices } from './didi-semantic.mjs';
import { kst } from './didi-ai.mjs';
import { prepareQuestion, turnData, fastFollowup, forecastGoals, forecastTurn, forecastWindow } from './didi-turn.mjs';
import { calendarQuestion } from './didi-calendar.mjs';
import { recognizedGoal, timeoffTurn, pendingOff } from './didi-coach.mjs';
import { sensitiveInput } from './didi-guard.mjs';
import { requestBoundary } from './didi-policy.mjs';
import { workGuidance } from './didi-work-guidance.mjs';
import { validPeriod, dateFollowup } from './didi-dates.mjs';

const positive = n => Number.isInteger(n) && n > 0;
function duty(f, card, iso, intent, commute, minutes, slots) {
  const day = f?.days?.find(d => d.iso === iso);
  const pending = message => intent === 'leave'
    ? message + '\n아직 출발 시간을 계산할 수 없어요. 본배치에서 티오프가 정해지면 다시 물어봐 주세요.'
    : message;
  if (f?.boardISO === iso || day?.isBoard) {
    const m = f?.mine;
    if (f.boardISO !== iso || !positive(m?.no)) return pending('본배치에서 내 순번을 확인하지 못했어요. 배치표를 확인해 주세요.');
    const part = day?.danbu ? '단부제' : m.part ? m.part + '부' : '';
    const intro = '본배치 기준 ' + part + ' ' + m.no + '번이에요.';
    const board = (part ? part + ' ' : '') + '배치표 ' + m.no + '번';
    if (m.work) {
      const tee = m.tee?.match(/^\d{1,2}:\d{2}/)?.[0];
      const trip = commute?.(iso, m.part, tee, minutes);
      const time = trip?.fixed ? trip.tee : m.tee;
      if (['work','both','leave'].includes(intent)) {
        slots.배치 = board;
        slots.근무 = '근무 배정';
        if (time) slots.티 = '티오프 ' + time;
        if (intent === 'leave' && trip?.leave) slots.출발 = trip.leave + ' 출발 · ' + trip.arrive + ' 도착 · ' + trip.standby + ' 백대기';
      }
      const detail = intent === 'leave' ? (trip?.leave
        ? '\n' + trip.leave + ' 출발 · ' + trip.arrive + ' 도착 · ' + trip.standby + ' 백대기 예정이에요.'
        : '\n출발 시각은 아직 확인되지 않았어요.') : '';
      return intro + '\n근무 배치' + (time ? ' · 티오프 ' + time : '') + detail;
    }
    if (!positive(m.cut) || m.no <= m.cut) return pending(intro + '\n근무 여부는 아직 확인되지 않았어요.');
    const rank = m.no - m.cut;
    const ahead = rank === 1 ? '바로 다음 차례예요.' : '앞에 ' + (rank-1) + '명이 대기 중이에요.';
    const spare = '스페어 ' + rank + '번';
    if (rank > 1) {
      if (intent === 'ahead') Object.assign(slots, {앞:(rank-1)+'명',대기:spare});
      if (intent === 'gap') Object.assign(slots, {추가:rank+'팀',앞:(rank-1)+'명'});
      if (intent === 'why') Object.assign(slots, {배치:board,근무선:m.cut+'자리',대기:spare});
      if (['work','both'].includes(intent)) Object.assign(slots, {배치:board,대기:spare,앞:(rank-1)+'명'});
    }
    if (intent === 'ahead') return ahead + '\n' + spare + '이에요. 배치표에서는 ' + m.no + '번이에요.';
    if (intent === 'gap') return '지금 순서가 그대로라면 ' + rank + '팀이 더 들어와야 차례가 올 것으로 예상해요.\n' + ahead + ' 취소나 순번 변경에 따라 달라질 수 있어요.';
    if (intent === 'why') return '배치표 ' + m.no + '번에서 근무가 잡힌 ' + m.cut + '자리를 빼면 ' + spare + '이에요.\n' + ahead;
    return intro + '\n' + spare + ' · ' + ahead + (intent === 'leave' ? '\n아직 출발 시간이 정해지지 않았어요.' : '');
  }
  if (card?.date === iso && positive(card.pos)) {
    const status = card.status === 'spare' && positive(card.spareRank) ? '대기 ' + card.spareRank + '번째' :
      card.tee ? '티오프 ' + card.tee : positive(card.cut) && card.pos <= card.cut ? '근무 예상' : '티오프 미정';
    return pending('가배치 기준 ' + card.part + ' ' + card.pos + '번이에요. ' + status + '. 본배치에서 바뀔 수 있어요.');
  }
  if (!f?.me) return '내 배치표 이름을 확인할 수 없어요. 프로필을 확인해 주세요.';
  const rows = day?.line?.rows ?? [];
  const me = rows.find(r => r.name === f.me);
  if (me?.gaOff) return pending(day?.ga?.carry || day?.line?.gaCarry
    ? '이전 가배치 기준으로 예상 순번에서 빠져 있어요. 해당 날짜의 본배치는 아직 미정이에요.'
    : '가배치에서 근무 순번 제외로 표시돼 있어요. 본배치를 확인해 주세요.');
  if (!me) return pending('아직 내 순번을 확인할 수 없어요. 휴무로 확정된 건 아니에요.');
  // Match the number on the calculator's tile (public/fc.js lineGrid).
  // The API returns rows sorted by probability, independent of crew order.
  const byCrew = rows.every(r => positive(r.seq));
  const visible = rows.filter(r => !r.gaOff);
  visible.sort(byCrew ? (a,b)=>a.seq-b.seq : (a,b)=>b.prob-a.prob);
  const pos = visible.indexOf(me) + 1;
  const basis = byCrew ? '예상 조 순서로' : '근무 가능성 순으로';
  return pending('순번 계산기에서 ' + basis + ' ' + pos + '번째예요.' +
    (Number.isFinite(me.prob) ? ' 출근한다고 가정한 근무 가능성은 ' + me.prob + '%예요.' : '') + ' 실제 배치 순서는 아직 미정이에요.');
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
  return bits.length ? '골프장 하루 예보\n' + bits.join(' · ') : '골프장 예보를 아직 불러올 수 없어요.';
}

function gear(w, intent, slots) {
  if (!w) return '';
  if (intent === 'rain') {
    if (!Number.isFinite(w.pop)) return '\n강수 확률은 아직 확인되지 않았어요.';
    slots.우산 = w.pop >= 30 || w.code >= 51 ? '우산이나 우비를 챙기는 편' : '우산 없이 가도 될 만한 상황';
    if (w.pop >= 30 || w.code >= 51) return '\n비나 눈에 대비해 우산이나 우비를 챙겨 가세요.';
    return '\n지금 예보로는 우산이 꼭 필요해 보이진 않아요. 출발 전에 한 번 더 확인해 주세요.';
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
  return items.length ? '\n' + items.join(', ') + ' 챙기는 걸 추천해요.' :
    '\n기온 변화에 맞춰 벗기 쉬운 겉옷과 마실 물을 준비해 보세요.';
}

async function answer(deps, uid, time, {iso,intent,wind,goals,extras=[intent]}, slots = {}, basis = []) {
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
      try{return await answer(deps,uid,time,{iso,intent:key,wind,extras:key==='weather'?goals:[]});}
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
        lines.push(duty(f,card,iso,intent,commute,profile.commute_min,slots));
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
  hello:'반가워요! 디디가 톡 하고 왔어요. 근무 순번이랑 날씨 중 뭐부터 볼까요?',
  who:'전 노란 가방을 메고 다니는 골프공 디디예요! 근무 순번과 날씨부터 라운드 사진, 수익 정산까지 찾아드려요.',
  cheer:'오늘도 애쓰셨어요. 제 노란 가방에 걱정은 잠깐 맡겨 두고, 물 한 모금 마시며 숨 돌려요.'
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
export function didiChat(dataSources, ai) {
  const plans=new Map();
  // Keep at most one short-lived comparison per member. Never trust a
  // probability supplied by the browser or store a conversation or reason.
  const forecasts=new Map();
  return async (req,res) => {
    res.set('Cache-Control','private, no-store');
    if (!req.user || req.user.status !== 'active') return res.sendStatus(403);
    if (!req.is('application/json') || req.get('sec-fetch-site') === 'cross-site') return res.sendStatus(400);
    const {question:raw,context} = req.body || {};
    if (typeof raw !== 'string' || !raw.trim() || raw.length > 160) return res.sendStatus(400);
    const refusal=requestBoundary(raw);
    if(refusal)return res.json(refusal);
    if(sensitiveInput(raw))return res.json({source:'local',uncertain:true,
      answer:'로그인 정보나 보안 관련 내용은 AI로 보내지 않아요. 민감한 내용을 빼고 다시 물어보세요.'});
    try {
      const uid = req.user.id, now = (dataSources.now || Date.now)();
      if (!Number.isSafeInteger(uid) || uid < 1) return res.sendStatus(403);
      const deps=turnData(dataSources),calendar=calendarQuestion(raw,now);
      let question=prepareQuestion(calendar.text,now);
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
        return res.json(out);
      };
      const noDate=/그날|해당일|같은날/.test(concise)&&![context?.iso,context?.period].some(d=>validPeriod(d)&&d.length===10)
        && !/카트|클럽|사진|일지|수입|수익|정산|오늘|내일|모레|어제|\d+일|\d+[./-]\d+/.test(concise);
      if(noDate||calendar.unknown&&!(directGoal==='timeoff'&&(/주말|이번주/.test(concise)||
        context?.objective==='timeoff'&&context.iso&&/생일|기념일/.test(concise)))) {
        const goals=forecastGoals(question.replace(/\s/g,''));
        const pending=directGoal==='timeoff'?pendingOff():goals.length?{intent:'bundle',ids:goals}:undefined;
        return res.json({source:'local',uncertain:true,answer:'어느 하루를 확인할까요? 몇 월 며칠인지 또는 요일을 알려주세요.',context:pending});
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
      if(shortcut) return res.json(shortcut);
      const reconsider=req.body.reconsider===true;
      const interpretMore=deps.understand && !directEarnings(question) && (!directGoal||reconsider) && (reconsider||!fastFollowup(question,context)) && canInterpret(question,reconsider);
      let selected;
      if(interpretMore) {
        const controller=new AbortController();
        res.once?.('close',()=>controller.abort());
        try {selected=await selectServices({deps,uid,question,context,menus,ai,signal:controller.signal,plans,reconsider});}
        catch { /* The regular app readers remain available. */ }
        if(controller.signal.aborted)return;
        if(selected?.reply) return res.json(selected.reply);
      }
      const objective=directGoal||recognizedGoal(question,context,selected?.objective);
      if(objective==='timeoff')return await advise();
      if(objective==='prepare'||objective==='review'){
        const review=objective==='review';
        selected={source:'local',objective,readers:review?['pay','goal']:['work','leave','weather','rain','gear'],subjects:[],expenses:review};
      }
      const result=await executeRequest({deps,uid,question,context,now,answer,selected});
      if(objective&&result?.context)result.context.objective=objective;
      if(result) return respond({...result,source:selected?.source||'local',planned:!!selected,
        retryAI:!selected&&!!result.uncertain&&!result.photos?.length&&canInterpret(question,true)});
      const suggestion = await recommendations({uid,question,context,menus,ai:interpretMore?null:ai});
      if (suggestion) return res.json(suggestion);
      const tool = didiTools(deps,uid,question,context,now);
      if (tool) return respond({...tool,source:'local'});
      const plan = interpret({question,context,now});
      if (plan.text) return respond({answer:plan.text,uncertain:true,source:'local',lookup:plan.lookup});
      const previous = context?.intent;
      if (plan.chat) {
        const draft = await ai({uid,intent:plan.chat,previous,slots:{}});
        return res.json({answer:draft || smallTalk[plan.chat],source:draft?'gemini':'fallback',uncertain:false});
      }
      const {iso,intent} = plan, slots = {},basis=[];
      const data = await answer(deps,uid,now,plan,slots,basis);
      const day = ['오늘','내일','모레'].find((_,i) => kst(now,i) === iso);
      const uncertain = /없어요|못했어요|등록하면|미정|미확인|않았어요/.test(data);
      const canGenerate = !uncertain && !!ready(plan,slots);
      let reused=false;
      const draft = canGenerate ? await ai({uid,intent,previous,slots,onReuse:()=>{reused=true;}}) : null;
      const source = draft && !reused ? 'gemini' : canGenerate ? 'fallback' : 'local';
      let reply=draft || data;
      if (!draft && canGenerate && slots.대기 && slots.앞) {
        if (intent==='ahead') reply='앞에 '+slots.앞+'이 기다리고 있어요. 캐디님은 '+slots.대기+'이에요!';
        if (intent==='both'||intent==='work') {
          reply='디디가 배치표에서 캐디님 자리를 콕 짚어봤어요!\n'+slots.배치+', '+slots.대기+'이에요. 앞에 '+slots.앞+'이 기다리고 있어요.';
          if(intent==='both') reply+='\n'+slots.하늘+'에 '+slots.기온+', '+slots.강수+(slots.바람?', '+slots.바람:'')+'예요.';
        }
      }
      if(reply!==data&&basis.length)reply+='\n'+basis.join('\n');
      let out={answer:day + ' · ' + iso.slice(5).replace('-','/') + '\n' + reply,
        context:{iso,intent,wind:plan.wind},source,uncertain};
      return respond(out);
    } catch { res.sendStatus(503); }
  };
}
