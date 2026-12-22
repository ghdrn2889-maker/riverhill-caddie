// ══ 근태 신청 글 — 카페 '휴무&조출&찾근 신청' 게시판의 제목을 날짜·사람·종류·올린 시각으로 쌓는다 ══
//  12/18 사용자: "그날 조출이나 휴무를 신청한 게시글도 파악해서 … 각 캐디가 자신이 신청한 걸 옆에 정보로
//   알려줘서 변동이 생길 수 있다는 걸 암시해야 해. 신청은 선착순으로 보통 이루어지기 때문에 누가 몇 시에
//   그 글들을 올렸나도 순서대로 체크하는 게 중요해."
//  제목만 읽는다(본문·댓글은 안 연다). 예: "김상미 12월22일 조출신청합니다", "12월21,22,23 김수룡 포인트찾근신청합니다.",
//   "김수안12월19일휴무취소 P찾근신청합니다"(한 글에 취소와 신청이 같이).
//  ★참고용이다. 경기과가 받아 줬는지는 모른다 — 근무 기록·수입·알림·배치표 판정에는 안 쓴다(순번 계산기 화면 귀띔만).
import { loadJSON, saveJSON } from './store.mjs';
import { OFFICIAL_ROSTER } from './roster-official.mjs';

const FILE = 'apply-posts.json';
const KEEP = 4000;
const PV = 2;   // 제목 읽는 법 판 — 올리면 쌓아 둔 글도 한 번 다시 읽는다(12/19: 한 제목 두 날짜)
const KST = 9 * 3600e3;
export const APPLY_MENU = () => String(process.env.APPLY_MENU_ID || '1');

// 종류 낱말 — 긴 것부터(당번조출이 조출로, 포인트찾근이 찾근으로 먼저 잡히지 않게)
const KINDS = [
  ['당조', /당번\s*조출|당조/],
  ['당찾', /당번\s*찾근/],
  ['포찾', /(?:포인트|[Pp])\s*찾근|포찾/],
  ['프조', /(?:프리|포인트|[Pp])\s*조출|프조|포조/],
  ['프리휴무', /(?:포인트\s*)?프리\s*휴무/],
  ['조출', /조출/],
  ['후출', /후출/],
  ['찾근', /찾근/],
  ['휴무', /휴무/],
  ['휴가', /휴가/],
  ['병가', /병가/],
  ['54', /54/],
];

function names() {
  const s = new Set(OFFICIAL_ROSTER);
  try { const j = loadJSON('board-incremental.json', null); for (const e of (Array.isArray(j) ? j : [j]).filter(Boolean)) for (const n of Object.keys(e.crewAll || {})) s.add(String(n)); } catch { /* 정본만 */ }   // ★모든 기억에서(12/22 — 맨 앞은 조편성표 없는 수정본일 수 있다)
  return [...s].filter((n) => n && n.length >= 2).sort((a, b) => b.length - a.length);
}

