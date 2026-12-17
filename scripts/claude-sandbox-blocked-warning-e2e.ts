import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { defaultProviderModel } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n";
import { ClaudeAgentClient } from "../src/backend/claude-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { getRecord, getString } from "../src/backend/protocol";

const OUT = resolve(import.meta.dirname, "../.openbot-build/claude-sandbox-blocked-warning-e2e");
const MODEL = defaultProviderModel("claude");
const VERSION = "2.1.348";
const BWRAP_FAILURE = "bwrap: Failed to make / slave: Operation not permitted";
const CLAUDE_SANDBOX_NOTE =
  "The sandbox couldn't start, so this command didn't run. Bubblewrap, which the sandbox needs, fails to start.";
const QUOTED_LOG = `build log:\nold run said ${BWRAP_FAILURE}\nok`;

const STAND_IN_CLAUDE = `#!${process.execPath}
const { randomUUID } = require("node:crypto");
if (process.argv.includes("--version")) {
  process.stdout.write(${JSON.stringify(`${VERSION} (Claude Code)\n`)});
  process.exit(0);
}
const args = process.argv.slice(2);
const option = (name) => {
  const index = args.findIndex((arg) => arg === name || arg.startsWith(name + "="));
  if (index < 0) return null;
  return args[index] === name ? (args[index + 1] ?? null) : args[index].slice(name.length + 1);
};
const sessionId = option("--resume") ?? option("--session-id") ?? randomUUID();
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const frame = (message) => ({ ...message, parent_tool_use_id: null, session_id: sessionId });
const assistant = (message, content, stopReason) => {
  const uuid = randomUUID();
  write(frame({ type: "assistant", uuid, user_message_uuid: message.uuid, message: { id: "msg_" + uuid, type: "message",
    role: "assistant", model: ${JSON.stringify(MODEL)}, content, stop_reason: stopReason, usage: { input_tokens: 1, output_tokens: 1 } } }));
};
const bash = (message, index, output) => {
  const id = "toolu_bash_" + index;
  assistant(message, [{ type: "tool_use", id, name: "Bash", input: { command: "grep -n root notes.txt" } }], "tool_use");
  write(frame({ type: "user", uuid: randomUUID(), message: { role: "user",
    content: [{ type: "tool_result", tool_use_id: id, is_error: false, content: output }] } }));
};
const turn = (message) => {
  const text = JSON.stringify(message.message);
  const output = text.includes("quoted-log") ? ${JSON.stringify(QUOTED_LOG)}
    : text.includes("plain-output") ? "3:root line"
    : ${JSON.stringify(`${BWRAP_FAILURE}\n${CLAUDE_SANDBOX_NOTE}`)};
  bash(message, 1, output);
  bash(message, 2, output);
  assistant(message, [{ type: "text", text: "Done." }], "end_turn");
  write(frame({ type: "result", subtype: "success", is_error: false, result: "Done.", uuid: randomUUID(), duration_ms: 1,
    duration_api_ms: 1, num_turns: 1, total_cost_usd: 0, usage: { input_tokens: 1, output_tokens: 1 }, permission_denials: [],
    user_message_uuid: message.uuid, user_message_uuids: [message.uuid], terminal_reason: "completed" }));
};
let buffer = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  let newline = buffer.indexOf("\\n");
  while (newline >= 0) {
    const line = buffer.slice(0, newline).trim();
    buffer = buffer.slice(newline + 1);
    newline = buffer.indexOf("\\n");
    if (!line) continue;
    const message = JSON.parse(line);
    if (message.type === "control_request")
      write({ type: "control_response", response: { subtype: "success", request_id: message.request_id, response: {} } });
    else if (message.type === "user") turn(message);
  }
});
process.stdin.on("end", () => process.exit(0));
`;

const root = await mkdtemp(join(tmpdir(), "openbot-claude-sandbox-blocked-"));
const workspace = join(root, "workspace");
await mkdir(workspace, { recursive: true });
const claudeExecutable = join(root, "claude");
await writeFile(claudeExecutable, STAND_IN_CLAUDE, { mode: 0o755 });

const client = new ClaudeAgentClient({ executable: claudeExecutable, version: VERSION });
const warnings = new Map<string, string[]>();
const completed = new Map<string, () => void>();
client.on("notification", (notification) => {
  const threadId = getString(notification.params, "threadId");
  if (!threadId) return;
  if (notification.method === "warning")
    warnings.set(threadId, [...(warnings.get(threadId) ?? []), getString(notification.params, "message") ?? ""]);
  if (notification.method === "turn/completed") completed.get(threadId)?.();
});
client.start();

const runTurn = async (workspaceOnly: boolean, prompt: string) => {
  const threadId = await runCauseEffect(
    client.request(
      "thread/start",
      { cwd: workspace, model: MODEL, workspaceOnly, persistSession: false, ephemeral: false },
      (value) => {
        const id = getString(getRecord(value, "thread"), "id");
        if (!id) throw new Error("thread/start returned no thread id.");
        return id;
      },
    ),
  );
  const done = new Promise<void>((resolveDone) => completed.set(threadId, resolveDone));
  await runCauseEffect(
    client.request("turn/start", { threadId, input: [{ type: "text", text: prompt }] }, (value) => value),
  );
  await done;
  return warnings.get(threadId) ?? [];
};

const blockedWorkspaceOnly = await runTurn(true, "Run the blocked command.");
const blockedFullAccess = await runTurn(false, "Run the blocked command.");
const plainWorkspaceOnly = await runTurn(true, "Run the plain-output command.");
const quotedWorkspaceOnly = await runTurn(true, "Run the quoted-log command.");
await runCauseEffect(client.stop());
await rm(root, { recursive: true, force: true });

const expected = sourceText("error.agent.claudeSandboxBlocked");
const checks = {
  workspaceOnlyShowsOneWarning: blockedWorkspaceOnly.length === 1 && blockedWorkspaceOnly[0] === expected,
  fullAccessShowsNoWarning: !blockedFullAccess.includes(expected),
  plainOutputShowsNoWarning: !plainWorkspaceOnly.includes(expected),
  quotedLineInsideOutputShowsNoWarning: !quotedWorkspaceOnly.includes(expected),
};
const report = { blockedWorkspaceOnly, blockedFullAccess, plainWorkspaceOnly, quotedWorkspaceOnly, checks };
await mkdir(OUT, { recursive: true });
await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
const failed = Object.entries(checks).filter(([, passed]) => !passed);
if (failed.length) {
  process.stderr.write(`Failed checks: ${failed.map(([name]) => name).join(", ")}\n`);
  process.exit(1);
}
process.exit(0);
