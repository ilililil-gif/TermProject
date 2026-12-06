# 코디 피팅

마네킹에 옷을 겹쳐 입혀 코디를 미리 보고, 코디를 저장·공개·좋아요·가져오기 할 수 있는 2D 피팅 웹서비스입니다. (웹서비스설계 Term Project)

- 네이버 쇼핑 검색(또는 내장 예시 상품)에서 상의·하의·신발을 고르면 브라우저에서 배경을 지워 마네킹 위에 겹쳐 보여 줍니다.
- 옷은 끌어서 위치를, 슬라이더로 크기를 직접 보정할 수 있습니다.
- (선택) 저장한 코디의 옷 사진들로 가상의 사람 모델이 그 옷을 입은 사진을 Gemini 이미지 모델로 만들어 볼 수 있습니다. API 키를 넣어야 켜집니다.
- 코디는 `초안 → 공개 → 숨김` 상태를 따르며, 상태 변경과 권한은 모두 서버가 검사합니다.

## 사용 기술

| 영역 | 기술 |
| --- | --- |
| 백엔드 | Spring Boot 4.2, Java 17(소스 호환), Spring Security(JWT, 상태 없음), Spring Data JPA |
| DB | 개발 H2(파일, `backend/data/`), 테스트 H2(메모리), 배포 환경변수로 지정하는 DB(`DB_URL`) |
| 프론트엔드 | React 19, TypeScript, Vite, React Router, Vitest + Testing Library |
| 배경 제거 | `@imgly/background-removal` 1.7.0 (브라우저에서 실행, AGPL) |
| 테스트 | JUnit 5, MockMvc, Mockito, Vitest |

## 화면 구성

- 첫 화면(`/`)은 서비스 소개 페이지입니다. 마네킹이 옷을 차례로 입고 가격표(행택)가 달리는 애니메이션, 인기 공개 코디(룩북), 이용 방법 3단계, 자주 묻는 질문이 있습니다. 공개 코디 목록은 `/outfits`입니다. 로그인하지 않아도 소개, 목록, 코디 상세를 볼 수 있고, 오른쪽 위에 `로그인` 버튼이 있습니다.
- 화면은 흑백 뼈대(검정 알약 버튼, 흰 바탕)에 크림·민트·연두 파스텔 색 블록을 얹는 구성이고(Figma의 디자인 원칙을 참고했습니다), 카드는 마네킹 사진 중심에 호버 때만 그림자가 나타납니다. 가격표(행택)에만 크래프트색과 빨간 가격을 씁니다. 인기 코디 카드는 화면에 들어올 때 부드럽게 나타납니다. 코디 만들기 화면은 아무것도 고르지 않은 동안 마네킹에 옷이 차례로 입혀지는 작은 안내 그림을 보여 줍니다. OS의 "동작 줄이기" 설정을 켜면 움직임이 모두 꺼집니다.
- 목록은 `최신순/인기순`(`GET /api/outfits/public?sort=latest|popular`)으로 정렬하고, 헤더 아래 `전체/상의/하의/신발` 줄로 그 종류가 들어간 코디만 거릅니다(불러온 목록 안에서 거름). 카드에는 옷 가격 합계, 3일 안에 올라온 코디의 `NEW`가 보입니다.
- 코디 만들기의 상품 패널에는 `무신사에서 찾기`(새 탭으로 무신사 검색)와 `이미지 주소로 상품 추가`가 있습니다. 쇼핑몰에서 복사한 이미지 주소(https)만 있으면 되고, 상품명·가격·링크는 선택입니다. 상품명을 비우면 "상의 상품"처럼 붙고, 가격을 넣으면 총액에 반영됩니다.
- 코디 만들기, 내 코디, 좋아요, 가져오기, AI 합성은 로그인이 필요합니다. 비로그인 상태에서 누르면 로그인 화면으로 이동하고, 끝나면 원래 화면으로 돌아옵니다.
- 서버는 비로그인 요청에 `GET /api/outfits/public`과 공개 상태 코디의 `GET /api/outfits/{id}`만 허용합니다. 초안·숨김 코디는 비로그인에게 404로 보입니다.
- 글꼴은 모두 SIL OFL 1.1이고, 쓰는 글자만 잘라서(서브셋) `frontend/src/assets/fonts`에 넣어 두었습니다. 본문은 Pretendard(2개 굵기), 첫 화면 큰 제목은 Hahmlet(700), 가격 숫자는 Big Shoulders Display(800)입니다.

