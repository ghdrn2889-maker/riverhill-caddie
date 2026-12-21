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
  const chartModes={bars:'그래프',table:'표',map:'마인드맵'};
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
  function render(bubble,j,q,log){
    const p=j.presentation,wanted=preference(q);
    if(!valid(p)||wanted==='plain'||j.lookup||j.report||j.photos?.length)return false;
    const tools={table:()=>table(p)};
    if(p.bars||p.cashflow)tools.bars=()=>bars(p);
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
    show(buttons.has(wanted)?wanted:p.defaultView);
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
  return Object.freeze({render,valid,preference,line,periodTree});
})();
