// Only a complete request about the conversation changes the register.
// Never interpret a keyword inside a question, quotation or note as consent.
export function styleRequest(text){
  if(typeof text!=='string'||text.length>80)return;
  let s=text.normalize('NFKC').replace(/[\s!?,.~…ᄒᄏ]/g,'');
  if(!/^[가-힣]+$/.test(s))return;
  s=s.replace(/^(?:디디야?|저기|근데|그런데|부탁인데|앞으로는?|앞으론|이제부터는?|이제|이젠|다음부터는?|지금부터는?|다시|너는|너의|넌|너(?!무)|네가|네|지금보다|혹시|[저나](?:한테|에게)){0,5}/,'');
  const degree=/^(?:너무|많이|왜이렇게|이렇게|이리|왜이리|그렇게|좀더|조금만|조금은?|좀|정말|진짜|더|아주|살짝|약간){0,4}/;
  const speech=/^(?:말투|어투|답변|대답|설명|말|답)(?:이|가|은|는|을|를|도)?/;
  const aboutSpeech=speech.test(s);
  const target=s.replace(speech,'');
  s=target.replace(degree,'');
  if(aboutSpeech&&/^(?:차가워|차갑다|차갑네|무뚝뚝해|기계적이야|로봇같아|사무적이야)(?:요)?$/.test(s))return 'warm';
  if((aboutSpeech||target!==s)&&/^길(?:다|어|어요|어지네|어서불편해)$/.test(s))return 'brief';
  if((aboutSpeech||target!==s)&&/^딱딱(?:하다|해|하네|한데)(?:요)?$/.test(s))return 'warm';
  const end=/(?:말(?:을)?해|대답해|답변해|답해|얘기해|이야기해|알려|설명해|해|부탁해|부탁할게|부탁드립니다|바꿔|돌려|돌아와)(?:줘|주세요|주라|주면좋겠어|줄래|줄수있어|주겠어|봐)?(?:요)?$/;
  const request=s.replace(end,'').replace(/요$/,'');
  if(/^(?:다정하게|다정히|상냥하게|친근하게|친절하게|부드럽게|친구처럼|살갑게|다정한말투로|상냥한말투로)$/.test(request))return 'warm';
  // A request to speak warmly is distinct from comments about temperature.
  if(/^(?:따뜻하게|따스하게|딱딱하지않게|사람처럼)$/.test(request)&&
    (aboutSpeech||/말해|얘기해|답해|답변해|설명해|이야기해/.test(s)))return 'warm';
  if(/^(?:짧게|간단하게|간단히|간결하게|간결히|짧고간단하게|핵심만|요점만|요지만|요약해서|본론만|결론만|한줄로|한줄만|한마디로)$/.test(request))return 'brief';
  if(aboutSpeech&&/^(?:줄여|요약해)(?:줘|주세요|주라|줄래)?(?:요)?$/.test(s))return 'brief';
  if(/^(?:원래대로|평소처럼|원래처럼|기본으로|(?:기본|평소|원래|보통)(?:의)?말투로)$/.test(request))return 'normal';
}

// Copy only complete, app-authored phrases. The renderer cannot add a fact,
// move numbers to another field, interpret user text or choose a reader.
const eligible=new Set(['work','weather','wind','gear','rain','both','leave','ahead','gap','photos','gallery','ledger','pay']);
const skies=new Map([
  ['맑음으로 나와 있어요.','맑음'],['구름이 조금 끼겠어요.','구름 조금'],['하늘이 좀 흐리겠어요.','흐림'],
  ['안개 소식이 있어요.','안개'],['비 소식이 있네요.','비'],['눈 소식이 있네요.','눈'],['천둥과 번개 소식이 있어요.','뇌우']
]);
const numbers=s=>(s.match(/-?\d+(?:[./:,]\d+)*[°%]?/g)||[]).join('|');

