<p align="center">
  <img src="docs/screenshots/icon.png" width="88" alt="모아 앱 아이콘" />
</p>

<h1 align="center">모아</h1>

<p align="center">
  매일의 작은 체크가 쌓이는 곳<br />
  <b>루틴은 앱에서도, 홈 화면 위젯에서도 한 번에.</b>
</p>

<p align="center">
  <img alt="version 1.1.0" src="https://img.shields.io/badge/version-1.1.0-2C7FF9?style=flat-square" />
  <img alt="Expo SDK 58" src="https://img.shields.io/badge/Expo%20SDK-58-111111?style=flat-square" />
  <img alt="Android 홈 위젯" src="https://img.shields.io/badge/%ED%99%88%20%EC%9C%84%EC%A0%AF-Android-2C7FF9?style=flat-square" />
  <img alt="라이트·다크" src="https://img.shields.io/badge/%ED%85%8C%EB%A7%88-%EB%9D%BC%EC%9D%B4%ED%8A%B8%C2%B7%EB%8B%A4%ED%81%AC-111111?style=flat-square" />
</p>

<p align="center">
  <img src="docs/appstore/store-01.jpg" width="236" alt="하루 습관, 탭 한 번으로 체크" />
  <img src="docs/appstore/store-02.jpg" width="236" alt="이번 주 띠" />
  <img src="docs/appstore/store-03.jpg" width="236" alt="한 달이 한눈에, 달성률" />
</p>
<p align="center">
  <img src="docs/appstore/store-04.jpg" width="236" alt="오늘의 루틴 위젯" />
  <img src="docs/appstore/store-05.jpg" width="236" alt="주간·월간·연간 달성률 위젯" />
</p>

### iPhone 설치 (AltStore)

AltStore → **Sources** → **+** 에 아래 주소를 넣으면 새 빌드가 나올 때마다 업데이트됩니다.

```
https://raw.githubusercontent.com/JHMOO/moa/altstore/source.json
```

---

## 한눈에

| 무엇을 | 어떻게 |
| --- | --- |
| **체크** | 루틴 이름을 누르면 끝. 진행 막대와 `6 / 8` 카운터가 하루를 정리해요. |
| **기록** | 길게 눌러 **수치·메모**를 남겨요. 물 6잔, 책 24쪽, 5.2km. |
| **연속** | `🔥 29일`처럼 이어진 기록이 줄마다 보여요. |
| **날짜** | 좌우로 밀거나 달력에서 과거를 골라 지난 기록도 고쳐요. |
| **달성률** | 주간 표 · 월간 타일 · 연간 잔디, 세 가지로 봐요. |
| **위젯** | 안드로이드 홈 화면에서 앱을 열지 않고 바로 체크해요. |
| **백업** | 설정에서 JSON 파일로 내보내고 다시 불러와요. |

## 화면

| 루틴 | 어제 기록 | 수치·메모 |
| :---: | :---: | :---: |
| <img src="docs/screenshots/routine.png" width="220" /> | <img src="docs/screenshots/routine-past.png" width="220" /> | <img src="docs/screenshots/record.png" width="220" /> |
| 오늘 할 루틴과 진행 막대, 연속 기록 | 날짜를 넘겨 지난 날도 체크 | 길게 눌러 남기는 숫자와 메모 |

| 주간 | 월간 | 연간 |
| :---: | :---: | :---: |
| <img src="docs/screenshots/stats-week.png" width="220" /> | <img src="docs/screenshots/stats-month.png" width="220" /> | <img src="docs/screenshots/stats-year.png" width="220" /> |
| 요일별 체크 표 | 루틴별 한 달 타일 | 365일 도트 잔디 |

| 위젯 (라이트) | 위젯 (다크) | 다크 모드 |
| :---: | :---: | :---: |
| <img src="docs/screenshots/widget.png" width="220" /> | <img src="docs/screenshots/widget-dark.png" width="220" /> | <img src="docs/screenshots/dark.png" width="220" /> |
| 위젯 미리보기와 설정 | 기기 테마를 그대로 따라가요 | 밤에도 눈이 편한 짙은 회색 |

