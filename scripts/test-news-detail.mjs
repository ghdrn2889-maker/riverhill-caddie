import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {clean,digestFor} from '../src/news.mjs';

// 브라우저용 모듈을 변경하지 않고 실제 기사 렌더러로 검사한다.
const src=readFileSync(new URL('../public/news.js',import.meta.url),'utf8');
const events={addEventListener(){}};
const render=vm.runInNewContext(src.replace(/\}\)\(\);\s*$/, 'return article;})();'),{window:events,document:events});
const fact='지원 인원을 1만 명에서 2만 명으로 확대한다.';
const tip='본인 부담액을 확인하세요.';
const why='배치와 수업이 겹칠 수 있어요.';
const base={topic:'법과 제도',status:'소식',title:'비수기 교육',short:tip,sum:fact,link:'조건에 따라',
  why:[why],todo:[tip],body:[{h:'발표 내용',p:['“'+fact+'”','발표 기관 · 발표 중에서']},{h:'캐디 입장에서 보면',p:[why]}]};
function detail(fields={}){
  const p=clean({...base,...fields});
  const html=render({...p,at:Date.now(),digest:digestFor(p)});
  return html.split('id="cn-full"')[1].split('<section class="cn-section">')[0];
}
const html=detail();
for(const line of [fact,tip,why,'발표 기관'])assert.equal(html.split(line).length-1,1);
assert.ok(html.includes('“'+fact+'”'));
assert.doesNotMatch(html,/cn-todo|<details>/);
assert.match(html,/조건에 따라/);
assert.doesNotMatch(detail({sum:fact.replace('1만 명','1만명').slice(0,-1)}),/<p>지원 인원/);
assert.match(detail({sum:'추가 안내입니다.'}),/<p>추가 안내입니다\.<\/p>/);
const more=detail({why:[why,'추가 설명'],todo:[tip,'다른 확인 사항']});
assert.match(more,/<details>.*추가 설명/);
assert.match(more,/cn-todo.*다른 확인 사항/);
const numbers=detail({short:'1.5% 인상',todo:['15% 인상','-1.5% 인상']});
assert.match(numbers,/cn-todo.*15% 인상.*-1\.5% 인상/);
assert.match(detail({cmp:[['이전','1만 명'],['이후','2만 명']]}),/cn-compare/);
console.log('News detail passed: one quote, credit, impact, checks, numeric differences and comparison.');
const clips=vm.runInNewContext(src.replace(/\}\)\(\);\s*$/, 'return (videos,state)=>{data={videos}; view=state; return videoPanel()};})();'),{window:events,document:events});
const first={id:'Abc1234_567',title:'제목 <예시>',by:'제작자',published:Date.now(),summary:'요약',tip:'실전 팁'};
const other={...first,id:'Def1234_567',title:'다음 영상'};
assert.equal(clips([{...first,id:'../bad'}],{}),'');
const closed=clips([first],{});
assert.match(closed,/캐디 클립/);
assert.match(closed,/현장의 시선/);
assert.match(closed,/id="cn-rail" hidden/);
assert.match(closed,/aria-expanded="false"/);
assert.match(closed,/i\.ytimg\.com\/vi\/Abc1234_567\/hqdefault\.jpg/);
assert.ok(!closed.includes('<예시>'));
const open=clips([first,other],{clipsOpen:true,clipId:other.id});
assert.match(open,/aria-expanded="true"/);
assert.match(open,/aria-label="다음 영상 선택" aria-pressed="true"/);
assert.match(open,/watch\?v=Def1234_567/);
assert.match(clips([first,other],{clipId:other.id}),/<strong>다음 영상<\/strong>/);
assert.match(clips([first],{clipsOpen:true,clipId:other.id}),/watch\?v=Abc1234_567/);
console.log('Clip display passed: empty feed, single and multiple clips, escaped titles, and selection.');
