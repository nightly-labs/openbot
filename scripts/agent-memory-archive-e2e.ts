import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type AgentEvent } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";

const OUT = resolve(import.meta.dirname, "../.openbot-build/agent-memory-archive-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-memory-archive-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeCodex = join(root, "codex");
const fakeLog = join(root, "codex.jsonl");
const controlPath = join(root, "control.json");
const REVIEW_MARKER = "You keep the long-term memory of the agent";
const IDLE_MS = 1_000;
const LIMIT = 3;

process.env.HOME = home;
process.env.CODEX_HOME = join(home, ".codex");
process.env.OPENBOT_CODEX_PATH = fakeCodex;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

interface FakeCall {
  tool: "remember" | "search_memories";
  arguments: Record<string, string | number>;
}

const calls = (...items: FakeCall[]) => `<<CALLS${JSON.stringify(items)}CALLS>>`;

const FAKE_CODEX = `#!/usr/bin/env node
const fs = require("node:fs");
if (process.argv.includes("--version")) {
  process.stdout.write("codex-cli 0.160.1\\n");
  process.exit(0);
}
const LOG = ${JSON.stringify(fakeLog)};
const CONTROL = ${JSON.stringify(controlPath)};
const config = { config: { mcp_servers: {} }, layers: [{ name: { type: "user", file: "/fake/.codex/config.toml", profile: null }, version: "1", config: { mcp_servers: {} } }] };
let buffer = "";
let threads = 0;
let turns = 0;
const waiting = new Map();
process.stdout.on("error", (error) => {
  if (error.code === "EPIPE") process.exit(0);
  throw error;
});
const log = (entry) => fs.appendFileSync(LOG, JSON.stringify(entry) + "\\n");
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const finish = (turn, text) => {
  const item = { type: "agentMessage", id: "message-" + turn.turnId, text, phase: "final_answer" };
  write({ method: "item/completed", params: { threadId: turn.threadId, turnId: turn.turnId, item } });
  write({ method: "turn/completed", params: { threadId: turn.threadId, turn: { id: turn.turnId, status: "completed" } } });
};
const callNext = (turn) => {
  const call = turn.calls.shift();
  if (!call) return setTimeout(() => finish(turn, "Done."), 5);
  const id = "tool-" + turn.turnId + "-" + turn.calls.length;
  waiting.set(id, { turn, call });
  write({ id, method: "item/tool/call", params: { threadId: turn.threadId, turnId: turn.turnId, callId: "call-" + id, namespace: "openbot", tool: call.tool, arguments: call.arguments } });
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
    case "thread/start": return write({ id: message.id, result: { thread: { id: "thread-" + process.pid + "-" + (++threads), turns: [] } } });
    case "thread/resume": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "thread/unsubscribe": return write({ id: message.id, result: { status: "Unsubscribed" } });
    case "thread/turns/list":
    case "thread/items/list": return write({ id: message.id, result: { data: [], nextCursor: null } });
    case "thread/read": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "turn/start": {
      const turnId = "turn-" + process.pid + "-" + (++turns);
      const text = (params.input || []).map((item) => item.text || "").join("\\n");
      write({ id: message.id, result: { turn: { id: turnId, status: "inProgress", items: [] } } });
      write({ method: "turn/started", params: { threadId: params.threadId, turn: { id: turnId } } });
      const turn = { threadId: params.threadId, turnId, calls: [] };
      if (text.includes(${JSON.stringify(REVIEW_MARKER)})) {
        const control = JSON.parse(fs.readFileSync(CONTROL, "utf8"));
        log({ method: "review", text });
        return setTimeout(() => finish(turn, control.answer), 5);
      }
      const named = /<<CALLS([\\s\\S]*?)CALLS>>/.exec(text.split("--- current message ---").at(-1));
      turn.calls = named ? JSON.parse(named[1]) : [];
      return callNext(turn);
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
        const { turn, call } = waiting.get(message.id);
        waiting.delete(message.id);
        log({ method: "toolResult", tool: call.tool, result: message.result });
        callNext(turn);
      }
    }
    newline = buffer.indexOf("\\n");
  }
});
`;

const report: {
  checks: { name: string; passed: boolean; detail?: unknown }[];
  passed: boolean;
  checkedAt?: string;
  error?: string;
} = { checks: [], passed: false };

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

interface LoggedEntry {
  method: string;
  tool?: string;
  result?: { success?: boolean; contentItems?: { text?: string }[] };
}

function logged(method: string): LoggedEntry[] {
  let text = "";
  try {
    text = readFileSync(fakeLog, "utf8");
  } catch {
    return [];
  }
  return text
    .split("\n")
    .filter(Boolean)
    .map((line): LoggedEntry => JSON.parse(line))
    .filter((entry) => entry.method === method);
}

function lastToolResult(tool: string): { success: boolean; body: string } {
  const entry = logged("toolResult")
    .filter((item) => item.tool === tool)
    .at(-1);
  return { success: entry?.result?.success === true, body: entry?.result?.contentItems?.[0]?.text ?? "" };
}

function control(answer: unknown) {
  writeFileSync(controlPath, JSON.stringify({ answer: JSON.stringify(answer) }));
}

async function check(name: string, run: () => Promise<unknown>) {
  const detail = await run();
  report.checks.push({ name, passed: true, detail });
}

await writeFile(fakeCodex, FAKE_CODEX, { mode: 0o755 });
control({ operations: [] });
let reviewInterval = 0;
const events: AgentEvent[] = [];

function open() {
  const database = new OpenBotDatabase(userData);
  const store = new AgentStore(userData, home, database);
  const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
  const service = new AgentService({
    store,
    mailbox,
    browser,
    preferredProvider: "codex",
    memoryReviewIdleMs: IDLE_MS,
    memoryReviewInterval: () => reviewInterval,
    agentMemoryLimit: () => LIMIT,
    offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "codex"),
  });
  service.on("event", (event) => events.push(event));
  return { database, mailbox, service };
}
let { database, mailbox, service } = open();

