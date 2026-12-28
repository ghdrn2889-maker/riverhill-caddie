// 기사 본문 안의 사진만 대상으로 한다. 앱 요청에서 외부 URL을 받지 않는다.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {DATA_DIR} from './store.mjs';

const directory=path.join(DATA_DIR,'news-photos');
const keyPattern=/^[a-f0-9]{64}\.(jpg|png|webp)$/;
const formats={jpg:'image/jpeg',png:'image/png',webp:'image/webp'};
const maxSize=1500000;
const paths=[
  ['https://www.g-enews.com/article/',/^https:\/\/nimage\.g-enews\.com\/phpwas\/restmb_allidxmake\.php\?idx=5&simg=[a-z0-9_-]{10,96}\.(?:jpg|jpeg|png|webp)$/i],
  ['https://www.hankyung.com/article/',/^https:\/\/img\.hankyung\.com\/photo\/\d{6}\/[\w.-]{4,128}\.(?:jpg|jpeg|png|webp)$/i],
  ['https://www.golfissue.com/news/articleView.html?',/^https:\/\/cdn\.golfissue\.com\/news\/photo\/\d{6}\/[\w-]{4,96}\.(?:jpg|jpeg|png|webp)$/i]
];
const allowed=(source,url)=>paths.some(([prefix,pattern])=>source.startsWith(prefix)&&pattern.test(url));
const attr=(tag,key)=>(tag.match(new RegExp('\\s'+key+'\\s*=\\s*["\']([^"\']{1,512})["\']','i'))?.[1]||'').replaceAll('&amp;','&').trim();
export function findPhoto(body,source){
  const markup=body.replace(/<!--[\s\S]*?-->|<(script|style|noscript|iframe)\b[^>]*>[\s\S]*?<\/\1>/gi,' ');
  for(const [tag] of markup.matchAll(/<img\b[^>]{1,1800}>/gi)){
    const url=attr(tag,'src');
    if(!allowed(source.u,url))continue;
    const alt=attr(tag,'alt').replace(/\s+/g,' ').trim();
    if(/프로필|배너|광고|로고|기자사진|^https?:/i.test(alt))continue;
    const match=alt.match(/^(.*?)\s*[./·]?\s*사진\s*[_=：:]\s*(.+)$/);
    const caption=(match?.[1]??alt).replace(/[./·\s]+$/,'').slice(0,110);
    return {url,caption,credit:(match?.[2]||'').slice(0,65)};
  }
  return null;
}
export async function capturePhoto(article,request=fetch){
  const c=article.photo;
  if(!c||!allowed(article.src.u,c.url))return null;
  const r=await request(c.url,{redirect:'error',signal:AbortSignal.timeout(6000)});
  const mime=r.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  const ext=Object.keys(formats).find(k=>formats[k]===mime);
  if(!r.ok||!ext||Number(r.headers.get('content-length'))>maxSize){await r.body?.cancel();return null;}
  const chunks=[];let size=0;
  for await(const part of r.body){
    size+=part.length;
    if(size>maxSize)return null;
    chunks.push(part);
  }
  const bytes=Buffer.concat(chunks);
  if(size<1024||!(ext==='jpg'&&bytes.subarray(0,3).toString('hex')==='ffd8ff'||
    ext==='png'&&bytes.subarray(0,8).toString('hex')==='89504e470d0a1a0a'||
    ext==='webp'&&bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP'))return null;
  const key=createHash('sha256').update(article.src.u).update(bytes).digest('hex')+'.'+ext;
  fs.mkdirSync(directory,{recursive:true});
  fs.writeFileSync(path.join(directory,key),bytes);
  return {key,source:article.src.u,caption:c.caption,credit:c.credit};
}
// 관리자 브라우저에서 다시 인코딩한 JPEG만 허용한다. 파일명과 경로는 서버가 만든다.
export function saveUpload(jpeg){
  if(typeof jpeg!=='string'||jpeg.length>2000030||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(jpeg))
    throw Error('사진을 다시 선택해 주세요.');
  const bytes=Buffer.from(jpeg.slice(23),'base64');
  const valid=validJPEG(bytes);
  if(!valid)throw Error('사진 형식이나 크기를 확인해 주세요.');
  const key=createHash('sha256').update('admin:').update(bytes).digest('hex')+'.jpg';
  fs.mkdirSync(directory,{recursive:true});
  fs.writeFileSync(path.join(directory,key),bytes);
  return {key,uploaded:true,caption:'관리자 제공 사진'};
}
function validJPEG(bytes,stock=false){
  if(bytes.length>=256&&bytes.length<=maxSize&&bytes.readUInt16BE(0)===0xffd8&&bytes.readUInt16BE(bytes.length-2)===0xffd9){
    for(let i=2;i+10<bytes.length&&bytes[i]===255;){
      const marker=bytes[i+1],length=bytes.readUInt16BE(i+2);
      if(length<2||i+2+length>bytes.length||marker===0xda)break;
      if(marker===0xc0||marker===0xc2){
        const w=bytes.readUInt16BE(i+7),h=bytes.readUInt16BE(i+5);
        return length>=11&&w>0&&h>0&&Math.max(w,h)<=1600&&(!stock||(w>=720&&w/h>=1.1&&w/h<=2.5))&&bytes.indexOf(Buffer.from([255,218]),i+2+length)>0;
      }
      i+=2+length;
    }
  }
  return false;
}
export function storeStock(bytes,meta){
  if(!validJPEG(bytes,true))return null;
  const key=createHash('sha256').update(bytes).digest('hex')+'.jpg';
  fs.mkdirSync(directory,{recursive:true});
  fs.writeFileSync(path.join(directory,key),bytes);
  return {...meta,key};
}
export function keepPhoto(original,post,remove=false){
  const pic=original?.photo;
  return !remove&&keyPattern.test(pic?.key)&&(pic.uploaded===true||pic.stockId&&/^https:\/\/stocksnap\.io\/photo\/[a-z0-9-]+-[A-Z0-9]{10}$/.test(pic.source)||post.src.some(s=>s.u===pic.source))?{photo:pic}:{};
}
export function servePhoto(key,items,res){
  res.set('Cache-Control','private, no-store');
  if(keyPattern.test(key)&&items.some(p=>p.photo?.key===key)){
    try{
      const bytes=fs.readFileSync(path.join(directory,key));
      return res.set('X-Content-Type-Options','nosniff').type(formats[key.split('.')[1]]).send(bytes);
    }catch{}
  }
  return res.status(404).end();
}
export function prunePhotos(items){
  const used=new Set(items.map(p=>p.photo?.key));
  try{
    for(const key of fs.readdirSync(directory)){
      if(keyPattern.test(key)&&!used.has(key))fs.unlinkSync(path.join(directory,key));
    }
  }catch(e){if(e.code!=='ENOENT')console.warn('[뉴스] 사용하지 않는 사진 정리 실패');}
}