import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { sourceText } from "@openbot/i18n/source";
import { refusedSessionFailure } from "../src/backend/agent/thread-items";
import type { AgentClient } from "../src/backend/agent-client";
import { NO_PROVIDER_CREDENTIALS, requireProviderDriver } from "../src/backend/provider-drivers";
import { installFakeAgent, runTurn, startThread, stopClients, type TurnResult } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/grok-refused-history-e2e");

interface Report {
  passed: boolean;
  pdfTurn?: TurnResult;
  refusedTurn?: TurnResult;
  refusedFailure?: string | null;
  otherProviderFailure?: string | null;
  newSessionTurn?: TurnResult;
  failure?: string;
}

const root = await mkdtemp(join(tmpdir(), "openbot-grok-refused-history-e2e-"));
const report: Report = { passed: false };
const clients: AgentClient[] = [];

try {
  const executable = join(root, "bin", "grok");
  await installFakeAgent(executable, "grok-refused-history", { FAKE_LOG: join(root, "agent.jsonl") });
  const client = requireProviderDriver("grok").createClient(
    { executable, version: "1.0.100", source: "managed" },
    10_000,
    NO_PROVIDER_CREDENTIALS,
  );
  clients.push(client);
  client.start();

  const thread = await startThread(client, { cwd: root });
  report.pdfTurn = await runTurn(client, thread, { text: "read the pdf", timeoutMs: 20_000 });
  assert.equal(report.pdfTurn.status, "completed", "The turn that reads the PDF must complete.");

  report.refusedTurn = await runTurn(client, thread, { text: "hello", timeoutMs: 20_000 });
  assert.equal(report.refusedTurn.status, "failed", "The model refuses the saved PDF pages in the next turn.");
  assert.ok(report.refusedTurn.error, "The refused turn must report its error.");

  report.refusedFailure = refusedSessionFailure("grok", report.refusedTurn.error);
  assert.equal(
    report.refusedFailure,
    sourceText("error.provider.grokHistoryItemRefused", { provider: "Grok" }),
    "OpenBot must start a new Grok session when the model refuses an earlier history item.",
  );
  report.otherProviderFailure = refusedSessionFailure("claude", report.refusedTurn.error);
  assert.equal(report.otherProviderFailure, null, "The Grok history refusal must not match another provider.");

  const newThread = await startThread(client, { cwd: root });
  report.newSessionTurn = await runTurn(client, newThread, { text: "hello", timeoutMs: 20_000 });
  assert.equal(report.newSessionTurn.status, "completed", "A new Grok session must answer.");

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
