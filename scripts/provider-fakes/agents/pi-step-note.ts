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

function assistant(content: RpcRecord[], stopReason = "stop"): void {
  write({ type: "message_end", message: { role: "assistant", content, stopReason, usage } });
}

function stream(kind: "thinking_delta" | "text_delta", contentIndex: number, text: string): void {
  for (const delta of text.match(/\S+\s*/gu) ?? [])
    write({ type: "message_update", assistantMessageEvent: { type: kind, contentIndex, delta } });
}

function noteThenTool(): void {
  const toolCallId = "call_read";
  const args = { path: "notes.txt" };
  const shells = ["bash", "powershell"].map((name) => ({
    type: "toolCall",
    id: `call_${name}`,
    name,
    arguments: { command: "echo PRIVATE_COMMAND_FIXTURE" },
  }));
  const thinking = "The user wants the notes checked.";
  const note = "Let me check the notes first.";
  stream("thinking_delta", 0, thinking);
  stream("text_delta", 1, note);
  assistant(
    [
      { type: "thinking", thinking },
      { type: "text", text: note },
      { type: "toolCall", id: toolCallId, name: "read", arguments: args },
      ...shells,
    ],
    "toolUse",
  );
  write({ type: "tool_execution_start", toolCallId, toolName: "read", args });
  write({
    type: "tool_execution_end",
    toolCallId,
    toolName: "read",
    args,
    isError: false,
    result: { content: [{ type: "text", text: "Read." }] },
  });
  for (const shell of shells) {
    const call = { toolCallId: shell.id, toolName: shell.name, args: shell.arguments };
    write({ type: "tool_execution_start", ...call });
    write({
      type: "tool_execution_end",
      ...call,
      isError: false,
      result: { content: [{ type: "text", text: "PRIVATE_OUTPUT_FIXTURE" }] },
    });
  }
}

function turn(text: string): void {
  if (text.includes("NOTE-THEN-ANSWER")) {
    noteThenTool();
    stream("text_delta", 0, "Done.");
    assistant([{ type: "text", text: "Done." }]);
  } else if (text.includes("UNENDED-ANSWER")) stream("text_delta", 0, "Partial answer.");
  else {
    stream("text_delta", 0, "Ready.");
    assistant([{ type: "text", text: "Ready." }]);
  }
  write({ type: "agent_settled" });
}

const handlers: Record<string, (command: RpcRecord) => void> = {
  get_state: (command) => answer(command, { sessionFile, isStreaming: false, isCompacting: false }),
  switch_session: (command) => {
    sessionFile = String(command.sessionPath);
    answer(command, { cancelled: false });
  },
  get_session_stats: (command) => answer(command, { tokens: { ...usage } }),
  prompt: (command) => {
    const text = String(command.message ?? "");
    log({ event: "prompt", text });
    if (text.startsWith("/")) {
      answer(command, { disposition: "handled" });
      return;
    }
    answer(command, { disposition: "started" });
    turn(text);
  },
  abort: (command) => answer(command),
  clear_queue: (command) => answer(command, { steering: [], followUp: [] }),
  get_messages: (command) => answer(command, { messages: [] }),
  get_available_models: (command) =>
    answer(command, { models: [{ provider: "openrouter", id: "fake/steps", name: "Fake steps", reasoning: true }] }),
  set_model: (command) => answer(command, { provider: "openrouter", id: "fake/steps" }),
  set_thinking_level: (command) => answer(command),
};

let exited = false;
function exit(): void {
  if (exited) return;
  exited = true;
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
