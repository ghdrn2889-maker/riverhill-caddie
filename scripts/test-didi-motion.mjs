import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=readFileSync(new URL('../public/didi-chat.js', import.meta.url),'utf8');
const cuts=runInNewContext(source.slice(source.indexOf('const segmenter='),source.indexOf('function revealReply('))+'typingSteps');
const timing=runInNewContext(source.slice(source.indexOf('function typingTimes('),source.indexOf('function revealReply('))+'typingTimes');
const parts=text=>{
  let start=0;
  return Array.from(cuts(text),end=>{
    const unit=text.slice(start,end);
    start=end;
    return unit;
  });
};

test('typing keeps decomposed Hangul, variation selectors, and family emoji whole',()=>{
  const hangul='한'.normalize('NFD');
  assert.deepEqual(parts(hangul+'글⛳️👨‍👩‍👧‍👦\n네'),[hangul,'글','⛳️','👨‍👩‍👧‍👦','\n','네']);
});

test('typing never shows an incomplete amount, percentage or tee time',()=>{
  assert.deepEqual(parts('21,000,000원 87% 08:30 -3.5%'),['21,000,000원',' ','87%',' ','08:30',' ','-3.5%']);
  assert.deepEqual(parts('12월 25일'),['12월',' ','25일']);
});

test('long answers and newlines are covered completely with no clipped suffix',()=>{
  const text='디디가 살펴봤어요.\n'.repeat(160);
  const tokens=parts(text);
  assert.equal(tokens.join(''),text);
  assert.equal(tokens.length,text.length);
});

test('prose slows at punctuation and still completes a long reply in under three seconds',()=>{
  const s='디디예요! 반가워요.\n내일은요?';
  const times=timing(s,cuts(s));
  assert.equal(times[0],0);
  assert.equal(times[1],42);
  assert.ok(times[5]-times[4]>times[1]*2);
  const long=s.repeat(100),ms=timing(long,cuts(long));
  assert.ok(ms.at(-1)>2400&&ms.at(-1)<2600);
});

// Execute the UI timeline with controlled timers. No API calls or wall-clock sleeps.
function activity(reduced=false){
  const timers=new Map(),stages=[];
  let now=0,next=1,button;
  const row={classList:{add(){}},dataset:{},append(){},setAttribute(){},remove(){}};
  const document=Object.assign(new EventTarget(),{createElement:()=>({setAttribute(){}})});
  const controller=new AbortController();
  const setup=runInNewContext(source.slice(source.indexOf('function replyActivity('),source.indexOf('const segmenter='))+'replyActivity',{
    instant:()=>reduced,document,motion:new EventTarget(),
    statusLine:()=>({row,label:{},skip:button={}}),pose:state=>stages.push(state),
    performance:{now:()=>now},
    setTimeout(fn,ms){timers.set(++next,{at:now+ms,fn});return next;},
    clearTimeout(id){timers.delete(id);}
  });
  const ui=setup(controller,false);
  async function advance(ms){
    const until=now+ms;
    for(;;){
      const [id,task]=[...timers].sort((a,b)=>a[1].at-b[1].at)[0]||[];
      if(!task||task.at>until)break;
      timers.delete(id);
      now=task.at;
      task.fn();
      await Promise.resolve();
    }
    now=until;
  }
  return {stages,advance,button,controller,ui,timers,document};
}

test('a quick answer lets Didi think and look through the scope before the light goes on',async()=>{
  const {ui,advance,stages,timers}=activity();
  const ready=ui.ready(false);
  await advance(600);
  assert.deepEqual(stages,['think']);
  await advance(100);
  assert.deepEqual(stages,['think','search']);
  await advance(1000);
  assert.deepEqual(stages,['think','search']);
  await advance(600);
  assert.equal(await ready,true);
  assert.deepEqual(stages,['think','search','idea']);
  ui.close();
  assert.equal(timers.size,0);
});

test('a slow request cannot announce success before its result, clarification has no lightbulb',async()=>{
  const {ui,advance,stages}=activity();
  await advance(5000);
  assert.deepEqual(stages,['think','search']);
  const ready=ui.ready(true);
  await Promise.resolve();
  await advance(700);
  assert.equal(await ready,true);
  assert.deepEqual(stages,['think','search','unsure']);
  ui.close();
});

test('skip, leaving chat, hiding tab and reduced motion bypass all remaining delays',async()=>{
  for(const mode of ['skip','abort','hidden','reduced']){
    const {ui,button,controller,document,stages,timers,advance}=activity(mode==='reduced');
    const ready=ui.ready(false);
    if(mode==='skip')button.onclick();
    if(mode==='abort')controller.abort();
    if(mode==='hidden')document.dispatchEvent(new Event('visibilitychange'));
    assert.equal(await ready,false);
    ui.close();
    await advance(3000);
    assert.equal(stages.includes('idea'),false);
    assert.equal(timers.size,0);
  }
});

