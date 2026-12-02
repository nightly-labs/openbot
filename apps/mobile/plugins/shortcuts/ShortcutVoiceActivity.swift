import ActivityKit
import AVFAudio
import Foundation
import UIKit
import os

struct LiveActivityAttributes: ActivityAttributes {
  var url: String?

  struct ContentState: Codable, Hashable {
    var name: String
    var props: String?
  }
}

private let voiceActivityLog = Logger(subsystem: "run.openbot.mobile", category: "VoiceIntent")

enum ShortcutVoiceActivity {
  private static let activityName = "VoiceCall"
  private static let callLink = "openbot://voice-call"
  private static let avatarPrefix = "voice-call-shortcut-"
  private static let avatarPixels: CGFloat = 132
  private static let staleAfter: TimeInterval = 60
  private static let launchTime: TimeInterval = 25

  private static var widgetsFolder: URL? {
    guard let group = Bundle.main.object(forInfoDictionaryKey: "ExpoWidgetsAppGroupIdentifier") as? String,
      let container = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group)
    else { return nil }
    return container.appendingPathComponent("ExpoWidgets", isDirectory: true)
  }

  private struct SavedAvatar {
    let file: String
    let photo: Bool
  }

  private static func hasClearCorner(_ image: UIImage) -> Bool {
    guard let cgImage = image.cgImage else { return false }
    var pixel = [UInt8](repeating: 0, count: 4)
    let drawn = pixel.withUnsafeMutableBytes { bytes -> Bool in
      guard
        let context = CGContext(
          data: bytes.baseAddress,
          width: 1,
          height: 1,
          bitsPerComponent: 8,
          bytesPerRow: 4,
          space: CGColorSpaceCreateDeviceRGB(),
          bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
        )
      else { return false }
      let width = CGFloat(cgImage.width)
      let height = CGFloat(cgImage.height)
      context.draw(cgImage, in: CGRect(x: 0, y: 1 - height, width: width, height: height))
      return true
    }
    return drawn && pixel[3] < 128
  }

  private static func saveAvatar(of agent: ShortcutDirectory.Agent) -> SavedAvatar? {
    guard let folder = widgetsFolder, let source = ShortcutDirectory.avatar(agent.avatar) else { return nil }
    let photo = !hasClearCorner(source)
    let format = UIGraphicsImageRendererFormat()
    format.scale = 1
    format.opaque = false
    let size = CGSize(width: avatarPixels, height: avatarPixels)
    let picture = UIGraphicsImageRenderer(size: size, format: format).pngData { _ in
      let scale = max(size.width / max(source.size.width, 1), size.height / max(source.size.height, 1))
      let drawn = CGSize(width: source.size.width * scale, height: source.size.height * scale)
      source.draw(
        in: CGRect(
          x: (size.width - drawn.width) / 2,
          y: (size.height - drawn.height) / 2,
          width: drawn.width,
          height: drawn.height
        )
      )
    }
    let name = "\(avatarPrefix)\(UUID().uuidString).png"
    do {
      try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
      try picture.write(to: folder.appendingPathComponent(name), options: .atomic)
    } catch {
      voiceActivityLog.error("Voice Live Activity picture not saved")
      return nil
    }
    return SavedAvatar(file: name, photo: photo)
  }

  private static func props(for agent: ShortcutDirectory.Agent, in directory: ShortcutDirectory) -> String? {
    let avatar = saveAvatar(of: agent)
    let value: [String: Any] = [
      "callId": "shortcut-\(UUID().uuidString)",
      "name": agent.name,
      "status": ShortcutText.text("mobile.chat.liveVoice.phase.starting", in: directory),
      "endedLabel": ShortcutText.text("mobile.chat.liveVoice.ended", in: directory),
      "startedAt": Date().timeIntervalSince1970 * 1000,
      "muted": false,
      "avatar": avatar?.file ?? "",
      "photo": avatar?.photo ?? false,
      "tint": "#FFFFFF",
      "dir": widgetsFolder?.absoluteString ?? "",
    ]
    guard let data = try? JSONSerialization.data(withJSONObject: value) else { return nil }
    return String(data: data, encoding: .utf8)
  }

  @discardableResult
  static func start(for agent: ShortcutDirectory.Agent, in directory: ShortcutDirectory) -> Activity<
    LiveActivityAttributes
  >? {
    guard ActivityAuthorizationInfo().areActivitiesEnabled else {
      voiceActivityLog.error("Live Activities are off: no activity for the launch")
      return nil
    }
    let state = LiveActivityAttributes.ContentState(name: activityName, props: props(for: agent, in: directory))
    do {
      let activity = try Activity.request(
        attributes: LiveActivityAttributes(url: callLink),
        content: ActivityContent(state: state, staleDate: Date().addingTimeInterval(staleAfter)),
        pushType: nil
      )
      voiceActivityLog.notice("Started the voice Live Activity for the launch")
      return activity
    } catch {
      let failure = error as NSError
      voiceActivityLog.error(
        "Voice Live Activity did not start: \(failure.domain, privacy: .public) \(failure.code, privacy: .public)"
      )
      return nil
    }
  }

  @MainActor
  static func keepAppRunning() {
    var task = UIBackgroundTaskIdentifier.invalid
    task = UIApplication.shared.beginBackgroundTask(withName: "OpenBot voice launch") {
      UIApplication.shared.endBackgroundTask(task)
      task = .invalid
    }
    DispatchQueue.main.asyncAfter(deadline: .now() + launchTime) {
      guard task != .invalid else { return }
      UIApplication.shared.endBackgroundTask(task)
      task = .invalid
    }
  }

  static var callRunning: Bool {
    Activity<LiveActivityAttributes>.activities.contains { activity in
      activity.attributes.url == callLink && activity.activityState == .active
    }
  }

  static func releaseAudioWithoutCall() {
    guard !callRunning else { return }
    do {
      try AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
      voiceActivityLog.notice("Audio session released: no voice call runs")
    } catch {
      let failure = error as NSError
      voiceActivityLog.error(
        "Audio session release failed: \(failure.domain, privacy: .public) \(failure.code, privacy: .public)"
      )
    }
  }
}

