// 서버 Claude Code(MAX 구독, 이미 로그인)를 '채점자'로 호출 — 부별 크롭을 업스케일해 독립 판독.
//  목적: 로컬 VLM(무료) 판독과 '교차검증'해 자신있는 오독·밀집부 누락을 잡는다(둘 다 틀리면 관리자 플래그).
//  ★사용량 억제: 부별 1회 + '하루 하드캡'(폭주 방지). 캡 초과 시 호출 스킵(VLM 단독으로 폴백).
//  전제: 서버에 `claude`(v2.x) 설치 + OAuth 로그인(ghdrn2889@gmail.com MAX). API 키 아님 = 종량제 과금 없음.
import { spawn } from 'node:child_process';
import { AsyncLocalStorage } from 'node:async_hooks';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadJSON, saveJSON, appendJSONL } from './store.mjs';

const CLAUDE_BIN = process.env.CLAUDE_BIN || 'claude';
const CLAUDE_TIMEOUT_MS = Number(process.env.CLAUDE_TIMEOUT_MS || 240000);
const DAILY_CAP = Number(process.env.CLAUDE_DAILY_CAP || 40);   // 하루 최대 호출(합본 4 + 변동들). 폭주 방지 상한.
const CAP_FILE = 'claude-calls.json';

// ── 하루 하드캡 ─────────────────────────────────────────────
function today() { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }
function callsToday() { const s = loadJSON(CAP_FILE, {}); return s.date === today() ? (s.count || 0) : 0; }
function bumpCalls() {
  const s = loadJSON(CAP_FILE, {});
  const c = s.date === today() ? (s.count || 0) + 1 : 1;
  saveJSON(CAP_FILE, { date: today(), count: c });
  return c;
}
export function claudeBudgetLeft() { return Math.max(0, DAILY_CAP - callsToday()); }

// ── 홀리스틱 판독(감독관) — 한 부(部)의 명단·티오프·컷을 '한 번의 호출로 함께' 판독 ─────────────
//  기존 크롭-파이프라인은 명단(순번+이름)과 티오프 그리드를 '따로' 읽어 짝이 어긋나던(순번↔시각) 게 최대 오류원.
//  여기선 순번↔이름↔티오프를 한 이미지에서 통째로 대응시켜 어긋남을 원천 차단. 호출도 부당 1회.
// ★부 무관(2026-12-08) — 예전엔 3부 전용 문구였다. 1·2·3부·단부제 모두 같은 지시로 읽고 부 이름만 바꾼다.
const HOLISTIC_PROMPT = (part) => (
  `Read the local image with the Read tool. It is the ${part}부(Part ${part}) section of a Korean golf caddie assignment board (배치표).\n`
  + 'LAYOUT:\n'
  + '- Left: one or two vertical [순번 이름] roster columns listing caddies in ascending 순번(number) order (e.g. "1 차은경(54)", "2 신지현(1,3)" ... continuing into a second column like "21 양태록"). Grey-shaded name rows mean 대기/spare (working but no tee assigned yet). Read each printed name EXACTLY as written and preserve parenthetical tags EXACTLY: (54)/(1,3)/(조출)/(후출)/(찾근). Do NOT guess or add a name that is not printed.\n'
  + '- Right: a tee-time grid with three columns [OUT | time | IN]. Each row shows a tee time (HH:MM). The OUT cell and/or the IN cell of a row may contain a 순번 number. That number identifies which caddie (by their 순번) tees off at that time on that course. A blank/yellow cell means no one on that course/row.\n'
  + 'TASK: Match 순번 -> name (from roster) and 순번 -> tee time+course (from the grid).\n'
  + '★★CRITICAL — scan the tee grid ALL THE WAY DOWN to its LAST time row. Do NOT stop early.\n'
  + '  The grid gets SPARSE near the bottom (many rows have a number in ONLY the OUT cell or ONLY the IN cell, and some rows are fully blank). Those single-side rows STILL count — read every one to the very last printed time row.\n'
  + `  INVARIANT: the LARGEST 순번 that has a tee MUST reach the last working caddie — i.e. max(tees.pos) should equal teamCount (the number after "${part}부"). If your tees stop well short of teamCount, you missed the sparse bottom rows — go back and read them.\n`
  + 'Output STRICT JSON ONLY, no prose:\n'
  + `{"teamCount": <integer after "${part}부" in the header if visible, else null>,\n`
  + ' "roster": [{"pos":1,"name":"차은경(54)","spare":false}, ... EVERY numbered roster row in order ...],\n'
  + ' "tees": [{"pos":1,"time":"HH:MM","course":"OUT"}, ... ONE entry for EACH OUT/IN cell that contains a 순번, INCLUDING the sparse bottom rows, up to max(pos)=teamCount ...]}'
);

// 재판독 넛지 — 직전 판독이 티오프 하단을 놓쳤을 때 덧붙이는 교정 지시(꼬리 집중).
const HOLISTIC_TAIL_NUDGE = (
  '\n\n★RETRY: the previous read MISSED the bottom of the tee grid — its tees stopped short of teamCount. '
  + 'Look again at the LOWER part of the [OUT|time|IN] grid, below the last tee you found. '
  + 'Read EVERY remaining time row down to the very bottom, including rows where only the OUT cell or only the IN cell has a 순번. '
  + 'Return the FULL tees list so that max(tees.pos) reaches teamCount.'
);

// 재판독 넛지 — 컷 이내인데 티가 빈 특정 순번(중간 구멍)을 콕 집어 재확인. 단독행/더블행 뒤 흘림 교정.
const HOLISTIC_GAP_NUDGE = (positions) => (
  `\n\n★RETRY: your previous read left these 순번 with NO tee time: [${positions.join(', ')}]. `
  + 'They are within the working range, so most likely they DO have a tee in the [OUT|time|IN] grid — you probably skipped a single-side row (only OUT or only IN filled) or a row right after a double (OUT+IN) row. '
  + 'For EACH listed 순번, search the grid carefully for the OUT or IN cell containing that exact number and report its time+course. '
  + 'Omit a 순번 ONLY if it is genuinely absent from every grid cell (no tee assigned yet). '
  + 'Return the FULL tees list including any you recover.'
);

// 재판독 넛지 — 한 시각에 3명↑/같은코스 중복(사다리 밀림)을 콕 집어 순번↔시각↔코스 재대응 지시.
const HOLISTIC_SLIP_NUDGE = (times) => (
  '\n\n★RETRY: your previous read placed THREE OR MORE caddies at the same tee time, or TWO on the same course at one time — impossible: each time row has AT MOST one OUT number and one IN number. '
  + `Conflicting times: [${times.join(', ')}]. Re-read the [OUT|time|IN] grid CAREFULLY row by row, matching each 순번 to its EXACT printed time and course; do NOT shift numbers between adjacent time rows. Return the FULL corrected tees list.`
);

