import { strict as assert } from "node:assert";
import { spawn } from "node:child_process";
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentEvent, ConversationMessage, ConversationSnapshot } from "@openbot/contracts/ipc";
import { ConversationRuntime } from "../src/backend/agent/conversation-runtime";
import { DeltaBuffer } from "../src/backend/agent/delta-buffer";
import { ReplyMask } from "../src/backend/agent/reply-mask";
import { AgentStore } from "../src/backend/agent-store";
import { drainCommitDurations } from "../src/backend/database/sqlite-transaction";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { modelTextMask } from "../src/backend/mcp-redaction";
import { OpenBotDatabase } from "../src/backend/openbot-database";

const NAME = "streaming-disk-writes-e2e";
const OUT = resolve(import.meta.dirname, `../.openbot-build/${NAME}`);
const OLDER_MESSAGES = 200;
const STREAM_MS = Number(process.env.STREAMING_DISK_WRITES_MS ?? 10_000);
const CHUNK_EVERY_MS = 20;
const CHUNK = "The agent writes the next part of a long answer. ";
const CLIENT_CHECK_EVERY_CHUNKS = 37;
const CLIENT_CHECK_MS = 4_000;
const CRASH_CHILD_FLAG = "--crash-child";
const CRASH_CHILD_STREAMING = "streaming for a while";
const print = (line: string) => process.stdout.write(`${line}\n`);

type Delta = Extract<AgentEvent, { type: "conversation-delta" }>;

interface Stack {
  root: string;
  database: OpenBotDatabase;
  conversation: ConversationRuntime;
  deltas: DeltaBuffer;
  events: AgentEvent[];
  agentId: string;
  threadId: string;
}

const bunFfi = process.platform === "darwin" && typeof Bun !== "undefined" ? await import("bun:ffi") : null;

function processBytesWritten(): number | null {
  if (process.platform === "linux") {
    const line = readFileSync("/proc/self/io", "utf8")
      .split("\n")
      .find((entry) => entry.startsWith("write_bytes:"));
    return line ? Number(line.split(":")[1]) : null;
  }
  if (!bunFfi) return null;
  const { dlopen, FFIType, ptr } = bunFfi;
  const library = dlopen("/usr/lib/libSystem.B.dylib", {
    proc_pid_rusage: { args: [FFIType.i32, FFIType.i32, FFIType.ptr], returns: FFIType.i32 },
  });
  const usage = new BigUint64Array(40);
  const status = library.symbols.proc_pid_rusage(process.pid, 2, ptr(usage));
  library.close();
  return status === 0 ? Number(usage[19]) : null;
}

function olderMessage(index: number): ConversationMessage {
  const author = index % 2 === 0 ? "user" : "assistant";
  return {
    id: `older-${index}`,
    turnId: `older-turn-${Math.floor(index / 2)}`,
    author,
    source: author,
    text: `Older message ${index}. ${"The team checked the plan and the next steps. ".repeat(4)}`,
    createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, index)).toISOString(),
    status: "completed",
  };
}

async function openStack(root: string, onEvent?: (event: AgentEvent) => void): Promise<Stack> {
  const state = join(root, "state");
  const database = new OpenBotDatabase(state);
  const store = new AgentStore(state, join(root, "home"), database);
  const events: AgentEvent[] = [];
  const record = (event: AgentEvent) => {
    events.push(event);
    onEvent?.(event);
  };
  const conversation = new ConversationRuntime(store, record, () => store.list());
  await runCauseEffect(store.initialize());
  const existing = store.list()[0];
  const agent =
    existing ??
    (await runCauseEffect(
      store.createAgent({ name: "Writer", description: "Writes long answers", avatarSeed: "disk", avatarHue: null }),
    ));
  const threadId = store.ensureThreadIdNow(agent.id);
  const deltas = new DeltaBuffer({ conversation, database, hooks: { emit: record } });
  return { root, database, conversation, deltas, events, agentId: agent.id, threadId };
}

function closeStack(stack: Stack): void {
  stack.conversation.dispose();
  stack.database.close();
}

function seedOlderMessages(stack: Stack): void {
  const snapshot: ConversationSnapshot = {
    agentId: stack.agentId,
    threadId: stack.threadId,
    activeTurnId: null,
    revision: 0,
    messages: Array.from({ length: OLDER_MESSAGES }, (_, index) => olderMessage(index)),
  };
  stack.conversation.emitConversation(snapshot, "e2e.seeded", {});
}

