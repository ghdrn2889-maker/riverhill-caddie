// ══ 전원 근무 장부 — 그날 본배치표에 선 사람 '전부'의 근무를 날마다 한 장씩 남긴다(12/31 사용자, 2027-01-01부터) ══
//  왜: 지금까지 근무 기록은 회원 일지(data/users/<id>/journal.json)뿐이라, 가입하지 않은 사람은 아무것도 안 남았다.
//   여기 남겨 두면 누가 해 중간에 가입해도, 관리자가 본인임을 확인하면 1월 1일부터의 근무·캐디피가 일지와 정산에 채워진다(fillMembers).
//  기준은 '배치표'다. 배치표 + 댓글로 반영된 대바 + 회원이 앱에 적은 대바까지만 안다.
//   아무 데도 안 남긴 대바는 알 수 없다 — 그래서 화면에는 늘 '배치표 기준'이라고 적는다.
//  지키는 것:
//   · 읽기만 한다. 배치표 저장소·회원 카드·알림에는 아무것도 안 쓴다. 회원 일지는 '빈 날'만 채운다.
//   · 누가 섰는지 모르는 칸은 세지 않고 표시한다(flags). 배치표를 못 받은 날도 빈 날로 드러낸다(missing).
//   · 지난 날은 다음 날 아침 6시에 잠근다. 그 뒤엔 관리자가 배치표를 고쳤거나 회원이 대바를 적은 것만 받는다.
//  파일: data/year-work/YYYY-MM-DD.json (이름이 들어 있다 — 깃·바깥 전송 금지)
import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR, loadJSON, saveJSON, loadUserJSON, saveUserJSON } from './store.mjs';
import { readParts } from './partboard.mjs';
import { applySelfSwaps, readCell } from './forecast.mjs';
import { swapsOfDay } from './selfswap.mjs';
import { isPartClosed } from './closure.mjs';
import { danbuPartOn } from './danbudays.mjs';
import { OFFICIAL_ROSTER } from './roster-official.mjs';
import { activeMembers } from './users.mjs';
import { feeFor, effPartsFor, hasDayPartsOverride } from './ledger.mjs';
import * as journal from './journal.mjs';
import * as wd from './workday.mjs';

export const START = process.env.YEAR_WORK_FROM || '2027-01-01';
const SUB = 'year-work', DIR = path.join(DATA_DIR, SUB);
const LOCK_H = 30;        // 그날 0시부터 30시간(다음 날 아침 6시) 뒤 잠근다
const LATE_DAYS = 14;     // 잠근 뒤에도 회원이 적은 대바·휴장 통보를 살피는 날 수
const PARTS = ['1', '2', '3'];
const isISO = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
const dayMs = (iso) => Date.parse(`${iso}T00:00:00+09:00`);
const isoOf = (ms) => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const bare = (s) => String(s || '').replace(/\([^)]*\)/g, '').replace(/\s/g, '');
const isName = (s) => /^[가-힣]{2,5}$/.test(s);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const slim = (b) => ({
  roster: b.roster.map((c) => String(c || '')), cut: Number(b.cut) || 0, teams: Number(b.teamCount) || 0,
  grid: (b.teeGrid || []).filter((g) => g && g.time).map((g) => ({ pos: Number(g.pos), time: g.time, course: g.course || '', ...(g.alt && g.alt.time !== g.time ? { alt: g.alt } : {}) })),
  articleId: String(b.partArticleId || b.articleId || ''), adminAt: Number(b.adminCorrected && b.adminCorrected.at) || 0,
});

