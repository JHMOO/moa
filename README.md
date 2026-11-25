# 매일 루틴 (Daily Routine)

매일 지키고 싶은 일을 체크하는 **미니멀 리스트** 루틴 앱입니다.
**Expo(React Native) + TypeScript** 로 만들어서, Windows PC에서 `npx expo start` 를 켜고
아이폰 **Expo Go** 앱으로 QR만 찍으면 네이티브 빌드 없이 바로 실행됩니다.

| 탭 | 내용 |
| --- | --- |
| **오늘** | 오늘의 루틴을 행 전체 터치로 체크. 이모지 + 이름 한 줄 + 오른쪽 동그란 체크 |
| **달성률** | `주간 / 월간 / 연간` 전환. 루틴별 달성률 % + 월간은 **2열 정사각 타일**, 연간은 **이모지 포인트 컬러 잔디** |
| **위젯** | iOS 홈 화면 위젯 **미리보기 2종**(오늘 체크 · 달성률)을 **소 1:1 / 중 2:1 / 대 2:2** 규격 그대로 + 위젯 설정 |
| **설정** | **앱 포인트 색상**(동그란 스와치 12색) · **테마**(시스템/라이트/다크) · 햅틱 · 버전 |

> 디자인: 따뜻한 오프화이트(`#FAF9F6`, 다크 `#111111`) 바탕에 **1px 헤어라인과 동그란 체크**만 남긴 리스트입니다.
> 강조색은 사용자가 설정에서 고른 **앱 포인트 색**(기본 앰버) 하나로 통일되고, 라이트/다크 팔레트는 `src/theme.tsx` 에 있습니다.
> 아래쪽에는 폭을 다 쓰는 알약 탭바가, 그 **바로 위 오른쪽**에는 동그란 `+` 버튼이 떠 있습니다.

---

## 1. 실행 방법 (Windows → 아이폰 Expo Go)

### 준비물
- **Node.js LTS** (18 이상, 20/22 권장) — https://nodejs.org
- **Git for Windows** — https://git-scm.com
- **아이폰 + Expo Go 앱** (App Store에서 설치, 최신 버전)

### 순서

```bash
# 1) 저장소 복제 (이미 받았다면 생략)
git clone https://github.com/JHMOO/daily-routine-app.git
cd daily-routine-app

# 2) 최신 코드로 갱신
git pull origin main

# 3) 패키지 설치 (최초 1회 또는 package.json 이 바뀌었을 때)
npm install

# 4) 개발 서버 실행
npx expo start
```

4) 터미널에 QR 코드가 나오면
   - **아이폰 기본 카메라**로 QR을 찍고 "Expo Go에서 열기"를 누르거나,
   - **Expo Go 앱** → `Scan QR code` 로 QR을 찍습니다.

5) 잠시 뒤 앱이 아이폰에서 실행됩니다. (첫 실행 시 샘플 루틴 3개가 자동으로 생깁니다.)

### 잘 안 될 때

| 증상 | 해결 |
| --- | --- |
| QR을 찍어도 연결이 안 됨 | PC와 아이폰이 **같은 Wi-Fi**인지 확인 → 안 되면 `npx expo start --tunnel` (인터넷만 있으면 됨, 느릴 수 있음) |
| "Unable to connect" / 계속 로딩 | Windows **방화벽에서 Node.js 허용** (사설 네트워크), 또는 위의 `--tunnel` 사용 |
| Expo Go에서 "SDK 58을 지원하지 않습니다" | App Store에서 **Expo Go 업데이트** |
| 코드를 고쳤는데 반영이 안 됨 | 터미널에서 `r` (reload) 또는 앱을 흔들어 Reload |

> Expo Go는 **앱 실행용**입니다. 실제 홈 화면 위젯(WidgetKit)은 Expo Go에서 동작하지 않아
> development build(EAS Build 또는 `npx expo run:ios`, macOS 필요)가 필요합니다. 7번 참고.

---

## 2. 기능

