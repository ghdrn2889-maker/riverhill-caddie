// 통합 판단기(새 두뇌).
//  글 하나(제목+본문+이미지) + 내 프로필 + 오늘 기준표 → 구조화된 판정 '하나'.
//  흩어진 정규식 게이트(부·커트라인·시간·이름) 대신 여기 한 곳에서 의미로 판단한다.
//  원칙: Gemini는 '읽기'(위치/여부/티오프)만, 남은인원·출근시간 '산수'는 코드가(정확도).
import { callGeminiJSON, analyzeRoster, analyzeCrews, analyzeInterns, analyzePartTeams, parseDaebaByModel } from './gemini.mjs';
import { statusTitle as notifyStatusTitle, partLabel as notifyPartLabel } from './notifytext.mjs';
import { labelToISO } from './worklog.mjs';
import { correctAndLearn, snapName, learnCrews, alreadyHarvested, markHarvested } from './roster.mjs';
import { loadJSON, DATA_DIR as DATA_DIR_J } from './store.mjs';
import fsSync from 'node:fs';
import pathMod from 'node:path';
import { readBoardLocalVerdict, useLocalVLM } from './localvlm.mjs';
import { readBoardClaudeVerdict, useClaudeReader, claudeReadFault, claudeBoardParts } from './boardreader.mjs';
import { looksLikeBoardPost } from './analyzer.mjs';
import { partWindow } from './parts.mjs';

// ★Gemini 판독 폴백 스위치 — 기본 OFF(더 이상 사용 안 함). Claude(주)+로컬VLM만 사용.
//  Claude가 특정 부를 못 읽어도(부분 크롭에 그 부 없음) Gemini로 넘겨 429·과금을 일으키지 않는다.
//  되살리려면 서버 .env 에 GEMINI_FALLBACK=1.
const useGeminiFallback = () => ['1', 'true', 'yes'].includes(String(process.env.GEMINI_FALLBACK || '').toLowerCase());

// ★인턴(노란 칸) 판독만 따로 켜는 문 — 비싼 Gemini 폴백과 분리한다.
//  GEMINI_FALLBACK을 켜면 readBoardConsensus(배치표 통째 재판독)까지 같이 켜진다. 그게
//  2026-08-03 크레딧 급소진의 원인이었다. 인턴은 flash 한 번이면 되므로 문을 따로 냈다.
//  · 기본: Gemini 키가 있으면 켬(부당 1회, 이미지·부별 캐시 — 배치표 한 장에 최대 3회)
//  · 끄기: INTERN_READ=0  또는  data/no-intern-read 파일
//  ★인턴을 안 읽으면 배치표에서 노란 칸이 사라지는 게 아니라 '못 본' 상태가 된다.
//   인턴 하나를 못 보면 그 뒤 전원의 티오프가 한 칸씩 밀린다 — 끄기 전에 그걸 알고 꺼야 한다.
const useInternRead = () => {
  const v = String(process.env.INTERN_READ || '').toLowerCase();
  if (['0', 'false', 'no'].includes(v)) return false;
  if (['1', 'true', 'yes'].includes(v)) return true;
  try { if (fsSync.existsSync(pathMod.join(DATA_DIR_J, 'no-intern-read'))) return false; } catch { /* 파일이 없으면 켠 것이다 */ }
  return !!process.env.GEMINI_API_KEY;
};

// ★관리자가 '진짜 동명이인'으로 등록한 이름들(data/homonyms.json = ["이지은", ...]).
//  배치표에 같은 이름이 여러 순번에 뜨는 건 대개 '재인쇄'(같은 사람)라 기본은 접는다.
//  단 이 목록의 이름만은 실제로 딴 사람이 섞인 것이라, 명단만으론 어느 자리가 회원인지 확정 못 함 → 배정 보류.
//  판독 지식으로는 재인쇄/동명이인을 구분할 수 없어(조배치표 총원과도 일치) 사람이 지정하는 방식.
export function declaredHomonyms() {
  return new Set((loadJSON('homonyms.json', []) || []).map((n) => String(n).replace(/\s/g, '')));
}

// 배치표 날짜(dateLabel)가 오늘/내일/모레인지 말로. 저녁에 뜬 내일 배치표를 '오늘'로 말하지 않게.
function kstTodayISO() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}
export function dayWordFor(dateLabel) {
  const iso = labelToISO(dateLabel);
  if (!iso) return '오늘';
  const off = Math.round((Date.parse(iso) - Date.parse(kstTodayISO())) / 86400000);
  return off <= 0 ? '오늘' : off === 1 ? '내일' : off === 2 ? '모레' : String(dateLabel);
}

// 부(部)별 티오프 시간대 창(window)은 src/parts.mjs에 산다 — 판독기도 써야 하는데
//  boardreader를 import하는 이 파일에 두면 순환이 된다. 여기서 다시 내보내 기존 import는 그대로 둔다.
export { partWindow };
// 조 배치표 '근무표시'(duty) → 그 캐디가 오늘 뛰는 부(部) 집합.
//  "3부"→{3}, "2,3"→{2,3}, "1,3"→{1,3}, "54/54h"→{1,2,3}(전 부), "조출"→{1}.
//  ★부를 '명시적으로 특정'하는 표시만 해석. 애매(선발/정출/배치/당번/프리 등)하거나 비면 빈 집합
//   → 게이트가 개입하지 않고 기존 명단 기반 판단에 맡긴다(오차단 방지).
export function dutyToParts(duty) {
  const d = String(duty || '').replace(/\s/g, '');
  const parts = new Set();
  if (!d) return parts;
  if (/휴무|휴가|병가|격리|연차|반차|월차/.test(d)) return parts; // 근무 안 함 → 개별 판단
  if (/54|올라운드|오라운드/.test(d)) { parts.add('1'); parts.add('2'); parts.add('3'); return parts; }
  const nums = d.match(/[123]/g);
  if (/,|\./.test(d) && nums) { nums.forEach((x) => parts.add(x)); return parts; } // "2,3" "1,3"
  const m = d.match(/([123])부/);
  if (m) { parts.add(m[1]); return parts; }                     // "3부"
  if (/조출/.test(d)) { parts.add('1'); return parts; }          // 조출=1부 조기출근
  // ★후출(늦게 출근하는 찬스권)은 일부러 부를 특정하지 않는다 — '자기 부보다 늦게'라 절대 부가 아니라
  //  상대값이다(1부반의 후출=2부, 2부반의 후출=3부). 실제 부는 그 사람이 실린 명단이 말해준다.
  return parts;                                                  // 특정 불가
}

// 창을 벗어난(=남의 부) 시각인가. teeMin/teeMax 없으면 부로 유추.
function outOfWindow(hour, member) {
  if (hour == null || !Number.isFinite(Number(hour))) return false;
  const w = (member && member.teeMin != null) ? { min: member.teeMin, max: member.teeMax ?? 24 } : partWindow(member?.part);
  const h = Number(hour);
  return h < w.min || h >= w.max;
}

// 회원 컨텍스트(이름·부·티오프창). 미지정이면 .env(=1번 회원 김홍구) → 기존 동작 무변화.
//  ★judge()가 회원을 인자로 받아 buildPrompt/decide/applyRoster 등에 전달 → "누구 기준"만 바깥에서.
function memberFromEnv() {
  const part = (process.env.MY_PART || '3').trim();
  const w = partWindow(part);
  return {
    name: (process.env.MY_NAME || '김홍구').trim(),
    part,
    commuteMin: Number(process.env.COMMUTE_MIN ?? 60),
    teeMin: w.min, teeMax: w.max,
  };
}
// 프롬프트용 티오프 시간대 서술 (부별).
function partWindowDesc(member) {
  const w = (member && member.teeMin != null) ? { min: member.teeMin, max: member.teeMax ?? 24 } : partWindow(member?.part);
  if (w.min <= 10) return `오전 이른 시간(대략 ${w.min}~${w.max}시)`;
  if (w.min < 16) return `낮(대략 ${w.min}~${w.max}시)`;
  return `${w.min}시 이후(저녁까지)`;
}

// 일정 관련 '단서'가 있는 텍스트인가 (잡담/사진/광고 걸러내기 + Gemini 실패 시 스팸 방지용).
//  단서: 부/근무/티오프/순번/스페어/대기/추가/취소/변동/조정/모집/조출·후출/휴무/배치/커트라인 표현,
//        "○○명", "HH시"/"HH:MM", "○○님까지".
export function scheduleHint(text) {
  const t = String(text || '');
  if (/사진을 보냈습니다|이모티콘|삭제된 메시지|송금|채팅방에 들어왔|나갔습니다/.test(t)) return false; // 명백한 시스템/잡담
  return /부|근무|티오프|티업|순번|스페어|대기|추가|취소|변동|조정|모집|조출|후출|휴무|배치|당번|커트|까지|\d+\s*명|\d{1,2}\s*시|\d{1,2}:\d{2}|님/.test(t);
}

// 값싼 사전 판정: 명백히 '남의 일'이면 'other'(Gemini 생략·푸시 안 함), 아니면 'unknown'(Gemini/폴백에 맡김).
//  Gemini 할당량(429) 절약 + 판독 실패 시 남의 부·개인근태까지 알림 나가는 스팸 방지.
//  ★보수적으로: 내 이름/3부 언급이 있으면 절대 'other'로 버리지 않는다(놓침 방지).
// ★'읽을 만한 사실'이 글 안에 실제로 들어 있나 — scheduleHint보다 훨씬 좁다.
//  scheduleHint는 '부'나 '님' 한 글자로도 참이 된다(놓침 방지용 그물). 그물로 잡은 걸 전부
//  '판독 실패'라 부르면, 단톡방 잡담 한 줄에 관리자 폰이 울린다(2026-08-23 "3부순번은 마감때 바꿀께요").
//  여기서 보는 건 '지금 읽어서 반영할 수 있는 값'이다 — 팀 수, 티오프 시각, 순번, 커트 발표.
//  예고("바꿀께요"·"짤릴수있습니다")나 안내("신청 받습니다")에는 반영할 값이 없다. 그건 실패가 아니다.
export function hardScheduleFact(text) {
  const t = String(text || '');
  return /\d{1,2}\s*팀/.test(t)                       // "16팀"
    || /님까지/.test(t)                               // "○○님까지" — 커트 발표
    || /\d{1,2}:\d{2}/.test(t)                        // "17:35" — 티오프 시각
    || /\d{1,3}\s*번(?!호)/.test(t)                   // "12번" — 순번 지목("번호"는 제외)
    || /스페어\s*\d/.test(t)                          // "스페어 1번" — 컷 앵커
    || /(당일\s*추가|당추)/.test(t);                    // 당일추가
}

export function cheapRelevance(text, member = memberFromEnv()) {
  const t = String(text || '');
  const { name, part } = member;
  if (name && t.includes(name)) return 'unknown';         // 내 이름 → 보류
  if (new RegExp(`${part}\\s*부`).test(t)) return 'unknown'; // 내 부(3부) 언급 → 보류
  // 명시적 다른 부(1·2부 등, 내 부 아님)
  if (/[124-9]\s*부/.test(t)) return 'other';
  // 개인 근태 신청 (내 이름 없음)
  if (/(휴무|조출|후출|연차|반차|월차|병가|휴가|조퇴).{0,6}(신청|올립니다|재신청|합니다|취소)/.test(t)) return 'other';
  // 티오프/시각이 있는데 전부 내 부 시간대 창 밖 → 다른 부
  const hours = [...t.matchAll(/(\d{1,2})\s*(?::\d{2}|시)/g)].map((m) => Number(m[1]));
  if (hours.length && hours.every((h) => outOfWindow(h, member))) return 'other';
  return 'unknown';
}

