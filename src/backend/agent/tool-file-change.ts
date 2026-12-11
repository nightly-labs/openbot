import {
  CONVERSATION_FILE_CHANGE_PATCH_LIMIT,
  CONVERSATION_FILE_CHANGE_PATH_LIMIT,
  type ConversationFileChange,
  isConversationFileChange,
} from "@openbot/contracts/ipc";
import type { DynamicRecord } from "@openbot/contracts/runtime-values";
import { getArray, getRecord, getString, isRecord, type ThreadItem } from "../protocol";

const CONTEXT_LINES = 3;
const MAX_DIFF_LINES = 600;
const MAX_EDITS = 50;
const OMITTED_MARK = "…";

const PATH_KEYS = ["file_path", "filePath", "path", "notebook_path", "notebookPath"] as const;
const OLD_KEYS = ["old_string", "oldString", "old_text", "oldText"] as const;
const NEW_KEYS = ["new_string", "newString", "new_text", "newText"] as const;

interface LineEdit {
  oldText: string;
  newText: string;
}

/** Reads a bounded file change out of a finished tool item, when the provider exposed one. */
export function fileChangeFromToolItem(item: ThreadItem): ConversationFileChange | null {
  if (isConversationFileChange(item.fileChange)) return item.fileChange;
  if (item.type !== "toolCall" && item.type !== "mcpToolCall") return null;
  const name = getString(item, "name") ?? getString(item, "tool") ?? "";
  const kind = getString(item, "toolKind") ?? "";
  const argumentsValue = item.arguments ?? getRecord(item, "input") ?? getRecord(item, "args");
  const args = recordFromArguments(argumentsValue, name, kind);
  return args ? fileChangeFromArguments(name, kind, args) : null;
}

/** Builds a compact unified diff from a known before/after pair. */
export function buildFileChange(path: string, oldText: string | null, newText: string): ConversationFileChange | null {
  const displayPath = cleanPath(path);
  if (!displayPath) return null;
  const before = oldText === null ? [] : diffLines(oldText);
  const after = diffLines(newText);
  const ops = oldText === null ? after.map((line) => ({ kind: "add" as const, line })) : diffOps(before, after);
  if (ops.every((op) => op.kind === "same")) return null;
  return renderChange(displayPath, ops, oldText === null);
}

export function fileChangeFromArguments(
  toolName: string,
  toolKind: string,
  args: DynamicRecord,
): ConversationFileChange | null {
  const path = firstString(args, PATH_KEYS);
  if (!path) return null;
  const edits = parseEdits(args);
  if (edits.length > 1) return buildCombinedFileChange(path, edits);
  if (edits.length === 1) return buildFileChange(path, edits[0]?.oldText ?? "", edits[0]?.newText ?? "");
  const content = firstString(args, ["content", "new_content", "newContent"]);
  if (content !== null && isWriteTool(toolName, toolKind)) return buildFileChange(path, null, content);
  return null;
}

function isWriteTool(name: string, kind: string): boolean {
  return /(?:^|[^a-z])(write|create|save|overwrite)(?:[^a-z]|$)/iu.test(`${name} ${kind}`);
}

function parseEdits(args: DynamicRecord): LineEdit[] {
  const raw = getArray(args, "edits");
  const candidates = raw.length > 0 ? raw : [args];
  const edits: LineEdit[] = [];
  for (const candidate of candidates.slice(0, MAX_EDITS)) {
    if (!isRecord(candidate)) continue;
    const oldText = firstString(candidate, OLD_KEYS);
    const newText = firstString(candidate, NEW_KEYS);
    if (oldText !== null && newText !== null) edits.push({ oldText, newText });
  }
  return edits;
}

function buildCombinedFileChange(path: string, edits: readonly LineEdit[]): ConversationFileChange | null {
  const displayPath = cleanPath(path);
  if (!displayPath) return null;
  const bodies: string[] = [];
  let added = 0;
  let removed = 0;
  for (const edit of edits) {
    const change = buildFileChange(displayPath, edit.oldText, edit.newText);
    if (!change) continue;
    bodies.push(change.patch.split("\n").slice(2).join("\n"));
    added += change.added;
    removed += change.removed;
  }
  if (bodies.length === 0) return null;
  const headerPath = displayPath.replace(/^\/+/u, "").replaceAll("\\", "/");
  return {
    path: displayPath,
    patch: boundPatch(`--- a/${headerPath}\n+++ b/${headerPath}\n${bodies.join("\n")}`),
    added,
    removed,
  };
}

