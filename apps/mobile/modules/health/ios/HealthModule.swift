import ExpoModulesCore
import HealthKit

struct HealthReadOptions: Record {
  @Field var types: [String] = []
  @Field var start: Double = 0
  @Field var end: Double = 0
  @Field var interval: String = "day"
}

struct HealthWriteOptions: Record {
  @Field var type: String = ""
  @Field var value: Double? = nil
  @Field var start: Double = 0
  @Field var end: Double? = nil
  @Field var activity: String? = nil
  @Field var energyKcal: Double? = nil
  @Field var distanceMeters: Double? = nil
}

struct HealthQuantity {
  let identifier: HKQuantityTypeIdentifier
  let unit: HKUnit
  let total: Bool
  let scale: Double
  let decimals: Int

  var type: HKQuantityType { HKQuantityType(identifier) }
}

enum HealthCatalog {
  static let beatsPerMinute = HKUnit.count().unitDivided(by: .minute())

  static let quantities: [String: HealthQuantity] = [
    "steps": HealthQuantity(identifier: .stepCount, unit: .count(), total: true, scale: 1, decimals: 0),
    "distance": HealthQuantity(identifier: .distanceWalkingRunning, unit: .meter(), total: true, scale: 1, decimals: 0),
    "activeEnergy": HealthQuantity(identifier: .activeEnergyBurned, unit: .kilocalorie(), total: true, scale: 1, decimals: 0),
    "heartRate": HealthQuantity(identifier: .heartRate, unit: beatsPerMinute, total: false, scale: 1, decimals: 1),
    "restingHeartRate": HealthQuantity(identifier: .restingHeartRate, unit: beatsPerMinute, total: false, scale: 1, decimals: 1),
    "heartRateVariability": HealthQuantity(
      identifier: .heartRateVariabilitySDNN, unit: .secondUnit(with: .milli), total: false, scale: 1, decimals: 1),
    "weight": HealthQuantity(identifier: .bodyMass, unit: .gramUnit(with: .kilo), total: false, scale: 1, decimals: 1),
    "bodyFat": HealthQuantity(identifier: .bodyFatPercentage, unit: .percent(), total: false, scale: 100, decimals: 1),
    "water": HealthQuantity(identifier: .dietaryWater, unit: .literUnit(with: .milli), total: true, scale: 1, decimals: 0),
    "caffeine": HealthQuantity(identifier: .dietaryCaffeine, unit: .gramUnit(with: .milli), total: true, scale: 1, decimals: 0),
    "dietaryEnergy": HealthQuantity(identifier: .dietaryEnergyConsumed, unit: .kilocalorie(), total: true, scale: 1, decimals: 0),
    "protein": HealthQuantity(identifier: .dietaryProtein, unit: .gram(), total: true, scale: 1, decimals: 1),
    "carbohydrates": HealthQuantity(identifier: .dietaryCarbohydrates, unit: .gram(), total: true, scale: 1, decimals: 1),
    "fat": HealthQuantity(identifier: .dietaryFatTotal, unit: .gram(), total: true, scale: 1, decimals: 1),
  ]

  static let writableQuantities: Set<String> = [
    "steps", "distance", "activeEnergy", "heartRate", "weight", "bodyFat", "water", "caffeine", "dietaryEnergy",
    "protein", "carbohydrates", "fat",
  ]

  static let workoutDistances: [HKQuantityTypeIdentifier] = [
    .distanceWalkingRunning, .distanceCycling, .distanceSwimming,
  ]

  static let activities: [String: HKWorkoutActivityType] = [
    "running": .running,
    "walking": .walking,
    "cycling": .cycling,
    "swimming": .swimming,
    "hiking": .hiking,
    "yoga": .yoga,
    "strengthTraining": .traditionalStrengthTraining,
    "hiit": .highIntensityIntervalTraining,
    "elliptical": .elliptical,
    "rowing": .rowing,
    "dance": .cardioDance,
    "pilates": .pilates,
    "tennis": .tennis,
    "soccer": .soccer,
    "basketball": .basketball,
    "climbing": .climbing,
    "crossTraining": .crossTraining,
    "stairs": .stairClimbing,
    "coreTraining": .coreTraining,
    "mindAndBody": .mindAndBody,
    "other": .other,
  ]

