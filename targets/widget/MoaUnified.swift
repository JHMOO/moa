import AppIntents
import SwiftUI
import WidgetKit

// MARK: - 통일 디자인 (src/components/UnifiedWidgetPreview.tsx 와 같은 규격)
//
// 한 줄 헤더(제목·기간·n/m·%) + 3.5pt 바, 아래는 타일 격자(소 1열, 그 밖 3열).
// 타일: 이모지·이름 / 기간 시각화 / 횟수 루틴은 '오늘 n/m 이상|이하'.
// 오늘의 루틴은 완료하면 이모지 자리에 체크, 이름에 취소선.

enum MoaKind: String {
  case today, week, month, year
}

/// 위젯 추가 목록에 보일 크기. 초대형(세로)은 iOS 27 아이폰부터.
func moaFamilies() -> [WidgetFamily] {
  var families: [WidgetFamily] = [.systemSmall, .systemMedium, .systemLarge]
  if #available(iOS 27.0, *) {
    families.append(.systemExtraLargePortrait)
  }
  return families
}

enum MoaUnifiedMetrics {
  static func padding(_ family: WidgetFamily) -> CGFloat {
    family == .systemSmall || family == .systemMedium ? 12 : 15
  }

  static func title(_ family: WidgetFamily) -> CGFloat {
    switch family {
    case .systemSmall: return 12
    case .systemMedium: return 14
    default: return 15
    }
  }

  static func tile(_ kind: MoaKind, _ family: WidgetFamily) -> CGFloat {
    let shrink = (kind == .week || kind == .month) && (family == .systemSmall || family == .systemMedium)
    switch kind {
    case .today: return 27
    case .year: return 31
    default: return 47 - (shrink ? 4 : 0)
    }
  }

  static func gap(_ kind: MoaKind) -> CGFloat { kind == .today ? 4 : 5 }

  static func isXL(_ family: WidgetFamily) -> Bool {
    family != .systemSmall && family != .systemMedium && family != .systemLarge
  }
}

struct MoaTile: Identifiable {
  let id: String
  let title: String
  let emoji: String
  let color: String
  let done: Bool
  let resting: Bool
  /// 하루 목표 횟수 루틴만
  let daily: MoaCounted?
  let todayCount: Int
  let stats: MoaStatsItem?
}

struct UnifiedWidgetView: View {
  let entry: MoaEntry
  let kind: MoaKind
  @Environment(\.widgetFamily) private var family
  @Environment(\.colorScheme) private var scheme

  private static let dateFormatter: DateFormatter = {
    let formatter = DateFormatter()
    formatter.locale = Locale(identifier: "ko_KR")
    formatter.dateFormat = "M월 d일 E"
    return formatter
  }()

  var body: some View {
    let palette = MoaPalette(snapshot: entry.snapshot, scheme: scheme)
    content(palette: palette)
      .containerBackground(palette.background, for: .widget)
  }

  private struct Model {
    var title = ""
    var range = ""
    var done = 0
    var denominator = 0
    var ratio = 0.0
    var tiles: [MoaTile] = []
    var total = 0
  }

  private func dailyInfo(_ snapshot: MoaSnapshot, _ id: String, nowKey: String) -> (MoaCounted?, Int) {
    guard let info = snapshot.counted?[id], (info.target ?? 0) >= 1 else { return (nil, 0) }
    return (info, info.day == nowKey ? (info.today ?? 0) : 0)
  }

