import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type AgentEvent } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { HANDOFF_START } from "../src/backend/agent/delivery-content";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { getString, isRecord } from "../src/backend/protocol";

const OUT = resolve(import.meta.dirname, "../.openbot-build/codex-context-full-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-context-full-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const logPath = join(root, "protocol.jsonl");
const controlPath = join(root, "control.json");
const fakeCodex = join(root, "codex");
const CONTEXT_FULL_TEXT =
  "Codex ran out of room in the model's context window. Start a new thread or clear earlier history before retrying.";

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
  process.stdout.write("codex-cli 0.174.0\\n");
  process.exit(0);
}
const log = (entry) => fs.appendFileSync(process.env.OPENBOT_FAKE_CODEX_LOG, JSON.stringify(entry) + "\\n");
const control = () => JSON.parse(fs.readFileSync(process.env.OPENBOT_FAKE_CODEX_CONTROL, "utf8"));
const config = { config: { mcp_servers: {} }, layers: [{ name: { type: "user", file: "/fake/.codex/config.toml", profile: null }, version: "1", config: { mcp_servers: {} } }] };
const full = ${JSON.stringify(CONTEXT_FULL_TEXT)};
let buffer = "";
let threads = 0;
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
    case "thread/start": return write({ id: message.id, result: { thread: { id: "thread-" + (++threads), turns: [] } } });
    case "thread/resume": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "thread/unsubscribe": return write({ id: message.id, result: { status: "Unsubscribed" } });
    case "thread/turns/list":
    case "thread/items/list": return write({ id: message.id, result: { data: [], nextCursor: null } });
    case "thread/read": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "thread/compact/start": {
      const turnId = "compact-turn-" + (++turns);
      write({ id: message.id, result: {} });
      write({ method: "turn/started", params: { threadId: params.threadId, turn: { id: turnId } } });
      setTimeout(() => write({ method: "turn/completed", params: { threadId: params.threadId, turn: { id: turnId, status: "failed" } } }), 50);
      return;
    }
    case "turn/start": {
      const turnId = "turn-" + (++turns);
      const { fullThreads = [], everyThreadFull = false, otherError = false } = control();
      const overflow = everyThreadFull || fullThreads.includes(params.threadId);
      write({ id: message.id, result: { turn: { id: turnId, status: "inProgress", items: [] } } });
      write({ method: "turn/started", params: { threadId: params.threadId, turn: { id: turnId } } });
      setTimeout(() => {
        if (otherError) {
          const error = { message: "The request has too many tokens for this model.", additionalDetails: null };
          write({ method: "error", params: { threadId: params.threadId, turnId, error, willRetry: false } });
          write({ method: "turn/completed", params: { threadId: params.threadId, turn: { id: turnId, status: "failed", error } } });
          return;
        }
        if (overflow) {
          const error = { message: full, codexErrorInfo: "contextWindowExceeded", additionalDetails: null };
          write({ method: "error", params: { threadId: params.threadId, turnId, error, willRetry: false } });
          write({ method: "turn/completed", params: { threadId: params.threadId, turn: { id: turnId, status: "failed", error } } });
          return;
        }
        const item = { type: "agentMessage", id: "message-" + turnId, text: "Done.", phase: "final_answer" };
        write({ method: "item/completed", params: { threadId: params.threadId, turnId, item } });
        write({ method: "turn/completed", params: { threadId: params.threadId, turn: { id: turnId, status: "completed" } } });
      }, 50);
      return;
    }
    case "turn/interrupt":
      write({ id: message.id, result: {} });
      return write({ method: "turn/completed", params: { threadId: params.threadId, turn: { id: params.turnId, status: "interrupted" } } });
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
      log({ method: message.method ?? null, params: message.params ?? null });
      if (message.method && message.id !== undefined) answer(message);
    }
    newline = buffer.indexOf("\\n");
  }
});
`;

interface ProtocolEntry {
  method: string | null;
  threadId: string | null;
  input: string;
}

interface CaseReport {
  name: string;
  firstSession: string;
  deliveryStatus: string;
  deliveryError: string | null;
  turnStarts: Array<{ threadId: string | null; carriesHandoff: boolean }>;
  compactStarts: number;
  warnings: string[];
  shownErrors: string[];
  passed: boolean;
}

const events: { code: string; agentId?: string; message: string }[] = [];
const report: { cases: CaseReport[]; passed: boolean; error?: string } = { cases: [], passed: false };

const unused = () => Effect.die(new Error("Not used by this check."));
const browser: AgentBrowserHost = {
  listTabs: () => [],
  toolCanUseTab: () => false,
  beginTakeover: unused,
  endTakeover: () => {},
  resolveUploadTarget: unused,
  handleDynamicTool: unused,
  userControlTabFor: () => null,
  awaitUserControlRelease: unused,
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

function protocol(): ProtocolEntry[] {
  try {
    return readFileSync(logPath, "utf8")
      .split("\n")
      .filter(Boolean)
      .map((line) => protocolEntry(JSON.parse(line)));
  } catch {
    return [];
  }
}

function protocolEntry(value: unknown): ProtocolEntry {
  const entry = isRecord(value) ? value : {};
  const params = isRecord(entry.params) ? entry.params : {};
  return {
    method: getString(entry, "method"),
    threadId: getString(params, "threadId"),
    input: JSON.stringify(params.input ?? ""),
  };
}

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 30_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

await writeFile(fakeCodex, FAKE_CODEX, { mode: 0o755 });
await writeFile(controlPath, JSON.stringify({}));
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const agents = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: "codex",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "codex"),
});
agents.on("event", (event: AgentEvent) => {
  if (event.type === "error")
    events.push({ code: event.code, message: event.message, ...(event.agentId ? { agentId: event.agentId } : {}) });
});

const restartedText = sourceText("error.provider.codexContextRestarted", { provider: "ChatGPT" });
const fullText = sourceText("error.provider.codexContextFull", { provider: "ChatGPT" });

try {
  await runCauseEffect(agents.initialize());

  const cases = [
    { name: "a new session takes the message", control: "full", status: "completed", retried: true },
    { name: "the new session is full too", control: "every", status: "failed", retried: true },
    { name: "another size error keeps the session", control: "other", status: "failed", retried: false },
  ] as const;

  for (const [index, entry] of cases.entries()) {
    await writeFile(controlPath, JSON.stringify({}));
    const agent = await runCauseEffect(
      agents.createAgent({
        name: `Context full ${index + 1}`,
        description: "Checks a Codex chat that became too long.",
        avatarSeed: `context-full-${index}`,
        avatarHue: null,
        initialMessage: "First message.",
      }),
    );
    const firstSession = await waitFor("the first turn to end", () => {
      const session = store.activeProviderSession(agent.id)?.externalSessionId;
      const started = protocol().some((line) => line.method === "turn/start" && line.threadId === session);
      const busy = agents
        .listQueue(agent.id)
        .deliveries.some((delivery) => ["queued", "starting", "running"].includes(delivery.status));
      return session && started && !busy ? session : null;
    });
    const before = protocol().length;
    await writeFile(
      controlPath,
      JSON.stringify(
        entry.control === "other"
          ? { otherError: true }
          : { everyThreadFull: entry.control === "every", fullThreads: [firstSession] },
      ),
    );
    const eventsBefore = events.length;
    const receipt = await runCauseEffect(agents.sendMessage({ agentId: agent.id, text: "Second message." }));
    const deliveryId = receipt.deliveries[0]?.id;
    assert.ok(deliveryId, `${entry.name}: no delivery`);
    const deliveryStatus = await waitFor("the second message to end", () => {
      const status = mailbox.getDelivery(deliveryId)?.delivery.status;
      return status === "completed" || status === "failed" || status === "interrupted" ? status : null;
    });
    await new Promise((done) => setTimeout(done, 1_500));
    const after = protocol().slice(before);
    const own = events.slice(eventsBefore).filter((event) => event.agentId === agent.id);
    const result: CaseReport = {
      name: entry.name,
      firstSession,
      deliveryStatus,
      deliveryError: mailbox.getDelivery(deliveryId)?.delivery.error ?? null,
      turnStarts: after
        .filter((line) => line.method === "turn/start")
        .map((line) => ({ threadId: line.threadId, carriesHandoff: line.input.includes(HANDOFF_START) })),
      compactStarts: after.filter((line) => line.method === "thread/compact/start" && line.threadId === firstSession)
        .length,
      warnings: own.filter((event) => event.code === "agent_warning").map((event) => event.message),
      shownErrors: own.filter((event) => event.code !== "agent_warning").map((event) => event.message),
      passed: false,
    };
    report.cases.push(result);
    assert.equal(
      result.deliveryStatus,
      entry.status,
      `${entry.name}: ${result.deliveryError ?? result.deliveryStatus}`,
    );
    assert.equal(result.turnStarts[0]?.threadId, firstSession, `${entry.name}: the first try used another session`);
    if (entry.retried) {
      assert.equal(result.turnStarts.length, 2, `${entry.name}: the message did not run exactly twice`);
      assert.notEqual(result.turnStarts[1]?.threadId, firstSession, `${entry.name}: the retry kept the full session`);
      assert.ok(result.turnStarts[1]?.carriesHandoff, `${entry.name}: the new session had no chat history`);
      assert.equal(result.compactStarts, 0, `${entry.name}: OpenBot compacted the full session`);
      assert.deepEqual(result.warnings, [restartedText], `${entry.name}: the restart notice`);
      assert.ok(
        !JSON.stringify(result).includes("Start a new thread"),
        `${entry.name}: the Codex text reached the user`,
      );
      if (entry.status === "failed") assert.equal(result.deliveryError, fullText, `${entry.name}: the failure text`);
    } else {
      assert.equal(result.turnStarts.length, 1, `${entry.name}: OpenBot sent the message again`);
      assert.deepEqual(result.warnings, [], `${entry.name}: a restart notice showed`);
      assert.ok(!JSON.stringify(result).includes(fullText), `${entry.name}: the chat-full text showed`);
    }
    result.passed = true;
  }
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
