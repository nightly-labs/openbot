import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chmod, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Effect } from "effect";

const OUT = resolve(import.meta.dirname, "../.openbot-build/codex-stopped-model-reread-e2e");
const FIRST_MODEL = "gpt-5.5";
const ADDED_MODEL = "gpt-6.2-astra";
const WAIT_MS = 30_000;
const root = await mkdtemp(join(tmpdir(), "openbot-codex-stopped-model-reread-"));
const home = join(root, "home");
const codexHome = join(home, ".codex");
const modelsPath = join(codexHome, "fake-models.json");
const startsPath = join(codexHome, "fake-starts.log");

process.env.HOME = home;
process.env.CODEX_HOME = codexHome;
delete process.env.OPENBOT_CODEX_PATH;
mkdirSync(codexHome, { recursive: true });

const { ConversationRuntime } = await import("../src/backend/agent/conversation-runtime");
const { ProviderRuntime } = await import("../src/backend/agent/provider-runtime");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");
const { BUILT_IN_PROVIDER_DRIVERS, NO_PROVIDER_CREDENTIALS } = await import("../src/backend/provider-drivers");

const FAKE_CODEX = `#!/usr/bin/env node
const fs = require("node:fs");
const path = require("node:path");
if (process.argv.includes("--version")) {
  process.stdout.write("codex-cli 99.0.0\\n");
  process.exit(0);
}
const startsLog = path.join(process.env.CODEX_HOME, "fake-starts.log");
const alive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};
const earlier = fs.existsSync(startsLog) ? fs.readFileSync(startsLog, "utf8").split("\\n").filter(Boolean).map(Number) : [];
for (const pid of earlier.filter(alive)) fs.appendFileSync(path.join(process.env.CODEX_HOME, "fake-overlaps.log"), process.pid + " " + pid + "\\n");
fs.appendFileSync(startsLog, process.pid + "\\n");
const slowList = () => fs.existsSync(path.join(process.env.CODEX_HOME, "fake-slow-list"));
process.stdout.on("error", (error) => {
  if (error.code === "EPIPE") process.exit(0);
  throw error;
});
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const models = () => JSON.parse(fs.readFileSync(path.join(process.env.CODEX_HOME, "fake-models.json"), "utf8"));
const answer = (message) => {
  switch (message.method) {
    case "initialize": return write({ id: message.id, result: {} });
    case "account/read": return write({ id: message.id, result: { account: { type: "chatgpt", email: "codex@example.com" }, requiresOpenaiAuth: true } });
    case "account/rateLimits/read": return write({ id: message.id, result: { rateLimits: { limitId: "codex", primary: null, secondary: null }, rateLimitsByLimitId: null } });
    case "model/list": {
      const list = () => write({ id: message.id, result: { data: models().map((model) => ({ model, displayName: model })) } });
      return slowList() ? setTimeout(list, 3000) : list();
    }
    case "plugin/list": return write({ id: message.id, result: { marketplaces: [] } });
    case "config/read": {
      const catalog = fs.existsSync(path.join(process.env.CODEX_HOME, "fake-catalog-source")) ? { model_catalog_json: path.join(process.env.CODEX_HOME, "fake-models.json") } : {};
      return write({ id: message.id, result: { config: { mcp_servers: {}, ...catalog }, layers: [] } });
    }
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
      if (message.method && message.id !== undefined) answer(message);
    }
    newline = buffer.indexOf("\\n");
  }
});
process.stdin.on("end", () => process.exit(0));
setInterval(() => {}, 1000);
`;

interface Report {
  passed: boolean;
  atStart?: string[];
  stoppedForIdleness?: boolean;
  afterStoppedRead?: string[];
  stayedStopped?: boolean;
  sourceAfterStoppedRead?: string | null;
  statusEventsAfterRead?: number;
  processStarts?: number;
  shortProcessExited?: boolean;
  wakeDuringRead?: { readPid: number; wakePid: number; woke: boolean; overlaps: string[] };
  error?: string;
}

const report: Report = { passed: false };

const executable = join(root, "codex", "bin", "codex");
await mkdir(join(root, "codex", "bin"), { recursive: true });
await writeFile(executable, FAKE_CODEX);
await chmod(executable, 0o755);
writeFileSync(
  join(codexHome, "auth.json"),
  JSON.stringify({ auth_mode: "chatgpt", tokens: { refresh_token: "rt-1" } }),
);
writeFileSync(modelsPath, JSON.stringify([FIRST_MODEL]));

