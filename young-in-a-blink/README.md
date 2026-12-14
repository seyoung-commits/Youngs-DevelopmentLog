# 눈깜빡할새 · 딱 5분만 더!

알람시계가 거울 안에서 춤을 춘다. 불빛을 기억하고 잠옷 오리의 차례에 똑같이 눌러 알람을 끄는 3×3 메모리 게임이다.

## Windows에서 시작하기

JDK 21과 Node.js 24, npm을 사용한다. 처음 빌드할 때는 의존성을 내려받을 인터넷 연결이 필요하다.

1. 이 폴더의 `start-game.cmd`를 실행한다. 통합 JAR가 없으면 테스트와 빌드가 먼저 실행된다.
2. 서버 창에 `Started InABlinkApplication`이 나오면 [게임 열기](http://127.0.0.1:8080).
3. 화면 위의 **로그인 · 회원가입**에서 회원가입을 선택한다. 가입 후 바로 로그인된다.
4. 다시 접속하면 상단의 내 닉네임에서 진행도, 최고 점수, 닉네임 변경과 로그아웃을 이용한다.
5. 종료하려면 서버 창에서 Ctrl+C를 누른다. 업데이트를 받은 뒤에는 서버를 종료하고 `build-game.cmd`를 실행한 다음 다시 시작한다.

## 계정과 데이터

- 아이디는 영문·숫자·밑줄 3~50자이고 대소문자를 구분하지 않는다. 비밀번호는 8~128자다.
- 닉네임은 공백만으로 만들 수 없고 최대 40자다. 같은 닉네임을 써도 진행도는 회원 번호별로 분리된다. 순위표에 닉네임이 공개되므로 개인정보는 넣지 않는다.
- 기본 local 프로필은 현재 OS 사용자 홈의 `.in-a-blink/dream.mv.db`에 H2 파일로 저장한다. 서버를 끄고 해당 폴더를 백업한다. 저장 위치는 BLINK_LOCAL_DB로 변경할 수 있다. 외부 TCP 데이터베이스 서버나 DB 관리 화면을 열지 않는다.
- 웹 계정에는 클리어한 라운드, 최고 점수, 통과 라운드 수와 달성 시각을 저장한다. 플레이 중인 판과 로그인 세션은 서버 재시작 시 종료된다. 단독 HTML에서 획득한 기록과 계정 데이터는 분리된다.
- 신규 비밀번호는 개별 16바이트 무작위 솔트와 PBKDF2-HMAC-SHA256 600,000회로 처리한다. 기존 Spring 5.8 기본 PBKDF2 형식도 검증한다. [OWASP 비밀번호 저장 가이드](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
- 로그인은 서버 세션과 HttpOnly 쿠키를 사용한다. 변경 요청은 CSRF 토큰이 필요하다. 단일 서버에서 IP당 가입·로그인 요청을 분당 합계 20회로 제한한다.

## 개발 및 테스트

서버와 UI를 따로 개발할 때는 backend 폴더에서 `gradlew.bat bootRun`, frontend 폴더에서 `npm ci` 후 `npm run dev`를 실행한다. Vite의 /api 요청은 기본적으로 로컬 8080 포트에 전달된다. 통합 빌드에서는 Vite 서버가 필요 없다.

```powershell
cd frontend
npm ci
npm test
npm run build
cd ../backend
.\gradlew.bat test bootJar -PwithWeb
java -jar build/libs/duck-dream.jar --spring.profiles.active=local
```

- 테스트는 메모리 H2에서 실행하며 사용자 저장 파일에 접근하지 않는다.
- MySQL을 쓰려면 backend/database의 01~03 SQL로 별도 DB를 준비하고 BLINK_DB_URL, BLINK_DB_USER, BLINK_DB_PASSWORD를 환경에서 설정한다. JAR 실행 시 `--spring.profiles.active=mysql`을 사용한다. local 데이터는 자동으로 이전되지 않는다.
- 기존 game-only 프로필과 [단독 HTML 빌드](frontend/DREAM.md)도 남아 있다. 계정 저장은 local과 mysql에서만 제공한다.

## 운영 전 확인

현재 서버는 127.0.0.1에만 바인딩한다. 외부 공개 전 HTTPS와 BLINK_SECURE_COOKIE=true, 프록시 신뢰 범위 및 요청 제한, 운영 DB 권한과 백업 복구를 별도 점검한다. 진행 중인 게임은 프로세스 메모리에 있으므로 서버를 여러 대로 늘리기 전에는 세션과 게임 상태 공유 방식이 필요하다. 기록 모드는 시범 종료를 클라이언트의 ready 요청으로 알리므로 공개 경쟁용 검증은 추가 검토가 필요하다.
