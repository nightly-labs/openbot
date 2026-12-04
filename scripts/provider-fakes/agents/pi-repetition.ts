import { appendFileSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { isDynamicRecord, type DynamicRecord as RpcRecord } from "@openbot/contracts/runtime-values";

if (process.argv.includes("--version")) {
  process.stdout.write("1.6.0\n");
  process.exit(0);
}

let sessionFile = join(process.env.FAKE_DIR ?? process.cwd(), `pi-${process.pid}.jsonl`);
const usage = { input: 1, output: 1, cacheRead: 0, cacheWrite: 0 };
const LOOP_CHUNK =
  '<tool_call>{"name":"openbot_send_message","arguments":{"to":"Ada","text":"Here is the result of the task."}}</tool_call>\n';
const LOOP_GIVE_UP_CHARACTERS = 400_000;
const TABLE_ROWS = 1_500;

let streaming: NodeJS.Timeout | null = null;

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

function delta(text: string): void {
  write({ type: "message_update", assistantMessageEvent: { type: "text_delta", contentIndex: 0, delta: text } });
}

function finishMessage(text: string, stopReason = "stop"): void {
  write({ type: "message_end", message: { role: "assistant", content: [{ type: "text", text }], stopReason, usage } });
  write({ type: "agent_settled" });
}

function streamLoop(): void {
  let sent = "";
  streaming = setInterval(() => {
    const part = LOOP_CHUNK.repeat(2);
    sent += part;
    delta(part);
    if (sent.length < LOOP_GIVE_UP_CHARACTERS) return;
    stopStreaming();
    log({ event: "loop_not_stopped", characters: sent.length });
    finishMessage(sent);
  }, 5);
}

function stopStreaming(): boolean {
  if (!streaming) return false;
  clearInterval(streaming);
  streaming = null;
  return true;
}

function table(): string {
  const rows = ["| Row | Item | Code | State |", "| --- | --- | --- | --- |"];
  for (let row = 1; row <= TABLE_ROWS; row++) rows.push(`| ${row} | item-${row} | ${(row * 7919) % 10007} | ok |`);
  return `${rows.join("\n")}\n`;
}

function records(): string {
  return `${JSON.stringify(
    Array.from({ length: 400 }, (_, id) => ({ id, status: "active", region: "us-east-1", tier: "standard" })),
    null,
    2,
  )}\n`;
}

function services(): string {
  return Array.from(
    { length: 400 },
    (_, index) =>
      `- name: svc-${index}\n  image: registry.example.com/team/service:latest\n  replicas: 1\n  restartPolicy: Always\n`,
  ).join("");
}

function reply(text: string): string {
  if (text.includes("TABLE")) return table();
  if (text.includes("JSON")) return records();
  if (text.includes("YAML")) return services();
  return "Done.";
}

function turn(text: string): void {
  if (text.includes("LOOP")) {
    streamLoop();
    return;
  }
  const answer = reply(text);
  for (let start = 0; start < answer.length; start += 2_000) delta(answer.slice(start, start + 2_000));
  finishMessage(answer);
}

const handlers: Record<string, (command: RpcRecord) => void> = {
  get_state: (command) => answer(command, { sessionFile, isStreaming: streaming !== null, isCompacting: false }),
  switch_session: (command) => {
    sessionFile = String(command.sessionPath);
    answer(command, { cancelled: false });
  },
  get_session_stats: (command) => answer(command, { tokens: { ...usage } }),
  prompt: (command) => {
    const text = String(command.message ?? "");
    log({ event: "prompt", text, sessionFile });
    answer(command, { disposition: "started" });
    turn(text);
  },
  abort: (command) => {
    const stopped = stopStreaming();
    log({ event: "abort", stopped });
    answer(command);
    if (stopped) finishMessage("", "aborted");
  },
  clear_queue: (command) => answer(command, { steering: [], followUp: [] }),
  get_messages: (command) => answer(command, { messages: [] }),
  get_available_models: (command) =>
    answer(command, { models: [{ provider: "openrouter", id: "fake/loop", name: "Fake loop", reasoning: true }] }),
  set_model: (command) => answer(command, { provider: "openrouter", id: "fake/loop" }),
  set_thinking_level: (command) => answer(command),
};

let exited = false;
function exit(): void {
  if (exited) return;
  exited = true;
  stopStreaming();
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