  private func buildModel(_ snapshot: MoaSnapshot) -> Model {
    var model = Model()
    let nowKey = MoaDate.key(for: entry.date)
    if kind == .today {
      let stale = snapshot.todayKey != nowKey
      let all = snapshot.today.list
      let isDoneNow: (MoaItem) -> Bool = { item in
        stale ? (snapshot.atMostDone(item.id, on: nowKey) ?? false) : item.isCompletedToday
      }
      let isResting: (MoaItem) -> Bool = { item in
        !isDoneNow(item) && MoaDate.isRest(item.restDays, key: nowKey)
      }
      let total = max(snapshot.today.totalCount ?? all.count, all.count)
      let done = stale
        ? all.filter(isDoneNow).count
        : (snapshot.today.completedToday ?? all.filter(\.isCompletedToday).count)
      let progressTotal = max(done, total - all.filter(isResting).count)
      model.title = "오늘의 루틴"
      model.range = Self.dateFormatter.string(from: entry.date)
      model.done = done
      model.denominator = progressTotal
      model.ratio = progressTotal > 0 ? Double(done) / Double(progressTotal) : 0
      model.total = total
      model.tiles = all.map { item in
        let (daily, count) = dailyInfo(snapshot, item.id, nowKey: nowKey)
        return MoaTile(id: item.id, title: item.title, emoji: item.emoji, color: item.color,
                       done: isDoneNow(item), resting: isResting(item), daily: daily,
                       todayCount: count, stats: nil)
      }
    } else {
      let stats = snapshot.statsForDisplay(at: entry.date, period: kind.rawValue)
      let titles = ["week": "이번 주 달성", "month": "이번 달 달성", "year": "올해 달성"]
      model.title = stats.title ?? titles[stats.period] ?? "달성률"
      model.range = StatsWidgetView.shortRange(stats.rangeLabel ?? "")
      model.done = stats.completedTotal ?? stats.list.reduce(0) { $0 + $1.count }
      model.denominator = stats.denominatorTotal ?? stats.list.reduce(0) { $0 + $1.denominator }
      model.ratio = stats.ratio
      model.total = max(stats.items.count + (stats.hiddenCount ?? 0), stats.list.count)
      model.tiles = stats.list.map { item in
        let (daily, count) = dailyInfo(snapshot, item.id, nowKey: nowKey)
        return MoaTile(id: item.id, title: item.title, emoji: item.emoji, color: item.color,
                       done: false, resting: false, daily: daily, todayCount: count, stats: item)
      }
    }
    return model
  }

  @ViewBuilder
  private func content(palette: MoaPalette) -> some View {
    if let snapshot = entry.snapshot {
      let model = buildModel(snapshot)
      let pad = MoaUnifiedMetrics.padding(family)
      let titleSize = MoaUnifiedMetrics.title(family)
      let small = family == .systemSmall
      let percent = Int((model.ratio * 100).rounded())

      VStack(alignment: .leading, spacing: 0) {
        HStack(alignment: .firstTextBaseline, spacing: 6) {
          Text(model.title)
            .font(.system(size: titleSize, weight: .bold))
            .tracking(-0.4)
            .foregroundStyle(palette.label)
            .lineLimit(1)
            .layoutPriority(1)
          if !small {
            Text(model.range)
              .font(.system(size: 10))
              .foregroundStyle(palette.secondary)
              .lineLimit(1)
          }
          Spacer(minLength: 0)
          if !small {
            Text("\(model.done)/\(model.denominator)")
              .font(.system(size: 10.5, weight: .bold).monospacedDigit())
              .contentTransition(.numericText())
              .foregroundStyle(palette.secondary)
              .lineLimit(1)
          }
          Text("\(percent)%")
            .font(.system(size: titleSize, weight: .bold).monospacedDigit())
            .contentTransition(.numericText())
            .foregroundStyle(palette.label)
            .lineLimit(1)
            .layoutPriority(1)
        }
        MoaProgressBar(ratio: model.ratio, color: palette.accent, track: palette.barTrack, height: 3.5)
          .padding(.top, 3)
          .padding(.bottom, 6)

        if model.tiles.isEmpty {
          Text("표시할 루틴이 없어요.")
            .font(.system(size: 12, weight: .medium))
            .foregroundStyle(palette.secondary)
          Spacer(minLength: 0)
        } else {
          GeometryReader { proxy in
            grid(model: model, size: proxy.size, palette: palette)
          }
        }
      }
      .padding(.horizontal, pad)
      .padding(.top, pad - 3)
      .padding(.bottom, pad)
      .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    } else {
      MoaMessage(text: kind == .today ? "앱을 한 번 열면 오늘 루틴이 나타나요." : "앱을 한 번 열면 달성률이 나타나요.",
                 palette: palette)
    }
  }

