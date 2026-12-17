import AppIntents
import CoreText
import SwiftUI
import UIKit
import WidgetKit

// MARK: - 타임라인

struct MoaEntry: TimelineEntry {
  let date: Date
  let snapshot: MoaSnapshot?
  /// 달성률 위젯에서 고른 기간 (nil = 앱 설정을 따른다)
  var period: String? = nil
}

struct MoaProvider: TimelineProvider {
  func placeholder(in context: Context) -> MoaEntry {
    MoaEntry(date: Date(), snapshot: nil)
  }

  func getSnapshot(in context: Context, completion: @escaping (MoaEntry) -> Void) {
    completion(MoaEntry(date: Date(), snapshot: MoaStore.loadToday()))
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<MoaEntry>) -> Void) {
    let now = Date()
    let snapshot = MoaStore.loadToday()
    let midnight = MoaDate.nextMidnight(after: now)
    // 자정이 지나면 '오늘' 체크를 비운 화면으로 넘어가고, 다음 자정에 다시 묻는다.
    let entries = [MoaEntry(date: now, snapshot: snapshot), MoaEntry(date: midnight, snapshot: snapshot)]
    completion(Timeline(entries: entries, policy: MoaStore.retryPolicy(snapshot, now: now)))
  }
}

// MARK: - 달성률 위젯 기간 선택 (위젯을 길게 눌러 '위젯 편집')

enum StatsPeriodOption: String, AppEnum {
  case app, week, month, year

  static let typeDisplayRepresentation: TypeDisplayRepresentation = "기간"
  static let caseDisplayRepresentations: [StatsPeriodOption: DisplayRepresentation] = [
    .app: "앱 설정 따르기",
    .week: "주간",
    .month: "월간",
    .year: "연간",
  ]

  var period: String? { self == .app ? nil : rawValue }
}

struct StatsConfigIntent: WidgetConfigurationIntent {
  static let title: LocalizedStringResource = "달성률 기간"
  static let description = IntentDescription("이 위젯에 보여 줄 기간을 골라요.")

  @Parameter(title: "기간", default: .app)
  var period: StatsPeriodOption
}

struct MoaStatsProvider: AppIntentTimelineProvider {
  func placeholder(in context: Context) -> MoaEntry {
    MoaEntry(date: Date(), snapshot: nil)
  }

  func snapshot(for configuration: StatsConfigIntent, in context: Context) async -> MoaEntry {
    MoaEntry(date: Date(), snapshot: MoaStore.load(), period: configuration.period.period)
  }

  func timeline(for configuration: StatsConfigIntent, in context: Context) async -> Timeline<MoaEntry> {
    let now = Date()
    let snapshot = MoaStore.load()
    let midnight = MoaDate.nextMidnight(after: now)
    let period = configuration.period.period
    return Timeline(
      entries: [MoaEntry(date: now, snapshot: snapshot, period: period),
                MoaEntry(date: midnight, snapshot: snapshot, period: period)],
      policy: MoaStore.retryPolicy(snapshot, now: now)
    )
  }
}

// MARK: - 색 (src/theme.tsx 의 위젯 색과 같은 값)

struct MoaPalette {
  let isDark: Bool
  let accent: Color

  // 다크: iOS 가 위젯 위에 유리 그라데이션을 얹으므로 배경을 더 깊게 두고 칸은 밝게 해서 대비를 키운다.
  var background: Color { isDark ? Color(hex: "#121316") : Color(hex: "#FFFFFF") }
  var fill: Color { isDark ? Color(hex: "#2A2D33") : Color(hex: "#F4F2ED") }
  var label: Color { isDark ? Color(hex: "#F2F4F8") : Color(hex: "#111111") }
  var secondary: Color { isDark ? Color(hex: "#A6AAB3") : Color(hex: "#7A756C") }
  var track: Color { isDark ? Color(hex: "#2C2E33") : Color(hex: "#EFECE6") }
  var hairline: Color { isDark ? Color(hex: "#43474F") : Color(hex: "#D8D2C7") }
  /// 아직 안 한 칸. 다크에서는 유리 그라데이션에 묻히지 않으면서 배경과 톤이 맞는 중간 회색.
  var emptyCell: Color { isDark ? Color(hex: "#6F737C") : track }
  /// 아직 오지 않은 날 칸
  var futureCell: Color { isDark ? Color(hex: "#3F4249") : track.opacity(0.45) }
  /// 진행 바 트랙: 다크에서는 미래 칸과 같은 톤
  var barTrack: Color { isDark ? Color(hex: "#3F4249") : track }
  /// '이하' 목표를 넘긴 날·횟수 (앱 theme.danger 와 같은 색)
  var danger: Color { isDark ? Color(hex: "#FF6B61") : Color(hex: "#E5484D") }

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

// MARK: - 규격 (src/components/WidgetPreview.tsx 의 METRICS · src/storage/widgetSettings.ts 와 같은 값)

struct MoaMetrics {
  let padding: CGFloat
  let title: CGFloat
  let subtitle: CGFloat
  let badge: CGFloat
  let emoji: CGFloat
  let rowTitle: CGFloat
  let check: CGFloat
  let percent: CGFloat
  let count: CGFloat
  let barHeight: CGFloat
  let titleColumn: CGFloat
  let rowGap: CGFloat

