import { type ChildProcess, spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type ConversationMessage, isNoAnswerNotice } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";

const OUT = resolve(import.meta.dirname, "../.openbot-build/computer-use-restart-notice-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-cu-restart-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const logPath = join(root, "protocol.jsonl");
const releaseDir = join(root, "release");
const fakeCodex = join(root, "codex");
const fakeDriver = join(root, "cua-driver");
const driverRoot = await mkdtemp("/tmp/openbot-cua-");

process.env.HOME = home;
process.env.CODEX_HOME = join(home, ".codex");
process.env.OPENBOT_CODEX_PATH = fakeCodex;
process.env.OPENBOT_FAKE_CODEX_LOG = logPath;
process.env.OPENBOT_FAKE_CODEX_RELEASE = releaseDir;
mkdirSync(home, { recursive: true });
mkdirSync(releaseDir, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { CuaDriverRuntime } = await import("../src/main/cua-driver-runtime");
const { noteComputerUseRestarts } = await import("../src/main/computer-use-restart-notice");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

const FAKE_CODEX = `#!/usr/bin/env node
const fs = require("node:fs");
const path = require("node:path");
if (process.argv.includes("--version")) {
  process.stdout.write("codex-cli 0.172.0\\n");
  process.exit(0);
}
const log = (entry) => fs.appendFileSync(process.env.OPENBOT_FAKE_CODEX_LOG, JSON.stringify({ pid: process.pid, ...entry }) + "\\n");
const config = { config: { mcp_servers: {} }, layers: [{ name: { type: "user", file: "/fake/.codex/config.toml", profile: null }, version: "1", config: { mcp_servers: {} } }] };
let buffer = "";
let turns = 0;
let threads = 0;
process.stdout.on("error", (error) => {
  if (error.code === "EPIPE") process.exit(0);
  throw error;
});
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const finish = (threadId, turnId) => {
  const item = { type: "agentMessage", id: "message-" + turnId, text: "Done.", phase: "final_answer" };
  write({ method: "item/completed", params: { threadId, turnId, item } });
  write({ method: "turn/completed", params: { threadId, turn: { id: turnId, status: "completed" } } });
};
const holdUntilReleased = (threadId, turnId, marker) => {
  const timer = setInterval(() => {
    if (!fs.existsSync(path.join(process.env.OPENBOT_FAKE_CODEX_RELEASE, marker))) return;
    clearInterval(timer);
    finish(threadId, turnId);
  }, 25);
};
const answer = (message) => {
  const params = message.params || {};
  switch (message.method) {
    case "initialize": return write({ id: message.id, result: {} });
    case "account/read": return write({ id: message.id, result: { account: { type: "chatgpt", email: "codex@example.com" } } });
    case "account/rateLimits/read": return write({ id: message.id, result: { rateLimits: { limitId: "codex", primary: null, secondary: null }, rateLimitsByLimitId: null } });
    case "model/list": return write({ id: message.id, result: { data: [{ model: "gpt-5.5", displayName: "GPT-5.5" }] } });
    case "plugin/list": return write({ id: message.id, result: { marketplaces: [] } });
    case "config/read": return write({ id: message.id, result: config });
    case "config/batchWrite": return write({ id: message.id, result: {} });
    case "thread/start": return write({ id: message.id, result: { thread: { id: "thread-" + process.pid + "-" + (++threads), turns: [] } } });
    case "thread/resume": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "thread/unsubscribe": return write({ id: message.id, result: { status: "Unsubscribed" } });
    case "thread/turns/list":
    case "thread/items/list": return write({ id: message.id, result: { data: [], nextCursor: null } });
    case "thread/read": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "turn/start": {
      const turnId = "turn-" + process.pid + "-" + (++turns);
      const text = JSON.stringify(params.input || []);
      const marker = (text.match(/HOLD_[A-Z]+/g) || []).pop() || null;
      log({ turn: turnId, marker });
      write({ id: message.id, result: { turn: { id: turnId, status: "inProgress", items: [] } } });
      write({ method: "turn/started", params: { threadId: params.threadId, turn: { id: turnId } } });
      if (text.includes("USE_APP")) {
        const item = { type: "mcpToolCall", id: "computer-use-" + turnId, server: "computer_use", tool: "list_windows", status: "inProgress", arguments: {} };
        write({ method: "item/started", params: { threadId: params.threadId, turnId, item } });
      }
      if (marker) holdUntilReleased(params.threadId, turnId, marker);
      else setTimeout(() => finish(params.threadId, turnId), 50);
      return;
    }
    case "turn/interrupt": return write({ id: message.id, result: {} });
    default:
      return write({ id: message.id, error: { code: -32601, message: "Method not found: " + message.method } });
  }
};
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  let newline = buffer.indexOf("\\n");
  while (newline >= 0) {
    const line = buffer.slice(0, newline);
    buffer = buffer.slice(newline + 1);
    if (line) {
      const message = JSON.parse(line);
      if (message.method && message.id !== undefined) answer(message);
    }
    newline = buffer.indexOf("\\n");
  }
});
`;

const FAKE_DRIVER = `#!/usr/bin/env node
const net = require("node:net");
const socket = process.argv[process.argv.indexOf("--socket") + 1];
net.createServer((connection) => connection.on("data", () => {})).listen(socket);
process.stdin.resume();
`;

interface DriverRun {
  noticesWhileStopped: number;
  noticesAfterReady: number;
  noticeText: string | null;
  driverStatus: string;
}

interface Report {
  passed: boolean;
  expectedText: string;
  usedComputerUse?: DriverRun & { tracked: boolean };
  noComputerUse?: DriverRun & { tracked: boolean };
  idleAgent?: DriverRun;
  noticesAfterSecondRestart?: number;
  noticesAfterNextTurn?: number;
  failedPermissionRead?: { status: string; driverRunning: boolean; noticesAfterReady: number };
  turnEndedBeforeReady?: { noticesAfterReady: number; driverStatus: string };
  error?: string;
}

const expectedText = sourceText("status.computerUse.restartedSendMessage");
const report: Report = { passed: false, expectedText };

const unused = () => Effect.die(new Error("Not used by this check."));
const browser: AgentBrowserHost = {
  listTabs: () => [],
  toolCanUseTab: () => false,
  beginTakeover: unused,
  endTakeover: () => {},
  userControlTabFor: () => null,
  awaitUserControlRelease: unused,
  resolveUploadTarget: unused,
  handleDynamicTool: unused,
  onChanged: () => () => {},
  onControlChanged: () => () => {},
  onDocumentChanged: () => () => {},
  clearControls: () => {},
  endControl: () => {},
  close: () => Effect.void,
  clearAgentSession: () => Effect.void,
  shareTab: () => undefined,
  unshareThread: () => undefined,
  agentTab: () => null,
};

interface ProtocolLine {
  pid: number;
  turn?: string;
  marker?: string | null;
}

function protocol(): ProtocolLine[] {
  try {
    return readFileSync(logPath, "utf8")
      .split("\n")
      .filter(Boolean)
      .map((line): ProtocolLine => JSON.parse(line));
  } catch {
    return [];
  }
}

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 30_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

await writeFile(fakeCodex, FAKE_CODEX, { mode: 0o755 });
await writeFile(fakeDriver, FAKE_DRIVER, { mode: 0o755 });
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const agents = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: "codex",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "codex"),
});

