import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  AGENT_PROVIDERS,
  type AgentEvent,
  type AgentModelId,
  agentPreferBackgroundTasksEnabled,
  defaultProviderModel,
  MODEL_SWITCH_ITEM_TYPES,
} from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { Effect } from "effect";
import { BACKGROUND_TASKS_BLOCK_START } from "../src/backend/agent/developer-instructions";
import { THREAD_TITLE_MARKER } from "../src/backend/agent/thread-title";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import type { AgentClient, AgentProvider, DiagnosticOrigin } from "../src/backend/agent-client";
import type { AppServerNotification, AppServerRequest, RequestId, ResponseDecoder } from "../src/backend/protocol";
import { providerSync } from "../src/backend/provider-client-effects";

const OUT = resolve(import.meta.dirname, "../.openbot-build/background-worker-model-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-background-worker-e2e-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const codexExecutable = join(root, "codex");
const claudeExecutable = join(root, "claude");
const CODEX_MODEL: AgentModelId = defaultProviderModel("codex");
const CLAUDE_WORKER: AgentModelId = defaultProviderModel("claude");
const CLAUDE_BACKUP: AgentModelId = CLAUDE_WORKER === "claude-sonnet-4-6" ? "claude-opus-4-6" : "claude-sonnet-4-6";
const ACP_MODEL: AgentModelId = "acp/standin/default";
const OVERLOADED_ERROR =
  'API Error: 529 {"type":"error","error":{"type":"overloaded_error","message":"Overloaded"},"request_id":"req_bg_e2e"}';

process.env.HOME = home;
process.env.OPENBOT_CODEX_PATH = codexExecutable;
process.env.OPENBOT_CLAUDE_PATH = claudeExecutable;
process.env.CODEX_HOME = join(home, ".codex");
process.env.CLAUDE_CONFIG_DIR = join(home, ".claude");
mkdirSync(home, { recursive: true });
await writeFile(
  codexExecutable,
  '#!/usr/bin/env node\nif (process.argv.includes("--version")) console.log("codex-cli 0.160.1");\n',
  {
    mode: 0o755,
  },
);
await writeFile(
  claudeExecutable,
  '#!/usr/bin/env node\nif (process.argv.includes("--version")) console.log("2.1.302 (Claude Code)");\n',
  {
    mode: 0o755,
  },
);

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { ProviderAccountStore } = await import("../src/backend/agent/provider-account-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

interface RecordedTurn {
  provider: AgentProvider;
  model: string;
  effort: string | null;
  configDir: string | null;
  threadId: string;
  turnId: string;
  inputText: string;
  hasBackgroundBlock: boolean;
  startedAt: number;
  completedAt: number;
}

const recordedTurns: RecordedTurn[] = [];
const failingModels = new Set<string>();
const failStartModels = new Set<string>();
let activeAcpTurns = 0;
let maxConcurrentAcpTurns = 0;
let codexRanDuringAcp = false;
let acpTurnDelayMs = 150;
let nextToolTaskId: string | null = null;
const toolCallResults: Array<{ tool: string; result: unknown }> = [];

interface ClientEvents {
  notification: [notification: AppServerNotification];
  request: [request: AppServerRequest];
  exit: [error: Error];
  diagnostic: [message: string, origin?: DiagnosticOrigin];
}

const TWO_EFFORTS = {
  defaultReasoningEffort: "medium",
  supportedReasoningEfforts: [{ reasoningEffort: "low" }, { reasoningEffort: "medium" }, { reasoningEffort: "high" }],
};

class StandInClient extends EventEmitter<ClientEvents> implements AgentClient {
  readonly provider: AgentProvider;
  readonly contextCompaction = "native" as const;
  readonly #configDir: string | null;
  readonly #pendingTools = new Map<RequestId, (result: unknown) => void>();
  #running = false;

  constructor(provider: AgentProvider, accountEnvironment?: Readonly<Record<string, string>>) {
    super();
    this.provider = provider;
    this.#configDir = accountEnvironment?.CLAUDE_CONFIG_DIR ?? accountEnvironment?.CODEX_HOME ?? null;
  }

  get running(): boolean {
    return this.#running;
  }

  start(): void {
    this.#running = true;
  }

  stop() {
    return providerSync(() => {
      this.#running = false;
    });
  }

  notify(_method: string, _params?: unknown) {
    return Effect.void;
  }

  respond(id: RequestId, result: unknown): void {
    const resolveTool = this.#pendingTools.get(id);
    if (!resolveTool) return;
    this.#pendingTools.delete(id);
    resolveTool(result);
  }

  respondError(id: RequestId, error: { code: number; message: string }): void {
    const resolveTool = this.#pendingTools.get(id);
    if (!resolveTool) return;
    this.#pendingTools.delete(id);
    resolveTool({ error });
  }

  #callDynamicTool(
    threadId: string,
    turnId: string,
    tool: string,
    args: { title?: string; brief?: string; taskId?: string; text?: string },
  ): Promise<unknown> {
    return new Promise((resolveCall) => {
      const id = randomUUID();
      const callId = `call-${randomUUID()}`;
      this.#pendingTools.set(id, (result) => {
        toolCallResults.push({ tool, result });
        resolveCall(result);
      });
      this.emit("request", {
        id,
        method: "item/tool/call",
        params: { threadId, turnId, callId, namespace: "openbot", tool, arguments: args },
      });
    });
  }

  request<T>(method: string, params: unknown, decoder: ResponseDecoder<T>) {
    return providerSync(() => {
      const record = isDynamicRecord(params) ? params : {};
      switch (method) {
        case "initialize":
          return decoder({});
        case "account/read":
          return decoder({
            account: {
              type: this.provider === "codex" ? "chatgpt" : this.provider,
              email: `${this.provider}@example.com`,
            },
          });
        case "account/rateLimits/read":
          return decoder({ rateLimits: null, rateLimitsByLimitId: null });
        case "model/list":
          if (this.provider === "codex")
            return decoder({ data: [{ model: CODEX_MODEL, displayName: "Codex", ...TWO_EFFORTS }] });
          if (this.provider === "claude")
            return decoder({
              data: [
                { model: CLAUDE_WORKER, displayName: "Claude Worker", ...TWO_EFFORTS },
                { model: CLAUDE_BACKUP, displayName: "Claude Backup", ...TWO_EFFORTS },
              ],
            });
          return decoder({
            data: [{ model: ACP_MODEL, displayName: "ACP StandIn", ...TWO_EFFORTS }],
          });
        case "plugin/list":
          return decoder({ marketplaces: [] });
        case "config/read":
          return decoder({ config: { mcp_servers: {} }, layers: [] });
        case "config/batchWrite":
          return decoder({});
        case "thread/start":
          return decoder({ thread: { id: `${this.provider}-thread-${randomUUID()}` } });
        case "thread/resume":
        case "thread/read":
          return decoder({ thread: { id: typeof record.threadId === "string" ? record.threadId : randomUUID() } });
        case "thread/unsubscribe":
          return decoder({ status: "Unsubscribed" });
        case "turn/interrupt":
          return decoder({ turnActive: false });
        case "turn/start": {
          const threadId = String(record.threadId ?? "");
          const model = String(record.model ?? "");
          const effort = typeof record.effort === "string" ? record.effort : null;
          if (failStartModels.has(model)) {
            throw new Error(`Simulated turn/start failure for ${model}`);
          }
          const turnId = `${this.provider}-turn-${randomUUID()}`;
          const inputParts = Array.isArray(record.input) ? record.input : [];
          const inputText = inputParts
            .map((part) => (isDynamicRecord(part) && typeof part.text === "string" ? part.text : ""))
            .join("\n");
          const isTitleTurn = inputText.includes(THREAD_TITLE_MARKER);
          setTimeout(() => {
            void this.#runTurn(threadId, turnId, model, effort, inputText, isTitleTurn);
          }, 10);
          return decoder({ turn: { id: turnId, status: "inProgress" } });
        }
        default:
          return decoder({});
      }
    });
  }

  async #runTurn(
    threadId: string,
    turnId: string,
    model: string,
    effort: string | null,
    inputText: string,
    isTitleTurn: boolean,
  ): Promise<void> {
    const startedAt = Date.now();
    this.emit("notification", {
      method: "turn/started",
      params: { threadId, turn: { id: turnId, status: "inProgress" } },
    });
    if (isTitleTurn) {
      const itemId = `item-${randomUUID()}`;
      this.emit("notification", {
        method: "item/completed",
        params: {
          threadId,
          turnId,
          item: { id: itemId, type: "agentMessage", text: '{"title":"Task"}', phase: "final_answer" },
        },
      });
      this.emit("notification", {
        method: "turn/completed",
        params: { threadId, turn: { id: turnId, status: "completed" } },
      });
      return;
    }
    if (this.provider === "acp") {
      activeAcpTurns += 1;
      maxConcurrentAcpTurns = Math.max(maxConcurrentAcpTurns, activeAcpTurns);
      await new Promise((done) => setTimeout(done, acpTurnDelayMs));
    }
    if (this.provider === "codex" && activeAcpTurns > 0) {
      codexRanDuringAcp = true;
    }
    let replyText = `Handled by ${this.provider}:${model}`;
    if (failingModels.has(model)) {
      recordedTurns.push({
        provider: this.provider,
        model,
        effort,
        configDir: this.#configDir,
        threadId,
        turnId,
        inputText,
        hasBackgroundBlock: inputText.includes(BACKGROUND_TASKS_BLOCK_START),
        startedAt,
        completedAt: Date.now(),
      });
      if (this.provider === "acp") activeAcpTurns -= 1;
      this.emit("notification", {
        method: "error",
        params: { threadId, turnId, willRetry: false, error: { message: OVERLOADED_ERROR } },
      });
      this.emit("notification", {
        method: "turn/completed",
        params: { threadId, turn: { id: turnId, status: "failed", error: { message: OVERLOADED_ERROR } } },
      });
      return;
    }

    const currentInput = inputText.split("--- current message ---").at(-1) ?? inputText;
    const startMatches = [...currentInput.matchAll(/\[CALL_START_TASK:([^|\]]+)\|([^\]]+)\]/gu)];
    for (const match of startMatches) {
      const title = match[1] ?? "Worker task";
      const brief = match[2] ?? "Run work";
      const toolResult = await this.#callDynamicTool(threadId, turnId, "start_task", { title, brief });
      const textItem =
        isDynamicRecord(toolResult) && Array.isArray(toolResult.contentItems)
          ? toolResult.contentItems.find((item) => isDynamicRecord(item) && typeof item.text === "string")
          : null;
      if (isDynamicRecord(textItem) && typeof textItem.text === "string") {
        try {
          const parsed = JSON.parse(textItem.text);
          if (isDynamicRecord(parsed) && typeof parsed.taskId === "string") nextToolTaskId = parsed.taskId;
        } catch {}
      }
      replyText = `Started task ${title}.`;
    }

    const msgMatch = /\[CALL_MESSAGE_TASK:([^|\]]+)\|([^\]]+)\]/u.exec(currentInput);
    if (msgMatch) {
      const taskId = msgMatch[1] === "LAST" ? (nextToolTaskId ?? "") : (msgMatch[1] ?? "");
      const message = msgMatch[2] ?? "Follow up";
      await this.#callDynamicTool(threadId, turnId, "message_task", { taskId, text: message });
      replyText = `Sent follow-up to ${taskId}.`;
    }

    if (this.provider === "codex") {
      this.emit("notification", {
        method: "thread/tokenUsage/updated",
        params: {
          threadId,
          turnId,
          tokenUsage: {
            total: { inputTokens: 120, cachedInputTokens: 0, outputTokens: 40, reasoningOutputTokens: 0 },
            last: { inputTokens: 120, cachedInputTokens: 0, outputTokens: 40, reasoningOutputTokens: 0 },
          },
        },
      });
    } else if (this.provider === "claude") {
      this.emit("notification", {
        method: "openbot/usage",
        params: {
          threadId,
          turnId,
          counterId: `counter-${turnId}`,
          modelUsage: {
            [model]: { inputTokens: 200, outputTokens: 60, cacheReadInputTokens: 0, cacheCreationInputTokens: 0 },
          },
        },
      });
    }

    const itemId = `item-${randomUUID()}`;
    this.emit("notification", {
      method: "item/completed",
      params: {
        threadId,
        turnId,
        item: { id: itemId, type: "agentMessage", text: replyText, phase: "final_answer" },
      },
    });
    const completedAt = Date.now();
    recordedTurns.push({
      provider: this.provider,
      model,
      effort,
      configDir: this.#configDir,
      threadId,
      turnId,
      inputText,
      hasBackgroundBlock: inputText.includes(BACKGROUND_TASKS_BLOCK_START),
      startedAt,
      completedAt,
    });
    if (this.provider === "acp") activeAcpTurns -= 1;
    this.emit("notification", {
      method: "turn/completed",
      params: { threadId, turn: { id: turnId, status: "completed" } },
    });
  }
}

