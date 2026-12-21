// A bounded, local spelling pass over the question. The index contains
// reviewed tool words, never prompts, phone numbers, names or account data.
// Map a jongseong and its matching initial to the same keyboard key. This
// also handles an extra or unfinished jamo, e.g. 추처ㄴ vs 추천.
const initial='rRseEfaqQtTdwWczxvg';
const medial='k o i O j p u P h hk ho hl y n nj np nl b m ml l'.split(' ');
const final='r R rt s sw sg e f fr fa fq ft fx fv fg a q qt t T d w c z x v g'.split(' ');
function keys(word){
  let s='';
  for(const ch of word.normalize('NFD')){
    const n=ch.charCodeAt(0);
    s+=initial[n-0x1100]||medial[n-0x1161]||final[n-0x11a8]||ch;
  }
  return s;
}
function signatures(s){
  const out=[s];
  for(let i=0;i<s.length;i++)out.push(s.slice(0,i)+s.slice(i+1));
  return out;
}
// Equal deletion signatures alone can hide two edits. Verify one missing,
// extra or wrong key, or a single adjacent transposition.
function near(a,b){
  if(a===b)return true;
  if(Math.abs(a.length-b.length)>1)return false;
  if(a.length>b.length)return near(b,a);
  let i=0;
  while(i<a.length&&a[i]===b[i])i++;
  if(a.length<b.length)return a.slice(i)===b.slice(i+1);
  return a.slice(i+1)===b.slice(i+1)||
    a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2);
}

