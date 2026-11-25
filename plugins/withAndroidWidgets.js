const fs = require('fs');
const path = require('path');

const {
  withAndroidManifest,
  withDangerousMod,
  withMainApplication,
} = require('expo/config-plugins');

/**
 * 안드로이드 홈 화면 위젯 2종을 붙이는 Expo Config Plugin.
 *
 * EAS Build(또는 `npx expo prebuild --platform android`)가 `android/`를 새로 만들 때마다
 *  1) `plugins/android-widget/kotlin` 의 Kotlin 소스를 `app/src/main/java/<패키지>/widget` 에 복사하고
 *  2) `plugins/android-widget/res` 의 레이아웃·문자열·drawable 을 `app/src/main/res` 에 복사하고
 *  3) AndroidManifest.xml 에 AppWidgetProvider 리시버 2개를 등록하고
 *  4) MainApplication.kt 의 PackageList 에 위젯 새로고침용 네이티브 모듈 패키지를 추가한다.
 *
 * android/ 폴더는 .gitignore 에 있으므로 이 플러그인(과 템플릿 폴더)만 커밋하면 된다.
 * 네이티브 소스는 순수 Kotlin + RemoteViews 만 쓴다 (서드파티 위젯 라이브러리 없음).
 */

const TEMPLATE_DIR = path.join(__dirname, 'android-widget');
const KOTLIN_DIR = path.join(TEMPLATE_DIR, 'kotlin');
const RES_DIR = path.join(TEMPLATE_DIR, 'res');

const FALLBACK_PACKAGE = 'com.jhmo.dailyroutine';

function appPackageOf(config) {
  return (config.android && config.android.package) || FALLBACK_PACKAGE;
}

/** 같은 내용이면 다시 쓰지 않는다 (prebuild 반복 실행 시 파일 변경 최소화) */
function writeIfChanged(target, contents) {
  try {
    if (fs.existsSync(target)) {
      const previous = fs.readFileSync(target, 'utf8');
      if (previous === contents) return;
    }
  } catch (error) {
    // 읽기 실패하면 그냥 덮어쓴다.
  }
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, contents, 'utf8');
}

function copyDirectory(source, target, transform) {
  if (!fs.existsSync(source)) return;
  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    const from = path.join(source, entry.name);
    const to = path.join(target, entry.name);
    if (entry.isDirectory()) {
      copyDirectory(from, to, transform);
      continue;
    }
    const raw = fs.readFileSync(from, 'utf8');
    writeIfChanged(to, transform ? transform(raw) : raw);
  }
}

/** Kotlin 소스 + 리소스 복사 */
function withWidgetSources(config) {
  return withDangerousMod(config, [
    'android',
    async (cfg) => {
      const projectRoot = cfg.modRequest.platformProjectRoot;
      const appPackage = appPackageOf(cfg);
      const widgetPackage = `${appPackage}.widget`;

      const javaDir = path.join(
        projectRoot,
        'app/src/main/java',
        ...appPackage.split('.'),
        'widget',
      );
      const resDir = path.join(projectRoot, 'app/src/main/res');

      const replacePackage = (text) =>
        text
          .replace(/__APP_PACKAGE__/g, appPackage)
          .replace(/__WIDGET_PACKAGE__/g, widgetPackage);

      // 이전 prebuild에서 남은 Kotlin 파일 정리 (파일명이 바뀐 경우 대비)
      const templateFiles = fs
        .readdirSync(KOTLIN_DIR)
        .filter((name) => name.endsWith('.kt'));
      if (fs.existsSync(javaDir)) {
        for (const name of fs.readdirSync(javaDir)) {
          if (name.endsWith('.kt') && !templateFiles.includes(name)) {
            fs.rmSync(path.join(javaDir, name), { force: true });
          }
        }
      }

      for (const name of templateFiles) {
        const contents = replacePackage(
          fs.readFileSync(path.join(KOTLIN_DIR, name), 'utf8'),
        );
        writeIfChanged(path.join(javaDir, name), contents);
      }

      copyDirectory(RES_DIR, resDir, replacePackage);

      return cfg;
    },
  ]);
}

/** MainApplication.kt 의 PackageList 에 위젯 네이티브 모듈 등록 */
function withWidgetNativeModule(config) {
  return withMainApplication(config, (cfg) => {
    if (!cfg.modResults || cfg.modResults.language !== 'kt') {
      console.warn(
        '[android-widget] MainApplication.kt 를 찾지 못해 위젯 새로고침 모듈을 등록하지 못했습니다. (위젯 자체는 동작합니다)',
      );
      return cfg;
    }

    const widgetPackage = `${appPackageOf(cfg)}.widget`;
    let contents = cfg.modResults.contents;
    if (contents.includes('RoutineWidgetPackage')) return cfg;

    const line = `add(${widgetPackage}.RoutineWidgetPackage())`;
    const anchor = '// add(MyReactNativePackage())';

    if (contents.includes(anchor)) {
      contents = contents.replace(anchor, `${anchor}\n          ${line}`);
    } else {
      const applyAnchor = /PackageList\(this\)\.packages\.apply\s*\{/;
      if (!applyAnchor.test(contents)) {
        console.warn(
          '[android-widget] PackageList 블록을 찾지 못해 위젯 새로고침 모듈을 등록하지 못했습니다.',
        );
        return cfg;
      }
      contents = contents.replace(applyAnchor, (match) => `${match}\n          ${line}`);
    }

    cfg.modResults.contents = contents;
    return cfg;
  });
}

/** AndroidManifest.xml 에 위젯 리시버 2개 등록 */
function withWidgetReceivers(config) {
  return withAndroidManifest(config, (cfg) => {
    const appPackage = appPackageOf(cfg);
    const manifest = cfg.modResults.manifest;
    const application = manifest.application && manifest.application[0];
    if (!application) {
      console.warn('[android-widget] AndroidManifest 의 <application> 을 찾지 못했습니다.');
      return cfg;
    }

    application.receiver = application.receiver || [];

    const widgets = [
      {
        className: `${appPackage}.widget.TodayWidgetProvider`,
        label: '@string/routine_widget_today_label',
        info: '@xml/routine_widget_today_info',
        // 날짜가 바뀌거나 시간대가 달라지면 위젯을 다시 그린다.
        extraActions: [
          'android.intent.action.DATE_CHANGED',
          'android.intent.action.TIME_SET',
          'android.intent.action.TIMEZONE_CHANGED',
        ],
      },
      {
        className: `${appPackage}.widget.StatsWidgetProvider`,
        label: '@string/routine_widget_stats_label',
        info: '@xml/routine_widget_stats_info',
        extraActions: [],
      },
    ];

    for (const widget of widgets) {
      if (application.receiver.some((item) => item.$ && item.$['android:name'] === widget.className)) {
        continue;
      }
      application.receiver.push({
        $: {
          'android:name': widget.className,
          'android:exported': 'true',
          'android:label': widget.label,
        },
        'intent-filter': [
          {
            action: [
              { $: { 'android:name': 'android.appwidget.action.APPWIDGET_UPDATE' } },
              ...widget.extraActions.map((action) => ({
                $: { 'android:name': action },
              })),
            ],
          },
        ],
        'meta-data': [
          {
            $: {
              'android:name': 'android.appwidget.provider',
              'android:resource': widget.info,
            },
          },
        ],
      });
    }

    return cfg;
  });
}

module.exports = function withAndroidWidgets(config) {
  config = withWidgetSources(config);
  config = withWidgetNativeModule(config);
  config = withWidgetReceivers(config);
  return config;
};
