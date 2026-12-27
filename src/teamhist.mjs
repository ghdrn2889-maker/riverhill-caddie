// 지난 해들의 하루 팀 수(사용자가 준 엑셀 → src/team-history.json) — 순번 계산기의 '작년 이맘때' 참고 줄.
//  ★참고만: 하루 전체 팀 수라 부별 근무선·줄 어림에는 안 넣는다. 우리 기록(본배치·예약)이 늘 먼저다.
//  빈 날은 '모름'(0팀 아님). 당일 공지로 고친 수(f)가 있으면 그걸, 없으면 배치표 수(b).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'team-history.json');
let _days = null;
function days() {
  if (_days) return _days;
  try { _days = JSON.parse(fs.readFileSync(FILE, 'utf8')).days || {}; } catch { _days = {}; }
  return _days;
}
const KST = 9 * 3600e3;
const msOf = (ymd) => Date.parse(`${ymd.slice(0, 4)}-${ymd.slice(4, 6)}-${ymd.slice(6, 8)}T12:00:00+09:00`);
const ymdOf = (ms) => new Date(ms + KST).toISOString().slice(0, 10).replace(/-/g, '');
const WD = ['일', '월', '화', '수', '목', '금', '토'];
const wdOf = (ymd) => new Date(msOf(ymd) + KST).getUTCDay();
// 공휴일은 주말처럼 붐빈다(12/25 같은 날을 평일 평균으로 보면 반토막) — 대체·임시 공휴일 포함
//  노동절(5/1)·제헌절(7/17)은 2026년부터 공휴일(공휴일법 개정). 2027 노동절 대체(5/3)는 인사처 자료 기준 — 고시 확인 필요.
const HOLI = new Set(('20240101 20240209 20240210 20240211 20240212 20240301 20240410 20240505 20240506 20240515 20240606 20240815 '
  + '20240916 20240917 20240918 20241001 20241003 20241009 20241225 '
  + '20250101 20250127 20250128 20250129 20250130 20250301 20250303 20250505 20250506 20250603 20250606 20250815 '
  + '20251003 20251005 20251006 20251007 20251008 20251009 20251225 '
  + '20260101 20260216 20260217 20260218 20260301 20260302 20260501 20260505 20260524 20260525 20260603 20260606 20260717 20260815 20260817 '
  + '20260924 20260925 20260926 20261003 20261005 20261009 20261225 '
  + '20270101 20270206 20270207 20270208 20270209 20270301 20270501 20270503 20270505 20270513 20270606 20270717 20270719 20270815 20270816 '
  + '20270914 20270915 20270916 20271003 20271004 20271009 20271011 20271225 20271227 '
  + '20280101 20280125 20280126 20280127 20280301 20280412 20280501 20280502 20280505 20280606 20280717 20280815 '
  + '20281002 20281003 20281004 20281005 20281009 20281225').split(' '));
const isWeekend = (ymd) => { const w = wdOf(ymd); return w === 0 || w === 6 || HOLI.has(ymd); };
export const isHoliday = (ymd) => HOLI.has(String(ymd));
// 징검다리 — 공휴일과 주말(또는 공휴일) 사이에 낀 평일. 지난 자료에서 9일 중 7일이 주말만큼 붐볐다(12/20).
//  표본이 적어 주말로 셈하지는 않고, 보통 평일 평균·맞댐에서만 뺀다.
const dayShift = (ymd, n) => ymdOf(msOf(ymd) + n * 86400e3);
const isBridge = (ymd) => { if (isWeekend(ymd)) return false; const a = dayShift(ymd, -1), b = dayShift(ymd, 1);
  return isWeekend(a) && isWeekend(b) && (HOLI.has(a) || HOLI.has(b)); };
const kindOf = (ymd) => (HOLI.has(ymd) ? 'H' : isWeekend(ymd) ? 'W' : isBridge(ymd) ? 'B' : 'D');
const label = (ymd) => `${+ymd.slice(4, 6)}/${+ymd.slice(6, 8)}(${WD[wdOf(ymd)]})`;
const teamsOf = (v) => (v && (v.f != null ? v.f : v.b != null ? v.b : null));
const q = (arr, p) => { const b = arr.slice().sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(p * b.length))]; };

