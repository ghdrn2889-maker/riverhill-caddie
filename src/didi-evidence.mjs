// Closed-code evidence only. Recompute from live, revocable votes: there
// is no separate model file or promoted rule that can outlive its evidence.
const day=86400000,keep=90*day;
const kstDay=stamp=>Math.floor((stamp+9*3600000)/day);
const revision='v1';
const categories={duty:'배치와 휴무',forecast:'날씨',photos:'사진',history:'일지',money:'정산',general:'기타'};
const shapes=['read','time','decide','explain','compare','document'];
const scopes=['day','month','year','span','open'];
// Fixed prompts only. A new catalog item has to be explicitly reviewed in
// this registry or excluded from automatic learning. A user-supplied target
// is a starting event only, never a generated request with a guessed amount.
export const lessonRoutes=Object.freeze({
  work:['근무 순번','내 근무 순번 알려줘'],ahead:['앞 대기 인원','내 앞에 몇 명 있어?'],gap:['추가 팀 수','몇 팀 더 필요해?'],
  leave:['출발 시간','출발 시간 알려줘'],weather:['날씨','골프장 날씨 알려줘'],
  prepare:['출근 준비','출근 준비 어떻게 할까?'],gear:['옷차림','옷차림 알려줘'],
  rain:['우산 여부','우산 챙길까?'],duty:['당번','당번 알려줘'],journal:['근무일지','근무일지 알려줘'],
  check:['반납 점검','반납 점검 상태 알려줘'],mileage:['운행 거리','운행 거리 알려줘'],
  number:['카트 번호','내 카트 번호 알려줘'],compare:['전후 사진 비교','카트와 클럽 전후 사진 비교'],
  carts:['카트 사진','카트 사진 보여줘'],clubs:['클럽 사진','클럽 사진 보여줘'],
  pay:['총수입','수익 알려줘'],net:['순수익','순수익 알려줘'],costs:['지출','지출 내역 알려줘'],
  pdf:['수익 PDF','수익 PDF 뽑아줘'],goal:['목표 달성률','목표 달성률 알려줘'],
  review:['월 정산 점검','수입 목표 달성할 수 있을까?'],breakdown:['부별 캐디피','부별 캐디피 보여줘'],
  find_days:['휴무 쓸 날','휴무를 쓰면 좋을 날을 골라줘'],save_days:['휴무 아낄 날','휴무를 아낄 날을 찾아줘'],
  monthly:['두 달 정산 비교','지난달과 이번 달 순수익을 비교해 줘']
});
export const lessons=Object.freeze({...Object.fromEntries(Object.entries(lessonRoutes).map(([k,[title]])=>[k,title])),
  income_target:'개인 수입 목표 계산'});
const label=k=>Object.hasOwn(lessons,k);
const canSuggest=k=>typeof k==='string'&&Object.hasOwn(lessonRoutes,k);
const validKey=key=>{
  if(typeof key!=='string')return false;
  const [kind,category,shape,scope,initial,...extra]=key.split('/');
  return !extra.length&&['repair','next'].includes(kind)&&Object.hasOwn(categories,category)&&
    shapes.includes(shape)&&scopes.includes(scope)&&(initial==='unknown'||label(initial));
};
// A third-shift rotation and a normal work line cannot share corrections.
// Without proof of matching schedules, leave those suggestions personal.
const privateCodes=new Set(['work','prepare','leave','find_days','save_days','ahead','gap','duty','check','mileage','goal','review','income_target']);
export function shareable(key,choice){
  if(!validKey(key)||!canSuggest(choice))return false;
  const [,category,,,initial]=key.split('/');
  return !['duty','general'].includes(category)&&!privateCodes.has(initial)&&!privateCodes.has(choice);
}

export function evaluateEvidence(rows){
  const ordered=rows.filter(r=>Number.isSafeInteger(r.member)&&r.member>0&&Number.isFinite(r.stamp)&&
    (canSuggest(r.choice)||r.choice==='none')&&(!r.offered||canSuggest(r.offered)&&r.choice!==r.offered))
    .sort((a,b)=>a.stamp-b.stamp);
  const last=new Map(),opposition=new Map();
  for(const r of ordered){
    last.set(r.member,r.choice);
    if(r.offered){
      if(!opposition.has(r.offered))opposition.set(r.offered,new Set());
      opposition.get(r.offered).add(r.member);
    }
  }
  const members=last.size;
  const counts=new Map();
  for(const id of last.values())if(label(id))counts.set(id,(counts.get(id)||0)+1);
  const winner=[...counts].sort((a,b)=>b[1]-a[1])[0];
  const stop=stage=>({stage,members,choice:null});
  if([...opposition.values()].some(v=>v.size>=2))return stop('rollback');
  if(!winner||winner[1]<3||winner[1]/members<.8)return stop('observe');
  const [id]=winner;
  const registered=new Set(),support=new Set(),dates=new Set(),validation=new Set();
  let training;
  let shadow;
  for(const r of ordered){
    registered.add(r.member);
    if(r.choice!==id||r.offered){
      support.delete(r.member);
      validation.delete(r.member);
    }else{
      support.add(r.member);
      dates.add(kstDay(r.stamp));
    }
    if(support.size<3||support.size/registered.size<.8){
      shadow=undefined;
      training=undefined;
      validation.clear();
      continue;
    }
    if(shadow===undefined&&support.size>=3&&dates.size>=2){
      shadow=r.stamp;
      training=new Set(registered);
    }
    // New independent corrections are holdout observations. A click on
    // the suggestion itself never contributes to its own validation.
    if(shadow!==undefined&&r.stamp>=shadow+3*day&&support.has(r.member)&&!training.has(r.member))validation.add(r.member);
  }
  return validation.size>=2?{stage:'active',choice:id,members}:stop(shadow===undefined?'observe':'shadow');
}