// 제목 하나 → { name, dates:[YYYY-MM-DD], acts:[{kind, cancel}] }  (못 읽으면 null)
export function parseApply(subject, ts = Date.now(), nameList = names(), writer = '') {
  let s = String(subject || '').replace(/\s+/g, ' ').trim();
  // 제목에 이름이 없으면("12월26,27일확정휴무신청합니다") 글쓴이 별명에서 찾는다
  const name = nameList.find((n) => s.includes(n)) || nameList.find((n) => String(writer || '').includes(n)) || '';
  if (!name) return null;
  s = s.replace(name, ' ');
  // 날짜: "12월22일,23일" "12/22" "12월 22 .23" "12월21,22,23" — 달 뒤에 오는 1~31 숫자들
  //  오타 '12원29', '12윌29'도 달로 본다(12/21 사용자) — 바로 뒤에 날짜 숫자가 올 때만
  let mm = s.match(/(\d{1,2})\s*(?:월|\/|[원윌](?=\s*\d))\s*/);
  let mon = 0;
  if (mm) mon = Number(mm[1]);
  else {
    // 달이 없는 제목("15일 휴무") — 올린 날 기준 다가오는 그 날로 본다
    const dm = s.match(/(\d{1,2})\s*일/); if (!dm) return null;
    const pd = new Date(ts + KST);
    mon = pd.getUTCMonth() + 1; if (Number(dm[1]) < pd.getUTCDate()) mon = mon % 12 + 1;
    mm = { index: dm.index, 0: '' };
  }
  if (mon < 1 || mon > 12) return null;
  const after = s.slice(mm.index + mm[0].length);
  const cutAt = after.search(/[가-힣]{2,}|[Pp]\s*[찾조]/);   // 종류 낱말이 시작되기 전까지가 날짜 자리
  const dpart = (cutAt >= 0 ? after.slice(0, cutAt) : after).replace(/일/g, ' ');
  const days = [...dpart.matchAll(/\d{1,2}/g)].map((m) => Number(m[0])).filter((d) => d >= 1 && d <= 31);
  if (!days.length) return null;
  const postD = new Date(ts + KST);
  const py = postD.getUTCFullYear(), pm = postD.getUTCMonth() + 1;
  const yr = mon < pm - 6 ? py + 1 : mon > pm + 6 ? py - 1 : py;
  const dates = [...new Set(days)].map((d) => `${yr}-${String(mon).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
  // 종류: 낱말이 나온 자리 순서대로, 바로 뒤(다음 낱말 전)에 '취소'가 있으면 취소
  const rest = s.slice(mm.index);
  const hits = [];
  let work = rest;
  for (const [k, re] of KINDS) {
    const g = new RegExp(re.source, 'g');
    let m;
    while ((m = g.exec(work))) {
      hits.push({ kind: k, at: m.index, end: m.index + m[0].length });
      work = work.slice(0, m.index) + ' '.repeat(m[0].length) + work.slice(m.index + m[0].length);   // 짧은 낱말이 같은 자리를 또 잡지 않게
      g.lastIndex = m.index + m[0].length;
    }
  }
  if (!hits.length) return null;
  hits.sort((a, b) => a.at - b.at);
  const acts = hits.map((h, i) => {
    const tail = rest.slice(h.end, i + 1 < hits.length ? hits[i + 1].at : undefined);
    const act = { kind: h.kind, cancel: /취소/.test(tail) };
    if (i > 0) {   // 앞 종류와 이 종류 사이에 'N일'이 또 있으면 이 종류는 그 날짜다
      const seg = rest.slice(hits[i - 1].end, h.at);
      const ds = [...seg.matchAll(/(\d{1,2})\s*일/g)].map((m) => Number(m[1])).filter((d) => d >= 1 && d <= 31);
      if (ds.length) act.dates = [...new Set(ds)].map((d) => `${yr}-${String(mon).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
    }
    return act;
  });
  // "17일 당번찾근 취소하고 18일로 변경신청" — 종류 낱말 없이 날짜만 옮기는 글: 같은 종류를 새 날짜로 신청
  {
    const last = hits[hits.length - 1], tail = rest.slice(last.end);
    const mv = tail.match(/(\d{1,2})\s*일\s*로?\s*(?:변경|옮|바꿔|바꾸)/);
    if (mv && acts[acts.length - 1].cancel && Number(mv[1]) >= 1 && Number(mv[1]) <= 31) {
      if (!acts[acts.length - 1].dates) acts[acts.length - 1].dates = dates;
      acts.push({ kind: last.kind, cancel: false, dates: [`${yr}-${String(mon).padStart(2, '0')}-${String(Number(mv[1])).padStart(2, '0')}`] });
    }
  }
  // 날짜를 따로 받은 종류가 있으면: 그 앞 종류들은 맨 앞 날짜, 그 뒤 날짜 없는 종류는 바로 앞 종류 날짜를 따른다
  if (acts.some((x) => x.dates)) { let cur = dates; for (const x of acts) { if (x.dates) cur = x.dates; else x.dates = cur; } }
  const all = [...new Set(acts.flatMap((x) => x.dates || dates))];
  return { name, dates: all, acts, pv: PV };
}

