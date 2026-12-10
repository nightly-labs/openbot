import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type AgentContextState, defaultProviderModel } from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import type { AgentClient, DiagnosticOrigin } from "../src/backend/agent-client";
import type { ClaudeCliInfo } from "../src/backend/cli";
import type { AppServerNotification, AppServerRequest, RequestId, ResponseDecoder } from "../src/backend/protocol";
import { providerSync } from "../src/backend/provider-client-effects";
import type { ReadProviderHistory } from "../src/backend/provider-history";

const OUT = resolve(import.meta.dirname, "../.openbot-build/claude-live-context-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-claude-live-context-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const gates = join(root, "gates");
const claudeExecutable = join(root, "claude");
const CLAUDE_MODEL = defaultProviderModel("claude");
const WINDOW = 200_000;
const FIXED_CATEGORIES = 30_000;

process.env.HOME = home;
process.env.OPENBOT_CLAUDE_PATH = claudeExecutable;
mkdirSync(home, { recursive: true });
mkdirSync(gates, { recursive: true });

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
  process.stdout.write("2.1.337 (Claude Code)\\n");
  process.exit(0);
}
const option = (name) => {
  const index = args.findIndex((arg) => arg === name || arg.startsWith(name + "="));
  if (index < 0) return null;
  return args[index] === name ? (args[index + 1] ?? null) : args[index].slice(name.length + 1);
};
const sessionId = option("--resume") ?? option("--session-id") ?? randomUUID();
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const gate = (name) => new Promise((done) => {
  const timer = setInterval(() => {
    if (!fs.existsSync(join(${JSON.stringify(gates)}, name))) return;
    clearInterval(timer);
    done();
  }, 20);
});
let requests = 0;
let summaryTokens = 0;
const request = (cacheRead, options = {}) => {
  const id = "msg_" + process.pid + "_" + (++requests);
  const usage = { input_tokens: 10, cache_read_input_tokens: cacheRead, output_tokens: 90 };
  for (const copy of [{ ...usage, output_tokens: 1 }, usage])
    write({ type: "assistant", message: { id, type: "message", role: "assistant", model: options.model ?? ${JSON.stringify(CLAUDE_MODEL)},
      content: [{ type: "text", text: "Working." }], stop_reason: null, usage: copy },
      parent_tool_use_id: options.parent ?? null, session_id: sessionId, uuid: randomUUID() });
};
const system = (fields) => write({ type: "system", session_id: sessionId, uuid: randomUUID(), ...fields });
const result = () => write({ type: "result", subtype: "success", is_error: false, result: "Done.", session_id: sessionId,
  uuid: randomUUID(), duration_ms: 1, duration_api_ms: 1, num_turns: 1, total_cost_usd: 0,
  usage: { input_tokens: 0, output_tokens: 0 }, permission_denials: [], modelUsage: {} });
let turns = 0;
const turn = async () => {
  turns += 1;
  if (turns === 1) {
    request(39_900);
    summaryTokens = 40_000;
    result();
    return;
  }
  await gate("start");
  request(59_900);
  await gate("subagent");
  request(149_900, { parent: "toolu_subagent" });
  request(169_900, { model: "<synthetic>" });
  request(165_900);
  await gate("compaction");
  system({ subtype: "status", status: "compacting" });
  system({ subtype: "status", status: null, compact_result: "success" });
  system({ subtype: "compact_boundary", compact_metadata: { trigger: "auto", pre_tokens: 166_000, post_tokens: 12_000 } });
  request(24_900);
  await gate("finish");
  summaryTokens = 41_000;
  result();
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
      const response = message.request?.subtype === "get_context_usage"
        ? { totalTokens: summaryTokens, maxTokens: ${WINDOW}, rawMaxTokens: ${WINDOW}, percentage: 0, gridRows: [],
            categories: [
              { name: "System prompt", tokens: 10000, color: "", kind: "used" },
              { name: "System tools", tokens: 20000, color: "", kind: "used" },
              { name: "Messages", tokens: summaryTokens - ${FIXED_CATEGORIES}, color: "", kind: "used" },
            ] }
        : {};
      write({ type: "control_response", response: { subtype: "success", request_id: message.request_id, response } });
    } else if (message.type === "user") void turn();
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