// ── 티오프(HH:MM) → 백대기·도착·집출발 시각 ─────────────
import {dayPlanFor,planCommute} from './dayplan.mjs';
import {rulesFor,timeNote} from './rules2027.mjs';
// 기존 50분 지점은 2027년부터 보고 시각이다. 도착과 집 출발은 그대로 유지한다.
//  도착(출근) = 백대기 − ARRIVE_BEFORE_MIN(10분) = 티오프 − 60분.
//  출발 = 도착 − 회원 출근소요시간(commuteMin). 출발~도착=이동(운전), 도착~백대기=대기(10분), 백대기~티오프=준비.
export function commuteInfo(teeTime, commuteMin, iso) {
  const m = String(teeTime || '').match(/(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const rules=rulesFor(iso);
  const backWait = rules?.bag ?? Number(process.env.BACK_WAIT_MIN ?? 50);
  const arriveBefore = Number(process.env.ARRIVE_BEFORE_MIN ?? 10);
  const commute = Number.isFinite(Number(commuteMin)) ? Number(commuteMin) : Number(process.env.COMMUTE_MIN ?? 60);
  const tot = Number(m[1]) * 60 + Number(m[2]);
  const fmt = (x) => { const v = ((x % 1440) + 1440) % 1440; return `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`; };
  const standby = tot - backWait;
  const arrive = tot - (rules?.report ?? backWait) - arriveBefore;
  return { tee: fmt(tot), standby: fmt(standby), arrive: fmt(arrive), leave: fmt(arrive - commute),
    ...(rules ? {report:fmt(tot-rules.report),bagEnd:fmt(tot-rules.bagEnd)} : {}),
    backWaitMin: backWait, arriveBeforeMin: standby-arrive, commuteMin: commute };
}

function commuteLine(teeTime, course, commuteMin, iso, part) {
  const c = planCommute(dayPlanFor(iso,part),commuteMin)||commuteInfo(teeTime, commuteMin, iso);
  if (!c) return '';
  const crs = course ? ` (${String(course).toUpperCase()}코스)` : '';
  return `\n티오프 ${c.tee}${crs} · ${timeNote(c)} · 도착 ${c.arrive} · 집에서 ${c.leave} 출발`;
}

// ── Gemini 판정 프롬프트 (stateless: 이 글만 편견 없이 읽는다) ──
// 배치표 글에 달린 '대기 순번 교환(대기바꿈/대바)' 댓글만 골라 원문을 시간순으로 모은다.
//  이걸 판독 프롬프트에 함께 넣어, 명단(part3Roster)을 교환이 끝난 '현재' 순서로 출력하게 한다.
function collectSwapComments(article) {
  const cs = Array.isArray(article?.comments) ? article.comments : [];
  const kw = /바꿈|대바|순번/;
  return cs
    .map((c) => String(c?.content || '').replace(/\s+/g, ' ').trim())
    .filter((t) => t && kw.test(t))
    .slice(0, 15);
}

// ── 대바(대기바꿈) 결정적 적용 ─────────────────────────────────
//  모델은 '인쇄된 원본 순번'만 안정적으로 읽으면 되고(강한 모델로 안정화), 교환은 코드가 못박는다.
//  댓글 예: "당일대바합니다. 연승준 3순번 / 정진영님 20순번 / 서동환님 14순번" → [{연승준,3},{정진영,20},{서동환,14}].
//  의미: 각 사람이 그 순번 '자리'로 이동(그 자리에 있던 사람과 맞교환). 위→아래 순서대로 누적 적용.
export function parseSwapAssignments(comments) {
  const arr = Array.isArray(comments) ? comments : [];
  const ops = [];
  for (const c of arr) {
    const t = String(c?.content ?? c ?? '');
    if (!/대바|대기\s*바꿈|바꿈|순번/.test(t)) continue;   // 교환 댓글만 (잡담 오탐 방지)
    const re = /([가-힣]{2,4})\s*(?:님)?\s*(\d{1,2})\s*(?:순번|번)/g;
    let m;
    while ((m = re.exec(t)) !== null) {
      const name = m[1].replace(/님$/, '').trim();   // 이름 그룹이 '님'까지 흡수했으면 제거
      const pos = Number(m[2]);
      if (name.length >= 2 && pos >= 1 && pos <= 60) ops.push({ name, pos });
    }
  }
  return ops;
}

// ★"반영" 마커 댓글 감지 — 관리자가 대바 요청들을 공식 반영 완료했다는 신호("------반영------" 등).
//  이 마커가 있을 때만 대바를 명단에 못박는다(요청만으론 대기). 마커는 짧은 '반영' 전용 댓글.
//  긴 서술문 속 '반영'(예: "명단에 반영하세요")은 오탐 방지 위해 제외 — 댓글 전체가 사실상 '반영'일 때만.
export function hasReflectionMarker(comments) {
  const arr = Array.isArray(comments) ? comments : [];
  for (const c of arr) {
    const t = String(c?.content ?? c ?? '').replace(/\s+/g, ' ').trim();
    if (!t) continue;
    // 대시·특수문자·공백을 벗겨낸 '핵심'이 '반영'(+완료/됨/했습니다/합니다/끝 선택)이면 마커.
    const core = t.replace(/[-=~*_.·ㅡー—–─▬<>\[\]()]/g, '').replace(/\s/g, '');
    if (/^반영(완료|됨|함|했습니다|합니다|끝|done)?$/.test(core)) return true;
  }
  return false;
}

// 명단(순번순 배열, index=순번-1)에 대바 재배치를 적용. 각 op는 name↔그 pos 점유자 맞교환.
//  이름 매칭은 괄호 교환("A(B)")이면 실제 점유자 B 기준(normRosterName). 명단/순번 밖·미발견은 건너뜀(오손 방지).
//  반환: { roster:교환후배열, applied:["연승준→3", ...] }.
export function applySwapAssignments(roster, ops) {
  if (!Array.isArray(roster) || !roster.length || !Array.isArray(ops) || !ops.length) {
    return { roster: Array.isArray(roster) ? roster.slice() : [], applied: [] };
  }
  const arr = roster.slice();
  const key = (s) => normRosterName(s).name.replace(/\s/g, '');
  const applied = [];
  for (const op of ops) {
    const target = op.pos - 1;
    if (target < 0 || target >= arr.length) continue;
    const cur = arr.findIndex((c) => key(c) === op.name.replace(/\s/g, ''));
    if (cur < 0 || cur === target) continue;          // 명단에 없거나 이미 그 자리면 통과
    const tmp = arr[target]; arr[target] = arr[cur]; arr[cur] = tmp;   // 맞교환
    applied.push(`${op.name}→${op.pos}`);
  }
  return { roster: arr, applied };
}

// 교차검증된 명단으로 회원 본인 순번·상태를 최종 확정(명단 대조 우선). consensus·대바적용 두 곳에서 공용.
//  LLM이 자기 순번을 오독하거나 대바로 자리가 밀렸을 때, 명단에서 이름으로 순번을 확정하고
//  근무 상한(팀수/티오프표 최대순번/커트라인) 밖이면 구조적으로 스페어 확정(색·표결보다 우선).
// "○○님까지 근무" 커트라인 텍스트 파싱 — 괄호 점유자 우선("송민지님(박준서)까지" → 실제 컷 사람=박준서).
//  사용자 원칙: 괄호 안 이름이 그 자리의 실제 주인. display(표기 이름)와 holder(위치 기준 사람)를 분리.
//  괄호는 "이름(점유자)님까지"·"이름님(점유자)까지" 두 위치 다 허용 → holder(점유자) 우선.
// ★님 선택적('님?') — "심영운까지 근무"처럼 님 없이 오는 카톡 관례도 잡는다. 필러어(여기/저기…)는 아래서 제외.
// ★'입니다'도 받는다 — 12/7 "2부 연승준님까지 입니다"가 동사가 없다고 문장으로 안 쳐져, 앞 부의 이름이 2부 커트가 됐다.
const CUTOFF_RE = /(?:(\d{1,3})\s*번\s*)?([가-힣]{2,4})\s*(?:\(\s*([가-힣]{2,4})\s*\)\s*)?님?\s*(?:\(\s*([가-힣]{2,4})\s*\)\s*)?까지\s*[^가-힣]*(?:근무|일\s*됩|일됩|나가|나감|나갑|콜|배정|출근|입니다)/;
const CUT_FILLER = /^(여기|저기|거기|이거|그거|저거|어디|지금|오늘|내일|현재|이번|다음|우리|끝)$/;   // '님' 완화로 생길 오검 제외
const stripNim = (s) => String(s || '').replace(/님$/, '').trim();   // '님?' 완화로 이름에 님이 붙어 잡힐 때(≤3자+님) 제거 → 명단 대조 정확
export function parseCutoffText(article) {
  const t = `${article?.subject || ''} ${article?.text || article?.contentText || article?.content || ''}`;
  const m = t.match(CUTOFF_RE);
  if (!m) return null;
  const display = stripNim(m[2]);
  if (CUT_FILLER.test(display) && !m[1]) return null;   // "여기까지 근무" 등 필러(단, 'N번' 붙으면 유효)
  return { display, holder: stripNim(m[4] || m[3] || m[2]), pos: m[1] ? Number(m[1]) : null, paren: !!(m[3] || m[4]) };
}

// ★한 글에 두 부 소식이 같이 오면 그 부 몫만 읽는다.
//  12/7 "1부 추가 정민철님까지 나갑니다 2부 연승준님까지 입니다" — 글 전체에서 첫 '님까지'만 집어
//  2부 커트가 1부 이야기인 '정민철'이 됐다. 부 표기가 둘 이상일 때만 자르고, 하나면 글 그대로.
const PART_TAG_RE = /([1-3])\s*부/g;
export function partSegment(text, part) {
  const t = String(text || '');
  const p = String(part || '').replace(/\D/g, '');
  if (!p) return t;
  const tags = [...t.matchAll(PART_TAG_RE)];
  if (new Set(tags.map((m) => m[1])).size < 2) return t;
  const i = tags.findIndex((m) => m[1] === p);
  if (i < 0) return '';
  let j = i + 1;
  while (j < tags.length && tags[j][1] === p) j++;
  return t.slice(tags[i].index, j < tags.length ? tags[j].index : t.length);
}
export function partArticle(article, part) {
  const blob = `${article?.subject || ''}\n${article?.text || article?.contentText || article?.content || ''}`;
  const seg = partSegment(blob, part);
  if (seg === blob) return article;
  return { ...article, subject: seg, text: '', contentText: '', content: '' };
}
// ★괄호 없이 이름만 온 커트("연승준님까지")는 칸 이름(괄호 앞)일 수도, 그 사람이 서 있는 자리(괄호 안)일 수도 있다.
//  12/7 2부: 8번 칸이 "연승준(곽호완)", 35번 칸이 "곽호완(연승준)". 경기과는 칸 이름으로 말했다(8번).
//  둘 다 후보로 잡고 지금 확정선에 가까운 쪽을 고른다 — 커트 공지는 몇 칸씩 움직이지, 스무 칸을 뛰지 않는다.
//  ref가 없으면 예전처럼 서 있는 자리(괄호 안)를 먼저 본다.
function cutPosNear(roster, name, ref = 0) {
  if (!Array.isArray(roster) || !name) return 0;
  const key = String(name).replace(/\s/g, '');
  const occ = rosterHitsOf(roster, key);
  const all = [...occ];
  roster.forEach((c, i) => {
    const base = String(c || '').replace(/\s/g, '').replace(/\(.*$/, '');
    if (base === key && !all.includes(i + 1)) all.push(i + 1);
  });
  if (!all.length) return 0;
  if (!(Number(ref) > 0) || all.length === 1) return occ.length ? occ[0] : all[0];
  return all.reduce((b, h) => (Math.abs(h - ref) < Math.abs(b - ref) ? h : b), all[0]);
}
const _gridMaxOf = (g) => (Array.isArray(g) ? g.reduce((m, x) => Math.max(m, Number(x?.pos) || 0), 0) : 0);

// ★이름 없이 숫자만으로 오는 커트 — "28번까지 근무", "25팀까지", "현재 25팀 근무" 등. (사장님 지적: 텍스트 숫자 커트 감지)
//  · "N번까지 …근무동사" → 순번(pos) 커트   · "N팀 …까지" 또는 "현재 N팀 근무/진행" → 팀수(=커트)
const NUMPOS_CUT_RE = /(\d{1,3})\s*번\s*(?:[^가-힣0-9]{0,4}\s*)?까지\s*[^가-힣]{0,4}(?:근무|일\s*됩|일됩|나가|나감|나갑|콜|배정|출근)/;
const NUMTEAM_CUT_RE = /(\d{1,2})\s*팀\s*(?:[^가-힣0-9]{0,6}\s*)?까지/;
const NUMTEAM_CUR_RE = /(?:현재|지금)\s*(\d{1,2})\s*팀(?:\s*(?:까지)?\s*(?:근무|진행|일\s*됩|나감|콜))?/;
function parseNumericCut(text) {
  const t = String(text || '');
  let m = t.match(NUMPOS_CUT_RE);
  if (m) { const n = Number(m[1]); if (n >= 1 && n <= 60) return { pos: n }; }
  m = t.match(NUMTEAM_CUT_RE) || t.match(NUMTEAM_CUR_RE);
  if (m) { const n = Number(m[1]); if (n >= 1 && n <= 60) return { team: n }; }
  return null;
}

// "스페어N번 ○○(님)" 스페어 앵커 — 그 사람이 스페어 N번 = 순번(그 사람)−N 까지 근무 확정.
//  ★사람을 콕 집는 최우선 커트 근거(='까지 근무'와 동급). 변동 크롭이라 티오프표(gridMax)가 덜 읽혀도 이 앵커가 확정선을 바로잡음.
//   예: "24팀 … 스페어1번 장성원님" + 장성원=순번25 → 커트 24(김동우까지 근무). 괄호 점유자 우선(자리 주인).
//  ★두 형식 모두 지원: (A) "스페어1번 장성원님" (스페어→번호→이름), (B) "도대영님 스페어 1번" (이름→스페어→번호, 카톡 관례).
//   형식 A는 뒤 단어를 이름으로 오검("스페어1번 입니다")할 수 있어, 모든 후보를 모아 '명단에 실재하는' 것만 채택한다.
const SPARE_RE_A = /스페어\s*(\d{1,2})\s*번\s*([가-힣]{2,4})\s*(?:\(\s*([가-힣]{2,4})\s*\)\s*)?님?/g;      // (A)
const SPARE_RE_B = /([가-힣]{2,4})\s*(?:\(\s*([가-힣]{2,4})\s*\)\s*)?님?\s*스페어\s*(\d{1,2})\s*번/g;        // (B)
function parseSpareAnchors(article) {
  const t = `${article?.subject || ''} ${article?.text || article?.contentText || article?.content || ''}`;
  const clean = (x) => String(x || '').replace(/님$/, '').trim();
  const out = [];
  let m;
  SPARE_RE_B.lastIndex = 0;  // (B) 이름→스페어 를 먼저(더 구체적)
  while ((m = SPARE_RE_B.exec(t))) { const sn = Number(m[3]); if (sn >= 1 && sn <= 60) out.push({ spareNum: sn, display: clean(m[1]), holder: clean(m[2] || m[1]) }); }
  SPARE_RE_A.lastIndex = 0;
  while ((m = SPARE_RE_A.exec(t))) { const sn = Number(m[1]); if (sn >= 1 && sn <= 60) out.push({ spareNum: sn, display: clean(m[2]), holder: clean(m[3] || m[2]) }); }
  return out;
}
// 후보들 중 '명단에 실재하는 홀더'로 컷이 유효 범위인 첫 앵커를 채택 → {cut, holder, spareNum, display} 또는 null.
function spareAnchorCut(article, roster) {
  if (!Array.isArray(roster) || !roster.length) return null;
  for (const sa of parseSpareAnchors(article)) {
    const sp = rosterPosOf(roster, sa.holder);
    const c = sp - sa.spareNum;
    if (sp > 0 && c >= 1 && c <= roster.length) return { cut: c, holder: sa.holder, spareNum: sa.spareNum, display: sa.display };
  }
  return null;
}

// ★같은 문장에 '몇 팀'이 같이 오면, 그 숫자로 이름을 검산한다.
//  실측 2026-08-23 #27554: "3부 16팀, 오동현(조하빈)님까지 근무됩니다."
//   괄호 점유자 규칙만 쓰면 조하빈(명단 10번)이 컷이 되어 '16팀'과 6칸 어긋났다.
//   그 바람에 티오프를 들고 있던 11~15번이 통째로 스페어로 꺼졌다(박준서 17:14·최재영 17:21·박수현 17:28).
//   한 문장 안에 답이 두 개 들어 있으면, 둘이 서로 맞는 쪽을 고르는 게 옳다.
//  ★괄호 규칙 자체는 그대로 둔다 — "송민지님(박준서)까지"처럼 팀 수가 없는 글에선 여전히 괄호가 답이다.
//   팀 수가 같이 왔고, 괄호 이름은 어긋나는데 앞 이름이 딱 맞을 때만 앞 이름을 쓴다.
// ★팀·순번 숫자는 60까지 받는다 — 3부만 보던 시절 40으로 막아 1·2부 커트 공지('2부 46팀 ○○님까지')를 버렸다(11/23 고침).
const TEAMS_RE = /(\d{1,2})\s*팀/;
function announcedTeams(article) {
  const t = `${article?.subject || ''} ${article?.text || article?.contentText || article?.content || ''}`;
  const m = t.match(TEAMS_RE);
  const n = m ? Number(m[1]) : 0;
  return n >= 1 && n <= 60 ? n : 0;
}

// 커트라인(근무 확정선) 위치를 '괄호 점유자' 기준으로 확정. 명단(교환 후) 우선, 없으면 저장 명단.
//  · 표기 이름은 그대로 두되(예: "송민지님까지" 문구), 위치는 실제 주인(박준서=18) 자리로.
export function resolveCutoff(verdict, article, today = null) {   // export는 검사용 — 커트 판정은 조용히 틀리면 제일 비싸다
  if (!verdict) return;
  const roster = (Array.isArray(verdict.part3Roster) && verdict.part3Roster.length)
    ? verdict.part3Roster
    : (Array.isArray(today?.roster3) ? today.roster3 : []);
  // ★같은 배치표에 이미 있는 다른 사람으로는 고치지 않는다 — 11/23: 23번 '최인아'(정본에 없는 실존 캐디)를
  //  1글자 차 '최수아'(27번에 따로 있음)로 고쳐 '최수아님까지 근무'가 됐다.
  const snapCut = (n) => { const s2 = snapName(n); return (s2 && s2 !== n && roster.some((c) => normRosterName(c).name === s2)) ? n : s2; };
  if (verdict.part) article = partArticle(article, verdict.part);   // ★두 부 소식이 섞인 글은 이 부 몫만
  const pc = parseCutoffText(article);
  if (pc) {
    verdict.cutoffAnnounced = true;
    // 위치: 명단에서 홀더(괄호 점유자) 자리 → 없으면 이미지가 준 기존 위치 유지 → 그것도 없으면 텍스트 'N번'.
    //  (raw 홀더로 조회 — 점유자가 명단에 두 번(자기 자리+빌린 자리) 나오는 이름은 스냅하면 자기 홈 자리로 오조회됨.)
    //  ★괄호 없이 이름만 왔으면 칸 이름·서 있는 자리 둘 다 보고 지금 확정선에 가까운 쪽(cutPosNear).
    const ref = Number(today?.cutLine) || _gridMaxOf(verdict.teeGrid) || _gridMaxOf(today?.teeGrid) || 0;
    const cposHolder = !roster.length ? 0 : (pc.paren ? rosterPosOf(roster, pc.holder) : cutPosNear(roster, pc.holder, ref));
    const cposDisp = !roster.length ? 0 : (pc.paren ? rosterPosOf(roster, pc.display) : cposHolder);
    const teams = announcedTeams(article);
    let cpos = cposHolder;
    let who = pc.holder;
    // ★팀 수가 같이 왔을 때만 검산한다. 괄호가 어긋나고 앞 이름이 딱 맞으면 앞 이름이 컷이다.
    if (teams > 0 && cposDisp === teams && cposHolder !== teams) {
      cpos = cposDisp; who = pc.display;
      verdict._cutSource = `팀수검산(${teams}팀 ↔ ${pc.display}=${cposDisp}번 · 괄호 ${pc.holder}=${cposHolder || '?'}번은 어긋남)`;
      console.log(`·  [커트] "${pc.display}(${pc.holder})님까지" — ${teams}팀과 맞는 쪽은 ${pc.display}(${cposDisp}번). 괄호 이름 ${pc.holder}(${cposHolder || '?'}번)은 쓰지 않습니다.`);
    } else if (teams > 0 && cposHolder > 0 && cposHolder !== teams && cposDisp !== teams) {
      // 어느 쪽도 팀 수와 안 맞는다 — 조용히 한쪽을 고르면 그게 다음 사고가 된다. 사람이 보게 남긴다.
      console.warn(`⚠️ [커트] "${teams}팀"인데 이름으로 잡힌 자리는 ${cposHolder}번(${pc.holder}) — 팀 수와 어긋납니다. 배치표 검수에서 확인이 필요합니다.`);
      verdict._cutMismatch = { teams, holder: pc.holder, holderPos: cposHolder, display: pc.display, displayPos: cposDisp };
    }
    if (cpos > 0) verdict.cutoffPosition = cpos;
    else if (pc.pos != null && !(Number(verdict.cutoffPosition) > 0)) verdict.cutoffPosition = pc.pos;
    // ★이름: 공지 텍스트 오탈자를 확정 사전으로 보정(예: "김도우"→유일 1글자차 확정명 "김동우"). 위치는 위에서 이미 확정.
    verdict.cutoffName = snapCut(who);
  } else if (verdict.cutoffAnnounced && verdict.cutoffName) {
    const holder = normRosterName(verdict.cutoffName).name;         // "연승준(서동환)" → 서동환
    verdict.cutoffName = snapCut(holder);                          // 오탈자 보정
    if (roster.length && !(Number(verdict.cutoffPosition) > 0)) {
      const cpos = rosterPosOf(roster, holder);
      if (cpos > 0) verdict.cutoffPosition = cpos;
    }
  }
  // ── 스페어 앵커 최우선 오버라이드: "스페어N번 ○○" → 커트 = ○○ 순번 − N. ──
  //  변동 크롭의 티오프표가 덜 읽혀 gridMax가 낮게 나와도(예: 컷20) 사람을 콕 집은 이 앵커로 확정선을 바로잡는다.
  //  오탐 방지: (1)이름이 3부 정본 명단(roster3)에 실재 (2)커트가 [1, 명단길이] 범위. 둘 다 아니면 무시(기존 유지).
  const canon = (Array.isArray(today?.roster3) && today.roster3.length) ? today.roster3 : roster;  // 정본 전체명단 우선
  const sa = spareAnchorCut(article, canon) || spareAnchorCut(article, roster);
  if (sa) {
    verdict.cutoffAnnounced = true;
    verdict.cutoffPosition = sa.cut;
    // ★teamCount(=확정선)도 앵커값으로 못박는다 — 변동크롭의 낮은 teamCount/gridMax가 cutLine·근무판정을
    //  되돌리지 못하게(today.mjs teamCount 블록이 이 값을 최우선으로 써 cutLine·근무/스페어를 재계산).
    verdict.teamCount = sa.cut;
    const cutName = canon[sa.cut - 1] || roster[sa.cut - 1] || '';
    if (cutName) verdict.cutoffName = snapCut(normRosterName(cutName).name);
    verdict._cutSource = `스페어앵커(${sa.display} 스페어${sa.spareNum}번→컷${sa.cut})`;
  }
}

// ── 텍스트 당추·커트라인 글을 Gemini 없이 코드로만 판독 → 최소 verdict(신호 없으면 null) ──
//  배치표는 '이미지'라 로컬 VLM으로 갈아탔지만, 당일추가·커트("27팀 ○○님까지 근무") 같은 '텍스트' 글은
//  비전 모델이 아니라 정규식으로 읽는 게 맞다. 여기서 잡으면 Gemini 호출 0(크레딧 소진 무관) + 13명 스팸 제거.
//  ★오탐 방지 3중 가드: (1)다른 부만 명시되고 내 부 언급 없으면 포기, (2)커트 홀더가 내 부 명단에 있거나
//   (3)팀수(N팀)가 명시됐을 때만 relevant. 그 외(잡담·사진·모호)는 null → 기존 Gemini/‘직접 확인’ 폴백에 위임.
function codeReadTextVerdict(article, member, today = null, bref = today) {   // bref = 배치표 사실(명단·근무선), today = 이 회원 값
  const p = String(member?.part || '3').replace(/\D/g, '') || '3';
  const fullBlob = `${article?.subject || ''}\n${article?.text || article?.contentText || article?.content || ''}`;
  // 다른 부만 언급되고 내 부 언급이 없으면 → 남의 부 소식 → 코드판독 포기(안전).
  if (new RegExp('[1-9]\\s*부').test(fullBlob) && !new RegExp(`${p}\\s*부`).test(fullBlob)) return null;
  // ★두 부 소식이 한 글에 섞였으면 내 부 몫만 읽는다(12/7). 날짜는 원래 제목에서 읽는다.
  const origSubject = article?.subject || '';
  article = partArticle(article, p);
  const blob = `${article?.subject || ''}\n${article?.text || article?.contentText || article?.content || ''}`;
  const pc = parseCutoffText(article);
  let team = extractTeamCount(blob, member)
    || extractBareTeamCount(article?.subject, article?.text || article?.contentText || article?.content, member);
  // "N팀 …님까지 근무" — 부 표기 없이 팀수+커트가 같이 오는 당추 관례(예: "27팀 김기선(김도우)님까지").
  if (!team && pc) {
    const mt = blob.match(/(\d{1,2})\s*팀[^0-9]{0,14}까지/) || blob.match(/(\d{1,2})\s*팀/);
    if (mt) { const n = Number(mt[1]); if (n >= 1 && n <= 60) team = n; }
  }
  // ★이름 없는 숫자 커트("28번까지 근무"·"25팀까지") — 이름 커트가 없어도 감지(사장님 지적).
  const numCut = parseNumericCut(blob);
  if (!team && numCut && numCut.team) team = numCut.team;
  const roster = Array.isArray(bref?.roster3) ? bref.roster3 : [];
  const holderPos = pc && roster.length ? (pc.paren ? rosterPosOf(roster, pc.holder) : cutPosNear(roster, pc.holder, Number(bref?.cutLine) || _gridMaxOf(bref?.teeGrid))) : 0;
  // ★스페어 앵커("도대영님 스페어 1번"·"스페어1번 장성원") → 컷 = 그 사람 순번 − N. 카톡 실시간 컷이동의 핵심 신호.
  const sa = spareAnchorCut(article, roster);
  const saCut = sa ? sa.cut : 0;
  const saName = sa ? normRosterName(roster[sa.cut - 1] || '').name : '';
  if (!team && !(holderPos > 0) && !saCut && !numCut) return null;       // 부 신호 불충분 → 위임
  const dm = String(origSubject).match(/(?:\d{4}년\s*)?\d{1,2}월\s*\d{1,2}일(?:\s*[월화수목금토일]요일)?/);
  // 커트 위치: 이름커트 > 이름홀더순번 > 숫자순번커트(N번) > 스페어앵커 > 팀수
  const cutPos = (pc && pc.pos != null) ? pc.pos : (holderPos > 0 ? holderPos : ((numCut && numCut.pos) || saCut || team || null));
  const myPos = Number(today?.myPosition) || 0;
  // ★본인 상태를 순번 vs 커트/팀수로 코드가 확정 — 명단이 없어도(텍스트 소식) decide가 남은인원을 계산하도록 씨앗을 심는다.
  //  순번0(미배정·병가 등)은 이 글로 단정하지 않고 unknown(피드만) — 당추는 '근무선 이동'이라 부재자를 근무로 되살리지 않음.
  const myStatus = myPos > 0 ? (cutPos && myPos <= cutPos ? 'assigned' : 'spare') : 'unknown';
  return {
    relevant: true,
    part: p,
    category: '변동',
    cutoffAnnounced: !!pc || !!saCut || !!(numCut && (numCut.pos || numCut.team)),
    // 이름커트 > 스페어앵커 > 숫자순번커트(명단에서 그 순번 이름)
    cutoffName: pc ? pc.holder : (saName || ((numCut && numCut.pos && roster.length) ? normRosterName(roster[cutPos - 1] || '').name : '')),
    cutoffPosition: cutPos,
    teamCount: (saCut || team) || null,
    dateLabel: dm ? dm[0].trim() : '',
    myStatus,
    myCellColor: 'unknown',
    teeTime: null, course: '',
    myPosition: myPos || null,
    confidence: 0.85,
    _codeText: true,
    _source: 'code:text',
  };
}

// 날짜 라벨 같은 날 비교('7월 29일'·'2026년 7월 29일' 모두 '7-29'). 둘 다 있어야 True(불확실하면 보수적으로 False).
function sameDayLabel(a, b) {
  const key = (s) => { const m = String(s || '').match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일/); return m ? `${Number(m[1])}-${Number(m[2])}` : ''; };
  const ka = key(a), kb = key(b);
  if (!ka || !kb) return false;
  return ka === kb;
}

// ── 텍스트 취소 감지(B) — "내 이름 + 못 나감/취소/빠짐" 글·댓글 → 순번 제외(off:removed). AI 추가 없음. ──
//  현장 취소는 새 배치표가 아니라 댓글 한 줄로 오는 경우가 많다. 이미 판독된 글의 원문을 코드로만 훑어
//  '이 사람(회원)의 취소'인지 판정한다. 티오프/예약 취소("인 13:35 취소")·부정문("취소 없음")은 배제.
function detectSelfCancel(article, member) {
  const name = String(member?.name || '').replace(/\s/g, '');
  if (name.length < 2) return false;
  const chunks = [article?.subject, article?.text];
  if (Array.isArray(article?.comments)) for (const c of article.comments) chunks.push(typeof c === 'string' ? c : (c?.content || c?.text));
  const flat = chunks.filter(Boolean).join(' ').replace(/\s+/g, '');
  if (!flat) return false;
  // 사람 취소 표현(공백 제거된 텍스트 기준). '취소'는 넓어서 이름 인접(±14자)일 때만 인정.
  const cancelRe = /(취소|못나|못가|못옴|못와|빠집니다|빠져|빠질|빠짐|결근|불참|제외|펑크|안나가|안나옴|노쇼)/;
  const negRe = /(취소없|취소자없|취소안|취소불가|취소해주|취소해\s*드|취소가능|취소문의|예약취소|티오프취소|타임취소)/;
  let from = 0;
  while (true) {
    const idx = flat.indexOf(name, from);
    if (idx < 0) return false;
    from = idx + name.length;
    // 이름 바로 뒤가 근무/배정이면 이 사람은 '근무자'(예: "○○ 취소되어 △△님 근무"의 △△) → 취소 대상 아님.
    const after = flat.slice(idx + name.length, idx + name.length + 6);
    if (/^(님)?(근무|배정|출근|콜)/.test(after)) continue;
    const win = flat.slice(Math.max(0, idx - 14), idx + name.length + 14);
    if (cancelRe.test(win) && !negRe.test(win)) return true;   // 내 이름 인접에 사람-취소 표현
  }
}
// 텍스트 취소가 '나(회원)의 오늘 순번 제외'로 확정되면 verdict를 off:removed로 표식(applyVerdict가 배관 처리).
function applySelfCancel(v, article, today, member) {
  if (!v || !detectSelfCancel(article, member)) return;
  if (v.dateLabel && today?.date && !sameDayLabel(today.date, v.dateLabel)) return;   // 다른 날 취소 명시 → 오늘 안 건드림
  // 오늘 순번/근무로 잡혀 있었어야 '제외'가 의미 있음(처음부터 없던 사람은 무관).
  const wasIn = Number(today?.myPosition) > 0 || ['assigned', 'work', 'your_turn', 'spare', 'waiting', 'near'].includes(String(today?.status || ''));
  if (!wasIn) return;
  v.relevant = true;
  v.myStatus = 'off';
  v._offReason = 'removed';
  v._prevPosition = Number(today?.myPosition) || null;
  v.teeTime = ''; v.course = '';
  v._selfCancel = `텍스트 취소 감지: "${member?.name}" 순번 제외(off)`;
}

function fixMemberPosByRoster(v, member = memberFromEnv(), today = null) {
  if (!v) return;
  // ★근태칸 오프 게이트(최우선) — 조배치표 근태칸에 휴무/휴가/병가/연차/반차/월차/격리가 '손으로 적힌' 사람은
  //  티오프·순번 판독이 어떻게 흔들리든 무조건 오프. (사람이 확정 표기한 근태 > 모델의 색·순번 판독)
  //  예: 도대영·조하빈 "휴무" — 모델이 근무/스페어로 오독해도 여기서 오프로 못박아 오알림을 원천 차단.
  const dutyNk = String(member.name || '').replace(/\s/g, '');
  const dutyCd = String((v.crewDuty && v.crewDuty[dutyNk]) || '');
  if (/휴무|휴가|병가|격리|연차|반차|월차/.test(dutyCd)) {
    v.myPosition = 0;
    v.myStatus = 'off';
    v.teeTime = ''; v.course = '';
    v._teeSource = `duty-off(${dutyCd})`;
    v._dutyOff = dutyCd;   // ★interpretForMember가 이 표식을 보고 표/명단 재해석을 건너뛰게(오프가 되살아나지 않게)
    // ★확정된 병가·휴가는 다일 지속 근태 — 이번 판독이 일반 '휴무'로 강등(블루셀 병가→옐로 휴무 오독·근태칸 누락)해도 이어받는다.
    //  안 그러면 새 배치표 첫 판독마다 병가자에게 '휴무' 알림이 나간다(사용자 지적).
    const _persistOff = (today && (today.offType === 'sick' || today.offType === 'vacation')) ? today.offType : null;
    v.offType = /병가/.test(dutyCd) ? 'sick' : /휴가|연차|반차|월차/.test(dutyCd) ? 'vacation' : (_persistOff || 'off');
    delete v._uncertain;
    return;
  }
  if (!Array.isArray(v.part3Roster) || !v.part3Roster.length) return;
  const res = resolveMemberInRoster(v.part3Roster, member, v);
  const rp = res.pos;
  // ★동명이인(배치표에 같은 이름이 여러 순번)인데 어느 자리가 회원인지 확정 불가.
  //  잘못된 동명이인에게 '근무 배정' 오알림이 가는 걸 막으려 자동 근무승격을 보류(스페어로 보수 처리)하고 플래그.
  //  관리자가 member.homonymPos로 자리를 지정하면 확정 처리(resolveMemberInRoster에서 이미 반영).
  if (res.ambiguous) {
    const crew = res.crewN ? `, 조배치표 ${res.crewN}조` : '';
    v._ambiguousIdentity = `동명이인 '${member.name}': 명단 ${res.hits.join('·')}순번${crew} → 자동 근무배정 보류(homonymPos로 자리 지정 필요)`;
    v.myPosition = rp;
    if (['assigned', 'work', 'your_turn'].includes(v.myStatus)) { v.myStatus = 'spare'; v.teeTime = ''; v.course = ''; }
    return;
  }
  if (rp <= 0) {
    // ★댓글(대바)로 이 부를 넘기고 떠난 사람 — 오독이 아니다. 이 부와는 상관없어졌다(카드를 비운다).
    //  11/25 김홍구: 1부 선발을 넘기고 2부로 갔는데 '이름 안 보임 = 오독 의심'으로 다뤄 1부 2번이 남아 1·2부 둘로 잡혔다.
    //  ★모든 부(12/9) — 예전엔 3부를 뺐다(3부 기본 카드는 지울 수 없어서). 이제 memberround가 3부 카드도 '넘김'으로 비운다.
    const _dl = (Array.isArray(v.dabaLeft) ? v.dabaLeft : []).map((n) => String(n || '').replace(/\s/g, ''));
    if (_dl.includes(String(member.name || '').replace(/\s/g, ''))) {
      v.myPosition = 0; v.myStatus = 'off'; v.teeTime = ''; v.course = '';
      v._dabaLeft = true;
      v._posFixed = '대바 댓글로 이 부를 넘김';
      delete v._uncertain;
      return;
    }
    // ── 회원이 명단에서 '정확히' 안 잡힘. 옛(스테일) 순번으로 근무 오알림을 내보내지 않는 게 핵심. ──
    //  ★비-주회원(interpretForMember)은 v.rosterReliable이 안 실려 undefined → 옛 가드가 아예 발동 못 했다.
    //   그래서 서동환(오독)이 스테일 순번7로 새 근무 오알림을 냈다. 아래는 rosterReliable에 의존하지 않는다.
    const near = findNearName(v.part3Roster, member.name);                    // 한 글자 차이 쌍둥이 이름(오독 의심)
    const rosterLen = Array.isArray(v.part3Roster) ? v.part3Roster.filter(Boolean).length : 0;
    const trustAbsent = v.rosterReliable || rosterLen >= 9 || !!near;         // 부재로 다룰 근거(짧은·텍스트 소식이면 false)
    if (!trustAbsent) return;                                                 // → 옛 순번 유지(회귀 없음)

    const prevPos = Number(v.myPosition) || 0;
    const todayPos = Number(today?.myPosition) || 0;
    const hadState = prevPos > 0 || todayPos > 0
      || ['assigned', 'work', 'your_turn', 'spare', 'waiting', 'near'].includes(String(today?.status || ''));
    v.myPosition = 0;
    if (!hadState) return;   // ★지켜야 할 스테일 상태 없음(대개 1·2부·신규) → 순번만 0, 헛 '확인필요' 노이즈·오알림 없음

    // ── 여기부터: 최신 명단에 이름 없음 + 지켜야 할 스테일 상태 있음 = 스테일 근무 오알림 위험. ──
    if (near || !v.rosterReliable) {
      // ★오독/불안정 부재 — '빠짐(off)' 단정 금지(실제 근무 중일 수 있음). 중립(대기)+'확인 필요' + 스테일 순번 비움.
      if (near) v._nameMisread = `명단에 '${near.name}'(순번 ${near.pos}) — '${member.name}'과(와) 한 글자 차이. 이름 오독 의심`;
      v._uncertain = v._uncertain || (near
        ? `배치표에서 '${member.name}' 이름 판독이 불확실합니다(유사 이름 '${near.name}') — 원문(배치표)을 직접 확인하세요`
        : '배치표 명단에서 이름을 찾지 못했습니다 — 원문(배치표)을 직접 확인하세요');
      v._posFixed = near ? `명단 대조: 순번 ${prevPos || '?'}→불명(이름 오독 의심)` : `명단 대조(불안정): 순번 ${prevPos || '?'}→없음`;
      v._absent = true;                                    // ★applyVerdict·processForMember가 스테일 순번으로 근무 되살리기 차단
      v.myStatus = 'spare'; v.teeTime = ''; v.course = '';
      return;
    }

    // ── 신뢰 판독(주회원) + 쌍둥이 이름 없음 = 진짜 부재 확정(기존 도대영·조하빈 off 보호와 동일). ──
    if (prevPos > 0) v._posFixed = `명단 대조: 순번 ${prevPos}→없음(이 부 명단에 부재)`;
    if (sameDayLabel(today?.date, v.dateLabel)) {
      v.myStatus = 'off';
      // ★확정 병가·휴가는 '부분(부별 잘린) 배치표'에 안 나올 뿐 근태가 지속되는 것 — '순번 빠짐(removed)'으로
      //  강등하지 않고 그 근태를 그대로 잇는다. removed로 두면 today.mjs가 offType을 지워 병가자에게
      //  '휴무/순번 빠졌어요' 오알림이 배치표 업데이트마다 나간다(사용자 지적).
      if (today && (today.offType === 'sick' || today.offType === 'vacation')) {
        v.offType = today.offType;                 // 병가/휴가 유지(안정 off — removed 아님)
      } else {
        v._offReason = 'removed';
      }
      v._prevPosition = todayPos || prevPos || null;
      v.teeTime = ''; v.course = '';
    } else {
      v.myStatus = 'spare'; v.teeTime = ''; v.course = '';
    }
    return;
  }
  const prevPos = Number(v.myPosition) || 0;
  const gridMax = Array.isArray(v.teeGrid) ? v.teeGrid.reduce((mx, g) => Math.max(mx, Number(g?.pos) || 0), 0) : 0;
  const annCut = (v.cutoffAnnounced && Number(v.cutoffPosition) > 0) ? Number(v.cutoffPosition) : 0;
  const intern = Number(v.internCount) > 0 ? Number(v.internCount) : 0;
  const team = Number(v.teamCount) > 0 ? Number(v.teamCount) : 0;
  // 근무 상한(정규 캐디 근무선) 우선순위:
  //  1) 명시 커트라인("○○까지 근무") — 사람을 콕 집음, 최우선.
  //  2) 티오프표 번호 최대순번(gridMax) — '번호 매겨진' 정규 매칭만. 인턴(노란칸)은 번호가 없어 자동 제외 → 정확.
  //  3) 팀수("N팀") − 인턴수 — 최후 보루. "N팀"은 배치표마다 인턴 포함 여부가 달라 인턴수를 빼 정규만 남김.
  //  ★인턴 캐디는 정규 순번을 차지하지 않으므로 정규 스페어 계산에 영향 없음(gridMax가 인턴을 이미 배제).
  const workLimit = annCut > 0 ? annCut : (gridMax > 0 ? gridMax : Math.max(0, team - intern));
  if (rp !== prevPos) v._posFixed = `명단 대조: 순번 ${prevPos || '?'}→${rp}`;
  v.myPosition = rp;
  // ★54·찾근 = 우선배치 '무조건 근무'(사용자 확정): 커트라인 밖이어도 스페어 강등 안 함.
  //  근거: 명단 셀 태그(guaranteedWork) 또는 1부 배경색 판독(myAssign 54/찾근). (1,3·2,3·조출은 커트라인 따름 = 예외 아님)
  const nk = String(member.name || '').replace(/\s/g, '');
  const cd = String((v.crewDuty && v.crewDuty[nk]) || '');   // 조배치표 근무표시(예: "54h","찾근")
  const guaranteed = (Array.isArray(v.guaranteedWork) && v.guaranteedWork.some((n) => String(n).replace(/\s/g, '') === nk))
    || ['54', '찾근'].includes(String(v.myAssign || ''))
    || /54/.test(cd) || /찾근/.test(cd);
  if (guaranteed) {
    if (!['assigned', 'work', 'your_turn'].includes(v.myStatus)) v.myStatus = 'work';
    v._teeSource = 'guaranteed-work(54/찾근)';
    delete v._uncertain;
    resolveTeeByGrid(v, member); // 무조건 근무 → 티오프표에서 시각 확정
  } else if (workLimit > 0 && rp > workLimit) {
    v.myStatus = 'spare'; v.teeTime = ''; v.course = '';
    v._teeSource = 'roster-beyond-cut';
    delete v._uncertain;
  } else if (rp !== prevPos) {
    resolveTeeByGrid(v, member); // 근무 범위 안 + 순번 교정 → 티오프표 재해석
  }
}

// ★명단을 '나중에' 갈아끼운 뒤 본인 자리를 다시 세우는 통로(교정소급 전용).
//  1번 회원은 judge()가 판독 당시 명단으로 이미 순번을 확정해둔다. 그 뒤에 교정 명단만 었으면
//  카드가 스스로 모순된다 — 실측 2026-08-21: 명단은 27번이 김홍구인데 myPosition은 옛 30이 그대로라,
//  순번표는 27번 근무를 가리키는데 히어로만 '스페어 · 30번째'라고 떴다.
//  다른 회원은 interpretForMember가 매번 명단에서 자리를 다시 뽑아 이 구멍이 없었다.
export function relocateOnRoster(v, member = memberFromEnv(), today = null) {
  if (!v) return v;
  fixMemberPosByRoster(v, member, today);
  return v;
}

function buildPrompt(article, member = memberFromEnv()) {
  const { name, part } = member;
  const wdesc = partWindowDesc(member);   // 이 회원(부) 티오프 시간대 서술 — 3부면 "16시 이후(저녁까지)"
  const anchor = '';
  const hasImg = !!article.images?.length;
  const ts = Number(article.writeDate);
  const postedHour = Number.isFinite(ts) && ts > 1e12 ? new Date(ts).getHours() : null;
  const postedLine = postedHour != null
    ? `- 게시 시각: ${postedHour}시 (${postedHour >= 12 ? '정오 이후' : '정오 이전'})`
    : '';
  const swapCmts = hasImg ? collectSwapComments(article) : [];
  const swapBlock = swapCmts.length ? `

[★댓글 — 대기 순번 교환(대기바꿈/대바) — 반드시 명단에 반영]:
아래는 이 배치표에 달린 '대기 순번 교환' 댓글입니다(위=먼저, 시간순). part3Roster·myPosition 등 순번 판단에 이 교환을 **모두 적용**해, 교환이 끝난 '현재' 순번 순서로 명단을 출력하세요. 이미지의 원래 순서보다 이 댓글 교환이 우선입니다.
- "조하빈17번 최수원27번" = 조하빈을 17번 자리, 최수원을 27번 자리로(서로 맞바꿈).
- "A B 대기바꿈"·"A ㅡ B 바꿈" = A와 B의 대기 순번을 맞바꿈.
- "A(B)"(괄호 안 사람) = 그 자리 실제 주인은 괄호 안 B.
- "당일대바 A 3순번 B 20순번" = A를 3번, B를 20번 자리로.
- 위에서 아래로 순서대로 누적 적용. 이름이 "${name}"과 무관해도 순번이 밀리면 반영하세요.
${swapCmts.map((c, i) => `${i + 1}) ${c}`).join('\n')}` : '';
  const isKakao = /카톡|카카오/.test(article.menuName || '');
  const kakaoNote = isKakao ? `

★출처=캐디 단톡방 메시지입니다 (매우 중요):
- "${name}"(${part}부)이 속한 단톡방이라, 부(部) 표시가 없어도 근무 커트라인("○○까지 나갑니다/근무/입니다/콜"), 배치·추가·시간 변동 메시지는 **${part}부 관련으로 간주**하세요(relevant=true, part=${part}). 단톡방에선 후속·정정 메시지에 "${part}부"를 다시 안 붙이는 게 보통입니다.
- 예외: 메시지가 명시적으로 "1부"/"2부"로만 한정되면 그 부로(다른 부는 무관). 순수 잡담·인사·"사진을 보냈습니다"·개인 근태신청은 relevant=false.` : '';
  return `당신은 골프장 캐디 "${name}"(${part}부)의 개인 비서입니다.
아래 ${isKakao ? '캐디 단톡방 메시지' : '네이버 카페 글'}가 "${name}"님에게 어떤 의미인지 판단하세요.${anchor}

[글]
- 제목: ${article.subject || ''}
- 게시판: ${article.menuName || ''}
- 작성자: ${article.writer || ''}
${postedLine}
- 본문: ${(article.text || '').slice(0, 600)}
- 첨부 이미지: ${hasImg ? '있음 — 배치표/번호표(순번·이름 목록 + 티오프 시간표)일 수 있으니 반드시 읽으세요.' : '없음 — 제목/본문 텍스트로만 판단.'}${kakaoNote}${swapBlock}

[배경지식]
- 리버힐 캐디는 1·2·3부로 나뉘고 각 부는 완전 독립. "${name}"은 ${part}부만 관련(다른 부 내용은 무관).
- 부(部)별 티오프 시간대: 1부=오전 이른 시간(아웃/인 6~9시대), 2부=낮(대략 10~15시대), 3부=16시 이후(저녁까지). "${name}"은 ${part}부라 티오프 시간대가 **${wdesc}**입니다. **이 시간대 밖(다른 부 시간)만 있는 글은 "${name}"과 무관합니다.**
- 배치표/번호표: 각 부 "순번·이름" 목록과 "OUT n부 IN" 티오프표(가운데=티오프 시간, OUT/IN=코스). 순번이 티오프 칸에 등록되면 그 사람 근무 확정.
- 배경색: 회색=스페어(대기), 흰색/색칠됨=근무 확정. 이름 옆 "(2,3)"·"(54)" 같은 숫자표기는 그 사람이 여러 부에 걸쳐 일한다는 표시(부 중복)라, 이름만으론 어느 부 소식인지 모호합니다(→ 시간대로 판단).
- "○○님까지 일됩니다/근무/나갑니다" = 그 사람까지(포함) 순번 근무 확정. 표현은 작성자마다 불규칙("나가요","콜","다근무","까지만" 등)해도 '뜻'으로 파악.
- ★약어(캐디 은어, 오독 주의): **"당추"="당일추가"** — 그날 갑자기 팀이 더 생겨 근무 커트라인이 뒤로 밀린다(=더 많은 사람이 근무). "당직"과 절대 혼동 금지. "조출"=조기출근, "후출"=후발출근, "노쇼"=예약 불참.
- ★표기: **"인코스/아웃(코스) HHMM"**(네 자리 숫자)=코스(IN/OUT)+티오프 시각(예 "인코스 1722"→IN코스 17:22, "아웃 1735"→OUT 17:35). 이 티오프 시각이 ${part}부 시간대(${wdesc})면 부 표시가 없어도 ${part}부 글입니다.
- ★**"N번 ○○님까지"의 N(숫자+'번')은 대기 순번입니다(홀 번호·시각 아님).** 예: "당추 17번 조하빈님까지 근무입니다"=순번 17번 조하빈님까지 근무 확정 → cutoffName="조하빈", cutoffPosition=17, cutoffAnnounced=true, relevant=true. 이런 커트라인/당추 글은 "${name}"의 순번과 직접 관련되니 절대 무관(relevant=false)으로 버리지 마세요.
- ★당추(당일추가)로 **새 예약이 끼워진 티오프 시각**이 글에 있으면 addedTees 에 {time,course}로 넣으세요. 예 "인코스 1722 당추…" → addedTees=[{"time":"17:22","course":"IN"}], "아웃 1735 당추" → [{"time":"17:35","course":"OUT"}]. 여러 개면 모두. 당추로 삽입된 시각이 아니면 [].
- 순번 교환: 이름 옆에 (54)/(2,3)이 아닌 '다른 사람 이름'이 붙으면 두 사람이 자리를 맞바꾼 것. 그 자리의 진짜 대기자는 '바뀐 사람'. "${name}"의 진짜 순번은 "${name}"이 실제 들어간 자리로 판단.
- 스페어 = 대기(당일 근무로 바뀔 수 있음, 휴무 아님). "가배치/임시배치"는 참고용이니 relevant=false 로.

[판단 기준]
- "${name}"의 ${part}부 순번/근무/출근에 영향을 주거나 전체 공지면 relevant=true.
- 다른 부만의 내용, 남의 개인 근태신청(내 이름 없음)은 relevant=false.
- "${name}"이 근무 확정(흰색이거나 티오프 배정)이면 "${name}"의 티오프 시간(HH:MM)과 코스(OUT/IN)를 읽으세요(교환됐으면 바뀐 자리 기준).
- "${name}"의 순번(myPosition)은 항상 읽으세요(이미지의 그 사람 번호).
- ★★teeTime엔 오직 "${name}" 본인이 배정된 티오프만 넣으세요. 취소·추가·변동·노쇼 글에서 언급된 '남'의 시간(예: "인 13시35분 취소 박진수님까지"의 13:35는 박진수 관련 시간)은 "${name}"의 티오프가 절대 아니므로 teeTime=null. "${name}" 자리의 시간이 확실할 때만 채우세요.
- ★★${part}부 티오프 시간대는 ${wdesc}입니다. 이 시간대 밖 시각만 있는 글은 ${part}부가 아니라 다른 부이므로 "${name}"과 무관(relevant=false, part=해당 부).

★★★ "${name}"의 근무/스페어 판정 — **이름칸 '배경색'이 최우선 근거입니다** (이번 오류의 핵심):
1) 먼저 배치표에서 "${name}" 이름칸의 **배경색**을 확인해 myCellColor 에 넣으세요: **흰색/녹색/하늘색 등 색칠됨 = 근무 확정**, **회색 = 스페어(대기)**.
2) **색칠됨(특히 흰색) = 근무 확정.** 티오프 시간표에 "${name}" 순번이 아직 안 보여도 **근무 확정은 그대로 유지**하세요(팀·티오프는 나중에 매칭될 수 있음). → myStatus="assigned"(티오프도 보이면) 또는 "work"(색은 근무인데 티오프 아직 미매칭). **티오프가 없다는 이유로 절대 스페어로 강등하지 마세요.**
3) **회색 = 스페어(대기)** → myStatus="spare", teeTime=null.
4) 티오프(teeTime)는 오직 "OUT n부 IN" 시간표에서 "${name}" 순번이 그 시간 칸에 있을 때만 인정. 없으면 teeTime=null (단, 이름칸이 흰색이면 myStatus는 여전히 근무 확정).
5) 오른쪽 "조(組)" 목록이나 대기 명단에서 근처 줄에 보이는 시간을 "${name}"에게 붙이지 마세요(줄 맞춤일 뿐).
6) 배경색을 도저히 알 수 없을 때만(myCellColor="unknown") 티오프 유무로 판단(있으면 근무, 없으면 스페어).

★ ${part}부 티오프 표(teeGrid) 정확 추출 — ★★행에 순서대로 번호를 매기는 실수를 절대 하지 마세요:
- 표는 [OUT 순번칸 | 시간칸 | IN 순번칸] 3열 구조입니다. **대부분의 시간 행은 순번칸이 비어 있습니다**(시간만 있고 아무 숫자 없음).
- 각 시간 행에서 OUT칸에 **눈으로 실제 인쇄된 숫자**가 보이면 {"pos":그 숫자,"time":그 행 시간,"course":"OUT"}, IN칸에 숫자가 보이면 {"pos":그 숫자,"time":그 행 시간,"course":"IN"}. OUT·IN 둘 다 비어 있으면 그 행은 teeGrid에 넣지 마세요.
- ★절대 맨 위 행부터 1,2,3,4…로 순번을 지어내지 마세요. OUT 순번과 IN 순번은 **각각 별개의 띄엄띄엄한 수열**입니다(예: OUT=1,3,6,10,13 … / IN=2,7,9,11 …). 대부분 행은 순번이 없습니다.
- 시간은 위→아래로 일정 간격 증가(예: 16:32,16:39,16:46,16:53,17:00,17:07,17:14,17:21,17:28…). 순번이 인쇄된 행을 찾아 그 행의 시간과 정확히 짝지으세요.
- ${name}의 티오프는 코드가 이 표에서 ${name} 순번(myPosition)으로 찾습니다 — 표만 정확히 옮기고 myPosition만 정확히 읽으면 됩니다.
- ★★인턴 캐디(노란색 칸): OUT/IN칸이 **순번 숫자 없이 노란색으로 채워진 칸**은 '인턴 캐디'가 배정된 팀입니다(그날그날 섭외되는 임시 캐디, 정규 순번 아님). **이 노란 칸은 절대 teeGrid에 순번(pos)으로 넣지 마세요**(정규 순번 오염 방지). 대신 internTees 배열에 {"time":시간,"course":"OUT/IN"}로 따로 적고, internCount=노란 칸 개수. 노란 칸이 없으면 internTees=[], internCount=0.

★★ 배치표의 '부(部) 이중 표시' — 가장 확실한 근거 (환각 방지 이중검증):
- 각 부(部) 티오프 표에는 부를 알려주는 **두 가지 확실한 표시**가 있습니다: (1)맨 위 헤더 [OUT | N부 | IN]의 가운데 "N부" 글자, (2)표 전체의 **고유 배경색**(부마다 다름).
- boardTables 에 이미지에서 보이는 각 부 표를 [{part, color}] 배열로 넣으세요: part=헤더의 부 숫자, color=그 표의 대표 배경색 이름(한국어 그대로, 예 '보라'·'하늘색'·'분홍'). 3부 표 하나면 [{"part":3,"color":"보라"}], 전체 배치표라 1·2·3부 표가 다 있으면 세 개 모두. 배치표가 아니거나 표가 안 보이면 [].
- ★part도 color도 '눈에 실제로 보이는 것'만. 추측 금지. 이 헤더와 색이 part 판단의 최우선 근거입니다(둘이 서로 검증).

★ 부(部) 판단 (지어내기 금지 — 이번 오류의 핵심):
- part 에 이 글이 몇 부에 관한 것인지 넣으세요: **배치표 표(boardTables: 헤더+색)가 있으면 그게 최우선**, 없으면 제목/본문의 "1부/2부/3부" 명시, 그것도 없으면 티오프 시간대로 확실하면 그 숫자, 전혀 알 수 없으면 "unknown".
- **절대 기본값으로 ${part}부라고 가정하지 마세요.** ${part}부라는 근거(명시된 "${part}부" / "${name}" 이름·순번 / ${part}부 배치표 / ${part}부 시간대(오후·저녁) 티오프)가 하나도 없으면 part는 실제 부 숫자 또는 "unknown"으로.
- part 가 ${part}가 아닌 다른 부로 확인되면 relevant=false (다른 부는 "${name}"과 무관).
- ⏰게시 시각 참고: ${part}부 추가·변동 소식은 보통 정오(12시) 이후 올라옵니다. 정오 이전엔 헷갈리지 않게 글에 "${part}부"라고 명시하는 편입니다. 따라서 **부 표시가 없고 정오 이후에 올라온 일정 변동/추가 글은 ${part}부일 가능성이 높습니다.** (단, 티오프 시간대가 다른 부를 가리키면 그 부가 우선 — 예: 정오 이후 올라와도 '아웃 7시대' 티오프는 1부.)
- 우선순위: 명시된 "N부" > 티오프 시간대 > 게시 시각.

★ 본배치표 ${part}부 명단 추출 (이 글이 '그날 전체 배치표/번호표'라서 ${part}부 명단이 통째로 보일 때만):
- part3Roster: 이미지의 ${part}부 칸에 있는 모든 캐디 이름(스페어 포함)을 배열로. ${part}부 명단이 안 보이면 반드시 빈 배열 [].
- crossPartNames: 그 명단 중 이름 옆에 "(2,3)"·"(54)" 등 여러 부 표기가 붙은 사람(부 중복)만 배열로.
- 짧은 변동/추가/노쇼 글처럼 전체 명단이 아니면 part3Roster=[], crossPartNames=[] 로 두세요(추측 금지).
- subjectNames: 이 글이 '누구'에 관한 것인지 핵심 인물 이름 배열(예: "○○님까지"의 ○○, 노쇼·취소·추가 대상자). 특정 인물이 없으면 [].

★★ 커트라인 규칙 (매우 중요 — 지어내기 금지):
- cutoffName/cutoffPosition 은 **제목이나 본문 텍스트에 "○○님까지 일됩니다/근무/나갑니다" 처럼 명시적으로 적혀 있을 때만** 채우고, cutoffAnnounced=true 로 하세요.
- 그런 명시 문구가 **없으면**(예: 그냥 "현재 배치표"·"3부 시간표" 스냅샷) cutoffName="", cutoffPosition=null, cutoffAnnounced=false. **이미지의 색깔만 보고 커트라인을 절대 추측하지 마세요.**
- **회색(스페어)인 사람은 절대 커트라인이 아닙니다.** 커트라인은 반드시 근무 확정(흰색/녹색/하늘색/티오프배정)된 사람이어야 합니다.
- 확실하지 않으면 비워두세요. 틀린 이름을 넣는 것보다 비우는 게 낫습니다.

반드시 JSON "하나만" 출력(설명·코드펜스 금지):
{
  "relevant": true 또는 false,
  "part": "1|2|3|unknown (이 글이 몇 부인지, 모르면 unknown — ${part}부라 함부로 단정 금지)",
  "boardTables": [{ "part": 정수(헤더 OUT|N부|IN의 부), "color": "그 표 배경색 이름(예 보라/하늘색/분홍)" }],
  "part3Roster": ["${part}부 전체 명단 이름들 — 전체 배치표일 때만, 아니면 []"],
  "crossPartNames": ["명단 중 여러 부 중복 표기((2,3)/(54)) 붙은 이름들, 없으면 []"],
  "subjectNames": ["이 소식의 핵심 인물 이름들, 없으면 []"],
  "teeGrid": [{ "pos": 정수, "time": "HH:MM", "course": "OUT 또는 IN" }],
  "internTees": [{ "time": "HH:MM", "course": "OUT 또는 IN" }],
  "internCount": "노란색으로 채워진 티오프 칸(인턴 캐디 배정) 개수, 없으면 0",
  "category": "배치표|번호표|변동|추가|취소|시간조정|공지|개인근태|가배치|기타",
  "myCellColor": "white|colored|gray|unknown (${name} 이름칸 배경색 — 근무/스페어 판정 최우선 근거)",
  "myStatus": "work|assigned|your_turn|waiting|spare|off|unknown",
  "dateLabel": "예: 7월 14일 화요일 (모르면 빈칸)",
  "myPosition": 정수 또는 null,
  "cutoffAnnounced": true 또는 false (텍스트에 '○○까지' 명시 여부),
  "cutoffName": "명시된 커트라인 이름, 없으면 빈칸",
  "cutoffPosition": 정수 또는 null,
  "addedTees": [{ "time": "HH:MM", "course": "OUT 또는 IN" }],
  "teamCount": "현재 ${part}부 예약 팀 수 정수 (예: '현재 3부 16팀'·'3부 16팀 운영' → 16). = 순번 그 번호까지 근무 확정을 뜻함. 다른 부 수치이거나 팀 수 언급 없으면 null",
  "teeTime": "${name} 본인 배정 티오프 HH:MM(${wdesc}·본인 자리일 때만). 남의 시간이거나 시간대 밖이면 null",
  "course": "OUT 또는 IN 또는 빈칸",
  "note": "오직 '시간 변동 가능/취소/캔슬/시간조정' 같은 실제 주의사항만 한 문장. 스페어/근무/대기 등 상태 재언급은 금지. 해당 없으면 반드시 빈칸",
  "confidence": 0.0~1.0 실수,
  "summary": "${name}님 기준 한국어 한 문장 (커트라인이 명시 안 됐으면 남은 인원 언급 금지)"
}`;
}

// ── 최종 알림 문구/제목/푸시강도 결정 (산수는 코드가) ──────
//  ★제목은 카탈로그(notifytext.mjs)가 짓는다 — 여기서 짓던 스위치는 server.mjs에도 한 벌 더 있었고
//   둘이 서로 달랐다. 게다가 '3부'가 글자로 박혀 1·2부 회원에게도 "3부"라고 갔다.
// 회원에게 '푸시할 만한' 구체 상태. 이 집합에 없으면(=decide가 회원별 문구를 못 만든 일반 소식)
//  피드에만 남기고 푸시 안 함 — 알맹이 없는 "3부 소식"이 회원들에게 스팸처럼 발송되던 문제 차단.
const PUSH_STATUSES = new Set(['your_turn', 'near', 'assigned', 'work', 'waiting', 'spare', 'off']);

// verdict(raw) → { relevant, push, title, body, status, verdict, computed }
//  push: 'high'(바로 알림) | 'low'(피드만) | 'check'(확인필요 알림)
export function decide(article, verdict, member = memberFromEnv(), { readerRan = true } = {}) {
  const { name, part: myPart } = member;
  if (!verdict) {
    // Gemini 실패(429/타임아웃 등) → 놓침 방지로 '확인필요' 알림. 단 잡담/광고/사진까지
    //  알림 보내면 스팸이므로, 일정 단서(부·근무·시간·순번·"○○까지" 등)가 있을 때만 푸시.
    const blob = `${article.subject || ''} ${article.text || ''}`;
    // ★판독기가 한 번도 안 돌았는데 '실패'라고 부르면 그건 거짓말이다.
    //  텍스트 글은 코드 정규식이 먼저 본다. 읽을 값이 없으면 코드는 정상적으로 null을 주고 물러난다
    //  ("부 신호 불충분 → 위임"). 그런데 넘겨받을 Gemini가 꺼져 있으면 그 null이 여기까지 와서
    //  '자동 판독 실패'가 되어 관리자 폰을 울렸다 — 아무도 실패하지 않았는데.
    //   2026-08-23: "3부순번은 마감때 바꿀께요"(단톡방 잡담) → 관리자에게 '판독 실패' 알림.
    //  가르는 기준은 둘이다. 판독기가 실제로 돌았다면 실패가 맞으니 알린다.
    //  안 돌았다면, 글 안에 지금 반영할 값이 있는 글일 때만 알린다(그건 우리가 놓친 게 맞다).
    if (cheapRelevance(blob, member) !== 'other' && scheduleHint(blob) && !readerRan && !hardScheduleFact(blob)) {
      return { relevant: true, push: 'low', status: 'unknown', verdict: null,
        title: '', body: article.subject || '' };
    }
    if (cheapRelevance(blob, member) !== 'other' && scheduleHint(blob)) {
      // ★회원에게는 보내지 않는다(2026-08-20). 7일 실측에서 이 알림 하나가 전체의 20%였고,
      //  회원 한 사람이 하루 1.6건씩 받았다. 그런데 '우리 판독이 실패했다'는 건 회원이 할 수 있는
      //  일이 없는 우리 쪽 사정이다. 원문을 열어 스스로 판단하라고 떠넘기는 셈이고, 열어봐도
      //  대개 자기 일이 아니다. 관리자에게만 올리고, 정말 알려야 할 글이면 발송 관문에서 골라 보낸다.
      return { relevant: true, push: 'check', status: 'unknown', verdict: null, adminOnly: true,
        title: '새 일정글 — 직접 확인', body: `${article.subject || ''} (자동 판독 실패, 눌러서 확인)` };
    }
    // 일정 단서 없음(사진/광고/잡담) → 피드에만, 푸시 안 함.
    return { relevant: false, push: 'low', status: 'unknown', verdict: null,
      title: '', body: article.subject || '' };
  }
  if (verdict.category === '가배치') {
    return { relevant: false, push: 'low', status: 'unknown', verdict, title: '', body: article.subject || '' };
  }
  // 다른 부로 판명 → 내 일과 무관, 피드에만(푸시 금지).
  const vpart = (String(verdict.part || '').match(/[123]/) || [])[0] || 'unknown';
  if (vpart !== 'unknown' && vpart !== myPart) {
    return { relevant: false, push: 'low', status: 'unknown', verdict,
      title: '', body: verdict.summary || article.subject || '' };
  }
  if (!verdict.relevant) {
    // 나와 무관 → 피드에만 남김(데이터는 안 버림), 푸시 안 함.
    return { relevant: false, push: 'low', status: verdict.myStatus || 'unknown', verdict,
      title: '', body: verdict.summary || article.subject || '' };
  }
  // ★내 부(部)라는 '긍정적 근거'가 하나도 없으면 3부로 단정하지 않고 피드에만.
  //  (부 미표시 + 내 순번X + 내 이름X 인 3자 공지가 "3부 소식"으로 오발송되던 버그 차단)
  const nameHit = `${article.subject || ''} ${article.text || ''}`.includes(name);
  const hasAnchor = vpart === myPart || Number.isFinite(Number(verdict.myPosition)) || nameHit;
  if (!hasAnchor) {
    return { relevant: false, push: 'low', status: verdict.myStatus || 'unknown', verdict,
      title: '', body: verdict.summary || article.subject || '' };
  }

  // 관련 있음 → 상태별 문구 구성 (산수는 코드).
  let status = verdict.myStatus || 'unknown';
  let body = verdict.summary || article.subject || '';
  const teeRaw = verdict.teeTime && /\d{1,2}:\d{2}/.test(verdict.teeTime) ? verdict.teeTime : null;
  const teeHour = teeRaw ? Number(teeRaw.match(/(\d{1,2}):/)[1]) : null;
  // ★방어벽: 내 부 시간대 창 밖 티오프만 있는 글은 남의 부(취소·변동 등)를 잘못 읽은 것 → 내 근무 아님 → 피드만.
  //  ("인 13시35분 취소 박진수님까지"를 김홍구 티오프로 오판하던 버그 차단)
  if (teeRaw && teeHour != null && outOfWindow(teeHour, member)) {
    return { relevant: false, push: 'low', status: 'unknown', verdict,
      title: '', body: verdict.summary || article.subject || '' };
  }
  const tee = teeRaw; // 여기 도달하면 창 안(또는 티오프 없음)

  if (tee) {
    // 티오프 배정 = 근무 확정. 산수(남은인원) 무시, 출근/출발 안내.
    status = status === 'your_turn' ? 'your_turn' : (status === 'work' ? 'work' : 'assigned');
    body = `${name}님, ${dayWordFor(verdict.dateLabel)} 근무 배정됐어요!${commuteLine(tee, verdict.course, member.commuteMin, labelToISO(verdict.dateLabel), member.part)}`;
  } else if (status === 'work' || status === 'assigned' || status === 'your_turn') {
    // 근무 결론인데 티오프 시각이 아직 안 읽힘 → '확정'이 아니라 '예정'으로(티오프 매칭 = 확정 기준).
    status = status === 'your_turn' ? 'your_turn' : 'assigned';
    body = `${name}님, ${dayWordFor(verdict.dateLabel)} 근무 예정이에요. 티오프가 매칭되면 확정 알림 드릴게요.`;
  } else if (status === 'waiting' || status === 'near' || status === 'spare') {
    const mp = Number(verdict.myPosition), cp = Number(verdict.cutoffPosition);
    // 남은 인원은 '○○까지'가 텍스트에 명시됐을 때만 계산(지어낸 커트라인 방지).
    const announced = verdict.cutoffAnnounced && verdict.cutoffName
      && Number.isFinite(mp) && Number.isFinite(cp);
    if (announced) {
      const remaining = mp - cp - 1;
      if (remaining < 0) {
        // 내 순번이 커트라인 안 → 근무 순번에 듦. 아직 티오프 매칭 전이므로 '확정' 아니라 '예정'으로 구분.
        status = 'assigned';
        body = `${name}님, ${verdict.cutoffName}님까지 근무예요. 순번(${mp}번)이 그 안이라 ${dayWordFor(verdict.dateLabel)} 근무 예정이에요. 티오프가 매칭되면 확정 알림 드릴게요.`;
      } else if (remaining === 0) {
        // 커트라인 바로 다음 = 스페어 1번. '출근 확정'이 아니라 '언제든 나갈 수 있는 1순위'로 구분.
        status = 'near';
        body = `${name}님은 지금 스페어 1번이에요. 팀이 하나만 더 차면 바로 출근이니 준비해두세요.`;
      } else {
        // 뒤 순번 스페어 → 앞에 몇 명 남았는지로 대기감을 전달.
        status = remaining <= 2 ? 'near' : 'waiting';
        body = `${name}님은 스페어 ${remaining + 1}번, ${verdict.cutoffName}님까지 근무라 앞에 ${remaining}명 남았어요.`;
      }
    } else if (verdict.cutoffAnnounced && verdict.cutoffName) {
      // 커트라인 이름만 있고 순번(내·커트라인)을 몰라 남은 인원 계산 불가 → 내 근무여부 단정 금지, 정보만.
      status = 'spare';
      body = `${name}님, ${verdict.cutoffName}님까지 근무한다는 공지예요. 내 순번을 배치표와 비교해 확인해보세요.`;
    } else {
      // 명시 커트라인 없음 → 지어내지 않고 '스페어 대기'만 정직하게, 괄호 없이 자연스러운 한 문장으로.
      status = 'spare';
      body = Number.isFinite(mp)
        ? `${name}님, ${verdict.dateLabel || '오늘'} ${member.part}부 스페어 대기 순번은 ${mp}번입니다.`
        : `${name}님, ${verdict.dateLabel || '오늘'} ${member.part}부 스페어 대기입니다.`;
    }
  } else if (status === 'off') {
    // ★순번 제외(removed)는 쉼·사유를 단정하지 않고 사실만(문제가 생긴 걸 수도 있음).
    //  ★offType 존중: 병가·휴가는 그대로 문구에 — '휴무'로 뭉뚱그리지 않는다(사용자 지적).
    const offKind = verdict.offType === 'sick' ? '병가' : verdict.offType === 'vacation' ? '휴가' : '휴무';
    body = (offKind !== '휴무')   // ★병가·휴가 확정이면 '순번 빠짐'·'휴무'보다 그 근태를 우선 표기
      ? `${name}님, ${verdict.dateLabel || '오늘'} ${offKind}로 확인됐어요. 편히 쉬세요`
      : (verdict._offReason === 'removed'
          ? `${name}님, ${verdict.dateLabel || '오늘'} 최신 배치표에서 순번이 빠졌어요.`
          : `${name}님, ${verdict.dateLabel || '오늘'} 휴무입니다. 편히 쉬세요`);
  }

  if (verdict.note && String(verdict.note).trim()) body += `\n${String(verdict.note).trim()}`;

  // 확신도 낮거나 교차검증 불일치면 '확인필요'로 낮춤(틀린 단정 방지, 그래도 알림은 감).
  let push = (Number(verdict.confidence) || 0) < 0.4 ? 'check' : 'high';
  // ★불확실이면 '구체적인 이유'를 그대로 보여준다(막연한 "판독 불확실"보다 불안이 덜하고 행동이 명확).
  if (verdict._uncertain) { push = 'check'; body = `${verdict._uncertain}\n${body}`; }
  // ★일반 '소식'(구체적 내 상태 변화 아님)은 푸시 안 하고 피드에만 — 회원별 문구가 안 만들어진(status
  //  기본값) 배치표 댓글이 "3부 소식 | <글제목>"으로 여러 회원에게 발송되던 노이즈 차단. actionable만 푸시.
  if (!PUSH_STATUSES.has(status)) {
    return { relevant: false, push: 'low', status, verdict, title: '', body: verdict.summary || article.subject || '' };
  }
  const pl = notifyPartLabel(myPart);
  const title = push === 'check' ? `${pl} 소식 — 확인` : notifyStatusTitle(status, myPart);
  return { relevant: true, push, status, verdict, title, body };
}

// ── 오늘 3부 명단(화이트리스트) 기반 정밀 필터 ──────────────
//  본배치표에서 뽑아둔 today.roster3(3부 이름들)로, 이후 짧은 소식을 이름으로 거른다.
//  · 부가 이미 판정된 글(part 1/2/3 명시·시간대)엔 개입하지 않음(모호할 때만 작동).
//  · 대상 인물이 3부 명단에 없으면 → 내 부 아님(피드만).
//  · 명단에 있으나 '부 중복'인 사람뿐이면 → 시간대(14시~ or 티오프 14시~)로 판정.
export function applyRoster(verdict, today, article, member = memberFromEnv()) {
  if (!verdict || !verdict.relevant) return;
  const vpart = (String(verdict.part || '').match(/[123]/) || [])[0] || 'unknown';
  if (vpart !== 'unknown') return;                       // 부가 이미 판정됨 → 그 판정 신뢰
  if (Array.isArray(verdict.part3Roster) && verdict.part3Roster.length) return; // 이 글이 본배치표면 제외
  const roster = today?.roster3;
  if (!Array.isArray(roster) || !roster.length) return;  // 명단 없음 → 시간/부 로직에 위임
  if (today?.date && verdict.dateLabel && today.date !== verdict.dateLabel) return; // 다른 날 명단이면 미적용
  const names = (verdict.subjectNames || []).filter(Boolean);
  if (!names.length) return;                             // 특정 인물 없는 공지는 통과

  const set = new Set(roster);
  const cross = new Set(today?.crossPart3 || []);
  const inRoster = names.filter((n) => set.has(n));
  if (!inRoster.length) {
    verdict.relevant = false;
    verdict._rosterDrop = `대상(${names.join(',')})이 ${member.part}부 명단에 없음`;
    return;
  }
  if (inRoster.every((n) => cross.has(n))) {             // 전원 부-중복 → 시간으로 판정
    const ts = Number(article.writeDate);
    const hour = Number.isFinite(ts) && ts > 1e12 ? new Date(ts).getHours() : null;
    const tm = String(verdict.teeTime || '').match(/(\d{1,2}):(\d{2})/);
    const teeH = tm ? Number(tm[1]) : null;
    const timeSaysMine = (teeH != null && !outOfWindow(teeH, member)) || (teeH == null && hour != null && hour >= 14);
    if (!timeSaysMine) {
      verdict.relevant = false;
      verdict._rosterDrop = `부-중복 인물 + ${member.part}부 시간대 아님`;
      return;
    }
  }
  verdict.part = member.part;    // 명단 확인 → 내 부로 확정
  verdict.rosterConfirmed = true;
}

// 글 → Gemini가 '편견 없이' 판정(stateless) → 최종 결정. { relevant, push, title, body, status, rawVerdict }
//  today 는 프롬프트에 넣지 않는다(이전 상태가 판독을 오염시키지 않게).
//  단, 텍스트만 있어 순번을 못 읽었으면 '같은 날 잠긴 순번'으로만 코드가 채운다(안전한 보완).

// ★코드가 3부 티오프 표(teeGrid)에서 김홍구 순번으로 티오프를 확정(모델의 눈대중 대신).
//  · 순번이 표에 있으면 → 그 시간이 김홍구 티오프(근무 배정).
//  · 순번이 표에 없으면 → 스페어(모델이 붙인 티오프 제거). 모델이 근무라 우겼으면 '확인 필요'.
// 표 판독이 '행 순서대로 번호 매기기' 실패인지 감지: 순번이 1,2,3,4…로 완전 순차이거나 코스가 전부 동일하면 의심.
// "현재 3부 N팀" → N 추출(내 부 한정). N = 순번 N번까지 근무 확정(실시간 확정선).
export function extractTeamCount(text, member = memberFromEnv()) {
  const t = String(text || '');
  const { part } = member;
  const p = String(part || '').replace(/[^0-9]/g, '');
  if (!p) return null;
  const re1 = new RegExp(`${p}\\s*부[^0-9]{0,8}(\\d{1,2})\\s*팀`);   // 3부 16팀
  const re2 = new RegExp(`(\\d{1,2})\\s*팀[^0-9]{0,8}${p}\\s*부`);   // 16팀 3부
  const m = t.match(re1) || t.match(re2);
  if (!m) return null;
  const n = Number(m[1]);
  return (n >= 1 && n <= 60) ? n : null;
}

// 부(部) 표기 없이 순수 'N팀'만 올라오는 실시간 확정팀수 — 3부 단톡/번호표 관례(정용만님이 '15팀','14팀'처럼 올림).
//  ★오검출 방지: (1)3부 문맥일 때만 (2)다른 부(1·2·4~9부) 언급 없을 때만 (3)제목이 'N팀…'으로 시작할 때만.
//  이 3중 가드로 '실시간 확정선' 메시지만 정확히 집는다(긴 잡담 속 'N팀'은 제외).
export function extractBareTeamCount(subject, text, member = memberFromEnv()) {
  if (String(member.part) !== '3') return null;              // 지금은 3부 문맥만(다부 일반화는 나중)
  const s = String(subject || '');
  if (/[124-9]\s*부/.test(`${s} ${text || ''}`)) return null; // 다른 부 언급 → 모호 → 포기(안전)
  const m = s.match(/^\s*(\d{1,2})\s*팀/);                    // 제목이 'N팀'으로 시작(확정팀수 관례)
  if (!m) return null;
  const n = Number(m[1]);
  return (n >= 1 && n <= 60) ? n : null;
}

// 표를 못 읽고 '줄 번호'를 매겨버린 오독인가.
//  ★한 코스만 도는 날은 이 검사에 그대로 걸린다 — 그건 오독이 아니라 그날의 사실이다.
//   야간 3부는 OUT만 도는 날이 잦다(2026-08-18 실측: 3부 12팀 전부 OUT, 카카오도 IN 미운영 확인).
//   그런 날은 순번이 자연히 1,2,3…이고 코스도 하나뿐이라 두 조건이 동시에 참이 된다.
//   실제로 8/18 배치표가 이 경고에 걸려 알림이 낮은 등급으로 나갔는데, 판독은 정확했다.
//  ★가르는 건 '확정선'이다 — 표와 무관하게 요약 글에서 따로 읽은 숫자라 서로를 검증할 수 있다.
//   표가 근무선 끝까지 덮고 있으면 표를 통째로 읽은 것이다.
//   두 열짜리 표에서 한 열만 잘못 읽은 오독이면 근무선 한참 앞에서 끊긴다.
export function gridLooksRownumbered(grid, cut = 0) {
  if (!Array.isArray(grid) || grid.length < 4) return false;
  const pos = grid.map((g) => Number(g?.pos)).filter((n) => n > 0);
  if (pos.length < 4) return false;
  const courses = new Set(grid.map((g) => /IN/i.test(String(g?.course)) ? 'IN' : 'OUT'));
  const allSameCourse = courses.size === 1;                 // 실제 표는 OUT·IN 섞임
  let sequential = 0;
  for (let i = 1; i < pos.length; i++) if (pos[i] === pos[i - 1] + 1) sequential++;
  const mostlySequential = sequential >= pos.length - 2;    // 거의 1,2,3,4…
  if (!(allSameCourse && mostlySequential)) return false;
  // 근무선까지 덮었나 — 덮었으면 한 코스만 도는 날이다(인턴 칸만큼은 비어 있을 수 있다).
  const n = Number(cut) || 0;
  if (n > 0 && Math.max(...pos) === n && pos.length >= n - 2) return false;
  return true;
}

function resolveTeeByGrid(verdict, member = memberFromEnv()) {
  if (!verdict) return;
  const grid = Array.isArray(verdict.teeGrid) ? verdict.teeGrid : [];
  const mp = Number(verdict.myPosition);
  if (!(mp > 0) || grid.length < 3) return; // 표를 제대로 못 옮겼으면 기존 판독 유지
  // ★표를 순서대로 번호 매긴 오독이면 티오프를 신뢰하지 않음(근무확정 색은 유지, 시간만 '확인 필요').
  if (gridLooksRownumbered(grid, Number(verdict.cutLine) || Number(verdict.cutoffPosition) || Number(verdict.teamCount) || 0)) {
    const color0 = String(verdict.myCellColor || '').toLowerCase();
    const work0 = /white|흰|colored|색칠|녹|하늘|green|blue/.test(color0);
    verdict.teeTime = null;
    verdict.myStatus = work0 ? 'work' : (verdict.myStatus === 'spare' ? 'spare' : verdict.myStatus);
    verdict._uncertain = verdict._uncertain || `티오프 표 판독 불안정(행 번호매기기 의심) — 시각은 배치표에서 확인 필요`;
    verdict._teeSource = 'unreliable-grid';
    return;
  }
  const hit = grid.find((g) => Number(g?.pos) === mp && /\d{1,2}:\d{2}/.test(String(g?.time || '')));
  const color = String(verdict.myCellColor || '').toLowerCase();
  const isWorkColor = /white|흰|colored|색칠|녹|하늘|green|blue/.test(color);
  if (hit) {
    verdict.teeTime = String(hit.time).match(/\d{1,2}:\d{2}/)[0];
    if (hit.course) verdict.course = /IN/i.test(String(hit.course)) ? 'IN' : 'OUT';
    if (!['work', 'your_turn'].includes(verdict.myStatus)) verdict.myStatus = 'assigned';
    verdict._teeSource = 'grid';
  } else {
    // 순번이 표에 없음.
    const posList = grid.map((g) => Number(g?.pos)).filter((n) => n > 0);
    const maxTeePos = posList.length ? Math.max(...posList) : 0;
    const modelTee = (String(verdict.teeTime || '').match(/\d{1,2}:\d{2}/) || [''])[0];
    const teeHour = modelTee ? Number(modelTee.split(':')[0]) : null;
    const plausible = modelTee && teeHour != null && !outOfWindow(teeHour, member);
    // ★배정된 티오프 최대 순번보다 확실히 뒤면(=아직 팀 안 참) 스페어(대기).
    //  이 경우 색 판독(흰/회색)이 어긋나도 구조적으로 대기가 맞다 — 회색을 흰색으로 오독해도 방어.
    //  (근무 확정은 김홍구 정의상 "임시라도 티오프 매칭된 상태"이므로, 티오프 없고 컷 밖이면 대기.)
    if (maxTeePos > 0 && mp > maxTeePos && !plausible) {
      verdict.teeTime = null;
      verdict.myStatus = 'spare';
      verdict._teeSource = 'beyond-cut';
      if (isWorkColor) verdict._uncertain = verdict._uncertain
        || `순번 ${mp}이 배정 티오프(최대 ${maxTeePos}번) 밖 → 스페어(대기)로 판단(색 판독보다 우선)`;
      return;
    }
    if (isWorkColor) {
      // 근무 확정. 모델이 본인 티오프를 직접 읽었고(≥16시) 그럴듯하면 유지하되 '확인 필요' 표시(표 누락 가능).
      if (plausible) {
        verdict.teeTime = modelTee;
        verdict.myStatus = ['your_turn'].includes(verdict.myStatus) ? 'your_turn' : 'assigned';
        verdict._uncertain = verdict._uncertain || `순번 ${mp} 티오프를 표에서 못 찾아 모델 판독(${modelTee}) 사용 — 확인 권장`;
        verdict._teeSource = 'model';
      } else {
        verdict.teeTime = null;
        if (!['work', 'your_turn', 'assigned'].includes(verdict.myStatus)) verdict.myStatus = 'work';
      }
    } else {
      // 회색(스페어) 또는 색 불명 → 티오프 지어내기 차단, 스페어.
      if (modelTee) verdict._uncertain = verdict._uncertain || `표에 순번 ${mp}이 없는데 모델이 티오프 ${modelTee} 제시(충돌)`;
      verdict.teeTime = null;
      if (['assigned', 'work', 'your_turn'].includes(verdict.myStatus)) verdict.myStatus = 'spare';
    }
  }
}

// ── board 합의 판독(표결) — 비전 판독 흔들림을 다수결로 잡고, 갈리면 정직하게 '확인 필요' ──
//  같은 배치표라도 Gemini는 읽을 때마다 순번·명단·색·티오프가 흔들린다. 그래서 배치표에 한해
//  같은 글을 여러 번 읽어 표결한다: 과반이 일치하면 그 값을 '확신'(신뢰도↑ = 회원 순번도 안정),
//  갈리면 _uncertain(확인 필요)로 정직하게 낮춘다. ★이 표결은 '공유 board 1건'에만 든다 —
//  회원 수와 무관(회원별 재호출은 여전히 0). 총 판독 횟수는 BOARD_READ_MAX(기본 3)로 상한.
function modeOf(arr) {
  const m = new Map();
  let best = null, bestN = 0;
  for (const x of arr) { const n = (m.get(x) || 0) + 1; m.set(x, n); if (n > bestN) { bestN = n; best = x; } }
  return { value: best, count: bestN };
}

// raw 판독 하나를 '주어진 순번' 기준으로 티오프까지 확정해 티오프 문자열만 얻는다(원본 불변).
function teeForPosition(raw, pos, member = memberFromEnv()) {
  if (!raw) return '';
  const v = { ...raw, myPosition: pos };
  resolveTeeByGrid(v, member);
  const th = (String(v.teeTime || '').match(/(\d{1,2}):/) || [])[1];
  if (th != null && outOfWindow(Number(th), member)) return '';
  return (String(v.teeTime || '').match(/\d{1,2}:\d{2}/) || [''])[0];
}

// 여러 읽기의 3부 명단 중 '가장 신뢰할' 하나 선택: 다른 읽기와 이름 겹침이 크고(교차 확인) 긴 것.
//  → 채택된 명단이 today.roster3 가 되어 회원 순번 조회의 근거가 되므로 신뢰도가 곧 회원 정확도.
function pickRoster(reads) {
  const cands = reads.map((r) => ({
    roster: (Array.isArray(r?.part3Roster) ? r.part3Roster : []).filter(Boolean),
    cross: (Array.isArray(r?.crossPartNames) ? r.crossPartNames : []).filter(Boolean),
  })).filter((x) => x.roster.length);
  if (!cands.length) return { roster: [], cross: [] };
  let best = cands[0], bestScore = -1;
  for (const cand of cands) {
    const set = new Set(cand.roster);
    let overlap = 0;
    for (const other of cands) { if (other !== cand) overlap += other.roster.filter((n) => set.has(n)).length; }
    const score = overlap * 10 + cand.roster.length; // 교차 확인 우선, 동률이면 더 긴 명단
    if (score > bestScore) { bestScore = score; best = cand; }
  }
  return best;
}

// 교차검증된 명단(순번순)에서 회원 이름의 순번(1-based)을 찾는다. 못 찾으면 0.
//  ★대기명단=순번 순서이므로 index+1이 곧 순번. 괄호 교환("A(B)")이면 실제 점유자 B 기준.
function rosterPosOf(roster, name) {
  if (!Array.isArray(roster) || !name) return 0;
  const hits = rosterHitsOf(roster, name);
  return hits.length ? hits[0] : 0;
}
// 명단에서 이름/괄호점유자가 일치하는 '모든' 순번(1-base). 같은 이름이 여러 순번에 있으면 전부.
function rosterHitsOf(roster, name) {
  const out = [];
  if (!Array.isArray(roster) || !name) return out;
  const key = String(name).replace(/\s/g, '');
  // 괄호 안이 '사람 이름'이면 순번교환 점유자(정진영(조하빈)=조하빈), '근무태그/숫자'(조출·찾근·54·1,3·2,3·휴무 등)면
  //  base가 그 사람(서동환(조출)=서동환). 근무태그를 점유자로 오인해 조출/두탕 캐디가 매칭 안 되던 버그 수정.
  const DUTY_RE = /^(찾근|조출|프조|포조|당조|포찾|당찾|후출|정출|선발|당번|프리|벌당|배치|콜|정근|휴무|휴가|병가|연차|반차|월차|격리|대리|주임|마샬|54h?|[\d,.]+)$/;
  for (let i = 0; i < roster.length; i++) {
    const cell = String(roster[i] || '').replace(/\s/g, '');
    if (!cell) continue;
    const m = cell.match(/\(([^)]+)\)/);
    const inner = m ? m[1].trim() : '';
    const base = cell.replace(/\(.*$/, '').trim();
    const occupant = (inner && !DUTY_RE.test(inner)) ? inner : base;   // 태그면 base, 이름이면 점유자
    if (occupant === key || cell === key) out.push(i + 1);
  }
  return out;
}
// ★쌍둥이 이름(한 글자 차이) 탐지 — 회원 이름이 명단에 '정확히' 없을 때 오독 의심 신호.
//  같은 길이 + 정확히 한 음절만 다름(Hamming 1). OCR 이름 오독은 대개 한 음절 치환(서동환↔서동명).
//  이 함수는 '자동 교정'이 아니라 '확인 필요' 표식·스테일 순번 차단 판단에만 쓴다(둘 다 실존 캐디라 자동확정 금지).
function findNearName(roster, name) {
  const key = String(name || '').replace(/\s/g, '');
  if (key.length < 2 || !Array.isArray(roster)) return null;
  for (let i = 0; i < roster.length; i++) {
    const cell = String(roster[i] || '').replace(/\s/g, '');
    if (!cell) continue;
    const m = cell.match(/\(([^)]+)\)/);
    const occ = (m ? m[1] : cell.replace(/\(.*$/, '')).trim();
    if (!occ || occ === key || occ.length !== key.length) continue;
    let diff = 0;
    for (let c = 0; c < key.length && diff <= 1; c++) if (occ[c] !== key[c]) diff++;
    if (diff === 1) return { name: occ, pos: i + 1 };
  }
  return null;
}
// 회원 명단 위치 해석 — 같은 이름이 여러 순번에 있을 때 '재인쇄' vs '동명이인' 구분.
//  · 이름이 한 번만 → 그 자리.
//  · 여러 번 등장 →
//     - 기본(대다수): '재인쇄'(같은 사람이 스페어 순환 목록에 두 번) → 근무 자리(가장 이른 순번). [이은지 등]
//     - 관리자가 동명이인으로 등록한 이름(declaredHomonyms)만: 실제 딴 사람이 섞임 → 명단만으론 회원 자리 확정 불가.
//       member.homonymPos 지정 시 그 자리, 아니면 ambiguous=true → 자동 근무배정 보류(엉뚱한 동명이인 오알림 방지). [이지은]
export function resolveMemberInRoster(roster, member, verdict) {
  const key = String(member?.name || '').replace(/\s/g, '');
  const hits = rosterHitsOf(roster, member?.name);
  if (hits.length === 0) return { pos: 0, ambiguous: false, hits };
  if (hits.length === 1) return { pos: hits[0], ambiguous: false, hits };
  const forced = Number(member?.homonymPos) || 0;                                 // 관리자 수동 지정(매개변수)
  if (forced && hits.includes(forced)) return { pos: forced, ambiguous: false, hits, forced: true };
  if (!declaredHomonyms().has(key)) return { pos: hits[0], ambiguous: false, hits, reprint: true }; // 재인쇄(같은 사람)
  const crewN = Number(verdict?.personCount?.[key]) || null;                      // 조배치표상 조 수(진단용)
  return { pos: hits[0], ambiguous: true, hits, crewN };                          // 등록된 동명이인 — 배정 보류
}

// 순수 표결: 여러 raw 읽기 → 합의 verdict 하나(불확실이면 _uncertain). I/O 없음(테스트 용이).
export function consensusFromReads(reads, member = memberFromEnv()) {
  const rs = (reads || []).filter(Boolean);
  if (!rs.length) return null;
  if (rs.length === 1) return rs[0]; // 1회만 성공 → 표결 불가, 단일 판독 그대로
  const posOf = (r) => (Number(r?.myPosition) > 0 ? Number(r.myPosition) : null);

  // ★각 읽기의 '결론'을 뽑는다 — 판단의 핵심은 순번 '숫자'가 아니라 "일하나/스페어냐, 근무면 몇 시냐".
  //  순번이 판독마다 조금 흔들려도 결론(스페어)이 같으면 확실한 것 → 불필요한 '불확실' 경보를 없앤다.
  const concl = rs.map((r) => {
    const c = { ...r };
    resolveTeeByGrid(c, member);             // 각 읽기를 자기 순번 기준으로 해석
    const tee = (String(c.teeTime || '').match(/\d{1,2}:\d{2}/) || [''])[0];
    const th = tee ? Number(tee.split(':')[0]) : null;
    const teeOk = !!tee && th != null && !outOfWindow(th, member);
    const working = teeOk || ['work', 'assigned', 'your_turn'].includes(c.myStatus);
    const color = String(c.myCellColor || '').toLowerCase();
    const spare = !working && (['spare', 'waiting'].includes(c.myStatus) || /gray|회색/.test(color));
    return { working, spare, tee: teeOk ? tee : '', pos: posOf(r) };
  });
  const workVotes = concl.filter((c) => c.working).length;
  const spareVotes = concl.filter((c) => c.spare).length;
  const majority = Math.floor(rs.length / 2) + 1;

  // 순번(다수결) — 표시·'내 앞 N명' 계산용. ★불확실 판정 근거로는 쓰지 않는다.
  const posVotes = concl.map((c) => c.pos).filter(Boolean);
  const posMode = modeOf(posVotes);
  const pos = posMode.value || posOf(rs[0]);
  const roster = pickRoster(rs);

  // 합의 verdict: 채택 순번과 가장 잘 맞는 읽기를 뼈대로, 표결값을 덮어쓴다.
  const seed = rs.find((r) => posOf(r) === pos) || rs[0];
  const v = { ...seed };
  if (pos) v.myPosition = pos;
  if (roster.roster.length) { v.part3Roster = roster.roster; v.crossPartNames = roster.cross; }
  v.myCellColor = modeOf(rs.map((r) => String(r?.myCellColor || 'unknown'))).value;
  // 커트라인·팀수는 '텍스트' 근거라 흔들림이 적음 — 하나라도 명시됐으면 채택.
  const withCut = rs.find((r) => r?.cutoffAnnounced && r?.cutoffName);
  if (withCut) { v.cutoffAnnounced = true; v.cutoffName = withCut.cutoffName; v.cutoffPosition = withCut.cutoffPosition; }
  const withTeam = rs.find((r) => Number(r?.teamCount) > 0);
  if (withTeam) v.teamCount = withTeam.teamCount;
  // 인턴(노란칸) 수는 여러 판독의 다수결(구조적이라 안정적) — 정규 근무선 계산·표시에 사용.
  const internVotes = rs.map((r) => Number(r?.internCount)).filter((x) => Number.isFinite(x) && x >= 0);
  if (internVotes.length) v.internCount = modeOf(internVotes).value;
  const withInternTees = rs.find((r) => Array.isArray(r?.internTees) && r.internTees.length);
  if (withInternTees) v.internTees = withInternTees.internTees;
  // 부 표(boardTables: 헤더+색)는 구조적이라 안정적 — 표를 가장 많이(완전히) 읽은 판독 채택.
  const bt = rs.map((r) => (Array.isArray(r?.boardTables) ? r.boardTables : []))
    .reduce((best, cur) => (cur.length > best.length ? cur : best), []);
  if (bt.length) v.boardTables = bt;

  resolveTeeByGrid(v, member); // 합의 순번으로 티오프표 최종 해석
  delete v._uncertain;       // 구조적 잡음 초기화 — 아래에서 '결론' 기준으로만 다시 판정
  v._resolved = true;        // judge()가 다시 resolveTeeByGrid 하지 않도록 표식

  // ── 불확실 판정(결론 기준) ── 결정적인 건 '근무/스페어'와 '티오프 시각'뿐.
  if (workVotes >= majority) {
    // 다수가 '근무'. 티오프 시각이 갈리면(위험) 확인 필요, 아니면 확정.
    if (!v.teeTime && !['work', 'assigned', 'your_turn'].includes(v.myStatus)) v.myStatus = 'work';
    const teeVotes = concl.filter((c) => c.tee).map((c) => c.tee);
    const teeMode = teeVotes.length ? modeOf(teeVotes) : { value: '', count: 0 };
    if (teeVotes.length && teeMode.count < Math.floor(workVotes / 2) + 1) {
      v._uncertain = `티오프 시각이 판독마다 달라요(${[...new Set(teeVotes)].join('/')}) — 배치표에서 시각을 확인하세요`;
    }
  } else if (spareVotes >= majority) {
    // 다수가 '스페어' → 확정 스페어. 순번 숫자가 흔들려도 결론은 확실 → '불확실' 표시 안 함.
    v.myStatus = 'spare'; v.teeTime = ''; v.course = '';
  } else {
    // 근무/스페어가 갈리거나(결정적 충돌) 읽기 대부분이 부실 → 이때만 정직하게 확인 필요.
    v._uncertain = '근무인지 스페어인지 판독이 갈려요 — 배치표를 직접 확인하세요';
  }
  // ★배치표에서 내 행(순번)을 찾았거나 근무/스페어 결론이 섰으면 '나와 관련 있음'을 확정한다.
  //  (Gemini가 완료·마감 배치표를 relevant:false로 헷갈려, 순번·티오프는 잘 읽고도
  //   "구체적 순번·근무 상태 확인 불가" 같은 애매한 요약만 소식에 남기던 문제 차단)
  if (pos || workVotes >= majority || spareVotes >= majority) v.relevant = true;

  // ── ★본인 순번 최종 교정(명단 대조) ── LLM이 자기 순번 숫자를 오독(예: 12→3)하면 근무로 오승격되고
  //  남의 티오프가 매칭된다. 교차검증된 대기명단에서 이름으로 순번을 확정하고, 근무 상한(팀수/티오프표 최대순번)
  //  밖이면 구조적으로 스페어 확정 — 표결(오독 순번 기반)보다 구조를 우선한다.
  //  (사용자 원칙: "스페어면 매칭할 티오프 예약이 없다".) 다른 회원(interpretForMember)은 이미 명단 기반이라 무관.
  fixMemberPosByRoster(v, member);

  v._reads = rs.length;
  return v;
}

async function readBoardConsensus(article, member) {
  const img = article.images?.[0] || null;
  // ★표결 횟수 최소화(크레딧 절감) — 최종 판정은 표결이 아니라 구조 검증(fixMemberPosByRoster·resolveTeeByGrid)이
  //  결정하므로 표결은 relevant/스페어-근무 갈림 방어용 최소치면 충분(26763 실측: 1회=3회 판정 동일).
  //  · 3부(알림 발송·홈): 기본 2회(합의로 갈림만 방어, 조기종료 유지). · 1·2부(섀도·구조도출): 1회.
  const primary = String(member.part) === '3';
  // ★모델 분리(크레딧 절감의 핵심) — 알림·홈이 걸린 3부만 고정밀 pro. 1·2부(섀도·하우스 캐디 배치
  //  '엔지니어링 데이터' 수집)는 판독은 그대로 돌되 싼 기본 모델(flash-lite)로 → 데이터·2부 알림 유지, 비용만 down.
  const boardModel = primary ? (process.env.GEMINI_BOARD_MODEL || null) : null;
  // ★기본 1회로 하향(크레딧 절감) — 수동 '배치표 검수' 도구가 정확도 백스톱이 된 뒤로 표결 2회의 이득이 작아짐.
  //  갈림이 잦은 특정일엔 서버 .env에서 BOARD_READ_MAX=2로 즉시 상향 가능(재시작). 1·2부(비-primary)는 원래 1회.
  const MAX = primary ? Math.max(1, Math.min(5, Number(process.env.BOARD_READ_MAX ?? 1))) : 1;
  const posOf = (r) => (Number(r?.myPosition) > 0 ? Number(r.myPosition) : null);
  const reads = [];
  for (let i = 0; i < MAX; i++) {
    let r = await callGeminiJSON(buildPrompt(article, member), img, boardModel);
    if (!r && boardModel) r = await callGeminiJSON(buildPrompt(article, member), img, null); // 등급 강등 안전망
    if (r) reads.push(r);
    if (reads.length >= 2) { // 조기 종료: 최근 2개가 순번·티오프까지 일치하면 더 안 읽음(비용 절약)
      const a = reads[reads.length - 1], b = reads[reads.length - 2];
      const pa = posOf(a);
      if (pa && pa === posOf(b) && teeForPosition(a, pa, member) === teeForPosition(b, pa, member)) break;
    }
  }
  return consensusFromReads(reads, member);
}

// 명단 셀 이름 정규화. 괄호 처리:
//  · "(54)"·"(2,3)" 처럼 숫자/쉼표면 = 부·근무 구분 → 괄호 떼고 본명, 부-중복(cross)으로 표시.
//  · "(사람이름)" 이면 = 순번 교환 → 그 자리 실제 점유자는 괄호 안 사람.
function normRosterName(raw) {
  const s = String(raw || '').trim();
  const m = s.match(/^(.*?)\s*\(([^)]*)\)\s*(.*)$/);   // "이름(속)나머지" — 나머지(tail)까지 포착
  if (!m) return { name: s, cross: false, duty: '' };
  const base = m[1].trim(), inner = m[2].trim(), tail = m[3].trim();
  const dutyTag = inner.replace(/\s/g, '');   // "54"·"1,3"·"2,3"·"찾근" 등 근무구분 태그
  // "최수원(1,3)연승준" — 괄호 뒤에 이름이 더 있으면 그게 실제 점유자(괄호 속은 부/근무 태그).
  //  ★꼬리가 또 괄호면("조하빈(54)(정진영)") 그 속 이름이 실제 점유자 — 근무태그(54)가 이름·대바 괄호 사이에
  //    끼어 점유자가 통째로 유실되던 버그 수정.
  let tailName = tail;
  const tpm = tail.match(/^\(\s*([^)]*?)\s*\)/);
  if (tpm) tailName = tpm[1].trim();
  if (tailName && /[가-힣]/.test(tailName) && !/^[\d,\s.]+$/.test(tailName)) return { name: tailName, cross: /^[\d,\s.]+$/.test(inner), duty: /^[\d,\s.]+$/.test(inner) ? dutyTag : '' };
  if (/^[\d,\s.]+$/.test(inner)) return { name: base, cross: true, duty: dutyTag };  // "표승완(54)" 부/근무 구분
  // 근무구분 키워드(찾근·조출·후출 등)는 '순번 교환'이 아니라 태그 → 본명(base) 유지. (없으면 "우겸조(찾근)"이 이름 "찾근"으로 깨짐)
  //  ★후출(늦게 출근하는 찬스권 — 조출의 반대)이 빠져 있어 "김태리(후출)"이 이름 "후출"로 깨지던 버그 수정.
  if (/^(찾근|조출|프조|포조|당조|포찾|당찾|후출|정출|선발|당번|프리|벌당|배치|콜|정근)$/.test(inner)) return { name: base, cross: false, duty: dutyTag };
  return { name: inner || base, cross: false, duty: '' };             // "정진영(조하빈)" 순번 교환 → 점유자
}

