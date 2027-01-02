# 모아 (Daily Routine)

매일 지키고 싶은 일을 체크하는 **미니멀 리스트** 루틴 앱입니다. 앱 이름은 **모아**, 아이콘은 파란 점 14개가 계단처럼 올라가는 모양입니다.
**Expo(React Native) + TypeScript** 로 만들어서, Windows PC에서 `npx expo start` 를 켜고
아이폰 **Expo Go** 앱으로 QR만 찍으면 네이티브 빌드 없이 바로 실행됩니다.

| 탭 | 내용 |
| --- | --- |
| **루틴** | 그 날의 루틴을 행 전체 터치로 체크. **날짜를 눌러 과거 날짜를 고르거나 좌우로 밀어 이동**하고, **편집**으로 순서를 바꿉니다 |
| **달성률** | `주간 / 월간 / 연간` 전환. 루틴별 달성률 % + 월간은 **2열 정사각 타일**, 연간은 **이모지 포인트 컬러 잔디** |
| **위젯** | iOS 홈 화면 위젯 **미리보기 2종**(오늘 체크 · 달성률)을 **소 1:1 / 중 2:1 / 대 2:2** 규격 그대로 + 위젯 설정 |
| **설정** | **테마**(시스템/라이트/다크) · 햅틱 · 버전 |

> 디자인: 따뜻한 오프화이트(`#FAF9F6`, 다크 `#1C1C1E`) 바탕에 **1px 헤어라인과 동그란 체크**만 남긴 리스트입니다.
> 강조색은 아이콘의 파랑(**#2C7FF9**, 다크는 `#4C93FF`)으로 고정된 앱 포인트 컬러 하나로 통일되고, 라이트/다크 팔레트는 `src/theme.tsx` 에 있습니다.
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
git clone https://github.com/JHMOO/moa.git
cd moa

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

5) 잠시 뒤 앱이 아이폰에서 실행됩니다. (첫 실행 시 빈 목록으로 시작합니다. 테스트 루틴 30개는 설정 탭의 버튼으로 만들 수 있습니다.)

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

> **v1.2.0 현재 상태 (2026-12-09)** — iOS 위젯은 9절의 계획대로 구현되어 이 버전에 포함됐고, 건강 앱 연동·쉬는 날·하루 목표 횟수·카드 보기·이번 주 띠가 더해졌어요. 본문 중 1단계 시점의 서술은 당시 기록으로 남겨 둔 부분입니다.

## 2. 기능

### 루틴 (예전 '오늘' 탭)
- 루틴 체크: 행 아무 곳이나 누르면 완료/해제 (설정 › 햅틱 진동이 켜져 있으면 `expo-haptics` 선택 햅틱)
- 상단: 연도 · 굵은 날짜 · 오른쪽 위 **`편집`** 버튼과 그 아래 `n / m` 카운터
- 루틴마다 이모지 + 이름 한 줄, 오른쪽 동그란 체크 (완료하면 이모지 포인트 컬러로 채워짐)
- 루틴 추가: 탭바 바로 위 오른쪽의 동그란 `+` 버튼. 이름을 길게 누르면 수정/삭제
- **날짜 이동**
  - 좌상단 날짜(예: `11.25 수 ▾`)를 누르면 **달력 모달**이 열립니다. 달을 넘겨 **과거 날짜**를 고를 수 있고,
    **오늘 이후(미래) 날짜는 눌리지 않습니다**. 고른 날짜의 체크 기록을 그 자리에서 켜고 끌 수 있습니다.
  - 화면을 **좌→우로 밀면 전날**, **우→좌로 밀면 다음날** (최대 오늘까지).
    손가락을 따라 화면이 **1:1로 밀리고**, 손을 떼면 지금 화면이 살짝 빠져나가며 새 날짜 화면이 반대쪽에서 미끄러져 들어옵니다.
    세로 스크롤·체크 터치와 겹치지 않도록 수평 성분이 `|dx| > 10 && |dx| > |dy| × 1.4` 일 때만 잡고,
    `|dx| > min(64, 화면폭 × 0.16)` 또는 빠른 플릭이면 넘깁니다.
  - **오늘에서 미래로 밀면** 고무줄처럼 조금만(최대 40pt) 따라오고 제자리로 돌아옵니다.
  - 과거를 보고 있으면 제목 옆에 **`오늘로` 뱃지**가 뜨고, 누르면 오늘로 돌아옵니다.
  - 하단 **`루틴` 탭을 누르면 언제나 오늘로 복귀**합니다 (이미 루틴 탭이어도).
- **순서 편집 (드래그 앤 드롭)**: 오른쪽 위 `편집` → 각 줄 오른쪽의 **`≡` 핸들을 잡아 위아래로 끌면** 순서가 바뀝니다.
  - 끌고 있는 줄은 살짝 떠오르고(배경·그림자·1.5% 확대) 핸들이 검게 강조되며,
    지나치는 자리의 줄들은 **스프링으로 부드럽게 자리를 비켜 줍니다** (절대 위치 + `translateY` 로만 움직여 30개에서도 끊기지 않음)
  - 화면 위·아래 가장자리로 끌면 목록이 **저절로 스크롤**됩니다
  - **`완료`** 를 누르면 새 순서가 `sortOrder` 로 저장되고, 동시에 위젯 스냅샷도 새로 만들어져 **홈 화면 위젯 순서까지 그대로** 바뀝니다. **`되돌리기`** 는 저장하지 않고 편집을 취소합니다.
- **테스트용 루틴 30개**: 설정 › 개발자 정보(펼치기) › `테스트용 루틴 30개 채우기` — 확인 창 없이 한 번에 30개로 갈아 끼웁니다
  (서로 겹치지 않는 이모지 30종 · 실제로 지킬 법한 한국어 이름 · 주간 목표 1~7회로 고르게 흩뿌림).
  처음 설치했을 때 들어 있는 샘플도 같은 30개입니다.

### 루틴 추가·수정 시트
- **이름을 입력하면 어울리는 이모지를 실시간 추천** (한글·영문 키워드)
  - 예: `물 마시기` → 💧, `스트레칭` → 🧘, `영어 스피킹` → 🗣️, `독서` → 📚, `비타민` → 💊,
    `러닝` → 🏃, `일기` → ✍️, `설거지` → 🧺, `코딩` → 💻, `금연` → 🚭, `가계부` → 💰 …
  - 아직 직접 고르지 않았다면 **1순위 추천을 자동 선택**하고, 직접 고른 뒤에는 그 선택을 유지
    (추천은 이모지 칸의 첫 칸에 작은 점과 함께 보이고, 누르면 다시 고를 수 있다)
