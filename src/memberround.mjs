// ★회원 카드·알림 — 모든 부(1·2·3부·단부제) 같은 절차 하나(2026-12-09, 부 차별 금지 4단계).
//
//  왜 있나: 회원 카드를 만들고 알림을 고르는 함수가 두 벌이었다.
//   · 3부: processForMember — 시즌 내내 다듬어진 쪽. 판독 불안정 처리·근무→스페어 번복 알림·휴무 알림·
//     휴무 재알림 잠금·카톡 무음 규칙이 여기에만 있었다.
//   · 1·2부: processForMemberPart — 나중에 곁길로 붙은 쪽. 옛 배치표가 새 카드를 덮지 못하게 막기·
//     같은 날 나중 글 우선·대바로 넘긴 부 지우기·근무표시(조배치표) 확인·두 부 근무 안내·출발 시각
//     안내가 여기에만 있었다. 대신 알림은 '근무 배정·티오프 변경'만 보냈다(번복·휴무·확인 알림 없음).
//   한 사람이 1부와 3부를 같이 뛰면, 같은 하루가 부에 따라 다른 규칙으로 처리됐다.
//
//  지금: 두 벌의 보호 장치를 모두 합쳐 모든 부에 건다. 부마다 다른 것은 '데이터'(시간창·카드 파일·
//   알림 중복 기록 파일·1부 배정유형)뿐이고, 절차는 하나다.
//
//  member = { name, part(이번 라운드의 부), home?(회원 소속 부 — 없으면 프로필에서), commuteMin, teeMin?, teeMax? }
import { loadToday, saveToday, applyVerdict, applyAdminLock, clearTodayPart } from './today.mjs';
import { gridLooksRownumbered, commuteInfo, dayWordFor, dutyToParts, partWindow } from './judge.mjs';
import { compose as composeNotify, contextOf as notifyContextOf, partLabel, statusTitle, danbuText } from './notifytext.mjs';
import { loadUserJSON, saveUserJSON, appendJSONL } from './store.mjs';
import { loadBoardPartsStore } from './boardparts.mjs';
import { recordBoardRead } from './analytics.mjs';
import { broadcast as pushBroadcast } from './push.mjs';
import { getProfile } from './users.mjs';
import { customLead } from './prefs.mjs';
import * as worklog from './worklog.mjs';
import * as journal from './journal.mjs';

const WORK = ['assigned', 'work', 'your_turn'];
const WAIT = ['spare', 'waiting', 'near'];
const isWork = (s) => WORK.includes(s);
const isWait = (s) => WAIT.includes(s);
const kstISO = (t = Date.now()) => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Asia/Seoul' });

// 서버에만 있는 것(소식 피드 저장·카톡 판별)과 시험에서 바꿔 끼울 것(발송)은 밖에서 받는다.
const D = {
  saveRecent: null,                                   // (full, out, userId) — 소식 피드
  isKakao: (full) => String(full?.id || '').startsWith('ingest-') || full?.menuName === '카톡',
  broadcast: pushBroadcast,
  log: (...a) => console.log(...a),
};
export function setMemberRoundDeps(d = {}) { Object.assign(D, d); }

// 알림 중복 기록 파일 — 부마다 따로(3부는 옛 이름 그대로: 저장된 기록이라 이름을 바꾸면 오늘 것이 다시 울린다).
const pushlogFile = (part) => (String(part) === '3' ? 'pushlog.json' : `pushlog${part}.json`);
// 출발·티오프 리마인더 키 — 1·2부는 'p1-'·'p2-' 접두, 3부는 접두 없음(역시 저장된 키라 그대로).
const remindPrefix = (part) => (String(part) === '3' ? '' : `p${part}-`);

// 그 부 리마인더만 다시 울리게 비운다 — 다른 부 것은 건드리지 않는다.
//  (예전 3부는 전부 비웠다: 3부 티오프가 바뀌면 이미 끝난 1부 '출발' 기록까지 지워졌다.)
export function rearmPartReminders(userId, part) {
  try {
    const st = loadUserJSON(userId, 'timeline-remind.json', {});
    if (!st || !st.sent) return;
    const pre = remindPrefix(part);
    for (const k of Object.keys(st.sent)) {
      const mine = pre ? k.startsWith(pre) : !/^p[12]-/.test(k);
      if (mine) delete st.sent[k];
    }
    saveUserJSON(userId, 'timeline-remind.json', st);
  } catch (e) { console.error('리마인더 재무장 오류:', e.message); }
}