// 로컬 이미지(한 부 크롭) → { teamCount, roster:[{pos,name,spare}], tees:[{pos,time,course}] } 또는 null.
//  opts.part: '1'|'2'|'3' — 어느 부든 같은 지시·같은 절차(부 차별 금지, 12/8).
export async function readPartHolistic(imagePath, opts = {}) {
  if (!imagePath || !fs.existsSync(imagePath)) return null;
  if (claudeBudgetLeft() <= 0) { console.warn(`[claude] 하루 하드캡(${DAILY_CAP}) 도달 — 홀리스틱 스킵`); return null; }
  const part = /^[123]$/.test(String(opts.part || '')) ? String(opts.part) : '3';
  const prompt = HOLISTIC_PROMPT(part)
    + (opts.tailRetry ? HOLISTIC_TAIL_NUDGE : '')
    + (Array.isArray(opts.gapPositions) && opts.gapPositions.length ? HOLISTIC_GAP_NUDGE(opts.gapPositions) : '')
    + (Array.isArray(opts.conflictTimes) && opts.conflictTimes.length ? HOLISTIC_SLIP_NUDGE(opts.conflictTimes) : '');
  let out;
  try { out = await runClaude(`${prompt}\nImage path: ${imagePath}`, `홀리스틱${part}부`); }
  catch (e) { console.error('[claude] 홀리스틱 호출 오류:', e.message); return null; }
  bumpCalls();
  const m = String(out || '').match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    const j = JSON.parse(m[0]);
    const roster = Array.isArray(j.roster) ? j.roster
      .map((r) => ({ pos: Number(r.pos) || 0, name: String(r.name || '').trim(), spare: !!r.spare }))
      .filter((r) => r.pos > 0 && r.name) : [];
    const tees = Array.isArray(j.tees) ? j.tees
      .map((t) => ({ pos: Number(t.pos) || 0, time: (String(t.time).match(/\d{1,2}:\d{2}/) || [''])[0], course: /IN/i.test(String(t.course)) ? 'IN' : 'OUT' }))
      .filter((t) => t.pos > 0 && t.time) : [];
    if (!roster.length) return null;
    return { teamCount: Number(j.teamCount) || null, roster, tees };
  } catch { return null; }
}

// 부별 판독 프롬프트 — 순번 순서 명단 JSON만. 괄호 태그(54·1,3·조출·후출·찾근) 원문 보존.
const READ_PROMPT = (
  'Read the given local image with the Read tool. It is one section of a Korean golf caddie assignment board (배치표). '
  + 'The left side has [순번 이름] roster column(s) (one or two side by side). '
  + 'List ALL caddies strictly in 순번(number) order as a JSON array, reading each printed name EXACTLY as written and preserving parenthetical tags exactly like (54)/(1,3)/(조출)/(후출)/(찾근). Do NOT guess or add a name that is not printed. '
  + 'Skip truly empty rows. Output ONLY strict JSON, no prose: {"roster":["name1","name2",...]}'
);

// 이미지 파일(크롭)을 업스케일 저장 — 작은 크롭은 그대로 주면 tiny 한글이 안 읽힌다(업스케일이 결정적 레버).
//  Pillow는 파이썬이라 여기선 이미 업스케일된 파일 경로를 받는 걸 기본으로 하고, 원본이면 호출부에서 키워 넘긴다.

// article 크롭 이미지(로컬 파일 경로) → Claude 판독 명단 배열 또는 null.
//  ★비용 가드: 하루 캡 초과면 null(스킵). Claude가 죽거나 파싱 실패해도 null(안전 폴백).
export async function readCropWithClaude(imagePath) {
  if (!imagePath || !fs.existsSync(imagePath)) return null;
  if (claudeBudgetLeft() <= 0) {
    console.warn(`[claude] 하루 하드캡(${DAILY_CAP}) 도달 — 호출 스킵(VLM 단독 폴백)`);
    return null;
  }
  let out;
  try {
    out = await runClaude(`${READ_PROMPT}\nImage path: ${imagePath}`, '전체판독');
  } catch (e) {
    console.error('[claude] 호출 오류:', e.message);
    return null;
  }
  bumpCalls();
  const m = String(out || '').match(/\{[\s\S]*\}/);   // 프롬프트 밖 잡담 제거, JSON 블록만
  if (!m) return null;
  try {
    const j = JSON.parse(m[0]);
    const roster = Array.isArray(j.roster) ? j.roster.map((s) => String(s || '').trim()) : [];
    return roster.length ? roster : null;
  } catch { return null; }
}

// 합본 배치표 → 부별 x경계(0~1). Claude가 레이아웃을 이해해 대략 경계를 준다(슬라이서). 아침 합본당 1회.
//  실증(8/4): Claude 1부0~0.24·2부0.24~0.44·3부0.44~0.63 ≈ 실제. 슬라이서는 대략이면 충분(단일부 판독이 흡수).
const BOUNDS_PROMPT = (
  'Read the given local image with the Read tool. It is a Korean golf caddie board (배치표) with sections laid out '
  + 'LEFT to RIGHT: 1부 (roster + morning tee table), 2부 (roster + midday tee table), 3부 (roster + afternoon tee table), '
  + 'then 조편성표 (crew grid on the far right). For EACH 부 that is present, estimate the horizontal span of its '
  + '[roster + its tee table] as fractions of total width (left=0.0, right=1.0). '
  + 'Some days a 부 is closed and its section is simply absent (e.g. only 1부 and 2부, then 근무표/조편성표). '
  + 'Only output a 부 whose own colored header (1부/2부/3부) is printed — never label 근무표/조편성표 or a second roster column as a 부. '
  + 'Each span must reach the RIGHT edge of that 부\'s tee table, including its IN column. Output ONLY JSON: '
  + '{"parts":[{"part":1,"x0":0.0,"x1":0.24},...]}'
);

export async function getPartBoundaries(imagePath) {
  if (!imagePath || !fs.existsSync(imagePath)) return null;
  if (claudeBudgetLeft() <= 0) { console.warn('[claude] 캡 도달 — 경계 추정 스킵'); return null; }
  let out;
  try { out = await runClaude(`${BOUNDS_PROMPT}\nImage path: ${imagePath}`, '부경계'); }
  catch (e) { console.error('[claude] 경계 오류:', e.message); return null; }
  bumpCalls();
  const m = String(out || '').match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    const j = JSON.parse(m[0]);
    const parts = (Array.isArray(j.parts) ? j.parts : [])
      .map((p) => ({ part: Number(String(p.part).replace(/\D/g, '')), x0: Number(p.x0), x1: Number(p.x1) }))
      .filter((p) => p.part >= 1 && p.part <= 3 && p.x1 > p.x0 && p.x0 >= 0 && p.x1 <= 1);
    return parts.length ? parts : null;
  } catch { return null; }
}

// 부별 크롭(단일부) → 명단 + 티오프 + 커트를 '한 번에'. 슬라이스당 Claude 1회.
//  실증(8/4): 3부 명단 29 정확 + 티오프 16팀(IN 포함) + 커트16. VLM이 약했던 티오프까지 정확.
const PART_PROMPT = (
  'Read the given local image with the Read tool. It is ONE 부(section) of a Korean golf caddie board (배치표). '
  + 'LEFT: the roster has one or MORE separate vertical [순번 이름] columns placed side by side '
  + '(e.g. the first column holds 순번 1-25, then a SECOND column to its right continues 26-50). '
  + '★Treat each vertical column as its OWN independent list. Read column by column, left to right. '
  + 'Within EACH column, read every row from the very top to the very BOTTOM — the last 1-2 rows of a column are easy to miss, do NOT stop early. '
  + 'For every row read BOTH the printed 순번 number and the name as a pair, reading each name EXACTLY as written and preserving parenthetical tags exactly like (54)/(1,3)/(조출)/(후출)/(찾근). Do NOT guess or add a name that is not printed. Skip a row only if it has no name. '
  + 'IGNORE any text that is NOT a numbered 순번 row — notice/공지 boxes, phone-number legends, "흡연실 당번" boxes, 조편성표 grids. Only rows with a printed 순번 number count. '
  + 'RIGHT: a tee-time table with columns [OUT팀번호][시간 HH:MM][IN팀번호] — a number on the left tees off OUT, on the right tees off IN, blank = none. '
  + 'Read this tee table from the very TOP row to the very BOTTOM row — do NOT stop early; rows newly added at the BOTTOM (spares just given a tee time) matter most. '
  + 'cut = the highest team number in the tee table (커트라인). '
  + 'ALSO give "times": EVERY printed 시간(HH:MM) in that 시간 column, top to bottom, in order, INCLUDING rows whose OUT and IN team numbers are both blank (an empty slot still counts as a time on the board). '
  + 'ALSO give "rosterCols": for EACH vertical roster column, its horizontal span as {x0,x1} fractions (0=left edge, 1=right edge OF THIS IMAGE), left-to-right, EXCLUDING the tee table. Each span should cover the 순번 number AND the name of that column. '
  + 'Output ONLY strict JSON, no prose. "roster" is a best-effort flat list in 순번 order (fallback): '
  + '{"rosterCols":[{"x0":0.02,"x1":0.20},{"x0":0.24,"x1":0.42}],"roster":[{"pos":1,"name":"차은경(54)"},...],"tee":[{"pos":n,"time":"HH:MM","course":"OUT|IN"}],"times":["06:30","06:37",...],"cut":N}'
);

