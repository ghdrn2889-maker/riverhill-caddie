// 일일 근무 일지 — 하루하루 김홍구의 '최종 상태'(근무/스페어/휴무)를 기록.
//  피드(소식)는 흘려보내되, 남길 가치가 있는 '그날 결과'만 여기에 구조화해 보관.
//  같은 날 여러 번 갱신되면 마지막 상태가 그날의 최종(스페어→근무 확정되면 근무로 확정).
import { loadUserJSON, saveUserJSON } from './store.mjs';

const FILE = 'journal.json';

// status → 사람이 읽는 분류
export function dayKind(status) {
  if (status === 'assigned' || status === 'work' || status === 'your_turn') return 'work';
  if (status === 'spare' || status === 'waiting' || status === 'near') return 'spare';
  if (status === 'off') return 'off';
  return 'unknown';
}

export function recordDayStatus(dateISO, info = {}, userId = 1) {
  if (!dateISO || !/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) return;
  const kind = dayKind(info.status);
  // ★'모르겠다'와 '이제 내 근무가 아니다'는 다르다.
  //  대바로 다른 부에 자리를 넘기면 그 부 카드는 status:'unknown'으로 비워진다(3부는 삭제가 안 되는 제약).
  //  일지가 그걸 '아직 모르겠다'로 읽고 그냥 물러나면, 넘긴 부의 옛 근무가 라운드에 그대로 남아
  //  하루가 '두 탕'으로 잡힌다(2026-08-24 김홍구↔강혜영 대바: 2부로 갔는데 일지는 2·3부 근무).
  //  넘겼다는 표식(swappedOut)이 오면 물러나지 않고 그 부 라운드를 지운다.
  const swappedOut = !!info.swappedOut;
  if (kind === 'unknown' && !swappedOut) return; // 미상 상태는 일지에 남기지 않음(확정 상태만)
  const part = String(info.part || '3');
  const j = loadUserJSON(userId, FILE, {});
  const prev = j[dateISO] || {};
  if (prev.userKind) return; // ★사용자가 일지에서 직접 보정한 날은 자동 판독이 덮지 않음(수동 우선)
  // ★순번 제외(off:removed): 배치표 순번에 있다 최신 배치표에서 빠짐 → 그날 전체를 '순번 제외'로.
  //  유령/이전 근무 라운드(두탕 등)를 정리해 '근무·두탕'으로 잘못 뜨는 걸 막는다.
  if (info.status === 'off' && info.offReason === 'removed') {
    j[dateISO] = {
      date: dateISO, kind: 'off', status: 'off', offReason: 'removed', excluded: true,
      teeTime: '', course: '', myPosition: null,
      prevPosition: info.prevPosition ?? prev.prevPosition ?? prev.myPosition ?? null,
      cutoffName: info.cutoffName || prev.cutoffName || '',
      rounds: {}, twoRounds: false, updatedAt: Date.now(),
    };
    if (prev.memo != null) j[dateISO].memo = prev.memo;   // ★그날 메모·기분은 자동 판독이 덮지 않게 보존
    if (prev.mood != null) j[dateISO].mood = prev.mood;
    saveUserJSON(userId, FILE, j);
    return;
  }
  // 순번 제외로 표기된 날: 실제 티오프가 있는 '진짜 근무'(배치표 재등재)이거나 주(主) 3부 신호일 때만
  //  되살린다 — 티오프 없는 부차(1·2부) 유령 근무표시로는 제외를 뒤집지 않는다.
  if (prev.excluded && !(part === '3' || info.teeTime)) return;
  // ★"2,3 출근" 두 탕: rounds[부]에 부별 결과 보관. 대표 kind = 어느 라운드든 work면 work(둘 다 스페어면 spare).
  const rounds = { ...(prev.rounds || {}) };
  if (swappedOut) delete rounds[part];      // 넘긴 부는 그날의 내 라운드가 아니다
  else rounds[part] = { part, kind, status: info.status || '', teeTime: info.teeTime || '', course: info.course || '', myPosition: info.myPosition ?? null, ...(info.teeAlt ? { teeAlt: info.teeAlt } : {}) };
  // ★사람이 '오늘 이 사람은 쉰다'고 못 박으면 그날은 통째로 쉬는 날이다.
  //  다른 부에 남아 있던 옛 근무 자국은 그날의 사실이 아니다 — 같이 거둔다.
  //  실측: 카드는 세 부 모두 병가인데 일지만 '근무'였다. 2부 라운드가 옛 값 그대로 남아
  //  '어느 라운드든 work면 work'에 걸렸기 때문이다. 사람이 말한 것에는 옛 자국이 못 이긴다.
  if (info.dutyRest && kind === 'off') for (const k2 of Object.keys(rounds)) if (k2 !== part) delete rounds[k2];
  // 넘기고 나니 남은 라운드가 없다 = 그날 내 근무가 통째로 사라진 것 = 줄 밖으로 나왔다.
  //  ★예전엔 기록을 지웠다 — 그래서 그날이 '기록 없음·확인 중'으로 남았다(12/22 사용자: 순번 제외 날은 휴무로, 단 본인 휴무와 따로).
  //   이제 '배치 휴무'(offType board)로 남긴다. 다른 부 라운드가 들어오면(부 간 대바) 그 라운드가 이겨 근무로 바뀐다.
  if (swappedOut && !Object.keys(rounds).length) {
    j[dateISO] = { date: dateISO, kind: 'off', offType: 'board', dabaOut: true, status: 'off', teeTime: '', course: '', myPosition: null,
      rounds: {}, twoRounds: false, updatedAt: Date.now() };
    if (prev.memo != null) j[dateISO].memo = prev.memo;
    if (prev.mood != null) j[dateISO].mood = prev.mood;
    saveUserJSON(userId, FILE, j);
    return;
  }
  const kinds = Object.values(rounds).map((r) => r.kind);
  // ★근태 확정 오프(병가·휴가)는 그날 전부 오프 — 다른 부의 스페어 오판독이 덮지 못하게 우선.
  //  (일반 off는 '3부 부재 + 2부 스페어'처럼 교차부 정상 케이스가 있어 기존대로 spare 우선 유지.)
  //  순서 무관: 이번 기록이 병가/휴가이거나 이전에 이미 병가/휴가로 확정된 날이면 적용.
  const dutyRestOff = (info.status === 'off' && (info.offType === 'sick' || info.offType === 'vacation'))
    || prev.offType === 'sick' || prev.offType === 'vacation';
  const overall = kinds.includes('work') ? 'work'
    : (dutyRestOff && kinds.includes('off')) ? 'off'
    : kinds.includes('spare') ? 'spare'
    : kinds.includes('off') ? 'off' : kind;
  // 대표 티오프: 근무 라운드 우선(3부>2부).
  const primary = (rounds['3']?.kind === 'work' && rounds['3'].teeTime) ? rounds['3']
    : Object.values(rounds).find((r) => r.kind === 'work' && r.teeTime) || null;
  const workCount = Object.values(rounds).filter((r) => r.kind === 'work').length;
  // 휴무 vs 휴가 vs 병가: off일 때만 offType 보관(sick/vacation 신호 우선, 없으면 이전 값·기본 off).
  // ★옛 병가·휴가를 붙드는 것은 사진 판독이 흐려 '휴무'로 강등할 때를 막으려는 것이다.
  //  사람이 '이 사람은 휴무다'라고 못 박아 준 것에는 그 보호가 필요 없다 —
  //  그러면 카드는 휴무인데 일지만 휴가로 남아 둘이 딴말을 한다(실측).
  const offType = overall === 'off'
    ? (info.offType === 'sick' ? 'sick' : info.offType === 'vacation' ? 'vacation'
      : info.offType === 'board' ? 'board'   // 배치 휴무 — 순번 밖(본인 휴무 아님·대바 가능)
      : (info.dutyFirm ? 'off' : (prev.offType || 'off')))
    : null;
  j[dateISO] = {
    date: dateISO,
    kind: overall,
    offType,
    // ★넘긴 부의 값이 대표 자리에 남지 않게, 남은 라운드에서 다시 세운다.
    //  (평소엔 예전과 같다 — swappedOut일 때만 갈라진다.)
    status: swappedOut ? (primary?.status || Object.values(rounds)[0]?.status || '')
      : ((part === '3' ? info.status : prev.status) || info.status || prev.status || ''),
    teeTime: swappedOut ? (primary?.teeTime || '')
      : (primary?.teeTime || (kind === 'work' ? info.teeTime : '') || prev.teeTime || ''),
    course: swappedOut ? (primary?.course || '')
      : (primary?.course || (kind === 'work' ? info.course : '') || prev.course || ''),
    myPosition: swappedOut ? (primary?.myPosition ?? Object.values(rounds)[0]?.myPosition ?? null)
      : (part === '3' ? (info.myPosition ?? prev.myPosition ?? null) : (prev.myPosition ?? info.myPosition ?? null)),
    cutoffName: info.cutoffName || prev.cutoffName || '',
    rounds,
    ...(primary?.teeAlt ? { teeAlt: primary.teeAlt } : {}),   // 두 시각 중 하나 — 아직 확인 안 된 티오프
    twoRounds: workCount >= 2,
    updatedAt: Date.now(),
  };
  if (prev.memo != null) j[dateISO].memo = prev.memo;   // ★그날 메모·기분은 자동 판독이 덮지 않게 보존
  if (prev.mood != null) j[dateISO].mood = prev.mood;
  saveUserJSON(userId, FILE, j);
}

