import ExpoModulesCore
import UIKit

final class BrowserKeysView: ExpoView {
  let onKey = EventDispatcher()

  var enabled = false {
    didSet {
      if !enabled && isFirstResponder { resignFirstResponder() }
    }
  }

  override var canBecomeFirstResponder: Bool { enabled }

  func capture() {
    guard enabled, window != nil, !isFirstResponder else { return }
    becomeFirstResponder()
  }

  override func pressesBegan(_ presses: Set<UIPress>, with event: UIPressesEvent?) {
    var others = Set<UIPress>()
    for press in presses {
      if let key = press.key, let payload = BrowserKey.payload(key) {
        onKey(payload)
      } else {
        others.insert(press)
      }
    }
    if !others.isEmpty { super.pressesBegan(others, with: event) }
  }

  override func pressesChanged(_ presses: Set<UIPress>, with event: UIPressesEvent?) {
    let others = BrowserKey.others(presses)
    if !others.isEmpty { super.pressesChanged(others, with: event) }
  }

  override func pressesEnded(_ presses: Set<UIPress>, with event: UIPressesEvent?) {
    let others = BrowserKey.others(presses)
    if !others.isEmpty { super.pressesEnded(others, with: event) }
  }

  override func pressesCancelled(_ presses: Set<UIPress>, with event: UIPressesEvent?) {
    let others = BrowserKey.others(presses)
    if !others.isEmpty { super.pressesCancelled(others, with: event) }
  }
}

@MainActor
private enum BrowserKey {
  static let named: [UIKeyboardHIDUsage: String] = [
    .keyboardDeleteOrBackspace: "Backspace",
    .keyboardDeleteForward: "Delete",
    .keyboardReturnOrEnter: "Enter",
    .keypadEnter: "Enter",
    .keyboardTab: "Tab",
    .keyboardEscape: "Escape",
    .keyboardLeftArrow: "ArrowLeft",
    .keyboardRightArrow: "ArrowRight",
    .keyboardUpArrow: "ArrowUp",
    .keyboardDownArrow: "ArrowDown",
    .keyboardHome: "Home",
    .keyboardEnd: "End",
    .keyboardPageUp: "PageUp",
    .keyboardPageDown: "PageDown",
  ]

  static func payload(_ key: UIKey) -> [String: Any]? {
    let modifiers = modifierBits(key.modifierFlags)
    if let name = named[key.keyCode] {
      return ["key": name, "text": "", "modifiers": modifiers]
    }
    let shortcut = key.modifierFlags.contains(.command) || key.modifierFlags.contains(.control)
    let text = shortcut ? shortcutLetter(key) ?? key.charactersIgnoringModifiers : key.characters
    guard !text.isEmpty, !text.hasPrefix("UIKeyInput"), !text.unicodeScalars.contains(where: { $0.properties.generalCategory == .control })
    else { return nil }
    return ["key": "", "text": text, "modifiers": modifiers]
  }

  static func shortcutLetter(_ key: UIKey) -> String? {
    let offset = key.keyCode.rawValue - UIKeyboardHIDUsage.keyboardA.rawValue
    guard (0..<letters.count).contains(offset) else { return nil }
    return String(letters[offset])
  }

  static let letters = Array("abcdefghijklmnopqrstuvwxyz")

  static func others(_ presses: Set<UIPress>) -> Set<UIPress> {
    presses.filter { press in press.key.map { payload($0) == nil } ?? true }
  }

  static func modifierBits(_ flags: UIKeyModifierFlags) -> Int {
    var bits = 0
    if flags.contains(.alternate) { bits |= 1 }
    if flags.contains(.control) { bits |= 2 }
    if flags.contains(.command) { bits |= 4 }
    if flags.contains(.shift) { bits |= 8 }
    return bits
  }
}

public class BrowserKeysModule: Module {
  public func definition() -> ModuleDefinition {
    Name("OpenBotBrowserKeys")

    View(BrowserKeysView.self) {
      Events("onKey")

      Prop("enabled") { (view: BrowserKeysView, enabled: Bool) in
        view.enabled = enabled
      }

      AsyncFunction("capture") { (view: BrowserKeysView) in
        view.capture()
      }
    }
  }
}
