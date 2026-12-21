// Run on the app host with a local database path. Only recurring categories
// appear here. A reviewer writes a new fictional example and rubric by hand,
// then runs node --test scripts/test-didi*.mjs before approving a KB change.
import { DatabaseSync } from 'node:sqlite';
import { catalog } from '../src/didi-catalog.mjs';
import { pathToFileURL } from 'node:url';
import {reviewAdaptation} from '../src/didi-adaptive.mjs';
import {reviewEvidence} from '../src/didi-evidence.mjs';

const names={...Object.fromEntries(catalog.map(t=>[t.id,t.title])),find_days:'휴무 쓸 날',save_days:'휴무 아낄 날',
  candidate:'후보 설명',monthly:'두 달 비교',multi_period:'여러 기간 묶기'};
const families={duty:'배치와 휴무',forecast:'날씨',money:'수익',photos:'사진',history:'일지',general:'기타'};
const types={decide:'판단',document:'자료 받기',time:'시각',explain:'이유',compare:'비교',read:'조회'};
export function reviewCorrections(db,now=Date.now()) {
  if(!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='didi_preferences'").get())return [];
  const join=db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='users'").get()?
    " JOIN users u ON u.id=p.member AND u.status='active' AND u.role='member' ":' ';
  const rows=db.prepare("SELECT family,form,initial,choice,count(DISTINCT p.member) AS n FROM didi_preferences p"+join+
    "WHERE p.stamp>=? AND choice!='yes' GROUP BY family,form,initial,choice HAVING count(DISTINCT p.member)>=3 ORDER BY n DESC LIMIT 50").all(now-90*86400000);
  const title=(list,key)=>Object.hasOwn(list,key)?list[key]:'기타';
  return rows.map(r=>({주제:title(families,r.family),유형:title(types,r.form),
    처음:r.initial==='unknown'?'모름':title(names,r.initial),선택:r.choice==='no'?'선택지에 없음':title(names,r.choice),회원수:r.n}));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const db=new DatabaseSync(process.argv[2]||'data/app.db',{readOnly:true});
  try{
    const result=reviewCorrections(db);
    if(result.length)console.table(result);
    else console.log('최근 90일간 세 명 이상이 같은 방식으로 고친 항목이 없어요.');
    const adaptive=reviewAdaptation(db);
    if(adaptive.length)console.table(adaptive);
    else console.log('세 명 이상에게서 반복된 맥락·말투 신호가 없어요.');
    const evidence=reviewEvidence(db);
    if(evidence.length)console.table(evidence);
    else console.log('아직 세 명 이상이 같은 유형에서 선택하거나 바로잡은 새 안내가 없어요.');
  }finally{db.close();}
}
