// 느슨한 JSON 읽기 — 카톡 포워더(MacroDroid)가 알림 글을 따옴표 안에 '그대로' 끼워 보낸다.
//  ★왜 있나(12/14): 여러 줄 카톡(줄바꿈)이나 큰따옴표가 든 카톡은 올바른 JSON이 아니라서
//   express.json이 400으로 튕겨 냈고, 그 글은 판독기에 닿지도 못하고 사라졌다(오류 기록 514건).
//  순서: ① 그대로 읽기 ② 따옴표 안의 줄바꿈·탭 같은 제어 문자를 \n 꼴로 바꿔 읽기
//        ③ 그래도 안 되면(글 속 큰따옴표) 알려진 칸 이름("text","room"…)을 경계로 값을 잘라 낸다.
const KEYS = ['text', 'room', 'token', 'sender', 'source', 'id', 'title'];

export function escapeControlsInStrings(raw) {
  let out = '', inStr = false, esc = false;
  for (const ch of raw) {
    if (inStr) {
      if (esc) { esc = false; out += ch; continue; }
      if (ch === '\\') { esc = true; out += ch; continue; }
      if (ch === '"') { inStr = false; out += ch; continue; }
      const c = ch.charCodeAt(0);
      if (c < 0x20) { out += ch === '\n' ? '\\n' : ch === '\r' ? '\\r' : ch === '\t' ? '\\t' : `\\u${c.toString(16).padStart(4, '0')}`; continue; }
      out += ch;
    } else {
      if (ch === '"') inStr = true;
      out += ch;
    }
  }
  return out;
}

function byKeys(raw) {
  const s = raw.trim();
  if (!s.startsWith('{') || !s.endsWith('}')) return null;
  const hits = [];
  for (const k of KEYS) {
    const re = new RegExp(`(^\\{|,)\\s*"${k}"\\s*:\\s*"`, 'g');
    let m; while ((m = re.exec(s))) hits.push({ k, at: m.index, v0: m.index + m[0].length });
  }
  if (!hits.length) return null;
  hits.sort((a, b) => a.at - b.at);
  const out = {};
  for (let i = 0; i < hits.length; i++) {
    const end = i + 1 < hits.length ? hits[i + 1].at : s.length - 1;   // 다음 칸의 ',' 또는 마지막 '}'
    const seg = s.slice(hits[i].v0, end).replace(/"\s*$/, '');           // 닫는 따옴표 떼기
    if (!(hits[i].k in out)) out[hits[i].k] = seg.replace(/\\n/g, '\n').replace(/\\"/g, '"').replace(/\\\\/g, '\\');
  }
  return out;
}

// 돌려주는 것: { body, how } — how: 'json' | 'escaped' | 'keys' | 'fail'
export function parseLooseJSON(raw) {
  const s = String(raw ?? '');
  if (!s.trim()) return { body: {}, how: 'json' };
  try { return { body: JSON.parse(s), how: 'json' }; } catch { /* 다음 */ }
  try { return { body: JSON.parse(escapeControlsInStrings(s)), how: 'escaped' }; } catch { /* 다음 */ }
  const k = byKeys(s);
  if (k) return { body: k, how: 'keys' };
  return { body: {}, how: 'fail' };
}
