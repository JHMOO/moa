<p align="center">
  <img src="docs/screenshots/icon.png" width="96" alt="모아 아이콘" />
</p>

<h1 align="center">모아</h1>

<p align="center">
  매일 지키고 싶은 일을 한 줄씩 체크하는 미니멀 루틴 앱<br />
  체크는 앱에서도, 홈 화면 위젯에서도 바로.
</p>

<p align="center">
  <img src="docs/screenshots/routine.jpg" width="240" alt="루틴 화면" />
  &nbsp;
  <img src="docs/screenshots/stats-weekly.jpg" width="240" alt="주간 달성률" />
  &nbsp;
  <img src="docs/screenshots/widgets.jpg" width="240" alt="안드로이드 홈 화면 위젯" />
</p>

---

## 이런 앱이에요

- **한 줄 체크**: 루틴 이름을 누르면 끝. 군더더기 없는 리스트와 동그란 체크만 남겼어요.
- **날짜 넘기기**: 날짜를 좌우로 밀면 어제·그제 기록을 보고 고칠 수 있어요.
- **달성률**: 주간·월간·연간으로 루틴별 달성률을 보고, 연간은 잔디처럼 한눈에 봐요.
- **홈 화면 위젯 (안드로이드)**: '오늘의 루틴' 위젯에서 바로 체크하고, '이번 달 달성' 위젯으로 진행 상황을 확인해요.
- **다크 모드**: 시스템·라이트·다크 중에 고를 수 있고, 위젯도 기기 테마를 바로 따라가요 (안드로이드 12 이상).
- **백업**: 설정에서 루틴과 기록을 파일로 내보내고 다시 불러올 수 있어요.

## 기능

### 루틴
- 루틴마다 이모지와 주간 목표(주 N회)를 정해요.
- **편집**에서 끌어서 순서를 바꾸고, 여러 개를 골라 한 번에 지워요.
- 지운 직후 5초 동안 **실행 취소**로 기록까지 그대로 되살릴 수 있어요.
- 처음 설치하면 추천 루틴 4개를 눌러서 바로 시작할 수 있어요.

### 달성률
- **주간**: 요일별 체크 현황을 표로 봐요.
- **월간**: 루틴별 한 달 타일과 달성률.
- **연간**: 루틴의 포인트 색으로 칠해진 365일 잔디.

### 위젯 (안드로이드)
| 위젯 | 내용 |
| --- | --- |
| 오늘의 루틴 | 오늘 할 루틴 목록. 누르면 바로 체크돼요 (1열·2열 자동) |
| 달성 | 이번 주·이번 달·올해 달성률과 루틴별 점 기록 |

위젯 크기에 맞춰 글자와 여백이 함께 커지고 줄어들어요. 앱의 위젯 탭에서 보여 줄 루틴과 기간을 고를 수 있어요.

### 설정
- 테마 (시스템 / 라이트 / 다크)
- 햅틱 진동 켜고 끄기
- 백업 내보내기 · 불러오기

## 데이터

모든 데이터는 기기 안에만 저장돼요. 계정도 서버도 없어요. 폰을 바꾸거나 앱을 지우기 전에는 **설정 → 백업 → 내보내기**로 파일을 저장해 두세요.

## 기술 스택

- Expo (React Native) + TypeScript
- AsyncStorage (로컬 저장)
- 안드로이드 위젯: Kotlin `AppWidgetProvider` + `RemoteViews` (Expo 설정 플러그인 `plugins/withAndroidWidgets`로 주입)
- 빌드: EAS Build

## 직접 빌드하기

```bash
git clone https://github.com/JHMOO/daily-routine-app.git
cd daily-routine-app
npm install

# 개발 서버
npx expo start

# 안드로이드 APK (expo.dev 계정 필요)
npx eas-cli build -p android --profile preview
```

위젯은 네이티브 코드라 Expo Go에서는 보이지 않아요. APK나 개발 빌드로 설치해서 확인하세요.

## 폴더 구조

```
App.tsx                 탭·시트·위젯 동기화
src/screens/            루틴 · 달성률 · 위젯 · 설정 화면
src/components/         행, 시트, 확인 창, 실행 취소 띠 등
src/hooks/              루틴 저장소, 설정, 스와이프
src/storage/            로컬 저장, 백업, 위젯 스냅샷
plugins/android-widget/ 안드로이드 위젯 (Kotlin, 레이아웃, 리소스)
```

자세한 설계와 개발 기록은 [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)에 있어요.

## 앞으로

- 리마인더 알림
- 연속 달성(스트릭) 표시
- iOS 홈 화면 위젯 (WidgetKit)