// 본배치(b)와 당일 수정 공지(f)를 둘 다 본 날의 골프장 전체 순변동.
// 추가와 취소가 섞여 있고 공지가 없는 날도 많으므로 당추 확률이나 부별 근무선으로 쓰지 않는다.
const validYmd = (k) => {
  if (!/^\d{8}$/.test(k)) return false;
  const t = msOf(k);
  return Number.isFinite(t) && ymdOf(t) === k;
};
const season = (k) => Math.floor((+k.slice(4, 6) % 12) / 3);
export function dayNetHistory(iso, teams, today, needed = null, data = days()) {
  const validIso = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && validYmd(s.replaceAll('-', ''));
  if (!validIso(iso) || !validIso(today) || !Number.isSafeInteger(teams) || teams < 1 ||
      (needed !== null && (!Number.isSafeInteger(needed) || needed < 1)) ||
      !data || typeof data !== 'object' || Array.isArray(data)) return null;
  const target = iso.replaceAll('-', ''), before = (iso < today ? iso : today).replaceAll('-', '');
  const band = Math.max(5, Math.round(teams * 0.30)), we = isWeekend(target), period = season(target);
  const change = [];
  let total = 0;
  for (const [k, v] of Object.entries(data)) {
    if (k >= before || !v || v.x || !Number.isSafeInteger(v.b) || v.b < 1 || Math.abs(v.b - teams) > band ||
        season(k) !== period || !validYmd(k) || isWeekend(k) !== we || isBridge(k)) continue;
    total++;
    // 누락된 수정 공지를 '변화 없음'으로 채우지 않는다. 실제 0팀 공지는 포함한다.
    if (Number.isSafeInteger(v.f) && v.f >= 0) change.push(v.f - v.b);
  }
  change.sort((a, b) => a - b);
  const n = change.length, quantile = (p) => n >= 5 ? change[Math.min(n - 1, Math.floor(p * n))] : null;
  const median = n < 5 ? null : (change[Math.floor((n - 1) / 2)] + change[Math.floor(n / 2)]) / 2;
  return { total, n, median, lo: quantile(0.25), hi: quantile(0.75),
    min: quantile(0), max: quantile(1), down: change.filter((x) => x < 0).length,
    atLeast: needed === null ? null : change.filter((x) => x >= needed).length,
    more: change.filter((x) => x >= 2).length, band };
}

// ymd(YYYYMMDD) 기준 — 작년·재작년 같은 요일(364·728일 전) + 지난 해들 이 무렵(±7일) 같은 평일/주말 평균
export function pastYears(ymd) {
  const D = days(); if (!ymd || !Object.keys(D).length) return null;
  const y0 = +ymd.slice(0, 4), we = isWeekend(ymd);
  const same = [];
  for (const k of [1, 2]) {
    // 날짜가 박힌 공휴일(12/25·1/1·3/1…)은 그해 같은 날짜와, 나머지는 같은 요일(364일 전)과 맞댄다
    const fixed = `${y0 - k}${ymd.slice(4)}`;
    let p = HOLI.has(ymd) && HOLI.has(fixed) ? fixed : ymdOf(msOf(ymd) - k * 364 * 86400e3);
    // 한쪽만 공휴일·징검다리면(12/23 보통 평일 ↔ 재작년 12/25 성탄절) 앞뒤 주 같은 요일 중 같은 모양 날로 바꾼다
    if (!(HOLI.has(ymd) && p === fixed) && kindOf(p) !== kindOf(ymd)) {
      const cs = [-7, 7, -14, 14].map((w) => dayShift(p, w)).filter((c) => kindOf(c) === kindOf(ymd) && c < ymd);
      if (cs.length) p = cs.find((c) => teamsOf(D[c]) != null) || cs[0];   // 기록 있는 날 먼저
    }
    const t = teamsOf(D[p]);
    same.push({ ago: k, ymd: p, label: label(p), teams: t, rain: D[p] && D[p].r != null ? D[p].r : null, closed: !!(D[p] && D[p].x === '전체 휴장') });
  }
  const near = [], years = new Set();
  for (const k of [1, 2]) {
    const c = msOf(ymd) - k * 364 * 86400e3;
    for (let i = -7; i <= 7; i++) {
      const p = ymdOf(c + i * 86400e3); if (+p.slice(0, 4) >= y0) continue;
      if (isWeekend(p) !== we) continue;
      if (!we && isBridge(p) && !isBridge(ymd)) continue;   // 보통 평일 평균에 징검다리 안 섞음
      const t = teamsOf(D[p]); if (t == null) continue;
      near.push(t); years.add(p.slice(0, 4));
    }
  }
  const avg = near.length >= 3 ? { n: near.length, mean: Math.round(near.reduce((a, b) => a + b, 0) / near.length),
    lo: q(near, 0.25), hi: q(near, 0.75), kind: we ? (HOLI.has(ymd) && wdOf(ymd) % 6 ? '주말·공휴일' : '주말') : '평일', years: [...years].sort() } : null;
  if (!avg && same.every((s) => s.teams == null)) return null;
  return { same, avg };
}

