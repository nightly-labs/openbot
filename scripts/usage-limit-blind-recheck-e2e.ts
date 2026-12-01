import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AccountUsage, AgentSummary } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { UsageLimitGate } from "../src/backend/agent/usage-limit-gate";
import { AgentStore } from "../src/backend/agent-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";

const OUT = resolve(import.meta.dirname, "../.openbot-build/usage-limit-blind-recheck-e2e");
const MINUTE = 60_000;

interface CaseReport {
  name: string;
  details: unknown;
  passed: boolean;
}

interface FakeTimer {
  id: number;
  at: number;
  run: () => void;
}

const report: { cases: CaseReport[]; passed: boolean; error?: string } = { cases: [], passed: false };
const root = await mkdtemp(join(tmpdir(), "openbot-blind-recheck-"));
const database = new OpenBotDatabase(join(root, "user-data"));

let now = Date.parse("2026-11-28T10:00:00Z");
const timers: FakeTimer[] = [];
let nextTimerId = 1;
const realNow = Date.now;
const realSetTimeout = globalThis.setTimeout;
const realClearTimeout = globalThis.clearTimeout;
Date.now = () => now;
Object.assign(globalThis, {
  setTimeout: (run: () => void, ms = 0) => {
    const id = nextTimerId++;
    timers.push({ id, at: now + Math.max(0, ms), run });
    return id;
  },
  clearTimeout: (id: number) => {
    const index = timers.findIndex((timer) => timer.id === id);
    if (index >= 0) timers.splice(index, 1);
  },
});

const settle = () => new Promise<void>((done) => setImmediate(done));

async function advanceUntil(stop: () => boolean, limitMs: number): Promise<void> {
  const end = now + limitMs;
  while (!stop()) {
    timers.sort((left, right) => left.at - right.at);
    const timer = timers[0];
    if (!timer || timer.at > end) {
      now = end;
      return;
    }
    timers.shift();
    now = timer.at;
    timer.run();
    for (let round = 0; round < 10; round += 1) await settle();
  }
}

const agent: AgentSummary = {
  id: "agent-blind",
  name: "Blind",
  title: "",
  description: "",
  notifications: false,
  provider: "codex",
  model: "gpt-6.1-sol",
  reasoningEffort: "medium",
  threadId: null,
  workspacePath: root,
  preview: "",
  updatedAt: null,
  avatarSeed: "blind",
  avatarHue: null,
  avatarUrl: null,
};

class OneAgentStore extends AgentStore {
  override list(): AgentSummary[] {
    return [agent];
  }
}

const weekly = (usedPercent: number): AccountUsage => ({
  limits: [
    {
      id: "codex",
      primary: { usedPercent, windowDurationMins: 10_080, resetsAt: Math.floor(now / 1_000) + 5 * 24 * 3_600 },
      secondary: null,
    },
  ],
});

let usage: AccountUsage = weekly(0);
const readTimes: number[] = [];
const gate = new UsageLimitGate({
  store: new OneAgentStore(join(root, "user-data"), join(root, "home"), database),
  hooks: {
    emit: () => {},
    emitRuntimeSnapshot: () => {},
    scheduleDrain: () => {},
    readUsage: () =>
      Effect.sync(() => {
        readTimes.push(now);
        return usage;
      }),
    held: () => Effect.void,
    released: () => Effect.void,
  },
});
const held = () => !gate.mayDrain(agent.id);
const namedReset = () => Math.floor(now / 1_000) + 5 * 24 * 3_600;
const refused = () => Effect.runPromise(gate.reached(agent.id, namedReset()));
const minutesSince = (start: number) => Math.round((now - start) / MINUTE);

try {
  usage = weekly(0);
  await refused();
  let start = now;
  await advanceUntil(() => !held(), 2 * 24 * 60 * MINUTE);
  assert.equal(held(), false, "A reading with no spent limit ends the first hold.");
  const first = minutesSince(start);
  assert.equal(first, 15, "The first hold is read again after 15 minutes.");
  report.cases.push({ name: "a reading ends the first hold", details: { minutes: first }, passed: true });

  const waits: number[] = [];
  for (let step = 0; step < 4; step += 1) {
    await refused();
    assert.equal(held(), true, "A refusal before the named reset holds the model again.");
    start = now;
    await advanceUntil(() => !held(), 2 * 24 * 60 * MINUTE);
    assert.equal(held(), false, "A later reading ends the hold before the named reset.");
    waits.push(minutesSince(start));
  }
  assert.deepEqual(waits, [15, 30, 60, 60], "Each refusal again doubles the wait, up to one hour.");
  report.cases.push({
    name: "a hold that the reading cannot see is read again at longer waits",
    details: { minutes: waits },
    passed: true,
  });

  usage = weekly(100);
  await refused();
  const readsBefore = readTimes.length;
  await advanceUntil(() => false, 3 * 60 * MINUTE);
  assert.equal(held(), true, "A spent reading keeps the hold.");
  assert.ok(readTimes.length - readsBefore >= 3, "The hold is still read every hour.");
  usage = { limits: [] };
  await advanceUntil(() => false, 2 * 60 * MINUTE);
  assert.equal(held(), true, "A reading with no limits keeps the hold.");
  usage = weekly(0);
  start = now;
  await advanceUntil(() => !held(), 2 * 24 * 60 * MINUTE);
  assert.equal(held(), false, "A reset outside OpenBot ends the hold.");
  const afterReset = minutesSince(start);
  assert.ok(afterReset <= 60, `A reset outside OpenBot ends the hold within an hour: ${afterReset} minutes.`);
  report.cases.push({
    name: "a reset outside OpenBot ends a read-blind hold within an hour",
    details: { reads: readTimes.length - readsBefore, minutesAfterReset: afterReset },
    passed: true,
  });

  await Effect.runPromise(gate.completed(agent.id));
  await refused();
  start = now;
  await advanceUntil(() => !held(), 2 * 24 * 60 * MINUTE);
  const restarted = [minutesSince(start)];
  await refused();
  start = now;
  await advanceUntil(() => !held(), 2 * 24 * 60 * MINUTE);
  restarted.push(minutesSince(start));
  assert.deepEqual(restarted, [15, 15], "A completed turn starts the waits again at 15 minutes.");
  report.cases.push({ name: "a completed turn starts the waits again", details: { minutes: restarted }, passed: true });
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await Effect.runPromise(gate.dispose()).catch(() => {});
  Date.now = realNow;
  Object.assign(globalThis, { setTimeout: realSetTimeout, clearTimeout: realClearTimeout });
  database.close();
  await rm(root, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
}
