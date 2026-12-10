import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { z } from "zod";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { completeLines } from "./complete-lines";

const OUT = resolve(import.meta.dirname, "../.openbot-build/agent-message-repeat-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-message-repeat-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeCodex = join(root, "codex");
const fakeLog = join(root, "codex.jsonl");
const planFile = join(root, "plan.json");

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
const { appendFileSync, readFileSync } = require("node:fs");
if (process.argv.includes("--version")) {
  process.stdout.write("codex-cli 0.160.1\\n");
  process.exit(0);
}
const LOG = ${JSON.stringify(fakeLog)};
const PLAN = ${JSON.stringify(planFile)};
const config = { config: { mcp_servers: {} }, layers: [{ name: { type: "user", file: "/fake/.codex/config.toml", profile: null }, version: "1", config: { mcp_servers: {} } }] };
let buffer = "";
let threads = 0;
let turns = 0;
const waiting = new Map();
const runs = new Map();
process.stdout.on("error", (error) => {
  if (error.code === "EPIPE") process.exit(0);
  throw error;
});
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const finish = (threadId, turnId) => {
  const item = { type: "agentMessage", id: "message-" + turnId, text: "Done.", phase: "final_answer" };
  write({ method: "item/completed", params: { threadId, turnId, item } });
  write({ method: "turn/completed", params: { threadId, turn: { id: turnId, status: "completed" } } });
};
const sendBatch = (run) => {
  const batch = run.batches[run.batch];
  if (!batch) return finish(run.threadId, run.turnId);
  if (batch === "steer") {
    if (!run.steered) return (run.waitingSteer = true);
    run.steered = false;
    run.batch += 1;
    return sendBatch(run);
  }
  run.open = batch.length;
  batch.forEach((call, index) => {
    const suffix = run.turnId + "-" + run.batch + "-" + index;
    waiting.set("tool-" + suffix, { run, batch: run.batch, index });
    write({
      id: "tool-" + suffix,
      method: "item/tool/call",
      params: {
        threadId: run.threadId,
        turnId: run.turnId,
        callId: "call-" + suffix,
        namespace: "openbot",
        tool: "tool_call",
        arguments: { name: "openbot." + call.tool, arguments: call.args },
      },
    });
  });
};
const answer = (message) => {
  const params = message.params || {};
  switch (message.method) {
    case "initialize": return write({ id: message.id, result: {} });
    case "account/read": return write({ id: message.id, result: { account: { type: "chatgpt", email: "codex@example.com" } } });
    case "account/rateLimits/read": return write({ id: message.id, result: { rateLimits: { limitId: "codex", primary: null, secondary: null }, rateLimitsByLimitId: null } });
    case "model/list": return write({ id: message.id, result: { data: [{ model: "gpt-6-luna", displayName: "GPT-6 Luna" }] } });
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
      write({ id: message.id, result: { turn: { id: turnId, status: "inProgress", items: [] } } });
      write({ method: "turn/started", params: { threadId: params.threadId, turn: { id: turnId } } });
      const step = [...text.matchAll(/STEP:([a-z0-9-]+)/g)].at(-1)?.[1];
      const batches = step ? JSON.parse(readFileSync(PLAN, "utf8"))[step] : undefined;
      if (!batches) return setTimeout(() => finish(params.threadId, turnId), 20);
      const run = { step, threadId: params.threadId, turnId, batches, batch: 0, open: 0 };
      runs.set(turnId, run);
      return sendBatch(run);
    }
    case "turn/steer": {
      const run = runs.get(params.expectedTurnId);
      if (!run) return write({ id: message.id, error: { code: -32600, message: "no active turn to steer" } });
      write({ id: message.id, result: { turnId: run.turnId } });
      run.steered = true;
      if (run.waitingSteer) {
        run.waitingSteer = false;
        sendBatch(run);
      }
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
      if (message.method && message.id !== undefined) answer(message);
      else if (!message.method && waiting.has(message.id)) {
        const { run, batch, index } = waiting.get(message.id);
        waiting.delete(message.id);
        appendFileSync(LOG, JSON.stringify({ step: run.step, batch, index, result: message.result ?? null, error: message.error ?? null }) + "\\n");
        run.open -= 1;
        if (run.open === 0) {
          run.batch += 1;
          sendBatch(run);
        }
      }
    }
    newline = buffer.indexOf("\\n");
  }
});
`;

interface ToolLog {
  step: string;
  batch: number;
  index: number;
  result: { success: boolean; contentItems: { type: string; text: string }[] } | null;
  error: unknown;
}

const sentReceipt = z.object({ messageId: z.string() });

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

function toolLogs(): ToolLog[] {
  let text = "";
  try {
    text = readFileSync(fakeLog, "utf8");
  } catch {
    return [];
  }
  return completeLines(text)
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

const report: {
  calls: { step: string; batch: number; index: number; success: boolean; messageId: string | null }[];
  checks: { name: string; passed: boolean }[];
  passed: boolean;
  error?: string;
} = { calls: [], checks: [], passed: false };

function pass(name: string, condition: boolean, detail?: string) {
  report.checks.push({ name, passed: condition });
  assert.ok(condition, detail ? `${name}: ${detail}` : name);
}

async function stepResults(step: string, count: number) {
  const entries = await waitFor(`${count} ${step} tool results`, () => {
    const found = toolLogs().filter((item) => item.step === step);
    return found.length >= count ? found : null;
  });
  const results = entries.map((entry) => {
    const text = entry.result?.contentItems.map((item) => item.text).join("\n") ?? "";
    const parsed = sentReceipt.safeParse(text ? JSON.parse(text) : null);
    return {
      step,
      batch: entry.batch,
      index: entry.index,
      success: entry.result?.success === true,
      messageId: parsed.success ? parsed.data.messageId : null,
    };
  });
  report.calls.push(...results);
  return results;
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
  timezone: () => "UTC",
  approvalAutomation: {
    autoApproves: () => true,
    set: () => Effect.succeed({ defaultAutoApprove: true, autoApproveOverrides: {} }),
  },
});

function idle(agentId: string) {
  return waitFor("the agent to finish", () =>
    agents
      .listQueue(agentId)
      .deliveries.every((delivery) => !["queued", "starting", "running"].includes(delivery.status)),
  );
}

async function create(name: string) {
  const agent = await runCauseEffect(
    agents.createAgent({
      name,
      description: `${name} helps with tests.`,
      avatarSeed: name.toLowerCase(),
      avatarHue: null,
      initialMessage: "Hello.",
    }),
  );
  await idle(agent.id);
  return agent;
}

const agentDeliveries = (agentId: string) =>
  agents.listQueue(agentId).deliveries.filter((delivery) => delivery.sender.kind === "agent");

try {
  await runCauseEffect(agents.initialize());
  const lead = await create("Lead");
  const helper = await create("Helper");
  const status = { tool: "send_message", args: { recipientAgentIds: [helper.id], text: "Status: ready." } };
  const proceed = { tool: "send_message", args: { recipientAgentIds: [helper.id], text: "Continue." } };
  const changed = { tool: "send_message", args: { recipientAgentIds: [helper.id], text: "Status: changed." } };

  writeFileSync(
    planFile,
    JSON.stringify({
      burst: [[status, status, status, status, status], [status], [changed]],
      again: [[status]],
      steered: [[proceed], "steer", [proceed]],
    }),
  );

  await runCauseEffect(agents.sendMessage({ agentId: lead.id, text: "STEP:burst" }));
  const burst = await stepResults("burst", 7);
  await idle(lead.id);
  await idle(helper.id);
  const firstId = burst.find((call) => call.batch === 0)?.messageId ?? null;
  pass(
    "Every repeated send_message call in the turn succeeds",
    burst.every((call) => call.success),
  );
  pass(
    "Parallel identical send_message calls in one turn get one message",
    firstId !== null && burst.filter((call) => call.batch === 0).every((call) => call.messageId === firstId),
    JSON.stringify(burst),
  );
  pass(
    "A later identical send_message call in the same turn gets the first message again",
    burst.find((call) => call.batch === 1)?.messageId === firstId,
    JSON.stringify(burst),
  );
  const changedId = burst.find((call) => call.batch === 2)?.messageId ?? null;
  pass("A send_message call with new text sends a new message", changedId !== null && changedId !== firstId);
  pass(
    "The recipient gets each different message once",
    agentDeliveries(helper.id).length === 2,
    JSON.stringify(agentDeliveries(helper.id).map((delivery) => delivery.text)),
  );

  await runCauseEffect(agents.sendMessage({ agentId: lead.id, text: "STEP:again" }));
  const [again] = await stepResults("again", 1);
  await idle(lead.id);
  await idle(helper.id);
  pass(
    "The same send_message call in a new turn sends again",
    again?.success === true && again.messageId !== null && again.messageId !== firstId,
    JSON.stringify(again),
  );
  pass("The recipient gets the message from the new turn", agentDeliveries(helper.id).length === 3);

  await runCauseEffect(agents.sendMessage({ agentId: lead.id, text: "STEP:steered" }));
  await stepResults("steered", 1);
  await runCauseEffect(agents.sendMessage({ agentId: lead.id, text: "Helper answered. Ask once more." }));
  const steered = await stepResults("steered", 2);
  await idle(lead.id);
  await idle(helper.id);
  pass(
    "The same send_message call after a new message joins the turn sends a new message",
    steered.every((call) => call.success) &&
      steered[0]?.messageId !== null &&
      steered[1]?.messageId !== null &&
      steered[0]?.messageId !== steered[1]?.messageId,
    JSON.stringify(steered),
  );
  pass("The recipient gets both messages around the new message", agentDeliveries(helper.id).length === 5);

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
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
}
