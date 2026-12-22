// 가배치(내일 맛보기) — 카톡 '리버힐 컨트리클럽' 방에 올라오는 가배치표 사진을 읽어 회원마다 '내일 예상'을 보여준다.
//
//  ★진실이 아니다. 그날의 기준은 본배치표다(사용자 원칙). 그래서 이 파일은 섬이다:
//   · 근무 기록·수입·알림·배치표 저장소(board-parts-store·lastboard)·검수 어디에도 쓰지 않는다.
//   · 읽은 결과는 data/provisional-board.json 하나에만 둔다. 앱은 /api/provisional 로 그걸 본다.
//   · 그 날짜 본배치가 배치표 저장소에 들어오면(또는 날짜가 지나면) 보여주지 않고 지운다.
//  판독은 본배치와 같은 판독기를 '가배치 모드'로 쓴다 — 관리자 알림·이상 기록·직전 배치표 기억을 남기지 않는다.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR, loadJSON, saveJSON, appendJSONL } from './store.mjs';
import { readProvisionalBoard, parseCell, waitMainReadIdle, mainReadActive, mainReadSeq } from './boardreader.mjs';
import { loadBoardPartsStore } from './boardparts.mjs';
import { labelToISO } from './worklog.mjs';

const FILE = 'provisional-board.json';
const IMG_DIR = path.join(DATA_DIR, 'provisional-images');
const OFF_RE = /휴무|휴가|병가|격리|연차|반차|월차/;