  static let readActivityNames: [HKWorkoutActivityType: String] = {
    var names: [HKWorkoutActivityType: String] = [:]
    for (name, type) in activities { names[type] = name }
    names[.functionalStrengthTraining] = "strengthTraining"
    names[.socialDance] = "dance"
    names[.stairs] = "stairs"
    return names
  }()

  static func readTypes(_ names: [String]) -> Set<HKObjectType> {
    var types = Set<HKObjectType>()
    for name in names {
      if let quantity = quantities[name] { types.insert(quantity.type) }
      switch name {
      case "sleep": types.insert(HKCategoryType(.sleepAnalysis))
      case "mindfulMinutes": types.insert(HKCategoryType(.mindfulSession))
      case "workouts":
        types.insert(HKWorkoutType.workoutType())
        types.insert(HKQuantityType(.activeEnergyBurned))
        for distance in workoutDistances { types.insert(HKQuantityType(distance)) }
      default: break
      }
    }
    return types
  }

  static func shareTypes(_ names: [String]) -> Set<HKSampleType> {
    var types = Set<HKSampleType>()
    for name in names {
      if writableQuantities.contains(name), let quantity = quantities[name] { types.insert(quantity.type) }
      switch name {
      case "sleep": types.insert(HKCategoryType(.sleepAnalysis))
      case "mindfulMinutes": types.insert(HKCategoryType(.mindfulSession))
      case "workouts":
        types.insert(HKWorkoutType.workoutType())
        types.insert(HKQuantityType(.activeEnergyBurned))
        for distance in workoutDistances { types.insert(HKQuantityType(distance)) }
      default: break
      }
    }
    return types
  }

  static func workoutDistance(for activity: HKWorkoutActivityType) -> HKQuantityTypeIdentifier {
    switch activity {
    case .cycling: return .distanceCycling
    case .swimming: return .distanceSwimming
    default: return .distanceWalkingRunning
    }
  }
}

enum HealthModuleError: Error {
  case unavailable
  case encoding
}

final class HealthReader {
  private let store: HKHealthStore
  private let calendar = Calendar.current
  private let start: Date
  private let end: Date
  private let interval: String
  private let buckets: [DateInterval]

  init(store: HKHealthStore, options: HealthReadOptions) {
    self.store = store
    start = Date(timeIntervalSince1970: options.start / 1000)
    end = Date(timeIntervalSince1970: options.end / 1000)
    interval = options.interval
    buckets = HealthReader.buckets(
      interval: options.interval,
      start: Date(timeIntervalSince1970: options.start / 1000),
      end: Date(timeIntervalSince1970: options.end / 1000),
      calendar: Calendar.current
    )
  }

  static func buckets(interval: String, start: Date, end: Date, calendar: Calendar) -> [DateInterval] {
    let component: Calendar.Component
    switch interval {
    case "week": component = .weekOfYear
    case "month": component = .month
    case "day": component = .day
    default: return [DateInterval(start: start, end: end)]
    }
    guard var cursor = calendar.dateInterval(of: component, for: start)?.start else {
      return [DateInterval(start: start, end: end)]
    }
    var result: [DateInterval] = []
    while cursor < end, result.count < 400 {
      guard let next = calendar.date(byAdding: component, value: 1, to: cursor) else { break }
      result.append(DateInterval(start: cursor, end: next))
      cursor = next
    }
    return result.isEmpty ? [DateInterval(start: start, end: end)] : result
  }

  private var intervalComponents: DateComponents {
    switch interval {
    case "week": return DateComponents(day: 7)
    case "month": return DateComponents(month: 1)
    default: return DateComponents(day: 1)
    }
  }

  private func label(_ date: Date) -> String {
    let parts = calendar.dateComponents([.year, .month, .day], from: date)
    return String(format: "%04d-%02d-%02d", parts.year ?? 0, parts.month ?? 0, parts.day ?? 0)
  }

  private static func rounded(_ value: Double, _ decimals: Int) -> Double {
    let factor = pow(10, Double(decimals))
    return (value * factor).rounded() / factor
  }

  private static func json<T>(_ value: T?) -> Any {
    if let value { return value }
    return NSNull()
  }