// 평평한 명단(문자열 또는 {pos,name} 배열) → 순번 위치정렬 배열(index=pos-1, 빈 자리 ''). pos 없으면 순서대로.
function rosterFromFlat(raw) {
  const arr = Array.isArray(raw) ? raw : [];
  let items;
  if (arr.length && typeof arr[0] === 'object') items = arr.map((r, i) => ({ pos: Number(r?.pos) || (i + 1), name: String(r?.name || '').trim() }));
  else items = arr.map((s, i) => ({ pos: i + 1, name: String(s || '').trim() }));
  const maxPos = items.reduce((mx, r) => Math.max(mx, r.pos || 0), 0);
  const out = new Array(maxPos).fill('');
  for (const r of items) if (r.pos >= 1 && r.name) out[r.pos - 1] = r.name;
  return out;
}

// 단일 열(순번 이름 한 줄) 크롭 판독 — 열 하나만 있으면 Claude가 맨 아래까지 100% 읽는다(1부 21/21 검증).
//  반환: [{pos, name}] (인쇄 순번). 실패/캡초과면 null.
const COLUMN_PROMPT = (
  'Read the given local image with the Read tool. It is a SINGLE vertical [순번 이름] roster column from a Korean golf caddie board (배치표). '
  + 'List EVERY row from the very top to the very BOTTOM — do NOT stop early, the last rows matter. '
  + 'For each row give the printed 순번 as "pos" and the name, reading each name EXACTLY as written and preserving tags exactly like (54)/(1,3)/(조출)/(후출)/(찾근). Do NOT guess or add a name that is not printed. '
  + 'Skip a row only if it has no name. Ignore any text without a printed 순번 (notices, legends). '
  + 'Output ONLY strict JSON: {"roster":[{"pos":1,"name":"차은경(54)"},...]}'
);
// 부 크롭에서 '명단 열 x-경계'만 잡는 전용 호출(part 판독이 rosterCols를 들쭉날쭉 빠뜨려 별도로 확실히).
//  반환: [{x0,x1}] 크롭 fraction, 티오프표 제외. 실패/캡초과면 null.
const COLBOUNDS_PROMPT = (
  'Read the given local image with the Read tool. It is ONE 부 section of a Korean golf caddie board (배치표): '
  + 'on the LEFT there are one or more vertical [순번 이름] roster columns placed side by side; on the RIGHT is a tee-time table. '
  + 'For EACH roster column (the left group only, NOT the tee table on the right), give its horizontal span {x0,x1} '
  + 'as fractions (0 = left edge, 1 = right edge OF THIS IMAGE), left to right. Each span must cover BOTH the 순번 number and the name. '
  + 'Output ONLY strict JSON: {"cols":[{"x0":0.02,"x1":0.20},{"x0":0.24,"x1":0.42}]}'
);
export async function getRosterColumns(imagePath) {
  if (!imagePath || !fs.existsSync(imagePath)) return null;
  if (claudeBudgetLeft() <= 0) { console.warn('[claude] 캡 도달 — 열경계 스킵'); return null; }
  let out;
  try { out = await runClaude(`${COLBOUNDS_PROMPT}\nImage path: ${imagePath}`, '열경계'); }
  catch (e) { console.error('[claude] 열경계 오류:', e.message); return null; }
  bumpCalls();
  const m = String(out || '').match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    const j = JSON.parse(m[0]);
    const cols = (Array.isArray(j.cols) ? j.cols : [])
      .map((c) => ({ x0: Number(c.x0), x1: Number(c.x1) }))
      .filter((c) => c.x1 > c.x0 && c.x0 >= 0 && c.x1 <= 1);
    return cols.length ? cols : null;
  } catch { return null; }
}

export async function readColumnRoster(imagePath) {
  if (!imagePath || !fs.existsSync(imagePath)) return null;
  if (claudeBudgetLeft() <= 0) { console.warn('[claude] 캡 도달 — 열 판독 스킵'); return null; }
  let out;
  try { out = await runClaude(`${COLUMN_PROMPT}\nImage path: ${imagePath}`, '열판독'); }
  catch (e) { console.error('[claude] 열 판독 오류:', e.message); return null; }
  bumpCalls();
  const m = String(out || '').match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    const j = JSON.parse(m[0]);
    const raw = Array.isArray(j.roster) ? j.roster : [];
    const items = raw
      .map((r) => (typeof r === 'object' ? { pos: Number(r?.pos) || 0, name: String(r?.name || '').trim() } : { pos: 0, name: String(r || '').trim() }))
      .filter((r) => r.name);
    return items.length ? items : null;
  } catch { return null; }
}

// ── ★티오프 표 '줄 단위' 판독 ────────────────────────────────────
//  왜 따로 만드나 — 교정 기록 분석 결과(2026-08-16): 사장님이 손으로 고친 티오프 182칸 중
//  **98.9%가 7분(=한 줄 간격)의 배수**였다. 즉 판독기가 시각 자체를 잘못 읽은 적은 사실상 없고,
//  전부 "그 숫자를 어느 줄에 붙이나"에서 틀렸다. 한 배치표 안에서도 7·14·21·42분씩 제각각 밀렸는데,
//  이는 성긴 표(OUT만 또는 IN만 채워진 줄)를 아래로 훑으며 줄을 점점 놓친 모양이다.
//  ★그런데 이 오류는 기존 검사(_teeConflicts: 한 시각에 3명↑)를 통과한다 — 통째로 밀리면 충돌이
//   안 생기고 순번↔시각 순서도 그대로 오름차순이라 '틀렸는데 멀쩡해 보이는' 상태가 된다.
//  해법: 숫자를 찾아다니게 하지 말고 **줄을 세게** 한다. 한 줄에서 시각·OUT·IN을 함께 읽으면
//   시각과 번호가 같은 시선 안에 있어 밀릴 수가 없다. 빈 줄까지 세어 간격 검증에 쓴다.
const TEE_ROWS_PROMPT = (
  'Read the given local image with the Read tool. It is the tee-time table of a Korean golf caddie board: '
  + 'three columns [OUT | time | IN]. Each row has one printed tee time (e.g. 17:07). '
  + 'The OUT cell and/or the IN cell of that row may contain a 순번 (caddie order number); either or both may be empty.\n'
  + '★Work ROW BY ROW from the very top to the very bottom. For each row, read its time first, then look LEFT '
  + '(OUT cell) and RIGHT (IN cell) of THAT SAME ROW. Never take a number from the row above or below.\n'
  + '★Report EVERY row that has a printed time — including rows where both cells are empty, and including the '
  + 'sparse rows near the bottom. Do not skip a row just because it looks empty; those empty rows matter.\n'
  + 'Use null for an empty cell. Do not invent numbers.\n'
  + 'Output STRICT JSON only, no prose: '
  + '{"rows":[{"time":"17:00","out":7,"in":null},{"time":"17:07","out":8,"in":9},{"time":"17:14","out":null,"in":11}, ... every printed time row ...]}'
);
export async function readTeeRows(imagePath) {
  if (!imagePath || !fs.existsSync(imagePath)) return null;
  if (claudeBudgetLeft() <= 0) { console.warn('[claude] 캡 도달 — 티오프 줄판독 스킵'); return null; }
  let out;
  try { out = await runClaude(`${TEE_ROWS_PROMPT}\nImage path: ${imagePath}`, '티오프줄'); }
  catch (e) { console.error('[claude] 티오프 줄판독 오류:', e.message); return null; }
  bumpCalls();
  const m = String(out || '').match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    const j = JSON.parse(m[0]);
    const rows = (Array.isArray(j.rows) ? j.rows : [])
      .map((r) => ({
        time: (String(r?.time || '').match(/\d{1,2}:\d{2}/) || [''])[0],
        out: Number(r?.out) > 0 ? Number(r.out) : null,
        in: Number(r?.in) > 0 ? Number(r.in) : null,
      }))
      .filter((r) => r.time);
    return rows.length ? rows : null;
  } catch { return null; }
}