// ★그날의 '한 줄 메모'·'기분(mood)' 보정 — 근무 상태(kind/status)는 건드리지 않고 memo/mood만 병합.
//  기록이 없던 날에 메모만 남기면 memo/mood만 있는 날로 생성(kind 없음 → 배지 없음, '이 달의 기록'엔 표시).
export function setDayNote(dateISO, patch = {}, userId = 1) {
  if (!dateISO || !/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) return null;
  const j = loadUserJSON(userId, FILE, {});
  const prev = j[dateISO] || { date: dateISO };
  const next = { ...prev, date: dateISO, updatedAt: Date.now() };
  if ('memo' in patch) { const m = String(patch.memo || '').trim().slice(0, 60); if (m) next.memo = m; else delete next.memo; }
  if ('mood' in patch) { const md = String(patch.mood || '').trim(); if (md) next.mood = md; else delete next.mood; }
  j[dateISO] = next;
  saveUserJSON(userId, FILE, j);
  return next;
}

// ★당번·벌당 기록 — 그날의 '역할'. 순번 근무(work/spare/off)와 별개 축이라 kind를 덮지 않고
//  duty 필드로 얹는다(memo/mood와 같은 비파괴 병합). 당번인 사람은 순번상 휴무로 잡히는데,
//  일지에 '휴무'로만 남으면 그날 7·13시간을 일한 사실이 사라진다.
//  duty가 빈 값이면 그날 역할을 지운다(배정 해제).
export function setDayDuty(dateISO, duty, userId = 1) {
  if (!dateISO || !/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) return null;
  const j = loadUserJSON(userId, FILE, {});
  const prev = j[dateISO] || { date: dateISO };
  const next = { ...prev, date: dateISO, updatedAt: Date.now() };
  const k = String((duty && duty.kind) || '').trim();
  if (k) next.duty = { kind: k, part: String((duty && duty.part) || '').replace(/[^123]/g, '') };
  else delete next.duty;
  j[dateISO] = next;
  saveUserJSON(userId, FILE, j);
  return next;
}

