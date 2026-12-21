// This vocabulary is the only bridge from the private interpreter to Gemini.
// Never include a user-supplied string, a slot value, a previous reply or an app record.
export const concepts=[
  '순번배치','앞사람','추가팀','출발시각','기온날씨','옷차림','우천대비','바람',
  '근무기록','당번','개인메모','장비점검','주행거리','월목표','부별내역',
  '번돈','쓴돈','남은돈','팁제외','서류발급','차량번호','카트','골프채','촬영물','전후대조',
  '화면이동','신청','보험','수칙','계산기','알림','설정','수익분석','지출등록',
  '휴무판단','출근준비','정산점검','대상모름','지원외','다른회원','실제변경'
];
export const menuTitles={
  board:'배치표',cart:'카트 점검',worklog:'근무일지',settle:'정산',notifications:'알림 설정',
  calc:'순번 계산기',shield:'보험',rules:'근무 수칙',goal:'목표 설정',chart:'수익 분석',doc:'정산서 설정',
  receipt:'지출 등록',ask:'신청',gear:'앱 설정'
};
// id, public description, permissible evidence, execution parameters.
// Multiple tools can share a reader. No executable name comes from a prompt.
export const catalog=[
  ['work','본배치와 가배치, 계산기의 예상 조 순서와 근무 가능성 (오늘부터 11일 후까지)',['순번배치']],
  ['timeoff','쉬어야 할지 판단할 때 내 신청 상태와 신청 인원, 근무 예상, 쉬려는 이유를 함께 확인',['휴무판단']],
  ['prepare','출근 준비 판단에 근무·출발·예보·준비물을 함께 조회',['출근준비']],
  ['review','이번 달 지출 후 수익과 목표 진척을 함께 확인',['정산점검']],
  ['ahead','내 앞에 대기하는 인원',['앞사람']],
  ['gap','내 차례까지 더 필요한 팀 수',['추가팀']],
  ['leave','집에서 출발할 때와 출근 시각',['출발시각']],
  ['weather','골프장 일예보 8일, 풍속 오늘과 내일',['기온날씨','바람']],
  ['gear','기온별 복장과 준비물',['옷차림']],
  ['rain','우산·우비 필요 여부',['우천대비']],
  ['journal','근무했던 부, 코스, 티오프 및 근무일수',['근무기록']],
  ['duty','당번이나 벌당의 기록과 시간',['당번']],
  ['memo','내가 남긴 일지 메모와 기분',['개인메모']],
  ['check','반납·충전·개인 장비 점검 여부',['장비점검']],
  ['mileage','운행 거리 및 예상 유류비',['주행거리']],
  ['goal','월 수입 목표 진행률, 남은 금액',['월목표']],
  ['breakdown','부별로 나눠 본 캐디피',['부별내역']],
  ['costs','지출 총액과 항목별 상세',['쓴돈']],
  ['pay','총수입, 팁, 캐디피 정산',['번돈','팁제외','서류발급']],
  ['net','지출까지 차감한 실수입',['남은돈','쓴돈'],'pay'],
  ['pdf','정산서를 PDF로 만들어 받기',['서류발급'],'pay'],
  ['number','탔던 카트 번호 확인',['차량번호'],'gallery'],
  ['carts','카트 인수·반납 사진',['카트','촬영물','전후대조'],'gallery'],
  ['clubs','클럽 확인 사진',['골프채','촬영물','전후대조'],'gallery'],
  ['compare','같은 대상의 전과 후 사진을 나란히 대조',['전후대조'],'gallery']
].map(([id,title,evidence,reader=id])=>({id,title,evidence,reader}));

export function menuIds(menus) {
  return Object.keys(menuTitles).filter(key=>Array.isArray(menus)&&menus.includes(key));
}
export function planSpec({topics,menus,follow}={}) {
  if(!Array.isArray(topics)||!topics.length||topics.length>12||topics.some(t=>!concepts.includes(t))) return null;
  if(topics.some(t=>['대상모름','지원외','다른회원','실제변경'].includes(t))) return null;
  const actions=catalog.map(t=>[t.id,t.title]);
  for(const key of menuIds(menus)) actions.push(['open_'+key,menuTitles[key]+' 화면 열기']);
  const allowed=[...actions.map(x=>x[0]),'clarify'];
  const prompt='너는 골프장 캐디 앱 디디의 기능 선택 담당이야. 이 버전에서 쓸 수 있는 도구 목록을 읽고 요청을 해결할 최소 도구들을 모두 골라. 답을 직접 작성하지 마. 읽기는 조회를 우선하고, 입력·신청·화면 이동은 열기만 가능해. 관련 없는 도구는 고르지 마. 확신이 없으면 clarify 하나만. 서류는 pdf, 실수입은 net, 둘 다 요청하면 둘 다 선택해. 전후 비교는 compare와 해당 사진 도구를 고르고 종류 미지정이면 두 종류 모두.\n'
    +actions.map(([id,label])=>id+' '+label).join('\n')+'\n요청 주제: '+topics.join(', ')+(follow===true?' (후속 질문)':'');
  const schema={type:'OBJECT',properties:{tools:{type:'ARRAY',items:{type:'STRING',enum:allowed},minItems:1,maxItems:7}},required:['tools']};
  return {allowed,prompt,schema};
}
export function validTools(result,spec) {
  if(!spec||!result||Object.keys(result).join()!=='tools'||!Array.isArray(result.tools)) return null;
  const tools=result.tools;
  return tools.length&&tools.length<=7&&new Set(tools).size===tools.length&&tools.every(x=>spec.allowed.includes(x))?tools:null;
}
