# 코디 피팅

상의·하의·신발의 사진을 한 벌로 모아 코디를 미리 보고, 코디를 저장·공개·좋아요·가져오기 할 수 있는 웹서비스입니다. (웹서비스설계 Term Project)

- 쇼핑몰에서 찾은 옷의 이미지 주소를 붙여 넣거나 예시 상품을 골라 상의·하의·신발을 담으면, "코디 정보"에 옷 사진과 가격, 상품 링크, 합계가 나란히 정리됩니다.
- 무신사 이미지 주소를 넣으면 상품 링크가 자동으로 채워집니다. 가격은 직접 입력합니다.
- (선택) 저장한 코디의 옷 사진들로 흰 배경의 마네킹이 그 옷을 입은 사진을 Gemini 이미지 모델로 만들어 볼 수 있습니다. API 키를 넣어야 켜집니다.
- 코디는 `초안 → 공개 → 숨김` 상태를 따르며, 상태 변경과 권한은 모두 서버가 검사합니다.

## 사용 기술

| 영역 | 기술 |
| --- | --- |
| 백엔드 | Spring Boot 4.2, Java 17(소스 호환), Spring Security(JWT, 상태 없음), Spring Data JPA |
| DB | 개발 H2(파일, `backend/data/`), 테스트 H2(메모리), 배포 환경변수로 지정하는 DB(`DB_URL`) |
| 프론트엔드 | React 19, TypeScript, Vite, React Router, Vitest + Testing Library |
| 테스트 | JUnit 5, MockMvc, Mockito, Vitest |

## 화면 구성

- 첫 화면(`/`)은 서비스 소개 페이지입니다. 상의·하의·신발 사진이 하나씩 나온 뒤 사라지고 그 옷을 입은 마네킹 사진이 나타나는 애니메이션, 인기 공개 코디(룩북), 이용 방법 3단계, 자주 묻는 질문이 있습니다. 공개 코디 목록은 `/outfits`입니다. 로그인하지 않아도 소개, 목록, 코디 상세를 볼 수 있고, 오른쪽 위에 `로그인` 버튼이 있습니다.
- 화면은 흑백 위주(검정 알약 버튼, 흰 바탕, 옅은 회색 면)이고, 카드는 옷 사진 중심에 호버 때만 그림자가 나타납니다. 인기 코디 카드는 화면에 들어올 때 부드럽게 나타납니다. OS의 "동작 줄이기" 설정을 켜면 움직임이 모두 꺼집니다.
- 목록은 `최신순/인기순`(`GET /api/outfits/public?sort=latest|popular`)으로 정렬하고, 헤더 아래 `전체/상의/하의/신발` 줄로 그 종류가 들어간 코디만 거릅니다(불러온 목록 안에서 거름). 카드에는 옷 가격 합계, 3일 안에 올라온 코디의 `NEW`가 보입니다.
- 코디 만들기의 상품 패널에는 `무신사에서 찾기`(새 탭으로 무신사 검색)와 `이미지 주소로 상품 추가`가 있습니다. 쇼핑몰에서 복사한 이미지 주소(https)만 있으면 되고, 상품명·가격·링크는 선택입니다. 상품명을 비우면 "상의 상품"처럼 붙고, 가격을 넣으면 총액에 반영됩니다. 직접 추가한 상품은 이 브라우저에 최근 30개까지 남아 다음에도 목록 맨 위에 보입니다.
- 편집 중인 제목과 옷은 바뀔 때마다 브라우저 탭에 임시 저장됩니다. 저장하다 로그인이 만료되거나 서버 오류가 나도 내용이 남고, 서버에 저장되면 지워집니다.
- 코디 만들기(상품 목록 포함), 내 코디, 좋아요, 가져오기, AI 합성은 로그인이 필요합니다. 비로그인 상태에서 누르면 로그인 화면으로 이동하고, 끝나면 원래 화면으로 돌아옵니다.
- 서버는 비로그인 요청에 `GET /api/outfits/public`과 공개 상태 코디의 `GET /api/outfits/{id}`만 허용합니다. 초안·숨김 코디는 비로그인에게 404로 보입니다.
- 본문은 운영체제의 기본 한글 글꼴(Windows 맑은 고딕, macOS Apple SD 산돌고딕)을 써서 글꼴을 내려받지 않습니다. 첫 화면 큰 제목만 Hahmlet(700, SIL OFL 1.1)을 쓰며, 그 한 줄의 글자만 잘라(약 3KB) `frontend/src/assets/fonts`에 넣어 두었습니다.

