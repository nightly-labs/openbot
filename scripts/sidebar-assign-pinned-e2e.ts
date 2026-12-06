import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type SidebarPin } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";

const OUT = resolve(import.meta.dirname, "../.openbot-build/sidebar-assign-pinned-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-sidebar-assign-pinned-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeCodex = join(root, "codex");
const fakeLog = join(root, "codex.jsonl");

process.env.HOME = home;
process.env.CODEX_HOME = join(home, ".codex");
process.env.OPENBOT_CODEX_PATH = fakeCodex;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");
const { SidebarLayoutStore } = await import("../src/backend/sidebar-layout-store");
const { OWNER_PIN_KEY, SidebarPinStore } = await import("../src/main/sidebar-pin-store");

const CALL_MARK = "SIDEBAR-CALL";
const PERSON = { id: "local", name: "Alex" };
const MEMBER_KEY = "member-2";

const FAKE_CODEX = `#!/usr/bin/env node
const { appendFileSync } = require("node:fs");
if (process.argv.includes("--version")) {
  process.stdout.write("codex-cli 0.160.1\\n");
  process.exit(0);
}
const LOG = ${JSON.stringify(fakeLog)};
const config = { config: { mcp_servers: {} }, layers: [{ name: { type: "user", file: "/fake/.codex/config.toml", profile: null }, version: "1", config: { mcp_servers: {} } }] };
let buffer = "";
let threads = 0;
let turns = 0;
const waiting = new Map();
process.stdout.on("error", (error) => {
  if (error.code === "EPIPE") process.exit(0);
  throw error;
});
const log = (entry) => appendFileSync(LOG, JSON.stringify(entry) + "\\n");
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const finish = (threadId, turnId) => {
  const item = { type: "agentMessage", id: "message-" + turnId, text: "Done.", phase: "final_answer" };
  write({ method: "item/completed", params: { threadId, turnId, item } });
  write({ method: "turn/completed", params: { threadId, turn: { id: turnId, status: "completed" } } });
};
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
      write({ id: message.id, result: { turn: { id: turnId, status: "inProgress", items: [] } } });
      write({ method: "turn/started", params: { threadId: params.threadId, turn: { id: turnId } } });
      const calls = text.includes(${JSON.stringify(CALL_MARK)}) ? [...text.matchAll(/<<ARGS([\\s\\S]*?)ARGS>>/g)] : [];
      const match = calls.at(-1);
      if (!match) return setTimeout(() => finish(params.threadId, turnId), 20);
      const id = "tool-" + turnId;
      waiting.set(id, { threadId: params.threadId, turnId });
      const { __tool, ...args } = JSON.parse(match[1].replace(/\\\\"/g, '"'));
      return write({
        id,
        method: "item/tool/call",
        params: {
          threadId: params.threadId,
          turnId,
          callId: "call-" + turnId,
          namespace: "openbot",
          tool: "tool_call",
          arguments: { name: "openbot." + __tool, arguments: args },
        },
      });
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
      else if (!message.method && waiting.has(message.id)) {
        const turn = waiting.get(message.id);
        waiting.delete(message.id);
        log({ turnId: turn.turnId, result: message.result ?? null, error: message.error ?? null });
        finish(turn.threadId, turn.turnId);
      }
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

interface ToolLog {
  turnId: string;
  result: { success: boolean; contentItems: { type: string; text: string }[] } | null;
  error: unknown;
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

function toolLogs(): ToolLog[] {
  let text = "";
  try {
    text = readFileSync(fakeLog, "utf8");
  } catch {
    return [];
  }
  return text
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

const report: {
  calls: { name: string; success: boolean; text: string }[];
  checks: { name: string; passed: boolean }[];
  passed: boolean;
  error?: string;
} = { calls: [], checks: [], passed: false };

function pass(name: string, condition: boolean, detail?: string) {
  report.checks.push({ name, passed: condition });
  assert.ok(condition, detail ? `${name}: ${detail}` : name);
}

await writeFile(fakeCodex, FAKE_CODEX, { mode: 0o755 });
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const sidebarLayout = new SidebarLayoutStore(join(userData, "sidebar-layout.json"));
const sidebarPins = new SidebarPinStore(join(userData, "sidebar-pins.json"));
let pinWritesFail = false;
const agents = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: "codex",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "codex"),
  timezone: () => "UTC",
  sidebarLayout,
  sidebarUnpin: (personIds, chat) =>
    pinWritesFail
      ? Effect.fail(new Error("Pin file is not writable."))
      : Effect.forEach(
          new Set(personIds.map((personId) => (personId === PERSON.id ? OWNER_PIN_KEY : personId))),
          (key) => sidebarPins.unpin(key, chat),
          { discard: true },
        ),
});

function idle(agentId: string) {
  return waitFor(
    "the turns to end",
    () =>
      agents
        .listQueue(agentId)
        .deliveries.every((delivery) => !["queued", "starting", "running"].includes(delivery.status)) &&
      agents.listTasks(agentId).tasks.every((task) => task.state !== "running" && task.state !== "queued"),
  );
}

async function call(name: string, agentId: string, args: { agentId: string; sectionId: string | null }) {
  const before = toolLogs().length;
  const text = `${name}. ${CALL_MARK} <<ARGS${JSON.stringify({ __tool: "assign_agent_section", ...args })}ARGS>>`;
  await runCauseEffect(agents.sendMessage({ agentId, text }, PERSON));
  const entry = await waitFor(`${name} tool result`, () => toolLogs()[before]);
  await idle(agentId);
  const result = {
    success: entry.result?.success === true,
    text: entry.result?.contentItems.map((item) => item.text).join("\n") ?? JSON.stringify(entry.error),
  };
  report.calls.push({ name, ...result });
  return result;
}

const has = (pins: readonly SidebarPin[] | undefined, id: string) => (pins ?? []).some((pin) => pin.id === id);
const ownerPins = () => sidebarPins.snapshot(OWNER_PIN_KEY);

try {
  await runCauseEffect(sidebarLayout.initialize());
  await runCauseEffect(sidebarPins.load());
  await runCauseEffect(agents.initialize());
  const create = (name: string) =>
    runCauseEffect(
      agents.createAgent({
        name,
        description: `${name} test agent.`,
        avatarSeed: name.toLowerCase(),
        avatarHue: null,
        initialMessage: "Hello.",
      }),
    );
  const planner = await create("Planner");
  await idle(planner.id);
  const writer = await create("Writer");
  await idle(writer.id);
  const reviewer = await create("Reviewer");
  await idle(reviewer.id);
  const chatIds = new Set([planner.id, writer.id, reviewer.id]);
  const created = await runCauseEffect(sidebarLayout.mutate({ type: "create", name: "Team" }, chatIds));
  const sectionId = created.sections[0]?.id;
  assert.ok(sectionId);
  await runCauseEffect(
    sidebarPins.set(
      OWNER_PIN_KEY,
      [
        { kind: "agent", id: reviewer.id },
        { kind: "agent", id: writer.id },
        { kind: "agent", id: planner.id },
      ],
      undefined,
      [{ kind: "agent", id: writer.id }],
    ),
  );
  await runCauseEffect(sidebarPins.set(MEMBER_KEY, [{ kind: "agent", id: writer.id }]));

  const moved = await call("Move Writer into Team", planner.id, { agentId: writer.id, sectionId });
  pass(
    "A folder move by an agent saves the folder and removes the requester's pin",
    moved.success &&
      sidebarLayout.getSnapshot().agentAssignments[writer.id] === sectionId &&
      !has(ownerPins().items, writer.id),
    `${moved.text} ${JSON.stringify(ownerPins())}`,
  );
  pass(
    "Other pins keep their order",
    ownerPins()
      .items.map((pin) => pin.id)
      .join() === [reviewer.id, planner.id].join(),
    JSON.stringify(ownerPins()),
  );
  pass("The pin in the folder stays", has(ownerPins().folderItems, writer.id), JSON.stringify(ownerPins()));
  pass(
    "Another member's pin stays",
    has(sidebarPins.snapshot(MEMBER_KEY).items, writer.id),
    JSON.stringify(sidebarPins.snapshot(MEMBER_KEY)),
  );

  const again = await call("Move Writer into Team again", planner.id, { agentId: writer.id, sectionId });
  pass(
    "A second move into the same folder succeeds and changes nothing",
    again.success &&
      sidebarLayout.getSnapshot().agentAssignments[writer.id] === sectionId &&
      ownerPins().items.length === 2,
    again.text,
  );

  await runCauseEffect(sidebarPins.set(OWNER_PIN_KEY, [...ownerPins().items, { kind: "agent", id: writer.id }]));
  const ungrouped = await call("Ungroup Writer", planner.id, { agentId: writer.id, sectionId: null });
  pass(
    "Ungrouping keeps the pin",
    ungrouped.success &&
      sidebarLayout.getSnapshot().agentAssignments[writer.id] === undefined &&
      has(ownerPins().items, writer.id),
    `${ungrouped.text} ${JSON.stringify(ownerPins())}`,
  );

  pinWritesFail = true;
  const failedPin = await call("Move Writer with a failing pin write", planner.id, { agentId: writer.id, sectionId });
  pinWritesFail = false;
  pass(
    "A pin write failure does not fail the folder move",
    failedPin.success && sidebarLayout.getSnapshot().agentAssignments[writer.id] === sectionId,
    failedPin.text,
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
