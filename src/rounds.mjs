// 회원 대시보드 '라운드' 조립 — 앱(GET /api/today)과 관리자 모니터(GET /api/user-dash)의 단일 진실원.
//  두 곳이 같은 today1/2/3.json을 읽지만 라운드 조립을 각각 따로 구현해 화면이 갈라지던 문제(관리자 모니터가
//  회원이 실제로 보는 걸 못 드러냄)를 없애기 위해, '대표부 해석 + 라운드 배열'을 여기서 한 번만 계산한다.
//  ★출력/필터는 server.mjs GET /api/today(리팩터 전) 로직과 100% 동일 — 앱 회귀 0.
import { loadToday } from './today.mjs';
import { commuteInfo } from './judge.mjs';
import { dayPlanFor, planCommute } from './dayplan.mjs';
import * as worklog from './worklog.mjs';
import { getProfile } from './users.mjs';

const WORK = ['assigned', 'work', 'your_turn'];
const SPARE = ['spare', 'waiting', 'near'];

// ══ 홈이 보는 날과 대표 부 — 한 가지 규칙(12/14) ══════════════════════════════════════════════
//  예전엔 '3부 카드 먼저, 없거나 낡으면 1·2부, 단 이럴 땐…' 식으로 덧댄 규칙이었다. 겨울 합침·단부제·대바처럼
//  새 날이 생길 때마다 구멍이 났고(12/14: 3부 카드가 오늘 '모름'에 멈춰 내일 2부 스페어 카드를 못 봄),
//  회원이 먼저 발견해야 알았다. 이제 부를 가리지 않는 한 규칙이다:
//   1) 볼 날 = 내 카드들(1·2·3부) 가운데 무언가를 말하는(근무·순번 있는 스페어·휴무) 카드의 가장 뒷날.
//      지난 날 카드는 후보가 아니다. '모름'(배치표 전·대바로 빠짐) 카드는 날을 끌고 가지 못한다.
//   2) 그날의 대표 = 소속 부 카드가 그날 말하는 게 있으면 소속 부, 없으면 그날 가장 확실한 부(근무 > 스페어 > 휴무 > 부 번호).
//   3) 아무 카드도 말하는 게 없으면 소속 부 카드 그대로(오늘 '배치표 전'이거나, 지난 것이면 낡음 안내).
//  ★저녁에 내일 배치표가 오면 홈이 내일로 넘어간다 — 3부만 있던 시절 카드가 내일 것으로 덮이던 것과 같다. 이제 부와 무관하게.
export function homePartOf(uid) {
  try { const p = getProfile(uid); if (p && ['1', '2', '3'].includes(String(p.part))) return String(p.part); } catch { /* 모름 */ }
  return '3';
}
const rankOf = (s) => (WORK.includes(s?.status) ? 0
  : (SPARE.includes(s?.status) && Number(s?.myPosition) > 0) ? 1
    : s?.status === 'off' ? 2 : 3);
// 순수 함수 — cards: [{ part:'1'|'2'|'3', s: 카드 }] (없는 부는 빼고). 저장소를 읽지 않아 시험할 수 있다(tools/homeviewtest.mjs).
export function pickHomeView(cards, home, todayISO) {
  const all = (cards || []).filter((c) => c && c.s).map((c) => {
    const iso = worklog.labelToISO(c.s.date) || null;
    return { part: String(c.part), s: c.s, iso, day: iso || todayISO, rank: rankOf(c.s) };
  });
  const said = all.filter((c) => c.day >= todayISO && c.rank < 3);
  if (!said.length) {
    const h = all.find((c) => c.part === home) || null;
    return { base: h ? h.s : null, primaryPart: home, tISO: h ? h.iso : null,
      t3Usable: !!h && h.day >= todayISO, stale: !!(h && h.day < todayISO), why: h ? 'home-only' : 'none' };
  }
  const D = said.reduce((m, c) => (c.day > m ? c.day : m), '');
  const same = said.filter((c) => c.day === D);
  const mine = same.find((c) => c.part === home);
  const pick = mine || same.slice().sort((a, b) => a.rank - b.rank || Number(a.part) - Number(b.part))[0];
  return { base: pick.s, primaryPart: pick.part, tISO: pick.iso, t3Usable: true, stale: false, why: mine ? 'home' : 'other' };
}
export function resolvePrimary({ uid, minorPartOn = true, todayISO }) {
  const home = homePartOf(uid);
  const cards = [];
  for (const pp of ['1', '2', '3']) {
    if (pp !== home && !minorPartOn) continue;
    const s = loadToday(uid, pp);
    if (s) cards.push({ part: pp, s });
  }
  return pickHomeView(cards, home, todayISO);
}

