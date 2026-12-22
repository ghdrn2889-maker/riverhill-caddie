// 수칙 글 판본 감시(12/22 사용자 "판본 감시장치도 만들어").
//
//  왜: 경기과 수칙은 캐디가 "그날 이렇게 공지했다"고 내밀 수 있는 근거다. 그런데 카페 글은 조용히 고쳐지거나
//   지워질 수 있다 — 실제로 2027 수칙(31101)은 올린 지 한 시간 안에 8쪽(찾근 항목)이 바뀌었다.
//   그래서 글을 주기적으로 다시 받아, 그림·제목·본문이 하나라도 달라지면 그 판을 통째로 새로 보관하고 관리자에게 알린다.
//
//  보관: data/rules-archive/<글번호>-<YYYYMMDD-HHMMSS>/  (그림 원본 바이트 + meta.json — sha256 지문, 게시 시각, 받은 시각)
//   ★지우지 않는다. 판이 바뀔 때마다 하나씩 쌓인다(옛 판이 곧 증거). data/ 는 git 에 안 올라간다.
//  감시 목록: data/rules-watch.json { ids: [...] } — 없으면 31101 하나. 제목에 '수칙'·'근무 규정'이 든 새 글은 저절로 더한다.
//
//  ★판독과 무관: 배치표 판독·저장·알림 경로를 건드리지 않는다. 실패해도 조용히 다음 차례에 다시 본다.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fetchArticle } from './naverArticle.mjs';
import { DATA_DIR, loadJSON, saveJSON } from './store.mjs';

const ARCH = () => path.join(DATA_DIR, 'rules-archive');
const LIST_FILE = 'rules-watch.json';
const STATE_FILE = 'rules-watch-state.json';
const DEFAULT_IDS = ['31101'];
// 제목으로 수칙 글을 알아본다 — 휴무·조출 신청 글 제목에는 이 말이 안 들어간다.
const RULE_TITLE = /수칙|근무\s*규정|근무\s*규칙/;

const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const stamp = (t) => { const d = new Date(t), p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`; };

export function watchIds() {
  const j = loadJSON(LIST_FILE, null);
  const ids = j && Array.isArray(j.ids) ? j.ids.map(String) : DEFAULT_IDS;
  return [...new Set(ids)];
}
function addWatch(id, why) {
  const ids = watchIds(); if (ids.includes(String(id))) return false;
  ids.push(String(id)); saveJSON(LIST_FILE, { ids, note: '수칙 글 판본 감시 목록(rulewatch.mjs)' });
  console.log(`📜 [수칙 감시] 글 ${id} 감시 시작 — ${why}`);
  return true;
}

// 이 글의 가장 최근 보관 판(원본 바이트로 지문을 찍은 판만 — 줄인 사본은 기준으로 안 쓴다)
export function latestSnapshot(id) {
  let dirs = [];
  try { dirs = fs.readdirSync(ARCH()).filter((d) => d.startsWith(`${id}-`)); } catch { return null; }
  let best = null;
  for (const d of dirs) {
    let m; try { m = JSON.parse(fs.readFileSync(path.join(ARCH(), d, 'meta.json'), 'utf8')); } catch { continue; }
    if (m.resized || !Array.isArray(m.images) || m.images.some((x) => !x.sha256)) continue;
    if (!best || (m.fetchedAt || 0) > (best.meta.fetchedAt || 0)) best = { dir: d, meta: m };
  }
  return best;
}

async function download(a) {
  const out = [];
  for (const u of a.images || []) {
    const url = typeof u === 'string' ? u : (u && (u.url || u.src)) || '';
    if (!url) continue;
    const r = await fetch(url, { headers: { Referer: 'https://cafe.naver.com/' }, signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error(`그림 HTTP ${r.status}`);
    const b = Buffer.from(await r.arrayBuffer());
    if (!b.length) throw new Error('빈 그림');
    out.push(b);
  }
  return out;
}

function saveSnapshot(id, a, bufs, why) {
  const fetchedAt = Date.now();
  const dir = `${id}-${stamp(fetchedAt)}`, full = path.join(ARCH(), dir);
  fs.mkdirSync(full, { recursive: true });
  const meta = { articleId: String(id), subject: a.subject || '', menuName: a.menuName || '', writer: a.writer || '',
    writeDate: a.writeDate || null, fetchedAt, url: `https://cafe.naver.com/riverhillcc/${id}`, why,
    textSha256: sha(Buffer.from(String(a.text || ''), 'utf8')), text: String(a.text || '').slice(0, 20000), images: [] };
  bufs.forEach((b, i) => {
    const f = `${String(i + 1).padStart(2, '0')}.jpg`;
    fs.writeFileSync(path.join(full, f), b);
    meta.images.push({ file: f, bytes: b.length, sha256: sha(b) });
  });
  const tmp = path.join(full, 'meta.json.tmp');
  fs.writeFileSync(tmp, JSON.stringify(meta, null, 1)); fs.renameSync(tmp, path.join(full, 'meta.json'));
  return { dir, meta };
}

