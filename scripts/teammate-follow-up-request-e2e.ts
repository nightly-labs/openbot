import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type AgentEvent, defaultProviderModel } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";

const OUT = resolve(import.meta.dirname, "../.openbot-build/teammate-follow-up-request-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-teammate-follow-up-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeCodex = join(root, "codex");
const fakeLog = join(root, "codex.jsonl");
const PRIMARY = defaultProviderModel("codex");
const RESULT_PROMPT = "This replies to a message you sent. Give the result to the user naturally";
const REQUEST_PROMPT = "Finish the whole request, then send a concise result to";

process.env.HOME = home;
process.env.CODEX_HOME = join(home, ".codex");
process.env.OPENBOT_CODEX_PATH = fakeCodex;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

interface FakeCall {
  tool: "send_message";
  arguments: { recipientAgentIds: string[]; text: string; expectsReply: boolean; replyToMessageId?: string };
}

interface FakeTurn {
  turnId: string;
  kind: string;
  text: string;
}

const calls = (...items: FakeCall[]) => `<<CALLS${JSON.stringify(items)}CALLS>>`;

const FAKE_CODEX = `#!/usr/bin/env node
const { appendFileSync } = require("node:fs");
if (process.argv.includes("--version")) {
  process.stdout.write("codex-cli 0.160.1\\n");
  process.exit(0);
}
const LOG = ${JSON.stringify(fakeLog)};
const PRIMARY = ${JSON.stringify(PRIMARY)};
const config = { config: { mcp_servers: {} }, layers: [{ name: { type: "user", file: "/fake/.codex/config.toml", profile: null }, version: "1", config: { mcp_servers: {} } }] };
let buffer = "";
let threads = 0;
let turns = 0;
const waiting = new Map();
process.stdout.on("error", (error) => {
  if (error.code === "EPIPE") process.exit(0);
  throw error;
});
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const finish = (turn) => {
  const { threadId, turnId } = turn;
  const item = { type: "agentMessage", id: "message-" + turnId, text: turn.reply, phase: "final_answer" };
  write({ method: "item/completed", params: { threadId, turnId, item } });
  write({ method: "turn/completed", params: { threadId, turn: { id: turnId, status: "completed" } } });
};
const callNext = (turn) => {
  const call = turn.calls.shift();
  if (!call) return setTimeout(() => finish(turn), 20);
  const id = "tool-" + turn.turnId + "-" + turn.calls.length;
  waiting.set(id, turn);
  write({
    id,
    method: "item/tool/call",
    params: { threadId: turn.threadId, turnId: turn.turnId, callId: "call-" + id, namespace: "openbot", tool: call.tool, arguments: call.arguments || {} },
  });
};
const decide = (text) => {
  const named = /<<CALLS([\\s\\S]*?)CALLS>>/.exec(text);
  if (named) return { kind: "calls", calls: JSON.parse(named[1]), reply: "Asked." };
  if (text.includes("COUNTER-QUESTION")) return { kind: "lead-counter", calls: [], reply: "Lead saw the question." };
  const reply = (answerText, expectsReply) => {
    const sender = /teammate [^(]*\\((agent-[^)]+)\\)/.exec(text);
    const message = /Message ID: (\\S+)/.exec(text);
    return { tool: "send_message", arguments: { recipientAgentIds: [sender[1]], text: answerText, replyToMessageId: message[1], expectsReply } };
  };
  if (text.includes("COUNTER-REQUEST")) return { kind: "mate-counter", calls: [reply("COUNTER-QUESTION", true)], reply: "Asked back." };
  if (text.includes("FOLLOW-UP-ANSWER")) return { kind: "lead-follow-up", calls: [], reply: "Got it." };
  if (text.includes("FIRST-ANSWER")) return { kind: "lead-first", calls: [], reply: "Noted." };
  if (text.includes("FOLLOW-UP-REQUEST")) return { kind: "mate-follow-up", calls: [reply("Status: done. FOLLOW-UP-ANSWER", false)], reply: "" };
  if (text.includes("FIRST-REQUEST")) return { kind: "mate-first", calls: [reply("Status: done. FIRST-ANSWER", false)], reply: "" };
  return { kind: "chat", calls: [], reply: "All good." };
};
const answer = (message) => {
  const params = message.params || {};
  switch (message.method) {
    case "initialize": return write({ id: message.id, result: {} });
    case "account/read": return write({ id: message.id, result: { account: { type: "chatgpt", email: "codex@example.com" } } });
    case "account/rateLimits/read": return write({ id: message.id, result: { rateLimits: { limitId: "codex", primary: null, secondary: null }, rateLimitsByLimitId: null } });
    case "model/list": return write({ id: message.id, result: { data: [{ model: PRIMARY, displayName: "Primary" }] } });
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
      const text = (params.input || []).map((item) => item.text || "").join("\\n");
      const turn = { threadId: params.threadId, turnId, ...decide(text) };
      appendFileSync(LOG, JSON.stringify({ turnId, kind: turn.kind, text }) + "\\n");
      write({ id: message.id, result: { turn: { id: turnId, status: "inProgress", items: [] } } });
      write({ method: "turn/started", params: { threadId: params.threadId, turn: { id: turnId } } });
      return callNext(turn);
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
      else if (!message.method && waiting.has(message.id)) {
        const turn = waiting.get(message.id);
        waiting.delete(message.id);
        callNext(turn);
      }
    }
    newline = buffer.indexOf("\\n");
  }
});
`;

const report: { checks: { name: string; detail: unknown }[]; passed: boolean; checkedAt?: string; error?: string } = {
  checks: [],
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

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 20_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

function fakeTurns(): FakeTurn[] {
  try {
    return readFileSync(fakeLog, "utf8")
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line));
  } catch {
    return [];
  }
}

