import AppKit
import CoreMedia
import ScreenCaptureKit

struct Frame {
    let time: Double
    let pixels: [UInt8]
}

struct Change: Encodable {
    let ms: Double
    let changed: Double
}

struct Shift: Encodable {
    let dx: Int
    let dy: Int
    let changed: Double
}

struct Report: Encodable {
    let display: [Int]
    let visibleMs: Double?
    let firstChangeMs: Double?
    let maxChanged: Double
    let settledChanged: Double
    let settledShift: Shift
    let frames: [Change]
}

func fail(_ message: String) -> Never {
    FileHandle.standardError.write(Data("\(message)\n".utf8))
    exit(1)
}

func now() -> Double {
    CMClockGetTime(CMClockGetHostTimeClock()).seconds
}

guard CommandLine.arguments.count == 3, let pid = Int32(CommandLine.arguments[1]) else {
    fail("Usage: screen-ask-open-probe <pid> <output folder>")
}
let output = URL(fileURLWithPath: CommandLine.arguments[2], isDirectory: true)
guard CGPreflightScreenCaptureAccess() else { fail("The probe needs Screen Recording access.") }

final class Recorder: NSObject, SCStreamOutput {
    let width: Int
    let height: Int
    private let lock = NSLock()
    private var frames: [Frame] = []

    init(width: Int, height: Int) {
        self.width = width
        self.height = height
    }

    func stream(_ stream: SCStream, didOutputSampleBuffer sample: CMSampleBuffer, of type: SCStreamOutputType) {
        guard type == .screen,
              let attachments = CMSampleBufferGetSampleAttachmentsArray(sample, createIfNecessary: false)
              as? [[SCStreamFrameInfo: Any]],
              let raw = attachments.first?[.status] as? Int,
              SCFrameStatus(rawValue: raw) == .complete,
              let buffer = CMSampleBufferGetImageBuffer(sample)
        else { return }
        CVPixelBufferLockBaseAddress(buffer, .readOnly)
        defer { CVPixelBufferUnlockBaseAddress(buffer, .readOnly) }
        guard let base = CVPixelBufferGetBaseAddress(buffer) else { return }
        let rowBytes = CVPixelBufferGetBytesPerRow(buffer)
        let rows = min(height, CVPixelBufferGetHeight(buffer))
        let columns = min(width, CVPixelBufferGetWidth(buffer))
        var pixels = [UInt8](repeating: 0, count: width * height * 4)
        pixels.withUnsafeMutableBytes { target in
            for row in 0..<rows {
                memcpy(target.baseAddress! + row * width * 4, base + row * rowBytes, columns * 4)
            }
        }
        let time = CMSampleBufferGetPresentationTimeStamp(sample).seconds
        lock.lock()
        frames.append(Frame(time: time, pixels: pixels))
        lock.unlock()
    }

    func snapshot() -> [Frame] {
        lock.lock()
        defer { lock.unlock() }
        return frames
    }
}

func changedFraction(_ a: [UInt8], _ b: [UInt8], width: Int, height: Int, dx: Int = 0, dy: Int = 0) -> Double {
    let margin = 8
    var changed = 0
    var total = 0
    for y in stride(from: margin, to: height - margin, by: 2) {
        for x in stride(from: margin, to: width - margin, by: 2) {
            let i = (y * width + x) * 4
            let j = ((y + dy) * width + (x + dx)) * 4
            let difference = max(abs(Int(a[i]) - Int(b[j])), abs(Int(a[i + 1]) - Int(b[j + 1])), abs(Int(a[i + 2]) - Int(b[j + 2])))
            if difference > 32 { changed += 1 }
            total += 1
        }
    }
    return Double(changed) / Double(max(1, total))
}

func writePNG(_ pixels: [UInt8], width: Int, height: Int, name: String) {
    var copy = pixels
    let space = CGColorSpaceCreateDeviceRGB()
    let info = CGBitmapInfo(rawValue: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue)
    copy.withUnsafeMutableBytes { bytes in
        guard let context = CGContext(data: bytes.baseAddress, width: width, height: height, bitsPerComponent: 8,
                                      bytesPerRow: width * 4, space: space, bitmapInfo: info.rawValue),
              let image = context.makeImage(),
              let data = NSBitmapImageRep(cgImage: image).representation(using: .png, properties: [:])
        else { return }
        try? data.write(to: output.appendingPathComponent(name))
    }
}

