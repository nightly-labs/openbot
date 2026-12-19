import AVFoundation
import ExpoModulesCore
import SherpaOnnxC
import Speech
import UIKit
import os

private let voiceAudioLog = Logger(subsystem: "run.openbot.mobile", category: "VoiceAudio")

private func sessionState(_ session: AVAudioSession) -> String {
  "\(session.category.rawValue) \(session.mode.rawValue) options=\(session.categoryOptions.rawValue) appActive=\(AppPresence.shared.isActive) otherAudio=\(session.isOtherAudioPlaying)"
}

private func routeState(_ session: AVAudioSession) -> String {
  let inputs = session.currentRoute.inputs.map(\.portType.rawValue).joined(separator: ",")
  let outputs = session.currentRoute.outputs.map(\.portType.rawValue).joined(separator: ",")
  return "in=\(inputs) out=\(outputs)"
}

private func logSessionCall(_ name: String, _ call: () throws -> Void) throws {
  do {
    try call()
  } catch {
    let failure = error as NSError
    let state = sessionState(AVAudioSession.sharedInstance())
    voiceAudioLog.error(
      "\(name, privacy: .public) failed: \(failure.domain, privacy: .public) \(failure.code, privacy: .public) [\(state, privacy: .public)]"
    )
    throw error
  }
}

/// The files of the Supertonic 3 export, as `@openbot/contracts/speech-models` downloads them.
private let supertonicFiles = (
  durationPredictor: "duration_predictor.int8.onnx",
  textEncoder: "text_encoder.int8.onnx",
  vectorEstimator: "vector_estimator.int8.onnx",
  vocoder: "vocoder.int8.onnx",
  ttsJson: "tts.json",
  unicodeIndexer: "unicode_indexer.bin",
  voiceStyle: "voice.bin"
)

/// One part of a reply that waits to play: its id for the events, and its mono samples.
private struct SpeechPart {
  let id: String
  let samples: [Float]
  let sampleRate: Double
}

private let replyGainLimit = powf(10, 7 / 20)
private let replyPeakLimit = powf(10, -1 / 20)
private let nearSilentPeak: Float = 0.01

private func withReplyGain(_ samples: [Float]) -> [Float] {
  var peak: Float = 0
  for sample in samples {
    guard sample.isFinite else { return samples }
    peak = max(peak, abs(sample))
  }
  guard peak >= nearSilentPeak else { return samples }
  let gain = min(replyGainLimit, replyPeakLimit / peak)
  guard gain > 1 else { return samples }
  return samples.map { $0 * gain }
}

private struct ScheduledPart {
  let token: Int
  let part: SpeechPart
  let isCurrent: () -> Bool
}

/// The Supertonic 3 model in sherpa-onnx. Only the synthesis queue uses it.
private final class SupertonicVoice {
  let directory: String
  let tts: OpaquePointer

  init(directory: String, threads: Int) throws {
    let file = { (name: String) in strdup((directory as NSString).appendingPathComponent(name)) }
    let paths = [
      file(supertonicFiles.durationPredictor), file(supertonicFiles.textEncoder), file(supertonicFiles.vectorEstimator),
      file(supertonicFiles.vocoder), file(supertonicFiles.ttsJson), file(supertonicFiles.unicodeIndexer),
      file(supertonicFiles.voiceStyle), strdup("cpu"),
    ]
    defer { paths.forEach { free($0) } }
    var config = SherpaOnnxOfflineTtsConfig()
    config.model.supertonic.duration_predictor = UnsafePointer(paths[0])
    config.model.supertonic.text_encoder = UnsafePointer(paths[1])
    config.model.supertonic.vector_estimator = UnsafePointer(paths[2])
    config.model.supertonic.vocoder = UnsafePointer(paths[3])
    config.model.supertonic.tts_json = UnsafePointer(paths[4])
    config.model.supertonic.unicode_indexer = UnsafePointer(paths[5])
    config.model.supertonic.voice_style = UnsafePointer(paths[6])
    config.model.provider = UnsafePointer(paths[7])
    config.model.num_threads = Int32(threads)
    config.model.debug = 0
    config.max_num_sentences = 1
    guard let tts = SherpaOnnxCreateOfflineTts(&config) else { throw SpeechError.modelLoadFailed }
    self.directory = directory
    self.tts = tts
  }

  deinit {
    SherpaOnnxDestroyOfflineTts(tts)
  }

  func generate(text: String, language: String, speaker: Int, steps: Int) -> (samples: [Float], sampleRate: Double)? {
    var generation = SherpaOnnxGenerationConfig()
    generation.sid = Int32(speaker)
    generation.speed = 1
    generation.silence_scale = 0.2
    generation.num_steps = Int32(steps)
    // The language is the one value of the reply that the JSON carries; it is one of the codes
    // that `SPEECH_LANGUAGES` lists, so it needs no escaping.
    let extra = "{\"lang\":\"\(language)\"}"
    let audio = text.withCString { textPointer in
      extra.withCString { extraPointer -> UnsafePointer<SherpaOnnxGeneratedAudio>? in
        generation.extra = extraPointer
        return SherpaOnnxOfflineTtsGenerateWithConfig(tts, textPointer, &generation, nil, nil)
      }
    }
    guard let audio else { return nil }
    defer { SherpaOnnxDestroyOfflineTtsGeneratedAudio(audio) }
    let count = Int(audio.pointee.n)
    guard count > 0, let samples = audio.pointee.samples else { return nil }
    return (Array(UnsafeBufferPointer(start: samples, count: count)), Double(audio.pointee.sample_rate))
  }
}

private enum SpeechError: Error {
  case modelLoadFailed
}

/// The files of the Parakeet TDT 0.6B v3 export, as `@openbot/contracts/speech-models` downloads them.
private let parakeetFiles = (
  encoder: "encoder.int8.onnx",
  decoder: "decoder.int8.onnx",
  joiner: "joiner.int8.onnx",
  tokens: "tokens.txt"
)

private let whisperTurboFiles = (
  encoder: "turbo-encoder.int8.onnx",
  decoder: "turbo-decoder.onnx",
  tokens: "turbo-tokens.txt"
)

/// The files of the Qwen3-ASR 0.6B export, as `@openbot/contracts/speech-models` downloads them. The
/// tokenizer files are in the model directory itself.
private let qwen3AsrFiles = (
  convFrontend: "conv_frontend.onnx",
  encoder: "encoder.int8.onnx",
  decoder: "decoder.int8.onnx"
)

/// A speech model of the phone in sherpa-onnx. Parakeet TDT 0.6B v3 is the speech recognizer of
/// desktop; Qwen3-ASR 0.6B also hears Chinese mixed with English. Both find the spoken language
/// themselves. Only the recognition queue uses it.
private final class OfflineSpeechRecognizer {
  enum Model {
    case parakeet
    case qwen3Asr
    case whisper
    case zipformer
    case senseVoice
  }

  let directory: String
  let model: Model
  let recognizer: OpaquePointer

