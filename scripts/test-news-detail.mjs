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