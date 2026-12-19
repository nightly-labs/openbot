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
import type { HostMemory } from "../src/backend/host-memory";
import type { AppServerNotification, AppServerRequest, RequestId, ResponseDecoder } from "../src/backend/protocol";
import { providerSync } from "../src/backend/provider-client-effects";
import type { ReadProviderHistory } from "../src/backend/provider-history";

const OUT = resolve(import.meta.dirname, "../.openbot-build/waiting-turn-slots-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-waiting-turn-slots-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const claudeConfig = join(home, ".claude");
const claudeExecutable = join(root, "claude");
const openCodeExecutable = join(root, "opencode");
const openCodeFake = resolve(import.meta.dirname, "provider-fakes/agents/opencode-background-turn.ts");
const release = join(root, "release");
const CLAUDE_MODEL = defaultProviderModel("claude");
const ASK = "Please ask me which pet I like.";
const QUESTION = "Which pet do you like?";
const ANSWER = "Cat";
const AFTER_ANSWER = "You like cats.";
const WORK = "Please do the work.";
const SLOW = "Please wait for the release.";
const BLOCKED = "Hello after the slow turn.";

process.env.HOME = home;
process.env.OPENBOT_CLAUDE_PATH = claudeExecutable;
process.env.OPENBOT_OPENCODE_PATH = openCodeExecutable;
process.env.CLAUDE_CONFIG_DIR = claudeConfig;
mkdirSync(claudeConfig, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AcpAgentClient } = await import("../src/backend/acp-client");
const { OPENCODE_ACP_FLAVOR } = await import("../src/backend/acp-flavor-opencode");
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
const frame = (message) => ({ ...message, parent_tool_use_id: null, session_id: sessionId });
const assistant = (content, extra = {}) =>
  write(frame({ type: "assistant", uuid: randomUUID(), ...extra, message: { id: "msg_" + randomUUID(), type: "message",
    role: "assistant", model: ${JSON.stringify(CLAUDE_MODEL)}, content, stop_reason: null,
    usage: { input_tokens: 1, output_tokens: 1 } } }));
const result = (text) =>
  write(frame({ type: "result", subtype: "success", is_error: false, result: text, uuid: randomUUID(),
    duration_ms: 1, duration_api_ms: 1, num_turns: 1, total_cost_usd: 0, usage: { input_tokens: 1, output_tokens: 1 },
    permission_denials: [] }));
const answer = (text) => {
  assistant([{ type: "text", text }]);
  result(text);
};
let question = null;
const ask = () => {
  const toolUseId = "toolu_" + randomUUID().replaceAll("-", "");
  const input = { questions: [{ question: ${JSON.stringify(QUESTION)}, header: "Pet", multiSelect: false,
    options: [{ label: "Cat", description: "Choose Cat" }, { label: "Dog", description: "Choose Dog" }] }] };
  assistant([{ type: "tool_use", id: toolUseId, name: "AskUserQuestion", input }]);
  question = "req_" + randomUUID();
  write({ type: "control_request", request_id: question,
    request: { subtype: "can_use_tool", tool_name: "AskUserQuestion", input, tool_use_id: toolUseId } });
};
const waitForRelease = () => {
  const timer = setInterval(() => {
    if (!fs.existsSync(${JSON.stringify(release)})) return;
    clearInterval(timer);
    answer("Slow work done.");
  }, 25);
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
      write({ type: "control_response", response: { subtype: "success", request_id: message.request_id, response: {} } });
    } else if (message.type === "control_response" && question && message.response?.request_id === question) {
      question = null;
      answer(${JSON.stringify(AFTER_ANSWER)});
    } else if (message.type === "user") {
      const text = JSON.stringify(message.message ?? "");
      if (text.includes(${JSON.stringify(ASK)})) ask();
      else if (text.includes(${JSON.stringify(SLOW)})) waitForRelease();
      else answer("Done.");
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

const memory: HostMemory = {
  level: () => "ok",
  turnLimit: () => 1,
  reserveTurn: () => () => {},
  subscribe: () => () => {},
  recentShortage: () => false,
  hostedPlan: false,
};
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

interface Report {
  steps: Array<{ name: string; detail?: unknown }>;
  passed: boolean;
  error?: string;
}
const report: Report = { steps: [], passed: false };
const step = (name: string, detail?: unknown) => report.steps.push({ name, detail });

await writeFile(claudeExecutable, STAND_IN_CLAUDE, { mode: 0o755 });
await writeFile(
  openCodeExecutable,
  `#!/bin/sh
if [ "$1" = "--version" ]; then echo 2.6.4; exit 0; fi
if [ "$1" != "acp" ]; then exit 0; fi
exec ${JSON.stringify(process.execPath)} ${JSON.stringify(openCodeFake)} "$@"
`,
  { mode: 0o755 },
);
let turnLimit: number | "unlimited" | null = null;
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const agents = new AgentService({
  store,
  mailbox,
  browser,
  hostMemory: memory,
  hostTurnLimits: { turnLimit: () => turnLimit, agentTaskLimit: () => 4 },
  preferredProvider: "claude",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "claude" && provider !== "opencode"),
  busyMessageMode: () => "queue",
  clientFactory: (provider, cli) =>
    provider === "opencode"
      ? new AcpAgentClient(cli, 30_000, {
          provider,
          flavor: OPENCODE_ACP_FLAVOR,
          argv: ["acp"],
          env: { FAKE_SLOT_DIR: root },
          signInMessage: "Sign in to the test provider.",
        })
      : new ClaudeStandIn(cli),
});

try {
  await runCauseEffect(agents.initialize());
  const create = (name: string, avatarSeed: string, provider: "claude" | "opencode" = "claude") =>
    runCauseEffect(
      agents.createAgent({
        name,
        description: "Checks the turn slots of a server.",
        avatarSeed,
        avatarHue: null,
        initialMessage: "Start.",
        provider,
        model: provider === "claude" ? CLAUDE_MODEL : "opencode/big-pickle",
      }),
    );
  const asker = await create("Asker", "waiting-turn-asker");
  const worker = await create("Worker", "waiting-turn-worker");
  const live = (agentId: string) => runCauseEffect(agents.readConversation(agentId));
  const deliveries = (agentId: string) => agents.listQueue(agentId).deliveries;
  const status = (agentId: string, text: string) =>
    deliveries(agentId).find((delivery) => delivery.text === text)?.status;
  const idle = async (agentId: string) =>
    !(await live(agentId)).activeTurnId &&
    !deliveries(agentId).some((delivery) => ["queued", "starting", "running"].includes(delivery.status));
  const send = (agentId: string, text: string) => runCauseEffect(agents.sendMessage({ agentId, text }));
  await waitFor("the first turns to end", async () => (await idle(asker.id)) && (await idle(worker.id)));
  step("two agents on a server that runs one turn at a time");

  await send(asker.id, ASK);
  const card = await waitFor("the question card", async () =>
    (await live(asker.id)).messages.find((message) => message.questionPrompt),
  );
  const prompt = card.questionPrompt;
  const questionId = prompt?.questions[0]?.id;
  assert.ok(prompt && questionId, "The card has a question.");
  const askerTurn = (await live(asker.id)).activeTurnId;
  assert.ok(askerTurn, "The asking turn stays open while the question waits.");
  step("the asker waits for an answer", { turnId: askerTurn });

  await send(worker.id, WORK);
  await waitFor("the worker's message to complete", () => status(worker.id, WORK) === "completed");
  assert.equal((await live(asker.id)).activeTurnId, askerTurn, "The asking turn still waits for its answer.");
  assert.ok(
    agents.pendingPrompts().some((pending) => pending.requestId === prompt.requestId),
    "The question card is still open.",
  );
  step("another agent runs while the question waits", { worker: status(worker.id, WORK) });

  await runCauseEffect(agents.respondToPrompt({ requestId: prompt.requestId, answers: { [questionId]: [ANSWER] } }));
  await waitFor(
    "the asking turn to end after the answer",
    async () => (await live(asker.id)).messages.some((message) => message.text === AFTER_ANSWER) && idle(asker.id),
  );
  step("the answer continues the original turn");

  await send(worker.id, SLOW);
  await waitFor("the slow turn", () => status(worker.id, SLOW) === "running");
  await send(asker.id, BLOCKED);
  await waitFor("the blocked message in the queue", () => status(asker.id, BLOCKED) === "queued");
  assert.equal(status(worker.id, SLOW), "running", "The slow turn holds the only slot.");
  assert.equal(status(asker.id, BLOCKED), "queued", "A turn that works keeps its slot.");
  step("a working turn still uses its slot", { blocked: status(asker.id, BLOCKED) });

  writeFileSync(release, "");
  await waitFor("the blocked message to complete", () => status(asker.id, BLOCKED) === "completed");
  step("the queue goes on when the slot is free");

  const first = await create("First", "first", "opencode");
  const second = await create("Second", "second", "opencode");
  const third = await create("Third", "third", "opencode");
  const fourth = await create("Fourth", "fourth", "opencode");
  for (const agent of [first, second, third, fourth]) {
    await waitFor("OpenCode to finish its first turn", () => idle(agent.id));
  }
  turnLimit = 1;
  await send(first.id, "Hold slot 1-1");
  await waitFor("OpenCode to take the only slot", () => status(first.id, "Hold slot 1-1") === "running");
  await send(second.id, "Wait for the only slot.");
  assert.equal(status(second.id, "Wait for the only slot."), "queued");
  writeFileSync(join(root, "1-1"), "");
  await waitFor("the second turn to finish", () => status(second.id, "Wait for the only slot.") === "completed");
  step("a lower server limit still applies to OpenCode");
  for (const limit of ["unlimited", 3] as const) {
    turnLimit = limit;
    const hold = (id: number) => `Hold slot ${limit}-${id}`;
    const releaseSlot = (id: number) => writeFileSync(join(root, `${limit}-${id}`), "");
    await send(first.id, hold(1));
    await send(second.id, hold(2));
    await waitFor(
      "two parallel OpenCode turns",
      () => status(first.id, hold(1)) === "running" && status(second.id, hold(2)) === "running",
    );
    await send(third.id, hold(3));
    await waitFor("the third turn to enter the queue", () => status(third.id, hold(3)) === "queued");
    await send(fourth.id, hold(4));
    const other = `Do more work with limit ${limit}.`;
    await send(worker.id, other);
    await waitFor("Claude to use a free slot", () => status(worker.id, other) === "completed");
    assert.equal(status(third.id, hold(3)), "queued");
    assert.equal(status(fourth.id, hold(4)), "queued");
    releaseSlot(1);
    await waitFor("the oldest waiting OpenCode turn", () => status(third.id, hold(3)) === "running");
    assert.equal(status(fourth.id, hold(4)), "queued");
    releaseSlot(2);
    await waitFor("the last waiting OpenCode turn", () => status(fourth.id, hold(4)) === "running");
    releaseSlot(3);
    releaseSlot(4);
    for (const [index, agent] of [first, second, third, fourth].entries()) {
      await waitFor("OpenCode to finish", () => status(agent.id, hold(index + 1)) === "completed");
    }
    step("OpenCode queues in order and leaves free slots for Claude", { limit });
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
