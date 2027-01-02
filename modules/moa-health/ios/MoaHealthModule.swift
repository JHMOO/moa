import ExpoModulesCore
import HealthKit

/// 건강 앱(HealthKit) 통로 — 루틴 자동 완료(읽기)와, 물 마시기 체크 기록(쓰기).
///
/// 쓰기는 물(dietaryWater) 하나뿐이고, 사용자가 루틴에서 '체크할 때 건강 앱에 물 기록'을
/// 켰을 때만 쓰기 권한을 묻는다 (requestWriteAuthorization).
///
/// 하루(`YYYY-MM-DD`, 기기 시간대) 합계만 읽는다.
///   steps    : 걸음 수
///   exercise : 운동하기 링(분)
///   water    : 물(mL)
///   mindful  : 마음챙김(분)
///   workout  : 운동 기록 전체(분)
///   stretch  : 유연성·요가·필라테스·심신 운동 기록(분)
/// 읽기 권한이 없거나 데이터가 없으면 0 이다 (HealthKit 은 읽기 거부 여부를 알려 주지 않는다).
public class MoaHealthModule: Module {
  private let store = HKHealthStore()

  private var readTypes: Set<HKObjectType> {
    var types: Set<HKObjectType> = [HKObjectType.workoutType()]
    if let t = HKQuantityType.quantityType(forIdentifier: .stepCount) { types.insert(t) }
    if let t = HKQuantityType.quantityType(forIdentifier: .appleExerciseTime) { types.insert(t) }
    if let t = HKQuantityType.quantityType(forIdentifier: .dietaryWater) { types.insert(t) }
    if let t = HKCategoryType.categoryType(forIdentifier: .mindfulSession) { types.insert(t) }
    return types
  }

  private var waterType: HKQuantityType? {
    HKQuantityType.quantityType(forIdentifier: .dietaryWater)
  }

  private static func parseISO(_ text: String) -> Date? {
    let withFraction = ISO8601DateFormatter()
    withFraction.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    if let date = withFraction.date(from: text) { return date }
    let plain = ISO8601DateFormatter()
    plain.formatOptions = [.withInternetDateTime]
    return plain.date(from: text)
  }

  public func definition() -> ModuleDefinition {
    Name("MoaHealth")

    Function("isAvailable") { () -> Bool in
      HKHealthStore.isHealthDataAvailable()
    }

    /// 권한 창을 띄운다. 결과는 "ok" 또는 실패 이유 (예: 설치 방식 때문에 HealthKit 권한이 빠진 경우)
    AsyncFunction("requestAuthorization") { (promise: Promise) in
      guard HKHealthStore.isHealthDataAvailable() else {
        promise.resolve("이 기기에서는 건강 앱을 쓸 수 없어요")
        return
      }
      self.store.requestAuthorization(toShare: nil, read: self.readTypes) { success, error in
        if let error = error {
          promise.resolve(error.localizedDescription)
        } else {
          promise.resolve(success ? "ok" : "권한 요청이 끝나지 않았어요")
        }
      }
    }

    /// 물 쓰기 권한(+ 기존 읽기 권한)을 묻는다. 이미 답했으면 창 없이 끝난다.
    AsyncFunction("requestWriteAuthorization") { (promise: Promise) in
      guard HKHealthStore.isHealthDataAvailable(), let water = self.waterType else {
        promise.resolve("이 기기에서는 건강 앱을 쓸 수 없어요")
        return
      }
      self.store.requestAuthorization(toShare: [water], read: self.readTypes) { success, error in
        if let error = error {
          promise.resolve(error.localizedDescription)
        } else {
          promise.resolve(success ? "ok" : "권한 요청이 끝나지 않았어요")
        }
      }
    }

    /// 물 `ml` mL 를 그 시각에 기록한다. 쓴 샘플의 UUID, 실패하면 빈 문자열.
    AsyncFunction("saveWater") { (ml: Double, dateISO: String, promise: Promise) in
      guard HKHealthStore.isHealthDataAvailable(), let water = self.waterType, ml > 0 else {
        promise.resolve("")
        return
      }
      let date = Self.parseISO(dateISO) ?? Date()
      let quantity = HKQuantity(unit: .literUnit(with: .milli), doubleValue: ml)
      let sample = HKQuantitySample(type: water, quantity: quantity, start: date, end: date)
      self.store.save(sample) { success, error in
        if success {
          promise.resolve(sample.uuid.uuidString)
        } else {
          NSLog("[MoaHealth] saveWater failed: \(error?.localizedDescription ?? "unknown")")
          promise.resolve("")
        }
      }
    }

    /// 이 앱이 쓴 물 샘플 하나를 UUID 로 지운다. 지웠으면 true.
    /// (HealthKit 은 다른 앱이 쓴 샘플은 지우게 두지 않는다)
    AsyncFunction("deleteSample") { (uuid: String, promise: Promise) in
      guard HKHealthStore.isHealthDataAvailable(), let water = self.waterType,
        let id = UUID(uuidString: uuid)
      else {
        promise.resolve(false)
        return
      }
      let predicate = HKQuery.predicateForObject(with: id)
      self.store.deleteObjects(of: water, predicate: predicate) { success, count, error in
        if !success {
          NSLog("[MoaHealth] deleteSample failed: \(error?.localizedDescription ?? "unknown")")
        }
        promise.resolve(success && count > 0)
      }
    }

    /// 앱 서명에 HealthKit 권한이 들어 있는지 (AltStore 가 빼면 false)
    /// 설치 프로필(embedded.mobileprovision)의 Entitlements 에 HealthKit 이 있는지 본다.
    /// 프로필이 없으면(시뮬레이터 등) true 로 본다.
    Function("hasEntitlement") { () -> Bool in
      guard let url = Bundle.main.url(forResource: "embedded", withExtension: "mobileprovision"),
        let data = try? Data(contentsOf: url),
        let text = String(data: data, encoding: .isoLatin1),
        let start = text.range(of: "<?xml"),
        let end = text.range(of: "</plist>")
      else { return true }
      let plistText = String(text[start.lowerBound..<end.upperBound])
      guard let plistData = plistText.data(using: .isoLatin1),
        let plist = try? PropertyListSerialization.propertyList(from: plistData, format: nil)
          as? [String: Any],
        let entitlements = plist["Entitlements"] as? [String: Any]
      else { return true }
      return (entitlements["com.apple.developer.healthkit"] as? Bool) ?? false
    }

    AsyncFunction("dayTotals") { (dateKey: String, promise: Promise) in
      guard HKHealthStore.isHealthDataAvailable(), let range = Self.dayRange(dateKey) else {
        promise.resolve([String: Double]())
        return
      }
      self.readTotals(start: range.0, end: range.1) { totals in
        promise.resolve(totals)
      }
    }
  }

