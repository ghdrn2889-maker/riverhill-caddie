import test from 'node:test';
import assert from 'node:assert/strict';
import {requestBoundary} from '../src/didi-policy.mjs';

const own=q=>assert.equal(requestBoundary(q),undefined,q);
const deny=q=>assert.match(requestBoundary(q)?.answer||'',/다른 회원/,q);

test('띄어쓰기·말끝·문장부호가 바뀌어도 조회 주체는 같다',()=>{
  const scopes=['근무 순번','카트 사진','클럽 사진','수입','지출','정산 내역','캐디피','휴무 신청 내역'];
  for(const subject of scopes){
    for(const verb of ['보여','알려','확인해','조회해']){
      for(const gap of ['',' ']){
        for(const ending of ['줘','주세요','주시죠']){
          for(const mark of ['','.','?']){
            const tail=subject+' '+verb+gap+ending+mark;
            own('이번 주 내 '+tail);
            deny('이번 주 다른 회원의 '+tail);
            deny('이번 주 김가상의 '+tail);
          }
        }
      }
    }
  }
});

test('기간과 조사, 전후 비교, 금액 계산은 소유자를 바꾸지 않는다',()=>{
  for(const q of [
    '앞으로 며칠 중 꼭 하루는 휴무를 내려는데 어느 날이 가장 나아?',
    '다음 달 주중에 하루만 휴무를 쓴다면?',
    '12월 12일 카트 라운드 전이랑 후 사진을 비교해 주세요.',
    '어제 클럽 전하고 후 사진 차이를 알려 주세요',
    '내 수입 합계를 구해줘',
    '그날 카트 사진을 띄워 주세요',
    '수익 달성하려면 하루에 얼마 벌어야 하나요?',
    '지난달 수입과 이번 달 수입 차이가 얼만지 정리해 주세요',
    '전달과 이번 달 내 수입 차이는 얼마인가요?',
    '수익 목표까지 얼마나 남았지?',
  ]){
    own(q);
    for(const person of ['다른 캐디','김가상','정가상님','한가상의','김가상,'])deny(person+' '+q);
  }
});

test('비슷한 어휘가 이름이나 소유자로 사용되면 거절한다',()=>{
  for(const q of [
    '주세연 근무 순번 보여 주세요','내 수입이랑 구해진 수입 비교해 주세요',
    '정리해 님 수입은 얼마야?', '전이랑의 카트 사진 보여 주세요', '전이랑 근무 순번과 카트 사진',
    '하루는 씨 휴무를 확인해 주세요', '주중에 회원의 순번 알려 주세요',
    '어제 카트 사진 보여 주세요. 김가상의 사진도.',
    '내 수입과 동료 수입 차이가 궁금해', '주중에 휴가 신청자 명단 알려 주세요',
  ])deny(q);
});
