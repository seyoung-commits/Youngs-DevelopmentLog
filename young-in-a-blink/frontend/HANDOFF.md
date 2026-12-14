> **2026-12-14 갱신** · 아래는 12월 8일의 초기 인수인계 기록이다. 현재 실행법과 기능은 [서버 안내](../README.md)와 [게임 안내](DREAM.md)를 먼저 확인한다. 현재 UI는 React JSX 기반 오리와 알람시계 버전이며, 기본 local 프로필은 파일 DB에 계정을 저장한다. 월드 3과 기록 모드는 구현됐다.
# In a Blink 프론트엔드 인수인계

> claude.ai 대화에서 정리한 내용 (2026-12-08, 백엔드 커밋 `dba42ce` 기준).
> Claude Code에서 이 파일을 먼저 읽고 시작한다. 규칙·화면이 이 문서와 노션이 다르면 **노션이 우선**이다 (사용자가 계속 갱신한다).

## 역할과 결정 사항

- 사용자는 백엔드(Spring)를 맡고, Claude는 프론트엔드 디자인과 구현을 맡는다.
- 스택: **React + Vite + TypeScript**, 위치는 `young-in-a-blink/frontend`. 노션 방침대로 백엔드와 별도 프로젝트로 둔다.
- Git 저장소 루트는 `C:\youngs` (원격 `seyoung-commits/Youngs-DevelopmentLog`).
- 개발 중 연결: Vite dev server에서 `/api`를 `http://localhost:8080`으로 프록시한다. 브라우저에는 같은 출처로 보이므로 세션 쿠키와 CSRF가 그대로 동작하고 CORS 설정이 필요 없다.
- 실제 배포 방식(빌드 결과를 Spring `static`에 넣을지, 따로 띄울지)은 미정. 따로 띄우면 백엔드에 CORS와 `SameSite=None` 설정이 필요하다.

## 문서 (노션 "눈깜빡할새")

- 홈: https://app.notion.com/p/42fd9c59962780448c5dd3eb1fa221b1
- 게임 규칙 명세서: https://app.notion.com/p/42fd9c5996278129bc0ccc3762071ace
- 화면 정의서: https://app.notion.com/p/42fd9c599627816eb706c795c3a49640
- 아키텍처 · API 명세서: https://app.notion.com/p/42fd9c5996278171a2cbeaf9751e177e
- 기록 모드 · 점수와 순위: https://app.notion.com/p/42fd9c59962781aaa2d4c5bc83d95963
- 테스트 · 플레이테스트: https://app.notion.com/p/42fd9c59962781a081a0d295ba4c68be
- 개발 진행 현황: https://app.notion.com/p/42fd9c59962781e2932ed8f397bf7e9f

## 용어

- **라운드**: 지도에 표시되는 `1-1` 같은 단위. 코드에서는 stage.
- **판**: 불빛 순서 한 세트. 코드에서는 play. 일반 라운드는 3판, 보스는 5판을 연속으로 통과하면 클리어.
- 화면 표기 예: `1-1 라운드 · 2/3판`

## 백엔드 실행

- 기본 프로필 `game-only`: DB·인증 없음. 모든 라운드가 열려 있고 클리어는 저장되지 않는다. `/api/auth/**`는 404.
- `mysql` 프로필: 로그인 세션 + CSRF. DB는 `127.0.0.1:3307/in_a_blink`, 비밀번호는 환경변수 `BLINK_DB_PASSWORD`. 스키마는 `backend/database/*.sql`.
- 포트는 Spring 기본값 8080.
- 프론트는 `GET /api/auth/csrf`가 404면 game-only로 판단해 로그인 UI를 숨긴다. 두 프로필 모두에서 동작해야 한다.

## API (현재 구현)

### 인증 (`mysql` 프로필만)

| 요청 | 본문 | 응답 |
| --- | --- | --- |
| `GET /api/auth/csrf` | - | 200 `{headerName, parameterName, token}` |
| `POST /api/auth/register` | JSON `{loginId, nickname, password}` | 201 `{id, loginId, nickname}` / 400 검증 실패 / 409 아이디 중복 |
| `POST /api/auth/login` | form-urlencoded `loginId`, `password` | 204 / 401 |
| `GET /api/auth/me` | - | 200 `{id, loginId, nickname}` / 401 |
| `POST /api/auth/logout` | - | 204 |

