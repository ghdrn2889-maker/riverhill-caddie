// 골프장 위치 날씨 — Open-Meteo(무료·API키 없음) 시간별 예보를 캐시해 제공.
//  근무는 골프장에서 하므로 '집'이 아니라 '코스 좌표' 기준. 좌표는 env로 조정 가능.
//  리버힐(경북 안동시 풍천면 풍일로 1572) 인근 기본 좌표 = 36.505, 128.537.
const LAT = Number(process.env.COURSE_LAT ?? 36.505);
const LON = Number(process.env.COURSE_LON ?? 128.537);
const TZ = process.env.COURSE_TZ || 'Asia/Seoul';
const TTL = Number(process.env.WEATHER_TTL_MIN ?? 30) * 60 * 1000; // 기본 30분 캐시(외부 호출 최소화)

let cache = { at: 0, data: null };

// 시간별 예보(오늘·내일). 반환: { updatedAt, lat, lon, hours:[{iso,date,hour,temp,pop,precip,wind,code,day}] }
export async function getHourly() {
  if (cache.data && Date.now() - cache.at < TTL) return cache.data;
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}`
    + `&hourly=temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,wind_speed_10m,is_day`
    + `&timezone=${encodeURIComponent(TZ)}&forecast_days=2`;
  const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error('weather ' + r.status);
  const j = await r.json();
  const H = j.hourly || {};
  const hours = (H.time || []).map((t, i) => ({
    iso: t,                                   // "2026-07-26T13:00"
    date: t.slice(0, 10),
    hour: Number(t.slice(11, 13)),
    temp: Math.round(H.temperature_2m?.[i] ?? 0),
    feels: Math.round(H.apparent_temperature?.[i] ?? H.temperature_2m?.[i] ?? 0), // 체감온도

    pop: Math.round(H.precipitation_probability?.[i] ?? 0),  // 강수확률 %
    precip: Number(H.precipitation?.[i] ?? 0),               // 강수량 mm
    wind: Math.round(H.wind_speed_10m?.[i] ?? 0),            // km/h
    code: Number(H.weather_code?.[i] ?? 0),                  // WMO 코드
    day: (H.is_day?.[i] ?? 1) === 1,
  }));
  cache = { at: Date.now(), data: { updatedAt: Date.now(), lat: LAT, lon: LON, hours } };
  return cache.data;
}

// 날마다 한 줄 예보(앞으로 7일) — 순번 계산기 날짜 칸에 붙인다(12/19). 시간별과 따로 캐시.
//  반환: { 'YYYY-MM-DD': { code, hi, lo, pop, mm, snow } } — code·pop·mm·snow 는 근무 시간(6~19시) 기준 — 실패하면 던진다(부르는 쪽이 빈 칸으로 둔다).
let dcache = { at: 0, data: null };
export async function getDaily() {
  if (dcache.data && Date.now() - dcache.at < TTL) return dcache.data;
  // ★12/21 사용자 — 하루 중 가장 궂은 한 시간이 하루 전체를 덮었다(새벽 0~3시 눈 1cm → 맑은 낮인데 '눈 98%').
  //  날씨 모양·비눈 확률·양은 근무 시간(6~19시)만 본다. 밤사이(전날 20시~6시) 눈이 3cm 넘게 쌓이면 그날도 눈 날로 둔다.
  //  기온(hi·lo)은 하루 전체 그대로(아침 한파 판단). 시간별이 없는 날은 예전처럼 하루치로.
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}`
    + `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,snowfall_sum`
    + `&hourly=weather_code,precipitation_probability,precipitation,snowfall`
    + `&timezone=${encodeURIComponent(TZ)}&forecast_days=8&past_days=1`;
  const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error('weather daily ' + r.status);
  const J = await r.json();
  const D = J.daily || {}, H = J.hourly || {};
  const r1 = (v) => Math.round(v * 10) / 10;
  const byDay = {};   // 'YYYY-MM-DD' → { work:[i...], night:[i...] }  night = 그날 0~5시 + 전날 20~23시
  (H.time || []).forEach((t, i) => {
    const day = t.slice(0, 10), h = Number(t.slice(11, 13));
    if (h >= 6 && h < 20) (byDay[day] ||= { work: [], night: [] }).work.push(i);
    else if (h < 6) (byDay[day] ||= { work: [], night: [] }).night.push(i);
    else {
      const nx = new Date(Date.parse(day + 'T12:00:00Z') + 864e5).toISOString().slice(0, 10);
      (byDay[nx] ||= { work: [], night: [] }).night.push(i);
    }
  });
  const num = (a, i) => Number(a?.[i] ?? 0) || 0;
  const out = {};
  (D.time || []).forEach((t, i) => {
    if (i === 0) return;   // past_days=1 로 붙은 어제 — 밤 시간만 빌려 쓴다
    const base = { code: Number(D.weather_code?.[i] ?? 0), hi: Math.round(D.temperature_2m_max?.[i] ?? 0),
      lo: Math.round(D.temperature_2m_min?.[i] ?? 0), pop: Math.round(D.precipitation_probability_max?.[i] ?? 0),
      mm: r1(D.precipitation_sum?.[i] ?? 0), snow: r1(D.snowfall_sum?.[i] ?? 0) };
    const g = byDay[t];
    if (!g || g.work.length < 10) { out[t] = base; return; }
    let code = 0, pop = 0, mm = 0, snow = 0;
    for (const j of g.work) {
      code = Math.max(code, num(H.weather_code, j)); pop = Math.max(pop, num(H.precipitation_probability, j));
      mm += num(H.precipitation, j); snow += num(H.snowfall, j);
    }
    let nSnow = 0, nCode = 0, nPop = 0;
    for (const j of g.night) {
      nSnow += num(H.snowfall, j);
      const c = num(H.weather_code, j);
      if ((c >= 71 && c <= 77) || c === 85 || c === 86) { nCode = Math.max(nCode, c); nPop = Math.max(nPop, num(H.precipitation_probability, j)); }
    }
    if (nSnow >= 3 && nCode) { code = Math.max(code, nCode); pop = Math.max(pop, nPop); snow += nSnow; }
    out[t] = { ...base, code, pop: Math.round(pop), mm: r1(mm), snow: r1(snow) };
  });
  dcache = { at: Date.now(), data: out };
  return out;
}