## 프로젝트 구조

프론트와 백엔드 모두 같은 기능 이름(`user`, `outfit`, `catalog`, `ai`)으로 폴더를 나눴습니다. 한 기능을 고치려면 양쪽에서 같은 이름의 폴더를 열면 됩니다. 테스트 폴더도 같은 모양입니다.

```
frontend/src/
  main.tsx, App.tsx     시작점, 주소별 화면 연결
  api.ts                서버 호출과 주고받는 데이터 모양
  LandingPage.tsx       첫 화면(소개)
  HeroLook.tsx          첫 화면 위쪽 애니메이션(옷 세 벌 → 옷 입은 마네킹)
  user/                 로그인·가입, 로그인 상태
  outfit/               코디 편집·보기·내 코디·공개 코디 화면, 코디 사진·정보 표시, 코디 계산
  catalog/              상품 고르기 패널(예시 상품, 이미지 주소로 추가)
  ai/                   AI 합성 패널
frontend/tests/         위와 같은 폴더 구조의 테스트

backend/src/fitting/
  FittingApplication    서버 시작점
  user/                 가입·로그인, JWT
  outfit/               코디 저장·공개·숨김·좋아요·가져오기 (규칙은 OutfitService)
  catalog/              예시 상품 목록, 외부 이미지 중계
  ai/                   Gemini 합성, 하루 횟수 제한
  common/               공통 오류 응답, 로그인 사용자 확인
  config/               보안 설정, 예시 계정 만들기, 화면 주소 처리
backend/resources/      application.yml, 예시 상품 사진(static/demo)
backend/test/fitting/   위와 같은 폴더 구조의 테스트

scripts/    build.sh(단일 jar 빌드), smoke.mjs(배포 후 점검)
docs/       설계 문서, 구현 계획, 보고서, 시연 대본
```

백엔드는 Java 기본 위치(`src/main/java/com/fitting/...`) 대신 `backend/build.gradle`의 `sourceSets`로 짧은 경로를 씁니다.

## 실행 방법

필요한 것: JDK 17 이상, Node.js 20 이상. 처음 받았을 때 한 번만 `frontend`에서 `npm install`을 실행합니다.

### 개발 모드 (터미널 2개)

백엔드(8080)와 프론트(5173)를 따로 켜고, 브라우저에서 `http://localhost:5173`을 엽니다. 프론트는 `/api`, `/demo` 요청을 8080으로 넘깁니다.

**Windows PowerShell**

```powershell
# 터미널 1: 백엔드 (두 비밀번호를 주면 user1·user2·admin 예시 계정이 만들어짐)
cd backend
$env:SEED_USER_PASSWORD='demo-pass-1234'; $env:SEED_ADMIN_PASSWORD='admin-pass-1234'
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
SEED_USER_PASSWORD=demo-pass-1234 SEED_ADMIN_PASSWORD=admin-pass-1234 ./gradlew bootRun
```

```bash
# 터미널 2: 프론트
cd frontend
npm install
npm run dev
```

- 로그인: `user1` / `demo-pass-1234` (관리자는 `admin` / `admin-pass-1234`). 위 비밀번호는 로컬 예시이며, 배포 때는 다른 값을 씁니다.
- AI 합성까지 켜려면 백엔드를 켜기 전에 같은 터미널에서 `$env:GEMINI_API_KEY='<내 키>'`(macOS/Linux는 `export GEMINI_API_KEY=<내 키>`)를 넣습니다. 키는 저장소나 채팅에 붙여 넣지 않습니다.
- 끄기: 각 터미널에서 `Ctrl + C`. 코드를 바꾼 뒤 백엔드는 다시 켜야 반영되고, 프론트는 저장하면 바로 반영됩니다.
- DB를 처음 상태로 되돌리기: 백엔드를 끄고 `backend/data` 폴더를 지운 뒤 다시 켭니다.

### jar 하나로 실행 (배포와 같은 방식)

화면과 API를 8080 하나로 서빙합니다. 빌드 스크립트는 bash용이라 Windows에서는 Git Bash에서 실행합니다.

