import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { mkdirSync, writeFileSync } from "node:fs";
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

const OUT = resolve(import.meta.dirname, "../.openbot-build/claude-stale-turn-stop-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-claude-stale-stop-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const claudeConfig = join(home, ".claude");
const projectsDir = join(claudeConfig, "projects", "stand-in");
const claudeExecutable = join(root, "claude");
const CLAUDE_MODEL = defaultProviderModel("claude");
const QUEUED_MESSAGE = "Message that waits behind the stale turn.";
const TURN_EVENTS = ["turn/started", "turn/completed"];

process.env.HOME = home;
process.env.OPENBOT_CLAUDE_PATH = claudeExecutable;
process.env.CLAUDE_CONFIG_DIR = claudeConfig;
mkdirSync(projectsDir, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { ProviderAccountStore } = await import("../src/backend/agent/provider-account-store");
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
const sessionId = option("--resume") ?? option("--session-id") ?? randomUUID();
const transcript = join(${JSON.stringify(projectsDir)}, sessionId + ".jsonl");
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
let parentUuid = null;
const save = (entry) => {
  fs.appendFileSync(transcript, JSON.stringify({ ...entry, parentUuid, sessionId, timestamp: new Date().toISOString(), isSidechain: false }) + "\\n");
  parentUuid = entry.uuid;
};
const frame = (message) => ({ ...message, parent_tool_use_id: null, session_id: sessionId });
const turn = (message) => {
  save({ type: "user", uuid: message.uuid, message: message.message });
  write(frame({ type: "stream_event", uuid: randomUUID(), user_message_uuid: message.uuid, user_message_uuids: [message.uuid],
    event: { type: "message_start", message: { id: "msg_" + message.uuid, type: "message", role: "assistant", content: [] } } }));
  const uuid = randomUUID();
  const reply = { id: "msg_" + message.uuid, type: "message", role: "assistant", model: ${JSON.stringify(CLAUDE_MODEL)},
    content: [{ type: "text", text: "Done." }], stop_reason: "end_turn", usage: { input_tokens: 1, output_tokens: 1 } };
  save({ type: "assistant", uuid, message: reply });
  write(frame({ type: "assistant", uuid, message: reply, user_message_uuid: message.uuid }));
  write(frame({ type: "result", subtype: "success", is_error: false, result: "Done.", uuid: randomUUID(),
    duration_ms: 1, duration_api_ms: 1, num_turns: 1, total_cost_usd: 0, usage: { input_tokens: 1, output_tokens: 1 },
    permission_denials: [] }));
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

const lostTurnEvents: { drop: string[]; dropped: string[]; hold: boolean; held: AppServerNotification[] } = {
  drop: TURN_EVENTS,
  dropped: [],
  hold: false,
  held: [],
};

const stuckQueue: {
  armed: boolean;
  turnId: string | null;
  turnEnded: boolean;
  release: ReturnType<typeof Promise.withResolvers<void>>;
} = { armed: false, turnId: null, turnEnded: false, release: Promise.withResolvers<void>() };

const armStuckQueue = () => {
  stuckQueue.armed = true;
  stuckQueue.turnId = null;
  stuckQueue.turnEnded = false;
  stuckQueue.release = Promise.withResolvers<void>();
};

const turnIdOf = (notification: AppServerNotification) => {
  const params = notification.params;
  const turn = params && typeof params === "object" && "turn" in params ? params.turn : null;
  return turn && typeof turn === "object" && "id" in turn && typeof turn.id === "string" ? turn.id : null;
};

class ClaudeStandIn extends EventEmitter<ClientEvents> implements AgentClient {
  readonly provider = "claude";
  readonly contextCompaction = "native";
  readonly #real: InstanceType<typeof ClaudeAgentClient>;
  readonly readHistory: ReadProviderHistory;

  constructor(cli: ClaudeCliInfo) {
    super();
    this.#real = new ClaudeAgentClient(cli);
    this.readHistory = this.#real.readHistory;
    this.#real.on("notification", (notification) => {
      if (lostTurnEvents.drop.includes(notification.method)) {
        lostTurnEvents.dropped.push(notification.method);
        return;
      }
      if (lostTurnEvents.hold && notification.method === "turn/completed") {
        lostTurnEvents.held.push(notification);
        return;
      }
      this.emit("notification", notification);
      const turnId = turnIdOf(notification);
      if (notification.method === "turn/started" && stuckQueue.armed && turnId && mailbox.getDelivery(turnId)) {
        stuckQueue.armed = false;
        stuckQueue.turnId = turnId;
        const params = notification.params && typeof notification.params === "object" ? notification.params : {};
        this.emit("notification", { method: "turn/started", params: { ...params, unprompted: true } });
      }
      if (notification.method === "turn/completed" && turnId !== null && turnId === stuckQueue.turnId)
        stuckQueue.turnEnded = true;
    });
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
    if (method === "turn/interrupt") {
      lostTurnEvents.hold = false;
      for (const notification of lostTurnEvents.held.splice(0)) this.emit("notification", notification);
    }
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

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 20_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

interface StopCase {
  turnId: string;
  droppedEvents: string[];
  queuedBeforeStop: string | undefined;
  queuedRanInTime: boolean;
  turnEnds: number;
  afterStop: { activeTurnId: string | null; stopped: string | undefined; queued: string | undefined };
}

interface StuckTaskCase {
  turnId: string;
  afterStop: { activeTurnId: string | null; state: string | undefined; stopped: string | undefined };
}

interface OwnProcessCase {
  turnId: string;
  stopError: string | null;
  afterStop: { activeTurnId: string | null; stopped: string | undefined; queued: string | undefined };
  ownProcesses: number;
}

const report: {
  noStartRecord?: StopCase;
  startRecorded?: StopCase;
  lateTurnEnd?: StopCase;
  stuckQueue?: StopCase & { turnEndsAfterRelease: number; turnStartsAfterRelease: number };
  stuckTask?: StuckTaskCase;
  ownProcessGone?: OwnProcessCase;
  passed: boolean;
  error?: string;
} = { passed: false };

await writeFile(claudeExecutable, STAND_IN_CLAUDE, { mode: 0o755 });
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const moveSteerToTurn = mailbox.moveSteerToTurn;
mailbox.moveSteerToTurn = (agentId, turnId) =>
  turnId === stuckQueue.turnId
    ? Effect.promise(() => stuckQueue.release.promise).pipe(Effect.as(false))
    : moveSteerToTurn(agentId, turnId);
const accounts = new ProviderAccountStore(
  join(userData, "openbot-provider-accounts-v1.json"),
  join(root, "provider-accounts"),
);
const ownProcesses: ClaudeStandIn[] = [];
const agents = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: "claude",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "claude"),
  busyMessageMode: () => "queue",
  providerAccounts: accounts,
  clientFactory: (_provider, cli, _purpose, accountEnvironment) => {
    const client = new ClaudeStandIn(cli);
    if (accountEnvironment) ownProcesses.push(client);
    return client;
  },
});
const turnEnds: string[] = [];
const turnStarts: string[] = [];
agents.on("event", (event) => {
  if (event.type === "turn-completed") turnEnds.push(event.turnId);
  if (event.type === "turn-started") turnStarts.push(event.turnId);
});
const deliveryStatus = (agentId: string, deliveryId: string) =>
  agents.listQueue(agentId).deliveries.find((delivery) => delivery.id === deliveryId)?.status;
