import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { sourceTextValues } from "@openbot/i18n/source";
import type { AgentClient } from "../src/backend/agent-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { type AppServerNotification, getRecord, getString, isRecord } from "../src/backend/protocol";
import { NO_PROVIDER_CREDENTIALS, requireProviderDriver } from "../src/backend/provider-drivers";
import { installFakeAgent, readJsonl, startThread, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/antigravity-silent-retry-e2e");
const TURN_TIMEOUT_MS = 30_000;

interface ShownItem {
  id: string;
  phase: string;
  text: string;
}

interface Shown {
  items: ShownItem[];
  streamed: Record<string, string>;
  status: string | null;
}

interface Report {
  passed: boolean;
  cases: Record<string, Shown>;
  failure?: string;
}

const root = await mkdtemp(join(tmpdir(), "openbot-antigravity-silent-retry-e2e-"));
process.env.GEMINI_HOME = join(root, "gemini");
const report: Report = { passed: false, cases: {} };
const clients: AgentClient[] = [];
const executable = join(root, "agy", "bin", "antigravity");
const log = join(root, "agent.jsonl");

function watchTurn(client: AgentClient, thread: string): Promise<Shown> {
  const items = new Map<string, ShownItem>();
  const streamed: Record<string, string> = {};
  return new Promise((finish, fail) => {
    const timer = setTimeout(() => fail(new Error("The turn did not complete.")), TURN_TIMEOUT_MS);
    const listener = (notification: AppServerNotification) => {
      const params = notification.params;
      if (getString(params, "threadId") !== thread || !isRecord(params)) return;
      if (notification.method === "item/agentMessage/delta") {
        const id = getString(params, "itemId") ?? "";
        streamed[id] = (streamed[id] ?? "") + (getString(params, "delta") ?? "");
      }
      if (notification.method === "item/completed" && getString(params.item, "type") === "agentMessage") {
        const id = getString(params.item, "id") ?? "";
        items.set(id, { id, phase: getString(params.item, "phase") ?? "", text: getString(params.item, "text") ?? "" });
      }
      if (notification.method === "turn/completed") {
        clearTimeout(timer);
        client.off("notification", listener);
        finish({ items: [...items.values()], streamed, status: getString(getRecord(params, "turn"), "status") });
      }
    };
    client.on("notification", listener);
  });
}

async function startTurn(client: AgentClient, thread: string, text: string): Promise<string> {
  const response = await runCauseEffect(
    client.request(
      "turn/start",
      { threadId: thread, input: [{ type: "text", text, text_elements: [] }] },
      (value) => value,
    ),
  );
  const id = getString(getRecord(response, "turn"), "id");
  if (!id) throw new Error("turn/start answers no turn id.");
  return id;
}

async function runCase(client: AgentClient, thread: string, text: string): Promise<Shown> {
  const shown = watchTurn(client, thread);
  await startTurn(client, thread, text);
  const result = await shown;
  report.cases[text] = result;
  return result;
}

async function runSteerCase(client: AgentClient, thread: string): Promise<Shown> {
  const shown = watchTurn(client, thread);
  const turnId = await startTurn(client, thread, "steer");
  const deadline = Date.now() + 10_000;
  while (!(await readJsonl<{ event: string; text?: string }>(log)).some((entry) => entry.text === "steer")) {
    if (Date.now() > deadline) throw new Error("The fake agent did not get the steer prompt.");
    await new Promise((settle) => setTimeout(settle, 25));
  }
  await runCauseEffect(
    client.request(
      "turn/steer",
      {
        threadId: thread,
        expectedTurnId: turnId,
        clientUserMessageId: "delivery-steer",
        input: [{ type: "text", text: "also this", text_elements: [] }],
      },
      (value) => value,
    ),
  );
  const result = await shown;
  report.cases.steer = result;
  return result;
}

const isNote = (text: string) => sourceTextValues(text, "status.provider.modelAttemptRetried") !== null;
const allText = (shown: Shown) => shown.items.map((item) => item.text).join("\n");

try {
  await installFakeAgent(executable, "antigravity-silent-retry", { FAKE_LOG: log });
  const client = requireProviderDriver("antigravity").createClient(
    { executable, version: "1.5.4", source: "managed" },
    10_000,
    NO_PROVIDER_CREDENTIALS,
  );
  clients.push(client);
  client.start();
  const cwd = join(root, "workspace");
  await mkdir(cwd, { recursive: true });

  const retry = await runCase(client, await startThread(client, { cwd }), "retry");
  assert.equal(retry.status, "completed");
  assert.ok(!allText(retry).includes("PARTIAL"), "the cut-off attempt is still shown after the retry");
  const cut = retry.items.find((item) => isNote(item.text));
  assert.ok(cut, "the retry note is not shown in place of the cut-off attempt");
  assert.equal(cut.phase, "commentary");
  assert.ok(retry.streamed[cut.id]?.includes("PARTIAL"), "the cut-off attempt did not stream into the noted item");
  const answer = retry.items.find((item) => item.phase === "final_answer");
  assert.equal(answer?.text, "FULL retried reply part one. FULL end.");
  assert.equal(retry.streamed[answer.id], "FULL retried reply part one. FULL end.");

  const split = await runCase(client, await startThread(client, { cwd }), "split");
  assert.ok(!allText(split).includes("PARTIAL"), "a retry that starts with a blank chunk kept the cut-off attempt");
  assert.ok(
    split.items.some((item) => isNote(item.text)),
    "a retry that starts with a blank chunk shows no note",
  );
  assert.equal(split.items.find((item) => item.phase === "final_answer")?.text, "FULL split reply.");

  const resume = await runCase(client, await startThread(client, { cwd }), "resume");
  assert.ok(allText(resume).includes("First half of the answer."), "text before a resumed stream was removed");
  assert.ok(allText(resume).includes("Second half of the answer."));
  assert.ok(!resume.items.some((item) => isNote(item.text)), "a resumed stream was shown as a retried attempt");

  const tool = await runCase(client, await startThread(client, { cwd }), "tool");
  assert.equal(tool.status, "completed");
  assert.ok(allText(tool).includes("Let me check the files."), "text before a tool call was removed");
  assert.ok(allText(tool).includes("The files are fine."));
  assert.ok(!tool.items.some((item) => isNote(item.text)), "a tool step was shown as a retried attempt");

  const legacy = await runCase(client, await startThread(client, { cwd }), "legacy");
  assert.equal(allText(legacy), "Old CLI part one. Old CLI part two.");

  const steered = await runSteerCase(client, await startThread(client, { cwd }));
  assert.ok(allText(steered).includes("Working on the first request."), "text before a steer was removed");
  assert.ok(!steered.items.some((item) => isNote(item.text)), "a steered reply was shown as a retried attempt");

  report.passed = true;
} catch (error) {
  report.failure = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await stopClients(clients);
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}

process.stdout.write(`${JSON.stringify({ passed: report.passed, failure: report.failure ?? null })}\n`);
