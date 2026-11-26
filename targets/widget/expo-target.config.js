/** 모아 iOS 홈 화면 위젯 (WidgetKit) — `npx expo prebuild -p ios` 때 Xcode 타깃으로 연결된다 */
/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = (config) => ({
  type: 'widget',
  name: 'MoaWidget',
  displayName: '모아',
  bundleIdentifier: '.widget',
  // 위젯에서 바로 체크(AppIntent 버튼)하려면 iOS 17 이상
  deploymentTarget: '17.0',
  frameworks: ['SwiftUI', 'WidgetKit', 'AppIntents'],
  colors: {
    $accent: { color: '#2C7FF9', darkColor: '#4C93FF' },
    $widgetBackground: { color: '#FFFFFF', darkColor: '#1C1C1E' },
  },
  entitlements: {
    'com.apple.security.application-groups':
      config.ios.entitlements['com.apple.security.application-groups'],
  },
});
