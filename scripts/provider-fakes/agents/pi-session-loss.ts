import { appendFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { isDynamicRecord, type DynamicRecord as RpcRecord } from "@openbot/contracts/runtime-values";

const sessionArgument = process.argv.indexOf("--session");
const sessionDirectory = process.env.FAKE_SESSIONS ?? process.cwd();
let sessionFile =
  sessionArgument >= 0 ? String(process.argv[sessionArgument + 1]) : join(sessionDirectory, `pi-${process.pid}.jsonl`);
let saved = sessionArgument >= 0;
mkdirSync(sessionDirectory, { recursive: true });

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

function persist(command: RpcRecord, entry: RpcRecord): boolean {
  const forcedRefusal = process.env.FAKE_REFUSE_FLAG;
  if (forcedRefusal && existsSync(forcedRefusal)) {
    refuse(command, "ENOENT: no such file or directory, open");
    return false;
  }
  if (!saved) return true;
  try {
    appendFileSync(sessionFile, `${JSON.stringify(entry)}\n`);
    return true;
  } catch (error) {
    const missing = error instanceof Error && "code" in error && error.code === "ENOENT";
    refuse(command, missing ? "ENOENT: no such file or directory, open" : String(error));
    return false;
  }
}

const handlers: Record<string, (command: RpcRecord) => void> = {
  get_state: (command) => answer(command, { sessionFile, isStreaming: false, isCompacting: false }),
  switch_session: (command) => {
    sessionFile = String(command.sessionPath);
    saved = true;
    log({ event: "switch_session", sessionFile });
    answer(command, { cancelled: false });
  },
  set_model: (command) => {
    log({ event: "set_model", sessionFile });
    if (persist(command, { type: "model_change", modelId: command.modelId })) answer(command, {});
  },
  set_thinking_level: (command) => {
    if (persist(command, { type: "thinking_level_change", level: command.level })) answer(command);
  },
  get_session_stats: (command) => refuse(command, "No stats."),
  prompt: (command) => {
    log({ event: "prompt", sessionFile });
    if (!saved) {
      writeFileSync(sessionFile, `${JSON.stringify({ type: "session" })}\n`);
      saved = true;
    }
    answer(command, { disposition: "started" });
    write({
      type: "message_end",
      message: { role: "assistant", content: [{ type: "text", text: "done" }], stopReason: "stop" },
    });
    write({ type: "agent_settled" });
  },
  abort: (command) => answer(command),
};

let exited = false;
function exit(reason: string): void {
  if (exited) return;
  exited = true;
  log({ event: "exit", reason, sessionFile });
  process.exit(0);
}

log({ event: "start", sessionFile });
process.on("SIGTERM", () => exit("SIGTERM"));
createInterface({ input: process.stdin })
  .on("line", (line) => {
    const command = line.trim() ? JSON.parse(line) : null;
    if (!isDynamicRecord(command)) return;
    const handler = handlers[String(command.type)];
    if (handler) handler(command);
    else refuse(command, `The fake Pi does not implement ${String(command.type)}.`);
  })
  .on("close", () => exit("stdin"));