// 같은 날 1·2·3부 활성 라운드 배열(카드 스택·조합 요약용). 근무는 항상, 스페어는 순번 있을 때만.
//  ★server.mjs GET /api/today 556~590행의 루프를 그대로 이관 — 필터·필드 100% 동일.
export function buildMemberRounds({ uid, primaryPart, base, minorPartOn, tISO, todayISO, commuteMin }) {
  const rounds = [];
  if (!base) return rounds;
  const primaryOff = base.status === 'off';   // 대표(3부) 휴무면 다른 부 유령 라운드 억제(조출 예외)
  for (const pp of ['1', '2', '3']) {
    const tp = (pp === primaryPart) ? base : loadToday(uid, pp);
    const isChulgn = pp === '1' && tp && tp.assign === 'chulgn' && WORK.includes(tp.status);
    if (pp !== '3' && !minorPartOn && !isChulgn) continue;                 // 섀도: 1·2부 숨김(조출 예외)
    if (pp !== primaryPart && primaryOff && !isChulgn) continue;           // 휴무=휴무
    if (!tp) continue;
    const isWork = WORK.includes(tp.status);
    const isSpare = SPARE.includes(tp.status);
    const hasPos = Number(tp.myPosition) > 0;
    if (!isWork && !(isSpare && hasPos)) continue;
    // (예전: 대표가 아닌 부의 근무는 티오프가 잡혀야만 보였다 — 대표 부는 미정이어도 보이는데. 12/9 모든 부 같게: '티오프 미정'으로 보인다.)
    const tpISO = worklog.labelToISO(tp.date);
    const sameDay = !tpISO || tpISO === tISO || (!tISO && tpISO >= todayISO);
    if (!sameDay) continue;
    // ★샷건처럼 그날 그 부만 시간표가 다른 날 — 티오프 역산 대신 고정 시간표를 쓴다(dayplan.mjs).
    //  배치표의 티오프 칸이 '근무 인원을 줄세운 것'뿐인 날이 있어, 그대로 두면 앱이 틀린 출발 시각을 단언한다.
    const plan = dayPlanFor(tpISO || tISO || todayISO, pp);
    const pc = (isWork && plan) ? planCommute(plan, commuteMin) : null;
    rounds.push({
      part: pp, kind: isWork ? 'work' : 'spare', status: tp.status,
      teeTime: pc ? pc.tee : (tp.teeTime || ''), course: pc ? '' : (tp.course || ''), myPosition: tp.myPosition || null,
      cutLine: tp.cutLine || null, cutoffName: tp.cutoffName || null,
      assign: pp === '1' ? (tp.assign || null) : null,
      commute: pc || ((isWork && tp.teeTime) ? commuteInfo(tp.teeTime, commuteMin, tpISO || tISO || todayISO) : null),
      dayPlan: plan ? { kind: plan.kind, note: plan.note || '', arrive: plan.arrive, standby: plan.standby, tee: plan.tee } : null,
      roster3: Array.isArray(tp.roster3) ? tp.roster3 : null,
      teeGrid: Array.isArray(tp.teeGrid) ? tp.teeGrid : null,
      date: tp.date || base.date,
    });
  }
  return rounds;
}

// 1·2부 대시보드 노출 — 늘 켬(12/9). 예전 MINOR_PART_PUSH 스위치(1·2부 시험운영)는 없앴다: 부를 가려 숨기는 스위치는
//  '모든 부 같은 수준' 원칙에 어긋나고, 이미 켜져 있었으므로 화면은 그대로다. 호출부 모양은 남겨 둔다.
export function minorPartActive() {
  return true;
}