// 부(部) 집합 → 근무표시 문자열. {1,2,3}→"54", {1,3}→"1,3", {2,3}→"2,3", {2}→"2부".
function partsToDuty(parts) {
  const a = [...parts].map(String).filter((x) => ['1', '2', '3'].includes(x)).sort();
  if (a.length === 3) return '54';
  if (a.length === 2) return a.join(',');
  if (a.length === 1) return `${a[0]}부`;
  return '';
}

// ★이름 중복 교차확인(두 탕 감지) — 각 부 '근무자 집합'(순번 ≤ 팀수)을 교차해
//  같은 사람이 여러 부에 있으면 두 탕/54로 독립 판정. 2부 근무자는 조배치표 근무표시가 빈칸이라
//  이 교차확인이 두 탕을 잡는 가장 확실한 신호. 조배치표 duty("54h","1,3")와 상호검증도 가능.
//  반환: { teams:{1,2,3}, byName:{정규이름:{parts:[..],duty,pos:{부:순번}}}, twoRounds:[정규이름..] }
export async function crossPartWorkMap(article, parts = ['1', '2', '3']) {
  const teams = await analyzePartTeams(article);
  const byName = {};
  for (const p of parts) {
    const tc = Number(teams?.[p]) || 0;
    if (tc <= 0) continue;                                   // 그 부 없음/팀수 미상 → 건너뜀
    const roster = await analyzeRoster(article, p);
    for (const r of roster) {
      if (!(Number(r.pos) > 0 && r.pos <= tc)) continue;     // 근무자만(순번 ≤ 팀수). 스페어·재인쇄(뒷순번) 제외.
      const nm = normRosterName(r.name).name.replace(/\s/g, '');
      if (!nm) continue;
      const e = (byName[nm] ||= { parts: new Set(), pos: {} });
      e.parts.add(p);
      if (e.pos[p] == null) e.pos[p] = r.pos;
    }
  }
  const out = {};
  for (const nm in byName) out[nm] = { parts: [...byName[nm].parts].sort(), duty: partsToDuty(byName[nm].parts), pos: byName[nm].pos };
  const twoRounds = Object.keys(out).filter((nm) => out[nm].parts.length >= 2);
  return { teams, byName: out, twoRounds };
}

