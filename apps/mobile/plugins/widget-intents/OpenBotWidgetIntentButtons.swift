import AppIntents
import SwiftUI
internal import ExpoWidgets

@available(iOS 26.0, *)
struct TalkWithListedAgentIntent: AudioRecordingIntent, LiveActivityIntent {
  static let title: LocalizedStringResource = "Talk with Agent"
  static let isDiscoverable = false
  static let supportedModes: IntentModes = [.background, .foreground(.dynamic)]

  @Parameter(title: "Agent")
  var agentId: String?

  @Parameter(title: "Server")
  var serverId: String?

  init() {}

  init(agentId: String, serverId: String) {
    self.agentId = agentId
    self.serverId = serverId
  }

  func perform() async throws -> some IntentResult {
    .result()
  }
}

@objc(ExpoWidgetsIntentButtons)
final class OpenBotWidgetIntentButtons: NSObject, ExpoWidgetsIntentButtonProvider {
  static func button(target: String, label: AnyView) -> AnyView? {
    guard let url = URL(string: target),
      let query = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems,
      value("action", in: query) == "voice",
      let agentId = value("agent", in: query),
      let serverId = value("server", in: query)
    else { return nil }
    if #available(iOS 26.0, *) {
      return AnyView(
        Button(intent: TalkWithListedAgentIntent(agentId: agentId, serverId: serverId)) { label }
          .buttonStyle(.plain)
      )
    }
    return AnyView(Link(destination: url) { label })
  }

  private static func value(_ name: String, in query: [URLQueryItem]) -> String? {
    query.first { $0.name == name }?.value
  }
}
