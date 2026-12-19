import { randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type AgentSummary, defaultProviderModel } from "@openbot/contracts/ipc";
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

const OUT = resolve(import.meta.dirname, "../.openbot-build/claude-missing-session-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-claude-missing-session-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const spawnLog = join(root, "claude-spawns.jsonl");
const claudeExecutable = join(root, "claude");
const missingList = join(root, "missing-sessions.txt");
const CLAUDE_MODEL = defaultProviderModel("claude");
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

process.env.HOME = home;
process.env.OPENBOT_CLAUDE_PATH = claudeExecutable;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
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
  process.stdout.write("2.1.332 (Claude Code)\\n");
  process.exit(0);
}
fs.appendFileSync(${JSON.stringify(spawnLog)}, JSON.stringify({ pid: process.pid, argv: args }) + "\\n");
const option = (name) => {
  const index = args.findIndex((arg) => arg === name || arg.startsWith(name + "="));
  if (index < 0) return null;
  return args[index] === name ? (args[index + 1] ?? null) : args[index].slice(name.length + 1);
};
const resume = option("--resume");
const sessionId = resume ?? option("--session-id") ?? randomUUID();
let missing = [];
try {
  missing = fs.readFileSync(${JSON.stringify(missingList)}, "utf8").split("\\n").filter(Boolean);
} catch {}
const refused = resume !== null && missing.includes(resume);
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const usage = { input_tokens: 0, output_tokens: 0 };
const refuse = () =>
  process.stdout.write(
    JSON.stringify({ type: "result", subtype: "error_during_execution", is_error: true,
      errors: ["No conversation found with session ID: " + resume], session_id: sessionId, uuid: randomUUID(),
      duration_ms: 0, duration_api_ms: 0, num_turns: 0, total_cost_usd: 0, usage, permission_denials: [] }) + "\\n",
    () => process.exit(1),
  );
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
    const initialize = message.type === "control_request" && message.request?.subtype === "initialize";
    if (refused && !initialize && (message.type === "control_request" || message.type === "user")) return refuse();
    if (message.type === "control_request")
      write({ type: "control_response", response: { subtype: "success", request_id: message.request_id, response: {} } });
    else if (message.type === "user")
      write({ type: "result", subtype: "success", is_error: false, result: "Done.", session_id: sessionId, uuid: randomUUID(),
        duration_ms: 1, duration_api_ms: 1, num_turns: 1, total_cost_usd: 0, usage, permission_denials: [] });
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

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}
const report: {
  passed: boolean;
  checks: typeof checks;
  error?: string;
} = { passed: false, checks };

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

function claudeSpawns(): { pid: number; resume: string | null; sessionId: string | null }[] {
  let text = "";
  try {
    text = readFileSync(spawnLog, "utf8");
  } catch {
    return [];
  }
  return completeLines(text)
    .filter(Boolean)
    .map((line) => spawnEntry(JSON.parse(line)));
}

function spawnEntry(entry: unknown) {
  const argv = isRecord(entry) && Array.isArray(entry.argv) ? entry.argv.map(String) : [];
  const option = (name: string) => {
    const index = argv.findIndex((arg) => arg === name || arg.startsWith(`${name}=`));
    if (index < 0) return null;
    return argv[index] === name ? (argv[index + 1] ?? null) : (argv[index]?.slice(name.length + 1) ?? null);
  };
  const pid = isRecord(entry) && typeof entry.pid === "number" ? entry.pid : 0;
  return { pid, resume: option("--resume"), sessionId: option("--session-id") };
}

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 20_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

async function settle<T>(label: string, read: () => T | null | undefined | false, timeoutMs?: number) {
  return waitFor(label, read, timeoutMs).catch(() => null);
}

await writeFile(claudeExecutable, STAND_IN_CLAUDE, { mode: 0o755 });
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const startService = () =>
  new AgentService({
    store,
    mailbox,
    browser,
    preferredProvider: "claude",
    offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "claude"),
    clientFactory: (_provider, cli) => new ClaudeStandIn(cli),
  });
let agents = startService();

function agentNow(agentId: string): AgentSummary {
  const agent = store.list().find((candidate) => candidate.id === agentId);
  if (!agent) throw new Error(`Agent ${agentId} is gone.`);
  return agent;
}

function sessionRows(agentId: string) {
  const threadId = agentNow(agentId).threadId;
  return (threadId ? store.database.listProviderSessions(threadId) : []).map(
    ({ provider, externalSessionId, state }) => ({ provider, externalSessionId, state }),
  );
}

function activeSession(agentId: string): string | null {
  return sessionRows(agentId).find((row) => row.state === "active")?.externalSessionId ?? null;
}

function idle(agentId: string): boolean {
  return !agents
    .listQueue(agentId)
    .deliveries.some((delivery) => ["queued", "starting", "running"].includes(delivery.status));
}

async function send(agentId: string, text: string) {
  const receipt = await runCauseEffect(agents.sendMessage({ agentId, text }));
  const deliveryId = receipt.deliveries[0]?.id;
  if (!deliveryId) throw new Error("The message has no delivery.");
  const status = await settle("the message to end", () => {
    const current = mailbox.getDelivery(deliveryId)?.delivery.status;
    return current === "completed" || current === "failed" || current === "interrupted" ? current : null;
  });
  return { status, error: mailbox.getDelivery(deliveryId)?.delivery.error ?? null };
}

