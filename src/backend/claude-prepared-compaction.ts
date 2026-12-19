import { createReadStream } from "node:fs";
import type { DynamicRecord } from "@openbot/contracts/runtime-values";
import { getArray, getString, isRecord } from "./protocol";

export const CLAUDE_COMPACTION_TITLE = "OpenBot (background compaction)";

type Entry = DynamicRecord;

const CHAIN_TYPES: ReadonlySet<string> = new Set(["user", "assistant", "attachment", "system"]);

function uuidOf(entry: Entry): string | undefined {
  return typeof entry.uuid === "string" ? entry.uuid : undefined;
}

function isChainEntry(entry: Entry): boolean {
  return (
    uuidOf(entry) !== undefined &&
    typeof entry.type === "string" &&
    CHAIN_TYPES.has(entry.type) &&
    entry.isSidechain !== true
  );
}

function isCompactionEntry(entry: Entry): boolean {
  return (entry.type === "system" && entry.subtype === "compact_boundary") || entry.isCompactSummary === true;
}

function isCompletedEntry(entry: Entry): boolean {
  if (entry.type === "user")
    return getArray(entry.message, "content").some((block) => getString(block, "type") === "tool_result");
  const stopReason = getString(entry.message, "stop_reason");
  return entry.type === "assistant" && stopReason !== null && stopReason !== "tool_use";
}

function blockIds(entry: Entry, type: "tool_use" | "tool_result"): string[] {
  return getArray(entry.message, "content").flatMap((block) => {
    const id = getString(block, type === "tool_use" ? "id" : "tool_use_id");
    return getString(block, "type") === type && id !== null ? [id] : [];
  });
}

function messageIdOf(entry: Entry): string | undefined {
  const id = getString(entry.message, "id");
  return entry.type === "assistant" && id !== null ? id : undefined;
}

interface TranscriptLine {
  text: string;
  offset: number;
  end: number;
  complete: boolean;
}

const NEWLINE = 0x0a;
const LINES_PER_YIELD = 256;

async function* transcriptLines(file: string, start: number): AsyncGenerator<TranscriptLine> {
  const input = createReadStream(file, { start });
  let pending: Buffer[] = [];
  let offset = start;
  let read = 0;
  try {
    for await (const chunk of input) {
      if (!Buffer.isBuffer(chunk)) continue;
      let from = 0;
      for (let newline = chunk.indexOf(NEWLINE); newline >= 0; newline = chunk.indexOf(NEWLINE, from)) {
        const piece = chunk.subarray(from, newline);
        const line = pending.length === 0 ? piece : Buffer.concat([...pending, piece]);
        pending = [];
        const end = offset + line.length + 1;
        yield { text: line.toString("utf8"), offset, end, complete: true };
        offset = end;
        from = newline + 1;
        read += 1;
        if (read % LINES_PER_YIELD === 0) await new Promise<void>((resume) => setImmediate(resume));
      }
      if (from < chunk.length) pending.push(chunk.subarray(from));
    }
    if (pending.length > 0) {
      const line = Buffer.concat(pending);
      yield { text: line.toString("utf8"), offset, end: offset + line.length, complete: false };
    }
  } finally {
    input.destroy();
  }
}

interface TranscriptEntry {
  entry: Entry;
  offset: number;
  end: number;
  complete: boolean;
}

async function* transcriptEntries(file: string, start: number, live: boolean): AsyncGenerator<TranscriptEntry | null> {
  for await (const line of transcriptLines(file, start)) {
    if (line.text.trim() === "") continue;
    let entry: unknown;
    try {
      entry = JSON.parse(line.text);
    } catch {
      if (live && !line.complete) return;
      yield null;
      return;
    }
    if (!isRecord(entry)) {
      yield null;
      return;
    }
    yield { entry, offset: line.offset, end: line.end, complete: line.complete };
  }
}

export async function readClaudeTranscript(
  file: string,
  start = 0,
  live = false,
): Promise<{ entry: Entry; offset: number }[] | null> {
  const entries: { entry: Entry; offset: number }[] = [];
  for await (const read of transcriptEntries(file, start, live)) {
    if (read === null) return null;
    entries.push({ entry: read.entry, offset: read.offset });
  }
  return entries;
}

function activeChain(entries: readonly Entry[]): Entry[] | null {
  const byUuid = new Map<string, Entry>();
  let head: Entry | undefined;
  for (const entry of entries) {
    const uuid = uuidOf(entry);
    if (uuid === undefined || entry.isSidechain === true) continue;
    byUuid.set(uuid, entry);
    if (isChainEntry(entry)) head = entry;
  }
  const chain: Entry[] = [];
  let steps = 0;
  for (let entry = head; entry !== undefined; ) {
    if (isChainEntry(entry)) chain.push(entry);
    steps += 1;
    if (steps > byUuid.size) return null;
    const parent = entry.parentUuid;
    if (parent === null || parent === undefined) break;
    if (typeof parent !== "string") return null;
    entry = byUuid.get(parent);
    if (entry === undefined) return null;
  }
  return chain.reverse();
}