@available(iOS 26.0, *)
final class ShortcutMicrophoneHold: @unchecked Sendable {
  static let shared = ShortcutMicrophoneHold()
  static let captureWillOpen = Notification.Name("run.openbot.voice.captureWillOpen")
  private static let holdLimit: TimeInterval = 45

  private let lock = NSLock()
  private var engine: AVAudioEngine?
  private var activity: Activity<LiveActivityAttributes>?
  private var generation = 0
  private var observer: NSObjectProtocol?

  private init() {
    observer = NotificationCenter.default.addObserver(forName: Self.captureWillOpen, object: nil, queue: nil) {
      [weak self] _ in
      self?.handOver()
    }
  }

  @discardableResult
  func start(showing activity: Activity<LiveActivityAttributes>?) -> String {
    guard AVAudioApplication.shared.recordPermission == .granted else {
      voiceActivityLog.error("Microphone hold: no microphone permission")
      return "no-permission"
    }
    let session = AVAudioSession.sharedInstance()
    let options: AVAudioSession.CategoryOptions = [
      .defaultToSpeaker, .allowBluetoothHFP, .allowBluetoothA2DP, .mixWithOthers,
    ]
    let engine = AVAudioEngine()
    do {
      try session.setCategory(.playAndRecord, mode: .default, options: options)
      try session.setActive(true)
      let input = engine.inputNode
      let format = input.inputFormat(forBus: 0)
      guard format.sampleRate > 0, format.channelCount > 0 else {
        voiceActivityLog.error("Microphone hold: no microphone")
        return "no-microphone"
      }
      input.installTap(onBus: 0, bufferSize: 4_096, format: nil) { _, _ in }
      engine.prepare()
      try engine.start()
    } catch {
      let failure = error as NSError
      voiceActivityLog.error(
        "Microphone hold did not start: \(failure.domain, privacy: .public) \(failure.code, privacy: .public)"
      )
      engine.inputNode.removeTap(onBus: 0)
      return "failed \(failure.domain) \(failure.code)"
    }
    lock.lock()
    let previous = self.engine
    self.engine = engine
    self.activity = activity
    generation += 1
    let own = generation
    lock.unlock()
    previous?.inputNode.removeTap(onBus: 0)
    previous?.stop()
    voiceActivityLog.notice("Microphone hold started")
    DispatchQueue.global().asyncAfter(deadline: .now() + Self.holdLimit) { [weak self] in
      self?.giveUp(own)
    }
    return "started"
  }

  private func takeEngine(_ own: Int?) -> (AVAudioEngine, Activity<LiveActivityAttributes>?)? {
    lock.lock()
    defer { lock.unlock() }
    guard let engine, own == nil || own == generation else { return nil }
    let activity = self.activity
    self.engine = nil
    self.activity = nil
    return (engine, activity)
  }

  private func handOver() {
    guard let (engine, _) = takeEngine(nil) else { return }
    engine.inputNode.removeTap(onBus: 0)
    engine.stop()
    voiceActivityLog.notice("Microphone hold handed over to the voice conversation")
  }

  private func giveUp(_ own: Int) {
    guard let (engine, activity) = takeEngine(own) else { return }
    engine.inputNode.removeTap(onBus: 0)
    engine.stop()
    voiceActivityLog.error("Microphone hold stopped: the voice conversation did not start")
    guard let activity else { return }
    Task { await activity.end(nil, dismissalPolicy: .immediate) }
  }
}
