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
/// 바뀐 id 는 Info.plist 의 `ALTAppGroups` 에 들어간다. 그래서 그 값을 먼저 쓴다.
enum MoaAppGroup {
  static let fallback = "group.com.jhmo.dailyroutine"
  static let snapshotKey = "widget_snapshot"
  static let pendingPrefix = "widget_pending."

  static var identifier: String {
    if let groups = Bundle.main.object(forInfoDictionaryKey: "ALTAppGroups") as? [String],
      let first = groups.first(where: { $0.contains("dailyroutine") }) ?? groups.first
    {
      return first
    }
    return fallback
  }

  static var isAvailable: Bool {
    FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: identifier) != nil
  }

  static var defaults: UserDefaults? {
    isAvailable ? UserDefaults(suiteName: identifier) : nil
  }
}

public class MoaWidgetModule: Module {
  public func definition() -> ModuleDefinition {
    Name("MoaWidget")

    Function("isAvailable") { () -> Bool in
      MoaAppGroup.isAvailable
    }

    Function("setSnapshot") { (json: String) in
      guard let defaults = MoaAppGroup.defaults else { return }
      defaults.set(json, forKey: MoaAppGroup.snapshotKey)
      WidgetCenter.shared.reloadAllTimelines()
    }

    /// 위젯에서 누른 체크를 모두 꺼내 JSON 배열 문자열로 돌려주고 지운다.
    Function("drainPending") { () -> String in
      guard let defaults = MoaAppGroup.defaults else { return "[]" }
      var items: [Any] = []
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
