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
  /// iOS 전용: 주·월·연 세 기간을 모두 싣는다 — 달성률 위젯마다 기간을 따로 고를 수 있게.
  let periods: [String: MoaStats]?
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
  let dateKey: String?
  let day: Int
  let done: Bool
  let isToday: Bool
  let isFuture: Bool
}

struct MoaYearWeek: Decodable {
  let days: [MoaYearDay]
}

struct MoaYearDay: Decodable {
  let dateKey: String?
  let inYear: Bool
  let done: Bool
  let isToday: Bool
  let isFuture: Bool
}

extension MoaStatsItem {
  /// 오늘 칸의 완료 여부 (월간·연간은 오늘 칸, 주간은 오늘 요일)
  func doneToday(weekday: Int) -> Bool {
    if let cells = monthCells {
      for case let cell? in cells where cell.isToday { return cell.done }
    }
    if let weeks = yearWeeks {
      for week in weeks { for day in week.days where day.isToday { return day.done } }
    }
    if let days = completedDays, weekday < days.count { return days[weekday] }
    return false
  }
}

// MARK: - 자정 이후 표시

extension MoaSnapshot {
  /// 위젯이 그리는 시각(`date`) 기준의 달성률.
  /// 앱을 열지 않은 채 자정이 지나면 스냅샷은 어제 것이므로,
  /// 오늘 칸·미래 칸을 다시 계산하고 기간(주·월·연)이 바뀌었으면 값을 비운다.
  func statsForDisplay(at date: Date, period: String? = nil) -> MoaStats {
    let stats = period.flatMap { periods?[$0] } ?? self.stats
    let nowKey = MoaDate.key(for: date)
    if todayKey == nowKey { return stats }
    let stale: Bool
    switch stats.period {
    case "week": stale = (weekStart ?? "") != MoaDate.weekStartKey(date)
    case "month": stale = todayKey.prefix(7) != nowKey.prefix(7)
    default: stale = todayKey.prefix(4) != nowKey.prefix(4)
    }
    let newMonthCells: [MoaMonthCell?]? = {
      guard stale, stats.period == "month",
            let range = MoaDate.calendar.range(of: .day, in: .month, for: date) else { return nil }
      let today = MoaDate.calendar.component(.day, from: date)
      let prefix = String(nowKey.prefix(8))
      return range.map { d in
        MoaMonthCell(dateKey: prefix + String(format: "%02d", d), day: d, done: false,
                     isToday: d == today, isFuture: d > today)
      }
    }()

    func fix(_ item: MoaStatsItem) -> MoaStatsItem {
      if stale {
        return MoaStatsItem(
          id: item.id, title: item.title, emoji: item.emoji, color: item.color,
          count: 0, denominator: item.denominator, ratio: 0, isGoalReached: false,
          completedDays: item.completedDays.map { $0.map { _ in false } },
          monthCells: item.monthCells == nil ? nil : newMonthCells,
          yearWeeks: nil
        )
      }
      let cells = item.monthCells?.map { cell -> MoaMonthCell? in
        guard let cell, let key = cell.dateKey else { return cell }
        return MoaMonthCell(dateKey: key, day: cell.day, done: cell.done, isToday: key == nowKey, isFuture: key > nowKey)
      }
      let weeks = item.yearWeeks?.map { week in
        MoaYearWeek(days: week.days.map { day in
          guard let key = day.dateKey else { return day }
          return MoaYearDay(dateKey: key, inYear: day.inYear, done: day.done, isToday: key == nowKey, isFuture: key > nowKey)
        })
      }
      return MoaStatsItem(
        id: item.id, title: item.title, emoji: item.emoji, color: item.color,
        count: item.count, denominator: item.denominator, ratio: item.ratio, isGoalReached: item.isGoalReached,
        completedDays: item.completedDays, monthCells: cells, yearWeeks: weeks
      )
    }

    return MoaStats(
      title: stats.title, period: stats.period, rangeLabel: stale ? nil : stats.rangeLabel, unit: stats.unit,
      ratio: stale ? 0 : stats.ratio,
      completedTotal: stale ? 0 : stats.completedTotal,
      denominatorTotal: stats.denominatorTotal,
      hiddenCount: stats.hiddenCount,
      items: stats.items.map(fix),
      allItems: stats.allItems?.map(fix)
    )
  }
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

  /// 점검용 빌드 표시 — 위젯이 새 코드로 그려졌는지 확인한다.
  static let build = "w7"

  /// 점검용: 달성률 위젯이 마지막으로 그려진 시각을 `widget_debug.json` 의 `render` 에 남긴다.
  static func recordRender(family: String, period: String, dark: Bool) {
    guard let folder = container else { return }
    let url = folder.appendingPathComponent("widget_debug.json")
    var all = ((try? Data(contentsOf: url)).flatMap { try? JSONSerialization.jsonObject(with: $0) } as? [String: Any]) ?? [:]
    all["render"] = ["at": ISO8601DateFormatter().string(from: Date()), "build": build, "family": family, "period": period, "dark": dark]
    if let out = try? JSONSerialization.data(withJSONObject: all) {
      try? out.write(to: url, options: .atomic)
    }
  }

