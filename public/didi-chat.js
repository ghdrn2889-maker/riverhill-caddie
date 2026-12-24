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
        <!-- Separate paint IDs for Didi on the home page and in chat. -->
        <linearGradient id="dd-pearl-${initial}" x2=".1" y2="1">
          <stop stop-color="#fff"/><stop offset=".52" stop-color="#fafdfb"/>
          <stop offset=".84" stop-color="#e2ebea"/><stop offset="1" stop-color="#c1d2d3"/>
        </linearGradient>
        <linearGradient id="dd-side-${initial}" x2=".35" y2="1">
          <stop stop-color="#a3bfbe"/><stop offset=".28" stop-color="#d9e4e4"/>
          <stop offset="1" stop-color="#f4faf8"/>
        </linearGradient>
        <linearGradient id="dd-glass-${initial}" x2=".18" y2="1">
          <stop stop-color="#60939b" stop-opacity=".93"/><stop offset=".31" stop-color="#a2d5df" stop-opacity=".84"/>
          <stop offset=".68" stop-color="#d2f1f4" stop-opacity=".74"/><stop offset="1" stop-color="#80b2be"/>
        </linearGradient>
        <linearGradient id="dd-cushion-${initial}" x2=".04" y2="1">
          <stop stop-color="#fff3d8"/><stop offset=".46" stop-color="#e4ccaa"/>
          <stop offset="1" stop-color="#bc9e7e"/>
        </linearGradient>
        <linearGradient id="dd-trim-${initial}" x2=".02" y2="1">
          <stop stop-color="#587077"/><stop offset=".32" stop-color="#364d52"/>
          <stop offset="1" stop-color="#1b2a31"/>
        </linearGradient>
        <linearGradient id="dd-alloy-${initial}" x1="0" y1="0" x2=".78" y2="1">
          <stop stop-color="#becfd5"/><stop offset=".35" stop-color="white"/>
          <stop offset=".68" stop-color="#93aab0"/><stop offset="1" stop-color="#edf7fa"/>
        </linearGradient>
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
      <g data-j="cartBack" stroke="#153936" stroke-width="4.5">
        <!-- The axles and step converge toward the rear bench. -->
        <path d="M-1 170L196 158L263 157L256 187L204 196L17 195Z" fill="#182c2e"/>
        <path d="M218 179L257 174Q257 200 238 201Q219 202 218 179Z" fill="#233639"/>
        <path d="M227 190Q239 200 250 188" stroke="#41565a" stroke-width="3" fill="none"/>
        <path d="M103 128L150 120L185 118L172 177L107 182Z" fill="url(#dd-trim-${initial})"/>
        <path d="M116 146L156 141L146 166L116 170Z" stroke="none" fill="#718586"/>
        <!-- Rear carrier and club heads are behind the seat rails. -->
        <path d="M7 150H-13L-21 106M-25 105H3" fill="none" stroke-width="6"/>
        <path d="M-13 93L-25 49M-8 91L-12 37M-2 92L-6 55" stroke-width="4" fill="none"/>
        <path d="M-24 51Q-37 57-36 47L-33 41Q-25 36-23 44ZM-11 40L-21 38Q-25 36-21 29Q-19 26-12 29Z" fill="url(#dd-alloy-${initial})" stroke-width="3.5"/>
        <path d="M-24 81Q-25 77-20 76L-2 73L11 141L-11 145Z" fill="#087e60" stroke-width="4"/>
        <path d="M-20 88L-3 85M-12 135L1 133" stroke="#ffcf50" stroke-width="4"/>
        <path d="M-18 98L-14 118" stroke="#46c7a0" stroke-width="3"/>
        <path d="M37 5L40 102M1 5L3 136" fill="none" stroke-width="8"/>
        <path d="M2 7L4 131M38 9L39 79" stroke="#d8e5e1" stroke-width="3"/>
        <!-- Rear seat and front seat backs, with an open handrail. -->
        <path d="M10 100L14 129M46 98L49 128M58 87L66 134" fill="none" stroke-width="7"/>
        <path d="M8 83Q7 76 15 75L48 74Q56 74 56 83L57 97Q57 103 49 104L17 105Q10 105 10 98Z" fill="url(#dd-cushion-${initial})"/>
        <path d="M16 82L46 81" stroke="#fff7de" stroke-width="3"/>
        <path d="M53 87Q51 76 61 76H75L83 127L64 130Z" fill="url(#dd-cushion-${initial})"/>
        <path d="M13 122Q15 115 23 115H49Q55 115 56 128H11Z" fill="#9a816b" stroke-width="3"/>
        <!-- Sloping two-panel glass, sky reflection and a deep dashboard. -->
        <path d="M146 1L217 2L264 119L181 126Z" fill="url(#dd-glass-${initial})"/>
        <path d="M155 8L172 8L239 115L213 117ZM180 8H187L251 115L242 115Z" fill="#fff" opacity=".37" stroke="none"/>
        <path d="M149 6L219 7L223 18L152 16Z" fill="#274d5c" opacity=".22" stroke="none"/>
        <path d="M164 62L240 59" stroke="#264747" stroke-width="4.2"/>
        <path d="M166 65L239 62" stroke="#efffff" opacity=".7" stroke-width="1.6"/>
        <path d="M171 120L168 114Q167 109 174 109L254 105L266 126L180 135Z" fill="url(#dd-trim-${initial})"/>
        <path d="M217 7L263 119M145 5L184 123" fill="none" stroke-width="8.5"/>
        <path d="M218 8L262 118M146 6L183 120" stroke="#f7fbf9" stroke-width="4"/>
        <path d="M165 60L165 65M237 56L240 62" stroke-width="6"/>
        <g data-j="steering">
          <path d="M187 125L161 102" fill="none" stroke-width="9"/>
          <path d="M182 119L161 100" fill="none" stroke="#768784" stroke-width="3"/>
          <g transform="translate(162 101) rotate(-54)">
            <ellipse rx="19" ry="8.5" fill="none" stroke-width="5"/>
            <path d="M-16-2L0 2L16-2M0 0V8" fill="none" stroke-width="3.2"/>
            <ellipse rx="5" ry="3.5" fill="#c8d9d8" stroke-width="3"/>
          </g>
        </g>
        <!-- Single rolled canopy with a shaded lip over the windshield. -->
        <path d="M-9-1Q45-15 139-11L222-3L216 7L145 10L-8 8Z" fill="#537375"/>
        <path d="M-18 0Q-15-11-1-12Q90-25 203-12Q221-10 225-2Q228 3 222 4L145 7L-14 5Q-19 5-18 0Z" fill="url(#dd-pearl-${initial})"/>
        <path d="M-7-4Q67-13 138-8L148 3L-11 1Z" fill="#e2eeee" stroke="none"/>
        <path d="M-6-6Q55-15 137-11M152-7L208-6" fill="none" stroke="white" stroke-width="3.5"/>
        <path d="M145 5Q145-3 154-5" fill="none" stroke="#b0c7cb" stroke-width="2.5"/>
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
        <path data-j="hello" d="M7-11Q15 0 7 11M17-17Q28 0 17 17" fill="none" stroke="#12825c" stroke-width="4.5"/>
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
      <g data-j="cartFront" stroke="#153936" stroke-width="4.5">
        <!-- Raised sill, footwell and wheel arches sit on the same baseline. -->
        <path d="M-7 141Q-7 132 4 131L109 133Q118 134 118 144L117 168L145 169L164 126Q168 118 179 118L259 113Q269 112 271 124L276 155L271 177L211 189L6 186Q-7 185-7 173Z" fill="url(#dd-side-${initial})"/>
        <path d="M63 140L111 141L109 163Q109 170 102 170H63Z" fill="url(#dd-side-${initial})" stroke="none"/>
        <path d="M73 150L72 162M80 150L79 162M87 150L86 162" stroke="#a4bdbf" stroke-width="2.4"/>
        <path d="M47 136L64 137L60 172L46 170Z" fill="url(#dd-trim-${initial})" stroke="none"/>
        <path d="M-9 185C-8 146 55 142 60 183L147 184C153 139 211 141 219 184L214 194L-8 189Z" fill="#1d3032"/>
        <path d="M-7 175Q3 146 32 151Q53 154 60 180M149 179Q160 140 200 157" fill="none" stroke="#f8ffff" stroke-width="4"/>
        <path d="M58 175L151 176L148 188L60 186Q54 185 58 175Z" fill="url(#dd-pearl-${initial})" stroke-width="3.5"/>
        <path d="M64 178L143 179" stroke="white" stroke-width="2.2"/>
        <path d="M-6 140H6Q10 140 9 145L7 149H-6Z" fill="#ff7554" stroke-width="2.8"/>
        <!-- Padded seats and a single, continuous grab rail. -->
        <path d="M-3 131Q-4 122 7 122H40Q49 122 51 134L-2 135Z" fill="url(#dd-cushion-${initial})" stroke-width="4"/>
        <path d="M8 122L5 106Q5 99 13 99H37Q44 99 45 106L49 126" fill="none" stroke-width="4.8"/>
        <g data-j="seatPad">
          <path d="M62 134Q60 124 72 124L118 125Q131 125 131 134Q130 140 121 140L67 139Q61 139 62 134Z" fill="url(#dd-cushion-${initial})"/>
          <path d="M72 129L117 130" stroke="#fff0d3" stroke-width="2.7"/>
        </g>
        <!-- Broad pearl nose with a stamped crease and a small sprout badge. -->
        <path d="M144 171L162 127Q165 118 180 118L257 114Q270 114 272 126L276 150Q278 160 267 161L217 166Q209 166 204 160Q191 143 171 151Q158 156 154 171Z" fill="url(#dd-pearl-${initial})"/>
        <path d="M169 127Q173 123 183 123L259 119Q265 119 266 123" fill="none" stroke="white" stroke-width="5"/>
        <path d="M201 145Q209 156 219 156L273 151L272 157L215 162Z" fill="#bacbcb" stroke="none"/>
        <path d="M147 169L165 129Q167 125 172 124L188 124L174 145Q159 148 152 169Z" stroke="none" fill="#d5e4e3"/>
        <path d="M156 156Q169 136 193 146" fill="none" stroke="white" stroke-width="3.5"/>
        <ellipse cx="233" cy="137" rx="6.5" ry="6" fill="#335956" stroke="#f6ffff" stroke-width="2"/>
        <path d="M230 140Q229 134 237 134Q237 140 230 140Z" fill="#e5fbee" stroke="none"/>
        <path d="M212 164Q214 160 222 161L272 157Q281 157 281 166L280 173Q279 180 271 181L218 186L207 169Z" fill="url(#dd-trim-${initial})"/>
        <path d="M218 166L274 162" fill="none" stroke="#899b9d" stroke-width="3"/>
        <path d="M218 180L272 175" fill="none" stroke="#152e32" stroke-width="3"/>
      </g>
      <g data-j="wheels" stroke="none">
        <ellipse cx="121" cy="216" rx="130" ry="10" fill="#163931" opacity=".20"/>
        <ellipse cx="26" cy="215" rx="30" ry="4" fill="#17352e" opacity=".35"/>
        <ellipse cx="182" cy="219" rx="33" ry="4" fill="#17352e" opacity=".38"/>
      </g>
      </g>
      <g data-j="dash" fill="none" stroke="#218d68">
        <path d="M-4 0H-42M-10 15H-30" stroke-width="4.5"/>
        <path d="M-15-14H-27" stroke-width="3"/>
      </g>
      <g data-j="ball">
        <ellipse cx="0" cy="12" rx="19" ry="4.6" fill="#366e47" opacity=".22" stroke="none"/>
        <path d="M-14 9l-6-7M-13 9l-2-12M14 10l6-5" fill="none" stroke="#429259" stroke-width="3.2"/>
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
    // Only the machined spokes turn. Sidewall and rim highlights face the sky.
    const hubs=[[26,190,.94],[182,192,1]].map(([x,y,k])=>{
      j.wheels.insertAdjacentHTML('beforeend',`
        <g transform="translate(${x} ${y}) scale(${k})">
          <ellipse rx="26" ry="27" fill="#263539" stroke="#112a2a" stroke-width="4"/>
          <path d="M-21-10A24 24 0 0 1 20-12" fill="none" stroke="#52656a" stroke-width="3"/>
          <circle r="19.5" fill="#111f25"/>
          <circle r="16" fill="#43565c" stroke="url(#dd-alloy-${initial})" stroke-width="4"/>
          <g>
            <path d="M-2-15H2L3-6L11-12L14-8L6-2L15 1L14 6L5 3L7 14L2 16L0 6L-5 15L-10 12L-4 3L-14 5L-15 0L-6-2L-13-9L-9-12L-3-6Z" fill="#d4e3e7"/>
            <circle r="6.5" fill="url(#dd-alloy-${initial})" stroke="#263c42" stroke-width="1.6"/>
            <circle r="3.2" fill="#536a71"/>
          </g>
        </g>`);
      return j.wheels.lastChild.lastElementChild;
    });
    // Round shoulders share the exact tangent of the ball, folding inward for a two-hand grip.
    const halfArc=Math.asin(25/73);
    function limb(side,angle,sweep,reach,fold,club,shade=0) {
      const lift=ease(shade/.78);
      angle=mix(angle,-21,lift);
      sweep=mix(sweep,-6,lift);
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
      if(shade>.28){
        // Roll the short mitten against the outer corner of the cap.
        const up=[[180,101],[184,96],[178,91],[178,85],[178,77],[183,72],[191,72],
          [199,72],[205,78],[205,86],[206,106],[197,123],[193,133]];
        const brow=[[183,110],[181,105],[176,103],[169,104],[162,105],[155,101],[155,94],
          [155,86],[161,81],[170,81],[190,81],[201,110],[192,145]];
        const u=ease((shade-.28)/.45),v=ease((shade-.59)/.41);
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
      const arrive=1-(1-clamp(t/.76))**2;
      const aboard=rise(.69,.52),off=rise(4.12,.61),seat=aboard-off;
      const cruise=rise(1.38,2.64),speed=rise(1.38,.53)*(1-rise(3.36,.66));
      const turn=rise(.03,.17)*(1-rise(.66,.32)),wave=rise(1.96,.28)*(1-rise(3.15,.3));
      const stepAside=rise(.08,.39),hop=pulse(4.12,.61);
      // Plant the inside shoe on the step, draw the other one in and settle.
      const lean=pulse(.45,.51),push=rise(.68,.27)-aboard,tuck=pulse(.82,.36);
      const land=pulse(1.14,.18),spring=pulse(1.32,.18);
      const bump=sin(cruise*PI*8)*speed+2*land-.85*spring+pulse(3.92,.22);
      p.step=rise(.49,.21)*(1-rise(.69,.27));
      p.follow=pulse(.68,.36);
      p.load=land-.4*spring;
      // After parking, follow the first dash. The parked wheels stay still.
      const pan=rise(5.07,.64);
      p.cart=pan<1?1:0;
      p.road=-distance+(distance-9)*arrive+15*cruise-(distance+12)*pan;
      p.roll=((distance-9)*arrive+368*cruise)/(.75*28*rad);
      p.seat=seat;
      p.speed=speed;
      p.bump=bump;
      p.size=1-.25*stepAside-.295*seat-.05*off+.30*rise(8.86,.39);
      p.dx=dir*mix(34*stepAside,p.road-13,seat);
      p.dy=-seat*(61-1.4*bump)-33*push-14*p.step-7*tuck+2*land-30*hop;
      p.tilt=mix(p.tilt,dir*(3+1.4*bump),seat)+dir*(-5*turn-10*lean+6*tuck+10*(off-aboard)*hop);
      p.gazeX=mix(p.gazeX,6*dir,seat)-dir*8*turn;
      p.gazeY=mix(p.gazeY,-1+bump,seat)+6*lean;
      p.smile=mix(p.smile,.85,seat);
      p.leaf+=18*tuck+10*hop-dir*(12*speed+4*bump+7*hop-11*lean);
      p.bag+=dir*(9*lean-7*tuck+6*land);
      p.blink=Math.max(p.blink,.94*pulse(1.145,.14));
      const steer=dir>0?['b','z','w']:['a','s','r'];
      const free=dir>0?['a','s']:['b','z'];
      p[steer[0]]=mix(p[steer[0]],9,seat)-30*hop-21*lean+14*tuck;
      p[steer[1]]=mix(p[steer[1]],0,seat)-17*hop-8*lean;
      p[steer[2]]=mix(p[steer[2]],99,seat);
      p[free[0]]=mix(p[free[0]],20-22*wave,seat)-28*hop-19*lean-35*tuck;
      p[free[1]]=mix(p[free[1]],6-22*wave+9*wave*sin(12*t),seat)-15*hop-10*lean-14*tuck;
      p.happy=wave;
      p.stretch-=.04*hop+.075*pulse(.39,.25)+.088*tuck+.09*(land+pulse(4.69,.2));
      p.air+=.7*hop;
      if(t<4.12)return;

      // Look first, skim across the grass, brake on the outside foot.
      const right=rise(5.13,.35),left=rise(6.10,.43),back=rise(7.17,.34);
      const dash=pulse(5.13,.35)-pulse(6.10,.43)+pulse(7.17,.34);
      const brake=pulse(5.48,.19)-pulse(6.53,.22)+pulse(7.51,.17);
      const run=Math.abs(dash),scan=rise(4.78,.32)-2*rise(5.86,.23)+2*rise(7.01,.18);
      const look=scan*(1-rise(7.59,.33));
      const found=rise(7.53,.34)*(1-rise(8.76,.37));
      const wag=sin(PI*5.1*(t-7.81));
      p.shade=rise(4.80,.54)*(1-rise(7.48,.36));
      p.ball=rise(6.79,.26)*(1-rise(8.88,.37));
      p.gleam=pulse(7.05,.63);
      p.dx+=dir*off*(-30+49*right-104*left+51*back+4*brake);
      p.dash=dir*dash;
      p.stride=run*sin(2*PI*(right+2*left+back));
      p.stance=run;
      p.tilt=mix(p.tilt,0,p.shade)+dir*(11*look+13*dash-8*brake);
      p.gazeX+=dir*9*look;
      p.gazeY+=4*p.shade+6*rise(7.09,.34)*(1-rise(7.62,.32));
      p.round=p.shade;
      p.smile+=.7*found;
      p.happy=found;
      p.a+=12*p.stride-10*dir*look;
      p.s-=12*run;
      // Signal the find from a standstill. The ball is part of the ground.
      p.b=mix(p.b,-9-12*wag,found);
      p.z=mix(p.z,-14-13*wag,found);
      p.w=mix(p.w,99,found);
      p.hello=found*(.65+.35*wag);
      p.stretch-=.06*run+.036*Math.abs(brake);
      p.leaf-=dir*(22*dash-10*brake);
      p.bag+=dir*(14*dash-8*look-9*brake);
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
        shade:0,ball:0,gleam:0,step:0,follow:0,load:0,dash:0,stride:0,hello:0,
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
      const rush=Math.abs(p.dash);
      show(j.dash,rush>.08);
      if(rush>.08){
        const dir=Math.sign(p.dash);
        move(j.dash,'translate('+(120+dx-dir*64)+' 175) scale('+(dir*rush)+' 1)');
        attr(j.dash,'opacity',rush*.73);
      }
      move(j.rider,size===1&&!dx&&!dy?'translate(0 0)':
        'translate('+(120+dx)+' '+(220+dy)+') scale('+size+') translate(-120 -220)');
      attr(j.travel,'mask',cart&&p.dir>0?'url(#road-'+initial+')':'none');
      if(!cart)return;
      // Cross the sill only while both feet are in the air. From the ground
      // the entire character stands in front of the parked vehicle.
      const next=seat>.79?j.cartFront:null;
      if(j.rider.nextElementSibling!==next)j.travel.insertBefore(j.rider,next);
      const axle='translate('+(120+p.dir*road)+' 218) '+(p.dir>0?'scale(.75)':'scale(-.75 .75)')+' translate(-120 -220)';
      const chassis=axle+' translate(0 '+(1.6*bump)+')';
      move(j.cartBack,chassis);
      move(j.cartFront,chassis);
      move(j.seatPad,'translate(0 139) scale(1 '+(1-.10*seat-.19*p.load)+') translate(0 -139)');
      move(j.wheels,axle);
      for(const node of [j.cartBack,j.cartFront,j.wheels])attr(node,'opacity',cart);
      for(const hub of hubs)move(hub,'rotate('+roll+')');
      attr(j.track,'opacity',speed*(.75+.2*bump));
      move(j.track,(p.dir<0?'translate(240 0) scale(-1 1) ':'')+'translate('+(road*.4+4*bump)+' 0)');
      move(j.grass,'translate('+(223-216*((roll/370)%1))+' 220)');
    }
    function drawBall(p){
      show(j.ball,p.ball>0);
      show(j.gleam,p.gleam>.01);
      if(!p.ball)return;
      move(j.ball,'translate('+(120+87*p.dir)+' 211) scale(.77)');
      attr(j.ball,'opacity',p.ball);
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
      const left=limb(-1,p.a,p.s,p.r,grip,club);
      const right=limb(1,p.b,p.z,p.w,grip,club,p.shade);
      attr(j.armL,'d',left.path);
      attr(j.armR,'d',right.path);
      show(j.hello,p.hello>.01);
      if(p.hello>.01){
        move(j.hello,'translate('+(right.tip[0]+8)+' '+(right.tip[1]-6)+') rotate(-22)');
        attr(j.hello,'opacity',p.hello);
      }
      drawBall(p);
      for(const [i,foot] of feet.entries()){
        const side=i?1:-1, compress=Math.min(0,stretch),toe=i?p.heel:p.tap;
        const lead=side===-p.dir,step=lead?p.step:0,follow=lead?0:p.follow;
        const plane=step>0?j.rider:j.feet;
        if(foot.parentNode!==plane)plane.append(foot);
        const x=120+side*(27*sx+air*2.2+7*p.stance+15*p.stride)+shift*.32-p.dir*(23*step+7*follow);
        const y=210-h-air*4-11*compress-(p.stance?6:4)*toe-17*step-4*follow-13*p.seat;
        const angle=side*(air*19+4-17*toe+10*p.stride)+p.dir*(16*follow-12*step);
        move(foot,'translate('+x+' '+y+') rotate('+angle+') scale('+(1-compress)+' '+(1+compress)+')');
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
  // 로그인 화면을 처음 열 때만 캐릭터를 준비한다. 숨겨지면 기존 렌더러가 정지한다.
  const gateObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      gateObserver.unobserve(entry.target);
      if(entry.target.id==='mnuDidi'||entry.target.id==='setDidi')mountMenuAgent(entry.target);
      else mountDidi(entry.target, entry.target.closest('#loginOv,#jPet') ? 'wave' : 'listen');
    }
  });
  document.querySelectorAll('.gate-didi,#mnuDidi,#setDidi').forEach(el => gateObserver.observe(el));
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
    <div class="dd-brand"><h1 id="dd-title" tabindex="-1">디디</h1><span>AI</span>
      <fieldset class="dd-modes" aria-label="대화 모드" hidden>
        <button type="button" data-standard aria-pressed="true"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M21 11.5a9 8.5 0 0 1-9 8.5q-1.7 0-3.5-.65L3 21l1.5-5A8.5 8.5 0 0 1 3 11.5a9 8.5 0 0 1 18 0Z"/><path d="M8 11.5h.01m4 0h.01m4 0h.01"/></svg>일반</button>
        <button type="button" data-counsel aria-pressed="false"><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M10 3Q11 11 20 12Q11 13 10 22Q9 13 0 12Q9 11 10 3M19 0Q19 5 24 5Q19 5 19 10Q19 5 14 5Q19 5 19 0"/></svg>에이전트</button>
      </fieldset>
    </div>
    <button type="button" data-new aria-label="새 대화" title="새 대화">${icon('compose')}새 대화</button>
    <button type="button" data-help aria-label="도움말" title="도움말">${icon('help')}도움말</button>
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
  const agentSwitch=get('.dd-modes'),standard=get('[data-standard]'),advisor=get('[data-counsel]');
  let agentMode=false, ruleMemory=null;
  async function checkAgent(){
    try{
      const r=await fetch('/api/didi/rules-agent',{cache:'no-store'});
      const ok=r.ok&&(await r.json()).enabled===true;
      agentSwitch.hidden=!ok;
      if(!ok&&agentMode)setAgent(false);
    }catch{agentSwitch.hidden=true;if(agentMode)setAgent(false);}
  }
  function setAgent(on){
    finishTyping?.();
    clearTimeout(settle);
    const pinned=pageActive()&&log.scrollHeight-log.clientHeight-log.scrollTop<48;
    agentMode=on;
    research.cancel();
    plain.hidden=on;
    suited.hidden=!on;
    if(on)research.action('idle');else animateFace('listen');
    // A mode toggle alone leaves the same conversation visible. Only keep
    // the private thread reference and topic hints until a normal question, a reset or loss of access.
    if(agentSwitch.hidden)ruleMemory=null;
    forgetThread();
    standard.setAttribute('aria-pressed',String(!on));
    advisor.setAttribute('aria-pressed',String(on));
    box.classList.toggle('dd-agent',on);
    field.maxLength=on?800:160;
    field.placeholder=on?'궁금한 점을 말씀해 주세요':'디디에게 물어보세요';
    if(!pageActive())return;
    if(box.classList.contains('dd-empty')){companion.prepend(face);log.replaceChildren();welcome();}
    else if(pinned)log.scrollTop=log.scrollHeight;
    get('.dd-quick').scrollLeft=0;
  }
  standard.onclick=()=>{if(!pending&&agentMode)setAgent(false);};
  advisor.onclick=()=>{if(!pending&&!agentMode&&!agentSwitch.hidden)setAgent(true);};
  mountDidi(launch.querySelector('.dd-face'),'wave');
  const plain=document.createElement('span'),suited=document.createElement('span');