const kstISO = (ts = Date.now()) => new Date(ts).toLocaleDateString('en-CA', { timeZone: 'Asia/Seoul' });
const kstHM = (ts) => new Date(ts).toLocaleTimeString('en-GB', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit' });
const addDays = (iso, n) => { const d = new Date(`${iso}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

// 그 날짜 본배치가 이미 들어왔나 — 배치표 저장소(모든 부 한 벌)의 근무일로 본다.
//  더 나중 날짜의 본배치가 있어도 '지나간 가배치'다.
export function realBoardFor(iso) {
  const s = loadBoardPartsStore();
  if (!s) return false;
  if (String(s.targetISO || '') >= iso) return true;
  return Object.values(s.parts || {}).some((p) => String(p?._targetISO || '') >= iso);
}

// 지난 날짜·본배치가 들어온 날짜는 지운다. 남은 것만 돌려준다.
function loadLive() {
  const all = loadJSON(FILE, {}) || {};
  const today = kstISO();
  let dirty = false;
  for (const [iso, e] of Object.entries(all)) {
    const why = !e || iso < today ? '날짜 지남' : realBoardFor(iso) ? '본배치 들어옴' : '';
    if (!why) continue;
    // 본배치와 견줄 수 있게 가배치 줄 칸만 따로 남긴다(12/21 사용자 "가배치 N번 → 본배치 M번") — 사진은 안 남김, 2주치만
    if (why === '본배치 들어옴' && e && e.parts) {
      try {
        const past = loadJSON('ga-past.json', {}) || {}, parts = {};
        for (const [p, pd] of Object.entries(e.parts)) if (pd && Array.isArray(pd.roster)) parts[p] = { roster: pd.roster, ...(pd.danbu ? { danbu: 1 } : {}) };
        past[iso] = { at: e.at || 0, parts };
        const keep = Object.keys(past).sort().slice(-14), out = {};
        for (const k of keep) out[k] = past[k];
        saveJSON('ga-past.json', out);
      } catch (err) { console.error('[가배치] 지난 줄 남기기 실패:', err.message); }
    }
    delete all[iso]; dirty = true;
    if (e && e.img) { try { fs.unlinkSync(e.img); } catch { /* noop */ } }
    console.log(`·  [가배치] ${iso} 내림 — ${why}`);
    appendJSONL('provisional.jsonl', { at: Date.now(), kind: 'ga-drop', date: iso, why });
  }
  if (dirty) saveJSON(FILE, all);
  return all;
}

function crewCountOf(crewAll) {
  if (!crewAll || typeof crewAll !== 'object' || Object.keys(crewAll).length < 40) return null;
  const c = {};
  for (const v of Object.values(crewAll)) { const k = String(v || '').replace(/\s/g, ''); if (k) c[k] = (c[k] || 0) + 1; }
  return c;
}

const _busy = new Set();   // 같은 그림을 동시에 두 번 읽지 않게
// ★하루 판독 한도 — 한 장에 판독 요청이 수십 번 나간다. 카톡 화면이 조금만 달리 잡혀도 '새 그림'이 되니
//  하루에 몇 장까지만 읽는다. 본배치 판독(일일 한도 공유)이 가배치 때문에 굶으면 안 된다.
const GA_DAILY_MAX = Number(process.env.GA_DAILY_MAX || 3);   // 노트북 미리보기 + 휴대폰 원본 + 여유 1   // 12/15 시험: 한 장 17콜·30분
const READS_FILE = 'provisional-reads.json';
function readsToday() { const r = loadJSON(READS_FILE, {}) || {}; return r.date === kstISO() ? (r.n || 0) : 0; }
function bumpReads() { saveJSON(READS_FILE, { date: kstISO(), n: readsToday() + 1 }); }

// 가배치 사진 한 장을 받아 읽고 저장한다. 같은 그림이면 다시 읽지 않는다.
//  돌려줌: { ok, iso?, skipped?, why? }
export async function ingestProvisional(buf, { source = '', at = Date.now(), force = false } = {}) {
  const hash = crypto.createHash('sha1').update(buf).digest('hex');
  const live = loadLive();
  if (!force && Object.values(live).some((e) => e.hash === hash)) return { ok: true, skipped: true, why: '같은 가배치 — 이미 읽음' };
  if (_busy.has(hash)) return { ok: true, skipped: true, why: '읽는 중' };
  if (!force && readsToday() >= GA_DAILY_MAX) return { ok: true, skipped: true, why: `오늘 가배치 판독 ${GA_DAILY_MAX}장 다 씀` };
  bumpReads();
  _busy.add(hash);
  fs.mkdirSync(IMG_DIR, { recursive: true });
  const img = path.join(IMG_DIR, `ga_${at}.${buf[0] === 0xff && buf[1] === 0xd8 ? 'jpg' : 'png'}`);
  fs.writeFileSync(img, buf);
  try {
    // 본배치를 읽는 중이면 끝날 때까지 기다린다 — 둘이 겹치면 가배치 쪽이 답 없이 시간만 넘긴다(12/17).
    if (mainReadActive()) {
      console.log('·  [가배치] 본배치 판독 중 — 끝나면 읽음');
      await waitMainReadIdle();
    }
    const seq0 = mainReadSeq();
    let board = await readProvisionalBoard(img, { maxTries: 2 });
    // 읽는 도중 본배치 판독이 끼어들어 실패했으면, 본배치가 끝난 뒤 한 번만 더 읽는다.
    if ((!board || !board.parts || !Object.keys(board.parts).length) && mainReadSeq() !== seq0) {
      console.log('·  [가배치] 본배치 판독과 겹쳐 못 읽음 — 본배치가 끝나면 한 번 더 읽음');
      await waitMainReadIdle();
      board = await readProvisionalBoard(img, { maxTries: 2 });
    }
    if (!board || !board.parts || !Object.keys(board.parts).length) {
      try { fs.unlinkSync(img); } catch { /* noop */ }
      appendJSONL('provisional.jsonl', { at: Date.now(), kind: 'ga-read-fail', hash: hash.slice(0, 12), source });
      return { ok: false, why: '가배치를 못 읽음' };
    }
    // 날짜는 그림 머리말이 정답. 못 읽으면 '내일'(가배치는 언제나 내일치).
    const today = kstISO(at);
    const iso = labelToISO(board.dateLabel || '', new Date(at)) || addDays(today, 1);
    if (iso <= today || realBoardFor(iso)) {
      try { fs.unlinkSync(img); } catch { /* noop */ }
      const why = iso <= today ? `지난 날짜(${iso})` : `${iso} 본배치가 이미 있음`;
      console.log(`·  [가배치] 받았지만 안 올림 — ${why}`);
      return { ok: true, skipped: true, iso, why };
    }
    const parts = {};
    for (const [p, pd] of Object.entries(board.parts)) {
      parts[p] = { roster: Array.isArray(pd.roster) ? pd.roster : [], cut: Number(pd.cut) || 0, danbu: !!pd._danbu,
        times: (Array.isArray(pd.times) ? pd.times : []).map(t => String(t).match(/\b(?:[01]?\d|2[0-3]):[0-5]\d\b/)?.[0]).filter(Boolean),
        tee: (pd.tee || []).map((t) => ({ pos: Number(t.pos), time: String(t.time || ''), course: /^(IN|OUT)$/i.test(String(t.course || '')) ? String(t.course).toUpperCase() : '' })).filter((t) => t.pos > 0 && /^\d{1,2}:\d{2}$/.test(t.time)) };
    }
    const all = loadLive();
    // ★휴대폰 원본이 이미 있으면 노트북 미리보기(흐림)로 덮지 않는다.
    if (all[iso] && /휴대폰/.test(all[iso].source || '') && !/휴대폰/.test(source)) {
      try { fs.unlinkSync(img); } catch { /* noop */ }
      console.log(`·  [가배치] ${iso} 휴대폰 원본이 이미 있어 노트북 미리보기는 안 올림`);
      return { ok: true, skipped: true, iso, why: '휴대폰 원본이 이미 있음' };
    }
    if (all[iso] && all[iso].img && all[iso].img !== img) { try { fs.unlinkSync(all[iso].img); } catch { /* noop */ } }
    all[iso] = { iso, at, hash, img, source, dateLabel: board.dateLabel || '', parts,
      offList: (board.offList || []).filter((o) => o && o.name).map((o) => ({ name: o.name, reason: o.reason || '' })),
      // 인원 상자(총원·가용·휴가·휴무…) — 계산기가 근태 판독을 믿어도 되는지 맞대 보는 정답지(12/19)
      headcount: board.headcount && typeof board.headcount === 'object' ? board.headcount : null,
      // 근무표 칸 글자별 사람 수(이름 없이) — 단부제 배치표는 상자 아래 휴가·휴무 표가 없어 '총원 − 가용'과 이걸 맞대 본다(12/20)
      crewCount: crewCountOf(board.crewAll) };
    saveJSON(FILE, all);
    const sum = Object.entries(parts).map(([p, x]) => `${p}부 ${x.roster.length}명·근무선 ${x.cut}`).join(' / ');
    console.log(`📋 [가배치] ${iso} 읽음 — ${sum} (calls ${board._claudeCalls || '?'})`);
    appendJSONL('provisional.jsonl', { at: Date.now(), kind: 'ga-read', date: iso, hash: hash.slice(0, 12), source, sum, calls: board._claudeCalls || 0 });
    return { ok: true, iso, sum };
  } finally { _busy.delete(hash); }
}

// 회원 한 명의 가배치 카드 — 화면(내일 가배치 장)이 그대로 그린다. 가배치에 없거나 쉬면 null.
export function provisionalCardFor(boardName, now = Date.now()) {
  const nk = String(boardName || '').replace(/\s/g, '');
  if (!nk) return null;
  const live = loadLive();
  const iso = Object.keys(live).sort()[0];
  if (!iso) return null;
  const e = live[iso];
  // ★근태 판독(offList)은 안 본다 — 가배치는 카톡 미리보기라 작고 흐려 근태 칸을 자주 틀린다(12/15 시험: 조출을 휴무로).
  //  순번 명단에 있으면 그 줄에 선 것이다. 명단 칸 자체에 휴무가 적힌 경우만 뺀다.
  for (const [p, pd] of Object.entries(e.parts || {})) {
    const cells = (pd.roster || []).map((c) => parseCell(c));
    const i = cells.findIndex((c) => c.holder === nk);
    if (i < 0) continue;
    if (OFF_RE.test(cells[i].duty || '')) return null;
    const pos = i + 1, cut = Number(pd.cut) || 0;
    const status = cut && pos > cut ? 'spare' : 'work';
    const _t = status === 'work' ? ((pd.tee || []).find((t) => t.pos === pos) || {}) : {};
    const tee = _t.time || '', course = _t.course || '';
    // 내 앞 셋·뒤 둘 — 끝에 걸리면 반대쪽으로 채워 여섯을 맞춘다
    let a = Math.max(0, i - 3), b = Math.min(cells.length, a + 6);
    a = Math.max(0, b - 6);
    const near = [];
    for (let k = a; k < b; k++) near.push({ n: k + 1, name: cells[k].name || '' });
    const d = new Date(`${iso}T00:00:00Z`);
    const dow = '일월화수목금토'[d.getUTCDay()];
    const today = kstISO(now);
    const dayW = iso === addDays(today, 1) ? ' · 내일' : iso === today ? ' · 오늘' : '';
    const seenDay = kstISO(e.at) === today ? '오늘' : kstISO(e.at) === addDays(today, -1) ? '어제' : `${Number(kstISO(e.at).slice(5, 7))}/${Number(kstISO(e.at).slice(8, 10))}`;
    return {
      status, part: pd.danbu ? '단부제' : `${p}부`, pos, cut,
      spareRank: status === 'spare' ? pos - cut : 0, tee, course, near,
      // 홈 장이 본배치 전광판을 그대로 쓰도록 — 순번 이름 전부·티오프 칸·읽은 시각(12/19)
      names: cells.map((c) => c.name || ''), grid: (pd.tee || []).map((t) => ({ pos: t.pos, time: t.time || '', course: t.course || '' })), at: e.at || 0,
      date: iso, dateLabel: `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 (${dow})${dayW}`,
      dateShort: `${d.getUTCMonth() + 1}/${d.getUTCDate()}`, seenAt: `${seenDay} ${kstHM(e.at)}`,
    };
  }
  return null;
}

// 가배치 전체 — 홈 가배치 장의 '전체 보기'가 그린다(12/17 사용자: 가배치 전체 배치표).
//  ★여전히 참고용이다. 순번·근무선·티오프만 준다 — 근태 칸(offList)은 작은 사진이라 자주 틀려서 안 준다.
//  내 이름이 어느 부에 있는지(myPos)는 표에서 내 줄을 짚는 데만 쓴다. 가배치가 없으면 null.
export function provisionalBoardFor(boardName, now = Date.now()) {
  const live = loadLive();
  const iso = Object.keys(live).sort()[0];
  if (!iso) return null;
  const e = live[iso];
  const nk = String(boardName || '').replace(/\s/g, '');
  const parts = Object.entries(e.parts || {}).sort((a, b) => Number(a[0]) - Number(b[0])).map(([p, pd]) => {
    const cells = (pd.roster || []).map((c) => parseCell(c));
    const teeOf = {}, crsOf = {};
    for (const t of pd.tee || []) if (t.pos > 0 && !teeOf[t.pos]) { teeOf[t.pos] = t.time; crsOf[t.pos] = t.course || ''; }
    const i = nk ? cells.findIndex((c) => c.holder === nk) : -1;
    return {
      part: p, label: pd.danbu ? '단부제' : `${p}부`, danbu: !!pd.danbu, cut: Number(pd.cut) || 0,
      teeTimes: Array.isArray(pd.times) ? pd.times : [],
      myPos: i >= 0 && !OFF_RE.test(cells[i].duty || '') ? i + 1 : 0,
      // tag = 명단 칸에 같이 적힌 근무 표시(찾근·조출·프조…). 12/18 사용자: 1부가 조출인지 찾근인지 안 나온다.
      rows: cells.map((c, k) => ({ n: k + 1, name: c.name || '', tag: !c.cross && c.duty && !OFF_RE.test(c.duty) ? c.duty : '', tee: teeOf[k + 1] || '', crs: crsOf[k + 1] || '' })),
    };
  }).filter((x) => x.rows.length);
  if (!parts.length) return null;
  const d = new Date(`${iso}T00:00:00Z`);
  const today = kstISO(now);
  const seenDay = kstISO(e.at) === today ? '오늘' : kstISO(e.at) === addDays(today, -1) ? '어제' : `${Number(kstISO(e.at).slice(5, 7))}/${Number(kstISO(e.at).slice(8, 10))}`;
  return {
    date: iso, month: d.getUTCMonth() + 1, day: d.getUTCDate(), dow: '일월화수목금토'[d.getUTCDay()],
    dayWord: iso === addDays(today, 1) ? '내일' : iso === today ? '오늘' : '',
    seenAt: `${seenDay} ${kstHM(e.at)}`, parts,
  };
}