function cleanPath(path: string): string | null {
  const trimmed = path.trim().replace(/^file:\/\//u, "");
  return trimmed ? trimmed.slice(0, CONVERSATION_FILE_CHANGE_PATH_LIMIT) : null;
}

function recordFromArguments(value: unknown, name: string, kind: string): DynamicRecord | null {
  if (isRecord(value)) return value;
  if (typeof value !== "string" || !/edit|write|create|save|patch|replace|apply/iu.test(`${name} ${kind}`)) {
    return null;
  }
  try {
    const parsed = JSON.parse(value);
    return isRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function firstString(record: DynamicRecord, keys: readonly string[]): string | null {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string") return value;
  }
  return null;
}

type DiffOp = { kind: "same" | "add" | "remove"; line: string };

function diffLines(text: string): string[] {
  const lines = text.replace(/\r\n?/gu, "\n").split("\n");
  if (lines.at(-1) === "") lines.pop();
  return lines;
}

function diffOps(before: readonly string[], after: readonly string[]): DiffOp[] {
  const left = before.slice(0, MAX_DIFF_LINES);
  const right = after.slice(0, MAX_DIFF_LINES);
  const rows = left.length + 1;
  const columns = right.length + 1;
  const lengths = new Uint32Array(rows * columns);
  for (let i = left.length - 1; i >= 0; i -= 1) {
    for (let j = right.length - 1; j >= 0; j -= 1) {
      lengths[i * columns + j] =
        left[i] === right[j]
          ? (lengths[(i + 1) * columns + j + 1] ?? 0) + 1
          : Math.max(lengths[(i + 1) * columns + j] ?? 0, lengths[i * columns + j + 1] ?? 0);
    }
  }
  const ops: DiffOp[] = [];
  let i = 0;
  let j = 0;
  while (i < left.length && j < right.length) {
    if (left[i] === right[j]) {
      ops.push({ kind: "same", line: left[i] ?? "" });
      i += 1;
      j += 1;
    } else if ((lengths[(i + 1) * columns + j] ?? 0) >= (lengths[i * columns + j + 1] ?? 0)) {
      ops.push({ kind: "remove", line: left[i] ?? "" });
      i += 1;
    } else {
      ops.push({ kind: "add", line: right[j] ?? "" });
      j += 1;
    }
  }
  for (; i < left.length; i += 1) ops.push({ kind: "remove", line: left[i] ?? "" });
  for (; j < right.length; j += 1) ops.push({ kind: "add", line: right[j] ?? "" });
  if (before.length > MAX_DIFF_LINES || after.length > MAX_DIFF_LINES) ops.push({ kind: "same", line: OMITTED_MARK });
  return ops;
}

function renderChange(path: string, ops: readonly DiffOp[], created: boolean): ConversationFileChange | null {
  const changed = ops.flatMap((op, index) => (op.kind === "same" ? [] : [index]));
  if (changed.length === 0) return null;
  const hunks: string[] = [];
  let start = Math.max(0, (changed[0] ?? 0) - CONTEXT_LINES);
  let end = Math.min(ops.length, (changed[0] ?? 0) + CONTEXT_LINES + 1);
  for (const index of changed.slice(1)) {
    if (index - end <= CONTEXT_LINES * 2) end = Math.min(ops.length, index + CONTEXT_LINES + 1);
    else {
      hunks.push(renderHunk(ops.slice(start, end)));
      start = Math.max(0, index - CONTEXT_LINES);
      end = Math.min(ops.length, index + CONTEXT_LINES + 1);
    }
  }
  hunks.push(renderHunk(ops.slice(start, end)));
  const body = hunks.join("\n");
  const headerPath = path.replace(/^\/+/u, "").replaceAll("\\", "/");
  const patch = boundPatch(`--- ${created ? "/dev/null" : `a/${headerPath}`}\n+++ b/${headerPath}\n${body}`);
  return {
    path,
    patch,
    added: ops.filter((op) => op.kind === "add").length,
    removed: ops.filter((op) => op.kind === "remove").length,
  };
}

function renderHunk(ops: readonly DiffOp[]): string {
  return ["@@", ...ops.map((op) => `${op.kind === "add" ? "+" : op.kind === "remove" ? "-" : " "}${op.line}`)].join(
    "\n",
  );
}

function boundPatch(patch: string): string {
  if (patch.length <= CONVERSATION_FILE_CHANGE_PATCH_LIMIT) return patch;
  const cut = patch.slice(0, CONVERSATION_FILE_CHANGE_PATCH_LIMIT - OMITTED_MARK.length);
  const lineEnd = cut.lastIndexOf("\n");
  return `${lineEnd === -1 ? cut : cut.slice(0, lineEnd)}\n${OMITTED_MARK}`;
}
