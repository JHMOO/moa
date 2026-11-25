# 매일 루틴 (Daily Routine) — 1단계

매일 지키고 싶은 일을 체크하는 iOS 스타일 루틴 앱입니다.
**Expo(React Native) + TypeScript** 로 만들어서, Windows PC에서 `npx expo start` 를 켜고
아이폰 **Expo Go** 앱으로 QR만 찍으면 네이티브 빌드 없이 바로 실행됩니다.

| 화면 | 내용 |
| --- | --- |
| **오늘** | 오늘의 루틴을 큰 터치 영역으로 체크. 완료 시 햅틱 + 스프링 애니메이션, 진행률 카드 |
| **이번 주** | 월~일 기준 루틴별 `3 / 7회` 달성 횟수, 요일별 완료 도트, 주간 합계 |

---

## 1. 실행 방법 (Windows → 아이폰 Expo Go)

### 준비물
- **Node.js LTS** (18 이상, 20/22 권장) — https://nodejs.org
- **Git for Windows** — https://git-scm.com
- **아이폰 + Expo Go 앱** (App Store에서 설치, 최신 버전)

### 순서

```bash
# 1) 저장소 복제
git clone https://github.com/JHMOO/daily-routine-app.git
cd daily-routine-app

# 2) 패키지 설치 (최초 1회, 3~5분)
npm install

# 3) 개발 서버 실행
npx expo start
```

4) 터미널에 QR 코드가 나오면
   - **아이폰 기본 카메라**로 QR을 찍고 "Expo Go에서 열기"를 누르거나,
   - **Expo Go 앱** → `Scan QR code` 로 QR을 찍습니다.

5) 잠시 뒤 앱이 아이폰에서 실행됩니다. (첫 실행 시 샘플 루틴 3개가 자동으로 생깁니다.)

### 잘 안 될 때

| 증상 | 해결 |
| --- | --- |
| QR을 찍어도 연결이 안 됨 | PC와 아이폰이 **같은 Wi-Fi**에 있는지 확인 → 안 되면 `npx expo start --tunnel` 로 실행 (인터넷만 있으면 됨, 느릴 수 있음) |
| "Unable to connect" / 계속 로딩 | Windows **방화벽에서 Node.js 허용** (사설 네트워크), 또는 위의 `--tunnel` 사용 |
| Expo Go에서 "SDK 58을 지원하지 않습니다" | App Store에서 **Expo Go 업데이트** (이 프로젝트는 Expo SDK 58) |
| 코드를 고쳤는데 반영이 안 됨 | 터미널에서 `r` (reload) 또는 앱을 흔들어 Reload |

> Expo Go는 **1단계 앱 실행용**입니다. 2단계의 iOS 위젯(WidgetKit)은 Expo Go에서 동작하지 않아
> development build(EAS Build 또는 `npx expo run:ios`, macOS 필요)가 필요합니다. 아래 6번(EAS Build), 7번 참고.

---

## 2. 기능

**오늘 화면**
- 루틴 체크: 행 아무 곳이나 누르면 완료/해제, 완료 시 `expo-haptics` 임팩트 햅틱
- 이번 주 목표를 채우는 순간 성공 알림 햅틱이 한 번 더 울림
- 상단 카드: 오늘 `n / m 완료` + 퍼센트 진행바 + 이번 주 누적 횟수
- 루틴 추가: `＋ 루틴 추가`
  - 이모지 28종 선택, 이름 입력(최대 24자), 주간 목표 `1~7회`(7 = 매일)
- 루틴 수정/삭제: 행을 **길게 누르면** 수정 시트 (삭제 시 확인 → 그 루틴의 기록도 함께 삭제)
- 라이트/다크 모드 자동 대응 (`userInterfaceStyle: automatic`)

**이번 주 화면 (월~일)**
- 루틴별 `3 / 7회` : 이번 주 달성 횟수 / 주간 목표
- 월~일 요일별 완료 도트 (완료 = 초록 체크, 오늘 = 파란 테두리, 아직 오지 않은 날 = 흐림)
- 요일 스트립: 오늘 날짜 강조 + 루틴을 하나라도 한 날에 초록 점
- 주간 요약: 총 달성 / 총 목표, 목표 달성 루틴 수, 활동한 날 수
- 카드를 누르면 해당 루틴 수정

