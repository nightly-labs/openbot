import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";

const OUT = resolve(import.meta.dirname, "../.openbot-build/opencode-json-tool-call-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-opencode-json-tool-call-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeOpenCode = join(root, "opencode");

process.env.HOME = home;
process.env.OPENBOT_OPENCODE_PATH = fakeOpenCode;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

const JSON_CALL = '{"function":"websearch","arguments":{"query":"Any work updates today?"}}';
const JSON_DATA = '{"name":"Alice","age":3}';

const FAKE_OPENCODE = `#!/usr/bin/env node
const NL = String.fromCharCode(10);
if (process.argv.includes("--version")) { process.stdout.write("2.3.0" + NL); process.exit(0); }
const write = (message) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + NL);
const MODEL = "opencode/big-pickle";
const setup = (sessionId) => ({ sessionId, models: { availableModels: [{ modelId: MODEL, name: "Big Pickle" }], currentModelId: MODEL } });
const chunk = (sessionId, text) => write({ method: "session/update", params: { sessionId, update: { sessionUpdate: "agent_message_chunk", content: { type: "text", text } } } });
const answers = { "JSON call": ${JSON.stringify(JSON_CALL)}, "JSON data": ${JSON.stringify(JSON_DATA)} };
function handle(message) {
  const params = message.params ?? {};
  const text = (params.prompt ?? []).map((part) => part.text ?? "").join(" ");
  if (message.id === undefined) return;
  if (message.method === "initialize")
    return write({ id: message.id, result: { protocolVersion: 1, authMethods: [], agentCapabilities: { loadSession: true, sessionCapabilities: { list: {}, resume: {} } } } });
  if (message.method === "session/new") return write({ id: message.id, result: setup("ses-" + process.pid) });
  if (message.method === "session/resume" || message.method === "session/load") return write({ id: message.id, result: setup(params.sessionId) });
  if (message.method === "session/list") return write({ id: message.id, result: { sessions: [] } });
  if (message.method === "session/prompt") {
    const key = Object.keys(answers).filter((name) => text.includes(name + " message")).pop();
    const answer = key ? answers[key] : "Done.";
    const third = Math.ceil(answer.length / 3);
    for (let at = 0; at < answer.length; at += third) chunk(params.sessionId, answer.slice(at, at + third));
    return setTimeout(() => write({ id: message.id, result: { stopReason: "end_turn" } }), 50);
  }
  write({ id: message.id, result: {} });
}
let buffer = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (data) => {
  buffer += data;
  let index;
  while ((index = buffer.indexOf(NL)) >= 0) {
    const line = buffer.slice(0, index);
    buffer = buffer.slice(index + 1);
    if (line.trim()) handle(JSON.parse(line));
  }
});
setInterval(() => {}, 1000);
`;

interface TurnResult {
  status: string;
  error: string | null;
  shownErrors: string[];
  streamed: string;
  answers: string[];
}

interface Report {
  passed: boolean;
  jsonCall?: TurnResult;
  jsonData?: TurnResult;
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

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 30_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

await writeFile(fakeOpenCode, FAKE_OPENCODE, { mode: 0o755 });
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const agents = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: "opencode",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "opencode"),
});

const shownErrors: string[] = [];
let streamed = "";
agents.on("event", (event) => {
  if (event.type === "error") shownErrors.push(event.message);
  if (event.type === "conversation-delta") streamed += event.delta;
});

const settled = (agentId: string) =>
  !agents.listQueue(agentId).deliveries.some((delivery) => ["queued", "starting", "running"].includes(delivery.status));

async function turn(agentId: string, text: string): Promise<TurnResult> {
  shownErrors.length = 0;
  streamed = "";
  await runCauseEffect(agents.sendMessage({ agentId, text }));
  const delivery = await waitFor(
    text,
    () =>
      settled(agentId) &&
      agents
        .listQueue(agentId)
        .deliveries.find((entry) => entry.text === text && ["completed", "failed"].includes(entry.status)),
  );
  const conversation = await runCauseEffect(agents.readConversation(agentId));
  const answers = conversation.messages
    .filter((message) => message.author === "assistant" && message.itemType !== "commentary")
    .map((message) => message.text);
  return { status: delivery.status, error: delivery.error ?? null, shownErrors: [...shownErrors], streamed, answers };
}

try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "JSON tool call",
      description: "Checks an OpenCode answer that is a tool call written as JSON.",
      avatarSeed: "json-tool-call",
      avatarHue: null,
      initialMessage: "First message.",
    }),
  );
  await waitFor("the first turn to end", () => settled(agent.id) && agents.listQueue(agent.id).deliveries.length > 0);

  const expected = sourceText("error.provider.opencodeToolCallsAsText");
  report.jsonCall = await turn(agent.id, "JSON call message.");
  report.jsonData = await turn(agent.id, "JSON data message.");
  const leaked = (text: string) => text.includes('"websearch"');
  report.passed =
    report.jsonCall.status === "failed" &&
    report.jsonCall.shownErrors.includes(expected) &&
    !leaked(report.jsonCall.streamed) &&
    !report.jsonCall.answers.some(leaked) &&
    report.jsonData.status === "completed" &&
    report.jsonData.shownErrors.length === 0 &&
    report.jsonData.answers.includes(JSON_DATA);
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
