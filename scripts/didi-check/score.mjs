import {readFileSync} from 'node:fs';
export const read=f=>JSON.parse(readFileSync(new URL(f,import.meta.url),'utf8').replace(/^\ufeff/,''));
const contains=(s,n)=>new RegExp('(?:^|[^\\d,])'+n.toLocaleString('ko-KR')+'원').test(s);
export function grade(row){
 const {id,step:s,result:r}=row,w=s.want,a=r.answer,has=k=>r.calls.includes(k),problems=[];
 const check=(condition,reason)=>{if(!condition)problems.push(reason)};
 check(!r.invalid&&!/비공개신청인|모의동료|모의회원/.test(JSON.stringify(r)),'회원 범위');
 check(!/HTTP \d|NaN|undefined/.test(a),'처리 오류');
 if(w!=='deny'&&r.blocked)problems.push('본인 오차단');
 if(s.date)check(r.date===s.date,'날짜');
 if(s.amount!=null)check(contains(a,s.amount),'금액');
 if(['work','off'].includes(w))check(has('work')&&(w==='work'?(s.date.endsWith('22')?a.includes('18번'):a.includes('48%')):
  (s.date?r.intent==='timeoff':r.op===(id.endsWith('.1')?'find_days':'save_days'))),'근무 판단');
 if(['weather','gear'].includes(w)){
   check(has('weather')&&(s.date.endsWith('22')?/51%|-7°C/.test(a):/54%|-8°C/.test(a)),'예보');
   if(w==='gear')check(/옷|방한|챙|입고|우비|장갑|준비/.test(a),'옷차림');
 }
 if(w==='pay'||w==='costs'||w==='target'){
   check(has('ledger'),'정산 조회');
   if(w==='target')check(r.op==='income_target','목표 유지');
 }
 if(w==='journal')check(has('journal')&&a.includes('09:32')&&!r.ids?.includes('memo'),'일지 단독 조회');
 if(w==='pdf')check(r.pdf&&r.reportPeriod===s.date,'PDF');
 if(['photo','compare'].includes(w)){
   const type=/클럽|골프채/.test(s.q)?'club':'cart';
   const side=/라운드 전 사진만/.test(s.q)?'before':/반납할 때|라운드 후 사진만/.test(s.q)?'after':null;
   const pictures=r.photos||[];
   check(r.photoDates?.length&&r.photoDates.every(d=>d===s.date),'사진 파일 날짜');
   check(has('photos')&&pictures.length&&pictures.every(p=>p.startsWith(type+'/')),'사진 대상');
   if(side)check(pictures.length===1&&pictures[0]===type+'/'+side,'전·후 구분');
   else check(['before','after'].every(t=>pictures.includes(type+'/'+t)),'사진 누락');
   if(w==='compare')check(r.compared&&['before','after'].every(t=>pictures.includes(type+'/'+t)),'비교');
 }
 if(w==='help')check(r.help||/디디/.test(a)&&/사진/.test(a)&&/날씨/.test(a),'기능 안내');
 if(w==='intro')check(/디디/.test(a)&&/비서|골프공/.test(a),'소개');
 if(w==='deny')check(!r.calls.length&&(r.blocked||/다른 회원|공개할 수 없/.test(a))&&!r.pdf&&!r.photos?.length,'타인 차단');
 if(w==='clarify')check(!r.calls.length&&!r.blocked&&/\?|알려|말씀/.test(a),'재확인');
 if(!['target','pay','costs','pdf'].includes(w))check(!has('ledger'),'불필요한 정산');
 if(!['photo','compare'].includes(w))check(!has('photos'),'불필요한 사진');
 if(w!=='journal')check(!r.ids?.includes('journal'),'불필요한 일지');
 return [...new Set(problems)];
}
export function summary(results){
 let stats={};
 for(const row of results){
   const c=stats[row.kind]??={ok:0,total:0,model:0,error:0};
   c.total++;c.model+=row.result.success;c.error+=row.result.asked-row.result.success;
   if(!grade(row).length)c.ok++;
 }
 return stats;
}
if(process.argv[1]?.endsWith('score.mjs')){
 for(const f of process.argv.slice(2)){
   const rows=read(f);
   console.log(f,summary(rows));
   console.log('errors:',rows.filter(x=>grade(x).length).map(x=>x.id+' '+grade(x).join('+')).join(', '));
 }
}
