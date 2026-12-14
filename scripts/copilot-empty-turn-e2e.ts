import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentClient } from "../src/backend/agent-client";
import { NO_PROVIDER_CREDENTIALS, requireProviderDriver } from "../src/backend/provider-drivers";
import { installFakeAgent, runTurn, startThread, stopClients, type TurnResult } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/copilot-empty-turn-e2e");
const ANSWER = "The test reply arrived.";
const EMPTY_TURN = "No response was returned. Send your message again to retry.";

interface Report {
  passed: boolean;
  turns: Record<string, TurnResult>;
  failure?: string;
}

const root = await mkdtemp(join(tmpdir(), "openbot-copilot-empty-turn-e2e-"));
const report: Report = { passed: false, turns: {} };
const clients: AgentClient[] = [];

try {
  const executable = join(root, "bin", "copilot");
  await installFakeAgent(executable, "copilot-empty-turn", { FAKE_LOG: join(root, "agent.jsonl") });
  const client = requireProviderDriver("copilot").createClient(
    { executable, version: "1.0.125", source: "managed" },
    20_000,
    NO_PROVIDER_CREDENTIALS,
    undefined,
  );
  clients.push(client);
  client.start();

  const turn = async (name: string) => {
    const thread = await startThread(client, { cwd: root });
    const result = await runTurn(client, thread, { text: name, timeoutMs: 30_000 });
    report.turns[name] = result;
    return result;
  };

  const answer = await turn("mode-answer");
  assert.equal(answer.status, "completed", "A plain answer completes.");
  assert.equal(answer.reply, ANSWER);

  for (const name of ["mode-answer mode-empty-turn", "mode-answer mode-tool mode-empty-turn"]) {
    const result = await turn(name);
    assert.equal(result.status, "completed", `${name}: an answered turn completes.`);
    assert.equal(result.error, null, `${name}: an answered turn shows no error.`);
    assert.equal(result.reply, ANSWER, `${name}: the reply keeps the answer and hides the echoed error.`);
  }

  for (const name of ["mode-empty-turn", "mode-thought mode-empty-turn"]) {
    const empty = await turn(name);
    assert.equal(empty.status, "failed", `${name}: a turn with no answer still fails.`);
    assert.equal(empty.error, EMPTY_TURN, `${name}: a turn with no answer shows Copilot's message.`);
  }
  assert.equal(report.turns["mode-empty-turn"]?.reply, "", "A turn with no answer shows no reply text.");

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