// ── ★당번·벌당 배정표 판독 ─────────────────────────────────────────
//  배치표 하단의 주황 박스. 5개 슬롯(1·2·3부 당번 / 1·3부 벌당)이 '항상' 인쇄되고,
//  그날 배정된 슬롯의 왼쪽 칸에만 이름이 적힌다. 이름이 빈 행 = 오늘 그 슬롯은 없음.
//  ★빈 행을 억지로 채우지 않게 하는 것이 핵심 — 있는 이름만 그대로 가져온다.
const DUTY_BOX_PROMPT = (
  'Read the local image with the Read tool. It is the bottom strip of a Korean golf caddie board (배치표). '
  + 'Find the table whose rows read like "[이름] [1|2|3]부 [당번|벌당] HH:MM ~ (N시간)". '
  + 'The 부/종류/시각 columns are PRE-PRINTED for every row, but the NAME column on the LEFT is filled ONLY for rows assigned today. '
  + '★Report a row ONLY if it has a real Korean person name printed in the name column. '
  + 'If a row has no name, SKIP it entirely — never guess, never carry a name down from the row above, never repeat one name across rows. '
  + 'Some boards (단부제 = only one 부 that day) print rows WITHOUT a 부 column, like "[이름] [당번|벌당] HH:MM ~" — report those rows with part "". '
  + 'Ignore any other box such as 흡연실 당번, 공지사항, 마샬/대리/주임 contact rows, and the counts table. '
  + '★Also report whether that 당번/벌당 table exists in this image at all: "found". '
  + 'Many images are only a CROPPED PART of the board (roster or tee table only) and simply do not contain the table — for those set found=false. '
  + 'found=true means you can actually see rows printed as "N부 당번/벌당" with times, even if every name cell happens to be empty today. '
  + 'Output STRICT JSON only, no prose: {"found":true,"duties":[{"name":"김홍구","part":"1","kind":"당번"}, ... only rows that have a name ...]}'
);
export async function readDutyBox(imagePath, { defaultPart = '' } = {}) {
  if (!imagePath || !fs.existsSync(imagePath)) return null;
  if (claudeBudgetLeft() <= 0) { console.warn('[claude] 캡 도달 — 당번표 판독 스킵'); return null; }
  let out;
  try { out = await runClaude(`${DUTY_BOX_PROMPT}\nImage path: ${imagePath}`, '당번표'); }
  catch (e) { console.error('[claude] 당번표 판독 오류:', e.message); return null; }
  bumpCalls();
  const m = String(out || '').match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    const j = JSON.parse(m[0]);
    // ★표 자체가 없으면 null — 빈 배열([])과 반드시 구분해야 한다.
    //  지금 들어오는 이미지 상당수가 '부분 크롭'(명단·티오프만)이라 당번 박스가 아예 없는데,
    //  그걸 '오늘 당번 없음'으로 읽으면 멀쩡한 당번이 해제된다.
    if (j.found === false) return null;
    const rows = (Array.isArray(j.duties) ? j.duties : [])
      .map((r) => ({
        name: String(r?.name || '').replace(/\s/g, '').trim(),
        part: (String(r?.part || '').match(/[123]/) || [''])[0] || String(defaultPart || ''),   // ★단부제 칸은 부가 안 적혀 있다 — 그날의 그 부
        kind: /벌당/.test(String(r?.kind || '')) ? '벌당' : (/당번/.test(String(r?.kind || '')) ? '당번' : ''),
      }))
      .filter((r) => /^[가-힣]{2,4}$/.test(r.name) && r.part && r.kind);
    // 같은 슬롯 중복 제거(부+종류 하나에 한 사람).
    const seen = new Set(); const outRows = [];
    for (const r of rows) { const k = `${r.part}${r.kind}`; if (seen.has(k)) continue; seen.add(k); outRows.push(r); }
    return outRows;
  } catch { return null; }
}

// ── 대바(대체자) 전용 'verbatim 명단' 판독 ────────────────────────────
//  홀리스틱/부 프롬프트는 명단+티오프+커트를 한 번에 처리하느라 마젠타 '주인(태그)대체자' 셀의 두 번째 이름을
//  정규화로 버린다(실증 8/11: 무거운 프롬프트=대체자 누락, '명단만' 물으면 20/20·대바 5건 100% 판독).
//  그래서 명단만 얇게 다시 읽어 대체자를 회복한다. 반환: [{pos,name}] (대체자 포함 원문). 실패/캡초과=null.
const VERBATIM_ROSTER_PROMPT = (
  'Read the local image with the Read tool. It is a Korean golf caddie assignment board (배치표) section. '
  + 'Look ONLY at the [순번 이름] roster column(s) on the LEFT (there may be two columns side by side — read the left column fully top to bottom, then the right column). Ignore the tee-time table and any crew grid on the right. '
  + '★Some roster cells are MAGENTA and contain TWO names side by side: the ORIGINAL caddie with a tag such as 차은경(1,3), followed IMMEDIATELY by a SECOND black name — the 대바(substitute) — so the cell reads e.g. 차은경(1,3)구경은. Other cells show a substitute in PARENTHESES, e.g. 남재권(정민철). '
  + 'For EVERY numbered 순번 row, transcribe the cell EXACTLY as printed, keeping BOTH names whenever a cell has two. Preserve tags (54)/(1,3)/(조출)/(후출)/(찾근) exactly. NEVER normalize a two-name cell down to one name, and never drop the substitute. '
  + 'Output STRICT JSON only, no prose: {"roster":[{"pos":1,"name":"우겸조(54)"},{"pos":4,"name":"차은경(1,3)구경은"},{"pos":15,"name":"남재권(정민철)"}, ... every numbered row ...]}'
);
export async function readRosterVerbatim(imagePath) {
  if (!imagePath || !fs.existsSync(imagePath)) return null;
  if (claudeBudgetLeft() <= 0) { console.warn('[claude] 캡 도달 — 대바 verbatim 스킵'); return null; }
  let out;
  try { out = await runClaude(`${VERBATIM_ROSTER_PROMPT}\nImage path: ${imagePath}`, '대바원문'); }
  catch (e) { console.error('[claude] 대바 verbatim 오류:', e.message); return null; }
  bumpCalls();
  const m = String(out || '').match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    const j = JSON.parse(m[0]);
    const items = (Array.isArray(j.roster) ? j.roster : [])
      .map((r) => ({ pos: Number(r?.pos) || 0, name: String(r?.name || '').trim() }))
      .filter((r) => r.pos > 0 && r.name);
    return items.length ? items : null;
  } catch { return null; }
}

