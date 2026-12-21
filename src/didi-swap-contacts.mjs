// Only names selected by the authenticated swap reader may enter this tool.
// Numbers never enter a conversation frame, model input, feedback or reply text.
const person=s=>typeof s==='string'&&/^[가-힣]{2,4}$/.test(s);
const batch=xs=>Array.isArray(xs)&&xs.length>0&&xs.length<=3&&xs.every(person)&&new Set(xs).size===xs.length;
const mobile=s=>typeof s==='string'&&/^01[016789]\d{7,8}$/.test(s);
const compact=s=>s.replace(/[\s.,?!~…·。]/gu,'');
const reply=answer=>({answer,source:'local'});
const scope='대바로 추천한 분들의 연락처만 여기서 볼 수 있어요. 먼저 어느 날 대바할지 말씀해 주세요.';
const invalid='방금 추천한 분 중에서 골라 주세요. “첫 번째 분 연락처”처럼 말씀하셔도 돼요.';

export function createSwapDirectory({official,retired,loadJSON}){
  return names=>{
    if(!batch(names)||!Array.isArray(official)||!Array.isArray(retired))return null;
    const data=loadJSON('roster-phones.json',null);
    if(!data||typeof data!=='object'||Array.isArray(data))return null;
    return names.map(name=>{
      const allowed=official.indexOf(name)>=0&&official.indexOf(name)===official.lastIndexOf(name)&&!retired.includes(name);
      const v=allowed&&Object.hasOwn(data,name)?data[name]:null;
      const phone=typeof v==='string'?v.replace(/[\s()-]/g,''):'';
      return {name,phone:mobile(phone)?phone:null};
    });
  };
}

export function offerContacts(names,iso,now){
  if(!batch(names))return;
  const count=names.length;
  const who=count===1?'이분':count===2?'두 분':'세 분';
  return {offer:{count,prompt:who+'의 연락처도 보여드릴까요?'},
    selection:{names:[...names],iso,until:now+10*60*1000,pending:true}};
}

// Keep the result separate from the answer and validate even the directory's
// output against the exact chosen subset. Never look up a name from a prompt.
export function contactCards(directory,names){
  try {
    const cards=batch(names)&&directory(names);
    if(Array.isArray(cards)&&cards.length===names.length&&cards.every((item,i)=>item?.name===names[i])){
      const swapContacts=cards.map(({name,phone})=>({name,phone:mobile(phone)?phone:null}));
      return {...reply(swapContacts.some(x=>x.phone)?'여기 있어요. 전화나 문자를 눌러 직접 연락하실 수 있어요.':
        '앱에 등록된 번호를 찾지 못했어요.'),swapContacts};
    }
  }catch{/* Do not log directory data. */}
  return reply('지금은 연락처를 불러오지 못했어요. 잠시 뒤에 다시 물어봐 주세요.');
}

const yes=/^(?:응+|웅+|넵|네+|예+|그래|그래요|좋아|좋아요|부탁해요?|알려줘|보여줘|보여주세요|ㅇㅇ)(?:응|네|그래|그럼|좋아|다|좀|같이|함께|알려줘|보여줘|알려주세요|보여주세요|부탁해요?|줘|요)*$/;
const no=/^(?:아니(?:야|요|오)?|아뇨|괜찮아|됐어|다음에|나중에|필요없어|안볼래|안봐도돼)(?:괜찮아|됐어|다음에|나중에|필요없어|요)*$/;
const phoneWord=/(?:연락처|(?:휴대폰|핸드폰|휴대전화|전화|폰|연락)번호|전번)/;
const verb=/^(?:도|를|는|을|만|은|가|이|랑|좀|같이|함께|다|모두|전부|한번에|각각|알려|보여|찾아|확인|조회|궁금해|뭐야|뭐예요|필요해|어떻게돼|열어|띄워|줘|주세요|줄래|줄수있어|줄수있을까|주실래|부탁해|해|볼래|봐|요)*$/;
const prefix=/^(?:디디야?|네|응|그래|좋아|그럼|그러면|혹시|아까|방금|위에|그중에서|그중|좀|먼저|같이|함께|추천해준|추천해주신|추천한|추천받은|알려준|골라준|대바할|대바|후보로)*/;
const group=/^(?:이|그|저|위)?(세|두|한|[123])?(?:분|명|사람|캐디님?|후보|추천자|상대방?)?(?:들)?(?:의|한테)?(?:모두|전부|다|각각|같이|함께)?$/;
const ordinals=[/^(?:첫|첫번|한번|1번)째?$|^처음$/, /^(?:두번|둘|2번)째?$/, /^(?:세번|셋|3번)째?$/];
function subset(target,names){
  const s=target.replace(prefix,'');
  const all=group.exec(s);
  if(all){
    const count=({한:1,두:2,세:3})[all[1]]||Number(all[1]);
    return !count||count===names.length?names:null;
  }
  const key=s.replace(/(?:캐디님|캐디|사람|후보|분|씨|님)?(?:의|만|도)?$/,'');
  const index=names.includes(key)?names.indexOf(key):key==='마지막'?names.length-1:ordinals.findIndex(re=>re.test(key));
  return names[index]?[names[index]]:null;
}

// Strictly separate a combined request from its final contact clause.
// The original swap question still goes through scope and eligibility checks.
export function contactRequest(question,selection,now){
  const s=compact(question);
  const active=selection&&now<selection.until&&batch(selection.names);
  if(active&&selection.pending&&no.test(s))return {reply:reply('네, 연락처는 열지 않을게요.')};
  if(active&&selection.pending&&yes.test(s))return {names:selection.names};
  let match=phoneWord.exec(s);
  if(!match&&active&&!/카트|배치|순번|스페어|회원|인증|계좌|차량|근무|팀번호|락커|사물함/.test(s))match=/번호/.exec(s);
  if(!match){
    if(active&&/^(?:첫번째|첫째|두번째|둘째|세번째|셋째|마지막|[123]번째)(?:분|사람)?(?:만|도)(?:알려줘|보여줘|요)?$/.test(s)){
      const names=subset(s.replace(/(?:알려줘|보여줘|요)$/,''),selection.names);
      return names?{names}:{reply:reply(invalid)};
    }
    return;
  }
  const left=s.slice(0,match.index),right=s.slice(match.index+match[0].length);
  if(/빼고|원하지않|말고|지마|지말|필요없|괜찮아|말아|안보여|안알려/.test(s))return {reply:reply('네, 연락처는 열지 않을게요.')};
  if(!verb.test(right))return {reply:reply('추천한 분의 연락처 확인만 도와드려요. 전화나 문자는 직접 보내 주세요.')};
  if(/대바|대기바꿈/.test(left)&&/추천|찾아|골라/.test(left)&&!group.test(left.replace(prefix,''))){
    const before=question.split(phoneWord,1)[0];
    const base=before.match(/^(.+?(?:추천|찾아|골라)(?:\s*(?:해|해주고|하고|해서))?(?:\s*(?:줘요?|주세요|줄래|주고|주실래))?)(?:[.!?,\s]|그리고|그분들|그\s*사람들|후보들|의|같이|함께)*$/u);
    if(base)return {combined:base[1]};
  }
  if(!active)return {reply:reply(scope)};
  const names=subset(left,selection.names);
  return names?{names}:{reply:reply(invalid),retry:true};
}
