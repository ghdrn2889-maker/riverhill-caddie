// 휴장 말 읽기 시험 — 파일은 안 건드린다: node tools/closuretest.mjs
import { detectClosure } from '../src/closure.mjs';
let bad = 0; const ok = (n, c) => { if (!c) { bad++; console.log('FAIL', n); } else console.log('ok', n); };
const NOTICE = `근무 일수가 줄어 다들 걱정이 많으실 텐데, 날씨가 풀리고 영업이 정상으로 돌아오면 바로 안내드리겠습니다.
■ 축소 운영
기간: 12월 28일(월) ~ 1월 28일(목) 월요일 ~ 목요일: 휴장 금요일, 토요일, 일요일: 영업 캐디 근무도 금요일, 토요일, 일요일에만 운영합니다. 예) 12월 28일(월) ~ 12월 31일(목): 휴장 1월 1일(금) ~ 1월 3일(일): 영업`;
for (const posted of ['2026-12-24', '2027-01-05']) {
  const r = detectClosure(NOTICE, { postedISO: posted }), shut = [...new Set(r.filter((x) => !x.open).map((x) => x.iso))], open = [...new Set(r.filter((x) => x.open).map((x) => x.iso))];
  ok(posted + ' 휴장 20일·영업 12일', shut.length === 20 && open.length === 12);
  ok(posted + ' 첫날·끝날', shut[0] === '2026-12-28' && shut.at(-1) === '2027-01-28' && open[0] === '2027-01-01' && open.at(-1) === '2027-01-24');
  ok(posted + ' 세 부 모두', r.length === 96);
}
const one = (t, o = {}) => detectClosure(t, { postedISO: '2026-12-24', ...o });
ok('범위만', new Set(one('12월 28일 ~ 12월 31일 휴장입니다').map((x) => x.iso)).size === 4);
ok('3부 휴장', JSON.stringify(one('3부휴장입니다')) === JSON.stringify([{ part: '3', iso: '2026-12-24', open: false }]));
ok('내일 1,2부 휴장', one('내일 1,2부 휴장입니다').every((x) => x.iso === '2026-12-25') && one('내일 1,2부 휴장입니다').length === 2);
ok('정기 안내는 거름', one('매주 월요일 휴장입니다').length === 0);
ok('묻는 말은 거름', one('12월 28일 ~ 12월 31일 휴장이래?').length === 0);
ok('취소는 닫지 않음', one('12월 28일 ~ 12월 31일 휴장 취소').every((x) => x.open));
console.log(bad ? `${bad}건 실패` : '모두 통과'); process.exit(bad ? 1 : 0);
