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

## 테스트

```
cd backend && ./gradlew test
cd frontend && npm test -- --run
```
