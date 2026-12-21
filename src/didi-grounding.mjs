// Validate the relationship between a new request and a previous read
// before allowing a model to propose additional tools. Never authorize a user,
// construct SQL, or take a value from previous reply text here.
import {kst} from './didi-ai.mjs';
import {validPeriod,periodOf,dateFollowup} from './didi-dates.mjs';
import {forecastDate} from './didi-coach.mjs';
import {cartIn} from './didi-photos.mjs';
import {forecastGoals} from './didi-turn.mjs';

const changes=/변경해|신청|예약해|등록|저장|입력해|수정|삭제|취소|지워|공유|전송|보내|설정|하지마|보지마|지말|보여주지|보지않|대신|편집/;
const special=/휴무|대바|휴가|당번|추천|마감|며칠|목표|(?:달|월|일)(?:부터|까지)|비교|차이|대비|지난번|몇번째거|달성|어느쪽|해야할까|준비할|준비해|문제|방법|페이지|화면|메뉴|왜|확률이낮/;
const photo=/사진|카트|클럽|골프채|찍은|촬영|이미지/;
const ledger=/총수입|수입|수익|캐디피|벌었|얼마받|번돈|지출(?!근|발)|쓴돈|경비|순익|매출|정산|pdf|팁/;
const log=/일지|근무기록|근무내역/;
const anchor=/그날|이날|그때|같은날|해당일|그달|같은달/;
const earlier=/아까|방금|앞에서|처음에|조금전|이전에/;
const edit=/아니|말고|거였|잘못|착각|정정|다시|바꿔|바꾸|바꿀|실수|헷갈|기준|그게|아맞다|잠깐|미안/;
const literalDate=/(?:20\d\d-\d\d-\d\d|(?:\d{2,4}년|올해|작년)?(?:\d{1,2}월)?\d{1,2}일|(?:20\d\d[./])?\d{1,2}[./]\d{1,2}|(?:그저께|그제|어제|오늘|내일|모레)|(?:올해|작년|20\d\d년)?\d{1,2}월|이번달|지난달|저번달)/;
const extraTopic=/[0-9]|[a-z]|[원번호부장명팀시분년월일]|시간|순서|차례|얼마|조회내역|이유|메모|기분|점검|기록|차량|출발|추천|옷|라운드|약속|설명|계산기|벌|날씨|종료|그만/;
function dateEdit(s){
  const rest=s.replace(literalDate,'').replace(/날짜|일자|요일|이번에?는?|다시|처음|말한날|한번|말씀|기준일/g,'');
  return (edit.test(s)||/^(?:그럼|그러면|아)?(?:거|꺼|것|걸|로|으로|이)?(?:야|었어|였어|요|이야|이었어|였어요|예요|말이야)$/.test(rest))&&!extraTopic.test(rest)&&!forecastGoals(rest).length&&!photo.test(rest)&&!ledger.test(rest)&&!log.test(rest);
}