// ★수동 보정 — 사용자가 일지에서 그날 분류를 직접 지정(근무/스페어/휴무/휴가/순번 제외).
//  userKind:true 로 표식해 이후 자동 판독이 덮지 않게 한다(수동 우선). null 지정 시 자동으로 되돌림.
const MANUAL_KINDS = { work: 'work', spare: 'spare', off: 'off', vacation: 'off', sick: 'off', removed: 'off' };
export function setDayKind(dateISO, choice, userId = 1) {
  if (!dateISO || !/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) return null;
  const j = loadUserJSON(userId, FILE, {});
  const prev = j[dateISO] || { date: dateISO };
  // 자동으로 되돌리기(수동 표식 해제) — 다음 판독 때 다시 자동 분류됨.
  if (choice == null || choice === 'auto') {
    if (prev.userKind) { delete prev.userKind; prev.updatedAt = Date.now(); j[dateISO] = prev; saveUserJSON(userId, FILE, j); }
    return j[dateISO] || null;
  }
  if (!(choice in MANUAL_KINDS)) return prev;
  const kind = MANUAL_KINDS[choice];
  const next = {
    ...prev, date: dateISO, kind, userKind: true,
    offType: kind === 'off' ? (choice === 'vacation' ? 'vacation' : choice === 'sick' ? 'sick' : 'off') : null,
    excluded: choice === 'removed',
    offReason: choice === 'removed' ? 'removed' : undefined,
    updatedAt: Date.now(),
  };
  if (kind !== 'work') { next.teeTime = ''; next.course = ''; next.twoRounds = false; next.rounds = {}; }
  if (choice === 'removed') { next.myPosition = null; }
  j[dateISO] = next;
  saveUserJSON(userId, FILE, j);
  return next;
}

