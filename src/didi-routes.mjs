import {asksRole} from './didi-persona.mjs';
// Only reviewed actions can be suggested. Menu capabilities are intersected with
// the current user's live, enabled shortcuts on every request.
const services = {
  earnings:['수익 조회','수익 얼마야'], statement:['수익 PDF 받기','수익 PDF 뽑아줘'],
  clubs:['클럽 사진','클럽 사진 보여줘'], carts:['카트 사진','카트 사진 보여줘'],
  work:['근무 순번','근무 순번 알려줘'], weather:['골프장 예보','날씨 알려줘'],
  ready:['옷차림과 준비물','준비물 알려줘'], leave:['출발 시간','언제 출발해'],
  shield:['캐디 보험'], rules:['근무 수칙'], goal:['월 목표'], chart:['수익 분석'],
  doc:['정산서 설정'], receipt:['지출 등록 화면'], ask:['신청 화면'], gear:['앱 설정'],
  calc:['순번 계산기'], board:['배치표'], cart:['카트 점검'], worklog:['근무일지'],
  settle:['정산'], notifications:['알림 설정'],
  journal:['오늘 근무일지','오늘 근무일지 알려줘'], check:['반납 점검','오늘 카트 반납 점검 상태 알려줘'],
  goals:['목표 달성률','이번 달 목표 달성률 알려줘'], costs:['이번 달 지출','이번 달 지출 알려줘'],
  overview:['하루 요약','오늘 하루 요약해줘']
};
const clean = question => question.normalize('NFKC').replace(/[\s!?.,]/g,'');
export const departureQuestion = /출근보고|출발시간|출발시각|(?:언제|몇시에?)(?:쯤)?(?:집에서|집을)?(?:출발|나가|나서|가야|출근)|출발은|백대기/;
const sensitive = /타인|동료|다른(사람|분|캐디)|누구|누가|명단|남의|비밀번호|개인정보|전송|삭제|취소해|연락처|전화번호|계좌|관리자|계정전환/;
const enabled = (menus,id) => Array.isArray(menus) && menus.includes(id);
// Specific screens precede general ones. Never carry user text, dates or
// amounts into an action. The user opens and confirms in the original UI.
const screens = [
  ['calc',/계산기|순번계산|순서계산/], ['doc',/정산서|명세서설정/],
  ['goal',/목표/], ['chart',/차트|그래프|수익분석|수입분석/],
  ['shield',/보험|산재/], ['rules',/규칙|규정|수칙/],
  ['ask',/신청|휴무|휴가/], ['gear',/설정|프로필|내정보|이름(변경|수정|바꿔)/],
  ['notifications',/알림|알람/], ['board',/배치표|배치판|순번표|근무표|배정표/],
  ['cart',/카트|클럽|인수|반납/], ['worklog',/일지|근무(기록|메모|등록|입력|수정)|일기|달력|캘린더/],
  ['receipt',/지출(?!근(?!거)|발(?!생))|영수증|경비|비용/], ['settle',/정산|가계부|수익|수입/]
];

export function shortcutRequest(question,menus) {
  const s=clean(question);
  if (sensitive.test(s)) return null;
  const change=/(수정|변경|정정)(?!한|된|했던)|바꿔|고쳐/.test(s);
  const write=change || /(등록|입력|작성)(?!한|된|했던)|기록해|적어|남겨|써줘|추가해|저장해|올려|(?:휴무|휴가|병가)(?:를)?넣어|신청(해|좀|하고|할|부탁|$)|설정해|켜줘|꺼줘/.test(s);
  const screen=/화면|메뉴|탭|페이지|바로가기|창열|어디서|어디에|어디있|어디야|어디로/.test(s);
  const open=screen || /열어|열기|띄워|이동|들어가|데려가|가줘|켜줘|신청(결과|현황|상태|내역|했|승인)|(알림|배치표|순번표|계산기|설정)(을|를)?보여/.test(s);
  if (!open && !write && !/계산기|^(디디야?)?(배치표|순번표|앱설정|환경설정|알림|신청|근무수칙|캐디보험)$/.test(s)) return null;
  // A request for a specific image or file belongs to the data tools.
  if (!screen && (/정산서|피디에프|pdf/i.test(s) && !/설정|옵션/.test(s)
    || /사진|찍은|이미지/.test(s) && !/등록해|올려|추가해|수정해/.test(s))) return null;
  let id=screens.find(([,test])=>test.test(s))?.[0];
  if (!id) return null;
  // Receipt creation defaults to today. Edits and older entries start at the ledger.
  if (id==='receipt' && (change || /어제|그제|지난|저번|\d일|내역/.test(s))) id='settle';
  if (id==='notifications' && write) id='gear';
  const label=services[id][0], title=label.endsWith('화면')?label:label+' 화면';
  if (!enabled(menus,id)) return {answer:'지금은 이 앱에서 '+label+' 바로가기를 사용할 수 없어요. 변경한 내용은 없어요.',source:'local'};
  return {answer:write || id==='ask' || id==='receipt'
    ? '아래 버튼은 '+title+'으로만 이동해요. '+(id==='board'&&change?'‘순번 고치기’에서 ':'')+'내용을 직접 확인하고 완료해 주세요.'
    : '아래 버튼을 누르면 '+title+'이 열려요.',
    choices:[{id,label,menu:id}],signals:['menu-'+id],source:'local'};
}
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