**데이터**
- `@react-native-async-storage/async-storage` 로 기기 안에 로컬 저장 (서버·로그인 없음)
- 자정을 넘기면 앱을 켜 둔 상태에서도 오늘/이번 주가 자동으로 새로 계산됨

---

## 3. 폴더 구조

```
App.tsx                     루트: 탭 전환, 시트 연결, 테마/상태 주입
index.ts                    expo registerRootComponent
src/
  models/types.ts           Routine, CompletionLog, PersistedState (2단계 위젯과 공유할 모델)
  constants/routines.ts     이모지 목록, 주간 목표 선택지, 샘플 루틴 3개, id 생성
  theme.ts                  iOS 라이트/다크 팔레트, useTheme()
  utils/date.ts             YYYY-MM-DD 변환, 월요일 시작 주차, 한국어 날짜 포맷
  utils/week.ts             완료 키, 요일별 도트, 이번 주 n/목표, 연속 달성 계산
  storage/routineStorage.ts AsyncStorage 읽기/쓰기, 스키마 버전, 샘플 시드
  storage/widgetSnapshot.ts 2단계 위젯용 App Group JSON 스냅샷 빌더
  hooks/useRoutineStore.ts  상태 + 저장 + 햅틱 (체크/추가/수정/삭제)
  hooks/useTodayKey.ts      오늘 날짜 키 (자정 넘김 자동 반영)
  components/               RoutineRow, CheckCircle, ProgressBar, TodaySummaryCard,
                            WeekStrip, WeekRoutineCard, AddRoutineSheet, TabBar
  screens/TodayScreen.tsx   오늘 화면
  screens/WeekScreen.tsx    이번 주 화면
```

---

## 4. 데이터 모델

모든 날짜 키는 **기기 로컬 시간대의 `YYYY-MM-DD`** 입니다 (UTC를 쓰면 한국 시간 새벽에 하루가 밀립니다).

