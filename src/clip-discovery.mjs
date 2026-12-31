// Discovery uses only public YouTube metadata. Keep raw search results and bios in memory.
const terms=['캐디 브이로그','신입캐디','캐디일상','캐디 출근','캐디 교육생','캐디의 하루','캐디로그','현직 캐디','캐디 퇴근','캐디 일기','캐디 실무','투어캐디 일상'];
const day=86400000,archiveAge=3*365*day;
const offTopic=/노\s*캐디|보이스\s*캐디|캐디\s*(?:백(?!대기)|빽|락|톡|용품|모집|채용|취업|수입|월급|피)|셀프\s*라운|골프\s*여행|해외\s*골프|태국|파타야|베트남|필리핀|치앙마이|여행사|교육원|컨설팅|취업|학원|아카데미|구인|구직|모집|채용|고수익|연봉|월급|쇼핑|판매|할인|협찬|광고|제휴|공구|상품|구매|상담|문의|오픈채팅|추천인|프로모션|#ad\b|재업|뉴스|법무법인|(?:강아지|고양이)\s*인터뷰|ai\s*(?:그림|영상|동물)|뮤비|주제가|노래|카지노|도박|코인|대출|앱|어플|플랫폼|다운로드|가계부|플레이스토어|사용법|바로\s*확인|사용\s*방법|일상툰|웹툰|출근\s*확인|설치하기|자동\s*계산|홈페이지/i;
const fieldWork=/일상|브이로그|vlog|캐디로그|일기|출근|퇴근|출퇴근|하루|일과|직업|근무|일하|일한|일했|업무|현직|전직|신입|초보|교육|실습|연수|실무|백대기|카트|경기\s*진행|연차|년\s*차|경력|적응기|도전기|골프장\s*생활|티업\s*준비|캐디\s*(?:생활|일(?:\s|$)|도전|시절|의\s*(?:현실|휴일|휴무|하루|일상|경험|직업|새벽|이야기|루틴|실무|주업무|라운드))|캐디로\s*(?:사는|살아|일하는)/i;
const norm=t=>String(t||'').normalize('NFKC').replace(/\s+/gu,' ').trim();
const subject=t=>norm(t).split('#')[0].trim();
const caddie=t=>/캐디|경기\s*보조원/.test(t)&&!offTopic.test(t);
const key=t=>subject(t).toLowerCase().replace(/[^\p{L}\d]/gu,'');
export const channelId=id=>typeof id==='string'&&/^UC[\w-]{22}$/.test(id);
export function discovered(state){
  const ids=state.discovery?.channels;
  return Array.isArray(ids)?[...new Set(ids.filter(channelId))]:[];
}
function workTitle(title){
  const t=subject(title);
  if(t.length<5||!caddie(t)||offTopic.test(norm(title))||/엔터테인먼트|인력\s*알선|양성\s*센터|양성\s*과정|입소\s*안내/.test(norm(title)))return false;
  return fieldWork.test(t)||/캐디(?:의|가)\s*(?:알려|들려|보는|말하는|겪은|일하는|주업무|실전|그린|거리|필드|샷|아이언|드라이버|라운딩|퍼팅)/.test(t);
}
function profileMatches(bio){
  // Personal creators often append a contact line unrelated to the subject of their channel.
  return bio.split(/[.!?\n]/).map(norm).some(line=>caddie(line)&&(fieldWork.test(line)||
    /현장|실제\s*캐디|캐디\s*(?:\d+\s*년|이야기|스토리)|캐디(?:를)?\s*하고|캐디의\s*이중생활/.test(line)));
}

