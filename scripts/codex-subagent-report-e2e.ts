import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { isRecord } from "../src/backend/protocol";

const OUT = resolve(import.meta.dirname, "../.openbot-build/codex-subagent-report-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-codex-subagent-report-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeCodex = join(root, "codex");
const turnLog = join(root, "turns.json");

process.env.HOME = home;
process.env.CODEX_HOME = join(home, ".codex");
process.env.OPENBOT_CODEX_PATH = fakeCodex;
process.env.FAKE_CODEX_TURN_LOG = turnLog;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

const FAKE_CODEX = `#!/usr/bin/env node
const { readFileSync, writeFileSync } = require("node:fs");
if (process.argv.includes("--version")) {
  process.stdout.write("codex-cli 0.172.0\\n");
  process.exit(0);
}
const config = { config: { mcp_servers: {} }, layers: [] };
let buffer = "";
const readInputs = () => {
  try {
    return JSON.parse(readFileSync(process.env.FAKE_CODEX_TURN_LOG, "utf8"));
  } catch {
    return [];
  }
};
const inputs = readInputs();
process.stdout.on("error", (error) => {
  if (error.code === "EPIPE") process.exit(0);
  throw error;
});
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const step = (ms) => new Promise((done) => setTimeout(done, ms));
const activity = (threadId, turnId, child, kind) => {
  const item = { type: "subAgentActivity", id: "activity-" + child + "-" + kind, kind, agentThreadId: child, agentPath: "/root/" + child };
  write({ method: "item/started", params: { threadId, turnId, item } });
  write({ method: "item/completed", params: { threadId, turnId, item } });
};
const startChild = (threadId, turnId, child) => {
  activity(threadId, turnId, child, "started");
  write({ method: "turn/started", params: { threadId: child, turn: { id: child + "-turn", status: "inProgress" } } });
};
const endChild = (threadId, turnId, child, answer, status) => {
  write({ method: "item/completed", params: { threadId: child, turnId: child + "-turn", item: { type: "agentMessage", id: child + "-answer", text: answer } } });
  write({ method: "item/started", params: { threadId, turnId, item: { type: "subAgentActivity", id: "activity-" + child + "-completed", kind: "completed", agentThreadId: child, agentPath: "/root/" + child } } });
  write({ method: "turn/completed", params: { threadId: child, turn: { id: child + "-turn", status } } });
  write({ method: "item/completed", params: { threadId, turnId, item: { type: "subAgentActivity", id: "activity-" + child + "-completed", kind: "completed", agentThreadId: child, agentPath: "/root/" + child } } });
};
const finish = (threadId, turnId, text) => {
  write({ method: "item/completed", params: { threadId, turnId, item: { type: "agentMessage", id: "answer-" + turnId, text, phase: "final_answer" } } });
  write({ method: "turn/completed", params: { threadId, turn: { id: turnId, status: "completed" } } });
};
async function runTurn(threadId, turnId, input) {
  const seen = (marker) => input.includes(marker);
  const facts = { a: seen("RESULT_A"), b: seen("RESULT_B"), c: seen("RESULT_C"), d: seen("RESULT_D"), e: seen("RESULT_E"), framed: seen("Subagent report from OpenBot") };
  if (seen("Run two subagents.")) {
    startChild(threadId, turnId, "child-a");
    startChild(threadId, turnId, "child-b");
    await step(20);
    finish(threadId, turnId, "Two subagents run.");
    await step(150);
    endChild(threadId, turnId, "child-a", "RESULT_A from the first subagent.", "completed");
    await step(300);
    endChild(threadId, turnId, "child-b", "RESULT_B from the second subagent.", "completed");
    return;
  }
  if (seen("STOP_CASE")) {
    startChild(threadId, turnId, "child-c");
    await step(20);
    finish(threadId, turnId, "One subagent runs.");
    await step(150);
    endChild(threadId, turnId, "child-c", "RESULT_C from the stopped subagent.", "interrupted");
    writeFileSync(process.env.FAKE_CODEX_TURN_LOG + ".stopped", "1");
    return;
  }
  if (seen("LOST_CASE")) {
    startChild(threadId, turnId, "child-d");
    startChild(threadId, turnId, "child-e");
    await step(20);
    finish(threadId, turnId, "Two subagents run.");
    await step(150);
    endChild(threadId, turnId, "child-d", "RESULT_D from the subagent that finished.", "completed");
    await step(150);
    writeFileSync(process.env.FAKE_CODEX_TURN_LOG + ".lost", "1");
    process.exit(1);
  }
  finish(threadId, turnId, "Facts: " + JSON.stringify(facts));
}
const answer = (message) => {
  const params = message.params || {};
  switch (message.method) {
    case "initialize": return write({ id: message.id, result: {} });
    case "account/read": return write({ id: message.id, result: { account: { type: "chatgpt", email: "codex@example.com" } } });
    case "account/rateLimits/read": return write({ id: message.id, result: { rateLimits: { limitId: "codex", primary: null, secondary: null }, rateLimitsByLimitId: null } });
    case "model/list": return write({ id: message.id, result: { data: [{ model: "gpt-6.2-astra", displayName: "GPT-6.2 Astra" }] } });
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
      const input = JSON.stringify(params.input || []);
      inputs.push(input);
      writeFileSync(process.env.FAKE_CODEX_TURN_LOG, JSON.stringify(inputs));
      const turnId = "turn-" + process.pid + "-" + inputs.length;
      write({ id: message.id, result: { turn: { id: turnId, status: "inProgress", items: [] } } });
      write({ method: "turn/started", params: { threadId: params.threadId, turn: { id: turnId } } });
      void runTurn(params.threadId, turnId, input);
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
      if (message.method && message.id !== undefined) answer(message);
    }
    newline = buffer.indexOf("\\n");
  }
});
setInterval(() => {}, 1000);
`;

interface Facts {
  a: boolean;
  b: boolean;
  c: boolean;
  d: boolean;
  e: boolean;
  framed: boolean;
}

interface Report {
  passed: boolean;
  turns?: number;
  reportTurn?: Facts | null;
  afterStopTurn?: Facts | null;
  afterProcessLossTurn?: Facts | null;
  turnsAfterProcessLoss?: number;
  reportMarkers?: number;
  plainReportMessages?: number;
  error?: string;
}

const report: Report = { passed: false };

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

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 20_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

const turnInputs = (): string[] => {
  try {
    return JSON.parse(readFileSync(turnLog, "utf8"));
  } catch {
    return [];
  }
};

await writeFile(fakeCodex, FAKE_CODEX, { mode: 0o755 });
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const agents = new AgentService({
  store,
  mailbox,
  browser,
  requestTimeoutMs: 5_000,
  preferredProvider: "codex",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "codex"),
});

