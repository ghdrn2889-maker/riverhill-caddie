import {createHash,randomBytes} from 'node:crypto';
import {loadJSON,saveJSON} from './store.mjs';

const scope='https://www.googleapis.com/auth/youtube.force-ssl';
const counter='youtube-write-count.json';
const pacific=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles'});
const random=()=>randomBytes(32).toString('base64url');
const digest=s=>createHash('sha256').update(s).digest('base64url');
const error=code=>({ok:false,code});
const fail=code=>{throw Object.assign(new Error('YouTube'),{reason:code});};

// One process, short-lived credentials only. No refresh tokens or OAuth grants in the DB.
export function youtubeWriter({env=process.env,request=fetch,now=Date.now,session,
  membersEnabled=()=>env.YOUTUBE_WRITE_REVIEW==='approved',
  read=()=>loadJSON(counter,{}),write=data=>saveJSON(counter,data),limit=4000}){
  const grants=new Map(),pending=new Map(),recent=new Map(),rates=new Map();
  // Keep YouTube grants separate from the shared login client. Default to admin preview.
  const {YOUTUBE_OAUTH_CLIENT_ID:client_id,YOUTUBE_OAUTH_CLIENT_SECRET:client_secret,GOOGLE_CALLBACK:redirect_uri}=env;
  const enabled=env.YOUTUBE_WRITE!=='0'&&client_id&&client_secret&&redirect_uri?.startsWith('https://');
  const allowed=user=>!!enabled&&(user?.role==='admin'||(user?.role==='member'&&membersEnabled()));
  const key=req=>digest(req._sessionToken+'|'+req.user.id);
  function clear(k){
    grants.delete(k);
    for(const [s,p] of pending)if(p.k===k)pending.delete(s);
  }
  function prune(){
    for(const map of [grants,pending,recent,rates])for(const [k,p] of map)if(p.until<=now())map.delete(k);
  }
  setInterval(prune,60000).unref();
  function spend(units){
    const day=pacific.format(now()),last=read(),n=last.day===day?last.n:0;
    if(!Number.isSafeInteger(n)||n<0||n+units>limit)fail('quota');
    write({day,n:n+units});
  }
  async function call(url,options={},posting=false){
    let res,data;
    try{
      res=await request(url,{...options,redirect:'error',signal:AbortSignal.timeout(10000)});
      data=await res.json();
    }catch{fail(posting?'uncertain':'unavailable');}
    if(res.ok)return data;
    const reason=data?.error?.errors?.[0]?.reason;
    if(posting&&res.status>=500)fail('uncertain');
    if(['quotaExceeded','dailyLimitExceeded'].includes(reason))fail('quota');
    if(reason==='commentsDisabled')fail('disabled');
    if(reason==='youtubeSignupRequired')fail('channel');
    if(res.status===401||reason==='insufficientPermissions')fail('connect');
    if(res.status===429||reason==='rateLimitExceeded')fail('slow');
    if(res.status===404)fail('missing');
    fail(res.status===403?'forbidden':res.status===400?'invalid':'unavailable');
  }
  const connected=g=>({ok:true,channel:g.channel,handle:g.handle,grant:g.grant});
  function start(req,k){
    // A retried connect (or another tab) must not invalidate an active channel.
    const current=grants.get(k);
    if(current?.grant&&current.sub===req.user.google_id)return connected(current);
    let r=rates.get(req.user.id);
    if(!r)rates.set(req.user.id,r={count:0,until:now()+60000});
    if(++r.count>5||pending.size>=300)fail('slow');
    clear(k);
    const state='yt_'+random(),verifier=random(),until=now()+600000;
    const entry={k,sub:req.user.google_id,verifier,until};
    pending.set(state,entry);
    grants.set(k,entry);
    const params=new URLSearchParams({client_id,redirect_uri,response_type:'code',state,
      scope:'openid '+scope,access_type:'online',prompt:'select_account',login_hint:entry.sub,
      code_challenge_method:'S256',code_challenge:digest(verifier)});
    return {ok:true,url:'https://accounts.google.com/o/oauth2/v2/auth?'+params};
  }
  async function callback(req,res){
    res.set({'Cache-Control':'no-store','Referrer-Policy':'no-referrer'});
    const {state,code}=req.query,p=pending.get(state);
    pending.delete(state);
    if(!p||p.until<=now()||grants.get(p.k)!==p)return res.status(400).send('연결 시간이 지났어요. 캐디 클립에서 다시 연결해 주세요.');
    let result;
    try{
      if(!code||typeof code!=='string')fail('cancel');
      // Installed PWAs can return in a separate browser cookie jar. Only the
      // initiating session can use the grant, and the Google sub must match.
      if(req.user&&req.user.google_id!==p.sub)fail('account');
      const tok=await call('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({
        code,client_id,client_secret,redirect_uri,grant_type:'authorization_code',code_verifier:p.verifier})});
      if(!tok.access_token||!tok.scope?.split(' ').includes(scope)||!(tok.expires_in>60))fail('permission');
      const until=now()+Math.min(3600,tok.expires_in)*1000-30000;
      const headers={Authorization:'Bearer '+tok.access_token};
      const me=await call('https://openidconnect.googleapis.com/v1/userinfo',{headers});
      if(me.sub!==p.sub)fail('account');
      spend(1);
      const data=await call('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true&fields=items(id,snippet(title,customUrl))',{headers});
      const ch=data.items?.[0];
      if(!ch?.id||!ch.snippet?.title||data.items.length!==1)fail('channel');
      result={until,headers,sub:p.sub,channel:ch.snippet.title,handle:ch.snippet.customUrl||'',grant:random()};
    }catch(ex){result={until:now()+120000,code:ex.reason||'unavailable'};}
    if(grants.get(p.k)===p&&p.until>now())grants.set(p.k,result);
    return res.redirect(303,'/youtube-connected.html');
  }
  async function publish(req,k,g,catalog,refresh){
    if(!g?.grant||g.grant!==req.body.grant||g.sub!==req.user.google_id)fail('connect');
    const {video,parent='',text,nonce}=req.body;
    if(typeof video!=='string'||!/^[-\w]{11}$/.test(video)||!catalog().includes(video))fail('missing');
    if(typeof text!=='string'||!text.trim()||text.length>10000||typeof parent!=='string'||!/^[-\w.]{0,180}$/.test(parent)||
       typeof nonce!=='string'||!/^[-\w]{20,80}$/.test(nonce))fail('invalid');
    const id=digest(req.user.id+'|'+nonce),same=digest(JSON.stringify([req.user.id,video,parent,text.trim()]));
    if(recent.has(id)||recent.has(same))fail('duplicate');
    if(g.busy||g.next>now())fail('slow');
    const mark={until:now()+90000};
    recent.set(id,mark);recent.set(same,mark);
    g.busy=true;g.next=now()+4000;
    let sent=false;
    try{
      const base='https://www.googleapis.com/youtube/v3/';
      if(parent){
        spend(1);
        // comments.list(id) can omit videoId. Verify the thread and its root together.
        const info=await call(base+'commentThreads?part=snippet&id='+encodeURIComponent(parent)+'&fields=items(id,snippet(videoId,topLevelComment(id),canReply))',{headers:g.headers});
        const row=info.items?.[0],thread=row?.snippet;
        if(row?.id!==parent||thread?.topLevelComment?.id!==parent||thread.videoId!==video)fail('missing');
        if(thread.canReply!==true)fail('forbidden');
      }
      if(grants.get(k)!==g||g.until<=now()||!valid(req))fail('connect');
      if(!catalog().includes(video))fail('missing');
      const textOriginal=text.trim();
      const snippet=parent?{parentId:parent,textOriginal}:{videoId:video,topLevelComment:{snippet:{textOriginal}}};
      spend(50);
      sent=true;
      const result=await call(base+(parent?'comments':'commentThreads')+'?part=snippet&fields=id',{
        method:'POST',headers:{...g.headers,'Content-Type':'application/json'},body:JSON.stringify({snippet})},true);
      if(!result.id)fail('uncertain');
      refresh(video);
      return {ok:true};
    }catch(ex){
      if(!sent||ex.reason&&ex.reason!=='uncertain'){recent.delete(id);recent.delete(same);}
      if(ex.reason==='connect'&&grants.get(k)===g)clear(k);
      if(sent&&!ex.reason)fail('uncertain');
      throw ex;
    }finally{g.busy=false;}
  }
  function valid(req){
    if(!req._sessionToken||!req.user?.google_id||req.user.role==='tester')return false;
    const u=session(req._sessionToken);
    return u?.id===req.user.id&&u.status==='active'&&u.google_id===req.user.google_id&&allowed(u);
  }
  function register(app,auth,catalog,refresh){
    app.post('/api/news/youtube/:action',auth,async(req,res)=>{
      res.set('Cache-Control','private, no-store');
      try{
        if(!allowed(req.user))return res.status(403).json(error('review'));
        if(!req.is('application/json')||!req.body||req.headers.origin!==new URL(redirect_uri).origin)return res.status(403).json(error('forbidden'));
        if(!valid(req))return res.status(403).json(error('login'));
        prune();
        const k=key(req),g=grants.get(k);
        switch(req.params.action){
          case 'connect':return res.json(start(req,k));
          case 'release':clear(k);return res.json({ok:true});
          case 'status':
            if(g?.grant)return res.json(g.sub===req.user.google_id?connected(g):error('account'));
            if(g?.code)return res.json({...error(g.code),authorizationFailed:true});
            return res.json(error(g?'pending':'connect'));
          case 'publish':return res.json(await publish(req,k,g,catalog,refresh));
          default:return res.sendStatus(404);
        }
      }catch(ex){return res.json(error(ex.reason||'unavailable'));}
    });
  }
  return {allowed,callback,register,logout(req){if(req.user&&req._sessionToken)clear(key(req));}};
}
