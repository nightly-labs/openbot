import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { HostPhase } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { HostedServerStartRetry, launchPublishRetryDelayMs } from "../src/main/hosted-server-start-retry";

const OUT = resolve(import.meta.dirname, "../.openbot-build/launch-publish-retry-e2e");
const TICK_MS = 5_000;
const LAUNCH_LONGEST_WAIT_MS = 2 * 60_000;
const HOSTED_LONGEST_WAIT_MS = 10 * 60_000;

interface Scenario {
  name: string;
  passed: boolean;
  detail?: unknown;
  error?: string;
}

interface Rig {
  retry: HostedServerStartRetry;
  attempts: number[];
  state: { now: number; online: boolean; canStart: boolean; phase: HostPhase; hold: Promise<void> | null };
  advance(untilMs: number): Promise<void>;
}

const report: { passed: boolean; scenarios: Scenario[] } = { passed: false, scenarios: [] };

function rig(launch: boolean): Rig {
  const attempts: number[] = [];
  const state: Rig["state"] = { now: 0, online: true, canStart: true, phase: "error", hold: null };
  const retry = new HostedServerStartRetry({
    hostPhase: () => state.phase,
    startHost: () =>
      Effect.suspend(() => {
        attempts.push(state.now);
        const hold = state.hold;
        return hold ? Effect.promise(() => hold) : Effect.void;
      }),
    onError: () => undefined,
    now: () => state.now,
    ...(launch
      ? { canStart: () => state.canStart, isOnline: () => state.online, retryDelayMs: launchPublishRetryDelayMs }
      : {}),
  });
  const advance = async (untilMs: number) => {
    while (state.now < untilMs) {
      state.now += TICK_MS;
      await Effect.runPromise(retry.tick());
    }
  };
  return { retry, attempts, state, advance };
}

function gaps(attempts: number[]): number[] {
  return attempts.slice(1).map((at, index) => at - (attempts[index] ?? 0));
}

async function scenario(name: string, run: () => Promise<unknown>): Promise<void> {
  try {
    report.scenarios.push({ name, passed: true, detail: await run() });
  } catch (error) {
    report.scenarios.push({ name, passed: false, error: error instanceof Error ? error.message : String(error) });
  }
}

async function main(): Promise<void> {
  mkdirSync(OUT, { recursive: true });

  await scenario("the network coming back starts a try at once and from the shortest wait", async () => {
    const { attempts, state, advance } = rig(true);
    state.online = false;
    await advance(6 * 60_000);
    const before = attempts.length;
    const lastBefore = attempts.at(-1) ?? 0;
    state.online = true;
    const cameBackAt = state.now;
    await advance(cameBackAt + 2 * TICK_MS);
    assert.equal(attempts.length, before + 1, "one try right after the network came back");
    const tryAt = attempts.at(-1) ?? 0;
    assert.ok(tryAt - cameBackAt <= 2 * TICK_MS, `tried ${tryAt - cameBackAt} ms after the network came back`);
    await advance(tryAt + 10_000 + TICK_MS);
    assert.equal(attempts.length, before + 2, "the next try uses the shortest wait");
    return { cameBackAt, lastTryWhileOffline: lastBefore, tryAt, nextTryAt: attempts.at(-1) };
  });

  await scenario("one online read between offline reads does not start a try", async () => {
    const { attempts, state, advance } = rig(true);
    state.online = false;
    await advance(4 * 60_000);
    const settled = attempts.length;
    while (attempts.length === settled) await advance(state.now + TICK_MS);
    const before = attempts.length;
    state.online = true;
    await advance(state.now + TICK_MS);
    state.online = false;
    await advance(state.now + TICK_MS);
    assert.equal(attempts.length, before, "no try for a single online read");
    return { lastTryAt: attempts.at(-1), checkedUntil: state.now };
  });

  await scenario("the network coming back during a running try starts the next try at once", async () => {
    const { retry, attempts, state, advance } = rig(true);
    await advance(4 * 60_000);
    const release = Promise.withResolvers<void>();
    state.hold = release.promise;
    const settled = attempts.length;
    let running: Promise<void> | null = null;
    while (running === null) {
      state.now += TICK_MS;
      const tick = Effect.runPromise(retry.tick());
      if (attempts.length > settled) running = tick;
      else await tick;
    }
    const heldTryAt = attempts.at(-1) ?? 0;
    state.phase = "starting";
    const waiting: Promise<void>[] = [];
    for (const online of [false, true, true]) {
      state.online = online;
      state.now += TICK_MS;
      waiting.push(Effect.runPromise(retry.tick()));
    }
    state.hold = null;
    release.resolve();
    await running;
    await Promise.all(waiting);
    state.phase = "error";
    const before = attempts.length;
    await advance(state.now + TICK_MS);
    assert.equal(attempts.length, before + 1, "a try right after the held try ended");
    const tryAt = attempts.at(-1) ?? 0;
    assert.ok(tryAt - heldTryAt < 0.75 * 60_000, `tried ${tryAt - heldTryAt} ms after the held try`);
    return { heldTryAt, tryAt };
  });

  await scenario("the launch retry never waits longer than 2 minutes", async () => {
    const { attempts, advance } = rig(true);
    await advance(30 * 60_000);
    const longest = Math.max(...gaps(attempts));
    assert.ok(longest <= LAUNCH_LONGEST_WAIT_MS + TICK_MS, `longest wait ${longest} ms`);
    return { attempts: attempts.length, longestWaitMs: longest };
  });

  await scenario("a skipped try does not make the wait longer", async () => {
    const { attempts, state, advance } = rig(true);
    state.canStart = false;
    await advance(10 * 60_000);
    assert.equal(attempts.length, 0, "no try while the host cannot start");
    state.canStart = true;
    await advance(state.now + 10_000 + TICK_MS);
    assert.ok(attempts.length >= 1, "a try soon after the host can start");
    const firstAt = attempts[0] ?? 0;
    await advance(firstAt + 10_000 + TICK_MS);
    assert.equal(attempts.length, 2, "the second try uses the shortest wait");
    return { firstAt, gapMs: (attempts[1] ?? 0) - firstAt };
  });

  await scenario("hosted servers keep their waits up to 10 minutes", async () => {
    const { attempts, advance } = rig(false);
    await advance(40 * 60_000);
    const allGaps = gaps(attempts);
    const longest = Math.max(...allGaps);
    assert.ok(longest >= HOSTED_LONGEST_WAIT_MS, `longest wait ${longest} ms`);
    return { gapsMs: allGaps };
  });

  report.passed = report.scenarios.length === 6 && report.scenarios.every((entry) => entry.passed);
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${report.passed ? "passed" : "failed"}: ${join(OUT, "report.json")}\n`);
  if (!report.passed) process.exitCode = 1;
}

await main();
