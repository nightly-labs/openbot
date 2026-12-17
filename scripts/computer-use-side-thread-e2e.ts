import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  AGENT_PROVIDERS,
  COMPUTER_USE_MCP_SERVER_ID,
  COMPUTER_USE_MCP_SERVER_NAME,
  type McpServerConfig,
} from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";

const OUT = resolve(import.meta.dirname, "../.openbot-build/computer-use-side-thread-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-computer-use-side-thread-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeCodex = join(root, "codex");
const fakeLog = join(root, "codex.jsonl");

process.env.HOME = home;
process.env.CODEX_HOME = join(home, ".codex");
process.env.OPENBOT_CODEX_PATH = fakeCodex;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");
const { NO_PROVIDER_CREDENTIALS } = await import("../src/backend/provider-drivers");

const CALL_MARK = "CU-CALL";
const MODEL = "gpt-6-luna";

const FAKE_CODEX = `#!/usr/bin/env node
const { appendFileSync } = require("node:fs");
if (process.argv.includes("--version")) {
  process.stdout.write("codex-cli 0.160.1\\n");
  process.exit(0);
}
const LOG = ${JSON.stringify(fakeLog)};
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
    case "model/list": return write({ id: message.id, result: { data: [{ model: ${JSON.stringify(MODEL)}, displayName: "GPT-6 Luna" }] } });
    case "plugin/list": return write({ id: message.id, result: { marketplaces: [] } });
    case "config/read": return write({ id: message.id, result: config });
    case "config/batchWrite": return write({ id: message.id, result: {} });
    case "thread/start": {
      const threadId = "thread-" + process.pid + "-" + (++threads);
      const servers = (params.config && params.config.mcp_servers) || {};
      appendFileSync(LOG, JSON.stringify({ start: threadId, servers: Object.keys(servers).filter((name) => servers[name].enabled !== false) }) + "\\n");
      return write({ id: message.id, result: { thread: { id: threadId, turns: [] } } });
    }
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
      const match = text.includes(${JSON.stringify(CALL_MARK)}) ? /<<LABEL(\\w+)LABEL>>/.exec(text) : null;
      if (!match) return setTimeout(() => finish(params.threadId, turnId), 20);
      const id = "tool-" + turnId;
      waiting.set(id, { threadId: params.threadId, turnId, label: match[1] });
      return write({
        id,
        method: "item/tool/call",
        params: {
          threadId: params.threadId,
          turnId,
          callId: "call-" + turnId,
          namespace: "openbot",
          tool: "tool_call",
          arguments: { name: "openbot.read_agent", arguments: {} },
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
        appendFileSync(LOG, JSON.stringify({ label: turn.label, threadId: turn.threadId, turnId: turn.turnId, result: message.result ?? null }) + "\\n");
        finish(turn.threadId, turn.turnId);
      }
    }
    newline = buffer.indexOf("\\n");
  }
});
`;

interface ToolLog {
  label: string;
  threadId: string;
  turnId: string;
  result: { success: boolean; contentItems: { type: string; text: string }[] } | null;
}

interface StartLog {
  start: string;
  servers: string[];
}

interface AgentProfileBody {
  computerUse?: boolean;
  computerUseReady?: boolean;
  computerUseInThisThread?: boolean;
}

const report: {
  reads: { label: string; body: AgentProfileBody | null; servers: string[] | null }[];
  checks: { name: string; passed: boolean }[];
  passed: boolean;
  error?: string;
} = { reads: [], checks: [], passed: false };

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

const computerUseServer: McpServerConfig = {
  id: COMPUTER_USE_MCP_SERVER_ID,
  name: COMPUTER_USE_MCP_SERVER_NAME,
  transport: "stdio",
  enabled: true,
  command: process.execPath,
  args: ["--version"],
  env: [],
  envPassthrough: [],
  workingDirectory: "",
  url: "",
  headers: [],
};

const computerUseStops: string[] = [];

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 20_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

function logLines(): (ToolLog | StartLog)[] {
  let text = "";
  try {
    text = readFileSync(fakeLog, "utf8");
  } catch {
    return [];
  }
  return text
    .slice(0, text.lastIndexOf("\n") + 1)
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

async function profileRead(label: string): Promise<{ body: AgentProfileBody | null; servers: string[] | null }> {
  const entry = await waitFor(`${label} read_agent result`, () =>
    logLines().find((log): log is ToolLog => "label" in log && log.label === label),
  );
  const text = entry.result?.contentItems.map((item) => item.text).join("\n") ?? "";
  const body: AgentProfileBody | null = entry.result?.success === true && text ? JSON.parse(text) : null;
  const servers =
    logLines().find((log): log is StartLog => "start" in log && log.start === entry.threadId)?.servers ?? null;
  report.reads.push({ label, body, servers });
  return { body, servers };
}

function pass(name: string, condition: boolean, detail?: string) {
  report.checks.push({ name, passed: condition });
  assert.ok(condition, detail ? `${name}: ${detail}` : name);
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
  credentials: NO_PROVIDER_CREDENTIALS,
  computerUseMcpServer: () => computerUseServer,
  stopComputerUse: (agentId) => {
    computerUseStops.push(agentId);
    return Effect.void;
  },
});

try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Operator",
      description: "Operator",
      avatarSeed: "operator",
      avatarHue: null,
      initialMessage: "Hello.",
    }),
  );
  pass(
    "The new agent has Computer Use on",
    store.list().some((row) => row.id === agent.id && row.computerUse),
  );

  await runCauseEffect(agents.sendMessage({ agentId: agent.id, text: `${CALL_MARK} <<LABELmainLABEL>>` }));
  const main = await profileRead("main");
  pass(
    "In the agent's own chat, read_agent says that Computer Use is ready and gives no thread limit",
    main.body?.computerUse === true &&
      main.body.computerUseReady === true &&
      main.body.computerUseInThisThread === undefined,
    JSON.stringify(main),
  );
  pass(
    "The agent's own chat session starts with the Computer Use server",
    main.servers?.includes(COMPUTER_USE_MCP_SERVER_NAME) === true,
    JSON.stringify(main.servers),
  );

  await runCauseEffect(agents.startTask({ agentId: agent.id, text: `${CALL_MARK} <<LABELtaskLABEL>>` }));
  const task = await profileRead("task");
  pass(
    "In a side thread, read_agent says that Computer Use is ready and gives no thread limit",
    task.body?.computerUse === true &&
      task.body.computerUseReady === true &&
      task.body.computerUseInThisThread === undefined,
    JSON.stringify(task),
  );
  pass(
    "The side thread session starts with the Computer Use server, as the agent's own chat does",
    task.servers?.includes(COMPUTER_USE_MCP_SERVER_NAME) === true,
    JSON.stringify(task.servers),
  );

  await runCauseEffect(agents.updateAgent({ agentId: agent.id, computerUse: false }));
  pass(
    "Turning off Computer Use stops the agent's Computer Use at once",
    computerUseStops.length === 1 && computerUseStops[0] === agent.id,
    JSON.stringify(computerUseStops),
  );

  await runCauseEffect(agents.updateAgent({ agentId: agent.id, title: "Operator lead" }));
  await runCauseEffect(agents.updateAgent({ agentId: agent.id, computerUse: true }));
  pass(
    "Other changes and turning Computer Use on again do not stop it",
    computerUseStops.length === 1,
    JSON.stringify(computerUseStops),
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
