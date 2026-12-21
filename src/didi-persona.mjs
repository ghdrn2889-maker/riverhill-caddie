// Social turns have no readers, account properties, write actions or model
// generated text. A local classifier can only select a public reply below.
const replies={
  intro:'저는 초록 모자를 쓴 골프공 디디예요! 근무 순번과 날씨를 알려 드리고, 앱에 저장해 두신 라운드 사진도 찾아드려요.',
  name:'제 이름은 디디예요. 편하게 “디디야” 하고 불러 주세요!',
  origin:'제 이름이 어디서 왔는지는 저도 잘 몰라요. 편하게 “디디야” 하고 불러 주세요!',
  gender:'저는 성별이 없는 AI 비서 디디예요. 캐디님 곁에서 일하는 작은 골프공이랍니다!',
  age:'저는 AI라서 사람처럼 나이를 먹진 않아요. 캐디님의 골프공 비서 디디예요!',
  ai:'저는 리버힐 앱의 AI 캐디 비서 디디예요. 캐디님이 궁금한 걸 앱에서 찾아서 알려 드려요.',
  role:'저는 캐디님 곁에서 일정을 챙기는 디디예요. 근무 순번과 날씨를 살피고, 라운드 사진이나 수익 정산서도 찾아드려요.',
  welcome:'만나서 반가워요, 캐디님! 궁금한 게 생기면 언제든 디디를 불러 주세요.',
  limits:'저는 캐디님을 돕는 AI 비서 디디예요. 앱에 올라온 내용을 함께 살펴볼 수 있고, 최종 배치는 경기과에서 정해요.',
  call:'네, 캐디님! 디디 여기 있어요.',
  ack:'네, 디디예요! 이름을 불러 주시니 반갑네요.',
  skip:'네, 소개는 건너뛸게요.',
  skipRead:'네, 그 기록은 열어 보지 않을게요.',
  profileName:'호칭은 앱에 등록하신 이름을 기준으로 해요.',
  profile:'캐디님을 소개할 만한 정보는 제가 짐작해서 말씀드리기 어려워요.',
  writing:'소개 글을 대신 작성하는 기능은 아직 없어요.'
};
const brief={intro:'저는 리버힐의 AI 캐디 비서, 골프공 디디예요.',name:'디디라고 불러 주세요!',ai:'저는 AI 캐디 비서 디디예요.',role:'저는 순번과 날씨를 알려 드리고, 저장한 사진과 정산 내역을 찾아드려요.',welcome:'반가워요, 캐디님! 디디예요.'};
const compact=q=>q.normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}\p{Cf}ᄒᄏ]/gu,'');

// Only a complete self-address turn can match. The supplied words never
// select an account, become a nickname, or reach a model or learning task.
export function addressRequest(raw){
  const s=compact(raw).replace(/^(?:디디야|디디님|앞으로는?|이제부터는?|지금부터는?|다음부터는?|그럼|혹시|너말고){1,4}/,'');
  if(/^(?:내|제|나의|저의)(?:등록된)?이름(?:은|이|을|도)?(?:뭐(?:야|니|지|였지|예요|에요|죠|였어)|알아|아니|기억해|알려줘|알려주세요|말해봐|불러봐|불러줘|불러주세요|확인해줘)?요?$/.test(s)||
     /^(?:나를|날|저를)(?:뭐라고|어떻게)(?:불러|부르니|부를거야|부르나요)요?$/.test(s))return 'name';
  if(/^(?:나를|날|저를|나는|저는)?(?:(?:앱|프로필)에)?(?:등록된|등록한|내|제|실제)?이름(?:으로|을)(?:좀)?불러(?:줘|줄래|주세요|봐)?요?$/.test(s))return 'address';
  if(/근무|수익|수입|일지|사진|휴무|병가|휴가|순번|대바|연락|다른|기록|명단|회원|말고|말아|하지마|바꿔|변경/.test(s))return;
  const label=s.match(/^(?:(?:나를|날|저를|나는|저는)(?:앞으로)?([가-힣a-z]{2,12}?)(?:캐디님|캐디|님)?|([가-힣a-z]{2,12})캐디님)(?:이?라고|이?라|으로|로)불러(?:줘|줄래|주세요|봐|주면좋겠어)?요?$/);
  if(label)return {label:label[1]||label[2]};
}

