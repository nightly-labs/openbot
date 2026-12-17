import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chmod, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { completeLines } from "./complete-lines";

const OUT = resolve(import.meta.dirname, "../.openbot-build/codex-unreachable-retry-e2e");
const BACKGROUND_RETRY_MS = 5 * 60_000;
const BACKGROUND_RETRY_TEST_MS = 200;
const BACKGROUND_FAILURES = 2;
const WAIT_LIMIT_MS = 120_000;
const root = await mkdtemp(join(tmpdir(), "openbot-codex-unreachable-"));
const home = join(root, "home");
const logPath = join(root, "protocol.jsonl");
const modePath = join(root, "mode.json");

process.env.HOME = home;
process.env.CODEX_HOME = join(home, ".codex");
process.env.OPENBOT_FAKE_CODEX_LOG = logPath;
process.env.OPENBOT_FAKE_CODEX_MODE = modePath;
delete process.env.OPENBOT_CODEX_PATH;
mkdirSync(home, { recursive: true });

const backgroundRetries: number[] = [];
const realSetTimeout = globalThis.setTimeout;
function shortenBackgroundRetry(...call: Parameters<typeof setTimeout>): ReturnType<typeof setTimeout> {
  if (call[1] === BACKGROUND_RETRY_MS) {
    backgroundRetries.push(unreachableStarts());
    call[1] = BACKGROUND_RETRY_TEST_MS;
  }
  return realSetTimeout(...call);
}
globalThis.setTimeout = Object.assign(shortenBackgroundRetry, realSetTimeout);

const { ConversationRuntime } = await import("../src/backend/agent/conversation-runtime");
const { ProviderRuntime } = await import("../src/backend/agent/provider-runtime");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");
const { BUILT_IN_PROVIDER_DRIVERS, NO_PROVIDER_CREDENTIALS } = await import("../src/backend/provider-drivers");
const { restartActivityGeneration } = await import("../src/backend/restart-activity");

const FAKE_CODEX = `#!/usr/bin/env node
const fs = require("node:fs");
if (process.argv.includes("--version")) {
  process.stdout.write("codex-cli 99.0.0\\n");
  process.exit(0);
}
const log = (entry) => fs.appendFileSync(process.env.OPENBOT_FAKE_CODEX_LOG, JSON.stringify({ pid: process.pid, ...entry }) + "\\n");
const mode = () => JSON.parse(fs.readFileSync(process.env.OPENBOT_FAKE_CODEX_MODE, "utf8")).mode;
log({ start: true, mode: mode() });
process.stdout.on("error", (error) => {
  if (error.code === "EPIPE") process.exit(0);
  throw error;
});
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const config = { config: { mcp_servers: {} }, layers: [] };
const answer = (message) => {
  switch (message.method) {
    case "initialize": return write({ id: message.id, result: {} });
    case "account/read":
      if (mode() === "unreachable") return write({ id: message.id, error: { code: -32603, message: "workspace routing discovery timed out" } });
      return write({ id: message.id, result: { account: { type: "chatgpt", email: "codex@example.com" } } });
    case "account/rateLimits/read": return write({ id: message.id, result: { rateLimits: { limitId: "codex", primary: null, secondary: null }, rateLimitsByLimitId: null } });
    case "model/list": return write({ id: message.id, result: { data: [{ model: "gpt-5.5", displayName: "GPT-5.5" }] } });
    case "plugin/list": return write({ id: message.id, result: { marketplaces: [] } });
    case "config/read": return write({ id: message.id, result: config });
    case "config/batchWrite": return write({ id: message.id, result: {} });
    default: return write({ id: message.id, error: { code: -32601, message: "Method not found: " + message.method } });
  }
};
let buffer = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  let newline = buffer.indexOf("\\n");
  while (newline >= 0) {
    const line = buffer.slice(0, newline);
    buffer = buffer.slice(newline + 1);
    if (line) {
      const message = JSON.parse(line);
      log({ method: message.method ?? null });
      if (message.method && message.id !== undefined) answer(message);
    }
    newline = buffer.indexOf("\\n");
  }
});
setInterval(() => {}, 1000);
`;

interface ProtocolLine {
  pid: number;
  start?: boolean;
  mode?: string;
  method?: string | null;
}