  private static func minutes(_ seconds: TimeInterval) -> Int {
    Int((seconds / 60).rounded())
  }

  private func bucketIndex(_ date: Date) -> Int? {
    if let index = buckets.firstIndex(where: { $0.start <= date && date < $0.end }) { return index }
    if let last = buckets.last, date == last.end { return buckets.count - 1 }
    return nil
  }

  private func samplePredicate(from: Date? = nil, options: HKQueryOptions = []) -> NSPredicate {
    HKQuery.predicateForSamples(withStart: from ?? start, end: end, options: options)
  }

  private static func mergedDuration(_ intervals: [DateInterval]) -> TimeInterval {
    let sorted = intervals.sorted { $0.start < $1.start }
    guard var current = sorted.first else { return 0 }
    var total: TimeInterval = 0
    for interval in sorted.dropFirst() {
      if interval.start <= current.end {
        current = DateInterval(start: current.start, end: max(current.end, interval.end))
      } else {
        total += current.duration
        current = interval
      }
    }
    return total + current.duration
  }

  private func isInaccessible(_ error: Error) -> Bool {
    (error as? HKError)?.code == .errorDatabaseInaccessible
  }

  private func totals(_ quantity: HealthQuantity) async throws -> [Any] {
    let predicate = HKSamplePredicate.quantitySample(type: quantity.type, predicate: samplePredicate())
    if interval == "total" {
      let statistics = try await HKStatisticsQueryDescriptor(predicate: predicate, options: .cumulativeSum)
        .result(for: store)
      let sum = statistics?.sumQuantity()?.doubleValue(for: quantity.unit)
      return [HealthReader.json(sum.map { HealthReader.rounded($0 * quantity.scale, quantity.decimals) })]
    }
    let collection = try await HKStatisticsCollectionQueryDescriptor(
      predicate: predicate,
      options: .cumulativeSum,
      anchorDate: buckets.first?.start ?? start,
      intervalComponents: intervalComponents
    ).result(for: store)
    return buckets.map { bucket -> Any in
      let sum = collection.statistics(for: bucket.start)?.sumQuantity()?.doubleValue(for: quantity.unit)
      return HealthReader.json(sum.map { HealthReader.rounded($0 * quantity.scale, quantity.decimals) })
    }
  }

  private func range(_ statistics: HKStatistics?, _ quantity: HealthQuantity) -> Any {
    guard
      let statistics,
      let average = statistics.averageQuantity()?.doubleValue(for: quantity.unit),
      let min = statistics.minimumQuantity()?.doubleValue(for: quantity.unit),
      let max = statistics.maximumQuantity()?.doubleValue(for: quantity.unit)
    else { return NSNull() }
    return [average, min, max].map { HealthReader.rounded($0 * quantity.scale, quantity.decimals) }
  }

  private func ranges(_ quantity: HealthQuantity) async throws -> [Any] {
    let predicate = HKSamplePredicate.quantitySample(type: quantity.type, predicate: samplePredicate())
    let options: HKStatisticsOptions = [.discreteAverage, .discreteMin, .discreteMax]
    if interval == "total" {
      let statistics = try await HKStatisticsQueryDescriptor(predicate: predicate, options: options).result(for: store)
      return [range(statistics, quantity)]
    }
    let collection = try await HKStatisticsCollectionQueryDescriptor(
      predicate: predicate,
      options: options,
      anchorDate: buckets.first?.start ?? start,
      intervalComponents: intervalComponents
    ).result(for: store)
    return buckets.map { range(collection.statistics(for: $0.start), quantity) }
  }

  private func latest(_ quantity: HealthQuantity) async throws -> [Any]? {
    let descriptor = HKSampleQueryDescriptor(
      predicates: [.quantitySample(type: quantity.type, predicate: samplePredicate())],
      sortDescriptors: [SortDescriptor(\.endDate, order: .reverse)],
      limit: 1
    )
    guard let sample = try await descriptor.result(for: store).first else { return nil }
    let value = sample.quantity.doubleValue(for: quantity.unit) * quantity.scale
    return [HealthReader.rounded(value, quantity.decimals), ISO8601DateFormatter().string(from: sample.endDate)]
  }