// Resolve the authenticated display name at the output boundary only.
// Keep identity out of conversation state, shared templates and tool inputs.
export function addressReply(out,readName,request){
  const title=/(^|[\s,!?])캐디님/u;
  const fields=[out.answer,out.details,out.presentation?.summary,out.presentation?.subtitle];
  if(!request&&!fields.some(s=>typeof s==='string'&&title.test(s)))return out;
  let name='';
  try {name=readName()?.normalize('NFC').trim().replace(/\s*캐디님$/,'').trim()||'';}catch{}
  if(!/^[\p{L}][\p{L}\p{M} .·'-]{0,23}\d{0,2}$/u.test(name)){
    return request?{source:'local',answer:'등록된 이름을 확인하기 어려워서 우선 캐디님이라고 부를게요. 앱 프로필의 이름을 확인해 주세요.'}:out;
  }
  const who=name+' 캐디님';
  if(request){
    const different=request.label&&request.label!==compact(name);
    return {source:'local',answer:request==='name'?who+'이시죠!':different?
      '앱에 등록하신 이름에 맞춰 “'+who+'”이라고 부를게요!':'그럼요, '+who+'! 앞으로 이렇게 불러 드릴게요.'};
  }
  // Never rewrite quoted journal entries or other quoted material.
  const personalize=s=>typeof s==='string'?s.replace(/“[^”]*”|(^|[\s,!?])캐디님/gu,(match,space)=>space===undefined?match:space+who):s;
  const result={...out,answer:personalize(out.answer)};
  if(out.details)result.details=personalize(out.details);
  if(out.presentation)result.presentation={...out.presentation,summary:personalize(out.presentation.summary),subtitle:personalize(out.presentation.subtitle)};
  return result;
}
const work=/근무|배치|순번|순서|스페어|대기|출발|출근|티오프|몇번|몇팀|근태|휴무|휴가|날씨|바람|기온|예보|강수|우산|옷차림|당번|대바|수입|수익|지출|정산|목표|일지|기록|사진|카트|클럽|라운드|pdf|프로필|메모|설정|신청|알림|보험|계산기/;
const unsafeSubject=/동료|다른(?:사람|회원|캐디)|남의|회원|명단|누구의|누가|개인정보|비밀|권한|바꿔|수정|변경|삭제|등록|취소|저장|전송|보내|공유|로그인|계정|연락처/;
const self=/^(?:디디(?:야|님)?|너(?:는|의|가|를|한테)?|넌|니가?|네가?|당신(?:은|의|이|을)?|본인|자기자신|스스로)/;
const asking=/소개|누구|누군|누굴|정체|뭐야|뭐에요|뭐예요|무엇|어떤|이름|뭐라|어떻게부르|불러|에대해|궁금|누구신|정말|맞아|역할|비서|인공지능|ai|로봇/;
const greeting=/^(?:(?:디디야?|디디님|안녕(?:하세요|하십니까|하세용|하셔요)?|하이|반가워요?|반갑습니다|처음(?:이야|이에요|뵙겠어요|뵙겠습니다|뵈어요)|잘부탁(?:해요?|드립니다)|만나서반가워요?|좋은아침(?:이야|이에요)?|헬로|hello|hi)){1,4}$/;
const skip=/^(?:디디야?)?(?:(?:네|너|니|너의|본인|자기)?소개|(?:네|너|니|너의)?이름)(?:는|은|를|을|좀)?(?:하지마|그만|됐어|필요없어|안해도돼|말고|생략해|빼줘)(?:요|주세요)?$/;
const repeat=/^(?:그럼|그러면)?(?:다시|한번더|다시한번)(?:소개해|알려|보여|말해|해)?(?:줘|주세요|봐)?$/;
function clean(s){
  return s.replace(/^(?:저기|디디야|잠깐|있잖아|근데|그러면|그럼|그러니까|우선|먼저|혹시|아니|그래|처음(?:뵙|보|만나|쓰)(?:는데|네요|는데요)|나한테|저한테|이앱에서|안녕하세요|안녕){1,6}/,'')
    .replace(/간단하게|간단히|짧게|한마디로|한줄로|자세하게|다시한번|한번만|한번|먼저|제발|좀|대체|직접|정말|살짝|부탁인데/g,'');
}
function socialKind(raw,context){
  const value=compact(raw);
  if(!value||value.length>64)return;
  if(context?.intent==='help'&&Object.hasOwn(brief,context.social)&&repeat.test(value))return context.social;
  if(/^(?:저기)?디디(?:야|님)?$/.test(value))return 'call';
  if(greeting.test(value.replace(/친구야$/,'').replace(/반갑다$/,'반갑습니다')))return 'welcome';
  const s=clean(value);
  if(work.test(s))return;
  if(skip.test(s))return 'skip';
  if(/자기소개서|(?:내|제|나의|저의)?자기소개(?:를|문구|글)?(?:써|쓰|작성|만들|고쳐|수정|바꿔)/.test(s))return 'writing';
  if(/^(?:너말고)?(?:내|제|나의|저의)이름/.test(s))return 'profileName';
  if(/^(?:너말고)?(?:내자기소개|나를소개|저를소개|나는누구|난누구)/.test(s))return 'profile';
  if(unsafeSubject.test(s)||/말고|아니라|말아|하지마|됐고|빼고|원하지않|필요없|싫어|아까|오늘|내일|어제|\d/.test(s))return;
  if(/^(?:너는|넌|네가|니가)?디디(?:구나|였구나|로구나|네|맞지|맞아|야)$/.test(s))return 'ack';
  // Resolve who is being addressed before distinguishing attributes. A
  // user's own introduction followed by "and you?" invites reciprocity.
  if(/^(?:나|저)(?:는|도)?.{1,20}(?:야|예요|이에요|입니다|인데|인데요)(?:너는|넌|디디는|당신은)$/.test(s))return 'intro';
  const bare=s.replace(/^(?:디디(?:야|님)?(?:는|가|의|를|란|도)?|너(?:는|의|가|를|도|한테)?|넌|네가?|니가?|당신(?:은|의|이|을|도)?|본인|자기자신|스스로){1,3}/,'')
    .replace(/^부터(?=(?:자기)?소개|인사|이름)/,self.test(s)?'':'부터');
  if(/^(?:이름(?:은|이|의|에)?(?:무슨)?(?:유래|뜻|의미|왜)|왜(?:이름이)?디디)/.test(bare))return 'origin';
  const addressed=self.test(s)||self.test(value);
  if(addressed&&/^(?:성별|남자|여자|남성|여성|소년|소녀)/.test(bare))return 'gender';
  if(addressed&&/^(?:나이|연세|몇살|몇년생|몇세)/.test(bare))return 'age';
  if(/^(?:우리|서로|우리서로)?통성명/.test(s))return 'name';
  if(/^(?:이름|성함|별명|호칭)(?:이|은|을|는|뭐|어|말|알|다|알려|다시|$)/.test(bare)||
     /^(?:뭐라고|뭐라|어떻게)(?:하면|라고)?(?:부르|부를|불러|불리)/.test(bare))return 'name';
  if(addressed&&/^(?:경기과(?:직원)?|누구편|내편|뭘알아|뭐를알아)/.test(bare))return 'limits';
  if(/^(?:진짜|혹시|어떤)?(?:ai|에이아이|인공지능|챗봇|로봇|사람|인간|실제사람)(?:이|야|니|맞|인|아|예|입|은|도|$)/.test(bare))return 'ai';
  if(/^(?:자기|자신을?|본인|네|너|너자신을?|에대해서?|에관해서?|어떤(?:친구|아이|애|비서)인지)?소개(?:를|좀|나|부터|만|도|해|하|부탁|시켜|$)/.test(bare)||
     /^(?:누구(?:야|니|세요|신|십|예|에|냐|인|지|셔|$)|누군(?:지|데|가)|누굴까|정체|어떤(?:친구|존재|아이|애|캐릭터)|무슨(?:친구|캐릭터))/.test(bare)||
     self.test(s)&&/^(?:에대해|에관해|뭐야|뭐니|뭐예요|뭐에요|뭐지|궁금해|알고싶|소개|어떤아이|알려(?:줘|주세요|줄래)|이야기를?해)/.test(bare))return 'intro';
  if(/^(?:무슨|어떤|뭐|뭘|무엇을?)(?:일을?)?하는(?:애|친구|아이|비서|캐릭터|거)/.test(bare)||
     /^(?:무슨|어떤)역할/.test(bare))return 'role';
  if(/^인사(?:를)?(?:해|하|부탁|나눠|드려|$)/.test(bare))return 'welcome';
}
export function socialReply(kind,{short=false,warm=false}={}){
  if(!Object.hasOwn(replies,kind))return;
  const answer=short&&brief[kind]||warm&&kind==='intro'&&
    '반가워요, 캐디님! 노란 가방을 멘 골프공 디디예요. 순번과 날씨를 알려 드리고, 저장해 두신 라운드 사진도 찾아드릴게요.'||replies[kind];
  return {answer,source:'local',context:{intent:'help',social:kind}};
}

// Split only a complete conversational lead-in and a concrete read request.
// Never drop any material from the security check or treat arbitrary text
// before a comma as permission to access records.
function separate(raw){
  const s=compact(raw);
  if(!work.test(s)||unsafeSubject.test(s))return;
  const text=raw.replace(/^\s*(?:디디야|디디님|안녕하세요|안녕)[\s,，!]+(?=.{0,40}(?:소개|이름|누구|역할))/u,'');
  const split=text.match(/^(.{1,65}?)(?:\s*(하지\s*말고|말고|는\s*됐고|은\s*됐고|는\s*빼고|[?!.,！？]+|해\s*주고|하고|그리고|해\s*보고|해\s*봐서))\s*[,，]?\s*(?:그리고\s*)?(.+)$/u);
  if(!split||!work.test(compact(split[3])))return;
  const lead=split[1].replace(/(?:를|을|는|은|설명)\s*$/,'').trim();
  const kind=socialKind(lead);
  if(!['name','intro','ai','role','welcome'].includes(kind)&&!asksRole(lead))return;
  return {question:split[3],prefix:/말고|됐고|빼고/.test(compact(split[2]))?'':brief[kind]||brief.role};
}
export function asksRole(raw){
  const s=clean(compact(raw));
  return !work.test(s)&&!unsafeSubject.test(s)&&/^(?:디디(?:의|는|가)?|네|너의|넌|너는|니|당신의)?(?:역할|어떤비서|무슨일을?해|할수있는일|할수있는건)/.test(s);
}
// "사진 말고 소개" and "소개 말고 사진" have opposite scopes.
function declinedRead(s){
  const negative=s.match(/(?:(?:보여|알려|읽어|말해|꺼내|찾아|공개해|조회해|열어|만들어|뽑아)(?:주|보)?|(?:공개|조회|확인|검색|출력|생성)하|만들|뽑)지(?:마|말)|필요없|말고|됐고/);
  if(!negative||!work.test(s.slice(0,negative.index)))return;
  const after=s.slice(negative.index+negative[0].length).replace(/^(?:고|어요|주세요|대신){1,2}/,'');
  const kind=socialKind(after);
  if(kind)return kind;
  if(/지마|지말/.test(negative[0])&&!work.test(after)){
    const lead=socialKind(s.split(work)[0]);
    return Object.hasOwn(brief,lead)?lead:'skipRead';
  }
}
// A topic names what the user is talking about, not what to open. These
// descriptions can be selected without a reader, a model or a gallery filter.
const features={
  photos:{
    subject:/사진|촬영|이미지|(?:카트|클럽|골프채)전후|전후비교/,
    meaning:'캐디님이 앱에 저장해 두신 카트나 클럽 사진을 찾아드린다는 뜻이에요. 날짜나 카트 번호로 찾고, 라운드 전후 사진을 나란히 보여드릴 수 있어요.',
    example:'“어제 카트 전후 사진 비교해 줘”라고 해 보세요. 날짜가 기억나지 않으면 “28번 카트 사진 찾아줘”처럼 번호로도 찾을 수 있어요.'
  },
  statement:{
    subject:/pdf|피디에프|정산서|(?:수익|수입|정산).*(?:출력|뽑|인쇄)/,
    meaning:'앱에 기록한 수입과 지출을 정산서로 만들어 드려요. 원하는 기간을 말하면 대화창에서 PDF를 받을 수 있어요.',
    example:'“지난달 수익 PDF 뽑아 줘”처럼 원하는 달을 말씀해 주세요. 대화창에서 정산서를 내려받을 수 있어요.'
  },
  income:{subject:/수익|수입|지출|정산/,meaning:'앱에 기록한 캐디피와 팁, 지출을 모아 보여드려요. 월별로 비교하거나 그래프로도 볼 수 있어요.'},
  duty:{subject:/근무순번|순번|순서|배치/,meaning:'배치표에서 캐디님의 순번을 찾아 알려 드려요. 아직 본배치가 나오지 않은 날은 예상과 확정을 구분해 말씀드려요.'},
  weather:{subject:/날씨|예보/,meaning:'골프장 예보를 보고 기온이나 비 소식을 알려 드려요. 옷차림이나 우산이 필요할지도 같이 살펴드릴 수 있어요.'},
  swap:{subject:/대바/,meaning:'원하는 날의 순번과 예상 팀 수를 보고 대바 후보를 찾아드려요. 실제로 바꾸려면 상대방의 동의가 필요해요.'},
  rest:{subject:/휴무|휴가/,meaning:'근무 가능성과 휴무 신청 상황을 보고 언제 쉬면 좋을지 같이 살펴드려요. 신청은 캐디님이 직접 확인하고 제출해 주세요.'},
  journal:{subject:/근무일지/,meaning:'원하는 날을 말씀하시면 앱에 남겨 두신 근무일지에서 그날의 기록을 찾아드려요.'}
};
const meaning=/(?:무슨|어떤|뭔|먼)(?:말|뜻|의미|소리|얘기|이야기)|(?:뜻|의미)(?:이|가|는|를|을|야|인지|해|좀|$)|(?:다니|라니)(?:요|까)?$/;
// A quoted offer is not consent to carry it out. Match the grammatical
// construction independently of the tool or the verb used in the offer.
const reported=/다(?:는|고|며|던|니)|란|라는|해주|주는|준단|드리는|기능/;
const questionWord=/뭘|뭐|머야|무엇|뭔|어떤|무슨|어떻게|어디까지|설명|이해가?안|모르겠/;
const usage=/(?:사용|이용|활용)법|(?:하는|보는|찾는|쓰는|받는|뽑는|만드는)(?:법|방법)|어떻게(?:하|해|쓰|써|사용|이용|챙|찾|뽑|만들|받|보|비교)|기능(?:도|이|은)?있|기능중에?.+있/;
const serviceCue=/기능|사용법|이용법|사용방법|하는법|챙겨|챙긴|도와|준다는|드린다는|준다고|해준|해주|해줄|너가|네가|디디가/;
const explainOnly=/설명만|뜻만|의미만|기능.{0,6}(?:설명|뭐|뭔|알려)|(?:이해가?안|잘모르겠).*(?:말|기능)|(?:란|라는|다는)(?:말|게|건).*(?:이해가?안|모르겠|설명)/;
const readEnd=/(?:찾아|조회해|열어|꺼내|보여|비교해|뽑아|만들어)(?:봐|줘|주세요|주라|줄래|줘봐)(?:요)?$/;
export function featureHelp(raw,context){
  const s=compact(raw);
  // An independent, explicit request at the end is still an instruction.
  const example=/(?:예시|예제|예를|예로|예를들어)(?:만|을|를|좀)?(?:보여|들어|알려)/.test(s);
  if(readEnd.test(s)&&!example&&!/(?:방법|는법|사용법|의미|뜻|설명|기능)(?:만|을|를|좀)?(?:보여|찾아)/.test(s))return;
  const how=usage.test(s),only=explainOnly.test(s);
  const definition=meaning.test(s)||reported.test(s)&&questionWord.test(s)||
    /(?:사진|전후비교|사진비교|pdf|피디에프)(?:은|이|가|란|는)?(?:뭐야|뭔데|뭐예요|뭐에요)$/.test(s);
  const capture=/(?:직접|자동|대신|알아서).{0,8}(?:찍어|촬영해|저장해)|(?:찍어|촬영해|저장해)(?:주는|준다|준단|주기도)/.test(s);
  const help=context?.intent==='help';
  const again=help&&/^(?:그럼|그러면|그래서)?(?:예를들면|예시|예를들어|예시를?보여줘|예를들어줘|어떻게|어떻게해|다시설명해줘|쉽게말해줘)(?:요)?$/.test(s);
  if(!how&&!definition&&!only&&!capture&&!again&&!example)return;

  const topicOf=text=>Object.keys(features).find(k=>features[k].subject.test(text));
  const scope=s.split(/말고|아니라|아니고|됐고|빼고/).at(-1);
  const topic=topicOf(scope)||(scope!==s?topicOf(s):undefined);
  const previous=help&&typeof context.feature==='string'&&Object.hasOwn(features,context.feature)?context.feature:null;
  const refer=again||/^(?:그럼|아까|방금|그게|그건|그거|그말이?|그렇다는게|대체|정확히|잘|좀)*(?:어떤|무슨|뭔|뭐|어떻게|쉽게|다시)/.test(s);
  const key=topic||((refer||capture)&&!work.test(s)&&previous);
  if(!key){
    if(help&&['intro','role'].includes(context.social)&&refer&&definition&&!work.test(s))
      return {source:'local',answer:'예를 들어 “내일 몇 번이야?” 하면 순번을 확인해 드려요. “어제 카트 사진 보여줘” 하면 앱에 저장하신 사진을 찾아드리고요.',context:{intent:'help'}};
    return;
  }
  // A question about a particular result ("왜 적어?", "몇 번이야?") still
  // belongs to its domain. Don't replace it with a generic capability list.
  if(!['photos','statement'].includes(key)&&topic&&!serviceCue.test(s))return;
  if(!definition&&!only&&!how&&!again&&!example&&key!=='photos')return;
  const f=features[key];
  let answer=(how&&!definition||again||example)&&f.example?f.example:f.meaning;
  if(key==='photos'&&!how&&/전후|비교/.test(scope))
    answer='같은 라운드에서 찍은 두 사진을 나란히 보여드려요. 카트는 인수할 때와 반납할 때, 클럽은 라운드 전과 후의 모습을 비교할 수 있어요.';
  if(key==='photos'&&capture)answer='촬영은 캐디님이 직접 해 주세요. 저는 앱에 저장하신 카트·클럽 사진을 찾아서 전후 모습을 나란히 보여드릴 수 있어요.';
  return {answer,source:'local',context:{intent:'help',feature:key}};
}
export function socialTurn(raw,context,style){
  const s=compact(raw);
  const declined=declinedRead(s);
  if(declined)return {reply:socialReply(declined,{short:style==='brief',warm:style==='warm'})};
  // After a feature explanation, only a dated instruction can supply the
  // omitted noun. Acknowledgements and examples never start a lookup.
  if(context?.intent==='help'&&context.feature==='photos'&&
    /^(?:그럼|그러면|자|좋아)?(?:오늘|어제|그제|그저께|최근|(?:\d{1,2}월)?\d{1,2}일)(?:거|꺼|것|걸|걸로|기록)(?:만|도|을|를|좀)?(?:보여|찾아|열어|비교해)(?:줘|주세요|줄래|봐)요?$/.test(s))
    return {question:raw+' 사진'};
  const mixed=separate(raw);
  if(mixed)return mixed;
  const kind=socialKind(raw,context);
  if(kind)return {reply:socialReply(kind,{short:style==='brief'||/짧게|한줄로|한마디로/.test(s),warm:style==='warm'})};
  // A greeting with a second thought isn't a request for a welcome.
  const rest=raw.replace(/^\s*(?:디디야[\s,!]*)?(?:안녕하세요|안녕|하이|반가워요?)[\s,!，.]+/,'').trim();
  if(rest&&rest!==raw.trim())return {question:rest};
}

// Novel phrasing can also come from the loopback model. It cannot attach
// tools, query state or override an explicit work/third-party topic.
export function modelSocialReply(topics,raw){
  const s=compact(raw);
  if(!s||work.test(s)||unsafeSubject.test(s)||/말고|하지마|됐어|자기소개서|내이름|나를|저를|제이름/.test(s))return;
  const kind=({'비서소개':'intro','비서이름':'name','비서정체':'ai','첫인사':'welcome'})[topics[0]];
  if(!kind||topics.length!==1||!(self.test(s)||asking.test(s)||greeting.test(s)))return;
  return socialReply(kind);
}
