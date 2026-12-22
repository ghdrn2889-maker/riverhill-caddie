// Public explanations only. No ledger, tax filing, or personal assessment.
// Sources: NTS calculation flow (7667), filing periods (8649), Income Tax Act §§14,55.
const notes={
  brackets:'종합소득세는 과세표준에 따라 구간이 나뉘어요. 더 높은 세율은 그 구간을 넘는 부분에만 붙어요.',
  basis:'캐디 수입이 사업소득이라면 수입에서 인정되는 필요경비를 빼고, 다른 종합소득과 합쳐 소득공제를 적용해야 과세표준이 나와요.',
  goal:'총수입 목표를 달성해도 바로 세율이 바뀌진 않아요. 사업소득이라면 필요경비와 소득공제 등을 반영해 봐야 해요.',
  period:'보통 다음 해 5월에 신고하는 건 전년도 1월부터 12월까지 번 소득이에요.',
  example:'국세청의 2025년 귀속 예시로 볼게요. 과세표준이 3,000만 원이면 처음 1,400만 원에는 6%, 나머지 1,600만 원에는 15%가 적용돼요. 총수입이 3,000만 원일 때의 계산은 아니에요.',
  costs:'앱에 기록한 지출이 전부 필요경비로 인정되는 건 아니에요. 업무에 쓴 내역과 영수증을 함께 확인해 두세요.',
  unknown:'실제 세금은 해당 연도의 소득과 인정 경비, 공제 내역이 있어야 계산할 수 있어요.'
};
const links={brackets:'세율 구간',basis:'과세표준',goal:'수입 목표와 구간의 관계',period:'귀속 연도와 신고 시점',example:'누진세 계산 예시',costs:'필요경비',unknown:'개인 세액 추정의 한계'};
const direct=/종합소득세|종소세|소득세|과세표준|과표구간|누진세|소득공제|필요경비|세율|세금|소득신고/;
const follow=/^(?:그럼|그러면|근데|그건|그게|아까|그거|이거|그렇게|그때|그중|예를|예로|예시|쉽게|다시|그돈|내경우|얼마|어떻게|왜|경비|공제|구간|초과|신고|비율)|(?:과세|번돈|전부|전체|금액|초과분|예시|예를들|수입|수익|비용|영수증|기름값|주유비|세액|몇퍼센트|신고일|사업소득)/;
export function taxTopic(q,previous){
  const prior=previous?.topics?.[0]==='종합소득세';
  const explicit=direct.test(q);
  if(!explicit&&(!prior||!follow.test(q)||/손님|고객|연습|계획|이번달|지난달|순수익|정산|일지|캐디피|출근|찾근|대바|조퇴|벌당|근무수칙|병가|휴무|백대기|사진|티오프|날씨|순번|카트번호|월별|pdf/.test(q)))return;
  if(/양도소득세|퇴직소득세|법인세|상속세|증여세|부가가치세|부가세|해외|상속|탈세|재산세|취득세|자동차세|원천징수|지방소득세|연말정산/.test(q))return;
  const items=[];
  const brackets=/구간|누진|세율|초과|몇퍼|높아|많아|늘어|오르|전부|전체/.test(q);
  const goal=/벌|목표|수익|수입|이상|찍어|넘으|넘어|만원|매출/.test(q);
  const period=/귀속|신고일|신고날|언제|기한|몇월|신고기간|내년|올해|작년|기간|마감/.test(q);
  if(brackets)items.push('brackets');
  if(goal)items.push('goal');
  if(period)items.push('period');
  if(/경비|영수증|기름값|주유비|지출|비용/.test(q))items.push('costs');
  if(/예시|예를|계산해봐|예로|숫자로/.test(q))items.unshift('example');
  if(!items.length&&prior&&/다시|쉽게|그럼|그거/.test(q)){
    for(const [key,fact] of Object.entries(links))if(taxContext(previous).includes(fact))items.push(key);
  }
  if(/과세|공제|어떻게|기준|뜻/.test(q)||!items.length)items.push('basis');
  if(/얼마|내야|계산해|세액|환급/.test(q))items.push('unknown');
  const keys=[...new Set(items)];
  const facts=keys.map(k=>links[k]);
  return {kind:'tax',topics:['종합소득세'],facts,keys,sections:[]};
}
export function taxReply(choice,result){
  const fallback=choice.keys.slice(0,3);
  return {answer:result?.answer||fallback.map(k=>notes[k]).join('\n'),guide:'income-tax',
    context:{topics:choice.topics,facts:choice.facts}};
}
export function taxContext(previous){
  return previous?.topics?.[0]==='종합소득세'&&Array.isArray(previous.facts)?
    previous.facts.filter(v=>Object.values(links).includes(v)).slice(0,4):[];
}
export function taxChoices(){
  return Object.entries(links).map(([id,topic])=>({id,topic,meaning:notes[id]}));
}