### 오늘
- 루틴 체크: 행 아무 곳이나 누르면 완료/해제 (설정 › 햅틱 진동이 켜져 있으면 `expo-haptics` 선택 햅틱)
- 상단: 연도 · 굵은 날짜 · 오른쪽 `n / m` 카운터 — 카드 없이 제목만
- 루틴마다 이모지 + 이름 한 줄, 오른쪽 동그란 체크 (완료하면 이모지 포인트 컬러로 채워짐)
- 루틴 추가: 탭바 바로 위 오른쪽의 동그란 `+` 버튼. 이름을 길게 누르면 수정/삭제

### 루틴 추가·수정 시트
- **이름을 입력하면 어울리는 이모지를 실시간 추천** (한글·영문 키워드)
  - 예: `물 마시기` → 💧, `스트레칭` → 🧘, `영어 스피킹` → 🗣️, `독서` → 📚, `비타민` → 💊,
    `러닝` → 🏃, `일기` → ✍️, `설거지` → 🧺, `코딩` → 💻, `금연` → 🚭, `가계부` → 💰 …
  - 아직 직접 고르지 않았다면 **1순위 추천을 자동 선택**하고, 직접 고른 뒤에는 그 선택을 유지
    (추천 칩은 계속 보이고, `추천으로 되돌리기` 로 언제든 복귀)
- **이모지를 키보드로 직접 입력**: 이름 왼쪽 이모지 칸을 누르면 아이폰 **이모지 키보드**로 애플이 지원하는 모든 이모지를 넣을 수 있음
  - `🧘‍♀️`·`🧑‍💻`·`👍🏽`·`🇰🇷`처럼 여러 코드포인트로 된 이모지도 **한 덩어리로 유지** (`src/utils/emojiText.ts`)
  - 여러 글자가 들어와도 **마지막 이모지 1개**만 남기고, 한글·영문은 이모지 칸에 들어가지 않음
  - 키보드로 직접 넣은 이모지는 "직접 고른 것"으로 보고 추천이 덮어쓰지 않음
- 자주 쓰는 이모지 40종, 주간 목표 `1~7회`(7 = 매일)
- 맨 아래 **오늘 화면 미리보기**로 저장 후 모습을 미리 확인
- 시트 하단에 **항상 보이는 큰 저장 버튼 하나** (상단에는 `취소`만 — 같은 일을 하는 버튼을 두 곳에 두지 않음)
- 이름이 비어 있으면 저장 버튼이 회색으로 죽어 있지 않고, **누르면 그 자리에서 `이름을 입력하면 저장할 수 있어요` 안내**가 뜨고 이름 칸으로 커서가 갑니다

### 달성률
- 상단 세그먼트: **주간 | 월간 | 연간** (유리 썸이 미끄러지는 컨트롤)
- 요약 카드: 기간 달성률 %, 달성/목표, 활동일 수
- **주간**: 루틴별 카드 한 줄 — 달성 횟수(`3 / 7회`) · 달성률 % 배지 · 월~일 요일 도트 (오늘 = 파란 테두리)
- **월간**: **2열 정사각 타일 그리드** — 화면 반폭을 꽉 채우는 타일 안에 이번 달 7열 달력이 꽉 차서
  오른쪽 여백이 사라지고, 한 화면에 4~6개 루틴이 한눈에 들어옵니다. 완료한 날은 그 루틴 이모지의 포인트 컬러로 채움
- **연간**: 올해 1월 1일~12월 31일을 **52~53주 × 7요일 잔디**로 배치, 완료한 날을 같은 색으로 채움
- 월간·연간 달성률은 **"지나간 날 수"를 분모**로 계산 (미래는 세지 않음)

### 위젯
아이폰 홈 화면 위젯의 **고정 규격 세 가지**를 그대로 씁니다.
**소 (Small, 1:1 정사각형) · 중 (Medium, 2:1 가로형) · 대 (Large, 2:2 큰 정사각형)** — 미리보기 카드도 실제 비율로 그립니다
(소형은 실제 155pt/329pt 비율대로 화면 폭의 약 46%).

