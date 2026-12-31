import fs from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const dir=fs.mkdtempSync(join(tmpdir(),'caddie-photo-'));
try{
  fs.mkdirSync(join(dir,'src'));
  for(const f of ['news','news-photo','news-local','video-briefs','clip-discovery','youtube-comments','news-desk','news-brief','news-stock','news-source','news-press','news-writer','store','env','caddie-facts'])
    fs.copyFileSync(new URL('../src/'+f+'.mjs',import.meta.url),join(dir,'src',f+'.mjs'));
  const load=f=>import(pathToFileURL(join(dir,'src',f+'.mjs')));
  const {findPhoto,capturePhoto}=await load('news-photo');
  const {registerNews}=await load('news');
  const {saveJSON,loadJSON}=await load('store');
  const src={u:'https://www.g-enews.com/article/Sports/2026/12/2026121700000_1',by:'테스트',t:'시험용'};
  const image='https://nimage.g-enews.com/phpwas/restmb_allidxmake.php?idx=5&simg=202612171234.jpg';
  const tag='<img alt="모의 골프장. 사진=예시" src="'+image.replace('&','&amp;')+'">';
  const photo=findPhoto('<script>'+tag+'</script><img src="/logo">'+tag,src);
  assert.deepEqual(photo,{url:image,caption:'모의 골프장',credit:'예시'});
  assert.equal(findPhoto(tag.replace('nimage.g-enews.com','other.example'),src),null);
  assert.equal(findPhoto(tag,{u:'https://www.hankyung.com/article/202612170001A'}),null);
  for(const [article,u] of [['https://www.hankyung.com/article/202612170001A','https://img.hankyung.com/photo/202612/01.123456.1.png'],['https://www.golfissue.com/news/articleView.html?idxno=123','https://cdn.golfissue.com/news/photo/202612/123_456_789.jpg']])
    assert.equal(findPhoto('<img src="'+u+'">',{u:article}).url,u);
  const article={src,photo};
  const response=b=>new Response(b,{headers:{'Content-Type':'image/jpeg'}});
  assert.equal(await capturePhoto(article,async()=>response('not a picture')),null);
  assert.equal(await capturePhoto(article,async()=>response(Buffer.alloc(1500001))),null);
  const bytes=Buffer.alloc(1400);bytes.write('ffd8ff',0,'hex');
  const pic=await capturePhoto(article,async(u,o)=>{assert.equal(u,image);assert.equal(o.redirect,'error');return response(bytes)});
  const path=join(dir,'data','news-photos',pic.key);
  const draft={id:'photo-test',photo:pic,title:'사진 테스트',topic:'업계 소식',short:'테스트',body:[{h:'내용',p:['설명']}],link:'간접 영향',src:[src]};
  saveJSON('news-drafts.json',[draft]);
  const routes={},auth=()=>{},reg=(url,gate,fn)=>{routes[url]=fn;if(url.includes(':key'))assert.equal(gate,auth)};
  registerNews({post:reg,get:reg},{requireAuth:auth,requireAdmin:()=>{},idle:()=>true,schedule:false});
  function call(role,key=pic.key){
    const res={set(){return this},type(){return this},send(b){return b},status(code){this.code=code;return this},end(){return this.code}};
    return routes['/api/news/photo/:key']({params:{key},user:{role}},res);
  }
  const edit=(route,body)=>{
    let data;routes['/api/admin/news/'+route]({body,is:()=>true},{status(){return this},json(x){data=x}});
    assert(data.ok,data.why);return data;
  };
  assert.equal(call('member'),404);assert.deepEqual(call('admin'),bytes);assert.equal(call('admin','../x'),404);
  const id=draft.id;
  edit('draft',{id,post:{...draft,photo:{key:'fake'}}});
  assert.deepEqual(call('admin'),bytes);
  edit('publish',{id,confirmed:true});assert.deepEqual(call('member'),bytes);
  edit('remove',{id});assert.equal(call('member'),404);assert.deepEqual(call('admin'),bytes);
  const back=loadJSON('news-drafts.json')[0];
  edit('draft',{id:back.id,post:back,removePhoto:true});assert(!fs.existsSync(path));assert.equal(call('admin'),404);
  await capturePhoto(article,async()=>response(bytes));saveJSON('news-drafts.json',[draft]);
  edit('draft',{id,post:{...draft,src:[{...src,u:src.u+'0'}]}});assert(!fs.existsSync(path));
  await capturePhoto(article,async()=>response(bytes));saveJSON('news-drafts.json',[draft]);
  edit('drop',{id});assert(!fs.existsSync(path));
  await capturePhoto(article,async()=>response(bytes));saveJSON('news-drafts.json',[draft]);
  edit('publish',{id,confirmed:true});edit('delete',{id,confirmed:true});
  assert(!fs.existsSync(path));assert.equal(call('admin'),404);assert.equal(call('member'),404);
  const upload='data:image/jpeg;base64,'+fs.readFileSync(new URL('../public/news-7534800.jpg',import.meta.url)).toString('base64');
  const pending=edit('draft',{post:draft,upload}).draft;
  assert.ok(pending.photo.uploaded);assert.notEqual(pending.photo.key,pic.key);
  assert.equal(call('member',pending.photo.key),404);
  const published=edit('publish',{id:pending.id,confirmed:true}).post;
  assert.equal(published.photo.key,pending.photo.key);
  assert.equal(call('member',published.photo.key).toString('base64'),upload.split(',')[1]);
  edit('photo',{id:pending.id,removePhoto:true});
  assert.equal(call('member',published.photo.key),404);
  edit('photo',{id:pending.id,upload});
  assert.equal(loadJSON('news-posts.json')[0].at,published.at);
  assert.equal(call('member',published.photo.key).toString('base64'),upload.split(',')[1]);
  edit('delete',{id:pending.id,confirmed:true});assert.equal(call('admin',published.photo.key),404);
  const {pickStock}=await load('news-stock');
  const candidate=id=>({source:'stocksnap',license:'cc0',license_url:'https://creativecommons.org/publicdomain/zero/1.0/',
    mature:false,width:1920,height:1080,title:'Hands with smartphone',
    foreign_landing_url:'https://stocksnap.io/photo/smartphone-hands-'+id,url:'https://cdn.stocksnap.io/img-thumbs/960w/'+id+'.jpg'});
  const bad=candidate('BAD9999999'),one=candidate('ABC1234567'),two=candidate('DEF1234567'),three=candidate('XYZ1234567');
  let calls=0;
  const request=async (url,opt)=>{
    assert.equal(opt.redirect,'error');
    assert(!url.includes('private'));
    if(url.startsWith('https://api.openverse.org/')){
      assert.equal(new URL(url).searchParams.get('q'),'smartphone hands');
      return Response.json({results:[{...bad,license:'by-nc'},{...bad,mature:true},{...bad,url:'https://invalid.example/img.jpg'},
        {...bad,title:'golf course'},one,two,three]});
    }
    assert([one,two,three].some(x=>x.url===url));calls++;
    return response(fs.readFileSync(new URL('../public/news-'+(url===three.url?'7654591':'7534800')+'.jpg',import.meta.url)));
  };
  const story={title:'정부24 private'};
  const stock=await pickStock(story,'private',{request});
  assert.equal(stock.stockId,'ABC1234567');
  assert.equal((await pickStock(story,'',{request})).stockId,'XYZ1234567');
  assert.equal(calls,3); // 두 번째 후보는 주소만 다르고 파일이 동일해 제외
  const locked=await pickStock(story,'',{request,idle:()=>false});
  assert.equal(locked,null);
  assert.equal(await pickStock(story,'',{request}),null);
  saveJSON('news-posts.json',[{...draft,photo:stock,at:Date.now()}]);
  assert.equal(call('member',stock.key).toString('base64'),upload.split(',')[1]);
  edit('delete',{id,confirmed:true});assert.equal(call('member',stock.key),404);
  console.log('News photos passed: extraction, format/size, access, edit, publish, retract, source changes and cleanup.');
}finally{fs.rmSync(dir,{recursive:true,force:true})}