// 카페에서 받은 글 목록을 쌓는다(크롤러가 부른다). 새로 적은 글 수를 돌려준다.
export function recordApplyPosts(articles) {
  const menu = APPLY_MENU();
  const mine = (articles || []).filter((a) => a && String(a.menuId) === menu && a.id && a.subject);
  if (!mine.length) return 0;
  const st = loadJSON(FILE, {}) || {};
  const nl = names();
  let n = 0;
  for (const a of mine) {
    if (st[a.id] && st[a.id].subject === a.subject && st[a.id].p && st[a.id].p.pv === PV) continue;
    const ts = Number(a.ts) || Date.now();
    st[a.id] = { ts, subject: String(a.subject).slice(0, 120), writer: String(a.writer || '').slice(0, 30), p: parseApply(a.subject, ts, nl, a.writer) };
    n++;
  }
  if (!n) return 0;
  const keys = Object.keys(st).sort((a, b) => st[a].ts - st[b].ts);
  while (keys.length > KEEP) delete st[keys.shift()];
  saveJSON(FILE, st);
  return n;
}

// 그날(iso) 신청 — 올린 시각 순. 뒤에 온 취소는 앞의 같은 사람·같은 종류 신청을 지운다(지운 건 cancelled 로 남긴다).
//  order = 종류를 가리지 않고 그날 살아 있는 신청을 모두 합쳐 몇 번째로 올렸나(12/18 사용자: "그날 신청한
//   사람들을 종합해서 시간순으로 각각 몇 번째로 신청했는지"). 종류별 몇 번째는 한 달 쓸 수 있는 개수가
//   달마다 바뀌어 뜻이 없다.
// 쌓아 둔 글을 지금 판 읽는 법으로 한 번 다시 읽는다(제목은 그대로라 결과만 바뀜)
let _upgraded = false;
function upgradeParses(st) {
  if (_upgraded) return st;
  _upgraded = true;
  const nl = names(); let n = 0;
  for (const r of Object.values(st)) {
    if (!r || (r.p && r.p.pv === PV)) continue;
    const p = parseApply(r.subject, r.ts, nl, r.writer);
    if (p || r.p) { r.p = p; n++; }
  }
  if (n) { try { saveJSON(FILE, st); } catch { /* 다음에 다시 */ } }
  return st;
}
export function appliesFor(iso) {
  let st = {};
  try { st = loadJSON(FILE, {}) || {}; } catch { return []; }
  st = upgradeParses(st);
  const evs = [];
  for (const [id, r] of Object.entries(st)) {
    if (!r.p || !r.p.dates.includes(iso)) continue;
    r.p.acts.forEach((a, i) => { if (!(a.dates || r.p.dates).includes(iso)) return;
      evs.push({ id, ts: r.ts, i, name: r.p.name, kind: a.kind, cancel: a.cancel, subject: r.subject }); });
  }
  // 한 글 안에서는 적힌 순서대로("휴무 취소하고 프조 신청") — 시각이 같다고 신청을 취소보다 앞세우지 않는다
  evs.sort((a, b) => a.ts - b.ts || String(a.id).localeCompare(String(b.id)) || a.i - b.i);
  const out = [];
  for (const e of evs) {
    if (e.cancel) {
      // 같은 종류가 먼저, 없으면 같은 갈래(프리휴무 신청 → '휴무 취소', 프조 신청 → '조출 취소')
      const live = out.filter((x) => x.name === e.name && !x.cancelled && !x.cancelOnly).reverse();
      const prev = live.find((x) => x.kind === e.kind) || live.find((x) => kindGroup(x.kind) === kindGroup(e.kind));
      if (prev) { prev.cancelled = e.ts; continue; }
      if (out.some((x) => x.cancelOnly && x.name === e.name && kindGroup(x.kind) === kindGroup(e.kind))) continue;   // 같은 취소 글 두 번
      out.push({ name: e.name, kind: e.kind, at: e.ts, cancelOnly: true });   // 신청 글은 못 봤지만 취소 글은 있다
      continue;
    }
    if (out.some((x) => x.name === e.name && x.kind === e.kind && !x.cancelled && !x.cancelOnly)) continue;   // 같은 신청을 두 번 올린 글 — 먼저 올린 시각이 선착순
    out.push({ name: e.name, kind: e.kind, at: e.ts });
  }
  let k = 0;
  for (const x of out) { if (x.cancelled || x.cancelOnly) continue; x.order = ++k; }
  return out;
}

