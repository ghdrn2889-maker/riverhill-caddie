// ══ 순번 계산기 — "내 순번이 일이 될까" ═════════════════════════════════════════
//  관리자 모니터 전용(/forecast). 회원 앱·알림과는 이어져 있지 않다(사용자 2026-11-23
//  "예약 수집은 다시 켜는데 앱과의 연결은 끊고 이 대시보드에만 넣어").
//
//  두 가지를 센다.
//   ① 스페어 칸마다 '일 될 가능성' — 배치표가 올라온 뒤 그 부 예약이 몇 팀 더 늘었나(지난 기록).
//      늘어난 팀 수는 '두 시각의 예약 수 차이'라, 시간표에 없는 칸을 찬 칸으로 잘못 세는 문제가 빼기에서 지워진다.
//   ② 앞으로 며칠 부별 예상 팀 수 — 지금 예약 수 + (지난 날들이 같은 시점부터 배치표까지 더 늘어난 만큼).
//      이건 예약 수 그 자체를 쓰므로, 고정 시간표와 그날 시간표가 어긋나는 날은 계산하지 않는다.
//  ★3부는 둘 다 계산하지 않는다 — 해가 짧아진 9월부터 안 여는 칸을 찬 칸으로 센다(고치는 중).
import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR, loadJSON, saveJSON, appendJSONL } from './store.mjs';
import { buildBoardsView } from './boardsview.mjs';
import { swapsFor } from './selfswap.mjs';
import { isPartClosed, isDayClosed } from './closure.mjs';
import { danbuPartOn } from './danbudays.mjs';
import { loadSnapshot, fixedSlots, holdSlots, flexSlots, frameFor } from './kakaogolf.mjs';
import { teeHealth } from './teescanner.mjs';
import { offRateSamples, badgeSamples } from './daystaff.mjs';
import { appliesFor, monthTally, kindGroup } from './applyposts.mjs';
import { pastYears, wxHistory, winterRef, winterLeave, isHoliday } from './teamhist.mjs';
// 그날 동계휴가로 새로 빠지는 사람 몫(줄 L명 중) — 누군지는 몰라 줄 전원에 고르게 나눈다.
//  배치표 날에 이미 휴가인 사람은 조편성표 '휴가'로 줄에서 빠져 있으니(LONG_OFF), 그날보다 늘어난 건수만 센다(휴가는 덩어리로 이어진다 — 12/20 사용자).
const leaveExtra = (ymd, baseYmd, L) => (L ? Math.min(0.5, Math.max(0, winterLeave(ymd) - winterLeave(baseYmd)) / L) : 0);
const withLeave = (q, e) => 1 - (1 - q) * (1 - e);
// ★이름 있는 동계휴가 신청(서버 전용 data/winter-leave-names.json, 깃·화면 금지 — 12/20 사용자 동의).
//  [{name, from:'YYYYMMDD', to:'YYYYMMDD'}]. 그 기간엔 그 사람을 줄에서 정확히 뺀다. 이름이 줄(조편성표)에 없는 건만 인원수로 센다.
function namedLeave() { try { const j = loadJSON('winter-leave-names.json', null); return j && Array.isArray(j.list) ? j.list : null; } catch { return null; } }
const onLeave = (e, ymd) => e.from <= ymd && ymd <= e.to;

const KST = 9 * 3600e3;
const isoOfMs = (ms) => new Date(ms + KST).toISOString().slice(0, 10);
const ymdOfISO = (iso) => String(iso || '').replace(/-/g, '');
const dayStart = (ymd) => Date.parse(`${ymd.slice(0, 4)}-${ymd.slice(4, 6)}-${ymd.slice(6, 8)}T00:00:00+09:00`);
const partOfKey = (k) => { const [h, m] = String(k).split('|')[0].split(':').map(Number); const t = h * 60 + m; return t < 600 ? '1' : t < 900 ? '2' : '3'; };
// 단부제 날은 첫 칸이 10시보다 이를 수 있다(1/1 09:55) — 9시 30분부터는 그 하나뿐인 부로 센다. 안 그러면 1팀이 1부로 새어 빠진다.
const isDanbuYmd = (ymd) => { try { return frameFor(String(ymd)).variant === '단부제'; } catch { return false; } };
const partOn = (k, danbu) => { const p = partOfKey(k); if (p !== '1' || !danbu) return p;
  const [h, m] = String(k).split('|')[0].split(':').map(Number); return h * 60 + m >= 570 ? '2' : '1'; };
// 예상을 숫자 하나로 말해도 되는가(12/27 사용자 승인) — 견준 지난 날이 5일이 안 되거나 위아래가 크게 벌어지면 범위로 보여 준다
const isWide = (x) => x.pred != null && x.lo != null && x.hi > x.lo && ((x.n != null && x.n < 5) || x.hi - x.lo >= Math.max(6, x.pred * 0.4));
const PART_START = { 1: '06:00', 2: '10:30' };
const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
// 평일 공휴일은 주말만큼 붐빈다(지난 자료 중간값 94팀 대 주말 95·보통 평일 61) — 주말 묶음으로 본다(12/20)
const wkType = (ymd) => { const d = new Date(dayStart(ymd) + KST).getUTCDay(); return (d === 0 || d === 6 || isHoliday(ymd)) ? '주말' : '평일'; };

const quant = (arr, q) => { const b = arr.slice().sort((x, y) => x - y); if (!b.length) return 0; return b[Math.min(b.length - 1, Math.floor(q * b.length))]; };

// ── 예약 기록·정답(배치표 팀 수) 읽기 — 파일이 바뀌었을 때만 다시 읽는다 ──────────────
let _cache = { sig: '', series: null, truth: null };
// ★예약 기록이 엉터리였던 날들 — 12/1부터 티오프 틀이 바뀌었는데 기준표는 여름표라 한 칸도 안 맞았다.
//  겨울표를 넣은 12/17까지의 '찬 칸 수'는 틀로 센 숫자라, 배우는 데(지난 날들의 늘어난 팀 수)도 채점에도 안 쓴다.
const SERIES_BAD = [['20261201', '20261217']];
const badDay = (ymd) => SERIES_BAD.some(([a, b]) => ymd >= a && ymd <= b);
// ★틀을 바꾸기 전 기록은 버린다(12/20 백테스트) — 12/18 이후 날짜에도 12/7~12/17에 여름표로 센 찬 칸 기록이 앞쪽에 남아
//  그 시점 예약 수가 엉터리였다(12/18 전날 낮 '38팀' → 배치 29). 겨울표로 다시 센 12/17 21:5x 기록부터가 출발점.
const SERIES_CUT = [['20261218', Date.parse('2026-12-17T21:00:00+09:00')]];
const cutAt = (ymd) => { let t = 0; for (const [a, at] of SERIES_CUT) if (ymd >= a) t = Math.max(t, at); return t; };
function sigOf(f) { try { const s = fs.statSync(path.join(DATA_DIR, f)); return `${s.size}:${s.mtimeMs}`; } catch { return '0'; } }
function readLines(f, fn) {
  let txt = '';
  try { txt = fs.readFileSync(path.join(DATA_DIR, f), 'utf8'); } catch { return; }
  for (const l of txt.split('\n')) { if (!l) continue; let j; try { j = JSON.parse(l); } catch { continue; } fn(j); }
}
function history() {
  const sig = sigOf('kakao-golf.jsonl') + '|' + sigOf('kakao-score.jsonl');
  if (_cache.sig === sig) return _cache;
  const truth = {};
  readLines('kakao-score.jsonl', (j) => {
    if (!j.parts || !j.date || badDay(String(j.date))) return;
    const t = truth[j.date] || (truth[j.date] = {});
    for (const [p, v] of Object.entries(j.parts)) if (v && v.board > 0) t[p] = { board: v.board, boardAt: v.boardAt || j.at };
  });
  const byDate = {};
  readLines('kakao-golf.jsonl', (j) => { if (j.date && !badDay(String(j.date))) (byDate[j.date] || (byDate[j.date] = [])).push(j); });
  // ★해 뜨기 전 칸 — 겨울엔 06:30~06:58이 아예 없다(11/24 실측: 그 10칸이 한 번도 판매중이 아닌데 '찬 칸'으로 셌다).
  //  그날 1부에서 한 번이라도 판매중이던 가장 이른 칸보다 앞선 칸은 '없는 칸'으로 뺀다.
  //  여름엔 첫 관측(열하루 전)에 06:30이 판매중이라 아무것도 안 빠진다.
  //  비워두는 칸(06:23 같은 hold·flex)은 판정 대상이 아니라 '찬 칸'에도 없다 — 판매중으로 착각하지 않게 뺀다.
  const kOf = (x) => `${x.time}|${x.course}`;
  const mins = (k) => { const [h, m] = String(k).split('|')[0].split(':').map(Number); return h * 60 + m; };
  const series = {};
  for (const [date, all] of Object.entries(byDate)) {
    const cut = cutAt(String(date));
    const recs = cut ? all.filter((r) => r.at >= cut) : all;
    if (!recs.length) continue;
    // 그날의 틀로(겨울표·단부제) — 여름표로 보면 겨울 1부 칸이 하나도 안 맞는다
    const notJudged = new Set([...holdSlots(date), ...flexSlots(date)].map(kOf));
    const fixed1 = fixedSlots(date).map(kOf).filter((k) => partOfKey(k) === '1' && !notJudged.has(k));
    const first = new Set(recs[0].newBooked || []);
    const ever = new Set(fixed1.filter((k) => !first.has(k)));
    for (const r of recs) for (const k of r.freed || []) if (partOfKey(k) === '1') ever.add(k);
    const edge = ever.size ? Math.min(...[...ever].map(mins)) : 0;
    // 단부제 날 판 적 없는 맨 앞 칸은 지난 기록에서도 뺀다 — 안 빼면 늘었다가 취소된 것처럼 그려진다(12/27)
    const off = new Set((loadSnapshot(String(date)) || {}).frontOff || []);
    const s = new Set(), danbu = isDanbuYmd(date);
    for (const j of recs) {
      for (const k of j.newBooked || []) if (!off.has(k)) s.add(k);
      for (const k of j.freed || []) s.delete(k);
      // 시간표가 막 바뀐 순간 — 팔리는 칸이 있는데도 표의 모든 칸이 '찼다'면 표가 안 맞은 것이다(1/1이 잠깐 44팀으로 뛴 원인)
      if (j.fixed && j.booked >= j.fixed && j.open > 0) continue;
      const c = { 1: 0, 2: 0, 3: 0 };
      for (const k of s) { const p = partOn(k, danbu); if (p === '1' && mins(k) < edge) continue; c[p]++; }
      (series[date] || (series[date] = [])).push({ at: j.at, c, k: [...s], f: j.fixed || 0 });   // k = 그때 찬 칸들(취소·추가를 따로 채점할 때)
    }
  }
  _cache = { sig, series, truth };
  return _cache;
}
const bookedAt = (series, ymd, T) => { let r = null; for (const e of series[ymd] || []) { if (e.at <= T) r = e; else break; } return r; };

// ★본배치 뒤 지금까지 늘어난 예약(12/20 사용자 — 경기과가 안 알려 주는 당일 추가).
//  본배치가 저장된 순간(at)의 찬 칸 수와 지금(그 부 시작 1시간 전까지)의 찬 칸 수 차이. 계산기 귀띔으로만 쓴다 —
//  회원 카드·근무 기록·수입·알림·배치표 판정에는 절대 안 닿는다(본배치가 정답). 11/27 실측: +2팀을 20:38에 잡음(한 칸 더 센 적도 있음).
//  당추 글이 반영되면 저장 시각이 새로 찍혀 기준이 옮겨 가므로 같은 팀을 두 번 세지 않는다.
function addedSinceBoard(H, ymd, p, at, now) {
  if (!at || !ymd || !PART_START[p]) return null;
  const T = Math.min(now, Date.parse(`${ymd.slice(0, 4)}-${ymd.slice(4, 6)}-${ymd.slice(6, 8)}T${PART_START[p]}:00+09:00`) - 3600e3);
  if (T <= at) return null;
  const a = bookedAt(H.series, ymd, at), b = bookedAt(H.series, ymd, T);
  if (!a || !b) return null;
  const n = b.c[p] - a.c[p];
  return n > 0 ? { n, at: b.at } : null;
}
// 배치표가 올라온 뒤 시작 한 시간 전까지 늘어난 팀 수(부별) — 스페어 가능성의 근거
function growthAfterBoard(H) {
  const out = { 1: [], 2: [] };
  for (const [ymd, t] of Object.entries(H.truth)) for (const p of ['1', '2']) {
    const v = t[p]; if (!v) continue;
    const a = bookedAt(H.series, ymd, v.boardAt);
    const b = bookedAt(H.series, ymd, Date.parse(`${ymd.slice(0, 4)}-${ymd.slice(4, 6)}-${ymd.slice(6, 8)}T${PART_START[p]}:00+09:00`) - 3600e3);
    if (a && b) out[p].push({ ymd, grow: b.c[p] - a.c[p] });
  }
  return out;
}

// 같은 시점(그 날 0시 기준 몇 시간 전)에 지난 날들은 배치표까지 몇 팀이 더 붙었나
function offsetsAtLead(H, p, leadH, { wk = '', limit = 21 } = {}) {
  const rows = [];
  for (const ymd of Object.keys(H.truth).sort().reverse()) {
    const v = H.truth[ymd][p]; if (!v) continue;
    const T = dayStart(ymd) + leadH * 3600e3;
    if (T > v.boardAt) continue;
    const e = bookedAt(H.series, ymd, T); if (!e) continue;
    rows.push({ ymd, off: v.board - e.c[p], wk: wkType(ymd) });
    if (rows.length >= limit * 2) break;
  }
  const same = rows.filter((r) => r.wk === wk);
  return (same.length >= 4 ? same : rows).slice(0, limit);
}