const daemon: { child: ChildProcess | null } = { child: null };
const permissions = { fail: false };
const quit = { started: false };
const driver = new CuaDriverRuntime({
  executable: fakeDriver,
  endpoint: { kind: "unix-socket", directory: join(driverRoot, "driver") },
  supported: true,
  hostBundleId: "run.openbot.e2e",
  platform: "darwin",
  spawnProcess: (command, args, options) => {
    daemon.child = spawn(command, args, options);
    return daemon.child;
  },
  readPermissions: async () => {
    if (permissions.fail) throw new Error("The permission read timed out.");
    return [
      { id: "screen-recording", granted: true },
      { id: "accessibility", granted: true },
    ];
  },
  quitting: () => quit.started,
});
driver.onMcpServerChanged(() => {
  void runCauseEffect(agents.notifyComputerUseChanged()).catch(() => {});
});
noteComputerUseRestarts(driver, agents);

async function notices(agentId: string): Promise<ConversationMessage[]> {
  const snapshot = await runCauseEffect(agents.readConversation(agentId));
  return snapshot.messages.filter((message) => isNoAnswerNotice(message) && message.text === expectedText);
}

const idle = (agentId: string) =>
  !agents.listQueue(agentId).deliveries.some((delivery) => ["queued", "starting", "running"].includes(delivery.status));