- **이모지를 키보드로 직접 입력**: 카드 미리보기의 이모지를 누르면 아이폰 **이모지 키보드**로 애플이 지원하는 모든 이모지를 넣을 수 있음
  - `🧘‍♀️`·`🧑‍💻`·`👍🏽`·`🇰🇷`처럼 여러 코드포인트로 된 이모지도 **한 덩어리로 유지** (`src/utils/emojiText.ts`)
  - 여러 글자가 들어와도 **마지막 이모지 1개**만 남기고, 한글·영문은 이모지 칸에 들어가지 않음
  - 키보드로 직접 넣은 이모지는 "직접 고른 것"으로 보고 추천이 덮어쓰지 않음
- 모아 스타일 한 장 (v1.2.22, 사용자 승인 시안 `mock4/settings.jpg` 왼쪽): 맨 위 `취소`, 작은 줄 `새 루틴`/`루틴 수정` + **큰 제목 = 이름 입력칸**(34pt, 자리 글 `루틴 이름`)
  - **카드 미리보기**: 실제 `RoutineCard`(112pt 정사각형, 이모지·빈 체크·이름·횟수 루틴은 칸 막대). 카드의 이모지를 누르면 이모지 키보드로 직접 입력(투명 입력칸이 겹쳐 있음)
  - 옆 **이모지 2줄 × 4칸** (높이 = 카드 높이): 첫 칸 = 이름 추천 1순위(작은 점), 최근 만든 루틴의 이모지, 자주 쓰는 이모지. 마지막 `···` = 전체 이모지(한 줄 8칸) 펼침 + `키보드로 입력`
  - **반복**(오른쪽 요약 `매일` / `주 3회 · 일 쉼`): `일주일에` 7칸 막대 [1~6, 매일] — N을 고르면 1~N칸이 포인트 색, 매일은 전부. 쉬는 날을 뺀 날 수를 넘는 칸은 흐리게 막힌다. `쉬는 요일` 7칸은 같은 칸 폭(쉬는 날 = 빨간 테두리·옅은 빨강)
  - **목표**(요약 `한 번 체크` / `4회 이상`, v1.2.24 스테퍼 행): 두 줄 모두 왼쪽 라벨 · 오른쪽 스테퍼 `[−] 값 [+]`(폭 170, 버튼 40×36 회색 둥근 네모, 숫자 ExtraBold 22 + 단위 14, 세로 가운데). 버튼을 길게 누르면 0.4초 뒤부터 계속 바뀌고, 누를 때마다 가벼운 선택 햅틱(설정 › 햅틱 진동을 따른다)
    - `하루에` [−] N `번` [+] — 1 + 이상 = 한 번 체크(`dailyTarget` 없음), 그 밖에는 `dailyTarget` = N, 20까지. `이상 | 이하` 는 라벨 아래 작은 세그먼트(2 이상이거나 이미 `이하` 일 때)
    - 구분선 · `한 번에` [−] 양 단위 [+] — 숫자는 눌러 직접 입력. 루틴은 `amountPerAction`(없어도 됨) + `unit` 을 저장한다. 그 아래 작은 라벨 `단위` + 칩 `mL 잔 정 분 쪽 km 회 직접`(4칸 × 2줄, 같은 너비). 고른 단위를 다시 누르면 단위·양을 비운다
    - 카드 아래 한 줄 `goalFootnote`: `4번 체크하면 오늘 완료 · 하루 2,000 mL`(양·단위가 없으면 뒤는 빠진다, 이하는 `하루 2번까지 · 최대 300 mg`) + 건강 앱 연동에 연결된 루틴이면 `누를 때마다 건강 앱에 500 mL`
  - 카드 한 장: `알림` 스위치(켜면 같은 카드 안에 시각 칸), `건강 앱으로 자동 완료` 값 + › → 아래 시트(지표 칩 + 목표 −/+)
  - 맨 아래 **`저장`** 알약(글자색 면). 키보드가 올라오면 함께 올라오고, 한 번에·단위 입력칸을 누르면 목표 섹션으로 스크롤
  - 반복·목표 요약·범위 계산은 `src/utils/routineOptions.ts` (tests/routineOptions.test.ts)
- 여백은 `src/theme.tsx` 의 `SPACE` 만 쓴다 — 설정 화면과 같다: 화면 18 · 카드 안 16 · 섹션 제목(20pt) → 카드 10 · 카드 → 다음 섹션 제목 26 · 목록 한 줄 52(두 줄 64), 구분선은 양쪽 16 들임 · 작은 라벨(12pt) → 컨트롤 8 · 한 카드 안 묶음 사이 16 + 구분선 16. 조각은 `src/components/FormParts.tsx`(FormSection · FormCard · FieldLabel · GroupSeparator · RowSeparator · FormRow · FormSwitch). RN iOS `Switch` 는 기본 스타일에 `alignSelf: 'flex-start'` 가 들어 있어 줄 맨 위에 붙으므로 `FormSwitch`·FormRow 오른쪽 칸은 `alignSelf: 'center'` 로 덮는다 — Switch 를 직접 쓸 때도 같게, 아래 시트는 `BottomSheet.tsx`(기록 시트와 같은 서서히 어두워지는 배경)
- 이름이 비어 있으면 저장 버튼이 죽어 있지 않고, **누르면 제목 아래 `이름을 입력하면 저장할 수 있어요` 안내**가 뜨고 이름 칸으로 커서가 갑니다
- 예전 저장본의 `unit` 은 그대로 단위로 읽는다(양이 없으면 양은 안 보인다). 기록 시트(길게 누르기)의 수치 입력도 그 단위를 쓴다

### 설정 (v1.2.22)
- `ScreenHeader` 작은 줄 `모아` + 제목 `설정`, 섹션: 화면(테마 세그먼트 · 루틴 보기 카드/리스트 타일) · 느낌(햅틱) · 건강 앱 연동(기록 보내기, iOS에서 HealthKit 권한이 있을 때만) · 백업(마지막 내보낸 날 `lastBackupAt`) · 정보(버전 · 개발자 정보 펼침: 위젯 점검 + 테스트 루틴 채우기)

### 건강 앱 연동 — 기록 보내기 (v1.2.22, iOS)
- 설정 `AppSettings.healthSync = { water | caffeine | mindful: { enabled, routineIds } }` (`src/utils/healthSync.ts`, tests/healthSync.test.ts).
  물 `dietaryWater`(mL) · 카페인 `dietaryCaffeine`(mg) · 마음챙김 `mindfulSession`(분 → 지금 끝나는 N분짜리 세션).
- 한 번에 쓰는 양은 루틴의 `amountPerAction` + `unit` — 항목 단위로 바꿀 수 있을 때만(물 mL·L, 카페인 mg, 마음챙김 분). 항목 시트에서 양이 없거나 단위가 맞지 않는 연결 루틴은 −/+ 로 정하고, 닫을 때 루틴에 저장한다(`setRoutineAmount`).
- 체크·횟수 변화 때 오늘 것만 `planHealthWrites(prev, next, today, healthSync)`(`src/utils/healthSamples.ts`)로
  '기록 단위'(횟수 세기 = 그날 횟수, 한 번 체크 = 0/1)의 차이를 구해 그만큼 샘플을 쓰거나(+) 지운다(−). 목표를 채우기 전에도 누를 때마다 한 번 양을 쓴다.