// 전용 명단 판독([{pos,name}]) → { roster:위치정렬(index=순번-1,빈칸=''), cross:[부중복 본명] }.
//  충분히 완전할 때만 반환, 아니면 null. (정확 우선) 맨 위(1~2번)부터 + 대부분 채움(≥70%) + 내 순번까지 덮을 때만.
function buildPositionalRoster(ordered, verdict) {
  if (!Array.isArray(ordered) || !ordered.length) return null;
  const byPos = new Map();
  for (const r of ordered) if (!byPos.has(r.pos)) byPos.set(r.pos, r.name);
  const positions = [...byPos.keys()];
  const minPos = Math.min(...positions);
  const maxPos = Math.max(...positions);
  const myPos = Number(verdict?.myPosition) || 0;
  if (minPos > 2) return null;                              // 목록 앞부분을 못 읽음
  if (byPos.size < Math.ceil(maxPos * 0.7)) return null;    // 중간이 너무 많이 빔
  if (myPos && maxPos < myPos) return null;                 // 내 순번을 못 덮음
  const arr = new Array(maxPos).fill('');
  const cross = [];
  const guaranteed = [];   // ★54·찾근 = 우선배치 '무조건 근무'(절대 스페어 아님, 사용자 확정) → 스페어 강등 예외
  for (const [pos, raw] of byPos) {
    if (pos < 1 || pos > maxPos) continue;
    const { name, cross: isCross, duty } = normRosterName(raw);
    arr[pos - 1] = name;
    if (isCross && name) cross.push(name);
    if (name && (duty === '54' || duty === '찾근')) guaranteed.push(name);
  }
  return { roster: arr, cross, guaranteed };
}

