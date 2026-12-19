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
const HOLI = new Set(('20240101 20240209 20240210 20240211 20240212 20240301 20240410 20240505 20240506 20240515 20240606 20240815 '
  + '20240916 20240917 20240918 20241001 20241003 20241009 20241225 '
  + '20250101 20250127 20250128 20250129 20250130 20250301 20250303 20250505 20250506 20250603 20250606 20250815 '
  + '20251003 20251005 20251006 20251007 20251008 20251009 20251225 '
  + '20260101 20260216 20260217 20260218 20260301 20260302 20260505 20260524 20260525 20260603 20260606 20260815 20260817 '
  + '20260924 20260925 20260926 20261003 20261005 20261009 20261225 '
  + '20270101 20270206 20270207 20270208 20270209 20270301 20270505 20270513 20270606 20270815 20270816 '
  + '20270914 20270915 20270916 20271003 20271004 20271009 20271011 20271225 20271227').split(' '));
const isWeekend = (ymd) => { const w = wdOf(ymd); return w === 0 || w === 6 || HOLI.has(ymd); };
const label = (ymd) => `${+ymd.slice(4, 6)}/${+ymd.slice(6, 8)}(${WD[wdOf(ymd)]})`;
const teamsOf = (v) => (v && (v.f != null ? v.f : v.b != null ? v.b : null));
const q = (arr, p) => { const b = arr.slice().sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(p * b.length))]; };

// ymd(YYYYMMDD) 기준 — 작년·재작년 같은 요일(364·728일 전) + 지난 해들 이 무렵(±7일) 같은 평일/주말 평균
export function pastYears(ymd) {
  const D = days(); if (!ymd || !Object.keys(D).length) return null;
  const y0 = +ymd.slice(0, 4), we = isWeekend(ymd);
  const same = [];
  for (const k of [1, 2]) {
    // 날짜가 박힌 공휴일(12/25·1/1·3/1…)은 그해 같은 날짜와, 나머지는 같은 요일(364일 전)과 맞댄다
    const fixed = `${y0 - k}${ymd.slice(4)}`;
    const p = HOLI.has(ymd) && HOLI.has(fixed) ? fixed : ymdOf(msOf(ymd) - k * 364 * 86400e3), t = teamsOf(D[p]);
    same.push({ ago: k, ymd: p, label: label(p), teams: t, rain: D[p] && D[p].r != null ? D[p].r : null });
  }
  const near = [], years = new Set();
  for (const k of [1, 2]) {
    const c = msOf(ymd) - k * 364 * 86400e3;
    for (let i = -7; i <= 7; i++) {
      const p = ymdOf(c + i * 86400e3); if (+p.slice(0, 4) >= y0) continue;
      if (isWeekend(p) !== we) continue;
      const t = teamsOf(D[p]); if (t == null) continue;
      near.push(t); years.add(p.slice(0, 4));
    }
  }
  const avg = near.length >= 3 ? { n: near.length, mean: Math.round(near.reduce((a, b) => a + b, 0) / near.length),
    lo: q(near, 0.25), hi: q(near, 0.75), kind: we ? (HOLI.has(ymd) && wdOf(ymd) % 6 ? '주말·공휴일' : '주말') : '평일', years: [...years].sort() } : null;
  if (!avg && same.every((s) => s.teams == null)) return null;
  return { same, avg };
}
