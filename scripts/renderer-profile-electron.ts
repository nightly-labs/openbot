import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { ANALYTICS_GENERATIONS } from "@openbot/telemetry";
import { Effect } from "effect";
import { app, BrowserWindow, protocol, type WebContents } from "electron";
import { HostAnalytics, type HostOpenPanelClient } from "../src/main/analytics";
import { isRendererProfileFrame, isRendererProfileStack } from "../src/main/main-loop-profile";
import { RendererProfiler } from "../src/main/renderer-profile";

const argument = (name: string) => {
  const value = process.argv.find((item) => item.startsWith(`--${name}=`))?.slice(name.length + 3);
  if (!value) throw new Error(`Missing ${name}.`);
  return value;
};
const reportPath = argument("report-path");
const runId = argument("run-id");

const SECRET_MARKER = "fixture-secret-7d1c";
const PAGE = `<!doctype html><meta charset="utf-8"><title>fixture</title><script src="assets/slow-window.js"></script>`;
const SCRIPT = `function burnWindowCpu(ms) {
  const end = performance.now() + ms;
  let total = 0;
  while (performance.now() < end) total += Math.sqrt(total + 1);
  return total;
}
function runLongTask(ms) {
  return burnWindowCpu(ms) > 0 ? "${SECRET_MARKER}".length : 0;
}
window.runLongTask = runLongTask;
`;

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown): void {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
  process.stdout.write(`${JSON.stringify({ runId, check: name, passed })}\n`);
}

type Sent = { name: string; properties: NonNullable<Parameters<HostOpenPanelClient["track"]>[1]> };
const sent: Sent[] = [];
const globals: Parameters<HostOpenPanelClient["setGlobalProperties"]>[0] = {};
const waiters: { count: number; resolve: () => void }[] = [];
function sentCount(count: number): Promise<void> {
  if (sent.length >= count) return Promise.resolve();
  return new Promise((resolve) => waiters.push({ count, resolve }));
}
const client: HostOpenPanelClient = {
  setGlobalProperties: (properties) => Object.assign(globals, properties),
  identify: async () => {},
  clear: () => {},
  track: async (name, properties = {}) => {
    sent.push({ name, properties: { ...properties } });
    for (const waiter of waiters.filter((item) => sent.length >= item.count)) {
      waiters.splice(waiters.indexOf(waiter), 1);
      waiter.resolve();
    }
  },
};

