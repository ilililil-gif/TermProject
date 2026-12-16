# 코디 피팅

상의·하의·신발의 사진을 한 벌로 모아 코디를 미리 보고, 코디를 저장·공개·좋아요·가져오기 할 수 있는 웹서비스입니다. (웹서비스설계 Term Project)

- 쇼핑몰에서 찾은 옷의 이미지 주소를 붙여 넣거나 예시 상품을 골라 상의·하의·신발을 담으면, "코디 정보"에 옷 사진과 가격, 상품 링크, 합계가 나란히 정리됩니다.
- 무신사 이미지 주소를 넣으면 상품 링크가 자동으로 채워집니다. 가격은 직접 입력합니다.
- (선택) 저장한 코디의 옷 사진들로 흰 배경의 마네킹이 그 옷을 입은 사진을 Gemini 이미지 모델로 만들어 볼 수 있습니다. API 키를 넣어야 켜집니다.
- 코디는 `임시저장 → 공개 또는 비공개` 상태를 따르며, 상태 변경과 권한은 모두 서버가 검사합니다.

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
- 목록은 `최신순/인기순`(`GET /api/outfits/public?sort=latest|popular`)으로 정렬합니다. 카드에는 옷 가격 합계, 만든 날짜(`2026.12.05` 형식, 보는 사람의 시간대 기준), 3일 안에 올라온 코디의 `NEW`가 보입니다. 만든 날짜는 내 코디, 좋아요 보기, 코디 상세(`만든 날 …`)에도 나옵니다.
- 코디 만들기의 상품 패널에는 `무신사에서 찾기`(새 탭으로 무신사 검색)와 `이미지 주소로 상품 추가`가 있습니다. 쇼핑몰에서 복사한 이미지 주소(https)와 상품명, 가격, 상품 링크를 모두 넣어야 합니다. 무신사 이미지 주소는 상품 링크가 자동으로 붙어 링크 칸이 나오지 않습니다. 가격은 총액에 반영됩니다. 직접 추가한 상품은 이 브라우저에 최근 30개까지 남아 다음에도 목록 맨 위에 보입니다.
- 편집 중인 제목과 옷은 바뀔 때마다 브라우저 탭에 임시 저장됩니다. 저장하다 로그인이 만료되거나 서버 오류가 나도 내용이 남고, 서버에 저장되면 지워집니다.
- 로그인하면 오른쪽 위에 내 이름 버튼이 보이고, 누르면 바로 아래에 `코디 만들기`(`/editor`, 로그인 전에는 헤더에 `로그인` 버튼만 있음), `내 정보`(`/me`: 아이디, 닉네임, 회원 구분, 내 코디 수, 받은 좋아요, 좋아요한 코디 수), `내 코디`(`/mine`), `좋아요 보기`(`/likes`: 내가 좋아요한 공개 코디, 최근에 누른 순, `GET /api/outfits/liked`), `착용 사진`(`/pictures`: 저장한 체형에 입힌 AI 체형 피팅 사진)이 열립니다. 좋아요한 뒤 숨겨진 코디는 목록에서 빠집니다.
- 가입할 때 아이디와 별도로 닉네임(특수문자 없이 한글·영문·숫자 2~10자, 대소문자 구분 없이 중복 불가)을 정합니다. 로그인은 아이디로 하고, 화면과 공개 코디에는 닉네임만 보입니다. 닉네임이 생기기 전에 만든 계정은 서버가 시작할 때 아이디가 닉네임이 됩니다. `내 정보`의 닉네임 옆 `변경`에서 같은 규칙으로 바꿀 수 있습니다(`PUT /api/auth/me/nickname`).
- `내 정보`에서 비밀번호 변경(`PUT /api/auth/password`)과 회원 탈퇴(`DELETE /api/auth/me`, 화면 안에서 한 번 더 확인)를 할 수 있습니다. 둘 다 지금 비밀번호를 다시 확인합니다. 탈퇴하면 내 코디(공개 중 포함)와 좋아요가 모두 삭제되고, 남이 이미 가져간 복사본은 남습니다. 비밀번호를 바꿔도 이미 발급된 로그인은 만료 전까지 유지됩니다.
- 로그인·가입·내 정보의 비밀번호 칸 안의 눈 모양 버튼으로 입력한 글자를 확인할 수 있습니다.
- 코디 만들기(상품 목록 포함), 내 정보, 내 코디, 좋아요 보기, 착용 사진, 좋아요, 가져오기, AI 체형 피팅은 로그인이 필요합니다. 비로그인 상태에서 누르면 로그인 화면으로 이동하고, 끝나면 원래 화면으로 돌아옵니다.
- 서버는 비로그인 요청에 `GET /api/outfits/public`과 공개 상태 코디의 `GET /api/outfits/{id}`만 허용합니다. 임시저장·복사·비공개 코디는 비로그인에게 404로 보입니다.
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
  ai/                   AI 체형 피팅 패널
