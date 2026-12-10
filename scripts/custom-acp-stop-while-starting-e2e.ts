import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentClient } from "../src/backend/agent-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { decodeModelListResponse } from "../src/backend/protocol";
import { requireProviderDriver } from "../src/backend/provider-drivers";
import { CustomAgentStore } from "../src/main/custom-agent-store";
import { installFakeAgent, readJsonl, stopClients, xorCipher } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/custom-acp-stop-while-starting-e2e");
const SESSION_DELAY_MS = 60_000;
const STOP_LIMIT_MS = 10_000;
const EVENT_GUARD_MS = 30_000;

interface LogEntry {
  event: "start" | "request";
  method?: string;
  pid: number;
}

interface Report {
  passed: boolean;
  error?: string;
  childPid?: number;
  stopMs?: number;
  childEnded?: boolean;
  starts?: number;
}

const root = await mkdtemp(join(tmpdir(), "openbot-custom-acp-stop-while-starting-e2e-"));
const clients: AgentClient[] = [];
const report: Report = { passed: false };

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function waitFor<T>(read: () => Promise<T | undefined>, failure: string): Promise<T> {
  const deadline = performance.now() + EVENT_GUARD_MS;
  while (performance.now() < deadline) {
    const value = await read();
    if (value !== undefined) return value;
    await new Promise((done) => setImmediate(done));
  }
  throw new Error(failure);
}

try {
  const executable = join(root, "bin", "fake-acp-agent");
  const log = join(root, "slow.jsonl");
  await installFakeAgent(executable, "custom-acp");
  const store = new CustomAgentStore({ path: join(root, "custom-agents.json"), cipher: xorCipher });
  await runCauseEffect(store.load());
  await runCauseEffect(
    store.save({
      id: "slow",
      name: "Slow",
      command: executable,
      args: ["--acp"],
      env: [
        { name: "FAKE_LOG", value: log },
        { name: "FAKE_TITLE", value: "Slow" },
        { name: "FAKE_MODELS", value: "1" },
        { name: "FAKE_SESSION_DELAY_MS", value: String(SESSION_DELAY_MS) },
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

  await runCauseEffect(client.request("model/list", {}, decodeModelListResponse, 500));
  const opened = await waitFor(async () => {
    const entries = await readJsonl<LogEntry>(log);
    return entries.find((entry) => entry.event === "request" && entry.method === "session/new");
  }, "The custom agent did not start to list its models.");
  report.childPid = opened.pid;
  assert.ok(alive(opened.pid), "The custom agent process runs while it starts.");

  const stopStartedAt = performance.now();
  await runCauseEffect(client.stop());
  report.stopMs = Math.round(performance.now() - stopStartedAt);
  assert.ok(report.stopMs < STOP_LIMIT_MS, "Stop does not wait for a custom agent that is still starting.");

  await waitFor(async () => (alive(opened.pid) ? undefined : true), "The custom agent process still runs after stop.");
  report.childEnded = true;

  const entries = await readJsonl<LogEntry>(log);
  report.starts = entries.filter((entry) => entry.event === "start").length;
  assert.equal(report.starts, 1, "Stop starts no new custom agent process.");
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