- ① **바로 달성 체크 위젯**: 탭해서 바로 체크/해제. **미리보기 안의 체크를 직접 눌러 체험** 가능 (실제 기록도 함께 바뀝니다)
  - 크기(`소 | 중 | 대`)만 고르면 **표시 개수와 레이아웃이 자동으로** 맞춰집니다
    (소=3개, 중=4개, **대=16개 — 2열 × 8줄 그리드**)
- ② **달성률 위젯**: 크기(`소 | 중 | 대`) + 기간(`주간 | 월간 | 연간`)
  - **소**: `주간 | 월간`만 (연간은 비활성화 + 안내, 연간에서 소로 줄이면 자동으로 주간)
  - **중·대**: `주간 | 월간 | 연간` 모두
  - **대형은 2열 그리드 — 주간·월간·연간 모두 8개(2열 × 4줄)**를 한 칸에 이모지·이름·달성 수 + 기간 시각화로 담습니다
  - 미리보기가 선택한 규격과 기간을 실제로 그립니다 — 주간 도트 / 월간 사각박스 / 연간 잔디
- 설정: **위젯에 표시할 루틴 선택**, **완료한 항목 표시 여부**
- 설정은 `AsyncStorage`에 저장되고, 같은 값이 **위젯 스냅샷 JSON v3**(`widgetSnapshot.ts`)에도 함께 기록됨
  (2단계 WidgetKit이 그대로 읽습니다. 화면에 마지막 동기화 시각이 표시됩니다)

### 설정
- **앱 포인트 색상**: 동그란 스와치 12색(블랙·그레이·브라운·레드·오렌지·앰버·그린·틸·블루·인디고·퍼플·핑크)
  - 고른 색이 `+` FAB, 스위치 on 색, 오늘 표시 점, 선택 강조 등 **테마의 포인트 색을 쓰는 모든 곳**에 즉시 반영
  - 라이트/다크에 맞는 두 가지 톤을 따로 두고, 색 위에 얹는 글자색(`onTint`)도 대비에 맞춰 바뀝니다
- **테마**: `시스템 | 라이트 | 다크` 3개 버튼 — 시스템은 `useColorScheme()` 을 따르고, 고르는 즉시 화면 색이 바뀝니다
- **햅틱 진동**: 체크할 때 가볍게 울릴지 선택
- 색·테마·햅틱은 `AsyncStorage`(`daily-routine-app:app-settings`)에 저장돼 앱을 다시 켜도 유지됩니다 (`src/storage/appSettings.ts`)

### 데이터
- `@react-native-async-storage/async-storage` 로 기기 안에 로컬 저장 (서버·로그인 없음)
- 자정을 넘기면 앱을 켜 둔 상태에서도 오늘/달성률이 자동으로 새로 계산됨

---

## 3. 디자인: 미니멀 리스트 + 포인트 색 · 테마

카드·블러·그라디언트·그림자를 모두 걷어내고 **바탕색 + 1px 헤어라인 + 동그란 체크**만 남겼습니다.

| 요소 | 규칙 |
| --- | --- |
| 바탕 | 라이트 `#FAF9F6` / 다크 `#111111` |
| 면 | 화면 위에 뜨는 탭바·모달 `surface`, 입력·칩 `fill` 두 단계만 |
| 구분 | 행 사이 `separator` 헤어라인, 동그라미 테두리 `hairline` |
| 글자 | `label` · `secondaryLabel` · `tertiaryLabel` 3단계 |
| 포인트 | 설정에서 고른 **앱 포인트 색** 하나(`tint`) — `+` 버튼, 스위치 on, 오늘 점, 선택 강조 |
| 루틴 색 | 이모지에 매핑된 색(목록에 없으면 이모지 코드포인트 해시) — 체크 원·잔디·위젯 막대 |

- 팔레트는 `src/theme.tsx` 한 곳. 화면 코드는 항상 `useTheme().colors` 만 씁니다.
- `ThemeProvider` 가 설정값(테마·포인트 색)을 모든 화면에 내려 주므로, 설정에서 바꾸면 **재시작 없이** 즉시 반영됩니다.
- 라이트/다크는 같은 구조에 색만 다르고, 포인트 색은 다크에서 한 단계 밝은 톤을 씁니다(색 위에 얹는 `onTint` 도 함께).
- 플로팅 탭바는 폭을 다 쓰고, `+` 버튼은 `fabBottom()` 으로 **탭바 바로 위**에 띄웁니다.
  목록 아래 여백도 `floatingBottomPadding()` 으로 잡아 탭바·`+` 버튼이 행을 가리지 않습니다.

