import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  AGENT_PROVIDERS,
  type AgentEvent,
  type AgentPromptQuestion,
  defaultProviderModel,
} from "@openbot/contracts/ipc";
import { keepWholePrompts, withWholePromptText } from "@openbot/team-client/runtime-attention";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import type { AgentClient, DiagnosticOrigin } from "../src/backend/agent-client";
import type { ClaudeCliInfo } from "../src/backend/cli";
import type { AppServerNotification, AppServerRequest, RequestId, ResponseDecoder } from "../src/backend/protocol";
import { providerSync } from "../src/backend/provider-client-effects";
import type { ReadProviderHistory } from "../src/backend/provider-history";
import {
  attentionKey,
  reconcileAttentionPrompts,
  withListedPrompts,
} from "../src/renderer/src/features/agents/agent-runtime-snapshot";
import { messagePromptRequestKey, promptRequestKey } from "../src/renderer/src/features/conversation/conversation-keys";

const OUT = resolve(import.meta.dirname, "../.openbot-build/question-steer-order-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-question-steer-order-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const claudeConfig = join(home, ".claude");
const askTrigger = join(root, "ask");
const asking = join(root, "asking");
const standInLog = join(root, "stand-in.jsonl");
const claudeExecutable = join(root, "claude");
const CLAUDE_MODEL = defaultProviderModel("claude");
const QUESTION = [
  "I found three pets that fit the flat, and I can bring home only one of them this week.",
  '1. "Cat" sleeps most of the day and needs a small box near the window.',
  '2. "Dog" needs a walk two times each day, a big bed and some toys to play with in the garden.',
  '3. "Fish" needs a clean tank and food one time each day. Which pet do you like?',
].join(" ");
const THIRD_ITEM = '3. "Fish" needs a clean tank';
const DOG_DESCRIPTION =
  `Choose Dog, ${"and plan a long walk in the morning and a short walk in the evening ".repeat(3)}`.trim();
const MESSAGE = "Please list three launch risks.";
const ANSWER = "Here are three launch risks.";
const NO_MESSAGE_ANSWER = "You did not pick a pet. I wait for your new message.";
const SHOWN_ORDER = [`Question: ${QUESTION}`, MESSAGE, ANSWER];
const SCRIPT_MESSAGE = "The nightly build finished.";
const SCRIPT_ANSWER = "I read the build result.";

process.env.HOME = home;
process.env.OPENBOT_CLAUDE_PATH = claudeExecutable;
process.env.CLAUDE_CONFIG_DIR = claudeConfig;
mkdirSync(claudeConfig, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { ClaudeAgentClient } = await import("../src/backend/claude-client");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

const STAND_IN_CLAUDE = `#!${process.execPath}
const fs = require("node:fs");
const { randomUUID } = require("node:crypto");
const args = process.argv.slice(2);
if (args.includes("--version")) {
  process.stdout.write("2.1.302 (Claude Code)\\n");
  process.exit(0);
}
const option = (name) => {
  const index = args.findIndex((arg) => arg === name || arg.startsWith(name + "="));
  if (index < 0) return null;
  return args[index] === name ? (args[index + 1] ?? null) : args[index].slice(name.length + 1);
};
const sessionId = option("--resume") ?? option("--session-id") ?? randomUUID();
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const log = (event) => fs.appendFileSync(${JSON.stringify(standInLog)}, JSON.stringify({ event }) + "\\n");
const frame = (message) => ({ ...message, parent_tool_use_id: null, session_id: sessionId });
const assistant = (content, extra = {}) =>
  write(frame({ type: "assistant", uuid: randomUUID(), ...extra, message: { id: "msg_" + randomUUID(), type: "message",
    role: "assistant", model: ${JSON.stringify(CLAUDE_MODEL)}, content, stop_reason: null,
    usage: { input_tokens: 1, output_tokens: 1 } } }));
const result = (text) =>
  write(frame({ type: "result", subtype: "success", is_error: false, result: text, uuid: randomUUID(),
    duration_ms: 1, duration_api_ms: 1, num_turns: 1, total_cost_usd: 0, usage: { input_tokens: 1, output_tokens: 1 },
    permission_denials: [] }));
const answerMessage = (message, text) => {
  write(frame({ type: "stream_event", uuid: randomUUID(), user_message_uuid: message.uuid, user_message_uuids: [message.uuid],
    event: { type: "message_start", message: { id: "msg_" + message.uuid, type: "message", role: "assistant", content: [] } } }));
  assistant([{ type: "text", text }], { user_message_uuid: message.uuid });
  result(text);
};
let question = null;
let queued = [];
setInterval(() => {
  if (question || !fs.existsSync(${JSON.stringify(askTrigger)})) return;
  fs.rmSync(${JSON.stringify(askTrigger)});
  const toolUseId = "toolu_" + randomUUID().replaceAll("-", "");
  const input = { questions: [{ question: ${JSON.stringify(QUESTION)}, header: "Pet", multiSelect: false,
    options: [{ label: "Cat", description: "Choose Cat" }, { label: "Dog", description: ${JSON.stringify(DOG_DESCRIPTION)} }] }] };
  assistant([{ type: "tool_use", id: toolUseId, name: "AskUserQuestion", input }]);
  question = "req_" + randomUUID();
  write({ type: "control_request", request_id: question,
    request: { subtype: "can_use_tool", tool_name: "AskUserQuestion", input, tool_use_id: toolUseId } });
  fs.writeFileSync(${JSON.stringify(asking)}, question);
}, 25).unref();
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
    if (message.type === "control_request") {
      write({ type: "control_response", response: { subtype: "success", request_id: message.request_id, response: {} } });
    } else if (message.type === "control_response" && question && message.response?.request_id === question) {
      log("question-result");
      question = null;
      const text = queued.length > 0 ? ${JSON.stringify(ANSWER)} : ${JSON.stringify(NO_MESSAGE_ANSWER)};
      assistant([{ type: "text", text }]);
      result(text);
      queued = [];
    } else if (message.type === "user") {
      if (question) {
        log(message.priority === "now" ? "message-during-question-stops-it" : "message-during-question");
        queued.push(message);
      } else if (JSON.stringify(message.message).includes(${JSON.stringify(MESSAGE)})) {
        log("message-after-question");
        answerMessage(message, ${JSON.stringify(ANSWER)});
      } else if (JSON.stringify(message.message).includes(${JSON.stringify(SCRIPT_MESSAGE)})) {
        log("script-after-question");
        answerMessage(message, ${JSON.stringify(SCRIPT_ANSWER)});
      } else answerMessage(message, "Started.");
    }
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

type PromptEvent = Extract<AgentEvent, { type: "prompt" }>;

interface ShownText {
  question: number;
  description: number;
  hasThirdItem: boolean;
}

const report: {
  fullText?: Record<string, ShownText>;
  standInEvents?: string[];
  questionTurnId?: string;
  messageTurnId?: string | null;
  shownLive?: string[];
  shownStored?: string[];
  scriptDuringQuestion?: {
    openAfterScript: number;
    statusWhileAsking: string | null;
    standInEvents: string[];
  };
  passed: boolean;
  error?: string;
} = { passed: false };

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

async function waitFor<T>(
  label: string,
  read: () => Promise<T | null | undefined | false> | T | null | undefined | false,
  timeoutMs = 20_000,
): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = await read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

const standInEvents = () =>
  existsSync(standInLog)
    ? readFileSync(standInLog, "utf8")
        .trim()
        .split("\n")
        .map((line) => String(JSON.parse(line).event))
    : [];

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
const shownText = (questions: readonly AgentPromptQuestion[]): ShownText => {
  const question = questions[0];
  assert.ok(question, "The prompt has a question.");
  return {
    question: question.question.length,
    description: question.options?.find((option) => option.label === "Dog")?.description.length ?? 0,
    hasThirdItem: question.question.includes(THIRD_ITEM),
  };
};
const whole: ShownText = { question: QUESTION.length, description: DOG_DESCRIPTION.length, hasThirdItem: true };
let liveEvent: PromptEvent | undefined;
agents.on("event", (event) => {
  if (event.type === "prompt") liveEvent = event;
});
const checked = (text: string) => SHOWN_ORDER.find((shown) => text.startsWith(shown));
try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Question steer",
      description: "Checks a message sent while a question waits.",
      avatarSeed: "question-steer",
      avatarHue: null,
      initialMessage: "Start.",
      provider: "claude",
      model: CLAUDE_MODEL,
    }),
  );
  const threadId = store.list().find((item) => item.id === agent.id)?.threadId;
  assert.ok(threadId, "The agent has a chat thread.");
  const live = () => runCauseEffect(agents.readConversation(agent.id));
  const idle = async () =>
    !(await live()).activeTurnId &&
    !agents
      .listQueue(agent.id)
      .deliveries.some((delivery) => ["queued", "starting", "running"].includes(delivery.status));
  await waitFor("the first turn to end", idle);

  writeFileSync(askTrigger, "");
  await waitFor("the question", () => existsSync(asking));
  const questionTurnId = await waitFor(
    "the question card",
    async () => (await live()).messages.find((message) => message.questionPrompt)?.turnId,
  );
  report.questionTurnId = questionTurnId;

  const event = await waitFor("the live question", () => liveEvent);
  const snapshot = agents.getRuntimeSnapshot();
  const listed = agents.pendingPrompts();
  const saved = (await live()).messages.find(
    (item) => messagePromptRequestKey(item) === promptRequestKey(event.turnId, event.requestId),
  )?.questionPrompt?.questions;
  const key = attentionKey(event.agentId, event.threadId);
  const desktopShown = reconcileAttentionPrompts({ [key]: event }, snapshot, {})[key];
  const desktopListed = withListedPrompts({}, listed, {}, new Set())[key];
  const webShown = keepWholePrompts(
    [event],
    snapshot.pendingPrompts.map((prompt) => ({ ...prompt, type: "prompt" as const })),
  )[0];
  const webListed = listed.map((prompt) => ({ ...prompt, type: "prompt" as const }))[0];
  assert.ok(desktopShown?.type === "prompt" && desktopListed?.type === "prompt", "The desktop shows the question.");
  assert.ok(webShown && webListed, "The web client shows the question.");
  const hostSummary = shownText(listed[0]?.questions ?? []);
  report.fullText = {
    sent: shownText(event.questions),
    hostSummary,
    desktopAfterSnapshot: shownText(desktopShown.questions),
    desktopAfterReload: shownText(withWholePromptText(desktopListed, saved).questions),
    webAfterSnapshot: shownText(webShown.questions),
    webAfterReload: shownText(withWholePromptText(webListed, saved).questions),
  };
  assert.ok(
    hostSummary.question < whole.question && !hostSummary.hasThirdItem,
    "The host summary cuts the question before its third item.",
  );
  for (const [view, shown] of Object.entries(report.fullText).filter(([view]) => view !== "hostSummary"))
    assert.deepEqual(shown, whole, `The question card keeps the full text: ${view}.`);

  const receipt = await runCauseEffect(agents.sendMessage({ agentId: agent.id, text: MESSAGE }));
  const deliveryId = receipt.deliveries[0]?.id;
  assert.ok(deliveryId, "The message has a delivery.");
  await waitFor(
    "the answer and the end of all turns",
    async () => (await live()).messages.some((message) => message.text === ANSWER) && (await idle()),
  );

  report.standInEvents = standInEvents();
  assert.deepEqual(
    report.standInEvents,
    ["message-during-question", "question-result"],
    "The message reaches the CLI before the question's result.",
  );
  const conversation = await live();
  report.messageTurnId = conversation.messages.find((message) => message.id === deliveryId)?.turnId ?? null;
  assert.equal(report.messageTurnId, questionTurnId, "The message stays in the turn that read it.");
  report.shownLive = conversation.messages.flatMap((message) => checked(message.text) ?? []);
  assert.deepEqual(report.shownLive, SHOWN_ORDER, "The live chat shows the message under the question.");
  report.shownStored = database
    .readConversationPage(agent.id, threadId, { type: "latest" }, 100)
    .messages.flatMap((message) => checked(message.text) ?? []);
  assert.deepEqual(report.shownStored, SHOWN_ORDER, "The stored page shows the message under the question.");

  rmSync(asking);
  writeFileSync(askTrigger, "");
  await waitFor("the second question", () => existsSync(asking));
  const prompt = await waitFor("the second question card", () => agents.getLocalAttention(agent.id).prompts[0]);
  const questionId = prompt.questions[0]?.id;
  assert.ok(questionId, "The second question has an ID.");
  const scriptReceipt = await runCauseEffect(
    agents.sendQueuedMessage({ agentId: agent.id, text: SCRIPT_MESSAGE, clientMessageId: "script-during-question" }),
  );
  const scriptDeliveryId = scriptReceipt.deliveries[0]?.id;
  assert.ok(scriptDeliveryId, "The script message has a delivery.");
  const openAfterScript = agents.getLocalAttention(agent.id).prompts.length;
  const statusWhileAsking =
    agents.listQueue(agent.id).deliveries.find((delivery) => delivery.id === scriptDeliveryId)?.status ?? null;
  assert.equal(openAfterScript, 1, "A script message leaves the question open.");
  assert.equal(statusWhileAsking, "queued", "The script message waits behind the question.");
  await runCauseEffect(
    agents.respondToLocalAttention(agent.id, {
      kind: "prompt",
      requestId: prompt.requestId,
      answers: { [questionId]: ["Cat"] },
    }),
  );
  await waitFor(
    "the script answer and the end of all turns",
    async () => (await live()).messages.some((message) => message.text === SCRIPT_ANSWER) && (await idle()),
  );
  report.scriptDuringQuestion = { openAfterScript, statusWhileAsking, standInEvents: standInEvents().slice(2) };
  assert.deepEqual(
    report.scriptDuringQuestion.standInEvents,
    ["question-result", "script-after-question"],
    "The script message starts its own turn after the answer.",
  );
  report.passed = true;
} catch (error) {
  report.standInEvents ??= standInEvents();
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
