@AGENTS.md

# Claude Code 안내

이 저장소의 작업 규칙은 전부 `AGENTS.md`에 있습니다. 작업을 시작하기 전에 반드시 읽고 따르세요.

핵심만 다시 적으면:

- 버전의 기준은 `app.json`의 `expo.version`입니다.
- 앱 코드(`src/`, `App.tsx`, `index.ts`, `targets/`, `modules/`, `plugins/`)를 바꾸는 작업은 마치기 전에 `npm run version:patch`로 패치 버전을 정확히 한 번 올리세요. 이미 main보다 올라가 있으면 다시 올리지 마세요.
- 문서만 바꾸는 작업에서는 버전을 올리지 않습니다.
- 기능을 바꾸면 `README.md`와 `CHANGELOG.md`도 함께 고치세요.
