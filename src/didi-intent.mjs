import { kst, intents } from './didi-ai.mjs';
import { dateFollowup, periodOf } from './didi-dates.mjs';
import { forecastTurn } from './didi-turn.mjs';
import { departureQuestion } from './didi-routes.mjs';

const help = '근무 순번, 날씨, 일지, 사진, 정산을 물어보세요. “어제 탄 카트 번호랑 클럽 전후 사진 보여줘”처럼 한 번에 부탁해도 돼요.';
const scope = '본인 기록만 확인할 수 있어요. 신청이나 변경은 해당 화면에서 직접 확인해 주세요.';
const dateHelp = '어느 하루를 확인할까요? 날짜나 요일과 함께 궁금한 내용을 알려주세요.';
const direct = {
  ahead: /앞에?(?:대기|기다리는사람|사람|남은사람|대기자)?(?:이|가|는)?(?:몇명|몇사람|몇팀|몇분)|몇명.*(?:앞|남|대기)|앞에?.*(?:얼마나|인원)|앞사람/,
  gap: /몇팀.*(?:더|들어|늘|추가)|(?:더|추가|예약).*몇팀|얼마나더|몇개더/,
  why: /왜|어떻게계산|계산근거|순번차이|무슨차이|뭐가달라/,
  leave: /출근보고|출발|집에서|몇시에?가야|도착|백대기|몇시에?나(?:가|서)|언제(?:나가|가야|출근)/,
  gear: /옷차림|핫팩|장갑|반팔|긴팔|패딩|준비물|챙기|챙겨|뭐입|입고|옷을|갖고가|가져가|가방에|가방엔|뭐가필요|뭘가져|옷은|입어|두껍게|싸가|준비해|준비할/,
  wind: /바람|풍속/,
  work: /근무|출근|순서|순번|배치|몇번|몇부|몇순위|몇등|몇순|순위|차례|몇째|스페어|티오프|티업|대기|일해|일하|일있|일(?:이)?(?:돼|되|될)|일나가|쉬는|휴무|오프|일정|나가야|티타임|일할|몇시/,
  weather: /날씨|기온|온도|예보|강수|기상|몇도|덥|춥|더워|추워|추울|꽁꽁|따뜻|젖을|쌀쌀|안개|흐려|맑|한파|쌀쌀|비가|눈이|[비눈](올|오|와|내|예정|많|가|는|야|어때|옴|확률|$)/
};
function fallbackFor(s, prev) {
  const work = direct.work.test(s), wx = direct.weather.test(s);
  if (departureQuestion.test(s)) return 'leave';
  if (work && (wx || direct.wind.test(s))) return 'both';
  if (direct.ahead.test(s)) return 'ahead';
  if (direct.gap.test(s)) return 'gap';
  if (direct.why.test(s) && (work || ['work','both','gap','ahead','why'].includes(prev))) return 'why';
  if (/우비|우산/.test(s)) return 'rain';
  for (const kind of ['leave','gear','wind','weather','work']) if (direct[kind].test(s)) return kind;
  return 'help';
}

// Store just a date and a validated topic in the open dialog. Never accept a user or facts from it.
export function interpret({question, context, now}) {
  const text = question.normalize('NFKC').trim();
  const t = text.replace(/[\s!?.~ㅋㅎ]/g,'').replace(/^디디야?/,'');
  if (!t || /^(안녕|하이|반가워|안녕하세요)$/.test(t)) return {chat:'hello'};
  if (/^(고마워요?|고맙습니다|감사해요|감사합니다|땡큐)$/.test(t)) return {text:'헤헤, 도움이 됐다니 디디도 신나요!'};
  if (/^(넌|너는|넌대체|너|디디는)?(누구야|누구니|누구세요|자기소개해줘|자기소개|뭘할수있어|뭐할수있어|어떤애야|어떤비서야)$/.test(t)) return {chat:'who'};
  if (/^(나|오늘|나오늘|오늘나)?(좀|너무|진짜|많이)?(지쳤어|힘들어|피곤해|응원해줘|힘내라고해줘|힘나는말해줘|토닥여줘)$/.test(t)) return {chat:'cheer'};
  if (/다른(사람|분|캐디)|동료|누구|누가|언니|오빠|형님|친구|타인|님|명단|신청|바꿔|수정|변경|취소해|예약해|대신|알림설정|연락처|전화번호|비밀번호|주소|계좌/.test(t)) return {text:scope};
  const dates = [0,1,2].map(i => kst(now,i));
  const prev = intents.includes(context?.intent) && context.intent !== 'help' ? context.intent : null;
  const prevDay = forecastTurn(context) ? dates.indexOf(context.iso) : -1;
  const spaced=text.replace(/[\s!?]/g,'').replace(/^디디야?/,'');
  if(prev && dateFollowup(spaced)){
    const iso=periodOf(spaced,dates[0],context.iso);
    return dates.includes(iso)?{iso,intent:prev,wind:prev==='wind'||(prev==='both'&&context.wind===true)}:{text:dateHelp};
  }
  if (/어제|그제|글피|지난|다음주|이번주|주말|[월화수목금토일]요일|\d+일|\d+[./-]\d+/.test(spaced)) return {text:dateHelp};
  const clean = t.replace(/내일모레/g,'모레');
  const explicit = [/오늘|금일/,/내일|낼|명일/,/모레/].map(r => r.test(clean));
  if (explicit.filter(Boolean).length > 1) return {text:dateHelp};
  let day = explicit.indexOf(true);
  if (day === -1 && /그다음날|그담날|다음날/.test(clean)) {
    if (prevDay < 0 || prevDay >= 2) return {text:dateHelp};
    day = prevDay + 1;
  }
  if (day === -1) {
    if (prev && prevDay < 0) return {text:dateHelp};
    day = prevDay>=0 ? prevDay : 1;
  }
  const s = clean.replace(/그다음날|그담날|다음날|오늘|금일|내일|낼|명일|모레|그럼|그러면|그날|알려줘/g,'');
  const plan = intent => intent === 'help' ? {text:help,lookup:true} :
    {iso:dates[day], intent, wind:intent === 'wind' || (intent === 'both' && direct.wind.test(s))};
  if (/^(은|는|도)?(다시|다시한번|확인해줘|어때|어떻게돼|어떨까)?$/.test(s)) {
    if (!prev) return {text:help};
    const same = plan(prev);
    if (prev === 'both' && context.wind === true) same.wind = true;
    return same;
  }
  if (/취소|우천휴장|휴장|안나가도|안가도/.test(s)) return plan('cancel');
  if (/^(왜|어째서|이유가뭐야|왜그런거야)$/.test(s) && ['rain','gear','weather','wind'].includes(prev)) return plan(prev);
  return plan(fallbackFor(s,prev));
}