  init(directory: String, model: Model, threads: Int) throws {
    let file = { (name: String) in strdup((directory as NSString).appendingPathComponent(name)) }
    var config = SherpaOnnxOfflineRecognizerConfig()
    config.feat_config.sample_rate = Int32(captureSampleRate)
    config.feat_config.feature_dim = 80
    config.model_config.num_threads = Int32(threads)
    config.model_config.debug = 0
    let strings: [UnsafeMutablePointer<CChar>?]
    switch model {
    case .parakeet:
      strings = [
        file(parakeetFiles.encoder), file(parakeetFiles.decoder), file(parakeetFiles.joiner), file(parakeetFiles.tokens),
        strdup("cpu"), strdup("nemo_transducer"), strdup("greedy_search"),
      ]
      config.model_config.transducer.encoder = UnsafePointer(strings[0])
      config.model_config.transducer.decoder = UnsafePointer(strings[1])
      config.model_config.transducer.joiner = UnsafePointer(strings[2])
      config.model_config.tokens = UnsafePointer(strings[3])
      config.model_config.provider = UnsafePointer(strings[4])
      config.model_config.model_type = UnsafePointer(strings[5])
      config.decoding_method = UnsafePointer(strings[6])
      config.max_active_paths = 4
    case .qwen3Asr:
      strings = [
        file(qwen3AsrFiles.convFrontend), file(qwen3AsrFiles.encoder), file(qwen3AsrFiles.decoder), strdup(directory),
        strdup("cpu"), strdup(""), strdup("greedy_search"),
      ]
      config.model_config.qwen3_asr.conv_frontend = UnsafePointer(strings[0])
      config.model_config.qwen3_asr.encoder = UnsafePointer(strings[1])
      config.model_config.qwen3_asr.decoder = UnsafePointer(strings[2])
      config.model_config.qwen3_asr.tokenizer = UnsafePointer(strings[3])
      // The export holds 512 positions: a segment of 25 s takes about 330 of them, and its words fit
      // in the rest.
      config.model_config.qwen3_asr.max_total_len = 512
      config.model_config.qwen3_asr.max_new_tokens = 256
      config.model_config.qwen3_asr.temperature = 1e-6
      config.model_config.qwen3_asr.top_p = 0.8
      config.model_config.qwen3_asr.seed = 42
      config.model_config.qwen3_asr.hotwords = UnsafePointer(strings[5])
      config.model_config.provider = UnsafePointer(strings[4])
      config.decoding_method = UnsafePointer(strings[6])
    case .whisper:
      strings = [
        file(whisperTurboFiles.encoder), file(whisperTurboFiles.decoder), file(whisperTurboFiles.tokens),
        strdup("cpu"), strdup(""), strdup("transcribe"), strdup("greedy_search"),
      ]
      config.model_config.whisper.encoder = UnsafePointer(strings[0])
      config.model_config.whisper.decoder = UnsafePointer(strings[1])
      config.model_config.tokens = UnsafePointer(strings[2])
      config.model_config.provider = UnsafePointer(strings[3])
      config.model_config.whisper.language = UnsafePointer(strings[4])
      config.model_config.whisper.task = UnsafePointer(strings[5])
      config.model_config.whisper.tail_paddings = -1
      config.decoding_method = UnsafePointer(strings[6])
    case .zipformer:
      strings = [
        file("encoder.int8.onnx"), file("decoder.onnx"), file("joiner.int8.onnx"), file("tokens.txt"),
        strdup("cpu"), strdup("greedy_search"),
      ]
      config.model_config.transducer.encoder = UnsafePointer(strings[0])
      config.model_config.transducer.decoder = UnsafePointer(strings[1])
      config.model_config.transducer.joiner = UnsafePointer(strings[2])
      config.model_config.tokens = UnsafePointer(strings[3])
      config.model_config.provider = UnsafePointer(strings[4])
      config.decoding_method = UnsafePointer(strings[5])
    case .senseVoice:
      strings = [
        file("model.int8.onnx"), file("tokens.txt"), strdup("cpu"), strdup(""), strdup("greedy_search"),
      ]
      config.model_config.sense_voice.model = UnsafePointer(strings[0])
      config.model_config.tokens = UnsafePointer(strings[1])
      config.model_config.provider = UnsafePointer(strings[2])
      config.model_config.sense_voice.language = UnsafePointer(strings[3])
      config.model_config.sense_voice.use_itn = 1
      config.decoding_method = UnsafePointer(strings[4])
    }
    defer { strings.forEach { free($0) } }
    guard let recognizer = SherpaOnnxCreateOfflineRecognizer(&config) else { throw SpeechError.modelLoadFailed }
    self.directory = directory
    self.model = model
    self.recognizer = recognizer
  }

  deinit {
    SherpaOnnxDestroyOfflineRecognizer(recognizer)
  }

  func decode(_ samples: [Float]) -> String {
    guard !samples.isEmpty, let stream = SherpaOnnxCreateOfflineStream(recognizer) else { return "" }
    defer { SherpaOnnxDestroyOfflineStream(stream) }
    if model == .whisper { SherpaOnnxOfflineStreamSetOption(stream, "max_tokens_per_second", "15") }
    samples.withUnsafeBufferPointer { buffer in
      SherpaOnnxAcceptWaveformOffline(stream, Int32(captureSampleRate), buffer.baseAddress, Int32(buffer.count))
    }
    SherpaOnnxDecodeOfflineStream(recognizer, stream)
    guard let result = SherpaOnnxGetOfflineStreamResult(stream) else { return "" }
    defer { SherpaOnnxDestroyOfflineRecognizerResult(result) }
    guard let text = result.pointee.text else { return "" }
    return String(cString: text).trimmingCharacters(in: .whitespacesAndNewlines)
  }
}

/// The sample rate of the microphone audio for Parakeet and ElevenLabs.
private let captureSampleRate = 16_000.0
/// One frame of the level meter and of the audio sent to JavaScript: 100 ms.
private let frameSamples = 1_600

/// The loudness above the room noise, as the desktop voice conversation measures it, in dB.
private struct LoudnessMeter {
  private var noise = Double.infinity
  private var peak = -Double.infinity
  private(set) var level = -100.0

  var floor: Double { noise.isFinite ? noise : level }

  /// From 0 (the room noise) to 1 (the loudest speech so far).
  mutating func loudness(_ frame: ArraySlice<Float>) -> Double {
    var sum = 0.0
    for sample in frame { sum += Double(sample) * Double(sample) }
    let db = 20 * log10(max((sum / Double(max(frame.count, 1))).squareRoot(), 1e-5))
    level = db
    if db > -90 {
      noise = db < noise ? db : min(db, noise + 0.125)
      peak = max(db, peak - 0.06)
    }
    let range = max(12, peak - noise - 6)
    return min(1, max(0, (db - noise - 6) / range))
  }
}

/// The loudness that counts as speech, as on desktop.
private let speechLoudness = 0.3
/// Speech for this long starts a segment; silence for this long after it ends the segment.
private let speechStartFrames = 3
private let segmentEndFrames = 7
/// A segment this long ends even while the user speaks, so one decode stays short.
private let maximumSegmentSamples = 25 * 16_000
/// Silence before speech is kept for this long, so the first word is not cut.
private let leadingSilenceSamples = 4_800
/// How often the words of the current segment are recognized again while the user speaks.
private let interimFrames = 10
private let maximumEngineRestarts = 2