// ★같은 철끼리 견준다(12/20 사용자 승인) — 겨울 날에 11월 날들의 큰 '더 붙는 팀 수'(+4~5)를 빌려 와 2~6팀 많게 냈다.
//  같은 철(frameFor().season) 지난 날이 3개 이상이면 그 날들 최근 7개의 늘어난 수를 더하고,
//  모자라면 최근 7일의 비율((배치+1)/(예약+1))을 곱한다 — 5팀짜리 날엔 조금, 25팀짜리 날엔 많이 붙는다.
//  백테스트(11/1~12/20): 이틀 전 저녁 평균 오차 4.7→2.2팀, 전날 낮 3.0→2.1팀(겨울 표본은 아직 3~5건).
const _season = new Map();
const seasonOf = (ymd) => { if (!_season.has(ymd)) { let s = ''; try { s = frameFor(ymd).season || ''; } catch {} _season.set(ymd, s); } return _season.get(ymd); };
function growthAt(H, p, leadH, ymd, booked) {
  const rows = [];
  for (const x of Object.keys(H.truth).filter((z) => z < ymd).sort().reverse()) {
    const v = H.truth[x][p]; if (!v) continue;
    const T = dayStart(x) + leadH * 3600e3;
    if (T > v.boardAt) continue;
    const e = bookedAt(H.series, x, T); if (!e) continue;
    rows.push({ ymd: x, off: v.board - e.c[p], rat: (v.board + 1) / (e.c[p] + 1), se: seasonOf(x) });
    if (rows.length >= 40) break;
  }
  if (rows.length < 4) return null;
  const same = rows.filter((r) => r.se === seasonOf(ymd));
  const z = (v) => Math.max(0, v);   // 팀 수는 0 밑으로 안 간다
  const use = same.length >= 3 ? same.slice(0, 7) : rows.slice(0, 7);
  const raw = same.length >= 3 ? use.map((r) => z(booked + r.off)) : use.map((r) => z(Math.round((booked + 1) * r.rat - 1)));
  return { raw, rawYmd: use.map((r) => r.ymd), how: same.length >= 3 ? 'season' : 'ratio' };
}

// 채점표 — 예약 수만 보고 배치표 팀 수 맞히기(그 날은 빼고 남의 날로만 배운다)
const LEADS = [['3일 전 저녁', -3 * 24 + 20], ['2일 전 저녁', -2 * 24 + 20], ['전날 낮 12시', -12], ['배치표 1시간 전', null]];
let _score = { sig: '', rows: [] };
function scoreTable(H) {
  if (_score.sig === H.sig) return _score.rows;
  const rows = [];
  for (const [ymd, t] of Object.entries(H.truth)) for (const p of ['1', '2']) {
    const v = t[p]; if (!v) continue;
    for (const [lbl, h] of LEADS) {
      const T = h == null ? v.boardAt - 3600e3 : dayStart(ymd) + h * 3600e3;
      if (T > v.boardAt) continue;
      const e = bookedAt(H.series, ymd, T); if (!e) continue;
      rows.push({ ymd, p, lbl, booked: e.c[p], board: v.board, wk: wkType(ymd) });
    }
  }
  const acc = {};
  for (const r of rows) {
    const peers = rows.filter((x) => x.p === r.p && x.lbl === r.lbl && x.ymd !== r.ymd && x.wk === r.wk);
    if (peers.length < 4) continue;
    const err = Math.abs(r.booked + quant(peers.map((x) => x.board - x.booked), 0.5) - r.board);
    const o = acc[`${r.lbl}|${r.p}`] || (acc[`${r.lbl}|${r.p}`] = { n: 0, sum: 0, w2: 0 });
    o.n++; o.sum += err; if (err <= 2) o.w2++;
  }
  const out = LEADS.map(([lbl]) => {
    const row = { lbl };
    for (const p of ['1', '2']) { const o = acc[`${lbl}|${p}`]; row[p] = o ? { n: o.n, mae: +(o.sum / o.n).toFixed(1), within2: Math.round(o.w2 / o.n * 100) } : null; }
    return row;
  });
  _score = { sig: H.sig, rows: out };
  return out;
}

// ── 배치표 칸 읽기: "A(B)" = A 자리에 B가 나온다(대바), "A(조출)" = A의 근무 표시 ─────────
const TAG_RE = /^(찾근|조출|프조|포조|당조|포찾|당찾|후출|정출|선발|당번|프리|벌당|배치|콜|정근|휴무|휴가|병가|연차|반차|월차|격리|마감|54|\d\s*,\s*\d|[123]\s*부)$/;
// ── 회원이 앱에 적은 대바(순번 고치기, data/self-swaps) — 전체 배치표(app.js swapView)와 같은 규칙으로 칸을 고쳐 쓴다(12/20 사용자) ──
//  적은 사람(name)은 to 자리로, 상대(partner)는 from 자리로. 칸은 '자리 주인(나오는 사람)'. 떠난 자리를 아무도 안 채웠으면 '확인 필요'.
//  ★계산기 화면 참고용 — 배치표 정본·근무 기록·알림에는 안 닿는다.
export function applySelfSwaps(roster, swaps) {
  const out = Array.isArray(roster) ? roster.slice() : [];
  const unsure = new Set();
  if (!Array.isArray(swaps) || !swaps.length) return { roster: out, unsure: [] };
  const own = (c) => (String(c || '').replace(/\s/g, '').match(/^[가-힣]{2,4}/) || [''])[0];
  const occ = (c) => readCell(String(c || '').replace(/\s/g, '')).occ;
  const put = (p, who) => { if (!(p >= 1 && p <= out.length) || !who) return; const o = own(out[p - 1]); out[p - 1] = (o && o !== who) ? `${o}(${who})` : who; unsure.delete(p); };
  const said = (who) => new Set(swaps.filter((x) => x && x.name !== who).map((x) => Number(x.to) || 0));
  for (const s of swaps) {
    const to = Number(s.to) || 0, from = Number(s.from) || 0;
    const movers = [s.name, s.partner].filter(Boolean);
    out.forEach((c, i) => { const p = i + 1; if (p !== to && p !== from && movers.includes(occ(c))) unsure.add(p); });
    put(to, s.name);
    if (from && from !== to) { if (s.partner) put(from, s.partner); else if (!said(s.name).has(from)) unsure.add(from); }
  }
  return { roster: out, unsure: [...unsure] };
}
export function readCell(cell) {
  const s = String(cell || '').trim();
  const m = s.match(/^([^()]*)\(([^)]*)\)\s*$/);
  if (!m) return { occ: s, holder: '', tag: '' };
  const a = m[1].trim(), b = m[2].trim();
  if (TAG_RE.test(b)) return { occ: a, holder: '', tag: b.replace(/\s/g, '') };
  return { occ: b, holder: a, tag: '' };
}

const KEEP_FILE = 'last-crew.json';
function keepCrew(iso, live) {
  if (!iso) return null;
  try {
    const all = loadJSON(KEEP_FILE, {}) || {}, big = (e) => !!(e && e.crewAll && typeof e.crewAll === 'object' && Object.keys(e.crewAll).length >= 40);
    if (!big(live)) return big(all[iso]) ? all[iso] : null;
    const rec = { dayLabel: `${iso.slice(0, 4)}년 ${+iso.slice(5, 7)}월 ${+iso.slice(8)}일`, crewAll: live.crewAll, offList: live.offList || null, dutyList: live.dutyList || null, roleList: live.roleList || [], headcount: live.headcount || null };
    if (JSON.stringify(all[iso]) !== JSON.stringify(rec)) {
      all[iso] = rec;
      for (const k of Object.keys(all).sort().slice(0, -5)) delete all[k];   // 다섯 날치만
      saveJSON(KEEP_FILE, all);
    }
    return live;
  } catch { return null; }
}
// 오늘 배치표의 근무표(휴무·휴가·병가·조출·찾근·당번…) — 판독 기억에서 꺼낸다(같은 날짜일 때만)
function applications(boardISO, views) {
  const groups = new Map();
  const add = (k, name, note = '') => { if (!name) return; const g = groups.get(k) || []; if (!g.some((x) => x.name === name)) g.push({ name, note }); groups.set(k, g); };
  // ★맨 앞 기억만 보면 안 된다(12/19 — 날짜 없는 뒤늦은 판독 두 개가 앞에 쌓여 오늘 근무표·조편성표를 못 찾았고,
  //  오늘 쉰 강성일·성지현·김정미가 내일 줄에서 통째로 빠졌다). 오늘 날짜가 적힌 기억을 찾는다.
  const isoOf = (e) => { const l = e && (e.dayLabel || e.dateLabel); const m = l ? String(l).match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/) : null; return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : ''; };
  let entry = null;
  try {
    const j = loadJSON('board-incremental.json', null), all = (Array.isArray(j) ? j : [j]).filter(Boolean);
    const same = all.filter((e) => boardISO && isoOf(e) === boardISO);
    entry = same.find((e) => e.crewAll && typeof e.crewAll === 'object' && Object.keys(e.crewAll).length) || same[0] || all[0] || null;
  } catch { /* 없으면 표만 */ }
  // ★판독 기억은 30시간이면 지워진다(incrLoad) — 나흘 휴장(12/24 축소 운영) 이틀째에 줄 셈이 끊긴다.
  //  본배치 날마다 근무표를 따로 남겨 두고, 기억이 지워졌으면 그것으로 이어 센다. 기억이 살아 있으면 언제나 기억이 먼저다.
  entry = keepCrew(boardISO, entry && isoOf(entry) === boardISO ? entry : null) || entry;
  const entryISO = isoOf(entry);
  const fresh = !!(entry && entryISO && entryISO === boardISO);
  if (fresh) for (const o of entry.offList || []) add(String(o.reason || '휴무'), String(o.name || ''));
  for (const v of views) for (const c of v.roster) { const r = readCell(c); if (r.tag && !/^\d|부$/.test(r.tag)) add(r.tag, r.occ, `${v.part}부`); }
  if (fresh) {
    for (const d of entry.dutyList || []) add(String(d.kind || '당번'), String(d.name || ''), d.part ? `${d.part}부` : '');
    for (const r of entry.roleList || []) add(String(r.role || ''), String(r.name || ''));
  }
  const ORDER = ['휴무', '휴가', '연차', '병가', '격리', '조출', '후출', '찾근', '정출', '선발', '프리', '당번', '벌당', '배치'];
  const KIND = (k) => (/휴무|휴가|연차|병가|격리|월차|반차/.test(k) ? 'off' : /조출|프조|포조|당조|포찾|당찾|후출|찾근|정출/.test(k) ? 'early' : /선발|프리/.test(k) ? 'lead' : 'duty');
  const list = [...groups.entries()].map(([k, names]) => ({ kind: k, cls: KIND(k), names }));
  list.sort((a, b) => ((ORDER.indexOf(a.kind) + 1) || 99) - ((ORDER.indexOf(b.kind) + 1) || 99));
  // crew = 그날 배치표의 조편성표(1조→4조 차례 그대로, 이름→그날 상태). 줄 셈의 뼈대다.
  const crew = fresh && entry.crewAll && typeof entry.crewAll === 'object' && !Array.isArray(entry.crewAll) ? entry.crewAll : null;
  return { list, fromBoardMemory: fresh, headcount: fresh ? (entry.headcount || null) : null, crew };
}

