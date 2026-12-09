# 모아 (Moa) — 에이전트 작업 안내

이 문서는 이 저장소에서 작업하는 모든 AI 에이전트와 사람이 따라야 할 기준 문서입니다.
도구별 안내 파일(CLAUDE.md, GEMINI.md 등)은 전부 이 문서를 가리키니, 규칙은 여기서만 고치세요.

## 프로젝트 개요

- **모아**는 매일의 루틴을 체크하고 달성률을 모아 보는 앱입니다. (“매일의 작은 체크가 쌓이는 곳”)
- 기술: Expo SDK 58 · React Native 0.88.1 · TypeScript
- 데이터는 기기 안에만 저장합니다(AsyncStorage). 계정도 서버도 없습니다.
- 배포: 아이폰은 AltStore(서명 없는 IPA), 안드로이드는 APK. GitHub 릴리스를 발행하면 `ios-ipa` 워크플로가 IPA를 빌드해 릴리스에 붙입니다.
- AltStore 소스는 둘입니다. `feat/ios-**` 브랜치에 푸시하면 IPA가 빌드돼 **개발 소스**(`altstore` 브랜치 `source-dev.json`, 개발자 본인 테스트용)에 자동 게시되고, **베타 테스터용 소스**(`source.json`)는 GitHub 릴리스를 발행할 때만 갱신됩니다. 테스트 빌드가 필요하면 브랜치 이름을 `feat/ios-`로 시작하세요.
- 자세한 설계와 개발 기록은 `docs/DEVELOPMENT.md`, 변경 기록은 `CHANGELOG.md`를 보세요.

## 구조

```
App.tsx                 탭 · 시트 · 위젯 동기화
index.ts                진입점
src/models              타입 (Routine, CompletionLog 등)
src/constants           루틴 상수, 이모지 팔레트
src/utils               날짜 · 기간 · 스트릭 · 목표 횟수 판정
src/storage             로컬 저장, 백업, 리마인더, 건강 연동, 위젯 스냅샷
src/hooks               루틴 저장소, 설정, 스와이프, 오늘 날짜
src/components          행, 카드, 시트, 이번 주 띠, 위젯 미리보기
src/screens             루틴 · 달성률 · 위젯 · 설정
targets/widget          iOS 위젯 (Swift WidgetKit + AppIntent)
modules/moa-widget      iOS 위젯 브리지 네이티브 모듈
modules/moa-health      건강 앱(HealthKit) 연동 네이티브 모듈 (iOS 전용)
plugins                 안드로이드 위젯 Expo 설정 플러그인 (Kotlin)
```

## 명령

```bash
npm install
npx expo start        # 개발 서버
npm run typecheck     # tsc --noEmit
```

## 설계 원칙 (깨지 마세요)

- 날짜 키는 기기 로컬 시간대의 `YYYY-MM-DD`입니다. UTC로 바꾸지 마세요.
- 완료 로그는 날짜별 배열이 아니라 `"YYYY-MM-DD#루틴id"` 평면 맵입니다. 위젯과 AppIntent가 같은 형식을 씁니다.
- 위젯(안드로이드·iOS)은 앱이 만든 JSON 스냅샷을 읽어 그립니다. 스냅샷 형식을 바꾸면 앱 미리보기와 양쪽 위젯을 함께 고치세요.
- 색상은 `src/theme.tsx`의 팔레트만 씁니다. (라이트 바탕 `#FAF9F6`, 다크 바탕 `#1C1C1E`, 포인트 `#2C7FF9`)

## 버전 규칙 (필수)

- 버전의 기준은 `app.json`의 `expo.version` 하나입니다. (현재 1.2.0)
- 앱 코드(`src/`, `App.tsx`, `index.ts`, `targets/`, `modules/`, `plugins/`)를 바꾸는 작업은, **마치기 전에 `npm run version:patch`를 실행해 패치 버전을 정확히 한 번 올립니다.** 예: 1.2.0 → 1.2.1
- 한 브랜치/PR에서는 한 번만 올립니다. 이미 main보다 패치 버전이 올라가 있으면 다시 올리지 마세요.
- 버전 숫자를 손으로 고치지 마세요. 스크립트가 `app.json`, `package.json`, `package-lock.json`, README 배지를 함께 맞춥니다.
- 문서만 바꾸는 작업(README, docs, 이 문서 등)에서는 버전을 올리지 않습니다.
- minor/major 버전(가운데·첫 자리)을 올릴 때는 먼저 사용자에게 확인을 받으세요.
- PR을 올리면 `Version check` 워크플로가 이 규칙을 검사합니다. 앱 코드를 바꾸고도 패치 버전이 안 올라가 있으면 실패합니다.

## 문서 동기화

- 기능을 추가·변경하면 `README.md`의 기능 설명과 `CHANGELOG.md`를 함께 고치세요.
- 설계가 바뀌면 `docs/DEVELOPMENT.md`도 맞추세요. 문서는 코드보다 뒤처지기 쉽습니다.
