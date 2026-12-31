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
const archived=clean({...base,src:[{t:'자료',by:'골프산업신문',date:'2026-02-26',u:'https://www.golfin.co.kr/news/articleView.html?idxno=123'}]});
assert.match(render({...archived,archive:true,at:Date.now(),digest:digestFor(archived)}),/원문 2026\.02\.26/);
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
const clips=vm.runInNewContext(src.replace(/\}\)\(\);\s*$/, 'return (videos,id,play=false)=>{data={videos};return id?clipPage(id,play):highlights()};})();'),{window:events,document:events});
const first={id:'Abc1234_567',short:true,title:'제목 <예시>',by:'제작자',published:Date.now(),summary:'요약',tip:'실전 팁'};
const other={...first,id:'Def1234_567',title:'다음 영상',short:false};
assert.equal(clips([{...first,id:'../bad'}]),'');
const closed=clips([first]);
assert.match(closed,/캐디 클립/);
assert.match(closed,/i\.ytimg\.com\/vi\/Abc1234_567\/oar2\.jpg/);
assert.ok(!closed.includes('<예시>'));
const all=[first,other,{...first,id:'Ghi1234_567'}, {...other,id:'Jkl1234_567'}, {...other,id:'Mno1234_567'}];
const htmlClip=clips(all,first.id);
assert.match(htmlClip,/cn-library-head.*librarySearch.*cn-video-wide.*cn-short-shelf.*cn-clip-track/);
assert.doesNotMatch(htmlClip,/libraryTab:wide|clipRemember/);
assert.match(htmlClip,/data-cn="libraryTop".*캐디 클립 맨 위로.*cn-pull/);
assert.doesNotMatch(htmlClip,/cn-overview|cn-play-actions|다른 클립|<예시>/);
assert.equal((htmlClip.match(/data-cn="play:/g)||[]).length,all.length);
assert.equal((htmlClip.match(/data-cn="librarySave:/g)||[]).length,all.filter(v=>!v.short).length);
assert.equal((htmlClip.match(/data-cn="clipMenu:/g)||[]).length,all.length);
assert.doesNotMatch(htmlClip,/<iframe/);
assert.match(clips(all,other.id),/cn-video-wide/);
const playing=clips(all,first.id,true);
assert.equal(playing.match(/<iframe/g).length,1);
assert.match(playing,/youtube\.com\/embed\/Abc1234_567\?/);
assert.doesNotMatch(playing,/위아래로 넘겨|1 <span>\/ 2|cn-step|유튜브에서 보기/);
assert.doesNotMatch(playing,/data-cn="shortPlayback"/);
assert.doesNotMatch(playing,/data-cn="shortSearch"/);
for(const action of ['shortList','shortInfo','shortSave','shortShare','shortAudio']){
  assert.ok(playing.includes('data-cn="'+action+'"'));
}
assert.match(playing,/cn-short-sheet" hidden/);
assert.doesNotMatch(playing,/cn-reel-seek|type="range"/);
assert.match(playing,/제목 &lt;예시&gt;/);
assert.doesNotMatch(playing,/<예시>/);
const caption=vm.runInNewContext(src.replace(/\}\)\(\);\s*$/, `
  return (v,saved)=>{prefs={shorts:new Set(saved)};return shortCaption(v);};
})();`),{window:events,document:events});
assert.match(caption(first,[first.id]),/cn-short-save picked/);
assert.match(caption(first,[]),/cn-short-title">제목 &lt;예시&gt;<\/b>.*cn-short-author.*제작자/);
assert.match(caption({...first,title:'같은 대회 ｜ 키워드게임 ｜ 선수 이름 #shorts'},[]),/cn-short-title">키워드게임 · 선수 이름 · 같은 대회<\/b>/);
assert.doesNotMatch(caption(first,[other.id]),/cn-short-save picked/);
assert.doesNotMatch(caption({...first,by:'<img onerror=alert(1)>'},[]),/<img/);
assert.doesNotMatch(clips([],first.id,true),/<iframe/);
console.log('Clip display passed: escaped titles, formats, mixed gallery, scoped single player.');

const general={...first,kind:'general',summary:'이전 요약',tip:'이전 팁'};
assert.match(clips([first]),/cn-pick/);
assert.match(clips([first],first.id),/cn-pick/);
assert.doesNotMatch(clips([general]),/cn-pick/);
const bare=clips([general],first.id);
assert.doesNotMatch(bare,/cn-pick/);
assert.match(bare,/쇼츠 재생/);
assert.doesNotMatch(bare,/이전 요약|이전 팁|현장의 시선|설명 기반 요약|undefined/);
assert.doesNotMatch(clips([{...other,summary:undefined,tip:undefined}],other.id),/cn-pick/);
assert.match(clips([general],first.id,true),/youtube\.com\/embed\/Abc1234_567/);

const mixed=clips([other,...all.filter(x=>x!==other)]);
assert.doesNotMatch(mixed,/vi\/Def1234_567/);
assert.equal(mixed.match(/oar2\.jpg/g).length,2);
assert.match(clips([other]),/hqdefault\.jpg/);
assert.doesNotMatch(clips([other]),/portrait/);
const wide=clips(all,other.id,true);
assert.match(wide,/cn-cinema/);
for(const player of [wide,playing]){
  assert.equal(player.match(/data-cn="ytComments"/g).length,1);
  assert.doesNotMatch(player,/data-yt-likes|cn-yt-like-count/);
  assert.doesNotMatch(player,/\/api\/news\/comments/);
}
assert.match(wide,/class="cn-count"/);
assert.doesNotMatch(playing,/class="cn-count"|cn-total/);
// Inline live regions must remain inside the scrolling comments panel.
const css=readFileSync(new URL('../public/news.css',import.meta.url),'utf8');
assert.doesNotMatch(css,/#cn-page\s+\[role=["']?status["']?\][^{]*\{[^}]*position:\s*(absolute|fixed)/);
assert.match(wide,/cn-cinema"><div class="cn-screen".*cn-watch-body.*<h2>.*cn-watch-by.*유튜브에서 보기/);
assert.match(wide,/data-cn="wideShare".*data-cn="librarySave:Def1234_567".*cn-peek.*다음 영상/);
assert.doesNotMatch(wide,/cn-clip-bar/);
assert.doesNotMatch(playing,/wideShare|librarySave|cn-watch-body/);
assert.match(wide,/현장의 시선/);
assert.match(wide,/watchWide:Jkl1234_567/);
assert.doesNotMatch(wide,/cn-caption|cn-player|위아래|watchWide:Abc1234_567/);
assert.equal(wide.match(/<iframe/g).length,1);
assert.match(playing,/cn-player/);
assert.doesNotMatch(playing,/cn-cinema/);

// 첫 탭은 재생으로, 모두 보기는 상세 목록으로 연결한다.
assert.match(mixed,/data-cn="clip"/);
assert.match(mixed,/data-cn="play:Abc1234_567"/);
assert.match(htmlClip,/data-cn="play:Def1234_567"/);
assert.match(htmlClip,/data-cn="play:Ghi1234_567"/);
for(const video of [playing,wide]){
  assert.match(video,/autoplay=1&amp;mute=0/);
  assert.match(video,/allow="autoplay;/);
  assert.equal(video.match(/<iframe/g).length,1);
}
assert.equal(playing.match(/class="cn-neighbor"/g).length,2);
assert.match(playing,/class="cn-reel-window"><div class="cn-track"/);
assert.doesNotMatch(clips([first],first.id,true),/cn-reels/);
assert.doesNotMatch(wide,/cn-reels/);
assert.doesNotMatch(wide,/cn-reel-seek|shortAudio/);
// 짧게 밀어도 손을 떼기 전에 다음 영상을 요청하고, 같은 동작의 관성은 한 번만 처리한다.
const moves=[],requests=[];
let resize,animation;
const mount=vm.runInNewContext(src.replace(/\}\)\(\);\s*$/, `
  return (rail,videos)=>{
    data={videos};view={id:videos[0].id,page:'play'};
    clipSession={ready:true,frame:{isConnected:true},player:{loadVideoById:request}};
    selectClip=(id,swiped,loaded)=>{view.id=id;move(id,swiped,loaded);};
    return bindReels(rail);
  };
})();`),{
  window:events,document:events,request:id=>requests.push(id),move:(...args)=>moves.push(args),clearTimeout,setTimeout,
  matchMedia:()=>({matches:false}),
  ResizeObserver:class{constructor(fn){resize=fn}observe(){}disconnect(){resize=null;}}
});
const track={style:{setProperty(k,v){this[k]=v}},animate(frames){return animation={frames,cancel(){}};}};
const rail={clientHeight:760,isConnected:true,querySelector(s){
  if(s==='.cn-screen iframe')return {getBoundingClientRect:()=>({left:8,top:74,width:360,height:620})};
  if(s==='.cn-player')return {getBoundingClientRect:()=>({left:8,top:26})};
  assert.equal(s,'.cn-track');return track;
},onscrollend:null,addEventListener(k,f){this[k]=f;},removeEventListener(k,f){assert.equal(this[k],f);delete this[k];}};
const unmount=mount(rail,all);
assert.equal(rail.scrollTop,760);
rail.scrollTop+=9;rail.scroll();rail.scrollend();assert.equal(animation,undefined);
assert.equal(rail.scrollTop,760);
assert.deepEqual(requests,[]);
rail.scrollTop+=15;rail.scroll();
assert.deepEqual(['x','y','w','h'].map(k=>track.style['--reel-'+k]),['0px','48px','360px','620px']);
assert.deepEqual(requests,[all[2].id]);
assert.deepEqual(moves,[]);
assert.equal(animation.frames[1].translate,'0 -100%');
const slide=animation;
animation.onfinish();
for(const delta of [32,120,210,100,65,34,12,5,2]){rail.scrollTop+=delta;rail.scroll();}
assert.equal(animation,slide);
rail.scrollend();
assert.deepEqual(moves,[[all[2].id,true,true]]);
assert.equal(rail.scrollTop,760);
assert.equal(track.style.transform,undefined);
rail.clientHeight=680;resize();rail.scrollend();
assert.equal(rail.scrollTop,680);
rail.scrollTop-=16;rail.scroll();rail.scrollend();animation.onfinish();
assert.deepEqual(requests,[all[2].id,first.id]);
assert.deepEqual(moves[1],[first.id,true,true]);
// 손을 두 번 연속으로 밀면 애니메이션이 겹쳐도 두 칸 이동해야 한다.
rail.scrollTop+=35;rail.scroll({timeStamp:500});rail.scrollend();
rail.scrollTop+=37;rail.scroll({timeStamp:605});rail.scrollend();animation.onfinish();
assert.deepEqual(moves.slice(2),[[all[2].id,true,true],[first.id,true,true]]);
rail.scrollTop+=130;rail.scroll();
const staleListener=rail.scrollend;unmount();assert.equal(rail.scrollend,undefined);staleListener();animation.onfinish();
assert.equal(resize,null);
assert.equal(moves.length,4);
// scrollend를 지원하지만 첫 입력의 종료가 유실된 경우도 다음 반대 방향 입력을 받는다.
const leave=mount(rail,all);
rail.scrollTop+=100;rail.scroll();animation.onfinish();
await new Promise(done=>setTimeout(done,510));
assert.equal(rail.scrollTop,rail.clientHeight);
rail.scrollTop-=12;rail.scroll();rail.scrollend();animation.onfinish();
assert.deepEqual(moves.slice(-2),[[all[2].id,true,true],[first.id,true,true]]);
leave();
console.log('Direct audible playback, single player, native scroll, rotation and cleanup passed.');

// 재생 화면 전환 시 iframe을 유지하고, 늦게 도착한 API는 닫힌 화면을 다시 열지 않는다.
const steps=[];
const frame={isConnected:true};
const stubPlayer=class{
  constructor(el,opts){assert.equal(el,frame);steps.push('ready');opts.events.onReady();}
  loadVideoById(id){steps.push(id);}
  destroy(){steps.push('destroy');}
};
const host={...events,location:{origin:'https://app.example'},YT:{Player:stubPlayer}};
const content={querySelector(){return {title:'다음 영상'};},querySelectorAll(){return [];}};
const doc={...events,createElement(tag){assert.equal(tag,'template');return {content};}};
const controls=vm.runInNewContext(src.replace(/\}\)\(\);\s*$/, `
  return (videos,node)=>{
    data={videos};view={id:videos[0].id,page:'play'};
    main={querySelector:()=>null,querySelectorAll:()=>[],focus(){}};
    return {start:()=>attachPlayer(node),close:releasePlayer,step:cycleClip,html:clipPage(view.id,true)};
  };
})();`),{window:host,document:doc})([other,all[3]],frame);
assert.match(controls.html,/enablejsapi=1&amp;origin=https%3A%2F%2Fapp.example/);
controls.start();controls.close();await Promise.resolve();
assert.deepEqual(steps,[]);
controls.start();await Promise.resolve();
controls.step(1);controls.step(-1);controls.close();controls.close();
assert.deepEqual(steps,['ready',all[3].id,other.id,'destroy']);
console.log('Clip reuse passed: delayed attach, two replacements, single cleanup.');

assert.doesNotMatch(wide,/expandWide|cn-pan|fs=0/);
const touchClip=vm.runInNewContext(src.replace(/\}\)\(\);\s*$/, 'return (videos,id)=>{data={videos};return clipPage(id,true);};})();'),{
  window:{...events,matchMedia:()=>({matches:true})},document:events
});
const touchWide=touchClip(all,other.id);
for(const navigator of [{maxTouchPoints:5},{userAgent:'Mozilla/5.0 (Linux; Android 14)'}]){
  const detect=vm.runInNewContext(src.replace(/\}\)\(\);\s*$/, 'return touchVideo;})();'),{
    window:{...events,navigator,matchMedia:()=>({matches:false})},document:events
  });
  assert.equal(detect(),true);
}
assert.match(touchWide,/cn-watch-by.*cn-watch-actions.*wideShare.*librarySave.*유튜브에서 보기/);
assert.doesNotMatch(touchWide.split('class="cn-screen"')[0],/expandWide|전체화면/);
assert.match(touchWide,/cn-pan.*<iframe.*&amp;fs=0/);
const androidClip=vm.runInNewContext(src.replace(/\}\)\(\);\s*$/, 'return (videos,id)=>{data={videos};return clipPage(id,true);};})();'),{
  window:{...events,navigator:{userAgent:'Mozilla/5.0 (Linux; Android 14) Chrome/149.0.0.0 Mobile'},matchMedia:()=>({matches:false})},document:events
});
const androidWide=androidClip(all,other.id);
assert.equal(androidWide,touchWide);
assert.match(androidWide,/allow="[^"]*picture-in-picture 'none'; fullscreen" allowfullscreen/);
assert.match(androidWide,/controls=1&amp;fs=0/);
assert.match(androidClip(all,first.id),/picture-in-picture; fullscreen/);
assert.match(androidClip(all,first.id),/&amp;controls=0&amp;fs=0/);
assert.match(touchWide,/cn-stage.*<iframe.*data-cn="shrinkWide".*cn-view-info.*miniDown.*data-cn="expandWide"/);
assert.doesNotMatch(touchClip(all,first.id),/cn-pan|expandWide|shrinkWide/);
for(const short of [playing,clips([first],first.id,true),touchClip(all,first.id)]){
  assert.match(short,/&amp;controls=0&amp;fs=0/);
}
assert.doesNotMatch(wide,/&amp;controls=0/);
assert.match(touchWide,/&amp;controls=1.*expandWide/);
assert.doesNotMatch(touchWide,/cn-transport|wideSound|wideToggle/);
assert.match(touchWide,/watchTab:all.*watchTab:related.*watchTab:picks.*cn-next-video.*cn-short-shelf/);
assert.match(wide,/data-cn="shrinkWide"/);
assert.doesNotMatch(playing,/expandWide|shrinkWide|cn-stage/);
const plaza=vm.runInNewContext(src.replace(/\}\)\(\);\s*$/, `
  return {
    enter(videos){data={videos};plazaOrder=new Map();},
    preview:highlights,
    ids(admin=false){return clips(admin).map(v=>v.id).join(',');},
    order(id){return queue(id,true).list.map(v=>v.id).join(',');}
  };
})();`),{window:events,document:events});
const raw=all.map(v=>v.id).join(',');
let before=[];
for(let k=0;k<100;k++){
  plaza.enter(all);
  const order=plaza.ids().split(',');
  assert.equal(new Set(order).size,all.length);
  assert.equal(plaza.ids(true),raw);
  const leads=[first,other].map(v=>{
    const group=order.filter(id=>all.find(t=>t.id===id).short===v.short);
    assert.equal(plaza.order(v.id),group.join(','));
    if(v.short)assert.ok(plaza.preview().indexOf('play:'+group[0])<plaza.preview().indexOf('play:'+group[1]));
    return group[0];
  });
  leads.forEach((id,i)=>assert.notEqual(id,before[i]));
  before=leads;
  assert.equal(plaza.ids(),order.join(','));
}
plaza.enter([]);
assert.equal(plaza.preview(),'');
plaza.enter([other]);
assert.equal(plaza.ids(),other.id);
assert.equal(all.map(v=>v.id).join(','),raw);
console.log('Plaza shuffle passed: stable playback, different first cards, original admin order.');

// 모바일 뒤로가기는 취소할 수 없는 cancel로 모달을 먼저 닫기도 한다.
{
  const listeners={},history={state:null,backCalls:0,pushState(s){this.state=s;},back(){this.backCalls++;}};
  const sheet={
    children:[{},{focus(){},addEventListener(){}},{},{}],setAttribute(){},showModal(){this.open=true;},
    addEventListener(k,fn){listeners[k]=fn;},querySelector:()=>null,
    close(){this.open=false;},remove(){this.removed=true;}
  };
  const setup=vm.runInNewContext(src.replace(/\}\)\(\);\s*$/, `
    initPrefs=load=render=()=>{};
    openNews();
    stack=[{page:'edition',left:74},{page:'clip',filter:'wide',y:320}];
    view={page:'play'};history.state={cn:3};
    return ()=>view;
  })();`),{
    window:{addEventListener(k,fn){listeners[k]=fn;},removeEventListener(){}},
    document:{...events,body:{append(){}},createElement:()=>sheet,removeEventListener(){}},
    history,clearTimeout,clearInterval,ResizeObserver:class{observe(){}disconnect(){}}
  });
  function deviceBack(state){
    listeners.cancel({cancelable:false,target:sheet});sheet.close();
    history.state=state;listeners.popstate({state});
  }
  deviceBack({cn:2});
  assert.equal(sheet.open,true);assert.equal(setup().filter,'wide');assert.equal(setup().y,320);
  deviceBack({cn:1});
  assert.equal(sheet.open,true);assert.equal(setup().page,'edition');assert.equal(setup().left,74);
  deviceBack({v:'today'});
  assert.equal(sheet.open,false);assert.equal(sheet.removed,true);assert.equal(history.backCalls,3);
}