// ★기록 삭제 — 캘린더에서 잘못 넣은 날을 통째로 지움(일지에서 제거). 정산 dayParts는 서버에서 함께 클리어.
export function removeDay(dateISO, userId = 1) {
  if (!dateISO || !/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) return false;
  const j = loadUserJSON(userId, FILE, {});
  if (!(dateISO in j)) return false;
  delete j[dateISO];
  saveUserJSON(userId, FILE, j);
  return true;
}

// 빈 날만 채운다(전원 장부 yearwork.mjs — 가입 전 날들). 이미 근무·휴무가 적힌 날이면 아무것도 안 하고 false.
//  그날 메모·기분·당번은 그대로 둔다. src 는 '본인이 살아 있는 카드로 받은 기록이 아니라 배치표에서 옮겼다'는 표식.
export function fillDay(dateISO, entry, userId) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateISO)) || !entry || !userId) return false;
  const j = loadUserJSON(userId, FILE, {});
  const prev = j[dateISO];
  if (prev && (prev.kind || prev.userKind)) return false;
  j[dateISO] = { ...entry, ...(prev || {}), src: 'yearwork', updatedAt: Date.now() };
  saveUserJSON(userId, FILE, j);
  return true;
}

// 특정 날짜의 최종 기록(그날 결과) 조회 — 응원 문구가 '오늘 무근무' 등을 인식하는 근거.
export function getDay(dateISO, userId = 1) {
  if (!dateISO || !/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) return null;
  const j = loadUserJSON(userId, FILE, {});
  return withStamp(j[dateISO] || null, loadStamps(userId));
}

// 완료 도장(라운드 점검의 '근무 완료') — 그날 기록에 stampedAt를 얹어 내린다(저장은 안 한다).
//  ★근무를 마쳤는지는 workday.isWorkDone이 정한다. 도장이 찍혀 있으면 시간을 기다리지 않고 마친 날로 본다.
//   cartcheck.mjs가 이 파일을 import하므로 거꾸로 import하지 않고 파일을 직접 읽는다.
function loadStamps(userId) {
  const cc = loadUserJSON(userId, 'cartcheck.json', {}) || {};
  const out = {};
  for (const [d, r] of Object.entries(cc)) if (r && r.stampedAt) out[d] = r.stampedAt;
  return out;
}
function withStamp(day, stamps) {
  if (!day || !stamps[day.date]) return day;
  return { ...day, stampedAt: stamps[day.date] };
}

export function listJournal({ year, month } = {}, userId = 1) {
  const j = loadUserJSON(userId, FILE, {});
  const stamps = loadStamps(userId);
  return Object.values(j)
    .map((d) => withStamp(d, stamps))
    .filter((d) => {
      if (!year) return true;
      const [y, m] = String(d.date).split('-').map(Number);
      return y === year && (!month || m === month);
    })
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

export function summary({ year, month } = {}, userId = 1) {
  const days = listJournal({ year, month }, userId);
  const off = days.filter((d) => d.kind === 'off');
  return {
    work: days.filter((d) => d.kind === 'work').length,
    spare: days.filter((d) => d.kind === 'spare').length,
    off: off.filter((d) => !d.excluded && d.offType !== 'vacation' && d.offType !== 'sick' && d.offType !== 'board').length, // 순수 휴무
    boardOff: off.filter((d) => !d.excluded && d.offType === 'board').length,   // 배치 휴무(순번 밖) — 본인 휴무와 따로 센다
    vacation: off.filter((d) => !d.excluded && d.offType === 'vacation').length,
    sick: off.filter((d) => !d.excluded && d.offType === 'sick').length,
    removed: off.filter((d) => d.excluded).length,
    total: days.length,
  };
}