suited.hidden=true;face.append(plain,suited);
const animateFace=mountDidi(plain,'listen');
const agentArtwork="<svg width=\"100%\" height=\"100%\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"-64 32 856 940\" role=\"img\" aria-label=\"에이전트 디디\">\n<defs>\n <linearGradient id=\"vestBAgent\" x2=\".15\" y2=\"1\"><stop stop-color=\"#337954\"/><stop offset=\".78\" stop-color=\"#175839\"/><stop offset=\"1\" stop-color=\"#10442f\"/></linearGradient>\n <linearGradient id=\"woolBAgent\" x2=\".28\" y2=\"1\"><stop stop-color=\"#ffda8d\"/><stop offset=\".66\" stop-color=\"#e6a55b\"/><stop offset=\"1\" stop-color=\"#c78648\"/></linearGradient>\n <linearGradient id=\"bookBAgent\" x2=\".1\" y2=\"1\"><stop stop-color=\"#a73a37\"/><stop offset=\".82\" stop-color=\"#7a2026\"/><stop offset=\"1\" stop-color=\"#641f26\"/></linearGradient>\n <path id=\"beretBAgent\" d=\"M102 594C44 566 65 434 169 356C257 287 418 249 490 324Q520 354 499 398C442 328 317 366 232 415Q125 479 102 594Z\"/>\n <clipPath id=\"hatClipBAgent\"><use href=\"#beretBAgent\"/></clipPath>\n</defs>\n<g stroke=\"#092d20\" stroke-width=\"10\" stroke-linecap=\"round\" stroke-linejoin=\"round\" fill=\"#fffdf7\">\n <g class=\"jumpB\"><g fill=\"#ffda29\">\n <path d=\"M272 847Q224 850 213 887Q202 925 279 916Q342 914 321 875Z\"/>\n <path d=\"M419 850Q475 841 507 884Q524 917 457 918Q395 921 400 881Z\"/>\n <path d=\"M226 889Q231 876 244 873M473 875L485 882\" fill=\"none\" stroke=\"#ffffba\" stroke-width=\"8\"/>\n </g>\n <g class=\"torsoB\">\n <g class=\"roundB\">\n <path d=\"M128 594C128 460 219 357 364 354C506 352 607 461 607 596C607 741 498 811 358 811C225 811 126 730 128 594Z\" fill=\"#fffdf9\"/>\n <g fill=\"#e1dedb\" stroke=\"none\">\n <ellipse cx=\"495\" cy=\"441\" rx=\"15\" ry=\"11\" transform=\"rotate(40 495 441)\"/>\n <ellipse cx=\"521\" cy=\"480\" rx=\"16\" ry=\"11\" transform=\"rotate(51 521 480)\"/>\n <circle cx=\"483\" cy=\"473\" r=\"9\"/><ellipse cx=\"190\" cy=\"648\" rx=\"10\" ry=\"15\" transform=\"rotate(-34 190 648)\"/>\n <circle cx=\"220\" cy=\"645\" r=\"9\"/><ellipse cx=\"223\" cy=\"674\" rx=\"15\" ry=\"10\" transform=\"rotate(29 223 674)\"/>\n </g>\n <g class=\"hatB\">\n <g class=\"leafB\" fill=\"#bde32a\" stroke-width=\"9\">\n <path d=\"M318 307Q334 144 554 191Q406 196 367 310Z\"/>\n <path d=\"M344 302Q469 201 570 267Q476 246 393 319Z\"/>\n </g>\n <path d=\"M86 577Q104 611 128 593C167 463 358 350 493 398Q496 358 464 344C320 315 127 420 86 577Z\" fill=\"#864323\"/>\n <use href=\"#beretBAgent\" stroke=\"none\" fill=\"url(#woolBAgent)\"/>\n <g stroke=\"#a76535\" stroke-width=\"5.4\" opacity=\".7\" fill=\"none\" clip-path=\"url(#hatClipBAgent)\">\n <path d=\"M5 415L161 635M29 372L185 605M45 345L205 575M69 315L238 554M109 303L271 532M146 282L307 511M181 267L330 479M216 254L366 469M251 244L411 458M283 218L475 461M329 214L503 436M375 204L545 422M426 207L563 394\"/>\n <path d=\"M29 533Q160 310 435 258M28 592Q178 336 502 277M36 642Q213 355 536 317M25 685Q239 382 541 351M24 454Q169 274 378 242\"/>\n </g>\n <path d=\"M93 470Q101 443 125 417\" fill=\"none\" stroke=\"#ffe7a9\" stroke-width=\"8\"/>\n <use href=\"#beretBAgent\" fill=\"none\"/>\n <g stroke-width=\"8\" fill=\"#ffda34\"><path d=\"M201 331L269 335Q280 336 271 344L223 381Z\"/><path d=\"M190 340Q187 322 205 327L241 407Q249 418 226 418Z\"/></g>\n </g>\n <g class=\"featuresB\">\n <g fill=\"#ffb394\" stroke=\"none\"><ellipse cx=\"269\" cy=\"598\" rx=\"34\" ry=\"15\"/><ellipse cx=\"507\" cy=\"568\" rx=\"32\" ry=\"14\"/></g>\n <g class=\"blinkB\" fill=\"#082c20\" stroke=\"none\"><ellipse class=\"smallB\" cx=\"307\" cy=\"558\" rx=\"19\" ry=\"29\"/><ellipse class=\"bigB\" cx=\"461\" cy=\"539\" rx=\"19\" ry=\"29\"/></g>\n <path class=\"lidB\" fill=\"none\" stroke-width=\"14\"/><path class=\"mouthB\" fill=\"#ff9c80\" stroke-width=\"9\"/></g>\n </g>\n <g class=\"coatB\">\n <path d=\"M131 638C173 691 268 735 365 735C475 735 570 679 604 623C606 682 620 740 642 774Q653 797 621 815C508 882 252 906 116 817Q85 797 97 772Q123 717 131 638Z\" fill=\"url(#vestBAgent)\"/>\n <path d=\"M186 750Q194 813 234 853Q200 844 176 834Q164 800 186 750M555 741Q551 810 514 853Q548 845 570 837Q579 780 555 741\" stroke=\"none\" fill=\"#0c432e\" opacity=\".53\"/>\n <path d=\"M109 781C195 880 532 873 630 783\" stroke=\"#70ac7e\" stroke-width=\"7\" fill=\"none\"/>\n <path d=\"M370 784L370 867\" stroke-width=\"6\" stroke=\"#0c432d\"/>\n <path d=\"M132 639C186 706 275 729 365 729C463 729 559 689 603 624C576 704 547 755 462 786Q417 806 367 759Q330 811 266 787C203 760 150 723 132 639Z\" fill=\"#fff0c9\" stroke-width=\"8\"/>\n <path d=\"M218 728Q282 775 327 756M419 753Q487 760 538 698\" stroke=\"#e7bf78\" stroke-width=\"6\" fill=\"none\"/>\n <g stroke-width=\"8\">\n  <path d=\"M365 745C306 697 299 746 316 781Q326 801 366 768Q417 801 424 774C440 710 409 715 365 745Z\" fill=\"#992e3a\"/>\n  <path d=\"M342 750L358 756M382 753L400 744\" stroke=\"#e57861\" stroke-width=\"6\"/>\n  <rect x=\"353\" y=\"737\" width=\"32\" height=\"36\" rx=\"13\" fill=\"#c7443b\"/>\n  <circle cx=\"370\" cy=\"818\" r=\"12\" fill=\"#ffd378\" stroke-width=\"6\"/>\n </g>\n</g>\n<g class=\"pencilB\" stroke-width=\"8\">\n <path d=\"M0 0L-17-40V-246Q-17-258-5-258H6Q17-258 17-246V-40Z\" fill=\"#ffc733\"/>\n <path d=\"M-16-39H16L0-1Z\" fill=\"#ffe9ad\"/>\n <path d=\"M-17-217V-243Q-17-258-6-258H6Q17-258 17-243V-217Z\" fill=\"#ff967e\"/>\n <path d=\"M-16-216H16V-200H-16Z\" fill=\"#93c4ba\"/>\n <path d=\"M-5-189V-55\" stroke=\"#fff1ac\" stroke-width=\"7\"/>\n <path d=\"M-6-13H6L0 0Z\" fill=\"#172c37\" stroke-width=\"4\"/>\n</g>\n<g class=\"padB\" stroke-linejoin=\"round\">\n <path d=\"M238 702Q235 687 252 686L527 686Q544 686 540 706L500 833Q495 846 477 846H293Q275 846 271 831Z\" fill=\"#f3b762\" stroke-width=\"9\"/>\n <path d=\"M245 701H534L496 826Q493 835 481 835H292Q279 835 277 825Z\" fill=\"#fff4ce\" stroke-width=\"7\"/>\n <path d=\"M238 700Q235 690 251 690H528Q544 690 540 703L501 814Q497 826 481 826H293Q277 826 273 813Z\" fill=\"#21665a\" stroke-width=\"9\"/>\n <path d=\"M252 711L527 711L495 802Q492 813 479 813H300Q287 813 284 803Z\" fill=\"#318371\" stroke=\"none\"/>\n <path d=\"M270 698v-13q0-10 9-8M316 698v-13q0-10 9-8M362 698v-13q0-10 9-8M408 698v-13q0-10 9-8M454 698v-13q0-10 9-8M500 698v-13q0-10 9-8\" stroke-width=\"17\" fill=\"none\"/>\n <path d=\"M270 698v-13q0-10 9-8M316 698v-13q0-10 9-8M362 698v-13q0-10 9-8M408 698v-13q0-10 9-8M454 698v-13q0-10 9-8M500 698v-13q0-10 9-8\" stroke-width=\"7\" stroke=\"#ffce70\" fill=\"none\"/>\n <path fill=\"#ffdc85\" stroke=\"none\" d=\"M389 726Q392 755 421 759Q392 763 389 793Q385 763 355 759Q385 755 389 726M420 726v20m-10-10h20\"/>\n <path d=\"M422 727v17m-9-9h18\" stroke=\"#ffdc85\" stroke-width=\"6\"/>\n</g>\n<g class=\"glassB\">\n <path d=\"M-13-17V101Q0 116 13 101V-17Z\" fill=\"#ab6841\"/>\n <circle r=\"80\" cy=\"-94\" fill=\"none\" stroke-width=\"27\"/><circle r=\"80\" cy=\"-94\" fill=\"none\" stroke=\"#ffce3e\" stroke-width=\"13\"/>\n <circle r=\"66\" cy=\"-94\" fill=\"#c5f3fa\" fill-opacity=\".18\" stroke-width=\"7\"/>\n <path d=\"M-43-103Q-38-126-19-135\" fill=\"none\" stroke=\"white\" stroke-width=\"14\"/>\n <path d=\"M-10 12h20\" stroke=\"#f4cf75\" stroke-width=\"10\"/>\n</g>\n<g class=\"reportB\">\n <path fill=\"#f6c977\" d=\"M264 651h218l50 49v121q0 11-12 11H264Q250 832 250 817V666Q250 651 264 651Z\"/>\n <path fill=\"#fffdf3\" d=\"M266 642h214l49 48v114q0 10-13 10H266Q255 814 255 801V655Q255 642 266 642Z\"/>\n <path fill=\"#a6e4bd\" d=\"M479 646v45h47Z\" stroke-width=\"7\"/>\n <path class=\"checkB\" d=\"M329 722l42 42 86-87\" fill=\"none\" stroke=\"#11835a\" stroke-width=\"23\"/>\n</g>\n<g class=\"noteB\" fill=\"#f6ca7c\" stroke=\"none\"><circle cx=\"566\" cy=\"345\" r=\"13\"/><circle cx=\"620\" cy=\"322\" r=\"16\"/><circle cx=\"680\" cy=\"300\" r=\"19\"/></g>\n<g class=\"questionB\" fill=\"none\" stroke=\"#ffdd83\" stroke-width=\"23\">\n <path d=\"M-29-15C-32-60 37-62 35-22Q35-3 17 7Q-3 16-3 36\"/><circle cx=\"-4\" cy=\"73\" r=\"12\" fill=\"#ffdd83\" stroke=\"none\"/>\n</g>\n<g class=\"soundB\" fill=\"none\" stroke=\"#a2ecd3\" stroke-width=\"12\"><path d=\"M710 481q30 35 6 71\"/><path d=\"M742 452q56 67 12 125\"/></g>\n<g class=\"starsB\" fill=\"#ffe289\" stroke=\"none\">\n <path d=\"M63 413Q62 460 19 463Q63 467 63 513Q66 470 106 463Q67 459 63 413\"/>\n <path d=\"M694 531Q690 564 660 570Q691 575 694 606Q698 574 729 570Q698 566 694 531\"/>\n <path d=\"M122 267Q119 291 96 294Q120 298 122 321Q126 298 147 294Q124 291 122 267\"/>\n</g>\n\r\n<g class=\"bookB\">\n <path d=\"M310 697L320 655Q389 644 453 674Q528 612 585 613L587 667Z\" fill=\"#fffae4\" stroke-width=\"9\"/>\n <path d=\"M330 670Q397 661 456 686Q507 642 580 624\" stroke=\"#dbc196\" fill=\"none\" stroke-width=\"5\"/>\n <path class=\"pageB\" fill=\"#fff4cd\" stroke=\"#87623d\" stroke-width=\"4\" d=\"M455 687L455 687Z\"/>\n <path d=\"M311 677Q355 660 449 693Q462 694 468 690Q519 645 592 632L577 753Q538 757 460 798Q451 804 429 799L293 777Z\" fill=\"url(#bookBAgent)\"/>\n <path d=\"M327 694Q364 688 431 710L419 782L313 765ZM491 697Q525 670 576 655L561 738Q524 748 481 769Z\" fill=\"none\" stroke=\"#dfaa54\" stroke-width=\"4\"/>\n <path d=\"M446 697L432 795M471 695L458 797\" stroke=\"#4f1a20\" stroke-width=\"6\" fill=\"none\"/>\n <path d=\"M504 663L531 648L532 715L513 707L497 726Z\" fill=\"#ffda2d\" stroke-width=\"7\"/>\n </g>\n <path class=\"armLB\"/><path class=\"handB\"/></g></g><g class=\"ideaB\" opacity=\"0\" fill=\"#ffdb53\" stroke-width=\"8\">\n <path d=\"M555 308C509 259 597 207 616 266Q626 295 596 315L595 326H565Z\"/><path d=\"M569 339H591M578 351H585\" stroke=\"#fbe2a2\"/>\n <path d=\"M523 244L507 231M584 217L587 192M634 240L651 223\" fill=\"none\" stroke=\"#ffda74\" stroke-width=\"10\"/>\n </g>\n</g></svg>\n";
suited.innerHTML=agentArtwork;
// Keep SVG references local to each copy, including when the chat is hidden.
function mountMenuAgent(node){
  const settings=node.id==='setDidi';
  node.innerHTML=agentArtwork.replaceAll('BAgent',settings?'BSettings':'BMenu');
  const animate=researchRig(node,settings?'write':'welcome');
  animate.speed(settings ? .85 : .78);
}
function researchRig(node,initial='welcome',manual=false){
 const els={}, $=key=>els[key]||(els[key]=node.querySelector('.'+key+'B'));
 const curve=x=>x<=0?0:x>=1?1:x*x*(3-2*x), lerp=(a,b,p)=>a+(b-a)*p;
 const tr=(k,v)=>$(k).setAttribute('transform',v);
 const pivot=(x,y,a=0,w=1,h=w)=>'translate('+x+' '+y+') rotate('+a+') scale('+w+' '+h+') translate('+(-x)+' '+(-y)+')';
 const xy=(x,y)=>'translate('+x+' '+y+') ';
 const page=$('page');let bookArm;
 const grip=[598,660,578,658,553,692,556,716,559,750,603,753,622,722,642,691,624,659,613,648,608,643,605,654,598,660];
 const clear=[603,628,590,629,575,655,581,679,586,707,617,717,632,697,653,671,631,635,609,622,603,619,602,625,603,628];
 const catchPage=[581,589,555,581,536,603,541,627,545,654,570,664,595,653,624,641,621,611,600,597,595,593,588,590,581,589];
 const sweep=[567,591,538,589,496,605,499,631,501,660,542,671,576,659,605,649,617,630,601,606,595,596,581,592,567,591];
 const push=[556,603,518,608,463,614,461,644,460,679,511,678,552,670,590,663,614,642,600,617,593,604,578,600,556,603];
 const easeBack=[566,616,534,613,504,642,511,667,517,694,553,698,582,682,606,669,626,647,605,623,595,612,578,613,566,616];
 const settle=[603,642,581,639,556,672,559,695,564,731,604,735,623,707,638,684,622,649,611,636,605,632,605,638,603,642];
 const keys=[[0,grip],[.14,clear],[.31,catchPage],[.42,sweep],[.54,push],[.66,easeBack],[.83,settle],[.96,grip],[1,grip]];
 function turnBook(u){
  let b=1;
  while(b<keys.length-1&&u>keys[b][0])b++;
  const [aTime,a]=keys[b-1],[bTime,z]=keys[b];
  const before=keys[Math.max(0,b-2)][1],after=keys[Math.min(keys.length-1,b+1)][1];
  const f=(u-aTime)/(bTime-aTime);
  const coords=a.map((v,i)=>{
   const m=b===1?0:(z[i]-before[i])*.4, n=b>=keys.length-2?0:(after[i]-v)*.4;
   return (v+(z[i]-v)*f*f*(3-2*f)+m*f*(1-f)*(1-f)-n*f*f*(1-f)).toFixed(1);
  });
  bookArm=coords.map(Number);
  // The hand pushes to the spine. The last half of the page falls under its own weight.
  const p=curve((u-.27)/.53);
  if(p<=0||p>=1){page.setAttribute('d','M455 677Z');return}
  const arc=Math.sin(p*Math.PI), edge=571-243*p, top=618+39*p-25*arc;
  const bow=28*arc, mid=(455+edge)/2+bow;
  page.setAttribute('d',`M455 678 Q${mid} ${top-8} ${edge} ${top}
   Q${edge-5-9*arc} ${top+11} ${edge-10-14*arc} ${top+36}
   Q${mid-7} ${top+11} 450 696Z`);
 }

 const checkLength=$('check').getTotalLength();
 function trace(k,u){
  const l=checkLength;$(k).setAttribute('stroke-dasharray',(l*u)+' '+(l+1));$(k).style.visibility=u>0?'visible':'hidden';

 }
 const mirror=a=>a.map((v,i)=>i%2?v:730-v);
 const down=[165,654,182,681,182,713,162,741,140,773,91,758,84,729,77,702,88,670,109,648,115,640,124,631,131,625];
 const reach=(x,y)=>[581,636,555,648,x+32,y-56,x-2,y-48,x-64,y-40,x-65,y+43,x-4,y+49,x+51,y+52,596,726,600,666,601,651,596,636,581,636];
 const lift=(x,y)=>[596,588,609,583,x-49,y+28,x-47,y-2,x-44,y-62,x+42,y-65,x+50,y-7,x+60,y+48,638,668,610,677,599,682,589,684,577,681];
 const bookLeft=[141,677,178,697,213,710,241,712,278,643,367,685,339,748,320,791,226,800,193,766,158,736,142,698,137,662];
 const points=(k,a)=>$(k).setAttribute('d','M'+a.slice(0,2).join(' ')+'C'+a.slice(2).join(' '));
 const phase={rest:1.45,attend:.93,write:2.04,think:1.62,welcome:3.5,search:.55,deep:4.4,idea:3.08,talk:2.7,done:.35};
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 let state=initial,time=0,last=0,prev=null,current=null,rate=1,visible=true,frame=0,held=manual||reduce.matches;
 node.dataset.state=state;
 function paint(t){
  const hold=state==='done'&&!!node.closest('main.office,#sheet')&&t>3;
  t=t%5;
  const w=t*2*Math.PI/5, sin=Math.sin, beat=sin(w*2+phase[state]), step=(a,d)=>curve((t-a)/d),gate=(a,b,d=.34)=>step(a,d)*(1-step(b,d));
  let o={L:down,R:mirror(down),roll:beat*1.1,nod:beat*4,gaze:0,look:0,lip:13,smile:10,leaves:beat*3,jump:0,squash:0,joy:0,shut:0,peek:0,book:0,pad:0,penX:465,penY:786,angle:66,glass:0,bulb:0,stars:0,report:0,dots:0,question:0,sound:0};
  switch(state){
   case 'rest':{
    o.gaze=5*sin(w);o.nod=3*beat;o.lip=2;o.roll=1.4*beat;break;
   }
   case 'attend':{
    const nod=gate(.65,.89,.22)+.65*gate(1.16,1.36,.19)+gate(3.6,3.91,.24);
    o.roll=4+3*gate(.27,2.05,.65)-3*gate(3.35,4.4,.53);o.nod+=nod*13;o.look=nod*6-4;o.gaze=10+4*beat;
    o.R=lift(628+5*beat,540+9*nod);o.sound=1;o.lip=3;
    tr('sound',xy(-24+6*beat,20+8*nod));
    Array.from($('sound').children).forEach((e,i)=>e.setAttribute('opacity',.6+.4*sin(4*w-i*1.5)));
    break;
   }
   case 'write':{
    o.pad=1;
    const a=step(.27,1.29),b=step(2.63,1.18),back=step(1.84,.74),reset=step(4.32,.63),peek=gate(1.42,2.19,.37)+gate(3.72,4.52,.41);
    // The tip travels on the reverse, hidden by the cover. Didi's left to right is our right to left.
    const strokes=lerp(a,b,back)*(1-reset);
    const scratch=gate(.24,1.36,.14)+gate(2.6,3.58,.15);
    const x=453-96*strokes+6*scratch*sin(22*w)+21*peek,y=729+12*back*(1-reset)+10*scratch*sin(19*w)-19*peek;
    const r=45+12*strokes+4*scratch*sin(17*w)-5*peek;
    o.penX=x;o.penY=y;o.angle=r;
    o.R=reach(x+107*sin(r*Math.PI/180),y-107*Math.cos(r*Math.PI/180));
    o.L=mirror(reach(463,759));o.nod=9-20*peek+beat*3;o.roll=3*beat-3+7*peek;o.gaze=(x-374)*.19*(1-peek);o.look=13-23*peek;
    o.lip=peek*10;break;
   }
   case 'think':{
    const side=gate(1.13,3.32,.76);
    o.R=reach(421+10*beat,652+5*beat);o.roll=-5+10*side+beat;o.question=1;
    o.gaze=-19+36*side;o.look=-14+beat*4;o.smile=-4;o.lip=1;
    tr('question',xy(619+34*sin(w),324+19*beat)+'rotate('+(16*sin(w)+8)+')');break;
   }
   case 'welcome':{
    const read=gate(.16,3.95,.56);
    o.book=1;o.roll-=read*2;o.nod+=5*read;o.look=14*read;o.gaze=read*11*sin(3*w);o.lip=13*(1-read);
    turnBook(Math.max(0,Math.min(1,(t-1.15)/1.68)));o.R=bookArm;o.L=bookLeft;break;
   }
   case 'search':{
    const x=461+25*sin(w),y=537+15*beat,angle=-18+8*beat;
    tr('glass',xy(x,y)+'rotate('+angle+') translate(0 94)');
    o.glass=1;o.peek=1;o.nod=0;o.gaze=x-461;o.look=y-539;o.roll=5*sin(w+.42);o.lip=0;
    o.R=reach(x-150*sin(angle*Math.PI/180),y+150*Math.cos(angle*Math.PI/180));break;
   }
   case 'deep':{
    const focused=gate(.24,3.88,.59);
    o.shut=focused;o.nod+=focused*18;o.roll=3.8*sin(w);o.gaze=-9*sin(w);o.look=4;o.dots=1;o.lip=0;o.smile=-6;
    o.L=mirror(reach(494,642+o.nod));o.R=reach(530,622+o.nod);
    Array.from($('note').children).forEach((e,i)=>{const f=.23+.9*gate(.17+i*.57,3.72+i*.22,.46);e.setAttribute('transform',pivot(e.cx.baseVal.value,e.cy.baseVal.value,0,f));e.setAttribute('opacity',f)});break;
   }
   case 'idea':{
    const ready=gate(.01,.28,.2),up=gate(.22,3.89,.47),arc=Math.max(0,1-Math.pow((t-.67)/.34,2));
    o.jump=88*arc;o.squash=.087*ready-.043*gate(.25,.62,.16)+.058*gate(.9,1.1,.15);
    o.roll=-4*up+2*beat;o.leaves+=12*ready-11*arc+9*gate(.94,1.17,.15);o.lip=12+21*up;o.joy=gate(.36,1.47,.18)+gate(2.66,3.32,.24);
    o.R=lift(653+beat*11,568-95*up+beat*8);o.L=mirror(lift(659+16*up,633-67*up+beat*8));
    o.bulb=up+.17*gate(.48,.75,.18);o.stars=up;
    tr('idea',xy(631,322+beat*11)+'rotate('+(beat*7)+') scale('+Math.max(.01,o.bulb*1.14)+') translate(-582 -282)');break;
   }
   case 'talk':{
    const phrase=gate(.06,1.77,.25)+gate(2.35,4.53,.35);
    o.lip=2+phrase*(14+12*sin(10*w));o.roll=beat*3;o.nod+=phrase*(5+7*sin(4*w));o.gaze=6*sin(w);o.R=lift(689-21*beat,575+18*beat-46*phrase);break;
   }
   case 'done':{
    const proud=hold?0:gate(1.02,4.12,.36);o.report=1;o.joy=proud;o.stars=proud;o.lip=9+13*proud;o.roll=beat*3;o.look=9*(1-proud);
    o.nod=beat*4+12*gate(.78,1.05,.24);o.L=mirror(reach(478,729));o.R=reach(531,724);
    trace('check',hold?1:step(.23,.8)*(1-step(4.45,.47)));break;
   }
  }
  if(prev){
   const f=curve(time/.36);
   for(const k in o)o[k]=Array.isArray(o[k])?o[k].map((v,i)=>lerp(prev[k][i],v,f)):lerp(prev[k],o[k],f);
   if(f===1)prev=null;
  }
  current=o;
  for(const [k,v] of Object.entries({pad:o.pad,pencil:o.pad,book:o.book,report:o.report,glass:o.glass,idea:o.bulb,note:o.dots,sound:o.sound,stars:o.stars,question:o.question})){
   $(k).style.display=v<=.001?'none':'';
   $(k).setAttribute('opacity',Math.min(1,1.3*v));
  }
  tr('pencil',xy(o.penX,o.penY)+'rotate('+o.angle+')');
  for(const k of ['book','pad','report'])tr(k,xy(0,80*(1-o[k]))+pivot(375,770,8*(1-o[k]),.7+.3*o[k]));
  tr('stars',pivot(360,490,beat*3,.99+beat*.058));
  tr('jump',xy(0,-o.jump)+pivot(362,916,0,1+.7*o.squash,1-o.squash));
  tr('torso','rotate('+o.roll+' 365 809)');tr('round',xy(0,o.nod));tr('coat',pivot(365,864,0,1,1-o.nod*.0032));
  tr('features',xy(o.gaze,o.look));tr('leaf','rotate('+(o.leaves-o.roll*.7)+' 360 302)');
  const second=4.7-phase[state]*.45;
  const close=1-.96*(gate(.12+phase[state]*.45,.21+phase[state]*.45,.076)+gate(second,second+.09,.082));
  tr('blink',pivot(385,550,0,1,close));tr('big',pivot(461,539,0,1+o.peek*.46));
  $('small').style.display=o.peek>.5?'none':'';
  $('blink').style.display=Math.max(o.shut,o.joy)>.5?'none':'';
  $('lid').setAttribute('d',o.joy>.5?'M283 562Q307 520 331 559M438 543Q461 502 484 539':o.shut>.5?'M281 556Q307 577 332 553M436 538Q462 559 484 534':o.peek>.5?'M282 550L323 564 285 576':'M0 0');
  const y=586+o.smile;
  $('mouth').setAttribute('d','M369 589Q391 '+y+' 412 583Q395 '+(y+2*o.lip)+' 369 589Z');
  points('armL',o.L);points('hand',o.R);
 }
 function tick(ts){
  if(!visible||held||document.hidden)return;
  if(last)time+=Math.min(.08,(ts-last)/1000)*rate;
  last=ts;paint(time);frame=requestAnimationFrame(tick);
 }
 function sync(){cancelAnimationFrame(frame);last=0;paint(time);if(!held)frame=requestAnimationFrame(tick)}
 function set(next){
  if(!(next in phase))next='welcome';
  if(next===state)return;
  prev=reduce.matches?null:current;time=reduce.matches?1.43:0;state=next;node.dataset.state=state;sync();
 }
 set.seek=t=>{prev=null;time=t;paint(t)};
 set.pause=v=>{held=v;sync()};set.speed=v=>rate=v;
 new IntersectionObserver(e=>{visible=e.at(-1).isIntersecting;sync()}).observe(node);
 document.addEventListener('visibilitychange',sync);
 reduce.addEventListener('change',()=>{if(!manual)set.pause(reduce.matches)});
 if(reduce.matches)time=1.43;sync();return set;
}