  static func of(_ family: WidgetFamily) -> MoaMetrics {
    switch family {
    case .systemSmall:
      return MoaMetrics(padding: 12, title: 11.5, subtitle: 8.5, badge: 9.5, emoji: 11, rowTitle: 10.5,
                        check: 15, percent: 19, count: 8.5, barHeight: 3.5, titleColumn: 60, rowGap: 3)
    case .systemMedium:
      return MoaMetrics(padding: 14, title: 14, subtitle: 9.5, badge: 10.5, emoji: 13, rowTitle: 12,
                        check: 17, percent: 22, count: 10, barHeight: 4, titleColumn: 78, rowGap: 4)
    default:
      return MoaMetrics(padding: 15, title: 15, subtitle: 10, badge: 11.5, emoji: 15, rowTitle: 13,
                        check: 18, percent: 26, count: 11, barHeight: 4.5, titleColumn: 88, rowGap: 5)
    }
  }
}

enum MoaCapacity {
  /** WIDGET_TODAY_CAPACITY */
  static func today(_ family: WidgetFamily) -> Int {
    switch family {
    case .systemSmall: return 3
    case .systemMedium: return 4
    default: return 18
    }
  }

  /** statsCapacity(size, period) */
  static func stats(_ family: WidgetFamily, period: String) -> Int {
    let large = family == .systemLarge
    let medium = family == .systemMedium
    switch period {
    // 대형 월간: 3열 × 5줄 — 칸 아래 '오늘 n/m' 줄 자리를 남긴다
    case "month": return large ? 15 : (medium ? 4 : 3)
    case "week": return large ? 8 : (medium ? 3 : 2)
    default: return large ? 8 : 2
    }
  }

