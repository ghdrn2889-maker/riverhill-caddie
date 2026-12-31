// 매체별 공개 사이트맵에서 발견한다. 편집국 모드는 검증한 원문을 다시 열어 작성·대조에 사용한다.
import {findPhoto} from './news-photo.mjs';
import {fingerprint,storyKey,kstDay} from './news-source.mjs';
const media=[
  {by:'글로벌이코노믹',host:'www.g-enews.com',path:/^\/article\/[A-Za-z]+\/\d{4}\/\d\d\/[a-zA-Z0-9]+_\d+$/,
    maps:['sports','society','lastestnews'].map(s=>'/news-sitemap-category-xml.php?section='+s)},
  {by:'한국경제',host:'www.hankyung.com',path:/^\/article\/\d{8}[A-Za-z0-9]{4,12}$/,maps:['/sitemap/latest-article.xml']},
  ...[['골프이슈','www.golfissue.com'],['골프산업신문','www.golfin.co.kr'],
    ['골프저널','www.golfjournal.co.kr'],['골프다이제스트코리아','www.golfdigest.co.kr'],
    ['골프한국','golfhankook.hankooki.com']].map(([by,host])=>({
      by,host,path:/^\/news\/articleView\.html\?idxno=\d{1,9}$/,maps:['/sitemap.xml']
    }))
];
const association='https://www.kgba.co.kr/02sub03';
const release='https://www.kgba.co.kr/bbs/board.php?bo_table=02sub03&wr_id=';
const feeds=media.flatMap(m=>m.maps.map(p=>({m,url:'https://'+m.host+p})));
const belongs=(url,m)=>url.startsWith('https://'+m.host+'/')&&m.path.test(url.slice(8+m.host.length));
export function isPressURL(url){
  return typeof url==='string'&&(media.some(m=>belongs(url,m))||
    (url.startsWith(release)&&/^\d{1,8}$/.test(url.slice(release.length))));
}
async function read(url){
  if(!feeds.some(x=>x.url===url)&&!isPressURL(url)&&url!==association)throw Error('허용하지 않은 주소');
  const r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(10000)});
  if(!r.ok||!/(?:xml|text\/html)/i.test(r.headers.get('content-type')||''))throw Error('형식 오류');
  const parts=[];let size=0;
  for await(const part of r.body){
    if((size+=part.byteLength)>1500000)throw Error('크기 초과');
    parts.push(part);
  }
  // 일부 매체는 UTF-8 바깥 인코딩의 광고 주석을 포함한다. 목록과 기사 본문은 엄격히 검사한다.
  return new TextDecoder('utf-8',{fatal:!isPressURL(url)}).decode(Buffer.concat(parts));
}
const decode=s=>s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/&(?:#0?39|apos);/g,"'").replaceAll('&amp;','&')
  .replaceAll('&quot;','"').replaceAll('&middot;','·').replaceAll('&nbsp;',' ').replace(/\s+/g,' ').trim();
const strip=s=>decode(s.replace(/<(figure|script|style|noscript|iframe|ins)\b[^>]*>[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]*>/g,' '));
const avoid=/파크골프|스크린골프|보이스캐디|캐디백|캐디락|거리측정기|PGA|우승|챔피언십|[가-힣]투어|[대경]회 개최|세미나|콘퍼런스|프로모션|광고|이벤트|체험단|특가|선착순|브랜드|기부|수상|협찬|기획전|컨설팅|교육생 모집|칼럼|사설|용품|일본|베트남|태국|미국|중국|싱가포르|해외/i;
const sensitive=/사망|숨져|폭행|성추행|성폭력|갑질|학대|성희롱|중태|혐의|의혹|고소|송치|기소|재판|판결|사고|소송|체포|구속|수사|범죄|불륜|분쟁|해고|파업|실명|사기|소득세|입법|법안|추정제/;
const themes=[
  ['캐디피 변화',/캐디\s*(?:피|료|요금)/,99],
  ['셀프 라운드·캐디 선택제',/노캐디|셀프\s*(?:플레이|라운드)|캐디\s*선택/,96],
  ['골프장 휴장·영업 일정',/휴[·ㆍ]?개장|휴장|정상 영업|임시 개장|운영 중단|재개장|축소 운영/,92],
  ['캐디 근무 여건',/캐디.{0,12}(?:고용|휴식|쉼터|배치|근무|교대|출근|휴무|보호|복지|교육|처우|휴게|인력|수입|노동|보험|안전)|(?:고용|보호|휴게|안전).{0,12}캐디/,97],
  ['골프장 이용 수요',/이용객|내장객|예약률|예약 건수|이용률|방문객/,78],
  ['그린피·카트비',/그린피|카트비|카트료/,74],
  ['코스와 근무 환경',/카트 운행|폭염|한파|폭설|코스 정비|티오프|야간 운영|야간 개장|(?:영업|운영)\s*시간/,82],
  ['골프장 이용 조건',/표준약관|이용약관|예약\s*취소|위약금|결제\s*수단|우천\s*정산/,84],
  ['캐디 근무 실태',/캐디.{0,20}(?:직업\s*만족|실태\s*조사|소득\s*증빙|근무\s*만족)/,98],
  ['코스 이동',/1인승\s*(?:골프카|카트)|카트\s*(?:운행|진입)/,83]
];
const relevant=s=>/경기보조원|골프장|캐디|그린피|카트비|카트료|골프카(?!드)|[가-힣]CC|컨트리클럽|셀프 라운드/i.test(s);
// 미분류 캐디 보도는 제목만으로 단정하지 않고 검토함에서 발견할 수 있게 한다.
const fieldTopic=/골프장.{0,18}캐디|캐디.{0,18}골프장|캐디(?:피|료|의|가|들|와|노조|협회)|경기보조원/;
const byline='한국골프장경영협회';
function parseMap(xml,m,now){
  const out=[];
  for(const [,item] of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)){
    const field=key=>decode(item.match(new RegExp('<'+key+'>([\\s\\S]*?)</'+key+'>'))?.[1]||'');
    const title=field('news:title'),url=field('loc').replace(/^http:\/\//,'https://'),at=Date.parse(field('news:publication_date'));
    if(!belongs(url,m)||!Number.isFinite(at)||at>now||at<now-30*864e5||!relevant(title)||avoid.test(title))continue;
    const theme=themes.find(([,re])=>re.test(title));
    if(!theme&&!sensitive.test(title)&&!fieldTopic.test(title))continue;
    out.push({title,url,m,date:kstDay(at),theme,at,rank:(theme?.[2]||0)-Math.floor((now-at)/864e5)});
  }
  return out;
}
function articleBody(html,row,edition=false){
  if(/(?:AI|인공지능)\s*(?:학습|활용|이용|수집)[^<\n]{0,42}금지|isAccessibleForFree["']?\s*:\s*["']?false|구독자 전용 기사/i.test(html))return '';
  const canonical=html.match(/<link rel="canonical"[^>]*href="([^"]+)"/i)?.[1]?.replace(/^http:/,'https:');
  const date=Date.parse(html.match(/property="article:published_time"\s+content="([^"]+)"/i)?.[1]);
  const title=decode(html.match(/property="og:title"\s+content="([^"]+)"/i)?.[1]||'');
  if(row.url!==canonical||!Number.isFinite(date)||kstDay(date)!==row.date)return '';
  if(storyKey(title.split(' - '+row.m.by)[0])!==storyKey(row.title))return '';
  const body=html.split(/itemprop="articleBody"[^>]*>/i)[1]?.split(/<\/article>|<div class="(?:related|article-bottom|article-extra-contents|vbtm\b|tag-area)|<p class="copyright"|<!--\s*관련기사/i)[0];
  if(!body||body.includes('\uFFFD')||title.includes('\uFFFD'))return '';
  if(edition){
    const copy=strip(body).split(/저작권자|무단\s*전재|다른기사 보기|ⓒ/)[0];
    return copy.length>=125?copy.slice(0,6500):'';
  }
  const text=strip(body).slice(0,2200);
  return text.length>=110&&relevant(text)&&row.theme[1].test(text)?{text,markup:body}:null;
}
// Only a previously verified publisher, date and original headline may be reopened.
export async function editionText(src,get=read){
  const m=media.find(site=>site.by===src.by&&belongs(src.u,site));
  if(!m)throw Error('매체 불일치');
  const text=articleBody(await get(src.u),{url:src.u,title:src.t,date:src.date,m},true);
  if(!text)throw Error('원문 재확인 필요');
  return text;
}
// 기사는 사건의 단서를 찾는 데 사용한다. 언론사 문장 대신 폐쇄형 분류와 상호 일치한 집계만 작성기에 보낸다.
// 제도 설명 속 가정과 개별 분쟁 보도는 따로 다룬다. 제목과 본문 모두에 근거가 있어야 한다.
const outlook=t=>/근로자추정제/.test(t)&&/캐디선택제|셀프플레이|노캐디|셀프라운드/.test(t);
function reviewText(text,forecast){
  if(!forecast)return text;
  return text.replace(/\s+/g,'').replace(/근로자추정제는분쟁(?:이발생했을때|발생시)/g,'')
    .replace(/사업주가(?:이를)?반박하지못하면/g,'').replace(/단순하지않다/g,'').replace(/근로자추정제/g,'');
}
function facts(text,row,forecast){
  const flat=text.replace(/\s+/g,''),headline=row.title.replace(/\s+/g,'');
  const caution=reviewText(flat,forecast)+' '+reviewText(headline,forecast);
  if(/사실무근|반박|철회|취소|하지않|논란|유보|정정보도|오보|무산|확정되지|계획없|검토안|백지화|없던일|보류/.test(caution.replace(/예약취소(?=기준|규정|위약금|수수료|절차)/g,'')))return null;
  if(forecast){
    const shared=['캐디선택제','셀프플레이','노캐디','셀프라운드'].filter(t=>headline.includes(t)&&flat.includes(t));
    if(!shared.length)return null;
    return {signals:['근로자 추정제 도입 가정',...shared],plan:true,topic:'캐디 배치 전망'};
  }
  const winter=row.theme===themes[2]&&/겨울|동계|혹한기/.test(flat)&&flat.includes(byline)&&flat.includes('회원사');
  if(winter){
    const open=flat.match(/(\d{1,4})개골프장.{0,10}휴장없이|휴장없이.{0,25}?(\d{1,4})(?:곳|개소|개골프장)/);
    const long=flat.match(/(\d{1,4})개골프장.{0,8}(?:1개월|한달)이상|(?:1개월|한달)이상.{0,22}?(\d{1,4})(?:곳|개소|개골프장)/);
    if(!open||!long)return null;
    const season=flat.match(/(20\d\d)년?[~∼-](20\d\d)년/);
    if(!season||+season[2]!==+season[1]+1)return null;
    return {winter:true,year:season[1],open:open[1]||open[2],long:long[1]||long[2],weather:/날씨|기상|폭설/.test(flat)&&/변경|유동|탄력/.test(flat)};
  }
  const indicators=[
    ['캐디 직업 만족도',/캐디.{0,25}(?:직업|근무)만족/],['소득 증빙',/캐디.{0,30}소득증빙/],
    ['1인승 골프카',/1인승(?:골프카|카트)/],['카트 진입',/카트진입/],
    ['캐디피 결제 수단',/캐디(?:피|료|요금)[^.!?]{0,30}(?:카드|간편결제|결제수단|현금결제|카드결제)|(?:카드결제|간편결제|결제수단)[^.!?]{0,20}캐디(?:피|료)/],
    ['골프장 이용약관',/(?:표준|이용)약관/],
    ['예약 취소 기준',/예약취소|위약금/],['우천 정산',/우천.{0,8}정산/],
    ['캐디 근무 일정',/캐디.{0,10}(?:근무일|근무표|교대|출근|휴무)/],
    ['캐디 복지',/캐디.{0,10}(?:복지|휴식|처우|휴게)/],
    ['골프장 운영 시간',/영업시간|운영시간|야간개장/],
    ['요금 인상',/(?:캐디피|캐디료|캐디요금|그린피|카트비|카트료)[^.!?]{0,12}인상/],
    ['요금 인하',/(?:캐디피|캐디료|캐디요금|그린피|카트비|카트료)[^.!?]{0,12}인하/],
    ['선택제 또는 셀프 라운드 도입',/(?:선택제|노캐디|셀프라운드).{0,15}도입/],
    ['이용 수요 감소',/(?:이용객|내장객|예약률|이용률).{0,20}(?:줄어|줄었|감소|하락)/],
    ['이용 수요 증가',/(?:이용객|내장객|예약률|이용률).{0,20}(?:늘어|늘었|증가|상승)/],
    ['휴장 일정',/(?:골프장|동계|겨울|임시).{0,8}휴장/],['축소 운영',/축소운영/],['정상 영업',/정상영업/],
    ['캐디 처우 개선',/캐디.{0,8}처우개선/],['캐디 근무 여건',/캐디.{0,8}근무(?:환경|여건|시간)/],
    ['캐디 안전 대책',/캐디.{0,8}(?:안전|보호)(?:수칙|대책|조치|장비)/],['캐디 인력 수급',/캐디.{0,8}(?:인력|수급|부족)/],
    ['폭염 대응',/폭염.{0,8}(?:대책|조치|대응|휴식)/],['티오프 시간',/티오프시간/],['재개장',/재개장/],['야간 운영',/야간(?:운영|개장)/],
    ['캐디 휴게 공간',/캐디.{0,8}(?:휴게실|쉼터|휴게시설)/],
    ['캐디 교육',/캐디.{0,8}(?:안전|직무)?교육/],['캐디 배치',/캐디.{0,6}배치/],
    ['코스 정비',/코스정비/],['카트 운행',/카트운행/],['영업 중단',/영업중단/]
  ];
  const signals=indicators.filter(([,r])=>r.test(flat)&&r.test(headline)).map(([label])=>label);
  const cards=/(?:신용)?카드.{0,8}간편결제|간편결제.{0,8}카드/;
  if(signals.includes('캐디피 결제 수단')&&cards.test(headline)&&cards.test(flat))signals.push('카드·간편결제');
  if(!signals.length||
    (signals.includes('요금 인상')&&signals.includes('요금 인하'))||
    (signals.includes('이용 수요 감소')&&signals.includes('이용 수요 증가')))return null;
  return {signals,plan:/예정|검토|전망|추정|계획|협의|논의|추진/.test(flat),
    topic:signals.includes('캐디피 결제 수단')?'캐디피 결제 수단':
      signals.includes('캐디 직업 만족도')||signals.includes('소득 증빙')?'캐디 근무 실태':undefined};
}
async function confirmWinter(f,row,get,idle){
  const index=await get(association);
  for(const m of index.matchAll(/href="https:\/\/www\.kgba\.co\.kr\/bbs\/board\.php\?bo_table=02sub03&amp;wr_id=(\d{1,8})">\s*([^<>]+)<\/a>\s*<span class="date">(\d{4}-\d\d-\d\d)<\/span>/g)){
    if(!/동계/.test(m[2])||!m[2].includes(f.year)||Math.abs(Date.parse(m[3])-Date.parse(row.date))>15*864e5)continue;
    if(!idle())throw Error('판독 중');
    const u=release+m[1],page=await get(u);
    const content=strip((page.split('id="bo_v_con">')[1]||'').split('</section>')[0]).slice(0,650);
    const ref=facts(content,row);
    if(!ref?.winter||ref.year!==f.year||ref.open!==f.open||ref.long!==f.long)return null;
    return {src:{by:byline,t:'회원사 동계 운영 조사 원자료',date:m[3],u},weather:ref.weather&&f.weather};
  }
  return null;
}
export async function collectPress({now=Date.now(),seen=[],get=read,idle=()=>true}={}){
  const stats={lists:0,failed:0,found:0,duplicates:0,rejected:0,read:0,manual:[],grouped:0};
  const pool=new Map(),skip=new Set(seen);
  for(const {m,url} of feeds){
    if(!idle())throw Error('판독 중');
    try{
      const xml=await get(url);
      if(!xml.includes('<news:title>'))throw Error('목록 변경');
      stats.lists++;
      for(const row of parseMap(xml,m,now))pool.set(row.url,row);
    }catch{stats.failed++;}
  }
  stats.found=pool.size;
  const manual=(r,reason)=>{if(stats.manual.length<6)stats.manual.push({by:r.m.by,u:r.url,date:r.date,reason});};
  let article=null,first=null;
  for(const row of [...pool.values()].sort((a,b)=>b.rank-a.rank||b.at-a.at)){
    if(!idle())throw Error('판독 중');
    if(skip.has(row.url)||skip.has(storyKey(row.title))){stats.duplicates++;continue;}
    const headline=row.title.replace(/\s+/g,'');
    const forecast=outlook(headline)&&/도입하면|도입시|전망|가능성|영향|늘어날까|증가할까/.test(headline);
    if(sensitive.test(reviewText(row.title,forecast))){manual(row,'사건·제도 관련 직접 검토');continue;}
    if(!row.theme){manual(row,'새로운 캐디 관련 주제');continue;}
    if(article&&(row.theme!==first.theme||row.m===first.m||article.refs.length>=4||
      Math.abs(row.at-first.at)>7*864e5||(!article.winter&&storyKey(row.title)!==article.key)))continue;
    if(stats.read>=8)continue;
    stats.read++;
    try{
      const parsed=articleBody(await get(row.url),row),body=parsed?.text;
      if(!body){stats.rejected++;continue;}
      if((forecast&&!outlook(body.replace(/\s+/g,'')))||sensitive.test(reviewText(body,forecast))){manual(row,'본문에 사건·제도 언급');continue;}
      const f=facts(body,row,forecast);
      if(!f){manual(row,'구체적인 사실 확인 필요');continue;}
      const key=f.winter?'kgba-winter-'+f.year+'-'+f.open+'-'+f.long:storyKey(row.title);
      const topic=f.topic||row.theme[0];
      const hash=fingerprint(body),src={t:topic+' 관련 보도',by:row.m.by,date:row.date,u:row.url};
      if(skip.has(key)||skip.has(hash)){stats.duplicates++;continue;}
      if(article){
        // 같은 제목만으로 독립된 취재 또는 동일한 사건이라고 판단하지 않는다.
        if(f.winter&&article.winter&&article.key!==key){
          manual(row,'다른 동계 조사 수치 확인 필요');continue;
        }
        if(article.key===key&&(f.winter||article.hash===hash)&&!article.refs.some(r=>r.by===src.by)){
          article.refs.push(src);stats.grouped++;
        }
        continue;
      }
      let text,refs=[];
      if(f.winter){
        if(!idle())throw Error('판독 중');
        const ref=await confirmWinter(f,row,get,idle);
        if(!ref){manual(row,'협회 원자료와 조사 수치 대조 필요');continue;}
        refs.push(ref.src);
        text=byline+'의 '+f.year+'~'+(+f.year+1)+'년 동계 회원사 조사. 휴장 없이 운영할 계획인 골프장은 '+f.open+'곳, 한 달 이상 휴장 계획은 '+f.long+'곳. '+(ref.weather?'기상에 따라 일정이 바뀔 수 있음. ':'')+'같은 조사에 대한 보도와 발표 자료이므로 근거는 한 건. 개별 골프장 근무와는 별개.';
      }else{
        text='보도 주제는 '+topic+'. 기사 제목과 본문 양쪽에서 확인한 논점은 '+f.signals.join(', ')+'. '+(f.plan?'계획·전망 단계가 섞여 있어 시행을 단정할 수 없음. ':'')+'한 매체의 보도에 한정. 지역·업장·적용 시점·금액·원인·실행 여부 미확인. 현장에 확인할 질문으로만 해설.';
      }
      first=row;
      // 두 출처 필드에 공통으로 있는 분류만 전달한다. 원문 문장이나 모델 생성 값은 넣지 않는다.
      article={kind:'press',src,refs,photo:findPhoto(parsed.markup,src),text,key,hash,winter:!!f.winter,rank:row.rank,originalTitle:row.title,
        signals:f.signals||[]};
    }catch{stats.failed++;}
  }
  if(article&&!article.winter&&stats.grouped)
    article.text=article.text.replace('한 매체의 보도에 한정.', '동일 내용의 보도이므로 근거는 한 건.');
  return {article,stats};
}