protocol.registerSchemesAsPrivileged([
  { scheme: "openbot-app", privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);

async function openWindow(): Promise<BrowserWindow> {
  const window = new BrowserWindow({
    show: false,
    webPreferences: { sandbox: true, contextIsolation: true, backgroundThrottling: false },
  });
  await window.loadURL("openbot-app://app/index.html");
  return window;
}

async function longTasks(contents: WebContents, count: number): Promise<void> {
  for (let index = 0; index < count; index += 1) await contents.executeJavaScript("runLongTask(400)");
}

app.on("window-all-closed", () => {});

async function run(): Promise<void> {
  await app.whenReady();
  protocol.handle("openbot-app", (request) => {
    const path = new URL(request.url).pathname;
    if (path === "/assets/slow-window.js")
      return new Response(SCRIPT, { headers: { "content-type": "text/javascript" } });
    return new Response(PAGE, { headers: { "content-type": "text/html" } });
  });

  let clock = 1_000_000;
  const profiler = new RendererProfiler({ now: () => clock });
  const main = await openWindow();
  const other = await openWindow();
  const contents = main.webContents;

  const below = await Effect.runPromise(profiler.observe(contents, 1, true));
  check(
    "one long task does not start a profile",
    below === null && !profiler.running && !contents.debugger.isAttached(),
  );

  const started = await Effect.runPromise(profiler.observe(contents, 2, true));
  check("two long tasks start a profile", started === null && profiler.running && contents.debugger.isAttached());

  await longTasks(contents, 4);
  const fromOther = await Effect.runPromise(profiler.observe(other.webContents, 9, false));
  check(
    "a report of another window does not stop the profile",
    fromOther === null && profiler.running && !other.webContents.debugger.isAttached(),
  );

  const profile = await Effect.runPromise(profiler.observe(contents, 3, true));
  check("the next report with a long task keeps the profile", profile !== null && !profiler.running);
  check("the debugger is detached after the profile", !contents.debugger.isAttached());
  if (!profile) throw new Error("No profile.");
  const top = profile.top[0];
  check(
    "the heaviest frame is the window's busy function",
    top?.frame.startsWith("burnWindowCpu app:slow-window.js:") === true,
    top,
  );
  check(
    "every frame and stack is in the renderer profile format",
    profile.top.length > 0 &&
      profile.top.every((entry) => isRendererProfileFrame(entry.frame) && isRendererProfileStack(entry.stack)),
    profile.top.map((entry) => entry.frame),
  );
  check(
    "the caller stack names the window caller",
    profile.top.some((entry) => entry.stack.includes("runLongTask app:slow-window.js:")),
    top?.stack,
  );
  check("busy time is measured", profile.busyPct > 0 && profile.busyPct <= 100 && profile.profiledMs > 0, {
    busyPct: profile.busyPct,
    profiledMs: profile.profiledMs,
  });
  check("the profile keeps the window kind and long task count", profile.mainWindow && profile.longTasks === 3);

  const analytics = new HostAnalytics(
    {
      enabled: true,
      trackingEnabled: true,
      appVersion: "0.0.0",
      platform: "darwin",
      resolveOwner: () => ({ id: "account-1", email: "owner@example.test" }),
      resolveAgent: () => null,
    },
    () => client,
  );
  analytics.handleRendererProfile({ ...profile, longTasks: 50_000, hostKind: "desktop" });
  await sentCount(1);
  const event = sent.find((item) => item.name === "system_renderer_profile");
  const properties = event?.properties ?? {};
  check(
    "one analytics event is sent",
    event !== undefined,
    sent.map((item) => item.name),
  );
  check(
    "the event has the host generation",
    globals.surface === "desktop_host" && globals.event_schema_version === ANALYTICS_GENERATIONS.desktop_host,
    globals.event_schema_version,
  );
  check(
    "the event keeps the frame, stack, window and host kind",
    properties.top_1_frame === top?.frame &&
      properties.top_1_stack === top?.stack &&
      properties.main_window === true &&
      properties.host_kind === "desktop",
  );
  check("long_tasks is capped", properties.long_tasks === 10_000, properties.long_tasks);
  const text = JSON.stringify(properties);
  check(
    "the event has no URL, path or page value",
    !text.includes("openbot-app://") && !text.includes(SECRET_MARKER) && !text.includes("/assets/"),
  );
  analytics.handleRendererProfile({
    ...profile,
    top: [{ frame: "burnWindowCpu /Users/someone/secret.js:1:1", selfPct: 50, stack: "" }],
    hostKind: "desktop",
  });
  await sentCount(2);
  const unsafe = sent[1]?.properties ?? {};
  check(
    "a frame with a path is not sent",
    unsafe.top_1_frame === undefined && unsafe.busy_pct === profile.busyPct,
    unsafe,
  );

  const again = await Effect.runPromise(profiler.observe(contents, 9, true));
  check("no profile starts again within 30 minutes", again === null && !profiler.running);
  clock += 31 * 60_000;
  const afterStartInterval = await Effect.runPromise(profiler.observe(contents, 9, true));
  check("no profile starts within 6 hours of a sent profile", afterStartInterval === null && !profiler.running);
  clock += 6 * 60 * 60_000;
  await Effect.runPromise(profiler.observe(contents, 9, true));
  check("a profile starts after 6 hours", profiler.running);
  const dropped = await Effect.runPromise(profiler.observe(contents, 0, true));
  check(
    "a report with no long task drops the profile",
    dropped === null && !profiler.running && !contents.debugger.isAttached(),
  );

  const busyDebugger = new RendererProfiler();
  contents.debugger.attach("1.3");
  await Effect.runPromise(busyDebugger.observe(contents, 9, true));
  check("no profile starts while another debugger is attached", !busyDebugger.running);
  contents.debugger.detach();

  const closing = new RendererProfiler();
  const closingWindow = await openWindow();
  await Effect.runPromise(closing.observe(closingWindow.webContents, 9, false));
  const wasRunning = closing.running;
  const destroyed = new Promise<void>((resolve) => closingWindow.webContents.once("destroyed", () => resolve()));
  closingWindow.destroy();
  await destroyed;
  check("a closed window ends its profile", wasRunning && !closing.running);

  const timed = new RendererProfiler({ maxProfileMs: 250 });
  await Effect.runPromise(timed.observe(other.webContents, 9, false));
  const timedStarted = timed.running;
  await new Promise<void>((resolve) => {
    const poll = () => (timed.running ? setImmediate(poll) : resolve());
    poll();
  });
  check(
    "a profile stops at its time limit",
    timedStarted && !timed.running && !other.webContents.debugger.isAttached(),
  );

  main.destroy();
  other.destroy();
}

async function main(): Promise<void> {
  let status = "failed";
  let failure: string | undefined;
  try {
    await run();
    status = checks.every((item) => item.passed) ? "passed" : "failed";
  } catch (error) {
    failure = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  }
  await mkdir(dirname(reportPath), { recursive: true });
  await writeFile(
    reportPath,
    `${JSON.stringify({ status, runId, electron: process.versions.electron, checks, ...(failure ? { failure } : {}) }, null, 2)}\n`,
  );
  app.exit(status === "passed" ? 0 : 1);
}

void main();
