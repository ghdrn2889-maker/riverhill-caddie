// 반납 점검 전용 일러스트와 아이콘
const ReturnArt = (() => {
const drawings={
back:'M20 12H4m7-7-7 7 7 7',next:'m9 5 7 7-7 7',down:'m6 9 6 6 6-6',plus:'M12 5v14M5 12h14',x:'M6 6l12 12M6 18 18 6',edit:'m4 16 12-12a3 3 0 0 1 4 4L8 20l-5 1zM14 6l4 4',
history:'M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l3 2',calendar:'M4 5h16q1 0 1 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 1-2ZM8 3v4m8-4v4M4 10h16M8 15h2m4 0h2',
check:'M4 12l5 5L20 6',flash:'m14 2-11 12h8l-1 8 11-13h-8z',
warn:'M11 4q1-2 2 0l9 15q1 2-2 2H4q-3 0-2-2zM12 9v5m0 3v.2',
camera:'M8 6l1-2h6l1 2h4a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z',
lost:'M5 6h14q2 0 2 2v11q0 2-2 2H5q-2 0-2-2V8q0-2 2-2ZM8 6V4q0-2 2-2h4q2 0 2 2v2M3 11q9 4 18 0M12 12v3',
stamp:'M5 16q0-3 4-4l-1-5a4 4 0 1 1 8 0l-1 5q4 1 4 4v1H5zM4 21h16',
cart:'M2 17v-3l3-1 2-8m1 8H4m5 4h6m4 0h3v-6h-4V5M5 5h15l-2-2H7zM9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M20 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0m-7-6h5m-5 0v3',
club:'M7 20 12 4m-5 16q-1 3-4 1-2-2 1-4l4-1M16 20 19 5m-3 15q0 3-4 1-2-2 1-4l4-1M11 7l1-4m6 5 1-5',
clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v5l3 2',
compare:'M4 4h16q1 0 1 2v12q0 2-1 2H4q-1 0-1-2V6q0-2 1-2M12 4v16',
battery:'M7 5h10q2 0 2 2v12q0 2-2 2H7q-2 0-2-2V7q0-2 2-2M10 2h4m-1 7-3 4h4l-3 4',
tablet:'M6 3h12q2 0 2 2v14q0 2-2 2H6q-2 0-2-2V5q0-2 2-2M11 17h2',
radio:'M8 8h8q2 0 2 2v9q0 2-2 2H8q-2 0-2-2v-9q0-2 2-2M8 2v6m7-3v3m-6 4h6m-6 3h6m-5 3h.1',
key:'M15 13a6 6 0 1 0-4-4L3 17v4h4v-3h3v-2zM17 6h.1'
}
const I=(n,w=20)=>'<svg class="ico" width="'+w+'" height="'+w+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+drawings[n]+'"/></svg>';
const equipment=(i)=>'<svg class="device" viewBox="0 0 48 48" fill="none" stroke="#193c43" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+[
'<g transform="rotate(12 24 24)"><rect x="11" y="8" width="25" height="34" rx="5" fill="#6bc5a7"/><rect x="11" y="5" width="25" height="34" rx="5" fill="#c9f5e4"/><path d="M15 11h4m4 0h.1m4 0h.1"/><path fill="#ffda69" d="m26 15-9 12h6l-1 7 9-12h-6z"/></g>',
'<g transform="rotate(-9 24 24)"><rect x="9" y="5" width="30" height="38" rx="5" fill="#7296c4"/><rect x="7" y="4" width="30" height="37" rx="5" fill="#f7fcff"/><rect x="11" y="8" width="22" height="25" rx="2" fill="#a9d9ff"/><path d="m15 20 7-8m-6 14 8-9" stroke="white" stroke-width="2.6"/><path d="M20 37h4"/></g>',
'<g transform="rotate(10 24 24)"><path d="M15 17V4q0-3 4-2v15m9 0v-6h5v6" fill="#74869e"/><rect x="12" y="15" width="25" height="28" rx="4" fill="#819cb3"/><rect x="10" y="14" width="24" height="28" rx="4" fill="#cee1ed"/><path fill="#fdd977" d="M15 19h14v7H15z"/><path d="M16 31h12m-12 4h12m-12 4h4"/></g>',
'<g transform="rotate(34 24 24)"><path d="M19 21h9v18l-5 5-4-4v-5l3-3-3-3z" fill="#f4c86a"/><rect x="12" y="4" width="23" height="21" rx="8" fill="#efa551"/><rect x="11" y="3" width="23" height="20" rx="8" fill="#ffe29b"/><path d="M20 10h5" stroke-width="3.5"/><path d="M24 36v4"/></g>'][i]+'</svg>';

const didi=`<svg viewBox="0 0 164 166" class="didi" stroke="#073d30" stroke-width="3.5" fill="#fffef8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
<ellipse fill="#91e7d9" stroke="none" opacity=".17" cx="83" cy="149" rx="65" ry="7"/>
<path d="M65 128q-22 4-24 15t24 5l7-18zm35 0q22 5 21 16t-23 4l-6-18z" fill="#ffd151"/>
<path d="M35 72q20-51 75-24c30 14 33 65 3 80-27 15-76 11-85-20-4-13-2-23 7-36Z"/>
<g fill="#e6eae5" stroke="none"><circle cx="39" cy="102" r="4"/><circle cx="45" cy="110" r="3"/><circle cx="39" cy="112" r="2"/><circle cx="113" cy="66" r="3.5"/><circle cx="106" cy="60" r="2.5"/></g>
<path d="M78 39Q84 3 121 6q-25 7-32 29Q111 9 136 24q-20-3-47 17Z" fill="#bde633"/>
<path d="M27 74Q24 43 57 33t58 15Q73 38 27 74Z" fill="#008a59"/>
<path d="M37 55q9-15 27-16" stroke="#70d998" stroke-width="4"/>
<path d="M27 77Q75 40 122 54q9-4-10-10Q67 33 25 66q-7 9 2 11Z" fill="#10a76b"/>
<path d="M73 47v-12l13 4-11 4z" stroke="none"/>
<g fill="#083b30" stroke="none" class="eyes"><ellipse cx="58" cy="85" rx="4.7" ry="7.5"/><ellipse cx="97" cy="79" rx="4.7" ry="7.5"/></g>
<path d="M72 91q6 5 12-2" fill="none"/><g fill="#ffae8e" stroke="none"><ellipse cx="47" cy="94" rx="7" ry="3.6"/><ellipse cx="108" cy="87" rx="7" ry="3.6"/></g>
<g transform="rotate(-12 100 119)"><rect x="78" y="98" width="47" height="49" rx="6" fill="#dfa453"/><rect x="83" y="103" width="37" height="39" rx="2" stroke="none"/><rect x="93" y="96" width="18" height="9" rx="3" fill="#9ecbc4"/><path d="m89 114 3 3 6-7m-9 16 3 3 6-7" fill="none" stroke="#008b71"/><path d="M103 114h10m-10 12h10" stroke-width="2" stroke="#81a19e"/></g>
<path d="M125 97q18 7 8 23c-13 11-22-4-12-14"/>
<g class="pen"><path d="m48 99 6-7 30 22 5 10-11-2z" fill="#ffd662"/><path d="M77 120l6-6" stroke-width="2"/><path d="M40 113q3-11 17-10 15 7 6 18-13 14-25 0"/></g>
<path d="m137 54 6 2 2 7 3-7 6-2-6-2-3-7-2 7zM13 86l4 2 2 5 2-5 4-2-4-2-2-5-2 5z" fill="#ffdf87" stroke="none"/></svg>`;

const art=(kind)=>'<svg viewBox="0 0 64 56" class="glyph" fill="none" stroke="#173c42" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(kind==='t'?`
<ellipse cx="32" cy="49" rx="28" ry="3" fill="#deecea" stroke="none"/>
<path fill="#d6f5f6" d="m13 31 5-20h15l-4 21z"/><path d="m19 25 8-10m-6 14 7-9" stroke="white" stroke-width="3"/>
<path d="m34 11-5 23m18-23 2 22m-19-2 5-6m-3-2 6 4"/>
<path d="M38 31v-4h5v-7q1-4 5-2l3 14Z" fill="#ffcb75"/><path d="m13 12 3-5q1-1 6-1h23q4 0 7 6z" fill="#fff0bd"/>
<path d="m6 34 7-5 16 1 4 5h5v-5l14-1 5 4v9H6z" fill="#3db28c"/>
<path d="m6 34 7-5 16 1-6 5z" fill="#f8fff9"/><path d="M6 38h14" stroke="#ffdf8b"/>
<path d="M5 42h15m14 0h7" stroke-width="3"/><circle cx="14" cy="44" r="4" fill="#2c444a"/>
<circle cx="26" cy="43" r="6.5" fill="#35575b"/><circle cx="48" cy="43" r="6.5" fill="#35575b"/>
<path d="M26 43h.1M48 43h.1" stroke="#e6fbef" stroke-width="5"/>`:`
<ellipse cx="31" cy="50" rx="21" ry="2.8" fill="#dfe9ed" stroke="none"/><g transform="rotate(12 32 28)">
<path d="M23 25V8m8 15V6m7 19V11"/><path d="M23 9h-6q-5 0-4-5l7-1q4 0 3 6Z" fill="#8ec6df"/>
<path d="M31 6q-1-6 8-5 2 6-8 5ZM38 13q0-5 8-6 3 6-8 6Z" fill="#ffcf7c"/>
<path d="M38 24q12 2 11 15l-9 5" stroke-width="3"/><rect x="19" y="17" width="23" height="33" rx="5" fill="#749fc7"/>
<rect x="18" y="16" width="25" height="7" rx="3" fill="#bce7f5"/>
<path d="M28 23v26m-9-8 9-5" stroke-width="2"/>
<rect x="30" y="28" width="15" height="20" rx="5" fill="#ffe1a4"/><path d="M34 34h7M22 28v5"/></g>`)+'</svg>';

return { I, equipment, didi, art };
})();
