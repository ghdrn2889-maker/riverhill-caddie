// 홈이 보는 날·대표 부 한 규칙(rounds.mjs pickHomeView) + 홈 화면 대조(memberaudit.mjs auditHome) 시험.
//   node tools/homeviewtest.mjs            (서버에서: 저장소를 읽지 않는 순수 함수만 부른다)
//   HV_ROUNDS=… HV_AUDIT=… 로 다른 파일을 시험할 수 있다.
const R = await import(process.env.HV_ROUNDS || new URL('../src/rounds.mjs', import.meta.url).href);
const A = await import(process.env.HV_AUDIT || new URL('../src/memberaudit.mjs', import.meta.url).href);
const { pickHomeView } = R;
const { auditHome } = A;

const T = '2026-12-14';
const d = (iso) => { const [y, m, dd] = iso.split('-'); return `${y}년 ${m}월 ${dd}일`; };
const card = (iso, status, extra = {}) => ({ date: iso ? d(iso) : '', status, myPosition: null, ...extra });
let pass = 0, fail = 0;
function check(name, got, want) {
  const bad = Object.keys(want).filter((k) => JSON.stringify(got[k]) !== JSON.stringify(want[k]));
  if (bad.length) { fail++; console.log(`✗ ${name}\n   기대 ${JSON.stringify(want)}\n   실제 ${JSON.stringify(Object.fromEntries(Object.keys(want).map((k) => [k, got[k]])))}`); }
  else { pass++; console.log(`✓ ${name}`); }
}
const view = (cards, home = '3') => {
  const v = pickHomeView(Object.entries(cards).map(([part, s]) => ({ part, s })), home, T);
  return { part: v.primaryPart, iso: v.tISO, status: v.base ? v.base.status : null, stale: v.stale };
};

check('12/14 실제 고장: 3부 오늘 모름(대바로 빠짐) + 2부 내일 스페어 → 내일 2부',
  view({ 3: card('2026-12-14', 'unknown', { _swappedOut: true }), 2: card('2026-12-15', 'spare', { myPosition: 38 }) }),
  { part: '2', iso: '2026-12-15', status: 'spare', stale: false });
check('연승준·홍준표: 3부 오늘 휴무 + 2부 내일 스페어 → 내일 2부',
  view({ 3: card('2026-12-14', 'off'), 2: card('2026-12-15', 'spare', { myPosition: 42 }) }),
  { part: '2', iso: '2026-12-15', status: 'spare' });
check('3부만 오늘 근무 → 오늘 3부', view({ 3: card('2026-12-14', 'assigned', { myPosition: 6 }) }), { part: '3', iso: '2026-12-14', status: 'assigned' });
check('오늘 2부 근무 + 3부 스페어 → 소속 3부(2부는 라운드로 함께 뜸)',
  view({ 3: card('2026-12-14', 'spare', { myPosition: 30 }), 2: card('2026-12-14', 'assigned', { myPosition: 5 }) }), { part: '3', iso: '2026-12-14' });
check('단부제·대바 날: 3부 오늘 모름 + 2부 오늘 스페어 → 오늘 2부(빈 3부 카드 대신)',
  view({ 3: card('2026-12-14', 'unknown', { _swappedOut: true }), 2: card('2026-12-14', 'spare', { myPosition: 29 }) }), { part: '2', iso: '2026-12-14', status: 'spare' });
check('소속 카드가 지난 것뿐 → 낡음 안내', view({ 3: card('2026-12-13', 'spare', { myPosition: 3 }) }), { part: '3', iso: '2026-12-13', stale: true });
check('소속 카드 지난 것 + 2부 오늘 근무 → 오늘 2부', view({ 3: card('2026-12-13', 'spare', { myPosition: 3 }), 2: card('2026-12-14', 'work', { myPosition: 4 }) }), { part: '2', iso: '2026-12-14', stale: false });
check('카드가 하나도 없음 → 비어 있음', view({}), { part: '3', iso: null, status: null, stale: false });
check('내일 소속 부 휴무(근태) + 2부 내일 스페어 → 휴무가 이긴다',
  view({ 3: card('2026-12-15', 'off', { offType: 'vacation' }), 2: card('2026-12-15', 'spare', { myPosition: 40 }) }), { part: '3', iso: '2026-12-15', status: 'off' });
