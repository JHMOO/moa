import AppIntents
import SwiftUI
import WidgetKit

// MARK: - 타임라인

struct MoaEntry: TimelineEntry {
  let date: Date
  let snapshot: MoaSnapshot?
}

struct MoaProvider: TimelineProvider {
  func placeholder(in context: Context) -> MoaEntry {
    MoaEntry(date: Date(), snapshot: nil)
  }

  func getSnapshot(in context: Context, completion: @escaping (MoaEntry) -> Void) {
    completion(MoaEntry(date: Date(), snapshot: MoaStore.load()))
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<MoaEntry>) -> Void) {
    let now = Date()
    let snapshot = MoaStore.load()
    let midnight = MoaDate.nextMidnight(after: now)
    // 자정이 지나면 '오늘' 체크를 비운 화면으로 넘어가고, 다음 자정에 다시 묻는다.
    let entries = [MoaEntry(date: now, snapshot: snapshot), MoaEntry(date: midnight, snapshot: snapshot)]
    completion(Timeline(entries: entries, policy: .atEnd))
  }
}

// MARK: - 색

struct MoaPalette {
  let isDark: Bool
  let accent: Color

  var background: Color { isDark ? Color(hex: "#1C1C1E") : Color(hex: "#FFFFFF") }
  var label: Color { isDark ? Color(hex: "#F2F4F8") : Color(hex: "#111111") }
  var secondary: Color { isDark ? Color(hex: "#A6AAB3") : Color(hex: "#7A756C") }
  var tertiary: Color { isDark ? Color(hex: "#858A94") : Color(hex: "#ACA69C") }
  var track: Color { isDark ? Color(hex: "#2C2E33") : Color(hex: "#EFECE6") }
  var hairline: Color { isDark ? Color(hex: "#43474F") : Color(hex: "#D8D2C7") }

  init(snapshot: MoaSnapshot?, scheme: ColorScheme) {
    switch snapshot?.themeMode {
    case "dark": isDark = true
    case "light": isDark = false
    default: isDark = scheme == .dark
    }
    let hex = isDark ? (snapshot?.accentDark ?? "#4C93FF") : (snapshot?.accentLight ?? "#2C7FF9")
    accent = Color(hex: hex)
  }
}

extension Color {
  init(hex: String) {
    var text = hex.trimmingCharacters(in: .whitespacesAndNewlines)
    if text.hasPrefix("#") { text.removeFirst() }
    var value: UInt64 = 0
    Scanner(string: text).scanHexInt64(&value)
    let r, g, b: Double
    if text.count >= 6 {
      r = Double((value >> 16) & 0xFF) / 255
      g = Double((value >> 8) & 0xFF) / 255
      b = Double(value & 0xFF) / 255
    } else {
      r = 0.5
      g = 0.5
      b = 0.5
    }
    self.init(.sRGB, red: r, green: g, blue: b, opacity: 1)
  }
}

// MARK: - 공통 조각

struct MoaMessage: View {
  let text: String
  let palette: MoaPalette

  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      Text("모아")
        .font(.system(size: 15, weight: .bold))
        .foregroundStyle(palette.label)
      Spacer(minLength: 0)
      Text(text)
        .font(.system(size: 13, weight: .medium))
        .foregroundStyle(palette.secondary)
        .fixedSize(horizontal: false, vertical: true)
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
  }
}

struct MoaProgressBar: View {
  let ratio: Double
  let color: Color
  let track: Color
  var height: CGFloat = 4

  var body: some View {
    GeometryReader { proxy in
      ZStack(alignment: .leading) {
        Capsule().fill(track)
        Capsule()
          .fill(color)
          .frame(width: max(0, min(1, ratio)) * proxy.size.width)
      }
    }
    .frame(height: height)
  }
}

// MARK: - ① 오늘 루틴 체크

struct TodayWidgetView: View {
  let entry: MoaEntry
  @Environment(\.widgetFamily) private var family
  @Environment(\.colorScheme) private var scheme

  private var capacity: Int {
    switch family {
    case .systemSmall: return 3
    case .systemMedium: return 6
    default: return 16
    }
  }

  private var columns: Int { family == .systemSmall ? 1 : 2 }

  var body: some View {
    let palette = MoaPalette(snapshot: entry.snapshot, scheme: scheme)
    content(palette: palette)
      .containerBackground(palette.background, for: .widget)
  }