  @ViewBuilder
  private func grid(model: Model, size: CGSize, palette: MoaPalette) -> some View {
    let columns = family == .systemSmall ? 1 : 3
    let tile = MoaUnifiedMetrics.tile(kind, family)
    let gap = MoaUnifiedMetrics.gap(kind)
    let footer: CGFloat = 11
    let height = size.height
    let fit = { (h: CGFloat) in max(1, Int((h + gap) / (tile + gap))) }
    let overflow = model.tiles.count > fit(height) * columns
    let rows = overflow ? fit(height - footer) : fit(height)
    let shown = Array(model.tiles.prefix(rows * columns))
    let used = max(1, min(rows, (shown.count + columns - 1) / columns))
    let avail = height - (overflow ? footer : 0)
    let rawPitch = avail / CGFloat(used)
    let pitch = MoaUnifiedMetrics.isXL(family) ? min(rawPitch, tile + 17) : rawPitch
    let columnWidth = (size.width - 8 * CGFloat(columns - 1)) / CGFloat(columns)
    let hidden = max(model.total, model.tiles.count) - shown.count
    let todayIndex = MoaDate.mondayIndex(entry.date)
    let weekStart = MoaDate.date(fromKey: MoaDate.weekStartKey(entry.date)) ?? entry.date

    VStack(alignment: .leading, spacing: 0) {
      ForEach(Array(chunked(shown, columns).enumerated()), id: \.offset) { _, row in
        HStack(alignment: .top, spacing: 8) {
          ForEach(row) { item in
            Button(intent: ToggleRoutineIntent(
              routineId: item.id, source: kind == .today ? "today" : "stats-\(kind.rawValue)")
            ) {
              UnifiedTile(tile: item, kind: kind, width: columnWidth, palette: palette,
                          todayIndex: todayIndex, weekStart: weekStart)
                .frame(width: columnWidth, alignment: .topLeading)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
          }
        }
        .frame(height: pitch, alignment: .top)
      }
      Spacer(minLength: 0)
      if hidden > 0 {
        Text("+\(hidden)개 더 있어요")
          .font(.system(size: 9, weight: .semibold))
          .foregroundStyle(palette.secondary)
          .lineLimit(1)
          .padding(.leading, 3)
      }
    }
    .frame(width: size.width, height: size.height, alignment: .topLeading)
  }
}

struct UnifiedTile: View {
  let tile: MoaTile
  let kind: MoaKind
  let width: CGFloat
  let palette: MoaPalette
  let todayIndex: Int
  let weekStart: Date

  var body: some View {
    let color = Color(hex: tile.color)
    let checked = kind == .today && tile.done
    VStack(alignment: .leading, spacing: 0) {
      HStack(spacing: 0) {
        if checked {
          ZStack {
            Circle().fill(color)
            Image(systemName: "checkmark")
              .font(.system(size: 7.5, weight: .heavy))
              .foregroundStyle(.white)
          }
          .frame(width: 15, height: 15)
          .invalidatableContent()
          .padding(.leading, 2)
          .frame(width: 22, alignment: .leading)
        } else {
          Text(tile.emoji)
            .font(MoaEmoji.font(size: 13))
            .padding(.leading, 3)
            .frame(width: 22, alignment: .leading)
        }
        Text(tile.title)
          .font(.system(size: 12, weight: .bold))
          .tracking(-0.2)
          .strikethrough(checked, color: palette.secondary)
          .foregroundStyle(checked ? palette.secondary : palette.label)
          .lineLimit(1)
      }
      .frame(height: 15)

      if kind == .today {
        if let daily = tile.daily {
          UnifiedDailyLine(today: tile.todayCount, daily: daily, color: color, palette: palette)
            .padding(.leading, 22)
            .padding(.top, 1)
        }
      } else {
        visual(color: color)
          .padding(.leading, 3)
          .padding(.top, 3)
        if kind != .year, let daily = tile.daily {
          UnifiedDailyLine(today: tile.todayCount, daily: daily, color: color, palette: palette)
            .padding(.leading, 1)
            .padding(.top, 3)
        }
      }
    }
    .padding(.top, 2)
    .opacity(tile.resting ? 0.45 : 1)
  }

