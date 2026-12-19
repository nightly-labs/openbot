import { EventEmitter } from "node:events";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  AGENT_PROVIDERS,
  agentProviderDescriptor,
  defaultProviderModel,
  isNoAnswerNotice,
  isTurnFailureNotice,
} from "@openbot/contracts/ipc";
import { isString } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import type { AgentClient, DiagnosticOrigin } from "../src/backend/agent-client";
import type { ClaudeCliInfo } from "../src/backend/cli";
import {
  type AppServerNotification,
  type AppServerRequest,
  isRecord,
  type RequestId,
  type ResponseDecoder,
} from "../src/backend/protocol";
import { providerSync } from "../src/backend/provider-client-effects";
import type { ReadProviderHistory } from "../src/backend/provider-history";
import { completeLines } from "./complete-lines";

const OUT = resolve(import.meta.dirname, "../.openbot-build/claude-empty-turn-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-claude-empty-turn-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const claudeConfig = join(home, ".claude");
const projectsDir = join(claudeConfig, "projects", "stand-in");
const claudeExecutable = join(root, "claude");
const logPath = join(root, "stand-in.jsonl");
const CLAUDE_MODEL = defaultProviderModel("claude");
const CLAUDE = agentProviderDescriptor("claude").displayName;
const NO_ANSWER = sourceText("error.provider.acpNoAnswer", { provider: CLAUDE });
const NO_ANSWER_AFTER_STEPS = sourceText("error.provider.stepsWithoutAnswer", { provider: CLAUDE });
const billingHost = "api.example.com";
const billingDetail =
  "API Error: 402 Credits insufficient : Your current balance isn’t enough to run this request. Please top up to continue.";

process.env.HOME = home;
process.env.OPENBOT_CLAUDE_PATH = claudeExecutable;
process.env.CLAUDE_CONFIG_DIR = claudeConfig;
delete process.env.ANTHROPIC_BASE_URL;
mkdirSync(projectsDir, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { ClaudeAgentClient } = await import("../src/backend/claude-client");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

const STAND_IN_CLAUDE = `#!${process.execPath}
const fs = require("node:fs");
const { join } = require("node:path");
const { randomUUID } = require("node:crypto");
const args = process.argv.slice(2);
if (args.includes("--version")) {
  process.stdout.write("2.1.329 (Claude Code)\\n");
  process.exit(0);
}
const option = (name) => {
  const index = args.findIndex((arg) => arg === name || arg.startsWith(name + "="));
  if (index < 0) return null;
  return args[index] === name ? (args[index + 1] ?? null) : args[index].slice(name.length + 1);
};
const sessionId = option("--resume") ?? option("--session-id") ?? randomUUID();
const transcript = join(${JSON.stringify(projectsDir)}, sessionId + ".jsonl");
const log = (entry) => fs.appendFileSync(${JSON.stringify(logPath)}, JSON.stringify({ pid: process.pid, ...entry }) + "\\n");
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
let parentUuid = null;
const backgroundTasks = [];
const save = (entry) => {
  fs.appendFileSync(transcript, JSON.stringify({ ...entry, parentUuid, sessionId, timestamp: new Date().toISOString(), isSidechain: false }) + "\\n");
  parentUuid = entry.uuid;
};
const frame = (message) => ({ ...message, parent_tool_use_id: null, session_id: sessionId });
const assistant = (message, content) => {
  const uuid = randomUUID();
  const reply = { id: "msg_" + uuid, type: "message", role: "assistant", model: ${JSON.stringify(CLAUDE_MODEL)},
    content, stop_reason: "end_turn", usage: { input_tokens: 1, output_tokens: 1 } };
  save({ type: "assistant", uuid, message: reply });
  write(frame({ type: "assistant", uuid, message: reply, user_message_uuid: message.uuid }));
};
const toolStep = (message, id, name, input) => {
  assistant(message, [{ type: "tool_use", id, name, input }]);
  const uuid = randomUUID();
  const result = { role: "user", content: [{ type: "tool_result", tool_use_id: id, content: "Read." }] };
  save({ type: "user", uuid, message: result });
  write(frame({ type: "user", uuid, message: result }));
};
const result = (message, text) =>
  write(frame({ type: "result", subtype: "success", is_error: false, result: text, uuid: randomUUID(),
    user_message_uuid: message.uuid, user_message_uuids: [message.uuid], terminal_reason: "completed",
    duration_ms: 1, duration_api_ms: 1, num_turns: 1, total_cost_usd: 0, usage: { input_tokens: 1, output_tokens: 1 },
    permission_denials: [] }));
const ADVISOR_END = "[ede_diagnostic] result_type=assistant last_content_type=advisor_tool_result stop_reason=end_turn";
const advisorStep = (message) =>
  assistant(message, [
    { type: "server_tool_use", id: "srvtoolu_advisor", name: "advisor", input: {} },
    { type: "advisor_tool_result", tool_use_id: "srvtoolu_advisor", content: { type: "advisor_result", text: "Looks good." } },
  ]);
const errorResult = (message, errors) =>
  write(frame({ type: "result", subtype: "error_during_execution", is_error: true, errors, uuid: randomUUID(),
    user_message_uuid: message.uuid, user_message_uuids: [message.uuid], terminal_reason: "completed",
    duration_ms: 1, duration_api_ms: 1, num_turns: 1, total_cost_usd: 0, usage: { input_tokens: 1, output_tokens: 1 },
    permission_denials: [] }));
const turn = (message) => {
  const text = JSON.stringify(message.message);
  log({ prompt: text });
  save({ type: "user", uuid: message.uuid, message: message.message });
  if (text.includes("BILLING-")) {
    const detail = ${JSON.stringify(billingDetail)};
    if (text.includes("BILLING-STATUS")) {
      write(frame({ type: "result", subtype: "success", is_error: true, api_error_status: 402, result: "",
        uuid: randomUUID(), user_message_uuid: message.uuid, user_message_uuids: [message.uuid] }));
      return;
    }
    const error = text.includes("BILLING-UNKNOWN") ? "unknown" : "billing_error";
    write(frame({ type: "assistant", uuid: randomUUID(), error, user_message_uuid: message.uuid,
      message: { role: "assistant", content: [{ type: "text", text: detail }] } }));
    errorResult(message, text.includes("BILLING-EMPTY") || error === "unknown" ? [] : [detail]);
    return;
  }
  if (text.includes("ADVISOR-")) {
    if (text.includes("ADVISOR-AFTER-TEXT")) assistant(message, [{ type: "text", text: "Pushed." }]);
    else toolStep(message, "toolu_bash_push", "Bash", { command: "git push" });
    advisorStep(message);
    errorResult(message, text.includes("ADVISOR-OTHER-ERROR") ? [ADVISOR_END, "Tool execution failed: EACCES"] : [ADVISOR_END]);
    return;
  }
  if (message.message.content === "/clear") {
    write(frame({ type: "conversation_reset", new_conversation_id: randomUUID(), uuid: randomUUID(), trigger: "clear",
      user_message_uuid: message.uuid, timestamp: new Date().toISOString() }));
    write(frame({ type: "result", subtype: "success", is_error: false, result: "", uuid: randomUUID(),
      user_message_uuid: message.uuid, user_message_uuids: [message.uuid], local_command: "clear", duration_ms: 1,
      duration_api_ms: 0, num_turns: 0, total_cost_usd: 0, usage: { input_tokens: 0, output_tokens: 0 },
      permission_denials: [] }));
    return;
  }
  if (text.includes("EMPTY-TURN")) {
    result(message, "");
    return;
  }
  if (text.includes("STEP-THEN-EMPTY")) {
    toolStep(message, "toolu_read", "Read", { file_path: "/tmp/screenshot.png" });
    result(message, "");
    return;
  }
  if (text.includes("BACKGROUND-THEN-EMPTY")) {
    backgroundTasks.push({ id: "task_" + (backgroundTasks.length + 1), type: "local_bash", status: "running" });
    toolStep(message, "toolu_bash_" + backgroundTasks.length, "Bash", { command: "sleep 600", run_in_background: true });
    write(frame({ type: "system", subtype: "background_tasks_changed", uuid: randomUUID(), tasks: backgroundTasks }));
    result(message, "");
    return;
  }
  if (text.includes("NEXT-STEP")) {
    if (text.includes("BACKGROUND")) {
      backgroundTasks.push({ id: "task_" + (backgroundTasks.length + 1), type: "local_bash", status: "running" });
      toolStep(message, "toolu_bash_" + backgroundTasks.length, "Bash", { command: "sleep 600", run_in_background: true });
      write(frame({ type: "system", subtype: "background_tasks_changed", uuid: randomUUID(), tasks: backgroundTasks }));
    }
    assistant(message, [{ type: "text", text: "Next, I'll run the tests." }]);
    result(message, "Next, I'll run the tests.");
    return;
  }
  assistant(message, [{ type: "text", text: "Done." }]);
  result(message, "Done.");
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

interface CaseResult {
  status: string | null;
  runs: number;
  turns: number;
  errors: string[];
  notices: string[];
  failures: string[];
  lastAnswer: string | null;
}

const report: {
  cases: Record<string, CaseResult>;
  passed: boolean;
  failures: string[];
  error?: string;
} = { cases: {}, passed: false, failures: [] };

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

const prompts = (): string[] =>
  existsSync(logPath)
    ? completeLines(readFileSync(logPath, "utf8"))
        .filter(Boolean)
        .flatMap((line) => {
          const entry = JSON.parse(line);
          return isRecord(entry) && isString(entry.prompt) ? [entry.prompt] : [];
        })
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
  clientFactory: (_provider, cli) => new ClaudeStandIn(cli),
});
const errors: { agentId: string | null; message: string }[] = [];
agents.on("event", (event) => {
  if (event.type === "error") errors.push({ agentId: event.agentId ?? null, message: event.message });
});
const idle = (agentId: string) =>
  !agents.listQueue(agentId).deliveries.some((delivery) => ["queued", "starting", "running"].includes(delivery.status));

try {
  await runCauseEffect(agents.initialize());
  const createAgent = (name: string) =>
    runCauseEffect(
      agents.createAgent({
        name,
        description: "Checks a Claude turn that ends with no answer.",
        avatarSeed: "empty",
        avatarHue: null,
        initialMessage: "First message.",
        provider: "claude",
        model: CLAUDE_MODEL,
      }),
    );
  const first = await createAgent("Empty");
  await waitFor("the first turn to end", () => prompts().length > 0 && idle(first.id));
  const runCase = async (text: string, agent = first): Promise<CaseResult> => {
    const threadId = store.list().find((item) => item.id === agent.id)?.threadId;
    if (!threadId) throw new Error("The agent has no chat thread.");

    const errorsBefore = errors.length;
    const promptsBefore = prompts().length;
    await runCauseEffect(agents.sendMessage({ agentId: agent.id, text }));
    const delivery = await waitFor(`the message "${text}" to settle`, () => {
      const found = agents.listQueue(agent.id).deliveries.find((item) => item.text === text);
      return found && ["completed", "failed", "interrupted", "cancelled"].includes(found.status) && idle(agent.id)
        ? found
        : null;
    });
    const shown = database.readConversationPage(agent.id, threadId, { type: "latest" }, 200).messages;
    const turnStart = shown.findLastIndex((message) => message.author === "user" && message.text === text);
    const answer = shown
      .slice(turnStart + 1)
      .findLast((message) => message.author === "assistant" && message.text.trim() !== "");
    const result: CaseResult = {
      status: delivery.status,
      runs: prompts().filter((prompt) => prompt.includes(text)).length,
      turns: prompts().length - promptsBefore,
      errors: errors
        .slice(errorsBefore)
        .filter((error) => error.agentId === agent.id)
        .map((error) => error.message),
      notices: shown
        .slice(turnStart + 1)
        .filter(isNoAnswerNotice)
        .map((message) => message.text),
      failures: shown
        .slice(turnStart + 1)
        .filter(isTurnFailureNotice)
        .map((message) => message.text),
      lastAnswer: answer?.text ?? null,
    };
    report.cases[text] = result;
    return result;
  };
  const expect = (
    label: string,
    result: CaseResult,
    status: string,
    expectedErrors: string[],
    lastAnswer: string | null = null,
  ) => {
    if (result.status !== status)
      report.failures.push(`${label}: the message ended as ${result.status}, not ${status}.`);
    if (result.runs !== 1) report.failures.push(`${label}: the message ran ${result.runs} times, not once.`);
    if (JSON.stringify(result.errors) !== JSON.stringify(expectedErrors))
      report.failures.push(`${label}: errors ${JSON.stringify(result.errors)}, not ${JSON.stringify(expectedErrors)}.`);
    const expectedNotices = expectedErrors.filter((error) => error === NO_ANSWER_AFTER_STEPS);
    if (JSON.stringify(result.notices) !== JSON.stringify(expectedNotices))
      report.failures.push(
        `${label}: the chat keeps the notes ${JSON.stringify(result.notices)}, not ${JSON.stringify(expectedNotices)}.`,
      );
    if (result.lastAnswer !== lastAnswer)
      report.failures.push(`${label}: the last answer is ${JSON.stringify(result.lastAnswer)}.`);
  };

  expect("an answer", await runCase("PLAIN"), "completed", [], "Done.");
  expect("an empty turn", await runCase("EMPTY-TURN"), "failed", [NO_ANSWER]);
  expect("a /clear", await runCase("/clear"), "completed", []);
  expect("a message after /clear", await runCase("AFTER-CLEAR"), "completed", [], "Done.");
  expect("a step and no answer", await runCase("STEP-THEN-EMPTY"), "completed", [NO_ANSWER_AFTER_STEPS]);
  expect("background work and no answer", await runCase("BACKGROUND-THEN-EMPTY"), "completed", []);
  expect(
    "a later step and no answer while earlier background work runs",
    await runCase("LATER-STEP-THEN-EMPTY"),
    "completed",
    [NO_ANSWER_AFTER_STEPS],
  );
  expect(
    "more background work and no answer while earlier background work runs",
    await runCase("SECOND-BACKGROUND-THEN-EMPTY"),
    "completed",
    [],
  );
  expect("a step and an end on an advisor result", await runCase("ADVISOR-THEN-END"), "completed", [
    NO_ANSWER_AFTER_STEPS,
  ]);
  expect("an answer and an end on an advisor result", await runCase("ADVISOR-AFTER-TEXT"), "completed", [], "Pushed.");
  const otherError = await runCase("ADVISOR-OTHER-ERROR");
  if (otherError.status !== "failed" || otherError.errors.length === 0)
    report.failures.push(
      `an advisor end with another error: the message ended as ${otherError.status} with ${otherError.errors.length} errors; it must fail.`,
    );
  const startedWork = await runCase("BACKGROUND-NEXT-STEP");
  if (startedWork.turns !== 1)
    report.failures.push(`a next step after the turn starts background work: ${startedWork.turns} turns ran, not 1.`);
  const laterTurn = await runCase("LATER-NEXT-STEP");
  if (laterTurn.status !== "completed" || laterTurn.turns < 2)
    report.failures.push(
      `a next step while earlier background work runs: ${laterTurn.turns} turns ran and the message ended as ${laterTurn.status}; the agent must continue.`,
    );
  expect("direct Claude billing", await runCase("BILLING-DIRECT"), "failed", [billingDetail]);
  process.env.ANTHROPIC_BASE_URL = `https://${billingHost}/api`;
  const count = prompts().length;
  const custom = await createAgent("Custom");
  await waitFor("the custom service to answer", () => prompts().length > count && idle(custom.id));
  const billingNotice = sourceText("error.provider.claudeCustomEndpointLowCredit", { host: billingHost });
  for (const text of ["BILLING-DETAIL", "BILLING-EMPTY", "BILLING-STATUS", "BILLING-UNKNOWN"]) {
    const failed = await runCase(text, custom);
    expect(text, failed, "failed", [billingNotice]);
    if (failed.failures.length !== 1 || failed.failures[0] !== billingNotice)
      report.failures.push(`${text}: the chat did not keep the billing notice.`);
  }
  expect("the next reply", await runCase("AFTER-PAYMENT", custom), "completed", [], "Done.");
  report.passed = report.failures.length === 0;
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
