import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { isDynamicRecord, type DynamicRecord as RpcRecord } from "@openbot/contracts/runtime-values";

if (process.argv.includes("--version")) {
  process.stdout.write("1.8.0\n");
  process.exit(0);
}
if (process.argv.includes("update")) process.exit(0);

const sessionFile = join(process.env.FAKE_DIR ?? process.cwd(), `pi-${process.pid}.jsonl`);
const usage = { input: 1, output: 1, cacheRead: 0, cacheWrite: 0 };

function log(entry: RpcRecord): void {
  const path = process.env.FAKE_LOG;
  if (path) appendFileSync(path, `${JSON.stringify({ ...entry, pid: process.pid })}\n`);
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

function closesLeft(): number {
  const file = process.env.FAKE_CLOSES_FILE;
  return file && existsSync(file) ? Number(readFileSync(file, "utf8").trim()) || 0 : 0;
}

function closeStep(): string {
  const file = process.env.FAKE_CLOSE_STEP_FILE;
  return file && existsSync(file) ? readFileSync(file, "utf8").trim() : "session";
}

let modelsSet = 0;

function closeAt(step: string): boolean {
  const left = closesLeft();
  if (left <= 0 || closeStep() !== step) return false;
  writeFileSync(String(process.env.FAKE_CLOSES_FILE), String(left - 1));
  log({ event: "closed" });
  process.exit(0);
}

const handlers: Record<string, (command: RpcRecord) => void> = {
  get_state: (command) => {
    if (closeAt("session")) return;
    answer(command, { sessionFile, isStreaming: false, isCompacting: false });
  },
  get_session_stats: (command) => answer(command, { tokens: { ...usage } }),
  prompt: (command) => {
    const text = String(command.message ?? "");
    log({ event: "prompt", text });
    answer(command, { disposition: "started" });
    write({ type: "message_update", assistantMessageEvent: { type: "text_delta", contentIndex: 0, delta: "Done." } });
    write({
      type: "message_end",
      message: { role: "assistant", content: [{ type: "text", text: "Done." }], stopReason: "stop", usage },
    });
    write({ type: "agent_settled" });
  },
  abort: (command) => answer(command),
  clear_queue: (command) => answer(command, { steering: [], followUp: [] }),
  get_messages: (command) => answer(command, { messages: [] }),
  get_available_models: (command) =>
    answer(command, { models: [{ provider: "openrouter", id: "fake/close", name: "Fake close" }] }),
  set_model: (command) => {
    modelsSet += 1;
    if (modelsSet > 1 && closeAt("turn")) return;
    answer(command, { provider: "openrouter", id: "fake/close" });
  },
  set_thinking_level: (command) => answer(command),
};

process.on("SIGTERM", () => process.exit(0));
createInterface({ input: process.stdin })
  .on("line", (line) => {
    const command = line.trim() ? JSON.parse(line) : null;
    if (!isDynamicRecord(command)) return;
    const handler = handlers[String(command.type)];
    if (handler) handler(command);
    else refuse(command, `The fake Pi does not implement ${String(command.type)}.`);
  })
  .on("close", () => process.exit(0));