// 지난 두 겨울(2024.12~2025.2, 2025.12~2026.2) 배치표 팀 수 — 12/20 사용자 조사(카페 배치표, 미확인·원문 충돌 날 뺌).
//  [보통(중앙값), 아래 1/4, 위 1/4, 표본 일수]. 예약 흐름이 없는 그날 결과뿐이라 계산에는 안 넣고, 먼 날(5일 뒤~) 참고값으로만 보여 준다.
const WREF = {
  danbu: { 1: [10, 7, 14, 12], 2: [12, 10, 13, 12], 3: [10, 6, 19, 12], 4: [26, 15, 42, 11], 5: [26, 12, 44, 16], we: [22, 16, 37, 26], holi: [19, 17, 30, 7] },
  two: { wd: { 1: [6, 3, 12, 29], 2: [28, 19, 33, 29] }, we: { 1: [16, 12, 20, 21], 2: [44, 37, 45, 21] } },
};
// 겨울(12~2월) 하루 휴무 비율 — 지난 두 겨울 근무표 휴무 표기 수/총원(src/winter-off.json, 12/20 조사).
//  ★팀 수와는 따로 논다(상관 0.09): 경기과는 팀이 적다고 더 쉬게 하지 않았다. 평일 12월 12%·1~2월 8%, 주말 13%, 공휴일 24%.
const WOFF_FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'winter-off.json');
let _woff = null;
export function winterOffRates(ymd) {
  const m = +ymd.slice(4, 6); if (!(m === 12 || m <= 2)) return null;
  if (!_woff) { try { _woff = JSON.parse(fs.readFileSync(WOFF_FILE, 'utf8')); } catch { _woff = {}; } }
  const wd = wdOf(ymd), kind = HOLI.has(ymd) ? '공휴일' : (wd === 0 || wd === 6) ? '주말' : '평일';
  // 1~2월은 동계휴가·확정휴무 제한 기간이라 평일 휴무가 12월보다 적다(약 8% 대 12%). 그 달 묶음이 8일 안 되면 겨울 전체.
  const per = m === 12 ? '12' : '1-2', own = (_woff[per] || {})[kind] || [];
  const rates = own.length >= 8 ? own : [...((_woff['12'] || {})[kind] || []), ...((_woff['1-2'] || {})[kind] || [])].sort((x, y) => x - y);
  return rates.length >= 5 ? { rates, kind: (own.length >= 8 ? (m === 12 ? '12월 ' : '1~2월 ') : '') + kind } : null;
}
// 동계휴가 신청 글(카페 '동계휴가 신청란') 날짜별 겹치는 건수 — 이름 없음(src/winter-leave.json, 12/20 사용자 조사).
//  초과 공지·확정 명단이 따로 없어 신청이 곧 확정. 모르는 날은 0.
const WLV_FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'winter-leave.json');
let _wlv = null;
export function winterLeave(ymd) {
  if (!_wlv) { try { _wlv = JSON.parse(fs.readFileSync(WLV_FILE, 'utf8')).days || {}; } catch { _wlv = {}; } }
  return _wlv[ymd] || 0;
}
export function winterRef(ymd, danbu) {
  const m = +String(ymd).slice(4, 6); if (!(m === 12 || m <= 2)) return null;
  const wd = wdOf(ymd), we = wd === 0 || wd === 6, holi = HOLI.has(ymd) && !we;
  const pack = (r) => ({ mid: r[0], lo: r[1], hi: r[2], n: r[3] });
  if (danbu) return { kind: holi ? '공휴일' : we ? '주말' : WD[wd] + '요일', parts: { 2: pack(holi ? WREF.danbu.holi : we ? WREF.danbu.we : WREF.danbu[wd]) } };
  const g = we || holi ? WREF.two.we : WREF.two.wd;   // 1·2부 공휴일은 표본 2일뿐 — 주말과 같이 본다
  return { kind: we || holi ? (holi ? '공휴일' : '주말') : '평일', parts: { 1: pack(g[1]), 2: pack(g[2]) } };
}

