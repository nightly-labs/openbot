import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Effect } from "effect";
import { ModelCatalog } from "../src/backend/agent/model-catalog";
import type { AgentClient } from "../src/backend/agent-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { NO_PROVIDER_CREDENTIALS, requireProviderDriver } from "../src/backend/provider-drivers";
import { installFakeAgent, readJsonl, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/pi-model-reread-e2e");
const PI_DRIVERS = ["pi", "inception", "deepseek", "openrouter"] as const;
const MODEL = "anthropic/claude-opus-5-5";
const BEFORE = { off: null, minimal: null };
const AFTER = { off: null, minimal: null, xhigh: "xhigh", max: "max" };

interface Report {
  passed: boolean;
  relistWhileRunning?: Record<string, boolean>;
  atStart?: string[];
  afterReread?: string[];
  rereadFresh?: boolean;
  catalogUpdates?: number;
  providerErrors?: number;
  failure?: string;
}

const root = await mkdtemp(join(tmpdir(), "openbot-pi-model-reread-e2e-"));
const executable = join(root, "pi", "bin", "pi");
const log = join(root, "agent.jsonl");
const control = join(root, "control.json");
const report: Report = { passed: false };
const clients: AgentClient[] = [];

try {
  report.relistWhileRunning = Object.fromEntries(
    PI_DRIVERS.map((id) => [id, requireProviderDriver(id).catalog?.relistWhileRunning === true]),
  );
  for (const id of PI_DRIVERS) assert.ok(report.relistWhileRunning[id], `The ${id} list is read again while Pi runs.`);

  await writeFile(control, JSON.stringify({ thinkingLevelMap: BEFORE }));
  await installFakeAgent(executable, "pi-model-levels", { FAKE_LOG: log, FAKE_CONTROL: control });
  const client = requireProviderDriver("pi").createClient(
    { executable, version: "1.7.0", source: "managed" },
    10_000,
    NO_PROVIDER_CREDENTIALS,
  );
  clients.push(client);
  client.start();
  const providerErrors: unknown[] = [];
  const catalog = new ModelCatalog({
    client: (provider) => (provider === "pi" ? client : undefined),
    isSignedOut: () => false,
    requestTimeoutMs: 10_000,
    recordProviderError: (_provider, error) => providerErrors.push(error),
    startSettingsChanged: () => Effect.void,
  });
  const levels = () =>
    catalog.list().find((model) => model.provider === "pi" && model.id === MODEL)?.supportedReasoningEfforts ?? [];

  await runCauseEffect(catalog.refresh());
  report.atStart = levels();
  assert.deepEqual(report.atStart, ["low", "medium", "high"], "The start lists the levels that Pi gives.");

  await writeFile(control, JSON.stringify({ thinkingLevelMap: AFTER }));
  report.rereadFresh = await runCauseEffect(catalog.relist("pi", { quiet: true }));
  report.afterReread = levels();
  assert.ok(report.rereadFresh, "The reread gives a fresh list.");
  assert.deepEqual(
    report.afterReread,
    ["low", "medium", "high", "xhigh", "max"],
    "The reread lists the levels that the Pi catalog added.",
  );

  const lines = await readJsonl<{ event: string }>(log);
  report.catalogUpdates = lines.filter((line) => line.event === "catalog-update").length;
  assert.ok(report.catalogUpdates >= 2, "Each list read also refreshes the Pi catalog.");
  report.providerErrors = providerErrors.length;
  assert.equal(report.providerErrors, 0, "No read records a provider error.");
  report.passed = true;
} catch (error) {
  report.failure = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  await stopClients(clients).catch(() => undefined);
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (!report.passed) process.exitCode = 1;
}
