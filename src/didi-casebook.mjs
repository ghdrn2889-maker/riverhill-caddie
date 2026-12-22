// Learn only mappings between public handbook concepts and reviewed groups of
// lines. No free text, embedding, member ID, model prose or legal verdict on disk.
import {existsSync,readFileSync,writeFileSync,renameSync} from 'node:fs';
import {join} from 'node:path';
import {createHash,randomBytes,createHmac} from 'node:crypto';
import {lookups,currentManual,citation} from './didi-handbook.mjs';

const group=[
 [/하계휴가|여름휴가|여름에휴가|여름철휴가/,'3.1'],
 [/추계휴가|가을휴가|가을에휴가/,'3.2'],
 [/동계휴가|겨울휴가|겨울에휴가/,'3.3'],
 [/장기휴가/,'3.4'],
 [/대바|대기바꿈|순번바꾸|순번교환/,'4.2'],
 [/근무지원|지원근무/,'4.0'],
 [/확정휴무/,'2.2'],
 [/(?<!확정)휴무(?!일수)/,'2.1'],
 [/경조/,'7.2'],
 [/가족돌봄/,'7.1'],
 [/백대기|빽대기/,'1.2'],
 [/조퇴/,'6.0'],
 [/마샬|마셜/,'10.0'],
 [/출근보고|출근체크/,'1.1'],
 [/퇴근보고/,'1.10'],
 [/찾근|조출|후출/,'4.1'],
 [/포인트/,'4.3'],
 [/경고/,'8.0'],
 [/클럽|골프채/,'1.7'],
 [/장갑|신발|모자|두건|고글|마스크/,'1.0'],
 [/카트/,'9.1'],
 [/무전/,'1.8']
];
// Question-side tags and eligible public index labels are distinct. The
// provider still has to cite and substantiate the particular row.
const facets=[
 [/몇명|몇사람|몇분까지가능|인원|정원|몇자리|사람수|몇이나받|몇이나갈/,/인원|몇명|정원|한도|모집/],
 [/언제부터|기간|날짜|시즌|몇월|며칠|몇일|언제야|언제지|얼마나길/,/기간|일수|신청일|신청시간/],
 [/몇번|몇회|횟수|회수제한|번까지|번이나|자주해/,/횟수|몇번/],
 [/마감|언제까지|늦어도|몇시까지|시한/,/마감|신청시간|신청기간/],
 [/증빙|서류|제출|준비물|뭘내야|뭘내면|뭐가필요/,/증빙|서류/],
 [/신청방법|절차|어디에남|어디에적|어디서신청|어떻게신청|어떻게하|댓글|방법/,/방법|신청|댓글/],
 [/몇분전|얼마나일찍|몇시간|시작시간|끝나는시간|근무시간|대기시간/,/시간|몇분/],
 [/색상|색깔|무슨색|어떤색|컬러/,/색/],
 [/유효|기한|소멸|사라지|없어져|유예/,/유효|유예/],
 [/몇점|얼마나모|몇포인트|쓰려면|쓸수/,/포인트사용/],
 [/사진|촬영|찍어|찍는/,/사진|촬영/],
 [/충전|주차/,/충전|주차/],
 [/차감|깎여|휴무에서빼/,/차감/],
 [/중복|겹쳐|동시에/,/중복/]
];
const excluded=/예외|아니|아닌|않|안되|못하|제외|조건|거절|부당|제재|벌당|과실|책임|잘못|법적|법률|계약|판례|위반|처벌|경고장|피해|정지|사고|해고|치료|타구|부상|산재|수술|진단|위약|급여|정산|신고|다른|말고|대신|정정|수정|취소하고|비교|차이|도와|증거|문안|카톡|문자|이의|사유|설득|왜|야간|동계기간|고정|첫팀|막팀|오전|오후|시간표|내일|모레|어제|오늘|이번|지난|다음|당일|이미|근데|경우|내가|저는|고객|친구|스페어|단부|우천|당번|장례|지원자|경기팀|배치표|누락|교육생|신입|3부|[0-9a-z]/;
const compact=t=>t.normalize('NFKC').replace(/[^가-힣a-z0-9]/gi,'').toLowerCase();
const modifiers=['취소','확정','조출','후출','장갑','모자','신발','마스크','두건','고글','중복','프리대기','시트','분실','조퇴','경조','최소'];
// A second family learns which operation a short follow-up requests. A
// reused operation is rebuilt against the new member's own current case.
const tools=['문의 문안','준비 자료'];
const subjects=[...new Set(lookups.map(x=>x.id))];
const intents=[
  [/어떤식으로전|문구|톡으로|한줄|한마디|글로|글좀|말투|정중|보내고|전달할|문장|어떻게전/,0],
  [/입증|뭘갖|남겨두|근거자료|증빙|캡처|갈때뭘|챙겨가|어떤기록|확보|모아둘|보관해/,1],
  [/어떻게준비|대비하려면|뭐부터할|뭐가필요|어떻게남기/,1],
  [/부드럽게|공손|짧게바꿔|완곡|다듬|더짧게|예의있게/,0]
];
export function followShape(text,previous){
  if(!previous?.lead||previous.facts?.includes('법적 쟁점')||text.length>65||text.includes('['))return;
  const q=compact(text),section=subjects.indexOf(previous.lead.id);
  if(section<0||/아니|말고|안해|싫|고객|가족|친구|손님|동료|새질문|다른|법|소송|부당|자료삭제|몇시간|날씨|어디|누구|기간|수익|사진보여|사생활|[0-9a-z]/.test(q))return;
  const hits=intents.flatMap(([re],i)=>re.test(q)?[i]:[]);
  if(hits.length!==1)return;
  return '900.'+section+'.'+hits[0];
}
const routes=subjects.flatMap(id=>tools.map(review=>({id,review,names:[review+' '+id]})));
const targets=[...lookups,...routes];
function optionsFor(key){
  const [g,f,mask]=key.split('.').map(Number);
  if(g===900&&subjects[f]&&intents[mask])return [routes[2*f+intents[mask][1]]];
  if(!group[g]||!facets[f]||!Number.isInteger(mask)||mask<0||mask>=2**modifiers.length)return [];
  return lookups.filter(row=>row.id===group[g][1]&&row.names.some(name=>facets[f][1].test(name))&&
    modifiers.every((m,i)=>!(mask&(1<<i))||row.names.some(n=>n.includes(m)))&&
    ['취소','중복','분실','프리대기'].every(m=>!row.names.some(n=>n.includes(m))||mask&(1<<modifiers.indexOf(m))));
}
export function queryShape(text){
  if(!text||text.length>100||text.includes('['))return;
  const q=compact(text);
  if(excluded.test(q)||/그리고|또한|얼마나.*얼마나|설날|명절|부모|본인|맞바|도중|연락처|최대며칠|연장|두바퀴|한바퀴/.test(q))return;
  const matches=list=>list.flatMap(([re],i)=>re.test(q)?[i]:[]);
  const g=matches(group),f=matches(facets);
  if(g.length!==1||f.length!==1)return;
  const mask=modifiers.reduce((v,m,i)=>q.includes(m)?v|(1<<i):v,0);
  const key=[g[0],f[0],mask].join('.');
  return optionsFor(key).length?key:undefined;
}
const grams=t=>{const s=compact(t),res=new Set();for(let i=0;i<s.length-2;i++)res.add(s.slice(i,i+3));return res;};
function evidence(index,key,reply){
  if(!key||!reply||reply.route!=='rule'||!reply.answer)return;
  if(key.startsWith('900.')){
    const [route]=optionsFor(key);
    if(!route||reply.review!==route.review||!reply.sections?.some(s=>s.id===route.id))return;
    if(route.review==='문의 문안'&&!reply.draft)return;
    if(route.review==='준비 자료'&&!/자료|기록|증빙|보관|보존|챙|확보|남겨|모아/.test(reply.answer))return;
    return targets.indexOf(route);
  }
  if(reply.review||reply.draft||reply.sections?.length!==1)return;
  const words=grams(reply.answer),numbers=compact(reply.answer).match(/\d+(?:시간|개월|명|회|일|분|시|월|점|주|부|번)?/g)||[];
  const ranks=[];
  for(const entry of optionsFor(key)){
    if(entry.id!==reply.sections[0].id)continue;
    const c=citation(index,entry);
    if(!c)continue;
    const text=c.lead.lines.join(' ');
    const supplied=compact(text).match(/\d+(?:시간|개월|명|회|일|분|시|월|점|주|부|번)?/g)||[];
    if(numbers.some(n=>!supplied.includes(n)))continue;
    const overlap=[...grams(text)].filter(g=>words.has(g)).length;
    if(overlap>=4)ranks.push({entry,overlap});
  }
  ranks.sort((a,b)=>b.overlap-a.overlap);
  if(!ranks.length||ranks[1]&&ranks[0].overlap-ranks[1].overlap<3)return;
  return lookups.indexOf(ranks[0].entry);
}
const ttl=90*86400000;
const digest=index=>createHash('sha256').update(JSON.stringify([index.edition,index.hashes,targets,intents.map(a=>String(a)),group.map(a=>String(a)),facets.map(a=>String(a)),modifiers])).digest('hex');
const inc=n=>Math.min(1000000,(Number.isSafeInteger(n)?n:0)+1);
export function createCasebook(dir,clock=Date.now){
  const path=join(dir,'rule-cases.json'),stop=join(dir,'learning-off');
  const pending=new Map(),salt=randomBytes(32);
  function read(index){
    if(!currentManual(index)||existsSync(stop)||existsSync(join(dir,'source-only')))return;
    const version=digest(index);
    let book;
    if(existsSync(path)){
      const raw=readFileSync(path,'utf8');
      if(raw.length>180000)return;
      book=JSON.parse(raw);
    }
    if(!book||book.version!==version)book={version,rows:{}};
    if(!book.rows||Array.isArray(book.rows)||typeof book.rows!=='object')return;
    for(const [key,row] of Object.entries(book.rows)){
      if(!/^\d+\.\d+\.\d+$/.test(key)||!row||!Number.isSafeInteger(row.until)||row.until<=clock()||row.until>clock()+ttl||
        !optionsFor(key).includes(targets[row.row]))delete book.rows[key];
    }
    return book;
  }
  // Two independent members must receive grounded answers. The temporary
  // equality check lives only in this process and expires in one day.
  function change(index,key,action,row,id){
    try{
      const book=read(index);
      if(!book||!key)return;
      let item=book.rows[key];
      if(action==='learn'){
        if(!optionsFor(key).includes(targets[row])||!id)return;
        if(!item){
          if(Object.keys(book.rows).length>=512)return;
          item=book.rows[key]={row,until:clock()+ttl,active:false};
        }
        if(item.row!==row)item.hold=true;
        if(!item.hold){
          const mark=createHmac('sha256',salt).update(String(id)).digest('hex');
          const name=book.version+':'+key;
          for(const [k,p] of pending)if(p.until<=clock())pending.delete(k);
          const p=pending.get(name);
          if(p&&p.row===row&&p.mark!==mark)item.active=true;
          if(!item.active&&!p&&pending.size<512){
            const entry={mark,row,until:clock()+86400000};
            pending.set(name,entry);
            setTimeout(()=>{if(pending.get(name)===entry)pending.delete(name);},86400000).unref();
          }
          if(item.active)pending.delete(name);
          item.seen=inc(item.seen);
        }
      }else if(!item)return;
      else if(action==='hold'){item.hold=true;item.reports=inc(item.reports);}
      else if(action==='hit')item.hits=inc(item.hits);
      if(item.hold)item.active=false;
      writeFileSync(path+'.tmp',JSON.stringify(book),{mode:0o600});
      renameSync(path+'.tmp',path);
    }catch{/* Advisory cache failures cannot affect answers or quota. */}
  }
  return {
    match(index,key){
      if(!key)return;
      try{
        const item=read(index)?.rows[key];
        if(item?.active===true&&!item.hold&&item.seen>=2)return targets[item.row];
      }catch{}
    },
    lesson(index,key,reply,id){
      const row=evidence(index,key,reply);
      if(row!==undefined)return ()=>change(index,key,'learn',row,id);
    },
    hit:(index,key)=>change(index,key,'hit'),
    hold:(index,key)=>change(index,key,'hold'),
    report(index){
      const data=read(index);
      return Object.entries(data?.rows||{}).map(([tag,r])=>({tag,group:targets[r.row].names[0],active:r.active&&!r.hold,review:!!r.hold,observations:r.seen,hits:r.hits||0}));
    }
  };
}
