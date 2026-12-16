import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Effect } from "effect";
import { ModelCatalog } from "../src/backend/agent/model-catalog";
import { startingModel } from "../src/backend/agent/model-choice";
import type { AgentClient } from "../src/backend/agent-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { NO_PROVIDER_CREDENTIALS, requireProviderDriver } from "../src/backend/provider-drivers";
import { installFakeAgent, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/kimi-thinking-default-e2e");

interface Report {
  passed: boolean;
  listed?: string[];
  startingModel?: string | null;
  providerErrors?: number;
  failure?: string;
}

const root = await mkdtemp(join(tmpdir(), "openbot-kimi-thinking-default-e2e-"));
process.env.KIMI_SHARE_DIR = join(root, "kimi");
const executable = join(root, "kimi", "bin", "kimi");
const report: Report = { passed: false };
const clients: AgentClient[] = [];

try {
  await installFakeAgent(executable, "kimi-thinking-variants", { FAKE_LOG: join(root, "agent.jsonl") });
  const client = requireProviderDriver("kimi").createClient(
    { executable, version: "1.52.0", source: "managed" },
    10_000,
    NO_PROVIDER_CREDENTIALS,
  );
  clients.push(client);
  client.start();
  const providerErrors: unknown[] = [];
  const catalog = new ModelCatalog({
    client: (provider) => (provider === "kimi" ? client : undefined),
    isSignedOut: () => false,
    requestTimeoutMs: 10_000,
    recordProviderError: (_provider, error) => providerErrors.push(error),
    startSettingsChanged: () => Effect.void,
  });

  await runCauseEffect(catalog.refresh());
  const models = catalog.list().filter((model) => model.provider === "kimi");
  report.listed = models.map((model) => model.id);
  report.startingModel = startingModel("kimi", models, { provider: "kimi", model: null })?.id ?? null;
  report.providerErrors = providerErrors.length;

  assert.equal(report.providerErrors, 0, "The Kimi list records no provider error.");
  assert.equal(
    report.startingModel,
    "kimi-code/k3.1-pro,thinking",
    "A new Kimi agent starts on K3.1 Pro with thinking on.",
  );
  const indexOf = (id: string) => report.listed?.indexOf(id) ?? -1;
  for (const id of ["kimi-code/k3.1-pro", "kimi-code/k3.1-pro-highspeed"]) {
    assert.ok(indexOf(id) >= 0, `The menu still lists ${id}.`);
    assert.equal(indexOf(`${id},thinking`), indexOf(id) - 1, `${id},thinking comes just before ${id}.`);
  }
  assert.ok(indexOf("kimi-code/kimi-thinking-preview,thinking") >= 0, "A model that always thinks stays listed.");
  assert.ok(indexOf("kimi-code/k2.7-turbo") >= 0, "A model with no thinking variant stays listed.");
  assert.equal(report.listed.length, 6, "The list has each Kimi model one time.");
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