// opts.frame: { roster, teeGrid, dateLabel } — 그 부의 '정본 틀'(배치표 기록). 짧게 읽힌 변동 크롭을 이 틀에 맞춘다.
//  ★12/8 — 예전엔 1번 회원 카드(today.roster3)를 틀로 썼고 3부만 했다. 이제 서버가 그 부 배치표 기록을 넘기고
//   모든 부가 같은 보호를 받는다. 안 넘기면(옛 호출) 예전처럼 카드 틀을 쓴다.
export async function judge(article, today = null, member = memberFromEnv(), opts = {}) {
  const img = article.images?.[0] || null;
  //  ★board(전체 명단 이미지) 판정 — 명단 harvest(괄호 교환 해석)를 태울지 결정.
  //   "배치표/번호표" 키워드뿐 아니라 "N팀"·"○○님까지 근무" 컷 공지도 전체 순번판이 붙어 오므로 포함.
  //   (이걸 놓치면 이미지의 괄호 교환 "정진영(조하빈)"이 해석 안 돼 회원에게 교환 전 순번이 나감.)
  const subj = article.subject || '';
  // ★배치표 판정 = 공용 게이트(analyzer.looksLikeBoardPost) — 제목 키워드뿐 아니라 번호표작성자·부표기까지.
  //  (제목이 "3부"뿐인 갱신 배치표를 놓쳐 옛 배치표에 동결되던 근원 차단. server._isBoardImg와 동일 기준.)
  const isBoard = looksLikeBoardPost(article);
  // ★배치표 사실(명단·근무선·티오프표)은 그 부 배치표 기록(opts.frame)에서 꺼낸다 — 1번 회원 카드가 아니라(12/9).
  //  예전엔 판독을 부른 회원(1번) 카드의 명단으로 "○○님까지"·"스페어 N번" 글을 풀었다. 그 회원이 그날 그 부에
  //  없으면(겨울 1부 등) 명단이 비어 그 부 글을 회원 전원이 놓쳤다. 회원 개인 값(순번·교환 표식)만 today에서.
  //  frame이 없으면(옛 호출) 예전처럼 today.
  const _fr = (opts && opts.frame && Array.isArray(opts.frame.roster) && opts.frame.roster.length) ? opts.frame : null;
  const bref = _fr
    ? { roster3: _fr.roster, teeGrid: Array.isArray(_fr.teeGrid) ? _fr.teeGrid : [], cutLine: Number(_fr.cut) || 0,
        date: _fr.dateLabel || '', crossPart3: Array.isArray(today?.crossPart3) ? today.crossPart3 : [] }
    : today;
  // ★배치표(이미지)는 여러 번 읽어 '표결'(신뢰도↑·정직한 불확실). 텍스트/카톡/일반 글은 1회(기본 모델).
  //  ★로컬 VLM 스위치(data/use-local-vlm) — 배치표 판독을 홈 GPU(qwen2.5vl)로. 비용0. 실패하면 Gemini 폴백.
  //   롤백: rm data/use-local-vlm (즉시). 로컬 verdict는 _local=true → 아래 Gemini 명단 재판독 블록을 건너뛴다.
  let verdict;
  //  ★판독기가 실제로 돌았나. 안 돈 걸 '실패'라고 부르지 않으려고 센다(decide가 쓴다).
  //   배치표(이미지)는 어느 경로로든 판독기가 돈다. 텍스트 글만 '코드가 물러나고 아무도 안 받은' 경우가 생긴다.
  let readerRan = true;
  if (isBoard && useClaudeReader()) {
    // ★주 판독자 = 서버 Claude(MAX 구독, 무과금). 합본은 캐시로 1회 판독 후 이 회원 부만 변환.
    //  실패·해당부 없음·캡초과 → 로컬 VLM(켜졌으면) → Gemini 순으로 폴백(회귀 0).
    verdict = await readBoardClaudeVerdict(article, member);
    if (verdict) console.log(`[claude] 판독 채택(${member.part}부 명단 ${verdict.part3Roster.length}·컷 ${verdict.cutoffPosition || '-'}·티 ${verdict.teeGrid.length})`);
    else {
      // ★고장과 정상을 가른다(2026-08-16 사고의 원인).
      //  '해당부 없음' = 부분 크롭에 이 부가 안 담긴 정상 상황 → 기존 상태 유지가 옳다.
      //  '고장'(캡 소진·타임아웃·판독 오류·명단 심각부족) = 아무것도 못 읽은 것 → 반드시 다음 판독기로 내려가야 한다.
      //   전에는 둘이 같은 문장으로 찍혀 로그가 거짓말을 했고, 옆에 켜둔 공짜 로컬 VLM으로도 안 갔다.
      const fault = claudeReadFault(article);
      const next = useLocalVLM() ? '로컬VLM' : (useGeminiFallback() ? 'Gemini' : '');
      // ★'없는 것'과 '못 읽은 것'을 가른다 — 판독이 다른 부는 멀쩡히 읽었는데 이 부만 없다면,
      //  그건 이 배치표에 그 부가 실리지 않은 것이다. 폴백으로 내려가 봐야 없는 표를 지어낼 뿐이고,
      //  로컬 VLM은 한 장에 수 분씩 잡아먹어 뒤따르는 1·2부 반영까지 통째로 늦춘다
      //  (2026-08-25 샷건날 실측: 3부가 없는데 VLM이 매달려 재판독이 2분 넘게 안 끝났다).
      let othersRead = null;
      try { othersRead = await claudeBoardParts(article); } catch { /* 캐시 조회 실패는 무해 */ }
      const partAbsent = !fault && Array.isArray(othersRead) && othersRead.length > 0
        && !othersRead.includes(String(member.part).replace(/\D/g, '') || '3');
      if (fault) console.warn(`[claude] ★판독 고장(${fault}) — ${member.part}부 → ${next || '폴백 없음(로컬VLM을 켜세요: touch data/use-local-vlm)'}`);
      else if (partAbsent) console.log(`[claude] 이 배치표엔 ${member.part}부 표가 없습니다(실린 부: ${othersRead.join('·')}부) — 폴백 없이 기존 상태 유지`);
      else console.log(`[claude] 이 부(${member.part}) 판독 없음(정상 — 이 배치표엔 ${member.part}부 표가 없음) → ${next || '스킵(기존 유지)'}`);
      if (!partAbsent && useLocalVLM()) verdict = await readBoardLocalVerdict(article, member);
      if (!partAbsent && !verdict && useGeminiFallback()) verdict = await readBoardConsensus(article, member);
      // 고장인데 폴백도 실패 = 이 배치표는 아무도 못 읽었다. 조용히 넘기지 않는다 —
      //  대기표·끝점 검사가 이 사실을 사람에게 전달한다(boardReadFailed 신호는 server.mjs가 붙인다).
      if (fault && !verdict) console.error(`[claude] ${member.part}부 판독 전부 실패(${fault}) — 대기표에 남깁니다`);
    }
  } else if (isBoard && useLocalVLM()) {
    verdict = await readBoardLocalVerdict(article, member);
    if (!verdict) { if (useGeminiFallback()) { console.log('[localvlm] 판독 실패 → Gemini 폴백'); verdict = await readBoardConsensus(article, member); } }
    else console.log(`[localvlm] 로컬 판독 채택(${verdict._source}, ${Math.round((verdict._ms || 0) / 1000)}s, 명단 ${verdict.part3Roster.length})`);
  } else if (isBoard) {
    if (useGeminiFallback()) verdict = await readBoardConsensus(article, member);
  } else {
    // ★텍스트 당추·커트라인 글: 코드 정규식으로 먼저 판독(Gemini 0·크레딧 무관·스팸 제거). 신호 없으면 Gemini(기본 OFF).
    verdict = codeReadTextVerdict(article, member, today, bref);
    if (verdict) console.log(`[codetext] 코드 판독 채택(cut=${verdict.cutoffName || '-'}, team=${verdict.teamCount || '-'})`);
    else if (useGeminiFallback()) verdict = await callGeminiJSON(buildPrompt(article, member), img, null);
    else readerRan = false;   // 코드가 "읽을 값이 없다"며 물러났고, 넘겨받을 판독기가 없었다 = 실패가 아니다
  }
  // 합의 판독(_resolved)은 이미 표결 안에서 순번→티오프 확정 + 결론기준 불확실 판정을 마쳤다.
  //  그걸 다시 resolveTeeByGrid 하면 구조적 잡음(행번호매기기 등)이 '불확실'로 재주입되므로 건너뛴다.
  // ★판독기가 붙인 '확인 필요'만 배치표 전체의 것이다. 이 아래에서 붙는 것은 이 회원 순번 기준이다(공용 판 분리용).
  const _readerUncertain = verdict ? verdict._uncertain : undefined;
  if (!verdict?._resolved) resolveTeeByGrid(verdict, member);
  // ★순번별 '이름' 명단 — 통합 판독이 자주 놓쳐서(타임아웃·부분) 전용 판독으로 다시 뽑아 위치정렬로 저장.
  //  신뢰할 만큼 완전할 때만 채택. 부실하면 []로 비워, today가 이전(마지막 정상) 명단을 보존하게 한다.
  // ── 인턴(노란 칸) 전용 판독 ─────────────────────────────────────────────────
  //  ★판독기가 무엇이든 돈다. 예전엔 아래 블록 안에 있어서 '로컬 VLM·Claude는 이미 인턴을 채웠다'는
  //   이유로 통째로 스킵됐는데, 두 경로 모두 internTees를 빈 배열로 박아둔다
  //   (boardreader.verdictFromPart · localvlm). 그래서 Claude가 주 판독자가 된 뒤로
  //   노란 칸이 한 번도 자동으로 잡히지 않았다 — 인턴이 잡힌 날은 전부 관리자가 손으로 넣은 날이었다.
  //  인턴은 티오프 칸을 차지하되 정규 순번을 먹지 않는다. 하나 놓치면 그 뒤 전원이 한 칸씩 밀린다.
  //  ★값은 싸다 — 이미지·부별로 캐시되는 flash 한 번(배치표 한 장당 그 부에 1회).
  //  ★수동 지정이 있으면 그쪽이 이긴다(interns.mjs). 여기서 채우는 건 '자동'의 자리다.
  //   자동은 오탐 이력이 있다(2026-08-18: 4칸 잡았는데 관리자가 '없음'으로 정정) — 그래서 수동이 위다.
  if (isBoard && verdict && useInternRead()) {
    try {
      const interns = await analyzeInterns(article, member.part);
      if (interns) {
        const had = Number(verdict.internCount) || 0;
        verdict.internCount = interns.internCount;
        verdict.internTees = interns.internTees;
        if (interns.internCount !== had) {
          const w = interns.internTees.map((t) => `${t.time}${t.course[0]}`).join(' ') || '(없음)';
          console.log(`🟡 [인턴] ${member.part}부 노란칸 ${had} → ${interns.internCount}칸: ${w}`);
        }
      }
    } catch (e) { console.error(`[인턴] ${member.part}부 노란칸 판독 오류:`, e.message); }
  }

  if (isBoard && verdict && !verdict._local && !verdict._claude && useGeminiFallback()) {   // ★로컬 VLM·Claude 판독은 이미 명단·인턴을 채웠으므로 Gemini 재판독 스킵(비용0·회귀0). ★Gemini 폴백 OFF(크레딧 고갈)면 죽은 Gemini로 낙하하지 않고 마지막 정상 명단 보존(today 프레임보호).
    try {
      // ★몰림 방지: 명단 판독과 조 배치표 판독을 '동시(Promise.all)'로 쏘던 것을 '순차'로 —
      //  무거운 board 판독이 겹쳐 429/타임아웃으로 명단이 빈값(0명) 오던 문제 완화.
      //  명단이 비거나 불완전(buildPositionalRoster가 null)하면 1회 재시도(일시 몰림 대비). 조 명부는 이미 수확한 이미지면 건너뜀.
      const imgKey = article.images?.[0] || '';
      const doCrew = !!imgKey && !alreadyHarvested(imgKey);
      // 대상 회원이 명단에 있어야 그 부(部) 명단이 맞다 — 없으면 다른 부 섹션을 오독한 것(공백 무시 부분일치).
      //  ★단, 메인 판독이 실제로 내 순번을 찾았을 때만(myPos>0) 이 검사를 건다 — 내가 그 부에 아예 없는 날(순번 없음)엔
      //   명단에 내가 없는 게 정상이라 헛 재시도(크레딧 낭비)를 피한다.
      const nameKey = String(member.name || '').replace(/\s/g, '');
      const myPos = Number(verdict?.myPosition) || 0;
      const hasMe = (b) => (b ? b.roster.some((n) => String(n).replace(/\s/g, '').includes(nameKey)) : false);
      let rosterRows = await analyzeRoster(article, member.part);
      let built = buildPositionalRoster(rosterRows, verdict);
      // ★hasMe 재시도는 회원이 그 부 배치표에 '반드시 있는' 부(3부=김홍구 홈)에서만 유효.
      //  2부처럼 회원이 대개 명단에 없는 부에선 역효과(정상인데 재시도, 오히려 3부로 잘못 읽히면 이름이 있어 재시도 안 함) → 3부 한정.
      if (!built || (member.part === '3' && nameKey && myPos > 0 && !hasMe(built))) {   // 빈값·불완전·또는 (3부에서 순번 있는데 명단에 내가 없음=다른 부 오독) → 1회 재시도
        console.log(`↻ [roster] ${member.part}부 명단 재시도 (1차 내포함=${built ? hasMe(built) : 'null'})`);
        const rows2 = await analyzeRoster(article, member.part, { fresh: true });
        const built2 = buildPositionalRoster(rows2, verdict);
        if (built2 && (hasMe(built2) || !built)) { built = built2; rosterRows = rows2; } // 재시도가 나를 포함하면 채택(다른 부 교정), 1차 실패면 재시도 사용
      }
      // ★1부 배정유형(배치표 배경색: 녹=54·핫핑크=1,3·흰=1부전용·연분홍=조출) 맵 부착 → today/대시보드 배지 근거.
      //  각 회원(interpretForMember)이 자기 이름으로 조회. 3부 캐디의 1부 근무=조출/1,3 구분에 사용.
      if (member.part === '1' && Array.isArray(rosterRows)) {
        const base = (nm) => String(nm || '').replace(/\s*\([^)]*\).*/, '').replace(/\s/g, '');
        verdict.assignMap = {};
        for (const r of rosterRows) { const k = base(r.name); if (k && r.assign && !verdict.assignMap[k]) verdict.assignMap[k] = r.assign; }
        const mk = base(member.name);
        if (mk && verdict.assignMap[mk]) verdict.myAssign = verdict.assignMap[mk];
      }
      const crews = doCrew ? await analyzeCrews(article) : [];
      // ★조 배치표 전원을 전역 캐디 사전에 축적(원본 그대로 — 새 캐디 발견). 이 사전이 오탈자 보정의 근거.
      if (crews.length) {
        const n = learnCrews(crews); markHarvested(imgKey);
        // ★오늘 이 배치표의 '이름→근무표시' 맵을 판독결과에 부착 → 부(部)별 알림 게이트의 authoritative 근거.
        //  (전역 사전 duties는 날짜 누적이라 '오늘의 부'엔 못 씀 — 이 배치표 crews만 사용.)
        verdict.crewDuty = {};
        for (const c of crews) { const k = String(c.name || '').replace(/\s/g, ''); if (k && !verdict.crewDuty[k]) verdict.crewDuty[k] = c.duty || ''; }
        // ★조 배치표 = '사람 대장'. 같은 이름이 '서로 다른 조'에 ≥2행이면 진짜 동명이인(딴 사람).
        //  같은 조에서 두 번 잡히면 재판독 중복으로 보고 1명 처리 → 이름별 '조(jo) 집합' 크기로 실제 인원 판정.
        //  이 값이 명단(순번+이름)에서 같은 이름이 '재인쇄'인지 '동명이인'인지 가르는 authoritative 근거.
        const joByName = {};
        for (const c of crews) { const k = String(c.name || '').replace(/\s/g, ''); if (!k) continue; (joByName[k] ||= new Set()).add(Number(c.jo) || 0); }
        verdict.personCount = {};
        for (const k in joByName) verdict.personCount[k] = joByName[k].size;
        verdict.homonyms = Object.keys(joByName).filter((k) => joByName[k].size >= 2);
        if (verdict.homonyms.length) console.log(`⚠️ 동명이인 감지: ${verdict.homonyms.map((k) => `${k}(${verdict.personCount[k]}명)`).join(', ')}`);
        if (n) console.log(`👥 조 배치표 ${n}명 수확`);
      }
      if (built) {
        // ★캐디 사전으로 순번 이름 후처리 보정 + 축적(오탈자 되돌림). 위치(빈칸)는 보존.
        verdict.part3Roster = correctAndLearn(built.roster);
        verdict.crossPartNames = built.cross.map((n) => snapName(n));
        verdict.guaranteedWork = (built.guaranteed || []).map((n) => snapName(n));  // 54·찾근 무조건근무 명단
        verdict.rosterReliable = true;
      } else if (Array.isArray(verdict.part3Roster)) verdict.part3Roster = [];
    } catch (e) { console.error('[roster] 명단/조 판독 실패:', e.message); }
  }
  // ★티오프 창 가드: 내 부 시간대(3부=16시~) 밖 '티오프'는 무효(취소·남의 시간 오독) → 근무 배정 알림 방지.
  if (verdict) {
    const th = (String(verdict.teeTime || '').match(/(\d{1,2}):/) || [])[1];
    if (th != null && outOfWindow(Number(th), member)) {
      verdict.teeTime = ''; verdict.course = '';
      if (['assigned', 'work', 'your_turn'].includes(verdict.myStatus)) verdict.myStatus = 'spare';
    }
  }
  // ★순번(myPosition)의 권위는 '배치표 이미지'뿐. 텍스트 글에서 Gemini가 순번을 지어내면(환각)
  //  저장된(배치표에서 읽은) 순번으로 덮는다 — 텍스트엔 순번 정보가 없으니 저장값이 authoritative.
  //  배치표(isBoard)는 실제로 이미지를 봤으니 그 판독을 신뢰하되, 실패(0)했을 때만 저장값으로 보완.
  if (verdict && today && Number(today.myPosition) > 0
      && (!today.date || !verdict.dateLabel || today.date === verdict.dateLabel)) {
    if (!isBoard) verdict.myPosition = today.myPosition;                       // 텍스트: 저장 순번 고정(환각 차단)
    else if (!(Number(verdict.myPosition) > 0)) verdict.myPosition = today.myPosition; // 배치표: 실패 시만 보완
  }
  // ★"현재 3부 N팀" 팀 수 보정: Gemini가 놓쳤으면 코드가 추출(내 부 한정). = 실시간 확정선.
  //  1) 부 표기 있는 'N부 N팀'(엄격) → 2) 없으면 3부 문맥의 순수 'N팀'(정용만님 실시간 관례) 보정.
  if (verdict && !(Number(verdict.teamCount) > 0)) {
    const blob = `${article.subject || ''}\n${article.text || article.contentText || article.content || ''}`;
    let tc = extractTeamCount(blob, member);
    if (!tc) tc = extractBareTeamCount(article.subject, article.text || article.contentText || article.content, member);
    if (tc) { verdict.teamCount = tc; if (!verdict.relevant) verdict.relevant = true; }
  }
  // ★커트라인 위치 보완: '○○까지' 이름만 있고 번호를 모르면 저장된 3부 명단에서 그 사람 순번을 찾아 채운다.
  //  → '위치 모름'으로 애매하게 넘기지 않고, 내 순번과 비교해 정확히 남은 인원을 계산(사용자 요구).
  if (verdict && verdict.cutoffAnnounced && verdict.cutoffName
      && !(Number(verdict.cutoffPosition) > 0)
      && Array.isArray(bref?.roster3) && bref.roster3.length) {
    const idx = bref.roster3.findIndex((n) => String(n).includes(verdict.cutoffName));
    if (idx >= 0) verdict.cutoffPosition = idx + 1;
  }
  // ★대바(대기바꿈) 반영 — ★"반영" 마커 댓글이 확인될 때만 명단에 못박는다(엄격 게이트, 사용자 결정 A).
  //  요청 댓글만 있고 아직 '반영' 마커가 없으면 대기(적용 안 함) → 관리자가 공식 반영한 것만 회원에게 반영.
  //  스왑 해석은 모델(parseDaebaByModel)이 지저분한 실제 형식·오타·부-라우팅까지 처리 → 코드가 결정적으로 적용(멱등).
  //  · 배치표 글: 갓 하베스트한 '깨끗한 원본 명단'(rosterReliable)에 적용. · 당일변동 글: 저장된 today.roster3에 적용.
  if (verdict && hasReflectionMarker(article.comments) && useGeminiFallback()) {   // ★대바 스왑 해석은 아직 Gemini(parseDaebaByModel) — 크레딧 고갈로 OFF. Claude 파서로 이관 예정(감독관 구조).
    const fresh = !!verdict.rosterReliable && Array.isArray(verdict.part3Roster) && verdict.part3Roster.length;
    const base = fresh ? verdict.part3Roster
      : (Array.isArray(bref?.roster3) && bref.roster3.length ? bref.roster3 : []);
    if (base.length) {
      const ops = await parseDaebaByModel(base, article.comments, member.part);
      const swapKey = `${article.id || ''}:반영:${ops.map((o) => `${o.name}${o.pos}`).join('|')}`;
      const alreadyApplied = today?.swapKey && today.swapKey === swapKey;
      if (ops.length && (fresh || !alreadyApplied)) {
        const { roster: swapped, applied } = applySwapAssignments(base, ops);
        if (applied.length) {
          verdict.part3Roster = swapped;
          verdict.crossPartNames = Array.isArray(verdict.crossPartNames) && verdict.crossPartNames.length
            ? verdict.crossPartNames : (Array.isArray(today?.crossPart3) ? today.crossPart3 : []);
          verdict._swaps = applied;
          verdict._swapKey = swapKey;
          if (member.part === '3') console.log(`🔄 대바 반영(마커 확인) ${member.part}부: ${applied.join(', ')}`);
        }
      } else if (!fresh && alreadyApplied) {
        verdict.part3Roster = base.slice();   // 이미 반영된 저장 명단 그대로(재적용 금지)
        verdict._swapKey = swapKey;
      }
    }
  }
  // ── ★프레임 보호(당추 약한 크롭): 정본보다 '짧게' 읽힌 3부 변동 크롭은 이미지 명단·티오프표가 시프트돼
  //  (예: 정본29→크롭27, 곽호완 22→20) 전원 순번이 밀린다 → 절대순번·팀수 어긋남. 이땐 크롭 이미지 데이터를
  //  버리고 정본(today.roster3/teeGrid) 프레임으로 교체하고, 팀수는 프레임 무관한 공지 텍스트("24팀")로 재산출.
  //  이래야 순번·컷·티오프가 한 프레임에서 일관 — 컷은 아래 resolveCutoff의 앵커(스페어N번·○○까지)로 확정.
  //  ★주회원(judge) verdict가 곧 shared → interpretForMember가 그대로 물려받아 전 회원이 같은 정본 프레임을 씀.
  const _frame = (opts && opts.frame && Array.isArray(opts.frame.roster) && opts.frame.roster.length)
    ? { roster: opts.frame.roster, teeGrid: Array.isArray(opts.frame.teeGrid) ? opts.frame.teeGrid : [], date: opts.frame.dateLabel || '' }
    : (Array.isArray(today?.roster3) && today.roster3.length ? { roster: today.roster3, teeGrid: Array.isArray(today.teeGrid) ? today.teeGrid : [], date: today.date || '' } : null);
  if (verdict && _frame) {
    const cropLen = Array.isArray(verdict.part3Roster) ? verdict.part3Roster.filter(Boolean).length : 0;
    const auth = verdict.rosterReliable === true && !!String(verdict.dateLabel || '').trim()
      && (Number(verdict.teamCount) > 0 || Number(verdict.cutoffPosition) > 0) && cropLen >= 9;
    const nd = String(verdict.dateLabel || '').match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일/);
    const cdd = String(_frame.date || '').match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일/);
    const sameDay = !nd || !cdd || (Number(nd[1]) === Number(cdd[1]) && Number(nd[2]) === Number(cdd[2]));   // 크롭은 날짜 없음 → 같은 날 취급
    if (cropLen > 0 && cropLen < _frame.roster.filter(Boolean).length && !auth && sameDay) {
      // ★크롭 티오프표를 '정본 프레임'으로 재매핑 — 크롭↔정본 순번 오프셋을 공유 이름 위치차 최빈값으로 검출.
      //  크롭이 상단 N명을 덜 읽어 전원 −N 시프트여도, 크롭이 읽은 '현재(당추) 티오프 시각'을 정본 순번에 정확히 얹는다.
      const cropRoster = verdict.part3Roster;
      const canonRoster = _frame.roster;
      const nrm = (s) => String(s || '').replace(/\s/g, '').replace(/\(.*$/, '');
      const canonPos = {};
      canonRoster.forEach((n, i) => { const k = nrm(n); if (k && !(k in canonPos)) canonPos[k] = i + 1; });
      const diffs = {};
      cropRoster.forEach((n, i) => { const k = nrm(n); if (k && (k in canonPos)) { const d = canonPos[k] - (i + 1); diffs[d] = (diffs[d] || 0) + 1; } });
      let off = null, bestc = 0;
      for (const d in diffs) if (diffs[d] > bestc) { bestc = diffs[d]; off = Number(d); }
      const canonLen = canonRoster.length;
      if (off != null && bestc >= 3 && Array.isArray(verdict.teeGrid) && verdict.teeGrid.length) {
        verdict.teeGrid = verdict.teeGrid                // 크롭 pos + off = 정본 pos (현재 당추 티오프 보존)
          .map((g) => ({ pos: Number(g.pos) + off, time: g.time, course: g.course || '' }))
          .filter((g) => g.pos >= 1 && g.pos <= canonLen && /\d{1,2}:\d{2}/.test(String(g.time || '')));
      } else {
        verdict.teeGrid = _frame.teeGrid.slice();   // 오프셋 불명 → 정본(직전) 유지
      }
      verdict.part3Roster = _frame.roster.slice();       // 정본 프레임(순번 일관)
      const blob = `${article.subject || ''}\n${article.text || article.contentText || article.content || ''}`;
      const tc = extractTeamCount(blob, member) || extractBareTeamCount(article.subject, article.text || article.contentText || article.content, member);
      verdict.teamCount = tc || 0;                        // 크롭 저팀수 폐기 → 공지 텍스트 팀수(예:24)로, 없으면 앵커가 채움
      verdict.rosterReliable = false;                    // 이 크롭은 정본 아님(프레임만 빌려씀)
      verdict._frameFrozen = `약한크롭 ${cropLen}<정본 ${canonLen} → 정본프레임(off=${off ?? '-'},티${verdict.teeGrid.length},팀수${tc || '앵커'})`;
    }
  }
  // ★커트라인 위치를 (교환 후) 명단에서 괄호 점유자 기준으로 확정 → 본인 순번·근무/스페어 최종 재확정.
  //  명단이 있으면(배치표/대바) authoritative. 없으면 no-op(기존 판독 유지).
  let sharedVerdict = null;
  if (verdict) {
    resolveCutoff(verdict, article, bref);   // ★배치표 기록 기준(12/9)
    // ★컷이 정해진 다음에 티오프표를 스스로 검산한다 — 컷이 있어야 '구멍'을 판별할 수 있다.
    auditTeeGrid(verdict);
    // ★공용 판(배치표 전체의 사실)은 여기까지다. 이 아래는 '이 회원' 한 사람의 판단이다.
    //  전원(이 회원 포함)이 이 공용 판에서 같은 절차(interpretForMember)로 자기 카드를 뽑는다(12/8 사용자 원칙).
    sharedVerdict = boardOnlyVerdict(verdict, _readerUncertain);
    fixMemberPosByRoster(verdict, member, today);   // today = 이전 상태 → '순번에 있었다 사라짐'(off:removed) 감지
  }
  if (verdict && verdict._dabaLeft) return { ...decide(article, verdict, member, { readerRan }), status: 'off', rawVerdict: verdict, sharedVerdict, readerRan };   // 댓글로 이 부를 넘김
  applyBoardParts(verdict, member);               // ★표 헤더(OUT|N부|IN)로 부(部) 이중검증(환각 교정)
  applyRoster(verdict, today, article, member);    // 3부 명단 화이트리스트 정밀 필터
  applySelfCancel(verdict, article, today, member); // ★텍스트 취소("내 이름+취소") → 순번 제외(off:removed), AI 추가 없음
  return { ...decide(article, verdict, member, { readerRan }), rawVerdict: verdict, sharedVerdict, readerRan };
}

