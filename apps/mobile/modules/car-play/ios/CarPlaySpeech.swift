import AVFoundation
import Foundation

@MainActor
public final class CarPlaySpeech: NSObject, AVSpeechSynthesizerDelegate {
  public static let shared = CarPlaySpeech()

  private let synthesizer = AVSpeechSynthesizer()
  private var token: String?
  private var current: AVSpeechUtterance?
  private var finished: ((String, Bool) -> Void)?

  override private init() {
    super.init()
    synthesizer.delegate = self
  }

  public func listen(_ sink: ((String, Bool) -> Void)?) {
    finished = sink
  }

  public func speak(token next: String, text: String, language: String) {
    stop()
    let session = AVAudioSession.sharedInstance()
    do {
      try session.setCategory(.playback, mode: .voicePrompt, options: [.duckOthers, .interruptSpokenAudioAndMixWithOthers])
      try session.setActive(true)
    } catch {
      finished?(next, false)
      return
    }
    let utterance = AVSpeechUtterance(string: text)
    utterance.voice = AVSpeechSynthesisVoice(language: language) ?? AVSpeechSynthesisVoice(language: AVSpeechSynthesisVoice.currentLanguageCode())
    token = next
    current = utterance
    synthesizer.speak(utterance)
  }

  public func stop() {
    guard let stopping = token else { return }
    token = nil
    current = nil
    synthesizer.stopSpeaking(at: .immediate)
    release()
    finished?(stopping, false)
  }

  private func complete(_ spoken: ObjectIdentifier, _ success: Bool) {
    guard let shown = current, ObjectIdentifier(shown) == spoken, let finishing = token else { return }
    token = nil
    current = nil
    release()
    finished?(finishing, success)
  }

  private func release() {
    let session = AVAudioSession.sharedInstance()
    guard session.category == .playback, session.mode == .voicePrompt else { return }
    try? session.setActive(false, options: [.notifyOthersOnDeactivation])
  }

  public nonisolated func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
    let spoken = ObjectIdentifier(utterance)
    Task { @MainActor in self.complete(spoken, true) }
  }

  public nonisolated func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didCancel utterance: AVSpeechUtterance) {
    let spoken = ObjectIdentifier(utterance)
    Task { @MainActor in self.complete(spoken, false) }
  }
}
