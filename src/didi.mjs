const positive = n => Number.isInteger(n) && n > 0;
function duty(f, card, iso) {
  const day = f?.days?.find(d => d.iso === iso);
  if (f?.boardISO === iso || day?.isBoard) {
    const m = f?.mine;
    if (f.boardISO !== iso || !positive(m?.no)) return '본배치에서 내 순번을 확인하지 못했어요. 배치표를 확인해 주세요.';
    const part = day?.danbu ? '단부제' : m.part ? m.part + '부' : '';
    const status = m.work ? '근무' + (m.tee ? ' · 티오프 ' + m.tee : '') :
      positive(m.cut) && m.no > m.cut ? '스페어 ' + (m.no - m.cut) + '번' : '근무 여부 미확인';
    return '본배치 기준 ' + part + ' ' + m.no + '번이에요.\n' + status;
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

// Only send the signed-in member’s answer. No question, user ID or name from the client.
export function didiHandler({ getProfile, forecastFor, provisionalCardFor, labelToISO, weather, now = Date.now }) {
  return async (req, res) => {
    res.set('Cache-Control', 'private, no-store');
    const { day, topic, wind } = req.query;
    if (!['0','1','2'].includes(day) || !['work','weather','both'].includes(topic)) return res.sendStatus(400);
    const time = now();
    const iso = new Date(time + 32400000 + Number(day)*86400000).toISOString().slice(0,10);
    try {
      const [wx, hourly] = await Promise.all([weather.getDaily().catch(() => null),
        wind === '1' && topic !== 'work' && day !== '2' ? weather.getHourly().catch(() => null) : null]);
      const lines = [];
      if (topic !== 'weather') {
        const name = String(getProfile(req.user.id)?.board_name || '').trim();
        if (!name) lines.push('프로필에 배치표 이름을 등록하면 내 순번을 볼 수 있어요.');
        else {
          try {
            const f = forecastFor(name, { labelToISO, now: time, wx });
            if (!f?.ok) throw Error('forecast unavailable');
            let card;
            if (f.boardISO !== iso) {
              try { card = provisionalCardFor(name, time); } catch { /* estimate remains available */ }
            }
            lines.push(duty(f, card, iso));
          } catch { lines.push('근무표를 불러오지 못했어요. 잠시 후 다시 물어보세요.'); }
        }
      }
      if (topic !== 'work') lines.push(outlook(wx?.[iso], wind === '1' ? (hourly?.hours || []).filter(h => h.date === iso) : null));
      res.json({ iso, answer: lines.join('\n\n') });
    } catch { res.sendStatus(503); }
  };
}
