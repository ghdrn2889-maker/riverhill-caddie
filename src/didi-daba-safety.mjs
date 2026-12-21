// 서버에서만 사용한다. 이름을 추천해도 되는지만 돌려준다.
// 휴가·근태·신청·대바 원본이나 제외 사유는 대화 상태/로그/모델로 보내지 않는다.
import { winterLeave } from './teamhist.mjs';

const closed = Object.freeze({ allows: () => false });
const dict = x => !!x && typeof x === 'object' && !Array.isArray(x);
const validName = s => typeof s === 'string' && /^[가-힣]{2,4}$/.test(s);
const validDate = iso => typeof iso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(iso)
  && Number.isFinite(Date.parse(iso)) && new Date(iso).toISOString().slice(0, 10) === iso;
const validDay = s => /^\d{8}$/.test(s) && validDate(String(s).replace(/^(....)(..)(..)$/, '$1-$2-$3'));

export function createSwapSafety({ official, retired, loadJSON, swapsOfDay, readParts, leaveCount = winterLeave }) {
  return function swapSafety(iso, { takeWork = false } = {}) {
    if (!validDate(iso) || !Array.isArray(official) || !Array.isArray(retired)) return closed;
    try {
      const eligible = new Set(), seen = new Set();
      for (const name of official) {
        if (!validName(name)) continue;
        if (seen.has(name)) eligible.delete(name); // 동명이인
        else { seen.add(name); eligible.add(name); }
      }
      // 이름(다른 이름), 이름(배지) 등으로 적힌 칸은 양쪽 모두 뺀다.
      function exclude(value) {
        if (typeof value !== 'string' || !value.trim()) throw new Error('invalid name');
        for (const name of value.normalize('NFC').replace(/\s/g, '').split(/[()]/)) eligible.delete(name);
      }
      retired.forEach(exclude);
      const ymd = iso.replace(/-/g, '');
      const leave = loadJSON('winter-leave-names.json', null);
      const expected = Number(leaveCount(ymd));
      const winter = ['12', '01', '02'].includes(iso.slice(5, 7));
      if (!Number.isFinite(expected) || ((winter || expected > 0 || leave != null) && !Array.isArray(leave?.list))) return closed;
      let covered = 0;
      for (const item of leave?.list || []) {
        if (!validDay(item?.from) || !validDay(item.to) || item.from > item.to) return closed;
        if (item.from <= ymd && ymd <= item.to) {
          exclude(item.name);
          covered++;
        }
      }
      if (covered < expected) return closed;

      // forecastFor는 신청 글을 못 읽어도 빈 배열로 돌려준다. 파일이 없는 경우와
      // 해당 날짜 신청이 없는 경우를 구분한다. 취소·반영 판정은 forecastFor가 담당한다.
      const posts = loadJSON('apply-posts.json', null);
      if (!dict(posts)) return closed;
      for (const row of Object.values(posts)) {
        if (!dict(row)) return closed;
        const p = row.p;
        if (!p) continue; // 신청으로 읽히지 않은 게시글
        if (!Array.isArray(p.dates)) return closed;
        if (p.dates.includes(iso) && (!validName(p.name) || !Array.isArray(p.acts)
          || p.acts.some(a => !dict(a) || (a.dates && !Array.isArray(a.dates))))) return closed;
      }
      const crew = loadJSON('rollcall-crew.json', null);
      const ga = loadJSON('provisional-board.json', null);
      const parts = readParts();
      const swaps = swapsOfDay(iso);
      if (![crew, ga, parts, swaps].every(dict)) return closed;
      function checkDuties(duties) {
        if (!dict(duties)) throw new Error('invalid duties');
        for (const [name, code] of Object.entries(duties)) {
          if (typeof code !== 'string' || !/^(?:스페어|순번밖)?$/.test(code.trim())) exclude(name);
        }
      }
      if (Object.hasOwn(crew, ymd)) checkDuties(crew[ymd]);
      for (const part of Object.values(parts)) {
        if (part.targetISO === iso) checkDuties(part.crewDuty);
      }
      // 가배치의 근태는 인원 합계 검증을 통과하지 않아도 제외 근거로만 쓴다.
      if (Object.hasOwn(ga, iso)) {
        const raw = ga[iso];
        if (!Array.isArray(raw?.offList) || !dict(raw.parts) || (raw.iso && raw.iso !== iso)) return closed;
        for (const row of raw.offList) exclude(row.name);
        const encountered = new Set();
        for (const [key,part] of Object.entries(raw.parts)) {
          if (!Array.isArray(part.roster)) return closed;
          part.roster.forEach((cell, i) => {
            if (!cell) return;
            // Only a verified, unique 1/2-part provisional slot may be
            // considered when explicitly looking to take on work.
            if ((!takeWork && i < part.cut) || !['1','2'].includes(key) ||
                /[()]/.test(cell) || encountered.has(cell)) exclude(cell);
            encountered.add(cell);
          });
        }
      }
      for (const rows of Object.values(swaps)) {
        if (!Array.isArray(rows)) return closed;
        for (const row of rows) {
          exclude(row.name);
          if (row.partner) exclude(row.partner);
        }
      }
      return { allows: name => eligible.has(name) };
    } catch {
      return closed;
    }
  };
}