const dictionary=new Map(), index=new Map();
function add(group,list){
  for(const word of list.split(' ')){
    const code=keys(word);
    dictionary.set(word,{group,code});
    for(const sig of signatures(code)){
      if(!index.has(sig))index.set(sig,new Set());
      index.get(sig).add(word);
    }
  }
}
add('work','순번 근무 배치표 본배치 가배치 순번표 출근 출발 티오프 백대기 근무일지 근무일수');
add('weather','날씨 강수확률 일기예보 준비물');
add('swap','대바 스페어');
add('off','휴무 반영');
add('suggest','추천');
add('pay','수익 수입 정산 캐디피');
add('net','순익 순수익');
add('cost','지출');
add('gear','카트 클럽');
add('photo','사진 전후사진');
add('visual','그래프 마인드맵 꺾은선 막대그래프');
add('contact','연락처 전화번호');
const privateTerms=['로그인','비밀번호','인증번호','계좌번호','보안코드'].map(w=>[w.length,keys(w)]);
// Scan before word and name locks, including across spaces. This only
// abstains; it never reconstructs a credential or an applicant's name.
function sensitiveTypo(text){
  const compact=text.replace(/[\s._·-]/g,'');
  for(const hit of compact.matchAll(/[가-힣ᄀ-ᇿ]+/g)){
    const run=hit[0];
    for(let i=0;i<run.length-2;i++){
      for(const [n,code] of privateTerms){
        if(i+n<=run.length&&near(keys(run.slice(i,i+n)),code))return true;
      }
    }
  }
  if(/휴무|병가|휴가|대바/.test(compact)){
    for(const m of compact.matchAll(/(?=([가-힣]{3}))/g)){
      if(m[1]!=='신청자'&&near(keys(m[1]),keys('신청자'))&&/누구|명단|보여|조회|확인|이름|알려|목록/.test(compact))return true;
    }
  }
  return false;
}
const known=new Set([...dictionary.keys(),...'프조 포조 당조 당번 벌당 포찾 조출 후출 찾근 휴가 연차 휴일 복무 업무 급여 근로 근처 근거 신청 신고 취소 접수 승인 허가 예약 대기 대박 대화 대비 대리 대신 대답 대회 대여 대금 차례 순서 일정 차트 카드 사전 사진관 사장 자신 사실 사인 기분 기온 추첨 추천인 미리 반응 연결 날이 날은 날도 날에 날짜 내일 매일 오늘 어제 모레 수업 수액 수기 수천 수만 수억 수백 수십 수수료 수분 출금 이번 저번 지난 주말 실수입 실수익 총수익 총수입 순수입 보너스 순번제 장비 전체 제외 아니 말고 없이 안돼 안해 안되 신청자 연락해 연락줘 공지사항 제출 정상 마진 클립 춘천 적금 외출 가방 미팅 반장 공지 직장 지침 시작 접촉 매출 기념 공부 사진첩 내역 지난달 공개 사업 추정 추석 추천서 사진전 보관 물품 수집 수신 보정 카톡 카드값 출전 휴양 실적 대여 대출 매장 노력 수당 관리 교대 지각 취침 기록 미정 공휴일 통화 그만 안락처'.split(' ')]);
const longest=Math.max(...[...dictionary.keys()].map(w=>w.length));
const startCue=/(?:오늘|어제|내일|모레|그날|그때|그럼|내|낼|이번달|지난달|이달|올해|작년|월별|지금까지|전후|카트|클럽|휴무|순번|근무|대바|날씨|사람|후보|스페어|수익|수입|지출|정산|사진|\d(?:월|일|년|번|부)|(?:일|월)에|는데|은데|하고|이랑|랑|을|를|는|와|과|할|좀|다시|도|안|못)$/;
const nextCue=/^(?:[ᄏ후ᅲ]{2,}|[을를이가은는에의과와도만좀로랑]|으로|하|해|할|알려|보여|어때|어떻|확인|조회|부탁|가능|몇|얼마|전후|추천|후보|상대|신청|반영|순번|근무|날씨|대바|스페어|카트|클럽|사진|비교|쓰|써|쓸|그래프|표로|안|빼고|말고|하지|주세요|줘)/;
const dateCue=/오늘|내일|낼|어제|모레|그날|이번|지난|올해|다음주|요일|\d(?:일|월|년|부)|크리스마스/;
function relevant(group,other,right){
  switch(group){
    case 'work': return dateCue.test(other)||/배치|근무|날씨|순번|출근|대바|앞에|몇번|가능성|가능할|몇시|스페어/.test(other);
    case 'weather': return dateCue.test(other)||/순번|기온|예보|출근|준비|우산|골프장|강수/.test(other)||/^(?:좀)?(?:알려|어때|어떻)/.test(other);
    case 'swap': return /쉬|순번|스페어|휴무|후보|추천|누구|맞바|자리|교환|상대|근무확률|근무가능성/.test(other)||dateCue.test(other)&&(/^(?:할|하|해|후보|상대)/.test(right)||/해(?:줘|주)/.test(other));
    case 'off': return dateCue.test(other)&&/어때|어떻/.test(other)||/쉬|쓰|쓸|써|신청|반영|휴무|승인|반려|대바|미반영|명단|사유/.test(other);
    case 'suggest': return dateCue.test(other)&&/^해(?:줘|주)/.test(right)||/(?:하|해주)?지(?:마|말)|말고/.test(right)||/대바|스페어|순번|휴무|쉬기|쉬면|후보|좋은날|언제/.test(other);
    case 'gear': return /사진|전후|비교|점검|반납|인수|번호|\d번/.test(other);
    case 'photo': return /카트|클럽|골프채|인수|반납|전후|찍은|찍어|비교/.test(other);
    case 'net': case 'pay': case 'cost':
      return /이번달|지난달|저번달|이달|올해|그달|\d월|\d년|누적|지금까지|월별|정산|캐디피|수익|지출|번돈|그래프|얼마|세금|만원|팁|pdf/i.test(other);
    case 'visual':return /이번달|지난달|수입|수익|월별|지출|정산|추이|비교|대바|후보|추천|기능|보여|바꿔|그려|만들/.test(other);
    case 'contact': return true; // separate, stricter checks below
    default:return false;
  }
}
function candidates(value){
  const code=keys(value), words=new Set();
  for(const sig of signatures(code)){
    for(const word of index.get(sig)||[]){
      if(word.length!==value.length&&!/[ᄀ-ᇿ]/.test(value))continue;
      if(near(code,dictionary.get(word).code))words.add(word);
    }
  }
  return [...words];
}
function protectedSpans(text,isName){
  const locked=new Uint8Array(text.length);
  for(const hit of text.matchAll(/[가-힣]+/g)){
    const chunk=hit[0],base=hit.index;
    for(let i=0;i<chunk.length;i++){
      for(let n=2;n<=Math.min(longest,chunk.length-i);n++){
        const w=chunk.slice(i,i+n);
        if(known.has(w)||n<=4&&isName?.(w))locked.fill(1,base+i,base+i+n);
      }
    }
    if(/^(?:[가-힣]{2,4})(?:씨|님|회원|캐디님)/.test(chunk))locked.fill(1,base,base+chunk.length);
  }
  return locked;
}

// Only join an isolated first syllable to a domain word. Do not remove
// spaces globally: the original boundaries matter for names and numbers.
function joinFragments(text,isName){
  return text.replace(/(?<![가-힣0-9])(?![안못내그한두세일이삼더덜낼])([가-힣])\s+([가-힣]+)/g,(all,a,b,offset)=>{
    const joined=a+b;
    if(known.has(b)||isName?.(b))return all;
    for(let n=Math.min(longest,joined.length);n>=2;n--){
      const value=joined.slice(0,n),right=joined.slice(n);
      if(known.has(value)&&!dictionary.has(value)||isName?.(value)||right&&!nextCue.test(right))continue;
      const options=candidates(value).filter(w=>w[0]===a&&dictionary.get(w).group!=='contact');
      if(options.length!==1)continue;
      const group=dictionary.get(options[0]).group;
      const other=(text.slice(0,offset)+text.slice(offset+all.length)).replace(/\s/g,'');
      if(relevant(group,other,right))return joined;
    }
    return all;
  });
}

