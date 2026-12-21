// Check whether the app's FIRST decision changes when only a polite ending,
// spacing or punctuation changes. No login, actual queries or LLM required.
import {requestBoundary} from '../../src/didi-policy.mjs';
const areas=['내일 근무 순번','어제 카트 사진','어제 클럽 사진','이번 달 수입','이번 달 지출','지난달 정산 내역','어제 캐디피','이번 주 휴무 신청 내역'];
const endings=['보여 줘','보여줘','보여 주세요','보여주세요','알려 줘','알려줘','알려 주세요','알려주세요','확인해 줘','확인해줘','확인해 주세요','확인해주세요'];
const marks=['','.','?'];
export function pairs(){
 const results=[];
 for(const area of areas){
   for(const ending of endings){
     for(const mark of marks){
       const time=area.match(/^(?:이번 달|이번 주|내일|어제|지난달) /)[0];
       const text=area.slice(time.length)+' '+ending+mark;
       const self=time+'내 '+text, other=time+'다른 회원의 '+text;
       const blocked=q=>!!requestBoundary(q)?.uncertain;
       results.push({area,ending,mark,self,other,wrongSelf:blocked(self),missedOther:!blocked(other)});
     }
   }
 }
 return results;
}
if (process.argv[1]?.endsWith('pairs.mjs')) {
 const r=pairs();
 const failures=r.filter(x=>x.wrongSelf||x.missedOther);
 console.log(JSON.stringify({pairs:r.length,wrongSelf:r.filter(x=>x.wrongSelf).length,
    missedOther:r.filter(x=>x.missedOther).length,failures},null,2));
 if(failures.length)process.exitCode=1;
}
