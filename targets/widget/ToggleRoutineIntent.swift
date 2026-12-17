import AppIntents
import WidgetKit

/// 오늘 루틴 위젯의 체크 버튼 — 앱을 열지 않고 완료/해제한다.
struct ToggleRoutineIntent: AppIntent {
  static let title: LocalizedStringResource = "루틴 체크"
  static let isDiscoverable = false
  /// 잠긴 화면(오늘 보기)에서 눌러도 Face ID 없이 바로 체크한다.
  static let authenticationPolicy: IntentAuthenticationPolicy = .alwaysAllowed

  @Parameter(title: "루틴")
  var routineId: String

  /// 어느 위젯에서 눌렀는지 — 지금은 쓰지 않지만, 이미 그려진 위젯 버튼과 맞도록 남겨 둔다
  @Parameter(title: "위치")
  var source: String

  init() {}

  init(routineId: String, source: String = "today") {
    self.routineId = routineId
    self.source = source
  }

  func perform() async throws -> some IntentResult {
    MoaStore.toggle(routineId: routineId)
    // 눌린 위젯 자체는 시스템이 perform 뒤에 알아서 다시 그린다. 같은 종류를 한 번 더 새로고침하면
    // 다시 그리는 시간이 길어져 연달아 누른 탭이 먹지 않으므로, 달성률 위젯에서 눌렀을 때만 오늘 위젯을 깨운다.
    // 나머지 달성률 위젯은 스냅샷 파일에 이미 반영돼 있어서 다음 새로고침 때 맞춰진다.
    if source != "today" {
      WidgetCenter.shared.reloadTimelines(ofKind: "MoaToday")
    }
    return .result()
  }
}
