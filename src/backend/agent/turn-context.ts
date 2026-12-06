import { AGENT_INSTRUCTION_FILE_NAMES } from "@openbot/contracts/ipc";
import { isDynamicRecord, isNumber, isOneOf, isString } from "@openbot/contracts/runtime-values";
import { redactText } from "@openbot/logging";
import {
  COMPACTION_LANGUAGE_REMINDER,
  type InstructionsFileText,
  instructionsFileUpdate,
  MEMORY_OFF_UPDATE,
  type MemoryContext,
  memoryContextUpdate,
  NATURAL_TURN_REMINDER,
  type SectionTeammates,
  savedLoginsUpdate,
  sectionTeammatesUpdate,
  stoppedSubagentsNote,
} from "./developer-instructions";

const STOPPED_SUBAGENT_THREADS_LIMIT = 200;
const STOPPED_SUBAGENTS_PER_THREAD = 10;
const STOPPED_SUBAGENT_TITLE_LENGTH = 120;
const stoppedSubagents = new Map<string, readonly string[]>();

export function noteStoppedSubagents(threadId: string, titles: readonly string[]): void {
  if (titles.length === 0) return;
  const known = stoppedSubagents.get(threadId) ?? [];
  const added = titles.map(
    (title) => redactText(title).replace(/\s+/g, " ").trim().slice(0, STOPPED_SUBAGENT_TITLE_LENGTH) || "subagent",
  );
  stoppedSubagents.delete(threadId);
  stoppedSubagents.set(threadId, [...known, ...added].slice(-STOPPED_SUBAGENTS_PER_THREAD));
  for (const oldest of stoppedSubagents.keys()) {
    if (stoppedSubagents.size <= STOPPED_SUBAGENT_THREADS_LIMIT) break;
    stoppedSubagents.delete(oldest);
  }
}

export function forgetStoppedSubagents(threadId: string): void {
  stoppedSubagents.delete(threadId);
}

export class TurnContext {
  readonly #memories = new Map<string, { current: MemoryContext; delivered: MemoryContext | null }>();
  readonly #teammates = new Map<
    string,
    { current: SectionTeammates | null; delivered: SectionTeammates | null | undefined }
  >();
  readonly #instructionsFiles = new Map<
    string,
    { current: InstructionsFileText | null; delivered: InstructionsFileText | null | undefined }
  >();
  readonly #savedLogins = new Map<string, { current: boolean; delivered: boolean | undefined }>();
  readonly #styleReminders = new Set<string>();
  readonly #memoryOff = new Set<string>();
  readonly #stopNotes = new Map<string, string>();
  readonly #compacted = new Set<string>();
  readonly #reminded = new Set<string>();
  readonly #sentStoppedSubagents = new Map<string, readonly string[]>();

