import { EventEmitter } from "node:events";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type AgentContextState, defaultProviderModel } from "@openbot/contracts/ipc";
import type { DynamicRecord } from "@openbot/contracts/runtime-values";
import { Effect, Fiber } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import type { AgentClient, DiagnosticOrigin } from "../src/backend/agent-client";
import type { ClaudeCliInfo } from "../src/backend/cli";
import {
  type AppServerNotification,
  type AppServerRequest,
  getString,
  isRecord,
  type RequestId,
  type ResponseDecoder,
} from "../src/backend/protocol";
import { providerSync } from "../src/backend/provider-client-effects";
import type { ReadProviderHistory } from "../src/backend/provider-history";
import { completeLines } from "./complete-lines";

const OUT = resolve(import.meta.dirname, "../.openbot-build/claude-background-compaction-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-claude-background-compaction-"));
const home = join(root, "home");
const claudeConfig = join(home, ".claude");
const projectsDir = join(claudeConfig, "projects", "stand-in");
const claudeExecutable = join(root, "claude");
const CLAUDE_MODEL = defaultProviderModel("claude");
const COPY_TOKENS = 40_000;
const THRESHOLD = 800_000;
const CACHE_EXPIRY_DELAY_MS = 4_000;

process.env.HOME = home;
process.env.OPENBOT_CLAUDE_PATH = claudeExecutable;
process.env.CLAUDE_CONFIG_DIR = claudeConfig;
mkdirSync(projectsDir, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { ClaudeAgentClient } = await import("../src/backend/claude-client");
const { claudeHistoryReader } = await import("../src/backend/claude-history");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

const standIn = (logPath: string, releasePath: string) => `#!${process.execPath}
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
const resumed = option("--resume");
const sessionId = resumed ?? option("--session-id") ?? randomUUID();
const transcript = join(${JSON.stringify(projectsDir)}, sessionId + ".jsonl");
const tokensFile = join(${JSON.stringify(projectsDir)}, sessionId + ".tokens");
const log = (entry) =>
  fs.appendFileSync(${JSON.stringify(logPath)}, JSON.stringify({ pid: process.pid, session: sessionId, ...entry }) + "\\n");
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const lines = fs.existsSync(transcript)
  ? fs.readFileSync(transcript, "utf8").split("\\n").filter(Boolean).map((line) => JSON.parse(line))
  : [];
const copy = lines.some((entry) => entry.type === "custom-title" && entry.customTitle === "OpenBot (background compaction)");
let parentUuid = lines.filter((entry) => typeof entry.uuid === "string" && ["user", "assistant", "system"].includes(entry.type)).at(-1)?.uuid ?? null;
let contextTokens = fs.existsSync(tokensFile) ? Number(fs.readFileSync(tokensFile, "utf8")) : 0;
const setTokens = (value) => {
  contextTokens = value;
  fs.writeFileSync(tokensFile, String(value));
};
log({ event: "start", resumed: resumed !== null, copy });
process.on("exit", () => log({ event: "exit" }));
const save = (entry) => {
  fs.appendFileSync(transcript, JSON.stringify({ parentUuid, ...entry, sessionId, timestamp: new Date().toISOString(), isSidechain: false }) + "\\n");
  parentUuid = entry.uuid;
};
const frame = (message) => ({ ...message, parent_tool_use_id: null, session_id: sessionId });
const result = (message, text) =>
  write(frame({ type: "result", subtype: "success", is_error: false, result: text, uuid: randomUUID(),
    user_message_uuid: message.uuid, user_message_uuids: [message.uuid], terminal_reason: "completed",
    duration_ms: 1, duration_api_ms: 1, num_turns: 1, total_cost_usd: 0, usage: { input_tokens: 1, output_tokens: 1 },
    permission_denials: [] }));
const compact = (message) => {
  log({ event: "compact", pre: contextTokens });
  write(frame({ type: "system", subtype: "status", status: "compacting", uuid: randomUUID() }));
  const boundary = randomUUID();
  const before = parentUuid;
  parentUuid = null;
  save({ type: "system", subtype: "compact_boundary", uuid: boundary, logicalParentUuid: before,
    compactMetadata: { trigger: "manual", preTokens: contextTokens } });
  save({ type: "user", uuid: randomUUID(), isCompactSummary: true, message: { role: "user",
    content: "This session is being continued from a previous conversation that ran out of context. Summary." } });
  fs.appendFileSync(transcript, "\\n");
  write(frame({ type: "system", subtype: "compact_boundary", uuid: boundary,
    compact_metadata: { trigger: "manual", pre_tokens: contextTokens, post_tokens: ${COPY_TOKENS} } }));
  setTokens(${COPY_TOKENS});
  write(frame({ type: "system", subtype: "status", status: null, compact_result: "success", uuid: randomUUID() }));
  result(message, "Compacted.");
};
const turn = (message) => {
  const text = typeof message.message.content === "string"
    ? message.message.content
    : message.message.content.filter((block) => block.type === "text").map((block) => block.text).join("\\n");
  if (text === "/compact") {
    if (!copy) {
      log({ event: "live-compact" });
      compact(message);
      return;
    }
    log({ event: "compact-wait" });
    const timer = setInterval(() => {
      if (!fs.existsSync(${JSON.stringify(releasePath)})) return;
      clearInterval(timer);
      compact(message);
    }, 20);
    return;
  }
  const tokens = Number(/TOKENS=(\\d+)/.exec(text)?.[1] ?? contextTokens);
  log({ event: "turn", prompt: text.slice(-80), uuid: message.uuid, tokens });
  if (tokens === 600000)
    fs.appendFileSync(transcript, JSON.stringify({ type: "file-history-snapshot", messageId: message.uuid,
      snapshot: { note: "文".repeat(24000) } }) + "\\r\\n");
  save({ type: "user", uuid: message.uuid, message: message.message });
  setTokens(tokens);
  const uuid = randomUUID();
  const reply = { id: "msg_" + uuid, type: "message", role: "assistant", model: ${JSON.stringify(CLAUDE_MODEL)},
    content: [{ type: "text", text: "Answer " + tokens + "." }], stop_reason: "end_turn",
    usage: { input_tokens: Math.max(1, tokens - 1001), cache_creation_input_tokens: 1000, output_tokens: 1,
      cache_creation: { ephemeral_5m_input_tokens: 0, ephemeral_1h_input_tokens: 1000 } } };
  save({ type: "assistant", uuid, message: reply });
  write(frame({ type: "assistant", uuid, message: reply, user_message_uuid: message.uuid }));
  result(message, "Answer " + tokens + ".");
};
const controlResponse = (request) =>
  request.subtype === "get_context_usage"
    ? { totalTokens: contextTokens, rawMaxTokens: 1000000, autoCompactThreshold: ${THRESHOLD}, isAutoCompactEnabled: true, categories: [] }
    : {};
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
        response: controlResponse(message.request ?? {}) } });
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

interface Calls {
  prepared: boolean[];
  applied: (string | null)[];
  discardOnApply: boolean;
}

class ClaudeStandIn extends EventEmitter<ClientEvents> implements AgentClient {
  readonly provider = "claude";
  readonly contextCompaction = "native";
  readonly compactsOnDemand = true;
  readonly turnContext = true;
  readonly #real: InstanceType<typeof ClaudeAgentClient>;
  readonly #calls: Calls;
  readonly readHistory: ReadProviderHistory;

  constructor(cli: ClaudeCliInfo, calls: Calls) {
    super();
    this.#calls = calls;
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

  releaseThread(externalThreadId: string, resumes?: boolean) {
    return this.#real.releaseThread(externalThreadId, resumes);
  }

  releaseIdleThreads() {
    return this.#real.releaseIdleThreads();
  }

  promptCacheTtlMs(externalThreadId: string) {
    return this.#real.promptCacheTtlMs(externalThreadId);
  }

  prepareCompaction(externalThreadId: string, limitTokens: number) {
    return this.#real.prepareCompaction(externalThreadId, limitTokens).pipe(
      Effect.tap((prepared) =>
        Effect.sync(() => {
          if (prepared !== null) this.#calls.prepared.push(prepared);
        }),
      ),
    );
  }

  discardPreparedCompaction(externalThreadId: string) {
    return this.#real.discardPreparedCompaction(externalThreadId);
  }

  applyPreparedCompaction(externalThreadId: string, requested: boolean) {
    const apply = this.#real
      .applyPreparedCompaction(externalThreadId, requested)
      .pipe(Effect.tap((applied) => Effect.sync(() => this.#calls.applied.push(applied?.externalThreadId ?? null))));
    if (!this.#calls.discardOnApply) return apply;
    return Effect.gen({ self: this }, function* () {
      const applying = yield* Effect.forkChild(apply, { startImmediately: true });
      yield* this.#real.discardPreparedCompaction(externalThreadId);
      return yield* Fiber.join(applying);
    });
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

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 30_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

interface LogEntry {
  pid: number;
  session: string;
  event: string;
  copy: boolean;
  uuid: string | undefined;
  tokens: number | undefined;
  prompt: string;
}

const readLog = (path: string): LogEntry[] =>
  existsSync(path)
    ? completeLines(readFileSync(path, "utf8"))
        .filter(Boolean)
        .flatMap((line) => {
          const entry = JSON.parse(line);
          const event = getString(entry, "event");
          const session = getString(entry, "session");
          if (!isRecord(entry) || !event || !session || typeof entry.pid !== "number") return [];
          return [
            {
              pid: entry.pid,
              session,
              event,
              copy: entry.copy === true,
              uuid: getString(entry, "uuid") ?? undefined,
              tokens: typeof entry.tokens === "number" ? entry.tokens : undefined,
              prompt: getString(entry, "prompt") ?? "",
            } satisfies LogEntry,
          ];
        })
    : [];

const transcriptEntries = (sessionId: string): DynamicRecord[] => {
  const path = join(projectsDir, `${sessionId}.jsonl`);
  return existsSync(path)
    ? readFileSync(path, "utf8")
        .split("\n")
        .filter(Boolean)
        .flatMap((line) => {
          const entry = JSON.parse(line);
          return isRecord(entry) ? [entry] : [];
        })
    : [];
};

async function historyOf(sessionId: string) {
  const read = claudeHistoryReader({ configDirectory: claudeConfig, indexDirectory: join(root, "history-index") });
  const turns: { turnId: string; items: string[] }[] = [];
  await Effect.runPromise(
    read({ threadId: sessionId, items: "full" }, (fragment) =>
      Effect.sync(() => {
        const known = turns.find((turn) => turn.turnId === fragment.turnId);
        const items = fragment.items.flatMap((item) => (item.id ? [item.id] : []));
        if (known) known.items.push(...items);
        else turns.push({ turnId: fragment.turnId, items });
        return true;
      }),
    ),
  );
  return turns.reverse();
}

type CaseMode = "turn" | "cacheExpiry" | "off" | "changedCopy" | "discard";

interface CaseReport {
  mode: CaseMode;
  firstSession?: string;
  activeSession?: string | null;
  copySession?: string | null;
  prepared: boolean[];
  applied: (string | null)[];
  copyCompactions: number;
  liveCompactions: number;
  copyProcessExited?: boolean;
  tail?: { sourceUuids: string[]; copiedFrom: string[]; sessionIds: string[] };
  copyHistory?: { turnId: string; items: string[] }[];
  messagesBefore?: string[];
  messagesAfterRestart?: string[];
  compaction?: AgentContextState["compaction"];
  compactionAtSwitch?: AgentContextState["compaction"];
  usageAfter?: number | null;
  sourceUnchanged?: boolean;
  errors: string[];
  failures: string[];
}

async function runCase(mode: CaseMode): Promise<CaseReport> {
  const enabled = mode !== "off";
  const viaCacheExpiry = mode === "cacheExpiry";
  let cacheExpiry = viaCacheExpiry;
  const dir = join(root, mode);
  const userData = join(dir, "user-data");
  const logPath = join(dir, "claude.jsonl");
  const releasePath = join(dir, "release");
  mkdirSync(userData, { recursive: true });
  await writeFile(claudeExecutable, standIn(logPath, releasePath), { mode: 0o755 });
  const calls: Calls = { prepared: [], applied: [], discardOnApply: mode === "discard" };
  const result: CaseReport = {
    mode,
    prepared: calls.prepared,
    applied: calls.applied,
    copyCompactions: 0,
    liveCompactions: 0,
    errors: [],
    failures: [],
  };
  const failures = result.failures;
  const database = new OpenBotDatabase(userData);
  const start = () => {
    const store = new AgentStore(userData, home, database);
    const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
    const agents = new AgentService({
      store,
      mailbox,
      browser,
      preferredProvider: "claude",
      offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "claude"),
      clientFactory: (_provider, cli) => new ClaudeStandIn(cli, calls),
      cacheExpiryCompaction: () => cacheExpiry,
      cacheExpiryCompactionDelayMs: CACHE_EXPIRY_DELAY_MS,
      backgroundCompaction: () => enabled,
    });
    agents.on("event", (event) => {
      if (event.type === "error") result.errors.push(event.message);
    });
    return { store, agents };
  };
  let { store, agents } = start();
  const idle = (agentId: string) =>
    !agents
      .listQueue(agentId)
      .deliveries.some((delivery) => ["queued", "starting", "running"].includes(delivery.status));
  const contextState = (agentId: string): AgentContextState | undefined =>
    agents.getRuntimeSnapshot().contextStates?.find((state) => state.agentId === agentId);
  try {
    await runCauseEffect(agents.initialize());
    const agent = await runCauseEffect(
      agents.createAgent({
        name: `Claude background ${mode}`,
        description: "Checks the background compaction of a Claude session.",
        avatarSeed: "claude-background",
        avatarHue: null,
        initialMessage: "First message TOKENS=300000.",
        provider: "claude",
        model: CLAUDE_MODEL,
      }),
    );
    const runTurn = async (text: string) => {
      await runCauseEffect(agents.sendMessage({ agentId: agent.id, text }));
      await waitFor(`the message "${text}" to end`, () => {
        const found = agents.listQueue(agent.id).deliveries.find((item) => item.text === text);
        return found && found.status === "completed" && idle(agent.id);
      });
    };
    await waitFor("the first turn to end", () => idle(agent.id) && readLog(logPath).some((e) => e.event === "turn"));
    const threadId = store.list().find((item) => item.id === agent.id)?.threadId;
    if (!threadId) throw new Error("The agent has no chat thread.");
    const first = database.activeProviderSession(threadId, "claude")?.externalSessionId;
    if (!first) throw new Error("The agent has no Claude session.");
    result.firstSession = first;

    if (viaCacheExpiry) writeFileSync(releasePath, "");
    await runTurn("Second message TOKENS=600000.");
    let sourceBefore = readFileSync(join(projectsDir, `${first}.jsonl`), "utf8");
    if (viaCacheExpiry) {
      await waitFor("the copy to be ready", () => calls.prepared.includes(true));
      await waitFor("the switch before the prompt cache expires", () => calls.applied.some(Boolean), 15_000);
      cacheExpiry = false;
      result.compactionAtSwitch = structuredClone(
        await waitFor("the switch to show its compaction", () => {
          const compaction = contextState(agent.id)?.compaction;
          return compaction?.status === "completed" && compaction.afterTokens !== undefined ? compaction : null;
        }),
      );
      await runTurn("Third message on the copy TOKENS=300000.");
    } else {
      if (enabled)
        await waitFor("the copy to wait for its compaction", () =>
          readLog(logPath).some((e) => e.event === "compact-wait"),
        );
      await runTurn("Third message while the copy compacts TOKENS=700000.");
      sourceBefore = readFileSync(join(projectsDir, `${first}.jsonl`), "utf8");
      writeFileSync(releasePath, "");
      if (enabled) await waitFor("the copy to be ready", () => calls.prepared.includes(true));
    }
    if (mode === "changedCopy") {
      const copyId = readLog(logPath).find((entry) => entry.event === "compact-wait")?.session;
      if (!copyId) throw new Error("Claude did not make a copy.");
      const path = join(projectsDir, `${copyId}.jsonl`);
      const original = readFileSync(path, "utf8");
      const changed = original.replace('"isCompactSummary":true', '"isCompactSummary":null');
      if (original === changed) throw new Error("The copy has no compact summary.");
      await writeFile(`${path}.new`, changed);
      await rename(`${path}.new`, path);
    }
    await runTurn("Fourth message TOKENS=150000.");

    const log = readLog(logPath);
    result.copyCompactions = log.filter((entry) => entry.event === "compact" && entry.session !== first).length;
    result.liveCompactions = log.filter((entry) => entry.event === "live-compact").length;
    const copyStart = log.find((entry) => entry.event === "start" && entry.copy === true);
    result.copySession = copyStart?.session ?? null;
    result.activeSession = database.activeProviderSession(threadId, "claude")?.externalSessionId ?? null;
    result.sourceUnchanged = readFileSync(join(projectsDir, `${first}.jsonl`), "utf8") === sourceBefore;
    const copyPids = new Set(
      log
        .filter((entry) => entry.event === "compact" && entry.session === result.copySession)
        .map((entry) => entry.pid),
    );
    result.copyProcessExited =
      copyPids.size > 0 &&
      [...copyPids].every((pid) => log.some((entry) => entry.pid === pid && entry.event === "exit"));
    const state = contextState(agent.id);
    result.compaction = state?.compaction ?? null;
    result.usageAfter = state?.usage?.usedTokens ?? null;
    result.messagesBefore = database
      .readConversationPage(agent.id, threadId, { type: "latest" }, 200)
      .messages.map((message) => `${message.id}|${message.author}|${message.text}`);

    if (mode === "turn" && result.copySession) {
      const sourceTurn3 = transcriptEntries(first).filter(
        (entry) =>
          typeof entry.uuid === "string" &&
          (entry.type === "user" || entry.type === "assistant") &&
          JSON.stringify(entry.message).includes("700000"),
      );
      const copied = transcriptEntries(result.copySession).filter((entry) =>
        sourceTurn3.some((source) => isRecord(entry.forkedFrom) && entry.forkedFrom.messageUuid === source.uuid),
      );
      result.tail = {
        sourceUuids: sourceTurn3.map((entry) => String(entry.uuid)),
        copiedFrom: copied.map((entry) => (isRecord(entry.forkedFrom) ? String(entry.forkedFrom.messageUuid) : "")),
        sessionIds: copied.map((entry) => String(entry.sessionId)),
      };
    }
    if (enabled && result.copySession) result.copyHistory = await historyOf(result.copySession);

    await runCauseEffect(agents.stop());
    ({ store, agents } = start());
    await runCauseEffect(agents.initialize());
    const active = database.activeProviderSession(threadId, "claude");
    if (active)
      await waitFor(
        "the history of the active session to be read again",
        () => database.providerHistoryImport(active.id)?.state === "complete",
      );
    result.messagesAfterRestart = database
      .readConversationPage(agent.id, threadId, { type: "latest" }, 200)
      .messages.map((message) => `${message.id}|${message.author}|${message.text}`);

    if (mode === "changedCopy" || mode === "discard") {
      if (!calls.applied.includes(null) || calls.applied.some(Boolean) || result.activeSession !== first)
        failures.push("Claude adopted a changed or discarded copy.");
      if (log.find((entry) => entry.event === "turn" && entry.tokens === 150000)?.session !== first)
        failures.push("The fourth turn did not run on the original session.");
      if (mode === "discard" && result.copySession && existsSync(join(projectsDir, `${result.copySession}.jsonl`)))
        failures.push("The discarded copy still exists.");
    } else if (enabled) {
      if (!calls.prepared.includes(true)) failures.push("Claude did not prepare a compacted copy.");
      if (result.copyCompactions !== 1) failures.push(`The copy got ${result.copyCompactions} compactions, not 1.`);
      if (!result.copySession || result.copySession === first) failures.push("No copy session started.");
      if (result.activeSession !== result.copySession)
        failures.push("The active session in the database is not the compacted copy.");
      if (calls.applied.filter(Boolean).length !== 1)
        failures.push(`OpenBot switched ${calls.applied.filter(Boolean).length} times, not 1.`);
      if (result.copyProcessExited !== true) failures.push("The process that compacted the copy did not stop.");
      const third = log.find((entry) => entry.event === "turn" && entry.prompt.includes("Third message"));
      const fourth = log.find((entry) => entry.event === "turn" && entry.tokens === 150000);
      if (fourth?.session !== result.copySession) failures.push("The fourth turn did not run on the copy.");
      const itemIds = result.copyHistory?.flatMap((turn) => turn.items) ?? [];
      if (new Set(itemIds).size !== itemIds.length) failures.push("The copy history repeats an item.");
      const turnIds = result.copyHistory?.map((turn) => turn.turnId) ?? [];
      if (turnIds.join() !== [third?.uuid, fourth?.uuid].join())
        failures.push(`The copy history has the turns ${JSON.stringify(turnIds)}.`);
      if (mode === "turn") {
        if (
          result.tail?.sourceUuids.length !== 2 ||
          result.tail.copiedFrom.join() !== result.tail.sourceUuids.join() ||
          result.tail.sessionIds.some((id) => id !== result.copySession)
        )
          failures.push("The copy did not keep the third turn that ran after the cut.");
        if (!result.tail?.sourceUuids.every((uuid) => itemIds.includes(uuid)))
          failures.push("The copy history does not use the ids of the original third turn.");
      } else {
        if (third?.session !== result.copySession) failures.push("The third turn did not run on the copy.");
        const switched = result.compactionAtSwitch;
        if (switched?.status !== "completed" || switched.reason !== "cacheExpiry")
          failures.push("The chat did not show a completed compaction before the prompt cache expires.");
        if (switched?.beforeTokens !== 600000 || switched.afterTokens !== COPY_TOKENS)
          failures.push(`The compaction shows ${switched?.beforeTokens} to ${switched?.afterTokens} tokens.`);
      }
      if (result.compaction?.status !== "completed") failures.push("The chat shows no completed compaction.");
      if (result.usageAfter !== 150000) failures.push(`The context after the fourth turn is ${result.usageAfter}.`);
    } else {
      if (calls.prepared.length !== 0) failures.push(`Claude prepared ${calls.prepared.length} copies.`);
      if (result.copySession) failures.push("A copy session started while the switch was off.");
      if (result.copyCompactions !== 0) failures.push("A copy was compacted while the switch was off.");
      if (result.activeSession !== first) failures.push("The active session changed while the switch was off.");
    }
    if (result.liveCompactions !== 0) failures.push("The live session got a compact command.");
    if ((mode === "turn" || viaCacheExpiry) && result.sourceUnchanged !== true)
      failures.push("The source transcript changed after the third turn.");
    if (!enabled && log.find((entry) => entry.event === "turn" && entry.tokens === 150000)?.session !== first)
      failures.push("The fourth turn did not run on the first session.");
    const before = result.messagesBefore ?? [];
    const after = result.messagesAfterRestart ?? [];
    if (new Set(before.map((row) => row.split("|")[0])).size !== before.length)
      failures.push("The chat repeats a message.");
    if (before.filter((row) => row.includes("|user|")).length !== 4)
      failures.push(`The chat has ${before.filter((row) => row.includes("|user|")).length} user messages, not 4.`);
    if (before.filter((row) => row.includes("Answer ")).length !== 4)
      failures.push(`The chat has ${before.filter((row) => row.includes("Answer ")).length} answers, not 4.`);
    if (JSON.stringify([...before].sort()) !== JSON.stringify([...after].sort()))
      failures.push("The chat changed after a restart.");
    if (result.errors.length > 0) failures.push(`Errors: ${JSON.stringify(result.errors)}.`);
  } finally {
    await runCauseEffect(agents.stop()).catch(() => {});
    database.close();
  }
  return result;
}

const report: { passed: boolean; cases: CaseReport[]; error?: string } = { passed: false, cases: [] };

try {
  report.cases.push(await runCase("turn"));
  report.cases.push(await runCase("cacheExpiry"));
  report.cases.push(await runCase("off"));
  report.cases.push(await runCase("changedCopy"));
  report.cases.push(await runCase("discard"));
  report.passed = report.cases.every((entry) => entry.failures.length === 0);
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (!report.passed) process.exitCode = 1;
}