const unused = () => Effect.die(new Error("Not used by this check."));
const browserStub: AgentBrowserHost = {
  listTabs: () => [],
  toolCanUseTab: () => false,
  beginTakeover: unused,
  endTakeover: () => {},
  userControlTabFor: () => null,
  awaitUserControlRelease: unused,
  resolveUploadTarget: unused,
  handleDynamicTool: () => Effect.succeed({ contentItems: [], success: true }),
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

async function waitFor(label: string, check: () => boolean, timeoutMs = 10_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (check()) return;
    await new Promise((done) => setTimeout(done, 25));
  }
  throw new Error(
    `Timed out waiting for: ${label} | turns=${JSON.stringify(recordedTurns.map((t) => ({ p: t.provider, m: t.model, bg: t.hasBackgroundBlock, in: t.inputText.slice(0, 60) })))} | tools=${JSON.stringify(toolCallResults)}`,
  );
}

const database = new OpenBotDatabase(userData);
const events: AgentEvent[] = [];

function startService(providerAccounts: InstanceType<typeof ProviderAccountStore>) {
  const store = new AgentStore(userData, home, database);
  const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
  const service = new AgentService({
    store,
    mailbox,
    browser: browserStub,
    providerAccounts,
    credentials: {
      apiKey: () => null,
      mcpServers: () => [],
      customProviders: () => [],
      customAgents: () => [
        {
          id: "standin",
          name: "StandIn",
          command: "standin",
          args: [],
          env: [],
          usagePrompt: null,
        },
      ],
    },
    preferredProvider: "codex",
    offProviders: AGENT_PROVIDERS.filter(
      (provider) => provider !== "codex" && provider !== "claude" && provider !== "acp",
    ),
    clientFactory: (provider, _cli, _confinement, accountEnvironment) =>
      new StandInClient(provider, accountEnvironment),
  });
  service.on("event", (event) => events.push(event));
  return { store, mailbox, service };
}