  set(threadId: string, params: unknown, resume: boolean): void {
    if (isDynamicRecord(params) && params.turnStyleReminder === true) this.#styleReminders.add(threadId);
    else this.#styleReminders.delete(threadId);
    const current = readMemoryContext(params);
    if (current) {
      const memory = this.#memories.get(threadId);
      if (memory) memory.current = current;
      else this.#memories.set(threadId, { current, delivered: null });
      this.#memoryOff.delete(threadId);
    } else {
      if (this.#memories.get(threadId)?.delivered || (resume && carriesTurnContext(params)))
        this.#memoryOff.add(threadId);
      this.#memories.delete(threadId);
    }
    if (isDynamicRecord(params) && typeof params.savedLogins === "boolean") {
      const logins = this.#savedLogins.get(threadId);
      if (logins) logins.current = params.savedLogins;
      else this.#savedLogins.set(threadId, { current: params.savedLogins, delivered: resume ? undefined : false });
    }
    if (isDynamicRecord(params) && "instructionsFile" in params) {
      const file = readInstructionsFile(params.instructionsFile);
      const known = this.#instructionsFiles.get(threadId);
      if (known) known.current = file;
      else this.#instructionsFiles.set(threadId, { current: file, delivered: resume ? undefined : null });
    }
    if (!isDynamicRecord(params) || !("sectionTeammates" in params)) return;
    const section = readSectionTeammates(params.sectionTeammates);
    const teammates = this.#teammates.get(threadId);
    if (teammates) teammates.current = section;
    else this.#teammates.set(threadId, { current: section, delivered: resume ? undefined : null });
  }

  noteStop(threadId: string, params: unknown): void {
    if (isDynamicRecord(params) && isString(params.openBotStopNote))
      this.#stopNotes.set(threadId, params.openBotStopNote);
  }

  take(threadId: string, command = false): string[] {
    const stopNote = command ? undefined : this.#stopNotes.get(threadId);
    if (stopNote !== undefined) this.#stopNotes.delete(threadId);
    const stopped = command ? undefined : stoppedSubagents.get(threadId);
    if (!command) {
      stoppedSubagents.delete(threadId);
      if (stopped) this.#sentStoppedSubagents.set(threadId, stopped);
      else this.#sentStoppedSubagents.delete(threadId);
    }
    const memory = this.#memories.get(threadId);
    const teammates = this.#teammates.get(threadId);
    const file = this.#instructionsFiles.get(threadId);
    const logins = this.#savedLogins.get(threadId);
    const blocks = command
      ? []
      : [
          stopNote ?? null,
          stopped ? stoppedSubagentsNote(stopped) : null,
          memory ? memoryContextUpdate(memory.delivered, memory.current) : null,
          this.#memoryOff.has(threadId) ? MEMORY_OFF_UPDATE : null,
          teammates ? sectionTeammatesUpdate(teammates.delivered, teammates.current) : null,
          file ? instructionsFileUpdate(file.delivered, file.current) : null,
          logins ? savedLoginsUpdate(logins.delivered, logins.current) : null,
          this.#styleReminders.has(threadId) ? NATURAL_TURN_REMINDER : null,
          this.#compacted.has(threadId) ? COMPACTION_LANGUAGE_REMINDER : null,
        ].filter((block): block is string => block !== null);
    if (memory) memory.delivered = command ? null : memory.current;
    if (!command) {
      this.#memoryOff.delete(threadId);
      if (this.#compacted.delete(threadId)) this.#reminded.add(threadId);
      else this.#reminded.delete(threadId);
    }
    if (teammates) teammates.delivered = command ? undefined : teammates.current;
    if (file) file.delivered = command ? undefined : file.current;
    if (logins) logins.delivered = command ? undefined : logins.current;
    return blocks;
  }

  resend(threadId: string): void {
    const memory = this.#memories.get(threadId);
    if (memory) memory.delivered = null;
    const teammates = this.#teammates.get(threadId);
    if (teammates) teammates.delivered = undefined;
    const file = this.#instructionsFiles.get(threadId);
    if (file) file.delivered = undefined;
    const logins = this.#savedLogins.get(threadId);
    if (logins) logins.delivered = undefined;
    if (this.#reminded.delete(threadId)) this.#compacted.add(threadId);
  }

  keepUnsentStoppedSubagents(threadId: string): void {
    const sent = this.#sentStoppedSubagents.get(threadId);
    this.#sentStoppedSubagents.delete(threadId);
    if (sent) noteStoppedSubagents(threadId, sent);
  }

  noteCompaction(threadId: string): void {
    this.resend(threadId);
    this.#compacted.add(threadId);
  }

  forget(threadId: string): void {
    this.#memories.delete(threadId);
    this.#teammates.delete(threadId);
    this.#instructionsFiles.delete(threadId);
    this.#savedLogins.delete(threadId);
    this.#styleReminders.delete(threadId);
    this.#memoryOff.delete(threadId);
    this.#stopNotes.delete(threadId);
    this.#compacted.delete(threadId);
    this.#reminded.delete(threadId);
    this.#sentStoppedSubagents.delete(threadId);
  }
}

function carriesTurnContext(params: unknown): boolean {
  return isDynamicRecord(params) && "sectionTeammates" in params;
}

function readMemoryContext(params: unknown): MemoryContext | null {
  const context = isDynamicRecord(params) ? params.memoryContext : undefined;
  if (!isDynamicRecord(context) || !Array.isArray(context.memories)) return null;
  if (!isNumber(context.storedCount) || !isNumber(context.limit)) return null;
  const memories = context.memories.filter(
    (memory): memory is MemoryContext["memories"][number] =>
      isDynamicRecord(memory) &&
      isString(memory.id) &&
      isString(memory.text) &&
      isOneOf(["automatic", "manual"] as const, memory.origin),
  );
  return { memories, storedCount: context.storedCount, limit: context.limit };
}

function readSectionTeammates(value: unknown): SectionTeammates | null {
  if (!isDynamicRecord(value) || !isString(value.name) || !Array.isArray(value.members)) return null;
  const members = value.members.filter(
    (member): member is SectionTeammates["members"][number] =>
      isDynamicRecord(member) && isString(member.id) && isString(member.name) && isString(member.title),
  );
  return members.length > 0 ? { name: value.name, members } : null;
}

function readInstructionsFile(value: unknown): InstructionsFileText | null {
  if (!isDynamicRecord(value) || !isOneOf(AGENT_INSTRUCTION_FILE_NAMES, value.fileName)) return null;
  if (!isString(value.text) || value.text.length === 0 || typeof value.truncated !== "boolean") return null;
  return { fileName: value.fileName, text: value.text, truncated: value.truncated };
}
