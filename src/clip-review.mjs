import {randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {loadJSON,saveJSON} from './store.mjs';

const file='youtube-member-review.json';
const projectClient='504619057018-41vvq2kr0mrro6d26l71g7g1b15bb3vv.apps.googleusercontent.com';
const origin='https://riverhill.solar-lend.com';
const pagePath=fileURLToPath(new URL('./clip-review.html',import.meta.url));

// A message or a link never constitutes approval. Decisions are tied to this OAuth client.
export function clipReview({session,env=process.env,now=Date.now,
  read=()=>loadJSON(file,null),write=value=>saveJSON(file,value)}){
  const attempts=new Map();
  const configured=()=>env.YOUTUBE_OAUTH_CLIENT_ID===projectClient&&!!env.YOUTUBE_OAUTH_CLIENT_SECRET&&
    env.GOOGLE_CALLBACK===origin+'/api/auth/google/callback'&&env.YOUTUBE_WRITE!=='0'&&!env.YOUTUBE_WRITE_REVIEW;
  function state(){
    const data=read();
    return {enabled:configured()&&data?.client===projectClient&&data?.decision==='approved',
      revision:data?.revision||null};
  }
  function owner(req){
    if(!req._sessionToken||req.user?.id!==1||req.user.role!=='admin'||req.user.status!=='active')return false;
    const u=session(req._sessionToken);
    return u?.id===1&&u.role==='admin'&&u.status==='active'&&!!u.google_id&&u.google_id===req.user.google_id;
  }
  function page(req,res){
    res.set({'Cache-Control':'private, no-store','X-Frame-Options':'DENY','Referrer-Policy':'same-origin',
      'X-Robots-Tag':'noindex, nofollow','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; connect-src 'self'; script-src 'self'; style-src 'unsafe-inline'; img-src 'self'"});
    return res.sendFile(pagePath,{cacheControl:false});
  }
  function status(req,res){
    res.set('Cache-Control','private, no-store');
    if(!owner(req))return res.sendStatus(403);
    if(!configured())return res.sendStatus(503);
    const current=state(), token=randomUUID();
    for(const [key,t] of attempts)if(t.expires<=now())attempts.delete(key);
    if(attempts.size>=32)attempts.delete(attempts.keys().next().value);
    attempts.set(token,{...current,session:req._sessionToken,expires:now()+600000});
    return res.json({enabled:current.enabled,token});
  }
  function change(req,res){
    res.set('Cache-Control','private, no-store');
    if(!owner(req)||req.headers.origin!==origin||!req.is('application/json'))return res.sendStatus(403);
    if(!configured())return res.sendStatus(503);
    const ticket=attempts.get(req.body?.token);
    if(!ticket||ticket.session!==req._sessionToken||ticket.expires<=now())return res.sendStatus(409);
    attempts.delete(req.body.token);
    const current=state();
    if(current.revision!==ticket.revision||current.enabled!==ticket.enabled)return res.sendStatus(409);
    const decision=current.enabled?'closed':'approved';
    if(req.body.decision!==decision||(!current.enabled&&req.body.confirmedScope!=='youtube.force-ssl'))return res.sendStatus(400);
    try{
      write({client:projectClient,decision,revision:randomUUID(),at:now(),actor:req.user.id});
    }catch{return res.sendStatus(503);}
    return res.json({enabled:decision==='approved'});
  }
  return {page,status,change,enabled:()=>state().enabled};
}