/// The microphone, converted to 16 kHz mono. In `transcribe` mode it cuts the speech into segments
/// at the user's pauses and recognizes each one with the loaded recognizer; in `stream` mode it sends the audio.
private final class SpeechCapture {
  let queue = DispatchQueue(label: "run.openbot.speech.capture", qos: .userInitiated)
  /// Its own engine: the playback engine changes its configuration when a reply starts. Each capture
  /// makes a new one. An engine keeps the microphone format of the route it first saw, and a reply
  /// or a new route between two captures changes that format: the old engine then cannot start.
  /// Only `queue` reads and writes it.
  private(set) var engine = AVAudioEngine()
  private let target = AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: captureSampleRate, channels: 1, interleaved: false)!
  private var meter = LoudnessMeter()
  private var pending: [Float] = []
  private var segment: [Float] = []
  private var loudFrames = 0
  private var quietFrames = 0
  private var spoke = false
  private var framesSinceInterim = 0
  private var interimRunning = false
  /// Each start, finish and cancel makes the work of the session before it stale.
  private(set) var session = 0
  private(set) var mode: String?

  private let recognition: DispatchQueue
  private let recognizer: () -> OfflineSpeechRecognizer?
  private let send: (String, [String: Any]) -> Void
  private let interrupt: () -> Void
  private let release: (AVAudioEngine) -> Void
  private let shareChanged: (Bool) -> Void

  init(
    recognition: DispatchQueue,
    recognizer: @escaping () -> OfflineSpeechRecognizer?,
    send: @escaping (String, [String: Any]) -> Void,
    interrupt: @escaping () -> Void,
    release: @escaping (AVAudioEngine) -> Void,
    shareChanged: @escaping (Bool) -> Void
  ) {
    self.recognition = recognition
    self.recognizer = recognizer
    self.send = send
    self.interrupt = interrupt
    self.release = release
    self.shareChanged = shareChanged
  }

  private var conversation = false
  private var voiceProcessing = false
  private(set) var engineProcessesVoice = false
  private var detector: SpeechDetector?
  private var focus = VoiceFocus()
  private var gate = SpeechGate()
  private var watch = InterruptionWatch()
  private var speakerModel: SpeakerModel?
  private var voiceProfile: (embedding: [Float], threshold: Float)?
  private var speaker: SpeakerCheck?
  private var heardFrames = (all: 0, speech: 0, user: 0, loudest: -100.0)
  private let sharedLock = NSLock()
  private var shared: AVAudioEngine?

  var sharedEngine: AVAudioEngine? {
    sharedLock.lock()
    defer { sharedLock.unlock() }
    return shared
  }

  private func share(_ engine: AVAudioEngine?) {
    sharedLock.lock()
    let changed = (shared == nil) != (engine == nil)
    shared = engine
    sharedLock.unlock()
    if changed { shareChanged(engine != nil) }
  }

  func converse(_ active: Bool, voiceProcessing wanted: Bool) {
    let processing = active && wanted
    guard active != conversation || processing != voiceProcessing else { return }
    conversation = active
    voiceProcessing = processing
    if active {
      if detector == nil {
        detector = SpeechDetector()
        if detector == nil { voiceAudioLog.error("Speech detector did not load; the loudness decides alone") }
      }
      focus = VoiceFocus()
      gate.reset()
    }
    buildSpeakerCheck()
    voiceAudioLog.notice("Conversation audio: active=\(active, privacy: .public) voiceProcessing=\(processing, privacy: .public)")
    guard mode == nil else { return }
    if !active {
      guard !keepsEngine else { return }
      stopEngine()
      engine = AVAudioEngine()
    } else if engine.isRunning, engineProcessesVoice != processing {
      stopEngine()
      try? openEngine()
    }
  }

  private var accepting = false
  private(set) var keepsEngine = false
  private var speechRequest: SFSpeechAudioBufferRecognitionRequest?
  private var speechTask: SFSpeechRecognitionTask?
  private var speechRecognizer: SFSpeechRecognizer?
  private var speechHeard = false
  private var speechFellBack = false
  private var speechTaskId = 0
  private var engineRestartsLeft = 0

  func start(mode: String, locale: String?, restartsEngine: Bool = false) throws {
    let interrupted = self.mode == "monitor" && watch.fired ? watch.speech() : []
    session += 1
    self.mode = mode
    engineRestartsLeft = restartsEngine ? maximumEngineRestarts : 0
    reset()
    if !conversation { meter = LoudnessMeter() }
    if mode == "speech" { try startSpeech(locale: locale) }
    let processing = conversation && voiceProcessing
    if !((keepsEngine || conversation) && engine.isRunning && engineProcessesVoice == processing) {
      stopEngine()
      try openEngine()
    }
    detector?.reset()
    gate.reset()
    speaker?.reset()
    watch = InterruptionWatch()
    accepting = true
    if conversation, mode != "monitor", !interrupted.isEmpty { replay(interrupted) }
  }

  private func replay(_ frames: [ArraySlice<Float>]) {
    gate.open()
    switch mode {
    case "speech":
      frames.forEach(appendSpeech)
    case "stream":
      frames.forEach(sendAudio)
    default:
      frames.forEach { segment.append(contentsOf: $0) }
      spoke = true
      loudFrames = speechStartFrames
    }
  }

  func keep(_ active: Bool) {
    keepsEngine = active
    if active {
      revive()
    } else if mode == nil, !conversation {
      stopEngine()
      engine = AVAudioEngine()
    }
  }

  private func startSpeech(locale: String?) throws {
    guard SFSpeechRecognizer.authorizationStatus() == .authorized else { throw CaptureError.permission }
    let chosen = locale.flatMap { $0.isEmpty ? nil : SFSpeechRecognizer(locale: Locale(identifier: $0)) }
    guard let recognizer = chosen ?? SFSpeechRecognizer(), recognizer.isAvailable else { throw CaptureError.noRecognizer }
    speechRecognizer = recognizer
    speechHeard = false
    speechFellBack = false
    runSpeech(onDevice: recognizer.supportsOnDeviceRecognition)
  }

  private func runSpeech(onDevice: Bool) {
    guard let recognizer = speechRecognizer else { return }
    let request = SFSpeechAudioBufferRecognitionRequest()
    request.shouldReportPartialResults = true
    request.taskHint = .dictation
    request.requiresOnDeviceRecognition = onDevice
    if #available(iOS 16.0, *) { request.addsPunctuation = true }
    let own = session
    speechTaskId += 1
    let task = speechTaskId
    speechRequest = request
    speechTask = recognizer.recognitionTask(with: request) { [weak self] result, error in
      guard let self else { return }
      let text = result?.bestTranscription.formattedString
      let final = result?.isFinal == true
      self.queue.async {
        guard own == self.session, task == self.speechTaskId, self.mode == "speech" else { return }
        if let text {
          if !text.isEmpty { self.speechHeard = true }
          self.send("onCaptureText", ["text": text, "final": final])
        }
        guard final || error != nil else { return }
        let code = error.flatMap(speechErrorCode)
        if let code, onDevice, !self.speechHeard, !self.speechFellBack, self.accepting, speechRetriesOnServer(code) {
          self.speechFellBack = true
          self.speechTask?.cancel()
          self.runSpeech(onDevice: false)
          return
        }
        self.close()
        self.end(error: code)
      }
    }
  }

  private func stopSpeech() {
    speechTask?.cancel()
    speechTask = nil
    speechRequest = nil
  }

  func revive() {
    guard keepsEngine || conversation, mode == nil, !engine.isRunning else { return }
    voiceAudioLog.notice("Capture engine revives: conversation=\(self.conversation, privacy: .public) keep=\(self.keepsEngine, privacy: .public)")
    stopEngine()
    try? openEngine()
  }

  private func openEngine() throws {
    let audio = AVAudioSession.sharedInstance()
    guard audio.recordPermission == .granted else { throw CaptureError.permission }
    NotificationCenter.default.post(name: Notification.Name("run.openbot.voice.captureWillOpen"), object: nil)
    if conversation && voiceProcessing {
      try activateCallSession("capture", [.defaultToSpeaker, .allowBluetoothHFP], mode: .voiceChat) { session in
        session.category != .playAndRecord || session.mode != .voiceChat
          || !session.categoryOptions.contains(.allowBluetoothHFP) || sessionMixingIsWrong(session)
      }
    } else {
      try activateCallSession("capture", [.defaultToSpeaker, .allowBluetoothHFP, .allowBluetoothA2DP]) { _ in true }
    }
    allowHapticsWhileRecording()
    engine = AVAudioEngine()
    let input = engine.inputNode
    engineProcessesVoice = false
    if conversation && voiceProcessing {
      do {
        try input.setVoiceProcessingEnabled(true)
        input.isVoiceProcessingAGCEnabled = false
        if #available(iOS 17.0, *) {
          input.voiceProcessingOtherAudioDuckingConfiguration = AVAudioVoiceProcessingOtherAudioDuckingConfiguration(
            enableAdvancedDucking: false,
            duckingLevel: .min
          )
        }
        _ = engine.mainMixerNode
        engineProcessesVoice = true
      } catch {
        let failure = error as NSError
        voiceAudioLog.error(
          "Voice processing did not start: \(failure.domain, privacy: .public) \(failure.code, privacy: .public)"
        )
      }
    }
    let hardware = input.inputFormat(forBus: 0)
    guard hardware.sampleRate > 0, hardware.channelCount > 0 else { throw CaptureError.noMicrophone }
    // A reply that plays, or a new route, changes the session between two captures, and the input
    // node can still report the format of the route before. A tap with a format that differs from
    // the hardware raises an Objective-C exception. So the tap takes the format of the node itself,
    // and the converter follows the buffers it gets. A route that changes during the start can
    // still make the tap raise; caught, the start fails and the app continues.
    var converter: AVAudioConverter?
    try EXUtilities.catchException { [self] in
      input.installTap(onBus: 0, bufferSize: 4_096, format: nil) { [weak self] buffer, _ in
        guard let self else { return }
        if converter?.inputFormat != buffer.format { converter = AVAudioConverter(from: buffer.format, to: self.target) }
        guard let converter, let samples = self.convert(buffer, with: converter) else { return }
        self.queue.async {
          self.lastFrame = DispatchTime.now()
          guard self.accepting else { return }
          self.receive(samples)
        }
      }
    }
    if engineProcessesVoice { shareChanged(true) }
    engine.prepare()
    do {
      try logSessionCall("capture engine start") { try engine.start() }
    } catch {
      input.removeTap(onBus: 0)
      if engineProcessesVoice { shareChanged(false) }
      engineProcessesVoice = false
      throw error
    }
    if engineProcessesVoice { share(engine) }
    engineGeneration += 1
    lastFrame = DispatchTime.now()
    watchFrames(engineGeneration)
    let session = AVAudioSession.sharedInstance()
    let route = routeState(session)
    let state = sessionState(session)
    voiceAudioLog.notice(
      "Capture engine started: voiceProcessing=\(self.engineProcessesVoice, privacy: .public) rate=\(hardware.sampleRate, privacy: .public) channels=\(hardware.channelCount, privacy: .public) \(route, privacy: .public) [\(state, privacy: .public)]"
    )
  }

  private var engineGeneration = 0
  private var lastFrame = DispatchTime.now()

  private func watchFrames(_ generation: Int) {
    queue.asyncAfter(deadline: .now() + 1) { [weak self] in
      guard let self, generation == self.engineGeneration, self.engine.isRunning else { return }
      let silentFor = DispatchTime.now().uptimeNanoseconds - self.lastFrame.uptimeNanoseconds
      guard silentFor > 1_500_000_000 else {
        self.watchFrames(generation)
        return
      }
      voiceAudioLog.error("Capture engine gets no audio: it opens again (mode=\(self.mode ?? "none", privacy: .public))")
      self.stopEngine()
      do {
        try self.openEngine()
      } catch {
        self.fail("interrupted")
      }
    }
  }

  /// Runs on `queue`. Recognizes the speech that is left, then sends the end after it.
  func finish() {
    guard mode != nil else { return }
    close()
    let own = session
    if mode == "speech" {
      guard let request = speechRequest else {
        end(error: nil)
        return
      }
      request.endAudio()
    } else if mode == "transcribe" {
      if spoke { commit() }
      recognition.async { [weak self] in
        guard let self else { return }
        self.queue.async {
          guard own == self.session else { return }
          self.end(error: nil)
        }
      }
    } else {
      if mode == "stream", !pending.isEmpty, !conversation || gate.isOpen { sendAudio(pending[...]) }
      end(error: nil)
    }
  }

  /// Runs on `queue`. No event follows.
  func cancel() {
    logHeard()
    close()
    stopSpeech()
    session += 1
    mode = nil
    reset()
  }

  func engineStopped() {
    guard !engine.isRunning else { return }
    if mode != nil, accepting, engineRestartsLeft > 0 {
      engineRestartsLeft -= 1
      voiceAudioLog.notice("Capture engine restarts: mode=\(self.mode ?? "none", privacy: .public) left=\(self.engineRestartsLeft, privacy: .public)")
      stopEngine()
      do {
        try openEngine()
        return
      } catch {
        let failure = error as NSError
        voiceAudioLog.error(
          "Capture engine did not restart: \(failure.domain, privacy: .public) \(failure.code, privacy: .public)"
        )
      }
    }
    fail("interrupted")
    revive()
  }

  /// Runs on `queue`. The microphone stopped without a finish, such as for a phone call.
  func fail(_ code: String) {
    voiceAudioLog.notice(
      "Capture fails: \(code, privacy: .public) mode=\(self.mode ?? "none", privacy: .public) running=\(self.engine.isRunning, privacy: .public)"
    )
    guard mode != nil else { return }
    close()
    stopSpeech()
    end(error: code)
  }

  private func close() {
    accepting = false
    if !keepsEngine, !conversation { stopEngine() }
  }

  func useSpeakerModel(_ model: SpeakerModel?) {
    speakerModel = model
    buildSpeakerCheck()
  }

  func useVoiceProfile(_ embedding: [Float]?, threshold: Float) {
    voiceProfile = embedding.map { ($0, threshold) }
    buildSpeakerCheck()
  }

  private func buildSpeakerCheck() {
    guard conversation, let speakerModel, let voiceProfile else {
      speaker = nil
      return
    }
    speaker = SpeakerCheck(model: speakerModel, profile: voiceProfile.embedding, threshold: voiceProfile.threshold)
  }

  private func logHeard() {
    guard conversation, heardFrames.all > 0 else { return }
    let level = focus.userLevel.map { String(format: "%.0f", $0) } ?? "none"
    let scores = speaker?.takeScores().map { String(format: "%.2f", $0) }.joined(separator: ",") ?? "off"
    voiceAudioLog.notice(
      "Capture heard: mode=\(self.mode ?? "none", privacy: .public) frames=\(self.heardFrames.all, privacy: .public) speech=\(self.heardFrames.speech, privacy: .public) user=\(self.heardFrames.user, privacy: .public) loudest=\(String(format: "%.0f", self.heardFrames.loudest), privacy: .public) noise=\(String(format: "%.0f", self.meter.floor), privacy: .public) userLevel=\(level, privacy: .public) voiceScores=\(scores, privacy: .public) voiceProcessing=\(self.engineProcessesVoice, privacy: .public)"
    )
    heardFrames = (0, 0, 0, -100)
  }

  private func end(error: String?) {
    logHeard()
    speechTask = nil
    speechRequest = nil
    session += 1
    mode = nil
    reset()
    send("onCaptureEnd", error.map { ["error": $0] } ?? [:])
  }

  private func reset() {
    pending.removeAll()
    segment.removeAll()
    loudFrames = 0
    quietFrames = 0
    spoke = false
    framesSinceInterim = 0
  }

  private func stopEngine() {
    engineGeneration += 1
    let processed = engineProcessesVoice
    if engine.isRunning {
      voiceAudioLog.notice("Capture engine stops: voiceProcessing=\(processed, privacy: .public) mode=\(self.mode ?? "none", privacy: .public)")
    }
    if processed { share(nil) }
    if engine.isRunning { engine.stop() }
    engine.inputNode.removeTap(onBus: 0)
    if processed { release(engine) }
    engineProcessesVoice = false
  }

  /// Runs on the tap's thread, one buffer after another, so the converter keeps its state.
  private func convert(_ buffer: AVAudioPCMBuffer, with converter: AVAudioConverter) -> [Float]? {
    let capacity = AVAudioFrameCount(Double(buffer.frameLength) * captureSampleRate / buffer.format.sampleRate) + 1
    guard let output = AVAudioPCMBuffer(pcmFormat: target, frameCapacity: capacity) else { return nil }
    var consumed = false
    var error: NSError?
    converter.convert(to: output, error: &error) { _, status in
      if consumed {
        status.pointee = .noDataNow
        return nil
      }
      consumed = true
      status.pointee = .haveData
      return buffer
    }
    guard error == nil, let channel = output.floatChannelData?[0] else { return nil }
    return Array(UnsafeBufferPointer(start: channel, count: Int(output.frameLength)))
  }

  private func receive(_ samples: [Float]) {
    pending.append(contentsOf: samples)
    while pending.count >= frameSamples {
      let frame = pending[0..<frameSamples]
      handle(frame)
      pending.removeFirst(frameSamples)
    }
  }

  private func handle(_ frame: ArraySlice<Float>) {
    let loudness = meter.loudness(frame)
    var speaking = loudness >= speechLoudness
    var frames = [frame]
    if conversation {
      let speech = detector?.hears(frame) ?? speaking
      let replying = mode == "monitor"
      speaking = focus.hearsUser(
        db: meter.level,
        noise: meter.floor,
        speech: speech,
        margin: replying ? VoiceFocus.replyMargin : VoiceFocus.listeningMargin,
        learn: !replying
      )
      heardFrames.all += 1
      if speech { heardFrames.speech += 1 }
      if speaking { heardFrames.user += 1 }
      heardFrames.loudest = max(heardFrames.loudest, meter.level)
      var passed = [(frame: frame, user: speaking)]
      if let checked = speaker?.pass(frame, user: speaking) {
        passed = checked
        if speaker?.state == .rejected { speaking = false }
      }
      if replying {
        send("onCaptureLevel", ["level": loudness * loudness, "speaking": speaking])
        for item in passed where watch.hear(item.frame, user: item.user) {
          voiceAudioLog.notice("The user interrupted the reply")
          interrupt()
          break
        }
        return
      }
      frames = passed.flatMap { gate.pass($0.frame, user: $0.user) }
      if frames.isEmpty, mode == "speech" || mode == "stream" {
        frames = [ArraySlice(repeating: 0, count: frame.count)]
      }
    }
    send("onCaptureLevel", ["level": loudness * loudness, "speaking": speaking])
    if mode == "monitor" { return }
    if mode == "speech" {
      frames.forEach(appendSpeech)
      return
    }
    if mode == "stream" {
      frames.forEach(sendAudio)
      return
    }
    frames.forEach { segment.append(contentsOf: $0) }
    if speaking {
      loudFrames += 1
      quietFrames = 0
      if loudFrames >= speechStartFrames { spoke = true }
    } else {
      loudFrames = 0
      quietFrames += 1
    }
    if !spoke {
      if segment.count > 2 * leadingSilenceSamples { segment.removeFirst(segment.count - leadingSilenceSamples) }
      return
    }
    framesSinceInterim += 1
    if quietFrames >= segmentEndFrames || segment.count >= maximumSegmentSamples {
      commit()
    } else if framesSinceInterim >= interimFrames && !interimRunning {
      interim()
    }
  }

  /// Recognizes the segment once more and sends it as final; the next words start a new segment.
  private func commit() {
    let samples = segment
    let own = session
    segment.removeAll()
    loudFrames = 0
    quietFrames = 0
    spoke = false
    framesSinceInterim = 0
    recognition.async { [weak self] in
      guard let self, let recognizer = self.recognizer() else { return }
      let text = recognizer.decode(samples)
      self.queue.async {
        guard own == self.session else { return }
        self.send("onCaptureText", ["text": text, "final": true])
      }
    }
  }

  /// Shows the words of the segment so far. One runs at a time, so a slow phone skips some.
  private func interim() {
    let samples = segment
    let own = session
    framesSinceInterim = 0
    interimRunning = true
    recognition.async { [weak self] in
      guard let self else { return }
      let text = self.recognizer()?.decode(samples) ?? ""
      self.queue.async {
        self.interimRunning = false
        // A final text of this segment can be on its way already; it is sent after this one.
        guard own == self.session, self.mode == "transcribe" else { return }
        self.send("onCaptureText", ["text": text, "final": false])
      }
    }
  }

  private func appendSpeech(_ frame: ArraySlice<Float>) {
    guard let request = speechRequest,
          let buffer = AVAudioPCMBuffer(pcmFormat: target, frameCapacity: AVAudioFrameCount(frame.count)),
          let channel = buffer.floatChannelData?[0]
    else { return }
    frame.withUnsafeBufferPointer { source in
      if let base = source.baseAddress { channel.update(from: base, count: frame.count) }
    }
    buffer.frameLength = AVAudioFrameCount(frame.count)
    request.append(buffer)
  }

  private func sendAudio(_ frame: ArraySlice<Float>) {
    var data = Data(capacity: frame.count * 2)
    for sample in frame {
      let value = Int16(max(-1, min(1, sample)) * 32_767).littleEndian
      withUnsafeBytes(of: value) { data.append(contentsOf: $0) }
    }
    send("onCaptureAudio", ["pcm": data.base64EncodedString()])
  }
}

