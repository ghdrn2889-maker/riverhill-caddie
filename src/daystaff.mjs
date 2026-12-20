// ══ 그날 사람 기록 — 휴무·배지(조출·후출…) 인원을 날마다 한 줄씩 쌓는다(12/18 사용자 "둘 다 진행해") ══
//  왜: 순번 계산기가 앞날을 셀 때 "줄에 있는 사람은 다 나온다"고 봤다. 실제로는 경기과가 날마다
//   몇 명씩 휴무를 빼 주고(앞사람이 쉬면 내 차례가 당겨진다), 조출·후출 같은 배지로 팀을 먼저 먹인다.
//   정답은 못 맞혀도 "하루 몇 명쯤"은 지난 날들로 어림할 수 있다 — 그 재료를 모은다.
//  ★board-headcount.json(배치표 오른쪽 아래 총원·가용·제외 상자)은 60일만 남기고 지운다.
//   그래서 여기 따로, 오래(2년치) 남긴다. 작년·재작년 자료가 들어오면 같은 꼴로 붙인다.
//  ★참고용 어림 재료다. 근무 기록·수입·알림·배치표 판정에는 안 쓴다.
import { loadJSON, saveJSON } from './store.mjs';
import { buildBoardsView } from './boardsview.mjs';
import { readCell } from './forecast.mjs';
import { winterOffRates } from './teamhist.mjs';

const FILE = 'day-staff.json';
const KEEP = 800;
const KST = 9 * 3600e3;
const OFF_RE = /휴무|휴가|병가|연차|월차|반차|격리/;
const ymdOf = (iso) => String(iso || '').replace(/-/g, '');
const dayStart = (ymd) => Date.parse(`${ymd.slice(0, 4)}-${ymd.slice(4, 6)}-${ymd.slice(6, 8)}T00:00:00+09:00`);
export const wkType = (ymd) => { const d = new Date(dayStart(ymd) + KST).getUTCDay(); return (d === 0 || d === 6) ? '주말' : '평일'; };

function boardMemory(iso) {
  try {
    const j = loadJSON('board-incremental.json', null); const e = Array.isArray(j) ? j[0] : j;
    const m = e && String(e.dateLabel || '').match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/);
    if (!m || `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` !== iso) return null;
    return e;
  } catch { return null; }
}

// 지금 걸려 있는 본배치표를 그날 기록으로 적는다. 같은 날은 바뀐 것만 덮는다(당일 고침도 따라간다).
export function recordDayStaff({ labelToISO = () => '', now = Date.now() } = {}) {
  const views = buildBoardsView({ labelToISO });
  const iso = views.map((v) => v.targetISO).filter(Boolean).sort().pop() || '';
  if (!iso) return false;
  const ymd = ymdOf(iso);
  const parts = {};
  for (const v of views) {
    if (v.targetISO !== iso) continue;
    const badges = {};
    let tagged = 0;
    for (const c of v.roster) {
      const r = readCell(c);
      if (!r.tag || /^[123]부$/.test(r.tag)) continue;
      badges[r.tag] = (badges[r.tag] || 0) + 1;
      if (r.tag !== '당번') tagged++;
    }
    parts[v.part] = { rows: v.roster.length, cut: Number(v.cut) || 0, teams: Number(v.teamCount) || 0, tagged, badges };
  }
  if (!Object.keys(parts).length) return false;
  const e = boardMemory(iso);
  const off = {};
  if (e && Array.isArray(e.offList)) for (const o of e.offList) { if (!o || !o.name) continue; const k = String(o.reason || '휴무'); off[k] = (off[k] || 0) + 1; }
  let hc = null;
  try { const h = (loadJSON('board-headcount.json', {}) || {})[ymd]; if (h) hc = { total: h.total ?? null, available: h.available ?? null, excluded: h.excluded ?? null, breakdown: h.breakdown || {} }; } catch { /* 상자 없으면 빈칸 */ }
  if (!hc && e && e.headcount) hc = { total: e.headcount.total ?? null, available: e.headcount.available ?? null, excluded: e.headcount.excluded ?? null, breakdown: e.headcount.breakdown || {} };
  const rec = { parts, off: e && Array.isArray(e.offList) ? off : null, hc };
  const st = loadJSON(FILE, {}) || {};
  const prev = st[ymd];
  if (prev && JSON.stringify({ parts: prev.parts, off: prev.off, hc: prev.hc }) === JSON.stringify(rec)) return false;
  st[ymd] = { at: now, wk: wkType(ymd), ...rec };
  const keys = Object.keys(st).sort();
  while (keys.length > KEEP) delete st[keys.shift()];
  saveJSON(FILE, st);
  return true;
}

