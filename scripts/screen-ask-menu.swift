import AppKit
import ApplicationServices

func fail(_ message: String) -> Never {
    FileHandle.standardError.write(Data("\(message)\n".utf8))
    exit(1)
}

func attribute(_ element: AXUIElement, _ key: String) -> CFTypeRef? {
    var value: CFTypeRef?
    guard AXUIElementCopyAttributeValue(element, key as CFString, &value) == .success else { return nil }
    return value
}

func children(_ element: AXUIElement) -> [AXUIElement] {
    attribute(element, kAXChildrenAttribute) as? [AXUIElement] ?? []
}

guard CommandLine.arguments.count == 3,
      let pid = Int32(CommandLine.arguments[1]),
      let app = NSRunningApplication(processIdentifier: pid),
      app.executableURL?.path.hasPrefix(FileManager.default.currentDirectoryPath + "/") == true
else { fail("The development app must run from this worktree.") }
guard AXIsProcessTrusted() else { fail("The menu bar check needs Accessibility access.") }
let target = AXUIElementCreateApplication(pid)
guard let bar = attribute(target, kAXExtrasMenuBarAttribute), CFGetTypeID(bar) == AXUIElementGetTypeID(),
      let icon = children(bar as! AXUIElement).first,
      attribute(icon, kAXRoleAttribute) as? String == kAXMenuBarItemRole
else { fail("Turn on Show OpenBot in the menu bar in the development app.") }

DispatchQueue.global().async {
    AXUIElementPerformAction(icon, kAXPressAction as CFString)
}
let deadline = Date().addingTimeInterval(5)
while attribute(icon, kAXSelectedAttribute) as? Bool != true && Date() < deadline {
    RunLoop.current.run(until: Date().addingTimeInterval(0.02))
}
guard let menu = children(icon).first, attribute(menu, kAXRoleAttribute) as? String == kAXMenuRole
else { fail("The OpenBot menu did not open.") }
let title = CommandLine.arguments[2]
guard let action = children(menu).first(where: { attribute($0, kAXTitleAttribute) as? String == title }),
      attribute(action, kAXEnabledAttribute) as? Bool == true,
      (attribute(action, kAXMenuItemCmdCharAttribute) as? String ?? "").isEmpty,
      AXUIElementPerformAction(action, kAXPressAction as CFString) == .success
else {
    AXUIElementPerformAction(menu, kAXCancelAction as CFString)
    fail("The screen action must work with its shortcut off.")
}