// ★1·2부 티오프 구제용 넛지 — 빈 줄 여러 개 아래 홀로 떨어진 칸을 흘린다(11/30 #30354: 13:21~13:42 빈 줄 넷 아래
//  13:49 IN '21'). 몇 번을 못 찾았는지 콕 집어 그 아래까지 다시 보게 한다.
const PART_GAP_NUDGE = (positions) => (
  `\n\n★RETRY: your previous read of this tee table has NO tee for these team numbers: [${positions.join(', ')}]. `
  + 'They ARE printed somewhere in the OUT or IN columns. Typical miss: a lone number far BELOW a run of EMPTY time rows '
  + '(several rows with both OUT and IN blank, then one row with a number). Keep scanning past empty rows all the way to the LAST time row. '
  + 'For EACH listed number report its exact time + course. Return the FULL tee list.'
);

export async function readPartWithClaude(imagePath, opts = {}) {
  if (!imagePath || !fs.existsSync(imagePath)) return null;
  if (claudeBudgetLeft() <= 0) { console.warn(`[claude] 캡(${DAILY_CAP}) 도달 — 부 판독 스킵`); return null; }
  let out;
  const nudge = Array.isArray(opts.gapPositions) && opts.gapPositions.length ? PART_GAP_NUDGE(opts.gapPositions) : '';
  try { out = await runClaude(`${PART_PROMPT}${nudge}\nImage path: ${imagePath}`, '부판독'); }
  catch (e) { console.error('[claude] 부 판독 오류:', e.message); return null; }
  bumpCalls();
  const m = String(out || '').match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    const j = JSON.parse(m[0]);
    const roster = rosterFromFlat(j.roster);   // 폴백용 rough 명단(위치정렬)
    const rosterCols = (Array.isArray(j.rosterCols) ? j.rosterCols : [])
      .map((c) => ({ x0: Number(c.x0), x1: Number(c.x1) }))
      .filter((c) => c.x1 > c.x0 && c.x0 >= 0 && c.x1 <= 1);
    const tee = (Array.isArray(j.tee) ? j.tee : [])
      .map((t) => ({ pos: Number(t.pos), time: String(t.time || ''), course: /IN/i.test(String(t.course)) ? 'IN' : 'OUT' }))
      .filter((t) => t.pos > 0 && /^\d{1,2}:\d{2}$/.test(t.time));
    // ★티오프 칸 전체 시각(팀번호 유무 무관) — 검수에서 모든 시간대를 고를 수 있게. tee 시각도 합쳐 누락 방지.
    const times = [...new Set([
      ...(Array.isArray(j.times) ? j.times : []).map((t) => (String(t).match(/\d{1,2}:\d{2}/) || [''])[0]),
      ...tee.map((t) => t.time),
    ].filter(Boolean))].sort((a, b) => (Number(a.split(':')[0]) * 60 + Number(a.split(':')[1])) - (Number(b.split(':')[0]) * 60 + Number(b.split(':')[1])));
    const cut = Number(j.cut) || tee.reduce((mx, t) => Math.max(mx, t.pos), 0);
    return (roster.filter(Boolean).length || tee.length) ? { roster, tee, times, cut, rosterCols } : null;
  } catch { return null; }
}

// 상단 요약 스트립("1부 21  2부 4  3부 16  총 41팀") → 부별 팀수(=커트). ★큰 인쇄 숫자라 안정적.
//  부별 티오프 행을 세는 것(±2 흔들림)보다 훨씬 신뢰. 합본당 1회. 부별 크롭엔 없어 null(그땐 per-part cut 사용).
const SUMMARY_PROMPT = (
  'Read the given local image with the Read tool. It is the top summary strip of a Korean golf caddie board (배치표) '
  + 'showing per-부 team counts, e.g. "1부 21  2부 4  3부 16  총 41팀". A 부 that is not printed is absent — do not invent it. '
  + 'Output ONLY strict JSON mapping each 부 number to its team count, plus the printed 총 as "total" (0 if not printed): '
  + '{"counts":{"1":21,"2":4,"3":16},"total":41}'
);

export async function readSummaryCounts(imagePath) {
  if (!imagePath || !fs.existsSync(imagePath)) return null;
  if (claudeBudgetLeft() <= 0) { console.warn('[claude] 캡 도달 — 요약 판독 스킵'); return null; }
  let out;
  try { out = await runClaude(`${SUMMARY_PROMPT}\nImage path: ${imagePath}`, '요약커트'); }
  catch (e) { console.error('[claude] 요약 오류:', e.message); return null; }
  bumpCalls();
  const m = String(out || '').match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    const j = JSON.parse(m[0]);
    const src = j.counts || j;
    const cuts = {};
    // ★한 부 60팀까지 — 40으로 막아 '2부 : 44'·'1부 : 44'를 버리고 있었다(11/14·11/15 요약이 통째로 틀린 원인).
    for (const k of ['1', '2', '3']) { const n = Number(src[k]); if (n > 0 && n <= 60) cuts[k] = n; }
    // ★'총 N팀'은 부별 숫자와 맞을 때만 들고 간다 — 부 합과 맞아야 '여기 적힌 부가 전부'라는 증거가 된다.
    //  숨은 칸(열거 안 됨)으로 붙인다: cuts 를 부 목록으로 훑는 곳이 많다.
    const total = Number(j.total) || 0;
    const sum = Object.values(cuts).reduce((s, n) => s + n, 0);
    if (total > 0 && total === sum) Object.defineProperty(cuts, 'total', { value: total, enumerable: false });
    return Object.keys(cuts).length ? cuts : null;
  } catch { return null; }
}

// ── ★인원 요약 상자 판독 (총원·가용·제외인원) ────────────────
//  ★배치표가 자기 답을 적어둔 칸이다. 오른쪽 아래 남색 띠에 "총원: 83  가용: 64",
//   그 아래 표에 휴가·병가·동반·휴무·당번·배치·접종·프리·벌당·제외인원이 숫자로 찍혀 있다.
//  이걸 읽으면 판독이 그날 몇 명을 놓쳤는지를 '추측'이 아니라 '채점'으로 알 수 있다.
//   지금까지는 틀려도 틀린 줄을 몰랐다 — 모르는 것과 틀린 것 중 더 나쁜 건 모르는 쪽이다.
//  반환 {total, available, excluded, breakdown} · 상자 없음(부분 크롭)=null.
const HEADCOUNT_PROMPT = (
  'Read the local image with the Read tool. It is the bottom-right corner strip of a Korean golf caddie board (배치표). '
  + 'Look for the headcount summary: a dark navy bar printed as "총원 : N" on the left and "가용 : N" on the right, '
  + 'with a small table underneath whose cells are [label][number] pairs: 휴가, 병가, 동반, 휴무, 당번, 배치, 접종, 프리, 벌당, 제외인원. '
  + '★Report every number EXACTLY as printed. Zero is a real value — report 0, never omit it and never guess a nonzero. '
  + 'Do NOT compute or correct anything: if the printed numbers do not add up, report them as printed anyway. '
  + 'Ignore the caddie name grid above the bar, the 당번/벌당 time table on the left, 공지사항 and 흡연실 boxes. '
  + '★Also report whether this headcount box exists in this image at all: "found". '
  + 'Many images are only a CROPPED PART of the board and simply do not contain it — for those set found=false and omit the numbers. '
  + 'Output STRICT JSON only, no prose: '
  + '{"found":true,"total":83,"available":64,"excluded":19,'
  + '"breakdown":{"휴가":1,"병가":1,"동반":0,"휴무":16,"당번":1,"배치":1,"접종":0,"프리":0,"벌당":0}}'
);
const HC_KEYS = ['휴가', '병가', '동반', '휴무', '당번', '배치', '접종', '프리', '벌당'];
// 배치표 맨 위 머리말의 날짜 — "2026년 08월 26일 수요일 배치표".
//  ★글 제목이 아니라 그림에서 읽는다. 제목은 사람이 손으로 적어 틀린다(2026-08-25 실제 사고:
//   26일 배치표에 제목이 '8월25일'이라, 시스템이 어제 근무일로 알고 1·2부 판독을 통째로 건너뛰었다).
//   배치표 그림의 날짜는 같은 시스템이 찍어내므로 사람 손이 안 탄다.
const HEADER_DATE_PROMPT = (
  'This image is the TOP header strip of a Korean golf caddie assignment board (배치표). '
  + 'It contains a large title like "2026년 08월 26일 수요일 배치표". '
  + 'Read ONLY the date printed in that title. Do not infer or guess from anything else. '
  + 'Return strict JSON: {"found": true, "year": 2026, "month": 8, "day": 26} '
  + 'If no date is legible in this strip, return {"found": false}. JSON only, no prose.'
);

