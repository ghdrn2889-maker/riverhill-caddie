# 캐디 클립 재생 시뮬레이터

Node.js와 Playwright의 Chromium이 있는 개발 환경에서 프로젝트 루트를 기준으로 실행한다. Edge를 쓰면 PowerShell에서 `$env:BROWSER_CHANNEL='msedge'`를 설정한다. Playwright가 별도 디렉터리에 설치된 경우 해당 node_modules를 NODE_PATH로 지정한다.

```sh
node scripts/simulate-clip.mjs --runs=4 --seed=3741 --out=results.json --artifacts=failures
node scripts/test-clip-viewport.mjs
node scripts/test-news-detail.mjs
```

시뮬레이터는 공개 화면 코드 두 파일을 로드한다. 브라우저 요청은 로컬에서 응답하며 회원 계정, 실제 댓글, 유튜브 API 키가 필요 없다. 500개의 합성 영상 데이터와 플레이어 대역으로 오류 응답, 지연, 요청 누락을 발생시킨다. 화면 배치, 스크롤, 뒤로가기, 터치, 다이얼로그, 브라우저 전체화면은 실제 브라우저가 처리한다. 기기 회전과 백그라운드 전환은 화면 크기와 이벤트를 바꿔 모의 처리한다. 별도 viewport 검사는 광장에서 진입해 플레이어가 실제로 터치 가능한지 확인한다.

## 실패한 경로 재실행

결과의 stats.seed, results[].index, results[].name을 아래 옵션에 넣는다. index 0부터 3까지 차례로 360px 설치형, 390px 일반 탭, 320px 설치형, 430px 일반 탭이며 4부터 반복된다. 동일한 시드와 실행 번호는 같은 동작 순서를 만든다. 시스템 부하에 따라 시간 차이가 있을 수 있다.

```sh
node scripts/simulate-clip.mjs --case=saveScroll --index=0 --seed=3741 --runs=1 --out=replay.json
node scripts/simulate-clip.mjs --case=deep,drag --index=0 --runs=1 --ref=16358c5
node scripts/simulate-clip.mjs --case=mix --seed=8000 --runs=8
```

--ref 옵션은 지정한 커밋의 public/news.js와 public/news.css만 읽는다. 작업 파일은 변경하지 않는다. --artifacts 옵션은 실패할 때만 스크린샷을 남긴다. 검사 실패 시 프로세스 종료 코드는 1이다.

## 판독

- steps의 snapshot.id는 화면에서 선택한 영상, actual은 대역 플레이어가 실제로 갖고 있는 ID다. frames와 live는 DOM과 살아 있는 플레이어 수를 각각 센다.
- scroll은 목록의 세로 스크롤 거리이고 top은 영상의 화면상 상단 위치다. 재생 중 top이 큰 음수이면 영상이 화면 밖으로 밀렸다.
- depth와 expected는 브라우저 방문 기록과 앱 내 이동 단계다. inert는 재생 중 뒤쪽 목록의 입력 차단 여부다.
- 전체 통과는 모의 조건에 한정된다. 배포 전에는 실기기나 가상 기기에서 실제 영상 재생과 방향 전환을 따로 확인한다.
