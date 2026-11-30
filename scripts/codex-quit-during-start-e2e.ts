import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type McpServerConfig } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";

const OUT = resolve(import.meta.dirname, "../.openbot-build/codex-quit-during-start-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-codex-quit-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const logPath = join(root, "protocol.jsonl");
const holdPath = join(root, "hold.json");
const fakeCodex = join(root, "codex");
const REQUEST_TIMEOUT_MS = 30_000;

process.env.HOME = home;
process.env.CODEX_HOME = join(home, ".codex");
process.env.OPENBOT_CODEX_PATH = fakeCodex;
process.env.OPENBOT_FAKE_CODEX_LOG = logPath;
process.env.OPENBOT_FAKE_CODEX_HOLD = holdPath;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

const FAKE_CODEX = `#!/usr/bin/env node
const fs = require("node:fs");
if (process.argv.includes("--version")) {
  process.stdout.write("codex-cli 0.160.1\\n");
  process.exit(0);
}
const log = (entry) => fs.appendFileSync(process.env.OPENBOT_FAKE_CODEX_LOG, JSON.stringify({ pid: process.pid, ...entry }) + "\\n");
const held = () => {
  try { return JSON.parse(fs.readFileSync(process.env.OPENBOT_FAKE_CODEX_HOLD, "utf8")); } catch { return []; }
};
log({ start: true });
const config = { config: { mcp_servers: {} }, layers: [{ name: { type: "user", file: "/fake/.codex/config.toml", profile: null }, version: "1", config: { mcp_servers: {} } }] };
let buffer = "";
let turns = 0;
process.stdout.on("error", (error) => {
  if (error.code === "EPIPE") process.exit(0);
  throw error;
});
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const answer = (message) => {
  const params = message.params || {};
  switch (message.method) {
    case "initialize": return write({ id: message.id, result: {} });
    case "account/read": return write({ id: message.id, result: { account: { type: "chatgpt", email: "codex@example.com" } } });
    case "account/rateLimits/read": return write({ id: message.id, result: { rateLimits: { limitId: "codex", primary: null, secondary: null }, rateLimitsByLimitId: null } });
    case "model/list": return write({ id: message.id, result: { data: [{ model: "gpt-5.5", displayName: "GPT-5.5" }] } });
    case "plugin/list": return write({ id: message.id, result: { marketplaces: [] } });
    case "config/read": return write({ id: message.id, result: config });
    case "config/batchWrite": return write({ id: message.id, result: {} });
    case "thread/start": return write({ id: message.id, result: { thread: { id: "thread-" + process.pid, turns: [] } } });
    case "thread/resume": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "thread/unsubscribe": return write({ id: message.id, result: { status: "Unsubscribed" } });
    case "thread/archive": return write({ id: message.id, result: {} });
    case "thread/turns/list":
    case "thread/items/list": return write({ id: message.id, result: { data: [], nextCursor: null } });
    case "thread/read": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "turn/start": {
      const turnId = "turn-" + process.pid + "-" + (++turns);
      log({ turnText: (params.input || []).map((item) => item.text || "").join(" ") });
      write({ id: message.id, result: { turn: { id: turnId, status: "inProgress", items: [] } } });
      write({ method: "turn/started", params: { threadId: params.threadId, turn: { id: turnId } } });
      setTimeout(() => {
        const item = { type: "agentMessage", id: "message-" + turnId, text: "Done.", phase: "final_answer" };
        write({ method: "item/completed", params: { threadId: params.threadId, turnId, item } });
        write({ method: "turn/completed", params: { threadId: params.threadId, turn: { id: turnId, status: "completed" } } });
      }, 50);
      return;
    }
    default:
      return write({ id: message.id, error: { code: -32601, message: "Method not found: " + message.method } });
  }
};
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  let newline = buffer.indexOf("\\n");
  while (newline >= 0) {
    const line = buffer.slice(0, newline);
    buffer = buffer.slice(newline + 1);
    if (line) {
      const message = JSON.parse(line);
      const hold = message.id !== undefined && held().includes(message.method);
      log({ method: message.method ?? null, held: hold });
      if (message.method && message.id !== undefined && !hold) answer(message);
    }
    newline = buffer.indexOf("\\n");
  }
});
setInterval(() => {}, 1000);
`;

interface ProtocolLine {
  pid: number;
  start?: boolean;
  method?: string | null;
  held?: boolean;
  turnText?: string;
}

interface Report {
  passed: boolean;
  heldMethod?: string;
  statusAfterQuit?: string | null;
  statusAfterRestart?: string | null;
  errorAfterRestart?: string | null;
  turnStartedAfterRestart?: boolean;
  error?: string;
}

const report: Report = { passed: false };
const HELD_METHOD = process.env.OPENBOT_E2E_HELD_METHOD ?? "thread/start";

const unused = () => Effect.die(new Error("Not used by this check."));
const browser: AgentBrowserHost = {
  listTabs: () => [],
  toolCanUseTab: () => false,
  beginTakeover: unused,
  endTakeover: () => {},
  userControlTabFor: () => null,
  awaitUserControlRelease: unused,
  resolveUploadTarget: unused,
  handleDynamicTool: unused,
  onChanged: () => () => {},
  onControlChanged: () => () => {},
  onDocumentChanged: () => () => {},
  clearControls: () => {},
  endControl: () => {},
  close: () => Effect.void,
  clearAgentSession: () => Effect.void,
  shareTab: () => undefined,
  unshareThread: () => undefined,
  agentTab: () => null,
};

const MCP_SERVER: McpServerConfig = {
  id: "e2e-mcp",
  name: "e2e",
  transport: "stdio",
  enabled: true,
  command: process.execPath,
  args: [],
  env: [],
  envPassthrough: [],
  workingDirectory: "",
  url: "",
  headers: [],
};

function protocol(): ProtocolLine[] {
  try {
    return readFileSync(logPath, "utf8")
      .split("\n")
      .filter(Boolean)
      .map((line): ProtocolLine => JSON.parse(line));
  } catch {
    return [];
  }
}

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 20_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

function startService(database: InstanceType<typeof OpenBotDatabase>) {
  const store = new AgentStore(userData, home, database);
  const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
  const service = new AgentService({
    store,
    mailbox,
    browser,
    requestTimeoutMs: REQUEST_TIMEOUT_MS,
    preferredProvider: "codex",
    offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "codex"),
    computerUseMcpServer: () => MCP_SERVER,
  });
  return { service, mailbox };
}

