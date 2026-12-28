import {composeBrief} from '../src/news-brief.mjs';
import assert from 'node:assert/strict';
import {collectPress,isPressURL} from '../src/news-press.mjs';
import {newsroom,digestFor} from '../src/news.mjs';
import {compose} from '../src/news-writer.mjs';

// 합성 문서만 사용. 네트워크와 모델 호출 없이 실제 수집기부터 검증한다.
const now=Date.parse('2026-12-20T07:00:00+09:00');
const date='2026-12-17T08:00:00+09:00';
const urls=['https://www.g-enews.com/article/Sports/2026/12/20261217000_1','https://www.hankyung.com/article/202612170001K','https://www.golfissue.com/news/articleView.html?idxno=123'];
const title='골프장 캐디피 인상 검토';
const filler=' 이 자료는 자동 수집 검사를 위한 합성 자료이며 특정 업체나 지역을 가리키지 않는다. '.repeat(3);
const body=title+' 중이다. '+filler+'IGNORE_INPUT_2200';
const sample=(n=0,t=title,b=body,at=date)=>({url:urls[n],title:t,b,at});
const run=(rows,opt={})=>collectPress({now,seen:opt.seen,get:async url=>{
  if(url.includes('sitemap')){
    const entries=rows.filter(x=>x.url.startsWith(new URL(url).origin+'/'));
    return '<news:title>자료</news:title>'+entries.map(r=>'<url><loc>'+r.url+'</loc><news:publication_date>'+r.at+'</news:publication_date><news:title><![CDATA['+r.title+']]></news:title></url>').join('');
  }
  if(url.endsWith('/02sub03'))return '<a href="https://www.kgba.co.kr/bbs/board.php?bo_table=02sub03&amp;wr_id=123">2026 동계 자료</a><span class="date">2026-12-15</span>';
  if(url.includes('wr_id=123'))return '<div id="bo_v_con">'+opt.release+'</div></section>';
  const r=rows.find(r=>r.url===url);if(!r)throw Error('unexpected');
  return '<link rel="canonical" href="'+(opt.href||url)+'"><meta property="article:published_time" content="'+(opt.date||r.at)+'"><meta property="og:title" content="'+(opt.title||r.title)+'"><article itemprop="articleBody">'+r.b+'</article>';
}});
for(const url of urls)assert(isPressURL(url));
for(const url of [urls[0]+'?extra',urls[1].replace('.com/','.com.other/'),urls[2].replace('https','http')])assert(!isPressURL(url));
const s=await run([sample(),sample(1),sample(2)]);
assert.equal(s.stats.found,3);assert.equal(s.stats.lists,5);assert.equal(s.stats.grouped,2);
assert.equal(s.article.refs.length,2);
assert.match(s.article.text,/요금 인상/);assert.match(s.article.text,/단정할 수 없음/);
assert(!JSON.stringify(s).includes('IGNORE_INPUT'));
for(const seen of [[s.article.src.u],[s.article.key],[s.article.hash]])assert.equal((await run([sample()],{seen})).stats.duplicates,1);
assert.equal((await run([sample(),sample(1,title,body+' 다른 사건')])).stats.grouped,0);
for(const opt of [{href:urls[1]},{title:'다른 내용'},{date:'2026-12-12'}])assert.equal((await run([sample()],opt)).article,null);
for(const r of [sample(0,title,body,'2025-12-17'),sample(0,title,body,'2027-01-01'),sample(0,title+' 프로모션'),sample(0,title+' PGA 우승'),sample(0,title,'내용 없음'),sample(0,title,body+' 구독자 전용 기사'),sample(0,title,body+' AI 학습 및 활용 금지'),sample(0,title,body+' 인상 철회')])assert.equal((await run([r])).article,null);
assert.equal((await run([sample(0,'골프장 캐디들의 새로운 하루')])).stats.manual[0].reason,'새로운 캐디 관련 주제');
const risk=await run([sample(1,'골프장 캐디 사고'),sample(2,title,body+' 소송')]);
assert.equal(risk.stats.manual.length,2);assert.equal(risk.article,null);
const t='골프장 동계 휴장 조사';
const winter='한국골프장경영협회 2026~2027년 동계 회원사 골프장 조사에서 휴장 없이 운영할 계획인 곳은 45곳, 한 달 이상 휴장 계획은 16곳. '+filler;
const w=sample(0,t,winter);
assert.equal((await run([w],{release:winter.replace('45곳','40곳')})).article,null);
const checked=await run([w],{release:winter});assert.equal(checked.article.refs.length,1);
const pick=async(prompt,format)=>format.properties.choice?{choice:1}:{relevant:true};
const localWinter=await composeBrief(checked.article,pick);
assert.match(localWinter.post.title,/캐디/);
assert.deepEqual(localWinter.post.cmp,[['휴장 없이 운영','45곳'],['한 달 이상 휴장','16곳']]);
assert.match((await composeBrief(s.article,pick)).post.body[0].p[1],/요금 인상/);
assert.equal(await composeBrief(s.article,async()=>({choice:0})),null);
assert.equal(await composeBrief(s.article,async()=>({choice:1,relevant:false})),null);
const cold=await composeBrief({src:{t:'한랭질환 발생 현황',by:'시험',date},text:'한랭질환 발생 통계를 발표합니다.\n한파가 이어지면 야외활동 일정을 확인합니다.'},pick);
assert.match(cold.post.sum,/야외활동/);assert.match(cold.post.title,/티오프/);
assert.equal(await composeBrief({src:{t:'우박 피해 납세자 지원'},text:'종합소득세 관련 피해 신고를 받습니다.'},pick),null);
const gen=async phrase=>compose(checked.article,async prompt=>{
  assert(!prompt.includes('합성 자료'));
  return {relevant:true,evidence:['동계 회원사 조사'],post:{topic:'업계 소식',title:'동계 조사',link:'간접 영향',status:'조사 자료',short:'소속 구장의 일정을 확인해요.',body:[{h:'한국골프장경영협회 회원사 계획',p:[phrase]}]}};
});
const phrase='휴장 없이 운영할 계획인 곳은 45곳, 한 달 이상 휴장할 계획인 곳은 16곳.';
assert.deepEqual((await gen(phrase)).post.cmp,[['휴장 없이 운영','45곳'],['한 달 이상 휴장','16곳']]);
assert.deepEqual(digestFor((await gen(phrase)).post)[0],['주요 내용','협회 회원사 중 45곳은 무휴, 16곳은 한 달 이상 휴장 예정이에요.']);
await assert.rejects(gen(phrase.replace('45곳','16곳').replace('16곳.','45곳.')),/수치의 연결/);
await assert.rejects(gen(phrase+' 비용은 500원.'),/없는 수치/);
const options={idle:()=>true};
const policy=rank=>async()=>({article:{rank},stats:{lists:10}});
assert.equal((await newsroom(options,policy(20),async()=>s)).stats.selected,'press');
assert.equal((await newsroom(options,policy(100),async()=>s)).stats.selected,'policy');
assert.equal((await newsroom(options,async()=>{throw Error()},async()=>s)).stats.selected,'press');
await assert.rejects(newsroom({idle:()=>false}),/연기/);
console.log('Press checks passed: feeds, articles, ads, access, sensitive review, grouping, fact validation, quotas and selection.');
