import AppIntents
import SwiftUI
import WidgetKit

// MARK: - 루틴 체크 제어 (iOS 18 제어 센터 · 잠금화면 버튼 · watchOS 26 애플워치 제어 센터/스마트 스택)
//
// 사용자가 고른 루틴 하나를 앱을 열지 않고 체크한다. 워치 앱이 없어도 watchOS 26부터는
// iPhone 앱의 제어가 애플워치에 그대로 뜨고, 누르면 iPhone 쪽(위젯 확장)에서 이 인텐트가 돈다.
// 체크는 위젯 버튼과 같은 길(MoaStore.toggle)을 써서, 앱이 다음에 열릴 때 기록이 합쳐진다.

/// 제어 설정에서 고를 수 있는 루틴 — 앱이 써 둔 오늘 스냅샷의 전체 루틴 목록에서 읽는다.
@available(iOS 18.0, *)
struct MoaRoutineEntity: AppEntity {
  static let typeDisplayRepresentation: TypeDisplayRepresentation = "루틴"
  static let defaultQuery = MoaRoutineQuery()

  let id: String
  let title: String
  let emoji: String

  var displayRepresentation: DisplayRepresentation {
    DisplayRepresentation(title: "\(emoji) \(title)")
  }
}

@available(iOS 18.0, *)
struct MoaRoutineQuery: EntityQuery {
  func entities(for identifiers: [String]) async throws -> [MoaRoutineEntity] {
    let all = Self.all()
    return identifiers.compactMap { id in all.first { $0.id == id } }
  }

  func suggestedEntities() async throws -> [MoaRoutineEntity] {
    Self.all()
  }

  static func all() -> [MoaRoutineEntity] {
    (MoaStore.loadToday()?.today.list ?? []).map {
      MoaRoutineEntity(id: $0.id, title: $0.title, emoji: $0.emoji)
    }
  }
}

/// 제어를 놓을 때 고르는 설정 — 체크할 루틴 하나
@available(iOS 18.0, *)
struct MoaRoutineControlConfig: ControlConfigurationIntent {
  static let title: LocalizedStringResource = "체크할 루틴"
  static let isDiscoverable = false

  @Parameter(title: "루틴")
  var routine: MoaRoutineEntity?

  init() {}
}

/// 제어에 그릴 현재 상태
@available(iOS 18.0, *)
struct MoaRoutineControlValue {
  let routineId: String?
  let title: String
  let done: Bool
  /// 하루 목표 횟수 루틴만: "3/8"
  let countLabel: String?
}

/// 스냅샷에서 루틴의 오늘 상태를 읽는다. 앱을 안 열고 날짜가 바뀌었으면 오늘은 아직 안 한 것으로 본다
/// ('이하' 목표 루틴은 0회도 달성).
@available(iOS 18.0, *)
enum MoaRoutineControlState {
  static func read(_ routineId: String) -> (done: Bool, counted: Bool, countLabel: String?) {
    guard let snapshot = MoaStore.loadToday() else { return (false, false, nil) }
    let todayKey = MoaDate.key(for: Date())
    let item = snapshot.today.list.first { $0.id == routineId }
    let done: Bool
    if snapshot.todayKey == todayKey {
      done = item?.isCompletedToday ?? false
    } else {
      done = snapshot.atMostDone(routineId, on: todayKey) ?? false
    }
    guard let info = snapshot.counted?[routineId] else { return (done, false, nil) }
    let count = info.day == todayKey ? (info.today ?? 0) : 0
    return (done, true, "\(count)/\(info.target ?? 1)")
  }
}

@available(iOS 18.0, *)
struct MoaRoutineControlProvider: AppIntentControlValueProvider {
  func previewValue(configuration: MoaRoutineControlConfig) -> MoaRoutineControlValue {
    MoaRoutineControlValue(
      routineId: configuration.routine?.id,
      title: configuration.routine.map { "\($0.emoji) \($0.title)" } ?? "루틴 체크",
      done: false,
      countLabel: nil
    )
  }

  func currentValue(configuration: MoaRoutineControlConfig) async throws -> MoaRoutineControlValue {
    guard let routine = configuration.routine else {
      return MoaRoutineControlValue(routineId: nil, title: "루틴 고르기", done: false, countLabel: nil)
    }
    let state = MoaRoutineControlState.read(routine.id)
    // 앱에서 이름·이모지를 바꿨으면 스냅샷의 최신 이름으로 그린다
    let item = MoaStore.loadToday()?.today.list.first { $0.id == routine.id }
    let title = item.map { "\($0.emoji) \($0.title)" } ?? "\(routine.emoji) \(routine.title)"
    return MoaRoutineControlValue(
      routineId: routine.id, title: title, done: state.done, countLabel: state.countLabel)
  }
}

/// 제어를 눌렀을 때 — 앱을 열지 않고 체크/해제 (횟수 루틴은 +1)
@available(iOS 18.0, *)
struct MoaRoutineControlToggleIntent: SetValueIntent {
  static let title: LocalizedStringResource = "루틴 체크"
  static let isDiscoverable = false
  /// 잠금화면·애플워치에서 눌러도 Face ID 없이 바로 체크한다.
  static let authenticationPolicy: IntentAuthenticationPolicy = .alwaysAllowed

  @Parameter(title: "루틴")
  var routineId: String

  @Parameter(title: "완료")
  var value: Bool

  init() {}

  init(routineId: String) {
    self.routineId = routineId
  }

  func perform() async throws -> some IntentResult {
    guard !routineId.isEmpty else { return .result() }
    let state = MoaRoutineControlState.read(routineId)
    // 횟수 루틴은 누를 때마다 +1 (위젯과 같음). 일반 루틴은 원하는 상태와 다를 때만 뒤집어,
    // 화면에 오래된 상태가 남아 있어도 체크가 거꾸로 되지 않게 한다.
    if state.counted || state.done != value {
      MoaStore.toggle(routineId: routineId)
    }
    // 홈 화면 오늘·달성률 위젯도 맞춘다 (눌린 제어는 시스템이 perform 뒤에 다시 그린다)
    WidgetCenter.shared.reloadAllTimelines()
    return .result()
  }
}

@available(iOS 18.0, *)
struct MoaRoutineControl: ControlWidget {
  static let kind = "MoaRoutineControl"

  var body: some ControlWidgetConfiguration {
    AppIntentControlConfiguration(kind: Self.kind, provider: MoaRoutineControlProvider()) { value in
      ControlWidgetToggle(
        isOn: value.done,
        action: MoaRoutineControlToggleIntent(routineId: value.routineId ?? "")
      ) {
        Text(value.title)
      } valueLabel: { isOn in
        Label(
          value.countLabel ?? (isOn ? "완료" : "체크하기"),
          systemImage: isOn ? "checkmark.circle.fill" : "circle"
        )
      }
    }
    .displayName("루틴 체크")
    .description("고른 루틴을 앱을 열지 않고 체크해요. 애플워치 제어 센터에도 떠요.")
    .promptsForUserConfiguration()
  }
}