check('오늘 배치표 전(모름)뿐 → 오늘 소속 부, 낡음 아님', view({ 3: card('2026-12-14', 'unknown') }), { part: '3', iso: '2026-12-14', status: 'unknown', stale: false });
check('소속이 2부인 회원: 2부 내일 휴무만 → 내일 2부 휴무(예전엔 빈 화면)', view({ 2: card('2026-12-15', 'off') }, '2'), { part: '2', iso: '2026-12-15', status: 'off' });
check('오늘 3부 근무 + 내일 2부 배치표 → 내일로 넘어간다(3부만 있던 시절과 같음)',
  view({ 3: card('2026-12-14', 'assigned', { myPosition: 6 }), 2: card('2026-12-15', 'spare', { myPosition: 30 }) }), { part: '2', iso: '2026-12-15' });
check('뒷날 카드가 모름이면 날을 끌고 가지 못한다',
  view({ 3: card('2026-12-14', 'spare', { myPosition: 30 }), 2: card('2026-12-15', 'unknown') }), { part: '3', iso: '2026-12-14' });
check('소속 부 없는 날 다른 두 부: 1부 근무 > 2부 스페어',
  view({ 1: card('2026-12-15', 'assigned', { myPosition: 2 }), 2: card('2026-12-15', 'spare', { myPosition: 33 }) }), { part: '1', iso: '2026-12-15' });
check('순번 없는 스페어는 날을 끌고 가지 못한다',
  view({ 3: card('2026-12-14', 'spare', { myPosition: 8 }), 2: card('2026-12-15', 'spare') }), { part: '3', iso: '2026-12-14' });
check('날짜 없는 카드는 오늘로 본다', view({ 3: card('', 'work', { myPosition: 1 }) }), { part: '3', iso: null, stale: false });

// ── 홈 화면 대조 ──
const boards = [{ part: '2', iso: '2026-12-15', roster: ['홍아름', '윤형수(김홍구)', '이수련'], crewDuty: { 박수현: '휴가' } },
  { part: '1', iso: '2026-12-15', roster: ['김주희(찾근)'] }];
const members = [{ id: 1, name: '김홍구' }, { id: 2, name: '이수련' }, { id: 3, name: '박수현' }, { id: 4, name: '연승준' }, { id: 5, name: '김주희' }];
const views = { 1: { tISO: '2026-12-14', primaryPart: '3', base: { status: 'unknown' } }, 2: { tISO: '2026-12-15', primaryPart: '2', base: { status: 'spare' } },
  3: { tISO: null, primaryPart: '3', base: null }, 4: { tISO: '2026-12-14', primaryPart: '3', base: { status: 'off' } }, 5: { tISO: '2026-12-15', primaryPart: '1', base: { status: 'work' } } };
const hits = auditHome(boards, members, (id) => views[id]).map((x) => x.name).sort();
check('대조: 괄호 속 대바 이름(김홍구)·근태 휴가(박수현)는 잡고, 맞게 보는 회원·배치표에 없는 회원은 넘긴다',
  { hits }, { hits: ['김홍구', '박수현'] });
const sig1 = auditHome(boards, members, (id) => views[id])[0].sig;
const sig2 = auditHome(boards, members, (id) => views[id])[0].sig;
check('대조: 같은 어긋남은 같은 표식(두 번 연속 보일 때만 알림)', { same: sig1 === sig2 }, { same: true });