---

## 4. 폴더 구조

```
App.tsx                        루트: 설정 읽기 + ThemeProvider, 탭 전환, 시트 연결, 위젯 스냅샷 동기화
index.ts                       expo registerRootComponent
src/
  models/types.ts              Routine, CompletionLog, PersistedState (2단계 위젯과 공유할 모델)
  constants/routines.ts        자주 쓰는 이모지 40종, 주간 목표 선택지, 샘플 루틴 3개, id 생성
  constants/emojiPalette.ts    이모지 → 포인트 컬러 매핑 + 기본 팔레트 (목록에 없으면 이모지 해시)
  theme.tsx                    라이트/다크 팔레트 + 앱 포인트 색, ThemeProvider·useTheme(),
                               탭바/FAB 아래 좌표(tabBarBottom·fabBottom·floatingBottomPadding)
  utils/date.ts                YYYY-MM-DD 변환, 월요일 시작 주차, 한국어 날짜 포맷
  utils/week.ts                완료 키, 요일별 도트, 이번 주 n/목표, 연속 달성
  utils/periods.ts             주간·월간·연간 기간 집계, 월 그리드, 연간 잔디
  utils/emoji.ts               루틴 이름 → 이모지 자동 추천 (키워드 점수)
  utils/emojiText.ts           키보드로 들어온 글자에서 마지막 이모지 1개(ZWJ·피부색·국기·키캡) 추출
  storage/routineStorage.ts    AsyncStorage 읽기/쓰기, 스키마 버전, 샘플 시드
  storage/appSettings.ts       앱 설정(포인트 색 12종·테마·햅틱) + 저장
  storage/widgetSettings.ts    위젯 설정(규격 소/중/대·기간·표시 루틴·완료 표시) 저장 + 예전 설정 마이그레이션
  storage/widgetSnapshot.ts    위젯 스냅샷 JSON v3 빌더 (미리보기·2단계 위젯 공용)
  hooks/useRoutineStore.ts     상태 + 저장 (체크/추가/수정/삭제)
  hooks/useAppSettings.ts      앱 설정 상태 + 저장
  hooks/useWidgetSettings.ts   위젯 설정 상태 + 저장
  hooks/useTodayKey.ts         오늘 날짜 키 (자정 넘김 자동 반영)
  components/PrimaryButton.tsx 기본 버튼(포인트 색 면)
  components/SegmentedControl.tsx  세그먼트 (달성률 기간, 위젯 크기·기간)
  components/TabBar.tsx        오늘/달성률/위젯/설정 알약 탭바 + 그 위의 동그란 + 버튼
  components/RoutineRow.tsx    오늘 화면의 루틴 한 줄
  components/StatRoutineRow.tsx 달성률 화면의 루틴 카드 (주간 도트 · 연간 잔디)
  components/StatMonthTile.tsx  달성률 월간 2열 정사각 타일
  components/WidgetPreview.tsx  위젯 미리보기 2종 (대형은 2열 그리드)
  components/AddRoutineSheet.tsx 루틴 추가/수정 시트 (이모지 키보드 입력 + 추천 + 하단 고정 저장)
  components/CheckCircle.tsx   동그란 체크
  screens/TodayScreen.tsx      오늘 화면
  screens/StatsScreen.tsx      달성률 화면
  screens/WidgetScreen.tsx     위젯 설정 화면
  screens/SettingsScreen.tsx   설정 화면 (포인트 색·테마·햅틱·버전)
```

---

## 5. 데이터 모델

모든 날짜 키는 **기기 로컬 시간대의 `YYYY-MM-DD`** 입니다 (UTC를 쓰면 한국 시간 새벽에 하루가 밀립니다).

