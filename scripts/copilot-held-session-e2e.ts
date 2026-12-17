import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AcpAgentClient } from "../src/backend/acp-client";
import { customAgentFlavor } from "../src/backend/acp-flavor";
import type { AgentClient } from "../src/backend/agent-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { installFakeAgent, readJsonl, runTurn, startThread, stopClients, type TurnResult } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/copilot-held-session-e2e");
const STALL_MS = 1_500;

interface LogEntry {
  event: string;
  sessionId: string;
  pid: number;
  text?: string;
}

interface Scenario {
  turns: Record<string, Pick<TurnResult, "status" | "reply" | "error">>;
  refusedLoads: number;
  promptPids: Record<string, number[]>;
  stoppedPids: number[];
}

const root = await mkdtemp(join(tmpdir(), "openbot-copilot-held-session-e2e-"));
const workspace = join(root, "workspace");
const clients: AgentClient[] = [];
const report: { passed: boolean; failure?: string; scenarios: Record<string, Scenario> } = {
  passed: false,
  scenarios: {},
};

async function openCopilot(name: string, env: Readonly<Record<string, string>> = {}) {
  const executable = join(root, name, "bin", "copilot");
  const log = join(root, `${name}.jsonl`);
  const state = join(root, name, "state");
  await mkdir(state, { recursive: true });
  await installFakeAgent(executable, "copilot-held-session", { FAKE_LOG: log, FAKE_STATE: state, ...env });
  const client = new AcpAgentClient({ executable, version: "", source: "system" }, 20_000, {
    provider: "acp",
    flavor: customAgentFlavor(executable),
    label: "Copilot",
    allowNoModels: true,
    argv: ["--acp"],
    env: {},
    signInMessage: "Sign in to the fake agent.",
    turnStallMs: STALL_MS,
  });
  clients.push(client);
  client.start();
  return { client, log };
}

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function waitForExit(pids: readonly number[]): Promise<void> {
  const deadline = Date.now() + 10_000;
  while (pids.some(alive)) {
    if (Date.now() > deadline) throw new Error(`Copilot processes still run: ${pids.filter(alive).join(", ")}`);
    await new Promise((settle) => setTimeout(settle, 25));
  }
}

async function scenario(log: string, turns: Scenario["turns"], stoppedPids: readonly number[] = []): Promise<Scenario> {
  const entries = await readJsonl<LogEntry>(log);
  const promptPids: Record<string, number[]> = {};
  for (const entry of entries.filter((item) => item.event === "prompt")) {
    const pids = promptPids[entry.sessionId] ?? [];
    if (!pids.includes(entry.pid)) pids.push(entry.pid);
    promptPids[entry.sessionId] = pids;
  }
  return {
    turns,
    refusedLoads: entries.filter((entry) => entry.event === "session/load" && entry.text === "refused").length,
    promptPids,
    stoppedPids: [...stoppedPids],
  };
}

const shown = ({ status, reply, error }: TurnResult) => ({ status, reply, error });

async function promptPid(log: string, sessionId: string): Promise<number> {
  const entries = await readJsonl<LogEntry>(log);
  const entry = entries.findLast((item) => item.event === "prompt" && item.sessionId === sessionId);
  if (!entry) throw new Error(`No prompt reached the fake agent for ${sessionId}.`);
  return entry.pid;
}

try {
  await mkdir(workspace);

  const stalled = await openCopilot("stalled-turn", { FAKE_CLOSE_MODE: "keep-while-prompt" });
  const chat = await startThread(stalled.client, { cwd: workspace });
  const otherChat = await startThread(stalled.client, { cwd: workspace });
  const otherFirst = await runTurn(stalled.client, otherChat, { timeoutMs: 10_000 });
  const hang = await runTurn(stalled.client, chat, { text: "hang", timeoutMs: STALL_MS * 10 });
  const hungPid = await promptPid(stalled.log, chat);
  const afterStall = await runTurn(stalled.client, chat, { timeoutMs: 10_000 }).catch(
    (error: unknown): TurnResult => ({ status: "threw", reply: "", error: String(error) }),
  );
  report.scenarios.stalledTurn = await scenario(stalled.log, { hang: shown(hang), afterStall: shown(afterStall) });
  assert.equal(afterStall.status, "completed", "The next message after a stalled turn works.");
  await waitForExit([hungPid]);
  const otherAfter = await runTurn(stalled.client, otherChat, { timeoutMs: 10_000 });
  const stalledReport = await scenario(
    stalled.log,
    {
      otherFirst: shown(otherFirst),
      hang: shown(hang),
      afterStall: shown(afterStall),
      otherAfter: shown(otherAfter),
    },
    [hungPid],
  );
  report.scenarios.stalledTurn = stalledReport;
  assert.equal(hang.status, "failed", "A silent Copilot turn fails at the stall limit.");
  assert.equal(afterStall.reply, "ok", "Copilot answers in the same chat after the stall.");
  assert.equal(stalledReport.refusedLoads, 0, "Copilot never refuses to open the chat again.");
  assert.equal(stalledReport.promptPids[chat]?.length, 2, "The chat opens again in a new Copilot process.");
  assert.equal(otherAfter.status, "completed", "Another Copilot chat keeps working.");
  assert.equal(otherAfter.reply, "ok", "The other chat answers in its own session.");

  const idle = await openCopilot("failed-idle-close", { FAKE_CLOSE_MODE: "fail" });
  const idleChat = await startThread(idle.client, { cwd: workspace });
  const beforeRelease = await runTurn(idle.client, idleChat, { timeoutMs: 10_000 });
  const releasedPid = await promptPid(idle.log, idleChat);
  await runCauseEffect(idle.client.releaseIdleThreads());
  const afterRelease = await runTurn(idle.client, idleChat, { timeoutMs: 10_000 }).catch(
    (error: unknown): TurnResult => ({ status: "threw", reply: "", error: String(error) }),
  );
  report.scenarios.failedIdleClose = await scenario(idle.log, { afterRelease: shown(afterRelease) });
  assert.equal(afterRelease.status, "completed", "A message after an idle release with a failed close works.");
  const againPid = await promptPid(idle.log, idleChat);
  const [, quickReopen] = await Promise.all([
    runCauseEffect(idle.client.releaseIdleThreads()),
    runTurn(idle.client, idleChat, { timeoutMs: 10_000 }),
  ]);
  const afterQuick = await runTurn(idle.client, idleChat, { timeoutMs: 10_000 });
  await runCauseEffect(idle.client.releaseIdleThreads());
  await waitForExit([releasedPid, againPid]);
  const idleReport = await scenario(
    idle.log,
    {
      beforeRelease: shown(beforeRelease),
      afterRelease: shown(afterRelease),
      quickReopen: shown(quickReopen),
      afterQuick: shown(afterQuick),
    },
    [releasedPid, againPid],
  );
  report.scenarios.failedIdleClose = idleReport;
  assert.equal(afterRelease.reply, "ok", "Copilot answers in the same chat after the idle release.");
  assert.equal(quickReopen.status, "completed", "A message sent while the idle release runs works.");
  assert.equal(afterQuick.status, "completed", "The chat keeps working after a quick reopen.");
  assert.equal(idleReport.refusedLoads, 0, "Copilot never refuses to open the chat again.");
  assert.ok((idleReport.promptPids[idleChat]?.length ?? 0) >= 2, "The released chat opens in a new process.");

  report.passed = true;
} catch (error) {
  report.failure = error instanceof Error ? error.message : String(error);
  throw error;
} finally {
  await stopClients(clients);
  await rm(root, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
