import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { isBoolean, isDynamicRecord, isNumber, isString, isValueArray } from "@openbot/contracts/runtime-values";

const args = process.argv.slice(2);
const binaryArgIndex = args.indexOf("--binary");
const defaultRelease = "apps/desktop-native/src-tauri/target/release/openbot-native";
const defaultDebug = "apps/desktop-native/src-tauri/target/debug/openbot-native";
const binaryArg = binaryArgIndex >= 0 ? args[binaryArgIndex + 1] : undefined;
const binary = resolve(binaryArg ?? (existsSync(defaultRelease) ? defaultRelease : defaultDebug));
const port = Number(process.env.OPENBOT_NATIVE_E2E_PORT ?? 47931);
const reportDir = resolve(".openbot-build/desktop-native-e2e");
const reportPath = resolve(reportDir, "report.json");
const screenshotPath = resolve(reportDir, "linux-window.png");

type Check = { name: string; ok: boolean; detail: string };

const checks: Check[] = [];
const addCheck = (name: string, ok: boolean, detail: string) => {
  checks.push({ name, ok, detail });
};

function wait(ms: number) {
  return new Promise((resolveWait) => setTimeout(resolveWait, ms));
}

async function fetchWithTimeout(url: string, timeoutMs = 5_000) {
  return fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
}

async function waitForApp() {
  const deadline = Date.now() + 20_000;
  let lastError = "no response";
  while (Date.now() < deadline) {
    try {
      const response = await fetchWithTimeout(`http://127.0.0.1:${port}/app/`);
      if (response.status === 200) return response;
      lastError = `status ${response.status}`;
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }
    await wait(250);
  }
  throw new Error(`app server did not start: ${lastError}`);
}

type HyprWindow = {
  pid: number;
  address?: string;
  title?: string;
  at?: [number, number];
  size?: [number, number];
  mapped?: boolean;
};

function readNumberPair(value: unknown): [number, number] | undefined {
  if (!isValueArray(value)) return undefined;
  const first = value[0];
  const second = value[1];
  if (!isNumber(first) || !isNumber(second)) return undefined;
  return [first, second];
}

function decodeHyprWindow(value: unknown): HyprWindow | null {
  if (!isDynamicRecord(value) || !isNumber(value.pid)) return null;
  const window: HyprWindow = { pid: value.pid };
  if (isString(value.address)) window.address = value.address;
  if (isString(value.title)) window.title = value.title;
  if (isBoolean(value.mapped)) window.mapped = value.mapped;
  const at = readNumberPair(value.at);
  const size = readNumberPair(value.size);
  if (at) window.at = at;
  if (size) window.size = size;
  return window;
}

function decodeSessionError(value: unknown): string | null {
  if (!isDynamicRecord(value) || !isDynamicRecord(value.error)) return null;
  return isString(value.error.code) ? value.error.code : null;
}

function decodeSessionErrorCode(body: string): string | null {
  try {
    return decodeSessionError(JSON.parse(body));
  } catch {
    return null;
  }
}

function readHyprlandWindow(pid: number) {
  if (!process.env.HYPRLAND_INSTANCE_SIGNATURE) return null;
  try {
    const raw = execFileSync("hyprctl", ["clients", "-j"], { encoding: "utf8", timeout: 5_000 });
    const parsed = JSON.parse(raw);
    if (!isValueArray(parsed)) return null;
    for (const item of parsed) {
      const window = decodeHyprWindow(item);
      if (window?.pid === pid) return window;
    }
    return null;
  } catch {
    return null;
  }
}

mkdirSync(reportDir, { recursive: true });
let passed = false;
let child: ReturnType<typeof spawn> | null = null;
const stderrLines: string[] = [];

