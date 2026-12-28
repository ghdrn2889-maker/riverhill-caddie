// 사진 검색은 고정 어휘만 전송한다. 제목, 본문, 회원 정보, 모델 자유 입력은 전송하지 않는다.
import {createHash} from 'node:crypto';
import {storeStock} from './news-photo.mjs';
import {loadJSON,saveJSON} from './store.mjs';

const scenes=[
  ['스마트폰','smartphone hands',/스마트폰|혜택알리미|정부24|모바일|앱으로|문자 알림|휴대폰/,/\b(smartphone|iphone|mobile phone|cellphone|android)\b/],
  ['계산기','calculator',/정산|세금|소득세|종합소득|세액|캐디피|수입|수익|요금|보험료|환급|비용/,/\bcalculator\b/],
  ['계약서','contract',/서명|계약|위탁|약정/,/\b(contract|signing|signature)\b/],
  ['서류','paperwork',/지원금|신청|신고|법률|보험|서류|서면|증명|제도|청구/,/\b(paperwork|paper|document[s]?|writing|pen)\b/],
  ['진료','stethoscope',/진료|병원|산재|부상|건강|치료|의료/,/\b(stethoscope|medical)\b/],
  ['달력','calendar',/달력|일정|기간|마감|기한|신청일|날짜|근무일/,/\b(calendar|planner)\b/],
  ['노트북','laptop desk',/온라인|홈페이지|인터넷|전산|웹사이트|조회/,/\b(laptop|macbook)\b/],
  ['눈','winter snow',/폭설|적설|대설|눈길|한파|결빙|겨울|동계/,/\bsnow(y|fall)?\b/],
  ['비','rain',/우천|장마|호우|폭우|빗길|강수/,/\b(rain|rainy|raindrops|umbrella)\b/],
  ['햇빛','summer sun',/폭염|더위|온열|자외선|한여름/,/\b(sun|sunshine|sunlight)\b/],
  ['물병','water bottle',/수분 섭취|생수|탈수|식수/,/\b(bottle|hydration)\b/],
  ['골프장','golf course',/골프장|코스|그린피|내장객|휴장|영업|잔디|카트|티오프/,/\bgolf(ing)?\b/,/\b(course|fairway|landscape|flag)\b/],
  ['골프','golf',/골프|캐디|라운드|경기보조/,/\bgolf(ing)?\b/]
];
export const photoGuide='최종 JSON의 최상위 photoScene 필드에는 기사 전체의 핵심을 가장 잘 보여 주는 자료사진 소재 한 개만 선택한다. '+scenes.map(x=>x[0]).join(' / ')+'. 문맥에 맞지 않으면 빈 문자열. 본문에는 쓰지 않는다.';
function rankScenes(p,hint){
  const body=(p.body||[]).flatMap(b=>b.p).join(' ');
  const weighted=[[p.title,8],[p.sum,4],[p.short,2],[body,1],[p.topic,2]];
  return scenes.map(scene=>({scene,score:weighted.reduce((n,[s,w])=>n+(scene[2].test(s||'')?w:0),scene[0]===hint?12:0)}))
    .filter(x=>x.score).sort((a,b)=>b.score-a.score).map(x=>x.scene);
}
const headers={'User-Agent':'CaddieNews/1.0 (https://riverhill.solar-lend.com/; daily editorial image selection)'};
const ledger='news-photo-history.json';
const recent=()=>loadJSON(ledger,[]);
const hash=b=>createHash('sha256').update(b).digest('hex');
const unsafe=/\b(nude|naked|sexy|lingerie|erotic|bikini|gun|blood|weapon|violence|casino|porn|drugs|child|baby|portrait|beer|wine|alcohol|cigarette|logo|dollar|bitcoin|cryptocurrency|instagram|facebook|twitter|snapchat|tiktok|selfie|stock market|golf cart accident)\b/i;
function candidates(items,scene,seen){
  const [,query,,match,prefer]=scene;
  return items.flatMap(x=>{
    const id=typeof x?.url==='string'&&x.url.match(/^https:\/\/cdn\.stocksnap\.io\/img-thumbs\/960w\/([A-Z0-9]{10})\.jpg$/)?.[1];
    if(!id||seen.has(id)||x.source!=='stocksnap'||x.license!=='cc0'||x.mature!==false||
       x.license_url!=='https://creativecommons.org/publicdomain/zero/1.0/'||
       !/^https:\/\/stocksnap\.io\/photo\/[a-z0-9-]{1,120}-[A-Z0-9]{10}$/.test(x.foreign_landing_url)||
       !x.foreign_landing_url.endsWith('-'+id)||!(x.width>=960&&x.width/x.height>=1.15&&x.width/x.height<=2.45))return [];
    const title=String(x.title||'').toLowerCase();
    const terms=title+' '+(Array.isArray(x.tags)?x.tags:[]).map(t=>t?.name).join(' ').toLowerCase();
    if(unsafe.test(terms)||!match.test(terms))return [];
    const score=(prefer?.test(terms)?10:0)+(prefer?.test(title)?10:0)-(prefer&&/\b(ball|driver|putter|golf club)\b/.test(title)?8:0)+(match.test(title)?4:0)+query.split(' ').filter(t=>terms.includes(t)).length+
      (/\b(hands|desk|outdoors)\b/.test(terms)?1:0)-Math.abs(x.width/x.height-1.77);
    return [{id,url:x.url,page:x.foreign_landing_url,score}];
  }).sort((a,b)=>b.score-a.score);
}
async function read(url,request,signal,mime,max){
  const r=await request(url,{headers,signal,redirect:'error'});
  if(!r.ok||r.headers.get('content-type')?.split(';')[0]!==mime||Number(r.headers.get('content-length'))>max){
    await r.body?.cancel();throw Error('사진 서비스 응답 오류');
  }
  const parts=[];let size=0;
  for await(const part of r.body){
    if((size+=part.length)>max)throw Error('크기 초과');
    parts.push(part);
  }
  return Buffer.concat(parts);
}
// 기사당 검색 2회, 파일 확인 3회 이내. 실패해도 기사 자체는 게시한다.
export async function pickStock(post,hint,{used=[],idle=()=>true,request=fetch}={}){
  const history=recent(),seen=new Set([...history,...used].flatMap(p=>[p?.stockId,p?.key]));
  const signal=AbortSignal.timeout(12000),queries=new Set();
  let downloads=0;
  const ranked=rankScenes(post,hint);
  for(const scene of ranked){
    const [name,q]=scene;
    if(queries.has(q))continue;
    if(queries.size===2||!idle()||signal.aborted)return null;
    queries.add(q);
    const params=new URLSearchParams({q,license:'cc0',category:'photograph',aspect_ratio:'wide',size:'large',source:'stocksnap',page_size:'20'});
    const search=async()=>JSON.parse(await read('https://api.openverse.org/v1/images/?'+params,request,signal,'application/json',550000));
    const first=await search();
    let list=candidates(first.results||[],scene,seen);
    if(!list.length&&first.page_count>1&&queries.size===1&&idle()){
      params.set('page','2');queries.add(q+'#2');
      list=candidates((await search()).results||[],scene,seen);
    }
    for(const item of list){
      if(!idle()||signal.aborted||downloads++>=3)return null;
      seen.add(item.id);
      let bytes;
      try{bytes=await read(item.url,request,signal,'image/jpeg',1500000);}catch{continue;}
      const key=hash(bytes)+'.jpg';
      if(seen.has(key)||!idle())continue;
      const photo=storeStock(bytes,{stockId:item.id,source:item.page,caption:'자료사진 · '+name});
      if(!photo)continue;
      saveJSON(ledger,[{stockId:item.id,key},...history].slice(0,100));
      return photo;
    }
  }
  return null;
}
