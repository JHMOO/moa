# 매일 루틴 (Daily Routine)

매일 지키고 싶은 일을 체크하는 **Apple HIG 리퀴드 글래스(Liquid Glass)** 루틴 앱입니다.
**Expo(React Native) + TypeScript** 로 만들어서, Windows PC에서 `npx expo start` 를 켜고
아이폰 **Expo Go** 앱으로 QR만 찍으면 네이티브 빌드 없이 바로 실행됩니다.

| 탭 | 내용 |
| --- | --- |
| **오늘** | 오늘의 루틴을 큰 터치 영역으로 체크. 완료 시 햅틱 + 스프링 애니메이션, 진행률 카드 |
| **달성률** | `주간 / 월간 / 연간` 전환. 루틴별 달성률 % + 월간은 **2열 정사각 타일**, 연간은 **이모지 포인트 컬러 잔디** |
| **위젯** | iOS 홈 화면 위젯 **미리보기 2종**(오늘 체크 · 달성률)을 **소 1:1 / 중 2:1 / 대 2:2** 규격 그대로 + 위젯 설정 |

> 디자인: 시원한 하늘·아이스블루 톤의 **깊이 있는 그라디언트 배경** 위에, 불투명도 0.52의 **진짜 반투명 프로스트 글래스 카드**(BlurView 50 + 상단·좌측 1px 빛 반사 + 안쪽 글로우).
> 주요 CTA·활성 탭·활성 세그먼트는 **부드러운 블루 그라디언트**(`#5A96FF → #2E6FF2`)입니다. 라이트/다크 모두 구성했습니다. (다크는 딥 네이비-슬레이트)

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

# 3) 패키지 설치 (새로 추가된 expo-blur · expo-linear-gradient 포함, 최초 1회 또는 package.json 변경 시)
npm install

