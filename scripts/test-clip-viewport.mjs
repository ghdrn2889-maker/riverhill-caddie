// Optional browser regression test. Requires Playwright and Chromium (or BROWSER_CHANNEL).
// No external requests. Exercise the actual player layout, including the fullscreen top layer.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const {chromium}=createRequire(import.meta.url)('playwright');
const asset=name=>fileURLToPath(new URL('../public/'+name,import.meta.url));
const videos=Array.from({length:60},(_,i)=>({
  id:String(i).padStart(11,'0'), by:'QA', title:'테스트 영상 '+i, published:Date.now(),short:false
}));
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||undefined});
try {
  for(const installed of [true,false]){
    const page=await browser.newPage({viewport:{width:360,height:800},isMobile:true,hasTouch:true,userAgent:'Android Chrome'});
    page.setDefaultTimeout(6000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',route=>{
      const url=new URL(route.request().url());
      if(url.hostname!=='localhost')return route.abort();
      if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:
        '<!doctype html><meta name="viewport" content="width=device-width"><main><button id="view-today">광장</button></main>'});
      return route.fulfill({json:{ok:true,posts:[],videos,items:[],clipFollowing:[]}});
    });
    await page.goto('http://localhost/');
    await page.addStyleTag({path:asset('news.css')});
    await page.addScriptTag({path:asset('news.js')});
    await page.evaluate(standalone=>{
      const media=window.matchMedia.bind(window);
      window.matchMedia=q=>q==='(display-mode: standalone)'?{matches:standalone}:media(q);
      window.meState={authed:true,user:{id:1}};
      window.YT={Player:class{constructor(frame,{events}){queueMicrotask(events.onReady)} destroy(){}}};
      window.newsBindHome(document.querySelector('#view-today'),()=>null,()=>{});
    },installed);
    await page.locator('#view-today').tap();
    await page.locator('[data-cn="clip"]').tap();
    const card=i=>page.locator('.cn-library .cn-video-wide .cn-open-video').nth(i);
    const main=page.locator('#cn-page main');
    const checkPlayer=async()=>{
      await page.waitForFunction(()=>document.querySelector('.cn-library[inert]+.cn-cinema .cn-screen')?.getBoundingClientRect().top===0);
      assert.equal(await page.locator('#cn-page iframe').count(),1);
      assert.equal(await main.evaluate(m=>m===document.fullscreenElement),installed);
      assert.ok(await page.evaluate(()=>document.elementFromPoint(180,100)?.matches('iframe')));
    };
    const fold=async()=>{
      await page.locator('.cn-pan').evaluate(el=>{el.scrollTop-=104});
      await page.waitForSelector('.cn-library:not([inert])+.cn-docked');
      await page.waitForFunction(()=>!document.querySelector('.cn-docked').getAnimations().length);
    };
    await card(0).tap();
    await checkPlayer();
    await fold();
    await card(9).evaluate(el=>el.scrollIntoView({block:'center'}));
    // Give content-visibility:auto rows time to acquire their measured height before the tap.
    await card(9).evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
    const y=await main.evaluate(m=>m.scrollTop);
    assert.ok(y>800);
    await card(9).tap();
    await checkPlayer();
    await fold();
    assert.equal(await main.evaluate(m=>m.scrollTop),y);
    await page.locator('[data-cn="miniOpen"]').tap();
    await checkPlayer();
    assert.deepEqual(errors,[]);
    console.log('Scrolled clip selection and mini restore passed', {installed,y});
    await page.close();
  }
}finally{await browser.close()}
