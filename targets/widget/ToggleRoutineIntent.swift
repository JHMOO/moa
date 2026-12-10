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
    // 전체 위젯을 다 깨우지 않고, 눌린 위젯과 오늘 위젯만 새로고침한다.
    // 나머지 달성률 위젯은 스냅샷 파일에 이미 반영돼 있어서 다음 새로고침 때 맞춰진다.
    var kinds: Set<String> = ["MoaToday"]
    switch source {
    case "stats-week": kinds.insert("MoaStatsWeek")
    case "stats-month": kinds.insert("MoaStatsMonth")
    case "stats-year": kinds.insert("MoaStatsYear")
    default: break
    }
    for kind in kinds {
      WidgetCenter.shared.reloadTimelines(ofKind: kind)
    }
    return .result()
  }
}