let statusEvents = 0;
const store = new AgentStore(join(root, "profile"), home, new OpenBotDatabase(join(root, "profile")));
const providers = new ProviderRuntime({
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
  emit: (event) => {
    if (event.type === "status") statusEvents += 1;
  },
  emitError: () => undefined,
  requestTimeoutMs: 5_000,
  preferredProvider: "codex",
  clientFactory: null,
  bundledExecutables: { codex: executable },
  credentials: NO_PROVIDER_CREDENTIALS,
  redactMcp: (text) => text,
  idleRelease: { afterMs: 300, checkMs: 100, stoppedModelsReadMs: 1_000 },
});

const codexModels = () =>
  providers
    .listModels()
    .filter((model) => model.provider === "codex")
    .map((model) => model.id);
const starts = () => readFileSync(startsPath, "utf8").split("\n").filter(Boolean).map(Number);
const running = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

async function waitFor(condition: () => boolean, what: string): Promise<void> {
  const deadline = Date.now() + WAIT_MS;
  while (!condition()) {
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${what}.`);
    await new Promise((settled) => setTimeout(settled, 50));
  }
}

try {
  await runCauseEffect(providers.start());
  report.atStart = codexModels();
  if (!report.atStart.includes(FIRST_MODEL)) throw new Error("The start did not list the first model.");

  await waitFor(() => providers.wakesAfterIdleStop("codex"), "the idle stop of Codex");
  report.stoppedForIdleness = providers.currentClient("codex") === null;
  const mainPid = starts()[0];
  if (mainPid !== undefined) await waitFor(() => !running(mainPid), "the exit of the stopped Codex process");
  const eventsAtStop = statusEvents;

  writeFileSync(join(codexHome, "fake-catalog-source"), "");
  writeFileSync(modelsPath, JSON.stringify([FIRST_MODEL, ADDED_MODEL]));
  await waitFor(() => codexModels().includes(ADDED_MODEL), "the added model in the stopped Codex list");
  report.afterStoppedRead = codexModels();
  report.sourceAfterStoppedRead =
    providers.status().providers?.find((row) => row.id === "codex")?.modelSource?.kind ?? null;
  report.stayedStopped = providers.currentClient("codex") === null && providers.wakesAfterIdleStop("codex");
  report.statusEventsAfterRead = statusEvents - eventsAtStop;
  const shortPid = starts()[1];
  if (shortPid !== undefined) await waitFor(() => !running(shortPid), "the exit of the short Codex process");
  report.processStarts = starts().length;
  report.shortProcessExited = shortPid !== undefined && !running(shortPid);

  writeFileSync(join(codexHome, "fake-slow-list"), "");
  const startsBeforeRead = starts().length;
  await waitFor(() => starts().length > startsBeforeRead, "a slow stopped read");
  const readPid = starts()[startsBeforeRead] ?? 0;
  await runCauseEffect(providers.ensureProvider("codex"));
  const wakePid = starts().at(-1) ?? 0;
  const overlapsPath = join(codexHome, "fake-overlaps.log");
  const overlaps = existsSync(overlapsPath) ? readFileSync(overlapsPath, "utf8").split("\n").filter(Boolean) : [];
  report.wakeDuringRead = {
    readPid,
    wakePid,
    woke: providers.currentClient("codex") !== null,
    overlaps: overlaps.filter((line) => line.startsWith(`${wakePid} `)),
  };

  report.passed =
    report.wakeDuringRead.woke &&
    report.wakeDuringRead.readPid !== report.wakeDuringRead.wakePid &&
    report.wakeDuringRead.overlaps.length === 0 &&
    report.stoppedForIdleness === true &&
    report.afterStoppedRead.includes(FIRST_MODEL) &&
    report.stayedStopped === true &&
    report.sourceAfterStoppedRead === "catalog" &&
    report.statusEventsAfterRead > 0 &&
    report.processStarts >= 2 &&
    report.shortProcessExited === true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  for (const client of await runCauseEffect(providers.dispose())) await runCauseEffect(client.stop());
  mkdirSync(OUT, { recursive: true });
  const text = `${JSON.stringify(report, null, 2)}\n`;
  writeFileSync(join(OUT, "report.json"), text);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(text);
  if (!report.passed) process.exitCode = 1;
}
