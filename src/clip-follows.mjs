// Private app-only follows and likes. No YouTube account operations.
export function clipFollows(database){
  let sql;
  function statements(){
    if(sql)return sql;
    const db=database();
    db.exec(`CREATE TABLE IF NOT EXISTS clip_follows(
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      channel TEXT NOT NULL, followed_at INTEGER NOT NULL, PRIMARY KEY(user_id,channel)
    );
    CREATE TABLE IF NOT EXISTS clip_likes(
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      video TEXT NOT NULL, liked_at INTEGER NOT NULL, PRIMARY KEY(user_id,video)
    )`);
    return sql={
      liked:db.prepare('SELECT video FROM clip_likes WHERE user_id=? ORDER BY liked_at DESC,rowid DESC'),
      like:db.prepare('INSERT OR IGNORE INTO clip_likes(user_id,video,liked_at) VALUES(?,?,?)'),
      unlike:db.prepare('DELETE FROM clip_likes WHERE user_id=? AND video=?'),
      all:db.prepare('SELECT channel FROM clip_follows WHERE user_id=? ORDER BY followed_at DESC,channel'),
      add:db.prepare('INSERT OR IGNORE INTO clip_follows(user_id,channel,followed_at) VALUES(?,?,?)'),
      remove:db.prepare('DELETE FROM clip_follows WHERE user_id=? AND channel=?')
    };
  }
  const member=user=>Number.isSafeInteger(user?.id)&&user.id>0&&user.status==='active'&&['member','admin'].includes(user.role);
  function list(user){
    if(!member(user))return null;
    return statements().all.all(user.id).map(row=>row.channel);
  }
  function listLikes(user){
    if(!member(user))return null;
    return statements().liked.all(user.id).map(row=>row.video);
  }
  function register(app,auth,catalog){
    const post=(path,handler)=>app.post('/api/news/clip-'+path,auth,(req,res)=>{
      res.set('Cache-Control','private, no-store');
      if(!member(req.user)||!req.is('application/json')||req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin')
        return res.sendStatus(403);
      return handler(req,res);
    });
    post('like',(req,res)=>{
      const {id,like}=req.body||{};
      if(typeof id!=='string'||!/^[-\w]{11}$/.test(id)||typeof like!=='boolean')return res.sendStatus(400);
      try{
        if(like){
          if(!catalog().some(v=>v.id===id))return res.sendStatus(404);
          statements().like.run(req.user.id,id,Date.now());
        }else statements().unlike.run(req.user.id,id);
        return res.json({ok:true,likes:listLikes(req.user)});
      }catch{return res.status(503).json({ok:false});}
    });
    post('follow',(req,res)=>{
      const {channel,follow}=req.body||{};
      if(typeof channel!=='string'||!/^UC[\w-]{22}$/.test(channel)||typeof follow!=='boolean')return res.sendStatus(400);
      try{
        if(follow){
          if(!catalog().some(v=>v.channel===channel))return res.sendStatus(404);
          statements().add.run(req.user.id,channel,Date.now());
        }else statements().remove.run(req.user.id,channel);
        return res.json({ok:true,following:list(req.user)});
      }catch{return res.status(503).json({ok:false});}
    });
  }
  return {list,listLikes,register};
}
