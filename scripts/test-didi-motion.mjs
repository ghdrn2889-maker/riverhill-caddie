import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=readFileSync(new URL('../public/didi-chat.js', import.meta.url),'utf8');
const cuts=runInNewContext(source.slice(source.indexOf('const segmenter='),source.indexOf('function revealReply('))+'typingSteps');
const timing=runInNewContext(source.slice(source.indexOf('function typingTimes('),source.indexOf('function revealReply('))+'typingTimes');
test('agent reacts to work, not an elapsed sequence; a finished draft cannot interrupt lookup',()=>{
  const seen=[];let callback;
  const activity=runInNewContext(source.slice(source.indexOf('function didiActivity('),source.indexOf('function agentWait('))+'didiActivity',{
    performance:{now:()=>0},setTimeout(f){callback=f;return 1},clearTimeout(){callback=null}
  })(s=>seen.push(s));
  activity.draft('벌당');
  activity.draft('길게 입력하는 상담 상황입니다. 조건을 비교해 주세요.');
  activity.action('lookup');
  assert.equal(callback,null);
  activity.action('evaluate');activity.action('explain');activity.action('idle');
  assert.deepEqual(seen,['attend','write','search','deep','talk','rest']);
  seen.length=0;
  activity.action('explain');activity.action('idle');
  assert.deepEqual(seen,['talk','rest']);
});
test('agent handles fragmented Korean, legacy JSON, mid-stream stop and unavailable responses',async()=>{
  const parse=runInNewContext(source.slice(source.indexOf('async function readAgentResponse('),source.indexOf('const research=didiActivity('))+'readAgentResponse',{TextDecoder});
  const jobs=[],notify=k=>jobs.push(k);
  const stream=packet=>new Response(new ReadableStream({start(c){
    const text=[{activity:'lookup'},packet].map(JSON.stringify).join('\n')+'\n';
    for(const b of new TextEncoder().encode(text))c.enqueue(Uint8Array.of(b));
    c.close();
  }}),{headers:{'Content-Type':'application/x-ndjson; charset=utf-8'}});
  assert.equal((await parse(Response.json({answer:'기존'}),notify)).answer,'기존');
  assert.equal((await parse(stream({status:200,result:{answer:'수칙'}}),notify)).answer,'수칙');
  assert.deepEqual(jobs,['lookup']);
  const lead={title:'판단 근거',page:5,lines:['양쪽 설명을 확인한다']};
  const events=[{activity:'lookup',lead},{activity:'evaluate'},{status:200,result:{answer:'추가 해석'}}];
  const packets=[];
  const staged=new Response(new ReadableStream({start(controller){
    for(const e of events)for(const b of new TextEncoder().encode(JSON.stringify(e)+'\n'))controller.enqueue(Uint8Array.of(b));
    controller.close();
  }}),{headers:{'Content-Type':'application/x-ndjson'}});
  const result=await parse(staged,(job,source)=>packets.push([job,source?.page,source?.lines?.[0]]));
  assert.deepEqual(packets,[['lookup',5,lead.lines[0]],['evaluate',undefined,undefined]]);
  assert.equal(result.answer,'추가 해석');
  assert.equal((await parse(stream({status:410,result:{}}),notify)).stopped,true);
  assert.match((await parse(stream({status:503,result:{}}),notify)).answer,/수칙/);
  await assert.rejects(()=>parse(stream({activity:'reading'}),notify),/Incomplete/);
});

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
    face,agentMode:false,field:{value:''},animateFace(){},clearTimeout(){timer=null;},setTimeout(fn){timer=fn;return 1;}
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
  for(const plane of [j.feet,j.rider])plane.append=foot=>foot.parentNode=plane;
  const hubs=[{},{}],feet=[{},{}];
  const src=source.slice(source.indexOf('const rad=Math.PI'),source.indexOf('const feet='))+
    source.slice(source.indexOf('const halfArc='),source.indexOf('const reduce=matchMedia('));
  const render=runInNewContext(src+"(t=>{const p=sample('listen',t,false);exercise(p,kind,t,dir);draw(p);return p;})",{
    j,kind,dir,hubs,initial:'listen',feet,attr:(n,k,v)=>n[k]=v,move:(n,v)=>n.transform=v,show:(n,v)=>n.visible=v
  });
  return {render,j,hubs,feet};
}

const armPoints=arm=>arm.d.slice(1).replace('C','').split(/[,\s]+/).map(Number);