// 광장 자동 넘김은 숨긴 기사와 백그라운드를 건너뛰며, 돌아온 기사에서 이어진다.
{
  let tick,visibility;
  const doc={...events,hidden:false,addEventListener(k,fn){if(k==='visibilitychange')visibility=fn;},removeEventListener(){visibility=null;}};
  const rotation=vm.runInNewContext(src.replace(/\}\)\(\);\s*$/, `
    return (posts,front)=>{
      view={page:'edition',heroId:'p2'};data={posts};prefs={hide:new Set(['p1'])};
      main={querySelector:()=>front};
      return {html:edition(),syncHeadlines,stopHeadlines};
    };
  })();`),{window:events,document:doc,setInterval(fn,ms){assert.equal(ms,5000);tick=fn;},clearInterval(){tick=null;}});
  const panels=['p0','p2'].map((story,i)=>({dataset:{story},hidden:String(!i),querySelector:()=>null,
    getAttribute(){return this.hidden;},setAttribute(k,v){this.hidden=v;}}));
  const front={children:panels,dataset:{},matches:()=>false};
  const posts=Array.from({length:7},(_,i)=>({id:'p'+i,title:'기사 '+i,topic:'보험',at:Date.now()}));
  const r=rotation(posts,front);
  assert.match(r.html,/data-cn="read:p2"/);
  assert.doesNotMatch(r.html,/data-story="p[16]"/);
  assert.equal((r.html.match(/data-story=/g)||[]).length,5);
  r.syncHeadlines();tick();assert.equal(front.dataset.cn,'read:p0');
  doc.hidden=true;visibility();assert.equal(tick,null);
  doc.hidden=false;visibility();tick();assert.equal(front.dataset.cn,'read:p2');
  r.stopHeadlines();assert.equal(tick,null);assert.equal(visibility,null);
  assert.doesNotMatch(rotation(posts.slice(0,2),front).html,/rotateNews/);
}