  private func sleep() async throws -> [Any] {
    let descriptor = HKSampleQueryDescriptor(
      predicates: [
        .categorySample(
          type: HKCategoryType(.sleepAnalysis),
          predicate: samplePredicate(from: start.addingTimeInterval(-86_400))
        ),
      ],
      sortDescriptors: [SortDescriptor(\.startDate)],
      limit: nil
    )
    let samples = try await descriptor.result(for: store)
    var sessions: [[HKCategorySample]] = []
    var sessionEnd: Date?
    for sample in samples {
      if let current = sessionEnd, sample.startDate <= current.addingTimeInterval(3_600), !sessions.isEmpty {
        sessions[sessions.count - 1].append(sample)
        sessionEnd = max(current, sample.endDate)
      } else {
        sessions.append([sample])
        sessionEnd = sample.endDate
      }
    }
    var values = [[Int]?](repeating: nil, count: buckets.count)
    for session in sessions {
      guard let wake = session.map(\.endDate).max(), wake > start, let index = bucketIndex(wake) else { continue }
      func duration(_ include: (HKCategoryValueSleepAnalysis) -> Bool) -> Int {
        let intervals = session.compactMap { sample -> DateInterval? in
          guard let value = HKCategoryValueSleepAnalysis(rawValue: sample.value), include(value) else { return nil }
          return DateInterval(start: sample.startDate, end: sample.endDate)
        }
        return HealthReader.minutes(HealthReader.mergedDuration(intervals))
      }
      let night = [
        duration { HKCategoryValueSleepAnalysis.allAsleepValues.contains($0) },
        duration { $0 == .inBed },
        duration { $0 == .awake },
        duration { $0 == .asleepCore },
        duration { $0 == .asleepDeep },
        duration { $0 == .asleepREM },
      ]
      let previous = values[index] ?? [0, 0, 0, 0, 0, 0]
      values[index] = zip(previous, night).map { $0 + $1 }
    }
    return values.map { HealthReader.json($0) }
  }

  private func mindful() async throws -> [Any] {
    let descriptor = HKSampleQueryDescriptor(
      predicates: [.categorySample(type: HKCategoryType(.mindfulSession), predicate: samplePredicate())],
      sortDescriptors: [SortDescriptor(\.startDate)],
      limit: nil
    )
    var intervals = [[DateInterval]](repeating: [], count: buckets.count)
    for sample in try await descriptor.result(for: store) {
      guard let index = bucketIndex(sample.startDate) else { continue }
      intervals[index].append(DateInterval(start: sample.startDate, end: sample.endDate))
    }
    return intervals.map { HealthReader.json($0.isEmpty ? nil : HealthReader.minutes(HealthReader.mergedDuration($0))) }
  }

  private func workouts() async throws -> (list: [[Any]], more: Bool) {
    let descriptor = HKSampleQueryDescriptor(
      predicates: [.workout(samplePredicate(options: .strictStartDate))],
      sortDescriptors: [SortDescriptor(\.startDate, order: .reverse)],
      limit: 31
    )
    let workouts = try await descriptor.result(for: store)
    let formatter = ISO8601DateFormatter()
    let list = workouts.prefix(30).map { workout -> [Any] in
      let energy = workout.statistics(for: HKQuantityType(.activeEnergyBurned))?.sumQuantity()?
        .doubleValue(for: .kilocalorie())
      let distance = HealthCatalog.workoutDistances.lazy
        .compactMap { workout.statistics(for: HKQuantityType($0))?.sumQuantity()?.doubleValue(for: .meter()) }
        .first
      return [
        HealthCatalog.readActivityNames[workout.workoutActivityType] ?? "other",
        formatter.string(from: workout.startDate),
        HealthReader.minutes(workout.duration),
        HealthReader.json(energy.map { HealthReader.rounded($0, 0) }),
        HealthReader.json(distance.map { HealthReader.rounded($0, 0) }),
      ]
    }
    return (list, workouts.count > 30)
  }

  private func attempt<T>(_ read: () async throws -> T) async throws -> T? {
    do {
      return try await read()
    } catch {
      if isInaccessible(error) { throw error }
      return nil
    }
  }