export async function readHeaderDate(imagePath) {
  if (!imagePath || !fs.existsSync(imagePath)) return null;
  if (claudeBudgetLeft() <= 0) { console.warn('[claude] 캡 도달 — 머리말 날짜 판독 스킵'); return null; }
  let out;
  try { out = await runClaude(`${HEADER_DATE_PROMPT}
Image path: ${imagePath}`, '머리말날짜'); }
  catch (e) { console.error('[claude] 머리말 날짜 판독 오류:', e.message); return null; }
  bumpCalls();
  const m = String(out || '').match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    const j = JSON.parse(m[0]);
    if (j.found === false) return null;
    const y = Number(j.year), mo = Number(j.month), d = Number(j.day);
    // ★말이 되는 값만 받는다. 날짜가 틀리면 그날 배치표가 통째로 엉뚱한 날에 붙는다.
    if (!Number.isInteger(y) || y < 2020 || y > 2100) return null;
    if (!Number.isInteger(mo) || mo < 1 || mo > 12) return null;
    if (!Number.isInteger(d) || d < 1 || d > 31) return null;
    return { year: y, month: mo, day: d, label: `${y}년 ${String(mo).padStart(2, '0')}월 ${String(d).padStart(2, '0')}일` };
  } catch { return null; }
}

export async function readHeadcountBox(imagePath) {
  if (!imagePath || !fs.existsSync(imagePath)) return null;
  if (claudeBudgetLeft() <= 0) { console.warn('[claude] 캡 도달 — 인원요약 판독 스킵'); return null; }
  let out;
  try { out = await runClaude(`${HEADCOUNT_PROMPT}\nImage path: ${imagePath}`, '인원요약'); }
  catch (e) { console.error('[claude] 인원요약 판독 오류:', e.message); return null; }
  bumpCalls();
  const m = String(out || '').match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    const j = JSON.parse(m[0]);
    if (j.found === false) return null;   // ★상자 자체가 없다 — '총원 0명'과 반드시 구분해야 한다
    const num = (v) => { const n = Number(v); return Number.isInteger(n) && n >= 0 && n <= 300 ? n : null; };
    const total = num(j.total), available = num(j.available), excluded = num(j.excluded);
    // 총원과 가용이 없으면 채점표로 쓸 가치가 없다 — 반쪽짜리를 남기느니 안 읽은 것으로 본다.
    if (total == null || available == null) return null;
    const src = j.breakdown || {};
    const breakdown = {};
    for (const k of HC_KEYS) { const n = num(src[k]); if (n != null) breakdown[k] = n; }
    // 단부제 배치표는 상자 아래 표가 없다 — 그때 '제외 0'은 찍힌 숫자가 아니라 빈칸이다(12/21 가배치: 총원 80·가용 67인데 제외 0)
    const noTable = !Object.keys(breakdown).length && excluded === 0 && total !== available;
    return { total, available, excluded: noTable ? null : excluded, breakdown };
  } catch { return null; }
}

// 배치표의 '근태(휴무·병가·휴가…) 명단' 판독 — 부별 순번명단·티오프에는 없고 별도 근태 칸/목록에 인쇄된다.
//  ★Claude 부 판독기는 부 크롭만 봐서 근태를 통째로 놓친다(병가→휴무 강등, 오프 캐디가 스페어로 잔류).
//   전용 1회 판독으로 근태를 잡아 crewDuty에 주입 → 기존 오프 게이트(judge fixMemberPosByRoster)가 발화한다.
//  반환: [{name, reason}] reason∈{휴무,병가,휴가,연차,반차,월차,격리}. 근태 없음=[](빈 배열, 유효). 실패=null.
const OFF_PROMPT = (
  'This image is the 조편성표 (crew assignment grid) from the RIGHT side of a Korean golf caddie board (배치표). '
  + 'Several vertical blocks (조) are placed side by side; each block has columns [이름 | 근무 | 카트]. '
  + 'Read EVERY block, EVERY row from the very top to the very BOTTOM — do NOT stop early, the last rows matter. '
  + 'For each row whose 근무 cell is an ABSENCE status, output the 이름 and the status. '
  + 'Distinguish the status by BOTH the text AND its cell COLOR: 휴무 = YELLOW cell, 휴가 = GREEN cell, 병가 = light BLUE cell; 격리/연차/반차/월차 as written. '
  + 'IGNORE rows whose 근무 is a working tag (3부, 1,3, 54, 54h, 조출, 후출, 찾근, 선발, 당번, 배치, 정출, 마감, 대리, 주임, 마샬) or blank. '
  + 'If nobody is marked absent, return an empty list. '
  + 'Output ONLY strict JSON: {"off":[{"name":"이수련","reason":"휴무"},{"name":"김홍구","reason":"병가"}]}'
);

const OFF_REASONS = ['병가', '휴가', '연차', '반차', '월차', '격리', '휴무'];   // 구체(병가/휴가류) 우선, 일반 휴무 최후
export async function readOffList(imagePath) {
  if (!imagePath || !fs.existsSync(imagePath)) return null;
  if (claudeBudgetLeft() <= 0) { console.warn('[claude] 캡 도달 — 근태 판독 스킵'); return null; }
  let out;
  try { out = await runClaude(`${OFF_PROMPT}\nImage path: ${imagePath}`, '근태'); }
  catch (e) { console.error('[claude] 근태 오류:', e.message); return null; }
  bumpCalls();
  const m = String(out || '').match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    const j = JSON.parse(m[0]);
    const raw = Array.isArray(j.off) ? j.off : [];
    const list = raw.map((r) => {
      const name = String(r?.name || '').replace(/\([^)]*\)/g, '').replace(/\s/g, '').trim();
      const rtext = String(r?.reason || '');
      const reason = OFF_REASONS.find((k) => rtext.includes(k)) || '휴무';   // 신호 애매하면 일반 휴무
      return { name, reason };
    }).filter((r) => /^[가-힣]{2,4}$/.test(r.name));   // 이름만(잡텍스트·헤더 제거)
    return list;   // 빈 배열도 유효(그날 근태 없음). null은 판독 실패(폴백 판단용).
  } catch { return null; }
}

