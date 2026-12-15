// 회원별 알림 설정 — 앱 '설정' 화면에서 고른 값(data/users/{id}/prefs.json).
//  · leaveBefore: 출발 미리 알림(분). 0 = 안 받음.
//  · teeBefore:   티오프 미리 알림(분). 0 = 안 받음.
//  · quietFrom:   밤 알림 모아 받기 시작 시각(시). -1 = 모으지 않음. 끝은 늘 아침(QUIET_END_HOUR)이라 아침 발송은 그대로.
//  · texts:       근무 날 네 알림(leave10·leave·arrive·tee)의 내 문구. 없으면 기본 문구.
//  ★배치표 소식(근무 배정·휴무 등)은 문구를 바꿀 수 없다 — 내용이 정확해야 해서.
import { loadUserJSON, saveUserJSON } from './store.mjs';

const FILE = 'prefs.json';
const CHOICES = {
  leaveBefore: [0, 10, 20, 30],
  teeBefore: [0, 10, 15, 30],
  quietFrom: [-1, 21, 22, 23],
};
const TEXT_KEYS = ['leave10', 'leave', 'arrive', 'tee'];
const TEXT_MAX = 80;

function envNum(k, d) { const n = Number(process.env[k]); return Number.isFinite(n) ? n : d; }
export function defaultPrefs() {
  return {
    leaveBefore: envNum('LEAVE_REMIND_BEFORE_MIN', 10),
    teeBefore: envNum('TEE_REMIND_BEFORE_MIN', 15),
    quietFrom: envNum('QUIET_START_HOUR', 22),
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
      next.texts[k] = s;
    }
  }
  saveUserJSON(userId, FILE, next);
  return { ok: true, prefs: getPrefs(userId) };
}

// 밤 알림 모아 받기 — 이 회원에게 지금이 모아 둘 시간인가. 끝 시각은 모두 같다(아침 일괄 발송과 맞춤).
export function userInQuiet(userId, h = new Date().getHours()) {
  const s = getPrefs(userId).quietFrom;
  if (s < 0) return false;
  const e = envNum('QUIET_END_HOUR', 8);
  return s <= e ? (h >= s && h < e) : (h >= s || h < e);
}

// 내 문구의 [이름] 같은 자리를 그날 값으로 채운다.
const TOKEN_RE = /\[(이름|몇 분|출발 시각|도착 시각|백대기 시각|티오프 시각)\]/g;
export function fillText(t, v) {
  return String(t).replace(TOKEN_RE, (m, x) => (v[x] != null && v[x] !== '' ? String(v[x]) : m));
}