private func speechErrorCode(_ error: Error) -> String? {
  let failure = error as NSError
  switch failure.code {
  case 301, 1110:
    return nil
  case 102, 201:
    return "service-not-allowed"
  case 203:
    if let underlying = failure.userInfo[NSUnderlyingErrorKey] as? NSError,
       underlying.domain == "SiriSpeechErrorDomain", underlying.code == 1 {
      return nil
    }
    return "audio-capture"
  case 1100:
    return "busy"
  case 1101, 1107:
    return "network"
  case 1700:
    return "not-allowed"
  default:
    return "audio-capture"
  }
}

private func speechRetriesOnServer(_ code: String) -> Bool {
  code == "audio-capture" || code == "service-not-allowed"
}

private enum CaptureError: Error {
  case permission
  case noMicrophone
  case noRecognizer
}

private final class CuePlayer {
  private let queue = DispatchQueue(label: "run.openbot.speech.cue")
  private var players: [AVAudioPlayer] = []

  func play(_ data: Data) {
    queue.async { [self] in
      players.removeAll { !$0.isPlaying }
      do {
        try activateCallSession("cue", [.defaultToSpeaker, .allowBluetoothA2DP]) { session in
          session.category != .playAndRecord || sessionMixingIsWrong(session)
        }
        let player = try AVAudioPlayer(data: data)
        player.prepareToPlay()
        player.play()
        players.append(player)
      } catch {
        let failure = error as NSError
        voiceAudioLog.error("Cue did not play: \(failure.domain, privacy: .public) \(failure.code, privacy: .public)")
      }
    }
  }
}

