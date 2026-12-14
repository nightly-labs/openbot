import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, defaultProviderModel } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import type { AgentClient, DiagnosticOrigin } from "../src/backend/agent-client";
import type { ClaudeCliInfo } from "../src/backend/cli";
import type { AppServerNotification, AppServerRequest, RequestId, ResponseDecoder } from "../src/backend/protocol";
import { providerSync } from "../src/backend/provider-client-effects";
import type { ReadProviderHistory } from "../src/backend/provider-history";

const OUT = resolve(import.meta.dirname, "../.openbot-build/claude-stop-queued-steer-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-claude-stop-queued-steer-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const claudeConfig = join(home, ".claude");
const projectsDir = join(claudeConfig, "projects", "stand-in");
const holdMarker = join(root, "holding");
const claudeExecutable = join(root, "claude");
const CLAUDE_MODEL = defaultProviderModel("claude");
const OLD_CLI = process.argv.includes("--old-cli");
const OPENBOT_STOP = process.argv.includes("--openbot-stop");
const MODE = OPENBOT_STOP ? "openbot-stop" : OLD_CLI ? "old-cli" : "cancel-queued";
const cliLog = join(root, "cli-events.jsonl");
const STEERED_MESSAGE = "Use the new picture instead.";
const STEER_ANSWER = "Rendering again with the new picture.";
const AFTER_STOP_MESSAGE = "after-stop";
const AFTER_STOP_ANSWER = "Done.";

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

const STAND_IN_CLAUDE = `#!${process.execPath}
const fs = require("node:fs");
const { join } = require("node:path");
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
const capabilities = ${JSON.stringify(OLD_CLI ? ["interrupt_receipt_v1"] : ["interrupt_receipt_v1", "interrupt_cancel_queued_v1"])};
const sessionId = option("--resume") ?? option("--session-id") ?? randomUUID();
const transcript = join(${JSON.stringify(projectsDir)}, sessionId + ".jsonl");
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const log = (event) => fs.appendFileSync(${JSON.stringify(cliLog)}, JSON.stringify(event) + "\\n");
let parentUuid = null;
const save = (entry) => {
  fs.appendFileSync(transcript, JSON.stringify({ ...entry, parentUuid, sessionId, timestamp: new Date().toISOString(), isSidechain: false }) + "\\n");
  parentUuid = entry.uuid;
};
const frame = (message) => ({ ...message, parent_tool_use_id: null, session_id: sessionId });
const begin = (message) => {
  save({ type: "user", uuid: message.uuid, message: message.message });
  write(frame({ type: "system", subtype: "init", capabilities, uuid: randomUUID() }));
  write(frame({ type: "stream_event", uuid: randomUUID(), user_message_uuid: message.uuid, user_message_uuids: [message.uuid],
    event: { type: "message_start", message: { id: "msg_" + message.uuid, type: "message", role: "assistant", content: [] } } }));
};
const toolStep = (message) => {
  const uuid = randomUUID();
  const reply = { id: "msg_tool_" + message.uuid, type: "message", role: "assistant", model: ${JSON.stringify(CLAUDE_MODEL)},
    content: [{ type: "tool_use", id: "toolu_" + message.uuid.replaceAll("-", ""), name: "Bash", input: { command: "python3 render.py" } }],
    stop_reason: "tool_use", usage: { input_tokens: 1, output_tokens: 1 } };
  save({ type: "assistant", uuid, message: reply });
  write(frame({ type: "assistant", uuid, message: reply, user_message_uuid: message.uuid }));
};
const result = (fields) =>
  write(frame({ type: "result", uuid: randomUUID(), duration_ms: 1, duration_api_ms: 1, num_turns: 1, total_cost_usd: 0,
    usage: { input_tokens: 1, output_tokens: 1 }, permission_denials: [], ...fields }));
const finish = (message, text) => {
  const uuid = randomUUID();
  const reply = { id: "msg_" + message.uuid, type: "message", role: "assistant", model: ${JSON.stringify(CLAUDE_MODEL)},
    content: [{ type: "text", text }], stop_reason: "end_turn", usage: { input_tokens: 1, output_tokens: 1 } };
  save({ type: "assistant", uuid, message: reply });
  write(frame({ type: "assistant", uuid, message: reply, user_message_uuid: message.uuid }));
  result({ subtype: "success", is_error: false, result: text, terminal_reason: "completed" });
};
let held = null;
let queued = [];
let pendingCancel = null;
const runQueued = (message) => {
  log({ event: "ran", uuid: message.uuid });
  begin(message);
  toolStep(message);
  finish(message, ${JSON.stringify(STEER_ANSWER)});
};
const interrupt = (request) => {
  const cancelled = request.cancel_queued === true && capabilities.includes("interrupt_cancel_queued_v1") ? queued : [];
  queued = queued.filter((message) => !cancelled.includes(message));
  log({ event: "interrupt", cancelQueued: request.cancel_queued === true, stillQueued: queued.map((message) => message.uuid) });
  const receipt = { still_queued: queued.map((message) => message.uuid), ...(cancelled.length > 0 ? { cancelled: cancelled.map((message) => message.uuid) } : {}) };
  const after = () => {
    if (!held) return;
    write(frame({ type: "user", uuid: randomUUID(), message: { role: "user", content: [{ type: "tool_result", tool_use_id: "toolu_" + held.uuid.replaceAll("-", ""), content: "The user doesn't want to proceed with this tool use.", is_error: true }] } }));
    result({ subtype: "error_during_execution", is_error: true, errors: [], terminal_reason: "aborted_tools" });
    held = null;
    const survivors = queued;
    queued = [];
    for (const message of survivors) runQueued(message);
    log({ event: "drained", ran: survivors.length });
  };
  return { receipt, after };
};
const turn = (message) => {
  if (held) {
    queued.push(message);
    log({ event: "queued", uuid: message.uuid, priority: message.priority ?? null });
    return;
  }
  begin(message);
  if (pendingCancel) {
    log({ event: "reply-on-next-turn", uuid: message.uuid });
    write(pendingCancel);
    pendingCancel = null;
  }
  if (JSON.stringify(message.message).includes("stop-steer")) {
    toolStep(message);
    held = message;
    fs.writeFileSync(${JSON.stringify(holdMarker)}, message.uuid);
    return;
  }
  write(frame({ type: "stream_event", uuid: randomUUID(),
    event: { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: ${JSON.stringify(AFTER_STOP_ANSWER)} } } }));
  finish(message, ${JSON.stringify(AFTER_STOP_ANSWER)});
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
    if (message.type === "control_request") {
      const request = message.request ?? {};
      let response = {};
      let after = null;
      if (request.subtype === "interrupt") {
        const stop = interrupt(request);
        response = stop.receipt;
        after = stop.after;
      } else if (request.subtype === "cancel_async_message") {
        const before = queued.length;
        queued = queued.filter((entry) => entry.uuid !== request.message_uuid);
        log({ event: "cancel_async_message", uuid: request.message_uuid, cancelled: queued.length < before });
        response = { cancelled: queued.length < before };
        if (held && JSON.stringify(held.message).includes("finish-before-cancel")) {
          pendingCancel = { type: "control_response", response: { subtype: "success", request_id: message.request_id, response } };
          finish(held, "Finished before cancellation.");
          held = null;
          continue;
        }
      }
      write({ type: "control_response", response: { subtype: "success", request_id: message.request_id, response } });
      if (after) after();
    } else if (message.type === "user") turn(message);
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

const report: {
  mode: string;
  steerDeliveryId?: string | undefined;
  cliEvents?: unknown[];
  steerAnswers?: number;
  afterStopAnswered?: boolean;
  passed: boolean;
  error?: string;
} = { mode: MODE, passed: false };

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

type CliEvent = {
  event: string;
  uuid?: string;
  ran?: number;
  cancelQueued?: boolean;
  cancelled?: boolean;
  stillQueued?: string[];
};

const parseCliEvent = (line: string): CliEvent => JSON.parse(line);

const cliEvents = (): CliEvent[] =>
  existsSync(cliLog) ? readFileSync(cliLog, "utf8").split("\n").filter(Boolean).map(parseCliEvent) : [];

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 20_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

await writeFile(claudeExecutable, STAND_IN_CLAUDE, { mode: 0o755 });
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const standIns: ClaudeStandIn[] = [];
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const agents = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: "claude",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "claude"),
  busyMessageMode: () => "steer",
  clientFactory: (_provider, cli) => {
    const standIn = new ClaudeStandIn(cli);
    standIns.push(standIn);
    return standIn;
  },
});
const shownTexts = (agentId: string, threadId: string) =>
  database.readConversationPage(agentId, threadId, { type: "latest" }, 100).messages.map((message) => message.text);
const idle = (agentId: string) =>
  !agents.listQueue(agentId).deliveries.some((delivery) => ["queued", "starting", "running"].includes(delivery.status));
try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Stop with a queued steer",
      description: "Checks that Stop also stops a message that waits in the Claude queue.",
      avatarSeed: "stop-queued-steer",
      avatarHue: null,
      initialMessage: "stop-steer",
      provider: "claude",
      model: CLAUDE_MODEL,
    }),
  );
  const heldTurnId = await waitFor("the stand-in to run its tool step", () =>
    existsSync(holdMarker) ? readFileSync(holdMarker, "utf8") : null,
  );
  const threadId = store.list().find((item) => item.id === agent.id)?.threadId;
  assert.ok(threadId, "The agent has a chat thread.");
  const receipt = await runCauseEffect(agents.sendMessage({ agentId: agent.id, text: STEERED_MESSAGE }));
  report.steerDeliveryId = receipt.deliveries[0]?.id;
  await waitFor("the message to wait in the Claude queue", () => cliEvents().some((entry) => entry.event === "queued"));
  if (OPENBOT_STOP) {
    const session = store.database.activeProviderSession(threadId, "claude")?.externalSessionId;
    const standIn = standIns.at(-1);
    assert.ok(standIn && session, "The Claude session runs.");
    await runCauseEffect(
      standIn.request("turn/interrupt", { threadId: session, turnId: heldTurnId }, (value: unknown) => value),
    );
  } else await runCauseEffect(agents.interrupt(agent.id, heldTurnId, undefined, { dropsQueued: true }));
  const drained = await waitFor("the stand-in to end the stopped turn", () =>
    cliEvents().find((entry) => entry.event === "drained"),
  );
  await waitFor("the agent to be idle after Stop", () => idle(agent.id));
  report.cliEvents = cliEvents();
  report.steerAnswers = shownTexts(agent.id, threadId).filter((text) => text === STEER_ANSWER).length;
  if (OPENBOT_STOP) {
    assert.equal(drained.ran, 1, "A stop that OpenBot sends by itself keeps the queued message.");
    assert.ok(
      cliEvents().some((entry) => entry.event === "interrupt" && !entry.cancelQueued),
      "A stop that OpenBot sends by itself does not cancel queued messages.",
    );
    report.passed = true;
  } else {
    assert.equal(drained.ran, 0, "No queued message runs after Stop.");
    assert.equal(report.steerAnswers, 0, "The chat shows no new work after Stop.");
    assert.ok(
      OLD_CLI
        ? cliEvents().some((entry) => entry.event === "cancel_async_message" && entry.cancelled)
        : cliEvents().some((entry) => entry.event === "interrupt" && entry.cancelQueued),
      OLD_CLI
        ? "Stop cancels the queued message before the interrupt."
        : "Stop asks the CLI to cancel queued messages.",
    );
    await runCauseEffect(agents.sendMessage({ agentId: agent.id, text: AFTER_STOP_MESSAGE }));
    await waitFor("the next message to get its answer", () =>
      shownTexts(agent.id, threadId).includes(AFTER_STOP_ANSWER),
    );
    report.afterStopAnswered = true;
    if (OLD_CLI) {
      await waitFor("the next message to finish", () => idle(agent.id));
      const before = cliEvents().length;
      await runCauseEffect(agents.sendMessage({ agentId: agent.id, text: "stop-steer finish-before-cancel" }));
      const finishingId = await waitFor("the second tool step", () => {
        const id = readFileSync(holdMarker, "utf8");
        return id !== heldTurnId && id;
      });
      await runCauseEffect(agents.sendMessage({ agentId: agent.id, text: STEERED_MESSAGE }));
      const events = () => cliEvents().slice(before);
      await waitFor("a second queued message", () => events().some((entry) => entry.event === "queued"));
      const stopping = runCauseEffect(agents.interrupt(agent.id, finishingId, undefined, { dropsQueued: true }));
      await waitFor("the first turn to finish before the cancel reply", () => idle(agent.id));
      await runCauseEffect(agents.sendMessage({ agentId: agent.id, text: AFTER_STOP_MESSAGE }));
      await stopping;
      await waitFor("the new turn to finish", () => idle(agent.id));
      report.cliEvents = cliEvents();
      assert.ok(events().some((entry) => entry.event === "reply-on-next-turn"));
      assert.ok(!events().some((entry) => entry.event === "interrupt"), "Stop must not interrupt the next turn.");
      assert.equal(shownTexts(agent.id, threadId).filter((text) => text === AFTER_STOP_ANSWER).length, 2);
    }
    report.passed = true;
  }
} catch (error) {
  report.cliEvents = cliEvents();
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  mkdirSync(OUT, { recursive: true });
  const file = join(OUT, `report-${MODE}.json`);
  writeFileSync(file, `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${file}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
}