async function restartDriver(
  agentIds: readonly string[],
): Promise<Omit<DriverRun, "noticeText"> & { texts: string[] }> {
  let stopped = false;
  const unsubscribe = driver.onStateChanged((state) => {
    if (state.status === "error") stopped = true;
  });
  daemon.child?.kill("SIGTERM");
  await waitFor("the runtime to see the driver stop", () => stopped);
  unsubscribe();
  let noticesWhileStopped = 0;
  for (const agentId of agentIds) noticesWhileStopped += (await notices(agentId)).length;
  await waitFor("the driver to be ready again", () => driver.mcpServerForProviders(), 90_000);
  await new Promise((done) => setTimeout(done, 250));
  const texts: string[] = [];
  for (const agentId of agentIds) texts.push(...(await notices(agentId)).map((message) => message.text));
  return { noticesWhileStopped, noticesAfterReady: texts.length, texts, driverStatus: driver.lastState.status };
}

async function createAgent(name: string, initialMessage: string) {
  return runCauseEffect(
    agents.createAgent({
      name,
      description: "Checks the Computer Use restart notice.",
      avatarSeed: name.toLowerCase().replaceAll(" ", "-"),
      avatarHue: null,
      initialMessage,
    }),
  );
}

const tracked = (agentId: string) => agents.computerUseThreads().some((thread) => thread.agentId === agentId);
const turnStarted = (marker: string) => protocol().some((line) => line.marker === marker);

