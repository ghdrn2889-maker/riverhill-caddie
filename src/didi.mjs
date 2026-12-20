import { interpret } from './didi-intent.mjs';
import { kst } from './didi-ai.mjs';

const positive = n => Number.isInteger(n) && n > 0;
function duty(f, card, iso, intent, commute, minutes) {
  const day = f?.days?.find(d => d.iso === iso);
  if (f?.boardISO === iso || day?.isBoard) {
    const m = f?.mine;
    if (f.boardISO !== iso || !positive(m?.no)) return '본배치에서 내 순번을 확인하지 못했어요. 배치표를 확인해 주세요.';
    const part = day?.danbu ? '단부제' : m.part ? m.part + '부' : '';
    const intro = '본배치 기준 ' + part + ' ' + m.no + '번이에요.';
    if (m.work) {
      const tee = m.tee?.match(/^\d{1,2}:\d{2}/)?.[0];
      const trip = commute?.(iso, m.part, tee, minutes);
      const time = trip?.fixed ? trip.tee : m.tee;
      const detail = intent === 'leave' ? (trip?.leave
        ? '\n' + trip.leave + ' 출발 · ' + trip.arrive + ' 도착 · ' + trip.standby + ' 백대기 예정이에요.'
        : '\n출발 시각은 아직 확인되지 않았어요.') : '';
      return intro + '\n근무 배치' + (time ? ' · 티오프 ' + time : '') + detail;
    }
    if (!positive(m.cut) || m.no <= m.cut) return intro + '\n근무 여부는 아직 확인되지 않았어요.';
    const rank = m.no - m.cut;
    const ahead = rank === 1 ? '바로 다음 차례예요.' : '앞에 ' + (rank-1) + '명이 대기 중이에요.';
    const spare = '스페어 ' + rank + '번';
    if (intent === 'ahead') return ahead + '\n' + spare + '이에요. 배치표에서는 ' + m.no + '번이에요.';
    if (intent === 'gap') return '지금 순서가 그대로라면 ' + rank + '팀이 더 들어와야 차례가 와요.\n' + ahead + ' 취소나 순번 변경에 따라 달라질 수 있어요.';
    if (intent === 'why') return '배치표 ' + m.no + '번에서 근무가 잡힌 ' + m.cut + '자리를 빼면 ' + spare + '이에요.\n' + ahead;
    return intro + '\n' + spare + ' · ' + ahead + (intent === 'leave' ? '\n아직 출발 시간이 정해지지 않았어요.' : '');
  }
  if (card?.date === iso && positive(card.pos)) {
    const status = card.status === 'spare' && positive(card.spareRank) ? '대기 ' + card.spareRank + '번째' :
      card.tee ? '티오프 ' + card.tee : positive(card.cut) && card.pos <= card.cut ? '근무 예상' : '티오프 미정';
    return '가배치 기준 ' + card.part + ' ' + card.pos + '번이에요. ' + status + '. 본배치에서 바뀔 수 있어요.';
  }
  if (!f?.me) return '내 배치표 이름을 확인할 수 없어요. 프로필을 확인해 주세요.';
  const rows = day?.line?.rows ?? [];
  const me = rows.find(r => r.name === f.me);
  if (me?.gaOff) return '가배치에서 근무 순번 제외로 표시돼 있어요. 본배치를 확인해 주세요.';
  if (!me) return '아직 내 순번을 확인할 수 없어요. 휴무로 확정된 건 아니에요.';
  const pos = rows.filter(r => !r.gaOff).indexOf(me) + 1;
  return '순번 계산기에서 근무 가능성 순으로 ' + pos + '번째예요.' +
    (Number.isFinite(me.prob) ? ' 근무 가능성은 ' + me.prob + '%예요.' : '') + ' 실제 배치 순서는 아직 미정이에요.';
}