- `src/storage/healthWrite.ts` 가 한 줄 큐로 차례대로 `MoaHealth.saveQuantity(type, value, date)` / `saveMindful(minutes, end)` / `deleteSample(uuid)`(세 형식을 차례로 찾는다)를 부른다.
  쓴 샘플 UUID 는 AsyncStorage `moa.healthWriteSamples.v1` 에 `날짜#루틴id@항목 → [uuid]` 로 남기고(오늘·어제만), 지울 때는 마지막 것부터. 물은 v1.2.21 의 `날짜#루틴id` 키에 남은 것도 이어서 지운다.
- 기다리지 않는다(fire-and-forget). 실패는 `console.warn` 만 — 체크는 막지 않는다.
- 위젯·실시간 현황 탭은 확장 프로그램에서 쓰지 않고, 앱이 `widget_pending` 을 합칠 때(`applyWidgetToggles`) 그 시각으로 쓴다. 앱 설정을 읽기 전에는 합치지 않는다.
- 같은 건강 지표로 자동 완료하는 루틴(물 자동 완료 ↔ 물, 마음챙김 자동 완료 ↔ 마음챙김)은 그 항목에 연결할 수 없다(시트에서 흐리게 막고, 계획에서도 건너뜀).
- 쓰기 권한(`requestWriteAuthorization(types)`)은 스위치를 켤 때 켠 항목만 묻고, 그 세션의 첫 쓰기 전에도 한 번 확인한다. 엔타이틀먼트는 읽기와 같은 `com.apple.developer.healthkit` 하나.
- **옮기기**: v1.2.21 의 루틴별 `healthWrite: { type: 'water', amountMl }` 는 읽을 때 `amountPerAction`/`unit` 으로 옮기고(단위가 없거나 mL·L 일 때만, 다른 단위는 지킨다), 그 루틴 id 를 `moa.legacyHealthWrite.v1` 에 남긴 뒤 옮긴 저장본을 바로 쓴다. App 이 루틴·설정을 다 읽으면 `물` 항목을 켜고 그 루틴을 연결한 뒤 키를 지운다. 예전 백업을 불러올 때도 같다. 옮기기는 루틴이 있을 때만 켜므로 '켜짐 + 연결 없음'은 옮기기에서 생기지 않는다 — 스위치를 켜고 고르는 시트를 그냥 닫거나 연결한 루틴을 지웠을 때 생기며, 설정 목록은 주황(`warning`) `루틴을 연결해 주세요`로 알린다(`healthSyncNeedsRoutine`).

### 달성률
- **카드 대시보드 (v1.2.15)**: 첫 화면은 히어로 카드(WaterBubble — WeekStrip 동그라미의 정적 버전) + 기록 3칸 + 루틴별 기록 카드(CardFrame — RoutineCard 와 같은 틀).
  값은 `src/screens/stats/dashboardData.ts` 의 `buildDashboard` 가 만들고, 작은 계산은 `src/utils/dashboard.ts`(tests/dashboard.test.ts).
  카드를 누르면 탭 안 세부 화면(네이티브 slide, 왼쪽 끝 밀어 뒤로). 공유 버튼은 지금 ScrollView 전체를 제목 줄·브랜드와 함께 captureRef(`snapshotContentContainer`)로 찍어 바로 공유 시트를 연다 (v1.2.17: 비율·카드 고르는 공유 시트와 카드 길게 누르기 메뉴는 없앰).
  아래 항목들(주간·월간·연간 화면)은 지금 '자세히 보기' 세부 화면에 있다. 달성률 탭은 보기 전용(루틴 편집 없음).
- 상단 세그먼트: **주간 | 월간 | 연간** (유리 썸이 미끄러지는 컨트롤)
- 요약 카드: 기간 달성률 %, 달성/목표, 활동일 수
- **주간**: 루틴별 카드 한 줄 — 달성 횟수(`3 / 7회`) · 달성률 % 배지 · 월~일 요일 도트 (오늘 = 파란 테두리)
- **월간**: **2열 정사각 타일 그리드** — 화면 반폭을 꽉 채우는 타일 안에 이번 달 7열 달력이 꽉 차서
  오른쪽 여백이 사라지고, 한 화면에 4~6개 루틴이 한눈에 들어옵니다. 완료한 날은 그 루틴 이모지의 포인트 컬러로 채움
- **연간**: 올해 1월 1일~12월 31일을 **52~53주 × 7요일 잔디**로 배치, 완료한 날을 같은 색으로 채움
- 월간·연간 달성률은 **"지나간 날 수"를 분모**로 계산 (미래는 세지 않음)
- **좌우 스와이프로 기간 이동**: 오른쪽으로 밀면 **이전 주 / 이전 달 / 이전 해**, 왼쪽으로 밀면 다음으로.
  루틴 탭과 같은 모션(손가락을 따라 밀리다가 새 화면이 반대쪽에서 들어옴)이고, 세로 스크롤과 겹치지 않습니다.
  - 최대 범위는 **이번 주 / 이번 달 / 올해** — 그보다 미래로는 넘어가지 않고 고무줄처럼 돌아옵니다
  - 과거를 보고 있으면 헤더에 **`이번 주로` / `이번 달로` / `올해로`** 버튼이 떠서 한 번에 돌아오고,
    같은 기간 세그먼트를 한 번 더 눌러도 현재로 돌아옵니다
  - 헤더 표시도 선택한 기간에 맞춰 바뀝니다 — `11월 넷째주` + `11.23 — 11.29`, `2026년 10월`, `2025`
    (과거 기간의 분모는 그 기간 전체 일수로 계산)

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
  - **대형은 2열 그리드** — 한 칸에 이모지·이름·달성 수 + 기간 시각화를 담습니다
    (주간·연간 8개 = 2열 × 4줄, **월간 12개 = 2열 × 6줄**)
  - **월간은 1일~말일을 작은 정사각형으로 접어** 보여 줍니다 — 기본 **16열 × 2줄**(소형은 11열 × 3줄,
    카드가 좁아 제목 자리를 지키기 위해). 예전 7열 × 5~6줄 사각박스보다 한 줄 높이가 절반 이하라
    **같은 위젯 높이에 더 많은 루틴**이 들어갑니다 (소 3 · 중 4 · 대 12개)
  - 미리보기가 선택한 규격과 기간을 실제로 그립니다 — 주간 도트 / 월간 작은 정사각형 / 연간 잔디
