import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { defaultProviderModel } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n";
import { teeLogLines } from "@openbot/logging";
import { ClaudeAgentClient } from "../src/backend/claude-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { getRecord, getString } from "../src/backend/protocol";

const OUT = resolve(import.meta.dirname, "../.openbot-build/claude-routine-no-sandbox-e2e");
const SANDBOX_ERROR =
  "Sandbox required but unavailable: feature gate off. Set sandbox.failIfUnavailable=false to run without it.";
const SANDBOX_LOG = "Claude cannot start its sandbox for a Workspace only thread.";
const OTHER_ERROR = "panic: Segmentation fault at address 0x40";
const MODEL = defaultProviderModel("claude");
const VERSION = "2.1.327";

const standInClaude = (stderr: string) => `#!${process.execPath}
if (process.argv.includes("--version")) {
  process.stdout.write(${JSON.stringify(`${VERSION} (Claude Code)\n`)});
  process.exit(0);
}
process.stderr.write(${JSON.stringify(`${stderr}\n`)}, () => process.exit(1));
`;

const root = await mkdtemp(join(tmpdir(), "openbot-claude-routine-no-sandbox-"));
const workspace = join(root, "workspace");
await mkdir(workspace, { recursive: true });
const sandboxClaude = join(root, "claude-no-sandbox");
const otherClaude = join(root, "claude-other-failure");
await writeFile(sandboxClaude, standInClaude(SANDBOX_ERROR), { mode: 0o755 });
await writeFile(otherClaude, standInClaude(OTHER_ERROR), { mode: 0o755 });

const failedThreads = new Set<string>();
const sandboxFailures = new Map<string, () => void>();
const sandboxFailed = (threadId: string) =>
  new Promise<void>((done) => {
    if (failedThreads.has(threadId)) done();
    else sandboxFailures.set(threadId, done);
  });
const stopTee = teeLogLines(["claude-query"], (line) => {
  if (!line.includes(SANDBOX_LOG)) return;
  const threadId = /"threadId":"([^"]+)"/.exec(line)?.[1];
  if (!threadId) return;
  failedThreads.add(threadId);
  sandboxFailures.get(threadId)?.();
});
const nextTurnOfEventLoop = () => new Promise((done) => setImmediate(done));

const startThread = (client: ClaudeAgentClient, persistSession: boolean) =>
  runCauseEffect(
    client.request(
      "thread/start",
      { cwd: workspace, model: MODEL, workspaceOnly: true, persistSession, ephemeral: false },
      (value) => {
        const id = getString(getRecord(value, "thread"), "id");
        if (!id) throw new Error("thread/start returned no thread id.");
        return id;
      },
    ),
  );

const startTurn = (client: ClaudeAgentClient, threadId: string) =>
  runCauseEffect(
    client.request("turn/start", { threadId, input: [{ type: "text", text: "Run the routine." }] }, (value) => value),
  );

const errorText = async (run: () => Promise<unknown>): Promise<string | null> => {
  try {
    await run();
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
};

const startFailedSession = async (client: ClaudeAgentClient, persistSession: boolean) => {
  const threadId = await startThread(client, persistSession);
  await sandboxFailed(threadId);
  await nextTurnOfEventLoop();
  return threadId;
};

const sandboxClient = new ClaudeAgentClient({ executable: sandboxClaude, version: VERSION });
sandboxClient.start();
const routineThread = await startFailedSession(sandboxClient, false);
const routineError = await errorText(() => startTurn(sandboxClient, routineThread));
const routineClientRunning = sandboxClient.running;
const chatThread = await startFailedSession(sandboxClient, true);
const chatError = await errorText(() => startTurn(sandboxClient, chatThread));
await runCauseEffect(sandboxClient.releaseThread(routineThread));
const releasedError = await errorText(() => startTurn(sandboxClient, routineThread));
await runCauseEffect(sandboxClient.stop());

const otherClient = new ClaudeAgentClient({ executable: otherClaude, version: VERSION });
const otherExit = new Promise<string>((done) => otherClient.once("exit", (error) => done(error.message)));
otherClient.start();
await startThread(otherClient, false);
const otherExitMessage = await otherExit;
const otherClientRunning = otherClient.running;
await runCauseEffect(otherClient.stop());

stopTee();
await rm(root, { recursive: true, force: true });

const checks = {
  routineTurnShowsNoSandboxText: routineError === sourceText("error.agent.claudeNoSandbox"),
  routineClientKeepsRunning: routineClientRunning,
  keptChatSessionOpensAgain: chatError === null,
  releasedRoutineSessionIsForgotten: releasedError === `Unknown Claude thread: ${routineThread}`,
  otherStartupFailureStopsClient: !otherClientRunning && otherExitMessage.length > 0,
};
const report = { routineError, chatError, releasedError, otherExitMessage, checks };
await mkdir(OUT, { recursive: true });
await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
const failed = Object.entries(checks).filter(([, passed]) => !passed);
if (failed.length) {
  process.stderr.write(`Failed checks: ${failed.map(([name]) => name).join(", ")}\n`);
  process.exit(1);
}
process.exit(0);
