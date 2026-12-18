import { constants } from "node:fs";
import { open, realpath } from "node:fs/promises";
import { basename, join } from "node:path";
import { isString } from "@openbot/contracts/runtime-values";
import { Effect, Option, Schema } from "effect";
import { isPathInside } from "./path-containment";
import { getRecord, getString } from "./protocol";

const MAX_TURN_BYTES = 512 * 1024;
const decodeLine = Schema.decodeUnknownSync(Schema.fromJsonString(Schema.Unknown));
const decodeTerminalWait = Schema.decodeUnknownOption(Schema.fromJsonString(Schema.Struct({ session_id: Schema.Int })));

function pendingCalls(lines: string[], turnId: string, reason: "stop" | "stall") {
  const calls = new Map<string, string>();
  const waits = new Map<string, string>();
  const cells = new Map<string, string>();
  const terminals = new Map<string, string>();
  let current = false;
  for (const line of lines) {
    if (!current && !line.includes(turnId)) continue;
    if (!line.includes("task_started") && !line.includes("custom_tool_call") && !line.includes("function_call"))
      continue;
    const entry = decodeLine(line);
    const type = getString(entry, "type");
    const item = getRecord(entry, "payload");
    const kind = getString(item, "type");
    if (type === "event_msg" && kind === "task_started") {
      if (current) return;
      current = getString(item, "turn_id") === turnId;
    }
    if (!current || type !== "response_item" || !item) continue;
    const id = getString(item, "call_id");
    if (!id) continue;
    if (kind === "custom_tool_call" && item.name === "exec" && isString(item.input)) {
      calls.set(id, item.input);
    } else if (kind === "function_call" && item.name === "write_stdin" && !item.namespace) {
      const wait = decodeTerminalWait(item.arguments);
      if (Option.isSome(wait)) terminals.set(id, String(wait.value.session_id));
    } else if (kind === "function_call" && item.name === "wait" && isString(item.arguments)) {
      const cell = getString(decodeLine(item.arguments), "cell_id");
      if (cell) waits.set(id, cell);
    } else if (kind === "custom_tool_call_output" || kind === "function_call_output") {
      const output = Array.isArray(item.output) ? getString(item.output[0], "text") : item.output;
      if (reason === "stop" && isString(output) && output.startsWith("aborted by user")) continue;
      terminals.delete(id);
      const waited = waits.get(id);
      waits.delete(id);
      if (!isString(output)) continue;
      const cell = /^Script running with cell ID (\d+)\r?\n/u.exec(output)?.[1];
      if (calls.has(id) && cell) cells.set(cell, id);
      if (waited && !cell) cells.delete(waited);
    }
  }
  const running = new Set(reason === "stop" ? cells.values() : [...waits.values()].map((cell) => cells.get(cell)));
  return {
    terminals: new Set(terminals.values()),
    calls: [...calls].map(([id, input]) => ({ input, running: running.has(id) })),
  };
}

function startsCommand(input: string, command: string): boolean {
  const literals = [JSON.stringify(command)];
  if (!/['\\\r\n]/u.test(command)) literals.push(`'${command}'`);
  for (const match of input.matchAll(/\btools\.exec_command\(\s*\{\s*(?:cmd|"cmd"|'cmd')\s*:\s*/gu)) {
    const value = input.slice(match.index + match[0].length);
    if (literals.some((literal) => value.startsWith(literal) && /^\s*[,}]/u.test(value.slice(literal.length))))
      return true;
  }
  return false;
}

export function sessionWaitTargets(
  home: string,
  path: string,
  threadId: string,
  turnId: string,
  terminals: readonly unknown[],
  candidates: ReadonlyMap<string, string>,
  reason: "stop" | "stall",
) {
  return Effect.tryPromise(async () => {
    const folder = await realpath(join(home, "sessions"));
    const file = await realpath(path);
    if (!isPathInside(folder, file) || !basename(file).endsWith(`-${threadId}.jsonl`)) return [];
    const handle = await open(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    try {
      const info = await handle.stat();
      if (!info.isFile()) return [];
      const length = Math.min(info.size, MAX_TURN_BYTES);
      const buffer = Buffer.alloc(length);
      const { bytesRead } = await handle.read(buffer, 0, length, info.size - length);
      if (bytesRead !== length) return [];
      const lines = buffer.toString("utf8").split("\n");
      if (length < info.size) lines.shift();
      const pending = pendingCalls(lines, turnId, reason);
      if (!pending) return [];
      const targets: string[] = [];
      for (const terminal of terminals) {
        const id = getString(terminal, "itemId");
        const session = getString(terminal, "processId");
        if (!id || !session || candidates.get(id) !== session) continue;
        if (pending.terminals.has(session)) {
          targets.push(session);
          continue;
        }
        const command = getString(terminal, "command");
        if (!id.startsWith("exec-") || !command) continue;
        if (terminals.filter((other) => getString(other, "command") === command).length !== 1) continue;
        const matches = pending.calls.filter((call) => startsCommand(call.input, command));
        if (matches.length === 1 && matches[0]?.running) targets.push(session);
      }
      return targets;
    } finally {
      await handle.close();
    }
  }).pipe(Effect.orElseSucceed(() => []));
}
