import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { sourceTextValues } from "@openbot/i18n/source";
import { AcpAgentClient } from "../src/backend/acp-client";
import { OPENCODE_ACP_FLAVOR } from "../src/backend/acp-flavor-opencode";
import { type AgentClient, ProviderTurnActiveError } from "../src/backend/agent-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { type AppServerNotification, getRecord, getString, isRecord } from "../src/backend/protocol";
import { installFakeAgent, readJsonl, runTurn, startThread, stopClients, type TurnResult } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/opencode-stuck-own-turn-e2e");
const STALL_MS = 1_500;
const OPEN_TOOL_MS = 8_000;
const WAIT_MS = 60_000;

interface OwnTurn {
  turnId: string;
  toolOpenedAt: number;
}

interface CaseReport {
  ownTurnStatus: string | null;
  ownTurnError: string | null;
  ownTurnMs: number;
  refusedWhileOwnTurn: boolean;
  next: TurnResult | null;
  nextMs: number;
  fakeEvents: string[];
}

interface Report {
  passed: boolean;
  limit?: CaseReport;
  stop?: CaseReport;
  error?: string;
}

const root = await mkdtemp(join(tmpdir(), "openbot-opencode-stuck-own-turn-e2e-"));
const report: Report = { passed: false };
const clients: AgentClient[] = [];

function isTurnActive(error: unknown): boolean {
  for (let current = error, depth = 0; current !== undefined && depth < 8; depth += 1) {
    if (current instanceof ProviderTurnActiveError) return true;
    current = isRecord(current) ? current.cause : undefined;
  }
  return false;
}

async function open(name: string): Promise<{ client: AgentClient; log: string; workspace: string }> {
  const executable = join(root, name, "bin", "opencode");
  const log = join(root, `${name}.jsonl`);
  const workspace = join(root, `${name}-workspace`);
  await mkdir(workspace, { recursive: true });
  await installFakeAgent(executable, "opencode-background-turn", { FAKE_LOG: log, FAKE_STUCK_OWN_RUN: "1" });
  const client = new AcpAgentClient({ executable, version: "2.5.1", source: "managed" }, 20_000, {
    provider: "opencode",
    flavor: { ...OPENCODE_ACP_FLAVOR, openToolStallMs: OPEN_TOOL_MS },
    argv: ["acp"],
    env: {},
    signInMessage: "Sign in to the fake agent.",
    turnStallMs: STALL_MS,
  });
  clients.push(client);
  client.start();
  return { client, log, workspace };
}

function watch(client: AgentClient, thread: string) {
  const notifications: AppServerNotification[] = [];
  const waiters = new Set<() => void>();
  client.on("notification", (notification: AppServerNotification) => {
    if (getString(notification.params, "threadId") !== thread) return;
    notifications.push(notification);
    for (const waiter of waiters) waiter();
  });
  const until = (label: string, find: (notification: AppServerNotification) => boolean) =>
    new Promise<AppServerNotification>((found, fail) => {
      const check = () => {
        const match = notifications.find(find);
        if (!match) return;
        waiters.delete(check);
        clearTimeout(timer);
        found(match);
      };
      const timer = setTimeout(() => {
        waiters.delete(check);
        fail(new Error(`Timed out waiting for ${label}.`));
      }, WAIT_MS);
      waiters.add(check);
      check();
    });
  return { notifications, until };
}

async function startOwnTurn(client: AgentClient, thread: string, seen: ReturnType<typeof watch>): Promise<OwnTurn> {
  assert.equal((await runTurn(client, thread, { text: "background" })).status, "completed");
  const started = await seen.until(
    "the agent's own turn",
    (notification) =>
      notification.method === "turn/started" &&
      isRecord(notification.params) &&
      notification.params.unprompted === true,
  );
  const turnId = getString(getRecord(started.params, "turn"), "id");
  assert.ok(turnId, "The agent's own turn has an id.");
  await seen.until(
    "the own turn's open step",
    (notification) =>
      notification.method === "item/started" &&
      getString(notification.params, "turnId") === turnId &&
      getString(getRecord(notification.params, "item"), "id") === "tool_bg_check",
  );
  return { turnId, toolOpenedAt: Date.now() };
}

async function refusedAsBusy(client: AgentClient, thread: string): Promise<boolean> {
  return runTurn(client, thread, { text: "ping", timeoutMs: WAIT_MS }).then(
    () => false,
    (error: unknown) => {
      if (!isTurnActive(error)) throw error;
      return true;
    },
  );
}

async function ownTurnEnded(seen: ReturnType<typeof watch>, turnId: string): Promise<number> {
  await seen.until(
    "the own turn's end",
    (notification) =>
      notification.method === "turn/completed" && getString(getRecord(notification.params, "turn"), "id") === turnId,
  );
  return Date.now();
}

async function fakeEvents(log: string, thread: string): Promise<string[]> {
  const entries = await readJsonl<{ event: string; session: string }>(log);
  return entries
    .filter((entry) => entry.session === thread)
    .map((entry) => entry.event)
    .filter((event) => event !== "load");
}

