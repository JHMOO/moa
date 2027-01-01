import ActivityKit
import ExpoModulesCore
import WidgetKit

/// 앱 ↔ 홈 화면 위젯(WidgetKit) 데이터 통로.
///
/// 둘 다 App Group 의 UserDefaults 를 쓴다.
///   앱 → 위젯 : `widget_snapshot`          (위젯 스냅샷 v3 JSON)
///   위젯 → 앱 : `widget_pending.<uuid>`     (위젯에서 누른 체크 한 건씩)
///
/// 체크를 한 건씩 다른 키로 두기 때문에, 앱이 읽고 지우는 사이에
/// 위젯이 새 체크를 써도 사라지지 않는다.
///
/// AltStore·SideStore 로 설치하면 App Group id 가 계정에 맞게 바뀌고,
/// AltStore 는 바뀐 id 를 Info.plist 의 `ALTAppGroups` 에, SideStore 는 서명 프로필에만 둔다. 둘 다 본다.
enum MoaAppGroup {
  static let fallback = "group.com.jhmo.dailyroutine"
  static let snapshotKey = "widget_snapshot"
  static let pendingPrefix = "widget_pending."

  /// 프로세스당 한 번만 계산한다 (프로필 파일 읽기 줄이기)
  static let identifier: String = resolveGroup(bundles: [Bundle.main], fallback: fallback)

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

  static var isAvailable: Bool {
    FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: identifier) != nil
  }

  static var defaults: UserDefaults? {
    isAvailable ? UserDefaults(suiteName: identifier) : nil
  }

  /// UserDefaults 는 앱과 위젯 프로세스가 같은 키를 번갈아 쓰면 한쪽이 오래된 값을 볼 때가 있어,
  /// 스냅샷과 위젯 체크는 App Group 폴더의 파일로 주고받는다.
  static var container: URL? {
    FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: identifier)
  }

  static var snapshotURL: URL? { container?.appendingPathComponent("widget_snapshot.json") }

  /// 오늘 위젯 전용 작은 파일 — setSnapshot 이 전체 스냅샷에서 오늘 표시용 키만 떼어 함께 쓴다.
  static var todayURL: URL? { container?.appendingPathComponent("widget_today.json") }

  /// 잠긴 화면(오늘 보기)에서도 위젯이 읽고 쓸 수 있게, 예전에 만든 파일·폴더의 보호 등급을
  /// '처음 잠금 해제 후 접근 가능'으로 낮춘다. 새로 쓰는 파일은 쓸 때 같은 등급을 준다.
  static func relaxProtection() {
    guard let container else { return }
    let manager = FileManager.default
    let attrs: [FileAttributeKey: Any] = [.protectionKey: FileProtectionType.completeUntilFirstUserAuthentication]
    let pending = container.appendingPathComponent("widget_pending", isDirectory: true)
    var urls = [container, pending] + ["widget_snapshot.json", "widget_today.json"].map { container.appendingPathComponent($0) }
    urls += (try? manager.contentsOfDirectory(at: pending, includingPropertiesForKeys: nil)) ?? []
    for url in urls where manager.fileExists(atPath: url.path) {
      try? manager.setAttributes(attrs, ofItemAtPath: url.path)
    }
  }

  static var pendingFolder: URL? {
    guard let url = container?.appendingPathComponent("widget_pending", isDirectory: true) else { return nil }
    try? FileManager.default.createDirectory(
      at: url, withIntermediateDirectories: true,
      attributes: [.protectionKey: FileProtectionType.completeUntilFirstUserAuthentication])
    return url
  }
}

