// The reader can describe the decision process only if the retrieved clause
// itself specifies one. Do not convert a default, interview or review into
// an automatic penalty or a guaranteed exemption.
const dispute=/무조건|자동|확정|잘못|과실|책임|소명|항변|억울|예외없|누구탓|경위|내말|내얘기|내이야기|일방적|반드시|꼭받|원칙|강제|가만히|무관하게|상관없|아닌데|아니어도|부당|면제|봐줘|피할|의견|벌당.*(?:받|해야|맞아|결정|정해|하나|인가|줘)|최종결정|누가결정|사정도|상관없이|설명할기회/;
const normalize=q=>q.normalize('NFKC').replace(/[^가-힣0-9]/g,'');
// A consequence (such as duty) is not a new incident. Keep the case in
// focus when the user challenges its application, even without "그럼".
export function dutyIntent(q){
  if(/몇시간|몇시부터|몇시까지|근무시간|시작시간|종료시간|얼마나(?:서|오래|근무|일하|있어)|종일|시간을?비워/.test(q))return 'hours';
  if(dispute.test(q)||/내탓|귀책|부주의|제외대상|면책|부과|서야|받아야|안서도|안해도|당번.*(?:생기|붙어|적용|해야|서니|나와)/.test(q))return 'decision';
  // A bare reference to a duty is not evidence for the standard shift.
  if(/당번/.test(q)&&!/병가당번|벌당번|순번당번|3부(?:반|제)?당번|시간|일정|언제|찾근|휴무|몇번|몇회|하루|무슨뜻|종류|누구/.test(q))return 'decision';
}

export function procedure(choice,question){
  if(!choice)return;
  const q=normalize(question);
  if(!dispute.test(q)&&!choice.review)return;
  if(/근무시간|몇시부터|몇시까지|동계대체|무슨뜻|뜻이뭐|어디에있/.test(q)&&!/(과실|잘못|무조건|면제)/.test(q))return;
  const sources=[];
  for(const section of choice.sections){
    for(const line of section.lines){
      if(!/(?:면담|말을 들|의견을 들).*(?:결정|판단)/.test(line))continue;
      if(/지원 근무자/.test(line)&&!q.includes('지원')&&!choice.topics.includes('근무 지원'))continue;
      if(line.includes(' | ')&&!q.includes(normalize(line.split(' | ')[0]))&&!choice.topics.includes(line.split(' | ')[0]))continue;
      if(/^\d차|^\d회/.test(line)&&!/[12]차|[12]회|두번|처음/.test(q))continue;
      sources.push({section,line});
    }
  }
  // Do not apply an unrelated interview from a different infraction.
  const found=sources.filter(({section})=>choice.topics.some(t=>normalize(section.title).includes(normalize(t)))||
    section.title.split(/[ ·]+/).some(t=>t.length>1&&q.includes(t))||
    section.lines.some(line=>line.includes(' | ')&&q.includes(normalize(line.split(' | ')[0]))));
  if(!found.length)return;
  const {section,line}=found[0];
  const hearing=line.match(/(.+?)을 원칙으로 하며, (.+?) 양쪽 말을 들은 뒤 최종 결정한다/);
  if(hearing){
    const [,defaultAction,parties]=hearing;
    const unit=defaultAction.match(/(\d+)(일|회|시간)$/);
    const mismatch=unit&&q.includes(unit[1]+(unit[2]==='일'?'회':'일'));
    const basis=mismatch?'개정안은 ‘'+defaultAction+'’을 원칙으로 해요.':'개정안에서는 ‘'+defaultAction+'’이 원칙이에요.';
    const unheard=/안들|안물|안듣|안들었|못했|안했|한쪽|일방|내말|내얘기/.test(q);
    const answer=unheard?'아직 설명할 기회가 없었다면 최종 결정 전인지부터 확인해 보세요. 개정안에는 '+parties+' 양쪽 이야기를 듣는 절차가 있어요.\n“아직 제 설명을 드리지 못했어요. 결정 전에 경위를 말씀드릴 수 있을까요?”라고 물어보세요.':
      '자동으로 확정되는 건 아니에요. '+basis+' '+parties+' 양쪽 이야기를 들은 뒤 최종 결정해요.\n'+
      (/과실|잘못|면제|책임|아닌데|아니어도/.test(q)?'잘못이 없으면 꼭 면제된다는 문구도 없어요. ':'')+
      '경기팀에 “결정 전에 제 쪽 상황도 설명드려도 될까요?”라고 말씀해 보세요.';
    return {section,answer,hearing:true,draft:'안녕하세요. 수칙에 양쪽 이야기를 듣고 최종 결정한다고 되어 있어 제 입장도 설명드리고 싶어요. 어떤 사실을 근거로 판단하시는지 알려 주실 수 있을까요?'};
  }
  if(!line.includes('면담'))return;
  return {section,answer:'개정안의 '+section.title+' 항목에 면담 절차가 있어요.\n“'+line+'”\n어떤 사유로 면담 대상이 됐는지, 결정 전에 내 입장을 어떻게 설명하면 되는지 확인해 보세요.'};
}

export function responsive(answer,process){
  if(!process?.hearing)return true;
  const q=normalize(answer);
  const hearing=/양쪽|양측|쌍방|두쪽|둘다|두사람|당사자모두|(?:고객|손님).*(?:캐디|근무자|본인|내입장)|(?:캐디|근무자|본인).*(?:고객|손님)/.test(q);
  return hearing&&/듣|들어|들은|확인|청취|살펴/.test(q)&&/결정|판단|정해|결론|확정|정하|부과|정할/.test(q)&&
    !/무조건(?:벌당|면제|면책)(?:입니다|이에요|예요|돼요)|자동(?:으로)?(?:확정|면제)(?:돼요|됩니다|이에요)|반드시(?:면제|면책)/.test(q);
}
