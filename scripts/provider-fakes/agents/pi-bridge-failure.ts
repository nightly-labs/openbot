import { appendFileSync, existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { isDynamicRecord, type DynamicRecord as RpcRecord } from "@openbot/contracts/runtime-values";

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

function bridgeServers(): string[] {
  const servers = JSON.parse(process.env.OPENBOT_PI_MCP_SERVERS || "[]");
  if (!Array.isArray(servers)) return [];
  return servers.flatMap((server) =>
    isDynamicRecord(server) && isDynamicRecord(server.config) && server.config.exposure === "direct"
      ? [String(server.name)]
      : [],
  );
}

const marker = process.env.FAKE_FAIL_MARKER ?? "";
const fails = marker !== "" && !existsSync(marker);
if (fails) writeFileSync(marker, "");

function reportBridgeFailure(): void {
  const lines = bridgeServers().map((name) => `  ${name}: failed: fetch failed`);
  log({ event: "notice", servers: lines.length });
  write({
    type: "extension_ui_request",
    id: `notice-${process.pid}`,
    method: "notify",
    message: `MCP servers need attention:\n${lines.join("\n")}\nRun /mcp to fix.`,
    notifyType: "warning",
  });
}

const handlers: Record<string, (command: RpcRecord) => void> = {
  get_state: (command) => answer(command, { sessionFile, isStreaming: false, isCompacting: false }),
  switch_session: (command) => {
    sessionFile = String(command.sessionPath);
    log({ event: "switch_session", sessionFile });
    answer(command, { cancelled: false });
  },
  get_session_stats: (command) => refuse(command, "No stats."),
  set_model: (command) => answer(command),
  set_thinking_level: (command) => answer(command),
  prompt: (command) => {
    log({ event: "prompt", sessionFile });
    answer(command, { disposition: "started" });
    if (fails && process.env.FAKE_NOTICE === "prompt") reportBridgeFailure();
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
if (fails && process.env.FAKE_NOTICE === "start") reportBridgeFailure();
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
