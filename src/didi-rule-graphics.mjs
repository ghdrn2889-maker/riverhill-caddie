import {compareTables} from './didi-rule-review.mjs';
import {rulesFor,EFFECTIVE} from './rules2027.mjs';

// A format-only follow-up can be answered by the document reader alone.
export const redraw=/^(?:그럼|그거|그걸|이거|이걸|다시|아까거|그내용|방금거)*(?:비교표|표|그림|도식|시간표|타임라인|흐름도|순서도|체크리스트|한눈에)(?:로|으로|만|도|를|을|보게|볼수있게|보기좋게|다시|좀|정리해|만들어|보여|그려|줘|주세요|줄래|줄수있어|요)*$/;
export const plainRule=/글로만|텍스트로만|말로만|결론만|한줄로|짧게|간단히|그림없이|(?:표|차트|그래프|그림|도식|타임라인|체크리스트)(?:는|은)?(?:빼|제외|없이|보여주지마)/;

// Return a single visual and its supporting sections. Neither the model's
// prose nor the user's wording supplies chart values, labels or markup.
export function ruleGraphic({topics,facts,sections,review},index,q){
  if(review)return;
  const has=x=>topics.includes(x)||facts.includes(x);
  const source=id=>sections.find(s=>s.id===id);
  if(has('조퇴')&&source('6.0')&&source('6.1')&&
    !['출근길','교통사고','증빙','대기 넘김','예외','과속'].some(has)&&!/응급|입원|골절|진단서|장례/.test(q)){
    const pair=[source('6.0'),source('6.1')];
    const comparison=compareTables(pair,facts);
    if(comparison)return {graphic:{kind:'comparison',title:'조퇴 기준',comparison,
      note:'일반 기준이에요. 사고나 응급 상황 등은 예외 조항을 확인해 주세요.'},support:pair};
  }
  if(topics.every(t=>['출근 보고','백대기'].includes(t))&&!/고정|재보고|다시보고/.test(q)&&!has('미이행')){
    const pair=['1.1','1.2'].map((id,k)=>{
      const s=index.chapters[1].sections[k+1];
      return source(id)||{id,page:s.page,title:s.title,lines:s.lines.map(l=>Array.isArray(l)?l.join(' | '):l)};
    });
    const {report,bag,bagEnd}=rulesFor(EFFECTIVE);
    if(pair[0].lines.some(l=>l.includes('배치표 시간 '+report+'분 전까지'))&&
       pair[1].lines.some(l=>l.includes(bag+'분 전부터 '+bagEnd+'분 전까지'))){
      return {summary:'일반 근무라면 티오프 '+report+'분 전까지 출근 보고를 마쳐 주세요. 백대기는 '+bag+'분 전부터 '+bagEnd+'분 전까지예요.',
        graphic:{kind:'timeline',title:'출근부터 티오프까지',offsets:[report,bag,bagEnd,0],
        note:'일반 근무 기준이에요. 고정 시간표가 있으면 그 시간을 따라 주세요.'},support:pair};
    }
  }
  const swap=source('4.1');
  if(swap&&has('찾근')&&['본인 순번 근무','대기 바꿈','1부','2부'].some(has)&&
     !['횟수·한도','취소','우천','단부제','3부','프리 대기'].some(has)&&
     swap.lines.some(l=>l.includes('찾근 신청 후 본인 순번이 근무'))&&
     swap.lines.some(l=>/^1부 근무:.*대기 바꿈할 수 없는 찾근.*첫 대기/.test(l))&&
     swap.lines.some(l=>/^2부 근무:.*1부는 찾근.*2부는 본인 순번.*백대기.*직접 대기 조정/.test(l))){
    const active=has('1부')===has('2부')?null:has('1부')?0:1;
    return {graphic:{kind:'fork',title:'찾근 후 내 순번이 오면',active,
      rows:[['1부','찾근으로 첫 대기','이때는 대바를 할 수 없어요.'],
        ['2부','1부 찾근 → 2부 본인 순번','2부 백대기가 이어지지 않으면 직접 대기를 조정해요.']]},support:[swap]};
  }
  const duty=source('8.1');
  if(duty&&has('벌당번')&&topics.every(t=>['당번','벌당번'].includes(t))){
    const range=duty.lines.find(l=>l.startsWith('벌당번은 '))?.match(/^벌당번은 (.+)부터 (.+)까지 근무한다$/);
    const winter=duty.lines.find(l=>l.startsWith('동계기간 벌당번은 '))?.match(/벌당번은 (.+)로 대체 가능하다/);
    if(range&&winter)return {graphic:{kind:'range',title:'벌당번 근무 시간',
      rows:[['시작',range[1].replace('첫팀','첫 팀')],['종료',range[2].replace('막팀','막 팀')]],
      note:'겨울에는 '+winter[1]+'로 대신할 수 있어요.'},support:[duty]};
  }
}