// ── 하루 셈 — 저장해 둔 배치표 한 장에서 사람마다 무엇을 했나. 바깥을 안 본다(같은 입력이면 늘 같은 답) ──
const OFF_KIND = (v) => (/휴가|연차/.test(v) ? '휴가' : /병가|격리/.test(v) ? '병가' : /휴무|월차|반차/.test(v) ? '휴무' : '');
export function countDay(d) {
  const people = {}, flags = [];
  const P = (n) => people[n] || (people[n] = { w: {}, s: {} });
  const closed = new Set(d.closed || []);
  const seen = [], gave = new Set();
  for (const p of PARTS) {
    const b = (d.boards || {})[p];
    if (!b || closed.has(p) || !b.cut) continue;
    // 두 부의 줄이 글자까지 똑같으면 한 장을 두 번 읽은 것이다(12/22 지워진 1부) — 시각이 있는 쪽만 센다
    const twin = seen.find((x) => same(x.b.roster, b.roster));
    if (twin) { flags.push({ part: p, why: 'twin' }); if (twin.b.grid.length || !b.grid.length) continue;
      for (const n of Object.keys(people)) { delete people[n].w[twin.p]; delete people[n].s[twin.p]; } }
    seen.push({ p, b });
    const list = (d.swaps || {})[p] || [];
    const sw = applySelfSwaps(b.roster, list), told = new Set(list.flatMap((x) => [Number(x.to), Number(x.from)]));
    if (b.cut > b.roster.length) flags.push({ part: p, why: 'short', n: b.cut - b.roster.length });
    sw.roster.forEach((c, i) => {
      const pos = i + 1, r = readCell(c), work = pos <= b.cut;
      let who = bare(r.occ), owner = bare(r.holder);
      if (!isName(who) && isName(owner)) { who = owner; owner = ''; }
      if (sw.unsure.includes(pos) || !isName(who)) { if (work) flags.push({ part: p, pos, why: 'unsure' }); return; }
      if (owner && owner !== who) gave.add(owner);
      const o0 = bare(readCell(b.roster[i]).occ); if (told.has(pos) && o0 !== who && isName(o0)) gave.add(o0);
      const me = P(who);
      if (!work) { if (!me.s[p]) me.s[p] = pos; return; }
      if (me.w[p]) { flags.push({ part: p, pos, why: 'twice', name: who }); return; }   // 한 부에 두 칸 — 한 번만 센다
      const g = b.grid.find((x) => x.pos === pos) || {};
      me.w[p] = { pos, tee: g.time || '', course: g.course || '', ...(g.alt ? { alt: g.alt } : {}), by: told.has(pos) ? 'self' : owner && owner !== who ? 'swap' : 'board' };
      if (!g.time) flags.push({ part: p, pos, why: 'notee' });
      if (!OFFICIAL_ROSTER.includes(who)) flags.push({ part: p, pos, why: 'newname', name: who });
    });
  }
  // 근태칸 — 일한 부가 있으면 일한 게 이긴다(당번이라도 나갔으면 근무다)
  const crew = d.crew || null;
  for (const [n0, v0] of Object.entries(crew || {})) {
    const n = bare(n0), v = String(v0 || ''); if (!isName(n)) continue;
    if (/당번|벌당/.test(v)) P(n).duty = /벌당/.test(v) ? '벌당' : '당번';
    const k = OFF_KIND(v); if (k && !Object.keys(P(n).w).length) P(n).off = k;
  }
  for (const n of gave) { const x = P(n); if (!Object.keys(x.w).length && !Object.keys(x.s).length && !x.off) x.off = '대바'; }
  // 명단엔 있는데 줄에도 근태칸에도 없다 = 배치 휴무. 근태칸을 제대로 읽은 날만 그렇게 말할 수 있다.
  if (crew && Object.keys(people).length && seen.length) for (const n of OFFICIAL_ROSTER) if (!people[n]) people[n] = { w: {}, s: {}, off: '배치' };
  return { people, flags };
}

// ── 장부 읽기 — 바뀐 파일만 다시 읽는다 ──
const memo = new Map();
export function loadDay(iso) {
  if (!isISO(iso)) return null;
  const f = path.join(DIR, `${iso}.json`);
  try {
    const m = fs.statSync(f).mtimeMs, c = memo.get(iso);
    if (c && c.m === m) return c.d;
    const d = JSON.parse(fs.readFileSync(f, 'utf8')); memo.set(iso, { m, d }); return d;
  } catch (e) { if (e.code !== 'ENOENT') console.error(`[전원 장부] ${iso} 못 읽음:`, e.message); return null; }
}
export function listDays(from = START, to = '9999') {
  try { return fs.readdirSync(DIR).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).map((f) => f.slice(0, 10)).filter((x) => x >= from && x <= to).sort(); } catch { return []; }
}

