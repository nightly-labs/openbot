import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { getRecord, getString, isRecord } from "../src/backend/protocol";
import { completeLines } from "./complete-lines";

const OUT = resolve(import.meta.dirname, "../.openbot-build/reply-wait-poll-stop-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-reply-wait-poll-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const logPath = join(root, "protocol.jsonl");
const controlPath = join(root, "control.json");
const fakeCodex = join(root, "codex");
const MAX_POLLS = 20;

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
  process.stdout.write("codex-cli 0.172.0\\n");
  process.exit(0);
}
const MAX_POLLS = ${MAX_POLLS};
const log = (entry) => fs.appendFileSync(process.env.OPENBOT_FAKE_CODEX_LOG, JSON.stringify(entry) + "\\n");
const control = () => JSON.parse(fs.readFileSync(process.env.OPENBOT_FAKE_CODEX_CONTROL, "utf8"));
const config = { config: { mcp_servers: {} }, layers: [{ name: { type: "user", file: "/fake/.codex/config.toml", profile: null }, version: "1", config: { mcp_servers: {} } }] };
let buffer = "";
let threads = 0;
let turns = 0;
let items = 0;
let calls = 0;
const toolCalls = new Map();
const pollCounts = new Map();
const endedTurns = new Set();
process.stdout.on("error", (error) => {
  if (error.code === "EPIPE") process.exit(0);
  throw error;
});
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const textOf = (input) => (input || []).filter((part) => part.type === "text").map((part) => part.text).join("\\n");
const userItem = (threadId, turnId, input) => {
  const item = { type: "userMessage", id: "user-" + (++items), content: input };
  write({ method: "item/started", params: { threadId, turnId, item } });
  write({ method: "item/completed", params: { threadId, turnId, item } });
};
const finishTurn = (threadId, turnId, text) => {
  if (endedTurns.has(turnId)) return;
  endedTurns.add(turnId);
  const item = { type: "agentMessage", id: "message-" + turnId, text, phase: "final_answer" };
  write({ method: "item/completed", params: { threadId, turnId, item } });
  write({ method: "turn/completed", params: { threadId, turn: { id: turnId, status: "completed" } } });
};
const callTool = (threadId, turnId, name, args) => {
  const id = "tool-" + (++calls);
  toolCalls.set(id, { threadId, turnId, name });
  write({ id, method: "item/tool/call", params: { threadId, turnId, callId: "call-" + calls, namespace: "openbot", tool: "tool_call", arguments: { name, arguments: args } } });
};
const poll = (threadId, turnId) => {
  if (endedTurns.has(turnId)) return;
  const count = (pollCounts.get(turnId) || 0) + 1;
  pollCounts.set(turnId, count);
  if (count > MAX_POLLS) return finishTurn(threadId, turnId, "Still no news.");
  callTool(threadId, turnId, "openbot.history_read", {});
};
const finishOnRelease = (threadId, turnId) => {
  const timer = setInterval(() => {
    if (!control().release) return;
    clearInterval(timer);
    finishTurn(threadId, turnId, "TEAMMATE-RESULT the report is fine.");
  }, 25);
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
    case "thread/start":
    case "thread/resume": {
      const threadId = message.method === "thread/start" ? "thread-" + (++threads) : params.threadId;
      write({ id: message.id, result: { thread: { id: threadId, turns: [] } } });
      return;
    }
    case "thread/name/set": return write({ id: message.id, result: {} });
    case "thread/unsubscribe": return write({ id: message.id, result: { status: "Unsubscribed" } });
    case "thread/turns/list":
    case "thread/items/list": return write({ id: message.id, result: { data: [], nextCursor: null } });
    case "thread/read": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "turn/start": {
      const turnId = "turn-" + (++turns);
      const threadId = params.threadId;
      write({ id: message.id, result: { turn: { id: turnId, status: "inProgress", items: [] } } });
      write({ method: "turn/started", params: { threadId, turn: { id: turnId } } });
      userItem(threadId, turnId, params.input);
      const text = textOf(params.input);
      if (text.includes("ASK-AND-POLL")) return callTool(threadId, turnId, "openbot.send_message", { recipientAgentIds: [control().recipient], text: "TEAMMATE-REQUEST please check the report.", expectsReply: true });
      if (text.includes("TEAMMATE-REQUEST")) return finishOnRelease(threadId, turnId);
      setTimeout(() => finishTurn(threadId, turnId, "Answered."), 30);
      return;
    }
    case "turn/steer":
      return write({ id: message.id, error: { code: -32600, message: "no active turn to steer" } });
    case "turn/interrupt": {
      endedTurns.add(params.turnId);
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
      if (message.method && message.id !== undefined) {
        log({ method: message.method, id: message.id, params: message.params ?? null });
        answer(message);
      } else if (!message.method && toolCalls.has(message.id)) {
        const call = toolCalls.get(message.id);
        toolCalls.delete(message.id);
        log({ method: "tool-result", id: message.id, params: { threadId: call.threadId, turnId: call.turnId, name: call.name, result: message.result ?? null } });
        setTimeout(() => poll(call.threadId, call.turnId), 40);
      } else log({ method: message.method ?? null, id: message.id ?? null, params: message.params ?? null });
    }
    newline = buffer.indexOf("\\n");
  }
});
`;

interface ToolResultEntry {
  name: string;
  text: string;
}

const report: {
  sendMessageNote: string | null;
  pollResults: string[];
  interruptedAfterPolls: number | null;
  firstDeliveryStatus: string | null;
  wakeTurnInput: string | null;
  passed: boolean;
  error?: string;
} = {
  sendMessageNote: null,
  pollResults: [],
  interruptedAfterPolls: null,
  firstDeliveryStatus: null,
  wakeTurnInput: null,
  passed: false,
};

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

function entries(method: string, threadId: string): unknown[] {
  return completeLines(readFileSync(logPath, "utf8"))
    .filter(Boolean)
    .map((line): unknown => JSON.parse(line))
    .filter(
      (entry) =>
        isRecord(entry) &&
        getString(entry, "method") === method &&
        getString(getRecord(entry, "params"), "threadId") === threadId,
    )
    .map((entry) => getRecord(entry, "params"));
}

function toolResults(threadId: string): ToolResultEntry[] {
  return entries("tool-result", threadId).map((params) => {
    const result = getRecord(params, "result");
    const items = isRecord(result) && Array.isArray(result.contentItems) ? result.contentItems : [];
    return {
      name: getString(params, "name") ?? "",
      text: items.flatMap((item) => (isRecord(item) && typeof item.text === "string" ? [item.text] : [])).join("\n"),
    };
  });
}

function inputText(params: unknown): string {
  const input = isRecord(params) && Array.isArray(params.input) ? params.input : [];
  return input.flatMap((part) => (isRecord(part) && typeof part.text === "string" ? [part.text] : [])).join("\n");
}

async function waitFor<T>(
  label: string,
  read: () => T | null | undefined | false | Promise<T | null | undefined | false>,
  timeoutMs = 30_000,
): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = await read();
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
  busyMessageMode: () => "steer",
});

try {
  await runCauseEffect(agents.initialize());
  const recipient = await runCauseEffect(
    agents.createAgent({
      name: "Reply teammate",
      description: "Answers a request after the script releases it.",
      avatarSeed: "reply-teammate",
      avatarHue: null,
      initialMessage: "Hello.",
    }),
  );
  await waitFor("the first teammate answer", () => {
    const deliveries = agents.listQueue(recipient.id).deliveries;
    return deliveries.length === 1 && deliveries[0]?.status === "completed";
  });
  await writeFile(controlPath, JSON.stringify({ recipient: recipient.id }));
  const coordinator = await runCauseEffect(
    agents.createAgent({
      name: "Reply coordinator",
      description: "Sends a request and then keeps checking for the reply.",
      avatarSeed: "reply-coordinator",
      avatarHue: null,
      initialMessage: "ASK-AND-POLL now.",
    }),
  );
  const threadId = await waitFor("the coordinator session", () => {
    const session = store.activeProviderSession(coordinator.id)?.externalSessionId;
    return session && entries("turn/start", session).length === 1 ? session : null;
  });
  await waitFor("OpenBot to stop the polling turn", () => entries("turn/interrupt", threadId).length === 1);
  const results = toolResults(threadId);
  const sent = results.find((result) => result.name === "openbot.send_message");
  const polls = results.filter((result) => result.name === "openbot.history_read").map((result) => result.text);
  report.sendMessageNote = sent ? (getString(JSON.parse(sent.text), "note") ?? null) : null;
  report.pollResults = polls;
  report.interruptedAfterPolls = polls.length;
  assert.ok(report.sendMessageNote?.includes("end your turn"), "send_message gave no note to end the turn");
  assert.ok(polls.length >= 8 && polls.length < MAX_POLLS, `OpenBot stopped the turn after ${polls.length} polls`);
  for (const [index, text] of polls.entries()) {
    const [history = "", ...notes] = text.split("\n");
    assert.ok(isRecord(JSON.parse(history)), `poll ${index + 1} did not get the history result`);
    const noted = notes.some((note) => note.includes("Do not check again"));
    assert.equal(noted, index >= 2, `poll ${index + 1} ${noted ? "got" : "did not get"} the reply wait note`);
  }
  const firstDelivery = await waitFor("the first coordinator message to end", () => {
    const delivery = agents.listQueue(coordinator.id).deliveries[0];
    return delivery && delivery.status !== "running" && delivery.status !== "starting" ? delivery : null;
  });
  report.firstDeliveryStatus = firstDelivery.status;
  assert.equal(firstDelivery.status, "completed", "the stopped turn did not end as completed");
  await writeFile(controlPath, JSON.stringify({ recipient: recipient.id, release: true }));
  const wakeInput = await waitFor("the reply to start a coordinator turn", () => {
    const starts = entries("turn/start", threadId);
    return starts.length >= 2 ? inputText(starts[1]) : null;
  });
  report.wakeTurnInput = wakeInput;
  assert.ok(wakeInput.includes("TEAMMATE-RESULT"), "the coordinator turn after the stop has no teammate reply");
  assert.ok(
    wakeInput.includes("kept checking for a teammate reply"),
    "the coordinator turn after the stop has no stop note",
  );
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
