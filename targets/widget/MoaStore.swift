import Foundation
import WidgetKit

// MARK: - 앱이 써 둔 위젯 스냅샷 (src/storage/widgetSnapshot.ts 의 v3 중 위젯이 쓰는 부분)

struct MoaSnapshot: Decodable {
  let todayKey: String
  let weekStart: String?
  let themeMode: String?
  let theme: String?
  let accentLight: String?
  let accentDark: String?
  let today: MoaToday
  let stats: MoaStats
}

struct MoaToday: Decodable {
  let title: String?
  let totalCount: Int?
  let completedToday: Int?
  let hiddenCount: Int?
  let items: [MoaItem]
  let allItems: [MoaItem]?

  var list: [MoaItem] { allItems ?? items }
}

struct MoaItem: Decodable, Identifiable {
  let id: String
  let title: String
  let emoji: String
  let color: String
  let weeklyGoal: Int?
  let completedCount: Int?
  let isGoalReached: Bool?
  let completedDays: [Bool]?
  let isCompletedToday: Bool
  let currentStreak: Int?
}

struct MoaStats: Decodable {
  let title: String?
  let period: String
  let rangeLabel: String?
  let unit: String?
  let ratio: Double
  let completedTotal: Int?
  let denominatorTotal: Int?
  let hiddenCount: Int?
  let items: [MoaStatsItem]
  let allItems: [MoaStatsItem]?

  var list: [MoaStatsItem] { allItems ?? items }
}

struct MoaStatsItem: Decodable, Identifiable {
  let id: String
  let title: String
  let emoji: String
  let color: String
  let count: Int
  let denominator: Int
  let ratio: Double
  let isGoalReached: Bool?
  let completedDays: [Bool]?
  let monthCells: [MoaMonthCell?]?
  let yearWeeks: [MoaYearWeek]?
}

struct MoaMonthCell: Decodable {
  let day: Int
  let done: Bool
  let isToday: Bool
  let isFuture: Bool
}

struct MoaYearWeek: Decodable {
  let days: [MoaYearDay]
}

struct MoaYearDay: Decodable {
  let inYear: Bool
  let done: Bool
  let isToday: Bool
  let isFuture: Bool
}

// MARK: - 날짜

enum MoaDate {
  static let calendar: Calendar = {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = .current
    calendar.firstWeekday = 2
    return calendar
  }()

  static func key(for date: Date) -> String {
    let parts = calendar.dateComponents([.year, .month, .day], from: date)
    return String(format: "%04d-%02d-%02d", parts.year ?? 0, parts.month ?? 0, parts.day ?? 0)
  }

  /// 월요일 = 0 … 일요일 = 6
  static func mondayIndex(_ date: Date) -> Int {
    (calendar.component(.weekday, from: date) + 5) % 7
  }

  static func weekStartKey(_ date: Date) -> String {
    let start = calendar.date(byAdding: .day, value: -mondayIndex(date), to: date) ?? date
    return key(for: start)
  }

  static func nextMidnight(after date: Date) -> Date {
    let start = calendar.startOfDay(for: date)
    let next = calendar.date(byAdding: .day, value: 1, to: start) ?? date.addingTimeInterval(86_400)
    return next.addingTimeInterval(2)
  }
}

// MARK: - App Group 저장소

enum MoaStore {
  static let fallbackGroup = "group.com.jhmo.dailyroutine"
  static let snapshotKey = "widget_snapshot"
  static let pendingPrefix = "widget_pending."

  /// AltStore·SideStore 는 계정에 맞게 바꾼 App Group id 를 Info.plist `ALTAppGroups` 에 적는다.
  /// 위젯 확장의 Info.plist 에 없으면 본 앱(…/모아.app)의 Info.plist 를 본다.
  static var groupIdentifier: String {
    let appBundleURL = Bundle.main.bundleURL
      .deletingLastPathComponent()  // PlugIns
      .deletingLastPathComponent()  // 모아.app
    let bundles = [Bundle.main, Bundle(url: appBundleURL)].compactMap { $0 }
    for bundle in bundles {
      if let groups = bundle.object(forInfoDictionaryKey: "ALTAppGroups") as? [String],
        let first = groups.first(where: { $0.contains("dailyroutine") }) ?? groups.first
      {
        return first
      }
    }
    return fallbackGroup
  }

