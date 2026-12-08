import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { getRecord, getString, isRecord } from "../src/backend/protocol";
import { completeLines } from "./complete-lines";

const OUT = resolve(import.meta.dirname, "../.openbot-build/codex-restart-stuck-turn-stop-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-codex-restart-stop-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const logPath = join(root, "protocol.jsonl");
const controlPath = join(root, "control.json");
const fakeCodex = join(root, "codex");
const WAIT_MS = 20_000;
const STUCK_MS = 3_000;

process.env.HOME = home;
process.env.CODEX_HOME = join(home, ".codex");
process.env.OPENBOT_CODEX_PATH = fakeCodex;
process.env.OPENBOT_FAKE_CODEX_LOG = logPath;
process.env.OPENBOT_FAKE_CODEX_CONTROL = controlPath;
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
const log = (entry) => fs.appendFileSync(process.env.OPENBOT_FAKE_CODEX_LOG, JSON.stringify(entry) + "\\n");
const control = () => JSON.parse(fs.readFileSync(process.env.OPENBOT_FAKE_CODEX_CONTROL, "utf8"));
const config = { config: { mcp_servers: {} }, layers: [{ name: { type: "user", file: "/fake/.codex/config.toml", profile: null }, version: "1", config: { mcp_servers: {} } }] };
const prefix = "p" + process.pid + "-";
let buffer = "";
let threads = 0;
let turns = 0;
const running = new Map();
const loaded = new Set();
process.stdout.on("error", (error) => {
  if (error.code === "EPIPE") process.exit(0);
  throw error;
});
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const finish = (turnId, status) => {
  const turn = running.get(turnId);
  if (!turn) return;
  running.delete(turnId);
  clearTimeout(turn.timer);
  log({ turnEnded: turnId, threadId: turn.threadId, status });
  if (status === "completed") {
    const item = { type: "agentMessage", id: "message-" + turnId, text: "Done.", phase: "final_answer" };
    write({ method: "item/completed", params: { threadId: turn.threadId, turnId, item } });
  }
  write({ method: "turn/completed", params: { threadId: turn.threadId, turn: { id: turnId, status } } });
};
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
    case "thread/start": {
      const id = prefix + "thread-" + (++threads);
      loaded.add(id);
      return write({ id: message.id, result: { thread: { id, turns: [] } } });
    }
    case "thread/resume":
      loaded.add(params.threadId);
      return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "thread/unsubscribe": return write({ id: message.id, result: { status: "Unsubscribed" } });
    case "thread/turns/list":
    case "thread/items/list": return write({ id: message.id, result: { data: [], nextCursor: null } });
    case "thread/read": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "turn/start": {
      const { holdTurns } = control();
      const turnId = prefix + "turn-" + (++turns);
      write({ id: message.id, result: { turn: { id: turnId, status: "inProgress", items: [] } } });
      write({ method: "turn/started", params: { threadId: params.threadId, turn: { id: turnId } } });
      const timer = holdTurns ? undefined : setTimeout(() => finish(turnId, "completed"), 100);
      running.set(turnId, { threadId: params.threadId, timer });
      return;
    }
    case "turn/interrupt": {
      if (!loaded.has(params.threadId)) return write({ id: message.id, error: { code: -32600, message: "thread not found: " + params.threadId } });
      if (!running.has(params.turnId)) return write({ id: message.id, error: { code: -32600, message: "no active turn to interrupt" } });
      write({ id: message.id, result: {} });
      return finish(params.turnId, "interrupted");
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
      log({ method: message.method ?? null, id: message.id ?? null, params: message.params ?? null });
      if (message.method && message.id !== undefined) answer(message);
    }
    newline = buffer.indexOf("\\n");
  }
});
`;

type ReportValue = string | number | boolean | null | ReportValue[] | { [key: string]: ReportValue };

const report: { details: { [key: string]: ReportValue }; passed: boolean; failure: string | null } = {
  details: {},
  passed: false,
  failure: null,
};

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

function protocolLog(): unknown[] {
  try {
    return completeLines(readFileSync(logPath, "utf8"))
      .filter(Boolean)
      .map((line): unknown => JSON.parse(line));
  } catch {
    return [];
  }
}

const requests = (method: string) =>
  protocolLog().filter((entry) => isRecord(entry) && getString(entry, "method") === method);

async function waitFor<T>(read: () => T | null | undefined | false, timeoutMs = WAIT_MS): Promise<T | null> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) return null;
    await new Promise((done) => setTimeout(done, 25));
  }
}

async function need<T>(label: string, read: () => T | null | undefined | false): Promise<T> {
  const value = await waitFor(read);
  if (!value) throw new Error(`Timed out waiting for ${label}.`);
  return value;
}

await writeFile(fakeCodex, FAKE_CODEX, { mode: 0o755 });
await writeFile(controlPath, JSON.stringify({ holdTurns: true }));
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const agents = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: "codex",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "codex"),
  busyMessageMode: () => "queue",
});
const errors: string[] = [];
agents.on("event", (event) => {
  if (event.type === "error") errors.push(event.code);
});
const status = (deliveryId: string) => mailbox.getDelivery(deliveryId)?.delivery.status ?? "missing";

try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Codex restart",
      description: "Checks that Stop frees a turn that a restarted Codex does not know.",
      avatarSeed: "codex-restart",
      avatarHue: null,
      initialMessage: "First message.",
    }),
  );
  const firstId = await need("the first delivery", () => agents.listQueue(agent.id).deliveries[0]?.id);
  const turnId = await need("the running turn", () => {
    const delivery = mailbox.getDelivery(firstId)?.delivery;
    return delivery?.status === "running" && delivery.turnId;
  });
  const threadId = await need("the thread", () => store.list().find((item) => item.id === agent.id)?.threadId);
  const session = await need("the Codex thread", () => database.activeProviderSession(threadId, "codex"));
  const secondId = (await runCauseEffect(agents.sendMessage({ agentId: agent.id, text: "Second message." })))
    .deliveries[0]?.id;
  if (!secondId) throw new Error("The second message has no delivery.");

  const persistConversationChanges = database.persistConversationChanges.bind(database);
  let recoverySaveFailed = false;
  database.persistConversationChanges = (input) => {
    if (!recoverySaveFailed && input.agentId === agent.id && input.eventType === "turn.reconciled-after-restart") {
      recoverySaveFailed = true;
      throw new Error("Injected failure of the recovery save.");
    }
    return persistConversationChanges(input);
  };

  await writeFile(controlPath, JSON.stringify({ holdTurns: false }));
  const pid = Number(/^p(\d+)-/.exec(session.externalSessionId)?.[1]);
  if (!Number.isInteger(pid)) throw new Error("The Codex thread does not name its process.");
  process.kill(pid, "SIGKILL");
  await need("the Codex restart", () => requests("initialize").length >= 2);
  await need("the failed recovery save", () => recoverySaveFailed);
  database.persistConversationChanges = persistConversationChanges;
  await waitFor(() => status(secondId) !== "queued", STUCK_MS);
  report.details.beforeStop = { first: status(firstId), second: status(secondId) };
  if (status(secondId) !== "queued") throw new Error("The agent was not stuck before Stop.");

  report.details.stop = await runCauseEffect(agents.interrupt(agent.id, turnId)).then(
    () => "sent",
    (error: unknown) =>
      error instanceof Error ? `${error.message} ${String(error.cause ?? "")}`.trim() : String(error),
  );
  await waitFor(() => status(secondId) === "completed");
  report.details.afterStop = { first: status(firstId), second: status(secondId) };
  report.details.interruptAnswers = requests("turn/interrupt").map((entry) =>
    getString(getRecord(entry, "params"), "threadId") === session.externalSessionId ? "old thread" : "other thread",
  );
  report.details.errorEvents = errors;
  if (report.details.stop !== "sent") report.failure = "Stop failed.";
  else if (status(secondId) !== "completed") report.failure = "The queued message did not run after Stop.";
  report.passed = report.failure === null;
} catch (error) {
  report.failure = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (!report.passed) process.exitCode = 1;
}