public class MoaWidgetModule: Module {
  public func definition() -> ModuleDefinition {
    Name("MoaWidget")

    Function("isAvailable") { () -> Bool in
      MoaAppGroup.isAvailable
    }

    Function("setSnapshot") { (json: String) in
      MoaAppGroup.relaxProtection()
      if let url = MoaAppGroup.snapshotURL, let data = json.data(using: .utf8) {
        try? data.write(to: url, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
        // 오늘 위젯이 연간 잔디까지 든 전체 스냅샷을 읽지 않도록, 오늘 표시용 키만 떼어 둔다.
        // 실패하면 위젯 쪽이 전체 스냅샷으로 폴백하므로 조용히 넘어간다.
        if let todayURL = MoaAppGroup.todayURL,
          let root = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any]
        {
          var today: [String: Any] = [:]
          for key in ["todayKey", "statsDayKey", "weekStart", "themeMode", "theme", "accentLight", "accentDark", "today", "counted", "live"] {
            if let value = root[key] { today[key] = value }
          }
          if today["today"] != nil, let todayData = try? JSONSerialization.data(withJSONObject: today) {
            try? todayData.write(to: todayURL, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
          }
        }
      }
      // 예전 위젯이 읽던 자리도 비워 둔다 (파일을 먼저 읽는다).
      MoaAppGroup.defaults?.removeObject(forKey: MoaAppGroup.snapshotKey)
      // 예전 점검용 빌드가 남긴 widget_debug.json 은 더 쓰지 않으므로 지운다.
      if let debugURL = MoaAppGroup.container?.appendingPathComponent("widget_debug.json"),
        FileManager.default.fileExists(atPath: debugURL.path)
      {
        try? FileManager.default.removeItem(at: debugURL)
      }
      // 앱이 새 스냅샷을 쓸 때는 오늘·달성률·테마·표시 루틴 중 무엇이 바뀌었는지
      // 이 모듈에서는 알 수 없고, 앱 쪽(TS)이 내용이 같으면 쓰기 자체를 건너뛰므로
      // 여기서는 전체 새로고침을 유지한다. (위젯 탭 경로는 ToggleRoutineIntent 가
      // 눌린 종류만 새로고침한다)
      WidgetCenter.shared.reloadAllTimelines()
      // 루틴 체크 제어(제어 센터·잠금화면·애플워치)도 앱에서 바꾼 체크를 따라가게 한다
      if #available(iOS 18.0, *) {
        ControlCenter.shared.reloadAllControls()
      }
      // 실시간 현황(잠금화면·워치)도 앱의 새 상태로 맞춘다
      if #available(iOS 16.2, *), let data = json.data(using: .utf8),
        let root = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any]
      {
        Task { await MoaLive.refreshAll(root: root) }
      }
    }

