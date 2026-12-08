import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { sourceText } from "@openbot/i18n/source";
import type { AgentClient } from "../src/backend/agent-client";
import type { AgentCliInfo } from "../src/backend/cli";
import { getString } from "../src/backend/protocol";
import { NO_PROVIDER_CREDENTIALS, requireProviderDriver } from "../src/backend/provider-drivers";
import { installFakeAgent, runTurn, startThread, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/opencode-command-answer-e2e");

interface CaseResult {
  text: string;
  reply: string;
  error: string | null;
  causeCode: string | null;
}

interface Report {
  passed: boolean;
  cases: CaseResult[];
}

const root = await mkdtemp(join(tmpdir(), "openbot-opencode-command-answer-e2e-"));
const report: Report = { passed: false, cases: [] };
const clients: AgentClient[] = [];

async function run(client: AgentClient, thread: string, text: string): Promise<CaseResult> {
  let causeCode: string | null = null;
  const listener = (notification: { method: string; params?: unknown }) => {
    if (notification.method !== "error" || getString(notification.params, "threadId") !== thread) return;
    causeCode = getString(notification.params, "causeCode");
  };
  client.on("notification", listener);
  try {
    const turn = await runTurn(client, thread, { text });
    const result: CaseResult = { text, reply: turn.reply, error: turn.error, causeCode };
    report.cases.push(result);
    return result;
  } finally {
    client.off("notification", listener);
  }
}

try {
  const workspace = join(root, "workspace");
  await mkdir(workspace);
  const executable = join(root, "opencode", "bin", "opencode");
  await installFakeAgent(executable, "opencode-command-answer");
  const cli: AgentCliInfo = { executable, version: "2.2.5", source: "managed" };
  const client = requireProviderDriver("opencode").createClient(cli, 10_000, NO_PROVIDER_CREDENTIALS);
  clients.push(client);
  client.start();
  const thread = await startThread(client, { cwd: workspace });

  const plain = await run(client, thread, "hello");
  assert.equal(plain.error, null, "A plain message still gets its answer.");
  assert.equal(plain.reply, "Plain answer.", "A plain message still gets its answer.");

  const listed = await run(client, thread, "/review the change");
  assert.equal(
    listed.error,
    sourceText("error.provider.opencodeCommandAnswerUnsent"),
    "A listed command with no answer tells the user that OpenCode did not send the answer.",
  );
  assert.notEqual(listed.causeCode, "empty_answer", "A listed command with no answer does not start a failover.");

  const reasoned = await run(client, thread, "/review reasoning only");
  assert.equal(
    reasoned.error,
    sourceText("error.provider.opencodeReasoningWithoutAnswer"),
    "A listed command whose model only reasons keeps the reasoning message.",
  );
  assert.equal(reasoned.causeCode, "empty_answer", "A listed command whose model only reasons keeps its failover.");

  const noAnswer = sourceText("error.provider.opencodeNoAnswer");
  const unlisted = await run(client, thread, "/impeccable init");
  assert.equal(unlisted.error, noAnswer, "A name that OpenCode does not list keeps the no-answer message.");
  assert.equal(unlisted.causeCode, "empty_answer", "A name that OpenCode does not list keeps its failover.");

  const compact = await run(client, thread, "/compact");
  assert.equal(compact.error, noAnswer, "The compaction command keeps the no-answer message.");
  assert.equal(compact.causeCode, "empty_answer", "The compaction command keeps its failover.");

  report.passed = true;
} finally {
  await stopClients(clients);
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}
process.stdout.write(`PASS opencode-command-answer-e2e: ${join(OUT, "report.json")}\n`);
