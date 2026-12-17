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
const KST = 9 * 3600e3;
export const APPLY_MENU = () => String(process.env.APPLY_MENU_ID || '1');

// 종류 낱말 — 긴 것부터(당번조출이 조출로, 포인트찾근이 찾근으로 먼저 잡히지 않게)
const KINDS = [
  ['당조', /당번\s*조출|당조/],
  ['당찾', /당번\s*찾근/],
  ['포찾', /(?:포인트|[Pp])\s*찾근|포찾/],
  ['프조', /(?:프리|포인트|[Pp])\s*조출|프조/],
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
  try { const j = loadJSON('board-incremental.json', null); const e = Array.isArray(j) ? j[0] : j; for (const n of Object.keys((e && e.crewAll) || {})) s.add(String(n)); } catch { /* 정본만 */ }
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
  let mm = s.match(/(\d{1,2})\s*(?:월|\/)\s*/);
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
    return { kind: h.kind, cancel: /취소/.test(tail) };
  });
  return { name, dates, acts };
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
    if (st[a.id] && st[a.id].subject === a.subject && st[a.id].p) continue;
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
//  rank = 그 종류 안에서 살아 있는 신청 중 몇 번째로 올렸나(선착순).
export function appliesFor(iso) {
  let st = {};
  try { st = loadJSON(FILE, {}) || {}; } catch { return []; }
  const evs = [];
  for (const [id, r] of Object.entries(st)) {
    if (!r.p || !r.p.dates.includes(iso)) continue;
    for (const a of r.p.acts) evs.push({ id, ts: r.ts, name: r.p.name, kind: a.kind, cancel: a.cancel, subject: r.subject });
  }
  evs.sort((a, b) => a.ts - b.ts || (a.cancel ? 1 : 0) - (b.cancel ? 1 : 0));
  const out = [];
  for (const e of evs) {
    if (e.cancel) {
      const prev = [...out].reverse().find((x) => x.name === e.name && x.kind === e.kind && !x.cancelled);
      if (prev) { prev.cancelled = e.ts; continue; }
      out.push({ name: e.name, kind: e.kind, at: e.ts, cancelOnly: true });   // 신청 글은 못 봤지만 취소 글은 있다
      continue;
    }
    if (out.some((x) => x.name === e.name && x.kind === e.kind && !x.cancelled && !x.cancelOnly)) continue;   // 같은 신청을 두 번 올린 글 — 먼저 올린 시각이 선착순
    out.push({ name: e.name, kind: e.kind, at: e.ts });
  }
  const cnt = {};
  for (const x of out) { if (x.cancelled || x.cancelOnly) continue; cnt[x.kind] = (cnt[x.kind] || 0) + 1; x.rank = cnt[x.kind]; }
  return out;
}
