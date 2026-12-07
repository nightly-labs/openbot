import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { agentProviderName } from "@openbot/contracts/agent-providers";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { ConversationRuntime } from "../src/backend/agent/conversation-runtime";
import { ModelCatalog } from "../src/backend/agent/model-catalog";
import { ProviderRuntime } from "../src/backend/agent/provider-runtime";
import type { AgentClient, AgentProvider } from "../src/backend/agent-client";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { getRecord, getString } from "../src/backend/protocol";
import {
  BUILT_IN_PROVIDER_DRIVERS,
  NO_PROVIDER_CREDENTIALS,
  requireProviderDriver,
} from "../src/backend/provider-drivers";
import { installFakeAgent, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/pi-slow-start-e2e");

interface CatalogCase {
  timedOut: boolean;
  recordedAfterPass: string[];
  relisted: boolean;
  recordedAfterRelist: string[];
  models: string[];
}

interface Report {
  passed: boolean;
  account?: { email: string | null; type: string | null } | null;
  slowCatalog?: CatalogCase;
  coldCatalog?: CatalogCase;
  brokenCatalog?: CatalogCase;
  overlap?: {
    errorAfterSecondPass: string | null;
    errorAfterFullRead: string | null;
    shownErrors: string[];
    models: string[];
  };
  failure?: string;
}

const root = await mkdtemp(join(tmpdir(), "openbot-pi-slow-start-e2e-"));
const report: Report = { passed: false };
const clients: AgentClient[] = [];

async function openRouterClient(name: string, env: Record<string, string>, requestTimeoutMs: number) {
  const executable = join(root, name, "pi");
  await installFakeAgent(executable, "pi-slow-start", env);
  const client = requireProviderDriver("openrouter").createClient(
    { executable, version: "1.5.2", source: "managed" },
    requestTimeoutMs,
    { apiKey: () => "sk-or-v1-openbot-e2e-not-valid", customProviders: () => [], mcpServers: () => [] },
  );
  clients.push(client);
  client.start();
  return client;
}

async function readCatalog(client: AgentClient, requestTimeoutMs: number): Promise<CatalogCase> {
  const recorded: string[] = [];
  const catalog = new ModelCatalog({
    client: (provider: AgentProvider) => (provider === "openrouter" ? client : undefined),
    isSignedOut: () => false,
    requestTimeoutMs,
    recordProviderError: (_provider, error) => recorded.push(error instanceof Error ? error.message : String(error)),
    startSettingsChanged: () => Effect.void,
  });
  const pass = await runCauseEffect(catalog.refresh());
  const recordedAfterPass = [...recorded];
  const relisted = await runCauseEffect(catalog.relist("openrouter"));
  return {
    timedOut: pass.timedOut.has("openrouter"),
    recordedAfterPass,
    relisted,
    recordedAfterRelist: [...recorded],
    models: catalog
      .list()
      .filter((model) => model.provider === "openrouter")
      .map((model) => model.id),
  };
}

async function readOverlappingPasses(requestTimeoutMs: number): Promise<NonNullable<Report["overlap"]>> {
  const pi = join(root, "runtime", "pi");
  const gate = join(root, "runtime", "gate");
  const model = join(root, "runtime", "model");
  const piDirectory = join(root, "runtime", "pi-agent");
  const names = ["OPENBOT_PI_PATH", "PI_CODING_AGENT_DIR"] as const;
  const saved = names.map((name) => [name, process.env[name]] as const);
  const listeners = new Set<() => void>();
  const shownErrors: string[] = [];
  let database: OpenBotDatabase | null = null;
  let providers: ProviderRuntime | null = null;
  try {
    await installFakeAgent(pi, "pi-slow-start", { FAKE_GATE_FILE: gate, FAKE_MODEL_FILE: model });
    await mkdir(piDirectory, { recursive: true });
    await writeFile(join(piDirectory, "auth.json"), JSON.stringify({ openrouter: { type: "api_key", key: "fake" } }));
    await writeFile(model, "fake/before");
    await writeFile(gate, "");
    process.env.OPENBOT_PI_PATH = pi;
    process.env.PI_CODING_AGENT_DIR = piDirectory;
    const profile = join(root, "runtime", "profile");
    database = new OpenBotDatabase(profile);
    const store = new AgentStore(profile, join(root, "runtime", "home"), database);
    const runtime = new ProviderRuntime({
      offProviders: BUILT_IN_PROVIDER_DRIVERS.map((driver) => driver.id).filter((id) => id !== "pi"),
      conversation: new ConversationRuntime(
        store,
        () => undefined,
        () => store.list(),
      ),
      hooks: {
        bindClient: () => undefined,
        onProvidersReady: () => Effect.void,
        onProviderLost: () => undefined,
        onClientStopped: () => Effect.void,
        isStopping: () => false,
        isProviderBusy: () => false,
        isAgentBusy: () => false,
        isProviderAssigned: () => true,
        onAgentClientLost: () => Effect.void,
        sharedRoot: () => join(root, "runtime", "shared"),
        onProviderResumed: () => undefined,
        onProviderActivated: () => Effect.void,
        captureConfigRevision: () => 0,
      },
      emit: () => {
        for (const listener of listeners) listener();
      },
      emitError: () => undefined,
      requestTimeoutMs,
      preferredProvider: "pi",
      bundledExecutables: {},
      credentials: NO_PROVIDER_CREDENTIALS,
      redactMcp: (text) => text,
      clientFactory: (provider, cli) =>
        requireProviderDriver(provider).createClient(cli, requestTimeoutMs, NO_PROVIDER_CREDENTIALS),
    });
    providers = runtime;
    const lastError = () => runtime.status().providers?.find((row) => row.id === "pi")?.lastError ?? null;
    const models = () =>
      runtime
        .listModels()
        .filter((option) => option.provider === "pi")
        .map((option) => option.id);
    const waitFor = (ready: () => boolean, what: string) =>
      new Promise<void>((resolve, reject) => {
        const check = () => {
          if (!ready()) return;
          clearTimeout(timer);
          listeners.delete(check);
          resolve();
        };
        const timer = setTimeout(() => {
          listeners.delete(check);
          reject(new Error(`No ${what} within ${requestTimeoutMs} ms.`));
        }, requestTimeoutMs);
        listeners.add(check);
        check();
      });

    await runCauseEffect(runtime.start());
    await waitFor(() => models().includes("openrouter/fake/before"), "model list after the start");
    listeners.add(() => {
      const shown = lastError();
      if (shown && shownErrors.at(-1) !== shown) shownErrors.push(shown);
    });
    await rm(gate);
    await runCauseEffect(runtime.refreshModels());
    await runCauseEffect(runtime.refreshModels());
    const errorAfterSecondPass = lastError();
    await writeFile(model, "fake/after");
    await writeFile(gate, "");
    await waitFor(() => models().includes("openrouter/fake/after"), "model list from the full read");
    return { errorAfterSecondPass, errorAfterFullRead: lastError(), shownErrors, models: models() };
  } finally {
    if (providers) for (const client of await runCauseEffect(providers.dispose())) await runCauseEffect(client.stop());
    database?.close();
    for (const [name, value] of saved) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
}

try {
  await mkdir(OUT, { recursive: true });

  const accountClient = await openRouterClient("account", { FAKE_START_DELAY_MS: "1500" }, 10_000);
  const account = await runCauseEffect(
    accountClient.request("account/read", { refreshToken: false }, (value) => value, 500),
  );
  const read = getRecord(account, "account");
  report.account = read ? { email: getString(read, "email"), type: getString(read, "type") } : null;
  assert.equal(report.account?.type, "openrouter", "The account check must wait for a slow Pi start.");

  const slow = await openRouterClient("slow", { FAKE_START_DELAY_MS: "6500" }, 15_000);
  report.slowCatalog = await readCatalog(slow, 15_000);
  assert.equal(report.slowCatalog.timedOut, true, "The 5 s pass must time out on this Pi.");
  assert.deepEqual(report.slowCatalog.recordedAfterPass, [], "A timeout that a full read repairs is no error.");
  assert.equal(report.slowCatalog.relisted, true, "The full read must list the models.");
  assert.deepEqual(report.slowCatalog.recordedAfterRelist, []);
  assert.deepEqual(report.slowCatalog.models, ["fake/slow-start"], "The catalog must have the model of the slow Pi.");

  const cold = await openRouterClient("cold", { FAKE_START_DELAY_MS: "9000" }, 6_000);
  report.coldCatalog = await readCatalog(cold, 6_000);
  assert.equal(report.coldCatalog.timedOut, true);
  assert.equal(
    report.coldCatalog.relisted,
    true,
    "The full read must wait for a Pi start that is slower than a request.",
  );
  assert.deepEqual(report.coldCatalog.recordedAfterRelist, []);
  assert.deepEqual(report.coldCatalog.models, ["fake/slow-start"]);

  const broken = await openRouterClient("broken", { FAKE_HANG: "1" }, 6_000);
  report.brokenCatalog = await readCatalog(broken, 6_000);
  assert.equal(report.brokenCatalog.timedOut, true);
  assert.deepEqual(report.brokenCatalog.recordedAfterPass, []);
  assert.equal(report.brokenCatalog.relisted, false);
  assert.equal(report.brokenCatalog.recordedAfterRelist.length, 1, "A list that fails again must show its error.");
  assert.equal(
    report.brokenCatalog.recordedAfterRelist[0],
    sourceText("error.provider.piStartTimeout", { provider: agentProviderName("openrouter") }),
    "A Pi that does not start must show the plain start text.",
  );

  report.overlap = await readOverlappingPasses(20_000);
  assert.equal(report.overlap.errorAfterSecondPass, null, "A pass that a running read holds shows no error.");
  assert.deepEqual(report.overlap.shownErrors, [], "The row must not show Error while the full read runs.");
  assert.equal(report.overlap.errorAfterFullRead, null);
  assert.deepEqual(report.overlap.models, ["openrouter/fake/after"]);

  report.passed = true;
} catch (error) {
  report.failure = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await stopClients(clients);
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