// Each run looks at a few new creators and rotates through previously admitted feeds.
// A single search hit alone is never evidence of authorship.
export async function findCreators({api,now,state,configured,cycle,feed,video,parts}){
  const enrolled=discovered(state),known=new Set([...configured,...enrolled]);
  const index=cycle%terms.length;
  const order=(cycle+Math.floor(cycle/terms.length))%2?'relevance':'date';
  const result=await api('search',{part:'snippet',q:terms[index],type:'video',regionCode:'KR',
    relevanceLanguage:'ko',maxResults:50,order,safeSearch:'strict',videoEmbeddable:'true',
    publishedAfter:new Date(now-(order==='date'?90*day:archiveAge)).toISOString(),fields:'items(snippet(channelId,title))'});
  const ids=[...new Set((result.items||[]).map(x=>x.snippet).filter(x=>channelId(x?.channelId)&&
    !known.has(x.channelId)&&workTitle(x.title)).map(x=>x.channelId))];
  const offset=(state.discovery?.offset||0)%Math.max(enrolled.length,1);
  const follow=enrolled.concat(enrolled).slice(offset,offset+Math.min(enrolled.length,20));
  // Rotate the cut when a broad query yields the same large set of candidates.
  const skip=ids.length?Math.floor(cycle/terms.length)*10%ids.length:0;
  const targets=follow.concat(ids.slice(skip).concat(ids.slice(0,skip)).slice(0,50-follow.length));
  const candidates=[];
  if(targets.length){
    const profiles=await api('channels',{part:'snippet,statistics',id:targets.join(','),maxResults:50,
      fields:'items(id,snippet(title,description),statistics(subscriberCount,hiddenSubscriberCount))'});
    for(const c of profiles.items||[]){
      if(!targets.includes(c.id)||!c.snippet?.title||offTopic.test(norm(c.snippet.title)))continue;
      const bio=c.snippet.description||'';
      if(/모집|구인|채용|교육원|쇼핑몰|직업소개|취업알선|인력파견|도박|카지노|가계부|다운로드|플레이스토어|플랫폼|어플|앱(?:스토어|\s|$)/.test(norm(bio)))continue;
      candidates.push({id:c.id,existing:follow.includes(c.id),profile:profileMatches(bio),
        small:c.statistics?.hiddenSubscriberCount!==true&&Number(c.statistics?.subscriberCount)<1000});
    }
  }
  candidates.sort((a,b)=>Number(b.existing)-Number(a.existing)||Number(b.profile)-Number(a.profile)||Number(b.small)-Number(a.small));
  const selected=candidates.slice(0,candidates.filter(c=>c.existing).length+10);
  const entries=new Map(),seen=new Set(state.posts.map(v=>v.id).concat(state.deleted));
  let reached=0;
  for(const c of selected){
    const rows=await feed(c.id);
    if(!rows)continue;
    reached++;
    const eligible=rows.filter(v=>v.channel===c.id&&v.published>=now-archiveAge&&workTitle(v.title)&&!state.deleted.includes(v.id));
    for(const v of eligible.filter(v=>!seen.has(v.id)).slice(0,4))entries.set(v.id,v);
  }
  if(selected.length&&!reached)throw Error('채널 피드 확인 보류');
  const checks=[...entries.keys()],groups=new Map();
  for(let i=0;i<checks.length;i+=50){
    const batch=checks.slice(i,i+50);
    const details=await api('videos',{...parts,id:batch.join(',')});
    for(const item of details.items||[]){
      if(!batch.includes(item.id))continue;
      const entry=entries.get(item.id);
      if(!workTitle(item.snippet?.title)||norm(item.snippet.title)!==norm(entry.title))continue;
      const p=video(item,entry.channel,now,new Map([[item.id,entry.short]]));
      if(!p||p.published<now-archiveAge)continue;
      if(!groups.has(p.channel))groups.set(p.channel,new Map());
      groups.get(p.channel).set(key(p.title),p);
    }
  }
  const additions=[],titles=new Set(state.posts.map(p=>key(p.title)));
  for(const c of selected){
    const items=groups.get(c.id);
    if(!items||(!c.existing&&!c.profile&&items.size<2))continue;
    for(const [k,v] of items){
      if(!k||seen.has(v.id)||titles.has(k)||state.deleted.includes(v.key))continue;
      additions.push(v);seen.add(v.id);titles.add(k);
      break;
    }
  }
  return {additions,offset:offset+follow.length,found:ids.length,checked:reached};
}