// ── 1분마다 — 지금 걸린 배치표를 그날 장부에 옮긴다. 돌려주는 값 = 바뀐 날들 ──
export function observe({ now = Date.now(), parts = null, crewAll = null } = {}) {
  const live = parts || readParts(), today = isoOf(now), out = [];
  const crews = crewAll || loadJSON('rollcall-crew.json', {}) || {};
  const isos = new Set(Object.values(live).map((b) => b && b.targetISO).filter(isISO));
  for (let i = 0; i <= LATE_DAYS; i++) isos.add(isoOf(now - i * 864e5));
  for (const iso of [...isos].sort()) {
    if (iso < START) continue;
    const old = loadDay(iso), locked = now > dayMs(iso) + LOCK_H * 3600e3;
    const d = old ? { ...old, boards: { ...old.boards } } : { iso, v: 1, boards: {}, closed: [], swaps: {}, crew: null, log: [] };
    const empty = !old || !Object.keys(old.boards || {}).length;
    const has = Object.values(live).some((b) => b && b.targetISO === iso), why = [];
    for (const p of PARTS) {
      const b = live[p], prev = d.boards[p];
      if (b && b.targetISO === iso && Array.isArray(b.roster) && b.roster.length) {
        const cur = slim(b);
        // 잠근 뒤엔 관리자 고침만. 단 그날 장부가 아예 비어 있으면(서버가 꺼져 있던 날) 아직 걸려 있는 표라도 받는다
        if (same(cur, prev) || (locked && !empty && !(cur.adminAt > (prev ? prev.adminAt : 0)))) continue;
        d.boards[p] = cur; why.push(`${p}부 ${prev ? (cur.adminAt > prev.adminAt ? '관리자 고침' : '바뀜') : '첫 기록'}`);
      } else if (!locked && prev && has && !(b && b.targetISO > iso)) {
        // 그날 배치표가 아직 걸려 있는데 이 부만 사라졌다 = 잘못 읽어 지운 부. 다음 날 표에 밀려난 것이면 남긴다.
        delete d.boards[p]; why.push(`${p}부 지움`);
      }
    }
    const recent = now - dayMs(iso) < LATE_DAYS * 864e5;
    if (recent) {
      const closed = PARTS.filter((p) => isPartClosed(iso, p)), sw = swapsOfDay(iso), crew = crews[iso.replace(/-/g, '')];
      if (!same(closed, d.closed)) { d.closed = closed; why.push('휴장'); }
      const db = danbuPartOn(iso); if (db !== (d.danbu || '')) { d.danbu = db; why.push('단부제'); }   // 원래 장부는 60일만 남아 여기 같이 적는다
      if (!same(sw, d.swaps)) { d.swaps = sw; why.push('회원이 적은 대바'); }
      if (crew && Object.keys(crew).length >= 5 && !(locked && d.crew) && !same(crew, d.crew)) { d.crew = crew; why.push('근태칸'); }
    }
    if (!why.length || (!Object.keys(d.boards).length && !d.closed.length)) continue;
    Object.assign(d, countDay(d));
    d.log = [...(d.log || []), { at: now, why: why.join(', '), rounds: roundsIn(d) }].slice(-60);
    d.at = now;
    fs.mkdirSync(DIR, { recursive: true });
    saveJSON(`${SUB}/${iso}.json`, d); memo.delete(iso); out.push(iso);
    if (iso <= today || !old) console.log(`📒 [전원 장부] ${iso} ${why.join(', ')} — 근무 ${roundsIn(d)}번${d.flags.length ? ` · 확인할 칸 ${d.flags.length}` : ''}`);
  }
  return out;
}
const roundsIn = (d) => Object.values(d.people || {}).reduce((a, x) => a + Object.keys(x.w).length, 0);

// 줄이나 근태칸에 한 번이라도 나온 사람들. 명단에만 있고 한 번도 안 나온 사람(떠난 사람·미출근)의 '배치 휴무'는 근거가 없어 안 쓴다.
function everSeen(days) {
  const s = new Set();
  for (const iso of days) for (const [n, x] of Object.entries((loadDay(iso) || {}).people || {})) if (x.off !== '배치') s.add(n);
  return s;
}

