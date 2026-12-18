import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { isString } from "@openbot/contracts/runtime-values";
import { AcpAgentClient } from "../src/backend/acp-client";
import { OPENCODE_ACP_FLAVOR } from "../src/backend/acp-flavor-opencode";
import { acpSessionSteers, steerAcpSession } from "../src/backend/acp-session-steering";
import type { AgentClient } from "../src/backend/agent-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { type AppServerNotification, getArray, getRecord, getString, isRecord } from "../src/backend/protocol";
import { installFakeAgent, readJsonl, runTurn, startThread, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/opencode-background-steer-e2e");
const WAIT_MS = 60_000;
const TURN_STALL_MS = 2_000;
const OPEN_STEP_MS = 4_000;
const STEER = "Is the server up?";

interface Event {
  method: string;
  turnId: string | null;
  unprompted: boolean;
  status: string | null;
  itemId: string | null;
  message: string | null;
  stoppedBy: string | null;
  unreadSteers: string[];
  at: number;
}

interface LogEntry {
  event: string;
  session: string;
  text?: string;
  running?: boolean;
}

interface Report {
  passed: boolean;
  hung: {
    endedAfterSteerMs: number;
    status: string | null;
    unreadSteers: string[];
    failure: string | null;
    replaysAfterSteer: number;
    followUp: string;
  } | null;
  growing: { ranMs: number; status: string | null; outputs: number; cancelled: boolean } | null;
  events: Record<string, Event[]>;
}

const root = await mkdtemp(join(tmpdir(), "openbot-opencode-background-steer-e2e-"));
const log = join(root, "fake.jsonl");
const report: Report = { passed: false, hung: null, growing: null, events: {} };
const clients: AgentClient[] = [];

function record(client: AgentClient, thread: string) {
  const events: Event[] = [];
  report.events[thread] = events;
  const waiters = new Set<() => void>();
  client.on("notification", (notification: AppServerNotification) => {
    const params = notification.params;
    if (getString(params, "threadId") !== thread) return;
    const turn = getRecord(params, "turn");
    const item = isRecord(params) && isRecord(params.item) ? params.item : null;
    events.push({
      method: notification.method,
      turnId: getString(params, "turnId") ?? getString(turn, "id"),
      unprompted: isRecord(params) && params.unprompted === true,
      status: getString(turn, "status"),
      itemId: item ? getString(item, "id") : null,
      message: notification.method === "error" ? getString(params, "message") : null,
      stoppedBy: getString(params, "stoppedBy"),
      unreadSteers: getArray(turn, "unreadSteers").filter(isString),
      at: Date.now(),
    });
    for (const waiter of waiters) waiter();
  });
  const until = (label: string, find: (event: Event) => boolean): Promise<Event> =>
    new Promise((found, fail) => {
      const check = () => {
        const event = events.find(find);
        if (!event) return;
        waiters.delete(check);
        clearTimeout(timer);
        found(event);
      };
      const timer = setTimeout(() => {
        waiters.delete(check);
        fail(new Error(`Timed out waiting for ${label}.`));
      }, WAIT_MS);
      waiters.add(check);
      check();
    });
  return { events, until };
}

async function entries(): Promise<LogEntry[]> {
  return readJsonl<LogEntry>(log);
}

try {
  const workspace = join(root, "workspace");
  await mkdir(workspace);
  const executable = join(root, "opencode", "bin", "opencode");
  await installFakeAgent(executable, "opencode-background-steer", { FAKE_LOG: log });
  const client = new AcpAgentClient({ executable, version: "2.3.0", source: "managed" }, 10_000, {
    provider: "opencode",
    flavor: { ...OPENCODE_ACP_FLAVOR, openToolStallMs: OPEN_STEP_MS },
    argv: ["acp"],
    env: {},
    signInMessage: "Sign in to the fake agent.",
    turnStallMs: TURN_STALL_MS,
    steer: steerAcpSession,
    steers: acpSessionSteers,
  });
  clients.push(client);
  client.start();

  const hungThread = await startThread(client, { cwd: workspace });
  const hung = record(client, hungThread);
  assert.equal((await runTurn(client, hungThread, { text: "background shell" })).status, "completed");
  const wake = await hung.until("the background turn", (event) => event.method === "turn/started" && event.unprompted);
  assert.ok(wake.turnId);
  await hung.until(
    "the background turn's open step",
    (event) => event.turnId === wake.turnId && event.method === "item/started" && event.itemId === "tool_wake",
  );
  const steered = await runCauseEffect(
    client.request(
      "turn/steer",
      {
        threadId: hungThread,
        expectedTurnId: wake.turnId,
        clientUserMessageId: "delivery-1",
        input: [{ type: "text", text: STEER, text_elements: [] }],
      },
      (value) => getString(value, "turnId"),
    ),
  );
  assert.equal(steered, wake.turnId, "OpenCode takes the follow-up into the background turn.");
  const steeredAt = Date.now();
  const ended = await hung.until(
    "the end of the background turn with the open step",
    (event) => event.method === "turn/completed" && event.turnId === wake.turnId,
  );
  const failure = hung.events.find((event) => event.method === "error" && event.turnId === wake.turnId) ?? null;
  const afterSteer = (await entries()).filter((entry) => entry.session === hungThread);
  const steerIndex = afterSteer.findIndex((entry) => entry.event === "steering");
  const replaysAfterSteer = afterSteer.slice(steerIndex).filter((entry) => entry.event === "load").length;
  assert.equal(ended.status, "failed", "A background turn whose open step stops moving ends as stopped responding.");
  assert.deepEqual(
    ended.unreadSteers,
    ["delivery-1"],
    "The follow-up that the turn did not read goes back to the queue.",
  );
  assert.equal(failure?.stoppedBy, "openbot", "OpenBot ended the turn and says so.");
  assert.ok(failure?.message, "The chat shows why the turn ended.");
  assert.ok(replaysAfterSteer >= 1, "The background watch read the unchanged session again after the follow-up.");
  assert.ok(
    afterSteer.some((entry) => entry.event === "cancel" && entry.running === true),
    "OpenBot cancels the OpenCode turn that holds the follow-up.",
  );
  const followUp = await runTurn(client, hungThread, { text: STEER, timeoutMs: WAIT_MS });
  assert.equal(followUp.status, "completed");
  assert.equal(followUp.reply, `answer: ${STEER}`, "The follow-up sent again gets its answer.");
  assert.equal(
    hung.events.filter((event) => event.method === "turn/started" && event.unprompted).length,
    1,
    "The cancelled step does not start another background turn.",
  );
  report.hung = {
    endedAfterSteerMs: ended.at - steeredAt,
    status: ended.status,
    unreadSteers: ended.unreadSteers,
    failure: failure?.message ?? null,
    replaysAfterSteer,
    followUp: followUp.reply,
  };

  const growingThread = await startThread(client, { cwd: workspace });
  const growing = record(client, growingThread);
  assert.equal((await runTurn(client, growingThread, { text: "background shell growing" })).status, "completed");
  const busy = await growing.until(
    "the background turn with a step that writes output",
    (event) => event.method === "turn/started" && event.unprompted,
  );
  const busyEnded = await growing.until(
    "the end of the background turn with a step that writes output",
    (event) => event.method === "turn/completed" && event.turnId === busy.turnId,
  );
  const growingLog = (await entries()).filter((entry) => entry.session === growingThread);
  const ranMs = busyEnded.at - busy.at;
  const cancelled = growingLog.some((entry) => entry.event === "cancel");
  report.growing = {
    ranMs,
    status: busyEnded.status,
    outputs: growingLog.filter((entry) => entry.event === "output").length,
    cancelled,
  };
  assert.equal(busyEnded.status, "completed", "A background step that keeps writing output runs to its end.");
  assert.ok(ranMs > OPEN_STEP_MS, `The step ran longer than the open-step limit: ${ranMs} ms.`);
  assert.equal(cancelled, false, "OpenBot does not cancel a step that keeps writing output.");
  report.passed = true;
} finally {
  await stopClients(clients);
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}
process.stdout.write(`PASS opencode-background-steer-e2e: ${join(OUT, "report.json")}\n`);
