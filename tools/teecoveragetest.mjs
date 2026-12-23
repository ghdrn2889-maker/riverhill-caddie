// 티오프가 조용히 비는 길을 막았는가 — 2026-08-26 사고에서 나온 검사들.
//
//  그날 일어난 일: 3부 수정배치표를 판독기가 14칸·컷14로 정확히 읽었다. 그런데 어제 본배치표(컷 9)를
//   검수에서 고쳐둔 티오프 9칸이 그 위를 통째로 덮어써 10~14번이 빈칸이 됐다. 그 빈칸이 그대로
//   "근무 예정이에요. 티오프가 매칭되면 확정 알림 드릴게요"로 도대영·홍준표에게 세 번 나갔고,
//   사람이 손으로 채울 때까지 시스템은 스스로 회복하지 못했다.
//
//  그리고 검사 셋이 있었는데 셋 다 침묵했다. 각자 다른 이유로 같은 것을 못 봤다:
//   ① teeGaps      — 칸이 있나만 보고 시각이 들어왔나는 안 봤다.
//   ② auditTeeGrid — 구멍이 4개 이상이면 '그건 못 읽은 것'이라며 일부러 넘어갔다.
//   ③ grid_short   — '가장 큰 순번'만 보고 가운데가 비었는지는 안 봤다.
//   ④ 교정소급     — 표를 갈아끼우고도 아무도 다시 안 셌다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { teeGaps } from '../src/boardreader.mjs';
import { auditTeeGrid } from '../src/judge.mjs';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SRV = fs.readFileSync(path.join(ROOT, 'src', 'server.mjs'), 'utf8');
const BRD = fs.readFileSync(path.join(ROOT, 'src', 'boardreader.mjs'), 'utf8');

let pass = 0, fail = 0;
const ok = (c, what, why = '') => { if (c) { pass++; console.log('  ok  ' + what); } else { fail++; console.log('  X   ' + what + (why ? ' — ' + why : '')); } };
const eq = (a, b, what, why = '') => ok(JSON.stringify(a) === JSON.stringify(b), `${what} (${JSON.stringify(a)})`, why || `기대 ${JSON.stringify(b)}`);

const grid = (spec) => spec.map(([pos, time, course]) => ({ pos, time, course }));

console.log('\n── ① 칸이 있는 것과 시각을 읽은 것은 다른 말이다 ──');
{
  const full = grid([[1, '16:25', 'OUT'], [2, '16:32', 'OUT'], [3, '16:32', 'IN'], [4, '16:39', 'OUT']]);
  eq(teeGaps(full, 4), [], '다 찬 표는 구멍 없음');
  eq(teeGaps(full, 6), [5, 6], '근무선이 표보다 길면 그 뒤가 구멍');

  // ★핵심: 순번은 있는데 시각이 빈 칸. 옛 teeGaps는 이걸 '있다'로 세어 구멍이 없다고 답했다.
  const hollow = grid([[1, '16:25', 'OUT'], [2, '', 'OUT'], [3, '16:32', 'IN'], [4, '18:0', 'OUT']]);
  eq(teeGaps(hollow, 4), [2, 4], '시각이 비었거나 깨진 칸은 구멍으로 센다',
    '순번만 세면 회원에게 줄 티오프가 없는 칸도 채워진 것처럼 보인다');
  eq(teeGaps(null, 4), [1, 2, 3, 4], '표가 아예 없으면 전부 구멍');
  eq(teeGaps(full, 0), [], '근무선을 모르면 판정하지 않는다(지어낸 구멍 금지)');
}

console.log('\n── ② 구멍이 크면 더 위험하다 ──');
{
  // 2026-08-26 실측 모양: 근무선 14, 티오프는 9번까지만.
  const short = grid([[1, '16:25', 'OUT'], [2, '16:32', 'OUT'], [3, '16:32', 'IN'], [4, '16:39', 'OUT'],
    [5, '16:39', 'IN'], [6, '17:00', 'OUT'], [7, '17:00', 'IN'], [8, '17:21', 'OUT'], [9, '17:35', 'OUT'],
    [13, '18:31', 'IN'], [14, '18:38', 'OUT']]);
  const v = { teeGrid: short, cutoffPosition: 14 };
  const flaw = auditTeeGrid(v);
  ok(!!flaw && Array.isArray(flaw.holes), '근무선 14에 10~12번이 비면 흠으로 잡는다',
    '옛 코드는 구멍 4개 이상이면 일부러 넘어갔다 — 8/26에 5개라 그냥 통과했다');
  eq(flaw && flaw.holes, [10, 11, 12], '빈 순번을 그대로 짚는다');
  ok(/티오프가 없습니다/.test((flaw && flaw.text) || ''), '사람이 읽을 문장으로 남긴다');
  ok(!/undefined/.test((flaw && flaw.text) || ''), '문장에 undefined가 새지 않는다');

  // 구멍이 아주 많아도 문장이 터지지 않아야 한다(표시는 줄이되 판정은 그대로).
  const bare = grid([[1, '16:25', 'OUT'], [2, '16:32', 'OUT'], [3, '16:32', 'IN'], [30, '18:38', 'OUT']]);
  const f2 = auditTeeGrid({ teeGrid: bare, cutoffPosition: 30 });
  ok(!!f2 && f2.holes.length === 26, '구멍 26개도 전부 센다');
  ok((f2.text.match(/·/g) || []).length <= 8 && /외 \d+자리/.test(f2.text), '문장은 앞 8개만 보이고 나머지는 개수로');
}

