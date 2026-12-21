import { asksCapabilities } from './didi-routes.mjs';
import { requestBoundary } from './didi-policy.mjs';
import { sensitiveInput } from './didi-guard.mjs';

// A guide is a set of reviewed, read-only paths through this app. The
// diagram, plain text and table share the same source. No question fragments,
// profile fields or model output become a node, action or navigation key.
const guides={
  overview:{
    title:'디디로 할 수 있는 일',root:'디디',
    summary:'오늘 할 일부터 한 달 정산까지, 궁금한 것부터 물어보세요.',
    branches:[
      ['근무 준비','순번과 출발 시각','골프장 날씨와 준비물'],
      ['일정 조정','휴무 날짜 비교','대바할 자리 찾기'],
      ['라운드 기록','카트·클럽 전후 사진 비교','근무일지 확인'],
      ['수입 관리','월별 수입과 지출 비교','목표 계산과 정산 PDF']
    ],
    next:[['근무 준비','하루 근무 준비를 마인드맵으로 보여줘'],['수입 관리','수입 관리 절차를 마인드맵으로 보여줘']]
  },
  day:{
    title:'하루 근무 준비',root:'근무하는 날',
    summary:'출발 전에는 본배치와 날씨를, 라운드 뒤에는 저장한 사진과 정산 내역을 확인해요.',
    branches:[
      ['출발 전','본배치와 백대기 시각 확인','예보에 맞춰 준비물 챙기기'],
      ['인수할 때','카트 번호 확인','카트와 클럽 사진 남기기'],
      ['반납할 때','반납 사진 남기기','인수 때 사진과 비교하기'],
      ['근무를 마치면','근무일지 확인','캐디피·팁·지출 확인']
    ],
    next:[['내일 순번','내일 근무 순번 알려줘'],['내일 준비물','내일 날씨랑 준비물 알려줘']]
  },
  swap:{
    title:'대바하는 방법',root:'대바',
    summary:'상대가 내 자리를 받아야 대바가 돼요. 먼저 두 분이 바꿀 날짜와 자리를 맞춰 보세요.',
    branches:[
      ['자리 확인','본배치에서 내 번호 확인','예상 순번은 바뀔 수 있어요'],
      ['상대와 합의','서로 바꿀 자리 확인','상대가 내 자리를 받는지 확인'],
      ['변경 남기기','배치표 글에 댓글 달기','또는 ‘순번 고치기’에 상대 이름 적기']
    ],
    menu:'board',menuLabel:'배치표'
  },
  rest:{
    title:'휴무 신청 순서',root:'휴무 신청',
    summary:'쉬어야 할 날짜를 고르면 신청 화면에서 직접 확인하고 신청해 주세요.',
    branches:[
      ['날짜 정하기','꼭 비워야 하는 날 확인','순번 계산기에서 근무 예상 확인'],
      ['신청하기','신청 화면에서 날짜와 종류 선택','내용을 직접 확인하고 제출'],
      ['결과 살피기','본인 신청 내역 확인','최종 근무는 본배치에서 확인']
    ],
    menu:'ask',menuLabel:'신청 화면'
  },
  photos:{
    title:'카트·클럽 사진 비교',root:'전후 사진',
    summary:'같은 날의 같은 카트나 클럽을 골라 전후 사진을 나란히 살펴보세요.',
    branches:[
      ['기록 찾기','날짜로 라운드 찾기','날짜가 기억나지 않으면 카트 번호로 찾기'],
      ['사진 고르기','카트 인수와 반납','클럽 시작 전과 끝난 뒤'],
      ['비교하기','두 사진을 나란히 확인','궁금한 사진을 눌러 확대']
    ],
    next:[['오늘 전후 사진','오늘 카트와 클럽 전후 사진 비교해 줘']]
  },
  income:{
    title:'수입과 지출 살펴보기',root:'내 정산',
    summary:'어느 달에 차이가 났는지 보고, 그달의 근무 기록과 지출을 함께 확인해 보세요.',
    branches:[
      ['총수입','캐디피와 팁 더하기','월별 그래프로 흐름 보기'],
      ['순수익','총수입에서 지출 빼기','지출 항목 확인하기'],
      ['차이가 난 달','근무일 수와 팀 수 비교','달력의 근무·휴무 기록 확인'],
      ['목표와 정산서','월 목표까지 남은 금액 확인','필요한 기간의 수익 PDF 받기']
    ],
    next:[['월별 수입','지금까지 내 수입을 월별 그래프로 보여줘'],['이번 달 지출','이번 달 지출 알려줘']]
  }
};
const diagram=/마인드맵|mindmap|생각지도|기능지도|개념도|흐름도|순서도|관계도|그림으로|도식|시각화/;
const table=/(?<!배치|순번|정산|시간|근무|신청)표(?:로|형태|를만들)/;
const guide=/방법|절차|흐름|사용법|이용법|하는법|어떻게|요령|과정|가이드|안내|순서|필요한일/;
const privateOrAction=/누구|누가|추천|후보|담당자|다른사람|타인|명단|신청자|사유|연락|보내|제출해|등록해|지워|수정해|신청해|신청좀|열어|대신해|저장해|바꿔줘|지말|지마(?!인드맵)|말고|빼고|기억해|확인해|조회해/;
const record=/\d|오늘|어제|내일|모레|지난|다음|이번|올해|작년|이달|그달|그날|그때|요일|주말|아까|방금|누적|전체기록|월별|시간별|지금까지|현재|내역|나의|내가|얼마|몇|왜|원인|낮|줄었|늘었|적어|많아|추이|차이|가능성|확률|결과/;

