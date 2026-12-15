import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Effect } from "effect";
import { ConversationRuntime } from "../src/backend/agent/conversation-runtime";
import { ProviderRuntime } from "../src/backend/agent/provider-runtime";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import {
  BUILT_IN_PROVIDER_DRIVERS,
  NO_PROVIDER_CREDENTIALS,
  requireProviderDriver,
} from "../src/backend/provider-drivers";

const OUT = resolve(import.meta.dirname, "../.openbot-build/provider-missing-recheck-e2e");

const FAKE_HERMES = `#!${process.execPath}
if (process.argv.includes("--version")) {
  process.stdout.write("0.23.1\\n");
  process.exit(0);
}
process.exit(1);
`;

interface Report {
  passed: boolean;
  afterStart?: string | null;
  statesDuringMissingRecheck?: (string | null)[];
  afterMissingRecheck?: string | null;
  afterInstallRecheck?: { state: string | null; version: string | null };
  error?: string;
}

const root = await mkdtemp(join(tmpdir(), "openbot-provider-missing-recheck-e2e-"));
const hermes = join(root, "bin", "hermes");
const report: Report = { passed: false };
const names = ["OPENBOT_HERMES_PATH", "HERMES_HOME"] as const;
const saved = names.map((name) => [name, process.env[name]] as const);
process.env.OPENBOT_HERMES_PATH = hermes;
process.env.HERMES_HOME = join(root, "hermes-home");

const hermesStates: (string | null)[] = [];
const store = new AgentStore(join(root, "profile"), join(root, "home"), new OpenBotDatabase(join(root, "profile")));
const providers = new ProviderRuntime({
  offProviders: BUILT_IN_PROVIDER_DRIVERS.map((driver) => driver.id).filter((id) => id !== "hermes"),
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
    sharedRoot: () => join(root, "shared"),
    onProviderResumed: () => undefined,
    onProviderActivated: () => Effect.void,
    captureConfigRevision: () => 0,
  },
  emit: (event) => {
    if (event.type !== "status") return;
    hermesStates.push(event.status.providers?.find((row) => row.id === "hermes")?.state ?? null);
  },
  emitError: () => undefined,
  requestTimeoutMs: 5_000,
  preferredProvider: "hermes",
  bundledExecutables: {},
  credentials: NO_PROVIDER_CREDENTIALS,
  redactMcp: (text) => text,
  clientFactory: (provider, cli) => requireProviderDriver(provider).createClient(cli, 5_000, NO_PROVIDER_CREDENTIALS),
});

const hermesRow = () => providers.status().providers?.find((row) => row.id === "hermes");

try {
  await mkdir(join(root, "bin"), { recursive: true });
  await runCauseEffect(providers.start());
  report.afterStart = hermesRow()?.state ?? null;
  assert.equal(report.afterStart, "not-installed", "Hermes is not installed at start");

  hermesStates.length = 0;
  await Effect.runPromise(providers.recheckMissingProviders());
  report.statesDuringMissingRecheck = [...hermesStates];
  report.afterMissingRecheck = hermesRow()?.state ?? null;
  assert.equal(report.afterMissingRecheck, "not-installed", "a recheck with no install keeps the row");
  assert.ok(
    report.statesDuringMissingRecheck.every((state) => state === "not-installed"),
    "a recheck with no install does not show the row as checking",
  );

  await writeFile(hermes, FAKE_HERMES);
  await chmod(hermes, 0o755);
  await Effect.runPromise(providers.recheckMissingProviders());
  report.afterInstallRecheck = { state: hermesRow()?.state ?? null, version: hermesRow()?.version ?? null };
  assert.notEqual(report.afterInstallRecheck.state, "not-installed", "a recheck finds Hermes after its install");
  assert.notEqual(report.afterInstallRecheck.state, "checking", "the recheck ends with a final state");
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? error.message : String(error);
  throw error;
} finally {
  for (const client of await runCauseEffect(providers.dispose())) await runCauseEffect(client.stop());
  for (const [name, value] of saved) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