const checks: Array<{ name: string; ok: boolean; detail?: unknown }> = [];
function recordCheck(name: string, ok: boolean, detail?: unknown): void {
  checks.push({ name, ok, ...(detail === undefined ? {} : { detail }) });
  assert.ok(ok, `Check failed: ${name}${detail === undefined ? "" : ` (${JSON.stringify(detail)})`}`);
}

let service: InstanceType<typeof AgentService> | null = null;
try {
  await runCauseEffect(database.initialize());
  const providerAccounts = new ProviderAccountStore(
    join(userData, "openbot-provider-accounts-v1.json"),
    join(root, "provider-accounts"),
  );
  await runCauseEffect(providerAccounts.load());
  const extraAccount = await runCauseEffect(providerAccounts.create("claude"));
  assert.ok(extraAccount, "The extra Claude account exists.");
  let runtime = startService(providerAccounts);
  service = runtime.service;
  await runCauseEffect(service.initialize());
  await waitFor("the secondary Claude account to connect", () =>
    Boolean(
      service
        ?.getStatus()
        .providers?.find((row) => row.id === "claude")
        ?.accounts?.some((candidate) => candidate.id === extraAccount.id && candidate.state === "connected"),
    ),
  );

  const agent = await runCauseEffect(
    service.createAgent({
      name: "Coordinator",
      description: "Runs main chat and delegates tasks.",
      avatarSeed: "coord",
      avatarHue: null,
      provider: "codex",
      model: CODEX_MODEL,
      reasoningEffort: "medium",
      initialMessage: "Hello",
    }),
  );
  await waitFor("initial agent turn", () => recordedTurns.length >= 1);

  const currentService = () => {
    if (!service) throw new Error("Service not started");
    return service;
  };
  const mainThreadId = agent.threadId;
  if (!mainThreadId) throw new Error("Agent missing main threadId");
  const sendMain = async (text: string) => {
    const receipt = await runCauseEffect(currentService().sendMessage({ agentId: agent.id, text }));
    return receipt;
  };

  const directAnswerShown = (worker: RecordedTurn | undefined, taskId = nextToolTaskId) => {
    if (!worker || !taskId) return false;
    const reports = database
      .readConversation(agent.id, mainThreadId)
      .messages.filter((message) => message.id === `task-report:${taskId}:${worker.turnId}`);
    return (
      reports.length === 1 &&
      reports[0]?.author === "assistant" &&
      reports[0]?.status === "completed" &&
      reports[0]?.text === `Handled by ${worker.provider}:${worker.model}`
    );
  };
  const waitForSingleTask = async (label: string, before: number, taskId?: string) => {
    await waitFor(label, () => directAnswerShown(recordedTurns[before + 1], taskId));
    assert.equal(recordedTurns.length, before + 2, "A single task should not spend another main-chat turn.");
  };

  const countBefore1 = recordedTurns.length;
  await sendMain("[CALL_START_TASK:Matrix1|Check status 1]");
  await waitForSingleTask("Matrix 1 main + worker + report", countBefore1);
  const m1Turns = recordedTurns.slice(countBefore1);
  recordCheck(
    "Matrix (off, follow main): main turn has no background block, worker inherits codex, answer is shown directly",
    m1Turns[0]?.provider === "codex" &&
      m1Turns[0]?.hasBackgroundBlock === false &&
      m1Turns[1]?.provider === "codex" &&
      m1Turns[1]?.model === CODEX_MODEL &&
      m1Turns[1]?.hasBackgroundBlock === false &&
      m1Turns.length === 2,
    m1Turns.map((t) => ({ p: t.provider, m: t.model, bg: t.hasBackgroundBlock })),
  );

  await runCauseEffect(service.updateAgent({ agentId: agent.id, preferBackgroundTasks: true, workerModel: null }));
  const countBefore2 = recordedTurns.length;
  await sendMain("[CALL_START_TASK:Matrix2|Check status 2]");
  await waitForSingleTask("Matrix 2 main + worker + report", countBefore2);
  const m2Turns = recordedTurns.slice(countBefore2);
  recordCheck(
    "Matrix (on, follow main): main user turn has <openbot_background_tasks>, worker inherits codex, answer is shown directly",
    m2Turns[0]?.hasBackgroundBlock === true &&
      m2Turns[1]?.provider === "codex" &&
      m2Turns[1]?.model === CODEX_MODEL &&
      m2Turns[1]?.hasBackgroundBlock === false &&
      m2Turns.length === 2,
    m2Turns.map((t) => ({ p: t.provider, m: t.model, bg: t.hasBackgroundBlock })),
  );

  const countBeforeManual = recordedTurns.length;
  await runCauseEffect(service.startTask({ agentId: agent.id, text: "Manual user thread message" }));
  await waitFor("Manual user thread turn", () => recordedTurns.length >= countBeforeManual + 1);
  const manualTurn = recordedTurns[countBeforeManual];
  recordCheck(
    "Manual user thread does not receive <openbot_background_tasks> and inherits main chat model",
    manualTurn?.provider === "codex" && manualTurn?.model === CODEX_MODEL && manualTurn?.hasBackgroundBlock === false,
    manualTurn,
  );

  await runCauseEffect(
    service.updateAgent({
      agentId: agent.id,
      preferBackgroundTasks: false,
      workerModel: { provider: "claude", model: CLAUDE_WORKER, reasoningEffort: "low" },
    }),
  );
  const countBefore3 = recordedTurns.length;
  await sendMain("[CALL_START_TASK:Matrix3|Cross provider work]");
  await waitForSingleTask("Matrix 3 main + claude worker + report", countBefore3);
  const m3Turns = recordedTurns.slice(countBefore3);
  const m3TaskId = nextToolTaskId;
  recordCheck(
    "Matrix (off, claude worker): main stays codex without block, worker runs cross-provider on claude with low effort",
    m3Turns[0]?.provider === "codex" &&
      m3Turns[0]?.hasBackgroundBlock === false &&
      m3Turns[1]?.provider === "claude" &&
      m3Turns[1]?.model === CLAUDE_WORKER &&
      m3Turns[1]?.effort === "low" &&
      m3Turns[1]?.hasBackgroundBlock === false &&
      m3Turns.length === 2,
    m3Turns.map((t) => ({ p: t.provider, m: t.model, e: t.effort, bg: t.hasBackgroundBlock })),
  );

  const usageRows = database.connection
    .prepare("SELECT provider, model FROM agent_usage_records WHERE agent_id = ?")
    .all(agent.id)
    .flatMap((row) =>
      isDynamicRecord(row) && typeof row.provider === "string" && typeof row.model === "string"
        ? [{ provider: row.provider, model: row.model }]
        : [],
    );
  recordCheck(
    "Usage attribution records worker claude/CLAUDE_WORKER separately from main codex/CODEX_MODEL",
    usageRows.some((row) => row.provider === "claude" && row.model === CLAUDE_WORKER) &&
      usageRows.some((row) => row.provider === "codex" && row.model === CODEX_MODEL),
    usageRows,
  );

  const countBeforeManualCross = recordedTurns.length;
  await runCauseEffect(service.startTask({ agentId: agent.id, text: "Manual thread stays on main chat model" }));
  await waitFor("Manual thread with workerModel configured", () => recordedTurns.length >= countBeforeManualCross + 1);
  recordCheck(
    "Manual user-created side thread stays on main chat codex even when workerModel is set to claude",
    recordedTurns[countBeforeManualCross]?.provider === "codex" &&
      recordedTurns[countBeforeManualCross]?.model === CODEX_MODEL,
    recordedTurns[countBeforeManualCross],
  );

  await runCauseEffect(
    service.updateAgent({
      agentId: agent.id,
      preferBackgroundTasks: true,
      workerModel: {
        provider: "claude",
        model: CLAUDE_WORKER,
        providerAccountId: extraAccount.id,
        reasoningEffort: "low",
      },
    }),
  );
  const countBefore4 = recordedTurns.length;
  await sendMain("[CALL_START_TASK:Matrix4|Extra account worker]");
  await waitForSingleTask("Matrix 4 main + extra account worker + report", countBefore4);
  const m4TaskId = nextToolTaskId ?? "";
  if (!m4TaskId) throw new Error("Expected start_task to record m4TaskId");
  const m4Worker = recordedTurns[countBefore4 + 1];
  recordCheck(
    "Matrix (on, claude worker on extra account): worker runs in secondary account client slot",
    recordedTurns[countBefore4]?.hasBackgroundBlock === true &&
      m4Worker?.provider === "claude" &&
      m4Worker?.model === CLAUDE_WORKER &&
      m4Worker?.configDir?.includes(extraAccount.id) === true,
    { mainBg: recordedTurns[countBefore4]?.hasBackgroundBlock, worker: m4Worker },
  );

  await runCauseEffect(
    service.updateAgent({
      agentId: agent.id,
      workerModel: { provider: "claude", model: CLAUDE_BACKUP, reasoningEffort: "high" },
    }),
  );
  const countBeforeFollowUp = recordedTurns.length;
  await sendMain(`[CALL_MESSAGE_TASK:${m4TaskId}|Continue on bound model]`);
  await waitForSingleTask("Follow-up on existing bound task", countBeforeFollowUp, m4TaskId);
  const followUpWorker = recordedTurns[countBeforeFollowUp + 1];
  recordCheck(
    "Changing workerModel does not affect existing bound task follow-ups via message_task",
    followUpWorker?.provider === "claude" &&
      followUpWorker?.model === CLAUDE_WORKER &&
      followUpWorker?.configDir?.includes(extraAccount.id) === true,
    followUpWorker,
  );

  const countBeforeNewAfterChange = recordedTurns.length;
  await sendMain("[CALL_START_TASK:Matrix4New|New task gets new model]");
  await waitForSingleTask("New task after workerModel change", countBeforeNewAfterChange);
  const newWorker = recordedTurns[countBeforeNewAfterChange + 1];
  recordCheck(
    "New start_task after workerModel change uses the new model and reasoningEffort",
    newWorker?.provider === "claude" && newWorker?.model === CLAUDE_BACKUP && newWorker?.effort === "high",
    newWorker,
  );

  await runCauseEffect(service.updateAgent({ agentId: agent.id, name: "Coordinator Renamed" }));
  const afterPartial = runtime.store.get(agent.id);
  recordCheck(
    "Partial agent update preserves preferBackgroundTasks and workerModel",
    afterPartial?.name === "Coordinator Renamed" &&
      afterPartial?.preferBackgroundTasks === true &&
      afterPartial?.workerModel?.model === CLAUDE_BACKUP,
    afterPartial,
  );

  await runCauseEffect(service.stop());
  service = null;
  runtime = startService(providerAccounts);
  service = runtime.service;
  await runCauseEffect(service.initialize());
  await waitFor("the secondary Claude account to reconnect after restart", () =>
    Boolean(
      service
        ?.getStatus()
        .providers?.find((row) => row.id === "claude")
        ?.accounts?.some((candidate) => candidate.id === extraAccount.id && candidate.state === "connected"),
    ),
  );

  const persistedAgent = runtime.store.get(agent.id);
  const countBeforeAfterRestart = recordedTurns.length;
  await sendMain(`[CALL_MESSAGE_TASK:${m4TaskId}|Continue after restart]`);
  await waitForSingleTask("Follow-up after restart on persisted bound task", countBeforeAfterRestart, m4TaskId);
  const restartedFollowUp = recordedTurns[countBeforeAfterRestart + 1];
  recordCheck(
    "Settings and bound task modelChoice survive restart",
    persistedAgent?.preferBackgroundTasks === true &&
      persistedAgent?.workerModel?.model === CLAUDE_BACKUP &&
      restartedFollowUp?.provider === "claude" &&
      restartedFollowUp?.model === CLAUDE_WORKER &&
      restartedFollowUp?.configDir?.includes(extraAccount.id) === true,
    {
      persistedAgent: { bg: persistedAgent?.preferBackgroundTasks, wm: persistedAgent?.workerModel },
      restartedFollowUp,
    },
  );

  const legacyAgentId = "legacy-agent-compat";
  const legacyJson = JSON.stringify({
    id: legacyAgentId,
    name: "Legacy",
    title: "",
    description: "",
    notifications: true,
    provider: "codex",
    model: CODEX_MODEL,
    reasoningEffort: "medium",
    threadId: null,
    workspacePath: join(userData, "workspaces", legacyAgentId),
    preview: "",
    updatedAt: null,
    avatarSeed: "legacy",
    avatarHue: null,
    avatarUrl: null,
  });
  database.connection
    .prepare(
      "INSERT INTO projection_agents (agent_id, thread_id, model, updated_at, sort_order, agent_json, last_event_sequence) VALUES (?, NULL, ?, NULL, 99, ?, 99999)",
    )
    .run(legacyAgentId, CODEX_MODEL, legacyJson);
  const loadedLegacy = database.listAgents().find((candidate) => candidate.id === legacyAgentId);
  recordCheck(
    "Legacy agent_json without new fields loads with preferBackgroundTasks=false and workerModel=undefined",
    loadedLegacy !== undefined &&
      agentPreferBackgroundTasksEnabled(loadedLegacy) === false &&
      loadedLegacy.workerModel === undefined,
    loadedLegacy,
  );
  database.connection.prepare("DELETE FROM projection_agents WHERE agent_id = ?").run(legacyAgentId);

  await runCauseEffect(
    service.updateAgent({
      agentId: agent.id,
      preferBackgroundTasks: false,
      workerModel: { provider: "acp", model: ACP_MODEL, reasoningEffort: "medium" },
    }),
  );
  maxConcurrentAcpTurns = 0;
  codexRanDuringAcp = false;
  acpTurnDelayMs = 200;
  const countBeforeAcp = recordedTurns.length;
  await sendMain("[CALL_START_TASK:Acp1|First ACP task] [CALL_START_TASK:Acp2|Second ACP task]");
  await waitFor("first ACP turn running", () => activeAcpTurns > 0);
  await sendMain("Quick inline codex chat while ACP works");
  await waitFor(
    "Two ACP workers + reports + inline codex turn",
    () =>
      recordedTurns.slice(countBeforeAcp).filter((t) => t.provider === "acp").length >= 2 &&
      recordedTurns.slice(countBeforeAcp).filter((t) => t.provider === "codex" && t.inputText.includes("Quick inline"))
        .length >= 1 &&
      recordedTurns.slice(countBeforeAcp).filter((t) => t.provider === "codex" && t.inputText.includes('task "Acp2"'))
        .length >= 1,
    15_000,
  );
  await new Promise((done) => setTimeout(done, 40));
  const didCodexRunDuringAcp = () => codexRanDuringAcp;
  recordCheck(
    "Cross-provider concurrentTurns: false enforces one ACP turn at a time while codex main chat runs concurrently",
    maxConcurrentAcpTurns === 1 && didCodexRunDuringAcp(),
    { maxConcurrentAcpTurns, codexRanDuringAcp: didCodexRunDuringAcp() },
  );

  await runCauseEffect(
    service.updateAgent({
      agentId: agent.id,
      workerModel: { provider: "claude", model: CLAUDE_WORKER, reasoningEffort: "medium" },
      backupModels: {
        automatic: true,
        order: [{ provider: "claude", model: CLAUDE_BACKUP, reasoningEffort: "medium" }],
      },
    }),
  );
  failingModels.add(CLAUDE_WORKER);
  const mainThreadMessagesBeforeAuto = database.readConversation(agent.id, mainThreadId).messages.length;
  const countBeforeAutoFailover = recordedTurns.length;
  await sendMain("[CALL_START_TASK:AutoFailover|Run failover work]");
  await waitFor(
    "Automatic worker failover moves task to CLAUDE_BACKUP and reports back",
    () =>
      directAnswerShown(
        recordedTurns
          .slice(countBeforeAutoFailover)
          .find((turn) => turn.provider === "claude" && turn.model === CLAUDE_BACKUP),
      ),
    15_000,
  );
  const autoTaskId = nextToolTaskId ?? "";
  const autoTaskRow = runtime.store.database.connection
    .prepare("SELECT thread_id FROM projection_agent_threads WHERE thread_id = ?")
    .get(autoTaskId);
  const autoTaskThreadId =
    isDynamicRecord(autoTaskRow) && typeof autoTaskRow.thread_id === "string" ? autoTaskRow.thread_id : null;
  const autoTaskMessages = autoTaskThreadId ? database.readConversation(agent.id, autoTaskThreadId).messages : [];
  const mainAfterAuto = runtime.store.get(agent.id);
  const mainAddedAfterAuto = database
    .readConversation(agent.id, mainThreadId)
    .messages.slice(mainThreadMessagesBeforeAuto);
  recordCheck(
    "Automatic failover scopes to worker task only (task switches to CLAUDE_BACKUP with marker; main stays codex without switch marker)",
    recordedTurns.slice(countBeforeAutoFailover).filter((turn) => turn.provider === "codex").length === 1 &&
      mainAfterAuto?.provider === "codex" &&
      mainAfterAuto?.model === CODEX_MODEL &&
      autoTaskMessages.some((m) => m.itemType === MODEL_SWITCH_ITEM_TYPES["provider-error"]) &&
      !mainAddedAfterAuto.some((m) => m.itemType === MODEL_SWITCH_ITEM_TYPES["provider-error"]),
    {
      mainProvider: mainAfterAuto?.provider,
      mainModel: mainAfterAuto?.model,
      taskMarkers: autoTaskMessages.filter((m) => m.itemType?.startsWith("model-switch")).map((m) => m.itemType),
      mainMarkers: mainAddedAfterAuto.filter((m) => m.itemType?.startsWith("model-switch")).map((m) => m.itemType),
    },
  );

  await runCauseEffect(
    service.updateAgent({
      agentId: agent.id,
      backupModels: {
        automatic: false,
        order: [{ provider: "claude", model: CLAUDE_BACKUP, reasoningEffort: "medium" }],
      },
    }),
  );
  const countBeforeAskFailover = recordedTurns.length;
  await sendMain("[CALL_START_TASK:AskFailover|Run failing ask-mode work]");
  await waitFor(
    "Ask-mode worker error reports failure to main chat without mutating main chat or falling back",
    () =>
      recordedTurns
        .slice(countBeforeAskFailover)
        .some((t) => t.provider === "codex" && t.inputText.includes("AskFailover") && t.inputText.includes("failed")),
    15_000,
  );
  const askSlice = recordedTurns.slice(countBeforeAskFailover);
  const mainAfterAsk = runtime.store.get(agent.id);
  recordCheck(
    "Ask-mode failover does not switch task to backup or main chat and reports failure back to main chat",
    mainAfterAsk?.provider === "codex" &&
      mainAfterAsk?.model === CODEX_MODEL &&
      !askSlice.some((t) => t.model === CLAUDE_BACKUP),
    askSlice.map((t) => ({ p: t.provider, m: t.model })),
  );
  failingModels.delete(CLAUDE_WORKER);

  await runCauseEffect(service.updateAgent({ agentId: agent.id, backupModels: null }));
  failStartModels.add(CLAUDE_WORKER);
  const countBeforeStartFail = recordedTurns.length;
  await sendMain("[CALL_START_TASK:StartFail|Simulate turn/start error]");
  await waitFor(
    "Start failure before turn/started reports failed task back to main chat",
    () =>
      recordedTurns
        .slice(countBeforeStartFail)
        .some(
          (t) =>
            t.provider === "codex" &&
            t.inputText.includes("StartFail") &&
            t.inputText.includes("Simulated turn/start failure"),
        ),
    15_000,
  );
  failStartModels.delete(CLAUDE_WORKER);
  recordCheck("Start failure before turn/started reports back to main chat", true);

  mkdirSync(OUT, { recursive: true });
  const report = {
    passed: checks.every((c) => c.ok),
    total: checks.length,
    checks,
    turnCount: recordedTurns.length,
    toolCalls: toolCallResults.length,
    m3TaskId,
  };
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(
    `Background worker model E2E passed (${checks.length}/${checks.length}). Report: ${join(OUT, "report.json")}\n`,
  );
} finally {
  if (service) await runCauseEffect(service.stop());
  database.close();
  await rm(root, { recursive: true, force: true });
}