  func read(types: [String]) async throws -> String {
    var totals: [String: Any] = [:]
    var ranges: [String: Any] = [:]
    var latest: [String: Any] = [:]
    var answer: [String: Any] = [
      "v": 1,
      "timeZone": TimeZone.current.identifier,
      "buckets": buckets.map { label($0.start) },
    ]
    let empty = [Any](repeating: NSNull(), count: buckets.count)
    for type in types {
      if let quantity = HealthCatalog.quantities[type] {
        if quantity.total {
          totals[type] = try await attempt { try await self.totals(quantity) } ?? empty
        } else {
          ranges[type] = try await attempt { try await self.ranges(quantity) } ?? empty
          if let value = try await attempt({ try await self.latest(quantity) }) ?? nil { latest[type] = value }
        }
        continue
      }
      switch type {
      case "sleep": answer["sleep"] = try await attempt { try await self.sleep() } ?? empty
      case "mindfulMinutes": totals[type] = try await attempt { try await self.mindful() } ?? empty
      case "workouts":
        let result = try await attempt { try await self.workouts() } ?? (list: [], more: false)
        answer["workouts"] = result.list
        if result.more { answer["moreWorkouts"] = true }
      default: break
      }
    }
    answer["totals"] = totals
    answer["ranges"] = ranges
    answer["latest"] = latest
    let data = try JSONSerialization.data(withJSONObject: answer)
    guard let text = String(data: data, encoding: .utf8) else { throw HealthModuleError.encoding }
    return text
  }
}

final class HealthWriter {
  private let store: HKHealthStore

  init(store: HKHealthStore) {
    self.store = store
  }

  private func save(_ object: HKObject) async throws {
    try await withCheckedThrowingContinuation { (continuation: CheckedContinuation<Void, Error>) in
      store.save(object) { success, error in
        if let error { continuation.resume(throwing: error) } else if success { continuation.resume() } else {
          continuation.resume(throwing: HealthModuleError.unavailable)
        }
      }
    }
  }

  private func authorized(_ type: HKObjectType) -> Bool {
    store.authorizationStatus(for: type) == .sharingAuthorized
  }

  private func workoutExtrasAuthorized(_ entry: HealthWriteOptions) -> Bool {
    let activity = HealthCatalog.activities[entry.activity ?? "other"] ?? .other
    if entry.energyKcal != nil, !authorized(HKQuantityType(.activeEnergyBurned)) { return false }
    if entry.distanceMeters != nil, !authorized(HKQuantityType(HealthCatalog.workoutDistance(for: activity))) {
      return false
    }
    return true
  }

  private func workout(_ entry: HealthWriteOptions, start: Date, end: Date) async throws {
    let activity = HealthCatalog.activities[entry.activity ?? "other"] ?? .other
    let configuration = HKWorkoutConfiguration()
    configuration.activityType = activity
    let builder = HKWorkoutBuilder(healthStore: store, configuration: configuration, device: .local())
    try await withCheckedThrowingContinuation { (continuation: CheckedContinuation<Void, Error>) in
      builder.beginCollection(withStart: start) { _, error in
        if let error { continuation.resume(throwing: error) } else { continuation.resume() }
      }
    }
    var samples: [HKSample] = []
    let energyType = HKQuantityType(.activeEnergyBurned)
    if let kcal = entry.energyKcal {
      samples.append(
        HKQuantitySample(
          type: energyType, quantity: HKQuantity(unit: .kilocalorie(), doubleValue: kcal), start: start, end: end))
    }
    let distanceType = HKQuantityType(HealthCatalog.workoutDistance(for: activity))
    if let meters = entry.distanceMeters {
      samples.append(
        HKQuantitySample(
          type: distanceType, quantity: HKQuantity(unit: .meter(), doubleValue: meters), start: start, end: end))
    }
    if !samples.isEmpty {
      try await withCheckedThrowingContinuation { (continuation: CheckedContinuation<Void, Error>) in
        builder.add(samples) { _, error in
          if let error { continuation.resume(throwing: error) } else { continuation.resume() }
        }
      }
    }
    try await withCheckedThrowingContinuation { (continuation: CheckedContinuation<Void, Error>) in
      builder.endCollection(withEnd: end) { _, error in
        if let error { continuation.resume(throwing: error) } else { continuation.resume() }
      }
    }
    try await withCheckedThrowingContinuation { (continuation: CheckedContinuation<Void, Error>) in
      builder.finishWorkout { _, error in
        if let error { continuation.resume(throwing: error) } else { continuation.resume() }
      }
    }
  }

