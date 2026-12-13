import { EventEmitter } from "node:events";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { AGENT_PROVIDERS, defaultProviderModel } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import type { AgentClient, DiagnosticOrigin } from "../src/backend/agent-client";
import type { ClaudeCliInfo } from "../src/backend/cli";
import {
  type AppServerNotification,
  type AppServerRequest,
  getArray,
  getString,
  isRecord,
  type RequestId,
  type ResponseDecoder,
} from "../src/backend/protocol";
import { providerSync } from "../src/backend/provider-client-effects";
import type { ReadProviderHistory } from "../src/backend/provider-history";

const LONG_LINES = process.argv.includes("--long-lines");
const OUT = resolve(
  import.meta.dirname,
  `../.openbot-build/claude-compaction-instructions-e2e${LONG_LINES ? "-long-lines" : ""}`,
);
const root = await mkdtemp(join(tmpdir(), "openbot-claude-compaction-instructions-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const providerState = join(root, "provider-state");
const CLAUDE_MODEL = defaultProviderModel("claude");
const COMPACT_MESSAGE = "E2E-compact during this turn";
const NEXT_MESSAGE = "E2E-next turn";
const TOOL_STEPS = 3;
const HOOK_CAP = 10_000;
const INSTRUCTION_LIMIT = 32_000;
const RULE_COUNT = LONG_LINES ? 7 : 480;
const RULE_FILLER = LONG_LINES ? 4_500 : 30;
const ruleStart = (index: number) => `RULE-${String(index + 1).padStart(4, "0")}-START`;
const ruleEnd = (index: number) => `RULE-${String(index + 1).padStart(4, "0")}-END`;
const RULES = Array.from(
  { length: RULE_COUNT },
  (_, index) =>
    `${ruleStart(index)} ${"keep this rule of the compaction check in mind ".repeat(RULE_FILLER).slice(0, RULE_FILLER)} ${ruleEnd(index)}`,
);
const INSTRUCTIONS = RULES.join("\n");

interface MainRequest {
  turn: string;
  afterCompaction: boolean;
  rulesFound: number;
  firstRule: number;
  lastRule: number;
  parts: string[];
  replyLanguageBlocks: number;
  savedToFile: boolean;
  lastUserTextHasRules: boolean;
}

const mainRequests: MainRequest[] = [];
let compacted = false;
let toolSteps = 0;

const event = <Data extends object>(type: string, data: Data) =>
  `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`;
const messageStart = (inputTokens: number) =>
  event("message_start", {
    message: {
      id: `msg_${mainRequests.length}_${Date.now()}`,
      type: "message",
      role: "assistant",
      model: CLAUDE_MODEL,
      content: [],
      stop_reason: null,
      usage: { input_tokens: inputTokens, output_tokens: 1 },
    },
  });
const textStream = (text: string, inputTokens = 100) =>
  [
    messageStart(inputTokens),
    event("content_block_start", { index: 0, content_block: { type: "text", text: "" } }),
    event("content_block_delta", { index: 0, delta: { type: "text_delta", text } }),
    event("content_block_stop", { index: 0 }),
    event("message_delta", { delta: { stop_reason: "end_turn", stop_sequence: null }, usage: { output_tokens: 1 } }),
    event("message_stop", {}),
  ].join("");
const toolStream = (step: number, inputTokens: number) =>
  [
    messageStart(inputTokens),
    event("content_block_start", {
      index: 0,
      content_block: { type: "tool_use", id: `toolu_e2e_${step}_${Date.now()}`, name: "Read", input: {} },
    }),
    event("content_block_delta", {
      index: 0,
      delta: {
        type: "input_json_delta",
        partial_json: JSON.stringify({ file_path: join(root, `missing-${step}.txt`) }),
      },
    }),
    event("content_block_stop", { index: 0 }),
    event("message_delta", { delta: { stop_reason: "tool_use", stop_sequence: null }, usage: { output_tokens: 1 } }),
    event("message_stop", {}),
  ].join("");

const userTexts = (body: unknown): string[] =>
  getArray(body, "messages")
    .filter((message) => getString(message, "role") === "user")
    .map((message) => {
      const content = isRecord(message) ? message.content : undefined;
      if (typeof content === "string") return content;
      return getArray(message, "content")
        .map((part) => (getString(part, "type") === "text" ? (getString(part, "text") ?? "") : ""))
        .join("\n");
    });
const ruleNumbers = (raw: string) =>
  RULES.flatMap((_, index) => (raw.includes(ruleStart(index)) && raw.includes(ruleEnd(index)) ? [index + 1] : []));
const record = (turn: string, raw: string, body: unknown) => {
  const found = ruleNumbers(raw);
  const texts = userTexts(body);
  mainRequests.push({
    turn,
    afterCompaction: compacted,
    rulesFound: found.length,
    firstRule: found[0] ?? 0,
    lastRule: found.at(-1) ?? 0,
    parts: [...raw.matchAll(/\[Part (\d+) of (\d+)\./gu)].map((match) => `${match[1]}/${match[2]}`),
    replyLanguageBlocks: raw.split("<openbot_reply_language>").length - 1,
    savedToFile: raw.includes("Output too large"),
    lastUserTextHasRules: (texts.at(-1) ?? "").includes(ruleStart(0)),
  });
};

const api = createServer((request, response) => {
  let raw = "";
  request.on("data", (chunk) => {
    raw += chunk;
  });
  request.on("end", () => {
    const body = raw ? JSON.parse(raw) : {};
    if (body.stream !== true) {
      response.setHeader("content-type", "application/json");
      response.end(
        JSON.stringify({
          id: "msg_check",
          type: "message",
          role: "assistant",
          model: CLAUDE_MODEL,
          content: [{ type: "text", text: "ok" }],
          stop_reason: "end_turn",
          stop_sequence: null,
          usage: { input_tokens: 1, output_tokens: 1 },
        }),
      );
      return;
    }
    response.setHeader("content-type", "text/event-stream");
    if (raw.includes("Respond with TEXT ONLY")) {
      compacted = true;
      response.end(textStream("<summary>The user asked to run a few steps.</summary>", 500));
      return;
    }
    const texts = userTexts(body);
    const turn = texts.some((text) => text.includes(NEXT_MESSAGE))
      ? "next"
      : texts.some((text) => text.includes(COMPACT_MESSAGE)) || compacted
        ? "compact"
        : "first";
    if (turn === "first") {
      response.end(textStream("Done."));
      return;
    }
    record(turn, raw, body);
    if (turn === "compact" && toolSteps < TOOL_STEPS) {
      toolSteps += 1;
      response.end(toolStream(toolSteps, compacted ? 2_000 : 190_000));
      return;
    }
    response.end(textStream("Done.", 2_000));
  });
});
await new Promise<void>((done) => api.listen(0, "127.0.0.1", done));

process.env.HOME = home;
process.env.CLAUDE_CONFIG_DIR = join(home, ".claude");
const sdkClaude = () =>
  join(
    dirname(
      createRequire(import.meta.url).resolve(
        `@anthropic-ai/claude-agent-sdk-${process.platform}-${process.arch}/package.json`,
      ),
    ),
    process.platform === "win32" ? "claude.exe" : "claude",
  );
process.env.OPENBOT_CLAUDE_PATH = process.env.OPENBOT_E2E_CLAUDE_CLI ?? sdkClaude();
const address = api.address();
process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${typeof address === "object" && address ? address.port : 0}`;
process.env.ANTHROPIC_API_KEY = "sk-ant-e2e";
process.env.CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC = "1";
process.env.CLAUDE_CODE_AUTO_COMPACT_WINDOW = "40000";
delete process.env.ANTHROPIC_AUTH_TOKEN;
delete process.env.CLAUDE_CODE_OAUTH_TOKEN;
mkdirSync(process.env.CLAUDE_CONFIG_DIR, { recursive: true });
writeFileSync(join(process.env.CLAUDE_CONFIG_DIR, "settings.json"), "{}");

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { ClaudeAgentClient } = await import("../src/backend/claude-client");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

interface ClientEvents {
  notification: [notification: AppServerNotification];
  request: [request: AppServerRequest];
  exit: [error: Error];
  diagnostic: [message: string, origin?: DiagnosticOrigin];
}

class ClaudeWithFakeAccount extends EventEmitter<ClientEvents> implements AgentClient {
  readonly provider = "claude";
  readonly contextCompaction = "native";
  readonly turnContext = true;
  readonly #real: InstanceType<typeof ClaudeAgentClient>;
  readonly readHistory: ReadProviderHistory;

  constructor(cli: ClaudeCliInfo) {
    super();
    this.#real = new ClaudeAgentClient(
      cli,
      undefined,
      undefined,
      30_000,
      undefined,
      undefined,
      undefined,
      undefined,
      providerState,
    );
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
        return providerSync(() => decoder({ account: { type: "apiKey" } }));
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

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 120_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

const report: {
  cli: string | undefined;
  instructionCharacters: number;
  rules: number;
  compacted: boolean;
  statuses: Record<string, string | null>;
  mainRequests: MainRequest[];
  passed: boolean;
  failures: string[];
  error?: string;
} = {
  cli: undefined,
  instructionCharacters: INSTRUCTIONS.length,
  rules: RULES.length,
  compacted: false,
  statuses: {},
  mainRequests,
  passed: false,
  failures: [],
};

const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const agents = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: "claude",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "claude"),
  clientFactory: (_provider, cli) => {
    report.cli = `${cli.executable} (${cli.source}, ${cli.version})`;
    return new ClaudeWithFakeAccount(cli);
  },
});
await runCauseEffect(agents.initialize());

const idle = (agentId: string) =>
  !agents.listQueue(agentId).deliveries.some((delivery) => ["queued", "starting", "running"].includes(delivery.status));
const send = async (agentId: string, text: string) => {
  await runCauseEffect(agents.sendMessage({ agentId, text }));
  const delivery = await waitFor(`"${text}" to settle`, () => {
    const found = agents.listQueue(agentId).deliveries.find((item) => item.text === text);
    return found && ["completed", "failed", "interrupted", "cancelled"].includes(found.status) && idle(agentId)
      ? found
      : null;
  });
  report.statuses[text] = delivery.status;
};

try {
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Rules",
      description: "Keeps a long instruction file after a compaction.",
      avatarSeed: "rules",
      avatarHue: null,
      initialMessage: "E2E-hello",
      provider: "claude",
      model: CLAUDE_MODEL,
    }),
  );
  await waitFor("the first turn", () => idle(agent.id));
  writeFileSync(join(agent.workspacePath, "AGENTS.md"), `${INSTRUCTIONS}\n`);

  await send(agent.id, COMPACT_MESSAGE);
  await send(agent.id, NEXT_MESSAGE);
  report.compacted = compacted;

  const fail = (text: string) => report.failures.push(text);
  if (!compacted) fail("Claude Code did not compact the context.");
  for (const [text, status] of Object.entries(report.statuses))
    if (status !== "completed") fail(`"${text}" ended as ${status}, not completed.`);
  const beforeCompaction = mainRequests.find((item) => item.turn === "compact" && !item.afterCompaction);
  if (beforeCompaction?.rulesFound !== RULES.length)
    fail(`The turn start sent ${beforeCompaction?.rulesFound ?? 0} of ${RULES.length} rules.`);
  const afterCompaction = mainRequests.filter((item) => item.turn === "compact" && item.afterCompaction);
  if (afterCompaction.length === 0) fail("No request of the turn came after the compaction.");
  for (const [index, item] of afterCompaction.entries()) {
    if (item.rulesFound !== RULES.length)
      fail(`Request ${index + 1} after the compaction has ${item.rulesFound} of ${RULES.length} rules.`);
    if (item.savedToFile) fail(`Request ${index + 1} after the compaction has a hook text saved to a file.`);
    if (item.replyLanguageBlocks !== 1)
      fail(`Request ${index + 1} after the compaction has ${item.replyLanguageBlocks} reply-language blocks, not 1.`);
    const total = Number(item.parts[0]?.split("/")[1] ?? 0);
    const ordered = Array.from({ length: total }, (_, part) => `${part + 1}/${total}`);
    if (total < 2 || JSON.stringify(item.parts) !== JSON.stringify(ordered))
      fail(`Request ${index + 1} after the compaction has the parts ${JSON.stringify(item.parts)}.`);
  }
  const next = mainRequests.find((item) => item.turn === "next");
  if (!next) fail("The next turn sent no request.");
  else if (next.lastUserTextHasRules) fail("The next turn sent the instruction file again.");
  if (INSTRUCTIONS.length <= HOOK_CAP) fail("The instruction file is not longer than the hook limit.");
  if (INSTRUCTIONS.length > INSTRUCTION_LIMIT)
    fail("The instruction file is longer than the limit that OpenBot reads.");
  report.passed = report.failures.length === 0;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  api.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${JSON.stringify({ ...report, mainRequests: mainRequests.length }, null, 2)}\n`);
  if (!report.passed) process.exitCode = 1;
}