// ── 조편성표 '조 열분할' 판독 ──────────────────────────────
//  통짜 크루 크롭은 다열이 빽빽해 이름을 '다른 유효 이름'으로 뭉갠다(박시윤→박신훈: 스냅으로도 못 잡음).
//  조별로 따로 크롭해 단일열로 읽으면 해상도가 배로 올라 이름·근태가 안정(실측 8배에서 박시윤·서동명 또렷).
const CREW_COLS_PROMPT = (
  'Read the given local image with the Read tool. It is the 조편성표 (crew grid) of a Korean golf caddie board: '
  + 'several vertical 조 blocks placed side by side, each block having columns [이름 | 근무 | 카트]. '
  + 'For EACH 조 block, give its horizontal span {x0,x1} as fractions (0=left edge, 1=right edge OF THIS IMAGE), left to right. '
  + 'Each span must cover the whole block (이름+근무+카트). Output ONLY strict JSON: {"cols":[{"x0":0.0,"x1":0.24},{"x0":0.25,"x1":0.49}]}'
);
export async function getCrewColumns(imagePath) {
  if (!imagePath || !fs.existsSync(imagePath)) return null;
  if (claudeBudgetLeft() <= 0) { console.warn('[claude] 캡 도달 — 조열경계 스킵'); return null; }
  let out;
  try { out = await runClaude(`${CREW_COLS_PROMPT}\nImage path: ${imagePath}`, '조열경계'); }
  catch (e) { console.error('[claude] 조열경계 오류:', e.message); return null; }
  bumpCalls();
  const m = String(out || '').match(/\{[\s\S]*\}/); if (!m) return null;
  try {
    const j = JSON.parse(m[0]);
    const cols = (Array.isArray(j.cols) ? j.cols : [])
      .map((c) => ({ x0: Number(c.x0), x1: Number(c.x1) }))
      .filter((c) => c.x1 > c.x0 && c.x0 >= 0 && c.x1 <= 1);
    return cols.length ? cols : null;
  } catch { return null; }
}

// 단일 조 블록 [이름|근무|카트] 판독 → [{name,duty}]. 근무칸(색태그)에서 근태·근무유형을 함께 뽑는다.
const CREW_COL_PROMPT = (
  'Read the given local image with the Read tool. It is a SINGLE 조 block from a Korean golf caddie crew grid, columns [이름 | 근무 | 카트]. '
  + 'Read EVERY row from the very top to the very BOTTOM — do NOT stop early, the last rows matter. '
  + 'For each row output the 이름 (name) and the 근무 cell value (a work/absence tag, or "" if blank). '
  + 'Read the 근무 status using BOTH the text AND its cell color: 휴무 = YELLOW cell, 휴가 = GREEN cell, 병가 = light BLUE cell; '
  + 'others (3부, 1,3, 54, 54h, 조출, 후출, 찾근, 선발, 당번, 배치, 정출, 마감, 격리, 연차, 반차, 월차) as written. '
  + 'Skip rows that have no name. Output ONLY strict JSON: {"rows":[{"name":"정진영","duty":"3부"},{"name":"이수련","duty":"휴무"}]}'
);
export async function readCrewColumn(imagePath) {
  if (!imagePath || !fs.existsSync(imagePath)) return null;
  if (claudeBudgetLeft() <= 0) { console.warn('[claude] 캡 도달 — 조 판독 스킵'); return null; }
  let out;
  try { out = await runClaude(`${CREW_COL_PROMPT}\nImage path: ${imagePath}`, '조판독'); }
  catch (e) { console.error('[claude] 조 판독 오류:', e.message); return null; }
  bumpCalls();
  const m = String(out || '').match(/\{[\s\S]*\}/); if (!m) return null;
  try {
    const j = JSON.parse(m[0]);
    const rows = (Array.isArray(j.rows) ? j.rows : [])
      .map((r) => ({ name: String(r?.name || '').replace(/\([^)]*\)/g, '').replace(/\s/g, '').trim(), duty: String(r?.duty || '').trim() }))
      .filter((r) => /^[가-힣]{2,4}$/.test(r.name));
    return rows;
  } catch { return null; }
}

// ── 이름별 1대1 확인(12/8) ───────────────────────────────────────────────
//  본 판독은 명단을 통째로 읽는다. 여기서는 회원 한 사람 한 사람의 이름을 주고 '이 이름이 어느 부 몇 번 칸에
//  찍혀 있나'를 따로 찾게 한다. 회원 전원을 한 번의 호출에 묶는다(하루 상한 보호) — 1번 회원도 똑같이.
//  crops: [{ part:'1', path }] · names: ['김홍구', ...]
//  돌려주는 것: { '김홍구': [{ part:'2', no:39, cell:'김홍구' }], ... } 또는 null(못 함)
const NAME_CHECK_PROMPT = (crops, names) => (
  'Read EACH of the local images below with the Read tool. Each is the section of ONE part (부) of a Korean golf caddie '
  + 'assignment board (배치표). Each section has one or two vertical [순번 이름] roster columns (a printed number, then a name).\n'
  + crops.map((c) => `- ${c.part}부 image: ${c.path}`).join('\n') + '\n'
  + 'TASK: For EACH name in the list below, search EVERY roster column in EVERY image and report every row where that exact '
  + 'name is printed. A name may appear 0 times, once, or in more than one part. For each hit, give the part, the printed 순번 '
  + 'number on that same row, and the full cell text exactly as printed (keep tags like (54)/(1,3)/(조출)/(후출)/(찾근) and any '
  + 'second substitute name in the cell, e.g. 남재권(정민철) or 차은경(1,3)구경은). Count a name as present when it is the main '
  + 'name OR the substitute name in a cell. Look at the roster columns only — ignore tee-time tables and crew grids.\n'
  + 'Do NOT guess. If a name is not printed anywhere, return an empty list for it. Do not return names that are not in the list.\n'
  + `NAMES: ${JSON.stringify(names)}\n`
  + 'Output STRICT JSON only, no prose: {"found":{"<name>":[{"part":2,"no":39,"cell":"<exact cell>"}], ...one key for EVERY name...}}'
);
export async function readNamesOnBoard(crops, names) {
  const ok = (crops || []).filter((c) => c && c.path && fs.existsSync(c.path));
  if (!ok.length || !Array.isArray(names) || !names.length) return null;
  if (claudeBudgetLeft() <= 0) { console.warn(`[claude] 하루 하드캡(${DAILY_CAP}) 도달 — 이름 확인 스킵`); return null; }
  let out;
  try { out = await runClaude(NAME_CHECK_PROMPT(ok, names), '이름확인'); }
  catch (e) { console.error('[claude] 이름 확인 오류:', e.message); return null; }
  bumpCalls();
  const m = String(out || '').match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    const j = JSON.parse(m[0]);
    const f = j && typeof j.found === 'object' ? j.found : null;
    if (!f) return null;
    const res = {};
    for (const n of names) {
      const arr = Array.isArray(f[n]) ? f[n] : [];
      res[n] = arr.map((h) => ({ part: String(h?.part ?? '').replace(/\D/g, ''), no: Number(h?.no) || 0, cell: String(h?.cell || '').trim() }))
        .filter((h) => /^[123]$/.test(h.part) && h.no > 0);
    }
    return res;
  } catch { return null; }
}

// 텍스트-only 클로드 호출(구두 변동 해석 등). 하루 캡 공유 — 폭주 방지. 예산 없으면 null.
export async function runClaudeText(prompt) {
  if (claudeBudgetLeft() <= 0) { console.warn(`[claude] 하루 하드캡(${DAILY_CAP}) 도달 — 텍스트 호출 스킵`); return null; }
  bumpCalls();
  try { return await runClaude(prompt, '텍스트'); }
  catch (e) { console.error('[claude] 텍스트 호출 오류:', e.message); return null; }
}

// ★타임아웃 누적 계수 — 판독기(boardreader)가 '지금 Claude가 느리다'를 감지해 풀 재시도를 완화하는 신호.
//  단조 증가(리셋 불필요) — 소비 측은 한 시도 전후의 '델타'만 본다.
let _claudeTimeouts = 0;
export function claudeTimeouts() { return _claudeTimeouts; }