// Agent answers put evidence in details. Only restyle the approved lead,
// leaving caveats, the evidence itself and follow-up actions intact.
function agentStyle(out,warm,pick){
  if(!out.planned||out.source!=='local'||out.context?.intent!=='help'||!out.details||
     out.choices?.length||out.action||out.report||out.photos)return out;
  const {answer,agent:{operation}}=out;
  let text=answer;
  if(operation==='monthly'&&out.detailsLabel==='자세히 보기'){
    text=answer
      .replace(/^((?:\d{4}년 )?\d+월 (?:순수익|총수입|등록한 지출)은 (?:\d{4}년 )?\d+월보다 [\d,]+원) (늘었|줄었)어요\.(?=\n|$)/,
        (_,facts,change)=>warm?pick('정산을 보니 ','함께 비교해 보니 ','두 달을 살펴보니 ')+facts+' '+change+'네요.':
          facts+(change==='늘었'?' 증가':' 감소'))
      .replace(/^((?:\d{4}년 )?\d+월과 (?:\d{4}년 )?\d+월)의 (순수익|총수입|등록한 지출)은 (-?[\d,]+원)으로 같아요\.(?=\n|$)/,
        warm?'$1의 $2은 $3으로 같네요.':'$1 $2은 각각 $3');
  }else if(operation==='candidate'&&out.detailsLabel==='판단 근거 보기'){
    text=answer
      .replace(/^(\d+월 \d+일은 (?:통합 순번 기준으로 )?)근무 가능성이 (\d+%)로 예상돼요\./,
        warm?pick('다시 보니 ','순번을 보니 ','다시 살펴보니 ')+'$1근무 가능성이 $2로 예상돼요.':'$1근무 예상 $2예요.')
      .replace(/^(\d+월 \d+일은 (?:통합 순번 기준으로 )?)아까는 (\d+%)였는데 지금은 (\d+%)로 바뀌었어요\./,
        warm?'다시 보니 $1아까 $2에서 지금 $3로 바뀌었네요.':'$1아까 $2에서 지금 $3로 바뀌었어요.');
  }else if(['find_days','save_days'].includes(operation)&&out.detailsLabel==='판단 근거 보기'){
    const known=answer.replace(/^이번 달 남은 휴무 횟수는 확인되지 않아요\. /,'').replace(/^통합 순번이라면 /,'');
    if(!/^(?:\d+월 \d+일\([일월화수목금토]\)|근무 가능성 (?:70% 이상|30% 미만)인 날은 없어요\. 그중 )/.test(known))return out;
    text=answer
      .replace(/(일\([일월화수목금토]\))에 일이 잡힐 가능성이 높아요\./,
        warm?'$1엔 일이 잡힐 가능성이 높아 보여요.':'$1엔 근무 가능성이 높아요.')
      .replace(/(일\([일월화수목금토]\))엔 (?:일이 잡힐 가능성|근무 가능성)이 낮아 휴무를 아끼셔도 좋겠어요\./,
        warm?'$1엔 일이 잡힐 가능성이 낮아 휴무를 아껴 두셔도 좋겠어요.':'$1엔 근무 가능성이 낮아 휴무를 아껴 볼 만해요.')
      .replace('꼭 쉬셔야 한다면 미리 휴무를 생각해 보세요.',
        warm?'꼭 쉬셔야 한다면 미리 휴무를 생각해 두셔도 좋겠어요.':'꼭 쉬실 땐 미리 휴무를 고려해 보세요.')
      .replace('조금 더 지켜봐도 좋겠어요.',warm?'조금 더 같이 지켜봐요.':'더 지켜봐도 돼요.');
  }
  return text!==answer&&numbers(text)===numbers(answer)&&(warm||text.length<answer.length)?{...out,answer:text}:out;
}

