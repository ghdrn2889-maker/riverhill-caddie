import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=readFileSync(new URL('../public/didi-chat.js', import.meta.url),'utf8');
const cuts=runInNewContext(source.slice(source.indexOf('const segmenter='),source.indexOf('function revealReply('))+'typingSteps');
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
  await advance(800);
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
    face,animateFace(){},clearTimeout(){timer=null;},setTimeout(fn){timer=fn;return 1;}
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