const ended = (status: string | undefined) =>
  status === "completed" || status === "failed" || status === "interrupted" || status === "cancelled";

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
});

const events: AgentEvent[] = [];
agents.on("event", (event) => events.push(event));

const idle = (agentId: string) => agents.listQueue(agentId).deliveries.every((delivery) => ended(delivery.status));

async function createAgent(name: string) {
  const agent = await runCauseEffect(
    agents.createAgent({
      name,
      description: "Checks teammate follow-up requests.",
      avatarSeed: name.toLowerCase(),
      avatarHue: null,
      initialMessage: "Hello.",
    }),
  );
  await waitFor(`${name}'s thread`, () => store.list().find((entry) => entry.id === agent.id)?.threadId);
  await waitFor(`${name}'s first turn`, () => idle(agent.id));
  return agent;
}

function turnOf(kind: string): FakeTurn {
  const turn = fakeTurns().find((entry) => entry.kind === kind);
  assert.ok(turn, `The ${kind} turn ran.`);
  return turn;
}

try {
  await runCauseEffect(agents.initialize());
  const lead = await createAgent("Lead");
  const mate = await createAgent("Mate");

  await runCauseEffect(
    agents.sendMessage({
      agentId: lead.id,
      text: `Ask. ${calls({ tool: "send_message", arguments: { recipientAgentIds: [mate.id], text: "FIRST-REQUEST", expectsReply: true } })}`,
    }),
  );
  const first = await waitFor("the first answer at the lead", () =>
    agents
      .listQueue(lead.id)
      .deliveries.find((delivery) => delivery.text.includes("FIRST-ANSWER") && ended(delivery.status)),
  );
  await waitFor("both agents to be idle", () => idle(lead.id) && idle(mate.id));
  await runCauseEffect(agents.clearAgentContext(mate.id));

  await runCauseEffect(
    agents.sendMessage({
      agentId: lead.id,
      text: `Follow up. ${calls({
        tool: "send_message",
        arguments: {
          recipientAgentIds: [mate.id],
          text: "FOLLOW-UP-REQUEST",
          expectsReply: true,
          replyToMessageId: first.messageId,
        },
      })}`,
    }),
  );
  const relayed = await waitFor("the follow-up answer at the lead", () =>
    agents
      .listQueue(lead.id)
      .deliveries.find((delivery) => delivery.text.includes("FOLLOW-UP-ANSWER") && ended(delivery.status)),
  );
  await waitFor("both agents to be idle again", () => idle(lead.id) && idle(mate.id));
  const followUp = turnOf("mate-follow-up");
  assert.ok(followUp.text.includes(REQUEST_PROMPT), "The follow-up request asks the teammate for the work.");
  assert.ok(!followUp.text.includes(RESULT_PROMPT), "The follow-up request is not framed as a result.");
  const quietEnd = (requestText: string) => {
    const turnId = agents.listQueue(mate.id).deliveries.find((delivery) => delivery.text === requestText)?.turnId;
    assert.ok(turnId, `The ${requestText} delivery has a turn.`);
    const completed = events.find((event) => event.type === "turn-completed" && event.turnId === turnId);
    return completed?.type === "turn-completed" && completed.quiet === true;
  };
  const firstQuiet = quietEnd("FIRST-REQUEST");
  const followUpQuiet = quietEnd("FOLLOW-UP-REQUEST");
  assert.ok(firstQuiet, "A new request answered with send_message ends quiet.");
  assert.ok(followUpQuiet, "A follow-up request answered with send_message ends quiet like a new request.");
  report.checks.push({
    name: "A follow-up request to the teammate's own answer gets the request prompt, ends quiet and its result reaches the sender",
    detail: { relayedStatus: relayed.status, firstQuiet, followUpQuiet },
  });

  await runCauseEffect(
    agents.sendMessage({
      agentId: lead.id,
      text: `Ask again. ${calls({ tool: "send_message", arguments: { recipientAgentIds: [mate.id], text: "COUNTER-REQUEST", expectsReply: true } })}`,
    }),
  );
  await waitFor("the lead to read the counter question", () =>
    fakeTurns().some((turn) => turn.kind === "lead-counter"),
  );
  await waitFor("both agents to be idle at the end", () => idle(lead.id) && idle(mate.id));
  const counter = turnOf("lead-counter");
  assert.ok(counter.text.includes(RESULT_PROMPT), "A reply to the agent's own request stays a result.");
  report.checks.push({ name: "A reply that asks back to the agent's own request stays a result", detail: null });
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await runCauseEffect(agents.stop()).catch(() => {});
  report.checkedAt = new Date().toISOString();
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  for (const entry of report.checks) process.stdout.write(`PASS ${entry.name}\n`);
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
}