  @ViewBuilder
  private func content(palette: MoaPalette) -> some View {
    if let snapshot = entry.snapshot {
      let stale = snapshot.todayKey != MoaDate.key(for: entry.date)
      let all = snapshot.today.list
      if all.isEmpty {
        MoaMessage(text: "앱에서 루틴을 추가하면 여기서 바로 체크할 수 있어요.", palette: palette)
      } else {
        let done = stale ? 0 : all.filter(\.isCompletedToday).count
        let shown = Array(all.prefix(capacity))
        VStack(alignment: .leading, spacing: family == .systemLarge ? 10 : 8) {
          HStack(alignment: .firstTextBaseline) {
            Text("오늘")
              .font(.system(size: 15, weight: .bold))
              .foregroundStyle(palette.label)
            Spacer(minLength: 4)
            Text("\(done) / \(all.count)")
              .font(.system(size: 13, weight: .semibold).monospacedDigit())
              .foregroundStyle(done == all.count ? palette.accent : palette.secondary)
          }
          MoaProgressBar(
            ratio: all.isEmpty ? 0 : Double(done) / Double(all.count),
            color: palette.accent,
            track: palette.track,
            height: 3
          )
          LazyVGrid(
            columns: Array(repeating: GridItem(.flexible(), spacing: 10, alignment: .leading), count: columns),
            alignment: .leading,
            spacing: family == .systemLarge ? 9 : 7
          ) {
            ForEach(shown) { item in
              TodayRow(item: item, isDone: !stale && item.isCompletedToday, palette: palette)
            }
          }
          Spacer(minLength: 0)
          if all.count > shown.count {
            Text("+\(all.count - shown.count)개 더")
              .font(.system(size: 11, weight: .medium))
              .foregroundStyle(palette.tertiary)
          }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
      }
    } else {
      MoaMessage(text: "앱을 한 번 열면 오늘 루틴이 나타나요.", palette: palette)
    }
  }
}

struct TodayRow: View {
  let item: MoaItem
  let isDone: Bool
  let palette: MoaPalette

  var body: some View {
    let color = Color(hex: item.color)
    Button(intent: ToggleRoutineIntent(routineId: item.id)) {
      HStack(spacing: 7) {
        ZStack {
          Circle()
            .strokeBorder(isDone ? color : palette.hairline, lineWidth: 1.5)
            .background(Circle().fill(isDone ? color : Color.clear))
          if isDone {
            Image(systemName: "checkmark")
              .font(.system(size: 9, weight: .heavy))
              .foregroundStyle(.white)
          }
        }
        .frame(width: 18, height: 18)
        Text(item.emoji)
          .font(.system(size: 13))
        Text(item.title)
          .font(.system(size: 13, weight: .medium))
          .foregroundStyle(isDone ? palette.secondary : palette.label)
          .lineLimit(1)
        Spacer(minLength: 0)
      }
      .contentShape(Rectangle())
    }
    .buttonStyle(.plain)
  }
}

struct MoaTodayWidget: Widget {
  let kind = "MoaToday"

  var body: some WidgetConfiguration {
    StaticConfiguration(kind: kind, provider: MoaProvider()) { entry in
      TodayWidgetView(entry: entry)
    }
    .configurationDisplayName("오늘 루틴")
    .description("앱을 열지 않고 오늘 루틴을 체크해요.")
    .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
  }
}

// MARK: - ② 달성률

struct StatsWidgetView: View {
  let entry: MoaEntry
  @Environment(\.widgetFamily) private var family
  @Environment(\.colorScheme) private var scheme

  private func capacity(for period: String) -> Int {
    switch (period, family) {
    case ("year", .systemLarge): return 4
    case ("year", _): return 2
    case (_, .systemSmall): return 2
    case ("month", .systemLarge): return 6
    case (_, .systemLarge): return 8
    default: return 3
    }
  }

  private var periodTitle: [String: String] { ["week": "이번 주", "month": "이번 달", "year": "올해"] }

  var body: some View {
    let palette = MoaPalette(snapshot: entry.snapshot, scheme: scheme)
    content(palette: palette)
      .containerBackground(palette.background, for: .widget)
  }

  @ViewBuilder
  private func content(palette: MoaPalette) -> some View {
    if let stats = entry.snapshot?.stats {
      let all = stats.list
      if all.isEmpty {
        MoaMessage(text: "루틴을 추가하면 달성률이 여기 쌓여요.", palette: palette)
      } else {
        let shown = Array(all.prefix(capacity(for: stats.period)))
        VStack(alignment: .leading, spacing: family == .systemLarge ? 11 : 8) {
          HStack(alignment: .firstTextBaseline) {
            Text(periodTitle[stats.period] ?? "달성률")
              .font(.system(size: 15, weight: .bold))
              .foregroundStyle(palette.label)
            if family != .systemSmall, let range = stats.rangeLabel {
              Text(range)
                .font(.system(size: 11, weight: .medium))
                .foregroundStyle(palette.tertiary)
                .lineLimit(1)
            }
            Spacer(minLength: 4)
            Text("\(Int((stats.ratio * 100).rounded()))%")
              .font(.system(size: 15, weight: .bold).monospacedDigit())
              .foregroundStyle(palette.accent)
          }
          ForEach(shown) { item in
            StatsRow(item: item, period: stats.period, unit: stats.unit ?? "", palette: palette, family: family)
          }
          Spacer(minLength: 0)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
      }
    } else {
      MoaMessage(text: "앱을 한 번 열면 달성률이 나타나요.", palette: palette)
    }
  }
}

struct StatsRow: View {
  let item: MoaStatsItem
  let period: String
  let unit: String
  let palette: MoaPalette
  let family: WidgetFamily

