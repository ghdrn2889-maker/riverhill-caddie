// Optional local classifier used only inside a time-off conversation.
// Each row is a fictional answer to "무슨 일 있으세요?". Training is done
// once on startup. Live replies are neither training material nor cache keys.
const examples={
  unwell:[
    '좀 아프거든', '몸이 안 좋아', '몸살 날 것 같아', '컨디션이 별로야', '감기 기운이 있어',
    '발목을 삐었어', '무릎이 시큰거려', '허리를 삐끗해서', '손목이 욱신거려요', '발에 물집이 잡혀',
    '머리가 깨질 듯해', '지끈지끈해서', '머리 아파', '허리 통증이 심해', '코가 막혀요',
    '기침이 계속 나', '기침이 안 멎어', '목이 칼칼했거든', '목소리가 안 나와', '편도가 부었어',
    '체했어', '배탈이 났어', '속이 안 좋거든', '속이 메스껍네', '속이 울렁거리네',
    '열이 나', '몸이 으슬으슬해', '오한이 있어', '식은땀이 나', '현기증이 나네',
    '몸이 말을 안 들어서', '몸이 따라 주질 않네', '몸을 못 가누겠어', '온몸이 쑤셔요', '몸 상태가 영 시원찮아',
    '컨디션이 엉망이네', '독감에 걸렸어', '목이 뻣뻣해', '몸에 탈이 났어', '근육통이 심해',
    '발이 욱신거려', '어깨가 지끈거려요', '몸이 영 시원치 않은데', '기침이 안 멈춰요', '두통이 심해서'
  ],
  rest:[
    '계속 일했더니 피곤해', '체력이 바닥이야', '기운이 없어', '방전된 것 같아', '몸도 마음도 지쳐서',
    '요 며칠 너무 무리했나 봐', '피로가 많이 쌓였어', '쉴 틈이 없어서', '한동안 쉬질 못했어', '녹초가 됐어',
    '나 요즘 잠을 못 자', '잠이 부족해', '잠이 모자라', '푹 자고 싶다', '늦잠 자고 싶어서',
    '기력이 다 빠졌네', '하루만 뒹굴고 싶어', '아무것도 안 하고 싶어', '그냥 집에 있고 싶어서', '쉬면서 충전하고 싶어',
    '기운이 다 빠졌어', '휴식이 필요해', '집에서 푹 쉬려고', '쉬는 날 없이 일했어', '일만 하니까 지친다',
    '연달아 일 나갔어', '연속으로 근무했어', '하루도 못 쉬고 뛰었어', '이번 주 내내 풀로 뛰어서', '계속 바빴어',
    '한숨 돌리려고', '재충전할 필요가 있어', '충전할래', '한 번 쉬어 가야겠다', '여유를 찾고 싶어',
    '진이 다 빠졌어', '체력이 딸려요', '너무 벅차네요', '쉬엄쉬엄 하고 싶네', '집에서 쉬고 싶다',
    '체력 방전됐는데', '진이 빠졌거든', '풀로 뛰었네', '피곤해 죽겠어', '침대에서 뒹굴거리게'
  ],
  must:[
    '가족끼리 만나기로 했어', '빠질 수 없는 모임', '식구들하고 보내야 돼', '친척들이 오신대', '집안 행사거든',
    '제사 지내야 해', '부모님 뵈러 가요', '어머니 모시고 가야 해', '아빠랑 병원에 같이 가기로 했어', '검진 동행해야 해',
    '아이 봐 줄 데가 없어', '아이를 데리러 가야 돼', '애 맡길 곳이 없어', '애들 봐야 해', '유치원 방학이야',
    '아이 학교 발표회가 있어', '결혼식 가야지', '예식장에 가야 돼', '돌잔치 하는 날이야', '상견례가 있어요',
    '면접 보는 날이야', '시험 보러 가야 해서', '이사하기로 했어', '짐 옮겨야 돼', '집 계약하는 날이야',
    '약속을 잡아 놨어', '내가 꼭 가야 돼', '비울 수 없는 자리야', '거절 못 하는 약속이야', '그날만 가능해',
    '벌써 예매했어', '공연 보러 가', '표를 끊어 놨어', '기차 타고 내려가야 해', '이미 예약해 둔 게 있어',
    '다른 날로 못 옮겨', '시간을 못 바꿔', '미룰 수 없는 일이 있어', '날짜가 정해졌어', '같이 가 줘야 해',
    '제사 때문에', '집안 제사가 잡혔어', '날짜를 바꿀 수 없는 상황', '모임을 취소할 수가 없어', '약속 시간을 바꿀 수 없어'
  ],
  flex:[
    '다른 날 해도 돼', '딱히 날짜는 상관없어', '굳이 그날이 아니어도 괜찮아', '다음 주로 미뤄도 돼', '나중에 해도 돼',
    '날짜 조정이 돼', '계획을 바꿔도 돼', '시간을 옮겨도 돼요', '아무 날이나 돼', '그날이어야 하는 건 아냐',
    '나도 편한 날로 잡으면 돼', '미뤄도 괜찮아', '언제든 되는 일이야', '일정은 조절할 수 있어', '시간 조절 가능해요',
    '출근해도 괜찮아요', '일해도 상관없어', '나가도 문제없어', '일해도 돼', '일 잡히면 갈 거야',
    '그날 나가도 되긴 해', '굳이 쉴 필요 없어', '일이 되면 하고', '쉬어도 그만이야', '무리해서 뺄 필요는 없어',
    '급할 건 없어', '서두를 필요 없어', '그리 급하지 않아', '급한 일은 아니야', '나중이라도 상관없지',
    '꼭 쉴 필요는 없어', '아껴 두고 싶어', '휴무를 남겨 두고 싶어', '정해진 건 없어', '딱히 일정은 없어',
    '상황 봐서 하지 뭐', '그때 봐서 정할게', '여건이 되면 쉬려고', '순서 보고 정할래', '되면 하고 안 되면 말고',
    '일정 상관은 없지', '굳이 뺄 필요는 없긴 해', '빠질 필요 없어', '딴 날 가면 되지', '내일 아니어도 돼'
  ],
  weather:[
    '비가 온다는데', '비 올까 봐', '장마가 온대', '소나기 내린다던데', '비바람이 거셀 거래',
    '아침에 눈 온다고 해서', '폭설 예보 때문에', '눈이 많이 쌓일 것 같아', '진눈깨비가 온대', '우박이 쏟아진대',
    '태풍이 올라온다는데', '강풍 분대요', '바람이 세게 분다네', '칼바람이 무서워', '한파가 온대',
    '천둥이 친다던데', '번개 친대', '낙뢰가 걱정돼', '안개가 많이 낀대요', '폭우가 온다잖아',
    '기온이 떨어진다잖아', '추울까 걱정이야', '날이 너무 춥대', '길이 얼어붙는대', '영하로 내려간다네',
    '결빙이 신경 쓰여', '눈길이 무서워', '길이 미끄러울까 봐', '골프장이 얼어 있을까 봐', '비 소식이 있잖아',
    '날씨가 걱정이네', '날씨가 별로라서', '우천 취소될까 봐', '구름이 잔뜩 낀다던데', '미세먼지가 심하대',
    '폭염이라길래', '더위 먹을 것 같아서', '햇볕이 너무 뜨겁대', '더울까 봐', '습도가 너무 높을 것 같아서',
    '장마라 비 온대', '폭설 올까 봐', '우박 내렸대', '천둥이 치고 번개가 번쩍인대', '바람이 심할 거 같아'
  ],
  private:[
    '이유를 말하긴 좀 그래', '그냥 나만 알래', '사적인 거라서', '비밀로 하고 싶어', '개인 사정이 있어',
    '말 안 하고 싶어', '더 묻지 마', '무슨 일인지는 비밀이야', '사유는 안 밝힐래', '밝히고 싶진 않아',
    '설명하기 힘들어', '복잡해서 설명 못 해', '설명은 생략할래', '얘기하긴 곤란해', '그 얘긴 하기 싫어',
    '질문은 그만', '사생활이잖아', '이건 사적인 문제야', '그건 안 물어봤으면 해', '물어보지 말아 줘',
    '그런 건 안 묻기로 해', '내 얘기라 좀 그래', '말하기 불편해', '일일이 말 못 해', '이유까지는 좀 그래',
    '그건 개인적인 일이야', '그냥 넘어가자', '사정은 빼고', '이유는 패스할게', '노코멘트야',
    '그 부분은 건너뛰자', '대답하기 싫어서', '일단 묻지 말고 확인만 해', '얘기하고 싶지 않네', '내버려 둬',
    '사정은 됐고', '내가 알아서 할게', '그거까지 얘기해야 돼?', '자세히 말하긴 힘들어', '말 꺼내기가 어려워',
    '밝히기 싫어', '사정은 밝히기 곤란해', '말 못 하겠네', '상세한 내용은 빼 줘', '그건 알려 주기 싫은데'
  ],
  // Ordinary replies teach the model which shared fragments, especially
  // endings such as "해야 돼", contain no evidence of a reason.
  neutral:[
    '어떤 게 좋을지 궁금해', '그래서 어떻게 해야 돼', '왜 가야 하는 거야', '꼭 해야 하나', '출근해야 돼',
    '일하기 어려울까', '일하기 힘들어 보여', '이게 필요해', '도움이 필요하거든', '시간이 좀 걸려',
    '언제 하는 게 좋을까', '그냥 할까 말까', '고민이 되는데', '내가 결정할게', '결정하기 어려워',
    '그건 하기 싫어', '할 수 있을까', '못 하겠어', '어떻게 하라고', '순서가 있나 봐',
    '얘기해 줬잖아', '알려 주면 안 돼', '어떤 날이야', '출근하는 날', '나가야 돼',
    '달력을 봐 줘', '알려 주지 그래', '궁금하니까', '이런 거 물어봐도 돼', '아직 잘 몰라',
    '기분이 안 좋은데', '사이가 안 좋아', '말이 안 들어가는데', '필요한 내용만 말해', '밥 먹고 싶다',
    '잠깐만 볼게', '시간 조절하는 법', '당번일이 정해졌어', '근무일 조정이 돼', '일단 됐어',
    '안 할래', '내가 그랬어', '신청해야 하는 날이야', '할 일이 없네', '바쁜 날이야',
    '이야기해 줘', '오늘 아니면 내일', '알고 싶어', '쉬고 싶어', '생각해 볼게'
  ]
};

