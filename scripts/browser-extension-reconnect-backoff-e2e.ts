import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { HostConnectionError } from "../apps/browser-extension/src/host-connection-error";
import { createReconnectLoop, type ReconnectTimers } from "../apps/browser-extension/src/reconnect-loop";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", "browser-extension-reconnect-backoff-e2e");
const FULL_JITTER = 0.99999;

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

function createHarness(random: () => number) {
  const scheduled: { run: () => void; delayMs: number; cancelled: boolean }[] = [];
  const timers: ReconnectTimers = (run, delayMs) => {
    const entry = { run, delayMs, cancelled: false };
    scheduled.push(entry);
    return () => {
      entry.cancelled = true;
    };
  };
  let outcome: "offline" | "server_off" | "unavailable" | "identity_changed" | "update_required" | "online" = "offline";
  let gate: Promise<void> | null = null;
  const attempts: string[] = [];
  const failures: unknown[] = [];
  const loop = createReconnectLoop({
    async connectAgain(hostId, connected) {
      attempts.push(hostId);
      if (gate) await gate;
      if (outcome === "offline") throw new Error("offline");
      if (outcome !== "online") throw new HostConnectionError(outcome, outcome);
      connected();
    },
    fail: (_hostId, error) => failures.push(error),
    timers,
    random,
  });
  const pending = () => scheduled.filter((entry) => !entry.cancelled);
  const fireNext = async () => {
    const entry = pending().at(-1);
    if (!entry) return null;
    entry.cancelled = true;
    entry.run();
    await settle();
    return entry.delayMs;
  };
  return {
    loop,
    attempts,
    failures,
    pending,
    fireNext,
    lastDelay: () => pending().at(-1)?.delayMs ?? null,
    setOutcome: (next: typeof outcome) => {
      outcome = next;
    },
    hold() {
      let open: () => void = () => {};
      gate = new Promise<void>((done) => {
        open = done;
      });
      return async () => {
        gate = null;
        open();
        await settle();
      };
    },
  };
}

async function settle() {
  for (let turn = 0; turn < 5; turn += 1) await Promise.resolve();
}

async function run() {
  const plain = createHarness(() => 0);
  await plain.loop.reconnect("host");
  await settle();
  const delays: (number | null)[] = [plain.lastDelay()];
  for (let step = 0; step < 10; step += 1) {
    await plain.fireNext();
    delays.push(plain.lastDelay());
  }
  check(
    "the wait doubles from 15 s to the 5 min cap after the fast tries",
    JSON.stringify(delays) ===
      JSON.stringify([500, 1_200, 2_700, 4_800, 15_000, 30_000, 60_000, 120_000, 240_000, 300_000, 300_000]),
    { delays },
  );
  check("each wait makes one reconnect try", plain.attempts.length === 11, { attempts: plain.attempts.length });

  const jittered = createHarness(() => FULL_JITTER);
  await jittered.loop.reconnect("host");
  await settle();
  for (let step = 0; step < 10; step += 1) await jittered.fireNext();
  const jitteredDelay = jittered.lastDelay() ?? 0;
  check("the jitter adds at most 20 percent to the capped wait", jitteredDelay > 300_000 && jitteredDelay <= 360_000, {
    delay: jitteredDelay,
  });

  jittered.setOutcome("online");
  await jittered.fireNext();
  jittered.setOutcome("offline");
  await jittered.loop.reconnect("host");
  await settle();
  check("a successful connect resets the wait", jittered.lastDelay() === 500, { delay: jittered.lastDelay() });

  const network = createHarness(() => 0);
  await network.loop.reconnect("host");
  await settle();
  for (let step = 0; step < 6; step += 1) await network.fireNext();
  const beforeOnline = network.attempts.length;
  network.loop.networkRestored("host");
  await settle();
  check("a network online event tries again at once", network.attempts.length === beforeOnline + 1, {
    before: beforeOnline,
    after: network.attempts.length,
  });
  check("a network online event resets the wait", network.lastDelay() === 500, { delay: network.lastDelay() });
  check("only one wait is pending after the online event", network.pending().length === 1, {
    pending: network.pending().length,
  });

  const user = createHarness(() => 0);
  await user.loop.reconnect("host");
  await settle();
  for (let step = 0; step < 6; step += 1) await user.fireNext();
  user.loop.stop();
  check("a user reconnect cancels the pending wait", user.pending().length === 0, { pending: user.pending().length });
  await user.loop.reconnect("host");
  await settle();
  check("a user reconnect resets the wait", user.lastDelay() === 500, { delay: user.lastDelay() });

  const flight = createHarness(() => 0);
  const release = flight.hold();
  const inFlight = flight.loop.reconnect("host");
  flight.loop.stop();
  await release();
  await inFlight;
  check("a try that ends after a user reconnect schedules no wait", flight.pending().length === 0, {
    pending: flight.pending().length,
  });

  const off = createHarness(() => 0);
  off.loop.waitForServer("host");
  check("a later retry for a server that is off does not connect at once", off.attempts.length === 0, {
    attempts: off.attempts.length,
  });
  check("a server that is off skips the four fast tries", off.lastDelay() === 15_000, { delay: off.lastDelay() });
  off.setOutcome("server_off");
  await off.fireNext();
  check("another offline answer doubles the wait", off.lastDelay() === 30_000, { delay: off.lastDelay() });
  off.setOutcome("online");
  off.loop.networkRestored("host");
  await settle();
  check(
    "network recovery connects at once and cancels the wait for the server",
    off.attempts.length === 2 && off.pending().length === 0,
    {
      attempts: off.attempts.length,
      pending: off.pending().length,
    },
  );

  const interrupted = createHarness(() => 0);
  interrupted.setOutcome("unavailable");
  await interrupted.loop.reconnect("host");
  check("a temporary connection failure keeps the fast retry", interrupted.lastDelay() === 500);
  interrupted.setOutcome("server_off");
  await interrupted.fireNext();
  check("an offline answer during fast retries starts the cooldown", interrupted.lastDelay() === 15_000);
  interrupted.loop.stop();
  interrupted.setOutcome("online");
  await interrupted.loop.reconnect("host");
  check(
    "a manual retry connects without waiting for the server timer",
    interrupted.attempts.length === 3 && interrupted.pending().length === 0,
  );

  for (const problem of ["identity_changed", "update_required"] as const) {
    const fatal = createHarness(() => 0);
    fatal.setOutcome(problem);
    await fatal.loop.reconnect("host");
    check(`${problem} stops automatic retries`, fatal.failures.length === 1 && fatal.pending().length === 0);
  }

  const passed = checks.every((entry) => entry.passed);
  await mkdir(OUT, { recursive: true });
  const report = join(OUT, "report.json");
  await writeFile(report, `${JSON.stringify({ status: passed ? "passed" : "failed", checks }, null, 2)}\n`);
  for (const entry of checks) process.stdout.write(`${entry.passed ? "PASS" : "FAIL"} ${entry.name}\n`);
  process.stdout.write(`${report}\n`);
  process.exit(passed ? 0 : 1);
}

await run();