// ══ 한 달 셈 — 캐디마다 휴무·조출이 실제로 몇 번 나갔고, 신청했다가 몇 번 반려됐나 ══
//  12/18 사용자: "매달 리버힐 캐디들 한 명씩 구분해서 휴무가 실제로 몇 번 나갔는지 카운터 하는 게 중요하고
//   휴무를 신청했는데 그날 신청이 반려됐을 때도 마찬가지야. 조출도 원칙상 한 달에 한 번씩 … 포인트 여부에 따라
//   2번 이상 쓸 수 있기도 하다."
//  나감 = 그날 본배치 근무표(rollcall-crew.json, 이름→근무칸 글자)에 그 글자가 찍힌 날.
//  반려 = 신청 글은 살아 있는데 그날 근무표에 그 글자가 없다. 근무표를 아직 못 본 날(앞날)은 기다림.
//  한 달에 쓸 수 있는 개수는 달마다 바뀌어 관리자가 적는다(apply-quota.json).
export function kindGroup(kind) {
  if (/휴무/.test(kind)) return '휴무';
  if (/조출|당조|프조|포조/.test(kind)) return '조출';
  if (/찾|포찾/.test(kind)) return '찾근';
  return kind;
}
function statusGroup(t) {
  t = String(t || '');
  if (/휴무|프리/.test(t)) return '휴무';
  if (/조출/.test(t)) return '조출';
  if (/찾근/.test(t)) return '찾근';
  if (/후출/.test(t)) return '후출';
  return t;
}
const QUOTA_FILE = 'apply-quota.json';
export function getQuota(ym) { const q = (loadJSON(QUOTA_FILE, {}) || {})[ym]; return q && typeof q === 'object' ? q : null; }
export function setQuota(ym, q) {
  if (!/^\d{4}-\d{2}$/.test(ym)) throw new Error('달 형식');
  const all = loadJSON(QUOTA_FILE, {}) || {};
  const v = {};
  for (const g of ['휴무', '조출']) { const n = Number(q && q[g]); if (Number.isFinite(n) && n >= 0 && n <= 31) v[g] = Math.round(n); }
  if (Object.keys(v).length) all[ym] = v; else delete all[ym];
  saveJSON(QUOTA_FILE, all);
  return all[ym] || null;
}
const GROUPS = ['휴무', '조출', '찾근', '후출'];
// ym = 'YYYY-MM' → { ym, quota, since:'YYYY-MM-DD'|'', days, people:{이름:{휴무:{out,ask,no,wait},…}} }
export function monthTally(ym) {
  let crew = {}, st = {};
  try { crew = loadJSON('rollcall-crew.json', {}) || {}; } catch { /* 없음 */ }
  try { st = loadJSON(FILE, {}) || {}; } catch { /* 없음 */ }
  const pre = ym.replace('-', '');
  const seen = Object.keys(crew).filter((k) => k.startsWith(pre)).sort();
  const people = {};
  const cell = (n, g) => ((people[n] || (people[n] = {}))[g] || (people[n][g] = { out: 0, ask: 0, no: 0, wait: 0 }));
  for (const k of seen) for (const [n, t] of Object.entries(crew[k] || {})) { const g = statusGroup(t); if (GROUPS.includes(g)) cell(n, g).out++; }
  // 그달 날짜에 걸린 신청 — 날짜마다 취소를 걸러 살아 있는 것만
  const isos = new Set();
  for (const r of Object.values(st)) for (const d of (r.p && r.p.dates) || []) if (d.startsWith(ym)) isos.add(d);
  for (const iso of isos) {
    const key = iso.replace(/-/g, ''), rec = crew[key];
    const done = new Set();
    for (const a of appliesFor(iso)) {
      if (a.cancelled || a.cancelOnly) continue;
      const g = kindGroup(a.kind); if (!GROUPS.includes(g)) continue;
      const id = a.name + '|' + g; if (done.has(id)) continue; done.add(id);   // 당조와 조출을 같이 써도 하루 한 번
      const c = cell(a.name, g); c.ask++;
      if (!rec) c.wait++;
      else if (statusGroup(rec[a.name]) !== g) c.no++;
    }
  }
  return { ym, quota: getQuota(ym), since: seen.length ? `${seen[0].slice(0, 4)}-${seen[0].slice(4, 6)}-${seen[0].slice(6)}` : '', days: seen.length, people };
}