function startReply(stack: Stack, turnId: string): ConversationMessage {
  const snapshot = stack.conversation.ensureSnapshot(stack.agentId, stack.threadId);
  const message: ConversationMessage = {
    id: `reply-${turnId}`,
    turnId,
    author: "assistant",
    source: "assistant",
    text: "",
    createdAt: new Date().toISOString(),
    status: "streaming",
  };
  snapshot.activeTurnId = turnId;
  snapshot.messages.push(message);
  stack.conversation.emitConversation(snapshot, "item.started", { turnId, itemId: message.id });
  return message;
}

function streamChunk(stack: Stack, message: ConversationMessage, text: string, fullText = message.text + text): void {
  message.text = fullText;
  stack.deltas.buffer({
    agentId: stack.agentId,
    externalThreadId: stack.threadId,
    publicThreadId: stack.threadId,
    turnId: message.turnId ?? "",
    messageId: message.id,
    text,
    createdAt: message.createdAt,
  });
}

function deltasOf(stack: Stack, messageId: string): Delta[] {
  return stack.events.filter(
    (event): event is Delta => event.type === "conversation-delta" && event.messageId === messageId,
  );
}

function storedText(stack: Stack, messageId: string): string | null {
  const page = stack.database.readConversationPage(stack.agentId, stack.threadId, { type: "latest" }, 5);
  return page.messages.find((message) => message.id === messageId)?.text ?? null;
}

function clientViewAfterPageRead(stack: Stack, messageId: string): { text: string; pageRevision: number } {
  stack.deltas.saveAgent(stack.agentId);
  const page = stack.database.readConversationPage(stack.agentId, stack.threadId, { type: "latest" }, 5);
  const fromPage = page.messages.find((message) => message.id === messageId)?.text ?? "";
  const later = deltasOf(stack, messageId)
    .filter((delta) => delta.revision > page.revision)
    .map((delta) => delta.delta)
    .join("");
  return { text: fromPage + later, pageRevision: page.revision };
}

const waitFor = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

async function streamFor(
  stack: Stack,
  message: ConversationMessage,
  durationMs: number,
  onChunk?: (index: number) => void,
) {
  const started = performance.now();
  let index = 0;
  while (performance.now() - started < durationMs) {
    streamChunk(stack, message, `${CHUNK}${index} `);
    onChunk?.(index);
    index += 1;
    await waitFor(CHUNK_EVERY_MS);
  }
  return index;
}

function replyKey(stack: Stack, message: ConversationMessage): string {
  return `${stack.threadId}:${message.turnId}:${message.id}`;
}

function revisionsIncrease(deltas: readonly Delta[]): boolean {
  return deltas.every((delta, index) => index === 0 || delta.revision > (deltas[index - 1]?.revision ?? 0));
}

async function measureReplyHeap() {
  const collect = typeof Bun === "undefined" ? global.gc : () => Bun.gc(true);
  assert.ok(collect, "Run the heap check with node --expose-gc.");
  const root = await mkdtemp(join(tmpdir(), "openbot-streaming-heap-"));
  const stack = await openStack(root);
  try {
    const owner = { agentId: stack.agentId, threadId: stack.threadId, turnId: "heap-turn" };
    const message = startReply(stack, owner.turnId);
    const mask = new ReplyMask(() => modelTextMask([]));
    const chunk = "example ".repeat(8);
    const chunks = 2_000;
    collect();
    const before = process.memoryUsage().heapUsed;
    for (let index = 0; index < chunks; index += 1) {
      const shown = mask.append(owner, message.id, message.text, chunk);
      assert.ok(shown.startsWith(message.text));
      streamChunk(stack, message, shown.slice(message.text.length), shown);
    }
    collect();
    const retainedBytes = process.memoryUsage().heapUsed - before;
    const expected = chunk.repeat(chunks);
    assert.equal(mask.finish(message.id)?.text, expected);
    stack.deltas.flush(replyKey(stack, message));
    const deltas = deltasOf(stack, message.id);
    assert.equal(deltas.map((event) => event.delta).join(""), expected);
    assert.equal(storedText(stack, message.id), expected);
    assert.ok(retainedBytes < 16 * 1024 ** 2, "The stream retained earlier copies of the reply.");
    return { chunks, replyBytes: Buffer.byteLength(expected), liveDeltas: deltas.length, retainedBytes };
  } finally {
    stack.deltas.dispose();
    closeStack(stack);
    await rm(root, { recursive: true, force: true });
  }
}

