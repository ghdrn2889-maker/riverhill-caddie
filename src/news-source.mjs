// 공개 목록에서 ID만 얻는다. 응답의 링크, 첨부 파일, 사진, 외부 이동은 따라가지 않는다.
import {createHash} from 'node:crypto';
const root='https://www.korea.kr/news/';
const terms=['노무제공자','캐디','골프장','특수형태근로종사자','프리랜서','산재보험','종합소득세','야외근로자','고용보험','한파','한랭질환','폭염','근로장려금','국세청','지역가입자','국민연금','건강보험','일터 안전','특수고용','노동자 쉼터','퇴직연금','대설'];
const lists=['',...terms].map(q=>root+'policyNewsList.do'+(q?'?srchWord='+encodeURIComponent(q):''));
const original=id=>root+'policyNewsView.do?newsId='+id;
export const kstDay=ms=>new Date(ms+32400000).toISOString().slice(0,10);
const norm=s=>s.replace(/\s+/g,' ').trim();
function plain(s){
  const lookup={nbsp:' ',quot:'"',amp:'&',apos:"'",middot:'·',lt:'<',gt:'>',rsquo:'’',lsquo:'‘',ldquo:'“',rdquo:'”'};
  return norm(s.replace(/<(script|style|figure)\b[^>]*>[\s\S]*?<\/\1>/gi,'')
    .replace(/<[^>]*>/g,'').replace(/&(#\d{1,6}|\w+);/gi,(m,x)=>x[0]==='#'?String.fromCodePoint(Number(x.slice(1))):lookup[x]??m));
}
export const fingerprint=s=>createHash('sha256').update(s).digest('hex');
export const storyKey=s=>fingerprint(s.replace(/[^\p{L}\d]/gu,'').toLowerCase());
function score(s){
  if(/골프장.{0,12}캐디|경기보조원|캐디피/.test(s))return 100;
  if(/노무제공자|특수형태근로종사자|특수고용|특고\b/.test(s))return 72;
  if(/골프장|캐디(?!백|락)|인적용역|프리랜서/.test(s))return 51;
  if(/산재보험|고용보험|야외근로자|옥외작업|폭염.{0,10}노동|종합소득세|실업급여|산업재해보상/.test(s))return 32;
  if(/한랭질환|한파특보|온열질환|폭염특보|블랙아이스|도로 살얼음|빙판길|대설특보|야외 작업|야외활동|옥외 작업|야외 노동|이동노동자|근로장려금|사업장현황신고|지역가입자|보험료 지원|인적용역|소득세 환급|노무 제공자|건강보험료|내일배움카드|국민연금 보험료|고용 안전망/.test(s))return 26;
  return 0;
}
export function parseList(html,now){
  const rows=[];
  for(const m of html.matchAll(/<a\s+href="\/news\/policyNewsView\.do\?newsId=(\d{9})"[^>]*>([\s\S]*?)<\/a>/gi)){
    const t=plain(m[2].match(/<strong>([\s\S]*?)<\/strong>/)?.[1]||'');
    const lead=plain(m[2].match(/<span class="lead">([\s\S]*?)<span class="source">/)?.[1]||'');
    const match=m[2].match(/<span class="source">\s*<span>(\d{4}[-.]\d\d[-.]\d\d)<\/span>\s*<span>([^<]+)<\/span>/);
    if(!match||!t)continue;
    const date=match[1].replaceAll('.','-');
    if(date<kstDay(now-29*86400000)||date>kstDay(now)||!Number.isFinite(Date.parse(date)))continue;
    const rank=score(t)*2+score(lead);
    if(rank)rows.push({id:m[1],t,by:plain(match[2]),date,u:original(m[1]),rank});
  }
  return rows;
}
export function readArticle(row,html){
  const canonical=html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
  const date=html.match(/"datePublished"\s*:\s*"([\d-]+)T/)?.[1];
  const title=plain(html.match(/<h1>([\s\S]*?)<\/h1>/)?.[1]||'');
  if(canonical!==row.u||date!==row.date||storyKey(title)!==storyKey(row.t))return null;
  const [body,footer]=html.split(/<div class="article_footer">/);
  if(!footer?.includes('open_type_01.png')||!footer.includes('공공누리 제1유형'))return null;
  const block=body.split('<div class="view_cont">')[1]||'';
  const paragraphs=[...block.replace(/<(script|style|figure)\b[^>]*>[\s\S]*?<\/\1>/gi,'').matchAll(/<p(?:\s[^>]*)?>([\s\S]*?)<\/p>/gi)]
    .map(x=>plain(x[1])).filter(x=>x&&!/^문의|^자료|^사진|^출처/.test(x))
    .map(x=>x.replace(/https?:\/\/\S+|[\w.-]+@[\w.-]+|0\d{1,2}-\d{3,4}-\d{4}/g,''));
  const text=paragraphs.join('\n');
  if(text.length<160||text.length>14000||!score(text))return null;
  return {src:{t:title,by:'정책브리핑 · '+row.by,date,u:row.u},text,hash:fingerprint(text),key:storyKey(title)};
}
async function download(url){
  if(!lists.includes(url)&&!/^https:\/\/www\.korea\.kr\/news\/policyNewsView\.do\?newsId=\d{9}$/.test(url))throw Error('주소 제한');
  const r=await fetch(url,{signal:AbortSignal.timeout(12000),redirect:'error',headers:{Accept:'text/html'}});
  if(!r.ok||!/^text\/html/i.test(r.headers.get('content-type')||''))throw Error('원문 응답 오류');
  const parts=[];let n=0;
  for await(const chunk of r.body){
    if((n+=chunk.byteLength)>1500000)throw Error('크기 초과');
    parts.push(chunk);
  }
  return new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(parts));
}
export async function editionPolicy(src,get=download){
  if(!/^https:\/\/www\.korea\.kr\/news\/policyNewsView\.do\?newsId=\d{9}$/.test(src.u)||!src.by.startsWith('정책브리핑 · '))throw Error('기관 불일치');
  const article=readArticle(src,await get(src.u));
  if(!article)throw Error('정책 원문 재확인 필요');
  return article.text.slice(0,6500);
}
export async function collect({now=Date.now(),seen=[],get=download,idle=()=>true,accept=()=>true}={}){
  const pool=new Map(),ignore=new Set(seen);
  const stats={lists:0,failed:0,found:0,duplicates:0,rejected:0,read:0};
  for(const url of lists){
    if(!idle())throw Error('배치표 판독으로 연기');
    try{
      const html=await get(url);
      if(!html.includes('policyNewsView.do?newsId='))throw Error();
      stats.lists++;
      for(const item of parseList(html,now)){
        if(!pool.has(item.id)||pool.get(item.id).rank<item.rank)pool.set(item.id,item);
      }
    }catch{stats.failed++;}
  }
  if(!stats.lists)throw Error('목록을 불러오지 못했어요.');
  stats.found=pool.size;
  for(const row of [...pool.values()].sort((a,b)=>b.rank-a.rank||b.date.localeCompare(a.date))){
    if(ignore.has(row.u)||ignore.has(storyKey(row.t))){stats.duplicates++;continue;}
    if(stats.read>=16)break;
    if(!idle())throw Error('배치표 판독으로 연기');
    stats.read++;
    let article;
    try{article=readArticle(row,await get(row.u));}catch{stats.failed++;continue;}
    if(!article||!accept(article)){stats.rejected++;continue;}
    if(ignore.has(article.hash)){stats.duplicates++;continue;}
    article.rank=Math.min(98,Math.ceil(row.rank/2)) - Math.floor((Date.parse(kstDay(now))-Date.parse(row.date))/864e5);
    return {article,stats};
  }
  return {article:null,stats};
}