test('both arms keep their width and move continuously while taking and releasing the club',()=>{
  const {render,j}=renderExercise('swing');
  const last=new Map();
  for(let frame=0;frame<=162;frame++){
    render(frame/60);
    for(const arm of [j.armL,j.armR]){
      const xy=armPoints(arm);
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
  const start=render(.82), wheel=hubs[0].transform;
  assert.equal(start.road,render(1.31).road);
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

for(const dir of [1,-1]){
  const area=dir>0?'dock':'welcome card';
  test(area+': inside shoe plants on the step before the seat takes the load',()=>{
    const {render,j,feet}=renderExercise('cart',dir);
    const lead=feet[dir===1?0:1],rear=feet[dir===1?1:0];
    const step=render(.70);
    const [,x,y]=lead.transform.match(/^translate\((\S+) ([^)]+)\)/).map(Number);
    const shoeX=120+(step.dx*dir-step.road+step.size*dir*(x-120))/.75;
    const shoeY=220+(2+step.dy+step.size*(y-220))/.75;
    assert.ok(shoeX>115&&shoeX<152&&shoeY>163&&shoeY<181);
    assert.equal(lead.parentNode,j.rider);
    assert.equal(rear.parentNode,j.feet);
    assert.ok(step.step>.95&&step.seat<.01);
    const pull=render(.86);
    assert.ok(pull.follow>.95&&pull.step<.5);
    const land=render(1.23);
    assert.equal(land.seat,1);
    assert.equal(lead.parentNode,j.feet);
    assert.ok(land.load>.95&&render(1.41).load<0);
  });

  test(area+': the ball hunt is a grounded dash with no jumps',()=>{
    const {render}=renderExercise('cart',dir);
    for(let frame=294;frame<=555;frame++){
      const pose=render(frame/60);
      assert.equal(pose.h,0,'jump at '+frame);
      assert.equal(pose.air,0,'airborne pose at '+frame);
    }
  });

  test(area+': short arms stay continuous while Didi shades the eyes and waves',()=>{
    const {render,j}=renderExercise('cart',dir);
    const first=render(5.9),second=render(7);
    assert.ok(first.dx*dir>40&&first.gazeX*dir>0);
    assert.ok(second.dx*dir< -40&&second.gazeX*dir<0);
    assert.equal(first.shade,1);
    assert.equal(second.shade,1);
    const last=new Map();
    for(let frame=284;frame<=555;frame++){
      const pose=render(frame/60);
      for(const arm of [j.armL,j.armR]){
        const xy=armPoints(arm);
        assert.equal(xy.length,26);
        assert.ok(xy.every(Number.isFinite));
        // Measure the palm relative to its own shoulder as the arm rotates.
        const x=xy[12],y=xy[13];
        const length=Math.hypot(x-(xy[0]+xy[24])/2,y-(xy[1]+xy[25])/2);
        const width=Math.hypot(xy[6]-xy[18],xy[7]-xy[19]);
        assert.ok(length>18&&length<52,'arm stretched or collapsed at '+frame);
        assert.ok(width>14&&width<38,'wrist changed shape at '+frame);
        const prev=last.get(arm);
        if(prev)assert.ok(Math.hypot(x-prev.x,y-prev.y)<30,'hand jumped at '+frame);
        last.set(arm,{x,y});
        if(arm===j.armR&&pose.shade===1){
          assert.ok(x>=150&&x<=180&&y>=80&&y<=107,'hand missed the outer brim');
        }
      }
    }
  });

  test(area+': Didi signals the find with one arm, feet planted and ball on the grass',()=>{
    const {render,j,feet}=renderExercise('cart',dir);
    render(7.39);
    assert.equal(j.cartFront.visible,false);
    assert.equal(j.gleam.visible,true);
    const ground=j.ball.transform;
    assert.ok(ground.startsWith('translate('+(120+87*dir)+' 211)'));
    const leftY=[];
    let high=false,waves=0;
    for(let frame=405;frame<=555;frame++){
      const time=frame/60;
      const pose=render(time);
      if(time>=7.1&&time<=8.85)assert.equal(j.ball.visible,true);
      if(j.ball.visible)assert.equal(j.ball.transform,ground,'ball moved at '+frame);
      if(time<7.95||time>8.75)continue;
      assert.equal(Math.abs(pose.dx)+Math.abs(pose.dy)+pose.stance+pose.tap+pose.heel,0);
      for(const foot of feet){
        // Ambient breathing changes the footprint by a fraction of one SVG unit.
        const [,x,y]=foot.transform.match(/^translate\((\S+) ([^)]+)\)/).map(Number);
        assert.ok(Math.abs(y-210)<1&&Math.abs(Math.abs(x-120)-27)<1,'foot moved at '+frame);
      }
      leftY.push(armPoints(j.armL)[13]);
      const rightY=armPoints(j.armR)[13];
      if(rightY<80)high=true;
      if(high&&rightY>105){waves++;high=false;}
    }
    assert.ok(waves>=2);
    assert.ok(Math.max(...leftY)-Math.min(...leftY)<6);
    for(const part of [j.cartFront,j.cartBack,j.steering,j.wheels,j.track,j.ball,j.gleam])assert.equal(part.visible,false);
    assert.equal(j.rider.transform,'translate(0 0)');
  });
}

test('the welcome card uses its outside edge without mirroring Didi or the bag',()=>{
  const {render,j}=renderExercise('cart',-1);
  assert.ok(render(0).road< -360);
  assert.equal(j.travel.mask,'none');
  const ride=render(2.7);
  assert.match(j.wheels.transform,/scale\(-\.75 \.75\)/);
  assert.ok(ride.size>0&&ride.gazeX<0);
  for(let frame=0;frame<=555;frame++){
    render(frame/60);
    for(const part of [j.armL.d,j.armR.d,j.rider.transform]){
      assert.doesNotMatch(part,/NaN|Infinity/);
    }
    if(j.ball.visible)assert.doesNotMatch(j.ball.transform,/NaN|Infinity/);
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
    field,pending:null,finishTyping:null,fitText(){},pose,agentMode:false,clearTimeout(){},settle:null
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