function compactedAfter(entries: readonly Entry[], uuid: string): boolean {
  const index = entries.findIndex((entry) => uuidOf(entry) === uuid);
  return index < 0 || entries.slice(index + 1).some(isCompactionEntry);
}

function chainAfter(entries: readonly Entry[], cutPoint: string): Entry[] | null {
  const byUuid = new Map<string, Entry>();
  let head: Entry | undefined;
  for (const entry of entries) {
    const uuid = uuidOf(entry);
    if (uuid === undefined || entry.isSidechain === true) continue;
    byUuid.set(uuid, entry);
    if (isChainEntry(entry)) head = entry;
  }
  const chain: Entry[] = [];
  let steps = 0;
  for (let entry = head; entry !== undefined; ) {
    if (uuidOf(entry) === cutPoint) return chain.reverse();
    if (isChainEntry(entry)) chain.push(entry);
    steps += 1;
    if (steps > byUuid.size) return null;
    const parent = entry.parentUuid;
    if (typeof parent !== "string") return null;
    entry = byUuid.get(parent);
  }
  return null;
}

export function claudeCompactionCutPoint(entries: readonly Entry[]): string | null {
  const chain = activeChain(entries);
  if (chain === null) return null;
  const position = new Map(entries.map((entry, index) => [entry, index]));
  const chainMessages = new Set(chain.flatMap((entry) => messageIdOf(entry) ?? []));
  const callsOf = new Map<string, Set<string>>();
  for (const entry of entries) {
    const id = messageIdOf(entry);
    if (id === undefined || entry.isSidechain === true) continue;
    callsOf.set(id, new Set([...(callsOf.get(id) ?? []), ...blockIds(entry, "tool_use")]));
  }
  const parallelCalls = new Set([...callsOf.values()].flatMap((ids) => (ids.size > 1 ? [...ids] : [])));
  const answered = new Set<string>();
  const open = new Set<string>();
  let read = 0;
  let cut: Entry | undefined;
  for (const entry of chain) {
    const at = position.get(entry) ?? -1;
    for (; read <= at; read += 1) {
      const seen = entries[read];
      if (!seen || seen.isSidechain === true) continue;
      for (const id of blockIds(seen, "tool_result")) answered.add(id);
      const message = messageIdOf(seen);
      if (message !== undefined && chainMessages.has(message))
        for (const id of blockIds(seen, "tool_use")) open.add(id);
    }
    for (const id of blockIds(entry, "tool_use")) open.add(id);
    for (const id of open) if (answered.has(id)) open.delete(id);
    const parallelResult = blockIds(entry, "tool_result").some((id) => parallelCalls.has(id));
    if (open.size === 0 && isCompletedEntry(entry) && !parallelResult) cut = entry;
  }
  const cutUuid = cut === undefined ? undefined : uuidOf(cut);
  return cutUuid === undefined || compactedAfter(entries, cutUuid) ? null : cutUuid;
}

function claudeForkedOrigin(entry: Entry): { sessionId: string; messageUuid: string } | null {
  const sessionId = getString(entry.forkedFrom, "sessionId");
  const messageUuid = getString(entry.forkedFrom, "messageUuid");
  return sessionId !== null && messageUuid !== null ? { sessionId, messageUuid } : null;
}

export function claudeCopyEntries(
  copied: readonly Entry[],
  source: readonly Entry[],
  cutPoint: string,
): { entries: Entry[]; copiedCut: string | null } {
  const origins = new Map<string, { sessionId: string; messageUuid: string }>();
  for (const entry of source) {
    const uuid = uuidOf(entry);
    const origin = claudeForkedOrigin(entry);
    if (uuid !== undefined && origin) origins.set(uuid, origin);
  }
  let copiedCut: string | null = null;
  const entries = copied.map((entry) => {
    const origin = claudeForkedOrigin(entry);
    if (!origin) return entry;
    if (origin.messageUuid === cutPoint) copiedCut = uuidOf(entry) ?? copiedCut;
    const deeper = origins.get(origin.messageUuid);
    return deeper ? { ...entry, forkedFrom: deeper } : entry;
  });
  return { entries, copiedCut };
}

export interface ClaudeCompactedCopy {
  head: string;
  lastPrompt: boolean;
  endsWithNewline: boolean;
  bytes: number;
}

