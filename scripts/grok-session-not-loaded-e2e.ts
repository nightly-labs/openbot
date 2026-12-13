import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { sourceText } from "@openbot/i18n/source";
import type { AgentClient } from "../src/backend/agent-client";
import { NO_PROVIDER_CREDENTIALS, requireProviderDriver } from "../src/backend/provider-drivers";
import { installFakeAgent, readJsonl, runTurn, startThread, stopClients, type TurnResult } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/grok-session-not-loaded-e2e");

interface LogEntry {
  event: string;
  sessionId: string;
  loaded?: boolean;
}

interface Report {
  passed: boolean;
  reloaded?: TurnResult;
  neverLoads?: TurnResult;
  log?: LogEntry[];
  failure?: string;
}

const root = await mkdtemp(join(tmpdir(), "openbot-grok-session-not-loaded-e2e-"));
const report: Report = { passed: false };
const clients: AgentClient[] = [];
const logPath = join(root, "agent.jsonl");

try {
  const executable = join(root, "bin", "grok");
  await installFakeAgent(executable, "grok-session-not-loaded", { FAKE_LOG: logPath });
  const client = requireProviderDriver("grok").createClient(
    { executable, version: "1.0.92", source: "managed" },
    10_000,
    NO_PROVIDER_CREDENTIALS,
  );
  clients.push(client);
  client.start();

  const reloadedThread = await startThread(client, { cwd: root });
  report.reloaded = await runTurn(client, reloadedThread, { text: "hello", timeoutMs: 20_000 });
  assert.equal(
    report.reloaded.status,
    "completed",
    "A prompt to an unloaded Grok session must complete after a reload.",
  );
  assert.equal(report.reloaded.error, null, "A reloaded Grok session must not show an error.");
  assert.match(report.reloaded.reply, /answer after reload/u);

  const neverThread = await startThread(client, { cwd: root });
  report.neverLoads = await runTurn(client, neverThread, { text: "never loads", timeoutMs: 20_000 });
  assert.equal(report.neverLoads.status, "failed", "A Grok session that stays unloaded must fail the turn.");
  assert.equal(report.neverLoads.error, sourceText("error.provider.acpSessionStale", { provider: "Grok" }));

  report.log = await readJsonl<LogEntry>(logPath);
  const reloadedEvents = report.log.filter((entry) => entry.sessionId === reloadedThread).map((entry) => entry.event);
  assert.deepEqual(
    reloadedEvents,
    ["prompt", "close", "resume", "prompt"],
    "OpenBot must reload once and send once more.",
  );
  const neverPrompts = report.log.filter((entry) => entry.sessionId === neverThread && entry.event === "prompt");
  assert.equal(neverPrompts.length, 2, "OpenBot must send the prompt again only one time.");

  report.passed = true;
} catch (error) {
  report.failure = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await stopClients(clients);
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
