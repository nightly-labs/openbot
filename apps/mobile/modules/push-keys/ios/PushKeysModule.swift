import ExpoModulesCore
import Foundation

final class PushKeysWriteException: Exception, @unchecked Sendable {
  override var reason: String { "The notification keys were not written" }
}

public class PushKeysModule: Module {
  public func definition() -> ModuleDefinition {
    Name("OpenBotPushKeys")

    Function("writeAtomically") { (uri: String, text: String) throws in
      guard let url = URL(string: uri), url.isFileURL else { throw PushKeysWriteException() }
      do {
        try Data(text.utf8).write(to: url, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
      } catch {
        throw PushKeysWriteException()
      }
    }
  }
}