  @ViewBuilder
  private func visual(color: Color) -> some View {
    if kind == .week, let item = tile.stats, let days = item.completedDays {
      UnifiedWeekStrip(days: days, counts: item.dayCounts, color: color, daily: tile.daily,
                       todayCount: tile.todayCount, todayIndex: todayIndex, weekStart: weekStart,
                       restDays: item.restDays, startKey: item.startKey,
                       side: min(11, (width - 8 - 12) / 7), palette: palette)
    } else if kind == .month, let item = tile.stats, let cells = item.monthCells {
      MonthTiles(cells: cells.compactMap { $0 }, color: color, columns: 16, rows: 2,
                 cell: min(6, (width - 8 - 15) / 16), restDays: item.restDays, palette: palette,
                 daily: tile.daily, todayCount: tile.todayCount)
    } else if kind == .year, let item = tile.stats, let weeks = item.yearWeeks {
      UnifiedYearBars(weeks: weeks, color: color, restDays: item.restDays,
                      bar: min(6, (width - 8 - 11 * 1.5) / 12), palette: palette)
    }
  }
}

/// '오늘 5/8 이상' · '오늘 2/1 이하' — 초과면 '이하'만 빨강
struct UnifiedDailyLine: View {
  let today: Int
  let daily: MoaCounted
  let color: Color
  let palette: MoaPalette

  var body: some View {
    let target = daily.target ?? 1
    let atMost = daily.mode == "atMost"
    let over = atMost && today > target
    let number = atMost ? (over ? palette.danger : color) : (today >= target ? color : palette.label)
    (Text("오늘 ").foregroundStyle(palette.secondary)
      + Text("\(today)/\(target)").bold().foregroundStyle(number)
      + Text(atMost ? " 이하" : " 이상")
        .fontWeight(over ? .semibold : .regular)
        .foregroundStyle(over ? palette.danger : palette.secondary))
      .font(.system(size: 9.5).monospacedDigit())
      .lineLimit(1)
  }
}

/// 이번 주 7칸: 오늘은 루틴 색 테두리(초과면 빨강), '이하' 실패한 날 빨간 테두리, '이상' 덜 한 날 부분 채움
struct UnifiedWeekStrip: View {
  let days: [Bool]
  let counts: [Int]?
  let color: Color
  let daily: MoaCounted?
  let todayCount: Int
  let todayIndex: Int
  let weekStart: Date
  let restDays: [Int]?
  let startKey: String?
  let side: CGFloat
  let palette: MoaPalette

  @Environment(\.widgetRenderingMode) private var renderingMode

  private func shape(_ include: (Int) -> Bool) -> TileGridShape {
    let positions = (0..<min(7, days.count)).filter(include).map { ($0, 0) }
    return TileGridShape(positions: positions, columns: 7, rows: 1, maxSide: side, gapRatio: 0, minGap: 2)
  }

