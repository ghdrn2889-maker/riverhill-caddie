// 카페 공지 31101. Rules depend on the work date (KST), never deployment time.
export const EFFECTIVE = '2027-01-01';
const policy = Object.freeze({ report:50, bag:45, bagEnd:30, daily:6, singleCombined:6,
  rainSingle:48, rainTwoLow:55, rainTwo:60, rainThree:67, threshold:60, fixedOff:6, holidayOff:4, winter:12 });
export function rulesFor(iso) {
  if (typeof iso !== 'string' || !/^20\d\d-\d\d-\d\d$/.test(iso) || iso < EFFECTIVE) return null;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0,10)===iso ? policy : null;
}

export function timeNote(c) {
  if(c.fixed) return '출석 확인 '+c.standby;
  return c.report ? '출근 보고 '+c.report+' · 백대기 '+c.standby+'~'+c.bagEnd : '백대기 '+c.standby;
}
export function rainGuide(day) {
  const r=rulesFor(day.iso);
  if (!r || day.wxAdj?.why!=='비' || day.isBoard) return '';
  let capacity;
  if (day.danbu) capacity=r.rainSingle;
  else if (/3부제/.test(day.frame)) capacity=r.rainThree;
  else {
    const parts = ['1','2'].map(k=>day.teams?.[k]);
    if (!parts.every(x=>Number.isFinite(x?.pred) && x.pred>=0)) return '';
    const sum=key=>parts.reduce((n,p)=>n+(p[key]??p.pred),0);
    capacity=sum('lo')<r.threshold && sum('hi')>=r.threshold ? r.rainTwoLow+'~'+r.rainTwo :
      sum('pred')<r.threshold ? r.rainTwoLow : r.rainTwo;
  }
  return '비가 와서 우천 운영을 하면 가용 기준은 '+capacity+'명이에요. 원번 근무가 우선이고 현장에 따라 달라져요.';
}

// Advisory only: never mutate the roster, personal history or applications.
// Preserve the originals for UI review. A conflicting request cannot be
// counted twice in the simulated roster.
function family(a) {
  const g=a.group||a.kind;
  if(/프리대기|프리휴무/.test(a.kind)) return '프리 대기';
  if(/당조|포조|프조/.test(a.kind))return '조출';
  if(/포찾|당찾/.test(a.kind))return '찾근';
  return ['휴무','조출','후출','찾근','프리 대기'].includes(g)?g:null;
}
export function markConflicts(apps) {
  const groups=new Map();
  for (const a of apps) {
    if(!a?.name||a.cancelled||a.cancelOnly||!family(a))continue;
    if(!groups.has(a.name))groups.set(a.name,new Set());
    groups.get(a.name).add(family(a));
  }
  return apps.map(a=>!a.cancelled&&!a.cancelOnly&&family(a)&&groups.get(a.name)?.size>1?{...a,conflict:true}:a);
}
export function myChecks(day, me, tally, today) {
  const r=rulesFor(day.iso);
  if (!r || !me || day.iso<today) return [];
  const lines=[];
  const active=(day.applies||[]).filter(a=>a.name===me&&!a.cancelOnly&&!a.cancelled);
  const kinds=new Set(active.map(family).filter(Boolean));
  if(!day.isBoard && kinds.size>1)
    lines.push('같은 날 '+[...kinds].join('·')+' 신청 글이 있어요. 중복이면 모두 취소될 수 있으니 카페에서 확인해 주세요.');
  const ga=day.ga;
  if(!day.isBoard && kinds.size===1 && kinds.has('휴무') && ga?.verified && !ga.carry &&
    day.line?.gaOrder?.at===ga.at && ga.at>0 && active.some(a=>a.kind==='휴무' && a.at>0 && a.at<=ga.at) &&
    !ga.off.some(o=>o.name===me) && day.line.rows?.filter(x=>x.name===me&&!x.gaOff&&x.gaPos>0).length===1)
    lines.push('가배치에 내 휴무가 안 보여요. 본배치 전에 경기과에 확인해 보세요.');
  const count=tally?.people?.[me]?.['휴무']?.out;
  const limit=tally?.quota?.['휴무'];
  if(tally?.days>0 && Number.isInteger(count) && count>=0) {
    const left=Number.isInteger(limit)&&limit>0?' · 등록 한도 '+limit+'일 중 남은 횟수 '+Math.max(0,limit-count)+'일':'';
    lines.push(+day.iso.slice(5,7)+'월 본배치에서 확인한 휴무 '+count+'일'+left+' (집계된 기록 기준)');
  }
  return lines;
}
export function swapNote(iso) {
  return rulesFor(iso)?'바꿀 순번의 출근 보고 시각 전에 서로 동의하고 배치표에 댓글을 남겨 주세요. 배치 당일엔 댓글 대신 배치자에게 직접 알려 주세요. 일부 부만 바꿨다면 바뀐 시간에 다시 출근 보고해 주세요.':'';
}
