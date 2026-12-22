// Reviewed Korean sources. The model cannot introduce authorities or links.
// Resolve URLs only by ID at the display boundary.
import {extended,extendedTopic,issueFor,issueAnswer} from './didi-legal-issues.mjs';
const library={
 status:{label:'대법원 2011다78804 · 캐디 근로자성',url:'LSW/precInfoP.do?precSeq=205595',
   note:'이 사건 캐디들은 근로기준법상 근로자로 인정되지 않았지만 노동조합법상 근로자성은 인정됐어요. 다른 골프장에도 같은 결론이 난다고 볼 수 없어요. 계약 명칭보다 업무 지시, 시간·장소의 구속, 보수와 실제 운영을 살펴야 해요.'},
 discipline:{label:'근로기준법 제23조 · 징계 제한',url:'lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1034322483',
   note:'이 조항이 적용되는 근로관계라면 해고·정직·감봉 등 징벌에는 정당한 이유가 필요해요. 근로자성, 사업장 적용 범위와 실제 조치의 성격부터 확인해야 해요.'},
 penalty:{label:'근로기준법 제20조 · 위약 예정',url:'lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1033332337',
   note:'근로계약에 이 조항이 적용된다면 계약 불이행에 대한 위약금이나 배상액을 미리 정할 수 없어요. 실제 발생한 손해에 대한 별도 청구와 구분해요.'},
 wage:{label:'근로기준법 제43조 · 임금 지급',url:'LSW/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1034322945',
   note:'근로기준법상 임금이라면 전액을 직접 지급하는 것이 원칙이에요. 법령이나 단체협약상 공제 근거 등을 확인하고, 고객이 직접 주는 캐디피를 바로 임금으로 전제하지 마세요.'},
 civil:{label:'민법 제398조 · 배상액의 예정',url:'lsLinkProc.do?joNo=039800&lsNm=%EB%AF%BC%EB%B2%95&mode=11',
   note:'민사계약에서 손해배상액을 미리 정한 경우 그 금액이 부당하게 과다하면 법원이 감액할 수 있어요. 모든 벌금이나 징계에 자동으로 적용되는 규정은 아니에요.'}
};
export const baseKeys=Object.keys(library);
Object.assign(library,extended);
export const legalKeys=Object.keys(library);
export const lawPrompt=[
 '너는 캐디님의 업무 상담을 돕는 디디야. 법적 쟁점을 조건부로 쉽게 설명하고 실제 대응을 도와줘. 친근한 한국어 해요체로 3~5문장, 핵심 판단 기준부터 말해. 모델이나 시스템, 작동 상태를 언급하거나 변호사를 자처하지 마.',
 '사내 규칙과 법률은 구분해. sections가 있으면 수칙 개정안의 관련 내용만 참고해. 법 해석은 law의 자료 범위로 한정해. 다른 사업장 판결이나 캐디의 근로자성을 일괄 적용하지 말고 실제 지휘, 보수와 적용 요건을 짚어.',
 '주장에 유리하거나 불리한 사실, 부족한 자료, 다음 행동 중 상황에 맞는 것을 제시해. 근거가 없으면 확인할 계약 문구, 증거, 상담 질문을 구체화해. 죄의 성립, 합법·위법, 승소, 의무를 확정하지 마.',
 '조문번호, 사건번호, 링크, 금액, 기한을 새로 쓰지 마. 원문 링크는 앱이 붙여. JSON {"answer":"답변","lawRefs":["실제로 사용한 law의 id"],"draft":"상대방에게 사실과 근거를 정중하게 확인하는 두 문장"}로만 답해. 관련 자료가 없으면 lawRefs는 빈 배열로 줘.'
].join('\n');
export function legalTopic(q,previous,choice){
  const previousLegal=previous?.topics?.includes('법률 상담')||previous?.facts?.includes('법적 쟁점');
  const direct=extendedTopic(q);
  if(direct)return direct;
  const continuing=previousLegal&&issueFor(previous.facts||[]);
  if(continuing&&['guest','staff'].includes(continuing.keys[0])){
    const correction=q.split(/말고|아니라|아니고/).at(-1);
    if(/상사|팀장|동료|경기과/.test(correction)&&/였|이야|이었|한테당/.test(correction))return ['staff','status'];
    if(/고객|손님/.test(correction)&&/였|이야|이었|한테당/.test(correction))return ['guest','status'];
  }
  if(continuing&&!/우천|조퇴|휴무|휴가|근무지원|정산|사진비교|찾근|스페어|수칙|다른질문|말고|소득세|위약금|임금|벌당|날씨|카트사진|해고|퇴직금|명예훼손|고소|대바|당번|출근보고/.test(q)&&
      /^(?:그|이거|그러|만약|어디|뭘|뭐|다시|더|제출|증거|자료|증빙|문의|문안|준비|어떤|신고|관련|근거|법령|조문|원문|신청|몇조|누구한테|어떻게|문자|보낼|대응)/.test(q))
    return continuing.keys.includes('bully')&&/신고|보복|불이익|조사/.test(q)?['report','bully','status']:previous.facts.filter(k=>legalKeys.includes(k));
  if(/성희롱|성추행/.test(q))return [];
  const related=previousLegal&&!continuing&&/^(그럼|그건|그러면|이때|그런데|만약|그거|그게|이거|근데|아까|그걸|더|좀|문안|증거|어디|무슨|어떻게|내가|뭐라|상담|준비|법|이의|다시|그래서|계약서|카톡|문자|녹취|경기팀|경기과|뭘|문의|메시지|근거|확인할|챙길)/.test(q);
  const explicit=/법적|법률|법상|법을어|노동위원회|고용노동부|퇴직금|체불|임금공제|노동조합|근로자일|해고당|해고통|정당한해고|부당한징계|부당한대우|배상해야|(?<!방|기|문|요)법(?:으로|에)|개인정보보호법|법조|관련법|위법|불법|합법|적법|판례|노동법|근로기준법|민법|형법|노무사|변호사|근로자성|근로계약|부당해고|부당징계|노동청|손해배상|배상책임|소송|고소|형사처벌|위약금|임금체불|근로자야|노무제공자|성희롱|직장내괴롭힘|강제퇴사|산재|법원|법령|계약위반|명예훼손|강제로.*(?:빼|공제|차감|물어)|(?:벌금|공제|해고|해촉|벌당).*(?:되나|돼|맞아|가능|부당|정당)/.test(q);
  if(!explicit&&choice?.review!=='법적 쟁점'&&(!related||/소득세|종소세|날씨|사진|수입목표|정산서/.test(q)||
     choice&&!choice.review&&!choice.topics.some(t=>previous?.topics?.includes(t))))return;
  const keys=new Set();
  if(/징계|벌당|지각|조퇴|해고|해촉|해임|해지|제명|출근정지|정직|감봉|퇴사|경고|배제|배치제외|불이익/.test(q))keys.add('discipline');
  if(/위약|벌금|배상|변상|물어내|물어줘|벌과금|벌칙금/.test(q)){keys.add('penalty');keys.add('civil');}
  if(/체불|급여|임금|캐디피|공제|차감|떼어|떼가|돈을빼/.test(q))keys.add('wage');
  if(related||choice?.review==='법적 쟁점'){
    for(const key of baseKeys)if(previous?.facts?.includes(key))keys.add(key);
    if(choice?.topics?.some(t=>['지각','벌당번','조퇴','경고','대기 넘김'].includes(t)))keys.add('discipline');
  }
  if(keys.size||/근로자|노동|노무|근로|프리랜서|조합|캐디.*신분|경기과|수칙/.test(q))keys.add('status');
  return [...keys];
}
export function authorities(keys){
  return keys.filter(k=>legalKeys.includes(k)).map(id=>({id,...library[id]}));
}
export function legalResult(keys,result,choice,opening,q=''){
  const issue=issueFor(keys);
  const all=authorities(keys);
  const refs=result?.lawRefs?.length?all.filter(r=>result.lawRefs.includes(r.id)):all;
  const principal=all.find(r=>r.id==='penalty')||all.find(r=>r.id==='wage')||all[0];
  const focus=issue?.focus|| (keys.includes('wage')?'금액을 뺀 주체와 명목, 실제 정산 내역':keys.includes('penalty')?'미리 정한 금액인지 실제 손해를 계산한 것인지 보여 주는 자료':
    keys.includes('discipline')?'어떤 사유로 언제까지 배치에서 제외되거나 징계를 받는지 적힌 통보':'당시 상황과 상대방이 요구한 내용을 날짜순으로 적은 메모');
  const records=[focus,'당시 적용된 계약서와 관련 공지, 주고받은 문자 원본'];
  if(keys.includes('status'))records.push('누가 시간과 순번을 지정했고, 지시를 거절하면 어떤 일이 있었는지 보여 주는 기록');
  const draft=result?.draft||issue?.draft||'이번 조치가 어떤 사실과 규정에 근거한 것인지 서면으로 알려 주시겠어요? 제 입장을 설명할 방법과 재검토 절차도 안내 부탁드립니다.';
  const askActor=!issue&&/성희롱|성추행/.test(q)?'안전한 곳에서 당시 상황을 기록해 두세요. 대응 절차를 나눠서 볼게요. 상대가 고객이었나요, 함께 일하는 사람이었나요?':undefined;
  const answer=result?.answer||issueAnswer(keys,opening,q)||askActor||(principal?principal.note+'\n우선 '+focus+'부터 챙겨 두세요.':
    '지금 확인한 자료만으로는 이 문제의 법적 결론을 내리기 어려워요. 사건이 발생한 날짜, 상대의 요구와 실제 피해를 나눠 적어 두세요. 법률 상담에서 “제 상황에 적용되는 조항과 꼭 지켜야 할 기한이 있나요?”라고 확인해 보세요.');
  const card={topic:issue?.topic||choice?.topics?.[0]||'법률 상담',records,draft,open:opening,comparison:null};
  return {answer,card,law:{refs,notice:'일반적인 법률 안내예요. 사건 당시 법령과 계약을 확인하고, 중요한 결정 전에는 변호사나 노무사와 상의해 주세요.'}};
}
