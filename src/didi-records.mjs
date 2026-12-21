// Read-only projections. Keep original member records and free-form text out of model input.
const won=n=>Number(n).toLocaleString('ko-KR')+'원';
const partIds=['1','2','3'];
const moodLabels=new Map([['great','뿌듯'],['good','좋아'],['ok','그냥'],['tired','힘듦'],['hard','지침']]);
const shortDate=iso=>Number(iso.slice(5,7))+'월 '+Number(iso.slice(8,10))+'일';
const shortText=v=>String(v||'').replace(/\s+/g,' ').trim().slice(0,60);

function dutyText(d) {
  if (!d?.kind) return '';
  const title=d.label || (d.part ? d.part+'부 ' : '')+d.kind;
  return [title,d.start && d.start+' 출근',d.end ? d.end+' 종료' : d.endNote && d.endNote+' 종료'].filter(Boolean).join(' · ');
}

function dayRecord(id,deps,uid,iso,now) {
  const day=deps.rounds(iso,uid);
  if (id==='memo') {
    const memo=shortText(day?.memo), mood=moodLabels.get(day?.mood);
    return [mood && '그날 기분은 ‘'+mood+'’로 남기셨어요.',memo && '“'+memo+'”'].filter(Boolean).join('\n')
      || '그날 남긴 메모나 기분 기록은 없어요.';
  }
  const duty=dutyText(deps.dutyForToday(uid,iso) || day?.duty);
  if (id==='duty') return duty ? '그날 당번 기록은 이래요.\n'+duty : '그날 등록된 당번이나 벌당은 없어요.';
  if (!day && !duty) return '그날은 아직 근무 일지에 기록이 없어요.';
  const lines=duty?[duty]:[];
  if (day && deps.wd.isWorkDay(day)) {
    const parts=(deps.ledger.effPartsFor(iso,uid)||[]).map(String).filter(p=>partIds.includes(p));
    const danbu=deps.danbuPartOn(iso);
    lines.push(deps.wd.isWorkDone(day,now)?'근무를 마친 날이에요.':'근무 예정이거나 아직 진행 중이에요.');
    for (const p of parts) {
      const r=day.rounds?.[p];
      const title=danbu && parts.length===1?'단부제':p+'부';
      const tee=r?.kind==='work' && r.teeTime;
      lines.push([title,tee && '티오프 '+tee,r?.kind==='work' && r.course].filter(Boolean).join(' · '));
    }
    if (!parts.length && (day.teeTime || day.course) && !Object.keys(day.rounds||{}).length)
      lines.push([day.teeTime && '티오프 '+day.teeTime,day.course].filter(Boolean).join(' · '));
  } else if (day?.kind==='spare') lines.push('스페어로 기록돼 있어요.');
  else if (day?.excluded) lines.push('근무 순번에서 제외된 날이에요.');
  else if (!duty && day?.kind==='off')
    lines.push((day.offType==='sick'?'병가':day.offType==='vacation'?'휴가':'휴무')+'로 기록돼 있어요.');
  return lines.join('\n') || '일지는 있지만 근무 상태는 아직 확인되지 않아요.';
}

function attendance(id,deps,uid,span,now) {
  const {all,done,upcoming,duty}=deps.wd.workDays(span,uid,now);
  if (id==='duty') {
    if (!duty.length) return '그 기간에 기록된 당번이나 벌당은 없어요.';
    const rows=duty.slice(0,10).map(d=>shortDate(d.date)+' · '+dutyText(d.duty));
    return ['당번·벌당이 총 '+duty.length+'일이에요.',...rows,
      duty.length>10 && '최근 10일만 적었어요. 나머지는 근무 일지에서 볼 수 있어요.'].filter(Boolean).join('\n');
  }
  if (!all.length) return '그 기간의 근무 일지에 기록이 없어요.';
  const s=deps.journal.summary(span,uid);
  return ['마친 근무 '+done.length+'일 · 예정 또는 진행 중 '+upcoming.length+'일',
    '스페어 '+s.spare+'일 · 휴무 '+s.off+'일 · 휴가 '+s.vacation+'일 · 병가 '+s.sick+'일',
    s.removed && '순번 제외 '+s.removed+'일',duty.length && '당번·벌당 '+duty.length+'일은 근무일과 겹칠 수 있어요.'].filter(Boolean).join('\n');
}