- `mysql` 프로필에서는 **모든 POST**(`/api/auth/*`, `/api/games`, `/moves`)에 CSRF 헤더(`headerName: token`)가 필요하다. 없으면 403.
- 로그인·로그아웃하면 CSRF 토큰이 바뀐다. 그 직후 `/api/auth/csrf`를 다시 호출한다.
- 회원가입은 자동 로그인이 아니다. 가입에 성공하면 바로 로그인 요청을 이어서 보낸다.
- 회원가입 400은 어느 필드가 틀렸는지 알려주지 않는다. 같은 규칙으로 프론트에서 먼저 검사한다.
  - `loginId`: `[a-zA-Z0-9_]{3,50}` (서버가 소문자로 저장)
  - `nickname`: 공백이 아니고 40자 이하
  - `password`: 8~128자

### 스토리

`GET /api/story/stages` — 누구나 호출 가능, 로그인 상태면 계정 진행도가 반영된다.

```json
[{"id":"1-1","rule":"CLASSIC","flashCount":2,"boss":false,"nextStageId":"1-2","requiredPlays":3,"cleared":false,"unlocked":true}]
```

- 14개: `1-1`~`1-7`은 CLASSIC(점등 2~8번), `2-1`~`2-7`은 COLOR_SPLIT(4~10번). `1-7`, `2-7`이 보스(5판). `2-7`의 `nextStageId`는 null.
- `mysql` 프로필에서 비로그인이면 `1-1`만 `unlocked: true`로 오지만, 게임 시작은 401이다(로그인 필요).

### 게임

`POST /api/games` `{"stageId":"1-1"}` → 201

```json
{"gameId":"uuid","stageId":"1-1",
 "sequence":[{"cell":5,"color":"ORANGE"},{"cell":5,"color":"ORANGE"}],
 "progress":{"phase":"CLASSIC_INPUT","inputCount":0,"inputTotal":2,"currentPlay":1,"completedPlays":0,"requiredPlays":3}}
```

- `cell`은 1~9, 왼쪽 위부터 행 우선 (`1 2 3 / 4 5 6 / 7 8 9`).
- CLASSIC은 color가 모두 ORANGE. 같은 칸이 연속해서 나올 수 있다.
- 오류: 400 stageId 없음, 401 로그인 필요(mysql), 403 잠긴 라운드, 404 없는 라운드.

`POST /api/games/{gameId}/moves` `{"cell":5}` → 200

```json
{"progress":{"phase":"CLASSIC_INPUT","inputCount":1,"inputTotal":2,"currentPlay":1,"completedPlays":0,"requiredPlays":3},
 "nextStageId":null,"nextSequence":null}
```

- `phase`: `CLASSIC_INPUT` | `RED_INPUT` | `ORANGE_INPUT` | `CLEARED` | `FAILED`
- 판 진행 중에 맞히면 `inputCount`가 1 늘어난다.
- COLOR_SPLIT에서 빨강을 다 맞히면 `phase`가 `ORANGE_INPUT`, `inputCount`는 0, `inputTotal`은 주황 개수가 된다.
- 중간 판 통과: `nextSequence`에 새 시퀀스가 오고 `currentPlay`가 1 늘어난다. `phase`는 다시 `CLASSIC_INPUT`/`RED_INPUT`, `inputCount`는 0. 새 시퀀스를 재생한다.
- 마지막 판 통과: `phase`가 `CLEARED`, `nextStageId`가 온다. 서버는 이때 클리어를 저장한다.
- 오답: `phase`가 `FAILED`이고 이 게임은 끝난다. 다시 하려면 `POST /api/games`로 새 게임(1판부터).
- 오류: 400 cell 범위, 404 게임 없음(서버 재시작으로 사라졌거나 다른 계정의 게임), 409 이미 끝난 게임.
- 에러 응답 본문에 message가 없다(Spring 기본값). 안내 문구는 상태 코드로 정한다.
- 진행 중인 게임을 조회하는 API는 없다. 새로고침하면 그 라운드 1판부터 다시 한다(노션 규칙과 같음).

## 노션에서 확정된 것 (프론트 관련)