// 두 판을 견준다 — 무엇이 바뀌었는지 사람 말로
export function diffSnap(prev, cur) {
  const out = [];
  if ((prev.subject || '') !== (cur.subject || '')) out.push('제목');
  if (prev.textSha256 && prev.textSha256 !== cur.textSha256) out.push('본문 글');
  const a = prev.images || [], b = cur.images || [];
  const pages = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (!a[i]) pages.push(`${i + 1}쪽 추가`);
    else if (!b[i]) pages.push(`${i + 1}쪽 빠짐`);
    else if (a[i].sha256 !== b[i].sha256) pages.push(`${i + 1}쪽`);
  }
  if (pages.length) out.push('그림 ' + pages.join('·'));
  return out;
}

let notify = async () => {};
let running = false;

async function checkOne(id) {
  const st = loadJSON(STATE_FILE, {}) || {};
  const s = st[id] || {};
  let a;
  try { a = await fetchArticle(id); }
  catch (e) {
    // 글이 지워졌거나 막혔을 수도, 쿠키가 만료됐을 수도 있다 — 카페 감시가 멀쩡한데도 이 글만 못 읽으면 '사라짐'으로 본다
    const h = loadJSON('health.json', {}) || {};
    const cafeOk = h.lastOkAt && Date.now() - h.lastOkAt < 30 * 60e3 && !h.failStreak;
    s.lastError = e.message; s.lastTryAt = Date.now();
    if (cafeOk) {
      s.failN = (s.failN || 0) + 1;
      if (s.failN >= 2 && !s.goneSince) {   // 한 번 실패는 일시 오류일 수 있다 — 두 번 연속일 때만
        s.goneSince = Date.now();
        const last = latestSnapshot(id);
        await notify({ title: '수칙 글이 안 열려요', body: `카페 글 ${id}이 지워졌거나 막힌 것 같아요. 보관해 둔 마지막 판(${last ? last.dir : '없음'})은 그대로 있어요.` });
        console.warn(`📜 [수칙 감시] 글 ${id} 안 열림 — 지워졌거나 비공개(${e.message}). 보관 판 유지.`);
      }
    }
    st[id] = s; saveJSON(STATE_FILE, st);
    return;
  }
  let bufs;
  try { bufs = await download(a); }
  catch (e) { s.lastError = '그림 받기 실패: ' + e.message; s.lastTryAt = Date.now(); st[id] = s; saveJSON(STATE_FILE, st); return; }
  const cur = { subject: a.subject || '', textSha256: sha(Buffer.from(String(a.text || ''), 'utf8')), images: bufs.map((b) => ({ sha256: sha(b) })) };
  const last = latestSnapshot(id);
  const wasGone = !!s.goneSince;
  s.failN = 0; s.goneSince = null; s.lastError = null; s.lastTryAt = s.lastOkAt = Date.now();
  if (!last) {
    const snap = saveSnapshot(id, a, bufs, '첫 보관');
    s.lastDir = snap.dir;
    console.log(`📜 [수칙 감시] 글 ${id} 첫 보관 — 그림 ${bufs.length}장 (${snap.dir})`);
    await notify({ title: '수칙 글을 보관했어요', body: `「${String(a.subject).slice(0, 40)}」 그림 ${bufs.length}장을 지문과 함께 보관했어요.` });
  } else {
    const ch = diffSnap(last.meta, cur);
    if (ch.length) {
      const snap = saveSnapshot(id, a, bufs, '바뀜: ' + ch.join(', '));
      s.lastDir = snap.dir; s.changes = (s.changes || 0) + 1;
      console.warn(`📜 [수칙 감시] 글 ${id} 바뀜 — ${ch.join(', ')} → 새 판 ${snap.dir} (이전 판 ${last.dir} 그대로 둠)`);
      await notify({ title: '수칙 글이 바뀌었어요', body: `「${String(a.subject).slice(0, 40)}」 ${ch.join(', ')}이 달라졌어요. 바뀌기 전 판과 새 판을 둘 다 보관했어요.` });
    } else if (wasGone) {
      console.log(`📜 [수칙 감시] 글 ${id} 다시 열림 — 내용은 보관 판과 같음`);
    }
  }
  st[id] = s; saveJSON(STATE_FILE, st);
}

export async function checkRules() {
  if (running) return; running = true;
  try { for (const id of watchIds()) { try { await checkOne(id); } catch (e) { console.error(`[수칙 감시] ${id}:`, e.message); } } }
  finally { running = false; }
}

// 카페 새 글 목록에서 수칙 글을 알아보면 감시 목록에 더하고 바로 보관한다(크롤러가 매 차례 부른다 — 가볍다)
export function noteRuleArticles(articles) {
  let added = false;
  for (const a of articles || []) {
    if (a && a.id && RULE_TITLE.test(String(a.subject || ''))) added = addWatch(a.id, `제목 「${String(a.subject).slice(0, 40)}」`) || added;
  }
  if (added) setTimeout(() => { checkRules().catch(() => {}); }, 5000);
}

export function startRuleWatch({ onNotify, everyMs = Number(process.env.RULE_WATCH_MS ?? 2 * 3600e3), firstMs = 3 * 60e3 } = {}) {
  if (onNotify) notify = onNotify;
  setTimeout(() => { checkRules().catch(() => {}); }, firstMs).unref?.();
  setInterval(() => { checkRules().catch(() => {}); }, Math.max(10 * 60e3, everyMs)).unref?.();
}
