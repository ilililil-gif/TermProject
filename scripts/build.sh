#!/usr/bin/env bash
# 프론트를 빌드해 백엔드의 정적 자원으로 복사한 뒤 실행 가능한 jar를 만든다.
# 결과: backend/build/libs/*.jar
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
STATIC="$ROOT/backend/src/main/resources/static"

cd "$ROOT/frontend"
npm ci
npm run build

mkdir -p "$STATIC"
# demo 폴더(미리 잘라 둔 예시 이미지)는 남기고 이전 빌드 산출물만 교체한다.
rm -rf "$STATIC/assets" "$STATIC/index.html"
cp -r dist/. "$STATIC/"

cd "$ROOT/backend"
./gradlew bootJar
ls -1 build/libs/*.jar
