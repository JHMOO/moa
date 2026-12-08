# Copilot 안내

이 저장소의 작업 규칙은 전부 `AGENTS.md`에 있습니다. 제안을 만들기 전에 그 문서를 기준으로 삼으세요.

핵심 규칙:

- 모은 Expo SDK 58 / React Native / TypeScript 앱이고, 데이터는 기기에만 저장합니다(AsyncStorage, 서버 없음).
- 날짜 키는 로컬 시간대 `YYYY-MM-DD`, 완료 로그는 `"YYYY-MM-DD#루틴id"` 평면 맵입니다.
- 버전의 기준은 `app.json`의 `expo.version`입니다. 앱 코드를 바꾸는 작업은 마치기 전에 `npm run version:patch`로 패치 버전을 정확히 한 번 올리세요. 이미 main보다 올라가 있으면 다시 올리지 마세요.
- 문서만 바꾸는 작업에서는 버전을 올리지 않습니다.
- 기능을 바꾸면 `README.md`와 `CHANGELOG.md`도 함께 고치세요.
