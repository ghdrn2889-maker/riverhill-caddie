// 회원 카드 정답률 — 매일 "각 회원 화면(카드)이 그날 배치표와 맞았나"를 센다(12/19 사용자 승인).
//  ★읽기만 한다. 화면·알림·배치표 어디에도 쓰지 않는다. 결과는 data/card-score.jsonl 한 줄씩.
//  정답 = 공용 배치표 저장소(board-parts-store, 대바 반영된 A(B) 칸 그대로)에서 그 회원 이름이 선 자리.
//  카드 = 회원 폴더의 today1/2/3.json(홈 화면이 그리는 값).
//  맞음 = 같은 날짜 + 같은 순번 + 근무/스페어 같음 + (근무면) 티오프 같음.
import { loadJSON, appendJSONL, loadUserJSON } from './store.mjs';
import { activeMembers, getProfile } from './users.mjs';
import { readCell } from './forecast.mjs';
import { labelToISO } from './worklog.mjs';
import { withUntil } from './until.mjs';

const CARD_FILE = { '1': 'today1.json', '2': 'today2.json', '3': 'today.json' };
const isoOf = (label) => { try { return labelToISO(String(label || '')) || ''; } catch { return ''; } };
const isWork = (s) => s === 'work' || s === 'assigned' || s === 'your_turn' || s === 'near';

// 그날 배치표에서 이름이 선 자리 — 나오는 사람(괄호 안) 기준, 없으면 -1
function truthFor(part, name, store) {
  const pd0 = store && store.parts && store.parts[part];
  const pd = pd0 && withUntil(pd0, pd0._targetISO || store.targetISO || '', part);
  if (!pd || !Array.isArray(pd.roster)) return null;
  const iso = pd._targetISO || store.targetISO || '';
  const cut = Number(pd.cutoffPosition) || Number(pd.teamCount) || 0;
  const i = pd.roster.findIndex((c) => readCell(c).occ === name);
  if (i < 0) return { iso, pos: 0 };
  const pos = i + 1, t = (pd.teeGrid || []).find((x) => Number(x.pos) === pos);
  return { iso, pos, work: !!cut && pos <= cut, tee: pos <= cut && t ? t.time : '' };
}

export function scoreCards({ now = Date.now(), write = true, store = null } = {}) {
  store = store || loadJSON('board-parts-store.json', null);
  const rows = [];
  for (const m of activeMembers()) {
    const prof = getProfile(m.id) || {};
    const name = String(prof.board_name || '').trim();
    if (!name) continue;
    for (const part of ['1', '2']) {
      const T = truthFor(part, name, store);
      if (!T || !T.iso) continue;
      const card = loadUserJSON(m.id, CARD_FILE[part], null);
      const cIso = card ? isoOf(card.date) : '';
      let why = '';
      if (!T.pos) { if (cIso === T.iso && card && Number(card.myPosition) > 0) why = `배치표에 없는데 카드는 ${card.myPosition}번`; }
      else if (!card || cIso !== T.iso) why = `카드 날짜가 ${cIso || '없음'}(배치표 ${T.iso})`;
      else if (Number(card.myPosition) !== T.pos) why = `순번 카드 ${card.myPosition} · 배치표 ${T.pos}`;
      else if (isWork(card.status) !== T.work) why = `카드 ${isWork(card.status) ? '근무' : '스페어'} · 배치표 ${T.work ? '근무' : '스페어'}`;
      else if (T.work && String(card.teeTime || '') !== T.tee) why = `티오프 카드 ${card.teeTime || '-'} · 배치표 ${T.tee || '-'}`;
      if (!T.pos && !why) continue;   // 그 부에 없고 카드도 조용하면 셀 것이 없다
      rows.push({ uid: m.id, name, part, iso: T.iso, ok: !why, why });
    }
  }
  const ok = rows.filter((r) => r.ok).length;
  const out = { at: now, n: rows.length, ok, pct: rows.length ? Math.round(ok / rows.length * 100) : null, bad: rows.filter((r) => !r.ok) };
  if (write) appendJSONL('card-score.jsonl', out);
  return out;
}
