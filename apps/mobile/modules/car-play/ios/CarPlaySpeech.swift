import AVFoundation
import Foundation

@MainActor
public final class CarPlaySpeech: NSObject, AVSpeechSynthesizerDelegate {
  public static let shared = CarPlaySpeech()

  private let synthesizer = AVSpeechSynthesizer()
  private var token: String?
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
    synthesizer.speak(utterance)
  }

  public func stop() {
    guard let current = token else { return }
    token = nil
    synthesizer.stopSpeaking(at: .immediate)
    release()
    finished?(current, false)
  }

  private func complete(_ success: Bool) {
    guard let current = token else { return }
    token = nil
    release()
    finished?(current, success)
  }

  private func release() {
    let session = AVAudioSession.sharedInstance()
    guard session.category == .playback, session.mode == .voicePrompt else { return }
    try? session.setActive(false, options: [.notifyOthersOnDeactivation])
  }

  public nonisolated func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
    Task { @MainActor in self.complete(true) }
  }

  public nonisolated func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didCancel utterance: AVSpeechUtterance) {
    Task { @MainActor in self.complete(false) }
  }
}