function checks(deps,uid,iso,now) {
  const days=deps.retainDays();
  if (!Number.isSafeInteger(days) || days<1) throw Error('Invalid retention period');
  const kst=offset=>new Date(now+32400000+offset*86400000).toISOString().slice(0,10);
  if (iso>kst(0)) return '아직 지나지 않은 날이라 점검 기록이 없어요.';
  if (iso<kst(1-days)) return '라운드 점검 기록 보관 기간은 '+days+'일이에요. 이 날짜는 조회 기간이 지났어요.';
  const d=deps.cartcheck.getDay(iso,uid);
  if (!d || !(d.updatedAt || d.stampedAt || d.carts?.some(c=>c.no||c.chg||c.bad) ||
    d.progress?.checked || d.returnStatus?.checks?.some(x=>x.done) || d.returnStatus?.nPhoto))
    return '그날 저장한 라운드 점검 기록은 없어요.';
  const status=d.returnStatus, missing=status.checks.filter(x=>!x.done).map(x=>x.label);
  const lines=[d.stampedAt?'근무 완료 도장을 찍었어요.':'근무 완료 도장은 아직 없어요.'];
  for (const [i,c] of d.carts.entries()) {
    if (!c.no && status.dutyDay && !c.chg && !c.bad) continue;
    lines.push([c.no?c.no+'번 카트':'카트 '+(i+1)+' 번호 미입력',c.chg?'충전 체크 완료':'충전 미체크',
      c.bad?'이상 표시 있음':'이상 표시 없음'].join(' · '));
  }
  lines.push(missing.length?'장비 미체크 · '+missing.join(', '):'장비 반납·충전 체크를 모두 마쳤어요.');
  const items=deps.cartcheck.getItems(uid).filter(x=>!d.checklist?.[x.key]);
  lines.push('개인 점검 '+d.progress.checked+'/'+d.progress.total+'개 완료');
  if (items.length) lines.push('남은 점검 · '+items.slice(0,5).map(x=>shortText(x.label)).join(', ')+(items.length>5?' 외 '+(items.length-5)+'개':''));
  return lines.join('\n');
}

