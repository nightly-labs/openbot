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

const OUT = resolve(import.meta.dirname, "../.openbot-build/codex-app-auto-review-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-app-auto-review-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeCodex = join(root, "codex");
const fakeLog = join(root, "codex.jsonl");
const requirementsFile = join(root, "requirements.json");

process.env.HOME = home;
process.env.CODEX_HOME = join(home, ".codex");
process.env.OPENBOT_CODEX_PATH = fakeCodex;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");
const { SidebarLayoutStore } = await import("../src/backend/sidebar-layout-store");
const { LibraryFoldersStore } = await import("../src/backend/library-folders-store");

const CASE_MARK = "APP-CASE";
const NOTICE_CODE = "mcp_app_auto_review";
const REQUIRED_NOTICE_CODE = "codex_auto_review_required";
const REFUSAL =
  'Finances and Health tools are unavailable in Full Access mode while automatic approval review is disabled. Switch to "Approve for me" mode, then retry.';

const FAKE_CODEX = `#!/usr/bin/env node
const { appendFileSync, existsSync, readFileSync } = require("node:fs");
if (process.argv.includes("--version")) {
  process.stdout.write("codex-cli 0.160.1\\n");
  process.exit(0);
}
const LOG = ${JSON.stringify(fakeLog)};
const REQUIREMENTS = ${JSON.stringify(requirementsFile)};
const REFUSAL = ${JSON.stringify(REFUSAL)};
const CASES = {
  "refusal-result": { server: "codex_apps", status: "failed", result: { content: [{ type: "text", text: REFUSAL }] } },
  "refusal-error": { server: "codex_apps", status: "failed", error: { message: REFUSAL } },
  "other-failure": { server: "codex_apps", status: "failed", result: { content: [{ type: "text", text: "The account is not connected." }] } },
  "other-server": { server: "finances", status: "failed", result: { content: [{ type: "text", text: REFUSAL }] } },
};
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
const finish = (threadId, turnId) => {
  const item = { type: "agentMessage", id: "message-" + turnId, text: "Done.", phase: "final_answer" };
  write({ method: "item/completed", params: { threadId, turnId, item } });
  write({ method: "turn/completed", params: { threadId, turn: { id: turnId, status: "completed" } } });
};
const answer = (message) => {
  const params = message.params || {};
  if (["thread/start", "thread/resume", "turn/start"].includes(message.method))
    log({ method: message.method, approvalsReviewer: params.approvalsReviewer ?? null, sandbox: params.sandbox ?? params.sandboxPolicy ?? null });
  switch (message.method) {
    case "initialize": return write({ id: message.id, result: {} });
    case "account/read": return write({ id: message.id, result: { account: { type: "chatgpt", email: "codex@example.com" } } });
    case "account/rateLimits/read": return write({ id: message.id, result: { rateLimits: { limitId: "codex", primary: null, secondary: null }, rateLimitsByLimitId: null } });
    case "model/list": return write({ id: message.id, result: { data: [{ model: "gpt-6-luna", displayName: "GPT-6 Luna" }] } });
    case "plugin/list": return write({ id: message.id, result: { marketplaces: [] } });
    case "config/read": return write({ id: message.id, result: config });
    case "config/batchWrite": return write({ id: message.id, result: {} });
    case "configRequirements/read":
      if (!existsSync(REQUIREMENTS)) return write({ id: message.id, error: { code: -32601, message: "Method not found: " + message.method } });
      return write({ id: message.id, result: { requirements: JSON.parse(readFileSync(REQUIREMENTS, "utf8")) } });
    case "thread/start": return write({ id: message.id, result: { thread: { id: "thread-" + (++threads), turns: [] } } });
    case "thread/resume": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "thread/unsubscribe": return write({ id: message.id, result: { status: "Unsubscribed" } });
    case "thread/turns/list":
    case "thread/items/list": return write({ id: message.id, result: { data: [], nextCursor: null } });
    case "thread/read": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "turn/start": {
      const turnId = "turn-" + (++turns);
      const text = (params.input || []).map((item) => item.text || "").join("\\n");
      write({ id: message.id, result: { turn: { id: turnId, status: "inProgress", items: [] } } });
      write({ method: "turn/started", params: { threadId: params.threadId, turn: { id: turnId } } });
      const name = new RegExp(${JSON.stringify(CASE_MARK)} + " ([a-z-]+)").exec(text)?.[1];
      const found = name ? CASES[name] : undefined;
      if (found) {
        const item = { type: "mcpToolCall", id: "app-" + turnId, tool: "get_accounts", arguments: {}, ...found };
        write({ method: "item/started", params: { threadId: params.threadId, turnId, item: { ...item, status: "inProgress" } } });
        write({ method: "item/completed", params: { threadId: params.threadId, turnId, item } });
      }
      return setTimeout(() => finish(params.threadId, turnId), 20);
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
  approvalsReviewer: string | null;
  sandbox: unknown;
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

function pass(name: string, condition: boolean, detail?: string) {
  report.checks.push({ name, passed: condition });
  assert.ok(condition, detail ? `${name}: ${detail}` : name);
}

const report: {
  cases: { name: string; access: string; notices: { code: string; message: string }[] }[];
  checks: { name: string; passed: boolean }[];
  passed: boolean;
  error?: string;
} = { cases: [], checks: [], passed: false };

await writeFile(fakeCodex, FAKE_CODEX, { mode: 0o755 });
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const sidebar = new SidebarLayoutStore(join(userData, "sidebar-layout.json"));
const library = new LibraryFoldersStore(join(userData, "library-folders.json"));
const agents = new AgentService({
  store,
  mailbox,
  browser,
  sidebarLayout: sidebar,
  libraryFolders: {
    getSnapshot: () => library.getSnapshot(),
    placeInPath: (agentId, names, fileIds, context) => library.placeInPath(agentId, names, fileIds, context),
    mutate: (action, context) => library.mutate(action, context),
    removeAgent: (agentId) => library.removeAgent(agentId),
    fileAgents: () => Effect.succeed(new Map<string, string | null>()),
    fileWorkflows: () => Effect.succeed(new Map()),
  },
  preferredProvider: "codex",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "codex"),
  timezone: () => "UTC",
  approvalAutomation: {
    autoApproves: () => false,
    set: () => Effect.succeed({ defaultAutoApprove: false, autoApproveOverrides: {} }),
  },
});

const errors: { code: string; message: string; agentId?: string }[] = [];
agents.on("event", (event) => {
  if (event.type === "error")
    errors.push({ code: event.code, message: event.message, ...(event.agentId ? { agentId: event.agentId } : {}) });
});

function idle(agentId: string) {
  return waitFor("the chat turn to end", () =>
    agents
      .listQueue(agentId)
      .deliveries.every((delivery) => !["queued", "starting", "running"].includes(delivery.status)),
  );
}

async function runCase(name: string, agentId: string, access: string) {
  const before = errors.length;
  const turnsBefore = requestLogs().filter((entry) => entry.method === "turn/start").length;
  await runCauseEffect(agents.sendMessage({ agentId, text: `${CASE_MARK} ${name}` }, { id: "local", name: "Alex" }));
  await waitFor(
    `the turn of ${name}`,
    () => requestLogs().filter((entry) => entry.method === "turn/start").length > turnsBefore,
  );
  await idle(agentId);
  const notices = errors
    .slice(before)
    .filter((entry) => entry.code === NOTICE_CODE)
    .map(({ code, message }) => ({ code, message }));
  report.cases.push({ name, access, notices });
  return notices;
}

const NOTICE = sourceText("error.backend.mcpAppAutoReview");

try {
  await runCauseEffect(sidebar.initialize());
  await runCauseEffect(library.initialize());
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
  await idle(agent.id);

  const fromResult = await runCase("refusal-result", agent.id, "full");
  pass(
    "The refusal in the tool result gives one notice with the OpenBot text",
    fromResult.length === 1 && fromResult[0]?.message === NOTICE,
    JSON.stringify(fromResult),
  );
  const fromError = await runCase("refusal-error", agent.id, "full");
  pass(
    "The refusal in the item error gives the same notice",
    fromError.length === 1 && fromError[0]?.message === NOTICE,
    JSON.stringify(fromError),
  );

  const other = await runCase("other-failure", agent.id, "full");
  pass("Another failure of a ChatGPT app gives no notice", other.length === 0, JSON.stringify(other));
  const ownServer = await runCase("other-server", agent.id, "full");
  pass("The same text from another MCP server gives no notice", ownServer.length === 0, JSON.stringify(ownServer));

  const requests = requestLogs();
  pass(
    "Each thread and turn request still sends approvalsReviewer user",
    requests.length > 0 && requests.every((entry) => entry.approvalsReviewer === "user"),
    JSON.stringify(requests),
  );

  await runCauseEffect(agents.updateAgent({ agentId: agent.id, access: "workspace" }));
  const workspace = await runCase("refusal-result", agent.id, "workspace");
  const lastTurn = requestLogs()
    .filter((entry) => entry.method === "turn/start")
    .at(-1);
  pass(
    "The Workspace only turn sends no full access",
    lastTurn !== undefined && !JSON.stringify(lastTurn.sandbox).toLowerCase().includes("fullaccess"),
    JSON.stringify(lastTurn),
  );
  pass("A Workspace only agent gets no notice", workspace.length === 0, JSON.stringify(workspace));

  await writeFile(requirementsFile, JSON.stringify({ allowedApprovalsReviewers: ["auto_review"] }));
  const requestsBefore = requestLogs().length;
  const errorsBefore = errors.length;
  const managed = await runCauseEffect(
    agents.createAgent({
      name: "Auditor",
      description: "Auditor checks the books.",
      avatarSeed: "auditor",
      avatarHue: null,
      initialMessage: "Hello.",
    }),
  );
  await idle(managed.id);
  await runCase("other-failure", managed.id, "managed");
  await runCauseEffect(agents.restartProvider("codex"));
  await runCase("other-failure", managed.id, "managed after restart");
  const managedRequests = requestLogs().slice(requestsBefore);
  const methods = new Set(managedRequests.map((entry) => entry.method));
  pass(
    "A workspace that requires AutoReview gets auto_review on thread start, resume and turn start",
    ["thread/start", "thread/resume", "turn/start"].every((method) => methods.has(method)) &&
      managedRequests.every((entry) => entry.approvalsReviewer === "auto_review"),
    JSON.stringify(managedRequests),
  );
  const required = errors
    .slice(errorsBefore)
    .filter((entry) => entry.code === REQUIRED_NOTICE_CODE && entry.agentId === managed.id);
  pass(
    "The agent gets one notice that the workspace requires automatic review",
    required.length === 1 && required[0]?.message === sourceText("error.backend.codexAutoReviewRequired"),
    JSON.stringify(required),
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
