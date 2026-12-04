import Foundation

struct CarSnapshot: Decodable, Equatable {
  let state: String
  let labels: CarLabels
  let server: CarRow?
  let servers: [CarRow]
  let agentSections: [CarSection]
  let scope: String?
  let channels: [CarRow]
  let workflows: [CarRow]
  let badges: CarBadges
}

struct CarLabels: Decodable, Equatable {
  let agents: String
  let channels: String
  let workflows: String
  let emptyTitle: [String]
  let emptyDetail: [String]
  let channelsEmpty: [String]
  let workflowsEmpty: [String]
  let workflowsDetail: [String]
  let servers: String
}

struct CarSection: Decodable, Equatable {
  let header: String?
  let rows: [CarRow]
}

struct CarRow: Decodable, Equatable {
  let command: String
  let title: String
  let detail: String?
  let picture: String?
  let symbol: String?
  let unread: Bool
  let speaking: Bool
}

struct CarBadges: Decodable, Equatable {
  let agents: Bool
  let channels: Bool
}

struct CarScreen: Decodable, Equatable {
  let session: String
  let states: [CarVoiceState]
  let active: String
  let sheet: CarSheet?
}

struct CarVoiceState: Decodable, Equatable {
  let id: String
  let titles: [String]
  let picture: String?
  let symbol: String?
  let repeats: Bool
  let buttons: [CarButton]
}

struct CarButton: Decodable, Equatable {
  let id: String
  let title: String
  let symbol: String
  let enabled: Bool
}

struct CarSheet: Decodable, Equatable {
  let id: String
  let title: String?
  let message: String?
  let options: [CarSheetOption]
}

struct CarSheetOption: Decodable, Equatable {
  let id: String
  let title: String
  let cancel: Bool
}

struct CarAlert: Decodable, Equatable {
  let titles: [String]
  let button: String
}

enum CarJSON {
  static func decode<Value: Decodable>(_ type: Value.Type, from text: String) -> Value? {
    guard let data = text.data(using: .utf8) else { return nil }
    return try? JSONDecoder().decode(type, from: data)
  }

  static func encode(_ value: [String: String]) -> String {
    guard
      let data = try? JSONSerialization.data(withJSONObject: value, options: [.sortedKeys]),
      let text = String(data: data, encoding: .utf8)
    else { return "{}" }
    return text
  }
}