```bash
bash scripts/build.sh
```

```powershell
$env:SEED_USER_PASSWORD='demo-pass-1234'; $env:SEED_ADMIN_PASSWORD='admin-pass-1234'
java -jar backend/build/libs/backend-0.0.1-SNAPSHOT.jar
```

브라우저에서 `http://localhost:8080`을 엽니다. 운영 설정(`prod`)으로 켜는 방법은 아래 "배포"에 있습니다.

## 환경변수

값은 저장소에 올리지 않습니다. 실행 환경의 환경변수로 넣거나 `.env`에 적습니다(`.env`는 `.gitignore`에 들어 있습니다).

| 이름 | 필수 | 설명 |
| --- | --- | --- |
| `JWT_SECRET` | 운영 필수 | JWT 서명 키, 32바이트 이상. 개발 기본값은 운영에서 쓰지 않습니다. |
| `JWT_EXPIRES_MINUTES` | 아니오 | 로그인 유지 시간(분), 기본 60 |
| `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` | 운영 필수 | 운영(`prod`) 프로필의 DB 연결 정보 |
| `SEED_USER_PASSWORD`, `SEED_ADMIN_PASSWORD` | 아니오 | 설정하면 시작할 때 `user1`, `user2`(일반), `admin`(관리자) 계정을 만듭니다. |
| `GEMINI_API_KEY` | 아니오 | AI 합성용 Gemini API 키([Google AI Studio](https://aistudio.google.com)에서 발급). 이미지 생성 모델은 무료 등급이 없어 결제 설정(최소 선결제)이 필요합니다. 없으면 기능이 꺼집니다. |
| `GEMINI_MODEL` | 아니오 | 사용할 모델 이름. 비우면 기본값(`gemini-nano-banana-2.1`). 모델 이름은 자주 바뀌므로 공식 문서로 확인하세요. |
| `GEMINI_DAILY_LIMIT` | 아니오 | 사용자당 하루 AI 합성 횟수, 기본 5 |
| `PORT` | 아니오 | 서버 포트, 기본 8080 |

## DB 초기화와 예시 데이터

- 마이그레이션 도구 없이 엔티티로 테이블을 만듭니다. 개발(H2 파일 `backend/data/fitting`)은 서버를 껐다 켜도 계정과 코디가 남고, 처음부터 다시 하려면 `backend/data` 폴더를 지우면 됩니다. 운영도 `ddl-auto: update`입니다.
- 예시 데이터(시드)는 서버가 시작할 때 자동으로 들어갑니다. 계정은 `SEED_*` 비밀번호가 설정된 경우에만, 예시 상품 3개(상의·하의·신발 각 1개)는 상품 테이블이 비어 있을 때만 만듭니다. 계정이 만들어졌고 코디가 하나도 없으면 공개 코디 3개도 넣어 공개 목록이 비어 보이지 않게 합니다. 이미 있으면 건드리지 않습니다.
- 예시 상품은 무신사 상품 3개이고, 사진(`backend/resources/static/demo/`)의 저작권은 각 브랜드와 무신사에 있습니다. 수업 과제 시연용으로만 쓰며, 이름·가격은 2026-12-07 무신사 판매가 기준입니다.
  - 상의: 이지스티치 다이렉션 기모 맨투맨 — https://www.musinsa.com/products/7675619
  - 하의: 다이브인 루즈드 와이드 플레어 데님 팬츠 — https://www.musinsa.com/products/7242243
  - 신발: 킨치 PIMO 샌드 — https://www.musinsa.com/products/5110946
- 첫 화면의 옷 입은 마네킹 사진(`frontend/public/look/worn.webp`)은 위 세 상품을 입힌 마네킹 이미지입니다. 만든 방법과 마네킹 원본의 출처: [만든 방법·출처 기재]

## 배포 (JCloud)

1. 빌드: 저장소 루트에서 `bash scripts/build.sh` — 프론트를 빌드해 백엔드 정적 자원으로 복사하고 `backend/build/libs/backend-0.0.1-SNAPSHOT.jar`를 만듭니다. jar 하나가 화면과 API를 함께 서빙합니다.
2. 실행: `SPRING_PROFILES_ACTIVE=prod java -jar backend-0.0.1-SNAPSHOT.jar` (PowerShell은 `$env:SPRING_PROFILES_ACTIVE='prod'; java -jar backend-0.0.1-SNAPSHOT.jar`, 위 환경변수 필요)
3. 확인: 다른 기기에서 `https://<JCloud 주소>/api/health`가 `{"status":"UP"}`인지, `/login`을 직접 열어도 앱이 뜨는지 봅니다. 이어서 아래 명령으로 주요 규칙을 한 번에 점검합니다.

```bash
node scripts/smoke.mjs https://<JCloud 주소> <SEED_USER_PASSWORD> <SEED_ADMIN_PASSWORD>
```

> JCloud의 실제 배포 절차(업로드 방법, 지원 DB)와 최종 주소는 팀이 수업 안내를 확인한 뒤 이 절에 적습니다. (아직 미확정)

## 테스트

**Windows PowerShell**

```powershell
cd backend; .\gradlew.bat test       # 128개: 인증, 코디 상태 전이, 권한, 중복, 트랜잭션, 상품 목록, 이미지 중계, AI 합성
```

```powershell
cd frontend; npm test -- --run        # 96개: API 클라이언트, 로그인·가입, 편집·공개·좋아요·가져오기 화면, 코디 정보 목록
```

```powershell
cd frontend; npm run lint             # 코드 검사(oxlint)
```

**macOS / Linux**

```bash
cd backend && ./gradlew test
cd frontend && npm test -- --run
```

서버가 켜져 있을 때 주요 규칙 19개를 한 번에 점검합니다(예시 계정 비밀번호 필요).

```bash
node scripts/smoke.mjs http://localhost:8080 demo-pass-1234 admin-pass-1234
```

## AI 합성 켜기

1. [Google AI Studio](https://aistudio.google.com)에서 API 키를 발급하고 결제를 설정합니다.
2. 백엔드를 켤 때 `GEMINI_API_KEY`를 환경변수로 넣습니다. 서버가 Gemini를 대신 호출하므로 키는 브라우저에 노출되지 않습니다.
3. 코디를 저장한 뒤 편집 화면이나 코디 보기 화면의 **AI 합성 미리보기** 버튼을 누릅니다. 생성된 그림은 서버에 저장되지 않고 한 번만 돌려줍니다.
4. 사용자당 하루 횟수 제한(`GEMINI_DAILY_LIMIT`)이 있고, 실패한 요청은 횟수에 포함되지 않습니다. 실패해도 코디 편집은 그대로 쓸 수 있습니다.

> 실제 키로는 아직 검증하지 못했습니다(요청·응답 형식은 공식 문서 기준). 키를 넣은 뒤 한 번 눌러 확인하세요. 형식이 다르면 `GeminiImageClient` 한 곳만 고치면 됩니다.

## 주요 규칙 요약

- 코디 상태: `DRAFT → PUBLISHED ⇄ HIDDEN`. 수정은 초안에서만, 삭제는 초안이나 숨긴 코디만(공개 중이면 먼저 숨겨야 함, 좋아요 기록도 함께 삭제), 공개는 옷이 1개 이상일 때만, 숨김은 소유자 또는 관리자가 공개 상태에서만 할 수 있습니다. 숨긴 코디는 소유자가 직접 숨긴 경우에만 소유자가 다시 공개할 수 있고, 관리자가 숨긴 코디는 되돌릴 수 없습니다.
- 좋아요: 남의 공개 코디에만, 사용자당 한 번(DB 유니크 제약 + 서버 검사). 가져오기는 한 트랜잭션으로 복사되며 중간에 실패하면 전부 되돌아갑니다.
- AI 합성: 볼 수 있는 코디만(404), 옷이 1개 이상(409), 사용자당 하루 횟수 제한(429), 키 없음(503), 외부 API 실패(502).
- 오류 응답은 `{ "code": "...", "message": "..." }` 형식이고 상태 코드는 400(입력 오류) / 401(로그인 필요) / 403(권한 없음) / 404 / 409(상태·중복 충돌) / 429(횟수 초과) / 502·503(외부 서비스)입니다.

보고서 원고는 `docs/report.md`(제출용 PDF는 여기서 만듭니다), 시연 영상 대본은 `docs/demo-script.md`에 있습니다.