## 프로젝트 구조

```
backend/    Spring Boot (REST API + 빌드된 화면 서빙)
frontend/   React 앱
scripts/    build.sh(단일 jar 빌드), smoke.mjs(배포 후 점검), make_demo_images.py(예시 옷 이미지 생성)
docs/       설계 문서, 구현 계획, 보고서, 시연 대본
```

## 빠른 실행 (개발)

필요한 것: JDK 17 이상, Node.js 20 이상.

```bash
# 터미널 1: 백엔드 (예시 계정까지 만들려면 비밀번호 환경변수를 함께 준다)
cd backend
SEED_USER_PASSWORD=demo-pass-1234 SEED_ADMIN_PASSWORD=admin-pass-1234 ./gradlew bootRun

# 터미널 2: 프론트엔드 (/api, /demo 요청을 8080으로 넘긴다)
cd frontend
npm install
npm run dev
```

브라우저에서 `http://localhost:5173`을 엽니다. Windows PowerShell에서는 환경변수를 `$env:SEED_USER_PASSWORD='demo-pass-1234'; $env:SEED_ADMIN_PASSWORD='admin-pass-1234'; .\gradlew.bat bootRun` 처럼 지정합니다.

## 환경변수

값은 저장소에 올리지 않습니다. 실행 환경의 환경변수로 넣거나 `.env`에 적습니다(`.env`는 `.gitignore`에 들어 있습니다).