test('finishing a request only removes its status, never Didi or the next reply',()=>{
  const face={},quick={},children=[face,quick];
  const companion={
    querySelector:()=>children.find(c=>c.className==='dd-wait'),
    append:row=>children.push(row)
  };
  const document={createElement:()=>({
    append(){},setAttribute(){},
    remove(){const i=children.indexOf(this);if(i>=0)children.splice(i,1);}
  })};
  const create=runInNewContext(source.slice(source.indexOf('function skipButton('),source.indexOf('function replyActivity('))+'statusLine',{document,companion});
  const wait=create(),typing=create();
  wait.row.remove();
  assert.deepEqual(children,[face,quick,typing.row]);
  typing.row.remove();
  assert.deepEqual(children,[face,quick]);
});

test('a brief reaction settles into listening without interrupting a new question',()=>{
  let timer;
  const face={dataset:{}};
  const pose=runInNewContext(source.slice(source.indexOf('let settle;'),source.indexOf('let finishTyping;'))+'pose',{
    face,field:{value:''},animateFace(){},clearTimeout(){timer=null;},setTimeout(fn){timer=fn;return 1;}
  });
  for(const state of ['unsure','ready']){
    pose(state);
    assert.equal(face.dataset.pose,state);
    timer();
    assert.equal(face.dataset.pose,'listen');
    pose(state);
    pose('think');
    assert.equal(timer,null);
    assert.equal(face.dataset.pose,'think');
  }
});

// Run the actual SVG pose calculations and retain the attributes across frames.
function renderExercise(kind,dir=1){
  const j=Object.fromEntries([...source.matchAll(/data-j="(\w+)"/g)].map(([,id])=>[id,{}]));
  j.body.insertBefore=()=>{};
  j.travel.insertBefore=(node,next)=>node.nextElementSibling=next;
  const hubs=[{},{}];
  const src=source.slice(source.indexOf('const rad=Math.PI'),source.indexOf('const feet='))+
    source.slice(source.indexOf('const halfArc='),source.indexOf('const reduce=matchMedia('));
  const render=runInNewContext(src+"(t=>{const p=sample('listen',t,false);exercise(p,kind,t,dir);draw(p);return p;})",{
    j,kind,dir,hubs,initial:'listen',feet:[{},{}],attr:(n,k,v)=>n[k]=v,move:(n,v)=>n.transform=v,show:(n,v)=>n.visible=v
  });
  return {render,j,hubs};
}

test('both arms keep their width and move continuously while taking and releasing the club',()=>{
  const {render,j}=renderExercise('swing');
  const last=new Map();
  for(let frame=0;frame<=162;frame++){
    render(frame/60);
    for(const arm of [j.armL,j.armR]){
      const xy=arm.d.slice(1).replace('C','').split(/[,\s]+/).map(Number);
      assert.equal(xy.length,26);
      assert.ok(xy.every(Number.isFinite));
      assert.ok(Math.hypot(xy[6]-xy[18],xy[7]-xy[19])>15,'pinched wrist at '+frame);
      const prev=last.get(arm);
      if(prev)assert.ok(Math.hypot(xy[12]-prev[12],xy[13]-prev[13])<25,'hand jumped at '+frame);
      last.set(arm,xy);
    }
    if(frame===60)assert.equal(j.practice.visible,true);
  }
  assert.equal(j.practice.visible,false);
});

test('cart rolls in at a constant size, stops for boarding, and stays parked during the pan',()=>{
  const {render,j,hubs}=renderExercise('cart');
  const arrival=render(.35);
  assert.ok(arrival.road<0);
  assert.equal(j.rider.nextElementSibling,null);
  const start=render(1.1), wheel=hubs[0].transform;
  assert.equal(start.road,render(1.55).road);
  assert.equal(wheel,hubs[0].transform);
  const drive=render(2.5);
  assert.equal(j.rider.nextElementSibling,j.cartFront);
  assert.equal(j.steering.visible,true);
  assert.equal(j.cartFront.visible,true);
  assert.ok(drive.road>start.road);
  assert.notEqual(hubs[0].transform,wheel);
  assert.equal(hubs[0].transform,hubs[1].transform);
  const stop=render(4.08), ground=render(4.84),pan=render(5.61);
  assert.equal(ground.road,stop.road);
  assert.equal(j.rider.nextElementSibling,null);
  assert.ok(pan.road<ground.road);
  assert.equal(pan.roll,stop.roll);
  for(let frame=0;frame<365;frame++){
    const p=render(frame/60);
    assert.match(j.wheels.transform,/scale\(\.75\)/);
    if(p.cart)assert.equal(j.cartFront.opacity,1);
  }
});