func windowVisible(displayBounds: CGRect) -> Bool {
    guard let windows = CGWindowListCopyWindowInfo([.optionOnScreenOnly], kCGNullWindowID) as? [[String: Any]] else {
        return false
    }
    return windows.contains { window in
        guard window[kCGWindowOwnerPID as String] as? Int32 == pid,
              let boundsInfo = window[kCGWindowBounds as String] as? NSDictionary,
              let bounds = CGRect(dictionaryRepresentation: boundsInfo)
        else { return false }
        return bounds.width >= displayBounds.width - 2 && bounds.height >= displayBounds.height - 2
            && abs(bounds.minX - displayBounds.minX) < 2 && abs(bounds.minY - displayBounds.minY) < 2
    }
}

Task {
    do {
        try FileManager.default.createDirectory(at: output, withIntermediateDirectories: true)
        let mouse = CGEvent(source: nil)?.location ?? .zero
        var count: UInt32 = 0
        var ids = [CGDirectDisplayID](repeating: 0, count: 8)
        CGGetDisplaysWithPoint(mouse, 8, &ids, &count)
        guard count > 0 else { fail("No display is under the pointer.") }
        let displayId = ids[0]
        let displayBounds = CGDisplayBounds(displayId)
        let content = try await SCShareableContent.excludingDesktopWindows(false, onScreenWindowsOnly: true)
        guard let display = content.displays.first(where: { $0.displayID == displayId }) else {
            fail("ScreenCaptureKit did not list the display.")
        }
        let width = Int(displayBounds.width) / 2
        let height = Int(displayBounds.height) / 2
        let configuration = SCStreamConfiguration()
        configuration.width = width
        configuration.height = height
        configuration.pixelFormat = kCVPixelFormatType_32BGRA
        configuration.showsCursor = false
        configuration.minimumFrameInterval = CMTime(value: 1, timescale: 120)
        configuration.queueDepth = 8
        let recorder = Recorder(width: width, height: height)
        let stream = SCStream(filter: SCContentFilter(display: display, excludingWindows: []), configuration: configuration,
                              delegate: nil)
        try stream.addStreamOutput(recorder, type: .screen, sampleHandlerQueue: DispatchQueue(label: "frames"))
        try await stream.startCapture()
        let waitStart = now()
        while recorder.snapshot().isEmpty {
            if now() - waitStart > 5 { fail("No screen frame arrived.") }
            try await Task.sleep(nanoseconds: 10_000_000)
        }
        try await Task.sleep(nanoseconds: 250_000_000)
        print("ready")
        fflush(stdout)
        guard readLine() == "go" else { fail("Expected go.") }
        let start = now()
        var visible: Double?
        while now() - start < 6 {
            if visible == nil, windowVisible(displayBounds: displayBounds) { visible = now() }
            if let shown = visible, now() - shown > 0.9 { break }
            usleep(1000)
        }
        try await stream.stopCapture()
        let frames = recorder.snapshot()
        guard let baseline = frames.last(where: { $0.time < start }) else { fail("No frame before the start.") }
        let after = frames.filter { $0.time >= start }
        let changes = after.map {
            Change(ms: (($0.time - start) * 10000).rounded() / 10,
                   changed: changedFraction(baseline.pixels, $0.pixels, width: width, height: height))
        }
        let settled = after.last ?? baseline
        var best = Shift(dx: 0, dy: 0, changed: changedFraction(baseline.pixels, settled.pixels, width: width, height: height))
        for dy in -6...6 {
            for dx in -6...6 where dx != 0 || dy != 0 {
                let changed = changedFraction(baseline.pixels, settled.pixels, width: width, height: height, dx: dx, dy: dy)
                if changed < best.changed - 0.002 { best = Shift(dx: dx, dy: dy, changed: changed) }
            }
        }
        let worst = zip(after, changes).max { $0.1.changed < $1.1.changed }
        writePNG(baseline.pixels, width: width, height: height, name: "before.png")
        writePNG(settled.pixels, width: width, height: height, name: "after.png")
        if let worst { writePNG(worst.0.pixels, width: width, height: height, name: "worst.png") }
        let report = Report(
            display: [Int(displayBounds.width), Int(displayBounds.height)],
            visibleMs: visible.map { (($0 - start) * 10000).rounded() / 10 },
            firstChangeMs: changes.first { $0.changed > 0.01 }?.ms,
            maxChanged: changes.map(\.changed).max() ?? 0,
            settledChanged: changes.last?.changed ?? 0,
            settledShift: best,
            frames: changes
        )
        let data = try JSONEncoder().encode(report)
        FileHandle.standardOutput.write(data)
        print("")
        exit(0)
    } catch {
        fail("Probe failed: \(error)")
    }
}
dispatchMain()
