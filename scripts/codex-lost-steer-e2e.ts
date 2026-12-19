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

const OUT = resolve(import.meta.dirname, "../.openbot-build/codex-lost-steer-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-lost-steer-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const logPath = join(root, "protocol.jsonl");
const controlPath = join(root, "control.json");
const fakeCodex = join(root, "codex");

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
const log = (entry) => fs.appendFileSync(process.env.OPENBOT_FAKE_CODEX_LOG, JSON.stringify(entry) + "\\n");
const control = () => JSON.parse(fs.readFileSync(process.env.OPENBOT_FAKE_CODEX_CONTROL, "utf8"));
const config = { config: { mcp_servers: {} }, layers: [{ name: { type: "user", file: "/fake/.codex/config.toml", profile: null }, version: "1", config: { mcp_servers: {} } }] };
let buffer = "";
let threads = 0;
let turns = 0;
let items = 0;
const heldTurns = new Map();
const startedThreads = new Set();
const toolCalls = new Map();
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
  const item = { type: "agentMessage", id: "message-" + turnId, text, phase: "final_answer" };
  write({ method: "item/completed", params: { threadId, turnId, item } });
  write({ method: "turn/completed", params: { threadId, turn: { id: turnId, status: "completed" } } });
};
const askTeammate = (threadId, turnId) => {
  const id = "tool-" + turnId;
  toolCalls.set(id, { threadId, turnId });
  write({ id, method: "item/tool/call", params: { threadId, turnId, callId: "call-" + turnId, namespace: "openbot", tool: "tool_call", arguments: { name: "openbot.send_message", arguments: { recipientAgentIds: [control().recipient], text: "TEAMMATE-REQUEST please check the report.", expectsReply: true } } } });
};
const finishOnRelease = (threadId, turnId) => {
  const timer = setInterval(() => {
    if (!control().release) return;
    clearInterval(timer);
    heldTurns.delete(threadId + "/" + turnId);
    finishTurn(threadId, turnId, "Teammate answered.");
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
      const threadId = message.method === "thread/start" ? "thread-" + process.pid + "-" + (++threads) : params.threadId;
      write({ id: message.id, result: { thread: { id: threadId, turns: [] } } });
      return;
    }
    case "thread/name/set": return write({ id: message.id, result: {} });
    case "thread/unsubscribe": return write({ id: message.id, result: { status: "Unsubscribed" } });
    case "thread/turns/list":
    case "thread/items/list": return write({ id: message.id, result: { data: [], nextCursor: null } });
    case "thread/read": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "turn/start": {
      const turnId = "turn-" + process.pid + "-" + (++turns);
      const threadId = params.threadId;
      write({ id: message.id, result: { turn: { id: turnId, status: "inProgress", items: [] } } });
      write({ method: "turn/started", params: { threadId, turn: { id: turnId } } });
      userItem(threadId, turnId, params.input);
      const text = textOf(params.input);
      if (text.includes("ASK-TEAMMATE")) return askTeammate(threadId, turnId);
      const first = !startedThreads.has(threadId);
      startedThreads.add(threadId);
      const mode = control().mode;
      if (mode === "teammate" ? text.includes("TEAMMATE-REQUEST") : first && mode !== "released") {
        heldTurns.set(threadId + "/" + turnId, mode);
        if (mode === "teammate") finishOnRelease(threadId, turnId);
        return;
      }
      setTimeout(() => finishTurn(threadId, turnId, "Answered: " + textOf(params.input).split("\\n").pop()), 30);
      return;
    }
    case "turn/steer": {
      const { threadId, expectedTurnId: turnId } = params;
      const mode = heldTurns.get(threadId + "/" + turnId);
      heldTurns.delete(threadId + "/" + turnId);
      if (!mode || mode === "teammate") return write({ id: message.id, error: { code: -32600, message: "no active turn to steer" } });
      if (mode === "late") {
        finishTurn(threadId, turnId, "First answer.");
        return write({ id: message.id, result: { turnId } });
      }
      if (mode === "limit") {
        write({ id: message.id, result: { turnId } });
        setTimeout(() => {
          userItem(threadId, turnId, params.input);
          const work = { type: "commandExecution", id: "command-" + turnId, command: "ls", cwd: "/", status: "completed", aggregatedOutput: "", exitCode: 0 };
          write({ method: "item/completed", params: { threadId, turnId, item: work } });
          const error = { message: "You've hit your usage limit. Try again later.", codexErrorInfo: "usageLimitExceeded" };
          write({ method: "error", params: { threadId, turnId, error, willRetry: false } });
          write({ method: "turn/completed", params: { threadId, turn: { id: turnId, status: "failed", error } } });
        }, 50);
        return;
      }
      write({ id: message.id, result: { turnId } });
      setTimeout(() => {
        if (mode === "taken") {
          userItem(threadId, turnId, params.input);
          return finishTurn(threadId, turnId, "Both answered.");
        }
        finishTurn(threadId, turnId, "First answer.");
      }, 30);
      return;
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
      log({ method: message.method ?? null, id: message.id ?? null, params: message.params ?? null });
      if (message.method && message.id !== undefined) answer(message);
      else if (!message.method && toolCalls.has(message.id)) {
        const call = toolCalls.get(message.id);
        toolCalls.delete(message.id);
        finishTurn(call.threadId, call.turnId, "Asked.");
      }
    }
    newline = buffer.indexOf("\\n");
  }
});
`;

type Mode = "lost" | "late" | "taken" | "teammate";

interface LimitReport {
  turnStarts: number;
  continuedInput: string;
  heldStatuses: { steered: string | undefined; original: string | undefined };
  passed: boolean;
}

interface CaseReport {
  mode: Mode;
  threadId: string;
  steerRequests: number;
  turnStarts: string[];
  deliveries: { id: string; status: string }[];
  steeredUserMessages: number;
  assistantTexts: string[];
  activeTurnId: string | null;
  passed: boolean;
}

const report: { cases: CaseReport[]; limit?: LimitReport; passed: boolean; error?: string } = {
  cases: [],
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

function requests(method: string, threadId: string): unknown[] {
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

function inputText(params: unknown): string {
  const input = isRecord(params) && Array.isArray(params.input) ? params.input : [];
  return input.flatMap((part) => (isRecord(part) && typeof part.text === "string" ? [part.text] : [])).join("\n");
}

function lastInputText(params: unknown): string {
  const input = isRecord(params) && Array.isArray(params.input) ? params.input : [];
  return (
    input
      .flatMap((part) => (isRecord(part) && typeof part.text === "string" ? [part.text] : []))
      .join("\n")
      .split("\n")
      .slice(-1)[0] ?? ""
  );
}

async function waitFor<T>(
  label: string,
  read: () => T | null | undefined | false | Promise<T | null | undefined | false>,
  timeoutMs = 20_000,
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
  for (const mode of ["lost", "late", "taken"] as const) {
    await writeFile(controlPath, JSON.stringify({ mode }));
    const agent = await runCauseEffect(
      agents.createAgent({
        name: `Steer ${mode}`,
        description: "Checks a Codex steer that the turn did not read.",
        avatarSeed: `steer-${mode}`,
        avatarHue: null,
        initialMessage: "First message.",
      }),
    );
    const threadId = await waitFor("the held turn", () => {
      const session = store.activeProviderSession(agent.id)?.externalSessionId;
      return session && requests("turn/start", session).length === 1 ? session : null;
    });
    await waitFor(
      "the running turn",
      async () => (await runCauseEffect(agents.readConversation(agent.id))).activeTurnId,
    );
    const steerText = `Steered message ${mode}.`;
    const receipt = await runCauseEffect(agents.sendMessage({ agentId: agent.id, text: steerText }));
    const steerId = receipt.deliveries[0]?.id;
    assert(steerId, `${mode}: the message has no delivery`);
    await waitFor(`${mode}: all messages to end`, () => {
      const deliveries = agents.listQueue(agent.id).deliveries;
      return deliveries.length === 2 && deliveries.every((delivery) => delivery.status === "completed");
    });
    const snapshot = await waitFor(`${mode}: the idle conversation`, async () => {
      const current = await runCauseEffect(agents.readConversation(agent.id));
      return current.activeTurnId === null ? current : null;
    });
    const result: CaseReport = {
      mode,
      threadId,
      steerRequests: requests("turn/steer", threadId).length,
      turnStarts: requests("turn/start", threadId).map(lastInputText),
      deliveries: agents.listQueue(agent.id).deliveries.map(({ id, status }) => ({ id, status })),
      steeredUserMessages: snapshot.messages.filter(
        (message) => message.author === "user" && message.text.includes(steerText),
      ).length,
      assistantTexts: snapshot.messages.filter((message) => message.author !== "user").map((message) => message.text),
      activeTurnId: snapshot.activeTurnId,
      passed: false,
    };
    report.cases.push(result);
    assert.equal(result.steerRequests, 1, `${mode}: OpenBot did not steer the message one time`);
    assert.equal(result.steeredUserMessages, 1, `${mode}: the message shows ${result.steeredUserMessages} times`);
    assert.equal(result.activeTurnId, null, `${mode}: a turn stays active`);
    if (mode === "taken") {
      assert.equal(result.turnStarts.length, 1, `${mode}: OpenBot sent the read message again`);
      assert.ok(result.assistantTexts.includes("Both answered."), `${mode}: no answer`);
    } else {
      assert.equal(result.turnStarts.length, 2, `${mode}: no follow-up turn for the unread message`);
      assert.ok(result.turnStarts[1]?.includes(steerText), `${mode}: the follow-up turn has another message`);
      assert.ok(result.assistantTexts.includes(`Answered: ${steerText}`), `${mode}: the message got no answer`);
    }
    result.passed = true;
  }
  await writeFile(controlPath, JSON.stringify({ mode: "limit" }));
  const limited = await runCauseEffect(
    agents.createAgent({
      name: "Steer limit",
      description: "Checks a read steer after a usage limit stops the turn.",
      avatarSeed: "steer-limit",
      avatarHue: null,
      initialMessage: "Long task before the limit.",
    }),
  );
  const limitThreadId = await waitFor("limit: the held turn", () => {
    const session = store.activeProviderSession(limited.id)?.externalSessionId;
    return session && requests("turn/start", session).length === 1 ? session : null;
  });
  await waitFor(
    "limit: the running turn",
    async () => (await runCauseEffect(agents.readConversation(limited.id))).activeTurnId,
  );
  const limitSteerText = "Steered message before the limit.";
  const limitReceipt = await runCauseEffect(agents.sendMessage({ agentId: limited.id, text: limitSteerText }));
  const limitSteerId = limitReceipt.deliveries[0]?.id;
  assert(limitSteerId, "limit: the message has no delivery");
  await waitFor("limit: the usage limit to hold the agent", () =>
    agents.getRuntimeSnapshot().usageLimits?.some((limit) => limit.agentId === limited.id),
  );
  const held = agents.listQueue(limited.id).deliveries;
  const heldStatuses = {
    steered: held.find((delivery) => delivery.id === limitSteerId)?.status,
    original: held.find((delivery) => delivery.id !== limitSteerId)?.status,
  };
  await writeFile(controlPath, JSON.stringify({ mode: "released" }));
  await runCauseEffect(agents.changeProviderCredential("codex", () => Effect.void));
  await waitFor("limit: all messages to end", () =>
    agents.listQueue(limited.id).deliveries.every((delivery) => delivery.status === "completed"),
  );
  await waitFor(
    "limit: the idle conversation",
    async () => (await runCauseEffect(agents.readConversation(limited.id))).activeTurnId === null,
  );
  const limitThread = store.activeProviderSession(limited.id)?.externalSessionId ?? limitThreadId;
  const limitStarts = [...new Set([limitThreadId, limitThread])].flatMap((thread) => requests("turn/start", thread));
  const limitCase: LimitReport = {
    turnStarts: limitStarts.length,
    continuedInput: inputText(limitStarts[1]),
    heldStatuses,
    passed: false,
  };
  report.limit = limitCase;
  assert.equal(heldStatuses.steered, "completed", "limit: the read message waits to be sent again");
  assert.equal(heldStatuses.original, "queued", "limit: the original request does not wait to continue");
  assert.equal(limitCase.turnStarts, 2, "limit: the read message started its own turn after the continued turn");
  assert.ok(
    limitCase.continuedInput.includes("--- messages that arrived during the interrupted task ---"),
    "limit: the continued turn does not show the message that arrived during the task",
  );
  assert.equal(
    limitCase.continuedInput.split(limitSteerText).length - 1,
    1,
    "limit: the continued turn does not hold the read message exactly one time",
  );
  limitCase.passed = true;
  await writeFile(controlPath, JSON.stringify({ mode: "teammate" }));
  const recipient = await runCauseEffect(
    agents.createAgent({
      name: "Steer teammate",
      description: "Checks a user message sent during a teammate's request.",
      avatarSeed: "steer-teammate",
      avatarHue: null,
      initialMessage: "Hello.",
    }),
  );
  await waitFor("the first answer", () => {
    const deliveries = agents.listQueue(recipient.id).deliveries;
    return deliveries.length === 1 && deliveries[0]?.status === "completed";
  });
  await writeFile(controlPath, JSON.stringify({ mode: "teammate", recipient: recipient.id }));
  await runCauseEffect(
    agents.createAgent({
      name: "Teammate asker",
      description: "Sends a request to the other agent.",
      avatarSeed: "teammate-asker",
      avatarHue: null,
      initialMessage: "ASK-TEAMMATE now.",
    }),
  );
  const teammateThreadId = await waitFor("the teammate request turn", () => {
    const session = store.activeProviderSession(recipient.id)?.externalSessionId;
    return session && requests("turn/start", session).length === 2 ? session : null;
  });
  await waitFor(
    "the running teammate request",
    async () => (await runCauseEffect(agents.readConversation(recipient.id))).activeTurnId,
  );
  const userText = "Message during a teammate request.";
  const receipt = await runCauseEffect(agents.sendMessage({ agentId: recipient.id, text: userText }));
  const userDeliveryId = receipt.deliveries[0]?.id;
  assert(userDeliveryId, "teammate: the message has no delivery");
  await waitFor("teammate: the message to wait in the queue", () =>
    agents
      .listQueue(recipient.id)
      .deliveries.some(
        (delivery) =>
          delivery.id === userDeliveryId && delivery.status === "queued" && delivery.steerFallback === "steer-failed",
      ),
  );
  await writeFile(controlPath, JSON.stringify({ mode: "teammate", recipient: recipient.id, release: true }));
  await waitFor("teammate: all messages to end", () => {
    const deliveries = agents.listQueue(recipient.id).deliveries;
    return deliveries.length === 3 && deliveries.every((delivery) => delivery.status === "completed");
  });
  const teammateSnapshot = await waitFor("teammate: the idle conversation", async () => {
    const current = await runCauseEffect(agents.readConversation(recipient.id));
    return current.activeTurnId === null ? current : null;
  });
  const teammateCase: CaseReport = {
    mode: "teammate",
    threadId: teammateThreadId,
    steerRequests: requests("turn/steer", teammateThreadId).length,
    turnStarts: requests("turn/start", teammateThreadId).map(lastInputText),
    deliveries: agents.listQueue(recipient.id).deliveries.map(({ id, status }) => ({ id, status })),
    steeredUserMessages: teammateSnapshot.messages.filter(
      (message) => message.author === "user" && message.text.includes(userText),
    ).length,
    assistantTexts: teammateSnapshot.messages
      .filter((message) => message.author !== "user")
      .map((message) => message.text),
    activeTurnId: teammateSnapshot.activeTurnId,
    passed: false,
  };
  report.cases.push(teammateCase);
  assert.equal(teammateCase.steerRequests, 0, "teammate: OpenBot steered the message into the teammate request");
  assert.equal(teammateCase.turnStarts.length, 3, "teammate: the message did not get its own turn");
  assert.ok(teammateCase.turnStarts[2]?.includes(userText), "teammate: the own turn has another message");
  assert.ok(teammateCase.assistantTexts.includes(`Answered: ${userText}`), "teammate: the message got no answer");
  teammateCase.passed = true;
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
