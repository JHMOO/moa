import ActivityKit
import AppIntents
import SwiftUI
import WidgetKit

// MARK: - 실시간 현황 (Live Activity)
// 잠금화면·다이내믹 아일랜드, 그리고 애플워치 스마트 스택(.small)에 루틴 하나를 띄운다.
// 워치에서는 화면을 누르거나 더블 탭(엄지·검지 두 번, 체크 원 버튼)으로 바로 체크한다.

@available(iOS 18.0, *)
struct MoaLiveActivityWidget: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: MoaActivityAttributes.self) { context in
      MoaLiveView(state: context.state)
    } dynamicIsland: { context in
      DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          Text(context.state.emoji).font(.system(size: 26))
        }
        DynamicIslandExpandedRegion(.center) {
          Text(context.state.title)
            .font(.system(size: 15, weight: .semibold))
            .lineLimit(1)
        }
        DynamicIslandExpandedRegion(.trailing) {
          MoaLiveButton(state: context.state, size: 34)
        }
        DynamicIslandExpandedRegion(.bottom) {
          MoaLiveProgress(state: context.state)
        }
      } compactLeading: {
        Text(context.state.emoji)
      } compactTrailing: {
        Text(MoaLiveText.short(context.state))
          .font(.system(size: 13, weight: .semibold).monospacedDigit())
          .foregroundStyle(MoaLiveText.isOver(context.state) ? Color.red : Color(hex: context.state.color))
      } minimal: {
        Text(context.state.emoji)
      }
    }
    .supplementalActivityFamilies([.small])
  }
}

enum MoaLiveText {
  static func isOver(_ state: MoaActivityAttributes.ContentState) -> Bool {
    state.mode == "atMost" && state.count > state.target
  }

  /// 짧은 상태 — 다이내믹 아일랜드 오른쪽
  static func short(_ state: MoaActivityAttributes.ContentState) -> String {
    if state.mode == "check" { return state.done ? "완료" : "—" }
    return "\(state.count)/\(state.target)"
  }

  /// 한 줄 상태 — 이름 아래
  static func line(_ state: MoaActivityAttributes.ContentState) -> String {
    switch state.mode {
    case "atLeast": return "\(state.count)/\(state.target)회 이상"
    case "atMost": return isOver(state) ? "\(state.count)/\(state.target)회 초과" : "\(state.count)/\(state.target)회 이하"
    default: return state.done ? "오늘 완료" : "아직 안 했어요"
    }
  }
}

@available(iOS 18.0, *)
struct MoaLiveView: View {
  @Environment(\.activityFamily) private var family
  let state: MoaActivityAttributes.ContentState

  var body: some View {
    if family == .small {
      // 애플워치 스마트 스택
      // 뒤: 카드 전체 버튼(어디를 눌러도 체크, 'iPhone에서 열기' 시트 방지)
      // 앞: +1/체크 원 버튼에만 더블 탭(primaryAction)을 붙인다.
      // 화면 전체 크기 버튼에 붙이면 워치가 위젯 자체 탭으로 처리해 전체 화면이 열린다.
      ZStack {
        Button(intent: ToggleActivityIntent(routineId: state.routineId)) {
          Color.clear
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityHidden(true)

        HStack(spacing: 8) {
          Text(state.emoji).font(.system(size: 22))
            .allowsHitTesting(false)
          VStack(alignment: .leading, spacing: 2) {
            Text(state.title)
              .font(.system(size: 14, weight: .semibold))
              .lineLimit(1)
            Text(MoaLiveText.line(state))
              .font(.system(size: 12, weight: .medium).monospacedDigit())
              .foregroundStyle(MoaLiveText.isOver(state) ? Color.red : Color.secondary)
              .lineLimit(1)
          }
          .allowsHitTesting(false)
          Spacer(minLength: 4)
            .allowsHitTesting(false)
          MoaLiveButton(state: state, size: 36, primary: true)
        }
        .padding(.horizontal, 4)
      }
    } else {
      // 잠금화면
      HStack(spacing: 12) {
        Text(state.emoji)
          .font(MoaEmoji.font(size: 30))
        VStack(alignment: .leading, spacing: 6) {
          Text(state.title)
            .font(.system(size: 16, weight: .semibold))
            .lineLimit(1)
          MoaLiveProgress(state: state)
        }
        Spacer(minLength: 8)
        MoaLiveButton(state: state, size: 40)
      }
      .padding(16)
    }
  }
}

/// 체크 버튼 — 일반 루틴은 완료/해제, 횟수 루틴은 +1
@available(iOS 18.0, *)
struct MoaLiveButton: View {
  let state: MoaActivityAttributes.ContentState
  let size: CGFloat
  /// 워치 더블 탭(primaryAction)을 이 버튼에 건다
  var primary: Bool = false

  var body: some View {
    Button(intent: ToggleActivityIntent(routineId: state.routineId)) {
      MoaLiveBadge(state: state, size: size)
    }
    .buttonStyle(.plain)
    .handGestureShortcut(.primaryAction, isEnabled: primary)
    .accessibilityLabel(state.mode == "check" ? "\(state.title) 체크" : "\(state.title) 1회 더하기")
  }
}

/// 체크 원 (✓ 또는 +1)
@available(iOS 18.0, *)
struct MoaLiveBadge: View {
  let state: MoaActivityAttributes.ContentState
  let size: CGFloat

  var body: some View {
    let tint = Color(hex: state.color)
    ZStack {
      Circle()
        .fill(state.done && state.mode == "check" ? tint : tint.opacity(0.2))
      if state.mode == "check" {
        Image(systemName: "checkmark")
          .font(.system(size: size * 0.42, weight: .bold))
          .foregroundStyle(state.done ? Color.white : tint)
      } else {
        Text("+1")
          .font(.system(size: size * 0.36, weight: .bold).monospacedDigit())
          .foregroundStyle(MoaLiveText.isOver(state) ? Color.red : tint)
      }
    }
    .frame(width: size, height: size)
  }
}

/// 한 줄 진행 — 횟수 루틴은 칸 막대 + 숫자, 일반 루틴은 글자만
@available(iOS 18.0, *)
struct MoaLiveProgress: View {
  let state: MoaActivityAttributes.ContentState

  var body: some View {
    let over = MoaLiveText.isOver(state)
    let tint = Color(hex: state.color)
    HStack(spacing: 8) {
      if state.mode != "check" {
        let total = max(1, state.mode == "atMost" ? max(state.target, state.count) : state.target)
        let shown = min(total, 10)
        let filled = total <= 10 ? state.count : Int((Double(min(state.count, total)) / Double(total) * 10).rounded())
        HStack(spacing: 2) {
          ForEach(0..<shown, id: \.self) { index in
            Capsule()
              .fill(index < filled ? (over ? Color.red : tint) : Color.secondary.opacity(0.25))
              .frame(height: 5)
          }
        }
        .frame(maxWidth: 140)
      }
      Text(MoaLiveText.line(state))
        .font(.system(size: 12, weight: .semibold).monospacedDigit())
        .foregroundStyle(over ? Color.red : Color.secondary)
        .lineLimit(1)
    }
  }
}