const ended = (status: string | undefined) =>
  status === "completed" || status === "failed" || status === "interrupted" || status === "cancelled";

async function send(agentId: string, text: string) {
  const receipt = await runCauseEffect(service.sendMessage({ agentId, text, attachmentDraftIds: [] }));
  const deliveryId = receipt.deliveries[0]?.id;
  assert.ok(deliveryId, "The message has a delivery.");
  const status = await waitFor(`"${text.slice(0, 40)}" to end`, () => {
    const value = mailbox.getDelivery(deliveryId)?.delivery.status;
    return ended(value) ? value : null;
  });
  assert.equal(status, "completed", "The turn completes.");
}

const remember = (text: string) => calls({ tool: "remember", arguments: { text } });
const search = (query: string) => calls({ tool: "search_memories", arguments: { query } });

function active(agentId: string): string[] {
  return service
    .listMemories(agentId)
    .map((memory) => memory.text)
    .sort();
}

function archived(agentId: string): string[] {
  return service
    .listArchivedMemories(agentId)
    .map((memory) => memory.text)
    .sort();
}

function idOf(agentId: string, text: string): string {
  const memory = [...service.listMemories(agentId), ...service.listArchivedMemories(agentId)].find(
    (entry) => entry.text === text,
  );
  assert.ok(memory, `"${text}" exists.`);
  return memory.id;
}

function rowCount(sql: string, ...values: string[]): number {
  const row = database.connection.prepare(sql).get(...values);
  return Number(row?.count ?? 0);
}

const ALPHA = "Alpha project uses Rust.";
const BRAVO = "Bravo team meets on Mondays.";
const CHARLIE = "Charlie server runs Debian.";
const DELTA = "Delta release ships in March.";
const ECHO = "Echo office is in Lisbon.";
const FOXTROT = "Foxtrot plan ended in November.";