export function guideMap(question,menus){
  if(typeof question!=='string'||question.length>160)return;
  const s=question.normalize('NFKC').toLowerCase().replace(/[\s!?,.~…]/g,'');
  if(!diagram.test(s)&&!table.test(s)||privateOrAction.test(s)||record.test(s)||
     sensitiveInput(question)||requestBoundary(question))return;

  const explain=guide.test(s);
  let key;
  if(/대바|대기바꿈/.test(s)&&explain)key='swap';
  else if(/휴무신청|휴무를?신청/.test(s)&&explain)key='rest';
  else if(/(?:근무|출근|라운드)(?:전(?:에)?|할때)?준비|하루근무|하루일과|근무할때|근무전후/.test(s))key='day';
  else if(/전후사진|사진비교|사진을?비교|사진찾/.test(s)&&explain)key='photos';
  else if(/수입|수익|정산|지출/.test(s)&&explain&&/관리|분석|보는|살펴|확인|정산|비교/.test(s))key='income';
  else if(asksCapabilities(s)||/^디디(?:의)?(?:마인드맵|mindmap)/.test(s)||
    /^(?:디디야?|리버힐|캐디|이|우리|앱|의|전체|주요|가능한)*(?:기능|사용법|도움말|할수있는일)/.test(s))key='overview';
  if(!key)return;
  const g=guides[key];
  const branches=g.branches.map(([label,...items])=>({label,items}));
  const rows=branches.map(({label,items})=>[label,items.join('\n')]);
  const presentation={
    title:g.title,summary:g.summary,columns:[key==='overview'?'기능':'구분','살펴볼 내용'],rows,
    map:{root:g.root,branches},defaultView:diagram.test(s)?'map':'table'
  };
  const answer=[g.summary,...branches.map(({label,items})=>label+' · '+items.join(' / '))].join('\n');
  const out={source:'local',answer,context:{intent:'help'},presentation};
  if(g.next)out.followups=g.next.map(([label,question])=>({label,question}));
  if(g.menu&&Array.isArray(menus)&&menus.includes(g.menu))
    out.choices=[{id:g.menu,menu:g.menu,label:g.menuLabel}];
  return out;
}