## 기능

### 루틴

- **한 줄 체크** — 이모지와 이름, 오른쪽 동그란 체크. 카드 없이 1px 헤어라인으로만 나눠요.
- **날짜 넘기기** — 화면을 좌우로 밀면 전날·다음날. 달력에서 과거 날짜를 골라도 되고, 미래는 오늘까지만 열려요. 지난 날의 체크도 그 자리에서 고칠 수 있어요.
- **순서 편집** — `편집`을 누르고 `≡` 핸들을 끌어 순서를 바꿔요. 저장하면 위젯에도 그대로 반영돼요.
- **일괄 삭제 · 실행 취소** — 여러 개를 골라 지우고, 5초 안에 `실행 취소`를 누르면 기록까지 되살아나요.
- **첫 화면 추천** — 루틴이 없을 때 추천 4개를 눌러 바로 시작할 수 있어요.

### 리마인더

- 루틴마다 알림 시각(`HH:MM`)을 정해 두면 그 시간에 알려 줘요.
- **그날 이미 체크한 루틴은 울리지 않아요.** 매일 반복 대신 앞으로 7일치 알림을 걸어 두고, 앱을 열 때마다 지금 상태에 맞춰 다시 걸어요.
- 아이폰은 앱마다 알림 64개 제한이 있어서, 루틴 수에 맞춰 날짜 수를 줄여요.

### 기록 (수치 · 메모)

- 루틴을 **길게 누르면** 그날의 기록 시트가 열려요.
- 루틴마다 단위를 정해 두면(`잔`, `쪽`, `km`, `분` …) `−  5.2  +` 처럼 숫자로 남길 수 있어요.
- 숫자를 적으면 그날 완료로도 체크되고, 적은 내용은 루틴 이름 아래 한 줄로 남아요.

### 연속 기록 (스트릭)

- **매일 루틴(주 7회)** 은 연속으로 완료한 날수를 세요. 오늘 아직 안 했어도 어제까지 이어졌으면 살아 있어요.
- **주 1~6회 루틴** 은 주간 목표를 채운 주가 몇 주 연속인지 세요. 쉬는 날이 있는 루틴을 매일로 세면 의욕이 꺾이니까요.
- 2회 이상일 때만 `🔥`와 함께 줄에 표시해요.

### 달성률

- **주간** — 루틴마다 월~일 도트와 `4 / 5회` 진행을 표로 봐요.
- **월간** — 2열 정사각 타일로 한 달을 채워요. 루틴별 달성률과 `26 / 26일`.
- **연간** — 12 × 31 도트 매트릭스. 루틴의 포인트 색으로 칠해진 365일 잔디예요.
- 화면을 좌우로 밀거나 아래 기간 바에서 **지난 기간**을 넘겨 봐요. 같은 기간을 한 번 더 누르면 오늘로 돌아와요.

### 위젯 (안드로이드)

| 위젯 | 내용 |
| --- | --- |
| **오늘의 루틴** | 오늘 할 루틴 목록. 위젯에서 눌러도 바로 체크돼요. |
| **달성률** | 이번 주·이번 달·올해 달성률과 루틴별 점 기록. |

