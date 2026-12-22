// Both the model and the source card use the pinned reader snapshot. Never
// quote generated text or client-provided labels as part of the handbook.
export const manualLimit=40960;

// Only omit a number from the quantity check if it identifies this edition,
// or explicitly rejects the user's proposed unit in favour of the cited one.
// Keep the original text for all other validation and for presentation.
export function quantities(answer,question,sources){
  const flat=s=>s.normalize('NFKC').replace(/[\s'"\u2018\u2019\u201c\u201d「」『』]/gu,'');
  const raw=flat(question);
  const text=flat(answer)
    .replace(/(?<!\d)2027년(?:1월1일)?(?:시행(?:예정|표기|으로적힌)?)?(?=(?:근무수칙|개정안|개정수칙))/g,'')
    .replace(/(?<!\d)2027년1월1일(?=시행)/g,'')
    .replace(/(?<!\d)(\d+)쪽(?=(?:의|에|을|에서|기준|참고|[.,)]|$))/g,(all,n)=>sources.some(s=>String(s.page)===n)?'':all);
  return text.replace(/(?<!\d)(\d+)(회|일|명|팀|분|시간)(?=(?:이|가|은|는)?(?:아니라|아니고|아닌|아니에요)[.,]*([가-힣]{0,8})(\d+)(회|일|명|팀|분|시간))/g,
    (all,n,unit,description,fact,actual)=>{
      const asked=raw.match(/\d+(?:회|일|명|팀|분|시간)/g)||[];
      if(!asked.includes(all)||n===fact&&unit===actual)return all;
      return sources.some(s=>s.lines.some(line=>(flat(line).match(/\d+(?:회|일|명|팀|분|시간)/g)||[]).includes(fact+actual)))?'':all;
    });
}
export function completeHandbook(index){
  return index.chapters.flatMap((chapter,i)=>chapter.sections.map((s,j)=>({
    id:i+'.'+j,page:s.page,title:s.title,lines:s.lines.map(l=>Array.isArray(l)?l.join(' | '):l)
  })));
}

export function manualIntent({question,history,choice,prior,historical,tax,law,sections}){
  if(historical)return false;
  const q=question.replace(/\s/g,'');
  const explicit=/근무수칙|수칙|규정|내규|준칙|매뉴얼|메뉴얼|조항|사규|벌당|면책|복무|징계|위반기준/.test(q);
  if(/(?:규정|수칙|내규|조항)(?:은|을|이)?(?:말고|빼고|제외)/.test(q))return false;
  if(explicit)return true;
  if(tax&&!choice)return false;
  if(choice?.sections.length)return true;
  if(history.length&&prior?.sections.length&&!/손님응대|골프연습|세금|소득세|월수입|정산서|사진보여|날씨|다른질문/.test(q)&&
    (/^(그|저|이거|아까|만약|그러|근데|왜|어떻게|다시|뭐라|내가|나도|그때|무슨|표로|내말|말해|좀더|준비|증빙|관련|예외|전날)/.test(q)||q.length<=14))return true;
  if(/경기팀|경기과|사유서|경고장|규칙|소명|출근보고|출석확인|캐디교체|근무기준|근무원칙|근무지침/.test(q))return true;
  return !!(sections.length&&!tax&&(!prior?.sections.length||/(근무|캐디|라운드|코스|고객|휴식|처리|신청|허용|제한|금지|제재|조치|당번|예외|취소|가능한가|해야하)/.test(q)));
}

// Keep a heading, its exception and the limiting condition together in
// both the streamed quotation and the offline explanation.
export function accidentRule(sources,facts){
  const has=x=>facts.includes(x);
  const sick=sources.find(s=>s.id==='7.0');
  const early=sources.find(s=>s.id==='6.0');
  const challenged=has('과실 판단')||has('시설 상태')||has('부과 여부');
  if(sick&&!has('근무시간')&&(challenged||has('근무 중 사고')||has('출근길')||has('수술')||has('부상')||has('병가당번')&&has('예외'))){
    const title=sick.lines.find(x=>x==='병가당번 제외 사항');
    const fault=sick.lines.find(x=>x.includes('본인 과실이 인정')&&x.includes('면담 후 추가 병가당번'));
    const exceptions=sick.lines.filter(x=>/^[가나다]\)/.test(x));
    const selected=exceptions.filter(x=>has('출근길')&&x.includes('출근길')||has('근무 중 사고')&&x.includes('근무 중 사고')||has('수술')&&x.includes('수술'));
    if(!title||!fault||exceptions.length!==3)return;
    const cases=selected.length?selected:exceptions;
    const lines=[title,...cases,fault];
    const label=cases.map(x=>x.slice(2).trim()).join(', ');
    const answer=(cases.length===1&&label.includes('근무 중 사고')?'근무 중 사고라면 병가당번 제외 사유에 들어가요.':
      cases.length===1?'병가당번 제외 여부는 이 조건에 달려 있어요. “'+label+'”':
      '병가당번은 사고 경위나 수술 필요 여부에 따라 제외될 수 있어요.')+
      '\n다만 본인 과실이 인정된 사고는 경기팀 면담 후 추가 병가당번을 진행한다고 적혀 있어요.';
    if(challenged&&exceptions.some(x=>x.includes('근무 중 사고'))){
      const workplace=cases.some(x=>x.includes('근무 중 사고'));
      const basis=workplace?'근무 중 사고라면 병가당번 제외 대상이에요.':
        '먼저 위의 병가당번 제외 조건에 해당하는지 확인해야 해요.';
      const facility=has('시설 상태');
      const question=facility?'시설 상태를 확인하셨는지, 어떤 근거로 제 과실을 판단하셨는지 알려주실 수 있을까요?':
        '병가당번 제외 사유를 검토하셨는지, 제 과실로 보신 근거가 무엇인지 알려주실 수 있을까요?';
      const reply=basis+' 추가 병가당번은 본인 과실이 인정된 사고에 대해 경기팀 면담 후 진행한다고 적혀 있어요.'+
        (facility?' 시설 문제를 본인 과실로 간주한다는 문구는 이 조항에 없어요.':'')+
        '\n경기팀에 “'+question+'”라고 물어보세요.';
      return {section:sick,lines,answer:reply,draft:'안녕하세요. 이번 사고와 관련해 병가당번 부과 사유를 확인하고 싶습니다. '+question+' 사고 경위와 관련 자료를 함께 검토해 주시면 감사하겠습니다.'};
    }
    return {section:sick,lines,answer};
  }
  if(early&&has('조퇴')){
    const key=has('출근길')?'출근길 교통사고':has('응급')?'그 외 응급 상황':has('증빙')&&has('전화')?'전화 조퇴 후 당일 진단서':null;
    const line=key&&early.lines.find(l=>l.startsWith(key));
    if(line)return {section:early,lines:[line],answer:'조퇴 예외에 이렇게 적혀 있어요. “'+line+'”'};
  }
}