// ── 공용 판: 판정에서 '배치표 전체의 사실'만 떼어낸다 ──────────────────────
//  judge()는 판독을 한 회원(member) 이름으로 마무리한다. 그 결과를 그대로 다른 회원에게 넘기면
//  그 회원 한 사람 기준의 판단이 전원에게 묻는다 — 그 사람 이름이 흐리게 읽혀 붙은 '확인 필요',
//  그 사람 부 기준의 '관련 없음', 그 사람 순번·티오프. 그래서 회원 판단 전의 판만 복사해 둔다.
const MEMBER_FIELDS = ['myPosition', 'myStatus', 'teeTime', 'course', 'myCellColor', 'myAssign', 'offType',
  '_teeSource', '_posFixed', '_absent', '_nameMisread', '_ambiguousIdentity', '_dutyOff', '_offReason',
  '_prevPosition', '_dabaLeft', '_selfCancel', 'rosterConfirmed', '_rosterDrop', '_partFixed', '_partSource'];
export function boardOnlyVerdict(verdict, readerUncertain) {
  if (!verdict) return null;
  let s;
  try { s = structuredClone(verdict); } catch { s = JSON.parse(JSON.stringify(verdict)); }
  for (const k of MEMBER_FIELDS) delete s[k];
  if (readerUncertain) s._uncertain = readerUncertain; else delete s._uncertain;
  s._boardOnly = true;
  return s;
}

