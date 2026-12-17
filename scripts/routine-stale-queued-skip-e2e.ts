import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { AGENT_PROVIDERS, type RoutineRun, routineRunConversationEventItemType } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { completeLines } from "./complete-lines";

const OUT = resolve(import.meta.dirname, "../.openbot-build/routine-stale-queued-skip-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-routine-stale-queued-skip-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeCodex = join(root, "codex");
const fakeLog = join(root, "codex.jsonl");
const fakeHold = join(root, "hold");
const fakeRelease = join(root, "release");

process.env.HOME = home;
process.env.CODEX_HOME = join(home, ".codex");
process.env.OPENBOT_CODEX_PATH = fakeCodex;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

const FAKE_CODEX = `#!/usr/bin/env node
const { appendFileSync, existsSync } = require("node:fs");
if (process.argv.includes("--version")) {
  process.stdout.write("codex-cli 0.170.0\\n");
  process.exit(0);
}
const LOG = ${JSON.stringify(fakeLog)};
const HOLD_MARK = "LONG-TASK";
const HOLD = ${JSON.stringify(fakeHold)};
const RELEASE = ${JSON.stringify(fakeRelease)};
const config = { config: { mcp_servers: {} }, layers: [] };
let buffer = "";
let threads = 0;
let turns = 0;
const held = new Map();
setInterval(() => {
  if (!existsSync(RELEASE)) return;
  for (const [turnId, threadId] of held) {
    const item = { type: "agentMessage", id: "message-" + turnId, text: "Done.", phase: "final_answer" };
    write({ method: "item/completed", params: { threadId, turnId, item } });
    write({ method: "turn/completed", params: { threadId, turn: { id: turnId, status: "completed" } } });
  }
  held.clear();
}, 100);
process.stdout.on("error", (error) => {
  if (error.code === "EPIPE") process.exit(0);
  throw error;
});
const log = (entry) => appendFileSync(LOG, JSON.stringify(entry) + "\\n");
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const inputText = (input) => (Array.isArray(input) ? input.map((item) => item.text || "").join("\\n") : "");
const answer = (message) => {
  const params = message.params || {};
  switch (message.method) {
    case "initialize": return write({ id: message.id, result: {} });
    case "account/read": return write({ id: message.id, result: { account: { type: "chatgpt", email: "codex@example.com" } } });
    case "account/rateLimits/read": return write({ id: message.id, result: { rateLimits: { limitId: "codex", primary: null, secondary: null }, rateLimitsByLimitId: null } });
    case "model/list": return write({ id: message.id, result: { data: [{ model: "gpt-6-luna", displayName: "GPT-6 Luna" }] } });
    case "plugin/list": return write({ id: message.id, result: { marketplaces: [] } });
    case "config/read": return write({ id: message.id, result: config });
    case "config/batchWrite": return write({ id: message.id, result: {} });
    case "thread/start": return write({ id: message.id, result: { thread: { id: process.pid + "-thread-" + (++threads), turns: [] } } });
    case "thread/resume": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "thread/unsubscribe": return write({ id: message.id, result: { status: "Unsubscribed" } });
    case "thread/archive": return write({ id: message.id, result: {} });
    case "thread/turns/list":
    case "thread/items/list": return write({ id: message.id, result: { data: [], nextCursor: null } });
    case "thread/read": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "turn/start": {
      const turnId = process.pid + "-turn-" + (++turns);
      const hold = existsSync(HOLD) && inputText(params.input).includes(HOLD_MARK);
      log({ method: "turn/start", turnId, held: hold, text: inputText(params.input) });
      write({ id: message.id, result: { turn: { id: turnId, status: "inProgress", items: [] } } });
      write({ method: "turn/started", params: { threadId: params.threadId, turn: { id: turnId } } });
      if (hold) return held.set(turnId, params.threadId);
      const item = { type: "agentMessage", id: "message-" + turnId, text: "Report: all good.", phase: "final_answer" };
      write({ method: "item/completed", params: { threadId: params.threadId, turnId, item } });
      return write({ method: "turn/completed", params: { threadId: params.threadId, turn: { id: turnId, status: "completed" } } });
    }
    case "turn/interrupt": {
      if (held.has(params.turnId)) return;
      write({ id: message.id, result: {} });
      return write({ method: "turn/completed", params: { threadId: params.threadId, turn: { id: params.turnId, status: "interrupted" } } });
    }
    default:
      return write({ id: message.id, error: { code: -32601, message: "Method not found: " + message.method } });
  }
};
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  let newline = buffer.indexOf("\\n");
  while (newline >= 0) {
    const line = buffer.slice(0, newline);
    buffer = buffer.slice(newline + 1);
    if (line) {
      const message = JSON.parse(line);
      if (message.method && message.id !== undefined) answer(message);
    }
    newline = buffer.indexOf("\\n");
  }
});
`;

interface TurnEntry {
  text: string;
}

interface RunEnd {
  status: string;
  error: string | null;
  missed?: RoutineRun["missed"] | undefined;
}

const report: {
  restart?: {
    stale: RunEnd;
    staleDelivery: string;
    staleTurns: number;
    catchUp: string;
    recent: string;
    minutesLate: string;
  };
  live?: RunEnd & { staleTurns: number };
  checks: { name: string; passed: boolean; detail?: string }[];
  passed: boolean;
  error?: string;
} = { checks: [], passed: false };

const unused = () => Effect.die(new Error("Not used by this check."));
const browser: AgentBrowserHost = {
  listTabs: () => [],
  toolCanUseTab: () => false,
  prepareSecret: unused,
  beginTakeover: unused,
  endTakeover: () => {},
  resolveUploadTarget: unused,
  handleDynamicTool: unused,
  userControlTabFor: () => null,
  awaitUserControlRelease: unused,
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

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs: number): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 50));
  }
}

