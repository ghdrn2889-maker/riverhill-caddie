// Local-only Gemini responses, fabricated facts and in-memory counters.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { createDidiVoice, LIMIT, reserve } from '../src/didi-ai.mjs';

const now=Date.parse('2026-12-21T09:00:00+09:00');
const first='디디가 살펴봤어요. 앞에 [앞]이 기다리고 있어요. 캐디님은 [대기]예요!';
const ahead=(uid,n)=>({uid,intent:'ahead',slots:{앞:n+'명',대기:'스페어 '+(n+1)+'번'}});
const pair={opening:'디디가 배치표를 콕 짚었어요!',closing:'캐디님 힘내세요!'};
const weather={하늘:'눈 예보',기온:'영하 9°C',강수:'강수 확률 57%'};
function fixture(t){
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  const calls=[];
  const data={text:first,status:200,finishReason:'STOP'};
  const send=async(url,opts)=>{
    calls.push(opts.body);
    return {status:data.status,ok:data.status===200,json:async()=>({
      candidates:[{finishReason:data.finishReason,content:{parts:[{text:data.text}]}}]
    })};
  };
  return {db,calls,data,voice:createDidiVoice({key:'fake',db:()=>db,send,clock:()=>now})};
}

test('동시 질문은 공용 문구 하나를 검증하고 각 회원의 현재 값으로 완성한다',async t=>{
  const {voice,calls,db}=fixture(t);
  let reused=0;
  const results=await Promise.all(Array.from({length:10},(_,i)=>voice({
    ...ahead(681004+i,10+i),onReuse:()=>reused++
  })));
  for(const [i,line] of results.entries()){
    assert.equal(line,'디디가 살펴봤어요. 앞에 '+(10+i)+'명이 기다리고 있어요. 캐디님은 스페어 '+(11+i)+'번이에요!');
  }
  assert.equal(reused,9);
  assert.equal(calls.length,1);
  assert.equal(db.prepare('SELECT sum(calls) AS n FROM didi_ai_counts').get().n,1);
  const refresh=await voice({uid:681004,intent:'ahead',slots:{대기:'스페어 34번',앞:'33명'}});
  assert.match(refresh,/33명.*34번/);
  for(let i=1;i<LIMIT.member;i++)assert(reserve(db,681004,now));
  assert.equal(await voice({...ahead(681004,2),previous:'work'}),null);
  assert.match(await voice(ahead(681004,7)),/7명.*8번/);
  assert.equal(calls.length,1);
  assert.doesNotMatch(calls[0],/681004|10명|11번|2026|33명/);
});

test('첫 대화와 후속 대화, 주제와 필드 구성이 다르면 별도 검증한다',async t=>{
  const {voice,calls,data}=fixture(t);
  data.text='디디가 살펴봤어요. [하늘], [기온], [강수]예요.';
  const req={uid:853921,intent:'weather',slots:weather};
  assert.match(await voice(req),/디디/);
  data.text='[하늘]에 [기온], [강수]예요.';
  assert.doesNotMatch(await voice({...req,previous:'work'}),/디디/);
  assert.match(calls[1],/이어지는 대화/);
  assert.doesNotMatch(await voice({...req,previous:'bundle'}),/디디/);
  assert.match(await voice(req),/디디/);
  data.text='[바람], [기온]에 [하늘], [강수]예요.';
  const windy={...req,slots:{...weather,바람:'풍속 29km/h'}};
  assert.match(await voice(windy),/29km/);
  data.text='바람부터 볼게요! [바람]이고 [하늘], [기온], [강수]예요.';
  assert.match(await voice({...windy,intent:'wind'}),/바람부터/);
  assert.equal(calls.length,4);
  assert.doesNotMatch(calls.join(' '),/853921|영하 9|57%|29km/);
});

