import { EventEmitter } from "node:events";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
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

const OUT = resolve(import.meta.dirname, "../.openbot-build/claude-background-wake-language-e2e");
const REMINDER = "A background task notification woke you.";
const root = await mkdtemp(join(tmpdir(), "openbot-claude-background-wake-language-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const providerState = join(root, "provider-state");
const CLAUDE_MODEL = defaultProviderModel("claude");
const BUNDLED_CLI = resolve(
  import.meta.dirname,
  `../node_modules/@anthropic-ai/claude-agent-sdk-${process.platform}-${process.arch}/claude`,
);
const SECOND_STEP_GATE = join(root, "second-step-may-finish");

interface SentRequest {
  kind: "prompt" | "toolResult" | "wake" | "summary";
  reminder: boolean;
}

const sent: SentRequest[] = [];
const fromLastUser = (body: unknown): unknown[] => {
  const messages = getArray(body, "messages");
  const last = messages.findLastIndex((message) => getString(message, "role") === "user");
  return last < 0 ? [] : messages.slice(last);
};
const lastUserParts = (body: unknown): unknown[] => {
  const last = fromLastUser(body)[0];
  const content = isRecord(last) ? last.content : undefined;
  return typeof content === "string" ? [{ type: "text", text: content }] : getArray(last, "content");
};
const partText = (part: unknown): string => (getString(part, "type") === "text" ? (getString(part, "text") ?? "") : "");
const event = <Data extends object>(type: string, data: Data) =>
  `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`;
const stream = (block: { type: "text"; text: string } | { type: "tools"; commands: string[] }, inputTokens = 1) => {
  const head = event("message_start", {
    message: {
      id: `msg_${sent.length}`,
      type: "message",
      role: "assistant",
      model: CLAUDE_MODEL,
      content: [],
      stop_reason: null,
      usage: { input_tokens: inputTokens, output_tokens: 1 },
    },
  });
  const blocks =
    block.type === "text"
      ? [
          event("content_block_start", { index: 0, content_block: { type: "text", text: "" } }),
          event("content_block_delta", { index: 0, delta: { type: "text_delta", text: block.text } }),
          event("content_block_stop", { index: 0 }),
        ]
      : block.commands.flatMap((command, index) => [
          event("content_block_start", {
            index,
            content_block: { type: "tool_use", id: `toolu_${index}_${Date.now()}`, name: "Bash", input: {} },
          }),
          event("content_block_delta", {
            index,
            delta: {
              type: "input_json_delta",
              partial_json: JSON.stringify({ command, description: "Background step", run_in_background: true }),
            },
          }),
          event("content_block_stop", { index }),
        ]);
  const stop = block.type === "text" ? "end_turn" : "tool_use";
  return [
    head,
    ...blocks,
    event("message_delta", { delta: { stop_reason: stop, stop_sequence: null }, usage: { output_tokens: 1 } }),
    event("message_stop", {}),
  ].join("");
};
const reply = (body: unknown) => {
  const parts = lastUserParts(body);
  const texts = parts.map(partText);
  const reminder = JSON.stringify(fromLastUser(body)).includes(REMINDER);
  if (texts.some((text) => text.includes("Respond with TEXT ONLY"))) {
    sent.push({ kind: "summary", reminder });
    return stream({ type: "text", text: "<summary>The user asked for two background steps.</summary>" });
  }
  if (texts.some((text) => text.startsWith("[SUGGESTION MODE:"))) return stream({ type: "text", text: "" });
  if (texts.some((text) => text.includes("<task-notification>"))) {
    sent.push({ kind: "wake", reminder });
    writeFileSync(SECOND_STEP_GATE, "");
    return stream({ type: "text", text: `Step ${sent.filter((item) => item.kind === "wake").length} finished.` });
  }
  if (parts.some((part) => getString(part, "type") === "tool_result")) {
    sent.push({ kind: "toolResult", reminder });
    return stream({ type: "text", text: "Both steps run in the background." }, 190_000);
  }
  sent.push({ kind: "prompt", reminder });
  return stream({
    type: "tools",
    commands: [
      "sleep 1; echo first",
      `while [ ! -e ${JSON.stringify(SECOND_STEP_GATE)} ]; do sleep 0.1; done; echo second`,
    ],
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
    response.end(reply(body));
  });
});
await new Promise<void>((done) => api.listen(0, "127.0.0.1", done));

process.env.HOME = home;
process.env.CLAUDE_CONFIG_DIR = join(home, ".claude");
process.env.OPENBOT_CLAUDE_PATH =
  process.env.OPENBOT_E2E_CLAUDE_CLI ??
  (existsSync(BUNDLED_CLI) ? BUNDLED_CLI : join(homedir(), ".local", "bin", "claude"));
const address = api.address();
process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${typeof address === "object" && address ? address.port : 0}`;
process.env.ANTHROPIC_API_KEY = "sk-ant-e2e";
process.env.CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC = "1";
process.env.CLAUDE_CODE_AUTO_COMPACT_WINDOW = "40000";
mkdirSync(process.env.CLAUDE_CONFIG_DIR, { recursive: true });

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

async function waitFor<T>(
  label: string,
  read: () => T | null | undefined | false | Promise<T | null | undefined | false>,
  timeoutMs = 60_000,
): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = await read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

const report: {
  cli: string | undefined;
  requests: SentRequest[];
  shownTexts: string[];
  passed: boolean;
  failures: string[];
  error?: string;
} = { cli: process.env.OPENBOT_CLAUDE_PATH, requests: sent, shownTexts: [], passed: false, failures: [] };

const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const agents = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: "claude",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "claude"),
  clientFactory: (_provider, cli) => new ClaudeWithFakeAccount(cli),
});

try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Background",
      description: "Starts background steps and answers when they finish.",
      avatarSeed: "background",
      avatarHue: null,
      initialMessage: "E2E-run two background steps.",
      provider: "claude",
      model: CLAUDE_MODEL,
    }),
  );
  const wakes = () => sent.filter((item) => item.kind === "wake");
  await waitFor("two background task wakes", () => wakes().length >= 2, 90_000);
  const conversation = await waitFor("the replies to both wakes", async () => {
    const snapshot = await runCauseEffect(agents.readConversation(agent.id));
    return snapshot.messages.some((message) => message.text.includes("Step 2 finished.")) ? snapshot : null;
  });
  report.shownTexts = conversation.messages.map((message) => message.text);

  const summary = sent.findIndex((request) => request.kind === "summary");
  const firstWake = sent.findIndex((request) => request.kind === "wake");
  if (summary < 0 || summary > firstWake) report.failures.push("the context was not summarized before the first wake.");
  for (const [index, wake] of wakes().entries())
    if (!wake.reminder) report.failures.push(`wake ${index + 1}: the request had no reply-language reminder.`);
  for (const item of sent.filter((request) => request.kind !== "wake" && request.reminder))
    report.failures.push(`${item.kind}: an OpenBot prompt or tool result got the background wake reminder.`);
  if (report.shownTexts.some((text) => text.includes(REMINDER)))
    report.failures.push("the chat shows the reminder text to the user.");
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
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (!report.passed) process.exitCode = 1;
}
