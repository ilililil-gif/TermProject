# 2D 코디 피팅 웹 Implementation Plan

> **이 문서는 2026-12-05 초기 계획입니다. 이후 구현이 바뀌어 아래 내용과 다른 부분이 있습니다.** 현재 기준은 `README.md`와 `docs/report.md`입니다. 바뀐 점: 네이버 쇼핑 검색과 배경 제거(마네킹에 겹쳐 입히기)는 만들었다가 뺐고(상품은 이미지 주소로 추가), 코디 상태는 `임시저장 → 공개/비공개`로 저장하는 흐름과 관리자 숨김·공개로 바뀌었으며, 닉네임·체형·AI 체형 피팅·착용 사진·누끼가 추가되었습니다. 비밀번호는 저장소에 두지 않고 환경변수로만 받습니다.


> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 마네킹에 네이버 쇼핑 상품을 배경 제거해 겹쳐 입혀 보고, 코디를 저장·공개·좋아요·가져오기 할 수 있는 웹서비스를 JCloud에 배포한다.

**Architecture:** Spring Boot가 REST API(JWT 로그인, 코디 상태 규칙, 네이버 검색 중계, 이미지 중계)와 빌드된 React 정적 파일을 함께 서빙하는 단일 배포물이다. 화면(React)은 마네킹 캔버스와 브라우저 내 배경 제거를 담당하고, 모든 권한·상태 규칙의 최종 검사는 서버가 한다.

**Tech Stack:** Java 17, Spring Boot 3 (Web, Data JPA, Security, Validation), Gradle, H2(개발·테스트) / 배포 DB는 Task 1에서 확정, React + TypeScript + Vite, Vitest + Testing Library, JUnit 5 + MockMvc.

**Spec:** `docs/superpowers/specs/2026-12-05-outfit-fitting-web-design.md`

## Global Constraints

- 마감 **2026-12-18 23:59**, 2인 팀.
- 필수: 회원가입·로그인(비밀번호 해시 저장), 서버에서 검사하는 역할·소유권 권한, 상태 변화 규칙, 잘못된 입력·중복 요청·처리 도중 오류 처리(여러 데이터를 바꿀 땐 트랜잭션), 핵심 규칙 자동화 테스트, JCloud 배포(다른 컴퓨터에서 접속 가능, localhost가 아닌 배포된 API 호출).
- 비밀번호·키·토큰은 저장소에 넣지 않는다. `.env.example`에는 항목 이름만 둔다.
- 첫 버전 카테고리는 상의(TOP), 하의(BOTTOM), 신발(SHOES) 3종.
- 코디 상태: 작성중(DRAFT) → 공개(PUBLISHED) → 숨김(HIDDEN). 규칙표:
  - 생성·수정: 로그인 사용자, 본인 코디, 작성중에서만 수정.
  - 공개: 작성자, 작성중 상태, 제목 있음, 옷 1벌 이상.
  - 숨김: 작성자 또는 관리자, 공개 상태에서만, 숨김 이후 추가 변경 금지.
  - 삭제: 작성자, 작성중에서만 (공개·숨김은 삭제 불가).
  - 좋아요: 로그인 사용자, 공개 상태, 본인 코디 아님, 같은 코디 중복 불가.
  - 가져오기: 로그인 사용자, 공개 상태. 코디와 옷 목록을 내 작성중 코디로 복사(하나의 트랜잭션).
- 역할: 일반 사용자(USER), 관리자(ADMIN).
- 외부 상품 이미지는 서버에 저장·재배포하지 않는다. 시연용 소량(데모 이미지)만 저장소에 포함하고 출처를 보고서에 적는다.
- 체형 변경, 아우터·액세서리, URL 입력은 이번 범위가 아니다.
- 제출물: GitHub 저장소(코드·README), JCloud 접속 주소와 역할별 테스트 계정(LMS 제출란에만 기재), `docs/report.pdf`, 1~3분 시연 영상, 제출 기준 커밋 SHA.

## Review Focus

스펙이 암시하지만 개별 작업의 테스트가 겉으로 다루지 않는 입력과 상황이다. 각 줄의 테스트는 담당 작업에 들어 있다.

1. 작업 중 로그인 토큰이 만료돼 저장이 401이 되어도 편집 중이던 코디가 사라지지 않는다 → Task 10.
2. 배경 제거가 실패하거나 시간이 오래 걸려도 원본 이미지로 계속 입혀 보고 수동 보정할 수 있다 → Task 9.
3. 네이버 검색 결과가 0건이거나 검색어가 비어 있어도 오류 대신 빈 목록 안내가 나온다 → Task 6, Task 9.
4. 옷 위치·크기에 범위 밖 값이나 NaN이 들어와도 서버가 400으로 거절하고, `javascript:` 같은 링크 주소는 저장되지 않는다 → Task 3.
5. 아이디를 `User1`과 `user1`처럼 대소문자만 달리해 가입해도 중복으로 막는다 → Task 2.

## File Structure

저장소 루트는 `C:\dev\fitting` (Task 0에서 만든다). 이 설계·계획 문서는 `docs/`로 옮긴다.