- 설정: **위젯에 표시할 루틴 선택**, **완료한 항목 표시 여부**
- 설정은 `AsyncStorage`에 저장되고, 같은 값이 **위젯 스냅샷 JSON v3**(`widgetSnapshot.ts`)에도 함께 기록됨
  (2단계 WidgetKit이 그대로 읽습니다. 화면에 마지막 동기화 시각이 표시됩니다)

**안드로이드도 같은 위젯 2종을 실제 홈 화면에서 씁니다** (Expo Go에는 없고, APK/개발 빌드에서만).
안드로이드 위젯은 홈 화면에서 늘린 크기에 맞춰 표시 개수·2열 그리드가 자동으로 바뀌고,
위젯의 루틴을 누르면 앱을 열지 않아도 바로 체크/해제됩니다. 자세한 구조와 빌드 방법은 **[10장](#10-안드로이드-홈-화면-위젯--apk-빌드)**.

### 설정
- **앱 포인트 컬러**: 아이콘의 진한 파랑(`#2C7FF9`, 다크 `#4C93FF`)으로 **고정** — `+` FAB, 스위치 on 색, 오늘 표시 점, 선택 강조 등 테마의 포인트 컬러를 쓰는 모든 곳에 같은 색이 쓰입니다. 설정에서 고르지 않습니다(`src/storage/appSettings.ts` 의 `POINT_COLOR`).
- **테마**: `시스템 | 라이트 | 다크` 3개 버튼 — 시스템은 `useColorScheme()` 을 따르고, 고르는 즉시 화면 색이 바뀝니다
- **햅틱 진동**: 체크할 때 가볍게 울릴지 선택
- **개발자 정보 › 테스트** (펼쳐야 보임): `테스트용 루틴 30개 채우기` — 위젯 미리보기·홈 화면 위젯이 30개로 꽉 차는지 바로 확인 (기존 루틴·체크 기록은 교체됨)
- 테마·햅틱은 `AsyncStorage`(`daily-routine-app:app-settings`)에 저장돼 앱을 다시 켜도 유지됩니다 (`src/storage/appSettings.ts`)

### 데이터
- `@react-native-async-storage/async-storage` 로 기기 안에 로컬 저장 (서버·로그인 없음)
- 자정을 넘기면 앱을 켜 둔 상태에서도 오늘/달성률이 자동으로 새로 계산됨

---

## 3. 디자인: 미니멀 리스트 + 포인트 컬러 · 테마

카드·블러·그라디언트·그림자를 모두 걷어내고 **바탕색 + 1px 헤어라인 + 동그란 체크**만 남겼습니다.

| 요소 | 규칙 |
| --- | --- |
| 바탕 | 라이트 `#FAF9F6` / 다크 **`#1C1C1E`** (순수 블랙 대신 짙은 그레이) |
| 면 | 화면 위에 뜨는 탭바·모달 `surface`(다크 `#25272C`), 입력·칩 `fill`(다크 `#2C2E33`) 두 단계만 |
| 구분 | 행 사이 `separator` 헤어라인, 동그라미 테두리 `hairline` |
| 글자 | `label` · `secondaryLabel` · `tertiaryLabel` 3단계 |
| 포인트 | 아이콘의 파랑으로 고정된 **앱 포인트 컬러** 하나(`tint`, 라이트 `#2C7FF9` / 다크 `#4C93FF`) — `+` 버튼, 스위치 on, 오늘 점, 선택 강조 |
| 루틴 색 | 이모지에 매핑된 색(목록에 없으면 이모지 코드포인트 해시) — 체크 원·잔디·위젯 막대 |

- 팔레트는 `src/theme.tsx` 한 곳. 화면 코드는 항상 `useTheme().colors` 만 씁니다.
- `ThemeProvider` 가 설정값(테마)을 모든 화면에 내려 주므로, 설정에서 바꾸면 **재시작 없이** 즉시 반영됩니다.
- 라이트/다크는 같은 구조에 색만 다르고, 포인트 컬러는 다크에서 한 단계 밝은 톤을 씁니다(색 위에 얹는 `onTint` 도 함께).
- **다크는 순수 블랙을 쓰지 않습니다** — 바탕 `#1C1C1E` · 면 `#25272C`/`#2C2E33` · 구분선 `#383B42`/`#43474F` ·
  기본 글자 `#F2F4F8` · 보조 `#A6AAB3` · 3순위 `#858A94`. 바탕 대비 본문 약 13:1, 보조 약 7:1, 3순위 약 4.6:1 로
  라이트 모드와 같은 또렷함을 맞췄습니다. 안드로이드 위젯의 다크 테마(`WidgetRender.kt`, drawable)도 같은 값입니다.
- 플로팅 탭바는 폭을 다 쓰고, `+` 버튼은 `fabBottom()` 으로 **탭바 바로 위**에 띄웁니다.
  목록 아래 여백도 `floatingBottomPadding()` 으로 잡아 탭바·`+` 버튼이 행을 가리지 않습니다.

---

## 4. 폴더 구조

```
App.tsx                        루트: 설정 읽기 + ThemeProvider, 탭 전환, 시트 연결, 위젯 스냅샷 동기화
index.ts                       expo registerRootComponent
src/
  models/types.ts              Routine, CompletionLog, PersistedState (2단계 위젯과 공유할 모델)
  constants/routines.ts        자주 쓰는 이모지 40종, 주간 목표 선택지, 샘플·테스트 루틴 30개, id 생성
  constants/emojiPalette.ts    이모지 → 포인트 컬러 매핑 + 기본 팔레트 (목록에 없으면 이모지 해시)
  theme.tsx                    라이트/다크 팔레트 + 앱 포인트 컬러, ThemeProvider·useTheme(),
                               탭바/FAB 아래 좌표(tabBarBottom·fabBottom·floatingBottomPadding)
  utils/date.ts                YYYY-MM-DD 변환, 월요일 시작 주차, 한국어 날짜 포맷
  utils/week.ts                완료 키, 요일별 도트, 이번 주 n/목표, 연속 달성
  utils/periods.ts             주간·월간·연간 기간 집계, 월 그리드, 연간 잔디
  utils/emoji.ts               루틴 이름 → 이모지 자동 추천 (키워드 점수)
  utils/emojiText.ts           키보드로 들어온 글자에서 마지막 이모지 1개(ZWJ·피부색·국기·키캡) 추출
  utils/streak.ts              연속 기록(스트릭) 계산
  utils/targets.ts             하루 목표 횟수(이상/이하) 판정과 횟수 조회
  storage/routineStorage.ts    AsyncStorage 읽기/쓰기, 스키마 버전, 샘플 시드
  storage/appSettings.ts       앱 설정(테마·루틴 보기·햅틱·건강 앱 연동·마지막 백업) + 고정 포인트 컬러(POINT_COLOR) + 저장
  storage/widgetSettings.ts    위젯 설정(규격 소/중/대·기간·표시 루틴·완료 표시) 저장 + 예전 설정 마이그레이션
  storage/widgetSnapshot.ts    위젯 스냅샷 JSON v3.1 빌더 (미리보기·iOS WidgetKit·안드로이드 위젯 공용)
  storage/androidWidget.ts     안드로이드 위젯과 파일로 주고받기 (snapshot.json 쓰기 / pending.json 읽기)
  storage/backup.ts            백업 JSON 내보내기/불러오기
  storage/reminders.ts         리마인더 예약 (앞으로 7일치, 완료한 날 제외)
  storage/health.ts            건강 앱 연동 지표 정의와 자동 완료 연결
  storage/healthWrite.ts       건강 앱 연동 기록 보내기 (쓰기 큐 + 샘플 UUID 장부)
  utils/healthSamples.ts       기록 보내기 계획·장부 순수 함수
  utils/healthSync.ts          건강 앱 연동 설정·양 환산·예전 healthWrite 옮기기
  utils/routineOptions.ts      루틴 시트 반복·목표 요약과 범위 계산
  hooks/useRoutineStore.ts     상태 + 저장 (체크/추가/수정/삭제, 위젯 체크 합치기)
  hooks/useAppSettings.ts      앱 설정 상태 + 저장
  hooks/useWidgetSettings.ts   위젯 설정 상태 + 저장
  hooks/useTodayKey.ts         오늘 날짜 키 (자정 넘김 자동 반영)
  hooks/usePageSwipe.ts        좌우 페이지 넘김 제스처 (루틴=하루, 달성률=주·월·년 공용, 고무줄 끝 처리)
  components/PrimaryButton.tsx 기본 버튼(포인트 컬러 면)
  components/SegmentedControl.tsx  세그먼트 (달성률 기간, 위젯 크기·기간)
  components/FormParts.tsx     루틴 수정·설정 화면 공용 조각 (섹션·카드·라벨·구분선·목록 줄, 여백은 SPACE)
  components/BottomSheet.tsx   제목 + 완료 아래 시트 (서서히 어두워지는 배경)
  components/TabBar.tsx        루틴/달성률/위젯/설정 알약 탭바 + 그 위의 동그란 + 버튼
  components/RoutineRow.tsx    루틴 한 줄 (순서 편집 모드에서는 ≡ 드래그 핸들 · 떠오른 상태 스타일)
  components/SortableRoutineList.tsx  순서 편집 드래그 앤 드롭 목록 (자리 비켜주기·가장자리 자동 스크롤)
  components/StatRoutineRow.tsx 달성률 화면의 루틴 카드 (주간 도트 · 연간 잔디)
  components/StatMonthTile.tsx  달성률 월간 2열 정사각 타일
  components/WidgetPreview.tsx  위젯 미리보기 2종 (대형은 2열 그리드)
  components/UnifiedWidgetPreview.tsx  iOS 통일 위젯 미리보기
  components/WeekStrip.tsx     이번 주 띠 (요일 동그라미 달성률, 물결 게이지)
  components/RoutineCard.tsx   카드 보기용 루틴 카드
  components/SortableRoutineGrid.tsx  카드 순서 편집 그리드
  components/RecordSheet.tsx   수치·메모 기록 시트 (배경은 제자리 페이드, 시트만 올라옴)
  components/SoftBackdrop.tsx  아래 시트 뒤 부드러운 어둠 (옅은 띠를 겹친 그라데이션)
  components/AddRoutineSheet.tsx 루틴 추가/수정 시트 (이모지 + 이름, 반복·목표·알림·더 보기 묶은 목록)
  components/CheckCircle.tsx   동그란 체크
  screens/RoutineScreen.tsx    루틴 화면 (날짜 이동·스와이프 모션·드래그 순서 편집)
  screens/StatsScreen.tsx      달성률 화면 (주·월·년 + 좌우 스와이프 기간 이동)
  screens/WidgetScreen.tsx     위젯 설정 화면 (미리보기 카드 → 탭 안 미리보기 화면, 루틴 카드로 켜고 끄기)
  screens/stats/Recap.tsx      '모아 YYYY 돌아보기' 입구 카드 + 스토리 플레이어 (값은 utils/recap.ts)
  screens/SettingsScreen.tsx   설정 화면 (테마·햅틱·테스트 루틴·버전)
  components/DatePickerSheet.tsx 날짜 선택 달력 모달 (미래 날짜 비활성)
plugins/
  withAndroidWidgets.js        Expo Config Plugin: prebuild 때 안드로이드 위젯 코드·리소스·리시버를 넣는다
  android-widget/kotlin/       위젯 Kotlin 소스 (Provider 2개 · RemoteViews 렌더 · 파일 저장소 · 새로고침 모듈)
  android-widget/res/          위젯 레이아웃·문자열·drawable·appwidget-provider 정보
targets/
  widget/                      iOS 위젯 (Swift WidgetKit + ToggleRoutineIntent, App Group 스냅샷 공유)
modules/
  moa-widget/                  iOS 위젯 브리지 네이티브 모듈
  moa-health/                  건강 앱(HealthKit) 연동 네이티브 모듈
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
| `npx expo prebuild --platform android --clean` (안드로이드 위젯 추가 후) | Kotlin 6개 → `app/src/main/java/com/jhmo/dailyroutine/widget/`, 레이아웃 7개·drawable 4개·strings·appwidget-provider 2개가 생성되고, 매니페스트에 AppWidgetProvider 리시버 2개, `MainApplication.kt` 의 `PackageList` 에 `RoutineWidgetPackage()` 가 추가됨. 두 번 연속 실행해도 중복 없음(멱등) |
| `npx tsc --noEmit` (안드로이드 위젯 추가 후) | 타입 오류 0건 |
| `npx expo export --platform android` | Android 번들 생성 성공 (648 modules, Hermes 1.7MB) |
| `npx expo export --platform ios` | iOS 번들 생성 성공 (650 modules, Hermes 1.7MB) — Expo Go 화면은 그대로 |
| `npx expo-doctor` | 20/20 checks passed |
| `npx tsc --noEmit` (위젯 비율·루틴 화면 개편 후) | 타입 오류 0건 |
| `npx expo export --platform android` · `--platform ios` (같은 변경 후) | 두 번들 모두 생성 성공 (Hermes 1.7MB) |
| `npx expo prebuild --platform android --clean` (같은 변경 후) | Kotlin 6개 · 레이아웃 7개(28dp 고정 줄·fitCenter 반영) · appwidget-provider 2개 · 리시버 2개 생성 확인 → `android/` 삭제, `package.json` scripts 원복 |
| `npx expo-doctor` (같은 변경 후) | 20/20 checks passed |
| 웹 실측 12건 (Playwright, 390×844) | 루틴 탭 이름 · 0/14 · 과거 날짜(11.18) 선택과 체크 반영(1/14) · 루틴 탭 누르면 오늘 복귀 · 스와이프로 11.24→11.25 · 오늘에서 더 밀어도 그대로 · 미래 날짜(11.26+) 비활성 · 순서 저장 후 새로고침에도 유지 · 테스트 루틴 14개 채우기와 안내 문구 — 전부 통과 |
| 위젯 미리보기 실측 | 소 3 / 중 4 / 대 14개가 카드 밖으로 넘치지 않고 고정 높이 줄로 위에서부터 채워짐 (예전에는 flex 로 나눠 대형에서 4개만 보임) |
| 야간 모드 실측 | 루틴 화면·날짜 달력·대형 위젯 미리보기 모두 다크 팔레트로 정상 표시 |
| `npx tsc --noEmit` (7가지 개선 후) | 타입 오류 0건 |
| `npx expo export --platform android` · `--platform ios` (같은 변경 후) | 두 번들 모두 생성 성공 (Hermes 1.7MB) |
| `npx expo prebuild --platform android --clean` (같은 변경 후) | Kotlin 6개(컴팩트 월간 점·다크 팔레트 반영) · drawable(다크 `#1F2126`/`#3A3D44`) · appwidget-provider 2개 · 리시버 2개 생성 확인 → `android/` 삭제, `package.json` scripts 원복 |
| `npx expo-doctor` (같은 변경 후) | 20/20 checks passed |
| 웹 실측 35건 (Playwright, 320·390·430 폭) | ① 세그먼트 썸 정렬 — 소/중/대·주간/월간/연간이 320·390·430 폭 모두 라벨 박스와 1.5px 이내로 일치 ② 테스트 루틴 30개(이모지 30종) ③ 드래그 순서 변경·새로고침 유지·되돌리기(저장 안 함)·위젯 스냅샷 순서 일치 ④ 루틴 스와이프 11.25→11.24→11.23, 오늘에서 미래로는 저항 후 복귀, 스와이프가 체크 탭을 건드리지 않음, 줄 위에서 밀어도 수정 시트가 열리지 않음 ⑤ 달성률 주/월/년 좌우 스와이프와 과거 헤더(`11월 셋째주`·`11.16 — 11.22`·`2026년 10월`·`2025`)·`이번 주로/이번 달로/올해로` 복귀·미래 차단 ⑥ 위젯 월간 점 384칸(31일 × 12루틴), 최대 3·4·12개 ⑦ 대형 체크 16줄이 카드 안 ⑧ 다크 배경 `#1C1C1E`·글자 `#F2F4F8`/`#A6AAB3` — 전부 통과 |

아이폰 실기기 화면은 Expo Go로 `npx expo start` 후 확인해 주세요 (이 저장소는 실기기 없이 작성됨).
`expo-blur`·`expo-linear-gradient` 는 **제거**했습니다 — 화면에서 쓰지 않으므로 설치할 필요가 없습니다.
`npm install` 을 한 번 실행하면 예전 `node_modules` 에 남아 있던 두 패키지도 정리됩니다.

> 안드로이드 위젯의 Kotlin·레이아웃은 이 환경에서 풀 Gradle 빌드까지는 돌리지 못했습니다(Android SDK/NDK 없음).
> `prebuild` 산출물(파일 배치·매니페스트·리소스 참조 이름)은 위처럼 확인했고, 실제 컴파일은
> EAS Build 또는 `npx expo run:android` 가 처음 하는 단계입니다. 빌드 로그에서 `:app:compileDebugKotlin` 오류가 나오면 알려 주세요.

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

> **구현 완료 (v1.2.0)** — 이 절은 계획 당시의 기록입니다. iOS 위젯은 실제로 구현되어 v1.2.0에 포함됐고, 아래 계획 중 App Group 파일 기반 스냅샷 공유와 `ToggleRoutineIntent` 방식이 그대로 채택됐어요. 현재 구현은 `targets/widget`과 `modules/moa-widget`을 보세요.

> **v1.2.4 메모** — 위젯 체크의 쓰기 경로를 나눴어요. 오늘 위젯 체크는 전체 스냅샷을 고치지 않고 `widget_today.json`만 고치고 체크 기록(`widget_pending`)을 남깁니다. 달성률 위젯은 스냅샷을 읽을 때 그 기록을 오늘 칸·횟수 정보에 덧씌워 보여 주고(`MoaStore.load`의 `applyPending`), 앱이 다음에 열리면 기록을 합쳐 새 스냅샷을 쓰면서 기록이 비워집니다. 오늘 파일이 없거나 깨졌거나 오늘 목록에 없는 루틴이면 예전처럼 전체 스냅샷을 고치는 방식으로 폴백해요.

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

## 10. 안드로이드 홈 화면 위젯 + APK 빌드

아이폰은 Expo Go로 그대로 쓰고, **안드로이드만 APK로 빌드해 홈 화면 위젯을 시험**할 수 있게 만들었습니다.
위젯은 서드파티 위젯 라이브러리 없이 **Expo Config Plugin + 순수 Kotlin(AppWidgetProvider + RemoteViews)** 로 붙였습니다.

### 10.1 구조 (파일 4개면 끝)

```
plugins/withAndroidWidgets.js      prebuild 때 ① Kotlin 복사 ② res 복사 ③ 매니페스트에 리시버 2개 ④ MainApplication 에 모듈 등록
plugins/android-widget/kotlin/
  TodayWidgetProvider.kt          ① 위젯 리시버 — 탭(체크/해제) · 날짜 변경 · 크기 변경 처리
  StatsWidgetProvider.kt          ② 위젯 리시버 — 표시 전용, 탭하면 앱 열림
  WidgetRender.kt                 RemoteViews·Canvas 로 그리기 (실제 위젯 크기 → 열·줄 수·칸 크기 계산)
  WidgetStore.kt                  스냅샷 JSON 읽기 · 체크 기록 파일 쓰기 · 날짜 계산
  RoutineWidgetModule.kt          앱(JS) → 위젯 새로고침 (`refreshWidgets()`)
  RoutineWidgetPackage.kt         위 모듈을 RN 패키지 목록에 넣는 클래스
plugins/android-widget/res/       위젯 레이아웃 · 문자열 · 색 · appwidget-provider 정보
src/storage/androidWidget.ts      앱 쪽 파일 통로 (expo-file-system)
```

**데이터는 "앱 전용 저장소의 JSON 파일"로 주고받습니다.** 위젯은 React Native 밖에서 돌기 때문에
AsyncStorage 를 읽을 수 없어서, 앱이 이미 만들어 두는 위젯 스냅샷(v3)을 그대로 파일로 내려 줍니다.

| 방향 | 파일 | 내용 |
| --- | --- | --- |
| 앱 → 위젯 | `filesDir/widget/snapshot.json` | 위젯 스냅샷 JSON v3.2 (`today.allItems`·`stats.allItems` + `theme`·`accentColor`) |
| 위젯 → 앱 | `filesDir/widget/pending.json` | 위젯에서 누른 체크 `[{routineId, dateKey, done, at}]` |
| 위젯 내부 | `SharedPreferences` | 방금 누른 체크(overlay) + 마지막 스냅샷 캐시 |

- 앱은 상태가 바뀔 때마다(180ms 묶음) 스냅샷을 쓰고, **쓴 직후 `RoutineWidget` 모듈로 위젯을 바로 다시 그립니다.**
- 앱은 처음 열릴 때와 `AppState === 'active'` 로 돌아올 때 `pending.json` 을 읽어 **실제 기록에 합치고 파일을 지웁니다**
  (`useRoutineStore.applyWidgetToggles`, 같은 기록이 두 번 적용되지 않도록 읽자마자 삭제).
- 위젯은 탭 즉시 SharedPreferences 의 overlay 로 화면을 바꾸므로 앱을 열지 않아도 반응이 빠릅니다.
  overlay 는 스냅샷의 `generatedAt` 이 바뀔 때(앱이 새로 쓸 때) 자동으로 무시됩니다.

### 10.2 위젯 2종 동작

두 위젯 모두 **완전 반응형**입니다. 홈 화면에서 가로·세로를 마음대로 늘리고 줄이면
`getAppWidgetOptions()` 의 `OPTION_APPWIDGET_MIN_WIDTH`·`MAX_WIDTH`·`MIN_HEIGHT`·`MAX_HEIGHT`
(Android 12+ 는 `OPTION_APPWIDGET_SIZES` 까지)를 읽어 매번 다시 계산합니다.

- **열 수**: 실제 폭 240dp 이상이면 2열, 그 미만이면 1열로 자동 전환
- **표시 개수**: 고정 상수로 자르지 않고 `(가용 높이 − 헤더·여백) ÷ 줄 높이` 만큼 꽉 채웁니다
  (오늘 체크는 최대 16개, 달성률은 스냅샷 `allItems` 에서 최대 16개 — 월간은 줄 높이가 낮아 2열에서 6줄까지)
- **줄 높이는 위젯 높이로 나누지 않습니다** — 오늘 체크의 루틴 줄은 **28dp 고정**이라
  위에서부터 차곡차곡 쌓입니다 (예전에는 `weight=1` 이라 큰 위젯에서 두 줄이 화면을 반씩 차지했습니다)
- **글자·여백·체크 크기**: 위젯 폭 비율(0.72~1.25배)로 함께 커지고 작아져 앱 미리보기와 같은 비례
- **크기 읽기**: 폭은 세로일 때 `MIN_WIDTH`, 높이는 `MAX_HEIGHT` — 방향에 맞는 값만 씁니다.
  그래도 가로:세로가 3.2:1을 넘으면 비율을 보정해(글자가 찌그러지지 않게) 그립니다
- **색**: 스냅샷에 실린 `theme`·`accentColor` 로 배경·글자·진행 막대를 앱(라이트/다크·포인트 컬러)과 일치

**① 오늘 루틴 체크** (기본 2×2, 자유 리사이즈)
- 머리: `오늘의 루틴` · `11월 25일 수요일` · `3/13` 알약 — 앱 미리보기와 같은 구성
- 루틴 한 줄: 이모지 · 이름(굵게) · **동그란 체크**(빈 링 / 루틴 색 + 흰 ✓), 완료하면 취소선 + 흐린 글자
- 넓으면 2열, 줄 수는 위젯 높이에 맞춰 자동 — 넘치는 루틴은 `+3개 더 있어요`
  (4×2 에서 4~6개, 4×4 에서 14개까지 — 앱에서 정한 **순서 그대로** 보여 줍니다)
- 위젯의 루틴을 탭하면 앱을 열지 않아도 바로 체크/해제됩니다

**② 달성률** (기본 4×2)
- 카드 한 장을 Kotlin `Canvas` + `Bitmap` 으로 그려 앱 미리보기와 같은 모양으로 보여 줍니다
  (Bitmap 은 위젯 비율과 같게 그리고, `ImageView` 는 **`fitCenter`** — 늘려 붙이지 않아 절대 찌그러지지 않습니다)
- 머리: 제목 · 기간(`11월 23일 – 29일 · 월~일`) · 전체 달성률(%) · `9/14회` + 얇은 진행 막대(포인트 색)
- 루틴별: 이모지 · 이름 · **기간 시각화** · `3/5회`
  - 주간: 월~일 **7개 동그라미** (완료 = 루틴 색)
  - 월간: **작은 정사각형 여러 줄** — 1~31일을 16열 × 2줄(좁은 1열 위젯은 11열 × 3줄)로 접어 그림
    (완료 = 루틴 색, 오늘 = 포인트 색 테두리). 앱 미리보기와 같은 식·같은 값
  - 연간: **미니 잔디** (완료 = 루틴 색, 53주 × 월~일)
- 2열일 때는 한 칸에 `이모지·이름·개수` 위 / `기간 시각화` 아래로 넣어 높이를 꽉 채웁니다
- 시각화 Bitmap 은 계산한 칸 크기(px)에 맞춰 동적으로 만들어 여백 없이 선명하게 그립니다

**갱신 시점**: 앱에서 루틴·설정을 바꾸면 즉시 / 위젯을 탭할 때 / 날짜가 바뀔 때(`DATE_CHANGED`·자정) /
시간대·시간 변경 / 30분마다 / 폰 재부팅 후 시스템이 다시 그릴 때.

> 제약: 위젯 색은 **마지막으로 앱이 스냅샷을 쓸 때의 테마**를 따릅니다(앱에서 테마를 바꾸면 즉시 다시 그려집니다).
> 달성률 위젯은 체크 입력이 없어서, ① 위젯에서 체크한 결과가 ②에 반영되는 시점은 **앱이 기록을 합친 뒤**(앱을 한 번 열면)입니다.
> Expo Go(아이폰·안드로이드)에는 이 네이티브 코드가 없으므로, 위 기능은 전부 조용히 꺼지고 앱은 예전 그대로 동작합니다.

**빈 화면 · 투명 화면 방지 (2026-11-25 수정)**
위젯 XML 은 **카드 배경**과 `불러오는 중…`(①) / 안내 문구(②)를 기본으로 들고 있고,
그리는 도중 예외가 나면 `updateAppWidget` 을 건너뛰지 않고 **카드 + 안내 문구로 폴백**합니다.

- 원인: `OPTION_APPWIDGET_SIZES` 의 원소는 `Rect` 가 아니라 **`List<Size>`(Android 12~15)·`List<SizeF>`(16+)** 입니다.
  예전 코드는 `ArrayList<Rect>` 로 받아 `rect.width()` 를 불렀고, Android 12+ 에서는 원소를 꺼내는 순간
  `ClassCastException(Size → Rect)` 이 나 `resolveBox` → `buildToday`/`buildStats` 가 통째로 죽었습니다.
  그 예외를 `catch (Exception)` 으로 삼켜 `updateAppWidget` 이 아예 불리지 않아, 두 위젯이 모두
  **초기 레이아웃**(① 제목만 있는 흰 카드 / ② 배경 없는 투명 프레임)에 머물렀습니다.
- 수정: `Size`·`SizeF`·`Rect` 를 모두 처리하고, 크기 보정은 실패해도 min/max 값으로 계속 진행합니다.
  취소선은 `setPaintFlags` 대신 `SpannableString` + `StrikethroughSpan` 으로 넣습니다.
  달성률 Bitmap 은 밀도 2.0배 · 긴 변 1000px · 40만 픽셀 상한으로 줄여 런처 Binder/메모리 한도 안에서 넘깁니다.

### 10.3 expo.dev 에서 무료 APK 만들기 (윈도우에서도 가능, Android Studio 없이)

`eas.json` 의 `preview` 프로파일에 `android.buildType = "apk"` 를 넣어 두었습니다(EAS 무료 플랜의 Android 빌드 사용).

**방법 A — 웹에서 클릭 몇 번**
1. <https://expo.dev> 로그인 → **Projects** → `daily-routine-app`
2. **Builds** → **Create a build** → Platform **Android** → Build profile **preview** → **Create build**
3. 대기열이 지나면 빌드 상세 화면에 **Install**(QR) / **Download** 가 나옵니다 → `.apk` 다운로드

**방법 B — 윈도우 터미널**
```bash
cd daily-routine-app
npx eas-cli@latest login          # 최초 1회
npx eas-cli@latest build --platform android --profile preview
# 끝나면 빌드 페이지 링크가 찍힙니다 (거기서 .apk 다운로드)
```

> 무료 플랜은 대기열 때문에 몇 분~수십 분 걸릴 수 있습니다. 빌드가 도는 동안 이 저장소는 그대로 두면 됩니다.
> `ios` 프로파일은 건드리지 않았으니, 아이폰은 계속 `npx expo start` + **Expo Go** 로 쓰면 됩니다.

### 10.4 Windows Android Studio 에뮬레이터에 설치하고 위젯 올리기

1. **에뮬레이터 준비** — Android Studio → **Device Manager** → **Create Virtual Device**
   → Pixel 7 (또는 아무 폰) → System Image **API 34 이상** → Finish → ▶ 로 부팅
2. **APK 설치** — 아래 둘 중 하나
   - 에뮬레이터 창에 받은 `.apk` 파일을 **끌어다 놓기** (드래그 & 드롭)
   - 또는 터미널: `%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe install -r 다운로드\매일-루틴.apk`
3. 앱을 열어 루틴 몇 개를 체크하고 **홈 화면으로 나갑니다** (스냅샷이 파일로 저장됩니다)
4. 홈 화면 **빈 곳을 길게 누르기** → **위젯** → 목록에서 **모아** →
   **오늘 루틴 체크** / **루틴 달성률** 을 길게 눌러 홈 화면으로 드래그 → 놓기
   (에뮬레이터 기본 런처에서 위젯 목록이 안 보이면 하단의 `위젯` 버튼 → 앱 목록에서 선택)
5. 위젯을 길게 눌러 **모서리를 끌면 크기가 바뀌고**, 표시 개수·2열 배치가 자동으로 맞춰집니다
6. 위젯의 루틴을 **탭 → 즉시 체크** → 앱으로 돌아오면 오늘 화면·달성률에 그대로 반영

> 위젯을 지우려면 위젯을 길게 눌러 **Remove**(또는 휴지통)로 끌어다 놓으면 됩니다.

### 10.5 직접 네이티브 빌드로 설치하려면 (선택)

Android Studio(SDK·JDK)가 이미 있는 PC라면 EAS 없이 바로 빌드·설치할 수 있습니다.
```bash
npx expo run:android      # prebuild + gradle 빌드 + 연결된 기기/에뮬레이터에 설치
```
`withAndroidWidgets.js` 플러그인은 `expo prebuild` 단계에서 돌기 때문에 이 경로에서도 위젯이 그대로 들어갑니다.
(첫 빌드는 Gradle·NDK 다운로드 때문에 10~30분 걸릴 수 있습니다.)

---

> **v1.2.5 메모 — 기본기** (2026-12-09)
> - **테스트**: `npm test` (`node:test` + `tsx`, `TZ=Asia/Seoul`). `tests/` 에 날짜·스트릭·기간 분모·목표(이상/이하) 계산을 잠가 뒀어요. 타입 검사는 `npm run typecheck` 가 앱과 `tests/`(Node 타입) 를 따로 봐요. PR 마다 `.github/workflows/test.yml` 이 둘 다 돌려요.
> - **에러 화면**: `src/components/ErrorBoundary.tsx` 가 앱 전체를 감싸요. 그리다 오류가 나면 빈 화면 대신 안내와 '다시 시도'를 보여 줘요.
> - **스플래시는 넣지 않음**: 아이콘 화면을 붙여 봤지만(빌드 74) 앱에 늦게 들어가는 느낌이라 사용자 요청으로 뺐어요. 예전처럼 바로 루틴 화면으로 가요.
> - **백업 버전 확인**: 백업 파일의 `version` 이 앱이 아는 것(`BACKUP_VERSION`)보다 크면 읽지 않고 업데이트를 안내해요.
> - **이모지 서체 중복 제거 (iOS)**: TossFaceFontMac.ttf(12.7MB)를 `expo-font` 플러그인으로 앱 번들에 한 번만 넣고(UIAppFonts), JS 는 PostScript 이름 `TossFaceFontMac` 으로 바로 써요 (`emojiFontSource.ios.ts`). 위젯 확장은 `targets/widget` 사본 대신 앱 번들(`PlugIns/*.appex` 의 두 단계 위)에서 읽어요. 못 찾으면 시스템 이모지로 그려요. 사용자가 아무 이모지나 입력할 수 있어서 글자를 빼는 서브셋은 하지 않았어요.
> - **LICENSE**: MIT (토스페이스 서체는 자체 약관).

## 11. 다음에 붙이면 좋은 것

- 알림 리마인더 (`expo-notifications`, 시간대별 루틴 알림)
- 루틴 순서 변경(드래그) · 루틴 그룹
- 달성률 화면에서 날짜 칸을 눌러 그날 기록 수정
- iCloud 동기화가 필요하면 AsyncStorage → SQLite/SwiftData로 교체

---

Expo의 `blank-typescript` 템플릿에서 시작했습니다. 앱 코드는 자유롭게 수정하세요.
