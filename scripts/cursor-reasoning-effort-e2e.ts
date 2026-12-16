import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import type { AgentClient } from "../src/backend/agent-client";
import type { AgentCliInfo } from "../src/backend/cli";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { decodeModelListResponse, type ModelListResponse } from "../src/backend/protocol";
import { NO_PROVIDER_CREDENTIALS, requireProviderDriver } from "../src/backend/provider-drivers";
import { installFakeAgent, readJsonl, runTurn, startThread, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/cursor-reasoning-effort-e2e");
const DEEPSEEK = "deepseek-v4[context=128k,fast=false]";
const COMPOSER_FAST = "composer-2.5[context=256k,fast=true]";
const EFFORTS = ["low", "medium", "high", "xhigh"];
const MODEL_SET_DELAY_MS = "150";
const PROMPT_DELAY_MS = "120";

async function installCursorFake(executable: string, log: string): Promise<string> {
  const env = {
    FAKE_LOG: log,
    FAKE_MODEL_SET_DELAY_MS: MODEL_SET_DELAY_MS,
    FAKE_PROMPT_DELAY_MS: PROMPT_DELAY_MS,
  };
  if (process.platform !== "win32") {
    await installFakeAgent(executable, "cursor-reasoning-effort", env);
    return executable;
  }
  const cmd = `${executable}.cmd`;
  const file = resolve(import.meta.dirname, "provider-fakes/agents/cursor-reasoning-effort.ts");
  await mkdir(dirname(cmd), { recursive: true });
  const exports = Object.entries(env)
    .map(([name, value]) => `set "${name}=${value.replaceAll('"', '""')}"`)
    .join("\r\n");
  await writeFile(cmd, `@echo off\r\n${exports}\r\n"${process.execPath}" "${file}" %*\r\n`);
  return cmd;
}

interface SetEntry {
  method: string;
  configId?: string;
  value?: string;
}

interface PromptEntry {
  method: string;
  sessionId?: string;
  model?: string;
  reasoning?: string;
  fast?: boolean;
  context?: string;
}

interface Report {
  passed: boolean;
  deepseekEfforts: string[];
  composerEfforts: string[];
  reasoningSets: SetEntry[];
  overlapPrompts: PromptEntry[];
  overlapReplies: string[];
}

async function waitForEntry(path: string, skip: number, match: (entry: SetEntry) => boolean): Promise<void> {
  const started = Date.now();
  for (;;) {
    if ((await readJsonl<SetEntry>(path)).slice(skip).some(match)) return;
    if (Date.now() - started > 5_000) throw new Error("The fake Cursor agent did not receive the model set.");
    await new Promise((resolveWait) => setTimeout(resolveWait, 10));
  }
}

const root = await mkdtemp(join(tmpdir(), "openbot-cursor-reasoning-effort-e2e-"));
const report: Report = {
  passed: false,
  deepseekEfforts: [],
  composerEfforts: [],
  reasoningSets: [],
  overlapPrompts: [],
  overlapReplies: [],
};
const clients: AgentClient[] = [];

try {
  const workspace = join(root, "workspace");
  await mkdir(workspace);
  const log = join(root, "sets.jsonl");
  const executable = await installCursorFake(join(root, "cursor", "cursor-agent"), log);
  const cli: AgentCliInfo = { executable, version: "2026.10.22-27dcf5f", source: "managed" };
  const client = requireProviderDriver("cursor").createClient(cli, 15_000, NO_PROVIDER_CREDENTIALS);
  clients.push(client);
  client.start();

  const listed = await runCauseEffect(client.request("model/list", {}, decodeModelListResponse, 15_000));
  const efforts = (id: string) =>
    listed.data
      .find((model) => model.model === id)
      ?.supportedReasoningEfforts?.flatMap((effort) => (effort.reasoningEffort ? [effort.reasoningEffort] : [])) ?? [];
  const row = (id: string): ModelListResponse["data"][number] | undefined =>
    listed.data.find((model) => model.model === id);
  report.deepseekEfforts = efforts(DEEPSEEK);
  report.composerEfforts = efforts("composer-2.5[context=128k,fast=false]");
  assert.deepEqual(report.deepseekEfforts, EFFORTS, "DeepSeek lists the four reasoning levels.");
  assert.notEqual(row(DEEPSEEK)?.reasoningEffortConfigurable, false, "DeepSeek's effort is configurable.");
  assert.deepEqual(report.composerEfforts, ["medium"], "Composer lists a different reasoning set.");

  const thread = await startThread(client, { cwd: workspace, model: DEEPSEEK });
  const seen = (await readJsonl<SetEntry>(log)).length;
  const turn = await runTurn(client, thread, { model: DEEPSEEK, effort: "high", text: "ping" });
  report.reasoningSets = (await readJsonl<SetEntry>(log)).slice(seen).filter((entry) => entry.configId === "reasoning");
  assert.deepEqual(report.reasoningSets, [
    { method: "session/set_config_option", configId: "reasoning", value: "high" },
  ]);
  assert.equal(turn.status, "completed", "The turn completes.");
  assert.equal(turn.reply, "Model: deepseek-v4 Reasoning: high Fast: false Context: 128k", "The turn runs at high.");

  const deepseekThread = await startThread(client, { cwd: workspace, model: DEEPSEEK });
  const composerThread = await startThread(client, { cwd: workspace, model: COMPOSER_FAST });
  const beforeOverlap = (await readJsonl<SetEntry>(log)).length;
  const overlappingDeepseek = runTurn(client, deepseekThread, { model: DEEPSEEK, effort: "high", text: "deepseek" });
  await waitForEntry(
    log,
    beforeOverlap,
    (entry) =>
      entry.method === "session/set_config_option" && entry.configId === "model" && entry.value === "deepseek-v4",
  );
  const overlappingComposer = runTurn(client, composerThread, {
    model: COMPOSER_FAST,
    effort: "medium",
    text: "composer",
  });
  const [deepseekTurn, composerTurn] = await Promise.all([overlappingDeepseek, overlappingComposer]);
  report.overlapReplies = [deepseekTurn.reply, composerTurn.reply];
  report.overlapPrompts = (await readJsonl<PromptEntry>(log))
    .slice(beforeOverlap)
    .filter((entry) => entry.method === "session/prompt");
  assert.equal(deepseekTurn.status, "completed", "The overlapping DeepSeek turn completes.");
  assert.equal(composerTurn.status, "completed", "The overlapping Composer turn completes.");
  assert.equal(
    deepseekTurn.reply,
    "Model: deepseek-v4 Reasoning: high Fast: false Context: 128k",
    "The overlapping DeepSeek turn keeps its model, reasoning, speed and context.",
  );
  assert.equal(
    composerTurn.reply,
    "Model: composer-2.5 Reasoning: medium Fast: true Context: 256k",
    "The overlapping Composer turn keeps its model, reasoning, speed and context.",
  );
  assert.deepEqual(
    report.overlapPrompts.map((entry) => [entry.model, entry.reasoning, entry.fast, entry.context]),
    [
      ["deepseek-v4", "high", false, "128k"],
      ["composer-2.5", "medium", true, "256k"],
    ],
    "Overlapping turns do not leak their process-wide Cursor settings into each other.",
  );
  report.passed = true;
} finally {
  await stopClients(clients);
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
