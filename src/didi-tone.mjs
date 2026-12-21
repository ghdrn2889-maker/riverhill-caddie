// Learn the conversational register of short reactions from fictional
// examples, not from production messages. The output can only select a line
// of dialogue and never authorizes a data lookup.
const examples={
  relief:['다행이다','정말 다행이야','다행이네','이제 맘이 놓여','이제 안심이 된다','한시름 놨어','안심이 되네','한숨 돌리겠네','걱정 덜었다','마음이 좀 놓이네'],
  happy:['신난다','와 신나','너무 좋아','기분 좋다','기분이 좋아','정말 잘됐다','너무 기뻐','나 오늘 행복해','너무 행복하다','기분 최고야'],
  concerned:['아직 걱정돼','자꾸 걱정되네','좀 걱정이야','나 너무 불안해','마음이 불안해','신경 쓰이네','어쩐지 불안하다','마음이 무거워','마음이 놓이질 않아','마음이 안 놓여'],
  confused:['헷갈려','머리가 복잡하네','뭐가 뭔지 모르겠네','어려워','너무 복잡해','알아듣기 어려워','설명이 너무 길어','말이 너무 길어','너무 길다','무슨 소린지 잘 모르겠어'],
  neutral:['날이 너무 좋아','안 좋아','좋지 않네','그래서 어떻게 해','그냥 볼래','그게 뭐였지','복잡하지 않아','어려운 일은 아니야','걱정하지 마','안심이 안 돼']
};
const simplify=s=>s.normalize('NFKC').replace(/[\s\p{P}\p{S}ᄏ후ᅲ]/gu,'')
  .replace(/^디디야?/,'').replace(/^(?:아휴|휴|아|와|오|하|이제|약간|괜히|많이|조금|엄청|그나마)+/,'')
  .replace(/마음이/g,'맘이').replace(/걱정이되/g,'걱정되').replace(/진짜|정말|너무|좀/g,'')
  .replace(/하네(?:요)?$/,'하다').replace(/요$/,'');
const features=s=>new Set([...s].flatMap((_,i)=>[2,3].filter(n=>i+n<=s.length).map(n=>s.slice(i,i+n))));
const bank=Object.entries(examples).flatMap(([key,lines])=>lines.map(line=>({key,keys:features(simplify(line))})));
export const toneExampleCount=bank.length;
export function reaction(raw){
  if(typeof raw!=='string'||raw.length>45||/[\dA-Za-z?？]|너라면|어떻게|그럼|알려|확인|조회|보여|설명해|해줘|주라|궁금|대신|신청|추천|날씨|근무|휴무|아파|아픈|힘들|수익|사진|연락|전화|내일|고마|그날|모레|어제|아니야|괜찮아|지않아/.test(raw))return;
  const s=simplify(raw),keys=features(s);
  if(s.length>16||!keys.size)return;
  let score=0,second=0,hit;
  const best={};
  for(const row of bank){
    let agree=0;
    for(const g of keys)if(row.keys.has(g))agree++;
    best[row.key]=Math.max(best[row.key]||0,2*agree/(keys.size+row.keys.size));
  }
  for(const [k,v] of Object.entries(best)){
    if(v>score){second=score;score=v;hit=k;}
    else second=Math.max(v,second);
  }
  if(score<0.48||score-second<0.13||hit==='neutral')return;
  if(/안|않|못|없|아니|싫|별로/.test(s.replace(/안심|불안|안놓|놓이질않/g,'')))return;
  return hit;
}

export function respondToMood(mood,kind,repeat){
  if(mood==='relief')return repeat?'그럼 잠깐 숨 돌리셔도 좋겠어요.':'휴, 마음이 좀 놓이신다니 저도 한결 가벼워졌어요.';
  if(mood==='happy')return repeat?'그 기분, 오래오래 이어졌으면 좋겠어요!':'와, 저까지 기분이 좋아져요! 저도 모르게 통통 뛰었어요.';
  if(mood==='concerned'){
    if(repeat)return '천천히 말씀하셔도 돼요. 제가 여기서 듣고 있을게요.';
    if(kind==='off')return '마음에 걸리시는 게 있군요. 쉬실 수 있을지가 제일 걱정되세요?';
    if(kind==='work')return '순서가 마음에 걸리시나 봐요. 지금 알 수 있는 것부터 같이 짚어 볼까요?';
    if(kind==='weather')return '날씨 때문에 마음이 쓰이시나요? 챙겨 가실 것부터 같이 살펴봐요.';
    return '마음이 좀처럼 놓이지 않으시나 봐요. 뭐가 제일 마음에 걸리세요?';
  }
}
