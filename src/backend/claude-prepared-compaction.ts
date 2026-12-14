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

export function parseClaudeTranscript(text: string, live = false): Entry[] | null {
  const lines = text.split("\n");
  const entries: Entry[] = [];
  for (const [index, line] of lines.entries()) {
    if (line.trim() === "") continue;
    let entry: unknown;
    try {
      entry = JSON.parse(line);
    } catch {
      if (live && index === lines.length - 1) break;
      return null;
    }
    if (!isRecord(entry)) return null;
    entries.push(entry);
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

export function claudeCompactionCutPoint(transcript: string): string | null {
  const entries = parseClaudeTranscript(transcript, true);
  const chain = entries === null ? null : activeChain(entries);
  if (entries === null || chain === null) return null;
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

export function claudeForkedOrigin(entry: Entry): { sessionId: string; messageUuid: string } | null {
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

export function claudePreparedCompactionTail(input: {
  source: string;
  copy: string;
  sourceSessionId: string;
  copySessionId: string;
  cutPoint: string;
  copiedCut: string;
  newUuid: () => string;
}): string[] | null {
  const sourceEntries = parseClaudeTranscript(input.source);
  const copyEntries = parseClaudeTranscript(input.copy);
  const sourceChain = sourceEntries === null ? null : activeChain(sourceEntries);
  if (sourceEntries === null || copyEntries === null || sourceChain === null) return null;
  const cutIndex = sourceChain.findIndex((entry) => uuidOf(entry) === input.cutPoint);
  if (cutIndex < 0 || compactedAfter(sourceEntries, input.cutPoint)) return null;
  const copiedCut = copyEntries.findIndex((entry) => uuidOf(entry) === input.copiedCut);
  const boundary = copyEntries.findLastIndex(
    (entry) => entry.type === "system" && entry.subtype === "compact_boundary",
  );
  if (
    copiedCut < 0 ||
    boundary <= copiedCut ||
    !copyEntries.slice(boundary + 1).some((entry) => isChainEntry(entry) && entry.isCompactSummary === true)
  )
    return null;
  const copyHead = copyEntries.findLast(isChainEntry);
  let parentUuid = copyHead === undefined ? undefined : uuidOf(copyHead);
  if (parentUuid === undefined) return null;
  const tail = sourceChain.slice(cutIndex + 1);
  const onChain = new Set(sourceChain.map(uuidOf));
  const cutPosition = sourceEntries.findIndex((entry) => uuidOf(entry) === input.cutPoint);
  if (sourceEntries.slice(cutPosition + 1).some((entry) => isChainEntry(entry) && !onChain.has(uuidOf(entry))))
    return null;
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
  if (tail.length > 0 && copyEntries.some((entry) => entry.type === "last-prompt"))
    lines.push(JSON.stringify({ type: "last-prompt", leafUuid: parentUuid, sessionId: input.copySessionId }));
  return lines;
}

export function isUnusedClaudeCompaction(text: string): boolean {
  const entries = parseClaudeTranscript(text);
  const title = entries?.findLast((entry) => entry.type === "custom-title");
  if (!entries || getString(title, "customTitle") !== CLAUDE_COMPACTION_TITLE) return false;
  return entries.every((entry) => {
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
  });
}