test('Didi shades the eyes, runs in both directions and takes the ball back to the bag',()=>{
  const {render,j}=renderExercise('cart');
  const right=render(5.95),left=render(7.09);
  assert.ok(right.dx>40&&left.dx< -40&&right.gazeX>0&&left.gazeX<0);
  assert.equal(right.shade,1);
  assert.equal(left.shade,1);
  const xy=j.armR.d.slice(1).replace('C','').split(/[,\s]+/).map(Number);
  assert.ok(xy[12]>110&&xy[12]<155&&xy[13]<108);
  assert.equal(j.cartFront.visible,false);
  render(7.39);
  assert.equal(j.ball.visible,true);
  assert.equal(j.gleam.visible,true);
  const ball=j.ball.transform;
  assert.equal(render(8.4).collect,1);
  assert.notEqual(j.ball.transform,ball);
  render(9.25);
  for(const part of [j.cartFront,j.cartBack,j.steering,j.wheels,j.track,j.ball,j.gleam])assert.equal(part.visible,false);
  assert.equal(j.rider.transform,'translate(0 0)');
});

test('the welcome card uses its outside edge without mirroring Didi or the bag',()=>{
  const {render,j}=renderExercise('cart',-1);
  assert.ok(render(0).road< -360);
  assert.equal(j.travel.mask,'none');
  const ride=render(2.7);
  assert.match(j.wheels.transform,/scale\(-\.75 \.75\)/);
  assert.ok(ride.size>0&&ride.gazeX<0);
  assert.ok(render(5.95).dx< -40&&render(7.09).dx>40);
  render(7.4);
  assert.match(j.ball.transform,/translate\(33 211\)/);
  const bag=render(8.56);
  assert.equal(bag.collect,1);
  const across=(parseFloat(j.ball.transform.slice(10))-120-bag.dx)/bag.size;
  assert.ok(across>10&&across<55);
  for(let frame=0;frame<=555;frame++){
    render(frame/60);
    for(const part of [j.armL.d,j.armR.d,j.rider.transform,j.ball.transform]){
      assert.doesNotMatch(part,/NaN|Infinity/);
    }
  }
});

test('Didi warms up between replies and stops on the first Korean composition event',()=>{
  let now=0,visible,frame;
  const document=Object.assign(new EventTarget(),{hidden:false});
  const media=Object.assign(new EventTarget(),{matches:false});
  const host={dataset:{}};
  const src=source.slice(source.indexOf('const exercises='),source.indexOf('function exercise('))+
    source.slice(source.indexOf('const reduce=matchMedia('),source.indexOf('const launch=document.createElement('));
  const pose=runInNewContext('(function(){'+src+')()',{
    document,host,initial:'welcome',matchMedia:()=>media,performance:{now:()=>now},
    IntersectionObserver:class{constructor(fn){visible=b=>fn([{isIntersecting:b}]);}observe(){}},
    requestAnimationFrame:fn=>{frame=fn;return 1;},cancelAnimationFrame:()=>{frame=null;},
    sample:()=>({}),exercise(){},draw(){},ease:()=>1
  });
  const tick=ms=>{now+=ms;frame(now);};
  const field=Object.assign(new EventTarget(),{value:''});
  runInNewContext(source.slice(source.indexOf('function followDraft('),source.indexOf("field.addEventListener('keydown'")),{
    field,pending:null,finishTyping:null,fitText(){},pose
  });
  visible(true);
  const seen=[];
  for(let i=0;i<4;i++){
    tick(7000);assert.equal(host.dataset.exercise,undefined);
    tick(5500);seen.push(host.dataset.exercise);
    field.dispatchEvent(new Event('compositionstart'));
    assert.equal(host.dataset.exercise,undefined);
    field.value='내일';
    field.dispatchEvent(new Event('compositionend'));
    tick(60000);assert.equal(host.dataset.exercise,undefined);
    field.value='';
    field.dispatchEvent(new Event('input'));
  }
  assert.deepEqual(seen.sort(),['cart','steps','stretch','swing']);
  tick(12500);assert.ok(host.dataset.exercise);
  tick(9400);assert.equal(host.dataset.exercise,undefined);
  tick(8400);assert.equal(host.dataset.exercise,undefined);
  tick(14000);assert.ok(host.dataset.exercise);
  visible(false);assert.equal(frame,null);
  now+=60000;visible(true);tick(300);
  assert.equal(host.dataset.exercise,undefined);
  media.matches=true;media.dispatchEvent(new Event('change'));
  assert.equal(frame,null);
});
