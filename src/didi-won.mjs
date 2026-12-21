// Read explicit KRW amounts only. Preserve original offsets so callers can
// remove a money span before looking for dates, names or a second target.
const digits='영일이삼사오육칠팔구';
const small={천:1000n,백:100n,십:10n};
const large={억:100000000n,만:10000n};
const numeric=/[\d영공일이삼사오육칠팔구십백천만억조경.,\s]/;

function number(s,scale){
  if(s.length===1&&digits.includes(s))return BigInt(digits.indexOf(s))*scale;
  if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(s))return null;
  const [whole,fraction='']=s.replaceAll(',','').split('.');
  const n=BigInt(whole+fraction)*scale,den=10n**BigInt(fraction.length);
  return n%den===0n?n/den:null;
}

// Between large units, smaller units must descend (삼천오백 or 3천 500).
function section(s,scale){
  if(!/[천백십]/.test(s))return number(s,scale);
  let total=0n,limit=10000n,start=0;
  for(const m of s.matchAll(/[천백십]/g)){
    const unit=small[m[0]],part=s.slice(start,m.index);
    const n=part?number(part,unit*scale):unit*scale;
    if(unit>=limit||n===null||n===0n||n>=limit*scale||part.includes('.')&&m.index<s.length-1)return null;
    total+=n;
    start=m.index+1;
    limit=unit;
  }
  const tail=start===s.length?0n:number(s.slice(start),scale);
  return tail===null||tail>=limit*scale?null:total+tail;
}

function parse(s){
  if(s.length>80||/\d\s+\d/.test(s))return null;
  s=s.replace(/\s/g,'');
  let total=0n,limit=BigInt(Number.MAX_SAFE_INTEGER)+1n,start=0;
  for(const m of s.matchAll(/[억만]/g)){
    const unit=large[m[0]],part=s.slice(start,m.index);
    const n=part?section(part,unit):unit;
    if(unit>=limit||n===null||n>=limit||(!part&&start>0)||(part.includes('.')&&m.index<s.length-1))return null;
    total+=n;
    start=m.index+1;
    limit=unit;
  }
  const tail=start===s.length?0n:section(s.slice(start),1n);
  if(tail===null||tail>=limit||total+tail>BigInt(Number.MAX_SAFE_INTEGER))return null;
  return Number(total+tail);
}

function amountStart(text,i){
  let start=i;
  while(start>0&&numeric.test(text[start-1]))start--;
  start+=text.slice(start,i).match(/^(?:[\s,]|\.(?=\s))*/)[0].length;
  const before=text.slice(0,start),rest=text.slice(start,i+1);
  // Word endings and dates beside a new number aren't coefficients,
  // e.g. 수입이 3천만원, 기억 2백만 원, 6월 1일 500만원.
  const date=rest.match(/^(?:\d{4}\.\d{1,2}\.\d{1,2}\s+|\d+\s*일\s*(?=[\d영일이삼사오육칠팔구십백천]))/);
  if(date)start+=date[0].length;
  else if(/\d[-/]$/.test(before)&&/^\d{1,2}\s+/.test(rest))start+=rest.match(/^\d{1,2}\s+/)[0].length;
  else if(/[가-힣]$/.test(before)&&/^(?:[이일만억]\d|[영공일이삼사오육칠팔구십백천만억조경]+\s+\d|[이일만억]\s)/.test(rest))
    start+=rest.match(/^[가-힣]+/)[0].length;
  return start+text.slice(start,i).match(/^\s*/)[0].length;
}

// Scan from right to left so "1억 2천만 원" remains one span. A malformed
// price is represented by a null value, never by a plausible suffix.
export function amountsIn(text){
  const hits=[];
  if(typeof text!=='string')return hits;
  for(let i=text.length-1;i>=0;i--){
    const won=text[i]==='원';
    if(!won&&!/[억만]/.test(text[i]))continue;
    const after=text.slice(i+1);
    if(won?/^(?:래|해|하|할|한|본|금)/.test(after)
      :/^\s*(?:명|개|건|번|팀|회|장|대|년|월|일|시간|분|초|점|큼|약|달러|엔|유로|km|kg)/i.test(after))continue;
    const start=amountStart(text,i),end=i+1;
    const body=text.slice(start,won?i:end).trim();
    if(!body||!won&&(body.length===1||/\d\s*일\s*[만억]$|^[이일]만$/.test(body)))continue;
    if(!won&&/[가-힣]$/.test(text.slice(0,start))&&/^[이일영공사오구]만$/.test(body))continue;
    const unsupported=/(?:[-−]|\d\s*[~～])\s*$/.test(text.slice(0,start))||
      (!won&&/^\s*(?:[\d영일이삼사오육칠팔구]?[천백십]|\d+(?![\d년월일주개]))/.test(after));
    hits.push({value:unsupported?null:parse(body),start,end});
    i=start;
  }
  return hits.reverse();
}
