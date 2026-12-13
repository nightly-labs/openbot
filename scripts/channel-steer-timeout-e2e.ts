import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";

const OUT = resolve(import.meta.dirname, "../.openbot-build/codex-lost-steer-e2e/channel-steer-timeout");
const root = await mkdtemp(join(tmpdir(), "openbot-channel-steer-timeout-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeCodex = join(root, "codex");
const fakeLog = join(root, "codex.jsonl");
const release = join(root, "release");
const STEER_UNCONFIRMED = sourceText("error.backend.channelSteerUnconfirmed");
const STEER_TIMEOUT_MS = 45_000;

process.env.HOME = home;
process.env.CODEX_HOME = join(home, ".codex");
process.env.OPENBOT_CODEX_PATH = fakeCodex;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

const FAKE_CODEX = `#!/usr/bin/env node
const fs = require("node:fs");
if (process.argv.includes("--version")) { process.stdout.write("codex-cli 0.160.1\\n"); process.exit(0); }
const LOG = ${JSON.stringify(fakeLog)};
const RELEASE = ${JSON.stringify(release)};
const log = (entry) => fs.appendFileSync(LOG, JSON.stringify(entry) + "\\n");
const config = { config: { mcp_servers: {} }, layers: [{ name: { type: "user", file: "/fake/.codex/config.toml", profile: null }, version: "1", config: { mcp_servers: {} } }] };
let buffer = "";
let threads = 0;
let turns = 0;
const running = new Map();
process.stdout.on("error", (error) => { if (error.code === "EPIPE") process.exit(0); throw error; });
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const finish = (turnId, status) => {
  const turn = running.get(turnId);
  if (!turn) return;
  running.delete(turnId);
  if (status === "completed") {
    const item = { type: "agentMessage", id: "message-" + turnId, text: "Done.", phase: "final_answer" };
    write({ method: "item/completed", params: { threadId: turn.threadId, turnId, item } });
  }
  write({ method: "turn/completed", params: { threadId: turn.threadId, turn: { id: turnId, status } } });
  log({ event: "turn-end", turnId, status });
};
const holdUntilRelease = (turnId, file) => {
  if (!running.has(turnId)) return;
  if (fs.existsSync(file)) return finish(turnId, "completed");
  setTimeout(() => holdUntilRelease(turnId, file), 25);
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
      const text = (params.input || []).map((item) => item.text || "").join("\\n");
      const hold = text.includes("Select the channel members") ? null : /HOLD-([a-z-]+)/.exec(text);
      write({ id: message.id, result: { turn: { id: turnId, status: "inProgress", items: [] } } });
      write({ method: "turn/started", params: { threadId: params.threadId, turn: { id: turnId } } });
      running.set(turnId, { threadId: params.threadId });
      log({ event: "turn-start", turnId, hold: hold ? hold[1] : null });
      if (!hold) return setTimeout(() => finish(turnId, "completed"), 50);
      const note = { type: "agentMessage", id: "note-" + turnId, text: "Working on " + turnId + ".", phase: "commentary" };
      write({ method: "item/completed", params: { threadId: params.threadId, turnId, item: note } });
      return holdUntilRelease(turnId, RELEASE + "-" + hold[1]);
    }
    case "turn/steer":
      log({ event: "steer", turnId: params.expectedTurnId });
      return;
    case "turn/interrupt":
      log({ event: "interrupt", turnId: params.turnId });
      write({ id: message.id, result: {} });
      return finish(params.turnId, "interrupted");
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

interface FakeEvent {
  event: "turn-start" | "turn-end" | "steer" | "interrupt";
  turnId: string;
  hold?: string | null;
  status?: string;
}

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 20_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

function fakeEvents(): FakeEvent[] {
  try {
    return readFileSync(fakeLog, "utf8")
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line));
  } catch {
    return [];
  }
}

const ended = (status: string | undefined) =>
  status === "completed" || status === "failed" || status === "interrupted" || status === "cancelled";

const report: { checks: { name: string; detail: unknown }[]; passed: boolean; error?: string; checkedAt?: string } = {
  checks: [],
  passed: false,
};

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
});
const person = { id: "local", name: "Alex" };

async function createAgent(name: string) {
  const agent = await runCauseEffect(
    agents.createAgent({
      name,
      description: "Checks channel steers.",
      avatarSeed: name.toLowerCase().replaceAll(" ", "-"),
      avatarHue: null,
      initialMessage: "Hello.",
    }),
  );
  await waitFor(`${name}'s thread`, () => store.list().find((entry) => entry.id === agent.id)?.threadId);
  await waitFor(`${name}'s first turn`, () =>
    agents.listQueue(agent.id).deliveries.every((delivery) => ended(delivery.status)),
  );
  return agent;
}

async function send(channelId: string, text: string) {
  await runCauseEffect(
    agents.channels.command(
      {
        type: "send",
        operationId: randomUUID(),
        channelId,
        text,
        recipientAgentId: null,
        replyToMessageId: null,
        attachmentDraftIds: [],
      },
      person,
    ),
  );
}

const requestTask = (channelId: string, text: string) =>
  agents.channels.store
    .tasks(channelId)
    .find((task) => agents.channels.store.message(channelId, task.requestMessageId)?.message.text === text);

const activeAssignments = (channelId: string) =>
  agents.channels.store
    .assignments(channelId)
    .filter((assignment) => ["starting", "running", "queued"].includes(assignment.state));

async function steerTimesOut(name: string, endTurnFirst: boolean) {
  const lead = await createAgent(`Lead ${name}`);
  const other = await createAgent(`Other ${name}`);
  const channelId = randomUUID();
  await runCauseEffect(
    agents.channels.command(
      {
        type: "save",
        operationId: randomUUID(),
        channelId,
        draft: {
          name: `steer-${name}`,
          title: "",
          instructions: "",
          members: [{ agentId: lead.id }, { agentId: other.id }],
          leadAgentId: lead.id,
        },
      },
      person,
    ),
  );
  await send(channelId, `HOLD-${name} build the page`);
  await waitFor("the first request to run", () =>
    agents.channels.store.tasks(channelId).some((task) => task.state === "running"),
  );
  const held = await waitFor("the held turn", () =>
    fakeEvents().find((event) => event.event === "turn-start" && event.hold === name),
  );
  await waitFor("the channel to show the held turn's note", () =>
    agents.channels.store.messages(channelId).some((message) => message.message.text === `Working on ${held.turnId}.`),
  );
  await send(channelId, "use a blue title");
  const steer = await waitFor("the steer to reach Codex", () =>
    fakeEvents().find((event) => event.event === "steer" && event.turnId === held.turnId),
  );
  if (endTurnFirst) writeFileSync(`${release}-${name}`, "");
  const corrected = await waitFor(
    "the corrected request to pause",
    () => {
      const task = agents.channels.store.tasks(channelId).find((item) => item.state === "paused");
      return task?.error === STEER_UNCONFIRMED ? task : null;
    },
    STEER_TIMEOUT_MS,
  );
  if (!endTurnFirst) {
    assert.equal(activeAssignments(channelId).length, 1, "The lead keeps its assignment while its turn runs.");
    writeFileSync(`${release}-${name}`, "");
  }
  await waitFor("the lead to be released", () => activeAssignments(channelId).length === 0);
  assert.ok(
    !fakeEvents().some((event) => event.event === "interrupt" && event.turnId === steer.turnId),
    "The running turn is not interrupted.",
  );

  await send(channelId, "add a footer");
  const next = await waitFor("the next request to complete without Continue", () => {
    const task = requestTask(channelId, "add a footer");
    return task?.state === "completed" ? task : null;
  });
  assert.equal(
    agents.channels.store.tasks(channelId).find((task) => task.id === corrected.id)?.state,
    "paused",
    "The corrected request stays paused until the person continues it.",
  );

  await runCauseEffect(
    agents.channels.command(
      { type: "resume", operationId: randomUUID(), channelId, taskId: corrected.id, recipientAgentId: null },
      person,
    ),
  );
  await waitFor("Continue to complete the corrected request", () =>
    agents.channels.store.tasks(channelId).some((task) => task.id === corrected.id && task.state === "completed"),
  );
  await waitFor("the lead to be idle", () => agents.listQueue(lead.id).deliveries.every((d) => ended(d.status)));
  return { pausedError: corrected.error, nextState: next.state, steeredTurn: steer.turnId };
}

try {
  await runCauseEffect(agents.initialize());
  for (const [name, endTurnFirst, title] of [
    ["ends-first", true, "a turn that ends while its steer waits releases the lead when the steer times out"],
    ["ends-later", false, "a turn that ends after its steer timed out releases the lead at its end"],
  ] as const) {
    const detail = await steerTimesOut(name, endTurnFirst);
    report.checks.push({ name: title, detail });
  }
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await runCauseEffect(agents.stop()).catch(() => {});
  report.checkedAt = new Date().toISOString();
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  for (const entry of report.checks) process.stdout.write(`PASS ${entry.name}\n`);
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
}