export function initEvidence(db){
  db.exec('CREATE TABLE IF NOT EXISTS didi_lessons(member INTEGER NOT NULL REFERENCES didi_adaptation(member) ON DELETE CASCADE,revision TEXT NOT NULL,pattern TEXT NOT NULL,choice TEXT NOT NULL,offered TEXT NOT NULL,stamp INTEGER NOT NULL);'+
    'CREATE INDEX IF NOT EXISTS didi_lessons_by_key ON didi_lessons(revision,pattern,stamp);'+
    'CREATE INDEX IF NOT EXISTS didi_lessons_by_member ON didi_lessons(member,pattern,stamp)');
}
const live=" FROM didi_lessons l JOIN didi_adaptation a ON l.member=a.member JOIN users u ON u.id=l.member AND u.status='active' AND u.role='member' "+
  'WHERE l.revision=? AND a.stamp>? AND l.stamp>? AND l.stamp<=?';
function samples(db,key,now){
  return db.prepare('SELECT l.member,l.choice,l.offered,l.stamp'+live+' AND l.pattern=? ORDER BY l.stamp,l.rowid')
    .all(revision,now-keep,now-keep,now,key);
}
export function evidenceFor(db,uid,epoch,clock){
  const off=()=>process.env.DIDI_PRACTICE_OFF==='1'||process.env.DIDI_ADAPTIVE_OFF==='1';
  return {
    learn(key,choice,offered=''){
      if(off()||!epoch||!validKey(key)||(!canSuggest(choice)&&choice!=='none')||
         typeof offered!=='string'||offered&&!canSuggest(offered)||offered===choice)return false;
      const now=clock();
      // Every write rechecks consent, user status and the generation of the
      // consent captured at the beginning of this turn or feedback ticket.
      const row=db.prepare('INSERT INTO didi_lessons(member,revision,pattern,choice,offered,stamp) '+
        'SELECT a.member,?,?,?,?,? FROM didi_adaptation a JOIN users u ON u.id=a.member '+
        "WHERE a.member=? AND a.epoch=? AND a.stamp>? AND u.status='active' AND u.role IN ('member','admin')")
        .run(revision,key,choice,offered,now,uid,epoch,now-keep);
      if(!row.changes)return false;
      db.prepare('DELETE FROM didi_lessons WHERE rowid IN (SELECT rowid FROM didi_lessons WHERE member=? AND pattern=? ORDER BY rowid DESC LIMIT -1 OFFSET 12)').run(uid,key);
      db.prepare('DELETE FROM didi_lessons WHERE rowid IN (SELECT rowid FROM didi_lessons WHERE member=? ORDER BY rowid DESC LIMIT -1 OFFSET 240)').run(uid);
      return true;
    },
    hint(key){
      if(off()||!validKey(key))return;
      const now=clock();
      if(epoch){
        const mine=db.prepare('SELECT l.choice'+live.replace("u.role='member'","u.role IN ('member','admin')")+
          ' AND l.member=? AND a.epoch=? AND l.pattern=? ORDER BY l.rowid DESC LIMIT 2')
          .all(revision,now-keep,now-keep,now,uid,epoch,key);
        if(mine.length)return mine.length===2&&canSuggest(mine[0].choice)&&mine[0].choice===mine[1].choice?
          {choice:mine[0].choice,source:'personal'}:undefined;
      }
      const test=evaluateEvidence(samples(db,key,now));
      if(test.choice&&shareable(key,test.choice))return {choice:test.choice,source:'shared'};
    }
  };
}
export function reviewEvidence(db,now=Date.now()){
  if(!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='didi_lessons'").get())return [];
  const keys=db.prepare('SELECT l.pattern'+live+' GROUP BY l.pattern HAVING count(DISTINCT l.member)>=3 LIMIT 100')
    .all(revision,now-keep,now-keep,now);
  const flags={observe:'관찰 중',shadow:'검증 중',rollback:'자동 중지',active:'안내 적용'};
  return keys.filter(x=>validKey(x.pattern)).map(({pattern})=>{
    const [kind,family,,,first]=pattern.split('/');
    const rows=samples(db,pattern,now);
    const {members,choice,stage}=evaluateEvidence(rows);
    const allowed=shareable(pattern,choice);
    return {유형:kind==='next'?'이어서 찾은 기능':'바로잡은 기능',주제:categories[family],시작:lessons[first]||'미확인',
      참여:members,상태:process.env.DIDI_PRACTICE_OFF==='1'||process.env.DIDI_ADAPTIVE_OFF==='1'?'꺼짐':
        stage==='active'&&!allowed?'개인만':flags[stage],제안:allowed?lessons[choice]:'—'};
  });
}