// ── 호출 시간 기록 ────────────────────────────────────────────────────
//  ★타임아웃을 몇 초로 잡아야 하는지는 재봐야 안다. 그런데 이 파일은 한 번도 '얼마나 걸렸나'를
//   남기지 않았다 — 그래서 타임아웃이 뜰 때마다 원인을 추측할 수밖에 없었고, 로그의 타임아웃 줄이
//   오늘 것인지 지난주 것인지조차 알 수 없었다(실제로 그것 때문에 한 번 틀리게 진단했다).
//  이제 호출마다 걸린 시간·성패·종류를 날짜와 함께 남긴다. tools/claudetime.mjs가 그걸 표로 읽는다.
//  ★느린 호출은 타임아웃이 나기 전에 먼저 말한다 — 한도의 60%를 넘으면 그때 경고한다.
//   타임아웃은 '갑자기' 나지 않는다. 그 전에 느려지는 구간이 있고, 그걸 보면 손 쓸 시간이 생긴다.
const SLOW_RATIO = 0.6;
function noteCall(kind, ms, ok, extra = {}) {
  try { appendJSONL('claude-calls.jsonl', { at: Date.now(), kind, ms, ok, capMs: CLAUDE_TIMEOUT_MS, ...extra }); }
  catch { /* 기록 실패가 판독을 막지는 않는다 */ }
  if (ok && ms > CLAUDE_TIMEOUT_MS * SLOW_RATIO) {
    console.warn(`[claude] 느린 호출 — ${kind} ${Math.round(ms / 1000)}초 (한도 ${Math.round(CLAUDE_TIMEOUT_MS / 1000)}초의 ${Math.round((ms / CLAUDE_TIMEOUT_MS) * 100)}%)`);
  }
}

// ── 타임아웃 재시도 ──────────────────────────────────────────────────
//  ★실측(8/19, 3부 배치표 43KB): 홀리스틱 판독은 62·91·124초에 끝났다. 한도는 600초 —
//   이미 실측 최장의 5배다. 그러니 600초를 넘긴 호출은 '느린 것'이 아니라 '매달린 것'이고,
//   한도를 더 올리면 낫는 게 아니라 그만큼 더 오래 멈춰 있게 된다(재확인 루프가 recheckBusy로
//   막혀 그 시간 내내 새 배치표를 못 읽는다). 매달림의 약은 기다림이 아니라 다시 부르기다.
//  ★재시도는 한 번만, 타임아웃일 때만. exit 코드나 spawn 실패는 다시 불러도 같은 이유로 죽는다.
//  ★재시도 한도는 더 짧게 잡는다(실측 최장의 약 2배). 첫 판이 매달렸는데 두 번째까지 10분을
//   더 기다리면, 고치려던 '파이프라인이 오래 잡히는' 문제를 오히려 키운다.
const RETRY_ON = () => !['0', 'false', 'no', 'off'].includes(String(process.env.CLAUDE_RETRY_ON_TIMEOUT ?? '1').toLowerCase());
const RETRY_TIMEOUT_MS = Number(process.env.CLAUDE_RETRY_TIMEOUT_MS || 240000);

// 다시 부를 것인가 — 순수 판정(테스트가 이걸 표로 확인한다).
export function shouldRetry({ why, attempt, budgetLeft, on = true }) {
  if (!on) return false;
  if (why !== 'timeout') return false;          // 매달림만 다시 부른다
  if (attempt >= 2) return false;               // 한 번만
  return budgetLeft > 0;                        // 하루 상한이 남아 있을 때만
}

// ★로그인 풀림 — 2026-11-07 새벽 서버 Claude 로그인이 풀린 뒤 이틀 동안 배치표를 한 장도 못 읽었다.
//  풀리면 claude 는 1초 만에 "Not logged in · Please run /login" 한 줄을 정상 종료로 내놓는다.
//  타임아웃도 오류도 아니라서 '판독 실패'로만 쌓였고, 아무도 원인을 몰랐다. 짧은 답에서 이 말을 잡아 따로 알린다.
const AUTH_LOST_RE = /Not logged in|Please run \/login|OAuth token (?:has )?expired|Invalid API key|authentication_error/i;
let _onAuthLost = null;
export function onClaudeAuthLost(fn) { _onAuthLost = fn; }

// ★무거운 호출(부 통째 판독) 한도 — 가배치처럼 작은 미리보기 사진은 통째 판독이 10분 넘게 매달린다(12/17).
//  이 안에서 부르면 홀리스틱·부판독은 capMs 한 번만(재시도 없음) 기다리고, 가벼운 호출은 그대로다.
const _heavyCap = new AsyncLocalStorage();
export function withHeavyCap(capMs, fn) { return _heavyCap.run({ capMs }, fn); }
const HEAVY_KIND_RE = /^(홀리스틱|부판독)/;

async function runClaude(prompt, kind = '기타') {
  const hc = _heavyCap.getStore();
  if (hc && HEAVY_KIND_RE.test(kind)) return runClaudeOnce(prompt, kind, hc.capMs, 1);
  try {
    return await runClaudeOnce(prompt, kind, CLAUDE_TIMEOUT_MS, 1);
  } catch (e) {
    const why = e.message === '타임아웃' ? 'timeout' : 'other';
    if (!shouldRetry({ why, attempt: 1, budgetLeft: claudeBudgetLeft(), on: RETRY_ON() })) throw e;
    console.warn(`[claude] ${kind} 타임아웃 → 한 번 다시 부릅니다(한도 ${Math.round(RETRY_TIMEOUT_MS / 1000)}초)`);
    bumpCalls();                                 // 재시도도 실제 호출이다 — 상한은 호출 수를 센다
    return await runClaudeOnce(prompt, kind, RETRY_TIMEOUT_MS, 2);
  }
}

function runClaudeOnce(prompt, kind, capMs, attempt) {
  return new Promise((resolve, reject) => {
    const t0 = Date.now();
    // --allowedTools Read = 읽기 전용(파일 수정·실행 불가). 헤드리스 안전.
    const p = spawn(CLAUDE_BIN, ['-p', prompt, '--allowedTools', 'Read'], {
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env },
      cwd: os.tmpdir(),
    });
    let out = '', err = '';
    const timer = setTimeout(() => {
      p.kill('SIGKILL'); _claudeTimeouts += 1;
      noteCall(kind, Date.now() - t0, false, { why: 'timeout', got: out.length, attempt, capMs });
      console.error(`[claude] 타임아웃 — ${kind} ${Math.round((Date.now() - t0) / 1000)}초 (한도 ${Math.round(capMs / 1000)}초, ${attempt}번째 시도, 받은 글자 ${out.length})`);
      reject(new Error('타임아웃'));
    }, capMs);
    p.stdout.on('data', (d) => { out += d; });
    p.stderr.on('data', (d) => { err += d; });
    p.on('error', (e) => { clearTimeout(timer); noteCall(kind, Date.now() - t0, false, { why: 'spawn', msg: String(e.message).slice(0, 80) }); reject(e); });
    p.on('close', (code) => {
      clearTimeout(timer);
      const ms = Date.now() - t0;
      if ((out.length < 300 && AUTH_LOST_RE.test(out)) || (err.length < 600 && AUTH_LOST_RE.test(err))) {
        noteCall(kind, ms, false, { why: 'auth' });
        console.error('[claude] ★로그인 풀림 — 서버 Claude 를 다시 로그인해야 배치표를 읽습니다');
        try { if (_onAuthLost) _onAuthLost(); } catch { /* 알림 실패가 판독 흐름을 막지 않게 */ }
        return reject(new Error('로그인 풀림'));
      }
      if (code !== 0 && !out.trim()) {
        noteCall(kind, ms, false, { why: `exit${code}`, msg: err.slice(0, 80) });
        return reject(new Error(`claude exit ${code}: ${err.slice(0, 200)}`));
      }
      noteCall(kind, ms, true, { bytes: out.length, attempt });
      resolve(out);
    });
  });
}