// 상단에서 새로 당긴 경우만 요청한다. 응답 대기 중 중복 요청과 화면 이탈도 확인한다.
{
  const handlers={},scroll={scrollTop:80},label={},pill={classList:{add(){},remove(){}},style:{setProperty(){}},querySelector:()=>label};
  const root={isConnected:true,querySelector:()=>pill,addEventListener:(name,fn)=>{handlers[name]=fn;}};
  let calls=0,complete,updates=0;
  const bind=vm.runInNewContext(src.replace(/\}\)\(\);\s*$/, `
    return (root,scroller,request,update)=>{
      main=scroller;view={page:'clip'};api=request;refreshLibrary=update;toast=()=>{};
      bindLibraryPull(root);
    };
  })();`),{window:events,document:events,AbortController,setTimeout,clearTimeout});
  bind(root,scroll,()=>{calls++;return new Promise(resolve=>{complete=resolve;});},()=>updates++);
  const touch=(name,y=0,x=0)=>handlers['touch'+name]({touches:[{clientX:x,clientY:y}]});
  touch('start');scroll.scrollTop=0;touch('move',135);touch('end');
  touch('start');touch('move',90,121);touch('end');
  touch('start');touch('move',92);touch('move',30);touch('end');
  touch('start');touch('move',92);touch('cancel');touch('end');
  assert.equal(calls,0);
  const pull=()=>{touch('start');touch('move',104);touch('end');};
  pull();pull();assert.equal(calls,1);
  complete({videos:all});await new Promise(resolve=>setImmediate(resolve));
  assert.equal(updates,1);assert.equal(pill.hidden,true);
  pull();root.isConnected=false;complete({videos:[]});await new Promise(resolve=>setImmediate(resolve));
  assert.equal(updates,1);
}