export function groundTurn(question,state,now){
  const s=question.normalize('NFKC').toLowerCase().replace(/[\s,?!~…]/g,'').replace(/[.]+$/,'');
  if(!s||changes.test(s)||special.test(s)||state.picks?.length||state.active?.awaiting||state.agent?.current)return;
  const last=state.history[0],today=kst(now);
  // A contrast between different tools can share a date, never a result.
  const contrast=s.split(/말고|말구|아니라/);
  if(contrast.length===2){
    const [before,after]=contrast;
    const excluded=photo.test(before)&&!ledger.test(before)&&ledger.test(after)&&!photo.test(after)||
      /정산|수입|수익|캐디피|매출|지출/.test(before)&&!photo.test(before)&&photo.test(after)&&!ledger.test(after);
    if(excluded){
      const start=periodOf(before,today,last?.date);
      const end=periodOf(after,today,start||last?.date);
      const date=end===undefined?start:end;
      if(!validPeriod(date))return {reply:{answer:'어느 날짜의 기록을 볼까요?',uncertain:true}};
      return {question:date+' '+after.replace(literalDate,'').replace(anchor,''),context:{intent:'help'},local:true,expected:date};
    }
  }
  const mentions=literalDate.exec(s);
  const active=last&&state.active?.intent!=='help'&&last.kind!=='off'&&
    last.date===(state.active?.period||state.active?.iso);
  if(active&&last.kind==='money'&&/^(?:그럼|그러면)?(?:\d{1,2}월)?\d{1,2}일(?:은|도|에도)?(?:같은(?:조건|기준)(?:으로)?|똑같이|그대로)(?:다시|부탁해|해줘|알려줘|보여줘|요)*$/.test(s)){
    const date=periodOf(s,today,last.date);
    if(validPeriod(date)&&date.length===10)return {question:date,context:last.ctx,local:true,expected:date};
  }
  if(active&&mentions&&dateEdit(s)){
    const forecast=['weather','work'].includes(last.kind);
    const date=forecast?forecastDate(s,today,last.date):periodOf(s,today,last.date);
    if(!validPeriod(date)||date.length!==last.date?.length)
      return {reply:{answer:'날짜를 정확히 확인하고 싶어요. 어느 날로 다시 볼까요?',uncertain:true}};
    // Existing readers know how to repeat a pure date. Reuse their filters,
    // never the data rows. Do not merge a new topic into the previous task.
    return {question:date,context:last.ctx,local:true,expected:date,correction:true};
  }
  // Separate a named source of the date from the *requested* task.
  if(earlier.test(s)&&!mentions){
    const m=s.match(/^(.*?)(?:봤던|본|보던|찾아본|확인한|조회한|찍은|이야기한|물어본)(?:그)?날(?:짜)?(?:로돌아가서|의|에|로|은|엔|도|기준으로|에는)*(.*)$/);
    if(m){
      const kind=photo.test(m[1])?'photo':log.test(m[1])?'notes':ledger.test(m[1])?'money':forecastGoals(m[1]).includes('weather')?'weather':/근무|순번/.test(m[1])?'work':null;
      const number=cartIn(m[1]);
      const media=/클럽|골프채/.test(m[1])?'club':/카트/.test(m[1])?'cart':null;
      const possible=state.history.filter(f=>f.kind===kind&&f.date?.length===10&&
        (!media||f.ctx.kind==='all'||f.ctx.kind===media||f.ctx.subjects?.includes(media))&&(!number||f.ctx.cart===number));
      const task=m[2];
      if(!kind||!task||!ledger.test(task)&&!photo.test(task)&&!log.test(task)&&!forecastGoals(task).length)return;
      if(possible.length!==1)return {reply:{answer:possible.length?'해당하는 날이 여러 개예요. 어느 날짜로 볼까요?':'이 대화에서 그 날짜를 찾지 못했어요. 어느 날로 볼까요?',uncertain:true}};
      const date=possible[0].date;
      return {question:date+' '+task,context:{intent:'help'},local:true,expected:date};
    }
  }
  if(earlier.test(s)||dateFollowup(s))return;
  const previous=active?last.date:undefined;
  const date=periodOf(s,today,previous);
  if(!validPeriod(date)||date.length<7)return;
  const goals=forecastGoals(s);
  if(!photo.test(s)&&!log.test(s)&&!ledger.test(s)&&date.length===10&&goals.length===1&&
    /비소식|눈소식|입을옷/.test(s)){
    return {question:date+' '+s.replace(literalDate,'').replace(anchor,''),local:true,expected:date};
  }
}

export function matchesPeriod(value,expected) {
  if(!expected||!value)return true;
  const {period,iso}=value.context||{};
  const actual=period||iso;
  if(actual&&actual!==expected||iso&&iso!==expected)return false;
  if(value.photos?.some(p=>p.file?.match(/20\d\d-\d\d-\d\d/)?.[0]&&!p.file.includes(expected)))return false;
  if(value.report?.key&&value.report.key!==expected)return false;
  return !!actual||(!value.photos?.length&&!value.report&&value.uncertain===true);
}

// When one scope is already explicit, an optional interpreter should not
// add unrelated data. Mixed, conceptual and unrecognized requests stay open.
export function boundedRead(question){
  const text=question.toLowerCase().replace(/[\s!?,.]/g,'');
  if(changes.test(text)||special.test(text)||/아까|추가|다른|이전|지난번|반납|검색|찾아|이상|적합|맞을|챙겨|생각|어쩌|같이|안보|싫어|필요없|말고|확인하지|조회하지/.test(text))return false;
  const direct=/순번|근무순서|근무차례|내차례|기온|날씨|예보|우산|옷차림|총수입|수입|수익|얼마벌|팁포함|지출|쓴돈|일지|원벌|순이익|몇번째로돌아/.test(text);
  if(!direct||photo.test(text)||/기록일수|주행|당번|메모|마일|준비|약속|정리|요약|도움|보고서|추천|괜찮|차감|골라|뽑아|정산서|목록|기간|지난주|이번주/.test(text))return false;
  return /오늘|내일|어제|모레|\d일|이번달|그날|이날|그때|20\d\d-/.test(text);
}
