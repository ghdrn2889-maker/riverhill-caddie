// An advisory request changes what to do with a subject. It is not a new subject.
// These labels describe the requested review independently of the screened question.
export function reviewIntent(q){
  const law=/법적|(?<!방|기|문|요)법으로|법상|법률|위법|적법|불법|합법|근로기준법|노동법|(?<!방|기|문|요)법에|법조항|판례|노무제공|근로자성|법적효력|노무사|노동청/.test(q);
  const challenge=/심한거|심하지|심한것|너무한|너무하|왜나만|이래도되|(?:이게|그게|저게|이거|그거|저거)(?:진짜|정말)?맞(?:아|나|는)|과한거|말이되|말이돼|부당|불공정|불합리|불리|불평등|형평|차별|과도|가혹|지나친|과하지|과한|불이익|불복|납득|억울|문제점|문제가없|문제있|정당|타당|말이돼|말이되|맞는(?:거|건|수칙)|합당|공평|합리적|다툴|따져|이의|항변|소명|반박|재심|구제|대응|보호받|권리|캐디(?:의)?입장/.test(q);
  const evidence=/체크리스트|증거|증빙(?:은|을)?뭘|준비물|챙겨|챙기|소명자료|필요한자료|무슨자료|뭘남|기록해|증명하려면|뭘준비/.test(q);
  const draft=/문안|문의글|보낼(?:말|글|문자|내용)|써줘|(?:문자|문장|문구|메시지).{0,10}(?:써|작성|만들|고쳐)|(?:존댓말|정중|부드럽|예의|공손).{0,10}(?:바꿔|고쳐|다듬|써|수정)|작성해|어떻게말|뭐라(?:고|해야)|뭐라고|문의하|이의제기|따지려|답장/.test(q);
  if(!law&&!challenge&&!evidence&&!draft)return;
  return law?'법적 쟁점':draft?'문의 문안':evidence?'준비 자료':'공정성 검토';
}

export const scopeNote='이 수칙만으로 적법성을 판단하기는 어려워요. 노무제공자라는 명칭만으로 결론을 내리지 않고, 실제로 출근 시간과 순번을 누가 정했는지, 지시를 거절하면 어떤 불이익이 있었는지 함께 살펴봐야 해요.';
export const reviewInstruction=[
  '검토 목적이 있으면 앞서 고른 주제와 조건을 이어서 캐디가 무엇 때문에 불리할 수 있는지 짚어. 수칙을 다시 나열하거나 어떤 수칙인지 되묻지 마.',
  '규정에서 확인되는 구체적인 부담 한 가지와 예외 또는 재량 기준 하나를 따뜻한 존댓말 두 문장으로 설명해. 실제로 이미 조치를 받았다고 가정하지 마.',
  '법령 해석, 근로자 지위 판단, 소송 결과 예측, 규정에 없는 권리·금액은 쓰지 마. 법적 검토 안내와 증빙 목록, 문의 문안은 앱이 따로 붙여.'
].join('\n');

const has=(arr,k)=>arr.includes(k);
// Match named rows and columns, without relying on a particular number of days.
export function compareTables(sections,facts){
  const tables=sections.map(s=>{
    const rows=s.lines.filter(l=>l.includes(' | ')).map(l=>l.split(' | '));
    const columns=rows.find(r=>r[0]==='구분');
    if(!columns)return;
    return {columns,rows,title:s.title,page:s.page};
  }).filter(Boolean);
  if(tables.length!==2)return;
  const [base,other]=tables;
  const want=base.columns.slice(1).filter(c=>has(facts,c));
  const result=[];
  for(const row of base.rows){
    if(row[0]==='구분')continue;
    if(has(facts,'전화')&&!has(facts,'출근 후')&&!row[0].includes('전화'))continue;
    if(has(facts,'출근 후')&&!has(facts,'전화')&&!row[0].includes('출근 후'))continue;
    const match=other.rows.find(r=>r[0]===row[0]);
    if(!match)continue;
    for(const c of want.length?want:base.columns.slice(1)){
      const a=row[base.columns.indexOf(c)],b=match[other.columns.indexOf(c)];
      if(a&&b&&a!==b)result.push({label:row[0]+' · '+c,from:a,to:b});
    }
  }
  if(!result.length)return;
  return {from:(base.title==='조퇴'?'평시':base.title)+' ('+base.page+'쪽)',to:(other.title==='우천 시 가중 처벌'?'우천':other.title)+' ('+other.page+'쪽)',rows:result.slice(0,4)};
}