// 날씨 영향 카드(12/20 사용자) — 비 온 양·추위 칸마다 지난 기록에서:
//  pct  = 앞뒤 10일 같은 평일/주말(비 5mm 넘는 날 뺀) 중앙값 대비 그날 팀 수(%) — 화면이 그날 예상 팀에 곱해 '취소될 팀'으로
//  sd   = 배치표 뒤 당일 공지로 바뀐 날(f) 중 줄어든 날·평균 변동
//  days/closed = 그 칸 날씨였던 날 중 부 휴장·경기 중단(x) 날
//  참고만 — 계산(forecast.mjs wxFactor)에는 안 넣는다.
let _wxh = null;
const med = (a) => { const b = a.slice().sort((x, y) => x - y); const n = b.length; return n ? (n % 2 ? b[(n - 1) / 2] : (b[n / 2 - 1] + b[n / 2]) / 2) : null; };
export function wxHistory() {
  if (_wxh) return _wxh;
  const D = days(), keys = Object.keys(D).sort(), all = [];
  for (const k of keys) {
    const v = D[k], t = teamsOf(v);
    let base = null;
    if (t) {
      const near = [];
      for (let i = -10; i <= 10; i++) { if (!i) continue; const p = ymdOf(msOf(k) + i * 86400e3), u = D[p], tt = teamsOf(u);
        if (!tt || isWeekend(p) !== isWeekend(k) || (u.r || 0) >= 5) continue; near.push(tt); }
      if (near.length >= 4) base = med(near);
    }
    all.push({ k, t, base, r: v.r, lo: v.lo, m: +k.slice(4, 6), b: v.b, f: v.f, x: v.x || '' });
  }
  const win = (x) => x.m >= 11 || x.m <= 2, dry = (x) => !(x.r >= 5);
  const grp = (label, key, f) => {
    const g = all.filter(f), pr = g.filter((x) => x.t && x.base), sd = g.filter((x) => x.f != null && x.b != null).map((x) => x.f - x.b);
    // cp = 닫힌 부별 횟수(12/20 조사 엑셀 — '1·3부 휴장'이면 1부·3부 한 번씩, 산불처럼 부가 없으면 안 센다)
    const cp = {}; for (const x of g) { const m = String(x.x).match(/^([\d·]+)부/); if (m) for (const p of m[1].split('·')) cp[p] = (cp[p] || 0) + 1; }
    return { label, key, days: g.length, closed: g.filter((x) => x.x).length, cp,
      n: pr.length, pct: pr.length >= 3 ? Math.round(med(pr.map((x) => x.t / x.base)) * 100) : null,
      sd: sd.length ? { n: sd.length, down: sd.filter((x) => x < 0).length, mean: Math.round(sd.reduce((a, b) => a + b, 0) / sd.length) } : null };
  };
  const rain = [grp('5mm 미만', 'r0', (x) => x.r > 0 && x.r < 5), grp('5~15mm', 'r5', (x) => x.r >= 5 && x.r < 15), grp('15mm 이상', 'r15', (x) => x.r >= 15)];
  const cold = [grp('영하 5도 위', 'c0', (x) => win(x) && dry(x) && x.lo != null && x.lo > -5), grp('영하 5~10도', 'c5', (x) => win(x) && dry(x) && x.lo <= -5 && x.lo > -10),
    grp('영하 10도 아래', 'c10', (x) => win(x) && dry(x) && x.lo != null && x.lo <= -10)];
  const wet = grp('비 5mm 이상', 'r5+', (x) => x.r >= 5);   // 당일 변동은 날이 적어 5mm 넘는 날을 한데 본다
  _wxh = { from: keys[0] || '', rain, cold, wet };
  return _wxh;
}