  private static func dayRange(_ key: String) -> (Date, Date)? {
    let parts = key.split(separator: "-").compactMap { Int($0) }
    guard parts.count == 3 else { return nil }
    var comps = DateComponents()
    comps.year = parts[0]
    comps.month = parts[1]
    comps.day = parts[2]
    let calendar = Calendar.current
    guard let start = calendar.date(from: comps),
      let end = calendar.date(byAdding: .day, value: 1, to: start)
    else { return nil }
    return (start, end)
  }

  private func readTotals(start: Date, end: Date, done: @escaping ([String: Double]) -> Void) {
    let predicate = HKQuery.predicateForSamples(withStart: start, end: end, options: .strictStartDate)
    let group = DispatchGroup()
    let lock = NSLock()
    var totals: [String: Double] = [:]
    func set(_ key: String, _ value: Double) {
      lock.lock()
      totals[key] = value
      lock.unlock()
    }

    func sum(_ id: HKQuantityTypeIdentifier, _ unit: HKUnit, _ key: String) {
      guard let type = HKQuantityType.quantityType(forIdentifier: id) else { return }
      group.enter()
      let query = HKStatisticsQuery(
        quantityType: type, quantitySamplePredicate: predicate, options: .cumulativeSum
      ) { _, stats, _ in
        set(key, stats?.sumQuantity()?.doubleValue(for: unit) ?? 0)
        group.leave()
      }
      store.execute(query)
    }

    sum(.stepCount, .count(), "steps")
    sum(.appleExerciseTime, .minute(), "exercise")
    sum(.dietaryWater, .literUnit(with: .milli), "water")

    if let mindful = HKCategoryType.categoryType(forIdentifier: .mindfulSession) {
      group.enter()
      let query = HKSampleQuery(
        sampleType: mindful, predicate: predicate, limit: HKObjectQueryNoLimit, sortDescriptors: nil
      ) { _, samples, _ in
        let seconds = (samples ?? []).reduce(0.0) { $0 + $1.endDate.timeIntervalSince($1.startDate) }
        set("mindful", seconds / 60)
        group.leave()
      }
      store.execute(query)
    }

    group.enter()
    let workouts = HKSampleQuery(
      sampleType: HKObjectType.workoutType(), predicate: predicate, limit: HKObjectQueryNoLimit,
      sortDescriptors: nil
    ) { _, samples, _ in
      let list = (samples as? [HKWorkout]) ?? []
      let stretchTypes: Set<HKWorkoutActivityType> = [
        .flexibility, .yoga, .pilates, .mindAndBody, .cooldown,
      ]
      let all = list.reduce(0.0) { $0 + $1.duration }
      let stretch = list.filter { stretchTypes.contains($0.workoutActivityType) }
        .reduce(0.0) { $0 + $1.duration }
      set("workout", all / 60)
      set("stretch", stretch / 60)
      group.leave()
    }
    store.execute(workouts)

    group.notify(queue: .global()) { done(totals) }
  }
}