interface Report {
  passed: boolean;
  startsAtBackgroundRetries?: number[];
  failedStarts?: number;
  messageWhileRetrying?: string | null;
  startFailedErrors?: number;
  restartActivityDuringBackgroundRetries?: number;
  finalState?: string | null;
  finalMessage?: string | null;
  error?: string;
}

const report: Report = { passed: false };
const setMode = (mode: "unreachable" | "ok") => writeFileSync(modePath, JSON.stringify({ mode }));

function protocol(): ProtocolLine[] {
  try {
    return completeLines(readFileSync(logPath, "utf8"))
      .filter(Boolean)
      .map((line): ProtocolLine => JSON.parse(line));
  } catch {
    return [];
  }
}

async function installFakeCodex(directory: string): Promise<string> {
  const path = join(directory, "bin", "codex");
  await mkdir(join(directory, "bin"), { recursive: true });
  await writeFile(path, FAKE_CODEX);
  await chmod(path, 0o755);
  return path;
}

const errorCodes: string[] = [];

function runtime(executable: string) {
  const store = new AgentStore(join(root, "profile"), home, new OpenBotDatabase(join(root, "profile")));
  return new ProviderRuntime({
    offProviders: BUILT_IN_PROVIDER_DRIVERS.map((driver) => driver.id).filter((id) => id !== "codex"),
    conversation: new ConversationRuntime(
      store,
      () => undefined,
      () => store.list(),
    ),
    hooks: {
      bindClient: () => undefined,
      onProvidersReady: () => Effect.void,
      onProviderLost: () => undefined,
      onClientStopped: () => Effect.void,
      isStopping: () => false,
      isProviderBusy: () => false,
      isAgentBusy: () => false,
      isProviderAssigned: () => true,
      onAgentClientLost: () => Effect.void,
      sharedRoot: () => join(root, "shared"),
      onProviderResumed: () => undefined,
      onProviderActivated: () => Effect.void,
      captureConfigRevision: () => 0,
    },
    emit: () => undefined,
    emitError: (code) => errorCodes.push(code),
    requestTimeoutMs: 5_000,
    longStartTimeoutMs: 8_000,
    preferredProvider: "codex",
    clientFactory: null,
    bundledExecutables: { codex: executable },
    credentials: NO_PROVIDER_CREDENTIALS,
    redactMcp: (text) => text,
  });
}

async function waitFor(check: () => boolean, label: string): Promise<void> {
  const deadline = Date.now() + WAIT_LIMIT_MS;
  while (!check()) {
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}`);
    await new Promise((done) => realSetTimeout(done, 50));
  }
}

const unreachableStarts = () => protocol().filter((line) => line.start && line.mode === "unreachable").length;
const fastAttempts = 4;

try {
  setMode("unreachable");
  const providers = runtime(await installFakeCodex(join(root, "codex")));
  const codexRow = () => providers.status().providers?.find((row) => row.id === "codex");
  await runCauseEffect(providers.start());
  await waitFor(() => backgroundRetries.length > 0, "the first background retry");
  report.messageWhileRetrying = codexRow()?.message ?? null;
  const activityAtBackground = restartActivityGeneration();
  await waitFor(() => unreachableStarts() >= fastAttempts + BACKGROUND_FAILURES, "the background retries");
  await waitFor(() => codexRow()?.state === "error", "the failed background start");
  report.failedStarts = unreachableStarts();
  setMode("ok");
  await waitFor(() => codexRow()?.state === "available", "ChatGPT to come back by itself");
  report.restartActivityDuringBackgroundRetries = restartActivityGeneration() - activityAtBackground;
  report.finalState = codexRow()?.state ?? null;
  report.finalMessage = codexRow()?.message ?? null;
  report.startsAtBackgroundRetries = [...backgroundRetries];
  report.startFailedErrors = errorCodes.filter((code) => code === "codex_start_failed").length;
  for (const client of await runCauseEffect(providers.dispose())) await runCauseEffect(client.stop());

  report.passed =
    report.startsAtBackgroundRetries[0] === fastAttempts &&
    report.startsAtBackgroundRetries.length >= BACKGROUND_FAILURES + 1 &&
    report.messageWhileRetrying === sourceText("error.provider.serviceUnreachable", { provider: "ChatGPT" }) &&
    report.startFailedErrors === fastAttempts - 1 &&
    report.restartActivityDuringBackgroundRetries === 0 &&
    report.finalState === "available" &&
    report.finalMessage === null;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (!report.passed) process.exitCode = 1;
}