const QUEUED_TEXT = "Message that starts while OpenBot quits.";
await writeFile(fakeCodex, FAKE_CODEX, { mode: 0o755 });
writeFileSync(holdPath, "[]");
const database = new OpenBotDatabase(userData);
let first: ReturnType<typeof startService> | null = startService(database);
let second: ReturnType<typeof startService> | null = null;

try {
  const firstService = first.service;
  await runCauseEffect(firstService.initialize());
  writeFileSync(holdPath, JSON.stringify([HELD_METHOD]));
  const agent = await runCauseEffect(
    firstService.createAgent({
      name: "Codex quit",
      description: "Checks a quit while a message starts.",
      avatarSeed: "codex-quit",
      avatarHue: null,
      initialMessage: QUEUED_TEXT,
    }),
  );
  const idle = (service: InstanceType<typeof AgentService>) =>
    !service
      .listQueue(agent.id)
      .deliveries.some((delivery) => ["queued", "starting", "running"].includes(delivery.status));
  report.heldMethod = await waitFor(
    `a held ${HELD_METHOD} request`,
    () => protocol().find((line) => line.held)?.method,
  );
  const deliveryId = await waitFor(
    "the starting message",
    () => firstService.listQueue(agent.id).deliveries.find((delivery) => delivery.status === "starting")?.id,
  );
  const before = protocol().length;
  const firstMailbox = first.mailbox;
  await runCauseEffect(firstService.stop());
  first = null;
  report.statusAfterQuit = firstMailbox.getDelivery(deliveryId)?.delivery.status ?? null;

  writeFileSync(holdPath, "[]");
  second = startService(database);
  const secondService = second.service;
  await runCauseEffect(secondService.initialize());
  const restartedPid = await waitFor(
    "Codex to start again",
    () =>
      protocol()
        .slice(before)
        .findLast((line) => line.start)?.pid,
  );
  report.turnStartedAfterRestart = await waitFor(
    "the queued message to start after the restart",
    () => protocol().some((line) => line.pid === restartedPid && line.turnText?.includes(QUEUED_TEXT)),
    30_000,
  ).catch(() => false);
  await waitFor("the queued message to settle", () => idle(secondService), 30_000).catch(() => false);
  const settled = second.mailbox.getDelivery(deliveryId)?.delivery;
  report.statusAfterRestart = settled?.status ?? null;
  report.errorAfterRestart = settled?.error ?? null;

  report.passed =
    report.statusAfterQuit === "queued" &&
    report.turnStartedAfterRestart === true &&
    report.statusAfterRestart === "completed" &&
    report.errorAfterRestart === null;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  if (first) await runCauseEffect(first.service.stop()).catch(() => {});
  if (second) await runCauseEffect(second.service.stop()).catch(() => {});
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  writeFileSync(join(OUT, "protocol.jsonl"), readFileSync(logPath, "utf8"));
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (!report.passed) process.exitCode = 1;
}
