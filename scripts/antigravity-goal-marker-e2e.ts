import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentClient } from "../src/backend/agent-client";
import { type AppServerNotification, getString, isRecord } from "../src/backend/protocol";
import { NO_PROVIDER_CREDENTIALS, requireProviderDriver } from "../src/backend/provider-drivers";
import { installFakeAgent, runTurn, startThread, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/antigravity-goal-marker-e2e");

interface Shown {
  prompt: string;
  streamed: string;
  reply: string;
  status: string | null;
  error: string | null;
}

interface Report {
  passed: boolean;
  turns: Shown[];
  failure?: string;
}

const root = await mkdtemp(join(tmpdir(), "openbot-antigravity-goal-marker-e2e-"));
process.env.GEMINI_HOME = join(root, "gemini");
const report: Report = { passed: false, turns: [] };
const clients: AgentClient[] = [];

try {
  const executable = join(root, "agent", "bin", "antigravity");
  await installFakeAgent(executable, "antigravity-goal-marker", { FAKE_LOG: join(root, "agent", "agent.jsonl") });
  const client = requireProviderDriver("antigravity").createClient(
    { executable, version: "1.5.21", source: "managed" },
    10_000,
    NO_PROVIDER_CREDENTIALS,
  );
  clients.push(client);
  client.on("request", (request) =>
    client.respondError(request.id, { code: -32601, message: `The test does not answer ${request.method}.` }),
  );
  client.start();
  const thread = await startThread(client, { cwd: root });
  let streamed = "";
  client.on("notification", (notification: AppServerNotification) => {
    if (notification.method !== "item/agentMessage/delta" || !isRecord(notification.params)) return;
    if (getString(notification.params, "threadId") === thread)
      streamed += getString(notification.params, "delta") ?? "";
  });
  const turn = async (prompt: string): Promise<Shown> => {
    streamed = "";
    const result = await runTurn(client, thread, { text: prompt, timeoutMs: 60_000 });
    const shown = { prompt, streamed, ...result };
    report.turns.push(shown);
    return shown;
  };

  const greet = await turn("greet");
  assert.equal(greet.status, "completed");
  assert.equal(greet.reply, "Hello! How can I help you today?");
  assert.ok(!greet.streamed.includes("<!"), "The streamed reply must not show a part of the goal marker.");

  const mention = await turn("mention");
  const mentioned = "Antigravity ends a goal with <!-- GOAL_COMPLETE --> and then stops.";
  assert.equal(mention.reply, mentioned);
  assert.equal(mention.streamed, mentioned);

  const only = await turn("only");
  assert.equal(only.status, "completed");
  assert.equal(only.error, null);
  assert.equal(only.reply, "<!-- GOAL_CANCELLED -->");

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