// A mistyped negative ending must never turn into a request to list people.
// Require an action stem and a sentence ending, e.g. not the connective 하지만.
function declined(text){
  const compact=text.replace(/[\s!?,.~…]/g,'').replace(/[ᄏ후ᅲ]{2,}$/,'');
  if(!/대바|스페어|연락처|전화번호|후보/.test(compact))return false;
  const end=compact.match(/(?:추천|대바|찾아|조회|연락|알려|보여|확인)(?:해주|해|주)?([가-힣]{2,3}?)(?:세요|요|줘|아줘|아주세요)?$/);
  return !!end&&!/만$/.test(end[1])&&['하지마','하지말','지마','지말'].some(w=>near(keys(end[1]),keys(w)));
}

// Candidates are evaluated against the original words only; a correction
// cannot be its own evidence for the next one.
export function readSpelling(original,isName){
  if(sensitiveTypo(original))return {text:original,sensitive:true};
  const text=joinFragments(original,isName);
  const locked=protectedSpans(text,isName),changes=[];
  let ambiguous;
  for(const hit of text.matchAll(/[가-힣ᄀ-ᇿ]+/g)){
    const run=hit[0];
    for(let i=0;i<run.length;i++){
      const start=hit.index+i;
      if(locked[start])continue;
      const left=run.slice(0,i);
      for(let n=Math.min(longest+1,run.length-i);n>=2;n--){
        const value=run.slice(i,i+n),right=run.slice(i+n),end=start+n;
        const words=candidates(value);
        if(!words.length)continue;
        if(locked.subarray(start,end).some(Boolean)||left&&!startCue.test(text.slice(0,start).replace(/\s/g,''))||
           right&&!nextCue.test(right)||/^(?:님|씨|회원|캐디님)/.test(right))continue;
        const other=(text.slice(0,start)+' '+text.slice(end)).replace(/\s/g,'');
        const good=words.filter(w=>relevant(dictionary.get(w).group,other,right));
        if(!good.length)continue;
        // An approximate noun alone is never consent. Accept a keyboard
        // variant of the phone label only with an explicit read request.
        if(good.some(w=>dictionary.get(w).group==='contact')&&
          (!/^(?:연락[쳐처]|열락처|전화번[호허])$/.test(value)||
           !/알려|보여|조회|확인|열어|주세요|부탁/.test(text.slice(end).replace(/\s/g,'')))){
          return {text:original,clarify:{source:'local',uncertain:true,answer:'대바 후보의 전화번호를 찾으시나요? 원하시면 “연락처 보여줘”라고 말씀해 주세요.'}};
        }
        const groups=new Set(good.map(w=>dictionary.get(w).group));
        if(groups.size>1){
          if(groups.has('net')&&groups.has('pay'))ambiguous={start,end};
          continue;
        }
        // Only 수입/수익 are synonyms among close spellings here.
        if(good.length>1&&!good.every(w=>w==='수익'||w==='수입'))continue;
        changes.push({start,end,word:good[0]});
        i+=n-1;
        break;
      }
    }
  }
  let result=text;
  for(const {start,end,word} of changes.slice().reverse())result=result.slice(0,start)+word+result.slice(end);
  // These forms retain the polarity. Never add or remove a negation.
  result=result.replace(/됬(?=을|어|다|는|지|고|나|으|더|지만|던)/g,'됐').replace(/안\s*돼(?=면|는|서가|고|지)/g,'안되')
    .replace(/않(?=\s*(?:됐|되|될|된|돼|잡힐|나면))/g,'안');
  // A colloquial time word is not the verb in "휴무 낼까?".
  if(/^(?:디디야?|그럼|그러면)?낼(?:아침|날씨|근무|순번|배치|대바|비와|출근|스페어|티오프|몇시)/.test(result.replace(/[\s~,!?…]/g,'')))
    result=result.replace('낼','내일');
  if(result!==original&&sensitiveTypo(result))return {text:result,sensitive:true};
  if(declined(original)||declined(result))return {text:result,clarify:{source:'local',answer:'네, 후보나 연락처를 따로 찾지 않을게요.'}};
  if(/\d[ᄀ-ᇿoOlI](?=\d*[년월일부번원]|만원)/.test(result))
    return {text:result,clarify:{source:'local',uncertain:true,answer:'숫자 사이에 글자가 섞여 있어요. 숫자만 한 번 확인해 주실래요?'}};
  if(ambiguous){
    const {start,end}=ambiguous;
    return {text,clarify:{source:'local',uncertain:true,answer:'어느 금액을 볼까요?',
      followups:[['총수입','수입'],['지출을 뺀 순수익','순수익']].map(([label,w])=>({label,question:text.slice(0,start)+w+text.slice(end)}))}};
  }
  return {text:result,changed:result!==original};
}
