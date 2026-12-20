(() => {
  const home = document.getElementById('view-today');
  if (!home || document.getElementById('didi-launch')) return;
  // Didi uses one silhouette with two flexible shoulders. All dimensions are SVG units.
  function mountDidi(host, initial) {
    host.innerHTML = `<svg viewBox="-12 -32 264 264" width="100%" height="100%" fill="#fffdf8" stroke="#073624" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <ellipse data-j="shadow" cx="120" cy="221" rx="62" ry="7" fill="#145631" opacity=".14" stroke="none"/>
      <g data-j="dust" fill="none" stroke="#70b746" stroke-width="3.5">
        <path d="M59 215l-10-4m20-5-5-7M181 215l10-4m-20-5 5-7"/>
      </g>
      <g data-j="feet"></g>
      <g data-j="body">
        <path data-j="skin"/>
        <path d="M52 151Q97 233 180 163Q162 205 119 203Q67 202 52 151" stroke="none" fill="#f6eae1"/>
        <g fill="#cfcbcd" opacity=".74" stroke="none">
          <ellipse cx="74" cy="110" rx="4" ry="3" transform="rotate(-48 74 110)"/><circle cx="83" cy="104" r="3.5"/>
          <circle cx="170" cy="103" r="3.5"/><circle cx="179" cy="110" r="3"/><circle cx="164" cy="95" r="3"/>
          <ellipse cx="92" cy="187" rx="4" ry="3"/><ellipse cx="106" cy="191" rx="4" ry="3"/><circle cx="113" cy="184" r="3"/>
        </g>
        <!-- The ends stay tucked under the visor and the flap in every pose. -->
        <g data-j="strap" fill="none">
          <path d="M61 102C49 148 73 167 151 176" stroke-width="8"/>
          <path d="M61 102C49 148 73 167 151 176" stroke="#21865c" stroke-width="2.8"/>
          <path d="M79.5 153l-4 8m10-5-4 8" stroke="#ffc453" stroke-width="3"/>
        </g>
        <g data-j="bag" stroke-width="4">
          <path d="M131 167Q130 161 140 161H166Q175 161 175 170L174 182Q172 193 161 193H143Q130 192 130 182Z" fill="#f6a139"/>
          <path d="M132 174H170V182Q169 189 161 189H143Q133 189 132 181Z" fill="#ffcd55" stroke="none"/>
          <path d="M130 169Q129 160 137 160H166Q174 160 173 168L171 173Q168 179 151 180Q134 179 131 173Z" fill="#ffe078"/>
          <path d="M136 166Q136 165 143 165" fill="none" stroke="#fff6cd" stroke-width="2.6"/>
          <rect x="145.5" y="172" width="11" height="13" rx="4.5" fill="#087852" stroke-width="3.3"/>
          <circle cx="151" cy="179" r="2.1" stroke="none" fill="#ffecad"/>
        </g>
        <g data-j="leaf" fill="#bbed36" stroke-width="4">
          <path d="M111 60Q106 12 165 15Q132 24 121 58Z"/>
          <path data-j="blade" d="M118 59Q142 20 177 39Q142 38 126 62Z"/>
        </g>
        <path d="M63 85Q72 50 118 50Q164 49 177 81L167 94Q124 76 64 100Z" fill="#008653"/>
        <path d="M73 79Q96 62 137 66" fill="none" stroke="#48bf83" stroke-width="3"/>
        <path d="M111 73V57L129 62L113 67" fill="white" stroke="white" stroke-width="2.5"/>
        <path d="M52 103Q100 66 174 78Q185 79 186 91Q183 98 172 94Q118 80 60 111Q47 115 52 103Z" fill="#0a9d62"/>
        <g data-j="look">
          <g fill="#ffb49c" stroke="none"><ellipse cx="79" cy="142" rx="10" ry="6"/><ellipse cx="161" cy="142" rx="10" ry="6"/></g>
          <g fill="#fff0d8" stroke="none"><circle cx="75" cy="141" r="1.9"/><circle cx="157" cy="141" r="1.9"/></g>
          <g data-j="eyes" fill="#092c20" stroke="none">
            <ellipse cx="92" cy="128" rx="6" ry="10"/><ellipse data-j="farEye" cx="148" cy="128" rx="6" ry="10"/>
            <g fill="white"><circle cx="90.4" cy="124" r="1.7"/><circle data-j="glint" cx="146.4" cy="124" r="1.7"/></g>
          </g>
          <path data-j="wink" d="M155 121L143 128L155 132" fill="none" stroke-width="5"/>
          <path data-j="happy" d="M83 131q9-17 18 0m38 0q9-17 18 0" fill="none" stroke-width="5.5"/>
          <path data-j="mouth" fill="#ff907d" stroke-width="4"/>
        </g>
        <g data-j="gear">
          <g data-j="scope" stroke-width="4.5">
            <rect x="116" y="116" width="20" height="19" rx="5" fill="#305348"/>
            <path d="M98 111v-4q0-3 4-3h9q4 0 4 4v4" fill="#ffb33c" stroke-width="3"/>
            <rect x="77" y="110" width="53" height="31" rx="10" fill="#ffda45"/>
            <path d="M103 116h16" stroke="#fff9b7" stroke-width="3"/>
            <path d="M113 122h9" stroke-width="3"/>
            <rect x="75" y="109" width="33" height="33" rx="12" fill="#faba3d"/>
            <circle cx="91.5" cy="125.5" r="12.3" fill="#255061" stroke-width="3.5"/>
            <path d="M83 129Q90 119 100 123Q99 135 90 135Q86 134 83 129" stroke="none" fill="#419d9b"/>
            <circle data-j="lensShine" cx="88" cy="121.5" r="3.9" fill="white" stroke="none"/>
            <circle cx="96" cy="130" r="1.9" fill="#a2e8e4" stroke="none"/>
          </g>
          <!-- Mitten grips share the instrument's transform, even during the lift. -->
          <g data-j="hands" stroke-width="4.6">
            <path d="M48.3 146C51 160 68 158 78 149C86 142 85 128 76 126Q68 124 62 133" fill="#fffdf8"/>
            <path d="M192 145C187 163 155 164 134 150C124 143 123 130 131 127C140 123 145 134 153 138Q162 142 171 139" fill="#fffdf8"/>
          </g>
        </g>
        <g data-j="mark"><circle r="17" fill="#008857" stroke="white" stroke-width="3"/><path d="M-8 0l6 6 11-13" fill="none" stroke="white"/></g>
      </g>
      <g data-j="sparkles" fill="#ffd444" stroke="#e6a62a" stroke-width="1">
        <path d="M0-12Q1-1 10 0Q1 1 0 12Q-1 1-10 0Q-1-1 0-12Z"/>
        <path d="M0-9Q1-1 8 0Q1 1 0 9Q-1 1-8 0Q-1-1 0-9Z"/>
        <path d="M0-7Q1-1 6 0Q1 1 0 7Q-1 1-6 0Q-1-1 0-7Z"/>
      </g>
      <g data-j="signals" fill="none" stroke="#109061" stroke-width="4">
        <path d="M23 112Q14 103 19 92"/><path d="M13 118Q-2 103 8 85"/>
      </g>
      <g data-j="waveLines" fill="none" stroke="#009461" stroke-width="4">
        <path d="M6 113Q1 103 5 93M14 101Q11 94 16 87"/>
      </g>
      <g data-j="question" stroke-width="6.3" fill="none">
        <path d="M-9-8C-9-20 10-21 10-10C10-2 0-3 0 5"/>
        <circle cy="15" r="3.6" stroke="none" fill="#073624"/>
      </g>
    </svg>`;
    const j=Object.fromEntries([...host.querySelectorAll('[data-j]')].map(n=>[n.dataset.j,n]));
    const attr=(node,k,v)=>{ if(node.getAttribute(k)!==String(v)) node.setAttribute(k,v); };
    const move=(node,v)=>attr(node,'transform',v);
    function show(node,on) {
      const value=on?'':'none';
      if(node.style.display!==value) node.style.display=value;
    }
    const rad=Math.PI/180, {sin,cos,PI}=Math;
    const clamp=x=>Math.min(1,Math.max(0,x));
    const ease=x=>.5-.5*cos(PI*clamp(x));
    const mix=(a,b,k)=>a+(b-a)*k;
    const feet=[-1,1].map(()=>{
      j.feet.insertAdjacentHTML('beforeend','<g><path fill="#ffd342" d="M-17 1Q-16-10 0-10T18 2Q20 11 1 11T-17 1Z"/><path d="M-8-3l5-2" stroke="white" stroke-width="3"/></g>');
      return j.feet.lastChild;
    });
    // Round shoulders share the exact tangent of the ball, folding inward for a two-hand grip.
    const halfArc=Math.asin(25/73);
    function limb(side,angle,sweep,reach,fold) {
      const a=angle*rad,u=cos(a),v=sin(a);
      const pt=(r,s)=>[120+side*(u*r-v*s),133+v*r+u*s];
      const join=(sign,k)=>pt(73*cos(halfArc)-sign*k*sin(halfArc),25*sign+k*cos(halfArc));
      const neck=reach-15;
      const points=[join(-1,0),join(-1,9),pt(neck-7,sweep-16),pt(neck,sweep-16.5),
        pt(reach-6,sweep-15),pt(reach,sweep-9),pt(reach,sweep),
        pt(reach,sweep+9),pt(reach-6,sweep+15),pt(neck,sweep+16.5),
        pt(neck-7,sweep+16),join(1,-9),join(1,0)];
      if(fold>0){
        for(let i=1;i<12;i++){
          const theta=halfArc*(i/6-1);
          const arc=pt(73*cos(theta),73*sin(theta));
          points[i]=points[i].map((x,k)=>mix(x,arc[k],fold));
        }
      }
      if(side<0)points.reverse();
      return {path:'A73 73 0 0 1 '+points[0]+' C'+points.slice(1).join(' '),tip:points[6]};
    }

    // Three equal flights with short, elastic ground contacts. No height decay.
    const height=38, launch=.20, flight=.48, contact=.12, period=flight+contact;
    const landing=launch+2*period+flight;
    function jump(t){
      let h=0, stretch=0, flare=0, impact=0, air=0;
      if(t<launch){
        stretch=t<.13 ? -.16*ease(t/.13) : mix(-.16,.09,ease((t-.13)/.07));
      }else if(t<landing){
        const local=(t-launch)%period;
        if(local<flight){
          const u=local/flight;
          air=4*u*(1-u);
          h=height*air;
          stretch=.09*(1-air)**3;
          flare=sin(PI*u);
        }else{
          const v=(local-flight)/contact;
          stretch=.09-.27*sin(PI*v)**2;
        }
      }else{
        const v=t-landing;
        if(v<.07) stretch=mix(.09,-.18,ease(v/.07));
        else if(v<.18) stretch=mix(-.18,.028,ease((v-.07)/.11));
        else stretch=.028*(1-ease((v-.18)/.14));
      }
      for(let i=0;i<3;i++){
        const age=t-(launch+flight+i*period);
        if(age>=0 && age<.18) impact=sin(PI*age/.18);
      }
      return {h,stretch,flare,impact,air};
    }
    function sample(state,t,still) {
      const phase=t%6, wave=state==='wave';
      const hello=wave ? (still?1:1-ease((phase-1.78)/.38)) : 0;
      const lift=wave ? hello+ease((phase-5.62)/.38)*(1-hello) : 0;
      const listen=state==='listen', query=state==='search', joy=state==='ready', puzzled=state==='unsure';
      const jumping=joy && !still && t<landing+.32;
      const hop=jump(jumping?t:3);
      const {h,stretch,flare,impact,air}=hop;
      const breath=still?0:sin(2.65*t);
      const wag=sin(10*PI*phase/3-.55);
      const rock=sin(5*PI*phase/3-.5);
      const qpos=time=>sin(PI*.5*cos(PI*(time-.19)/1.42));
      const q=puzzled?(still?1:qpos(t)):0;
      const tip=puzzled?(still?1:qpos(t-.13)):0;
      const pan=query ? (still?0:sin(2.9*t-.4)):0;
      const tilt=listen ? -8+2*sin(2.6*t) : query ? -3+pan*5 :
        joy ? (jumping ? sin(2*PI*(t-launch)/period)*2.4 : 0) :
        puzzled ? 10*tip : mix(breath,3+rock*2.7,lift);
      const down=[24+breath*1.6,12+breath,98];
      const up=[6-2*flare,-16-7*flare,99+3*flare];
      const left=joy ? up : listen ? [4,-11+1.7*breath,94] :
        query ? [19,8,94] : puzzled ? [19+tip*8,5+tip*10,95] :
        [mix(down[0],7+wag*7,lift),mix(down[1],-17+12*wag,lift),mix(97,102+rock*1.4,lift)];
      const right=joy ? up : query ? [19,8,94] : puzzled ? [19-tip*8,5-tip*10,95] : down;
      const delayed=jumping ? jump(Math.max(0,t-.05)).stretch : 0;
      const settle=joy ? ease((t-landing-.32)/.25) : 1;
      const blink=still ? 0 : Math.max(0,1-Math.abs(t%4.1-2.53)/.092);
      return {
        a:left[0],s:left[1],r:left[2],b:right[0],z:right[1],w:right[2],
        tilt,h,air,flare,impact,stretch:stretch+.007*breath*settle,
        shift:wave ? rock*1.6*lift : puzzled ? 2*tip : query ? pan*1.8 : 0,
        leaf:3.7*sin(3.9*t)-tilt*.43+delayed*51+air*6,
        blade:2.6*sin(4.5*t-.75)-stretch*25,
        bag:7+1.9*sin(2.65*t-.72)-tilt*.33+delayed*22+flare*3,
        gazeX:query ? 5 : puzzled ? 4*q : listen ? -1.4 : 0,
        gazeY:puzzled ? -5 : query ? -1 : -breath*.6*settle,
        happy:+joy, smile:joy ? 1 : lift, round:+(listen||puzzled),blink,
        grip:+query, pan,q,question:+puzzled, waveLines:lift*ease((-wag+.9)/1.75),
        tap:lift*ease((rock+.1)/1.1),
        sheen:joy ? flare : 0, badge:joy ? (still ? 1 : ease((t-.13)/.2)) : 0,
        signal:+listen, ripple:still ? .4 : (1-cos(2*PI*t/1.35))*.5
      };
    }

    function draw(p){
      const {tilt,h,air,flare,impact,stretch,shift,grip}=p;
      const sy=1+stretch, sx=sy**(-.79);
      move(j.body,'translate('+(120+shift)+' '+(206-h)+') scale('+sx+' '+sy+') translate(-120 -206) rotate('+tilt+' 120 133)');
      move(j.leaf,'rotate('+p.leaf+' 119 58)');
      move(j.blade,'rotate('+p.blade+' 119 58)');
      move(j.bag,'rotate('+p.bag+' 151 174)');
      move(j.look,'translate('+p.gazeX+' '+p.gazeY+')');
      move(j.eyes,'translate(0 128) scale(1 '+Math.max(.06,1-p.blink-p.happy)+') translate(0 -128)');
      show(j.eyes,p.happy<.48);show(j.happy,p.happy>=.48);
      const wink=grip>.46;
      show(j.wink,wink);show(j.farEye,!wink);show(j.glint,!wink);
      const mouthWidth=8+3*p.smile-4*p.round;
      const rim=7-4*p.smile-9*p.round, lip=8+16*p.smile+2*p.round;
      move(j.mouth,'translate('+(-15*grip)+' '+(6*grip)+')');
      attr(j.mouth,'d','M'+(120-mouthWidth)+' 142q'+mouthWidth+' '+rim+' '+(2*mouthWidth)+' 0q-'+mouthWidth+' '+lip+' -'+(2*mouthWidth)+' 0Z');
      if(p.round>.65)attr(j.mouth,'d','M116 144a4 5 0 1 0 8 0a4 5 0 1 0-8 0');
      const left=limb(-1,p.a,p.s,p.r,grip),right=limb(1,p.b,p.z,p.w,grip);
      attr(j.skin,'d','M120 60'+right.path+' A73 73 0 0 1 120 206 '+left.path+' A73 73 0 0 1 120 60Z');
      for(const [i,foot] of feet.entries()){
        const side=i?1:-1, compress=Math.min(0,stretch),toe=i?0:p.tap;
        move(foot,'translate('+(120+side*(27*sx+air*2.2)+shift*.32)+' '+(210-h-air*4-11*compress-1.5*toe)+') rotate('+(side*(air*19+4-11*toe))+') scale('+(1-compress)+' '+(1+compress)+')');
      }
      show(j.gear,grip>.02);
      if(grip>.02){
        const size=.86+.14*grip;
        move(j.lensShine,'translate('+(2.1*p.pan)+' '+(-.9*p.pan)+')');
        move(j.gear,'translate(120 '+(143+22*(1-grip))+') scale('+size+') rotate('+((grip-1)*6)+' ) translate(-120 -143)');
        attr(j.gear,'opacity',ease(grip*1.45));
      }
      show(j.mark,p.badge>.01);
      if(p.badge>.01)move(j.mark,'translate('+(right.tip[0]-2)+' '+(right.tip[1]-15)+') scale('+(p.badge*.84)+')');
      show(j.question,p.question>.01);
      if(p.question>.01){
        const q=p.q;
        move(j.question,'translate('+(120+92*q)+' '+(-14+79*Math.abs(q)**9)+') rotate('+(14*q)+') scale('+(p.question*(.70+.30*q*q))+')');
      }
      show(j.signals,p.signal>.05);
      if(p.signal>.05){
        move(j.signals,'translate('+(-3*p.ripple)+' '+(2*p.ripple)+')');
        attr(j.signals,'opacity',p.signal*(.4+.6*sin(PI*p.ripple)));
      }
      show(j.waveLines,p.waveLines>.03);
      if(p.waveLines>.03){
        attr(j.waveLines,'opacity',p.waveLines);
        move(j.waveLines,'translate(0 '+(-19*p.waveLines)+')');
      }
      show(j.sparkles,p.sheen>.015);
      if(p.sheen>.015){
        [[19,46],[191,13],[214,40]].forEach(([x,y],i)=>{
          move(j.sparkles.children[i],'translate('+x+' '+(y-8*flare)+') scale('+(p.sheen**(1+i*.24))+') rotate('+(18*p.sheen-14)+')');
        });
      }
      show(j.dust,impact>.02);
      if(impact>.02){
        attr(j.dust,'opacity',impact);
        move(j.dust,'translate(120 215) scale('+(1+.15*impact)+' '+impact+') translate(-120 -215)');
      }
      attr(j.shadow,'rx',64*sx-air*22);
      attr(j.shadow,'ry',7-2.5*air);
      attr(j.shadow,'opacity',.15-air*.085);
    }
    const reduce=matchMedia('(prefers-reduced-motion: reduce)');
    let state=initial, start=performance.now(), visible=false, frame=0, last=-1;
    let previous=null, current=null, queued='';
    // A very quick API response can otherwise hide the scope for the whole action.
    // Only the motion waits. The answer itself is displayed immediately.
    function switchTo(next,now){
      previous=current;state=next;start=now;queued='';
    }
    function paint(now){
      if(queued && now-start>=540) switchTo(queued,now);
      const t=Math.max(0,(now-start)/1000), still=reduce.matches;
      const value=sample(state,still ? .43:t,still);
      if(previous && !still){
        const blend=ease(t/(state==='ready' ? .185:.24));
        if(blend===1)previous=null;
        else for(const key in value){
          if(key==='q' && !previous.question)continue;
          if(key==='q' && !value.question) value.q=previous.q;
          else value[key]=mix(previous[key],value[key],blend);
        }
      }
      current=value;
      draw(value);
      last=now;
    }
    function tick(now){
      const idle=state==='wave' && (now-start)%6000>2250 && (now-start)%6000<5500;
      if(now-last>=(idle?32:15))paint(now);
      frame=requestAnimationFrame(tick);
    }
    function refresh(){
      cancelAnimationFrame(frame);
      if(!visible || document.hidden)return;
      if(queued && reduce.matches)switchTo(queued,performance.now());
      paint(performance.now());
      if(!reduce.matches)frame=requestAnimationFrame(tick);
    }
    const observer=new IntersectionObserver(entries=>{
      visible=entries[entries.length-1].isIntersecting;
      refresh();
    });
    observer.observe(host);
    document.addEventListener('visibilitychange',refresh);
    reduce.addEventListener('change',refresh);
    paint(start);
    return next=>{
      const now=performance.now();
      if(next==='listen' && state==='listen' && !queued)return;
      if(!reduce.matches && state==='search' && (next==='ready'||next==='unsure') && now-start<540){
        queued=next;return;
      }
      switchTo(next,now);
      refresh();
    };
  }
  const launch=document.createElement('button');
  launch.id='didi-launch'; launch.type='button';
  launch.setAttribute('aria-label','AI 비서 디디에게 물어보기');
  launch.setAttribute('aria-haspopup','dialog');
  launch.innerHTML='<i class="dd-face" aria-hidden="true"></i><b>디디 AI</b>';
  home.append(launch);
  const box=document.createElement('dialog');
  box.id='didi-chat'; box.setAttribute('aria-labelledby','dd-title');
  box.innerHTML=`<header><i class="dd-face" aria-hidden="true"></i><section><strong id="dd-title">디디</strong><small>나의 AI 캐디 비서</small></section><button type="button" aria-label="대화 닫기" data-close>×</button></header>
    <section class="dd-log" role="log" aria-label="디디와 대화" aria-live="polite"></section>
    <section class="dd-quick"><button>내일 내 순번은?</button><button>내일 날씨는?</button><button>오늘 하루 요약</button><button>이번 달 수익 PDF</button><button>오늘 사진</button><button>오늘 근무는?</button><button>도움말</button></section>
    <form><input aria-label="디디에게 질문" placeholder="내일 몇 번이야?" maxlength="160" autocomplete="off" enterkeyhint="send" required><button aria-label="보내기"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20V4m-7 7 7-7 7 7"/></svg></button></form>`;
  document.body.append(box);
  const get=s=>box.querySelector(s), log=get('.dd-log'), field=get('input'), face=get('.dd-face');
  mountDidi(launch.querySelector('.dd-face'),'wave');
  const pose=mountDidi(face,'listen');
  field.addEventListener('input',()=>{if(!pending)pose('listen');});
  let context, pending;
  function say(text,mine=false) {
    const bubble=document.createElement('p');
    bubble.textContent=text;
    if(mine) bubble.className='dd-mine';
    log.append(bubble);
    if(log.children.length>40) log.firstChild.remove();
    log.scrollTop=log.scrollHeight;
    return bubble;
  }
  function busy(on) {
    box.querySelectorAll('form button,.dd-quick button,.dd-ask').forEach(b=>b.disabled=on);
    field.readOnly=on;
  }
  function action(bubble,label,fn,kind='') {
    const b=document.createElement('button');
    b.type='button'; b.className='dd-action '+kind; b.textContent=label;
    b.onclick=fn; bubble.append(b);
    return b;
  }
  const viewer=document.createElement('dialog');
  viewer.id='dd-viewer'; viewer.setAttribute('aria-label','라운드 사진 확대');
  const photo=document.createElement('img');
  const caption=document.createElement('div'), nav=document.createElement('div');
  caption.setAttribute('aria-live','polite'); nav.className='dd-nav';
  viewer.append(caption,photo,nav);
  let album=[], currentIndex=0;
  const prevPhoto=action(nav,'이전',()=>reveal(currentIndex-1));
  action(nav,'사진 닫기',()=>viewer.close());
  const nextPhoto=action(nav,'다음',()=>reveal(currentIndex+1));
  function reveal(index) {
    const item=album[index];
    if(!item) return;
    currentIndex=index;
    caption.textContent=item.label+'  ·  '+(index+1)+' / '+album.length;
    photo.alt=item.label; photo.src=item.src;
    prevPhoto.disabled=index===0; nextPhoto.disabled=index===album.length-1;
  }
  viewer.onkeydown=e=>{
    if (e.key==='ArrowLeft'||e.key==='ArrowRight') {
      e.preventDefault(); reveal(currentIndex+(e.key==='ArrowLeft'?-1:1));
    }
  };
  document.body.append(viewer);
  viewer.onclose=()=>{album=[];photo.removeAttribute('src');caption.textContent='';};
  function showPhotos(bubble,items,groups) {
    const list=items.filter(item=>/^cart_[\w.-]+\.(jpg|png)$/.test(item.file))
      .map(item=>({...item,src:'/api/cartcheck/photo/'+encodeURIComponent(item.file)}));
    const jump=document.createElement('section');
    jump.className='dd-jump'; jump.setAttribute('aria-label','사진 분류');
    const grouped=Array.isArray(groups)&&groups.length;
    if(grouped) {
      bubble.classList.add('dd-album');
      if(groups.length>1) bubble.append(jump);
    }
    for(const group of grouped?groups:[null]) {
      const grid=document.createElement('section'); grid.className='dd-pics';
      if(group) {
        const title=document.createElement('strong');
        title.className='dd-group'; title.tabIndex=-1;
        title.textContent=group.label+' · '+(group.count?group.count+'장':'사진 없음');
        if(groups.length>1) {
          const b=action(jump,group.label.replace('라운드 ','')+' '+group.count+'장',()=>{
            title.focus({preventScroll:true});
            log.scrollTop+=title.getBoundingClientRect().top-log.getBoundingClientRect().top-8;
          });
          b.disabled=!group.count;
        }
        if(!group.count) continue;
        bubble.append(title);
      }
      let sequence=0;
      list.forEach((item,i)=>{
        if(group && (item.kind!==group.kind||item.side!==group.side||item.slot!==group.slot)) return;
        const b=action(grid,group?'':item.label,()=>{
          album=list; reveal(i); viewer.showModal();
        },'dd-thumb');
        b.setAttribute('aria-label',item.label+' 사진 '+(++sequence)+' 확대');
        const img=document.createElement('img');
        img.alt=''; img.loading='lazy'; img.src=item.src;
        img.onerror=()=>{b.disabled=true;b.textContent='사진을 열 수 없어요';};
        b.prepend(img);
      });
      bubble.append(grid);
    }
  }
  const allowedMenus=new Set(['shield','rules','goal','chart','doc','receipt','ask','gear','calc']);
  const views={board:'배치표',cart:'카트 점검',worklog:'근무일지',settle:'정산'};
  function menus() {
    const enabled=typeof MENU_ITEMS==='undefined'?[]:MENU_ITEMS.filter(x=>allowedMenus.has(x.k) && !x.off && (x.page||typeof x.go==='function'));
    if(typeof showView==='function') for(const [k,t] of Object.entries(views)) {
      if(document.getElementById('view-'+k)) enabled.push({k,t});
    }
    if(typeof openSettings==='function' && document.getElementById('setNotiPill')) enabled.push({k:'notifications',t:'알림 설정'});
    return enabled;
  }
  // Rebuild a small, local search index from the current release. Only static
  // help text and enabled labels are considered, never a rendered member page.
  function findGuides(question) {
    const clean=s=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}]/gu,'');
    const query=clean(question);
    const pages=typeof MENU_PAGES==='undefined'?{}:MENU_PAGES;
    const matches=[];
    for(const item of menus()) {
      const page=item.page && pages[item.page];
      const title=clean(item.t);
      const tags=new Set((String(page?.html||'').replace(/<[^>]+>/g,' ').match(/[가-힣]{3,}/g)||[])
        .map(s=>s.replace(/(에서|이나|에게|을|를|이|가|은|는|의|에|도|로|와|과)$/,''))
        .filter(w=>w.length>=3 && !/합니다|습니다|하세요|있어요|경우|됩니다|누르면|알려|있습니다|없습니다/.test(w)));
      let rank=title && query.includes(title)?10:0;
      for (const word of tags) if (query.includes(word)) rank+=word.length;
      if(rank>0) matches.push({id:item.k,label:item.t,menu:item.k,rank});
    }
    return matches.sort((a,b)=>b.rank-a.rank).slice(0,3);
  }
  function openShortcut(key) {
    if(!menus().some(x=>x.k===key)) return;
    const go=()=>{
      if(!menus().some(x=>x.k===key)) return;
      if(Object.hasOwn(views,key)) return showView(key);
      if(key==='notifications') {
        openSettings();
        requestAnimationFrame(()=>document.getElementById('setNotiPill')?.scrollIntoView({block:'center'}));
        return;
      }
      menuOpen();
      const index=MENU_ITEMS.findIndex(x=>x.k===key);
      document.querySelector('#mnuGrid .mnu-q:not(.off)[data-i="'+index+'"]')?.click();
    };
    if(history.state?.didi) window.addEventListener('popstate',go,{once:true});
    else setTimeout(go,0);
    box.close();
  }
  function choices(bubble,j) {
    const user=typeof meState!=='undefined' && meState?.user;
    const key=user?.id && user.role!=='tester'?'dd-prefs-v1-'+user.id:null;
    const signals=(j.signals||[]).slice(0,4);
    let historyMap={};
    try { if(key) historyMap=JSON.parse(localStorage.getItem(key)||'{}')||{}; } catch {}
    const items=j.choices.filter(a=>!a.menu||menus().some(x=>x.k===a.menu));
    const score=a=>signals.reduce((v,k)=>v+(Number(historyMap[k]?.[a.id])||0),0);
    items.sort((a,b)=>score(b)-score(a));
    for(const item of items) {
      const current=menus().find(x=>x.k===item.menu);
      action(bubble,current?current.t+' 열기':item.label,()=>{
        if(key&&signals.length) {
          for(const cue of signals) {
            const counts=historyMap[cue] ||= {};
            counts[item.id]=Math.min(100,(Number(counts[item.id])||0)+1);
          }
          try { localStorage.setItem(key,JSON.stringify(historyMap)); } catch {}
        }
        if(item.menu) openShortcut(item.menu);
        else ask(item.question);
      },'dd-ask');
    }
    if(key && Object.keys(historyMap).length && !signals.length) action(bubble,'추천 기록 지우기',()=>{
      try {localStorage.removeItem(key);historyMap={};say('이 기기의 디디 추천 기록을 지웠어요.');}
      catch {say('이 기기에서 추천 기록을 지울 수 없었어요.');}
    });
  }
  async function deliver(j,controller,waiting,q) {
    if (j.lookup) {
      const selected=findGuides(q);
      if(selected.length) {
        j.choices=selected;
        j.signals=['guide-'+selected.map(x=>x.id).sort().join('-')];
        j.answer='앱 안내에서 관련 내용을 찾았어요. 여기서 바로 열어 보세요!';
      } else {
        j.answer='어떤 도움이 필요하세요? “이번 달 수익 PDF”나 “어제 클럽 사진”처럼 말씀해 보세요. “도움말”을 누르면 더 보여드릴게요.';
        j.choices=[{id:'help',label:'도움말',question:'도움말'}]; j.signals=[];
      }
    }
    const report=j.report;
    let blob, name;
    if (report) {
      waiting.textContent='디디가 정산서를 PDF로 만들고 있어요…';
      name='정산서_'+report.key+'.pdf';
      try {
        blob=await lgMakePdf(report,name);
        if (!blob?.size || await blob.slice(0,5).text()!=='%PDF-') blob=null;
      } catch { blob=null; }
    }
    if (pending!==controller) return;
    if(j.context) context=j.context;
    waiting.remove();
    const bubble=say(j.answer);
    if (report && blob) {
      bubble.append(document.createTextNode('\n'+name));
      action(bubble,'PDF 받기',()=>{
        const a=document.createElement('a');
        const url=URL.createObjectURL(blob);
        a.href=url; a.download=name; a.target='_blank'; a.rel='noopener';
        bubble.append(a); a.click(); a.remove();
        setTimeout(()=>URL.revokeObjectURL(url),60000);
      });
      if(navigator.canShare?.({files:[new File([blob],name,{type:'application/pdf'})]}))
        action(bubble,'공유하기',()=>lgDeliver(blob,name,'application/pdf'));
    } else if (report) {
      bubble.append(document.createTextNode('\nPDF를 만들지 못했어요. 잠시 후 다시 시도해 주세요.'));
      action(bubble,'PDF 다시 만들기',()=>ask(report.period+' 수익 PDF'+(report.o.exp?' 지출 포함':'')+(report.o.tip?'':' 팁 제외')),'dd-ask');
    } else if (j.action==='pdf') {
      const {period,options}=j.context;
      action(bubble,'이 내역 PDF로 받기',()=>ask(period+' 수익 PDF'+(options.exp?' 지출 포함':'')+(options.tip?'':' 팁 제외')),'dd-ask');
    }
    if(j.photoDates?.length) {
      const dates=document.createElement('section');
      dates.className='dd-dates';
      dates.setAttribute('aria-label','촬영 날짜 선택');
      bubble.append(dates);
      const more=document.createElement('details');
      const summary=document.createElement('summary');
      summary.textContent='다른 날짜 더 보기'; more.append(summary);
      for (const [i,item] of j.photoDates.entries()) {
        const b=action(i<4?dates:more,item.label,()=>ask(item.question),'dd-ask');
        if (j.photos?.length && item.date===j.context.period) {
          b.setAttribute('aria-current','date');
          b.textContent='✓ '+item.label;
        }
      }
      if(j.photoDates.length>4) dates.append(more);
    }
    if(j.photos?.length) showPhotos(bubble,j.photos,j.groups);
    if(j.followups?.length) {
      const next=document.createElement('section'); next.className='dd-dates';
      next.setAttribute('aria-label','관련 기록');
      for(const item of j.followups) action(next,item.label,()=>ask(item.question),'dd-ask');
      bubble.append(next);
    }
    if(j.choices?.length) choices(bubble,j);
    log.scrollTop=j.photos?.length||j.photoDates?.length||j.choices?.length||j.followups?.length||bubble.offsetHeight>log.clientHeight?log.scrollTop+bubble.getBoundingClientRect().top-log.getBoundingClientRect().top-8:log.scrollHeight;
    pose(j.uncertain || (report && !blob)?'unsure':'ready');
  }
  async function ask(raw) {
    const q=raw.trim();
    if(!q || pending) return;
    say(q,true); field.value='';
    const controller=pending=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),18000);
    busy(true); pose('search');
    const waiting=say('확인하고 있어요…');
    try {
      const r=await fetch('/api/didi/chat',{
        method:'POST',cache:'no-store',signal:controller.signal,
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({question:q,context,menus:menus().map(x=>x.k)})
      });
      if(!r.ok) throw Error(String(r.status));
      const j=await r.json();
      if (pending!==controller) return;
      if(!j.answer) throw Error();
      await deliver(j,controller,waiting,q);
    } catch(err) {
      if(pending!==controller) return;
      waiting.remove(); pose('unsure');
      say(['401','403'].includes(err.message)?'로그인과 가입 승인 상태를 확인해 주세요.':'앱에 연결하지 못했어요. 잠시 후 다시 물어보세요.');
      field.value=q;
    } finally {
      clearTimeout(timeout);
      if(pending===controller){pending=null;busy(false);}
    }
  }
  launch.onclick=()=>{
    pose('listen');
    say('톡! 노란 가방 멘 골프공 디디예요 ⛳\n근무와 날씨, 수익, 사진을 찾아드려요. “어제 탄 카트 번호랑 클럽 전후 사진 보여줘”처럼 한 번에 부탁해도 돼요.');
    box.showModal();
    history.pushState({didi:true},'');
  };
  window.addEventListener('popstate',()=>{
    if (box.open && !history.state?.didi) box.close();
  });
  get('[data-close]').onclick=()=>box.close();
  box.onclose=()=>{
    if(viewer.open) viewer.close();
    if(history.state?.didi) history.back();
    pending?.abort(); pending=null; context=null;
    log.replaceChildren(); field.value=''; busy(false);
  };
  window.addEventListener('pagehide',()=>{if(box.open) box.close();});
  get('form').onsubmit=e=>{e.preventDefault();ask(field.value);};
  for(const b of box.querySelectorAll('.dd-quick button')) b.onclick=()=>ask(b.textContent);
  new MutationObserver(()=>{ if(home.hidden && box.open) box.close(); }).observe(home,{attributes:true,attributeFilter:['hidden']});
})();
