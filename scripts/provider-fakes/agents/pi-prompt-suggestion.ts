import { randomUUID } from "node:crypto";
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { isDynamicRecord, type DynamicRecord as RpcRecord } from "@openbot/contracts/runtime-values";

if (process.argv.includes("--version")) {
  process.stdout.write("1.10.0\n");
  process.exit(0);
}

const args = process.argv.slice(2);
const option = (name: string): string | null => {
  const index = args.indexOf(name);
  return index >= 0 ? (args[index + 1] ?? null) : null;
};
const extensions = args.flatMap((arg, index) => (args[index - 1] === "--extension" ? [arg] : []));
const guard = extensions.find((path) => readFileSync(path, "utf8").includes("predicts the next message")) ?? null;
const isCopy = guard !== null;
const usage = { input: 1, output: 1, cacheRead: 0, cacheWrite: 0 };
const model = { provider: "openrouter", id: "fake/suggest" };

let sessionFile = option("--session") ?? join(process.env.FAKE_DIR ?? process.cwd(), `pi-${process.pid}.jsonl`);
let sessionId: string = randomUUID();
if (option("--session")) {
  const header = JSON.parse(readFileSync(sessionFile, "utf8").split("\n")[0] ?? "{}");
  sessionId = String(header.id);
} else {
  writeFileSync(sessionFile, `${JSON.stringify({ type: "session", version: 3, id: sessionId, cwd: process.cwd() })}\n`);
}

function log(entry: RpcRecord): void {
  const path = process.env.FAKE_LOG;
  if (path) appendFileSync(path, `${JSON.stringify({ ...entry, pid: process.pid, copy: isCopy })}\n`);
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

function save(role: string, text: string): void {
  appendFileSync(
    sessionFile,
    `${JSON.stringify({ type: "message", id: randomUUID().slice(0, 8), message: { role, content: [{ type: "text", text }] } })}\n`,
  );
}

function lastUserText(): string {
  const lines = readFileSync(sessionFile, "utf8").split("\n").filter(Boolean);
  for (const line of lines.toReversed()) {
    const entry = JSON.parse(line);
    if (entry.type === "message" && entry.message?.role === "user")
      return String(entry.message.content?.[0]?.text ?? "");
  }
  return "";
}

function reply(text: string): void {
  write({ type: "message_update", assistantMessageEvent: { type: "text_delta", contentIndex: 0, delta: text } });
  write({
    type: "message_end",
    message: { role: "assistant", content: [{ type: "text", text }], stopReason: "stop", usage },
  });
  write({ type: "agent_settled" });
}

function predict(last: string): void {
  log({ event: "predict", last: last.slice(-60) });
  const text = last.includes("DASH") ? "—" : `Next after ${/\b([A-Z]+-\d+)\b/u.exec(last)?.[1] ?? "unknown"}`;
  const delay = last.includes("SLOW") ? 60_000 : 0;
  setTimeout(() => {
    log({ event: "predicted", text });
    reply(text);
  }, delay);
}

log({ event: "start", argv: args, sessionId, sessionFile, guard });

const handlers: Record<string, (command: RpcRecord) => void> = {
  get_state: (command) =>
    answer(command, {
      sessionFile,
      sessionId,
      model,
      thinkingLevel: "medium",
      isStreaming: false,
      isCompacting: false,
    }),
  switch_session: (command) => {
    sessionFile = String(command.sessionPath);
    answer(command, { cancelled: false });
  },
  get_session_stats: (command) => answer(command, { tokens: { ...usage } }),
  prompt: (command) => {
    const text = String(command.message ?? "");
    answer(command, { disposition: "started" });
    if (isCopy) {
      log({ event: "copy-prompt", text });
      const last = lastUserText();
      save("user", text);
      predict(last);
      return;
    }
    log({ event: "prompt", text, sessionFile, sessionId });
    save("user", text);
    save("assistant", "Done.");
    reply("Done.");
  },
  abort: (command) => answer(command),
  clear_queue: (command) => answer(command, { steering: [], followUp: [] }),
  get_messages: (command) => answer(command, { messages: [] }),
  get_available_models: (command) => answer(command, { models: [{ ...model, name: "Fake suggest", reasoning: true }] }),
  set_model: (command) => {
    log({ event: "set_model", provider: String(command.provider), modelId: String(command.modelId) });
    answer(command, model);
  },
  set_thinking_level: (command) => {
    log({ event: "set_thinking_level", level: String(command.level) });
    answer(command);
  },
};

let exited = false;
function exit(): void {
  if (exited) return;
  exited = true;
  log({ event: "exit" });
  process.exit(0);
}

process.on("SIGTERM", exit);
createInterface({ input: process.stdin })
  .on("line", (line) => {
    const command = line.trim() ? JSON.parse(line) : null;
    if (!isDynamicRecord(command)) return;
    const handler = handlers[String(command.type)];
    if (handler) handler(command);
    else refuse(command, `The fake Pi does not implement ${String(command.type)}.`);
  })
  .on("close", exit);
