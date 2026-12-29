import Foundation
import WidgetKit

// MARK: - 앱이 써 둔 위젯 스냅샷 (src/storage/widgetSnapshot.ts 의 v3 중 위젯이 쓰는 부분)

struct MoaSnapshot: Decodable {
  let todayKey: String
  /// 달성률(stats·periods)이 계산된 날. 자정 뒤 위젯에서 체크하면 todayKey 만 오늘로 바뀌므로 따로 둔다.
  /// 앱이 새로 쓴 스냅샷에는 없다 (= todayKey).
  let statsDayKey: String?
  let weekStart: String?
  let themeMode: String?
  let theme: String?
  let accentLight: String?
  let accentDark: String?
  let today: MoaToday
  /// 오늘 전용 파일(widget_today.json)에는 달성률이 없다 — 오늘 위젯만 이 형태로 읽는다.
  let stats: MoaStats?
  /// iOS 전용: 주·월·연 세 기간을 모두 싣는다 — 달성률 위젯마다 기간을 따로 고를 수 있게.
  let periods: [String: MoaStats]?
  /// 하루 목표 횟수가 있는 루틴 — `day` 날짜의 횟수가 `today`
  let counted: [String: MoaCounted]?

  /// '이하' 목표 루틴이 그날 달성인지 (0회도 달성). 다른 루틴은 nil.
  /// 앱을 안 열고 날짜가 바뀌어도 위젯이 바로 채워 그리게 한다.
  func atMostDone(_ id: String, on key: String) -> Bool? {
    guard let info = counted?[id], info.mode == "atMost" else { return nil }
    let count = info.day == key ? (info.today ?? 0) : 0
    return count <= (info.target ?? 1)
  }
}

struct MoaCounted: Decodable {
  let target: Int?
  let mode: String?
  let day: String?
  let today: Int?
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
  /// 쉬는 요일 (0=일 ~ 6=토) — 그날 안 했으면 흐리게, 오늘 진행률에서 뺀다
  let restDays: [Int]?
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
  /// 쉬는 요일 (0=일 ~ 6=토) — 안 한 쉬는 날 칸은 미래 칸처럼 옅게
  let restDays: [Int]?
  /// 루틴을 만든 날 — 이보다 앞 칸(안 한 날)은 미래 칸처럼 옅게
  var startKey: String? = nil
  /// 주간 · 하루 목표 횟수 루틴만: 월~일 누른 횟수 (덜 한 날 부분 채움)
  var dayCounts: [Int]? = nil
}

