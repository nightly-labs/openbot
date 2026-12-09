import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import { AGENT_PROVIDERS } from "@openbot/contracts/ipc";
import { WEBHOOK_DELIVERY_BODY_BYTES_LIMIT } from "@openbot/contracts/signal-protocol/messages";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { completeLines } from "./complete-lines";

const OUT = resolve(import.meta.dirname, "../.openbot-build/webhook-event-file-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-webhook-event-file-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeCodex = join(root, "codex");
const turnLog = join(root, "turns.jsonl");

process.env.HOME = home;
process.env.CODEX_HOME = join(home, ".codex");
process.env.OPENBOT_CODEX_PATH = fakeCodex;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");
const { EXTERNAL_EVENT_START, WEBHOOK_DATA_PREVIEW_CHARS, WEBHOOK_INLINE_DATA_CHARS } = await import(
  "../src/backend/webhook-trigger"
);
const { agentWebhookRoutineWriter, HostEventsService } = await import("../src/main/host-events-service");
const { WEBHOOK_EVENT_FILES_DIRECTORY, webhookEventFiles } = await import("../src/main/webhook-event-files");

const RELAY_ORIGIN = "https://signal.example.test";
const SMALL_MARK = "small-build-log";
const TAIL_MARK = "large-build-log-tail";
const OLD_FILE_AGE_MS = 31 * 24 * 60 * 60 * 1000;

const FAKE_CODEX = `#!/usr/bin/env node
if (process.argv.includes("--version")) {
  process.stdout.write("codex-cli 0.160.1\\n");
  process.exit(0);
}
const config = { config: { mcp_servers: {} }, layers: [{ name: { type: "user", file: "/fake/.codex/config.toml", profile: null }, version: "1", config: { mcp_servers: {} } }] };
let buffer = "";
let threads = 0;
let turns = 0;
process.stdout.on("error", (error) => {
  if (error.code === "EPIPE") process.exit(0);
  throw error;
});
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const answer = (message) => {
  const params = message.params || {};
  switch (message.method) {
    case "initialize": return write({ id: message.id, result: {} });
    case "account/read": return write({ id: message.id, result: { account: { type: "chatgpt", email: "codex@example.com" } } });
    case "account/rateLimits/read": return write({ id: message.id, result: { rateLimits: { limitId: "codex", primary: null, secondary: null }, rateLimitsByLimitId: null } });
    case "model/list": return write({ id: message.id, result: { data: [{ model: "gpt-6-luna", displayName: "GPT-6 Luna" }] } });
    case "plugin/list": return write({ id: message.id, result: { marketplaces: [] } });
    case "config/read": return write({ id: message.id, result: config });
    case "config/batchWrite": return write({ id: message.id, result: {} });
    case "thread/start": return write({ id: message.id, result: { thread: { id: "thread-" + (++threads), turns: [] } } });
    case "thread/resume": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "thread/unsubscribe": return write({ id: message.id, result: { status: "Unsubscribed" } });
    case "thread/turns/list":
    case "thread/items/list": return write({ id: message.id, result: { data: [], nextCursor: null } });
    case "thread/read": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "turn/start": {
      const turnId = "turn-" + (++turns);
      const text = (params.input || []).map((item) => item.text || "").join("\\n");
      require("node:fs").appendFileSync(${JSON.stringify(turnLog)}, Buffer.from(text).toString("base64") + "\\n");
      write({ id: message.id, result: { turn: { id: turnId, status: "inProgress", items: [] } } });
      write({ method: "turn/started", params: { threadId: params.threadId, turn: { id: turnId } } });
      return setTimeout(() => {
        const item = { type: "agentMessage", id: "message-" + turnId, text: "Done.", phase: "final_answer" };
        write({ method: "item/completed", params: { threadId: params.threadId, turnId, item } });
        write({ method: "turn/completed", params: { threadId: params.threadId, turn: { id: turnId, status: "completed" } } });
      }, 20);
    }
    case "turn/interrupt": {
      write({ id: message.id, result: {} });
      return write({ method: "turn/completed", params: { threadId: params.threadId, turn: { id: params.turnId, status: "interrupted" } } });
    }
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

interface Check {
  name: string;
  passed: boolean;
}

const report: {
  statuses: Record<string, number>;
  runTexts: { label: string; chars: number; hasFilePath: boolean; hasTail: boolean }[];
  files: { afterLabel: string; count: number }[];
  checks: Check[];
  passed: boolean;
  error?: string;
} = { statuses: {}, runTexts: [], files: [], checks: [], passed: false };

const unused = () => Effect.die(new Error("Not used by this check."));
const browser: AgentBrowserHost = {
  listTabs: () => [],
  toolCanUseTab: () => false,
  beginTakeover: unused,
  endTakeover: () => {},
  resolveUploadTarget: unused,
  handleDynamicTool: unused,
  userControlTabFor: () => null,
  awaitUserControlRelease: unused,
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

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 20_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

function pass(name: string, condition: boolean, detail?: unknown) {
  report.checks.push({ name, passed: condition });
  assert.ok(condition, detail === undefined ? name : `${name}: ${JSON.stringify(detail)}`);
}

function eventTurns(): string[] {
  let text = "";
  try {
    text = readFileSync(turnLog, "utf8");
  } catch {
    return [];
  }
  return completeLines(text)
    .filter(Boolean)
    .map((line) => Buffer.from(line, "base64").toString())
    .filter((turn) => turn.includes(EXTERNAL_EVENT_START));
}

const filesRoot = join(userData, WEBHOOK_EVENT_FILES_DIRECTORY);
const SWEEP_WAIT_MS = 2 * 60 * 60 * 1000;
let fileClock = Date.now();
function eventFiles(): string[] {
  try {
    return readdirSync(filesRoot).filter((name) => name.endsWith(".json"));
  } catch {
    return [];
  }
}

await writeFile(fakeCodex, FAKE_CODEX, { mode: 0o755 });
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const agents = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: "codex",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "codex"),
  webhookRoutines: () => agentWebhookRoutineWriter(events),
});
const events = new HostEventsService({
  routines: agents.routineRecords,
  cipher: {
    encrypt: (value) => Buffer.from(`sealed:${Buffer.from(value).toString("base64")}`),
    decrypt: (value) => Buffer.from(value.toString().slice("sealed:".length), "base64").toString(),
  },
  relay: {
    connected: () => true,
    setEnabled: () => {},
    setAccountActive: () => {},
    refresh: () => {},
    ensureHost: () => Effect.void,
    removed: () => false,
    connectAgain: () => Effect.void,
    registerRoute: (routeId) => Effect.succeed(`${RELAY_ORIGIN}/v1/webhooks/${routeId}`),
    revokeRoute: () => Effect.void,
  },
  accountPrincipal: () => "account-1",
  eventFiles: webhookEventFiles(filesRoot, () => fileClock),
});

try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Builds",
      description: "Watches builds.",
      avatarSeed: "builds",
      avatarHue: null,
      initialMessage: "Hello.",
    }),
  );
  const idle = () =>
    agents
      .listQueue(agent.id)
      .deliveries.every((delivery) => !["queued", "starting", "running"].includes(delivery.status));
  await waitFor("the first chat turn to end", idle);
  const saved = await Effect.runPromise(
    events.saveRoutine({
      owner: { kind: "agent", id: agent.id },
      name: "Failed builds",
      instruction: "Read the failed build.",
      active: true,
      timezone: "UTC",
      trigger: { kind: "webhook", eventType: "build.failed", filters: [{ pointer: "/build/status", value: "failed" }] },
    }),
  );
  const secret = saved.secret;
  assert.ok(secret, "The save made no secret.");
  const route = agents.routineRecords.routes.list().find((item) => item.routineId === saved.routine.id);
  assert.ok(route, "The save made no route.");

  const target = { routeId: route.routeId, secret };
  const deliver = async (label: string, data: unknown, deliveryId: string = randomUUID(), to = target) => {
    const body = new TextEncoder().encode(JSON.stringify({ type: "build.failed", data }));
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = `sha256=${createHmac("sha256", to.secret)
      .update(`${timestamp}.${deliveryId}.`)
      .update(body)
      .digest("hex")}`;
    const { status } = await Effect.runPromise(
      events.receive({ routeId: to.routeId, deliveryId, timestamp, signature, body }),
    );
    report.statuses[label] = status;
    report.files.push({ afterLabel: label, count: eventFiles().length });
    return { status, bytes: body.byteLength };
  };
  const nextTurn = async (label: string, count: number) => {
    const turn = await waitFor(`the ${label} run`, () => eventTurns()[count - 1]);
    await waitFor(`the ${label} run to end`, idle);
    return turn;
  };

  const small = await deliver("small", { build: { status: "failed", log: SMALL_MARK } });
  pass("A small event starts the routine", small.status === 202, small);
  const smallTurn = await nextTurn("small", 1);
  pass(
    "A small event keeps its data in the run text and makes no file",
    smallTurn.includes(SMALL_MARK) && !smallTurn.includes(WEBHOOK_EVENT_FILES_DIRECTORY) && eventFiles().length === 0,
    { files: eventFiles() },
  );

  const log = `${"界".repeat(150_000)}${TAIL_MARK}`;
  const largeData = { build: { status: "failed", log } };
  const largeId = randomUUID();
  const large = await deliver("large", largeData, largeId);
  pass(
    "A large event above the run text limit starts the routine",
    large.status === 202 &&
      large.bytes > 400 * 1024 &&
      large.bytes <= WEBHOOK_DELIVERY_BODY_BYTES_LIMIT &&
      JSON.stringify(largeData).length > WEBHOOK_INLINE_DATA_CHARS,
    large,
  );
  const largeTurn = await nextTurn("large", 2);
  const largeFileText = JSON.stringify(largeData, null, 2);
  const files = eventFiles();
  pass("The large event made one file", files.length === 1, files);
  const filePath = join(filesRoot, files[0] ?? "");
  report.runTexts.push({
    label: "large",
    chars: largeTurn.length,
    hasFilePath: largeTurn.includes(filePath),
    hasTail: largeTurn.includes(TAIL_MARK),
  });
  pass(
    "The run text names the file and the size, and has the start of the data but not all of it",
    largeTurn.includes(filePath) &&
      largeTurn.includes(`"dataBytes":${Buffer.byteLength(largeFileText)}`) &&
      largeTurn.includes(largeFileText.slice(0, WEBHOOK_DATA_PREVIEW_CHARS)) &&
      !largeTurn.includes(TAIL_MARK) &&
      largeTurn.length < 20_000 &&
      largeTurn.length < INPUT_LIMITS.messageText,
    report.runTexts,
  );
  pass("The file holds all of the data as indented JSON", readFileSync(filePath, "utf8") === largeFileText);
  pass(
    "Only the user can read the file and its folder",
    (statSync(filePath).mode & 0o777) === 0o600 && (statSync(filesRoot).mode & 0o777) === 0o700,
    { file: (statSync(filePath).mode & 0o777).toString(8), folder: (statSync(filesRoot).mode & 0o777).toString(8) },
  );

  const again = await deliver("duplicate", largeData, largeId);
  pass("The same delivery again keeps no new file", again.status === 200 && eventFiles().length === 1, {
    again,
    files: eventFiles(),
  });

  const passed = await deliver("filtered", { build: { status: "passed", log } });
  pass(
    "A filter reads the full data of a large event, and an ignored event keeps no file",
    passed.status === 202 && eventFiles().length === 1 && eventTurns().length === 2,
    { passed, files: eventFiles(), turns: eventTurns().length },
  );

  const old = new Date(Date.now() - OLD_FILE_AGE_MS);
  await utimes(filePath, old, old);
  fileClock += SWEEP_WAIT_MS;
  const second = await deliver("second-large", largeData);
  await nextTurn("second-large", 3);
  await waitFor("the old event file to be removed", () => !eventFiles().includes(files[0] ?? ""));
  const afterSecond = eventFiles();
  pass(
    "A new event file removes files older than 30 days in the background",
    second.status === 202 && afterSecond.length === 1,
    { second, files: afterSecond },
  );

  const longSaved = await Effect.runPromise(
    events.saveRoutine({
      owner: { kind: "agent", id: agent.id },
      name: "Long builds",
      instruction: `Read the build. ${"Check each step. ".repeat(3_000)}`,
      active: true,
      timezone: "UTC",
      trigger: { kind: "webhook", eventType: "build.failed", filters: [] },
    }),
  );
  const longRoute = agents.routineRecords.routes.list().find((item) => item.routineId === longSaved.routine.id);
  assert.ok(longSaved.secret && longRoute, "The long routine has no route.");
  const mediumData = { build: { status: "failed", log: `${"m".repeat(50_000)}${TAIL_MARK}` } };
  const medium = await deliver("long-instruction", mediumData, randomUUID(), {
    routeId: longRoute.routeId,
    secret: longSaved.secret,
  });
  const mediumTurn = await nextTurn("long-instruction", 4);
  const afterMedium = eventFiles();
  pass(
    "Data under the inline limit goes to a file when the routine instruction is long",
    medium.status === 202 &&
      JSON.stringify(mediumData).length <= WEBHOOK_INLINE_DATA_CHARS &&
      afterMedium.length === 2 &&
      afterMedium.some((name) => mediumTurn.includes(join(filesRoot, name))) &&
      !mediumTurn.includes(TAIL_MARK) &&
      mediumTurn.length <= INPUT_LIMITS.messageText,
    { medium, files: afterMedium, chars: mediumTurn.length },
  );
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
}