async function measureLongReply() {
  const root = await mkdtemp(join(tmpdir(), "openbot-streaming-writes-"));
  const stack = await openStack(root);
  try {
    seedOlderMessages(stack);
    const message = startReply(stack, "long-turn");
    stack.database.connection.exec("PRAGMA wal_checkpoint(TRUNCATE)");
    drainCommitDurations();
    const bytesBefore = processBytesWritten();
    const started = performance.now();
    const chunks = await streamFor(stack, message, STREAM_MS);
    const streamMs = performance.now() - started;
    const bytesAfterStream = processBytesWritten();
    const streamCommits = drainCommitDurations().length;
    const storedBeforeEnd = storedText(stack, message.id) ?? "";
    stack.deltas.flush(replyKey(stack, message));
    const storedAtEnd = storedText(stack, message.id);
    const deltas = deltasOf(stack, message.id);
    const seconds = streamMs / 1000;
    const bytes = bytesBefore !== null && bytesAfterStream !== null ? bytesAfterStream - bytesBefore : null;
    const result = {
      streamMs: Math.round(streamMs),
      chunks,
      replyBytes: Buffer.byteLength(message.text, "utf8"),
      liveDeltas: deltas.length,
      liveDeltasPerSecond: Math.round((deltas.length / seconds) * 10) / 10,
      databaseCommits: streamCommits,
      databaseCommitsPerSecond: Math.round((streamCommits / seconds) * 10) / 10,
      processBytesWritten: bytes,
      processBytesWrittenPerSecond: bytes === null ? null : Math.round(bytes / seconds),
      unsavedBytesBeforeEnd: Buffer.byteLength(message.text, "utf8") - Buffer.byteLength(storedBeforeEnd, "utf8"),
      revisionsIncrease: revisionsIncrease(deltas),
      liveTextComplete: deltas.map((delta) => delta.delta).join("") === message.text,
      storedAtEndComplete: storedAtEnd === message.text,
    };
    assert.ok(result.liveTextComplete, "The live deltas do not give the full reply text.");
    assert.ok(result.revisionsIncrease, "The live delta revisions do not increase.");
    assert.ok(result.storedAtEndComplete, "The end of the stream did not save the full reply.");
    return result;
  } finally {
    stack.deltas.dispose();
    closeStack(stack);
    await rm(root, { recursive: true, force: true });
  }
}

async function pageReadsDuringStream() {
  const root = await mkdtemp(join(tmpdir(), "openbot-streaming-reads-"));
  const stack = await openStack(root);
  try {
    seedOlderMessages(stack);
    const message = startReply(stack, "read-turn");
    const checks: Array<{ chunk: number; pageRevision: number; matches: boolean }> = [];
    await streamFor(stack, message, CLIENT_CHECK_MS, (index) => {
      if (index % CLIENT_CHECK_EVERY_CHUNKS !== CLIENT_CHECK_EVERY_CHUNKS - 1) return;
      const view = clientViewAfterPageRead(stack, message.id);
      const emitted = deltasOf(stack, message.id)
        .map((delta) => delta.delta)
        .join("");
      checks.push({ chunk: index, pageRevision: view.pageRevision, matches: view.text === emitted });
    });
    stack.deltas.flush(replyKey(stack, message));
    const deltas = deltasOf(stack, message.id);
    const result = {
      clientChecks: checks.length,
      clientChecksMatching: checks.filter((check) => check.matches).length,
      revisionsIncrease: revisionsIncrease(deltas),
      liveTextComplete: deltas.map((delta) => delta.delta).join("") === message.text,
    };
    assert.ok(result.clientChecks > 0, "No page read ran during the stream.");
    assert.equal(
      result.clientChecksMatching,
      result.clientChecks,
      "A page read with later deltas lost or doubled text.",
    );
    assert.ok(result.revisionsIncrease, "The live delta revisions do not increase.");
    assert.ok(result.liveTextComplete, "The live deltas do not give the full reply text.");
    return result;
  } finally {
    stack.deltas.dispose();
    closeStack(stack);
    await rm(root, { recursive: true, force: true });
  }
}

async function quitDuringStream() {
  const root = await mkdtemp(join(tmpdir(), "openbot-streaming-quit-"));
  const stack = await openStack(root);
  try {
    const message = startReply(stack, "quit-turn");
    await streamFor(stack, message, 1_500);
    streamChunk(stack, message, "Last words before the app quits.");
    stack.deltas.dispose();
    const stored = storedText(stack, message.id);
    const result = { replyBytes: Buffer.byteLength(message.text, "utf8"), savedAtQuit: stored === message.text };
    assert.ok(result.savedAtQuit, "Quit during a stream did not save the full reply.");
    return result;
  } finally {
    closeStack(stack);
    await rm(root, { recursive: true, force: true });
  }
}

