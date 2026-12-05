import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { matchingSourceKeys, sourceText } from "@openbot/i18n/source";
import { Effect, Result } from "effect";
import type { AgentClient } from "../src/backend/agent-client";
import { CUSTOM_AGENT_MODELS_LISTED } from "../src/backend/custom-acp-agents-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { decodeModelListResponse } from "../src/backend/protocol";
import { requireProviderDriver } from "../src/backend/provider-drivers";
import { CustomAgentStore } from "../src/main/custom-agent-store";
import { installFakeAgent, stopClients, xorCipher } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/custom-agy-empty-models-e2e");
const NAME = "My Antigravity";
const LISTED_GUARD_MS = 90_000;

interface Report {
  passed: boolean;
  error?: string;
  coldList?: string[];
  announcedAfterMs?: number;
  lateList?: string[];
  emptySession?: { error: string; sessionOpens: number; modelSets: number };
  defaultModelStarts?: boolean;
  refusedModel?: { error: string; modelSets: number };
}

const root = await mkdtemp(join(tmpdir(), "openbot-custom-agy-empty-models-e2e-"));
const clients: AgentClient[] = [];
const report: Report = { passed: false };

async function logLines(log: string, prefix: string): Promise<number> {
  const text = await readFile(log, "utf8").catch(() => "");
  return text.split("\n").filter((line) => line.startsWith(prefix)).length;
}

async function customAgy(id: string, emptySessions: number): Promise<{ client: AgentClient; log: string }> {
  const executable = join(root, id, "bin", "agy");
  const log = join(root, id, "sessions.log");
  await installFakeAgent(executable, "antigravity-empty-models");
  const store = new CustomAgentStore({ path: join(root, id, "custom-agents.json"), cipher: xorCipher });
  await runCauseEffect(store.load());
  await runCauseEffect(
    store.save({
      id,
      name: NAME,
      command: executable,
      args: ["--acp"],
      env: [
        { name: "FAKE_ANTIGRAVITY_EMPTY_SESSIONS", value: String(emptySessions) },
        { name: "FAKE_ANTIGRAVITY_SESSION_LOG", value: log },
      ],
      usagePrompt: null,
    }),
  );
  const driver = requireProviderDriver("acp");
  const cli = await runCauseEffect(driver.resolveCli());
  const client = driver.createClient(
    cli,
    20_000,
    { apiKey: () => null, customProviders: () => [], mcpServers: () => [], customAgents: () => store.configs() },
    undefined,
  );
  clients.push(client);
  client.start();
  return { client, log };
}

async function listModels(client: AgentClient): Promise<string[]> {
  const response = await runCauseEffect(client.request("model/list", {}, decodeModelListResponse, 20_000));
  return response.data.flatMap((item) => (item.model ? [item.model] : []));
}

async function startFailure(client: AgentClient, model: string, cwd: string): Promise<string> {
  const started = await Effect.runPromise(
    Effect.result(client.request("thread/start", { model, cwd }, (value) => value, 20_000)),
  );
  assert.ok(Result.isFailure(started), `The chat with ${model} does not start.`);
  const cause = started.failure.cause;
  return cause instanceof Error ? cause.message : String(cause);
}

try {
  const workspace = join(root, "workspace");
  await mkdir(workspace, { recursive: true });

  const late = await customAgy("late", 1);
  const listed = new Promise<number>((done, fail) => {
    const guard = setTimeout(() => fail(new Error("The model list did not come back.")), LISTED_GUARD_MS);
    late.client.on("notification", (notification) => {
      if (notification.method !== CUSTOM_AGENT_MODELS_LISTED) return;
      clearTimeout(guard);
      done(performance.now());
    });
  });
  const coldAt = performance.now();
  report.coldList = await listModels(late.client);
  assert.deepEqual(report.coldList, ["late/default"], "A start with no models shows only the default entry.");
  report.announcedAfterMs = Math.round((await listed) - coldAt);
  report.lateList = await listModels(late.client);
  assert.deepEqual(
    report.lateList,
    ["late/gemini-4-carbon", "late/gemini-4-argon"],
    "The models come back by themselves when the CLI lists them.",
  );

  const empty = await customAgy("empty", Number.MAX_SAFE_INTEGER);
  await listModels(empty.client);
  const opensBefore = await logLines(empty.log, "session/new");
  const emptyError = await startFailure(empty.client, "empty/gemini-4-carbon", workspace);
  report.emptySession = {
    error: emptyError,
    sessionOpens: (await logLines(empty.log, "session/new")) - opensBefore,
    modelSets: await logLines(empty.log, "session/set_model"),
  };
  assert.equal(
    emptyError,
    sourceText("error.provider.acpModelsNotLoaded", { provider: NAME }),
    "A session with no models says in plain words to send the message again.",
  );
  assert.ok(report.emptySession.sessionOpens >= 2, "The session opens one more time before the error.");
  assert.equal(report.emptySession.modelSets, 0, "OpenBot does not send a model to a session with no models.");
  const onDefault = await runCauseEffect(
    empty.client.request("thread/start", { model: "empty/default", cwd: workspace }, (value) => value, 20_000),
  );
  report.defaultModelStarts = Boolean(onDefault);
  assert.ok(
    report.defaultModelStarts,
    "An agent on the default model still starts a chat when the CLI lists no models.",
  );

  const refused = await customAgy("refused", 0);
  await listModels(refused.client);
  const refusedError = await startFailure(refused.client, "refused/gemini-4-neon", workspace);
  report.refusedModel = {
    error: refusedError,
    modelSets: await logLines(refused.log, "session/set_model gemini-4-neon"),
  };
  assert.equal(report.refusedModel.modelSets, 1, "The CLI got the model and refused it once.");
  assert.ok(
    matchingSourceKeys(refusedError).includes("error.provider.acpModelNotOffered"),
    "A refused model gives the plain text that starts the backup model.",
  );
  assert.ok(!refusedError.includes("Unknown model ID"), "The raw CLI text does not show.");

  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? error.message : String(error);
  throw error;
} finally {
  await stopClients(clients);
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}

process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
