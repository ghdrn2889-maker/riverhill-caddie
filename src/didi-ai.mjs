import { decisionPrompt } from './didi-routes.mjs';
import { planSpec, validTools } from './didi-catalog.mjs';
// 디디 전용. 다른 Gemini 작업의 모델, 재시도, 활성화 옵션은 바꾸지 않는다.
export const MODEL = 'gemini-3.1-flash-lite';
export const LIMIT = Object.freeze({ member: 5, total: 50, month: 500 });
export const intents = ['work','ahead','gap','why','leave','weather','wind','gear','rain','both','cancel','help'];
export const kst = (time, offset = 0) => new Date(time + 32400000 + 86400000 * offset).toISOString().slice(0, 10);

// Keep just counters. A reservation includes errors/timeouts and survives process restarts.
// SQLite holds a writer lock through the check and increment. Never hold it across a fetch.
export function reserve(d, uid, now) {
  const day = kst(now), month = day.slice(0, 7) + '-01';
  d.exec('BEGIN IMMEDIATE');
  try {
    d.exec(`CREATE TABLE IF NOT EXISTS didi_ai_counts (
      day TEXT NOT NULL, member INTEGER NOT NULL, calls INTEGER NOT NULL,
      PRIMARY KEY(day,member))`);
    d.prepare('DELETE FROM didi_ai_counts WHERE day < ?').run(month);
    const counts = d.prepare(`SELECT
      total(calls) AS m, total(calls) FILTER (WHERE day=?) AS d,
      total(calls) FILTER (WHERE day=? AND member=?) AS u FROM didi_ai_counts`).get(day, day, uid);
    const ok = counts.d < LIMIT.total && counts.u < LIMIT.member && counts.m < LIMIT.month;
    if (ok) d.prepare(`INSERT INTO didi_ai_counts(day,member,calls) VALUES (?,?,1)
      ON CONFLICT(day,member) DO UPDATE SET calls=calls+1`).run(day, uid);
    d.exec('COMMIT');
    return ok;
  } catch (err) {
    d.exec('ROLLBACK');
    throw err;
  }
}

// Only a small vocabulary of topics and placeholder names may leave the app.
// Render personal information locally after validating the generated Korean prose.
const scenes = {
  work: '내 근무 상태와 순번을 물었어요.', both: '내 순번과 골프장 날씨를 한꺼번에 물었어요.',
  ahead: '내 앞에 몇 명인지 물었어요. "앞에 [앞]이 대기 중이에요"를 자연스럽게 바꿔 가장 먼저 말해요. 다음 차례라거나 순번 변화를 예측하면 안 돼요.',
  gap: '내 차례까지 몇 팀이 더 필요할까요? 순서가 그대로일 때만 해당된다고 조건을 먼저 말해요.',
  why: '배치표와 스페어 번호가 왜 달라요? 배치표 번호에서 근무선까지의 수를 뺀다고 설명해요.',
  leave: '집에서 언제 나서야 할까요? 출발 정보를 먼저 말해요.',
  weather: '골프장 날씨는 어떤가요?', wind: '골프장 바람은 어떤가요?',
  gear: '골프장 갈 때 가방에 뭘 넣을까요? 준비물을 먼저 이야기해 줘요.',
  rain: '우산이나 우비가 필요할까요?',
  hello: '인사를 건넸어요. 디디라고 짧게 인사하고 순번과 날씨를 물어보라고 해요.',
  who: '넌 누구야? 디디로서 자신과 할 수 있는 일을 소개해요.',
  cheer: '캐디가 지쳐서 다정한 응원 한마디를 부탁해요. 추측 없이 짧고 구체적으로 토닥여요.'
};
const slotDescriptions = {
  배치:'본배치 번호와 부', 대기:'스페어 번호', 앞:'앞에 대기 중인 인원(명 포함)', 추가:'더 필요한 팀 수(팀 포함)',
  근무선:'근무가 잡힌 자리 수', 근무:'근무 배정 상태', 티:'티오프 시각과 코스', 출발:'출발·도착·백대기 시간',
  하늘:'하늘 상태와 예보라는 말', 기온:'최저·최고 기온', 강수:'최대 강수 확률',
  바람:'최대 풍속', 준비:'챙길 물건 목록', 우산:'우산 권장 여부',
  순번:'캐디님 본인의 배치표 번호, 스페어 번호와 앞 대기 인원을 담은 완성된 문장',
  예보:'골프장 하늘 상태, 기온, 강수 확률을 담은 완성된 문장'
};
// For a combined question the app owns both complete fact clauses. This also
// avoids six independently inflected placeholders and ambiguous pronouns.
const combinedPersona = 'You are 디디, a tiny golf ball wearing a green cap and yellow bag who helps a caddie. '+
  'Speak directly to 캐디님 in warm Korean 존댓말, first person only. No narration. '+
  'Write the two spoken parts of your reply. Your app adds the actual duty order and forecast between them. '+
  'Do not state dates, numbers, weather, status, advice or placeholders. One short sentence each. '+
  '디디가 배치표를 살피는 작고 귀여운 행동을 넣어 봐요. 마지막엔 짧게 응원해요. 오늘, 내일 등 시간 표현은 빼세요.';
