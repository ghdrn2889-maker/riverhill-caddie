(()=>{
  'use strict';
  const el=id=>document.getElementById(id);
  const url='/api/admin/clip-review';
  let ticket=null,busy=false,seq=0;
  function reset(){
    ticket=null;
    for(const id of ['controls','login','hint','retry'])el(id).hidden=true;
    el('check').checked=false;
    el('action').disabled=true;
    el('tag').className='';
    el('message').textContent='';
  }
  function display(tag,title,desc){
    el('tag').textContent=tag;el('title').textContent=title;el('desc').textContent=desc;
  }
  async function load(notice=''){
    const id=++seq;
    reset();
    try{
      const res=await fetch(url,{cache:'no-store'});
      if(seq!==id)return;
      if([401,403].includes(res.status)){
        display('운영자 전용','기본 관리자 계정으로 로그인해 주세요','캐디 총무에서 사용하는 운영자 계정으로만 설정을 변경할 수 있어요.');
        el('login').hidden=false;return;
      }
      if(!res.ok)throw Error();
      const info=await res.json();
      if(seq!==id)return;
      if(!info.token||typeof info.enabled!=='boolean')throw Error();
      ticket=info;
      el('controls').hidden=el('hint').hidden=false;
      el('confirm').hidden=info.enabled;
      if(info.enabled){
        display('작성 가능','일반 회원에게 열려 있어요','가입 승인을 받은 회원이 캐디 클립을 다시 열면 영상 아래에서 댓글과 답글을 작성할 수 있어요.');
        el('tag').className='open';
        el('action').textContent='관리자 전용으로 되돌리기';
        el('action').disabled=false;
      }else{
        display('관리자만 작성 가능','일반 회원은 읽기만 가능해요','Google이 데이터 액세스를 최종 승인한 뒤 열어 주세요. 브랜드 인증이나 심사 접수만으로는 아직 열 수 없어요.');
        el('action').textContent='일반 회원에게 작성 열기';
      }
      el('message').textContent=notice;
    }catch{
      if(seq!==id)return;
      display('확인 필요','현재 설정을 확인할 수 없어요','네트워크와 운영 설정을 확인한 뒤 다시 시도해 주세요.');
      el('retry').hidden=false;
    }
  }
  el('check').onchange=()=>{el('action').disabled=busy||!el('check').checked;};
  el('retry').onclick=()=>load();
  el('action').onclick=async()=>{
    if(busy||!ticket||(!ticket.enabled&&!el('check').checked))return;
    busy=true;el('action').disabled=true;
    const {enabled,token}=ticket;
    el('action').textContent='변경 중…';
    let notice='';
    try{
      const res=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({token,decision:enabled?'closed':'approved',confirmedScope:enabled?null:'youtube.force-ssl'})});
      if(!res.ok)notice=res.status===409?'확인 시간이 지났거나 설정이 바뀌었어요. 현재 상태를 확인해 주세요.':'변경 요청을 처리하지 못했어요.';
    }catch{notice='응답을 받지 못해 현재 상태를 다시 조회했어요.';}
    await load(notice);
    busy=false;
  };
  window.addEventListener('pageshow',e=>{if(e.persisted&&!busy)load();});
  load();
})();
