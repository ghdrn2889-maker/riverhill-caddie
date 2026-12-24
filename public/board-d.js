// 캐디 총무 · 전체 배치표. Use the app's membership, swap and rank decisions unchanged.
(()=>{
'use strict';
const view=document.getElementById('view-board');
if(!view||!Element.prototype.attachShadow)return;
const box=document.createElement('div');
box.id='teeBoard';
// Keep the shared mascot in the light DOM so it uses the same styles as other pages.
const waitSlot=document.createElement('div');
waitSlot.id='teePending';
waitSlot.slot='pending';
box.appendChild(waitSlot);
const tree=box.attachShadow({mode:'open'});
const host=document.createElement('section');
host.className='phone d';
const sheet=document.createElement('style');
sheet.textContent=`
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
button,input{border:0;font:inherit;color:inherit;letter-spacing:inherit;background:none;padding:0}
button{display:inline-flex;justify-content:center;align-items:center;gap:5px;cursor:pointer;min-height:40px;font-weight:650;touch-action:manipulation}
button:focus-visible,input:focus-visible{outline:2px solid #368f80;outline-offset:-2px}
button:active{opacity:.62}
svg{flex:none;display:block}
.phone{width:390px;height:844px;background:white;border-radius:30px;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 16px 36px -22px #14372a44,0 0 0 1px #14372a10;position:relative;--ink:#075b47;--accent:#067057;--soft:#ddf4e9;--line:#459e80;--bg:#eff8f3;--quiet:#45685b;--border:#a1cabb;--pale:#c8e9d8;--paper:#e7f5ed}
.phone[data-day="1"]{--ink:#875008;--accent:#9c5c07;--soft:#fff1ce;--line:#ce861a;--bg:#fff8e8;--quiet:#806337;--border:#dcb975;--pale:#f6d794;--paper:#fff4dc}
.phone[data-day="-1"]{--ink:#3a5066;--accent:#47637c;--soft:#e9f0f8;--line:#879caf;--bg:#edf3f7;--quiet:#586e80;--border:#a4b2c0;--paper:#ecf2fa}
.top{display:grid;grid-template-columns:82px 1fr 82px;align-items:center;height:54px;padding:0 6px;flex:none;background:#fff}
.top button{width:40px}
.top div{display:flex;justify-content:flex-end}
h1{margin:0;text-align:center;font-size:19.5px;font-weight:760;letter-spacing:-.035em}
nav{display:flex;flex:none;border-bottom:1px solid #e2e8e5;padding:0 16px;gap:8px}
nav button{position:relative;height:46px;flex:1;color:#66716d;gap:7px;font-weight:650;font-size:16.5px}
nav small{font-size:14px;font-weight:520;letter-spacing:-.01em}
nav [aria-pressed=true]{font-weight:770;color:var(--ink)}
nav [aria-pressed=true] small{font-weight:650}
nav [aria-pressed=true]:after{content:"";position:absolute;bottom:-1px;left:0;right:0;height:3px;border-radius:3px 3px 0 0;background:var(--accent)}
.parts,.tools{display:flex;align-items:center;justify-content:space-between}
.part{padding:3px;background:#f0f3f1;border-radius:11px;display:flex}
.part button{min-height:33px;width:56px;color:#596762;font-weight:620;font-size:15px}
.part [aria-pressed=true]{border-radius:8px;background:#fff;color:#13382e;box-shadow:0 1px 4px #152d2226;font-weight:760}
.tally{font-size:14.5px;color:#53605b;display:flex;align-items:center;gap:8px}
.tally b{color:#24352f;font-weight:720}
.tally i,.second i{height:12px;width:1px;background:#cdd7d2}
.first b{font-weight:750}
.sort{display:flex;gap:3px}
.sort button{font-size:15px;color:#6c7873;padding:0 5px;font-weight:580}
.sort [aria-pressed=true]{color:#1a3028;font-weight:745}
.sort svg{color:var(--accent)}
.sort:before{content:'';order:1;align-self:center;height:12px;width:1px;background:#dce2df;margin:0 3px}
.sort button:last-child{order:2}
.jump{color:var(--ink);font-size:15px;padding:0 5px;font-weight:700}
.cols,.row{display:grid;grid-template-columns:18% 33% 19% 30%;align-items:center;text-align:center}
.cols{background:#f5f7f6;color:#576660;font-size:13.5px;font-weight:610;flex:none;border-block:1px solid #e9eeeb;height:35px}
.cols span:nth-child(2),.name{text-align:left;padding-left:10px}
.cols span:last-child,.when{text-align:right;padding-right:21px}
.list{flex:auto;min-height:0;overflow:auto;overscroll-behavior:contain;scrollbar-width:none;touch-action:pan-y pinch-zoom;position:relative;padding-bottom:env(safe-area-inset-bottom)}
.list::-webkit-scrollbar{display:none}
.row{height:48px;position:relative;font-size:16.5px;line-height:1.2}
.row+.row:before{content:'';position:absolute;top:0;left:16px;right:16px;border-top:1px solid #edf0ee}
.num{color:#56655f;font-weight:540;font-size:16px}
.name{font-weight:610;display:flex;align-items:center;gap:6px}
.course{font-size:14px;font-weight:630;color:#4a6861;letter-spacing:.01em}
.course.in{color:#50688a}
.when{font-weight:660;letter-spacing:0;font-size:17.5px}
.row.me{background:var(--soft);box-shadow:inset 4px 0 var(--accent);color:var(--ink)}
.me .num,.me .name,.me .when,.me .course{color:inherit;font-weight:760}
.name em{font-style:normal;font-weight:720;font-size:12px;background:var(--accent);padding:3px 5px;border-radius:5px;color:white;line-height:1.05}
.row.me:before,.row.me+.row:before{content:none}
.spare:not(.me){color:#5c6b65}
.spare .when{font-size:15px;letter-spacing:-.02em;font-weight:590}
.cut{height:34px;font-size:13px;font-weight:660;display:flex;align-items:center;justify-content:center;gap:10px;color:var(--ink);padding:0 16px}
.cut:before,.cut:after{content:"";border-top:1px dashed var(--border);flex:1}
.lookup{display:flex;align-items:center;gap:10px;padding:8px 14px;border-bottom:1px solid #edf0ee}
.lookup label{display:flex;gap:10px;align-items:center;flex:1;background:#f1f5f3;border-radius:10px;padding:0 10px;color:#5c736a}
.lookup input{min-width:0;width:100%;height:41px;font-size:16px;color:#19352b}
.lookup button{font-size:15px;padding:0 3px}
.empty{text-align:center;padding:52px 10px;color:#64716b;font-size:15px}
.foot{color:#6c7b74;font-size:13px;text-align:center;padding:22px 10px 32px}
[hidden]{display:none!important}
@media(max-width:359px){.top{grid-template-columns:78px 1fr 78px}.top button{width:37px}.over{padding:10px 12px 0}.personal{padding:10px 12px;min-height:80px}.personal svg{max-width:35%}.part button{width:48px}.tally{gap:6px;font-size:13.5px}.row{height:46px}.when,.cols span:last-child{padding-right:14px}.personal .second{gap:6px}.second strong{font-size:23px}.second small{font-size:15px}.pair .name{gap:4px;font-size:14.5px}nav{padding:0 10px}nav button{font-size:15px}nav small{font-size:13px}.name{gap:4px}}
@media(max-height:700px){.top{height:45px}nav button{height:40px}.tools{height:46px}.personal{margin-top:8px;min-height:68px;padding:9px 13px}.personal svg{width:111px}.second strong{font-size:22px}.over{padding-top:8px}.row{height:44px}}
.row{height:var(--row,48px)}
.spLabel{background:#f5f7f6;margin-top:0}
.spLabel span:first-child{padding-left:0}


.phone{--deep:#074f42;--dew:#e6f4ed;--hot:#ffe197;--top:#134f43}
.phone[data-day="1"]{--top:#2d4658}
.phone[data-day="-1"]{--deep:#344957;--top:#344957}
.top{height:53px;padding:0 9px}
.top button{width:41px}
.dayline,.toolrow,.cbar,footer,.digest,.return,.primary,.courseHd>span,.reserve,.waitTitle{display:flex;align-items:center;justify-content:space-between}
.top,.dayline,.toolrow,.cbar,footer,.digest,.cols{flex:none}
.toolrow,.cbar{padding:0 16px;height:47px}
nav{padding:0;border:0;gap:0}
nav button{height:43px;font-size:16px}
nav small{font-size:13.5px}
.sort{gap:1px;margin-right:-4px}
.sort button{font-size:14px;padding:0 4px;gap:2px}
.tally{font-size:14px;gap:7px}
.tally b{font-weight:710}
.tally i{height:11px}
.part{border-radius:9px}
.part button{width:46px;min-height:30px;font-size:14.5px}
.primary{font-size:16px;font-weight:630;gap:10px;justify-content:flex-start;line-height:1.15;margin-top:4px}
.primary b{font-size:24px;font-weight:770;letter-spacing:-.025em}
.primary s{width:1px;height:14px;background:currentColor;opacity:.35}
.status{font-weight:590;font-size:14px}
.return{min-height:40px;gap:6px;padding:0 13px;border-radius:30px;font-size:14.5px}
.courseHd,.slot{display:grid;grid-template-columns:1fr 21.5% 1fr;align-items:center;text-align:center}
.courseHd{position:sticky;top:0;background:#edf2ef;z-index:2;height:36px;color:#4b6359;border-bottom:1px solid #dfe8e3}
.courseHd>span{justify-content:center;gap:6px;font-size:14px;letter-spacing:.005em;font-weight:700}
.courseHd>span:nth-child(2){font-size:13px;letter-spacing:-.03em;font-weight:610}
.courseHd>span:last-child{color:#485b76}
.slot{height:52px;margin:0 8px;position:relative}
.slot+.slot{border-top:1px solid #eef1ee}
.slot strong{font-size:17px;font-weight:690;letter-spacing:-.015em;color:#1e3b32;z-index:1;position:relative}
.slot .name{padding:0;justify-content:center;gap:8px;font-size:16.5px;font-weight:610;min-height:37px}
.slot .num{font-size:14px;display:inline-block;min-width:19px;color:#73807a;text-align:center}
.slot .me,.reserve.me{background:var(--soft);border-radius:10px;color:var(--ink);font-weight:740}
.slot .me{gap:5px}
.slot.on strong{color:var(--accent);font-weight:780}
.waitTitle{height:32px;padding:0 19px;background:#f3f5f2;font-size:13.5px;color:#54645d;font-weight:590}
.reserve{height:43px;margin:0 8px;padding:0 12px}
.reserve+.reserve{border-top:1px solid #eef0ed}
.reserve .name{padding:0;font-weight:600}
.reserve .num{width:34px;font-size:15px}
.reserve .place{font-weight:610;font-size:15px}
.reserve.me .name,.reserve.me .place{font-weight:740}
@media(max-width:375px){
.tally,.c .tally{gap:5px;font-size:13.5px}.sort button{font-size:13px;padding:0 3px}
}
@media(max-width:344px){
.primary{gap:7px;font-size:14px}.b .primary b,.c .primary b{font-size:22px}.status,.c .status{font-size:13px}.slot .num{font-size:13px;min-width:16px}.slot .name{font-size:14px}.slot em{font-size:11px;padding:2px 4px}
}



.phone{--side:18px;--mid:22%;--paper:#fff;--lawn:#a3d6a0;--fairway:#66afa0;--light:#f0f7f4;--soft:#d9f3e7}
.phone[data-day="1"]{--soft:#ffedc0;--light:#fff7e8;--lawn:#c2d08b;--fairway:#9bb670;--ink:#7e4b09;--accent:#96590c}
.phone[data-day="-1"]{--soft:#e6edf4;--light:#f2f6fa}
.top{height:55px}
.d .top{display:flex;gap:0;justify-content:flex-start}
.d h1{text-align:left;font-size:19.5px;margin:0 14px 0 3px}
.d .top>div:last-child{margin-left:auto}
.d .top .part button{width:45px}
.d .dayline{padding:0 15px}
.d nav{width:100%;border:0;background:#f0f3f2;border-radius:11px;padding:3px}
.d nav button{color:#55655f;min-height:38px;height:38px;font-size:15.5px}
.d nav [aria-pressed=true]{background:white;color:var(--ink);border-radius:9px;box-shadow:0 1px 4px #11251e24}
.d nav button[aria-pressed=true]:after{display:none}
.toolrow{height:49px;padding:0 var(--side)}
.tally,.sort button{font-size:14.5px}
.d footer{background:var(--light);border-top:1px solid var(--border);padding:13px var(--side) calc(13px + env(safe-area-inset-bottom));color:var(--ink)}
.d .return{border-radius:11px;background:var(--ink);color:white}
.d .list{padding-bottom:0}
/* 순번 헤더와 양쪽 코스의 모든 행은 같은 폭과 티오프 쪽 여백을 쓴다. */
.scheduled{--rank:31px;--rail:10px}
.scheduled .courseHd,.scheduled .slot{display:grid;grid-template-columns:minmax(0,1fr) var(--mid) minmax(0,1fr);margin:0}
.scheduled .courseHd{height:39px;background:#f3f6f4;border-top:1px solid #e6eae8;border-bottom:1px solid #e5eae8}
.courseHd span b{display:flex;font-size:14px;font-weight:710;gap:5px;align-items:center;white-space:nowrap}
.courseHd span small{font-weight:590;font-size:13px;color:#687671;flex:0 0 var(--rank);text-align:center;white-space:nowrap;letter-spacing:-.03em}
.courseHd span:first-child,.courseHd span:last-child{justify-content:space-between;padding:0 var(--rail) 0 var(--side)}
.courseHd span:last-child{padding:0 var(--side) 0 var(--rail)}
.courseHd span:nth-child(2){font-size:13.5px;color:var(--ink);letter-spacing:-.02em}
.scheduled .name{justify-content:space-between;gap:3px;padding:0 var(--rail) 0 var(--side);border-radius:0;height:100%;min-height:0}
.scheduled .slot>.name:last-child,.scheduled .stack:last-child .name{flex-direction:row-reverse;padding-inline:var(--rail) var(--side)}
.scheduled .name b{display:flex;gap:5px;align-items:center;white-space:nowrap;font-size:17px;letter-spacing:-.035em;font-weight:610}
.scheduled .slot>.name:last-child b,.scheduled .stack:last-child .name b{flex-direction:row-reverse}
.scheduled .name.me b{font-weight:760}
.scheduled .num{font-size:15.5px;width:var(--rank);font-weight:540;color:#64736f}
.scheduled .me .num{font-weight:740;color:var(--ink)}
.scheduled .slot strong{display:flex;height:100%;justify-content:center;align-items:center;font-size:18px;font-weight:710}
.d .slot{height:49px;border-bottom:1px solid #e9eeec}
.d .slot+.slot{border-top:none}
.d .slot strong{background:var(--light);color:var(--ink)}
.d .courseHd span:nth-child(2){height:100%;background:var(--soft);font-weight:710}
.d .slot.on strong{background:var(--ink);color:#fff}
.d .slot .name.me:first-child{box-shadow:inset 4px 0 var(--ink)}
.d .slot .name.me:last-child{box-shadow:inset -4px 0 var(--ink)}
.d .reserve.me{border-radius:0;margin:0;padding:0 20px;box-shadow:inset 4px 0 var(--ink)}
.d .reserve{height:44px}
.d .cut{height:35px}
.d .waitTitle{height:33px}
.d .row.me{background:var(--soft)}
.pin{width:51px;height:51px}
@media(max-width:375px){
.d .courseHd span b svg{display:none}
.phone{--side:13px;--mid:22%}
.d .top .part button,.e .part button{width:41px}
.scheduled .slot strong{font-size:16.5px}.sort button,.tally{font-size:13.5px}
.scheduled .courseHd span:nth-child(2){font-size:12.5px}
}
@media(max-width:344px){
.d h1{margin:0 7px 0 0;font-size:18px}.d .top .part button{width:37px}.top{padding-inline:6px}.top button{width:37px}
.d .dayline{padding:0 10px}.d nav button{font-size:15px}
.tally,.sort button{font-size:12.6px}
.scheduled .courseHd span b{font-size:13px;gap:2px}
.d .courseHd span small{font-size:12px}
.scheduled .name b{font-size:15px;gap:3px}
.scheduled .name em{font-size:10px;padding:2px 4px}
.scheduled .slot strong{font-size:16px}.scheduled .courseHd span:nth-child(2){font-size:12px}
}
@media(max-height:700px){
.top{height:46px}.toolrow{height:42px}.d footer{padding-block:9px}.e .dayline .part{margin-bottom:7px}.e nav button{height:45px;padding-bottom:7px}.e .list:has(.reserve.me) .slot{height:45px}
.d .list .waitTitle{height:38px}
}



.d .options{flex:none;display:flex;align-items:center;justify-content:space-between;padding:0 15px;height:53px}
.d .options .sort button{font-size:14px}
.d .top{height:51px}
.d .top h1{margin-right:11px}
.d .top .part button{width:44px}
.d .toolrow{height:36px;padding-inline:16px;border-top:1px solid #eff2ef}
.d .tally{font-size:13.5px}
.infoLabel{color:#67756e;font-size:13px;font-weight:560}
.d .slot{height:46px}
.phone.d{--idle:#f0f2f4;--idle-rule:#dfe3e6;--idle-text:#606971}
.vacant{height:100%;width:100%;min-height:0;background:var(--idle);box-shadow:0 1px var(--idle-rule)}
.d .reservelist,.d .row.spare{background:var(--idle);color:var(--idle-text)}
.d .waitTitle{background:#e5e9ec;color:#505961}
.d .reserve+.reserve,.d .row.spare+.row.spare:before{border-color:var(--idle-rule)}
.d :is(.reserve,.row.spare):not(.me) :is(.name,.num,.place,.when,.course){color:var(--idle-text);font-weight:540}
.d .reserve.me,.d .row.spare.me{background:#e5e9ec;color:var(--ink);box-shadow:inset 4px 0 var(--accent)}
.openTee[aria-pressed=true]{background:var(--soft);box-shadow:inset 0 0 0 1.5px var(--line)}
.openTee:focus-visible{outline:2px solid var(--accent);outline-offset:-3px}
.d .slot .reference:not(.me){background:var(--soft)}
.d footer.calc{display:grid;grid-template-columns:1fr auto;gap:6px;padding:10px 15px calc(10px + env(safe-area-inset-bottom))}
.calcRow{display:flex;align-items:center;gap:5px;font-size:14.5px;font-weight:640}
.calcRow label{position:relative;display:flex;align-items:center;gap:2px;height:26px;border-bottom:1px solid var(--border);cursor:pointer}
.calcRow span{font-size:13px;color:var(--quiet)}
.calcRow select{position:absolute;inset:-7px 0 0;width:100%;height:39px;opacity:0;cursor:pointer;font-size:16px}
.calcRow label:focus-within{outline:2px solid var(--accent)}
.calc strong{display:block;font-size:23px;line-height:1.3;margin-top:3px;letter-spacing:-.035em}
.calc .hint{display:block;margin-top:7px;font-size:15px;line-height:1.45}
.calc>small{grid-column:1/-1;color:#52675f;font-size:12.3px;font-weight:520;line-height:1.4;word-break:keep-all}
.calc .return{font-size:14px;padding-inline:11px}
@media(max-width:365px){.d .options{padding-inline:11px}.d .options .sort button{font-size:13px}.calcRow{font-size:13.5px}.calc .hint{font-size:13.5px}.calc .return{padding:0 8px;font-size:13px}.d footer.calc{padding-inline:11px}.calc>small{font-size:11.5px}.infoLabel{font-size:12px}.d .tally{font-size:12px}}
@media(max-height:700px){.d .top{height:45px}.d .options{height:46px}.d .slot{height:43px}.d .toolrow{height:30px}.d footer.calc{padding-block:7px;gap:4px}.calc strong{font-size:20px}.d .courseHd{height:34px}}



:host{display:block}
.phone.d{width:100%;max-width:540px;height:100%;margin:auto;border-radius:0;box-shadow:none;padding:var(--ibh,env(safe-area-inset-top,0px)) 0 0;letter-spacing:-.025em;color:#1a2925;font:500 16px "Pretendard",-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;font-variant-numeric:tabular-nums}
.d .top h1{white-space:nowrap}.d .top>div:last-child{flex:none}
.d .top button:disabled{color:#b7c1bf;cursor:default}
.d[data-day="-1"] .top [data-key="history"]{color:var(--ink);border-radius:50%;background:radial-gradient(circle,var(--soft) 16px,transparent 17px)}
.d .empty [data-key="retry"]{display:block;color:var(--ink);background:var(--soft);padding:0 18px;border-radius:10px;margin:12px auto}
.d .top .tally{color:#63746e;font-size:13px;gap:6px;line-height:1.25}
.d .top .tally b{color:#42564e;font-weight:650}
.d .top .tally i{height:10px}
.d nav button>span{line-height:1.35}
.d nav small{vertical-align:baseline;margin-left:7px;font-size:.9em;line-height:inherit}
.d nav small:empty{display:none}
.d .options .part{gap:1px;border-radius:10px}
.d .options .part button{width:clamp(41px,12vw,54px);min-height:36px;border-radius:8px;font-size:14px}
.d .options .part button:only-child{width:auto;padding-inline:13px;cursor:default;background:var(--light);box-shadow:none;color:var(--ink)}
.d .options .part[data-size="1"]{padding:0;background:none}
.d .options .part [aria-pressed=true]{color:var(--ink)}
.d nav button,.d .part button{white-space:nowrap}
.d .list{padding-bottom:env(safe-area-inset-bottom,0px)}
.d .list:has(.reserve.me){padding-bottom:calc(46px + env(safe-area-inset-bottom,0px))}


.d .options{gap:6px}
.d .options .part{flex:none}
.d .slot.bothEmpty>strong{color:var(--quiet);font-weight:620}
.d .tally{white-space:nowrap}
@media(max-width:385px){.d .tally{gap:4px}}
.d .slot{height:auto;min-height:46px}
.d .slot .name{padding-block:5px;min-height:45px;height:auto;align-self:stretch}
.d .slot .stack{align-self:stretch;display:flex;flex-direction:column}
.d .slot .stack .name{flex:1}
.d .slot .stack .name+.name{border-top:1px solid #dfe3e6}
.d .vacant{font-size:13px;color:var(--idle-text);height:auto;align-self:stretch}
.d .row,.d .reserve{min-height:45px;height:auto;padding-block:6px}
.d .row .name,.d .slot .name b{min-width:0;white-space:normal}
.d .name em{flex:none}
.who{overflow-wrap:anywhere;line-height:1.22;min-width:0;text-align:left}
.slot>.name:last-child .who,.slot>.stack:last-child .who{text-align:right}
.who small{display:block;font-size:12px;font-weight:560;color:#596860}
.name[data-edit],.row[data-edit],.reserve[data-edit]{cursor:pointer}
[data-edit]:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}
.warning{font-size:13px;padding:6px 16px;background:#fff4d4;color:#774f08}
.d .primary{font-size:15px}
.d .slot .num{flex:none}
.d .lookup{flex:none;gap:8px;height:51px;padding:4px 12px 5px 15px;border:0}
.d .field{display:flex;align-items:center;flex:1;min-width:0;gap:8px;padding-left:12px;height:100%;border-radius:12px;box-shadow:inset 0 0 0 1px #dce6e2;background:#f3f6f5;color:#627670}
.d .field:focus-within{background:#f6fbf9;box-shadow:inset 0 0 0 1.5px var(--accent);color:var(--accent)}
.d .field>svg{flex:none}
.d .field input{flex:1;min-width:0;appearance:none;-webkit-appearance:none;outline:none;box-shadow:none;border:0;background:transparent;height:100%;line-height:normal;font-size:16px;caret-color:var(--accent)}
.d .field input::placeholder{color:#697871;opacity:1;font-size:15px}
.d .field input::-webkit-search-cancel-button{-webkit-appearance:none}
.d .field button{width:38px;color:#7c9088;min-height:36px;border-radius:50%}
.d .field button[hidden]{display:none}
.d .lookup>button{flex:none;color:var(--ink);min-width:42px;font-weight:660;border-radius:9px}
@media(max-width:365px){
 .d .top .tally{font-size:12px;gap:4px}
 .d .dayline,.d .options{padding-inline:11px}.d .options .part button{width:42px}
 .d .lookup{padding-inline:10px 8px;gap:5px}
 .d nav small{margin-left:5px}
}
@media(max-width:345px){
 .d .top .tally{flex-direction:column;align-items:flex-start;gap:1px;font-size:11.5px;margin-left:4px}
 .d .top .tally i{display:none}
}
@media(max-height:700px){.d .lookup{height:45px;padding-block:3px}}
.d .slot .name.me{gap:3px}
.d:not([data-day="1"]) .who{font-size:min(16px,1em)}
/* 대바는 두 이름이 순번 옆의 실제 남은 너비를 공유한다. */
.d .slot .name[data-pair] b{flex:1}
.d .slot [data-pair] .num{position:relative}
.d .slot [data-pair] .num em{position:absolute;inset:calc(50% + 8px) 0 auto;margin:0 auto;padding:0 4px;line-height:12px}
@media(max-width:400px){.scheduled{--rank:28px;--rail:6px}}
.d [data-pair] .num em{display:block;width:fit-content;margin:2px auto 0;padding:2px 4px;border-radius:4px;background:var(--accent);font-size:10px;font-weight:700;line-height:1.1;font-style:normal;color:#fff}
.d .reserve[data-pair] .name{flex:1;min-width:0}
.d .reserve .num{flex:none}
.d .row .name.wide{grid-column:span 2}
.d :is(.reserve,.spare).me[data-pair] .who{display:flex;align-items:center;flex-wrap:wrap;gap:0 6px}
.d :is(.reserve,.spare).me[data-pair] .who small{flex-basis:100%}
.d [data-pair] .who{font-size:14px;letter-spacing:-.045em}
@supports (container-type:inline-size) and (font-size:1cqi){
 .d [data-pair] .who{container-type:inline-size;flex:1}
 .d [data-pair] .who>span{font-size:min(15.5px,calc(100cqi / var(--units)));letter-spacing:-.045em}
 .d :is(.reserve,.spare).me[data-pair] .who>span{font-size:min(15.5px,calc((100cqi - 30px) / var(--units)))}
}
.d .calc .return{white-space:nowrap}
@media(max-width:375px){.d .top h1{font-size:17px;margin-right:6px}.d .top button{width:35px}}
@media(max-width:345px){.d .top{padding:0 4px}.d .top h1{font-size:16px;white-space:nowrap}.d .top button{width:32px}.d .scheduled .name b{font-size:14.5px}.scheduled{--rank:26px;--rail:4px}}
@media(max-height:600px){.d .top{height:40px}.d .dayline nav button{height:33px;min-height:32px}.d .toolrow{height:28px}.d .options{height:42px}.d .slot,.d .slot .name{min-height:42px}.d .list{min-height:84px}.d footer.calc{padding-block:5px}.d .hint{margin-top:2px}.d .calc>small{display:none}}
@media(max-width:360px){
 .d .options{padding-inline:8px;gap:4px}
 .d .options .part button{width:36px;font-size:13px}


}
@media(max-height:410px){.d .toolrow{display:none}.d footer{padding-block:5px}.d .dayline{display:none}.d .status{display:none}}


/* 배치표 상단과 보기 필터 */
.phone.d{--green:#075d49;--gutter:16px;color:#172b27}
.phone.d .top{height:50px;padding:0 9px 0 6px;align-items:center}
.phone.d .top h1{margin:0 9px 0 3px;font-size:20px;letter-spacing:-.045em;font-weight:760}
.phone.d .tally{font-size:13px}
.phone.d .top .tally b{color:#63736d;font-weight:610}
.d .top .summaryBtn{display:none}
.phone.d .hub{height:56px;border-radius:0;background:transparent;padding:1px var(--gutter) 5px;order:1;position:relative;overflow:visible;margin:0;flex:none;transition:height .2s ease}
.phone.d .actions{grid-template-columns:1.09fr 1fr;gap:10px;height:100%}
.phone.d .actions button{background:linear-gradient(112deg,#e0f6eb,#e9f8f2);color:#075942;font-size:16px;gap:6px;letter-spacing:-.035em;min-height:0;border-radius:14px;box-shadow:inset 0 0 0 1px #c9ebdc;font-weight:730}
.phone.d .actions b{font-size:16px;color:#007a57;font-weight:780;letter-spacing:-.03em}
.phone.d .actions button:last-child{background:linear-gradient(110deg,#e6f0fe,#eef4ff);color:#294f72;box-shadow:inset 0 0 0 1px #d5e4f8}
.phone.d .actions button svg:first-child{width:29px;height:29px;margin-right:2px;flex:none}
.phone.d .actions button svg:last-child{width:14px;height:14px;margin-left:1px;opacity:.7}
.d .dayline{order:2;flex:none;padding:0 var(--gutter);overflow:hidden;height:46px;transition:height .2s ease}
.d .dayline nav{height:46px;border-radius:0;background:none;padding:0;gap:0;box-shadow:inset 0 -1px #e3ebe7}
.d .dayline nav button{height:46px;font-size:16px;font-weight:620;color:#677570;letter-spacing:-.025em}
.d .dayline nav button[aria-pressed=true]{background:none;box-shadow:none;font-weight:770;color:var(--green)}
.d .dayline nav button[aria-pressed=true]:after{display:block;position:absolute;bottom:0;right:0;left:0;height:3px;content:"";background:var(--green);border-radius:3px}
.d .dayline nav small{font-size:14px;font-weight:600}
.phone.d .options{order:3;height:54px;gap:8px;padding:0 var(--gutter);position:relative}
.phone.d .options .part{border-radius:12px;background:#f0f4f2}
.phone.d .options .part button:not(:only-child){border-radius:9px;min-height:34px;width:clamp(40px,12vw,47px);font-size:15px}
.phone.d .options .part button[aria-pressed=true]{color:var(--green);font-weight:760}
.phone.d .mineLine{margin:0;display:flex;align-items:baseline;gap:5px;font-size:14px;font-weight:570;line-height:1.25;color:#52685e;white-space:nowrap;letter-spacing:-.025em}
.phone.d .mineLine strong{font-size:17px;font-weight:765;color:#075643;letter-spacing:-.04em}
.phone.d .mineLine i{display:flex;align-items:center;padding:0;font-size:14px;font-weight:630;color:#475e56;line-height:1.25}
.phone.d .mineLine i:before{content:"";height:3px;width:3px;border-radius:50%;background:#8fa69e;margin:0 7px 0 2px}
.d .cols,.d .list,.d footer,.d .empty,.d .warning{order:5}
.d .cols,.d .warning{order:4}
.phone.d .filterButton{width:42px;height:40px;border-radius:12px;position:relative;color:#29443b;background:#fff;box-shadow:inset 0 0 0 1px #cedbd6;flex:none}
.phone.d .filterButton.on,.phone.d .filterButton[aria-expanded=true]{color:#fff;background:var(--green);box-shadow:none}
.phone.d .filterButton.on:before{position:absolute;content:"";background:#ffda75;border-radius:50%;height:6px;width:6px;right:4px;top:4px}
.d .filterMenu{position:fixed;margin:0;border:0;background:white;inset:auto var(--gutter) auto auto;color:inherit;overscroll-behavior:contain;width:min(calc(100% - 30px),282px);padding:8px;border-radius:20px;box-shadow:0 12px 45px #092e252b,0 2px 6px #092e2510,0 0 0 1px #08291e0a;overflow:auto;animation:showMenu .17s ease-out;transform-origin:95% 0}
@keyframes showMenu{from{opacity:0;transform:translateY(-5px) scale(.98)}}
.d .filterMenu::backdrop{background:linear-gradient(180deg,#051d1706,#05271d1a)}
.d .filterMenu h2 span{float:right;font-size:13px;font-weight:530;color:#52675d}
.d .filterMenu h2{margin:9px 12px 10px;font-size:14px;font-weight:610;color:#53675f;letter-spacing:-.02em}
.d .filterMenu button{width:100%;display:flex;align-items:center;gap:12px;text-align:left;justify-content:flex-start;color:#253b33;border-radius:13px;padding:11px 12px;letter-spacing:-.025em;font-size:16px;line-height:1.3;font-weight:720}
.d .filterMenu small{display:block;margin-top:3px;font-size:13px;color:#5c7068;font-weight:500}
.d .filterMenu button[aria-pressed=true]{background:#e4f5ec;color:#005c44}
.d .filterMenu button[aria-pressed=true] small{color:#356652}
.d .filterMenu button svg:nth-child(3){margin-left:auto;color:#007458}
.d .filterMenu button:active{background:#edf3f0}
.d.focused .dayline{height:0;pointer-events:none;visibility:hidden}
.phone.d.focused .hub{height:44px;padding-block:0}
.phone.d.focused .top h1,.phone.d.focused .top .tally{display:none}
.phone.d.focused .top .summaryBtn{display:flex;gap:6px;color:var(--green);width:auto;padding:0 5px;font-size:17px;font-weight:740;letter-spacing:-.03em}
@media(max-width:377px){
.phone.d{--gutter:12px}
.phone.d .actions{gap:8px}
.phone.d .actions button,.phone.d .actions b{font-size:15px;gap:4px}
.phone.d .actions button svg:first-child{width:25px;height:25px}
.phone.d .actions button svg:last-child{width:12px}
.phone.d .options .part button:not(:only-child){width:41px}
}
@media(max-width:347px){
.phone.d{--gutter:10px}
.phone.d .actions button svg:last-child{display:none}
.phone.d .options .part button:not(:only-child){width:37px}
.phone.d .mineLine,.phone.d .mineLine i{font-size:13px}
.phone.d .mineLine strong{font-size:15px}
.phone.d .dayline nav button{font-size:15px}
.phone.d .dayline nav small{font-size:13px;margin-left:4px}
}
@media(prefers-reduced-motion:reduce){.phone.d .dayline,.phone.d .hub{transition:none}.phone.d .filterMenu{animation:none}}
.d .hub .actions{display:grid}.d .actions button{white-space:nowrap}.d .actions b:empty{display:none}
.d .mineLine i{font-style:normal}.d .mineLine{min-width:0;flex-wrap:wrap;justify-content:center}
.phone.d .options .part[data-size="1"]{background:none}.phone.d .options .part button:only-child{width:auto;min-height:38px}
@media(max-width:428px){
 .phone.d .options:has([data-size="3"]) .mineLine{gap:0 4px;font-size:13px}
 .phone.d .options:has([data-size="3"]) .mineLine i:before{display:none}
 .phone.d .options:has([data-size="3"]) .mineLine i{font-size:13px;flex-basis:100%;justify-content:center}
}
@media(max-width:360px){.phone.d .options{gap:4px}.phone.d .mineLine{gap:3px}.phone.d .mineLine i:before{margin-inline:1px 5px}}
@media(max-height:430px){.phone.d:has(footer.calc) .hub{display:none}.phone.d .hub{height:44px}.phone.d .options{height:46px}.phone.d .top{height:42px}}
`;
tree.append(sheet,host);
view.prepend(box);
const styles=document.createElement('style');
styles.textContent=`
#teeBoard{display:none}
body.on-board.fbxOn.teeMode #teeBoard{display:block;position:fixed;inset:0;z-index:39;background:#eff3f1}
body.on-board.fbxOn.teeMode :is(#vbackBtn,#fbSw,#fbPager){display:none!important}
body.on-board.fbxOn.teeMode main{overflow:hidden;padding:0}
`;
document.head.append(styles);
const icons={
back:'<path d="M19 12H4m7-7-7 7 7 7"/>',
search:'<circle cx="10.5" cy="10.5" r="7.2"/><path d="m16 16 5 5"/>',
history:'<path d="M3.3 10A9 9 0 1 1 5 17M3 4v6h6M12 7v5l3 2"/>',
locate:'<circle cx="12" cy="12" r="7.4"/><circle cx="12" cy="12" r="2.6" fill="currentColor" stroke="none"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
check:'<path stroke-width="2.4" d="m4 12 5 5L20 6"/>',
};
const ico=(key,size=22)=>'<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round">'+icons[key]+'</svg>';
const svg=(g,w=18)=>'<svg width="'+w+'" height="'+w+'" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8">'+g+'</svg>';
icons.present='<path d="M20.7 10A9 9 0 1 0 19 17M21 4v6h-6M12 7v5l3 2"/>';
const q=s=>host.querySelector(s);
const html=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const norm=v=>String(v||'').trim().replace(/\s/g,'').toLowerCase();
const hm=v=>/^(?:[01]?\d|2[0-3]):[0-5]\d$/.test(String(v))?String(v).padStart(5,'0'):'';
const course=v=>({IN:'IN',OUT:'OUT','인':'IN','아웃':'OUT'})[String(v||'').toUpperCase().replace(/\s|코스/g,'')]||'';
const dateKey=s=>String(s||'').match(/^\d{4}-\d\d-\d\d/)?.[0]||isoOfLabel(s||'')||'';
function short(s){
 const d=new Date(s+'T00:00:00Z');
 return Number.isNaN(+d)?'':(d.getUTCMonth()+1)+'.'+d.getUTCDate()+' ('+'일월화수목금토'[d.getUTCDay()]+')';
}
let main=[],entries,edit,ga=null,draft=false,gaPart='',active=false,stamp='',uid;
let mode='all',search=false,filter='',baseId=0,target=null,start=null;
let r,day,all=[],days=[],cut=0;
let returnView=null;
const previous=()=>!!boardPrevOn;
const parts=()=>draft?ga.parts:main;
function sourceFor(x){
 if(draft)return x;
 const iso=x.targetISO||mainDate();
 return (previous()?boardPrev?.parts:otherBoards)?.find(b=>String(b.part)===String(x.part)&&iso&&b.targetISO===iso);
}
function label(x){
 const single=x.danbu??sourceFor(x)?.danbu??(!draft&&!previous()&&!x.viewOnly&&lastToday?.danbu);
 return single?'단부제':html(x.part)+'부';
}
const me=()=>all.find(x=>x.me);
const anchor=()=>all.find(x=>x.tee&&(baseId?x.id===baseId:x.me));
const choices=()=>all.filter(x=>x.tee);
const clear=()=>{baseId=0;target=null};
function reset(){
 clear();filter='';search=false;stamp='';start=null;
}
function close(){
 request?.abort();request=null;refreshed=0;hubData=null;
 document.body.classList.remove('teeMode');host.replaceChildren();active=false;
 draft=false;gaPart='';main=[];all=[];days=[];r=null;edit=null;returnView=null;mode='all';reset();
}
function mainDate(){
 return previous()?boardPrev?.iso:dateKey(lastToday?.date)||main[boardActiveIdx]?.targetISO||main[0]?.targetISO;
}
// 본배치 원문은 그대로 두고 근무 표시만 가배치와 같은 보조 줄로 분리한다.
function displayCell(x){
 const raw=String(x.nm||'—'),tags=new Set();
 if(x.tag)tags.add(String(x.tag));
 let name=raw;
 if(!draft){
  name=raw.replace(/[（(]([^()（）]+)[）)]/g,(whole,inner)=>{
   const duty=inner.replace(/\s/g,'');
   if(!CELL_TAG_RE.test(duty)&&!/^(당찾|마감|중복|[123]부|[123](?:[.,][123])+)$/.test(duty))return whole;
   tags.add(duty);
   return '';
  }).trim();
 }
 if(x.uk)tags.add('확인 필요');
 return {name:name||'—',tag:[...tags].join(' · '),pair:!draft&&/[（(][^()（）]+[）)]/.test(name)};
}
function prepare(){
 day=draft?1:previous()?-1:0;
 const list=parts();
 r=draft?(list.find(x=>x.part===gaPart)||list.find(x=>x.myPos)||list[0]):list[boardActiveIdx]||list[0];
 all=[];days=[];cut=0;
 if(!r)return;
 if(draft)gaPart=r.part;
 cut=Number(r.cut)||0;
 const raw=draft?r.rows.map(x=>({p:x.n,nm:x.name,tag:x.tag,tee:cut&&x.n>cut?'':x.tee,crs:x.crs,me:r.myPos===x.n})):entries(r);
 // Additional time labels may come only from the matching date and part.
 const source=sourceFor(r);
 const ticks=(source?.teeTimes||[]).map(hm).filter(Boolean);
 const slots=source?.teeSlots||{};
 // 본배치에서 비슷한 이름이나 이전 순번만으로 다른 사람에게 '나'를 붙이지 않는다.
 const owner=draft?'':norm(boardOwnerName());
 all=raw.map((x,i)=>{
  const n=Number(x.p)||0,tee=hm(x.tee),crs=course(x.crs);
  const cell=displayCell(x);
  const mine=!!x.me&&!x.uk&&(!owner||norm(occName(cell.name.replace(/（/g,'(').replace(/）/g,')')))===owner);
  return {id:x.intern?'i'+i:'p'+n,n,tee,crs,...cell,me:mine,
   intern:!!x.intern,sp:(!tee&&cut&&n>cut)?n-cut:0};
 });
 // Do not offer a time as empty when the time is known but course is missing.
 const groups=new Map();
 function group(t){
  if(!groups.has(t))groups.set(t,{t,IN:[],OUT:[],unknown:[]});
  return groups.get(t);
 }
 ticks.forEach(group);
 for(const [t,sides] of Object.entries(slots)){
  if(hm(t)&&Array.isArray(sides))group(hm(t)).sides=sides;
 }
 all.forEach(x=>{if(x.tee)group(x.tee)[x.crs||'unknown'].push(x)});
 days=Array.from(groups.values()).sort((a,b)=>a.t.localeCompare(b.t));
 if(baseId&&!anchor())clear();
 if(target&&!days.some(g=>g.t===target.t&&!g[target.course].length&&!g.unknown.length))target=null;
}
const button=(key,text,on)=>'<button data-key="'+key+'" aria-pressed="'+on+'">'+text+'</button>';
const icon=(key,name,title,size)=>'<button data-key="'+key+'" title="'+title+'" aria-label="'+title+'">'+ico(name,size)+'</button>';
const back=()=>showView('today');
const tab=(key,title,iso,on)=>button(key,'<span>'+title+'<small>'+short(iso)+'</small></span>',on);
const mine=x=>x.me?'<em>나</em>':'';
function who(x){
 const name=html(x.name);
 const text=x.pair?'<span style="--units:'+Math.max(5,Array.from(x.name).length-1.25)+'">'+name+'</span>':name;
 const inline=x.pair&&x.sp?mine(x):'';
 return '<span class="who">'+text+inline+(x.tag?'<small>'+html(x.tag)+'</small>':'')+'</span>'+(x.pair?'':mine(x));
}
const numberCell=(x,empty='')=>'<span class="num">'+(x.n||empty)+(x.pair&&!x.sp?mine(x):'')+'</span>';
function attr(x){
 return ' data-id="'+x.id+'"'+(x.pair?' data-pair':'')+(edit&&!draft&&!previous()&&x.n?' data-edit="'+x.n+'" role="button" tabindex="0"':'');
}
function member(x){
 return '<div class="name'+(x.me?' me':'')+'"'+attr(x)+'><b>'+who(x)+'</b>'+numberCell(x)+'</div>';
}
function row(x){
 const wide=x.sp&&x.me&&x.pair&&!x.crs;
 const courseCell=wide?'':'<span class="course '+(x.crs==='IN'?'in':'')+'">'+(x.crs||'—')+'</span>';
 return '<div class="row'+(x.sp?' spare':'')+(x.me?' me':'')+'"'+attr(x)+'>'+numberCell(x,'–')+'<span class="name'+(wide?' wide':'')+'">'+who(x)+'</span>'+courseCell+'<span class="when">'+(x.sp?'스페어 '+x.sp:x.tee||'미정')+'</span></div>';
}
function reserve(x){
 return '<div class="reserve'+(x.me?' me':'')+'"'+attr(x)+'><div class="name">'+numberCell(x)+who(x)+'</div><span class="place">스페어 '+x.sp+'</span></div>';
}
const line=()=>'<div class="cut">'+(draft?'예상 근무선':previous()?'근무선':'근무 확정선')+' · '+cut+'번까지</div>';
const flag=col=>svg('<path d="M5 21V4"/><path fill="'+col+'" stroke="none" d="M5 3c6-4 9 4 16 0v10c-6 4-9-4-16 0Z"/><path d="M2 21h6"/>',16);
const header=()=>'<div class="courseHd"><span><b>'+flag('#19936b')+'OUT 코스</b><small>순번</small></span><span>'+(draft?'예상 티오프':'티오프')+'</span><span><small>순번</small><b>IN 코스'+flag('#6688bc')+'</b></span></div>';
function cell(g,k){
 const xs=g[k];
 if(xs.length)return xs.length===1?member(xs[0]):'<div class="stack">'+xs.map(member).join('')+'</div>';
 if(g.unknown.length)return '<div class="vacant">확인 필요</div>';
 if(g.sides&&!g.sides.includes(k))return '<div class="vacant" aria-label="운영하지 않는 코스"></div>';
 return '<button class="openTee vacant" data-key="gap'+g.t+k+'" aria-label="'+g.t+' '+k+' 시간 차 계산" aria-pressed="'+(target?.t===g.t&&target?.course===k)+'"></button>';
}
function list(){
 const v=norm(filter).replace(/^(\d+)번$/,'$1');
 const match=x=>!v||norm(x.name+x.tag).includes(v)||String(x.n)===v||norm(x.crs)===v||(x.sp&&v.startsWith('스페어')&&('스페어'+x.sp).includes(v));
 const byTime=t=>v.includes(':')?t.includes(v):/^\d{3,4}$/.test(v)&&t.replace(':','').includes(v);
 const shown=all.filter(x=>match(x)||byTime(x.tee));
 let body='';
 if(mode!=='seq'){
  const groups=days.filter(g=>{
   const assigned=[...g.IN,...g.OUT,...g.unknown];
   return (mode==='all'||assigned.length>0)&&(!v||byTime(g.t)||assigned.some(match));
  });
  if(groups.length)body='<section class="scheduled">'+header()+groups.map(g=>{
   const own=[...g.IN,...g.OUT].some(x=>x.me);
   const empty=!g.IN.length&&!g.OUT.length&&!g.unknown.length;
   return '<div data-t="'+g.t+'" class="slot'+(own?' on':'')+(empty?' bothEmpty':'')+'">'+cell(g,'OUT')+'<strong><time>'+g.t+'</time></strong>'+cell(g,'IN')+'</div>'+
    g.unknown.map(x=>row({...x,tag:(x.tag?x.tag+' · ':'')+'코스 미정'})).join('');
  }).join('')+'</section>';
  const pending=shown.filter(x=>!x.tee&&!x.sp),wait=shown.filter(x=>x.sp);
  if(pending.length)body+='<div class="waitTitle">티오프 미정</div>'+pending.map(row).join('');
  if(wait.length)body+=line()+'<section class="reservelist"><div class="waitTitle"><span>순번　이름</span><span>'+(draft?'예상 대기':'대기 순서')+'</span></div>'+wait.map(reserve).join('')+'</section>';
 }else{
  let marked=false;
  body=shown.map(x=>{const boundary=x.sp&&!marked;if(boundary)marked=true;return (boundary?line():'')+row(x)}).join('');
 }
 q('.list').innerHTML=body||'<div class="empty">일치하는 기록이 없어요.</div>';
 status();
}
const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(-2));
const duration=n=>(n>=60?Math.floor(n/60)+'시간':'')+(n%60?' '+n%60+'분':'');
function calculator(){
 const a=anchor(),diff=a?minutes(target.t)-minutes(a.tee):0;
 const label=a?a.tee+' '+a.crs:'기준 선택';
 const delta=diff===0?'같은 시각':duration(Math.abs(diff))+(diff<0?' 전':' 후');
 const options=choices().sort((a,b)=>a.tee.localeCompare(b.tee)).map(x=>'<option value="'+x.id+'" '+(a===x?'selected':'')+'>'+x.tee+' '+x.crs+' · '+html(x.name)+' '+(x.n?x.n+'번':'')+'</option>').join('');
 return '<footer class="calc"><div><div class="calcRow"><label>'+label+svg('<path d="m5 9 7 7 7-7"/>',14)+'<select aria-label="기준 티오프 선택">'+(!a?'<option value="">기준 선택</option>':'')+options+'</select></label>'+
   '<span>→</span><b>'+target.t+' '+target.course+'</b></div>'+
   (a?'<strong>'+delta+'</strong>':'<b class="hint">기준 티오프를 골라 주세요</b>')+'</div>'+
   '<button class="return" data-key="clearGap">닫기</button>'+
   '<small>표시된 배치 기준이에요. 후반 진입은 현장에서 확인하세요.</small></footer>';
}
function status(){
 q('footer.calc')?.remove();
 const selected=target&&mode!=='seq'&&q('[data-key="gap'+target.t+target.course+'"]');
 if(!selected)clear();
 host.querySelectorAll('.openTee').forEach(el=>el.setAttribute('aria-pressed',el===selected));
 host.querySelectorAll('.reference').forEach(el=>el.classList.remove('reference'));
 if(!selected)return;
 q('.list').insertAdjacentHTML('afterend',calculator());
 const sc=q('.list'),overflow=selected.getBoundingClientRect().bottom-sc.getBoundingClientRect().bottom;
 if(overflow>0)sc.scrollTop+=overflow;
 if(anchor())q('[data-id="'+anchor().id+'"]')?.classList.add('reference');
}
host.onchange=e=>{if(e.target.matches('.calc select')){baseId=e.target.value;status()}};

function jump(x=me(),smooth=false){
 const sc=q('.list'),el=x&&q('[data-id="'+x.id+'"]');
 if(!sc||!el)return;
 const line=el.closest('.slot')||el;
 const y=line.getBoundingClientRect().top-sc.getBoundingClientRect().top+sc.scrollTop;
 const h=line.offsetHeight||46;
 const margin=(q('.courseHd')?.offsetHeight||0)+Math.max(0,Math.floor((sc.clientHeight*.45-35)/h))*h;
 // 스페어까지 내릴 때도 맨 위의 티오프가 고정 제목에 잘리지 않게 한다.
 let top=Math.max(0,y-margin);
 const hd=q('.courseHd');
 if(hd&&top>0){
  const end=sc.scrollHeight-sc.clientHeight;
  const slots=q('.scheduled');
  top=Math.min(top,end);
  if(top<slots.offsetHeight-hd.offsetHeight){
   const origin=sc.getBoundingClientRect().top+hd.offsetHeight-sc.scrollTop;
   const stops=[...slots.querySelectorAll('.slot,.row')].map(v=>v.getBoundingClientRect().top-origin);
   const maxY=sc.scrollHeight-sc.clientHeight;
   const candidates=stops.filter(v=>v<=maxY&&v>=y+h-sc.clientHeight&&v<=y-hd.offsetHeight);
   if(candidates.length)top=candidates.reduce((a,b)=>Math.abs(a-top)<Math.abs(b-top)?a:b);
  }
 }
 sc.scrollTo({top,behavior:smooth&&!matchMedia('(prefers-reduced-motion:reduce)').matches?'smooth':'instant'});
}
// 내 순번은 화면에 있는 대바 반영본에서만 읽는다. 예측 자료는 날짜·부·순번이 맞을 때만 보충한다.
let hubData=null,request=null,refreshed=0;
const chartIcon=svg('<g stroke="#0b5744" stroke-width="1.35"><rect x="2" y="14" width="4.5" height="7" rx="1.45" fill="#fff"/><rect x="9.7" y="10.5" width="4.5" height="10.5" rx="1.45" fill="#7fdabc"/><rect x="17.5" y="6.5" width="4.5" height="14.5" rx="1.45" fill="#ffc861"/><path d="m3 9 6-5 4 1 4-3"/></g>');
const calcIcon=svg('<g stroke="#284d74" stroke-width="1.4"><path d="M12 7v10M5 17v-3q0-2 2-2h10q2 0 2 2v3"/><rect x="7.4" y="2" width="9.2" height="6" rx="2" fill="#9fcdff"/><rect x="1.5" y="16" width="6.5" height="5.5" rx="2" fill="#fff"/><rect x="16" y="16" width="6.5" height="5.5" rx="2" fill="#ffcf79"/><circle cx="12" cy="18.8" r="2" fill="#96e1c5"/></g>');
const sheetViews=[
 ['all','전체','예약 없는 시간까지 모두 표시',svg('<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 9h18M3 14.5h18M10 9v11"/>')],
 ['time','시간순','예약이 있는 시간만 티오프 순으로',svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 1.8"/>')],
 ['seq','순번순','코스 구분 없이 순번대로 표시',svg('<path d="M10 6h11M10 12h11M10 18h11M3 4l1.5-1v5M3 15q0-2 1.8-2c2 0 2.4 2 1 3.5L3 20h4" stroke-width="1.65"/>')]
];

const arrow=svg('<path d="m9 5 7 7-7 7"/>',14);
function viewPicker(){
 const label=sheetViews.find(v=>v[0]===mode)[1];
 const sliders=svg('<path d="M3 7h4m5 0h9M3 17h9m5 0h4"/><circle cx="9.5" cy="7" r="2.5"/><circle cx="14.5" cy="17" r="2.5"/>',22);
 return '<button class="filterButton'+(mode==='all'?'':' on')+'" data-key="views" aria-label="보기 필터, 현재 '+label+'" aria-haspopup="dialog" aria-expanded="false">'+sliders+'</button>';
}
function showViews(){
 const trigger=q('.filterButton');
 if(!trigger||q('dialog'))return;
 const menu=document.createElement('dialog');
 menu.className='filterMenu';menu.setAttribute('aria-label','배치표 보기 방식');
 const info=cut?'<span>'+cut+'번까지 '+(draft?'예상':'확정')+'</span>':'';
 menu.innerHTML='<h2>보기 방식'+info+'</h2>'+sheetViews.map(([key,title,desc,pic])=>
  button(key,pic+'<span>'+title+'<small>'+desc+'</small></span>'+(key===mode?ico('check',19):''),key===mode)).join('');
 menu.querySelector('[aria-pressed=true]').autofocus=true;
 trigger.setAttribute('aria-expanded','true');
 host.append(menu);
 menu.onclose=()=>{trigger.setAttribute('aria-expanded','false');menu.remove()};
 menu.onclick=e=>{
  if(e.target!==menu)return;
  const b=menu.getBoundingClientRect();
  if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)menu.close()
 };
 menu.showModal();
 const bounds=trigger.getBoundingClientRect();
 menu.style.right=Math.max(8,innerWidth-bounds.right)+'px';
 menu.style.maxHeight=Math.max(80,innerHeight-20)+'px';
 menu.style.top=Math.max(8,Math.min(bounds.bottom+7,innerHeight-menu.offsetHeight-10))+'px';
}
// 내 순번으로 자동 이동한 뒤부터 사용자가 움직인 거리만 센다.
function watchScroll(sc){
 let last=sc.scrollTop;
 const tabs=q('.dayline');
 function fold(on){
  host.classList.toggle('focused',on);
  tabs.inert=on;
  last=sc.scrollTop;
 }
 q('.summaryBtn').onclick=()=>fold(false);
 sc.addEventListener('scroll',()=>{
  const y=Math.max(0,sc.scrollTop);
  if(host.classList.contains('focused')){
   if(y<=1||(y<last-45&&y<sc.scrollHeight-sc.clientHeight-1))fold(false);
   else last=Math.max(last,y);
  }else if(y>last+45&&!tabs.contains(tree.activeElement))fold(true);
  else last=Math.min(last,y);
 },{passive:true});
}
function hubProbability(n){
 if(!n||!hubData)return null;
 const p=String(r.part);
 let pct=null;
 if(draft){
  const d=hubData.days?.find(v=>v.iso===ga.date&&!v.isBoard);
  const row=d?.line?.gaOrder&&d.line.rows?.find(v=>v.name===hubData.me&&!v.gaOff);
  if(row&&row.gaAt?.some(([part,pos])=>String(part)===(r.danbu?'d':p)&&+pos===n))pct=row.prob;
 }else if(hubData.boardISO===mainDate()){
  const b=hubData.board?.[p],h=b?.spareHistory;
  if(b?.cut===cut&&n>cut&&h?.no===n&&h.days>0)pct=h.pct;
 }
 return Number.isFinite(pct)&&pct>=0&&pct<=100?pct:null;
}
function rankLabel(){
 if(previous()||search||r.dateMismatch)return '';
 const x=r.lost?null:me(),n=x?.n;
 const status=!n?'':cut&&n>cut?'스페어 '+(n-cut):x.tee?x.tee+' 티오프':cut?(draft?'예상 근무':'배정'):'';
 const unresolved=r.lost||(!draft&&(!norm(boardOwnerName())||r.unsure?.includes(r.myPos)));
 const title=n?'내 순번 <strong>'+n+'번</strong>':'<strong>'+(unresolved?'순번 확인 필요':'순번 제외')+'</strong>';
 return '<div class="mineLine">'+title+(status?'<i>'+status+'</i>':'')+'</div>';
}
function hubCard(){
 if(previous()||search||r.dateMismatch)return '';
 const pct=hubProbability(r.lost?0:me()?.n);
 return '<div class="hub">'+
 '<div class="actions"><button data-key="forecast">'+chartIcon+'근무 예측<b>'+(pct==null?'':pct+'%')+'</b>'+arrow+'</button>'+
 '<button data-key="simulate">'+calcIcon+'배치 계산기'+arrow+'</button></div></div>';
}
function updateHub(){
 const badge=q('.hub .actions b');
 if(!active||!r||previous()||!badge)return;
 const pct=hubProbability(r.lost?0:me()?.n);
 badge.textContent=pct==null?'':pct+'%';
}
function loadHub(){
 if(request||Date.now()-refreshed<60000)return;
 const controller=request=new AbortController(),owner=uid;
 const timeout=setTimeout(()=>controller.abort(),12000);
 fetch('/api/forecast/me',{cache:'no-store',signal:controller.signal}).then(res=>res.ok?res.json():null).then(data=>{
  if(request!==controller||!active||owner!==meState?.user?.id)return;
  hubData=data?.ok?data:null;refreshed=Date.now();updateHub();
 }).catch(()=>{if(request===controller){hubData=null;refreshed=Date.now();updateHub()}})
 .finally(()=>{clearTimeout(timeout);if(request===controller)request=null});
}
function render(force=false,keepQuery=false){
 if(!active)return;
 if(!ga?.parts?.length||previous())draft=false;
 prepare();
 const iso=draft?ga.date:mainDate();
 if(r&&!previous()&&!r.dateMismatch&&!r.lost&&me())loadHub();
 const key=JSON.stringify([day,iso,r?.part]);
 const content=JSON.stringify([key,parts().map(label),all,cut,days.map(x=>[x.t,x.sides]),!!edit,ga?.date,mainDate(),r?.dateMismatch,r?.status,r?.lost,r?.teamCount,previous()&&!!boardPrev?.parts,previous()&&boardPrev?.failed]);
 if(!force&&stamp===content)return;
 const same=host.dataset.key===key;
 const scroll=same?q('.list')?.scrollTop:null;
 if(!same){clear();if(!keepQuery||!r){filter='';search=false}}
 const compact=same&&!force&&!search&&host.classList.contains('focused');
 host.classList.toggle('focused',!!(r&&compact));
 stamp=content;host.dataset.key=key;host.dataset.day=day;
 const partBar='<div class="part" role="group" aria-label="근무 부 선택" data-size="'+parts().length+'">'+parts().map((x,i)=>button('part'+i,label(x),x===r)).join('')+'</div>';
 const tabs=previous()?[1,2].map(n=>tab('past'+n,n===1?'하루 전':'이틀 전',isoAddDays(boardPrev.baseISO,-n),boardPrev.offset===n)).join(''):
  tab('main','본배치',mainDate(),!draft)+(ga?.parts?.length?tab('ga','가배치',ga.date,draft):'');
 const historyButton=previous()?icon('history','present',returnView?.draft?'가배치로 돌아가기':'현재 배치표로 돌아가기',22):icon('history','history','지난 이틀 배치표 보기',22);
 const count=r? (r.viewOnly?r.teamCount||cut:cut)+all.filter(x=>x.intern).length:0;
 const tally=r?'<div class="tally"><span>'+(count?'<b>'+count+'팀</b>':'명단 <b>'+all.length+'명</b>')+'</span>'+'</div>':'';
 const top= (search?
  `<header class="lookup" role="search">
    <div class="field">${ico('search',19)}<input type="search" aria-label="이름, 순번 또는 시간 검색" placeholder="이름, 순번 또는 시간 검색" autocomplete="off" enterkeyhint="search">
    <button data-key="erase" aria-label="검색어 지우기" hidden>${svg('<circle cx="12" cy="12" r="10" fill="currentColor" stroke="none"/><path d="m9 9 6 6m0-6-6 6" stroke="white"/>',19)}</button></div>
    <button data-key="cancel">취소</button></header>`:
  `<header class="top">${icon('back','back','홈으로',24)}<button class="summaryBtn" aria-label="날짜 선택 펼치기"></button><h1>전체 배치표</h1>${tally}<div>${historyButton+(r?icon('search','search','배치표 검색'):'<button disabled aria-label="검색">'+ico('search',21)+'</button>')}</div></header>`)+
  `<div class="dayline"><nav aria-label="배치표 전환">${tabs}</nav></div>`;
 if(!r){
  let msg='현재 표시할 본배치가 없어요.';
  if(!draft&&boardClosedToday()){const up=lastToday.closed.reopen;msg='<b>오늘은 휴장이에요</b>'+(up?'<br>'+jDateText(up)+'부터 영업해요.':'')}
  if(previous()){
   msg=boardPrev.parts?boardDayShort(iso)+' 배치표 기록이 없어요.':'<slot name="pending"></slot>';
   if(boardPrev.failed)msg=boardDayShort(iso)+' 배치표를 불러오지 못했어요.<button data-key="retry">다시 시도</button>';
  }
  host.innerHTML=top+'<div class="empty" role="status">'+msg+'</div>';return;
 }
 const note=r.dateMismatch?'<div class="warning">'+html(r.dateLabel)+' 배치표예요. 날짜를 확인하세요.</div>':'';
 host.innerHTML=top+note+`
  ${hubCard()}
  <div class="options">${partBar}${rankLabel()}${viewPicker()}</div>
  ${r.lost?'<div class="warning">대바로 내 순번을 다시 확인해야 해요.</div>':''}
  ${mode!=='seq'?'':'<div class="cols"><span>순번</span><span>이름</span><span>코스</span><span>'+(draft?'예상 티오프':'티오프')+'</span></div>'}
  <div class="list" tabindex="0" aria-label="배치 명단"></div>`;
 list();
 if(search){
  const input=q('input'),erase=q('[data-key="erase"]');input.value=filter;erase.hidden=!filter;
  input.oninput=()=>{filter=input.value;erase.hidden=!filter;list();q('.list').scrollTop=0};
  input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)input.blur()};
  input.focus({preventScroll:true});
 }
 if(same&&!force&&scroll!=null)q('.list').scrollTop=scroll;
 else if(!search)jump();
 if(!search){
  const label=q('nav [aria-pressed=true]').textContent.replace(/(배치|하루 전|이틀 전)/,'$1 ').trim();
  const summary=q('.summaryBtn');
  summary.textContent=label;
  summary.setAttribute('aria-label',label+' 날짜 선택 펼치기');
  summary.insertAdjacentHTML('beforeend',svg('<path d="m6 9 6 6 6-6"/>'));
  q('.dayline').inert=compact;
  watchScroll(q('.list'));
 }
}
function swap(to){
 if(to&&!ga?.parts?.length)return;
 draft=to;reset();render(true);
}
function action(key){
 // 기존 상세 화면이 뒤로가기 한 단계를 관리한다. 아래의 배치표와 스크롤은 그대로 둔다.
 if((key==='forecast'||key==='simulate')&&r&&!previous()&&!r.dateMismatch){
  const open=key==='forecast'?window.fcOpen:window.bpOpen;
  open(draft?ga.date:mainDate(),String(r.part));
  return;
 }
 if(key==='back'){if(search){search=false;filter='';render(true)}else back();return}
 if(key==='history'){
  reset();
  if(!previous()){
   returnView={draft,mode,scroll:q('.list')?.scrollTop};
   draft=false;toggleBoardPrev();
  }else{
   const saved=returnView;returnView=null;
   draft=!!saved?.draft;mode=saved?.mode??mode;
   toggleBoardPrev();
   if(saved?.scroll!=null&&q('.list'))q('.list').scrollTop=saved.scroll;
  }
  return;
 }
 if(previous()&&(key==='past1'||key==='past2'||key==='retry')){
  const n=key==='retry'?boardPrev.offset:Number(key.slice(-1));
  if(boardPrev.offset!==n||boardPrev.failed){reset();showBoardPast(n)}
  return;
 }
 if(key==='ga'||key==='main'){swap(key==='ga');return}
 if(!r)return;
 if(key.startsWith('part')){
  const idx=Number(key.slice(4));
  if(draft)gaPart=parts()[idx].part;
  else boardActiveIdx=idx;
  clear();render(true,true);return;
 }
 if(key==='erase'){
  const input=q('input');input.value='';input.oninput();input.focus({preventScroll:true});return;
 }
 if(key==='search'||key==='cancel'){clear();search=key==='search'&&!search;filter='';render(true);return}
 if(key.startsWith('gap')){target={t:key.slice(3,8),course:key.slice(8)};status();return}
 if(key==='clearGap'){clear();status();return}
 if(key==='views'){showViews();return}
 if(key==='all'||key==='time'||key==='seq'){
  q('dialog')?.close();
  if(mode===key)return;
  clear();mode=key;render(true);
  if(!search)q('.filterButton').focus({preventScroll:true});
 }
}
host.onclick=e=>{
 const el=e.target.closest('[data-edit],[data-key]');if(!el)return;
 if(el.dataset.edit){
  if(edit&&!draft&&!previous()&&meState?.user?.role==='admin')edit(r,+el.dataset.edit);
 }else action(el.dataset.key);
};
host.onkeydown=e=>{
 if(e.key==='Escape'&&!q('dialog'))action('back');
 if(e.target.dataset.edit&&['Enter',' '].includes(e.key)){e.preventDefault();e.target.click()}
};
box.addEventListener('pointerdown',e=>e.stopPropagation());
host.addEventListener('touchstart',e=>{start=e.touches.length===1&&!q('dialog')&&!search&&!previous()?e.touches[0]:null},{passive:true});
host.addEventListener('touchend',e=>{
 if(!start)return;
 const dx=e.changedTouches[0].clientX-start.clientX,dy=e.changedTouches[0].clientY-start.clientY;start=null;
 if(Math.abs(dx)>65&&Math.abs(dx)>Math.abs(dy)*1.65&&draft!==(dx<0))swap(dx<0);
},{passive:true});
new MutationObserver(()=>{
 if(active&&(view.hidden||!document.body.classList.contains('fbxOn'))){close();ga=null}
}).observe(view,{attributes:true,attributeFilter:['hidden']});
window.teeSheet={
 paint(rounds,extract,adminEdit){
  if(view.hidden||!document.body.classList.contains('on-board'))return false;
  try{
   const owner=meState?.user?.id;
   if(owner!==uid){close();uid=owner;ga=null}
   main=rounds;entries=extract;edit=adminEdit;active=true;
   if(boardActiveIdx>=main.length)boardActiveIdx=0;
   document.body.classList.add('teeMode');render();return true;
  }catch{close();return false}
 },
 draft(data){
  ga=data?.parts?.length?data:null;
  if(active){try{render()}catch{close()}}
 },
 openDraft(){if(!active||!ga||previous())return false;swap(true);return true}
};
})();
