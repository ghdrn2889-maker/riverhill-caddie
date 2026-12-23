// Read-only member guide. The document and its index stay behind the API gate.
(function(){
  const icons=[
    'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
    'M6 5h12q2 0 2 2v13q0 2-2 2H6q-2 0-2-2V7q0-2 2-2M9 3h6v4H9zm-1 11 3 3 5-6',
    'M4 6h11v7a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM15 7h2a3 3 0 0 1 0 6h-2M3 21h16M7 2v1m4-1v1',
    'M3 19q6 3 11 1t7 0M12 18l4-12M4 9Q8-1 19 6q3 3 2 8zM9 10q2-5 7-5 2 3 0 7',
    'M5 4h14a2 2 0 0 1 2 2v13q0 2-2 2H5q-2 0-2-2V6q0-2 2-2M7 2v4m10-4v4M3 9h18m-13 6 3 3 5-5',
    'M6 15a4 4 0 0 1 0-8 6 6 0 0 1 11 1 4 4 0 1 1 1 7zM8 18l-1 3m6-3-1 3m6-3-1 3',
    'M10 3H5q-2 0-2 2v14q0 2 2 2h5M9 12h12m-5-5 5 5-5 5',
    'M12 21 4 13C-2 6 7 0 12 7c5-7 14-1 8 6zM9 12h6m-3-3v6',
    'M5 10a7 7 0 0 1 14 0q0 4 2 7H3q2-3 2-7m5 10q2 3 4 0M12 2v1',
    'M3 4h16M6 4l1 9m10-9v9M3 18v-5h17l2 5h-2m-5 0H9M8 18a2.3 2.3 0 1 1-4.6 0A2.3 2.3 0 0 1 8 18m12 0a2.3 2.3 0 1 1-4.6 0 2.3 2.3 0 0 1 4.6 0M12 13l-2-4m-1 1 3-2',
    'M14 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M2 20q0-6 8-6t8 6M17 4q6 4 0 8m2 3q3 1 3 5'
  ];
  const svg=(d,n=21)=>'<svg aria-hidden="true" width="'+n+'" height="'+n+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="'+d+'"/></svg>';
  const arrow=svg('m9 6 6 6-6 6',17), glass=svg('M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM15 15l6 6');
  const art='<svg class="sketch" viewBox="0 0 132 106" aria-hidden="true"><ellipse cx="69" cy="91" rx="55" ry="8" fill="#bedaCA"/><g stroke="#14564a" stroke-width="2.4" stroke-linejoin="round"><path d="M10 41 56 49 67 52 83 44 125 38 121 85Q83 84 68 93Q41 82 14 86Z" fill="#218570"/><path d="M14 36Q45 30 67 45Q88 30 121 34L118 80Q86 78 67 89Q40 78 17 81Z" fill="#fff5d8"/><path d="M19 30Q43 26 67 42Q91 27 117 28L115 76Q89 74 67 86Q45 73 20 76Z" fill="#fffef8"/><path d="M67 42V86M87 14V54" fill="none"/><path d="M87 12 110 19 87 27Z" fill="#ffb447"/><path d="M47 75V57l9 3v20l-5-5-4 3Z" fill="#ffbd4b"/></g><path d="M28 44q10-1 26 6M28 51q9 0 14 2M28 59q8 0 11 1" fill="none" stroke="#90b7a6" stroke-linecap="round" stroke-width="3"/><path d="M76 61Q89 50 109 48V68Q94 67 76 74Z" fill="#99d594"/><ellipse cx="87" cy="56" rx="5" ry="2" fill="#256c55"/><path fill="#e9aa43" d="m38 4 3 8 7 3-7 3-3 8-3-8-8-3 8-3Z"/></svg>';
  const safe=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const cafe='<a href="https://cafe.naver.com/riverhillcc/31101" target="_blank" rel="noopener noreferrer">카페 공지 31101 '+svg('M15 4h5v5M20 4l-9 9M10 5H5v14h14v-5',16)+'</a>';
  // Structural metadata from the same digest-pinned 31101 edition as the API.
  // Original chapter-section IDs and 1-based line numbers, before filtering or sorting.
  // Only structure is public. Text and table data come from the member endpoint.
  const outline={
    '1-1':{size:18,label:[1,5,10],penaltyHead:[17]},
    '1-2':{size:10,sub:[4,5,6,7],penaltyHead:[8]},
    '1-4':{size:6,penaltyHead:[3],note:[6]},
    '1-5':{size:17,sub:[3,6,7,9,10,11,12],penaltyHead:[13]},
    '1-6':{size:8,penaltyHead:[5],note:[8]},
    '1-7':{size:4,note:[4]},
    '1-8':{size:11,penaltyHead:[8]},
    '1-9':{size:7,penaltyHead:[6]},
    '1-10':{size:5,penaltyHead:[4]},
    '1-11':{size:2,note:[2]},
    '1-12':{size:4,penaltyHead:[3]},
    '2-1':{size:7,penaltyHead:[6]},
    '2-2':{size:7,sub:[2,3,6]},
    '2-3':{size:12,sub:[4,5],penaltyHead:[9],note:[12]},
    '3-1':{size:4,sub:[4]},
    '3-5':{size:7,sub:[5,6,7]},
    '4-2':{size:9,sub:[4,5,9]},
    '4-4':{size:19,label:[1,7,18],sub:[5,6,10,11,13,14,15,17]},
    '5-1':{size:13,sub:[2,4,5,8,9,10],note:[11,12,13]},
    '6-1':{size:10,noteHead:[6]},
    '7-1':{size:9,sub:[6,7,8],note:[9]},
    '7-3':{size:9,sub:[3,4]},
    '8-2':{size:13,label:[1,6,9,11]},
    '9-2':{size:9,penaltyHead:[7],note:[9]},
  };
  // The original contents page groups the twelve topics of chapter 1 by shift phase.
  const workPhases=['출근','출근','출근','출근','근무 중','근무 중','근무 중','근무 중','근무 중','근무 중','근무 후','근무 후'];
  // Short lead-ins govern only their own sublist. Example lines keep their
  // source wording and never absorb the next rule or exception.
  const leadIns={'1-2':[3],'1-5':[5,8],'4-2':[3],'5-1':[7],'7-1':[5],'7-3':[2]};
  const examples={'1-2':[5,6],'1-5':[10,11,12],'2-2':[2,3,6],'2-3':[4,5],'4-4':[5,6,15,17]};
  function groupLines(section,id){
    const spec=outline[id],roles=[];
    if(spec && spec.size===section.lines.length){
      for(const [role,positions] of Object.entries(spec)){
        if(role!=='size')for(const n of positions)roles[n-1]=role;
      }
    }
    const blocks=[];
    section.lines.forEach((value,i)=>{
      const role=roles[i];
      if(role && role!=='sub'){
        blocks.push({role,title:value,items:[]});
        return;
      }
      if(!blocks.length)blocks.push({items:[]});
      const items=blocks[blocks.length-1].items;
      if(role==='sub'&&items.length){
        items[items.length-1].children.push({value,example:examples[id]?.includes(i+1)});
      }else items.push({value,lead:leadIns[id]?.includes(i+1),children:[]});
    });
    return blocks;
  }
  function mount(host){
    const find=s=>host.querySelector(s);
    const controller=new AbortController();
    let doc,prev,dialog;
    const url='/api/work-rules/31101';
    const cleanup=()=>{controller.abort();if(dialog?.open)dialog.close();host.replaceChildren()};
    host.className='ruleRead manual';
    const info=['처음 읽을 때','출근, 근무 중, 근무 후','휴무 신청, 취소, 확정휴무','하계, 동계, 장기휴가','찾근, 조출, 후출, 대바','우천 대기, 조출 취소','전화 조퇴, 우천 시 기준','병가, 가족 돌봄, 경조 휴무','경고 소멸, 당번 근무','지정카트, 반납과 관리','마샬, 경기팀 지원'];
    const header='<div class="rrCover"><div><small>2027. 1. 1. 시행 <em>개정안</em></small><strong role="heading" aria-level="1">자율 근무 수칙</strong><span>머리말과 10개 장 · 38개 항목</span></div>'+art+'</div>';
    const search='<label class="rrSearch">'+glass+'<input type="search" aria-label="근무 수칙 검색" placeholder="찾근, 지각, 경조 휴무 검색" maxlength="60" autocomplete="off"></label>';
    function start(data){
      if(controller.signal.aborted)return;
      doc=data;
      host.innerHTML=header+search+'<div class="rrChips">'+['대바','출근 보고','휴무','벌당','우천'].map(t=>'<button type="button">'+t+'</button>').join('')+'</div>'+
        (doc.changed?'<p class="rrWarn">현재 공지와 보관본이 다를 수 있어요. 최신 내용은 카페에서 확인하세요. '+cafe+'</p>':'')+
        '<div class="rrHead"><b>목차</b><button class="rrOriginal">'+svg(icons[0],17)+' 원본 보기</button></div><div class="rrResults"></div><footer>2026. 12. 22. 15:36 보관본 · 한국 시간<br>옮긴 글은 대조 중이에요. 정확한 문구는 원본을 확인해 주세요.<br>'+cafe+'</footer><dialog aria-label="근무 수칙 원본"></dialog>';
      dialog=find('dialog');
      const input=find('input'),out=find('.rrResults');
      const norm=s=>String(s).toLowerCase().replace(/[\s·,().?]/g,'').replaceAll('대바','대기바꿈').replaceAll('컴플레임','컴플레인').replaceAll('퇴근보고서','퇴근보고').replaceAll('3부제당번','3부반당번');
      const bodies=new Map(),phases=new Map();
      doc.chapters.forEach((chapter,i)=>chapter.sections.forEach((section,j)=>{
        bodies.set(section,groupLines(section,i+'-'+(j+1)));
        if(i===1 && chapter.sections.length===workPhases.length)phases.set(section,workPhases[j]);
      }));
      function list(){
        const term=norm(input.value);
        host.querySelectorAll('.rrChips button').forEach(b=>b.setAttribute('aria-pressed',!!term&&term===norm(b.textContent)));
        let count=0;
        const hit=x=>term&&norm(x).includes(term)?' class="rrHit"':'';
        function text(x){
          const split=x.indexOf(': ');
          let value=safe(x);
          if(split>0 && !x.startsWith('예)')){
            const label=safe(x.slice(0,split+1)),detail=x.slice(split+2);
            value=/^\d+일$/.test(detail)
              ? label+' <strong>'+safe(detail)+'</strong>'
              : '<strong>'+label+'</strong> '+safe(detail);
          }
          return '<span'+hit(x)+'>'+value+'</span>';
        }
        function table(rows){
          const [head,...body]=rows;
          const header='<thead><tr'+hit(head)+'>'+head.map(v=>'<th scope="col">'+safe(v)+'</th>').join('')+'</tr></thead>';
          const content=body.map(row=>{
            // A shared outcome occupies both round columns in the original.
            const shared=row.length===2&&head.length===3;
            return '<tr'+hit(row)+'><th scope="row">'+safe(row[0])+'</th>'+
              row.slice(1).map(v=>'<td'+(shared?' colspan="2"':'')+'>'+safe(v)+'</td>').join('')+'</tr>';
          }).join('');
          return '<table class="rrTab">'+header+'<tbody>'+content+'</tbody></table>';
        }
        function item({value,lead,children},level){
          if(!children.length)return '<li>'+text(value)+'</li>';
          const lettered=children.every((c,i)=>c.value.startsWith('가나다라마바사아자차카타파하'[i]+')'));
          const sub=children.map(c=>'<li'+(c.example?' class="rrExample"':'')+'>'+text(c.value)+'</li>').join('');
          const title=lead?'<span role="heading" aria-level="'+level+'">'+text(value)+'</span>':text(value);
          return '<li'+(lead?' class="rrClause"':'')+'>'+title+
            '<ul'+(lettered?' class="rrLettered" role="list"':'')+'>'+sub+'</ul></li>';
        }
        function lines(items,level){
          let html='';
          for(let i=0;i<items.length;){
            const start=i,isRow=Array.isArray(items[i].value);
            while(i<items.length && Array.isArray(items[i].value)===isRow)i++;
            const run=items.slice(start,i);
            html+=isRow?table(run.map(r=>r.value)):'<ul>'+run.map(row=>item(row,level)).join('')+'</ul>';
          }
          return html;
        }
        function topicBody(section,level){
          return bodies.get(section).map(({role,title,items})=>{
            if(!role)return lines(items,level);
            if(role==='note')return '<aside class="rrNote"><span aria-hidden="true">※</span>'+text(title)+lines(items,level+1)+'</aside>';
            const heading='<h'+level+' class="rrSubhead">'+text(title)+'</h'+level+'>';
            if(role==='penaltyHead'){
              const body=items.length===1?'<p'+hit(items[0].value)+'>'+safe(items[0].value)+'</p>':lines(items,level+1);
              return '<section class="rrAction">'+heading+body+'</section>';
            }
            return '<section class="'+(role==='noteHead'?'rrException':'rrSubgroup')+'">'+heading+lines(items,level+1)+'</section>';
          }).join('');
        }
        function topic(s){
          const level=phases.has(s)?4:3;
          return '<details class="rrTopic" '+(term?'open':'')+'><summary><span role="heading" aria-level="'+level+'">'+safe(s.title)+'</span>'+arrow+
            '</summary><small class="rrReview">옮긴 글 · 원본 대조 중</small>'+topicBody(s,level+1)+
            '<button data-page="'+s.page+'">'+svg(icons[0],18)+' 원본 '+s.page+'쪽 보기 '+arrow+'</button></details>';
        }
        const ordered=doc.chapters.map((c,i)=>({c,i,score:!term?0:c.sections.some(s=>norm(s.title)===term)?3:c.sections.some(s=>norm(s.title).includes(term))?2:norm(c.title).includes(term)?1:0}));
        const blocks=ordered.sort((a,b)=>b.score-a.score).map(({c,i})=>{
          const all=c.sections.filter(s=>!term||norm(phases.get(s)||'')===term||norm([c.title,s.title,...s.lines].join(' ')).includes(term));
          count+=all.length;
          if(!all.length)return '';
          const names=i===7?'병가·가족 돌봄·경조':c.title;
          if(term)all.sort((a,b)=>Number(norm(b.title).includes(term))-Number(norm(a.title).includes(term)));
          const groups=new Map();
          for(const section of all){
            const phase=phases.get(section);
            if(!groups.has(phase))groups.set(phase,[]);
            groups.get(phase).push(section);
          }
          const details=Array.from(groups,([phase,sections])=>{
            const content=sections.map(topic).join('');
            return phase?'<section class="rrPhase"><h3>'+text(phase)+'</h3>'+content+'</section>':content;
          }).join('');
          return '<details class="rrGroup" '+(term?'open':'')+'><summary><span class="rrIcon">'+svg(icons[i],23)+'</span><span class="rrLabels"><b role="heading" aria-level="2">'+safe(names)+'</b><small>'+info[i]+'</small></span><span class="rrNum">'+(i?i+'장':'')+'</span>'+arrow+'</summary><div class="rrTopics">'+details+'</div></details>';
        });
        find('.rrHead b').textContent=term?'검색 결과 '+count+'건':'목차';
        out.innerHTML=count?blocks.join(''):'<div class="rrEmpty">일치하는 항목이 없어요.<button>전체 목차 보기</button></div>';
        for(const item of out.querySelectorAll('.rrGroup'))item.ontoggle=()=>{
          if(term||!item.open)return;
          for(const other of out.querySelectorAll('.rrGroup'))if(item!==other)other.open=false;
          if(item.querySelectorAll('.rrTopic').length===1)item.querySelector('.rrTopic').open=true;
          requestAnimationFrame(()=>{if(item.open)item.firstElementChild.scrollIntoView({block:'nearest'})});
        };
        if(find('.rrEmpty button'))find('.rrEmpty button').onclick=()=>{input.value='';list()};
      }
      input.oninput=list;
      host.querySelectorAll('.rrChips button').forEach(b=>b.onclick=()=>{input.value=b.getAttribute('aria-pressed')==='true'?'':b.textContent;list()});
      find('.rrOriginal').onclick=()=>open(1);
      out.onclick=e=>{const b=e.target.closest('[data-page]');if(b)open(+b.dataset.page)};
      list();
    }
    function open(page){
      if(page<1||page>12)return;
      if(!dialog.open)prev=host.ownerDocument.activeElement;
      dialog.innerHTML='<div class="rrHead"><b>2027 개정안 · 원본</b><button class="rrClose">닫기</button></div><div class="rrPhoto"><button aria-label="원본 확대 또는 축소"><img alt="공지 원본 '+page+'쪽"></button></div><div class="rrPager"><button '+(page===1?'disabled':'')+'>이전</button><b>'+page+' / 12</b><button '+(page===12?'disabled':'')+'>다음</button></div><small>그림을 눌러 확대 · 2026. 12. 22. 15:36 보관</small>';
      const img=find('img'),photo=find('.rrPhoto');
      img.onerror=()=>{photo.innerHTML='<p>원본을 불러오지 못했어요.<br>'+cafe+'</p>'};
      img.src=url+'/page/'+page;
      img.parentNode.onclick=()=>img.parentNode.classList.toggle('large');
      find('.rrClose').onclick=()=>dialog.close();
      find('.rrPager button').onclick=()=>open(page-1);
      find('.rrPager button:last-child').onclick=()=>open(page+1);
      dialog.onclose=()=>{dialog.replaceChildren();prev?.focus?.({preventScroll:true})};
      if(!dialog.open)dialog.showModal();
    }
    async function load(){
      host.replaceChildren();
      const done = DidiWait.begin('근무 수칙을 펼쳐 봐요',host);
      try{
        const r=await fetch(url,{signal:controller.signal,cache:'no-store'});
        if(r.status===403){host.textContent='승인된 정회원 계정으로 로그인하면 근무 수칙을 볼 수 있어요.';return}
        if(!r.ok)throw Error('rules unavailable');
        start(await r.json());
      }catch{
        if(controller.signal.aborted)return;
        host.innerHTML='<div class="rrEmpty">수칙을 불러오지 못했어요.<br>로그인과 연결 상태를 확인해 주세요.<button>다시 시도</button>'+cafe+'</div>';
        find('button').onclick=load;
      } finally { done(); }
    }
    load();return cleanup;
  }
  window.WorkRules={mount};
})();
