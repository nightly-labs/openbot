import { EventEmitter } from "node:events";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type AgentEvent, defaultProviderModel } from "@openbot/contracts/ipc";
import { isString } from "@openbot/contracts/runtime-values";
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

const OUT = resolve(import.meta.dirname, "../.openbot-build/claude-prompt-suggestion-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-claude-prompt-suggestion-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const claudeConfig = join(home, ".claude");
const projectsDir = join(claudeConfig, "projects", "stand-in");
const claudeExecutable = join(root, "claude");
const logPath = join(root, "stand-in.jsonl");
const CLAUDE_MODEL = defaultProviderModel("claude");
const FAKE_SECRET = "ghp_FAKEFAKEFAKEFAKEFAKE0000";
const SECRET_MARKER = "ASK-FOR-SECRET";
const IGNORE_FLAG_MARKER = "IGNORE-SUGGESTION-FLAG";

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
const log = (entry) => fs.appendFileSync(${JSON.stringify(logPath)}, JSON.stringify({ pid: process.pid, sessionId, ...entry }) + "\\n");
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
let parentUuid = null;
let suggestionsOn = false;
let suggestionFlag = true;
let turns = 0;
const save = (entry) => {
  fs.appendFileSync(transcript, JSON.stringify({ ...entry, parentUuid, sessionId, timestamp: new Date().toISOString(), isSidechain: false }) + "\\n");
  parentUuid = entry.uuid;
};
const frame = (message) => ({ ...message, parent_tool_use_id: null, session_id: sessionId });
const turn = (message) => {
  const text = typeof message.message.content === "string" ? message.message.content : JSON.stringify(message.message);
  turns += 1;
  log({ prompt: text });
  save({ type: "user", uuid: message.uuid, message: message.message });
  const uuid = randomUUID();
  const reply = { id: "msg_" + uuid, type: "message", role: "assistant", model: ${JSON.stringify(CLAUDE_MODEL)},
    content: [{ type: "text", text: "Done." }], stop_reason: "end_turn", usage: { input_tokens: 1, output_tokens: 1 } };
  save({ type: "assistant", uuid, message: reply });
  write(frame({ type: "assistant", uuid, message: reply, user_message_uuid: message.uuid }));
  write(frame({ type: "result", subtype: "success", is_error: false, result: "Done.", uuid: randomUUID(),
    user_message_uuid: message.uuid, user_message_uuids: [message.uuid], terminal_reason: "completed",
    duration_ms: 1, duration_api_ms: 1, num_turns: 1, total_cost_usd: 0, usage: { input_tokens: 1, output_tokens: 1 },
    permission_denials: [] }));
  if (!suggestionsOn || (!suggestionFlag && !text.includes(${JSON.stringify(IGNORE_FLAG_MARKER)}))) return;
  const suggestion = text.includes(${JSON.stringify(SECRET_MARKER)})
    ? "Show me the key ${FAKE_SECRET} again"
    : "Run the next check, step " + turns;
  log({ suggested: suggestion });
  write({ type: "prompt_suggestion", suggestion, uuid: randomUUID(), session_id: sessionId });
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
      if (request.subtype === "initialize") {
        suggestionsOn = request.promptSuggestions === true;
        log({ initialize: true, promptSuggestions: request.promptSuggestions ?? null });
      }
      if (request.subtype === "apply_flag_settings" && request.settings && "promptSuggestionEnabled" in request.settings) {
        suggestionFlag = request.settings.promptSuggestionEnabled !== false;
        log({ suggestionFlag });
      }
      write({ type: "control_response", response: { subtype: "success", request_id: message.request_id, response: {} } });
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

let suggestionSetting = true;

class ClaudeStandIn extends EventEmitter<ClientEvents> implements AgentClient {
  readonly provider = "claude";
  readonly contextCompaction = "native";
  readonly compactsOnDemand = true;
  readonly #real: InstanceType<typeof ClaudeAgentClient>;
  readonly readHistory: ReadProviderHistory;

  constructor(cli: ClaudeCliInfo) {
    super();
    this.#real = new ClaudeAgentClient(
      cli,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      () => suggestionSetting,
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

type TurnCompleted = Extract<AgentEvent, { type: "turn-completed" }>;
type Suggestion = Extract<AgentEvent, { type: "prompt-suggestion" }>;

interface StandInEntry {
  pid: number;
  sessionId: string;
  prompt?: string;
  suggested?: string;
  initialize?: boolean;
  promptSuggestions?: unknown;
  suggestionFlag?: boolean;
}

const report: {
  cases: {
    userTurn?: {
      publicThreadId: string;
      turnId: string;
      suggestion: Suggestion;
      completedIndex: number;
      suggestionIndex: number;
      initializePromptSuggestions: unknown;
    };
    masking?: { sentByStandIn: string; emitted: string };
    settingOffNewSession?: {
      turnIds: string[];
      initializePromptSuggestions: unknown;
      flags: boolean[];
      standInSuggestionsWhileOff: number;
      suggestionEventsWhileOff: number;
      suggestionAfterOn: string;
    };
    settingOffRunningSession?: {
      offTurnId: string;
      sameProcessAsFirstTurn: boolean;
      flags: boolean[];
      standInSuggestionForOffTurn: string | null;
      markerTurnId: string;
      markerSuggestion: string;
      suggestionEventsForOffTurn: number;
    };
    agentSender?: {
      origin: string | null;
      agentTurnId: string;
      standInSuggestionForAgentTurn: string | null;
      flags: boolean[];
      markerTurnId: string;
      sameThread: boolean;
      suggestionEventsForAgentTurn: number;
    };
    everySuggestionFollowsUserTurn?: { suggestions: number; withoutUserTurn: string[] };
    errors?: string[];
  };
  passed: boolean;
  failures: string[];
  error?: string;
  standInLog?: StandInEntry[];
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

function decodeStandInEntry(line: string): StandInEntry[] {
  const entry = JSON.parse(line);
  if (!isRecord(entry) || typeof entry.pid !== "number" || !isString(entry.sessionId)) return [];
  return [
    {
      pid: entry.pid,
      sessionId: entry.sessionId,
      ...(isString(entry.prompt) ? { prompt: entry.prompt } : {}),
      ...(isString(entry.suggested) ? { suggested: entry.suggested } : {}),
      ...(entry.initialize === true ? { initialize: true, promptSuggestions: entry.promptSuggestions } : {}),
      ...(typeof entry.suggestionFlag === "boolean" ? { suggestionFlag: entry.suggestionFlag } : {}),
    },
  ];
}

const standInLog = (): StandInEntry[] =>
  existsSync(logPath) ? completeLines(readFileSync(logPath, "utf8")).filter(Boolean).flatMap(decodeStandInEntry) : [];
const promptEntry = (marker: string) => standInLog().find((entry) => entry.prompt?.includes(marker) === true);
const sessionWithPrompt = (marker: string) => promptEntry(marker)?.sessionId;
const initializeFor = (sessionId: string) =>
  standInLog().find((entry) => entry.sessionId === sessionId && entry.initialize === true)?.promptSuggestions;
const flagsFor = (sessionId: string) =>
  standInLog().flatMap((entry) =>
    entry.sessionId === sessionId && entry.suggestionFlag !== undefined ? [entry.suggestionFlag] : [],
  );
const suggestedSince = (sessionId: string, from: number) =>
  standInLog()
    .slice(from)
    .filter((entry) => entry.sessionId === sessionId && entry.suggested !== undefined);
const suggestedAfterPrompt = (marker: string): string | null => {
  const entries = standInLog();
  const start = entries.findIndex((entry) => entry.prompt?.includes(marker) === true);
  const prompt = entries[start];
  if (!prompt) return null;
  const next = entries
    .slice(start + 1)
    .find(
      (entry) => entry.sessionId === prompt.sessionId && (entry.prompt !== undefined || entry.suggested !== undefined),
    );
  return next?.suggested ?? null;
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
  promptSuggestions: () => suggestionSetting,
});
const events: AgentEvent[] = [];
const errors: { agentId: string | null; message: string }[] = [];
agents.on("event", (event) => {
  events.push(event);
  if (event.type === "error") errors.push({ agentId: event.agentId ?? null, message: event.message });
});
const idle = (agentId: string) =>
  !agents.listQueue(agentId).deliveries.some((delivery) => ["queued", "starting", "running"].includes(delivery.status));
const completions = (agentId: string): TurnCompleted[] =>
  events.filter((event): event is TurnCompleted => event.type === "turn-completed" && event.agentId === agentId);
const suggestions = (agentId?: string): Suggestion[] =>
  events.filter(
    (event): event is Suggestion =>
      event.type === "prompt-suggestion" && (agentId === undefined || event.agentId === agentId),
  );
const publicThread = (agentId: string) => {
  const threadId = store.list().find((item) => item.id === agentId)?.threadId;
  if (!threadId) throw new Error("The agent has no chat thread.");
  return threadId;
};
const nextCompletion = (agentId: string, before: number, label: string) =>
  waitFor(label, () => {
    const found = completions(agentId)[before];
    return found && idle(agentId) ? found : null;
  });
const suggestionFor = (agentId: string, turnId: string, label: string) =>
  waitFor(label, () => suggestions(agentId).find((event) => event.turnId === turnId));
const runTurn = async (agentId: string, text: string) => {
  const before = completions(agentId).length;
  await runCauseEffect(agents.sendMessage({ agentId, text }));
  return nextCompletion(agentId, before, `the message "${text}" to end`);
};
const createAgent = (name: string, initialMessage: string, requester?: string) =>
  runCauseEffect(
    agents.createAgent(
      {
        name,
        description: "Checks the suggested next prompt.",
        avatarSeed: name.toLowerCase(),
        avatarHue: null,
        initialMessage,
        provider: "claude",
        model: CLAUDE_MODEL,
      },
      undefined,
      undefined,
      undefined,
      false,
      false,
      requester ? { agentId: requester, requesterIds: [] } : undefined,
    ),
  );

try {
  await runCauseEffect(agents.initialize());

  const alpha = await createAgent("Alpha", "Alpha first message.");
  const alphaFirst = await nextCompletion(alpha.id, 0, "the first turn of Alpha to end");
  const alphaThread = publicThread(alpha.id);
  const firstSuggestion = await suggestionFor(alpha.id, alphaFirst.turnId, "the suggestion after the first turn");
  const alphaSession = sessionWithPrompt("Alpha first message.");
  report.cases.userTurn = {
    publicThreadId: alphaThread,
    turnId: alphaFirst.turnId,
    suggestion: firstSuggestion,
    completedIndex: events.indexOf(alphaFirst),
    suggestionIndex: events.indexOf(firstSuggestion),
    initializePromptSuggestions: alphaSession ? initializeFor(alphaSession) : "no session",
  };
  if (report.cases.userTurn.initializePromptSuggestions !== true)
    report.failures.push("The Claude CLI did not get promptSuggestions: true in initialize while the setting was on.");
  if (firstSuggestion.threadId !== alphaThread)
    report.failures.push(
      `The suggestion has thread ${firstSuggestion.threadId}, not the public thread ${alphaThread}.`,
    );
  if (alphaFirst.threadId !== alphaThread) report.failures.push("The turn-completed event has a different thread.");
  if (firstSuggestion.text !== "Run the next check, step 1")
    report.failures.push(`The suggestion text is "${firstSuggestion.text}".`);
  if (events.indexOf(firstSuggestion) < events.indexOf(alphaFirst))
    report.failures.push("The suggestion came before turn-completed.");
  if (alphaFirst.origin !== "user") report.failures.push(`The first turn has origin ${alphaFirst.origin}.`);

  const secretTurn = await runTurn(alpha.id, `Please ${SECRET_MARKER} for me.`);
  const masked = await suggestionFor(alpha.id, secretTurn.turnId, "the masked suggestion");
  const sentSecret =
    standInLog()
      .filter((entry) => entry.suggested !== undefined)
      .map((entry) => entry.suggested ?? "")
      .find((text) => text.includes(FAKE_SECRET)) ?? "";
  report.cases.masking = { sentByStandIn: sentSecret, emitted: masked.text };
  if (!sentSecret) report.failures.push("The stand-in did not send the suggestion with the fake key.");
  if (masked.text.includes(FAKE_SECRET) || masked.text.includes("FAKEFAKE"))
    report.failures.push("The suggestion shows the fake key.");
  if (masked.text !== "Show me the key [redacted] again")
    report.failures.push(`The masked suggestion is "${masked.text}".`);

  suggestionSetting = false;
  const offTurn = await runTurn(alpha.id, `Alpha message while the setting is off, ${IGNORE_FLAG_MARKER}.`);
  suggestionSetting = true;
  const markerTurn = await runTurn(alpha.id, "Alpha message after the setting is on again.");
  const markerSuggestion = await suggestionFor(alpha.id, markerTurn.turnId, "the suggestion after the setting is on");
  report.cases.settingOffRunningSession = {
    offTurnId: offTurn.turnId,
    sameProcessAsFirstTurn:
      promptEntry("Alpha message while the setting is off")?.pid === promptEntry("Alpha first message.")?.pid,
    flags: alphaSession ? flagsFor(alphaSession) : [],
    standInSuggestionForOffTurn: suggestedAfterPrompt("Alpha message while the setting is off"),
    markerTurnId: markerTurn.turnId,
    markerSuggestion: markerSuggestion.text,
    suggestionEventsForOffTurn: suggestions(alpha.id).filter((event) => event.turnId === offTurn.turnId).length,
  };
  if (!report.cases.settingOffRunningSession.sameProcessAsFirstTurn)
    report.failures.push(
      "The turn with the setting off ran in a new Claude CLI process, so the host drop was not checked.",
    );
  if (report.cases.settingOffRunningSession.flags.join() !== "false,true")
    report.failures.push(
      `The running Claude CLI got the suggestion flags ${report.cases.settingOffRunningSession.flags.join()}, not false,true.`,
    );
  if (report.cases.settingOffRunningSession.standInSuggestionForOffTurn === null)
    report.failures.push("The stand-in did not send a suggestion for the turn while the setting was off.");
  if (report.cases.settingOffRunningSession.suggestionEventsForOffTurn !== 0)
    report.failures.push("A suggestion event came for a turn that ended while the setting was off.");
  if (offTurn.threadId !== markerTurn.threadId) report.failures.push("The marker turn ran in a different thread.");

  suggestionSetting = false;
  const bravo = await createAgent("Bravo", "Bravo first message.");
  const bravoFirst = await nextCompletion(bravo.id, 0, "the first turn of Bravo to end");
  const bravoSecond = await runTurn(bravo.id, "Bravo second message.");
  const bravoSession = sessionWithPrompt("Bravo first message.");
  const standInSuggestionsWhileOff = bravoSession ? suggestedSince(bravoSession, 0).length : -1;
  const suggestionEventsWhileOff = suggestions(bravo.id).length;
  suggestionSetting = true;
  const bravoThird = await runTurn(bravo.id, "Bravo third message after the setting is on.");
  const bravoSuggestion = await suggestionFor(
    bravo.id,
    bravoThird.turnId,
    "the Bravo suggestion after the setting is on",
  );
  report.cases.settingOffNewSession = {
    turnIds: [bravoFirst.turnId, bravoSecond.turnId, bravoThird.turnId],
    initializePromptSuggestions: bravoSession ? (initializeFor(bravoSession) ?? null) : "no session",
    flags: bravoSession ? flagsFor(bravoSession) : [],
    standInSuggestionsWhileOff,
    suggestionEventsWhileOff,
    suggestionAfterOn: bravoSuggestion.text,
  };
  if (!bravoSession) report.failures.push("The stand-in has no session for Bravo.");
  if (report.cases.settingOffNewSession.initializePromptSuggestions !== true)
    report.failures.push("The Claude CLI did not get promptSuggestions: true in initialize.");
  if (report.cases.settingOffNewSession.flags.join() !== "false,true")
    report.failures.push(
      `The Bravo Claude CLI got the suggestion flags ${report.cases.settingOffNewSession.flags.join()}, not false,true.`,
    );
  if (standInSuggestionsWhileOff !== 0) report.failures.push("The stand-in sent suggestions while the flag was off.");
  if (suggestionEventsWhileOff !== 0)
    report.failures.push("A suggestion event came for Bravo while the setting was off.");

  const charlie = await createAgent("Charlie", `Charlie request from Alpha, ${IGNORE_FLAG_MARKER}.`, alpha.id);
  const charlieFirst = await nextCompletion(charlie.id, 0, "the first turn of Charlie to end");
  const charlieMarker = await runTurn(charlie.id, "Charlie message from the user.");
  await suggestionFor(charlie.id, charlieMarker.turnId, "the suggestion after the user turn of Charlie");
  const charlieSession = sessionWithPrompt("Charlie request from Alpha");
  report.cases.agentSender = {
    origin: charlieFirst.origin ?? null,
    agentTurnId: charlieFirst.turnId,
    standInSuggestionForAgentTurn: suggestedAfterPrompt("Charlie request from Alpha"),
    flags: charlieSession ? flagsFor(charlieSession) : [],
    markerTurnId: charlieMarker.turnId,
    sameThread: charlieFirst.threadId === charlieMarker.threadId,
    suggestionEventsForAgentTurn: suggestions(charlie.id).filter((event) => event.turnId === charlieFirst.turnId)
      .length,
  };
  if (charlieFirst.origin !== "agent") report.failures.push(`The Charlie request has origin ${charlieFirst.origin}.`);
  if (report.cases.agentSender.standInSuggestionForAgentTurn === null)
    report.failures.push("The stand-in did not send a suggestion for the turn from the other agent.");
  if (report.cases.agentSender.flags.join() !== "false,true")
    report.failures.push(
      `The Charlie Claude CLI got the suggestion flags ${report.cases.agentSender.flags.join()}, not false,true.`,
    );
  if (!report.cases.agentSender.sameThread)
    report.failures.push("The marker turn of Charlie ran in a different thread, so the absence check is not ordered.");
  if (report.cases.agentSender.suggestionEventsForAgentTurn !== 0)
    report.failures.push("A suggestion event came for a turn from another agent.");

  await waitFor("all agents to be idle", () => [alpha.id, bravo.id, charlie.id].every(idle));
  const userTurnIds = new Set(
    events
      .filter((event): event is TurnCompleted => event.type === "turn-completed" && event.origin === "user")
      .map((event) => event.turnId),
  );
  const withoutUserTurn = suggestions()
    .filter((event) => !userTurnIds.has(event.turnId))
    .map((event) => event.turnId);
  report.cases.everySuggestionFollowsUserTurn = { suggestions: suggestions().length, withoutUserTurn };
  if (withoutUserTurn.length > 0) report.failures.push("A suggestion event has no completed user turn.");

  const agentErrors = errors.map((error) => error.message);
  report.cases.errors = agentErrors;
  if (agentErrors.length > 0) report.failures.push(`Errors: ${JSON.stringify(agentErrors)}.`);
  report.passed = report.failures.length === 0;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  report.standInLog = standInLog();
} finally {
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (!report.passed) process.exitCode = 1;
}
