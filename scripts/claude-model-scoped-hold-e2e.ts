import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Effect } from "effect";

const OUT = resolve(import.meta.dirname, "../.openbot-build/claude-model-scoped-hold-e2e");
const HOUR = 3_600_000;
const MINUTE = 60_000;
const LONG_TIMER_MS = MINUTE;
const FABLE = "claude-fable-5-2";
const HAIKU = "claude-haiku-5-5";

const realNow = Date.now.bind(Date);
const realSetTimeout = globalThis.setTimeout;
const realClearTimeout = globalThis.clearTimeout;
let clockOffset = 0;
const longWakes = new Map<object, { at: number; run: () => void }>();
Date.now = () => realNow() + clockOffset;
Object.defineProperty(globalThis, "setTimeout", {
  configurable: true,
  writable: true,
  value: (handler: (...args: unknown[]) => void, timeout?: number, ...args: unknown[]) => {
    if ((timeout ?? 0) < LONG_TIMER_MS) return realSetTimeout(handler, timeout, ...args);
    const handle = {};
    longWakes.set(handle, { at: Date.now() + (timeout ?? 0), run: () => handler(...args) });
    return handle;
  },
});
Object.defineProperty(globalThis, "clearTimeout", {
  configurable: true,
  writable: true,
  value: (handle: Parameters<typeof realClearTimeout>[0]) => {
    if (typeof handle === "object" && handle !== null && longWakes.delete(handle)) return;
    realClearTimeout(handle);
  },
});

function advanceClock(ms: number): void {
  clockOffset += ms;
  for (const [handle, wake] of [...longWakes]) {
    if (wake.at > Date.now()) continue;
    longWakes.delete(handle);
    wake.run();
  }
}