export function buildForecast({ labelToISO = () => '', me = '', now = Date.now() } = {}) {
  const H = history();
  const views = buildBoardsView({ labelToISO });
  const boardISO = views.map((v) => v.targetISO).filter(Boolean).sort().pop() || '';
  const grow = growthAfterBoard(H);
  const probOf = (p, k) => { const g = grow[p] || []; if (!g.length) return null; return g.filter((x) => x.grow >= k).length / g.length; };

  // 부별 줄
  const parts = [];
  for (const p of ['1', '2', '3']) {
    const v = views.find((x) => x.part === p);
    if (!v) { parts.push({ part: p, open: false, why: boardISO && isPartClosed(boardISO, p) ? '휴장' : '배치표에 없음' }); continue; }
    const cut = Number(v.cut) || Number(v.teamCount) || 0;
    const tees = Array.isArray(v.teeGrid) ? v.teeGrid : [];
    const teeAt = (pos) => { const t = tees.find((x) => Number(x && x.pos) === pos) || tees[pos - 1]; return t && t.time ? `${t.time}${t.course ? ' ' + String(t.course).toUpperCase() : ''}` : ''; };
    let sw = { roster: v.roster, unsure: [] };
    try { if (v.targetISO) sw = applySelfSwaps(v.roster, swapsFor(v.targetISO, p)); } catch { /* 못 읽으면 배치표 그대로 */ }
    const rows = sw.roster.map((c, i) => {
      const no = i + 1, r = readCell(c);
      const row = { no, occ: r.occ, holder: r.holder, tag: r.tag };
      if (sw.unsure.includes(no)) row.unsure = true;   // 회원 대바로 누가 섰는지 모르게 된 칸
      if (no <= cut) { row.work = true; row.tee = teeAt(no); const al = tees.find((x) => Number(x && x.pos) === no && x.alt); if (al && al.alt.time !== al.time) row.teeAlt = al.alt.time; }
      else if (p !== '3') { const k = no - cut; row.ahead = k - 1; const pr = probOf(p, k); row.prob = pr == null ? null : +(pr * 100).toFixed(1); }
      return row;
    });
    const added = v.targetISO && v.targetISO === boardISO ? addedSinceBoard(H, ymdOfISO(boardISO), p, v.at, now) : null;
    parts.push({ part: p, open: true, cut, teams: Number(v.teamCount) || cut, cutoffName: v.cutoffName, rows, added,
      probDays: p === '3' ? 0 : (grow[p] || []).length, noProb: p === '3' });
  }

  // 내 자리
  let mine = null;
  if (me) for (const pt of parts) for (const r of pt.rows || []) if (r.occ === me && !mine) mine = { part: pt.part, ...r, cut: pt.cut, noProb: pt.noProb };
  // ★줄에 내가 서는 칸이 없을 때 — 대바로 내 칸을 넘겼거나(칸 '나(상대)') 순번 밖(배치 휴무)이면 '이름 없음'이 아니라
  //  순번 밖으로 셈한다: 근무 가능성 0%(12/22 사용자 "대바한 사람의 순번으로 다시 계산 — 순번 제외된 오동현하고 대바했으니 0").
  //  상대가 줄 안 다른 칸에서 왔으면 그 칸이 '상대(나)'가 되어 위에서 이미 잡힌다. mine 은 그대로 두고 따로 싣는다(디디 등 mine 읽는 곳 영향 없게).
  let mineOut = null;
  if (me && !mine) {
    for (const pt of parts) for (const r of pt.rows || []) if (r.holder === me && !mineOut) mineOut = { part: pt.part, gaveNo: r.no, gaveTo: r.occ };
    if (!mineOut && boardISO) {
      try {
        const st = loadJSON('board-parts-store.json', {}) || {};
        for (const [p, e] of Object.entries(st.parts || {})) if (String(e?._targetISO || '') === boardISO && (e.crewDuty || {})[me] === '순번밖') { mineOut = { part: p, gaveNo: 0, gaveTo: '' }; break; }
      } catch { /* 못 읽으면 예전처럼 '이름 없음' */ }
    }
  }

  // ★줄에 없는 까닭이 근태칸에 있으면(휴무·휴가·병가·당번) 그 말을 싣는다 — '못 셈'이 아니라 '휴무'(12/26 사용자). 본인 것만.
  let mineOff = '';
  if (me && !mine && !mineOut && boardISO) {
    try {
      const v = String(((loadJSON('rollcall-crew.json', {}) || {})[ymdOfISO(boardISO)] || {})[me] || '');
      mineOff = /휴가/.test(v) ? '휴가' : /병가/.test(v) ? '병가' : /휴무/.test(v) ? '휴무' : /당번|벌당/.test(v) ? '당번' : '';
    } catch { /* 못 읽으면 '이름 없음' */ }
  }

  // 대바(자리 주인과 나오는 사람이 다른 칸)
  const daba = [];
  for (const pt of parts) for (const r of pt.rows || []) if (r.holder) daba.push({ part: pt.part, no: r.no, holder: r.holder, occ: r.occ });

  // 앞으로 며칠 — 부별 예상 팀 수
  const days = [];
  const todayYmd = ymdOfISO(isoOfMs(now));
  // ★12/20 사용자: 일주일 → 11일 뒤까지. 카카오는 열이틀 앞까지 팔지만 막 열린 마지막 날은 견줄 기록이 없어 못 센다.
  for (let i = 0; i < 12; i++) {
    const ymd = ymdOfISO(isoOfMs(now + i * 86400e3));
    const iso = `${ymd.slice(0, 4)}-${ymd.slice(4, 6)}-${ymd.slice(6, 8)}`;
    const snap = loadSnapshot(ymd);
    const d = { ymd, iso, label: `${Number(ymd.slice(4, 6))}/${Number(ymd.slice(6, 8))}(${WEEK[new Date(dayStart(ymd) + KST).getUTCDay()]})`, parts: {} };
    // ★통째 휴장인 날(12/24 축소 운영 공지) — 예약 사이트에 팀이 남아 있어도 안 센다. 줄도 안 돈다(다음 영업일로 그대로 이어짐).
    if (isDayClosed(iso)) { d.closedDay = true; d.parts = { 1: { closed: true }, 2: { closed: true } }; days.push(d); continue; }
    if (!snap) { d.none = true; days.push(d); continue; }
    d.seenAt = snap.at || 0;
    // ★고정 시간표 밖 칸이 판매중이면 그날 티오프 틀이 바뀐 날이다 — 찬 칸 숫자가 통째로 거짓이 된다.
    const unknown = (snap.unknown || []).length;
    // ★12/20 사용자: 틀 밖 칸이 있어도 센다 — 찬 칸 기록엔 틀 밖 칸이 시각대로 부에 들어가 있고(10시 전=1부, 15시 전=2부),
    //  아직 팔리는 칸은 '자리'로만 더한다. 그날은 화면에 '시간표 바뀐 날'을 붙인다(그 칸이 어느 부인지는 배치표가 나와야 확실).
    if (unknown) { d.shifted = unknown; d.extra = { 1: 0, 2: 0, 3: 0 }; const dan = isDanbuYmd(ymd); for (const k of snap.unknown) d.extra[partOn(k, dan)]++; }
    const cur = bookedAt(H.series, ymd, now);
    const leadH = (now - dayStart(ymd)) / 3600e3;
    // 그날 틀에 없는 부(단부제 날의 1부 등)는 예상하지 않는다 — 안 하면 지난 날들의 늘어난 수만큼 없는 팀이 생긴다
    const framedParts = new Set(fixedSlots(ymd).map((f) => String(f.part)));
    if (snap.frame) d.frame = snap.frame;
    // 단부제로 표시된 날은 다음 예약 확인(한 시간쯤)을 기다리지 않고 바로 그 틀 이름으로
    if (danbuPartOn(iso)) { const fr = frameFor(ymd); if (fr.variant) d.frame = `${fr.season} ${fr.variant}`; }
    for (const p of ['1', '2']) {
      const onBoard = boardISO === iso ? views.find((x) => x.part === p) : null;
      if (onBoard) { d.parts[p] = { board: (onBoard.leaveGap ? Number(onBoard.teamCount) : 0) || Number(onBoard.cut) || Number(onBoard.teamCount) || 0 }; continue; }
      if (boardISO === iso && !views.find((x) => x.part === p)) { d.parts[p] = { closed: true }; continue; }
      if (framedParts.size && !framedParts.has(p)) { d.parts[p] = { closed: true, noFrame: true }; continue; }
      if (!cur) { d.parts[p] = { skip: true }; continue; }
      const gr = growthAt(H, p, leadH, ymd, cur.c[p]);
      if (!gr) { d.parts[p] = { booked: cur.c[p], thin: true }; continue; }
      const o = gr.raw;   // 표본마다 그날 배치표 팀 수(0 밑 없음 — 12/19 음수 팀이 섞여 합이 깎였다)
      d.parts[p] = { booked: cur.c[p], pred: quant(o, 0.5), lo: quant(o, 0.25), hi: quant(o, 0.75), n: o.length, how: gr.how };
      Object.defineProperty(d.parts[p], 'raw', { value: o, enumerable: false });
      Object.defineProperty(d.parts[p], 'rawYmd', { value: gr.rawYmd, enumerable: false });
    }
    // 이틀 새 는 것·빠진 것(부별) — 이틀 전 기록이 없으면 안 적는다
    const b48 = cur && boardISO !== iso ? bookedAt(H.series, ymd, now - 48 * 3600e3) : null;
    if (b48 && b48.f === cur.f) {   // 시간표 틀이 바뀐 날은 찬 칸 수가 통째로 달라져 '늘었다·줄었다'가 아니다
      const by = { 1: cur.c[1] - b48.c[1], 2: cur.c[2] - b48.c[2] }; d.trend = { d48: by[1] + by[2], by }; }
    if (ymd < todayYmd) continue;
    days.push(d);
  }

  const apps = applications(boardISO, views);
  const ahead = myDaysAhead({ parts, days, me, apps, boardISO });

  const h = teeHealth() || {};
  const g = (p) => { const a = (grow[p] || []).map((x) => x.grow); return { n: a.length, max: a.length ? Math.max(...a) : 0, atLeast: [1, 2, 3, 4, 6].map((k) => ({ k, days: a.filter((x) => x >= k).length })) }; };
  return {
    ok: true, at: now, boardISO, me,
    parts, mine, mineOut, mineOff, daba,
    apps,
    days, ahead,
    growth: { 1: g('1'), 2: g('2') },
    score: scoreTable(H),
    split: splitScore(),                     // 취소와 추가를 따로 얼마나 맞혔나(12/24부터 쌓임)
    live: predScore(),                       // 실제로 그때 낸 예상이 배치표와 얼마나 맞았나(12/17부터 쌓임)
    truthDays: Object.keys(H.truth).length,
    source: { name: '티스캐너', lastOk: h.lastOk || 0, streak: h.streak || 0, lastErr: h.lastErr || '' },
    names: [...new Set(parts.flatMap((pt) => (pt.rows || []).map((r) => r.occ)).filter(Boolean))],
  };
}

// ══ 앞으로 며칠, 내 순번 ═══════════════════════════════════════════════════════
//  ★규칙(사용자 9/1 확인 + 11/21→22·11/22→23 배치표 두 번 재현):
//   줄은 조 차례대로 돈다. 다음 날 줄은 '오늘 그 줄에서 일 못 한 첫 사람'부터 시작한다
//   (11/21 2부 44번 배문숙까지 근무 → 11/22는 45번 김태리부터 / 11/22 43번 강민순까지 → 이지은 휴무라 김민찬부터).
//  그래서 내일 내 차례 = 오늘 확정선 다음 사람부터 나까지 몇 명인가. 대바는 그날만의 맞바꿈이라 원래 자리(주인)로 센다.
//  ★배지 붙은 칸(54·2,3·조출·당번…)은 경기과가 그날 사정 보고 놓는다 — 차례 셈에서 뺀다.
//  모르는 것: 내일 휴무 신청(앞사람이 쉬면 당겨진다), 경기과 손조정. 그래서 '예상'이고, 매일 맞았는지 적어 둔다.
const CHECK_FILE = 'forecast-check.json';
function myDaysAhead({ parts, days, me, apps, boardISO }) {
  if (!me || !boardISO) return null;
  // 내가 주인인 칸 → 없으면 내가 나오는 칸
  let pt = null, idx = -1;
  for (const x of parts) { if (!x.open) continue; const i = x.rows.findIndex((r) => (r.holder || r.occ) === me); if (i >= 0) { pt = x; idx = i; break; } }
  if (!pt) for (const x of parts) { if (!x.open) continue; const i = x.rows.findIndex((r) => r.occ === me); if (i >= 0) { pt = x; idx = i; break; } }
  // 줄에 없지만 오늘 휴무·당번인 사람 — 내일 제자리로 돌아오니 그 부 줄로 센다(근무표의 'N부')
  let offToday = false;
  if (!pt) for (const g of apps.list || []) {
    if (g.kind !== '휴무' && g.kind !== '당번') continue;
    const x = g.names.find((y) => y.name === me); if (!x) continue;
    const pp = String(x.note || '').match(/([12])\s*부/);
    const cand = parts.find((q) => q.open && (pp ? q.part === pp[1] : q.part !== '3'));
    if (cand) { pt = cand; offToday = true; break; }
  }
  if (!pt) return { why: '오늘 배치표 줄에 이름이 없어 셀 수 없습니다' };
  if (pt.part === '3') return { part: '3', why: '3부 팀 수는 계산 안 함' };
  const rows = pt.rows;
  // ★조출·프조·당조는 그날만 앞으로 불려 나온 것 — 다음 날은 원래 자기 조 자리로 돌아간다(12/17 사용자 확인).
  //  그래서 '일한 사람(줄 끝으로)'이 아니라 휴무처럼 예전 줄의 제자리에 끼워 넣는다. 다른 배지는 여전히 셈 밖.
  const BACK_TAGS = new Set(['조출', '프조', '포조', '당조', '포찾', '당찾', '당번']);   // 포찾도 같다(12/17 사용자)
  // ★54·2,3·1,3(두 부 이상 도는 날)도 그날만 조출처럼 예외 — 다음 날은 원래 순번으로 돌아간다(12/17 사용자)
  const isBack = (t) => BACK_TAGS.has(t) || /^54$/.test(String(t)) || /^\d\s*,\s*\d$/.test(String(t));
  // ★당번은 그날 근무를 안 한다 — 차례를 안 쓰고 그대로 유지(12/17 사용자). 대개 줄에 없고 근무표에만 있어 휴무처럼 제자리로 돌린다.
  if (!offToday && rows[idx].tag && !isBack(rows[idx].tag)) return { part: pt.part, why: `오늘 '${rows[idx].tag}' 배지라 차례 셈 밖입니다(경기과가 그날 정함)` };
  const ringRows = rows.filter((r) => !r.tag);             // 차례대로 도는 사람들(오늘 줄)
  const nm = (r) => r.holder || r.occ;
  // ★줄 셈은 하나 — 앱 계산기와 같은 ringFor(조편성표 차례). 조편성표를 못 읽은 날은 셀 수 없다고 말한다(12/19 정리).
  const linePs = parts.filter((x) => x.open && x.part !== '3');
  const st = ringFor(linePs, apps, boardISO);
  if (!st) return { part: pt.part, why: '오늘 조편성표를 못 읽어 내일 줄을 셀 수 없습니다' };
  const order = st.order, L = order.length, back = st.back, tagged = st.tagged, worked = st.worked;
  const meName = offToday ? me : nm(rows[idx]);
  const rank0 = order.indexOf(meName) + 1;
  const ahead = order.slice(0, Math.max(0, rank0 - 1));
  const startRow = linePs.slice().reverse().map((x) => x.rows.find((r) => nm(r) === order[0])).find(Boolean);
  const startNo = (startRow || {}).no || 0;
  const out = { part: pt.part, line: st.key, start: order[0] || '', startNo,
    workedToday: worked.has(meName), tagged, ringLen: L, rank: rank0, returning: back.filter((n) => ahead.includes(n)), list: [] };
  // ★날마다 팀 수가 흔들리는 걸 다음 날로 끌고 간다 — 지난 날들의 팀 수 중 하나를 날마다 뽑아 1000번 돌린다.
  //  (하루 앞만 보고 0%/100%로 못 박으면, 이틀 뒤부터는 그 흔들림이 다 사라진 거짓 확신이 된다.)
  const fut = days.filter((d) => d.iso > boardISO && !d.closedDay);
  const N = 1000;
  let seed = 12345;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  let ranks = new Array(N).fill(rank0);
  for (const d of fut) {
    const x = lineDay(d);
    const row = { label: d.label, iso: d.iso, tagged0: tagged };
    if (d.none) row.why = '예약 관측 없음';
    else if (x.why) row.why = x.why === 'thin' ? '비교할 날 부족' : '예상 팀 수 없음';
    const sorted = ranks.slice().sort((a, b) => a - b);
    row.rank = sorted[Math.floor(N / 2)]; row.rankLo = sorted[Math.floor(N * 0.25)]; row.rankHi = sorted[Math.floor(N * 0.75)];
    if (!row.why) {
      row.pred = x.pred; row.lo = x.lo; row.hi = x.hi;
      let work = 0;
      const next = new Array(N);
      // ★앞날의 휴무·배지는 모른다 — 지난 날들 기록으로 어림해 섞는다(12/18 사용자 "정답이 아니라 근접한 예상치").
      //  하루 휴무 비율은 그날 하나를 뽑아 줄 전원에 같이 쓴다(바쁜 날은 다 같이 덜 빼 준다). 나는 나온다고 본다.
      //  쉰 사람은 차례를 날리고 제자리에 남는다 — 줄은 그 사람을 지나쳐 다음 사람으로 간다.
      const offS = offRateSamples(d.ymd), bS = badgeDraw(x.parts, d.ymd), gB = gaBadgesFor(d.iso, x.parts);
      row.offPct = Math.round(quant(offS.rates, 0.5) * 100); row.offBy = offS.by; row.offN = offS.n;
      // 동계휴가: 이름 명단이 있으면 그날 줄에 있는 휴가자 수 + 명단 밖 이름 수(배치표 날보다 는 만큼), 없으면 날짜별 인원수
      const NLm = namedLeave();
      const lvE = !NLm ? leaveExtra(d.ymd, ymdOfISO(boardISO), L) : !L ? 0 : Math.min(0.5, (
        NLm.filter((e) => onLeave(e, d.ymd) && order.includes(e.name) && e.name !== meName).length
        + Math.max(0, NLm.filter((e) => onLeave(e, d.ymd) && !(e.name in (st.crewStatus || {}))).length - NLm.filter((e) => onLeave(e, ymdOfISO(boardISO)) && !(e.name in (st.crewStatus || {}))).length)) / L);
      if (lvE) row.leaveN = Math.round(lvE * L);
      for (let i = 0; i < N; i++) {
        const teams = x.draw(rnd);
        const tg = gB != null ? gB : bS ? bS(rnd) : Math.max(0, tagged + Math.floor(rnd() * 3) - 1);
        const used = Math.max(0, teams - tg);              // 배지 칸이 먼저 팀을 먹는다
        const q = withLeave(offS.rates[Math.floor(rnd() * offS.rates.length)], lvE);
        let got = 0, pos = 0, me = false;
        while (got < used && pos < L) { pos++; if (pos === ranks[i]) { got++; me = true; } else if (rnd() >= q) got++; }
        if (me) { work++; next[i] = ranks[i] + L - pos; } else next[i] = ranks[i] - pos;
      }
      ranks = next;
      row.prob = Math.round(work / N * 100);
      row.verdict = row.prob >= 70 ? '근무 유력' : row.prob >= 30 ? '반반' : '스페어 유력';
    }
    out.list.push(row);
    if (row.why) break;   // 팀 수를 모르는 날을 지나면 그 뒤 순번은 지어낸 것이 된다 — 거기서 멈춘다
  }
  // 맞았나: 다음 배치표 첫 부의 첫 사람과 견준다(줄이 1·2부 한 줄이라 '1+2' 이름으로 적는다)
  out.check = selfCheck(boardISO, { part: st.key }, linePs[0].rows.filter((r) => !r.tag), out);
  return out;
}


