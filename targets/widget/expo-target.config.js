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
    // 잠긴 화면(오늘 보기)에서 위젯을 가리지 않고, 체크할 때 Face ID 를 묻지 않게 한다.
    // 기본값(완전 보호)이면 시스템이 잠긴 동안 위젯 전체를 비우고 버튼마다 잠금 해제를 요구한다.
    'com.apple.developer.default-data-protection':
      'NSFileProtectionCompleteUntilFirstUserAuthentication',
  },
});
