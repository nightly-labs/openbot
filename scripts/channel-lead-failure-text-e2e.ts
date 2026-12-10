import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";

const OUT = resolve(import.meta.dirname, "../.openbot-build/channel-lead-failure-text-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-channel-lead-failure-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeCodex = join(root, "codex");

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
const fs = require("node:fs");
const path = require("node:path");
const modelsFile = path.join(__dirname, "started-models");
let profileClient = false;
const hangs = (name) => {
  const file = path.join(__dirname, name);
  const left = fs.existsSync(file) ? Number(fs.readFileSync(file, "utf8")) : 0;
  if (left <= 0) return false;
  fs.writeFileSync(file, String(left - 1));
  return true;
};
const config = { config: { mcp_servers: {} }, layers: [] };
let buffer = "";
let threads = 0;
let turns = 0;
process.stdout.on("error", (error) => {
  if (error.code === "EPIPE") process.exit(0);
  throw error;
});
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const turnStart = (message) => {
  const params = message.params || {};
  const threadId = params.threadId;
  const turnId = "turn-" + process.pid + "-" + (++turns);
  const text = (params.input || []).map((item) => item.text || "").join("\\n");
  write({ id: message.id, result: { turn: { id: turnId, status: "inProgress", items: [] } } });
  write({ method: "turn/started", params: { threadId, turn: { id: turnId } } });
  if (text.includes("ROUTE-EXIT")) return setTimeout(() => process.exit(1), 20);
  const failedThenExited = /ROUTE-FAIL-EXIT cause:([a-z_]+)/.exec(text);
  if (failedThenExited) {
    const error = { message: "The upstream service refused the call." };
    write({ method: "error", params: { threadId, turnId, willRetry: false, causeCode: failedThenExited[1], error } });
    return setTimeout(() => process.exit(1), 20);
  }
  const failure = /ROUTE-FAIL cause:([a-z_]+)/.exec(text);
  if (failure) {
    const error = { message: "The upstream service refused the call." };
    write({ method: "error", params: { threadId, turnId, willRetry: false, causeCode: failure[1], error } });
    return write({ method: "turn/completed", params: { threadId, turn: { id: turnId, status: "failed", error } } });
  }
  const item = { type: "agentMessage", id: "message-" + turnId, text: "All good.", phase: "final_answer" };
  write({ method: "item/completed", params: { threadId, turnId, item } });
  write({ method: "turn/completed", params: { threadId, turn: { id: turnId, status: "completed" } } });
};
const answer = (message) => {
  const params = message.params || {};
  switch (message.method) {
    case "initialize":
      profileClient = (params.clientInfo || {}).name === "openbot-profile";
      if (profileClient && hangs("hang-profile-starts")) return;
      return write({ id: message.id, result: {} });
    case "account/read": return write({ id: message.id, result: { account: { type: "chatgpt", email: "codex@example.com" } } });
    case "account/rateLimits/read": return write({ id: message.id, result: { rateLimits: { limitId: "codex", primary: null, secondary: null }, rateLimitsByLimitId: null } });
    case "model/list": return write({ id: message.id, result: { data: [{ model: "gpt-5.5", displayName: "Primary" }, { model: "gpt-5.4", displayName: "Backup" }] } });
    case "plugin/list": return write({ id: message.id, result: { marketplaces: [] } });
    case "config/read":
      if (profileClient && hangs("hang-profile-config")) return;
      return write({ id: message.id, result: config });
    case "config/batchWrite": return write({ id: message.id, result: {} });
    case "thread/start":
      fs.appendFileSync(modelsFile, String(params.model) + "\\n");
      return write({ id: message.id, result: { thread: { id: "thread-" + process.pid + "-" + (++threads), turns: [] } } });
    case "thread/resume": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "thread/unsubscribe": return write({ id: message.id, result: { status: "Unsubscribed" } });
    case "thread/turns/list":
    case "thread/items/list": return write({ id: message.id, result: { data: [], nextCursor: null } });
    case "thread/read": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "turn/start": return turnStart(message);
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

interface CaseResult {
  name: string;
  state: string;
  ownerAgentId: string | null;
  error: string | null;
  coordinatorMessages: string[];
}

const report: { cases: CaseResult[]; passed: boolean; checkedAt?: string; error?: string } = {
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

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 30_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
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
  requestTimeoutMs: 5_000,
});

async function createAgent(name: string) {
  const agent = await runCauseEffect(
    agents.createAgent({
      name,
      description: "Checks channel routing failures.",
      avatarSeed: name.toLowerCase(),
      avatarHue: null,
      initialMessage: "Hello.",
    }),
  );
  await waitFor(`${name}'s thread`, () => store.list().find((entry) => entry.id === agent.id)?.threadId);
  await waitFor(`${name}'s first turn`, () =>
    agents.listQueue(agent.id).deliveries.every((delivery) => ended(delivery.status)),
  );
  return agent;
}

async function route(
  name: string,
  text: string,
  leadId: string,
  memberId: string,
  until: (task: { state: string; ownerAgentId: string | null }) => boolean = (task) => task.state === "paused",
): Promise<CaseResult> {
  const person = { id: "local", name: "Alex" };
  const channelId = randomUUID();
  await runCauseEffect(
    agents.channels.command(
      {
        type: "save",
        operationId: randomUUID(),
        channelId,
        draft: {
          name,
          title: "",
          instructions: "",
          members: [{ agentId: leadId }, { agentId: memberId }],
          leadAgentId: leadId,
        },
      },
      person,
    ),
  );
  await runCauseEffect(
    agents.channels.command(
      {
        type: "send",
        operationId: randomUUID(),
        channelId,
        text,
        recipientAgentId: null,
        replyToMessageId: null,
        attachmentDraftIds: [],
      },
      person,
    ),
  );
  const task = await waitFor(`the ${name} request to settle`, () =>
    agents.channels.store.tasks(channelId).find((item) => item.parentTaskId === null && until(item)),
  );
  const result: CaseResult = {
    name,
    state: task.state,
    ownerAgentId: task.ownerAgentId,
    error: task.error,
    coordinatorMessages: agents.channels.store
      .messages(channelId)
      .filter((entry) => entry.author.kind === "coordinator")
      .map((entry) => entry.message.text),
  };
  report.cases.push(result);
  return result;
}

const CASES = [
  { name: "billing", text: "ROUTE-FAIL cause:billing", shown: sourceText("error.backend.channelLeadBilling") },
  {
    name: "usage limit",
    text: "ROUTE-FAIL cause:usage_limit",
    shown: sourceText("error.backend.channelLeadUsageLimit"),
  },
  {
    name: "provider internal error",
    text: "ROUTE-FAIL cause:provider_internal_error",
    shown: sourceText("error.backend.channelLeadProviderError"),
  },
  {
    name: "content blocked",
    text: "ROUTE-FAIL cause:content_blocked",
    shown: sourceText("error.backend.channelLeadBlocked"),
  },
  {
    name: "empty answer",
    text: "ROUTE-FAIL cause:empty_answer",
    shown: sourceText("error.backend.channelLeadNoAnswer"),
  },
  {
    name: "permission",
    text: "ROUTE-FAIL cause:permission",
    shown: sourceText("error.backend.channelLeadNotPermitted"),
  },
  {
    name: "context too long",
    text: "ROUTE-FAIL cause:context_too_long",
    shown: sourceText("error.backend.channelRoutingTooLong"),
  },
  {
    name: "provider timeout",
    text: "ROUTE-FAIL cause:timeout",
    shown: sourceText("error.backend.channelLeadTimedOut"),
  },
  { name: "process exit", text: "ROUTE-EXIT", shown: sourceText("error.backend.channelLeadStopped") },
  {
    name: "unknown error, then process exit",
    text: "ROUTE-FAIL-EXIT cause:unknown",
    shown: sourceText("error.backend.channelLeadStopped"),
  },
  { name: "unknown cause", text: "ROUTE-FAIL cause:unknown", shown: sourceText("error.backend.channelLeadFailed") },
] as const;

const START_CASES = [
  { name: "start timeout, no backup", step: "starts", hangs: 1, backup: false, routed: false },
  { name: "start timeout, backup starts", step: "starts", hangs: 1, backup: true, routed: true },
  { name: "start timeout, backup times out too", step: "starts", hangs: 2, backup: true, routed: false },
  { name: "config read timeout, backup starts", step: "config", hangs: 1, backup: true, routed: true },
] as const;

const startedModels = () => readFileSync(join(root, "started-models"), "utf8").split("\n").filter(Boolean);

try {
  await runCauseEffect(agents.initialize());
  const lead = await createAgent("Lead");
  const writer = await createAgent("Writer");
  for (const item of CASES) {
    const result = await route(item.name, item.text, lead.id, writer.id);
    assert.equal(result.ownerAgentId, null, `${item.name}: the request has no owner.`);
    assert.equal(result.error, item.shown, `${item.name}: the stopped request shows its reason.`);
    assert.deepEqual(result.coordinatorMessages, [item.shown], `${item.name}: the Coordinator posts the reason.`);
  }
  const notStarted = sourceText("error.backend.channelLeadNotStarted");
  const leadModel = store.get(lead.id)?.model;
  for (const item of START_CASES) {
    if (item.backup)
      await runCauseEffect(
        agents.updateAgent({
          agentId: lead.id,
          backupModels: { automatic: true, order: [{ provider: "codex", model: "gpt-5.4" }] },
        }),
      );
    const hangFile = join(root, `hang-profile-${item.step}`);
    writeFileSync(hangFile, String(item.hangs));
    const modelsBefore = startedModels().length;
    const result = await route(
      item.name,
      "Please check the plan.",
      lead.id,
      writer.id,
      item.routed ? (task) => task.ownerAgentId !== null : undefined,
    );
    assert.equal(readFileSync(hangFile, "utf8"), "0", `${item.name}: each routing start timed out as planned.`);
    assert.equal(store.get(lead.id)?.model, leadModel, `${item.name}: the lead keeps its own model.`);
    const backupStarted = startedModels().slice(modelsBefore).includes("gpt-5.4");
    assert.equal(backupStarted, item.routed, `${item.name}: the backup model ran the routing turn.`);
    if (item.routed) {
      assert.equal(result.ownerAgentId, lead.id, `${item.name}: the request is routed.`);
      assert.deepEqual(result.coordinatorMessages, [], `${item.name}: the Coordinator posts no error.`);
    } else {
      assert.equal(result.ownerAgentId, null, `${item.name}: the request has no owner.`);
      assert.equal(result.error, notStarted, `${item.name}: the stopped request says that the model did not start.`);
      assert.deepEqual(result.coordinatorMessages, [notStarted], `${item.name}: the Coordinator posts the reason.`);
    }
  }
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
  for (const entry of report.cases) process.stdout.write(`${entry.name}: ${entry.error}\n`);
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
}
