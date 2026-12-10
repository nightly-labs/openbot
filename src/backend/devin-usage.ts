import { spawnSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createOpenBotLogger } from "@openbot/logging";
import { Effect, Schema } from "effect";
import type { AccountRateLimitWindowResult, AccountRateLimitsReadResult } from "./protocol";

const logger = createOpenBotLogger("devin-usage");

const NO_USAGE: AccountRateLimitsReadResult = { rateLimits: null, rateLimitsByLimitId: null };
const DAILY_WINDOW_MINS = 1_440;
const WEEKLY_WINDOW_MINS = 10_080;
const READ_TIMEOUT_MS = 20_000;
const CACHE_MS = 3 * 60_000;
const PROMPT = /Ask Devin to build|❭/u;
const ANSI = [/\x1b\[[0-9;?]*[a-zA-Z]/gu, /\x1b\][^\x07]*\x07/gu];
const DROPPED = new Set(["BROWSER", "ELECTRON_RUN_AS_NODE", "WSL_DISTRO_NAME"]);

interface Terminal {
  readonly pid: number;
  write(data: string): void;
  kill(): void;
  onData(listener: (data: string) => void): void;
}

interface ItsPty {
  spawn(
    file: string,
    args: string[],
    options: { name: string; cols: number; rows: number; cwd: string; env: NodeJS.ProcessEnv },
  ): Terminal;
}

const readings = new Map<string, { readonly at: number; readonly value: AccountRateLimitsReadResult }>();
const inFlight = new Map<string, Promise<AccountRateLimitsReadResult | null>>();

export const readDevinUsage = Effect.fn("DevinUsage.read")(function* (options: {
  readonly executable: string;
  readonly environment: NodeJS.ProcessEnv;
}) {
  const key = options.executable;
  const kept = readings.get(key);
  if (kept && Date.now() - kept.at < CACHE_MS) return kept.value;

  const running = inFlight.get(key);
  const pending = running ?? readOnce(options).finally(() => inFlight.delete(key));
  if (!running) inFlight.set(key, pending);

  const answer = yield* Effect.tryPromise({
    try: () => pending,
    catch: (cause) => new DevinUsageFailed({ cause }),
  });
  if (!answer || !answer.rateLimits) return NO_USAGE;
  readings.set(key, { at: Date.now(), value: answer });
  return answer;
});

class DevinUsageFailed extends Schema.TaggedError<DevinUsageFailed>()("DevinUsageFailed", {
  cause: Schema.Defect(),
}) {}

function plain(text: string): string {
  return ANSI.reduce((value, pattern) => value.replace(pattern, ""), text);
}

function terminate(terminal: Terminal | null): void {
  if (!terminal) return;
  const pid = terminal.pid;
  try {
    terminal.kill();
  } catch {}
  if (process.platform !== "win32" || !pid) return;
  // node-pty closes the console but leaves the process tree it started behind.
  try {
    spawnSync("taskkill", ["/PID", String(pid), "/T", "/F"], { stdio: "ignore", windowsHide: true });
  } catch {}
}

async function readOnce(options: {
  readonly executable: string;
  readonly environment: NodeJS.ProcessEnv;
}): Promise<AccountRateLimitsReadResult | null> {
  const folder = await mkdtemp(join(tmpdir(), "openbot-devin-usage-"));
  const holder: { terminal: Terminal | null } = { terminal: null };
  try {
    const pty = (await import("@lydell/node-pty")) as unknown as ItsPty;
    const env: NodeJS.ProcessEnv = {};
    for (const [name, value] of Object.entries(options.environment)) {
      if (value !== undefined && !DROPPED.has(name.toUpperCase())) env[name] = value;
    }
    env.NO_COLOR = "1";
    env.TERM = "xterm-256color";

    const text = await new Promise<string>((resolve) => {
      let buffer = "";
      let asked = false;
      let settled = false;
      const finish = (value: string) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(value);
      };
      const timer = setTimeout(() => finish(buffer), READ_TIMEOUT_MS);

      holder.terminal = pty.spawn(options.executable, [], {
        name: "xterm-256color",
        cols: 120,
        rows: 40,
        cwd: folder,
        env,
      });
      const spawned = holder.terminal;
      spawned.onData((chunk) => {
        buffer += chunk;
        const view = plain(buffer);
        if (!asked && PROMPT.test(view)) {
          asked = true;
          spawned.write("/usage");
          setTimeout(() => spawned.write("\r"), 300);
        }
        if (/Daily/u.test(view) && /Weekly/u.test(view)) finish(buffer);
      });
    });

    const limits = parseUsage(text);
    if (!limits) {
      logger.warn("The Devin CLI answered /usage without a readable quota.");
      return NO_USAGE;
    }
    return { rateLimits: { limitId: "devin", ...limits }, rateLimitsByLimitId: null };
  } finally {
    terminate(holder.terminal);
    await rm(folder, { recursive: true, force: true }).catch(() => undefined);
  }
}

function parseUsage(text: string): {
  primary?: AccountRateLimitWindowResult;
  secondary?: AccountRateLimitWindowResult;
} | null {
  const view = plain(text);
  const now = Date.now();
  const daily = lineWindow(view, /Daily/iu, DAILY_WINDOW_MINS, now);
  const weekly = lineWindow(view, /Weekly/iu, WEEKLY_WINDOW_MINS, now);
  if (!daily && !weekly) return null;
  return { ...(daily ? { primary: daily } : {}), ...(weekly ? { secondary: weekly } : {}) };
}

function lineWindow(
  text: string,
  marker: RegExp,
  windowDurationMins: number,
  now: number,
): AccountRateLimitWindowResult | null {
  const line = text.split(/\r?\n/u).find((entry) => marker.test(entry));
  if (!line) return null;
  const used = /(\d+)%\s*used/iu.exec(line);
  if (!used) return null;
  const reset = /resets in ([^·\n]+)/iu.exec(line);
  const raw = reset?.[1]?.trim();
  const resetsAt = raw ? now + durationMs(raw) : null;
  return {
    usedPercent: Math.max(0, Math.min(100, Number(used[1]))),
    windowDurationMins,
    resetsAt: resetsAt === null ? null : Math.floor(resetsAt / 1_000),
  };
}

function durationMs(text: string): number {
  const days = /(\d+)\s*d/iu.exec(text);
  const hours = /(\d+)\s*h/iu.exec(text);
  const minutes = /(\d+)\s*m/iu.exec(text);
  return (
    (days ? Number(days[1]) * 86_400_000 : 0) +
    (hours ? Number(hours[1]) * 3_600_000 : 0) +
    (minutes ? Number(minutes[1]) * 60_000 : 0)
  );
}
