import ActivityKit
import Foundation

// ⚠️ 이 파일은 modules/moa-widget/ios/MoaLive.swift 와 글자 하나까지 같아야 한다.
// ActivityKit 은 Live Activity 를 구조체 **이름**으로 맞춘다 — 앱 모듈(시작·갱신)과
// 위젯 확장(그리기)·앱 타깃(워치·잠금화면 체크 인텐트)에 같은 정의가 하나씩 있다.

/// 실시간 현황(Live Activity) — 루틴 하나를 잠금화면·다이내믹 아일랜드·애플워치 스마트 스택에 띄운다.
@available(iOS 16.2, *)
struct MoaActivityAttributes: ActivityAttributes {
  struct ContentState: Codable, Hashable {
    var routineId: String
    var title: String
    var emoji: String
    /// 루틴 색 (#RRGGBB)
    var color: String
    /// check(일반) | atLeast(n회 이상) | atMost(n회 이하)
    var mode: String
    var count: Int
    var target: Int
    var done: Bool
    var dayKey: String
  }
}

enum MoaLive {
  /// 어떤 루틴을 띄웠는지 — 앱을 다시 열 때 끝난 활동을 이어서 켠다
  static let routineKey = "live_routine"

  static func dayKey(_ date: Date) -> String {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = .current
    let parts = calendar.dateComponents([.year, .month, .day], from: date)
    return String(format: "%04d-%02d-%02d", parts.year ?? 0, parts.month ?? 0, parts.day ?? 0)
  }

  static func nextMidnight(after date: Date) -> Date {
    let calendar = Calendar(identifier: .gregorian)
    let start = calendar.startOfDay(for: date)
    return calendar.date(byAdding: .day, value: 1, to: start) ?? date.addingTimeInterval(86_400)
  }

  /// 오늘 파일(widget_today.json)의 내용으로 루틴 하나의 현재 상태를 만든다. 오늘 목록에 없으면 nil.
  @available(iOS 16.2, *)
  static func state(root: [String: Any], routineId: String, now: Date = Date())
    -> MoaActivityAttributes.ContentState?
  {
    // 앱이 모든 루틴을 따로 싣는 `live` 를 먼저 보고, 예전 스냅샷이면 오늘 위젯 목록에서 찾는다
    let today = root["today"] as? [String: Any]
    let list = (today?["allItems"] as? [[String: Any]]) ?? (today?["items"] as? [[String: Any]]) ?? []
    let item =
      ((root["live"] as? [String: Any])?[routineId] as? [String: Any])
      ?? list.first(where: { ($0["id"] as? String) == routineId })
    guard let item else { return nil }
    let key = dayKey(now)
    let stale = (root["todayKey"] as? String) != key
    var mode = "check"
    var count = 0
    var target = 0
    var done = stale ? false : ((item["done"] as? Bool) ?? (item["isCompletedToday"] as? Bool) ?? false)
    if let counted = (root["counted"] as? [String: Any])?[routineId] as? [String: Any] {
      target = (counted["target"] as? Int) ?? 1
      mode = (counted["mode"] as? String) == "atMost" ? "atMost" : "atLeast"
      count = (counted["day"] as? String) == key ? ((counted["today"] as? Int) ?? 0) : 0
      done = mode == "atMost" ? count <= target : count >= target
    }
    return MoaActivityAttributes.ContentState(
      routineId: routineId,
      title: (item["title"] as? String) ?? "",
      emoji: (item["emoji"] as? String) ?? "",
      color: (item["color"] as? String) ?? "#2C7FF9",
      mode: mode,
      count: count,
      target: target,
      done: done,
      dayKey: key
    )
  }

  /// 워치·잠금화면에서 누른 한 번 — 위젯 체크(MoaStore.toggle)와 같은 규칙으로 다음 상태를 만든다.
  /// 일반 루틴은 완료/해제, 횟수 루틴은 +1. 날짜가 바뀌었으면 새 날로 시작한다.
  @available(iOS 16.2, *)
  static func tapped(_ state: MoaActivityAttributes.ContentState, now: Date = Date())
    -> MoaActivityAttributes.ContentState
  {
    var next = state
    let key = dayKey(now)
    if next.dayKey != key {
      next.dayKey = key
      next.count = 0
      next.done = next.mode == "atMost"
    }
    if next.mode == "check" {
      next.done.toggle()
    } else {
      next.count = min(99, next.count + 1)
      next.done = next.mode == "atMost" ? next.count <= next.target : next.count >= next.target
    }
    return next
  }

  /// 떠 있는 활동을 오늘 파일 내용으로 맞춘다. 루틴이 사라졌으면 활동을 끝낸다.
  @available(iOS 16.2, *)
  static func refreshAll(root: [String: Any]?) async {
    let now = Date()
    for activity in Activity<MoaActivityAttributes>.activities {
      let id = activity.content.state.routineId
      if let root, let next = state(root: root, routineId: id, now: now) {
        if next != activity.content.state {
          await activity.update(ActivityContent(state: next, staleDate: nextMidnight(after: now)))
        }
      } else if root != nil {
        await activity.end(nil, dismissalPolicy: .immediate)
      }
    }
  }
}
