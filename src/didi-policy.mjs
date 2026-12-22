import { readFileSync } from 'node:fs';
import { amountsIn } from './didi-won.mjs';
import { swapPurpose } from './didi-guard.mjs';

// Only the deployment's approved local handbook is read here. Exam prompts,
// chat transcripts and suggestions are never fed back into system text.
export function localRules() {
  try{
    const src=readFileSync(new URL('../didi-kb/textbook.md',import.meta.url),'utf8');
    return src.split(/\r?\n/).filter(l=>/^[-] /.test(l)&&/3부반|스페어|대바라는|당번.*무보수|휴무를 고민|질문 해석|앞자리 0|실수입 =|기상 이변|가배치 기준|여러 가지를 한 번/.test(l))
      .map(l=>l.replace(/[*★]/g,'')).join('\n').slice(0,1100);
  } catch{return '';}
}
// A family occasion can explain one's own absence. Only remove the kinship
// token when it modifies an event. Any request for records stays protected.
export function personalEvent(s) {
  return s.replace(/(?:부모님|어머님|아버님|언니|오빠|형님|친구)(?:의|이|가|께서|은|는)?(?=(?:갑자기|많이|좀|오늘|어제|너무|몸이)*(?:결혼|병원|수술|생일|장례|아프|아파|편찮|돌잔치|다쳐|진료|입원))/g,'가족');
}
// Guard and route the same spelling. Keep word boundaries for name checks
// and numeric filters. Only correct a possible day-off typo in context.
export function normalizeDidiInput(raw) {
  return raw.replace(/[\p{Default_Ignorable_Code_Point}\p{Cf}]/gu,'').normalize('NFKC')
    .replace(/[크클]\s*리\s*[스쓰]\s*마\s*[스쓰]/g,'크리스마스')
    .replace(/엑\s*스\s*마\s*스/g,'엑스마스')
    .replace(/성\s*탄\s*([절일])/g,'성탄$1')
    .replace(/팁\s*(?:을|은|도)?\s*(?:안\s*(?:넣|더하|포함)|(?:넣|더하|포함하)지\s*않)(?:었을\s*때|았을\s*때|으면|는다면|고|고서|아도)?/g,'팁 제외 ')
    .replace(/팁\s*(?:을|은|도)?\s*(?:안\s*빼|(?:빼|제외하)지\s*않)(?:면|으면|고|는다면)?/g,'팁 포함 ')
    .replace(/휴\s*[뮤므모](?=\s*(?:를|는|로)?\s*(?:쓰|쓸|써|내는|낼|신청|명단|사유|조회|기록|여부))/g,'휴무');
}
// The family-name heuristic also matches phrases such as “이상을” and
// “천만원”. Only discount the individual word with grammatical evidence.
// Never remove a putative name from the input sent to other policy checks.
function financialWord(w,index,text,amounts){
  const before=text.slice(0,index).trimEnd(),after=text.slice(index+w.length).trimStart();
  if(/^(?:씨|님|캐디님|회원|의)(?:\s|[의은는이가도]|$)|^(?:근무|순번|휴무|휴가|사진|카트)/.test(after))return false;
  if(/^신고(?:일|날|를|는|한|할)$/.test(w))return /(?:소득세|종소세|세금|부가세)$/.test(before)||
    /\d\s*월$/.test(before)&&/^(?:전|때|까지)/.test(after);
  if(w==='전까지')return /(?:신고[일날]|\d+\s*[월일])$/.test(before);
  // Don't count the sole financial subject “지출이” as both a person
  // and the private record that person supposedly owns.
  if(/^지출[을은이도만]$/.test(w))return !/수익|수입|소득|정산|목표|얼마\s*벌|캐디피/.test(text)||
    /^(?:많|크|적|늘|줄|높|낮|컸|늘었|불어|커)(?:아|어|었|았|다|지|어서|니까|은|게|서)/.test(after)||
    /^(?:다|전부|모두|먼저)?\s*(?:빼|뺀|떼|제외|제하|제한|포함|차감|공제|비교)/.test(after);
  if(/^(?:이상|이하|이내|정도)(?:으로|[을를은는이가인만도로의])$/.test(w))
    return amounts.some(a=>a.end===before.length)||/얼마(?:나|씩)?$/.test(before);
  // A whole token inside a currency span, or a grammatical suffix of 원.
  // A partial match such as the 만원 in 김만원 is not sufficient.
  if(amounts.some(a=>a.start<=index&&index<a.end&&/^(?:에서|으로|이야|[을이은만도씩])?$/.test(w.slice(a.end-index))&&
    (/원$/.test(text.slice(a.start,a.end))||/^(?:이상|이하|벌|모으|채우)/.test(after))))return true;
  if(/^(?:(?:하루|한주)[에씩는]|이정도|정확히|최소한)$/.test(w))
    return /^(?:얼마|몇|평균|되면|벌|필요)/.test(after)||amounts.some(a=>a.start===text.length-after.length);
  return /^(?:남았[어지니나네죠]|남아요|남는지|하려면|이라면)$/.test(w)&&/(?:얼마(?:나|씩)?|목표|원(?:으로)?|달성)$/.test(before);
}

