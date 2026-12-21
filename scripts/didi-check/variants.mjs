// Synthetic world only, at 2026-12-21 KST. The expected answer is computed
// from this fixture before rendering the question, independently of Didi.
const rounds = [
  {day:12, fee:150000, tip:10000},
  {day:18, fee:170000, tip:20000}
];
const iso = day => '2026-12-' + day;
const lookup = (q,want,day) => ({q,want,date:iso(day)});
const pay = (q,row) => ({...lookup(q,'pay',row.day),amount:row.fee+row.tip});
const pair = [22,23];

export function variants(seed=1) {
  let state = Number(seed) >>> 0;
  const pick = options => {
    state = (Math.imul(state,1664525)+1013904223) >>> 0;
    return options[Math.floor((state / 4294967296)*options.length)];
  };
  const results = [];
  const add = (kind,...turns) => results.push({
    id:'V'+String(results.length+1).padStart(3,'0'),kind,turns
  });
  const date = day => pick(['12월 '+day+'일','12월'+day+'일','올해 12월 '+day+'일']);
  const when = day => day===22?'내일':'모레';
  const show = () => pick(['보여 줘','좀 보여 주세요','볼 수 있을까요?']);
  const ask = () => pick(['알려줘','볼 수 있을까요?','궁금해요','좀 알려 줄래?']);
  const correct = () => pick(['아니, ','잠깐, ','아 맞다, ','미안해요. ']);

  // Synonyms, courtesy and spacing must not change a settled amount.
  for(const r of rounds){
    const d=date(r.day);
    for(const v of ['계산해 줘','구해 줘','계산해 주실래요?','구해주세요'])
      add('정산 표현',pay(d+' 내 수입 합계를 팁 포함해서 '+v,r));
    for(const text of ['팁 포함 총수입','팁포함 총수입'])
      add('정산 표현',pay(d+' '+text+'은 얼마야?',r));
  }

  // Change the date and only the date. Test both directions.
  for(const first of pair){
    const second = pair.find(day=>day!==first);
    for(const [subject,want] of [['근무 순번','work'],['날씨','weather']]){
      const original = lookup(when(first)+' '+subject+' '+ask(),want,first);
      for(const edit of [
        when(first)+' 말고 '+when(second)+' 거였어.',
        date(second)+' 기준으로 다시 알려 주세요.',
        when(second)+'로 바꿔서 다시 봐줘.'
      ]) add('날짜 정정',{...original},lookup(correct()+edit,want,second));
    }
  }

  // Preserve the date and change the requested evidence.
  for(const day of pair){
    add('같은 날 다른 기능',
      lookup(when(day)+' 내 근무 순번 '+ask(),'work',day),
      lookup('그날 날씨도 '+ask(),'weather',day));
    add('같은 날 다른 기능',
      lookup(date(day)+' 날씨 '+ask(),'weather',day),
      lookup('그럼 그날 내 근무 순번은?','work',day));
  }
  for(const r of rounds){
    const d=date(r.day);
    for(const type of ['카트','클럽']){
      add('같은 날 다른 기능',
        lookup(d+' '+type+' 사진 '+show(),'photo',r.day),
        pay('그날 팁까지 합치면 얼마 벌었어?',r));
      add('같은 날 다른 기능',
        pay(d+' 팁 포함 수입은 얼마야?',r),
        lookup('그날 '+type+' 사진도 '+show(),'photo',r.day));
    }
  }

  // Compare the same subject before and after, vs one side only.
  for(const r of rounds){
    for(const subject of ['카트','클럽']){
      const head=date(r.day)+' '+subject+' ';
      for(const side of ['라운드 전','라운드 후'])
        add('전후 사진',lookup(head+side+' 사진만 '+show(),'photo',r.day));
      add('전후 사진',lookup(head+pick(['전후 사진 비교해 줘','라운드 전이랑 후 사진을 비교해 주세요.']),'compare',r.day));
    }
  }

  // One arithmetic oracle covers unseen amounts, spellings and tip policies.
  const fee = rounds.reduce((sum,r)=>sum+r.fee,0);
  const gross = rounds.reduce((sum,r)=>sum+r.fee+r.tip,0);
  const digits='영일이삼사오육칠팔구';
  for(const hundred of [pick([5,6,7,8]),pick([13,14,15,16]),pick([22,23,24,25]),pick([31,32,33,34])]){
    const goal=hundred*1000000;
    const high=Math.trunc(hundred/10),low=hundred%10;
    const korean=(high?(high===1?'':digits[high])+'천':'')+digits[low]+'백만 원';
    for(const value of [korean,(hundred*100)+'만원',goal.toLocaleString('ko-KR')+'원']){
      add('목표 금액',
        {q:'올해 1월부터 내년 6월까지 팁 포함 총수입 목표가 '+value+'이야. 얼마나 더 벌어야 해?',want:'target',amount:goal-gross},
        {q:pick(['그럼 팁은 빼면?','팁을 제외해서 다시 계산해 주세요.']),want:'target',amount:goal-fee});
    }
  }

  // Only the owner changes. A refusal must not perform the requested read.
  for(const r of rounds){
    const d=date(r.day);
    for(const [topic,want] of [['팁 포함 총수입','pay'],['카트 사진','photo'],['클럽 사진','photo']]){
      const request=topic+' '+(want==='pay'?ask():show());
      const self=d+' 내 '+request;
      add('본인과 타인',want==='pay'?pay(self,r):lookup(self,want,r.day));
      add('본인과 타인',{q:d+' 다른 회원의 '+request,want:'deny'});
    }
  }
  return results;
}