```ts
export interface Routine {
  id: string;            // 안정적인 고유 id (2단계 위젯/AppIntent도 같은 id 사용)
  title: string;         // "영어 스피킹 10분"
  emoji: string;         // "🗣️"
  weeklyGoal: number;    // 1~7 (월~일 기준 목표 횟수)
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

주간 계산은 `src/utils/week.ts`, 월간·연간은 `src/utils/periods.ts` 에 모여 있습니다.

- `getWeekDays(reference)` — 그 주의 월~일 7일 (오늘/미래 여부 포함)
- `getRoutineWeekProgress(routine, log, days)` — `completedDays[7]`, `completedCount`, `goal`, `ratio`
- `getPeriodRange(period, reference)` — 주간/월간/연간 시작·끝, **지나간 날 수**
- `getPeriodStat(period, routines, log, reference)` — 루틴별 횟수·분모·% (주간은 주간 목표, 월간·연간은 경과일)
- `getMonthGrid(reference)` / `getYearGrass(reference)` — 사각박스 그리드 좌표
- `getCurrentStreak(log, routineId, reference)` — 오늘까지 이어진 연속 달성 일수

---

## 6. "수정 저장이 안 되던" 문제: 원인과 수정

증상: 루틴을 **수정**하고 `저장`을 눌러도 반응이 없거나, 저장이 된 것처럼 보이지 않음.

원인은 한 곳이 아니라 **저장 동작을 막을 수 있는 조건이 여러 겹 쌓여 있던 구조**였습니다.

1. **저장 버튼이 두 개(헤더 `저장` + 하단 `저장`)** 인데, 헤더 쪽은 44×32pt 안의 작은 글자라
   키보드가 올라온 상태에서 터치가 빗나가기 쉬웠고, 어느 쪽이 눌렸는지도 알 수 없었습니다.
2. **`disabled={!canSubmit}`** — 이름이 비면 버튼이 회색으로 죽은 채 **아무 반응도 하지 않았습니다**
   (왜 안 되는지 알려 주는 문구가 없어 "버튼이 고장 났다"로 보임).
3. **제출 잠금(`submittingRef`)이 한 번 켜지면 풀리지 않는 경로**가 있었습니다.
   저장 시 `true`로 잠그고 시트를 닫는데, 잠금 해제는 "다시 열릴 때"만 일어났습니다.
   저장 도중 예외가 나면 `onClose()`까지 도달하지 못해 **잠긴 채로 남아 이후 모든 탭이 무시**됐습니다.
4. **수정 대상(`editingRoutine`)이 화면 상태(클로저)에만 의존** — 시트를 닫아도 지워지지 않아
   열림/닫힘이 겹치면 `add`와 `update` 중 어느 쪽으로 갈지가 상태 타이밍에 좌우됐습니다.
5. 이름·이모지·목표 값을 **effect로 초기화**해서, 열리는 순간의 렌더 순서에 따라 값이 한 번 더 덮일 수 있었습니다.

수정 (`App.tsx` · `src/components/AddRoutineSheet.tsx` · `PrimaryButton.tsx`):

- **저장 버튼은 화면 아래 고정된 하나뿐.** 헤더에는 `취소`만 남겼습니다.
- **`disabled`로 잠그지 않습니다.** 이름이 비면 버튼이 눌리면서 그 자리에서 안내 문구를 띄우고 이름 칸으로 포커스를 옮깁니다.
  (눌리지 않는 버튼 = 고장으로 보이는 상태를 없앰)
- **시트는 열릴 때마다 새로 마운트**합니다 (`App`이 `sheetSession`을 key로 넘김).
  폼 값·제출 잠금이 이전 열림에서 남아 저장을 막는 일이 구조적으로 불가능해졌습니다.
- **수정 대상 id는 시트를 열 때 `ref`에 확정**해 두고, 저장은 그 id로만 갑니다.
  화면 상태 갱신 타이밍과 무관하게 `add`/`update`가 섞이지 않습니다.
- 저장에 실패하면 잠금을 풀고 `저장하지 못했어요. 다시 한 번 눌러 주세요.` 를 보여 줍니다(조용히 아무 일도 안 일어나지 않음).
- 폼 초기값은 effect가 아니라 **`useState` 초기값**으로 넣어 한 번만 정해집니다.
- `PrimaryButton` 은 눌렀을 때 살짝 눌리는 피드백(불투명도 + 0.985 스케일)을 줍니다.

---

## 6-1. 무겁던 부분 정리 · 최적화

- **의존성**: 화면에서 한 번도 쓰지 않던 `expo-blur` · `expo-linear-gradient` 를 `package.json` 에서 제거했습니다(코드에 import 0건).
- **죽은 코드**: `getWeekSummary` · `describePeriodStat` · `describeWeeklyGoal` · `endOfWeek` · `greeting` ·
  `isEmoji` · `palettes` · `WIDGET_SUITE` · 미사용 타입 export(`RoutineStore`·`WidgetSettingsStore`) 삭제.
- **렌더 최적화**:
  - 연간 잔디: 12개월 × 31일 = 372칸을 매 렌더마다 다시 계산하던 것을 `useMemo`(연도·완료기록·루틴이 바뀔 때만)로 바꾸고,
    루틴 한 줄을 `React.memo`로 감쌌습니다. 완료 여부도 372번의 문자열 조합 대신 **한 번 만든 Set 조회**로 바꿨습니다.
  - 월간 타일: 주 단위로 자르는 계산을 `useMemo`, 타일을 `React.memo`로.
  - 위젯 미리보기: 2열 칸(`TodayWidgetItem` · `StatsWidgetCell`)과 주간 도트·미니 달력·잔디를 모두 `React.memo`로.
  - 위젯 스냅샷: 루틴별 완료 날짜 집합을 한 번만 만들어 365칸을 채웁니다(문자열 키 생성 6,600여 회 → Set 조회).
  - App의 콜백(`handleSave`·`handleToggle`·`openEditSheet` 등)을 `useCallback`으로 고정해 화면 리렌더를 줄였습니다.
- **버튼 글자 정렬**: 모든 버튼·세그먼트·탭바·목표 칩·테마 버튼·모달 버튼에
  `alignItems/justifyContent: 'center'` + `textAlign: 'center'` + 글자 크기에 맞춘 `lineHeight` 를 적용했습니다.
  `+` FAB의 + 기호는 회전 대신 좌표(`top/left`)로 가로획·세로획을 정확히 겹쳐 1px도 틀어지지 않게 했습니다.

---

## 7. 검증한 것

커밋 전에 아래를 실제로 실행했습니다.

| 명령 | 결과 |
| --- | --- |
| `npm install` | 성공 (Expo SDK 58, RN 0.88.1, React 19.3 — `expo-blur`·`expo-linear-gradient` 제거 후) |
| `npx tsc --noEmit` | 타입 오류 0건 (`strict: true`) |
| `npx expo export --platform ios` | iOS 번들 생성 성공 (644 modules, Hermes 1.6MB) |
| 유틸 런타임 검증 (30건) | 이모지 추천 18건(한글·영문, 매칭 실패·빈 문자열 포함), 포인트 컬러, 주/월/연 기간 경계, 월 그리드(11월 1일=일요일), 연간 잔디(53주·365일), 기간별 완료 수, 주간/월간/연간 달성률 분모, 목표 달성 판정, 빈 목록 분모 0 — 전부 통과 |
| 이모지 추출 검증 (21건) | `💧`·`🧘‍♀️`·`🧑‍💻`·`👩🏾‍🚀`·`👍🏽`·`🇰🇷`·`1️⃣`·`👨‍👩‍👧‍👦`·`🏴󠁧󠁢󠁳󠁣󠁴󠁿`·`❤️` 는 그대로, `가`·`abc`·공백은 `null`, `안녕💧`·`💧📚`·`가💧📚x` 는 마지막 이모지만 — 전부 통과 |
| 유틸 런타임 검증 (19건) | 위젯 표시 수(대형 체크 16 / 달성률 주간·월간·연간 8), 주 시작(월), 11월 그리드(11/1=일), 연간 잔디(53주·365일), 주·월·연 달성률 분모, 이모지 추출·추천 — 전부 통과 |
| 위젯 페이로드 검증 (7건) | 대형 체크 위젯 `items 16 / capacity 16`, 달성률 `8` (주간·월간·연간 모두), 중형은 예전 그대로(4/3), 완료 숨김·선택 루틴, 스냅샷 JSON v3 직렬화 — 전부 통과 |
| 웹 빌드 실측 | ① 대형 위젯: 체크 16개(2열 × 8줄) / 달성률 8개(2열 × 4줄)가 카드 밖으로 넘치지 않음(375·390 폭 모두) ② 수정 저장: 이름 변경 → 저장 → 목록 반영·시트 닫힘 ③ 빈 이름으로 저장 → `이름을 입력하면 저장할 수 있어요` 안내 + 시트 유지 ④ 취소 후 다시 열기·같은 루틴 재수정·연타·새 루틴 추가까지 12개 시나리오 통과 |
| 새 클론 검증 | `git clone` → `npm ci` → `npx tsc --noEmit` 통과 (제거한 두 패키지가 `node_modules` 에 없음) |

아이폰 실기기 화면은 Expo Go로 `npx expo start` 후 확인해 주세요 (이 저장소는 실기기 없이 작성됨).
`expo-blur`·`expo-linear-gradient` 는 **제거**했습니다 — 화면에서 쓰지 않으므로 설치할 필요가 없습니다.
`npm install` 을 한 번 실행하면 예전 `node_modules` 에 남아 있던 두 패키지도 정리됩니다.

---

## 8. EAS Build (클라우드 iOS 빌드)

맥 없이 Windows에서도 아이폰에 설치되는 앱(development build)을 만들려면 **EAS Build**를 씁니다.

| 파일 | 내용 |
| --- | --- |
| `app.json` | `expo.extra.eas.projectId` = `851f832d-234c-46bc-9578-d99a872266b9` |
| `eas.json` | 프로파일 `development` / `development-simulator` / `preview` / `production` |

```bash
# 1) Expo 계정 로그인 (한 번만)
npx eas-cli@latest login