# 4) 개발 서버 실행
npx expo start
```

4) 터미널에 QR 코드가 나오면
   - **아이폰 기본 카메라**로 QR을 찍고 "Expo Go에서 열기"를 누르거나,
   - **Expo Go 앱** → `Scan QR code` 로 QR을 찍습니다.

5) 잠시 뒤 앱이 아이폰에서 실행됩니다. (첫 실행 시 샘플 루틴 3개가 자동으로 생깁니다.)

> Expo Go(SDK 58)에는 `expo-blur`, `expo-linear-gradient` 가 이미 들어 있어서
> **네이티브 빌드 없이** 유리(블러) 효과가 그대로 동작합니다.

### 잘 안 될 때

| 증상 | 해결 |
| --- | --- |
| QR을 찍어도 연결이 안 됨 | PC와 아이폰이 **같은 Wi-Fi**인지 확인 → 안 되면 `npx expo start --tunnel` (인터넷만 있으면 됨, 느릴 수 있음) |
| "Unable to connect" / 계속 로딩 | Windows **방화벽에서 Node.js 허용** (사설 네트워크), 또는 위의 `--tunnel` 사용 |
| Expo Go에서 "SDK 58을 지원하지 않습니다" | App Store에서 **Expo Go 업데이트** |
| 코드를 고쳤는데 반영이 안 됨 | 터미널에서 `r` (reload) 또는 앱을 흔들어 Reload |
| 유리 효과가 안 보임 | Expo Go를 최신으로 업데이트 (`expo-blur` 가 빠진 구버전이면 반투명 색만 적용됨) |

> Expo Go는 **앱 실행용**입니다. 실제 홈 화면 위젯(WidgetKit)은 Expo Go에서 동작하지 않아
> development build(EAS Build 또는 `npx expo run:ios`, macOS 필요)가 필요합니다. 7번 참고.

---

## 2. 기능

### 오늘
- 루틴 체크: 행 아무 곳이나 누르면 완료/해제, 완료 시 `expo-haptics` 임팩트 햅틱
- 이번 주 목표를 채우는 순간 성공 알림 햅틱이 한 번 더 울림
- 상단 카드: 오늘 `n / m 완료` + 퍼센트 + 진행바 + 이번 주 누적·활동일
- 루틴마다 **이모지 포인트 컬러**가 왼쪽 라인·이모지 배경·체크 원에 쓰여 한눈에 구분됨
- 루틴 추가: `＋ 추가`. 이름을 길게 눌러 수정/삭제

### 루틴 추가·수정 시트
- **이름을 입력하면 어울리는 이모지를 실시간 추천** (한글·영문 키워드)
  - 예: `물 마시기` → 💧, `스트레칭` → 🧘, `영어 스피킹` → 🗣️, `독서` → 📚, `비타민` → 💊,
    `러닝` → 🏃, `일기` → ✍️, `설거지` → 🧺, `코딩` → 💻, `금연` → 🚭, `가계부` → 💰 …
  - 아직 직접 고르지 않았다면 **1순위 추천을 자동 선택**하고, 직접 고른 뒤에는 그 선택을 유지
    (추천 칩은 계속 보이고, `추천으로 되돌리기` 로 언제든 복귀)
- 전체 이모지 40종, 주간 목표 `1~7회`(7 = 매일)
- 맨 아래 **오늘 화면 미리보기**로 저장 후 모습을 미리 확인
- 시트 하단에 **항상 보이는 큰 `저장` 버튼**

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
    (소=3개, 중=4개, 대=7개 — 임의 개수 3/4/5/6 선택은 없어졌습니다)
- ② **달성률 위젯**: 크기(`소 | 중 | 대`) + 기간(`주간 | 월간 | 연간`)
  - **소**: `주간 | 월간`만 (연간은 비활성화 + 안내, 연간에서 소로 줄이면 자동으로 주간)
  - **중·대**: `주간 | 월간 | 연간` 모두
  - 미리보기가 선택한 규격과 기간을 실제로 그립니다 — 주간 도트 / 월간 사각박스 / 연간 잔디
- 설정: **위젯에 표시할 루틴 선택**, **완료한 항목 표시 여부**
- 설정은 `AsyncStorage`에 저장되고, 같은 값이 **위젯 스냅샷 JSON v3**(`widgetSnapshot.ts`)에도 함께 기록됨
  (2단계 WidgetKit이 그대로 읽습니다. 화면에 마지막 동기화 시각이 표시됩니다)

### 데이터
- `@react-native-async-storage/async-storage` 로 기기 안에 로컬 저장 (서버·로그인 없음)
- 자정을 넘기면 앱을 켜 둔 상태에서도 오늘/달성률이 자동으로 새로 계산됨

---

## 3. 디자인: Apple HIG 리퀴드 글래스

Apple HIG › [Materials](https://developer.apple.com/design/human-interface-guidelines/materials) 의 유리 재질은
**뒤를 비추고 굴절시키는 반투명 표면**입니다. 그래서 배경과 카드를 함께 설계했습니다 (`src/components/Glass.tsx`).

| 겹 | 역할 |
| --- | --- |
| `BlurView` (`expo-blur`, intensity 45~55) | 뒤 배경(광원·지나가는 카드)을 실제로 흐려 유리 너머가 보이게 |
| `glassFill` (라이트 `rgba(255,255,255,0.52)` / 다크 `rgba(20,32,50,0.52)`) | 불투명도 0.85 → 0.52로 낮춘 진짜 프로스트 글래스 |
| `glassSheen` + `glassInnerGlow` | 표면 광택 + 위쪽 안쪽 글로우 |
| **상단·좌측 1px specular rim** | 빛을 받는 유리 모서리의 또렷한 반사 + 하단 얇은 그늘 |
| 1px 실루엣 테두리 + 안쪽 베벨 | 선명하지만 과하지 않은 경계 |
| (선택) 블루 틴트 | 요약·강조 카드의 **아래쪽에만** 아주 옅게 까는 포인트 |

- 배경 `GlassBackdrop` — 보라·핑크 없이 **시원한 하늘·아이스블루**만 씁니다.
  `#F5FAFF → #E3F0FE → #CADDF4 → #B4CAE6`(다크는 `#0A1322 → #0A1728` 딥 네이비-슬레이트)의 4단 그라디언트 위에
  **오른쪽 위 실버 · 왼쪽 블루 · 아래쪽 아이스 광원(오브)** 을 깔고, 그 위를 얕은 전면 블러로 한 번 녹여
  카드의 BlurView가 실제로 굴절할 "결"을 만듭니다. 맨 위에는 스치듯 지나가는 빛줄기 한 줄.
