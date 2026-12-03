import Foundation

public final class CarPlayLink: @unchecked Sendable {
  public static let shared = CarPlayLink()

  private let lock = NSLock()
  private var linked = false

  public var connected: Bool {
    lock.lock()
    defer { lock.unlock() }
    return linked
  }

  func set(connected next: Bool) {
    lock.lock()
    linked = next
    lock.unlock()
  }
}
