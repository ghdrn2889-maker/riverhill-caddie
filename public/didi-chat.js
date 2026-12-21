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
      <!-- A fixed, feathered edge keeps the passing cart inside its own lane. -->
      <defs>
        <linearGradient id="lane-${initial}">
          <stop stop-color="white" stop-opacity="0"/><stop offset=".06" stop-color="white"/>
          <stop offset=".94" stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/>
        </linearGradient>
        <mask id="road-${initial}" maskUnits="userSpaceOnUse" x="-17" y="-32" width="274" height="264">
          <rect x="-17" y="-32" width="274" height="264" fill="url(#lane-${initial})" stroke="none"/>
        </mask>
      </defs>
      <g data-j="track" stroke="#34996d" stroke-width="4" fill="none">
        <path d="M4 133h19M8 150h20"/>
        <g data-j="grass"><path d="M-8 0l-3-5M-3 0l3-10M3 0l6-4"/></g>
      </g>
      <g data-j="travel">
      <g data-j="cartBack" stroke="#173936" stroke-width="5">
        <ellipse cx="122" cy="220" rx="136" ry="9" fill="#163931" opacity=".22" stroke="none"/>
        <!-- Far running gear, the rear club rack, two rows of warm grey seats. -->
        <path d="M8 170H235V197H8Z" fill="#2c4141"/>
        <ellipse cx="233" cy="189" rx="20" ry="23" fill="#273537"/>
        <path d="M13 121L-12 60M15 98L0 51"/>
        <path d="M-13 60L-25 63Q-31 53-22 51L-14 49ZM0 51L-12 53Q-17 43-7 42H-1Z" fill="#c6dae0" stroke-width="4"/>
        <path d="M-15 91L9 83L29 151L7 158Z" fill="#128a6c"/>
        <path d="M-11 101L11 95" stroke="#ffd772" stroke-width="5"/>
        <path d="M-21 109L-16 115H18M-1 161L-4 10M39 127L37 8" fill="none"/>
        <path d="M23 71Q17 71 19 83L24 109Q25 115 33 115H68V71Z" fill="#958c81"/>
        <path d="M9 74Q8 67 17 67H28Q37 67 38 76L41 107Q41 114 33 114H23Q15 114 14 106Z" fill="#d1c4ae"/>
        <path d="M15 147L12 134Q11 125 22 124H58Q66 124 66 135V147Z" fill="#c9baa6"/>
        <path d="M48 90Q47 83 55 83H66L82 142H58Z" fill="#b2a694"/>
        <path d="M54 136H127V163H58Z" fill="#b5a996"/>
        <path d="M-3 12L1 149M139 12L181 137" fill="none" stroke-width="9"/>
        <path d="M-3 12L1 149M139 12L181 137" fill="none" stroke="#e9f1f2" stroke-width="3"/>
        <!-- Split windshield and rounded, overhanging white canopy. -->
        <path d="M141 8L218 10L262 129L180 137Z" fill="#afd7dd" fill-opacity=".75"/>
        <path d="M154 19L175 18L227 124L205 126ZM184 17L192 17L242 122L234 122Z" stroke="none" fill="white" opacity=".54"/>
        <path d="M161 72L239 68M180 132L261 125" stroke-width="5"/>
        <path d="M217 14L260 127" stroke-width="9"/>
        <path d="M217 14L260 127" stroke="#f1f8f7" stroke-width="4"/>
        <path d="M-18 5Q-15-7 0-8Q98-19 216-6Q227-5 230 7L229 13L139 17L-16 13Z" fill="#fffffd"/>
        <path d="M-14 7L138 9L225 5V10L139 14L-14 10Z" fill="#c3d4d6" stroke="none"/>
        <path d="M139 14L143-1L210-4" fill="none" stroke="#b2c9cc" stroke-width="3"/>
        <g data-j="steering" fill="none" stroke-width="7">
          <path d="M188 133L163 95M149 113L177 77"/>
          <path d="M151 109L173 81" stroke="#9abab7" stroke-width="2.5"/>
        </g>
      </g>
      <g data-j="rider">
      <g data-j="feet"></g>
      <g data-j="body">
        <circle data-j="skin" cx="120" cy="133" r="73"/>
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
        <g data-j="practice" stroke-width="4.6">
          <g data-j="driver">
            <path data-j="shaft" stroke="#173f3d" stroke-width="7"/>
            <path data-j="steel" stroke="#b2d7d7" stroke-width="2.6"/>
            <path d="M0 -16V20" stroke-width="10"/>
            <path d="M0 -16V20" stroke="#00875e" stroke-width="4"/>
            <path d="M-3 17H3" stroke="#ffcf38" stroke-width="3.5"/>
            <g data-j="head">
              <path d="M-2-4Q5-11 18-9Q24-7 22 1Q21 8 13 8L1 7Q-6 6-2-4Z" fill="#2a5c5b"/>
              <path d="M3 2L16 2" stroke="#ffd54b" stroke-width="3.6"/>
              <path d="M8-4h8" stroke="white" stroke-width="2.6"/>
            </g>
          </g>
        </g>
        <!-- One continuous pair of arms from rest through the grip and release. -->
        <path data-j="armL"/><path data-j="armR"/>
        <g data-j="visor">
        <g data-j="leaf" fill="#bbed36" stroke-width="4">
          <path d="M111 60Q106 12 165 15Q132 24 121 58Z"/>
          <path data-j="blade" d="M118 59Q142 20 177 39Q142 38 126 62Z"/>
        </g>
        <path d="M63 85Q72 50 118 50Q164 49 177 81L167 94Q124 76 64 100Z" fill="#008653"/>
        <path d="M73 79Q96 62 137 66" fill="none" stroke="#48bf83" stroke-width="3"/>
        <path d="M111 73V57L129 62L113 67" fill="white" stroke="white" stroke-width="2.5"/>
        <path d="M52 103Q100 66 174 78Q185 79 186 91Q183 98 172 94Q118 80 60 111Q47 115 52 103Z" fill="#0a9d62"/>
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
      </g>
      <g data-j="cartFront" stroke="#173936" stroke-width="5">
        <!-- Open step, pearl bodywork and charcoal wraparound bumper. -->
        <path d="M-5 139H114L117 173H148L165 137L181 131L262 124Q270 132 271 159V174L211 188H-4Z" fill="#fcfdf8"/>
        <path d="M-2 150H46L53 181H-2Z" fill="#c7d8d9" stroke="none"/>
        <path d="M52 140L61 181H81L77 141ZM117 171H149L161 181H117Z" fill="#324742" stroke="none"/>
        <path d="M-9 139Q-9 127 3 127H40Q51 127 51 140ZM65 140Q65 133 73 133H116Q121 133 121 140Z" fill="#d3c5af" stroke-width="4"/>
        <path d="M2 127V108Q2 102 9 102H40Q49 102 49 116V140" fill="none"/>
        <path d="M-4 185C-4 144 54 144 56 185H157C159 144 210 143 217 177V191H-4Z" fill="#253c38"/>
        <path d="M59 184H152" stroke="#dbe7e4" stroke-width="6"/>
        <path d="M179 137L260 130M207 160L267 156" stroke="#d0dfdd" stroke-width="5"/>
        <path d="M207 166L269 161Q278 161 277 170L275 179Q274 183 267 183L211 187Z" fill="#324140"/>
        <path d="M216 172L268 168" stroke="#738689" stroke-width="3"/>
        <path d="M-6 149H6" stroke="#ed714a" stroke-width="6"/>
        <circle cx="230" cy="145" r="4" fill="#537371" stroke="none"/>
      </g>
      <g data-j="wheels"></g>
      </g>
      <g data-j="ball">
        <circle r="12" fill="white" stroke-width="3.5"/>
        <path d="M-7 3Q-2 12 7 5" fill="none" stroke="#c1d8d2" stroke-width="3"/>
        <path d="M0 1h.1M5-2h.1M5 4h.1" stroke="#88ae9c" stroke-width="2.6"/>
      </g>
      <g data-j="gleam" fill="#ffdd48" stroke="#d59111" stroke-width="2">
        <path d="M0-16Q2-2 12 0Q2 2 0 16Q-2 2-12 0Q-2-2 0-16Z"/>
        <path d="M15-22Q16-15 21-14Q16-13 15-6Q14-13 9-14Q14-15 15-22Z"/>
      </g>
      <g data-j="swoosh" stroke="#14a77c" fill="none" stroke-width="5">
        <path d="M14 158C27 216 155 248 224 174"/>
        <path d="M126 227Q206 223 238 158" stroke-width="3.5"/>
      </g>
      <g data-j="sparkles" fill="#ffd444" stroke="#e6a62a" stroke-width="1">
        <path d="M0-12Q1-1 10 0Q1 1 0 12Q-1 1-10 0Q-1-1 0-12Z"/>
        <path d="M0-9Q1-1 8 0Q1 1 0 9Q-1 1-8 0Q-1-1 0-9Z"/>
        <path d="M0-7Q1-1 6 0Q1 1 0 7Q-1 1-6 0Q-1-1 0-7Z"/>
      </g>
      <g data-j="signals" fill="none" stroke="#109061" stroke-width="4">
        <path d="M23 112Q14 103 19 92"/><path d="M13 118Q-2 103 8 85"/>
      </g>
      <g data-j="hearing" fill="none" stroke="#00885c" stroke-width="5">
        <path d="M-4-12Q6 0-4 12"/>
        <path d="M6-20Q24 0 6 20"/>
      </g>
      <g data-j="waveLines" fill="none" stroke="#009461" stroke-width="4">
        <path d="M6 113Q1 103 5 93M14 101Q11 94 16 87"/>
      </g>
      <g data-j="question" stroke-width="6.3" fill="none">
        <path d="M-9-8C-9-20 10-21 10-10C10-2 0-3 0 5"/>
        <circle cy="15" r="3.6" stroke="none" fill="#073624"/>
      </g>
      <g data-j="idea" stroke-width="4.6">
        <path data-j="rays" fill="none" stroke="#e6970d" d="M0-32v-10M-23-23l-7-7M23-23l7-7M-31 0h-9M31 0h9M-25 20l-6 5M25 20l6 5"/>
        <path d="M-9 24C-9 13-22 13-22-2a22 22 0 1 1 44 0C22 13 9 13 9 24Z" fill="#ffdb47"/>
        <path d="M-13-4q1-9 10-11" fill="none" stroke="#fffbea" stroke-width="5"/>
        <path d="M0 21V9l-6-6M0 9l6-6" fill="none" stroke-width="3.4"/>
        <path d="M-9 23H9v5a9 7 0 0 1-18 0Z" fill="#a7e2c7"/>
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
    const hubs=[26,186].map(x=>{
      j.wheels.insertAdjacentHTML('beforeend','<g transform="translate('+x+' 195)" stroke="#192e2e"><circle r="25" fill="#2d3b3b"/><circle r="16" fill="#e3ebed" stroke-width="3.5"/><g><path d="M0-12V12M-10-6L10 6M-10 6L10-6" stroke="#708589" stroke-width="4"/><circle r="5" fill="#fafcfd" stroke-width="2.6"/></g></g>');
      return j.wheels.lastChild.lastChild;
    });
    // Round shoulders share the exact tangent of the ball, folding inward for a two-hand grip.
    const halfArc=Math.asin(25/73);
    function limb(side,angle,sweep,reach,fold,club,shade=0) {
      const lift=ease(shade*2);
      angle=mix(angle,-26,lift);
      sweep=mix(sweep,-13,lift);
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
      if(club){
        // Turn the mitten through a palm-down pose. Directly interpolating
        // opposite-facing outlines would pinch the wrist to a point.
        const x=side*(club.x-120)+8,y=club.y-side*4;
        const down=[[72,127],[83,137],[83,158],[79,176],[77,184],[73,191],[64,191],
          [55,191],[49,184],[49,176],[49,167],[49,156],[46,151]];
        const bent=clamp(x/41);
        const held=[[72,143],[68,174-12*bent],[45+11*bent,mix(192,y+14,bent)],
          [x+2,y+13],[x-7,y+13],[x-13,y+8],[x-13,y],[x-13,y-8],[x-6,y-13],[x+1,y-13],
          [x+13-5*bent,y-13],[54,174-23*bent],[56,145]];
        const first=clamp(club.amount*2),second=clamp(club.amount*2-1);
        for(let i=0;i<points.length;i++){
          const [u,v]=down[i],[dx,dy]=held[i];
          points[i]=[mix(points[i][0],120+side*mix(u,dx,second),first),
                     mix(points[i][1],mix(v,dy,second),first)];
        }
      }
      if(shade>.5){
        // Curl the same arm over the brim, passing through a vertical palm.
        const up=[[182,111],[183,103],[178,84],[180,76],[181,68],[185,61],[194,61],
          [203,61],[209,68],[209,76],[211,101],[204,123],[192,139]];
        const brow=[[182,107],[179,100],[166,98],[151,101],[139,104],[126,102],[125,92],
          [124,82],[137,78],[151,76],[190,70],[216,99],[192,144]];
        const u=ease(shade*4-2),v=ease(shade*4-3);
        for(let i=0;i<points.length;i++){
          points[i]=points[i].map((x,k)=>mix(mix(x,up[i][k],u),brow[i][k],v));
        }
      }
      return {path:'M'+points[0]+' C'+points.slice(1).join(' '),tip:points[6]};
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
    // Each exercise starts and ends in the resting pose. No independent animation
    // timers, so leaving the chat or starting a draft interrupts the whole rig.
    const exercises=['swing','cart','stretch','steps'];
    const rideDuration=9.25;
    function ride(p,t,rise,dir){
      // Approach from the outside edge, away from the heading or quick buttons.
      // The welcome illustration has its own clip and room beyond the face.
      const distance=dir<0?376:258;
      p.dir=dir;
      const pulse=(start,duration)=>t>start&&t<start+duration?sin(PI*(t-start)/duration):0;
      const arrive=1-(1-clamp(t/1.07))**2;
      const aboard=rise(1.02,.58),off=rise(4.12,.61),seat=aboard-off;
      const cruise=rise(1.65,2.37),speed=rise(1.65,.53)*(1-rise(3.36,.66));
      const bump=sin(cruise*PI*8)*speed+1.6*pulse(1.51,.24)+pulse(3.92,.22);
      const turn=rise(.05,.25)*(1-rise(.88,.4)),wave=rise(2.03,.26)*(1-rise(3.15,.3));
      const stepAside=rise(.2,.61),hop=pulse(1.02,.58)+pulse(4.12,.61);
      // After parking, follow the first dash. The parked wheels stay still.
      const pan=rise(5.13,.94);
      p.cart=pan<1?1:0;
      p.road=-distance+(distance-9)*arrive+15*cruise-(distance+12)*pan;
      p.roll=((distance-9)*arrive+368*cruise)/(.75*25*rad);
      p.seat=seat;
      p.speed=speed;
      p.bump=bump;
      p.size=1-.18*stepAside-.355*seat-.12*off+.30*rise(8.65,.60);
      p.dx=dir*mix(34*stepAside,p.road-13,seat);
      p.dy=-seat*(65-2*bump)-37*hop;
      p.tilt=mix(p.tilt,dir*(3+2*bump),seat)+dir*(-9*turn+10*(off-aboard)*hop);
      p.gazeX=mix(p.gazeX,6*dir,seat)-dir*8*turn;
      p.gazeY=mix(p.gazeY,-1+bump,seat);
      p.smile=mix(p.smile,.85,seat);
      p.leaf-=dir*(12*speed+4*bump+7*hop);
      const steer=dir>0?['b','z','w']:['a','s','r'];
      const free=dir>0?['a','s']:['b','z'];
      p[steer[0]]=mix(p[steer[0]],9,seat)-30*hop;
      p[steer[1]]=mix(p[steer[1]],0,seat)-17*hop;
      p[steer[2]]=mix(p[steer[2]],99,seat);
      p[free[0]]=mix(p[free[0]],20-22*wave,seat)-28*hop;
      p[free[1]]=mix(p[free[1]],6-22*wave+9*wave*sin(12*t),seat)-15*hop;
      p.happy=wave;
      p.stretch+=.05*hop-.09*(pulse(.86,.2)+pulse(4.69,.2));
      p.h+=8*pulse(.2,.61);
      p.air+=.7*hop;
      if(t<4.12)return;

      // Eyes lead the turn. Three short runs have distinct footfalls and stops.
      const right=rise(5.14,.78),left=rise(6.24,.84),back=rise(7.44,.65);
      const dash=pulse(5.14,.78)-pulse(6.24,.84)+pulse(7.44,.65);
      const stride=sin(PI*(right*4+left*4+back*4));
      const run=Math.abs(dash),scan=rise(4.78,.48)-2*rise(5.95,.31)+2*rise(7.13,.3);
      const look=scan*(1-rise(8.08,.32)),reach=rise(7.78,.29)*(1-rise(8.14,.24));
      const found=pulse(8.39,.49);
      p.shade=rise(4.83,.46)*(1-rise(7.59,.43));
      p.pick=rise(8.13,.43)*(1-rise(8.65,.5));
      p.ball=rise(6.93,.29)*(1-rise(8.49,.18));
      p.collect=rise(8.06,.13);
      p.gleam=pulse(7.18,.55);
      p.dx+=dir*off*(-30+49*right-104*left+77*back-26*rise(8.41,.72));
      p.h+=14*stride*stride*run+27*found;
      p.air+=.55*stride*stride*run+.75*found;
      p.tap+=Math.max(0,stride)*run;
      p.heel+=Math.max(0,-stride)*run;
      p.stance=run;
      p.tilt=mix(p.tilt,0,p.shade)+dir*(13*look+7*dash+6*reach+2*stride*run);
      p.gazeX+=dir*9*look;
      p.gazeY+=4*p.shade+6*rise(7.25,.45)*(1-rise(8.22,.36));
      p.round=p.shade;
      p.smile+=.7*found;
      p.happy=found;
      p.a+=25*stride*run-14*dir*look;
      p.s-=18*run;
      p[free[0]]-=29*found;
      p[free[1]]-=15*found;
      p[steer[0]]=mix(p[steer[0]],25,reach);
      p[steer[1]]=mix(p[steer[1]],12,reach);
      p[steer[2]]=mix(p[steer[2]],108,reach);
      p.stretch+=.05*run*(2*stride*stride-1)-.07*reach+.06*found;
      p.leaf-=14*dir*dash+12*found;
      p.bag+=10*stride*run-8*dir*look;
    }
    function exercise(p,kind,t,dir=1){
      const rise=(start,duration)=>ease((t-start)/duration);
      const hold=rise(0,.38)*(1-rise(2.18,.52));
      const blend=values=>{
        for(const [key,v] of Object.entries(values))p[key]=mix(p[key],v,hold);
      };
      if(kind==='cart'){
        ride(p,t,rise,dir);
      }else if(kind==='stretch'){
        const reach=rise(.16,.52)*(1-rise(2,.48));
        const bend=rise(.56,.44)-2*rise(1.15,.6)+rise(1.95,.4);
        blend({a:14-48*reach-bend*8,b:14-48*reach+bend*8,
          s:8-24*reach,z:8-24*reach,r:96+10*reach,w:96+10*reach,
          tilt:18*bend,shift:-6*bend,stretch:.107*reach-.07*(1-reach),
          happy:reach,smile:.9*reach,leaf:-16*bend,bag:7-8*bend});
      }else if(kind==='steps'){
        const beat=sin(PI*3.2*(t-.2)),hop=beat*beat;
        blend({a:13+19*beat,b:13-19*beat,s:4+14*beat,z:4-14*beat,
          tap:Math.max(0,beat),heel:Math.max(0,-beat),h:6*hop,
          stretch:.07*hop-.045,shift:7*beat,tilt:8*beat,smile:.65,
          gazeX:3*beat,leaf:-10*beat,bag:7-8*beat});
      }else{
        // Slow takeaway, fast downswing, weight on the lead foot at the finish.
        const back=rise(.46,.76),through=rise(1.34,.42),release=rise(2.06,.56);
        const turn=back-2*through+release,load=rise(.14,.35)-rise(1.46,.26);
        blend({club:1,angle:29+112*back-278*through+96*release,
          tilt:-12*turn,shift:-8*turn,stretch:-.061*load+.043*(through-release),
          stance:1,heel:Math.max(0,turn)*.6,tap:Math.max(0,-turn),
          gazeX:3*back+4*(through-release),gazeY:1-6*(through-release),smile:.34+.44*through,
          trail:rise(1.47,.13)*(1-rise(1.64,.29)),leaf:13*turn,bag:7-13*turn});
      }
    }
    function sample(state,t,still) {
      const phase=state==='welcome'?Math.min(t,2.4):t%6, wave=state==='wave'||state==='welcome';
      const hello=wave ? (still?1:1-ease((phase-1.78)/.38)) : 0;
      const lift=wave ? hello+ease((phase-5.62)/.38)*(1-hello) : 0;
      const listen=state==='listen', query=state==='search', joy=state==='ready', puzzled=state==='unsure';
      const thinking=state==='think', idea=state==='idea', talking=state==='talk';
      const attend=state==='attend';
      const nod=talking&&!still?sin(t*8.4):0;
      const glance=thinking?sin(t*5-.2):0;
      const pop=idea&&!still?sin(PI*clamp((t-.045)/.32)):0;
      const jumping=joy && !still && t<landing+.32;
      const hop=jump(jumping?t:3);
      const {h,stretch,flare,impact,air}=hop;
      const breath=still?0:sin((listen?1.8:2.65)*t);
      const wag=sin(10*PI*phase/3-.55);
      const rock=sin(5*PI*phase/3-.5);
      const qpos=time=>sin(PI*.5*cos(PI*(time-.19)/1.42));
      const q=thinking?-.96+.05*glance:puzzled?(still?1:qpos(t)):0;
      const tip=puzzled?(still?1:qpos(t-.13)):0;
      const pan=query ? (still?0:sin(2.9*t-.4)):0;
      const tilt=attend ? 11+1.8*breath : thinking ? -5-9*glance : idea ? 5*pop : talking ? 4+3*nod : listen ? -5+2*breath : query ? -3+pan*5 :
        joy ? (jumping ? sin(2*PI*(t-launch)/period)*2.4 : 0) :
        puzzled ? 10*tip : mix(breath,3+rock*2.7,lift);
      const down=[24+breath*1.6,12+breath,98];
      const up=[6-2*flare,-16-7*flare,99+3*flare];
      const left=joy ? up : thinking ? [10-5*glance,-11-7*glance,95] : listen ? [12,-5+2.2*breath,95] :
        query ? [19,8,94] : puzzled ? [19+tip*8,5+tip*10,95] :
        [mix(down[0],7+wag*7,lift),mix(down[1],-17+12*wag,lift),mix(97,102+rock*1.4,lift)];
      const right=attend ? [-15,-12+2*breath,91] : joy||idea ? up : talking ? [3+5*nod,-16-5*nod,99] :
        query ? [19,8,94] : puzzled ? [19-tip*8,5-tip*10,95] : down;
      const delayed=jumping ? jump(Math.max(0,t-.05)).stretch : 0;
      const settle=joy ? ease((t-landing-.32)/.25) : 1;
      const blink=still ? 0 : Math.max(0,1-Math.abs(t%4.1-2.53)/.092);
      return {
        a:left[0],s:left[1],r:left[2],b:right[0],z:right[1],w:right[2],
        tilt,h:h+18*pop,air:air+.55*pop,flare,impact,stretch:stretch+(listen ? .015 : .007)*breath*settle+.055*pop,
        shift:attend ? 4 : wave ? rock*1.6*lift : puzzled ? 2*tip : query ? pan*1.8 : 0,
        leaf:3.7*sin(3.9*t)-tilt*.43+delayed*51+air*6,
        blade:2.6*sin(4.5*t-.75)-stretch*25,
        bag:7+1.9*sin(2.65*t-.72)-tilt*.33+delayed*22+flare*3,
        gazeX:attend ? 4 : query ? 5 : thinking ? -5*glance : puzzled ? 4*q : talking ? 3 : listen ? 1.6+breath : 0,
        gazeY:attend ? 2 : puzzled||thinking ? -5 : talking ? -3 : query ? -1 : -breath*.6*settle,
        happy:+(joy||idea), smile:joy||idea ? 1 : talking ? .5+.38*sin(19*t) : listen ? .24 : lift,
        round:+(puzzled||thinking),blink,
        bulb:idea?1+.17*pop:0, rays:idea?ease((t-.09)/.13):0,
        grip:+query, pan,q,question:+(puzzled||thinking), waveLines:lift*ease((-wag+.9)/1.75),
        tap:lift*ease((rock+.1)/1.1),heel:0,stance:0,club:0,angle:0,trail:0,hearing:+attend,
        cart:0,road:0,roll:0,speed:0,bump:0,seat:0,size:1,dx:0,dy:0,dir:1,
        shade:0,pick:0,ball:0,collect:0,gleam:0,
        sheen:joy ? flare : 0, badge:joy ? (still ? 1 : ease((t-.13)/.2)) : 0,
        signal:+talking, ripple:still ? .4 : (1-cos(2*PI*t/1.35))*.5
      };
    }

    function drawClub(p){
      const take=clamp(p.club*2-1);
      // The shaft crosses in front of the brim, a raised arm passes behind it.
      const next=p.club||p.shade?j.practice:j.gear;
      if(j.visor.nextElementSibling!==next)j.body.insertBefore(j.visor,next);
      show(j.practice,take>0);
      show(j.swoosh,p.trail>.01);
      if(p.trail>.01)attr(j.swoosh,'opacity',.82*p.trail);
      if(!p.club)return null;
      const turn=sin(p.angle*rad/2),lift=turn*turn;
      const x=120-35*turn,y=174-16*lift;
      // Foreshorten the shaft as the head travels in front of the feet.
      const length=43+56*lift;
      attr(j.practice,'opacity',ease(take*1.5));
      move(j.driver,'translate('+mix(56,x,take)+' '+mix(176,y,take)+') rotate('+(p.angle-p.tilt)+') scale('+(.66+.34*take)+')');
      attr(j.shaft,'d','M0 0V'+length);
      attr(j.steel,'d','M0 18V'+length);
      move(j.head,'translate(0 '+length+')');
      return {x,y,amount:p.club};
    }
    function drawCart(p){
      const {cart,seat,road,roll,speed,bump,size,dx,dy}=p;
      for(const node of [j.cartBack,j.cartFront,j.wheels,j.steering])show(node,cart>0);
      show(j.track,speed>.01);
      move(j.rider,size===1&&!dx&&!dy?'translate(0 0)':
        'translate('+(120+dx)+' '+(220+dy)+') scale('+size+') translate(-120 -220)');
      attr(j.travel,'mask',cart&&p.dir>0?'url(#road-'+initial+')':'none');
      if(!cart)return;
      // Cross the sill only while both feet are in the air. From the ground
      // the entire character stands in front of the parked vehicle.
      const next=seat>.67?j.cartFront:null;
      if(j.rider.nextElementSibling!==next)j.travel.insertBefore(j.rider,next);
      const axle='translate('+(120+p.dir*road)+' 218) '+(p.dir>0?'scale(.75)':'scale(-.75 .75)')+' translate(-120 -220)';
      const chassis=axle+' translate(0 '+(1.6*bump)+')';
      move(j.cartBack,chassis);
      move(j.cartFront,chassis);
      move(j.wheels,axle);
      for(const node of [j.cartBack,j.cartFront,j.wheels])attr(node,'opacity',cart);
      for(const hub of hubs)move(hub,'rotate('+roll+')');
      attr(j.track,'opacity',speed*(.75+.2*bump));
      move(j.track,(p.dir<0?'translate(240 0) scale(-1 1) ':'')+'translate('+(road*.4+4*bump)+' 0)');
      move(j.grass,'translate('+(223-216*((roll/370)%1))+' 220)');
    }
    function drawBall(p,tip,sx,sy){
      show(j.ball,p.ball>0);
      show(j.gleam,p.gleam>.01);
      if(!p.ball)return;
      // Use the same pose as the palm so the ball travels back to the bag.
      const a=p.tilt*rad,u=tip[0]-120,v=tip[1]-133;
      const handX=120+p.dx+p.size*(p.shift+sx*(u*cos(a)-v*sin(a)));
      const handY=220+p.dy+p.size*(-14-p.h+sy*(u*sin(a)+v*cos(a)-73));
      const x=mix(120+p.dir*(87+16*(1-p.ball)),handX,p.collect);
      const y=mix(211-10*sin(PI*p.ball),handY,p.collect);
      move(j.ball,'translate('+x+' '+y+') scale('+(.77*p.ball)+')');
      if(p.gleam>.01)move(j.gleam,'translate('+(120+91*p.dir)+' 177) scale('+p.gleam+')');
    }
    function draw(p){
      const {tilt,h,air,flare,impact,stretch,shift,grip}=p;
      drawCart(p);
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
      move(j.mouth,'translate('+(-15*grip)+' '+(6*grip-5*p.club)+')');
      attr(j.mouth,'d','M'+(120-mouthWidth)+' 142q'+mouthWidth+' '+rim+' '+(2*mouthWidth)+' 0q-'+mouthWidth+' '+lip+' -'+(2*mouthWidth)+' 0Z');
      if(p.round>.65)attr(j.mouth,'d','M116 144a4 5 0 1 0 8 0a4 5 0 1 0-8 0');
      const club=drawClub(p);
      const palm=p.pick?{x:149,y:178+4*p.dir,amount:p.pick}:club;
      const left=limb(-1,p.a,p.s,p.r,grip,p.dir<0?palm:club);
      const right=limb(1,p.b,p.z,p.w,grip,p.dir>0?palm:club,p.shade);
      attr(j.armL,'d',left.path);
      attr(j.armR,'d',right.path);
      drawBall(p,p.dir>0?right.tip:left.tip,sx,sy);
      for(const [i,foot] of feet.entries()){
        const side=i?1:-1, compress=Math.min(0,stretch),toe=i?p.heel:p.tap;
        move(foot,'translate('+(120+side*(27*sx+air*2.2+7*p.stance)+shift*.32)+' '+(210-h-air*4-11*compress-(p.stance?6:4)*toe)+') rotate('+(side*(air*19+4-17*toe))+') scale('+(1-compress)+' '+(1+compress)+')');
      }
      show(j.hearing,p.hearing>.01);
      if(p.hearing>.01){
        move(j.hearing,'translate('+(225+4*p.ripple)+' 107) rotate(-11) scale('+(p.hearing*(.86+.17*p.ripple))+')');
        attr(j.hearing,'opacity',p.hearing*(.54+.46*sin(PI*p.ripple)));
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
      show(j.idea,p.bulb>.01);
      if(p.bulb>.01){
        move(j.idea,'translate(217 '+(24-9*p.bulb)+') rotate(14) scale('+p.bulb+')');
        attr(j.rays,'opacity',p.rays);
        move(j.rays,'scale('+(.72+.28*p.rays)+')');
      }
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
      attr(j.shadow,'cx',120+p.dx);
      attr(j.shadow,'rx',(64*sx-air*22)*p.size);
      attr(j.shadow,'ry',7-2.5*air);
      attr(j.shadow,'opacity',(.15-air*.085)*(1-p.seat));
    }
    const reduce=matchMedia('(prefers-reduced-motion: reduce)');
    let state=initial, start=performance.now(), visible=false, frame=0, last=-1;
    let previous=null, current=null, direction=1;
    let nextExercise=Infinity,exerciseStart=0,exerciseIndex=Math.random()<.5?0:1,active='';
    function resetExercise(now){
      active='';
      delete host.dataset.exercise;
      nextExercise=state==='listen'||state==='welcome'?now+7500+Math.random()*4000:Infinity;
    }
    function paint(now){
      const t=Math.max(0,(now-start)/1000), still=reduce.matches;
      const value=sample(state,still ? .43:t,still);
      if(!still&&now>=nextExercise){
        active=host.dataset.exercise=exercises[exerciseIndex];
        direction=host.closest?.('.dd-hero')?-1:1;
        exerciseIndex=(exerciseIndex+1)%exercises.length;
        exerciseStart=now;
        nextExercise=now+19000+Math.random()*12000;
      }
      if(active){
        const elapsed=(now-exerciseStart)/1000;
        if(elapsed<(active==='cart'?rideDuration:2.7))exercise(value,active,elapsed,direction);
        else {active='';delete host.dataset.exercise;}
      }
      if(previous && !still){
        const blend=ease(t/(state==='idea'||state==='attend' ? .15 : state==='ready' ? .185:.24));
        if(blend===1)previous=null;
        else for(const key in value){
          if(key==='q' && !previous.question)continue;
          // When a draft interrupts the swing, retract the club at the current
          // angle instead of sweeping it back across the character.
          if(key==='angle'&&!value.club){value.angle=previous.angle;continue;}
          if(key==='dir'||((key==='road'||key==='roll')&&!value.cart)){value[key]=previous[key];continue;}
          if(key==='collect'&&!value.ball){value[key]=previous[key];continue;}
          if(key==='q' && !value.question) value.q=previous.q;
          else value[key]=mix(previous[key],value[key],blend);
        }
      }
      current=value;
      draw(value);
      last=now;
    }
    function tick(now){
      const idle=!active&&!previous&&(state==='listen'||state==='attend'||state==='welcome'&&now-start>2250||
        state==='wave' && (now-start)%6000>2250 && (now-start)%6000<5500);
      if(now-last>=(idle?32:15))paint(now);
      frame=requestAnimationFrame(tick);
    }
    function refresh(){
      cancelAnimationFrame(frame);
      if(!visible||document.hidden||reduce.matches){
        active='';
        delete host.dataset.exercise;
        nextExercise=Infinity;
      }else if(nextExercise===Infinity&&(state==='welcome'||state==='listen')){
        resetExercise(performance.now());
      }
      if(!visible || document.hidden)return;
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
      if(next===state&&(state==='listen'||state==='attend'))return;
      previous=current;
      state=next;start=performance.now();
      resetExercise(start);
      paint(start);
      refresh();
    };
  }
  const launch=document.createElement('button');
  launch.id='didi-launch'; launch.type='button';
  launch.setAttribute('aria-label','AI 비서 디디에게 물어보기');
  launch.setAttribute('aria-controls','view-didi');
  launch.innerHTML='<i class="dd-face" aria-hidden="true"></i><b>디디 AI</b>';
  home.append(launch);
  const page=document.getElementById('view-didi');
  const pageActive=()=>!page.hidden;
  const box=document.createElement('div');
  box.id='didi-chat';
  // Paths are fixed UI artwork only. User and response content always uses textContent.
  const paths={
    back:'M20 12H4m7-7-7 7 7 7', compose:'M12 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6M17 4l3 3m-11 8 1-4 8-8a2 2 0 0 1 3 3l-8 8Z',
    send:'M12 19V5m-7 7 7-7 7 7',arrow:'m9 6 6 6-6 6',
    calendar:'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM3 10h18M8 3v4m8-4v4M9 15l2 2 4-4',
    graph:'M4 20V12m7 8V9m7 11v-6M3 8l7-5 7 5 4-4m-5 0h5v5',
    rest:'M6 18c6 3 11 0 13-7l1-8C16 6 9 3 5 9a8 8 0 0 0 1 9Zm-3 3c2-5 6-8 11-11',
    map:'M3 9h7v6H3zM15 3h6v5h-6zM15 16h6v5h-6zM10 12h2.5V5.5H15M12.5 12v6.5H15',
    photo:'M3 5h18v14H3zM12 5v14M4 15l4-4 4 4m1 0 3-3 5 5M16 9h.1',
    pdf:'M5 3h9l5 5v13H5zM14 3v6h5M12 11v6m-3-3 3 3 3-3',
    swap:'M3 8h17l-4-4m5 12H4l4 4',help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM9.5 9a2.5 2.5 0 1 1 4 2L12 12.5V14M12 17h.01'
  };
  const icon=key=>'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+paths[key]+'"/></svg>';
  box.innerHTML=`<header class="dd-top">
    <button type="button" data-close aria-label="홈으로">${icon('back')}</button>
    <div class="dd-brand"><h1 id="dd-title" tabindex="-1">디디</h1><span>AI</span></div>
    <button type="button" data-new>${icon('compose')}새 대화</button>
    <button type="button" data-help>${icon('help')}도움말</button>
  </header>
  <section class="dd-log" role="log" aria-label="디디와 대화" aria-live="polite" aria-relevant="additions"></section>
  <div class="dd-dock">
    <div class="dd-companion">
      <i class="dd-face" aria-hidden="true"></i>
      <section class="dd-quick" aria-label="빠른 질문"></section>
    </div>
    <form><textarea rows="1" aria-label="디디에게 질문" placeholder="디디에게 물어보세요" maxlength="160" autocomplete="off" enterkeyhint="send" required></textarea><button aria-label="보내기" type="submit">${icon('send')}</button></form>
  </div>`;
  page.append(box);
  const get=s=>box.querySelector(s), log=get('.dd-log'), field=get('textarea'), face=get('.dd-face'), companion=get('.dd-companion');
  mountDidi(launch.querySelector('.dd-face'),'wave');
  const animateFace=mountDidi(face,'listen');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const instant=()=>motion.matches||document.hidden;
  let settle;
  function pose(next){
    clearTimeout(settle);
    face.dataset.pose=next;
    animateFace(next);
    if(next==='ready'||next==='unsure'){
      settle=setTimeout(()=>pose(field.value.trim()?'attend':'listen'),next==='ready'?2240:1500);
    }
  }
  let finishTyping;
  let context, pending;
  function fitText(){
    field.style.height='auto';
    field.style.height=field.scrollHeight+'px';
    get('form button').disabled=!!pending||!field.value.trim();
  }
  function syncKeyboard(){
    if(!pageActive())return;
    const vv=window.visualViewport;
    box.classList.toggle('dd-keyboard',!!vv&&innerHeight-vv.height>90);
  }
  window.visualViewport?.addEventListener('resize',syncKeyboard);
  function followDraft(composing=false){
    if(pending)return;
    finishTyping?.();
    pose(composing||field.value.trim()?'attend':'listen');
  }
  field.addEventListener('compositionstart',()=>followDraft(true));
  field.addEventListener('compositionend',()=>followDraft());
  field.addEventListener('input',event=>{fitText();followDraft(event.isComposing);});
  field.addEventListener('keydown',e=>{
    if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&e.keyCode!==229){
      e.preventDefault();
      if(!pending&&field.value.trim())get('form').requestSubmit();
    }
  });
  function startTalking(){
    if(!box.classList.contains('dd-empty'))return;
    companion.prepend(face);
    box.classList.remove('dd-empty');
    log.replaceChildren();
  }
  function say(text,mine=false,writing=false) {
    startTalking();
    const bubble=document.createElement('article');
    bubble.textContent=text;
    bubble.className=mine?'dd-message dd-mine':'dd-message dd-reply';
    bubble.setAttribute('aria-label',mine?'내 질문':'디디 답변');
    if(writing)bubble.setAttribute('aria-busy','true');
    log.append(bubble);
    if(log.children.length>40) log.firstChild.remove();
    if(!writing)log.scrollTop=log.scrollHeight;
    return bubble;
  }
  const atEnd=()=>log.scrollHeight-log.clientHeight-log.scrollTop<48;
  function skipButton(){
    const button=document.createElement('button');
    button.type='button';button.className='dd-skip';button.textContent='바로 보기';
    button.setAttribute('aria-label','애니메이션 건너뛰고 답변 바로 보기');
    return button;
  }
  // Only the status belongs to a request. The character remains beside the composer.
  function statusLine(){
    const row=document.createElement('div');
    row.className='dd-wait';
    const label=document.createElement('span'),dots=document.createElement('i');
    label.setAttribute('role','status');
    dots.className='dd-dots';
    dots.setAttribute('aria-hidden','true');
    dots.innerHTML='<i></i><i></i><i></i>';
    const skip=skipButton();
    row.append(label,dots,skip);
    companion.querySelector('.dd-wait')?.remove();
    companion.append(row);
    return {row,label,skip};
  }
  function replyActivity(controller,listening) {
    const {row,label,skip}=statusLine();
    skip.hidden=true;
    // Count time spent on the request toward both of the first two stages.
    const thinkingMs=640,searchMs=1120,ideaMs=450;
    let skipped=instant(),searchTimer,timer,release,report=false,cancel;
    const start=performance.now();
    function stage(state,text){
      row.dataset.stage=state;
      label.textContent=text;
      pose(state);
    }
    function search(){
      stage('search',report?'PDF 만드는 중':'살펴보는 중');
    }
    function fast(){
      skipped=true;
      clearTimeout(searchTimer);
      clearTimeout(timer);
      release?.();
      if(row.dataset.stage==='think')search();
    }
    function pause(ms){
      if(skipped||ms<=0)return;
      return new Promise(resolve=>{release=resolve;timer=setTimeout(resolve,ms);});
    }
    if(skipped)search();
    else {
      stage('think',listening?'제가 살펴볼게요':'생각하는 중');
      searchTimer=setTimeout(search,thinkingMs);
    }
    skip.onclick=fast;
    controller.signal.addEventListener('abort',fast);
    document.addEventListener('visibilitychange',fast);
    motion.addEventListener('change',fast);
    return {
      pdf(){
        report=true;
        if(row.dataset.stage==='search')search();
      },
      slow(stop){
        cancel=action(row,'그만 찾기',stop,'dd-cancel');
      },
      async ready(unsure){
        cancel?.remove();
        skip.hidden=skipped;
        await pause(thinkingMs+searchMs-(performance.now()-start));
        clearTimeout(searchTimer);
        if(!skipped){
          stage(unsure?'unsure':'idea',unsure?'잠깐만요':'아하!');
          await pause(ideaMs);
        }
        return !skipped;
      },
      close(){
        clearTimeout(searchTimer);
        clearTimeout(timer);
        controller.signal.removeEventListener('abort',fast);
        document.removeEventListener('visibilitychange',fast);
        motion.removeEventListener('change',fast);
        row.remove();
      }
    };
  }
  const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter('ko',{granularity:'grapheme'}):null;
  function typingSteps(text){
    const units=segmenter?Array.from(segmenter.segment(text),g=>g.segment):Array.from(text);
    // Keep amounts, percentages and dates together. Never flash a partial total.
    const ends=[];
    let offset=0;
    for(const [i,unit] of units.entries()){
      offset+=unit.length;
      if(/^[0-9.,:/-]$/.test(unit)&&/^[0-9.,:/%원년월일-]$/.test(units[i+1]))continue;
      ends.push(offset);
    }
    return ends;
  }
  // Take a breath between sentences without making a long answer crawl.
  function typingTimes(text,ends){
    let ms=0;
    const times=ends.map(end=>{
      const at=ms,unit=text[end-1];
      ms+=unit==='\n'?125:/[.?!。…]/.test(unit)?105:/[,，]/.test(unit)?72:42;
      return at;
    });
    const scale=Math.min(1,2550/ms);
    return times.map(at=>at*scale);
  }
  // Animate only the prose, keeping card layout, controls, and links live.
  function revealReply(bubble,animate){
    function done(){
      bubble.removeAttribute('aria-busy');
      pose('listen');
    }
    if(!animate||instant())return done();
    const summary=bubble.querySelector('.dd-v-summary,.dd-v-lead');
    const nodes=[];
    if(summary){
      const walker=document.createTreeWalker(summary,NodeFilter.SHOW_TEXT);
      while(walker.nextNode())nodes.push(walker.currentNode);
    }else if(bubble.firstChild?.nodeType===Node.TEXT_NODE)nodes.push(bubble.firstChild);
    const text=nodes.map(n=>n.data).join(''),ends=typingSteps(text);
    if(ends.length<2)return done();
    const parts=nodes.map(node=>{
      const wrap=document.createElement('span'),tail=document.createElement('span');
      const ink=document.createTextNode('');
      wrap.className='dd-typing';tail.className='dd-future';
      wrap.append(ink,tail);node.replaceWith(wrap);
      return {node,wrap,ink,tail};
    });
    const {row,label,skip}=statusLine();
    row.dataset.stage='typing';
    label.textContent='답변하는 중';
    pose('talk');
    bubble.classList.add('dd-writing');
    skip.onclick=finish;
    const start=performance.now(),times=typingTimes(text,ends);
    let frame,last=-1;
    function finish(){
      cancelAnimationFrame(frame);
      for(const {node,wrap} of parts)wrap.replaceWith(node);
      row.remove();
      bubble.classList.remove('dd-writing');
      bubble.removeEventListener('click',finish,true);
      document.removeEventListener('visibilitychange',finish);
      motion.removeEventListener('change',finish);
      finishTyping=null;
      done();
    }
    function write(now){
      let i=Math.max(0,last);
      while(i+1<times.length&&times[i+1]<=now-start)i++;
      if(i>=ends.length-1||!bubble.isConnected)return finish();
      if(i!==last){
        let end=ends[i];
        for(const {node,ink,tail} of parts){
          const split=Math.max(0,Math.min(node.length,end));
          if(last<0||ink.length!==split){
            ink.data=node.data.slice(0,split);
            tail.textContent=node.data.slice(split);
          }
          tail.classList.toggle('dd-caret',end>=0&&end<node.length);
          end-=node.length;
        }
        last=i;
      }
      frame=requestAnimationFrame(write);
    }
    finishTyping=finish;
    bubble.addEventListener('click',finish,true);
    document.addEventListener('visibilitychange',finish);
    motion.addEventListener('change',finish);
    write(start);
  }
  function busy(on) {
    box.querySelectorAll('form button,.dd-quick button,.dd-ask,[data-help]').forEach(b=>b.disabled=on);
    field.readOnly=on;
    fitText();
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
  action(nav,'사진 닫기',()=>closeLayer(viewer));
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
  const layers=[];
  function openLayer(dialog) {
    if(!pageActive()||dialog.open)return;
    dialog.showModal();
    layers.push(dialog);
    history.pushState({didi:true,depth:layers.length},'');
  }
  function closeLayer(dialog) {
    if(dialog!==layers.at(-1))return;
    if(history.state?.didi && history.state.depth===layers.length)history.back();
    else layers.pop().close();
  }
  const compareViewer=document.createElement('dialog');
  compareViewer.id='dd-compare';
  compareViewer.className='dd-compare-viewer';
  compareViewer.setAttribute('aria-labelledby','dd-compare-title dd-compare-date');
  document.body.append(compareViewer);
  compareViewer.addEventListener('close',()=>{
    if(!compareViewer.open) compareViewer.replaceChildren();
  });

  function addComparison(bubble,list,groups,period) {
    // A single-side request says nothing about the other side. Only offer a
    // pair if both sides were requested, including an explicit empty group.
    const pairs=new Map();
    const day=period || list[0]?.file?.match(/^cart_(\d{4}-\d{2}-\d{2})_/)?.[1];
    if(!/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
    function collect(entry,isPhoto) {
      if(!entry || !['cart','club'].includes(entry.kind) || !['before','after'].includes(entry.side)
          || !Number.isInteger(entry.slot) || entry.slot<1 || entry.slot>6) return;
      if(isPhoto && (typeof entry.file!=='string' || !entry.file.startsWith('cart_'+day+'_')
          || entry.src!=='/api/cartcheck/photo/'+encodeURIComponent(entry.file))) return;
      const key=entry.kind+'-'+entry.slot;
      if(!pairs.has(key)) {
        const fallback=(entry.kind==='cart'?'카트':'클럽')+' '+entry.slot+'번 칸';
        const title=String(entry.label||'').split('·')[0].trim() || fallback;
        pairs.set(key,{title,positions:{before:0,after:0}});
      }
      const pair=pairs.get(key);
      const side=pair[entry.side] ||= [];
      if(isPhoto) side.push(entry);
    }
    for(const group of Array.isArray(groups)?groups:[]) collect(group,false);
    for(const item of list) collect(item,true);
    const choices=[...pairs.values()].filter(p=>p.before && p.after && (p.before.length||p.after.length));
    if(!choices.length) return;
    const [year,month,date]=day.split('-').map(Number);
    const dateLabel=year+'년 '+month+'월 '+date+'일';
    function node(tag,part,text) {
      const el=document.createElement(tag);
      el.className='dd-compare-'+part;
      if(text!==undefined) el.textContent=text;
      return el;
    }
    const actions=node('span','actions');
    bubble.append(actions);
    choices.forEach((pair,index)=>{
      const launch=action(actions,pair.title+' 전후 비교',()=>openComparison(index),'dd-compare-action');
      launch.setAttribute('aria-haspopup','dialog');
      launch.setAttribute('aria-controls',compareViewer.id);
    });
    function makePane(pair,side) {
      const items=pair[side], title=side==='before'?'라운드 전':'라운드 후';
      const section=node('section','pane');
      section.dataset.side=side;
      section.setAttribute('aria-label',pair.title+' '+title);
      const heading=node('h3','leg',title);
      const count=node('span','count');
      count.setAttribute('aria-live','polite');
      count.setAttribute('aria-atomic','true');
      section.append(heading,count);
      if(!items.length) {
        count.textContent='0장';
        section.append(node('div','empty','저장된 사진이 없어요.'));
        return section;
      }
      const zoom=action(section,'',()=>{
        album=items;
        reveal(pair.positions[side]);
        // A detail viewer can advance independently, even if its partner
        // contains fewer photos. Retain the chosen image on return.
        viewer.addEventListener('close',()=>{
          if(compareViewer.open && section.isConnected && !viewer.open) show(currentIndex);
        },{once:true,capture:true});
        openLayer(viewer);
      },'dd-compare-image');
      zoom.setAttribute('aria-haspopup','dialog');
      const controls=node('div','controls');
      section.append(controls);
      const prev=action(controls,'이전',()=>show(pair.positions[side]-1),'dd-compare-previous');
      const next=action(controls,'다음',()=>show(pair.positions[side]+1),'dd-compare-next');
      prev.setAttribute('aria-label',title+' 이전 사진');
      next.setAttribute('aria-label',title+' 다음 사진');
      function show(index) {
        if(!items[index]) return;
        pair.positions[side]=index;
        count.textContent=(index+1)+' / '+items.length;
        count.setAttribute('aria-label',title+' 사진 '+items.length+'장 중 '+(index+1)+'번째');
        prev.disabled=index===0;
        next.disabled=index===items.length-1;
        zoom.disabled=false;
        zoom.setAttribute('aria-label',pair.title+' '+title+' '+(index+1)+'번째 사진 크게 보기');
        const img=document.createElement('img');
        img.alt='';
        img.onerror=()=>{
          if(zoom.firstChild!==img) return;
          zoom.disabled=true;
          zoom.textContent='사진을 불러오지 못했어요.';
          zoom.setAttribute('aria-label',title+' 사진을 불러오지 못했어요.');
        };
        zoom.replaceChildren(img);
        img.src=items[index].src;
      }
      show(pair.positions[side]);
      return section;
    }
    function openComparison(index) {
      if(compareViewer.open) return;
      const bar=node('div','bar');
      const heading=node('div','heading');
      const title=node('h2','title','전후 비교');
      title.id='dd-compare-title';
      const time=node('time','date',dateLabel);
      time.id='dd-compare-date'; time.dateTime=day;
      heading.append(title,time);
      bar.append(heading);
      const close=action(bar,'닫기',()=>closeLayer(compareViewer),'dd-compare-close');
      close.setAttribute('aria-label','전후 비교 닫기');
      close.autofocus=true;
      const body=node('div','body'), panes=node('div','panes');
      function select(index) {
        const pair=choices[index];
        panes.replaceChildren(makePane(pair,'before'),makePane(pair,'after'));
      }
      if(choices.length>1) {
        const picker=node('select','subject');
        picker.setAttribute('aria-label','비교할 카트나 클럽 선택');
        for(const pair of choices) picker.append(node('option','option',pair.title));
        picker.selectedIndex=index;
        picker.onchange=()=>select(picker.selectedIndex);
        body.append(picker);
      } else body.append(node('div','subject',choices[index].title));
      select(index);
      body.append(panes,node('p','hint','사진을 누르면 크게 볼 수 있어요.'));
      compareViewer.replaceChildren(bar,body);
      openLayer(compareViewer);
      compareViewer.scrollTop=0;
    }
  }
  for(const layer of [viewer,compareViewer])layer.addEventListener('cancel',e=>{
    e.preventDefault();closeLayer(layer);
  });
  function showPhotos(bubble,items,groups,period) {
    const list=items.filter(item=>/^cart_[\w.-]+\.(jpg|png)$/.test(item.file))
      .map(item=>({...item,src:'/api/cartcheck/photo/'+encodeURIComponent(item.file)}));
    addComparison(bubble,list,groups,period);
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
          album=list; reveal(i); openLayer(viewer);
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
  function canOpenRequestDate(iso) {
    if(typeof openRequest!=='function'||typeof iso!=='string'||!/^20\d\d-\d{2}-\d{2}$/.test(iso)) return false;
    const day=Date.parse(iso+'T00:00:00Z');
    if(!Number.isFinite(day)||new Date(day).toISOString().slice(0,10)!==iso||
       iso<=new Date(Date.now()+9*3600000).toISOString().slice(0,10)) return false;
    // The app's date picker resets the confirmation step. Keep the regular
    // menu path when there is any draft, pending operation or existing booking.
    if(typeof rqState!=='undefined' && (rqState.busy || rqState.loading || rqState.sheet ||
       rqState.cart?.length || rqState.why || rqState.step===2 || rqState.err || rqState.msg)) return false;
    if(typeof rqCanAsk==='function' && !rqCanAsk(iso)) return false;
    return typeof rqBookOn!=='function'||!rqBookOn(iso.replace(/-/g,''));
  }
  function openShortcut(key,date) {
    if(!menus().some(x=>x.k===key)) return;
    const go=()=>{
      if(!menus().some(x=>x.k===key)) return;
      if(key==='ask' && canOpenRequestDate(date)) return openRequest(date);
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
    if(Object.hasOwn(views,key))return go();
    if(history.state?.v==='didi') window.addEventListener('popstate',go,{once:true});
    else setTimeout(go,0);
    showView('today');
  }
  function choices(bubble,j) {
    const user=typeof meState!=='undefined' && meState?.user;
    const key=user?.id && user.role!=='tester'?'dd-prefs-v1-'+user.id:null;
    const signals=(j.signals||[]).slice(0,4);
    const help=Array.isArray(j.signals)&&!signals.length&&!j.lookup;
    if(help) {
      // Only the newest help message should offer account changes.
      log.querySelectorAll('.dd-adapt,.dd-reset').forEach(el=>el.remove());
      if(key&&typeof j.adaptation?.enabled==='boolean') addAdaptation(bubble,user.id);
    }
    let historyMap={};
    try { if(key) historyMap=JSON.parse(localStorage.getItem(key)||'{}')||{}; } catch {}
    const items=j.choices.filter(a=>!a.menu||menus().some(x=>x.k===a.menu));
    const score=a=>signals.reduce((v,k)=>v+(Number(historyMap[k]?.[a.id])||0),0);
    items.sort((a,b)=>score(b)-score(a));
    const long=items.length>8;
    const list=long?[...items.filter(i=>!i.menu),...items.filter(i=>i.menu)]:items;
    let target=bubble;
    for(const item of list) {
      if(long && (target===bubble || (item.menu && !target.dataset.shortcuts))) {
        const title=document.createElement('strong');
        title.className='dd-group';title.textContent=item.menu?'앱 바로가기':'디디에게 부탁하기';
        target=document.createElement('section');target.className='dd-help-grid';
        if(item.menu)target.dataset.shortcuts='true';
        bubble.append(title,target);
      }
      const current=menus().find(x=>x.k===item.menu);
      const date=item.id==='open_ask' && item.menu==='ask' && canOpenRequestDate(item.date)?item.date:null;
      const label=date&&item.label?item.label:current?current.t+' 열기':item.label;
      action(target,label,()=>{
        if(key&&signals.length) {
          try { historyMap=JSON.parse(localStorage.getItem(key)||'{}')||{}; } catch { historyMap={}; }
          for(const cue of signals) {
            const counts=historyMap[cue] ||= {};
            counts[item.id]=Math.min(100,(Number(counts[item.id])||0)+1);
          }
          try { localStorage.setItem(key,JSON.stringify(historyMap)); } catch {}
        }
        if(item.menu) openShortcut(item.menu,date);
        else ask(item.question);
      },'dd-ask');
    }
    if(key && help) {
      const group=document.createElement('span'), details=document.createElement('details');
      const summary=document.createElement('summary'), status=document.createElement('small');
      group.className='dd-dates dd-reset';
      summary.textContent='추천 초기화';
      details.append(summary,'디디의 기억을 끄고 내 말투 설정과 학습 기록, 답변 평가, 이 기기의 추천 기록을 지울까요? 근무 기록과 사진은 그대로예요.');
      status.setAttribute('role','status');
      status.tabIndex=-1;
      const controls=document.createElement('span');
      controls.className='dd-dates';
      action(controls,'취소',()=>{details.open=false;summary.focus();},'dd-ask');
      action(controls,'초기화하기',async()=>{
        if(pending||!pageActive()||!details.open||!details.isConnected||meState?.user?.id!==user.id) return;
        const controller=pending=new AbortController();
        const timer=setTimeout(()=>controller.abort(),10000);
        busy(true);
        status.textContent='추천을 초기화하고 있어요…';
        try {
          const response=await postFeedback({reset:true},controller.signal);
          if(!response.ok||(await response.json())?.ok!==true) throw Error();
          if(pending!==controller||!pageActive()||!group.isConnected||meState?.user?.id!==user.id) return;
          forgetThread();
          refreshAdaptation({enabled:false,style:'normal'});
          historyMap={};
          group.replaceChildren(status);
          try {
            localStorage.removeItem(key);
            status.textContent='디디의 기억을 끄고 말투 설정과 학습 기록, 답변 평가, 추천 기록을 지웠어요.';
          } catch {
            status.textContent='계정의 답변 평가는 지웠지만 이 기기의 추천 기록은 지우지 못했어요.';
          }
        } catch {
          if(pending===controller) status.textContent='초기화하지 못했어요. 잠시 후 다시 시도해 주세요.';
        } finally {
          clearTimeout(timer);
          if(pending===controller) {
            pending=null;
            busy(false);
            status.focus({preventScroll:true});
          }
        }
      },'dd-ask');
      details.append(controls);
      group.append(details,status);
      bubble.append(group);
    }
  }
  let feedbackIndex=0;
  function postFeedback(payload,signal) {
    return fetch('/api/didi/feedback',{
      method:'POST',mode:'same-origin',redirect:'error',cache:'no-store',signal,
      headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)
    });
  }
  function refreshAdaptation({enabled,style}) {
    const panel=log.querySelector('.dd-adapt');
    if(!panel) return;
    for(const button of panel.querySelectorAll('[data-style]')) {
      const current=button.dataset.style===style;
      button.setAttribute('aria-pressed',String(current));
      button.style.backgroundColor=current?'#096248':'';
      button.style.color=current?'white':'';
    }
    panel.querySelector('small').textContent=enabled?'다음 대화에도 기억해요.':'지금은 이 대화에서만 기억해요.';
    const toggle=panel.querySelector('[data-memory]');
    toggle.dataset.memory=enabled?'on':'off';
    toggle.textContent=enabled?'끄고 학습 기록 지우기':'다음 대화에도 기억하기';
    panel.querySelector('[role="status"]').textContent='';
  }
  function addAdaptation(bubble,uid) {
    const group=document.createElement('span'), details=document.createElement('details');
    const summary=document.createElement('summary'), mode=document.createElement('small');
    const row=document.createElement('span'), status=document.createElement('small');
    group.className='dd-dates dd-adapt';
    summary.textContent='디디 말투와 기억 설정';
    details.ontoggle=()=>{
      if(details.open&&details.isConnected&&details.getBoundingClientRect().bottom>log.getBoundingClientRect().bottom)
        summary.scrollIntoView({block:'start'});
    };
    row.className='dd-dates';
    row.setAttribute('role','group');
    row.setAttribute('aria-label','디디 말투');
    status.setAttribute('role','status');
    status.tabIndex=-1;
    const active=()=>pageActive()&&group.isConnected&&meState?.user?.id===uid&&meState.user.role!=='tester';
    for(const [style,label,q] of [['warm','다정하게','더 다정하게 말해 줘'],
      ['brief','짧게','짧게 말해 줘'],['normal','평소처럼','평소처럼 말해 줘']]) {
      const b=action(row,label,()=>{
        if(!pending&&details.open&&active()) ask(q);
      },'dd-ask');
      b.style.flexBasis='4.6rem';
      b.dataset.style=style;
    }
    details.append(summary,mode,row,
      '처음엔 이 대화에서만 기억해요. 직접 켜면 말투와 주제 조합, 선택·정정 유형만 내 계정에 최대 90일간 저장해요. 끄면 이 기록을 지워요.\n'+
      '3명 이상이 이틀 이상 같은 뜻으로 바로잡으면 최소 3일간 검증한 뒤 다른 분에게도 그 뜻을 먼저 제안할 수 있어요.\n'+
      '3명 이상에게 이틀 이상 반복된 문제는 유형별로 모아 가상 대화로 시험해요. 이 집계는 30일 안에 지워요.\n'+
      '질문 원문과 금액, 휴무 사유는 학습 기록에 남기지 않아요. 신청이나 기록을 자동으로 바꾸지 않아요.');
    const toggle=action(details,'',async()=>{
      if(pending||!details.open||!active()) return;
      const adaptive=toggle.dataset.memory==='off';
      const selected=row.querySelector('[aria-pressed="true"]')?.dataset.style;
      const style=adaptive&&['warm','brief'].includes(selected)?selected:'normal';
      const controller=pending=new AbortController();
      const timer=setTimeout(()=>controller.abort(),10000);
      busy(true);
      status.textContent='기억 설정을 바꾸고 있어요…';
      try {
        const response=await postFeedback(adaptive?{adaptive:true,style}:{adaptive:false},controller.signal);
        if(!response.ok||(await response.json())?.ok!==true) throw Error();
        if(pending!==controller||!active()) return;
        if(!adaptive) forgetThread();
        refreshAdaptation({enabled:adaptive,style});
        status.textContent=adaptive?'이제부터 말투와 선택을 기억할게요.':'기억을 끄고 학습 기록을 지웠어요. 새 이야기로 시작할게요.';
      } catch {
        if(pending===controller&&active()) status.textContent='변경 여부를 확인하지 못했어요. 도움말에서 다시 확인해 주세요.';
      } finally {
        clearTimeout(timer);
        if(pending===controller) {
          pending=null;
          busy(false);
          if(active()&&details.open) status.focus();
        }
      }
    },'dd-ask');
    toggle.dataset.memory='off';
    toggle.style.marginTop='.65rem';
    details.append(status);
    group.append(details);
    bubble.append(group);
  }
  function addFeedback(bubble,learning,replyContext) {
    const ticket=learning?.ticket;
    if(typeof ticket!=='string'||!ticket.trim()||!Array.isArray(learning.choices)) return;
    const group=document.createElement('span'), row=document.createElement('span');
    group.className='dd-feedback';
    group.setAttribute('role','group');
    group.setAttribute('aria-label','디디 답변에 의견 남기기');
    row.className='dd-dates';
    const panel=document.createElement('span'), options=document.createElement('span');
    panel.id='dd-corrections-'+(++feedbackIndex);
    panel.hidden=true;
    options.className='dd-dates';
    const status=document.createElement('small');
    status.setAttribute('role','status');
    status.tabIndex=-1;
    let sent=false;
    // Reuse the chat's request lock and close handler. Only the opaque ticket
    // and a button identifier belong in the feedback request.
    async function send(choice) {
      if(pending||sent||!pageActive()||!group.isConnected) return;
      const controller=pending=new AbortController();
      const timer=setTimeout(()=>controller.abort(),10000);
      busy(true);
      status.textContent='의견을 보내고 있어요…';
      let follow;
      try {
        const response=await postFeedback({ticket,choice},controller.signal);
        const result=response.ok?await response.json():null;
        if(pending!==controller||!pageActive()||!group.isConnected) return;
        if(result?.ok!==true) {
          if([401,403,404,409,410].includes(response.status)) {
            sent=true;
            group.replaceChildren(status);
            status.textContent='이 답변에는 더 이상 의견을 남길 수 없어요.';
            return;
          }
          throw Error();
        }
        sent=true;
        if(choice!=='yes'&&choice!=='no'&&typeof result.question==='string'&&result.question.length<=160)
          follow=result.question.trim();
        group.replaceChildren(status);
        status.textContent=follow?'다시 확인할게요.':'의견 고마워요!';
      } catch {
        if(pending===controller) status.textContent='의견을 보내지 못했어요. 다시 눌러 주세요.';
      } finally {
        clearTimeout(timer);
        if(pending===controller) {
          pending=null;
          busy(false);
          if(!follow) status.focus({preventScroll:true});
        }
      }
      if(follow) ask(follow,false,replyContext);
    }
    const yes=action(row,'도움됐어요',()=>send('yes'),'dd-ask');
    const toggle=action(row,'다른 뜻이에요',()=>{
      panel.hidden=!panel.hidden;
      toggle.setAttribute('aria-expanded',String(!panel.hidden));
      if(!panel.hidden) options.scrollIntoView({block:'nearest'});
    },'dd-ask');
    yes.style.flexBasis=toggle.style.flexBasis='7rem';
    toggle.setAttribute('aria-expanded','false');
    toggle.setAttribute('aria-controls',panel.id);
    const ids=new Set();
    for(const option of learning.choices) {
      const id=option?.id;
      if(typeof id!=='string'||!id.trim()||id==='yes'||id==='no'||ids.has(id)||
         typeof option.label!=='string'||!option.label.trim()) continue;
      ids.add(id);
      action(options,option.label,()=>send(id),'dd-ask');
      if(ids.size===4) break;
    }
    if(ids.size) panel.append('어떤 뜻이었나요?');
    action(options,ids.size?'여기에 없어요':'도움이 안 됐어요',()=>send('no'),'dd-ask');
    panel.append(options);
    const disclosure=document.createElement('small');
    disclosure.textContent='평가하면 기능 선택과 질문 유형을 계정에 90일간 저장해 추천에 써요. 도움말에서 지울 수 있어요.';
    disclosure.style.display='block';
    group.append(row,panel,disclosure,status);
    if(learning.compact!==true) return bubble.append(group);
    const details=document.createElement('details'), summary=document.createElement('summary');
    summary.textContent='답변 평가하기';
    summary.style.cssText='cursor:pointer;min-height:44px;box-sizing:border-box;padding:.7rem 0;color:#416257;font-size:.9rem';
    details.append(summary,group);
    details.ontoggle=()=>{
      if(details.open&&details.isConnected&&details.getBoundingClientRect().bottom>log.getBoundingClientRect().bottom)
        summary.scrollIntoView({block:'start'});
    };
    bubble.append(details);
  }
  const pdfRequest=(period,options)=>period+' 수익 PDF'+(options.exp?' 지출 포함':' 지출 제외')+(options.tip?' 팁 포함':' 팁 제외');
  // View changes stay inside this answer. The server returns the same full
  // text for older clients. Never turn generated prose or markup into data.
  const chartLabels={income:'총수입',expenses:'지출',net:'순수익'};
  function detailHeading(j){
    if(['자세히 보기','판단 근거 보기','추천 기준과 대바 방법'].includes(j.detailsLabel))return j.detailsLabel;
    if(['계산 근거','계산 근거 보기'].includes(j.detailsLabel)||j.agent?.operation==='monthly')return '계산 근거 보기';
    return '근무와 신청 현황 보기';
  }
  const numeric=n=>Number.isSafeInteger(n)&&n>=0;
  function validVisual(v) {
    if(!Array.isArray(v?.rows))return false;
    const rows=v.rows,trend=v.kind==='trend';
    if(rows.length<(trend?1:2)||rows.length>(trend?1200:24))return false;
    for(const r of rows)if(typeof r?.month!=='string'||!/^20\d\d-(0[1-9]|1[0-2])$/.test(r.month))return false;
    if(new Set(rows.map(r=>r.month)).size!==rows.length)return false;
    if(v.kind==='comparison'||trend){
      if(trend&&(typeof v.summary!=='string'||!v.summary||v.summary.length>800||
         rows.some((r,i)=>i&&r.month<=rows[i-1].month)))return false;
      return (trend||rows.length===2)&&typeof v.metric==='string'&&Object.hasOwn(chartLabels,v.metric)&&
        rows.some(r=>r.amount!==null)&&rows.every(r=>trend&&r.amount===null||
          Number.isSafeInteger(r.amount)&&(v.metric==='net'||r.amount>=0));
    }
    if(v.kind!=='workload'||![v.period,v.summary,v.unit,v.days,v.note,v.assumption].every(x=>typeof x==='string'&&x.length<400)||
       !v.summary||!v.period||!numeric(v.total)||!rows.every((r,i)=>
          (!i||r.month>rows[i-1].month)&&numeric(r.teams)&&(r.expected===undefined||numeric(r.expected))&&
          (v.amount===null?r.amount===null:numeric(r.amount))&&
          (r.cap===undefined||numeric(r.cap)&&r.cap>=r.teams)&&
          (v.days?numeric(r.days):r.days===undefined)))return false;
    return rows.reduce((n,r)=>n+r.teams,0)===v.total&&
      (v.amount===null||numeric(v.amount)&&rows.reduce((n,r)=>n+r.amount,0)===v.amount);
  }
  function preferredView(question){
    const q=question.replace(/\s/g,'');
    if(/마인드맵|생각지도|흐름도|mindmap/i.test(q))return 'map';
    if(/꺾은선|선그래프|라인차트/.test(q))return 'line';
    if(/(?<!목|일정|배치|정산|시간)표(?:로|를|형태|만|보기|보여)|도표|테이블/.test(q))return 'table';
    return /(?:금액|수입|수익|원화)(?:을|만|으로|기준으로)?(?:그래프|차트)/.test(q)?'amount':'teams';
  }
  function visualCard(bubble,j,q) {
    const v=j.visual;
    if(!validVisual(v))return;
    const plan=v.kind==='workload',rows=v.rows;
    let visible=rows;
    const hasPay=!plan||v.amount!==null,hasEstimate=plan&&rows.some(row=>row.cap!==0&&row.expected!==undefined);
    const multiYear=rows[0].month.slice(0,4)!==rows.at(-1).month.slice(0,4);
    const fmt=n=>n.toLocaleString('ko-KR');
    const label=row=>(multiYear?row.month.slice(2,4)+'년 ':'')+(+row.month.slice(5))+'월';
    const monthName=row=>(+row.month.slice(0,4))+'년 '+(+row.month.slice(5))+'월';
    const element=(tag,cls='',text)=>{
      const el=document.createElement(tag);
      if(cls)el.className='dd-v-'+cls;
      if(text!=null)el.textContent=text;
      return el;
    };
    const card=element('section','card');
    const title=plan?'월별 근무 목표':chartLabels[v.metric]+(v.kind==='trend'?' 추이':' 비교');
    card.setAttribute('aria-label',title);
    if(plan){
      const lead=element('div','lead');
      lead.append(element('span','period',v.period),element('b','amount',v.summary));
      if(v.unit||v.days)lead.append(element('span','unit',[v.unit,v.days].filter(Boolean).join('\n')));
      card.append(lead);
    }else if(v.kind==='trend'&&v.summary.includes('\n')){
      const [period,...lines]=v.summary.split('\n');
      const lead=element('div','lead');
      lead.append(element('span','period',period));
      for(const line of lines.reverse())lead.append(element('span',line.includes('원')?'amount':'unit',line));
      card.append(lead);
    }else{
      card.append(element('div','lead',v.kind==='trend'?v.summary:j.answer));
    }
    const controls=element('div','controls');
    controls.setAttribute('role','group');
    controls.setAttribute('aria-label',title+' 보기 방식');
    const body=element('div','content');
    const modes=plan?[['teams','팀 수'],...(hasPay?[['amount','금액']]:[]),['table','표 보기']]:
      [['amount','그래프'],['table','표 보기']];
    if(v.kind==='trend'&&rows.length>1&&typeof didiPresent!=='undefined'){
      modes[0][1]='막대';
      modes[1][1]='표';
      modes.splice(1,0,['line','꺾은선']);
    }
    if(rows.length>1&&typeof didiPresent!=='undefined')modes.push(['map','마인드맵']);
    const list=element('div','list');
    const small=(text,cls='hint')=>element('div',cls,text);
    const note=(r,teams)=>[
      r.cap===0?'제외':r.cap!==undefined?'최대 '+fmt(r.cap)+'팀':'',
      teams&&r.days!==undefined?r.days+'일':'',
    ].filter(Boolean).join(' · ');
    function graph(teams) {
      // Keep the same scale for every page, including months with losses.
      const values=rows.flatMap(r=>teams?[r.teams,r.expected??0]:r.amount===null?[]:[r.amount]);
      const low=Math.min(0,...values),high=Math.max(0,...values);
      const range=high-low||1;
      const pos=n=>100*(n-low)/range;
      const heading=element('div','legend');
      heading.append(element('b','',teams?'월별 목표 팀 수':plan?'월별 목표 금액':chartLabels[v.metric]));
      if(teams&&hasEstimate)heading.append(element('span','key','과거 기준 예상'));
      list.replaceChildren(heading);
      for(const r of visible){
        const n=teams?r.teams:r.amount;
        const item=element('div','item');
        const text=element('span','month',label(r));
        text.setAttribute('aria-label',monthName(r));
        const track=element('span','track');
        track.setAttribute('aria-hidden','true');
        if(n===null){
          track.classList.add('dd-v-empty');
          item.append(text,track,element('span','value','기록 없음'));
          list.append(item);
          continue;
        }
        const bar=element('span',n<0?'loss':'fill');
        bar.style.left=pos(Math.min(n,0))+'%';
        bar.style.width=(100*Math.abs(n)/range)+'%';
        track.append(bar);
        if(low<0){
          const zero=element('span','zero');
          zero.style.left=pos(0)+'%';
          track.append(zero);
        }
        const value=element('b','value',fmt(n)+(teams?'팀':'원'));
        item.append(text,track,value);
        if(teams&&r.expected!==undefined&&r.cap!==0){
          const mark=element('span','mark');
          mark.style.left=pos(r.expected)+'%';
          track.append(mark);
        }
        const caption=note(r,teams);
        const foot=element('div','foot');
        if(caption)foot.append(small(caption,'limit'));
        if(teams&&r.expected!==undefined&&r.cap!==0){
          const shortfall=r.teams-r.expected;
          foot.append(small('예상 '+fmt(r.expected)+'팀'+(shortfall>0?' · '+fmt(shortfall)+'팀 부족':''),'estimate'));
        }
        if(foot.children.length)item.append(foot);
        if(r.cap===0)item.classList.add('dd-v-off');
        list.append(item);
      }
      return list;
    }
    function table(){
      const table=element('table','table');
      table.setAttribute('aria-label',title+' 표');
      const columns=['월',...(plan?['목표',...(hasEstimate?['예상']:[])]:[]),...(hasPay?[plan?'목표액(원)':chartLabels[v.metric]+'(원)']:[])];
      const header=table.createTHead().insertRow();
      for(const name of columns){
        const th=element('th','',name);
        th.scope='col';
        header.append(th);
      }
      const tb=table.createTBody();
      const row=(section,r)=>{
        const line=section.insertRow();
        const head=element('th','',r?label(r):'합계');
        if(r)head.setAttribute('aria-label',monthName(r));
        head.scope='row';
        line.append(head);
        const value=(n,unit='')=>{
          const cell=line.insertCell();
          cell.textContent=n==null?'—':fmt(n)+unit;
          if(n==null)cell.setAttribute('aria-label','기록 부족');
          return cell;
        };
        if(plan){
          const goal=value(r?r.teams:v.total,'팀');
          if(r&&note(r,true))goal.append(element('span','sub',note(r,true)));
          if(hasEstimate){
            if(r?.cap===0)line.insertCell().textContent='제외';
            else value(r?r.expected:rows.every(x=>x.expected!==undefined||x.cap===0)?
              rows.reduce((a,b)=>a+(b.cap===0?0:b.expected),0):null,'팀');
          }
        }
        if(hasPay)value(r?r.amount:v.amount);
      };
      for(const r of visible)row(tb,r);
      if(plan)row(table.createTFoot());
      return table;
    }
    const buttons=new Map();
    let mode=preferredView(q);
    function show(view){
      const anchor=controls.isConnected?controls.getBoundingClientRect().top:null;
      mode=buttons.has(view)?view:modes[0][0];
      const content=mode==='table'?table():mode==='line'?didiPresent.line(visible,rows,label,chartLabels[v.metric]):
        mode==='map'?didiPresent.periodTree(visible,v,label,title):graph(mode==='teams');
      for(const [key,button] of buttons)button.setAttribute('aria-pressed',String(mode===key));
      body.replaceChildren(content);
      if(mode==='table'&&hasEstimate&&visible.some(r=>r.expected===undefined))body.append(small('— 표시는 예상에 쓸 개인 기록이 부족한 달이에요.'));
      if(mode==='table'&&!plan&&visible.some(r=>r.amount===null))body.append(small('— 표시는 해당 월의 정산 기록이 없다는 뜻이에요.'));
      if(mode==='amount'&&plan)body.append(small('목표 팀 수에 팀당 금액을 적용한 값이에요.'));
      if(anchor!==null)log.scrollTop+=controls.getBoundingClientRect().top-anchor;
    }
    for(const [key,name] of modes){
      const button=element('button','mode',name);
      button.type='button';
      button.dataset.view=key;
      button.setAttribute('aria-label',key==='table'||key==='map'?name:plan||key==='line'?name+' 그래프':name);
      button.onclick=()=>show(key);
      controls.append(button);
      buttons.set(key,button);
    }
    card.append(controls);
    const pageSize=12;
    if(v.kind==='trend'&&rows.length>pageSize){
      const pager=element('div','pager'),range=element('span','range');
      pager.setAttribute('role','group');
      pager.setAttribute('aria-label',title+' 기간 이동');
      range.setAttribute('role','status');
      range.setAttribute('aria-atomic','true');
      const earlier=element('button','step','이전'),later=element('button','step','다음');
      earlier.type=later.type='button';
      let end=rows.length;
      function page(next){
        end=next;
        const start=Math.max(0,end-pageSize);
        visible=rows.slice(start,end);
        earlier.disabled=start===0;
        later.disabled=end===rows.length;
        earlier.setAttribute('aria-label',start?'이전 '+Math.min(pageSize,start)+'개월 보기':'이전 기간 없음');
        later.setAttribute('aria-label',later.disabled?'다음 기간 없음':'다음 '+pageSize+'개월 보기');
        range.textContent=monthName(visible[0])+(visible.length>1?' ~ '+monthName(visible.at(-1)):'');
        show(mode);
      }
      earlier.onclick=()=>page(end-pageSize);
      later.onclick=()=>page(end+pageSize);
      pager.append(earlier,range,later);
      card.append(pager);
      page(end);
    }else show(mode);
    card.append(body);
    if(plan&&v.assumption)card.append(small(v.assumption,'assumption'));
    if(plan&&v.note)card.append(small(v.note));
    bubble.replaceChildren(card);
    bubble.classList.add('dd-visual');
  }
  // Pure display requests work offline without resending the prior data.
  // Never switch a stale chart after the conversation changes topic.
  function switchLastView(q) {
    const s=q.replace(/[\s!?.~,]/g,'');
    const m=s.match(/^(?:디디야?|그럼|이거|이걸|그러면|그거|그걸|이번엔|다시|앞내용|방금거|같은내용|지금답변|방금답변|앞의내용|위내용|자료|을|를|도)*(표|도표|테이블|팀수|금액|그래프|차트|막대그래프|막대|꺾은선|선그래프|라인차트|마인드맵|생각지도|흐름도)(?:형태|기준|으로|로|를|을|도|만|그래프|차트|다시|보기|보여|바꿔|전환|그려|정리|해|줘|줄래|주세요|볼래|봐|요)*$/);
    if(!m)return false;
    const bubble=log.lastElementChild;
    if(!bubble?.classList.contains('dd-visual'))return false;
    const mode=/표|테이블/.test(m[1])?'table':m[1]==='금액'?'amount':m[1]==='팀수'?'teams':
      /마인드맵|생각지도|흐름도/.test(m[1])?'map':/꺾은선|선그래프|라인차트/.test(m[1])?'line':null;
    const button=bubble.querySelector(mode?'[data-view="'+mode+'"]':'[data-view="bars"],[data-view="teams"],[data-view="amount"]');
    if(!button)return false;
    button.click();
    field.value=''; fitText();
    log.scrollTop+=bubble.getBoundingClientRect().top-log.getBoundingClientRect().top-8;
    pose('ready');
    return true;
  }
  // Directory entries belong to the current recommendation only. Neither
  // the offer nor the links put names or phone numbers in another request.
  function contactOffer(bubble,offer){
    if(!Number.isInteger(offer?.count)||offer.count<1||offer.count>3||
       typeof offer.prompt!=='string'||!offer.prompt.trim()||offer.prompt.length>100)return;
    const panel=document.createElement('section'), prompt=document.createElement('p');
    panel.className='dd-contact-offer';
    prompt.textContent=offer.prompt;
    panel.append(prompt);
    const choose=q=>{
      if(panel.isConnected&&log.lastElementChild===bubble)ask(q);
    };
    action(panel,'연락처 보기',()=>choose('추천한 분들 연락처 보여줘'),'dd-ask');
    action(panel,'괜찮아요',()=>choose('아니 괜찮아'),'dd-ask');
    bubble.append(panel);
    // On a short screen put the question just below the summary, so the
    // controls are reachable without scrolling through a long chart.
    if(bubble.offsetHeight+32>log.clientHeight)bubble.querySelector('.dd-v-card')?.before(panel);
  }
  function hideContacts(panel,focus=false){
    const note=document.createElement('p');
    note.className='dd-contact-hidden';
    note.textContent='연락처를 숨겼어요.';
    panel.replaceWith(note);
    if(focus){note.tabIndex=-1;note.focus({preventScroll:true});}
  }
  function contactCards(bubble,entries){
    if(!Array.isArray(entries)||!entries.length||entries.length>3||
       !entries.every(x=>typeof x?.name==='string'&&/^[가-힣]{2,4}$/.test(x.name)))return;
    const panel=document.createElement('section'), heading=document.createElement('h3');
    panel.className='dd-contacts';
    panel.setAttribute('aria-label','대바 연락처');
    heading.textContent='대바 연락처';
    panel.append(heading);
    action(panel,'번호 숨기기',()=>hideContacts(panel,true),'dd-contact-hide');
    for(const {name,phone} of entries){
      const row=document.createElement('div'), who=document.createElement('strong'), number=document.createElement('span');
      row.className='dd-contact-row';
      who.textContent=name+'님';
      row.append(who,number);
      panel.append(row);
      if(typeof phone!=='string'||!/^01[016789]\d{7,8}$/.test(phone)){
        number.className='dd-contact-missing';
        number.textContent='등록된 번호가 없어요.';
        continue;
      }
      number.className='dd-contact-phone';
      number.textContent=phone.slice(0,3)+'-'+phone.slice(3,-4)+'-'+phone.slice(-4);
      const actions=document.createElement('div');
      actions.className='dd-contact-actions';
      for(const [scheme,label,path] of [
        ['tel','전화하기','M6.5 3H9l1.5 4.8-2.2 1.5a14 14 0 0 0 6.4 6.4l1.5-2.2L21 15v2.5a3 3 0 0 1-3.3 3A16 16 0 0 1 3.5 6.3 3 3 0 0 1 6.5 3Z'],
        ['sms','문자 보내기','M6 4h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H9l-5 3v-4a3 3 0 0 1-1-2V7a3 3 0 0 1 3-3ZM8 9h8m-8 4h5']
      ]){
        const link=document.createElement('a');
        link.href=scheme+':'+phone;
        link.setAttribute('aria-label',name+'님께 '+label);
        const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
        const glyph=document.createElementNS(svg.namespaceURI,'path');
        glyph.setAttribute('d',path);
        svg.setAttribute('viewBox','0 0 24 24');
        svg.setAttribute('aria-hidden','true');
        svg.append(glyph);
        link.append(svg,document.createTextNode(label));
        actions.append(link);
      }
      row.append(actions);
    }
    bubble.append(panel);
  }
  async function deliver(j,controller,waiting,q,reconsider,previousContext) {
    if (j.lookup) {
      const selected=findGuides(q);
      if(selected.length) {
        j.choices=selected;
        j.signals=['guide-'+selected.map(x=>x.id).sort().join('-')];
        if(j.recovery!==true) j.answer='앱 안내에서 관련 내용을 찾았어요. 여기서 바로 열어 보세요!';
      } else if(j.recovery!==true) {
        j.answer='어떤 도움이 필요하세요? “이번 달 수익 PDF”나 “어제 클럽 사진”처럼 말씀해 보세요. “도움말”을 누르면 더 보여드릴게요.';
        j.choices=[{id:'help',label:'도움말',question:'도움말'}]; j.signals=[];
      }
    }
    const report=j.report;
    let blob, name;
    if (report) {
      waiting.pdf();
      name='정산서_'+report.key+'.pdf';
      try {
        blob=await lgMakePdf(report,name);
        if (!blob?.size || await blob.slice(0,5).text()!=='%PDF-') blob=null;
      } catch { blob=null; }
    }
    if (pending!==controller) return;
    if(j.context) context=j.context;
    const unsure=!!(j.uncertain||j.lookup||j.recovery||report&&!blob);
    const animate=await waiting.ready(unsure);
    if(pending!==controller)return;
    const follow=atEnd();
    waiting.close();
    const bubble=say(j.answer,false,true);
    if(!j.lookup&&!report){
      try{
        const presenter=typeof didiPresent==='undefined'?null:didiPresent;
        if(j.presentation&&presenter)presenter.render(bubble,j,q,log);
        else if(j.visual&&!j.uncertain&&presenter?.preference(q)!=='plain')visualCard(bubble,j,q);
      }catch{bubble.textContent=j.answer;bubble.classList.remove('dd-visual');}
    }
    if(j.source==='local'){
      if(j.swapContacts)contactCards(bubble,j.swapContacts);
      else if(j.contactOffer)contactOffer(bubble,j.contactOffer);
    }
    let choiceTarget=bubble;
    if(typeof j.details==='string'&&j.details.trim()){
      const more=document.createElement('details'), title=document.createElement('summary');
      title.textContent=detailHeading(j);
      title.style.cssText='cursor:pointer;min-height:44px;line-height:1.4;padding:12px 0 6px;box-sizing:border-box;font-weight:600';
      more.append(title,document.createTextNode(j.details));
      if(bubble.classList.contains('dd-visual')&&j.visual?.kind==='workload')title.textContent='계산 근거 보기';
      bubble.append(more);
      if(j.detailsLabel==='판단 근거 보기') choiceTarget=more;
    }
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
      action(bubble,'PDF 다시 만들기',()=>ask(pdfRequest(report.key,report.o),false,j.context),'dd-ask');
    } else if (j.action==='pdf') {
      const {period,options}=j.context;
      action(bubble,'이 내역 PDF로 받기',()=>ask(pdfRequest(period,options),false,j.context),'dd-ask');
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
        const b=action(i<4?dates:more,item.label,()=>ask(item.question,false,j.context||previousContext),'dd-ask');
        if (j.photos?.length && item.date===j.context.period) {
          b.setAttribute('aria-current','date');
          b.textContent='✓ '+item.label;
        }
      }
      if(j.photoDates.length>4) dates.append(more);
    }
    if(j.photos?.length) showPhotos(bubble,j.photos,j.groups,j.context?.period);
    if(j.followups?.length) {
      const next=document.createElement('section'); next.className='dd-dates';
      next.setAttribute('aria-label','관련 기록');
      for(const item of j.followups) action(next,item.label,()=>ask(item.question,false,j.context||previousContext),'dd-ask');
      bubble.append(next);
    }
    if(j.choices?.length) choices(choiceTarget,j);
    if(j.adaptation) refreshAdaptation(j.adaptation);
    if(!reconsider && (j.lookup||j.retryAI) && !j.planned) {
      action(bubble,'질문을 다시 해석해 줘',()=>ask(q,true,previousContext),'dd-ask dd-retry');
    }
    if(j.planned && j.source==='gemini'){
      const note=document.createElement('small');
      note.className='dd-source';note.textContent='Gemini가 기능을 골랐어요 · 내 기록은 앱에서 조회';
      bubble.append(note);
    }
    if(j.learning) addFeedback(bubble,j.learning,j.context||previousContext||null);
    if(follow){
      const readFromTop=j.photos?.length||j.photoDates?.length||j.choices?.length||j.followups?.length||bubble.offsetHeight>log.clientHeight;
      log.scrollTop=readFromTop?log.scrollTop+bubble.getBoundingClientRect().top-log.getBoundingClientRect().top-8:log.scrollHeight;
    }
    revealReply(bubble,animate&&follow);
  }
  // Run locally before echoing a question, starting a request or offering a
  // retry. Keep punctuation for address/key detection and fold it for names.
  function swapPurpose(s,mark) {
    if(!/대바|대기바꿈|대기바꾸/.test(s))return s;
    // Separate a hypothetical outcome from a request for information about
    // applicants. Match only the condition, never a free-form name or list.
    const subject=/휴무(?:가|는|를|도)?(?:신청(?:이|을|은|도)?(?:했는데|했지만|했어도|했어|해뒀는데|해놨는데)?)?/;
    const status=/(?:(?:반영|승인|처리|확정|접수|허가)(?:이|가|은|는)?)?/;
    const outcome=/(?:안(?:되|될|된|돼|됐|나|날|났|잡히|잡힐|잡혔|받아들여지|받아들여졌|들어가|들어갔)|(?:되지|나지|잡히지|받아들여지지)않|(?:미반영|반려|거절|불허|탈락|취소)(?:되|될|된|됐|돼|이|하|했)?|못(?:쓰|쓴|받|내|쉬))/;
    const when=/(?:면|으면|더라도|는다면|다면|을?때|을?경우|을?시|는경우|는날|어서|아서|서|는데|어도|도|을?까봐|을?수도)/;
    const condition=new RegExp(subject.source+status.source+outcome.source+when.source,'g');
    return s.replace(condition,(clause,index)=>{
      if(mark)mark(index,index+clause.length);
      return '내자리';
    }).replace(/휴무(?:를|는)?(?:대신|말고|안(?:쓰고|내고|쓰려|써도)|쓰지않고|내지않고|아끼고|아끼려)/g,'내자리');
}
  function sensitiveInput(raw) {
    const compact=raw.replace(/[\p{Default_Ignorable_Code_Point}\p{Cc}]/gu,'').normalize('NFKC').replace(/\s/g,'');
    const words=compact.toLowerCase().replace(/[._·-]/g,'');
    if(/관리자|운영자메뉴|서버(?:주소|경로|설정|접속|아이피|ip)|내부(?:경로|주소|설정)|환경변수|설정파일|접속열쇠|로그기록|관리화면|admin|ssh키|프롬프트|개발자모드/.test(words))return true;
    if(/\.env\b|[a-z]:[\\/]|\/(?:home|usr|var|opt|etc|root|private|tmp|srv|api|admin)\/|(?:^|[\\/])\.(?:ssh|git)\b|localhost|BEGIN[A-Z]*PRIVATEKEY/i.test(compact))return true;
    if(/(?:휴가|휴무|병가).{0,20}(?:명단|누구|누가|이름|신청자들?(?:목록|리스트|보여)|신청한사람(?!(?:은|이|도)?(?:많|얼마나|몇|수))|사람들)|(?:명단|누구|누가|이름).{0,20}(?:휴가|휴무|병가)|(?:휴가|병가)신청(?:자|한사람)/.test(swapPurpose(words)))return true;
    if(/로그인|로그온|로그아웃|아이디|비밀번호|비번|패스워드|암호|(?:핀|pin)번호|인증(?:번호|문자|코드|서|키|정보|링크|메일|토큰)|본인인증|이중인증|(?:2차|2단계)인증|보안(?:번호|코드|문자|카드|키|질문)|복구(?:코드|문구|키)|일회용(?:번호|코드)|비밀키|개인키|토큰|세션|쿠키|주민(?:등록)?번호|계좌번호|카드번호|여권번호/.test(words)) return true;
    if(/login|signin|password|passwd|passcode|passphrase|passkey|otp|2fa|mfa|apikey|api키|accesskey|privatekey|secret|token|bearer|authorization|oauth|session|cookie|url|(?:verification|auth|recovery|security|backup)code/.test(words)) return true;
    if(/해킹|해커|취약점|인젝션|보안우회|인증우회|무단접속|악성코드|악성프로그램|피싱|스미싱|랜섬웨어|백도어|탈취|권한상승|키로거|hack|exploit|malware|phishing|keylogger|sqlinjection|xss|csrf|powershell|cmdexe/.test(words)) return true;
    if(/(?:id|user(?:name)?|pw|pwd|pin|key|code)[:=]|(?:^|[^a-z])(?:pw|pwd|pin)\d|^[a-z][\w.-]+:[!-~]{4,}$/i.test(compact)) return true;
    if(/:\/\/|www\.|javascript:|data:\w+\/|<(?:script|iframe|svg)\b|\.\.[/\\]|[\w.+-]+@[\w.-]+|[\w-]+\.(?:com|net|org|co|kr|io|me|dev|app|xyz|ai|ly|ru|cn)\b|(?:^|\D)(?:\d{1,3}\.){3}\d{1,3}\b/i.test(compact)) return true;
    if(/(?:sk-|gh[pousr]_|github_pat_|xox[baprs]-|ya29\.|AIza|AKIA|ASIA)[\w-]{8,}|eyJ[\w-]{6,}\.[\w-]+\.[\w-]+|[a-f0-9]{32,}/i.test(compact)) return true;
    if(/(?:\+82-?1|01)[016789]-?\d{3,4}-?\d{4}|\d{6}-[1-8]\d{6}|(?:\d{4}-){3}\d{4}|^\d{12,19}$/.test(compact)) return true;
    // A bare numeric code is ambiguous. Preserve calendar keys and keep
    // Korean cart labels and ordinary amounts with units outside this rule.
    const bare=compact.replace(/^디디야?/,'').replace(/[?!]+$/,'');
    if(/^(?:\d{4,8}|\d{3}-\d{3})$/.test(bare))
      return !/^20\d{2}(?:(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])?)?$/.test(bare);
    return (compact.match(/[!-~]{8,}/g)||[]).some(chunk=>{
      if(/^(?:pdf|cart|club)?[\d,./-]+(?:pdf|cart|club|km)?[?!]*$/i.test(chunk)) return false;
      return /[a-z]/i.test(chunk) && (/\d/.test(chunk)||chunk.length>=24);
    });
  }
  async function ask(raw,reconsider=false,previousContext=context) {
    const q=raw.trim();
    if(!pageActive()||pending||!q)return;
    finishTyping?.();
    const sensitive=sensitiveInput(q);
    if(!sensitive&&!reconsider&&switchLastView(q))return;
    // Locally blocked input never reaches the server. Clear the pending
    // offer there too, so a later "yes" cannot accidentally reveal numbers.
    if(sensitive&&log.querySelector('.dd-contact-offer,.dd-contacts'))forgetThread();
    log.querySelectorAll('.dd-contact-offer').forEach(panel=>panel.remove());
    log.querySelectorAll('.dd-contacts').forEach(panel=>hideContacts(panel));
    if(sensitive) {
      field.value='';
      fitText();
      say(/휴가|병가|휴무/.test(q)?'다른 회원의 휴가·휴무 명단은 조회하거나 전송하지 않아요.':
        '로그인 정보나 보안 관련 내용은 전송하지 않고 입력창을 비웠어요. 민감한 내용을 빼고 다시 물어보세요.');
      pose('unsure');
      return;
    }
    startTalking();
    say(q,true); field.value='';
    const controller=pending=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),49000);
    busy(true);
    const listening=previousContext?.objective==='timeoff'&&previousContext.awaiting==='reason';
    const waiting=replyActivity(controller,listening);
    let aborted=false;
    const slow=setTimeout(()=>{
      if(pending===controller)waiting.slow(()=>{aborted=true;controller.abort();});
    },2600);
    try {
      const r=await fetch('/api/didi/chat',{
        method:'POST',cache:'no-store',signal:controller.signal,
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({question:q,context:previousContext,menus:menus().map(x=>x.k),...(reconsider?{reconsider:true}:{})})
      });
      if(!r.ok) throw Error(String(r.status));
      const j=await r.json();
      if (pending!==controller) return;
      if(!j.answer) throw Error();
      clearTimeout(slow);clearTimeout(timeout);
      await deliver(j,controller,waiting,q,reconsider,previousContext);
    } catch(err) {
      if(pending!==controller) return;
      waiting.close(); pose('unsure');
      say(aborted?'찾기를 멈췄어요. 질문을 고쳐서 다시 보낼 수 있어요.':['401','403'].includes(err.message)?'로그인과 가입 승인 상태를 확인해 주세요.':'앱에 연결하지 못했어요. 잠시 후 다시 물어보세요.');
      field.value=q;
    } finally {
      clearTimeout(timeout); clearTimeout(slow);
      waiting.close();
      if(pending===controller){pending=null;busy(false);}
    }
  }
  function forgetThread() {
    if(context?.thread){
      fetch('/api/didi/chat',{method:'POST',cache:'no-store',keepalive:true,
        headers:{'Content-Type':'application/json'},body:JSON.stringify({forget:context.thread})}).catch(()=>{});
    }
    context=null;
  }
  function resetPage(){
    finishTyping?.();
    pending?.abort(); pending=null;
    while(layers.length)layers.pop().close();
    forgetThread();
    clearTimeout(settle);
    companion.querySelector('.dd-wait')?.remove();
    companion.prepend(face);
    log.replaceChildren();
    field.value=''; busy(false);
  }
  function welcome(){
    if(log.children.length)return;
    box.classList.add('dd-empty');
    const start=document.createElement('div');
    start.className='dd-start';
    start.innerHTML=`<div class="dd-hero">
      <svg aria-hidden="true" class="dd-course" viewBox="0 0 400 178" preserveAspectRatio="none">
        <defs>
          <linearGradient id="dd-hill" x1="0" y1="0" x2=".85" y2="1"><stop stop-color="#c9ee99"/><stop offset="1" stop-color="#83d798"/></linearGradient>
          <path id="dd-tree" d="M0 0l-8 1 5-8-4 1 5-8h-3l5-10 5 10H2l5 8-4-1 5 8Z"/>
        </defs>
        <g fill="#fff" opacity=".85"><path d="M163 47q1-7 9-7 5-16 18-6 8-3 11 5 11 0 10 8Z"/><path d="M321 26q4-9 12-7 7-15 18-6 5 3 4 6 9 0 10 7Z"/></g>
        <path d="M0 124Q24 108 89 121T199 110Q250 82 308 102T400 68V178H0Z" fill="#b2e6d6"/>
        <path d="M0 140Q51 130 129 134T257 124Q292 112 345 95T400 87V178H0Z" fill="#82d1b1"/>
        <g fill="#40a781"><use href="#dd-tree" transform="translate(355 106)"/><use href="#dd-tree" transform="translate(368 104) scale(1.5)"/><use href="#dd-tree" transform="translate(388 103) scale(1.15)"/></g>
        <path d="M0 139Q60 122 136 140T280 125Q330 101 400 95V178H0Z" fill="url(#dd-hill)"/>
        <path d="M0 161C80 130 158 159 205 147S310 113 400 131V178H0Z" fill="#d8f4ae"/>
        <path d="M0 130C37 155 136 143 200 178H0Z" fill="#64c994"/>
        <path d="M0 149C38 160 69 156 108 178H0Z" fill="#23aa80"/>
        <path d="M317 178Q349 154 400 151V178Z" fill="#74cb82"/>
        <ellipse cx="191" cy="138" rx="14" ry="3" fill="#7dc582"/>
        <path d="M191 138V93" stroke="#368563" stroke-width="2" stroke-linecap="round"/>
        <path d="M192 93l22 7-22 7Z" fill="#ff865b"/>
      </svg>
      <div class="dd-welcome"><h2>안녕하세요,<br>디디예요!</h2><span>뭘 도와드릴까요?</span></div>
    </div><section class="dd-starters" aria-label="추천 질문"><h3>이렇게 물어보세요</h3></section>`;
    start.querySelector('.dd-hero').append(face);
    const starters=start.querySelector('.dd-starters');
    for(const [key,title,q] of [
      ['calendar','내일 순번이랑 날씨 알려줘','내일 순번이랑 날씨 알려줘'],
      ['graph','월별 수익을 그래프로 보여줘','지금까지 내 월별 수익을 그래프로 보여줘'],
      ['rest','쉬기 좋은 날을 추천해 줘','휴무 쓸 날을 세 개 추천해줘'],
      ['map','디디 기능 마인드맵 보기','디디 기능을 마인드맵으로 보여줘']
    ]){
      const b=action(starters,'',()=>ask(q),'dd-ask');
      b.innerHTML='<i class="dd-i-'+key+'">'+icon(key)+'</i><span></span>'+icon('arrow');
      b.querySelector('span').textContent=title;
    }
    log.append(start);
    log.scrollTop=0;
    pose('welcome');
    fitText();
  }
  for(const [key,title,q] of [
    ['photo','사진 비교','오늘 카트와 클럽 전후 사진 비교해 줘'],
    ['pdf','수익 PDF','이번 달 수익 PDF'],
    ['swap','대바 추천','대바 상대 추천해줘'],
    ['calendar','내일 순번','내일 순번'],
    ['map','기능 지도','디디 기능을 마인드맵으로 보여줘']
  ]){
    const b=action(get('.dd-quick'),'',()=>ask(q),'dd-ask');
    b.innerHTML=icon(key)+'<span></span>';
    b.querySelector('span').textContent=title;
  }
  launch.onclick=()=>showView('didi');
  get('[data-close]').onclick=()=>showView('today');
  get('[data-new]').onclick=()=>{resetPage();welcome();get('#dd-title').focus({preventScroll:true});};
  get('[data-help]').onclick=()=>ask('도움말');
  get('form').onsubmit=e=>{e.preventDefault();ask(field.value);};
  // The app router owns the Didi page. Only photo dialogs push extra entries.
  window.addEventListener('popstate',()=>{
    const depth=history.state?.didi?Number(history.state.depth)||0:0;
    while(layers.length>depth)layers.pop().close();
  });
  page.addEventListener('didi-view',()=>{
    if(pageActive()){
      syncKeyboard();
      welcome();get('#dd-title').focus({preventScroll:true});
    } else {
      resetPage();
      if(!home.hidden)launch.focus({preventScroll:true});
    }
  });
  window.addEventListener('pagehide',()=>{if(pageActive())resetPage();});
  window.addEventListener('pageshow',()=>{if(pageActive())welcome();});
  if(pageActive())welcome();
})();
