import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { sourceText } from "@openbot/i18n/source";
import type { AgentClient } from "../src/backend/agent-client";
import { NO_PROVIDER_CREDENTIALS, requireProviderDriver } from "../src/backend/provider-drivers";
import { installFakeAgent, runTurn, startThread, stopClients, type TurnResult } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/grok-empty-after-tool-e2e");

interface Report {
  passed: boolean;
  afterTool?: TurnResult;
  noOutput?: TurnResult;
  informationalUpdate?: TurnResult;
  failure?: string;
}

const root = await mkdtemp(join(tmpdir(), "openbot-grok-empty-after-tool-e2e-"));
const report: Report = { passed: false };
const clients: AgentClient[] = [];

try {
  const executable = join(root, "bin", "grok");
  await installFakeAgent(executable, "grok-empty-after-tool", { FAKE_LOG: join(root, "agent.jsonl") });
  const client = requireProviderDriver("grok").createClient(
    { executable, version: "1.0.92", source: "managed" },
    10_000,
    NO_PROVIDER_CREDENTIALS,
  );
  clients.push(client);
  client.start();

  const pageThread = await startThread(client, { cwd: root });
  report.afterTool = await runTurn(client, pageThread, { text: "show the page", timeoutMs: 20_000 });
  assert.equal(report.afterTool.status, "completed", "A turn that showed a tool result must complete.");
  assert.equal(report.afterTool.error, null, "A turn that showed a tool result must not show the no-answer error.");

  const emptyThread = await startThread(client, { cwd: root });
  report.noOutput = await runTurn(client, emptyThread, { text: "say nothing", timeoutMs: 20_000 });
  assert.equal(report.noOutput.status, "failed", "A turn with no output must still fail.");
  assert.equal(report.noOutput.error, sourceText("error.provider.acpNoAnswer", { provider: "Grok" }));

  report.informationalUpdate = await runTurn(client, emptyThread, {
    text: "say nothing",
    answerOptional: true,
    taskUpdate: true,
    timeoutMs: 20_000,
  });
  assert.equal(report.informationalUpdate.status, "completed");
  assert.equal(report.informationalUpdate.error, null);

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
