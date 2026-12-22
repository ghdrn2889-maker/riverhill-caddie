// Local display tools. Only the typed values returned by first-party readers
// reach the DOM. The model cannot supply markup, actions, URLs or attributes.
const didiPresent = (() => {
  'use strict';
  const el=(tag,cls,text)=>{
    const node=document.createElement(tag);
    if(cls)node.className='dd-v-'+cls;
    if(text!=null)node.textContent=text;
    return node;
  };
  const text=(x,n)=>typeof x==='string'&&!!x.trim()&&x.length<=n;
  const list=(x,min,max)=>Array.isArray(x)&&x.length>=min&&x.length<=max;
  const chartModes={bars:'그래프',ring:'비중',table:'표',map:'마인드맵'};
  function valid(p){
    if(!text(p?.title,100)||p.subtitle!=null&&!text(p.subtitle,260)||p.summary!=null&&!text(p.summary,1600))return false;
    if(!list(p.columns,2,4)||!p.columns.every(x=>text(x,60))||!list(p.rows,1,10)||
      !p.rows.every(r=>Array.isArray(r)&&r.length===p.columns.length&&r.every(x=>text(x,250))))return false;
    if(p.bars!=null&&(p.unit!=='%'||!list(p.bars,p.rows.length,p.rows.length)||
      !p.bars.every((n,i)=>Number.isInteger(n)&&n>=0&&n<=100&&p.rows[i].at(-1)===n+'%')))return false;
    if(p.cashflow!=null){
      if(p.bars||p.columns.length!==3)return false;
      const totals={'수입':0,'지출':0};
      for(const [kind,,amount] of p.rows){
        if(!Object.hasOwn(totals,kind))return false;
        const value=Number(amount.slice(0,-1).replaceAll(',',''));
        if(!Number.isSafeInteger(value)||value<0||value.toLocaleString('ko-KR')+'원'!==amount)return false;
        totals[kind]+=value;
      }
      if(!Number.isSafeInteger(totals.수입)||!Number.isSafeInteger(totals.지출)||
        totals.수입!==p.cashflow.income||totals.지출!==p.cashflow.expense)return false;
    }
    const m=p.map;
    if(m!=null&&(!text(m.root,90)||!list(m.branches,2,6)||!m.branches.every(b=>
      text(b?.label,80)&&list(b.items,1,5)&&b.items.every(s=>text(s,250)))))return false;
    return p.defaultView==='table'||p.defaultView==='bars'&&!!(p.bars||p.cashflow)||p.defaultView==='map'&&!!p.map;
  }
  function preference(q){
    const s=q.replace(/\s/g,'').toLowerCase();
    if(/글로만|텍스트로만|말로만|결론만|한줄로|짧게|그림없이|(?:표|차트|그래프|마인드맵)(?:는|은)?(?:빼|제외|없이|보여주지마)/.test(s))return 'plain';
    if(/마인드맵|mindmap|생각지도|개념도|흐름도|순서도|관계도/.test(s))return 'map';
    if(/(?<!목|일정|배치|정산|시간)표(?:로|를|형태|만|보기|보여)|도표|테이블/.test(s))return 'table';
    if(/도넛|도너츠|원형(?:차트|그래프)|파이차트/.test(s))return 'ring';
    if(/꺾은선|선그래프|라인차트/.test(s))return 'line';
    if(/그래프|차트/.test(s))return 'bars';
  }
  function table(p){
    const grid=el('table','table');
    grid.setAttribute('aria-label',p.title+' 표');
    grid.classList.add('dd-v-data');
    if(p.columns.length===2)grid.classList.add('dd-v-pairs');
    const head=grid.createTHead().insertRow(), body=grid.createTBody();
    for(const title of p.columns){
      const th=el('th','',title);
      th.scope='col';head.append(th);
    }
    for(const values of p.rows){
      const tr=body.insertRow();
      values.forEach((value,index)=>{
        const cell=el(index?'td':'th','',value);
        if(!index)cell.scope='row';
        if(/^-?[\d,]+(?:\.\d+)?(?:원|팀|번|명|일|%|번째)?$/.test(value))cell.classList.add('dd-v-number');
        tr.append(cell);
      });
    }
    return grid;
  }
  function bars(p){
    const wrap=el('div','bars');
    let rows=p.rows,widths=p.bars;
    if(p.cashflow){
      // Compare two independent won amounts on one scale. They are not
      // percentages, and any negative balance is preserved in the summary.
      const amounts=[p.cashflow.income,p.cashflow.expense],max=Math.max(1,...amounts);
      rows=amounts.map((amount,i)=>[i?'등록 지출':'수입',amount.toLocaleString('ko-KR')+'원']);
      widths=amounts.map(n=>100*n/max);
    }else wrap.append(el('div','stat-name',p.columns.at(-1)));
    for(const [i,values] of rows.entries()){
      const row=el('div','bar-row'),head=el('div','bar-head');
      head.append(el('b','',values[0]));
      if(values.length>2)head.append(el('span','bar-extra',values.slice(1,-1).map((v,j)=>p.columns[j+1]+' '+v).join(' · ')));
      head.append(el('b','bar-amount',values.at(-1)));
      const track=el('div','track'),fill=el('span','fill');
      track.setAttribute('aria-hidden','true');
      fill.style.width=widths[i]+'%';
      if(p.cashflow&&i===1)row.classList.add('dd-v-spending');
      track.append(fill);
      row.append(head,track);wrap.append(row);
    }
    return wrap;
  }
  // An indented tree keeps all nodes readable on a phone. Native disclosure
  // controls make each branch independently operable with touch or keyboard.
  function tree(map){
    const wrap=el('section','tree');
    wrap.setAttribute('aria-label',map.root+' 마인드맵');
    const stem=el('div','branches');
    wrap.append(el('div','root',map.root),stem);
    for(const branch of map.branches){
      const group=el('details','branch'),toggle=el('summary','',branch.label),leaves=el('ul','leaves');
      group.open=true;
      for(const value of branch.items)leaves.append(el('li','leaf',value));
      group.append(toggle,leaves);
      stem.append(group);
    }
    return wrap;
  }

  function dataButton(label,kind){
    const b=el('button',kind,label);
    b.type='button';return b;
  }
  function comparisonGrid(cmp,title){
    if(!list(cmp?.rows,1,4)||![cmp.from,cmp.to].every(x=>text(x,60))||
        !cmp.rows.every(r=>[r.label,r.from,r.to].every(x=>text(x,160))))return;
    const oneType=new Set(cmp.rows.map(v=>v.label.split(' · ')[0])).size===1;
    const heading=oneType?cmp.rows[0].label.split(' · ')[0]:'구분';
    const grid=el('table','compare');
    grid.setAttribute('aria-label',title+' 비교');
    const first=grid.createTHead().insertRow();
    for(const name of [heading,cmp.from,cmp.to]){
      const th=el('th','',name.replace(' (','\n('));th.scope='col';first.append(th);
    }
    const body=grid.createTBody();
    for(const row of cmp.rows){
      const tr=body.insertRow();
      const label=el('th','',oneType?row.label.split(' · ').at(-1):row.label);
      label.scope='row';tr.append(label);
      for(const name of [row.from,row.to]){
        const td=tr.insertCell();
        name.split(' + ').forEach((part,i)=>td.append(el(i?'span':'b','',part)));
      }
    }
    return grid;
  }
  function timeline(timed,rows,offsets){
    const block=el('div','journey');
    let time;
    if(timed){
      const field=el('label','clock','내 티오프');
      time=el('input','');time.type='time';time.autocomplete='off';
      field.append(time);block.append(field);
    }
    const track=el('ol','waypoints');
    const markers=rows.map(([when,what])=>{
      const step=el('li','waypoint'),stamp=el('b','',when);
      step.append(stamp,el('span','',what));track.append(step);
      return stamp;
    });
    block.append(track);
    if(time){
      track.setAttribute('aria-live','polite');
      time.oninput=()=>{
        const valid=/^([01]\d|2[0-3]):[0-5]\d$/.test(time.value);
        const [h,m]=time.value.split(':').map(Number);
        markers.forEach((stamp,i)=>{
          const delta=60*h+m-offsets[i],n=(delta+1440)%1440;
          const clock=String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
          stamp.textContent=valid?(delta<0?'전날 ':'')+clock:rows[i][0];
        });
      };
    }
    return block;
  }
  function paths(g){
    const wrap=el('div','branches');
    const controls=el('div','conditions');
    controls.setAttribute('role','group');controls.setAttribute('aria-label','본인 순번이 온 부');
    const panel=el('div','branch-result');
    panel.setAttribute('aria-live','polite');
    const buttons=g.rows.map(([part],i)=>{
      const button=dataButton(part+' 순번','condition');
      button.onclick=()=>choose(i);
      controls.append(button);return button;
    });
    function choose(index){
      panel.replaceChildren();
      buttons.forEach((b,i)=>{
        b.setAttribute('aria-pressed',String(i===index));
        if(index!==null&&index!==i)return;
        const [part,main,note]=g.rows[i],row=el('div','case');
        row.append(el('b','',(index===null?part+' · ':'')+main),el('span','',note));panel.append(row);
      });
    }
    choose(g.active);
    wrap.append(controls,panel);return wrap;
  }
  function renderRule(bubble,g,q){
    if(!g||!text(g.title,70)||preference(q)==='plain'||g.note!=null&&!text(g.note,180))return;
    if(g.kind==='timeline'){
      const t=g.offsets;
      if(!list(t,4,4)||t[3]!==0||t.some((n,i)=>!Number.isInteger(n)||n<0||n>=1440||i&&n>=t[i-1]))return;
    }
    const wrap=el('section','guide');
    const heading=el('div','guide-head'),title=el('h3','',g.title);
    heading.append(title);wrap.append(heading);
    const area=el('div','guide-body');
    let draw,rows;
    if(g.kind==='comparison'){
      const t=comparisonGrid(g.comparison,g.title);
      if(!t)return;
      area.append(t);
    }else{
      if(g.kind==='timeline'){
        const t=g.offsets;
        rows=['출근 보고 마감','백대기 시작','백대기 종료','티오프'].map((s,i)=>[t[i]?t[i]+'분 전':'기준',s]);
        draw=()=>timeline(true,rows,t);
      }else if(['fork','range'].includes(g.kind)){
        if(!list(g.rows,2,2)||!g.rows.every(r=>Array.isArray(r)&&r.length===(g.kind==='fork'?3:2)&&r.every(s=>text(s,100))))return;
        if(g.kind==='fork'&&![0,1,null].includes(g.active))return;
        rows=g.rows.map(([label,...values])=>[label,values.join('\n')]);
        draw=g.kind==='fork'?()=>paths(g):()=>timeline(false,rows);
      }else return;
      const flip=dataButton('','flip');
      const diagram=draw();
      const grid=table({title:g.title,columns:g.kind==='fork'?['내 순번','근무 방식']:['시간','근무 순서'],rows});
      let asTable=preference(q)==='table';
      function display(){
        if(asTable&&g.kind==='timeline'){
          diagram.querySelectorAll('.dd-v-waypoint b').forEach((stamp,i)=>{
            grid.tBodies[0].rows[i].cells[0].textContent=stamp.textContent;
          });
        }
        area.replaceChildren(asTable?grid:diagram);
        flip.textContent=asTable?(g.kind==='fork'?'조건별 보기':'시간축 보기'):'표 보기';
      }
      flip.onclick=()=>{asTable=!asTable;display()};
      heading.append(flip);display();
    }
    wrap.append(area);
    if(g.note)wrap.append(el('div','guide-note',g.note));
    bubble.append(wrap);
  }

  function records(notes){
    if(!list(notes,1,12)||!notes.every(x=>text(x,200)))return;
    const group=el('div','tasks'),status=el('div','progress');
    const count=el('strong',''),meter=el('progress','');
    count.setAttribute('role','status');
    meter.max=notes.length;meter.setAttribute('aria-label','챙긴 기록');
    status.append(count,meter);
    const ul=el('ul','items');
    const checks=notes.map(note=>{
      const row=el('li',''),label=el('label',''),box=el('input','');
      box.type='checkbox';box.autocomplete='off';
      label.append(box,el('span','',note));row.append(label);ul.append(row);
      return box;
    });
    const refresh=()=>{
      const done=checks.filter(c=>c.checked).length;
      count.textContent=done===notes.length?'모두 챙겼어요':done+' / '+notes.length+'개 준비';
      meter.value=done;
    };
    group.append(status,ul,el('small','','체크한 내용은 이 대화에서만 보여요.'));
    group.onchange=refresh;refresh();
    return group;
  }

  // Use exact, reconciled amounts as angles. Rounded percentages are labels
  // only. Independent work probabilities and signed cash flows are not shares.
  function shares(p){
    if(!valid(p)||!p.bars||p.rows.length<2||p.columns.at(-1)!=='비중'||p.columns.at(-2)!=='금액')return;
    const values=p.rows.map(r=>Number(r.at(-2).replaceAll(',','').slice(0,-1)));
    const sum=values.reduce((n,v)=>n+v,0);
    if(!Number.isSafeInteger(sum)||sum<=0||values.some((v,i)=>!Number.isSafeInteger(v)||v<0||
        v.toLocaleString('ko-KR')+'원'!==p.rows[i].at(-2)||Math.round(v/sum*100)!==p.bars[i]))return;
    return {values,sum};
  }
  function ring(p,parts){
    const {sum,values}=parts;
    const group=el('div','share');
    const chart=el('div','ring'),readout=el('div','slice');
    readout.setAttribute('role','status');
    const selected=el('span',''),pct=el('b','');
    readout.append(selected,pct);chart.append(readout);
    const colors=['#06755d','#efab49','#5583ce','#bb6b90','#66bfb6','#7564a1','#bb602c','#466c8a','#999136','#813d64'];
    let start=0;
    const gradient=values.map((n,i)=>{
      const from=start;start+=n;
      return colors[i]+' '+(from/sum*100)+'% '+(start/sum*100)+'%';
    });
    chart.style.background='conic-gradient('+gradient.join(',')+')';
    const legend=el('div','share-legend');
    const buttons=p.rows.map((row,i)=>{
      const button=dataButton('','share-item');
      const dot=el('i','');dot.style.backgroundColor=colors[i];
      const name=el('span','',row.slice(0,-2).join(' · '));
      button.append(dot,name,el('b','',row.at(-2)),el('span','',row.at(-1)));
      button.onclick=()=>select(i);
      legend.append(button);return button;
    });
    function select(i){
      selected.textContent=p.rows[i][0];pct.textContent=p.rows[i].at(-1);
      buttons.forEach((b,k)=>b.setAttribute('aria-pressed',String(i===k)));
      readout.style.color=colors[i]==='#efab49'?'#875006':'#15473b';
    }
    select(values.indexOf(Math.max(...values)));
    group.append(chart,legend);return group;
  }

  function render(bubble,j,q,log){
    const p=j.presentation,wanted=preference(q);
    if(!valid(p)||wanted==='plain'||j.lookup||j.report||j.photos?.length)return false;
    const tools={table:()=>table(p)};
    if(p.bars||p.cashflow)tools.bars=()=>bars(p);
    const parts=shares(p);
    if(parts)tools.ring=()=>ring(p,parts);
    if(p.map)tools.map=()=>tree(p.map);
    const card=el('section','card'),controls=el('div','controls'),body=el('div','content');
    card.setAttribute('aria-label',p.title);
    card.append(el('h3','title',p.title));
    if(p.subtitle)card.append(el('div','caption',p.subtitle));
    const buttons=new Map();
    function show(key){
      const before=controls.isConnected?controls.getBoundingClientRect().top:null;
      body.replaceChildren(tools[key]());
      for(const [k,b] of buttons)b.setAttribute('aria-pressed',String(k===key));
      if(before!=null)log.scrollTop+=controls.getBoundingClientRect().top-before;
    }
    for(const [key,name] of Object.entries(chartModes)){
      if(!tools[key])continue;
      const b=el('button','mode',name);
      b.type='button';b.dataset.view=key;b.onclick=()=>show(key);
      buttons.set(key,b);controls.append(b);
    }
    controls.setAttribute('role','group');
    controls.setAttribute('aria-label',p.title+' 보기 방식');
    if(buttons.size>1)card.append(controls);
    card.append(body);
    show(buttons.has(wanted)?wanted:parts&&!wanted&&/비중|비율|구성/.test(q)?'ring':p.defaultView);
    const summary=el('div','summary',p.summary||j.answer);
    bubble.replaceChildren(summary,card);
    bubble.classList.add('dd-visual');
    return true;
  }

  // A missing month breaks the path. Never plot a missing record as zero or
  // invent intermediate points. A single scale is used across all pages.
  function line(visible,rows,label,title){
    const chart=el('div','series'),values=rows.map(r=>r.amount).filter(Number.isSafeInteger);
    const low=Math.min(0,...values), high=Math.max(0,...values), span=high-low||1;
    const money=n=>n==null?'기록 없음':n.toLocaleString('ko-KR')+'원';
    const svg=(tag,attrs)=>{
      const n=document.createElementNS('http://www.w3.org/2000/svg',tag);
      for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));
      return n;
    };
    const plot=svg('svg',{viewBox:'0 0 320 132',preserveAspectRatio:'none','aria-hidden':'true'});
    const x=i=>visible.length===1?160:12+i*(296/(visible.length-1));
    const y=n=>120-(n-low)*108/span;
    for(const dy of [12,48,84,120])plot.append(svg('line',{x1:12,x2:308,y1:dy,y2:dy,stroke:'#e3ede8','stroke-dasharray':'4 3'}));
    plot.append(svg('line',{x1:12,x2:308,y1:y(0),y2:y(0),stroke:'#a6bcb3'}));
    const stat=el('div','readout'),when=el('span',''),value=el('b','');
    stat.setAttribute('role','status');stat.append(when,value);
    const points=el('div','points');
    const selection=svg('line',{y1:5,y2:127,stroke:'#009370','stroke-dasharray':'3 3'});
    plot.append(selection);
    const group=el('div','plot');
    const keys=[];
    let current=0;
    const previous=el('button','step','이전 달'),next=el('button','step','다음 달');
    const show=i=>{
      if(!keys[i])return;
      current=i;
      previous.disabled=i===0;
      next.disabled=i===visible.length-1;
      const r=visible[i];
      when.textContent=label(r)+' '+title;
      value.textContent=money(r.amount);
      selection.setAttribute('x1',x(i));selection.setAttribute('x2',x(i));
      keys.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
    };
    visible.forEach((r,i)=>{
      if(i&&r.amount!=null&&visible[i-1].amount!=null){
        plot.append(svg('line',{x1:x(i-1),y1:y(visible[i-1].amount),x2:x(i),y2:y(r.amount),stroke:'#088467','stroke-width':2.5,'stroke-linecap':'round'}));
      }
      const point=el('button','point');point.type='button';
      point.setAttribute('aria-label',label(r)+' '+money(r.amount));
      point.style.left=x(i)/3.2+'%';
      point.style.width=Math.min(15,92/Math.max(1,visible.length-1))+'%';
      if(r.amount!=null){
        const dot=el('i','dot');dot.style.top=y(r.amount)/1.32+'%';
        point.append(dot);
      }
      point.onclick=()=>show(i);
      point.onkeydown=e=>{
        if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
        e.preventDefault();
        const k=Math.max(0,Math.min(visible.length-1,i+(e.key==='ArrowLeft'?-1:1)));
        keys[k].focus();show(k);
      };
      keys.push(point);points.append(point);
    });
    group.append(plot,points);
    const labels=el('div','axis');
    const ticks=new Set([0,Math.floor((visible.length-1)/2),visible.length-1]);
    ticks.forEach(i=>labels.append(el('span','',label(visible[i]))));
    const nav=el('div','pager');
    previous.type=next.type='button';
    previous.onclick=()=>show(current-1);next.onclick=()=>show(current+1);
    nav.append(previous,el('span','range','월별 금액 확인'),next);
    chart.append(stat,group,labels,nav);
    let latest=visible.length-1;
    while(latest>0&&visible[latest].amount===null)latest--;
    show(latest);
    if(visible.some(r=>r.amount==null))chart.append(el('div','hint','금액이 없는 달은 선을 이어 그리지 않았어요.'));
    return chart;
  }
  function periodTree(rows,v,label,title){
    const group=new Map();
    for(const r of rows){
      const name=label(r), amount=r.amount==null?'기록 없음':r.amount.toLocaleString('ko-KR')+'원';
      const year=Number(r.month.slice(0,4)),quarter=Math.ceil(Number(r.month.slice(5))/3);
      const key=rows.length<=4?name:year+'년 '+quarter+'분기';
      const chunks=v.kind==='workload'?
        ['목표 '+r.teams+'팀',...(r.expected==null||r.cap===0?[]:['예상 '+r.expected+'팀']),...(r.amount==null?[]:[amount])]:[amount];
      const values=group.get(key)||[];
      values.push((rows.length<=4?'':name+' · ')+chunks.join(' · '));
      group.set(key,values);
    }
    return tree({root:title,branches:[...group].map(([label,items])=>({label,items}))});
  }
  return Object.freeze({render,valid,preference,line,periodTree,renderRule,records,shares});
})();