try {
  await runCauseEffect(service.initialize());
  const agent = await runCauseEffect(
    service.createAgent({
      name: "Archivist",
      description: "Checks the memory archive.",
      avatarSeed: "archivist",
      avatarHue: null,
      initialMessage: "Hello.",
    }),
  );
  await waitFor("the first turn", () =>
    service.listQueue(agent.id).deliveries.every((delivery) => ended(delivery.status)),
  );
  const agentId = agent.id;

  await check("the agent fills its memory up to the limit with no archive", async () => {
    await send(agentId, `Remember these. ${remember(ALPHA)}`);
    await send(agentId, `And this. ${remember(BRAVO)}`);
    await send(agentId, `And this. ${remember(CHARLIE)}`);
    assert.deepEqual(active(agentId), [ALPHA, BRAVO, CHARLIE].sort());
    assert.deepEqual(archived(agentId), []);
    return { active: active(agentId) };
  });

  await check("a new memory at the limit moves the least recently used memory to the archive", async () => {
    await send(agentId, `New fact. ${remember(DELTA)}`);
    const result = lastToolResult("remember");
    assert.ok(result.success, "The remember call succeeds at the limit.");
    assert.ok(result.body.includes("archive"), "The tool result tells the agent about the archive.");
    assert.deepEqual(active(agentId), [BRAVO, CHARLIE, DELTA].sort());
    assert.deepEqual(archived(agentId), [ALPHA]);
    assert.equal(service.listMemories(agentId).length, LIMIT, "The active count stays at the limit.");
    return { active: active(agentId), archived: archived(agentId), note: result.body };
  });

  await check("a memory that search returns counts as used and stays active", async () => {
    await send(agentId, `Find it. ${search("Bravo")}`);
    assert.ok(lastToolResult("search_memories").body.includes(BRAVO), "The search finds Bravo.");
    await send(agentId, `New fact. ${remember(ECHO)}`);
    assert.deepEqual(active(agentId), [BRAVO, DELTA, ECHO].sort());
    assert.deepEqual(archived(agentId), [ALPHA, CHARLIE].sort());
    return { active: active(agentId), archived: archived(agentId) };
  });

  await check("search finds an archived memory and restores it", async () => {
    const since = events.length;
    await send(agentId, `What do we use? ${search("Alpha")}`);
    const result = lastToolResult("search_memories");
    const body = JSON.parse(result.body);
    assert.equal(body.memories[0]?.text, ALPHA, "The search returns the archived memory.");
    assert.equal(body.memories[0]?.archived, undefined, "The returned memory is active again.");
    const liveAlpha = service
      .getMemorySelection(agentId)
      .selections.find((entry) => entry.memoryId === body.memories[0]?.id);
    assert.equal(body.memories[0]?.revision, liveAlpha?.revision, "The search returns the live selection revision.");
    assert.deepEqual(active(agentId), [ALPHA, BRAVO, ECHO].sort());
    assert.deepEqual(archived(agentId), [CHARLIE, DELTA].sort());
    assert.ok(
      events.slice(since).some((event) => event.type === "memories-changed" && event.agentId === agentId),
      "The Memories page gets a change event.",
    );
    return { active: active(agentId), archived: archived(agentId) };
  });

  await check("saving the text of an archived memory restores it, with no copy", async () => {
    const deltaId = idOf(agentId, DELTA);
    await send(agentId, `Again. ${remember(DELTA)}`);
    assert.ok(
      service.listMemories(agentId).some((memory) => memory.id === deltaId),
      "The same memory is active.",
    );
    assert.equal(
      rowCount(
        "SELECT COUNT(*) AS count FROM projection_agent_memories WHERE agent_id = ? AND text = ?",
        agentId,
        DELTA,
      ),
      1,
      "There is one row for the text.",
    );
    assert.deepEqual(active(agentId), [ALPHA, DELTA, ECHO].sort());
    assert.deepEqual(archived(agentId), [BRAVO, CHARLIE].sort());
    return { active: active(agentId), archived: archived(agentId) };
  });

  await check("archive and restore keep the user's inclusion choice", async () => {
    const memoryId = idOf(agentId, ALPHA);
    const selection = service.getMemorySelection(agentId).selections.find((entry) => entry.memoryId === memoryId);
    assert.ok(selection);
    service.setMemoryInclusion({
      agentId,
      changes: [{ memoryId, inclusion: "essential", expectedRevision: selection.revision }],
    });
    const pinned = service.getMemorySelection(agentId).selections.find((entry) => entry.memoryId === memoryId);
    assert.ok(pinned);
    service.archiveMemory({ agentId, memoryId });
    assert.ok(
      !service.getMemorySelection(agentId).selections.some((entry) => entry.memoryId === memoryId),
      "An archived memory is not in the selection.",
    );
    assert.throws(
      () =>
        service.setMemoryInclusion({
          agentId,
          changes: [{ memoryId, inclusion: "searchable", expectedRevision: pinned.revision }],
        }),
      { message: sourceText("error.backend.memorySelectionConflict") },
      "An archived memory cannot have its inclusion changed.",
    );
    service.restoreMemory({ agentId, memoryId });
    const restored = service.getMemorySelection(agentId).selections.find((entry) => entry.memoryId === memoryId);
    assert.ok((restored?.revision ?? 0) > pinned.revision, "Archive and restore advance the selection revision.");
    assert.equal(restored?.inclusion, "essential", "The memory is essential again.");
    assert.equal(restored?.userControlled, true, "The user's choice stays.");
    service.setMemoryInclusion({
      agentId,
      changes: [{ memoryId, inclusion: "searchable", expectedRevision: restored?.revision ?? 0 }],
    });
    const again = service.getMemorySelection(agentId).selections.find((entry) => entry.memoryId === memoryId);
    service.setMemoryInclusion({
      agentId,
      changes: [{ memoryId, inclusion: "automatic", expectedRevision: again?.revision ?? 0 }],
    });
    return { restored };
  });

  await check("the user archives and restores a memory", async () => {
    service.archiveMemory({ agentId, memoryId: idOf(agentId, ECHO) });
    assert.deepEqual(active(agentId), [ALPHA, DELTA].sort());
    service.restoreMemory({ agentId, memoryId: idOf(agentId, CHARLIE) });
    assert.deepEqual(active(agentId), [ALPHA, CHARLIE, DELTA].sort());
    assert.deepEqual(archived(agentId), [BRAVO, ECHO].sort());
    const archivedRow = service.listArchivedMemories(agentId)[0];
    assert.ok(archivedRow && !Number.isNaN(Date.parse(archivedRow.archivedAt)), "An archived memory has its date.");
    assert.ok(
      rowCount(
        "SELECT COUNT(*) AS count FROM orchestration_events WHERE aggregate_type = 'agent-memory' AND event_type = 'agent-memory.archived'",
      ) > 0,
      "Archiving records an event.",
    );
    return { active: active(agentId), archived: archived(agentId) };
  });

  const manual = ["The user's cat is called Miso.", "The user lives in Gdańsk.", "The user drinks green tea."];
  await check("with only the user's memories active, a restore and an add at the limit are refused", async () => {
    for (const text of [ALPHA, CHARLIE, DELTA]) service.archiveMemory({ agentId, memoryId: idOf(agentId, text) });
    for (const text of manual) service.createMemory({ agentId, text });
    assert.deepEqual(active(agentId), [...manual].sort());
    assert.throws(
      () => service.restoreMemory({ agentId, memoryId: idOf(agentId, BRAVO) }),
      { message: sourceText("error.backend.agentMemoryArchiveFull", { limit: LIMIT }) },
      "The restore says that no memory can move to the archive.",
    );
    assert.throws(
      () => service.updateMemory({ agentId, memoryId: idOf(agentId, BRAVO), text: "Bravo revised." }),
      { message: sourceText("error.backend.agentMemoryLimit", { limit: LIMIT }) },
      "Updating an archived memory at the limit with no archive candidate is refused.",
    );
    assert.ok(archived(agentId).includes(BRAVO), "The archived memory keeps its original text when refused.");
    assert.throws(
      () => service.createMemory({ agentId, text: "One more fact." }),
      { message: sourceText("error.backend.agentMemoryLimit", { limit: LIMIT }) },
      "A manual add at the limit is refused as before.",
    );
    await send(agentId, `Try. ${remember("The agent cannot save this.")}`);
    const result = lastToolResult("remember");
    assert.equal(result.success, false, "The agent's save is refused.");
    assert.equal(
      JSON.parse(result.body).error,
      sourceText("error.backend.agentMemoryLimitReached", { saved: LIMIT, limit: LIMIT }),
    );
    assert.deepEqual(active(agentId), [...manual].sort(), "No user memory moved to the archive.");
    return { active: active(agentId), refused: result.body };
  });

  await check("the user deletes an archived memory for good", async () => {
    const bravoId = idOf(agentId, BRAVO);
    service.deleteMemory({ agentId, memoryId: bravoId });
    assert.ok(!archived(agentId).includes(BRAVO));
    assert.equal(
      rowCount("SELECT COUNT(*) AS count FROM projection_agent_memories WHERE memory_id = ?", bravoId),
      0,
      "The row is gone.",
    );
    return { archived: archived(agentId) };
  });

  await check("the memory review archives a memory that is no longer in use", async () => {
    service.deleteMemory({ agentId, memoryId: idOf(agentId, manual[2] ?? "") });
    await send(agentId, `Plan. ${remember(FOXTROT)}`);
    const foxtrotId = idOf(agentId, FOXTROT);
    control({ operations: [{ type: "archive", memoryId: foxtrotId }] });
    reviewInterval = 1;
    await send(agentId, "The Foxtrot plan is over.");
    await waitFor("the review to archive Foxtrot", () => archived(agentId).includes(FOXTROT));
    reviewInterval = 0;
    const prompt = logged("review").at(-1)?.method === "review" ? "logged" : "";
    assert.equal(prompt, "logged", "A review ran.");
    assert.deepEqual(active(agentId), [manual[0], manual[1]].sort());
    return { active: active(agentId), archived: archived(agentId) };
  });

  await check("the archive stays after a restart", async () => {
    const before = archived(agentId);
    await runCauseEffect(service.stop());
    database.close();
    ({ database, mailbox, service } = open());
    await runCauseEffect(service.initialize());
    assert.deepEqual(archived(agentId), before);
    assert.deepEqual(active(agentId), [manual[0], manual[1]].sort());
    return { archived: archived(agentId) };
  });

  await check("clearing the memories also deletes the archive", async () => {
    service.clearMemories(agentId);
    assert.deepEqual(active(agentId), []);
    assert.deepEqual(archived(agentId), []);
    assert.equal(
      rowCount("SELECT COUNT(*) AS count FROM projection_agent_memories WHERE agent_id = ?", agentId),
      0,
      "No row is left.",
    );
    return {};
  });

  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await runCauseEffect(service.stop()).catch(() => {});
  report.checkedAt = new Date().toISOString();
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  for (const entry of report.checks) process.stdout.write(`PASS ${entry.name}\n`);
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
}
