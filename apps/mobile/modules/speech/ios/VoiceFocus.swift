import Foundation
import SherpaOnnxC

/// The sample rate of the frames that the focus and the detector receive.
private let focusSampleRate = 16_000

private func sileroModelPath() -> String? {
  for bundle in [Bundle.main, Bundle(for: SpeechDetector.self)] {
    guard
      let url = bundle.url(forResource: "OpenBotSpeechVad", withExtension: "bundle"),
      let resources = Bundle(url: url),
      let path = resources.path(forResource: "silero_vad", ofType: "onnx")
    else { continue }
    return path
  }
  return nil
}

/// Silero VAD in sherpa-onnx: tells speech from other sound, such as a door, music or traffic.
/// Only the capture queue uses it.
final class SpeechDetector {
  private let vad: OpaquePointer

  init?() {
    guard let path = sileroModelPath() else { return nil }
    let strings = [strdup(path), strdup("cpu")]
    defer { strings.forEach { free($0) } }
    var config = SherpaOnnxVadModelConfig()
    config.silero_vad.model = UnsafePointer(strings[0])
    config.silero_vad.threshold = 0.5
    config.silero_vad.min_silence_duration = 0.1
    config.silero_vad.min_speech_duration = 0.1
    config.silero_vad.window_size = 512
    config.silero_vad.max_speech_duration = 30
    config.sample_rate = Int32(focusSampleRate)
    config.num_threads = 1
    config.provider = UnsafePointer(strings[1])
    config.debug = 0
    guard let vad = SherpaOnnxCreateVoiceActivityDetector(&config, 30) else { return nil }
    self.vad = vad
  }

  deinit {
    SherpaOnnxDestroyVoiceActivityDetector(vad)
  }

  /// True while the frame continues speech. The detector keeps no segments: the capture keeps the audio.
  func hears(_ frame: ArraySlice<Float>) -> Bool {
    frame.withUnsafeBufferPointer { buffer in
      SherpaOnnxVoiceActivityDetectorAcceptWaveform(vad, buffer.baseAddress, Int32(buffer.count))
    }
    let detected = SherpaOnnxVoiceActivityDetectorDetected(vad) != 0
    while SherpaOnnxVoiceActivityDetectorEmpty(vad) == 0 { SherpaOnnxVoiceActivityDetectorPop(vad) }
    return detected
  }

  func reset() {
    SherpaOnnxVoiceActivityDetectorReset(vad)
  }
}

/// Tells the user's voice from the other voices in the room. The user speaks near the phone, so
/// the microphone gets the user louder than people who talk some meters away. The focus learns
/// the level of the user's speech and accepts only speech near that level.
struct VoiceFocus {
  /// Speech this many dB below the user's level is another person.
  static let listeningMargin = 10.0
  /// While a reply plays, the rest of the echo is also near the phone: speech must be nearer to
  /// the user's level to interrupt.
  static let replyMargin = 6.0
  /// Speech must be this many dB above the room noise.
  private static let speechAboveNoise = 6.0
  /// The learned level goes down slowly, so a user who moves away from the phone is heard again.
  private static let decayPerFrame = 0.03
  private static let levelAboveNoise = 10.0
  /// Frames of speech in a row before the level can learn from them, so a short sound does not.
  private static let learnFrames = 3
  /// The level follows the user's typical speech, not the loudest word: louder speech moves it a
  /// little, quieter speech of the user moves it less.
  private static let riseRate = 0.2
  private static let fallRate = 0.05

  /// In dBFS; nil until the user spoke.
  private(set) var userLevel: Double?
  private var recent: [Double] = []

  init(userLevel: Double?) {
    self.userLevel = userLevel
  }

  /// One 100 ms frame. `learn` is false while a reply plays, so the echo does not change the level.
  mutating func hearsUser(db: Double, noise: Double, speech: Bool, margin: Double, learn: Bool) -> Bool {
    let voiced = speech && db >= noise + Self.speechAboveNoise
    guard voiced else {
      recent.removeAll()
      decay(noise: noise)
      return false
    }
    recent.append(db)
    if recent.count > Self.learnFrames { recent.removeFirst() }
    let user = userLevel.map { db >= $0 - margin } ?? learn
    if user, learn, recent.count == Self.learnFrames {
      let smoothed = recent.reduce(0, +) / Double(recent.count)
      if let level = userLevel {
        userLevel = level + (smoothed - level) * (smoothed > level ? Self.riseRate : Self.fallRate)
      } else {
        userLevel = smoothed
      }
    }
    if !user { decay(noise: noise) }
    return user
  }

  private mutating func decay(noise: Double) {
    guard let level = userLevel else { return }
    userLevel = max(level - Self.decayPerFrame, noise + Self.levelAboveNoise)
  }
}

/// Lets through only the audio of the user's speech: 300 ms before it, so the first word is
/// complete, and 500 ms after it, so the last word is complete. The rest does not reach the recognizer.
struct SpeechGate {
  private static let leadFrames = 3
  private static let tailFrames = 5

  private var lead: [ArraySlice<Float>] = []
  private var tail = 0

  var isOpen: Bool { tail > 0 }

  mutating func pass(_ frame: ArraySlice<Float>, user: Bool) -> [ArraySlice<Float>] {
    if user {
      let frames = lead + [frame]
      lead.removeAll()
      tail = Self.tailFrames
      return frames
    }
    if tail > 0 {
      tail -= 1
      return [frame]
    }
    lead.append(frame)
    if lead.count > Self.leadFrames { lead.removeFirst() }
    return []
  }

  mutating func open() {
    lead.removeAll()
    tail = Self.tailFrames
  }

  mutating func reset() {
    lead.removeAll()
    tail = 0
  }
}

/// While a reply plays: finds the moment the user starts to speak to the agent. It waits a short
/// time after the start, so the echo canceller can adapt, then needs most of 500 ms of the user's voice.
/// It keeps the last seconds of audio, so the turn after the interruption starts with the first word.
struct InterruptionWatch {
  private static let graceFrames = 8
  private static let windowFrames = 5
  private static let triggerFrames = 4
  private static let keptFrames = 40
  private static let leadFrames = 6

  private var frames = 0
  private var window: [Bool] = []
  private var kept: [ArraySlice<Float>] = []
  private var mark: Int?

  var fired: Bool { mark != nil }

  /// True once, for the frame that interrupts.
  mutating func hear(_ frame: ArraySlice<Float>, user: Bool) -> Bool {
    kept.append(frame)
    if kept.count > Self.keptFrames {
      kept.removeFirst()
      if let current = mark { mark = max(0, current - 1) }
    }
    frames += 1
    guard mark == nil, frames > Self.graceFrames else { return false }
    window.append(user)
    if window.count > Self.windowFrames { window.removeFirst() }
    guard window.filter({ $0 }).count >= Self.triggerFrames else { return false }
    mark = max(0, kept.count - Self.leadFrames - Self.windowFrames)
    return true
  }

  /// The audio from just before the interruption to now.
  func speech() -> [ArraySlice<Float>] {
    guard let mark else { return [] }
    return Array(kept[mark...])
  }
}
