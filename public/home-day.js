// 캐디 총무 홈. The original board remains available in the detail view.
(()=>{
'use strict';
const home=document.getElementById('view-today');
if(!home||!window.__boardFWanted?.()||new URLSearchParams(location.search).get('home')==='classic')return;
const host=document.createElement('section');
host.id='dayHome';host.hidden=true;home.insertBefore(host,$('gaSw'));
const tree=host.attachShadow({mode:'open'});
const style=document.createElement('link');
style.rel='stylesheet';style.href='/home-day.css'+new URL(document.currentScript.src).search;
const frame=document.createElement('div');frame.className='day';
frame.innerHTML='<article class="P Pview"><div class="phone"><section class="hero"></section><section aria-label="홈 바로가기" class="toolbox"></section></div></article>';
const roots={P:frame.firstElementChild},root=roots.P,hero=root.querySelector('.hero');
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
let loaded=false,seasonPick=0,rig,scene='',boardSig='',toolSig='',forecastDate='',selectedPart='',selectedGa=false,detail=false,wasSpare='',alertUntil=0;
const artist=document.createElement('button');
let queueKey='',queueStart=0;
artist.className='didi';artist.dataset.act='didi';artist.setAttribute('aria-label','디디 채팅 열기');
artist.innerHTML='<i aria-hidden="true"></i><b></b>';
const where=d=>d.place;
const safe=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const kDate=()=>new Date(Date.now()+32400000).toISOString().slice(0,10);
const koreanTime=ms=>new Date(ms+32400000).toISOString().slice(11,16);
function minutes(v){const m=/^([01]?\d|2[0-3]):([0-5]\d)$/.exec(String(v));return m?+m[1]*60+ +m[2]:null}
function weekday(iso){return /^\d{4}-\d\d-\d\d$/.test(iso)?shortDay(iso):''}


function mountDidi(host, initial) {
    host.innerHTML = `<svg viewBox="-12 -32 264 264" width="100%" height="100%" fill="#fffdf8" stroke="#073624" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <g data-j="raceWorld" style="display:none" stroke="none" fill="none">
 <defs>
  <linearGradient id="speedSky-${initial}" x2="0" y2="1">
   <stop stop-color="var(--zenith)"/><stop offset=".36" stop-color="var(--midSky)"/><stop offset=".68" stop-color="var(--horizon)"/><stop offset="1" stop-color="var(--horizon)"/>
  </linearGradient>
  <linearGradient id="shade-${initial}" x2="0" y2="1"><stop stop-color="#102450" stop-opacity="0"/><stop offset=".17" stop-color="#102450"/></linearGradient><linearGradient id="speedTurf-${initial}" x2="0" y2="1"><stop stop-color="#8cc156"/><stop offset="1" stop-color="#3e926b"/></linearGradient>
  <linearGradient id="speedRoad-${initial}" x2="0" y2="1"><stop stop-color="#687e89"/><stop offset="1" stop-color="#344e61"/></linearGradient>
  <linearGradient id="sprintRed-${initial}" x2="0" y2="1"><stop stop-color="#ff9361"/><stop offset=".38" stop-color="#f65a3a"/><stop offset="1" stop-color="#cb382a"/></linearGradient>
  <linearGradient id="turbo-${initial}"><stop stop-color="#c9f6a1" stop-opacity="0"/><stop offset=".82" stop-color="#bffe79"/><stop offset="1" stop-color="#fffbb7"/></linearGradient>
  <g id="rise-${initial}">
   <path d="M0 38V-19Q66 -90 125 -38Q185 -77 233 -42Q295 -90 360 -19V38Z" fill="#cf986d"/>
   <path d="M0 43V5Q50 -38 101 -10Q156 -75 216 -26Q300 -50 360 5V43Z" fill="#86a588"/>
  </g>
  <g id="ever-${initial}">
   <path d="M0 53V17Q6 7 30 10Q48 -33 87 -10Q122 -8 128 15Q167 -5 186 17Q233 -21 270 17V53Z" fill="#47876c"/>
   <path d="M58 -18V39M209 11V40" stroke="#644f3c" stroke-width="9"/>
   <path fill="#326b55" d="M11 -4Q9 -30 31 -34Q27 -67 57 -68Q91 -68 88 -40Q118 -43 110 -12Q98 10 64 0Q38 16 11 -4"/>
   <path fill="#78a951" d="M20 -26Q21 -34 31 -34Q27 -67 57 -68Q89 -69 88 -40Q62 -45 53 -24Q38 -30 20 -19Z"/>
   <path d="M167 2L189 -31L179 -30L208 -76L240 -32L229 -33L255 2Z" fill="#2d7356"/>
   <path d="M208 -76L183 -32H197L173 -2L207 -14L202 -34L217 -37Z" fill="#67a66c"/>
   <path d="M0 25Q46 0 78 19Q116 -7 143 19Q187 -4 223 19Q251 5 270 25V53H0Z" fill="#7cb455"/>
   <path d="M122 25V60M248 25V60" stroke="#3f5c5f" stroke-width="9"/>
   <path d="M0 30H270" stroke="#cad9ce" stroke-width="12"/>
   <path d="M0 25H270" stroke="#fff2cb" stroke-width="4"/>
   <path d="M21 30h16M152 30h16" stroke="#fc942e" stroke-width="6"/>
  </g>
  <g id="roadWheel-${initial}">
    <circle r="29" fill="#1d303f"/><circle r="18.3" fill="#d6ddd9"/>
    <path d="M-12 0H12M0 -12V12" stroke="#546675" stroke-width="7"/>
    <circle r="6.3" fill="#fff1bd"/>
  </g>
 </defs>
 <path d="M-410 -162H352V88H-410Z" fill="url(#speedSky-${initial})"/>
 <g fill="#fffed7" opacity="var(--dusk)"><circle cx="-275" cy="-58" r="3.4"/><circle cx="-253" cy="-108" r="2"/><circle cx="-231" cy="-111" r="2"/><circle cx="-209" cy="-5" r="3.4"/><circle cx="-187" cy="-33" r="2"/><circle cx="-165" cy="-9" r="2"/><circle cx="-143" cy="-82" r="3.4"/><circle cx="-121" cy="-81" r="2"/><circle cx="-99" cy="-9" r="2"/><circle cx="-77" cy="-31" r="3.4"/><circle cx="-55" cy="-5" r="2"/><circle cx="-33" cy="-110" r="2"/><circle cx="-11" cy="-109" r="3.4"/><circle cx="11" cy="-53" r="2"/><circle cx="33" cy="-109" r="2"/><circle cx="55" cy="-109" r="3.4"/><circle cx="77" cy="-5" r="2"/><circle cx="99" cy="-26" r="2"/><circle cx="121" cy="-13" r="3.4"/><circle cx="143" cy="-73" r="2"/><circle cx="165" cy="-72" r="2"/><circle cx="187" cy="-14" r="3.4"/><circle cx="209" cy="-22" r="2"/><circle cx="231" cy="-6" r="2"/><circle cx="253" cy="-106" r="3.4"/><circle cx="275" cy="-111" r="2"/><circle cx="297" cy="-39" r="2"/></g>
 <g data-j="sunDisk"><circle r="57" fill="#fff2b2" opacity=".5"/><circle r="40" fill="#fff9cc"/></g>
 <g data-j="moonDisk" fill="#fff9d2"><circle r="48" opacity=".17"/><path d="M15 -35A37 37 0 1 0 36 15A33 33 0 0 1 15 -35Z"/></g>
 <g data-j="raceClouds" opacity="var(--cloudOpacity)" fill="var(--clouds)">
  <path d="M-410 -36Q-364 -50 -342 -48Q-286 -109 -232 -53Q-217 -59 -174 -36ZM-20 -48Q11 -68 44 -64Q94 -102 124 -64Q179 -69 206 -48Z"/>
  <path d="M218 -26Q236 -38 279 -42Q340 -89 373 -46L450 -26Z"/>
 </g>
 <g data-j="raceHills">
  ${[-400,-40,320,680].map(x=>`<use x="${x}" href="#rise-${initial}"/>`).join('')}
 </g>
 <path fill="#bace70" d="M-400 12H340V91H-400Z"/>
 <g data-j="raceTrees">
  ${[-400,-130,140,410,680].map(x=>`<use x="${x}" href="#ever-${initial}"/>`).join('')}
 </g>
 <path d="M-400 52H350V132H-400Z" fill="#95a7a6"/>
 <path d="M-405 60H360M-405 114H360" stroke="#fff6cd" stroke-width="5"/>
 <path fill="url(#speedTurf-${initial})" d="M-405 120H348V165H-405Z"/>
 <path fill="url(#speedRoad-${initial})" d="M-405 146H348V329H-405Z"/>
 <path d="M-410 149H350M-410 265H350" stroke="#fbea9d" stroke-width="8"/>
 <path data-j="raceDashes" d="M-410 245H365" stroke="#fffcec" stroke-width="8" stroke-dasharray="89 83.8"/>
 <path d="M-410 277H350V432H-410Z" fill="url(#speedTurf-${initial})"/>
 <path data-j="raceGrass" d="M-420 302H360M-432 353H366M-365 385H345" stroke="#bdd863" stroke-width="13" stroke-dasharray="43 49 116 39 7 16"/>
 <rect x="-410" y="-90" width="774" height="506" fill="url(#shade-${initial})" opacity="var(--shade)"/>
 <g data-j="raceAuto0">
  <ellipse cy="94" rx="139" ry="11" fill="#243645" opacity=".29"/>
  <g data-j="carHull0" stroke="#26394a" stroke-width="6">
   <path d="M-123 58L-89 22L-41 -31H28L81 18L121 37L133 72H-119Z" fill="#243441"/>
   <path d="M-107 30Q-110 -40 -59 -45L-9 -50Q30 -53 45 -31L86 21Z" fill="#ffebc9"/>
   <path d="M-80 13L-77 -19Q-74 -30 -59 -30H-33V13ZM-18 13V-31H15Q28 -31 36 -20L64 13Z" fill="#6eb6d6" stroke-width="5"/>
   <path d="M-68 7L-50 -23M-53 6L-40 -15" stroke="#cdf5f3" stroke-width="6"/>
   <path d="M-104 -32Q-91 -53 -51 -56L5 -57Q26 -56 35 -43L-64 -38Q-89 -37 -104 -32Z" fill="#fff4da"/>
   <path d="M-8 6L11 -23M6 6L24 -21" stroke="#d9f6fd" stroke-width="6"/>
   <path d="M-122 33Q-124 16 -102 13L80 12Q129 13 136 40L137 65L125 72H110C107 18 36 22 36 72H-40C-44 19 -111 23 -108 72H-123Z" fill="url(#sprintRed-${initial})"/>
   <path d="M-114 24H108" stroke="#ffb078" stroke-width="5"/>
   <path d="M-25 17V56Q-25 62 -15 62H25L37 25" fill="none" stroke="#a3362a" stroke-width="3"/>
   <path d="M-14 28H-2" stroke="#fff1bd" stroke-width="5"/>
   <path d="M130 28L278 64L130 46Z" opacity="var(--beam)" stroke="none" fill="#fff6c5"/>
   <path d="M119 28Q136 27 136 45H120Q110 36 119 28Z" fill="#ffefad" stroke-width="4"/>
   <path d="M-118 29V44" stroke="#fddb4b" stroke-width="8"/>
   <path d="M-128 61H-115M122 61H141" stroke="#ffebcb" stroke-width="9"/>
   <rect x="55" y="-2" width="25" height="15" rx="7.5" fill="#f35939" stroke-width="4"/>
  </g>
  <g transform="translate(-74 70)"><use data-j="wheelNear0" href="#roadWheel-${initial}"/></g>
  <g transform="translate(74 70)"><use data-j="wheelFar0" href="#roadWheel-${initial}"/></g>
 </g>
 <g data-j="raceAuto1">
  <ellipse cy="94" rx="139" ry="11" fill="#243645" opacity=".29"/>
  <g data-j="carHull1" stroke="#26394a" stroke-width="6">
   <path d="M-123 58L-89 22L-41 -31H28L81 18L121 37L133 72H-119Z" fill="#243441"/>
   <path d="M-121 22L-90 7Q-60 -36 -38 -36H4Q25 -36 46 -17L95 17Z" fill="#2e91c9"/>
   <path d="M-81 10Q-56 -27 -32 -27H-26V10ZM-12 10V-27H7Q24 -27 65 10Z" fill="#447990" stroke-width="5"/>
   <path d="M-68 7L-50 -23M-53 6L-40 -15" stroke="#83b6cb" stroke-width="6"/>

   <path d="M-8 6L11 -23M6 6L24 -21" stroke="#87b4c9" stroke-width="6"/>
   <path d="M-122 33Q-124 16 -102 13L80 12Q129 13 136 40L137 65L125 72H110C107 18 36 22 36 72H-40C-44 19 -111 23 -108 72H-123Z" fill="#2180bc"/>
   <path d="M-114 24H108" stroke="#77c4e1" stroke-width="5"/>
   <path d="M-25 17V56Q-25 62 -15 62H25L37 25" fill="none" stroke="#124877" stroke-width="3"/>
   <path d="M-14 28H-2" stroke="#fff1bd" stroke-width="5"/>
   <path d="M130 28L278 64L130 46Z" opacity="var(--beam)" stroke="none" fill="#fff6c5"/>
   <path d="M119 28Q136 27 136 45H120Q110 36 119 28Z" fill="#ffefad" stroke-width="4"/>
   <path d="M-118 29V44" stroke="#fddb4b" stroke-width="8"/>
   <path d="M-128 61H-115M122 61H141" stroke="#ffebcb" stroke-width="9"/>
   <rect x="55" y="-2" width="25" height="15" rx="7.5" fill="#2180bc" stroke-width="4"/>
  </g>
  <g transform="translate(-74 70)"><use data-j="wheelNear1" href="#roadWheel-${initial}"/></g>
  <g transform="translate(74 70)"><use data-j="wheelFar1" href="#roadWheel-${initial}"/></g>
 </g>
 <g data-j="raceAuto2">
  <ellipse cy="94" rx="139" ry="11" fill="#243645" opacity=".29"/>
  <g data-j="carHull2" stroke="#26394a" stroke-width="6">
   <path d="M-123 58L-89 22L-41 -31H28L81 18L121 37L133 72H-119Z" fill="#243441"/>
   <path d="M-117 29L-112 -46Q-110 -61 -85 -61H0Q17 -61 35 -39L78 15Z" fill="#ffce47"/>
   <path d="M-100 6V-44H-29V6ZM-15 6V-44H6Q18 -44 56 6Z" fill="#348593" stroke-width="5"/>
   <path d="M-68 7L-50 -23M-53 6L-40 -15" stroke="#91c3d5" stroke-width="6"/>
   <path d="M-93 -63V-74H-5V-63" fill="none" stroke-width="7"/>
   <path d="M-8 6L11 -23M6 6L24 -21" stroke="#bae4ed" stroke-width="6"/>
   <path d="M-122 33Q-124 16 -102 13L80 12Q129 13 136 40L137 65L125 72H110C107 18 36 22 36 72H-40C-44 19 -111 23 -108 72H-123Z" fill="#f0ad26"/>
   <path d="M-114 24H108" stroke="#ffe18f" stroke-width="5"/>
   <path d="M-25 17V56Q-25 62 -15 62H25L37 25" fill="none" stroke="#b56f24" stroke-width="3"/>
   <path d="M-14 28H-2" stroke="#fff1bd" stroke-width="5"/>
   <path d="M130 28L278 64L130 46Z" opacity="var(--beam)" stroke="none" fill="#fff6c5"/>
   <path d="M119 28Q136 27 136 45H120Q110 36 119 28Z" fill="#ffefad" stroke-width="4"/>
   <path d="M-118 29V44" stroke="#fddb4b" stroke-width="8"/>
   <path d="M-128 61H-115M122 61H141" stroke="#ffebcb" stroke-width="9"/>
   <rect x="55" y="-2" width="25" height="15" rx="7.5" fill="#f0ad26" stroke-width="4"/>
  </g>
  <g transform="translate(-74 70)"><use data-j="wheelNear2" href="#roadWheel-${initial}"/></g>
  <g transform="translate(74 70)"><use data-j="wheelFar2" href="#roadWheel-${initial}"/></g>
 </g>
 <g data-j="raceAuto3">
  <ellipse cy="94" rx="139" ry="11" fill="#243645" opacity=".29"/>
  <g data-j="carHull3" stroke="#26394a" stroke-width="6">
   <path d="M-123 58L-89 22L-41 -31H28L81 18L121 37L133 72H-119Z" fill="#243441"/>
   <path d="M-117 29L-112 -46Q-110 -61 -85 -61H0Q17 -61 35 -39L78 15Z" fill="#f2eee2"/>
   <path d="M-100 6V-44H-29V6ZM-15 6V-44H6Q18 -44 56 6Z" fill="#568299" stroke-width="5"/>
   <path d="M-68 7L-50 -23M-53 6L-40 -15" stroke="#91c3d5" stroke-width="6"/>
   <path d="M-93 -63V-74H-5V-63" fill="none" stroke-width="7"/>
   <path d="M-8 6L11 -23M6 6L24 -21" stroke="#bae4ed" stroke-width="6"/>
   <path d="M-122 33Q-124 16 -102 13L80 12Q129 13 136 40L137 65L125 72H110C107 18 36 22 36 72H-40C-44 19 -111 23 -108 72H-123Z" fill="#16a291"/>
   <path d="M-114 24H108" stroke="#81d3bc" stroke-width="5"/>
   <path d="M-25 17V56Q-25 62 -15 62H25L37 25" fill="none" stroke="#1d655c" stroke-width="3"/>
   <path d="M-14 28H-2" stroke="#fff1bd" stroke-width="5"/>
   <path d="M130 28L278 64L130 46Z" opacity="var(--beam)" stroke="none" fill="#fff6c5"/>
   <path d="M119 28Q136 27 136 45H120Q110 36 119 28Z" fill="#ffefad" stroke-width="4"/>
   <path d="M-118 29V44" stroke="#fddb4b" stroke-width="8"/>
   <path d="M-128 61H-115M122 61H141" stroke="#ffebcb" stroke-width="9"/>
   <rect x="55" y="-2" width="25" height="15" rx="7.5" fill="#16a291" stroke-width="4"/>
  </g>
  <g transform="translate(-74 70)"><use data-j="wheelNear3" href="#roadWheel-${initial}"/></g>
  <g transform="translate(74 70)"><use data-j="wheelFar3" href="#roadWheel-${initial}"/></g>
 </g>
 <g data-j="raceAuto4">
  <ellipse cy="94" rx="139" ry="11" fill="#243645" opacity=".29"/>
  <g data-j="carHull4" stroke="#26394a" stroke-width="6">
   <path d="M-123 58L-89 22L-41 -31H28L81 18L121 37L133 72H-119Z" fill="#243441"/>
   <path d="M-121 22L-90 7Q-60 -36 -38 -36H4Q25 -36 46 -17L95 17Z" fill="#f8efd8"/>
   <path d="M-81 10Q-56 -27 -32 -27H-26V10ZM-12 10V-27H7Q24 -27 65 10Z" fill="#344d64" stroke-width="5"/>
   <path d="M-68 7L-50 -23M-53 6L-40 -15" stroke="#83b6cb" stroke-width="6"/>

   <path d="M-8 6L11 -23M6 6L24 -21" stroke="#87b4c9" stroke-width="6"/>
   <path d="M-122 33Q-124 16 -102 13L80 12Q129 13 136 40L137 65L125 72H110C107 18 36 22 36 72H-40C-44 19 -111 23 -108 72H-123Z" fill="#f8efd8"/>
   <path d="M-114 24H108" stroke="#fffef2" stroke-width="5"/>
   <path d="M-25 17V56Q-25 62 -15 62H25L37 25" fill="none" stroke="#9a9684" stroke-width="3"/>
   <path d="M-14 28H-2" stroke="#fff1bd" stroke-width="5"/>
   <path d="M130 28L278 64L130 46Z" opacity="var(--beam)" stroke="none" fill="#fff6c5"/>
   <path d="M119 28Q136 27 136 45H120Q110 36 119 28Z" fill="#ffefad" stroke-width="4"/>
   <path d="M-118 29V44" stroke="#fddb4b" stroke-width="8"/>
   <path d="M-128 61H-115M122 61H141" stroke="#ffebcb" stroke-width="9"/>
   <rect x="55" y="-2" width="25" height="15" rx="7.5" fill="#f8efd8" stroke-width="4"/>
  </g>
  <g transform="translate(-74 70)"><use data-j="wheelNear4" href="#roadWheel-${initial}"/></g>
  <g transform="translate(74 70)"><use data-j="wheelFar4" href="#roadWheel-${initial}"/></g>
 </g>
 <g data-j="skid" style="display:none" stroke-linecap="round">
   <path data-j="skidLines" d="M-121 -4L-11 -4M-129 4L-17 4" stroke-dasharray="117" stroke="#203546" stroke-width="6"/>
   <path d="M-56 -10L-109 -32M-41 -8L-63 -38M50 -8L78 -24M60 -2L92 -5" stroke="#ffe675" stroke-width="7"/>
  </g>
 <g data-j="rushStreaks" fill="#ffffe2">
 ${Array.from({length:12},(_,i)=>`<path d="M0 0L${54+i%4*29} -${1+i%3}L${70+i%4*29} 0L0 2Z"/>`).join('')}
 </g>
 <g data-j="turboTrail">
  <path d="M-443 26L-118 -26L-263 -40L-28 -57L1 0L-32 59L-390 61L-178 34Z" fill="url(#turbo-${initial})"/>
  <path d="M-80 -38L-290 -25L-77 -21M-60 -1L-365 26L-65 13M-60 35L-185 53L-58 48" fill="#fff6a9"/>
  <path d="M-39 -64Q-87 -54 -92 -10M-87 37Q-67 68 -33 68" stroke="#fffbe0" stroke-width="7"/>
 </g>
 <g data-j="puffTrail" fill="#fff8da" stroke="#c8dbcf" stroke-width="2">
   ${Array.from({length:8},(_,i)=>`<path d="M-12 8Q-22 0 -10 -6Q-6 -21 6 -12Q18 -12 16 -3Q26 12 9 12Z"/>`).join('')}
 </g>
</g>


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
      <g data-j="wakes" stroke="none">
  <path d="M49-12Q79-17 111-12Q79-9 49-12" fill="#fffff3"/><path d="M40 7Q76 3 86 7Q74 11 40 7" fill="#fffdd9"/>
  <path d="M67 25q12-14 24-7Q80 26 67 25" fill="#50942d"/><circle cx="114" cy="4" r="3" fill="#fffef8"/>
  <path d="M63-24q7-21 15-15Q76-30 63-24" fill="#ffbc3f"/>
</g><g data-j="travel">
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
      <g data-j="pillow" style="display:none" stroke="#754a35" stroke-width="4">
 <path d="M-6 175Q-11 152 18 155Q85 138 149 164L221 161Q253 178 235 204Q244 222 218 218Q148 233 20 220Q-4 218 2 202Z" fill="#ffe2a9"/>
 <path d="M6 172Q26 157 59 162M210 169Q230 163 232 180" fill="none" stroke="#fff4ce" stroke-width="7"/>
</g>
<g data-j="luggage" style="display:none" stroke="#113e35" stroke-width="4.6">
 <g data-j="irons">
  <path d="M-20-35L-30-114M-9-33L-10-125M6-29L12-110M17-33L32-88" stroke-width="8"/>
  <path d="M-20-35L-30-114M-9-33L-10-125M6-29L12-110M17-33L32-88" stroke="#cfebec" stroke-width="3"/>
  <path d="M-35-109q-22 5-21-7t18-8q12 2 12 11Z" fill="#f0f4e5"/>
  <path d="M6-104Q7-119 20-120L35-118Q39-107 28-104Z" fill="#c9e0e1"/>
  <path d="M-16-119Q-35-130-22-144Q-11-152 3-141Q15-130-4-118L-3-99H-17Z" fill="#f9a637"/>
  <path d="M-23-136Q-4-126 5-135" stroke="#fffada" stroke-width="6" fill="none"/>
  <path d="M29-81L36-96 53-91 51-81Z" fill="#8aaab2"/>
 </g>
 <path d="M-33-46L32-46 29 70Q24 85-25 80L-30 70Z" fill="#f6bd44"/>
 <path d="M-15-43V72H23L31-44" fill="#fff8db" stroke="none"/>
 <ellipse cy="-47" rx="36" ry="9" fill="#174d41"/>
 <path d="M-36-49Q0-39 36-49L35-32Q3-25-35-32Z" fill="#0e9066"/>
 <path d="M-34 68Q-5 76 30 67V80Q-8 90-32 80Z" fill="#106047"/>
 <path d="M-28-10Q-19-18-8-14L-6 54Q-13 66-36 60L-38 3Z" fill="#008863"/>
 <path d="M-29-4L-30 41M-17 0L-16 20" stroke="#fbe4a5" stroke-width="3"/>
 <path d="M13-24L12 59" stroke-width="6"/>
 <path d="M-31 23Q-30 14-20 15T-14 29L-16 53-34 54Z" fill="#ffda70" stroke-width="3"/>
 <path d="M24-33Q58 5 19 59" stroke="#104635" stroke-width="12" fill="none"/>
 <path d="M24-33Q58 5 19 59" stroke="#e48627" stroke-width="5" fill="none"/>
</g>
<g data-j="feet"></g>
      <g data-j="caseTravel" style="display:none" stroke-width="4.4">
 <ellipse cx="-4" cy="221" rx="59" ry="7" stroke="none" fill="#784025" opacity=".2"/>
 <g transform="rotate(-5 1 218)">
 <path d="M-27 138V91H7V141" stroke-width="8" stroke="#4d7071" fill="none"/>
 <rect x="-34" y="84" width="48" height="13" rx="6" fill="#34605e"/>
 <rect x="-45" y="204" width="15" height="16" rx="7" fill="#425961"/><rect x="9" y="204" width="15" height="16" rx="7" fill="#425961"/>
 <rect x="-54" y="125" width="90" height="85" rx="16" fill="#d65038"/>
 <rect x="-54" y="125" width="74" height="85" rx="16" fill="#ff8854"/>
 <path d="M-41 144V190M-26 144V190M-10 144V190M6 144V190" stroke="#d75939" fill="none" stroke-width="6"/>
 <path d="M-45 139Q-44 134 -35 134H-15" fill="none" stroke="#ffd4a1"/>
 <g transform="translate(-10 175) rotate(-17)">
 <rect x="-21" y="-15" width="42" height="30" rx="4" stroke="#fff4d5" fill="#61cddd" stroke-width="4"/>
 <circle cx="7" cy="-5" r="5" fill="#ffdd58" stroke="none"/>
 <path d="M-18 12V7L-7 -6L2 6L8 1L18 11Z" fill="#177f6b" stroke="none"/></g>
 <path d="M8 93L-3 119" fill="none" stroke="#78442f" stroke-width="3"/><rect x="-10" y="109" width="18" height="26" rx="4" fill="#ffdf58" transform="rotate(22 0 110)" stroke-width="3"/>
 </g>
</g>
<g data-j="body">
        <g data-j="downHood" style="display:none">
  <path d="M38 136Q21 156 42 175Q72 199 120 197Q168 199 198 175Q219 156 202 136Z" fill="#bb9063"/>
  <path d="M57 128Q39 122 36 135Q24 136 28 149Q22 159 34 165Q40 179 57 170L75 150ZM183 128Q201 122 204 135Q216 136 212 149Q218 159 206 165Q200 179 183 170L165 150Z" fill="#fff2d5"/>
</g>
<g data-j="sickPillow" style="display:none" stroke="#66526a" stroke-width="4.8">
 <path fill="#f4cba2" d="M25 69C9 30 32 17 64 35Q124 22 186 35Q229 13 220 68Q236 114 221 163C242 194 215 211 182 201L46 205Q-1 213 19 171Q4 130 25 69Z"/>
 <path fill="#fff8e9" d="M27 64C11 26 32 13 64 30Q124 17 186 30Q229 8 220 63Q236 109 221 158C242 189 215 206 182 196L46 200Q-1 208 19 166Q4 125 27 64Z"/>
 <path d="M31 40L51 54M32 59L45 64M209 41L192 57M204 63L194 67" stroke="#e4ceba" fill="none"/>
 <ellipse cx="121" cy="139" rx="94" ry="81" fill="#e6c8b4" stroke="none"/>
</g>
<circle data-j="skin" cx="120" cy="133" r="73"/>
        <path d="M52 151Q97 233 180 163Q162 205 119 203Q67 202 52 151" stroke="none" fill="#f6eae1"/>
        <g fill="#cfcbcd" opacity=".74" stroke="none">
          <ellipse cx="74" cy="110" rx="4" ry="3" transform="rotate(-48 74 110)"/><circle cx="83" cy="104" r="3.5"/>
          <circle cx="170" cy="103" r="3.5"/><circle cx="179" cy="110" r="3"/><circle cx="164" cy="95" r="3"/>
          <ellipse cx="92" cy="187" rx="4" ry="3"/><ellipse cx="106" cy="191" rx="4" ry="3"/><circle cx="113" cy="184" r="3"/>
        </g>
        <!-- The ends stay tucked under the visor and the flap in every pose. -->
        <g data-j="dimples" stroke="none" fill="#c5d5cf">
 <ellipse cx="66" cy="125" rx="3.6" ry="5"/><ellipse cx="175" cy="124" rx="3.6" ry="5"/>
 <ellipse cx="143" cy="184" rx="5" ry="4"/><ellipse cx="130" cy="190" rx="4.4" ry="3.5"/>
 <circle cx="156" cy="176" r="4"/><circle cx="83" cy="171" r="4"/><circle cx="97" cy="176" r="4"/>
 <ellipse cx="69" cy="160" rx="3.6" ry="4.6"/><circle cx="172" cy="160" r="4"/>
</g><g data-j="kit" style="display:none" stroke-width="4.5">
  <g data-j="kit0">
    <path fill="#ffabaf" d="M51 157Q119 178 189 157A73 73 0 0 1 51 157Z"/>
    <path fill="#df6676" stroke="none" d="M59 170Q110 217 179 170Q155 205 117 203Q79 202 59 170"/>
    <path d="M74 186Q102 198 131 194" stroke="#fff4d9" stroke-width="4" fill="none"/>
    <path fill="#fff8ee" stroke-width="3" d="M87 157L115 166L98 179L80 163ZM144 156L115 166L129 180L153 162Z"/>
    <path d="M115 168V186" stroke="#b44650" stroke-width="3"/>
    <circle fill="#fff5d5" stroke="none" cx="115" cy="178" r="3.5"/>
  </g>
  <g data-j="kit1">
    <path fill="#57e1d7" d="M51 157L85 162L113 175L147 162L189 157A73 73 0 0 1 51 157Z"/>
    <path fill="#118ea0" stroke="none" d="M57 167Q99 212 183 166Q155 205 117 203Q79 202 57 167"/>
    <path d="M67 178Q113 202 170 178" stroke="#fafddd" stroke-width="4" fill="none"/>
    <path d="M85 162L113 175L147 162" fill="none" stroke="#075967" stroke-width="9"/>
    <path d="M85 162L113 175L147 162" fill="none" stroke="#f6ffff" stroke-width="4.5"/>
  </g>
  <g data-j="kit2">
    <path fill="#e98237" d="M51 157Q119 178 189 157A73 73 0 0 1 51 157Z"/>
    <path d="M65 175L75 163L92 181L81 191Z M91 181L109 164L126 184L110 202Z" fill="#944027" stroke="none"/>
    <path d="M80 191L91 178L110 202L96 199Z M111 202L125 183L141 201Z" stroke="none" fill="#ffc34f"/>
    <path d="M73 167L100 201M103 165L131 198M118 166L90 197M141 170L114 202" fill="none" stroke="#ffdf95" stroke-width="2" stroke-dasharray="3 3"/>
    <path d="M79 158L110 178L147 158" fill="#fff4ce" stroke="#672f25" stroke-width="8"/>
    <path d="M79 156L110 174L147 156" fill="#fff4ce" stroke="#ffd467" stroke-width="4"/>
    <path d="M85 156L110 163L99 173L78 159ZM134 156L110 163L121 173L144 158Z" fill="#fff6dc" stroke-width="2.7"/>
  </g>
  <g data-j="kit3">
    <path fill="#e9cfaa" d="M48 156Q117 178 192 156C185 193 155 207 120 207S56 193 48 156Z"/>
    <path fill="none" d="M69 163Q116 181 170 163" stroke="#bd956b" stroke-width="4"/>
    <path fill="none" d="M59 176Q104 197 178 177M80 195Q109 206 154 195" stroke="#a67f58" stroke-width="4"/>
    <path d="M64 172Q81 181 95 181M91 195L102 197" stroke="#fff3d8" stroke-width="3"/>
    <path d="M108 169V203" stroke="#694f3d" stroke-width="9"/>
    <path d="M108 169V203" stroke="#f6e3c1" stroke-width="3"/>
    <rect x="103" y="166" width="10" height="13" rx="4" fill="#ffc552" stroke-width="3"/>
    <g fill="#fff2d5" stroke-width="3.7">
     <path d="M45 141Q55 137 61 146Q71 145 75 154Q89 153 92 163Q102 171 91 176Q81 179 76 171Q64 174 60 165Q58 172 49 165Q40 163 41 153Z"/>
     <path d="M195 141Q185 137 179 146Q169 145 165 154Q151 153 148 163Q138 171 149 176Q159 179 164 171Q176 174 180 165Q182 172 191 165Q200 163 199 153Z"/>
    </g>
    <path d="M58 158Q64 165 70 162Q76 170 83 168M182 158Q176 165 170 162Q164 170 157 168" stroke="#ddbd93" stroke-width="3.4" fill="none"/>
  </g>
</g>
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
        <g data-j="acorn" style="display:none" stroke="#572f19" stroke-width="4.7" stroke-linejoin="round">
 <path d="M137 154Q114 160 122 177Q127 192 149 199L155 203L162 197Q178 189 181 171L177 156Z" fill="#c46021"/>
 <path d="M126 166Q129 191 157 195Q174 180 175 168Z" stroke="none" fill="#f39b35"/>
 <path d="M138 177Q139 183 145 185" stroke="#ffe5a0" stroke-width="5" fill="none"/>
 <path d="M151 150Q150 141 159 140" fill="none" stroke-width="6"/>
 <path d="M118 163Q118 146 148 146Q179 145 184 159L183 167Q150 176 120 168Z" fill="#84452a"/>
 <path d="M127 157L135 162L142 155L151 162L159 155L168 161L174 154" stroke="#d1965c" stroke-width="3.2" fill="none"/>
 <path d="M155 145Q162 130 181 134Q178 150 155 145Z" fill="#87ae40" stroke="#2b5928" stroke-width="3.6"/>
</g>
<g data-j="wearyFace" style="display:none" stroke="#123d32">
  <g stroke="none" fill="#ffb19d">
    <ellipse cx="78" cy="139" rx="12" ry="7"/><ellipse cx="162" cy="139" rx="12" ry="7"/>
  </g>
  <path d="M73 140l2-4m4 5 2-4m77 3 2-4m4 5 2-4" stroke="#ea826f" stroke-width="2.4"/>
  <path d="M82 115Q90 117 97 111M143 111Q150 117 158 115" fill="none" stroke="#526052" stroke-width="3.6"/>
  <g data-j="wearyEyes" stroke="none" fill="#10372c">
    <path d="M86 125Q92 123 98 125V129Q98 136 92 136Q86 136 86 129ZM142 125Q148 123 154 125V129Q154 136 148 136Q142 136 142 129Z"/>
    <g fill="#fff9ec"><circle cx="91" cy="129" r="1.45"/><circle cx="147" cy="129" r="1.45"/></g>
  </g>
  <path data-j="wearyLids" fill="none" stroke-width="5"/>
  <path data-j="wearyMouth" fill="#73483f" stroke-width="4"/>
</g>
<g data-j="raceGlare" style="display:none" fill="#123b2b" stroke-width="5">
 <path d="M79 118L101 127M161 118L139 127" fill="none"/>
 <path d="M86 122Q83 136 94 135Q101 134 99 126ZM154 122Q157 136 146 135Q139 134 141 126Z" stroke="none"/>
 <path d="M92 126h1M150 126h1" stroke="white" stroke-width="3"/>
</g>
<g data-j="dizzyFace" style="display:none" stroke="#0b362a" stroke-width="5.3" fill="none">
 <path data-j="whirlOne" d="M93 127c3 -5 -3 -7 -6 -3c-5 6 4 13 10 9c11 -6 2 -21 -10 -16c-8 3 -10 13 -5 20"/>
 <path data-j="whirlTwo" d="M149 127c3 -5 -3 -7 -6 -3c-5 6 4 13 10 9c11 -6 2 -21 -10 -16c-8 3 -10 13 -5 20"/>
</g>
<g data-j="dizzyStars" style="display:none" fill="#ffdb36" stroke="#af601c" stroke-width="4">
 <path data-j="orbitA" d="M0 -21L6 -7L21 -6L10 5L13 20L0 12L-13 20L-10 5L-21 -6L-6 -7Z"/>
 <path data-j="orbitB" d="M0 -21L6 -7L21 -6L10 5L13 20L0 12L-13 20L-10 5L-21 -6L-6 -7Z"/>
 <path data-j="orbitC" d="M0 -21L6 -7L21 -6L10 5L13 20L0 12L-13 20L-10 5L-21 -6L-6 -7Z"/>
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
        <path data-j="armL"/><path data-j="armR"/><g data-j="sleeves" style="display:none" fill="#e9cfaa" stroke-width="4.8">
  <path fill="#fffdf8" data-j="tipL"/><path fill="#fffdf8" data-j="tipR"/><path data-j="puffL"/><path data-j="puffR"/>
  <g fill="none" stroke-width="3.2" stroke="#ae8559">
    <path data-j="cuffL"/><path data-j="cuffR"/>
  </g>
</g>

        <path data-j="hello" d="M7-11Q15 0 7 11M17-17Q28 0 17 17" fill="none" stroke="#12825c" stroke-width="4.5"/>
        <g data-j="visor">
        <g data-j="leaf" fill="#bbed36" stroke-width="4">
          <path d="M111 60Q106 12 165 15Q132 24 121 58Z"/>
          <path data-j="blade" d="M118 59Q142 20 177 39Q142 38 126 62Z"/>
        </g>
        <g data-j="travelHat" style="display:none">
 <path fill="#f4b543" d="M61 91Q67 44 114 45Q167 36 179 81L166 95L72 109Z"/>
 <path d="M75 74Q105 48 160 61M90 59Q118 50 145 54" fill="none" stroke="#ffe091" stroke-width="4"/>
 <path d="M66 75Q113 54 172 65L180 84L63 97Z" fill="#149e85" stroke-width="4"/>
 <path fill="#ffdb76" d="M33 106Q37 86 109 76Q192 64 207 86Q214 98 179 99Q126 83 63 111Q30 120 33 106Z"/>
 <path d="M43 104Q104 74 194 85" stroke="#fff3b4" stroke-width="4" fill="none"/>
 <g transform="translate(161 70) rotate(-13)" stroke-width="3.5">
  <path d="M-7 -7C-9 -23 11 -20 7 -7C24 -18 26 6 10 5C24 15 3 25 0 11C-5 25 -23 13 -10 4C-25 1 -19 -17 -7 -7Z" fill="#fa7550"/>
  <circle r="5.3" fill="#fff096" stroke="none"/>
 </g>
</g>
<g data-j="coolPatch" style="display:none">
 <rect x="82" y="78" rx="9" width="76" height="27" fill="#c2f6f4" stroke="#326566" stroke-width="4"/>
 <path d="M90 86H130M139 86H146" fill="none" stroke="#fffefa" stroke-width="4"/>
 <path d="M93 98H147" fill="none" stroke="#6acacb" stroke-width="3" stroke-dasharray="4 6"/>
</g>
<g data-j="usualCap"><path d="M63 85Q72 50 118 50Q164 49 177 81L167 94Q124 76 64 100Z" fill="#008653"/>
        <path d="M73 79Q96 62 137 66" fill="none" stroke="#48bf83" stroke-width="3"/>
        <path d="M111 73V57L129 62L113 67" fill="white" stroke="white" stroke-width="2.5"/>
        <path d="M52 103Q100 66 174 78Q185 79 186 91Q183 98 172 94Q118 80 60 111Q47 115 52 103Z" fill="#0a9d62"/></g><g data-j="caps" style="display:none">
 <g data-j="cap0">
  <path d="M63 85Q72 50 118 50Q164 49 177 81L167 94Q124 76 64 100Z" fill="#098460"/>
  <path d="M76 76Q91 62 115 63" fill="none" stroke="#58c793" stroke-width="4"/>
  <path d="M52 103Q100 66 174 78Q185 79 186 91Q183 98 172 94Q118 80 60 111Q47 115 52 103Z" fill="#ff9ca8"/>
  <path d="M59 102Q109 71 175 83" stroke="#ffead9" stroke-width="4" fill="none"/>
  <g transform="translate(149 66) rotate(10)" stroke-width="3.7">
   <path d="M-7 -8C-9 -23 10 -23 7 -8C20 -16 26 3 11 4C24 16 5 25 0 12C-6 25 -21 14 -11 4C-26 2 -20 -15 -7 -8Z" fill="#ffdde3"/>
   <circle r="5" stroke="#e77c57" stroke-width="2" fill="#ffbf39"/>
  </g>
 </g>
 <g data-j="cap1">
  <path d="M62 86Q70 49 118 49Q164 49 177 81L167 94Q124 76 64 100Z" fill="#fffef2"/>
  <path d="M69 79Q118 60 171 72L176 83L66 96Z" fill="#21c9c2" stroke="none"/>
  <path d="M104 70Q108 54 119 51M136 67Q134 56 125 51" stroke="#b0d7c9" stroke-width="3" fill="none"/>
  <path d="M52 103Q100 66 174 78Q185 79 186 91Q183 98 172 94Q118 80 60 111Q47 115 52 103Z" fill="#079cb2"/>
  <path d="M59 103Q109 70 175 83" stroke="#a6fff1" stroke-width="3.5" fill="none"/>
  <path d="M116 72V54L136 60L117 66" fill="#075d6f" stroke="#075d6f" stroke-width="2.8"/>
  <path d="M89 69h.2M96 66h.2M150 66h.2M157 69h.2" stroke="#328997" stroke-width="4"/>
 </g>
 <g data-j="cap2">
  <path d="M61 88Q68 48 119 48Q161 47 177 81L167 94Q124 76 64 100Z" fill="#da512b"/>
  <path d="M72 79Q82 60 105 58" fill="none" stroke="#ff9a4b" stroke-width="5"/>
  <path d="M94 77Q95 58 110 51M148 73Q144 56 131 51" stroke="#933323" stroke-width="3" fill="none"/>
  <path d="M52 103Q100 66 174 78Q185 79 186 91Q183 98 172 94Q118 80 60 111Q47 115 52 103Z" fill="#8a402b"/>
  <path d="M60 103Q110 71 177 84" stroke="#ffb550" stroke-width="3.5" fill="none"/>
  <path d="M117 72V55L137 61L118 67" fill="#fff5cb" stroke="#fff5cb" stroke-width="2.5"/>
 </g>
 <g data-j="cap3">
  <path fill="#dbb585" d="M48 106Q44 74 69 53C94 32 149 32 171 54Q195 74 192 106L176 110Q121 83 63 112Z"/>
  <path d="M78 69Q85 48 109 42M161 66Q154 48 131 42" fill="none" stroke="#a37850" stroke-width="3.2"/>
  <path d="M69 62Q79 51 92 49M101 48Q119 43 135 48" fill="none" stroke="#f8deb4" stroke-width="4"/>
  <g data-j="earLeft">
   <path fill="#e7c79c" d="M72 79Q50 74 44 91Q36 111 38 130C39 144 55 146 63 134Q68 125 68 103L77 91Z"/>
   <path d="M61 102Q60 133 49 133" stroke="#fff1cd" stroke-width="7" fill="none"/>
   <circle cx="49" cy="112" r="4.6" fill="#95603b" stroke="none"/>
  </g>
  <g data-j="earRight">
   <path fill="#e7c79c" d="M168 79Q190 74 196 91Q204 111 202 130C201 144 185 146 177 134Q172 125 172 103L163 91Z"/>
   <path d="M179 102Q180 133 191 133" stroke="#fff1cd" stroke-width="7" fill="none"/>
   <circle cx="191" cy="112" r="4.6" fill="#95603b" stroke="none"/>
  </g>
  <path fill="#fff0d1" d="M58 98Q46 92 53 82Q50 72 62 69Q68 60 79 63Q86 55 98 59Q108 52 118 57Q131 52 139 58Q151 54 159 61Q172 58 178 67Q190 68 187 81Q196 93 184 98Q178 106 164 101Q145 96 120 98Q93 96 76 102Q63 107 58 98Z"/>
  <path d="M61 91Q68 99 78 92Q87 95 94 90Q102 93 110 89M133 89Q145 93 151 90Q157 96 168 93Q176 98 181 91" fill="none" stroke="#e5c8a0" stroke-width="4"/>
  <path d="M68 78Q71 71 79 73M86 72Q90 67 96 68" stroke="#fffdf6" stroke-width="5" fill="none"/>
 </g>
</g>

        </g>
        <g data-j="rideFace" style="display:none">
  <g data-j="eyeA" stroke="none"><ellipse rx="6" ry="10" fill="#092c20"/><circle cx="-1.5" cy="-4" fill="white" r="1.9"/></g>
  <g data-j="eyeB" stroke="none"><ellipse rx="6" ry="10" fill="#092c20"/><circle cx="-1.5" cy="-4" fill="white" r="1.9"/></g>
  <g data-j="cheekA" stroke="none"><ellipse rx="10.2" ry="6.3" fill="#ffaf97"/><circle cx="-4" cy="-1" r="2" fill="#fff9de"/></g>
  <g data-j="cheekB" stroke="none"><ellipse rx="10.2" ry="6.3" fill="#ffaf97"/><circle cx="-4" cy="-1" r="2" fill="#fff9de"/></g>
  <path data-j="grin" d="M-9 0Q0 4 9 0Q0 18-9 0Z" fill="#ff9777" stroke-width="4"/>
  <g data-j="sprout" fill="#bbed36" stroke-width="4">
    <path d="M111 60Q106 12 165 15Q132 24 121 58Z"/>
    <path d="M118 59Q142 20 177 39Q142 38 126 62Z"/>
  </g>
  <path d="M57 93Q68 49 118 49Q171 49 182 94L172 99Q117 79 63 103Z" fill="#008653"/>
  <path data-j="seam" fill="none" stroke="#00623e" stroke-width="3"/>
  <path data-j="shineHat" d="M76 78Q96 62 137 66" fill="none" stroke="#48bf83" stroke-width="3"/>
  <path data-j="flagHat" d="M-6 7V-8L10-3L-5 2" fill="white" stroke="white" stroke-width="2.5"/>
  <path data-j="brim" fill="#079e62"/>
  <path data-j="brimLight" stroke="#52cc8c" fill="none" stroke-width="3"/>
</g>
<g data-j="newStuff" style="display:none" stroke-width="4.4">
 <g data-j="activity" style="display:none" stroke-width="4.2">
 <g data-j="deskJob">
  <g stroke="#123e34" fill="#bfe6d9" stroke-width="4.5">
   <rect x="61" y="112" width="49" height="33" rx="14" fill-opacity=".14"/>
   <rect x="129" y="112" width="49" height="33" rx="14" fill-opacity=".14"/>
   <path d="M110 123Q120 117 129 123M60 118L50 111M177 118L190 109" fill="none"/>
  </g>
  <path d="M74 200L153 193L195 215L83 221Z" fill="#6f9096"/>
  <path d="M80 204H166M95 211H178" stroke="#d6dfde" stroke-dasharray="5 4"/>
  <g fill="#fffdf6"><path data-j="keyLeft"/><path data-j="keyRight"/></g>
  <path d="M57 215L33 172Q30 165 38 165H122Q131 165 134 172L151 216Z" fill="#8db8bc" stroke="#123b3c" />
  <path d="M38 169H121Q128 169 133 177L139 190H49Z" fill="#b4d4d4" stroke="none"/>
  <path d="M55 214H198L194 222H63Z" fill="#cbe1df" stroke="#123b3c"/>
  <circle cx="94" cy="192" r="10" fill="#fff9d2" stroke="none"/>
  <path d="M93 197Q82 192 87 189Q92 189 93 197M93 194Q92 185 102 186Q100 193 93 194" fill="#0d7352" stroke="none"/>
 </g>
 <g data-j="butter" fill="#ffc13e" stroke="#815026" stroke-width="2.7">
  <path data-j="wingA" d="M0 0Q-21-23-20-6T-6 2Q-20 7-8 12Q-2 12 0 0Z"/>
  <path data-j="wingB" d="M0 0Q21-23 20-6T6 2Q20 7 8 12Q2 12 0 0Z"/>
  <path d="M0 7V-6M0-3L-5-10M0-3L6-10" fill="none"/>
 </g>
 <g data-j="wool">
  <path d="M157 180L175 213L193 203L174 173Z" fill="#ef7044"/>
  <path d="M49 162Q124 200 192 160Q206 173 188 186Q125 219 50 182Q37 173 49 162Z" fill="#ed6a45"/>
  <path d="M67 172L65 184M80 177L78 190M144 187L145 197M157 183L160 193M179 174L182 185" stroke="#ffe4a2" stroke-width="7"/>
 </g>
 <g data-j="fallingStar" fill="#e35826" stroke="#94411c" stroke-width="2">
  <path d="M0 8L-5 10L-4 6L-12 3L-9 2L-11-4L-4-2L-6-10L-2-7L0-14L3-7L7-10L5-1L12-5L10 1L13 3L5 6L6 10Z"/><path d="M0 14V-5"/>
 </g>
 <g data-j="warmDrink"><path d="M-47-13H-30Q-16-13-20 3Q-22 16-39 13" stroke="#153d35" stroke-width="9"/>
 <path d="M-42-13H-30Q-16-13-20 3Q-22 16-39 13" stroke="#fed379" stroke-width="4"/>
 <path d="M-84-20H-29L-34 22Q-54 31-79 22Z" fill="#ffb73e"/><ellipse cx="-56" cy="-20" rx="28" ry="6" fill="#704535" stroke="#fff1ca"/>
 <path d="M-58 12Q-79-2-64-5L-58-1Q-46-11-46-1Z" stroke="none" fill="white"/>
 <path data-j="vapor" d="M-64-32q6-9-1-16t0-15M-48-31q6-8-1-15" fill="none" stroke="#fff" stroke-width="6"/>
 <g fill="#fffdf8"><ellipse cx="-79" cy="3" rx="11" ry="12"/><ellipse cx="-33" cy="3" rx="11" ry="12"/></g>
 </g>
</g>
<g data-j="shades">
 <path d="M60 118L76 120Q95 117 115 122L125 122Q152 116 179 118L178 124Q171 145 150 143Q132 143 127 126H114Q108 145 91 143Q71 141 67 124H61Z" fill="#123b43"/>
 <path d="M78 129L86 124M87 136L102 124M138 130L147 123M147 136L160 125" stroke="#74c4c2" stroke-width="3.5"/>
 </g>
 <g data-j="forearms" fill="#fffdf8"><path/><path/></g><g data-j="held">
  <g data-j="mobilePet"><rect x="-25" y="-34" width="50" height="72" rx="9" fill="#256162"/>
   <rect x="-19" y="-28" width="18" height="13" rx="4" fill="#143831" stroke="none"/>
   <circle cx="-13" cy="-22" r="3.1" fill="#96dbdd" stroke="none"/><circle cx="-6" cy="-22" r="2.2" fill="white" stroke="none"/>
   <path d="M-7 6q-1-12 8-5q12-8 8 4l-9 9Z" fill="#ffdc6c" stroke="none"/>
  </g>
  <g data-j="snack"><path d="M-35 19L-10-23Q0-37 11-23L34 19Q42 31 27 33H-26Q-42 33-35 19Z" fill="#fffaf2"/>
   <path d="M-12 8H12V33H-12Z" fill="#22594e"/><path d="M-8 13V22" stroke="#39806b" stroke-width="3"/>
   <path d="M-11-8l3-2M9-3l2 3M-21 9l2 2M19 19l4 1" stroke="#d0c1a6" stroke-width="3.3"/>
  </g>
  <g data-j="journal"><path d="M0-16Q-29-30-49-22L-47 31Q-18 24 0 37Q16 25 47 31L49-22Q21-30 0-16Z" fill="#fff7db"/>
   <path d="M-46-22L-48-29Q-19-33 0-21Q17-33 47-29V-23M0-19V34" fill="#f1deb1" stroke-width="3"/>
   <path d="M-48-18Q-25-24 0-11Q22-23 48-18L46 34Q20 28 0 40Q-22 28-46 34Z" fill="#169271"/>
   <path d="M0-9V38M25-17V33" stroke="#ffda68" stroke-width="4"/>
   <path d="M-37-5L-18-3" stroke="#d7ffbf" stroke-width="4"/>
  </g>
  <g data-j="mitts"><ellipse cx="-30" cy="13" rx="13.5" ry="12" fill="#fffef7"/><ellipse cx="30" cy="13" rx="13.5" ry="12" fill="#fffef7"/></g>
 </g>
 <g data-j="phoneWave" fill="#fffdf8" style="display:none">
  <path transform="translate(240 0) scale(-1 1)"/><path stroke="none"/><path fill="none"/>
 </g>
 <g data-j="ping" fill="#ffd155" stroke="#855c23"><path d="M-10 5Q-5 0-7-7Q0-22 7-7Q6 0 11 5Z"/><path d="M0 9v1M-16 0q-2-7 1-9M16 0q2-7-1-9" fill="none" stroke-width="3"/></g>
</g>
<g data-j="ticket" style="display:none" stroke-width="3.7">
 <path d="M-18 0V-19Q-18 -22 -14 -22H19V9" fill="#fff9e1"/>
 <path d="M-11 -16H-3M3 -16H12" stroke="#f16a45" stroke-width="3"/>
 <rect x="-25" y="-10" width="47" height="56" rx="5" fill="#076a66"/>
 <g transform="translate(0 13)" fill="none" stroke="#ffd777" stroke-width="2.4">
 <circle r="11"/><ellipse rx="5" ry="11"/><path d="M-10 0H10M-8 18H8"/></g>
 <path d="M15 10C35 -6 41 22 25 29Q8 34 15 10Z" fill="#fffdf8"/>
</g>
<g data-j="duvet" style="display:none" stroke="#4d4869">
 <path fill="#969ede" d="M-2 196Q0 155 39 155Q131 177 201 151Q240 151 249 203Q251 225 219 225H21Q-8 225 -2 196Z"/>
 <path d="M26 174L16 219M69 181L66 220M116 185L115 220M166 180L170 220M208 170L221 220M4 197Q126 218 242 196" fill="none" stroke="#dce2ff" stroke-width="11" opacity=".57"/>
 <path fill="#fffbeb" d="M5 176Q5 147 35 150Q112 176 203 147C228 140 244 161 240 178Q116 212 5 176Z"/>
 <path d="M23 170Q113 198 222 169" stroke="#ddbfad" stroke-width="3.6" stroke-dasharray="8 9" fill="none"/>
 <path fill="#fffdf8" d="M43 152C48 133 78 144 77 160Q73 176 54 167Q39 163 43 152ZM195 152C192 134 160 146 163 161Q170 175 189 166Q200 162 195 152Z" stroke="#073624" stroke-width="4"/>
</g>
<g data-j="goodWish" style="display:none" fill="#f48270" stroke="#b44c49" stroke-width="3">
 <path d="M0 13C-29 -4 -10 -23 0 -10C10 -23 29 -4 0 13Z"/><path d="M-9 -6L-7 -8" stroke="white" fill="none"/>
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
          <g data-j="snowGrip" style="display:none" stroke-width="4.6">
  <path d="M48 144Q55 133 62 133Q70 122 78 127C87 133 84 145 74 152Q55 164 48 149Z"/>
  <path d="M175 141Q159 143 148 135Q133 119 127 132Q122 146 144 155Q158 160 175 155Z"/>
  <path fill="#e9cfaa" d="M47 137Q53 132 60 133Q68 141 70 155Q56 165 48 156Q41 148 47 137Z"/>
  <path fill="#e9cfaa" d="M151 137Q173 144 184 135Q200 141 190 154Q172 168 144 155Q143 146 151 137Z"/>
  <path fill="none" d="M54 136Q61 143 63 155M158 142Q152 146 152 156M176 143Q181 149 178 156" stroke="#ab8157" stroke-width="3.4"/>
</g>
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
    <g data-j="quilt" stroke="#995322" stroke-width="4" style="display:none">
 <path d="M15 192Q39 163 111 175Q215 159 230 199Q239 215 222 221Q150 232 17 223Q0 215 15 192Z" fill="#ffbf48"/>
 <path d="M13 205Q119 215 232 200M49 183L42 223M89 180L85 225M127 180V226M167 178L173 225M199 179L212 221" stroke="#ffe69c" stroke-width="9" fill="none"/>
 <path d="M20 182Q46 165 98 173Q185 164 220 180Q231 191 217 198Q99 185 24 200Q7 195 20 182Z" fill="#fff3c0"/>
 <path d="M107 180q-12-9-13 0q-1 5 13 10q14-6 12-11q-4-7-12 1" fill="#ed7354" stroke="none"/>
</g>
<g data-j="dream" stroke="#316760" fill="none" stroke-width="6" style="display:none">
 <path d="M0 0h13L0 15H15M14-28h19L14-9h21"/>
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
      return {points,fold,path:'M'+points[0]+' C'+points.slice(1).join(' '),tip:points[6]};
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
            function curlUp(p,t){
      const gate=(a,b)=>ease((t-a)/(b-a)),hold=(a,b,c,d)=>gate(a,b)-gate(c,d);
      const bump=(a,b)=>sin(PI*clamp((t-a)/(b-a)))**2;
      const anticipate=hold(.46,1.04,1.08,1.53);
      const tuck=hold(1.02,1.56,4.50,4.99);
      const feetIn=hold(1.16,1.58,4.56,4.96);
      const small=hold(1.24,1.66,4.54,5.04);
      const peek=hold(2.57,2.81,3.19,3.4);
      const release=hold(4.53,4.96,5.21,5.52);
      const g=clamp((t-4.55)/.62), hop=4*g*(1-g);
      const arcing=gate(1.66,2.74)-gate(3.27,4.39);
      const spin=arcing+.037*bump(2.65,3.04)-.044*bump(4.26,4.61);
      const wave=hold(5.26,5.61,6.04,6.34);
      const nudge=gate(.57,1.17)-gate(4.57,5.19);
      const wind=hold(1.66,1.95,2.31,2.67)-hold(3.27,3.61,3.98,4.36);
      const radius=34;
      const focus=1-hold(.05,.48,6.21,6.68);
      const recover=bump(5.09,5.39);
      Object.assign(p,{
        tuck,feetIn,wind,small,grip:focus,pan:sin(2.4*t),
        dx:39*nudge-2*PI*radius*spin,dy:14*ease(feetIn*2.6)*(1-(1-radius/73)*small)-24*hop,
        size:1-(1-radius/73)*small,shift:focus*3*sin(2.4*t),h:0,air:hop,
        tilt:focus*(-2+4*sin(2.4*t))+12*anticipate-360*spin-8*release+5*wave,
        tap:bump(.54,.96)*2,heel:bump(.78,1.22)*2,
        stretch:-.115*bump(.87,1.43)-.095*bump(4.36,4.72)+.11*bump(4.68,5.14)-.105*recover+.026*bump(5.36,5.71),
        leaf:-9*anticipate+19*release-12*recover+5*sin(4*t),blade:6*sin(7*t),
        a:18-16*anticipate-35*release,s:6-12*anticipate-19*release,
        b:21-11*anticipate-37*release-wave*(26+8*sin(16*t)),z:8-6*anticipate-24*release-wave*(24+11*sin(16*t)),
        happy:Math.max(hold(1.05,1.37,2.62,2.82),hold(3.16,3.42,4.97,5.22),wave),
        blink:bump(.56,.79)+bump(2.92,3.09),round:Math.max(peek,anticipate*.94),smile:.58+.38*release,
        gazeX:-5*anticipate+4*peek+4*focus,gazeY:-3*focus-2*peek,bag:6-7*tuck+11*release,
        sheen:bump(4.76,5.56),flare:hop,impact:recover*.79
      });
    }
    function finishCurl(p){
      const f=p.tuck||0,shrink=p.small||0;
      move(j.visor,`translate(120 ${70+12*f}) scale(${1-.23*f} ${1-.28*f}) translate(-120 -70)`);
      if(f)move(j.leaf,`translate(119 58) scale(1 ${1-.99*f}) rotate(${p.leaf+40*f}) translate(-119 -58)`);
      move(j.feet,`translate(120 ${210-39*(p.feetIn||0)}) scale(${1-.40*(p.feetIn||0)}) translate(-120 -210)`);
      attr(j.strap,'opacity',1-f);attr(j.bag,'opacity',1-f);
      attr(j.dimples,'opacity',f);
      if(f)move(j.bag,`translate(151 174) scale(${1-.61*f}) rotate(${p.bag}) translate(-151 -174)`);
      if(shrink){
        attr(j.shadow,'ry',7-3*shrink-2.5*p.air);
        attr(j.shadow,'opacity',.15+.12*shrink-.1*p.air);
      }
      const breeze=Math.abs(p.wind||0);
      show(j.wakes,breeze>.01);
      if(breeze>.01){
        attr(j.wakes,'opacity',breeze*.91);
        move(j.wakes,`translate(${120+p.dx} 182) scale(${Math.sign(p.wind)} 1)`);
      }
      const pop=p.sheen||0;
      if(pop>.01&&p.tuck!==undefined){
        move(j.sparkles,`translate(${p.dx} ${-16*p.air})`);
      }
    }

        function extraPose(p,mode,time,still){
      const holding=['lounge','lunch','evening'].includes(mode);
      const fun=holding||['locker','holiday','clock','vernal','amber','snowday'].includes(mode);
      show(j.phoneWave,mode==='lounge');show(j.newStuff,fun);if(!fun)return;
      const t=still?1:time%6, wave=(a,b,c,d)=>ease((t-a)/(b-a))-ease((t-c)/(d-c)),beat=sin(PI*t),sway=sin(PI*t/1.5);
      Object.assign(p,{prop:mode,holding,smile:.6,leaf:6*sway,stretch:.015*beat,blink:wave(1.6,1.7,1.75,1.87)+wave(4.9,5,5.04,5.15),tilt:2*sway});
            const work=mode==='evening',spring=mode==='vernal',fall=mode==='amber',winter=mode==='snowday';
      show(j.activity,work||spring||fall||winter);
      show(j.deskJob,work);show(j.butter,spring);show(j.wool,winter);show(j.fallingStar,fall);show(j.warmDrink,winter);
      if(work||spring||fall||winter){
        show(j.held,false);show(j.forearms,false);show(j.ping,false);show(j.shades,false);
        if(work){
          const scan=wave(1.2,1.64,2.4,2.92),weather=wave(3.21,3.72,4.15,4.68),nod=wave(4.61,4.89,5.27,5.68);
          const typing=1-scan-weather-nod;
          p.holding=true;p.smile=.28+.65*nod;p.happy=nod;p.tilt=-6*scan+7*weather+1.8*sway;
          p.gazeX=-8*scan+8*weather-3+2*beat*typing;p.gazeY=4-8*(scan+weather);
          p.stretch+=.022*nod*sin(t*12);p.leaf+=4*typing*sin(t*10);
          for(const [i,arm] of [j.keyLeft,j.keyRight].entries()){
            const sign=i?1:-1,y=190+typing*(4.8*sign*sin(23*t)+2*cos(t*17));
            attr(arm,'d',`M${120+sign*71} 147Q${120+sign*86} 183 ${120+sign*50} ${y+8}Q${120+sign*30} ${y+9} ${120+sign*35} ${y-10}L${120+sign*48} 161`);
          }
        }else if(spring){
          const rest=wave(.28,1.83,3.4,5.1);
          p.tilt=6*rest-3*sway;p.gazeX=7;p.gazeY=-7+5*rest;p.smile=.64;p.happy=wave(2.38,2.74,3.25,3.6);
          p.b=7-17*rest;p.z=4-10*rest;
          const wing=.62+.36*sin(22*PI*t/3);
          move(j.butter,`translate(${187+rest*28+12*sway*(1-rest)} ${33+rest*52+4*beat}) rotate(${18*sway}) scale(${wing} .9)`)
        }else if(fall){
          const catchLeaf=wave(.32,2.3,3.82,5.42);
          p.tilt=-4-7*catchLeaf;p.bag=7+12*beat;p.tap=1.15*Math.max(beat,0);p.heel=1.15*Math.max(-beat,0);p.h=2.5*beat*beat;p.gazeY=-7*catchLeaf;p.gazeX=-4*beat;p.round=catchLeaf;
          p.a=16-24*catchLeaf;p.s=10-23*catchLeaf;p.b=18-11*catchLeaf;
          move(j.fallingStar,`translate(${48+28*catchLeaf+9*sway} ${-1+catchLeaf*68}) rotate(${beat*27+24}) scale(${1.35*catchLeaf})`)
        }else{
          const sip=wave(.86,1.85,2.74,3.55);
          p.holding=true;p.happy=sip;p.gazeY=4;p.tilt=-3*sway;
          p.stretch+=.035*wave(3.65,4,4.32,4.85);
          move(j.warmDrink,`translate(175 ${180-18*sip}) rotate(${-4*sip})`);
          move(j.vapor,`translate(${2*sway} ${-6*beat})`);attr(j.vapor,'opacity',.6-.41*sip+.16*sway);
        }
        return;
      }

      show(j.shades,mode==='holiday');show(j.held,holding);show(j.snack,mode==='lunch');show(j.journal,mode==='evening');show(j.mobilePet,mode==='lounge');
      show(j.ping,mode==='lounge');
      show(j.forearms,holding&&mode!=='lounge');show(j.mitts,mode!=='lounge');
      if(holding){
        const book=mode==='evening',meal=mode==='lunch';
        const lift=meal?wave(.38,1.14,1.6,2.26)+wave(3.15,3.85,4.1,4.78):book?wave(.76,1.54,3.1,3.94):wave(.58,1.2,2.83,3.52);
        const chew=meal?wave(1.07,1.34,2.67,2.96)+wave(3.95,4.28,5.05,5.48):0;
        p.happy=meal?chew:book?wave(4.06,4.35,4.81,5.11):wave(3.51,3.93,4.37,4.87);
        p.tilt=(book?5*sin(t*PI*2/3):3*sway)-5*lift+chew*2.6*sin(t*17);
        p.stretch+=chew*.035*cos(17*t);p.round=meal?lift*.95:0;
        p.gazeX=book?5*sin(PI*t):1.4*sway;p.gazeY=4+lift*1.5;
        if(mode!=='lounge'){
          const width=book?43:29;
          Array.from(j.mitts.children).forEach((node,i)=>{attr(node,'opacity',1);attr(node,'cy',13);attr(node,'cx',i?width:-width)});
          const base=(book?180:181)-(meal?22:8)*lift,spin=book?4*sway:-4*lift,dim=book?.98:.96;
          move(j.held,`translate(${120+1.5*sway} ${base}) rotate(${spin}) scale(${dim})`);
          for(const [i,arm] of Array.from(j.forearms.children).entries()){
            const r=i?1:-1,x=120+1.5*sway+r*width*dim,y=base+13*dim+r*width*dim*sin(spin*PI/180);
            attr(arm,'d',`M${120+r*71} 150 Q${120+r*83} 182 ${x} ${y+9} L${x} ${y-9} Q${120+r*53} ${y-9} ${120+r*52} 162`);
          }
        }else{
          // A new assignment gets one greeting. Use elapsed time, never the six-second idle loop.
          const vow=cheer&&!still?ease((time-.2)/.5)-ease((time-1.48)/.6):0;
          const shake=vow*sin(PI*4*(time-.66));
          const reading=still?0:sin(time*1.16),breath=still?0:sin(time*1.72);
          const cycle=Math.max(0,time+(start-queueStart)/1000)%22;
          const lookUp=still||!queueKey?0:ease((cycle-1)/.72)-ease((cycle-4.9)/.86);
          artist.classList.toggle('speaking',!!queueKey&&!still&&cycle>=1.55&&cycle<6.25);
          const focus=Math.max(vow,lookUp);
          move(j.ping,`translate(214 ${61-3*vow}) rotate(${shake*14}) scale(${1.26+.16*vow})`);
          const px=120-20*vow,py=181-2*reading+3*lookUp;
          move(j.held,`translate(${px} ${py}) scale(.88)`);
          p.tilt=-1.7*reading-4*vow+2*lookUp;
          p.happy=vow*(ease((time-.52)/.36)-ease((time-1.29)/.36));
          p.gazeX=(1-focus)*2*reading+focus;p.gazeY=5-6*focus;
          p.smile=.45+.44*vow+.18*lookUp;p.stretch=.008*breath+.018*vow;
          const y=py+10;
          // The same contour wraps the phone, turns palm-down, then follows the ball's rim.
          const turn=ease(vow/.65),up=ease((vow-.23)/.77);
          const roll=ease((vow-.48)/.52);
          const waveArm=limb(1,23-19*roll+shake*3,0,105,0);
          // Let the tip swing further than the shoulder. Keep the end round in every pose.
          const a=.42-.98*roll+.44*shake,c=cos(a),s=sin(a);
          const palm=(l,r)=>[193+l*c-r*s,142+l*s+r*c];
          waveArm.points.splice(2,9,palm(13,-16),palm(23,-16),
            palm(32,-16),palm(39,-9),palm(39,0),palm(39,9),palm(32,16),palm(23,16),palm(13,16));
          const grasp=gripX=>[[191,149],[192,172],[gripX+23,y+8],[gripX+3,y+11],
            [gripX-5,y+12],[gripX-12,y+7],[gripX-12,y],
            [gripX-12,y-7],[gripX-7,y-11],[gripX+1,y-11],
            [gripX+13,y-11],[174,177],[175,166]];
          const held=grasp(px+20);
          const down=[[192,141],[195,155],[199,168],[196,180],
            [194,189],[188,193],[180,193],[172,193],[166,187],[165,179],
            [164,172],[164,166],[162,162]];
          const arm=waveArm.points.map((pt,i)=>pt.map((n,k)=>mix(mix(held[i][k],down[i][k],turn),n,up)));
          const outline=pts=>'M'+pts[0]+' C'+pts.slice(1).join(' ');
          const [left,fill,edge]=j.phoneWave.children;
          attr(left,'d',outline(grasp(240-px+20)));
          const path=outline(arm);
          // Extend the fill under the shoulder to cover the original circle's stroke.
          attr(fill,'d',path+' L'+mix(arm[12][0],174,up)+' '+mix(arm[12][1],142,up)+'Z');
          attr(edge,'d',path);
        }

      }else if(mode==='locker'){
        const warm=wave(.21,.82,1.51,2.04)+wave(2.87,3.4,4.34,4.93);
        p.a=23-43*warm;p.b=22-42*warm;p.s=8-25*warm;p.z=10-27*warm;
        p.tilt+=warm*sin(PI*t*2/3)*12;p.stretch+=.067*warm;p.happy=warm;p.heel=warm*1.2;p.smile=.9;
      }else if(mode==='holiday'){
        const hello=wave(.7,1.31,3.23,3.82);
        p.tilt=-8+4*sway+5*hello;p.b-=hello*(27+8*sin(11*t));p.z-=hello*(28+7*cos(11*t));
        p.heel=.6+.6*beat;p.tap=.6-.6*beat;p.smile=.85;p.leaf=12*sway;
        move(j.shades,`translate(0 ${wave(4.06,4.51,5.18,5.85)*15})`);
      }else{
        const look=wave(.32,1.09,2.52,3.3)+.73*wave(4.16,4.65,5.09,5.55);
        p.tilt=-13*look+2*sway;p.gazeX=-7*look;p.gazeY=-4*look;p.round=look;
        p.a-=look*21;p.s-=look*22;p.question=look;p.q=.86+.07*beat;p.tap=look*(1+cos(t*13));
      }
    }

    function sprintPose(p,time,still){
      const elapsed=stopStarted==null||still?0:Math.max(0,time-stopStarted);
      const brake=clamp(elapsed/.34);
      const u=(time-elapsed+.34*(brake-brake*brake+brake**3/3))%10;
      const skid=holdSkid(elapsed);
      function holdSkid(v){return 40*ease(v/.18)-24*ease((v-.18)/.185)}
      const power=1-ease(elapsed/.245);
      const press=sin(PI*clamp(elapsed/.26))**2;
      const recover=sin(PI*clamp((elapsed-.21)/.16))**2;
      // The lane covers exactly 60 road marks and 24 complete rotations per loop.
      const t=u/10,theta=2*PI*t,tracking=30+16*sin(2*theta)+6*sin(5*theta),dx=tracking+skid;
      const radius=432/(2*PI),size=radius/73;
      // Drive the wheel and the scenery from one ground distance. 2.4 turns/s on average.
      const delta=10368*t+29*sin(5*theta);
      const distance=delta-(tracking-30);
      const spin=delta/radius*180/PI;
      // Let friction stop the ball at its actual angle, including taps near a full turn.
      const angle=spin+13*press-7*recover;
      followTail(120+dx);
      Object.assign(p,{tuck:1,feetIn:1,small:1,size,dx,air:0,dy:14*size,
        tilt:angle,stretch:-.185*press+.075*recover,h:4*recover,shift:0,leaf:0,bag:0,
        smile:.6,blink:0,happy:0,gazeX:0,gazeY:0,round:0,wind:0,grip:0,heel:0,tap:0});
      const trans=(node,x,y=0)=>move(node,`translate(${x} ${y})`);
      const phase=distance/10368;
      trans(j.raceClouds,-25*sin(theta));
      trans(j.raceHills,-(phase*1080%360));
      trans(j.raceTrees,-(phase*6210%270));
      attr(j.raceDashes,'stroke-dashoffset',-distance);
      attr(j.raceGrass,'stroke-dashoffset',-phase*43*270);
      const positions=[8,560,1130,1676,2194],widths=[.93,1.06,.91,.95,1.04],heights=[.91,.87,.92,.91,.86];
      for(let i=0;i<5;i++){
        const auto=j['raceAuto'+i];
        const x=positions[i]-2700*t+(.78*(tracking-30-29*sin(5*theta)))+27*sin(theta+i*1.74);
        const cx=x+2700*Math.ceil((-600-x)/2700);
        const visible=cx<510;
        show(auto,visible);
        if(!visible)continue;
        move(auto,`translate(${cx} ${77-99*heights[i]}) scale(${widths[i]} ${heights[i]})`);
        move(j['carHull'+i],`translate(0 ${1.3*sin(31*theta+i)}) rotate(${.64*sin(19*theta+i)} 0 65)`);
        const travel=10368*.78-2700,cycles=Math.round(travel/(widths[i]*29*2*PI));const turn=(x+distance*.78)/travel*360*cycles;
        move(j['wheelNear'+i],'rotate('+turn+')');
        move(j['wheelFar'+i],'rotate('+turn+')');
      }
      attr(j.rushStreaks,'opacity',.62*power);
      for(let i=0;i<12;i++){
        const frac=(phase*(10+i%4*3)*1000+171*i)%1000;
        trans(j.rushStreaks.children[i],410-frac,[-52,44,165,190,237,133,264,214,-23,181,284,114][i]);
      }
      const x=120+dx;
      show(j.skid,elapsed>0&&elapsed<.40);
      if(elapsed>0){
        trans(j.skid,x,220);
        attr(j.skid,'opacity',Math.max(press,1-ease((elapsed-.20)/.20)));
        attr(j.skidLines,'stroke-dashoffset',(1-ease(elapsed/.18))*117);
      }
      move(j.turboTrail,`translate(${x} 152) scale(${.78*power+.04*sin(35*theta)*power} .88)`);
      attr(j.turboTrail,'opacity',.85*power);
      for(let i=0;i<8;i++){
        const a=(phase*27+i*.125+elapsed*.96)%1,dy=(i%3)*10+14;
        const part=j.puffTrail.children[i];
        move(part,`translate(${x-58-a*193} ${218-dy*a*a}) scale(${.46+.88*a})`);
        attr(part,'opacity',(.67*power+press*.9)*(1-a*a));
      }
    }



    function companion(p,mode,t,still){
      extraPose(p,mode,t,still);
      const cycle=(k,period)=>sin(t*2*PI/period+k);
      const pulse=(v,a,b,d)=>ease((v-a)/d)*ease((b-v)/d);
      const sleepy=mode==='resting',walk=mode==='hauling';
      show(j.quilt,false);show(j.pillow,false);show(j.dream,sleepy);show(j.luggage,walk);
      const svg=host.firstElementChild,ride=mode==='commute';
      show(j.raceWorld,mode==='sprint');show(j.raceGlare,false);
      if(mode==='sprint'){
        attr(svg,'viewBox','-388 -153 720 546');
        sprintPose(p,still?0:t,still);return;
      }
      attr(svg,'viewBox',walk?'-85 -39 330 278':'-12 -32 264 264');
      if(mode==='vacation'||mode==='recovery'){
        const travel=mode==='vacation', u=still?1.8:t%8, breath=sin(u*PI/2), lookUp=pulse(u,.78,4.55,.9),wave=pulse(u,4.8,7.55,.52);
        if(travel){
          const check=pulse(u,.08,1.2,.39),lift=wave*sin(2*PI*(u-4.8)/1.08);
          Object.assign(p,{leaf:8*sin(PI*u)+5*wave,tilt:-4*lookUp+4*wave+2*breath,stretch:.019*breath+.035*wave,
            gazeX:5*lookUp*(1-2*ease((u-1.65)/1.38))+3*check,gazeY:-6*lookUp+4*check,smile:.82,round:lookUp*.62,blink:pulse(u,1.15,1.46,.145)+pulse(u,4.31,4.59,.12),
            happy:wave,a:8,b:18-5*wave-4*lift,s:3,z:4-4*wave-2*lift,r:95,w:98+9*wave-6*check,bag:0,heel:wave*(1+sin(4*PI*u))*.9,
            passportAngle:14-14*check-11*wave-16*wave*sin(2*PI*(u-4.8)/1.08-.23)});
        }else{
          const peek=pulse(u,4.23,6.68,.83),nod=pulse(u,6.29,7.82,.72),sigh=pulse(u,1.18,2.97,.71);
          const open=peek*(1-pulse(u,5.35,5.94,.28));
          Object.assign(p,{leaf:3*breath+6*nod,tilt:-9+1.15*breath+3.8*peek-2*nod,stretch:-.035+.013*breath-.011*sigh,
            h:3+1.6*breath-2.6*nod-1.8*sigh,smile:0,happy:0,blink:0});
          move(j.wearyFace,'translate(0 '+(1.7*nod-1.1*peek)+')');
          const curve=5-7*open;
          attr(j.wearyLids,'d','M82 126q9 '+curve+' 19 -1M139 125q10 '+(curve+1)+' 19 1');
          move(j.wearyEyes,'translate(120 125) scale(1 '+(.01+.99*open)+') translate(-120 -125)');
          attr(j.wearyMouth,'d','M114 148Q120 '+(141+2*sigh)+' 126 148Q120 '+(141+13*sigh)+' 114 148Z');
          move(j.duvet,`translate(120 ${196-3*breath-5*nod}) rotate(${-(p.tilt*.9)}) scale(1 ${1+.016*breath}) translate(-120 -196)`);
          const float=((u+2.06)%4)/4;
          move(j.goodWish,`translate(${214+6*sin(2*PI*float)} ${76-50*float}) scale(${.66+.28*sin(float*PI)})`);
          attr(j.goodWish,'opacity',.68*sin(float*PI));
        }
        return;
      }

      if(sleepy){
        const u=still?.63:t%8,breath=cycle(.1,8/3),ramp=(a,b)=>ease((u-a)/(b-a));
        const wake=ramp(2.18,3.14)-ramp(6.7,7.54);
        const rise=ramp(2.85,3.98)-ramp(6.16,7.24);
        const extendL=ramp(2.97,4.23)-ramp(5.89,6.97);
        const extendR=ramp(3.06,4.37)-ramp(5.78,6.86);
        const stretchL=ramp(3.26,4.65)-ramp(4.94,5.96);
        const stretchR=ramp(3.41,4.78)-ramp(5.04,6.13);
        const yawn=ramp(3.43,4.58)-ramp(5.04,5.78);
        const brace=ramp(2.61,3.08)-ramp(3.08,3.63);
        const settle=ramp(5.23,5.69)-ramp(5.69,6.19);
        Object.assign(p,{restBall:1,rise,extendL,extendR,
          a:12-38*stretchL,s:6-22*stretchL,r:96+11*stretchL,b:13-39*stretchR,z:7-23*stretchR,w:96+11*stretchR,
          dy:14*(1-rise),tilt:-14*(1-wake)+1.65*breath+3.7*cycle(.4,1.6)*wake,
          stretch:-.025*(1-wake)+.018*breath+.098*yawn-.083*brace-.04*settle,leaf:6*breath+10*brace-10*yawn+9*settle,
          happy:Math.max(1-wake,yawn),round:yawn,smile:.08+wake*.61,blink:pulse(u,5.82,6.09,.12),
          gazeX:3*cycle(0,2),gazeY:1.5*breath});
        const zz=still?.35:(t%2.35)/2.35;
        attr(j.dream,'opacity',(1-wake)*sin(zz*PI));
        move(j.dream,`translate(${198+8*sin(zz*PI)} ${86-51*zz}) scale(${.88+.38*zz})`);
      }
      if(ride){
        // A look has a fast eye movement, a slower turn, a tracking phase and a soft return.
        const s=still?0:t, u=s%12, take=Math.floor(s/12)%3;
        const ramp=(v,a,b)=>ease((v-a)/(b-a));
        const watch=(v,a,b,c,d)=>ramp(v,a,b)-ramp(v,c,d);
        const beats=[
          [[1.02,1.78,1.89,3.92,.97],[1.93,3.94,4.18,5.06,-.48],[5.98,6.57,6.68,7.36,.22],[8.74,9.42,9.79,10.73,.53]],
          [[.69,1.35,1.65,2.82,-.45],[3.6,4.22,5.11,6.43,.79],[5.47,6.46,6.82,7.49,-.32],[8.97,9.89,10.02,11.25,.33]],
          [[1.25,2.09,2.19,3.33,.38],[4.25,5.14,5.55,6.77,.96],[5.75,6.67,7.48,8.26,-.46],[9,9.55,9.69,10.24,-.18]]
        ][take];
        const pose=v=>beats.reduce((sum,[a,b,c,d,target])=>sum+target*watch(v,a,b,c,d),0);
        const turn=pose(u),lead=pose(u+.17)-turn,lag=turn-pose(u-.15);
        const up=watch(u,1.10,1.89,2.16,3.72)+.49*watch(u,8.62,9.41,9.55,10.61);
        const down=watch(u,3.33,4.03,4.29,5.01)+.46*watch(u,6.5,6.87,7.05,7.7);
        const glance=beats.reduce((sum,[a,b,c,d,target])=>sum+target*watch(u,a-.26,a-.08,a+.07,b+.1),0);
        const blinkAt=[[.64,4.49,6.87,7.16,10.42],[2.33,3.38,6.91,9.05],[1.04,3.51,7.8,8.24,10.89]][take];
        const blink=blinkAt.reduce((v,a)=>Math.max(v,watch(u,a-.068,a,a+.019,a+.129)),0);
        const breathe=sin(s*PI*.5), rock=sin(s*PI*5/6),rumble=sin(s*PI*2.5+.3)+.38*sin(s*PI*13/3);
        const delight=watch(u,4.94,5.21,5.62,5.97)+.72*watch(u,10.7,11.08,11.16,11.69);
        const look=turn+.022*rock+.016*sin(s*PI*7/6)+.13*lag;
        Object.assign(p,{passenger:1,turn:look,gaze:.95*glance+1.13*lead-.53*lag-.38*down,dy:14,blink,
          elevation:4.8*up-3.9*down+.62*breathe,joyEyes:delight,curious:up,
          tilt:-6.1*turn+1.5*rock+.53*rumble-7*lag-3.8*up+5*down+3.6*delight,
          dx:5*turn+1.45*rock+1.1*breathe,stretch:.017*breathe+.008*rumble-.04*down+.03*delight,
          happy:0,leaf:18*lag+4.6*rock+2.8*rumble+4*down});
      }
      if(walk){
        // The supporting foot and the floor follow the same distance, including changes of pace.
        const sec=still?0:t, travel=sec+.048*sin(sec*PI/2)+.033*sin(sec*PI/3);
        const gait=travel%1,phase=2*PI*gait,pace=still?0:sin(phase),lift=pace*pace,delay=still?0:sin(phase-.45);
        const nod=pulse(sec%6,2.38,3.88,.5);
        Object.assign(p,{stepCycle:gait,travel,h:lift*3.5,tilt:5+2*pace-3*nod,shift:2.1*pace,
          leaf:-6-8*delay,blade:4*pace,bag:5+4*delay,smile:.6+.28*nod,stretch:.012*cos(phase*2),
          a:3+2*pace,s:3+1.7*delay,r:93,b:20-15*pace,z:5-7*pace,w:96,gazeX:4+1.1*pace+3*nod,
          blink:pulse(sec%4,1.5,1.73,.1),gazeY:1.2*delay-2*nod});
        move(j.luggage,`translate(${16+3*pace} ${115-4*lift+delay*1.5}) rotate(${-14+4*delay})`);
        move(j.irons,'rotate('+(-3*delay)+' 0 -35)');
      }

      if(mode==='tumble'||mode==='ranging'){
        const uDay=still?0:(t+(mode==='tumble'?7.8:0))%14.48;
        if(uDay>=7.8){curlUp(p,uDay-7.8);return}
        t=uDay;
        const u=t%7.8,focus=still?1:1-pulse(u,3.58,7.42,.67),sweep=sin(2.4*t);
        p.grip=focus;p.pan=sweep;
        p.tilt=focus*(-2+4*sweep)+(1-focus)*(3+2*cycle(0,2.1));
        p.shift=focus*3*sweep;p.gazeX=focus*4;p.gazeY=-3*focus;p.smile=.2+.56*(1-focus);
        p.a=18;p.s=6;p.b=21;p.z=8;
        const wave=pulse(u,4.38,6.53,.43)*(1-focus);
        p.b-=wave*(19+6*sin(11*t));p.z-=wave*(26+7*sin(11*t));p.happy=wave;
        p.leaf=5*cycle(0,2.4)-p.tilt*.6;p.waveLines=0;
        const season=Number(host.closest('.P')?.dataset.season||0);
        if(!still){
          const breeze=pulse(u,1.1,3.35,.72);
          p.leaf+=breeze*[10,5,13,6][season]*sin(6*t);
          if(season===0){p.tilt-=3*wave;p.b-=5*wave;}
          if(season===1){p.tilt+=3*breeze;p.z+=3*wave*sin(13*t)}
          if(season===2){p.tilt-=3*breeze;p.a-=9*wave;p.s-=4*wave}
          if(season===3){p.stretch-=.027*breeze;p.heel=wave*1.4;p.tilt+=wave*3;p.w+=10*wave;p.b-=5*wave;p.winterWave=wave;}
        }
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
      const left=limb(-1,p.a,p.s,p.r,p.holding?1:Math.max(grip,p.tuck||0),club);
      const right=limb(1,p.b,p.z,p.w,p.holding?1:Math.max(grip,p.tuck||0),club,p.shade);
      attr(j.armL,'d',left.path);
      attr(j.armR,'d',right.path);      if(p.passportAngle!==undefined){
        // Attach the passport at the center of the waving mitten, in body coordinates.
        const gripX=right.tip[0]-8,gripY=right.tip[1]-2;
        move(j.ticket,'translate('+gripX+' '+gripY+') rotate('+p.passportAngle+') translate(-24 -17)');
      }
      if(initial==='P'){
        const padded=(state==='ranging'||state==='tumble')&&host.closest('.P')?.dataset.season==='3';
        show(j.hands,!padded);show(j.snowGrip,padded);
        show(j.sleeves,padded&&left.fold<.98);
        if(padded&&left.fold<.98){
          for(const [arm,id] of [[left,'L'],[right,'R']]){
            const q=arm.points, close=1-arm.fold;
            const x=(q[0][0]+q[12][0])/2, y=(q[0][1]+q[12][1])/2;
            const dx=q[6][0]-x, dy=q[6][1]-y;
            const angle=Math.atan2(dy,dx)*180/PI;
            const c=Math.max(13,Math.hypot(dx,dy)-10);
            const local='translate('+x+' '+y+') rotate('+angle+') scale('+(close*(.8+.2*close))+' '+Math.sqrt(close)+')';
            const tip=j['tip'+id], sleeve=j['puff'+id], seam=j['cuff'+id];
            for(const node of [tip,sleeve,seam])move(node,local);
            attr(tip,'d',`M${c-4} -14 C${c+18} -15 ${c+18} 15 ${c-4} 14Z`);
            attr(sleeve,'d',`M-5 -16 Q1 -24 ${c-3} -19 Q${c+2} -18 ${c+1} -11 Q${c-2} 0 ${c+1} 11 Q${c+2} 18 ${c-3} 19 Q1 24 -5 16 Q-12 0 -5 -16Z`);
            attr(seam,'d',`M${c-6} -16 Q${c-10} 0 ${c-6} 16`);
          }
        }
      }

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
    let cheer=false, state=initial, start=performance.now(), visible=false, frame=0, last=-1;
    let previous=null, current=null, direction=1;
    let stopStarted=null,tail=null,tailCenter=150;
    function measureTail(){
      const label=host.parentElement.querySelector('b');
      if(!label||state!=='sprint'||!host.clientWidth)return;
      const box=host.getBoundingClientRect(),bubble=label.getBoundingClientRect();
      tail={label,offset:(box.left-bubble.left)/bubble.width,ratio:box.width/bubble.width};
      followTail(tailCenter);
    }
    function followTail(x){
      tailCenter=x;if(!tail||!tail.ratio)return;
      const fraction=tail.offset+tail.ratio*(388+x)/720;
      tail.label.style.setProperty('--tip-x',Math.max(11,Math.min(89,100*fraction)).toFixed(2)+'%');
    }
    if(initial==='P'){
      const resize=new ResizeObserver(measureTail);
      resize.observe(host);resize.observe(host.parentElement);resize.observe(host.closest('.field')||host);window.addEventListener('resize',measureTail);
      host.brakeAtTap=()=>{stopStarted=Math.max(0,(performance.now()-start)/1000)};
    }

    let nextExercise=Infinity,exerciseStart=0,exerciseIndex=Math.random()<.5?0:1,active='';
    function resetExercise(now){
      active='';
      delete host.dataset.exercise;
      nextExercise=state==='listen'||state==='welcome'?now+7500+Math.random()*4000:Infinity;
    }
    function paint(now){
      const t=Math.max(0,(now-start)/1000), still=reduce.matches&&!(state==='tumble'&&t<6.68);
      if(state==='dizzy'&&(still||t>=2.6)){
        state='listen';resetExercise(now);
      }
      const value=sample(state==='dizzy'?'listen':state,still?.43:t,still);
      const dizzy=state==='dizzy',weight=dizzy?1-ease((t-1.65)/.88):0;
      if(dizzy){
        previous=null;
        const sway=sin(8*t+.7)*weight, sway2=sin(8*t+.12)*weight;
        const slam=sin(PI*clamp(t/.33))**2;
        value.tilt+=sway*(15+12*Math.exp(-4*t));
        value.stretch+=.048*sway2-.14*slam;
        value.shift+=7*sway2;
        value.a-=14*weight+10*sway;value.b-=20*weight-13*sway;
        value.s-=13*weight+9*sway2;value.z-=13*weight-11*sway2;
        value.leaf-=19*sway2;value.bag+=12*sway2;
        value.tap+=1.4*Math.max(sway,0);value.heel+=1.4*Math.max(-sway,0);
      }

      if(initial==='P'){
        companion(value,state,still?.43:t,still);previous=null;
        attr(j.happy,'d',state==='resting'?'M83 126q9 12 18 0m38 0q9 12 18 0':'M83 131q9-17 18 0m38 0q9-17 18 0');
      }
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
      draw(value);finishCurl(value);if(value.holding){attr(j.strap,"opacity",0);attr(j.bag,"opacity",0)}
      const passenger=!!value.passenger,rest=!!value.restBall;
      show(j.rideFace,passenger);show(j.look,!passenger);show(j.visor,!passenger);
      show(j.strap,!passenger&&!rest);show(j.bag,!passenger&&!rest);
      show(j.feet,!passenger);show(j.armL,!passenger);show(j.armR,!passenger);
      if(passenger||rest){
        attr(j.shadow,'rx',55);attr(j.shadow,'opacity',.24);
        attr(j.dimples,'opacity',.83);
      }
      if(rest){
        const f=value.rise;
        for(const [i,foot] of feet.entries()){
          const sign=i?1:-1;
          const sy=.03+.97*f,sx=.05+.95*Math.sqrt(f);
          const y=220-value.dy-10.8*sy;
          move(foot,`translate(${120+sign*27*f} ${y}) rotate(${sign*4*f}) scale(${sx} ${sy})`)
        }
        for(const [arm,side,amount,ang,sw,len] of [[j.armL,-1,value.extendL,value.a,value.s,value.r],[j.armR,1,value.extendR,value.b,value.z,value.w]]){
          const pose=limb(side,ang,sw,len,1-amount,null);
          attr(arm,'d',pose.path)
        }
      }
      if(passenger){
        const turn=value.turn,theta=turn*1.077,eyes=(1-.945*value.blink)*(1-.92*value.joyEyes);
        const level=value.elevation,lift=value.joyEyes;
        const project=(node,az,y,width,sy=1,glance=0)=>{
          const angle=theta+az+glance;
          const size=clamp((cos(angle)-.105)/(width-.105));
          move(node,`translate(${120+68*sin(angle)} ${y-level}) scale(${Math.max(.001,size)} ${sy})`);
        };
        project(j.eyeA,-.42,128-1.35*value.curious,.91,eyes,.117*value.gaze);
        project(j.eyeB,.42,128-1.35*value.curious,.91,eyes,.117*value.gaze);
        project(j.cheekA,-.655,142-lift*3,.79);project(j.cheekB,.655,142-lift*3,.79);
        project(j.grin,0,142,.83,1);
        const radius=8.6-4.1*value.curious+1.7*lift;
        attr(j.grin,'d',`M${-radius} 0Q0 ${5-13*value.curious} ${radius} 0Q0 ${15+10*lift-5*value.curious} ${-radius} 0Z`);
        move(j.sprout,`translate(${6*turn} ${-.35*level}) rotate(${value.leaf-17*turn} 119 58)`);
        move(j.flagHat,`translate(${118+44*turn} ${65+5*Math.abs(turn)-.48*level}) scale(${1-.55*Math.abs(turn)} 1)`);
        move(j.shineHat,`translate(${-turn*6} 1)`);
        attr(j.seam,'d',`M${89+turn*32} ${56-turn*6} Q${70+turn*58} 71 ${74+turn*59} 91`);
        const right=Math.max(0,turn), left=Math.max(0,-turn),edge=52-32*left;
        attr(j.brim,'d',`M${edge} ${103-right*6-12*left} Q${100+20*turn} ${66+7*right} ${174+29*right} ${78+10*right+6*left} C${189+35*right} ${80+10*right} ${189+26*right} ${98+11*right} ${172+8*right} ${94+7*right+4*left} Q${119+14*turn} ${80+9*right} ${60-29*left} ${111-6*left} Q${47-34*left} ${115-6*left} ${edge} ${103-right*6-12*left}Z`);
        attr(j.brimLight,'d',`M${116+30*turn} ${83+5*right} Q${148+31*turn} ${78+10*right} ${176+26*turn} ${84+9*right}`);
        for(const node of [j.brim,j.brimLight])move(node,'translate(0 '+(-.75*level)+')');
        const second=j.sprout.lastElementChild;
        move(second,'rotate('+(value.leaf*.52+5*lift)+' 119 58)');

      }
      show(j.acorn,value.prop==='amber');
      if(value.prop==='amber'){
        show(j.bag,false);
        move(j.acorn,'translate(158 180) rotate('+(value.bag*.9)+') scale(.81) translate(-151 -169)');
      }
      if(value.stepCycle!==undefined){
        const lane=host.closest('.field')?.querySelector('.vista > svg');
        if(lane){
          const z=value.travel%12;
          for(const [group,k] of [['hall',16],['carts',24],['lane',30]]){
            const strip=lane.querySelector('[data-depth='+group+']');
            if(strip)move(strip,'translate('+(-k*z)+' 0)');
          }
          const speed=30*(lane.clientWidth/378)*330/Math.max(1,host.clientWidth);
          for(const [i,foot] of feet.entries()){
            const side=i?1:-1,c=(value.stepCycle+.5*i)%1;
            const a=clamp(2*c-1),swing=a*a*(3-2*a),lift=sin(PI*a)**2;
            const x=120+side*27+speed*(.25-c+swing);
            const y=210-12*lift;
            move(foot,`translate(${x} ${y}) rotate(${15*sin(2*PI*a)*lift}) scale(${1-.075*lift} ${1+.04*lift})`)
          }
        }
      }

      if(initial==='P'){
        const field=state==='ranging'||state==='tumble';
        const suit=field?Number(host.closest('.P')?.dataset.season||0):-1;
        if(j.caps.dataset.outfit!==String(suit)){
          j.caps.dataset.outfit=suit;
          show(j.downHood,suit===3);
          j.armL.style.visibility=j.armR.style.visibility=suit===3?'hidden':'';
          show(j.usualCap,!field);show(j.caps,field);show(j.kit,field);
          for(let i=0;i<4;i++){
            show(j['kit'+i],suit===i);show(j['cap'+i],suit===i);
          }
        }
        if(field){
          const curl=value.tuck||0;
          if(suit===3){
            move(j.downHood,'translate(120 133) scale('+(1-.46*curl)+') translate(-120 -133)');
            const sway=2.7*Math.sin(value.tilt*.1);
            move(j.earLeft,'rotate('+(-sway-16*curl)+' 58 91)');
            move(j.earRight,'rotate('+(-sway+16*curl+6*(value.winterWave||0))+' 182 91)');
          }
          show(j.strap,false);
          move(j.bag,`translate(156 ${182-9*curl}) scale(${.72*(1-.61*curl)}) rotate(${value.bag}) translate(-151 -174)`);
          move(j.kit,`translate(120 ${181+24*curl}) scale(${1-.92*curl} ${1-.99*curl}) translate(-120 -181)`);
          show(j.kit,curl<.98);
        }
      }

      if(initial==='P'){
        const away=state==='vacation',sick=state==='recovery';
        show(j.wearyFace,sick);
        show(j.travelHat,away);show(j.caseTravel,away);show(j.ticket,away);
        show(j.sickPillow,sick);show(j.duvet,sick);show(j.coolPatch,sick);show(j.goodWish,sick);
        show(j.usualCap,!away&&!sick&&state!=='ranging'&&state!=='tumble');
        if(away||sick){
          show(j.bag,false);show(j.strap,false);
          if(sick){
            show(j.feet,false);show(j.armL,false);show(j.armR,false);attr(j.shadow,'opacity',0);
            show(j.look,false);
          }
        }
      }

      if(initial==='P'&&state==='sprint'){
        show(j.raceGlare,true);show(j.eyes,false);show(j.happy,false);
        attr(j.shadow,'fill','#173747');attr(j.shadow,'opacity',.28);
        attr(j.mouth,'d','M111 144Q119 147 130 141Q125 154 111 144Z');
      }else attr(j.shadow,'fill','#145631');
      show(j.dizzyFace,weight>.12);show(j.dizzyStars,weight>.02);
      if(dizzy){
        if(weight>.12){
          show(j.eyes,false);show(j.happy,false);
          attr(j.mouth,'d','M109 148Q114 139 120 146T131 144Q127 155 120 150T109 148Z');
        }
        move(j.whirlOne,'rotate('+(t*360)+' 92 128)');
        move(j.whirlTwo,'rotate('+(t*360)+' 148 128)');
        for(const [i,node] of [j.orbitA,j.orbitB,j.orbitC].entries()){
          const a=4.9*t+i*PI*2/3;
          const x=120+97*cos(a),y=29+25*sin(a);
          move(node,'translate('+x+' '+y+') scale('+(weight*(.76+.22*sin(a)))+') rotate('+(t*195+i*21)+')');
        }
      }

      last=now;
    }
    function tick(now){
      const idle=!active&&!previous&&(state==='listen'||state==='attend'||state==='welcome'&&now-start>2250||
        state==='wave' && (now-start)%6000>2250 && (now-start)%6000<5500);
      if(now-last>=(idle?32:15))paint(now);
      if(!reduce.matches||(state==='tumble'&&now-start<6680))frame=requestAnimationFrame(tick);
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
      if(!reduce.matches||state==='tumble'&&performance.now()-start<6680)frame=requestAnimationFrame(tick);
    }
    const observer=new IntersectionObserver(entries=>{
      visible=entries[entries.length-1].isIntersecting;
      refresh();
    });
    observer.observe(host);
    document.addEventListener('visibilitychange',refresh);
    reduce.addEventListener('change',refresh);
    paint(start);
    return (next,justAssigned=false)=>{
      cheer=justAssigned;
      if(next===state&&(state==='listen'||state==='attend'))return;
      previous=current;
      stopStarted=null;state=next;start=performance.now();if(initial==='P'&&state==='sprint')measureTail();
      resetExercise(start);
      paint(start);
      refresh();
    };
  }
function moreScenes(mode){
 const n=(count,fn)=>Array.from({length:count},(_,i)=>fn(i)).join('');
 const paint=(id,a,b)=>`<linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
 const wood=`<path d="M80 123H390V220H80Z" fill="url(#desk)"/><path d="M132 134H378M133 154H378M133 182H378" stroke="#d59959" stroke-width="1.8"/><path d="M184 146H211M348 174H371M320 128H367" stroke="#f7d798" stroke-width="2"/>`;
 const sprig=(x,y,z)=>`<g transform="translate(${x} ${y}) scale(${z})">
 <ellipse cy="1" rx="25" ry="3" fill="#614a3433"/><path d="M0-20Q-6-54-21-58M0-24L14-75M7-22L25-48" stroke="#4b7547" stroke-width="2.5"/>
 <path d="M-4-34Q-33-29-31-63Q-7-61-4-34M6-45Q-4-72 22-79Q27-52 6-45M8-30Q13-57 35-55Q35-32 8-30" fill="#529c59"/>
 <path d="M-5-24Q-30-17-37-38Q-9-40-5-24M-1-44Q-18-69 0-73Q8-68-1-44M10-35Q8-51 29-55" fill="#9cc759"/>
 <path d="M-19-26H19L15 0H-15Z" fill="#d58055"/><path d="M-16-22H7L5-2H-13" fill="#f3aa67"/><rect x="-21" y="-30" rx="3" width="42" height="8" fill="#fff4d2"/></g>`;
 const locker=()=>`<rect width="380" height="212" fill="#e5e8c7"/>
 <path d="M120 35H380V149H120Z" fill="#285e55"/>
 ${n(5,i=>`<g transform="translate(${136+i*54} 0)">
 <rect y="40" width="51" height="97" rx="2" fill="${i%2?'#75ad92':'#98c2a3'}"/><path d="M1 134V41H49" stroke="#c5e5bc" stroke-width="2"/>
 <rect x="15" y="48" width="21" height="8" fill="#fff6cf" rx="2"/><path d="M15 62H36M15 66H36M15 70H36" stroke="#427865" stroke-width="2.3" stroke-linecap="round"/>
 <rect x="6" y="82" width="6" height="15" fill="#285647" rx="2"/><circle cx="9" cy="86" r="1.6" fill="#f7c05e"/></g>`)}
 ${wood}<path d="M110 132H387V146H103Z" fill="#ffe3a9"/><path d="M124 149H388" stroke="#8c5837" stroke-width="5"/>
 <g transform="translate(186 91)"><path d="M4 16Q4-6 23-6T46 19" stroke="#775934" stroke-width="5"/><rect x="-6" y="10" width="65" height="39" rx="11" fill="#b76235"/><rect x="-6" y="7" width="59" height="38" rx="9" fill="#e1964b"/>
 <path d="M-6 20H53M8 8V44M38 8V44" stroke="#ffde91" stroke-width="4"/><rect x="9" y="18" width="27" height="25" rx="5" fill="#bd7035"/>
 <path d="M-5 13Q-2 2 8 5L14 8L11 29L-9 25Z" fill="#fffcda"/><path d="M-8 21L11 25" stroke="#64b39d" stroke-width="3"/></g>`;
 const lunch=()=>`
 <defs>${paint('serve','#eff3e8','#aec5be')}${paint('steel','#f7faf4','#95a9a8')}</defs>
 <rect width="380" height="215" fill="#f2ead3"/>
 <path d="M138 38H380V118H138Z" fill="#c7ded2"/>
 ${n(12,i=>`<path d="M${158+i*19} 37v80" stroke="#deede1" stroke-width="1.5"/>`)}
 <path d="M149 57H380M149 76H380M149 95H380" stroke="#deede1" stroke-width="1.5"/>
 <path d="M180 42H380V90H180Z" fill="#78958c" stroke="#819b91" stroke-width="4"/>
 <path d="M180 48H380V79H180Z" fill="#ede3c7"/>
 <path d="M180 55H380" stroke="#b7a884" stroke-width="2"/>
 <path d="M225 78V56H271V78M330 78V55H380V78" fill="#92aba5"/>
 <path d="M166 82H380V111H166Z" fill="url(#serve)"/>
 <path d="M165 83H380M168 93H380" stroke="#829994" stroke-width="2"/>
 ${[247,342,365].map(x=>`<g transform="translate(${x} 80)"><path d="M-12-11H11L9 0H-9Z" fill="url(#steel)" stroke="#607b77" stroke-width="1.3"/><path d="M-12-12Q0-20 12-12H-12M-2-16v-2H2v2" fill="#b1bdb8" stroke="#617979" stroke-width="1.3"/></g>`).join('')}
 <g transform="translate(185 43)"><rect width="49" height="43" rx="2" fill="#397b67"/><rect x="3" y="13" width="43" height="27" fill="#fffcec"/><text x="24" y="10" fill="#fff" font-weight="800" font-size="9" text-anchor="middle">오늘의 식단</text>
 <path d="M12 20H35M12 26H30M12 32H36" stroke="#81938b" stroke-width="2.2"/><path d="M7 20h2M7 26h2M7 32h2" stroke="#d48552" stroke-width="2.4"/></g>
 <path d="M158 101H380V127H158Z" fill="#9ab3a2"/>
 ${[164,220,321,376].map(x=>`<g transform="translate(${x} 107)"><rect x="-23" y="-10" width="46" height="27" rx="6" fill="#518c72"/><path d="M-9-4H9" stroke="#d9e3c5" stroke-linecap="round" stroke-width="3.5"/></g>`).join('')}
 <path d="M109 116H380V215H109Z" fill="#f6deba"/><path d="M144 116H380" stroke="#fff8e0" stroke-width="4"/>
 <path d="M157 156H380V163H157Z" fill="#bb9066"/><path d="M141 163H380V212H141Z" fill="#dcc49c"/>
 <g transform="translate(209 135)"><path d="M-30-13H36L42 15Q43 20 36 20H-36Q-42 20-41 14Z" fill="#7e9898"/>
 <path d="M-31-15H35Q38-15 38-11L42 11Q42 16 37 16H-36Q-42 16-41 11L-36-11Q-36-15-31-15" fill="url(#steel)" stroke="#79908c" stroke-width="1.4"/>
 ${['#bb522b','#388854','#e7ad40'].map((c,i)=>`<g transform="translate(${-21+21*i} -7)"><rect x="-9" y="-5" width="19" height="10" rx="4" fill="#718a88"/><ellipse cy="-1" rx="8" ry="4" fill="${c}"/><path d="M-5-2l3-1m3 3l3-2" stroke="#ffd780" stroke-width="1.7"/></g>`).join('')}
 <ellipse cx="-18" cy="7" rx="15" ry="7" fill="#758d8a"/><path d="M-31 8Q-32 4-27 3Q-24-3-19 0Q-11-2-9 3Q-3 4-6 8Q-16 13-31 8" fill="#fffef3"/>
 <ellipse cx="16" cy="7" rx="15" ry="7" fill="#6c8885"/><ellipse cx="16" cy="7" rx="13" ry="5.3" fill="#bf7135"/><path d="M9 7l5-2m3 4 4-2" stroke="#f7dc98" stroke-width="2.6"/></g>
 <g transform="translate(348 115)"><path d="M-1 0H21L18 24H2Z" fill="url(#steel)" stroke="#769392"/><ellipse cx="10" rx="11" ry="3.3" fill="#94a9aa" stroke="#fbfcf4"/><path d="M6 5L7 20" stroke="white" stroke-width="2.3"/></g>
 <path d="M345 150L365 128M350 152L370 130" stroke="#768d84" stroke-width="2.5" stroke-linecap="round"/>`;
 const evening=()=>`<defs>${paint('walnut','#d68f55','#ac6744')}${paint('study','#e7cea9','#fff1cd')}</defs>
 <rect width="378" height="215" fill="url(#study)"/>
 <path d="M150 80H380V124H150Z" fill="#be8a5a"/>
 <path d="M165 118H380V220H165Z" fill="url(#walnut)"/><path d="M152 121H380V153H152Z" fill="#f1bf7e"/>
 <rect x="171" y="39" width="169" height="78" rx="4" fill="#8a563a"/><rect x="174" y="42" width="163" height="72" rx="3" fill="#265949"/>
 <rect x="172" y="110" width="167" height="4" fill="#b57a4c"/><path d="M188 107H199M219 107H227" stroke="#fff2c7" stroke-width="2.6"/>
 <text x="213" y="57" fill="#fff8e2" font-size="11.8" font-weight="730" text-anchor="middle">근무 가능성</text>
 <path d="M190 66V99H239" stroke="#a5d2bc" stroke-width="1.6" />
 <g fill="#9ee1b5">${[9,16,12,22,28].map((h,i)=>`<rect class="chanceBars" x="${195+i*9}" y="${97-h}" width="5.5" height="${h}" rx="1.2" style="animation-delay:-${i*.32}s"/>`).join('')}</g>
 <path class="calcPath" d="M194 83L207 74L216 79L235 64M228 64H235L234 70" fill="none" stroke="#ffdd72" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.1"/>
 <g transform="translate(347 67) rotate(6)"><rect x="-22" y="-23" width="45" height="55" rx="3" fill="#fff9df" stroke="#ab784c" stroke-width="1.5"/>
 <path d="M-8-23L8-24" stroke="#df9964" stroke-width="6" opacity=".85"/>
 <text x="0" y="-9" fill="#314d44" font-weight="760" text-anchor="middle" font-size="10.2">내일 날씨</text>
 <g class="forecastSun" transform="translate(4 6)"><circle r="7.5" fill="#ffb12d"/>${n(8,i=>`<path d="M0-10v-2.2" transform="rotate(${i*45})" stroke="#e98a11" stroke-width="1.8"/>`)}</g>
 <path class="forecastCloud" d="M-14 19Q-18 13-11 11Q-9 2-1 6Q4 5 6 11Q16 11 12 19Z" fill="#c3e6ef" stroke="#5d9aaa" stroke-width="1.2"/>
 </g>
 <g transform="translate(362 117)"><path d="M-14-7L-22-26M-5-12L3-30M-11-12L-10-34" stroke="#7a5e4d" stroke-width="3.2"/>
 <path d="M-22-16H4L1 9H-19Z" fill="#338274"/><path d="M-14-11v14" stroke="#75bdaa" stroke-width="3"/></g>
 <g transform="translate(219 137) rotate(-4)"><rect x="-27" y="-9" width="52" height="13" rx="2" fill="#8d5339"/><path d="M-27-11H24V0H-26Z" fill="#fff2c9"/><path d="M-27-12H24" stroke="#f48a51" stroke-width="4"/><path d="M-21-6H18" stroke="#cfb183" stroke-width="2"/></g>`;

 const lounge=()=>`
 <defs>
  ${paint('roomGlass','#a9dce7','#fff4d2')}${paint('roomFloor','#ebc695','#ffdfae')}
  ${paint('sofaBack','#ffcf68','#f2a642')}${paint('sofaArm','#ffd479','#ef9f3d')}
 </defs>
 <rect width="380" height="215" fill="#daebe2"/>
 <path d="M120 94H300L279 151H120Z" fill="#eef4de"/>
 <path d="M137 140H380V157H137Z" fill="#fff2d0"/>
 <path d="M137 154H380V157H137Z" fill="#c49d78"/>
 <path d="M120 157H380V215H120Z" fill="url(#roomFloor)"/>
 <path d="M130 171H380M130 195H380M177 157L148 171M194 172L152 195M236 195L228 211M342 171L376 195" stroke="#cc9562" stroke-width="1.4" opacity=".54"/>
 <path d="M140 158H227L177 188H115Z" fill="#fff2bf" opacity=".56"/>
 <!-- Recessed window with an unobstructed view. -->
 <path d="M143 30H309V98H143Z" fill="#92b9a9"/>
 <path d="M154 30H302V89H154Z" fill="url(#roomGlass)"/>
 <circle cx="198" cy="56" r="12" fill="#fff3b2"/>
 <path d="M218 59q2-6 9-5 6-13 16-2 9-1 10 7M170 54q3-7 9-5 5-12 14 5" fill="#fffdf1" opacity=".85"/>
 <path d="M154 75Q173 62 193 68T228 70Q251 53 277 66L302 65V90H154Z" fill="#92bfb0"/>
 <path d="M154 82Q179 66 218 75T274 75T302 73V90H154Z" fill="#adc97a"/>
 <path d="M167 89q1-10 9-9 3-11 12-6 4-6 12 4 10-1 11 11M250 89q0-9 11-7 7-14 16-4 8-3 10 11" fill="#77a76d"/>
 <path d="M207 35L175 87H183L215 35M221 35L188 87H192L225 35M283 35L252 87H267L298 35" fill="#fff" opacity=".28"/>
 <path d="M155 32V91H304V32M219 30V91" stroke="#fff9df" stroke-width="6"/>
 <path d="M146 94H313V101H146Z" fill="#9eae88" opacity=".48"/>
 <rect x="142" y="90" width="174" height="7" rx="2" fill="#fff3cf"/>
 <!-- The pot and stems are behind the upholstery. -->
 <g transform="translate(357 109)" stroke-linecap="round">
  <path d="M2 32L-1-26M1 10Q6-17 17-36M1 2Q-2-9-14-22M1 14Q9-5 23-10" stroke="#58874d" stroke-width="2.6"/>
  <path d="M-5-11Q-22-15-25-37Q-7-34-5-11M9-18Q3-44 24-51Q28-28 9-18" fill="#589c65"/>
  <path d="M-1-19Q-17-38-3-55Q9-41-1-19M7 3Q10-22 35-23Q32-3 7 3" fill="#8fbf65"/>
  <path d="M-5-11L-17-26M9-18L17-37M-1-19L-3-41M7 3L23-12" stroke="#427747" stroke-width="1.45" opacity=".7"/>
  <path d="M-18-1H19L15 31H-14Z" fill="#c57449"/><rect x="-20" y="-4" width="41" height="7" rx="2" fill="#fff2ce"/>
 </g>
 <ellipse cx="277" cy="185" rx="113" ry="10" fill="#98552c" opacity=".19"/>
 <ellipse cx="275" cy="183" rx="103" ry="6" fill="#77401c" opacity=".18"/>
 <path d="M173 164H189L185 188H175ZM356 164H371L369 188H359Z" fill="#95552e"/>
 <path d="M173 176H188L187 182H174ZM357 176H371L370 182H358Z" fill="#744225"/>
 <rect x="189" y="93" width="176" height="70" rx="16" fill="#d88c34"/>
 <rect x="191" y="90" width="167" height="55" rx="15" fill="url(#sofaBack)"/>
 <path d="M198 99Q200 94 209 94H339" stroke="#ffe193" stroke-width="2.6" stroke-linecap="round"/>
 <path d="M271 93V135" stroke="#e59a38" stroke-width="2.6"/>
 <path d="M274 94V135" stroke="#ffdb84" stroke-width="2"/>
 <path d="M173 136H368V166Q368 177 357 177H185Q173 177 173 165Z" fill="#db8334"/>
 <rect x="186" y="131" width="173" height="23" rx="9" fill="#f4ae43"/>
 <rect x="187" y="130" width="172" height="18" rx="8" fill="#ffda80"/>
 <path d="M189 147H356" stroke="#ffeaa5" stroke-width="2"/>
 <ellipse cx="215" cy="135" rx="22" ry="3.3" fill="#bc6b2d" opacity=".22"/>
 <g transform="translate(216 121) rotate(-13)">
  <path d="M-18-14Q0-10 17-14Q14 0 17 13Q0 10-18 13Q-14 0-18-14" fill="#548f76"/>
  <path d="M-18-14Q-2-12 16-15Q10-4 13 9Q-4 7-18 13Q-14 0-18-14" fill="#84b99a"/>
  <path d="M-10-12V10M-5-12V9" stroke="#fff3ce" stroke-width="2.5"/>
 </g>
 <path d="M170 119H197V172H174ZM345 122H372V172H345Z" fill="#d78632"/>
 <rect x="164" y="114" width="31" height="63" rx="11" fill="url(#sofaArm)"/>
 <rect x="348" y="114" width="31" height="63" rx="11" fill="url(#sofaArm)"/>
 <path d="M168 127Q168 118 178 118H184M352 127Q352 118 362 118H368" stroke="#ffe499" stroke-linecap="round" stroke-width="3"/>
 <path d="M169 175H374" stroke="#c9782f" stroke-width="3" stroke-linecap="round"/>`;
 const clock=()=>`<rect width="380" height="214" fill="#faeac4"/>
 ${n(14,i=>`<path d="M${130+i*20} 26V147" stroke="#f2dcb3" stroke-width="3"/>`)}
 <g transform="translate(216 85)"><circle cy="4" r="37" fill="#c99962"/><circle r="37" fill="#357d75"/><circle r="32" fill="#fffcec"/>
 ${n(12,i=>`<path d="M0-26V-29" transform="rotate(${i*30})" stroke-width="2.5" stroke="#436e61"/>`)}
 <path d="M-19 0H0L3 15" stroke="#2a504c" stroke-width="3.5" stroke-linecap="round"/><path class="thinHand" d="M0-25V5" stroke="#f58050" stroke-width="1.7"/><circle r="3.4" fill="#f58050"/></g>
 ${wood}${sprig(381,132,.8)}`;


 const holiday=()=>`<rect width="380" height="210" fill="#ffe5a0"/><path d="M100 0H379V119H100Z" fill="url(#bayLight)"/>
 <circle cx="211" cy="68" r="21" fill="#fff2ab"/><path d="M140 83Q197 69 238 89L301 90Q340 66 378 73V105H140Z" fill="#7ec5ac"/>
 <rect x="114" y="90" width="270" height="42" fill="#55cacc"/><path d="M125 116H380V131H125Z" fill="#91e5d6"/>
 <path class="tide" d="M129 125Q169 138 220 125T320 128T414 123" stroke="#fdfbe1" stroke-width="7"/>
 <path d="M161 99H191M202 109H220M347 101H377M191 117H206" stroke="#d4ffec" stroke-width="3" stroke-linecap="round"/>
 <g transform="translate(337 53)"><path d="M0 0L-8 107" stroke-width="6" stroke="#a87053"/>
 <path d="M-66 13Q-11-39 47 10Q37 20 29 11Q16 20 7 12Q-7 19-15 10Q-27 20-40 11Q-54 23-66 13" fill="#fff7da"/>
 <path d="M-66 13Q-45-11-5-10Q-26-8-40 11Q-56 23-66 13M-15 10Q-9-9-5-10Q7-5 7 12Q-5 19-15 10M29 11Q17-7-5-10Q22-11 47 10Q38 20 29 11" fill="#f68764"/></g>
 <path d="M213 151L344 137L368 160L229 171Z" fill="#fff1c7"/><path d="M229 149L249 168M248 147L270 167M321 141L339 161M339 138L359 158" stroke="#5bb799" stroke-width="8"/>
 <g transform="translate(209 142)"><path d="M0-9L-4-31L-14-35" stroke="#e46e43" stroke-width="3"/><circle r="15" fill="#a76843"/><ellipse cy="-11" rx="13" ry="5" fill="#fff5ca"/><path d="M2-9q4-16 16-16q-4 12-16 16" fill="#449758"/></g>`;
 const flower=(x,y,size)=>`<g transform="translate(${x} ${y}) scale(${size})">${n(5,i=>`<ellipse cy="-5" rx="4" ry="5.4" transform="rotate(${i*72})" fill="${i%2?'#ffebeb':'#fff6f3'}"/>`)}<circle r="3" fill="#f39d85"/></g>`;
 const leaf=(x,y,size,hue)=>`<g transform="translate(${x} ${y}) scale(${size})"><path d="M0 8L-5 10L-4 6L-12 3L-9 2L-11-4L-4-2L-6-10L-2-7L0-14L3-7L7-10L5-1L12-5L10 1L13 3L5 6L6 10Z" fill="${hue}"/><path d="M0 13V-6" stroke="#a54d27" stroke-width="1.4"/></g>`;
 const vernal=()=>`<defs>${paint('springAir','#aee6fa','#fffae3')}${paint('lawn','#aace69','#eef3a6')}</defs>
 <rect width="378" height="215" fill="url(#springAir)"/><path d="M95 103Q171 51 238 86Q280 54 380 83V162H100" fill="#9fca8d"/>
 <path d="M130 95Q184 80 209 92T379 88V153H130Z" fill="#88ad65"/>
 <path d="M153 102Q260 85 380 98V216H149Z" fill="url(#lawn)"/>
 <path d="M193 207Q175 140 286 98Q222 103 151 175Z" fill="#ffdd9f"/>
 <path d="M343 134Q347 79 314 71L298 49L316 66L343 68L341 43H357L351 78L376 60L355 88Q355 111 368 137Z" fill="#805644"/>
 <path d="M204 118Q218 74 194 39L208 39L217 69L241 45L234 68L220 78L220 120Z" fill="#a6765e"/>
 <path d="M78 0H380V75Q359 92 350 73Q332 86 325 71Q301 77 290 53Q263 65 247 48Q250 69 230 65Q216 89 205 69Q179 78 164 58H69Z" fill="#f49eae"/>
 ${n(21,i=>`<circle cx="${142+((i*47)%250)}" cy="${28+(i%4)*8}" r="${14+i%5*2}" fill="${i%2?'#ffcdd6':'#ffb7c5'}"/>`)}
 ${n(12,i=>flower(164+i*19,43+10*sinVal(i),.45+i%3*.19))}
 ${n(14,i=>flower(166+((i*31)%220),119+((i*17)%75),.27+i%4*.06))}
 <g fill="#fff0f2">${n(12,i=>`<path class="fallingPetal" d="M0 0q8-4 7 2Q3 6 0 0" style="animation-delay:-${i*.44}s;--h:${191+(i*53)%215}px;--drift:${i%2?-45:-78}px;transform:translate(${198+i*16}px,${52+(i*37)%81}px)"/>`)}</g>`;
 function sinVal(i){return Math.sin(i*1.45)}
 const amber=()=>`<defs>${paint('lateSun','#fbe0a7','#fff6c9')}${paint('pathFloor','#e8a550','#ffdf9b')}</defs>
 <rect width="380" height="215" fill="url(#lateSun)"/>
 <circle cx="281" cy="75" r="32" fill="#fffcea"/>
 <path d="M82 117Q154 77 233 105Q281 60 380 79V144H87Z" fill="#e8b866"/>
 <rect y="113" width="378" height="102" fill="url(#pathFloor)"/>
 <path d="M140 102H378M140 115H378" stroke="#975834" stroke-width="5"/>
 ${n(5,i=>`<path d="M${166+i*50} 93V128" stroke="#84472e" stroke-width="7"/>`)}
 ${[189,231,359].map((x,i)=>`<g transform="translate(${x} ${i===1?98:119}) scale(${i===1?.72:1})">
 <path d="M-10 6L-4-44L-28-70L-4-55V-82H5V-62L26-77L6-49L10 5Z" fill="#865133"/>
 ${n(9,k=>`<circle cx="${22*Math.cos(k*1.69)}" cy="${-68+20*Math.sin(k*1.69)}" r="${16+k%4*2}" fill="${(i===1?['#f2a02d','#ffce42','#ffd763']:['#d95232','#ef7435','#ed4c2c'])[k%3]}"/>`)}</g>`).join('')}
 <path d="M198 196Q285 158 317 116Q261 150 166 156Z" fill="#ffe1b2" opacity=".63"/>
 ${n(22,i=>leaf(122+(i*39)%276,120+(i*37)%86,.28+i%5*.081,['#d9462d','#ffa02d','#b9511d'][i%3]))}
 ${n(6,i=>`<g transform="translate(${220+32*i} 40)"><g class="windLeaf" style="animation-delay:-${i*1.39}s">${leaf(0,0,.52+i%2*.16,i%2?'#e56124':'#ce4528')}</g></g>`)}
 <g transform="translate(207 133)"><ellipse rx="22" ry="4" fill="#b76f37" opacity=".35"/><path d="M-16-11Q-13-42 3-32Q18-26 17-5" stroke="#955531" stroke-width="4"/><path d="M-20-16H21L16 0H-15Z" fill="#a96736"/><path d="M-18-11H19M-16-5H18" stroke="#efaf5e" stroke-width="3"/>
 ${[-10,1,11].map((x,i)=>`<circle cx="${x}" cy="${-16-i%2*4}" r="6.5" fill="#c74d28"/><path d="M${x} ${-20-i%2*4}q1-8 7-6q-1 6-7 6" fill="#416e34"/>`).join('')}</g>`;
 const snowday=()=>`<defs>${paint('iceblue','#90bfd9','#f3fcff')}</defs>
 <rect width="378" height="215" fill="url(#iceblue)"/><path d="M114 111L206 45L233 77L266 60L331 106L369 63L390 84V139H109Z" fill="#b7d1eb"/>
 <path d="M171 70L206 45L227 70L211 61L204 68L200 62Z" fill="#fff"/>
 ${[167,248,312,361].map((x,i)=>`<g transform="translate(${x} 117) scale(${i%2?.99:.65})"><path d="M0-79L-26-38H-19L-34-12H35L20-39H25Z" fill="#477478"/>
 <path d="M0-80L-20-52L-5-56L1-51L8-54L18-52ZM-15-39L-26-25L-11-29L4-24L16-31L25-29L17-39Z" fill="white"/></g>`).join('')}
 <path d="M81 104Q179 92 243 111T380 95V214H64Z" fill="#fafdff"/><path d="M117 131Q174 117 239 132T381 124V211H135Z" fill="#d4e9f6"/>
 <path d="M79 193Q155 138 273 161T388 151V215H118Z" fill="#f4faff"/>
 <ellipse cx="211" cy="143" rx="27" ry="5" fill="#95bed7"/>
 <g transform="translate(211 94)" stroke-linecap="round"><path d="M-15 29L-32 14M16 28L30 9" stroke="#80503c" stroke-width="3"/><circle cy="26" r="22" fill="#fff" stroke="#b9d5e3" stroke-width="2"/>
 <circle r="17" fill="#fff" stroke="#b9d5e3" stroke-width="1.8"/><path d="M-15 12Q0 20 14 12M-7 16L-9 29" stroke="#db4b40" stroke-width="6"/>
 <path d="M-17-6Q-14-28 1-24T17-8Z" fill="#e55841"/><circle cy="-24" r="5" fill="#fff"/>
 <path d="M-17-8H17" stroke="#b33434" stroke-width="5"/><path d="M-4 1h.1M7 1h.1M0 27h.1M0 35h.1" stroke="#254950" stroke-width="3.6"/>
 <path d="M2 4l11 2-11 2" fill="#f7842f"/></g>
 ${n(34,i=>`<g transform="translate(${167+(i*37)%227} 34)"><circle class="snowFlake" r="${1+i%3*.6}" fill="white" style="animation-delay:-${i*.72}s;transform:translateY(${(i*37)%110}px)"/></g>`)}`;

 const vacation=()=>`
 <defs>${paint('jetSky','#78cef9','#fff5cc')}${paint('tilesAir','#ffdfb0','#ffefd4')}</defs>
 <rect width="380" height="138" fill="url(#jetSky)"/>
 <circle cx="197" cy="61" r="20" fill="#ffdc70"/><circle cx="197" cy="61" r="26" fill="#fff2ad" opacity=".36"/>
 <g class="airCloud" fill="#fffefa">
 <path d="M125 87Q126 75 145 76Q161 53 180 77Q198 73 208 87Z"/>
 <path d="M244 54Q248 45 258 46Q265 31 283 38Q293 41 294 47Q310 43 318 54Z"/>
 <path d="M320 77Q325 67 338 69Q355 41 377 64Q391 61 409 77Z"/>
 </g>
 <path fill="#91c7c5" d="M90 121L146 102L172 106L206 97L236 106L276 94L304 101L350 85L392 94V132H90Z"/>
 <path fill="#5c9ba4" d="M100 121H199V110H244V116H309V105H349V112H400V125Z"/>
 <g transform="translate(186 93)">
 <path d="M-4 23L-3 4H4L6 23Z" fill="#f3f9fa"/><path d="M0 -9V-1" stroke="#477382" stroke-width="2"/><circle cy="-10" r="2" fill="#ff694a"/>
 <path d="M-13 -3H13L9 7H-9Z" fill="#376477"/><path d="M-8 5H8" stroke="#73dce1" stroke-width="3"/>
 <rect x="-14" y="-5" width="28" height="3" rx="1" fill="#fdf9e7"/></g>
 <path d="M109 117H391V137H109Z" fill="#96a9b4"/><path d="M170 121H384" stroke="#fffbe5" stroke-width="2" stroke-dasharray="14 6"/>
 <g transform="translate(212 63) rotate(17)"><g class="takeoff">
 <path d="M-3 -2L17 -21L24 -21L12 0Z" fill="#297b99"/>
 <path d="M-38 1Q-33 -8 -24 -8H23L36 -21H43L39 -3Q38 1 30 3L-14 7Q-41 8 -38 1Z" fill="#fffefa" stroke="#477d98" stroke-width="1.4"/>
 <path d="M23 -8L36 -21H43L40 -9Z" fill="#f6784c"/>
 <path d="M-36 4Q-19 6 36 -2L31 3L-16 8Q-30 9 -36 4" fill="#1f93aa"/>
 <path d="M-32 -3L-25 -5L-21 -5L-24 -1H-34Z" fill="#174b62"/>
 ${n(7,i=>`<circle cx="${-16+i*5.4}" cy="-2.5" r="1.4" fill="#226488"/>`)}
 <path d="M-8 2L20 18H28L10 0Z" fill="#fbffff" stroke="#6197ae" stroke-width="1.4"/>
 <path d="M5 12L13 12" stroke="#316989" stroke-width="5" stroke-linecap="round"/>
 </g></g>
 <g fill="#eefbff" opacity=".33"><path d="M184 22H201L151 127H134ZM358 20H377L332 130H313ZM367 63L380 40V64L346 128H336Z"/></g>
 <path d="M130 129H392M253 22V129M367 22V129" stroke="#568993" stroke-width="7"/>
 <path d="M130 127H392M255 23V129M369 23V129" stroke="#dbf2ea" stroke-width="3"/>
 <path fill="url(#tilesAir)" d="M103 133H394V215H103Z"/>
 <path stroke="#deb98f" stroke-width="1.4" d="M109 153H390M106 184H391M241 133L168 215M320 133L366 215"/>
 <path fill="#fff9df" opacity=".65" d="M173 134H244L219 151H147ZM261 134H359L378 151H239Z"/>
 <g transform="translate(181 160)">
 <ellipse cy="8" rx="25" ry="4" fill="#ad7149" opacity=".21"/>
 <rect x="-10" y="-11" width="20" height="18" rx="3" fill="#db8860"/>
 <path d="M0 -10Q-27 -11 -24 -38Q-5 -35 0 -10Q-9 -53 7 -53Q22 -44 3 -11Q17 -40 27 -28Q31 -11 0 -10" fill="#418971"/>
 <path d="M-4 -10Q-20 -23 -27 -17Q-29 -6 -4 -7Q22 -7 23 -20Q7 -22 -4 -10" fill="#79b966"/>
 <rect x="-12" y="-10" rx="2" width="24" height="6" fill="#feae73"/></g>`;
 const recovery=()=>`
 <defs>${paint('quietWall','#f9d0ac','#ffe9cc')}${paint('quietPane','#9ed4e3','#fff6c1')}${paint('cover','#c0c8ee','#858fc5')}${paint('tableTop','#dba173','#a86447')}</defs>
 <rect width="384" height="214" fill="url(#quietWall)"/>
 <path stroke="#fff1d3" stroke-width="2" opacity=".5" d="M159 38V180M175 38V180M191 38V180M207 38V180M223 38V180M239 38V180M255 38V180M271 38V180M287 38V180M303 38V180M319 38V180M335 38V180M351 38V180M367 38V180"/>
 <rect x="146" y="23" width="91" height="82" fill="url(#quietPane)" stroke="#b17a54" stroke-width="5"/>
 <circle cx="203" cy="63" r="15" fill="#fffadb"/>
 <path d="M146 90Q163 68 177 83T207 83Q220 63 236 79V104H146Z" fill="#9dc27d"/>
 <path d="M199 23V104M146 73H235" stroke="#fffbeb" stroke-width="5"/>
 <path fill="#ffefa9" opacity=".38" d="M175 66L351 158L248 184L160 87Z"/>
 <path d="M216 23Q227 65 215 102Q229 108 243 102V23Z" fill="#fffbeb"/>
 <path d="M231 30Q237 70 229 102" stroke="#f4dfbf" stroke-width="5"/>
 <rect x="138" y="102" width="110" height="7" rx="3" fill="#d29764"/>
 <g transform="translate(351 63) rotate(5)"><rect x="-19" y="-24" width="39" height="47" rx="3" fill="#fffde9" stroke="#b87955" stroke-width="4"/><circle cx="4" cy="-6" r="8" fill="#ffba54"/><path d="M-14 15Q-6 -2 4 6L15 1V17H-14Z" fill="#7db0a5"/></g>
 <rect x="224" y="89" width="173" height="91" rx="17" fill="#ad694a"/>
 <rect x="230" y="95" width="170" height="73" rx="13" fill="#d89a6c"/>
 <path d="M164 136Q265 112 395 131V217H141Z" fill="url(#cover)"/>
 <path d="M190 153Q305 121 399 146M192 171Q316 137 399 163M208 195Q289 165 407 178M245 128L208 224M351 130L390 218" stroke="#f5eef9" stroke-width="6" opacity=".4"/>
 <g transform="translate(194 139)">
 <rect x="-41" width="78" height="65" rx="4" fill="url(#tableTop)"/>
 <rect x="-34" y="12" width="63" height="28" rx="4" fill="#efb97f"/><circle cx="4" cy="25" r="4.7" fill="#9e6644"/>
 <rect x="-43" y="-2" width="85" height="10" rx="4" fill="#a56948"/>
 <rect x="-43" y="-5" width="85" height="9" rx="4" fill="#f9c690"/>
 <ellipse cx="2" cy="-8" rx="21" ry="5" fill="#b06a47" opacity=".6"/>
 <ellipse cy="-10" rx="20" ry="4" fill="#fff5de"/>
 <path d="M10 -26Q28 -28 20 -17Q17 -14 10 -15" fill="none" stroke="#528c7d" stroke-width="4"/>
 <path d="M-14 -29H14V-18Q13 -9 5 -9H-5Q-14 -9 -14 -18Z" fill="#4d9986"/>
 <ellipse cy="-29" rx="14" ry="4.5" fill="#fffbda"/><ellipse cy="-28" rx="11" ry="3.1" fill="#be7445"/>
 <path d="M0 -15C-10 -21 -3 -26 0 -21C5 -26 10 -20 0 -15" fill="#fff3c5"/>
 <g fill="none" stroke="#fffef5" stroke-linecap="round" stroke-width="3"><path class="steamA" d="M-5 -37C-15 -46 2 -48 -6 -57"/><path class="steamB" d="M5 -37C14 -46 0 -46 7 -55"/></g>
 </g>`;

 const art={vacation,recovery,locker,lunch,lounge,clock,holiday,evening,vernal,amber,snowday}[mode];if(!art)return '';
 const tint={vacation:'#c9edfc',recovery:'#fce4ce',locker:'#e1eedb',lunch:'#f2efdd',vernal:'#fce2dd',amber:'#ffe6bc',snowday:'#d8ecfa',lounge:'#deefe9',clock:'#fff0d8',holiday:'#cef0f1',evening:'#ffeacd'}[mode];
 return `<div class="vista" aria-hidden="true"><svg viewBox="0 0 378 215" preserveAspectRatio="none" fill="none">
 <defs>${paint('bayLight','#91dcee','#d1f6f5')}${paint('desk','#ffe2b1','#dea15c')}${paint('dusk','#383d6f','#8b77ad')}
 <linearGradient id="amberGlow" x2="0" y2="1"><stop stop-color="#ffda78" stop-opacity=".95"/><stop offset="1" stop-color="#ffcc6a" stop-opacity=".12"/></linearGradient>
 <linearGradient id="readingFade"><stop offset=".63" stop-color="#fffbed"/><stop offset="1" stop-color="#fffbed" stop-opacity="0"/></linearGradient>
 <linearGradient id="readingCap" x2="0" y2="1"><stop stop-color="${tint}"/><stop offset=".65" stop-color="${tint}"/><stop offset="1" stop-color="${tint}" stop-opacity="0"/></linearGradient></defs>
 ${art()}<rect width="${mode==='evening'?189:197}" height="215" fill="url(#readingFade)"/>
 <rect width="380" height="${mode==='evening'?42:48}" fill="url(#readingCap)"/><path class="sceneTrim" d="M0 206H380V215H0Z" fill="#075740"/></svg></div>`;
}
function lightCommute(){
 const kst=new Date(Date.now()+9*3600000);
 const time=kst.getUTCHours()+kst.getUTCMinutes()/60;
 const keys=[
  [0,'#19294f','#303e72','#705d87','#7686ab','#e1e2f0',1],
  [5,'#263868','#534c89','#c37e8e','#b39baf','#e9e3f2',.86],
  [6.5,'#e9af96','#ffbd8e','#ffe7aa','#fff3d9','#ffebce',.07],
  [8,'#80caec','#a2e2f9','#ffedc6','#fffef4','#def3f6',0],
  [12.5,'#49afe9','#72cdfb','#c9f2ff','#fffefa','#d6f1ff',0],
  [16.5,'#68b9e8','#98d6ed','#ffe4ad','#fffcea','#e2f3f5',0],
  [18.25,'#9d83b4','#fc9b78','#ffd479','#ffe0c2','#ffe6cf',.12],
  [19.6,'#3c467f','#715791','#f39283','#a891bd','#f5e0e3',.65],
  [21,'#1e2f58','#454679','#7f6c95','#7183a6','#e3e5f2',1],
  [24,'#19294f','#303e72','#705d87','#7686ab','#e1e2f0',1]
 ];
 const i=keys.findIndex(a=>a[0]>time),a=keys[i-1],b=keys[i],v=(time-a[0])/(b[0]-a[0]);
 const lerp=(x,y)=>x+(y-x)*v;
 const color=(x,y)=>'rgb('+[1,3,5].map(i=>Math.round(lerp(parseInt(x.slice(i,i+2),16),parseInt(y.slice(i,i+2),16)))).join(',')+')';
 const night=lerp(a[6],b[6]),root=roots.P;
 const style=root.style;
 ['zenith','midSky','horizon','clouds','lightBand'].forEach((name,n)=>style.setProperty('--'+name,color(a[n+1],b[n+1])));
 style.setProperty('--dusk',night);style.setProperty('--cloudOpacity',1-.8*night);
 style.setProperty('--shade',night*.54);
 style.setProperty('--beam',night*.67);
 const daylight=Math.min(1,Math.max(0,(time-5.5)/14));
 const lunar=((time+5)%24)/12;
 for(const svg of root.querySelectorAll('[data-j="raceWorld"]')){
   const sun=svg.querySelector('[data-j=sunDisk]'),moon=svg.querySelector('[data-j=moonDisk]');
   sun.setAttribute('transform','translate('+(-168+192*daylight)+' '+(-55-32*Math.sin(Math.PI*daylight))+')');
   sun.setAttribute('opacity',Math.max(0,1-1.28*night));
   moon.setAttribute('transform','translate('+(-154+143*lunar)+' '+(-68-17*Math.sin(Math.PI*lunar))+')');
   moon.setAttribute('opacity',Math.max(0,(night-.48)/.52));
 }
 root.dataset.darkDrive=String(night>.36);
}
const courseNames=['연둣빛 새 잔디와 흩날리는 벚꽃','짙은 초록 잔디와 여름 구름','금빛으로 물든 잔디와 단풍','서리가 내린 볏짚색 잔디와 설산'];
function seasonCourse(d) {
 const k=seasonPick, spring=k===0,summer=k===1,autumn=k===2,winter=k===3;
 const pick=(...items)=>items[k], repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
 const [sky,light,distant,ridge,base,edge,short,green,cut,stripe,dark,tree1,tree2,stem]=[
 ['#cdeff0','#fffad7','#a8cbb0','#85b781','#6e9b58','#a2ce64','#cae879','#c0df5f','#e0f188','#acd454','#6aa345','#f7a7b2','#ffd3d7','#81533f'],
 ['#93dafa','#f9f7ca','#87c6c1','#509d86','#176954','#299458','#52c470','#28ad5b','#78d875','#47bf65','#107949','#29824b','#6bbb45','#396345'],
 ['#ffdfaf','#fff7c8','#deab78','#c07a4b','#954c31','#be8837','#e8b451','#df9f46','#f2cc69','#e5b755','#ad692b','#d34c28','#f18431','#7d482c'],
 ['#cfe6f1','#f7f8f9','#a8c1d4','#7892a4','#536e79','#b2a07c','#d5bf8e','#d8c397','#f0dcad','#e4ce9d','#958463','#4f7377','#779694','#686258']
 ][k];
 const tree=(x,y,z,i)=>`<g transform="translate(${x} ${y}) scale(${z})">
 <path d="M-3 1L-2-27L-18-48L-2-34L3-55L5-31L23-43L4-23L5 1Z" fill="${stem}"/>
 ${winter?`<path d="M-10-37L-9-55M-13-41L-25-47M2-47L-4-60M3-41L16-53M15-36L20-51M16-37L28-37" stroke="#696866" stroke-width="2.5"/><path d="M5-33L22-45M-21-51L-8-37" stroke="white" stroke-width="2.8"/>`:`
 <path d="M-20-22Q-33-23-28-36Q-35-46-22-50Q-15-65-5-61Q4-78 19-58Q34-57 29-42Q44-28 24-24Q20-13 6-21Q-9-13-20-22Z" fill="${autumn&&i%2?'#e07b1e':tree1}"/>
 <path d="M-26-35Q-34-50-23-50Q-14-69-6-61Q6-79 21-58Q36-58 28-42Q22-29 11-37Q-2-27-9-35Q-19-28-26-35Z" fill="${autumn&&i%2?'#ffc344':tree2}"/>
 <path d="M-20-47Q-21-58-6-57Q-4-69 8-63Q15-55 2-53L-4-48Z" fill="${pick('#fff1ee','#98dc5b','#ffcb51','white')}"/>
 ${spring?repeat(10,j=>`<circle cx="${Math.cos(j*3.7)*(13+j%3*6)}" cy="${-39+Math.sin(j*3.7)*15}" r="${1.6+j%3*.62}" fill="${j%2?'#fff4f6':'#eb8fab'}"/>`):''}`}</g>`;
 const fir=(x,y,z)=>`<g transform="translate(${x} ${y}) scale(${z})">
 <path d="M-2 0V-20H2V0" fill="${stem}"/>
 <path d="M0-72L13-40L8-41L19-22L12-23L22-7H-21L-12-23L-18-22L-8-41L-13-40Z" fill="${winter?'#405d65':base}"/>
 <path d="M0-72L-13-40L-8-41L-18-22L-12-23L-21-7L2-14L-4-21L4-27L-1-35L4-41Z" fill="${winter?'#698b8a':ridge}"/>
 ${winter?'<path d="M0-73L-12-46L-2-49L9-47ZM-9-38L-17-26L-6-29L0-25L15-26L9-39Q3-32-9-38M-12-19L-21-10L-4-14L10-9L19-11L12-20L3-15Z" fill="#f7fcff"/>':''}</g>`;
 const florist=(x,y,i)=>`<g transform="translate(${x} ${y}) scale(${.7+i%4*.14})">
 <path d="M0 7L-1-4L-7-9L-1 3L6-3" stroke="${dark}" stroke-width="2.6"/>
 ${repeat(5,j=>`<ellipse transform="rotate(${j*72} 0 -6)" cy="-9.6" rx="2.8" ry="3.9" fill="${summer?i%2?'#aad7ff':'#c3b3fa':'#fff9f6'}"/>`)}
 <circle cy="-6" r="2.25" fill="#ffbc42"/></g>`;
 const leaf=i=>`<g transform="translate(${170+(i*53)%238} 46)"><g style="animation-delay:-${i*.65}s" class="courseFloat">${spring?`<path d="M0 0q-4-8 3-5q7-1-3 8" fill="${i%2?'#fff8eb':'#f7899d'}"/>`:`<path d="M0 0L-6-4L-3-4L-5-8L-1-6L1-12L3-6L7-7L6-3L9-4L2 0L1 4Z" fill="${i%2?'#cc3f18':'#fb9822'}"/>`}</g></g>`;
 return `<div class="vista courseScene" aria-hidden="true"><svg viewBox="0 0 378 215" preserveAspectRatio="none" fill="none">
 <defs>
 <linearGradient id="haze" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset=".57" stop-color="${light}"/></linearGradient>
 <linearGradient id="tee"><stop stop-color="#fffbed"/><stop offset=".52" stop-color="#fffbed"/><stop offset="1" stop-color="#fffbed" stop-opacity="0"/></linearGradient>
 <linearGradient id="greenScene" x2="0" y2="1"><stop stop-color="${cut}"/><stop offset="1" stop-color="${green}"/></linearGradient>
 <linearGradient id="fieldTop" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset=".68" stop-color="${sky}"/><stop offset="1" stop-color="${sky}" stop-opacity="0"/></linearGradient>
 </defs>
 <rect width="380" height="215" fill="url(#haze)"/>
 <circle cx="${summer?211:228}" cy="${summer?59:65}" r="${winter?16:21}" fill="${pick('#fff6b7','#ffde55','#ffae53','#fffef6')}"/>
 <g class="courseCloud" fill="#fffff8"><path d="M122 81Q135 70 149 74Q155 50 176 69Q189 58 200 74Q207 74 216 81Z"/>
 ${summer?'<path d="M288 84Q289 70 305 69Q302 49 323 53Q335 27 355 47Q380 42 376 72Q392 69 403 84Z"/>':'<path d="M277 61Q290 52 301 55Q311 42 324 50Q337 47 346 61Z"/>'}</g>
 <path d="M70 108Q131 71 145 80T177 84L203 71L225 86L250 62L293 95Q344 56 379 76V140H83Z" fill="${distant}"/>
 ${winter?'<path d="M181 82L203 69L225 84L250 61L281 85L252 74L247 79L239 74L225 88L203 77Z" fill="#fffefc"/>':''}
 <path d="M118 118Q160 83 205 94Q230 98 250 88Q279 79 310 93T390 86V142H105Z" fill="${ridge}"/>
 <path d="M104 129Q188 82 254 104Q301 120 380 93V166H100Z" fill="${base}"/>
 <path d="M90 124Q208 92 379 119V205H113Z" fill="${edge}"/>
 ${[158,183,229,237,252,318,329,340,366].map((x,i)=>fir(x,111+i%4,.25+.09*(i%3))).join('')}
 <path d="M175 120Q259 97 325 123Q229 121 277 144H174Q273 123 175 120Z" fill="${short}"/>
 <path d="M127 152Q180 121 252 138Q330 112 380 124V216H128Z" fill="${green}"/>
 <path d="M164 133Q207 126 231 134Q244 141 220 142Q186 137 164 133" fill="${winter?'#fffff9':'#ffefc0'}"/>
 ${fir(345,128,.68)+fir(372,127,1.14)+tree(169,130,.78,1)+tree(192,124,.56,0)+tree(368,137,1.18,0)+tree(341,132,.68,1)}
 <path d="M112 184Q202 115 304 135T389 136V210H105Z" fill="url(#greenScene)"/>
 <path d="M98 186Q201 132 242 134L153 207H105M184 203L253 134H270L236 208M288 206L284 134L305 136L349 206M366 206L325 139L353 141L389 180V204Z" fill="${stripe}" opacity=".73"/>
 <path d="M160 154Q222 120 326 138" stroke="${cut}" stroke-width="2"/>
 <ellipse cx="211" cy="125" rx="35" ry="6.8" fill="${cut}"/>
 <ellipse cx="211" cy="125" rx="4.6" ry="1.9" fill="${dark}"/>
 <path d="M211 125V85" stroke="#304e42" stroke-width="2.3"/><path d="M211 107V88" stroke="#fffaf1" stroke-width="2"/>
 <g transform="translate(211 85)"><path class="pinFlag" d="M0 0Q9-4 17 1L25 2Q22 10 10 9L0 11Z" fill="${autumn?'#a32a24':'#f44833'}"/><circle r="1.9" fill="#fdf5da"/></g>
 <ellipse cx="283" cy="149" rx="49" ry="6" fill="${dark}" opacity=".43"/>
 <path d="M95 185Q153 170 206 180Q277 208 353 161L386 148V215H80Z" fill="${dark}"/>
 ${winter?'<path d="M120 183Q177 166 210 179T302 184Q348 160 390 146V163Q356 161 339 180Q307 198 218 191T113 193Z" fill="#f2fbfa"/>':autumn?repeat(10,i=>`<g transform="translate(${165+i*6} 185) rotate(${i*5-22})"><path d="M0 9L-2-22" stroke="#b1702c" stroke-width="1.7"/><ellipse cx="-3" cy="-19" rx="2.3" ry="10" fill="#ffdfa0"/></g>`):[[173,185],[184,179],[196,188],[207,183],[349,176],[362,162],[373,170]].map(([x,y],i)=>florist(x,y,i)).join('')}
 <rect width="193" height="200" fill="url(#tee)"/>
 ${spring||autumn?repeat(spring?13:7,leaf):''}
 <path d="M0 193Q98 181 191 195T380 183V216H0Z" fill="${winter?'#85acaa':dark}" opacity=".84"/>
 <path d="M-5 196C50 181 96 207 157 202S211 193 266 198Q320 203 382 191V220H-5Z" fill="#075740"/>
 <rect width="380" height="44" fill="url(#fieldTop)"/></svg></div>`;
}

function petStage(d){
 const place=where(d);if(place==='sprint')return '<div class="vista rushSky" aria-hidden="true"></div>';const extra=moreScenes(place);if(extra)return extra;if(place==='ranging')return seasonCourse(d);
 const home=place==='resting',drive=place==='commute';
 const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
 const hue=home?'#fff3d7':drive?'#e2f3ef':'#f5ecda';
 const grad=(name,a,b,x=0)=>`<linearGradient id="${name}" x2="${x}" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;

 const room=()=>`
 <defs>${grad('dawnLight','#f4bfa8','#fff2ad')}${grad('walls','#f7c28c','#df9559')}${grad('linen','#ffdda0','#ffb35d',.4)}${grad('fabric','#b4dbbb','#599a8a')}</defs>
 <g transform="translate(282 139) scale(1.52) translate(-290 -129)">
 <rect width="380" height="215" fill="url(#walls)"/>
 <path d="M65 6H378V124H65Z" fill="url(#dawnLight)"/>
 <circle cx="237" cy="81" r="32" opacity=".25" fill="#fff9ce"/><circle cx="237" cy="81" r="22" fill="#fffccc"/>
 <path d="M65 87H125Q159 72 190 82Q214 92 241 79T296 85T378 68V121H65Z" fill="#e6ac8e"/>
 <path d="M65 103H140Q179 66 221 94T292 95Q314 79 351 82V120H65Z" fill="#999f83"/>
 <path d="M165 105V98L193 88L212 98V109M213 111V94H236V131" fill="#ffe5b9"/>
 <path d="M160 98L192 85L215 98M210 97L225 87L240 97" fill="#bb7454"/>
 <path d="M155 109Q166 95 186 103Q196 99 210 111Q233 90 252 100T277 106Q297 93 347 95V130H148Z" fill="#839455"/>
 <path d="M248 60q5-4 8 1q3-6 9-4M237 49q3-2 6 1q2-3 6-3" stroke="#986149" stroke-width="1.45" stroke-linecap="round"/>
 <path d="M270 19L199 120H221L293 19M301 19L229 120H237L309 19" fill="#fff7dc" opacity=".31"/>
 <path d="M151 119H354M175 15V121M344 7V119" stroke="#bc865b" stroke-width="13"/>
 <path d="M152 116H354M178 13V120M343 7V119" stroke="#fff0c4" stroke-width="10"/>
 <path d="M153 119H375L395 139H120Z" fill="#ffefbd"/>
 <path d="M65 138H389V149H65Z" fill="#cf8853"/><path d="M120 138H390" stroke="#ffdc92" stroke-width="4"/>
 <path d="M151 121H320L194 134H115" fill="#ffe39b"/>
 <path d="M157 149H383V165L239 156Z" fill="#b76844" opacity=".43"/>
 <g class="drape">
 <path d="M316 11Q320 59 349 92Q333 100 326 155Q357 169 395 148L394 10" fill="url(#linen)"/>
 <path d="M326 13Q330 61 357 94Q338 119 341 158M359 11Q351 52 367 88Q354 122 361 157" stroke="#ef924e" stroke-width="5" opacity=".6"/>
 <path d="M344 86Q358 78 390 77L391 90L348 98Z" fill="#fff6d7"/><path d="M346 95L390 87" stroke="#e8b163" stroke-width="2"/>
 </g>
 <g transform="translate(228 127)">
 <ellipse rx="25" ry="3" fill="#c7874b" opacity=".36"/>
 <path d="M0-14Q-7-41-23-48M0-12Q3-41 10-62M-1-12Q12-33 26-34" stroke="#527942" stroke-width="2"/>
 <path d="M-4-25Q-25-25-30-49Q-9-52-4-25M3-34Q-5-52 13-66Q21-44 3-34M7-25Q14-46 35-40Q27-21 7-25" fill="#639c56"/>
 <path d="M-5-23Q-27-17-32-33Q-9-36-5-23M7-30Q13-47 31-41Q15-38 7-30M2-44Q2-62 13-66" fill="#a2bf5a"/>
 <path d="M-16-23H16L12 0H-12Z" fill="#de7854"/><path d="M-15-19H7L5-1H-11" fill="#f3a061"/>
 <rect x="-18" y="-25" rx="2" width="36" height="7" fill="#fff5d6"/>
 </g>
 <path d="M117 207V165Q169 133 235 169L258 210" fill="#f2c383"/>
 <path d="M130 201Q142 162 168 161Q189 146 226 161Q238 161 253 183L218 210Z" fill="#fff9df" stroke="#e6ad80" stroke-width="2"/>
 <path d="M155 182Q186 158 208 168M171 190L196 178" stroke="#f1d9b4" stroke-width="4" stroke-linecap="round"/>
 <path d="M169 210Q195 175 225 175Q266 139 360 160L380 149V215H169Z" fill="url(#fabric)"/>
 <path d="M198 202Q256 143 367 174M192 215Q280 159 370 192M224 172L232 211M260 161L267 208M304 156L318 211M347 158L367 213" stroke="#e5f2cd" stroke-width="5" opacity=".53"/>
 <g fill="#fffef4"><circle class="mote" cx="267" cy="73" r="2"/><circle class="mote" cx="314" cy="54" r="1.7"/><circle class="mote" cx="189" cy="44" r="2"/></g></g>`;



 const passenger=()=>`
 <defs>${grad('glass','#83d3e9','#fff2b6')}${grad('cloth','#f7b672','#c47649',.3)}${grad('door','#567779','#173d45',.2)}</defs>
 <g transform="translate(285 146) scale(1.22) translate(-290 -140)"><path d="M0 0H380V215H0Z" fill="url(#door)"/>
 <path d="M0 0H375L353 136H0Z" fill="url(#glass)"/>
 <circle cx="210" cy="71" r="20" fill="#ffe275"/>
 <path d="M145 80q11-10 22-7q6-16 18-11q9 0 12 9q12 0 17 9ZM232 56q8-6 12-5q12-16 26 0q12 0 16 5" fill="#fffbed"/>
 <path d="M70 109Q130 65 188 96T285 78T370 90V146H56Z" fill="#91caba"/>
 <g class="hamlet">${repeat(4,i=>`<g transform="translate(${152*i} 0)">
 <path d="M0 116Q30 95 70 102L152 94V143H0Z" fill="#77b380"/>
 <path d="M25 119V94L41 84L60 96V116M85 116V88H106V118M109 121V80H130V118" fill="#fff3d1"/>
 <path d="M20 96L41 80L63 96Z" fill="#e67f55"/>
 <path d="M38 105H43M89 94H102M89 101H102M113 89H126M113 96H126" stroke="#72a49c" stroke-width="4" stroke-dasharray="5 3"/></g>`)}
 </g>
 <g class="grove">${repeat(5,i=>`<g transform="translate(${i*115} 0)">
 <path d="M0 122q12-21 28-9q9-11 26 2q25-18 38-1q16-4 23 7v14H0Z" fill="#548d61"/>
 <path d="M24 119V88M15 96l9 6" stroke="#786540" stroke-width="4"/>
 <path d="M24 101Q-3 95 6 81Q15 54 35 77Q54 100 24 101" fill="#60a066"/>
 <path d="M7 85q7-27 28-8q-9-4-16 1T7 85" fill="#a7d564"/></g>`)}</g>
 <path d="M80 125H364" stroke="#f7ffde" stroke-width="3"/><path class="passing" d="M42 125H450" stroke="#eff8e0" stroke-width="18" stroke-dasharray="4 38"/>
 <path d="M219 36L161 126H177L236 36M243 36L184 126H189L248 36" fill="#fffcdf" opacity=".3"/>

 <path d="M159 126L344 132L301 15H385V160L155 160Z" fill="#263e44"/>
 <path d="M309 15L351 130L383 141V13Z" fill="#f5dfb5"/>
 <path d="M325 16L364 128L380 132V18Z" fill="#d6b587"/>
 <path d="M188 25L211 117H220L198 24M204 24L226 117H229L208 24" fill="#fffefe" opacity=".19"/>
 <path d="M118 132L341 137L384 156V215H117Z" fill="url(#door)"/>
 <path d="M111 129L347 136L390 152L111 144Z" fill="#729692"/>
 <path d="M111 144L385 152" stroke="#c4dad0" stroke-width="2.4"/>
 <path d="M111 147L385 155" stroke="#183c40" stroke-width="2.8"/>
 <path d="M292 155L351 157L356 171L298 169Z" fill="#142f35" stroke="#73928d" stroke-width="2"/>
 <path d="M306 159L348 161L350 166L310 164Z" fill="#cbe1d7"/>
 <path d="M111 170L385 186V228H110Z" fill="#a9613e"/>
 <path d="M111 166L385 184V194L112 180Z" fill="url(#cloth)"/>
 <path d="M113 184L380 198" stroke="#ffd39b" stroke-width="1.7" stroke-dasharray="4 4"/>
 <path d="M218 132V118H225V132" fill="#34494e"/><rect x="216" y="114" width="11" height="7" rx="2" fill="#435f60"/>
 </g>`;

 const cart=(x,y,k)=>`<g class="parked" transform="translate(${x} ${y}) scale(${k})" stroke="#395450" stroke-width="1.55" stroke-linejoin="round" stroke-linecap="round">
 <ellipse cy="1" rx="37" ry="3.9" fill="#41575b" opacity=".26" stroke="none"/>
 <g fill="#293f44"><rect x="-23" y="-17" width="11" height="17" rx="3"/><rect x="10" y="-17" width="11" height="17" rx="3"/></g>
 <path d="M-14-52H30L32-16H-24Z" fill="#385454" opacity=".27"/>
 <path d="M19-53L18-19M30-53L31-21M-13-54L-25-24" stroke-width="2.7"/>
 <path d="M-15-51H31" stroke="#4f6962"/>
 <path d="M-10-36H27Q31-36 31-31L29-25H-13Z" fill="#b58c67"/>
 <path d="M-9-34H28" stroke="#fce2ba" stroke-width="2.4"/>
 <path d="M-10-23H31L27-16H-16Z" fill="#d5b088"/>
 <path d="M-2-19L6-31" stroke-width="3"/><ellipse cx="7" cy="-32" rx="8" ry="3.3" transform="rotate(32 7 -32)" stroke-width="2.2"/>
 <path d="M-25-24L-16-52H21L15-24Z" fill="#bce4e6" fill-opacity=".63"/>
 <path d="M-13-49L-22-27H-17L-7-49M-4-49L-13-27H-11L-1-49" fill="#f0ffff" opacity=".7" stroke="none"/>
 <path d="M-20-39H18" stroke-width="1.5"/>
 <path d="M-22-52L-18-57Q6-61 32-57L37-52L19-50H-22Z" fill="url(#topper)"/>
 <path d="M-27-23L-24-26H14L20-19H31V-9H-29Z" fill="#fffff4"/>
 <path d="M-26-22H13L19-18H-28Z" fill="#e5efd9" stroke="none"/>
 <path d="M-29-14H15V-8H-31Z" fill="#37514e"/>
 <path d="M-26-19H-18M5-19H13" stroke="#e5b860" stroke-width="2.6"/>
 <path d="M18-11H31" stroke="#2d504e" stroke-width="3"/>
 <path d="M19-20L22-50" stroke="#f9f8e6" stroke-width="2.2"/>
 ${[-22,13,29].map(a=>`<g transform="translate(${a} -7)"><ellipse ry="8" rx="5.6" fill="#253638"/><ellipse rx="3.2" ry="4.9" fill="#cadaD8"/><path d="M0-1v2" stroke-width="2.4"/></g>`).join('')}</g>`;
 const lobby=()=>`
 <defs>${grad('topper','#fffdf7','#c8d9d1')}${grad('yard','#8e9e9f','#dcded9',.19)}${grad('rearWall','#8daba4','#e5ebe1')}${grad('tube','#fffef2','#fffef2')}
 <linearGradient id="wash" x2="0" y2="1"><stop stop-color="#fffad7" stop-opacity=".46"/><stop offset="1" stop-color="#fffad7" stop-opacity="0"/></linearGradient>
 </defs>
 <rect width="380" height="215" fill="#efebd9"/>
<path d="M102 26H384V59H102Z" fill="#bcae96"/>
<path d="M97 33H380" stroke="#e0d4be" stroke-width="5"/>
 <rect y="52" width="380" height="55" fill="url(#rearWall)"/>
 <path d="M0 79H380V104H0Z" fill="#699281"/><path d="M0 79H380" stroke="#f8df8a" stroke-width="2"/>
 <path d="M0 38H380V63H0Z" fill="#887e71"/>
 <path d="M0 43H380M0 51H380" stroke="#a0967d" stroke-width="4"/>
 <path d="M0 48H380" stroke="#cc8663" stroke-width="2.4"/>
 <g data-depth="hall">
 ${repeat(4,i=>`<g transform="translate(${i*192-21} 0)">
 <rect x="25" y="62" width="42" height="19" rx="1.4" fill="#4b6664" stroke="#e1e8d9" stroke-width="2"/>
 <path d="M28 66H64M28 70H64M28 74H64M28 78H64" stroke="#91aba8" stroke-width="1.8"/>
 <rect x="101" y="61" width="61" height="39" fill="#97aaa7" stroke="#68807d" stroke-width="2.4"/>
 <path d="M102 66H161M102 71H161M102 76H161M102 81H161M102 86H161M102 91H161" stroke="#c5d1c7" stroke-width="2"/>
 <path d="M56 27L27 60H41L69 27M157 27L131 60H144L170 27" fill="#4d4b44"/>
 <path d="M0 34H11V102H0Z" fill="#d6dbce"/><path d="M11 34H17V102H11Z" fill="#859d99"/>
 <path d="M0 82H17V103H0Z" fill="#f6c157"/><path d="M0 89l10-7h7L0 96M4 102l13-11v7l-7 4" fill="#445356"/>
 <path d="M60 34V48M119 34V48" stroke="#354b4d" stroke-width="2"/>
 <path d="M44 55H139L171 101H18Z" fill="url(#wash)"/>
 <rect x="42" y="45" width="98" height="10" rx="2" fill="#354e4e"/><rect x="45" y="47" width="92" height="6" rx="2" fill="#fffdeb"/>
 <g transform="translate(169 61)"><rect width="18" height="19" rx="2" fill="#166451" stroke="#eaf6d7" stroke-width="1.3"/><path d="M6 15V4H10Q16 8 10 11H6" stroke="#fff9de" stroke-width="2.3"/></g></g>`)}
 </g>
 <rect y="102" width="380" height="114" fill="url(#yard)"/>
 <path d="M0 102H380V120H0Z" fill="#435c60" opacity=".18"/>
 <g data-depth="carts">
 ${repeat(11,i=>`<g transform="translate(${i*72+10} 0)">
 <path d="M-20 124H31L42 117H-14Z" fill="#38504e" opacity=".17"/>
 <path d="M-29 124L-36 129H29L35 125" stroke="#e5e5ce" stroke-width="2.4" opacity=".74"/>
 ${cart(0,120,.92)}
 </g>`)}
 </g>
 <g data-depth="lane">
 ${repeat(3,i=>`<g transform="translate(${360*i} 0)">
 <path d="M32 147H56M205 164H225M84 184H95M160 141H180M324 154H346" stroke="#6e8180" stroke-width="1.2" opacity=".35" stroke-linecap="round"/>
 <g fill="#627172" opacity=".28">${repeat(118,k=>`<ellipse cx="${((k*83+k*k*13)%359)}" cy="${130+((k*k*13+k*7)%72)}" rx="${.55+(k%5)*.26}" ry="${.36+(k%4)*.12}"/>`)}</g>
 <path d="M33 171H68L62 166H78L92 175L78 184H62L68 179H28ZM213 171H248L242 166H258L272 175L258 184H242L248 179H208Z" fill="#fff6d9" opacity=".66"/>
 </g>`)}
 </g>
 <ellipse class="walkShade" cx="287" cy="148" rx="38" ry="4.9" fill="#253635" opacity=".16"/>`;

 return `<div class="vista" aria-hidden="true"><svg viewBox="0 0 378 215" preserveAspectRatio="none" fill="none">
 <defs><linearGradient id="silk"><stop stop-color="#fffbed"/><stop offset=".52" stop-color="#fffbed"/><stop offset="1" stop-color="#fffbed" stop-opacity="0"/></linearGradient>
 <linearGradient id="crest" x2="0" y2="1"><stop stop-color="${hue}"/><stop offset=".66" stop-color="${hue}"/><stop offset="1" stop-color="${hue}" stop-opacity="0"/></linearGradient>
 </defs>
 ${home?room():drive?passenger():lobby()}
 <rect width="${home?195:drive?209:223}" height="215" fill="url(#silk)"/>
 <rect width="378" height="${home?40:drive?52:37}" fill="url(#crest)"/>
 <path d="M0 206H380V215H0Z" fill="#075740"/>
 </svg></div>`
}

const badge=`<svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path fill="#087246" d="M12 1Q10 1 8 3Q4 3 3 7Q0 10 2 14Q2 18 7 20Q11 24 15 21Q21 21 21 16Q25 12 21 8Q21 3 16 3Q14 1 12 1Z"/><path d="M7 12l3.2 3.3L17 9" stroke="white" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const speechMark=`<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="M5 18Q2 16 2 11Q2 3 12 3T22 11Q22 19 12 19H10L5 22Z" stroke-linejoin="round"/><path d="M7 11h.1M12 11h.1M17 11h.1" stroke-width="2.6" stroke-linecap="round"/></svg>`;
const icons={menu:'M3 6h18M3 12h18M3 18h18',bell:'M4 17h16l-2-3V9a6 6 0 00-12 0v5zM10 20q2 2 4 0',arrow:'M9 5l7 7-7 7',expand:'M14 4h6v6M20 4l-6 6M10 14l-6 6m0-6v6h6',close:'M6 6l12 12M18 6L6 18',tick:'M5 12l4.5 4.5L19 7',board:'M3 4h18v16H3ZM3 9h18M3 14.5h18M9 4v16',edit:'M4 20l1-5L17 3l4 4L9 19zM14 6l4 4',clock:'M22 12a10 10 0 11-20 0 10 10 0 1120 0M12 6v6l4 2',flag:'M5 21V3m0 1c5-4 10 4 15 0v10c-6 4-10-4-15 0',list:'M5 3H19V21H5ZM9 8h6m-6 4h6m-6 4h4',cup:'M6 4h12v4c0 5-3 7-6 7s-6-3-6-7ZM6 6H2q0 6 5 6m11-6h4q0 6-5 6m-5 3v5m-4 1h8',sun:'M6 16a6 6 0 1112 0M2 16h20M5 20h14M12 3v2m-8 1 2 2m14-2-2 2',check:'M22 12a10 10 0 11-20 0 10 10 0 1120 0M8 12l3 3 6-6',pin:'M20 10q0 4-8 12Q4 14 4 10a8 8 0 1116 0M15 10a3 3 0 11-6 0 3 3 0 116 0',swap:'M3 8h17l-4-4m5 12H4l4 4',moon:'M19 16A9 9 0 018 4a9 9 0 1011 12Z',info:'M22 12a10 10 0 11-20 0 10 10 0 1120 0M12 11v5m0-9v.5'};
const ic=(k,n=20)=>`<svg width="${n}" height="${n}" viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round" fill="none"><path d="${icons[k]}"/></svg>`;
const toolArt={
 predict:'<rect x="3" y="3" width="26" height="26" rx="6" fill="#e0f3ff"/><g stroke="none"><rect x="7.5" y="17" width="4" height="7" rx="1.6" fill="#56b6d7"/><rect x="14" y="12.5" width="4" height="11.5" rx="1.6" fill="#308eb5"/><rect x="20.5" y="8" width="4" height="16" rx="1.6" fill="#17668f"/></g>',
 calc:'<path d="M6 6v3q0 7 10 7T26 6M6 26v-3q0-7 10-7t10 10"/><rect x="2" y="3" width="8" height="6" rx="2.5" fill="#a7e6c7"/><rect x="22" y="3" width="8" height="6" rx="2.5" fill="#ffce87"/><rect x="2" y="23" width="8" height="6" rx="2.5" fill="#ffce87"/><rect x="22" y="23" width="8" height="6" rx="2.5" fill="#afdfff"/><rect x="10" y="11.5" width="12" height="9" rx="3.5" fill="#ffb655"/>',
 pay:'<path d="M8 2.5h11l7 7V26q0 3-3 3H8q-3 0-3-3V5.5q0-3 3-3Z" fill="#fff6dc"/><path d="M19 2.5V8q0 1.5 1.5 1.5H26Z" fill="#f8be6d"/><path d="M9.5 9h5M9.5 14h11M9.5 19H14M9.5 24h3" stroke-width="1.8"/><circle cx="23" cy="23" r="7.5" fill="#ffdb68"/><path d="m19.3 20.7 1.9 5 1.8-5 1.8 5 1.9-5m-7.9 2.1h8.4" stroke-width="1.35"/>',
 check:'<rect x="5" y="5" width="22" height="24" rx="4" fill="#bdedcc"/><rect x="11" y="3" width="10" height="5" rx="2" fill="#fff"/><path d="M10 17l4 4 8-9"/>',
};
function picture(id){return id==='cart'?cartIcon:`<svg width="32" height="32" viewBox="0 0 32 32" fill="none" stroke="#164b3b" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${toolArt[id]}</svg>`}
function cardArt(id){
 if(id==='cart')return fieldArt('cart');
 const colors={pay:['#ffe1a5','#f4be71','#efa25b','#cd7438'],count:['#c4e9e9','#8dcfca','#57ada5','#2d897e'],predict:['#b9e2dc','#88ceb3','#56ac89','#348869']}[id];
 const [a,b,c,shadow]=colors;
 const wallet=`<g transform="rotate(-7 128 68)">
 <rect x="81" y="45" width="93" height="58" rx="12" fill="#995934"/>
 <g transform="rotate(-15 105 48)"><rect x="90" y="21" width="64" height="44" rx="4" fill="#61c4a0"/><rect x="96" y="27" width="52" height="32" rx="3" fill="#bbefd1"/></g>
 <g transform="rotate(8 139 40)"><rect x="101" y="18" width="62" height="49" rx="4" fill="#8bdab4"/><path d="M109 29q5 0 5-5h36q0 5 6 5v31h-47Z" fill="#d9f5d0" stroke-width="1.7"/><circle cx="132" cy="44" r="11" fill="#6bc895"/></g>
 <rect x="80" y="50" width="96" height="54" rx="11" fill="#f79548"/><path d="M80 61q0-11 11-11h74q11 0 11 11v5H80Z" fill="#ffba65"/>
 <path d="M88 75v13q0 8 9 8h55" fill="none" stroke="#fdd394" stroke-width="2" stroke-dasharray="3 4"/>
 <rect x="144" y="64" width="35" height="24" rx="9" fill="#ffdf8c"/><circle cx="155" cy="76" r="4" fill="#f19642"/></g>
 <circle cx="84" cy="87" r="20" fill="#ffc149"/><circle cx="84" cy="87" r="15.5" fill="#ffe57d" stroke="#ee9e32" stroke-width="1.8"/><path d="M75 82l5 11 4-11 4 11 5-11m-19 5h20" stroke-width="2.4" fill="none"/>`;
 const schedule=`<g transform="rotate(-6 120 62)">
 <rect x="73" y="26" width="92" height="78" rx="12" fill="#409f8c"/><rect x="73" y="21" width="92" height="78" rx="12" fill="#fffef7"/>
 <path d="M73 44V33q0-12 12-12h68q12 0 12 12v11Z" fill="#66cbb6"/>
 <path d="M93 15v13m50-13v13" stroke-width="8"/><path d="M93 15v13m50-13v13" stroke="#ffe593" stroke-width="3"/>
 <g fill="#a4ddcd" stroke="none">${Array.from({length:8},(_,k)=>'<rect x="'+(85+k%4*18)+'" y="'+(54+Math.floor(k/4)*18)+'" width="12" height="12" rx="3"/>').join('')}</g>
 <path d="M86 59l4 5 9-11m5 6 4 5 9-11m-14 25 4 5 9-11" fill="none" stroke="#14664c" stroke-width="3"/></g>
 <circle cx="155" cy="84" r="22" fill="#ffdb69"/><path d="M144 84l8 8 14-17" fill="none" stroke-width="5"/>`;
 const forecast=`<path d="M58 86Q78 11 140 59" stroke-width="2.5" stroke-dasharray="4 6" fill="none"/>
 <ellipse cx="131" cy="92" rx="61" ry="14" fill="#bce481"/>
 <ellipse cx="145" cy="89" rx="13" ry="4.5" fill="#286a47"/>
 <path d="M145 89V16" stroke-width="3.5"/><path d="M145 17q18-8 41 9-22 2-41 16Z" fill="#ff8855"/>
 <circle cx="86" cy="84" r="21" fill="#fffef7"/><path d="M69 91q21 6 34-18c9 20-15 41-34 18" stroke="none" fill="#d7ecea"/>
 <path d="M78 92l2 1m5-6 2 1m4 7 2-1m1-11 2-1" stroke-width="3.5" stroke="#97bfba"/>`;
 return `<svg viewBox="0 0 200 120" aria-hidden="true">
 <circle cx="151" cy="43" r="32" fill="${id==='pay'?'#fff1ae':'#ffe08a'}"/>
 <path fill="${a}" d="M8 108Q58 27 116 64T205 48V122H8Z"/><path fill="${b}" d="M2 121Q52 90 114 94T205 65V121Z"/>
 <path fill="${c}" d="M60 121Q135 91 204 103V121Z"/>
 <ellipse cx="125" cy="105" rx="54" ry="6" fill="${shadow}"/>
 <g stroke="#194d3f" stroke-width="2.7" stroke-linejoin="round" stroke-linecap="round">${id==='pay'?wallet:id==='count'?schedule:forecast}</g>
 <path fill="#fff" d="M57 29q2 8 8 9-6 1-8 9-2-8-8-9 6-1 8-9M181 52q1 6 6 7-5 1-6 7-1-6-6-7 5-1 6-7"/></svg>`
}
function nextPredictionDay(today,posted){
 const ref=posted&&posted>=today?posted:today;
 const dt=new Date(ref+'T00:00:00Z');dt.setUTCDate(dt.getUTCDate()+1);
 for(let i=0;i<12&&window.homeClosed?.(dt.toISOString().slice(0,10));i++)dt.setUTCDate(dt.getUTCDate()+1);
 return dt.toISOString().slice(0,10)
}
function shortDay(iso){
 const dt=new Date(iso+'T00:00:00Z');
 return (dt.getUTCMonth()+1)+'월 '+dt.getUTCDate()+'일 ('+'일월화수목금토'[dt.getUTCDay()]+')'
}
let slideClock=0,slideView=null,pausedSlides=matchMedia('(prefers-reduced-motion:reduce)').matches;
function stopSlideClock(){clearTimeout(slideClock);slideClock=0}
function restartSlides(){
 stopSlideClock();
 if(!slideView||pausedSlides||document.hidden||!slideView.visible||slideView.down||slideView.hold||slideView.editing)return;
 slideClock=setTimeout(()=>{
 if(document.querySelector('dialog[open],.P.chatting,.phone.inChat')){restartSlides();return}
 slideView.turn(1);
 },5000)
}
document.addEventListener('visibilitychange',restartSlides);
function drawTools(cards){
 const box=roots.P.querySelector(".toolbox"),items={check:["라운드 점검"],predict:["근무 예측"],calc:["배치표 계산기"],pay:["회계"]};
 const index=slideView?.index||0;slideView?.destroy();
 const quick=[['check','점검'],['predict','예측'],['calc','계산기'],['pay','회계']];
 box.innerHTML=`<div class="dailyDeck" role="region" aria-label="나의 근무 요약" aria-roledescription="슬라이드"><div class="reelWindow">${cards.map(([id,title,stat,sub],i)=>`<button class="nextTask slide-${id}" data-act="tool" data-id="${id}" aria-label="${i+1}/4 ${title} ${stat} ${sub}"><div><span>${title} ${ic('arrow',15)}</span><strong>${stat}</strong><small>${sub}</small></div>${cardArt(id)}</button>`).join('')}</div>
 <div class="reelNav">${cards.map(([id,title],i)=>`<button class="slidePick" aria-label="${title} 보기" data-page="${i}"><i></i></button>`).join('')}<button class="autoSwitch"></button></div></div>
 <div class="iconShelf">${quick.map(([id,title])=>`<button data-act="tool" data-id="${id}" aria-label="${items[id][0]}">${picture(id)}<span>${title}</span></button>`).join('')}<button type="button" class="allToolsLink" data-act="menu"><svg viewBox="0 0 28 28" stroke="currentColor" stroke-width="2" fill="none" aria-hidden="true"><rect x="3" y="3" width="9" height="9" rx="2"/><rect x="16" y="3" width="9" height="9" rx="2"/><rect x="3" y="16" width="9" height="9" rx="2"/><rect x="16" y="16" width="9" height="9" rx="2" fill="#c8edda"/></svg><span>전체 메뉴</span></button></div>`;
 const deck=box.querySelector('.dailyDeck'),win=deck.querySelector('.reelWindow'),slides=[...win.children],picks=[...deck.querySelectorAll('.slidePick')],toggle=deck.querySelector('.autoSwitch');
 const view=slideView={index,turn,visible:false,hold:false,editing:false,down:null,destroy(){observer.disconnect();stopSlideClock();cancelAnimationFrame(frame)}};
 let frame=0,blockClick=false;
 const observer=new IntersectionObserver(([entry])=>{if(slideView!==view)return;view.visible=entry.isIntersecting&&entry.intersectionRatio>=.55;restartSlides()},{threshold:[0,.55]});
 observer.observe(deck);
 function label(){
 toggle.setAttribute('aria-label',pausedSlides?'자동 재생 시작':'자동 재생 일시정지');
 toggle.innerHTML=pausedSlides?'<svg viewBox="0 0 20 20"><path d="M6 3L17 10 6 17Z"/></svg>':'<svg viewBox="0 0 20 20"><rect x="5" y="4" width="3.5" height="12" rx="1"/><rect x="11.5" y="4" width="3.5" height="12" rx="1"/></svg>';
 }
 function flag(){
 slides.forEach((el,i)=>{el.inert=i!==view.index;el.setAttribute('aria-hidden',i!==view.index);picks[i].setAttribute('aria-pressed',i===view.index)});
 }
 function align(offset=0){
 slides.forEach((el,i)=>{el.style.transform='translate3d('+(((i-view.index+5)%4-1)*100+offset)+'%,0,0)'});
 }
 function turn(dir,offset=0,exact){
 cancelAnimationFrame(frame);stopSlideClock();
 const prev=view.index,next=exact??(prev+dir+4)%4;
 view.index=next;
 const instant=prev===next&&offset===0||matchMedia('(prefers-reduced-motion:reduce)').matches;
 const other=dir===0?(prev+(offset>0?3:1))%4:next;
 const side=dir||Math.sign(-offset)||1;
 const active=slides[prev]===tree.activeElement&&slides[prev].matches(':focus-visible');
 if(active&&next!==prev)picks[next].focus({preventScroll:true});
 flag();
 if(instant){align();restartSlides();return}
 slides.forEach((el,i)=>{if(i!==prev&&i!==other)el.style.transform='translate3d(200%,0,0)'});
 const t=performance.now();
 function move(now){
  const u=Math.min(1,Math.max(0,(now-t)/(offset?275:520))),k=offset?1-(1-u)**3:u*u*(3-2*u),x=offset*(1-k)-dir*100*k;
  slides[prev].style.transform='translate3d('+x+'%,0,0)';
  slides[other].style.transform='translate3d('+(x+100*side)+'%,0,0)';
  if(u<1)frame=requestAnimationFrame(move);else{frame=0;align()}
 }
 move(t);restartSlides()
 }
 picks.forEach((el,i)=>el.onclick=()=>turn(i>view.index?1:-1,0,i));
 toggle.onclick=()=>{pausedSlides=!pausedSlides;label();restartSlides();queueRefresh()};
 win.addEventListener('pointerdown',e=>{
 if(!e.isPrimary||e.button!==0||view.down)return;
 stopSlideClock();
 const width=win.clientWidth;
 let origin=0;
 if(frame){
  // Catch the moving card under the finger without jumping to the end of its animation.
  cancelAnimationFrame(frame);frame=0;
  const left=win.getBoundingClientRect().left;
  const offsets=slides.map(el=>(el.getBoundingClientRect().left-left)*100/width);
  view.index=offsets.reduce((best,x,i)=>Math.abs(x)<Math.abs(offsets[best])?i:best,view.index);
  origin=offsets[view.index];flag();align(origin);
 }
 blockClick=false;
 // Touch already captures the pressed child. Transferring it mid-swipe fires a
 // bubbling lostpointercapture and used to end the gesture on the second move.
 const owner=e.target;
 view.down={x:e.clientX,y:e.clientY,at:e.timeStamp,width,origin,offset:origin,id:e.pointerId,owner,axis:''};
 if(!owner.hasPointerCapture(e.pointerId))owner.setPointerCapture(e.pointerId);
 });
 function drag(p,e){
 const dx=e.clientX-p.x,dy=e.clientY-p.y;
 if(!p.axis){
  if(Math.max(Math.abs(dx),Math.abs(dy))<8)return;
  p.axis=Math.abs(dx)>Math.abs(dy)?'x':'y';
  blockClick=true;
 }
 if(p.axis!=='x')return;
 if(p.lastX!==e.clientX){p.lastX=e.clientX;p.movedAt=e.timeStamp}
 p.offset=Math.max(-100,Math.min(100,p.origin+dx/p.width*100));
 align(p.offset);
 }
 win.addEventListener('pointermove',e=>{
 const p=view.down;if(p&&p.id===e.pointerId)drag(p,e);
 });
 // Cancel only the native horizontal fling, never vertical scrolling or zoom.
 win.addEventListener('touchmove',e=>{
  if(e.cancelable&&e.touches.length===1&&view.down?.axis==='x')e.preventDefault();
 },{passive:false});
 function release(e){
 const p=view.down;if(!p||p.id!==e.pointerId)return;
 if(e.type==='lostpointercapture'&&e.target!==p.owner)return;
 const up=e.type==='pointerup';
 if(up)drag(p,e);
 view.down=null;
 const dx=e.clientX-p.x;
 // A brief pause while lifting a finger should not slow a short flick.
 const flick=Math.abs(dx)>=22&&e.timeStamp-p.movedAt<100&&Math.abs(dx)/Math.max(1,p.movedAt-p.at)>.32;
 const advance=up&&p.axis==='x'&&Math.sign(dx)===Math.sign(p.offset)&&(Math.abs(p.offset)>=15||flick);
 if(p.offset)turn(advance?-Math.sign(p.offset):0,p.offset);
 else restartSlides();
 }
 for(const name of ['pointerup','pointercancel','lostpointercapture'])win.addEventListener(name,release);
 win.addEventListener('pointerleave',e=>{if(!blockClick&&e.pointerType==='mouse')release(e)});
 win.addEventListener('click',e=>{if(blockClick&&(e.detail||e.pointerType)){e.stopPropagation();e.preventDefault();blockClick=false}},true);
 deck.addEventListener('keydown',e=>{
 if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
 e.preventDefault();e.stopPropagation();turn(e.key==='ArrowRight'?1:-1);picks[view.index].focus({preventScroll:true})
 });
 deck.addEventListener('focusin',e=>{if(e.target.matches(':focus-visible')&&e.target!==toggle){view.editing=true;stopSlideClock()}});
 deck.addEventListener('focusout',()=>{view.editing=false;restartSlides()});
 align();flag();label();restartSlides()
}
function fieldArt(id){
 return `<svg viewBox="0 0 200 120" aria-hidden="true"><circle cx="141" cy="44" r="30" fill="#ffde7a"/><path fill="#bfdfaf" d="M16 102Q68 20 123 66T212 52V122H16Z"/><path fill="#76bc85" d="M10 117Q58 95 117 92T205 59V120H10Z"/><path fill="#359360" d="M58 121Q115 85 210 100V121Z"/><path d="M174 89V32" fill="none" stroke="#155b42" stroke-width="2"/><path fill="#ee7650" d="M174 31l23 9-23 8Z"/><ellipse cx="111" cy="103" rx="43" ry="5" fill="#247455"/><g transform="translate(59 14) rotate(-6 51 50)">${id==="cart"?rideArt:picture(id).replace(/width="\d+" height="\d+"/,'width="100" height="100"')}</g></svg>`
}
const rideArt=`<g stroke="#164b3b" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
<path d="M8 73L22 28H80L84 75" fill="none"/><path d="M9 64L22 27H44L32 63Z" fill="#b9e6e7"/><path d="M18 54l17-18m-9 18l7-8" stroke="white" opacity=".8"/>
<path d="M42 67L35 51m-5 3l10-5M57 69V38" fill="none"/>
<path d="M47 60H60V42Q60 38 65 38Q69 38 68 43L66 65H45Q41 60 47 60Z" fill="#ffe4a7"/>
<path d="M69 60H81V45Q81 40 86 41V64H69Z" fill="#ffe4a7"/>
<path d="M12 59H32Q39 59 40 67L41 74H51V64H84L91 71V84H5L3 74Q4 61 12 59Z" fill="#fdfdf4"/>
<path d="M4 70H38L40 76H54V70H88L91 81H4Z" fill="#3cbd89"/>
<path d="M2 79H94V85H2Z" fill="#2b6255"/><path d="M16 28Q17 21 25 21H82Q91 21 91 28Z" fill="#fffef4"/>
<path d="M21 24H83" stroke="#f9d26c"/><path d="M6 67h8" stroke="#f4ba2f" stroke-width="4"/>
<circle cx="23" cy="84" r="12" fill="#324a46"/><circle cx="74" cy="84" r="12" fill="#324a46"/>
<circle cx="23" cy="84" r="6" fill="#f8fff6"/><circle cx="74" cy="84" r="6" fill="#f8fff6"/>
</g>`;
const isoDay=(base,n)=>new Date(Date.parse(base+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
function activeBoard(){
 const t=lastToday,today=kDate(),now=minutes(koreanTime(Date.now()));
 const provisional=gaCard?.date>today?gaCard:null;
 if(!provisional)selectedGa=false;
 const draft=selectedGa&&provisional;
 const model=window.homeRoundModel(t);
 const parts=model.R;
 const chosen=parts.findIndex(p=>p.part===selectedPart);
 const idx=chosen<0?model.cur:chosen;
 const r=parts[idx];
 let bd=_lastBoardArgs;
 if(r&&bd)bd=window.homeRoundBoard(bd,model,idx);
 if(draft){
  const names=Array.isArray(draft.names)?draft.names.slice():[];
  if(!names.length)for(const p of draft.near||[])names[p.n-1]=p.name;
  bd={state:{status:draft.status,myPosition:draft.pos,cutLine:draft.cut,course:draft.course,teeTime:draft.tee,roster3:names,teeGrid:draft.grid,rosterAt:draft.at},part:String(draft.part||'').replace(/부$/,'')};
 }
 const s=bd?.state||{},c=bd?.commute||{},offset=Number(bd?.dayOffset)||0;
 const mark=String(t?.date||'').match(/(\d{4})[년.-]\s*(\d{1,2})[월.-]\s*(\d{1,2})/);
 const iso=draft?draft.date:mark?mark[1]+'-'+mark[2].padStart(2,'0')+'-'+mark[3].padStart(2,'0'):isoDay(today,offset);
 const day=weekday(iso),month=+iso.slice(5,7);
 seasonPick=month<3||month===12?3:month<6?0:month<9?1:2;
 const label=bd?.part?(draft?(draft.danbu||/단부/.test(draft.part)?'단부제':bd.part+'부'):buName(bd.part,t.danbu)):'';
 const leave=s.status==='off'&&s.offReason!=='removed',waiting=['spare','near','waiting'].includes(s.status);
 const spare=waiting&&!draft&&!notOnBoard(s)?window.homeSpareRows(bd):null;
 const me=spare?.my||Number(s.myBoardNo||s.myPosition)||0;
 const rank=spare?.rank||Number(draft?.spareRank)||0;
 const isWork=['work','assigned','your_turn'].includes(s.status);
 const times=[c.leave,c.arrive,c.standby,c.tee||s.teeTime],points=times.map(minutes);
 const grid=Array.isArray(s.teeGrid)?s.teeGrid:[],list=Array.isArray(s.roster3)?s.roster3:[];
 // 앞 순번에서 빠진 사람을 아직 몰라 티오프가 둘 중 하나인 날 — 빠른 시각에 맞춰 준비한다.
 const mineTee=isWork?grid.find(v=>+v.pos===me):null,alt=mineTee&&mineTee.time===s.teeTime?mineTee.alt:null;
 const unsure=alt?(alt.time!==s.teeTime?'티오프 '+s.teeTime+' '+(s.course||'')+' 또는 '+alt.time+' '+alt.course+' 예상. 앞 순번에 빠진 분이 있어 빠른 시각에 맞췄어요.':'코스 '+(s.course||'')+' 또는 '+alt.course+' 예상. 앞 순번에 빠진 분이 있어요.'):'';
 const course=String(s.course||grid.find(v=>+v.pos===me)?.course||'').trim().replace(/\s*코스$/,'');
 const partId=iso+'-'+bd?.part;
 const sub=[me?me+'번':'',course?course+' 코스':''].filter(Boolean).join(' · ');
 const d={day,label,course,me,rank,spare,list,grid,sub,parts,idx,times,provisional,draft:!!draft,now,
  duty:!draft&&t?.duty?.kind?[t.duty.label||t.duty.kind,t.duty.start,t.duty.end].filter(Boolean).join(' · '):'',
  labels:['출발','도착',c.fixed?'출석 확인':'백대기','티오프'],place:'clock',hint:'오늘 배치',value:'확인 중',status:'배치 대기',note:'',original:!bd&&!!t?.duty,
  checked:Number(s.rosterAt||s.updatedAt)||0};
 if(draft){
  d.place='evening';d.status='가배치';d.hint=waiting?'예상 스페어':'예상 순번';d.value=(waiting?rank:me)||'미정';d.unit=Number(d.value)?'번':'';
  d.sub=[course&&course+' 코스',s.teeTime,waiting&&me?me+'번':''].filter(Boolean).join(' · ');
  d.note='본배치에서 시간과 순번이 바뀔 수 있어요.';
 }else if(t?.nextClosed?.iso>=today){
  // 내일이 휴장이고 오늘 일은 끝남 — 휴장일엔 배치표가 안 오니 여기서 넘긴다. 오늘 배치표는 '전체 배치표 보기'에 그대로.
  const nc=t.nextClosed;
  d.day=weekday(nc.iso);d.label='';d.me=0;d.spare=null;d.parts=[];d.duty='';d.original=false;if(!t.empty)d.boardDay=weekday(iso);
  d.place=['vernal','holiday','amber','snowday'][seasonPick];
  d.hint=nc.iso===today?'오늘은':'내일은';d.value='휴장';d.status='';d.sub=nc.reopen?shortDay(nc.reopen)+'부터 영업해요':'편히 쉬세요';
 }else if(leave){
  d.label='';d.me=0;
  d.place=s.offType==='sick'?'recovery':s.offType==='vacation'?'vacation':['vernal','holiday','amber','snowday'][seasonPick];
  d.hint=iso===today?'오늘은':isoDay(today,1)===iso?'내일은':'이날은';
  d.value=d.place==='recovery'?'병가':d.place==='vacation'?'휴가':'휴무';d.status='';d.sub=d.place==='recovery'?'푹 쉬세요':d.place==='vacation'?'잘 다녀오세요':'편히 쉬세요';
  if(s.offReason==='closed'){d.value='휴장';d.sub=label&&label!=='단부제'?label+' 휴장이에요':'편히 쉬세요'}
  else if(s._boardOff&&d.place!=='recovery'&&d.place!=='vacation'){d.value='배치 휴무';d.sub='순번 밖 · 대바로 들어갈 수 있어요'}
 }else if(spare){
  wasSpare=partId;d.place='lounge';d.status='배정 대기';d.hint=rank===1?'스페어':'내 앞 대기';
  d.value=rank===1?'다음 차례':rank-1;d.unit=rank===1?'':'명';d.sub=me+'번 · 스페어 '+rank+'번째';
  d.queueKey=partId+'-'+spare.cut+'-'+rank;
 }else if(isWork){
  if(!s.teeTime||points.some(n=>n===null)){
    d.hint='내 순번';d.value=me||'미정';d.unit=me?'번':'';d.status='근무 예정';d.sub=s.teeTime?s.teeTime+' 티오프':'티오프 미정';
    return d;
  }
  for(let i=2;i>=0;i--)if(points[i]>points[i+1])points[i]-=1440;
  const minutesNow=now-offset*1440;
  const end=bd.endAt??points[3]+(bd.holes===9?150:270);
  let phase=points.findIndex(n=>n>minutesNow);
  if(phase===-1)phase=minutesNow>=end?5:4;
  d.phase=phase;
  d.place=['resting','sprint','locker','hauling','ranging','resting'][phase];
  d.status=['근무 확정','출근 중','도착 후 준비','백대기','근무 중','티오프 지남'][phase];
  if(r?.chained&&phase<3){d.place='lunch';d.status='다음 부 준비';d.chained=true}
  if(wasSpare===partId){alertUntil=Date.now()+30000;wasSpare='';d.confirmed=true;d.justAssigned=true}
  if(Date.now()<alertUntil&&phase<2){d.place='lounge';d.confirmed=true}
  if(phase===1&&!d.confirmed&&Number(iso.slice(-2))%2)d.place='commute';
  if(phase===5){d.hint='티오프';d.value=times[3];d.note='오늘도 수고하셨어요.';return d}
  const n=d.chained?2:phase;
  const left=n===4?minutesNow-points[3]:points[n]-minutesNow;
  d.hint=n===4?'근무 시작 후':d.labels[n]+'까지';
  d.value=left>=60?Math.floor(left/60)+'시간'+(left%60?' '+left%60+'분':''):left;
  d.unit=left<60?'분':'';
  if(c.report&&phase<4){
    d.note='출근 보고 '+c.report+' · 백대기 '+c.standby+'~'+c.bagEnd;
    if(phase===2&&!d.chained){
      const remain=minutes(c.report)-minutesNow;
      if(remain>0){d.hint='출근 보고까지';d.value=remain;d.unit='분';d.times[2]=c.report;d.labels[2]='출근 보고'}
      else d.status='백대기 준비';
    }
    if(phase===3&&minutesNow>=minutes(c.bagEnd))d.status=points[3]-minutesNow>15?'광장 이동 준비':'티오프 준비';
  }
  if(c.fixed&&phase<4)d.note=c.note||'고정 시간표 · 출석 확인';
  if(unsure&&phase<4&&!c.fixed)d.note=unsure+(d.note?' '+d.note:'');
 }else if((s._swappedOut&&s.offReason!=='removed')||(t?.empty&&t?.latestBoard?.lineOut)){
  const lb=t?.latestBoard,liso=t?.empty&&lb?.iso?lb.iso:iso;if(liso!==iso)d.day=weekday(liso);
  d.label='';d.me=0;d.place=['vernal','holiday','amber','snowday'][seasonPick];
  d.hint=liso===today?'오늘은':isoDay(today,1)===liso?'내일은':'이날은';
  const gaveTo=String(s._selfPos&&s._selfPos.placedFor||lb?.lineOut?.gaveTo||'').trim();
  d.value='배치 휴무';d.status='';d.sub=gaveTo?'대바로 '+gaveTo+'님에게 넘김':'대바로 자리를 넘겼어요';d.note='다시 대바로 들어갈 수 있어요.';
 }else if(t?.empty&&t?.closed&&!t?.latestBoard){
  const up=t.closed.reopen;
  d.label='';d.me=0;d.place=['vernal','holiday','amber','snowday'][seasonPick];d.hint='오늘은';d.value='휴장';d.status='';
  d.sub=up?shortDay(up)+'부터 영업해요':'';d.closed=1;
 }else{
  d.value=s.offReason==='removed'?'순번 변경':notOnBoard(s)?'미배치':'확인 중';
  d.sub=$('heroTitle').textContent;d.note=$('heroSub').textContent;
 }
 return d;
}
function liveCards(d){
 const today=kDate(),posted=d.provisional?.date||window.homeProvisionalDay(today);
 // 본배치가 나온 날은 확률이 아니라 결과가 있는 날 — 그다음 영업일을 본다(12/24 '자료 대기'로 멈춰 있던 것)
 const boarded=window.homeBoardDay?.()||'',base=[posted||'',boarded,today].sort().pop(),target=nextPredictionDay(today,base);
 forecastDate=target;
 const chance=window.homeForecast(target);
 const cart=String(hwCartNo??'').trim().replace(/번$/,'');
 const pay=hwPay?.owner===meState.user?.id&&hwPay?.valid&&hwPay.month===today.slice(0,7)?hwPay:null;
 const heading=target===isoDay(today,1)?'내일 근무 확률':target!==isoDay(base,1)?'다음 영업일 근무 확률':target===isoDay(today,2)?'모레 근무 확률':'가배치 다음 날 근무 확률';
 return [
 ['cart','오늘 카트',cart?safe(cart)+'번':'번호 없음',cart?'라운드 점검':'눌러서 입력하기'],
 ['pay','이번 달 수입',pay?pay.revenueTotal.toLocaleString('ko-KR')+'원':'내역 보기','캐디피와 팁 포함'],
 ['count','이번 달 근무 횟수',pay?.rounds!=null?pay.rounds+'회':'기록 보기',pay?'근무 '+pay.workedDays+'일 · 부별 합산':'확정된 근무 기준'],
 ['predict',heading,chance==null?'자료 대기':chance+'%',weekday(target)+(chance==null?'':' 예상')]
 ];
}

function dizzyWelcome(){
 const face=document.querySelector('#view-didi .dd-companion .dd-face');
 const look=face?.querySelector('[data-j=look]');
 const eyes=look?.querySelector('[data-j=eyes]');
 if(!eyes||reduced.matches||!face.animate)return;
 const whirl=artist.querySelector('[data-j=dizzyFace]').cloneNode(true);
 whirl.style.display='';look.append(whirl);
 eyes.style.visibility='hidden';
 for(const p of whirl.children){
   p.style.transformBox='fill-box';p.style.transformOrigin='center';
   p.animate([{transform:'rotate(0)'},{transform:'rotate(360deg)'}],{duration:430,iterations:3});
 }
 const wobble=face.animate([0,14,-13,9,-6,3,0].map(n=>({transform:'rotate('+n+'deg)'})),{duration:1290,easing:'ease-in-out'});
 const end=()=>{eyes.style.visibility='';whirl.remove()};
 wobble.onfinish=wobble.oncancel=end;
}
function courseLine(d){
 const seen=new Set(),same=d.grid.filter(v=>{
  const pos=Number(v.pos);
  if(!d.course||String(v.course||'').trim().replace(/\s*코스$/,'').toUpperCase()!==d.course.toUpperCase()||!pos||seen.has(pos)||minutes(v.time)===null)return false;
  seen.add(pos);return true
 }).sort((a,b)=>minutes(a.time)-minutes(b.time)||a.pos-b.pos);
 const idx=same.findIndex(v=>Number(v.pos)===d.me);
 const rows=['앞 팀','내 팀','뒤 팀'].map((label,i)=>{
  const v=idx<0?(i===1?{time:d.times[3],pos:d.me}:null):same[idx+i-1];
  const name=v?(i===1?boardOwnerName():occName(d.list[Number(v.pos)-1])):'';
  return `<button data-act="board" ${i===1?'aria-current="true"':''}><span>${label}</span><strong>${safe(v?.time||'—')}</strong><span>${!v?idx<0?'미정':'없음':safe(name||'확인 중')}</span></button>`
 }).join('');
 return `<div class="listSheet inPlay"><div class="courseTop"><strong>${ic('flag',17)} ${safe(d.course?d.course+' 코스':'코스 미정')} 티오프</strong></div><div class="neighbors">${rows}</div></div>`
}
// Keep both destinations above the roster, including off days and long spare lists.
const shortcuts=`<div class="homeLinks" role="group" aria-label="배치표와 브리핑">
 <button type="button" class="mainLink" data-act="board"><b></b>${ic('arrow',16)}<small></small>
 <svg class="linkArt" aria-hidden="true" viewBox="0 0 120 68" fill="none">
<path d="M0 68Q18 45 48 45T120 15V68" fill="#208365"/>
<path d="M15 68Q37 53 64 51T120 33V68" fill="#47b37f"/>
<path d="M35 68Q51 57 81 55T120 42V68" fill="#89d697"/>
<ellipse cx="86" cy="54" rx="29" ry="6" fill="#c4e8a2" transform="rotate(-6 86 54)"/>
<ellipse cx="86" cy="54" rx="5" ry="1.7" fill="#336e56"/>
<path d="M86 54V13" stroke="#fff9df" stroke-width="2.5" stroke-linecap="round"/>
<path d="M87 13l23 8-23 9Z" fill="#ffcf63"/><circle cx="73" cy="56" r="2.5" fill="white"/>
<path d="M47 31q5-1 7 3 1-5 7-5m4-9q3 0 4 2 1-3 4-3" stroke="#83cfb2" stroke-width="1.6" stroke-linecap="round"/></svg>
 </button>
 <button type="button" class="briefLink" data-act="brief"><b></b>${ic('arrow',16)}<small></small>
<span class="briefPulse" aria-hidden="true">
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
   <path d="M10 3C11.3 10 12 11 19 13C12 14.6 11.4 16 10 23C8.5 16 7 14.6 1 13C7 11.2 8.6 10 10 3Z"/>
   <path d="M19 0Q19.6 4 24 5Q20 5.7 19 10Q18 5.7 14 5Q18 4 19 0Z" fill="#fff"/>
  </svg><span></span>
 </span>
 <svg class="briefSky" aria-hidden="true" viewBox="0 0 210 54" preserveAspectRatio="none" fill="none">
  <defs>
   <linearGradient id="briefIce" x2="1" y2=".2"><stop stop-color="#8375ff"/><stop offset=".5" stop-color="#50caff"/><stop offset="1" stop-color="#66ffd9"/></linearGradient>
   <linearGradient id="briefLilac"><stop stop-color="#6bfff0"/><stop offset=".5" stop-color="#7faaff"/><stop offset="1" stop-color="#ecafff"/></linearGradient>
   <linearGradient id="briefMist" x2="0" y2="1"><stop stop-color="#7efce9" stop-opacity=".75"/><stop offset=".5" stop-color="#55beff" stop-opacity=".36"/><stop offset="1" stop-color="#515bff" stop-opacity=".1"/></linearGradient>
  </defs>
  <g class="briefFlow">
   <path d="M-30 22C43 24 76 76 157 29S229 17 253 6V80H-30Z" fill="url(#briefMist)"/>
   <path d="M-30 22C43 24 76 76 157 29S229 17 253 6" stroke="url(#briefIce)" stroke-width="1.5"/>
  </g>
  <g class="briefFlow">
   <path d="M-28 48Q28 25 94 44C165 64 188 6 244 24V80H-28Z" fill="url(#briefLilac)" opacity=".38"/>
   <path d="M-28 48Q28 25 94 44C165 64 188 6 244 24" stroke="url(#briefLilac)" stroke-width="1.2"/>
   <path d="M-28 57Q37 21 101 47T245 11" stroke="#dcfbff" opacity=".64"/>
  </g>
 </svg>
 </button>
</div>`;
function syncLinks(d){
 const set=(selector,text)=>{
  const node=hero.querySelector('.homeLinks '+selector);
  if(node.textContent!==text)node.textContent=text;
 };
 set('.mainLink b',d.draft?'가배치 보기':'전체 배치표 보기');
 set('.mainLink small',d.closed?'오늘 휴장':d.boardDay?d.boardDay:d.checked?koreanTime(d.checked)+' 기준':d.day);
 // The briefing may cover a different date from the selected board.
const info=window.homeBriefInfo?.()||{};
 const link=hero.querySelector('.briefLink');
 const title=info.title||'근무 브리핑', date=info.iso?weekday(info.iso):'근무와 날씨';
 const old=info.failed||(info.checked&&Date.now()-info.checked>360000);
 const facts=old?[]:[...(info.facts||[])];
 if(info.checking)facts.splice(0,facts.length,'확인 중…');
 else if(old)facts.push('다시 확인하기');
 else if(info.checked&&info.iso)facts.push(koreanTime(info.checked)+' 확인');
 if(!facts.length)facts.push('브리핑 열기');
 const live=!old&&!!info.iso&&!!info.checked;
 link.classList.toggle('isLive',live);
 link.classList.toggle('isChecking',!!info.checking);
 set('.briefLink b',title);
 set('.briefLink small',date);
 const label=[title+' 열기',date,...facts].join(', ');
 if(link.getAttribute('aria-label')!==label){
  link.setAttribute('aria-label',label);
  link.dataset.start=String(Date.now());
 }
 const index=reduced.matches||pausedSlides||link.matches(':focus-visible')?0:
  Math.max(0,Math.floor((Date.now()-Number(link.dataset.start))/5000))%facts.length;
 const line=link.querySelector('.briefPulse span');
 if(line.textContent!==facts[index]){
  line.textContent=facts[index];
  if(!reduced.matches&&!pausedSlides)line.animate?.([{opacity:0,transform:'translateY(4px)'},{opacity:1,transform:'translateY(0)'}],{duration:400,easing:'ease-out'});
 }
 link.classList.toggle('isStill',pausedSlides||reduced.matches);
}
function sparePositions(d){
 // Keep the last assigned position visible even when the waiting list is long.
 const last=d.spare.cut;
 if(d.me<=last+4){
  const start=Math.max(1,Math.min(d.list.length-4,last,d.me-3));
  return Array.from({length:5},(_,i)=>start+i);
 }
 const start=Math.min(d.me-2,d.list.length-3);
 return [last,start,start+1,start+2,start+3];
}
function nearLine(d){
 if(!d.me||!d.list.length)return '';
 const raw=d.spare?sparePositions(d):[d.me-1,d.me,d.me+1];
 const rows=raw.filter(n=>n>0&&n<=d.list.length).map((n,i,items)=>{
  const gap=i>0&&n>items[i-1]+1;
  const tee=d.grid.find(v=>+v.pos===n)||(n===d.me?{time:d.times[3],course:d.course}:null);
  const person=n===d.me?boardOwnerName():d.spare?.nm(n)||occName(d.list[n-1]);
  return `<button class="nearRow${gap?' skipped':''}" data-act="board" ${n===d.me?'aria-current="true"':''}><span>${n}</span><span>${safe(person||'—')}${n===d.me?'<em>나</em>':''}</span><span>${safe(tee?.time||'—')}${tee?.alt?`<small style="display:block;font-size:11px;font-weight:600;opacity:.75">또는 ${safe([tee.alt.time!==tee.time?tee.alt.time:'',tee.alt.course!==tee.course?tee.alt.course:''].filter(Boolean).join(' '))}</small>`:''}</span><span>${d.spare&&n>d.spare.cut?'스페어 '+(n-d.spare.cut):safe(tee?.course?tee.course+' 코스':'—')}</span></button>`
 }).join('');
 return `<section class="near"><header><strong>${d.spare?'배정과 대기 순번':'앞뒤 순번'}</strong></header><div class="nearRow headings"><span>순번</span><span>이름</span><span>티오프</span><span>코스·대기</span></div>${rows}</section>`
}
function spareMessage(d){
 const next=d.rank===1?'다음은 내 차례예요!':d.rank+'팀 더 오면 차례예요!';
 return d.spare.cut+'번까지 배정됐어요.<br>'+next;
}
function controls(d){
 const tabs=d.provisional?`<nav><button data-act="main" aria-pressed="${!d.draft}">본배치</button><button data-act="ga" aria-pressed="${d.draft}">${d.provisional.date===isoDay(kDate(),1)?'내일 ':''}가배치</button></nav>`:'';
 const parts=!d.draft&&d.parts.length>1?`<nav>${d.parts.map((r,i)=>`<button data-act="part" data-id="${safe(r.part)}" aria-pressed="${d.idx===i}">${safe(r.part)}부 · ${r.spare?'스페어':safe(r.src.teeTime||'미정')}</button>`).join('')}</nav>`:'';
 return tabs+parts;
}
function paintBoard(d){
 const phase=d.phase;
 const times=phase<4?`<div class="progressLine">${d.times.map((tm,i)=>d.chained&&i<2?'':`<button data-act="detail" class="${i===phase?'currentTime':i<phase?'passed':''}"><span>${d.labels[i]}</span><i></i><b>${safe(tm)}</b></button>`).join('')}</div>`:'';
 const head=controls(d);
 const lower=(d.duty?'<p class="duty">'+safe(d.duty)+'</p>':'')+(d.note?'<p class="notice">'+safe(d.note)+'</p>':'')+(phase===4?courseLine(d):nearLine(d));
 const place=d.place;
 const signature=JSON.stringify([head,d.hint,d.status,d.label,d.day,d.value,d.sub,d.unit,place,d.confirmed,seasonPick,times,lower,d.queueKey]);
 if(signature===boardSig)return;
 if(queueKey!==(d.queueKey||'')){
  queueKey=d.queueKey||'';queueStart=performance.now();
  artist.classList.remove('speaking');
 }
 const prior=tree.activeElement?.dataset.act;
 const wide=String(d.value).length>=4,word=typeof d.value==='string'&&!wide;
 const text=`<div class="keyStat"><span>${safe(d.hint)}</span><b class="${wide?'wideStat':word?'restDay':''}">${safe(d.value)}${d.unit?'<small>'+d.unit+'</small>':''}</b><span>${safe(d.sub)}</span></div>`;
 const pending=d.draft||d.spare||phase===undefined;
 const tag=d.status?`<b class="${pending?'pending':''}">${pending?'':badge}${safe(d.status)}</b>`:'';
 const pose=place+'-'+seasonPick+'-'+!!d.confirmed;
 if(pose!==scene){
  const landscape=petStage(d);
  hero.innerHTML='<div class="chooser"></div><section class="card"><div class="field"><div class="sceneTop">'+landscape+'<div class="dateBand"></div><div class="summaryView"><div class="meadow"></div><div class="keyStat"></div></div></div><div class="timeline"></div></div>'+shortcuts+'<div class="under"></div></section>';
  hero.querySelector('.meadow').append(artist);
  root.dataset.place=place;root.dataset.season=seasonPick;
  root.dataset.watch=d.confirmed?'confirmed':d.spare?'on':'';
  if(!rig)rig=mountDidi(artist.querySelector('i'),'P');
  rig(place,d.justAssigned);scene=pose;
 }
 root.dataset.light=d.now>=960?'dusk':d.now>=420?'day':d.now>=380?'sunny':'dawn';
 if(place==='sprint')lightCommute();
 const message=d.confirmed?'근무가 잡혔어요!<br>'+safe(d.times[3])+' 티오프':d.spare?spareMessage(d):speechMark+'디디에게 묻기';
 artist.querySelector('b').innerHTML=message;
 artist.setAttribute('aria-label',d.spare?message.replace('<br>',' ')+' 디디 채팅 열기':'디디 채팅 열기');
 hero.querySelector('.chooser').innerHTML=head;
 hero.querySelector('.dateBand').innerHTML='<div>'+safe(d.day)+(d.label?'<span>'+safe(d.label)+'</span>':'')+'</div>'+tag;
 hero.querySelector('.keyStat').outerHTML=text;
 hero.querySelector('.timeline').innerHTML=times;
 hero.querySelector('.under').innerHTML=lower;
 boardSig=signature;
 if(prior&&!tree.activeElement)hero.querySelector('[data-act="'+prior+'"]')?.focus({preventScroll:true});
}
let lastRefresh='',lastForecast=0,forecastBoard='',scheduled=false,brake=0;
// 홈 하단은 바로가기 목록과 분리해 빌보드 갱신 중에도 손가락 동작을 유지한다.
const newsLink=document.createElement('button');
newsLink.type='button';newsLink.className='newsLink';
newsLink.innerHTML=`<span class="newsLine"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" aria-hidden="true"><path d="M4.5 20.5H19a2 2 0 0 0 2-2v-15H6.5v15a2 2 0 0 1-4 0V8h4"/><path stroke-width="2.5" d="M10 8h7.5"/><path d="M10 12h3m-3 4h3"/><path stroke="none" fill="#bd6246" d="M15 11h3v6h-3z"/></svg><b>캐디 뉴스</b><small></small>
 <span class="newsHint" aria-hidden="true"><span>아래로 쓸어 보기</span><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m5 5 5 5 5-5m-10 5 5 5 5-5"/></svg></span></span>
 <span class="newsStory"><strong></strong><img alt="" hidden decoding="async"></span>`;
root.querySelector('.phone').append(newsLink);
const newsTitle=newsLink.querySelector('strong'),newsDate=newsLink.querySelector('small'),newsPhoto=newsLink.querySelector('img'),newsHint=newsLink.querySelector('.newsHint span');
let newsRequest=null,nextNews=0,newsGesture=null,noNewsClick=0;
function newsPreview(post){
 newsTitle.textContent=post?.title||'근무와 수입에 도움 되는 소식을 만나보세요';
 const date=post?.at?new Date(post.at+32400000):null;
 newsDate.textContent=date&&Number.isFinite(+date)?(date.getUTCMonth()+1)+'월 '+date.getUTCDate()+'일':'';
 const key=post?.photo?.key;
 const src=/^[a-f0-9]{64}\.(jpg|png|webp)$/.test(key)?'/api/news/photo/'+key:'';
 if(src&&newsPhoto.getAttribute('src')!==src){newsPhoto.hidden=false;newsPhoto.src=src}
 if(!src){newsPhoto.hidden=true;newsPhoto.removeAttribute('src')}
 newsLink.setAttribute('aria-label','캐디 뉴스 열기'+(post?.title?' · '+post.title:''));
}
newsPreview();
newsPhoto.onerror=()=>{newsPhoto.hidden=true;newsPhoto.removeAttribute('src')};
async function updateNews(now){
 if(newsRequest||now<nextNews||!window.newsOpen)return;
 const ctl=new AbortController();newsRequest=ctl;
 const timeout=setTimeout(()=>ctl.abort(),9000);
 try{
  const r=await fetch('/api/news?brief=1',{cache:'no-store',signal:ctl.signal});
  if(!r.ok)throw Error();
  const j=await r.json();
  if(!j.ok)throw Error();
  if(ctl===newsRequest){newsPreview(j.posts?.[0]);nextNews=now+300000}
 }catch{if(ctl===newsRequest){newsPreview();nextNews=now+60000}}
 finally{clearTimeout(timeout);if(ctl===newsRequest)newsRequest=null}
}
function openNews(pull){
 if(home.hidden||host.hidden||!meState?.authed||!window.newsOpen||document.querySelector('dialog[open]'))return;
 window.newsOpen();
 const page=$('cn-page');
 if(page&&pull&&!reduced.matches)page.animate?.([{transform:'translateY(-32px)',opacity:.6},{transform:'translateY(0)',opacity:1}],{duration:240,easing:'cubic-bezier(.2,.75,.2,1)'});
 page?.addEventListener('close',()=>{nextNews=0;queueRefresh()},{once:true});
}
function beginNews(x,y){
 newsGesture={x,y,moved:false,cancel:false,ready:false};
 noNewsClick=0;
}
function pullNews(x,y,ev){
 const g=newsGesture;if(!g||g.cancel)return;
 const dx=Math.abs(x-g.x),dy=y-g.y;
 if(!g.moved&&Math.max(dx,Math.abs(dy))<6)return;
 g.moved=true;
 if(dy<0||dx>dy*.85){g.cancel=true;g.ready=false;newsLink.classList.remove('pulling','ready');newsHint.textContent='아래로 쓸어 보기';return}
 if(ev.cancelable)ev.preventDefault();
 g.ready=dy>=44;
 newsLink.style.setProperty('--pull',Math.min(1,dy/44));
 newsLink.classList.add('pulling');newsLink.classList.toggle('ready',g.ready);
 newsHint.textContent=g.ready?'놓으면 열려요':'아래로 쓸어 보기';
}
function endNews(cancel){
 const g=newsGesture;newsGesture=null;
 newsLink.classList.remove('pulling','ready');newsLink.style.removeProperty('--pull');newsHint.textContent='아래로 쓸어 보기';
 if(!g)return;
 if(g.moved||cancel)noNewsClick=performance.now()+550;
 if(!cancel&&g.ready)openNews(true);
}
newsLink.addEventListener('touchstart',e=>{
 if(e.touches.length!==1)return endNews(true);
 const t=e.touches[0];beginNews(t.clientX,t.clientY);
},{passive:true});
newsLink.addEventListener('touchmove',e=>{
 if(e.touches.length!==1)return endNews(true);
 const t=e.touches[0];pullNews(t.clientX,t.clientY,e);
},{passive:false});
newsLink.addEventListener('touchend',e=>{
 if(e.touches.length)return endNews(true);
 const t=e.changedTouches[0];if(t)pullNews(t.clientX,t.clientY,e);
 endNews(false);
},{passive:false});
newsLink.addEventListener('touchcancel',()=>endNews(true));
newsLink.addEventListener('pointerdown',e=>{
 if(e.pointerType!=='mouse'||e.button!==0)return;
 beginNews(e.clientX,e.clientY);newsLink.setPointerCapture(e.pointerId);
});
newsLink.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')pullNews(e.clientX,e.clientY,e)});
newsLink.addEventListener('pointerup',e=>{if(e.pointerType==='mouse')endNews(false)});
newsLink.addEventListener('pointercancel',e=>{if(e.pointerType==='mouse')endNews(true)});
newsLink.addEventListener('click',e=>{if(!e.detail||performance.now()>=noNewsClick)openNews(false)});
function restore(){
 host.hidden=true;home.classList.remove('dayReady','dayDetail');stopSlideClock();
}
function reset(){
 newsRequest?.abort();newsRequest=null;nextNews=0;endNews(true);newsPreview();
 forecastBoard='';
 queueKey='';artist.classList.remove('speaking');
 restore();boardSig=toolSig=selectedPart=wasSpare=lastRefresh='';selectedGa=detail=false;alertUntil=0;
 slideView?.destroy();slideView=null;root.querySelector('.toolbox').replaceChildren();
 hero.querySelector('.under')?.replaceChildren();hero.querySelector('.timeline')?.replaceChildren();
}
function refresh(){
 if(!loaded||document.hidden||home.hidden)return;
 if(!meState?.authed||meState.needsOnboarding||meState.pending||meState.status==='disabled'||!lastToday||testerAsMember||!window.__boardFWanted()){restore();return}
 try{
  const d=activeBoard();
  if(d.original){restore();return}
  // Refresh on a new publication, not on switching parts or selecting a tab.
  const publication=[lastToday.date,lastToday.state?.rosterAt,gaCard?.date,gaCard?.at].join('|');
  const now=Date.now(),today=kDate();
  if(lastRefresh!==today){
   if(lastRefresh){hwCartNo=null;hwPay=null;loadHomeWidgets();loadToday()}
   const info=window.homeBriefInfo?.();
   lastForecast=!lastRefresh&&(info?.checked||info?.checking)?now:0;
   lastRefresh=today;forecastBoard=publication;
  }
  if(now-lastForecast>=300000||(publication!==forecastBoard&&now-lastForecast>=15000)){
   if(window.refreshHomeForecast()){
    forecastBoard=publication;lastForecast=now;
   }
  }
  const cards=liveCards(d),hash=JSON.stringify(cards);
  if(toolSig!==hash&&!slideView?.down){drawTools(cards);toolSig=hash}
  paintBoard(d);
  syncLinks(d);
  host.hidden=false;
  updateNews(now);
  const sky=getComputedStyle(root).getPropertyValue('--sky');
  if(sky)home.closest('main').style.setProperty('--home-sky',sky);
  home.classList.add('dayReady');home.classList.toggle('dayDetail',detail);
 }catch(err){restore();console.warn('Home view unavailable',err.name)}
}
function queueRefresh(){
 if(scheduled)return;scheduled=true;
 queueMicrotask(()=>{scheduled=false;refresh()})
}
tree.addEventListener('click',event=>{
 const b=event.target.closest('[data-act]');if(!b)return;
 const id=b.dataset.id;
 switch(b.dataset.act){
 case 'didi':{
  if(brake)return;
  const face=artist.querySelector('i');
  const open=()=>{const stopped=!!brake;brake=0;if(home.hidden||host.hidden)return;$('didi-launch')?.click();if(stopped){dizzyWelcome();rig('sprint')}};
  if(root.dataset.place==='sprint'&&face.brakeAtTap&&!reduced.matches){face.brakeAtTap();brake=setTimeout(open,405)}else open();
  break}
 case 'main':case 'ga':selectedGa=b.dataset.act==='ga';refresh();break;
 case 'part':selectedPart=id;refresh();break;
 case 'board':if(selectedGa&&gaCard)window.openGaFull();else showView('board');break;
 case 'detail':detail=!detail;refresh();if(detail){gaGo(selectedGa?1:0,false);gaFit();$('heroPager').scrollIntoView({block:'start'})}break;
 case 'brief':window.briefOpen();break;
 case 'menu':menuOpen();break;
 case 'tool':
  if(id==='predict')window.fcOpen(forecastDate);
  if(id==='calc')window.bpOpen();
  if(id==='pay')showView('settle');
  if(id==='count')showView('worklog');
  if(id==='cart'||id==='check')showView('cart');
  break;
 }
});
const watch=new MutationObserver(queueRefresh);
watch.observe(home,{attributes:true,attributeFilter:['hidden']});
for(const id of ['boardSlot','hwCartNum','hwPayNum','gaSwD','heroTitle'])watch.observe($(id),{childList:true});
window.addEventListener('home:reset',reset);
window.addEventListener('home:forecast',queueRefresh);
document.addEventListener('visibilitychange',queueRefresh);
window.addEventListener('pageshow',queueRefresh);
setInterval(queueRefresh,5000);
style.onload=()=>{loaded=true;refresh()};
tree.append(style,frame);


})();