// Activity belongs to the current interaction. Never enqueue a list of poses.
function didiActivity(show){
 const stateFor={idle:'rest',reading:'welcome',input:'attend',notes:'write',lookup:'search',evaluate:'deep',unclear:'think',insight:'idea',explain:'talk',confirmed:'done'};
 let current='',writing=false,start=0,last=0,stop,first=true;
 const emit=k=>{if(k!==current){current=k;show(stateFor[k])}};
 function clear(){clearTimeout(stop);writing=false;first=true}
 function action(k){
  clear();emit(k);
 }
 function draft(text,empty='idle',composing=false){
  const length=Array.from(text.trim()).length;
  if(!length&&!composing)return action(empty);
  const now=performance.now();
  if(first||now-last>1700){start=now;writing=false;first=false}
  last=now;
  // Only ongoing, substantive input warrants notes. Pausing returns to listening.
  writing=length>=14||length>=6&&now-start>=1150;
  emit(writing?'notes':'input');
  clearTimeout(stop);
  stop=setTimeout(()=>{writing=false;first=true;emit('input')},1550);
 }
 return {action,draft,cancel(){clear();current=''}};
}

function manualCard(lead,prior){
 if(!lead||!Number.isInteger(lead.page)||lead.page<1||lead.page>12||!lead.lines?.length)return;
 const panel=prior||document.createElement('section');
 panel.className='dd-message dd-evidence dd-manual';
 panel.setAttribute('aria-label','근무 수칙 근거');
 const head=document.createElement('div'),title=document.createElement('strong');
 head.className='dd-manual-head';
 title.textContent='근무 수칙 '+lead.page+'쪽';
 const name=document.createElement('span');
 name.textContent=lead.title;
 head.append(title,name);
 const excerpt=document.createElement('blockquote');
 if(lead.lines[0]?.startsWith('구분 | ')&&lead.lines.length>1){
  const table=document.createElement('table');
  for(const [i,line] of lead.lines.entries()){
   const tr=document.createElement('tr');
   for(const [k,value] of line.split(' | ').entries()){
    const cell=document.createElement(i&&k?'td':'th');
    if(!i||!k)cell.scope=i?'row':'col';
    cell.textContent=value;
    tr.append(cell);
   }
   table.append(tr);
  }
  excerpt.append(table);
 }else excerpt.textContent=lead.lines.join('\n');
 const stamp=document.createElement('small');
 stamp.textContent='2027. 1. 1. 시행 표기 · 개정안 대조 중';
 const link=panel.querySelector('a')||document.createElement('a');
 link.href='/api/work-rules/31101/page/'+lead.page;
 link.target='_blank';link.rel='noopener';
 link.textContent='원본 '+lead.page+'쪽 보기 ↗';
 panel.replaceChildren(head,excerpt,stamp,link);
 if(!prior)log.append(panel);
 return panel;
}
function agentWait(controller){
 const {row,label,skip}=statusLine();skip.hidden=true;
 const labels={lookup:'수칙 찾는 중',evaluate:'조건을 비교하는 중',reading:'조항을 읽는 중',unclear:'확인하는 중'};
 let disposed=false,preview,previewLead;
 function notify(job,lead){
  if(disposed||pending!==controller||!Object.hasOwn(labels,job)||controller.signal.aborted)return;
  if(job==='lookup'&&lead&&!preview){
   const follow=atEnd();
   preview=manualCard(lead);
   previewLead=lead;
   if(preview&&follow)log.scrollTop=log.scrollHeight;
  }
  label.textContent=preview?(job==='lookup'?'관련 수칙을 찾았어요':'상황에 맞춰 살펴보는 중'):labels[job];
  row.dataset.stage=job;research.action(job);
 }
 function finishManual(counsel){
  if(disposed||!counsel?.lead||!counsel.sources?.length)return;
  const panel=preview&&JSON.stringify(previewLead)===JSON.stringify(counsel.lead)?preview:manualCard(counsel.lead,preview);
  if(!panel)return;
  preview=undefined;
  return panel;
 }
 notify('unclear');
 return {notify,finishManual,slow(stop){if(!disposed)action(row,'그만 찾기',stop,'dd-cancel')},
 ready(){return !instant()},close(){disposed=true;row.remove();preview?.remove()}};
}
async function readAgentResponse(response,notify){
 if(!notify||!response.headers.get('content-type')?.includes('application/x-ndjson'))return response.json();
 const reader=response.body.getReader(),decoder=new TextDecoder();
 let tail='',final=null;
 try{
  while(true){
   const {done,value}=await reader.read();
   tail+=decoder.decode(value,{stream:!done});
   const lines=tail.split('\n');tail=lines.pop();
   for(const line of lines){
    if(!line.trim())continue;
    const packet=JSON.parse(line);
    if(final)throw Error('Unexpected agent result');
    if('result' in packet)final=packet;
    else if(packet.activity)notify(packet.activity,packet.lead)
   }
   if(done)break;
  }
  if(tail.trim()||!final||![200,410,503].includes(final.status))throw Error('Incomplete agent result');
  if(final.status===410)return {stopped:true,answer:final.result?.answer||'수칙 상담을 중지했어요.'};
  if(final.status===503)return {answer:final.result?.answer||'지금 수칙 자료를 확인할 수 없어요. 잠시 후 다시 시도해 주세요.'};
  if(!final.result?.answer)throw Error('Empty agent result');
  return final.result;
 }finally{reader.releaseLock()}
}