- 화면 흐름: 메인(게임 제목, 최고 기록 순위표, 스토리·기록 모드 버튼) → 스토리 지도(월드별 라운드, 보스 위치, 잠금·클리어 상태) → 스토리 플레이 → 결과(다시 하기 / 지도 / 메인).
- 기록 모드: 새 도전 → 기록 플레이(현재 라운드, 누적 점수, 7초 카운트다운, 3×3 판) → 결과(최종 점수, 최고점 경신 여부).
- 월드 이름: 1월드 · 클래식, 2월드 · 색 분리, 3월드 · 동시 점등.
- 스토리 모드에는 입력 시간 제한이 없다.
- 불빛 재생이 끝나야 입력을 연다. 재생 중에는 입력을 막는다.
- 입력할 때는 9칸을 모두 꺼진 상태로 보여준다.
- 색 분리: 재생이 끝나면 배경을 살짝 붉게 하고 "빨간 불빛이 켜졌던 순서대로 누르세요"를 표시한다. `ORANGE_INPUT` 응답이 오면 배경을 옅은 주황으로 바꾸고 "주황 불빛이 켜졌던 순서대로 누르세요"를 표시한다.
- 깜빡임 초안: 켜짐 500ms / 꺼짐 200ms, 색 전환 안내 600ms. 같은 칸이 연속으로 켜질 때 구분되는지 플레이테스트로 조정하므로 **상수를 한 곳에 모아 둔다**.
- 키보드: `Q W E / A S D / Z X C`를 3×3 칸에 대응한다(PC). 모바일은 터치. 동시 점등이 나오기 전부터 넣어 둔다.
- **디자인 방향: 네온 아케이드** (2026-12-08 확정). 검은 배경, 고대비 불빛과 번짐, 고정폭 글꼴로 숫자·라운드 표기. 색은 `src/style.css` 맨 위 변수에 모아 둔다: 시안(UI 강조), 마젠타(보스), 주황·빨강(불빛 전용). 불빛 칸에는 전환 효과를 넣지 않는다(같은 칸 연속 점등 구분).

## 아직 백엔드에 없는 것 (프론트는 자리만 잡아 둔다)

- 기록 모드 API, 최고 기록·순위 API → 메인 순위표와 기록 모드 화면은 API가 생기면 연결한다.
- 3월드 동시 점등 → 백엔드의 다음 작업.

## 백엔드에 제안한 것 (사용자와 아직 확정 전)

1. **동시 점등 형식**: 시퀀스 항목은 `{cells:[2,5], color}`, 입력은 `{cells:[2,5]}`. 두 칸이 100ms 안에 눌리고 눌린 상태가 겹쳤는지는 서버가 볼 수 없으므로(두 요청의 도착 간격도 네트워크 따라 흔들림) 프론트가 판단해서 묶어 한 번에 보낸다. 허용 간격은 게임 시작 응답의 `simultaneousWindowMs`로 받는 것을 제안했다.
   - 프론트 구현 아이디어: 누른 시각을 기록하고, 다른 칸이 100ms 안에 눌렸는데 첫 칸이 아직 눌려 있으면 한 묶음으로 보낸다. 아니면 첫 칸을 단독으로 보낸다(떼는 순간 또는 100ms가 지난 순간). 정답 구조를 몰라도 동작한다.
2. **기록 모드 7초**: 7초는 재생이 끝난 뒤부터 센다. 서버가 켜짐·꺼짐 시간을 정해 응답에 넣고(서버가 재생 종료 시각을 계산), 남은 시간이나 마감 시각도 응답에 넣으면 프론트 카운트다운이 서버 판정과 맞는다.
3. **순위 조회 API는 permitAll**: 메인에서 비로그인 사용자도 순위표를 본다.

## 아직 정하지 않은 것

- **플레이 시작 시 로그인 요구 여부** (노션 플레이테스트 항목): 우선 현재 백엔드대로 `mysql` 프로필에서는 로그인해야 플레이하게 하고, 바꾸기 쉽게 만든다.
- **불빛 다시 보기 허용 여부** (노션 플레이테스트 항목): 우선 끄고, 상수로 켤 수 있게 둔다.
- **배포 방식**.

## 백엔드 참고 (사용자에게 이미 알림)

- `GameRepository`가 끝난 게임을 지우지 않아 메모리에 쌓인다. 서버를 재시작하면 진행 중이던 게임은 404가 나므로 프론트에서 "다시 시작"으로 처리한다.

## 진행 방식 (노션 개발일지의 사용자 규칙)

기능을 검증한 뒤 Git 커밋을 만들고, 노션에 변경 사항·검증 결과·커밋 ID를 남긴다. 커밋과 노션 기록은 사용자가 요청할 때 한다.