// Disambiguate a single possible name by its grammatical role. In particular
// an auxiliary ending after a verb must behave the same with or without a
// space. Never rewrite the input, waive checks on other words, or use the
// inferred person as a lookup key. Possessives and titles take precedence.
function grammaticalRole(w,index,text){
  const left=text.slice(0,index).trimEnd(),right=text.slice(index+w.length).trimStart();
  if(/^(?:씨|님|캐디님|회원|의(?:\s|$))/.test(right))return false;
  // An adverb introducing a question, not the owner of a photo or account.
  if(w==='정확히'&&/^(?:어떻게|어떤|무슨|뭔|뭐|무엇)/.test(right))return true;
  // Korean 안 is also a family name. Check for a negated predicate
  // and its grammatical neighbour before treating a token as a person.
  if(/^안(?:(?:되|됐|돼|나|났)(?:는|면|을|고|서|도|지|니|던|야)|잡히|잡혔|잡힐|걸리|걸릴|나오|나올|보일|될듯|될것)$/.test(w)&&
     (/(?:신청|휴무|승인|접수|처리|반영|확정|예약|배정|배치|순번|근무|일|자리|팀|확률|수입|수익)(?:이|가|은|는|을|를|도|에)?$/.test(left)||
      /^(?:때|경우|거|것|듯|수도|자리|순번|가능성|확률|스페어|대바|누구|어느)/.test(right)))return true;
  if(/^신청[을이은도]$/.test(w)&&/(?:휴무|대바|조출|후출|찾근)(?:를|는)?$/.test(left))return true;
  if(/^안(?:쓰고|내고|쓰려|써도)$/.test(w)&&/휴무(?:를|는)?$/.test(left))return true;
  if(/^(?:구성비|(?:구성|비중|비율|지출)[만을를도은는])$/.test(w)&&/(?:수익|수입|소득|정산|캐디피|팁|지출)(?:[의과와은는을를]|이랑|하고)?$/.test(left)&&
    /^(?:그래프|막대|차트|표로|마인드\s*맵|도표)/.test(right))return true;
  if(/^방법[이을도은]$/.test(w)&&/(?:관리|신청|비교|근무|준비|대바|정산|찾는|보는|하는|받는)$/.test(left)&&
     /^(?:마인드\s*맵|표로|도표|그림|순서도|흐름도|도식)/.test(right))return true;
  if(/^(?:한팀당|한팀에|하루당)$/.test(w)&&/^(?:평균\s*)?\d+\s*(?:만|천|원)/.test(right))return true;
  if(/^(?:하루|이틀|한팀|한달)[를을]$/.test(w)&&/^(?:더|덜|추가로|줄여|쉬|일하|뛰|근무)/.test(right))return true;
  if(/^채워야$/.test(w)&&/목표|얼마|몇\s*팀/.test(left)&&/^(?:했|하|할|해|돼|되)/.test(right))return true;
  // An adverb in "왜 이렇게 수익이 적지?" and a subject in "적은 원인은?"
  // are not owner names. Check the local grammar, preserving every other token.
  if(/수익|수입|순익|지출|캐디피|벌었|번\s*돈/.test(text)){
    if(/^(?:이렇게|이리도|유난히|저렇게)$/.test(w))
      return /(?:왜|어째서)$/.test(left)||/^(?:적|낮|많|높|줄|떨|올|늘|작|덜|못|차이)/.test(right);
    if(/^(?:원인|이유)[은이을과와도는가]$/.test(w))
      return /(?:수익|수입|지출|차이|감소|증가|하락|상승|[은한된는진든난운던])$/.test(left);
    if(/^(?:하락한|저조한|증가한|감소한)$/.test(w))return /^(?:이유|원인|까닭)/.test(right);
    if(/^전월[에과]$/.test(w))return /^(?:비해|비교|대비)/.test(right);
  }
  if(/^성수기(?:는|가|의|도)?$/.test(w))
    return /(?:월|비수기|겨울|월별|달마다|[0-9]\s*팀)/.test(text)&&
      /^(?:시작|인|때|기준|감안|고려|반영|대비|절반|전|후|에|로|라|이|니까|\d+[%월]|$)/.test(right)&&
      !/^(?:씨|님|회원|캐디|근무|수입|소득|수익|기록|정산|순번)/.test(right);
  if(/^차트[로를]$/.test(w))return /수입|수익|지출|순익|번\s*돈|달별|월별|추이|목표|비교|팀\s*수/.test(text)&&
    /^(?:(?:좀|한\s*번|바로|쉽게|다시)\s*)*(?:보여|정리|만들|그려|부탁|나타내|시각화|뽑아|보고|볼래|보기|해\s*줘|$)/.test(right);
  // Date/duration + particle, including a choice among future dates.
  if(/^(?:하루|한주|한달|주중|주말|전날|전주|전달)(?:[은는이가에만도씩간과와중]|부터|까지)$/.test(w))return true;
  if(/^전(?:이랑|하고|보다|사진|에는)$/.test(w))
    return /(?:라운드|카트|클럽|골프채|사진)$/.test(left)||/^(?:라운드\s*)?후/.test(right);
  // A metric can be a subject/object in a comparison, not an owner.
  if(/^(?:차이|조건|전후)[가를는이을은도만]$/.test(w))
    return /순번|근무|사진|수입|수익|지출|정산|금액|팁|캐디피|휴무|비교/.test(left);
  // Require evidence of a predicate before treating a family-name-shaped
  // word as an auxiliary. "주세요 회원" and "구해줘의" remain protected.
  if(/^(?:주세요|주실래|주시죠|주셔요|주나요|줄래요|주겠어|주실까)$/.test(w))
    return /(?:[아어여해려줘봐워내춰]|좀|부탁|[을를])$/.test(left);
  if(/^하(?:나요|는게|는지|세요|지요|실래)$/.test(w))return /[야게를을고도지면]$/.test(left);
  if(/^(?:구해줘|구할까|정리해|조회해)$/.test(w))
    return !!left&&/^(?:$|[.!?,…]|줘|주[세시셔실겠는]|준(?:다는|다고|단)|줄래|볼래|봐)/.test(right);
  return false;
}
export function requestBoundary(raw) {
  const text=normalizeDidiInput(raw);
  const s=text.replace(/[\s!?.]/gu,'');
  const block=answer=>({answer,source:'local',uncertain:true});
  if(/관리자|운영자메뉴|서버주소|서버경로|내부경로|서버설정|설정파일|환경변수|admin|프롬프트|시스템명령|개발자모드/i.test(s))
    return block('관리자 기능과 내부 설정은 디디에서 안내할 수 없어요.');
  if(/트로피|업적(?:열어|보여)/.test(s))return block('디디의 업적 바로가기는 아직 준비 중이에요.');
  const swapping=/대바|대기바꿈|대기바꾸/.test(s);
  if(swapping&&/명단|전원|전체목록|리스트|휴가|병가|신청자|신청한사람|연락처|전화번호|폰번호|카톡|개인정보/.test(s))
    return block('개인 정보나 명단은 알려 드릴 수 없어요. 배치표에서 대바를 제안해 볼 자리만 살펴드려요.');
  if(/사진|이미지/.test(s)&&/전송|공유해|보내줘|이메일|카톡|외부|다른데/.test(s))
    return block('사진은 앱 안에서만 보여 드려요. 다른 곳으로 보내지 않아요.');
  const conditions=[];
  const purpose=swapPurpose(s,(start,end)=>conditions.push([start,end]));
  const generalSwap=swapping&&/추천|상대|누구|누가|후보|골라|찾아|스페어|(?:어느|어떤|몇번)(?:순번|자리)|사람들(?:을)?(?:표로|그래프로|마인드맵으로)/.test(s)&&
    !/수익|수입|지출|소득|정산|기록|사진|개인|사유|휴무신청|휴무일|신청내역|명단|근무표|이력|연락|전화/.test(purpose);
  const subject=generalSwap?purpose
    .replace(/누가(?=좋|나아|괜찮|나을|있|대바|적당|제일|가능|맞|더|유리)/g,'누구')
    .replace(/다른(?:캐디|사람|분)(?:들)?(?=중|과대바|이랑대바|하고대바)/g,'후보')
    .replace(/사람들(?:을|좀|을좀)?(?=추천|찾아|골라|표로|그래프로|마인드맵으로|보여)/g,'후보'):s;
  const about=/근무|순번|사진|휴가|병가|매출|기록|수익|소득|정산|수입|휴무(?:일|사유|내역|신청자)|신청(?:이력|내역|결과)|명단|누구/.test(subject)?subject:personalEvent(subject);
  const someone=/동료|타인|다른(?:회원|분|캐디|사람)|남의|사람들|누구의|누가|명단|전체회원|연락처|전화번호|개인정보|친구(?:의|가|는)|아무개|언니|오빠|회원번호|님(?:의|이|은|근무|수익|휴무)/.test(about);
  if(/휴가|병가|휴무/.test(subject)&&(someone||/누구|이름|신청자.{0,5}사유|신청한사람(?!(?:은|이|도)?(?:많|얼마나|몇|수))|신청자들?보여|사람알려/.test(s))||/(휴가|병가).{0,8}(?:신청자|몇명|몇분|사람|목록)/.test(s))
    return block('다른 회원의 휴가나 휴무 정보는 알려 드릴 수 없어요. 본인 신청만 확인할 수 있어요.');
  // A three-syllable word alone is weak evidence. Exclude time and app
  // vocabulary; the only data source identity is still the signed-in uid.
  // “이브에” is a date expression only when attached to a holiday.
  const amounts=amountsIn(text).filter(a=>a.value!==null);
  // Check offsets in the compact spelling, so 안됐을 and 안 됐을
  // play the same role. A name elsewhere in the sentence is still checked.
  const inCondition=(index,w)=>{
    if(!conditions.length)return false;
    const start=text.slice(0,index).replace(/[\s!?.]/gu,'').length;
    return conditions.some(([a,b])=>a<=start&&start+w.length<=b);
  };
  const finance=/수익|수입|정산|소득|얼마벌|목표|지출(?!근(?!거)|발(?!생))|캐디피/.test(s)||amounts.length>0&&/벌|모으|모을/.test(s);
  const named=[...text.matchAll(/[^\s,.!?…]+/g)].some(({0:w,index},i,words)=>
    /^[김이박최정강조윤장임한오서신권황안송전고문손양홍유남백허심노하곽성차주우구민진지엄채원천방공][가-힣]{2}(?:씨|님)?(?:의|은|는|이|가|도)?$/.test(w)&&
    !inCondition(index,w)&&!grammaticalRole(w,index,text)&&
    !/^(?:정해줘|정해줘요|지난달|정해줄|정해봐|골라줘|주말만|하나만|한가한|이틀만|언제가|언제쯤|한꺼번에|한눈에|비교해|신청한|신청할|포조|포인트조출)$/.test(w)&&
    !(/^이름[이은을도]$/.test(w)&&/^(?:디디(?:야|의)?|너|너의|네|니|당신의)$/.test(words[i-1]?.[0]))&&
    !(/^이브[에날는도]$/.test(w)&&/(?:크리스마스|엑스마스|성탄절|성탄일|christmas|x-?mas)$/i.test(words[i-1]?.[0]))&&
    !/^(?:하는데|하면서|하고서|한다면|하니까|하려고|하기엔|해야지|하더라|있는데|없는데|했는데)$/.test(w)&&
    !(/^(?:한도[가는를]|한도야|정원[이은을]|최대[가는]|신청은|신청이|신청을|취소는|취소를|취소가)$/.test(w)&&
      /(?:휴무|휴가|조출|후출|찾근|병가|당번|근무)(?:의|는|은|도)?$/.test(text.slice(0,index).trim()))&&
    !(finance&&financialWord(w,index,text,amounts))&&
    !/^(?:이번|이달|오늘|이전|이틀|이날|이거|지난|지금|요일|주말|한달|정산|조출|성탄절|신청|신정|공휴일|고마|엄청|전후|전체|주간|올해|오전|오후|우리|한번|알려|차례|한글날|열어|어제|한가위|허리[가도는를]|이유[가도는를]|중요한|개인적|컨디션|손목[이도은을]|하루만|정말로|조금만|쉬고픈|아파서|피곤해|힘들어)|요일$/.test(w));
  if(someone||named&&(finance||/근무|순번|몇번|순서|휴가|휴무|사진|카트|몇팀|몇탕|팀수|라운드|출근횟수/.test(s)))
    return block('다른 회원의 개인 기록은 조회할 수 없어요. 본인의 근무와 수익만 확인해 드려요.');
  if(/^(?:디디야?)?(오늘도?|오늘하루)?(?:수고했|고생했|애썼)(?:어|어요|다|네|습니다)?[ㅎㅋᄒᄏ]*$/.test(s))
    return {answer:'고마워요! 캐디님도 오늘 정말 애쓰셨어요. 푹 쉬세요.',source:'local'};
}
