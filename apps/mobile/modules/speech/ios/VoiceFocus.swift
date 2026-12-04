import Foundation
import SherpaOnnxC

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

struct VoiceFocus {
  static let listeningMargin = 10.0
  static let replyMargin = 6.0
  private static let speechAboveNoise = 6.0
  private static let decayPerFrame = 0.03
  private static let levelAboveNoise = 10.0
  private static let learnFrames = 3
  private static let riseRate = 0.2
  private static let fallRate = 0.05

  private(set) var userLevel: Double?
  private var recent: [Double] = []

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

  func speech() -> [ArraySlice<Float>] {
    guard let mark else { return [] }
    return Array(kept[mark...])
  }
}

final class SpeakerModel {
  private let extractor: OpaquePointer
  private let dimension: Int
  private let lock = NSLock()

  init?(path: String, threads: Int) {
    let strings = [strdup(path), strdup("cpu")]
    defer { strings.forEach { free($0) } }
    var config = SherpaOnnxSpeakerEmbeddingExtractorConfig()
    config.model = UnsafePointer(strings[0])
    config.num_threads = Int32(max(1, threads))
    config.debug = 0
    config.provider = UnsafePointer(strings[1])
    guard let extractor = SherpaOnnxCreateSpeakerEmbeddingExtractor(&config) else { return nil }
    let dimension = Int(SherpaOnnxSpeakerEmbeddingExtractorDim(extractor))
    guard dimension > 0 else {
      SherpaOnnxDestroySpeakerEmbeddingExtractor(extractor)
      return nil
    }
    self.extractor = extractor
    self.dimension = dimension
  }

  deinit {
    SherpaOnnxDestroySpeakerEmbeddingExtractor(extractor)
  }

  func embedding(_ samples: [Float]) -> [Float]? {
    lock.lock()
    defer { lock.unlock() }
    guard !samples.isEmpty, let stream = SherpaOnnxSpeakerEmbeddingExtractorCreateStream(extractor) else { return nil }
    defer { SherpaOnnxDestroyOnlineStream(stream) }
    samples.withUnsafeBufferPointer { buffer in
      SherpaOnnxOnlineStreamAcceptWaveform(stream, Int32(focusSampleRate), buffer.baseAddress, Int32(buffer.count))
    }
    SherpaOnnxOnlineStreamInputFinished(stream)
    guard
      SherpaOnnxSpeakerEmbeddingExtractorIsReady(extractor, stream) != 0,
      let vector = SherpaOnnxSpeakerEmbeddingExtractorComputeEmbedding(extractor, stream)
    else { return nil }
    defer { SherpaOnnxSpeakerEmbeddingExtractorDestroyEmbedding(vector) }
    return unitVector(Array(UnsafeBufferPointer(start: vector, count: dimension)))
  }
}

func unitVector(_ values: [Float]) -> [Float]? {
  let length = values.reduce(0) { $0 + $1 * $1 }.squareRoot()
  guard length > 0 else { return nil }
  return values.map { $0 / length }
}

func similarity(_ left: [Float], _ right: [Float]) -> Float {
  guard left.count == right.count else { return -1 }
  return zip(left, right).reduce(0) { $0 + $1.0 * $1.1 }
}

struct SpeakerCheck {
  private static let decisionFrames = 10
  private static let shortestFrames = 3
  private static let recheckFrames = 15
  private static let runEndFrames = 4
  private static let keptSamples = 24_000

  enum State {
    case idle
    case pending
    case accepted
    case rejected
  }

  let model: SpeakerModel
  let profile: [Float]
  let threshold: Float
  private(set) var state = State.idle
  private(set) var scores: [Float] = []
  private var held: [(frame: ArraySlice<Float>, user: Bool)] = []
  private var speech: [Float] = []
  private var heldSpeech = 0
  private var quiet = 0
  private var sinceCheck = 0

  init(model: SpeakerModel, profile: [Float], threshold: Float) {
    self.model = model
    self.profile = profile
    self.threshold = threshold
  }

  mutating func reset() {
    state = .idle
    held.removeAll()
    speech.removeAll()
    heldSpeech = 0
    quiet = 0
    sinceCheck = 0
  }

  mutating func takeScores() -> [Float] {
    defer { scores.removeAll() }
    return scores
  }

  mutating func pass(_ frame: ArraySlice<Float>, user: Bool) -> [(frame: ArraySlice<Float>, user: Bool)] {
    if user {
      quiet = 0
      speech.append(contentsOf: frame)
      if speech.count > Self.keptSamples { speech.removeFirst(speech.count - Self.keptSamples) }
    } else {
      quiet += 1
    }
    let runEnded = quiet >= Self.runEndFrames
    switch state {
    case .idle:
      guard user else { return [(frame, false)] }
      state = .pending
      held = [(frame, true)]
      heldSpeech = 1
      return []
    case .pending:
      held.append((frame, user))
      if user { heldSpeech += 1 }
      if heldSpeech >= Self.decisionFrames || (runEnded && heldSpeech >= Self.shortestFrames) {
        let matches = check()
        state = matches ? (runEnded ? .idle : .accepted) : (runEnded ? .idle : .rejected)
        sinceCheck = 0
        return release(as: matches)
      }
      guard runEnded else { return [] }
      state = .idle
      return release(as: true)
    case .accepted:
      if user {
        sinceCheck += 1
        if sinceCheck >= Self.recheckFrames {
          sinceCheck = 0
          if !check() {
            state = .rejected
            return [(frame, false)]
          }
        }
      }
      if runEnded { endRun() }
      return [(frame, user)]
    case .rejected:
      if user {
        sinceCheck += 1
        if sinceCheck >= Self.recheckFrames {
          sinceCheck = 0
          if check() {
            state = .accepted
            return [(frame, true)]
          }
        }
      }
      if runEnded { endRun() }
      return [(frame, false)]
    }
  }

  private mutating func check() -> Bool {
    guard let embedding = model.embedding(speech) else { return true }
    let score = similarity(embedding, profile)
    scores.append(score)
    return score >= threshold
  }

  private mutating func release(as matches: Bool) -> [(frame: ArraySlice<Float>, user: Bool)] {
    defer {
      held.removeAll()
      heldSpeech = 0
      if state == .idle { speech.removeAll() }
    }
    return held.map { ($0.frame, matches && $0.user) }
  }

  private mutating func endRun() {
    state = .idle
    speech.removeAll()
    sinceCheck = 0
  }
}

func profileEmbedding(_ model: SpeakerModel, speech: [Float], window: Int) -> [Float]? {
  var sum: [Float]?
  var start = 0
  while start + window / 2 <= speech.count {
    let end = min(start + window, speech.count)
    if let vector = model.embedding(Array(speech[start..<end])) {
      sum = sum.map { zip($0, vector).map { $0 + $1 } } ?? vector
    }
    start += window
  }
  return (sum ?? model.embedding(speech)).flatMap(unitVector)
}

func speechSamples(_ samples: [Float], frame: Int) -> [Float] {
  guard let detector = SpeechDetector() else { return samples }
  var kept: [Float] = []
  var start = 0
  while start + frame <= samples.count {
    let slice = samples[start..<(start + frame)]
    if detector.hears(slice) { kept.append(contentsOf: slice) }
    start += frame
  }
  return kept.count >= frame * 5 ? kept : samples
}