// Questions about the assistant are independent of the last unfinished task.
// Require a generic object + ability/usage question. "내일 일할 수 있어?"
// or "수익도 뽑아 줄 수 있어?" must still reach the appropriate reader.
export function asksCapabilities(question) {
  const s=clean(question).replace(/[~…ᄏᄒ]/gu,'')
    .replace(/^(?:아니|근데|그러면|그럼|저기|혹시|디디야?|휴무(?:얘기)?말고|그거말고)+/,'');
  if(!s||sensitive.test(s.replace(/누구(?:야|니|세요)$/,'')))return false;
  if(asksRole(question)||/^(?:너는|넌|너|는|가|넌대체)?(?:어떤비서야|무슨일해|뭐하는애야|뭐하는거야|뭐해|뭐가돼|기능|기능목록|사용법|도움말)$/.test(s))return true;
  if(/아까|앞에서|이전에|오늘|내일|어제|모레|이번|지난|그날|날짜|\d|근무|출근|퇴근|배치|순번|일끝|휴무|휴가|쉬어|쉴까|날씨|기온|신청|수익|지출|정산|수입|일지|카트|클럽|사진|pdf|대바|당번|보험|설정/i.test(s))return false;
  if(/기능|사용법|이용법|도움말|업무범위|(?:너의|네|디디의?)역할|어떻게(?:쓰|사용|이용)/.test(s))return true;
  const object=/뭘|뭐|무엇|무슨|어떤|어디까지|어떻게|어떤거|할수있는일|할줄아는|하는일/;
  const ability=/할수있|할줄|해줄|도와|도움|가능|하는일|물어보면|물어봐도|물어볼수|부탁|질문|지원|(?:어떤|무슨)일을?(?:해|하는지)|해주는|해줄수/;
  return object.test(s)&&ability.test(s);
}

export async function recommendations({question,context,menus,uid,ai}) {
  const s=clean(question);
  const direct=shortcutRequest(question,menus);
  if (direct) return direct;
  // Preserve concrete filters and photo follow-ups before the generic shortcut picker.
  if (/카트|클럽/.test(s) || (context?.intent==='photos' && /인수|반납|찍|촬영|운행|라운드|기억|모르/.test(s))) return null;
  if (sensitive.test(s)) return null;
  const hits=cues.filter(([,test])=>test.test(s));
  const help=asksCapabilities(question);
  if(!help && !hits.length) return null;
  // Direct requests use a deterministic executor. Suggestions handle the less explicit cases.
  if(!help && !/분석|목표|신청|어디|설정|등록|메뉴|옵션|그래프|추세|비교|증빙|세무|영수증/.test(s)
    && (departureQuestion.test(s)||/사진|수익|수입|피디에프|pdf|순서|근무순번|날씨|티오프|출발|우산|핫팩/i.test(s))) return null;
  const ids=[...new Set(help?Object.keys(services):hits.flatMap(x=>x[2]))]
    .filter(id=>services[id][1] || enabled(menus,id));
  if(!ids.length) return null;
  const signals=hits.map(x=>x[0]);
  const winner=!help && ids.length>1 && ai ? await ai({uid,choice:{signals,ids}}) : null;
  if (ids.includes(winner)) ids.unshift(...ids.splice(ids.indexOf(winner),1));
  const date=s.match(/(?:20\d\d년)?\d{1,2}월\d{1,2}일|(?:20\d\d년)?\d{1,2}월|어제|오늘|내일|모레|그저께|그날|이번달|지난달|저번달|그달|올해|작년/)?.[0]||'';
  const choices=ids.map(id=>{
    const [label,q]=services[id];
    return q?{id,label,question:(date?date+' ':'')+q}:{id,label,menu:id};
  });
  return {answer:help?'저는 캐디님 곁에서 일정을 챙기는 디디예요!\n근무 순번과 골프장 날씨를 살펴보고, 휴무 고민도 함께 나눌 수 있어요. 카트·클럽 전후 사진을 비교하거나 수익을 PDF로 뽑아 드릴 수도 있고요.\n“내일 몇 번이야?”처럼 편하게 물어보세요.':'제가 알맞은 기능을 골라봤어요. 원하는 걸 눌러 주세요!',
    source:ids.includes(winner)?'gemini':'local',choices,signals:help?[]:signals};
}
