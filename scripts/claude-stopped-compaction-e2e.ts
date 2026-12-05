import { EventEmitter } from "node:events";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type AgentContextState, defaultProviderModel } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import type { AgentClient, DiagnosticOrigin } from "../src/backend/agent-client";
import type { ClaudeCliInfo } from "../src/backend/cli";
import type { AppServerNotification, AppServerRequest, RequestId, ResponseDecoder } from "../src/backend/protocol";
import { providerSync } from "../src/backend/provider-client-effects";
import type { ReadProviderHistory } from "../src/backend/provider-history";

const OUT = resolve(import.meta.dirname, "../.openbot-build/claude-stopped-compaction-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-claude-stopped-compaction-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const claudeConfig = join(home, ".claude");
const projectsDir = join(claudeConfig, "projects", "stand-in");
const releaseDir = join(root, "release");
const claudeExecutable = join(root, "claude");
const CLAUDE_MODEL = defaultProviderModel("claude");

process.env.HOME = home;
process.env.OPENBOT_CLAUDE_PATH = claudeExecutable;
process.env.CLAUDE_CONFIG_DIR = claudeConfig;
mkdirSync(projectsDir, { recursive: true });
mkdirSync(releaseDir, { recursive: true });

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
  process.stdout.write("2.1.331 (Claude Code)\\n");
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
const status = (fields) => write(frame({ type: "system", subtype: "status", uuid: randomUUID(), ...fields }));
const boundary = () =>
  write(frame({ type: "system", subtype: "compact_boundary", uuid: randomUUID(),
    compact_metadata: { trigger: "auto", pre_tokens: 150000 } }));
const released = (name, then) => {
  const file = join(${JSON.stringify(releaseDir)}, name);
  const check = () => (fs.existsSync(file) ? then() : setTimeout(check, 20));
  check();
};
const reply = (message) => {
  const uuid = randomUUID();
  write(frame({ type: "assistant", uuid, user_message_uuid: message.uuid,
    message: { id: "msg_" + uuid, type: "message", role: "assistant", model: ${JSON.stringify(CLAUDE_MODEL)},
      content: [{ type: "text", text: "Done." }], stop_reason: "end_turn", usage: { input_tokens: 1, output_tokens: 1 } } }));
  write(frame({ type: "result", subtype: "success", is_error: false, result: "Done.", uuid: randomUUID(),
    user_message_uuid: message.uuid, user_message_uuids: [message.uuid], terminal_reason: "completed",
    duration_ms: 1, duration_api_ms: 1, num_turns: 1, total_cost_usd: 0, usage: { input_tokens: 1, output_tokens: 1 },
    permission_denials: [] }));
};
const turn = (message) => {
  const text = typeof message.message.content === "string" ? message.message.content : JSON.stringify(message.message);
  const name = ["SKIPPED", "TURN-END", "LATE-BOUNDARY", "MODE-CHANGE"].find((name) => text.includes(name + " message."));
  if (name === "SKIPPED") {
    status({ status: "compacting" });
    released(name, () => { status({ status: null }); reply(message); });
  } else if (name === "TURN-END") {
    status({ status: "compacting" });
    released(name, () => reply(message));
  } else if (name === "LATE-BOUNDARY") {
    status({ status: "compacting" });
    released(name, () => {
      status({ status: null });
      released(name + "-2", () => { boundary(); reply(message); });
    });
  } else if (name === "MODE-CHANGE") {
    status({ status: "compacting" });
    released(name, () => {
      status({ status: null, permissionMode: "default" });
      boundary();
      status({ status: null, compact_result: "success" });
      reply(message);
    });
  } else reply(message);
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
      write({ type: "control_response", response: { subtype: "success", request_id: message.request_id,
        response: message.request?.subtype === "get_context_usage"
          ? { totalTokens: 40000, rawMaxTokens: 200000, categories: [] } : {} } });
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
  readonly compactsOnDemand = true;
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

  promptCacheTtlMs(externalThreadId: string) {
    return this.#real.promptCacheTtlMs(externalThreadId);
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

type Compaction = AgentContextState["compaction"];
interface CaseReport {
  running: Compaction;
  afterSignal?: Compaction;
  final: Compaction;
}
const report: {
  cases: Record<string, CaseReport>;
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
  cacheExpiryCompaction: () => false,
});
const errors: string[] = [];
agents.on("event", (event) => {
  if (event.type === "error") errors.push(event.message);
});
const release = (name: string) => writeFileSync(join(releaseDir, name), "");
const idle = (agentId: string) =>
  !agents.listQueue(agentId).deliveries.some((delivery) => ["queued", "starting", "running"].includes(delivery.status));
const compaction = (agentId: string): Compaction =>
  agents.getRuntimeSnapshot().contextStates?.find((state) => state.agentId === agentId)?.compaction ?? null;

try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Compaction",
      description: "Checks a Claude compaction that stops with no result.",
      avatarSeed: "compaction",
      avatarHue: null,
      initialMessage: "First message.",
      provider: "claude",
      model: CLAUDE_MODEL,
    }),
  );
  await waitFor("the first turn to end", () => idle(agent.id));

  const startCase = async (name: string) => {
    const text = `${name} message.`;
    await runCauseEffect(agents.sendMessage({ agentId: agent.id, text }));
    const running = await waitFor(`the ${name} compaction to run`, () => {
      const state = compaction(agent.id);
      return state?.status === "running" ? state : null;
    });
    return { text, running };
  };
  const endCase = async (name: string, text: string, running: Compaction, afterSignal?: Compaction) => {
    await waitFor(`the ${name} turn to end`, () => {
      const found = agents.listQueue(agent.id).deliveries.find((item) => item.text === text);
      return found?.status === "completed" && idle(agent.id);
    });
    const final = compaction(agent.id);
    report.cases[name] = { running, ...(afterSignal === undefined ? {} : { afterSignal }), final };
    return final;
  };

  {
    const { text, running } = await startCase("SKIPPED");
    release("SKIPPED");
    const final = await endCase("SKIPPED", text, running);
    if (final !== null) report.failures.push(`A compaction that Claude skipped ends as ${final.status}, not cleared.`);
  }
  {
    const { text, running } = await startCase("TURN-END");
    release("TURN-END");
    const final = await endCase("TURN-END", text, running);
    if (final !== null) report.failures.push(`A turn that ends during a compaction leaves ${final.status}.`);
  }
  {
    const { text, running } = await startCase("LATE-BOUNDARY");
    release("LATE-BOUNDARY");
    await waitFor("the stopped compaction to clear", () => compaction(agent.id) === null);
    release("LATE-BOUNDARY-2");
    const final = await endCase("LATE-BOUNDARY", text, running, null);
    if (final?.status !== "completed" || final.id === running?.id)
      report.failures.push(`A boundary after a cleared compaction gives ${final?.status ?? "nothing"}.`);
  }
  {
    const { text, running } = await startCase("MODE-CHANGE");
    release("MODE-CHANGE");
    const final = await endCase("MODE-CHANGE", text, running);
    if (final?.status !== "completed" || final.id !== running?.id)
      report.failures.push("A permission mode status ended the running compaction before its boundary.");
  }

  if (errors.length > 0) report.failures.push(`Errors: ${JSON.stringify(errors)}.`);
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