function ledgerRecord(id,S,iso,shifts,tip) {
  if (id==='fuel') {
    // Ledger fuel is an actual expense. The mileage estimate is not a receipt.
    const costs=iso?S.expenses.filter(e=>e.date===iso):S.expenses;
    const fuel=costs.filter(e=>e.category==='주유').reduce((sum,e)=>sum+Math.max(0,Number(e.amount)||0),0);
    if(!fuel) return '주유비로 등록된 지출은 없어요.';
    if(!costs.some(e=>e.category!=='주유'&&e.amount>0)) return '등록한 지출은 모두 주유비예요.';
    const earned=iso?S.rows.filter(r=>r.date===iso).reduce((n,r)=>n+r.revenue+(tip?r.tip:0),0):
      S.workRevenue+(tip?S.tipTotal:0);
    return '주유비 '+won(fuel)+'만 빼면 '+won(earned-fuel)+'이 남아요.';
  }
  if (id==='goal') {
    if (!S.goal) return '해당 월에 설정한 수입 목표가 없어요.';
    const pct=(100*S.revenueTotal/S.goal).toLocaleString('ko-KR',{maximumFractionDigits:1});
    return ['목표 '+won(S.goal)+' 중 팁 포함 '+won(S.revenueTotal)+'을 채웠어요. 달성률은 '+pct+'%예요.',
      S.goalRemaining>0?'목표까지 '+won(S.goalRemaining)+' 남았어요.':'목표를 달성했어요!',
      S.goalRemaining>0 && S.daysLeft>0 && Number.isFinite(S.perDay) && '남은 '+S.daysLeft+'일 동안 하루 평균 '+won(S.perDay)+'이 필요해요.'].filter(Boolean).join('\n');
  }
  if (id==='costs') {
    let byCat=S.expByCat, total=S.expTotal;
    if (iso) {
      byCat=Object.create(null); total=0;
      for (const e of S.expenses) if (e.date===iso) {
        const category=['주유','톨비','식대','주차'].includes(e.category)?e.category:'기타';
        const amount=Math.max(0,Number(e.amount)||0);
        byCat[category]=(byCat[category]||0)+amount; total+=amount;
      }
    }
    if (!total) return '그 기간에 등록된 지출은 없어요.';
    return ['등록한 지출은 총 '+won(total)+'이에요.',...Object.entries(byCat).filter(([,n])=>n>0)
      .sort((a,b)=>b[1]-a[1]).map(([label,n])=>label+' '+won(n))].join('\n');
  }
  let byPart=S.byPart, total=S.workRevenue;
  if (iso) {
    const row=S.rows.find(r=>r.date===iso);
    if (!row) return '그날 정산에 잡힌 캐디피가 없어요.';
    const rate=S.feeTable.find(r=>iso>=r.from);
    byPart={}; total=row.revenue;
    for (const p of row.parts) byPart[p]={days:1,amount:(row.hole?.[p]==='front'?rate.hole:rate.fees)[p]};
    if (Object.values(byPart).reduce((v,r)=>v+r.amount,0)!==total)
      return '캐디피는 '+won(total)+'이에요. 부별 내역은 정산 탭에서 확인해 주세요.';
  }
  if (!total) return '그 기간에 정산된 캐디피가 없어요.';
  const requested=partIds.filter(p=>Array.isArray(shifts)&&shifts.includes(p));
  if(requested.length) {
    const sum=requested.reduce((v,p)=>v+(byPart[p]?.amount||0),0);
    return ['요청하신 부의 캐디피는 팁을 제외하고 총 '+won(sum)+'이에요.',...requested.map(p=>
      byPart[p]?.days?p+'부 · '+byPart[p].days+'회 · '+won(byPart[p].amount):p+'부 · 정산 내역 없음')].join('\n');
  }
  return ['팁을 제외한 캐디피는 총 '+won(total)+'이에요.',...partIds.filter(p=>byPart[p]?.days)
    .map(p=>p+'부 · '+byPart[p].days+'회 · '+won(byPart[p].amount))].join('\n');
}

export function readRecord(id,{deps,uid,period,now=Date.now(),shifts,tip=true}) {
  if (!Number.isSafeInteger(uid) || uid<=0 || !Number.isFinite(now)) throw Error('Invalid member or time');
  if (typeof period!=='string' || !/^20\d{2}(?:-(?:0[1-9]|1[0-2])(?:-(?:0[1-9]|[12]\d|3[01]))?)?$/.test(period) ||
      (period.length===10 && new Date(period+'T00:00:00Z').toISOString().slice(0,10)!==period))
    throw Error('Invalid period');
  const [year,month,day]=period.split('-').map(Number);
  const span=month?{year,month}:{year};
  if (id==='memo'||id==='check') {
    if (!day) return '어느 날을 볼까요? 날짜를 알려주세요.';
    return id==='check'?checks(deps,uid,period,now):dayRecord(id,deps,uid,period,now);
  }
  if (id==='journal'||id==='duty') return day ? dayRecord(id,deps,uid,period,now):attendance(id,deps,uid,span,now);
  if (id==='mileage') {
    if (day) return '주행 거리는 월별 또는 연도별로 볼 수 있어요.';
    const s=deps.worklog.summary(span,uid);
    return ['운행 일지 기준 '+s.workedDays+'일 · 총 '+Number(s.totalKm.toFixed(2)).toLocaleString('ko-KR')+'km예요.',
      Number.isFinite(s.estFuel) && '예상 유류비는 '+won(s.estFuel)+'이에요.',
      s.pendingDays && '확인 대기 '+s.pendingDays+'일',s.blankDays && '기록이 비어 있는 날 '+s.blankDays+'일'].filter(Boolean).join('\n');
  }
  if (id==='goal' && (!month || day)) return '수입 목표는 월별로 볼 수 있어요. 어느 달을 볼까요?';
  if (['goal','breakdown','costs','fuel'].includes(id)) return ledgerRecord(id,deps.ledger.summary(span,uid),day?period:null,shifts,tip);
  throw Error('Unsupported record');
}
