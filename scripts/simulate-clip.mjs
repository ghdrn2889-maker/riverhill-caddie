// Offline mobile playback simulator. NODE_PATH may point to an existing Playwright install.
// node scripts/simulate-clip.mjs --seed=42 --runs=4 --out=report.json [--ref=16358c5] [--case=deep]
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const {chromium}=createRequire(import.meta.url)('playwright');
const opt=(name,d)=>process.argv.find(x=>x.startsWith('--'+name+'='))?.split('=').slice(1).join('=')??d;
const ref=opt('ref',''),seed=Number(opt('seed',3741)),runs=Number(opt('runs',2)),only=opt('case','');
const start=Number(opt('index',0)),artifacts=opt('artifacts','');
if(![start,seed,runs].every(Number.isSafeInteger)||start<0||runs<1)throw Error('Invalid index, seed or runs');
if(artifacts)mkdirSync(artifacts,{recursive:true});
if(ref&&!/^[a-f0-9]{7,40}$/i.test(ref))throw Error('Use a commit hash');
const root=fileURLToPath(new URL('..',import.meta.url));
const asset=file=>ref?execFileSync('git',['show',ref+':public/'+file],{cwd:root,encoding:'utf8'}):readFileSync(root+'/public/'+file,'utf8');
const js=asset('news.js'),css=asset('news.css');
const videos=Array.from({length:500},(_,i)=>({id:'v'+String(i).padStart(10,'0'),by:'QA '+i%12,channel:'UC'+String(i%12).padStart(22,'0'),title:'테스트 영상 '+i,short:i%3===2,published:Date.now()-i*60000}));
const cases={
 shortLoop:'shorts loopCheck loopCheck shortDown loopCheck shortUp loopCheck back',
 shortTouch:'shorts quickSeek shortDown earlyLoop shortUp back',
 shortSeekActions:'shorts showSeek comments dismiss showSeek seekSheet back',
 shortSeek:'shorts '+Array(4).fill('comments checkReplies dismiss holdShort shortDown pendingSeek shortUp').join(' '),
 publicCounts:'first checkPrivate like checkPrivate comments checkReplies dismiss next checkPrivate next checkPrivate fold close shorts checkPrivate like checkPrivate comments checkReplies dismiss holdShort shortDown pendingSeek checkPrivate shortUp checkPrivate',
 likes:'first failLike like fold mine close likesList checkLike removeLike returnMine shorts like shortDown like back mine likesList checkShorts',
 likesPlay:'mine likesList playLikes endLike endLike endLike',
 myPage:'seedMine mine records checkRecords returnMine savedMine returnMine following home shorts shortDown back',
 myMini:'first fold mine checkBar following home open fold close',
 myReplay:'seedMine mine records first drag checkReturn close returnMine home',
 scrollTabs:'checkScroll first fold checkScroll open fold close',
 historyTabs:'seedMine mine records openSubs mine records home mine records shorts shortDown back returnMine',
 historyResume:'seedMine mine records replayPoint fold close',
 myRecord:'first watchLong fold mine checkNew close records removeNew',
 deep:'first fold deep fold open closeMini',
 drag:'first drag deep drag open drag close',
 saveScroll:'deep save fold open next drag',
 latest:'latest deep fold open drag',
 loading:'slow deep next prev wait fold open',
 search:'first fold search result fold open fold',
 channel:'deep channel result fold open',
 saveFromMini:'first fold deep fold saveHome open next fold',
 miniSearch:'first fold search open fold back',
 comments:'first comments grip fold open dismiss next',
 busy:'deep comments sort fold open dismiss recommend',
 earlyComments:'slow first comments grip wait fold open dismiss',
 fast:'first burst comments fastOpen dismiss',
 suspend:'deep suspend fold open suspend recommend',
 cancel:'first partial suspend drag open',
 shorts:'first fold shorts shortDown shortUp list pick back',
 watchShort:'first recommendShort shortDown back fold',
 restricted:'first error retry',
 blocked:'first blocked retry',
 ignored:'first ignore waitLong retry',
 retiring:'first next fold deep comments sort dismiss fold close',
 deepClose:'first fold deep fold close first',
 rotate:'deep wide shrink drag open wide shrink next',
 centerWide:'first wide centerVideo shrink fold open wide centerVideo pullDown',
 updateWide:'first checkUpdate wide checkUpdate shrink fold checkUpdate open checkUpdate',
 rotateMini:'deep fold landscape portrait open',
 resumeTurn:'first fold landscape portrait open suspend wide shrink fold open wide shrink',
 swipeReturn:'first wide pullDown fold open wide pullDown',
 rotateBurst:'deep fold landscape portrait open fold landscape portrait open drag close',
 swipeClose:'first drag miniNudge miniDrop first fold titleDrop',
 dismissComments:'deep comments drag miniDrop first drag open',
 flickBack:'first drag miniLift wide shrink drag miniLift next drag close',
 phoneBack:'deep comments back phoneDock miniLift phoneDock miniDrop first drag open',
 dropSwitch:'first drag miniDrop deep drag miniLift drag miniDrop first drag close',
 backSwitch:'first phoneDock miniDrop deep phoneDock open drag titleDrop',
 systemBack:'first exitRoot open fold miniDrop deep drag open',
 liftTail:'first drag longLift drag longLift wide pullDown drag close',
 cancelDrop:'first fold abortDrop open fold titleDrop',
 reducedDrop:'first reduce drag miniDrop first fold miniLift drag titleDrop',
 fastMini:'first rushSwitch drag deep rushOpen closeMini',
 commentsRotate:'first comments grip landscape portrait fold open dismiss',
 commentsBack:'deep comments grip dismiss next',
 shelf:'shorts shortRace',
 shortFit:'shorts shortLayout shortDown shortUp comments grip grip dismiss list pick',
 shortSearch:'shorts shortDown reelFind reelBack shortUp shortDown reelFind reelBack shortDown',
 plazaSearch:'plazaShort shortDown reelFind reelResult back reelBack shortUp',
 recommendSearch:'first recommendShort reelFind reelBack shortDown shortUp',
 shortInfoFit:'shorts seekScreens shortDown shortUp',
 shortControls:'shorts shortDown shortUp comments dismiss shortDown shortUp back',
 shortMomentum:'shorts residualScroll shortDown shortUp shortUp firstEdge',
 shortPlaza:'plazaShort shortDown shortUp shortDown shortUp',
 shortFromWide:'first recommendShort shortDown shortUp shortDown shortUp',
 shortResume:'shorts firstEdge shortDown shortDown back resumeShort firstEdge shortDown shortUp firstEdge',
 shortReturnOrder:'shorts shortDown shortDown back resumeShort shortDown shortUp back',
 shortNewEntry:'shorts shortDown back thumbnail firstEdge shortDown shortUp firstEdge back resumeShort',
 shortFilm:'plazaShort list filmBrowse pick shortDown shortUp list back comments dismiss shortDown shortUp',
 shortResumeError:'shorts shortError back resumeShort firstEdge',
 shortFail:'shorts shortError retry',
 returnTab:'latest deep fold first drag',
 history:'first fold search back open fold close',
 failedComments:'first failComments comments retryComments dismiss next',
 recoverControls:'first blocked fold open retry',
 filter:'following first save fold open drag',
 shortWatch:'first recommendShort comments sort dismiss shortDown back',
 returnHome:'first fold deep back first drag',
 drop:'deep next drag deep next drag open next',
};
// Deterministic combinations. Each chunk finishes back at the wide player.
function mix(index){
 let n=seed+index;
 const chunks=['next prev','recommend','drag open','comments sort dismiss','comments grip fold open dismiss','save fold open','suspend','burst','fold deep','fold first','comments fastOpen dismiss','fold close first'];
 return ['first',...Array.from({length:10},()=>chunks[(n=Math.imul(n,1664525)+1013904223>>>0)%chunks.length]),'drag close'].join(' ');
}
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||undefined});
const results=[];
async function run(name,script,index){
 const width=[360,390,320,430][index%4],installed=index%2===0;
 const p=await browser.newPage({viewport:{width,height:800},isMobile:true,hasTouch:true,userAgent:'Android Chrome',locale:'ko-KR',serviceWorkers:'block'});
 p.setDefaultTimeout(4000);
 const errors=[],steps=[];let failComments=false;
 let likes=name==='likesPlay'?[0,1,2,3].map(i=>videos[i].id):[],failLike=false;
 const publicVideos=new Map();
 p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',async route=>{
   const u=new URL(route.request().url());
   if(u.hostname!=='localhost')return route.fulfill({status:200,contentType:'text/html',body:'<body></body>'});
   if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width"><main><button id="view-today">광장</button></main>'});
   if(u.pathname==='/api/news')return route.fulfill({json:{ok:true,posts:[],videos,clipLikes:likes,clipFollowing:[videos[0].channel]}});
   if(u.pathname==='/api/news/clip-like'){
     if(failLike){failLike=false;return route.fulfill({status:503,json:{ok:false}})}
     const {id,like}=route.request().postDataJSON();
     likes=likes.filter(x=>x!==id);if(like)likes.unshift(id);
     return route.fulfill({json:{ok:true,likes}});
   }
   const id=u.pathname.split('/').at(-1);
   if((name==='publicCounts'||name==='shortSeek')&&u.pathname.includes('comments')){
     if(u.searchParams.has('counts')){
       if(!publicVideos.has(id))publicVideos.set(id,[12345,0,undefined][publicVideos.size%3]);
       const value=publicVideos.get(id);
       return route.fulfill({json:{ok:true,counts:{[id]:2},details:{[id]:{views:34567,likes:value}}}});
     }
     const reply=u.searchParams.has('cursor');
     return route.fulfill({json:{ok:true,items:[{id:reply?'reply':'top',author:'QA',date:new Date().toISOString(),
       text:'내용 '+id,likes:reply?0:1234,count:reply?0:1,replies:reply?'':'cursor'}]}});
   }
   if(failComments&&u.pathname.includes('comments')&&!u.search){failComments=false;return route.fulfill({json:{ok:false}})}
   if(u.pathname.includes('comments'))await new Promise(f=>setTimeout(f,u.search?25:180));
   return route.fulfill({json:{ok:true,items:[{id:'QA',text:'내용 '+id,author:'QA',date:new Date().toISOString(),likes:2}],following:[]}}).catch(()=>{});
 });
 const sleep=t=>p.waitForTimeout(t);
 const tap=sel=>p.locator(sel.startsWith('.')?sel:'[data-cn="'+sel+'"]').first().tap();
 const read=()=>p.evaluate(()=>window.snap());
 let lastScroll=0,fromFilter='',wanted,former;
 const card=async n=>{
   const el=p.locator('.cn-library [aria-label^="동영상 재생"]').nth(n);
   await el.evaluate(e=>e.scrollIntoView({block:'center'}));await sleep(80);
   // Playwright may recenter the card before a tap. Capture the actual position at selection.
   await el.evaluate(e=>e.addEventListener('click',()=>{
     window.lab.selectionY=e.closest('main').scrollTop;
   },{once:true}));
   fromFilter=(await read()).tab;
   wanted=(await el.getAttribute('data-cn')).split(':')[1];
   await el.tap();
   lastScroll=await p.evaluate(()=>window.lab.selectionY);
   if(n>0&&!(lastScroll>0))throw Error('Deep selection did not scroll');
 };
 const pan=delta=>p.locator('.cn-pan').evaluate((el,d)=>{el.scrollTop+=d},delta);
 const fault=async f=>{await p.evaluate(f=>window.lab.fault=f,f);await tap('nextClip')};
 // A touch must travel through the embedded frame and scroll the parent on its own.
 let input;
 const swipeShort=async direction=>{
   input??=await p.context().newCDPSession(p);
   wanted=await p.evaluate(direction=>window.adjacent(direction),direction);
   const frame=await p.locator('.cn-player iframe').boundingBox();
   const x=frame.x+frame.width/2;
   const dispatch=(type,y)=>input.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
   const from=frame.y+frame.height/2+direction*72;
   await dispatch('touchStart',from);
   for(let i=1;i<=8;i++){
     await sleep(18);
     await dispatch('touchMove',from-direction*i*18);
   }
   await dispatch('touchEnd');
 };
 const actions={
 seedMine:()=>p.evaluate(()=>{
   meState.profile={boardName:'김캐디'};
   const now=Date.now();
   localStorage.setItem('caddie.clips.v1.1',JSON.stringify({progress:{v0000000000:[37,300]},played:[[0,0],[2,1],[3,29],[4,3]].map(([n,days])=>['v'+String(n).padStart(10,'0'),now-days*86400000])}));
   window.reloadMemory();
 }),
 mine:()=>tap('libraryTab:my'),home:()=>tap('libraryTab:home'),
 checkPrivate:async()=>{
   const {short,id}=await read();
   if(short){
     if(await p.locator('.cn-reel-seek').count())throw Error('seek on watch screen');
     if(publicVideos.has(id)||await p.locator('.cn-count,.cn-total').count())throw Error('short counters');
   }else await p.waitForFunction(()=>document.querySelector('.cn-count')?.textContent==='2');
   if(await p.locator('[data-yt-likes],.cn-yt-like-count,[aria-label*="YouTube 좋아요"]').count()||
      await p.locator('.cn-like').textContent()!=='')throw Error('visible public likes');
   if(artifacts)await p.screenshot({path:join(artifacts,index+'-'+(short?'short':'wide')+'.png')});
 },
 checkReplies:async()=>{
   const {id,short}=await read();
   await tap('ytReplies');
   await p.waitForSelector('.cn-replies .cn-comment');
   if(await p.locator('.cn-likes,.cn-total').count()||/1,234/.test(await p.locator('.cn-thread').innerText()))throw Error('discussion counters');
   if(short&&/\d/.test(await p.locator('[data-cn=ytReplies]').textContent()))throw Error('short reply total');
   if((await read()).id!==id)throw Error('reply opened for a different video');
   if(artifacts)await p.screenshot({path:join(artifacts,index+'-comments.png')});
 },
 holdShort:()=>p.evaluate(()=>window.lab.fault='hold'),
 pendingSeek:async()=>{
   const frame=p.locator('.cn-player iframe'),seek=p.locator('.cn-reel-seek');
   const before=await frame.boundingBox();
   if((await read()).state!==3||await seek.count())throw Error('seek during buffering');
   if(artifacts)await p.screenshot({path:join(artifacts,index+'-loading.png')});
   await p.evaluate(()=>window.lab.resume());
   await sleep(650);
   if(await seek.count())throw Error('seek after autoplay');
   if(JSON.stringify(before)!==JSON.stringify(await frame.boundingBox()))throw Error('player jumped');
   await actions.seekSheet();
 },
 seekScreens:async()=>{
   for(const [w,h] of [[320,568],[360,640],[800,360],[width,800]]){
     await p.setViewportSize({width:w,height:h});
     await sleep(200);
     await actions.seekSheet();
   }
 },
 seekSheet:async()=>{
   const id=(await read()).id;
   const seek=p.locator('.cn-short-notes .cn-reel-seek:enabled');
   await tap('.cn-short-meta');
   await seek.waitFor();
   if(artifacts)await p.screenshot({path:join(artifacts,index+'-seek.png')});
   const size=await seek.boundingBox();
   if(size.width<100||size.height<40)throw Error('seek too small');
   await p.evaluate(()=>window.lab.seeked=null);
   const fraction=Number(await seek.inputValue())>500 ? .35 : .65;
   await seek.tap({position:{x:size.width*fraction,y:size.height/2}});
   await p.waitForFunction(target=>Math.abs(window.lab.seeked-target)<12,300*fraction);
   await tap('.cn-short-head [data-cn=back]');
   await seek.waitFor({state:'detached'});
   if((await read()).id!==id||await p.locator('.cn-reel-seek').count())throw Error('seek left open or changed clip');
   if(await p.locator('.cn-clip-bar [data-cn=shortInfo]').count())throw Error('old overflow menu');
 },
 like:async()=>{
   const before=await read();
   await tap('.cn-like');await sleep(100);
   if(likes[0]!==before.id||await p.locator('.cn-like').getAttribute('aria-pressed')!=='true'||(await read()).actual!==before.actual)throw Error('like changed playback or missing');
 },
 failLike:async()=>{
   failLike=true;await tap('.cn-like');await sleep(100);
   if(failLike||likes.length||await p.locator('.cn-like').getAttribute('aria-pressed')!=='false')throw Error('failed like not reverted');
 },
 likesList:()=>tap('watchLikes'),playLikes:()=>tap('playLikes'),
 earlyLoop:async()=>{
   const id=(await read()).id;
   await p.evaluate(()=>window.earlyLoop());
   if((await read()).id!==id||await p.locator('.cn-quick-seek').count())throw Error('loop changed UI');
 },
 showSeek:async()=>{
   await p.evaluate(()=>window.toggleQA());
   await p.waitForSelector('.cn-quick-seek input:enabled');
 },
 quickSeek:async()=>{
   const frame=p.locator('.cn-player iframe'),seek=p.locator('.cn-quick-seek input');
   const controls=()=>p.locator('.cn-caption .cn-short-meta,.cn-reel-actions button,.cn-reel-by').evaluateAll(nodes=>nodes.map(node=>{
     const r=node.getBoundingClientRect();
     if(!node.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)))
       throw Error('unavailable below seek: '+(node.dataset.cn||node.className));
     return r.toJSON();
   }));
   if(await seek.count())throw Error('seek at autoplay');
   for(const [w,h] of [[320,568],[360,640],[800,360],[width,800]]){
     await p.setViewportSize({width:w,height:h});
     await sleep(250);
     const before=await frame.boundingBox(),positions=await controls();
     await actions.showSeek();
     await sleep(200);
     const box=await seek.boundingBox();
     if(!await seek.evaluate(el=>{
       const s=getComputedStyle(el);
       return s.borderRadius==='0px'&&s.backgroundSize==='100% 2px'&&s.backgroundPosition==='0% 0%';
     }))throw Error('seek line inset or rounded');
     if(Math.abs(box.width-before.width)>1||Math.abs(box.x-before.x)>1||box.height<14||box.height>24||box.y+box.height>h+1||
        Math.abs(box.y-before.y-before.height)>1||
        positions.some(r=>r.bottom>box.y&&r.top<box.y+box.height&&r.right>box.x&&r.left<box.x+box.width)||
        JSON.stringify(positions)!==JSON.stringify(await controls())||
        JSON.stringify(before)!==JSON.stringify(await frame.boundingBox()))throw Error('seek layout '+JSON.stringify({w,h,before,box}));
     await p.evaluate(()=>window.lab.seeked=null);
     const clocks=p.locator('.cn-quick-seek span:visible');
     if(await clocks.count())throw Error('timestamps on idle seek bar');
     input??=await p.context().newCDPSession(p);
     const finger=(type,x)=>input.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:
       [{x:box.x+x*box.width,y:box.y+box.height/2}]});
     await finger('touchStart',.2);
     await sleep(60);
     if(await clocks.count())throw Error('timestamps before drag');
     await finger('touchMove',.45);
     await finger('touchMove',.7);
     await sleep(280);
     if(await clocks.count()!==2||!/^3:[23]\d$/.test(await clocks.first().textContent()))throw Error('missing drag time');
     if(artifacts)await p.screenshot({path:join(artifacts,index+'-drag-'+w+'.png')});
     await finger('touchEnd');
     if(await clocks.count())throw Error('timestamps after drag');
     await p.waitForFunction(()=>Math.abs(window.lab.seeked-210)<12);
     if((await read()).state!==2)throw Error('seek resumed paused short');
     await p.evaluate(()=>window.toggleQA());
     if(artifacts)await p.screenshot({path:join(artifacts,index+'-quick-'+w+'.png')});
   }
   await seek.waitFor({state:'detached',timeout:5200});
 },
 loopCheck:async()=>{
   const before=await read();
   if(!before.short||before.state!==1)throw Error('short not playing');
   await p.evaluate(()=>window.checkLoop());
   const after=await read();
   if(after.id!==before.id||after.actual!==before.id||after.state!==1)throw Error('wrong replay');
 },
 endLike:async()=>{
   wanted=likes[likes.indexOf((await read()).id)+1];
   await p.evaluate(()=>window.endLike());
   await p.waitForFunction(id=>window.snap().actual===id,wanted);
 },
 checkLike:async()=>{
   if(await p.locator('.cn-liked .cn-history-card').count()!==1)throw Error('missing liked video');
 },
 removeLike:async()=>{
   await tap('.cn-history-card .cn-card-more');await tap('clipLike:'+likes[0]);
   await p.waitForSelector('.cn-liked .cn-video-empty');
   if(likes.length)throw Error('failed to remove');
 },
 checkShorts:async()=>{
   await tap('watchFilter:short');await sleep(150);
   const ids=await p.locator('.cn-liked .cn-open-video').evaluateAll(nodes=>nodes.map(b=>b.dataset.cn.split(':')[1]));
   if(ids.length!==2||ids.join()!==likes.join())throw Error('shorts order');
   await tap('watchFilter:wide');await p.waitForSelector('.cn-liked .cn-video-empty');
 },
 openSubs:async()=>{await tap('libraryTab:following');await p.waitForSelector('.cn-channel-shelf')},
 replayPoint:async()=>{
   await tap('.cn-history-wide .cn-open-video');
   if(new URL(await p.locator('.cn-screen iframe').getAttribute('src')).searchParams.get('start')!=='37')throw Error('history start lost');
 },
 checkScroll:async()=>{
   const feed=p.locator('#cn-page main'),bar=p.locator('.cn-clip-nav');
   const move=async y=>{await feed.evaluate((el,y)=>el.scrollTop=y,y);await sleep(320)};
   await move(290);
   if((await bar.boundingBox()).y<800)throw Error('tabs still visible');
   await move(287);
   if((await bar.boundingBox()).y<800)throw Error('tabs jitter');
   await move(275);
   if((await bar.boundingBox()).y>745)throw Error('tabs not revealed');
   await move(0);
 },
 records:()=>tap('.cn-my-rail [data-cn=watchHistory]'),savedMine:()=>tap('.cn-my-rail [data-cn=watchSaved]'),
 returnMine:async()=>{await tap('.cn-library-bar [data-cn=back]');await p.waitForSelector('.cn-my-profile')},
 checkBar:async()=>{
   const nav=await p.locator('.cn-clip-nav').boundingBox(),mini=await p.locator('.cn-docked').boundingBox();
   if(mini.y+mini.height>nav.y||nav.y+nav.height>801)throw Error('mini/nav overlap');
 },
 checkRecords:async()=>{
   const ids=()=>p.locator('.cn-history-card .cn-open-video').evaluateAll(els=>els.map(e=>Number(e.dataset.cn.split(':v')[1])).join(','));
   if(await ids()!=='0,2,4'||await p.locator('.cn-day').count()!==3)throw Error('history order, grouping or expiry');
   await tap('watchFilter:short');
   if(await ids()!=='2')throw Error('short filter');
   await tap('watchFilter:wide');
   await p.locator('.cn-find-video input').fill('QA 4');
   if(await ids()!=='4')throw Error('search by channel');
   await tap('libraryClear');
   if(await ids()!=='0,4')throw Error('reset search');
   await tap('watchOptions');await tap('.cn-history-options [data-cn=watchPause]');
   if(!await p.evaluate(()=>JSON.parse(localStorage.getItem('caddie.clips.v1.1')).paused))throw Error('pause');
   await tap('watchOptions');await tap('.cn-history-options [data-cn=watchPause]');
   await tap('watchFilter:all');
   await tap('.cn-history-card .cn-card-more');await tap('watchRemove:v0000000000');
   if(await ids()!=='2,4')throw Error('remove');
   await tap('undoClip');
   if(await ids()!=='0,2,4')throw Error('undo');
   await tap('watchOptions');p.once('dialog',d=>d.accept());await tap('watchClear');
   if(await ids()!=='')throw Error('clear');
 },
 watchLong:()=>sleep(9300),
 checkReturn:()=>p.waitForSelector('.cn-history-search'),
 checkNew:async()=>{
   if(await p.locator('.cn-my-rail .cn-open-video').first().getAttribute('data-cn')!=='play:'+former.id)throw Error('real watch not recorded');
 },
 removeNew:async()=>{
   await tap('.cn-history-card .cn-card-more');await tap('.cn-card-menu [data-cn^="watchRemove:"]');
   if(await p.locator('.cn-history-card').count())throw Error('remaining records');
 },
 firstEdge:async()=>{await swipeShort(-1);wanted=former.id;await sleep(320)},
 resumeShort:async()=>{
   wanted=steps.slice(0,-1).reverse().find(s=>s.snapshot.short&&s.snapshot.state===1&&!s.snapshot.blocked).snapshot.id;
   await p.evaluate(()=>window.reloadMemory());
   if(name==='shortReturnOrder')await p.evaluate(()=>window.markFrontSeen());
   await tap('libraryTab:short');
   if(name==='shortReturnOrder')await p.waitForFunction(()=>window.adjacent(1)===window.expectedFresh);
 },
 thumbnail:async()=>{
   const el=p.locator('.cn-library .cn-video-short .cn-open-video').nth(3);
   wanted=(await el.getAttribute('data-cn')).split(':')[1];await el.tap();
 },
 plazaShort:async()=>{await p.evaluate(()=>window.goPlaza());await tap('.cn-strip .cn-tile.portrait')},
 shortLayout:async()=>{
  for(const [w,h] of [[320,568],[320,690],[360,640],[360,696],[360,720],[360,800],[390,844],[412,915],[430,932],[800,360],[640,320],[width,800]]){
   await p.setViewportSize({width:w,height:h});
   await p.evaluate(async()=>{
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    const root=document.querySelector('.cn-player'),frame=root.querySelector('iframe').getBoundingClientRect();
    if(frame.width<200||frame.height<200||frame.left<0||frame.bottom>innerHeight+1||frame.top<0)throw Error('short size '+innerWidth);
    if(innerWidth<=430&&Math.min(frame.width,frame.height*9/16)<innerWidth*.83)throw Error('short fit '+innerWidth);
    const buttons=[...root.querySelectorAll('button,input')].filter(b=>b.getClientRects().length);
    if(root.querySelector('[data-cn=shortPlayback]'))throw Error('extra playback button');
    if(innerWidth<innerHeight&&root.querySelector('.cn-reel-actions').getBoundingClientRect().top<frame.bottom-.5)throw Error('actions not at bottom');
    for(const key of ['back','shortList','shortAudio','librarySearch','shortInfo','ytComments','shortSave','shortShare']){
     if(!buttons.some(b=>b.dataset.cn===key))throw Error('missing '+key);
    }
    for(const b of buttons){
     const r=b.getBoundingClientRect();
     if(!b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))throw Error('blocked '+innerWidth+' '+(b.dataset.cn||b.className));
     if(r.left<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5||r.top<-.5||
       Math.min(frame.right,r.right)-Math.max(frame.left,r.left)>.5&&Math.min(frame.bottom,r.bottom)-Math.max(frame.top,r.top)>.5)
       throw Error('short control '+innerWidth+' '+(b.dataset.cn||b.className)+' '+JSON.stringify(r));
    }
   });
  }
 },
 following:()=>tap('libraryTab:following'),
 landscape:()=>p.setViewportSize({width:800,height:width}),portrait:()=>p.setViewportSize({width,height:800}),
 wide:async()=>{await tap('expandWide');await actions.landscape();await p.waitForSelector('.cn-expanded')},
 centerVideo:async()=>{
   // Simulate a cutout on either side of Android's landscape viewport.
   const offsets=[];
   try{
     for(const [w,h,left,right] of [[1280,549,58,0],[853,366,39,0],[853,366,0,39],[800,360,0,0],[640,360,0,0]]){
       await p.setViewportSize({width:w,height:h});
       const sheet=await p.addStyleTag({content:css.replaceAll('env(safe-area-inset-left)',left+'px').replaceAll('env(safe-area-inset-right)',right+'px')});
       const result=await p.evaluate(()=>{
         const rect=s=>document.querySelector('.cn-expanded '+s).getBoundingClientRect();
         const frame=rect('iframe'),exit=rect('.cn-shrink');
         return {offset:(frame.left+frame.right-innerWidth)/2,overlap:frame.right-exit.left,
           height:frame.height,width:frame.width,right:exit.right,left:frame.left};
       });
       await sheet.evaluate(el=>el.remove());
       offsets.push(result.offset);
       if(result.overlap>.5||result.left<left-.5||result.right>w-right+.5||result.height<h-1||result.width<Math.min(h*16/9,w-2*Math.max(44+right,left))-1)
         throw Error('wide bounds '+JSON.stringify(result));
     }
   }finally{await actions.landscape()}
   if(offsets.some(n=>Math.abs(n)>.5))throw Error('player center offsets '+offsets.join(','));
 },
 checkUpdate:async()=>{
   const shell=asset('app.js');
   const body=shell.slice(shell.indexOf('function noteServerBuild('),shell.indexOf('async function loadToday('));
   const reloaded=await p.evaluate(code=>{
     const run=new Function('document','location','sessionStorage',`
       const $=id=>document.getElementById(id),APP_BUILD='old',curView='today';
       let _lastTouch=Date.now()-125000,_newBuild='';
       ${code}
       noteServerBuild('new',false);noteServerBuild('new',true);`);
     const events=[];
     const probe=doc=>run(doc,{reload:()=>events.push('reload')},{getItem:()=>null,setItem:()=>events.push('marked')});
     probe(document);
     const player=events.splice(0);
     probe({hidden:false,body:document.body,activeElement:null,getElementById:()=>null});
     return {player,home:events};
   },body);
   if(reloaded.player.length||!reloaded.home.includes('reload'))throw Error('update during playback '+JSON.stringify(reloaded));
 },
 shrink:async()=>{await tap('shrinkWide');await actions.portrait();await p.waitForSelector('.cn-expanded',{state:'detached'})},
 pullDown:async()=>{
   await pan(-185);
   await actions.portrait();
   await p.waitForSelector('.cn-expanded',{state:'detached'});
   // Check every painted frame, not just the stable layout after FLIP completes.
   await p.evaluate(async()=>{
     const el=document.querySelector('.cn-cinema .cn-screen');
     const start=performance.now();
     do{
       const r=el.getBoundingClientRect();
       if(r.width>innerWidth+1||r.x<-1||r.right>innerWidth+1)throw Error('portrait overflow '+r.width+' / '+innerWidth);
       await new Promise(resolve=>requestAnimationFrame(resolve));
     }while(performance.now()-start<300);
   });
 },
 rushOpen:()=>p.evaluate(()=>{document.querySelector('[data-cn=miniDown]').click();document.querySelector('[data-cn=miniOpen]').click()}),
 rushSwitch:()=>p.evaluate(()=>{document.querySelector('[data-cn=miniDown]').click();document.querySelectorAll('.cn-library .cn-video-wide .cn-open-video')[1].click()}),
 shortRace:async()=>{await actions.shortDown();await sleep(38);await p.evaluate(()=>document.querySelector('[data-cn=ytComments]').click());await sleep(550)},
 shortError:async()=>{await p.evaluate(()=>window.lab.fault='error');await actions.shortDown();await sleep(350)},
 failComments:()=>{failComments=true},retryComments:()=>tap('.cn-thread [data-cn=ytMore]'),
 first:()=>card(0),deep:()=>card(8),latest:()=>tap('libraryTab:latest'),search:()=>tap('librarySearch'),
 result:async()=>{lastScroll=0;fromFilter='';const field=p.locator('.cn-find-video input');if(await field.count())await field.fill('테스트');
 await tap('.cn-library [aria-label^="동영상 재생"]')},
 channel:()=>tap('.cn-watch-by .cn-face'),
 next:()=>tap('nextClip'),prev:()=>tap('prevClip'),recommend:()=>tap('.cn-next-video .cn-up-next'),
 save:()=>tap('.cn-watch-actions .cn-mark'),saveHome:()=>p.locator('.cn-library .cn-video-wide .cn-mark').nth(8).tap(),
 comments:()=>tap('ytComments'),grip:()=>tap('.cn-grip'),sort:()=>tap('ytSort:time'),dismiss:()=>tap('.cn-comment-head [data-cn=back]'),
 fold:()=>tap('.cn-cinema [data-cn=miniDown]:visible'),drag:()=>pan(-125),partial:()=>pan(-22),
 reduce:()=>p.emulateMedia({reducedMotion:'reduce'}),
 miniDrop:()=>pan(-150),miniNudge:()=>pan(-28),miniLift:()=>pan(38),
 titleDrop:()=>p.locator('.cn-mini-title').evaluate(el=>{
   const fire=(type,y)=>el.dispatchEvent(new PointerEvent(type,{pointerId:6,isPrimary:true,clientX:200,clientY:y,bubbles:true}));
   el.setPointerCapture=()=>{};
   fire('pointerdown',610);fire('pointermove',652);fire('pointerup',686);
 }),
 abortDrop:()=>p.locator('.cn-mini-title').evaluate(el=>{
   el.setPointerCapture=()=>{};
   for(const [type,clientY] of [['pointerdown',610],['pointermove',682],['pointercancel',682]])
     el.dispatchEvent(new PointerEvent(type,{isPrimary:true,pointerId:7,clientX:185,clientY,bubbles:true}));
 }),
 open:()=>tap('miniOpen'),close:()=>tap('miniClose'),closeMini:async()=>{await tap('miniDown');await sleep(260);await tap('miniClose')},
 suspend:()=>p.evaluate(async()=>{window.dispatchEvent(new Event('pagehide'));if(document.fullscreenElement)await document.exitFullscreen();window.dispatchEvent(new Event('pageshow'))}),
 back:()=>p.goBack(),wait:()=>sleep(720),waitLong:()=>sleep(5300),
 phoneDock:async()=>{await p.goBack();await p.waitForSelector('.cn-docked')},
 exitRoot:async()=>{
   if(await p.evaluate(()=>!!document.fullscreenElement))await p.evaluate(()=>document.exitFullscreen());
   else await p.keyboard.press('Escape');
   await p.waitForSelector('.cn-docked');
 },
 longLift:async()=>{
   await p.locator('.cn-pan').evaluate(async el=>{
     const end=e=>e.stopImmediatePropagation();
     el.addEventListener('scrollend',end,true);
     try{
       for(const d of [38,24,37,40,56,67]){
         el.scrollTop+=d;
         // 느린 화면에서 첫 복귀 프레임과 나머지 스크롤 사이가 벌어지는 경우.
         await new Promise(r=>setTimeout(r,d===38?238:41));
       }
     }finally{el.removeEventListener('scrollend',end,true)}
     el.dispatchEvent(new Event('scrollend'));
   });
 },
 slow:()=>p.evaluate(()=>{window.lab.delay=540}),
 burst:()=>p.evaluate(()=>{for(const key of ['nextClip','nextClip','prevClip'])document.querySelector('[data-cn='+key+']').click()}),
 fastOpen:()=>p.evaluate(()=>{document.querySelector('.cn-comment-head [data-cn=miniDown]').click();document.querySelector('[data-cn=miniOpen]').click()}),
 shorts:()=>tap('libraryTab:short'),shortDown:()=>swipeShort(1),shortUp:()=>swipeShort(-1),
 reelFind:async()=>{
   await p.evaluate(()=>window.pinReel());
   await tap('.cn-clip-bar [data-cn=librarySearch]');
   const field=p.locator('.cn-find-video input');
   await field.waitFor();
   if(!await field.evaluate(el=>el===document.activeElement)||await p.locator('.cn-player iframe').count())throw Error('search entry');
   await field.fill('테스트');await field.press('Enter');
   await p.locator('.cn-library .cn-video-card').first().waitFor();
 },
 reelResult:async()=>{
   const el=p.locator('.cn-library [aria-label^="쇼츠 재생"]').nth(2);
   wanted=(await el.getAttribute('data-cn')).split(':')[1];await el.tap();
 },
 reelBack:async()=>{
   wanted=await p.evaluate(()=>window.pin.id);
   await p.goBack();
   await p.waitForFunction(()=>window.snap().ready&&window.snap().actual===window.pin.id);
   await p.evaluate(()=>{
     const f=document.querySelector('.cn-player iframe');
     if(new URL(f.src).searchParams.get('start')!=='12'||Math.abs(lab.seeked-12.5)>.5||
       adjacent(1)!==pin.next||adjacent(-1)!==pin.prev||snap().depth!==pin.depth)throw Error('lost short position or queue');
   });
 },
 residualScroll:async()=>{
   wanted=await p.evaluate(()=>{
     const rail=document.querySelector('.cn-reels');
     const next=window.adjacent(1);
     window.lab.requests=[];
     // 같은 전환이 끝나기 전에 스크롤 종료와 관성 이동이 연달아 전달되는 경우.
     for(const offset of [55,18]){
       rail.scrollTop=rail.clientHeight+offset;
       rail.dispatchEvent(new Event('scroll'));
       rail.dispatchEvent(new Event('scrollend'));
     }
     return next;
   });
   await p.waitForFunction(id=>window.snap().id===id,wanted);
   const loads=await p.evaluate(()=>window.lab.requests);
   if(loads.length!==1||loads[0]!==wanted)throw Error('unexpected player requests '+loads);
 },
 recommendShort:()=>tap('.cn-suggestions .cn-video-short .cn-open-video'),
 list:()=>tap('shortList'),pick:()=>p.locator('.cn-short-row').nth(3).tap(),
 filmBrowse:async()=>{
   const items=p.locator('.cn-short-results'),cards=items.locator('.cn-short-row');
   const current=await read();
   const title=await cards.nth(1).locator('b').innerText();
   const endTitle=await p.evaluate(()=>document.querySelector('.cn-neighbor:last-child img')?.src);
   await items.evaluate(el=>el.scrollLeft=el.scrollWidth);
   await cards.nth(21).waitFor({state:'attached'});
   const controls=await p.locator('.cn-short-filter button').evaluateAll(all=>all.map(b=>b.dataset.cn));
   if(controls.join(',')!=='shortSaved,back'||await p.locator('.cn-short-sheet input').count())throw Error('film header');
   await tap('.cn-film-grip');
   if(!await p.locator('.cn-film-grid').count()||await items.evaluate(e=>e.scrollTop<=0))throw Error('film anchor lost');
   await tap('.cn-film-grip');
   await items.evaluate(el=>el.scrollLeft=0);
   await p.locator('.cn-film-mark').nth(1).tap();await tap('shortSaved');
   if(await cards.count()!==1||await cards.first().locator('b').innerText()!==title)throw Error('saved filter');
   const savedButton=p.locator('[data-cn=shortSaved]');
   const before=(await savedButton.boundingBox()).y;
   await tap('.cn-film-mark');
   if(await cards.count())throw Error('removed bookmark');
   if(Math.abs((await savedButton.boundingBox()).y-before)>1)throw Error('empty list moved header');
   await tap('shortSaved');
   if(await cards.count()<2||await p.locator('.cn-short-filter strong').innerText()!=='쇼츠 목록')throw Error('return to all shorts');
   if((await read()).id!==current.id||endTitle!==await p.evaluate(()=>document.querySelector('.cn-neighbor:last-child img')?.src))throw Error('queue changed');
 },
 error:()=>fault('error'),blocked:()=>fault('blocked'),ignore:()=>fault('ignore'),retry:()=>tap('retryClip')
 };
 try{
 await p.goto('http://localhost/');await p.addStyleTag({content:css});
 await p.evaluate(({installed,seed})=>{
   const media=window.matchMedia.bind(window);
   window.matchMedia=q=>q==='(display-mode: standalone)'?{matches:installed}:media(q);
   Object.defineProperties(screen.orientation,{type:{get:()=>innerWidth>innerHeight?'landscape-primary':'portrait-primary'},lock:{value:async()=>{}},unlock:{value:()=>{}}});
   window.meState={authed:true,user:{id:1}};
   let state=seed;Math.random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
   const lab=window.lab={delay:20,fault:null,live:0};
   window.YT={Player:class{
    constructor(frame,{events}){
      this.ev=events;this.state=-1;this.id=frame.src.split('/embed/')[1].slice(0,11);this.request=0;lab.live++;
      setTimeout(()=>{events.onReady();this.playVideo()},lab.delay);
    }
    getPlayerState(){return this.state}
    getVideoData(){return {video_id:this.id}}
    getDuration(){return 300}
    seekTo(at){lab.seeked=at;this.started=performance.now()-1000*at}
    getCurrentTime(){return this.state===1?(performance.now()-this.started)/1000:0}
    set(data){this.state=data;this.ev.onStateChange?.({data,target:this})}
    playVideo(){this.started=performance.now();this.set(1)}
    pauseVideo(){this.set(2)}
    loadVideoById(id){
      lab.requests?.push(id);
      const f=lab.fault;lab.fault=null;
      if(f==='ignore')return;
      const seq=++this.request;this.id=id;this.set(3);
      if(f==='hold'){lab.resume=()=>{if(seq===this.request)this.playVideo()};return}
      setTimeout(()=>{if(seq!==this.request)return;
        if(f==='blocked'){this.set(2);this.ev.onAutoplayBlocked?.({target:this});return}
        if(f==='error'){this.set(-1);this.ev.onError?.({data:150,target:this});return}
        this.playVideo();
      },45);
    }
    destroy(){lab.live--}
   }};
 },{installed,seed:seed+index});
 await p.addScriptTag({content:js.slice(0,js.lastIndexOf('})();'))+`
 window.snap=()=>{
 const q=x=>main.querySelector(x),s=clipSession,player=s?.player,lib=q('.cn-library'),screen=q('.cn-screen'),rect=screen?.getBoundingClientRect();
 const panel=q('.cn-watch-comments:not([hidden]),.cn-short-sheet:not([hidden])');
 return {page:view.page,tab:view.filter||'home',id:s?.mini?.id||view.id,actual:player?.getVideoData().video_id,state:player?.getPlayerState(),live:lab.live,
 frames:main.querySelectorAll('iframe').length,mini:!!s?.mini,inert:!!lib?.inert,scroll:main.scrollTop,top:Math.round(rect?.top),
 fold:!!q('.cn-folding'),reading:!!q('.cn-reading'),panel:!!panel,open:!!(s?.mini||view).shortOpen,ready:!!s?.ready,
 wide:!!s?.isWide?.(),depth:history.state?.cn,expected:stack.length+1,blocked:!!q('[data-cn=retryClip]'),title:q('.cn-watch-title h2')?.textContent,short:!!q('.cn-player')};
 };window.reloadMemory=openClipMemory;window.endLike=()=>clipSession.player.set(0);
 window.pinReel=()=>{
   window.pin={id:view.id,prev:window.adjacent(-1),next:window.adjacent(1),depth:history.state.cn};
   clipSession.player.seekTo(12.5);lab.seeked=null;
 };
 window.toggleQA=()=>clipSession.player.set(clipSession.player.state===1?2:1);
 window.markFrontSeen=()=>{
   const reels=clips().filter(v=>v.short);
   clipMemory.played.set(reels[0].id,Date.now());
   window.expectedFresh=reels[1].id;
 };
 window.earlyLoop=()=>{
   const player=clipSession.player;
   lab.seeked=null;
   player.started=performance.now()-299980;
   clipSession.syncShort();
   if(lab.seeked!==0||player.state!==1)throw Error('missed loop before end');
 };
 window.checkLoop=()=>{
   const player=clipSession.player,frame=clipSession.frame;
   lab.seeked=null;
   player.pauseVideo();
   if(player.state!==2||lab.seeked!==null)throw Error('pause restarted');
   player.playVideo();
   const reels=releaseReels;
   try{
     releaseReels={pending:()=>true};
     player.set(0);
     if(player.state!==0||lab.seeked!==null)throw Error('restarted during swipe');
   }finally{releaseReels=reels}
   player.playVideo();
   player.set(0);
   if(lab.seeked!==0||player.state!==1||clipSession.frame!==frame||clipSession.player!==player)
     throw Error('did not rewind in place');
 };
 window.adjacent=direction=>{const {list,i}=queue(view.id,true);return list[(i+direction+list.length)%list.length].id};
 window.newsOpen();window.loaded=()=>!!data?.videos;window.goClips=()=>navigate('clip');window.goPlaza=()=>navigate('edition');})();`});
 await p.waitForSelector('#cn-page[open]');await p.waitForFunction(()=>loaded());await p.evaluate(()=>goClips());
 for(const op of script.split(' ')){
   const step={op};steps.push(step);wanted=null;
   await actions[op]();
   // 기존 가로 영상 댓글의 margin-top 복귀 시간은 230ms다. 중간 프레임을 최종 위치로 검사하지 않는다.
   if(op==='dismiss')await p.waitForFunction(()=>!document.querySelector('.cn-reading')&&
      Math.abs(document.querySelector('.cn-cinema .cn-screen')?.getBoundingClientRect().top||0)<5,null,{timeout:1100});
   if(op==='drag'||op==='fold')await p.waitForSelector('.cn-docked',{timeout:1800});
   if(op==='fold')await p.waitForFunction(()=>window.snap().top>350,null,{timeout:1200});
   if(op==='back'&&former?.page==='play'&&!former.short&&!former.open&&!former.wide)
     await p.waitForFunction(()=>!window.snap().mini||window.snap().top>350,null,{timeout:1200});
   if(['miniDrop','titleDrop'].includes(op))await p.waitForSelector('.cn-docked',{state:'detached',timeout:1200});
   await sleep(op==='partial'?10:op==='miniNudge'?75:['drag','open','fold','shortDown','shortUp','fastOpen','grip'].includes(op)?355:145);
   const x=step.snapshot=await read();
   const check=(ok,msg)=>{if(!ok)errors.push(op+' '+msg)};
   const playing=x.page==='play';
   check(x.depth===x.expected,'history');
   check(x.frames===x.live&&x.live===Number(playing||x.mini),'player-count');
   if(playing||x.mini){
     if(op==='shortUp'&&steps.at(-2)?.op==='shortDown')check(x.id===steps.at(-3).snapshot.id,'wrong-return');
     if(x.ready&&op!=='ignore'&&!x.blocked)check(x.id===x.actual,'wrong-id');
     if(x.title)check(x.title==='테스트 영상 '+Number(x.id.slice(1)),'wrong-title');
     check(x.open===x.panel,'panel');
     if(!x.short&&!x.reading&&op!=='partial'&&op!=='landscape')check(x.mini?x.top>350&&x.top<800:Math.abs(x.top)<5,'offscreen');
     check(!x.mini||!x.inert,'inert-home');
     if(x.reading&&x.ready)check(x.state!==1,'hidden-playing');
   }
   if(wanted)check(playing&&x.id===wanted,'selection');
   if(['thumbnail','resumeShort','firstEdge'].includes(op)){
     check(x.state===1&&x.actual===wanted,'wrong video after re-entry');
     check(!await p.locator('.cn-neighbor:first-child img').count(),'unexpected earlier short');
   }
   if(['fold','drag','phoneDock','exitRoot'].includes(op)){
     check(x.mini,'not-docked');
     if(fromFilter)check(x.tab===fromFilter,'filter-lost');
     if(lastScroll)check(Math.abs(lastScroll-x.scroll)<80,'position-lost '+lastScroll+' -> '+x.scroll);
   }
   if(op==='open'||op==='fastOpen')check(playing&&!x.mini,'not-restored');
   if(op==='wide'||op==='shrink'||op==='pullDown'||op==='open'){
     const bounds=await p.evaluate(()=>{
       const box=document.querySelector('.cn-cinema .cn-screen'),r=box?.getBoundingClientRect();
       if(!r)return null;
       return {x:r.x,y:r.y,w:r.width,h:r.height,vw:innerWidth,vh:innerHeight,full:box.classList.contains('cn-expanded')};
     });
     step.bounds=bounds;
     if(bounds){
       const {x,y,w,h,vw,vh,full}=bounds;
       check(Math.abs(x)<3&&Math.abs(y)<3&&Math.abs(vw-w)<3,'clipped-width');
       check(full===(op==='wide')&&Math.abs(h-(full?vh:Math.max(200,vw*9/16)))<3,'clipped-height');
     }else check(false,'missing-screen');
   }
   if(['comments','list'].includes(op))check(x.panel,'panel-closed');
   if(['pick','dismiss'].includes(op))check(!x.open,'panel-stuck');
   if(['shortDown','shortUp','next','prev','recommend'].includes(op))check(x.id!==former?.id,'not-switched');
   if(['error','blocked','waitLong','shortError'].includes(op))check(x.blocked,'no-recovery');
   if(op==='shortRace'||op==='retryComments'){
     await p.waitForSelector('.cn-thread .cn-comment');
     const text=await p.locator('.cn-thread').innerText();
     check(text.includes(x.id),'stale-comments');
   }
   if(['retry','wait'].includes(op)&&!x.reading)check(x.id===x.actual&&x.state===1,'not-playing');
   if(op==='suspend')check(!x.fold,'stuck-motion');
   if(['miniDrop','titleDrop'].includes(op)){
     check(!x.frames&&!x.live&&!x.mini&&x.page==='clip','swipe-close');
   }
   if(['miniNudge','abortDrop'].includes(op))check(x.mini&&x.live===1,'accidental-close');
   if(['miniLift','longLift'].includes(op))check(playing&&!x.mini&&!x.wide&&x.id===former.id,'mini-lift');
   if(op==='close'||op==='closeMini')check(!x.frames&&!x.mini,'not-closed');
   former=x;
   if(errors.length)break;
 }
 }catch(e){errors.push(e.message.replace(/\x1b\[[0-9;]*m/g,'').slice(0,750))}
 finally{
   if(errors.length&&artifacts)await p.screenshot({path:join(artifacts,index+'-'+name+'.png')}).catch(()=>{});
   await p.close();
 }
 const result={name,index,seed:seed+index,width,installed,script,steps,errors:[...new Set(errors)]};
 results.push(result);
 if(errors.length)console.log('FAIL',index,name,steps.at(-1)?.op,result.errors.slice(0,2).join(' ').slice(0,140));
}
try{
 for(let i=start;i<start+runs;i++){
 const tasks=Object.entries({...cases,mix:mix(i)}).filter(([name])=>!only||only.split(',').includes(name));
 if(!tasks.length)throw Error('Unknown case');
 let next=0;
 await Promise.all(Array.from({length:3},async()=>{
   while(next<tasks.length){
     const [name,script]=tasks[next++];
     await run(name,script,i);
   }
 }));
 console.log('Round',i,results.filter(x=>x.index===i&&!x.errors.length).length+'/'+tasks.length);
 }
}finally{await browser.close()}
const passed=results.filter(r=>!r.errors.length).length;
const stats={ref:ref||'local',assets:createHash('sha256').update(js).update(css).digest('hex'),seed,start,runs,passed,total:results.length,steps:results.reduce((n,r)=>n+r.steps.length,0)};
console.log(JSON.stringify(stats));
if(opt('out'))writeFileSync(opt('out'),JSON.stringify({stats,results},null,2));
if(passed!==results.length||!passed)process.exitCode=1;