// Pick a complete line from the document, preserving the original units,
// conditions and table header. The user can always open the page itself.
export function ruleLead(sources,question,facts=[]){
  if(!sources?.length)return;
  const accident=accidentRule(sources,facts);
  if(accident){
    const {section:{id,page,title},lines}=accident;
    return {id,page,title,lines};
  }
  const q=question.replace(/\s/g,'');
  const words=[...new Set((question.match(/[가-힣0-9]{2,}/g)||[]).map(x=>x.replace(/(?:으로|에서|이라면|하면|에는|인데|이야|이랑|에|은|는|이|가|도|을|를)$/,'')).filter(w=>w.length>1))];
  const decision=/최종|무조건|자동|과실|잘못|벌당|책임|면제|억울|결정|소명|내말|일방|부당/.test(q);
  const definition=/무슨뜻|뭐야|의미|정의|뜻이/.test(q);
  const wet=/우천|비가?(?:올|오|와|내)|폭우/.test(q)||facts.includes('우천');
  const telephone=/전화|유선/.test(q)||facts.includes('전화');
  const arrived=/출근(?:후|해서|했|하고)/.test(q)||facts.includes('출근 후');
  const rows=[];
  for(const [n,section] of sources.entries()){
    for(const [i,line] of section.lines.entries()){
      if(line.length<6||line.startsWith('구분 |')||/^(?:예시|예\))/.test(line))continue;
      const flat=line.replace(/\s/g,'');
      let score=-Math.min(n,3)*2;
      for(const word of words)if(flat.includes(word))score+=Math.min(word.length,4);
      if(wet&&section.id==='6.1')score+=6;
      if(line.includes(' | ')){
        if(/대기넘/.test(q)||facts.includes('대기 넘김'))score+=line.startsWith('대기 넘김')?12:-5;
        else if(line.startsWith('대기 넘김'))continue;
        else if(telephone||arrived)score+=(telephone&&line.startsWith('전화')||arrived&&line.startsWith('출근 후'))?11:-5;
      }
      if(/발생|일어나|교체|누가|나가/.test(q)&&/발생 시|근무를 나가/.test(line))score+=5;
      if(decision&&/양쪽 말을|면담 후|최종 결정/.test(line))score+=14;
      if(definition&&/포함한다|말한다|본다|으로 보며/.test(line))score+=7;
      if(/겨울|동계/.test(q)&&/동계/.test(line))score+=6;
      if(/기준|몇시|시간|언제/.test(q)&&/\d+(?:분|시간|시)/.test(flat))score+=4;
      if(/(예외|면제|면책|진단서|사고)/.test(q)&&/예외|제외|면책|전환/.test(line))score+=4;
      if(/한도|몇명|최대/.test(q)&&/최대/.test(line))score+=5;
      if(/1부|2부|3부/.test(q)&&/^[123]부/.test(line))score+=q.includes(line.slice(0,2))?6:-4;
      rows.push({score,section,line,i});
    }
  }
  const row=rows.sort((a,b)=>b.score-a.score)[0];
  if(!row)return;
  const {section,line,i}=row;
  const header=line.includes(' | ')?section.lines.slice(0,i).reverse().find(l=>l.startsWith('구분 |')):null;
  const qualifier=section.lines[i-1];
  const prefix=header||(/^(?:발생 시|위반 시|예외)$/.test(qualifier)||/되는 경우$/.test(qualifier)?qualifier:'');
  const lines=prefix?[prefix,line]:[line];
  if(header&&line.split(' | ').length!==header.split(' | ').length)lines.shift();
  if(header&&(!telephone&&!arrived||telephone&&arrived)&&!line.startsWith('대기 넘김')){
    const compare=section.lines.filter(l=>/^(출근 후 조퇴|전화 조퇴) \| /.test(l));
    if(compare.length===2)lines.splice(1,1,...compare);
  }
  if(/최대/.test(line)&&/축소 운영/.test(section.lines[i+1]))lines.push(section.lines[i+1]);
  return {id:section.id,page:section.page,title:section.title,lines};
}