```
backend/
  build.gradle, settings.gradle
  src/main/java/com/fitting/
    FittingApplication.java
    common/       ApiException 계열, GlobalExceptionHandler, CurrentUser
    config/       SecurityConfig, SpaForwardController, DataSeeder, HealthController
    user/         User, Role, UserRepository, AuthService, AuthController
    outfit/       Outfit, OutfitItem, OutfitLike, Category, OutfitStatus, 저장소, OutfitService, OutfitController, dto
    catalog/      CatalogItem, CatalogItemRepository, NaverShopClient, CatalogService, ImageProxyService, CatalogController
  src/main/resources/ application.yml, application-prod.yml, static/demo/*.png
  src/test/java/com/fitting/  (main과 같은 패키지 구조)
frontend/
  src/api/      client.ts, types.ts
  src/lib/      placement.ts, cutout.ts
  src/components/ MannequinCanvas.tsx, CatalogPanel.tsx
  src/pages/    LoginPage, SignupPage, MyOutfitsPage, PublicFeedPage, OutfitEditorPage, OutfitViewPage
  public/mannequin.svg
scripts/build.sh     (프론트 빌드 → backend/src/main/resources/static 복사 → bootJar)
docs/report.md, docs/report.pdf, docs/demo-script.md
README.md, .env.example, .gitignore
```

## API 계약 (프론트와 백엔드가 각자 작업하기 위한 기준)

모든 오류 응답은 `{ "code": string, "message": string }`. 상태 코드: 400 입력 오류, 401 미로그인, 403 권한 없음, 404 없음·볼 수 없음, 409 상태 위반·중복.

| 메서드와 경로 | 설명 | 성공 |
|---|---|---|
| `GET /api/health` | 상태 확인 (비로그인) | 200 |
| `POST /api/auth/signup` `{username,password}` | 아이디는 소문자 영숫자·`_` 3~20자로 정규화, 비밀번호 8자 이상 | 201 |
| `POST /api/auth/login` `{username,password}` | `{token, user}` 반환. 이후 요청은 `Authorization: Bearer <token>` | 200 |
| `GET /api/auth/me` | 토큰의 사용자 정보 (로그아웃은 클라이언트가 토큰을 지운다) | 200 |
| `GET /api/outfits/mine` · `GET /api/outfits/public?page=` | 내 코디 / 공개 코디(최신순) | 200 |
| `GET /api/outfits/{id}` | 작성자·관리자는 전부, 그 외는 공개만 (아니면 404) | 200 |
| `POST /api/outfits` · `PUT /api/outfits/{id}` · `DELETE /api/outfits/{id}` | 생성(DRAFT) / 수정 / 삭제 | 201 / 200 / 204 |
| `POST /api/outfits/{id}/publish` · `/hide` | 상태 전이 | 200 |
| `POST /api/outfits/{id}/like` | 좋아요, 두 번째 요청은 409 | 201 |
| `POST /api/outfits/{id}/copy` | 내 DRAFT로 복사 | 201 |
| `GET /api/catalog/search?category=&query=` | 네이버 검색, 실패 시 예시 데이터 | 200 |
| `GET /api/catalog/image?url=` | 허용된 호스트의 이미지 중계 | 200 |

---

### Task 0: 저장소와 뼈대

**Files:**
- Create: 저장소 루트 `C:\dev\fitting`, `.gitignore`, `README.md`(제목만), `.env.example`, `backend/` 전체 뼈대, `frontend/` 전체 뼈대
- Create: `backend/src/main/java/com/fitting/config/HealthController.java`
- Test: `backend/src/test/java/com/fitting/config/HealthControllerTest.java`, `frontend/src/App.test.tsx`

**Interfaces:**
- Produces: `GET /api/health` → `{"status":"UP"}`. 프론트 개발 서버는 `/api`를 `http://localhost:8080`으로 프록시한다.

저장소를 OneDrive 밖에 두는 이유: 동기화가 `node_modules`와 `.git`을 건드려 저장소가 깨질 수 있다.