try {
  await runCauseEffect(agents.initialize());
  await runCauseEffect(driver.warmUp());
  if (!driver.mcpServerForProviders())
    throw new Error(`The fake driver did not become ready: ${JSON.stringify(driver.lastState)}`);

  const user = await createAgent("Uses apps", "USE_APP HOLD_FIRST");
  await waitFor("the Computer Use step to start", () => tracked(user.id));
  const first = await restartDriver([user.id]);
  report.usedComputerUse = {
    tracked: true,
    noticesWhileStopped: first.noticesWhileStopped,
    noticesAfterReady: first.noticesAfterReady,
    noticeText: first.texts[0] ?? null,
    driverStatus: first.driverStatus,
  };
  report.noticesAfterSecondRestart = (await restartDriver([user.id])).noticesAfterReady;
  writeFileSync(join(releaseDir, "HOLD_FIRST"), "");
  await waitFor("the first turn to end", () => idle(user.id));

  await runCauseEffect(agents.sendMessage({ agentId: user.id, text: "Continue." }));
  await waitFor("the next turn to end", () => idle(user.id) && protocol().filter((line) => line.turn).length >= 2);
  report.noticesAfterNextTurn = (await notices(user.id)).length;

  const plain = await createAgent("Plain work", "HOLD_PLAIN");
  await waitFor("the plain turn to start", () => turnStarted("HOLD_PLAIN") && !idle(plain.id));
  const plainTracked = tracked(plain.id);
  const second = await restartDriver([plain.id]);
  report.noComputerUse = {
    tracked: plainTracked,
    noticesWhileStopped: second.noticesWhileStopped,
    noticesAfterReady: second.noticesAfterReady,
    noticeText: second.texts[0] ?? null,
    driverStatus: second.driverStatus,
  };
  writeFileSync(join(releaseDir, "HOLD_PLAIN"), "");
  await waitFor("the plain turn to end", () => idle(plain.id));

  const third = await restartDriver([user.id, plain.id]);
  report.idleAgent = {
    noticesWhileStopped: third.noticesWhileStopped,
    noticesAfterReady: third.noticesAfterReady,
    noticeText: null,
    driverStatus: third.driverStatus,
  };

  const permission = await createAgent("Permission read", "USE_APP HOLD_PERM");
  await waitFor("the permission-read turn to use Computer Use", () => tracked(permission.id));
  permissions.fail = true;
  await runCauseEffect(driver.state());
  const failedStatus = driver.lastState.status;
  const driverRunning = driver.running();
  permissions.fail = false;
  await runCauseEffect(driver.state());
  await waitFor("the driver to be ready after the permission read", () => driver.mcpServerForProviders());
  await new Promise((done) => setTimeout(done, 250));
  report.failedPermissionRead = {
    status: failedStatus,
    driverRunning,
    noticesAfterReady: (await notices(permission.id)).length,
  };
  writeFileSync(join(releaseDir, "HOLD_PERM"), "");
  await waitFor("the permission-read turn to end", () => idle(permission.id));

  const early = await createAgent("Ends early", "USE_APP HOLD_EARLY");
  await waitFor("the early turn to use Computer Use", () => tracked(early.id));
  let earlyStopped = false;
  const unsubscribe = driver.onStateChanged((state) => {
    if (state.status === "error") earlyStopped = true;
  });
  daemon.child?.kill("SIGTERM");
  await waitFor("the runtime to see the driver stop", () => earlyStopped);
  unsubscribe();
  writeFileSync(join(releaseDir, "HOLD_EARLY"), "");
  await waitFor("the early turn to end", () => idle(early.id) && !tracked(early.id));
  await waitFor("the driver to be ready after the early turn", () => driver.mcpServerForProviders(), 90_000);
  await new Promise((done) => setTimeout(done, 250));
  report.turnEndedBeforeReady = {
    noticesAfterReady: (await notices(early.id)).length,
    driverStatus: driver.lastState.status,
  };

  report.passed =
    report.usedComputerUse.noticesWhileStopped === 0 &&
    report.usedComputerUse.noticesAfterReady === 1 &&
    report.usedComputerUse.noticeText === expectedText &&
    report.usedComputerUse.driverStatus === "ready" &&
    report.noticesAfterSecondRestart === 1 &&
    report.noticesAfterNextTurn === 1 &&
    !report.noComputerUse.tracked &&
    report.noComputerUse.noticesAfterReady === 0 &&
    report.idleAgent.noticesAfterReady === 1 &&
    report.idleAgent.driverStatus === "ready" &&
    report.failedPermissionRead.status === "error" &&
    report.failedPermissionRead.driverRunning &&
    report.failedPermissionRead.noticesAfterReady === 0 &&
    report.turnEndedBeforeReady.noticesAfterReady === 0 &&
    report.turnEndedBeforeReady.driverStatus === "ready";
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  quit.started = true;
  for (const marker of ["HOLD_FIRST", "HOLD_PLAIN", "HOLD_PERM", "HOLD_EARLY"])
    if (!existsSync(join(releaseDir, marker))) writeFileSync(join(releaseDir, marker), "");
  await runCauseEffect(driver.stop()).catch(() => {});
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  await rm(driverRoot, { recursive: true, force: true });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (!report.passed) process.exitCode = 1;
}