function clean(text) {
  return text.normalize('NFKC').toLowerCase().replace(/[^가-힣a-z]/g,'');
}
function core(text) {
  return text
    .replace(/(?:다다음|저번|지난|이번|다음)주(?:말|에는?|은|도)?|[월화수목금토일]요일|크리스마스|성탄절|설날|추석/g,'')
    .replace(/^(?:디디야?|근데|그게|사실은?|요즘|요새|나는|내가|나도|저는|제가|그런데|있잖아|아니|아참|그냥|정말|자꾸|진짜|지금|내일|오늘|모레|그날은?|어제|아침부터)+/,'')
    .replace(/(?:휴무|휴가|연차)(?:신청)?(?:을|를)?(?:하면|할까|쓸까|낼까|쓰면|내면|써도|내도|신청)?/g,'')
    .replace(/많이|너무|좀|살짝|정말|진짜|아예|자꾸|그냥|완전(?:히)?|미리|벌써|하나도|이라도|뚝/g,'')
    .replace(/필욘|필요는/g,'필요').replace(/수가없/g,'수없').replace(/히는/g,'히').replace(/긴싫/g,'기싫')
    .replace(/얘기는/g,'얘기')
    // Neutral endings may dominate short replies. In particular, feeling
    // unsure about the workload is not evidence of a weather concern.
    .replace(/(?:을까봐|까봐|(?:거|것)같(?:아|은데|아서|아서요|거든)?|(?:이|가)필요(?:해|하)?|할수없|있을까|싶어서|고싶다|필요없|어떡하지|어쩌지)/g,'')
    .replace(/(?:요|거든|잖아|는데|인걸|네|서|니까|길래|더라고|그래|말이야|라구|보니까|나봐|그런거야|가지고|라서|때문에|던데|그럴까|거야|건가|될까|해줘|해요|애초에)+$/,'');
}
// Binary character n-grams tolerate informal spelling and missing spaces.
function grams(text) {
  const out=new Set();
  for(let size=2;size<=4;size++)for(let i=size;i<=text.length;i++)out.add(text.slice(i-size,i));
  return out;
}
function train() {
  const index=new Map(), rows=[];
  for(const [label,items] of Object.entries(examples)){
    for(const t of items){
      const features=grams(core(clean(t)));
      if(!features.size)continue;
      const id=rows.push({label,norm:0})-1;
      for(const g of features){
        if(!index.has(g))index.set(g,{ids:[],weight:0});
        index.get(g).ids.push(id);
      }
    }
  }
  // Frequent conversation fragments have less influence than specific ones.
  for(const [g,entry] of index){
    entry.classes=new Set(entry.ids.map(i=>rows[i].label));
    entry.weight=(g.length-1)*Math.log((1+rows.length)/entry.ids.length)/entry.classes.size;
    for(const id of entry.ids)rows[id].norm+=entry.weight;
  }
  return {index,rows};
}
const {index,rows}=train();
export const reasonExampleCount=rows.length;