private final class SpeechPlayer {
  private let ownEngine = AVAudioEngine()
  private var engine: AVAudioEngine
  private let host: () -> AVAudioEngine?
  private let node = AVAudioPlayerNode()
  /// Changes the speed of the parts and keeps their pitch.
  private let timePitch = AVAudioUnitTimePitch()
  private var format: AVAudioFormat?
  /// The parts that are scheduled, in order. The first one plays.
  private var scheduled: [ScheduledPart] = []
  private var nextToken = 0
  private var paused = false
  private let onStart: (String) -> Void
  private let onDone: (String) -> Void
  let queue = DispatchQueue(label: "run.openbot.speech.playback")

  init(host: @escaping () -> AVAudioEngine?, onStart: @escaping (String) -> Void, onDone: @escaping (String) -> Void) {
    self.host = host
    self.onStart = onStart
    self.onDone = onDone
    engine = ownEngine
    engine.attach(node)
    engine.attach(timePitch)
  }

  func pause() {
    paused = true
    node.pause()
  }

  func resume() {
    guard paused else { return }
    paused = false
    guard engine.isRunning, !scheduled.isEmpty else { return }
    try? EXUtilities.catchException { self.node.play() }
  }

  /// Runs on `queue`. Applies at once, also to the part that plays now.
  func setSpeed(_ speed: Float) {
    timePitch.rate = speed
  }

  /// Runs on `queue`. A part of a stopped reply is dropped by its caller.
  func play(_ part: SpeechPart, isCurrent: @escaping () -> Bool) throws {
    guard
      let format = AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: part.sampleRate, channels: 1, interleaved: false),
      let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: AVAudioFrameCount(part.samples.count)),
      let channel = buffer.floatChannelData?[0]
    else { return }
    part.samples.withUnsafeBufferPointer { source in
      if let base = source.baseAddress { channel.update(from: base, count: part.samples.count) }
    }
    buffer.frameLength = AVAudioFrameCount(part.samples.count)
    try start(format: format)
    let idle = scheduled.isEmpty
    nextToken += 1
    let token = nextToken
    scheduled.append(ScheduledPart(token: token, part: part, isCurrent: isCurrent))
    if idle { onStart(part.id) }
    node.scheduleBuffer(buffer, completionCallbackType: .dataPlayedBack) { [weak self] _ in
      guard let self else { return }
      self.queue.async {
        guard isCurrent(), self.scheduled.first?.token == token else { return }
        self.scheduled.removeFirst()
        self.onDone(part.id)
        if let next = self.scheduled.first { self.onStart(next.part.id) }
      }
    }
  }

  /// Runs on `queue`. The completions of the dropped parts see that they are not current.
  func stop() {
    scheduled.removeAll()
    paused = false
    node.stop()
  }

  func leave(_ shared: AVAudioEngine) {
    guard engine === shared else { return }
    let wasPaused = paused
    let left = scheduled.filter { $0.isCurrent() }
    scheduled.removeAll()
    paused = false
    try? move(to: ownEngine)
    if wasPaused {
      left.forEach { onDone($0.part.id) }
      return
    }
    for entry in left {
      do {
        try play(entry.part, isCurrent: entry.isCurrent)
      } catch {
        onDone(entry.part.id)
      }
    }
  }

  private func move(to target: AVAudioEngine) throws {
    let previous = engine
    try EXUtilities.catchException { [self] in
      node.stop()
      previous.detach(timePitch)
      previous.detach(node)
      target.attach(node)
      target.attach(timePitch)
    }
    if previous === ownEngine, ownEngine.isRunning { ownEngine.stop() }
    engine = target
    format = nil
    voiceAudioLog.notice("Reply player moved: shared=\(target !== self.ownEngine, privacy: .public)")
  }

  private func start(format: AVAudioFormat) throws {
    // The recognizer leaves the session in its measurement mode, which plays quietly. A reply plays
    // at the normal volume on the speaker, and the ringer switch does not silence it.
    let shared = host().flatMap { $0.isRunning ? $0 : nil }
    if shared == nil {
      try activateCallSession("reply", [.defaultToSpeaker, .allowBluetoothA2DP]) { session in
        session.category != .playAndRecord || session.mode != .default || sessionMixingIsWrong(session)
      }
    }
    let target = shared ?? ownEngine
    if target !== engine, scheduled.isEmpty { try move(to: target) }
    if self.format != format {
      // A new sample rate, such as a reply of the other voice engine, needs a new connection.
      try EXUtilities.catchException { [self] in
        node.stop()
        engine.disconnectNodeOutput(node)
        engine.disconnectNodeOutput(timePitch)
        engine.connect(node, to: timePitch, format: format)
        engine.connect(timePitch, to: engine.mainMixerNode, format: format)
      }
      self.format = format
    }
    if !engine.isRunning {
      engine.prepare()
      try engine.start()
    }
    // A session change, such as a capture that starts during a voice conversation, can stop the
    // engine after the check above. The play then raises an Objective-C exception, which stops the
    // app; caught, it fails only this part.
    if !node.isPlaying, !paused { try EXUtilities.catchException { self.node.play() } }
  }
}

