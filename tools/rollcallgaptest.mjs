// 전원 대조 헛경보 시험 — 12/14: 대바 칸을 주인으로만 세고(우정민·김홍구·박수현 빠짐) 근무칸 '동반'·'喪中'을 버려
//  (김기선·이경진·조민주·최인아) '배치표 인원 7명을 못 찾았다'가 관리자에게 갔다.
//  실제 data/ 를 안 건드리게 src 사본을 임시 폴더에 두고 돈다.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rcall-'));
fs.cpSync(path.join(ROOT, 'src'), path.join(tmp, 'src'), { recursive: true });
fs.cpSync(path.join(ROOT, 'package.json'), path.join(tmp, 'package.json'));
fs.mkdirSync(path.join(tmp, 'data'));
fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(tmp, 'node_modules'), 'junction');
const imp = (f) => import(pathToFileURL(path.join(tmp, 'src', f)).href);
const { seatCell, buildRollCall, recordRollCall } = await imp('rollcall.mjs');
const { scoreHeadcount } = await imp('headcount.mjs');

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ok', m); } else { fail++; console.log('  FAIL', m); } };

console.log('① 대바 칸 풀기');
ok(seatCell('우겸조(우정민)').cell === '우정민' && seatCell('우겸조(우정민)').owner === '우겸조', "'우겸조(우정민)' → 우정민 자리, 우겸조 넘김");
ok(seatCell('김수안(찾근)').cell === '김수안(찾근)' && !seatCell('김수안(찾근)').owner, "'김수안(찾근)'은 대바 아님 — 그대로");
ok(seatCell('조하빈(54)(정진영)').cell === '정진영(54)', "'조하빈(54)(정진영)' → 정진영(54)");
ok(seatCell('정용호').cell === '정용호', '맨이름 그대로');

// 12/14 실물 축소판: 순번 6칸(대바 3), 컷 3. 근무표 9명.
const roster = ['김수안(찾근)', '우겸조(우정민)', '윤형수(김홍구)', '송민지', '박선하(박수현)', '정용호'];
const names = ['김수안', '우겸조', '우정민', '윤형수', '김홍구', '송민지', '박선하', '박수현', '정용호', '이경진', '김기선', '전형준', '연승준'];
const duty = { 김수안: '찾근', 전형준: '휴무', 우겸조: '순번밖', 윤형수: '순번밖', 박선하: '순번밖', 연승준: '순번밖' };
const crewAll = { 김수안: '찾근', 우겸조: '', 우정민: '', 윤형수: '', 김홍구: '', 송민지: '', 박선하: '', 박수현: '', 정용호: '', 이경진: '동반', 김기선: '喪中', 전형준: '휴무', 연승준: '' };
const board = () => {
  const gave = new Set(); const r = roster.map((c) => { const x = seatCell(c); if (x.owner) gave.add(x.owner); return x.cell; });
  return { parts: { 2: { roster: r, cut: 3 } }, duty: { ...duty }, dateLabel: '2027년 1월 11일', gaveAway: [...gave] };
};

console.log('② 단부제 날(넘긴 사람은 순번밖 표시)');
const rc = recordRollCall(board(), { total: 13, available: 10, excluded: 3 }, crewAll);
const st = Object.fromEntries(rc.rows.filter((r) => names.includes(r.name)).map((r) => [r.name, r.state]));
ok(st.우정민 === '근무' && st.김홍구 === '근무' && st.박수현 === '스페어', `대바로 들어온 사람은 그 칸 상태(우정민 ${st.우정민}·김홍구 ${st.김홍구}·박수현 ${st.박수현})`);
ok(st.우겸조 === '배치휴무', `넘긴 사람 = 배치휴무(${st.우겸조})`);
ok(st.이경진 === '역할' && st.김기선 === '역할', `동반·喪中 = 역할(${st.이경진}·${st.김기선})`);
ok(rc.score && rc.score.counted.placed === 13 && rc.score.counted.available === 10, `13명 모두 자리 찾음(설명 ${rc.score?.counted.placed} · 가용 ${rc.score?.counted.available})`);
ok(rc.score && !rc.score.alert, '헛경보 없음');

console.log('③ 근무표 없는 수정본으로 다시 돌아도 그날 근무칸 글자를 기억');
const rc2 = recordRollCall(board(), null, null);
ok(rc2.rows.find((r) => r.name === '이경진').state === '역할', '이경진 동반 기억');

console.log('④ 평소 날: 대바로 자리 넘긴 사람(근태 없음) = 대바넘김, 가용');
const b4 = board(); b4.duty = { 김수안: '찾근' }; b4.dateLabel = '2027년 1월 12일';
const rc4 = buildRollCall(b4, names);
const s4 = Object.fromEntries(rc4.rows.map((r) => [r.name, r.state]));
ok(s4.우겸조 === '대바넘김' && s4.윤형수 === '대바넘김', `넘긴 사람 = 대바넘김(${s4.우겸조})`);
const sc4 = scoreHeadcount({ total: 13, available: 10, excluded: 0 }, rc4);
ok(sc4.counted.available >= 9, `넘긴 사람도 가용으로 셈(가용 ${sc4.counted.available})`);

console.log('⑤ 크로스파트 대바(넘긴 사람이 다른 부 순번에 맨이름으로 있음) → 근무');
const rc5 = buildRollCall({ parts: { 1: { roster: ['박선하(연승준)', '가나다'].map((c) => seatCell(c).cell), cut: 2 }, 2: { roster: ['박선하', '라마바'], cut: 2 } }, duty: {}, dateLabel: '', gaveAway: ['박선하'] }, ['박선하', '연승준']);
const s5 = Object.fromEntries(rc5.rows.map((r) => [r.name, r.state]));
ok(s5.박선하 === '근무' && s5.연승준 === '근무', `박선하 ${s5.박선하}(2부) · 연승준 ${s5.연승준}(1부)`);

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n${pass} 통과 · ${fail} 실패`);
process.exit(fail ? 1 : 0);
