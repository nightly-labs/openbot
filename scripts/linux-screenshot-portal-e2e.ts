import assert from "node:assert/strict";
import { type ChildProcess, spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger } from "@openbot/logging";
import { Message, type MessageBus, MessageType, sessionBus, Variant } from "@particle/dbus-next";
import { Effect, Schema } from "effect";
import type { ScreenCaptureRectangle } from "../src/backend/agent/screen-capture";
import { type CaptureImage, ScreenCapturer } from "../src/main/screen-capture";

const OUT = join(process.cwd(), ".openbot-build", "linux-screenshot-portal-e2e");
const PORTAL = "org.freedesktop.portal.Desktop";
const PORTAL_PATH = "/org/freedesktop/portal/desktop";

type PortalMode = { response: number; registry: boolean; width: number; height: number };

interface Scenario {
  name: string;
  fellBack: boolean;
  crops: ScreenCaptureRectangle[];
}

const registeredAppIds: string[] = [];
const interactiveOptions: boolean[] = [];
const scenarios: Scenario[] = [];
const report = { passed: false, skipped: false, registeredAppIds, interactiveOptions, scenarios };
const decodeScreenshotCall = Schema.decodeUnknownSync(
  Schema.Tuple([
    Schema.String,
    Schema.Struct({
      handle_token: Schema.Struct({ value: Schema.String }),
      interactive: Schema.Struct({ value: Schema.Boolean }),
    }),
  ]),
);

function pngHeader(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(64);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  const view = new DataView(bytes.buffer);
  view.setUint32(16, width);
  view.setUint32(20, height);
  return bytes;
}

function fakeImage(width: number, height: number, crops: ScreenCaptureRectangle[]): CaptureImage {
  return {
    isEmpty: () => false,
    getSize: () => ({ width, height }),
    crop: (rectangle) => {
      crops.push(rectangle);
      return fakeImage(rectangle.width, rectangle.height, crops);
    },
    resize: (size) => fakeImage(size.width, size.height, crops),
    toPNG: () => pngHeader(width, height),
    toBitmap: () => new Uint8Array(width * height * 4),
  };
}

function startBus(): Promise<{ daemon: ChildProcess; address: string }> {
  const daemon = spawn("dbus-daemon", ["--session", "--nofork", "--print-address=1"], {
    stdio: ["ignore", "pipe", "inherit"],
  });
  return new Promise((resolve, reject) => {
    let output = "";
    daemon.once("error", reject);
    daemon.stdout?.on("data", (chunk: Buffer) => {
      output += chunk.toString();
      const line = output.split("\n")[0];
      if (output.includes("\n") && line) resolve({ daemon, address: line.trim() });
    });
  });
}

async function startPortal(address: string, folder: string, mode: PortalMode) {
  const bus = sessionBus({ busAddress: address });
  const files: string[] = [];
  bus.addMethodHandler((message: Message) => {
    if (message.type !== MessageType.METHOD_CALL || message.path !== PORTAL_PATH) return false;
    if (message.interface === "org.freedesktop.host.portal.Registry" && mode.registry) {
      registeredAppIds.push(String(message.body[0]));
      bus.send(Message.newMethodReturn(message));
      return true;
    }
    if (message.interface !== "org.freedesktop.portal.Screenshot" || message.member !== "Screenshot") return false;
    const [, options] = decodeScreenshotCall(message.body);
    interactiveOptions.push(options.interactive.value);
    const token = options.handle_token.value;
    const handle = `${PORTAL_PATH}/request/${message.sender.slice(1).replaceAll(".", "_")}/${token}`;
    bus.send(Message.newMethodReturn(message, "o", [handle]));
    void (async () => {
      let results = {};
      if (mode.response === 0) {
        const file = join(folder, `Screenshot-${files.length}.png`);
        files.push(file);
        await writeFile(file, pngHeader(mode.width, mode.height));
        results = { uri: new Variant("s", pathToFileURL(file).href) };
      }
      bus.send(
        Message.newSignal(handle, "org.freedesktop.portal.Request", "Response", "ua{sv}", [mode.response, results]),
      );
    })();
    return true;
  });
  await bus.requestName(PORTAL, 0);
  return { bus, files };
}

const twoDisplays = [
  { id: 1, label: "Left", bounds: { x: 0, y: 0, width: 1920, height: 1080 }, scaleFactor: 1 },
  { id: 2, label: "Right", bounds: { x: 1920, y: 0, width: 1920, height: 1080 }, scaleFactor: 1 },
];

async function capture(
  displays: typeof twoDisplays,
  displayId: string,
  desktopScreenshot: ConstructorParameters<typeof ScreenCapturer>[0]["desktopScreenshot"],
  crops: ScreenCaptureRectangle[],
  sourcesFail = false,
) {
  let sourceCalls = 0;
  const capturer = new ScreenCapturer({
    platform: "linux",
    screenAccess: () => "granted",
    displays: () => displays,
    primaryDisplayId: () => 1,
    getSources: async () => {
      sourceCalls += 1;
      if (sourcesFail) throw new Error("The screen sharing request was refused.");
      return displays.map((display) => ({
        id: `screen:${display.id}`,
        name: display.label,
        display_id: String(display.id),
        thumbnail: fakeImage(display.bounds.width, display.bounds.height, crops),
      }));
    },
    ...(desktopScreenshot && { desktopScreenshot }),
  });
  const result = await Effect.runPromise(capturer.captureBitmap(displayId).pipe(Effect.result));
  return { result, sourceCalls };
}