try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Stale turn",
      description: "Checks Stop on a turn that Claude does not run.",
      avatarSeed: "stale-turn",
      avatarHue: null,
      initialMessage: "Start.",
      provider: "claude",
      model: CLAUDE_MODEL,
    }),
  );
  const firstDelivery = () => agents.listQueue(agent.id).deliveries[0]?.id;

  const stopCase = async (
    label: string,
    stoppedId: string,
    turnEnded: () => boolean,
    stops: number,
  ): Promise<StopCase> => {
    await waitFor(`Claude to end the ${label} turn`, turnEnded);
    const conversation = await runCauseEffect(agents.readConversation(agent.id));
    const turnId = conversation.activeTurnId;
    assert.ok(turnId, `The chat keeps the ${label} turn as active.`);
    const droppedEvents = lostTurnEvents.dropped.splice(0);
    lostTurnEvents.drop = [];
    const receipt = await runCauseEffect(agents.sendMessage({ agentId: agent.id, text: QUEUED_MESSAGE }));
    const queuedId = receipt.deliveries[0]?.id;
    assert.ok(queuedId, "The new message has a delivery.");
    const queuedBeforeStop = deliveryStatus(agent.id, queuedId);
    assert.equal(queuedBeforeStop, "queued", `The new message waits behind the ${label} turn.`);
    await Promise.all(Array.from({ length: stops }, () => runCauseEffect(agents.interrupt(agent.id, turnId))));
    const queuedRanInTime = await waitFor(
      "the queued message to run after Stop",
      () => deliveryStatus(agent.id, queuedId) === "completed",
      10_000,
    ).catch(() => false);
    const after = await runCauseEffect(agents.readConversation(agent.id));
    return {
      turnId,
      droppedEvents,
      queuedBeforeStop,
      queuedRanInTime,
      turnEnds: turnEnds.filter((ended) => ended === turnId).length,
      afterStop: {
        activeTurnId: after.activeTurnId,
        stopped: deliveryStatus(agent.id, stoppedId),
        queued: deliveryStatus(agent.id, queuedId),
      },
    };
  };

  const firstId = firstDelivery();
  assert.ok(firstId, "The first message has a delivery.");
  report.noStartRecord = await stopCase("first", firstId, () => lostTurnEvents.dropped.includes("turn/completed"), 1);
  assert.notEqual(
    report.noStartRecord.afterStop.activeTurnId,
    report.noStartRecord.turnId,
    "Stop ends the stale turn.",
  );
  assert.equal(report.noStartRecord.afterStop.stopped, "interrupted", "The stopped turn ends as interrupted.");
  assert.equal(report.noStartRecord.afterStop.queued, "completed", "The queued message runs after Stop.");

  lostTurnEvents.drop = ["turn/completed"];
  const second = await runCauseEffect(agents.sendMessage({ agentId: agent.id, text: "Second." }));
  const secondId = second.deliveries[0]?.id;
  assert.ok(secondId, "The second message has a delivery.");
  report.startRecorded = await stopCase(
    "started",
    secondId,
    () => lostTurnEvents.dropped.includes("turn/completed"),
    2,
  );
  assert.deepEqual(report.startRecorded.droppedEvents, ["turn/completed"], "OpenBot got the start of the turn.");
  assert.notEqual(
    report.startRecorded.afterStop.activeTurnId,
    report.startRecorded.turnId,
    "Stop ends a started turn that Claude no longer runs.",
  );
  assert.equal(report.startRecorded.afterStop.stopped, "interrupted", "The stopped turn ends as interrupted.");
  assert.equal(report.startRecorded.turnEnds, 1, "Two Stops end the turn one time.");
  assert.equal(report.startRecorded.afterStop.queued, "completed", "The queued message runs after Stop.");

  lostTurnEvents.hold = true;
  const third = await runCauseEffect(agents.sendMessage({ agentId: agent.id, text: "Third." }));
  const thirdId = third.deliveries[0]?.id;
  assert.ok(thirdId, "The third message has a delivery.");
  report.lateTurnEnd = await stopCase("late", thirdId, () => lostTurnEvents.held.length > 0, 1);
  assert.equal(report.lateTurnEnd.afterStop.stopped, "completed", "A turn end that arrives with Stop wins.");
  assert.equal(report.lateTurnEnd.afterStop.queued, "completed", "The queued message runs after the late turn end.");

  armStuckQueue();
  const fourth = await runCauseEffect(agents.sendMessage({ agentId: agent.id, text: "Fourth." }));
  const fourthId = fourth.deliveries[0]?.id;
  assert.ok(fourthId, "The fourth message has a delivery.");
  const stuck = await stopCase("stuck", fourthId, () => stuckQueue.turnEnded, 1);
  const startsBeforeRelease = turnStarts.filter((started) => started === stuck.turnId).length;
  stuckQueue.release.resolve();
  const afterRelease = await runCauseEffect(agents.sendMessage({ agentId: agent.id, text: "After the release." }));
  const afterReleaseId = afterRelease.deliveries[0]?.id;
  assert.ok(afterReleaseId, "The message after the release has a delivery.");
  await waitFor("the message after the release", () => deliveryStatus(agent.id, afterReleaseId) === "completed");
  report.stuckQueue = {
    ...stuck,
    turnEndsAfterRelease: turnEnds.filter((ended) => ended === stuck.turnId).length,
    turnStartsAfterRelease: turnStarts.filter((started) => started === stuck.turnId).length - startsBeforeRelease,
  };
  assert.notEqual(stuck.afterStop.activeTurnId, stuck.turnId, "Stop ends a turn whose provider events wait.");
  assert.equal(stuck.afterStop.stopped, "interrupted", "The stopped turn ends as interrupted.");
  assert.equal(stuck.afterStop.queued, "completed", "The queued message runs while the old events still wait.");
  assert.equal(report.stuckQueue.turnEndsAfterRelease, 1, "The late turn end does not end the turn again.");
  assert.equal(report.stuckQueue.turnStartsAfterRelease, 0, "The stuck start does not start the stopped turn again.");

  armStuckQueue();
  const task = await runCauseEffect(agents.startTask({ agentId: agent.id, text: "Side task." }));
  await waitFor("Claude to end the side task turn", () => stuckQueue.turnEnded);
  const taskTurnId = stuckQueue.turnId;
  assert.ok(taskTurnId, "The side task has a turn.");
  const taskOf = () => agents.listTasks(agent.id).tasks.find((candidate) => candidate.id === task.id);
  const taskDelivery = () => mailbox.getDelivery(taskTurnId)?.delivery;
  assert.equal(taskOf()?.activeTurnId, taskTurnId, "The side task keeps its turn as active.");
  await runCauseEffect(agents.stopTask({ agentId: agent.id, taskId: task.id }));
  await waitFor("the side task turn to end", () => taskOf()?.activeTurnId !== taskTurnId, 10_000).catch(() => false);
  report.stuckTask = {
    turnId: taskTurnId,
    afterStop: {
      activeTurnId: taskOf()?.activeTurnId ?? null,
      state: taskOf()?.state,
      stopped: taskDelivery()?.status,
    },
  };
  stuckQueue.release.resolve();
  assert.notEqual(report.stuckTask.afterStop.activeTurnId, taskTurnId, "Stop ends a side task turn whose events wait.");
  assert.equal(report.stuckTask.afterStop.stopped, "interrupted", "The side task turn ends as interrupted.");

  const account = await runCauseEffect(accounts.create("claude"));
  assert.ok(account, "The own-process agent has a Claude account.");
  const own = await runCauseEffect(
    agents.createAgent({
      name: "Own process",
      description: "Checks Stop after its own Claude process exits.",
      avatarSeed: "own-process",
      avatarHue: null,
      initialMessage: "Start.",
      provider: "claude",
      model: CLAUDE_MODEL,
      providerAccountId: account.id,
    }),
  );
  const ownFirst = agents.listQueue(own.id).deliveries[0]?.id;
  assert.ok(ownFirst, "The first message of the own-process agent has a delivery.");
  await waitFor("the first own-process turn", () => deliveryStatus(own.id, ownFirst) === "completed");
  assert.equal(ownProcesses.length, 1, "The agent runs on its own Claude process.");
  lostTurnEvents.drop = ["turn/completed"];
  const lost = await runCauseEffect(agents.sendMessage({ agentId: own.id, text: "Lost turn." }));
  const lostId = lost.deliveries[0]?.id;
  assert.ok(lostId, "The lost turn has a delivery.");
  await waitFor("Claude to end the lost turn", () => lostTurnEvents.dropped.includes("turn/completed"));
  lostTurnEvents.drop = [];
  lostTurnEvents.dropped.splice(0);
  const ownTurnId = (await runCauseEffect(agents.readConversation(own.id))).activeTurnId;
  assert.ok(ownTurnId, "The chat keeps the lost turn as active.");
  const ownQueued = await runCauseEffect(agents.sendMessage({ agentId: own.id, text: QUEUED_MESSAGE }));
  const ownQueuedId = ownQueued.deliveries[0]?.id;
  assert.ok(ownQueuedId, "The queued message has a delivery.");
  ownProcesses[0]?.emit("exit", new Error("The stand-in Claude process exited."));
  const stopError = await runCauseEffect(agents.interrupt(own.id, ownTurnId)).then(
    () => null,
    (error: unknown) => (error instanceof Error ? error.message : String(error)),
  );
  await waitFor(
    "the queued message after the own process exit",
    () => deliveryStatus(own.id, ownQueuedId) === "completed",
    10_000,
  ).catch(() => false);
  report.ownProcessGone = {
    turnId: ownTurnId,
    stopError,
    afterStop: {
      activeTurnId: (await runCauseEffect(agents.readConversation(own.id))).activeTurnId,
      stopped: deliveryStatus(own.id, lostId),
      queued: deliveryStatus(own.id, ownQueuedId),
    },
    ownProcesses: ownProcesses.length,
  };
  assert.equal(stopError, null, "Stop works after the agent's own process exits.");
  assert.notEqual(report.ownProcessGone.afterStop.activeTurnId, ownTurnId, "Stop ends the turn of the exited process.");
  assert.equal(report.ownProcessGone.afterStop.stopped, "interrupted", "The stopped turn ends as interrupted.");
  assert.equal(report.ownProcessGone.afterStop.queued, "completed", "The queued message runs in a new own process.");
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