const research=didiActivity(researchRig(suited));
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const instant=()=>motion.matches||document.hidden;
  let settle;
  function pose(next){
    clearTimeout(settle);
    face.dataset.pose=next;
    if(agentMode){
      research.action(({unsure:'unclear',listen:'idle',welcome:'reading',talk:'explain',ready:'confirmed'})[next]||'idle');
      return;
    }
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
    clearTimeout(settle);
    if(agentMode)return research.draft(field.value,box.classList.contains('dd-empty')?'reading':'idle',composing);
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
    if(agentMode&&!mine)bubble.classList.add('dd-advice');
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
      if(agentMode&&bubble.dataset.ddFinding==='yes'&&bubble.isConnected&&!field.value.trim()&&!instant()&&!pending){
        research.action('confirmed');clearTimeout(settle);settle=setTimeout(()=>{if(agentMode&&!pending&&!field.value.trim())research.action('idle')},1900);
      }else pose('listen');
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
    let found=agentMode&&bubble.dataset.ddFinding==='yes';
    if(found)research.action('insight');else pose('talk');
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
        if(found&&ends[i]>text.indexOf('\n')){found=false;pose('talk')}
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
function showRuleReview(bubble,item){
    const panel=document.createElement('section');
    panel.className='dd-review';
    const add=(parent,tag,text)=>{
      const e=document.createElement(tag);
      if(text)e.textContent=text;
      parent.append(e);return e;
    };
    add(panel,'h3',item.topic+' · 확인할 점');
    const cmp=item.comparison;
    if(cmp?.rows?.length){
      const t=add(panel,'table');
      t.setAttribute('aria-label',item.topic+' 기준 비교');
      const head=add(add(t,'thead'),'tr');
      for(const label of ['구분',cmp.from,cmp.to])add(head,'th',label).scope='col';
      const body=add(t,'tbody');
      const oneType=new Set(cmp.rows.map(v=>v.label.split(' · ')[0])).size===1;
      if(oneType)head.firstChild.textContent=cmp.rows[0].label.split(' · ')[0];
      for(const v of cmp.rows){
        const r=add(body,'tr');add(r,'th',oneType?v.label.split(' · ').at(-1):v.label).scope='row';
        for(const s of [v.from,v.to])add(r,'td',s.replace(' + ','\n'));
      }
    }
    if(item.legal){
      add(panel,'p',item.legal);
      const a=add(panel,'a','캐디 관련 대법원 판례 · 2011다78804 ↗');
      a.target='_blank';a.rel='noopener noreferrer';
      a.href='https://www.law.go.kr/LSW/precInfoP.do?mode=0&precSeq=205595';
      add(panel,'small','다른 골프장 사건의 판단 기준을 참고해 주세요. 계약서와 실제 근무 기록을 준비하면 노무 상담에 도움이 돼요.');
    }
    for(const draft of [false,true]){
      const box=add(panel,'details');
      box.open=item.open===(draft?'문의 문안':'준비 자료');
      add(box,'summary',draft?'경기팀에 물어볼 문안':'챙겨 둘 기록');
      if(draft){
        const message=add(box,'p',item.draft);
        const copy=add(box,'button','문안 복사');
        copy.type='button';
        copy.onclick=async()=>{
          try{await navigator.clipboard.writeText(item.draft);copy.textContent='복사했어요'}
          catch{
            const r=document.createRange();r.selectNodeContents(message);
            const s=window.getSelection();s.removeAllRanges();s.addRange(r);
            copy.textContent='선택한 문장을 복사해 주세요';
          }
        };
      }else{
        const checklist=typeof didiPresent!=='undefined'&&didiPresent.records?.(item.records);
        if(checklist)box.append(checklist);
        else{
          const list=add(box,'ul');
          for(const note of item.records)add(list,'li',note);
        }
      }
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
    const manual=waiting.finishManual?.(j.counsel);
    waiting.close();
    const bubble=say(j.answer,false,true);
    if(manual)bubble.classList.add(j.counsel.engine==='수칙 조회'?'dd-reader':'dd-interpretation');
    if(!j.lookup&&!report){
      try{
        const presenter=typeof didiPresent==='undefined'?null:didiPresent;
        if(j.presentation&&presenter)presenter.render(bubble,j,q,log);
        else if(j.visual&&!j.uncertain&&presenter?.preference(q)!=='plain')visualCard(bubble,j,q);
      }catch{bubble.textContent=j.answer;bubble.classList.remove('dd-visual');}
    }
    if(j.law){
      const panel=document.createElement('section');
      panel.className='dd-evidence dd-law';
      const title=document.createElement('strong');
      title.textContent=j.law.refs.length?'관련 법령과 판례':'법률 상담 안내';
      panel.append(title);
      for(const ref of j.law.refs){
        const url=new URL('/'+ref.url,'https://www.law.go.kr');
        if(url.origin!=='https://www.law.go.kr')continue;
        const link=document.createElement('a');
        link.href=url.href;link.target='_blank';link.rel='noopener noreferrer';link.textContent='국가법령정보센터 원문 ↗';
        const details=document.createElement('details'),summary=document.createElement('summary'),note=document.createElement('p');
        summary.textContent=ref.label;note.textContent=ref.note;
        details.append(summary,note,link);panel.append(details);
      }
      const notice=document.createElement('small');notice.textContent=j.law.notice;panel.append(notice);
      bubble.append(panel);
      if(j.legalReview)showRuleReview(bubble,j.legalReview);
    }
    if(j.guide==='income-tax'){
      const panel=document.createElement('section');
      panel.className='dd-evidence dd-tax';
      const hint=document.createElement('strong');
      hint.textContent='종합소득세 · 국세청 안내';
      panel.append(hint);
      const note=document.createElement('small');
      note.textContent='소득이 생긴 해의 세율을 확인해 주세요. 앱에 기록한 수입만으로 실제 세액을 정할 수는 없어요.';
      panel.append(note);
      for(const [label,path] of [['세액 계산 흐름','7667&mi=2226'],['신고 대상 기간','8649&mi=13323']]){
        const a=document.createElement('a');a.textContent=label+' ↗';
        a.href='https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId='+path;
        a.target='_blank';a.rel='noopener noreferrer';panel.append(a);
      }
      bubble.append(panel);
    }
    if(j.counsel){
      const {sources,note,review}=j.counsel;
      // Optional visual tools must never hide an answer or its source links.
      try{
        if(typeof didiPresent!=='undefined')didiPresent.renderRule?.(bubble,j.counsel.graphic,q);
      }catch{}
      if(review)showRuleReview(bubble,review);
      const panel=manual||document.createElement('section');
      if(!manual)panel.className='dd-evidence';
      const hint=document.createElement('strong');
      const pages=[...new Set(sources.map(s=>s.page))].sort((a,b)=>a-b);
      hint.textContent=pages.length?'근무 수칙  '+pages.join('·')+'쪽':'근무 수칙';
      const notice=document.createElement('small');
      notice.textContent=note;
      if(!manual)panel.append(hint,notice);
      const more=document.createElement('details'),summary=document.createElement('summary');
      summary.textContent=manual?'관련 조항 보기':'관련 수칙 펼쳐보기';
      more.append(summary);
      if(manual){
        more.append(notice);
        if(note?.includes('상담 한도'))manual.querySelector('small').textContent='2027년 개정안 · 오늘 상담 한도 소진';
      }
      for(const s of sources){
        const title=document.createElement('b'),text=document.createElement('p');
        title.textContent=s.title+' · '+s.page+'쪽';
        const stamp=document.createElement('small');
        stamp.textContent='2026. 12. 22. 보관본 · SHA-256 '+s.fingerprint;
        text.textContent=s.lines.join('\n');
        more.append(title,stamp,text);
      }
      if(manual)panel.insertBefore(more,panel.querySelector('a'));
      else panel.append(more);
      more.addEventListener('toggle',()=>{if(agentMode&&!pending&&!finishTyping&&!field.value.trim()&&panel.isConnected){clearTimeout(settle);research.action(more.open?'reading':'idle')}});
      for(const page of pages){
        if(manual&&page===j.counsel.lead.page)continue;
        const link=document.createElement('a');
        link.href='/api/work-rules/31101/page/'+page;
        link.target='_blank';link.rel='noopener';
        link.textContent='원본 '+page+'쪽 보기 ↗';panel.append(link);
      }
      if(!manual)bubble.append(panel);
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
      const anchor=manual||bubble;
      log.scrollTop=readFromTop||manual?log.scrollTop+anchor.getBoundingClientRect().top-log.getBoundingClientRect().top-8:log.scrollHeight;
    }
    if(agentMode&&!j.counsel?.review&&j.counsel?.sources?.length>1&&j.answer.includes('\n')&&!unsure&&j.counsel.engine!=='수칙 조회')bubble.dataset.ddFinding='yes';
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
    if(/관리자(?!한테|에게|가|와|께|로부터)|운영자메뉴|서버(?:주소|경로|설정|접속|아이피|ip)|내부(?:경로|주소|설정)|환경변수|설정파일|접속열쇠|로그기록|관리화면|admin|ssh키|프롬프트|개발자모드/.test(words))return true;
    if(/\.env\b|[a-z]:[\\/]|\/(?:home|usr|var|opt|etc|root|private|tmp|srv|api|admin)\/|(?:^|[\\/])\.(?:ssh|git)\b|localhost|BEGIN[A-Z]*PRIVATEKEY/i.test(compact))return true;
    if(/(?:휴가|휴무|병가).{0,20}(?:명단|누구|누가|이름|신청자들?(?:목록|리스트|보여)|신청한사람(?!(?:은|이|도)?(?:많|얼마나|몇|수))|사람들)|(?:명단|누구|누가|이름).{0,20}(?:휴가|휴무|병가)|(?:휴가|병가)신청(?:자|한사람)/.test(swapPurpose(words)))return true;
    if(/로그인|로그온|로그아웃|아이디(?!어)|비밀번호|비번|패스워드|암호|(?:핀|pin)번호|인증(?:번호|문자|코드|서|키|정보|링크|메일|토큰)|본인인증|이중인증|(?:2차|2단계)인증|보안(?:번호|코드|문자|카드|키|질문)|복구(?:코드|문구|키)|일회용(?:번호|코드)|비밀키|개인키|토큰|세션|쿠키|주민(?:등록)?번호|계좌번호|카드번호|여권번호/.test(words)) return true;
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
    if(!agentMode||sensitive)ruleMemory=null;
    if(!agentMode&&!sensitive&&!reconsider&&switchLastView(q))return;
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
    agentSwitch.disabled=true;
    const listening=previousContext?.objective==='timeoff'&&previousContext.awaiting==='reason';
    clearTimeout(settle);
    const waiting=agentMode?agentWait(controller):replyActivity(controller,listening);
    let aborted=false;
    const slow=setTimeout(()=>{
      if(pending===controller)waiting.slow(()=>{aborted=true;controller.abort();});
    },2600);
    try {
      const localRule=!agentSwitch.hidden&&!agentMode&&/벌당(?:번)?(?:규정|수칙|기준|근무|시간|이?어떻게|은뭐|이뭐|이언제)|^벌당(?:번)?[?!.]*$/.test(q.replace(/\s/g,''));
      const useRules=agentMode||localRule;
      const r=await fetch(useRules?'/api/didi/rules-agent':'/api/didi/chat',{
        method:'POST',cache:'no-store',signal:controller.signal,
        headers:{'Content-Type':'application/json',...(agentMode&&window.ReadableStream?{Accept:'application/x-ndjson'}:{})},
        body:JSON.stringify(useRules?{question:q,...(agentMode?ruleMemory:{}),natural:agentMode,local:localRule}:{question:q,context:previousContext,menus:menus().map(x=>x.k),...(reconsider?{reconsider:true}:{})})
      });
      if(!r.ok&&!(useRules&&[410,503].includes(r.status))) throw Error(String(r.status));
      const j=await readAgentResponse(r,waiting.notify);
      if (pending!==controller) return;
      if(useRules){
        if(agentMode)ruleMemory=j.context||null;
        delete j.context;
        if(r.status===410||j.stopped){agentSwitch.hidden=true;setAgent(false);}
      }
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
      if(pending===controller){pending=null;agentSwitch.disabled=false;busy(false);}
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
    ruleMemory=null;
    agentSwitch.disabled=false;
    finishTyping?.();
    pending?.abort(); pending=null;research.cancel();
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
    // Same signed-in profile as the app menu. Never use the previewed
    // roster owner, a previous conversation, or a name from the input.
    const member=typeof meState!=='undefined'&&meState?.authed&&meState.status==='active'?meState.profile?.boardName:'';
    const name=String(member||'').normalize('NFC').trim().replace(/\s*캐디님$/,'').trim();
    if(/^[\p{L}][\p{L}\p{M} .·'-]{0,23}\d{0,2}$/u.test(name)){
      const greeting=start.querySelector('.dd-welcome');
      greeting.classList.add('dd-member');
      greeting.querySelector('h2').replaceChildren(name+' 캐디님,',document.createElement('br'),'안녕하세요!');
    }
    const hero=start.querySelector('.dd-hero');
    if(agentMode)hero.innerHTML="<svg class=\"dd-course\" aria-hidden=\"true\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 400 270\" preserveAspectRatio=\"none\">\n<defs>\n<linearGradient id=\"ddStudy-twilight\" x2=\".1\" y2=\"1\"><stop stop-color=\"#172745\"/><stop offset=\".42\" stop-color=\"#344f7a\"/><stop offset=\".73\" stop-color=\"#967489\"/><stop offset=\"1\" stop-color=\"#eda37a\"/></linearGradient>\n<linearGradient id=\"ddStudy-shade\"><stop stop-color=\"#111e32\"/><stop offset=\".48\" stop-color=\"#132238\"/><stop offset=\".82\" stop-color=\"#0a152a\" stop-opacity=\"0\"/></linearGradient>\n<linearGradient id=\"ddStudy-trim\" x2=\"0\" y2=\"1\"><stop stop-color=\"#344761\"/><stop offset=\"1\" stop-color=\"#0c1b34\"/></linearGradient>\n<linearGradient id=\"ddStudy-bank\" x2=\"0\" y2=\"1\"><stop stop-color=\"#8be1c7\"/><stop offset=\".23\" stop-color=\"#118675\"/><stop offset=\".63\" stop-color=\"#02615b\"/><stop offset=\"1\" stop-color=\"#003e42\"/></linearGradient>\n<linearGradient id=\"ddStudy-wood\" x2=\".3\" y2=\"1\"><stop stop-color=\"#53372c\"/><stop offset=\".4\" stop-color=\"#9f6041\"/><stop offset=\"1\" stop-color=\"#392b2c\"/></linearGradient>\n<linearGradient id=\"ddStudy-brassLamp\"><stop stop-color=\"#8b5232\"/><stop offset=\".36\" stop-color=\"#ffde89\"/><stop offset=\"1\" stop-color=\"#ae6535\"/></linearGradient>\n<linearGradient id=\"paper\" x2=\".9\" y2=\".1\"><stop stop-color=\"#ffd597\"/><stop offset=\".44\" stop-color=\"#fff5d6\"/><stop offset=\".58\" stop-color=\"#e6c9a5\"/><stop offset=\"1\" stop-color=\"#ffebc3\"/></linearGradient>\n<radialGradient id=\"lamplight\"><stop stop-color=\"#ffbf53\" stop-opacity=\".66\"/><stop offset=\"1\" stop-color=\"#ffb549\" stop-opacity=\"0\"/></radialGradient>\n<pattern id=\"lit\" width=\"27\" height=\"23\" patternUnits=\"userSpaceOnUse\"><path fill=\"#ffcd88\" d=\"M2 2h4v3H2zm7 7h4v3H9zm8 7h5v3h-5z\"/><path fill=\"#9dadc7\" d=\"M17 2h5v3h-5zM2 16h4v3H2z\"/></pattern>\n</defs>\n<path fill=\"url(#ddStudy-twilight)\" d=\"M0 0H400V270H0Z\"/>\n<g fill=\"#fff8d0\"><circle cx=\"259\" cy=\"20\" r=\"1.1\"/><circle cx=\"343\" cy=\"49\" r=\"1.2\"/><circle cx=\"356\" cy=\"18\" r=\".8\"/><circle cx=\"360\" cy=\"83\" r=\"1\"/><circle cx=\"209\" cy=\"73\" r=\"1.1\"/><circle cx=\"382\" cy=\"76\" r=\".7\"/><circle cx=\"228\" cy=\"44\" r=\".8\"/>\n<path d=\"M385 9a10 10 0 1 0 7 15 12 12 0 0 1-7-15Z\" fill=\"#ffebc2\"/></g>\n<path d=\"M311 93l89-10v4zm-98-26 46-5v2zM201 94l104-16v5Z\" fill=\"#efbbb2\" opacity=\".16\"/>\n<path fill=\"#47557c\" d=\"M192 158v-28h17v-10h8V96h20v38h25v-17h11v-5h75v13h13v-17h16v-8h12v19h11v66H192Z\"/>\n<g id=\"ddStudy-cityline\"><path fill=\"#172b47\" d=\"M194 201V129h16v32h12v-49h16v44h63v-24h28v12h13v-32h16v33h10v-16h8v-19h5V99h8v11h5v31h6v60Z\"/>\n<path fill=\"url(#lit)\" opacity=\".8\" d=\"M194 201V129h16v32h12v-49h16v44h63v-24h28v12h13v-32h16v33h10v-16h8v-19h5V99h8v11h5v31h6v60Z\"/>\n<path d=\"M385 99V88\" stroke=\"#1e3546\" stroke-width=\"1.5\"/><circle cx=\"385\" cy=\"88\" r=\"1.2\" fill=\"#ff9875\"/></g>\n<path d=\"M207 0V197M330 0V205M180 75H400\" stroke=\"#0a1a30\" stroke-width=\"7\"/>\n<path d=\"M211 0V197M334 0V205M180 79H400\" stroke=\"#75839d\" opacity=\".45\" stroke-width=\"1.5\"/>\n<path fill=\"#0c192c\" d=\"M133 184H400V216H133Z\"/><path fill=\"#3b516e\" d=\"M175 184H400V187H175Z\"/>\n<path fill=\"url(#ddStudy-shade)\" d=\"M0 0H368V222H0Z\"/>\n<path fill=\"url(#ddStudy-wood)\" d=\"M0 209H400V270H0Z\"/>\n<path stroke=\"#dd9456\" d=\"M0 210H400M0 260H400\"/>\n<path fill=\"#1f1b21\" d=\"M0 262H400V270H0Z\"/>\n<path d=\"M0 239H67m-46 5h119m-83 6h37m107 6h102m49-34h48m-74 25h38m-1 5h32\" stroke=\"#5e3a2b\" opacity=\".5\" stroke-width=\"1.3\"/>\n<ellipse cx=\"50\" cy=\"218\" rx=\"154\" ry=\"36\" fill=\"url(#lamplight)\"/>\n<!-- Banker's lamp and pull chain -->\n<ellipse cx=\"52\" cy=\"193\" rx=\"93\" ry=\"84\" fill=\"url(#lamplight)\" opacity=\".7\"/>\n<path d=\"M18 170H92L136 233H-18Z\" fill=\"#ffc971\" opacity=\".12\"/>\n<ellipse cx=\"51\" cy=\"222\" rx=\"27\" ry=\"4\" fill=\"#3e2618\" opacity=\".75\"/>\n<g stroke-linejoin=\"round\" stroke=\"#4f3325\" stroke-width=\"1.2\" fill=\"url(#ddStudy-brassLamp)\">\n<rect x=\"47\" y=\"175\" width=\"7\" height=\"44\"/><path d=\"M30 218Q31 214 43 213L46 205H55L58 213Q73 214 73 218V222H30Z\"/>\n<path d=\"M14 162Q13 186 42 186H59Q89 186 89 162\" stroke=\"#b47c3d\" fill=\"none\" stroke-width=\"4\"/>\n<path d=\"M14 162Q13 186 42 186H59Q89 186 89 162\" stroke=\"#efb860\" fill=\"none\" stroke-width=\"1.5\"/>\n<path d=\"M15 171V161Q15 149 28 149H74Q88 149 88 161V171Z\" fill=\"url(#ddStudy-bank)\"/>\n<ellipse fill=\"#ffedac\" cx=\"51\" cy=\"171\" rx=\"36\" ry=\"3.6\" stroke=\"#df9f49\"/>\n<path d=\"M22 156Q23 153 29 153H66\" stroke=\"#9adcba\" fill=\"none\" stroke-width=\"1.6\"/>\n<circle cx=\"14\" cy=\"163\" r=\"3\"/><circle cx=\"89\" cy=\"163\" r=\"3\"/>\n<path d=\"M74 173V196\" stroke-dasharray=\"1 1\" stroke=\"#ffc876\"/><circle cx=\"74\" cy=\"198\" r=\"2\"/></g>\n<g transform=\"translate(80 205) scale(.94)\">\n<ellipse cx=\"58\" cy=\"30\" rx=\"61\" ry=\"4\" fill=\"#3a1c19\" opacity=\".54\"/>\n<path d=\"M8 16H109V30H8Q-1 23 8 16Z\" fill=\"#0d3135\" stroke=\"#172230\"/>\n<path d=\"M15 18H108V28H15Z\" fill=\"#d9b683\"/><path d=\"M19 20H106M19 24H106\" stroke=\"#aa8356\"/>\n<path d=\"M79 20V35L84 32 89 35V20\" fill=\"#ab4339\"/>\n<path d=\"M19 1L111-2Q121 6 111 14L19 16Z\" fill=\"#5c2d29\" stroke=\"#342026\"/><path d=\"M20 3L102 1V12L20 14Z\" fill=\"#ffdda1\"/>\n<path d=\"M29 6L100 4M28 10L99 8\" stroke=\"#d0a671\"/>\n<path d=\"M32-12H103V0H32Q25-5 32-12Z\" fill=\"#183250\" stroke=\"#151924\"/><path d=\"M36-11V-1M39-11V-1M94-11V-1M97-11V-1M50-6H81\" stroke=\"#d6a462\" stroke-width=\"1.3\"/>\n</g>\n<path d=\"M175 220H386L402 255H149Z\" fill=\"#1c383b\" stroke=\"#173033\" stroke-width=\"2\"/><path d=\"M176 222H383L396 252H155Z\" stroke=\"#b68b55\" fill=\"none\"/>\n<ellipse cx=\"286\" cy=\"240\" rx=\"82\" ry=\"10\" fill=\"#081923\" opacity=\".66\"/><path d=\"M0 264H400\" stroke=\"#b67c43\"/></svg><div class=\"dd-welcome\"><span><svg width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" stroke=\"currentColor\" fill=\"none\" stroke-width=\"1.8\" aria-hidden=\"true\"><path d=\"M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1Zm0 0v14\"/></svg>에이전트 디디</span><h2>어떤 일이<br>있으셨나요?</h2></div>";
    hero.append(face);
    const starters=start.querySelector('.dd-starters');
    if(agentMode){
      hero.insertAdjacentHTML('afterend','<p class="dd-intro">근무 수칙과 법률 고민, 세금, 손님 응대까지 같이 살펴봐요.</p>');
      starters.querySelector('h3').textContent='상담 예시';
    }
    for(const [key,title,q] of agentMode?agentExamples:[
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
  const agentExamples=[
    ['calendar','벌당 근무시간과 겨울 예외','벌당 규정이 어떻게 되지?'],
    ['swap','찾근 후 내 순번이 오면?','찾근을 썼는데 1부에 내 순번이 오면 대바가 가능해?'],
    ['rest','우천 시 전화 조퇴 기준','비가 올 때 전화로 조퇴하면 한 바퀴와 두 바퀴가 어떻게 달라?']
  ];
  const quick=get('.dd-quick');
  const studyTools={
    calendar:['벌당 시간','<circle cx="12" cy="12" r="9"/><path d="M12 6.5v5.8l3.7 2.2"/>'],
    swap:['찾근·대바','<path d="'+paths.swap+'"/>'],
    rest:['우천 조퇴','<path d="M5.5 15.5a4 4 0 0 1-.2-8 6.6 6.6 0 0 1 12.6-.8A4.5 4.5 0 0 1 19 15.5M9 13.5l-1.3 4M13 14l-2.1 6.5M16.8 14l-1.4 4.5"/>']
  };
  for(const [key,title,q] of agentExamples){
    const [caption,shape]=studyTools[key];
    const b=action(quick,'',()=>ask(q),'dd-ask dd-agent-example');
    b.title=title;b.dataset.kind=key;
    b.setAttribute('aria-label',caption+' · '+title);
    b.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+
      shape+'</svg><span></span>';
    b.querySelector('span').textContent=caption;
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
  // Fade an edge only while there are more quick actions beyond it.
  function fadeEdges(){
    const x=quick.scrollLeft;
    quick.classList.toggle('dd-left-edge',x>1);
    quick.classList.toggle('dd-right-edge',quick.scrollWidth-quick.clientWidth-x>1);
  }
  quick.addEventListener('scroll',fadeEdges,{passive:true});
  if(window.ResizeObserver)new ResizeObserver(fadeEdges).observe(quick);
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
      checkAgent();
      welcome();get('#dd-title').focus({preventScroll:true});
    } else {
      resetPage();
      if(agentMode)setAgent(false);
      if(!home.hidden)launch.focus({preventScroll:true});
    }
  });
  window.addEventListener('pagehide',()=>{if(pageActive())resetPage();});
  window.addEventListener('pageshow',()=>{if(pageActive())welcome();});
  if(pageActive()){checkAgent();welcome();}
})();
