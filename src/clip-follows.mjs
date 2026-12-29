// App-only follows. No Google authorization, subscription or watch history endpoints.
export function clipFollows(database){
  let sql;
  function statements(){
    if(sql)return sql;
    const db=database();
    db.exec(`CREATE TABLE IF NOT EXISTS clip_follows(
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      channel TEXT NOT NULL, followed_at INTEGER NOT NULL, PRIMARY KEY(user_id,channel)
    )`);
    return sql={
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
  function register(app,auth,catalog){
    app.post('/api/news/clip-follow',auth,(req,res)=>{
      res.set('Cache-Control','private, no-store');
      if(!member(req.user)||!req.is('application/json')||req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin')
        return res.sendStatus(403);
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
  return {list,register};
}