  static var defaults: UserDefaults? {
    let id = groupIdentifier
    guard FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: id) != nil
    else { return nil }
    return UserDefaults(suiteName: id)
  }

  /// 스냅샷·체크는 App Group 폴더의 파일로 주고받는다 (UserDefaults 는 프로세스 사이에서 늦게 보일 때가 있다).
  static var container: URL? {
    FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: groupIdentifier)
  }

  static var snapshotURL: URL? { container?.appendingPathComponent("widget_snapshot.json") }

  static var pendingFolder: URL? {
    guard let url = container?.appendingPathComponent("widget_pending", isDirectory: true) else { return nil }
    try? FileManager.default.createDirectory(at: url, withIntermediateDirectories: true)
    return url
  }

  private static func loadData() -> Data? {
    if let url = snapshotURL, let data = try? Data(contentsOf: url) { return data }
    // 예전 앱이 UserDefaults 에 써 둔 스냅샷
    return defaults?.string(forKey: snapshotKey)?.data(using: .utf8)
  }

  static func load() -> MoaSnapshot? {
    guard let data = loadData() else { return nil }
    return try? JSONDecoder().decode(MoaSnapshot.self, from: data)
  }

  /// 점검용: 위젯이 실제로 읽은 내용을 App Group 의 `widget_debug.json` 에 크기별로 남긴다.
  /// 앱의 위젯 탭이 이 내용을 작게 보여 준다.
  static func loadAndRecord(family: String) -> MoaSnapshot? {
    var info: [String: Any] = [
      "at": ISO8601DateFormatter().string(from: Date()),
      "group": groupIdentifier,
      "container": container != nil,
    ]
    var snapshot: MoaSnapshot?
    if let url = snapshotURL, let data = try? Data(contentsOf: url) {
      info["source"] = "file"
      info["bytes"] = data.count
      do {
        snapshot = try JSONDecoder().decode(MoaSnapshot.self, from: data)
      } catch {
        info["error"] = String(String(describing: error).prefix(300))
      }
    } else if let data = defaults?.string(forKey: snapshotKey)?.data(using: .utf8) {
      info["source"] = "defaults"
      info["bytes"] = data.count
      snapshot = try? JSONDecoder().decode(MoaSnapshot.self, from: data)
    } else {
      info["source"] = "none"
    }
    if let snapshot {
      info["today"] = snapshot.today.items.count
      info["period"] = snapshot.stats.period
      info["stats"] = snapshot.stats.list.count
      info["statsDone"] = snapshot.stats.completedTotal ?? -1
      info["statsDen"] = snapshot.stats.denominatorTotal ?? -1
    }
    if let folder = container {
      let url = folder.appendingPathComponent("widget_debug.json")
      var all = ((try? Data(contentsOf: url)).flatMap { try? JSONSerialization.jsonObject(with: $0) } as? [String: Any]) ?? [:]
      all[family] = info
      if let out = try? JSONSerialization.data(withJSONObject: all) {
        try? out.write(to: url, options: .atomic)
      }
    }
    return snapshot
  }

  private static func loadRaw() -> [String: Any]? {
    guard let data = loadData() else { return nil }
    return (try? JSONSerialization.jsonObject(with: data)) as? [String: Any]
  }

  private static func save(raw: [String: Any]) {
    guard let data = try? JSONSerialization.data(withJSONObject: raw), let url = snapshotURL else { return }
    try? data.write(to: url, options: .atomic)
  }

  /// 위젯에서 체크를 누르면: 스냅샷을 바로 고쳐 위젯에 반영하고, 앱이 합칠 기록을 한 건 남긴다.
  static func toggle(routineId: String) {
    guard let defaults else { return }
    let now = Date()
    let dateKey = MoaDate.key(for: now)
    let weekday = MoaDate.mondayIndex(now)
    let weekStart = MoaDate.weekStartKey(now)

    var root = loadRaw() ?? [:]
    let staleDay = (root["todayKey"] as? String) != dateKey
    let staleWeek = (root["weekStart"] as? String) != weekStart
    var newDone = true
    var changed = false

    if var today = root["today"] as? [String: Any] {
      let names = ["items", "allItems"]
      for name in names {
        if let list = today[name] as? [[String: Any]],
          let item = list.first(where: { ($0["id"] as? String) == routineId })
        {
          let current = staleDay ? false : ((item["isCompletedToday"] as? Bool) ?? false)
          newDone = !current
          changed = true
          break
        }
      }

      for name in names {
        guard var list = today[name] as? [[String: Any]] else { continue }
        for index in list.indices {
          if staleDay { list[index]["isCompletedToday"] = false }
          if staleWeek {
            list[index]["completedDays"] = Array(repeating: false, count: 7)
            list[index]["completedCount"] = 0
            list[index]["isGoalReached"] = false
          }
          guard (list[index]["id"] as? String) == routineId else { continue }
          list[index]["isCompletedToday"] = newDone
          var days = (list[index]["completedDays"] as? [Bool]) ?? Array(repeating: false, count: 7)
          if weekday < days.count, days[weekday] != newDone {
            days[weekday] = newDone
            let count = max(0, ((list[index]["completedCount"] as? Int) ?? 0) + (newDone ? 1 : -1))
            list[index]["completedCount"] = count
            let goal = (list[index]["weeklyGoal"] as? Int) ?? 7
            list[index]["isGoalReached"] = count >= goal
          }
          list[index]["completedDays"] = days
        }
        today[name] = list
      }

      // allItems 는 24개까지만 실리므로 다시 세지 않고 앱이 센 값에서 하나 더하거나 뺀다.
      let base = staleDay ? 0 : ((today["completedToday"] as? Int) ?? 0)
      if changed { today["completedToday"] = max(0, base + (newDone ? 1 : -1)) } else { today["completedToday"] = base }
      root["today"] = today
      if changed, var stats = root["stats"] as? [String: Any] {
        stats = updateStats(stats, routineId: routineId, dateKey: dateKey, weekday: weekday, done: newDone, staleWeek: staleWeek)
        root["stats"] = stats
      }
      root["todayKey"] = dateKey
      root["weekStart"] = weekStart
      save(raw: root)
    }

    let toggle: [String: Any] = [
      "routineId": routineId,
      "dateKey": dateKey,
      "done": newDone,
      "at": Int(now.timeIntervalSince1970 * 1000),
    ]
    if let data = try? JSONSerialization.data(withJSONObject: toggle) {
      if let folder = pendingFolder {
        try? data.write(to: folder.appendingPathComponent(UUID().uuidString + ".json"), options: .atomic)
      } else if let text = String(data: data, encoding: .utf8) {
        defaults.set(text, forKey: pendingPrefix + UUID().uuidString)
      }
    }
  }

  /// 달성률 위젯(주·월·연)도 오늘 칸 하나를 바로 고친다. 앱을 열면 앱이 다시 계산해 덮어쓴다.
  private static func updateStats(
    _ input: [String: Any], routineId: String, dateKey: String, weekday: Int, done: Bool, staleWeek: Bool
  ) -> [String: Any] {
    var stats = input
    let period = (stats["period"] as? String) ?? "week"
    // 주간 기록은 지난주 스냅샷이면 손대지 않는다 (앱이 열리면 새 주로 다시 만든다).
    if period == "week" && staleWeek { return stats }
    var delta = 0
    var counted = false

    for name in ["items", "allItems"] {
      guard var list = stats[name] as? [[String: Any]] else { continue }
      for index in list.indices where (list[index]["id"] as? String) == routineId {
        var item = list[index]
        var flipped = false

        switch period {
        case "week":
          var days = (item["completedDays"] as? [Bool]) ?? Array(repeating: false, count: 7)
          if weekday < days.count, days[weekday] != done {
            days[weekday] = done
            flipped = true
          }
          item["completedDays"] = days
        case "month":
          if var cells = item["monthCells"] as? [Any] {
            for i in cells.indices {
              guard var cell = cells[i] as? [String: Any], (cell["dateKey"] as? String) == dateKey else { continue }
              if (cell["done"] as? Bool) != done {
                cell["done"] = done
                cells[i] = cell
                flipped = true
              }
            }
            item["monthCells"] = cells
          }
        default:
          if var weeks = item["yearWeeks"] as? [[String: Any]] {
            for w in weeks.indices {
              guard var days = weeks[w]["days"] as? [[String: Any]] else { continue }
              for d in days.indices where (days[d]["dateKey"] as? String) == dateKey {
                if (days[d]["done"] as? Bool) != done {
                  days[d]["done"] = done
                  flipped = true
                }
              }
              weeks[w]["days"] = days
            }
            item["yearWeeks"] = weeks
          }
        }

        if flipped {
          let count = max(0, ((item["count"] as? Int) ?? 0) + (done ? 1 : -1))
          let denominator = max(1, (item["denominator"] as? Int) ?? 1)
          item["count"] = count
          item["ratio"] = min(1.0, Double(count) / Double(denominator))
          item["isGoalReached"] = count >= denominator
          if !counted {
            delta = done ? 1 : -1
            counted = true
          }
        }
        list[index] = item
      }
      stats[name] = list
    }

    if delta != 0 {
      let total = max(0, ((stats["completedTotal"] as? Int) ?? 0) + delta)
      let denominator = (stats["denominatorTotal"] as? Int) ?? 0
      stats["completedTotal"] = total
      stats["ratio"] = denominator > 0 ? min(1.0, Double(total) / Double(denominator)) : 0
    }
    return stats
  }
}
