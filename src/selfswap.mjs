// 회원이 적은 대바(순번 맞바꿈) — 댓글 없이 캐디끼리 바꾼 자리를 앱에 남긴다(12/14 사용자 결정 '상대 이름까지 적기').
//  · 배치표 정본(lastboard·board-parts-store)은 안 건드린다. 이 파일은 그 위에 얹는 '회원이 적은 것' 한 겹이다.
//  · 한 회원이 그날 그 부에 하나만 가진다(다시 고치면 덮어쓴다). 되돌리면 지운다.
//  · 화면(전체 배치표)은 이걸 배치표 위에 얹어 그린다: 내가 간 자리 = '주인(나)', 내가 떠난 자리 = '주인(상대)',
//    그 밖에 상대·내가 배치표에 남아 있던 자리 = '확인 필요'(누가 섰는지 모르니 단언하지 않는다).
//  파일: data/self-swaps.json  { 'YYYY-MM-DD': { '2': { '<uid>': { name, from, to, partner, partnerId, at } } } }
import { loadJSON, saveJSON } from './store.mjs';

const FILE = 'self-swaps.json';
const KEEP_DAYS = 21;
const isISO = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
export const bareName = (s) => String(s || '').replace(/\([^)]*\)/g, '').replace(/\s/g, '');

export function getSwap(iso, part, uid) {
  if (!isISO(iso)) return null;
  const all = loadJSON(FILE, {}) || {};
  return (all[iso] && all[iso][String(part)] && all[iso][String(part)][String(uid)]) || null;
}

// 화면에 내려보낼 것 — 회원 id 는 뺀다(이름·자리만).
const pub = (e) => ({ name: e.name, from: Number(e.from) || 0, to: Number(e.to) || 0, partner: e.partner || '', admin: !!e.admin, at: e.at || 0 });

export function swapsFor(iso, part) {
  if (!isISO(iso)) return [];
  const all = loadJSON(FILE, {}) || {};
  const d = (all[iso] && all[iso][String(part)]) || {};
  return Object.values(d).sort((a, b) => (a.at || 0) - (b.at || 0)).map(pub);
}

export function swapsOfDay(iso) {
  const out = {};
  for (const p of ['1', '2', '3']) { const l = swapsFor(iso, p); if (l.length) out[p] = l; }
  return out;
}

// e 가 null 이면 지운다.
export function recordSwap(iso, part, uid, e) {
  if (!isISO(iso)) return;
  const all = loadJSON(FILE, {}) || {};
  const p = String(part), u = String(uid);
  if (e) {
    all[iso] = all[iso] || {};
    all[iso][p] = all[iso][p] || {};
    all[iso][p][u] = { ...e, at: Date.now() };
  } else {
    if (!(all[iso] && all[iso][p] && all[iso][p][u])) return;
    delete all[iso][p][u];
    if (!Object.keys(all[iso][p]).length) delete all[iso][p];
    if (!Object.keys(all[iso]).length) delete all[iso];
  }
  const ks = Object.keys(all).sort(); while (ks.length > KEEP_DAYS) delete all[ks.shift()];
  saveJSON(FILE, all);
}
