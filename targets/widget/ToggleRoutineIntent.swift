import AppIntents
import WidgetKit

/// 오늘 루틴 위젯의 체크 버튼 — 앱을 열지 않고 완료/해제한다.
struct ToggleRoutineIntent: AppIntent {
  static let title: LocalizedStringResource = "루틴 체크"
  static let isDiscoverable = false

  @Parameter(title: "루틴")
  var routineId: String

  init() {}

  init(routineId: String) {
    self.routineId = routineId
  }

  func perform() async throws -> some IntentResult {
    MoaStore.toggle(routineId: routineId)
    WidgetCenter.shared.reloadAllTimelines()
    return .result()
  }
}
