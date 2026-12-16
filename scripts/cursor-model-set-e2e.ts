import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentClient } from "../src/backend/agent-client";
import type { AgentCliInfo } from "../src/backend/cli";
import { NO_PROVIDER_CREDENTIALS, requireProviderDriver } from "../src/backend/provider-drivers";
import { installFakeAgent, readJsonl, runTurn, startThread, stopClients, type TurnResult } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/cursor-model-set-e2e");
const MEDIUM = "gpt-5.6-sol[context=272k,reasoning=medium,fast=false]";
const HIGH = "gpt-5.6-sol[context=272k,reasoning=high,fast=false]";
const LOW = "gpt-5.6-sol[context=272k,reasoning=low,fast=false]";
const SET = "session/set_config_option";

interface LogEntry {
  method: string;
  value: string;
  failed?: boolean;
}

interface Step {
  name: string;
  entries: LogEntry[];
  turn?: TurnResult;
}

interface Report {
  passed: boolean;
  steps: Step[];
}

const root = await mkdtemp(join(tmpdir(), "openbot-cursor-model-set-e2e-"));
const report: Report = { passed: false, steps: [] };
const clients: AgentClient[] = [];

try {
  const workspace = join(root, "workspace");
  await mkdir(workspace);
  const log = join(root, "sets.jsonl");
  const failFlag = join(root, "fail-next-set");
  const reorderFlag = join(root, "reorder-sets");
  const executable = join(root, "cursor", "cursor-agent");
  await installFakeAgent(executable, "cursor-model-set", {
    FAKE_LOG: log,
    FAKE_FAIL_NEXT_SET: failFlag,
    FAKE_REORDER_SETS: reorderFlag,
  });
  const cli: AgentCliInfo = { executable, version: "2026.10.22-27dcf5f", source: "managed" };
  const client = requireProviderDriver("cursor").createClient(cli, 10_000, NO_PROVIDER_CREDENTIALS);
  clients.push(client);
  client.start();

  let seen = 0;
  const step = async (name: string, action: () => Promise<TurnResult | undefined>): Promise<Step> => {
    const turn = await action();
    const all = await readJsonl<LogEntry>(log);
    const result: Step = { name, entries: all.slice(seen), ...(turn ? { turn } : {}) };
    seen = all.length;
    report.steps.push(result);
    return result;
  };
  const values = (entry: Step) => entry.entries.filter((logged) => logged.method === SET).map((logged) => logged.value);
  const reopened = (entry: Step) => entry.entries.some((logged) => logged.method === "session/load");
  const setsOnlyInNewProcess = async (name: string, thread: string, model: string) => {
    const turn = await step(name, () => runTurn(client, thread, { model, text: "ping" }));
    assert.deepEqual(
      values(turn),
      reopened(turn) ? [model] : [],
      "A turn sends a model set only when its session opened again in a new process.",
    );
    assert.equal(turn.turn?.reply, `Model: ${model}`, "The turn runs on its own model.");
  };

  let first = "";
  const open = await step("open thread 1 on medium", async () => {
    first = await startThread(client, { cwd: workspace, model: MEDIUM });
    return undefined;
  });
  assert.deepEqual(values(open), [MEDIUM], "The first thread sets its model one time.");

  for (const name of ["turn 1 on medium", "turn 2 on medium"]) {
    const same = await step(name, () => runTurn(client, first, { model: MEDIUM, text: "ping" }));
    assert.deepEqual(values(same), [], "A turn on the model the process runs on sends no model set.");
    assert.equal(same.turn?.reply, `Model: ${MEDIUM}`, "The turn runs on its model.");
    assert.equal(same.turn?.status, "completed", "The turn completes.");
  }

  let second = "";
  const other = await step("open thread 2 on high", async () => {
    second = await startThread(client, { cwd: workspace, model: HIGH });
    return undefined;
  });
  assert.deepEqual(values(other), [HIGH], "A thread on another model sets it.");

  await setsOnlyInNewProcess("turn on thread 1 after thread 2", first, MEDIUM);

  await writeFile(failFlag, "");
  const failed = await step("turn on thread 2 with a failed set", () =>
    runTurn(client, second, { model: MEDIUM, text: "ping" }).catch((error: unknown) => ({
      reply: "",
      error: error instanceof Error ? error.message : String(error),
      status: null,
    })),
  );
  assert.deepEqual(
    failed.entries.filter((logged) => logged.method === SET).map((logged) => logged.failed === true),
    [true],
    "The model set of this turn fails.",
  );
  assert.match(failed.turn?.error ?? "", /Invalid model value/, "The turn reports the failure.");

  const retried = await step("turn on thread 2 after the failed set", () =>
    runTurn(client, second, { model: MEDIUM, text: "ping" }),
  );
  assert.deepEqual(values(retried), [MEDIUM], "After a failed set, the next turn sends the set again.");
  assert.equal(retried.turn?.reply, `Model: ${MEDIUM}`, "The turn runs on its model.");
  assert.equal(retried.turn?.status, "completed", "The turn completes.");

  await writeFile(reorderFlag, "");
  const overlapReplies: string[] = [];
  const overlap = await step("overlapping model changes on thread 1 and thread 2", async () => {
    const turn1 = runTurn(client, first, { model: HIGH, text: "ping" });
    await new Promise<void>((resolveWait) => {
      const poll = setInterval(async () => {
        if ((await readJsonl<LogEntry>(log)).slice(seen).some((logged) => logged.method === SET)) {
          clearInterval(poll);
          resolveWait();
        }
      }, 10);
    });
    const turn2 = runTurn(client, second, { model: LOW, text: "ping" });
    for (const turn of await Promise.all([turn1, turn2])) overlapReplies.push(turn.reply);
    return undefined;
  });
  assert.deepEqual(values(overlap).toSorted(), [HIGH, LOW], "Both turns set their model.");
  assert.deepEqual(
    overlapReplies,
    [`Model: ${HIGH}`, `Model: ${LOW}`],
    "Two threads that change their models at the same time each run on their own model.",
  );
  await rm(reorderFlag);

  await setsOnlyInNewProcess("turn on thread 2 after the overlap", second, LOW);
  await setsOnlyInNewProcess("turn on thread 1 after the overlap", first, HIGH);

  const again = await step("next turn on thread 1", () => runTurn(client, first, { model: HIGH, text: "ping" }));
  assert.equal(reopened(again), false, "The session of the thread that ran last keeps its process.");
  assert.deepEqual(values(again), [], "A turn on the model its process runs on sends no model set.");
  assert.equal(again.turn?.reply, `Model: ${HIGH}`, "The turn runs on its own model.");

  report.passed = true;
} finally {
  await stopClients(clients);
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
