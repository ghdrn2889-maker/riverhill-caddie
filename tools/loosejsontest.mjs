// node tools/loosejsontest.mjs — 카톡 포워더 원문 읽기 시험
import { parseLooseJSON } from '../src/loosejson.mjs';
let pass = 0, fail = 0;
const t = (name, raw, want, how) => {
  const r = parseLooseJSON(raw);
  const ok = JSON.stringify(r.body) === JSON.stringify(want) && (!how || r.how === how);
  ok ? pass++ : fail++;
  console.log(`${ok ? '✓' : '✗'} ${name}${ok ? '' : `\n   기대 ${JSON.stringify(want)} (${how})\n   실제 ${JSON.stringify(r.body)} (${r.how})`}`);
};
t('멀쩡한 JSON', '{"text":"3부 배치","room":"리버힐3부","token":"x"}', { text: '3부 배치', room: '리버힐3부', token: 'x' }, 'json');
t('여러 줄 카톡(실제 오류 모양)', '{"text":"내일 3부 배치\n1 홍길동\n2 김철수","room":"리버힐3부","token":"x"}',
  { text: '내일 3부 배치\n1 홍길동\n2 김철수', room: '리버힐3부', token: 'x' }, 'escaped');
t('줄바꿈+탭+CR', '{"text":"a\r\n\tb","room":"r","token":"x"}', { text: 'a\r\n\tb', room: 'r', token: 'x' }, 'escaped');
t('글 속 큰따옴표', '{"text":"오늘 "휴장" 입니다","room":"리버힐3부","token":"x"}', { text: '오늘 "휴장" 입니다', room: '리버힐3부', token: 'x' }, 'keys');
t('큰따옴표+줄바꿈', '{"text":"공지\n"3부" 휴장","room":"r","token":"x"}', { text: '공지\n"3부" 휴장', room: 'r', token: 'x' }, 'keys');
t('글 속에 ,"room": 같은 말이 없으면 칸 순서 무관', '{"room":"r","text":"a "b" c","token":"x"}', { room: 'r', text: 'a "b" c', token: 'x' }, 'keys');
t('빈 바디', '', {}, 'json');
t('엉망이면 빈 것', 'hello', {}, 'fail');
console.log(`\n${pass}개 통과 · ${fail}개 실패`); process.exit(fail ? 1 : 0);
