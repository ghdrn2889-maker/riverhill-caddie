// 단부제인 날 — { 'YYYY-MM-DD': '2' } (그날 유일한 부). 앱이 그날을 'N부' 대신 '단부제'라고 부르게 한다(12/14 사용자 지적).
//  · 단부제 배치표(부 띠 하나 + 근무표)를 처리할 때 적는다.
//  · 같은 날 부가 둘 이상 실린 배치표가 오면 단부제가 아니게 된 것 → 지운다.
//  파일: data/danbu-days.json. 60일만 남긴다.
import { loadJSON, saveJSON } from './store.mjs';

const FILE = 'danbu-days.json';
const KEEP = 60;
const isISO = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));

export function danbuPartOn(iso) {
  if (!isISO(iso)) return '';
  const all = loadJSON(FILE, {}) || {};
  return String(all[iso] || '');
}

export function markDanbuDay(iso, part) {
  if (!isISO(iso) || !['1', '2', '3'].includes(String(part))) return;
  const all = loadJSON(FILE, {}) || {};
  if (all[iso] === String(part)) return;
  all[iso] = String(part);
  const ks = Object.keys(all).sort(); while (ks.length > KEEP) delete all[ks.shift()];
  saveJSON(FILE, all);
  console.log(`·  [단부제] ${iso} 단부제 날로 표시(${part}부 시간대) — 앱에 '단부제'로 보임`);
}

export function clearDanbuDay(iso) {
  if (!isISO(iso)) return;
  const all = loadJSON(FILE, {}) || {};
  if (!(iso in all)) return;
  delete all[iso];
  saveJSON(FILE, all);
  console.log(`·  [단부제] ${iso} 단부제 표시 걷음 — 부가 둘 이상 실린 배치표가 옴`);
}