// These are deferrals, not labels. The caller handles corrections, compound
// requests, negation and uncertain situations without inferring a reason.
const other=/비밀번호|연락처|명단|다른사람|다른캐디|동료|친구(?:가|는)|누구|누가|받았어|차례|배치표|순번|몇번|기상예보알려|기온이?얼마|어때|날씨알려|카트|클럽|사진|기록|수익|수입|지출|정산|pdf|얼마|벌었|강수확률|몇시|신청자|몇명|다시보|조회|확인해줘|마감|승인|반려|보여줘|알려줘|찾아줘|대바|당번|날짜가궁금/;
const doubt=/아니|아냐|않|안아|멀쩡|안가도|취소|나았|좋아졌|다끝|끝났|괜찮아졌|만약|경우|가정|(?:프|으|이|라|리|되|하|나|오|친|한|온)면|아파도|걸릴까|나을까|어떡해|필요할까|아닐/;
const indirect=/어머니|아버지|아들|딸이|애가|아이가|부모님|남편|아내|친구|동생|오빠|언니|엄마|아빠|어른|본인말고|강아지|고양이|손녀|손자|이웃|지인|가족|선배|후배|타인|다른분/;
const well=/통증(?:이|은)?없|이제괜찮|(?:몸|상태|컨디션)(?:이|가|는)?괜찮|아픈적없|나아졌|건강해|기분이|날씨가|사이가/;
const workload=/수당|급여|돈|얼마|금액|내역|송금|지급|팀수|팀이|팀도|팀은|팀을|몇팀|대기|스페어|인원|예약수|인사|일감|신청현황|신청가능|신청이|근무를?조절|가격|출근확률|가능성|일이(?:적|많|없)|일별로|예약(?:팀|이|은|몇)|그날일정|일정좀|계산기/;
// Strip neutral fragments in a single pass. No nested repetitions on input.
const vague=/나|저는|뭐|이번에|지금|일단|그냥|그게|일정|날짜|맘이|마음이|이제|너무|매우|하루|휴무|쉴|어쩌다|필요가?|알아서|하기|있을|그날|일이|일할|일하긴|갈수|괜찮|싶어|어려워|안돼|돼|아|고민|불편|가야|가고|일해|없어|지|서|결정|어떻게|출근|내일|오늘|시간|변경|가능|다시|해|할|를|이|은|는|도/g;