```ts
export interface Routine {
  id: string;        // 안정적인 고유 id (2단계 위젯/AppIntent도 같은 id 사용)
  title: string;     // "영어 스피킹 10분"
  emoji: string;     // "🗣️"
  weeklyGoal: number;   // 1~7 (월~일 기준 목표 횟수)
  createdAt: number;
  sortOrder: number;
}

// 완료 로그: 키 하나 = "그날 그 루틴을 했다", 값 = 완료 시각(epoch ms)
export type CompletionKey = `${string}#${string}`;  // "2026-11-25#rtn_ab12cd"
export type CompletionLog = Record<CompletionKey, number>;
```

완료 로그를 **날짜별 배열이 아니라 평면(flat) 맵**으로 둔 이유는 2단계 때문입니다.
앱 인텐트(AppIntent)가 위젯에서 체크를 누를 때 키 하나만 쓰면 되고, Swift에서는
`[String: Double]` 하나만 읽고 쓰면 됩니다.

주간 계산은 `src/utils/week.ts` 한 곳에 모여 있습니다.

- `getWeekDays(reference)` — 그 주의 월~일 7일 (오늘/미래 여부 포함)
- `getRoutineWeekProgress(routine, log, days)` — `completedDays[7]`, `completedCount`, `goal`, `ratio`
- `getWeekSummary(routines, log, days)` — 총 달성/총 목표, 목표 달성 루틴 수, 활동일 수
- `getCurrentStreak(log, routineId, reference)` — 오늘까지 이어진 연속 달성 일수

---

## 5. 검증한 것

이 저장소의 코드는 커밋 전에 아래를 실제로 실행해 확인했습니다.

| 명령 | 결과 |
| --- | --- |
| `npm install` | 성공 (Expo SDK 58, React Native 0.88, React 19.3) |
| `npx tsc --noEmit` | 타입 오류 0건 (`strict: true`) |
| `npx expo export --platform ios` | iOS 번들 생성 성공 (631 modules) |
| `npx expo-doctor` | 20/20 검사 통과 |
| `app.json`·`eas.json` JSON 검증 + `npx expo config` | `expo.extra.eas.projectId` 정상 반영 확인 (EAS 연동 후) |
| `src/utils/date.ts`·`week.ts` 단위 검증 | 월요일 시작 주차, 월 경계 주(11/30–12/6), 요일 도트, n/목표, 연속 달성, 빈 목록 등 전부 통과 |

아이폰 실기기 화면은 Expo Go로 `npx expo start` 후 확인해 주세요 (이 저장소는 에뮬레이터 없이 작성됨).

---

## 6. EAS Build (클라우드 iOS 빌드) 시작하기

맥 없이 Windows에서도 아이폰에 설치되는 앱(development build)을 만들려면 **EAS Build**를 씁니다.
필요한 설정은 이미 저장소에 들어 있습니다.

| 파일 | 내용 |
| --- | --- |
| `app.json` | `expo.extra.eas.projectId` = `851f832d-234c-46bc-9578-d99a872266b9` (expo.dev 프로젝트와 연결) |
| `eas.json` | 빌드 프로파일 `development` / `development-simulator` / `preview` / `production` |

### 6.1 프로파일

| 프로파일 | 용도 |
| --- | --- |
| `development` | development build(개발 클라이언트)를 실기기에 internal distribution으로 설치. 2단계 위젯 작업은 이 빌드로 진행 |
| `development-simulator` | iOS 시뮬레이터용 development build (맥이 있을 때만) |
| `preview` | 실기기 설치용 internal 배포 빌드 (development client 없음) |
| `production` | 스토어 제출용. 빌드 번호 자동 증가(`autoIncrement`) |

`eas.json`의 `cli.appVersionSource`는 `remote`입니다. 앱 버전·빌드 번호는 expo.dev 프로젝트에서 관리됩니다.

### 6.2 expo.dev에서 GitHub 연동하기

1. https://expo.dev 에 로그인합니다. (계정이 없으면 가입)
2. **계정에 GitHub 연결** — expo.dev/settings → **Connections → GitHub → Connect** 에서 Expo GitHub App을 설치·승인하고 **Link installation** 으로 연결합니다.
3. **프로젝트에 저장소 연결** — **Projects → `daily-routine-app` → Project settings → GitHub** 에서
   **Connect a GitHub repository** → `JHMOO/daily-routine-app` 을 찾아 **Connect** (소스 루트는 `/` 그대로).
4. 연결 후에는 **Builds** 페이지에서 플랫폼을 골라 빌드를 시작할 수 있고(커맨드라인 없이),
   PR에 `eas-build-ios:development` 같은 라벨을 붙여 자동 빌드도 돌릴 수 있습니다.
   `git push` 로 올린 커밋도 프로젝트 화면에서 함께 보입니다.

### 6.3 빌드 실행 (Windows 터미널)

```bash
# 1) Expo 계정 로그인 (한 번만)
npx eas-cli@latest login

# 2) development build 만들기 (아이폰 실기기 설치용)
npx eas-cli@latest build --profile development --platform ios
```

- iOS 빌드는 **Apple 계정 로그인**을 요구합니다. 처음 실행하면 EAS가 Apple ID 로그인과
  기기 등록(UDID)을 안내합니다. 무료 Apple ID로도 development 빌드는 가능하지만 프로비저닝
  프로파일 유효기간이 7일이라 자주 다시 빌드해야 하고, TestFlight·스토어 배포에는
  유료 Apple Developer Program($99/년)이 필요합니다. (세부 조건은 EAS가 안내하는 내용을 따르세요.)
- Android는 계정 없이 `--platform android` 로 APK(internal)를 만들 수 있습니다.
- 빌드가 끝나면 터미널과 expo.dev **Builds** 탭에 설치 링크(QR)가 나옵니다. 아이폰에서 열어 설치하세요.
- 웹에서 빌드하려면 expo.dev **Builds** 페이지에서 플랫폼과 프로파일을 골라 시작하면 됩니다.
- PR 라벨 자동 빌드를 쓰려면 해당 프로파일 `eas.json` 에 `ios.image` / `android.image` 를 `"latest"` 로 지정해야 합니다.

> 빌드는 Expo 클라우드에서 실행되므로 PC를 꺼도 됩니다. 무료 플랜은 월 빌드 횟수·동시 빌드 수에
> 제한이 있으니 필요할 때만 돌리세요.

---

## 7. 2단계: iOS 위젯(WidgetKit + AppIntent) 연동 설계

1단계는 위젯에 바로 붙일 수 있도록 데이터 모델과 주차 계산을 화면에서 분리해 두었습니다.
2단계에서 할 일은 다음과 같습니다.

### 7.1 App Group 공유 저장소

- bundle id: `com.jhmo.dailyroutine` (app.json에 설정됨), URL scheme: `dailyroutine://`
- App Group(제안): `group.com.jhmo.dailyroutine`
- 저장 키(제안): `widget_snapshot` — `UserDefaults(suiteName:)` 에 JSON 문자열