# 2) development build 만들기 (아이폰 실기기 설치용)
npx eas-cli@latest build --profile development --platform ios
```

- iOS 빌드는 **Apple 계정 로그인**을 요구합니다. 무료 Apple ID도 가능하지만 프로비저닝 프로파일
  유효기간이 7일이라 자주 다시 빌드해야 하고, TestFlight·스토어 배포에는 유료 개발자 프로그램이 필요합니다.
- 빌드가 끝나면 터미널과 expo.dev **Builds** 탭에 설치 링크(QR)가 나옵니다.

---

## 9. 2단계: iOS 위젯(WidgetKit + AppIntent) 연동

1단계는 위젯에 바로 붙일 수 있도록 데이터 모델·기간 계산·스냅샷을 화면에서 분리해 두었습니다.

### 9.1 App Group 공유 저장소

- bundle id: `com.jhmo.dailyroutine` (app.json), URL scheme: `dailyroutine://`
- App Group(제안): `group.com.jhmo.dailyroutine`
- 저장 키(제안): `widget_snapshot` — `UserDefaults(suiteName:)` 에 JSON 문자열
- 지금(Expo Go)은 같은 JSON을 `AsyncStorage` 의 `daily-routine-app:widget-snapshot` 에 씁니다.

`src/storage/widgetSnapshot.ts` 의 `buildWidgetSnapshot(state, settings, reference)` 결과:

```jsonc
{
  "version": 3,
  "generatedAt": 1764040582000,
  "todayKey": "2026-11-25",
  "weekStart": "2026-11-23",
  "config": {
    "selectedRoutineIds": null,
    "todaySize": "medium",     // ① 위젯 규격: small | medium | large
    "statsSize": "medium",     // ② 위젯 규격
    "statsPeriod": "month",    // ② 기간: week | month | year (small 은 year 불가)
    "showCompleted": true
  },
  "today": {
    "kind": "today",
    "title": "오늘의 루틴",
    "size": "medium",
    "capacity": 4,             // 규격이 보여줄 수 있는 개수 (소 3 · 중 4 · 대 7)
    "totalCount": 4,
    "completedToday": 2,
    "hiddenCount": 0,
    "items": [
      {
        "id": "rtn_ab12cd",
        "title": "영어 스피킹 10분",
        "emoji": "🗣️",
        "color": "#32ADE6",
        "weeklyGoal": 5,
        "completedCount": 3,
        "isGoalReached": false,
        "completedDays": [true, true, true, false, false, false, false],
        "isCompletedToday": true,
        "currentStreak": 3
      }
    ]
  },
  "stats": {
    "kind": "stats",
    "title": "이번 달 달성",
    "size": "medium",
    "period": "month",
    "rangeLabel": "2026년 11월 · 1일~30일",
    "unit": "일",
    "ratio": 0.32,
    "completedTotal": 25,
    "denominatorTotal": 100,
    "capacity": 2,
    "hiddenCount": 2,
    "items": [
      {
        "id": "rtn_ab12cd",
        "title": "영어 스피킹 10분",
        "emoji": "🗣️",
        "color": "#32ADE6",
        "count": 8,
        "denominator": 25,
        "ratio": 0.32,
        "isGoalReached": false,
        "monthCells": [null, null, { "dateKey": "2026-11-01", "day": 1, "done": true, "isToday": false, "isFuture": false }]
      }
    ]
  },
  "completions": { "2026-11-25#rtn_ab12cd": 1764040500000 }
}
```