private final class AppPresence {
  static let shared = AppPresence()
  private let lock = NSLock()
  private var active = false
  private var observers: [NSObjectProtocol] = []

  private init() {
    let center = NotificationCenter.default
    observers = [
      center.addObserver(forName: AVAudioSession.routeChangeNotification, object: nil, queue: nil) { notification in
        let reason = (notification.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt) ?? 0
        let session = AVAudioSession.sharedInstance()
        let state = sessionState(session)
        let route = routeState(session)
        voiceAudioLog.notice("Route changed: reason=\(reason, privacy: .public) \(route, privacy: .public) [\(state, privacy: .public)]")
      },
      center.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: nil) { [weak self] _ in
        self?.set(true)
      },
      center.addObserver(forName: UIApplication.willResignActiveNotification, object: nil, queue: nil) { [weak self] _ in
        self?.set(false)
      },
    ]
    DispatchQueue.main.async { [weak self] in
      self?.set(UIApplication.shared.applicationState == .active)
    }
  }

  var isActive: Bool {
    lock.lock()
    defer { lock.unlock() }
    return active
  }

  private func set(_ value: Bool) {
    lock.lock()
    active = value
    lock.unlock()
  }
}

private func sessionOptions(
  _ options: AVAudioSession.CategoryOptions,
  for session: AVAudioSession
) -> AVAudioSession.CategoryOptions {
  if AppPresence.shared.isActive { return options }
  if session.category == .playAndRecord, !session.categoryOptions.contains(.mixWithOthers) { return options }
  return options.union(.mixWithOthers)
}

private func sessionMixingIsWrong(_ session: AVAudioSession) -> Bool {
  AppPresence.shared.isActive && session.categoryOptions.contains(.mixWithOthers)
}

private let callSessionLock = NSLock()

private func activateCallSession(
  _ name: String,
  _ base: AVAudioSession.CategoryOptions,
  mode: AVAudioSession.Mode = .default,
  when needed: (AVAudioSession) -> Bool
) throws {
  callSessionLock.lock()
  defer { callSessionLock.unlock() }
  let session = AVAudioSession.sharedInstance()
  do {
    if needed(session) {
      let options = sessionOptions(base, for: session)
      try logSessionCall("\(name) setCategory") {
        try session.setCategory(.playAndRecord, mode: mode, options: options)
      }
    }
    try logSessionCall("\(name) setActive") { try session.setActive(true) }
  } catch let failure as NSError
    where failure.code == AVAudioSession.ErrorCode.cannotInterruptOthers.rawValue && !AppPresence.shared.isActive
  {
    try logSessionCall("\(name) setActive false") { try session.setActive(false) }
    try logSessionCall("\(name) setCategory mixable") {
      try session.setCategory(.playAndRecord, mode: mode, options: base.union(.mixWithOthers))
    }
    try logSessionCall("\(name) setActive again") { try session.setActive(true) }
  }
}

private final class AudioHold {
  let engine = AVAudioEngine()
  private let node = AVAudioPlayerNode()
  private let format = AVAudioFormat(standardFormatWithSampleRate: 44_100, channels: 1)
  private var silence: AVAudioPCMBuffer?
  private var connected = false
  private(set) var active = false
  private var suspended = false
  let queue = DispatchQueue(label: "run.openbot.speech.hold")

  func suspend(_ value: Bool) {
    guard suspended != value else { return }
    suspended = value
    voiceAudioLog.notice("Audio hold suspended: \(value, privacy: .public) active=\(self.active, privacy: .public)")
    if value {
      node.stop()
      if engine.isRunning { engine.stop() }
    } else {
      resume()
    }
  }

  init() {
    engine.attach(node)
    if let format {
      let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: 44_100)
      if let buffer, let channel = buffer.floatChannelData?[0] {
        buffer.frameLength = buffer.frameCapacity
        channel.update(repeating: 0, count: Int(buffer.frameLength))
      }
      silence = buffer
    }
  }

  func start() {
    active = true
    resume()
  }

  func resume() {
    guard active, !suspended, let silence else { return }
    try? activateCallSession("hold", [.defaultToSpeaker, .allowBluetoothHFP, .allowBluetoothA2DP]) { session in
      session.category != .playAndRecord || sessionMixingIsWrong(session)
    }
    if !connected {
      engine.connect(node, to: engine.mainMixerNode, format: silence.format)
      connected = true
    }
    if !engine.isRunning {
      voiceAudioLog.notice("Audio hold engine starts")
      engine.prepare()
      do {
        try logSessionCall("hold engine start") { try engine.start() }
      } catch {
        return
      }
    }
    if !node.isPlaying {
      try? EXUtilities.catchException { [self] in
        node.scheduleBuffer(silence, at: nil, options: .loops)
        node.play()
      }
    }
  }

  func stop() {
    active = false
    node.stop()
    if engine.isRunning { engine.stop() }
  }
}

public class SpeechModule: Module {
  private let synthesis = DispatchQueue(label: "run.openbot.speech.synthesis", qos: .userInitiated)
  private var voice: SupertonicVoice?
  /// Only `recognitionQueue` reads and writes it.
  private var recognizer: OfflineSpeechRecognizer?
  private let recognitionQueue = DispatchQueue(label: "run.openbot.speech.recognition", qos: .userInitiated)
  private var observers: [NSObjectProtocol] = []
  private lazy var capture: SpeechCapture = SpeechCapture(
    recognition: recognitionQueue,
    recognizer: { [weak self] in self?.recognizer },
    send: { [weak self] name, body in self?.sendEvent(name, body) },
    interrupt: { [weak self] in
      guard let self else { return }
      let player = self.player
      player.queue.async { player.pause() }
      self.sendEvent("onInterruption", [:])
    },
    release: { [weak self] shared in
      guard let player = self?.player else { return }
      player.queue.sync { player.leave(shared) }
    },
    shareChanged: { [weak self] sharing in
      guard let self else { return }
      let hold = self.hold
      if sharing {
        hold.queue.sync { hold.suspend(true) }
      } else {
        hold.queue.asyncAfter(deadline: .now() + 1) { [weak self] in
          guard let self, self.capture.sharedEngine == nil else { return }
          hold.suspend(false)
        }
      }
    }
  )
  private let lock = NSLock()
  /// Each stop makes the parts that wait or play stale.
  private var generation = 0
  private let hold = AudioHold()
  private var speakerModel: SpeakerModel?
  private let cuePlayer = CuePlayer()
  private lazy var player: SpeechPlayer = SpeechPlayer(
    host: { [weak self] in self?.capture.sharedEngine },
    onStart: { [weak self] id in self?.sendEvent("onSpeechStart", ["id": id]) },
    onDone: { [weak self] id in self?.sendEvent("onSpeechDone", ["id": id]) }
  )