// ── ★티오프표 자가 검산 ────────────────────────────────────────────────────
//  티오프표에는 지어낼 수 없는 구조가 둘 있다. 그래서 표 스스로가 판독 오류를 고발할 수 있다.
//   ① 근무선(컷) 안의 순번은 빠짐없이 티오프를 갖는다 — 인턴(노란 칸)은 순번을 안 먹으니 구멍을 내지 않는다.
//   ② 순번이 뒤면 시각도 뒤다 — 팀은 순번 순으로 나간다(당추로 중간에 끼워 넣어도 재매칭되어 순서는 지켜진다).
//   ③ 한 티오프 칸(시각+코스)에는 순번이 하나다 — 한 순번이 한 팀이고, 한 팀이 한 칸이다.
//  2026-08-23 #27554 실사고: 16:53 OUT 한 칸을 못 읽어 6~10번이 한 칸씩 밀리고 16번이 티오프를 잃었다.
//   컷은 16인데 표는 15칸까지였다 — 그 자체로 모순인데, 시스템은 그 표를 들고도 조용히 알림을 보냈다.
//  ★고치지는 않는다. 어느 칸이 틀렸는지는 표만 봐선 알 수 없다(빠진 건지 밀린 건지 구분 불가).
//   대신 "이 표는 앞뒤가 안 맞는다"를 남긴다 — 조용히 틀리는 것보다 시끄럽게 모르는 게 낫다.
export function auditTeeGrid(verdict) {
  if (!verdict) return null;
  const TRE = /(\d{1,2}):(\d{2})/;
  const grid = (Array.isArray(verdict.teeGrid) ? verdict.teeGrid : [])
    .map((g) => ({ pos: Number(g && g.pos) || 0, course: (g && g.course) || '', m: String((g && g.time) || '').match(TRE) }))
    .filter((g) => g.pos > 0 && g.m)
    .map((g) => ({ pos: g.pos, time: g.m[0], course: g.course, min: Number(g.m[1]) * 60 + Number(g.m[2]) }))
    .sort((a, b) => a.pos - b.pos);
  delete verdict._gridFlaw;
  if (grid.length < 4) return null;          // 표를 거의 못 읽은 것 — 프레임보호가 다루는 다른 문제다
  const maxPos = grid[grid.length - 1].pos;
  const cut = Number(verdict.cutoffPosition) || Number(verdict.teamCount) || 0;
  const flaw = {};
  // ① 구멍 — 근무선 안인데 티오프가 없는 순번.
  //  ★표가 근무선 언저리까지 닿았을 때만 본다. 부분 크롭(앞 절반만 읽힘)은 구멍이 무더기로 나오는데
  //   그건 '표가 어긋난' 게 아니라 '표를 못 읽은' 것이라 여기서 다룰 문제가 아니다.
  //  ★구멍 개수 상한(≤3)은 없앴다. 큰 구멍은 작은 구멍보다 덜 위험한 게 아니라 더 위험하다.
  //   2026-08-26 실측: 근무선 14에 티오프 9칸 — 구멍 5개라 이 검사를 그냥 통과했고,
  //   그 침묵이 도대영·홍준표에게 "티오프가 매칭되면 확정 알림 드릴게요"로 나갔다.
  //   '못 읽은 것'과 '어긋난 것'을 여기서 가르려던 게 화근이었다 — 둘 다 사람이 봐야 하는 건 같다.
  if (cut > 0 && maxPos >= cut - 2) {
    const have = new Set(grid.map((g) => g.pos));
    const holes = [];
    for (let p = 1; p <= cut; p++) if (!have.has(p)) holes.push(p);
    if (holes.length) flaw.holes = holes;
  }
  // ② 역행 — 순번은 뒤인데 시각이 앞선다.
  const back = [];
  for (let i = 1; i < grid.length; i++) {
    if (grid[i].min < grid[i - 1].min) {
      back.push(`${grid[i - 1].pos}번 ${grid[i - 1].time} → ${grid[i].pos}번 ${grid[i].time}`);
    }
  }
  if (back.length) flaw.backsteps = back;
  // ③ 겹침 — 한 티오프 칸(시각+코스)에 순번이 둘.
  //  한 순번은 한 팀이고 한 팀은 한 칸이다. 겹치면 판독이 같은 칸을 두 번 쓴 것이다.
  //  (2026-08-10 실데이터: 28·29번이 24·25번과 같은 18:31 칸에, 30·31번이 26·27번과 같은 18:38 칸에 얹혀 있었다.)
  const slot = new Map();
  const dup = [];
  for (const x of grid) {
    const k = `${x.time}|${/IN/i.test(String(x.course || '')) ? 'IN' : 'OUT'}`;
    if (slot.has(k)) dup.push(`${x.time} ${/IN/i.test(String(x.course || '')) ? 'IN' : 'OUT'}에 ${slot.get(k)}번·${x.pos}번`);
    else slot.set(k, x.pos);
  }
  if (dup.length) flaw.dups = dup;
  if (!flaw.holes && !flaw.backsteps && !flaw.dups) return null;
  const say = [];
  if (flaw.holes) say.push(`근무선이 ${cut}번까지인데 ${flaw.holes.slice(0, 8).join('·')}번${flaw.holes.length > 8 ? ` 외 ${flaw.holes.length - 8}자리` : ''}에 티오프가 없습니다`);
  if (flaw.backsteps) say.push(`순번은 뒤인데 시각이 앞섭니다(${flaw.backsteps.slice(0, 3).join(', ')})`);
  if (flaw.dups) say.push(`한 티오프 칸에 순번이 둘입니다(${flaw.dups.slice(0, 3).join(', ')})`);
  flaw.text = say.join(' · ');
  flaw.cut = cut;
  verdict._gridFlaw = flaw;
  console.warn(`⚠️ [티오프표] ${flaw.text} — 배치표 검수에서 확인이 필요합니다.`);
  return flaw;
}

