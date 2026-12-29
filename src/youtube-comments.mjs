import {randomUUID} from 'node:crypto';
import {loadJSON,saveJSON} from './store.mjs';

// Only video IDs published by this app can start a thread query. Reply IDs
// and Google pagination tokens stay behind short-lived, video-bound cursors.
const pacific=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'});
const counter='youtube-comments-count.json';
const error=code=>({ok:false,code});
export function commentReader({published,key=process.env.YOUTUBE_COMMENTS_KEY,request=fetch,now=Date.now,
  read=()=>loadJSON(counter,{}),write=x=>saveJSON(counter,x),limit=8000}){
  const pages=new Map(),tokens=new Map(),active=new Map(),rates=new Map();
  let exhausted='',retryAt=0;
  function remember(map,max,id,value){
    if(map.size>=max)map.delete(map.keys().next().value);
    map.set(id,value);
  }
  function cursor(query){
    const id=randomUUID();
    remember(tokens,12000,id,{...query,until:now()+3600000});
    return id;
  }
  async function load(q,cacheId,day){
    const {video,parent,page}=q;
    const url=new URL('https://www.googleapis.com/youtube/v3/'+(parent?'comments':'commentThreads'));
    const fields='id,snippet(videoId,parentId,textDisplay,authorDisplayName,authorChannelId,publishedAt)';
    url.searchParams.set('part','snippet');
    url.searchParams.set('fields','nextPageToken,items('+(parent?fields:'snippet(totalReplyCount,topLevelComment('+fields+'))')+')');
    url.searchParams.set('textFormat','plainText');
    url.searchParams.set('maxResults','20');
    if(page)url.searchParams.set('pageToken',page);
    if(parent)url.searchParams.set('parentId',parent);
    else{url.searchParams.set('videoId',video);url.searchParams.set('order','relevance');}
    const res=await request(url,{headers:{'X-Goog-Api-Key':key},redirect:'error',signal:AbortSignal.timeout(7500)});
    const data=await res.json();
    let result;
    if(!res.ok){
      const reason=data?.error?.errors?.[0]?.reason;
      if(['quotaExceeded','dailyLimitExceeded'].includes(reason)){exhausted=day;return error('quota');}
      if(reason==='commentsDisabled')result=error('disabled');
      else if(res.status===404)result=error('missing');
      else if(res.status===400&&page)return error('expired');
      else{retryAt=now()+30000;return error('busy');}
    }else{
      const items=[];
      for(const item of data.items||[]){
        const c=parent?item:item.snippet?.topLevelComment,s=c?.snippet;
        if(!s||!c.id||s.videoId&&s.videoId!==video||parent&&s.parentId!==parent)continue;
        const count=parent?0:Number(item.snippet.totalReplyCount)||0;
        items.push({id:c.id,author:s.authorDisplayName||'YouTube',channel:s.authorChannelId?.value||'',
          text:s.textDisplay,date:s.publishedAt,count,replies:count?cursor({video,parent:c.id}):''});
      }
      result={ok:true,items,next:data.nextPageToken?cursor({video,parent,page:data.nextPageToken}):''};
    }
    remember(pages,160,cacheId,{result,until:now()+300000});
    return result;
  }
  return async function comments(video,token,user){
    try{
      if(!key)return error('unavailable');
      if(!/^[\w-]{11}$/.test(video)||!published(video))return error('missing');
      const q=token?tokens.get(token):{video};
      if(!q||q.video!==video||q.until<=now())return error('expired');
      const id=JSON.stringify([video,q.parent,q.page]),cached=pages.get(id);
      if(cached?.until>now())return cached.result;
      if(active.has(id))return active.get(id);
      const day=pacific.format(now());
      if(exhausted===day)return error('quota');
      if(retryAt>now()||active.size>=6)return error('busy');
      let rate=rates.get(user);
      if(!rate||rate.until<=now()){
        rate={n:0,until:now()+60000};remember(rates,2000,user,rate);
      }
      if(++rate.n>30)return error('busy');
      const last=read(),n=last.day===day?last.n:0;
      if(!Number.isInteger(n)||n>=limit)return error('quota');
      write({day,n:n+1});
      const job=load(q,id,day).catch(()=>error('busy')).finally(()=>active.delete(id));
      active.set(id,job);
      return job;
    }catch{return error('busy');}
  };
}
