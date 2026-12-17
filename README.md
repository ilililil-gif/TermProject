# 코디 피팅

상의·하의·신발의 사진을 한 벌로 모아 코디를 미리 보고, 저장·공개·좋아요·가져오기를 할 수 있는 웹서비스입니다. (웹서비스설계 Term Project)

- 코디는 `임시저장 → 공개 또는 비공개` 상태를 따르고, 상태 변경과 권한은 모두 서버가 검사합니다.
- 관리자는 공개 코디를 숨기거나 다시 공개할 수 있습니다.
- (선택) `GEMINI_API_KEY`를 넣으면 마네킹이 그 옷을 입은 AI 사진을 만들 수 있습니다. 없으면 이 기능만 꺼집니다.

## 사용 기술

| 영역 | 기술 |
| --- | --- |
| 백엔드 | Spring Boot 4.2, Java 17(소스 호환), Spring Security(JWT), Spring Data JPA |
| DB | H2 (개발·배포는 파일, 테스트는 메모리) |
| 프론트엔드 | React 19, TypeScript, Vite, React Router |
| 테스트 | JUnit 5, MockMvc, Mockito, Vitest, Testing Library |

폴더: `backend/`(서버), `frontend/`(화면), `scripts/`(빌드·점검), `docs/`(보고서). 백엔드 소스는 `backend/src/fitting`, 테스트는 `backend/test/fitting`입니다.

## 실행 방법

필요한 것: JDK 17 이상, Node.js 20 이상.

백엔드(8080)와 프론트(5173)를 터미널 2개에서 따로 켜고 `http://localhost:5173`을 엽니다.

**Windows PowerShell**

```powershell
# 터미널 1: 백엔드
cd backend
$env:SEED_USER_PASSWORD='<사용자 비밀번호>'; $env:SEED_ADMIN_PASSWORD='<관리자 비밀번호>'
.\gradlew.bat bootRun
```

```powershell
# 터미널 2: 프론트
cd frontend
npm install
npm run dev
```

**macOS / Linux**

```bash
# 터미널 1: 백엔드
cd backend
SEED_USER_PASSWORD='<사용자 비밀번호>' SEED_ADMIN_PASSWORD='<관리자 비밀번호>' ./gradlew bootRun
```

```bash
# 터미널 2: 프론트
cd frontend
npm install
npm run dev
```

jar 하나로 실행(배포와 같은 방식, 빌드는 Git Bash에서):

```bash
bash scripts/build.sh
```

```powershell
$env:SEED_USER_PASSWORD='<사용자 비밀번호>'; $env:SEED_ADMIN_PASSWORD='<관리자 비밀번호>'
java -jar backend/build/libs/backend-0.0.1-SNAPSHOT.jar
```

## 환경변수

값은 저장소에 올리지 않습니다. 서버는 `.env` 파일을 자동으로 읽지 않습니다. 예시는 `.env.example`에 있습니다.

