import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { collectProviderUsage } from "../src/backend/agent/usage-collection";
import type { AgentClient } from "../src/backend/agent-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { type AppServerNotification, getString } from "../src/backend/protocol";
import { NO_PROVIDER_CREDENTIALS, requireProviderDriver } from "../src/backend/provider-drivers";
import { installFakeAgent, runTurn, startThread, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/mistral-usage-cost-e2e");
const RATES = { input: 0.7, cached: 0.07, output: 2.1 };
const PRICED = "mistral-large-4-0";
const UNPRICED = "local-unpriced";

interface Sent {
  input: number;
  cached: number;
  output: number;
}

interface CaseReport {
  name: string;
  model: string;
  sent: Sent;
  expectedCost: number | null;
  cost: number | null;
  basis: string | null;
  tokens: unknown;
  passed: boolean;
}

const report: { passed: boolean; cases: CaseReport[]; failure?: string } = { passed: false, cases: [] };
const root = await mkdtemp(join(tmpdir(), "openbot-mistral-usage-cost-e2e-"));
process.env.VIBE_HOME = join(root, "vibe");
const clients: AgentClient[] = [];

function price(sent: Sent): number {
  return (
    ((sent.input - sent.cached) * RATES.input + sent.cached * RATES.cached + sent.output * RATES.output) / 1_000_000
  );
}

try {
  const executable = join(root, "bin", "vibe-acp");
  await installFakeAgent(executable, "mistral-usage-cost");
  const workspace = join(root, "workspace");
  await mkdir(workspace, { recursive: true });
  const database = new OpenBotDatabase(join(root, "profile"));
  await runCauseEffect(database.initialize());
  const reader = new DatabaseSync(database.path);
  const client = requireProviderDriver("mistral").createClient(
    { executable, version: "3.2.4", source: "managed" },
    20_000,
    NO_PROVIDER_CREDENTIALS,
  );
  clients.push(client);

  const sessions = new Map<string, { id: string; createdAt: string; model: string }>();
  client.on("notification", (notification: AppServerNotification) => {
    const session = sessions.get(getString(notification.params, "threadId") ?? "");
    if (!session) return;
    collectProviderUsage(
      database.usage,
      { id: "agent-e2e", model: session.model },
      { id: session.id, provider: "mistral", createdAt: session.createdAt },
      notification.method,
      notification.params,
    );
  });
  client.start();

  async function open(model: string): Promise<string> {
    const thread = await startThread(client, { cwd: workspace, model });
    sessions.set(thread, { id: `session-${sessions.size + 1}`, createdAt: new Date().toISOString(), model });
    return thread;
  }

  async function turn(name: string, thread: string, sent: Sent, expectedCost: number | null): Promise<void> {
    const session = sessions.get(thread);
    assert.ok(session, `${name}: no session`);
    const rows = () =>
      reader
        .prepare(
          "SELECT estimated_cost_usd AS cost, rate_basis AS basis, tokens_json AS tokens FROM agent_usage_records WHERE session_id = ? ORDER BY rowid",
        )
        .all(session.id);
    const count = rows().length;
    const result = await runTurn(client, thread, {
      text: `SEND in=${sent.input} cached=${sent.cached} out=${sent.output}`,
      model: session.model,
      timeoutMs: 20_000,
    });
    assert.equal(result.error, null, `${name}: the turn failed: ${result.error}`);
    const after = rows();
    assert.equal(after.length, count + 1, `${name}: the turn must add one usage record`);
    const row = after.at(-1);
    assert.ok(row, `${name}: no usage record`);
    const cost = typeof row.cost === "number" ? row.cost : null;
    const entry: CaseReport = {
      name,
      model: session.model,
      sent,
      expectedCost,
      cost,
      basis: typeof row.basis === "string" ? row.basis : null,
      tokens: typeof row.tokens === "string" ? JSON.parse(row.tokens) : null,
      passed: false,
    };
    report.cases.push(entry);
    assert.deepEqual(
      entry.tokens,
      { uncachedInput: sent.input - sent.cached, cachedInput: sent.cached, cacheCreation: 0, output: sent.output },
      `${name}: the record keeps the tokens of this turn`,
    );
    if (expectedCost === null) assert.equal(cost, null, `${name}: the turn must stay unpriced`);
    else {
      assert.ok(cost !== null && Math.abs(cost - expectedCost) < 1e-12, `${name}: cost ${cost}, not ${expectedCost}`);
      assert.match(entry.basis ?? "", /^Mistral Vibe session cost report/u, `${name}: the basis names Vibe's report`);
    }
    entry.passed = true;
  }

  const priced = await open(PRICED);
  const first = { input: 12_000, cached: 0, output: 3_000 };
  await turn("first turn", priced, first, price(first));
  const second = { input: 40_000, cached: 30_000, output: 1_000 };
  await turn("second turn in the session", priced, second, price(second));
  const smaller = { input: 5_000, cached: 4_000, output: 200 };
  await turn("smaller turn in the session", priced, smaller, price(smaller));

  const unpriced = await open(UNPRICED);
  await turn("model with no rates", unpriced, { input: 9_000, cached: 0, output: 500 }, null);

  const older = await open(PRICED);
  const olderSession = sessions.get(older);
  assert.ok(olderSession);
  database.usage.record({
    agentId: "agent-e2e",
    sessionId: olderSession.id,
    turnId: "turn-before-upgrade",
    provider: "mistral",
    model: PRICED,
    counterId: `${olderSession.id}:grok`,
    baseline: false,
    tokens: { uncachedInput: 7_000, cachedInput: 0, cacheCreation: 0, output: 700 },
    reportedCost: null,
  });
  const afterUpgrade = { input: 2_000, cached: 0, output: 100 };
  await turn("first turn after an older release", older, afterUpgrade, null);
  const next = { input: 3_000, cached: 1_000, output: 300 };
  await turn("next turn after an older release", older, next, price(next));

  reader.close();
  database.close();
  report.passed = true;
} catch (error) {
  report.failure = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await stopClients(clients);
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
  if (report.failure) process.stdout.write(`${report.failure}\n`);
}
