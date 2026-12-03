import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";

const OUT = resolve(import.meta.dirname, "../.openbot-build/acp-repeated-step-stop-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-acp-repeat-stop-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeAgy = join(root, "antigravity", "1.5.15", "bin", "antigravity");
const REPEAT_STOP = "repeated the same step many times, so OpenBot stopped this turn";
const FAILURE_STOP = "repeated a failed step many times, so OpenBot stopped this turn";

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
const NL = String.fromCharCode(10);
if (process.argv[2] === "--version") { process.stdout.write("1.5.15" + NL); process.exit(0); }
const write = (message) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + NL);
const models = { availableModels: [{ modelId: "gemini-flash", name: "gemini-flash" }], currentModelId: "gemini-flash" };
const THOUGHT = "I need to find the correct tool name for listing local skills by searching for tools.";
const NOTE = "Let me read the next page of the notes to continue the review.";
const POLL_NOTE = "The build is still running, so I will check the output folder again.";
const cancelled = new Set();
let sessions = 0;
let calls = 0;
const pause = () => new Promise((done) => setTimeout(done, 15));
function lastLine(prompt) {
  const text = (prompt ?? []).map((part) => part.text ?? "").join(NL);
  const marks = ["LOOP-TOOL", "LOOP-TEXT", "LOOP-CYCLE", "LOOP-FAIL", "LOOP-STATUS", "SAME-NOTE", "PROGRESS", "POLL", "PLAIN"].map((mark) => [mark, text.lastIndexOf(mark)]);
  return marks.sort((a, b) => b[1] - a[1])[0][1] >= 0 ? marks[0][0] : "PLAIN";
}
function step(mode, index) {
  if (mode === "LOOP-TOOL") return { title: "search_tools", rawInput: { query: "list skill" }, rawOutput: { output: "No match." } };
  if (mode === "LOOP-TEXT") return { title: "search_tools", rawInput: { query: "list skill " + index }, rawOutput: { output: "No match." } };
  if (mode === "LOOP-CYCLE")
    return index % 2
      ? { title: "read", rawInput: { path: "notes.md" }, rawOutput: { output: "Same notes." } }
      : { title: "search_tools", rawInput: { query: "list skill" }, rawOutput: { output: "No match." } };
  if (mode === "LOOP-FAIL") return { title: "websearch", rawInput: {}, failed: "query: Missing key" };
  if (mode === "LOOP-STATUS")
    return index % 2
      ? { title: "src/status.ts", rawInput: { path: "src/status.ts" }, rawOutput: { output: "export const status = 1;" } }
      : { title: "search_tools", rawInput: { query: "list skill" }, rawOutput: { output: "No match." } };
  if (mode === "POLL") return { title: "bash", rawInput: { command: "sleep 5 && ls dist" }, rawOutput: { output: "ls: dist: No such file" } };
  return { title: "read", rawInput: { path: "page-" + index + ".md" }, rawOutput: { output: "Page " + index } };
}
async function prompt(message) {
  const sessionId = message.params.sessionId;
  const mode = lastLine(message.params.prompt);
  const update = (value) => write({ method: "session/update", params: { sessionId, update: value } });
  const steps = mode === "PLAIN" ? 0 : 20;
  for (let index = 0; index < steps; index += 1) {
    if (cancelled.has(sessionId)) break;
    if (mode === "LOOP-TEXT") update({ sessionUpdate: "agent_thought_chunk", content: { type: "text", text: THOUGHT } });
    if (mode === "SAME-NOTE") update({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: NOTE } });
    if (mode === "POLL") update({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: POLL_NOTE } });
    const call = step(mode, index);
    const toolCallId = "call-" + ++calls;
    update({ sessionUpdate: "tool_call", toolCallId, title: call.title, kind: "other", status: "pending", rawInput: call.rawInput });
    await pause();
    if (call.failed)
      update({ sessionUpdate: "tool_call_update", toolCallId, status: "failed", content: [{ type: "content", content: { type: "text", text: call.failed } }] });
    else update({ sessionUpdate: "tool_call_update", toolCallId, status: "completed", rawOutput: call.rawOutput });
    await pause();
  }
  if (cancelled.delete(sessionId)) return write({ id: message.id, result: { stopReason: "cancelled" } });
  update({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "Done." } });
  write({ id: message.id, result: { stopReason: "end_turn" } });
}
function handle(message) {
  const params = message.params ?? {};
  if (message.method === "session/cancel") return cancelled.add(params.sessionId);
  if (message.id === undefined) return;
  if (message.method === "initialize")
    return write({ id: message.id, result: { protocolVersion: 1, authMethods: [], agentCapabilities: { loadSession: true, sessionCapabilities: { resume: {} } } } });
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

const cases = [
  { mode: "LOOP-TOOL", stop: REPEAT_STOP },
  { mode: "LOOP-CYCLE", stop: REPEAT_STOP },
  { mode: "LOOP-TEXT", stop: REPEAT_STOP },
  { mode: "LOOP-FAIL", stop: FAILURE_STOP },
  { mode: "LOOP-STATUS", stop: REPEAT_STOP },
  { mode: "SAME-NOTE", stop: null },
  { mode: "PROGRESS", stop: null },
  { mode: "POLL", stop: null },
] as const;

const report: {
  cases: { mode: string; stopped: boolean; finished: boolean; nextMessageCompleted: boolean }[];
  passed: boolean;
  error?: string;
} = { cases: [], passed: false };

await mkdir(join(root, "antigravity", "1.5.15", "bin"), { recursive: true });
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
const deliveryStatus = (deliveryId: string) => mailbox.getDelivery(deliveryId)?.delivery.status;
const ended = (deliveryId: string) => ["completed", "failed", "interrupted"].includes(deliveryStatus(deliveryId) ?? "");
const idle = (agentId: string) =>
  agents
    .listQueue(agentId)
    .deliveries.every((delivery) => !["queued", "starting", "running"].includes(delivery.status));
const send = async (agentId: string, text: string) => {
  const receipt = await runCauseEffect(agents.sendMessage({ agentId, text }));
  const deliveryId = receipt.deliveries[0]?.id;
  assert.ok(deliveryId, "The message has a delivery.");
  await waitFor(`the turn for ${text}`, () => ended(deliveryId) && idle(agentId), 30_000);
  return deliveryId;
};
try {
  await runCauseEffect(agents.initialize());
  for (const [index, item] of cases.entries()) {
    const agent = await runCauseEffect(
      agents.createAgent({
        name: `Repeat ${index + 1}`,
        description: "Checks the stop of an ACP turn that repeats the same step.",
        avatarSeed: `repeat-${index + 1}`,
        avatarHue: null,
        provider: "antigravity",
        model: "gemini-flash",
        initialMessage: "Start.",
      }),
    );
    await waitFor("the first turn to end", () => idle(agent.id));
    const deliveryId = await send(agent.id, `Run ${item.mode}.`);
    const error = mailbox.getDelivery(deliveryId)?.delivery.error ?? null;
    const stopped = item.stop !== null && error?.includes(item.stop) === true;
    const finished = deliveryStatus(deliveryId) === "completed";
    const next = await send(agent.id, "PLAIN: say done.");
    report.cases.push({
      mode: item.mode,
      stopped,
      finished,
      nextMessageCompleted: deliveryStatus(next) === "completed",
    });
    assert.equal(stopped, item.stop !== null, `${item.mode}: the stop message shows only for a loop.`);
    assert.equal(finished, item.stop === null, `${item.mode}: a turn with progress finishes.`);
    assert.equal(deliveryStatus(next), "completed", `${item.mode}: the next message completes.`);
  }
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
