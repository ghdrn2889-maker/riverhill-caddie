// node scripts/simulate-field-feed.mjs <public videos.json> [previous public/news.js]
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const read=file=>fs.readFileSync(file,'utf8').replace(/^\uFEFF/,'');
const list=JSON.parse(read(process.argv[2]));
assert.equal(new Set(list.map(v=>v.id)).size,list.length);
const latest=read('public/news.js');
function build(source=latest){
  const events={addEventListener(){}},storage=new Map();
  const localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
  return vm.runInNewContext(source.slice(0,source.lastIndexOf('})();'))+[
    'prefs={shorts:new Set(),wide:new Set(),clipHidden:new Set(),channelMuted:new Set()};',
    'data={videos:[],clipFollowing:[],clipLikes:[]};',
    'return {field:caddieStory,start:(id,muted,likes)=>{owner=id;data.clipLikes=likes;prefs.channelMuted=muted;openClipMemory();},',
    'order:(vs,follow,rng)=>personalizedOrder(vs,clipMemory,follow,rng).filter(v=>!clipExcluded(v)),',
    'show:rememberFront,mem:()=>clipMemory,reload:()=>{saveClipMemory();openClipMemory();}};})();'
  ].join('\n'),{window:events,document:events,localStorage});
}
const field=build().field,caddies=list.filter(field),other=list.filter(v=>!field(v));
const channels=vs=>[...new Set(vs.map(v=>v.channel).filter(Boolean))];
const clock=Date.now()-86400000;
console.log({total:list.length,field:caddies.length,short:caddies.filter(v=>v.short).length,channels:channels(caddies).length});
const trials=[[],[other],[caddies],[other,channels(other).slice(0,8)],[caddies,channels(caddies).slice(0,8)],[other,[],channels(caddies).slice(0,8)]];
function run(app,count,check){
  let total=0,repeat=0,played=0,diverse=0,fieldN=0,ms=0,range=[10,0];
  for(const [i,[taste=[],follows=[],hide=[]]] of trials.entries()){
    const hidden=new Set(hide),seen=new Set();
    app.start(i+1,hidden,taste.slice(0,5).map(v=>v.id));
    for(const v of taste.slice(0,40)){app.mem().played.set(v.id,clock);app.mem().liked.set(v.id,clock);}
    for(let j=0;j<count;j++){
      let seed=5009*i+311*j+42;
      const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
      const start=performance.now(),ranked=app.order(list,follows,rng);
      ms+=performance.now()-start;
      const shorts=ranked.filter(v=>v.short),wide=ranked.filter(v=>!v.short);
      const front=[wide[0],...shorts.slice(0,7),wide[1],wide[2]];
      assert.equal(new Set(front.map(v=>v.id)).size,10);
      assert.ok(front.every(v=>!hidden.has(v.channel)));
      const n=front.filter(field).length;
      range=[Math.min(n,range[0]),Math.max(n,range[1])];
      fieldN+=n;diverse+=channels(front.filter(field)).length;
      for(const v of front){
        total++;
        if(seen.has(v.id))repeat++;
        if(app.mem().played.has(v.id))played++;
        seen.add(v.id);
      }
      app.show(ranked);
      for(const v of front.slice(0,3)){app.mem().played.set(v.id,Date.now());app.mem().liked.set(v.id,Date.now());}
      app.reload();
    }
  }
  console.log({check,total,repeat,played,range,avg:fieldN*10/total,uniqueChannels:diverse*10/total,msPerFeed:Math.round(ms*10/total)});
  if(check){assert.equal(repeat,0);assert.equal(played,0);}
}
if(process.argv[3])run(build(read(process.argv[3])),10,false);
run(build(),10,true);
run(build(),40,true);
for(const n of [30,10,9,1,0]){
  const app=build();
  app.start(1,new Set(),[]);
  for(const short of [true,false]){
    const candidates=caddies.filter(v=>!!v.short===short);
    assert.ok(candidates.length>=30);
    candidates.slice(n).forEach((v,i)=>(i%2?app.mem().served:app.mem().played).set(v.id,clock));
  }
  const vs=app.order(list,[],()=>.2);
  const counts=[true,false].map(short=>{
    const top=vs.filter(v=>!!v.short===short).slice(0,10);
    assert.ok(top.every(v=>!app.mem().served.has(v.id)&&!app.mem().played.has(v.id)));
    return top.filter(field).length;
  });
  const expected=n>=30?6:n>=10?4:Math.min(2,n);
  assert.deepEqual(counts,[expected,expected]);
  console.log('remaining',n,'=>',...counts);
}