// 오늘 이 회원이 '근무'로 잡힌 라운드(부) 목록 — 두 부 근무 문구·요약용.
export function workRoundPartsForDay(userId, dayISO) {
  const parts = [];
  for (const p of ['1', '2', '3']) {
    const tp = loadToday(userId, p);
    if (!tp || !isWork(tp.status)) continue;
    const iso = worklog.labelToISO(tp.date);
    if (dayISO && iso && iso !== dayISO) continue;
    parts.push(p);
  }
  return parts.sort();
}

// ★당일 휴무 잠금 — 그날 휴무 알림이 한 번 나갔으면 날짜가 바뀔 때까지 다시 안 보낸다. 사람 단위(부 무관).
export function offNotified(userId, dISO) {
  if (!dISO) return false;
  return !!loadUserJSON(userId, 'offlock.json', {})[dISO];
}
export function markOffNotified(userId, dISO) {
  if (!dISO) return;
  const lock = loadUserJSON(userId, 'offlock.json', {});
  const today = kstISO();
  for (const k of Object.keys(lock)) if (k < today) delete lock[k];
  lock[dISO] = Date.now();
  saveUserJSON(userId, 'offlock.json', lock);
}

function homePartOf(userId, member) {
  if (member && member.home) return String(member.home);
  try { const p = getProfile(userId); if (p && p.part) return String(p.part); } catch { /* 모름 */ }
  return '3';
}

// 앞 순번 누가 빠졌는지 몰라 티오프가 둘 중 하나인 날의 늦은 쪽 시각(없으면 '')
const altOf = (n) => { const g = (n.teeGrid || []).find((x) => Number(x.pos) === Number(n.myPosition)); return isWork(n.status) && g && g.alt && g.time === n.teeTime && g.alt.time !== g.time ? g.alt.time : ''; };
function journalOf(n, part) {
  return { status: n.status, teeTime: n.teeTime, course: n.course, myPosition: n.myPosition, cutoffName: n.cutoffName,
    offReason: n.offReason, prevPosition: n.prevPosition, offType: n.offType, teeAlt: altOf(n), part };
}

// 출발·백대기 한 줄 — 새벽 1부일수록 '몇 시에 나가야 하나'가 핵심이다. 모든 부 같은 형식.
import {dayPlanFor,planCommute} from './dayplan.mjs';
import {timeNote} from './rules2027.mjs';
function schedLine(teeTime, course, commuteMin, iso, part) {
  const c0 = planCommute(dayPlanFor(iso,part),commuteMin) || (teeTime ? commuteInfo(teeTime, commuteMin, iso) : null);
  return c0 ? `\n티오프 ${c0.tee}${course ? ` (${String(course).toUpperCase()}코스)` : ''} · ${timeNote(c0)} · 도착 ${c0.arrive} · 집에서 ${c0.leave} 출발` : '';
}

// 근무 → 스페어로 바뀐 날의 알림 글 — 쉬운 말로(12/11 사용자: '순번 12→44번, 근무 확정 → 스페어(대기)' 같은 기계 글 금지).
//  순번·확정선을 알면 '스페어 몇 번, 앞에 몇 명', 모르면 배치표 확인만. 모든 부 같은 글.
function spareSwitchBody(name, dayW, pl, myPos, cut) {
  const head = `${name}님, ${dayW ? `${dayW} ` : ''}${pl} 근무가 스페어로 바뀌었어요.`;
  const my = Number(myPos) || 0, c = Number(cut) || 0;
  if (!(my > 0 && c > 0 && my > c)) return `${head} 배치표에서 순번을 확인해주세요.`;
  const ahead = my - c - 1;
  return ahead === 0
    ? `${head} 지금 스페어 1번이에요. 팀이 하나만 더 차면 바로 출근이에요.`
    : `${head} 지금 스페어 ${ahead + 1}번, 앞에 ${ahead}명 있어요.`;
}