// 어제 이 화면이 '내일 줄은 누구부터'라고 했는지 적어 두고, 새 배치표가 오면 맞았는지 본다.
function selfCheck(boardISO, pt, ring, out) {
  let st = {};
  try { st = loadJSON(CHECK_FILE, {}) || {}; } catch { st = {}; }
  const nextISO = (out.list[0] && out.list[0].iso) || '';
  let dirty = false;
  // 부마다 따로 적는다(예전엔 날짜 하나에 한 부뿐이었다 — 'iso' 키는 옛 기록)
  const nk = `${nextISO}|${pt.part}`;
  if (nextISO && out.start && !st[nk]) { st[nk] = { part: pt.part, start: out.start, from: boardISO, at: Date.now() }; dirty = true; }
  const mine = st[`${boardISO}|${pt.part}`] || (st[boardISO] && st[boardISO].part === pt.part ? st[boardISO] : null);
  let res = null;
  if (mine) {
    const first = ring[0] ? (ring[0].holder || ring[0].occ) : '';
    res = { predicted: mine.start, actual: first, hit: mine.start === first, part: mine.part };
    if (mine.actual !== first) { mine.actual = first; mine.hit = res.hit; dirty = true; }
  }
  const hist = Object.entries(st).filter(([, v]) => v && v.actual).map(([k, v]) => ({ iso: k, hit: !!v.hit }));
  if (dirty) {
    const keys = Object.keys(st).sort();
    while (keys.length > 60) delete st[keys.shift()];
    try { saveJSON(CHECK_FILE, st); } catch { /* 기록 실패는 화면을 막지 않는다 */ }
  }
  return { today: res, days: hist.length, hits: hist.filter((x) => x.hit).length };
}

// ══ 2단계 채점 — 그때 낸 예상을 적어 두고, 배치표가 오면 맞대 본다(12/17 사용자 "2단계 채점도 시작해") ══
//  위 scoreTable 은 지난 기록으로 '되돌려 맞혀 본' 성적이다. 이건 진짜로 그 시각에 화면이 냈던 숫자다.
//  하루 두 번(낮 12시·저녁 8시) 앞으로 며칠 부별 예상 팀 수를 적고, 부마다 '내일 줄은 누구부터'도 적는다
//  (내 이름에 배지가 붙은 날에도 줄 기억·맞았나 기록이 끊기지 않게 — 11/23 뒤로 멈춰 있었다).
const PRED_FILE = 'forecast-preds.jsonl', PRED_STATE = 'forecast-preds-state.json';
const PRED_HOURS = [12, 20];
export function recordForecast({ labelToISO = () => '', now = Date.now(), wx = null } = {}) {
  const h = new Date(now + KST).getUTCHours();
  if (!PRED_HOURS.includes(h)) return 0;
  const todayYmd = ymdOfISO(isoOfMs(now));
  const slot = `${todayYmd}-${h}`;
  const st = loadJSON(PRED_STATE, {}) || {};
  if (st.last === slot) return 0;
  const f = buildForecast({ labelToISO, now });
  let n = 0;
  for (const d0 of f.days) {
    if (!f.boardISO || d0.iso <= f.boardISO || d0.closedDay) continue;      // 배치표가 이미 나온 날은 예상이 아니다
    const { d, wxAdj } = weathered(d0, wx, now, f.boardISO);   // 회원 화면이 낸 숫자 그대로(날씨 반영)
    for (const p of ['1', '2']) {
      const x = d.parts && d.parts[p]; if (!x) continue;
      appendJSONL(PRED_FILE, { at: now, slot, ymd: d.ymd, part: p, lead: Math.round((dayStart(d.ymd) - dayStart(todayYmd)) / 86400e3), hour: h,
        booked: x.booked ?? null, pred: x.pred ?? null, lo: x.lo ?? null, hi: x.hi ?? null, skip: x.skip ? 1 : 0, thin: x.thin ? 1 : 0,
        frame: (loadSnapshot(d.ymd) || {}).frame || '', ...splitOf(x),
        ...(d.trend ? { d48: d.trend.by[p] } : {}), ...(wxAdj ? { wx: wxAdj.why, fall: wxAdj.falling ? 1 : 0, pred0: d0.parts[p].pred ?? null } : {}) });
      n++;
    }
  }
  {   // 1·2부는 한 줄 — '내일 줄은 누구부터'를 한 번만 적는다
    const pt = f.parts.find((x) => x.open && x.part !== '3');
    const r0 = pt && pt.rows.find((r) => !r.tag);
    if (r0) { try { myDaysAhead({ parts: f.parts, days: f.days, me: r0.holder || r0.occ, apps: f.apps, boardISO: f.boardISO }); } catch { /* 기록 실패는 무해 */ } }
  }
  st.last = slot; saveJSON(PRED_STATE, st);
  return n;
}
// 예상 속의 '더 들어올 팀'과 '빠질 팀' — 표본 평균(따로 채점하려고 따로 적는다)
function splitOf(x) {
  if (!x || !x.raw || !x.raw.length || x.booked == null) return {};
  const m = (f) => +(x.raw.reduce((a, v) => a + Math.max(0, f(v)), 0) / x.raw.length).toFixed(1);
  return { up: m((v) => v - x.booked), dn: m((v) => x.booked - v) };
}
// ★취소·추가 따로 채점(12/24 사용자 승인) — 적은 때와 배치표 때의 찬 칸을 맞대 새로 찬 칸·빈 칸을 센다.
//  시각만 옮긴 팀은 양쪽에 하나씩 세어진다. 예약에 끝내 안 보인 팀(전화·단체)은 out 으로 따로 둔다 — 추가 맞힘에 섞지 않는다.
export function splitScore() {
  const H = history(), acc = {};
  readLines(PRED_FILE, (j) => {
    if (j.up == null || j.lead > WX_LEAD) return;
    const t = H.truth[j.ymd] && H.truth[j.ymd][j.part];
    if (!t || j.at > t.boardAt) return;
    const a = bookedAt(H.series, j.ymd, j.at), b = bookedAt(H.series, j.ymd, t.boardAt);
    if (!a || !b) return;
    const dan = isDanbuYmd(j.ymd), of = (e) => new Set(e.k.filter((k) => partOn(k, dan) === j.part)), A = of(a), B = of(b);
    const add = [...B].filter((k) => !A.has(k)).length, drop = [...A].filter((k) => !B.has(k)).length;
    const key = j.wx || '보통', o = acc[key] || (acc[key] = { kind: key, days: new Set(), n: 0, up: 0, add: 0, upErr: 0, dn: 0, drop: 0, dnErr: 0, out: 0 });
    o.days.add(j.ymd); o.n++; o.up += j.up; o.add += add; o.upErr += Math.abs(j.up - add);
    o.dn += j.dn; o.drop += drop; o.dnErr += Math.abs(j.dn - drop); o.out += t.board - b.c[j.part];
  });
  const r = (v, n) => +(v / n).toFixed(1);
  return Object.values(acc).map((o) => ({ kind: o.kind, days: o.days.size, n: o.n,
    add: { pred: r(o.up, o.n), real: r(o.add, o.n), err: r(o.upErr, o.n) },
    drop: { pred: r(o.dn, o.n), real: r(o.drop, o.n), err: r(o.dnErr, o.n) }, out: r(o.out, o.n) }));
}
export function predScore() {
  const H = history();
  const acc = {};
  readLines(PRED_FILE, (j) => {
    const t = H.truth[j.ymd] && H.truth[j.ymd][j.part];
    if (!t || j.pred == null || j.at > t.boardAt) return;
    const lbl = j.lead <= 1 ? (j.hour >= 18 ? '전날 저녁' : '전날 낮') : `${j.lead}일 전 ${j.hour >= 18 ? '저녁' : '낮'}`;
    const o = acc[`${lbl}|${j.part}`] || (acc[`${lbl}|${j.part}`] = { lbl, part: j.part, lead: j.lead, hour: j.hour, n: 0, abs: 0, sum: 0, w2: 0, band: 0 });
    const e = j.pred - t.board;
    o.n++; o.abs += Math.abs(e); o.sum += e; if (Math.abs(e) <= 2) o.w2++; if (t.board >= j.lo && t.board <= j.hi) o.band++;
  });
  return Object.values(acc).sort((a, b) => a.part.localeCompare(b.part) || b.lead - a.lead || a.hour - b.hour)
    .map((o) => ({ lbl: o.lbl, part: o.part, n: o.n, mae: +(o.abs / o.n).toFixed(1), bias: +(o.sum / o.n).toFixed(1),
      within2: Math.round(o.w2 / o.n * 100), inBand: Math.round(o.band / o.n * 100) }));
}