const seenFile = (root: string) => join(root, "seen.log");

async function crashChild(root: string): Promise<void> {
  let seenBytes = 0;
  const stack = await openStack(root, (event) => {
    if (event.type !== "conversation-delta") return;
    seenBytes += Buffer.byteLength(event.delta, "utf8");
    appendFileSync(seenFile(root), `${event.revision} ${seenBytes}\n`);
  });
  seedOlderMessages(stack);
  const message = startReply(stack, "crash-turn");
  await streamFor(stack, message, 1_500);
  print(CRASH_CHILD_STREAMING);
  await streamFor(stack, message, 60_000);
}

function lastSeen(root: string): { revision: number; bytes: number } {
  const lines = readFileSync(seenFile(root), "utf8").split("\n");
  lines.pop();
  const [revision, bytes] = (lines.at(-1) ?? "0 0").split(" ").map(Number);
  return { revision: revision ?? 0, bytes: bytes ?? 0 };
}

async function crashDuringStream() {
  const root = await mkdtemp(join(tmpdir(), "openbot-streaming-crash-"));
  const child = spawn(process.execPath, [...process.execArgv, resolve(process.argv[1] ?? ""), CRASH_CHILD_FLAG, root], {
    stdio: ["ignore", "pipe", "inherit"],
  });
  const exited = new Promise<NodeJS.Signals | null>((done) => child.once("exit", (_code, signal) => done(signal)));
  await new Promise<void>((done, fail) => {
    let output = "";
    child.stdout.on("data", (chunk: Buffer) => {
      output += chunk.toString("utf8");
      if (output.includes(CRASH_CHILD_STREAMING)) done();
    });
    child.once("exit", () => fail(new Error("The crash child stopped before it streamed.")));
  });
  child.kill("SIGKILL");
  const signal = await exited;
  const seen = lastSeen(root);
  const stack = await openStack(root);
  try {
    const recovered = storedText(stack, "reply-crash-turn") ?? "";
    const snapshot = stack.conversation.ensureSnapshot(stack.agentId, stack.threadId);
    snapshot.messages.push({ ...olderMessage(OLDER_MESSAGES), id: "after-restart" });
    stack.conversation.emitConversation(snapshot, "e2e.after-restart", {});
    const revisionAfterRestart = stack.database.readConversationRevision(stack.agentId, stack.threadId);
    const savedBytes = Buffer.byteLength(recovered, "utf8");
    const result = {
      killedBy: signal,
      seenBytes: seen.bytes,
      savedBytes,
      lostBytes: seen.bytes - savedBytes,
      maxSeenRevision: seen.revision,
      revisionAfterRestart,
      revisionMovesForward: revisionAfterRestart > seen.revision,
    };
    assert.equal(signal, "SIGKILL", "The crash child did not stop by SIGKILL.");
    assert.ok(result.revisionMovesForward, "After a crash, a new save has a revision that clients already saw.");
    return result;
  } finally {
    stack.deltas.dispose();
    closeStack(stack);
    await rm(root, { recursive: true, force: true });
  }
}

async function main(): Promise<void> {
  mkdirSync(OUT, { recursive: true });
  const replyHeap = await measureReplyHeap();
  if (process.argv.includes("--heap-only")) {
    const report = JSON.stringify(replyHeap, null, 2);
    writeFileSync(join(OUT, "heap.json"), `${report}\n`);
    print(report);
    return;
  }
  const longReply = await measureLongReply();
  const pageReads = await pageReadsDuringStream();
  const quit = await quitDuringStream();
  const crash = await crashDuringStream();
  const report = {
    name: NAME,
    createdAt: new Date().toISOString(),
    platform: process.platform,
    olderMessages: OLDER_MESSAGES,
    chunkEveryMs: CHUNK_EVERY_MS,
    replyHeap,
    longReply,
    pageReads,
    quit,
    crash,
  };
  const reportPath = join(OUT, "report.json");
  writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  print(JSON.stringify(report, null, 2));
  print(`Report: ${reportPath}`);
}

const crashChildRoot = process.argv[2] === CRASH_CHILD_FLAG ? process.argv[3] : undefined;
if (crashChildRoot) await crashChild(crashChildRoot);
else await main();