  var body: some View {
    let color = Color(hex: item.color)
    VStack(alignment: .leading, spacing: 5) {
      HStack(spacing: 5) {
        Text(item.emoji).font(.system(size: 12))
        Text(item.title)
          .font(.system(size: 12, weight: .medium))
          .foregroundStyle(palette.label)
          .lineLimit(1)
        Spacer(minLength: 2)
        Text("\(item.count)/\(item.denominator)\(unit)")
          .font(.system(size: 11, weight: .semibold).monospacedDigit())
          .foregroundStyle(item.isGoalReached == true ? color : palette.secondary)
      }
      visual(color: color)
    }
  }

  @ViewBuilder
  private func visual(color: Color) -> some View {
    if period == "week", let days = item.completedDays {
      HStack(spacing: 4) {
        ForEach(Array(days.enumerated()), id: \.offset) { _, done in
          Capsule()
            .fill(done ? color : palette.track)
            .frame(height: 6)
        }
      }
    } else if period == "month", let cells = item.monthCells {
      MonthStrip(cells: cells.compactMap { $0 }, color: color, palette: palette)
    } else if period == "year", family == .systemLarge, let weeks = item.yearWeeks {
      YearGrass(weeks: weeks, color: color, palette: palette)
    } else {
      MoaProgressBar(ratio: item.ratio, color: color, track: palette.track, height: 5)
    }
  }
}

/// 이번 달 1일~말일을 16칸 × 2줄로 접어 그린다.
struct MonthStrip: View {
  let cells: [MoaMonthCell]
  let color: Color
  let palette: MoaPalette

  var body: some View {
    let rows = stride(from: 0, to: cells.count, by: 16).map { Array(cells[$0..<min($0 + 16, cells.count)]) }
    VStack(alignment: .leading, spacing: 2) {
      ForEach(Array(rows.enumerated()), id: \.offset) { _, row in
        HStack(spacing: 2) {
          ForEach(Array(row.enumerated()), id: \.offset) { _, cell in
            RoundedRectangle(cornerRadius: 1.5)
              .fill(cell.done ? color : palette.track)
              .opacity(cell.isFuture ? 0.45 : 1)
              .aspectRatio(1, contentMode: .fit)
          }
          if row.count < 16 {
            ForEach(0..<(16 - row.count), id: \.self) { _ in
              Color.clear.aspectRatio(1, contentMode: .fit)
            }
          }
        }
      }
    }
  }
}

/// 올해 잔디 (주 × 요일)
struct YearGrass: View {
  let weeks: [MoaYearWeek]
  let color: Color
  let palette: MoaPalette

  var body: some View {
    GeometryReader { proxy in
      let count = max(weeks.count, 1)
      let gap: CGFloat = 1
      let side = max(1, (proxy.size.width - gap * CGFloat(count - 1)) / CGFloat(count))
      HStack(alignment: .top, spacing: gap) {
        ForEach(Array(weeks.enumerated()), id: \.offset) { _, week in
          VStack(spacing: gap) {
            ForEach(Array(week.days.enumerated()), id: \.offset) { _, day in
              Rectangle()
                .fill(day.inYear ? (day.done ? color : palette.track) : Color.clear)
                .opacity(day.isFuture ? 0.45 : 1)
                .frame(width: side, height: side)
            }
          }
        }
      }
    }
    .frame(height: 40)
  }
}

struct MoaStatsWidget: Widget {
  let kind = "MoaStats"

  var body: some WidgetConfiguration {
    StaticConfiguration(kind: kind, provider: MoaProvider()) { entry in
      StatsWidgetView(entry: entry)
    }
    .configurationDisplayName("달성률")
    .description("앱의 위젯 탭에서 고른 기간(주·월·연)의 달성률을 보여 줘요.")
    .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
  }
}

// MARK: - 번들

@main
struct MoaWidgetBundle: WidgetBundle {
  var body: some Widget {
    MoaTodayWidget()
    MoaStatsWidget()
  }
}
