import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { completeLines } from "./complete-lines";

const OUT = resolve(import.meta.dirname, "../.openbot-build/codex-managed-policy-network-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-managed-policy-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeCodex = join(root, "codex");
const fakeLog = join(root, "codex.jsonl");
const policyPath = join(root, "policy.json");

process.env.HOME = home;
process.env.CODEX_HOME = join(home, ".codex");
process.env.OPENBOT_CODEX_PATH = fakeCodex;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

const NETWORK_REFUSAL = "sandboxPolicy exceeds the built-in permissions. Select an allowed permission profile.";
const FULL_ACCESS_REFUSAL = "managed requirements do not allow `:danger-full-access`";

const FAKE_CODEX = `#!/usr/bin/env node
const { appendFileSync, readFileSync } = require("node:fs");
if (process.argv.includes("--version")) {
  process.stdout.write("codex-cli 0.177.1\\n");
  process.exit(0);
}
const LOG = ${JSON.stringify(fakeLog)};
const POLICY = ${JSON.stringify(policyPath)};
const config = { config: { mcp_servers: {} }, layers: [{ name: { type: "user", file: "/fake/.codex/config.toml", profile: null }, version: "1", config: { mcp_servers: {} } }] };
let buffer = "";
let threads = 0;
let turns = 0;
process.stdout.on("error", (error) => {
  if (error.code === "EPIPE") process.exit(0);
  throw error;
});
const log = (entry) => appendFileSync(LOG, JSON.stringify(entry) + "\\n");
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const policyState = () => JSON.parse(readFileSync(POLICY, "utf8"));
const managed = () => policyState().managed;
const ownThreads = new Set();
const lostThreads = new Set();
const refusal = (policy) => {
  if (!managed() || !policy) return null;
  if (policy.type === "dangerFullAccess") return ${JSON.stringify(FULL_ACCESS_REFUSAL)};
  if (policy.type === "workspaceWrite" && policy.networkAccess) return ${JSON.stringify(NETWORK_REFUSAL)};
  return null;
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
    case "thread/start":
    case "thread/resume": {
      if (message.method === "thread/resume" && lostThreads.has(params.threadId))
        return write({ id: message.id, error: { code: -32600, message: "no rollout found for thread id " + params.threadId } });
      const sandboxConfig = (params.config || {}).sandbox_workspace_write ?? null;
      log({ method: message.method, sandbox: params.sandbox ?? null, networkAccess: sandboxConfig ? sandboxConfig.network_access : null });
      const id = message.method === "thread/start" ? "thread-" + process.pid + "-" + (++threads) : params.threadId;
      if (message.method === "thread/start") ownThreads.add(id);
      return write({ id: message.id, result: { thread: { id, turns: [] } } });
    }
    case "thread/unsubscribe": return write({ id: message.id, result: { status: "Unsubscribed" } });
    case "thread/turns/list":
    case "thread/items/list": return write({ id: message.id, result: { data: [], nextCursor: null } });
    case "thread/read": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "turn/start": {
      const policy = params.sandboxPolicy ?? null;
      if (policyState().loseOldThreads && !ownThreads.has(params.threadId)) {
        lostThreads.add(params.threadId);
        log({ method: "turn/start", threadId: params.threadId, clientUserMessageId: params.clientUserMessageId ?? null, networkAccess: policy && "networkAccess" in policy ? policy.networkAccess : null, lost: true });
        return write({ id: message.id, error: { code: -32600, message: "thread not found: " + params.threadId } });
      }
      const refused = refusal(policy);
      log({ method: "turn/start", threadId: params.threadId, clientUserMessageId: params.clientUserMessageId ?? null, policyType: policy ? policy.type : null, networkAccess: policy && "networkAccess" in policy ? policy.networkAccess : null, refused });
      if (refused) return write({ id: message.id, error: { code: -32600, message: refused } });
      const turnId = "turn-" + process.pid + "-" + (++turns);
      write({ id: message.id, result: { turn: { id: turnId, status: "inProgress", items: [] } } });
      write({ method: "turn/started", params: { threadId: params.threadId, turn: { id: turnId } } });
      return setTimeout(() => {
        const item = { type: "agentMessage", id: "message-" + turnId, text: "Done.", phase: "final_answer" };
        write({ method: "item/completed", params: { threadId: params.threadId, turnId, item } });
        write({ method: "turn/completed", params: { threadId: params.threadId, turn: { id: turnId, status: "completed" } } });
      }, 20);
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

interface RequestLog {
  method: string;
  threadId?: string;
  clientUserMessageId?: string | null;
  sandbox?: string | null;
  policyType?: string | null;
  networkAccess: boolean | null;
  refused?: string | null;
  lost?: boolean;
}

const unused = () => Effect.die(new Error("Not used by this check."));
const browser: AgentBrowserHost = {
  listTabs: () => [],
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
  toolCanUseTab: () => false,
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

function requestLogs(): RequestLog[] {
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
  cases: { name: string; status: string | null; error: string | null; requests: RequestLog[] }[];
  errorEvents: { code: string; message: string }[];
  checks: { name: string; passed: boolean }[];
  passed: boolean;
  error?: string;
} = { cases: [], errorEvents: [], checks: [], passed: false };

function pass(name: string, condition: boolean, detail?: string) {
  report.checks.push({ name, passed: condition });
  assert.ok(condition, detail ? `${name}: ${detail}` : name);
}

const setManagedPolicy = (managed: boolean, loseOldThreads = false) =>
  writeFileSync(policyPath, JSON.stringify({ managed, loseOldThreads }));

await writeFile(fakeCodex, FAKE_CODEX, { mode: 0o755 });
setManagedPolicy(false);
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
});
agents.on("event", (event) => {
  if (event.type === "error") report.errorEvents.push({ code: event.code, message: event.message });
});

const settled = (agentId: string) =>
  waitFor("the message to settle", () =>
    agents
      .listQueue(agentId)
      .deliveries.every((delivery) => !["queued", "starting", "running"].includes(delivery.status)),
  );

async function runCase(name: string, agentId: string) {
  const before = requestLogs().length;
  const text = `Case ${name}`;
  await runCauseEffect(agents.sendMessage({ agentId, text }, { id: "local", name: "Alex" }));
  await waitFor(`the turn of ${name}`, () =>
    requestLogs()
      .slice(before)
      .some((entry) => entry.method === "turn/start"),
  );
  await settled(agentId);
  const delivery = agents
    .listQueue(agentId)
    .deliveries.filter((entry) => entry.text === text)
    .at(-1);
  const result = {
    name,
    status: delivery?.status ?? null,
    error: delivery?.error ?? null,
    requests: requestLogs().slice(before),
  };
  report.cases.push(result);
  return result;
}

const turnStarts = (requests: RequestLog[]) => requests.filter((entry) => entry.method === "turn/start");
const POLICY_TEXT = sourceText("error.provider.codexManagedPolicyRefused");

try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Planner",
      description: "Planner keeps the budget.",
      avatarSeed: "planner",
      avatarHue: null,
      initialMessage: "Hello.",
    }),
  );
  await settled(agent.id);
  await runCauseEffect(agents.updateAgent({ agentId: agent.id, access: "workspace" }));

  const unmanaged = await runCase("no managed policy", agent.id);
  pass(
    "With no managed policy, a Workspace turn keeps network access and answers",
    unmanaged.status === "completed" &&
      turnStarts(unmanaged.requests).length === 1 &&
      turnStarts(unmanaged.requests)[0]?.networkAccess === true,
    JSON.stringify(unmanaged),
  );

  setManagedPolicy(true);
  const refused = await runCase("managed policy refuses network", agent.id);
  const [first, retry] = turnStarts(refused.requests);
  pass(
    "The refused turn is sent once more without network access, with the same message, and answers",
    refused.status === "completed" &&
      turnStarts(refused.requests).length === 2 &&
      first?.refused === NETWORK_REFUSAL &&
      retry?.refused === null &&
      retry?.networkAccess === false &&
      first?.clientUserMessageId === retry?.clientUserMessageId &&
      first?.threadId === retry?.threadId,
    JSON.stringify(refused),
  );

  const remembered = await runCase("next message", agent.id);
  pass(
    "The next turn of the same Codex process goes without network access at once",
    remembered.status === "completed" &&
      turnStarts(remembered.requests).length === 1 &&
      turnStarts(remembered.requests)[0]?.networkAccess === false,
    JSON.stringify(remembered),
  );

  const second = await runCauseEffect(
    agents.createAgent({
      name: "Writer",
      description: "Writer drafts the notes.",
      avatarSeed: "writer",
      avatarHue: null,
      initialMessage: "Hello.",
    }),
  );
  await settled(second.id);
  await runCauseEffect(agents.updateAgent({ agentId: second.id, access: "workspace" }));
  const before = requestLogs().length;
  const newThread = await runCase("new thread", second.id);
  const threadStarts = requestLogs()
    .slice(before)
    .filter((entry) => entry.method === "thread/start" || entry.method === "thread/resume");
  pass(
    "A new Workspace thread of the same Codex process asks for no network access",
    newThread.status === "completed" &&
      turnStarts(newThread.requests).every((entry) => entry.networkAccess === false) &&
      threadStarts.every((entry) => entry.sandbox !== "workspace-write" || entry.networkAccess === false),
    JSON.stringify({ newThread, threadStarts }),
  );

  await runCauseEffect(agents.updateAgent({ agentId: second.id, access: "full" }));
  const eventsBefore = report.errorEvents.length;
  const fullAccess = await runCase("full access refused", second.id);
  pass(
    "A Full access turn that the policy refuses is not sent again and shows the plain OpenBot text",
    fullAccess.status === "failed" &&
      turnStarts(fullAccess.requests).length === 1 &&
      fullAccess.error === POLICY_TEXT &&
      report.errorEvents.slice(eventsBefore).some((entry) => entry.message === POLICY_TEXT) &&
      report.errorEvents.every((entry) => !entry.message.includes("managed requirements")),
    JSON.stringify({ fullAccess, events: report.errorEvents.slice(eventsBefore) }),
  );

  await runCauseEffect(agents.restartProvider("codex"));
  setManagedPolicy(true, true);
  const recovered = await runCase("lost thread after a Codex restart", agent.id);
  const [lost, refusedAgain, retried] = turnStarts(recovered.requests);
  pass(
    "After a Codex restart, a start on a new thread after a lost one also falls back once without network access",
    recovered.status === "completed" &&
      turnStarts(recovered.requests).length === 3 &&
      lost?.lost === true &&
      refusedAgain?.networkAccess === true &&
      refusedAgain?.refused === NETWORK_REFUSAL &&
      refusedAgain?.threadId !== lost?.threadId &&
      retried?.networkAccess === false &&
      retried?.refused === null &&
      retried?.threadId === refusedAgain?.threadId &&
      retried?.clientUserMessageId === lost?.clientUserMessageId,
    JSON.stringify(recovered),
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
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
}