struct MoaMonthCell: Decodable {
  let dateKey: String?
  let day: Int
  let done: Bool
  let isToday: Bool
  let isFuture: Bool
  /// 하루 목표 횟수 루틴만: 그날 누른 횟수 (덜 한 날은 채운 만큼, '이하'를 넘긴 날은 빨간 테두리)
  var count: Int? = nil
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

// MARK: - 자정 이후 표시

extension MoaSnapshot {
  /// 위젯이 그리는 시각(`date`) 기준의 달성률.
  /// 앱을 열지 않은 채 자정이 지나면 스냅샷은 어제 것이므로,
  /// 오늘 칸·미래 칸을 다시 계산하고 기간(주·월·연)이 바뀌었으면 값을 비운다.
  func statsForDisplay(at date: Date, period: String? = nil) -> MoaStats {
    let stats = period.flatMap { periods?[$0] } ?? self.stats ?? MoaStats(
      title: nil, period: period ?? "week", rangeLabel: nil, unit: nil, ratio: 0,
      completedTotal: nil, denominatorTotal: nil, hiddenCount: nil, items: [], allItems: nil)
    let nowKey = MoaDate.key(for: date)
    let baseKey = statsDayKey ?? todayKey
    if baseKey == nowKey { return stats }
    let stale: Bool
    switch stats.period {
    case "week": stale = MoaDate.weekStartKey(MoaDate.date(fromKey: baseKey) ?? date) != MoaDate.weekStartKey(date)
    case "month": stale = baseKey.prefix(7) != nowKey.prefix(7)
    default: stale = baseKey.prefix(4) != nowKey.prefix(4)
    }
    // 스냅샷 다음 날부터 오늘까지 새로 지나간 날 (같은 기간 안에서만 쓴다)
    let newKeys: [String] = {
      guard !stale, baseKey < nowKey else { return [] }
      var keys: [String] = []
      var cursor = MoaDate.date(fromKey: baseKey) ?? date
      for _ in 0..<366 {
        guard let next = MoaDate.calendar.date(byAdding: .day, value: 1, to: cursor) else { break }
        let key = MoaDate.key(for: next)
        if key > nowKey { break }
        keys.append(key)
        cursor = next
      }
      return keys
    }()
    let passedKeys = stats.period == "week" ? [] : newKeys
    let today = MoaDate.calendar.component(.day, from: date)
    let newMonthCells: [MoaMonthCell?]? = {
      guard stale, stats.period == "month",
            let range = MoaDate.calendar.range(of: .day, in: .month, for: date) else { return nil }
      let prefix = String(nowKey.prefix(8))
      return range.map { d in
        MoaMonthCell(dateKey: prefix + String(format: "%02d", d), day: d, done: false,
                     isToday: d == today, isFuture: d > today)
      }
    }()

    func fix(_ item: MoaStatsItem) -> MoaStatsItem {
      if stale {
        // 새 달·새 해: 앱처럼 기간 전체 날 중 쉬는 날이 아닌 날이 분모
        var denominator = item.denominator
        if stats.period == "month" {
          let prefix = String(nowKey.prefix(8))
          let lastDay = MoaDate.calendar.range(of: .day, in: .month, for: date)?.count ?? today
          denominator = (1...max(1, lastDay)).filter {
            !MoaDate.isRest(item.restDays, key: prefix + String(format: "%02d", $0))
          }.count
        } else if stats.period == "year" {
          let year = MoaDate.calendar.component(.year, from: date)
          var cursor = MoaDate.calendar.date(from: DateComponents(year: year, month: 1, day: 1)) ?? date
          denominator = 0
          for _ in 0..<366 {
            guard MoaDate.calendar.component(.year, from: cursor) == year else { break }
            if !MoaDate.isRest(item.restDays, key: MoaDate.key(for: cursor)) { denominator += 1 }
            guard let next = MoaDate.calendar.date(byAdding: .day, value: 1, to: cursor) else { break }
            cursor = next
          }
        }
        // '이하' 목표 루틴은 새 기간의 지나간 날(오늘 포함)이 모두 달성
        var count = 0
        var days = item.completedDays.map { $0.map { _ in false } }
        var cells = item.monthCells == nil ? nil : newMonthCells
        if stats.period != "year" {
          let weekStart = MoaDate.date(fromKey: MoaDate.weekStartKey(date)) ?? date
          let keys: [String] = stats.period == "month"
            ? (1...max(1, today)).map { String(nowKey.prefix(8)) + String(format: "%02d", $0) }
            : (0..<7).compactMap { MoaDate.calendar.date(byAdding: .day, value: $0, to: weekStart) }
              .map { MoaDate.key(for: $0) }.filter { $0 <= nowKey }
          for key in keys where atMostDone(item.id, on: key) == true {
            count += 1
            if let d = MoaDate.date(fromKey: key) {
              let i = MoaDate.mondayIndex(d)
              if var list = days, i < list.count { list[i] = true; days = list }
            }
            cells = cells?.map { cell -> MoaMonthCell? in
              guard let cell, cell.dateKey == key else { return cell }
              return MoaMonthCell(dateKey: key, day: cell.day, done: true, isToday: cell.isToday, isFuture: cell.isFuture)
            }
          }
        }
        let ratio = denominator > 0 ? min(1, Double(count) / Double(denominator)) : 0
        return MoaStatsItem(
          id: item.id, title: item.title, emoji: item.emoji, color: item.color,
          count: count, denominator: denominator, ratio: ratio, isGoalReached: denominator > 0 && count >= denominator,
          completedDays: days,
          monthCells: cells,
          yearWeeks: nil,
          restDays: item.restDays, startKey: item.startKey
        )
      }
      // '이하' 목표 루틴: 스냅샷 뒤로 지나간 날(오늘 포함)은 횟수로 달성을 정한다
      let filled = Set(newKeys.filter { atMostDone(item.id, on: $0) == true })
      var doneKeys = Set<String>()
      var added = 0
      let cells = item.monthCells?.map { cell -> MoaMonthCell? in
        guard let cell, let key = cell.dateKey else { return cell }
        let done = cell.done || filled.contains(key)
        if done { doneKeys.insert(key) }
        if done && !cell.done { added += 1 }
        return MoaMonthCell(dateKey: key, day: cell.day, done: done, isToday: key == nowKey,
                            isFuture: key > nowKey || (!done && key < (item.startKey ?? "")),
                            count: cell.count)
      }
      let weeks = item.yearWeeks?.map { week in
        MoaYearWeek(days: week.days.map { day in
          guard let key = day.dateKey else { return day }
          let done = day.done || filled.contains(key)
          if done { doneKeys.insert(key) }
          if done && !day.done && item.monthCells == nil { added += 1 }
          return MoaYearDay(dateKey: key, inYear: day.inYear, done: done, isToday: key == nowKey,
                            isFuture: key > nowKey || (!done && key < (item.startKey ?? "")))
        })
      }
      var days = item.completedDays
      if stats.period == "week", var list = days {
        for key in filled {
          guard let d = MoaDate.date(fromKey: key) else { continue }
          let i = MoaDate.mondayIndex(d)
          if i < list.count, !list[i] { list[i] = true; added += 1 }
        }
        days = list
      }
      let count = item.count + added
      // 분모는 이미 기간 전체라 날이 지나도 늘지 않는다. 앱처럼 쉬는 날에 한 날만 더한다.
      let grownDays = passedKeys.filter { doneKeys.contains($0) && MoaDate.isRest(item.restDays, key: $0) }.count
      let denominator = item.denominator + grownDays
      return MoaStatsItem(
        id: item.id, title: item.title, emoji: item.emoji, color: item.color,
        count: count, denominator: denominator,
        ratio: denominator > 0 ? min(1, Double(count) / Double(denominator)) : 0,
        isGoalReached: denominator > 0 && count >= denominator,
        completedDays: days, monthCells: cells, yearWeeks: weeks,
        restDays: item.restDays, startKey: item.startKey, dayCounts: item.dayCounts
      )
    }

    let items = stats.items.map(fix)
    let allItems = stats.allItems?.map(fix)
    let source = allItems ?? items
    // 분모 합: 원래 합에 이번에 늘어난 만큼 더한다 (목록에 안 실린 루틴은 앱을 열 때 맞춰진다)
    let oldList = stats.allItems ?? stats.items
    let grownCount = zip(source, oldList).reduce(0) { $0 + ($1.0.count - $1.1.count) }
    let completedTotal = stale
      ? source.reduce(0) { $0 + $1.count }
      : (stats.completedTotal ?? oldList.reduce(0) { $0 + $1.count }) + grownCount
    let grown = zip(source, oldList).reduce(0) { $0 + ($1.0.denominator - $1.1.denominator) }
    let denominatorTotal = stale
      ? source.reduce(0) { $0 + $1.denominator }
      : (stats.denominatorTotal ?? 0) + grown
    let ratio = denominatorTotal > 0 ? min(1, Double(completedTotal) / Double(denominatorTotal)) : 0

    return MoaStats(
      title: stats.title, period: stats.period, rangeLabel: stale ? nil : stats.rangeLabel, unit: stats.unit,
      ratio: stats.period == "week" && !stale ? stats.ratio : ratio,
      completedTotal: completedTotal,
      denominatorTotal: stats.period == "week" ? stats.denominatorTotal : Optional(denominatorTotal),
      hiddenCount: stats.hiddenCount,
      items: items,
      allItems: allItems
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

  /// `YYYY-MM-DD` 의 요일 (0=일 ~ 6=토, 앱의 restDays 와 같은 값). 못 읽으면 nil
  static func sundayWeekday(ofKey key: String) -> Int? {
    let parts = key.split(separator: "-").compactMap { Int($0) }
    guard parts.count == 3,
      let date = calendar.date(from: DateComponents(year: parts[0], month: parts[1], day: parts[2]))
    else { return nil }
    return calendar.component(.weekday, from: date) - 1
  }

  /// 그날이 쉬는 날인지
  static func isRest(_ restDays: [Int]?, key: String) -> Bool {
    guard let restDays, !restDays.isEmpty, let weekday = sundayWeekday(ofKey: key) else { return false }
    return restDays.contains(weekday)
  }

  static func date(fromKey key: String) -> Date? {
    let parts = key.split(separator: "-").compactMap { Int($0) }
    guard parts.count == 3 else { return nil }
    return calendar.date(from: DateComponents(year: parts[0], month: parts[1], day: parts[2]))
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

  /// 위젯 확장 번들과 본 앱(…/모아.app) 번들을 함께 본다.
  /// 위젯 체크 한 번에도 여러 번 불리므로 프로세스당 한 번만 계산한다 (Info.plist 읽기·컨테이너 조회 줄이기)
  static let groupIdentifier: String = {
    let appBundleURL = Bundle.main.bundleURL
      .deletingLastPathComponent()  // PlugIns
      .deletingLastPathComponent()  // 모아.app
    let bundles = [Bundle.main, Bundle(url: appBundleURL)].compactMap { $0 }
    return resolveGroup(bundles: bundles, fallback: fallbackGroup)
  }()

  /// 이 번들들이 실제로 쓸 수 있는 App Group 을 고른다.
  /// 후보: Info.plist `ALTAppGroups`(AltStore) → 서명 프로필(embedded.mobileprovision)의 그룹
  /// (SideStore 는 `원래 그룹.팀ID` 로 등록하고 Info.plist 는 안 바꾼다) → 원래 그룹.
  /// 그중 컨테이너가 열리는 첫 그룹을 쓴다.
  static func resolveGroup(bundles: [Bundle], fallback: String) -> String {
    var candidates: [String] = []
    for bundle in bundles {
      if let groups = bundle.object(forInfoDictionaryKey: "ALTAppGroups") as? [String] {
        candidates += groups
      }
    }
    for bundle in bundles {
      candidates += profileGroups(bundleURL: bundle.bundleURL)
    }
    candidates.append(fallback)
    var seen = Set<String>()
    let unique = candidates.filter { seen.insert($0).inserted }
    let ordered = unique.filter { $0.contains("dailyroutine") } + unique.filter { !$0.contains("dailyroutine") }
    for group in ordered
    where FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group) != nil {
      return group
    }
    return ordered.first ?? fallback
  }

  /// 번들 안 embedded.mobileprovision 에 적힌 App Group 목록 (없거나 못 읽으면 빈 배열)
  static func profileGroups(bundleURL: URL) -> [String] {
    let url = bundleURL.appendingPathComponent("embedded.mobileprovision")
    guard let data = try? Data(contentsOf: url),
      let start = data.range(of: Data("<?xml".utf8)),
      let end = data.range(of: Data("</plist>".utf8), in: start.lowerBound..<data.endIndex)
    else { return [] }
    let plistData = data.subdata(in: start.lowerBound..<end.upperBound)
    guard
      let plist = try? PropertyListSerialization.propertyList(from: plistData, format: nil)
        as? [String: Any],
      let entitlements = plist["Entitlements"] as? [String: Any],
      let groups = entitlements["com.apple.security.application-groups"] as? [String]
    else { return [] }
    return groups
  }

  static let defaults: UserDefaults? = {
    guard container != nil else { return nil }
    return UserDefaults(suiteName: groupIdentifier)
  }()

  /// 스냅샷·체크는 App Group 폴더의 파일로 주고받는다 (UserDefaults 는 프로세스 사이에서 늦게 보일 때가 있다).
  static let container: URL? =
    FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: groupIdentifier)

  static var snapshotURL: URL? { container?.appendingPathComponent("widget_snapshot.json") }

  /// 오늘 위젯 전용 작은 파일 — 전체 스냅샷에서 오늘 표시에 필요한 키만 떼어 둔 것.
  /// 오늘 위젯이 연간 잔디까지 든 전체 스냅샷을 매번 읽지 않게 한다.
  static var todayURL: URL? { container?.appendingPathComponent("widget_today.json") }

  /// 전체 스냅샷에서 오늘 파일에 들어갈 키만 뽑는다.
  static func extractToday(from root: [String: Any]) -> [String: Any] {
    var today: [String: Any] = [:]
    for key in ["todayKey", "statsDayKey", "weekStart", "themeMode", "theme", "accentLight", "accentDark", "today", "counted"] {
      if let value = root[key] { today[key] = value }
    }
    return today
  }

  /// 스냅샷을 못 읽었으면(잠긴 직후 등) 자정까지 빈 화면으로 두지 않고 15분 뒤 다시 읽는다.
  static func retryPolicy(_ snapshot: MoaSnapshot?, now: Date) -> TimelineReloadPolicy {
    snapshot == nil ? .after(now.addingTimeInterval(15 * 60)) : .atEnd
  }

  /// 폴더 만들기는 프로세스당 한 번만 — 앱이 기록을 합치며 폴더를 지워도 쓰기 직전에 다시 만든다 (writePending)
  static let pendingFolder: URL? = {
    guard let url = container?.appendingPathComponent("widget_pending", isDirectory: true) else { return nil }
    try? FileManager.default.createDirectory(
      at: url, withIntermediateDirectories: true,
      attributes: [.protectionKey: FileProtectionType.completeUntilFirstUserAuthentication])
    return url
  }()

  private static func loadData() -> Data? {
    if let url = snapshotURL, let data = try? Data(contentsOf: url) { return data }
    // 예전 앱이 UserDefaults 에 써 둔 스냅샷
    return defaults?.string(forKey: snapshotKey)?.data(using: .utf8)
  }

  static func load() -> MoaSnapshot? {
    guard let data = loadData() else { return nil }
    // 위젯에서 누른 체크가 아직 앱에 합쳐지기 전이면, 달성률 위젯의 오늘 칸이 어긋나지 않게
    // 스냅샷 위에 체크 기록(pending)을 덧씌워 읽는다. 실제 반영은 앱이 다음에 열릴 때
    // 기록을 합쳐 새 스냅샷을 쓰면서 끝나고, 그때 기록은 비워진다.
    if let raw = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] {
      var root = raw
      if applyPending(to: &root),
        let patched = try? JSONSerialization.data(withJSONObject: root),
        let snapshot = try? JSONDecoder().decode(MoaSnapshot.self, from: patched)
      {
        return snapshot
      }
    }
    return try? JSONDecoder().decode(MoaSnapshot.self, from: data)
  }

