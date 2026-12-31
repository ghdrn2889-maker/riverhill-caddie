(() => {
'use strict';
const topics=['법과 제도','보험','세금','업계 소식'], statuses=['논의 중','확정','시행 중','조사 자료','소식'];
const links=['바로 적용','조건에 따라','아직 아님','대상 아님','간접 영향'];
const icons={
 thumb:'M3 10h4v11H3zM7 11c3-2 5-6 5-9 3 0 4 2 3 7h5q2 0 1 4l-2 7q-.4 1-2 1H7',
 info:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 11v6m0-10v.3',
 dots:'M4 12h.3m7.5 0h.4m7.5 0h.3',
 close:'M5 5l14 14M19 5 5 19',
 share:'M13 4l9 8-9 8v-5c-5 0-8 1-11 5 1-8 4-11 11-12z',
 expand:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
 resize:'M3 12h18M8 7l-5 5 5 5m8-10 5 5-5 5',
 shrink:'M4 9h5V4m6 0v5h5m0 6h-5v5m-6 0v-5H4',
 mini:'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm7 7h8v6h-8z',
 chat:'M4 4h16v12H9l-5 4zM8 9h8M8 12h5',
 flag:'M5 21V4m0 1c5-5 9 4 15 0v10c-6 4-10-5-15 0',
 book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
 resume:'M6 4v16l13-8Z',pause:'M6 4h3v16H6zm9 0h3v16h-3z',
 audio:'M3 9h4l5-5v16l-5-5H3Zm13-1q4 4 0 8m3-11q6 7 0 14',silent:'M3 9h4l5-5v16l-5-5H3Zm13 0 6 6m0-6-6 6',
 down:'m6 9 6 6 6-6',
 clipHome:'M3 10.2 12 3l9 7.2V21h-6v-7H9v7H3Z',
 clipSubs:'M8 2h8M5 5h14M4 8h16q2 0 2 2v9q0 2-2 2H4q-2 0-2-2v-9q0-2 2-2Z',
 clipShorts:'M6 5.4 14 1.5a4.6 4.6 0 1 1 4 8.3l-1 .5a4.6 4.6 0 0 1 1 8.3l-8 3.9a4.6 4.6 0 0 1-4-8.3l1-.5A4.6 4.6 0 0 1 6 5.4Z',
 clipPerson:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0ZM15 9a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM5.6 19c1-6.2 11.8-6.2 12.8 0',
 clock:'M3 5v5h5M3 10a9 9 0 1 1 1 7M12 7v5l3 2',
 back:'M20 12H4m7-7-7 7 7 7', next:'m9 5 7 7-7 7',
 search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM16 16l5 5',
 save:'M6 3h12a1 1 0 0 1 1 1v17l-7-4.8L5 21V4a1 1 0 0 1 1-1Z',
 feed:'M3 4h14v14q0 3 2 3H5a2 2 0 0 1-2-2ZM17 8h4v11q0 2-2 2M7 9h6M7 13h6M7 17h3',
 list:'M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11',
 star:'m12 2 3 6.5 7 1-5 5 1.3 7-6.3-3.4-6.3 3.4 1.3-7-5-5 7-1Z',
 layers:'m2 7 10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5',
 sliders:'M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0ZM18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z',
 out:'M7 17 18 6M7 6h11v11', check:'m4 12 5 5L20 6', plus:'M5 12h14M12 5v14',
 hide:'M4 4l16 16M6 7Q3 9 2 12q5 8 14 5M9 6q8-3 13 6l-3 3', edit:'M4 16 17 3l4 4-13 13-5 1zM14 6l4 4'
};
const svg=(name,on=false)=>`<svg class="cn-ic" aria-hidden="true" viewBox="0 0 24 24" fill="${on?'currentColor':'none'}" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${icons[name]}"/></svg>`;
const e=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
const btn=(act,content,label='',cls='')=>`<button type="button" class="${cls}" data-cn="${e(act)}" ${label?'aria-label="'+e(label)+'"':''}>${content}</button>`;
const date=at=>new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'long',day:'numeric'}).format(at);
const day=at=>new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',weekday:'long'}).format(at);
const since=at=>{
  const m=Math.floor((Date.now()-at)/60000);
  return m<1?'방금 전':m<60?m+'분 전':m<1440?Math.floor(m/60)+'시간 전':date(at);
};
let serial=0;
// 원본 사진의 비율은 본문에서 유지한다. 목록과 브리핑은 같은 파일을 작게 쓴다.
function stockPhoto(p){
  if(/정부24|혜택알리미|모바일|앱으로|온라인/.test(p.title))return [7534800,'스마트폰 이용'];
  if(p.topic==='세금'||/세금|소득|수입|보험료|캐디피/.test(p.title))return [7654591,'서류와 계산기'];
  if(p.topic==='업계 소식')return [6230537,'골프 코스'];
  return [7054505,'서류 작성'];
}
function stockCover(p,detail){
  const [id,alt]=stockPhoto(p);
  const image='<img class="cn-art cn-news-img" data-stock="'+id+'" data-topic="'+e(p.topic)+'" src="/news-'+id+'.jpg" alt="자료사진 · '+alt+'" loading="lazy" decoding="async">';
  return detail?'<figure class="cn-photo">'+image+'<figcaption><span>자료사진 · '+alt+'</span><a href="https://www.pexels.com/photo/'+id+'/" target="_blank" rel="noopener noreferrer">Pexels'+svg('out')+'</a></figcaption></figure>':image;
}
function cover(p,detail=false){
  const pic=p.photo;
  if(!pic||!/^[a-f0-9]{64}\.(jpg|png|webp)$/.test(pic.key))return stockCover(p,detail);
  const image='<img class="cn-art cn-news-img" data-topic="'+e(p.topic)+'" data-title="'+e(p.title)+'" src="/api/news/photo/'+pic.key+'" alt="'+e(pic.caption||'')+'" loading="lazy" decoding="async">';
  if(!detail)return image;
  const src=pic.stockId&&/^https:\/\/stocksnap\.io\/photo\/[a-z0-9-]+-[A-Z0-9]{10}$/.test(pic.source)?
    {u:pic.source,by:'StockSnap · CC0'}:p.src.find(s=>s.u===pic.source);
  const caption=[pic.caption,pic.credit?'사진 '+pic.credit:''].filter(Boolean).map(e).join(' · ');
  return '<figure class="cn-photo">'+image+'<figcaption><span>'+caption+'</span>'+
    (src?'<a href="'+e(src.u)+'" target="_blank" rel="noopener noreferrer">'+e(src.by)+svg('out')+'</a>':'')+'</figcaption></figure>';
}
function alternateClipImage(img){
  if(img.src.endsWith('/oar2.jpg'))img.src=img.src.replace('/oar2.jpg','/mqdefault.jpg');
  else if(img.src.endsWith('/mqdefault.jpg'))img.src=img.src.replace('/mqdefault.jpg','/hqdefault.jpg');
  else img.hidden=true;
}
document.addEventListener('load',ev=>{
  const img=ev.target;
  // Some unavailable thumbnail sizes return the small generic preview with HTTP 200.
  if(img?.matches?.('.cn-shot img')&&img.naturalWidth<=120)alternateClipImage(img);
},true);
document.addEventListener('error',ev=>{
  const img=ev.target;
  if(img?.matches?.('.cn-avatar img,.cn-self img')){img.remove();return;}
  if(img?.matches?.('.cn-shot img')){
    alternateClipImage(img);
    return;
  }
  if(img?.matches?.('img.cn-news-img')){
    const p={topic:img.dataset.topic,title:img.dataset.title||''},figure=img.closest('.cn-photo');
    (figure||img).outerHTML=img.dataset.stock?illustration(p):stockCover(p,!!figure);
  }
},true);
function illustration(p){
  const id='cnSky'+(++serial);
  const trees=(x,n,color)=>Array.from({length:n},(_,i)=>{
    const size=0.4+((i*17)%13)/16;
    return `<path transform="translate(${x+i*13} ${122+Math.sin(i)*6}) scale(${size})" fill="${color}" d="M-2 4v-7h-13l7-12h-5l8-13h-4l9-24 10 24H6l8 13H9l7 12H2v7Z"/>`;
  }).join('');
  if(p.topic!=='업계 소식') {
    const art={
      '보험':['#d3eeed','#0e796e','<path d="M0-46C16-32 31-34 39-31Q44 22 0 48Q-46 23-39-31Q-13-34 0-46Z"/><path d="M-16 0-4 12 18-11" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round"/>'],
      '세금':['#ffe8c0','#b35f2c','<rect x="-33" y="-44" width="66" height="88" rx="8"/><path stroke="white" stroke-width="10" d="M-22-22h44M-22 3h10m7 0H5m7 0h10M-22 22h10m7 0H5m7 0h10"/>'],
      '법과 제도':['#e2e9ff','#4568a6','<path d="M-49-20 0-48l49 28v7h-98ZM-47 30h94v10h-94Z"/><path stroke="currentColor" stroke-width="12" d="M-32-7v31M-11-7v31M11-7v31M32-7v31"/>']
    }[p.topic];
    if(art)return `<svg class="cn-art" viewBox="0 0 400 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path fill="${art[0]}" d="M0 0h400v180H0z"/><circle cx="200" cy="92" r="71" fill="#fff" opacity=".52"/><path fill="${art[1]}" opacity=".15" d="M0 110q120-85 214 15T400 55v125H0Z"/><g transform="translate(200 90) rotate(-8)" fill="${art[1]}" color="${art[1]}">${art[2]}</g><path fill="#fff" d="m246 25 4 12 12 4-12 3-4 12-4-12-11-3 11-4zM140 120l3 8 8 3-8 3-3 8-3-8-8-3 8-3z"/></svg>`;
  }
  return `<svg class="cn-art" viewBox="0 0 400 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="#79bbcf"/><stop offset=".57" stop-color="#ffe2ae"/><stop offset="1" stop-color="#fff5d7"/></linearGradient></defs>
  <path fill="url(#${id})" d="M0 0h400v180H0z"/><circle cx="132" cy="68" r="31" fill="#fff4cc"/>
  <path fill="#fff" opacity=".43" d="M-5 47q42-1 75 5l-76 2M99 78l78-6 50 4zM300 28l73-7 44 9z"/>
  <path fill="#7ba4aa" d="M0 92 46 52 63 63 93 80 123 91 179 75 209 53 221 60 260 35 289 65 314 71 370 45 400 29V153H0Z"/>
  <path fill="#e2f0ee" d="m180 75 29-22 12 7 39-25 29 30-26-15-4 10-8-5-32 15-11-6zM17 76l29-24 24 16-19-6-8 5-3-4Z"/>
  <path fill="#467a83" d="M0 62Q60 71 117 103T278 83Q330 60 400 62V160H0Z"/>
  ${trees(-5,9,'#245668')}${trees(233,15,'#235462')}
  <path fill="#81b29c" d="M0 125Q97 91 224 111T400 88V180H0Z"/>
  <path fill="#d8ede2" d="M0 125Q60 113 106 121T232 124Q298 118 400 98V180H0Z"/>
  <path fill="#418978" d="M0 163Q104 115 214 129T400 115V180H0Z"/>
  <path fill="#8ac59b" d="M35 180Q130 119 310 140Q384 151 411 136V180Z"/>
  <path fill="#f7f3d5" d="M70 147q24-14 51-9t-30 9q-37 6-21 0Z"/>
  <ellipse cx="285" cy="151" rx="10" ry="2.7" fill="#144f47"/><path stroke="#438a73" stroke-width="3" d="m285 152 76 28"/>
  <path stroke="#123d46" stroke-width="3.2" d="M285 151V26"/><path fill="#e85436" d="M286 30q20-9 37 0t34 4q-13 10-11 16l11 7q-22 6-38-2t-33 1Z"/><path fill="#bf4425" d="M322 30q5 16 0 26l-6-2q5-16 0-26Z"/>
  ${trees(-5,4,'#143d47')}${trees(371,3,'#163e46')}
  <path fill="#183f43" d="M0 106Q50 118 70 161l69 19H0ZM400 102q-26 21-41 57l-48 21h89Z"/>
  <g stroke="#345866" fill="none" stroke-width="1.8" stroke-linecap="round"><path d="M176 35q6-2 10 3 3-6 9-6M199 23q4 0 6 3 2-4 6-4"/></g></svg>`;
}
let large=false;
let dialog,main,nav,head,notice,data,owner,prefs,view,stack,seq=0,poll,timer;
const settings=()=> 'caddie.news.1.'+owner;
function initPrefs(){
  owner=typeof meState==='object'?meState?.user?.id:null;
  openClipMemory();
  let v;
  try{if(owner)v=JSON.parse(localStorage.getItem(settings()));}catch{}
  prefs={};
  for(const k of ['save','follow','hide','shorts','wide','clipHidden','channelMuted']) prefs[k]=new Set(Array.isArray(v?.[k])?v[k]:[]);
}
function persist(onFail=toast,redraw=true){
  if(redraw&&clipSession?.homeList)clipSession.homeList.dirty=true;
  if(owner)try{localStorage.setItem(settings(),JSON.stringify(prefs,(_,v)=>v instanceof Set?[...v]:v));return;}catch{}
  onFail('이 창을 닫을 때까지만 기억해요.');
}
function toast(t){
  // 설치형 전체화면에서는 main 바깥의 알림이 보이지 않는다.
  if(document.fullscreenElement===main&&notice.parentNode!==main)main.append(notice);
  notice.textContent=t;clearTimeout(timer);timer=setTimeout(()=>notice.textContent='',2100);
}
const bookmark=p=>btn('save:'+p.id,svg('save',prefs.save.has(p.id)),prefs.save.has(p.id)?'저장 취소':'기사 저장','cn-book'+(prefs.save.has(p.id)?' picked':''));
const archiveDate=p=>p.archive&&p.src?.[0]?.date?'원문 '+e(p.src[0].date.replaceAll('-','.')):'';
const meta=p=>`<div class="cn-meta"><b>${e(p.topic)}</b><span>${e(p.status)}</span>${archiveDate(p)||since(p.at)}</div>`;
function sources(p){
  const policy=p.src.some(s=>s.u.startsWith('https://www.korea.kr/'))?
    '<p class="cn-note">정책브리핑 원문을 바탕으로 캐디 총무가 재구성했습니다. <a target="_blank" rel="noopener noreferrer" href="https://www.korea.kr/guide/copyRight.do">저작권정책</a></p>':'';
  return `<section class="cn-section"><h3>근거 원문 <small>${p.src.length}</small></h3>${p.src.map(s=>`<a class="cn-src" target="_blank" rel="noopener noreferrer" href="${e(s.u)}"><span><b>${e(s.by)}</b> ${e(s.date)}<strong>${e(s.t)}</strong></span>${svg('out')}</a>`).join('')}${policy}</section>`;
}
function row(p,hero=false){
  const lead=hero?cover(p):'';
  return `<article class="${hero?'cn-lead':'cn-row'}">${btn('read:'+p.id,lead+`<div>${meta(p)}<h2>${e(p.title)}</h2></div>`+(hero?'':cover(p)),'','cn-story')}
    ${hero?`<p class="cn-impact"><b>근무 참고</b> ${e(p.short)}</p>`:''}
    <div class="cn-actions">${btn('sources:'+p.id,svg('layers')+(p.src.length>1?'관련 원문 '+p.src.length+'건':'근거 원문 보기')+svg('next'))}
    ${!hero&&view.page==='feed'?btn('hide:'+p.id,svg('hide'),'이 기사 숨기기'):''}${bookmark(p)}</div></article>`;
}
// 숫자를 본문에서 추측하지 않고 편집자가 입력한 비교만 표시한다.
function comparison(p){
  const rows=p.cmp.filter(c=>c.some(Boolean));
  if(!rows.length)return '';
  if(rows.length!==2||rows.some(c=>!c[0]||!c[1]))return rows.map(c=>'<p>'+c.filter(Boolean).map(e).join(' · ')+'</p>').join('');
  const compact=rows.every(c=>c[0].length<=12&&c[1].length<=9&&!c[2]);
  return '<dl class="cn-compare'+(compact?' compact':'')+'">'+rows.map(([k,v,n])=>
    '<div><dt>'+e(k)+'</dt><dd>'+e(v).replace(/^(\d[\d,.]*)([^\d.,].*)$/,'$1<small>$2</small>')+(n?'<span>'+e(n)+'</span>':'')+'</dd></div>').join('')+'</dl>';
}
function headline(title){
  // 짧은 제목은 쉼표 양쪽을 한 덩어리로 유지한다. 숫자의 자릿점은 그대로 둔다.
  const parts=title.split(/,\s+/);
  if(parts.length===2&&parts.every(t=>t.length>=5&&t.length<=17))
    return parts.map((t,i)=>'<span class="cn-phrase">'+e(t)+(i?'':',')+'</span>').join(' ');
  return e(title);
}
const summaryIcon='<svg width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 4h14M3 10h14M3 16h8"/></svg>';
function briefRows(p){
  const rows=p.digest?.length?p.digest:[['주요 내용',p.sum||p.title],['내 근무',p.why[0]||p.link],['확인할 점',p.short]];
  const highlight=s=>String(s).split(/(\d[\d,.]*(?:만원|개월|시간|곳|명|팀|%|일|원|회))/g)
    .map((part,i)=>i%2?'<strong>'+e(part)+'</strong>':e(part)).join('');
  return rows.map(([k,v])=>'<li><b>'+e(k)+'</b><span>'+highlight(v)+'</span></li>').join('');
}
// 핵심 요약과 전문은 별도 화면이다. 전문은 인용문과 출처를 우선하고
// 보조 항목에서 같은 문장만 제외한다. 소수점, 부호, 금액과 단위는 보존한다.
function fullText(p){
  const key=x=>x.normalize('NFC').replace(/\s+/g,'').replace(/[“”‘’"']/g,'').replace(/[.。]+$/,'');
  const seen=new Set(p.body.flatMap(b=>b.p.map(key)));
  function take(x){
    if(!x)return false;
    const k=key(x);
    if(!k||seen.has(k))return false;
    seen.add(k);
    return true;
  }
  const short=take(p.short)?p.short:'';
  const lead=!p.cmp.length&&take(p.sum)?p.sum:'';
  const todo=p.todo.filter(take);
  const why=p.why.filter(take);
  return {short,lead,todo,why};
}
function article(p){
  const {short,lead,todo,why}=fullText(p);
  const impact='<span>캐디가 확인할 점</span><span>'+e(p.link)+(why.length?svg('down'):'')+'</span>';
  const top=why.length?'<details><summary>'+impact+'</summary>'+why.map(x=>'<p>'+e(x)+'</p>').join('')+'</details>':'<div class="cn-plain">'+impact+'</div>';
  const pub=new Date(p.at+32400000);
  return `<article class="cn-detail">
    <div class="cn-rubric"><b>${e(p.topic)}</b><span>${e(p.status)}</span>
      <button type="button" class="cn-switch" data-cn="digest" aria-pressed="false" aria-controls="cn-summary cn-full">${summaryIcon}핵심 요약</button>
    </div>
    <h2>${headline(p.title)}</h2>
    <div class="cn-by"><span>캐디 총무 편집팀<i></i>${archiveDate(p)||pub.getUTCFullYear()+'. '+(pub.getUTCMonth()+1)+'. '+pub.getUTCDate()+'.'}${p.edited?' 수정':''}</span>
    ${btn('refs','원문 '+p.src.length+'건'+svg('down'),'근거 원문 '+p.src.length+'건으로 이동')}</div>
    ${cover(p,true)}
    <section id="cn-summary" class="cn-briefing" aria-label="핵심 요약" hidden><ol>${briefRows(p)}</ol>
      ${btn('full','기사 전문 읽기'+svg('next'))}
    </section>
    <div id="cn-full" class="cn-full">
    <div class="cn-check">${top}${short?'<strong>'+e(short)+'</strong>':''}</div>
    ${lead?'<p>'+e(lead)+'</p>':''}
    ${p.me.map(([k,v])=>'<p><b>'+e(k)+'</b> · '+e(v)+'</p>').join('')}
    ${p.steps.length?'<ol>'+p.steps.map(x=>'<li class="'+x.s+'">'+e(x.t)+' · '+e(x.d)+'</li>').join('')+'</ol>':''}
    ${p.body.map((b,i)=>'<section class="cn-copy">'+(b.h?'<h3>'+e(b.h)+'</h3>':'')+(!i?comparison(p):'')+b.p.map(x=>'<p>'+e(x)+'</p>').join('')+'</section>').join('')}
    ${todo.length?'<section class="cn-todo"><h3>근무 전 확인 사항</h3>'+todo.map(x=>'<p>'+svg('check')+'<span>'+e(x)+'</span></p>').join('')+'</section>':''}
    </div>${sources(p)}${p.topic==='업계 소식'?'':'<p class="cn-note">적용 조건은 원문과 담당 기관에서 확인해 주세요.</p>'}
    </article>`;
}
const empty=(t,d='',action='')=>`<div class="cn-empty">${svg('feed')}<strong>${t}</strong>${d}${action}</div>`;
const tabs=[['feed','추천','feed'],['list','헤드라인','list'],['follow','관심','star'],['saved','저장','save']];
function feed(){
  const page=view.page, all=data.posts, list=all.filter(x=>!prefs.hide.has(x.id));
  const following=x=>prefs.follow.has(x.topic);
  if(page==='saved')return all.filter(x=>prefs.save.has(x.id)).map(p=>row(p)).join('')||empty('저장한 기사가 없어요','책갈피를 눌러 나중에 다시 읽어 보세요.');
  if(!all.length)return empty('아직 올라온 소식이 없어요','확인을 마친 소식부터 여기에 소개할게요.');
  const options=topics.filter(t=>all.some(p=>p.topic===t));
  if(page==='follow')return '<h2 class="cn-h">관심 주제</h2><div class="cn-pills">'+options.map(t=>btn('follow:'+t,svg(prefs.follow.has(t)?'check':'plus')+t,'',prefs.follow.has(t)?'picked':'')).join('')+'</div>'+
    (list.filter(following).map(p=>row(p)).join('')||(prefs.follow.size?empty('지금 볼 수 있는 관심 소식이 없어요','추천에서 숨긴 기사를 다시 표시할 수 있어요.'):empty('관심 주제를 골라 보세요','선택한 주제의 소식을 모아서 볼 수 있어요.')));
  if(page==='list')return '<div class="cn-pills">'+['전체',...options].map(t=>btn('filter:'+t,t,'',(view.filter||'전체')===t?'picked':'')).join('')+'</div>'+
    all.filter(p=>!view.filter||view.filter==='전체'||p.topic===view.filter).map(p=>row(p)).join('');
  const [first,...rest]=list.sort((a,b)=>Number(following(b))-Number(following(a)));
  return (first?'<div class="cn-kicker"><b>추천 소식</b><span></span>'+date(Date.now())+' '+day(Date.now())+'</div>'+row(first,true)+
    (rest.length?'<h2 class="cn-h">놓치지 마세요</h2>'+rest.map(p=>row(p)).join(''):''):empty('추천 소식을 모두 숨겼어요'))+
    (prefs.hide.size?btn('reset','숨긴 기사 다시 보기','','cn-quiet'):'');
}
function searchResults(){
 if(!data?.posts)return '';
 const q=view.q.trim().toLowerCase();
 return (q?data.posts.filter(p=>[p.topic,p.title,p.short,p.sum,...p.src.map(s=>s.by)].join(' ').toLowerCase().includes(q)):data.posts)
    .map(p=>row(p)).join('')||empty('일치하는 소식이 없어요','다른 검색어로 찾아보세요.');
}
function admin(){
  const draft=d=>btn('edit:'+d.id,'<span>'+(d.auto?'<small>'+(d.auto.kind==='press'?'언론 보도':'정책뉴스')+' · 검토 대기</small><br>':'')+e(d.title)+'</span>'+svg('next'),'','cn-tool')+btn('preview:'+d.id,'기사 미리보기'+svg('next'),d.title+' 미리보기','cn-quiet');
  const info=data.automation, stats=info?.stats;
  const watch=stats?.press?.manual||[];
  const pressInfo=stats?.press?'<div class="cn-press"><strong>언론 후보 '+stats.press.found+'건 · 정책 후보 '+(stats.policy?.found||0)+'건</strong>'+
    '<p>'+(stats.selected==='press'?'언론 보도 선택':stats.selected==='policy'?'정책뉴스 선택':'선택한 기사 없음')+
    (stats.press.grouped?' · 같은 사건 '+(stats.press.grouped+1)+'건 묶음':'')+
    (stats.rejected?' · 대조 제외 '+stats.rejected+'건':'')+
    (stats.failed?' · 접근 실패 '+stats.failed+'건':'')+'</p></div>':'';
  const manual=watch.length?'<details><summary>직접 확인할 보도 '+watch.length+'건</summary>'+
    watch.map(x=>'<a class="cn-src" href="'+e(x.u)+'" target="_blank" rel="noopener noreferrer"><span>'+e(x.by)+' · '+e(x.date)+'<strong>'+e(x.reason)+'</strong></span>'+svg('out')+'</a>').join('')+'</details>':'';
  const report=info?.autoEnabled?'<section class="cn-key"><h3>'+(info.autoPublish?'자동 게시 중<span>오늘 '+Number(info.published||0)+' / '+Number(info.dailyMax||1)+'건</span>':'자동 수집<span>오전 5~7시</span>')+'</h3>'+
    (info.local?'<p>오전 5시·9시, 정오, 오후 3시·6시에 새 소식을 찾아요. 배치표 판독이 먼저예요.</p>':info.autoPublish?'<p>오전 5시부터 새 기사를 찾아요. 새 소식이 없으면 정오와 오후 6시에 다시 확인해요.</p>':'')+
    (info.started?'<small>'+new Date(info.started).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})+' · 한국 시간</small>':'')+
    '<p>'+e(info.message||'첫 수집을 기다리고 있어요.')+'</p>'+
    pressInfo+(stats?'<small>목록 '+stats.lists+'개 · 후보 '+stats.found+'건 · 중복 제외 '+stats.duplicates+'건 · 작성 도구 '+info.calls+'회</small>':'')+'</section>':'';
  return report+videoAdmin()+manual+btn('new','직접 작성'+svg('plus'),'','cn-primary')+
    (data.enabled?`<details><summary>직접 요청으로 초안 만들기 · 오늘 ${data.left}회 남음</summary>
    <form id="cn-auto"><label>기사 주제<input required name="q" maxlength="300"></label><label>참고 주소 (한 줄에 하나씩)<textarea name="links"></textarea></label>
    <p class="cn-note">직접 요청은 배치표 판독과 같은 계정의 사용량을 씁니다. 공개 자료만 입력해 주세요.</p><button class="cn-primary" ${data.writing||!data.left?'disabled':''}>작성 요청</button></form></details>`:'')+
    (data.writing?'<p>작성 중 · '+e(data.writing)+'</p>':'')+(data.err?'<p>'+e(data.err)+'</p>':'')+
    '<h2 class="cn-h">검토 대기 '+data.drafts.length+'</h2>'+data.drafts.map(draft).join('')+
    '<h2 class="cn-h">게시 중 '+data.posts.length+'</h2>'+data.posts.map(p=>
      '<section class="cn-published">'+btn('read:'+p.id,'<span>'+e(p.title)+'</span>'+svg('next'),'','cn-tool')+
      '<div>'+btn('photo:'+p.id,p.photo?'사진 변경':'사진 추가',p.title+' 사진 관리','cn-quiet')+btn('remove:'+p.id,'게시 내리기',p.title+' 게시 내리기','cn-quiet')+
      btn('delete:'+p.id,'기사 삭제',p.title+' 기사 삭제','cn-quiet cn-delete')+'</div></section>').join('');
}
function photoInput(d){
  return '<label class="cn-file">대표 사진<input type="file" name="picture" accept="image/*"></label>'+
    '<p class="cn-note">직접 찍었거나 사용 허락을 받은 사진을 선택해 주세요.</p>'+
    '<img hidden class="cn-preview" alt="선택한 대표 사진">'+
    (d.photo?'<label class="cn-confirm"><input type="checkbox" name="removePhoto">기존 사진 대신 자료사진 사용</label>':'');
}
function editor(d){
  const label=(t,field)=>'<label>'+t+field+'</label>';
  const select=(k,t,list)=>label(t,'<select name="'+k+'">'+list.map(x=>'<option '+(x===d[k]?'selected':'')+'>'+x+'</option>').join('')+'</select>');
  const input=(k,t,max,value=d[k],required=true)=>label(t,'<input name="'+k+'" maxlength="'+max+'" value="'+e(value)+'" '+(required?'required':'')+'>');
  const text=(k,t,v,required=false)=>label(t,'<textarea name="'+k+'" '+(required?'required':'')+'>'+e(v)+'</textarea>');
  const src=(s,i)=>'<fieldset><legend>원문 '+(i+1)+'</legend>'+input('by','기관·매체명',40,s.by||'',!i)+input('t','원문 제목 또는 주제',120,s.t||'',!i)+input('u','HTTPS 주소',500,s.u||'',!i)+
    label('발행일','<input type="date" name="date" value="'+e(s.date)+'">')+(s.u?'<a href="'+e(s.u)+'" target="_blank" rel="noopener noreferrer">원문 대조하기 ↗</a>':'')+'</fieldset>';
  return '<form id="cn-edit">'+(d.digest?.length?'<details><summary>저장된 핵심 요약 미리보기</summary><section class="cn-briefing"><ol>'+briefRows(d)+'</ol></section></details>':'')+(d.photo?cover(d,true):'')+photoInput(d)+(d.notes||[]).map(n=>'<p class="cn-key">'+e(n)+'</p>').join('')+
    input('title','기사 제목',60)+select('topic','주제',topics)+select('status','진행 상태',statuses)+select('link','캐디 적용 범위',links)+
    input('short','캐디에게는',80)+input('sum','핵심 사실 한 문장 (요약에 사용)',200,d.sum||'',false)+text('why','판단 근거 (한 줄씩)',(d.why||[]).join('\n'))+
    text('body','본문 (소제목 앞에 # 표시)',(d.body||[]).map(b=>(b.h?'# '+b.h+'\n':'')+b.p.join('\n')).join('\n'),true)+
    text('todo','지금 할 일',(d.todo||[]).join('\n'))+
    (d.me||[]).map(([k,v])=>'<fieldset><legend>캐디에게 달라지는 점</legend>'+input('category','항목',8,k)+input('impact','내용',90,v)+'</fieldset>').join('')+
    (d.steps||[]).map(x=>'<fieldset><legend>진행 단계</legend>'+input('step','단계',16,x.t)+input('when','시기',34,x.d,false)+label('진행 상황','<select name="stage">'+['done','now','todo'].map((k,i)=>'<option value="'+k+'" '+(k===x.s?'selected':'')+'>'+['완료','현재','예정'][i]+'</option>').join('')+'</select>')+'</fieldset>').join('')+
    '<details'+(d.cmp?.length?' open':'')+'><summary>두 항목 비교하기</summary>'+[0,1].map(i=>input('compare','비교 '+(i+1)+' (항목 | 수치 | 설명)',185,d.cmp?.[i]?.join(' | ')||'',false)).join('')+'</details>'+
    '<details><summary>허용된 원문 사이트</summary>'+data.hosts.map(e).join(' · ')+'</details><div id="cn-refs">'+(d.src?.length?d.src:[{}]).map(src).join('')+'</div>'+
    btn('more','원문 추가'+svg('plus'),'','cn-quiet')+(d.id?'<label class="cn-confirm"><input type="checkbox" name="confirmed" required>원문과 적용 범위를 직접 대조했습니다.</label>':'')+
    (d.id?btn('amend','수정한 초안 저장','','cn-quiet'):'')+'<p role="alert"></p><button class="cn-primary">'+(d.id?'확인하고 게시':'초안 저장')+'</button>'+(d.id?btn('drop:'+d.id,'초안 삭제','','cn-quiet'):'')+'</form>';
}
function render(y=0,homeList=null){
  if(keptClipRoot&&view.page!=='clip'&&(view.page!=='play'||clips().some(v=>v.id===view.id&&v.short)))releaseClipRoot();
  if(notice?.parentNode===main)dialog.append(notice);
  dialog.querySelector('.cn-card-menu')?.close();
  clearTimeout(poll);
  stopHeadlines();
  // 검색·채널 전환 중에는 목록만 교체해 재생을 유지한다.
  const library=clipSession?.mini&&view.page==='clip'&&main.querySelector('.cn-library');
  if(library){
    library.outerHTML=libraryHome();
    if(!view.id)bindLibraryPull(main.firstElementChild);
    main.scrollTop=y;
    if(view.libraryPos)restoreLibrary(view.libraryPos);
    main.resetClipBar?.();
    return;
  }
  releasePlayer();
  releaseReels?.();releaseReels=null;
  const {page,id}=view;
  releaseManual?.();releaseManual=null;
  const previous=dialog.dataset.section;
  dialog.dataset.section=page;
  dialog.classList.toggle('cn-wide-mode',page==='play'&&clips().some(v=>v.id===id&&!v.short));
  const sections={edition:'광장',continued:'이어서 볼 소식',clip:'캐디 클립',play:'영상 재생'};
  head.hidden=!!sections[page];
  dialog.classList.toggle('cn-edition',head.hidden);
  dialog.setAttribute('aria-label',sections[page]||(page==='manual'?'근무 수칙':'오늘의 뉴스'));
  dialog.classList.toggle('cn-manual',page==='manual');
  if(page==='manual'){showManual();return;}
  if(head.hidden)return plazaRender(page,id,y,previous,homeList);
  const p=data?.posts?.find(x=>x.id===id);
  const d=data?.drafts?.find(x=>x.id===id);
  const tab=tabs.find(t=>page===t[0]);
  const preview=page==='preview'&&data?.admin&&d;
  dialog.classList.toggle('cn-large',large&&(page==='read'||!!preview));
  const label={read:'오늘의 뉴스',preview:'미게시 시안',sources:'관련 원문',search:'기사 검색',admin:'뉴스 관리',edit:'초안 검토',new:'새 기사',photo:'대표 사진'};
  head.classList.toggle('cn-mast',page==='read'||page==='feed'||!!preview);
  head.innerHTML=btn('back',svg('back'),'뒤로')+'<h1>'+(label[page]||(page==='feed'?'오늘의 뉴스':tab?.[1]||'오늘의 뉴스'))+'</h1><div class="cn-tools">'+
    (tab&&data?.admin?btn('admin',svg('edit'),'뉴스 관리'):'')+(preview||p&&page==='read'?btn('size','<span>가</span>가',large?'기본 글자 크기':'글자 크게','cn-size'):'')+(tab?btn('search',svg('search'),'기사 검색'):p?bookmark(p):'')+'</div>';
  nav.hidden=!tab;
  nav.innerHTML=tab?tabs.map(([k,t,i])=>btn('tab:'+k,svg(i,(i==='save'||i==='star')&&k===page)+t,'',k===page?'picked':'')).join(''):'';
  nav.querySelector('.picked')?.setAttribute('aria-current','page');
  let content='';
  if(!data)content=empty('소식을 불러오는 중이에요');
  else if(data.error)content=empty('뉴스를 불러오지 못했어요','연결 상태를 확인해 주세요.',btn('reload','다시 시도','','cn-quiet'));
  else if(tab)content=feed();
  else if(page==='search')content='<label class="cn-query">'+svg('search')+'<input aria-label="기사 검색" placeholder="제목, 주제, 매체 검색" type="search" value="'+e(view.q)+'"></label><div id="cn-results">'+searchResults()+'</div>';
  else if(page==='photo'&&data.admin&&p)content='<h2 class="cn-title">'+e(p.title)+'</h2>'+cover(p,true)+
    '<form id="cn-picture">'+photoInput(p)+'<p role="alert"></p><button class="cn-primary">사진 저장</button></form>';
  else if(page==='read'&&p)content=article(p);
  else if(preview)content=article(d);
  else if(page==='sources'&&p)content='<h2 class="cn-title">'+e(p.title)+'</h2>'+btn('read:'+p.id,'캐디에게 미치는 영향 읽기'+svg('next'),'','cn-tool')+sources(p);
  else if(page==='admin'&&data.admin){
    content=admin();
    if(data.writing)poll=setTimeout(()=>load(),10000);
  }else if(data.admin&&(page==='new'||(page==='edit'&&d))) content=editor(d||{topic:'업계 소식',status:'소식',link:'간접 영향'});
  else content=empty('현재 볼 수 없는 기사예요','',btn('back','돌아가기','','cn-quiet'));
  main.innerHTML=content;
  main.scrollTop=y;
}
// 재생 화면 뒤의 홈 목록 한 개만 보관해 접을 때 수백 개의 카드를 다시 만들지 않는다.
const myLists=['history','bookmarks','likes'];
const canDockInto=page=>page?.page==='clip'&&(!page.id||myLists.includes(page.id));
function takeClipHome(){
  if(!canDockInto(view))return null;
  const root=main.querySelector('.cn-library');
  return root&&{root,source:data};
}
function navigate(page,id,extra={}){
  notice.textContent="";
  const homeList=page==='play'?takeClipHome():null;
  stack.push({...view,y:main.scrollTop,left:main.querySelector('.cn-strip')?.scrollLeft,deck:plazaOrder,
    libraryPos:view.page==='clip'?rememberLibrary():null});
  if(page==='clip'&&!id)plazaOrder=new Map();
  const order=page==='play'?(view.page==='clip'?playbackOrder(id):clips().filter(v=>!clipExcluded(v))).map(v=>v.id):null;
  const resume=page==='play'&&view.page==='clip'&&(view.id==='history'||view.filter==='my')?clipMemory?.progress?.get(id):null;
  view={page,id,q:'',order,...extra};
  if(resume&&resume[0]>=5&&resume[0]<resume[1]*.95&&resume[1]-resume[0]>5)view.resumeAt=resume[0];
  if(page==='play'&&data?.videos?.some(v=>v.short&&v.id===id))startReelOrder(id);
  pushClipHistory();
  render(0,homeList);
  (main.querySelector('.cn-query input')||main).focus({preventScroll:true});
}
async function api(action,body,signal){
  const r=await fetch(action?'/api/admin/news/'+action:'/api/news',action?
    {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store',signal});
  const j=await r.json();
  if(!r.ok||!j.ok)throw Error(j.why||'처리하지 못했어요. 다시 시도해 주세요.');
  return j;
}
async function load(){
  const token=++seq, startView=view;
  try{const next=await api();if(token===seq){data=next;if(startView===view||!['edit','new','photo','manual'].includes(view.page))render(view.page==='edition'?main.scrollTop:0);}}
  catch{if(token===seq){data={error:true};if(view.page!=='manual')render();}}
}
async function change(action,body,form){
  if(dialog.hasAttribute('aria-busy'))return;
  const target=dialog, active=view;
  target.setAttribute('aria-busy','true');
  try{
    await api(action,body);
    if(target!==dialog)return;
    if(view===active&&['edit','new','photo'].includes(view.page))history.back();
    await load();
    toast(({photo:'대표 사진을 저장했어요',draft:'요청을 저장했어요',drop:'초안을 삭제했어요',remove:'게시를 내렸어요',deleteVideo:'클립을 삭제했어요',delete:'기사를 삭제했어요',publish:'게시했어요'})[action]);
  }catch(err){
    const warning=form?.querySelector('[role=alert]');
    if(warning){warning.textContent=err.message;warning.scrollIntoView({block:'nearest'});}
    else toast(err.message);
  }finally{target.removeAttribute('aria-busy');}
}
const lines=s=>s.split('\n').map(x=>x.trim()).filter(Boolean);
function submit(ev){
  ev.preventDefault();
  sendForm(ev.target);
}
async function choosePhoto(input){
  const file=input.files[0],f=input.form,preview=f.querySelector('.cn-preview'),warning=f.querySelector('[role=alert]');
  warning.textContent='';preview.hidden=true;preview.removeAttribute('src');
  const remove=f.elements.removePhoto;
  if(remove){remove.checked=false;remove.disabled=!!file;}
  if(!file)return;
  const url=URL.createObjectURL(file);
  try{
    const img=new Image();img.src=url;await img.decode();
    if(!f.isConnected||input.files[0]!==file)return;
    const scale=Math.min(1,1600/Math.max(img.naturalWidth,img.naturalHeight));
    const c=document.createElement('canvas');
    c.width=Math.max(1,Math.round(img.naturalWidth*scale));c.height=Math.max(1,Math.round(img.naturalHeight*scale));
    const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);
    let jpeg=c.toDataURL('image/jpeg',0.85);
    if(jpeg.length>2000000)jpeg=c.toDataURL('image/jpeg',0.68);
    if(!jpeg.startsWith('data:image/jpeg;')||jpeg.length>2000000)throw Error();
    preview.src=jpeg;preview.hidden=false;
  }catch{
    if(input.files[0]===file){
      input.value='';if(remove)remove.disabled=false;
      warning.textContent='사진을 읽지 못했어요. 다른 사진을 선택해 주세요.';
    }
  }finally{URL.revokeObjectURL(url);}
}
function sendForm(f,amend=false){
  const fd=new FormData(f), fields=Object.fromEntries(fd);
  if(f.id==='cn-auto')return change('draft',{q:fields.q,links:lines(fields.links)},f);
  const upload=f.querySelector('.cn-preview')?.getAttribute('src')||undefined;
  if(f.elements.picture?.files.length&&!upload)return toast('사진 미리보기가 뜬 뒤 저장해 주세요.');
  if(f.id==='cn-picture'){
    if(!upload&&!fields.removePhoto)return toast('사진을 먼저 선택해 주세요.');
    return change('photo',{id:view.id,upload,removePhoto:fields.removePhoto==='on'},f);
  }
  const body=[];
  for(const line of lines(fields.body)){
    if(/^# /.test(line))body.push({h:line.slice(2),p:[]});
    else {if(!body.length)body.push({h:'',p:[]});body.at(-1).p.push(line);}
  }
  const info={
    me:fd.getAll('category').map((k,i)=>[k,fd.getAll('impact')[i]]),
    steps:fd.getAll('step').map((t,i)=>({t,d:fd.getAll('when')[i],s:fd.getAll('stage')[i]})),
    cmp:fd.getAll('compare').filter(x=>x.trim()).map(x=>x.split('|').map(t=>t.trim()))
  };
  const src=fd.getAll('u').map((u,i)=>({u:u.trim(),t:fd.getAll('t')[i],by:fd.getAll('by')[i],date:fd.getAll('date')[i]})).filter(x=>x.u||x.by||x.t);
  if(info.cmp.length&&(info.cmp.length!==2||info.cmp.some(c=>!c[0]||!c[1]||c.length>3||c.some(v=>v.length>60)))){
    f.querySelector('[role=alert]').textContent='비교할 항목 두 개를 각각 항목 | 수치 순서로 적어 주세요. 칸마다 60자까지 쓸 수 있어요.';return;
  }
  const {topic,status,link,title,short,sum}=fields;
  const post={...info,topic,status,link,title,short,sum,body,src,why:lines(fields.why),todo:lines(fields.todo)};
  change(!amend&&view.id?'publish':'draft',{id:view.id,post,upload,removePhoto:fields.removePhoto==='on',confirmed:fields.confirmed==='on'},f);
}
function handle(ev){
  let b=ev.target.closest('[data-cn]');if(!b)return;
  const [act,id]=b.dataset.cn.split(':');
  // 넘기는 중 댓글을 열 때 화면과 댓글 대상이 서로 다른 쇼츠가 되지 않게 한다.
  if(releaseReels?.commit?.()&&!b.isConnected){
    if(id)return;
    b=main.querySelector('.cn-player [data-cn="'+act+'"]');
    if(!b)return;
  }
  handleAction(ev,b,act,id);
  // Android 뒤로가기가 기본 전체화면을 닫아도 다음 영상 선택에서 다시 준비한다.
  // 추천·이전·다음은 iframe을 재사용하므로 최초 재생과 같은 경로로 처리한다.
  if(ev.isTrusted&&['play','watchWide','prevClip','nextClip','miniOpen'].includes(act)){
    clipSession?.startCinema?.();
  }
}
function handleAction(ev,b,act,id){
  if(act==='ytDraft')return beginDraft(b);
  if(act==='ytComments')return openComments();
  if(act==='ytSort'){
    const panel=b.closest('[data-order]');
    if(panel.dataset.order===id)return;
    panel.dataset.order=id;
    for(const option of panel.querySelectorAll('.cn-sort button'))option.setAttribute('aria-pressed',String(option===b));
    const list=panel.querySelector('.cn-thread');
    list.innerHTML=commentMore();
    list.scrollTop=0;
    return loadComments(list.firstElementChild);
  }
  if(act==='ytInfo'){
    const info=b.closest('[data-order]').querySelector('.cn-sort-info');
    info.hidden=!info.hidden;
    b.setAttribute('aria-expanded',String(!info.hidden));
    return;
  }
  if(act==='ytText'){
    const expanded=b.getAttribute('aria-expanded')==='true';
    b.previousElementSibling.classList.toggle('cn-folded',expanded);
    b.setAttribute('aria-expanded',String(!expanded));
    b.textContent=expanded?'자세히 보기':'접기';
    return;
  }
  if(act==='ytMore')return loadComments(b);
  if(act==='ytReplies'){
    const replies=b.nextElementSibling;
    replies.hidden=!replies.hidden;
    b.setAttribute('aria-expanded',String(!replies.hidden));
    if(!replies.hidden&&replies.firstElementChild?.dataset.cn==='ytMore')loadComments(replies.firstElementChild);
    return;
  }
  if(act==='rotateNews'){
    view.newsPaused=!view.newsPaused;
    b.setAttribute('aria-label',rotationLabel(view.newsPaused));
    b.innerHTML=rotationIcon(view.newsPaused);
    syncHeadlines();
    return;
  }
  if(act.startsWith('short'))return shortAction(act,id,b);
  if(act==='wideShare'&&view.page==='play'){
    const v=clips().find(x=>x.id===view.id&&!x.short);
    if(v)return shareClip(v,b);
    return;
  }
  if(act==='expandWide')return clipSession?.expand?.();
  if(act==='miniDown')return dockVideo();
  if(act==='retryClip')return clipSession?.retry?.();
  if(act==='miniOpen'||act==='miniClose')return undockVideo(act==='miniClose');
  if(act==='play'&&clipSession?.mini?.id===id)return undockVideo();
  if(act==='watchTab'||act==='watchMore'){
    if(view.page!=='play')return;
    if(act==='watchTab'){view.watchTab=id;view.watchLimit=12;}
    else view.watchLimit=(view.watchLimit||12)+12;
    refreshSuggestions();return;
  }
  if(act==='shrinkWide')return clipSession?.shrink?.();
  if(act==='continueNews')return navigate('continued');
  if(act==='prevClip'||act==='nextClip')return cycleClip(act==='prevClip'?-1:1);
  if(act==='watchWide'&&view.page==='play'&&clips().some(v=>v.id===id&&!v.short)){
    selectClip(id);return;
  }
  const menu=b.closest('.cn-card-menu');
  if(menu&&act!=='whyClip')menu.close();
  if(act==='closeClipMenu')return;
  if(act==='clipMenu')return clipMenu(clips().find(v=>v.id===id));
  if(act==='whyClip')return whyClip(clips().find(v=>v.id===id));
  if(act==='sendClip'){
    const v=clips().find(x=>x.id===id);
    if(v)shareClip(v,main);return;
  }
  if(act==='visitChannel'&&channelOK(id))return navigate('clip','channel',{channel:id});
  if(act==='allReels')return navigate('clip','reels',{reelIds:(view.page==='play'?clips().filter(v=>!clipExcluded(v)):playbackOrder()).filter(v=>v.short).map(v=>v.id)});
  if(act==='suggestClip'){
    const input=main.querySelector('.cn-find-video input');
    input.value=view.q=suggested[Number(id)]||'';refreshLibrary();return;
  }
  if(act==='undoClip'){
    const fn=undoClip;undoClip=null;notice.textContent='';fn?.();return;
  }
  if(act==='hideClip'||act==='muteClip'){
    const group=act==='hideClip'?prefs.clipHidden:prefs.channelMuted;
    const had=group.has(id);
    if(had)group.delete(id);else group.add(id);
    const redraw=()=>view.page==='play'?refreshSuggestions():refreshLibrary(false);
    persist();redraw();
    clipNotice(had?'다시 추천에 포함했어요.':act==='hideClip'?'이 영상을 추천에서 뺐어요.':'이 채널을 추천에서 뺐어요.',()=>{
      if(had)group.add(id);else group.delete(id);persist();redraw();
    });return;
  }
  if(act==='resetMuted'){
    prefs.clipHidden.clear();prefs.channelMuted.clear();persist();refreshLibrary(false);toast('숨긴 항목을 다시 표시해요.');return;
  }
  if(act==='mixClips'){plazaOrder=new Map();switchLibrary('home');main.scrollTop=0;toast('추천을 새로 골랐어요.');return;}
  if(act==='clipFollow')return toggleChannel(id);
  if(act==='clipLike')return toggleLike(id);
  if(act==='playLikes'){
    const ids=libraryVideos().map(v=>v.id);
    if(ids.length)navigate('play',ids[0],{likeQueue:ids});
    return;
  }
  if(act==='subTopic'){view.subTopic=id;refreshLibrary();return;}
  if(act==='manageClips'){view.manageChannels=!view.manageChannels;refreshLibrary();return;}
  if(act==='clipChannel'){
    const left=main.querySelector('.cn-channel-strip')?.scrollLeft||0;
    view.channel=view.channel===id?'':id;view.subTopic='all';refreshLibrary();
    const rail=main.querySelector('.cn-channel-strip');
    if(rail){rail.scrollLeft=left;rail.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});}
    return;
  }
  if(act==='clipOptions'){
    const options=main.querySelector('.cn-clip-options');
    options.hidden=!options.hidden;
    main.querySelector('[data-cn=clipOptions]').setAttribute('aria-expanded',String(!options.hidden));
    return;
  }
  if(act==='watchHistory')return navigate('clip','history');
  if(act==='watchOptions')return historyOptions();
  if(act==='watchSearch'){
    main.scrollTop=0;
    main.querySelector('.cn-history-search input').focus({preventScroll:true});
    return;
  }
  if(act==='watchSaved')return navigate('clip','bookmarks',{filter:'saved'});
  if(act==='watchLikes')return navigate('clip','likes',{filter:'liked'});
  if(act==='watchFilter'){view.kind=id;refreshLibrary();return;}
  if(act==='watchRemove')return removeWatch(id);
  if(act==='watchPause'){
    clipMemory.paused=!clipMemory.paused;
    const saved=saveClipMemory();
    refreshLibrary(false);
    toast((saved?'':'이 창에서만 ')+(clipMemory.paused?'시청 기록을 일시중지했어요.':'시청 기록을 다시 저장해요.'));
    return;
  }
  if(act==='watchClear'||act==='clipForget'){
    const all=act==='clipForget';
    if(!window.confirm(all?'이 기기의 캐디 클립 추천 기록과 시청 기록을 모두 지울까요?':'이 기기의 캐디 클립 시청 기록을 모두 지울까요? 구독과 저장은 유지돼요.'))return;
    if(clipSession?.mini)clipSession.forgotten=clipSession.mini.id;
    if(all)clipMemory.served.clear();
    clipMemory.played.clear();clipMemory.liked.clear();clipMemory.progress.clear();
    clipMemory.resumeShort=null;
    const saved=saveClipMemory();
    plazaOrder=new Map();refreshLibrary();
    toast(saved?'기록을 지웠어요. 구독과 저장은 유지돼요.':'이 창의 기록만 지웠어요.');return;
  }
  if(act==='libraryTop'){
    main.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
    return;
  }
  if(act==='librarySearch'){
    // 검색에서 돌아올 때만 이 위치를 복원한다. 쇼츠 탭으로 새로 들어가는 동작은 별개다.
    if(view.page==='play'&&b.closest('.cn-player')){
      const player=clipSession?.player;
      delete view.shortReturn;
      try{
        if(player?.getVideoData?.()?.video_id===view.id){
          const time=player.getCurrentTime?.();
          view.shortReturn={id:view.id,at:Number.isFinite(time)&&time>0?time:0,
            muted:!!player.isMuted?.(),paused:player.getPlayerState?.()===2};
        }
      }catch{} // 로딩 중에도 현재 순서와 영상 ID는 navigate가 보존한다.
    }
    navigate('clip','search');
    main.querySelector('.cn-find-video input').focus({preventScroll:true});
    return;
  }
  if(act==='libraryClear'){
    const input=main.querySelector('.cn-find-video input');
    view.q=input.value='';
    refreshLibrary();input.focus({preventScroll:true});return;
  }
  if(act==='defaultRank')return switchLibrary('home');
  if(act==='mySubscriptions')return switchLibrary('following');
  if(act==='libraryTab'){
    if(id==='short'&&view.page==='clip'){
      const reels=clips().filter(x=>x.short&&!clipExcluded(x));
      if(!reels.length)return toast('지금 볼 수 있는 쇼츠가 없어요.');
      const next=reels.find(x=>x.id===clipMemory?.resumeShort?.[0])||
        reels.find(x=>!clipMemory?.played.has(x.id))||reels[0];
      // 마지막 쇼츠만 맨 앞으로 옮겨 이어본다. 뒤쪽의 시청 완료 묶음부터 순환하지 않는다.
      const fresh=[],watched=[];
      for(const v of reels)if(v.id!==next.id)(clipMemory?.played.has(v.id)?watched:fresh).push(v.id);
      navigate('play',next.id,{order:[next.id,...fresh,...watched]});return;
    }
    if(myLists.includes(view.id)){
      const parent=stack.at(-1);
      if(parent?.page==='clip'&&!parent.id){
        if(id!=='my')parent.nextTab=id;
        history.back();return;
      }
    }
    switchLibrary(id);return;
  }
  if(act==='librarySave'){
    const v=clips().find(x=>x.id===id);
    if(!v)return;
    const set=videoBookmarks(v),save=!set.has(v.id);
    const update=on=>{
      if(on)set.add(id);else set.delete(id);
      persist(toast,['my','saved'].includes(stack.at(-1)?.filter));
      for(const mark of main.querySelectorAll('.cn-mark[data-cn="librarySave:'+id+'"]')){
        mark.outerHTML=libraryBookmark(v);
      }
      if(view.page==='clip'&&['my','saved'].includes(view.filter))refreshLibrary(false);
    };
    update(save);
    if(view.page==='clip'){
      clipNotice(save?'저장한 영상에 담았어요.':'저장을 취소했어요.',()=>update(!save));
    }else{
      toast(save?'저장한 영상에 담았어요.':'저장을 취소했어요.');
    }
    return;
  }
  if(act==='digest'||act==='full'){
    const toggle=main.querySelector('.cn-switch'),panel=main.querySelector('#cn-summary');
    const brief=act==='digest'&&panel.hidden;
    panel.hidden=!brief;
    main.querySelector('#cn-full').hidden=brief;
    toggle.innerHTML=summaryIcon+(brief?'전문 보기':'핵심 요약');
    toggle.setAttribute('aria-pressed',String(brief));
    if(act==='full'){main.scrollTop=0;toggle.focus({preventScroll:true});}
    return;
  }
  if(act==='size'){
    large=!large;
    dialog.classList.toggle('cn-large',large);
    b.setAttribute('aria-label',large?'기본 글자 크기':'글자 크게');
    return;
  }
  if(act==='refs'){
    const section=main.querySelector('.cn-section');
    section?.querySelector('a')?.focus({preventScroll:true});
    section?.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});
    return;
  }
  if(act==='back')return history.back();
  if(act==='tab'){notice.textContent='';view={page:id};render();return;}
  if(act==='filter'){view.filter=id;render();return;}
  if(act==='reload'){data=null;render();load();return;}
  if(act==='amend')return sendForm(main.querySelector('form'),true);
  if(act==='more'){
    const refs=main.querySelector('#cn-refs');
    if(refs.children.length>=6)return toast('원문은 6개까지 추가할 수 있어요.');
    const copy=refs.firstElementChild.cloneNode(true);
    copy.querySelector('legend').textContent='원문 '+(refs.children.length+1);
    copy.querySelector('a')?.remove();
    copy.querySelectorAll('input').forEach(i=>{i.value='';i.required=false;});
    refs.append(copy);copy.querySelector('input').focus();return;
  }
  if(act==='deleteVideo'){
    const v=data?.admin&&data.videos?.find(x=>x.id===id);
    if(v&&confirm('「'+v.title+'」 클립을 광장에서 삭제할까요? 같은 영상은 다시 게시되지 않아요.'))change(act,{id,confirmed:true});
    return;
  }
  if(act==='delete'){
    const post=data?.admin&&data.posts.find(p=>p.id===id);
    if(post&&confirm('「'+post.title+'」을 삭제할까요?\n\n초안으로 남지 않고 복구할 수 없어요. 같은 원문은 다시 자동 게시하지 않아요.'))
      change(act,{id,confirmed:true});
    return;
  }
  if(act==='drop'||act==='remove'){
    if(confirm(act==='drop'?'초안을 삭제할까요?':'게시를 내리고 초안으로 옮길까요?'))change(act,{id});
    return;
  }
  if(['save','follow','hide','reset'].includes(act)){
    if(act==='reset')prefs.hide.clear();
    else {
      const set=prefs[act];set.has(id)?set.delete(id):set.add(id);
      if(act==='save')toast(set.has(id)?'저장함에 담았어요':'저장을 취소했어요');
    }
    persist();
    if(act==='save'&&view.page==='read'){
      b.outerHTML=bookmark({id});return;
    }
    render(main.scrollTop);return;
  }
  navigate(act,id);
}
window.newsCardHTML=p=>btn('brief',cover(p)+'<span><b>오늘의 뉴스</b><strong>'+e(p.title)+'</strong></span>'+svg('next'),'','bv-news cn-brief').replace('data-cn="brief"','data-newsgo');
// 홈과 뉴스 사이의 경계에서만 스크롤을 넘긴다. 손을 떼기 전에 한 번만 이동한다.
function bindScrollGate(el,dir,enabled,go,remaining=()=>0){
  let start=null, blockUntil=0, wheelSum=0, lastWheel=0;
  function begin(x,y,event){
    start=enabled()?{x,y,gap:remaining(event)}:null;
    blockUntil=0;
  }
  function move(x,y,event){
    if(!start)return;
    if(start.consumed){if(event.cancelable)event.preventDefault();return;}
    const dx=Math.abs(x-start.x), dy=dir*(y-start.y);
    if(Math.max(dx,Math.abs(dy))<4)return;
    blockUntil=performance.now()+500;
    if(dy<=dx*1.2||event.defaultPrevented||!enabled()){start=null;return;}
    // 홈 스크롤은 브라우저에 맡기고, 끝까지 간 뒤 더 민 거리만 전환에 쓴다.
    if(remaining(event)>0)return;
    if(event.cancelable)event.preventDefault();
    if(dy-start.gap<18)return;
    start.consumed=true;
    go();
  }
  el.addEventListener('touchstart',ev=>{
    if(ev.touches.length!==1){start=null;return;}
    const t=ev.touches[0];begin(t.clientX,t.clientY,ev);
  },{passive:true});
  el.addEventListener('touchmove',ev=>{
    if(ev.touches.length!==1){start=null;return;}
    const t=ev.touches[0];move(t.clientX,t.clientY,ev);
  },{passive:false});
  el.addEventListener('touchend',ev=>{
    // 짧은 드래그에 touchmove 없이 합성 클릭만 발생하는 브라우저가 있다.
    const t=ev.changedTouches[0];
    if(start&&(!start.gap||start.consumed)&&t&&Math.hypot(t.clientX-start.x,t.clientY-start.y)>9){
      blockUntil=performance.now()+500;
      if(ev.cancelable)ev.preventDefault();
    }
    start=null;
  },{passive:false});
  el.addEventListener('touchcancel',()=>{start=null;});
  el.addEventListener('pointerdown',ev=>{
    if(ev.pointerType==='mouse'&&ev.button===0)begin(ev.clientX,ev.clientY,ev);
  });
  el.addEventListener('pointermove',ev=>{
    if(ev.pointerType==='mouse'&&ev.buttons===1)move(ev.clientX,ev.clientY,ev);
  });
  el.addEventListener('pointerup',ev=>{if(ev.pointerType==='mouse')start=null;});
  el.addEventListener('click',ev=>{
    if(ev.detail&&performance.now()<blockUntil){ev.preventDefault();ev.stopImmediatePropagation();}
  },true);
  el.addEventListener('wheel',ev=>{
    const now=performance.now(),delta=-dir*ev.deltaY;
    // 목록을 맨 위까지 올리는 관성으로 홈까지 넘어가지 않도록 새 스크롤만 받는다.
    if(now-lastWheel>160)wheelSum=0;
    lastWheel=now;
    if(ev.ctrlKey||delta<=Math.abs(ev.deltaX)||!enabled()){wheelSum=null;return;}
    if(remaining(ev)>0){wheelSum=0;return;}
    if(wheelSum===null)return;
    ev.preventDefault();
    wheelSum+=delta*(ev.deltaMode===1?16:ev.deltaMode===2?innerHeight:1);
    if(wheelSum>=30){wheelSum=null;go();}
  },{passive:false});
}
function slideEdition(sheet,home,back,done){
  try{navigator.vibrate?.(14);}catch{}
  if(!home?.animate||matchMedia('(prefers-reduced-motion: reduce)').matches){done();return;}
  const height=sheet.offsetHeight;
  const timing={duration:360,easing:'cubic-bezier(.24,.72,.21,1)',fill:'both'};
  const slide=(el,from,to)=>el.animate((back?[to,from]:[from,to]).map(y=>({transform:'translate3d(0,'+y+'px,0)'})),timing);
  const animations=[slide(home,0,-height),slide(sheet,height,0)];
  sheet.classList.add('cn-gliding');
  Promise.all(animations.map(a=>a.finished)).then(()=>{
    sheet.classList.remove('cn-gliding');
    animations.forEach(a=>a.cancel());
    done();
  },()=>{});
  return ()=>animations.forEach(a=>a.cancel());
}
window.newsBindHome=(element,preview,onReturn)=>{
  const ready=()=>!element.closest('[hidden]')&&element.getClientRects().length&&
    typeof meState==='object'&&meState?.authed&&!document.querySelector('dialog[open]');
  const home=document.getElementById('view-today').closest('main');
  const open=()=>{
    if(!ready())return;
    openNews(null,false,{home,y:home.scrollTop,post:preview(),onReturn});
  };
  // 뉴스 카드 위에서는 바로, 나머지 영역은 실제 홈의 하단에서만 진입한다.
  const remaining=ev=>{
    if(ev.composedPath().includes(element))return 0;
    const gap=home.scrollHeight-home.clientHeight-home.scrollTop;
    return gap<=2?0:gap;
  };
  bindScrollGate(home,-1,ready,open,remaining);
  element.addEventListener('click',open);
};
// 광장에는 홈에서 확인된 운영 정보만 표시한다. 미확인 일자를 영업일로 간주하지 않는다.
function clubUpdate(){
  const now=Date.now();
  const iso=n=>new Date(now+32400000+n*86400000).toISOString().slice(0,10);
  const today=iso(0), end=iso(6);
  const t=typeof lastToday==='object'?lastToday:null;
  const short=s=>date(Date.parse(s+'T00:00:00Z'));
  const valid=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s));
  const days=new Set((window.plazaClosures?.()||[]).filter(s=>valid(s)&&s>=today&&s<=end));
  const closed=[t?.closed,t?.nextClosed].find(c=>valid(c?.iso)&&c.iso>=today&&c.iso<=end);
  if(closed)days.add(closed.iso);
  const ordered=[...days].sort();
  if(ordered.length){
    const first=ordered[0],when=first===today?'오늘':first===iso(1)?'내일':short(first);
    const reopen=closed?.reopen;
    const up=closed?.iso===first&&valid(reopen)&&reopen>first&&!days.has(reopen)?' · '+short(reopen)+' 영업 재개 예정':'';
    const title=when+' 휴장'+up;
    if(ordered.length===1)return '<strong>'+title+'</strong>';
    return '<details><summary><strong>'+title+'</strong>'+svg('down')+'</summary><p>앞으로 7일간 휴장일</p><span>'+ordered.map(short).join(' · ')+'</span></details>';
  }
  const board=t?.latestBoard?.iso||(!t?.empty&&!t?.stale&&typeof isoOfLabel==='function'?isoOfLabel(t?.date):'');
  if(valid(board)&&board>=today&&board<=end)return '<strong>'+short(board)+' 배치표가 올라왔어요</strong>';
  return '<span>현재 표시할 운영 소식이 없어요</span>';
}
function plazaBoard(){
  return '<section class="cn-board" aria-label="골프장 소식과 근무 수칙">'+
    '<div class="cn-bulletin">'+svg('flag')+'<div class="cn-club">'+clubUpdate()+'</div></div>'+
    btn('manual',svg('book')+'근무 수칙','근무 수칙 열기','cn-manual-link')+
    '</section>';
}
let releaseManual;
function showManual(){
  head.classList.remove('cn-mast');
  head.innerHTML=btn('back',svg('back'),'광장으로 돌아가기')+'<h1>근무 수칙</h1>';
  nav.hidden=true;
  main.innerHTML='<div class="cn-reader"></div>';
  const shell=main.firstElementChild,style=document.querySelector('link[href^="/work-rules.css"]');
  if(!window.WorkRules||!style){shell.textContent='수칙 화면을 불러오지 못했어요. 앱을 새로고침해 주세요.';return;}
  // 기존 수칙 검색과 원본 뷰어를 그대로 사용하고 뉴스 페이지의 버튼 스타일만 격리한다.
  const root=shell.attachShadow({mode:'open'}),host=document.createElement('div');
  root.append(style.cloneNode(),host);
  releaseManual=window.WorkRules.mount(host);
  main.scrollTop=0;
}
const clipLogo='<svg aria-hidden="true" width="24" height="18" viewBox="0 0 24 18"><rect width="24" height="17" y=".5" rx="5" fill="#e32222"/><path fill="white" d="M10 5v8l6-4z"/></svg>';
// 광장을 열거나 클립을 당겨 새로고침할 때만 섞는다. 재생 중과 뒤로 가기는 순서를 유지한다.
let plazaOrder=null;
// Watch signals stay on this device, scoped to the signed-in member.
const clipMemoryKey=()=> 'caddie.clips.v1.'+owner;
let clipMemory,followBusy=false;
const frontLimit=4000; // 추천 노출 ID만 넉넉히 보관. 시청 기록과 진행 위치는 기존 500개.
function openClipMemory(){
  const until=Date.now()-28*86400000;
  let saved;
  if(owner)try{saved=JSON.parse(localStorage.getItem(clipMemoryKey()));}catch{}
  const valid=(rows,limit=500)=>new Map((Array.isArray(rows)?rows:[]).filter(r=>Array.isArray(r)&&/^[\w-]{11}$/.test(r[0])&&
    Number.isFinite(r[1])&&r[1]>until&&r[1]<=Date.now()+60000).slice(-limit));
  const resumeShort=valid([saved?.resumeShort]).entries().next().value;
  const played=valid(saved?.played),progress=new Map();
  for(const id of played.keys()){
    const point=saved?.progress?.[id];
    if(Array.isArray(point)&&point.length===2&&point.every(Number.isSafeInteger)&&point[0]>=0&&point[0]<=point[1]&&point[1]>0)progress.set(id,point);
  }
  clipMemory={enabled:!!owner,paused:saved?.paused===true,served:valid(saved?.served,frontLimit),played,progress,liked:valid(saved?.liked),resumeShort};
  if(saved&&['served','played','liked'].some(k=>saved[k]?.length>clipMemory[k].size))saveClipMemory();
  followBusy=false;
}
function saveClipMemory(){
  if(!clipMemory||!owner)return;
  const recent=(map,limit=500)=>[...map].filter(([,at])=>at>Date.now()-28*86400000).sort((a,b)=>a[1]-b[1]).slice(-limit);
  const {enabled,served,played,liked}=clipMemory;
  const history=enabled?recent(played):[];
  const progress=Object.fromEntries(history.map(([id])=>[id,clipMemory.progress.get(id)]));
  try{localStorage.setItem(clipMemoryKey(),JSON.stringify({enabled,paused:clipMemory.paused,served:recent(served,frontLimit),
    played:history,progress,liked:enabled?recent(liked):[],
    resumeShort:enabled?clipMemory.resumeShort:null}));}catch{return false;}
  return true;
}
function caddieStory(v){
  if(v.fieldStory===true)return true; // 개별 검토한 현장 실무·일상 영상
  // 채널명·해시태그만으로 레슨이나 장비 소개까지 현장 이야기로 분류하지 않는다.
  const title=v.title.replace(/#[^\s#]+/g,' ').replace(/\s+/g,'');
  if(/노캐디|보이스캐디|캐디(?:백(?!대기)|빽|락|톡|용품|모집|채용|세상양성)|양성센터|모집공고|가입문의|골프레슨|스윙교정|비거리늘리|장타대결|팀전|골프여행|거리측정기추천/i.test(title))return false;
  const named=/캐디|경기보조원|cadd(?:ie|y)\b/i.test(title.replace(/김캐디/g,''));
  const creator=/캐디|cadd(?:ie|y)/i.test(v.by||'');
  const work=/출근|퇴근|근무|당번|휴무|비수기|신입|직업|실무|업무|교육생|현장실습|사수|대기실|백대기|백매[칭치]|스페어|카트운전|경기진행|마샬|티업준비|고객응대|클럽전달|제설작업|하루일과|실전멘트|경기과/.test(title);
  if(work&&(named||creator))return true;
  if(/백돌이|티샷모음|라운드후기|스윙|비거리|정타|드라이버|아이언|연습법|라운드운영|장타|골프실력/.test(title))return false;
  if(!named)return creator&&/고객님|손님|필드에피소드|골프장일상|진상골퍼|클럽을전달/.test(title);
  const life=/일상|브이로그|vlog|캐디로그|일기|하루|교육|적응|시절|고충|에피소드|인터뷰|수입|월급|수당|소득|세금|체력|멘탈|하는일|되는법|생활|일하|일할|일해|힘든|그만|솔직|속마음/i;
  const field=/고객|손님|진상|캐디(?:의?현실|가본|의시선|극장|썰|입장|의휴가|가겪|이야기|가말하는|가알려주는|가좋아|의고민|가거리|성장기)/;
  return life.test(title)||field.test(title);
}
function topicOfClip(v){
  if(caddieStory(v))return 0;
  const themes=[/조인|에티켓|매너|노캐디|진행/,/카트|안전|사고|응급/,/그린|퍼팅|퍼트|경사/,/레슨|스윙|드라이버|어프로치|아이언/,/대회|투어|프로암|챔피언|선수/,/브이로그|일상|vlog/i,/코스|라운드|골프장/];
  const index=themes.findIndex(pattern=>pattern.test(v.title));
  return index<0?-1:index+1;
}
function personalizedOrder(list,memory,subscriptions,random=Math.random,now=Date.now()){
  const follows=new Set(subscriptions),interest=new Set(),themes=new Set();
  // Explicit likes are account data. memory.liked only measures longer watches on this device.
  const liked=new Set(clipLikes()||[]),favChannels=new Set(),favTopics=new Set();
  for(const v of list)if(liked.has(v.id)){
    if(v.channel)favChannels.add(v.channel);
    const topic=topicOfClip(v);if(topic>=0)favTopics.add(topic);
  }
  for(const v of list)if(videoBookmarks(v)?.has(v.id)||(memory.enabled&&memory.liked.has(v.id))){
    if(v.channel)interest.add(v.channel);
    const t=topicOfClip(v);if(t>=0)themes.add(t);
  }
  const plans=['sub','taste','new','sub','explore','taste','sub','new','taste','sub'];
  const result=[],fieldChannels=new Set();
  for(const short of [true,false]){
    const size=short?4:3,order=[],used=new Set(),frontChannels=new Set();
    let visible=0;
    const pool=list.filter(v=>!!v.short===short).map(v=>{
      const served=memory.served.get(v.id)||0,played=memory.enabled&&memory.played.get(v.id)||0;
      const topic=topicOfClip(v);
      const affinity=(favChannels.has(v.channel)?1.1:0)+(favTopics.has(topic)?0.6:0);
      const sub=follows.has(v.channel),taste=affinity>0||interest.has(v.channel)||themes.has(topic);
      const fresh=v.published>=now-14*86400000;
      return {v,ch:v.channel||v.by,field:topic===0,hidden:clipExcluded(v),sub,taste,new:fresh,bucket:sub?'sub':taste?'taste':fresh?'new':'explore',
        tier:played||liked.has(v.id)?2:served?1:0,last:Math.max(served,played),tie:random()+affinity};
    });
    // 두 형식의 남은 미노출 수를 별도로 계산한다. 홈 첫 묶음은 쇼츠 7편과 일반 3편.
    const available=pool.reduce((n,c)=>n+Number(c.field&&!c.hidden&&c.tier===0),0);
    const slots=available>=30?[0,2,4,6,8,9]:available>=10?[0,3,5,7]:available?[0,7]:[];
    // New to this feed first, then the oldest previous batch, then viewed clips.
    // 같은 조건은 먼저 섞어 수집 순서나 특정 채널 묶음이 뒷순위를 차지하지 않도록 한다.
    if(pool.length>96)for(let i=pool.length-1;i>0;i--){
      const j=Math.floor(random()*(i+1));
      [pool[i],pool[j]]=[pool[j],pool[i]];
    }
    pool.sort((a,b)=>a.tier-b.tier||a.last-b.last);
    while(pool.length){
      const pos=order.length,goal=plans[pos%10],first=pool[0];
      const fieldSlot=slots.includes(visible);
      if(pos%size===0)used.clear();
      let best=0,max=-Infinity;
      // 상단은 전체 후보를 비교하고 그 뒤는 섞어 둔 후보를 제한된 범위에서 비교한다.
      const scan=visible<10?pool.length:Math.min(96,pool.length);
      for(let i=0;i<scan;i++){
        const c=pool[i];
        if(first.tier!==c.tier||first.last!==c.last)break;
        let value=(c.bucket===goal?5:0)+(c.sub?0.85:0)+(c.taste?0.5:0)+(c.new?0.35:0)+c.tie
          -(used.has(c.ch)?2:0)-(order.at(-1)?.ch===c.ch?7:0);
        if(visible<10&&c.tier===0){
          if(!c.hidden&&c.field===fieldSlot)value+=32;
          if(c.field&&fieldChannels.has(c.ch))value-=frontChannels.has(c.ch)?16:8;
        }
        if(value>max){best=i;max=value;}
      }
      const [c]=pool.splice(best,1);used.add(c.ch);order.push(c);
      if(!c.hidden){
        if(visible<10&&c.field){fieldChannels.add(c.ch);frontChannels.add(c.ch);}
        visible++;
      }
    }
    result.push(order.map(c=>c.v));
  }
  const cursor=[0,0];
  return list.map(v=>{const i=v.short?0:1;return result[i][cursor[i]++];});
}
function rememberFront(list,wide=true){
  if(!clipMemory?.enabled||clipMemory.paused||!list.length)return;
  const time=Date.now();
  for(const short of wide?[true,false]:[true]){
    const limit=wide?10:4;
    for(const v of list.filter(item=>!!item.short===short&&!clipExcluded(item)).slice(0,limit))clipMemory.served.set(v.id,time);
  }
  saveClipMemory();
}
// Count only foreground playback. Ignore buffered, paused and skipped time.
function observePlay(session){
  if(!clipMemory?.enabled||session.watchTimer)return;
  let id='',elapsed=0,previous=0,marked=0,lastSave=0;
  const memory=clipMemory;
  session.flushProgress=()=>{if(memory===clipMemory&&marked&&!memory.paused)saveClipMemory();};
  session.watchTimer=setInterval(()=>{
    if(clipSession!==session||!session.frame.isConnected||!clipMemory?.enabled)return;
    try{
      const player=session.player,video=player.getVideoData?.()?.video_id||
        (player.getVideoUrl&&new URL(player.getVideoUrl()).searchParams.get('v'));
      if(id!==video){id=video;elapsed=previous=marked=0;if(session.forgotten!==video)session.forgotten=null;}
      if(clipMemory.paused||session.forgotten===video){previous=0;return;}
      if(!video||video!==(session.mini?.id||view.id)||document.hidden||player.getPlayerState()!==1){previous=0;return;}
      const time=performance.now();
      if(previous&&time-previous<1800)elapsed+=time-previous;
      previous=time;
      const short=data?.videos?.find(v=>v.id===video)?.short;
      const threshold=short?2500:8000;
      const like=Math.max(threshold,Math.min(short?12000:45000,(player.getDuration()||Infinity)*700));
      const level=elapsed>=like?2:elapsed>=threshold?1:0;
      if(level&&!short){
        const total=Math.floor(player.getDuration()),pos=Math.floor(player.getCurrentTime?.());
        if(Number.isSafeInteger(total)&&total>0&&Number.isSafeInteger(pos)&&pos>=0){
          memory.progress.set(id,[Math.min(pos,total),total]);
          if(level<=marked&&time-lastSave>=5000){
            lastSave=time;saveClipMemory();
            if(session.mini)paintProgress(id,memory.progress.get(id));
          }
        }
      }
      if(level<=marked)return;
      marked=level;
      lastSave=time;
      clipMemory.played.set(id,Date.now());
      clipMemory.served.set(id,Date.now());
      if(level===2)clipMemory.liked.set(id,Date.now());
      saveClipMemory();
      if(session.homeList&&(stack.at(-1)?.filter==='my'||stack.at(-1)?.id==='history'))session.homeList.dirty=true;
      if(session.mini&&view.page==='clip'&&(view.filter==='my'||view.id==='history'))refreshLibrary(false);
    }catch{} // Absence of optional player metadata never blocks playback.
  },500);
}
const channelOK=id=>typeof id==='string'&&/^UC[\w-]{22}$/.test(id);
const subscriptions=()=>Array.isArray(data?.clipFollowing)?data.clipFollowing:null;
const clipLikes=()=>Array.isArray(data?.clipLikes)?data.clipLikes:null;
const liking=new Set();
let recommendationsChanged=false;
const clipLikeLabel=on=>'캐디 클립 좋아요'+(on?' 취소':'');
function likeButton(v){
  const on=clipLikes()?.includes(v.id);
  if(on==null)return '';
  return '<button type="button" class="cn-like" data-cn="clipLike:'+v.id+'" aria-pressed="'+on+'" aria-label="'+clipLikeLabel(on)+'">'+svg('thumb',on)+'</button>';
}
async function toggleLike(id){
  const source=data,sheet=dialog,video=source?.videos?.find(v=>v.id===id);
  if(!video||!clipLikes()||liking.has(id))return;
  const like=!clipLikes().includes(id);
  liking.add(id);
  const paint=on=>{
    for(const b of main.querySelectorAll('.cn-like[data-cn="clipLike:'+id+'"]')){
      b.setAttribute('aria-pressed',String(on));
      b.setAttribute('aria-label',clipLikeLabel(on));
      b.querySelector('svg').setAttribute('fill',on?'currentColor':'none');
    }
  };
  paint(like);
  try{
    const res=await fetch('/api/news/clip-like',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({id,like}),cache:'no-store',signal:AbortSignal.timeout(9000)});
    if(!res.ok)throw Error();
    const {likes}=await res.json();
    if(!Array.isArray(likes)||likes.includes(id)!==like)throw Error();
    if(sheet!==dialog||!sheet.open||source!==data)return;
    // Merge just the changed item so out-of-order replies for adjacent Shorts cannot undo a tap.
    const next=clipLikes().filter(key=>key!==id);
    if(like)next.splice(likes.slice(0,likes.indexOf(id)).filter(key=>next.includes(key)).length,0,id);
    data.clipLikes=next;
    recommendationsChanged=true;
    paint(like);
    if(clipSession?.homeList)clipSession.homeList.dirty=true;
    if(view.page==='clip'&&(view.id==='likes'||view.filter==='my'))refreshLibrary(false);
    toast(like?'캐디 클립의 좋아요 목록에 추가했어요.':'좋아요를 취소했어요.');
  }catch{
    if(sheet===dialog&&sheet.open&&source===data){
      paint(!like);toast('좋아요를 저장하지 못했어요. 다시 시도해 주세요.');
    }
  }finally{liking.delete(id);}
}
function followButton(v){
  if(!subscriptions()||!channelOK(v?.channel))return '';
  const on=subscriptions().includes(v.channel);
  return '<button type="button" class="cn-subscribe" data-cn="clipFollow:'+v.channel+'" aria-pressed="'+on+'" aria-label="'+e(v.by)+' 캐디 클립 '+(on?'구독 해제':'구독')+'">'+(on?'구독 중':'구독')+'</button>';
}
async function toggleChannel(channel){
  if(followBusy||!channelOK(channel)||!subscriptions())return;
  const follow=!subscriptions().includes(channel),sheet=dialog;
  followBusy=true;
  const controls=[...main.querySelectorAll('.cn-subscribe')];
  controls.forEach(b=>b.disabled=true);
  try{
    const res=await fetch('/api/news/clip-follow',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({channel,follow}),cache:'no-store',signal:AbortSignal.timeout(9000)});
    if(!res.ok)throw Error();
    const {following}=await res.json();
    if(sheet!==dialog||!sheet.open)return;
    if(!Array.isArray(following)||following.includes(channel)!==follow)throw Error();
    data.clipFollowing=following;
    if(clipSession?.homeList)clipSession.homeList.dirty=true;
    if(view.page==='clip'&&view.filter==='following'){
      if(follow)view.manageChannels=true;
      if(!follow&&view.channel===channel)view.channel=null;
      refreshLibrary(false);
    }else{
      const v=data.videos.find(x=>x.channel===channel);
      if(v)for(const b of main.querySelectorAll('[data-cn="clipFollow:'+channel+'"]'))b.outerHTML=followButton(v);
    }
    toast(follow?'캐디 클립에서만 구독했어요.':'캐디 클립 구독을 해제했어요.');
  }catch{if(sheet===dialog&&sheet.open)toast('구독 상태를 확인하지 못했어요. 새로고침해 주세요.');}
  finally{if(sheet===dialog)followBusy=false;controls.forEach(b=>b.disabled=false);}
}
function channelShelf(){
  const follows=subscriptions();
  if(!follows)return '<div class="cn-video-empty">지금은 구독 목록을 불러올 수 없어요.</div>';
  const channels=new Map();
  for(const v of data.videos||[])if(channelOK(v.channel)){
    const c=channels.get(v.channel);
    if(!c||v.published>c.published)channels.set(v.channel,v);
  }
  const list=follows.map(channel=>channels.get(channel)||{channel,by:'현재 영상 없는 채널 · '+channel.slice(-5)});
  const manage=view.manageChannels||!list.length;
  const heading=manage?(list.length?'내 채널 '+list.length:'관심 채널을 골라 보세요'):
    view.channel?channelName(channels.get(view.channel)?.by):'구독 채널 최신 영상';
  const header='<div class="cn-follow-head"><strong>'+e(heading)+'</strong>'+
    (list.length?btn('manageClips',manage?'완료':'채널 관리'):'')+'</div>';
  const hint='<p>캐디 클립에서만 구독해요. YouTube 구독은 바뀌지 않아요.</p>';
  const more=[...channels.values()].filter(v=>!follows.includes(v.channel));
  const rows=items=>items.map(v=>'<div class="cn-channel-row">'+channelAvatar(v.by,v.channel)+'<b>'+e(v.by)+'</b>'+followButton(v)+'</div>').join('');
  return '<section class="cn-channel-shelf">'+(manage?header+hint+rows(list)+
    (list.length&&more.length?'<strong>다른 채널</strong>':'')+rows(more)+(!list.length&&!more.length?'<p>채널 정보를 확인 중이에요. 잠시 뒤 새로고침해 주세요.</p>':''):
    '<div class="cn-follow-line"><div class="cn-channel-strip">'+list.sort(clipsByDate).map(v=>'<button type="button" data-cn="clipChannel:'+v.channel+
      '" aria-pressed="'+((view.channel||'')===v.channel)+'">'+'<span class="cn-bubble'+(v.id&&!clipMemory?.played.has(v.id)?' fresh':'')+'">'+channelAvatar(v.by,v.channel)+'</span><span>'+e(channelName(v.by))+'</span></button>').join('')+'</div>'+btn('manageClips','전체','구독 채널 전체 관리')+'</div>'+
    '<div class="cn-sub-topics">'+[['all','전체'],['today','오늘'],['new','시청하지 않음'],['short','쇼츠']].map(([id,label])=>
      '<button type="button" data-cn="subTopic:'+id+'" aria-pressed="'+((view.subTopic||'all')===id)+'">'+label+'</button>').join('')+'</div>'+
    (view.channel?btn('clipChannel:'+view.channel,e(channelName(channels.get(view.channel)?.by))+svg('close'),'채널 필터 해제','cn-clear-channel'):''))+'</section>';
}
function clipOptions(){
  return '<section class="cn-clip-options" hidden><strong>추천 설정</strong><p>구독과 저장한 영상은 추천에 반영해요. 최근 상단에 추천한 영상은 이 기기에서 뒤로 보내요.</p>'+
    '<p>시청한 영상과 오래 본 영상은 이 기기에서 계정별로 최대 28일 동안 추천에 반영해요.</p>'+
    '<div>'+btn('mixClips','홈 추천 새로 받기')+btn('resetMuted','숨김 초기화')+'</div>'+
    '<div>'+btn('clipForget','추천·시청 기록 지우기')+btn('clipOptions','닫기')+'</div></section>';
}
const lastLead=new Map();
function shuffleClips(list){
  const copy=list.slice();
  for(let i=copy.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [copy[i],copy[j]]=[copy[j],copy[i]];
  }
  for(const short of [true,false]){
    const first=copy.findIndex(v=>!!v.short===short);
    if(first<0)continue;
    if(copy[first].id===lastLead.get(short)){
      const next=copy.findIndex((v,i)=>i>first&&!!v.short===short);
      if(next>=0)[copy[first],copy[next]]=[copy[next],copy[first]];
    }
    lastLead.set(short,copy[first].id);
    // 첫 묶음은 채널을 다양하게, 이후에는 같은 채널이 연달아 나오지 않게 한다.
    const slots=copy.map((v,i)=>!!v.short===short?i:-1).filter(i=>i>=0);
    const seen=new Set([copy[first].by]);
    for(let k=1;k<slots.length;k++){
      const pos=slots[k],prev=copy[slots[k-1]].by;
      const pool=slots.slice(k);
      const next=(k<(short?4:3)?pool.find(i=>!seen.has(copy[i].by)):null)
        ??pool.find(i=>copy[i].by!==prev)??pos;
      [copy[pos],copy[next]]=[copy[next],copy[pos]];
      seen.add(copy[pos].by);
    }
  }
  return copy;
}
function clips(admin=false){
  const list=(data?.videos||[]).filter(v=>/^[\w-]{11}$/.test(v.id));
  if(admin||!plazaOrder||!list.length)return list;
  if(!plazaOrder.size){
    recommendationsChanged=false;
    const ranked=clipMemory?personalizedOrder(list,clipMemory,subscriptions()||[]):shuffleClips(list);
    ranked.forEach((v,i)=>plazaOrder.set(v.id,i));
    if(view?.page==='edition')rememberFront(ranked,false);
    if(view?.page==='clip'&&!view.id&&(!view.filter||view.filter==='home'))rememberFront(ranked);
  }
  return list.sort((a,b)=>(plazaOrder.get(a.id)??Infinity)-(plazaOrder.get(b.id)??Infinity));
}
const hasBrief=v=>v.kind!=='general'&&!!(v.summary&&v.tip);
const clipKind=v=>'<span class="cn-kind'+(hasBrief(v)?' cn-recommended':'')+'">'+(hasBrief(v)?'추천 클립':'일반 클립')+'</span>';
const clipTitle=v=>v.title.replace(/(?:\s+#[^\s#]+)+$/u,'').trim()||v.title;
const clipLink=v=>'<a href="https://www.youtube.com/watch?v='+v.id+'" target="_blank" rel="noopener noreferrer" aria-label="'+e(clipTitle(v))+' 유튜브에서 보기">유튜브에서 보기'+svg('out')+'</a>';
const clipDate=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'short',day:'numeric'});
const clipBy=v=>'<span class="cn-channel">'+e(v.by)+' · '+clipDate.format(v.published)+'</span>';
function videoAdmin(){
  const list=clips(true),info=data?.videoStatus;
  if(!list.length&&!info)return '';
  const name='<h2>'+clipLogo+'캐디 클립<small>'+list.length+'편</small></h2>';
  return '<section class="cn-videos">'+name+(info?'<p class="cn-note">'+(info.at?since(info.at)+' 확인 · ':'')+e(info.message||'수집 대기 중')+(info.target?' · '+(list.length>=info.target?'목표 달성':'목표 '+info.target+'편'):'')+'</p>':'')+
    list.map(v=>'<section class="cn-published">'+clipKind(v)+clipBy(v)+'<strong>'+e(clipTitle(v))+'</strong><div>'+clipLink(v)+btn('deleteVideo:'+v.id,'클립 삭제',v.title+' 클립 삭제','cn-quiet cn-delete')+'</div></section>').join('')+'</section>';
}