function turns(marker: string): TurnEntry[] {
  if (!existsSync(fakeLog)) return [];
  return completeLines(readFileSync(fakeLog, "utf8"))
    .filter(Boolean)
    .map((line): unknown => JSON.parse(line))
    .filter((entry): entry is TurnEntry => isTurnStart(entry) && entry.text.includes(marker));
}

function isTurnStart(value: unknown): value is TurnEntry {
  return (
    typeof value === "object" &&
    value !== null &&
    "method" in value &&
    value.method === "turn/start" &&
    "text" in value &&
    typeof value.text === "string"
  );
}

function pass(name: string, condition: boolean, detail?: string) {
  report.checks.push({ name, passed: condition, ...(detail === undefined ? {} : { detail }) });
  assert.ok(condition, detail ? `${name}: ${detail}` : name);
}

function open() {
  const database = new OpenBotDatabase(userData);
  const store = new AgentStore(userData, home, database);
  const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
  const agents = new AgentService({
    store,
    mailbox,
    browser,
    preferredProvider: "codex",
    offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "codex"),
  });
  return { database, mailbox, agents };
}

type Service = ReturnType<typeof open>;

async function close(service: Service) {
  await runCauseEffect(service.agents.stop()).catch(() => {});
  service.database.close();
}

const HOUR_MS = 60 * 60_000;
const SKIPPED_TOO_LATE = sourceText("status.agent.routineSkippedTooLate");

function slotTime(offsetMs: number): string {
  const at = new Date(Date.now() + offsetMs);
  return `${String(at.getUTCHours()).padStart(2, "0")}:${String(at.getUTCMinutes()).padStart(2, "0")}`;
}

function makeDue(service: Service, routineIds: readonly string[]) {
  const due = new Date(Date.now() - 1_000).toISOString();
  const update = service.database.connection.prepare(
    "UPDATE projection_routine_triggers SET next_run_at = ? WHERE routine_id = ?",
  );
  for (const routineId of routineIds) update.run(due, routineId);
  service.agents.armRoutines();
}

