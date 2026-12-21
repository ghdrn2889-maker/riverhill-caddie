// A rejected *reader suggestion* may fall back to the app's regular readers.
// Denials, ambiguity, navigation and writes are never learned away. Scope is
// selected from the proposal, not from member input or any returned value.
const families={
  pay:['번돈','남은돈','쓴돈','부별내역','팁제외','월목표','서류발급'],
  image:['차량번호','골프채','카트','촬영물','전후대조'],
  forecast:['기온날씨','옷차림','우천대비','바람'],
  roster:['순번배치','출발시각','앞사람','추가팀'],
  history:['개인메모','근무기록','당번','장비점검','주행거리']
};
export const reviewable=key=>Object.hasOwn(families,key);
export function proposalFamily(tags){
  if(!Array.isArray(tags)||!tags.length)return;
  return Object.keys(families).find(k=>tags.every(t=>families[k].includes(t)));
}
export function guardProposals(interpreter,hold,observe){
  if(!interpreter)return;
  const guarded=async input=>{
    const tags=await interpreter(input);
    const key=proposalFamily(tags);
    if(key){
      observe?.(key);
      if(hold(key)&&!input.reconsider)return null;
    }
    return tags;
  };
  if(interpreter.plan)guarded.plan=async (...args)=>{
    const plan=await interpreter.plan(...args);
    return heldPlan(plan,hold)?null:plan;
  };
  return guarded;
}
const familyTools={
  pay:['pay','net','breakdown','goal','review','costs','pdf'],
  image:['number','carts','clubs','compare'],forecast:['weather','rain','gear','prepare'],
  roster:['work','ahead','gap','leave','timeoff','prepare'],history:['memo','check','journal','duty','mileage']
};
export function heldPlan(plan,hold){
  if(!plan||!hold)return false;
  if(['monthly','income_target'].includes(plan.operation)&&hold('pay'))return true;
  if(['candidate','find_days','save_days','refine_days'].includes(plan.operation)&&hold('roster'))return true;
  return Object.entries(familyTools).some(([family,ids])=>hold(family)&&
    Array.isArray(plan.tools)&&plan.tools.some(x=>ids.includes(x)));
}
// A change needs evidence in two independent conversations and a clean
// paired rerun, including a fresh generated set. Failure IDs stay synthetic.
export function candidateGroups(failed){
  const found=new Map();
  for(const {id,group} of failed){
    if(!reviewable(group))continue;
    if(!found.has(group))found.set(group,new Set());
    found.get(group).add(id.split('.')[0]);
  }
  return [...found].filter(([,ids])=>ids.size>=2).map(([key])=>key);
}