// ── 계산기가 쓰는 어림 ─────────────────────────────────────────────
//  하루 휴무 비율(휴무 인원 ÷ 총원). 휴가·병가는 며칠 이어져 이미 줄에서 빠져 있으니 '휴무'만 센다.
//  날마다 하나씩 — 같은 날 사람들은 같이 흔들린다(바쁜 날은 다 덜 빼 준다).
function dayOffRate(ymd, ds, hcAll) {
  const d = ds[ymd], h = hcAll[ymd];
  const total = (d && d.hc && d.hc.total) || (h && h.total) || 0;
  if (!total || total < 40) return null;
  let n = null;
  if (d && d.off && Object.keys(d.off).length) n = d.off['휴무'] || 0;
  else {
    const b = (d && d.hc && d.hc.breakdown) || (h && h.breakdown) || null;
    // 상자를 잘못 읽은 날(휴무 칸 빔·당번이 수십 명) 은 뺀다
    if (b && b['휴무'] != null && !((b['당번'] || 0) > 3)) n = b['휴무'];
  }
  if (n == null || n <= 0) return null;   // 0은 판독 빈칸일 때가 많다(12/11·12/18) — 쓰지 않는다
  return n / total;
}
const DEFAULT_OFF = 0.12;
export function offRateSamples(ymd) {
  let ds = {}, hcAll = {};
  try { ds = loadJSON(FILE, {}) || {}; } catch { /* 없음 */ }
  try { hcAll = loadJSON('board-headcount.json', {}) || {}; } catch { /* 없음 */ }
  const days = [...new Set([...Object.keys(ds), ...Object.keys(hcAll)])].filter((k) => /^\d{8}$/.test(k) && k < ymd).sort().reverse();
  const wk = wkType(ymd);
  // 겨울 날은 지난 두 겨울 같은 꼴(평일·주말·공휴일) 기록을 쓴다 — 가을 기록(평일 약 15%)은 겨울(약 10%)보다 많이 쉰다
  const W = winterOffRates(ymd);
  if (W) return { rates: W.rates, n: W.rates.length, by: /월/.test(W.kind) ? W.kind : '겨울 ' + W.kind };
  const all = [], same = [];
  for (const k of days) {
    const r = dayOffRate(k, ds, hcAll); if (r == null) continue;
    if (all.length < 120) all.push(r);
    if (wkType(k) === wk && same.length < 60) same.push(r);
  }
  if (same.length >= 5) return { rates: same, n: same.length, by: wk };
  if (all.length >= 5) return { rates: all, n: all.length, by: '전체' };
  return { rates: [DEFAULT_OFF], n: 0, by: '기본값' };
}
//  그 부의 배지 인원(당번 뺌). 같은 요일 꼴로 7일 넘게 쌓이면 그걸 쓰고, 아니면 null(오늘 숫자 ±1로 흔든다).
export function badgeSamples(part, ymd) {
  let ds = {};
  try { ds = loadJSON(FILE, {}) || {}; } catch { return null; }
  const wk = wkType(ymd);
  const xs = Object.keys(ds).filter((k) => k < ymd && ds[k].wk === wk && ds[k].parts && ds[k].parts[part]).sort().reverse().slice(0, 40)
    .map((k) => ds[k].parts[part].tagged);
  return xs.length >= 7 ? xs : null;
}