const dbusMissing = Boolean(spawnSync("dbus-daemon", ["--version"]).error);
if (process.platform !== "linux" || (dbusMissing && !process.env.CI)) {
  report.skipped = true;
} else {
  await mkdir(OUT, { recursive: true });
  const folder = await mkdtemp(join(tmpdir(), "openbot-portal-"));
  const { daemon, address } = await startBus();
  process.env.DBUS_SESSION_BUS_ADDRESS = address;
  const { takePortalScreenshot } = await import("../src/main/linux-screenshot-portal");
  const portalImage = (crops: ScreenCaptureRectangle[]) => () =>
    takePortalScreenshot("openbot").pipe(
      Effect.map((png) => {
        const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
        return fakeImage(view.getUint32(16), view.getUint32(20), crops);
      }),
    );
  const mode: PortalMode = { response: 0, registry: true, width: 3840, height: 1080 };
  const portal: { bus: MessageBus; files: string[] } = await startPortal(address, folder, mode);
  const usePortal = (next: Partial<PortalMode>) =>
    Object.assign(mode, { response: 0, registry: true, width: 3840, height: 1080 }, next);
  try {
    usePortal({});
    const crops: ScreenCaptureRectangle[] = [];
    const success = await capture(twoDisplays, "2", portalImage(crops), crops);
    assert.equal(success.result._tag, "Success");
    assert.equal(success.sourceCalls, 0);
    assert.deepEqual(crops, [{ x: 1920, y: 0, width: 1920, height: 1080 }]);
    assert.ok(portal.files.length === 1 && !existsSync(portal.files[0] ?? ""));
    assert.deepEqual(report.registeredAppIds, ["openbot"]);
    assert.deepEqual(report.interactiveOptions, [false]);
    scenarios.push({ name: "success", fellBack: false, crops });

    usePortal({ registry: false });
    const oldPortalCrops: ScreenCaptureRectangle[] = [];
    const oldPortal = await capture(twoDisplays, "1", portalImage(oldPortalCrops), oldPortalCrops);
    assert.equal(oldPortal.result._tag, "Success");
    assert.equal(oldPortal.sourceCalls, 0);
    scenarios.push({ name: "withoutRegistry", fellBack: false, crops: oldPortalCrops });

    usePortal({ response: 1 });
    const cancelled = await capture(twoDisplays, "1", portalImage([]), []);
    assert.equal(cancelled.result._tag, "Failure");
    if (cancelled.result._tag === "Failure") {
      assert.equal(cancelled.result.failure.reason, sourceText("error.agent.screenCaptureFailed"));
    }
    assert.equal(cancelled.sourceCalls, 0);
    scenarios.push({ name: "cancelled", fellBack: false, crops: [] });

    usePortal({ response: 2 });
    const deniedFallback = await capture(twoDisplays, "1", portalImage([]), []);
    assert.equal(deniedFallback.result._tag, "Success");
    assert.equal(deniedFallback.sourceCalls, 1);
    scenarios.push({ name: "deniedThenScreenSharing", fellBack: true, crops: [] });
    const denied = await capture(twoDisplays, "1", portalImage([]), [], true);
    assert.equal(denied.result._tag, "Failure");
    if (denied.result._tag === "Failure") {
      assert.equal(denied.result.failure.reason, sourceText("error.agent.screenCaptureDenied"));
    }
    assert.equal(denied.sourceCalls, 1);
    scenarios.push({ name: "deniedAndScreenSharingFailed", fellBack: true, crops: [] });

    usePortal({ width: 3000 });
    const mismatchCrops: ScreenCaptureRectangle[] = [];
    const mismatch = await capture(twoDisplays, "2", portalImage(mismatchCrops), mismatchCrops);
    assert.equal(mismatch.result._tag, "Success");
    assert.equal(mismatch.sourceCalls, 1);
    assert.deepEqual(mismatchCrops, []);
    scenarios.push({ name: "layoutMismatch", fellBack: true, crops: [] });

    usePortal({ width: 7680, height: 2160 });
    const scaledCrops: ScreenCaptureRectangle[] = [];
    const scaled = await capture(twoDisplays, "2", portalImage(scaledCrops), scaledCrops);
    assert.equal(scaled.result._tag, "Success");
    assert.equal(scaled.sourceCalls, 1);
    assert.deepEqual(scaledCrops, []);
    scenarios.push({ name: "scaleMismatch", fellBack: true, crops: [] });

    usePortal({});
    const mixed = twoDisplays.map((display) => (display.id === 2 ? { ...display, scaleFactor: 2 } : display));
    const mixedCrops: ScreenCaptureRectangle[] = [];
    const mixedScale = await capture(mixed, "2", portalImage(mixedCrops), mixedCrops);
    assert.equal(mixedScale.result._tag, "Success");
    assert.equal(mixedScale.sourceCalls, 1);
    assert.deepEqual(mixedCrops, []);
    scenarios.push({ name: "mixedScale", fellBack: true, crops: [] });

    await portal.bus.releaseName(PORTAL);
    const missing = await capture(twoDisplays, "1", portalImage([]), []);
    assert.equal(missing.result._tag, "Success");
    assert.equal(missing.sourceCalls, 1);
    scenarios.push({ name: "noPortal", fellBack: true, crops: [] });

    report.passed = true;
  } finally {
    portal.bus.disconnect();
    daemon.kill();
    await rm(folder, { recursive: true, force: true });
  }
}

await mkdir(OUT, { recursive: true });
await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
createOpenBotLogger("linux-screenshot-portal-e2e").info("The screenshot portal E2E finished.", report);
process.exit(report.passed || report.skipped ? 0 : 1);