  var body: some View {
    let target = max(1, daily?.target ?? 1)
    let atMost = daily?.mode == "atMost"
    let keys: [String] = (0..<7).map { i in
      MoaDate.calendar.date(byAdding: .day, value: i, to: weekStart).map { MoaDate.key(for: $0) } ?? ""
    }
    let count: (Int) -> Int = { i in i == todayIndex ? todayCount : (counts?[safe: i] ?? 0) }
    let future: (Int) -> Bool = { i in
      let done = days[i]
      if i > todayIndex { return true }
      if !done && (restDays?.contains((i + 1) % 7) ?? false) { return true }
      if !done, let startKey, keys[i] < startKey { return true }
      return false
    }
    let over: (Int) -> Bool = { i in
      guard daily != nil, atMost, !future(i) else { return false }
      return i == todayIndex ? todayCount > target : !days[i]
    }
    let parts: [(Int, Int, CGFloat)] = (0..<min(7, days.count)).compactMap { i in
      guard daily != nil, !atMost, !days[i], !future(i), count(i) > 0 else { return nil }
      return (i, 0, CGFloat(count(i)) / CGFloat(target))
    }
    let tinted = renderingMode != .fullColor
    ZStack(alignment: .topLeading) {
      shape { !days[$0] && !future($0) }.fill(tinted ? Color.white.opacity(0.25) : palette.emptyCell)
      shape { !days[$0] && future($0) }.fill(tinted ? Color.white.opacity(0.1) : palette.futureCell)
      shape { days[$0] }.fill(color)
      PartialTileShape(parts: parts, columns: 7, rows: 1, maxSide: side, gap: 2).fill(color)
      shape { over($0) }.fill(palette.danger.opacity(0.3))
      shape { over($0) }.stroke(palette.danger, lineWidth: 1)
      shape { $0 == todayIndex && !over($0) }.stroke(color, lineWidth: 1)
    }
    .frame(width: 7 * side + 12, height: side)
    .frame(height: 13)
  }
}

/// 올해 12개월 막대 — 지나간 날(쉬는 날·만들기 전 날 제외) 중 한 날의 비율만큼 채운다
struct UnifiedYearBars: View {
  let weeks: [MoaYearWeek]
  let color: Color
  let restDays: [Int]?
  let bar: CGFloat
  let palette: MoaPalette

  @Environment(\.widgetRenderingMode) private var renderingMode

  private var rates: (rates: [CGFloat], current: Int) {
    var done = [Int](repeating: 0, count: 12)
    var total = [Int](repeating: 0, count: 12)
    var current = 0
    var seenToday = false
    for week in weeks {
      for (d, day) in week.days.enumerated() where day.inYear {
        guard let key = day.dateKey, key.count >= 7, let month = Int(key.dropFirst(5).prefix(2)),
          (1...12).contains(month)
        else { continue }
        let m = month - 1
        if day.isToday { current = m; seenToday = true }
        // 칸은 날짜 순서라 오늘보다 앞의 흐린 칸은 만들기 전 날 — 빼고, 오늘 뒤 남은 날은 분모에 넣는다
        if day.isFuture && !day.done && !seenToday { continue }
        if !day.done && (restDays?.contains((d + 1) % 7) ?? false) { continue }
        total[m] += 1
        if day.done { done[m] += 1 }
      }
    }
    return ((0..<12).map { total[$0] > 0 ? CGFloat(done[$0]) / CGFloat(total[$0]) : 0 }, current)
  }

  var body: some View {
    let (values, current) = rates
    let tinted = renderingMode != .fullColor
    let all = (0..<12).map { CGFloat($0 <= current ? 1 : 0) }
    let later = (0..<12).map { CGFloat($0 > current ? 1 : 0) }
    let now = (0..<12).map { CGFloat($0 == current ? 1 : 0) }
    ZStack(alignment: .topLeading) {
      BarsShape(fractions: all, bar: bar, gap: 1.5).fill(tinted ? Color.white.opacity(0.25) : palette.emptyCell)
      BarsShape(fractions: later, bar: bar, gap: 1.5).fill(tinted ? Color.white.opacity(0.1) : palette.futureCell)
      BarsShape(fractions: values, bar: bar, gap: 1.5).fill(color)
      BarsShape(fractions: now, bar: bar, gap: 1.5).stroke(color, lineWidth: 0.8)
    }
    .frame(width: 12 * bar + 11 * 1.5, height: 13)
  }
}

struct BarsShape: Shape {
  let fractions: [CGFloat]
  let bar: CGFloat
  let gap: CGFloat

  func path(in rect: CGRect) -> Path {
    var path = Path()
    for (i, fraction) in fractions.enumerated() where fraction > 0 {
      let h = max(1, rect.height * min(1, fraction))
      let frame = CGRect(x: rect.minX + CGFloat(i) * (bar + gap), y: rect.maxY - h, width: bar, height: h)
      let radius = min(1.2, h / 2)
      path.addRoundedRect(in: frame, cornerSize: CGSize(width: radius, height: radius))
    }
    return path
  }
}

extension Array {
  subscript(safe index: Int) -> Element? { indices.contains(index) ? self[index] : nil }
}