export async function readClaudeCompactedCopy(file: string, copiedCut: string): Promise<ClaudeCompactedCopy | null> {
  let index = 0;
  let copiedCutAt = -1;
  let boundary = -1;
  let summarized = false;
  let head: string | undefined;
  let lastPrompt = false;
  let endsWithNewline = true;
  let bytes = 0;
  for await (const read of transcriptEntries(file, 0, false)) {
    if (read === null) return null;
    const { entry } = read;
    if (copiedCutAt < 0 && uuidOf(entry) === copiedCut) copiedCutAt = index;
    if (entry.type === "system" && entry.subtype === "compact_boundary") {
      boundary = index;
      summarized = false;
    }
    if (boundary >= 0 && isChainEntry(entry) && entry.isCompactSummary === true) summarized = true;
    if (isChainEntry(entry)) head = uuidOf(entry);
    if (entry.type === "last-prompt") lastPrompt = true;
    endsWithNewline = read.complete;
    bytes = read.end;
    index += 1;
  }
  if (copiedCutAt < 0 || boundary <= copiedCutAt || !summarized || head === undefined) return null;
  return { head, lastPrompt, endsWithNewline, bytes };
}

export function claudePreparedCompactionTail(input: {
  sourceFromCut: readonly Entry[];
  copy: ClaudeCompactedCopy;
  sourceSessionId: string;
  copySessionId: string;
  cutPoint: string;
  newUuid: () => string;
}): string[] | null {
  const [cutEntry, ...after] = input.sourceFromCut;
  if (cutEntry === undefined || uuidOf(cutEntry) !== input.cutPoint || after.some(isCompactionEntry)) return null;
  const tail = chainAfter(input.sourceFromCut, input.cutPoint);
  if (tail === null) return null;
  const onChain = new Set([input.cutPoint, ...tail.map(uuidOf)]);
  if (after.some((entry) => isChainEntry(entry) && !onChain.has(uuidOf(entry)))) return null;
  let parentUuid = input.copy.head;
  const calls = new Set<string>();
  const results = new Set<string>();
  const uuids = new Set<string>();
  for (const entry of tail) {
    const uuid = uuidOf(entry);
    if (uuid === undefined || uuids.has(uuid) || entry.sessionId !== input.sourceSessionId) return null;
    if (getString(entry.attachment, "type") === "queued_command") return null;
    uuids.add(uuid);
    for (const id of blockIds(entry, "tool_use")) {
      if (calls.has(id)) return null;
      calls.add(id);
    }
    for (const id of blockIds(entry, "tool_result")) {
      if (!calls.has(id) || results.has(id)) return null;
      results.add(id);
    }
  }
  if (results.size !== calls.size) return null;
  const copiedUuids = new Map<string, string>();
  const lines: string[] = [];
  for (const entry of tail) {
    const sourceUuid = uuidOf(entry);
    if (sourceUuid === undefined) return null;
    const uuid = input.newUuid();
    copiedUuids.set(sourceUuid, uuid);
    const { logicalParentUuid: _logicalParentUuid, sourceToolAssistantUUID, ...rest } = entry;
    const toolAssistant =
      typeof sourceToolAssistantUUID === "string" ? copiedUuids.get(sourceToolAssistantUUID) : undefined;
    lines.push(
      JSON.stringify({
        ...rest,
        uuid,
        parentUuid,
        sessionId: input.copySessionId,
        forkedFrom: claudeForkedOrigin(entry) ?? { sessionId: input.sourceSessionId, messageUuid: sourceUuid },
        ...(toolAssistant === undefined ? {} : { sourceToolAssistantUUID: toolAssistant }),
      }),
    );
    parentUuid = uuid;
  }
  if (tail.length > 0 && input.copy.lastPrompt)
    lines.push(JSON.stringify({ type: "last-prompt", leafUuid: parentUuid, sessionId: input.copySessionId }));
  return lines;
}

function isUnusedCompactionEntry(entry: Entry): boolean {
  if (claudeForkedOrigin(entry) || entry.isSidechain === true || entry.isCompactSummary === true) return true;
  if (getString(entry.attachment, "type") === "queued_command") return false;
  if (entry.type === "queue-operation" && entry.operation === "enqueue") return entry.content === "/compact";
  if (entry.type === "assistant") return getString(entry.message, "model") === "<synthetic>";
  if (entry.type !== "user") return true;
  const content = getString(entry.message, "content");
  return (
    content !== null &&
    /^(<local-command-(caveat|stdout)>|<command-name>\/compact<\/command-name>|\/compact$)/.test(content)
  );
}

export async function isUnusedClaudeCompaction(file: string): Promise<boolean> {
  let title: string | null = null;
  for await (const read of transcriptEntries(file, 0, false)) {
    if (read === null || !isUnusedCompactionEntry(read.entry)) return false;
    if (read.entry.type === "custom-title") title = getString(read.entry, "customTitle");
  }
  return title === CLAUDE_COMPACTION_TITLE;
}
