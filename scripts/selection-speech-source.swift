import AppKit

let app = NSApplication.shared
app.setActivationPolicy(.regular)
let window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 540, height: 130), styleMask: [.titled], backing: .buffered, defer: false)
window.title = "OpenBot selection test"
let scrollView = NSTextView.scrollableTextView()
scrollView.frame = window.contentView!.bounds
guard let editor = scrollView.documentView as? NSTextView else { exit(1) }
editor.isEditable = false
editor.isSelectable = true
guard let input = readLine(), let data = Data(base64Encoded: input),
      let selection = String(data: data, encoding: .utf8) else { exit(1) }
let group = Int32(CommandLine.arguments[1])!
editor.string = "Start. \(selection)\nEnd."
let range = (editor.string as NSString).range(of: selection)
var expectedRange = range
editor.setSelectedRange(range)
window.contentView?.addSubview(scrollView)
window.center()
let changeCount = NSPasteboard.general.changeCount
var ready = false

@Sendable func fail(_ reason: String) -> Never {
    print(reason)
    fflush(stdout)
    exit(1)
}

let hasFocus: @MainActor @Sendable () -> Bool = {
    app.isActive && window.isKeyWindow &&
        NSWorkspace.shared.frontmostApplication?.processIdentifier == ProcessInfo.processInfo.processIdentifier
}

@Sendable func panelVisible(_ command: String) -> Bool {
    let position = command.split(separator: " ").dropFirst().compactMap { Int($0) }
    guard position.count == 2, let windows = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]] else {
        fail("no window list")
    }
    return windows.contains { item in
        guard let pid = item[kCGWindowOwnerPID as String] as? Int32, pid == group || getpgid(pid) == group,
              let bounds = item[kCGWindowBounds as String] as? [String: NSNumber] else { return false }
        return bounds["X"]?.intValue == position[0] && bounds["Y"]?.intValue == position[1]
    }
}

let checkSource: @MainActor @Sendable () -> Void = {
    guard hasFocus() else { fail("focus changed") }
    guard window.firstResponder == editor else { fail("text view lost focus") }
    guard editor.selectedRange == expectedRange else { fail("selection changed") }
    guard NSPasteboard.general.changeCount == changeCount else { fail("clipboard changed") }
}

func checkReady(_ notification: Notification) {
    DispatchQueue.main.async {
        guard !ready, hasFocus() else { return }
        checkSource()
        guard CGPreflightPostEventAccess() else { fail("no permission to deliver the shortcut") }
        ready = true
        print("ready")
        fflush(stdout)
    }
}
let activated = NotificationCenter.default.addObserver(forName: NSApplication.didBecomeActiveNotification, object: app, queue: .main, using: checkReady)
let focused = NotificationCenter.default.addObserver(forName: NSWindow.didBecomeKeyNotification, object: window, queue: .main, using: checkReady)
let front = NSWorkspace.shared.notificationCenter.addObserver(forName: NSWorkspace.didActivateApplicationNotification, object: nil, queue: .main, using: checkReady)
DispatchQueue.main.async {
    window.makeKeyAndOrderFront(nil)
    window.makeFirstResponder(editor)
    app.activate(ignoringOtherApps: true)
}
DispatchQueue.global().async {
    while let command = readLine() {
        DispatchQueue.main.sync {
            if command.hasPrefix("visible ") {
                print(panelVisible(command) ? "visible" : "hidden")
                fflush(stdout)
                return
            }
            checkSource()
            if command == "scroll" || command == "scroll-back" {
                let before = editor.visibleRect.minY
                editor.scroll(NSPoint(x: 0, y: command == "scroll" ? before + scrollView.contentSize.height : 0))
                guard editor.visibleRect.minY != before else { fail("the document did not scroll") }
            }
            if command == "move" {
                window.setFrameOrigin(NSPoint(x: window.frame.minX + 80, y: window.frame.minY - 60))
            }
            if command == "other" {
                expectedRange = NSRange(location: 0, length: 5)
                editor.setSelectedRange(expectedRange)
            }
            if command == "clear" {
                expectedRange = NSRange(location: range.location, length: 0)
                editor.setSelectedRange(expectedRange)
            }
            if command == "press" || command == "select" {
                let select = command == "select"
                if select { expectedRange = range }
                for down in [true, false] {
                    guard let event = CGEvent(keyboardEventSource: nil, virtualKey: select ? 124 : 38, keyDown: down) else { fail("keyboard event unavailable") }
                    event.flags = select ? [.maskCommand, .maskShift] : [.maskControl, .maskAlternate, .maskShift]
                    event.post(tap: .cgSessionEventTap)
                }
            }
            print("ok")
            fflush(stdout)
        }
    }
    DispatchQueue.main.async { app.terminate(nil) }
}
DispatchQueue.main.asyncAfter(deadline: .now() + 8) { if !ready { fail("no focus") } }
DispatchQueue.main.asyncAfter(deadline: .now() + 200) { fail("fixture timed out") }
app.run()