try {
  if (!existsSync(binary)) throw new Error(`binary not found: ${binary}`);
  addCheck("binary exists", true, binary);
  child = spawn(binary, [], {
    env: { ...process.env, OPENBOT_NATIVE_PORT: String(port) },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stderr?.on("data", (chunk: Buffer) => {
    const text = chunk.toString().trim();
    if (text) stderrLines.push(text.slice(0, 400));
  });
  const htmlResponse = await waitForApp();
  const html = await htmlResponse.text();
  addCheck("app route responds 200", htmlResponse.status === 200, `status=${htmlResponse.status} bytes=${html.length}`);
  addCheck(
    "app html contains app shell markers",
    html.includes('name="application-name" content="OpenBot"') && html.includes('<script type="module"'),
    `bytes=${html.length}`,
  );
  const scriptMatch = html.match(/\/app-assets\/assets\/[A-Za-z0-9._-]+\.js/);
  if (scriptMatch) {
    const scriptResponse = await fetchWithTimeout(`http://127.0.0.1:${port}${scriptMatch[0]}`);
    const scriptBody = await scriptResponse.text();
    addCheck(
      "app entry script responds 200",
      scriptResponse.status === 200 && scriptBody.length > 1_000,
      `status=${scriptResponse.status} bytes=${scriptBody.length}`,
    );
  } else {
    addCheck("app entry script exists in html", false, "no entry script URL found");
  }
  const sessionResponse = await fetchWithTimeout(`http://127.0.0.1:${port}/api/browser/v1/session`);
  const sessionBody = await sessionResponse.text();
  const sessionErrorCode = decodeSessionErrorCode(sessionBody);
  addCheck(
    "account proxy forwards browser session route",
    sessionResponse.status === 401 && sessionErrorCode === "sign_in_required",
    `status=${sessionResponse.status} body=${sessionBody.slice(0, 160)}`,
  );
  const missingResponse = await fetchWithTimeout(`http://127.0.0.1:${port}/missing-asset.js`);
  addCheck("missing asset returns 404", missingResponse.status === 404, `status=${missingResponse.status}`);
  await wait(5_000);
  addCheck("process stays alive", child.exitCode === null, `exitCode=${String(child.exitCode)}`);
  const hyprWindow = readHyprlandWindow(child.pid ?? -1);
  if (process.env.HYPRLAND_INSTANCE_SIGNATURE) {
    const ok = Boolean(hyprWindow && hyprWindow.title === "OpenBot Native" && hyprWindow.mapped);
    addCheck(
      "Hyprland window mapped",
      ok,
      hyprWindow
        ? `title=${hyprWindow.title} mapped=${String(hyprWindow.mapped)} size=${hyprWindow.size?.join("x")}`
        : "window not found",
    );
    if (ok && hyprWindow?.at && hyprWindow.size) {
      try {
        if (hyprWindow.address) {
          try {
            execFileSync("hyprctl", ["dispatch", "focuswindow", `address:${hyprWindow.address}`], { timeout: 5_000 });
          } catch {
            await wait(500);
          }
          await wait(2_000);
        }
        execFileSync(
          "grim",
          ["-g", `${hyprWindow.at[0]},${hyprWindow.at[1]} ${hyprWindow.size[0]}x${hyprWindow.size[1]}`, screenshotPath],
          { timeout: 10_000 },
        );
        addCheck("window screenshot captured", existsSync(screenshotPath), screenshotPath);
      } catch (error) {
        addCheck("window screenshot captured", false, error instanceof Error ? error.message : String(error));
      }
    }
  }
  passed = checks.every((check) => check.ok);
} catch (error) {
  addCheck("e2e run", false, error instanceof Error ? error.message : String(error));
  passed = false;
} finally {
  if (child && child.exitCode === null) {
    child.kill("SIGTERM");
    await wait(500);
    if (child.exitCode === null) child.kill("SIGKILL");
  }
}

const report = {
  generatedAt: new Date().toISOString(),
  binary,
  port,
  platform: process.platform,
  arch: process.arch,
  sessionType: process.env.XDG_SESSION_TYPE ?? null,
  desktop: process.env.XDG_CURRENT_DESKTOP ?? null,
  displayBackend: process.env.GDK_BACKEND ?? "default",
  passed,
  checks,
  stderr: stderrLines.slice(0, 10),
};
writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
process.exit(passed ? 0 : 1);
