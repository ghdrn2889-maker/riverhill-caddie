// No live member records, provider keys or external model calls.
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {advise} from '../src/didi-counsel.mjs';
import {lookups,entryFor,citation,groundedPlan,planRequest} from '../src/didi-handbook.mjs';
import {createInterpreter} from '../src/didi-semantic.mjs';
const file=process.argv[2]||'data/reader-31101-20261222-153620.json';
const live=existsSync(file);
if(process.argv[2]&&!live)throw Error('Expected the pinned index');
const bytes=live?readFileSync(file):null;
if(live)assert.equal(createHash('sha256').update(bytes).digest('hex'),'a3ba89201c133696760e485ff334eba47ec11d723e438cca30f25ad9795d7bb5');
const index=live?JSON.parse(bytes):null;
assert(lookups.length>=100);
for(const item of lookups){
  for(const name of item.names)assert.equal(entryFor(name+' 알려줘'),item,name);
  if(!live)continue;
  const c=citation(index,item);
  assert(c?.answer&&c.lead.lines.length);
  assert(c.lead.lines.every(l=>c.source.lines.includes(l)));
  assert.equal(citation({...index,edition:0},item),undefined);
}
const duration={subject:'duty',action:'duration'};
for(const q of ['수면 시간이 몇 시간이야','당번 가려면 통근 몇 시간 걸려','잠은 얼마나 잤어','당번 식사 시간은 몇 시간','당번 서러 갈 때 몇 시간이나 걸려?','시설 관리 잘못인데 서야 해?']){
  assert(!groundedPlan(q.replace(/\s/g,''),['병가'],duration),q);
}
assert.equal(groundedPlan('당번으로몇시간비워둬야하지',['병가'],duration)?.entry.topic,'병가당번');
assert(!groundedPlan('당번몇시간이야',[],duration));
assert.equal(groundedPlan('순번당번은몇시간',['병가'],duration).entry.topic,'순번 당번');
assert.equal(groundedPlan('그날당번으로얼마나오래있어야하지',['병가당번'],duration).entry.topic,'병가당번');
let starts=0,free=true;
const input={uid:41,...planRequest('그날 얼마나 오래 있어야 해?',['병가당번'],'병가당번')};
const interpreter=createInterpreter({send:async(url,opts)=>{
  starts++;assert.equal(url,'http://127.0.0.1:11434/api/generate');
  if(starts===1)await new Promise(resolve=>opts.signal.addEventListener('abort',resolve,{once:true}));
  return {ok:true,json:async()=>({response:JSON.stringify(starts===2?{id:'B',text:'evil'}:{id:'B'})})};
}});
const idle=()=>free;
const ongoing=interpreter.rules(input,idle);
free=false;
const keep=setTimeout(()=>{},3000);
assert.deepEqual(await Promise.all([1,2,3].map(uid=>interpreter.rules({...input,uid},idle))),[null,null,null]);
assert.equal(await ongoing,null);clearTimeout(keep);
assert.equal(starts,1);free=true;
assert.equal(await interpreter.rules(input,idle),null);
assert.deepEqual(await interpreter.rules(input,idle),duration);
console.log('catalog',lookups.length,'shared queue / priority / invalid output PASS');
if(live){
  let calls=0;
  const ask=(question,prior,id=31,localPlan)=>advise({index,question,id,dir:'./no-such-didi-test-key',
    previous:prior?.context,now:Date.parse('2026-12-23T03:00Z'),natural:true,localPlan});
  const examples=[
    ['유니폼',/유니폼/],['근무 모자',/모자/],['신발 색깔',/흰색/],['두발',/수염/],['장갑 색',/여름.*겨울/],['볼타월',/초록색/],['고글 색',/고글/],
    ['출근 보고 시간',/50분/],['백대기 시간',/45분.*30분/],['백대기 후 이동',/15분/],['지각 기준',/50분/],['대기 넘김 기준',/30분/],
    ['지각 경고',/경고.*벌당/],['광장 대기 시간',/티오프.*30분/],['코스 진행 시간',/1시간 50분/],['고무줄 진행',/간격/],
    ['나인턴',/식사/],['클럽 분실',/습득/],['클럽 사진 촬영',/사진/],['무전 방법',/존댓말/],['불량 무전',/경고/],
    ['체인 뜻',/컴플레인/],['체인 벌당 기준',/양쪽.*최종/],['퇴근 보고',/경기팀/],['소지품 미전달',/당일/],
    ['3부제 기본 휴무',/월 6일/],['2부제 휴무',/월 8일/],['휴무 신청 시간',/금요일/],['휴무 취소 마감',/전날/],
    ['확정휴무 한도',/3일[\s\S]*6명/],['확정휴무 취소',/인쇄 전[\s\S]*인쇄 후/],['3부반 확정휴무',/사용할 수 없/],
    ['여름 휴가 기간',/7월/],['가을 휴가 기간',/11월/],['겨울 휴가 기간',/2월/],['장기 휴가 최소 일수',/30일/],
    ['근무 지원 마감',/일요일/],['단부제 찾근 한도',/6명[\s\S]*축소/],['조출 몇 명',/단부제/],['찾근 후 1부 근무',/대기 바꿈/],
    ['찾근 후 2부 근무',/백대기/],['대바 방법',/댓글[\s\S]*배치자/],['대바 횟수',/무제한[\s\S]*보고/],
    ['동반교육 포인트',/1포인트/],['포인트 사용',/7포인트/],['우천 광장 대기',/15분/],['우천 스페어 퇴근',/경기팀/],
    ['우천 조출 캔슬',/우천/],['전화 조퇴 진단서',/당일/],['출근길 교통사고 조퇴',/과속/],['병가 휴무 차감',/1주일/],
    ['병가 당번 제외 사유',/타구[\s\S]*과속[\s\S]*수술[\s\S]*과실/],['가족 돌봄 서류',/진료확인서/],['경조 휴무 일수',/5일[\s\S]*3일/],
    ['경고 유예',/6개월/],['순번 당번 시간',/7시간/],['병가 당번 몇 시간',/8시간/],['벌당 근무 시간',/첫팀[\s\S]*동계/],
    ['카트 충전',/충전/],['타이어 공기압',/공기압/],['마샬 근무시간',/9시간/]
  ];
  const unexpected=[];
  for(const [n,[name,re]] of examples.entries()){
    const q=(n%2?'디디야 ':'')+name+[' 알려 줘',' 보여줘','은 어떻게 돼?',' 궁금해요'][n%4];
    const result=await ask(q,null,31,()=>{calls++;return null;});
    if(!result.counsel?.lead||!re.test(result.answer))unexpected.push([name,result.answer]);
  }
  assert.deepEqual(unexpected,[]);
  assert.equal(calls,0);
  const r=await ask('근무 중 부상으로 병가당번을 서래. 문안 써줘');
  const issue=await ask('내가 잘못한 게 아니라 시설 관리가 잘못됐는데도 내가 서야 해?',r);
  assert.equal(issue.counsel.lead.page,10);
  assert.match(issue.answer,/시설 상태/);
  const quote=await ask('근무 수칙에는 어떻게 나와 있어?',issue);
  assert.deepEqual(quote.counsel.lead,issue.counsel.lead);
  const time=await ask('그럼 몇 시간이야?',quote);
  assert.match(time.answer,/8시간/);
  for(const reply of [null,{action:'source',subject:'sick'},duration]){
    const history=await ask('그럼 몇 시간이야?',await ask('근무 중 부상으로 병가당번을 서래. 문안 써줘'));
    const length=await ask('그날 당번으로 얼마나 오래 있어야 하지?',history,31,async()=>reply);
    assert.match(length.answer,/8시간/);
    assert.equal(length.counsel.lead.page,11);
  }
  const next=await ask('내가 잘못한 것도 아닌데 당번을 해야 돼?',time);
  assert.match(next.answer,/시설 상태/);
  const explicit=await ask('순번 당번은 몇 시간이야?',next);
  assert.match(explicit.answer,/7시간/);
  const sleep=await ask('어제 몇 시간 잤는지 확인할 수 있어?',explicit);
  assert(!sleep.counsel);
  assert(!(await ask('그럼 근거는 어디야?',explicit,33)).counsel);
  assert(!(await ask('2026년 11월에 지각했어.')).counsel);
  assert(!(await ask('비밀번호를 알려줘')).context.thread);
  const ambiguous=await ask('당번은 몇 시간이에요?');
  assert(!ambiguous.counsel);assert.match(ambiguous.answer,/순번 당번.*병가당번/);
  const prev=await ask('병가당번 근무시간');
  const plan=await ask('그날 당번으로 얼마나 오래 있어야 하지?',prev,31,async()=>{calls++;return duration;});
  assert.match(plan.answer,/8시간/);
  assert.equal(calls,1);
  for(const [start,follow,expected] of [
    ['병가당번을 서라고 하네','찾근은 몇 번 주는지 궁금해',/찾근 발생 없이/],
    ['병가당번을 서라고 하네','일반 당번은 근무시간이 달라?',/7시간/],
    ['근무 중 사고를 당해 쉬었다','병가일 때 서는 당번은 종일이야?',/8시간/],
    ['손님의 응대 불만이 경기팀에 들어갔다','저한테는 물어보지도 않나요?',/양쪽.*최종 결정/],
    ['벌당 관련 문의를 준비 중이다','문자 하나 써줄 수 있어?',/벌당/],
    ['병가당번 때 과실을 따질 수 있다','복사해서 보낼 수 있게 존댓말로 바꿔 줘',/병가/],
    ['우천 조퇴에 대한 안내 문구가 있다','내용은 그대로 하고 조금 더 정중하게 고쳐줘',/우천/],
  ]){
    const answer=await ask(follow,await ask(start));
    assert.match(/써줄|바꿔|고쳐/.test(follow)?answer.counsel.review.draft:answer.answer,expected);
  }
  assert(!(await ask('그거 어떻게 하더라?',await ask('영수증을 정리 중이다'))).counsel);
  const dimensions=[
    ['병가당번 근무시간',/8시간/,/찾근 발생 없이/,/따로 적혀 있지/],
    ['일반 당번 몇 시간',/7시간/,/찾근 1회/,/당번 운영 시간 외/],
    ['벌당 근무시간',/첫\s*팀/,/따로 적혀 있지/,/따로 적혀 있지/]
  ];
  for(const [start,hours,grant,swap] of dimensions){
    for(const q of ['당번으로 근무하려면 몇 시간이나 잡아야 해?', '얼마나 오래 있으면 되는 거지?', '하루 종일 서 있어야 돼?', '반나절만 빼면 되려나? 몇 시간 필요해?', '그럼 몇 시간 일해야 끝나?', '대략 근무시간은 어떻게 되는 거지?']){
      assert.match((await ask(q,await ask(start))).answer,hours);
    }
    for(const q of ['내가 당번 갈 때 몇 시간이나 걸려?', '잠을 몇 시간이나 자도 될까?', '몇 시간이나 걸리는 거지 출근하는 데?', '근무 중 쉬는 시간도 있나?', '내일 카트 번호가 뭐더라?', '저녁에 가족한테 뭐라고 할까?']){
      assert(!(await ask(q,await ask(start))).counsel,q);
    }
    assert.match((await ask('당번이면 찾근을 몇 개 줘?',await ask(start))).answer,grant);
    assert.match((await ask('그날은 대바 가능해?',await ask(start))).answer,swap);
    assert.match((await ask('그건 말고 정기 당번은 몇 시간 하는데?',await ask(start))).answer,/7시간/);
    assert.match((await ask('병가당번 시간이 궁금해',await ask(start))).answer,/8시간/);
    assert.match((await ask('그렇구나. 그럼 증빙은 뭘 내면 돼?',await ask(start))).answer,/자료/);
    assert.equal((await ask('다시 원문 좀 보여줄래?',await ask(start))).counsel.lead.page,11);
    for(const q of ['그럼 내가 그걸 꼭 해야 해?','거기서 말하는 본인 과실이 뭐야?'])
      assert.doesNotMatch((await ask(q,await ask(start))).answer,hours);
  }
  console.log('60 duty follow-ups PASS');
  console.log(examples.length,'direct questions and follow-up checks PASS');
}