// ══ 회원 앱 '순번 계산기' — 그날 줄 전체가 어떻게 움직일지 보는 관제판(12/17 사용자: 전원·따로 메뉴,
//    "개인이더라도 그날 캐디들 전체 배치표가 어떤 식으로 움직일 건지 실시간으로 변동되는 관제 화면") ══
//  ★참고용 어림이다. 근무 기록·수입·알림·배치표 판정에는 절대 안 쓴다 — 이 화면에만 보인다.
//  본배치가 나온 날은 어림 대신 본배치 그대로(전원 순번·티오프)를 보여 준다.
//  줄 셈은 위 myDaysAhead 와 같은 규칙이다(다음 날은 오늘 일 못 한 첫 사람부터, 배지 다음 날은 제자리, 당번은 그대로).
//  다른 점: 나 한 사람이 아니라 줄 전원의 '그날 근무 가능성'을 센다.
const FEED_FROM = Date.parse('2026-12-17T22:00:00+09:00');   // 겨울 틀로 바꾼 뒤부터(그 전 기록은 여름표로 센 숫자라 변동이 아니다)
// ★줄 = 조편성표 차례(12/18 사용자 "나는 항상 1조 1번이라서 4조 마지막 쪽인 오동현이랑 박수현하고 거의 같이 있고").
//  1조 1번 → … → 4조 끝 → 다시 1조 1번으로 도는 고리. 다음 날은 '오늘 일한 마지막 사람 다음'부터 시작한다.
//  휴무·조출·당번 같은 그날 배지는 고리 속 제자리 그대로(차례를 날렸거나 돌아올 뿐). 휴가·병가·동반은 며칠 이어져 뺀다.
//  예전엔 오늘 배치표 줄로 고리를 만들어, 단부제 날 줄 밖으로 빠진 4조 끝·1조 앞이 엉뚱한 자리에 끼워졌다.
const LONG_OFF = /휴가|병가|동반|격리|접종|연차/;
const LONG_KEEP = /휴가|병가/;   // 가배치에서 본 휴가·병가 — 새 가배치가 올 때까지 이어진다고 본다
// ★1·2부는 한 줄이다(12/19 확인 — 12/20 본배치: 1부 김홍구~강성일(1조 1~7번) 다음 2부가 이은지(1조 9번)부터 이어짐).
//  그래서 고리는 그날 열린 1·2부를 차례로 이어 본다: 일한 사람 = 각 부 마감선 안, 다음 날 시작 = 마지막 부 마감선 다음 첫 사람.
//  (예전엔 한 부만 봐서 1부 1번인 날은 내일 시작을 엉뚱하게 잡았다.) 되돌리기: baseline-2026-12-19
function ringFor(ps, apps, boardISO) {
  ps = (Array.isArray(ps) ? ps : [ps]).filter(Boolean);
  const crew = apps && apps.crew;
  if (!ps.length || !crew || Object.keys(crew).length < 40) return null;   // 조편성표를 못 읽은 날 — 오늘 줄로 어림하던 옛 길은 엉뚱한 줄을 만들어 뺐다(12/19)
  const nm = (r) => r.holder || r.occ;
  const all = Object.keys(crew);
  // ★동계휴가(이름 명단) 중인 사람은 조편성표에 '휴가'라도 제자리에 둔다 — 앞날 계산에서 휴가 동안만 빠지고 끝나면 그 자리로 복귀(12/20 사용자).
  //  명단에 없는 개인 휴가는 언제 끝날지 몰라 예전처럼 줄에서 뺀다.
  const NLr = namedLeave(), bY = ymdOfISO(boardISO);
  const onWL = new Set(NLr ? NLr.filter((e) => onLeave(e, bY)).map((e) => e.name) : []);
  const ring = all.filter((n) => { const s = String(crew[n] || ''); return !LONG_OFF.test(s) || (onWL.has(n) && /휴가/.test(s)); });
  const worked = new Set();
  for (const pt of ps) for (const r of pt.rows) if (!r.tag && r.no <= pt.cut) worked.add(nm(r));
  // 시작점: 마지막 부 줄에서 마감선 밖 첫 사람(앞 부에서 이미 일한 사람은 건너뜀 — 겨울 2부 줄 끝엔 1부 근무자가 다시 적힌다)
  const lastP = ps[ps.length - 1];
  let start = -1;
  for (const r of lastP.rows) { if (r.tag || r.no <= lastP.cut || worked.has(nm(r))) continue; const i = ring.indexOf(nm(r)); if (i >= 0) { start = i; break; } }
  if (start < 0) { let last = -1; for (const pt of ps) for (const r of pt.rows) { if (r.tag || r.no > pt.cut) continue; const i = ring.indexOf(nm(r)); if (i >= 0) last = i; } start = last >= 0 ? (last + 1) % ring.length : 0; }
  const order = [];
  for (let k = 0; k < ring.length; k++) order.push(ring[(start + k) % ring.length]);
  const tagRows = ps.flatMap((pt) => pt.rows.filter((r) => r.tag && r.tag !== '당번'));
  const tagged = tagRows.length;
  const badges = tagRows.map((r) => ({ name: nm(r), tag: r.tag }));
  // 복귀 표시 = 오늘 휴무·배지로 차례를 안 쓴 사람(고리 속 제자리로 그대로 돈다)
  const back = order.filter((n) => crew[n] && !worked.has(n) && !/선발/.test(crew[n]) && !onWL.has(n));
  // 조 번호: 고정 조편성표(JOFIX)에 있는 사람은 그 조, 새로 온 사람은 바로 뒤에 선 아는 사람의 조
  const joOf = {};
  let nextJo = 0;
  for (let i = all.length - 1; i >= 0; i--) { const n = all[i]; if (JO_OF[n]) nextJo = JO_OF[n]; joOf[n] = JO_OF[n] || nextJo || 4; }
  return { order, back, tagged, badges, crewStatus: crew, joOf, worked, key: ps.map((x) => x.part).join('+') };
}
// ★배지 칸(줄보다 먼저 나가는 팀) 어림 — 12/14~20 근태 7일 실측(12/19 사용자 확인):
//  조출은 신청하면 거의 다 받아 준다(29건 중 27, 하루 평균 3.9명), 찾근도(평균 1.3명). 팀 수와 뚜렷한 관계는 없었다.
//  그래서 '신청한 만큼, 조출은 많아야 6·찾근도 많아야 6'(★12/21 — 1·2부 날 11/23~12/20 15일 중 3일 찾근 3~5명, 2명 제한을 풂). 단 조출·찾근 글은 그날 2~4일 전에 몰려 올라오므로(중간 2.6일 전)
//  4일 넘게 남은 날은 아직 안 올라온 신청이 있다 — 지금 신청자 수와 평균(조출 4·찾근 1~2) 중 큰 쪽으로 센다.
//  지난 기록(badgeDraw)이 있으면 그걸 쓰고, 없으면 이 셈.
export function tagRule(applies, leadDays, danbu = false, iso) {
  const r=rulesFor(iso);
  const nm = (g) => new Set((applies || []).filter((a) => !a.cancelled && !a.cancelOnly && !a.conflict && kindGroup(a.kind) === g).map((a) => a.name)).size;
  const jo = nm('조출'), ch = nm('찾근'), far = leadDays > 4;
  const joN = Math.min(r?.daily ?? 6, far ? Math.max(jo, 4) : jo);
  // ★단부제는 조출+찾근 합쳐 6명(12/21 — 자율 근무 수칙 + 지난 두 겨울 단부제 73일 중 합이 6을 넘은 날 0). 찾근도 따로 2명에 묶지 않는다.
  const chCap = r?.daily ?? 6, late = r ? Math.min(r.daily,nm('후출')) : 0;
  const cap = n => (danbu ? Math.min(r?.singleCombined ?? 6,n) : n)+late;
  const chOf = (two) => Math.min(chCap, far ? Math.max(ch, two ? 2 : 1) : ch);
  const P2 = 0.35;   // 먼 날 찾근이 2명일 몫(평균 1.3)
  return { draw: (rnd) => cap(joN + chOf(rnd() < P2)), mean: far ? (1 - P2) * cap(joN + chOf(false)) + P2 * cap(joN + chOf(true)) : cap(joN + chOf(false)), jo, ch, far };
}
// 앞날 하루의 줄 팀 수 = 그날 열린 1·2부 어림을 더한 것(단부제 날은 부 하나). 한 부라도 못 세면 그날은 못 센다.
function lineDay(d) {
  const ps = [];
  for (const p of ['1', '2']) { const x = d.parts && d.parts[p]; if (!x || x.closed) continue; ps.push([p, x]); }
  if (!ps.length) return { why: d.none ? 'none' : 'nopart' };
  const bad = ps.find(([, x]) => x.pred == null || !x.raw);
  if (bad) return { why: bad[1].skip ? 'skip' : bad[1].thin ? 'thin' : 'none' };
  const sum = (k) => ps.reduce((a, [, x]) => a + (Number(x[k]) || 0), 0);
  return { parts: ps.map((a) => a[0]), pred: sum('pred'), lo: sum('lo'), hi: sum('hi'), booked: sum('booked'), wide: ps.some((a) => isWide(a[1])),
    draw: jointDraw(ps.map((a) => a[1])) };
}
// ★1·2부를 같은 지난 날 하나에서 함께 뽑는다(12/19 — 예상이 지금 예약보다 적게 나오던 원인).
//  두 부의 경계는 날마다 움직여(1부가 줄면 2부가 는다) 따로 뽑으면 둘 다 적은 날·둘 다 많은 날이 섞여 합이 크게 흔들렸다.
//  같은 날짜가 모든 부에 있으면 그 날짜로, 없으면 예전처럼 부마다 따로.
function jointDraw(xs) {
  if (xs.length < 2) return (rnd) => xs.reduce((a, x) => a + x.raw[Math.floor(rnd() * x.raw.length)], 0);
  const idx = xs.map((x) => new Map((x.rawYmd || []).map((y, i) => [y, i])));
  const common = (xs[0].rawYmd || []).filter((y) => idx.every((m) => m.has(y)));
  if (common.length < 4) return (rnd) => xs.reduce((a, x) => a + x.raw[Math.floor(rnd() * x.raw.length)], 0);
  return (rnd) => { const y = common[Math.floor(rnd() * common.length)]; return xs.reduce((a, x, k) => a + x.raw[idx[k].get(y)], 0); };
}
// 배지 칸 수도 부마다 지난 기록에서 뽑아 더한다 — 한 부라도 기록이 모자라면 null(오늘 숫자 ±1로 흔든다)
function badgeDraw(parts, ymd) {
  const ss = parts.map((p) => badgeSamples(p, ymd));
  if (ss.some((x) => !x)) return null;
  return (rnd) => ss.reduce((a, x) => a + x[Math.floor(rnd() * x.length)], 0);
}
// 고정 조편성표(경기과 프로그램 board/core6.js JOFIX — 지금은 archive/ops-board-2026-12-19 가지에 보관, 2026-08-30 배치표 실물) — 조 번호만 여기서 얻는다. 차례는 그날 조편성표를 따른다.
const JOFIX = [
  ['김홍구','김상미','전형준','성지현','안정희','김정미','강성일','안준우','이은지','박신훈','석정일',
   '장소희','홍준표','연승준','고하나','문태익','정용호','김주희','우겸조','윤형수','송민지'],
  ['정진영','최수원','김수룡','이승현','박상욱','구경은','강민순','이지은','김민찬','임태희','박하늘',
   '허웅진','신지현','홍아름','김희용','강아란','이수련','박시윤','서동명','박선하','고창민'],
  ['서동환','김수안','조예린','김동윤','한지홍','정유경','정용만','남재권','배문숙','양태록','곽호완',
   '김태리','박준서','장미화','권미영','김동우','장성원','정이슬','조하빈','류곤','박영순'],
  ['천예영','전호성','박태영','최수아','박진수','표승완','도대영','김서현','이하늘','심영운','강경순',
   '강혜영','차은경','김기선','김예원','정민철','우정민','박수현','오동현']
];
const JO_OF = {}; JOFIX.forEach((l, i) => l.forEach((n) => { JO_OF[n] = i + 1; }));
function capacityOf(ymd, p) { try { return fixedSlots(ymd).filter((f) => String(f.part) === p).length; } catch { return 0; } }
function feedOf(H, days, now) {
  const out = [];
  const from = Math.max(FEED_FROM, now - 48 * 3600e3);
  for (const d of days) {
    const s = H.series[d.ymd] || [];
    for (let i = 1; i < s.length; i++) {
      if (s[i].at < from) continue;
      for (const p of ['1', '2']) {
        const dl = (s[i].c[p] || 0) - (s[i - 1].c[p] || 0);
        if (dl) out.push({ at: s[i].at, iso: d.iso, label: d.label, part: p, delta: dl, total: s[i].c[p] || 0 });
      }
    }
  }
  return out.sort((a, b) => b.at - a.at).slice(0, 30);
}
// ★날씨 반영(12/20 사용자) — 예보가 잘 맞는 0~3일 뒤만. 비·눈 예보나 한파면 '앞으로 더 붙을 팀'을 줄여 센다.
//  지난 977일: 비 15mm+ 날 평소의 7~8할, 낮 최고 영하·아침 -10도 이하 날 6할대. 예약 단계에서 이미 빠지는 몫이 있어
//  처음엔 덜 깎는다(더 붙을 몫만, 지금 잡힌 예약은 안 깎음). 한파 몇 번 지켜보며 맞춘다.
const WX_LEAD = 3;
function wxFactor(w) {
  if (!w) return null;
  const c = Number(w.code) || 0;
  const snow = (c >= 71 && c <= 77) || c === 85 || c === 86;
  const rain = (c >= 51 && c <= 67) || (c >= 80 && c <= 82) || c >= 95;
  if ((rain || snow) && w.pop >= 60) return { g: 0.5, why: snow ? '눈' : '비' };
  if (w.hi < 0 || w.lo <= -10) return { g: 0.7, why: '한파' };
  return null;
}
// ★취소도 센다(12/24 사용자 승인) — 예전엔 '더 붙을 팀'만 줄여, 26일이 35→15팀으로 빠지는데도 가장 적게 잡은 게 18팀이었다.
//  궂은 날 예보 + 이틀 새 3팀 이상 빠지는 중일 때만: 표본마다 '더 붙는 길'과 '계속 빠지는 길'을 반반 섞는다.
//  빠지는 길 = 이틀 새 빠진 빠르기로 배치표(전날 16시쯤) 때까지, 그 절반~전부. 지금 예약의 4할까지만.
//  날씨가 멀쩡하면 안 섞는다 — 지난 8일은 이틀 새 크게 빠지고도 배치표까지 평균 5팀이 붙었다. 반반·4할은 첫 어림(채점표 split 을 보고 맞춘다).
const DROP_MIN = 3, DROP_CAP = 0.4;
function dropsAhead(d, now) {
  const t = d.trend; if (!t || t.d48 > -DROP_MIN) return null;
  const left = Math.min(48, Math.max(6, (dayStart(d.ymd) - 8 * 3600e3 - now) / 3600e3)), out = {};
  for (const p of ['1', '2']) {
    const x = d.parts && d.parts[p]; if (!x || x.booked == null || x.board != null) continue;
    out[p] = Math.min(x.booked * DROP_CAP, Math.max(0, -(t.by[p] || 0)) / 48 * left);
  }
  return Object.values(out).some((v) => v >= 0.5) ? out : null;
}
function wxParts(parts, g, drops = null) {
  const out = {};
  for (const [p, x] of Object.entries(parts || {})) {
    if (!x || x.pred == null || x.booked == null || x.board != null) { out[p] = x; continue; }
    const cut = (v) => (v == null ? v : v > x.booked ? x.booked + Math.round((v - x.booked) * g) : v);
    if (!drops || !x.raw) { out[p] = { ...x, pred: cut(x.pred), lo: cut(x.lo), hi: cut(x.hi), raw: x.raw ? x.raw.map(cut) : x.raw, rawYmd: x.rawYmd }; continue; }
    // 날짜 꼬리표도 같이 늘려야 1·2부가 같은 날·같은 길을 함께 뽑는다(jointDraw)
    const n = x.raw.length, ys = x.rawYmd || x.raw.map((_, i) => String(i));
    const down = x.raw.map((_, i) => Math.max(0, x.booked - Math.round((drops[p] || 0) * (n > 1 ? 0.5 + 0.5 * i / (n - 1) : 1))));
    const raw = [...x.raw.map(cut), ...down];
    // 두 길이 반반이라 가운데값은 경계에서 튄다 → 평균
    out[p] = { ...x, pred: Math.round(raw.reduce((a, v) => a + v, 0) / raw.length), lo: quant(raw, 0.2), hi: quant(raw, 0.8), raw, rawYmd: [...ys.map((y) => y + '+'), ...ys.map((y) => y + '-')] };
  }
  return out;
}
// 그날에 날씨를 반영한 셈 한 벌 — 화면(forecastFor)과 채점 기록(recordForecast)이 같은 것을 쓴다
function weathered(d0, wx, now, boardISO) {
  const lead = Math.round((Date.parse(`${d0.iso}T12:00:00+09:00`) - Date.parse(`${isoOfMs(now)}T12:00:00+09:00`)) / 864e5);
  const k = d0.iso !== boardISO && lead >= 0 && lead <= WX_LEAD ? wxFactor(wx && wx[d0.iso]) : null;
  if (!k) return { d: d0, wxAdj: null };
  const drops = dropsAhead(d0, now);
  return { d: { ...d0, parts: wxParts(d0.parts, k.g, drops) }, wxAdj: { ...k, w: wx[d0.iso], ...(drops ? { falling: 1 } : {}) } };
}
import {rulesFor,rainGuide,myChecks,markConflicts} from './rules2027.mjs';
import {OFFICIAL_ROSTER as activeRoster} from './roster-official.mjs';
export function forecastFor(me, { labelToISO = () => '', now = Date.now(), wx = null } = {}) {
  const f = buildForecast({ labelToISO, me, now });
  const H = history();
  const fromIso = f.boardISO || isoOfMs(now);
  const days0 = (f.days || []).filter((d) => d.iso >= fromIso);
  // 어느 줄을 볼까 — 내 이름이 있는(또는 오늘 휴무·당번으로 근무표에 있는) 부, 없으면 3부 아닌 첫 부
  const a = f.ahead || {};
  const openParts = f.parts.filter((x) => x.open);
  const linePs = openParts.filter((x) => x.part !== '3');   // ★1·2부는 한 줄(ringFor 위 설명)
  const myPart = (openParts.find((x) => x.part === a.part) || linePs[0] || openParts[0] || {}).part || '';
  const st = linePs.length ? ringFor(linePs, f.apps, f.boardISO) : null;
  const L = st ? st.order.length : 0;
  let tagMean = st ? st.tagged : 0;   // 날마다 그날 신청자로 다시 잡는다(아래)
  const usedOf = (t) => Math.min(L, Math.max(0, t - tagMean));

  // 본배치 날 — 부마다 전원 그대로
  const board = {};
  for (const x of openParts) {
    const b = board[x.part] = { cut: x.cut, teams: x.teams, added: x.added || null,
      rows: x.rows.map((r) => ({ no: r.no, name: r.occ, holder: r.holder || '', tag: r.tag || '', work: !!r.work, tee: r.tee || '', unsure: !!r.unsure, ...(r.prob != null ? { p: r.prob } : {}) })) };
    // 이 회원이 실제 점유한 스페어 자리의 과거 예약 증가 비율만 보낸다.
    const own = me && x.rows.filter(r => r.occ === me);
    if (own?.length === 1 && !own[0].unsure && !own[0].work && x.cut > 0 && x.probDays && Number.isFinite(own[0].prob))
      b.spareHistory = { no: own[0].no, days: x.probDays, pct: own[0].prob };
  }

  // 앞날 — 1000번 돌려 사람마다 그날 근무 가능성
  const N = 1000;
  let seed = 12345;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const ptr = new Int32Array(N);
  let mp = 0, stopped = linePs.length && !st ? '오늘 조편성표를 못 읽어 앞날 줄을 셀 수 없어요' : !linePs.length && openParts.length ? '3부 팀 수는 아직 셀 수 없어요' : '';
  const days = [];
  const firstOpen = (days0.find((d) => d.iso > f.boardISO && !d.closedDay) || {}).iso || '';   // 본배치 다음 영업일
  const tallies = {};
  let carryOff = [];
  for (const d0 of days0) {
    if (d0.closedDay) { days.push({ iso: d0.iso, label: d0.label, closed: 1, danbu: false, frame: '', isBoard: false, seenAt: 0, teams: {}, applies: [], stop: '휴장이에요' }); continue; }
    const { d, wxAdj } = weathered(d0, wx, now, f.boardISO);
    const danbu = /단부제/.test(d.frame || '');
    const teams = {};
    for (const p of ['1', '2']) {
      const x = d.parts && d.parts[p]; if (!x) continue;
      if (x.board != null) teams[p] = { board: x.board };
      else if (x.closed) continue;
      else if (x.pred != null) teams[p] = { pred: x.pred, lo: x.lo, hi: x.hi, booked: x.booked, cap: capacityOf(d.ymd, p) + ((d.extra && d.extra[p]) || 0), ...(isWide(x) ? { wide: 1 } : {}) };
      if (teams[p] && d.extra && d.extra[p]) teams[p].extra = d.extra[p];   // 이 부에 시간표 밖 칸이 몇 개 끼었나
      else if (x.skip) teams[p] = { why: '시간표가 바뀐 날이라 못 셈' };
      else if (x.thin) teams[p] = { booked: x.booked, why: '견줄 지난 날이 모자람' };
    }
    const day = { iso: d.iso, label: d.label, danbu, frame: d.frame || '', isBoard: d.iso === f.boardISO, seenAt: d.seenAt || 0, teams };
    // 지금 찬 티오프 칸(12/21 사용자 "배치표 계산기에 예약된 티오프 시각을 어림해서") — 부마다 시각 순, 같은 시각이면 OUT 먼저.
    //  배치표 계산기가 순번 1번부터 차례로 붙인다. ★참고 어림 — 근무 기록·수입·배치표 판정에는 안 닿는다.
    if (!day.isBoard) {
      try {
        const sn = loadSnapshot(d0.ymd);
        if (sn && sn.byPart) {
          const tees = {};
          for (const p of ['1', '2']) {
            const a = (sn.byPart[p] || []).slice().sort((x, y) => x.mins - y.mins || (x.course === 'OUT' ? -1 : y.course === 'OUT' ? 1 : 0));
            if (a.length) tees[p] = a.map((x) => `${x.time} ${x.course}`);
          }
          if (Object.keys(tees).length) day.tees = tees;
        }
      } catch { /* 시각 없이도 배치표는 그린다 */ }
    }
    if (d.shifted && !day.isBoard) day.shifted = d.shifted;
    if (d.trend && !day.isBoard) day.trend = d.trend.d48;   // 이틀 새 는(+) 빠진(-) 팀
    if (wxAdj) { day.wxAdj = wxAdj; const l0 = lineDay(d0); if (!l0.why) wxAdj.pred0 = l0.pred; }   // 화면 '날씨 반영' 표시 + 날씨 없이 본 예상
    // 예약 흐름(12/20 사용자) — 그날 찬 칸 수가 바뀐 순간들 [시각, 1부, 2부]. 겨울 틀로 바꾼 뒤부터(그 전은 여름표로 센 숫자).
    {
      const pts = []; let k = '';
      for (const x of H.series[d.ymd] || []) {
        if (x.at < FEED_FROM - 3600e3) continue;   // 21:55 겨울 틀 다시 센 값부터(그 값이 출발점)
        const a = x.c[1] || 0, b = x.c[2] || 0, kk = a + '|' + b;
        if (kk !== k) { pts.push([x.at, a, b]); k = kk; }
      }
      if (pts.length) day.flow = pts.slice(-80);
    }
    // 그날 가배치가 이미 나왔으면 그 근무표의 휴무·휴가·병가(12/19 사용자 — 카페 글 없이 경기과로 바로 낸 휴무도 있다)
    //  ★계산기 화면 참고용으로만. 근무 기록·수입·알림·배치표 판정에는 안 닿는다.
    if (!day.isBoard) {
      const ga = gaOffFor(d.iso);
      if (ga) { day.ga = ga; carryOff = ga.off.filter((x) => LONG_KEEP.test(x.reason)); }
      // ★휴가·병가는 언제 끝나는지 모른다(12/19 사용자) — 새 가배치가 와서 풀릴 때까지 다음 날들도 계속 줄에서 뺀다
      else if (carryOff.length) day.ga = { carry: 1, off: carryOff };
    }
    try { const py = pastYears(d.ymd); if (py) day.past = py; } catch { /* 참고 줄일 뿐 */ }   // 작년 이맘때(하루 전체, 참고만)
    // 지난 두 겨울 그 요일·모양 보통 팀 수(12/20 사용자 조사) — 예약이 덜 찬 5일 뒤부터만, 참고값
    if (!day.isBoard && d.frame) {
      const lead = Math.round((Date.parse(`${d.iso}T12:00:00+09:00`) - Date.parse(`${isoOfMs(now)}T12:00:00+09:00`)) / 864e5);
      if (lead >= 5) { try { const r = winterRef(d.ymd, danbu); if (r) day.ref = r; } catch { /* 참고값일 뿐 */ } }
    }
    {   // 본배치가 나온 날도 맨 위 신청자 수는 보여 준다
      try { day.applies = appliesFor(d.iso);
        if(rulesFor(d.iso) && !day.isBoard) day.applies=markConflicts(day.applies);
      } catch { day.applies = []; }
      // 신청한 사람마다 그달 휴무·조출이 몇 번 나갔고 몇 번 반려됐나 + 그달 한도(관리자 기재)
      const ym = d.iso.slice(0, 7);
      try { if (!(ym in tallies)) tallies[ym] = monthTally(ym); } catch { tallies[ym] = null; }
      const T = tallies[ym];
      if (T) {
        day.month = { ym, quota: T.quota, since: T.since, days: T.days };
        for (const a of day.applies) {
          const g = kindGroup(a.kind), c = T.people[a.name] && T.people[a.name][g];
          a.group = g;
          if (c) a.tally = { out: c.out, no: c.no };
          const lim = T.quota && T.quota[g];
          if (lim != null && c && c.out >= lim) a.full = 1;   // 그달 한도만큼 이미 나감
        }
      }
      // ★본배치 날도 신청자마다 반영·반려(12/21 사용자 "반려된 신청 표시가 다시 안 뜬다") — 가배치가 빠지면서 같이 사라졌다.
      //  본배치 근무표(rollcall-crew.json, 이름→근무칸 글자)에 신청한 글자가 찍혔으면 반영, 아니면 반려.
      //  휴가·병가는 이름을 내보내지 않는다 — 신청 글마다 반영/반려 표시와 종류별 인원수만.
      if (day.isBoard) {
        let rec = null;
        try { rec = (loadJSON('rollcall-crew.json', {}) || {})[d.iso.replace(/-/g, '')] || null; } catch { rec = null; }
        if (rec && Object.keys(rec).length) {
          const fam = (t) => { t = String(t || ''); return /휴가/.test(t) ? '휴가' : /병가/.test(t) ? '병가' : /휴무|프리/.test(t) ? '휴무' : /조출|당조|프조|포조/.test(t) ? '조출' : /찾/.test(t) ? '찾근' : /후출/.test(t) ? '후출' : ''; };
          const by = {}, cnt = {};
          for (const [n, t] of Object.entries(rec)) { const f = fam(t); if (!f) continue; cnt[f] = (cnt[f] || 0) + 1; if (f !== '휴가' && f !== '병가') by[n] = f; }
          for (const a of day.applies) { if (a.cancelled || a.cancelOnly) continue; const g = fam(a.kind) || kindGroup(a.kind); a.res = fam(rec[a.name]) === g ? 'ok' : 'no'; }
          day.res = { by, cnt };
        }
      }
    }
    if (!day.isBoard && st && !stopped) {
      const x = lineDay(d);
      if (x.why) stopped = d.none ? '예약을 아직 못 본 날이에요' : x.why === 'skip' ? '시간표가 바뀐 날이라 줄을 셀 수 없어요' : '팀 수를 어림할 수 없는 날이에요';
      if (stopped) day.stop = stopped;
      else {
        // ★앞날의 휴무·배지 어림(myDaysAhead 와 같은 셈) — 사람마다 그날 쉴지 뽑고, 줄은 쉰 사람을 지나쳐 간다.
        //  화면의 가능성은 '그 사람이 그날 나온다면' 일이 될 가능성이다(자기가 쉬는 경우는 빼고 센다).
        // Near-term, use current applications once available. Published rosters still win.
        const liveTags=rulesFor(d.iso) && dayStart(d.ymd)-now<=4*864e5 &&
          day.applies.some(a=>!a.conflict&&!a.cancelOnly&&!a.cancelled&&['조출','찾근','후출'].includes(kindGroup(a.kind)));
        const offS = offRateSamples(d.ymd), bS = liveTags ? null : badgeDraw(x.parts, d.ymd);
        // 동계휴가: 이름 명단이 있으면 그 사람을 정확히 빼고(named), 줄에 없는 이름만 인원수로 나눈다. 명단이 없으면 날짜별 인원수만.
        const NL = namedLeave(), baseYmd = ymdOfISO(f.boardISO);
        let named = null, lvE = leaveExtra(d.ymd, baseYmd, L);
        if (NL) {
          const ix = new Map(st.order.map((n, j) => [n, j])), crewAll = st.crewStatus || {};
          named = new Uint8Array(L); let hit = 0;
          for (const e of NL) if (onLeave(e, d.ymd) && ix.has(e.name)) { named[ix.get(e.name)] = 1; hit++; }
          if (!hit) named = null;
          const stray = (ymd) => NL.filter((e) => onLeave(e, ymd) && !(e.name in crewAll)).length;   // 명단에 없는 이름
          lvE = L ? Math.min(0.5, Math.max(0, stray(d.ymd) - stray(baseYmd)) / L) : 0;
        }
        // 가배치 근무표가 있는 날은 쉬는 사람을 안다 — 어림 대신 그 사람들만 빼고, 나머지는 다 나온다고 센다
        const gaOff = day.ga ? new Map(day.ga.off.map((x) => [x.name, x.reason])) : null;
        const fixed0 = gaOff ? Uint8Array.from(st.order, (n) => (gaOff.has(n) ? 1 : 0)) : null;
        const known = fixed0 && !day.ga.carry ? fixed0 : null;
        const fixed = named ? Uint8Array.from(named, (v, j) => (v || (fixed0 && fixed0[j]) ? 1 : 0)) : fixed0;   // 쉬는 줄 알려진 사람(가배치 휴가 + 동계휴가)   // 가배치 당일 = 쉬는 사람 다 앎 / 다음 날들 = 휴가·병가만 알고 휴무는 어림
        const tR = tagRule(day.applies, (dayStart(d.ymd) - now) / 864e5, !!danbu, d.iso);
        // ★가배치가 나온 날은 거기 적힌 배지 칸(조출·찾근…) 수 그대로(12/20 사용자 — 12/21 조출 신청 6명 중 3명만 받아 줄에 1팀이 남았다)
        const gB = gaBadgesFor(d.iso, x.parts);
        tagMean = gB != null ? gB : bS ? st.tagged : tR.mean;
        const tgOf = () => (gB != null ? gB : bS ? bS(rnd) : tR.draw(rnd));
        const work = new Array(L).fill(0), here = new Array(L).fill(0);
        // ★지금 예약만으로 본 근무(12/19 사용자 — 예상 팀 수로 볼지, 잡힌 예약으로만 볼지 둘 다). 같은 굴림에서 팀 수만 지금 예약으로.
        const hasB = x.booked != null, workB = new Array(L).fill(0);
        // 날씨 반영 날은 '날씨 없이 셌다면'도 같은 굴림에서 같이 센다(화면 38% → 24%). 따로 돌린 난수라 본 계산의 순서는 안 흔든다.
        const x0 = wxAdj ? lineDay(d0) : null, work0 = x0 && !x0.why ? new Array(L).fill(0) : null;
        let seed0 = 777; const rnd0 = () => { seed0 = (seed0 * 1103515245 + 12345) & 0x7fffffff; return seed0 / 0x7fffffff; };
        const off = new Uint8Array(L);
        for (let i = 0; i < N; i++) {
          const dr = x.draw(rnd), tg = tgOf(), u = Math.min(L, Math.max(0, dr - tg)), uB = hasB ? Math.min(L, Math.max(0, x.booked - tg)) : 0;
          const u0 = work0 ? Math.min(L, Math.max(0, x0.draw(rnd0) - tg)) : 0;
          const q = known ? 0 : withLeave(offS.rates[Math.floor(rnd() * offS.rates.length)], lvE);
          for (let j = 0; j < L; j++) { off[j] = known ? known[j] : fixed && fixed[j] ? 1 : (rnd() < q ? 1 : 0); if (!off[j]) here[j]++; }
          // 한 번 훑으며 두 셈을 같이 — 다음 날 출발점은 예전처럼 예상 팀 수(u)만큼만 민다
          let got = 0, gotB = 0, k = 0, kU = u <= 0 ? 0 : -1;
          while (k < L && (got < u || gotB < uB)) {
            const j = (ptr[i] + k) % L;
            if (!off[j]) { if (got < u) { work[j]++; got++; } if (gotB < uB) { workB[j]++; gotB++; } }
            k++; if (kU < 0 && got >= u) kU = k;
          }
          if (kU < 0) kU = k;
          if (work0) { let g0 = 0, k0 = 0; while (k0 < L && g0 < u0) { const j = (ptr[i] + k0) % L; if (!off[j]) { work0[j]++; g0++; } k0++; } }
          ptr[i] = (ptr[i] + kU) % L;
        }
        const qOff = known ? 0 : quant(offS.rates, 0.5), qMed = known ? 0 : withLeave(qOff, lvE);
        // 쉰 사람을 지나치니 마감선은 그만큼 뒤로 — 가배치 날은 실제로 쉬는 사람을 세며 지나간다
        const reach = known
          ? (t) => { const u = usedOf(t); let got = 0, k = 0; while (got < u && k < L) { if (!known[(mp + k) % L]) got++; k++; } return k; }
          : fixed
            ? (t) => { const u = usedOf(t); let got = 0, k = 0; while (got < u - 1e-9 && k < L) { if (!fixed[(mp + k) % L]) got += 1 - qMed; k++; } return k; }
            : (t) => Math.min(L, Math.round(usedOf(t) / (1 - qMed)));
        // 그날 신청 글(올린 시각 순) — 줄은 원래 차례대로 두고, 신청한 사람 칸 옆에 귀띔만 붙인다(12/18 사용자)
        const byName = {};
        for (const a of day.applies || []) (byName[a.name] || (byName[a.name] = [])).push(a);
        const rows = [];
        const hide = named && !known ? named : null;
        // 숨긴 사람을 뺀 차례로 마감선을 다시 센다(화면은 보이는 칸 수로 선을 긋는다)
        const visCut = (c) => { if (!hide || c == null) return c; let v = 0; for (let k = 0; k < Math.min(c, L); k++) if (!hide[(mp + k) % L]) v++; return v; };
        let vs = 0;
        for (let k = 0; k < L; k++) { const j = (mp + k) % L, n = st.order[j];
          if (hide && hide[j]) continue;   // 동계휴가 중인 사람은 그날 줄 목록에 안 띄운다(남의 휴가가 화면에 드러나지 않게)
          const row = { name: n, seq: ++vs, prob: here[j] ? Math.round(work[j] / here[j] * 100) : 0, back: d.iso === firstOpen && st.back.includes(n) };
          if (hasB) row.probB = here[j] ? Math.round(workB[j] / here[j] * 100) : 0;
          if (work0) row.prob0 = here[j] ? Math.round(work0[j] / here[j] * 100) : 0;
          if (st.joOf) row.jo = st.joOf[n] || 0;
          if (gaOff && gaOff.has(n)) row.gaOff = gaOff.get(n);
          if (byName[n]) row.apply = byName[n].map((a) => ({ kind: a.kind, at: a.at, order: a.order || 0, full: a.full ? 1 : 0, cancelled: a.cancelled ? 1 : 0, cancelOnly: a.cancelOnly ? 1 : 0 }));
          rows.push(row); }
        // ★줄을 근무 가능성 순으로 세운다(12/19 사용자 "71번째인데 반반 46%" — 어긋남).
        //  앞날은 출발점이 시뮬마다 달라 고정 차례로 센 '몇 번째'와 섞어 센 '%'가 따로 놀았다(줄 끝 사람이 사실은 맨 앞이 되는 경우가 섞임).
        //  가능성 순으로 세우면 '몇 번째'와 '%'가 같은 셈에서 나와 앞일수록 가능성이 높다. 내일(출발점 하나)은 원래 차례와 거의 같다.
        // ★가배치가 들어온 날은 가배치 차례로 다시 센다(12/21 사용자 "가배치가 반영되면 그 시점부터 근무 확률을 다시").
        //  조편성표 고리 어림 대신 가배치에 실제로 선 자리(휴무·대바·조출이 이미 반영된 줄)로, 그 부 최종 팀 수가 그 자리까지 오는지 센다.
        //  팀 수 흔들림(예상 분포·날씨 반영)은 그대로. 이름이 줄과 잘 안 맞으면(판독 흐림) 예전 어림 그대로 둔다.
        const gaR = gaRecount(d.iso, x, d, wxAdj ? d0 : null, rows, st, rnd, N);
        if (gaR) {
          rows.length = 0; rows.push(...gaR.rows);
          // ★다음 날들도 가배치 결과에서 이어 간다(12/21 사용자 "예측에도 그대로") — 표본마다 그날 일 못 한 첫 사람부터
          for (let i = 0; i < N; i++) if (gaR.next[i] >= 0) ptr[i] = gaR.next[i];
        }
        rows.sort((p, q) => q.prob - p.prob);
        day.line = { part: x.parts.join('+'), parts: x.parts, all: { pred: x.pred, lo: x.lo, hi: x.hi, booked: x.booked, ...(x.wide ? { wide: 1 } : {}) }, tagged: gB != null ? gB : bS ? st.tagged : Math.round(tR.mean * 10) / 10, tagGa: gB != null ? 1 : 0, tagJo: tR.jo, tagCh: tR.ch, tagFar: tR.far ? 1 : 0, badgeHist: !!bS, cut: visCut(reach(x.pred)), lo: visCut(reach(x.lo)), hi: visCut(reach(x.hi)), teams: usedOf(x.pred), cutB: hasB ? visCut(reach(x.booked)) : null,
          offPct: Math.round(qOff * 100), leaveN: lvE ? Math.round(lvE * L) : 0, offBy: offS.by, offN: offS.n, gaOff: rows.filter((r) => r.gaOff).length, gaCarry: day.ga && day.ga.carry ? 1 : 0, rows };
        if (gaR) Object.assign(day.line, { cut: gaR.cut, lo: gaR.lo, hi: gaR.hi, cutB: hasB ? gaR.cutB : null, offPct: 0, leaveN: 0, gaCarry: 0, gaOrder: { at: gaR.at } });
        mp = gaR && gaR.nextPred >= 0 ? gaR.nextPred : (mp + reach(x.pred)) % L;
      }
    } else if (!day.isBoard && stopped) day.stop = stopped;
    if (rulesFor(day.iso)) {
      const r=rulesFor(day.iso);
      day.limits={daily:r.daily,singleCombined:r.singleCombined};
      day.rainGuide=rainGuide(day);
      if (activeRoster.includes(me)) day.checks=myChecks(day,me,tallies[day.iso.slice(0,7)],isoOfMs(now));
    }
    days.push(day);
  }
  const mine = f.mine ? { part: f.mine.part, no: f.mine.no, work: !!f.mine.work, tee: f.mine.tee || '', ...(f.mine.teeAlt ? { teeAlt: f.mine.teeAlt } : {}), tag: f.mine.tag || '', cut: f.mine.cut || 0 } : null;
  if (mine) { const g = gaPosFor(f.boardISO, me, mine.part); if (g) mine.ga = g; }   // 가배치 때 내 번호(본배치와 견주기)
  return { ok: true, at: f.at, me, boardISO: f.boardISO, mine, mineOut: f.mineOut || null, mineOff: f.mineOff || '', why: a.why || '', part: myPart,
    badges: st ? st.badges : [], board, days, feed: feedOf(H, days0.filter((d) => !d.closedDay), now),
    wxHist: (() => { try { return wxHistory(); } catch { return null; } })(),   // 날씨 영향 카드 — 지난 기록(참고)
    // 예상 배치표용 — 본배치 다음 날 아침의 조편성표 차례 줄(화면이 사람마다 정한 휴무·조출 값으로 날마다 이어 짓는다)
    ring: st ? { from: nextIso(f.boardISO), part: st.key, names: st.order, jo: st.joOf || null } : null,
    source: { lastOk: (f.source && f.source.lastOk) || 0 } };
}
// 본배치 날의 내 가배치 번호(12/21 사용자 "가배치 N번에서 본배치 M번으로 바뀐 것도") — 본배치가 들어오며 내린 가배치 줄(ga-past.json),
//  아직 안 내렸으면 지금 가배치. 본배치와 같은 부 칸이 있으면 그것, 없으면 처음 선 칸. 쉬는 칸(휴무 등)은 번호로 안 친다.
//  ★참고 표시용 — 근무 기록·수입·배치표 판정에는 안 닿는다.
function gaPosFor(iso, me, part) {
  if (!iso || !me) return null;
  let v = null;
  try { v = (loadJSON('ga-past.json', {}) || {})[iso] || null; } catch { v = null; }
  if (!v) { try { v = (loadJSON('provisional-board.json', {}) || {})[iso] || null; } catch { v = null; } }
  if (!v || !v.parts) return null;
  const hits = [];
  for (const [p, pd] of Object.entries(v.parts)) {
    if (!pd || !Array.isArray(pd.roster)) continue;
    pd.roster.forEach((c, k) => { const g = gaCell(c); if (g.name === me && !GA_OFF.test(g.duty)) hits.push({ part: pd.danbu ? 'd' : p, pos: k + 1 }); });
  }
  if (!hits.length) return null;
  return hits.find((h) => h.part === String(part)) || hits[0];
}
// 가배치 근무표(data/provisional-board.json, 카톡 가배치 판독) — 그날 쉬는 사람만 꺼낸다
function gaOffFor(iso) {
  let j = null;
  try { j = loadJSON('provisional-board.json', null); } catch { return null; }
  const v = j && j[iso];
  if (!v || !Array.isArray(v.offList) || !v.offList.length) return null;
  // ★믿어도 되는 날만(12/19 사용자) — 같은 사진 인원 상자의 휴가·병가·휴무 수와 근태 판독 수가 똑같을 때.
  //  작고 흐린 가배치는 근태 칸을 자주 틀린다(12/15 조출→휴무). 상자를 못 읽었거나 어긋나면 안 쓰고 예전 어림으로.
  const hc = v.headcount || {}, bk = hc.breakdown || {};
  const cnt = (k) => v.offList.filter((o) => o && o.name && String(o.reason || '') === k).length;
  const byBox = Object.keys(bk).length > 0 && ['휴가', '병가', '휴무'].every((k) => cnt(k) === (Number(bk[k]) || 0));
  // ★상자 아래 표가 없거나(단부제 배치표는 총원·가용만 찍힌다) 칸이 밀려 읽힌 날(12/20) —
  //  근무표에서 못 나오는 사람(휴가·휴무·병가·동반·당번…)을 센 수가 '총원 − 가용'과 같고, 근태 명단이 근무표 칸 수와 같으면 믿는다.
  const cc = v.crewCount || null, T = Number(hc.total), A = Number(hc.available);
  const gapOk = !!cc && Number.isFinite(T) && Number.isFinite(A) && T > A
    && Object.entries(cc).filter(([k]) => GA_EXCL.test(k)).reduce((s, [, n]) => s + n, 0) === T - A
    && ['휴가', '병가', '휴무'].every((k) => cnt(k) === (Number(cc[k]) || 0));
  if (!byBox && !gapOk) return null;
  const off = [], seen = new Set();
  for (const o of v.offList) { const name = String((o && o.name) || '').trim(), reason = String((o && o.reason) || '휴무').trim();
    if (name && !seen.has(name) && /휴무|휴가|병가|연차|격리|동반|월차/.test(reason)) { seen.add(name); off.push({ name, reason }); } }
  return off.length ? { at: v.at || 0, off, verified: gapOk && seen.size===off.length && v.offList.length===new Set(v.offList.map(o=>o?.name)).size } : null;
}
// 근무표에서 그날 '가용'에서 빠지는 칸(12/20·12/21 본배치로 맞춰 봄: 이 칸 수 = 총원 − 가용)
const GA_EXCL = /휴가|휴무|병가|동반|접종|격리|연차|월차|반차|당번|배치|프리|벌당/;
// 가배치에 적힌 배지 칸(조출·찾근·후출…) 수 — 줄보다 먼저 팀을 받는 사람. 당번·쉬는 칸은 안 센다.
//  그날 줄에 드는 부(1·2부)가 가배치에 다 있어야 센다. 없으면 null(예전 어림).
function gaBadgesFor(iso, parts) {
  let j = null;
  try { j = loadJSON('provisional-board.json', null); } catch { return null; }
  const v = j && j[iso];
  if (!v || !v.parts || !Array.isArray(parts) || !parts.length) return null;
  let n = 0;
  for (const p of parts) {
    const pd = v.parts[p];
    if (!pd || !Array.isArray(pd.roster) || !pd.roster.length) return null;
    for (const c of pd.roster) { const r = readCell(c); if (r.tag && r.tag !== '당번' && !/^[123]부$/.test(r.tag) && !/휴무|휴가|병가|연차|월차|반차|격리/.test(r.tag)) n++; }
  }
  return n;
}
// ── 가배치 차례로 다시 세기(12/21 사용자) ──
//  가배치 칸 = '이름', '이름(조출)', '자리주인(나오는사람)' 꼴. 판독기 parseCell 과 같은 규칙(무거운 판독기 모듈은 안 부른다).
const GA_OFF = /휴무|휴가|병가|격리|연차|반차|월차/;
const GA_TAG = /^(찾근|조출|프조|포조|당조|포찾|당찾|후출|정출|선발)$/;
function gaCell(cell) {
  const s = String(cell || '').trim();
  const m = s.match(/^(.*?)\s*\(([^)]*)\)\s*(.*)$/);
  if (!m) return { name: s.replace(/\s/g, ''), duty: '' };
  const base = m[1].trim(), inner = m[2].trim().replace(/\s/g, ''), tail = m[3].trim();
  const isNum = /^[\d,.]+$/.test(inner);
  if (tail && /[가-힣]/.test(tail)) return { name: tail.replace(/\s/g, ''), duty: isNum ? inner : '' };
  if (isNum) return { name: base.replace(/\s/g, ''), duty: inner };
  if (/^(찾근|조출|프조|포조|당조|포찾|당찾|후출|정출|선발|당번|프리|벌당|배치|콜|정근|휴무|휴가|병가|연차|반차|월차|격리)$/.test(inner)) return { name: base.replace(/\s/g, ''), duty: inner };
  return { name: (inner || base).replace(/\s/g, ''), duty: '' };
}
// ★가배치에서 못 알아본 칸 살리기(12/21 사용자 "칸 확인 필요가 뜨면 안 된다" — 12/22 가배치 단부제 6번, 포조 신청자 칸이 이름 없이 비었다).
//  본배치는 같은 칸을 '이름(포조)'로 읽었다 — 가배치 판독이 그 칸만 다르게 읽은 것. 원문은 본배치가 오면 지워져 남지 않아, 가능한 원인 셋을 다 막는다.
//  ① '아는 이름(못 알아본 근무 표시)' — 괄호 속이 조출·찾근·후출 비슷한 글자면 앞 이름을 그대로 쓴다(전엔 괄호 속을 이름으로 봐서 칸이 통째로 빠졌다)
//  ② 이름 한 글자가 틀림 — 아직 안 앉은 명단 사람 중 한 글자만 다른 사람이 딱 한 명이면 그 사람
//  ③ 그래도 남은 칸이 딱 하나이고, 조출·찾근을 신청했는데 줄 어디에도 없는 사람이 딱 한 명이면 그 사람(둘 다 하나뿐일 때만 — 짐작으로 여럿을 채우지 않는다)
//  고친 칸·못 고친 칸은 한 번씩 로그에 원문 그대로 남긴다(다음엔 원인을 바로 본다).
const _gaSeen = new Set();
function gaResolve(iso, segs, known, oldRows) {
  const P = segs.map((sg) => sg.cells.map((c) => ({ ...gaCell(c), raw: String(c || '').trim() })));
  const seated = new Set();
  P.forEach((cs) => cs.forEach((c) => { if (known.has(c.name)) seated.add(c.name); }));
  const near = (a, b) => { if (a.length !== b.length) return false; let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; return n === 1; };
  const dutyOf = (t) => (/포찾|당찾/.test(t) ? t.match(/포찾|당찾/)[0] : /찾/.test(t) ? '찾근' : /후/.test(t) ? '후출' : /프조|포조|당조/.test(t) ? t.match(/프조|포조|당조/)[0] : /조/.test(t) ? '조출' : '');
  const note = (k, raw, to) => { const key = iso + '|' + k + '|' + raw + '|' + to; if (_gaSeen.has(key)) return; _gaSeen.add(key);
    console.log(`·  [가배치] ${iso} ${k + 1}번 칸 "${raw}" — ${to ? '→ ' + to + ' 로 고쳐 읽음' : '못 알아봄(칸만 둠)'}`); };
  const bad = [];
  P.forEach((cs, si) => cs.forEach((c, k) => {
    if (!c.raw || known.has(c.name)) return;
    const m = c.raw.match(/^([가-힣]{2,4})\s*\(([^)]*)\)/);
    const inner = m ? m[2].replace(/\s/g, '') : '';
    if (m && known.has(m[1]) && !seated.has(m[1]) && (GA_OFF.test(inner) || dutyOf(inner) || /[^가-힣]/.test(inner) || inner.length > 4)) {
      c.name = m[1]; c.duty = GA_OFF.test(inner) ? inner : dutyOf(inner); seated.add(c.name); note(k, c.raw, c.name + (c.duty ? '(' + c.duty + ')' : '')); return;
    }
    if (/^[가-힣]{2,4}$/.test(c.name)) {
      const cand = [...known].filter((n) => !seated.has(n) && near(n, c.name));
      if (cand.length === 1) { c.name = cand[0]; seated.add(c.name); note(k, c.raw, c.name + (c.duty ? '(' + c.duty + ')' : '')); return; }
    }
    bad.push([si, k, c]);
  }));
  // 빈 칸(판독이 아예 비운 칸)도 못 알아본 칸으로 센다 — 줄 한가운데 빈 칸만(끝의 빈 칸은 그냥 끝)
  P.forEach((cs, si) => { let lastIx = -1; cs.forEach((c, k) => { if (c.raw) lastIx = k; }); cs.forEach((c, k) => { if (!c.raw && k < lastIx) bad.push([si, k, c]); }); });
  if (bad.length === 1) {
    const want = new Map();
    for (const r of oldRows || []) for (const a of r.apply || []) { if (a.cancelled || a.cancelOnly) continue; const g = kindGroup(a.kind); if ((g === '조출' || g === '찾근') && known.has(r.name) && !seated.has(r.name)) want.set(r.name, a.kind); }
    if (want.size === 1) { const [n, kind] = [...want][0], [, k, c] = bad[0]; c.name = n; c.duty = dutyOf(String(kind)) || c.duty || ''; seated.add(n);
      note(k, c.raw || '(빈 칸)', n + (c.duty ? '(' + c.duty + ')' : '') + ' — 신청했는데 줄에 없는 한 사람'); bad.length = 0; }
  }
  for (const [, k, c] of bad) note(k, c.raw || '(빈 칸)', '');
  return P;
}
// 부마다 같은 지난 날에서 함께 뽑은 팀 수 배열(jointDraw 와 같은 짝맞춤, 합 대신 부별로)
function partsDraw(xs) {
  const idx = xs.map((x) => new Map((x.rawYmd || []).map((y, i) => [y, i])));
  const common = xs.length < 2 ? [] : (xs[0].rawYmd || []).filter((y) => idx.every((m) => m.has(y)));
  if (common.length >= 4) return (rnd) => { const y = common[Math.floor(rnd() * common.length)]; return xs.map((x, k) => x.raw[idx[k].get(y)]); };
  return (rnd) => xs.map((x) => x.raw[Math.floor(rnd() * x.raw.length)]);
}
//  그날 가배치(data/provisional-board.json — 본배치가 들어오면 gaboard 가 지운다)의 줄로 사람마다 근무 가능성을 다시 낸다.
//  · 그날 줄의 부(1·2부)가 가배치에 다 있으면 부마다: 그 부 최종 팀 수 ≥ 내 자리면 근무. 두 부에 다 적힌 사람은 어느 한 부라도 되면 근무.
//  · 가배치가 한 장(단부제 등)뿐이면 그날 전체 팀 수로 그 한 줄을 센다. 그 밖엔 null(예전 어림).
//  · 휴무·휴가 칸은 줄에서 빼 '가배치에서 쉼'으로 남긴다. 이름이 고리 줄과 8할 넘게 맞을 때만 쓴다.
//  ★참고용 — 근무 기록·수입·알림·배치표 판정에는 안 닿는다.
function gaRecount(iso, x, d, d0, oldRows, st, _rnd, N) {
  let j = null;
  try { j = loadJSON('provisional-board.json', null); } catch { return null; }
  const v = j && j[iso];
  if (!v || !v.parts) return null;
  const has = (p) => v.parts[p] && Array.isArray(v.parts[p].roster) && v.parts[p].roster.length;
  const avail = Object.keys(v.parts).filter(has);
  let segs;
  if (x.parts.every(has)) segs = x.parts.map((p) => ({ cells: v.parts[p].roster, parts: [p] }));
  // 한 장으로 그날 전체를 세는 건 단부제 장이거나 그날 줄이 그 부 하나뿐일 때만(1부만 읽힌 1·2부 날을 전체로 세면 엉뚱하다)
  else if (avail.length === 1 && (v.parts[avail[0]].danbu || (x.parts.length === 1 && x.parts[0] === avail[0]))) segs = [{ cells: v.parts[avail[0]].roster, parts: x.parts }];
  else return null;
  // 사람마다 [줄 번호, 자리]들 — 첫 등장 차례가 화면 차례
  const at = new Map(), order = [], offs = new Map(), tags = new Map(), ring = new Set(st.order);
  let cellsN = 0, cellsHit = 0;   // 칸마다 센다 — 같은 헛이름이 여러 칸에 찍혀도 한 번으로 묻히지 않게
  const known = new Set([...ring, ...Object.keys(st.crewStatus || {})]);   // 휴가로 고리에서 빠진 사람도 아는 이름
  const fixed = gaResolve(iso, segs, known, oldRows);
  segs.forEach((sg, si) => sg.cells.forEach((c, k) => {
    const { name, duty } = fixed[si][k];
    if (String(c || '').trim()) { cellsN++; if (known.has(name)) cellsHit++; }
    if (!name || !/^[가-힣]{2,4}$/.test(name)) return;
    if (GA_OFF.test(duty)) { if (!at.has(name)) offs.set(name, duty.match(GA_OFF)[0]); return; }
    if (!at.has(name)) { at.set(name, []); order.push(name); }
    at.get(name).push([si, k + 1]);
    if (GA_TAG.test(duty) && !tags.has(name)) tags.set(name, duty);   // 가배치에 발표된 조출·찾근 같은 배지
  }));
  const hit = order.filter((n) => ring.has(n)).length;
  if (order.length < 5 || hit < Math.min(20, ring.size * 0.3) || !cellsN || cellsHit / cellsN < 0.8) return null;
  // 줄마다 팀 수 뽑기 — 부별이면 부마다 짝맞춰, 한 장이면 그날 합
  const segDraw = (dd) => {
    if (segs.length === 1) { const ld = lineDay(dd); return ld.why ? null : (rnd) => [ld.draw(rnd)]; }
    const xs = segs.map((sg) => dd.parts && dd.parts[sg.parts[0]]);
    return xs.every((y) => y && y.raw && y.raw.length) ? partsDraw(xs) : null;
  };
  const segVal = (dd, k) => segs.map((sg) => sg.parts.reduce((a, p) => a + (Number(dd.parts && dd.parts[p] && dd.parts[p][k]) || 0), 0));
  // 다음 날 출발점 = 마지막 줄에서 그날 일 못 한 첫 사람(배지·앞 줄에서 이미 일한 사람은 건너뜀) — ringFor 와 같은 규칙
  const ringIx = new Map(st.order.map((n, i) => [n, i])), lastSeg = segs.length - 1;
  const lastCells = fixed[lastSeg].map((c, k) => ({ name: c.name, duty: c.duty, pos: k + 1 }));
  const firstSpare = (T) => {
    for (const c of lastCells) {
      if (c.pos <= T[lastSeg] || !c.name || GA_OFF.test(c.duty) || GA_TAG.test(c.duty) || !ringIx.has(c.name)) continue;
      if ((at.get(c.name) || []).some(([si, pos]) => pos <= T[si])) continue;
      return ringIx.get(c.name);
    }
    return -1;
  };
  const next = new Int32Array(N).fill(-1);
  const count = (draw, seed0, keep) => {
    const w = new Map(order.map((n) => [n, 0]));
    if (!draw) return null;
    let s = seed0; const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
    for (let i = 0; i < N; i++) { const T = draw(rnd); for (const n of order) if (at.get(n).some(([si, pos]) => pos <= T[si])) w.set(n, w.get(n) + 1); if (keep) next[i] = firstSpare(T); }
    return w;
  };
  const W = count(segDraw(d), 4242, true);
  if (!W) return null;
  const W0 = d0 ? count(segDraw(d0), 4242) : null;
  const B = segVal(d, 'booked'), hasB = B.some((b) => b > 0);
  const upTo = (T) => order.filter((n) => at.get(n).some(([si, pos]) => pos <= T[si])).length;
  const old = new Map(oldRows.map((r) => [r.name, r]));
  const rows = [];
  let seq = 0;
  for (const n of order) {
    // 고리 줄에 없어도 근무표에 있는 이름(휴가에서 돌아온 사람 등)은 가배치에 섰으니 띄운다. 모르는 이름(판독 흐림)만 뺀다 — 자리는 센 그대로
    const base = old.get(n) || (known.has(n) ? { name: n, ...(st.joOf && st.joOf[n] ? { jo: st.joOf[n] } : {}) } : null);
    if (!base) continue;
    const r = { ...base, seq: ++seq, prob: Math.round(W.get(n) / N * 100) };
    delete r.gaOff;
    if (tags.has(n)) r.gaTag = tags.get(n); else delete r.gaTag;
    r.gaAt = at.get(n).map(([si, pos]) => [segs.length === 1 ? (v.parts[avail[0]] && v.parts[avail[0]].danbu ? 'd' : x.parts[0]) : segs[si].parts[0], pos]);
    // 디디가 같은 숫자를 쓰게(12/21 사용자) — 처음 선 자리의 가배치 번호와 부(단부제·1·2)
    r.gaPos = r.gaAt[0][1]; r.gaPart = r.gaAt[0][0] === 'd' ? '단부제' : r.gaAt[0][0];
    if (hasB) r.probB = at.get(n).some(([si, pos]) => pos <= B[si]) ? 100 : 0; else delete r.probB;
    if (W0) r.prob0 = Math.round(W0.get(n) / N * 100); else delete r.prob0;
    rows.push(r);
  }
  // 가배치에서 쉬는 사람 + 가배치에 없는 고리 사람(맨 뒤, 0%)
  for (const r of oldRows) {
    if (at.has(r.name)) continue;
    const why = offs.get(r.name) || r.gaOff;
    rows.push(why ? { ...r, seq: ++seq, prob: 0, probB: 0, gaOff: why } : { ...r, seq: ++seq, prob: 0, ...(hasB ? { probB: 0 } : {}) });
  }
  const tv = (k) => segVal(d, k);
  return { rows, at: v.at || 0, cut: upTo(tv('pred')), lo: upTo(tv('lo')), hi: upTo(tv('hi')), cutB: hasB ? upTo(B) : null,
    next, nextPred: firstSpare(tv('pred')) };
}
function nextIso(iso) { if (!iso) return ''; return isoOfMs(Date.parse(`${iso}T12:00:00+09:00`) + 86400e3); }