function clipThumb(v,showPick=true,extra=''){
  const file=v.short?'oar2.jpg':'hqdefault.jpg';
  return '<span class="cn-shot"><img src="https://i.ytimg.com/vi/'+v.id+'/'+file+'" alt="" referrerpolicy="no-referrer" loading="lazy" decoding="async">'+
    (showPick&&hasBrief(v)?'<em class="cn-pick">추천</em>':'')+
    '<span aria-hidden="true"><svg viewBox="0 0 16 16" width="15" height="15"><path d="M4 2v12l10-6z" fill="currentColor"/></svg></span>'+extra+'</span>';
}
function clipRail(list){
  return '<div class="cn-strip">'+list.map(v=>btn('play:'+v.id,clipThumb(v)+'<span><b>'+e(clipTitle(v))+'</b>'+
    (list.length===1?clipBy(v):'')+'</span>','','cn-tile'+(v.short?' portrait':''))).join('')+'</div>';
}
function highlights(){
  const list=clips().filter(v=>!clipExcluded(v));
  if(!list.length)return '';
  const shorts=list.filter(v=>v.short===true);
  const preview=shorts.length?shorts.slice(0,8):list.slice(0,1);
  return '<section class="cn-clips"><div class="cn-news-heading"><h2>'+clipLogo+'캐디 클립</h2>'+
    btn('clip',(list.length>1?'모두 보기':'클립 보기')+svg('next'))+'</div>'+clipRail(preview)+'</section>';
}
// 캐디 클립 홈과 검색 결과. 광장에 들어올 때 정한 순서를 재사용한다.
const libraryTabs=[['home','홈','clipHome'],['short','쇼츠','clipShorts'],['following','구독','clipSubs'],['my','마이페이지','clipPerson']];
// Read the host profile on demand. Neither names nor portraits belong in clip storage.
function memberIdentity(){
  const state=typeof meState==='object'?meState:null;
  const profile=owner&&state?.user?.id===owner?state.profile:null;
  const name=String(profile?.displayName||profile?.boardName||'').trim();
  const url=profile?.avatarUrl;
  const portrait=typeof url==='string'&&/^\/[a-zA-Z0-9_-][\w./-]*$/.test(url)?'<img src="'+e(url)+'" alt="">':'';
  return {name:e(name||'마이페이지'),face:(name?e(Array.from(name)[0]):svg('clipPerson'))+portrait};
}
function clipNav(){
  const active=activeClipTab();
  return '<div class="cn-clip-nav" role="navigation" aria-label="캐디 클립">'+libraryTabs.map(([key,label,icon])=>
    '<button type="button" data-cn="libraryTab:'+key+'"'+(key===active?' aria-current="page"':'')+'>'+
    (key==='my'?'<span class="cn-self" aria-hidden="true">'+memberIdentity().face+'</span>':svg(icon))+'<span>'+label+'</span></button>').join('')+'</div>';
}
const activeClipTab=()=>myLists.includes(view?.id)?'my':view?.filter==='latest'?'home':view?.filter||'home';
function librarySort(){
  const tab=view?.filter||'home';
  if(tab!=='home'&&tab!=='latest')return '';
  const latest=tab==='latest';
  return btn(latest?'defaultRank':'libraryTab:latest',latest?'추천순':'최신순',latest?'추천순으로 보기':'최신순으로 보기','cn-sort');
}
function updateNav(){
  const active=activeClipTab();
  for(const b of main.querySelectorAll('.cn-clip-nav button')){
    if(b.dataset.cn==='libraryTab:'+active)b.setAttribute('aria-current','page');
    else b.removeAttribute('aria-current');
  }
  const sort=main.querySelector('.cn-sort-slot');
  if(sort)sort.innerHTML=librarySort();
}
const watchClock=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',hourCycle:'h23',hour:'2-digit',minute:'2-digit'});
const watchDay=at=>Math.floor((at+32400000)/86400000);
function watched(list){
  const entries=clipMemory?.played,cutoff=Date.now()-28*86400000;
  return list.filter(v=>entries?.get(v.id)>cutoff).sort((a,b)=>entries.get(b.id)-entries.get(a.id)).slice(0,500);
}
function removeWatch(id){
  const memory=clipMemory,at=memory.played.get(id),liked=memory.liked.get(id);
  const progress=memory.progress.get(id);
  if(!at)return;
  const resume=memory.resumeShort?.[0]===id?memory.resumeShort:null;
  if(resume)memory.resumeShort=null;
  if(clipSession?.mini?.id===id)clipSession.forgotten=id;
  memory.played.delete(id);memory.liked.delete(id);memory.progress.delete(id);
  const saved=saveClipMemory();refreshLibrary(false);
  clipNotice(saved?'시청 기록에서 삭제했어요.':'이 창의 기록에서만 삭제했어요.',()=>{
    if(memory!==clipMemory||memory.played.has(id))return;
    memory.played.set(id,at);
    if(liked)memory.liked.set(id,liked);
    if(progress)memory.progress.set(id,progress);
    if(resume&&!memory.resumeShort)memory.resumeShort=resume;
    if(clipSession?.forgotten===id)clipSession.forgotten=null;
    saveClipMemory();refreshLibrary(false);
  });
}
function likedVideos(list){
  const videos=new Map(list.map(v=>[v.id,v]));
  return (clipLikes()||[]).map(id=>videos.get(id)).filter(Boolean);
}
function likedShelf(list){
  if(!clipLikes())return '';
  const liked=likedVideos(list),cover=liked[0];
  return '<section class="cn-my-rail cn-collection"><h2>보관함</h2>'+
    btn('watchLikes','<span class="cn-stack'+(cover?.short?' is-short':'')+'">'+(cover?clipThumb(cover,false):svg('thumb'))+
      (cover?'<i>'+svg('thumb',true)+'</i>':'')+'</span><span>좋아요 표시한 동영상<small>비공개 · 동영상 '+liked.length+'개</small></span>'+svg('next'))+'</section>';
}
function likedResults(list){
  const all=likedVideos(clips()),cover=list[0]||all[0],{name,face}=memberIdentity();
  const photo=cover?clipThumb(cover,false):'';
  return '<section class="cn-like-cover">'+(photo?'<div class="cn-like-art'+(cover.short?' is-short':'')+'">'+photo+'</div>':'')+
    '<h2>좋아요 표시한 동영상</h2><div><span class="cn-self">'+face+'</span>'+name+'</div>'+
    '<p>비공개 · 동영상 '+all.length+'개 · 최근 좋아요순</p>'+
    (list.length?btn('playLikes',svg('resume',true)+'모두 재생'):'')+'</section>'+
    (all.length?videoFilters('좋아요 표시한 동영상 분류'):'')+
    (list.length?list.map(v=>'<div class="cn-history-card cn-history-wide'+(v.short?' is-short':'')+'">'+
      btn('play:'+v.id,historyThumb(v)+'<span class="cn-history-copy"><b>'+e(clipTitle(v))+'</b><span>'+e(channelName(v.by))+
        '</span><span>'+(v.short?'Shorts · ':'')+clipAge(v.published)+'</span></span>',clipTitle(v)+' 재생','cn-open-video')+
      btn('clipMenu:'+v.id,svg('dots'),'더보기 · '+clipTitle(v),'cn-card-more')+'</div>').join(''):
      '<div class="cn-video-empty">'+(all.length?'이 분류에 좋아요 표시한 영상이 없어요.':'캐디 클립에서 좋아요를 누른 영상이 여기에 모여요.')+'</div>');
}
function memberPage(list){
  const {name,face}=memberIdentity();
  const rail=(title,action,items,empty)=>'<section class="cn-my-rail"><h2>'+btn(action,title+svg('next'))+
    btn(action,'모두 보기',title+' 모두 보기','cn-all-mine')+'</h2>'+
    (items.length?'<div class="cn-clip-track">'+items.slice(0,12).map(v=>libraryCard(v,'recent')).join('')+'</div>':
      '<p>'+empty+'</p>')+'</section>';
  return '<div class="cn-my-profile"><span class="cn-self" aria-hidden="true">'+face+'</span><div><strong>'+name+'</strong>'+
    btn('mySubscriptions','구독 채널 '+(subscriptions()?.length||0)+'개'+svg('next'))+'</div></div>'+
    rail('시청 기록','watchHistory',watched(list),clipMemory?.paused?'시청 기록을 일시중지했어요.':'시청한 클립이 여기에 표시돼요.')+
    likedShelf(list)+
    rail('저장한 영상','watchSaved',list.filter(v=>videoBookmarks(v)?.has(v.id)),'영상에서 책갈피를 눌러 모아 보세요.');
}
function historyOptions(){
  const panel=document.createElement('dialog');
  panel.className='cn-card-menu cn-history-options';
  panel.setAttribute('aria-label','시청 기록 관리');
  panel.innerHTML=btn('watchPause',clipMemory.paused?'시청 기록 다시 시작':'시청 기록 일시중지')+
    btn('watchClear','시청 기록 지우기')+
    '<p>이 기기의 캐디 클립 기록만 최근 28일간 보관해요. YouTube 계정 기록은 바뀌지 않아요.</p>';
  panel.addEventListener('cancel',ev=>ev.stopPropagation());
  panel.addEventListener('close',()=>panel.remove(),{once:true});
  panel.addEventListener('click',ev=>{if(ev.target===panel)panel.close();});
  dialog.append(panel);panel.showModal();
}
function durationText(n){
  const pad=x=>String(x).padStart(2,'0');
  return (n>=3600?Math.floor(n/3600)+':'+pad(Math.floor(n/60)%60):Math.floor(n/60))+':'+pad(n%60);
}
function paintProgress(id,point){
  if(!point||!main?.querySelectorAll)return;
  for(const line of main.querySelectorAll('[data-cn="play:'+id+'"] .cn-watched')){
    line.style.setProperty('--cn-watched',Math.round(point[0]*100/point[1])+'%');
  }
}
function historyThumb(v){
  const point=clipMemory.progress.get(v.id);
  const n=point?.[1]||commentCounts.get(v.id)?.seconds;
  const progress=point?'<i class="cn-watched" style="--cn-watched:'+Math.round(point[0]*100/point[1])+'%"></i>':'';
  const timing=Number.isSafeInteger(n)&&n>0?'<time>'+durationText(n)+'</time>':'';
  return clipThumb(v,false,timing+progress);
}
function historyCard(v){
  const at=clipMemory.played.get(v.id),title=clipTitle(v);
  const views=commentCounts.get(v.id)?.views;
  const info=views!=null?'조회수 '+compactNumber(views)+'회':watchClock.format(at)+' 시청';
  const copy='<span class="cn-history-copy"><b>'+e(title)+'</b>'+
    (v.short?'':'<span>'+e(channelName(v.by))+'</span>')+'<span>'+e(info)+'</span></span>';
  return '<div class="cn-history-card '+(v.short?'cn-history-short':'cn-history-wide')+'">'+
    btn('play:'+v.id,historyThumb(v)+copy,(v.short?'쇼츠':'동영상')+' 재생 · '+title+' · '+v.by,'cn-open-video')+
    btn('clipMenu:'+v.id,svg('dots'),'더보기 · '+title,'cn-card-more')+'</div>';
}
function videoFilters(label){
  return '<div class="cn-watch-filters" role="group" aria-label="'+label+'">'+
    [['all','전체'],['wide','동영상'],['short','Shorts']].map(([id,label])=>
      '<button type="button" data-cn="watchFilter:'+id+'" aria-pressed="'+((view.kind||'all')===id)+'">'+label+'</button>').join('')+'</div>';
}
function watchResults(list){
  const today=watchDay(Date.now());
  const controls=videoFilters('시청 기록 분류');
  const groups=new Map();
  for(const v of list){
    const at=clipMemory.played.get(v.id),d=watchDay(at);
    if(!groups.has(d))groups.set(d,{at,shorts:[],wide:[]});
    groups.get(d)[v.short?'shorts':'wide'].push(v);
  }
  const rows=[...groups].map(([d,{at,shorts,wide}])=>{
    const heading=d===today?'오늘':d===today-1?'어제':clipDate.format(at);
    return '<section class="cn-history-day"><h2 class="cn-day">'+heading+'</h2>'+
      (shorts.length?'<div class="'+(view.kind==='short'?'cn-history-grid':'cn-clip-track')+'">'+shorts.map(historyCard).join('')+'</div>':'')+
      wide.map(historyCard).join('')+'</section>';
  }).join('');
  return controls+(clipMemory.paused?btn('watchPause','시청 기록 일시중지 중 · 다시 시작','','cn-watch-paused'):'')+
    (rows||'<div class="cn-video-empty">'+(view.q?.trim()?'검색 결과가 없어요.':'시청 기록이 없어요.')+'</div>');
}
const videoBookmarks=v=>v.short?prefs?.shorts:prefs?.wide;
const searchKey=s=>String(s||'').normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
function libraryVideos(){
  if(view?.id==='reels'){
    const byId=new Map(clips().map(v=>[v.id,v]));
    return view.reelIds.map(id=>byId.get(id)).filter(v=>v?.short);
  }
  const filter=view?.filter||'home';
  const words=(view?.q||'').trim().split(/\s+/).map(searchKey).filter(Boolean);
  const list=clips().filter(v=>{
    if((view?.id==='history'||view?.id==='likes')&&(view.kind==='wide'&&v.short||view.kind==='short'&&!v.short))return false;
    if(view?.id==='channel')return v.channel===view.channel;
    if(!view?.id&&['home','short','wide'].includes(filter)&&clipExcluded(v))return false;
    if(filter==='following'&&(!subscriptions()?.includes(v.channel)||view.channel&&view.channel!==v.channel))return false;
    if(filter==='following'){
      if(view.subTopic==='new'&&clipMemory?.played.has(v.id))return false;
      if(view.subTopic==='today'&&Math.floor((v.published+32400000)/86400000)!==Math.floor((Date.now()+32400000)/86400000))return false;
      if(view.subTopic==='short'&&!v.short)return false;
    }
    if(filter==='short'&&!v.short||filter==='wide'&&v.short)return false;
    if(filter==='saved'&&!videoBookmarks(v)?.has(v.id))return false;
    if(!words.length)return true;
    const haystack=searchKey(v.title+' '+(v.by||''));
    return words.every(word=>haystack.includes(word));
  });
  if(view?.id==='history')return watched(list);
  if(view?.id==='likes')return likedVideos(list);
  if(filter==='latest'||filter==='following')list.sort((a,b)=>b.published-a.published);
  return list;
}
function libraryBookmark(v){
  const saved=!!videoBookmarks(v)?.has(v.id);
  return btn('librarySave:'+v.id,svg('save',saved),(saved?'저장 취소':'영상 저장')+' · '+clipTitle(v),'cn-mark'+(saved?' picked':''));
}
let undoClip=null;
function rememberLibrary(){
  return {y:main.scrollTop,offsets:[...main.querySelectorAll('.cn-clip-track,.cn-channel-strip')].map(el=>el.scrollLeft)};
}
function restoreLibrary(pos){
  main.scrollTop=pos.y||0;
  main.querySelectorAll('.cn-clip-track,.cn-channel-strip').forEach((el,i)=>el.scrollLeft=pos.offsets?.[i]||0);
}
function clipNotice(msg,undo){
  toast(msg);undoClip=undo;clearTimeout(timer);
  notice.insertAdjacentHTML('beforeend',btn('undoClip','되돌리기'));
  timer=setTimeout(()=>{notice.textContent='';undoClip=null;},4800);
}
function clipMenu(v){
  if(!v)return;
  const panel=document.createElement('dialog'),sub=channelOK(v.channel)&&subscriptions();
  panel.className='cn-card-menu';panel.setAttribute('aria-label','영상 더보기');
  const op=(a,i,s)=>btn(a,svg(i)+s);
  panel.innerHTML='<div class="cn-menu-inner"><h2>영상 더보기'+btn('closeClipMenu',svg('close'),'닫기')+'</h2>'+
    ((view.id==='history'||view.filter==='my')&&clipMemory?.played.has(v.id)?op('watchRemove:'+v.id,'clock','시청 기록에서 삭제'):'')+
    op('librarySave:'+v.id,'save',videoBookmarks(v).has(v.id)?'저장 취소':'저장')+
    (clipLikes()?op('clipLike:'+v.id,'thumb',clipLikes().includes(v.id)?'좋아요 표시한 동영상에서 삭제':'캐디 클립 좋아요'):'')+
    (channelOK(v.channel)?op('visitChannel:'+v.channel,'layers',e(channelName(v.by))+' 채널 보기'):'')+
    (sub?op('clipFollow:'+v.channel,'check',sub.includes(v.channel)?'캐디 클립 구독 해제':'캐디 클립에서 구독'):'')+
    op('sendClip:'+v.id,'share','영상 링크 공유')+
    op('hideClip:'+v.id,'hide',prefs.clipHidden.has(v.id)?'이 영상 다시 추천받기':'이 영상에 관심 없음')+
    (channelOK(v.channel)?op('muteClip:'+v.channel,'hide',prefs.channelMuted.has(v.channel)?'채널 추천 다시 받기':'이 채널 추천 안 함'):'')+
    op('whyClip:'+v.id,'star','이 영상이 보이는 이유')+'</div>';
  panel.addEventListener('cancel',ev=>ev.stopPropagation());
  panel.addEventListener('close',()=>panel.remove(),{once:true});
  panel.addEventListener('click',ev=>{if(ev.target===panel)panel.close();});
  dialog.append(panel);panel.showModal();
}
function whyClip(v){
  if(!v)return;
  const reason=view.id==='search'?'검색한 단어가 영상 제목이나 채널명에 들어 있어요.':
    view.id==='channel'?'선택한 채널에 올라온 영상이에요.':
    view.filter==='saved'?'이 기기에 저장한 영상이에요.':
    view.filter==='liked'?'캐디 클립에서 직접 좋아요를 누른 영상이에요.':
    view.filter==='latest'?'게시 날짜가 최근인 순서로 보여드려요.':
    subscriptions()?.includes(v.channel)?'구독한 '+channelName(v.by)+' 채널의 영상이에요.':
    clips().some(x=>clipLikes()?.includes(x.id)&&((v.channel&&x.channel===v.channel)||
      (topicOfClip(v)>=0&&topicOfClip(x)===topicOfClip(v))))?'좋아요를 누른 영상과 채널 또는 주제가 비슷해요.':
    caddieStory(v)?'캐디의 일상과 현장 이야기를 함께 볼 수 있도록 골랐어요.':
    clips().some(x=>(videoBookmarks(x).has(x.id)||clipMemory?.liked.has(x.id))&&
      ((v.channel&&x.channel===v.channel)||(topicOfClip(v)>=0&&topicOfClip(x)===topicOfClip(v))))?
      '저장했거나 오래 본 영상과 채널 또는 주제가 비슷해요.':'여러 채널과 주제를 둘러볼 수 있도록 골랐어요.';
  const panel=dialog.querySelector('.cn-card-menu');
  if(panel)panel.firstElementChild.innerHTML='<h2>이 영상이 보이는 이유'+btn('closeClipMenu',svg('close'),'닫기')+'</h2><p>'+e(reason)+'</p>';
}
function switchLibrary(key){
  const current=view.filter||'home';
  view.tabs??={};
  view.tabs[current]={...rememberLibrary(),channel:view.channel};
  // Keep the current feed and scroll anchor stable until the member opens Home again.
  if(key==='home'&&recommendationsChanged){
    plazaOrder=new Map();
    delete view.tabs.home;
  }
  const dest=current===key?null:view.tabs[key];
  view.filter=key;view.channel=dest?.channel;view.manageChannels=false;
  if(!subscriptions()?.includes(view.channel))view.channel=null;
  const options=main.querySelector('.cn-clip-options');
  if(options){options.hidden=true;main.querySelector('[data-cn=clipOptions]').setAttribute('aria-expanded','false');}
  refreshLibrary();if(dest)restoreLibrary(dest);
  main.resetClipBar?.();
}
function playbackOrder(selected){
  const list=libraryVideos();
  if(view.id==='history'||view.filter==='my')return clips().filter(v=>!clipExcluded(v)||v.id===selected);
  if(view.filter==='following'&&!view.channel){
    const {wide,shorts}=subscriptionMix(list);
    return wide.concat(shorts);
  }
  return list;
}
function channelName(by){
  return String(by||'YouTube').split(/[_\[(]/)[0].trim()||by;
}
function channelAvatar(by,channel){
  const name=channelName(by),initial=Array.from(name)[0]||'▶';
  const monograms={'서원골프TV':['#153836','#f8e3a3','S'],'캐디딸':['#ffe3c0','#643432','딸'],
    '떼떼골프':['#ffe27e','#172424','떼떼'],'골피스TV':['#0d5647','#f0eecc','G'],
    '알달팡':['#75443f','#fff3df','알'],'잔디밥TV':['#223f68','#a4edd6','잔디'],'캐딜로그':['#e1eee8','#153d32','C']};
  const [bg,fg,letters]=Object.hasOwn(monograms,name)?monograms[name]:['#304763','#fff',initial];
  const url=channel&&data?.channelPictures?.[channel];
  const image=/^https:\/\/yt[0-9]+\.(?:ggpht\.com|googleusercontent\.com)\//.test(url||'')?
    '<img loading="lazy" alt="" referrerpolicy="no-referrer" src="'+e(url)+'">':'';
  return '<span class="cn-avatar" aria-hidden="true" style="--face:'+bg+';--letters:'+fg+'"><i>'+e(letters)+'</i>'+image+'</span>';
}
function libraryCard(v,kind='wide'){
  const tall=kind==='short',compact=kind==='row',wide=kind==='wide';
  const title=clipTitle(v).replace(/⛳️?\s*\|\s*/gu,' · ');
  const text='<b>'+e(title)+'</b>';
  const stamp=kind==='recent'?'':' · '+clipDate.format(v.published);
  const meta='<span class="cn-card-text"><span>'+text+'<span class="cn-card-by">'+e(channelName(v.by))+stamp+'</span></span></span>';
  const style='cn-video-'+kind+((compact||kind==='recent')&&v.short?' is-short':'');
  const face=wide?(channelOK(v.channel)?btn('visitChannel:'+v.channel,channelAvatar(v.by,v.channel),v.by+' 채널','cn-face'):channelAvatar(v.by)):'';
  const more=btn('clipMenu:'+v.id,svg('dots'),'더보기 · '+title,'cn-card-more');
  return '<div class="cn-video-card '+style+'">'+btn('play:'+v.id,(kind==='recent'?historyThumb(v):clipThumb(v))+(tall?text:meta),
    (v.short?'쇼츠':'동영상')+' 재생 · '+clipTitle(v)+' · '+v.by,'cn-open-video')+face+(wide?libraryBookmark(v):'')+more+'</div>';
}
const clipExcluded=v=>prefs?.clipHidden?.has(v.id)||prefs?.channelMuted?.has(v.channel);
const clipGrid=vs=>'<section class="cn-video-grid" aria-label="쇼츠">'+vs.map(v=>libraryCard(v,'short')).join('')+'</section>';
const clipsByDate=(a,b)=>b.published-a.published;
function shortShelf(vs){
  const mark='<svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="24"><path fill="#ed2032" fill-rule="evenodd" d="M6 5l8-4a4.8 4.8 0 0 1 4.3 8.6l-1 .5a4.8 4.8 0 0 1 .7 8.9l-8 4a4.8 4.8 0 0 1-4.3-8.6l1-.5A4.8 4.8 0 0 1 6 5Zm4 3.8v6.4l5.5-3.2Z"/></svg>';
  return '<section class="cn-short-shelf"><h2>'+mark+'쇼츠'+btn('allReels','모두 보기'+svg('next'))+'</h2>'+
    '<div class="cn-clip-track">'+vs.map(v=>libraryCard(v,'short')).join('')+'</div></section>';
}
function mixedCards(list){
  const shorts=list.filter(v=>v.short),wide=list.filter(v=>!v.short);
  if(!wide.length)return clipGrid(shorts);
  if(!shorts.length)return wide.map(v=>libraryCard(v)).join('');
  const blocks=Math.min(Math.ceil(shorts.length/7),Math.ceil(wide.length/2));
  return wide.map((v,i)=>{
    const k=i/2;
    return libraryCard(v)+(i%2||k>=blocks?'':shortShelf(shorts.slice(Math.round(k*shorts.length/blocks),Math.round((k+1)*shorts.length/blocks))));
  }).join('');
}
function subscriptionMix(list){
  const channels=new Set(),first=[],rest=[],wide=[];
  for(const v of list){
    if(!v.short){wide.push(v);continue;}
    (channels.has(v.channel)?rest:first).push(v);channels.add(v.channel);
  }
  return {wide,shorts:first.concat(rest)};
}
function subscriptionCards(list){
  const {wide,shorts}=subscriptionMix(list);
  if(!wide.length)return clipGrid(shorts);
  return mixedCards(wide.concat(shorts));
}
const suggested=['필드 매너','드라이버','캐디','골프장','퍼팅','조인'];
function libraryResults(){
  const list=libraryVideos(),tab=view?.filter||'home';
  if(view?.id==='history')return watchResults(list);
  if(view?.id==='likes')return likedResults(list);
  if(tab==='my')return memberPage(list);
  if(view?.id==='search'&&!view.q?.trim()&&tab==='home'){
    const channels=new Map(list.filter(v=>channelOK(v.channel)).map(v=>[v.channel,v.by]));
    return '<h2 class="cn-list-title">추천 검색어</h2><div class="cn-query-tags">'+suggested.map((s,i)=>btn('suggestClip:'+i,s)).join('')+'</div>'+
      (channels.size?'<h2 class="cn-list-title">채널</h2>'+[...channels].map(([id,by])=>btn('visitChannel:'+id,channelAvatar(by,id)+e(channelName(by)),'','cn-channel-link')).join(''):'');
  }
  if(view?.id==='reels')return clipGrid(list);
  if(view?.id==='channel'&&list.length)return '<div class="cn-visit">'+channelAvatar(list[0].by,list[0].channel)+'<strong>'+e(list[0].by)+'</strong>'+followButton(list[0])+'</div>'+mixedCards(list);
  if(tab==='following'){
    const shelf=channelShelf();
    if(!subscriptions()?.length||view.manageChannels)return shelf;
    return shelf+(list.length?(subscriptionCards(list)):'<div class="cn-video-empty">표시할 구독 영상이 없어요.</div>');
  }
  if(!list.length)return '<div class="cn-video-empty">'+(view?.q?.trim()?'검색 결과가 없어요.':
    tab==='saved'?'제목 옆 책갈피를 눌러 모아 두세요. 쇼츠는 더보기에서 저장할 수 있어요.':'표시할 영상이 없어요.')+'</div>';
  if(view?.q?.trim()||tab==='latest'||tab==='saved'){
    return (view?.q?.trim()?'<p class="cn-result-count">검색 결과 '+list.length+'편</p>':tab==='saved'?'<h2 class="cn-list-title">저장한 영상 '+list.length+'편</h2>':'')+
      list.map(v=>libraryCard(v,'row')).join('');
  }
  return mixedCards(list);
}
function libraryHome(){
  const history=view?.id==='history',search=view?.id==='search',likes=view?.id==='likes',detail=view?.id==='reels'||view?.id==='channel'||view?.id==='bookmarks'||likes;
  const historyFind=history&&'<form class="cn-find-video cn-history-search" role="search">'+svg('search')+
    '<input type="search" enterkeyhint="search" aria-label="시청 기록 검색" placeholder="시청 기록 검색" autocomplete="off" value="'+e(view.q)+'">'+
    btn('libraryClear',svg('close'),'검색어 지우기')+'</form>';
  const tools=search?'<form class="cn-find-video" role="search">'+
    '<input type="search" enterkeyhint="search" aria-label="클립 검색" placeholder="제목 또는 채널 검색" autocomplete="off" value="'+e(view.q)+'">'+
    btn('libraryClear',svg('close'),'검색어 지우기')+'</form>':detail?
    '<h1>'+(view.id==='reels'?'쇼츠':view.id==='bookmarks'?'저장한 영상':likes?'보관함':'채널')+'</h1>'+btn('librarySearch',svg('search'),'클립 검색'):
    history?'<h1>기록</h1>'+btn('watchSearch',svg('search'),'시청 기록 검색')+btn('watchOptions',svg('dots'),'시청 기록 관리'):
    '<h1>'+btn('libraryTop',clipLogo+'캐디 클립','캐디 클립 맨 위로')+'</h1><span class="cn-sort-slot">'+librarySort()+'</span>'+btn('clipOptions',svg('sliders'),'추천 설정')+btn('librarySearch',svg('search'),'클립 검색');
  const root=!search&&!detail&&!history;
  return '<div class="cn-library'+(history?' cn-history':likes?' cn-liked':'')+'"><div class="cn-library-head"><div class="cn-library-bar">'+btn('back',svg('back'),search?'검색 닫기':'뒤로')+
    tools+'</div>'+(root?clipOptions():'')+
    (root?'<div class="cn-pull" aria-live="polite" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10a8 8 0 1 0-1 6M20 4v6h-6"/></svg><span></span></div>':'')+'</div>'+
    (history?'<div class="cn-history-title" aria-hidden="true">기록</div>'+historyFind:'')+
    '<div class="cn-library-list">'+libraryResults()+'</div>'+(root||myLists.includes(view.id)?clipNav():'')+'</div>';
}
// Observe the feed's own scroll, never the video, horizontal shelves or comment sheet.
function bindClipBar(scroller){
  let lastY=0,travel=0,root=null;
  function track(reset){
    const library=scroller.firstElementChild;
    if(main!==scroller||view?.page!=='clip'||!library?.classList.contains('cn-library')||library.inert)return;
    const max=scroller.scrollHeight-scroller.clientHeight;
    const y=Math.max(0,Math.min(max,scroller.scrollTop));
    if(root!==library||reset||y<=2){
      root=library;travel=0;
      root.classList.remove('cn-hide-tabs');
    }else{
      const delta=y-lastY;
      if(delta*travel<0)travel=0;
      travel+=delta;
      if(travel<=-7||y<16)root.classList.remove('cn-hide-tabs');
      else if(travel>=22&&y>32)root.classList.add('cn-hide-tabs');
    }
    lastY=y;
    if(root.classList.contains('cn-history'))root.classList.toggle('cn-condensed',y>34);
  }
  scroller.resetClipBar=()=>track(true);
  scroller.addEventListener('scroll',()=>track(false),{passive:true});
  scroller.addEventListener('focusin',ev=>{
    if(ev.target.closest('.cn-clip-nav')&&ev.target.matches(':focus-visible'))track(true);
  });
}
function bindLibraryPull(root){
  const pill=root.querySelector('.cn-pull'),label=pill.querySelector('span');
  const threshold=72;
  let start=null,busy=false;
  function reset(){
    start=null;
    if(!busy)pill.hidden=true;
  }
  async function reload(){
    busy=true;
    pill.classList.add('loading');
    label.textContent='새로고침 중';
    const token=seq,tab=view.filter,ctl=new AbortController();
    const current=()=>token===seq&&root.isConnected&&view.page==='clip'&&view.filter===tab&&main.scrollTop<=1;
    const timeout=setTimeout(()=>ctl.abort(),10000);
    try{
      const next=await api(null,null,ctl.signal);
      if(!current())return;
      if(!Array.isArray(next.videos))throw Error();
      data=next;
      plazaOrder=new Map();
      refreshLibrary();
      toast('클립을 새로고침했어요.');
    }catch{
      if(current())toast('새로고침하지 못했어요. 다시 당겨 주세요.');
    }finally{
      clearTimeout(timeout);
      busy=false;
      pill.classList.remove('loading');
      reset();
    }
  }
  // 맨 위까지 올라온 동작과 맨 위에서 새로 시작한 당기기를 구분한다.
  root.addEventListener('touchstart',ev=>{
    reset();
    if(busy||main.scrollTop>1||ev.touches.length!==1)return;
    const t=ev.touches[0];
    start={x:t.clientX,y:t.clientY};
  },{passive:true});
  root.addEventListener('touchmove',ev=>{
    if(!start)return;
    if(ev.touches.length!==1||main.scrollTop>1)return reset();
    const t=ev.touches[0],dy=t.clientY-start.y,dx=Math.abs(t.clientX-start.x);
    if(!start.dragging&&Math.max(dx,Math.abs(dy))<8)return;
    if(dy<=dx*1.25)return reset();
    if(ev.cancelable)ev.preventDefault();
    start.dragging=true;
    const ready=dy>=threshold;
    if(start.ready!==ready)label.textContent=ready?'놓으면 새로고침':'당겨서 새로고침';
    start.ready=ready;
    pill.hidden=false;
    pill.style.setProperty('--pull',Math.min(1,dy/threshold));
  },{passive:false});
  root.addEventListener('touchcancel',reset);
  root.addEventListener('touchend',ev=>{
    if(!start)return;
    if(start.dragging&&ev.cancelable)ev.preventDefault();
    const ready=start.ready&&main.scrollTop<=1&&root.isConnected;
    start=null;
    if(ready)reload();else reset();
  },{passive:false});
}
function refreshLibrary(reset=true){
  const pos=reset?null:rememberLibrary();
  updateNav();
  main.querySelector('.cn-library-list').innerHTML=libraryResults();
  if(reset)main.scrollTop=0;else restoreLibrary(pos);
  if(reset)main.resetClipBar?.();
}
// 새로 연 쇼츠를 1번으로 둔다. 추천 순위와 방금 시작한 세션의 이동 이력은 별개다.
function startReelOrder(id){
  const order=view.order||[];
  const at=order.indexOf(id);
  if(at>0)view.order=order.slice(at).concat(order.slice(0,at));
  else if(at<0)view.order=[id,...order];
  view.shortDepth=0;
}
function queue(id,playing){
  let all=clips();
  const v=all.find(x=>x.id===id);
  if(view?.order){
    const rank=new Map(view.order.map((key,index)=>[key,index]));
    if(rank.has(id))all=all.filter(x=>rank.has(x.id));
    all.sort((a,b)=>(rank.get(a.id)??all.length)-(rank.get(b.id)??all.length));
  }
  const list=playing&&v?all.filter(x=>!!x.short===!!v.short):all;
  return {v,list,i:list.indexOf(v)};
}
// Android에서도 마우스·키보드가 연결되면 coarse가 일치하지 않을 수 있다.
const touchVideo=()=>!!window.matchMedia?.('(any-pointer: coarse)').matches||
  window.navigator?.maxTouchPoints>0||/Android/i.test(window.navigator?.userAgent||'');
function clipAge(at){
  const days=Math.floor((Date.now()-at)/86400000);
  return days<1?since(at):days<30?days+'일 전':days<365?Math.floor(days/30)+'개월 전':Math.floor(days/365)+'년 전';
}
function suggestions(v,list,index){
  const tab=view?.watchTab||'all',limit=view?.watchLimit||12;
  const topic=topicOfClip(v);
  const related=x=>!!(x.channel&&v.channel===x.channel)||topic>=0&&topicOfClip(x)===topic;
  const available=clips().filter(x=>x.id!==v.id&&!clipExcluded(x));
  const wide=list.slice(index+1).concat(list.slice(0,index)).filter(x=>!clipExcluded(x));
  const known=new Set(wide.map(x=>x.id));
  for(const x of available)if(!x.short&&!known.has(x.id))wide.push(x);
  const match=x=>tab==='related'?related(x):tab==='picks'?!clipMemory?.played?.has(x.id)&&(!v.channel||v.channel!==x.channel):true;
  const items=wide.filter(match),shorts=available.filter(x=>x.short&&match(x));
  if(tab==='picks')items.sort((a,b)=>Number(hasBrief(b))-Number(hasBrief(a)));
  if(!available.length)return '';
  const filters=[['all','모두'],['related','관련 콘텐츠'],['picks','추천']].map(([key,label])=>
    '<button type="button" data-cn="watchTab:'+key+'" aria-pressed="'+(tab===key)+'">'+label+'</button>').join('');
  const row=x=>'<div class="cn-next-video">'+btn('watchWide:'+x.id,clipThumb(x,false)+'<span class="cn-rec">'+channelAvatar(x.by,x.channel)+
    '<span><b>'+e(clipTitle(x))+'</b><span class="cn-channel">'+e(channelName(x.by))+'<span class="cn-views"></span> · '+clipAge(x.published)+'</span></span></span>',
    '다음 영상 · '+clipTitle(x),'cn-up-next')+btn('clipMenu:'+x.id,svg('dots'),'더보기 · '+clipTitle(x),'cn-card-more')+'</div>';
  const reel=shorts.length?shortShelf(shorts.slice(0,8)):'';
  return '<div class="cn-watch-tabs" aria-label="이어 볼 영상 분류">'+filters+'</div>'+
    (items.length?row(items[0]):'')+reel+items.slice(1,limit).map(row).join('')+
    (items.length>limit?btn('watchMore','영상 더 보기'+svg('down'),'','cn-show-more'):'')+
    (!items.length&&!reel?'<p class="cn-video-empty">이 분류에 더 볼 영상이 없어요.</p>':'');
}
function refreshSuggestions(){
  const target=main.querySelector('.cn-suggestions');
  if(!target)return;
  const {v,list,i}=queue(view.id,true);
  target.innerHTML=suggestions(v,list,i);
  showVideoDetails(view.id);
}
function widePlayer(v,list,index,screen,step){
  const face=channelAvatar(v.by,v.channel);
  const bar='<div class="cn-watch-by">'+(channelOK(v.channel)?btn('visitChannel:'+v.channel,face,v.by+' 채널 보기','cn-face'):face)+
    followButton(v)+'<div class="cn-watch-actions">'+likeButton(v)+step(-1)+step(1)+btn('wideShare',svg('share'),'영상 공유')+libraryBookmark(v)+
    '<a class="cn-source" href="https://www.youtube.com/watch?v='+v.id+'" target="_blank" rel="noopener noreferrer" aria-label="유튜브에서 보기">'+clipLogo+'</a></div></div>';
  return '<div class="cn-cinema">'+screen+'<div class="cn-view-info">'+
    '<section class="cn-watch-comments" hidden></section>'+
    '<div class="cn-watch-body"><div class="cn-watch-title">'+btn('miniDown',svg('down'),'미니플레이어로 내리기')+
    '<h2>'+e(clipTitle(v))+'</h2>'+(touchVideo()?btn('expandWide',svg('expand'),'가로 전체화면','cn-expand'):'')+'</div><details class="cn-watch-details"><summary><strong>'+e(v.by||'YouTube')+'</strong><span class="cn-stats"></span><span class="cn-when">'+clipAge(v.published)+
    '<b>더보기</b></span></summary><div class="cn-field-note"><strong>'+e(v.title)+'</strong><p>'+e(v.by)+' · '+clipDate.format(v.published)+'</p>'+
    (hasBrief(v)?'<b>핵심 요약</b><p>'+e(v.summary)+'</p><b>현장의 시선</b><p>'+e(v.tip)+'</p>':'')+'</div></details>'+bar+
    '<div class="cn-discussion-card">'+btn('ytComments','<span class="cn-preview-label">댓글 <span class="cn-count"></span></span><span class="cn-pips" aria-hidden="true"></span>'+
    '<span class="cn-peek">'+svg('chat')+'<span>공개 댓글 보기</span></span>','유튜브 댓글과 답글 보기','cn-comments-go')+'</div>'+
    '<section class="cn-suggestions">'+suggestions(v,list,index)+'</section>'+
    '</div></div></div>';
}

// 영상 위에서 시작한 스크롤도 브라우저가 상위 목록으로 전달한다.
// 앞뒤는 미리보기만 준비한다. 전환을 결정한 순간 한 플레이어에서 불러온다.
function shortFeed(player,list,i){
  if(list.length<2)return player;
  const neighbor=dir=>{
    if(dir<0&&view?.shortDepth===0)return '<div class="cn-neighbor" aria-hidden="true"></div>';
    const v=list[(i+dir+list.length)%list.length];
    return '<div class="cn-neighbor" aria-hidden="true">'+clipThumb(v,false)+'</div>';
  };
  return '<div class="cn-reels"><div class="cn-reel-window"><div class="cn-track">'+neighbor(-1)+player+neighbor(1)+'</div></div></div>';
}
let releaseReels;
function bindReels(rail){
  const track=rail.querySelector('.cn-track');
  let height=rail.clientHeight,timer,motion,disposed=false,locked=false,target=null;
  const center=()=>{rail.scrollTop=height;};
  const end='onscrollend' in rail;
  const reduced=()=>!track.animate||matchMedia('(prefers-reduced-motion: reduce)').matches;
  function finish(){
    if(disposed)return;
    motion?.cancel();motion=null;
    const next=target;
    target=null;
    if(next){
      view.shortDepth=(view.shortDepth||0)+next.step;
      selectClip(next.id,true,next.loaded);
    }
    else center();
  }
  function start(offset,timeStamp){
    locked=true;
    const step=Math.sign(offset);
    if(step<0&&!view.shortDepth)return;
    const {list,i}=queue(view.id,true);
    const id=list[(i+step+list.length)%list.length].id;
    // 다음 영상의 썸네일도 같은 영상 칸 안에 맞춰 메뉴 위치에서 크기가 튀지 않게 한다.
    if(!reduced()){
      const video=rail.querySelector('.cn-screen iframe')?.getBoundingClientRect?.();
      const base=rail.querySelector('.cn-player')?.getBoundingClientRect?.();
      if(video?.width&&base){
        track.style.setProperty('--reel-x',video.left-base.left+'px');
        track.style.setProperty('--reel-y',video.top-base.top+'px');
        track.style.setProperty('--reel-w',video.width+'px');
        track.style.setProperty('--reel-h',video.height+'px');
      }
    }
    // 요청과 슬라이드를 겹쳐 유튜브 준비 시간을 줄인다. 준비 전에는 기본 재생 경로 사용.
    let loaded=false;
    if(clipSession?.ready&&clipSession.frame.isConnected){
      try{clipSession.player.loadVideoById(id);loaded=true;}catch{}
    }
    target={id,loaded,step,timeStamp};
    // 실제 스크롤은 방향 감지에만 쓴다. 관성을 JS로 상쇄하면 프레임마다 화면이 흔들린다.
    if(reduced())return finish();
    // 빠른 넘김은 첫 손 이동만큼 이어서 출발한다. 다음 영상 요청은 기다리지 않는다.
    const startPx=Math.sign(offset)*Math.min(Math.abs(offset),height*.12);
    motion=track.animate([{translate:'0 '+(-startPx)+'px'},{translate:'0 '+(-step*100)+'%'}],
      {duration:Math.abs(offset)>height*.13?165:205,easing:'cubic-bezier(.24,.56,.25,1)',fill:'forwards'});
    motion.onfinish=finish;
  }
  function scroll(event){
    if(disposed||!height||!rail.isConnected)return;
    // 주소창과 전체화면이 바뀌면 resize 관찰보다 먼저 scroll이 올 수 있다.
    if(height!==rail.clientHeight){reflow();return;}
    const offset=rail.scrollTop-height;
    // 댓글과 답글에 초점이 이동할 때 바깥 레일의 스크롤을 영상 넘김으로 처리하지 않는다.
    if(view.shortOpen){
      clearTimeout(timer);
      locked=false;
      if(Math.abs(offset)>=1)center();
      return;
    }
    if(!locked&&Math.abs(offset)<1)return;
    // Android가 iframe 스크롤을 취소하면 scrollend를 지원해도 종료 이벤트가 빠진다.
    // 관성이 멎은 다음에도 다음 제스처를 계속 막지 않게 한다.
    clearTimeout(timer);
    const at=rail.scrollTop;
    timer=setTimeout(()=>{
      // 바쁜 프레임에서는 다음 scroll 이벤트보다 타이머가 먼저 실행되기도 한다.
      if(rail.scrollTop!==at){scroll();return;}
      settle();
    },end?420:180);
    if(!locked&&Math.abs(offset)>=10){
      // 같은 방향의 연속 스크롤이 한 번의 터치 안에서 두 요청으로 나뉘는 경우만 막는다.
      // 처리 시각 대신 이벤트 발생 시각을 비교해 밀린 두 번째 스와이프는 살린다.
      const elapsed=event?.timeStamp-target?.timeStamp;
      if(target?.step===Math.sign(offset)&&elapsed>=0&&elapsed<65){locked=true;return;}
      if(target)finish();
      if(disposed)return;
      start(offset,event?.timeStamp);
    }
  }
  function settle(){
    if(disposed||!height||!rail.isConnected)return;
    clearTimeout(timer);
    const offset=rail.scrollTop-height;
    // 직전 중앙 정렬의 종료 알림이 새 입력보다 뒤늦게 오면 새 잠금을 풀지 않는다.
    if(!locked&&Math.abs(offset)>=10){scroll();return;}
    if(disposed)return;
    locked=false;
    if(Math.abs(offset)<1)return;
    center();
  }
  center();
  function reflow(){
    if(disposed||!rail.isConnected)return;
    clearTimeout(timer);
    height=rail.clientHeight;
    locked=false;center();finish();
  }
  const resize=new ResizeObserver(()=>{
    if(height!==rail.clientHeight)reflow();
  });
  const doc=rail.ownerDocument;
  doc?.addEventListener('visibilitychange',reflow);
  doc?.defaultView?.addEventListener('pageshow',reflow);
  resize.observe(rail);
  rail.addEventListener('scroll',scroll,{passive:true});
  if(end)rail.addEventListener('scrollend',settle);
  const release=()=>{
    disposed=true;
    rail.removeEventListener('scroll',scroll);
    doc?.removeEventListener('visibilitychange',reflow);
    doc?.defaultView?.removeEventListener('pageshow',reflow);
    if(end)rail.removeEventListener('scrollend',settle);
    clearTimeout(timer);resize.disconnect();motion?.cancel();
  };
  release.pending=()=>!!target;
  release.commit=(id)=>{
    if(!target||disposed||id&&target.id!==id)return false;
    finish();
    return true;
  };
  return release;
}

// 재생을 요청할 때만 공식 IFrame API를 연결한다. 스크립트가 없어도 기본 임베드는 재생된다.
let youtubeReady,clipSession,foldDepth,keptClipRoot;
function releaseClipRoot(){
  const root=keptClipRoot;
  keptClipRoot=null;
  if(root&&document.fullscreenElement===root)document.exitFullscreen().catch(()=>{});
}
function pushClipHistory(){
  // 브라우저가 이전 기록으로 이동 중이면 새 화면부터 열고 popstate에서 기록만 맞춘다.
  if(!foldDepth)history.pushState({cn:stack.length+1},'');
}
function youtubeAPI(){
  if(window.YT?.Player)return Promise.resolve(window.YT);
  if(!youtubeReady)youtubeReady=new Promise(resolve=>{
    const script=document.createElement('script');
    script.src='https://www.youtube.com/iframe_api';
    script.referrerPolicy='strict-origin-when-cross-origin';
    const previous=window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady=()=>{
      resolve(window.YT);
      previous?.();
    };
    script.onerror=()=>{youtubeReady=null;script.remove();resolve(null);};
    document.head.append(script);
  });
  return youtubeReady;
}
function destroyVideo(session){
  session.flushProgress?.();
  session.releaseShort?.();
  if(session.loadCheck)clearTimeout(session.loadCheck);
  if(session.watchTimer)clearInterval(session.watchTimer);
  session.disposeWide?.();
  session.disposeWide=null;
  const player=session.player;
  session.player=null;
  session.ready=false;
  try{player?.destroy();}catch{}
  session.frame?.remove?.();
}
function releasePlayer(){
  const session=clipSession;
  clipSession=null;
  if(session)destroyVideo(session);
}
// iframe 위로 전달된 스크롤과 영상 바로 아래에서 시작한 포인터를 같은 동작으로 처리한다.
function clipMotion(node){
  return node?.animate&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}
function flyClip(node,from,duration=235,docking=false){
  if(!from||!clipMotion(node))return;
  node.cnFlight?.cancel();
  const to=node.getBoundingClientRect();
  if(!to.width||!to.height)return;
  const dx=from.left-to.left,dy=from.top-to.top;
  const scale=from.width/to.width;
  const pose=(x,y,s)=>({transform:'translate3d('+x+'px,'+y+'px,0) scale('+s+')',transformOrigin:'0 0'});
  const frames=[pose(dx,dy,scale)];
  // 이동 초반은 폭을 유지하고, 아래쪽에 가까워지면서 우측으로 휘어진다.
  if(docking){
    const cut='inset(0 0 44px 0 round 12px)';
    frames[0].clipPath=cut;
    for(let i=1;i<16;i++){
      const t=i/16, y=1-(1-t)**2, x=y*y*(1.9-.9*y);
      frames.push({...pose((1-x)*dx,(1-y)*dy,1+(1-x)*(scale-1)),offset:t,
        clipPath:'inset(0 0 '+(44*Math.min(1,(1-t)*3))+'px 0 round 12px)'});
    }
  }
  frames.push({...pose(0,0,1),...(docking?{clipPath:'inset(0 0 0px 0 round 12px)'}:{})});
  const flight=node.cnFlight=node.animate(frames,
    {duration,fill:'backwards',easing:docking?'linear':'cubic-bezier(.2,.72,.18,1)'});
  // 목록 레이아웃에 걸린 시간을 애니메이션 재생 시간에서 빼지 않는다.
  flight.onfinish=flight.oncancel=()=>{if(node.cnFlight===flight)node.cnFlight=null;};
}
function bindWideSwipe(session,pan){
  const surface=pan.closest?.('.cn-screen'),host=pan.closest?.('.cn-cinema');
  let full=false,timeout,baseHeight,baseWidth,track,last,velocity=0,offset=0,lifting=false,liftTimer;
  const rest=()=>Math.round((pan.scrollHeight-pan.clientHeight)*(full?1:.5));
  let drop,dropY=0,folding=false,landing;
  function releaseFold(){
    if(!folding)return;
    landing?.cancel();landing=null;
    host.classList.remove('cn-landing');
    folding=false;
    pan.style.removeProperty('overflow');
    pan.scrollTop=rest();
  }
  function fold(from){
    if(!pan.style||!surface?.ownerDocument)return dockVideo(from);
    if(!clipMotion(surface)||!session.homeList){
      dockVideo(from);
      if(session.mini){
        // 목록을 새로 만들거나 동작 줄이기가 켜진 경우에도 이전 스크롤 체인은 끊는다.
        folding=true;
        pan.style.overflow='hidden';
        requestAnimationFrame(()=>{if(session.mini&&!landing)releaseFold();});
      }
      return;
    }
    // 먼저 현재 영상 레이어를 목적지까지 이동하고 마지막에만 목록과 플레이어 배치를 바꾼다.
    // 중간에 iframe 크기와 스크롤 기준이 바뀌면 관성으로 미니까지 닫힐 수 있다.
    folding=true;
    clearTimeout(timeout);
    pan.style.overflow='hidden';
    const probe=surface.ownerDocument.createElement('span');
    probe.className='cn-mini-target';
    host.appendChild(probe);
    surface.style.transform='';
    const origin=surface.getBoundingClientRect(),to=probe.getBoundingClientRect();
    probe.remove();
    if(!origin.width||!to.width){releaseFold();return reset(false);}
    const pose=(x,y,w)=>'translate3d('+(x-origin.left)+'px,'+(y-origin.top)+'px,0) scale('+(w/origin.width)+')';
    const frames=[];
    for(let i=0;i<=16;i++){
      const t=i/16, y=1-(1-t)**2, x=y*y*(1.9-.9*y);
      frames.push({transform:pose(from.left+(to.left-from.left)*x,from.top+(to.top-from.top)*y,
        from.width+(to.width-from.width)*x)});
    }
    host.classList.add('cn-landing');
    const flight=landing=surface.animate(frames,{duration:Math.min(315,215+Math.abs(to.top-from.top)*.18),fill:'both'});
    flight.onfinish=()=>{
      if(landing!==flight||session!==clipSession)return;
      releaseFold();
      if(!session.mini&&!session.isWide?.())dockVideo(from,true);
      else reset(full);
    };
  }
  function cancelDrop(){
    if(drop&&!drop.rebound)pan.style?.removeProperty('overflow');
    drop?.cancel();
    drop=null;
    if(dropY)host.style.transform='';
    dropY=0;
  }
  function finishDrop(close){
    const y=dropY,mini=session.mini;
    const finish=()=>{
      if(close&&session===clipSession&&session.mini===mini)undockVideo(true);
    };
    cancelDrop();
    if(!y||!clipMotion(host))return finish();
    const end=close?Math.max(y,window.innerHeight-host.getBoundingClientRect().top+20):0;
    const flight=drop=host.animate([{transform:'translateY('+y+'px)'},{transform:'translateY('+end+'px)'}],
      {duration:close?155:165,easing:close?'cubic-bezier(.35,0,.8,.55)':'ease-out',fill:'both'});
    flight.rebound=!close;
    // 닫기를 확정한 뒤에도 관성이 남으면 다음 목록 탭이 스크롤 정지에 소비된다.
    if(close&&pan.style)pan.style.overflow='hidden';
    flight.onfinish=()=>{
      if(drop!==flight)return;
      cancelDrop();
      finish();
    };
  }
  const clean=()=>{
    if(!surface)return;
    surface.style.transform='';
    surface.style.borderRadius='';
    host.classList.remove('cn-folding');
    host.classList.remove('cn-lifting');
    host.style.removeProperty('--cn-progress');
    host.style.removeProperty('--cn-travel');
  };
  function reset(expanded){
    clearTimeout(timeout);
    releaseFold();
    cancelDrop();
    track=null;
    full=expanded;
    clean();
    last=null;velocity=offset=0;
    baseHeight=pan.clientHeight;baseWidth=pan.clientWidth;
    if(!lifting)pan.scrollTop=rest();
  }
  function follow(dy,time){
    velocity=last&&time>last.t&&time-last.t<90?(dy-last.y)/(time-last.t):0;
    last={t:time,y:dy};offset=dy;
    if(session.mini){
      if(clipMotion(host)){
        host.cnFlight?.cancel();
        dropY=Math.max(0,Math.min(140,dy));
        host.style.transform='translateY('+dropY+'px)';
      }
      return;
    }
    if(!surface||!clipMotion(surface))return;
    surface.cnFlight?.cancel();
    if(full){
      // 영상이 손가락을 따라 내려오되 긴 관성 이동으로 화면 밖으로 날아가지 않게 한다.
      const limit=baseHeight*.17;
      const travel=limit*Math.tanh(Math.max(0,dy)/limit);
      surface.style.transform='translate3d(0,'+travel+'px,0)';
      return;
    }
    // 가로로 바뀌기 전까지는 영상의 아래쪽 경계를 제목과 붙여 둔다.
    host.classList.toggle('cn-lifting',dy<0);
    if(dy<0){
      surface.style.transform='';
      host.classList.remove('cn-folding');
      host.style.removeProperty('--cn-travel');
      host.style.setProperty('--cn-progress',String(Math.min(1,-dy/46)));
      return;
    }
    const travel=Math.min(dy,window.innerHeight*.72);
    const p=Math.min(1,travel/Math.max(210,window.innerHeight*.45));
    const shrink=Math.max(0,p-.3)/.7;
    surface.style.transform='translate3d(0,'+travel+'px,0) scale('+(1-shrink*shrink*.23)+')';
    surface.style.borderRadius=(p*16)+'px';
    host.classList.toggle('cn-folding',dy>0);
    host.style.setProperty('--cn-progress',String(p));
    host.style.setProperty('--cn-travel',travel+'px');
  }
  function liftMini(scrolling=false){
    track=null;
    // 화면만 즉시 복귀시키고 같은 손가락의 스크롤 체인은 끝까지 미니가 소비한다.
    // overflow를 바꾸면 Chromium이 중간 scrollend를 보내고 남은 이동을 새 입력으로 처리한다.
    lifting=scrolling;
    undockVideo();
    if(lifting)waitForLiftEnd();
  }
  function waitForLiftEnd(){
    clearTimeout(liftTimer);
    // 안드로이드에서 스크롤 한계에 닿거나 앱을 전환하면 scrollend가 누락되기도 한다.
    // 화면 처리가 밀려도 다음 scroll 이벤트보다 먼저 타이머가 복귀를 확정하지 않게 한다.
    const at=pan.scrollTop;
    liftTimer=setTimeout(()=>{
      if(!lifting)return;
      if(at!==pan.scrollTop)return waitForLiftEnd();
      finishLift();
    },'onscrollend' in pan?650:340);
  }
  function finishLift(){
    if(!lifting)return;
    clearTimeout(liftTimer);
    lifting=false;
    reset(full);
  }
  function settle(){
    clearTimeout(timeout);
    if(folding)return;
    if(lifting)return finishLift();
    if(session!==clipSession||!pan.isConnected||track)return;
    if(baseHeight!==pan.clientHeight||baseWidth!==pan.clientWidth)return reset(full);
    const dy=offset;
    if(!dy)return;
    if(session.mini){
      if(dy<=-14||(dy<=-9&&velocity<-.45))return liftMini();
      if(dy>0){
        const close=dy>=54||(dy>=32&&velocity>.5);
        last=null;velocity=offset=0;
        pan.scrollTop=rest();
        return finishDrop(close);
      }
      return reset(false);
    }
    const from=surface?.getBoundingClientRect();
    const commit=Math.abs(dy)>=42||(Math.abs(dy)>=17&&velocity*Math.sign(dy)>.48);
    if(!full&&(dy>=96||(dy>=42&&velocity>.55)))return fold(from);
    if(full&&dy>0&&clipMotion(surface)){
      session.returnFrame={transform:surface.style.transform,borderRadius:surface.style.borderRadius};
      if(commit)session.returnRect=from;
    }
    reset(full);
    if(commit&&full&&dy>0){
      if(session.returnFrame)surface.style.transform=session.returnFrame.transform;
      return session.shrink();
    }
    if(session.returnFrame){
      surface.cnFlight=surface.animate([session.returnFrame,{transform:'none',borderRadius:'0px'}],
        {duration:155,easing:'cubic-bezier(.2,.8,.25,1)'});
      session.returnFrame=null;
    }else if(dy>0){
      flyClip(surface,from,185);
      const info=host?.querySelector?.('.cn-view-info');
      if(clipMotion(info)){
        const alpha=Math.max(0,1-1.35*dy/Math.max(210,window.innerHeight*.45));
        info.animate([{transform:'translateY('+dy+'px)',opacity:alpha},{transform:'none',opacity:1}],
          {duration:185,easing:'cubic-bezier(.2,.72,.18,1)'});
      }
    }
    if(commit&&!full&&dy<0)session.expand(true);
  }
  function scroll(ev){
    if(track||folding)return;
    // 제자리로 돌아오는 도중 새 제스처가 시작되면 이전 애니메이션에 가로막히지 않는다.
    if(drop){
      if(!drop.rebound||Math.abs(rest()-pan.scrollTop)<2)return;
      cancelDrop();
    }
    if(lifting){
      // 반대 방향으로 충분히 되돌린 경우에만 다음 축소 입력으로 넘긴다.
      if(pan.scrollTop>=rest()-2)return waitForLiftEnd();
      clearTimeout(liftTimer);lifting=false;
    }
    if(session.turningBack?.())return;
    if(!full&&session.isWide?.())return reset(false);
    const y=rest()-pan.scrollTop;
    // 주소창이 접히거나 앱 복귀 직후 첫 프레임의 크기가 달라도 사용자 이동을 버리지 않는다.
    // 회전 중에는 이전 축의 관성을 그대로 무시한다.
    if(baseHeight!==pan.clientHeight||baseWidth!==pan.clientWidth){
      if(full||Math.abs(y)<2)return reset(full);
      baseHeight=pan.clientHeight;baseWidth=pan.clientWidth;
    }
    if(!last&&Math.abs(y)<2)return;
    clearTimeout(timeout);
    const dy=session.mini&&surface&&baseWidth?y*surface.clientWidth/baseWidth:y;
    follow(dy,ev?.timeStamp||Date.now());
    if(session.mini&&dy<=-10)return liftMini(true);
    if(session.mini&&dy>=84)return settle();
    if(full&&dy>=Math.max(130,baseHeight*.38))return settle();
    if(session.mini||full){
      // 전체화면 축소는 남은 관성이 일반 화면에 전달되지 않도록 끝에서 확정한다.
      // Android가 스크롤 체인을 취소하면 scrollend를 지원해도 이벤트가 오지 않을 수 있다.
      const atEnd=pan.scrollTop<2||pan.scrollHeight-pan.clientHeight-pan.scrollTop<2;
      timeout=setTimeout(settle,atEnd?90:session.mini?145:'onscrollend' in pan?420:180);
      return;
    }
    // 큰 플릭에 관성 스크롤이 끝날 때까지 기다리지 않는다.
    if(y>=Math.min(310,window.innerHeight*.43)||y<=-96||(y< -58&&velocity<-.55))return settle();
    timeout=setTimeout(settle,y>0&&'onscrollend' in pan?255:105);
  }
  // 직접 쓸어 올린 경우 pointerup의 일시적 사용자 활성화가 사라지기 전에 전체화면을 요청한다.
  function down(ev){
    if(folding||drop&&!drop.rebound)return;
    if(drop)cancelDrop();
    if(!full&&session.isWide?.()&&!session.needsTap)return;
    if(!ev.isPrimary||ev.button!==0||!ev.target.closest(session.mini?'.cn-mini-title':'.cn-watch-title,.cn-shrink'))return;
    finishLift();
    track={id:ev.pointerId,y:ev.clientY,x:ev.clientX};
    ev.target.setPointerCapture(ev.pointerId);
  }
  function move(ev){
    if(track?.id!==ev.pointerId)return;
    const dy=ev.clientY-track.y;
    if(session.mini&&Math.abs(ev.clientX-track.x)>Math.abs(dy))return;
    if(session.mini&&dy<=-10)return liftMini();
    if(last||Math.abs(dy)>5)follow(dy,ev.timeStamp);
  }
  function up(ev){
    if(track?.id!==ev.pointerId)return;
    // 저속 기기에서는 이동 이벤트가 합쳐져 pointerup에만 최종 위치가 남는다.
    if(ev.type==='pointerup'&&Number.isFinite(ev.clientY)&&Number.isFinite(ev.clientX)){
      const dy=ev.clientY-track.y;
      if(Math.abs(dy)>Math.abs(ev.clientX-track.x)&&Math.abs(dy)>5&&last?.y!==dy){
        move(ev);
        if(!track)return;
      }
    }
    track=null;
    if(ev.type==='pointercancel'||ev.type==='lostpointercapture')return reset(full);
    if(!last)return;
    const stopClick=e=>{if(e.detail&&e.target===ev.target){e.stopPropagation();e.preventDefault();}};
    host.addEventListener('click',stopClick,true);
    setTimeout(()=>host.removeEventListener('click',stopClick,true),320);
    settle();
  }
  reset(false);
  function resized(){
    if(baseHeight!==pan.clientHeight||baseWidth!==pan.clientWidth)reset(full);
  }
  // 레이아웃 관찰 중에는 스크롤·스타일을 변경하지 않는다.
  let frame;
  const resize=typeof ResizeObserver==='function'?new ResizeObserver(()=>{
    if(!frame)frame=requestAnimationFrame(()=>{frame=null;resized();});
  }):null;
  resize?.observe(pan);
  const events={pointerdown:down,pointermove:move,pointerup:up,pointercancel:up,lostpointercapture:up};
  for(const [name,fn] of Object.entries(events))host?.addEventListener(name,fn);
  pan.addEventListener('scroll',scroll,{passive:true});
  pan.addEventListener('scrollend',settle);
  return {reset,interrupt(){if(lifting)finishLift();else reset(full);},dispose(){
    releaseFold();
    cancelDrop();
    finishLift();
    resize?.disconnect();clearTimeout(timeout);
    if(frame)cancelAnimationFrame(frame);
    for(const [name,fn] of Object.entries(events))host?.removeEventListener(name,fn);
    pan.removeEventListener('scroll',scroll);
    pan.removeEventListener('scrollend',settle);
  }};
}

// 전체화면 요청과 가로 전환은 별개다. 실측된 가로 뷰포트에서만 영상을 펼친다.
function bindWideScreen(session,box){
  const orientation=window.screen?.orientation;
  const current=()=>document.fullscreenElement||document.webkitFullscreenElement;
  const pan=box.querySelector('.cn-pan'),host=box.closest?.('.cn-cinema');
  const target=host||box,swipe=pan&&bindWideSwipe(session,pan);
  const root=main;
  const inCinema=()=>!!root&&current()===root;
  const installed=(inCinema()||window.matchMedia?.('(display-mode: standalone)').matches)&&/Android/i.test(window.navigator?.userAgent||'');
  // 설치형 Android에서는 iframe 스크롤만으로 방향 잠금이 거부될 수 있어
  // 재생을 직접 누를 때 클립 영역을 전체화면으로 연다.
  // 영상 크기는 유지하고 사용자가 위로 쓸 때 방향과 배치만 바꾼다.
  if(installed&&pan&&root?.requestFullscreen&&document.fullscreenEnabled!==false){
    const exitIfUnused=()=>{
      if(inCinema()&&(clipSession===session||!clipSession?.startCinema))document.exitFullscreen().catch(()=>{});
    };
    session.releaseCinema=()=>Promise.resolve().then(exitIfUnused);
    session.startCinema=async()=>{
      if(disposed||session!==clipSession||current())return;
      try{
        await root.requestFullscreen({navigationUI:'hide'});
        if(inCinema())clearOffer();
        if(disposed)exitIfUnused();
      }catch{ /* 거절되면 일반 플레이어의 전체화면 버튼을 사용한다. */ }
    };
  }
  session.rebase=()=>{
    clearOffer();
    if(needsResume&&!current())host?.classList.add('cn-resume');
    swipe?.reset(false);
  };
  let lock,opening=false,disposed=false,returnY=0,retry,verify,leaving=false,active=false,failed=false;
  let enteredPortrait=false,returnTimer,exitTimer,suspended=false,needsResume=false;
  let hadRoot=inCinema(),backTimer;
  if(keptClipRoot===root)keptClipRoot=null;
  session.turningBack=()=>leaving||!!returnTimer;
  const portrait=()=>pan&&window.innerWidth>0&&
    (window.innerHeight>=window.innerWidth||(/^portrait/.test(orientation?.type)&&/Android/i.test(window.navigator?.userAgent||'')));
  function clearOffer(){
    host?.classList.remove('cn-tap-expand');
    host?.classList.remove('cn-resume');
  }
  function offer(){
    if(disposed||session!==clipSession)return;
    if(!host?.querySelector('.cn-expand'))return toast('가로 전환을 위해 전체화면 버튼을 눌러 주세요.');
    host.classList.add('cn-tap-expand');
    const body=host.querySelector('.cn-watch-body');
    if(body?.scrollTop)body.scrollTop=0;
  }
  function unlock(){
    clearTimeout(verify);clearTimeout(retry);
    if(!lock)return;
    lock=null;
    try{orientation.unlock();}catch{}
  }
  function lockLandscape(second=false){
    if(disposed||leaving||lock||!orientation?.lock)return;
    const attempt=lock={};
    const again=err=>{
      if(disposed||leaving||attempt!==lock)return;
      // 설치형 앱에서도 브라우저가 회전 권한을 거부할 수 있다. 제목 터치를 막은 채 재시도하지 않는다.
      if(session.inlineFull&&session.needsTap&&err?.name==='SecurityError'){
        failed='gesture';
        session.shrink();
        return;
      }
      if(second)return;
      clearTimeout(retry);
      retry=setTimeout(()=>{
        if(attempt!==lock||(active&&pan&&window.innerWidth&&!portrait()))return;
        lock=null;
        lockLandscape(true);
      },260);
    };
    try{
      orientation.lock(second?'landscape-primary':'landscape').then(()=>{
        if(attempt===lock)measure();
      },again);
      if(!second&&portrait())retry=setTimeout(()=>{if(portrait())again();},870);
    }catch(err){again(err);}
  }
  function display(expanded){
    if(expanded)host?.classList.remove('cn-turning');
    if(box.classList.contains('cn-expanded')===expanded)return;
    box.classList.toggle('cn-expanded',expanded);
    swipe?.reset(expanded);
  }
  function measure(){
    if(exitTimer&&window.innerHeight>window.innerWidth){
      display(false);
      exitNative();
      return;
    }
    if(!active&&!returnTimer&&!leaving){
      box.cnFlight?.cancel();
      if(!session.mini||host?.cnFlight?.dockWidth!==window.innerWidth)host?.cnFlight?.cancel();
    }
    if(returnTimer&&window.innerHeight>window.innerWidth)finishReturn();
    if(disposed||leaving||!active)return;
    // 크기 변경과 orientation.change는 다른 프레임에 도착한다.
    // 레이아웃은 실제 뷰포트를 따르고, 방향 잠금 성공 여부는 별도로 확인한다.
    const landscape=window.innerWidth>window.innerHeight;
    if(!portrait()){
      clearTimeout(verify);verify=null;
      display(true);
      return;
    }
    if(!landscape){
      host?.classList.add('cn-turning');
      display(false);
    }
    if(verify)return;
    verify=setTimeout(()=>{
      if(!active||leaving||disposed)return;
      if(!portrait())return measure();
      failed=session.inlineFull&&session.needsTap?'gesture':true;
      session.shrink();
    },2000);
  }
  function finishReturn(){
    clearTimeout(returnTimer);returnTimer=null;
    host?.classList.remove('cn-returning');
    box.cnFlight?.cancel();
    display(false);
  }
  function restore(){
    clearTimeout(exitTimer);exitTimer=null;
    active=false;
    host?.classList.remove('cn-turning');
    box.cnFlight?.cancel();
    unlock();verify=null;
    leaving=false;session.inlineFull=false;session.needsTap=false;
    const from=session.returnFrame;
    session.returnFrame=null;
    if(host&&enteredPortrait&&window.innerWidth>window.innerHeight&&!disposed&&!document.hidden){
      // 방향 전환 사이에 가로 2열 레이아웃이 잠시 노출되지 않게 한다.
      host.classList.add('cn-returning');
      // 같은 위치에 머물다 세로 프레임이 오면 해제한다. 회전 전에 위로 튕겨 올라가지 않는다.
      if(from)box.style.transform=from.transform;
      returnTimer=setTimeout(finishReturn,1600);
    }else{
      display(false);
      // 가로 픽셀 좌표를 세로 뷰포트에 적용하면 복귀 첫 프레임이 화면의 두 배로 확대된다.
      if(from&&!enteredPortrait&&!disposed&&!document.hidden)flyClip(box,session.returnRect,205);
    }
    session.returnRect=null;
    if(session===clipSession&&!disposed){
      main.scrollTop=returnY;
      (main.querySelector?.('.cn-expand')||main).focus({preventScroll:true});
      if(failed==='gesture'){
        if(needsResume)host?.classList.add('cn-resume');
        offer();
      }
      else if(failed)toast('가로 전환이 제한됐어요. 휴대폰을 가로로 돌린 뒤 다시 눌러 주세요.');
    }
    failed=false;
  }
  function sync(){
    if(disposed)return;
    const full=current();
    const lostRoot=hadRoot&&!full;
    hadRoot=inCinema();
    if(inCinema()){
      clearTimeout(backTimer);
      needsResume=false;
      clearOffer();
      if(!active)unlock();
      return;
    }
    // 설치형 Android의 첫 뒤로가기는 popstate 대신 전체화면 해제로만 전달된다.
    // 앱 전환이나 실제 가로 재생 종료는 일반 재생의 뒤로가기가 아니다.
    if(lostRoot&&!active&&!leaving&&!suspended&&!document.hidden&&!session.mini&&!session.inlineFull){
      const previous=view;
      const panel=view.shortOpen;
      backTimer=setTimeout(()=>{
        if(disposed||suspended||document.hidden||current()||session!==clipSession||
          previous!==view||view.shortOpen!==panel||session.isWide()||session.mini)return;
        if(panel)history.back();
        else dockVideo();
      },100);
    }
    if(leaving){if(!full&&!session.inlineFull)restore();return;}
    if(full===target||session.inlineFull){
      if(!active){
        host?.classList.add('cn-turning');
        box.cnFlight?.cancel();
        swipe?.reset(false);
      }
      active=true;lockLandscape();measure();
    }else if(full===session.frame)lockLandscape();
    else if(active)restore();
    else unlock();
    if(needsResume&&!full&&!document.hidden)host?.classList.add('cn-resume');
  }
  session.expand=async(fromSwipe=false)=>{
    if(returnTimer)finishReturn();
    if(disposed||session.mini||active||opening||leaving||session!==clipSession)return;
    if(current()&&!inCinema())return;
    clearOffer();
    if(notice)notice.textContent='';
    returnY=main.scrollTop;
    enteredPortrait=portrait();
    if(!current()&&session.startCinema&&window.navigator?.userActivation?.isActive){
      opening=true;
      try{await session.startCinema();}finally{opening=false;}
      if(disposed||session!==clipSession||session.mini)return;
    }
    if(inCinema()){
      active=true;
      host?.classList.add('cn-turning');
      box.cnFlight?.cancel();
      swipe?.reset(false);
      lockLandscape();
      measure();
      return;
    }
    const standalone=window.matchMedia?.('(display-mode: standalone)').matches||window.matchMedia?.('(display-mode: fullscreen)').matches;
    const appGesture=fromSwipe&&standalone&&window.navigator?.userActivation?.isActive===false;
    if(!appGesture&&target.requestFullscreen&&document.fullscreenEnabled!==false){
      opening=true;
      try{
        await target.requestFullscreen({navigationUI:'hide'});
        if(disposed){if(current()===target)document.exitFullscreen().catch(()=>{});return;}
        sync();return;
      }catch{
        if(disposed||current())return;
        if(!standalone)return fromSwipe?offer():toast('전체화면을 열 수 없어요. 브라우저의 전체화면 설정을 확인해 주세요.');
      }finally{opening=false;}
    }
    if(portrait()&&!orientation?.lock){
      toast('휴대폰을 가로로 돌린 뒤 전체화면을 눌러 주세요.');return;
    }
    history.pushState({cn:stack.length+2,full:true},'');
    session.inlineFull=true;
    session.needsTap=fromSwipe;
    sync();
  };
  function exitNative(){
    clearTimeout(exitTimer);exitTimer=null;
    if(disposed||!leaving)return;
    if(current()!==target){restore();return;}
    document.exitFullscreen().then(()=>{if(leaving)restore();},()=>{
      box.cnFlight?.cancel();leaving=false;session.returnFrame=session.returnRect=null;
      swipe?.reset(true);sync();
    });
  }
  session.shrink=()=>{
    if(returnTimer)return finishReturn();
    if(leaving)return;
    if(current()===target){
      leaving=true;
      if(host&&lock&&enteredPortrait&&window.innerWidth>window.innerHeight&&/Android/i.test(window.navigator?.userAgent||'')){
        // 주소창 복원과 가로 잠금 해제가 동시에 일어나면 이전 프레임이 잘린다.
        // 기기 회전 잠금 등으로 크기 변경이 없을 때만 제한 시간 후 빠져나간다.
        exitTimer=setTimeout(exitNative,1100);
        unlock();
      }else exitNative();
    }else if(session.inlineFull&&history.state?.full){leaving=true;history.back();}
    else if(active)restore();
  };
  session.restore=restore;
  session.isWide=()=>active||opening||leaving||!!returnTimer;
  function suspend(){
    if(disposed)return;
    clearTimeout(backTimer);
    hadRoot=false;
    suspended=true;
    if(session.startCinema)needsResume=true;
    if(returnTimer)finishReturn();
    session.returnFrame=null;
    box.cnFlight?.cancel();
    swipe?.interrupt();
  }
  function resume(){
    if(disposed||!suspended||document.hidden||session!==clipSession)return;
    suspended=false;
    hadRoot=inCinema();
    if(!current()&&!session.inlineFull){
      opening=false;
      if(active||leaving)restore();
      else unlock();
    }else sync();
    swipe?.reset(box.classList.contains('cn-expanded'));
    if(needsResume&&!current())host?.classList.add('cn-resume');
  }
  function visibility(){if(document.hidden)suspend();else resume();}
  // 앱 전환으로 전체화면이 해제되면 유튜브 재생 터치가 유효한 동안 다시 준비한다.
  session.recoverCinema=()=>{
    if(!needsResume||document.hidden||current()||active||opening||!window.navigator?.userActivation?.isActive)return;
    session.startCinema?.();
  };
  document.addEventListener('visibilitychange',visibility);
  window.addEventListener?.('pagehide',suspend);
  window.addEventListener?.('pageshow',resume);
  document.addEventListener('fullscreenchange',sync);
  document.addEventListener('webkitfullscreenchange',sync);
  window.addEventListener?.('resize',measure);
  orientation?.addEventListener?.('change',measure);
  window.visualViewport?.addEventListener('resize',measure);
  session.disposeWide=()=>{
    disposed=true;
    clearTimeout(backTimer);
    clearTimeout(exitTimer);exitTimer=null;
    host?.classList.remove('cn-turning','cn-returning');
    clearTimeout(returnTimer);
    document.removeEventListener('visibilitychange',visibility);
    window.removeEventListener?.('pagehide',suspend);
    window.removeEventListener?.('pageshow',resume);
    swipe?.dispose();
    document.removeEventListener('fullscreenchange',sync);
    document.removeEventListener('webkitfullscreenchange',sync);
    window.removeEventListener?.('resize',measure);
    orientation?.removeEventListener?.('change',measure);
    window.visualViewport?.removeEventListener('resize',measure);
    unlock();
    if(current()===target)document.exitFullscreen().catch(()=>{});
    else if(inCinema()){
      // 미니 종료 시 전체화면을 해제했다 곧바로 다시 열면 Android가 다음 입력을 잃는다.
      // 재생기는 폐기하고 목록의 화면만 유지한다. 클립을 벗어날 때 해제한다.
      if(session.mini&&view.page==='clip')keptClipRoot=root;
      else session.releaseCinema?.();
    }
  };
}
// 축소 중에도 같은 iframe을 화면에 둔다. 부모를 옮기거나 src를 바꾸면 재생이 끊긴다.
function miniControls(v){
  const title=clipTitle(v);
  return '<div class="cn-mini-controls">'+
    btn('miniOpen',svg('down')+'<span>'+e(title)+'</span>',title+' 재생 화면과 추천 영상으로 돌아가기','cn-mini-title')+
    btn('miniClose',svg('close'),'미니플레이어 닫기','cn-mini-close')+'</div>';
}
function dockVideo(from,landed=false,popped=false){
  const session=clipSession,cinema=main.querySelector('.cn-cinema');
  if(!session||session.mini||session.isWide?.()||view.page!=='play'||!cinema)return;
  const v=clips().find(x=>x.id===view.id);
  if(!v||v.short)return;
  const comments=view.shortOpen&&cinema.querySelector('.cn-watch-comments:not([hidden])');
  if(view.shortOpen&&!comments)return;
  if(comments){
    // 댓글 DOM과 작성 중인 글을 유지한다. 확장하면서 멈춘 영상만 다시 재생한다.
    comments.collapseForMini?.();
    session.commentY=comments.querySelector('.cn-thread').scrollTop;
  }
  const keyboardFocus=cinema.contains(document.activeElement)&&document.activeElement.matches(':focus-visible');
  const screen=cinema.querySelector('.cn-screen');
  from=from||screen.getBoundingClientRect();
  screen.cnFlight?.cancel();
  // 접기 전의 플레이어 폭을 유지해 재생 중인 영상에 작은 화면용 조작부가 다시 뜨지 않게 한다.
  const baseWidth=Math.max(356,screen.clientWidth);
  const parent=stack.at(-1);
  const back=canDockInto(parent)&&(popped||foldDepth||history.state?.cn===stack.length+1);
  const cached=session.homeList?.source===data?session.homeList:null;
  session.homeList=null;
  session.mini=view;
  // 같은 목록으로 돌아갈 때 탭과 구독 채널 선택도 함께 복원한다.
  view=back?{...parent}:{page:'clip',filter:'home',q:''};
  dialog.classList.remove('cn-wide-mode');
  dialog.dataset.section='clip';
  dialog.setAttribute('aria-label','캐디 클립 · 미니플레이어');
  if(cached){
    cached.root.inert=false;
    if(cached.dirty)refreshLibrary(false);
  }
  else{
    main.querySelector('.cn-library')?.remove();
    main.insertAdjacentHTML('afterbegin',libraryHome());
    if(!view.id)bindLibraryPull(main.firstElementChild);
    if(back&&parent.libraryPos)restoreLibrary(parent.libraryPos);
    else main.scrollTop=0;
  }
  cinema.classList.add('cn-docked');
  main.resetClipBar?.();
  screen.style?.setProperty('--mini-base',baseWidth+'px');
  screen.style?.setProperty('--mini-scale',String(screen.clientWidth/baseWidth));
  cinema.insertAdjacentHTML('beforeend',miniControls(v));
  session.rebase?.();
  (keyboardFocus?cinema.querySelector('.cn-mini-title'):main).focus({preventScroll:true});
  if(!landed)flyClip(cinema,from,310,true);
  else if(clipMotion(cinema))cinema.querySelector('.cn-mini-controls').animate(
    [{transform:'translateY(-10px)',opacity:0},{transform:'none',opacity:1}],{duration:120,easing:'ease-out'});
  if(cinema.cnFlight)cinema.cnFlight.dockWidth=window.innerWidth;
  if(back)stack.pop();
  if(popped){
    // 광장에서 직접 연 영상이면 이번 기록을 클립 목록으로 교체해 다음 뒤로가기로 광장에 복귀한다.
    if(!back)pushClipHistory();
    return;
  }
  // 댓글은 재생 화면 위에 한 단계 더 쌓인다. 한 번에 이동해 중간 화면 렌더를 피한다.
  const steps=Number(!!back)+Number(!!comments&&!!history.state?.shortPanel);
  if(steps&&!foldDepth){
    foldDepth=stack.length+1;
    if(steps===1)history.back();
    else history.go(-steps);
  }
}
function undockVideo(close=false){
  const session=clipSession,cinema=main.querySelector('.cn-cinema.cn-docked');
  if(!session?.mini||!cinema)return;
  cinema.cnFlight?.cancel();
  if(close){
    paintProgress(session.mini.id,clipMemory?.progress?.get(session.mini.id));
    releasePlayer();
    cinema.remove();
    dialog.setAttribute('aria-label','캐디 클립');
    main.focus({preventScroll:true});
    return;
  }
  const screen=cinema.querySelector('.cn-screen');
  stack.push({...view,y:main.scrollTop,libraryPos:rememberLibrary(),deck:plazaOrder});
  pushClipHistory();
  session.homeList=takeClipHome();
  view=session.mini;
  session.mini=null;
  cinema.querySelector('.cn-mini-controls').remove();
  cinema.classList.remove('cn-docked');
  if(view.shortOpen){
    if(!foldDepth)history.pushState({cn:stack.length+1,shortPanel:true},'');
    const thread=cinema.querySelector('.cn-thread');
    if(thread)thread.scrollTop=session.commentY||0;
    delete session.commentY;
  }
  screen.style?.removeProperty('--mini-base');
  screen.style?.removeProperty('--mini-scale');
  if(session.homeList)session.homeList.root.inert=true;
  else main.querySelector('.cn-library').remove();
  dialog.classList.add('cn-wide-mode');
  dialog.dataset.section='play';
  dialog.setAttribute('aria-label','영상 재생');
  if(!session.homeList)main.scrollTop=0;
  session.rebase?.();
  // 복귀하는 화면을 이전 미니 위치에 고정하지 않는다. 첫 프레임부터 상단에서 재생한다.
  if(clipMotion(screen))screen.cnFlight=screen.animate([
    {transform:'scale(.97)',transformOrigin:'50% 0'},
    {transform:'none',transformOrigin:'50% 0'}
  ],{duration:110,easing:'ease-out'});
  main.focus({preventScroll:true});
}
// 영상 전환 요청이 무시되거나 차단된 경우에만 플레이어 밖에 복구 버튼을 둔다.
function bindPlaybackCheck(session){
  const current=()=>session===clipSession&&session.frame.isConnected;
  const requested=()=>session.mini?.id||view.id;
  function actual(){
    try{return session.player?.getVideoData?.()?.video_id;}catch{return null;}
  }
  function clear(){
    if(session.loadCheck)clearTimeout(session.loadCheck);
    session.loadCheck=null;
    session.issue?.remove();
    session.issue=null;
  }
  function warn(kind){
    if(!current())return;
    const slot=main.querySelector('.cn-view-info,.cn-caption');
    if(!slot)return;
    clear();
    const note=session.issue=document.createElement('div');
    note.className='cn-retry';
    note.setAttribute('role','status');
    const blocked=kind==='blocked';
    note.innerHTML='<span>'+(blocked?'재생하려면 눌러 주세요.':kind==='mismatch'?'선택한 영상으로 바뀌지 않았어요.':'영상을 재생할 수 없어요.')+
      '</span>'+btn('retryClip',blocked?'재생':'다시 시도');
    slot.prepend(note);
    session.retry=()=>{
      if(!current()||session.issue!==note)return;
      const id=requested();
      session.watchLoad(id);
      try{
        if(blocked&&actual()===id)session.player.playVideo();
        else session.player.loadVideoById(id);
      }catch{warn('error');}
    };
  }
  session.watchLoad=id=>{
    clear();
    if(!session.player?.getVideoData)return;
    session.loadCheck=setTimeout(()=>{
      if(!current()||id!==requested())return;
      const playing=actual();
      if(playing&&playing!==id){
        try{session.player.pauseVideo?.();}catch{}
        warn('mismatch');
      }
    },4500);
  };
  session.playing=()=>{
    if(!current())return;
    if(actual()===requested())clear();
    if(session.pauseForPanel)session.pauseForPanel();
    else session.recoverCinema?.();
  };
  session.failed=kind=>{
    if(!current())return;
    const id=actual();
    releaseReels?.commit?.(id);
    if(!current()||id&&id!==requested())return;
    warn(kind);
  };
}
function attachPlayer(frame){
  showCommentCount();
  const session=clipSession={frame};
  const restore=view.shortReturn;
  delete view.shortReturn;
  // 짧은 영상은 초기 로딩 중 요청한 시각이 첫 키프레임으로 돌아갈 수 있다.
  // PLAYING 이후 한 번만 보정해 이후 반복 재생이나 다른 영상에 영향을 주지 않는다.
  let seekPending=restore?.at>0&&!restore.paused;
  function restoreShortPosition(){
    if(!seekPending||session!==clipSession||!frame.isConnected)return;
    try{
      const p=session.player;
      if(view.id!==restore.id||p.getVideoData?.()?.video_id!==restore.id)return;
      seekPending=false;
      if(Math.abs(p.getCurrentTime()-restore.at)>.35)p.seekTo?.(restore.at,true);
    }catch{} // API가 준비되지 않은 경우 임베드의 시작 시각을 쓴다.
  }
  bindPlaybackCheck(session);
  const box=frame.closest?.('.cn-cinema .cn-screen');
  if(box)bindWideScreen(session,box);
  youtubeAPI().then(api=>{
    if(!api||session!==clipSession||!frame.isConnected)return;
    session.player=new api.Player(frame,{events:{
      onReady:()=>{
        if(session!==clipSession||!frame.isConnected)return;
        session.ready=true;
        if(restore&&restore.id===view.id){
          try{
            if(restore.muted)session.player.mute?.();
            if(restore.paused)session.player.pauseVideo?.();
          }catch{} // 세부 위치 조절을 지원하지 않으면 임베드의 시작 시각을 쓴다.
        }
        if(frame.closest?.('.cn-player'))bindShortControls(session);
        observePlay(session);
        if(session.player?.getPlayerState?.()===1){session.playing();restoreShortPosition();}
      },
      onAutoplayBlocked:()=>session.failed('blocked'),
      onError:()=>session.failed('error'),
      onStateChange:event=>{
        if(event.data===1){session.playing();restoreShortPosition();}
        if(event.data===0){
          if(view?.likeQueue)advanceLikes(session);
          else session.replayShort?.();
        }
        session.syncShort?.(event.data);
      }
    }});
  }).catch(()=>{session.ready=false;});
}
function advanceLikes(session){
  if(session!==clipSession||view.page!=='play'||view.shortOpen||session.mini||document.hidden||
     session.player?.getVideoData?.()?.video_id!==view.id)return;
  const i=view.likeQueue.indexOf(view.id);
  if(i<0)return;
  const byId=new Map(likedVideos(clips()).map(v=>[v.id,v]));
  const next=view.likeQueue.slice(i+1).map(id=>byId.get(id)).find(Boolean);
  if(!next)return;
  const current=data.videos.find(v=>v.id===view.id);
  if(!!current?.short===!!next.short){
    if(next.short)view.shortDepth=(view.shortDepth||0)+1;
    selectClip(next.id);
  }else{
    view.id=next.id;
    view.order=view.likeQueue;
    if(next.short)startReelOrder(next.id);
    render();
  }
}
function selectClip(id,swiped=false,loaded=false){
  delete view.resumeAt;
  const session=clipSession;
  view.watchTab='all';view.watchLimit=12;
  if(view.order&&!view.order.includes(id)){view.order=null;delete view.likeQueue;}
  view.id=id;
  if(view.page!=='play'||!session?.ready||!session.frame.isConnected){
    // 준비 중인 플레이어만 교체하고 뒤의 홈과 스크롤 위치는 유지한다.
    render(0,session?.homeList);
  }else{
    // iframe을 DOM에서 떼면 다시 로드되므로 주변의 제목·목록·미리보기만 바꾼다.
    const template=document.createElement('template');
    template.innerHTML=clipPage(id,true);
    const next=template.content;
    const rail=main.querySelector('.cn-reels');
    const parts=rail?['.cn-clip-bar','.cn-caption','.cn-neighbor']:['.cn-view-info'];
    if(!swiped){releaseReels?.();releaseReels=null;}
    for(const selector of parts){
      const nodes=next.querySelectorAll(selector);
      main.querySelectorAll(selector).forEach((node,i)=>node.replaceWith(nodes[i]));
    }
    if(!session.homeList)main.scrollTop=0;
    showCommentCount();
    if(rail&&!swiped)releaseReels=bindReels(rail);
    session.frame.title=next.querySelector('iframe').title;
    session.syncShort?.();
    session.watchLoad?.(id);
    if(!loaded){
      try{session.player.loadVideoById(id);}
      catch{render(0,session.homeList);}
    }
  }
  main.focus({preventScroll:true});
}

// 쇼츠 도구는 영상 위를 덮지 않는다. 목록을 열어도 기존 플레이어는 계속 재생한다.
function shortBar(){
  return '<div class="cn-clip-bar">'+btn('back',svg('back'),'뒤로')+
    '<h1>'+btn('shortList','쇼츠'+svg('down')+'<span class="cn-queue-icon">'+svg('list')+'</span>','쇼츠 목록','cn-short-menu')+'</h1>'+
    '<button type="button" data-cn="shortAudio" aria-label="소리 끄기" disabled>'+svg('audio')+'</button>'+
    btn('librarySearch',svg('search'),'클립 검색')+'</div>';
}
// 공식 플레이어의 현재 영상과 일치할 때만 소리와 탐색 위치를 표시한다.
function bindShortControls(session){
  const root=session.frame.closest('.cn-player'),player=session.player;
  let remembered,playingId,pausedId,loopFrame,rewinding=false,quick,hideTimer;
  let activated=window.navigator?.userActivation?.isActive;
  const current=()=>clipSession===session&&session.frame.isConnected&&view.page==='play'&&!document.hidden&&
    !session.pauseForPanel&&!releaseReels?.pending?.()&&player.getVideoData?.()?.video_id===view.id;
  // 종료 화면이 뜨기 직전의 짧은 구간만 프레임 단위로 확인한다.
  function finishLoop(){
    loopFrame=null;
    if(!current()||view.likeQueue||playingId!==view.id||player.getPlayerState?.()!==1||
       root.querySelector('.cn-reel-seek:active'))return;
    const remaining=(player.getDuration()-player.getCurrentTime())/(player.getPlaybackRate?.()||1);
    if(!(remaining>0&&remaining<.4))return;
    if(remaining>.032){
      loopFrame=requestAnimationFrame(finishLoop);
      return;
    }
    rewinding=true;
    try{player.seekTo(0,true);}catch{} // 실패하거나 이미 끝났으면 종료 이벤트로 복구한다.
  }
  session.replayShort=()=>{
    if(!current()||playingId!==view.id||player.getPlayerState?.()!==0)return;
    playingId=null;
    try{
      player.seekTo(0,true);
      player.playVideo();
    }catch{session.failed('error');}
  };
  function hideSeek(){
    clearTimeout(hideTimer);
    quick?.remove();
    quick=null;
  }
  function delayHide(){
    clearTimeout(hideTimer);
    hideTimer=setTimeout(()=>{
      if(quick?.querySelector('input:active,input:focus-visible'))return delayHide();
      hideSeek();
      // 터치 조작부가 닫힌 뒤 같은 영상에 다시 들어오는 포커스도 받을 수 있게 한다.
      if(current()&&!view.shortOpen&&touchVideo()&&document.activeElement===session.frame&&
         !session.frame.matches(':focus-visible')&&player.getPlayerState?.()===1)session.frame.blur();
    },4050);
  }
  function showSeek(){
    if(!current()||view.shortOpen||playingId!==view.id||!player.getDuration?.())return;
    if(!quick?.isConnected){
      const caption=root.querySelector('.cn-caption');
      if(!caption)return;
      quick=document.createElement('div');
      quick.className='cn-quick-seek';
      quick.innerHTML=shortSeekInput(view.id);
      const row=quick,slider=row.querySelector('input');
      let press;
      slider.onpointerdown=event=>{
        if(!event.isPrimary||event.button!==0)return;
        press={id:event.pointerId,x:event.clientX};
        slider.setPointerCapture(event.pointerId);
        clearTimeout(hideTimer);
      };
      slider.onpointermove=event=>{
        if(event.pointerId===press?.id&&Math.abs(event.clientX-press.x)>2)
          row.classList.add('is-scrubbing');
      };
      slider.onpointerup=slider.onpointercancel=slider.onlostpointercapture=event=>{
        if(event.pointerId!==press?.id)return;
        press=null;
        row.classList.remove('is-scrubbing');
        if(row===quick)delayHide();
      };
      row.oninput=()=>{if(!press)delayHide();};
      caption.append(quick);
    }
    delayHide();
    updateSeek(quick.querySelector('input'),view.id);
  }
  // 유튜브가 터치를 직접 처리한다. 프레임 포커스와 일시정지·재개 신호만 관찰한다.
  function focusFrame(){
    requestAnimationFrame(()=>{
      if(document.activeElement===session.frame)showSeek();
    });
  }
  window.addEventListener('blur',focusFrame);
  function sync(state){
    if(clipSession!==session||document.hidden)return;
    // 이미 포커스가 있는 프레임의 재터치는 새 사용자 입력이 감지될 때만 표시한다.
    const active=window.navigator?.userActivation?.isActive;
    if(active&&!activated&&document.activeElement===session.frame)showSeek();
    activated=active;
    const sound=root.querySelector('[data-cn=shortAudio]');
    if(sound&&player.isMuted&&player.mute&&player.unMute){
      const muted=player.isMuted()||player.getVolume?.()===0;
      if(sound.disabled||sound.dataset.mute!==String(muted)){
        sound.disabled=false;sound.dataset.mute=String(muted);
        sound.setAttribute('aria-label',muted?'소리 켜기':'소리 끄기');
        sound.innerHTML=svg(muted?'silent':'audio');
      }
    }
    const activeId=view.id;
    if(quick&&(view.shortOpen||!quick.isConnected))hideSeek();
    if(player.getVideoData?.()?.video_id!==activeId)return;
    const playing=player.getPlayerState?.()===1;
    if(playing){
      if(playingId!==activeId||player.getCurrentTime?.()<1)rewinding=false;
      playingId=activeId;
      if(!view.likeQueue&&!loopFrame&&!rewinding&&player.seekTo&&
         player.getDuration?.()-player.getCurrentTime?.()<.4*(player.getPlaybackRate?.()||1))finishLoop();
    }
    if(state===2&&playingId===activeId&&current()&&!view.shortOpen){
      pausedId=activeId;
      showSeek();
    }else if(state===1){
      if(pausedId===activeId)showSeek();
      pausedId=null;
    }
    // 로딩 중 넘겨 버린 영상은 제외하고, 실제 재생된 마지막 쇼츠만 기기에 기록한다.
    if(clipMemory?.enabled&&!clipMemory.paused&&remembered!==activeId&&playing){
      remembered=activeId;
      clipMemory.resumeShort=[activeId,Date.now()];
      clipMemory.served.set(activeId,Date.now());
      saveClipMemory();
    }
    if(view.shortOpen||quick)updateSeek(root.querySelector('.cn-reel-seek'),activeId);
  }
  function updateSeek(seek,activeId){
    if(!seek||seek.dataset.video!==activeId||seek.matches(':active')||seek.parentElement.classList.contains('is-scrubbing'))return;
    const total=player.getDuration?.(),at=player.getCurrentTime?.();
    if(!player.seekTo||!Number.isFinite(total)||total<=0||!Number.isFinite(at))return;
    if(!seek.oninput){
      seek.oninput=()=>paintShortSeek(seek,player.getDuration());
      seek.onchange=()=>{
        if(seek.isConnected&&clipSession===session&&activeId===view.id&&player.getVideoData?.()?.video_id===activeId)
          player.seekTo(player.getDuration()*Number(seek.value)/1000,true);
      };
    }
    seek.disabled=false;
    seek.value=String(Math.round(at*1000/total));
    paintShortSeek(seek,total);
  }
  session.toggleShortAudio=()=>{
    if(player.isMuted()||player.getVolume?.()===0){
      if(player.getVolume?.()===0)player.setVolume?.(75);
      player.unMute();
    }else player.mute();
    sync();
  };
  session.syncShort=sync;
  sync();
  const tick=setInterval(sync,250);
  session.releaseShort=()=>{
    clearInterval(tick);
    if(loopFrame)cancelAnimationFrame(loopFrame);
    window.removeEventListener('blur',focusFrame);
    hideSeek();
    session.syncShort=null;session.replayShort=null;
  };
}
function shortSeekInput(id){
  return '<span aria-hidden="true">–:––</span>'+
    '<input class="cn-reel-seek" data-video="'+id+'" aria-label="쇼츠 재생 위치" type="range" min="0" max="1000" value="0" disabled>'+
    '<span aria-hidden="true">–:––</span>';
}
function paintShortSeek(seek,total){
  const fraction=Number(seek.value)/1000;
  const at=durationText(Math.floor(fraction*total)),end=durationText(Math.floor(total));
  seek.style.setProperty('--played',fraction*100+'%');
  seek.previousElementSibling.textContent=at;
  seek.nextElementSibling.textContent=end;
  seek.setAttribute('aria-valuetext',at+' / '+end);
}
function shortCaption(v){
  const saved=!!prefs?.shorts?.has(v.id);
  const by=v.by||'YouTube';
  // 같은 시리즈에서도 첫 줄에 에피소드가 보이도록 한다. 원제는 영상 정보에서 유지한다.
  const title=clipTitle(v);
  const parts=title.split(/\s+[｜|]\s+/);
  const headline=parts.length>=3?[...parts.slice(1),parts[0]].join(' · '):title;
  const text='<b class="cn-short-title">'+e(headline)+'</b>';
  const identity=channelAvatar(by,v.channel)+'<span aria-live="polite">'+e(channelName(by))+'</span>';
  const author=channelOK(v.channel)?btn('visitChannel:'+v.channel,identity,by+' 채널 보기','cn-short-author'):
    '<span class="cn-short-author">'+identity+'</span>';
  return '<div class="cn-caption"><div class="cn-reel-details">'+btn('shortInfo',text,'영상 정보 · '+title+' · '+by,'cn-short-meta')+
    '<div class="cn-reel-by">'+author+followButton(v)+'</div></div><div class="cn-reel-actions">'+
    likeButton(v)+btn('ytComments',svg('chat'),'유튜브 댓글과 답글 보기')+
    btn('shortSave',svg('save',saved),saved?'저장 취소':'쇼츠 저장','cn-short-save'+(saved?' picked':''))+
    btn('shortShare',svg('share'),'영상 공유')+'</div></div>';
}
const commentCounts=new Map();
const compactNumber=n=>n.toLocaleString('ko-KR',{notation:'compact',maximumFractionDigits:1});
function commentAvatar(c){
  const badge=channelAvatar(c.author.replace(/^@/,''));
  if(!/^https:\/\/yt[0-9]+\.(?:ggpht\.com|googleusercontent\.com)\//.test(c.avatar||''))return badge;
  return badge.replace('</span>','<img loading="lazy" alt="" referrerpolicy="no-referrer" src="'+e(c.avatar)+'"></span>');
}
function showVideoDetails(video){
  const {views}=commentCounts.get(video)||{};
  const stats=main.querySelector('.cn-stats');
  if(!stats)return;
  stats.textContent=views!=null?'조회수 '+compactNumber(views)+'회':'';
  for(const row of main.querySelectorAll('.cn-up-next')){
    const meta=commentCounts.get(row.dataset.cn.split(':')[1]);
    if(!meta)continue;
    if(meta.views!=null)row.querySelector('.cn-views').textContent=' · 조회수 '+compactNumber(meta.views)+'회';
    if(meta.seconds&&!row.querySelector('time')){
      const time=document.createElement('time');
      time.textContent=durationText(meta.seconds);
      row.querySelector('.cn-shot').append(time);
    }
  }
}
async function showPreview(video,peek){
  if(commentCounts.get(video)?.n===0){
    peek.lastElementChild.textContent='아직 공개 댓글이 없어요.';
    return;
  }
  try{
    const data=await fetchDiscussion(video);
    if((clipSession?.mini?.id||view.id)!==video||!peek.isConnected)return;
    if(!data.ok||!data.items.length){
      if(data.ok||data.code==='disabled')peek.lastElementChild.textContent=data.ok?'아직 공개 댓글이 없어요.':'댓글이 꺼져 있어요.';
      return;
    }
    const sample=data.items.slice(0,3);
    peek.innerHTML=sample.map(c=>'<span class="cn-slide">'+commentAvatar(c)+'<span>'+e(c.text)+'</span></span>').join('');
    if(sample.length<2)return;
    const dots=peek.parentElement.querySelector('.cn-pips');
    dots.innerHTML=sample.map((_,i)=>i?'<i></i>':'<i class="on"></i>').join('');
    peek.addEventListener('scroll',()=>{
      const index=Math.round(peek.scrollLeft/peek.clientWidth);
      Array.from(dots.children).forEach((el,i)=>el.classList.toggle('on',i===index));
    },{passive:true});
  }catch{} // The card remains a working link if a preview cannot be loaded.
}
const pendingComments=new Map();
function fetchDiscussion(video,cursor='',order='relevance'){
  const url='/api/news/comments/'+video+(cursor?'?cursor='+encodeURIComponent(cursor):order==='time'?'?order=time':'');
  if(!pendingComments.has(url)){
    const task=fetch(url,{cache:'no-store',signal:AbortSignal.timeout(11000)}).then(r=>r.json()).finally(()=>pendingComments.delete(url));
    pendingComments.set(url,task);
  }
  return pendingComments.get(url);
}
function showCommentCount(){
  const label=main.querySelector('.cn-count'),video=view.id;
  if(!label)return;
  const paint=()=>{
    if(!label.isConnected||(clipSession?.mini?.id||view.id)!==video)return;
    showVideoDetails(video);
    const preview=main.querySelector('.cn-peek');
    if(preview)showPreview(video,preview);
    const n=commentCounts.get(video)?.n;
    if(n==null)return;
    label.textContent=n.toLocaleString('ko-KR');
    label.closest('button').setAttribute('aria-label','유튜브 댓글 '+n.toLocaleString('ko-KR')+'개와 답글 보기');
  };
  if(commentCounts.get(video)?.until>Date.now())return paint();
  // 재생은 기다리지 않는다. 빠르게 넘긴 영상은 요청을 생략한다.
  setTimeout(async()=>{
    if(!label.isConnected||(clipSession?.mini?.id||view.id)!==video)return;
    try{
      const res=await fetch('/api/news/comments/'+video+'?counts=1',{cache:'no-store'});
      const data=await res.json();
      if(!data.ok||!data.counts)return;
      const until=Date.now()+300000;
      for(const id of new Set([...Object.keys(data.counts),...Object.keys(data.details||{})])){
        commentCounts.set(id,{...data.details?.[id],n:data.counts[id],until});
      }
      paint();
    }catch{} // 통계가 없어도 댓글과 답글을 열 수 있다.
  },550);
}
function commentMore(cursor='',label='댓글 더 보기'){
  return '<button type="button" data-cn="ytMore" data-cursor="'+e(cursor)+'">'+label+'</button>';
}
async function ytWrite(action,body={}){
  try{
    const r=await fetch('/api/news/youtube/'+action,{method:'POST',headers:{'Content-Type':'application/json'},
      cache:'no-store',body:JSON.stringify(body),signal:AbortSignal.timeout(25000)});
    if(r.status===401)return {code:'login'};
    if(!r.ok&&r.status>=500)throw Error();
    return await r.json();
  }catch{return {code:action==='publish'?'uncertain':'unavailable'};}
}
const discussionVideo=()=>clipSession?.mini?.id??view.id;
const commentMiniButton=()=>btn('miniDown',svg('mini'),'미니플레이어로 내리기');
function writeEntry(message=''){
  if(data?.youtubeWrite!==true)return '<a class="cn-comment-out" href="https://www.youtube.com/watch?v='+encodeURIComponent(view.id)+'" target="_blank" rel="noopener noreferrer">'+svg('edit')+'YouTube에서 댓글 쓰기'+svg('out')+'</a>';
  return (message?'<div class="cn-receipt" role="status">'+e(message)+'</div>':'')+
    '<button type="button" class="cn-comment-out" data-cn="ytDraft">'+svg('edit')+'댓글 추가…</button>';
}
function beginDraft(b){
  const panel=b.closest('[data-order]'),video=view.id,box=panel.querySelector('.cn-compose');
  if(box.classList.contains('editing'))return;
  const parent=b.dataset.parent||'',label=parent?'답글':'댓글';
  const to=parent?b.closest('article').querySelector('header b').textContent:'';
  let nonce=crypto.randomUUID(),grant='',sending=false,cycle=0;
  box.classList.add('editing');
  box.innerHTML='<div class="cn-writing"><strong>'+e(parent?to+'님에게 답글':'댓글 작성')+'</strong>'+
    (panel.classList.contains('cn-watch-comments')?commentMiniButton():'')+
    '<button type="button" class="cn-cancel">취소</button></div>'+
    '<textarea rows="2" maxlength="10000" aria-label="'+label+'" placeholder="'+label+'을 입력하세요"></textarea>'+
    '<div class="cn-notice" role="status"></div><div class="cn-authorize"></div>';
  const area=box.querySelector('textarea'),notice=box.querySelector('.cn-notice'),actions=box.querySelector('.cn-authorize'),cancel=box.querySelector('.cn-cancel');
  const current=()=>discussionVideo()===video&&area.isConnected&&!panel.hidden;
  const tell=code=>({
    login:'구글 계정으로 로그인한 회원만 작성할 수 있어요.',account:'앱에 로그인한 구글 계정으로 연결해 주세요.',
    permission:'댓글을 작성하려면 YouTube 권한이 필요해요.',cancel:'연결을 취소했어요.',channel:'이 계정의 YouTube 채널을 확인할 수 없어요.',
    disabled:'댓글이 꺼진 영상이에요.',missing:'영상 또는 원댓글을 확인할 수 없어요.',quota:'오늘의 작성 한도를 다 썼어요.',
    forbidden:'YouTube에서 이 작업을 허용하지 않았어요.',slow:'잠시 후 다시 시도해 주세요.',invalid:'댓글 내용과 작성 대상을 확인해 주세요.',
    duplicate:'같은 내용을 이미 전송했어요. 먼저 댓글을 확인해 주세요.',uncertain:'게시 결과를 확인하지 못했어요. 다시 보내기 전에 댓글을 확인해 주세요.'
  })[code]||'연결을 확인하지 못했어요. 잠시 후 다시 시도해 주세요.';
  function close(message=''){
    cycle++;
    box.classList.remove('editing');box.innerHTML=writeEntry(message);
    if(!message&&b.isConnected)b.focus({preventScroll:true});
  }
  cancel.onclick=()=>{if(!sending)close();};
  area.oninput=()=>{
    nonce=crypto.randomUUID();
    const send=grant&&actions.querySelector('.cn-publish');
    if(send)send.disabled=!area.value.trim();
  };
  function button(text,fn,cls=''){
    const el=document.createElement('button');el.type='button';el.textContent=text;el.className=cls;
    el.onclick=fn;actions.append(el);return el;
  }
  async function checkConnection(){
    const turn=++cycle;
    actions.replaceChildren();
    notice.textContent='채널 확인 중…';
    let info=await ytWrite('status');
    if(!current()||turn!==cycle)return;
    if(info.code==='unavailable'&&!info.authorizationFailed){
      await new Promise(resolve=>setTimeout(resolve,650));
      if(!current()||turn!==cycle)return;
      info=await ytWrite('status');
    }
    if(!current()||turn!==cycle)return;
    if(info.code==='pending')return waitForChannel(turn);
    render(info);
  }
  function render(data){
    if(!current())return;
    cycle++;actions.replaceChildren();
    if(!data.ok||!data.grant){
      grant='';
      notice.textContent=['connect','pending'].includes(data.code)?'':tell(data.code);
      if(data.code==='review'){notice.textContent='현재는 YouTube에서 작성할 수 있어요.';return;}
      if(data.code==='login'||data.code==='quota')return;
      if(!data.authorizationFailed&&(['unavailable','slow','forbidden'].includes(data.code)||!data.code)){
        button('연결 상태 다시 확인',checkConnection,'cn-publish');return;
      }
      actions.innerHTML='<div>앱에 로그인한 Google 계정으로 연결하세요. YouTube 관리 권한은 채널 확인과 직접 누른 댓글·답글 게시에만 사용해요. 연결은 최대 1시간 유지돼요. '+
        '<a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer">YouTube 약관</a> · '+
        '<a href="/privacy.html#clips" target="_blank" rel="noopener noreferrer">개인정보처리방침</a></div>';
      button('Google로 YouTube 연결',connect,'cn-publish');return;
    }
    grant=data.grant;
    notice.textContent=data.channel+(data.handle?' · '+data.handle:'')+' 채널로 YouTube에 공개돼요.';
    button('연결 끊기',async()=>{
      if(sending)return;
      actions.replaceChildren();
      const r=await ytWrite('release');
      if(current()){
        if(r.ok)render({code:'connect'});
        else checkConnection();
      }
    });
    button(label+' 게시',publish,'cn-publish').disabled=!area.value.trim();
  }
  async function connect(){
    const turn=++cycle;
    const popup=window.open('about:blank','_blank');
    if(popup)popup.opener=null;
    actions.replaceChildren();notice.textContent='연결을 준비하고 있어요…';
    const r=await ytWrite('connect');
    if(!current()||turn!==cycle||!r.url){popup?.close();if(turn===cycle)render(r);return;}
    if(popup)popup.location.replace(r.url);
    else{
      const link=document.createElement('a');link.href=r.url;link.target='_blank';link.rel='noopener noreferrer';
      link.textContent='Google 동의 화면 열기';actions.append(link);
    }
    waitForChannel(turn);
  }
  async function waitForChannel(turn){
    notice.textContent='구글에서 승인한 뒤 이 화면으로 돌아와 주세요. 작성한 글은 유지돼요.';
    async function check(manual=false){
      if(!current()||turn!==cycle)return;
      const info=await ytWrite('status');
      if(!current()||turn!==cycle)return;
      if(info.code!=='pending')return render(info);
      if(manual)notice.textContent='아직 승인을 기다리고 있어요.';
    }
    button('다시 연결',connect);button('연결 확인',()=>check(true),'cn-publish');
    for(let i=0;i<120&&current()&&turn===cycle;i++){
      await new Promise(resolve=>setTimeout(resolve,i<12?1500:5000));
      if(!document.hidden)await check();
    }
  }
  async function publish(){
    if(!current()||sending||!area.value.trim()||!grant)return;
    sending=true;area.readOnly=true;cancel.disabled=true;
    actions.querySelectorAll('button').forEach(x=>x.disabled=true);
    notice.textContent=label+'을 게시하고 있어요…';
    const r=await ytWrite('publish',{video,parent,text:area.value,grant,nonce});
    if(!current())return;
    sending=false;area.readOnly=false;cancel.disabled=false;
    if(r.ok){
      close(label+'을 YouTube에 보냈어요. 검토 후 표시될 수 있어요.');
      commentCounts.delete(video);
      const order=parent?panel.dataset.order:'time';
      panel.dataset.order=order;
      for(const opt of panel.querySelectorAll('.cn-sort button'))opt.setAttribute('aria-pressed',String(opt.dataset.cn==='ytSort:'+order));
      const list=panel.querySelector('.cn-thread');
      list.innerHTML=commentMore();list.scrollTop=0;loadComments(list.firstElementChild);
    }else if(r.code==='connect')await checkConnection();
    else{
      actions.querySelectorAll('button').forEach(x=>x.disabled=false);
      notice.textContent=tell(r.code);
      if(['uncertain','duplicate'].includes(r.code))actions.querySelector('.cn-publish').disabled=true;
    }
  }
  area.focus({preventScroll:true});
  checkConnection();
}
function commentRow(video,c,reply,short){
  const name=e(c.author);
  const author=c.channel?'<a target="_blank" rel="noopener noreferrer" href="https://www.youtube.com/channel/'+encodeURIComponent(c.channel)+'">'+name+'</a>':name;
  const url='https://www.youtube.com/watch?v='+video+'&amp;lc='+encodeURIComponent(c.id);
  const fold=c.text.length>120||c.text.split('\n').length>4;
  const replyAction=data?.youtubeWrite!==true?
    '<a href="'+url+'" target="_blank" rel="noopener noreferrer">YouTube에서 답글'+svg('out')+'</a>':
    '<button type="button" data-cn="ytDraft" data-parent="'+e(c.id)+'">답글</button>';
  return '<article class="cn-comment"><div>'+commentAvatar(c)+'<div><header><b>'+author+'</b> · '+clipAge(Date.parse(c.date))+
    '<a target="_blank" rel="noopener noreferrer" aria-label="유튜브 원문 보기" href="'+url+'">'+svg('out')+'</a></header>'+
    '<p class="'+(fold?'cn-folded':'')+'">'+e(c.text)+'</p>'+
    (fold?'<button type="button" data-cn="ytText" aria-expanded="false">자세히 보기</button>':'')+
    (reply?'':'<div class="cn-reactions">'+replyAction+'</div>')+'</div></div>'+
    (c.replies?'<button type="button" data-cn="ytReplies" aria-expanded="false">'+svg('down')+(short?'답글 보기':'답글 '+e(c.count)+'개')+'</button>'+
      '<section class="cn-replies" hidden>'+commentMore(c.replies,'답글 더 보기')+'</section>':'')+'</article>';
}
async function loadComments(b){
  if(b.disabled)return;
  const video=discussionVideo(),cursor=b.dataset.cursor,replies=!!b.closest('.cn-replies');
  const status=document.createElement('p');
  status.className='cn-comment-status';
  status.setAttribute('role','status');
  status.textContent=replies?'답글을 불러오는 중…':'댓글을 불러오는 중…';
  if(b.previousElementSibling?.classList.contains('cn-comment-status'))b.previousElementSibling.remove();
  b.before(status);b.disabled=b.hidden=true;
  const current=()=>discussionVideo()===video&&b.isConnected;
  try{
    const result=await fetchDiscussion(video,cursor,b.closest('[data-order]')?.dataset.order);
    if(!current())return;
    if(!result.ok){
      const message={disabled:'이 영상은 유튜브 댓글이 꺼져 있어요.',missing:'지금은 유튜브에서 이 내용을 볼 수 없어요.',
        expired:'목록이 만료됐어요. 댓글을 닫고 다시 열어 주세요.',quota:'오늘의 댓글 조회 한도를 다 썼어요. 유튜브에서 확인해 주세요.',
        unavailable:'유튜브에서 댓글을 확인해 주세요.'}[result.code];
      if(!message)throw Error();
      if(result.code==='disabled'&&!replies)b.closest('[data-order]').querySelector('.cn-compose').hidden=true;
      status.textContent=message;b.remove();return;
    }
    if(!result.items.length&&!result.next){
      status.textContent=replies?'표시할 답글이 없어요.':cursor?'댓글을 모두 확인했어요.':'아직 공개 댓글이 없어요.';
      if(!replies&&!cursor)status.insertAdjacentHTML('afterbegin',svg('chat'));
    }else{
      const short=!!b.closest('.cn-short-sheet');
      const rows=result.items.map(c=>commentRow(video,c,replies,short)).join('');
      b.insertAdjacentHTML('beforebegin',rows+(result.next?commentMore(result.next,replies?'답글 더 보기':'댓글 더 보기'):''));
      status.remove();
    }
    b.remove();
  }catch{
    if(!current())return;
    status.textContent='잠시 후 다시 시도해 주세요.';
    b.disabled=b.hidden=false;b.textContent='다시 불러오기';
  }
}
function bindCommentGrip(panel,session){
  const grip=panel.querySelector('.cn-grip'),host=panel.closest('.cn-cinema,.cn-player');
  const screen=host.querySelector('.cn-screen'),short=host.classList.contains('cn-player');
  let start=null,drag=0,expanded=false,resume=false;
  const travel=()=>Math.max(1,short?host.clientHeight-panel.clientHeight:screen.offsetHeight);
  let extent=travel();
  function move(offset,animate){
    host.classList.toggle('cn-grabbing',!animate);
    if(panel.style){
      panel.style.transform='';
      if(!short)panel.classList.remove('cn-reveal');
    }
    if(short){
      host.style.setProperty('--sheet-lift',offset+'px');
    }else screen.style.marginTop=-offset+'px';
  }
  function set(open){
    if(open&&!expanded){
      resume=session?.player?.getPlayerState?.()===1;
      if(session)session.pauseForPanel=()=>{
        resume=true;
        session.player?.pauseVideo?.();
      };
      session?.player?.pauseVideo?.();
    }
    if(!open&&session)delete session.pauseForPanel;
    expanded=open;
    move(open?extent:0,true);
    host.classList.toggle('cn-reading',open);
    grip.setAttribute('aria-expanded',String(open));
    grip.setAttribute('aria-label',open?'댓글 원래 크기로':'댓글 크게 보기');
    if(!open&&resume&&session===clipSession&&!document.hidden)session.player?.playVideo?.();
    if(!open)resume=false;
  }
  grip.onpointerdown=ev=>{
    if(!ev.isPrimary)return;
    if(!expanded)extent=travel();
    start=ev.clientY;drag=0;grip.setPointerCapture(ev.pointerId);
  };
  grip.onpointermove=ev=>{
    if(start===null)return;
    drag=start-ev.clientY;
    move(Math.max(0,Math.min(extent,(expanded?extent:0)+drag)),false);
    if(!expanded&&drag<0&&panel.style&&clipMotion(panel)){
      panel.classList.add('cn-reveal');
      panel.style.transform='translateY('+Math.min(-drag,panel.clientHeight)+'px)';
    }
  };
  grip.onpointerup=ev=>{
    if(start===null)return;
    drag=start-ev.clientY;start=null;
    if(!expanded&&drag < -52){
      if(clipMotion(panel)&&panel.style.transform){
        const from=panel.style.transform;
        set(false);
        panel.classList.add('cn-reveal');
        const slide=panel.animate([{transform:from},{transform:'translateY(100%)'}],
          {duration:145,easing:'cubic-bezier(.32,0,.7,.4)',fill:'both'});
        const id=view.id;
        slide.onfinish=()=>{
          if(session===clipSession&&!session?.mini&&view.id===id&&view.shortOpen&&grip.isConnected&&!panel.hidden&&history.state?.shortPanel)history.back();
          else{slide.cancel();panel.classList.remove('cn-reveal');}
        };
      }else{set(false);history.back();}
      return;
    }
    set(Math.abs(drag)<5?!expanded:drag>36?true:drag< -36?false:expanded);
  };
  grip.onpointercancel=()=>{start=null;set(expanded);};
  grip.onclick=ev=>{if(!ev.detail)set(!expanded);};
  const heading=panel.querySelector('.cn-comment-head');
  if(heading&&heading!==grip){
    heading.onpointerdown=ev=>{
      if(!ev.target.closest('button,a'))grip.onpointerdown(ev);
    };
  }
  panel.collapseForMini=()=>{
    start=null;
    set(false);
    screen.style.removeProperty('margin-top');
  };
  panel.resetGrip=()=>{
    panel.getAnimations?.().forEach(anim=>anim.cancel());
    panel.classList?.remove('cn-reveal');
    if(heading&&heading!==grip)heading.onpointerdown=null;
    grip.onpointercancel=null;grip.onpointerup=null;
    set(false);screen.style.removeProperty('margin-top');host.style.removeProperty('--sheet-lift');
    delete panel.collapseForMini;delete panel.resetGrip;
  };
}
function openComments(){
  const v=clips().find(x=>x.id===view.id);
  if(!v||view.page!=='play'||view.shortOpen)return;
  const panel=main.querySelector(v.short?'.cn-short-sheet':'.cn-watch-comments');
  if(!panel)return;
  if(!foldDepth)history.pushState({cn:stack.length+1,shortPanel:true},'');
  view.shortOpen=true;
  panel.setAttribute('aria-label','유튜브 댓글');
  panel.dataset.order='relevance';
  panel.innerHTML='<button type="button" class="cn-grip" aria-label="댓글 크게 보기" aria-expanded="false"></button><div class="cn-comment-head"><strong>댓글</strong>'+
    (v.short?'':commentMiniButton())+
    btn('ytInfo',svg('info'),'유튜브 댓글 안내')+btn('back',svg('close'),'댓글 닫기')+'</div>'+
    '<div class="cn-sort-info" hidden>유튜브 공개 댓글과 답글이에요. 인기순은 유튜브의 관련성 기준이에요. '+
    (data?.youtubeWrite===true?'댓글은 연결한 채널로 공개돼요. 연결을 끊으면 앱의 임시 권한을 지워요. <a target="_blank" rel="noopener noreferrer" href="https://myaccount.google.com/connections">Google 권한 관리</a>':'댓글과 답글은 YouTube에서 작성할 수 있어요.')+'</div>'+
    '<div class="cn-sort"><button type="button" data-cn="ytSort:relevance" aria-pressed="true">인기순</button>'+
    '<button type="button" data-cn="ytSort:time" aria-pressed="false">최신순</button></div>'+
    '<div class="cn-thread">'+commentMore()+'</div>'+
    '<div class="cn-compose">'+writeEntry()+'</div>';
  panel.hidden=false;panel.scrollTop=0;
  bindCommentGrip(panel,clipSession);
  panel.querySelector('[data-cn=back]').focus({preventScroll:true});
  loadComments(panel.querySelector('[data-cn=ytMore]'));
}
function positionShort(items,tile){
  const grid=items.closest('.cn-film-grid');
  items.scrollLeft=!grid&&tile?tile.offsetLeft-14:0;
  items.scrollTop=grid&&tile?tile.offsetTop:0;
}
function shortLayout(body,grid){
  const items=body.querySelector('.cn-short-results');
  const rect=items.getBoundingClientRect();
  const anchor=items.ownerDocument.elementFromPoint(rect.left+30,rect.top+20)?.closest('.cn-film-card');
  body.classList.toggle('cn-film-grid',grid);
  body.querySelector('.cn-film-grip').setAttribute('aria-expanded',String(grid));
  positionShort(items,anchor);
}
function bindFilmGrip(body){
  const grip=body.querySelector('.cn-film-grip');
  grip.setAttribute('aria-expanded','false');
  let start,dragged=false;
  grip.onpointerdown=ev=>{
    start=ev.clientY;dragged=false;grip.setPointerCapture(ev.pointerId);
  };
  grip.onpointerup=ev=>{
    const dy=ev.clientY-start;
    if(Math.abs(dy)<16)return;
    dragged=true;
    if(dy>0&&!body.classList.contains('cn-film-grid'))history.back();
    else shortLayout(body,dy<0);
  };
  grip.onclick=ev=>{if(dragged&&ev.detail)ev.stopPropagation();};
}
function shortResults(locate=false){
  const body=main.querySelector('.cn-short-sheet');
  const saved=body.querySelector('[data-cn=shortSaved]').getAttribute('aria-pressed')==='true';
  const found=queue(view.id,true).list.filter(v=>v.short&&(!saved||prefs.shorts.has(v.id)));
  const card=v=>{
    const now=view.id===v.id,marked=prefs.shorts.has(v.id);
    const badge=now?'<em><i></i><i></i><i></i><span>재생 중</span></em>':'';
    return '<div class="cn-film-card'+(now?' cn-current':'')+'">'+
      btn('shortPick:'+v.id,clipThumb(v,false)+badge+'<span class="cn-film-copy"><b>'+e(clipTitle(v))+'</b><small>'+
        e(channelName(v.by))+'</small></span>',(now?'재생 중, ':'')+clipTitle(v)+', '+v.by,'cn-short-row')+
      btn('shortMark:'+v.id,svg('save',marked),marked?'저장 취소':'쇼츠 저장','cn-film-mark')+'</div>';
  };
  const results=body.querySelector('.cn-short-results');
  // 첫 화면에 필요한 카드부터 그린다.
  const active=locate?found.findIndex(v=>v.id===view.id):-1;
  let end=Math.max(20,active+6);
  results.innerHTML=found.slice(0,end).map(card).join('')||'<p>북마크를 누른 쇼츠가 여기에 모여요.</p>';
  results.onscroll=()=>{
    if(end>=found.length)return;
    const grid=body.classList.contains('cn-film-grid');
    const near=grid?results.scrollTop+results.clientHeight*3>=results.scrollHeight:
      results.scrollLeft+results.clientWidth*3>=results.scrollWidth;
    if(!near)return;
    results.insertAdjacentHTML('beforeend',found.slice(end,end+20).map(card).join(''));
    end+=20;
  };
  positionShort(results,locate&&results.querySelector('.cn-current'));
}
function shortSheet(mode,message=''){
  const {v,list,i}=queue(view.id,true);
  const body=main.querySelector('.cn-short-sheet');
  if(!body||!v?.short)return;
  delete body.dataset.order;
  body.classList.remove('cn-film-grid');
  const info=mode==='shortInfo';
  if(!view.shortOpen){
    history.pushState({cn:stack.length+1,shortPanel:true},'');
    view.shortOpen=true;
  }
  const skip=list.length>1?(view.shortDepth?btn('shortPrev',svg('back'),'이전 쇼츠'):'')+
    '<span>'+(i+1)+' / '+list.length+'</span>'+btn('shortNext',svg('next'),'다음 쇼츠'):'';
  const title=info?'영상 정보':'쇼츠 목록';
  body.setAttribute('aria-label',title);
  body.innerHTML=info?'<div class="cn-short-head"><strong>'+title+'</strong>'+btn('back',svg('close'),'닫기')+'</div>'+
    '<div class="cn-short-notes"><div class="cn-seek-row">'+shortSeekInput(v.id)+'</div><h2>'+e(clipTitle(v))+'</h2>'+clipBy(v)+
       (hasBrief(v)?'<p>'+e(v.summary)+'</p><p>'+e(v.tip)+'</p>':'')+
       (message?'<p>'+e(message)+'</p>':'')+'<div>'+clipLink(v)+skip+'</div></div>':
      btn('shortLayout','','목록 크기 변경','cn-film-grip')+
      '<div class="cn-short-filter"><strong>쇼츠 목록</strong>'+
      btn('shortSaved',svg('save')+'저장','저장한 쇼츠만 보기')+
      btn('back',svg('close'),'목록 닫기')+'</div><div class="cn-short-results"></div>';
  body.hidden=false;
  if(info)clipSession?.syncShort?.();
  else{
    bindFilmGrip(body);
    body.querySelector('[data-cn=shortSaved]').setAttribute('aria-pressed','false');
    shortResults(true);
  }
  body.querySelector('[data-cn=back]').focus({preventScroll:true});
}
async function shareClip(v,b){
  const url='https://www.youtube.com/'+(v.short?'shorts/':'watch?v=')+v.id;
  try{
    if(navigator.share)return await navigator.share({title:clipTitle(v),url});
    await navigator.clipboard.writeText(url);
    if(view.page==='clip')return toast('영상 링크를 복사했어요.');
    if(b!==main&&view.id===v.id&&b.isConnected){
      b.innerHTML=svg('check');
      setTimeout(()=>{if(b.isConnected)b.innerHTML=svg('share')+(v.short?'':'공유');},1500);
      if(!v.short)toast('영상 링크를 복사했어요.');
    }
  }catch(err){
    if(err.name==='AbortError'||!b.isConnected)return;
    const hint='유튜브에서 열어 공유해 주세요.';
    if(v.short&&view.page==='play')shortSheet('shortInfo',hint);
    else toast(hint);
  }
}
async function shortAction(act,id,b){
  const {v,list}=queue(view.id,true);
  if(view.page!=='play'||!v?.short)return;
  if(act==='shortAudio')return clipSession?.toggleShortAudio?.();
  const body=main.querySelector('.cn-short-sheet');
  if(act==='shortList'&&body?.querySelector('.cn-short-results'))return history.back();
  if(act==='shortLayout')return shortLayout(body,!body.classList.contains('cn-film-grid'));
  if(act==='shortSave'||act==='shortMark'){
    const key=act==='shortSave'?v.id:id;
    if(!list.some(x=>x.id===key))return;
    const set=prefs.shorts,saved=!set.has(key);
    if(saved)set.add(key);else set.delete(key);
    let status=saved?'저장했어요 · 쇼츠 목록에서 보기':'저장을 취소했어요';
    persist(message=>{status=message;});
    b.setAttribute('aria-label',saved?'저장 취소':'쇼츠 저장');
    b.innerHTML=svg('save',saved);
    if(act==='shortMark'){
      if(!saved&&body.querySelector('[data-cn=shortSaved][aria-pressed=true]')){
        b.closest('.cn-film-card').remove();
        const results=body.querySelector('.cn-short-results');
        results.onscroll?.();
        if(!body.querySelector('.cn-film-card'))shortResults();
      }
      if(key!==v.id)return;
      b=main.querySelector('[data-cn=shortSave]');
      b.setAttribute('aria-label',saved?'저장 취소':'쇼츠 저장');
      b.innerHTML=svg('save',saved);
    }
    const author=main.querySelector('.cn-short-author [aria-live]');
    author.textContent=status;
    clearTimeout(timer);
    timer=setTimeout(()=>{if(author.isConnected)author.textContent=channelName(v.by);},1600);
    b.classList.toggle('picked',saved);
    return;
  }
  if(act==='shortShare')return shareClip(v,b);
  if(act==='shortSaved'){
    const saved=b.getAttribute('aria-pressed')!=='true';
    b.setAttribute('aria-pressed',String(saved));
    body.querySelector('.cn-short-filter strong').textContent=saved?'저장한 쇼츠':'쇼츠 목록';
    shortResults(true);return;
  }
  if(act==='shortPick'||act==='shortPrev'||act==='shortNext'){
    if(act==='shortPick'&&!list.some(x=>x.id===id))return;
    history.back();
    if(act!=='shortPick')cycleClip(act==='shortPrev'?-1:1);
    else if(id!==v.id){startReelOrder(id);selectClip(id);}
    return;
  }
  shortSheet(act);
}
function clipPage(id,playing){
  if(!playing)return libraryHome();
  const {v,list,i}=queue(id,true);
  if(!v)return empty('현재 볼 수 없는 클립이에요','',btn('back','돌아가기','','cn-quiet'));
  const n=list.length;
  const bar=v.short?shortBar():'';
  const step=dir=>n>1?btn(dir<0?'prevClip':'nextClip',svg('next'),(dir<0?'이전':'다음')+' 클립','cn-step'):'';
  const origin=window.location?.origin;
  const control=origin&&/^https?:/.test(origin)?'&amp;enablejsapi=1&amp;origin='+encodeURIComponent(origin):'';
  const swipe=!v.short&&touchVideo();
  const pip=!v.short?"picture-in-picture 'none'":"picture-in-picture";
  const restore=v.short&&view?.shortReturn?.id===id?view.shortReturn:null;
  const start=v.short?Math.floor(restore?.at||0):id===view?.id?view.resumeAt:0;
  const display=(v.short?'&amp;controls=0&amp;fs=0':swipe?'&amp;controls=1&amp;fs=0':'&amp;controls=1')+
    (start?'&amp;start='+start:'');
  const embed='<iframe title="'+e(clipTitle(v))+
    '" src="https://www.youtube.com/embed/'+v.id+'?playsinline=1&amp;autoplay='+(restore?.paused?0:1)+'&amp;mute='+(restore?.muted?1:0)+'&amp;rel=0'+display+control+'" allow="autoplay; encrypted-media; '+pip+'; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>';
  const screen='<div class="cn-screen">'+(v.short?embed:'<div class="cn-stage">'+
    (swipe?'<div class="cn-pan">'+embed+'</div>':embed)+
    btn('shrinkWide',svg('shrink'),'화면 축소','cn-shrink')+'</div>')+'</div>';
  if(!v.short)return widePlayer(v,list,i,screen,step);
  const player='<div class="cn-player">'+bar+screen+shortCaption(v)+
    '<section class="cn-short-sheet" hidden></section></div>';
  return shortFeed(player,list,i);
}
function cycleClip(delta){
  const {i,list,v}=queue(view.id,view.page==='play');
  if(i<0||list.length<2)return;
  if(v.short){
    if(delta<0&&!view.shortDepth)return;
    view.shortDepth=(view.shortDepth||0)+delta;
  }
  selectClip(list[(i+delta+list.length)%list.length].id);
}
const gateIcon='<svg viewBox="0 0 40 12" aria-hidden="true" width="40" height="12"><path d="M3 9L20 3L37 9" stroke="currentColor" fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const stories=()=> (data?.posts||[]).filter(p=>!prefs.hide.has(p.id));
const saveButton=()=>btn('saved',svg('save'),'저장한 뉴스');
const rotationLabel=paused=>paused?'뉴스 자동 전환 재생':'뉴스 자동 전환 일시정지';
const rotationIcon=paused=>'<svg aria-hidden="true" width="15" height="15" viewBox="0 0 16 16" fill="currentColor"><path d="'+
  (paused?'M4 2v12l10-6Z':'M3 2h3.5v12H3zm6.5 0H13v12H9.5z')+'"/></svg>';
let headlineTimer;
function stopHeadlines(){
  clearInterval(headlineTimer);
  document.removeEventListener('visibilitychange',syncHeadlines);
}
function syncHeadlines(){
  stopHeadlines();
  const front=main.querySelector('.cn-hero .cn-front');
  if(!front||front.children.length<2||view.newsPaused)return;
  document.addEventListener('visibilitychange',syncHeadlines);
  if(document.hidden)return;
  const panels=[...front.children];
  headlineTimer=setInterval(()=>{
    if(front.matches(':active,:focus-visible'))return;
    const i=panels.findIndex(p=>p.getAttribute('aria-hidden')==='false');
    const next=panels[(i+1)%panels.length];
    const image=next.querySelector('img');
    if(image&&!image.complete)return;
    panels[i].setAttribute('aria-hidden','true');
    next.setAttribute('aria-hidden','false');
    view.heroId=next.dataset.story;
    front.dataset.cn='read:'+view.heroId;
  },5000);
}
function bindHeadlines(){
  const front=main.querySelector('.cn-hero .cn-front');
  if(!front||front.children.length<2)return;
  // 전환 도중 눌렀다면 손을 대는 순간 더 선명했던 기사를 열고 돌아올 때도 유지한다.
  let pressed;
  front.addEventListener('pointerdown',()=>{
    pressed=[...front.children].reduce((a,b)=>Number(getComputedStyle(a).opacity)>Number(getComputedStyle(b).opacity)?a:b);
  });
  front.addEventListener('pointercancel',()=>{pressed=null;});
  front.addEventListener('click',ev=>{
    if(pressed&&ev.detail){
      view.heroId=pressed.dataset.story;
      front.dataset.cn='read:'+view.heroId;
    }
    pressed=null;
  });
  syncHeadlines();
}
function edition(){
  const now=Date.now(),items=stories().slice(0,5),next=items[1];
  const lead=items.find(p=>p.id===view?.heroId)||items[0];
  const mast='<div class="cn-masthead">'+btn('back','<h1>광장</h1>','홈으로 돌아가기','cn-up')+
    '<span>'+date(now)+' '+day(now)+'</span>'+saveButton()+'</div>';
  const toggle=next?btn('rotateNews',rotationIcon(view?.newsPaused),rotationLabel(view?.newsPaused)):'';
  const news='<div class="cn-news-heading"><h2>오늘의 뉴스</h2>'+toggle+btn('feed','전체 뉴스'+svg('next'))+'</div>';
  const feature=lead?btn('read:'+lead.id,items.map(p=>'<div class="cn-feature" data-story="'+e(p.id)+'" aria-hidden="'+(p!==lead)+'">'+
    cover(p)+'<div><small><b>'+e(p.topic)+'</b> · '+(archiveDate(p)||date(p.at))+
    '</small><h2>'+headline(p.title)+'</h2></div></div>').join(''),'','cn-front'):
    !data?empty('뉴스를 불러오는 중이에요'):data.error?empty('뉴스를 불러오지 못했어요','연결 상태를 확인해 주세요.',btn('reload','다시 시도','','cn-quiet')):empty('현재 표시할 뉴스가 없어요');
  return '<div class="cn-plaza">'+mast+plazaBoard()+'<section class="cn-hero">'+news+feature+'</section>'+highlights()+
    (next?btn('continueNews','이어서 볼 소식'+gateIcon,'','cn-gate'):'')+'</div>';
}
function continuation(){
  const now=Date.now(),[,lead,...others]=stories();
  const item=p=>btn('read:'+p.id,'<div><small>'+e(p.topic)+(archiveDate(p)?' · '+archiveDate(p):'')+'</small><h3>'+e(p.title)+'</h3></div>'+cover(p),'','cn-mini');
  return '<div class="cn-follow">'+btn('back',gateIcon+'광장으로','','cn-gate')+'<div><div class="cn-follow-title"><h1>이어서 볼 소식</h1>'+saveButton()+
    '<p>'+date(now)+' '+day(now)+'</p></div>'+(lead?btn('read:'+lead.id,cover(lead)+meta(lead)+'<h2>'+headline(lead.title)+'</h2><p>'+e(lead.short)+'</p>','','cn-front'):'')+
    others.slice(0,5).map(item).join('')+btn('feed','전체 뉴스 보기'+svg('next'),'','cn-all')+'</div></div>';
}
function plazaRender(page,id,y,previous,homeList=null){
  const direction=page==='continued'&&previous==='edition'?1:page==='edition'&&previous==='continued'?-1:0;
  const old=main.firstElementChild,from=main.scrollTop;
  nav.hidden=true;
  head.innerHTML='';
  dialog.classList.remove('cn-large');
  const keep=homeList&&dialog.classList.contains('cn-wide-mode');
  if(keep){
    homeList.root.inert=true;
    main.querySelector('.cn-cinema')?.remove();
    main.insertAdjacentHTML('beforeend',clipPage(id,true));
  }else main.innerHTML=page==='edition'?edition():page==='continued'?continuation():clipPage(id,page==='play');
  if(page==='edition')bindHeadlines();
  if(page==='clip'&&!id)bindLibraryPull(main.firstElementChild);
  const reels=main.querySelector('.cn-reels');
  if(reels)releaseReels=bindReels(reels);
  const embed=main.querySelector('.cn-screen iframe');
  if(embed)attachPlayer(embed);
  if(keep&&clipSession)clipSession.homeList=homeList;
  else main.scrollTop=y;
  if(page==='clip'&&view.libraryPos)restoreLibrary(view.libraryPos);
  if(page==='clip')main.resetClipBar?.();
  main.classList.toggle('cn-fits',main.scrollHeight<=main.clientHeight+1);
  const rail=main.querySelector('.cn-strip');
  if(rail)rail.scrollLeft=view.left||0;
  if(!direction)return;
  // 전환을 시작한 손가락의 남은 움직임이 새 목록을 스크롤하지 않게 한다.
  const scroller=main;
  scroller.classList.add('cn-turning');
  setTimeout(()=>scroller.classList.remove('cn-turning'),340);
  try{navigator.vibrate?.(14);}catch{}
  if(!old||!main.animate||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const last=document.createElement('div');
  last.className='cn-departing';
  last.inert=true;
  last.append(old);dialog.append(last);last.scrollTop=from;
  const opts={duration:345,easing:'cubic-bezier(.24,.72,.21,1)'};
  const frame=n=>({transform:'translateY('+n*100+'%)'});
  const leaving=last.animate([frame(0),frame(-direction)],opts);
  main.animate([frame(direction),frame(0)],opts);
  leaving.finished.then(()=>last.remove(),()=>last.remove());
}

window.addEventListener('home:forecast',()=>{
  if(dialog?.open&&view.page==='edition'){
    const club=main.querySelector('.cn-club');
    if(club&&!club.querySelector('details[open]'))club.innerHTML=clubUpdate();
  }
});

window.newsOpen=(id,manage=false)=>openNews(id,manage,null);
function openNews(id,manage,fromHome){
  if(dialog?.open)return;
  initPrefs();
  plazaOrder=fromHome?new Map():null;
  data=fromHome?.post?{posts:[fromHome.post]}:null;
  stack=[];view={page:fromHome?'edition':manage?'admin':'feed'};
  dialog=document.createElement('dialog');dialog.id='cn-page';dialog.setAttribute('aria-label','오늘의 뉴스');
  dialog.innerHTML='<header></header><main tabindex="-1"></main><nav aria-label="뉴스 탭"></nav><div class="cn-toast" role="status"></div>';
  [head,main,nav,notice]=dialog.children;
  bindClipBar(main);
  document.body.append(dialog);
  history.pushState({cn:1},'');
  dialog.showModal();
  const sheet=dialog;
  const sizing=new ResizeObserver(()=>{
    if(sheet===dialog&&sheet.open)main.classList.toggle('cn-fits',main.scrollHeight<=main.clientHeight+1);
  });
  sizing.observe(main);
  let closing=false,cancelSlide;
  if(fromHome){
    const atEnd=()=>main.scrollHeight-main.clientHeight-main.scrollTop<=2;
    bindScrollGate(sheet,-1,()=>!closing&&view.page==='edition'&&atEnd()&&!!main.querySelector('.cn-gate'),()=>navigate('continued'));
    bindScrollGate(sheet,1,()=>!closing&&view.page==='continued'&&main.scrollTop<=0,()=>history.back());
    bindScrollGate(sheet,1,()=>!closing&&view.page==='edition'&&main.scrollTop<=0,()=>{
      closing=true;history.back();
    });
  }
  dialog.addEventListener('cancel',ev=>{
    if(ev.target!==dialog)return;
    if(ev.cancelable)ev.preventDefault();
    if(ev.cancelable&&clipSession?.isWide?.()){
      clipSession?.shrink?.();return;
    }
    if(!closing&&history.state?.cn)history.back();
  });
  dialog.addEventListener('toggle',ev=>{
    if(ev.target.closest('.cn-club'))main.classList.toggle('cn-fits',main.scrollHeight<=main.clientHeight+1);
  },true);
  dialog.addEventListener('click',handle);
  dialog.addEventListener('submit',ev=>{
    if(ev.target.matches('.cn-find-video')){
      ev.preventDefault();ev.target.querySelector('input').blur();return;
    }
    submit(ev);
  });
  dialog.addEventListener('change',ev=>{if(ev.target.name==='picture')choosePhoto(ev.target);});
  dialog.addEventListener('input',ev=>{
    const check=main.querySelector('[name=confirmed]');
    if(check&&ev.target!==check)check.checked=false;
    if(ev.target.closest('.cn-find-video')){
      view.q=ev.target.value;refreshLibrary();return;
    }
    if(!ev.target.closest('.cn-query'))return;
    view.q=ev.target.value;
    main.querySelector('#cn-results').innerHTML=searchResults();
  });
  window.addEventListener('popstate',function pop(ev){
    // 기기 뒤로가기가 취소 불가능한 cancel을 보내면 브라우저가 대화창 전체를
    // 닫는다. 광장 안으로 돌아오는 경우에만 같은 창을 다시 열어 이전 화면을 그린다.
    if(ev.state?.cn&&!sheet.open)sheet.showModal();
    const depth=ev.state?.cn;
    if(foldDepth){
      const expected=foldDepth;
      foldDepth=null;
      if(depth===expected){
        for(let cn=depth+1;cn<=stack.length+1;cn++)history.pushState({cn},'');
        if(view.shortOpen)history.pushState({cn:stack.length+1,shortPanel:true},'');
        return;
      }
    }
    if(view.shortOpen&&ev.state?.cn===stack.length+1){
      view.shortOpen=false;
      const body=main.querySelector('.cn-short-sheet,.cn-watch-comments');
      const comments=body?.querySelector('.cn-thread');
      if(body){body.resetGrip?.();body.hidden=true;body.classList.remove('cn-film-grid');body.replaceChildren();}
      (comments?main.querySelector('[data-cn=ytComments]'):main)?.focus({preventScroll:true});return;
    }
    if(clipSession?.inlineFull&&ev.state?.cn===stack.length+1){
      clipSession.restore?.();return;
    }
    if(depth===stack.length+1)return;
    if(depth===stack.length&&depth>0&&view.page==='play'&&!view.shortOpen&&
        clipSession?.rebase&&!clipSession.isWide?.()&&!clipSession.mini){
      dockVideo(null,false,true);
      if(clipSession.mini)return;
    }
    if(Number.isInteger(depth)&&depth>0&&depth<=stack.length){
      view=stack[depth-1];stack.length=depth-1;
      if('deck' in view)plazaOrder=view.deck;
      render(view.y);
      if(view.nextTab){const key=view.nextTab;delete view.nextTab;switchLibrary(key);}
      main.focus({preventScroll:true});
      return;
    }
    window.removeEventListener('popstate',pop);
    releaseClipRoot();
    sizing.disconnect();stopHeadlines();releaseReels?.();releaseReels=null;
    seq++;clearTimeout(poll);releaseManual?.();releaseManual=null;
    releasePlayer();
    sheet.querySelector('iframe')?.remove();
    const finish=()=>{
      sheet.close();sheet.remove();data=null;
      fromHome?.onReturn();
    };
    if(fromHome){
      closing=true;cancelSlide?.();
      fromHome.home.scrollTop=fromHome.y;
      slideEdition(sheet,fromHome.home,true,finish);
    }else finish();
  });
  render();if(id)navigate('read',id);load();
  if(fromHome)cancelSlide=slideEdition(sheet,fromHome.home,false,()=>{});
}
})();