- **주요 CTA**: `PrimaryButton` — `#5A96FF → #2E6FF2` 그라디언트 + 상단 하이라이트 + 블루 그림자
- **보조 버튼**: `GlassButton` — 맑은 아이스/화이트 글래스 + 얇은 테두리
- **플로팅 유리 필 탭바**: 반투명 유리 알약(BlurView 50) — 스크롤되는 카드가 뒤로 지나가며 은은하게 블러됩니다. 활성 탭만 블루 그라디언트 알약
- **세그먼트 컨트롤**: 반투명 유리 트랙 위에서 블루 그라디언트 썸이 스프링으로 미끄러짐 (고를 수 없는 항목은 흐리게)
- 밀도 원칙: 카드 안쪽 여백은 줄이되, **행 사이 1px 구분선 · 항목 경계 테두리 · 이모지 포인트 컬러**로
  서로 헷갈리지 않게 구분했습니다. (한 화면에 최대한 많은 루틴이 보이도록)

---

## 4. 폴더 구조

```
App.tsx                        루트: 탭 전환, 시트 연결, 위젯 스냅샷 동기화, 테마 주입
index.ts                       expo registerRootComponent
src/
  models/types.ts              Routine, CompletionLog, PersistedState (2단계 위젯과 공유할 모델)
  constants/routines.ts        이모지 40종, 주간 목표 선택지, 샘플 루틴 3개, id 생성
  constants/emojiPalette.ts    이모지 → 포인트 컬러 매핑 + 기본 팔레트
  theme.ts                     리퀴드 글래스 라이트/다크 팔레트(유리 채움·rim·광원), useTheme()
  utils/date.ts                YYYY-MM-DD 변환, 월요일 시작 주차, 한국어 날짜 포맷
  utils/week.ts                완료 키, 요일별 도트, 이번 주 n/목표, 연속 달성
  utils/periods.ts             주간·월간·연간 기간 집계, 월 그리드, 연간 잔디
  utils/emoji.ts               루틴 이름 → 이모지 자동 추천 (키워드 점수)
  storage/routineStorage.ts    AsyncStorage 읽기/쓰기, 스키마 버전, 샘플 시드
  storage/widgetSettings.ts    위젯 설정(규격 소/중/대·기간·표시 루틴·완료 표시) 저장 + 예전 설정 마이그레이션
  storage/widgetSnapshot.ts    위젯 스냅샷 JSON v3 빌더 (미리보기·2단계 위젯 공용)
  hooks/useRoutineStore.ts     상태 + 저장 + 햅틱 (체크/추가/수정/삭제)
  hooks/useWidgetSettings.ts   위젯 설정 상태 + 저장
  hooks/useTodayKey.ts         오늘 날짜 키 (자정 넘김 자동 반영)
  components/Glass.tsx         유리 표면(GlassSurface) + 배경(GlassBackdrop)
  components/PrimaryButton.tsx 블루 그라디언트 CTA(TintSurface·PrimaryButton) + 보조 GlassButton
  components/SegmentedControl.tsx  유리 세그먼트 (기간, 위젯 크기 소/중/대)
  components/TabBar.tsx        플로팅 유리 필 탭바 (오늘/달성률/위젯)
  components/RoutineRow.tsx    오늘 화면의 루틴 한 줄
  components/StatRoutineRow.tsx 달성률 화면의 루틴 카드 (주간 도트 · 연간 잔디)
  components/StatMonthTile.tsx  달성률 월간 2열 정사각 타일 (7열 달력이 폭을 꽉 채움)
  components/WidgetPreview.tsx  위젯 미리보기 2종
  components/AddRoutineSheet.tsx 루틴 추가/수정 시트 (이모지 추천 + 하단 고정 저장)
  components/CheckCircle.tsx · ProgressBar.tsx · TodaySummaryCard.tsx
  screens/TodayScreen.tsx      오늘 화면
  screens/StatsScreen.tsx      달성률 화면
  screens/WidgetScreen.tsx     위젯 설정 화면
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

## 6. "저장 버튼이 안 눌리던" 문제: 원인과 수정

증상: 루틴을 추가하려고 이름을 입력해도 **상단 `저장` 이 반응하지 않음**.

원인은 저장 동작이 **시트 상단 헤더의 작은 텍스트 버튼 하나에만** 매달려 있던 구조였습니다.

1. 저장 버튼이 `pageSheet` 모달의 헤더(높이 44pt 안의 16pt 글자, 폭 약 30pt)에만 있었고,
   키보드가 올라오면 `KeyboardAvoidingView` 가 시트 레이아웃을 다시 잡는 동안
   iOS 시트 프레젠테이션의 상단 그랩 영역과 겹쳐 **터치가 버튼까지 도달하지 못하는 경우**가 있었습니다.
2. 스크롤뷰만 `keyboardShouldPersistTaps="handled"` 였고, 헤더는 그 밖이라
   키보드가 열린 상태의 첫 탭이 일관되게 처리되지 않았습니다.
3. 저장할 수 없는 상태(이름 공백)에서 버튼이 회색으로 `disabled` 인데 **이유를 알려주는 문구가 없었고**,
   연타 방지 장치도 없어 두 번 눌리면 루틴이 두 개 생길 수 있었습니다.

수정 (`src/components/AddRoutineSheet.tsx`):

- **화면 아래 고정(footer) 큰 `저장` 버튼**을 주 저장 동작으로 추가 — 스크롤 위치·키보드와 무관하게 항상 같은 자리,
  키보드가 올라오면 `KeyboardAvoidingView` 가 이 버튼을 키보드 위로 올려 줍니다.
- 헤더 `저장` 도 유지(둘 중 무엇을 눌러도 동작). 이제 헤더 터치가 빗나가도 저장할 수 있습니다.
- `pageSheet` 대신 **전체 화면 Modal** 로 바꿔 시트 프레젠테이션의 터치 가로채기를 없앴습니다.
- 스크롤뷰 `keyboardShouldPersistTaps="always"` + `keyboardDismissMode="interactive"`.
- 제출 잠금(`submittingRef`)으로 연타 시 중복 추가 방지, 저장 시 `Keyboard.dismiss()`.
- 이름이 비면 하단 버튼 아래에 `이름을 입력하면 저장할 수 있어요` 안내.

---

## 7. 검증한 것

커밋 전에 아래를 실제로 실행했습니다.

| 명령 | 결과 |
| --- | --- |
| `npm install` | 성공 (Expo SDK 58, RN 0.88.1, React 19.3, expo-blur 58.0.6, expo-linear-gradient 58.0.4) |
| `npx tsc --noEmit` | 타입 오류 0건 (`strict: true`) |
| `npx expo export --platform ios` | iOS 번들 생성 성공 (Hermes 1.6MB) |
| `npx expo-doctor` | 20/20 검사 통과 |
| 유틸 런타임 검증 (30건) | 이모지 추천 18건(한글·영문, 매칭 실패·빈 문자열 포함), 포인트 컬러, 주/월/연 기간 경계, 월 그리드(11월 1일=일요일), 연간 잔디(53주·365일), 기간별 완료 수, 주간/월간/연간 달성률 분모, 목표 달성 판정, 빈 목록 분모 0 — 전부 통과 |
| 화면 렌더 확인 | 이번 리디자인은 코드 변경 + `tsc`·`expo export`·`expo-doctor` 검증으로 확인했습니다. 실기기(Expo Go)에서 한 번 눈으로 확인해 주세요. |

아이폰 실기기 화면은 Expo Go로 `npx expo start` 후 확인해 주세요 (이 저장소는 실기기 없이 작성됨).
`BlurView` 는 iOS에서 네이티브 재질로 그려져 웹 미리보기보다 유리에 더 가깝게 보입니다.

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