| 이름 | 필수 | 설명 |
| --- | --- | --- |
| `JWT_SECRET` | 운영 필수 | JWT 서명 키, 32바이트 이상 |
| `JWT_EXPIRES_MINUTES` | 아니오 | 로그인 유지 시간(분), 기본 60 |
| `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` | 운영 필수 | 운영(`prod`) DB 연결 정보 |
| `SEED_USER_PASSWORD`, `SEED_ADMIN_PASSWORD` | 아니오 | 주면 예시 계정과 예시 코디를 만듭니다 |
| `GEMINI_API_KEY` | 아니오 | AI 기능용 키([Google AI Studio](https://aistudio.google.com), 결제 설정 필요) |
| `GEMINI_MODEL` | 아니오 | 모델 이름, 기본 `gemini-nano-banana-2.1` |
| `GEMINI_DAILY_LIMIT` | 아니오 | 사용자당 하루 AI 횟수, 기본 5 |
| `GEMINI_TOTAL_DAILY_LIMIT` | 아니오 | 서버 전체 하루 AI 횟수, 기본 100 |
| `PORT` | 아니오 | 서버 포트, 기본 8080 |

## DB 초기화와 예시 데이터

- 마이그레이션 도구 없이 엔티티로 테이블을 만듭니다. 개발 DB는 `backend/data/`에 저장되고, 처음 상태로 되돌리려면 서버를 끄고 이 폴더를 지웁니다.
- 예시 데이터는 서버를 켤 때 자동으로 들어갑니다.
  - 상품 12개
  - `SEED_*` 비밀번호를 준 경우: 일반 계정 `user1`·`user2`, 관리자 `admin`, 공개 코디 18개
- 비밀번호는 저장소에 적지 않습니다. 제출용 테스트 계정은 LMS 제출란에 있습니다. 이미 만든 계정의 비밀번호는 바뀌지 않습니다.
- 예시 상품 사진의 저작권은 각 브랜드와 무신사에 있고 수업 시연용으로만 씁니다. 상품 링크 전체는 보고서 5.3에 있습니다.
- 첫 화면의 마네킹 사진은 AI로 생성한 이미지입니다. 큰 제목 글꼴은 Hahmlet(SIL OFL 1.1)입니다.

## 배포 (JCloud)

**접속 주소: http://s.jedutools.io:53072** (HTTPS가 아니므로 시험용 비밀번호만 씁니다)

구성: Ubuntu 26.04, OpenJDK 21, 단일 jar, `prod` 설정, H2 파일 DB(`/home/ubuntu/data`), systemd 서비스.

1. 빌드(내 컴퓨터): `bash scripts/build.sh`
2. Java 설치(서버, 처음 한 번): `sudo apt update && sudo apt install -y openjdk-21-jre-headless`
3. 업로드(내 컴퓨터): `scp -i <키 파일> -P <SSH 포트> backend/build/libs/backend-0.0.1-SNAPSHOT.jar ubuntu@<JCloud 호스트>:~/app.jar`
4. 환경변수(서버, 처음 한 번): `/home/ubuntu/app.env`를 만들고 `chmod 600`

```ini
SPRING_PROFILES_ACTIVE=prod
PORT=8080
JWT_SECRET=<32자 이상 임의 문자열>
DB_URL=jdbc:h2:file:/home/ubuntu/data/fitting
DB_USERNAME=sa
DB_PASSWORD=
SEED_USER_PASSWORD=<사용자 비밀번호>
SEED_ADMIN_PASSWORD=<관리자 비밀번호>
GEMINI_API_KEY=<없으면 비움>
GEMINI_TOTAL_DAILY_LIMIT=20
```

5. 서비스 등록(서버, 처음 한 번): 아래 파일을 `/etc/systemd/system/fitting.service`로 만들고 `sudo systemctl daemon-reload && sudo systemctl enable --now fitting`

```ini
[Unit]
Description=Codi fitting
After=network.target

[Service]
User=ubuntu
WorkingDirectory=/home/ubuntu
EnvironmentFile=/home/ubuntu/app.env
ExecStart=/usr/bin/java -jar /home/ubuntu/app.jar
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

6. 다시 배포: 1·3번 뒤에 `sudo systemctl restart fitting`. 로그는 `sudo journalctl -u fitting -n 30 --no-pager`
7. 확인: 다른 기기에서 `/api/health`가 `{"status":"UP"}`인지 보고, 아래 점검 스크립트를 실행합니다(시험용 코디가 서버에 남습니다).

```bash
node scripts/smoke.mjs http://s.jedutools.io:53072 '<사용자 비밀번호>' '<관리자 비밀번호>'
```

## 테스트

```powershell
cd backend; .\gradlew.bat test       # 200개
```

```powershell
cd frontend; npm test -- --run        # 169개
```

```powershell
cd frontend; npm run lint             # 코드 검사(oxlint)
```

macOS / Linux는 `./gradlew test`를 씁니다.

서버가 켜져 있을 때 주요 규칙 19개를 한 번에 점검합니다.

```bash
node scripts/smoke.mjs http://localhost:8080 '<사용자 비밀번호>' '<관리자 비밀번호>'
```

## 보고서

[docs/report.pdf](docs/report.pdf)