// ── 회원 일지의 빈 날 채우기 — 가입 전 날들 포함. 이미 기록이 있는 날·회원이 지운 날은 건드리지 않는다 ──
//  ★가입(또는 이름 바꿈) 전 날들은 관리자가 '본인이 맞다'고 확인한 뒤에만 연다(12/31 사용자) — 남의 이름으로 가입해 그 사람 수입을 보는 일을 막는다.
//   as = 이 계정이 그 이름을 쓰기 시작한 날(처음 본 날). 그날부터는 확인 없이 채운다.
//   확인은 운영 모니터만 적는다(data/year-open.json). 두 프로그램이 한 파일을 같이 쓰지 않게 갈라 둔다.
const FILL = 'year-fill.json', OPEN = 'year-open.json';
const isOpen = (id, name) => { const r = (loadJSON(OPEN, {}) || {})[id]; return !!r && r.name === name; };
const usable = (d) => !!d && (d.closed || []).length !== 3 && Object.keys(d.boards || {}).length > 0;   // 휴장은 휴무가 아니다
export function openPast(id, name, now = Date.now()) {
  const n = bare(name); if (!id || !isName(n)) return false;
  const all = loadJSON(OPEN, {}) || {}; all[id] = { name: n, at: now }; saveJSON(OPEN, all); return true;
}
export function forgetPast(id) { const all = loadJSON(OPEN, {}) || {}; if (all[id]) { delete all[id]; saveJSON(OPEN, all); } }
export function openStamp() { try { return fs.statSync(path.join(DATA_DIR, OPEN)).mtimeMs; } catch { return 0; } }
// 이 이름으로 장부에 남은 지난 날 수(근무·스페어·쉰 날)
export function pastDays(name, before = isoOf(Date.now())) {
  const n = bare(name), days = listDays(START, before).filter((x) => x < before);
  return days.length && everSeen(days).has(n) ? days.filter((iso) => { const d = loadDay(iso), x = usable(d) && (d.people || {})[n]; return x && entryOf(iso, x); }).length : 0;
}
// 회원 카드에 보일 것: { locked: 잠긴 날 수, open: 확인했는지 }
export function pastState(id, name) {
  const n = bare(name), f = loadUserJSON(id, FILL, null) || {}, open = isOpen(id, n);
  const since = f.as && f.as.name === n ? f.as.since : isoOf(Date.now());
  return { open, locked: open ? 0 : pastDays(n, since) };
}
export function noteRemoved(iso, uid) {
  if (!isISO(iso) || iso < START) return;
  const f = loadUserJSON(uid, FILL, null) || { days: {} }; f.days[iso] = 'removed'; saveUserJSON(uid, FILL, f);
}
function entryOf(iso, x) {
  const w = Object.keys(x.w).sort(), s = Object.keys(x.s).sort();
  const kind = w.length ? 'work' : s.length ? 'spare' : (x.off || x.duty) ? 'off' : '';
  if (!kind) return null;
  const rounds = {};
  for (const p of w) { const r = x.w[p]; rounds[p] = { part: p, kind: 'work', status: r.tee ? 'assigned' : 'work', teeTime: r.tee, course: r.course, myPosition: r.pos, ...(r.alt ? { teeAlt: r.alt } : {}) }; }
  for (const p of s) if (!rounds[p]) rounds[p] = { part: p, kind: 'spare', status: 'spare', teeTime: '', course: '', myPosition: x.s[p] };
  const main = (rounds['3'] && rounds['3'].kind === 'work' && rounds['3']) || rounds[w[0]] || rounds[s[0]] || {};
  return { date: iso, kind, offType: kind === 'off' ? ({ 휴가: 'vacation', 병가: 'sick', 배치: 'board', 대바: 'board' }[x.off] || 'off') : null,
    ...(x.off === '대바' ? { dabaOut: true } : {}), status: main.status || 'off', teeTime: main.teeTime || '', course: main.course || '', myPosition: main.myPosition ?? null,
    cutoffName: '', rounds, ...(main.teeAlt ? { teeAlt: main.teeAlt } : {}), twoRounds: w.length >= 2, ...(x.duty ? { duty: { kind: x.duty, part: '' } } : {}) };
}
export function fillMembers({ now = Date.now(), only = 0, members = null } = {}) {
  const today = isoOf(now), days = listDays(START, isoOf(now - 864e5)); let n = 0;
  const seen = everSeen(days);
  for (const m of members || activeMembers()) {
    if (only && Number(m.id) !== Number(only)) continue;
    const name = bare(m.board_name); if (!isName(name)) continue;
    const f = loadUserJSON(m.id, FILL, null) || { days: {} };
    if (!f.as || f.as.name !== name) { f.as = { name, since: today }; saveUserJSON(m.id, FILL, f); }
    if (!seen.has(name)) continue;
    const open = isOpen(m.id, name); let k = 0;
    for (const iso of days) {
      if (iso >= today || f.days[iso] || (iso < f.as.since && !open)) continue;
      const d = loadDay(iso); if (!usable(d)) continue;
      const x = (d.people || {})[name], e = x && entryOf(iso, x);
      if (!e || !journal.fillDay(iso, e, m.id)) continue;
      f.days[iso] = now; k++;
    }
    if (k) { saveUserJSON(m.id, FILL, f); n += k; console.log(`📒 [전원 장부] 회원${m.id} 일지 빈 날 ${k}일 채움`); }
  }
  return n;
}