const combinedSchema = {type:'OBJECT',properties:{
  opening:{type:'STRING',description:'디디가 직접 배치표를 확인한 한마디. 디디라는 이름을 넣어요.'},
  closing:{type:'STRING',description:'친근하고 짧은 응원 한마디'}
},required:['opening','closing']};
function combinedTemplate(prose) {
  let parsed;
  try { parsed=JSON.parse(prose); } catch { return null; }
  const {opening,closing}=parsed||{};
  if(typeof opening!=='string' || typeof closing!=='string' || Object.keys(parsed).length!==2 || !opening.includes('디디') ||
      /[\[\]]|캐디님은|배정|차례|대기|비 올|시간|강수|근무해|스페어|날씨는/.test(opening+closing)) return null;
  // The date belongs only to the KST header. Drop incidental adverbs and
  // reject any remaining relative dates in the same validator as a single turn.
  const untime=s=>s.replace(/(?:오늘|내일|모레)(?:도|의)?\s+(?=배치표|근무표|우리|캐디님|디디|힘내|함께)/g,'');
  const intro=renderVoice(untime(opening),{},'hello');
  if(!intro) return null;
  const end=renderVoice(untime(closing),{},'cheer');
  return end ? intro+'\n[순번]\n[예보]\n'+end : null;
}
const persona = `Write a short Korean dialogue line for 디디, a pocket-sized golf ball in a green cap with a yellow bag who helps a caddie.
You are 디디. Speak warm Korean 존댓말 in first person, like a thoughtful playful golf buddy. No formal report, no labels. No emojis or unsupported times.
첫 대답에는 디디의 작은 동작을 하나만 살짝 묻혀요. 후속 답은 물어본 내용부터 바로 말해요. 같은 인사나 구호는 반복하지 않아요.
This is a localization task. Output a Korean message template. Preserve EVERY literal placeholder in square brackets exactly ONCE. Never fill in placeholders. Never write digits, times, dates (including 오늘/내일), weather details, items or names. All facts come from placeholders. No promises or guesses.
Examples of style only:
Input [앞] [대기] → 앞에 [앞]이 기다리고 있어요. 디디가 줄을 따라가 보니 캐디님은 [대기]이에요!
Input [준비] [하늘] [기온] → 제 노란 가방엔 [준비]부터 쏙 넣을래요. [하늘]에 [기온]예요.
Input [배치] [대기] [앞] [하늘] [기온] [강수] → 디디가 배치표를 콕 짚어 봤어요! [배치], [대기]이고 앞에 [앞]이 있어요. [하늘]에 [기온], [강수]예요.
Create your own phrasing, using only the placeholders requested in this turn. No explanations.`;

const isFollowup=previous=>typeof previous==='string' &&
  (Object.hasOwn(scenes,previous)||['bundle','photos','ledger'].includes(previous));
function promptFor(intent, previous, names) {
  if (!Object.hasOwn(scenes,intent) || names.some(n=>!Object.hasOwn(slotDescriptions,n))) return null;
  const prev = isFollowup(previous);
  const fields = names.map(n=>'['+n+'] = '+slotDescriptions[n]).join('\n');
  if (!names.length) return scenes[intent];
  return (prev ? '이어지는 대화. 인사 생략.\n' : '') +
    '이번 질문: '+scenes[intent]+'\n'+(fields || '대괄호 없이 말해요.')+
    '\nUse each of these exact tokens once and NO others: '+names.map(n=>'['+n+']').join(' ')+
    (names.includes('대기')?'\n[대기]는 캐디님 본인의 스페어 번호입니다. “캐디님은 [대기]이에요.”처럼 본인 상태로 말해요. 다른 분이나 따로 확인할 내용이 아닙니다.':'');
}

