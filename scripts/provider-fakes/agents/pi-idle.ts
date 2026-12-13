import { spawn } from "node:child_process";
import { appendFileSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { isDynamicRecord, type DynamicRecord as RpcRecord } from "@openbot/contracts/runtime-values";
import { PI_MCP_SERVER_VARIABLE } from "../../../src/backend/pi-mcp-names";

const BACKGROUND_PROMPT = "start background work";

const sessionArgument = process.argv.indexOf("--session");
let sessionFile =
  sessionArgument >= 0
    ? String(process.argv[sessionArgument + 1])
    : join(process.env.FAKE_DIR ?? process.cwd(), `pi-${process.pid}.jsonl`);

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

const handlers: Record<string, (command: RpcRecord) => void> = {
  get_state: (command) => answer(command, { sessionFile, isStreaming: false, isCompacting: false }),
  switch_session: (command) => {
    sessionFile = String(command.sessionPath);
    log({ event: "switch_session", sessionFile });
    answer(command, { cancelled: false });
  },
  get_session_stats: (command) => refuse(command, "No stats."),
  prompt: (command) => {
    log({ event: "prompt", sessionFile });
    if (String(command.message).includes(BACKGROUND_PROMPT)) startBackgroundWork();
    answer(command, { disposition: "started" });
    write({
      type: "message_end",
      message: { role: "assistant", content: [{ type: "text", text: "done" }], stopReason: "stop" },
    });
    write({ type: "agent_settled" });
  },
  abort: (command) => answer(command),
};

function startBackgroundWork(): void {
  const marker = join(process.env.FAKE_DIR ?? process.cwd(), "background-work");
  const work = spawn("sh", ["-c", 'while [ -e "$0" ]; do sleep 0.1; done', marker], { stdio: "ignore" });
  work.once("exit", () => {
    log({ event: "background_end", sessionFile });
    write({ type: "agent_start" });
    write({
      type: "message_end",
      message: { role: "assistant", content: [{ type: "text", text: "background work done" }], stopReason: "stop" },
    });
    write({ type: "agent_settled" });
  });
}

spawn("sleep", ["600"], { env: { ...process.env, [PI_MCP_SERVER_VARIABLE]: "1" }, stdio: "ignore" });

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
