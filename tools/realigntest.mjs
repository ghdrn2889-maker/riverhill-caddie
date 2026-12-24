// 파는 도중 시간표가 바뀐 날(2027-01-01 실측) — node tools/realigntest.mjs
import { realignShifted, realignNow } from '../src/kakaogolf.mjs';
let bad = 0; const ok = (n, c) => { if (!c) bad++; console.log(c ? 'ok' : 'FAIL', n); };
const M = (t) => +t.slice(0, 2) * 60 + +t.slice(3), H = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const grid = (a, b, part) => { const o = []; for (let t = M(a); t <= M(b); t += 7) for (const c of ['OUT', 'IN']) o.push({ part, mins: t, time: H(t), course: c }); return o; };
const K = (s) => `${H(s.mins)}|${s.course}`;
const frame = grid('10:06', '12:33', '2');
const sold = new Set(['09:55|IN', '10:30|OUT', '10:37|OUT', '10:37|IN', '10:44|OUT', '11:05|OUT']);
const open = new Set(grid('09:55', '12:22', '2').map(K).filter((k) => !sold.has(k)));
const ever = [...grid('07:30', '08:59', '1').map(K), ...grid('10:37', '12:50', '2').map(K), ...open];
ok('섞이면 옛 장치는 손을 놓는다', !realignShifted(frame, new Set(ever)).shifted.length);
const r = realignNow(frame, open, ever); const booked = r ? r.slots.filter((s) => !open.has(K(s))).length : -1;
ok(`지금 격자로 다시 짠다(찬 칸 ${booked})`, r && r.shifted[0].from === '09:55' && booked === sold.size + 8);
ok('틀과 한 칸이라도 맞으면 안 건드린다', realignNow(frame, new Set([...open, '10:06|IN']), ever) === null);
ok('파는 칸이 적으면 안 건드린다', realignNow(frame, new Set([...open].slice(0, 6)), ever) === null);
process.exit(bad ? 1 : 0);