frontend/tests/         위와 같은 폴더 구조의 테스트

backend/src/fitting/
  FittingApplication    서버 시작점
  user/                 가입·로그인, JWT
  outfit/               코디 저장·공개·숨김·좋아요·가져오기 (규칙은 OutfitService)
  catalog/              예시 상품 목록, 외부 이미지 중계
  ai/                   Gemini 피팅, 하루 횟수 제한
  common/               공통 오류 응답, 로그인 사용자 확인
  config/               보안 설정, 예시 계정 만들기, 화면 주소 처리
backend/resources/      application.yml, 예시 상품 사진(static/demo)
backend/test/fitting/   위와 같은 폴더 구조의 테스트

scripts/    build.sh(단일 jar 빌드), smoke.mjs(배포 후 점검)
docs/       보고서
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

- 로그인(예시 계정): 일반 `user1`·`user2`, 관리자 `admin`. 비밀번호는 저장소에 적지 않습니다. 서버를 켤 때 `SEED_*` 환경변수로 정한 값이고, 제출용 테스트 계정은 LMS 제출란에 적습니다. 이미 만들어진 DB는 비밀번호가 바뀌지 않습니다.
- AI 체형 피팅까지 켜려면 백엔드를 켜기 전에 같은 터미널에서 `$env:GEMINI_API_KEY='<내 키>'`(macOS/Linux는 `export GEMINI_API_KEY=<내 키>`)를 넣습니다. 키는 저장소나 채팅에 붙여 넣지 않습니다.
- 끄기: 각 터미널에서 `Ctrl + C`. 코드를 바꾼 뒤 백엔드는 다시 켜야 반영되고, 프론트는 저장하면 바로 반영됩니다.
- DB를 처음 상태로 되돌리기: 백엔드를 끄고 `backend/data` 폴더를 지운 뒤 다시 켭니다.

### jar 하나로 실행 (배포와 같은 방식)

화면과 API를 8080 하나로 서빙합니다. 빌드 스크립트는 bash용이라 Windows에서는 Git Bash에서 실행합니다.

```bash
bash scripts/build.sh
```

```powershell
$env:SEED_USER_PASSWORD='<사용자 비밀번호>'; $env:SEED_ADMIN_PASSWORD='<관리자 비밀번호>'
java -jar backend/build/libs/backend-0.0.1-SNAPSHOT.jar
```

브라우저에서 `http://localhost:8080`을 엽니다. 운영 설정(`prod`)으로 켜는 방법은 아래 "배포"에 있습니다.

## 환경변수

값은 저장소에 올리지 않습니다. 실행 환경의 환경변수로 넣습니다(서버는 `.env` 파일을 자동으로 읽지 않습니다). 배포에 꼭 필요한 항목만 모은 예시 파일은 `.env.example`입니다.

