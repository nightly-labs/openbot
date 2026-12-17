import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  AGENT_PROVIDERS,
  type ConversationMessage,
  isNoAnswerNotice,
  type McpServerConfig,
} from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";

const OUT = resolve(import.meta.dirname, "../.openbot-build/codex-mcp-stop-refresh-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-mcp-stop-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const logPath = join(root, "protocol.jsonl");
const fakeCodex = join(root, "codex");

process.env.HOME = home;
process.env.CODEX_HOME = join(home, ".codex");
process.env.OPENBOT_CODEX_PATH = fakeCodex;
process.env.OPENBOT_FAKE_CODEX_LOG = logPath;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { codexMcpServerKey } = await import("../src/backend/mcp-provider-shapes");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

const server: McpServerConfig = {
  id: "",
  name: "fake",
  transport: "stdio",
  enabled: true,
  command: process.execPath,
  args: [join(root, "never-started.mjs")],
  env: [],
  envPassthrough: [],
  workingDirectory: "",
  url: "",
  headers: [],
};
const serverKey = codexMcpServerKey(server);

const FAKE_CODEX = `#!/usr/bin/env node
const fs = require("node:fs");
if (process.argv.includes("--version")) {
  process.stdout.write("codex-cli 0.177.4\\n");
  process.exit(0);
}
const SERVER_KEY = ${JSON.stringify(serverKey)};
const log = (entry) => fs.appendFileSync(process.env.OPENBOT_FAKE_CODEX_LOG, JSON.stringify(entry) + "\\n");
const config = { config: { mcp_servers: {} }, layers: [{ name: { type: "user", file: "/fake/.codex/config.toml", profile: null }, version: "1", config: { mcp_servers: {} } }] };
let buffer = "";
let turns = 0;
let threads = 0;
process.stdout.on("error", (error) => {
  if (error.code === "EPIPE") process.exit(0);
  throw error;
});
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const mcpCall = (threadId, turnId, index, server, status) => {
  const item = { type: "mcpToolCall", id: "mcp-" + turnId + "-" + index, server, tool: "ping", status, arguments: {},
    result: status === "completed" ? { content: [{ type: "text", text: "pong" }] } : null,
    error: status === "failed" ? { message: "tool call failed for \`" + server + "/ping\`: Transport closed" } : null };
  write({ method: "item/started", params: { threadId, turnId, item: { ...item, status: "inProgress" } } });
  write({ method: "item/completed", params: { threadId, turnId, item } });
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
    case "thread/start": return write({ id: message.id, result: { thread: { id: "thread-" + process.pid + "-" + (++threads), turns: [] } } });
    case "thread/resume": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "thread/unsubscribe": return write({ id: message.id, result: { status: "Unsubscribed" } });
    case "thread/turns/list":
    case "thread/items/list": return write({ id: message.id, result: { data: [], nextCursor: null } });
    case "thread/read": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "turn/start": {
      const turnId = "turn-" + process.pid + "-" + (++turns);
      const text = JSON.stringify(params.input || []);
      const marker = (text.match(/STOP_MCP|PING_MCP/g) || []).pop();
      const kind = marker === "STOP_MCP" ? "stop" : marker === "PING_MCP" ? "ping" : "other";
      log({ turn: turnId, thread: params.threadId, kind });
      write({ id: message.id, result: { turn: { id: turnId, status: "inProgress", items: [] } } });
      write({ method: "turn/started", params: { threadId: params.threadId, turn: { id: turnId } } });
      setTimeout(() => {
        if (kind === "stop") {
          mcpCall(params.threadId, turnId, 1, SERVER_KEY, "failed");
          mcpCall(params.threadId, turnId, 2, SERVER_KEY, "failed");
          mcpCall(params.threadId, turnId, 3, "codex_apps", "failed");
        }
        if (kind === "ping") mcpCall(params.threadId, turnId, 1, SERVER_KEY, "completed");
        const item = { type: "agentMessage", id: "message-" + turnId, text: "Done.", phase: "final_answer" };
        write({ method: "item/completed", params: { threadId: params.threadId, turnId, item } });
        write({ method: "turn/completed", params: { threadId: params.threadId, turn: { id: turnId, status: "completed" } } });
      }, 50);
      return;
    }
    case "turn/interrupt": return write({ id: message.id, result: {} });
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

interface TurnLine {
  turn: string;
  thread: string;
  kind: string;
}

interface Step {
  message: string;
  thread: string;
  newProviderThread: boolean;
  notices: number;
}

interface Report {
  passed: boolean;
  serverKey: string;
  expectedText: string;
  steps: Step[];
  noticeTexts: string[];
  error?: string;
}

const expectedText = sourceText("status.agent.mcpServerStoppedSendMessage", { name: server.name });
const report: Report = { passed: false, serverKey, expectedText, steps: [], noticeTexts: [] };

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

function turns(): TurnLine[] {
  try {
    return readFileSync(logPath, "utf8")
      .split("\n")
      .filter(Boolean)
      .map((line): TurnLine => JSON.parse(line));
  } catch {
    return [];
  }
}

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 30_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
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
});

const idle = (agentId: string) =>
  !agents.listQueue(agentId).deliveries.some((delivery) => ["queued", "starting", "running"].includes(delivery.status));

async function notices(agentId: string): Promise<ConversationMessage[]> {
  const snapshot = await runCauseEffect(agents.readConversation(agentId));
  return snapshot.messages.filter((message) => isNoAnswerNotice(message) && message.text === expectedText);
}

async function record(agentId: string, message: string, turnCount: number): Promise<void> {
  const line = await waitFor(`turn ${turnCount}`, () => idle(agentId) && turns()[turnCount - 1]);
  const previous = report.steps.at(-1);
  report.steps.push({
    message,
    thread: line.thread,
    newProviderThread: previous !== undefined && previous.thread !== line.thread,
    notices: (await notices(agentId)).length,
  });
}

try {
  await runCauseEffect(agents.initialize());
  await runCauseEffect(agents.saveMcpServer({ config: server }));
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Uses a stdio server",
      description: "Checks the recovery after a stdio MCP server stops.",
      avatarSeed: "mcp-stop",
      avatarHue: null,
      initialMessage: "STOP_MCP",
    }),
  );
  await record(agent.id, "STOP_MCP", 1);
  const messages = ["PING_MCP", "STOP_MCP", "STOP_MCP", "STOP_MCP", "PING_MCP"];
  for (const [index, text] of messages.entries()) {
    await runCauseEffect(agents.sendMessage({ agentId: agent.id, text }));
    await record(agent.id, text, index + 2);
  }
  report.noticeTexts = [...new Set((await notices(agent.id)).map((message) => message.text))];
  const [stop1, ping1, stop2, stop3, stop4, ping2] = report.steps;
  report.passed =
    stop1?.notices === 1 &&
    ping1?.newProviderThread === true &&
    ping1.notices === 1 &&
    stop2?.newProviderThread === false &&
    stop2.notices === 2 &&
    stop3?.newProviderThread === true &&
    stop3.notices === 3 &&
    stop4?.newProviderThread === true &&
    stop4.notices === 3 &&
    ping2?.newProviderThread === false &&
    ping2.notices === 3 &&
    report.noticeTexts.length === 1 &&
    report.noticeTexts[0] === expectedText;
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