- [ ] **Step 1: `C:\dev\fitting`을 만들고 `git init`, 기존 `docs/`를 옮긴다.** `.gitignore`에는 `node_modules`, `build`, `.gradle`, `.env`, `*.log`, `backend/src/main/resources/static/assets`(빌드 산출물)를 넣는다.
- [ ] **Step 2: 뼈대 생성.** Spring Initializr 설정으로 `backend/`(Gradle, Java 17, 의존성: Web, Data JPA, Security, Validation, H2 Database, 테스트)와 `npm create vite`로 `frontend/`(React + TypeScript)를 만들고, Vitest·Testing Library·jsdom을 추가한다. `.env.example`에는 `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `NAVER_CLIENT_ID`, `NAVER_CLIENT_SECRET`, `SEED_USER_PASSWORD`, `SEED_ADMIN_PASSWORD`, `JWT_SECRET`, `JWT_EXPIRES_MINUTES` 이름만 쓴다.
- [ ] **Step 3: 실패하는 테스트 작성.** `HealthControllerTest.health_returnsUp`: `GET /api/health`가 200이고 `$.status == "UP"`. `App.test.tsx`: `<App />`을 렌더하면 텍스트 "코디 피팅"이 보인다.
- [ ] **Step 4: 실행해서 실패 확인.** `cd backend && ./gradlew test` 와 `cd frontend && npm test -- --run` 이 둘 다 FAIL.
- [ ] **Step 5: `HealthController`(`GET /api/health`)와 `App` 제목을 구현하고, Security는 임시로 `/api/health`를 허용한다.** 두 명령이 PASS.
- [ ] **Step 6: Commit** `chore: scaffold backend and frontend`

---

### Task 1: JCloud 초기 배포 확인 (12/8까지)

**Files:**
- Create: `scripts/build.sh`, `backend/src/main/java/com/fitting/config/SpaForwardController.java`, `backend/src/main/resources/application-prod.yml`
- Modify: `README.md`(배포 절), `backend/build.gradle`
- Test: `backend/src/test/java/com/fitting/config/SpaForwardControllerTest.java`

**Interfaces:**
- Produces: API가 아닌 경로(`/login`, `/outfits/**`)는 `index.html`로 포워딩. 프로덕션 프로필은 DB 설정을 환경변수(`DB_URL`, `DB_USERNAME`, `DB_PASSWORD`)에서 읽는다.

JCloud가 이 조합(Spring Boot + React + DB)을 어떻게 지원하는지가 이 프로젝트의 최대 불확실성이다. 기능을 만들기 전에 먼저 확인한다.

- [ ] **Step 1: 실패하는 테스트.** `SpaForwardControllerTest.spaRoute_forwardsToIndex`: `GET /outfits/1`의 forwarded URL이 `/index.html`. `apiRoute_isNotForwarded`: 없는 `/api/nope`는 404.
- [ ] **Step 2: 실행해 실패 확인** (`./gradlew test --tests '*SpaForwardControllerTest'`, FAIL).
- [ ] **Step 3: `SpaForwardController`를 구현한다.** `/api`와 정적 자원으로 끝나지 않는 경로만 `forward:/index.html`.
- [ ] **Step 4: `scripts/build.sh`** — `frontend` 빌드 → `dist`를 `backend/src/main/resources/static`에 복사 → `./gradlew bootJar`. 실행해서 `backend/build/libs/*.jar`가 생기는지 확인한다.
- [ ] **Step 5: JCloud 배포 방법을 수업 자료와 교수·조교 안내로 확인하고 뼈대를 배포한다.** DB 종류(H2 파일 또는 MySQL 등)를 확정해 `application-prod.yml`에 반영하고, 단계를 README "배포" 절에 적는다.
- [ ] **Step 6: 확인.** 휴대폰 등 **다른 기기**에서 `https://<JCloud 주소>/api/health`가 `{"status":"UP"}`이고 `/login` 경로를 직접 열어도 앱이 뜨는지 본다. 되지 않으면 원인과 대안(프론트 별도 배포 여부)을 README에 기록하고 이후 작업 구성을 조정한다.
- [ ] **Step 7: Commit** `feat: single-jar build and first JCloud deploy`

---

### Task 2: 회원가입·JWT 로그인·권한 기반

**Files:**
- Create: `user/User.java`, `Role.java`, `UserRepository.java`, `AuthService.java`, `JwtService.java`, `AuthController.java`, `common/ApiException.java`(및 `ValidationException`, `ForbiddenException`, `NotFoundException`, `InvalidStateException`, `DuplicateException`), `common/GlobalExceptionHandler.java`, `common/CurrentUser.java`, `config/SecurityConfig.java`
- Test: `backend/src/test/java/com/fitting/user/AuthControllerTest.java`

**Interfaces:**
- Produces: `record SignupRequest(String username, String password)`, `record UserResponse(Long id, String username, Role role)`, `record LoginRequest(String username, String password)`, `record LoginResponse(String token, UserResponse user)`. `UserRepository.findByUsername(String): Optional<User>`. `JwtService.issue(User user): String`, `JwtService.parse(String token): Long`(사용자 id, 서명·만료가 잘못되면 예외). `CurrentUser.require(): User`(토큰의 사용자 id로 DB에서 사용자를 읽어 반환, 없으면 401 예외). 예외는 위 오류 코드로 `{code,message}` 응답으로 변환된다. `/api/health`, `/api/auth/signup`, `/api/auth/login` 외 `/api/**`는 `Authorization: Bearer <token>`이 필요하고, 없거나 잘못되면 리다이렉트가 아닌 401 JSON.

JWT는 HS256, 서명 키는 환경변수 `JWT_SECRET`(32바이트 이상), 만료는 `JWT_EXPIRES_MINUTES`(기본 60). 클레임은 사용자 id(subject), 아이디, 역할만 담고 비밀번호나 해시는 담지 않는다. 구현 전에 사용하는 라이브러리(Spring Security의 JWT 지원 또는 jjwt)의 현재 공식 문서로 API를 확인하고 한 가지를 고정한다. 요청마다 DB에서 사용자를 다시 읽으므로 삭제된 사용자의 토큰은 거절된다. 로그아웃은 클라이언트가 토큰을 지우는 방식이라 서버가 토큰을 즉시 폐기할 수는 없고, 이 한계는 보고서의 "알려진 제한사항"에 쓴다. 토큰을 헤더로만 보내므로 쿠키 기반 CSRF 위험이 없어 CSRF 보호는 끈다. 아이디는 소문자로 정규화해 저장한다.

- [ ] **Step 1: 실패하는 테스트 작성** (MockMvc, H2).
  - `signup_storesBcryptHash`: 가입 후 저장된 `passwordHash != 원문`이고 `BCryptPasswordEncoder.matches`가 true.
  - `signup_duplicateUsernameDifferentCase_returns409`: `user1` 가입 후 `User1` → 409, 사용자 수 1. (Review Focus 5)
  - `signup_invalidInput_returns400`: 아이디 2자, 21자, 공백·한글 포함, 비밀번호 7자 각각 400 + `message`.
  - `login_wrongPassword_returns401`, `login_success_returnsTokenAndUser`(토큰이 비어 있지 않고 `user.username` 일치, 응답에 비밀번호 관련 필드 없음).
  - `me_withValidToken_returnsUser`, `me_withoutToken_returns401`, `me_withTamperedToken_returns401`(서명 일부 변조), `me_withExpiredToken_returns401`(만료를 짧게 설정하거나 시계를 조작), `me_withTokenOfDeletedUser_returns401`.
  - `protectedApi_withoutLogin_returns401Json`: 미로그인 `GET /api/outfits/mine`이 401이고 본문이 `{code,message}`. 이후 테스트의 "로그인" 도우미는 로그인 API로 받은 토큰을 `Authorization` 헤더에 싣는다.
- [ ] **Step 2: 실행해 실패 확인.** `./gradlew test --tests '*AuthControllerTest'` FAIL.
- [ ] **Step 3: 구현.** `User`는 `username`(유니크), `passwordHash`, `role`. 비밀번호는 `BCryptPasswordEncoder`. 요청마다 Bearer 토큰을 검사하는 필터를 `SecurityConfig`에 등록하고(무상태, 세션 사용 안 함), `GlobalExceptionHandler`가 `ApiException`과 검증 오류를 `{code,message}`로 변환한다.
- [ ] **Step 4: 실행해 PASS 확인.**
- [ ] **Step 5: Commit** `feat: signup, jwt login, auth filter`

---

### Task 3: 코디 도메인과 상태 규칙

**Files:**
- Create: `outfit/Outfit.java`, `OutfitItem.java`, `Category.java`, `OutfitStatus.java`, `OutfitRepository.java`, `OutfitItemRepository.java`, `OutfitService.java`, `dto/OutfitRequest.java`, `dto/OutfitItemRequest.java`, `dto/OutfitResponse.java`, `dto/OutfitItemResponse.java`
- Test: `backend/src/test/java/com/fitting/outfit/OutfitServiceTest.java`

**Interfaces:**
- Consumes: Task 2의 `User`, `Role`, 예외 계열.
- Produces:
  - `enum Category { TOP, BOTTOM, SHOES }`, `enum OutfitStatus { DRAFT, PUBLISHED, HIDDEN }`
  - `record OutfitItemRequest(Category category, String title, String imageUrl, String linkUrl, Integer price, double x, double y, double scale)`
  - `record OutfitRequest(String title, List<OutfitItemRequest> items)`
  - `record OutfitResponse(Long id, String title, OutfitStatus status, Long ownerId, String ownerName, List<OutfitItemResponse> items, long likeCount, boolean likedByMe, Instant createdAt)` (`OutfitItemResponse`는 요청과 같은 필드에 `id` 추가)
  - `OutfitService`: `create(User actor, OutfitRequest r): Outfit`, `update(User actor, Long id, OutfitRequest r): Outfit`, `delete(User actor, Long id): void`, `publish(User actor, Long id): Outfit`, `hide(User actor, Long id): Outfit`, `getVisible(User actor, Long id): Outfit`, `listMine(User actor): List<Outfit>`, `listPublic(int page): List<Outfit>`

입력 검증 규칙: 제목 비어 있지 않음·50자 이하, 카테고리당 옷 1벌까지, 좌표 `x,y`는 0~1, `scale`은 0.05~2(NaN·무한대 거절), `imageUrl`은 `https://`로 시작하거나 `/demo/`로 시작, `linkUrl`은 없거나 `https://`로 시작. 공개 조건(제목·옷 1벌 이상) 미충족은 `InvalidStateException`(409). 다른 사람의 비공개 코디는 `NotFoundException`(404)이고, 볼 수 있지만 권한이 없으면 `ForbiddenException`(403).

- [ ] **Step 1: 실패하는 테스트 작성** (`@SpringBootTest`, 사용자 3명: 작성자 owner, 다른 사용자 other, 관리자 admin).
  - 생성: `create_asOwner_isDraft`, `create_duplicateCategory_throwsValidation`, `create_titleOver50_throwsValidation`, `create_coordinateOutOfRange_throwsValidation`(x=1.5, y=-0.1, scale=0, NaN 각각), `create_linkUrlNotHttps_throwsValidation`(`javascript:alert(1)`), `create_imageUrlNotAllowed_throwsValidation`.
  - 수정: `update_byOwnerInDraft_ok`, `update_byOther_throwsForbidden`, `update_whenPublished_throwsInvalidState`, `update_whenHidden_throwsInvalidState`.
  - 공개: `publish_ok`, `publish_withoutItems_throwsInvalidState`, `publish_byOther_throwsForbidden`, `publish_twice_throwsInvalidState`.
  - 숨김: `hide_byOwner_ok`, `hide_byAdmin_ok`, `hide_byOther_throwsForbidden`, `hide_draft_throwsInvalidState`, `hide_alreadyHidden_throwsInvalidState`.
  - 삭제: `delete_draft_ok`, `delete_published_throwsInvalidState`, `delete_hidden_throwsInvalidState`, `delete_byOther_throwsForbidden`.
  - 조회: `getVisible_otherUserSeesOnlyPublished`(다른 사용자가 DRAFT·HIDDEN을 보면 `NotFoundException`), `getVisible_ownerAndAdminSeeAllStates`, `listPublic_returnsOnlyPublishedNewestFirst`, `listMine_returnsOnlyOwn`.
- [ ] **Step 2: 실행해 실패 확인.** `./gradlew test --tests '*OutfitServiceTest'` FAIL.
- [ ] **Step 3: 구현.** 상태 전이 검사는 `Outfit` 엔티티의 메서드(`publish()`, `hide()`, `assertEditable()`)에 두고, 소유권·역할 검사와 입력 검증은 `OutfitService`에 둔다. `Outfit`은 `OutfitItem`을 1:N으로 가진다(옷 데이터는 상품 스냅샷: 제목, 이미지 주소, 링크, 가격, 좌표, 크기).
- [ ] **Step 4: 실행해 PASS 확인.**
- [ ] **Step 5: Commit** `feat: outfit domain with status rules`

---

### Task 4: 코디 REST API와 서버 권한 응답

**Files:**
- Create: `outfit/OutfitController.java`
- Test: `backend/src/test/java/com/fitting/outfit/OutfitControllerTest.java`

**Interfaces:**
- Consumes: Task 3의 `OutfitService`와 DTO, Task 2의 `CurrentUser.require()`. 목록·응답 변환은 `OutfitResponse.from(Outfit, User viewer)` 정적 메서드로 한다.
- Produces: API 계약표의 `/api/outfits` 하위 엔드포인트(좋아요·가져오기 제외).

- [ ] **Step 1: 실패하는 테스트 작성** (MockMvc + 로그인 세션).
  - `createThenReload_persistsDraft`: POST 후 GET이 같은 내용과 `status=DRAFT` (새로고침 후 저장 유지).
  - `unauthenticated_returns401`.
  - `otherUserUpdate_returns403_andDataUnchanged`: 403이고 DB의 제목이 그대로.
  - `updatePublished_returns409_withMessage`: `message`가 비어 있지 않음.
  - `invalidBody_returns400`: 좌표 범위 밖(Review Focus 4)이 400이고 저장되지 않음.
  - `getOthersDraft_returns404`, `adminCanHideOthersPublished`, `deletePublished_returns409`.
- [ ] **Step 2: 실행해 실패 확인.**
- [ ] **Step 3: 구현.** 컨트롤러는 얇게 유지하고 모든 규칙은 서비스에 위임한다.
- [ ] **Step 4: 실행해 PASS 확인.**
- [ ] **Step 5: Commit** `feat: outfit REST API`

---

### Task 5: 좋아요와 가져오기 (중복·트랜잭션)

**Files:**
- Create: `outfit/OutfitLike.java`, `OutfitLikeRepository.java`
- Modify: `outfit/OutfitService.java`, `outfit/OutfitController.java`, `dto/OutfitResponse.java`
- Test: `backend/src/test/java/com/fitting/outfit/LikeAndCopyTest.java`

**Interfaces:**
- Consumes: Task 3의 `OutfitService`, `OutfitRepository`, `OutfitItemRepository`.
- Produces: `OutfitService.like(User actor, Long id): long`(좋아요 후 총 개수), `OutfitService.copy(User actor, Long id): Outfit`. `OutfitLike`는 `(outfit_id, user_id)` 유니크 제약을 가진다.

- [ ] **Step 1: 실패하는 테스트 작성.**
  - 좋아요: `like_published_countBecomes1`, `like_twice_throwsDuplicate_countStays1`(409), `like_ownOutfit_throwsForbidden`, `like_nonPublishedByOther_throwsNotFound`, `likeTable_rejectsDuplicateRow`(저장소로 같은 쌍을 두 번 저장하면 예외 — DB 제약 확인).
  - 가져오기: `copy_published_createsDraftOwnedByActor_withSameItems`(제목 앞에 `(복사) `, 50자 초과분은 잘라냄), `copy_nonPublishedByOther_throwsNotFound`, `copy_ownHidden_throwsInvalidState`.
  - `copy_failureMidway_rollsBackEverything` (`@Transactional` 없는 테스트): `OutfitItemRepository.saveAll`이 예외를 던지도록 스파이로 만든 뒤 `copy` 호출 → 예외가 나고 `OutfitRepository.count()`가 호출 전과 같다.
- [ ] **Step 2: 실행해 실패 확인.**
- [ ] **Step 3: 구현.** `like`는 `DataIntegrityViolationException`도 `DuplicateException`으로 변환해 동시 요청에서도 한 번만 반영한다. `copy`는 `@Transactional`.
- [ ] **Step 4: 엔드포인트 `POST /{id}/like`(201), `/{id}/copy`(201) 추가**, 컨트롤러 테스트 `like_twice_returns409`를 `OutfitControllerTest`에 추가한다.
- [ ] **Step 5: 실행해 PASS 확인.**
- [ ] **Step 6: Commit** `feat: likes and transactional copy`

---

### Task 6: 카탈로그 (네이버 검색, 예시 데이터, 이미지 중계, 시드)

**Files:**
- Create: `catalog/CatalogItem.java`, `CatalogItemRepository.java`, `NaverShopClient.java`, `CatalogService.java`, `ImageProxyService.java`, `CatalogController.java`, `config/DataSeeder.java`, `backend/src/main/resources/static/demo/*.png`(카테고리별 3개, 투명 PNG)
- Test: `backend/src/test/java/com/fitting/catalog/CatalogServiceTest.java`, `ImageProxyServiceTest.java`, `DataSeederTest.java`

**Interfaces:**
- Consumes: Task 2의 `UserRepository`, `Role`, `Category`.
- Produces:
  - `record CatalogItemDto(String id, Category category, String title, String imageUrl, String linkUrl, Integer price, boolean preCut, String source)` (`source`는 `"naver"` 또는 `"demo"`, 데모 항목은 `preCut=true`)
  - `CatalogService.search(Category category, String query): List<CatalogItemDto>`
  - `ImageProxyService.fetch(String url): ProxiedImage`(`record ProxiedImage(byte[] bytes, String contentType)`)

구현 전에 네이버 개발자 공식 문서로 **엔드포인트, 헤더, 응답 필드, 호출 한도, 이미지 호스트**를 확인한다. 아래 동작은 그 확인을 전제로 한 설계다: 검색어에 카테고리 단어(상의/하의/신발)를 덧붙이고, 제목의 HTML 태그를 제거한다. 시드 계정 비밀번호는 환경변수로만 받고, 계정은 `user1`, `user2`, `admin`이다. 데모 이미지는 직접 만들었거나 사용이 허용된 것만 쓰고 출처를 기록한다.

- [ ] **Step 1: 실패하는 테스트 작성.**
  - `CatalogServiceTest`(네이버 클라이언트는 목): `search_usesNaverResults_stripsHtmlTags`, `search_naverThrows_fallsBackToDemoItems`, `search_noKeysConfigured_usesDemoItems`, `search_naverEmptyResult_returnsEmptyList_notDemo`(0건은 오류가 아니다, Review Focus 3), `search_blankQuery_returnsDemoItemsOfCategory`, `search_queryOver50Chars_throwsValidation`.
  - `ImageProxyServiceTest`: `rejects_http`, `rejects_localhostAndPrivateIp`(`127.0.0.1`, `10.0.0.1`, `169.254.169.254`), `rejects_hostNotInAllowList`, `rejects_nonImageContentType`, `rejects_over5MB`, `doesNotFollowRedirects`.
  - `CatalogControllerTest`: `image_withoutLogin_returns401`, `search_withoutLogin_returns401`.
  - `DataSeederTest`: `seeder_isIdempotent`(두 번 실행해도 사용자 3명, 데모 항목 수 동일), `seededPasswords_areHashed`.
- [ ] **Step 2: 실행해 실패 확인.**
- [ ] **Step 3: 구현.** `NaverShopClient`는 Spring의 REST 클라이언트로 호출하고 타임아웃을 짧게(수 초) 둔다. 이미지 중계는 https만, 허용 호스트 목록(공식 문서·실제 응답으로 확인한 네이버 이미지 도메인)만, 리다이렉트 비추종, 응답 크기 상한 5MB, 콘텐츠 타입 `image/*`만 허용하고 호스트의 IP가 사설·루프백·링크로컬이면 거절한다.
- [ ] **Step 4: 실행해 PASS 확인.** 그 뒤 로컬에서 실제 네이버 키로 한 번 검색해 응답 필드가 가정과 맞는지 확인하고, 다르면 클라이언트와 테스트를 고친다.
- [ ] **Step 5: Commit** `feat: catalog search, image proxy, seed data`

---

### Task 7: 프론트 기반 (API 클라이언트, 인증 화면, 라우팅)

**Files:**
- Create: `frontend/src/api/client.ts`, `api/types.ts`, `AuthContext.tsx`, `pages/LoginPage.tsx`, `pages/SignupPage.tsx`, `RequireAuth.tsx`
- Modify: `frontend/src/App.tsx`, `frontend/vite.config.ts`(프록시)
- Test: `frontend/src/api/client.test.ts`, `frontend/src/pages/LoginPage.test.tsx`, `frontend/src/RequireAuth.test.tsx`

**Interfaces:**
- Produces:
  - `class ApiError extends Error { status: number; code: string }`
  - `api<T>(path: string, init?: RequestInit & { json?: unknown }): Promise<T>` — 같은 출처 `/api`로 요청하고 저장된 토큰이 있으면 `Authorization: Bearer` 헤더를 붙이며(토큰은 `localStorage`의 `token` 키), 실패하면 `ApiError(status, code, message)`를 던진다. 401이면 등록된 `onUnauthorized` 콜백도 호출한다: `setUnauthorizedHandler(fn: () => void): void`.
  - `types.ts`: 계약표와 같은 모양의 `Category`, `OutfitStatus`, `OutfitItem`, `Outfit`, `CatalogItem`, `User` 타입.
  - `useAuth(): { user: User | null; login(u,p): Promise<void>; signup(u,p): Promise<void>; logout(): Promise<void> }`
  - 라우트: `/login`, `/signup`, `/mine`, `/public`, `/editor/:id?`, `/outfits/:id`. `RequireAuth`는 미로그인이면 `/login?returnTo=<현재 경로>`로 이동.

- [ ] **Step 1: 실패하는 테스트 작성.** `api_throwsApiErrorWithCodeAndMessage`(목 fetch가 409와 `{code:"X",message:"M"}` → `ApiError.code=="X"`), `api_on401_callsUnauthorizedHandler`, `api_attachesBearerTokenWhenStored`, `login_success_storesTokenAndNavigatesToReturnToOrMine`, `logout_clearsTokenAndGoesToLogin`, `app_onStartWithStoredToken_loadsUserFromMe`(새로고침 후에도 로그인 유지, `/me`가 401이면 토큰 삭제), `login_failure_showsServerMessage`, `signup_showsFieldErrorFrom400`, `requireAuth_redirectsToLoginWithReturnTo`.
- [ ] **Step 2: 실행해 실패 확인.** `npm test -- --run` FAIL.
- [ ] **Step 3: 구현.** 에러 메시지는 서버의 `message`를 그대로 사용자에게 보여준다.
- [ ] **Step 4: 실행해 PASS 확인.**
- [ ] **Step 5: Commit** `feat(frontend): api client, auth pages, routing`

---

### Task 8: 마네킹 캔버스 (겹치기와 수동 보정)

**Files:**
- Create: `frontend/public/mannequin.svg`, `frontend/src/lib/placement.ts`, `frontend/src/components/MannequinCanvas.tsx`
- Test: `frontend/src/lib/placement.test.ts`, `frontend/src/components/MannequinCanvas.test.tsx`

**Interfaces:**
- Consumes: Task 7의 `Category` 타입.
- Produces:
  - `type Placement = { x: number; y: number; scale: number }` (x,y는 캔버스 대비 0~1, 옷 중심 좌표)
  - `defaultPlacement(category: Category): Placement`, `clampPlacement(p: Placement): Placement` (범위 x,y 0~1, scale 0.05~2, NaN은 기본값으로 대체) — 서버 검증 범위와 같다.
  - `type PlacedItem = { category: Category; src: string } & Placement`
  - `<MannequinCanvas items: PlacedItem[]; editable?: boolean; onChange?(items: PlacedItem[]): void />` — 겹침 순서는 하의 → 신발 → 상의(위). 편집 가능일 때 옷을 끌어 이동하고, 선택한 옷의 크기 슬라이더(`aria-label="크기"`)로 조절한다.

- [ ] **Step 1: 실패하는 테스트 작성.**
  - `defaultPlacement_orderedTopAboveBottomAboveShoes`(y: TOP < BOTTOM < SHOES, 모두 0~1).
  - `clampPlacement_clampsOutOfRangeAndNaN`.
  - `canvas_rendersMannequinAndOneImagePerItem`, `canvas_layersBottomShoesTop`(z-index 순서 단언).
  - `drag_updatesPositionAndClamps`(캔버스 `getBoundingClientRect`를 목으로 두고 pointerDown→Move→Up, 캔버스 밖으로 끌어도 x,y가 0~1), `scaleSlider_updatesScale`, `readOnly_hasNoDragHandlers`.
- [ ] **Step 2: 실행해 실패 확인.**
- [ ] **Step 3: 구현.** 마네킹은 성별이 드러나지 않는 단순 SVG 실루엣을 직접 그린다. 좌표는 퍼센트로 배치해 화면 크기가 바뀌어도 유지한다.
- [ ] **Step 4: 실행해 PASS 확인.**
- [ ] **Step 5: Commit** `feat(frontend): mannequin canvas with manual adjustment`

---

### Task 9: 카탈로그 패널과 자동 배경 제거

**Files:**
- Create: `frontend/src/lib/cutout.ts`, `frontend/src/components/CatalogPanel.tsx`
- Modify: `frontend/package.json`(배경 제거 라이브러리)
- Test: `frontend/src/lib/cutout.test.ts`, `frontend/src/components/CatalogPanel.test.tsx`

**Interfaces:**
- Consumes: Task 7의 `api`, `CatalogItem` 타입, Task 8의 `PlacedItem`.
- Produces:
  - `getCutout(item: { imageUrl: string; preCut: boolean }): Promise<{ url: string; removed: boolean }>` — `preCut`이면 처리 없이 원본, 아니면 캐시(IndexedDB, 이미지 주소가 키)를 확인한 뒤 `/api/catalog/image?url=`로 받아 배경을 제거해 반환. 라이브러리 오류나 20초 초과 시 중계 원본 URL과 `removed:false`로 정상 반환한다(throw 하지 않음).
  - `<CatalogPanel onPick(item: CatalogItem, cutoutUrl: string): void />` — 상의/하의/신발 탭과 검색창.

구현 전에 선택한 라이브러리(후보: `@imgly/background-removal`)의 **현재 공식 문서로 API, 모델 파일 크기, 라이선스**를 확인하고 버전을 고정한다. 모델 로딩이 JCloud나 시연 노트북에서 너무 느리면 `preCut` 데모 항목 중심으로 시연하고 이 사실을 보고서에 적는다.

- [ ] **Step 1: 실패하는 테스트 작성** (배경 제거 라이브러리는 목).
  - `cutout`: `getCutout_preCut_skipsRemoval`, `getCutout_cachesResult`(같은 주소 두 번째 호출은 라이브러리를 부르지 않음), `getCutout_libraryThrows_fallsBackToOriginal`, `getCutout_timeout_fallsBackToOriginal`(가짜 타이머로 20초 경과, Review Focus 2).
  - `CatalogPanel`: `tabs_searchWithCategory`(탭 선택 후 검색하면 `category=BOTTOM` 등으로 요청), `emptyResult_showsEmptyMessage_notError`(Review Focus 3), `searchError_showsServerMessage`, `pick_callsOnPickWithCutoutUrl`, `pick_showsLoadingWhileCutting`.
- [ ] **Step 2: 실행해 실패 확인.**
- [ ] **Step 3: 구현.**
- [ ] **Step 4: 실행해 PASS 확인.** 로컬에서 실제 네이버 검색 결과 5~10개로 배경 제거 품질을 눈으로 확인해 시연용으로 쓸 안정적인 상품을 골라 기록한다(발표용 목록).
- [ ] **Step 5: Commit** `feat(frontend): catalog panel and background removal`

---

### Task 10: 코디 흐름 화면 (저장·공개·숨김·좋아요·가져오기)

**Files:**
- Create: `frontend/src/pages/OutfitEditorPage.tsx`, `MyOutfitsPage.tsx`, `PublicFeedPage.tsx`, `OutfitViewPage.tsx`, `frontend/src/lib/draftStore.ts`
- Test: 각 페이지 옆 `*.test.tsx`

**Interfaces:**
- Consumes: Task 7의 `api`, `useAuth`, `setUnauthorizedHandler`, Task 8의 `MannequinCanvas`, `PlacedItem`, Task 9의 `CatalogPanel`, `getCutout`.
- Produces: `type PlacedItemWithMeta = PlacedItem & { title: string; imageUrl: string; linkUrl?: string; price?: number }`(서버에 보낼 원본 주소와 상품 정보를 함께 든 편집 상태, `OutfitEditorPage.tsx`에서 export), `draftStore.save(key: string, draft: { title: string; items: PlacedItemWithMeta[] }): void`, `draftStore.load(key: string)`, `draftStore.clear(key: string)` — `sessionStorage` 기반. 저장된 코디의 옷은 `imageUrl`로 `getCutout`을 다시 불러 그린다(서버는 잘라낸 이미지를 저장하지 않는다).

화면의 버튼 표시는 사용자 안내일 뿐이고, 서버가 최종 결정권자다. 서버가 403·409를 돌려주면 그 `message`를 그대로 보여준다.

- [ ] **Step 1: 실패하는 테스트 작성.**
  - `myOutfits_showsActionsPerStatus`(DRAFT: 수정·공개·삭제 / PUBLISHED: 숨김 / HIDDEN: 동작 없음), `myOutfits_deleteConfirm_callsApi`.
  - `editor_save_postsItemsWithPlacement`(페이로드의 `x,y,scale`이 캔버스 상태와 같음), `editor_publishWithoutItems_showsServerMessage`(409 메시지 표시), `editor_loadsExistingDraft`.
  - `editorDraft_restoredAfterReLogin`: 저장 요청이 401이면 편집 내용을 `draftStore`에 저장하고 `/login?returnTo=/editor/…`로 이동, 다시 로그인해 돌아오면 같은 제목과 옷 배치가 복원된다(Review Focus 1).
  - `feed_like_conflict_showsMessage`(409 → "이미 좋아요" 류 서버 메시지), `feed_likeOwnOutfit_hidesButton`(UI 안내일 뿐), `feed_copy_success_navigatesToEditor`.
- [ ] **Step 2: 실행해 실패 확인.**
- [ ] **Step 3: 구현.**
- [ ] **Step 4: 실행해 PASS 확인.**
- [ ] **Step 5: 수동 통합 확인.** 백엔드와 프론트를 함께 띄워 가입 → 검색 → 입히기 → 저장 → 공개 → 다른 계정으로 좋아요·가져오기를 한 번 끝까지 해 본다.
- [ ] **Step 6: Commit** `feat(frontend): outfit workflow pages`

---

### Task 11: 배포 마무리, 문서, 시연

**Files:**
- Modify: `README.md`
- Create: `docs/report.md`, `docs/report.pdf`, `docs/demo-script.md`

- [ ] **Step 1: README.** 서비스 소개, 사용 기술, 설치·실행 명령, 환경변수 항목(`.env.example`와 일치), DB 초기화와 예시 데이터(시드) 방법, 테스트 실행 방법(`./gradlew test`, `npm test -- --run`)을 다른 사람이 순서대로 따라 할 수 있게 쓴다.
- [ ] **Step 2: 최종 배포.** `scripts/build.sh`로 빌드해 JCloud에 배포하고, 시드 계정(`user1`, `user2`, `admin`)이 있는지 확인한다.
- [ ] **Step 3: 다른 기기에서 확인.** 배포 주소로 `user1` 로그인 → 코디 작성·공개, `user2`로 같은 코디 수정 시도가 403, 좋아요 두 번째 요청이 409, 가져오기 성공, `admin` 숨김 성공을 확인한다.
- [ ] **Step 4: 전체 테스트.** `./gradlew test`와 `npm test -- --run` 둘 다 PASS. 실패한 것은 숨기지 않고 보고서에 남긴다.
- [ ] **Step 5: 보고서** `docs/report.md`에 5개 절을 쓴다: 서비스 소개와 범위(구현한 것과 안 한 것), 설계(ERD, 코디 상태전이도, 주요 API, 상태 변경의 주체와 조건), 구현과 설계 결정(JWT를 `localStorage`에 두는 선택과 그에 따른 XSS 위험, 서버가 토큰을 즉시 폐기할 수 없는 한계, 헤더 방식이라 CSRF 보호를 끈 이유, 잘라낸 이미지를 서버에 저장하지 않는 선택 등), 검증 결과(테스트 시나리오 표: 준비 상태·수행 동작·예상 결과·실제 결과, 화면 확인 캡처, 알려진 오류와 제한사항), 기여와 자료 활용(개인별 구체적 기여, **AI 활용 부분과 출처**, 데모 이미지 출처). PDF로 내보내 `docs/report.pdf`에 둔다.
- [ ] **Step 6: 시연 영상** `docs/demo-script.md` 순서대로 1~3분: 검색→입히기→수동 보정→저장→공개, 대표 예외 2개(다른 사용자의 수정 거절, 중복 좋아요 거절), 규칙을 검사하는 코드(`OutfitService`)와 DB 반영 설명. 두 사람이 각자 맡은 부분을 설명한다. 링크 열람 권한을 확인한다.
- [ ] **Step 7: 제출 준비.** 최종 커밋·푸시 후 `git rev-parse HEAD`로 SHA를 적고, 교수 열람 권한과 LMS 입력 항목(이름·학번·팀원, GitHub URL, SHA, JCloud 주소·테스트 계정, 영상 링크, PDF)을 점검한다.
- [ ] **Step 8: Commit** `docs: README, report, demo script`

---

## 일정이 밀릴 때

먼저 포기하는 순서: 좋아요(Task 5 일부) → 자동 배경 제거(Task 9의 `getCutout`을 `preCut` 데모 이미지만 쓰도록 단순화) → 네이버 검색(예시 데이터만 사용). Task 0~4, 8, 10(저장·공개·숨김)과 Task 11은 지킨다.

## 권장 일정

- 12/5~12/8: Task 0, 1 (JCloud 초기 배포 확인 포함)
- 12/9~12/13: Task 2~5(백엔드), Task 7, 8(프론트)
- 12/14~12/16: Task 6, 9, 10
- 12/17: Task 11
- 12/18: 최종 점검과 제출(여유)

역할 분담 제안: 백엔드 담당은 Task 1~6과 11의 배포, 프론트 담당은 Task 7~10. 계약표에 맞춰 각자 작업하되, 서로의 코드를 리뷰하고 시연에서 전체 흐름을 모두 설명할 수 있어야 한다.
