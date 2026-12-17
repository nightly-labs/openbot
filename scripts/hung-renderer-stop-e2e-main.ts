import { readdirSync } from "node:fs";
import { app, BrowserWindow, crashReporter } from "electron";

type Method = "forcefullyCrashRenderer" | "kill";

interface MethodResult {
  method: Method;
  callMs: number;
  timerLateMs: number;
  reason: string;
  newDumps: number;
}

const [crashDumps = "", ...methods] = process.argv.slice(-3);

function dumpCount(directory: string): number {
  let count = 0;
  for (const entry of readdirSync(directory, { withFileTypes: true, recursive: true })) {
    if (entry.isFile() && entry.name.endsWith(".dmp")) count += 1;
  }
  return count;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function stopHungRenderer(method: Method): Promise<MethodResult> {
  const window = new BrowserWindow({ show: false, webPreferences: { sandbox: true, contextIsolation: true } });
  await window.loadURL("about:blank");
  void window.webContents.executeJavaScript("setTimeout(() => { for (;;) {} }, 50); true").catch(() => undefined);
  await delay(1_000);
  const dumpsBefore = dumpCount(crashDumps);
  const gone = new Promise<string>((resolve) =>
    window.webContents.once("render-process-gone", (_event, details) => resolve(details.reason)),
  );
  const timerSetAt = performance.now();
  const timer = new Promise<number>((resolve) => setTimeout(() => resolve(performance.now() - timerSetAt - 10), 10));
  const start = performance.now();
  if (method === "kill") {
    const processId = window.webContents.getOSProcessId();
    if (processId > 0) process.kill(processId, "SIGKILL");
  } else {
    window.webContents.forcefullyCrashRenderer();
  }
  const callMs = performance.now() - start;
  const timerLateMs = await timer;
  const reason = await Promise.race([gone, delay(15_000).then(() => "no event")]);
  await delay(3_000);
  const newDumps = dumpCount(crashDumps) - dumpsBefore;
  window.destroy();
  return { method, callMs, timerLateMs, reason, newDumps };
}

app.setPath("crashDumps", crashDumps);
crashReporter.start({ uploadToServer: false });
app.dock?.hide();
app.on("window-all-closed", () => undefined);

void app.whenReady().then(async () => {
  const results: MethodResult[] = [];
  for (const method of methods) {
    if (method === "kill" || method === "forcefullyCrashRenderer") results.push(await stopHungRenderer(method));
  }
  process.stdout.write(
    `${JSON.stringify({ platform: process.platform, electron: process.versions.electron, results })}\n`,
  );
  app.exit(0);
});