// 특정 날짜의 [startH, endH] 구간 시간별 예보. 너무 길면 균등 샘플(최대 max개).
export function windowFor(wx, date, startH, endH, max = 8) {
  const rows = (wx.hours || []).filter((h) => h.date === date && h.hour >= startH && h.hour <= endH);
  if (rows.length <= max) return rows;
  const step = Math.ceil(rows.length / max);
  const out = rows.filter((_, i) => i % step === 0);
  if (out[out.length - 1] !== rows[rows.length - 1]) out.push(rows[rows.length - 1]); // 끝 시각은 항상 포함
  return out;
}

// 구간 요약(우산 판단용). rows는 샘플 전 '전체' 구간을 넘기는 게 정확.
export function summarize(rows) {
  if (!rows || !rows.length) return { text: '예보 정보가 아직 없어요.', rain: false };
  const temps = rows.map((r) => r.temp);
  const hi = Math.max(...temps), lo = Math.min(...temps);
  const maxPop = Math.max(...rows.map((r) => r.pop));
  const maxWind = Math.max(...rows.map((r) => r.wind));
  const rainRow = rows.find((r) => r.pop >= 60 || r.precip >= 0.5);
  let text;
  if (rainRow) text = `${rainRow.hour}시경 비 예상 (강수확률 ${maxPop}%) — 우산 챙기세요 ☔`;
  else if (maxPop >= 30) text = `한때 비 가능성 ${maxPop}% · 기온 ${lo}~${hi}°`;
  else text = `대체로 맑음 · 기온 ${lo}~${hi}°`;
  if (maxWind >= 25) text += ` · 바람 강함(${maxWind}km/h)`;
  return { text, hi, lo, maxPop, maxWind, rain: !!rainRow };
}
