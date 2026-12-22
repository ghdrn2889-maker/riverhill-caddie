import {accidentRule} from './didi-manual.mjs';
import {socialKind,socialReply} from './didi-persona.mjs';

// Greetings and acknowledgements are side turns. Never send them to a provider.
export function ruleGreeting(question){
  const s=question.normalize('NFKC').replace(/[\s\p{P}\p{S}]/gu,'');
  if(/^(?:디디야?)?(?:응|그래|네|오케이|아하|이제)?(?:잘)?(?:알겠어|이해했어|고마워|고맙습니다|감사해|감사합니다|고마워요|알겠어요|이해했어요)(?:요|디디야?)?$/.test(s))
    return /고마|고맙|감사/.test(s)?'별말씀을요! 헷갈리는 부분은 언제든 같이 짚어 봐요.':'네, 또 궁금한 게 생기면 불러 주세요!';
  const kind=socialKind(question);
  if(['intro','role'].includes(kind)||/^(?:디디야?)?(?:너는|넌)?(?:뭘|뭐|무슨일을?)할수있(?:어|니|나요)요?$/.test(s))
    return '캐디님 곁에서 수칙을 챙기는 골프공 디디예요! 어떤 일이 있었는지 말씀해 주시면, 해당 조항을 찾고 경기팀에 어떻게 물어보면 좋을지도 같이 정리해 드릴게요.';
  if(kind==='welcome')return '반가워요, 디디예요! 오늘은 어떤 일이 있으셨어요?';
  if(['call','ack','name','age','gender','ai','origin','limits'].includes(kind))return socialReply(kind).answer;
}

// These are explanations for the pinned edition. Require the relevant clauses,
// including qualifications, before paraphrasing. The evidence card stays verbatim.
function shiftAnswer(lines,has){
  const first=lines.find(l=>/^1부 근무:.*대기 바꿈할 수 없는 찾근.*첫 대기/.test(l));
  const second=lines.find(l=>/^2부 근무:.*1부는 찾근.*2부는 본인 순번.*백대기.*본인이 직접 대기 조정/.test(l));
  if((has('중복')&&!has('본인 순번 근무'))||has('취소')||has('횟수·한도')&&!has('본인 순번 근무'))return;
  if(!has('본인 순번 근무')&&!has('대기 바꿈')&&!has('1부')&&!has('2부'))return;
  if(has('단부제')||has('3부'))return;
  if(!lines.some(l=>l.includes('찾근 신청 후 본인 순번'))||!first||!second)return;
  if(has('1부')&&!has('2부'))return '이때는 대바가 안 돼요.\n찾근을 신청한 뒤 1부에 본인 순번이 오면, 찾근으로 첫 대기에 들어가거든요.';
  if(has('2부')&&!has('1부'))return '2부라면 조금 달라요. 1부는 찾근으로, 2부는 본인 순번으로 일해요.\n2부 백대기 시간에 맞추기 어렵다면 직접 대기를 조정해야 해요.';
  return '찾근을 신청했다면 내 순번이 몇 부에 오는지가 중요해요.\n1부라면 대바 없이 첫 대기에 들어가요. 2부라면 1부는 찾근, 2부는 내 순번이고 백대기가 이어지지 않으면 직접 대기를 조정해요.';
}

function leaveAnswer(section,has){
  const wet=section.id==='6.1';
  const table=section.lines.filter(l=>l.includes(' | ')).map(l=>l.split(' | '));
  const head=table.find(r=>r[0]==='구분');
  if(!head)return;
  const cols=head.slice(1).filter(c=>has(c));
  const rows=table.filter(r=>['전화 조퇴','출근 후 조퇴'].includes(r[0]));
  const match=rows.filter(r=>has(r[0].replace(' 조퇴','')));
  const parts=[];
  for(const row of match.length?match:rows){
    const values=(cols.length?cols:head.slice(1)).map(c=>{
      const v=row[head.indexOf(c)];
      if(!v)return;
      return c+'는 '+v.replace(' + ',', ');
    });
    if(values.every(Boolean)&&values.length)parts.push(row[0]+'라면 '+values.join('이고, ')+(values.at(-1).endsWith('일')?'이에요.':'로 적혀 있어요.'));
  }
  if(!parts.length)return;
  return (wet?'비 오는 날 ':'평소에 ')+parts.join('\n')+(wet&&section.lines.some(l=>l.includes('출근길 사고 제외'))?'\n출근길 사고는 가중 대상에서 빠져요.':'');
}

// Only change familiar sentence endings. Keep conditions and parentheses intact.
export function speak(line){
  const m=line.match(/^(.*?)(하지 않는다|되지 않는다|않는다|가능하다|한다|된다|있다|없다|따른다|들어간다|가진다|맞춘다|묶는다)(\s*\(.*\))?$/);
  if(!m)return;
  const ending={'가능하다':'가능해요','하지 않는다':'하지 않아요','되지 않는다':'되지 않아요','않는다':'않아요','한다':'해요','된다':'돼요','있다':'있어요','없다':'없어요','따른다':'따라요','들어간다':'들어가요','가진다':'가져요','맞춘다':'맞춰요','묶는다':'묶어요'};
  return m[1]+ending[m[2]]+'.'+(m[3]?' '+m[3].trim():'');
}