- 크기 **소 · 중 · 대**에 맞춰 글자와 여백, 줄 수가 자동으로 바뀌어요.
- 앱의 위젯 탭에서 **보여 줄 루틴과 기간**을 고를 수 있어요.
- **라이트 / 다크**를 기기 테마에 맞춰 바로 따라가요. 앱과 같은 스냅샷·포인트 컬러를 써요.
- 위젯은 네이티브 코드라 **Expo Go에서는 보이지 않아요.** APK나 개발 빌드로 설치해야 나와요.
- 아이폰 홈 화면 위젯(WidgetKit)은 아직 없어요. [앞으로](#앞으로) 참고.

### 설정

- 테마 — **시스템 / 라이트 / 다크** (다크는 순수 블랙 대신 짙은 회색 `#1C1C1E`)
- 햅틱 진동 켜기 / 끄기
- 백업 — 내보내기 · 불러오기

### 백업

- 설정 → 백업 → **내보내기** 로 루틴·체크·기록 전체를 JSON 파일 하나로 저장해요. 공유 시트로 드라이브·메일·파일 앱에 두면 돼요.
- **불러오기** 로 그 파일을 고르면 그대로 되살아나요. 앱을 지우거나 폰을 바꾸기 전에 한 번씩 저장해 두세요.
- 형식이 다른 파일은 `모아 백업 파일이 아니에요`라고 알려 주고 아무것도 바꾸지 않아요.

## v1.1.0에서 더해진 것

- 루틴별 **리마인더 알림** (완료한 날은 울리지 않음)
- **수치 · 메모 기록** — 길게 눌러 남기고, 숫자는 완료로도 체크
- **연속 기록(스트릭)** — `🔥 29일`, `🔥 12주`
- 오늘의 **진행 막대**와 모두 완료했을 때의 반짝임, 체크·카운터 모션
- 첫 화면 **추천 루틴**, 삭제 **실행 취소**, 앱 안 확인 창
- 라이트·다크 **앱 아이콘**과 짙은 회색 다크 팔레트
- 위젯이 기기 다크 모드를 **바로** 따라가고, 글꼴·여백·테두리 정리

## 데이터와 개인정보

- 모든 데이터는 **기기 안(AsyncStorage)에만** 저장돼요. 계정도 서버도 없어요.
- 네트워크로 나가는 것은 없어요. 백업 파일은 사용자가 고른 곳으로만 공유돼요.
- 그래서 폰을 바꾸거나 앱을 지우기 전에는 **설정 → 백업 → 내보내기**로 파일을 남겨 두세요.

## 기술 스택

- **Expo SDK 58** · React Native 0.88.1 · TypeScript
- AsyncStorage (로컬 저장) · expo-notifications (리마인더) · expo-file-system / document-picker / sharing (백업)
- 안드로이드 위젯 — Kotlin `AppWidgetProvider` + `RemoteViews` (Expo 설정 플러그인 `plugins/withAndroidWidgets`로 주입), 앱이 만든 JSON 스냅샷을 읽어 그려요
- 빌드 — EAS Build

## 직접 빌드하기

```bash
git clone https://github.com/JHMOO/moa.git
cd moa
npm install

# 개발 서버 (Expo Go로 열기)
npx expo start

# 안드로이드 APK (expo.dev 계정 필요)
npx eas-cli build -p android --profile preview
```

위젯과 리마인더는 네이티브 모듈이라 Expo Go에서는 위젯이 보이지 않고, 알림은 개발 빌드나 APK에서 확인하는 게 정확해요.

## 폴더 구조

```
App.tsx                 탭 · 시트 · 위젯 동기화
src/screens/            루틴 · 달성률 · 위젯 · 설정
src/components/         행, 시트, 체크, 실행 취소 띠, 위젯 미리보기
src/hooks/              루틴 저장소, 설정, 스와이프, 오늘 날짜
src/storage/            로컬 저장, 백업, 리마인더, 위젯 스냅샷
src/utils/              날짜 · 기간 · 주간 집계 · 스트릭
plugins/android-widget/ 안드로이드 위젯 (Kotlin, 레이아웃, 리소스)
docs/                   DEVELOPMENT.md · 스크린샷 · 스토어 프리뷰
```

설계와 개발 기록, 실행 중 막혔던 문제는 **[docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)** 에 정리해 두었어요. 빌드·실행 명령과 자주 나온 오류도 그 안에 있어요.

## 앞으로

- iOS 홈 화면 위젯 (WidgetKit + App Group)
- 스플래시 화면
- 스토어 배포 (Google Play)
