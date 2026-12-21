// A local dialogue-act classifier. Its only input is the current utterance.
// Training rows below are original fictional dialogue fragments. No user text,
// previous content, identities or app records are cached or incorporated.
const training={
  resume:[
    '아까 얘기하던 거', '아까 얘기로 돌아가', '그걸로 다시', '이전 거 이어서', '아까 물어본 걸로',
    '그전 얘기 계속해 줘', '다시 하던 얘기', '원래 얘기로 돌아가자', '처음에 말한 거', '그 얘기 이어서 해 줘',
    '아까 하던 거 마저 해', '처음 이야기로 다시 가자', '그 주제로 돌아갈래', '원래 물어보던 것', '전에 하다가 만 거',
    '그거 마저', '하던 거 계속', '마저 얘기해', '아까 그거로', '아까 거 다시 보자',
    '좀 전에 하던 얘기', '다시 그걸로 하자', '중간에 끊긴 거 이어서', '그거 계속해 봐', '이어서 해 줘',
    '아까 그 얘기', '원래대로 다시', '먼저 얘기했던 거', '처음 걸로 해 줘', '전 주제로 돌아가'
  ],
  explain:[
    '그렇게 보는 이유', '그게 무슨 말이야', '이유를 알려 줘', '왜 그렇게 말해', '어째서 그런지',
    '무슨 뜻이야', '왜 그렇게 생각해', '그렇게 판단한 근거는', '그건 왜 그래', '근거가 뭐야',
    '쉽게 설명해 줄래', '어떻게 나온 거야', '어떻게 계산한 거야', '어떤 기준으로 봤어', '그게 이해가 안 가',
    '무슨 소린지 모르겠어', '왜 그런 건데', '그렇게 말한 이유가 있어', '좀 더 자세히 풀어 줘', '설명 좀 해 줘',
    '어떤 뜻이야', '그게 왜 그런지 궁금해', '좀 더 쉽게 말해 줘', '대체 무슨 말인지', '왜 그렇게 봐',
    '이유가 궁금한데', '왜 그런지 말해 줘', '어떻게 보는 건지', '무슨 뜻인지 설명해 줘', '쉽게 풀어 봐'
  ],
  recommend:[
    '그래서 넌 어떻게 하는 게 나을 것 같아', '어떻게 하는 게 좋아', '너라면 어떻게 할래', '디디 생각은 어때', '추천해 줘',
    '하는 게 나을까', '결론적으로 어떻게 하라고', '널 믿을게 골라 줘', '뭐가 더 나아', '너라면 할 거야',
    '어떤 게 더 좋겠어', '어떻게 하는 편이 낫겠어', '그래서 할까 말까', '조언 좀 해 줘', '하나만 권해 줘',
    '네 의견이 궁금해', '너는 뭐가 나을 거 같아', '내가 어떻게 하면 좋을까', '그래서 하는 게 낫다는 거야', '네 추천은',
    '둘 중에 뭘 고를래', '뭐가 더 유리해', '뭐가 좋을지 골라 줘', '니 생각은', '그래서 어떻게 할까',
    '너라면', '네가 보기에는', '네가 골라 줘', '하는 편이 나을 것 같아', '그래서 넌 어때'
  ],
  unclear:[
    '그거는', '어쩌지', '음 그게', '그건', '어떡해',
    '그러면 그거', '그게', '이거는', '음', '그래서',
    '나도 그거', '뭔가 좀', '음 그러니까', '어쩌나', '어떡하지',
    '그럼 나는', '그 다음은', '그거 말이야', '근데 있잖아', '그러니까 그게',
    '그럼요 그거', '저건', '그쪽은', '저기 말이야', '그럼 어떻게',
    '그건 뭐야', '그럼 이거', '저기 그거 있잖아', '아까 그건', '여기서는'
  ],
  ack:[
    '그렇구나', '고마워', '응 알았어', '이해했어', '그랬구나',
    '네 알겠습니다', '응 그렇네', '아하', '그래 알겠어', '그렇군요',
    '그렇구먼', '감사해요', '오케이', '아 이해됐어', '고맙습니다',
    '알았어 고마워', '수고했어', '도움이 됐어', '그런 거였어', '그렇네',
    '이제 알겠다', '잘 알았어', '고맙다', '덕분에 알았어', '그래 고마워',
    '감사합니다', '이제 알겠어', '고맙네', '오 좋네', '응 맞아'
  ],
  correct:[
    '그 말이 아니야', '아니 그 얘기 말고', '그거 아니라고', '내 말은 그게 아닌데', '잘못 알아들었어',
    '그 뜻이 아니고', '딴소리 하지 마', '질문을 잘못 이해했네', '내가 물은 건 그게 아니야', '아니 그건 말고',
    '엉뚱한 소리야', '다른 얘기야', '그건 틀렸어', '내 뜻은 그게 아니야', '잘못 말했어',
    '아니야 다시 생각해 봐', '그거 말고 다른 거', '내 말이 잘못 전달됐나 봐', '그렇게 말한 적 없어', '잘못 짚었어',
    '그렇게 물어본 게 아닌데', '아니 그런 뜻이 아니야', '그게 아니라고', '그 질문 말고', '그건 내가 원한 게 아니야',
    '그런 말이 아닌데', '그건 아니지', '아니 그 얘기가 아니라', '내가 물어본 게 달라', '틀린 답이야'
  ],
  repeat:[
    '다시 말해 줘', '한 번 더 알려 줘', '방금 뭐라고 했어', '다시 얘기해 봐', '뭐라고 했지',
    '못 들었어', '아까 뭐라고 했더라', '한 번만 더 보여 줘', '다시 보여 줘', '똑같이 다시 해 줘',
    '방금 말한 거 다시 말해 줄래', '한 번 더 들려 줘', '방금 대답 다시', '다시 한 번 부탁해', '마지막 말 다시',
    '한 번 더', '못 봤어 다시', '다시 알려 줘', '같은 답 다시 읽어 줘', '뭐랬어',
    '방금 거 한 번 더', '한 번 더 말해 봐', '다시 들려줘', '똑같은 말 한 번만 더', '방금 답 반복해 줘',
    '처음부터 다시 읽어 줘', '뭐라고 그랬어', '전에 한 말 반복해 줘', '방금 한 말 다시 해', '그거 다시 읽어 줘'
  ],
  hold:[
    '응', '네', '그래', '왜', '아니',
    '응 해 줘', '그거 해 줘', '그거 찾아 줘', '그냥', '아니 괜찮아',
    '개인 사정이 있어', '그냥 궁금해서', '그건 비밀이야', '어디서 해', '어디 있어',
    '다시 할게', '그건 나중에', '좋아', '그럴게', '그날이야',
    '그게 좀 힘들어서', '고마워 근데 다른 걸 물을게', '말하고 싶지 않아', '괜찮을 것 같아', '지금 말고',
    '나도 모르겠어', '나는 어떻게 되는데', '다르게 해 줘', '그러니까 궁금해', '조금 있다가 할래'
  ]
};