// 한 회원 · 한 부(라운드). 반환 모양은 모든 부 같다.
export async function processMemberRound(userId, member, out, full, opts = {}) {
  const part = String(member.part || '3');
  const home = homePartOf(userId, member);
  const pl = partLabel(part);
  const win = partWindow(part);
  const teeMin = member.teeMin ?? win.min, teeMax = member.teeMax ?? win.max;
  const v = out.rawVerdict;
  const kakao = D.isKakao(full);
  const nameKey = String(member.name || '').replace(/\s/g, '');
  let title = out.title, body = out.body;
  // ★회원이 설정에서 고른 배치표 소식 문구(근무 배정·티오프 변경) — 첫 줄만 바꾸고 시간 줄은 그대로(12/17).
  let txKey = null, txLead = '', txVals = null;
  const leadVals = (c, from) => ({ '이름': member.name, '날짜': dayWordFor(c?.date) || '오늘', '부': pl,
    '티오프 시각': c?.teeTime || '', '코스': c?.course ? String(c.course).toUpperCase() : '', '이전 티오프': from || '' });
  const baseRet = () => ({ push: out.push, title, body, status: out.status, relevant: out.relevant,
    category: v?.category || null, change: null, reversal: false, part });

  // ── 1) 카드를 건드려도 되는 판인가(옛 1·2부에만 있던 보호 — 이제 모든 부) ──────────────────
  // 1-a) 이 부 카드가 이번 배치표 날짜보다 과거면 먼저 비운다(지난주 2부 카드 잔재). 3부 기본 카드는
  //      '지난 표시' 기능 때문에 파일을 지우지 않는다 — 대신 아래 applyVerdict가 날짜가 바뀌면 새 카드를 연다.
  //  ★명단에 이름이 있든 없든(relevant 여부와 상관없이) 모두 같게 — 12/10: 내일 당번이라 2부 명단에 없던 회원의
  //   오늘 2부 스페어 카드가 남아, 화면이 내일로 못 넘어가고 내일 당번도 안 떴다.
  if (v) {
    try {
      const boardISO = opts.boardISO || worklog.labelToISO(v.dateLabel || '');
      const prev = loadToday(userId, part);
      const prevISO = prev ? worklog.labelToISO(prev.date || '') : '';
      if (prevISO && boardISO && prevISO < boardISO && clearTodayPart(userId, part) && (userId === 1 || !out.relevant))
        D.log(`·  [${part}부] ${member.name} 옛 카드(${prev.date}) 정리 — 이번 배치표(${v.dateLabel || boardISO})보다 과거${out.relevant ? '' : ' · 명단 밖'}`);
    } catch { /* 정리는 부가기능 */ }
  }
  if (out.relevant && v) {
    const boardISO = opts.boardISO || worklog.labelToISO(v.dateLabel || '');
    try {
      const p0 = loadToday(userId, part);
      const pISO0 = p0 ? worklog.labelToISO(p0.date || '') : '';
      // 1-b) 옛 배치표는 새 카드를 못 덮는다(11/26 — 11/27 카드가 옛 11/26 글 재판독에 되돌려졌다).
      if (boardISO && pISO0 && boardISO < pISO0) {
        if (userId === 1) D.log(`·  [${part}부] ${member.name} 카드 안 건드림 — 이 배치표(${boardISO})가 지금 카드(${pISO0})보다 옛날`);
        return { pushed: false, ...baseRet() };
      }
      // 1-c) 카드가 없을 때도 지난 배치표가 새로 만들지 못한다(지난 날짜이거나, 이 부에 더 나중 날 배치표가 이미 있음).
      //  ★'이 부'의 날짜로 본다 — 저장소 맨 위 날짜는 다른 부 것일 수 있다(내일 1·2부가 먼저 오면 오늘 3부 카드가 막힌다).
      if (boardISO && !pISO0) {
        let tgt = ''; try { tgt = String(loadBoardPartsStore()?.parts?.[part]?._targetISO || ''); } catch { /* 모름 */ }
        if (boardISO < kstISO() || (tgt && boardISO < tgt)) {
          if (userId === 1) D.log(`·  [${part}부] 카드 새로 안 만듦 — 이 배치표(${boardISO})는 지난 것(지금 배치표 ${tgt || '-'})`);
          return { pushed: false, ...baseRet() };
        }
      }
      // 1-d) 같은 날이면 나중에 올라온 글이 이긴다(당일 수정배치표를 본배치표 댓글 재처리가 되돌리지 않게).
      const aNew = String(full?.id || ''), aOld = String(p0?.articleId || '');
      if (boardISO && pISO0 === boardISO && /^\d+$/.test(aNew) && /^\d+$/.test(aOld) && Number(aNew) < Number(aOld)) {
        if (userId === 1) D.log(`·  [${part}부] ${member.name} 카드 안 건드림 — 같은 날 더 나중 글 #${aOld} 이 반영돼 있음(이번 #${aNew})`);
        return { pushed: false, ...baseRet() };
      }
    } catch { /* 판단 못 하면 예전대로 */ }
    // 1-e) 댓글(대바)로 이 부를 넘긴 회원 — 이 부 카드·근무 기록을 비우고 끝(알림 없음).
    if (v._dabaLeft) {
      const prev = loadToday(userId, part);
      const pISO = prev ? worklog.labelToISO(prev.date || '') : '';
      if (prev && (!boardISO || !pISO || pISO === boardISO)) {
        if (!clearTodayPart(userId, part)) {
          // 3부 기본 카드는 파일을 지우지 않으므로 '미상 + 넘김 표식'으로 덮는다(일지도 넘김으로 읽는다).
          saveToday({ date: prev.date || v.dateLabel || '', name: member.name, part: `${part}부`, myPosition: null,
            status: 'unknown', teeTime: '', course: '', cutoffName: '', cutoffPosition: null, timeline: [],
            updatedAt: Date.now(), articleId: full?.id || null, _swappedOut: true }, userId, part);
        }
        try { if (boardISO) worklog.unrecordWorkDay(boardISO, part, userId); } catch { /* 무해 */ }
        try { if (boardISO) journal.recordDayStatus(boardISO, { status: 'unknown', part, swappedOut: true }, userId); } catch { /* 무해 */ }
        D.log(`·  [${part}부] ${member.name} 대바 댓글로 ${part}부를 넘김 → ${part}부 카드 비움`);
      }
      return { pushed: false, ...baseRet() };
    }
    // 1-f) 근무표시 게이트 — 조배치표 근무표시가 '이 부'를 명시적으로 빼면 이 부 처리 안 함.
    const duty = opts.crewDuty && opts.crewDuty[nameKey];
    if (duty) {
      const dp = dutyToParts(duty);
      if (dp.size && !dp.has(part)) {
        if (userId === 1) D.log(`·  [${part}부] ${member.name} 근무표시="${duty}"(${[...dp].join('·')}부) → ${part}부 아님, 스킵`);
        return { pushed: false, gated: true, ...baseRet() };
      }
    }
    // 1-g) 두 부 교차확인 — 다른 부만 뛰는 사람이 이 부 근무로 잡혔으면 근무 배정 보류.
    const crossE = opts.crossPart?.byName?.[nameKey];
    if (crossE && !crossE.parts.includes(part) && isWork(v.myStatus)) {
      if (userId === 1) D.log(`·  [${part}부] ${member.name} 교차확인=${crossE.duty}(${crossE.parts.join('·')}부) → ${part}부 근무 아님, 근무배정 보류`);
      v.myStatus = 'spare'; v.teeTime = ''; v.course = '';
    }
    if (crossE) v.crossDuty = crossE.duty;
    // 1-h) 이 부와 무관한 회원(명단에 없음 + 이 부 카드도 없음)은 카드를 만들지 않는다.
    //      근태 휴무는 사람 단위라 '소속 부' 카드에만 적는다(겨울 3부반이 1·2부 카드에 휴무가 두 번 생기지 않게).
    const cur0 = loadToday(userId, part);
    const hadState = !!(cur0 && (cur0.myPosition || cur0.teeTime || (cur0.status && cur0.status !== 'unknown')));
    const hasNow = Number(v.myPosition) > 0;
    const offNow = out.status === 'off' || v.myStatus === 'off';
    if (!hadState && !hasNow && !(offNow && home === part)) return { pushed: false, ...baseRet() };
  }

  // ── 2) 소식 피드 ── 같은 글을 다른 부가 먼저 적었으면 덮지 않는다(두 부 근무 날 먼저 처리된 부 본문 유지).
  if (out.relevant) {
    if (kakao) { if (userId === 1) D.log(`·  (카톡 감지 → 소식 미표시, 상황판만 반영) ${full.subject}`); }
    else if (D.saveRecent) {
      try {
        const ex = loadUserJSON(userId, 'recent.json', []).find((x) => x && x.id === full.id);
        if (!ex || !ex.part || String(ex.part) === part) D.saveRecent(full, { ...out, part }, userId);
      } catch { /* 피드 실패는 무해 */ }
    }
  } else if (userId === 1) D.log(`·  (무관 → 앱에 안 남김) ${full.subject} — ${v?.category || ''}`);

  // ── 3) 카드 갱신 ──
  let change = { reversal: false, material: false, message: '', changes: [] };
  let merged = null;
  const cur = loadToday(userId, part);
  if (out.relevant && v) {
    merged = applyVerdict(cur, v, full, { teeMin, teeMax, name: member.name, part });
    // 1부 배정유형(조출/1,3/54/1부전용) — 1부 배치표에만 있는 사실(데이터). 값 없으면 이전 값 보존.
    if (part === '1' && v.myAssign) merged.next.assign = v.myAssign;
    else if (part === '1' && cur && cur.assign && !merged.next.assign) merged.next.assign = cur.assign;
    // 불안정 판독은 기준 카드를 안 바꾼다(유령 변경 방지). 명단에 이름 없음(_absent)은 '순번 비운 대기'로 저장.
    if (!v._uncertain || v._absent) saveToday(merged.next, userId, part);
    change = merged.change;
    const jIso = worklog.labelToISO(merged.next.date);
    if (jIso && !v._uncertain && out.push !== 'check') journal.recordDayStatus(jIso, journalOf(merged.next, part), userId);

    if (v._uncertain) {
      out.push = 'low';
      const grid = Array.isArray(v.teeGrid) ? v.teeGrid : [];
      const gridReliable = grid.length >= 3
        && !gridLooksRownumbered(grid, Number(v.cutLine) || Number(v.cutoffPosition) || Number(v.teamCount) || 0);
      const mypN = Number(merged?.next?.myPosition) || 0;
      const prevS = cur || {};
      if (gridReliable && mypN > 0 && prevS.status !== 'off') {
        // 티오프표는 믿을 만하다 — 갈린 건 색·경계 표결뿐. 판독 그대로 반영(근무선 = 티오프가 배정된 최대 순번).
        const next = { ...merged.next };
        const gridMax = grid.reduce((mx, g) => (/\d{1,2}:\d{2}/.test(String(g?.time || '')) ? Math.max(mx, Number(g?.pos) || 0) : mx), 0);
        if (gridMax > 0) {
          const hasTee = !!(next.teeTime && /\d{1,2}:\d{2}/.test(String(next.teeTime)));
          const inWork = mypN <= gridMax;
          next.cutLine = gridMax;
          next.status = (inWork && hasTee) ? 'assigned' : (inWork ? 'work' : 'spare');
          if (!inWork) { next.teeTime = ''; next.course = ''; }
        }
        next.updatedAt = Date.now();
        const reversal = (isWait(prevS.status) && isWork(next.status)) || (isWork(prevS.status) && isWait(next.status));
        const teeChanged = isWork(prevS.status) && isWork(next.status) && prevS.teeTime && next.teeTime && prevS.teeTime !== next.teeTime;
        applyAdminLock(next, cur);
        saveToday(next, userId, part);
        const jIso2 = worklog.labelToISO(next.date);
        if (jIso2) journal.recordDayStatus(jIso2, journalOf(next, part), userId);
        if (reversal) {
          title = isWork(next.status) ? `${pl} 근무 전환` : `${pl} 스페어 전환`;
          body = isWork(next.status)
            ? `${member.name}님, ${pl} 근무권에 들었어요${next.teeTime ? ` — 티오프 ${next.teeTime}` : ''}. 배치표를 확인해주세요.`
            : spareSwitchBody(member.name, dayWordFor(next.date) || '', pl, next.myPosition, next.cutLine);
          out.push = 'high';
          if (isWork(next.status) && next.teeTime) rearmPartReminders(userId, part);
        } else if (teeChanged) {
          const t = composeNotify('tee', notifyContextOf(part, member.name, next, { teeFrom: prevS.teeTime }));
          title = t.title; body = t.body + schedLine(next.teeTime, next.course, member.commuteMin, opts.boardISO || jIso,part);
          txKey = 'teechg'; txLead = t.body; txVals = leadVals(next, prevS.teeTime);
          out.push = 'high';
          rearmPartReminders(userId, part);
        }
      } else {
        // 티오프표 자체가 불안정 → '현재 N팀'(글)로 근무/스페어만, 저장된 순번으로 안전 갱신(티오프는 보존).
        const tcU = Number(v.teamCount);
        const mypU = Number(prevS.myPosition) || 0;
        if (!v._absent && Number.isFinite(tcU) && tcU > 0 && mypU > 0 && prevS.status !== 'off') {
          const safe = { ...prevS };
          const nowWork = mypU <= tcU;
          const ns = nowWork ? (safe.teeTime ? 'assigned' : 'work') : 'spare';
          const reversal = (isWait(safe.status) && isWork(ns)) || (isWork(safe.status) && ns === 'spare');
          safe.cutLine = tcU;
          if (ns !== safe.status) { safe.status = ns; if (!nowWork) { safe.teeTime = ''; safe.course = ''; } }
          safe.updatedAt = Date.now();
          applyAdminLock(safe, cur);
          saveToday(safe, userId, part);
          if (reversal) {
            title = nowWork ? `${pl} 근무 전환` : `${pl} 스페어 전환`;
            body = nowWork
              ? `현재 ${pl} ${tcU}팀 — 순번 ${mypU}번이 근무권에 들었어요(커트라인 ${tcU}). 티오프 시각은 배치표에서 확인해주세요.`
              : spareSwitchBody(member.name, dayWordFor(safe.date) || '', pl, mypU, tcU);
            out.push = 'high';
          }
        }
      }
    } else {
      // ── 안정 판독: 무엇이 바뀌었나로 알림을 고른다(모든 부 같은 순서) ──
      const n = merged.next;
      const chgs = change.changes || [];
      const teeChg = chgs.find((c) => c.field === 'tee');
      const gotTee = chgs.some((c) => c.field === 'tee_new');
      const becameWork = chgs.some((c) => ['status', 'cutline', 'teamcount'].includes(c.field) && isWork(c.to));
      const wparts = workRoundPartsForDay(userId, jIso);
      const dayW = dayWordFor(n.date) || '오늘';
      const combo = wparts.length >= 2 ? `\n${dayW} ${wparts.join('·')}부 근무예요(${wparts.length * 18}홀).` : '';
      if (teeChg) rearmPartReminders(userId, part);
      if (isWork(n.status) && teeChg && teeChg.to) {
        const t = composeNotify('tee', notifyContextOf(part, member.name, n, { teeFrom: teeChg.from }));
        title = t.title; body = t.body + schedLine(n.teeTime, n.course, member.commuteMin, opts.boardISO || jIso,part) + combo;
        txKey = 'teechg'; txLead = t.body; txVals = leadVals(n, teeChg.from);
        out.push = 'high';
      } else if (isWork(n.status) && (gotTee || becameWork || change.reversal)) {
        title = statusTitle(n.status, part); out.push = 'high';   // 근무 배정은 확정 알림(옛 두 길 모두 그랬다)
        body = `${out.body || `${member.name}님, ${dayW} ${pl} 근무예요.`}${combo}`;
        if (n.teeTime) { txKey = 'work'; txLead = String(body).split('\n')[0]; txVals = leadVals(n); }
        if (n.teeTime) rearmPartReminders(userId, part);
      } else if (change.reversal) {
        title = statusTitle(n.status, part);
        // ★기계 글(change.message: '순번 12→44번, 근무 확정 → 스페어(대기)')은 회원에게 보내지 않는다(12/11).
        body = isWait(n.status)
          ? spareSwitchBody(member.name, dayW, pl, n.myPosition, n.cutLine || v.teamCount)
          : (n.status === 'off' ? `${member.name}님, ${dayW} ${pl} 근무가 휴무로 바뀌었어요. 배치표를 확인해주세요.` : (out.body || `${member.name}님, ${dayW} ${pl} 배치가 바뀌었어요. 배치표를 확인해주세요.`));
        out.push = 'high';
      } else if (Number(v.teamCount) > 0) {
        // 확정선 전진 — 스페어에게 '앞에 N명' 안내(같은 팀수 반복은 아래 중복 억제가 거른다).
        const myp = Number(n.myPosition) || 0;
        const tc = Number(v.teamCount);
        if (myp && myp > tc) {
          const ahead = Math.max(0, myp - tc - 1);
          title = `${pl} 대기 현황`;
          body = ahead === 0
            ? `현재 ${pl} ${tc}팀 — ${member.name}님은 ${pl} 스페어 1번이에요. 팀이 하나만 더 차면 바로 출근이니 준비해두세요.`
            : `현재 ${pl} ${tc}팀 — ${member.name}님은 ${pl} 스페어 ${ahead + 1}번, 앞에 ${ahead}명 남았어요.`;
          const WATCH = Number(process.env.SPARE_WATCH_AHEAD ?? 6);
          out.push = ahead === 0 ? 'high' : (ahead <= WATCH ? 'check' : 'low');
        }
      }
    }
  }

  // ── 4) 카톡發은 무음 — 티오프가 바뀐 것만 같은 말로 알린다 ──
  if (kakao) {
    const teeChg = (change.changes || []).find((c) => c.field === 'tee');
    if (out.relevant && change.reversal && v && !v._uncertain && teeChg && teeChg.to) {
      const t = composeNotify('tee', notifyContextOf(part, member.name,
        { date: merged?.next?.date || '', teeTime: teeChg.to, course: merged?.next?.course || '' }, { teeFrom: teeChg.from }));
      title = t.title; body = t.body;
      txKey = 'teechg'; txLead = t.body; txVals = leadVals({ date: merged?.next?.date || '', teeTime: teeChg.to, course: merged?.next?.course || '' }, teeChg.from);
      out.push = 'high';
    } else out.push = 'low';
  }

  // ── 5) 근무 일지(세무) ──
  if (merged && v && !v._uncertain) {
    const iso = worklog.labelToISO(merged.next.date) || kstISO();
    const n = merged.next;
    if (isWork(n.status)) worklog.recordWorkDay(iso, { teeTime: n.teeTime || '', teeAlt: altOf(n), course: n.course || '', articleId: full.id, part }, userId);
    else if (n.status === 'off' && n.offReason === 'removed') worklog.markExcludedDay(iso, userId, { prevPosition: n.prevPosition, articleId: full.id });
    else if ([...WAIT, 'off', 'cancelled', 'canceled'].includes(n.status)) worklog.unrecordWorkDay(iso, part, userId);
  }
  // 판독 기록(이해도 집계) · 부 감지 전건 기록 — 모든 부 같은 두 줄.
  if (v && !kakao) {
    const n = merged?.next || {};
    recordBoardRead({ uid: userId, part, articleId: full.id, subject: full.subject, status: out.status,
      category: v.category || null, confidence: v.confidence ?? null, uncertain: !!v._uncertain, relevant: !!out.relevant });
    if (merged) appendJSONL('part-detect.jsonl', {
      at: Date.now(), userId, part, articleId: full.id, subject: full.subject,
      status: n.status, isWork: isWork(n.status), myPosition: n.myPosition ?? null, teeTime: n.teeTime || '',
      teamCount: v.teamCount ?? null, cutoffName: n.cutoffName || '', crossDuty: v.crossDuty || null,
      duty: (opts.crewDuty && opts.crewDuty[nameKey]) || null,
      confidence: v.confidence ?? null, uncertain: !!v._uncertain, partSource: v._partSource || null,
    });
  }

  const ret = { push: out.push, title, body, status: out.status, relevant: out.relevant,
    category: v?.category || null, change: change.message || null, reversal: change.reversal, part };

  // 확인(check) 사유 진단 — 배치표를 아예 못 읽은 건 회원 수만큼 부풀지 않게 한 번만(보드 단위).
  if (out.push === 'check') {
    const noVerdict = !v;
    if (!noVerdict || userId === 1) {
      appendJSONL('uncertain-log.jsonl', {
        at: Date.now(), userId, part, articleId: full.id, subject: full.subject,
        status: out.status, category: v?.category || null, confidence: v?.confidence ?? null,
        reason: v?._uncertain || (v ? `저확신(confidence=${v?.confidence ?? '-'})` : '배치표 이미지 판독 결과 없음(감지·판독 확인 필요)'),
        partSource: v?._partSource || null, reads: v?._reads || null, boardLevel: noVerdict || undefined,
      });
    }
  }

  // ★이미 지난 티오프 — 오늘 그 시각이 지났으면 '근무 배정·티오프 변경'은 늦은 소식이다(카드·피드는 남고 알림만 안 감).
  //  같은 배치표를 나중에 다시 처리할 때(댓글 재처리 등) 아침 조출 배정이 한낮에 다시 울리던 것을 막는다(12/9 실자료 재적용 시험).
  if (out.push !== 'low' && merged?.next?.teeTime && isWork(merged.next.status)) {
    const iso = worklog.labelToISO(merged.next.date);
    const tm = String(merged.next.teeTime).match(/(\d{1,2}):(\d{2})/);
    if (iso && iso === kstISO() && tm) {
      const [hh, mm] = new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Seoul', hour12: false }).split(':').map(Number);
      if (hh * 60 + mm > Number(tm[1]) * 60 + Number(tm[2])) {
        if (userId === 1) D.log(`·  (지난 티오프 ${merged.next.teeTime} → 알림 안 함·${pl}) ${full.subject}`);
        out.push = 'low'; ret.push = 'low';
      }
    }
  }

  if (out.push === 'low') {
    if (userId === 1) {
      const why = v?._rosterDrop ? ` [명단필터: ${v._rosterDrop}]` : '';
      D.log(`·  (피드만·${pl}) ${full.subject} — ${v?.category || ''} (relevant=${out.relevant})${why}`);
    }
    return { pushed: false, ...ret };
  }

  // 당일 휴무 잠금 — 사람 단위(어느 부의 휴무든 그날 한 번).
  if (merged && merged.next && merged.next.status === 'off' && !opts.force && !opts.previewMode && !opts.noPush) {
    const offISO = worklog.labelToISO(merged.next.date) || kstISO();
    if (offNotified(userId, offISO)) {
      if (userId === 1) D.log(`·  (당일 휴무 잠금 → 무푸시·${pl}) ${full.subject} [${offISO}]`);
      return { pushed: false, ...ret };
    }
  }

  // 중복 억제 — '결과 상태' 기준, 회원·부별 기록. 근무·휴무 확정은 커트라인 무관, 스페어는 커트 전진이 곧 소식.
  //  ★번복(변경) 알림은 막지 않되 '이 상태로 보냈다'는 기록은 남긴다(12/9). 예전엔 번복 알림이 기록을 안 남겨
  //   바로 다음 배치표가 같은 상태를 다시 말하면 같은 알림이 한 번 더 갔다(시험: 3부 근무 배정이 두 번).
  if (!opts.force) {
    const ns = merged ? merged.next : null;
    const confirmed = ns && [...WORK, 'off'].includes(ns.status);
    const sig = ns
      ? (confirmed
          ? `${ns.status}|${ns.teeTime || ''}|${ns.course || ''}|${ns.myPosition || ''}`
          : `${ns.status}|${ns.teeTime || ''}|${ns.course || ''}|${ns.cutLine || ''}|${ns.myPosition || ''}`)
      : `${out.status}|${v?.teeTime || ''}`;
    const WINDOW = Number(process.env.PUSH_DEDUP_HOURS ?? 8) * 3600 * 1000;
    const now = Date.now();
    const pf = pushlogFile(part);
    const log = loadUserJSON(userId, pf, {});
    for (const k of Object.keys(log)) if (now - log[k] > WINDOW) delete log[k];
    if (log[sig] != null && !change.reversal) {
      if (userId === 1) D.log(`·  (같은 상태 재알림 억제 → 무푸시·${pl}) ${full.subject} [${sig}]`);
      saveUserJSON(userId, pf, log);
      return { pushed: false, ...ret };
    }
    log[sig] = now;
    saveUserJSON(userId, pf, log);
  }

  if (txKey && txLead && String(body).startsWith(txLead)) {
    const c = customLead(userId, txKey, txVals);
    if (c) body = c + String(body).slice(txLead.length);
  }
  // ★단부제 날이면 제목·본문의 '2부'를 '단부제'로 — 보내기 직전 한 곳에서(12/14 사용자 지시)
  { const dd = merged && merged.next && merged.next.date; title = danbuText(title, part, dd); body = danbuText(body, part, dd); }
  if (opts.previewMode) {
    if (userId === 1) D.log(`·  (예고대기·회원${userId}·${pl}) ${title} — 통합 예고로 발송`);
    return { pushed: false, previewHeld: true, ...ret };
  }
  if (opts.noPush) { D.log(`·  [noPush·회원${userId}·${pl}] 발송 억제(상태만 갱신): ${title}`); return { pushed: false, suppressed: true, ...ret }; }
  if (out.adminOnly) { D.log(`·  [관리자전용·회원${userId}] 회원 발송 안 함: ${title}`); return { pushed: false, adminOnly: true, ...ret }; }
  await D.broadcast({ title, body, url: full.url, level: out.push }, userId);
  D.log(`🔔 [회원${userId}·${pl}·${out.push}${change.reversal ? '/번복' : ''}] ${title} | ${String(body).replace(/\n/g, ' ')}`);
  if (merged && merged.next && merged.next.status === 'off') markOffNotified(userId, worklog.labelToISO(merged.next.date) || kstISO());
  return { pushed: true, ...ret };
}
