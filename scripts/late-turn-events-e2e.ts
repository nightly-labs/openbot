import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type ConversationMessage, defaultProviderModel } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";

const OUT = resolve(import.meta.dirname, "../.openbot-build/late-turn-events-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-late-turn-events-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeCodex = join(root, "codex");
const MODEL = defaultProviderModel("codex");

process.env.HOME = home;
process.env.CODEX_HOME = join(home, ".codex");
process.env.OPENBOT_CODEX_PATH = fakeCodex;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

const FAKE_CODEX = `#!/usr/bin/env node
if (process.argv.includes("--version")) {
  process.stdout.write("codex-cli 0.160.1\\n");
  process.exit(0);
}
const MODEL = ${JSON.stringify(MODEL)};
const config = { config: { mcp_servers: {} }, layers: [{ name: { type: "user", file: "/fake/.codex/config.toml", profile: null }, version: "1", config: { mcp_servers: {} } }] };
let buffer = "";
let threads = 0;
let turns = 0;
process.stdout.on("error", (error) => {
  if (error.code === "EPIPE") process.exit(0);
  throw error;
});
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const runTurn = (threadId, turnId) => {
  const answer = { type: "agentMessage", id: "answer-" + turnId, text: "", phase: "final_answer" };
  write({ method: "item/started", params: { threadId, turnId, item: answer } });
  write({ method: "item/agentMessage/delta", params: { threadId, turnId, itemId: answer.id, delta: "Hello" } });
  write({ method: "item/completed", params: { threadId, turnId, item: { ...answer, text: "Hello there." } } });
  write({ method: "turn/completed", params: { threadId, turn: { id: turnId, status: "completed" } } });
  setTimeout(() => {
    write({ method: "item/agentMessage/delta", params: { threadId, turnId, itemId: answer.id, delta: " Again." } });
    const late = { type: "agentMessage", id: "late-" + turnId, text: "", phase: "final_answer" };
    write({ method: "item/started", params: { threadId, turnId, item: late } });
    write({ method: "item/agentMessage/delta", params: { threadId, turnId, itemId: late.id, delta: "Half a late" } });
    const image = { type: "imageGeneration", id: "image-" + turnId, status: "inProgress", prompt: "A cat" };
    write({ method: "item/started", params: { threadId, turnId, item: image } });
    const final = { type: "agentMessage", id: "final-" + turnId, text: "Late final.", phase: "final_answer" };
    write({ method: "item/completed", params: { threadId, turnId, item: final } });
  }, 200);
};
const answer = (message) => {
  const params = message.params || {};
  switch (message.method) {
    case "initialize": return write({ id: message.id, result: {} });
    case "account/read": return write({ id: message.id, result: { account: { type: "chatgpt", email: "codex@example.com" } } });
    case "account/rateLimits/read": return write({ id: message.id, result: { rateLimits: { limitId: "codex", primary: null, secondary: null }, rateLimitsByLimitId: null } });
    case "model/list": return write({ id: message.id, result: { data: [{ model: MODEL, displayName: "Primary" }] } });
    case "plugin/list": return write({ id: message.id, result: { marketplaces: [] } });
    case "config/read": return write({ id: message.id, result: config });
    case "config/batchWrite": return write({ id: message.id, result: {} });
    case "thread/start": return write({ id: message.id, result: { thread: { id: "thread-" + process.pid + "-" + (++threads), turns: [] } } });
    case "thread/resume": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "thread/unsubscribe": return write({ id: message.id, result: { status: "Unsubscribed" } });
    case "thread/turns/list":
    case "thread/items/list": return write({ id: message.id, result: { data: [], nextCursor: null } });
    case "thread/read": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "turn/start": {
      const turnId = "turn-" + process.pid + "-" + (++turns);
      write({ id: message.id, result: { turn: { id: turnId, status: "inProgress", items: [] } } });
      write({ method: "turn/started", params: { threadId: params.threadId, turn: { id: turnId } } });
      return setTimeout(() => runTurn(params.threadId, turnId), 20);
    }
    case "turn/interrupt": {
      write({ id: message.id, result: {} });
      return write({ method: "turn/completed", params: { threadId: params.threadId, turn: { id: params.turnId, status: "interrupted" } } });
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
      if (message.method && message.id !== undefined) answer(message);
    }
    newline = buffer.indexOf("\\n");
  }
});
`;

const report: {
  checks: { name: string; passed: boolean; detail?: unknown }[];
  passed: boolean;
  checkedAt?: string;
  error?: string;
} = { checks: [], passed: false };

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

async function waitFor<T>(label: string, read: () => Promise<T | null | undefined | false>, timeoutMs = 20_000) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = await read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

function startHost() {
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
  return { database, store, agents };
}

async function stopHost(host: ReturnType<typeof startHost>) {
  await runCauseEffect(host.agents.stop()).catch(() => {});
  host.database.close();
}

const summary = (messages: readonly ConversationMessage[]) =>
  messages.filter((message) => message.author === "assistant").map(({ id, status, text }) => ({ id, status, text }));

await writeFile(fakeCodex, FAKE_CODEX, { mode: 0o755 });
let host = startHost();
try {
  await runCauseEffect(host.agents.initialize());
  const agent = await runCauseEffect(
    host.agents.createAgent({
      name: "Echo",
      description: "Checks provider events that come after the turn ends.",
      avatarSeed: "echo",
      avatarHue: null,
      initialMessage: "Hello.",
    }),
  );
  const current = host;
  const threadId = await waitFor(
    "the agent thread",
    async () => current.store.list().find((entry) => entry.id === agent.id)?.threadId,
  );

  const snapshot = await waitFor("the late final answer", async () => {
    const read = await runCauseEffect(current.agents.readConversation(agent.id));
    return read.messages.some((message) => message.id.startsWith("final-") && message.status === "completed") && read;
  });
  assert.equal(snapshot.activeTurnId, null, "The agent is idle.");
  assert.deepEqual(
    snapshot.messages.filter((message) => message.status === "streaming").map((message) => message.id),
    [],
    `No reply stays open after the turn ended: ${JSON.stringify(summary(snapshot.messages))}`,
  );
  const answer = snapshot.messages.find((message) => message.id.startsWith("answer-"));
  assert.equal(answer?.text, "Hello there.", "A late delta does not change a finished reply.");
  assert.equal(answer?.status, "completed");
  assert.equal(
    snapshot.messages.find((message) => message.id.startsWith("final-"))?.text,
    "Late final.",
    "A late finished reply keeps its text.",
  );
  report.checks.push({
    name: "events after the turn end leave no reply that is still being written",
    passed: true,
    detail: summary(snapshot.messages),
  });

  await stopHost(host);
  const seeded = new OpenBotDatabase(userData);
  await runCauseEffect(seeded.initialize());
  seeded.persistConversationChanges({
    agentId: agent.id,
    threadId,
    activeTurnId: null,
    changedMessages: [
      {
        id: "stale-reply",
        turnId: "turn-from-an-old-release",
        author: "assistant",
        text: "Half a reply",
        createdAt: new Date().toISOString(),
        status: "streaming",
        itemType: "final_answer",
      },
    ],
    eventType: "conversation.snapshot-updated",
    detail: {},
  });
  seeded.close();

  host = startHost();
  await runCauseEffect(host.agents.initialize());
  const restarted = await runCauseEffect(host.agents.readConversation(agent.id));
  const stale = restarted.messages.find((message) => message.id === "stale-reply");
  assert.equal(stale?.status, "interrupted", `The saved open reply is closed at start: ${JSON.stringify(stale)}`);
  assert.equal(stale?.text, "Half a reply", "The closed reply keeps its text.");
  assert.deepEqual(
    restarted.messages.filter((message) => message.status === "streaming").map((message) => message.id),
    [],
  );
  report.checks.push({
    name: "a start closes a saved reply that an ended turn left open",
    passed: true,
    detail: summary(restarted.messages),
  });

  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await stopHost(host).catch(() => {});
  report.checkedAt = new Date().toISOString();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
}