    /// 실시간 현황 상태 — {"supported":bool,"enabled":bool,"routineId":string|null,"running":bool}
    Function("liveActivityInfo") { () -> String in
      var info: [String: Any] = ["supported": false, "enabled": false, "running": false]
      if #available(iOS 18.0, *) {
        info["supported"] = true
        info["enabled"] = ActivityAuthorizationInfo().areActivitiesEnabled
        let running = Activity<MoaActivityAttributes>.activities.first {
          $0.activityState == .active || $0.activityState == .stale
        }
        info["running"] = running != nil
        if let id = running?.content.state.routineId
          ?? MoaAppGroup.defaults?.string(forKey: MoaLive.routineKey)
        {
          info["routineId"] = id
        }
      }
      guard let out = try? JSONSerialization.data(withJSONObject: info),
        let text = String(data: out, encoding: .utf8)
      else { return "{}" }
      return text
    }

    /// 루틴 하나를 실시간 현황으로 띄운다 (앞서 띄운 것은 끝낸다). 앱이 앞에 있을 때만 된다.
    Function("startLiveActivity") { (routineId: String) -> Bool in
      guard #available(iOS 18.0, *) else { return false }
      MoaAppGroup.defaults?.set(routineId, forKey: MoaLive.routineKey)
      return MoaLiveBridge.start(routineId: routineId)
    }

    /// 실시간 현황을 끄고, 다시 켜지 않도록 고른 루틴도 지운다.
    Function("endLiveActivity") { () in
      MoaAppGroup.defaults?.removeObject(forKey: MoaLive.routineKey)
      if #available(iOS 16.2, *) {
        Task {
          for activity in Activity<MoaActivityAttributes>.activities {
            await activity.end(nil, dismissalPolicy: .immediate)
          }
        }
      }
    }

    /// 앱을 열 때: 고른 루틴이 있는데 활동이 끝나 있으면(8시간 제한·날짜 넘김) 다시 띄운다.
    Function("resumeLiveActivity") { () -> Bool in
      guard #available(iOS 18.0, *),
        let routineId = MoaAppGroup.defaults?.string(forKey: MoaLive.routineKey)
      else { return false }
      let today = MoaLive.dayKey(Date())
      let alive = Activity<MoaActivityAttributes>.activities.contains {
        $0.activityState == .active && $0.content.state.routineId == routineId
          && $0.content.state.dayKey == today
      }
      if alive { return true }
      return MoaLiveBridge.start(routineId: routineId)
    }

    /// 점검용(설정 › 개발자 정보): 앱이 쓴 스냅샷의 크기·기간을 한 줄 JSON 으로.
    Function("debugInfo") { () -> String in
      var info: [String: Any] = ["group": MoaAppGroup.identifier, "container": MoaAppGroup.container != nil]
      if let url = MoaAppGroup.snapshotURL, let data = try? Data(contentsOf: url) {
        info["bytes"] = data.count
        if let root = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any],
          let stats = root["stats"] as? [String: Any]
        {
          info["period"] = stats["period"]
          info["stats"] = (stats["allItems"] as? [Any])?.count ?? (stats["items"] as? [Any])?.count ?? -1
        }
      } else {
        info["bytes"] = -1
      }
      guard let out = try? JSONSerialization.data(withJSONObject: info, options: [.sortedKeys]),
        let text = String(data: out, encoding: .utf8)
      else { return "{}" }
      return text
    }

    /// 위젯에서 누른 체크를 모두 꺼내 JSON 배열 문자열로 돌려주고 지운다.
    Function("drainPending") { () -> String in
      guard let defaults = MoaAppGroup.defaults else { return "[]" }
      var items: [Any] = []
      let manager = FileManager.default
      if let folder = MoaAppGroup.pendingFolder,
        let files = try? manager.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil)
      {
        for file in files where file.pathExtension == "json" {
          if let data = try? Data(contentsOf: file),
            let object = try? JSONSerialization.jsonObject(with: data)
          {
            items.append(object)
          }
          try? manager.removeItem(at: file)
        }
      }
      for (key, value) in defaults.dictionaryRepresentation()
      where key.hasPrefix(MoaAppGroup.pendingPrefix) {
        if let raw = value as? String,
          let data = raw.data(using: .utf8),
          let object = try? JSONSerialization.jsonObject(with: data)
        {
          items.append(object)
        }
        defaults.removeObject(forKey: key)
      }
      guard let data = try? JSONSerialization.data(withJSONObject: items),
        let text = String(data: data, encoding: .utf8)
      else { return "[]" }
      return text
    }
  }
}

@available(iOS 18.0, *)
enum MoaLiveBridge {
  static func start(routineId: String) -> Bool {
    guard ActivityAuthorizationInfo().areActivitiesEnabled else { return false }
    var root: [String: Any]? = nil
    if let url = MoaAppGroup.snapshotURL, let data = try? Data(contentsOf: url) {
      root = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any]
    }
    let now = Date()
    guard let root, let state = MoaLive.state(root: root, routineId: routineId, now: now) else {
      return false
    }
    let old = Activity<MoaActivityAttributes>.activities
    Task {
      for activity in old { await activity.end(nil, dismissalPolicy: .immediate) }
    }
    do {
      _ = try Activity.request(
        attributes: MoaActivityAttributes(),
        content: ActivityContent(state: state, staleDate: MoaLive.nextMidnight(after: now)),
        pushType: nil
      )
      return true
    } catch {
      return false
    }
  }
}
