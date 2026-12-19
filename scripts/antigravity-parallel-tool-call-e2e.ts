import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";

const OUT = resolve(import.meta.dirname, "../.openbot-build/antigravity-parallel-tool-call-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-antigravity-parallel-tool-call-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeAgy = join(root, "antigravity", "1.5.20", "bin", "antigravity");
const callLog = join(root, "calls.jsonl");
const PARALLEL_AGENTS = 6;

process.env.HOME = home;
process.env.GEMINI_HOME = join(home, ".gemini");
process.env.OPENBOT_ANTIGRAVITY_PATH = fakeAgy;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

const FAKE_AGY = `#!/usr/bin/env node
const fs = require("node:fs");
const NL = String.fromCharCode(10);
const CALL_LOG = ${JSON.stringify(callLog)};
const PARALLEL_AGENTS = ${PARALLEL_AGENTS};
if (process.argv[2] === "--version") { process.stdout.write("1.5.20" + NL); process.exit(0); }
const write = (message) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + NL);
const models = { availableModels: [{ modelId: "gemini-flash", name: "gemini-flash" }], currentModelId: "gemini-flash" };
const servers = new Map();
let sessions = 0;
async function mcp(server, method, id, params) {
  const headers = { "content-type": "application/json", accept: "application/json, text/event-stream" };
  for (const header of server.headers ?? []) headers[header.name] = header.value;
  const response = await fetch(server.url, { method: "POST", headers, body: JSON.stringify({ jsonrpc: "2.0", id, method, params }) });
  const text = await response.text();
  const data = text.split(NL).filter((line) => line.startsWith("data: ")).map((line) => line.slice(6)).at(-1) ?? text;
  const result = JSON.parse(data).result ?? {};
  return { isError: result.isError === true, text: (result.content ?? []).map((item) => item.text ?? "").join(NL) };
}
const helper = (index) => ({
  name: "Helper " + index,
  title: "Helper",
  description: "Checks parallel agent creation.",
  avatarHue: 215,
  initialMessage: "Hello.",
  toolSummary: "Agent creation",
  ...(index > 0 ? { waitForPreviousTools: false } : {}),
});
async function createAgents(sessionId) {
  const server = (servers.get(sessionId) ?? []).find((entry) => entry.type === "http" && entry.name === "openbot");
  if (!server) throw new Error("no openbot server");
  await mcp(server, "initialize", 1, { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "fake-agy", version: "1" } });
  const call = (id, args) => mcp(server, "tools/call", id, { name: "tool_call", arguments: { name: "openbot.create_agent", arguments: args } });
  const parallel = await Promise.all(Array.from({ length: PARALLEL_AGENTS }, (_, index) => call(10 + index, helper(index))));
  const tokenKey = "ghp_" + "a1".repeat(18);
  const unknownKey = await call(99, { ...helper(PARALLEL_AGENTS), fallbackModels: ["gemini-flash"], [tokenKey]: true });
  fs.appendFileSync(CALL_LOG, JSON.stringify({ parallel, unknownKey }) + NL);
}
async function prompt(message) {
  const sessionId = message.params.sessionId;
  const text = (message.params.prompt ?? []).map((part) => part.text ?? "").join(NL);
  if (text.includes("CREATE-PARALLEL")) await createAgents(sessionId).catch((error) => fs.appendFileSync(CALL_LOG, JSON.stringify({ error: String(error) }) + NL));
  write({ method: "session/update", params: { sessionId, update: { sessionUpdate: "agent_message_chunk", content: { type: "text", text: "Done." } } } });
  write({ id: message.id, result: { stopReason: "end_turn" } });
}
function handle(message) {
  const params = message.params ?? {};
  if (message.id === undefined) return;
  if (message.method === "initialize")
    return write({ id: message.id, result: { protocolVersion: 1, authMethods: [], agentCapabilities: { loadSession: true, sessionCapabilities: { resume: {} } } } });
  if (message.method === "session/new" || message.method === "session/resume" || message.method === "session/load")
    servers.set(message.method === "session/new" ? "agy-" + process.pid + "-" + (sessions + 1) : params.sessionId, params.mcpServers ?? []);
  if (message.method === "session/new") return write({ id: message.id, result: { sessionId: "agy-" + process.pid + "-" + ++sessions, models } });
  if (message.method === "session/resume" || message.method === "session/load") return write({ id: message.id, result: { sessionId: params.sessionId, models } });
  if (message.method === "session/prompt") return void prompt(message);
  write({ id: message.id, result: {} });
}
let buffer = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  let index;
  while ((index = buffer.indexOf(NL)) >= 0) {
    const line = buffer.slice(0, index);
    buffer = buffer.slice(index + 1);
    if (line.trim()) handle(JSON.parse(line));
  }
});
setInterval(() => {}, 1000);
`;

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

interface ToolAnswer {
  isError: boolean;
  text: string;
}

const report: {
  parallel: ToolAnswer[];
  unknownKey: ToolAnswer | null;
  createdHelpers: string[];
  passed: boolean;
  error?: string;
} = { parallel: [], unknownKey: null, createdHelpers: [], passed: false };

await mkdir(join(root, "antigravity", "1.5.20", "bin"), { recursive: true });
await writeFile(fakeAgy, FAKE_AGY, { mode: 0o755 });
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const agents = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: "antigravity",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "antigravity"),
  busyMessageMode: () => "queue",
});
const idle = (agentId: string) =>
  agents
    .listQueue(agentId)
    .deliveries.every((delivery) => !["queued", "starting", "running"].includes(delivery.status));