// ── 집계 — 마친 근무만. 휴가·병가는 사람별로 드러내지 않고 '쉼'으로 합친다 ──
export function yearSummary({ from = START, to = '', name = '', now = Date.now(), members = null } = {}) {
  const today = isoOf(now), end = to && to < today ? to : today, days = listDays(from, end), by = {}, flags = [], closedDays = [];
  const uid = new Map((members || activeMembers()).map((m) => [bare(m.board_name), m.id]));
  const O = (n) => by[n] || (by[n] = { name: n, member: uid.has(n), days: 0, rounds: 0, p: { 1: 0, 2: 0, 3: 0, d: 0 }, fee: 0, spare: 0, rest: 0, boardOff: 0, dabaOff: 0, duty: 0, swapped: 0, sure: 0, differ: 0 });
  const detail = [], seen = everSeen(listDays(START, today));
  for (const iso of days) {
    const d = loadDay(iso); if (!d) continue;
    if ((d.closed || []).length === 3) { closedDays.push(iso); continue; }
    for (const f of d.flags || []) flags.push({ iso, ...f });
    const danbu = d.danbu || '';
    for (const [n, x] of Object.entries(d.people || {})) {
      if (!seen.has(n)) continue;
      const ps = Object.keys(x.w).sort(), done = ps.length && wd.isSettled(iso, ps.map((p) => x.w[p].tee), now);
      if (ps.length && !done) continue;       // 아직 안 마친 오늘
      const o = O(n), fee = ps.reduce((a, p) => a + feeFor(p, iso), 0);
      if (ps.length) { o.days++; o.rounds += ps.length; o.fee += fee; for (const p of ps) o.p[String(danbu) === p ? 'd' : p]++; if (ps.some((p) => x.w[p].by !== 'board')) o.swapped++; }
      else if (iso < today) { if (Object.keys(x.s).length) o.spare++; else if (x.off === '배치') o.boardOff++; else if (x.off === '대바') o.dabaOff++; else if (x.off) o.rest++; }
      if (x.duty) o.duty++;
      let mark = '';
      if (uid.has(n)) {
        // 회원이면 본인 일지와 맞대 본다 — 직접 고쳤거나 도장을 찍은 날은 '확인', 뛴 부가 다르면 '다름'
        const j = journal.getDay(iso, uid.get(n)), jp = j && wd.isWorkDay(j) ? (effPartsFor(iso, uid.get(n)) || []).join('') : '';
        if (j && j.kind && jp !== ps.join('')) { o.differ++; mark = 'differ'; }
        else if (j && ps.length && (j.stampedAt || j.userKind || hasDayPartsOverride(iso, uid.get(n)))) { o.sure++; mark = 'sure'; }
      }
      if (name && n === name) detail.push({ iso, danbu: !!danbu, work: ps.map((p) => ({ part: p, ...x.w[p] })), spare: Object.keys(x.s), off: ps.length || Object.keys(x.s).length ? '' : ({ 배치: '배치 휴무', 대바: '대바로 쉼' }[x.off] || (x.off ? '쉼' : '')), duty: x.duty || '', fee, mark });
    }
  }
  const missing = [];
  for (let t = dayMs(from > START ? from : START); isoOf(t) <= end && isoOf(t) < today; t += 864e5) { const d = loadDay(isoOf(t)); if (!d || (!Object.keys(d.boards || {}).length && (d.closed || []).length < 3)) missing.push(isoOf(t)); }
  const rows = Object.values(by).sort((a, b) => b.rounds - a.rounds || a.name.localeCompare(b.name, 'ko'));
  return { from, to: end, days: days.length - closedDays.length, closedDays, missing, flags, rows, detail,
    total: rows.reduce((a, r) => ({ rounds: a.rounds + r.rounds, fee: a.fee + r.fee }), { rounds: 0, fee: 0 }) };
}
