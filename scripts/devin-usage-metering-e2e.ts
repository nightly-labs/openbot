import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { decodeUsageTokens, type UsageTokens } from "@openbot/contracts/ipc";
import { collectProviderUsage } from "../src/backend/agent/usage-collection";
import type { AgentClient } from "../src/backend/agent-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { type AppServerNotification, getString } from "../src/backend/protocol";
import { NO_PROVIDER_CREDENTIALS, requireProviderDriver } from "../src/backend/provider-drivers";
import { installFakeAgent, runTurn, startThread, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/devin-usage-metering-e2e");
const AGENT_ID = "agent-devin-usage";
const MODEL = "swe-fake";

interface Prompt {
  input: number;
  cached: number;
  output: number;
}

interface CaseReport {
  name: string;
  sessionId: string;
  sent: Prompt[];
  recorded: UsageTokens[];
  passed: boolean;
}

const report: { passed: boolean; cases: CaseReport[]; failure?: string } = { passed: false, cases: [] };
const root = await mkdtemp(join(tmpdir(), "openbot-devin-usage-e2e-"));
const clients: AgentClient[] = [];

const expected = ({ input, cached, output }: Prompt): UsageTokens => ({
  uncachedInput: input - cached,
  cachedInput: cached,
  cacheCreation: 0,
  output,
});

const database = new OpenBotDatabase(join(root, "profile"));
let sqlite: DatabaseSync | null = null;

try {
  await runCauseEffect(database.initialize());
  const reader = new DatabaseSync(database.path);
  sqlite = reader;
  const records = (sessionId: string) =>
    reader
      .prepare("SELECT tokens_json FROM agent_usage_records WHERE agent_id = ? AND session_id = ? ORDER BY rowid")
      .all(AGENT_ID, sessionId)
      .map((row) => decodeUsageTokens(JSON.parse(String(row.tokens_json))));

  const threads = new Map<string, string>();
  const sessionCreatedAt = new Date().toISOString();

  async function open(name: string): Promise<AgentClient> {
    const executable = join(root, name, "bin", "devin");
    await installFakeAgent(executable, "devin-usage", { FAKE_LOG: join(root, name, "agent.jsonl") });
    const client = requireProviderDriver("devin").createClient(
      { executable, version: "3000.17.16", source: "managed" },
      10_000,
      NO_PROVIDER_CREDENTIALS,
    );
    clients.push(client);
    client.on("notification", (notification: AppServerNotification) => {
      const sessionId = threads.get(getString(notification.params, "threadId") ?? "");
      if (!sessionId) return;
      collectProviderUsage(
        database.usage,
        { id: AGENT_ID, model: MODEL },
        { id: sessionId, provider: "devin", createdAt: sessionCreatedAt },
        notification.method,
        notification.params,
      );
    });
    client.start();
    return client;
  }

  async function prompts(client: AgentClient, thread: string, sent: readonly Prompt[]): Promise<void> {
    for (const { input, cached, output } of sent) {
      const result = await runTurn(client, thread, { text: `tokens=${input},${cached},${output}`, timeoutMs: 20_000 });
      assert.equal(result.error, null, `The turn failed: ${result.error}`);
    }
  }

  function check(name: string, sessionId: string, sent: readonly Prompt[], recorded: UsageTokens[]): void {
    const entry: CaseReport = { name, sessionId, sent: [...sent], recorded, passed: false };
    report.cases.push(entry);
    assert.deepEqual(recorded, sent.map(expected), `${name}: each Devin prompt must book its own tokens once`);
    entry.passed = true;
  }

  const first = await open("first");
  const smallerLater: Prompt[] = [
    { input: 1_000, cached: 800, output: 50 },
    { input: 600, cached: 500, output: 30 },
    { input: 1_200, cached: 900, output: 60 },
  ];
  const sessionA = "devin-session-a";
  const threadA = await startThread(first, { cwd: root, model: MODEL });
  threads.set(threadA, sessionA);
  await prompts(first, threadA, smallerLater);
  check("a smaller prompt after a larger one", sessionA, smallerLater, records(sessionA));

  await stopClients([first]);
  const second = await open("second");
  const afterRestart: Prompt[] = [{ input: 300, cached: 200, output: 10 }];
  const threadB = await startThread(second, { cwd: root, model: MODEL });
  threads.set(threadB, sessionA);
  await prompts(second, threadB, afterRestart);
  check("a new prompt after a restart", sessionA, [...smallerLater, ...afterRestart], records(sessionA));

  report.passed = true;
} catch (error) {
  report.failure = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await stopClients(clients);
  sqlite?.close();
  database.close();
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
  if (report.failure) process.stdout.write(`${report.failure}\n`);
}