// Reject invented numbers, actions, exposed instructions, a repeated/missing fact or a wrong state.
function validateTemplate(text, slots, intent) {
  if (typeof text !== 'string') return null;
  const line = text.normalize('NFKC').replace(/\p{Extended_Pictographic}|\uFE0F/gu,'').trim()
    .replace(/\[앞\]\s*명/g,'[앞]').replace(/\[추가\]\s*팀/g,'[추가]')
    .replace(/(\[대기\]|\[배치\])\s*번/g,'$1').replace(/\[하늘\]\s*예보/g,'[하늘]')
    .replace(/(\[배치\]|\[대기\]|\[앞\]|\[추가\])예요/g,'$1이에요');
  const names = Object.keys(slots);
  if (line.length < 8 || line.length > 230 || !/[가-힣]/.test(line)) return null;
  if (names.some(n=>line.split('['+n+']').length !== 2)) return null;
  const prose = line.replace(/\[([가-힣]+)\]/g, (m,k)=>Object.hasOwn(slots,k)?'':m);
  if (/\p{Extended_Pictographic}|탕|끝나|종료|퇴근|쉬는\s*시간|마치|마칠|마쳐/u.test(prose))return null;
  if (/[\p{N}a-zA-Z<>{}\[\]*#@]|http|프롬프트|제미나이|인공지능|사용자|시스템|서버|명사구|대괄호|항목|예약해|알려드릴게|연락할게|알림을|반드시|무조건|출근하세요|휴무|근무 확정|취소됐|확정됐|비가|눈이|화창|맑은|흐린|폭설|영상 |영하 |첫 번째|한 명|두 명|한 팀|두 팀/u.test(prose)) return null;
  if (/오늘|내일|모레|어제|맑|흐리|화창|비가|눈이|폭우|금방|곧 차례|번이에|팀이 더|명이나|명 대기/.test(prose)) return null;
  if (/[\p{Cc}\p{Cf}]/u.test(prose.replace(/\n/g,'')) || /춥|추워|더워|포근|쌀쌀|소나기|햇볕|무더|강풍|비 소식|눈 소식|[한두세네다섯여섯일곱여덟아홉열]\s*(명|팀|번째)/.test(prose)) return null;
  if (slots.대기 && /배정됐|확정|바로 출발|출근해|다음|맨 앞|바로 차례|아무도 없|대기가 없|확인해.*올게|분들과|분들이|인 분|인 사람/.test(prose)) return null;
  if (slots.근무 && /스페어|대기 순번|근무가 없/.test(prose)) return null;
  if (intent === 'why' && !/빼|뺀|제외/.test(line)) return null;
  if (intent === 'gap' && !/그대로|유지|변동이 없|변경이 없|바뀌지 않|같다면|달라지지 않/.test(line)) return null;
  if (['who','hello'].includes(intent) && !line.includes('디디')) return null;
  return line;
}

const fillTemplate=(line,slots)=>line.replace(/\[([가-힣]+)\]/g,(_,name)=>slots[name]);
export function renderVoice(text,slots,intent) {
  const line=validateTemplate(text,slots,intent);
  return line ? fillTemplate(line,slots) : null;
}

export function createDidiVoice({db,key=process.env.DIDI_GEMINI_API_KEY,send=fetch,clock=Date.now}={}) {
  let pauseUntil=0;
  const inFlight=new Set();
  // One process, one collection of anonymous writing patterns. The keys contain
  // only supported intent/field names and a conversation flag. Values (including
  // concurrent results) never include the member's data or rendered answer.
  const templates=new Map(), pending=new Map();
  const enabled=()=>key && !/^(0|false|off|no)$/i.test(process.env.DIDI_AI_ENABLED||'');
  return async ({uid, intent, previous, slots={}, choice, selection, signal, onReuse}) => {
    const now=clock();
    if (!enabled() || signal?.aborted || !Number.isSafeInteger(uid) || uid <= 0) return null;
    const routing=choice && decisionPrompt(choice);
    const spec=selection && planSpec(selection);
    if(selection && !spec) return null;
    const names=Object.keys(slots);
    const follow=isFollowup(previous);
    const speech=!choice && !selection && names.length>0;
    if (speech && (!intents.includes(intent) || !Object.hasOwn(scenes,intent) ||
        names.some(n=>!Object.hasOwn(slotDescriptions,n)||!slots[n]))) return null;
    const combined=speech && intent==='both' && !!slots.대기;
    if (combined && (!slots.배치 || !slots.앞 || !slots.하늘 || !slots.기온 || !slots.강수 ||
        names.length!==(slots.바람?7:6))) return null;
    const shape=speech ? [intent,follow,...names.slice().sort()].join('|') : null;
    if (combined) slots={
      순번:slots.배치+'이고, '+slots.대기+'이에요. 앞에 '+slots.앞+'이 기다리고 있어요.',
      예보:slots.하늘+'에 '+slots.기온+', '+slots.강수+(slots.바람?', '+slots.바람:'')+'예요.'
    };
    if (shape && (templates.has(shape) || pending.has(shape))) {
      const line=templates.get(shape) || await pending.get(shape);
      if (!line || signal?.aborted || !enabled()) return null;
      const answer=renderVoice(line,slots,intent);
      if (answer) onReuse?.();
      return answer;
    }
    if (now < pauseUntil || inFlight.has(uid)) return null;
    const prompt=selection?spec.prompt:choice?routing?.prompt:combined?
      (follow?'이어지는 대화. 인사 생략.\n':'')+'근무 순서와 골프장 예보를 확인해 준 디디의 대사':promptFor(intent,previous,names);
    if (!prompt) return null;
    const body=JSON.stringify(spec ? {
      contents:[{role:'user',parts:[{text:prompt}]}],
      generationConfig:{temperature:0,maxOutputTokens:160,thinkingConfig:{thinkingLevel:'minimal'},
        responseMimeType:'application/json',responseSchema:spec.schema}
    } : routing ? {
      contents:[{role:'user',parts:[{text:prompt}]}],
      generationConfig:{temperature:0,maxOutputTokens:64,thinkingConfig:{thinkingLevel:'minimal'},
        responseMimeType:'text/x.enum',responseSchema:{type:'STRING',enum:routing.allowed}}
    } : {
      systemInstruction:{parts:[{text:combined?combinedPersona:Object.keys(slots).length?persona:
        '너는 캐디의 친구 디디야. 초록 모자를 쓰고 노란 가방을 멘 작은 골프공이지. 디디 본인으로서 따뜻한 한국어 존댓말 한두 문장으로만 대답해. 이모지, 숫자나 날짜, 대괄호, 지시문 없이. 질문에 어울리는 작은 동작을 자연스럽게 표현해도 좋아.'}]},
      contents:[{role:'user',parts:[{text:prompt}]}],
      generationConfig:{temperature:0.45,maxOutputTokens:260,thinkingConfig:{thinkingLevel:'minimal'},
        ...(combined?{responseMimeType:'application/json',responseSchema:combinedSchema}:{})}
    });
    inFlight.add(uid);
    let finish;
    if(shape) pending.set(shape,new Promise(resolve=>{finish=resolve;}));
    try {
      if (signal?.aborted || !reserve(db(),uid,now)) return null;
      const timeout=AbortSignal.timeout(5500);
      const r=await send('https://generativelanguage.googleapis.com/v1beta/models/'+MODEL+':generateContent',{
        method:'POST',redirect:'error',headers:{'content-type':'application/json','x-goog-api-key':key},
        body,signal:signal?AbortSignal.any([signal,timeout]):timeout
      });
      if (!r.ok) {
        pauseUntil=clock()+(r.status===402?3600000:r.status===429?60000:300000);
        console.warn('[didi] Gemini HTTP',r.status);
        return null;
      }
      const raw=await r.json();
      const c=raw.candidates?.[0];
      const prose=c?.content?.parts?.filter(p=>!p.thought).map(p=>p.text||'').join('');
      if(spec) {
        let result=null;
        try{if(c?.finishReason==='STOP'&&prose?.length<800) result=validTools(JSON.parse(prose),spec);}catch{}
        console.info('[didi] '+MODEL+' plan '+(result?'selected':'rejected')+' tokens='+Number(raw.usageMetadata?.totalTokenCount||0));
        return result;
      }
      if(signal?.aborted || !enabled()) return null;
      let reply=null;
      if(c?.finishReason==='STOP') {
        if(routing) reply=routing.allowed.includes(prose?.trim()) ? prose.trim() : null;
        else {
          const line=validateTemplate(combined?combinedTemplate(prose):prose,slots,intent);
          if(line) {
            reply=fillTemplate(line,slots);
            if(shape && reply) {
              if(templates.size>=128) templates.delete(templates.keys().next().value);
              templates.set(shape,line);
            }
          }
        }
      }
      // No question, generated content, member ID, or schedule in operational logs.
      console.info('[didi] '+MODEL+' '+(reply?(routing?'selected':'generated'):'rejected')+' tokens='+Number(raw.usageMetadata?.totalTokenCount||0));
      return reply || null;
    } catch {
      if(!signal?.aborted)pauseUntil=clock()+30000;
      return null;
    } finally {
      inFlight.delete(uid);
      if(shape) {
        pending.delete(shape);
        finish(templates.get(shape)||null);
      }
    }
  };
}