| 이름 | 필수 | 설명 |
| --- | --- | --- |
| `JWT_SECRET` | 운영 필수 | JWT 서명 키, 32바이트 이상. 개발 기본값은 운영에서 쓰지 않습니다. |
| `JWT_EXPIRES_MINUTES` | 아니오 | 로그인 유지 시간(분), 기본 60 |
| `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` | 운영 필수 | 운영(`prod`) 프로필의 DB 연결 정보 |
| `SEED_USER_PASSWORD`, `SEED_ADMIN_PASSWORD` | 아니오 | 운영(prod)에서는 설정하면 시작할 때 `user1`, `user2`(일반), `admin`(관리자) 계정을 만듭니다.  개발도 같아서, 안 주면 예시 계정과 예시 공개 코디가 만들어지지 않습니다. |
| `GEMINI_API_KEY` | 아니오 | AI 체형 피팅용 Gemini API 키([Google AI Studio](https://aistudio.google.com)에서 발급). 이미지 생성 모델은 무료 등급이 없어 결제 설정(최소 선결제)이 필요합니다. 없으면 기능이 꺼집니다. |
| `GEMINI_MODEL` | 아니오 | 사용할 모델 이름. 비우면 기본값(`gemini-nano-banana-2.1`). 모델 이름은 자주 바뀌므로 공식 문서로 확인하세요. |
| `GEMINI_DAILY_LIMIT` | 아니오 | 사용자당 하루 AI 체형 피팅 횟수, 기본 5 |
| `GEMINI_TOTAL_DAILY_LIMIT` | 아니오 | 서버 전체가 하루에 쓸 수 있는 AI 호출 수, 기본 100. 계정을 여러 개 만들어도 넘지 못합니다. |
| `PORT` | 아니오 | 서버 포트, 기본 8080 |

## DB 초기화와 예시 데이터

| 예시 계정 | 아이디 |
|---|---|
| 일반 사용자 | `user1`, `user2` |
| 관리자 | `admin` |

비밀번호는 환경변수 `SEED_USER_PASSWORD`, `SEED_ADMIN_PASSWORD`로 정합니다. 기본값은 없습니다. 개발과 배포 모두 환경변수로만 정하고, 안 주면 예시 계정과 예시 공개 코디가 만들어지지 않습니다. 비밀번호는 저장소 문서에 적지 않으며, 제출용 테스트 계정은 LMS 제출란에 적습니다. 매번 입력하기 번거로우면 Windows에서 `setx SEED_USER_PASSWORD "<값>"`, `setx SEED_ADMIN_PASSWORD "<값>"`로 한 번 등록하고 터미널을 새로 엽니다.

- 마이그레이션 도구 없이 엔티티로 테이블을 만듭니다. 개발(H2 파일 `backend/data/fitting`)은 서버를 껐다 켜도 계정과 코디가 남고, 처음부터 다시 하려면 `backend/data` 폴더를 지우면 됩니다. 운영도 `ddl-auto: update`입니다. 마이그레이션 코드는 없으니, 예전 버전으로 만든 `backend/data`가 있으면 지우고 새로 시작하세요(닉네임이 비어 있거나 분류 값이 달라 오류가 납니다).
- 예시 데이터(시드)는 서버가 시작할 때 자동으로 들어갑니다. 계정은 `SEED_*` 비밀번호가 설정된 경우에만 만들고, 예시 상품 12개(상의 4, 하의 4, 신발 2, 악세서리 2)는 이름이 같은 상품이 없을 때만 넣습니다(예전 DB에도 새 상품이 추가됩니다). 계정이 만들어졌으면 예시 상품을 섞은 공개 코디 18개(user1 9개, user2 9개, 성별·계절·스타일 태그 포함)도 넣어 공개 목록이 비어 보이지 않게 합니다. 같은 제목의 코디가 그 사용자에게 이미 있으면 건드리지 않습니다(예전 DB에도 모자란 코디만 추가되고, 지운 예시 코디는 서버를 다시 켜면 돌아옵니다).
- 예시 상품은 무신사 상품 12개이고, 사진(`backend/resources/static/demo/`)의 저작권은 각 브랜드와 무신사에 있습니다. 수업 과제 시연용으로만 쓰며, 이름·가격은 2026-12-07 무신사 판매가 기준입니다.
  - 상의: 이지스티치 다이렉션 기모 맨투맨 — https://www.musinsa.com/products/7675619
  - 하의: 다이브인 루즈드 와이드 플레어 데님 팬츠 — https://www.musinsa.com/products/7242243
  - 신발: 킨치 PIMO 샌드 — https://www.musinsa.com/products/5110946
  - 두 번째 상품(상의 부클 래글런 크롭 라운드 니트 OATMEAL 49,820원 5507292, 하의 VLAD 원턱 커브드 트랙 스웻 팬츠 25,900원 5367961, 신발 스틱 러기드 화이트 66,750원 3453571)은 누끼를 따서 여백을 잘라 `backend/resources/static/demo/`(`top2.webp`, `bottom2.webp`, `shoes2.webp`)에 넣었습니다. 상품 링크는 이미지 주소의 상품 번호로 만들었으니 실제 상품과 맞는지 확인하세요.
- 첫 화면(`frontend/src/HeroLook.tsx`)에는 상의 부클 래글런 크롭 라운드 니트 OATMEAL(5507292), 하의 다이브인 루즈드 와이드 플레어 데님 팬츠, 신발 킨치 PIMO 샌드가 차례로 나오고, 옷 입은 마네킹 사진(`frontend/public/look/worn.webp`)은 이 세 상품을 입힌 이미지입니다. 오른쪽 아래 출처에는 이 세 상품의 링크가 있습니다. 만든 방법과 마네킹 원본의 출처: [만든 방법·출처 기재]

## 배포 (JCloud)

**접속 주소: http://s.jedutools.io:53072** (서버의 8080 포트에 연결됩니다. HTTPS가 아니므로 시험용 비밀번호만 씁니다.)

구성: Ubuntu 26.04 인스턴스, OpenJDK 21(소스는 Java 17 기준), 단일 jar, `prod` 설정, H2 파일 DB(`/home/ubuntu/data`), systemd 서비스.

1. 빌드(내 컴퓨터): 저장소 루트에서 `bash scripts/build.sh` — 프론트를 빌드해 백엔드 정적 자원으로 복사하고 `backend/build/libs/backend-0.0.1-SNAPSHOT.jar`를 만듭니다. jar 하나가 화면과 API를 함께 서빙합니다.
2. Java 설치(서버, 처음 한 번): `sudo apt update && sudo apt install -y openjdk-21-jre-headless`
3. 업로드(내 컴퓨터): `scp -i <키 파일> -P <SSH 포트> backend/build/libs/backend-0.0.1-SNAPSHOT.jar ubuntu@<JCloud 호스트>:~/app.jar`
4. 환경변수(서버, 처음 한 번): `/home/ubuntu/app.env`를 만들고 `chmod 600`으로 본인만 읽게 합니다. 값은 저장소에 적지 않습니다.

```ini
SPRING_PROFILES_ACTIVE=prod
PORT=8080
JWT_SECRET=<32자 이상 임의 문자열>
DB_URL=jdbc:h2:file:/home/ubuntu/data/fitting
DB_USERNAME=sa
DB_PASSWORD=
SEED_USER_PASSWORD=<사용자 비밀번호>
SEED_ADMIN_PASSWORD=<관리자 비밀번호>
GEMINI_API_KEY=<없으면 비움: AI 기능만 꺼짐>
GEMINI_TOTAL_DAILY_LIMIT=20
```

5. 서비스 등록(서버, 처음 한 번): `/etc/systemd/system/fitting.service`를 만든 뒤 `sudo systemctl daemon-reload && sudo systemctl enable --now fitting`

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

6. 다시 배포: 1·3번 뒤에 서버에서 `sudo systemctl restart fitting`. 로그는 `sudo journalctl -u fitting -n 30 --no-pager`로 봅니다.
7. 확인: 다른 기기에서 `http://s.jedutools.io:53072/api/health`가 `{"status":"UP"}`인지, `/login`을 직접 열어도 앱이 뜨는지 봅니다. 이어서 아래 명령으로 주요 규칙을 한 번에 점검합니다(시험용 코디가 서버에 남습니다).

```bash
node scripts/smoke.mjs http://s.jedutools.io:53072 '<사용자 비밀번호>' '<관리자 비밀번호>'
```

## 테스트

**Windows PowerShell**

```powershell
cd backend; .\gradlew.bat test       # 200개: 인증, 코디 상태 전이, 권한, 중복, 트랜잭션, 상품 목록, 이미지 중계, AI 체형 피팅
```

```powershell
cd frontend; npm test -- --run        # 169개: API 클라이언트, 로그인·가입, 이름 메뉴·내 정보·좋아요 목록, 편집·공개·좋아요·가져오기 화면, 코디 정보 목록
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
node scripts/smoke.mjs http://localhost:8080 '<사용자 비밀번호>' '<관리자 비밀번호>'
```

## AI 체형 피팅 켜기

1. [Google AI Studio](https://aistudio.google.com)에서 API 키를 발급하고 결제를 설정합니다.
2. 백엔드를 켤 때 `GEMINI_API_KEY`를 환경변수로 넣습니다. 서버가 Gemini를 대신 호출하므로 키는 브라우저에 노출되지 않습니다.
3. 코디를 저장한 뒤 코디 보기 화면의 **AI 피팅 미리보기** 버튼을 누릅니다. 저장한 체형이 있으면 그중 하나를 골라(처음에는 첫 번째), 또는 한국인 평균 남성(키 172cm, 몸무게 74kg 정도)·여성(160cm, 57kg 정도)을 골라 마네킹을 만들고, 적지 않은 치수는 평균값으로 채웁니다. 만든 그림은(평균 체형으로 만든 것도 `평균 남성`·`평균 여성`·`평균 체형`이라는 이름으로) 서버 DB에 저장되어, 이름 메뉴의 `착용 사진`(`/pictures`)에서 본인만 보고 내려받거나 삭제할 수 있습니다(`GET /api/ai/pictures`, `GET`·`DELETE /api/ai/pictures/{id}`). 삭제해도 하루 횟수는 돌아오지 않고, 코디를 지워도 사진은 남으며, 탈퇴하면 함께 삭제됩니다.
4. 체형을 쓰면 그 치수와 체형 기준이 Google로 전송되며(체형 이름·아이디는 보내지 않음), 확인 창에 안내가 뜹니다. 가족·친구의 치수를 넣을 때는 본인 동의를 받으세요. 서버는 치수를 그린 실루엣 그림도 함께 보내 비율을 따르게 하지만, 그림이 치수를 정확히 반영한다는 보장은 없습니다.
5. 코디 만들기의 `이미지 주소로 상품 추가`에서 주소와 상품 정보를 넣고 추가하면(`AI로 ○○만 누끼 따기`가 기본으로 켜져 있고, 끄면 사진을 그대로 씁니다), 사람이 입은 사진에서도 그 탭 종류(상의/하의/신발/악세서리)만 남기고 배경을 지운 사진을 만듭니다(`POST /api/ai/cutout`). AI가 흰 배경으로 그린 뒤 서버가 가장자리와 이어진 흰색을 투명하게 바꾸고 투명한 여백을 잘라내(옷이 다른 상품 사진과 비슷한 크기로 보이게 함) `cutouts` 테이블에 저장하고, 코디에는 `/api/cutouts/{번호}` 주소로 들어갑니다(누구나 볼 수 있음). 누를 때마다 요금이 나가고 하루 AI 횟수에 포함됩니다. 흰 옷이 흰 배경과 붙어 있으면 일부가 지워질 수 있습니다.
5. 사용자당 하루 횟수 제한(`GEMINI_DAILY_LIMIT`)이 있고, 실패한 요청은 횟수에 포함되지 않습니다. 실패해도 코디 편집은 그대로 쓸 수 있습니다.

> 실제 키로는 아직 검증하지 못했습니다(요청·응답 형식은 공식 문서 기준). 키를 넣은 뒤 한 번 눌러 확인하세요. 형식이 다르면 `GeminiImageClient` 한 곳만 고치면 됩니다.

## 주요 규칙 요약

- 카드나 상세 화면의 `by 닉네임`을 누르면 그 사람의 공개 코디만 보입니다(`/outfits?owner={id}`, `GET /api/outfits/public?owner={id}`).
- 코디 상세 화면에서 고르지 않은 종류(상의·하의·신발)는 `자유`로 표시합니다. AI 체형 피팅에서는 그 칸에 무지 기본 옷(흰 반팔 티, 청바지, 흰 스니커즈)을 입힙니다.
- 종류는 `상의`·`하의`·`신발`(각 1개)과 `악세서리`(벨트·모자·넥타이·팔찌·목걸이·반지·시계·가방 등 나머지 전부, 10개까지)입니다. 목록 카드에는 악세서리 사진을 1개만 보여 줍니다.
- 코디 만들기 화면은 위에 제목·성별·계절·스타일, 왼쪽에 상품(`무신사에서 찾기`, `전체/상의/하의/신발/악세서리` 탭), 오른쪽에 고른 옷과 가격·합계, 합계 아래에 `임시저장`/`저장` 버튼과 `비공개`/`공개` 버튼이 있습니다. `비공개`가 기본값이고, `저장`을 누른 뒤에만 두 버튼을 누를 수 있습니다. `상의`·`하의`·`신발` 탭의 첫 칸은 `자유 복장`(그 종류를 안 고르면 선택된 상태, 누르면 고른 옷을 뺌)이고, 담은 옷의 줄에서 가격을 직접 적거나 고칠 수 있고, 치는 대로 합계가 바뀝니다.
- 편집 화면에서 나가면(다른 화면으로 이동, 창 닫기, 새로고침) 자동으로 임시저장됩니다. 새 코디는 제목이나 옷이 하나라도 있을 때만 저장하고, 제목이 없으면 `제목 없음`으로 저장합니다.
- 검색: 공개 코디 화면의 `코디`/`옷 이름`을 고르고 검색하면 코디 제목 또는 옷 이름에 그 말이 들어간 공개 코디를 찾습니다(`GET /api/outfits/public?q=&by=title|item`).
- 성별·계절·스타일: 코디를 만들 때 성별(남성·여성, 둘 다 고르면 공용), 계절(봄·여름·가을·겨울)과 스타일(캐주얼·스트릿·미니멀·포멀·스포티·빈티지·러블리·댄디)을 여러 개 고를 수 있습니다(선택). 카드와 상세 화면에 표시되고, 공개 코디 목록에서 성별·계절(`전체/봄/여름/가을/겨울`)·스타일 드롭다운으로 거릅니다. 둘 다 여러 개 고를 수 있어, 고른 계절 중 하나이면서 고른 스타일 중 하나인 코디가 보입니다(불러온 목록 안에서 거름). 가져온 코디에도 그대로 복사되며, 가져온 코디의 성별·계절·스타일은 바꿀 수 없습니다. 성별·계절·스타일은 `저장`하기 전까지만 고칠 수 있고, 저장한 코디와 가져온 코디는 바꿀 수 없습니다.
- 코디 상태: `DRAFT`(화면의 `임시저장`, 가져온 것은 `복사`), `PUBLISHED`(`공개`), `HIDDEN`(`비공개`). 편집 화면의 `임시저장`은 DRAFT로 두고, `저장`을 누르면 비공개로 마칩니다(`POST /api/outfits/{id}/keep-private`, 옷이 1개 이상 필요). 이어서 `공개`(`POST /api/outfits/{id}/unhide`)와 `비공개`(`/hide`)를 바꿀 수 있습니다. 저장을 마친 코디는 `PUBLISHED ⇄ HIDDEN`으로만 바뀌고 수정할 수 없습니다. `내 코디`는 `공개`·`임시저장`·`복사`·`비공개` 네 칸으로 나뉩니다. 삭제는 공개 중이 아닐 때만(좋아요 기록도 함께 삭제) 됩니다. 관리자가 공개 코디를 숨기면 소유자는 다시 공개할 수 없고, 숨긴 관리자만 다시 공개할 수 있습니다(소유자가 직접 비공개로 바꾼 코디는 관리자도 공개할 수 없습니다). 관리자는 공개 코디 목록(`/outfits`) 아래의 `숨김 처리 코디`에서 자기들이 숨긴 코디를 모아 보고 바로 공개할 수 있습니다(`GET /api/outfits/hidden`, 관리자만, 최근 100개).
- 좋아요: 남의 공개 코디에만, 사용자당 한 번(DB 유니크 제약 + 서버 검사). 다시 누르면 취소됩니다(`DELETE /api/outfits/{id}/like`). 가져오기는 한 트랜잭션으로 복사되며 중간에 실패하면 전부 되돌아갑니다. 가져온 코디는 화면에 `수정` 버튼이 없고(가져온 직후 열리는 코디 만들기 화면에서만 고치고 저장할 수 있음), 삭제는 되지만 공개할 수 없습니다(옷을 모두 바꿔도 마찬가지).
- AI 체형 피팅: 볼 수 있는 코디만(404), 옷이 1개 이상(409), 사용자당 하루 횟수 제한(429), 키 없음(503), 외부 API 실패(502).
- 오류 응답은 `{ "code": "...", "message": "..." }` 형식이고 상태 코드는 400(입력 오류) / 401(로그인 필요) / 403(권한 없음) / 404 / 409(상태·중복 충돌) / 429(횟수 초과) / 502·503(외부 서비스)입니다.

보고서 원고는 `docs/report_new.md`에 있습니다(제출용 PDF는 여기서 만듭니다).
