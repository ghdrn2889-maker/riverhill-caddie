// 전체 배치표의 표시 전용 시간표. 배치 인원·확정선·예약 판정에는 쓰지 않는다.
import { fixedSlots, flexSlots, holdSlots, frameFor, loadSnapshot, realignShifted } from './kakaogolf.mjs';
import { dayFrameParts, reframeSlots } from './dayframe.mjs';

const key = s => s.time + '|' + s.course;

export function timetable({ fixed, flex, hold, snapshot, frame, cfg }) {
  const cadence = Number(cfg.cadence) || 7;
  const held = new Set([...hold, ...flex].map(key));
  const released = new Set(snapshot?.frameExtra || []);
  const active = [...fixed, ...flex].filter(s => !held.has(key(s)) || released.has(key(s)));
  const { slots, idle } = reframeSlots(active, { cadence, courses: cfg.courses, frame });
  const seen = new Set([...(snapshot?.everOpenKeys || []), ...(snapshot?.openKeys || [])]);
  const actual = realignShifted(slots, seen, cadence, cfg.courses).slots;
  const byPart = {};
  for (const { part, time, course } of actual) {
    if (idle.includes(part + '|' + course)) continue;
    const times = byPart[part] ||= {};
    const sides = times[time] ||= [];
    if (!sides.includes(course)) sides.push(course);
  }
  return byPart;
}

function schedule(iso) {
  const date = iso.replaceAll('-', '');
  return timetable({
    fixed: fixedSlots(date), flex: flexSlots(date), hold: holdSlots(date),
    snapshot: loadSnapshot(date), frame: dayFrameParts(date), cfg: frameFor(date).cfg
  });
}

// 한 응답 안에서만 날짜별로 재사용한다. 다른 날짜나 다른 부의 시간을 빌리지 않는다.
export function withBoardTimes(parts, date = '', readSchedule = schedule) {
  const cache = new Map();
  return parts.map(b => {
    const iso = b.targetISO || date;
    if (!/^\d{4}-\d\d-\d\d$/.test(iso) || (date && iso !== date)) return b;
    if (!cache.has(iso)) {
      try { cache.set(iso, readSchedule(iso)); }
      catch { cache.set(iso, {}); }
    }
    const teeSlots = cache.get(iso)?.[b.part];
    return teeSlots ? { ...b, teeSlots } : b;
  });
}