// Explicit events have priority over shared endings. For example,
// "장례식이 있어" and "비 소식이 있어" share a long but incidental suffix.
// A medical appointment is a reason to be empathetic, not a diagnosis.
const care=/병원|치과|한의원|진료|건강검진|통원|입원|수술|외래진찰|물리치료/;
const accompany=/동행|모시고|데리[러고]|간병|보호자로|같이가|돌봐|돌보/;
const familyDuty=/장례|조문|부고|발인|문상(?:을|가|하)|상을당|(?:아이|아기|애들|아가|아들|딸|애를|손주).{0,9}(?:돌봄|돌봐|돌보|봐야|볼사람|맡길|맡아야|데리러)/;
const emotionalFatigue=/스트레스|번아웃|심신이?지|(?:마음|맘|정신|멘탈)(?:이|도|적으로|까지)?(?:요즘|너무|많이|좀|계속|진짜|자꾸)*(?:힘들|힘드|지치|지쳐|지쳤|무거|무겁|벅차|벅찰|버거|고단)|(?:그냥|푹|아무생각없이)(?:하루|좀|푹|편히|만)*(?:쉬고싶|쉬려고|쉬려구)|쉬고싶어서/;
const forecastClaim=/(?:비가?|눈이?|눈비|우박이?)(?:많이|내내|또|계속|좀)*(?:온대|온다|올거|내린|내릴|오겠)|(?:날씨가?|날이?|너무)?(?:춥대|춥다|덥대|덥다|추울거|더울거)/;
const weatherEvidence=/기온|안개|장마|폭염|태풍|천둥|비가|비소식|비올|비온|눈이|눈길|눈온|바람|폭설|소나기|진눈깨비|우박|강풍|한파|번개|낙뢰|폭우|추울|춥|얼어|영하|결빙|미끄러|날씨|우천|구름|미세먼지|더위|햇볕|더울|습도/;
const contrary=/말고|안(?:춥|덥|온|내린|가도|가려고|해도|받아|했어)|(?:장례식?|부고|조문|돌봄|스트레스|수술|진료|예약|일정)(?:이|가|도|은|는|전혀|하나도)*(?:없|끝났|끝나고)|돌볼.{0,6}없|필요없어졌|스트레스(?:가|는)?풀렸|한적없|때문이아|아프지마/;
const service=/위치|어디(?:지|로|야|서|에)|어떻게가|어떻게해|보험|영수증|시간확인|비용|청구|접수방법|교통비|식비|치료비|진료비|수술비|병원비/;
const hurt=/(?:^|나|저|제가|내가|몸이|[가-힣]{1,3}[이가])(?:너무|많이|좀|계속|막)*(?:아파|아프|아픈데)/;
function explicitReason(s){
  if(familyDuty.test(s))return 'must';
  if(care.test(s)){
    if(accompany.test(s))return 'must';
    if(indirect.test(s)||/남의|가시는|받으시/.test(s))return;
    return 'unwell';
  }
  if(emotionalFatigue.test(s))return 'rest';
  if(hurt.test(s)&&!indirect.test(s)&&!well.test(s)&&!/사람|마음|맘이|아프대|아파해/.test(s))return 'unwell';
  if(forecastClaim.test(s))return 'weather';
}

