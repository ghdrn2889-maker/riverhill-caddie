// Mirror public/fc.js planChain without browser-only overrides. Internal calculation:
// neither an offer to swap nor consent. Only return ordered names, never application data.
import { validPeriod } from './didi-dates.mjs';

const isDay = iso => validPeriod(iso) && iso.length === 10;
const isName = name => typeof name === 'string' && /^[가-힣]{2,4}$/.test(name);
const isCount = n => Number.isSafeInteger(n) && n >= 0;
const nextDay = iso => new Date(Date.parse(iso) + 86400000).toISOString().slice(0,10);

// A posted provisional board supersedes application guesses. Slot numbers are absolute:
// unreadable slots must not shift the cutoff. Only the last part supplies spares.
function provisional(rows, names, ptr, counts) {
  if (!Array.isArray(rows)) return null;
  const parts = new Map();
  for (const row of rows) {
    if (!row || row.gaOff || !row.gaAt?.length) continue;
    if (!isName(row.name) || !Array.isArray(row.gaAt)) return null;
    for (const at of row.gaAt) {
      if (!Array.isArray(at)) return null;
      const key = String(at[0]), pos = at[1];
      if (counts[key] == null || !['1','2','d'].includes(key) || !isCount(pos) || !pos) return null;
      if (!parts.has(key)) parts.set(key, new Map());
      if (parts.get(key).has(pos)) return null;
      parts.get(key).set(pos, row);
    }
  }
  if (!parts.size || (parts.has('d') && parts.size > 1)) return null;
  if (!parts.has('d') && ['1','2'].some(k => counts[k] > 0 && !parts.has(k))) return null;
  const assigned = [];
  let last = [];
  for (const key of [...parts.keys()].sort()) {
    last = [];
    for (const [pos, row] of [...parts.get(key)].sort((a,b) => a[0] - b[0])) {
      if (pos <= counts[key]) assigned.push(row.name);
      else if (!row.gaTag) last.push(row.name);
    }
  }
  const seen = new Set(assigned);
  const spare = [...new Set(last.filter(name => !seen.has(name)))].slice(0, 6);
  const first = names.indexOf(spare[0]);
  return { spare, assigned, next: first < 0 ? ptr : first };
}

import {rulesFor} from './rules2027.mjs';
function rotation(day, names, ptr, counts) {
  const apps = day.applies ?? [], absences = day.ga?.off ?? [];
  if (!Array.isArray(apps) || !Array.isArray(absences)) return null;
  const picks = new Map(['휴무','휴가','병가','찾근','조출','후출'].map(k => [k,new Set()]));
  const firstOrder = new Map();
  for (const a of apps.filter(x => x && !x.conflict && !x.cancelled && !x.cancelOnly)
                      .sort((a,b) => (a.order || 0) - (b.order || 0))) {
    const group = picks.get(a.group || a.kind);
    if (!group) continue;
    if (!isName(a.name)) return null;
    if (!group.has(a.name)) firstOrder.set((a.group || a.kind)+a.name,a.order || 0);
    group.add(a.name);
  }
  const off = new Set([...picks.get('휴무'), ...picks.get('휴가'), ...picks.get('병가')]);
  for (const a of absences) {
    if (!isName(a?.name)) return null;
    off.add(a.name);
  }
  // Two shifts allow six per group. A single shift shares six slots
  // across both groups. For equal order keys,
  // preserve the calculator's 조출-then-찾근 stable tie break.
  const earlyLimit = rulesFor(day.iso)?.daily ?? 6;
  const single = day.danbu && ['조출','찾근'].flatMap(kind =>
    [...picks.get(kind)].map(name => ({kind, order:firstOrder.get(kind+name)}))
  ).sort((a,b)=>a.order-b.order).slice(0,earlyLimit);
  const early = kind => {
    const cap = single ? single.filter(x=>x.kind===kind).length : earlyLimit;
    // Acceptance limits apply before removing absences.
    return [...picks.get(kind)].slice(0,cap).filter(name => !off.has(name));
  };
  const jo = early('조출'), ch = early('찾근');
  const skip = new Set([...off, ...jo, ...ch]);
  const late = [...picks.get('후출')].slice(0,rulesFor(day.iso)?.daily ?? Infinity).filter(name => !skip.has(name));
  for (const name of late) skip.add(name);
  const need = counts.d - jo.length - ch.length - late.length;
  const seats = [], spare = [], len = names.length;
  let k = 0;
  // A second circuit can fill a second part. It cannot create a second spare.
  while (seats.length < need && k < len * 4) {
    const name = names[(ptr + k++) % len];
    if (!skip.has(name)) seats.push(name);
  }
  if (seats.length < need) return null;
  for (let i = k; i < len && spare.length < 6; i++) {
    const name = names[(ptr + i) % len];
    if (!skip.has(name)) spare.push(name);
  }
  const split = Math.max(0, (counts[1] ?? 0) - ch.length - jo.length);
  const order = day.danbu ? [...jo, ...ch, ...seats]
    : [...ch, ...seats.slice(0,split), ...jo, ...seats.slice(split)];
  return { spare, assigned: order.concat(late).slice(0,counts.d), next: (ptr+k) % len };
}

export function sparePlan(forecast, iso, booked = false) {
  const { names, from } = forecast?.ring ?? {};
  if (!isDay(iso) || !isDay(from) || iso < from || !Array.isArray(forecast?.days) ||
      !Array.isArray(names) || !names.length || !names.every(isName) || new Set(names).size !== names.length) return null;
  let ptr = 0, expected = from;
  for (const day of forecast.days) {
    if (!isDay(day?.iso)) return null;
    if (day.isBoard || day.iso < from) continue;
    if (day.iso !== expected || (day.frame && !/겨울/.test(day.frame))) return null;
    // Earlier days always advance using predicted teams, even in booking mode.
    const field = booked && day.iso === iso ? 'booked' : 'pred';
    const counts = {};
    for (const p of ['1','2']) {
      if (day.teams?.[p] == null) continue;
      const n = day.teams[p][field];
      if (!isCount(n)) return null;
      counts[p] = n;
    }
    if (!Object.keys(counts).length) return null;
    counts.d = (counts[1] ?? 0) + (counts[2] ?? 0);
    const plan = day.line?.gaOrder ? provisional(day.line.rows, names, ptr, counts)
                                    : rotation(day, names, ptr, counts);
    if (!plan) return null;
    if (day.iso === iso) return { spare: plan.spare, assigned: plan.assigned };
    ptr = plan.next;
    expected = nextDay(expected);
  }
  return null;
}
