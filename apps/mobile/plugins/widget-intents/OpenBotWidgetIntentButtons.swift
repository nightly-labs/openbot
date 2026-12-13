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
    guard let url = URL(string: target), url.scheme == "openbot", url.host == "widget",
      let query = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems
    else { return nil }
    if #available(iOS 26.0, *), value("action", in: query) == "voice",
      let agentId = value("agent", in: query),
      let serverId = value("server", in: query)
    {
      return AnyView(
        Button(intent: TalkWithListedAgentIntent(agentId: agentId, serverId: serverId)) { label }
          .buttonStyle(.plain)
      )
    }
    if #available(iOS 18.0, *) {
      return AnyView(Button(intent: OpenURLIntent(url)) { label }.buttonStyle(.plain))
    }
    return AnyView(Link(destination: url) { label })
  }

  private static func value(_ name: String, in query: [URLQueryItem]) -> String? {
    query.first { $0.name == name }?.value
  }
}
