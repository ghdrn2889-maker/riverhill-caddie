// 단부제 날 알림 문구 시험 — 12/14 사용자 지시: 알림 제목도 '2부'가 아니라 '단부제'.
//  실제 data/ 를 안 건드리게 src 사본을 임시 폴더에 두고 거기서 돈다.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dbpush-'));
fs.cpSync(path.join(ROOT, 'src'), path.join(tmp, 'src'), { recursive: true });
fs.cpSync(path.join(ROOT, 'package.json'), path.join(tmp, 'package.json'));
fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(tmp, 'node_modules'), 'junction');
fs.mkdirSync(path.join(tmp, 'data'));
fs.writeFileSync(path.join(tmp, 'data', 'danbu-days.json'), JSON.stringify({ '2027-01-10': '2' }));
const imp = (f) => import(pathToFileURL(path.join(tmp, 'src', f)).href);
const { danbuText, danbuMsg, contextOf, compose } = await imp('notifytext.mjs');
const { currentStateMsg } = await imp('boardpush.mjs');
const { correctionMsg } = await imp('boardcorrect.mjs');

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ok', m); } else { fail++; console.log('  FAIL', m); } };
const DAN = '2027년 1월 10일 일요일', NORM = '2027년 1월 11일 월요일';

ok(danbuText('2부 근무 배정', '2', '2027-01-10') === '단부제 근무 배정', '단부제 날 제목 2부 → 단부제');
ok(danbuText('2부 근무 배정', '2', DAN) === '단부제 근무 배정', '날짜가 글로 와도 바뀐다');
ok(danbuText('2부 근무 배정', '2', NORM) === '2부 근무 배정', '평소 날은 그대로');
ok(danbuText('3부 근무 배정', '3', '2027-01-10') === '3부 근무 배정', '단부제 부가 아닌 부는 그대로');
ok(danbuText('2부 근무 배정', '2', '') === '2부 근무 배정', '날짜를 모르면 그대로');
ok(danbuText('내일 2·3부 근무 배정', '3', '2027-01-10') === '내일 2·3부 근무 배정', '두 부 붙은 말은 안 건드림');
ok(danbuText('김가람님, 오늘 2부 근무예요. 2부 9번', '2', DAN) === '김가람님, 오늘 단부제 근무예요. 단부제 9번', '본문 여러 곳 모두');
const m = danbuMsg({ title: '내일 2부 스페어', body: '내일 2부 스페어 3번이에요.' }, '2', '2027-01-10');
ok(m.title === '내일 단부제 스페어' && m.body === '내일 단부제 스페어 3번이에요.', '예고(제목·본문)');

const t = compose('work', contextOf('2', '김가람', { date: DAN, status: 'work', myPosition: 9, teeTime: '11:02', course: 'IN' }));
ok(/^단부제 근무 배정/.test(t.title) && /단부제 9번/.test(t.body) && !/2부/.test(t.title + t.body), `문구 카탈로그: ${t.title} / ${t.body}`);
const t2 = compose('work', contextOf('2', '김가람', { date: NORM, status: 'work', myPosition: 9, teeTime: '11:02' }));
ok(/^2부 근무 배정/.test(t2.title), '평소 날 카탈로그는 2부');

const c = currentStateMsg('2부', '김가람', { date: DAN, status: 'work', myPosition: 9, teeTime: '11:02' });
ok(c.title === '단부제 배치표 수정' && !/2부/.test(c.body), `배치표 수정 알림: ${c.title}`);
const c2 = currentStateMsg('2부', '김가람', { date: NORM, status: 'work', myPosition: 9 });
ok(c2.title === '2부 배치표 수정', '평소 날 배치표 수정 알림은 2부');
const cc = danbuMsg(correctionMsg('2부', '김가람', { wasWait: true, nowWork: true, pos: 9, newTee: '11:02' }), '2', DAN);
ok(cc.title === '단부제 근무 배정', `정정 알림: ${cc.title}`);

// 실제 코드에 끼워졌는지(보내기 직전·예고·교정·대바)
const src = (f) => fs.readFileSync(path.join(ROOT, 'src', f), 'utf8');
ok(/title = danbuText\(title, part, dd\); body = danbuText\(body, part, dd\);[\s\S]{0,200}if \(opts\.previewMode\)/.test(src('memberround.mjs')), '회원 알림: 보내기 직전에 바꾼다');
ok(/function composePreview\(userId, dayISO, dayW\) \{[\s\S]{0,200}danbuMsg\(msg, dp, dayISO\)/.test(src('server.mjs')), '내일 예고 알림');
ok(/danbuMsg\(correctionMessage0\(/.test(src('monitor.mjs')) && /\.\.\.danbuMsg\(\{ title: `\$\{pl\} 대바 반영`/.test(src('monitor.mjs')), '모니터 교정·대바 알림');
ok(/danbuMsg\(correctionMsg\(`\$\{member\.part\}부`/.test(src('boardcorrect.mjs')), '배치표 고침 정정 알림');

try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* 무시 */ }
console.log(`\n${pass} 통과 · ${fail} 실패`);
process.exit(fail ? 1 : 0);