function outlook(w, hours) {
  const bits = [];
  if (w) {
    const c = w.code;
    if (Number.isFinite(c)) bits.push(c <= 1 ? '맑음' : c === 2 ? '구름 조금' : c === 3 ? '흐림' :
      [45,48].includes(c) ? '안개' : c >= 95 ? '뇌우' : (c >= 71 && c <= 77 || [85,86].includes(c)) ? '눈' : '비');
    if (Number.isFinite(w.lo)) bits.push('최저 ' + w.lo + '°C');
    if (Number.isFinite(w.hi)) bits.push('최고 ' + w.hi + '°C');
    if (Number.isFinite(w.pop)) bits.push('최대 강수 확률 ' + w.pop + '%');
  }
  if (hours) {
    const winds = hours.map(h => h.wind).filter(Number.isFinite);
    bits.push(winds.length ? '최대 풍속 ' + Math.max(...winds) + 'km/h' : '풍속 정보 없음');
  }
  if (!w && hours) bits.unshift('기온과 강수 예보 없음');
  return bits.length ? '골프장 하루 예보\n' + bits.join(' · ') : '골프장 예보를 아직 불러올 수 없어요.';
}

function gear(w, intent) {
  if (!w) return '';
  if (intent === 'rain') {
    if (!Number.isFinite(w.pop)) return '\n강수 확률은 아직 확인되지 않았어요.';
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
  return items.length ? '\n' + items.join(', ') + ' 챙기는 걸 추천해요.' :
    '\n기온 변화에 맞춰 벗기 쉬운 겉옷과 마실 물을 준비해 보세요.';
}

async function answer(deps, uid, time, {iso,intent,wind}) {
  const { weather, forecastFor, provisionalCardFor, labelToISO, getProfile, commute } = deps;
  const withWork = !['weather','wind','gear','rain'].includes(intent);
  const withWeather = ['weather','wind','gear','rain','both','cancel'].includes(intent);
  const [wx, hourly] = await Promise.all([
    weather.getDaily().catch(() => null),
    wind && withWeather && iso !== kst(time,2) ? weather.getHourly().catch(() => null) : null
  ]);
  const lines = [];
  if (intent === 'cancel') lines.push('예보만으로 근무 취소 여부를 알 수 없어요. 경기과 공지를 확인해 주세요.');
  if (withWork) {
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
        lines.push(duty(f,card,iso,intent,commute,profile.commute_min));
      } catch { lines.push('근무표를 불러오지 못했어요. 잠시 후 다시 물어보세요.'); }
    }
  }
  if (withWeather) {
    const w = wx?.[iso];
    const hours = wind ? (hourly?.hours || []).filter(h => h.date === iso) : null;
    lines.push(outlook(w,hours) + (['gear','rain'].includes(intent) ? gear(w,intent) : ''));
  }
  return lines.join('\n\n');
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

export function didiChat(deps, ai) {
  return async (req,res) => {
    res.set('Cache-Control','private, no-store');
    if (!req.user || req.user.status !== 'active') return res.sendStatus(403);
    if (!req.is('application/json') || req.get('sec-fetch-site') === 'cross-site') return res.sendStatus(400);
    const {question,context} = req.body || {};
    if (typeof question !== 'string' || !question.trim() || question.length > 160) return res.sendStatus(400);
    try {
      const uid = req.user.id, now = (deps.now || Date.now)();
      const name = String(deps.getProfile(uid)?.board_name || '').trim();
      const plan = await interpret({question,context,now,uid,name,ai});
      if (plan.text) return res.json({answer:plan.text,uncertain:true,source:plan.source || 'local'});
      const {iso,intent,source} = plan;
      const data = await answer(deps,uid,now,plan);
      const day = ['오늘','내일','모레'].find((_,i) => kst(now,i) === iso);
      const uncertain = /없어요|못했어요|등록하면|미정|미확인|않았어요/.test(data);
      res.json({answer:day + ' · ' + iso.slice(5).replace('-','/') + '\n' + data,
        context:{iso,intent,wind:plan.wind}, source, uncertain});
    } catch { res.sendStatus(503); }
  };
}
