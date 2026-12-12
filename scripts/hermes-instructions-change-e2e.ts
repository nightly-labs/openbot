import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, join, resolve } from "node:path";
import { AGENT_PROVIDERS } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { readJsonl } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/hermes-instructions-change-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-hermes-instructions-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const bin = join(root, "bin");
const promptLog = join(bin, "prompts.jsonl");
const release = join(bin, "release");

process.env.HOME = home;
process.env.HERMES_HOME = join(home, ".hermes");
process.env.PATH = `${bin}${delimiter}${process.env.PATH ?? ""}`;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

const FAKE_HERMES = `#!/usr/bin/env node
const fs = require("node:fs");
const path = require("node:path");
const NL = String.fromCharCode(10);
if (process.argv.includes("--version")) { process.stdout.write("Hermes Agent v0.23.6" + NL); process.exit(0); }
const log = path.join(__dirname, "prompts.jsonl");
const release = path.join(__dirname, "release");
const write = (message) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + NL);
const models = { availableModels: [{ modelId: "scripted", name: "scripted" }], currentModelId: "scripted" };
const rules = new Map();
let opened = 0;
const readRules = (cwd) => { try { return fs.readFileSync(path.join(cwd, "AGENTS.md"), "utf8").trim(); } catch { return null; } };
const promptText = (prompt) => (prompt ?? []).map((part) => part.text ?? "").join(" ");
function answer(message, sessionId, text) {
  const loaded = rules.get(sessionId) ?? null;
  fs.appendFileSync(log, JSON.stringify({ sessionId, text, rules: loaded }) + NL);
  write({ method: "session/update", params: { sessionId, update: { sessionUpdate: "agent_message_chunk", content: { type: "text", text: "Rules: " + loaded } } } });
  write({ id: message.id, result: { stopReason: "end_turn" } });
}
function handle(message) {
  const params = message.params ?? {};
  if (message.id === undefined) return;
  if (message.method === "initialize")
    return write({ id: message.id, result: { protocolVersion: 1, authMethods: [], agentInfo: { name: "hermes-agent", version: "0.23.6" }, agentCapabilities: { loadSession: true, sessionCapabilities: { resume: {} } } } });
  if (message.method === "session/new") {
    const sessionId = "hermes-" + process.pid + "-" + ++opened;
    rules.set(sessionId, readRules(params.cwd));
    return write({ id: message.id, result: { sessionId, models } });
  }
  if (message.method === "session/resume" || message.method === "session/load")
    return write({ id: message.id, result: { sessionId: params.sessionId, models } });
  if (message.method === "session/prompt") {
    const text = promptText(params.prompt);
    if (!text.includes("HOLD")) return answer(message, params.sessionId, text);
    const timer = setInterval(() => {
      if (!fs.existsSync(release)) return;
      clearInterval(timer);
      answer(message, params.sessionId, text);
    }, 20);
    return;
  }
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

interface Prompt {
  sessionId: string;
  text: string;
  rules: string | null;
}

async function waitFor<T>(label: string, read: () => Promise<T | null | undefined | false>, timeoutMs = 20_000) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = await read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

const prompts = () => readJsonl<Prompt>(promptLog);

const promptWith = (marker: string) => async () => (await prompts()).find((prompt) => prompt.text.includes(marker));

const report: {
  prompts?: Prompt[];
  passed: boolean;
  error?: string;
} = { passed: false };

await mkdir(bin, { recursive: true });
await writeFile(join(bin, "hermes"), FAKE_HERMES, { mode: 0o755 });
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const agents = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: "hermes",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "hermes"),
  busyMessageMode: () => "queue",
});
const idle = (agentId: string) =>
  agents
    .listQueue(agentId)
    .deliveries.every((delivery) => !["queued", "starting", "running"].includes(delivery.status));

try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Tracker",
      description: "Follows the rules in its instruction file.",
      avatarSeed: "tracker",
      avatarHue: null,
      provider: "hermes",
      model: "scripted",
      initialMessage: "START",
    }),
  );
  const rulesFile = join(agent.workspacePath, "AGENTS.md");
  const send = (text: string) => runCauseEffect(agents.sendMessage({ agentId: agent.id, text }));
  await waitFor("the first turn", promptWith("START"));
  await waitFor("the agent to be idle", async () => idle(agent.id));

  await writeFile(rulesFile, "RULES-ONE\n");
  await send("FIRST");
  const first = await waitFor("the first message", promptWith("FIRST"));
  await waitFor("the agent to be idle", async () => idle(agent.id));
  await send("SAME");
  const same = await waitFor("the message with the same rules", promptWith("SAME"));
  assert.equal(first.rules, "RULES-ONE", "A new Hermes session reads the instruction file.");
  assert.equal(same.sessionId, first.sessionId, "Unchanged instructions keep the Hermes session.");

  await waitFor("the agent to be idle", async () => idle(agent.id));
  await writeFile(rulesFile, "RULES-TWO\n");
  await send("EDITED");
  const edited = await waitFor("the message after the edit", promptWith("EDITED"));
  assert.notEqual(edited.sessionId, first.sessionId, "Changed instructions start a new Hermes session.");
  assert.equal(edited.rules, "RULES-TWO", "The next message follows the changed instructions.");

  await waitFor("the agent to be idle", async () => idle(agent.id));
  await send("HOLD");
  await waitFor(
    "the held turn to start",
    async () => (await runCauseEffect(agents.readConversation(agent.id))).activeTurnId,
  );
  await writeFile(rulesFile, "RULES-THREE\n");
  await send("QUEUED");
  await writeFile(release, "");
  const held = await waitFor("the held turn", promptWith("HOLD"));
  const queued = await waitFor("the queued message", promptWith("QUEUED"));
  await waitFor("the agent to be idle", async () => idle(agent.id));
  assert.equal(held.sessionId, edited.sessionId, "A running turn keeps its Hermes session.");
  assert.equal(held.rules, "RULES-TWO", "A running turn keeps the instructions it started with.");
  assert.notEqual(queued.sessionId, held.sessionId, "The next message after the turn starts a new session.");
  assert.equal(queued.rules, "RULES-THREE", "The next message follows the instructions changed during the turn.");
  const deliveries = agents.listQueue(agent.id).deliveries;
  assert.ok(
    deliveries.every((delivery) => delivery.status === "completed"),
    `Every message completes: ${deliveries.map((delivery) => delivery.status).join(", ")}`,
  );
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  report.prompts = await prompts();
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
  if (!report.passed) process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