async function createLostAgent(name: string) {
  const agent = await runCauseEffect(
    agents.createAgent({
      name,
      description: "Checks the recovery from a Claude session that Claude Code cannot find.",
      avatarSeed: name.toLowerCase().replaceAll(" ", "-"),
      avatarHue: null,
      initialMessage: "First message.",
      provider: "claude",
      model: CLAUDE_MODEL,
    }),
  );
  await waitFor(`the first turn of ${name} to end`, () => idle(agent.id) && activeSession(agent.id));
  return agent.id;
}

async function checkRecovery(label: string, agentId: string, lost: string) {
  const spawnsBefore = claudeSpawns().length;
  const first = await send(agentId, "A message after Claude Code lost the session.");
  const firstSpawns = claudeSpawns().slice(spawnsBefore);
  const replacement = activeSession(agentId);
  check(`${label}: the message after the lost session completes`, first.status === "completed", first);
  check(
    `${label}: OpenBot tried to resume the lost session once`,
    firstSpawns.filter((spawn) => spawn.resume === lost).length === 1,
    { spawns: firstSpawns },
  );
  check(
    `${label}: a new Claude session replaces the lost one`,
    replacement !== null && replacement !== lost && UUID.test(replacement),
    { rows: sessionRows(agentId) },
  );
  check(
    `${label}: the lost session is no longer active`,
    sessionRows(agentId).some((row) => row.externalSessionId === lost && row.state !== "active"),
    { rows: sessionRows(agentId) },
  );
  const secondBefore = claudeSpawns().length;
  const second = await send(agentId, "The next message.");
  const secondSpawns = claudeSpawns().slice(secondBefore);
  check(`${label}: the next message completes`, second.status === "completed", second);
  check(
    `${label}: the next message does not resume the lost session`,
    secondSpawns.every((spawn) => spawn.resume !== lost),
    { spawns: secondSpawns },
  );
}

const PERSON = { id: "local", name: "Alex" };

async function askInChannel(channelId: string, leadId: string, text: string) {
  await runCauseEffect(
    agents.channels.command(
      {
        type: "send",
        operationId: randomUUID(),
        channelId,
        text,
        recipientAgentId: leadId,
        replyToMessageId: null,
        attachmentDraftIds: [],
      },
      PERSON,
    ),
  );
  const task = await settle(`the channel task "${text}" to end`, () =>
    agents.channels.store
      .tasks(channelId)
      .find(
        (item) =>
          item.parentTaskId === null &&
          agents.channels.store.message(channelId, item.requestMessageId)?.message.text === text &&
          (item.state === "completed" || item.state === "failed" || item.state === "paused"),
      ),
  );
  await settle("the channel member to be idle", () => idle(leadId));
  return { state: task?.state ?? null, error: task?.error ?? null };
}

function channelSession(channelId: string): string | null {
  const thread = agents.channels.store.executionThreads().find((entry) => entry.channelId === channelId);
  return thread ? (store.database.activeProviderSession(thread.threadId, "claude")?.externalSessionId ?? null) : null;
}

async function createLostChannel(leadId: string) {
  const channelId = randomUUID();
  await runCauseEffect(
    agents.channels.command(
      {
        type: "save",
        operationId: randomUUID(),
        channelId,
        draft: {
          name: "Lost session",
          title: "",
          instructions: "",
          members: [{ agentId: leadId }],
          leadAgentId: leadId,
        },
      },
      PERSON,
    ),
  );
  const first = await askInChannel(channelId, leadId, "First channel request.");
  if (first.state !== "completed") throw new Error(`The first channel task ended as ${first.state}: ${first.error}`);
  const session = await waitFor("the channel session", () => channelSession(channelId));
  return { channelId, session };
}

async function checkChannelRecovery(label: string, channelId: string, leadId: string, lost: string) {
  const spawnsBefore = claudeSpawns().length;
  const outcome = await askInChannel(channelId, leadId, "A channel request after Claude Code lost the session.");
  const spawns = claudeSpawns().slice(spawnsBefore);
  const replacement = channelSession(channelId);
  check(`${label}: the channel task completes without Continue`, outcome.state === "completed", outcome);
  check(
    `${label}: OpenBot tried to resume the lost channel session once`,
    spawns.filter((spawn) => spawn.resume === lost).length === 1,
    { spawns },
  );
  check(
    `${label}: a new Claude session replaces the lost channel session`,
    replacement !== null && replacement !== lost && UUID.test(replacement),
    { replacement },
  );
}

try {
  await runCauseEffect(agents.initialize());
  const atStart = await createLostAgent("Refused at start");
  await runCauseEffect(agents.updateAgent({ agentId: atStart, fastMode: false }));
  const inTurn = await createLostAgent("Refused in turn");
  const channelLead = await createLostAgent("Refused in channel");
  const lostChannel = await createLostChannel(channelLead);
  const lostAtStart = activeSession(atStart);
  const lostInTurn = activeSession(inTurn);
  if (!lostAtStart || !lostInTurn) throw new Error("An agent has no Claude session.");
  await writeFile(missingList, `${lostAtStart}\n${lostInTurn}\n${lostChannel.session}\n`);
  await runCauseEffect(agents.stop());
  agents = startService();
  await runCauseEffect(agents.initialize());

  await checkRecovery("1. refusal while the turn starts", atStart, lostAtStart);
  await checkRecovery("2. refusal in the running turn", inTurn, lostInTurn);
  await checkChannelRecovery("3. refusal in a channel turn", lostChannel.channelId, channelLead, lostChannel.session);

  report.passed = checks.every((entry) => entry.passed);
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  for (const entry of checks) process.stdout.write(`${entry.passed ? "PASS" : "FAIL"} ${entry.name}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
  process.stdout.write(`Report: ${join(OUT, "report.json")}\n`);
  if (!report.passed) process.exitCode = 1;
}
