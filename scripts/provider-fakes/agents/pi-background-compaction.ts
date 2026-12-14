import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { pathToFileURL } from "node:url";
import { isDynamicRecord, type DynamicRecord as RpcRecord } from "@openbot/contracts/runtime-values";

if (process.argv.includes("--version")) {
  process.stdout.write("1.1.0\n");
  process.exit(0);
}

const TURN_TOKENS = 600_000;
const COMPACTED_TOKENS = 40_000;
const CONTEXT_WINDOW = 1_000_000;
const MODEL = { provider: "openrouter", id: "fake/cache" };

type Handler = (event: RpcRecord, context: RpcRecord) => unknown;
type Command = { handler: (args: string, context: RpcRecord) => unknown };

function argument(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index < 0 ? undefined : process.argv[index + 1];
}

function argumentsOf(name: string): string[] {
  return process.argv.flatMap((value, index) => (value === name ? [process.argv[index + 1] ?? ""] : []));
}

const fork = argument("--fork");
const role = fork ? "copy" : process.argv.includes("--no-session") ? "catalog" : "live";
const handlers = new Map<string, Handler[]>();
const commands = new Map<string, Command>();
let entries: RpcRecord[] = [];
let sessionFile = fork
  ? join(argument("--session-dir") ?? process.cwd(), `fork-${process.pid}.jsonl`)
  : join(process.env.FAKE_DIR ?? process.cwd(), `pi-${process.pid}.jsonl`);
let contextTokens = 0;
let nextEntry = 0;

if (fork)
  entries = readFileSync(fork, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line))
    .filter((entry) => entry.type !== "session");

function log(entry: RpcRecord): void {
  const path = process.env.FAKE_LOG;
  if (path) appendFileSync(path, `${JSON.stringify({ ...entry, role, pid: process.pid })}\n`);
}

function write(record: RpcRecord): void {
  process.stdout.write(`${JSON.stringify(record)}\n`);
}

function answer(command: RpcRecord, data: RpcRecord = {}): void {
  write({ type: "response", id: command.id, command: command.type, success: true, data });
}

function refuse(command: RpcRecord, error: string): void {
  write({ type: "response", id: command.id, command: command.type, success: false, error });
}

function addEntry(entry: RpcRecord): void {
  const parentId = entries.at(-1)?.id ?? null;
  entries.push({ ...entry, id: `entry-${nextEntry++}`, parentId });
  const header = { type: "session", id: `session-${process.pid}`, cwd: process.cwd() };
  writeFileSync(sessionFile, `${[header, ...entries].map((line) => JSON.stringify(line)).join("\n")}\n`);
}

const context = (): RpcRecord => ({
  model: { ...MODEL, contextWindow: CONTEXT_WINDOW },
  sessionManager: { getSessionFile: () => sessionFile },
  ui: { notify: () => undefined, setStatus: () => undefined },
});

async function loadExtensions(): Promise<void> {
  if (role !== "live") return;
  const api = {
    on: (name: string, handler: Handler) => handlers.set(name, [...(handlers.get(name) ?? []), handler]),
    registerCommand: (name: string, command: Command) => commands.set(name, command),
    registerMcpServer: () => undefined,
  };
  for (const path of argumentsOf("--extension")) {
    const module = await import(pathToFileURL(path).href);
    module.default(api);
  }
}

async function emit(name: string, event: RpcRecord): Promise<RpcRecord | null> {
  let result: RpcRecord | null = null;
  for (const handler of handlers.get(name) ?? []) {
    const returned = await handler(event, context());
    if (isDynamicRecord(returned)) result = returned;
  }
  return result;
}

