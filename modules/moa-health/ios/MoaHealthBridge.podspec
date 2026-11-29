Pod::Spec.new do |s|
  s.name           = 'MoaHealthBridge'
  s.version        = '1.0.0'
  s.summary        = 'Reads today totals from Apple Health for 모아'
  s.description    = 'Steps, exercise minutes, water, mindful minutes and workouts for auto-completing routines.'
  s.author         = 'JHMOO'
  s.homepage       = 'https://github.com/JHMOO/daily-routine-app'
  s.license        = { :type => 'MIT' }
  s.platforms      = { :ios => '15.1' }
  s.source         = { :git => '' }
  s.static_framework = true
  s.swift_version  = '5.9'
  s.frameworks     = 'HealthKit'

  s.dependency 'ExpoModulesCore'

  s.source_files = '**/*.swift'
end