| 이름 | 필수 | 설명 |
| --- | --- | --- |
| `JWT_SECRET` | 운영 필수 | JWT 서명 키, 32바이트 이상. 개발 기본값은 운영에서 쓰지 않습니다. |
| `JWT_EXPIRES_MINUTES` | 아니오 | 로그인 유지 시간(분), 기본 60 |
| `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` | 운영 필수 | 운영(`prod`) 프로필의 DB 연결 정보 |
| `NAVER_CLIENT_ID`, `NAVER_CLIENT_SECRET` | 아니오 | 네이버 쇼핑 검색 API 키(네이버가 2026-07-31에 쇼핑 검색 API를 종료했다는 자료가 있어 새로 발급받기 어렵습니다). 없으면 예시 상품 9개만 보입니다. |
| `SEED_USER_PASSWORD`, `SEED_ADMIN_PASSWORD` | 아니오 | 설정하면 시작할 때 `user1`, `user2`(일반), `admin`(관리자) 계정을 만듭니다. |
| `GEMINI_API_KEY` | 아니오 | AI 합성용 Gemini API 키([Google AI Studio](https://aistudio.google.com)에서 발급). 이미지 생성 모델은 무료 등급이 없어 결제 설정(최소 선결제)이 필요합니다. 없으면 기능이 꺼집니다. |
| `GEMINI_MODEL` | 아니오 | 사용할 모델 이름. 비우면 기본값(`gemini-nano-banana-2.1`). 모델 이름은 자주 바뀌므로 공식 문서로 확인하세요. |
| `GEMINI_DAILY_LIMIT` | 아니오 | 사용자당 하루 AI 합성 횟수, 기본 5 |
| `PORT` | 아니오 | 서버 포트, 기본 8080 |

## DB 초기화와 예시 데이터

- 마이그레이션 도구 없이 엔티티로 테이블을 만듭니다. 개발(H2 파일 `backend/data/fitting`)은 서버를 껐다 켜도 계정과 코디가 남고, 처음부터 다시 하려면 `backend/data` 폴더를 지우면 됩니다. 운영도 `ddl-auto: update`입니다.
- 예시 데이터(시드)는 서버가 시작할 때 자동으로 들어갑니다. 계정은 `SEED_*` 비밀번호가 설정된 경우에만, 예시 상품 9개(상의·하의·신발 각 3개)는 상품 테이블이 비어 있을 때만 만듭니다. 이미 있으면 건드리지 않습니다.
- 예시 옷 그림은 `scripts/make_demo_images.py`가 직접 그린 것이라 저작권 문제가 없습니다.

## 배포 (JCloud)

1. 빌드: 저장소 루트에서 `bash scripts/build.sh` — 프론트를 빌드해 백엔드 정적 자원으로 복사하고 `backend/build/libs/backend-0.0.1-SNAPSHOT.jar`를 만듭니다. jar 하나가 화면과 API를 함께 서빙합니다.
2. 실행: `SPRING_PROFILES_ACTIVE=prod java -jar backend-0.0.1-SNAPSHOT.jar` (위 환경변수 필요)
3. 확인: 다른 기기에서 `https://<JCloud 주소>/api/health`가 `{"status":"UP"}`인지, `/login`을 직접 열어도 앱이 뜨는지 봅니다. 이어서 아래 명령으로 주요 규칙을 한 번에 점검합니다.

```bash
node scripts/smoke.mjs https://<JCloud 주소> <SEED_USER_PASSWORD> <SEED_ADMIN_PASSWORD>
```

> JCloud의 실제 배포 절차(업로드 방법, 지원 DB)와 최종 주소는 팀이 수업 안내를 확인한 뒤 이 절에 적습니다. (아직 미확정)

## 테스트

```bash
cd backend && ./gradlew test          # 126개: 인증, 코디 상태 전이, 권한, 중복, 트랜잭션, 카탈로그, 이미지 중계
cd frontend && npm test -- --run      # 65개: API 클라이언트, 로그인·가입, 편집·공개·좋아요·가져오기 화면, 배경 제거 대체 동작
node scripts/smoke.mjs http://localhost:8080 <user-pw> <admin-pw>   # 실행 중인 서버에 대한 19개 시나리오
```

## AI 합성 켜기

1. [Google AI Studio](https://aistudio.google.com)에서 API 키를 발급하고 결제를 설정합니다.
2. 백엔드를 켤 때 `GEMINI_API_KEY`를 환경변수로 넣습니다. 서버가 Gemini를 대신 호출하므로 키는 브라우저에 노출되지 않습니다.
3. 코디를 저장한 뒤 편집 화면이나 코디 보기 화면의 **AI 합성 미리보기** 버튼을 누릅니다. 생성된 그림은 서버에 저장되지 않고 한 번만 돌려줍니다.
4. 사용자당 하루 횟수 제한(`GEMINI_DAILY_LIMIT`)이 있고, 실패한 요청은 횟수에 포함되지 않습니다. 실패하면 마네킹 화면은 그대로 쓸 수 있습니다.

> 실제 키로는 아직 검증하지 못했습니다(요청·응답 형식은 공식 문서 기준). 키를 넣은 뒤 한 번 눌러 확인하세요. 형식이 다르면 `GeminiImageClient` 한 곳만 고치면 됩니다.

## 주요 규칙 요약

- 코디 상태: `DRAFT → PUBLISHED → HIDDEN`. 수정·삭제는 초안에서만, 공개는 옷이 1개 이상일 때만, 숨김은 소유자 또는 관리자가 공개 상태에서만 할 수 있습니다.
- 좋아요: 남의 공개 코디에만, 사용자당 한 번(DB 유니크 제약 + 서버 검사). 가져오기는 한 트랜잭션으로 복사되며 중간에 실패하면 전부 되돌아갑니다.
- AI 합성: 볼 수 있는 코디만(404), 옷이 1개 이상(409), 사용자당 하루 횟수 제한(429), 키 없음(503), 외부 API 실패(502).
- 오류 응답은 `{ "code": "...", "message": "..." }` 형식이고 상태 코드는 400(입력 오류) / 401(로그인 필요) / 403(권한 없음) / 404 / 409(상태·중복 충돌) / 429(횟수 초과) / 502·503(외부 서비스)입니다.

보고서는 `docs/report.pdf`, 시연 영상 대본은 `docs/demo-script.md`에 있습니다.