// The ordinary app router owns new requests, explicit dates and actions.
// A short follow-up must never generate a tool name, recipient or parameter.
const topic=/[0-9a-z]|날짜|오늘|금일|내일|모레|어제|그제|그날|그달|그때|전날|다음날|다음주|이번주|주말|월말|요일|올해|작년|이번달|지난달|다음달|저번달|크리스마스|성탄|명절|설날|추석|신정|휴무|병가|휴가|쉬고|쉴까|근무|일지|카트|클럽|사진|골프|라운드|배치|순서|순번|티오프|당번|출근|퇴근|출발|스페어|팀수|수익|수입|정산|비용|지출|계산기|얼마|돈|금액|목표|캐디피|번돈|보험|교통|차량|영수증|기록|문서|서류|날씨|기온|예보|비가|바람|눈이|여행|행사|약속|병원|몸|아프|아파|피곤|힘들|이유는말|마음|사정|아픈|대바|신청|취소|승인|등록|수정|삭제|변경|저장|알림|보내|공유|연락|로그인|비번|번호|명단|설정|열어|화면|메뉴|언제|어디|누구|누가|몇/;
const mixed=/그리고|그런데|그러고나서|또하나|다른질문|물어볼|말고도|그다음에|그건됐고|고마(?:워|운데)근데|알았(?:어|는데)근데|이어서다른|신청|말해주고|알려주고|보여주고|고마워.{1,5}알려|다시.{0,8}(?:비올|비온|눈올|눈온|출석|반납|인수)/;
const personal=/가족|스트레스|이유는묻지|개인적|비밀|질문하지|친구|지쳤|지쳐|시간이|있는날|식구|수술|학교|제사|감기|병원|미루|진료|늦잠|쉬고싶|바빠|아파|외출|생일|만나|부고|장례|휴식|기운|허리|어깨|연속|식비|부모님|엄마|아빠|나중에/;
const fragment=/^(?:아|글쎄|그[럼건게거래]|저기|그러면|그러니까|그래서|어떻게|어쩌지|어떡하지|어쩌나|어떡해|음|저건|이거|나는|나도|그쪽|뭔가|근데|다음은|말이야|뭐야|있잖아|는|은|이|가|로|지|도|만|요)+$/;