export function buildReview({sections,topics,facts,review},modelAnswer){
  const rain=has(topics,'우천')||has(topics,'가중 처벌');
  const leaving=has(topics,'조퇴');
  const comparison=rain&&leaving?compareTables(sections,facts):null;
  const main=sections.find(s=>s.id===(leaving?'6.0':rain?'6.1':''))||sections[0];
  const text=sections.flatMap(s=>s.lines).join(' ');
  const phone=leaving&&has(facts,'전화')&&!has(facts,'출근 후');
  const proof=leaving&&text.includes('당일 진단서');
  const joint=phone&&/대기 바꿈 정지/.test(text)&&text.includes('벌당');
  const subject=main.id==='8.1'?topics.find(t=>t.endsWith('당번')&&t!=='당번')||main.title:main.title;
  const topic=(rain&&leaving?'우천 시 ':'')+(phone?'전화 조퇴':leaving&&has(facts,'출근 후')?'출근 후 조퇴':subject);
  const records=['당시 적용된 수칙과 변경 공지','조치 사유와 기간을 받은 문자나 공지'];
  if(rain)records.unshift('그날의 우천 운영 공지');
  if(leaving)records.push('예정된 바퀴 수가 보이는 배치표와 조퇴 연락 시각');
  else if(/순번|출근|대기|배치|근무|지각/.test(text))records.push('당일 배치표와 출근·대기 지시 시각');
  if(proof)records.push('해당한다면 당일 진단서 제출 기록과 예외 검토 결과');
  if(/신청|댓글|취소/.test(text))records.push('신청·취소 시각과 접수 여부가 보이는 기록');
  if(review==='법적 쟁점')records.push('계약서와 실제 업무 지시·거절 시 처리 기록');
  const grounds=joint?'벌당과 대기 바꿈 정지를 함께 적용하는 이유와 각각의 산정 기준':'해당 조항과 제 상황에 적용하는 판단 기준';
  const extra=proof?'응급 상황이나 당일 진단서 제출 시 처리 기준도 함께 알려주시면 감사하겠습니다.':'예외가 있다면 필요한 자료와 재검토 요청 방법도 함께 알려주시면 감사하겠습니다.';
  const draft='안녕하세요. '+topic+' 관련해 확인을 부탁드립니다. '+grounds+'을 알려주실 수 있을까요? '+extra;
  let point;
  if(joint&&comparison)point='비 오는 날 전화로 조퇴하면 벌당과 대기 바꿈 정지가 모두 길어져요. 추가 당번을 서면서 일정 조정까지 어려워질 수 있다는 점이 가장 큰 부담이에요.';
  else if(joint)point='전화 조퇴는 벌당과 대기 바꿈 정지가 겹쳐서 이후 일정까지 조정하기 어려울 수 있어요.';
  else if(comparison)point='우천 때는 같은 조퇴라도 평소보다 부담이 커져요. 본인이 선택한 조퇴인지, 경기팀의 중단 지시였는지 먼저 구분해서 확인해 보세요.';
  else {
    const candidates=main.lines.filter(l=>l.length>6&&!l.startsWith('구분 |'));
    const line=candidates.find(l=>l.includes(subject)&&/벌당|정지|불가|금지|의무/.test(l))||
      candidates.find(l=>/벌당|정지|금지|경고|해제|불가|제한|누락|해야|않는다/.test(l))||candidates[0];
    point=topic+'에서 먼저 확인할 부분은 '+(line?'이 대목이에요. “'+line.slice(0,145)+(line.length>145?'…':'')+'”':'적용 기준이에요.')+' 같은 상황에 같은 기준을 썼는지, 예외를 검토했는지 확인해 보세요.';
  }
  if(proof&&phone)point+=' 당일 진단서를 냈다면 출근 후 조퇴로 바꿀 수 있는지 검토를 요청해 보세요. 자동 전환은 아니에요.';
  const legal=review==='법적 쟁점';
  const lead=review==='준비 자료'?topic+' 관련 자료는 아래 순서로 챙겨 두세요. 다른 사람의 개인정보는 가려 주세요.':
    review==='문의 문안'?'경기팀에 바로 물어볼 수 있게 '+topic+' 문의 문안을 적어 뒀어요.':
    (modelAnswer||point);
  return {answer:lead+(legal?'\n이 수칙만으로 적법성을 단정할 수는 없어요.':''),card:{
    topic,records:[...new Set(records)],draft,comparison,
    legal:legal?scopeNote.replace('이 수칙만으로 적법성을 판단하기는 어려워요. ',''):'',
    open:review==='준비 자료'||review==='문의 문안'?review:''
  }};
}
