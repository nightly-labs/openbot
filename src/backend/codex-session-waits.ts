import { constants } from "node:fs";
import { open, realpath } from "node:fs/promises";
import { basename, join } from "node:path";
import { isString } from "@openbot/contracts/runtime-values";
import { parse } from "acorn";
import { simple } from "acorn-walk";
import { Effect, Option, Result, Schema } from "effect";
import { isPathInside } from "./path-containment";
import { getRecord, getString } from "./protocol";

const MAX_TURN_BYTES = 512 * 1024;
const decodeLine = Schema.decodeUnknownOption(Schema.fromJsonString(Schema.Unknown));
const decodeTerminalWait = Schema.decodeUnknownOption(Schema.fromJsonString(Schema.Struct({ session_id: Schema.Int })));

type WaitReason = "stop" | "stall" | "steer";

function cellTargets(input: string) {
  const commands = new Set<string>();
  const sessions = new Set<string>();
  const tree = parse(input, { ecmaVersion: "latest", sourceType: "module", allowReturnOutsideFunction: true });
  simple(tree, {
    CallExpression({ callee, arguments: args }) {
      if (
        callee.type !== "MemberExpression" ||
        callee.computed ||
        callee.object.type !== "Identifier" ||
        callee.object.name !== "tools" ||
        callee.property.type !== "Identifier"
      )
        return;
      const method = callee.property.name;
      const arg = args[0];
      if ((method !== "exec_command" && method !== "write_stdin") || arg?.type !== "ObjectExpression") return;
      const field = method === "exec_command" ? "cmd" : "session_id";
      for (const prop of arg.properties.toReversed()) {
        if (prop.type !== "Property" || prop.computed) return;
        const key =
          prop.key.type === "Identifier" ? prop.key.name : prop.key.type === "Literal" ? prop.key.value : null;
        if (key !== field) continue;
        const value = prop.value;
        if (method === "write_stdin") {
          if (value.type === "Literal" && typeof value.value === "number") sessions.add(String(value.value));
        } else if (value.type === "Literal" && isString(value.value)) commands.add(value.value);
        else if (value.type === "TemplateLiteral" && !value.expressions.length && value.quasis[0]?.value.cooked)
          commands.add(value.quasis[0].value.cooked);
        return;
      }
    },
  });
  return { commands, sessions };
}

function pendingCalls(lines: string[], turnId: string, reason: WaitReason) {
  const calls = new Map<string, string>();
  const open = new Set<string>();
  const waits = new Map<string, string>();
  const cells = new Map<string, string>();
  const terminals = new Map<string, string>();
  const entries = lines
    .filter((line) => /task_started|token_usage_record|custom_tool_call|function_call/u.test(line))
    .flatMap((line) => Option.toArray(decodeLine(line)));
  const start = entries.findLastIndex(
    (entry) =>
      getString(entry, "type") === "event_msg" && getString(getRecord(entry, "payload"), "type") === "task_started",
  );
  const marker =
    start >= 0 ? entries[start] : entries.findLast((entry) => getString(entry, "type") === "token_usage_record");
  if (getString(getRecord(marker, "payload"), "turn_id") !== turnId) return;
  for (const entry of entries.slice(start + 1)) {
    const type = getString(entry, "type");
    const item = getRecord(entry, "payload");
    const kind = getString(item, "type");
    if (type !== "response_item" || !item) continue;
    const id = getString(item, "call_id");
    if (!id) continue;
    if (kind === "custom_tool_call" && item.name === "exec" && isString(item.input)) {
      calls.set(id, item.input);
      open.add(id);
    } else if (kind === "function_call" && item.name === "write_stdin" && !item.namespace) {
      const wait = decodeTerminalWait(item.arguments);
      if (Option.isSome(wait)) terminals.set(id, String(wait.value.session_id));
    } else if (kind === "function_call" && item.name === "wait" && isString(item.arguments)) {
      const cell = getString(Option.getOrNull(decodeLine(item.arguments)), "cell_id");
      if (cell) waits.set(id, cell);
    } else if (kind === "custom_tool_call_output" || kind === "function_call_output") {
      const output = Array.isArray(item.output) ? getString(item.output[0], "text") : item.output;
      if (reason === "stop" && isString(output) && output.startsWith("aborted by user")) continue;
      terminals.delete(id);
      open.delete(id);
      const waited = waits.get(id);
      waits.delete(id);
      if (!isString(output)) continue;
      const cell = /^Script running with cell ID (\d+)\r?\n/u.exec(output)?.[1];
      if (calls.has(id) && cell) cells.set(cell, id);
      if (waited && !cell) cells.delete(waited);
    }
  }
  const selected = new Set(terminals.values());
  const commands = new Set<string>();
  if (reason !== "steer") {
    const waiting = new Set(waits.values());
    for (const [cell, call] of cells) {
      if (reason === "stop" || waiting.has(cell)) open.add(call);
    }
    const seen = new Set<string>();
    for (const [id, input] of calls) {
      const targets = Result.try(() => cellTargets(input));
      if (Result.isFailure(targets)) continue;
      const running = open.has(id);
      if (running) for (const session of targets.success.sessions) selected.add(session);
      for (const command of targets.success.commands) {
        if (seen.has(command)) commands.delete(command);
        else if (running) commands.add(command);
        seen.add(command);
      }
    }
  }
  return { terminals: selected, commands };
}

export function sessionWaitTargets(
  home: string,
  path: string,
  threadId: string,
  turnId: string,
  terminals: readonly unknown[],
  candidates: ReadonlyMap<string, string>,
  reason: WaitReason,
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
        if (pending.commands.has(command)) targets.push(session);
      }
      return targets;
    } finally {
      await handle.close();
    }
  }).pipe(Effect.orElseSucceed(() => []));
}