console.log('\n── ③ 판독 채택은 최대 순번이 아니라 실제로 찬 칸으로 판정한다 ──');
{
  const i = BRD.indexOf('const _adoptGaps = teeGaps(h.tees || [], cut);');
  ok(i > 0, '★채택 직후 구멍 검사가 teeGaps를 쓴다', 'gridMax만 보면 1~9번과 14번만 읽어도 14≥14라 통과한다');
  ok(i > 0 && /if \(_adoptGaps\.length\) \{/.test(BRD.slice(i, i + 400)), '구멍이 하나라도 있으면 이상으로 남긴다');
  ok(!/if \(cut > 0 && gridMax < cut\) \{/.test(BRD), '옛 최대순번 판정은 남아 있지 않다');
}

console.log('\n── ④ 교정은 덜 읽은 판독만 구제한다 ──');
{
  // 서버는 띄우지 않고 실제 교정 함수에 메모리 저장소와 알림 대역을 넣는다.
  const start = SRV.indexOf('function carryCorrection(');
  const body = SRV.slice(start, SRV.indexOf('\n}', start) + 2);
  const issues = [], logs = [];
  const corrected = { adminCorrected: true, targetISO: 'D', partArticleId: '101', roster: [], teeGrid: [] };
  const apply = Function('readPart', 'worklog', 'isAuthoritativeBoard', 'teeGaps', 'raiseBoardIssue', 'console',
    body + '\nreturn carryCorrection;')(() => corrected, { labelToISO: x => x }, () => true,
    teeGaps, x => issues.push(x), { log: s => logs.push(s), warn: () => {} });
  const grid = n => Array.from({ length: n }, (_, i) => ({ pos: i + 1, time: '10:00', course: 'OUT' }));
  const make = n => ({ dateLabel: 'D', part3Roster: grid(n).map(x => 'P' + x.pos), teeGrid: grid(n), cutoffPosition: n });
  const run = v => apply(v, { id: '101' }, '2');
  const newer = make(14);
  corrected.roster = make(9).part3Roster;
  corrected.teeGrid = grid(9);
  ok(run(newer), '같은 날 같은 글 교정본을 검토한다');
  ok(newer.teeGrid.length === 14, '짧은 교정 티오프가 새 판독을 덮지 않는다');
  ok(logs.some(x => x.includes('티오프는 안 덮음')), '덮지 않은 이유를 기록한다');
  ok(newer.part3Roster.length === 14, '짧은 명단은 새 판독을 덮지 않는다');
  corrected.roster[0] = 'A(B)';
  const same = make(9);
  run(same);
  ok(same.part3Roster[0] === 'A(B)' && same.part3Roster !== corrected.roster, '같은 길이의 대바 교정을 사본으로 유지한다');
  const later = { ...make(8), dateLabel: 'D2' };
  ok(!run(later) && later.teeGrid.length === 8, '다른 날의 교정본으로 덮지 않는다');
  ok(!issues.length, '정상 표에서 구멍 경고를 보내지 않는다');
  const short = make(8);
  corrected.teeGrid.splice(3, 1);
  run(short);
  ok(short.teeGrid.at(-1).pos === 9 && issues[0]?.miss.join(',') === '4', '교정소급 뒤 중간에 빠진 4번을 다시 센다');
  ok(issues.length === 1 && issues[0]?.kind === 'grid_short' && issues[0]?.part === 2, '해당 부 관리자 경고를 한 건 만든다');
  ok(issues[0]?.articleId === '101', '알림에 글 번호를 포함한다');
  ok(/import \{[^}]*\bteeGaps\b[^}]*\} from '\.\/boardreader\.mjs'/.test(SRV), '서버가 teeGaps를 실제로 들여온다');
}

console.log(`\n${fail ? 'X' : 'ok'}  ${pass}개 통과${fail ? ` · ${fail}개 실패` : ''}\n`);
process.exit(fail ? 1 : 0);