export function ruleSummary({topics,facts,sections},question){
  const has=x=>topics.includes(x)||facts.includes(x);
  const byId=id=>sections.find(s=>s.id===id);
  const accident=accidentRule(sections,[...topics,...facts]);
  if(accident)return accident.answer;
  const swap=byId('4.1')?.lines;
  if(swap&&has('찾근')&&!has('우천')&&!has('프리 대기')){
    const shift=shiftAnswer(swap,has);
    if(shift)return shift;
    const limit=swap.join(' ').match(/찾근·조출·후출은 각각 최대 (\d+명).*?단부제는 찾근 \+ 조출 합 (\d+명)/);
    if(limit&&(has('횟수·한도')||has('단부제')&&!has('본인 순번 근무'))&&swap.some(l=>l.includes('휴가 기간, 1일 팀수, 가용 인원에 따라 축소')))
      return '찾근·조출·후출은 하루에 각각 최대 '+limit[1]+'이고, 단부제는 찾근과 조출을 합쳐 '+limit[2]+'이에요.\n휴가 기간이나 그날 팀 수, 가용 인원에 따라 더 적게 받을 수도 있어요.';
  }
  const wet=has('우천')||has('가중 처벌');
  const leave=byId(wet?'6.1':'6.0');
  if(has('대기 넘김')&&wet){
    const extra=leave?.lines.find(l=>l.startsWith('대기 넘김 | '))?.split(' | ')[1];
    if(extra&&extra.includes('한 바퀴 기준')&&extra.includes('경기팀 면담 후 결정한다'))
      return '비 오는 날 대기 넘김은 한 바퀴 기준으로 '+extra.split(' (')[0].replace(' + ','과 ')+'가 적혀 있어요. 최종 결정은 경기팀 면담 후에 내려져요.';
  }
  const exception=['출근길','교통사고','증빙','예외','과속'].some(has)||/응급|입원|골절|진단서|장례/.test(question);
  if(leave&&has('조퇴')&&!exception&&!has('대기 넘김')){
    const answer=leaveAnswer(leave,has);
    if(answer)return answer;
  }
  const duty=byId('8.1')?.lines;
  if(has('벌당번')&&duty&&sections.every(s=>s.id.startsWith('8.'))&&!has('비교')){
    const hours=duty.find(l=>l.startsWith('벌당번은 '))?.match(/벌당번은 (.+부터 .+까지) 근무한다/);
    const winter=duty.find(l=>l.startsWith('동계기간 벌당번은 '))?.match(/벌당번은 (.+)로 대체 가능하다/);
    if(hours&&winter){
      const alt='겨울에는 벌당번을 '+winter[1]+'로 대신할 수 있어요.';
      const normal='벌당번은 '+hours[1].replace('첫팀','첫 팀').replace('막팀','막 팀')+'예요.';
      return has('동계')?alt+'\n'+normal:normal+'\n'+alt;
    }
  }

  // Rank complete sentences locally. No question text is interpolated into the answer.
  const terms=question.normalize('NFKC').match(/[가-힣]{2,}/g)?.map(t=>t.replace(/(?:으로|에서|하면|이랑|에는|은|는|을|를|이|가|에|도)$/,'')).filter(t=>t.length>1)||[];
  const cues=[...new Set([...terms,...facts.map(t=>t.replaceAll(' ',''))])];
  const swapRules=byId('4.2')?.lines;
  if(swapRules&&sections.length===1&&!has('출근 보고')&&!has('당일')&&!has('전날')&&
     swapRules.includes('대기 바꿈은 무제한으로 가능하다')&&
     swapRules.some(l=>l.includes('출근 보고 시간이 지났을 경우는 바꿈이 허용되지 않는다'))&&
     !/방법|댓글|연락|알려야/.test(question)){
    return '대바는 횟수 제한이 없어요. 다만 바꾸려는 순번의 출근 보고 시간이 이미 지났다면 바꿀 수 없어요.';
  }
  const candidates=[];
  for(const section of sections){
    if(section.id==='6.1'&&!wet)continue;
    for(const line of section.lines){
      if(section.id==='4.1'&&/^[12]부 근무:/.test(line))continue;
      if(/^(예\)|구분)| \| |아래 경우|다음과 같/.test(line))continue;
      const sentence=speak(line);
      if(!sentence)continue;
      const flat=line.replaceAll(' ','');
      const score=cues.filter(t=>flat.includes(t)).length;
      candidates.push({sentence,score});
    }
  }
  const top=candidates.sort((a,b)=>b.score-a.score)[0];
  if(!top||(!top.score&&sections.length>1))
    return '이 상황에 딱 맞는 답은 수칙만으로 단정하기 어려워요. 아래에 관련 조항을 모아 뒀어요.';
  return top.sentence;
}
