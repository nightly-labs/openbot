import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentClient } from "../src/backend/agent-client";
import { CUSTOM_AGENT_MODELS_LISTED } from "../src/backend/custom-acp-agents-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { decodeModelListResponse } from "../src/backend/protocol";
import { requireProviderDriver } from "../src/backend/provider-drivers";
import { CustomAgentStore } from "../src/main/custom-agent-store";
import { installFakeAgent, readJsonl, stopClients, xorCipher } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/custom-acp-late-sign-in-e2e");
const STATE_GUARD_MS = 150_000;
const STATE_CHECK_MS = 250;
const STOP_LIMIT_MS = 5_000;

interface LogEntry {
  event: "start" | "request" | "refused";
}

interface Report {
  passed: boolean;
  error?: string;
  signedOut?: string[];
  refusalsBeforeSignIn?: number;
  listedAfterMs?: number;
  signedIn?: string[];
  stopMs?: number;
  diagnostics?: string[];
}

const root = await mkdtemp(join(tmpdir(), "openbot-custom-acp-late-sign-in-e2e-"));
const clients: AgentClient[] = [];
const report: Report = { passed: false };
const diagnostics: string[] = [];

async function readModels(client: AgentClient): Promise<string[]> {
  const response = await runCauseEffect(client.request("model/list", {}, decodeModelListResponse, 15_000));
  return response.data.flatMap((item) => (item.model ? [item.model] : []));
}

async function refusals(log: string): Promise<number> {
  return (await readJsonl<LogEntry>(log)).filter((entry) => entry.event === "refused").length;
}

async function waitFor(what: string, ready: () => Promise<boolean>): Promise<void> {
  const until = Date.now() + STATE_GUARD_MS;
  while (!(await ready())) {
    if (Date.now() > until) throw new Error(`Timed out waiting for ${what}.`);
    await new Promise((done) => setTimeout(done, STATE_CHECK_MS));
  }
}

async function startAgent(id: string): Promise<{ client: AgentClient; log: string; signedInFile: string }> {
  const folder = join(root, id);
  const executable = join(folder, "bin", "fake-acp-agent");
  const log = join(folder, "agent.jsonl");
  const signedInFile = join(folder, "signed-in");
  await installFakeAgent(executable, "custom-acp");
  const store = new CustomAgentStore({ path: join(folder, "custom-agents.json"), cipher: xorCipher });
  await runCauseEffect(store.load());
  await runCauseEffect(
    store.save({
      id,
      name: id,
      command: executable,
      args: ["--acp"],
      env: [
        { name: "FAKE_LOG", value: log },
        { name: "FAKE_TITLE", value: id },
        { name: "FAKE_MODELS", value: "1" },
        { name: "FAKE_SIGNED_IN_FILE", value: signedInFile },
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
  client.on("diagnostic", (message) => diagnostics.push(message));
  client.start();
  return { client, log, signedInFile };
}

try {
  const stopped = await startAgent("stopped");
  assert.deepEqual(await readModels(stopped.client), ["stopped/default"], "A signed-out agent lists only Default.");
  const stopStartedAt = performance.now();
  await runCauseEffect(stopped.client.stop());
  const stopMs = Math.round(performance.now() - stopStartedAt);
  assert.ok(stopMs < STOP_LIMIT_MS, "A stop does not wait for the sign-in check.");

  const late = await startAgent("late");
  let listedAt: number | null = null;
  late.client.on("notification", (notification) => {
    if (notification.method === CUSTOM_AGENT_MODELS_LISTED && listedAt === null) listedAt = performance.now();
  });
  const startedAt = performance.now();
  const signedOut = await readModels(late.client);
  assert.deepEqual(signedOut, ["late/default"], "A signed-out agent lists only Default.");

  await waitFor("a quiet refused sign-in check", async () => (await refusals(late.log)) >= 2);
  const refusalsBeforeSignIn = await refusals(late.log);
  assert.equal(listedAt, null, "A refused sign-in check announces no models.");
  assert.deepEqual(await readModels(late.client), ["late/default"], "A refused sign-in check keeps the list.");
  assert.deepEqual(diagnostics, [], "A refused sign-in check shows no error.");

  await writeFile(late.signedInFile, "1");
  await waitFor("the models after sign-in", async () => listedAt !== null);
  const signedIn = await readModels(late.client);
  for (const id of ["late/fast", "late/deep"]) assert.ok(signedIn.includes(id), `The list after sign-in has ${id}.`);
  assert.deepEqual(diagnostics, [], "The sign-in after start shows no error.");

  report.signedOut = signedOut;
  report.refusalsBeforeSignIn = refusalsBeforeSignIn;
  report.listedAfterMs = Math.round((listedAt ?? startedAt) - startedAt);
  report.signedIn = signedIn;
  report.stopMs = stopMs;
  report.diagnostics = diagnostics;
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