function setScheduledFor(connection: Pick<DatabaseSync, "prepare">, runIds: Record<string, number>) {
  const update = connection.prepare("UPDATE projection_routine_runs SET scheduled_for = ? WHERE run_id = ?");
  for (const [runId, agoMs] of Object.entries(runIds)) update.run(new Date(Date.now() - agoMs).toISOString(), runId);
}

function runs(service: Service, agentId: string, routineId: string): RoutineRun[] {
  return service.agents.listRoutineRuns({ agentId, routineId }, true);
}

function run(service: Service, agentId: string, routineId: string, runId: string): RoutineRun | undefined {
  return runs(service, agentId, routineId).find((entry) => entry.id === runId);
}

function ended(service: Service, agentId: string, routineId: string, runId: string): RoutineRun | false {
  const current = run(service, agentId, routineId, runId);
  return current !== undefined && !["queued", "running", "needs-attention"].includes(current.status) && current;
}

function idle(service: Service, agentId: string): boolean {
  return service.agents
    .listQueue(agentId)
    .deliveries.every((delivery) => !["queued", "starting", "running"].includes(delivery.status));
}

function deliveryStatus(service: Service, deliveryId: string | null): string {
  return (deliveryId && service.mailbox.getDelivery(deliveryId)?.delivery.status) || "missing";
}

function skippedTooLate(entry: RoutineRun | false): boolean {
  return (
    entry !== false && entry.status === "cancelled" && entry.error === SKIPPED_TOO_LATE && entry.missed?.count === 1
  );
}

async function chatShowsSkip(service: Service, agentId: string, run: RoutineRun): Promise<boolean> {
  const conversation = await runCauseEffect(service.agents.readConversation(agentId));
  const itemType = routineRunConversationEventItemType("cancelled", run.routineId, run.id);
  return conversation.messages.some((message) => message.itemType === itemType);
}

async function queueBehindLongTask(service: Service, agentId: string, routineIds: readonly string[]) {
  await rm(fakeRelease, { force: true });
  await writeFile(fakeHold, "");
  const before = turns("LONG-TASK").length;
  await runCauseEffect(service.agents.sendMessage({ agentId, text: "LONG-TASK: read the whole archive." }));
  await waitFor("the long task to start and hold", () => turns("LONG-TASK").length > before, 60_000);
  makeDue(service, routineIds);
}

function queuedRun(service: Service, agentId: string, routineId: string): Promise<RoutineRun> {
  return waitFor(
    "a routine run to wait in the queue",
    () => runs(service, agentId, routineId).find((entry) => entry.status === "queued" && entry.deliveryId),
    30_000,
  );
}

await writeFile(fakeCodex, FAKE_CODEX, { mode: 0o755 });
let service = open();