async function waitFor(label: string, check: () => boolean): Promise<void> {
  const deadline = realNow() + 10_000;
  while (!check()) {
    if (realNow() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((resolveWait) => realSetTimeout(resolveWait, 5));
  }
}

const { ClaudeAgentClient } = await import("../src/backend/claude-client");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { decodeAccountRateLimitsReadResult } = await import("../src/backend/protocol");
const { normalizeAccountUsage } = await import("../src/backend/agent/account-usage");
const { UsageLimitGate } = await import("../src/backend/agent/usage-limit-gate");
const { AgentStore } = await import("../src/backend/agent-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");
const { ProviderAccounts } = await import("../src/backend/agent/provider-accounts");

interface FakeWindow {
  utilization: number;
  resets_at: string;
}

interface FakeBucket extends FakeWindow {
  display_name: string;
}

interface FakeRateLimits {
  five_hour: FakeWindow;
  seven_day: FakeWindow;
  model_scoped?: FakeBucket[];
}

const iso = (hours: number) => new Date(Date.now() + hours * HOUR).toISOString();
const bucket = (display_name: string, utilization: number, hours: number): FakeBucket => ({
  display_name,
  utilization,
  resets_at: iso(hours),
});
const shared = (): FakeRateLimits => ({
  five_hour: { utilization: 1, resets_at: iso(4) },
  seven_day: { utilization: 2, resets_at: iso(160) },
});

let answer: unknown = null;
let reads = 0;
const client = new ClaudeAgentClient(
  { executable: "claude", version: "2.1.346" },
  () => ({
    async *[Symbol.asyncIterator]() {
      yield { type: "system", subtype: "init" };
    },
    interrupt: async () => undefined,
    supportedModels: async () => [],
    setModel: async () => undefined,
    setPermissionMode: async () => undefined,
    applyFlagSettings: async () => undefined,
    close: () => undefined,
    usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET: async () => {
      reads += 1;
      return answer;
    },
  }),
  undefined,
  5_000,
  undefined,
  undefined,
  undefined,
  undefined,
  undefined,
  undefined,
  undefined,
  undefined,
  () => true,
);
client.start();

const read = (model: string) => client.request("account/rateLimits/read", { model }, decodeAccountRateLimitsReadResult);

const root = await mkdtemp(join(tmpdir(), "openbot-claude-model-scoped-hold-"));
const database = new OpenBotDatabase(join(root, "user-data"));
const store = new AgentStore(join(root, "user-data"), join(root, "home"), database);
await runCauseEffect(store.initialize());
const created = await runCauseEffect(
  store.createAgent({ name: "Fable agent", description: "", avatarSeed: "fable", avatarHue: null }),
);
const agent = await runCauseEffect(store.updateAgent({ agentId: created.id, provider: "claude", model: FABLE }));
const gate = new UsageLimitGate({
  store,
  hooks: {
    emit: () => undefined,
    emitRuntimeSnapshot: () => undefined,
    scheduleDrain: () => undefined,
    readUsage: (_provider, model) =>
      read(model).pipe(
        Effect.map((result) => normalizeAccountUsage(result)),
        Effect.orElseSucceed(() => null),
      ),
    held: () => Effect.void,
    waits: () => true,
    released: () => Effect.void,
    signInCoversAccount: () => false,
    readsUsage: () => true,
    offeredNoMore: () => undefined,
  },
});
const held = () => gate.limitedModels().some((limit) => limit.model === FABLE);

const checks: { name: string; actual: unknown; expected: unknown; passed: boolean }[] = [];
const check = (name: string, actual: unknown, expected: unknown) =>
  checks.push({ name, actual, expected, passed: JSON.stringify(actual) === JSON.stringify(expected) });

async function readerCase(name: string, model: string, rateLimits: FakeRateLimits) {
  answer = { rate_limits_available: true, rate_limits: rateLimits };
  const result = await runCauseEffect(read(model));
  return {
    name,
    usedPercent: result.rateLimits?.secondary?.usedPercent ?? null,
    unknown: "modelWindowUnknown" in result,
  };
}

try {
  const fableFull = await readerCase("Fable bucket full", FABLE, {
    ...shared(),
    model_scoped: [bucket("Fable", 100, 60)],
  });
  check("a full Fable bucket blocks Fable", [fableFull.usedPercent, fableFull.unknown], [100, false]);

  const fableOnly = await readerCase("bucket named Fable only", FABLE, {
    ...shared(),
    model_scoped: [bucket("Fable only", 100, 60)],
  });
  check("a bucket named 'Fable only' blocks Fable", fableOnly.usedPercent, 100);

  const otherModel = await readerCase("bucket of another model", FABLE, {
    ...shared(),
    model_scoped: [bucket("Opus only", 100, 60)],
  });
  check("an 'Opus only' bucket does not block Fable", [otherModel.usedPercent, otherModel.unknown], [2, false]);

  const listedNone = await readerCase("empty model_scoped", FABLE, { ...shared(), model_scoped: [] });
  check("an empty model_scoped list is a known reading", [listedNone.usedPercent, listedNone.unknown], [2, false]);

  const blindFable = await readerCase("model_scoped absent for Fable", FABLE, shared());
  check("an absent model_scoped marks the Fable reading unknown", blindFable.unknown, true);

  const blindHaiku = await readerCase("model_scoped absent for Haiku", HAIKU, shared());
  check("an absent model_scoped keeps a Haiku reading known", [blindHaiku.usedPercent, blindHaiku.unknown], [2, false]);

  const accounts = ProviderAccounts.support("claude");
  const ownWindow = (model: string) =>
    accounts && "modelHasOwnUsageWindow" in accounts ? (accounts.modelHasOwnUsageWindow?.(model) ?? false) : false;
  check(
    "extra Claude accounts know that Fable has its own usage window",
    [ownWindow(FABLE), ownWindow(HAIKU)],
    [true, false],
  );

  answer = { rate_limits_available: true, rate_limits: { ...shared(), model_scoped: [bucket("Fable", 100, 72)] } };
  const namedReset = Math.floor(Date.now() / 1_000) + 72 * 3_600;
  await runCauseEffect(gate.reached(agent.id, namedReset));
  check("Claude's refusal holds Fable", held(), true);

  let before = reads;
  advanceClock(16 * MINUTE);
  await waitFor("the first usage check", () => reads > before);
  await waitFor("the first check to settle", () => longWakes.size > 0);
  check("a full Fable bucket keeps the hold", held(), true);

  answer = { rate_limits_available: true, rate_limits: shared() };
  before = reads;
  advanceClock(16 * MINUTE);
  await waitFor("the blind usage check", () => reads > before);
  await waitFor("the blind check to settle", () => longWakes.size > 0 || !held());
  check("a reading without model_scoped keeps the hold", held(), true);

  answer = { rate_limits_available: true, rate_limits: { ...shared(), model_scoped: [bucket("Fable", 2, 160)] } };
  before = reads;
  advanceClock(16 * MINUTE);
  await waitFor("the check after the early reset", () => reads > before);
  await waitFor("the hold to end", () => !held());
  check("the first reading with room in the Fable bucket ends the hold", held(), false);

  answer = { rate_limits_available: true, rate_limits: shared() };
  before = reads;
  await runCauseEffect(gate.reached(agent.id, null));
  await waitFor("the read of a hold with no reset time", () => reads > before);
  before = reads;
  advanceClock(16 * MINUTE);
  await waitFor("the untimed hold check", () => reads > before);
  await waitFor("the untimed hold to end", () => !held());
  check("a hold with no reset time still ends on an unknown reading", held(), false);
} finally {
  await runCauseEffect(gate.dispose());
  await runCauseEffect(client.stop());
  database.close();
  await rm(root, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify({ checks }, null, 2)}\n`);
  for (const result of checks) process.stdout.write(`${result.passed ? "PASS" : "FAIL"} ${result.name}\n`);
}

assert.ok(
  checks.every((result) => result.passed),
  "A Claude per-model usage hold did not follow its per-model reading.",
);
