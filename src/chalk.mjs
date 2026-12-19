// ★칠판 v2 — 하루 한 장, 1·2·3부 전부(2026-12-19 시작). 지금은 '그림자' 단계다.
//
//  목표: 그날 배치표의 단일 진실원. 하루 파일 하나(data/chalk/YYYY-MM-DD.json)에
//   ① log  — 그날 배치표가 바뀐 순간들을 시각순으로(판독·교정·대바·당추… 무엇이 바꿨든)
//   ② parts — 지금 이 순간의 1·2·3부 배치표(읽는 쪽이 보는 모양 그대로)
//   를 둔다. 예전 칠판(dayboard-*.json)은 3부만이었고 3부가 쉬는 겨울엔 11/22에 멈췄다.
//
//  단계(되돌리기 쉬운 순서로):
//   1) 그림자(지금): 기존 저장소(board-parts-store·lastboard)를 1분마다 읽어 바뀐 것만 칠판에 옮겨 적는다.
//      ★읽기만 한다 — 기존 저장소·회원 카드·알림·화면 어디에도 쓰지 않는다. 끄기: .env CHALK_SHADOW=0
//   2) 대조: 칠판과 기존 저장소가 며칠 내내 똑같은지 모니터로 본다(chalkCompare).
//   3) 읽기 전환: 화면들이 칠판을 읽게(partboard 한 곳) — 스위치 CHALK_READ, 끄면 바로 옛 길.
//   4) 쓰기 전환: 쓰는 곳을 하나씩 칠판 먼저 쓰게. 기존 저장소는 칠판에서 파생해 계속 써 둔다(되돌리기 대비).
//  되돌리기: 1단계는 CHALK_SHADOW=0 또는 이 파일 호출 한 줄 빼기. 전체 기준점 = 깃 태그 pre-chalk-2026-12-19.
import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR } from './store.mjs';
import { readParts } from './partboard.mjs';

const DIR = path.join(DATA_DIR, 'chalk');
// 칠판에 남길 칸 — 읽는 쪽이 쓰는 배치표 내용만(글 원문·그림 주소처럼 큰 덧붙이는 뺀다)
const KEEP = ['roster', 'teeGrid', 'teeTimes', 'teamCount', 'cutoffPosition', 'cutLine', 'cut', 'cutoffName',
  'internTees', 'internCount', 'crewDuty', 'rosterReliable', 'uncertain', 'swaps', 'dateLabel', 'targetISO',
  'articleId', 'partArticleId', 'adminCorrected', 'boardAt', 'subject'];
const isoOk = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
const fileOf = (iso) => path.join(DIR, `${iso}.json`);

function pick(b) { const o = {}; for (const k of KEEP) if (b[k] !== undefined) o[k] = b[k]; return o; }
const sigOf = (o) => JSON.stringify(o);

export function loadChalk(iso) {
  if (!isoOk(iso)) return null;
  try { return JSON.parse(fs.readFileSync(fileOf(iso), 'utf8')); } catch { return null; }
}
function saveChalk(iso, obj) {
  fs.mkdirSync(DIR, { recursive: true });
  const t = `${fileOf(iso)}.tmp-${process.pid}-${(saveChalk._n = (saveChalk._n || 0) + 1)}`;
  try { fs.writeFileSync(t, JSON.stringify(obj)); fs.renameSync(t, fileOf(iso)); }
  catch (e) { try { if (fs.existsSync(t)) fs.unlinkSync(t); } catch { /* noop */ } throw e; }
}
export function listChalk() {
  try { return fs.readdirSync(DIR).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).map((f) => f.slice(0, 10)).sort(); } catch { return []; }
}

// 무엇이 바꿨나 — 어림(그림자 단계라 기존 저장소의 흔적으로만 본다)
function kindOf(prev, cur) {
  if (!prev) return 'first';
  if (String(prev.articleId) !== String(cur.articleId) || String(prev.partArticleId) !== String(cur.partArticleId)) return 'read';
  const pa = prev.adminCorrected && prev.adminCorrected.at, ca = cur.adminCorrected && cur.adminCorrected.at;
  if (ca && ca !== pa) return 'admin';
  if (sigOf(prev.roster) !== sigOf(cur.roster)) return 'roster';
  if (sigOf(prev.teeGrid) !== sigOf(cur.teeGrid)) return 'tee';
  if (prev.cutLine !== cur.cutLine || prev.cutoffPosition !== cur.cutoffPosition || prev.teamCount !== cur.teamCount) return 'cut';
  return 'change';
}

// 1단계: 기존 저장소 → 칠판(바뀐 부만). 돌려주는 값 = 새로 적은 줄 수.
export function chalkSync({ now = Date.now(), parts = null } = {}) {
  if (process.env.CHALK_SHADOW === '0') return 0;
  const all = parts || readParts();
  const byDay = {};
  for (const [p, b] of Object.entries(all)) {
    if (!b || !isoOk(b.targetISO) || !Array.isArray(b.roster)) continue;
    (byDay[b.targetISO] || (byDay[b.targetISO] = [])).push([p, pick(b)]);
  }
  let n = 0;
  for (const [iso, list] of Object.entries(byDay)) {
    const f = loadChalk(iso) || { iso, v: 1, createdAt: now, log: [], parts: {} };
    let dirty = false;
    for (const [p, cur] of list) {
      const prev = f.parts[p] || null;
      if (prev && sigOf(prev) === sigOf(cur)) continue;
      f.log.push({ at: now, seq: f.log.length + 1, part: p, kind: kindOf(prev, cur), source: 'shadow', board: cur });
      f.parts[p] = cur; dirty = true; n++;
    }
    if (dirty) { f.updatedAt = now; saveChalk(iso, f); }
  }
  return n;
}

// 2단계 대조: 지금 기존 저장소와 칠판이 같은가(부마다). 다르면 어느 칸이 다른지.
export function chalkCompare({ parts = null } = {}) {
  const all = parts || readParts();
  const out = [];
  for (const [p, b] of Object.entries(all)) {
    if (!b || !isoOk(b.targetISO)) continue;
    const c = loadChalk(b.targetISO), cur = pick(b), ch = c && c.parts && c.parts[p];
    const diffs = ch ? KEEP.filter((k) => sigOf(cur[k]) !== sigOf(ch[k])) : ['(칠판에 없음)'];
    out.push({ part: p, iso: b.targetISO, same: !diffs.length, diffs, events: c ? c.log.filter((e) => e.part === p).length : 0 });
  }
  return out;
}

// 칠판 한 장을 처음부터 다시 쌓아 본다 — log 의 마지막 판이 parts 와 같아야 한다(칠판 자체가 깨지지 않았나 검사).
export function chalkReplay(iso) {
  const c = loadChalk(iso); if (!c) return null;
  const parts = {};
  for (const e of [...c.log].sort((a, b) => a.at - b.at || a.seq - b.seq)) parts[e.part] = e.board;
  const bad = Object.keys({ ...parts, ...c.parts }).filter((p) => sigOf(parts[p]) !== sigOf(c.parts[p]));
  return { iso, events: c.log.length, ok: !bad.length, bad };
}
