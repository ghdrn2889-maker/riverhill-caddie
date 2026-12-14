// 회원이 적은 대바 시험 — 12/14 사용자 결정 '상대 이름까지 적기'.
//  오늘 실제: 배치표 9번 '윤형수(김홍구)', 10번 송민지, 29번 곽호완. 댓글 없이 송민지가 앞서 곽호완 자리(29)를 받아 두었고,
//  김홍구 ↔ 송민지 대바 → 송민지 9번, 김홍구 29번(스페어 12번). 곽호완이 지금 어디인지는 아무도 모른다.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ok', m); } else { fail++; console.log('  FAIL', m); } };

// ── 1. 저장 파일(selfswap.mjs) — 사본에서 ──
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'selfswap-'));
fs.cpSync(path.join(ROOT, 'src'), path.join(tmp, 'src'), { recursive: true });
fs.cpSync(path.join(ROOT, 'package.json'), path.join(tmp, 'package.json'));
fs.mkdirSync(path.join(tmp, 'data'));
const S = await import(pathToFileURL(path.join(tmp, 'src', 'selfswap.mjs')).href);
console.log('① 적고·다시 적고·되돌리기');
S.recordSwap('2026-12-14', '2', 1, { name: '김홍구', from: 9, to: 29, partner: '송민지', partnerId: 5 });
ok(S.getSwap('2026-12-14', '2', 1).partnerId === 5, '적은 것을 다시 읽는다');
const pub = S.swapsFor('2026-12-14', '2');
ok(pub.length === 1 && pub[0].partner === '송민지' && !('partnerId' in pub[0]) && !('uid' in pub[0]), '화면에 내려보낼 때 회원 id 는 뺀다');
S.recordSwap('2026-12-14', '2', 1, { name: '김홍구', from: 9, to: 28, partner: '송민지', partnerId: 5 });
ok(S.swapsFor('2026-12-14', '2').length === 1 && S.swapsFor('2026-12-14', '2')[0].to === 28, '다시 고치면 덮어쓴다(한 사람 하나)');
ok(JSON.stringify(Object.keys(S.swapsOfDay('2026-12-14'))) === '["2"]', '하루치 — 부별로');
S.recordSwap('2026-12-14', '2', 1, null);
ok(S.swapsFor('2026-12-14', '2').length === 0 && S.getSwap('2026-12-14', '2', 1) === null, '되돌리면 지운다');
ok(S.bareName(' 송 민지 ') === '송민지' && S.bareName('윤형수(김홍구)') === '윤형수', '이름 다듬기');
try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* 무시 */ }

// ── 2. 화면 얹기(app.js swapView) — 함수만 떼어 돌린다 ──
const app = fs.readFileSync(path.join(ROOT, 'public', 'app.js'), 'utf8').replace(/\r\n/g, '\n');
const grab = (name) => { const a = app.indexOf(`function ${name}(`); const b = app.indexOf('\n}\n', a); return app.slice(a, b + 2); };
const tagRe = app.match(/const CELL_TAG_RE = .*;\n/)[0];
const swapView = new Function(`${tagRe}${grab('occName')}${grab('swapView')}return swapView;`)();
const H = '가나다라마바사아자차카타파하'; const R = []; for (let i = 1; i <= 30; i++) R.push(`${H[Math.floor(i / 14)]}${H[i % 14]}수`);
R[8] = '윤형수(김홍구)'; R[9] = '송민지'; R[28] = '곽호완';
console.log('② 오늘 상황: 김홍구 9 → 29, 상대 송민지');
let v = swapView(R, [{ name: '김홍구', from: 9, to: 29, partner: '송민지' }]);
ok(v.roster[28] === '곽호완(김홍구)', `29번 = 곽호완 자리에 김홍구 (${v.roster[28]})`);
ok(v.roster[8] === '윤형수(송민지)', `9번 = 윤형수 자리에 송민지 (${v.roster[8]})`);
ok(JSON.stringify(v.unsure) === '[10]', `송민지가 배치표에 있던 10번은 확인 필요 (${JSON.stringify(v.unsure)})`);
ok(R[28] === '곽호완' && R[8] === '윤형수(김홍구)', '배치표 원본은 안 건드린다');
console.log('③ 상대를 모를 때');
v = swapView(R, [{ name: '김홍구', from: 9, to: 29, partner: '' }]);
ok(v.roster[28] === '곽호완(김홍구)' && JSON.stringify(v.unsure) === '[9]', '떠난 9번은 확인 필요');
console.log('④ 대바 없음 / 배치표 자리로 돌아감');
v = swapView(R, []);
ok(v.roster.join() === R.join() && v.unsure.length === 0, '적은 게 없으면 배치표 그대로');
v = swapView(['가나다', '김홍구', '라마바'], [{ name: '김홍구', from: 1, to: 2, partner: '' }]);
ok(v.roster[1] === '김홍구', '내 이름 칸으로 가면 괄호 없이 내 이름');
console.log('⑤ 두 사람이 차례로 적음 — 나중 것이 이긴다');
v = swapView(R, [{ name: '김홍구', from: 9, to: 29, partner: '송민지' }, { name: '송민지', from: 9, to: 12, partner: '' }]);
ok(v.roster[11] === `${R[11]}(송민지)` && v.unsure.includes(9), `송민지가 나중에 12번으로 고치면 9번은 다시 확인 필요 (${v.roster[11]} / ${JSON.stringify(v.unsure)})`);

// ── 3. 서버·화면에 끼워졌는지 ──
const srv = fs.readFileSync(path.join(ROOT, 'src', 'server.mjs'), 'utf8');
ok(/const withName = bareName\(req\.body\?\.with\)/.test(srv) && /by: uid, byName: myName/.test(srv), '순번 고치기가 상대 이름을 받아 상대 표를 바꾼다');
ok(/if \(prevSwap && prevSwap\.partnerId\) partnerRevert\(prevSwap\.partnerId\)/.test(srv), '다시 고치거나 되돌리면 전에 바꾼 상대 표를 되돌린다');
ok(/Number\(pt\._selfPos\.by\) !== Number\(uid\)\) return/.test(srv), '상대가 직접 고친 건 안 되돌린다');
ok(/swaps: tISO \? swapsOfDay\(tISO\) : \{\}/.test(srv) && /swaps: swapsFor\(b\.targetISO, b\.part\)/.test(srv), '오늘·전체 순번표 자료에 실린다');
const bf = fs.readFileSync(path.join(ROOT, 'public', 'board-f.js'), 'utf8');
ok(/data-fpw/.test(bf) && /with: pos == null \? '' :/.test(bf), '순번 고치기 창에 상대 이름 칸');
const fb = fs.readFileSync(path.join(ROOT, 'public', 'board-fb.js'), 'utf8');
ok(/fbx-unk">확인 필요/.test(fb), '전체 배치표에 확인 필요 꼬리표');

console.log(`\n${pass} 통과 · ${fail} 실패`);
process.exit(fail ? 1 : 0);
