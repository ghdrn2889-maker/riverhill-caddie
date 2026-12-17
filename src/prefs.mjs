// 회원별 알림 설정 — 앱 '설정' 화면에서 고른 값(data/users/{id}/prefs.json).
//  · leaveBefore: 출발 미리 알림(분). 0 = 안 받음.
//  · teeBefore:   티오프 미리 알림(분). 0 = 안 받음.
//  ★밤 알림(조용시간)은 회원이 고르지 않는다 — 모두 같은 기본(QUIET_START_HOUR~QUIET_END_HOUR). 예전에 저장된 quietFrom은 무시.
//  · texts:       근무 날 네 알림(leave10·leave·arrive·tee)과 배치표 소식 둘(work·teechg)의 내 문구. 없으면 기본 문구.
//  ★배치표 소식은 첫 줄(인사말)만 바뀐다 — 그 밑 '티오프·백대기·도착·출발' 줄은 늘 그대로 붙는다(내용이 정확해야 해서, 12/17).
//   휴무·스페어 같은 다른 배치표 소식은 바꿀 수 없다.
import { loadUserJSON, saveUserJSON } from './store.mjs';

const FILE = 'prefs.json';
const CHOICES = {
  leaveBefore: [0, 10, 20, 30],
  teeBefore: [0, 10, 15, 30],
};
const TEXT_KEYS = ['leave10', 'leave', 'arrive', 'tee', 'work', 'teechg', 'settle'];
const TEXT_MAX = 80;
// 알림마다 채울 수 있는 자리 — 앱의 '+ 이름' 단추와 같다. 그 밖의 [..]나 깨진 괄호는 받지 않는다
//  (안 막으면 '[몇 분]'·'[이' 같은 글자가 알림에 그대로 찍혀 나간다)
const TEXT_TOKS = {
  leave10: ['이름', '몇 분', '출발 시각', '티오프 시각'],
  leave: ['이름', '출발 시각', '도착 시각', '티오프 시각'],
  arrive: ['이름', '도착 시각', '백대기 시각', '티오프 시각'],
  tee: ['이름', '몇 분', '티오프 시각'],
  work: ['이름', '날짜', '부', '티오프 시각', '코스'],
  teechg: ['이름', '날짜', '부', '이전 티오프', '티오프 시각', '코스'],
  settle: ['이름', '부', '금액'],   // 수익 기록 알림(근무 마침) — 본문 한 줄
};

function envNum(k, d) { const n = Number(process.env[k]); return Number.isFinite(n) ? n : d; }
export function defaultPrefs() {
  return {
    leaveBefore: envNum('LEAVE_REMIND_BEFORE_MIN', 10),
    teeBefore: envNum('TEE_REMIND_BEFORE_MIN', 15),
    texts: {},
  };
}

export function getPrefs(userId) {
  const d = defaultPrefs();
  const s = loadUserJSON(userId, FILE, {}) || {};
  const out = { ...d };
  for (const k of Object.keys(CHOICES)) if (CHOICES[k].includes(Number(s[k]))) out[k] = Number(s[k]);
  out.texts = {};
  const t = s.texts || {};
  for (const k of TEXT_KEYS) if (typeof t[k] === 'string' && t[k].trim()) out.texts[k] = t[k];
  return out;
}

// 앱이 보낸 일부 값만 바꾼다. 틀린 값이 하나라도 있으면 아무것도 안 바꾸고 이유를 돌려준다.
export function updatePrefs(userId, body) {
  const b = body || {};
  const cur = loadUserJSON(userId, FILE, {}) || {};
  const next = { ...cur, texts: { ...(cur.texts || {}) } };
  for (const k of Object.keys(CHOICES)) {
    if (b[k] === undefined) continue;
    const v = Number(b[k]);
    if (!CHOICES[k].includes(v)) return { ok: false, error: '고를 수 없는 값이에요.' };
    next[k] = v;
  }
  if (b.texts !== undefined) {
    if (!b.texts || typeof b.texts !== 'object') return { ok: false, error: '문구를 읽지 못했어요.' };
    for (const [k, v] of Object.entries(b.texts)) {
      if (!TEXT_KEYS.includes(k)) return { ok: false, error: '바꿀 수 없는 알림이에요.' };
      if (v == null || String(v).trim() === '') { delete next.texts[k]; continue; }
      const s = String(v).replace(/\s+/g, ' ').trim();
      if (s.length > TEXT_MAX) return { ok: false, error: `문구는 ${TEXT_MAX}자까지 적을 수 있어요.` };
      let badTok = false;
      const rest = s.replace(TOKEN_RE, (m, x) => { if (!TEXT_TOKS[k].includes(x)) badTok = true; return ''; });
      if (badTok) return { ok: false, error: '이 알림에 넣을 수 없는 자리가 있어요.' };
      if (/[\[\]]/.test(rest)) return { ok: false, error: '괄호가 깨진 곳이 있어요.' };
      next.texts[k] = s;
    }
  }
  saveUserJSON(userId, FILE, next);
  return { ok: true, prefs: getPrefs(userId) };
}

// 조용시간 — 지금이 알림을 아침으로 미룰 시간인가. 모든 회원 같은 기본값(예전과 동일).
export function userInQuiet(userId, h = new Date().getHours()) {
  const s = envNum('QUIET_START_HOUR', 22);
  const e = envNum('QUIET_END_HOUR', 8);
  return s <= e ? (h >= s && h < e) : (h >= s || h < e);
}

// 내 문구의 [이름] 같은 자리를 그날 값으로 채운다.
const TOKEN_RE = /\[(이름|몇 분|출발 시각|도착 시각|백대기 시각|티오프 시각|날짜|부|이전 티오프|코스|금액)\]/g;
export function fillText(t, v) {
  return String(t).replace(TOKEN_RE, (m, x) => (v[x] != null && v[x] !== '' ? String(v[x]) : m));
}

// 배치표 소식(work·teechg)의 내 첫 줄 — 없으면 null(기본 문구 그대로).
//  빈 자리(코스 모름 등)는 지우고 띄어쓰기를 다듬는다. 자리가 [..]로 남아 나가는 일은 없다.
export function customLead(userId, key, vals) {
  let t = null;
  try { t = (getPrefs(userId).texts || {})[key]; } catch { return null; }
  if (!t) return null;
  const s = String(t).replace(TOKEN_RE, (m, x) => (vals[x] != null ? String(vals[x]) : ''))
    .replace(/\(\s*\)/g, '').replace(/[ \t]{2,}/g, ' ').replace(/\s+([.,)])/g, '$1').replace(/\(\s+/g, '(').trim();
  return s || null;
}