try {
  await runCauseEffect(agents.initialize());
  const lead = await runCauseEffect(
    agents.createAgent({
      name: "Lead",
      description: "Creates helper agents in parallel.",
      avatarSeed: "lead",
      avatarHue: null,
      provider: "antigravity",
      model: "gemini-flash",
      initialMessage: "Start.",
    }),
  );
  await waitFor("the first turn to end", () => idle(lead.id));
  const receipt = await runCauseEffect(agents.sendMessage({ agentId: lead.id, text: "CREATE-PARALLEL helpers." }));
  assert.ok(receipt.deliveries[0]?.id, "The message has a delivery.");
  const logged = await waitFor(
    "the parallel create_agent answers",
    () => existsSync(callLog) && readFileSync(callLog, "utf8").trim(),
    30_000,
  );
  const answers = JSON.parse(logged.split("\n").at(-1) ?? "{}");
  assert.equal(answers.error, undefined, `The fake Antigravity could not call OpenBot: ${answers.error}`);
  report.parallel = answers.parallel;
  report.unknownKey = answers.unknownKey;
  report.createdHelpers = store
    .list()
    .map((agent) => agent.name)
    .filter((name) => name.startsWith("Helper "))
    .sort();
  assert.equal(report.parallel.length, PARALLEL_AGENTS, "Every parallel call has an answer.");
  assert.ok(
    report.parallel.every((answer) => !answer.isError),
    `Each parallel create_agent call with Antigravity call keys succeeds: ${report.parallel.map((answer) => answer.text).join(" | ")}`,
  );
  assert.deepEqual(
    report.createdHelpers,
    Array.from({ length: PARALLEL_AGENTS }, (_, index) => `Helper ${index}`),
    "Each parallel call creates its agent, and the refused call creates none.",
  );
  assert.ok(report.unknownKey?.isError, "A key that create_agent does not take is still refused.");
  assert.match(
    report.unknownKey?.text ?? "",
    /Remove unsupported profile fields\. create_agent takes only: .* Refused fields: fallbackModels and 1 more\./,
    "The refusal names the refused key.",
  );
  assert.ok(
    !report.unknownKey?.text.includes("ghp_"),
    "The refusal does not show a field name that looks like a secret.",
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