try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Codex subagent reports",
      description: "Checks the report of Codex subagents that end after the turn.",
      avatarSeed: "codex-subagent-report",
      avatarHue: null,
      initialMessage: "Run two subagents.",
    }),
  );
  const idle = () =>
    !agents
      .listQueue(agent.id)
      .deliveries.some((delivery) => ["queued", "starting", "running"].includes(delivery.status));
  const factsOf = (text: string | undefined): Facts | undefined => {
    if (!text?.startsWith("Facts: ")) return undefined;
    const facts = JSON.parse(text.slice("Facts: ".length));
    if (!isRecord(facts)) return undefined;
    return {
      a: facts.a === true,
      b: facts.b === true,
      c: facts.c === true,
      d: facts.d === true,
      e: facts.e === true,
      framed: facts.framed === true,
    };
  };
  const answers = async () =>
    (await runCauseEffect(agents.readConversation(agent.id))).messages.flatMap((message) => {
      const facts = factsOf(message.text);
      return facts ? [facts] : [];
    });

  await waitFor("the report turn", () => turnInputs().length >= 2);
  await waitFor("the report turn to end", idle);
  report.reportTurn = (await answers())[0] ?? null;

  await runCauseEffect(agents.sendMessage({ agentId: agent.id, text: "STOP_CASE" }));
  await waitFor("the stopped subagent", () => {
    try {
      return readFileSync(`${turnLog}.stopped`, "utf8") === "1";
    } catch {
      return false;
    }
  });
  await runCauseEffect(agents.sendMessage({ agentId: agent.id, text: "AFTER" }));
  await waitFor("the turn after the stop", () => turnInputs().some((input) => input.includes("AFTER")));
  await waitFor("the answer after the stop", () => idle() && turnInputs().length >= 4);
  const all = await answers();
  report.afterStopTurn = all.at(-1) ?? null;
  report.turns = turnInputs().length;
  await runCauseEffect(agents.sendMessage({ agentId: agent.id, text: "LOST_CASE" }));
  await waitFor("the lost Codex process", () => {
    try {
      return readFileSync(`${turnLog}.lost`, "utf8") === "1";
    } catch {
      return false;
    }
  });
  await waitFor("the report after the process loss", () => turnInputs().some((input) => input.includes("RESULT_D")));
  await waitFor("the report turn after the process loss to end", () => idle() && turnInputs().length >= 6);
  const afterLoss = await answers();
  report.afterProcessLossTurn = afterLoss.at(-1) ?? null;
  report.turnsAfterProcessLoss = turnInputs().length;
  const snapshot = await runCauseEffect(agents.readConversation(agent.id));
  const withReport = snapshot.messages.filter((message) => message.text.includes("Subagent completed:"));
  const isMarker = (message: (typeof withReport)[number]) =>
    message.exchange?.direction === "incoming" && message.exchange.senderAgentId === agent.id;
  report.reportMarkers = withReport.filter(isMarker).length;
  report.plainReportMessages = withReport.filter((message) => !isMarker(message)).length;
  report.passed =
    report.turns === 4 &&
    JSON.stringify(report.reportTurn) ===
      JSON.stringify({ a: true, b: true, c: false, d: false, e: false, framed: true }) &&
    JSON.stringify(report.afterStopTurn) ===
      JSON.stringify({ a: false, b: false, c: false, d: false, e: false, framed: false }) &&
    all.length === 2 &&
    report.turnsAfterProcessLoss === 6 &&
    JSON.stringify(report.afterProcessLossTurn) ===
      JSON.stringify({ a: false, b: false, c: false, d: true, e: false, framed: true }) &&
    afterLoss.length === 3 &&
    report.reportMarkers === 2 &&
    report.plainReportMessages === 0;
  if (!report.passed)
    report.error =
      "Expected one report turn with both answers after the first turn, no report for the stopped subagent, four turns in all, each report only as an incoming message marker in the chat, and a report with the finished answer after the Codex process is lost.";
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (!report.passed) process.exitCode = 1;
}