function ownTurnEnd(seen: ReturnType<typeof watch>, turnId: string) {
  const ended = seen.notifications.find(
    (notification) =>
      notification.method === "turn/completed" && getString(getRecord(notification.params, "turn"), "id") === turnId,
  );
  const error = seen.notifications.find(
    (notification) => notification.method === "error" && getString(notification.params, "turnId") === turnId,
  );
  return {
    status: getString(getRecord(ended?.params, "turn"), "status"),
    error: getString(error?.params, "message"),
  };
}

try {
  const limited = await open("limit");
  const limitThread = await startThread(limited.client, { cwd: limited.workspace });
  const limitSeen = watch(limited.client, limitThread);
  const limitTurn = await startOwnTurn(limited.client, limitThread, limitSeen);
  const limitRefused = await refusedAsBusy(limited.client, limitThread);
  const limitEndedAt = await ownTurnEnded(limitSeen, limitTurn.turnId);
  const limitNext = await runTurn(limited.client, limitThread, { text: "ping", timeoutMs: WAIT_MS });
  const limitEnd = ownTurnEnd(limitSeen, limitTurn.turnId);
  report.limit = {
    ownTurnStatus: limitEnd.status,
    ownTurnError: limitEnd.error,
    ownTurnMs: limitEndedAt - limitTurn.toolOpenedAt,
    refusedWhileOwnTurn: limitRefused,
    next: limitNext,
    nextMs: Date.now() - limitEndedAt,
    fakeEvents: await fakeEvents(limited.log, limitThread),
  };
  assert.ok(
    report.limit.ownTurnMs >= OPEN_TOOL_MS - 1_000,
    `An own turn with an open step keeps the open step limit, not the ${STALL_MS} ms turn limit: ${report.limit.ownTurnMs} ms.`,
  );
  assert.ok(report.limit.refusedWhileOwnTurn, "The next message waits while the agent's own turn runs.");
  assert.equal(limitEnd.status, "failed", "The stuck own turn ends as failed.");
  assert.ok(
    limitEnd.error !== null && sourceTextValues(limitEnd.error, "error.agent.stepStalled") !== null,
    `The stuck own turn names its step: ${limitEnd.error}`,
  );
  assert.equal(limitNext.status, "completed", "The next message runs after the own turn stops.");
  assert.equal(limitNext.reply, "pong", "The next message gets its answer.");
  assert.equal(limitNext.error, null, "The next message shows no error.");
  const limitEvents = report.limit.fakeEvents;
  assert.ok(limitEvents.includes("own-run-stopped"), "OpenBot stops the agent's own run.");
  assert.ok(!limitEvents.includes("prompt-held"), "The next message does not wait behind the stuck run.");
  assert.ok(
    limitEvents.indexOf("close") < limitEvents.lastIndexOf("prompt") &&
      limitEvents.lastIndexOf("resume") > limitEvents.indexOf("close"),
    `OpenBot closes and resumes the session before it sends the next message: ${limitEvents.join(", ")}`,
  );

  const stopped = await open("stop");
  const stopThread = await startThread(stopped.client, { cwd: stopped.workspace });
  const stopSeen = watch(stopped.client, stopThread);
  const stopTurn = await startOwnTurn(stopped.client, stopThread, stopSeen);
  await runCauseEffect(
    stopped.client.request("turn/interrupt", { threadId: stopThread, turnId: stopTurn.turnId }, (value) => value),
  );
  const stopEndAt = await ownTurnEnded(stopSeen, stopTurn.turnId);
  const stopNext = await runTurn(stopped.client, stopThread, { text: "ping", timeoutMs: WAIT_MS });
  const stopEnd = ownTurnEnd(stopSeen, stopTurn.turnId);
  report.stop = {
    ownTurnStatus: stopEnd.status,
    ownTurnError: stopEnd.error,
    ownTurnMs: stopEndAt - stopTurn.toolOpenedAt,
    refusedWhileOwnTurn: false,
    next: stopNext,
    nextMs: Date.now() - stopEndAt,
    fakeEvents: await fakeEvents(stopped.log, stopThread),
  };
  assert.equal(stopEnd.status, "interrupted", "Stop ends the agent's own turn.");
  assert.ok(report.stop.fakeEvents.includes("own-run-stopped"), "Stop also stops the agent's own run.");
  assert.ok(!report.stop.fakeEvents.includes("prompt-held"), "After Stop, the next message does not wait.");
  assert.equal(stopNext.reply, "pong", "After Stop, the next message gets its answer.");
  assert.ok(
    report.stop.nextMs < STALL_MS * 4,
    `After Stop, the next message answers at once: ${report.stop.nextMs} ms.`,
  );
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await stopClients(clients);
  await rm(root, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${report.passed ? "passed" : "failed"}: ${join(OUT, "report.json")}\n`);
}