// 표 배경색 이름 → 부(部). 리버힐: 1부=연분홍, 2부=하늘색, 3부=보라.
const COLOR_PART = [
  [/분홍|핑크|pink|연분홍|살구|로즈|자홍|rose/i, '1'],
  [/하늘|스카이|sky|파랑|블루|blue|청록|시안|cyan|water/i, '2'],
  [/보라|퍼플|purple|violet|자주|라벤더|바이올렛|lavender/i, '3'],
];
export function colorToPart(color) {
  const c = String(color || '');
  for (const [re, p] of COLOR_PART) if (re.test(c)) return p;
  return '';
}

// ★배치표 티오프 표의 '헤더(OUT|N부|IN)' + '고유 배경색'으로 부(部)를 못박는 이중검증.
//  둘 다 지어낼 수 없는 구조적 근거 → Gemini의 '부 환각'을 교정. 텍스트에 부 표시 없어도 확정.
//  · 헤더·색 중 하나라도 내 부를 가리키면 내 부로 확정(관련). 어느 것도 안 가리키면 다른 부 → 무관.
//  · 헤더와 색이 서로 어긋나고(구조 신호 충돌) 내 부가 양쪽에서 확인되지 않으면 → 정직하게 확인 필요.
export function applyBoardParts(verdict, member = memberFromEnv()) {
  if (!verdict) return;
  const tables = Array.isArray(verdict.boardTables) ? verdict.boardTables : [];
  const headerParts = new Set((Array.isArray(verdict.boardParts) ? verdict.boardParts : [])
    .map((x) => (String(x).match(/[123]/) || [])[0]).filter(Boolean));           // 하위호환
  const colorParts = new Set();
  let conflict = null;
  for (const t of tables) {
    const hp = (String(t?.part).match(/[123]/) || [])[0];
    const cp = colorToPart(t?.color);
    if (hp) headerParts.add(hp);
    if (cp) colorParts.add(cp);
    if (hp && cp && hp !== cp) conflict = `헤더 ${hp}부 ↔ 색 ${cp}부(${t.color})`; // 같은 표인데 글자·색이 다른 부
  }
  const allParts = new Set([...headerParts, ...colorParts]);
  if (!allParts.size) return;                       // 배치표 아님/헤더·색 못읽음 → 기존 판단 유지
  const mp = String(member.part);
  const had = (String(verdict.part || '').match(/[123]/) || [])[0];
  if (allParts.has(mp)) {
    verdict.part = mp;                              // 헤더 또는 색이 내 부 → 내 부로 확정(환각 무시)
    verdict._partSource = (headerParts.has(mp) && colorParts.has(mp)) ? 'header+color'
      : (colorParts.has(mp) ? 'color' : 'header');
  } else {
    verdict.part = [...allParts][0];                // 내 부 없음 → 다른 부 표 → decide가 무관 처리
    verdict.relevant = false;
    verdict._partSource = 'grid';
  }
  const now = (String(verdict.part).match(/[123]/) || [])[0];
  if (had && had !== now) verdict._partFixed = `표(헤더/색)=${[...allParts].join(',')}부 → part ${had}→${now} 교정`;
  // 구조 신호(헤더·색) 충돌 + 내 부가 양쪽에서 확인되진 않음 → 정직하게 확인 필요.
  if (conflict && verdict.relevant && !(headerParts.has(mp) && colorParts.has(mp))) {
    verdict._uncertain = verdict._uncertain || `배치표 부(部) 신호 불일치(${conflict}) — 원문 확인`;
  }
}

// ── 회원별 재해석 (Gemini 재호출 없이) ─────────────────────────
//  이미 읽은 board 결과(shared rawVerdict)를 다른 회원 기준으로 코드만으로 다시 판단.
//  · 회원의 순번: 본배치표면 명단에서 이름으로 찾고(괄호 교환 반영), 아니면 그 회원의 저장된 순번.
//  · 회원의 색은 알 수 없으므로 myCellColor='unknown' → 구조(순번 vs 확정선/티오프표)로 판단.
//  · 커트라인·팀수·티오프표는 회원 무관(공유) → decide()가 회원 순번으로 남은인원 계산.
function memberPositionFromShared(shared, member, today) {
  const roster = Array.isArray(shared?.part3Roster) ? shared.part3Roster : [];
  if (roster.length) {
    for (let i = 0; i < roster.length; i++) {
      const cell = String(roster[i] || '');
      const m = cell.match(/\(([^)]+)\)/);         // "박수현(홍길동)" → 실제 점유자는 괄호 안
      const occupant = (m ? m[1] : cell).trim();
      if (occupant === member.name) return i + 1;   // 명단은 순번 순서 가정
    }
  }
  return Number(today?.myPosition) || null;
}

export function interpretForMember(article, shared, member, today = null, { readerRan = true } = {}) {
  if (!shared) return { ...decide(article, null, member, { readerRan }), rawVerdict: null };
  // ★어제 카드는 오늘 판단의 근거가 아니다(12/8). 새 날짜 배치표를 읽는데 회원 카드가 어제 것이면,
  //  명단에 이름이 없는 사람에게 어제 순번이 그대로 넘어갔다 — 연승준(어제 1부 7번)이 오늘 1부 '7번 대기',
  //  장성원(어제 1부 1번)이 오늘 1부 명단에 없는데 '1부 근무 8:24 OUT'(문태익 자리)으로 잡혔다.
  //  날짜가 다르면 순번·상태·티오프는 비우고 새로 시작한다(applyVerdict도 날짜가 바뀌면 새 카드를 연다).
  //  병가·휴가(offType)는 여러 날 이어지는 근태라 남긴다.
  if (today && shared.dateLabel && today.date && !sameDayLabel(today.date, shared.dateLabel)) {
    today = { ...today, myPosition: null, status: 'unknown', teeTime: '', course: '' };
  }
  // 다른 부(部)로 판명된 board면 이 회원과도 무관(같은 부만 공유 대상).
  const v = {
    relevant: shared.relevant,
    part: shared.part,
    boardParts: shared.boardParts,       // 하위호환
    boardTables: shared.boardTables,     // 부 표(헤더+색) — 회원 부 기준으로 아래서 재검증
    category: shared.category,
    dateLabel: shared.dateLabel,
    cutoffAnnounced: shared.cutoffAnnounced,
    cutoffName: shared.cutoffName,
    cutoffPosition: shared.cutoffPosition,
    addedTees: shared.addedTees,
    teamCount: shared.teamCount,
    teeGrid: shared.teeGrid,
    teeTimes: shared.teeTimes,             // ★티오프 칸 전체 시각(프레임보호로 teeGrid가 얼어도 신선한 전 시각 보존 → 검수 드롭다운)
    part3Roster: shared.part3Roster,
    crewDuty: shared.crewDuty,             // ★조배치표 근태칸 맵 — 휴무 게이트·54/찾근 판단에 필수(누락 시 게이트 무력화)
    guaranteedWork: shared.guaranteedWork, // ★명단 셀 태그 무조건근무(54/찾근) — 회원 경로에도 반영
    crossPartNames: shared.crossPartNames,
    dabaLeft: shared.dabaLeft,
    _relAdjusted: shared._relAdjusted,   // ★팀 추가 보정으로 줄이 바뀐 명단 — 짧아져도 카드 명단을 갈아야 한다(11/26)             // ★댓글로 이 부를 넘긴 사람 — 빠뜨리면 '오독 의심'으로 옛 카드가 남는다(11/25)
    subjectNames: shared.subjectNames,
    note: shared.note,
    confidence: shared.confidence,
    myCellColor: 'unknown',              // 회원 본인 색은 모름 → 구조로 판단
    myStatus: 'unknown',
    teeTime: null, course: '',
    myPosition: memberPositionFromShared(shared, member, today),
    assignMap: shared.assignMap,         // 1부 배정유형 맵(배경색) — 하위 조회용
    // ★'명단을 제대로 읽었다'는 배치표 전체의 사실이다 — 전원에게 똑같이 넘긴다(12/8).
    //  전엔 1번 회원(judge)만 이 표시를 받아, 명단에서 이름이 빠지면 1번만 '순번 빠짐'으로 정리되고
    //  다른 회원은 옛 순번을 붙들었다. ★3부만 — 1·2부는 사람이 부를 오가서(1부 이동·두 부 근무)
    //  한 부 명단에서 빠진 게 곧 '제외'가 아니다. 부에 따른 규칙이지 사람에 따른 규칙이 아니다.
    rosterReliable: String(shared.part || '').replace(/\D/g, '') === '3' ? shared.rosterReliable : undefined,
  };
  // ★1부 배정유형: 이 회원 이름으로 assignMap 조회(조출/1,3/54/1부전용). 대시보드 배지 근거.
  if (String(member.part) === '1' && shared.assignMap) {
    const mk = String(member.name || '').replace(/\s*\([^)]*\).*/, '').replace(/\s/g, '');
    if (mk && shared.assignMap[mk]) v.myAssign = shared.assignMap[mk];
  }
  // ★공유 board 판독이 표결에서 갈렸으면(shared._uncertain) 이 회원 순번도 그 흔들린 명단에서 뽑은 것 →
  //  이 회원에게도 정직하게 '확인 필요'를 전달(문구는 회원 본인 기준으로 일반화 — 1번 회원 시각·순번 노출 금지).
  if (shared._uncertain) v._uncertain = '배치표 판독이 불안정합니다 — 원문(배치표)을 직접 확인하세요';
  // ★핵심 구조 가드를 '전 회원'에 동일 적용(1번 회원 judge()와 대칭) — 순번을 명단에서 이름으로 재도출하고
  //  근무선(명시 커트라인/티오프표 최대순번/팀수−인턴) 밖이면 스페어 강제. 흔들린 순번이 근무선 안쪽 칸으로
  //  잘못 들어와 스페어에게 남의 티오프가 오배정되던 문제 차단(2026-07-30 도대영·조하빈 등 오배정 사고 방지).
  //  명단 없으면(텍스트 소식) no-op → memberPositionFromShared 값 유지(회귀 없음).
  fixMemberPosByRoster(v, member, today);
  if (v._dutyOff) {
    // ★근태칸 오프 확정(휴무/휴가/병가 등) — 이후 표/명단 재해석이 근무로 되살리지 못하게 여기서 종결.
    //  (도대영·조하빈이 티오프표 오독으로 다시 'assigned'로 붙던 사고 차단.)
    v.myStatus = 'off'; v.myPosition = 0; v.teeTime = ''; v.course = '';
    return { ...decide(article, v, member), status: 'off', rawVerdict: v };
  }
  if (v._dabaLeft) return { ...decide(article, v, member), status: 'off', rawVerdict: v };   // 댓글로 이 부를 넘김 — 재해석 없이 끝
  if (v._absent) {
    // ★명단에 이름 없음/오독 의심(fixMemberPosByRoster에서 확정) — 순번·티오프 재해석을 건너뛰고 중립(대기·확인필요)으로
    //  종결. 아래 resolveTeeByGrid/applyRoster가 스테일 순번을 되살리거나 상태를 흔들지 못하게 여기서 끊는다.
    return { ...decide(article, v, member), rawVerdict: v };
  }
  applyBoardParts(v, member);             // ★표 헤더로 이 회원 부(部) 재검증(다른 부 표면 무관 처리)
  resolveTeeByGrid(v, member);            // 순번→티오프(구조·beyond-cut 스페어 등)
  const th = (String(v.teeTime || '').match(/(\d{1,2}):/) || [])[1];
  if (th != null && outOfWindow(Number(th), member)) { v.teeTime = ''; v.course = ''; }
  applyRoster(v, today, article, member);
  // ★텍스트 당추·커트라인(명단 없음): 이 회원 순번 vs 커트/팀수로 스페어 대기 상태를 코드가 부여 →
  //  decide()가 남은 인원(mp−cut)을 계산해 '근무 예정/스페어 N번'을 만든다. 명단(배치표) 경로엔 영향 없음.
  if (v.myStatus === 'unknown' && (v.cutoffAnnounced || Number(v.teamCount) > 0)
      && Number(v.myPosition) > 0 && (!Array.isArray(v.part3Roster) || !v.part3Roster.length)) {
    const cp = Number(v.cutoffPosition) || Number(v.teamCount) || 0;
    v.myStatus = cp && Number(v.myPosition) <= cp ? 'assigned' : 'spare';
  }
  // ★칠판(단일 진실원) 최종 정합화 [Stage2] — 오버레이된 컷·티오프표가 곧 정본 근무선.
  //  '내 순번 ≤ 칠판 컷'이면 정의상 근무(dayboard teamsArray: spare=pos>cut). 스테일 workLimit(gridMax<컷)·
  //  색 오독으로 컷 이내 순번이 스페어로 강등된 것을 되돌린다(조하빈 26 사고: 컷26인데 티표 25까지라 스페어로
  //  굳던 문제). 티오프는 칠판 표에 내 순번 시각이 있으면 그 값으로 확정, 아직 없으면 스페어 강등만 취소(시각 보류).
  //  off/병가/부재/동명이인/판독불안정은 위에서 이미 확정·return 됐으므로 여기선 안 건드림(회귀 0).
  if (!v._dutyOff && !v._absent && !v._ambiguousIdentity && !v._uncertain) {
    const mp = Number(v.myPosition) || 0;
    const cut = Number(v.cutoffPosition) || 0;
    if (mp > 0 && cut > 0 && mp <= cut) {
      const g = Array.isArray(v.teeGrid)
        ? v.teeGrid.find((x) => Number(x?.pos) === mp && /\d{1,2}:\d{2}/.test(String(x?.time || '')))
        : null;
      if (g) {                                    // 칠판 티오프표에 내 순번 시각 있음 → 근무 확정 + 그 시각
        v.teeTime = String(g.time).match(/\d{1,2}:\d{2}/)[0];
        if (g.course) v.course = /IN/i.test(String(g.course)) ? 'IN' : 'OUT';
        if (!['work', 'your_turn'].includes(v.myStatus)) v.myStatus = 'assigned';
        v._teeSource = 'dayboard-canonical';
      } else if (v.myStatus === 'spare') {        // 컷 이내인데 티오프 아직 없음 → 스페어 강등만 취소(시각 보류)
        v.myStatus = 'work'; v._teeSource = 'dayboard-cut-within';
      }
    }
  }
  // ★본인 취소 글("OOO 오늘 못 나갑니다") — 전엔 1번 회원만 알아챘다. 전원 같은 절차(12/8).
  //  맨 끝에 둔다 — 위 칠판 정합화가 컷 안 순번을 근무로 되돌려 취소를 덮지 않게.
  applySelfCancel(v, article, today, member);
  return { ...decide(article, v, member, { readerRan }), rawVerdict: v };
}