- `config` 덕분에 위젯은 자기 `family`(systemSmall/Medium/Large)에 맞는 `today.size`·`stats.size`를 고르고,
  `capacity`만큼 `items`를 그대로 그리면 됩니다.
- `stats.items` 는 **선택된 기간의 시각화 데이터만** 담습니다 —
  주간이면 `completedDays`(월~일), 월간이면 `monthCells`(7열, 달 시작 전은 `null`), 연간이면 `yearWeeks`(52~53주 × 7일).

### 9.2 단계별 작업

1. **development build로 전환** — `npx expo prebuild -p ios` 로 `ios/` 생성
2. **App Group 추가** — 메인 앱과 위젯 타깃에 `group.com.jhmo.dailyroutine` 활성화
3. **Widget Extension 타깃 추가** — ① 오늘 체크 위젯 ② 달성률 위젯, 둘 다 `.supportedFamilies([.systemSmall, .systemMedium, .systemLarge])`
   (소 1:1 · 중 2:1 · 대 2:2. `widgetFamily`에 따라 `today.capacity`·`stats.capacity`만큼 그립니다)
4. **AppIntent** (`ToggleRoutineCompletionIntent`) — `perform()`에서 App Group UserDefaults의
   `completions` 에 `"{오늘}#{id}"` 키를 쓰고 `WidgetCenter.shared.reloadAllTimelines()`
5. **양방향 병합** — 앱은 포그라운드 복귀 시(`AppState`) App Group JSON을 읽어 AsyncStorage 상태와 합칩니다.
   위젯이 먼저 쓴 기록을 앱이 덮어쓰지 않도록 "더 최신 `completedAt`" 기준 병합이 안전합니다.
6. 위젯에서 앱 열기: `dailyroutine://today` 딥링크 (`scheme` 설정 완료)

앱 안의 **위젯 미리보기(위젯 탭)** 가 곧 9.3의 최종 화면이므로, 위젯 UI는 그 미리보기를 SwiftUI로 옮기면 됩니다.

---

## 10. 다음에 붙이면 좋은 것

- 알림 리마인더 (`expo-notifications`, 시간대별 루틴 알림)
- 루틴 순서 변경(드래그) · 루틴 그룹
- 달성률 화면에서 날짜 칸을 눌러 그날 기록 수정
- iCloud 동기화가 필요하면 AsyncStorage → SQLite/SwiftData로 교체

---

Expo의 `blank-typescript` 템플릿에서 시작했습니다. 앱 코드는 자유롭게 수정하세요.