test('복합 답변에서도 순번과 날씨는 다시 계산한 두 문장만 사용한다',async t=>{
  const {voice,calls,data}=fixture(t);
  const req={uid:1,intent:'both',slots:{배치:'1부 31번',대기:'스페어 4번',앞:'3명',...weather}};
  for(const invalid of [{...pair,closing:'[앞] 잘했어요!'}, {...pair,extra:'주소'}, {...pair,closing:'내일 오전 9시 출근하세요.'}]){
    data.text=JSON.stringify(invalid);
    assert.equal(await voice(req),null);
  }
  data.text=JSON.stringify(pair);
  assert.match(await voice(req),/디디.*\n.*31번.*3명.*\n.*영하 9°C.*57%/);
  const refreshed=await voice({...req,uid:2,slots:{
    배치:'2부 98번',대기:'스페어 7번',앞:'6명',하늘:'맑음 예보',기온:'최고 24°C',강수:'강수 확률 0%'
  }});
  assert.match(refreshed,/디디.*\n.*98번.*6명.*\n.*맑음.*24°C.*0%/);
  assert.doesNotMatch(refreshed,/31번|3명|영하|57%/);
  assert.equal(await voice({...req,slots:{...req.slots,기온:null}}),null);
  assert.equal(calls.length,4);
  assert.doesNotMatch(calls.join(' '),/31번|3명|영하|57%|98번|24°C/);
});

test('검증 실패나 불완전 응답은 저장하지 않으며 비활성·취소 설정을 지킨다',async t=>{
  const {voice,calls,data}=fixture(t);
  for(const [i,text] of ['[앞]이 기다려요.', '[앞]과 [대기]랑 [대기]예요.', '[앞], [대기], [강수]예요.', '[앞]과 [대기] 65번이에요.'].entries()){
    data.text=text;
    assert.equal(await voice(ahead(i+1,21)),null);
  }
  data.text=first;
  data.finishReason='MAX_TOKENS';
  assert.equal(await voice(ahead(5,21)),null);
  data.finishReason='STOP';
  assert.match(await voice(ahead(6,21)),/21명/);
  assert.equal(calls.length,6);
  assert.equal(await voice({...ahead(7,9),signal:AbortSignal.abort()}),null);
  assert.equal(await voice({...ahead(7,9),slots:{배치표이름:'테스트비공개'}}),null);
  const old=process.env.DIDI_AI_ENABLED;
  try {
    process.env.DIDI_AI_ENABLED='off';
    assert.equal(await voice(ahead(7,9)),null);
  } finally {
    if(old===undefined) delete process.env.DIDI_AI_ENABLED;
    else process.env.DIDI_AI_ENABLED=old;
  }
  data.status=429;
  assert.equal(await voice({...ahead(7,9),previous:'work'}),null);
  assert.match(await voice(ahead(7,9)),/9명/);
  assert.equal(calls.length,7);
});

test('일상 인사와 기능 선택은 응답 문구 보관 대상에서 제외한다',async t=>{
  const {voice,calls,data}=fixture(t);
  data.text='반가워요! 디디가 왔어요.';
  for(let i=0;i<2;i++)assert.match(await voice({uid:3,intent:'hello'}),/디디/);
  data.text='{"tools":["weather"]}';
  for(let i=0;i<2;i++)assert.deepEqual(await voice({uid:3,selection:{topics:['기온날씨']}}),['weather']);
  assert.equal(calls.length,4);
});

test('동시 요청의 첫 문구가 거절되면 모두 자체 답변으로 돌아가며 다음 시도는 새로 검증한다',async t=>{
  const {voice,calls,data}=fixture(t);
  data.text='[앞]은 있지만 대기 자리표시자가 없어요.';
  const batch=()=>Promise.all([voice(ahead(12,3)),voice(ahead(14,28))]);
  assert.deepEqual(await batch(),[null,null]);
  assert.equal(calls.length,1);
  data.text=first;
  const [a,b]=await batch();
  assert.match(a,/3명.*4번/);
  assert.match(b,/28명.*29번/);
  assert.equal(calls.length,2);
});
