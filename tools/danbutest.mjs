// 단부제 배치표 — 부가 하나뿐인 하루치 배치표(12/14 첫 실물)를 알아보고 몇 부로 볼지 정하는가.
//  · 판정: 근무표(청록 띠)가 함께 실린 그림인데 부 띠가 하나 → 단부제. 한 부만 잘라 올린 수정본은 근무표가 없다.
//  · 몇 부: 띠 색(단부제 띠는 1부와 같은 분홍)이 아니라 티오프 시각으로.
import { isDanbuLayout, danbuPartOf } from '../src/boardreader.mjs';
import { stateOf } from '../src/rollcall.mjs';
import { countedFrom } from '../src/headcount.mjs';

let pass = 0, fail = 0;
const ok = (c, what) => { if (c) { pass++; console.log('  ok  ' + what); } else { fail++; console.log('  X   ' + what); } };

console.log('\n── 단부제 판정 ──');
ok(isDanbuLayout({ parts: [{ part: 1, x0: 0, x1: 0.42 }], crew: { x0: 0.42, x1: 1 } }), '부 띠 하나 + 근무표 = 단부제');
ok(!isDanbuLayout({ parts: [{ part: 2, x0: 0, x1: 1 }], crew: null }), '부 띠 하나뿐(근무표 없음) = 한 부 수정본');
ok(!isDanbuLayout({ parts: [{ part: 1, x0: 0, x1: 0.3 }, { part: 2, x0: 0.3, x1: 0.62 }], crew: { x0: 0.64, x1: 1 } }), '부 띠 둘 + 근무표 = 평소 본배치표');
ok(!isDanbuLayout({ parts: [], crew: null }), '띠 없음(카톡 조각) = 아님');

console.log('\n── 몇 부로 볼까(티오프 시각) ──');
const t1214 = ['10:13', '10:13', '10:20', '10:20', '10:27', '10:41', '10:48', '11:02', '11:02', '11:09', '11:09', '11:16', '11:30', '11:58', '12:05', '12:33', '12:33']
  .map((time, i) => ({ pos: i + 1, time, course: i % 2 ? 'IN' : 'OUT' }));
ok(danbuPartOf(t1214, '1') === '2', '12/14 실물(10:13~12:33) → 2부');
ok(danbuPartOf([{ time: '06:30' }, { time: '07:01' }], '1') === '1', '아침 시각 → 1부');
ok(danbuPartOf([{ time: '16:32' }, { time: '17:03' }], '1') === '3', '저녁 시각 → 3부');
ok(danbuPartOf([], '1') === '1', '시각을 못 읽으면 띠 색 그대로');

console.log('\n── 순번 밖(배치 휴무)은 가용으로 센다 ──');
const st = stateOf('김홍구', {}, '순번밖');
ok(st.state === '배치휴무', "근무칸 '순번밖' → 배치휴무(설명 안 됨 아님)");
ok(stateOf('누구', {}, '휴무').state === '불가용', '본인 휴무는 그대로 불가용');
const c = countedFrom({ rows: [{ state: '근무' }, { state: '스페어' }, { state: '배치휴무' }, { state: '불가용', why: '휴무' }] });
ok(c.available === 3 && c.placed === 4, '배치휴무는 가용·설명에 들어간다');

console.log(`\n${fail ? 'X' : 'OK'}  ${pass}건 통과 · ${fail}건 실패`);
process.exit(fail ? 1 : 0);