// ── 이름 오독 대조 ──
const { auditNames, auditPhones } = A;
const OFF = ['홍준표', '홍아름', '이수련', '김태리', '김태민', '서동명', '서동환', '김홍구', '박수현'];
const nb = [{ part: '2', iso: '2026-12-15', roster: ['홍준포', '홍아름', '준표', '서동명'], crewDuty: {} },
  { part: '1', iso: '2026-12-15', roster: ['김태리', '이수련', '이수련'], crewDuty: { 박수헌: '휴무' } }];
const nm = [{ id: 1, name: '홍준표' }, { id: 2, name: '서동환' }, { id: 3, name: '김태민' }, { id: 4, name: '이수련' }, { id: 5, name: '박수현' }, { id: 6, name: '김홍구' }];
const nh = auditNames(nb, nm, { official: OFF, retired: ['김태리'] });
check('이름: 정본에 없는 비슷한 이름(홍준포)·나간 사람 이름(김태리→김태민)·근태칸(박수헌)은 잡는다',
  { names: nh.map((x) => x.name).sort() }, { names: ['김태민', '박수현', '홍준표'] });
check('이름: 실존 이름끼리 한 글자 차이(서동명/서동환)·멀쩡히 있는 회원·비슷한 이름 없는 회원은 넘긴다',
  { has: nh.some((x) => ['서동환', '이수련', '김홍구'].includes(x.name)) }, { has: false });
check('이름: 성만 빠진 이름(준표)도 후보', { ok: auditNames([{ part: '2', iso: '2026-12-15', roster: ['준표'] }], [{ id: 1, name: '홍준표' }], { official: OFF }).length }, { ok: 1 });

// ── 폰 화면 대조 ──
const now = Date.parse('2026-12-14T18:00:00+09:00');
const pv = { 1: { tISO: '2026-12-15', base: { status: 'spare' }, stale: false }, 2: { tISO: '2026-12-15', base: { status: 'spare' }, stale: false },
  3: { tISO: null, base: null, stale: false }, 4: { tISO: '2026-12-15', base: { status: 'work' }, stale: false }, 5: { tISO: '2026-12-15', base: { status: 'work' } }, 6: { tISO: '2026-12-15', base: { status: 'work' } } };
const phones = new Map([
  [1, { at: now - 20000, build: 'B2', shown: { kind: 'card', iso: '2026-12-15', status: 'spare' } }],          // 맞음
  [2, { at: now - 20000, build: 'B2', shown: { kind: 'card', iso: '2026-12-14', status: 'unknown', title: '대기중' } }],   // 폰이 옛 날을 그림
  [3, { at: now - 20000, build: 'B2', shown: { kind: 'empty' } }],                                             // 둘 다 빈 화면 — 맞음
  [4, { at: now - 20000, build: 'B1', shown: { kind: 'card', iso: '2026-12-14', status: 'work' } }],            // 옛 앱
  [5, { at: now - 10 * 60000, build: 'B2', shown: { kind: 'empty' } }],                                       // 10분 전 — 꺼 둔 폰, 안 봄
  [6, { at: now - 20000, build: 'B2', shown: { kind: 'duty' } }],                                             // 당번 화면 — 안 봄
]);
const ph = auditPhones(phones, nm, { build: 'B2', buildSince: now - 60 * 60000, now, viewOf: (id) => pv[id] });
check('폰: 옛 날을 그린 폰(서동환)·옛 앱(이수련)만 잡고, 맞는 폰·꺼 둔 폰·당번 화면은 넘긴다',
  { got: ph.map((x) => `${x.part}:${x.name}`).sort() }, { got: ['앱:이수련', '폰:서동환'] });
const ph2 = auditPhones(phones, nm, { build: 'B2', buildSince: now - 5 * 60000, now, viewOf: (id) => pv[id] });
check('폰: 새 판본 나온 지 15분 안이면 옛 앱은 아직 안 잡는다(다시 볼 때 스스로 새로 연다)',
  { got: ph2.map((x) => x.part).sort() }, { got: ['폰'] });

console.log(`\n${pass}개 통과 · ${fail}개 실패`);
process.exit(fail ? 1 : 0);
