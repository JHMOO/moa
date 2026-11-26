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

  s.source_files = '**/*.swift'
end
