// 그날이 어떤 날인가 — 판매에 처음 나온 티오프로 가른다(12/18 사용자).
//  "가장 먼 날의 예약티를 가장 먼저 스캔해서, 고객들이 예약하기 전에 그날 시간대 티오프가 뭐가 있는지,
//   단부제인지 1부 2부 3부인지 확인해야 해."
//  ★가르는 법(사용자):
//   · 오전 6시~9시에 티오프가 있으면 → 1부·2부 날
//   · 오후 4시 이후에 티오프가 있으면 → 3부 개장
//   · 첫 티오프가 오전 9시 30분 이후면 → 단부제
//  ★한 번이라도 판매중으로 본 시각은 다 모아 둔다(카카오·티스캐너 합쳐서). 팔려서 사라져도 그날 틀이었던 건 변하지 않는다.
//   그래서 먼 날부터, 예약이 차기 전에 봐 둬야 한다 — 아침 칸이 먼저 다 팔린 뒤에 처음 보면 단부제로 잘못 본다.
//  파일: data/day-kind.json { 'YYYYMMDD': { kind, p3, first, last, times:[…], src:{이름: 처음 본 때}, firstAt, at } }
import { loadJSON, saveJSON } from './store.mjs';

const FILE = 'day-kind.json';
const KEEP = 70;
const toMin = (hhmm) => { const m = String(hhmm || '').match(/(\d{1,2}):(\d{2})/); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
const hm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

// 순수 판정 — 시각 목록(분)만 보고 가른다. 파일 없이 시험할 수 있게 뺐다.
export function judgeDay(mins) {
  const a = [...new Set(mins.filter((x) => Number.isFinite(x)))].sort((x, y) => x - y);
  if (!a.length) return { kind: '', p3: false, first: '', last: '' };
  const morning = a.some((m) => m >= 6 * 60 && m <= 9 * 60);
  const p3 = a.some((m) => m >= 16 * 60);
  let kind = '';
  if (morning) kind = '두부';                       // 1부·2부
  else if (a[0] >= 9 * 60 + 30) kind = '단부제';
  else kind = '모름';                               // 9시~9시 30분 사이에 처음 칸이 있는 날 — 규칙 밖, 우기지 않는다
  return { kind, p3, first: hm(a[0]), last: hm(a[a.length - 1]) };
}

export function dayKind(date) {
  const d = String(date || '').replace(/\D/g, '').slice(0, 8);
  const all = loadJSON(FILE, {}) || {};
  return all[d] || null;
}
export const loadDayKinds = () => loadJSON(FILE, {}) || {};

// 판매중 목록을 볼 때마다 부른다. 새 시각이 보였을 때만 파일을 고친다.
export function recordDayKind(date, open, source = '') {
  const d = String(date || '').replace(/\D/g, '').slice(0, 8);
  if (d.length !== 8 || !Array.isArray(open) || !open.length) return null;
  const all = loadJSON(FILE, {}) || {};
  const cur = all[d] || { times: [], src: {}, firstAt: Date.now() };
  const set = new Set(cur.times || []);
  let grew = false;
  for (const o of open) { const m = o && o.mins != null ? o.mins : toMin(o && o.time); if (m == null) continue; const t = hm(m); if (!set.has(t)) { set.add(t); grew = true; } }
  const isNewSrc = source && !(cur.src || {})[source];
  if (!grew && !isNewSrc) return cur;
  const times = [...set].sort();
  const j = judgeDay(times.map(toMin));
  const was = cur.kind || '';
  const next = { ...cur, ...j, times, src: { ...(cur.src || {}), ...(isNewSrc ? { [source]: Date.now() } : {}) }, at: Date.now() };
  all[d] = next;
  const ks = Object.keys(all).sort(); while (ks.length > KEEP) delete all[ks.shift()];
  saveJSON(FILE, all);
  if (!was) console.log(`·  [그날 틀] ${d} 처음 봄(${source}) — ${label(next)} · 첫 ${next.first} 끝 ${next.last}`);
  else if (was !== next.kind || !!cur.p3 !== next.p3) console.warn(`⚠️ [그날 틀] ${d} 바뀜 ${label(cur)} → ${label(next)} (${source}, 새로 본 시각 있음)`);
  return next;
}
export function label(k) {
  if (!k || !k.kind) return '모름';
  const base = k.kind === '두부' ? '1·2부' : k.kind;
  return k.p3 ? `${base} + 3부` : base;
}
