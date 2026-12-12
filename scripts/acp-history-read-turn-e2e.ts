import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { AcpAgentClient } from "../src/backend/acp-client";
import { HERMES_ACP_FLAVOR } from "../src/backend/acp-flavor";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { installFakeAgent, readJsonl, runTurn, startThread, stopClients, type TurnResult } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/acp-history-read-turn-e2e");
const STALL_MS = 1_000;
const SLOW_SAVE_MS = 3_000;
const SLOW_OPEN_STEP_MS = 700;
const SESSION_PROCESS_VERSION = "0.22.0";
const READ_START_LIMIT_MS = 10_000;
const LOG_POLL_MS = 20;
const LIVE_ANSWER = "LIVE ANSWER";

interface AgentLogEntry {
  method: string;
  at: number;
}

interface ScenarioReport {
  turn: TurnResult | null;
  turnError: string | null;
  promptSentAt: number | null;
  loadAnsweredAt: number | null;
  historyReadEndedAt: number;
  historyItems: string[];
  agentLog: AgentLogEntry[];
  retry?: TurnResult;
}

const root = await mkdtemp(join(tmpdir(), "openbot-acp-history-read-turn-e2e-"));
const workspace = join(root, "workspace");
await mkdir(workspace, { recursive: true });
const clients: AcpAgentClient[] = [];

const client = (executable: string) => {
  const made = new AcpAgentClient({ executable, version: "0.23.5", source: "managed" }, 20_000, {
    provider: "hermes",
    flavor: HERMES_ACP_FLAVOR,
    argv: ["acp"],
    env: {},
    label: "Hermes",
    signInMessage: "Sign in to the fake Hermes.",
    turnStallMs: STALL_MS,
  });
  clients.push(made);
  made.start();
  return made;
};

async function historyReadStarted(log: string): Promise<void> {
  const until = Date.now() + READ_START_LIMIT_MS;
  for (;;) {
    const entries = await readJsonl<AgentLogEntry>(log);
    if (entries.filter((entry) => entry.method === "session/close").length >= 2) return;
    if (Date.now() > until) throw new Error("The history read did not start.");
    await new Promise((done) => setTimeout(done, LOG_POLL_MS));
  }
}

async function scenario(
  name: string,
  env: Readonly<Record<string, string>>,
  saveDelayMs: number,
  retry: boolean,
): Promise<ScenarioReport> {
  const executable = join(root, name, "hermes");
  const log = join(root, name, "agent.jsonl");
  await installFakeAgent(executable, "acp-history-read", { ...env, FAKE_LOG: log });
  const first = client(executable);
  const threadId = await startThread(first, { cwd: workspace });
  await stopClients([first]);
  const agent = client(executable);
  const historyItems: string[] = [];
  const reading = runCauseEffect(
    agent.readHistory({ threadId, cwd: workspace, items: "full" }, (fragment) =>
      Effect.promise(async () => {
        for (const item of fragment.items) historyItems.push(`${item.type}: ${"text" in item ? item.text : ""}`);
        await new Promise((done) => setTimeout(done, saveDelayMs));
        return true;
      }),
    ),
  ).then(() => Date.now());
  await historyReadStarted(log);
  let turn: TurnResult | null = null;
  let turnError: string | null = null;
  try {
    turn = await runTurn(agent, threadId, { text: "status?", timeoutMs: 20_000 });
  } catch (error) {
    turnError = error instanceof Error ? error.message : String(error);
  }
  const historyReadEndedAt = await reading;
  const entries = await readJsonl<AgentLogEntry>(log);
  const lastLoad = entries.findLastIndex((entry) => entry.method === "session/load");
  const after = entries.slice(lastLoad);
  const report: ScenarioReport = {
    turn,
    turnError,
    promptSentAt: after.find((entry) => entry.method === "session/prompt")?.at ?? null,
    loadAnsweredAt: after.find((entry) => entry.method === "session/load answered")?.at ?? null,
    historyReadEndedAt,
    historyItems,
    agentLog: entries,
  };
  if (retry) report.retry = await runTurn(agent, threadId, { text: "status again?", timeoutMs: 20_000 });
  await stopClients([agent]);
  return report;
}

const report: { passed: boolean; slowSave?: ScenarioReport; slowOpen?: ScenarioReport } = { passed: false };
try {
  report.slowSave = await scenario("slow-save", {}, SLOW_SAVE_MS, false);
  const slowSave = report.slowSave;
  assert.equal(slowSave.turnError, null, "A slow history save does not fail the message.");
  assert.equal(slowSave.turn?.status, "completed", "The turn completes.");
  assert.equal(slowSave.turn?.reply, LIVE_ANSWER, "The live answer goes to the turn, not to the history read.");
  assert.ok(
    slowSave.promptSentAt !== null && slowSave.loadAnsweredAt !== null,
    "The prompt and the load answer are logged.",
  );
  assert.ok(slowSave.promptSentAt >= slowSave.loadAnsweredAt, "The prompt goes out only after session/load answers.");
  assert.ok(slowSave.promptSentAt < slowSave.historyReadEndedAt, "The prompt does not wait for the history save.");
  assert.ok(
    slowSave.historyItems.every((item) => !item.includes(LIVE_ANSWER)),
    "The history read does not take the live answer.",
  );

  report.slowOpen = await scenario(
    "slow-open",
    {
      AGENT_VERSION: SESSION_PROCESS_VERSION,
      INIT_DELAY_MS: String(SLOW_OPEN_STEP_MS),
      LOAD_DELAY_MS: String(SLOW_OPEN_STEP_MS),
    },
    0,
    true,
  );
  const slowOpen = report.slowOpen;
  assert.equal(slowOpen.turn, null, "A message does not start while the history read still loads the session.");
  assert.ok(
    slowOpen.turnError?.includes(sourceText("error.provider.acpSessionOpenTimedOut", { provider: "Hermes" })),
    `The message fails with the plain "send again" text, not: ${slowOpen.turnError}`,
  );
  assert.equal(slowOpen.promptSentAt, null, "No prompt is sent while session/load runs.");
  assert.equal(slowOpen.retry?.status, "completed", "A message sent again after the load completes.");
  assert.equal(slowOpen.retry?.reply, LIVE_ANSWER, "The message sent again gets its answer.");
  report.passed = true;
} finally {
  await stopClients(clients);
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}
process.stdout.write(`ACP history read and turn E2E passed. Report: ${join(OUT, "report.json")}\n`);
process.exit(0);
