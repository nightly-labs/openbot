import { appendFileSync, readFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { isDynamicRecord, type DynamicRecord as RpcRecord } from "@openbot/contracts/runtime-values";

function log(event: string): void {
  const file = process.env.FAKE_LOG;
  if (file) appendFileSync(file, `${JSON.stringify({ event })}\n`);
}

if (process.argv.includes("--version")) {
  process.stdout.write("1.7.0\n");
  process.exit(0);
}
if (process.argv.includes("update")) {
  log("catalog-update");
  process.exit(0);
}

function answer(command: RpcRecord, data: RpcRecord = {}): void {
  process.stdout.write(
    `${JSON.stringify({ type: "response", id: command.id, command: command.type, success: true, data })}\n`,
  );
}

function thinkingLevelMap(): RpcRecord {
  const file = process.env.FAKE_CONTROL;
  const control = file ? JSON.parse(readFileSync(file, "utf8")) : null;
  return isDynamicRecord(control) && isDynamicRecord(control.thinkingLevelMap) ? control.thinkingLevelMap : {};
}

const handlers: Record<string, (command: RpcRecord) => void> = {
  get_state: (command) => answer(command, { isStreaming: false, isCompacting: false, thinkingLevel: "medium" }),
  get_available_models: (command) => {
    log("model-list");
    answer(command, {
      models: [
        {
          provider: "anthropic",
          id: "claude-opus-5-5",
          name: "Claude Opus 5.5",
          reasoning: true,
          thinkingLevelMap: thinkingLevelMap(),
        },
      ],
    });
  },
};

process.on("SIGTERM", () => process.exit(0));
createInterface({ input: process.stdin })
  .on("line", (line) => {
    const command = line.trim() ? JSON.parse(line) : null;
    if (!isDynamicRecord(command)) return;
    handlers[String(command.type)]?.(command);
  })
  .on("close", () => process.exit(0));