function compact(raw){
  return raw.normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}\p{Cf}ᄏ후ᅲ]/gu,'');
}
function normalize(s){
  return s.replace(/^디디(?:야|님)/,'').replace(/디디/g,'너')
    .replace(/이야기/g,'얘기').replace(/(?:조금|좀|제발|진짜|혹시|정말)/g,'')
    .replace(/니가|너가/g,'네가').replace(/이젠/g,'이제').replace(/아냐/g,'아니야')
    .replace(/뜻인지|뜻이에요|뜻인가/g,'뜻이야').replace(/이해가안돼/g,'이해가안가')
    .replace(/그이유/g,'이유').replace(/이유가(?:뭘까|뭐야|뭔지|뭐지|궁금한데)$/,'이유가뭐야')
    .replace(/그런얘기(?:가|이)?/g,'그런말이').replace(/틀린(?:말|얘기|답)(?:이)?/g,'틀린답이')
    .replace(/니생각/g,'네생각').replace(/보기엔/g,'보기에는')
    .replace(/어떻게하는편이/g,'어떻게하는게').replace(/어떡하/g,'어떻게하')
    .replace(/(?:딱)?하나만(?=골라)/g,'').replace(/다시한번(?=말|얘기|읽어|알려|보여)/g,'다시')
    .replace(/한번만더/g,'한번더').replace(/말씀이/g,'말이').replace(/한번다시/g,'다시')
    .replace(/(?:것|꺼)(?=도|는|야|로|지|만|같|말|$)/g,'거')
    .replace(/(?:주세요|주실래요?|줄래요?|주시겠어요?|주라|줄수있어|줘요)$/,'줘')
    .replace(/(?:이에요|에요|예요)$/,'이야').replace(/(?:요|용|여)$/,'');
}
function features(s){
  const keys=new Set();
  for(let size=2;size<=4;size++)for(let i=size;i<=s.length;i++)keys.add(s.slice(i-size,i));
  return keys;
}
// Inverted index of synthetic examples. Only immutable training features
// survive between calls. Rare overlapping character spans receive more weight.
const entries=[],index=new Map(),exact=new Map();
for(const [label,phrases] of Object.entries(training))for(const phrase of phrases){
  const s=normalize(compact(phrase));
  const id=entries.push({label,length:s.length,norm:0})-1;
  exact.set(s,exact.has(s)&&exact.get(s)!==label?'hold':label);
  for(const g of features(s)){
    if(!index.has(g))index.set(g,{ids:[]});
    index.get(g).ids.push(id);
  }
}
export const followExampleCount=entries.length;
for(const [g,entry] of index){
  entry.weight=Math.log(1+entries.length/entry.ids.length)*(g.length-1);
  for(const id of entry.ids)entries[id].norm+=entry.weight;
}
export function classifyFollowup(raw){
  if(typeof raw!=='string'||raw.length>96)return;
  const value=compact(raw);
  if(!value||value.length>32||topic.test(value)||mixed.test(value)||personal.test(value))return;
  const s=normalize(value);
  if(!s)return;
  if(exact.has(s))return exact.get(s)==='hold'?undefined:exact.get(s);
  if(s.length<3)return;
  const scores=new Map(),candidates=new Map();
  let norm=0;
  for(const g of features(s)){
    const item=index.get(g);
    norm+=item?.weight??2*(g.length-1);
    if(item)for(const id of item.ids)scores.set(id,(scores.get(id)||0)+item.weight);
  }
  for(const [id,dot] of scores){
    const {label,norm:weight,length}=entries[id];
    if(dot<10||length<3)continue;
    const confidence=dot/Math.sqrt(norm*weight);
    candidates.set(label,Math.max(candidates.get(label)||0,confidence));
  }
  const [[winner,score]=[],[,second=0]=[]]=[...candidates].sort((a,b)=>b[1]-a[1]);
  if(!winner||winner==='hold'||score<0.36||score-second<0.10)return;
  if(winner==='unclear'&&!fragment.test(s))return;
  if(winner==='repeat'&&!/다시|한번|반복|똑같|못들|뭐라|뭐랬|방금/.test(s))return;
  return winner;
}