const library=vm.runInNewContext(src.replace(/\}\)\(\);\s*$/, `
 return (videos,filter='home',q='')=>{
   data={videos};view={filter,q,id:q?'search':undefined};
   prefs={shorts:new Set([videos[0]?.id]),wide:new Set([videos[3]?.id])};
   const cards=libraryVideos();
   return [cards.map(v=>v.id).join(','),libraryHome(),shuffleClips(videos)];
 };
})();`),{window:events,document:events});
const sample=Array.from({length:19},(_,i)=>({...first,id:String(i).padStart(11,'0'),short:i%3!==0||!i,
  by:'채널 '+(i%5),title:i===1?'Caddie ｜ 드라이버 ｜ 티샷':'골프 영상 '+i,published:first.published+i}));
assert.equal(library(sample,'short')[0],sample.filter(v=>v.short).map(v=>v.id).join(','));
assert.equal(library(sample,'wide')[0],sample.filter(v=>!v.short).map(v=>v.id).join(','));
assert.equal(library(sample,'home','cADdie 티 샷 채널1')[0],sample[1].id);
assert.equal(library(sample,'latest')[0],sample.slice().reverse().map(v=>v.id).join(','));
assert.equal(library(sample,'saved')[0],[sample[0].id,sample[3].id].join(','));
assert.match(library(sample,'short')[1],/cn-video-grid/);
assert.doesNotMatch(library(sample,'wide')[1],/cn-short-shelf|cn-video-short/);
assert.match(library(sample,'wide','토마토')[1],/검색 결과가 없어요/);
assert.doesNotMatch(library(sample,'home','캐디')[1],/libraryTop|cn-pull/);
assert.doesNotMatch(library(sample,'home','"><script>')[1],/<script>/);
for(let n=0;n<=sample.length;n++){
  const [,html,shuffled]=library(sample.slice(0,n));
  const ids=[...html.matchAll(/data-cn="play:(\d+)"/g)].map(m=>m[1]);
  assert.equal(ids.length,n);assert.equal(new Set(ids).size,n);
  if(n>10)assert.equal(new Set(shuffled.filter(v=>v.short).slice(0,4).map(v=>v.by)).size,4);
}
console.log('Clip home passed: mixed cards, channel diversity, search, filters, saved videos, unique IDs.');

