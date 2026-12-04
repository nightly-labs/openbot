import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { agentProviderName } from "@openbot/contracts/agent-providers";
import { sourceText } from "@openbot/i18n/source";
import type { AgentClient } from "../src/backend/agent-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { getRecord, getString } from "../src/backend/protocol";
import { requireProviderDriver } from "../src/backend/provider-drivers";
import { installFakeAgent, readJsonl, runTurn, stopClients, type TurnResult } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/pi-bridge-failure-e2e");
const PROVIDER = "deepseek";
const TOOLS_MISSING = sourceText("error.provider.acpToolsNotLoaded", { provider: agentProviderName(PROVIDER) });
const OPENBOT_TOOLS = [
  {
    type: "namespace",
    name: "openbot",
    description: "OpenBot tools.",
    tools: [
      { type: "function", name: "send_message", description: "Send a message.", inputSchema: { type: "object" } },
    ],
  },
];

interface LogEntry {
  event: "start" | "switch_session" | "prompt" | "notice" | "exit";
  pid: number;
  sessionFile?: string;
  servers?: number;
}

interface CaseReport {
  thread: string;
  turns: TurnResult[];
  errors: string[];
  processes: number[];
  promptedBy: number[];
}

const root = await mkdtemp(join(tmpdir(), "openbot-pi-bridge-failure-"));
const report: { passed: boolean; cases: Record<string, CaseReport>; failure?: string } = { passed: false, cases: {} };
const clients: AgentClient[] = [];

async function waitFor(what: string, ready: () => Promise<boolean>): Promise<void> {
  const deadline = Date.now() + 10_000;
  while (!(await ready())) {
    if (Date.now() > deadline) throw new Error(`Timed out: ${what}.`);
    await new Promise((settle) => setTimeout(settle, 25));
  }
}

async function runCase(mode: "start" | "prompt"): Promise<CaseReport> {
  const log = join(root, `${mode}.jsonl`);
  const executable = join(root, mode, "bin", "pi");
  await installFakeAgent(executable, "pi-bridge-failure", {
    FAKE_LOG: log,
    FAKE_DIR: join(root, mode),
    FAKE_NOTICE: mode,
    FAKE_FAIL_MARKER: join(root, `${mode}.failed`),
  });
  const client = requireProviderDriver(PROVIDER).createClient(
    { executable, version: "1.4.0", source: "managed" },
    10_000,
    { apiKey: () => null, customProviders: () => [], mcpServers: () => [] },
  );
  clients.push(client);
  const errors: string[] = [];
  client.on("notification", (notification) => {
    if (notification.method !== "error") return;
    errors.push(getString(getRecord(notification.params, "error"), "message") ?? "");
  });
  client.start();
  const started = await runCauseEffect(
    client.request("thread/start", { cwd: root, dynamicTools: OPENBOT_TOOLS }, (value) => value),
  );
  const thread = getString(getRecord(started, "thread"), "id");
  assert.ok(thread, "thread/start answers a thread id.");
  const entries = () => readJsonl<LogEntry>(log);
  const pids = async (event: LogEntry["event"]) =>
    (await entries()).filter((entry) => entry.event === event).map((entry) => entry.pid);
  if (mode === "start") await waitFor("the bridge failure notice", async () => (await pids("notice")).length === 1);
  const turns: TurnResult[] = [await runTurn(client, thread, { timeoutMs: 20_000 })];
  if (mode === "prompt") {
    assert.equal(turns[0]?.status, "failed", "The turn that ran without OpenBot's tools fails.");
    assert.deepEqual(errors, [TOOLS_MISSING], "The failed turn says in plain words what happened.");
    const [first] = await pids("start");
    await waitFor(
      "the toolless Pi process to exit",
      async () => first !== undefined && (await pids("exit")).includes(first),
    );
    turns.push(await runTurn(client, thread, { timeoutMs: 20_000 }));
  }
  const last = turns.at(-1);
  assert.equal(last?.status, "completed", "The next message runs in a new Pi process.");
  assert.equal(last?.error, null);
  if (mode === "start") assert.deepEqual(errors, [], "A notice before the first message shows no error.");
  const notices = (await entries()).filter((entry) => entry.event === "notice");
  assert.deepEqual(
    notices.map((entry) => entry.servers),
    [1],
    "Pi reported one time that OpenBot's tool server failed.",
  );
  const processes = await pids("start");
  const prompts = (await entries()).filter((entry) => entry.event === "prompt");
  const finalPrompt = prompts.at(-1);
  assert.equal(processes.length, 2, "Pi opens again one time.");
  assert.equal(finalPrompt?.pid, processes[1], "The working message goes to the new Pi process.");
  assert.equal(finalPrompt?.sessionFile, thread, "The new Pi process resumes the same chat.");
  if (mode === "start") assert.equal(prompts.length, 1, "No message goes to the Pi process without tools.");
  return { thread, turns, errors, processes, promptedBy: prompts.map((entry) => entry.pid) };
}

try {
  report.cases.noticeBeforeFirstMessage = await runCase("start");
  report.cases.noticeDuringMessage = await runCase("prompt");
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
