# 코디 피팅

마네킹에 옷을 겹쳐 입혀 코디를 미리 보고, 코디를 저장·공개·좋아요·가져오기 할 수 있는 2D 피팅 웹서비스입니다. (웹서비스설계 Term Project)

> 서비스 소개, 실행 방법, 환경변수, DB 초기화, 테스트 방법은 Task 11에서 채웁니다.

## 구성

- `backend/` Spring Boot (Java 17 호환, Gradle)
- `frontend/` React + TypeScript + Vite
- `docs/` 설계 문서와 구현 계획

## 개발 실행(임시)

```
cd backend && ./gradlew bootRun
cd frontend && npm install && npm run dev
```

## 배포 (JCloud)

1. 빌드: 저장소 루트에서 `bash scripts/build.sh` — 프론트를 빌드해 백엔드 정적 자원으로 복사하고 `backend/build/libs/backend-0.0.1-SNAPSHOT.jar`를 만든다. jar 하나가 화면과 API를 함께 서빙한다.
2. 실행: `SPRING_PROFILES_ACTIVE=prod java -jar backend-0.0.1-SNAPSHOT.jar` (포트는 `PORT`, 기본 8080). 운영 프로필은 `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` 환경변수가 필요하다.
3. 확인: 다른 기기에서 `https://<JCloud 주소>/api/health`가 `{"status":"UP"}`이고, `/login`을 직접 열어도 앱이 뜨는지 본다.

> JCloud의 실제 배포 절차(업로드 방법, 지원 DB, 실행 방식)는 수업 자료와 교수·조교 안내로 확인한 뒤 이 절을 갱신한다. 확인 전에는 위 내용이 로컬에서 검증된 부분(빌드와 jar 실행)까지다.

## 테스트

```
cd backend && ./gradlew test
cd frontend && npm test -- --run
```