const emitted: number[] = [];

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
      if (notification.method === "thread/tokenUsage/updated") {
        const usage = isDynamicRecord(notification.params) ? notification.params.tokenUsage : null;
        const last = isDynamicRecord(usage) ? usage.last : null;
        if (isDynamicRecord(last) && typeof last.totalTokens === "number") emitted.push(last.totalTokens);
      }
      this.emit("notification", notification);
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

type Usage = NonNullable<AgentContextState["usage"]>;

interface Step {
  name: string;
  usedTokens: number;
  windowTokens: number;
  messagesRow: number | null;
  categoriesAddUp: boolean | null;
  passed: boolean;
}

const report: { steps: Step[]; emitted: number[]; passed: boolean; error?: string } = {
  steps: [],
  emitted,
  passed: false,
};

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

function usageOf(agentId: string): Usage | null {
  return agents.getRuntimeSnapshot().contextStates?.find((state) => state.agentId === agentId)?.usage ?? null;
}

async function expectMeter(agentId: string, name: string, usedTokens: number, categories: "kept" | "hidden") {
  const usage = await waitFor(`${name}: meter at ${usedTokens}`, () => {
    const current = usageOf(agentId);
    return current?.usedTokens === usedTokens && current;
  });
  const rows = usage.categories ?? null;
  const messagesRow = rows?.find((row) => row.category === "messages")?.tokens ?? null;
  const step: Step = {
    name,
    usedTokens: usage.usedTokens,
    windowTokens: usage.windowTokens,
    messagesRow,
    categoriesAddUp: rows ? rows.reduce((sum, row) => sum + row.tokens, 0) === usage.usedTokens : null,
    passed: false,
  };
  report.steps.push(step);
  assert.equal(usage.windowTokens, WINDOW, `${name}: the window of the last end-of-turn read`);
  assert.equal(usage.estimated, true, `${name}: the size stays marked as estimated`);
  if (categories === "kept") assert.equal(step.categoriesAddUp, true, `${name}: the category rows add up to the size`);
  else assert.equal(rows, null, `${name}: the category list hides`);
  step.passed = true;
}

const open = (gate: string) => writeFileSync(join(gates, gate), "");

try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Live context",
      description: "Checks the Claude context meter during a turn.",
      avatarSeed: "live-context",
      avatarHue: null,
      initialMessage: "first turn",
      provider: "claude",
      model: CLAUDE_MODEL,
    }),
  );
  await expectMeter(agent.id, "first turn ends: end-of-turn read", 40_000, "kept");
  assert.deepEqual(emitted, [40_000], "No size update before the first end-of-turn read gives a window.");

  const receipt = await runCauseEffect(agents.sendMessage({ agentId: agent.id, text: "second turn" }));
  const deliveryId = receipt.deliveries[0]?.id;
  assert.ok(deliveryId, "The second turn has no delivery.");
  open("start");
  await expectMeter(agent.id, "first request of the turn", 60_000, "kept");
  assert.equal(report.steps.at(-1)?.messagesRow, 30_000, "The growth goes to the Messages row.");
  open("subagent");
  await expectMeter(agent.id, "request before the compaction", 166_000, "kept");
  assert.ok(
    !emitted.includes(150_000) && !emitted.includes(170_000),
    "Subagent and <synthetic> frames do not move the meter.",
  );
  open("compaction");
  await expectMeter(agent.id, "first request after the compaction", 25_000, "hidden");
  open("finish");
  await expectMeter(agent.id, "second turn ends: end-of-turn read", 41_000, "kept");
  const status = await waitFor("the second turn to end", () => {
    const value = mailbox.getDelivery(deliveryId)?.delivery.status;
    return value === "completed" || value === "failed" || value === "interrupted" ? value : null;
  });
  assert.equal(status, "completed", "The second turn completes.");
  assert.deepEqual(
    emitted,
    [40_000, 59_911, 60_000, 165_911, 166_000, 24_911, 25_000, 41_000],
    "Each request sends its size once for each larger output count, and the end-of-turn read stays the final value.",
  );
  report.passed = report.steps.every((step) => step.passed);
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  if (existsSync(root)) await rm(root, { recursive: true, force: true });
  for (const step of report.steps) process.stdout.write(`${step.passed ? "PASS" : "FAIL"} ${step.name}\n`);
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
}