  /// Loads a recognizer on the recognition queue. The same directory and model keep the loaded one.
  private func loadRecognizer(_ directory: URL, model: OfflineSpeechRecognizer.Model, threads: Int, promise: Promise) {
    recognitionQueue.async {
      if self.recognizer?.directory == directory.path && self.recognizer?.model == model {
        promise.resolve(nil)
        return
      }
      self.recognizer = nil
      do {
        self.recognizer = try OfflineSpeechRecognizer(directory: directory.path, model: model, threads: threads)
        promise.resolve(nil)
      } catch {
        promise.reject("ERR_SPEECH_MODEL", "The speech recognition model could not load.")
      }
    }
  }

  private func currentGeneration() -> Int {
    lock.lock()
    defer { lock.unlock() }
    return generation
  }

  private func enqueue(_ part: SpeechPart, generation own: Int) {
    let player = self.player
    player.queue.async { [weak self] in
      guard let self, own == self.currentGeneration() else { return }
      do {
        try player.play(part) { [weak self] in own == self?.currentGeneration() }
      } catch {
        self.sendEvent("onSpeechError", ["id": part.id, "code": "playback-failed"])
      }
    }
  }

  public func definition() -> ModuleDefinition {
    Name("OpenBotSpeech")

    Events(
      "onSpeechStart",
      "onSpeechDone",
      "onSpeechError",
      "onCaptureLevel",
      "onCaptureAudio",
      "onCaptureText",
      "onCaptureEnd",
      "onInterruption"
    )

    OnCreate { [self] in
      _ = AppPresence.shared
      let center = NotificationCenter.default
      // A phone call or another app takes the microphone, or the route changes, such as headphones
      // that connect: the engine stops, and the session ends with what it heard.
      let capture = self.capture
      let stopped = { (_: Notification) in
        capture.queue.async { capture.fail("interrupted") }
      }
      let hold = self.hold
      observers = [
        center.addObserver(forName: AVAudioSession.interruptionNotification, object: nil, queue: nil) { notification in
          let type = (notification.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt).flatMap(AVAudioSession.InterruptionType.init)
          let reason = (notification.userInfo?[AVAudioSessionInterruptionReasonKey] as? UInt) ?? 0
          let state = sessionState(AVAudioSession.sharedInstance())
          voiceAudioLog.notice(
            "Session interruption: \(type == .began ? "began" : "ended", privacy: .public) reason=\(reason, privacy: .public) [\(state, privacy: .public)]"
          )
          if type == .began { stopped(notification) }
          if type == .ended {
            hold.queue.async { hold.resume() }
            capture.queue.async { capture.revive() }
          }
        },
        center.addObserver(forName: .AVAudioEngineConfigurationChange, object: hold.engine, queue: nil) { _ in
          voiceAudioLog.notice("Audio hold engine configuration changed: running=\(hold.engine.isRunning, privacy: .public)")
          hold.queue.async { hold.resume() }
        },
        center.addObserver(forName: AVAudioSession.mediaServicesWereResetNotification, object: nil, queue: nil) { _ in
          voiceAudioLog.error("Media services were reset")
          hold.queue.async { hold.resume() }
          capture.queue.async { capture.revive() }
        },
        // The notice can also come for the change that the start itself made; only a stopped engine
        // ends it. Each capture has a new engine, so the notice names the engine of the capture.
        center.addObserver(forName: .AVAudioEngineConfigurationChange, object: nil, queue: nil) { notification in
          let changed = (notification.object as AnyObject?).map(ObjectIdentifier.init)
          capture.queue.async {
            guard changed == ObjectIdentifier(capture.engine) else { return }
            voiceAudioLog.notice(
              "Capture engine configuration changed: running=\(capture.engine.isRunning, privacy: .public) mode=\(capture.mode ?? "none", privacy: .public)"
            )
            capture.engineStopped()
          }
        },
        // About 1 GB that the next session can load again.
        center.addObserver(forName: UIApplication.didReceiveMemoryWarningNotification, object: nil, queue: nil) { [weak self] _ in
          guard let self else { return }
          capture.queue.async {
            guard capture.mode == nil else { return }
            self.recognitionQueue.async { self.recognizer = nil }
          }
        },
        center.addObserver(forName: UIResponder.keyboardDidShowNotification, object: nil, queue: .main) { _ in
          rememberKeyboardLanguage()
        },
        center.addObserver(forName: UITextInputMode.currentInputModeDidChangeNotification, object: nil, queue: .main) { _ in
          rememberKeyboardLanguage()
        },
      ]
    }

    AsyncFunction("keyboardLanguage") { () -> String? in
      rememberKeyboardLanguage() ?? UserDefaults.standard.string(forKey: keyboardLanguageKey)
    }.runOnQueue(.main)

    /// Loads Parakeet from a downloaded model directory. A second call with the same directory keeps
    /// the loaded model.
    AsyncFunction("loadRecognizer") { (directory: URL, threads: Int, promise: Promise) in
      self.loadRecognizer(directory, model: .parakeet, threads: threads, promise: promise)
    }

    /// Loads Qwen3-ASR from a downloaded model directory. A second call with the same directory keeps
    /// the loaded model.
    AsyncFunction("loadQwenRecognizer") { (directory: URL, threads: Int, promise: Promise) in
      self.loadRecognizer(directory, model: .qwen3Asr, threads: threads, promise: promise)
    }

    AsyncFunction("loadWhisperRecognizer") { (directory: URL, threads: Int, promise: Promise) in
      self.loadRecognizer(directory, model: .whisper, threads: threads, promise: promise)
    }

    AsyncFunction("loadZipformerRecognizer") { (directory: URL, threads: Int, promise: Promise) in
      self.loadRecognizer(directory, model: .zipformer, threads: threads, promise: promise)
    }

    AsyncFunction("loadSenseVoiceRecognizer") { (directory: URL, threads: Int, promise: Promise) in
      self.loadRecognizer(directory, model: .senseVoice, threads: threads, promise: promise)
    }

    /// Frees the recognizer, such as before its files are deleted.
    AsyncFunction("unloadRecognizer") { (promise: Promise) in
      self.recognitionQueue.async {
        self.recognizer = nil
        promise.resolve(nil)
      }
    }

    AsyncFunction("loadSpeakerModel") { (file: URL, threads: Int, promise: Promise) in
      self.recognitionQueue.async {
        guard let model = SpeakerModel(path: file.path, threads: threads) else {
          promise.reject("ERR_SPEAKER_MODEL", "The speaker model did not load.")
          return
        }
        self.speakerModel = model
        let capture = self.capture
        capture.queue.async { capture.useSpeakerModel(model) }
        promise.resolve(nil)
      }
    }

    AsyncFunction("unloadSpeakerModel") { (promise: Promise) in
      self.recognitionQueue.async {
        self.speakerModel = nil
        let capture = self.capture
        capture.queue.async { capture.useSpeakerModel(nil) }
        promise.resolve(nil)
      }
    }

    AsyncFunction("speakerEmbedding") { (pcm: Uint8Array, promise: Promise) in
      let data = Data(bytes: pcm.rawPointer, count: pcm.byteLength)
      self.recognitionQueue.async {
        guard let model = self.speakerModel else {
          promise.reject("ERR_SPEAKER_MODEL", "The speaker model is not loaded.")
          return
        }
        var samples = [Float](repeating: 0, count: data.count / 2)
        data.withUnsafeBytes { raw in
          for index in samples.indices {
            samples[index] = Float(Int16(littleEndian: raw.loadUnaligned(fromByteOffset: index * 2, as: Int16.self))) / 32_768
          }
        }
        let speech = speechSamples(samples, frame: frameSamples)
        guard let vector = profileEmbedding(model, speech: speech, window: Int(captureSampleRate * 1.5)) else {
          promise.reject("ERR_SPEAKER_EMBEDDING", "The voice was too short.")
          return
        }
        promise.resolve(vector.map(Double.init))
      }
    }

    Function("setVoiceProfile") { (embedding: [Double]?, threshold: Double) in
      let profile = embedding.flatMap { unitVector($0.map(Float.init)) }
      let capture = self.capture
      capture.queue.async { capture.useVoiceProfile(profile, threshold: Float(threshold)) }
    }

    AsyncFunction("startCapture") { (mode: String, locale: String?, restartsEngine: Bool?, promise: Promise) in
      let capture = self.capture
      let captureMode = ["stream", "speech", "monitor"].contains(mode) ? mode : "transcribe"
      capture.queue.async {
        do {
          try capture.start(mode: captureMode, locale: locale, restartsEngine: restartsEngine ?? false)
          promise.resolve(nil)
        } catch CaptureError.permission {
          capture.cancel()
          promise.reject("ERR_CAPTURE_PERMISSION", "Microphone access is off.")
        } catch {
          let failure = error as NSError
          voiceAudioLog.error(
            "Capture did not start: \(failure.domain, privacy: .public) \(failure.code, privacy: .public)"
          )
          capture.cancel()
          promise.reject("ERR_CAPTURE", "The microphone could not start.")
        }
      }
    }

    /// Lets haptics play while the microphone records. The phone recognizer opens its own session,
    /// which iOS starts with haptics silenced, so JavaScript calls this when that recognizer listens.
    Function("allowHapticsWhileRecording") {
      allowHapticsWhileRecording()
    }

    /// GPT live voice: WebRTC sets the session to voice chat, which plays on the earpiece. This keeps
    /// the voice chat mode, so echo cancellation stays on, and adds the loudspeaker as the output when
    /// no headset is connected. WebRTC sets its own options again when it starts its audio, so
    /// JavaScript calls this after that; a call when the options are already set changes nothing.
    /// `false` changes nothing: WebRTC ends its session, and the next capture or reply sets its own.
    Function("setCallAudio") { (active: Bool) in
      guard active else { return }
      let session = AVAudioSession.sharedInstance()
      let options: AVAudioSession.CategoryOptions = [.defaultToSpeaker, .allowBluetoothHFP]
      if session.category == .playAndRecord && session.mode == .voiceChat && session.categoryOptions.contains(options) {
        return
      }
      try? session.setCategory(.playAndRecord, mode: .voiceChat, options: options)
      allowHapticsWhileRecording()
    }

    Function("playCue") { (wav: Uint8Array) in
      self.cuePlayer.play(Data(bytes: wav.rawPointer, count: wav.byteLength))
    }

    Function("setConversation") { (active: Bool, voiceProcessing: Bool) in
      let capture = self.capture
      capture.queue.async { capture.converse(active, voiceProcessing: voiceProcessing) }
    }

    Function("conversationDuplex") { () -> Bool in
      if self.capture.sharedEngine != nil { return true }
      let headphones: Set<AVAudioSession.Port> = [.headphones, .bluetoothA2DP, .bluetoothHFP, .bluetoothLE]
      return AVAudioSession.sharedInstance().currentRoute.outputs.contains { headphones.contains($0.portType) }
    }

    Function("pausePlayback") {
      let player = self.player
      player.queue.async { player.pause() }
    }

    Function("resumePlayback") {
      let player = self.player
      player.queue.async { player.resume() }
    }

    Function("holdAudio") { (active: Bool) in
      let hold = self.hold
      hold.queue.async {
        if active { hold.start() } else { hold.stop() }
      }
    }

    Function("keepMicrophone") { (active: Bool) in
      let capture = self.capture
      capture.queue.async { capture.keep(active) }
    }

    /// Closes the microphone, sends the text of the speech that is left, then `onCaptureEnd`.
    Function("finishCapture") {
      let capture = self.capture
      capture.queue.async { capture.finish() }
    }

    /// Closes the microphone and drops the speech that was not sent.
    Function("cancelCapture") {
      let capture = self.capture
      capture.queue.async { capture.cancel() }
    }

    /// Loads Supertonic 3 from a downloaded model directory. A second call with the same directory
    /// keeps the loaded model.
    AsyncFunction("load") { (directory: URL, threads: Int, promise: Promise) in
      self.synthesis.async {
        if self.voice?.directory == directory.path {
          promise.resolve(nil)
          return
        }
        self.voice = nil
        do {
          self.voice = try SupertonicVoice(directory: directory.path, threads: threads)
          promise.resolve(nil)
        } catch {
          promise.reject("ERR_SPEECH_MODEL", "The speech model could not load.")
        }
      }
    }

    /// The directory for downloaded voice models: Application Support, out of the backup. The phone
    /// can download the files again, so they must not fill the user's iCloud backup.
    Function("modelRoot") { () throws -> String in
      var root = try FileManager.default
        .url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
        .appendingPathComponent("voice", isDirectory: true)
      try FileManager.default.createDirectory(at: root, withIntermediateDirectories: true)
      var values = URLResourceValues()
      values.isExcludedFromBackup = true
      try root.setResourceValues(values)
      return root.absoluteString
    }

    /// Frees the model, such as before its files are deleted.
    AsyncFunction("unload") { (promise: Promise) in
      self.synthesis.async {
        self.voice = nil
        promise.resolve(nil)
      }
    }

    /// Reads one part of a reply with Supertonic 3 and plays it after the parts before it. The next
    /// part is synthesized while this one plays.
    Function("speak") { (id: String, text: String, language: String, speaker: Int, steps: Int) in
      let own = self.currentGeneration()
      self.synthesis.async {
        guard own == self.currentGeneration() else { return }
        guard let voice = self.voice else {
          self.sendEvent("onSpeechError", ["id": id, "code": "model-not-loaded"])
          return
        }
        guard let audio = voice.generate(text: text, language: language, speaker: speaker, steps: steps) else {
          self.sendEvent("onSpeechError", ["id": id, "code": "inference-failed"])
          return
        }
        self.enqueue(SpeechPart(id: id, samples: withReplyGain(audio.samples), sampleRate: audio.sampleRate), generation: own)
      }
    }

    /// Plays little-endian 16-bit mono PCM, such as a reply part from ElevenLabs, after the parts before it.
    Function("playPcm") { (id: String, pcm: Uint8Array, sampleRate: Int) in
      let own = self.currentGeneration()
      // The typed array belongs to JavaScript: copy it before this call returns.
      let data = Data(bytes: pcm.rawPointer, count: pcm.byteLength)
      var samples = [Float](repeating: 0, count: data.count / 2)
      data.withUnsafeBytes { raw in
        for index in samples.indices {
          samples[index] = Float(Int16(littleEndian: raw.loadUnaligned(fromByteOffset: index * 2, as: Int16.self))) / 32_768
        }
      }
      self.enqueue(SpeechPart(id: id, samples: samples, sampleRate: Double(sampleRate)), generation: own)
    }

    /// Plays every part at this speed, also the part that plays now. 1 is normal speed.
    Function("setSpeed") { (speed: Double) in
      let player = self.player
      player.queue.async { player.setSpeed(Float(speed)) }
    }

    /// Stops the part that plays and drops the parts that wait.
    Function("stop") {
      self.lock.lock()
      self.generation += 1
      self.lock.unlock()
      let player = self.player
      player.queue.async { player.stop() }
    }

    OnDestroy {
      self.lock.lock()
      self.generation += 1
      self.lock.unlock()
      let player = self.player
      player.queue.sync { player.stop() }
      let hold = self.hold
      hold.queue.sync { hold.stop() }
      self.synthesis.sync { self.voice = nil }
      self.observers.forEach { NotificationCenter.default.removeObserver($0) }
      let capture = self.capture
      capture.queue.sync {
        capture.keep(false)
        capture.cancel()
      }
      self.recognitionQueue.sync { self.recognizer = nil }
    }
  }
}

private let keyboardLanguageKey = "run.openbot.speech.keyboard-language"

@discardableResult
private func rememberKeyboardLanguage() -> String? {
  guard let language = FirstResponder.current()?.textInputMode?.primaryLanguage,
        language != "emoji", language != "dictation" else { return nil }
  UserDefaults.standard.set(language, forKey: keyboardLanguageKey)
  return language
}

private final class FirstResponder: NSObject {
  private static weak var found: UIResponder?

  static func current() -> UIResponder? {
    found = nil
    UIApplication.shared.sendAction(#selector(UIResponder.openBotCaptureFirstResponder), to: nil, from: nil, for: nil)
    return found
  }

  fileprivate static func capture(_ responder: UIResponder) {
    found = responder
  }
}

extension UIResponder {
  @objc fileprivate func openBotCaptureFirstResponder() {
    FirstResponder.capture(self)
  }
}

/// iOS silences haptics while an audio session records, so the detents of a hold on the mic and the
/// tick of the lock would not play while the user speaks. A failure keeps the silence; nothing else
/// depends on it.
func allowHapticsWhileRecording() {
  try? AVAudioSession.sharedInstance().setAllowHapticsAndSystemSoundsDuringRecording(true)
}