async function compact(command: RpcRecord): Promise<void> {
  const tokensBefore = contextTokens || TURN_TOKENS;
  if (role === "copy") {
    const kept = entries.at(-2);
    log({ event: "compact", tokensBefore, args: process.argv.slice(2) });
    answer(command, {
      summary: "Summary prepared on the copy.",
      firstKeptEntryId: kept?.id ?? "missing",
      tokensBefore,
      estimatedTokensAfter: COMPACTED_TOKENS,
      details: { readFiles: [] },
    });
    return;
  }
  const result = await emit("session_before_compact", {
    reason: "manual",
    customInstructions: command.customInstructions,
    branchEntries: entries,
    preparation: { tokensBefore, firstKeptEntryId: entries.at(-1)?.id },
  });
  const prepared = result && isDynamicRecord(result.compaction) ? result.compaction : null;
  const summary = prepared ? String(prepared.summary) : "Summary from a model call.";
  log({ event: "compact", tokensBefore, prepared: prepared !== null, modelCall: prepared === null, summary });
  addEntry({ type: "compaction", summary });
  contextTokens = COMPACTED_TOKENS;
  await emit("session_compact", { fromExtension: prepared !== null });
  answer(command, {
    summary,
    firstKeptEntryId: prepared ? prepared.firstKeptEntryId : entries.at(-1)?.id,
    tokensBefore,
    estimatedTokensAfter: COMPACTED_TOKENS,
  });
}

async function prompt(command: RpcRecord): Promise<void> {
  const message = String(command.message ?? "");
  const match = /^\/(\S+)(?:\s+([\s\S]*))?$/u.exec(message);
  const extensionCommand = match?.[1] ? commands.get(match[1]) : undefined;
  if (match?.[1] && extensionCommand) {
    const encoded = (match[2] ?? "").trim();
    log({
      event: "command",
      name: match[1],
      payload: encoded ? JSON.parse(Buffer.from(encoded, "base64").toString("utf8")) : null,
    });
    await extensionCommand.handler(match[2] ?? "", context());
    answer(command, { disposition: "handled" });
    return;
  }
  log({ event: "prompt" });
  addEntry({ type: "message", message: { role: "user", content: message } });
  addEntry({ type: "message", message: { role: "assistant", content: "done" } });
  contextTokens = TURN_TOKENS;
  answer(command, { disposition: "started" });
  write({
    type: "message_end",
    message: {
      role: "assistant",
      content: [{ type: "text", text: "done" }],
      stopReason: "stop",
      usage: { input: 1, output: 1, cacheRead: 0, cacheWrite: 0 },
    },
  });
  write({ type: "agent_settled" });
}

const rpc: Record<string, (command: RpcRecord) => void | Promise<void>> = {
  get_state: (command) =>
    answer(command, { sessionFile, model: MODEL, thinkingLevel: "off", isStreaming: false, isCompacting: false }),
  switch_session: (command) => {
    sessionFile = String(command.sessionPath);
    answer(command, { cancelled: false });
  },
  get_session_stats: (command) =>
    answer(command, {
      tokens: { input: 1, output: 1, cacheRead: 0, cacheWrite: 0 },
      contextUsage: { tokens: contextTokens, contextWindow: CONTEXT_WINDOW },
    }),
  prompt,
  compact,
  abort: (command) => answer(command),
  clear_queue: (command) => answer(command, { steering: [], followUp: [] }),
  get_messages: (command) => answer(command, { messages: [] }),
  get_available_models: (command) => answer(command, { models: [{ ...MODEL, name: "Fake cache", reasoning: false }] }),
  set_model: (command) => {
    log({ event: "set_model", provider: command.provider, modelId: command.modelId });
    answer(command, MODEL);
  },
  set_thinking_level: (command) => {
    log({ event: "set_thinking_level", level: command.level });
    answer(command);
  },
};

let exited = false;
function exit(): void {
  if (exited) return;
  exited = true;
  process.exit(0);
}

const ready = loadExtensions();
let queue: Promise<void> = Promise.resolve();
process.on("SIGTERM", exit);
createInterface({ input: process.stdin })
  .on("line", (line) => {
    const command = line.trim() ? JSON.parse(line) : null;
    if (!isDynamicRecord(command)) return;
    queue = queue.then(async () => {
      await ready;
      const handler = rpc[String(command.type)];
      if (handler) await handler(command);
      else refuse(command, `The fake Pi does not implement ${String(command.type)}.`);
    });
  })
  .on("close", () => void queue.then(exit));
