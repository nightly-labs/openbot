import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type ConversationMessage, defaultProviderModel } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import type { AgentClient, DiagnosticOrigin } from "../src/backend/agent-client";
import type { ClaudeCliInfo } from "../src/backend/cli";
import type { AppServerNotification, AppServerRequest, RequestId, ResponseDecoder } from "../src/backend/protocol";
import { providerSync } from "../src/backend/provider-client-effects";
import type { ReadProviderHistory } from "../src/backend/provider-history";

const OUT = resolve(import.meta.dirname, "../.openbot-build/claude-classic-steer-answer-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-claude-classic-steer-answer-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const claudeConfig = join(home, ".claude");
const projectsDir = join(claudeConfig, "projects", "stand-in");
const holdMarker = join(root, "holding");
const claudeExecutable = join(root, "claude");
const CLAUDE_MODEL = defaultProviderModel("claude");
const TASK = "steer-answer-task: write the report.";
const PLAIN_TASK = "plain-task: write the summary.";
const STEERED_MESSAGE = "Is the setting on in this screenshot?";
const NOTE_BEFORE = "I will read the project files first.";
const STEER_ANSWER = "Yes, the screenshot shows that the setting is on.";
const NOTE_LATER = "Now I write the last part of the report.";
const FINAL_ANSWER = "The report is done.";
const PLAIN_NOTE = "I will collect the numbers first.";
const PLAIN_ANSWER = "The summary is done.";
const NOTES = [NOTE_BEFORE, STEER_ANSWER, NOTE_LATER];

process.env.HOME = home;
process.env.OPENBOT_CLAUDE_PATH = claudeExecutable;
process.env.CLAUDE_CONFIG_DIR = claudeConfig;
mkdirSync(projectsDir, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { ClaudeAgentClient } = await import("../src/backend/claude-client");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");
const { projectChatMessages } = await import("../apps/mobile/src/features/chat/model/chat-messages");
const DESKTOP_PROJECTION_MODULE = "../src/renderer/src/app-message-projection";
const DESKTOP_NARRATION_MODULE = "../src/renderer/src/features/conversation/narration-rows";

interface DesktopRow {
  kind: string;
  id: string;
  author: string;
  body: string;
}

interface DesktopProjectionModule {
  toAgentMessages(messages: readonly ConversationMessage[]): DesktopRow[];
}

interface DesktopNarrationModule {
  naturalThreadRows(messages: readonly DesktopRow[], provider: "claude", held: () => boolean): DesktopRow[];
  classicThreadRows(messages: readonly DesktopRow[], provider: "claude"): DesktopRow[];
}

const { toAgentMessages }: DesktopProjectionModule = await import(DESKTOP_PROJECTION_MODULE);
const { naturalThreadRows, classicThreadRows }: DesktopNarrationModule = await import(DESKTOP_NARRATION_MODULE);

const STAND_IN_CLAUDE = `#!${process.execPath}
const fs = require("node:fs");
const { join } = require("node:path");
const { randomUUID } = require("node:crypto");
const args = process.argv.slice(2);
if (args.includes("--version")) {
  process.stdout.write("2.1.348 (Claude Code)\\n");
  process.exit(0);
}
const option = (name) => {
  const index = args.findIndex((arg) => arg === name || arg.startsWith(name + "="));
  if (index < 0) return null;
  return args[index] === name ? (args[index + 1] ?? null) : args[index].slice(name.length + 1);
};
const sessionId = option("--resume") ?? option("--session-id") ?? randomUUID();
const transcript = join(${JSON.stringify(projectsDir)}, sessionId + ".jsonl");
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
let parentUuid = null;
const save = (entry) => {
  fs.appendFileSync(transcript, JSON.stringify({ ...entry, parentUuid, sessionId, timestamp: new Date().toISOString(), isSidechain: false }) + "\\n");
  parentUuid = entry.uuid;
};
const frame = (message) => ({ ...message, parent_tool_use_id: null, session_id: sessionId });
const startOf = (block) =>
  block.type === "text" ? { type: "text", text: "" } : { type: "tool_use", id: block.id, name: block.name, input: {} };
const streamReply = (message, blocks, stopReason) => {
  const id = "msg_" + randomUUID();
  const event = (value) => write(frame({ type: "stream_event", uuid: randomUUID(), user_message_uuid: message.uuid,
    user_message_uuids: [message.uuid], event: value }));
  event({ type: "message_start", message: { id, type: "message", role: "assistant", content: [] } });
  blocks.forEach((block, index) => {
    event({ type: "content_block_start", index, content_block: startOf(block) });
    if (block.type === "text") event({ type: "content_block_delta", index, delta: { type: "text_delta", text: block.text } });
    event({ type: "content_block_stop", index });
    const uuid = randomUUID();
    const reply = { id, type: "message", role: "assistant", model: ${JSON.stringify(CLAUDE_MODEL)}, content: [block],
      stop_reason: null, usage: { input_tokens: 1, output_tokens: 1 } };
    save({ type: "assistant", uuid, message: reply });
    write(frame({ type: "assistant", uuid, message: reply, user_message_uuid: message.uuid }));
  });
  event({ type: "message_delta", delta: { stop_reason: stopReason }, usage: { output_tokens: 1 } });
  event({ type: "message_stop" });
};
const toolResult = (toolUseId) => {
  const uuid = randomUUID();
  const reply = { role: "user", content: [{ type: "tool_result", tool_use_id: toolUseId, content: "ok" }] };
  save({ type: "user", uuid, message: reply });
  write(frame({ type: "user", uuid, message: reply }));
};
const result = (messages, text) =>
  write(frame({ type: "result", subtype: "success", is_error: false, result: text, uuid: randomUUID(),
    user_message_uuid: messages[0].uuid, user_message_uuids: messages.map((message) => message.uuid),
    terminal_reason: "completed", duration_ms: 1, duration_api_ms: 1, num_turns: 1, total_cost_usd: 0,
    usage: { input_tokens: 1, output_tokens: 1 }, permission_denials: [] }));
const tool = (id) => ({ type: "tool_use", id, name: "Bash", input: { command: "true" } });
let held = null;
const turn = (message) => {
  save({ type: "user", uuid: message.uuid, message: message.message });
  const text = JSON.stringify(message.message);
  if (held) {
    const task = held;
    held = null;
    toolResult("toolu_read");
    streamReply(message, [{ type: "text", text: ${JSON.stringify(STEER_ANSWER)} }, tool("toolu_check")], "tool_use");
    toolResult("toolu_check");
    streamReply(message, [{ type: "text", text: ${JSON.stringify(NOTE_LATER)} }, tool("toolu_write")], "tool_use");
    toolResult("toolu_write");
    streamReply(message, [{ type: "text", text: ${JSON.stringify(FINAL_ANSWER)} }], "end_turn");
    result([task, message], ${JSON.stringify(FINAL_ANSWER)});
    return;
  }
  if (text.includes("steer-answer-task")) {
    streamReply(message, [{ type: "text", text: ${JSON.stringify(NOTE_BEFORE)} }, tool("toolu_read")], "tool_use");
    held = message;
    fs.writeFileSync(${JSON.stringify(holdMarker)}, message.uuid);
    return;
  }
  if (text.includes("plain-task")) {
    streamReply(message, [{ type: "text", text: ${JSON.stringify(PLAIN_NOTE)} }, tool("toolu_count")], "tool_use");
    toolResult("toolu_count");
    streamReply(message, [{ type: "text", text: ${JSON.stringify(PLAIN_ANSWER)} }], "end_turn");
    result([message], ${JSON.stringify(PLAIN_ANSWER)});
    return;
  }
  streamReply(message, [{ type: "text", text: "Done." }], "end_turn");
  result([message], "Done.");
};
let buffer = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  let newline = buffer.indexOf("\\n");
  while (newline >= 0) {
    const line = buffer.slice(0, newline).trim();
    buffer = buffer.slice(newline + 1);
    newline = buffer.indexOf("\\n");
    if (!line) continue;
    const message = JSON.parse(line);
    if (message.type === "control_request")
      write({ type: "control_response", response: { subtype: "success", request_id: message.request_id, response: {} } });
    else if (message.type === "user") turn(message);
  }
});
process.stdin.on("end", () => process.exit(0));
`;

interface ClientEvents {
  notification: [notification: AppServerNotification];
  request: [request: AppServerRequest];
  exit: [error: Error];
  diagnostic: [message: string, origin?: DiagnosticOrigin];
}

class ClaudeStandIn extends EventEmitter<ClientEvents> implements AgentClient {
  readonly provider = "claude";
  readonly contextCompaction = "native";
  readonly #real: InstanceType<typeof ClaudeAgentClient>;
  readonly readHistory: ReadProviderHistory;

  constructor(cli: ClaudeCliInfo) {
    super();
    this.#real = new ClaudeAgentClient(cli);
    this.readHistory = this.#real.readHistory;
    this.#real.on("notification", (notification) => this.emit("notification", notification));
    this.#real.on("request", (request) => this.emit("request", request));
    this.#real.on("diagnostic", (message) => this.emit("diagnostic", message));
    this.#real.on("exit", (error) => this.emit("exit", error));
  }

  get running(): boolean {
    return this.#real.running;
  }

  start(): void {
    this.#real.start();
  }

  stop() {
    return this.#real.stop();
  }

  canReleaseProcess = () => this.#real.canReleaseProcess();

  holdsBackgroundWork(externalThreadId: string) {
    return this.#real.holdsBackgroundWork(externalThreadId);
  }

  wakesAfterBackgroundWork(externalThreadId: string) {
    return this.#real.wakesAfterBackgroundWork(externalThreadId);
  }

  releaseThread(externalThreadId: string) {
    return this.#real.releaseThread(externalThreadId);
  }

  releaseIdleThreads() {
    return this.#real.releaseIdleThreads();
  }

  request<T>(method: string, params: unknown, decoder: ResponseDecoder<T>, timeoutMs?: number) {
    if (!this.#real.running) return this.#real.request(method, params, decoder, timeoutMs);
    switch (method) {
      case "account/read":
        return providerSync(() => decoder({ account: { type: "claude", email: "claude@example.com" } }));
      case "account/rateLimits/read":
        return providerSync(() => decoder({ rateLimits: null, rateLimitsByLimitId: null }));
      case "model/list":
        return providerSync(() => decoder({ data: [{ model: CLAUDE_MODEL, displayName: "Claude" }] }));
      default:
        return this.#real.request(method, params, decoder, timeoutMs);
    }
  }

  notify(): void {
    this.#real.notify();
  }

  respond(id: RequestId, result: unknown): void {
    this.#real.respond(id, result);
  }

  respondError(id: RequestId, error: Parameters<AgentClient["respondError"]>[1]): void {
    this.#real.respondError(id, error);
  }
}

interface ShownRows {
  desktop: string[];
  phone: string[];
}

interface CaseReport {
  stored: { author: string; itemType: string | null; text: string; steered: boolean }[];
  classic: ShownRows;
  natural: ShownRows;
}

const report: { cases: Record<string, CaseReport>; passed: boolean; error?: string } = { cases: {}, passed: false };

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

const SHOWN_TEXTS = new Set([TASK, PLAIN_TASK, STEERED_MESSAGE, PLAIN_NOTE, PLAIN_ANSWER, FINAL_ANSWER, ...NOTES]);

function shownRows(messages: ConversationMessage[], style: "natural" | "classic"): ShownRows {
  const desktopRows =
    style === "natural"
      ? naturalThreadRows(toAgentMessages(messages), "claude", () => false)
      : classicThreadRows(toAgentMessages(messages), "claude");
  const phoneRows = projectChatMessages(
    messages,
    null,
    null,
    style === "natural" ? { provider: () => "claude" } : undefined,
  );
  return {
    desktop: desktopRows.flatMap((row) => (row.kind === "text" && SHOWN_TEXTS.has(row.body) ? [row.body] : [])),
    phone: phoneRows.flatMap((row) => (row.kind === "message" && SHOWN_TEXTS.has(row.body) ? [row.body] : [])),
  };
}

await writeFile(claudeExecutable, STAND_IN_CLAUDE, { mode: 0o755 });
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const agents = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: "claude",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "claude"),
  busyMessageMode: () => "steer",
  clientFactory: (_provider, cli) => new ClaudeStandIn(cli),
});
const idle = (agentId: string) =>
  !agents.listQueue(agentId).deliveries.some((delivery) => ["queued", "starting", "running"].includes(delivery.status));

