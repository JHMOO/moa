Pod::Spec.new do |s|
  s.name           = 'MoaWidgetBridge'
  s.version        = '1.0.0'
  s.summary        = 'Bridge between 모아 and its iOS home screen widget'
  s.description    = 'Writes the widget snapshot to the App Group and drains checks made on the widget.'
  s.author         = 'JHMOO'
  s.homepage       = 'https://github.com/JHMOO/daily-routine-app'
  s.license        = { :type => 'MIT' }
  s.platforms      = { :ios => '15.1' }
  s.source         = { :git => '' }
  s.static_framework = true
  s.swift_version  = '5.9'

  s.dependency 'ExpoModulesCore'
  # 실시간 현황(Live Activity) — iOS 16.1 미만에서도 앱이 뜨도록 약하게 링크한다
  s.weak_frameworks = 'ActivityKit'

  s.source_files = '**/*.swift'
end