  /// 위젯에서 누른 체크 한 건 — 앱이 합칠 기록이자, 달성률 표시를 덧씌울 재료.
  struct PendingToggle {
    let routineId: String
    let dateKey: String
    let done: Bool
    let at: Int
    /// 빠른 경로(오늘 파일만 고침)로 남긴 기록이면 true — 전체 스냅샷에는 아직 반영 안 됨.
    /// 예전 방식·이전 버전이 남긴 기록은 스냅샷에 이미 횟수가 반영돼 있어 false 다.
    let fast: Bool
  }

  private static func parsePending(_ data: Data) -> PendingToggle? {
    guard let dict = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any],
      let routineId = dict["routineId"] as? String,
      let dateKey = dict["dateKey"] as? String,
      let done = dict["done"] as? Bool
    else { return nil }
    return PendingToggle(
      routineId: routineId, dateKey: dateKey, done: done, at: (dict["at"] as? Int) ?? 0,
      fast: (dict["fast"] as? Bool) ?? false)
  }

  /// 아직 앱이 합치지 않은 위젯 체크를 누른 순서대로 읽는다 (파일 + 예전 UserDefaults 키).
  static func pendingToggles() -> [PendingToggle] {
    var items: [PendingToggle] = []
    if let folder = pendingFolder,
      let files = try? FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil)
    {
      for file in files where file.pathExtension == "json" {
        if let data = try? Data(contentsOf: file), let toggle = parsePending(data) {
          items.append(toggle)
        }
      }
    }
    if let defaults {
      for (key, value) in defaults.dictionaryRepresentation() where key.hasPrefix(pendingPrefix) {
        if let raw = value as? String, let data = raw.data(using: .utf8),
          let toggle = parsePending(data)
        {
          items.append(toggle)
        }
      }
    }
    return items.sorted { $0.at < $1.at }
  }

  /// 위젯 체크 기록을 스냅샷(원본 딕셔너리)의 달성률·횟수 정보에 덧씌운다. 바뀐 게 있으면 true.
  /// - 횟수 루틴: 가장 최근 날짜의 기록 건수만큼 counted.today 를 올린다 (앱이 합칠 때와 같은 값).
  /// - 달성 칸: (루틴, 날짜)별 마지막 기록의 done 으로 맞춘다 — 토글을 여러 번 눌러도 마지막 상태만 남는다.
  /// - 주간 칸은 기록 날짜가 스냅샷의 주와 다르면 건드리지 않는다 (statsForDisplay 가 새 주로 다시 맞춘다).
  private static func applyPending(to root: inout [String: Any]) -> Bool {
    let records = pendingToggles()
    guard !records.isEmpty else { return false }
    var changed = false

    // 횟수 루틴: 날짜별 탭 수만큼 counted 를 앞당긴다.
    // 예전 방식 기록은 스냅샷에 이미 +1 이 들어가 있으므로 빠른 경로 기록만 센다 (이중 집계 방지).
    if var counted = root["counted"] as? [String: Any] {
      var taps: [String: [String: Int]] = [:]
      for record in records where record.fast && counted[record.routineId] != nil {
        taps[record.routineId, default: [:]][record.dateKey, default: 0] += 1
      }
      for (routineId, byDate) in taps {
        guard var info = counted[routineId] as? [String: Any], let latest = byDate.keys.max()
        else { continue }
        let base = (info["day"] as? String) == latest ? ((info["today"] as? Int) ?? 0) : 0
        let total = min(99, base + (byDate[latest] ?? 0))
        if (info["day"] as? String) != latest || ((info["today"] as? Int) ?? 0) != total {
          info["day"] = latest
          info["today"] = total
          counted[routineId] = info
          changed = true
        }
      }
      root["counted"] = counted
    }

    // (루틴, 날짜)별 마지막 기록만 달성 칸에 반영한다
    var lastDone: [String: Bool] = [:]
    for record in records { lastDone["\(record.dateKey)#\(record.routineId)"] = record.done }
    let snapshotWeek = root["weekStart"] as? String
    for (compound, done) in lastDone {
      let parts = compound.split(separator: "#", maxSplits: 1)
      guard parts.count == 2, let date = MoaDate.date(fromKey: String(parts[0])) else { continue }
      let dateKey = String(parts[0])
      let routineId = String(parts[1])
      let weekday = MoaDate.mondayIndex(date)
      let staleWeek = snapshotWeek != nil && MoaDate.weekStartKey(date) != snapshotWeek
      if let stats = root["stats"] as? [String: Any] {
        root["stats"] = updateStats(
          stats, routineId: routineId, dateKey: dateKey, weekday: weekday, done: done,
          staleWeek: staleWeek)
        changed = true
      }
      if var periods = root["periods"] as? [String: Any] {
        for (key, value) in periods {
          guard let dict = value as? [String: Any] else { continue }
          periods[key] = updateStats(
            dict, routineId: routineId, dateKey: dateKey, weekday: weekday, done: done,
            staleWeek: staleWeek)
        }
        root["periods"] = periods
        changed = true
      }
    }
    return changed
  }

  /// 오늘 위젯 전용 로드 — 작은 파일만 읽는다. 파일이 없거나 깨졌으면 전체 스냅샷으로 폴백한다.
  static func loadToday() -> MoaSnapshot? {
    if let url = todayURL, let data = try? Data(contentsOf: url),
      let snapshot = try? JSONDecoder().decode(MoaSnapshot.self, from: data)
    {
      return snapshot
    }
    return load()
  }

  /// 고친 전체 스냅샷에서 오늘 파일을 다시 떼어 저장한다 (앱이 다음에 열 때와 같은 내용).
  private static func saveToday(from root: [String: Any]) {
    guard let url = todayURL else { return }
    let today = extractToday(from: root)
    guard today["today"] != nil, let data = try? JSONSerialization.data(withJSONObject: today) else { return }
    try? data.write(to: url, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
  }

  private static func loadRaw() -> [String: Any]? {
    guard let data = loadData() else { return nil }
    return (try? JSONSerialization.jsonObject(with: data)) as? [String: Any]
  }

  private static func save(raw: [String: Any]) {
    guard let data = try? JSONSerialization.data(withJSONObject: raw), let url = snapshotURL else { return }
    try? data.write(to: url, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
  }

  /// 위젯에서 체크를 누르면: 오늘 전용 파일만 고치는 빠른 길을 먼저 쓰고,
  /// 안 되면 전체 스냅샷을 고치는 예전 방식으로 폴백한다. 어느 쪽이든 앱이 합칠 기록을 한 건 남긴다.
  static func toggle(routineId: String) {
    guard defaults != nil else { return }
    withToggleLock {
      if toggleToday(routineId: routineId) { return }
      toggleLegacy(routineId: routineId)
    }
  }

  private static let toggleLock = NSLock()

  /// 실시간 현황(워치·잠금화면) 탭 한 번이 체크를 두 번 돌리는 걸 막는다.
  /// 워치에서는 겹친 버튼(카드 전체 + 체크 원)이 함께 눌리거나 앱·위젯 확장이 같은 탭을 각각 처리해
  /// 횟수 루틴이 한 번에 2회 오르던 문제 — 같은 루틴이 0.7초 안에 다시 오면 같은 탭으로 보고 버린다.
  static func acceptActivityTap(routineId: String, now: Date = Date()) -> Bool {
    var accepted = true
    withToggleLock {
      guard let url = container?.appendingPathComponent("live_last_tap.json") else { return }
      let nowMs = now.timeIntervalSince1970 * 1000
      if let data = try? Data(contentsOf: url),
        let last = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any],
        last["routineId"] as? String == routineId,
        let at = last["at"] as? Double,
        nowMs - at >= 0, nowMs - at < 700
      {
        accepted = false
        return
      }
      let record: [String: Any] = ["routineId": routineId, "at": nowMs]
      if let data = try? JSONSerialization.data(withJSONObject: record) {
        try? data.write(to: url, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
      }
    }
    return accepted
  }

  /// 여러 항목을 연달아 누르면 체크가 동시에 돌면서 같은 파일을 읽고 써서 앞의 체크를 덮어쓴다.
  /// 한 번에 하나씩만 돌게 막는다 — 같은 프로세스 안은 NSLock, 앱(실시간 현황)·위젯 확장 사이는 파일 잠금(flock).
  private static func withToggleLock(_ body: () -> Void) {
    toggleLock.lock()
    defer { toggleLock.unlock() }
    var fd: Int32 = -1
    if let url = container?.appendingPathComponent("widget_toggle.lock") {
      fd = open(url.path, O_CREAT | O_RDWR, 0o644)
      if fd >= 0 { flock(fd, LOCK_EX) }
    }
    defer {
      if fd >= 0 {
        flock(fd, LOCK_UN)
        close(fd)
      }
    }
    body()
  }

  /// 오늘 전용 파일(widget_today.json)만으로 체크를 반영한다. 처리했으면 true.
  /// 달성률(주·월·연)은 여기서 건드리지 않는다 — 달성률 위젯이 읽을 때 체크 기록을
  /// 스냅샷 위에 덧씌우고(applyPending), 앱이 다음에 열리면 기록을 합쳐 새 스냅샷을 쓴다.
  /// 오늘 파일이 없거나 깨졌거나, 오늘 목록에 없는 루틴이면 false 를 돌려 폴백시킨다.
  private static func toggleToday(routineId: String) -> Bool {
    guard let url = todayURL,
      let data = try? Data(contentsOf: url),
      var root = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any],
      root["today"] != nil
    else { return false }

    let now = Date()
    let dateKey = MoaDate.key(for: now)
    let weekday = MoaDate.mondayIndex(now)
    let weekStart = MoaDate.weekStartKey(now)
    let staleDay = (root["todayKey"] as? String) != dateKey
    let staleWeek = (root["weekStart"] as? String) != weekStart

    func saveTodayFile() -> Bool {
      guard let out = try? JSONSerialization.data(withJSONObject: root) else { return false }
      do {
        try out.write(to: url, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
        return true
      } catch { return false }
    }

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
      if wasDone == nowDone && !staleDay && !staleWeek {
        // 달성 여부가 그대로면 오늘 목록은 건드릴 게 없다 — 횟수와 체크 기록만 남긴다.
        // (날짜·주가 바뀐 뒤 처음 누른 거라면 아래로 내려가 오늘 목록을 새 날로 맞춘다)
        guard saveTodayFile() else { return false }
        writePending(routineId: routineId, dateKey: dateKey, done: nowDone, now: now, fast: true)
        return true
      }
      forced = nowDone
    }

    // 날짜가 바뀐 뒤 처음 누르면: '이하' 목표 루틴은 오늘도 달성(0회)으로 시작한다
    let atMostToday: Set<String> = {
      guard staleDay, let counted = root["counted"] as? [String: [String: Any]] else { return [] }
      return Set(counted.compactMap { (id, info) -> String? in
        guard (info["mode"] as? String) == "atMost", id != routineId else { return nil }
        let count = (info["day"] as? String) == dateKey ? ((info["today"] as? Int) ?? 0) : 0
        return count <= ((info["target"] as? Int) ?? 1) ? id : nil
      })
    }()

    guard var today = root["today"] as? [String: Any] else { return false }
    let names = ["items", "allItems"]
    var found = false
    var newDone = true
    var prevDone = false
    for name in names {
      if let list = today[name] as? [[String: Any]],
        let item = list.first(where: { ($0["id"] as? String) == routineId })
      {
        let current = staleDay ? false : ((item["isCompletedToday"] as? Bool) ?? false)
        prevDone = current
        newDone = forced ?? !current
        found = true
        break
      }
    }
    // 오늘 목록에 없는 루틴은 달성률 데이터에서 현재 상태를 읽어야 해서 전체 스냅샷 방식으로 넘긴다.
    // (아직 아무것도 저장하지 않았으므로 폴백이 처음부터 다시 처리한다)
    guard found else { return false }

    for name in names {
      guard var list = today[name] as? [[String: Any]] else { continue }
      for index in list.indices {
        if staleDay {
          let id = (list[index]["id"] as? String) ?? ""
          list[index]["isCompletedToday"] = atMostToday.contains(id)
        }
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

    let base = staleDay ? atMostToday.count : ((today["completedToday"] as? Int) ?? 0)
    // 새 날이면 base 에 이 루틴이 빠져 있다. 같은 날이면 상태가 바뀐 만큼만 더하고 뺀다.
    let delta = staleDay ? (newDone ? 1 : 0) : (newDone == prevDone ? 0 : (newDone ? 1 : -1))
    today["completedToday"] = max(0, base + delta)
    root["today"] = today
    if staleDay, root["statsDayKey"] == nil, let old = root["todayKey"] as? String {
      root["statsDayKey"] = old
    }
    root["todayKey"] = dateKey
    root["weekStart"] = weekStart
    guard saveTodayFile() else { return false }
    writePending(routineId: routineId, dateKey: dateKey, done: newDone, now: now, fast: true)
    return true
  }

  /// 예전 방식: 전체 스냅샷을 읽어 오늘·달성률을 함께 고친다.
  /// 오늘 파일이 없거나 깨졌을 때, 오늘 목록에 없는 루틴을 눌렀을 때만 쓴다.
  private static func toggleLegacy(routineId: String) {
    guard defaults != nil else { return }
    let now = Date()
    let dateKey = MoaDate.key(for: now)
    let weekday = MoaDate.mondayIndex(now)
    let weekStart = MoaDate.weekStartKey(now)

    var root = loadRaw() ?? [:]
    let staleDay = (root["todayKey"] as? String) != dateKey
    // 달성률은 앱이 계산한 날을 기억해 둔다 — 위젯이 그 날부터 오늘까지 칸·분모를 다시 맞춘다
    if root["statsDayKey"] == nil, let old = root["todayKey"] as? String { root["statsDayKey"] = old }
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
      if wasDone == nowDone && !staleDay && !staleWeek {
        save(raw: root)
        saveToday(from: root)
        writePending(routineId: routineId, dateKey: dateKey, done: nowDone, now: now)
        return
      }
      forced = nowDone
    }

    // 날짜가 바뀐 뒤 처음 누르면: '이하' 목표 루틴은 오늘도 달성(0회)으로 시작한다
    let atMostToday: Set<String> = {
      guard staleDay, let counted = root["counted"] as? [String: [String: Any]] else { return [] }
      return Set(counted.compactMap { (id, info) -> String? in
        guard (info["mode"] as? String) == "atMost", id != routineId else { return nil }
        let count = (info["day"] as? String) == dateKey ? ((info["today"] as? Int) ?? 0) : 0
        return count <= ((info["target"] as? Int) ?? 1) ? id : nil
      })
    }()

    var prevDone = false
    if var today = root["today"] as? [String: Any] {
      let names = ["items", "allItems"]
      for name in names {
        if let list = today[name] as? [[String: Any]],
          let item = list.first(where: { ($0["id"] as? String) == routineId })
        {
          let current = staleDay ? false : ((item["isCompletedToday"] as? Bool) ?? false)
          prevDone = current
          newDone = forced ?? !current
          changed = true
          break
        }
      }

      for name in names {
        guard var list = today[name] as? [[String: Any]] else { continue }
        for index in list.indices {
          if staleDay {
            let id = (list[index]["id"] as? String) ?? ""
            list[index]["isCompletedToday"] = atMostToday.contains(id)
          }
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
      let base = staleDay ? atMostToday.count : ((today["completedToday"] as? Int) ?? 0)
      if changed {
        // 새 날이면 base 에 이 루틴이 빠져 있다. 같은 날이면 상태가 바뀐 만큼만 더하고 뺀다.
        let delta = staleDay ? (newDone ? 1 : 0) : (newDone == prevDone ? 0 : (newDone ? 1 : -1))
        today["completedToday"] = max(0, base + delta)
      } else { today["completedToday"] = base }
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
      saveToday(from: root)
    }

    writePending(routineId: routineId, dateKey: dateKey, done: newDone, now: now)
  }

  /// 앱이 다음에 열릴 때 합칠 기록 한 건을 남긴다
  private static func writePending(
    routineId: String, dateKey: String, done: Bool, now: Date, fast: Bool = false
  ) {
    guard let defaults else { return }
    var toggle: [String: Any] = [
      "routineId": routineId,
      "dateKey": dateKey,
      "done": done,
      "at": Int(now.timeIntervalSince1970 * 1000),
    ]
    if fast { toggle["fast"] = true }
    if let data = try? JSONSerialization.data(withJSONObject: toggle) {
      if let folder = pendingFolder {
        let file = folder.appendingPathComponent(UUID().uuidString + ".json")
        let options: Data.WritingOptions = [.atomic, .completeFileProtectionUntilFirstUserAuthentication]
        if (try? data.write(to: file, options: options)) == nil {
          // 폴더가 지워졌으면 다시 만들고 한 번 더 쓴다
          try? FileManager.default.createDirectory(
            at: folder, withIntermediateDirectories: true,
            attributes: [.protectionKey: FileProtectionType.completeUntilFirstUserAuthentication])
          try? data.write(to: file, options: options)
        }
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