  private func object(_ entry: HealthWriteOptions, start: Date, end: Date) -> HKObject? {
    if HealthCatalog.writableQuantities.contains(entry.type), let quantity = HealthCatalog.quantities[entry.type],
      let value = entry.value
    {
      return HKQuantitySample(
        type: quantity.type,
        quantity: HKQuantity(unit: quantity.unit, doubleValue: value / quantity.scale),
        start: start,
        end: end
      )
    }
    switch entry.type {
    case "sleep":
      return HKCategorySample(
        type: HKCategoryType(.sleepAnalysis),
        value: HKCategoryValueSleepAnalysis.asleepUnspecified.rawValue,
        start: start,
        end: end
      )
    case "mindfulMinutes":
      return HKCategorySample(
        type: HKCategoryType(.mindfulSession), value: HKCategoryValue.notApplicable.rawValue, start: start, end: end)
    default:
      return nil
    }
  }

  func write(_ entry: HealthWriteOptions) async -> String {
    let start = Date(timeIntervalSince1970: entry.start / 1000)
    let end = entry.end.map { Date(timeIntervalSince1970: $0 / 1000) } ?? start
    guard end >= start else { return "failed" }
    let required: HKObjectType? =
      entry.type == "workouts"
      ? HKWorkoutType.workoutType() : HealthCatalog.shareTypes([entry.type]).first
    guard let required else { return "failed" }
    guard authorized(required) else { return "denied" }
    if entry.type == "workouts", !workoutExtrasAuthorized(entry) { return "denied" }
    do {
      if entry.type == "workouts" {
        try await workout(entry, start: start, end: end)
      } else {
        guard let object = object(entry, start: start, end: end) else { return "failed" }
        try await save(object)
      }
      return "saved"
    } catch {
      return (error as? HKError)?.code == .errorAuthorizationDenied ? "denied" : "failed"
    }
  }
}

public class HealthModule: Module {
  private let store = HKHealthStore()

  public func definition() -> ModuleDefinition {
    Name("OpenBotHealth")

    Function("isAvailable") { () -> Bool in
      HKHealthStore.isHealthDataAvailable()
    }

    AsyncFunction("needsAuthorization") { (read: [String], write: [String]) async throws -> Bool in
      guard HKHealthStore.isHealthDataAvailable() else { throw HealthModuleError.unavailable }
      let store = self.store
      let status = try await withCheckedThrowingContinuation {
        (continuation: CheckedContinuation<HKAuthorizationRequestStatus, Error>) in
        store.getRequestStatusForAuthorization(
          toShare: HealthCatalog.shareTypes(write),
          read: HealthCatalog.readTypes(read)
        ) { status, error in
          if let error { continuation.resume(throwing: error) } else { continuation.resume(returning: status) }
        }
      }
      return status != .unnecessary
    }

    AsyncFunction("requestAuthorization") { (read: [String], write: [String]) async throws in
      guard HKHealthStore.isHealthDataAvailable() else { throw HealthModuleError.unavailable }
      let store = self.store
      try await withCheckedThrowingContinuation { (continuation: CheckedContinuation<Void, Error>) in
        store.requestAuthorization(
          toShare: HealthCatalog.shareTypes(write),
          read: HealthCatalog.readTypes(read)
        ) { _, error in
          if let error { continuation.resume(throwing: error) } else { continuation.resume() }
        }
      }
    }

    AsyncFunction("read") { (options: HealthReadOptions) async throws -> String in
      guard HKHealthStore.isHealthDataAvailable() else { throw HealthModuleError.unavailable }
      return try await HealthReader(store: self.store, options: options).read(types: options.types)
    }

    AsyncFunction("write") { (entries: [HealthWriteOptions]) async throws -> [String] in
      guard HKHealthStore.isHealthDataAvailable() else { throw HealthModuleError.unavailable }
      let writer = HealthWriter(store: self.store)
      var results: [String] = []
      for entry in entries { results.append(await writer.write(entry)) }
      return results
    }
  }
}
