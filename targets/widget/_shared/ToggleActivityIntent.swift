import ActivityKit
import AppIntents
import WidgetKit

/// 실시간 현황(잠금화면·애플워치)의 체크 버튼 — 앱 프로세스에서 돌아 Live Activity 를 바로 고친다.
/// 위젯 확장과 앱 타깃 둘 다에 들어가야 한다 (targets/widget/_shared).
@available(iOS 17.0, *)
struct ToggleActivityIntent: LiveActivityIntent {
  static let title: LocalizedStringResource = "루틴 체크"
  static let isDiscoverable = false
  /// 잠긴 화면에서 눌러도 Face ID 없이 바로 체크한다.
  static let authenticationPolicy: IntentAuthenticationPolicy = .alwaysAllowed

  @Parameter(title: "루틴")
  var routineId: String

  init() {}

  init(routineId: String) {
    self.routineId = routineId
  }

  func perform() async throws -> some IntentResult {
    // 같은 탭이 두 번 들어오면(워치 겹친 버튼, 앱·확장 이중 실행) 한 번만 센다
    guard MoaStore.acceptActivityTap(routineId: routineId) else { return .result() }
    // 앱이 다음에 열릴 때 합칠 체크 기록 + 홈 화면 위젯 반영 (위젯 체크와 같은 길)
    MoaStore.toggle(routineId: routineId)
    WidgetCenter.shared.reloadTimelines(ofKind: "MoaToday")
    let now = Date()
    for activity in Activity<MoaActivityAttributes>.activities
    where activity.content.state.routineId == routineId {
      let next = MoaLive.tapped(activity.content.state, now: now)
      await activity.update(ActivityContent(state: next, staleDate: MoaLive.nextMidnight(after: now)))
    }
    return .result()
  }
}
