# 칠판 v2 — 단계와 되돌리기

칠판 = 그날 배치표(1·2·3부)를 하루 한 장(`data/chalk/YYYY-MM-DD.json`)에 모으는 단일 진실원.
코드는 `src/chalk.mjs`. 2026-12-19 시작.

## 언제든 돌아갈 기준점 (시작 전 상태)

| 무엇 | 어디 |
|---|---|
| 코드 | 깃 태그 `pre-chalk-2026-12-19` (원격에도 있음) |
| 서버 자료 전체 + .env | 홈서버 `~/rh-archive/data-pre-chalk-2026-12-19.tgz` |
| 그 전 기준점 | 태그 `baseline-2026-12-19`, `~/rh-archive/data-2026-12-19.tgz` |

## 단계와 단계마다 되돌리는 법

각 단계는 앞 단계가 며칠 동안 틀림없이 맞을 때만 넘어간다.

1. **그림자 (지금)** — 서버가 1분마다 기존 저장소(board-parts-store·lastboard)를 읽어 바뀐 부만 칠판에 적는다.
   기존 저장소·회원 카드·알림·화면에는 아무것도 쓰지 않는다.
   - 끄기: 홈서버 `.env`에 `CHALK_SHADOW=0` → `pm2 restart riverhill --update-env`
   - 흔적 지우기(필요할 때만): `data/chalk/` 폴더. 다른 어디도 이 폴더를 읽지 않는다.
2. **대조** — 모니터 `/api/chalk`: `now`(지금 기존 저장소와 칠판이 같은가)와 `days`(칠판을 다시 쌓아도 같은가).
   모든 부가 며칠 연속 `same:true`·`ok:true` 여야 3단계로 간다. 읽기만 하므로 되돌릴 것 없음.
3. **읽기 전환** (아직 안 함) — 화면들이 `partboard.mjs` 한 곳을 통해 칠판을 읽는다. 스위치 `CHALK_READ=1`.
   - 되돌리기: `CHALK_READ` 를 지우고 재시작 → 즉시 옛 저장소에서 읽는다(옛 저장소는 계속 쓰이고 있으므로 최신).
4. **쓰기 전환** (아직 안 함) — 쓰는 곳(판독·검수 교정·대바·당추·댓글)을 하나씩 칠판 먼저 쓰게.
   옛 저장소는 칠판에서 파생해 계속 써 둔다 → 스위치를 끄면 옛 길이 그대로 이어진다.
   쓰는 곳 하나를 옮길 때마다 스위치 하나, 깃 커밋 하나.

## 완전히 처음으로 (최후 수단)

```
# 노트북
git checkout pre-chalk-2026-12-19 -- src/ public/     # 또는 해당 커밋 revert
# 홈서버 — 판독이 쉬는 틈(claude -p 0개, 마지막 호출 2분 넘음)에만
cd ~/riverhill-caddie && git pull && pm2 restart riverhill riverhill-monitor --update-env
# 자료까지 되돌려야 할 때만(그 뒤 쌓인 기록이 사라짐 — 사용자 확인 후)
tar xzf ~/rh-archive/data-pre-chalk-2026-12-19.tgz -C ~
```
