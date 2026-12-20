// Only reviewed actions can be suggested. Menu capabilities are intersected with
// the current user's live, enabled shortcuts on every request.
const services = {
  earnings:['수익 조회','수익 얼마야'], statement:['수익 PDF 받기','수익 PDF 뽑아줘'],
  clubs:['클럽 사진','클럽 사진 보여줘'], carts:['카트 사진','카트 사진 보여줘'],
  work:['근무 순번','근무 순번 알려줘'], weather:['골프장 예보','날씨 알려줘'],
  ready:['옷차림과 준비물','준비물 알려줘'], leave:['출발 시간','언제 출발해'],
  shield:['캐디 보험'], rules:['근무 수칙'], goal:['월 목표'], chart:['수익 분석'],
  doc:['정산서 설정'], receipt:['지출 등록 화면'], ask:['신청 화면'], gear:['앱 설정']
};
// All signals are fixed public concepts. No user-entered string, URL, or actual date leaves the app.
const cues = [
  ['증빙',/세무|세금|신고용|소득|제출|증빙|종소세|출력물|종이로|프린트|인쇄물|증명서|서류|발급|명세서/,['statement','earnings','doc']],
  ['수입',/벌이|얼마벌|얼마찍|얼마모|얼마들어|들어온돈|번거|번걸|벌어들|통장|월급|정산금|내돈|일당|돈이얼마/,['earnings','statement','chart']],
  ['추세',/비교|추세|그래프|분석|통계|얼마늘|잘벌|어느달|차트/,['chart','earnings','goal']],
  ['목표',/목표|얼마남았|얼마더벌|달성|채우려면/,['goal','chart','earnings']],
  ['영수증',/영수증|지출등록|지출입력|경비등록|쓴돈|돈쓴|썼는데/,['receipt','doc','earnings']],
  ['클럽',/골프채|채사진|채확인|골프백|캐디백|백사진|클럽확인|장비|채찍/,['clubs','carts']],
  ['반납',/반납|차량|차사진|차반납|인수할|운행|차찍|카트확인/,['carts','clubs']],
  ['촬영',/찍었던|찍어둔|촬영|찍은거|찍어놓|찍은걸|찍었던거/,['clubs','carts']],
  ['날씨',/하늘|내릴까|기상|젖을까|비소식|비올까|눈소식|날이좀|햇살|얼어/,['weather','ready']],
  ['복장',/따뜻하게|껴입|겹쳐입|외투|옷좀|차림|입을까|옷가지|복장|가방싸/,['ready','weather']],
  ['순서',/일갈|나가나|뛸수|내자리|돌수|배정|일하러|라운드있|자리있|돌아와/,['work','leave']],
  ['이동',/길을나|집을나|출발시각|언제떠나|차막|백대기|나서야/,['leave','work']],
  ['보험',/보험|산재|보장/,['shield','rules']],
  ['규정',/규칙|규정|복무|수칙|규율|수칙|지각기준/,['rules','shield']],
  ['신청',/휴무신청|휴가신청|신청화면|신청하는곳|신청어디/,['ask','rules']],
  ['환경설정',/설정어디|환경설정|설정열|이름등록|프로필|알림설정|내정보/,['gear','rules']],
  ['문서옵션',/정산서설정|정산서메뉴|정산서어디|정산서옵션/,['doc','statement']]
];

export function decisionPrompt(choice) {
  if (!Array.isArray(choice?.signals)||!Array.isArray(choice?.ids)) return null;
  const hints=cues.filter(([key])=>choice.signals.includes(key)).map(([key])=>key);
  const allowed=Object.keys(services).filter(id=>choice.ids.includes(id));
  if (!hints.length||!allowed.length) return null;
  return {allowed, prompt:'캐디가 쓸 앱 기능을 골라요. 단서와 가장 맞는 기능 코드 하나만 답해요. 문서가 필요하면 조회보다 발급을 우선해요.\n단서 '+hints.join(', ')+'\n'+allowed.map(id=>id+' '+services[id][0]).join('\n')};
}

export async function recommendations({question,context,menus,uid,ai}) {
  const s=question.normalize('NFKC').replace(/[\s!?.,]/g,'');
  // Preserve concrete filters and photo follow-ups before the generic shortcut picker.
  if (/카트|클럽/.test(s) || (context?.intent==='photos' && /인수|반납|찍|촬영|운행|라운드|기억|모르/.test(s))) return null;
  if (/타인|동료|다른사람|누구|명단|남의|비밀번호|개인정보|전송|삭제|취소해|대신신청|신청해줘|연락처/.test(s)) return null;
  const hits=cues.filter(([,test])=>test.test(s));
  const help=/^(디디야?)?(도움말|뭐가돼|기능|기능목록|어떤기능이있어|뭐할수있어|뭐해줄수있어|뭘해줄수있어|뭘할줄알아|사용법)$/.test(s);
  if(!help && !hits.length) return null;
  // Direct requests use a deterministic executor. Suggestions handle the less explicit cases.
  if(!help && !/분석|목표|신청|어디|설정|등록|메뉴|옵션|그래프|추세|비교|증빙|세무|영수증/.test(s)
    && /사진|수익|수입|피디에프|pdf|순서|근무순번|날씨|티오프|출발|우산|핫팩/i.test(s)) return null;
  const ids=[...new Set(help?Object.keys(services):hits.flatMap(x=>x[2]))]
    .filter(id=>services[id][1] || (Array.isArray(menus)&&menus.includes(id)));
  if(!ids.length) return null;
  const signals=hits.map(x=>x[0]);
  const winner=!help && ids.length>1 && ai ? await ai({uid,choice:{signals,ids}}) : null;
  if (ids.includes(winner)) ids.unshift(...ids.splice(ids.indexOf(winner),1));
  const date=s.match(/(?:20\d\d년)?\d{1,2}월\d{1,2}일|(?:20\d\d년)?\d{1,2}월|어제|오늘|내일|모레|그저께|그날|이번달|지난달|저번달|그달|올해|작년/)?.[0]||'';
  const choices=ids.map(id=>{
    const [label,q]=services[id];
    return q?{id,label,question:(date?date+' ':'')+q}:{id,label,menu:id};
  });
  return {answer:help?'디디가 도와드릴 수 있는 일이에요. 원하는 걸 눌러 보세요!':'제가 알맞은 기능을 골라봤어요. 원하는 걸 눌러 주세요!',
    source:ids.includes(winner)?'gemini':'local',choices,signals:help?[]:signals};
}