  /** statsGridColumns(size, period) */
  static func statsColumns(_ family: WidgetFamily, period: String) -> Int {
    guard family == .systemLarge else { return 1 }
    return period == "month" ? 3 : 2
  }
}

func chunked<T>(_ list: [T], _ size: Int) -> [[T]] {
  stride(from: 0, to: list.count, by: max(1, size)).map { Array(list[$0..<min($0 + size, list.count)]) }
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
    .padding(16)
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

struct MoaFooter: View {
  let hidden: Int
  let metrics: MoaMetrics
  let palette: MoaPalette

  var body: some View {
    if hidden > 0 {
      Text("+\(hidden)개 더 있어요")
        .font(.system(size: metrics.subtitle, weight: .semibold))
        .foregroundStyle(palette.secondary)
        .lineLimit(1)
        .padding(.horizontal, 3)
    }
  }
}

struct MoaHeader<Trailing: View>: View {
  let title: String
  let subtitle: String
  let metrics: MoaMetrics
  let palette: MoaPalette
  @ViewBuilder let trailing: () -> Trailing

  var body: some View {
    HStack(alignment: .top, spacing: 8) {
      VStack(alignment: .leading, spacing: 1) {
        Text(title)
          .font(.system(size: metrics.title, weight: .bold))
          .tracking(-0.4)
          .foregroundStyle(palette.label)
          .lineLimit(1)
        Text(subtitle)
          .font(.system(size: metrics.subtitle))
          .foregroundStyle(palette.secondary)
          .lineLimit(1)
      }
      Spacer(minLength: 0)
      trailing()
    }
    .padding(.horizontal, 2)
  }
}

// MARK: - ① 오늘의 루틴

struct TodayWidgetView: View {
  let entry: MoaEntry
  @Environment(\.widgetFamily) private var family
  @Environment(\.colorScheme) private var scheme

  private static let dateFormatter: DateFormatter = {
    let formatter = DateFormatter()
    formatter.locale = Locale(identifier: "ko_KR")
    formatter.dateFormat = "M월 d일 EEEE"
    return formatter
  }()

  var body: some View {
    let palette = MoaPalette(snapshot: entry.snapshot, scheme: scheme)
    content(palette: palette)
      .containerBackground(palette.background, for: .widget)
  }

  @ViewBuilder
  private func content(palette: MoaPalette) -> some View {
    if let snapshot = entry.snapshot {
      let metrics = MoaMetrics.of(family)
      let nowKey = MoaDate.key(for: entry.date)
      let stale = snapshot.todayKey != nowKey
      let all = snapshot.today.list
      let shown = Array(all.prefix(MoaCapacity.today(family)))
      let total = max(snapshot.today.totalCount ?? all.count, all.count)
      // 날짜가 바뀌었으면 '이하' 목표 루틴만 달성(0회)으로 보고 나머지는 비운다
      let isDoneNow: (MoaItem) -> Bool = { item in
        stale ? (snapshot.atMostDone(item.id, on: nowKey) ?? false) : item.isCompletedToday
      }
      let done = stale
        ? all.filter(isDoneNow).count
        : (snapshot.today.completedToday ?? all.filter(\.isCompletedToday).count)
      // 쉬는 날인데 안 한 루틴은 오늘 진행률에서 뺀다 (앱의 루틴 화면과 같은 규칙)
      let isResting: (MoaItem) -> Bool = { item in
        !isDoneNow(item) && MoaDate.isRest(item.restDays, key: nowKey)
      }
      let progressTotal = max(done, total - all.filter(isResting).count)
      let isGrid = family == .systemLarge

      VStack(alignment: .leading, spacing: 7) {
        MoaHeader(
          title: "오늘의 루틴",
          subtitle: Self.dateFormatter.string(from: entry.date),
          metrics: metrics,
          palette: palette
        ) {
          Text("\(done)/\(progressTotal)")
            .font(.system(size: metrics.badge, weight: .bold).monospacedDigit())
            .contentTransition(.numericText())
            .foregroundStyle(palette.label)
            .padding(.horizontal, family == .systemSmall ? 6 : 8)
            .frame(height: metrics.badge + 9.5)
            .background(Capsule().fill(palette.fill))
        }
        .padding(.bottom, family == .systemSmall ? 2 : 4)

        if shown.isEmpty {
          Text("표시할 루틴이 없어요.")
            .font(.system(size: metrics.rowTitle, weight: .medium))
            .foregroundStyle(palette.secondary)
            .padding(.horizontal, 2)
          Spacer(minLength: 0)
        } else {
          // 앱의 위젯 미리보기처럼 목록을 위아래 가운데에 둔다 (위에 몰리고 아래가 비지 않게)
          Spacer(minLength: 0)
          VStack(alignment: .leading, spacing: isGrid ? 3 : metrics.rowGap) {
            ForEach(Array(chunked(shown, isGrid ? 2 : 1).enumerated()), id: \.offset) { _, row in
              HStack(spacing: 8) {
                ForEach(row) { item in
                  TodayRow(
                    item: item,
                    isDone: isDoneNow(item),
                    resting: isResting(item),
                    compact: isGrid,
                    metrics: metrics,
                    palette: palette
                  )
                  .frame(maxWidth: .infinity)
                }
                if isGrid && row.count == 1 { Color.clear.frame(maxWidth: .infinity, maxHeight: 1) }
              }
              .frame(maxHeight: isGrid ? 28 : 34)
            }
          }
          Spacer(minLength: 0)
        }
        MoaFooter(hidden: max(0, total - shown.count), metrics: metrics, palette: palette)
      }
      .padding(metrics.padding)
      .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    } else {
      MoaMessage(text: "앱을 한 번 열면 오늘 루틴이 나타나요.", palette: palette)
    }
  }
}

struct MoaCheck: View {
  let done: Bool
  let color: Color
  let size: CGFloat
  let palette: MoaPalette

  var body: some View {
    ZStack {
      Circle()
        .strokeBorder(done ? Color.clear : palette.hairline, lineWidth: 1.5)
        .background(Circle().fill(done ? color : Color.clear))
      if done {
        Image(systemName: "checkmark")
          .font(.system(size: size * 0.5, weight: .heavy))
          .foregroundStyle(.white)
          .transition(.scale(scale: 0.4).combined(with: .opacity))
      }
    }
    .frame(width: size, height: size)
    // 위젯 체크를 누른 뒤 반영될 때까지 살짝 흐려져 눌렸음을 알린다.
    .invalidatableContent()
  }
}

struct TodayRow: View {
  let item: MoaItem
  let isDone: Bool
  /// 쉬는 날 (아직 안 함) — 흐리게
  let resting: Bool
  let compact: Bool
  let metrics: MoaMetrics
  let palette: MoaPalette

  var body: some View {
    let color = Color(hex: item.color)
    let titleSize = compact ? 11.5 : metrics.rowTitle
    Button(intent: ToggleRoutineIntent(routineId: item.id)) {
      HStack(spacing: compact ? 4 : max(5, metrics.rowTitle * 0.55)) {
        Text(item.emoji)
          .font(MoaEmoji.font(size: compact ? 12 : metrics.emoji))
          .frame(width: compact ? 18 : metrics.emoji + 9)
        Text(item.title)
          .font(.system(size: titleSize, weight: .bold))
          .tracking(-0.2)
          .strikethrough(isDone, color: palette.secondary)
          .foregroundStyle(isDone ? palette.secondary : palette.label)
          .lineLimit(1)
          .frame(maxWidth: .infinity, alignment: .leading)
        MoaCheck(done: isDone, color: color, size: compact ? 15 : metrics.check, palette: palette)
      }
      .padding(.horizontal, 2)
      .frame(maxHeight: .infinity)
      .opacity(resting ? 0.45 : 1)
      .contentShape(Rectangle())
    }
    .buttonStyle(.plain)
  }
}

struct MoaTodayWidget: Widget {
  let kind = "MoaToday"

  var body: some WidgetConfiguration {
    StaticConfiguration(kind: kind, provider: MoaProvider()) { entry in
      UnifiedWidgetView(entry: entry, kind: .today)
    }
    .configurationDisplayName("오늘의 루틴")
    .description("앱을 열지 않고 오늘 루틴을 체크해요.")
    .supportedFamilies(moaFamilies())
    .contentMarginsDisabled()
  }
}

// MARK: - ② 달성률

struct StatsWidgetView: View {
  let entry: MoaEntry
  @Environment(\.widgetFamily) private var family
  @Environment(\.colorScheme) private var scheme

  private let periodTitle = ["week": "이번 주 달성", "month": "이번 달 달성", "year": "올해 달성"]

  /// "2026년 12월 · 1일~31일" → "12월 1일~31일" (한 줄 헤더용)
  static func shortRange(_ label: String) -> String {
    var text = label
    if let range = text.range(of: #"^\d{4}년\s*"#, options: .regularExpression) { text.removeSubrange(range) }
    return text.replacingOccurrences(of: " · ", with: " ")
  }

  var body: some View {
    let palette = MoaPalette(snapshot: entry.snapshot, scheme: scheme)
    content(palette: palette)
      .containerBackground(palette.background, for: .widget)
  }

  @ViewBuilder
  private func content(palette: MoaPalette) -> some View {
    // 작은 위젯은 연간 대신 주간 (앱 설정과 같은 규칙)
    let picked = (family == .systemSmall && entry.period == "year") ? "week" : entry.period
    if let stats = entry.snapshot?.statsForDisplay(at: entry.date, period: picked) {
      let metrics = MoaMetrics.of(family)
      // 작은 위젯은 연간 대신 주간 (앱 설정과 같은 규칙). 주간 데이터가 없으면 막대로 그린다.
      let period = stats.period
      let all = stats.list
      let shown = Array(all.prefix(MoaCapacity.stats(family, period: period)))
      let total = max(stats.items.count + (stats.hiddenCount ?? 0), all.count)
      let percent = Int((stats.ratio * 100).rounded())
      let columns = MoaCapacity.statsColumns(family, period: period)
      // 대형 월간: 제목·기간·일자·퍼센트를 한 줄에 같은 높이로 — 루틴 칸에 자리를 더 준다
      let oneLine = family == .systemLarge && period == "month"
      let nowKey = MoaDate.key(for: entry.date)

      VStack(alignment: .leading, spacing: oneLine ? 6 : 7) {
        if oneLine {
          HStack(alignment: .firstTextBaseline, spacing: 6) {
            Text(stats.title ?? periodTitle[period] ?? "달성률")
              .font(.system(size: metrics.title, weight: .bold))
              .tracking(-0.4)
              .foregroundStyle(palette.label)
              .lineLimit(1)
              .layoutPriority(1)
            Text(Self.shortRange(stats.rangeLabel ?? ""))
              .font(.system(size: metrics.subtitle))
              .foregroundStyle(palette.secondary)
              .lineLimit(1)
            Spacer(minLength: 0)
            if let done = stats.completedTotal, let den = stats.denominatorTotal {
              Text("\(done)/\(den)")
                .font(.system(size: 10.5, weight: .bold).monospacedDigit())
                .contentTransition(.numericText())
                .foregroundStyle(palette.secondary)
                .lineLimit(1)
            }
            Text("\(percent)%")
              .font(.system(size: metrics.title, weight: .bold).monospacedDigit())
              .contentTransition(.numericText())
              .foregroundStyle(palette.label)
              .lineLimit(1)
              .layoutPriority(1)
          }
          .padding(.horizontal, 2)
        } else {
        MoaHeader(
          title: stats.title ?? periodTitle[period] ?? "달성률",
          subtitle: stats.rangeLabel ?? "",
          metrics: metrics,
          palette: palette
        ) {
          HStack(alignment: .firstTextBaseline, spacing: 5) {
            if family != .systemSmall, let done = stats.completedTotal, let den = stats.denominatorTotal {
              Text("\(done)/\(den)")
                .font(.system(size: metrics.count, weight: .bold).monospacedDigit())
                .contentTransition(.numericText())
                .foregroundStyle(palette.secondary)
                .lineLimit(1)
            }
            Text("\(percent)%")
              .font(.system(size: metrics.percent, weight: .bold).monospacedDigit())
              .contentTransition(.numericText())
              .tracking(-0.8)
              .foregroundStyle(palette.label)
          }
        }
        }
        MoaProgressBar(ratio: stats.ratio, color: palette.accent, track: palette.barTrack,
                       height: oneLine ? 3.5 : metrics.barHeight)

        if shown.isEmpty {
          Text("표시할 루틴이 없어요.")
            .font(.system(size: metrics.rowTitle, weight: .medium))
            .foregroundStyle(palette.secondary)
            .padding(.horizontal, 2)
          Spacer(minLength: 0)
        } else if columns > 1 {
          VStack(alignment: .leading, spacing: 3) {
            ForEach(Array(chunked(shown, columns).enumerated()), id: \.offset) { _, row in
              HStack(alignment: .top, spacing: 8) {
                ForEach(row) { item in
                  // 칸 전체가 버튼: 누르면 앱을 열지 않고 오늘 체크가 바뀐다 (오늘 위젯과 같은 방식)
                  Button(intent: ToggleRoutineIntent(routineId: item.id, source: "stats-\(period)")) {
                    StatsCell(item: item, period: period, unit: stats.unit ?? "", palette: palette,
                              counted: entry.snapshot?.counted?[item.id], nowKey: nowKey)
                      .frame(maxWidth: .infinity, alignment: .topLeading)
                      .contentShape(Rectangle())
                  }
                  .buttonStyle(.plain)
                  .frame(maxWidth: .infinity)
                }
                ForEach(0..<(columns - row.count), id: \.self) { _ in
                  Color.clear.frame(maxWidth: .infinity, maxHeight: 1)
                }
              }
              // 앱의 위젯 미리보기처럼 남는 높이를 줄 수로 나눠 위젯을 꽉 채운다 (줄이 늘수록 간격이 좁아진다)
              .frame(maxHeight: .infinity, alignment: .top)
            }
          }
          .frame(maxHeight: .infinity, alignment: .top)
        } else {
          VStack(alignment: .leading, spacing: metrics.rowGap) {
            ForEach(shown) { item in
              Button(intent: ToggleRoutineIntent(routineId: item.id, source: "stats-\(period)")) {
                StatsRow(item: item, period: period, unit: stats.unit ?? "", metrics: metrics,
                         family: family, palette: palette)
                  .contentShape(Rectangle())
              }
              .buttonStyle(.plain)
              .frame(maxHeight: .infinity)
            }
          }
          .frame(maxHeight: .infinity)
        }
        MoaFooter(hidden: max(0, total - shown.count), metrics: metrics, palette: palette)
      }
      .padding(metrics.padding)
      .padding(.top, oneLine ? -3 : 0)
      .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    } else {
      MoaMessage(text: "앱을 한 번 열면 달성률이 나타나요.", palette: palette)
    }
  }
}

/// 소·중형 한 줄: 이모지 · 이름 · 기간 시각화 · (주간·연간) 개수
struct StatsRow: View {
  let item: MoaStatsItem
  let period: String
  let unit: String
  let metrics: MoaMetrics
  let family: WidgetFamily
  let palette: MoaPalette

  var body: some View {
    let color = Color(hex: item.color)
    let showCount = family != .systemSmall && period != "month"
    HStack(spacing: max(3, metrics.rowTitle * 0.4)) {
      Text(item.emoji)
        .font(MoaEmoji.font(size: metrics.emoji))
        .frame(width: metrics.emoji + 9)
      Text(item.title)
        .font(.system(size: metrics.rowTitle, weight: .bold))
        .tracking(-0.2)
        .foregroundStyle(palette.label)
        .lineLimit(1)
        .frame(maxWidth: period == "year" ? metrics.titleColumn : .infinity, alignment: .leading)
      visual(color: color)
      if showCount {
        Text("\(item.count)/\(item.denominator)\(unit)")
          .font(.system(size: metrics.count, weight: .bold).monospacedDigit())
          .contentTransition(.numericText())
          .foregroundStyle(item.isGoalReached == true ? color : palette.secondary)
          .lineLimit(1)
          .frame(minWidth: 44, alignment: .trailing)
      }
    }
    .padding(.horizontal, 4)
  }

  @ViewBuilder
  private func visual(color: Color) -> some View {
    let small = family == .systemSmall
    if period == "week", let days = item.completedDays {
      WeekDots(days: days, color: color, dot: small ? 6.5 : (family == .systemMedium ? 8.5 : 10),
               restDays: item.restDays, palette: palette)
    } else if period == "month", let cells = item.monthCells {
      MonthTiles(cells: cells.compactMap { $0 }, color: color, columns: small ? 11 : 16, rows: small ? 3 : 2,
                 cell: small ? 3.4 : 5.5, restDays: item.restDays, palette: palette)
    } else if period == "year", let weeks = item.yearWeeks {
      YearGrass(weeks: weeks, color: color, restDays: item.restDays, palette: palette)
        .frame(maxWidth: .infinity)
    } else {
      MoaProgressBar(ratio: item.ratio, color: color, track: palette.barTrack, height: 5)
    }
  }
}

/// 대형 그리드 한 칸: 위에 이모지 · 이름 (· 개수), 아래에 기간 시각화
struct StatsCell: View {
  let item: MoaStatsItem
  let period: String
  let unit: String
  let palette: MoaPalette
  /// 하루 목표 횟수 루틴만 (월간): 목표·방식·오늘 횟수
  var counted: MoaCounted? = nil
  var nowKey: String = ""

  var body: some View {
    let color = Color(hex: item.color)
    let daily = period == "month" && (counted?.target ?? 0) >= 1 ? counted : nil
    let today = daily?.day == nowKey ? (daily?.today ?? 0) : 0
    VStack(alignment: .leading, spacing: 3) {
      HStack(spacing: 4) {
        Text(item.emoji).font(MoaEmoji.font(size: 13)).frame(width: 18)
        Text(item.title)
          .font(.system(size: 12, weight: .bold))
          .tracking(-0.2)
          .foregroundStyle(palette.label)
          .lineLimit(1)
          .frame(maxWidth: .infinity, alignment: .leading)
        if period != "month" {
          Text("\(item.count)/\(item.denominator)\(unit)")
            .font(.system(size: 10, weight: .bold).monospacedDigit())
            .contentTransition(.numericText())
            .foregroundStyle(item.isGoalReached == true ? color : palette.secondary)
            .lineLimit(1)
        }
      }
      if period == "week", let days = item.completedDays {
        WeekDots(days: days, color: color, dot: 10, restDays: item.restDays, palette: palette)
          .frame(maxWidth: .infinity)
      } else if period == "month", let cells = item.monthCells {
        MonthTiles(cells: cells.compactMap { $0 }, color: color, columns: 16, rows: 2, cell: 6,
                   restDays: item.restDays, palette: palette, daily: daily, todayCount: today)
      } else if period == "year", let weeks = item.yearWeeks {
        YearGrass(weeks: weeks, color: color, restDays: item.restDays, palette: palette)
      }
      if let daily {
        DailyLine(today: today, target: daily.target ?? 1, atMost: daily.mode == "atMost",
                  color: color, palette: palette)
      }
    }
    .padding(.horizontal, 4)
    .padding(.vertical, 2)
  }
}

struct WeekDots: View {
  let days: [Bool]
  let color: Color
  let dot: CGFloat
  /// 쉬는 요일 (0=일 ~ 6=토)
  var restDays: [Int]? = nil
  let palette: MoaPalette

  var body: some View {
    HStack(spacing: max(1.5, dot * 0.28)) {
      ForEach(Array(days.enumerated()), id: \.offset) { index, done in
        // 월=0 … 일=6 → 일=0 … 토=6. 쉬는 날(안 함)은 테두리 없는 옅은 칸
        let resting = !done && (restDays?.contains((index + 1) % 7) ?? false)
        let empty = palette.isDark ? palette.emptyCell : Color.clear
        RoundedRectangle(cornerRadius: dot * 0.35)
          .strokeBorder(done ? color : (palette.isDark || resting ? Color.clear : palette.hairline), lineWidth: 1)
          .background(RoundedRectangle(cornerRadius: dot * 0.35).fill(done ? color : (resting ? palette.futureCell : empty)))
          .frame(width: dot, height: dot)
      }
    }
  }
}

/// 칸 여러 개를 Path 하나로 그린다.
/// 위젯은 뷰 개수가 많으면(월간 18개 × 31칸, 연간 8개 × 371칸) 그리기에 실패해 이전 화면에 머문다.
/// 그래서 칸마다 뷰를 만들지 않고 색별로 모양 하나씩만 만든다.
struct TileGridShape: Shape {
  /// (열, 줄) 위치
  let positions: [(Int, Int)]
  let columns: Int
  let rows: Int
  let maxSide: CGFloat
  let gapRatio: CGFloat
  let minGap: CGFloat

  static func layout(width: CGFloat, columns: Int, maxSide: CGFloat, gapRatio: CGFloat, minGap: CGFloat)
    -> (side: CGFloat, gap: CGFloat)
  {
    let count = CGFloat(max(columns, 1))
    if gapRatio > 0 {
      let side = max(1, min(maxSide, width / (count + (count - 1) * gapRatio)))
      return (side, max(minGap, side * gapRatio))
    }
    let side = max(1.5, min(maxSide, (width - (count - 1) * minGap) / count))
    return (side, minGap)
  }

  func path(in rect: CGRect) -> Path {
    let (side, gap) = Self.layout(width: rect.width, columns: columns, maxSide: maxSide, gapRatio: gapRatio, minGap: minGap)
    let radius = max(0.5, side * 0.28)
    var path = Path()
    for (c, r) in positions where c < columns && r < rows {
      let origin = CGPoint(x: rect.minX + CGFloat(c) * (side + gap), y: rect.minY + CGFloat(r) * (side + gap))
      path.addRoundedRect(in: CGRect(origin: origin, size: CGSize(width: side, height: side)),
                          cornerSize: CGSize(width: radius, height: radius))
    }
    return path
  }
}

/// '오늘 5/8 이상' · '오늘 2/1 이하 · 초과' — 미만 기본 글자색, 달성 루틴 색, 초과 빨강
struct DailyLine: View {
  let today: Int
  let target: Int
  let atMost: Bool
  let color: Color
  let palette: MoaPalette

  var body: some View {
    let over = atMost && today > target
    let reached = atMost ? !over : today >= target
    let number = over ? palette.danger : (reached ? color : palette.label)
    (Text("오늘 ").foregroundStyle(palette.secondary)
      + Text("\(today)/\(target)").bold().foregroundStyle(number)
      + Text(atMost ? (over ? " 이하 · 초과" : " 이하") : " 이상")
        .foregroundStyle(over ? palette.danger : palette.secondary))
      .font(.system(size: 9.5).monospacedDigit())
      .lineLimit(1)
  }
}

/// 덜 한 날: 칸 아래부터 횟수/목표 만큼만 채운 사각형 (칸 크기는 TileGridShape 와 같은 계산)
struct PartialTileShape: Shape {
  let parts: [(Int, Int, CGFloat)]
  let columns: Int
  let rows: Int
  let maxSide: CGFloat
  var gap: CGFloat = 1

  func path(in rect: CGRect) -> Path {
    let (side, gap) = TileGridShape.layout(width: rect.width, columns: columns, maxSide: maxSide, gapRatio: 0, minGap: gap)
    var path = Path()
    for (c, r, fraction) in parts where c < columns && r < rows && fraction > 0 {
      let h = max(1, side * min(1, fraction))
      let origin = CGPoint(x: rect.minX + CGFloat(c) * (side + gap),
                           y: rect.minY + CGFloat(r) * (side + gap) + side - h)
      let radius = min(max(0.5, side * 0.28), h / 2)
      path.addRoundedRect(in: CGRect(origin: origin, size: CGSize(width: side, height: h)),
                          cornerSize: CGSize(width: radius, height: radius))
    }
    return path
  }
}

/// 이번 달 1일~말일을 작은 정사각형 (기본 16열 × 2줄, 소형 11열 × 3줄) 으로 접어 그린다.
/// 칸 폭은 주어진 너비에 맞춰 줄어든다. 오늘은 루틴 색 테두리.
struct MonthTiles: View {
  let cells: [MoaMonthCell]
  let color: Color
  let columns: Int
  let rows: Int
  let cell: CGFloat
  /// 쉬는 요일 (0=일 ~ 6=토) — 안 한 쉬는 날은 미래 칸처럼 옅게
  var restDays: [Int]? = nil
  let palette: MoaPalette
  /// 하루 목표 횟수 루틴: 덜 한 날은 채운 만큼, '이하'를 넘긴 날은 빨간 테두리
  var daily: MoaCounted? = nil
  /// 오늘 횟수 (위젯에서 누른 것까지) — 오늘 칸은 스냅샷 칸 대신 이 값을 쓴다
  var todayCount: Int = 0

  private func countOf(_ day: MoaMonthCell) -> Int { day.isToday ? todayCount : (day.count ?? 0) }

  private func isOver(_ day: MoaMonthCell) -> Bool {
    guard let daily, daily.mode == "atMost", !day.isFuture else { return false }
    return countOf(day) > (daily.target ?? 1)
  }

  private var partial: PartialTileShape {
    var parts: [(Int, Int, CGFloat)] = []
    if let daily, daily.mode != "atMost" {
      let target = CGFloat(max(1, daily.target ?? 1))
      for (index, day) in cells.enumerated() where !day.done && !day.isFuture && countOf(day) > 0 {
        parts.append((index % columns, index / columns, CGFloat(countOf(day)) / target))
      }
    }
    return PartialTileShape(parts: parts, columns: columns, rows: rows, maxSide: cell)
  }

  private func shape(_ include: (MoaMonthCell) -> Bool) -> TileGridShape {
    var positions: [(Int, Int)] = []
    for (index, day) in cells.enumerated() where include(day) {
      positions.append((index % columns, index / columns))
    }
    return TileGridShape(positions: positions, columns: columns, rows: rows, maxSide: cell, gapRatio: 0, minGap: 1)
  }

  /// 1일의 요일 (0=일 ~ 6=토) — 칸마다 날짜를 읽지 않고 첫 칸에서 한 번만 구한다
  private var firstWeekday: Int? {
    guard let restDays, !restDays.isEmpty, let first = cells.first, let key = first.dateKey,
      let weekday = MoaDate.sundayWeekday(ofKey: key)
    else { return nil }
    return ((weekday - (first.day - 1)) % 7 + 7) % 7
  }

  @Environment(\.widgetRenderingMode) private var renderingMode

  var body: some View {
    let gap: CGFloat = 1
    // 틴트·투명 홈 화면은 색이 한 가지로 바뀌므로 빈 칸을 흰색 섞인 칸으로 둔다.
    let tinted = renderingMode != .fullColor
    let start = firstWeekday
    let rest: (MoaMonthCell) -> Bool = { day in
      guard let start, let restDays else { return false }
      return restDays.contains((start + day.day - 1) % 7)
    }
    ZStack(alignment: .topLeading) {
      shape { !$0.done && !$0.isFuture && !rest($0) }.fill(tinted ? Color.white.opacity(0.25) : palette.emptyCell)
      shape { !$0.done && ($0.isFuture || rest($0)) }.fill(tinted ? Color.white.opacity(0.1) : palette.futureCell)
      shape { $0.done }.fill(color)
      if daily != nil {
        partial.fill(color)
        shape { isOver($0) }.fill(palette.danger.opacity(0.25))
        shape { isOver($0) }.stroke(palette.danger, lineWidth: 1)
      }
      shape { $0.isToday && !isOver($0) }.stroke(color, lineWidth: 1)
    }
    .frame(maxWidth: CGFloat(columns) * cell + CGFloat(columns - 1) * gap, alignment: .leading)
    .frame(height: CGFloat(rows) * cell + CGFloat(rows - 1) * gap)
    .frame(maxWidth: .infinity, alignment: .leading)
  }
}

/// 올해 잔디 (주 × 요일)
struct YearGrass: View {
  let weeks: [MoaYearWeek]
  let color: Color
  /// 쉬는 요일 (0=일 ~ 6=토) — 안 한 쉬는 날은 미래 칸처럼 옅게
  var restDays: [Int]? = nil
  let palette: MoaPalette

  /// 줄(월=0 … 일=6)과 칸 → 포함 여부
  private func shape(_ include: (MoaYearDay, Bool) -> Bool) -> TileGridShape {
    var positions: [(Int, Int)] = []
    for (w, week) in weeks.enumerated() {
      for (d, day) in week.days.enumerated() {
        let rest = restDays?.contains((d + 1) % 7) ?? false
        if day.inYear && include(day, rest) { positions.append((w, d)) }
      }
    }
    return TileGridShape(positions: positions, columns: max(weeks.count, 1), rows: 7, maxSide: 5, gapRatio: 0.22, minGap: 0.5)
  }

  @Environment(\.widgetRenderingMode) private var renderingMode

  var body: some View {
    let tinted = renderingMode != .fullColor
    ZStack(alignment: .topLeading) {
      shape { day, rest in !day.done && !day.isFuture && !rest }.fill(tinted ? Color.white.opacity(0.25) : palette.emptyCell)
      shape { day, rest in !day.done && (day.isFuture || rest) }.fill(tinted ? Color.white.opacity(0.1) : palette.futureCell)
      shape { day, _ in day.done }.fill(color)
    }
    .frame(height: 7 * 5 + 6 * 1.1)
  }
}

struct MoaStatsWidget: Widget {
  let kind = "MoaStats"

  var body: some WidgetConfiguration {
    AppIntentConfiguration(kind: kind, intent: StatsConfigIntent.self, provider: MoaStatsProvider()) { entry in
      StatsWidgetView(entry: entry)
    }
    .configurationDisplayName("달성률")
    .description("주·월·연 중 기간을 위젯마다 고를 수 있어요. 루틴을 누르면 오늘 체크가 올라가요.")
    .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
    .contentMarginsDisabled()
  }
}

/// 기간이 정해진 달성률 위젯 — 위젯 추가 목록에 주·월·연이 각각 따로 보인다.
struct MoaFixedPeriodProvider: TimelineProvider {
  let period: String

  func placeholder(in context: Context) -> MoaEntry {
    MoaEntry(date: Date(), snapshot: nil, period: period)
  }

  func getSnapshot(in context: Context, completion: @escaping (MoaEntry) -> Void) {
    completion(MoaEntry(date: Date(), snapshot: MoaStore.load(), period: period))
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<MoaEntry>) -> Void) {
    let now = Date()
    let snapshot = MoaStore.load()
    let midnight = MoaDate.nextMidnight(after: now)
    completion(Timeline(
      entries: [MoaEntry(date: now, snapshot: snapshot, period: period),
                MoaEntry(date: midnight, snapshot: snapshot, period: period)],
      policy: MoaStore.retryPolicy(snapshot, now: now)
    ))
  }
}

private func periodStatsConfiguration(
  kind: String, period: String, name: String, families: [WidgetFamily]
) -> some WidgetConfiguration {
  StaticConfiguration(kind: kind, provider: MoaFixedPeriodProvider(period: period)) { entry in
    UnifiedWidgetView(entry: entry, kind: MoaKind(rawValue: period) ?? .week)
  }
  .configurationDisplayName(name)
  .description("루틴을 누르면 오늘 체크가 올라가요.")
  .supportedFamilies(families)
  .contentMarginsDisabled()
}

struct MoaWeekWidget: Widget {
  var body: some WidgetConfiguration {
    periodStatsConfiguration(kind: "MoaStatsWeek", period: "week", name: "이번 주 달성",
                             families: moaFamilies())
  }
}

struct MoaMonthWidget: Widget {
  var body: some WidgetConfiguration {
    periodStatsConfiguration(kind: "MoaStatsMonth", period: "month", name: "이번 달 달성",
                             families: moaFamilies())
  }
}

struct MoaYearWidget: Widget {
  var body: some WidgetConfiguration {
    periodStatsConfiguration(kind: "MoaStatsYear", period: "year", name: "올해 달성",
                             families: moaFamilies())
  }
}

// MARK: - 번들

@main
struct MoaWidgetBundle: WidgetBundle {
  var body: some Widget {
    MoaTodayWidget()
    MoaWeekWidget()
    MoaMonthWidget()
    MoaYearWidget()
    if #available(iOS 18.0, *) {
      MoaLiveActivityWidget()
      // 제어 센터·잠금화면 버튼, watchOS 26 애플워치 제어 센터/스마트 스택
      MoaRoutineControl()
    }
  }
}


/// 토스페이스 이모지 서체 (노션 1-8) — TossFaceFontMac.ttf 를 한 번 등록해 쓴다.
/// 서체 파일은 앱 번들에만 한 벌 들어 있다 (expo-font 플러그인, app.json). 위젯 확장은
/// 앱 번들 안(PlugIns/*.appex)에 있으므로 두 단계 위의 앱 번들에서 읽는다 — 12.7MB 중복 제거.
/// 찾지 못하거나 등록에 실패하면 시스템(애플) 이모지로 그린다.
/// 저작권 안내: https://toss.im/tossface/copyright
enum MoaEmoji {
  private static let postScriptName = "TossFaceFontMac"

  private static var fontURL: URL? {
    let appBundle = Bundle.main.bundleURL.deletingLastPathComponent().deletingLastPathComponent()
    let shared = appBundle.appendingPathComponent("TossFaceFontMac.ttf")
    if FileManager.default.fileExists(atPath: shared.path) { return shared }
    return Bundle.main.url(forResource: "TossFaceFontMac", withExtension: "ttf")
  }

  private static let registered: Bool = {
    guard let url = fontURL else { return false }
    var error: Unmanaged<CFError>?
    if CTFontManagerRegisterFontsForURL(url as CFURL, .process, &error) { return true }
    // 이미 등록돼 있으면(같은 프로세스에서 두 번째) 오류가 나도 쓸 수 있다
    return UIFont(name: postScriptName, size: 12) != nil
  }()

  static func font(size: CGFloat) -> Font {
    registered ? .custom(postScriptName, fixedSize: size) : .system(size: size)
  }
}