try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Steer answer",
      description: "Checks where the answer to a message sent during a turn shows.",
      avatarSeed: "steer-answer",
      avatarHue: null,
      initialMessage: "First message.",
      provider: "claude",
      model: CLAUDE_MODEL,
    }),
  );
  await waitFor("the first turn to end", () => idle(agent.id));
  const threadId = store.list().find((item) => item.id === agent.id)?.threadId;
  if (!threadId) throw new Error("The agent has no chat thread.");
  const turnMessages = (text: string) => {
    const shown = database.readConversationPage(agent.id, threadId, { type: "latest" }, 200).messages;
    return shown.slice(shown.findLastIndex((message) => message.author === "user" && message.text === text));
  };
  const caseReport = (messages: ConversationMessage[]): CaseReport => ({
    stored: messages
      .filter((message) => SHOWN_TEXTS.has(message.text))
      .map((message) => ({
        author: message.author,
        itemType: message.itemType ?? null,
        text: message.text,
        steered: message.steered === true,
      })),
    classic: shownRows(messages, "classic"),
    natural: shownRows(messages, "natural"),
  });

  await runCauseEffect(agents.sendMessage({ agentId: agent.id, text: TASK }));
  await waitFor("the stand-in to run its first tool step", () => existsSync(holdMarker));
  await runCauseEffect(agents.sendMessage({ agentId: agent.id, text: STEERED_MESSAGE }));
  await waitFor("the steered turn to end", () => {
    const messages = turnMessages(TASK);
    return messages.some((message) => message.text === FINAL_ANSWER) && idle(agent.id) ? messages : null;
  });
  const steered = caseReport(turnMessages(TASK));
  report.cases.steered = steered;
  assert.ok(
    steered.stored.some((message) => message.text === STEERED_MESSAGE && message.steered),
    "The message joins the running turn as a steer.",
  );
  assert.ok(
    NOTES.every((note) => steered.stored.some((message) => message.text === note && message.itemType === "commentary")),
    "Claude's text before each tool step is stored as a step note.",
  );
  const classicOrder = [TASK, STEERED_MESSAGE, STEER_ANSWER, FINAL_ANSWER];
  assert.deepEqual(
    steered.classic.desktop,
    classicOrder,
    "Classic on the desktop shows the answer to the steer under it, and no other step note.",
  );
  assert.deepEqual(
    steered.classic.phone,
    classicOrder,
    "Classic on the phone shows the answer to the steer under it, and no other step note.",
  );
  const naturalOrder = [TASK, NOTE_BEFORE, STEERED_MESSAGE, STEER_ANSWER, NOTE_LATER, FINAL_ANSWER];
  assert.deepEqual(steered.natural.desktop, naturalOrder, "Natural on the desktop keeps every step note.");
  assert.deepEqual(steered.natural.phone, naturalOrder, "Natural on the phone keeps every step note.");

  await runCauseEffect(agents.sendMessage({ agentId: agent.id, text: PLAIN_TASK }));
  await waitFor("the plain turn to end", () => {
    const messages = turnMessages(PLAIN_TASK);
    return messages.some((message) => message.text === PLAIN_ANSWER) && idle(agent.id) ? messages : null;
  });
  const plain = caseReport(turnMessages(PLAIN_TASK));
  report.cases.plain = plain;
  assert.deepEqual(plain.classic.desktop, [PLAIN_TASK, PLAIN_ANSWER], "Classic on the desktop shows no step note.");
  assert.deepEqual(plain.classic.phone, [PLAIN_TASK, PLAIN_ANSWER], "Classic on the phone shows no step note.");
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
