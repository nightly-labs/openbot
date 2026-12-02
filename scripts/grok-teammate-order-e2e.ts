import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { z } from "zod";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { installFakeAgent, readJsonl } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/grok-steer-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-grok-teammate-order-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeCodex = join(root, "codex");
const fakeGrok = join(root, "grok");
const codexLog = join(root, "codex.jsonl");
const grokLog = join(root, "grok.jsonl");
const planFile = join(root, "plan.json");
const askFlag = join(root, "ask-approval");
const FIRST_ORDER = "ORDER-0 LONG-WORK clean the old client data.";
const ORDER = "ORDER-1 send the WhatsApp follow-up to the client.";

process.env.HOME = home;
process.env.CODEX_HOME = join(home, ".codex");
process.env.OPENBOT_CODEX_PATH = fakeCodex;
process.env.OPENBOT_GROK_PATH = fakeGrok;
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
const LOG = ${JSON.stringify(codexLog)};
const PLAN = ${JSON.stringify(planFile)};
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
const finish = (threadId, turnId) => {
  const item = { type: "agentMessage", id: "message-" + turnId, text: "Done.", phase: "final_answer" };
  write({ method: "item/completed", params: { threadId, turnId, item } });
  write({ method: "turn/completed", params: { threadId, turn: { id: turnId, status: "completed" } } });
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
      const call = step ? JSON.parse(readFileSync(PLAN, "utf8"))[step] : undefined;
      if (!call) return setTimeout(() => finish(params.threadId, turnId), 20);
      const id = "tool-" + turnId;
      waiting.set(id, { threadId: params.threadId, turnId, step });
      return write({
        id,
        method: "item/tool/call",
        params: {
          threadId: params.threadId,
          turnId,
          callId: "call-" + turnId,
          namespace: "openbot",
          tool: "tool_call",
          arguments: { name: "openbot." + call.tool, arguments: call.args },
        },
      });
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
        appendFileSync(LOG, JSON.stringify({ step: turn.step, result: message.result ?? null, error: message.error ?? null }) + "\\n");
        finish(turn.threadId, turn.turnId);
      }
    }
    newline = buffer.indexOf("\\n");
  }
});
`;

const sentReceipt = z.object({
  deliveries: z.array(z.object({ outcome: z.string().optional(), queuedBecause: z.string().optional() })),
});

interface CodexToolLog {
  step: string;
  result: { success: boolean; contentItems: { type: string; text: string }[] } | null;
  error: unknown;
}

interface GrokLog {
  event: string;
  order?: string | null;
  longWork?: boolean;
  allowed?: boolean;
}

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

async function waitFor<T>(label: string, read: () => Promise<T | null | undefined | false>, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = await read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

const report: {
  passed: boolean;
  sendOutcome?: string | null;
  queuedBecause?: string | null;
  interjections?: number;
  grokRanOrderAsOwnPrompt?: number;
  grokFallbackRuns?: number;
  approvalDeclined?: boolean;
  messagesToRequester?: string[];
  error?: string;
} = { passed: false };

await writeFile(fakeCodex, FAKE_CODEX, { mode: 0o755 });
await installFakeAgent(fakeGrok, "grok-declined-approval", { FAKE_LOG: grokLog, FAKE_ASK_FLAG: askFlag });
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const asksFirst = new Set<string>();
const agents = new AgentService({
  store,
  mailbox,
  browser,
  requestTimeoutMs: 10_000,
  preferredProvider: "codex",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "codex" && provider !== "grok"),
  busyMessageMode: () => "steer",
  timezone: () => "UTC",
  approvalAutomation: {
    autoApproves: (agentId) => !asksFirst.has(agentId),
    set: () => Effect.succeed({ defaultAutoApprove: true, autoApproveOverrides: {} }),
  },
});

const approvals: { requestId: string | number; agentId: string }[] = [];
agents.on("event", (event) => {
  if (event.type === "approval")
    approvals.push({ requestId: event.approval.requestId, agentId: event.approval.agentId });
});

const busy = (agentId: string) =>
  agents.listQueue(agentId).deliveries.some((delivery) => ["queued", "starting", "running"].includes(delivery.status));
const grokEntries = () => readJsonl<GrokLog>(grokLog);
const fromGrok = (requesterId: string, grokId: string) =>
  mailbox
    .listQueue(requesterId)
    .deliveries.filter((delivery) => delivery.sender.kind === "agent" && delivery.sender.agentId === grokId)
    .map((delivery) => delivery.text);

try {
  await runCauseEffect(agents.initialize());
  const grok = await runCauseEffect(
    agents.createAgent({
      name: "Relances",
      description: "Sends follow-up messages to clients.",
      avatarSeed: "relances",
      avatarHue: null,
      initialMessage: "Hello.",
      provider: "grok",
      model: "grok-fake",
    }),
  );
  await waitFor("the Grok agent's first turn", async () => !busy(grok.id));
  const requester = await runCauseEffect(
    agents.createAgent({
      name: "Collaborateur",
      description: "Gives orders to the follow-up agent.",
      avatarSeed: "collaborateur",
      avatarHue: null,
      initialMessage: "Hello.",
      provider: "codex",
      model: "gpt-6-luna",
    }),
  );
  await waitFor("the requester's first turn", async () => !busy(requester.id));

  asksFirst.add(grok.id);
  writeFileSync(
    planFile,
    JSON.stringify({
      first: { tool: "send_message", args: { recipientAgentIds: [grok.id], text: FIRST_ORDER } },
      order: { tool: "send_message", args: { recipientAgentIds: [grok.id], text: ORDER } },
    }),
  );
  await runCauseEffect(agents.sendMessage({ agentId: requester.id, text: "STEP:first" }));
  await waitFor("the long Grok turn for the first order", async () =>
    (await grokEntries()).some((entry) => entry.event === "prompt" && entry.longWork === true),
  );
  await waitFor("the requester's turn to end", async () => !busy(requester.id));

  await runCauseEffect(agents.sendMessage({ agentId: requester.id, text: "STEP:order" }));
  const sent = await waitFor("the send_message result", async () =>
    (await readJsonl<CodexToolLog>(codexLog)).find((entry) => entry.step === "order"),
  );
  const sentText = sent.result?.contentItems.map((item) => item.text).join("") ?? "";
  const sentDelivery = sentReceipt.parse(JSON.parse(sentText)).deliveries[0];
  const outcome = sentDelivery?.outcome ?? null;
  report.sendOutcome = outcome;
  report.queuedBecause = sentDelivery?.queuedBecause ?? null;

  writeFileSync(askFlag, "");
  await waitFor("the Grok approval request", async () =>
    (await grokEntries()).some((entry) => entry.event === "permission"),
  );
  const approval = await waitFor("the approval card", async () => approvals.find((item) => item.agentId === grok.id));

  await runCauseEffect(agents.respondToApproval({ requestId: approval.requestId, decision: "decline" }));
  const answers = await waitFor("a message from the Grok agent to the requester", async () => {
    const texts = fromGrok(requester.id, grok.id);
    return texts.length > 0 && !busy(grok.id) ? texts : null;
  });
  const logged = await grokEntries();
  report.messagesToRequester = answers;
  report.approvalDeclined = logged.some((entry) => entry.event === "permission-answer" && entry.allowed === false);
  report.interjections = logged.filter((entry) => entry.event === "interject").length;
  report.grokFallbackRuns = logged.filter((entry) => entry.event === "fallback").length;
  report.grokRanOrderAsOwnPrompt = logged.filter(
    (entry) => entry.event === "prompt" && entry.order === "ORDER-1",
  ).length;

  assert.equal(report.approvalDeclined, true, "Grok gets the declined approval.");
  assert.equal(outcome, "queued", "The order to the busy Grok agent waits in the queue.");
  assert.equal(report.interjections, 0, "OpenBot does not steer the order into the running Grok turn.");
  assert.equal(report.grokFallbackRuns, 0, "Grok runs no hidden copy of the order.");
  assert.equal(report.grokRanOrderAsOwnPrompt, 1, "The follow-up order runs one time, in a turn of its own.");
  assert.ok(
    answers.some((text) => text.includes("Done: ORDER-1")),
    "The requester gets the Grok agent's answer to the order.",
  );
  assert.ok(
    answers.every((text) => !text.includes("Status: blocked")),
    "The requester gets no blocked note.",
  );
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "teammate-order-report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