export function styleReply(out,style,previousVariant=0){
  if((style!=='warm'&&style!=='brief')||typeof out?.answer!=='string'||out.lookup)return out;
  const warm=style==='warm', variant=[1,2].includes(previousVariant)?previousVariant:0;
  const pick=(...lines)=>lines[variant];
  if(out.agent)return agentStyle(out,warm,pick);
  if(out.details)return out;
  const {answer,context:c}=out;
  if(out.capabilities===true){
    const [intro,body,example,...rest]=answer.split('\n');
    if(intro!=='저는 캐디님 곁에서 일정을 챙기는 디디예요!'||!body||!/^“.+”처럼 편하게 물어보세요\.$/.test(example)||rest.length)return out;
    if(!warm)return {...out,answer:'디디가 '+body,details:example,detailsLabel:'자세히 보기'};
    const hello=pick('네! 캐디님 곁에서 일정을 챙기는 디디예요!',
      '헤헤, 제 소개를 해 드릴게요. 캐디님 일정을 챙기는 디디예요!',
      '저는 캐디님 곁에서 일정을 챙기는 작은 골프공, 디디예요!');
    return {...out,answer:[hello,body,example].join('\n')};
  }
  const ids=c?.intent==='bundle'?c.ids:[c?.intent];
  if(!Array.isArray(ids)||!ids.length||!ids.every(id=>eligible.has(id))||c?.objective||c?.guidance||
    out.choices?.length||out.action&&out.action!=='pdf'||/휴무|휴가|신청|아프|아파|취소|비밀번호|로그인|없어요|못했|미확인|확인되지/.test(answer))return out;
  const rendered=answer.split('\n').map(line=>{
    const sky=line.replace(/^골프장 하루 예보를 보니 /,'');
    if(line!==sky&&skies.has(sky)){
      if(!warm)return '골프장 예보 · '+skies.get(sky);
      const together=ids.some(id=>['work','leave','both'].includes(id));
      const start=together?pick('골프장 예보도 챙겨 봤어요. ','참, 골프장 예보를 보니 ','골프장 예보도 같이 살펴봤어요. '):
        pick('골프장 하루 예보를 살짝 들여다봤어요. ','캐디님, 골프장 예보를 보니 ','골프장 예보부터 챙겨 봤어요. ');
      return start+(sky==='맑음으로 나와 있어요.'?'하늘이 맑겠어요.':sky);
    }
    return line
      .replace(/^본배치 기준 ((?:(?:단부제|\d+부) )?\d+번)으로 근무가 잡혔어요\.$/,
        warm?pick('본배치를 보니 캐디님은 $1으로 근무가 잡혔네요.','캐디님은 본배치 기준 $1으로 근무가 잡혔어요.','본배치에서 찾아봤어요. $1으로 근무가 잡혔네요.'):'본배치 기준 $1 근무예요.')
      .replace(/^순번 계산기에서는 (1·2부 합산|단부제|[12]부) 예상 순번은 앞에서 (\d+번째예요\.)/,
        warm?pick('순번 계산기를 살펴보니 $1 예상 순번은 앞에서 $2','같이 짚어 볼게요. 순번 계산기 기준 $1 예상 순번은 앞에서 $2','캐디님은 순번 계산기 기준 $1 예상 순번이 앞에서 $2'):'계산기 기준 $1 예상 순번 $2')
      .replace(/^((?:(?:단부제|\d+부) )?배치표 \d+번)이시네요\. 지금은 (스페어 \d+번)이고, 앞에 (\d+명)이 기다리고 있어요\.$/,
        warm?pick('캐디님은 $1이에요. 지금은 $2으로, 앞에 $3이 계시네요.','$1을 찾아보니 지금은 $2이네요. 앞에서 $3이 기다리고 계세요.','같이 살펴봐요. $1이고 지금은 $2이에요. 앞에 $3이 계세요.'):'$1 · 현재 $2 · 앞에 $3 대기 중이에요.')
      .replace(/^바로 다음 차례예요\.$/,warm?'바로 다음이 캐디님 차례네요.':'바로 다음이에요.')
      .replace(/^앞에 (\d+명)이 기다리고 있어요\./,warm?'앞에 $1이 기다리고 계시네요.':'앞에 $1 대기 중이에요.')
      .replace(/^(\d{1,4}번) 카트를 타셨어요\.$/,warm?'이날은 $1 카트를 타셨네요!':'카트 $1이에요.')
      .replace(/^사진은 모두 (\d+장)이에요\.$/,warm?'사진 $1을 한곳에 모아 봤어요.':'총 $1이에요.')
      .replace(/ 사진 (\d+장)이에요\. 누르시면 크게 보실 수 있어요\.$/,warm?' 사진 $1을 찾았어요! 살짝 누르면 크게 보실 수 있어요.':' 사진 $1 · 눌러서 확대해요.')
      .replace(/^((?:\d+년 (?:\d+월 (?:\d+일 )?)?)?)((?:순수익|수입)은|팁을 뺀 캐디피는) (-?[\d,]+원)이에요\.$/,
        warm?pick('$1정산표를 살펴보니 $2 $3이네요.','$1기록을 모아 보니 $2 $3이에요.','$1정산표에 나온 $2 $3이에요.'):
          (_,date,what,value)=>date+what.slice(0,-1)+' '+value);
  }).join('\n');
  return rendered!==answer&&numbers(rendered)===numbers(answer)?{...out,answer:rendered}:out;
}