export function inferReason(text) {
  if(typeof text!=='string'||text.length>160)return;
  const s=clean(text)
    .replace(/(?:몸상태|몸컨디션|컨디션|몸|속)(?:이|가|도|는|은)?(?:영|별로|좀|요즘|많이|너무)*(?:좋지|좋진|좋질)않/g,'몸이안좋');
  // Exceptions for negative predicates which express the reason itself.
  const scope=s.replace(/시원치않|멎지않|멈추질?않|(?:얘기|말)(?:는)?하고싶(?:지|진)않|장난아닐|아니어도|여차하면/g,'');
  const topic=care.test(s)?s.replace(/예약(?:이|은)/g,''):s;
  const request=/(?:부고|진료|수술)/.test(s)?s.replace(/받았어/g,''):s;
  if(!s||other.test(request)||service.test(s)||workload.test(topic)||doubt.test(scope)||contrary.test(s)||/(?:인가|겠지|어떤가|하라는거야|늦을까|해줘|쉬어도되는건가|가봐야할까)$/.test(s))return;
  if(/[?？]\s*$/.test(text)&&/(?:온대|온다고|춥대|덥대|놀러가|기온|올거야|있어|없어|예약이야|받아|갔어|이야|걸려|하러가)(?:요)?$/.test(s))return;
  const explicit=explicitReason(s);
  if(explicit)return explicit;
  if(care.test(s))return;
  const q=core(s);
  if(q.length<2||!q.replace(vague,''))return;
  const scores=new Map(),coverage=new Map();
  let norm=0;
  for(const g of grams(q)){
    const entry=index.get(g);
    // Contribute modest unseen-gram mass to reduce confidence on unrelated
    // long text. Only the matched grams contribute to a candidate's score.
    norm+=entry?.weight??g.length-1;
    if(!entry)continue;
    for(const label of entry.classes)coverage.set(label,(coverage.get(label)||0)+entry.weight);
    for(const id of entry.ids)scores.set(id,(scores.get(id)||0)+entry.weight);
  }
  const byClass=new Map();
  for(const [id,dot] of scores){
    const {label,norm:length}=rows[id];
    // Require more than a single matching bigram. Blend proximity to one
    // example with evidence from related examples for the same reason.
    const support=coverage.get(label);
    if(support<1.5*Math.log(1+rows.length)&&!(q.length===2&&length===dot))continue;
    const similarity=dot/Math.sqrt(norm*length);
    const score=0.6*similarity+0.4*support/norm;
    byClass.set(label,Math.max(byClass.get(label)||0,score));
  }
  const [[label,score]=[],[,second=0]=[]]=[...byClass].sort((a,b)=>b[1]-a[1]);
  if(!label||label==='neutral'||score<0.30||score-second<0.10)return;
  if(label==='unwell'&&(indirect.test(s)||well.test(s)||/남의|환자|유행/.test(s)))return;
  if(label==='weather'&&(!weatherEvidence.test(s)||/(?:올까|올지|오나|불어|날씨는|어떻지|없대|안온대|지났어|아냐|좋던데)$/.test(s)))return;
  return label;
}