앱이 상태를 저장할 때 `src/storage/widgetSnapshot.ts` 의 `buildWidgetSnapshot(state)` 결과를
같은 JSON으로 써 두면, 위젯 확장은 RN 런타임 없이 그 JSON만 읽어 화면을 그립니다.

```jsonc
{
  "version": 1,
  "generatedAt": 1764040582000,
  "weekStart": "2026-11-23",
  "todayKey": "2026-11-25",
  "completions": { "2026-11-25#rtn_ab12cd": 1764040500000 },
  "routines": [
    {
      "id": "rtn_ab12cd",
      "title": "영어 스피킹 10분",
      "emoji": "🗣️",
      "weeklyGoal": 5,
      "completedCount": 3,
      "isGoalReached": false,
      "completedDays": [true, true, true, false, false, false, false],
      "isCompletedToday": true,
      "currentStreak": 3
    }
  ]
}
```

### 7.2 단계별 작업

1. **development build로 전환** — `npx expo prebuild -p ios` 로 `ios/` 생성
   (Expo Go로는 위젯 확장을 붙일 수 없음. macOS 또는 EAS Build 필요)
2. **App Group 추가** — 메인 앱과 위젯 타깃에 같은 `group.com.jhmo.dailyroutine` 활성화
3. **Widget Extension 타깃 추가** — Small/Medium 위젯: 오늘 루틴 목록 + 체크 상태
4. **AppIntent** (`ToggleRoutineCompletionIntent`) — `perform()`에서
   App Group UserDefaults의 `completions`에 `"{오늘}#{id}"` 키를 쓰고 즉시 위젯 리로드
   (`WidgetCenter.shared.reloadAllTimelines()`), 햅틱은 `UIImpactFeedbackGenerator`
5. **양방향 병합** — 앱은 시작/포그라운드 복귀 시(`AppState`) App Group JSON을 읽어
   AsyncStorage 상태와 합칩니다. 위젯이 먼저 쓴 완료 기록을 앱이 덮어쓰지 않도록
   "더 최신 `completedAt`" 기준으로 병합하는 것이 안전합니다.
6. 위젯에서 앱 열기: `dailyroutine://today` 딥링크 (`scheme` 설정 완료)

### 7.3 참고

- 위젯 체크는 위젯 프로세스에서 끝나므로 "0.1초 체크"에 알맞습니다. 앱이 꺼져 있어도 동작합니다.
- 1단계의 `CompletionLog` 키 규칙(`YYYY-MM-DD#routineId`)을 Swift에서 그대로 쓰면
  2단계에서 데이터 마이그레이션이 필요 없습니다.

---

## 8. 다음에 붙이면 좋은 것

- 알림 리마인더 (`expo-notifications`, 시간대별 루틴 알림)
- 루틴별 통계(월간 달성률, 캘린더 히트맵)
- 루틴 순서 변경(드래그) · 루틴 그룹
- iCloud 동기화가 필요하면 AsyncStorage → SQLite/SwiftData로 교체

---

Expo의 `blank-typescript` 템플릿에서 시작했습니다. 앱 코드는 자유롭게 수정하세요.
