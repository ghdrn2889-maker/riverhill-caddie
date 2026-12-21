// Only caller-verified slots from this one turn, never prose from a model.
// The original answer remains available to legacy clients and missing data
// never becomes "0", a guessed time, or a commitment to work.
export function dayView(iso,fields,q=''){
  const {duty,weather}=fields;
  if(!/^\d{4}-\d\d-\d\d$/.test(iso)||!duty?.position||!weather?.기온||
     !weather.하늘||!weather.강수||/한줄|결론만|짧게|간단히|취소|휴장|날씨만/.test(q.replace(/\s/g,'')))return;
  const date=Number(iso.slice(5,7))+'월 '+Number(iso.slice(8))+'일';
  const work=[duty.position,duty.status,duty.tee,duty.trip].filter(Boolean);
  const forecast=[weather.하늘,weather.기온,weather.강수,weather.바람].filter(Boolean);
  const kit=[weather.우산,weather.준비].filter(Boolean);
  const branches=[{label:duty.basis,items:work},{label:'골프장 날씨',items:forecast}];
  if(kit.length)branches.push({label:'준비물',items:kit});
  const rows=[[duty.basis,duty.position]];
  if(duty.status)rows.push([duty.estimate?'근무 예상':'근무 상태',duty.status]);
  if(duty.trip)rows.push(['이동',duty.trip]);
  if(duty.tee)rows.push(['티오프',duty.tee]);
  rows.push(['날씨',weather.하늘+' · '+weather.강수],['기온',weather.기온]);
  if(weather.바람)rows.push(['바람',weather.바람]);
  if(kit.length)rows.push(['준비물',kit.join('\n')]);
  const subtitle=duty.estimate?'아직 예상이에요. 실제 순번은 본배치에서 확인해 주세요.':
    '본배치 기준이에요. 당일에 바뀔 수 있어요.';
  const summary=duty.lead+' '+weather.하늘+'예요.';
  return {title:date+' 근무와 날씨',subtitle,summary,columns:['항목','내용'],rows,defaultView:'table',
    map:{root:date+' 근무 준비',branches}};
}