try {
  await runCauseEffect(service.agents.initialize());
  const desk = await runCauseEffect(
    service.agents.createAgent({
      name: "Desk",
      description: "Runs daily checks.",
      avatarSeed: "desk",
      avatarHue: null,
      initialMessage: "Hello.",
    }),
  );
  await waitFor("the first chat turn to end", () => idle(service, desk.id), 60_000);
  const daily = (name: string, instruction: string, missedPolicy: "skip" | "run-once") =>
    service.agents.createRoutine({
      agentId: desk.id,
      name,
      instruction,
      active: true,
      timezone: "UTC",
      schedule: { kind: "daily", time: slotTime(6 * HOUR_MS) },
      missedPolicy,
    });
  const stale = daily("Morning prices", "STALE-SKIP check prices.", "skip");
  const catchUp = daily("Morning orders", "STALE-RUN-ONCE check orders.", "run-once");
  const recent = daily("Morning report", "RECENT-SKIP write the report.", "skip");
  const hourly = service.agents.createRoutine({
    agentId: desk.id,
    name: "Inbox watch",
    instruction: "MINUTES-LATE read the inbox.",
    active: true,
    timezone: "UTC",
    schedule: { kind: "interval", amount: 15, unit: "minutes", anchorAt: "2026-01-01T00:00:00.000Z" },
    missedPolicy: "skip",
  });

  await queueBehindLongTask(service, desk.id, [stale.id, catchUp.id, recent.id, hourly.id]);
  const staleRun = await queuedRun(service, desk.id, stale.id);
  const catchUpRun = await queuedRun(service, desk.id, catchUp.id);
  const recentRun = await queuedRun(service, desk.id, recent.id);
  const hourlyRun = await queuedRun(service, desk.id, hourly.id);
  await close(service);
  const offline = new DatabaseSync(service.database.path);
  setScheduledFor(offline, {
    [staleRun.id]: 26 * HOUR_MS,
    [catchUpRun.id]: 26 * HOUR_MS,
    [recentRun.id]: 2 * HOUR_MS,
    [hourlyRun.id]: 20 * 60_000,
  });
  offline.close();
  await rm(fakeHold);

  service = open();
  await runCauseEffect(service.agents.initialize());
  const staleEnd = await waitFor("the stale run to end", () => ended(service, desk.id, stale.id, staleRun.id), 60_000);
  const catchUpEnd = await waitFor(
    "the run-once run to end",
    () => ended(service, desk.id, catchUp.id, catchUpRun.id),
    60_000,
  );
  const recentEnd = await waitFor(
    "the recent run to end",
    () => ended(service, desk.id, recent.id, recentRun.id),
    60_000,
  );
  const hourlyEnd = await waitFor(
    "the minutes-late run to end",
    () => ended(service, desk.id, hourly.id, hourlyRun.id),
    60_000,
  );
  await waitFor("the queue to be idle after the restart", () => idle(service, desk.id), 60_000);
  report.restart = {
    stale: { status: staleEnd.status, error: staleEnd.error, missed: staleEnd.missed },
    staleDelivery: deliveryStatus(service, staleEnd.deliveryId),
    staleTurns: turns("STALE-SKIP").length,
    catchUp: catchUpEnd.status,
    recent: recentEnd.status,
    minutesLate: hourlyEnd.status,
  };
  pass("After a restart, a queued run from the day before is skipped with its reason", skippedTooLate(staleEnd));
  pass("The skipped run never starts a turn", turns("STALE-SKIP").length === 0, String(turns("STALE-SKIP").length));
  pass(
    "The skipped run's queue entry is cancelled",
    deliveryStatus(service, staleEnd.deliveryId) === "cancelled",
    deliveryStatus(service, staleEnd.deliveryId),
  );
  pass("The chat shows that the skipped run ended", await chatShowsSkip(service, desk.id, staleEnd));
  pass("A run-once routine still runs its late run", catchUpEnd.status === "succeeded", catchUpEnd.status);
  pass("A run inside its own time slot still runs late", recentEnd.status === "succeeded", recentEnd.status);
  pass("A run that is less than one hour late still runs", hourlyEnd.status === "succeeded", hourlyEnd.status);

  await queueBehindLongTask(service, desk.id, [stale.id]);
  const liveRun = await queuedRun(service, desk.id, stale.id);
  setScheduledFor(service.database.connection, { [liveRun.id]: 26 * HOUR_MS });
  await writeFile(fakeRelease, "");
  const liveEnd = await waitFor(
    "the stale run to end while OpenBot runs",
    () => ended(service, desk.id, stale.id, liveRun.id),
    60_000,
  );
  await waitFor("the queue to be idle at the end", () => idle(service, desk.id), 60_000);
  report.live = { status: liveEnd.status, error: liveEnd.error, staleTurns: turns("STALE-SKIP").length };
  pass("While OpenBot runs, a queued run from the day before is skipped when the queue frees", skippedTooLate(liveEnd));
  pass("The live skip starts no turn", turns("STALE-SKIP").length === 0, String(turns("STALE-SKIP").length));
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await close(service);
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
}