  /// 점검용: 위젯 버튼이 실제로 눌려 실행됐는지 `widget_debug.json` 의 `tap` 에 남긴다.
  static func recordTap(routineId: String, source: String) {
    guard let folder = container else { return }
    let url = folder.appendingPathComponent("widget_debug.json")
    var all = ((try? Data(contentsOf: url)).flatMap { try? JSONSerialization.jsonObject(with: $0) } as? [String: Any]) ?? [:]
    all["tap"] = ["at": ISO8601DateFormatter().string(from: Date()), "id": routineId, "from": source]
    if let out = try? JSONSerialization.data(withJSONObject: all) {
      try? out.write(to: url, options: .atomic)
    }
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
    guard defaults != nil else { return }
    let now = Date()
    let dateKey = MoaDate.key(for: now)
    let weekday = MoaDate.mondayIndex(now)
    let weekStart = MoaDate.weekStartKey(now)

    var root = loadRaw() ?? [:]
    let staleDay = (root["todayKey"] as? String) != dateKey
    let staleWeek = (root["weekStart"] as? String) != weekStart
    var newDone = true
    var changed = false
    var foundInStats = false

    // 하루 목표 횟수 루틴: 누를 때마다 +1, 달성 여부가 바뀔 때만 체크 표시를 바꾼다
    var forced: Bool? = nil
    if var counted = root["counted"] as? [String: Any], var info = counted[routineId] as? [String: Any] {
      let target = (info["target"] as? Int) ?? 1
      let atMost = (info["mode"] as? String) == "atMost"
      let before = (info["day"] as? String) == dateKey ? ((info["today"] as? Int) ?? 0) : 0
      let after = min(99, before + 1)
      info["today"] = after
      info["day"] = dateKey
      counted[routineId] = info
      root["counted"] = counted
      let wasDone = atMost ? before <= target : before >= target
      let nowDone = atMost ? after <= target : after >= target
      if wasDone == nowDone {
        save(raw: root)
        writePending(routineId: routineId, dateKey: dateKey, done: nowDone, now: now)
        return
      }
      forced = nowDone
    }

    if var today = root["today"] as? [String: Any] {
      let names = ["items", "allItems"]
      for name in names {
        if let list = today[name] as? [[String: Any]],
          let item = list.first(where: { ($0["id"] as? String) == routineId })
        {
          let current = staleDay ? false : ((item["isCompletedToday"] as? Bool) ?? false)
          newDone = forced ?? !current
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
      // 오늘 목록에 없는 루틴(달성률 위젯에서 누른 경우)은 달성률 데이터에서 지금 상태를 읽는다.
      if !changed, let current = currentDoneInStats(root, routineId: routineId, dateKey: dateKey, weekday: weekday, staleDay: staleDay, staleWeek: staleWeek) {
        newDone = forced ?? !current
        foundInStats = true
      }
      if changed || foundInStats {
        if var stats = root["stats"] as? [String: Any] {
          stats = updateStats(stats, routineId: routineId, dateKey: dateKey, weekday: weekday, done: newDone, staleWeek: staleWeek)
          root["stats"] = stats
        }
        if var periods = root["periods"] as? [String: Any] {
          for (key, value) in periods {
            guard let dict = value as? [String: Any] else { continue }
            periods[key] = updateStats(dict, routineId: routineId, dateKey: dateKey, weekday: weekday, done: newDone, staleWeek: staleWeek)
          }
          root["periods"] = periods
        }
      }
      root["todayKey"] = dateKey
      root["weekStart"] = weekStart
      save(raw: root)
    }

    writePending(routineId: routineId, dateKey: dateKey, done: newDone, now: now)
  }

  /// 앱이 다음에 열릴 때 합칠 기록 한 건을 남긴다
  private static func writePending(routineId: String, dateKey: String, done: Bool, now: Date) {
    guard let defaults else { return }
    let toggle: [String: Any] = [
      "routineId": routineId,
      "dateKey": dateKey,
      "done": done,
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

  /// 달성률 데이터에서 이 루틴의 오늘 완료 여부를 찾는다 (없으면 nil).
  private static func currentDoneInStats(
    _ root: [String: Any], routineId: String, dateKey: String, weekday: Int, staleDay: Bool, staleWeek: Bool
  ) -> Bool? {
    var sources: [[String: Any]] = []
    if let stats = root["stats"] as? [String: Any] { sources.append(stats) }
    if let periods = root["periods"] as? [String: Any] {
      sources += periods.values.compactMap { $0 as? [String: Any] }
    }
    for stats in sources {
      for name in ["items", "allItems"] {
        guard let list = stats[name] as? [[String: Any]],
              let item = list.first(where: { ($0["id"] as? String) == routineId }) else { continue }
        if let cells = item["monthCells"] as? [Any] {
          for case let cell as [String: Any] in cells where (cell["dateKey"] as? String) == dateKey {
            return (cell["done"] as? Bool) ?? false
          }
        }
        if let weeks = item["yearWeeks"] as? [[String: Any]] {
          for week in weeks {
            for day in (week["days"] as? [[String: Any]]) ?? [] where (day["dateKey"] as? String) == dateKey {
              return (day["done"] as? Bool) ?? false
            }
          }
        }
        if let days = item["completedDays"] as? [Bool] {
          if staleWeek || staleDay { return false }
          if weekday < days.count { return days[weekday] }
        }
      }
    }
    return nil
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