const handlers=new Map(),rotation=[];
const screenDoc={
  addEventListener(k,f){handlers.set(k,f);},
  removeEventListener(k,f){if(handlers.get(k)===f)handlers.delete(k);},
  async exitFullscreen(){this.fullscreenElement=null;handlers.get('fullscreenchange')?.();}
};
const orientation={async lock(type){rotation.push(type);},unlock(){rotation.push('unlock');}};
const screenHistory={
  state:null,
  pushState(state){assert.ok(!this.state);this.state=state;},
  back(){this.state=null;wideSession.restore();}
};
const hints=[];
const screenWindow={...events,screen:{orientation},addEventListener(k,f){handlers.set(k,f);},removeEventListener(k){handlers.delete(k);}};
const bindScreen=vm.runInNewContext(src.replace(/\}\)\(\);\s*$/, 'return (session,box)=>{clipSession=session;stack=[];toast=hint;main=window.testRoot||{scrollTop:24,focus(){}};bindWideScreen(session,box);};})();'),{
  window:screenWindow,document:screenDoc,history:screenHistory,clearTimeout,setTimeout,hint:t=>hints.push(t)
});
const flags=new Set();
const panEvents=new Map();
const pan={
  isConnected:true,scrollTop:0,clientHeight:220,scrollHeight:380,
  addEventListener(k,f){panEvents.set(k,f);},
  removeEventListener(k,f){assert.equal(panEvents.get(k),f);panEvents.delete(k);}
};
const box={
  querySelector:k=>k==='.cn-pan'?pan:{focus(){}},
  classList:{toggle:(k,on)=>on?flags.add(k):flags.delete(k),contains:k=>flags.has(k)},
  async requestFullscreen(options){
    assert.equal(options.navigationUI,'hide');
    screenDoc.fullscreenElement=this;
    handlers.get('fullscreenchange')();
  }
};
const wideSession={frame};
bindScreen(wideSession,box);
await wideSession.expand();
assert.equal(screenDoc.fullscreenElement,box);
assert.equal(screenHistory.state,null);
assert.deepEqual(rotation,['landscape']);
wideSession.expand();
assert.ok(flags.has('cn-expanded'));
wideSession.shrink();
assert.equal(wideSession.inlineFull,false);
assert.equal(flags.size,0);
screenDoc.fullscreenElement=frame;
handlers.get('fullscreenchange')();
handlers.get('webkitfullscreenchange')();
await screenDoc.exitFullscreen();
const drag=async dy=>{
  pan.scrollTop+=dy;
  panEvents.get('scroll')();panEvents.get('scrollend')();
  await new Promise(resolve=>setImmediate(resolve));
};
await drag(22);
assert.equal(pan.scrollTop,80);
assert.equal(flags.size,0);
// Chrome may deliver the first user scroll after a layout change but before ResizeObserver.
pan.clientHeight+=4;pan.scrollHeight+=4;
await drag(98);
assert.equal(screenDoc.fullscreenElement,box);
pan.clientHeight=400;pan.scrollHeight=560;
await drag(-120);
assert.equal(screenDoc.fullscreenElement,box);
assert.equal(pan.scrollTop,160);
assert.equal(rotation.at(-1),'landscape');
assert.ok(flags.has('cn-expanded'));
assert.equal(pan.scrollTop,160);
await drag(-12);
assert.equal(pan.scrollTop,160);
await drag(-105);
assert.equal(flags.size,0);
assert.equal(pan.scrollTop,80);
assert.deepEqual(rotation,['landscape','unlock','landscape','unlock','landscape','unlock']);
// 스와이프 권한이 거부되면 직접 탭으로 재시도할 수 있어야 한다.
const nativeRequest=box.requestFullscreen;
box.requestFullscreen=async()=>{throw Error('NotAllowedError');};
await drag(98);
assert.equal(hints.length,1);
assert.equal(flags.size,0);
assert.equal(screenHistory.state,null);
box.requestFullscreen=nativeRequest;
await wideSession.expand();
assert.equal(screenDoc.fullscreenElement,box);
await screenDoc.exitFullscreen();
screenDoc.fullscreenEnabled=false;
await wideSession.expand();
assert.equal(wideSession.inlineFull,true);
assert.equal(screenHistory.state.full,true);
assert.equal(rotation.at(-1),'landscape');
wideSession.shrink();
assert.equal(wideSession.inlineFull,false);
assert.equal(rotation.at(-1),'unlock');
screenDoc.fullscreenEnabled=true;
let attempts=0;
orientation.lock=async()=>{attempts++;throw Error('Interrupted');};
await wideSession.expand();
assert.equal(screenDoc.fullscreenElement,box);
await new Promise(resolve=>setTimeout(resolve,360));
assert.equal(attempts,2);
await screenDoc.exitFullscreen();
assert.equal(flags.size,0);
assert.equal(rotation.at(-1),'unlock');
// 일부 기기는 lock 성공 후에도 실제 화면이 세로다. 한 번만 재시도하고 원래 위치로 복원한다.
Object.assign(screenWindow,{innerWidth:390,innerHeight:844});
attempts=0;
orientation.lock=async()=>{attempts++;};
await wideSession.expand();
assert.equal(flags.has('cn-expanded'),false,'do not expand on a portrait viewport even when lock resolves');
await drag(100);
assert.equal(pan.scrollTop,80,'ignore swipes during the pending rotation');
await new Promise(resolve=>setTimeout(resolve,2400));
assert.equal(attempts,2);
assert.equal(screenDoc.fullscreenElement,null);
assert.equal(flags.size,0);
assert.match(hints.at(-1),/가로 전환/);
// Android can report landscape dimensions and device orientation in separate frames.
screenWindow.navigator={userAgent:'Android',userActivation:{isActive:false}};
orientation.type='portrait-primary';
await wideSession.expand();
Object.assign(screenWindow,{innerWidth:844,innerHeight:390});
handlers.get('resize')();
assert.equal(flags.has('cn-expanded'),false);
orientation.type='landscape-primary';
handlers.get('resize')();
assert.ok(flags.has('cn-expanded'));
await screenDoc.exitFullscreen();
// An installed app can request orientation without a transient fullscreen gesture.
screenWindow.matchMedia=()=>({matches:true});
Object.assign(screenWindow,{innerWidth:390,innerHeight:844});
orientation.type='portrait-primary';
await wideSession.expand(true);
assert.equal(screenDoc.fullscreenElement,null);
assert.equal(wideSession.inlineFull,true);
assert.equal(flags.has('cn-expanded'),false);
Object.assign(screenWindow,{innerWidth:844,innerHeight:390});
orientation.type='landscape-primary';
handlers.get('resize')();
assert.ok(flags.has('cn-expanded'));
wideSession.shrink();
assert.equal(screenHistory.state,null);
assert.equal(flags.size,0);
// A rejected scroll-only orientation request must not consume the next gesture.
Object.assign(screenWindow,{innerWidth:390,innerHeight:844});
orientation.type='portrait-primary';
orientation.lock=async()=>{throw Object.assign(Error(),{name:'SecurityError'});};
await wideSession.expand(true);
await new Promise(resolve=>setImmediate(resolve));
assert.equal(wideSession.isWide(),false);
assert.equal(screenHistory.state,null);
orientation.lock=async type=>{rotation.push(type);};
screenWindow.navigator.userActivation.isActive=true;
await wideSession.expand(true);
assert.equal(screenDoc.fullscreenElement,box);
await screenDoc.exitFullscreen();
wideSession.disposeWide();
assert.equal(handlers.has('resize'),false);
assert.equal(panEvents.size,0);
assert.equal(handlers.has('fullscreenchange'),false);
// Choosing a recommendation or stepping between clips can reuse an existing player
// after Android Back closed the browser fullscreen context.
{
  const selected=[];
  const click=vm.runInNewContext(src.replace(/\}\)\(\);\s*$/, `
    handleAction=(_event,_button,act)=>{clipSession={startCinema:()=>selected.push(act)};};
    return handle;
  })();`),{window:screenWindow,document:screenDoc,selected});
  const tap=(cn,isTrusted=true)=>click({isTrusted,target:{closest:()=>({dataset:{cn}})}});
  tap('play:1',false);tap('watchTab:related');tap('miniClose');
  tap('play:1');tap('watchWide:2');tap('nextClip');tap('prevClip');tap('miniOpen');
  assert.deepEqual(selected,['play','watchWide','nextClip','prevClip','miniOpen']);
}
// Installed Android, a tapped wide video, then multiple folds after tap activation expires.
{
  let requests=0;
  const root=screenWindow.testRoot={scrollTop:0,focus(){},async requestFullscreen(){
    assert.ok(screenWindow.navigator.userActivation.isActive);
    requests++;
    screenDoc.fullscreenElement=this;
    handlers.get('fullscreenchange')();
  }};
  const installed={frame};
  bindScreen(installed,box);
  await installed.startCinema();
  assert.equal(screenDoc.fullscreenElement,root);
  assert.equal(installed.isWide(),false);
  screenWindow.navigator.userActivation.isActive=false;
  for(let i=0;i<4;i++){
    // The first swipe must work without having folded the player at all.
    if(i){
      installed.mini={};installed.rebase();
      installed.mini=null;installed.rebase();
    }
    await drag(98);
    assert.equal(installed.isWide(),true);
    assert.equal(rotation.at(-1),'landscape');
    assert.equal(flags.has('cn-expanded'),false);
    Object.assign(screenWindow,{innerWidth:844,innerHeight:390});
    orientation.type='landscape-primary';
    handlers.get('resize')();
    assert.ok(flags.has('cn-expanded'));
    pan.onscrollend=null;
    pan.scrollTop-=60;
    panEvents.get('scroll')({timeStamp:10});
    await new Promise(resolve=>setTimeout(resolve,135));
    assert.equal(installed.isWide(),true,'a pause during a drag must not start a second fold');
    pan.scrollTop-=70;
    panEvents.get('scroll')({timeStamp:190});
    if(i===3){
      // Missing scrollend on Android should not leave the video stranded mid-drag.
      await new Promise(resolve=>setTimeout(resolve,490));
    }else panEvents.get('scrollend')();
    delete pan.onscrollend;
    assert.equal(flags.size,0);
    assert.equal(screenDoc.fullscreenElement,root);
    assert.equal(screenHistory.state,null);
    assert.equal(rotation.at(-1),'unlock');
    Object.assign(screenWindow,{innerWidth:390,innerHeight:844});
    orientation.type='portrait-primary';
  }
  assert.equal(requests,1);
  // Android removes the fullscreen root while the home screen is visible.
  pan.scrollTop+=95;
  panEvents.get('scroll')();
  screenDoc.hidden=true;
  screenDoc.fullscreenElement=null;
  handlers.get('visibilitychange')();
  screenDoc.hidden=false;
  handlers.get('visibilitychange')();
  assert.equal(pan.scrollTop,80);
  assert.equal(installed.isWide(),false);
  installed.recoverCinema();
  assert.equal(requests,1,'no fullscreen request without user interaction');
  screenWindow.navigator.userActivation.isActive=true;
  installed.recoverCinema();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(requests,2);
  assert.equal(screenDoc.fullscreenElement,root);
  screenWindow.navigator.userActivation.isActive=false;
  await drag(98);
  assert.equal(installed.isWide(),true);
  installed.shrink();
  installed.disposeWide();
  for(const name of ['visibilitychange','pagehide','pageshow'])assert.equal(handlers.has(name),false);
  screenWindow.matchMedia=()=>({matches:false});
  const nextVideo={frame};
  bindScreen(nextVideo,box);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(screenDoc.fullscreenElement,root);
  await drag(98);
  await screenDoc.exitFullscreen();
  assert.equal(nextVideo.isWide(),false);
  screenWindow.navigator.userActivation.isActive=true;
  await nextVideo.expand();
  assert.equal(screenDoc.fullscreenElement,root);
  nextVideo.disposeWide();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(screenDoc.fullscreenElement,null);
  delete screenWindow.testRoot;
}
// 브라우저가 영상 스와이프를 거절해도 화면을 밀거나 별도 안내 행을 추가하지 않는다.
{
  const travel=new Map(),state=new Set(),container={
    classList:{add:k=>state.add(k),remove:k=>state.delete(k),toggle:(k,on)=>on?state.add(k):state.delete(k)},
    style:{setProperty:(k,v)=>travel.set(k,v),removeProperty:k=>travel.delete(k)},addEventListener(){},removeEventListener(){},
    querySelector:s=>s==='.cn-expand'?{}:null,
    requestFullscreen:async()=>{throw Error('NotAllowedError');}
  };
  const surface={...box,closest:()=>container,style:{},getBoundingClientRect:()=>({width:390,height:219}),
    animate(){assert.fail('no upward gap animation on a failed swipe');}};
  pan.closest=k=>k==='.cn-screen'?surface:container;
  pan.clientHeight=219;pan.scrollHeight=939;pan.clientWidth=390;
  screenWindow.matchMedia=()=>({matches:false});
  const embedded={frame};
  bindScreen(embedded,surface);
  // 실제 모션이 켜진 상태에서 영상과 정보 영역이 함께 내려가야 한다.
  // 중간에 손을 놓거나 앱을 떠나도 홈 위에 반투명 재생 화면을 남기지 않는다.
  screenWindow.innerHeight=844;
  pan.scrollTop-=38;
  panEvents.get('scroll')();
  assert.equal(travel.get('--cn-travel'),'38px');
  assert.match(surface.style.transform,/translate3d\(0,38px,0\)/);
  assert.ok(state.has('cn-folding'));
  embedded.rebase();
  assert.equal(travel.size,0);
  assert.equal(state.size,0);
  assert.equal(surface.style.transform,'');
  delete screenWindow.innerHeight;
  pan.scrollTop+=90;
  panEvents.get('scroll')();
  assert.equal(surface.style.transform,'');
  assert.ok(state.has('cn-lifting'));
  panEvents.get('scrollend')();
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual([...state],['cn-tap-expand']);
  embedded.rebase();
  assert.equal(state.size,0);
  embedded.disposeWide();
}
console.log('Wide screen passed: up/down, jitter, app and embedded fullscreen, unlock, cleanup.');
{
  const remote=vm.runInNewContext(src.replace(/\}\)\(\);\s*$/, 'return miniControls;})();'),{window:events,document:events});
  const controls=remote({title:'티샷 <연습>',id:'123456789ab'});
  assert.deepEqual([...controls.matchAll(/data-cn="([^"]+)"/g)].map(m=>m[1]),['miniOpen','miniClose']);
  assert.match(controls,/티샷 &lt;연습&gt; 재생 화면과 추천 영상으로 돌아가기/);
  assert.doesNotMatch(controls,/<iframe|<video|<img|miniPlay/);
  // 같은 화면의 표시 방식만 바꾼다. 재생/정지 호출, iframe 교체, 숨김을 허용하지 않는다.
  const classes=new Set(),node={isConnected:true};
  const thread={scrollTop:435};
  let collapsed=0;
  const comments={collapseForMini(){collapsed++;},querySelector:()=>thread};
  const miniHistory={
    state:{cn:2},moves:[],pushState(s){this.state=s;},
    back(){this.go(-1);},go(delta){this.moves.push(delta);this.state={cn:1};}
  };
  let toolbar='',destroyed=0;
  const props=new Map(),listeners=new Map();
  const miniScreen={
    get clientWidth(){return classes.has('cn-docked')?184:390;},
    style:{setProperty:(k,v)=>props.set(k,v),removeProperty:k=>props.delete(k)},
    getBoundingClientRect:()=>({width:390,height:220})
  };
  const cinema={
    style:{removeProperty(){}},
    addEventListener(k,f){listeners.set(k,f);},removeEventListener(k){listeners.delete(k);},
    classList:{add:k=>classes.add(k),remove:k=>classes.delete(k)},
    contains:()=>false,remove(){node.isConnected=false;},
    insertAdjacentHTML(pos,html){toolbar=html;},
    querySelector(sel){
      if(sel==='.cn-screen')return miniScreen;
      if(sel==='.cn-watch-comments:not([hidden])')return comments;
      if(sel==='.cn-thread')return thread;
      if(sel==='.cn-mini-controls')return {remove(){toolbar='';}};
    }
  };
  const library={inert:true};
  const host={
    scrollTop:0,focus(){},querySelectorAll:()=>[],querySelector(sel){
      if(sel==='.cn-library')return library;
      if(sel.startsWith('.cn-cinema'))return cinema;
      return null;
    }
  };
  const frames=[];
  const api=vm.runInNewContext(src.replace(/\}\)\(\);\s*$/, `
    return (mainNode,video,frame,player)=>{
      data={videos:[video]};view={page:'play',id:video.id};
      main=mainNode;dialog={dataset:{},classList:{add(){},remove(){}},setAttribute(){}};
      stack=[{page:'clip'}];
      const original=clipSession={frame,player,homeList:{source:data,root:main.querySelector('.cn-library')}};
      return {dockVideo,undockVideo,original,current:()=>clipSession,bindWideSwipe,discussionVideo,
        settled:()=>{foldDepth=null;},
        openPanel:()=>{view.shortOpen=true;history.pushState({cn:2,shortPanel:true},'');}};
    };
  })();`),{window:events,document:events,clearTimeout,setTimeout,history:miniHistory,
    requestAnimationFrame:fn=>frames.push(fn),cancelAnimationFrame(){}});
  const player={destroy(){destroyed++;}};
  const mini=api(host,other,node,player);
  const area={
    isConnected:true,clientWidth:390,clientHeight:219,scrollHeight:939,onscrollend:null,
    style:{removeProperty(key){delete this[key];}},
    closest:k=>k==='.cn-screen'?miniScreen:cinema,
    addEventListener(k,f){this[k]=f;},removeEventListener(k){delete this[k];}
  };
  const swipe=mini.bindWideSwipe(mini.original,area);
  mini.original.rebase=()=>swipe.reset(false);
  let expanded=0;
  mini.original.expand=()=>{expanded++;};
  for(let i=0;i<10;i++){
    mini.dockVideo();
    mini.settled();
    assert.ok(classes.has('cn-docked')&&toolbar&&!cinema.hidden&&!library.inert);
    assert.equal(mini.current(),mini.original);
    assert.equal(mini.current().mini.id,other.id);
    assert.equal(props.get('--mini-base'),'390px');
    assert.equal(Number(props.get('--mini-scale')),184/390);
    assert.equal(area.scrollTop,360);
    if(i===0){
      area.scrollTop+=12;area.scroll();area.scrollend();
      assert.ok(mini.original.mini);
      area.scrollTop-=43;area.scroll();area.scrollend();
      assert.ok(mini.original.mini,'짧게 아래로 당겨도 닫히지 않음');
      area.scrollTop+=35;area.scroll();
      assert.equal(mini.original.mini,null,'손을 떼기 전에 즉시 복귀');
      // 같은 손가락이 여러 프레임 동안 계속 올라가도 새 전체화면 입력이 아니다.
      while(frames.length)frames.shift()();
      area.scrollTop+=108;area.scroll();
      area.scrollTop+=158;area.scroll();
      assert.equal(expanded,0,'남은 관성으로 전체화면까지 이동하면 안 됨');
      area.scrollend();
      assert.equal(area.scrollTop,360);
      assert.equal(area.style.overflow,undefined);
    }else if(i===1){
      const target={closest:s=>s==='.cn-mini-title',setPointerCapture(){}};
      const pointer={target,isPrimary:true,button:0,pointerId:2,clientY:540,clientX:42};
      listeners.get('pointerdown')(pointer);
      listeners.get('pointermove')({...pointer,clientY:482});
      assert.equal(mini.original.mini,null);
      listeners.get('pointerup')(pointer);
    }else if(i===2){
      const target={closest:s=>s==='.cn-mini-title',setPointerCapture(){}};
      const pointer={target,isPrimary:true,button:0,pointerId:3,clientY:520,clientX:38};
      listeners.get('pointerdown')(pointer);
      listeners.get('pointerup')({...pointer,type:'pointerup',clientY:500});
      assert.equal(mini.original.mini,null,'coalesced pointer movement');
    }else mini.undockVideo();
    if(i<2){
      // 복귀 후 중립점으로 이동할 때 발생하는 이벤트와 새 손동작을 구별한다.
      area.scroll();area.scrollend();
      assert.equal(area.scrollTop,360);
      assert.equal(expanded,i,'한 번의 스와이프로 전체화면까지 진입');
      area.scrollTop+=92;area.scroll();area.scrollend();
      assert.equal(expanded,i+1,'복귀 직후 두 번째 스와이프 누락');
    }
    assert.equal(props.size,0);
    assert.ok(!classes.has('cn-docked')&&!toolbar&&library.inert);
    assert.equal(mini.current().frame,node);
    assert.equal(mini.current().player,player);
    assert.equal(destroyed,0);
  }
  mini.openPanel();
  area.scrollTop-=125;area.scroll();area.scrollend();
  assert.ok(classes.has('cn-docked'));
  assert.equal(collapsed,1);
  assert.equal(miniHistory.moves.at(-1),-2);
  assert.equal(mini.discussionVideo(),other.id);
  thread.scrollTop=0;
  mini.settled();
  mini.undockVideo();
  assert.equal(thread.scrollTop,435);
  assert.equal(miniHistory.state.shortPanel,true);
  assert.equal(mini.current().frame,node);
  assert.equal(destroyed,0);
  mini.dockVideo();
  assert.equal(miniHistory.moves.at(-1),-2);
  mini.settled();
  area.scrollTop-=132;area.scroll();area.scrollend();
  assert.equal(mini.current(),null,'아래로 내려 재생 종료');
  swipe.dispose();
  assert.equal(destroyed,1);
  assert.equal(node.isConnected,false);
  console.log('Fixed mini player passed: same visible frame, ten folds, close once.');
}
const wireGrip=vm.runInNewContext(src.replace(/\}\)\(\);\s*$/, 'return (p,s)=>{clipSession=s;bindCommentGrip(p,s)};})();'),{window:events,document:events});
const grip={setPointerCapture(){},setAttribute(k,v){this[k]=v;}};
const screen={offsetHeight:220,style:{removeProperty(){}}};
const commentHost={querySelector:()=>screen,classList:{contains:()=>false,toggle(){}},style:{removeProperty(){}}};
const panel={querySelector:()=>grip,closest:()=>commentHost};
for(const initial of [1,2]){
  const calls=[];
  wireGrip(panel,{player:{getPlayerState:()=>initial,pauseVideo:()=>calls.push('pause'),playVideo:()=>calls.push('play')}});
  const pull=(a,b)=>{
    grip.onpointerdown({isPrimary:true,clientY:a});
    grip.onpointermove({clientY:b});
    grip.onpointerup({clientY:b});
  };
  pull(233,110);assert.equal(grip['aria-expanded'],'true');assert.equal(screen.style.marginTop,'-220px');
  panel.collapseForMini();assert.equal(grip['aria-expanded'],'false');assert.equal(screen.style.marginTop,'0px');
  assert.deepEqual(calls,initial===1?['pause','play']:['pause']);
  pull(233,110);pull(10,122);assert.equal(grip['aria-expanded'],'false');
  panel.resetGrip();
}
console.log('Comment drag passed: expand, restore and preserve paused playback.');
