// 배치표 저장소 '지켜볼 글' 시험 — 12/14 단부제: 14일 글이 들어왔는데 지켜볼 글이 13일 글에 머물러 대바 댓글을 놓쳤다.
//  실제 data/ 를 안 건드리게 src 사본을 임시 폴더에 두고 거기서 돈다.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bpid-'));
fs.cpSync(path.join(ROOT, 'src'), path.join(tmp, 'src'), { recursive: true });
fs.cpSync(path.join(ROOT, 'package.json'), path.join(tmp, 'package.json'));
fs.mkdirSync(path.join(tmp, 'data'));
const FILE = path.join(tmp, 'data', 'board-parts-store.json');
const { setBoardPart, loadBoardPartsStore } = await import(pathToFileURL(path.join(tmp, 'src', 'boardparts.mjs')).href);

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ok', m); } else { fail++; console.log('  FAIL', m); } };
const reset = () => { try { fs.unlinkSync(FILE); } catch { /* 없음 */ } };
const D1 = '2027년 01월 10일', D2 = '2027년 01월 11일';
const art = (id) => ({ id, subject: `${id}` });
const put = (id, dl, part, scope) => setBoardPart(id, { dateLabel: dl, scope, subject: `${dl} 배치표` }, art(id), part, { roster: ['가'] });
const quiet = console.log; const mute = (f) => { console.log = () => {}; try { f(); } finally { console.log = quiet; } };

console.log('① 12/14 재현: 어제 1·2부 → 오늘 단부제가 1부로 읽힘 → 2부로 다시 읽힘');
reset();
mute(() => { put('100', D1, 1, ['1', '2']); put('100', D1, 2, ['1', '2']); put('200', D2, 1, ['1']); });
ok(loadBoardPartsStore().articleId === '200', '오늘 글이 1부로 들어오면 지켜볼 글이 오늘 글로 넘어간다');
mute(() => put('200', D2, 2, ['2']));
ok(loadBoardPartsStore().articleId === '200', '2부로 다시 읽어도 오늘 글 유지');

console.log('② 이미 어제 글에 멈춘 저장소(실서버 상태)를 재처리로 고친다');
reset();
fs.writeFileSync(FILE, JSON.stringify({ articleId: '100', at: 1, targetISO: '2027-01-11', dateLabel: D1, subject: 'x', parts: {
  1: { roster: ['가'], _targetISO: '2027-01-11', _articleId: '200' } } }));
mute(() => put('200', D2, 2, ['2']));
ok(loadBoardPartsStore().articleId === '200', '오늘 판이 모두 오늘 글 것이면 오늘 글로 넘어간다');

console.log('③ 진짜 부분 수정본은 원래 글을 계속 지켜본다');
reset();
mute(() => { put('300', D2, 1, ['1', '2']); put('300', D2, 2, ['1', '2']); put('301', D2, 2, ['2']); });
ok(loadBoardPartsStore().articleId === '300', '같은 날 2부 수정본 → 본배치표 글 유지');
ok(loadBoardPartsStore().parts['2']._articleId === '301', '2부 판은 수정본으로 바뀜');

console.log('④ 단부제 날 그 부만 다시 온 수정본도 본배치표 글 유지');
reset();
mute(() => { put('400', D2, 2, ['2']); put('401', D2, 2, ['2']); });
ok(loadBoardPartsStore().articleId === '400', '단독 부 수정본 → 본배치표 글 유지');

console.log('⑤ 같은 글 재처리는 그대로');
reset();
mute(() => { put('500', D2, 1, ['1', '2']); put('500', D2, 2, ['1', '2']); put('500', D2, 1, ['1', '2']); });
ok(loadBoardPartsStore().articleId === '500', '같은 글 재처리 유지');

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n${pass} 통과 · ${fail} 실패`);
process.exit(fail ? 1 : 0);
