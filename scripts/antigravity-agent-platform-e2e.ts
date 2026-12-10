import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Effect, Result } from "effect";
import { withStartModels } from "../src/backend/acp-client";
import type { AgentClient } from "../src/backend/agent-client";
import { decodeModelListResponse } from "../src/backend/protocol";
import {
  NO_PROVIDER_CREDENTIALS,
  type ProviderClientContext,
  requireProviderDriver,
} from "../src/backend/provider-drivers";
import { installFakeAgent, readJsonl, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/antigravity-agent-platform-e2e");
const SAVED_KEY = "AIza-saved-gemini-key-for-e2e";
const PLATFORM_VARIABLES = { GOOGLE_CLOUD_PROJECT: "e2e-project", GOOGLE_CLOUD_LOCATION: "global" };

interface FakeLogEntry {
  method: string;
  methodId?: string;
  project?: string | null;
  location?: string | null;
  geminiKey?: boolean;
  signedInWith?: string | null;
}

interface StartResult {
  models: string[];
  error: string | null;
  log: FakeLogEntry[];
}

interface Report {
  passed: boolean;
  agentPlatform?: StartResult;
  agentPlatformOverSavedKey?: StartResult;
  projectWithoutLocation?: StartResult;
  savedKey?: StartResult;
}

const root = await mkdtemp(join(tmpdir(), "openbot-antigravity-agent-platform-e2e-"));
process.env.GEMINI_HOME = join(root, "gemini");
const report: Report = { passed: false };
const clients: AgentClient[] = [];

function context(options: { savedKey?: string; variables?: Readonly<Record<string, string>> }): ProviderClientContext {
  return {
    ...NO_PROVIDER_CREDENTIALS,
    apiKey: (provider) => (provider === "antigravity" ? (options.savedKey ?? null) : null),
    providerEnvironment: (provider) => (provider === "antigravity" ? (options.variables ?? {}) : {}),
  };
}

async function startAntigravity(name: string, credentials: ProviderClientContext): Promise<StartResult> {
  const executable = join(root, name, "bin", "antigravity");
  const log = join(root, name, "fake.log");
  await installFakeAgent(executable, "antigravity-agent-platform", { FAKE_LOG: log });
  const client = requireProviderDriver("antigravity").createClient(
    { executable, version: "1.5.26", source: "managed" },
    10_000,
    credentials,
  );
  clients.push(client);
  client.start();
  const listed = await Effect.runPromise(
    Effect.result(client.request("model/list", withStartModels({}), decodeModelListResponse)),
  );
  const entries = await readJsonl<FakeLogEntry>(log);
  if (Result.isSuccess(listed))
    return { models: listed.success.data.map((model) => model.model ?? ""), error: null, log: entries };
  const cause = listed.failure.cause;
  return { models: [], error: cause instanceof Error ? cause.message : String(cause), log: entries };
}

function authenticateCalls(result: StartResult): FakeLogEntry[] {
  return result.log.filter((entry) => entry.method === "authenticate");
}

try {
  report.agentPlatform = await startAntigravity("agent-platform", context({ variables: PLATFORM_VARIABLES }));
  assert.equal(report.agentPlatform.error, null, "Gemini starts with the Agent Platform sign-in.");
  assert.deepEqual(report.agentPlatform.models, ["gemini-4-carbon-medium", "gemini-4-neon-high"]);
  assert.ok(authenticateCalls(report.agentPlatform).length > 0, "OpenBot signs in before it asks for models.");
  for (const call of authenticateCalls(report.agentPlatform)) {
    assert.equal(call.methodId, "agent-platform", "OpenBot signs in with Agent Platform.");
    assert.equal(call.project, PLATFORM_VARIABLES.GOOGLE_CLOUD_PROJECT, "The CLI gets the Google Cloud project.");
    assert.equal(call.location, PLATFORM_VARIABLES.GOOGLE_CLOUD_LOCATION, "The CLI gets the location.");
  }

  report.agentPlatformOverSavedKey = await startAntigravity(
    "agent-platform-over-saved-key",
    context({ savedKey: SAVED_KEY, variables: PLATFORM_VARIABLES }),
  );
  assert.equal(report.agentPlatformOverSavedKey.error, null);
  assert.deepEqual(report.agentPlatformOverSavedKey.models, ["gemini-4-carbon-medium", "gemini-4-neon-high"]);
  for (const call of authenticateCalls(report.agentPlatformOverSavedKey)) {
    assert.equal(call.methodId, "agent-platform", "The Agent Platform variables come before the saved key.");
    assert.equal(call.geminiKey, false, "OpenBot does not give the saved key to the CLI.");
  }

  report.projectWithoutLocation = await startAntigravity(
    "project-without-location",
    context({ variables: { GOOGLE_CLOUD_PROJECT: PLATFORM_VARIABLES.GOOGLE_CLOUD_PROJECT } }),
  );
  assert.deepEqual(
    authenticateCalls(report.projectWithoutLocation),
    [],
    "Without a location, OpenBot keeps the saved Google sign-in and sends no Agent Platform sign-in.",
  );

  report.savedKey = await startAntigravity("saved-key", context({ savedKey: SAVED_KEY }));
  assert.equal(report.savedKey.error, null, "The saved Gemini key still works.");
  assert.deepEqual(report.savedKey.models, ["gemini-4-argon-high"]);
  for (const call of authenticateCalls(report.savedKey)) {
    assert.equal(call.methodId, "gemini-api-key", "A saved key without the variables signs in with the key.");
    assert.equal(call.geminiKey, true);
  }

  report.passed = true;
} finally {
  await stopClients(clients);
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
