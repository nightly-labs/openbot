import { AGENT_INSTRUCTION_FILE_NAMES } from "@openbot/contracts/ipc";
import { isDynamicRecord, isNumber, isOneOf, isString } from "@openbot/contracts/runtime-values";
import {
  agentContextUpdate,
  commitCoAuthorOffUpdate,
  type InstructionsFileText,
  instructionsFileUpdate,
  MEMORY_OFF_UPDATE,
  type MemoryContext,
  memoryContextUpdate,
  type SectionTeammates,
  savedLoginsUpdate,
  sectionTeammatesUpdate,
} from "./developer-instructions";
import { compactionLanguageReminder, NATURAL_TURN_REMINDER } from "./openbot-personality";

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
  readonly #agentContexts = new Map<string, { current: string; delivered: string | undefined }>();
  readonly #commitCoAuthor = new Map<
    string,
    { current: boolean; delivered: boolean | undefined; mayShowTrailer: boolean }
  >();
  readonly #styleReminders = new Set<string>();
  readonly #memoryOff = new Set<string>();
  readonly #stopNotes = new Map<string, string>();
  readonly #compacted = new Set<string>();
  readonly #reminded = new Set<string>();
  readonly #restored = new Map<string, InstructionsFileText | null>();
  readonly #userLanguageSamples = new Map<string, string>();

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
    if (isDynamicRecord(params) && isString(params.agentContext)) {
      const context = this.#agentContexts.get(threadId);
      if (context) context.current = params.agentContext;
      else this.#agentContexts.set(threadId, { current: params.agentContext, delivered: undefined });
    }
    if (isDynamicRecord(params) && typeof params.commitCoAuthor === "boolean") {
      const coAuthor = this.#commitCoAuthor.get(threadId);
      if (coAuthor) {
        coAuthor.current = params.commitCoAuthor;
        coAuthor.mayShowTrailer ||= params.commitCoAuthor;
      } else {
        const carried = resume || params.historyCarried === true;
        this.#commitCoAuthor.set(threadId, {
          current: params.commitCoAuthor,
          delivered: carried ? undefined : false,
          mayShowTrailer: carried || params.commitCoAuthor,
        });
      }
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

  take(threadId: string, params: unknown, command = false): string[] {
    if (isDynamicRecord(params) && isString(params.openBotStopNote))
      this.#stopNotes.set(threadId, params.openBotStopNote);
    if (
      !command &&
      isDynamicRecord(params) &&
      isString(params.userLanguageSample) &&
      params.userLanguageSample.length > 0
    )
      this.#userLanguageSamples.set(threadId, params.userLanguageSample);
    const stopNote = command ? undefined : this.#stopNotes.get(threadId);
    if (stopNote !== undefined) this.#stopNotes.delete(threadId);
    this.#restored.delete(threadId);
    const memory = this.#memories.get(threadId);
    const teammates = this.#teammates.get(threadId);
    const file = this.#instructionsFiles.get(threadId);
    const logins = this.#savedLogins.get(threadId);
    const context = this.#agentContexts.get(threadId);
    const coAuthor = this.#commitCoAuthor.get(threadId);
    const blocks = command
      ? []
      : [
          stopNote ?? null,
          context ? agentContextUpdate(context.delivered, context.current) : null,
          coAuthor ? commitCoAuthorOffUpdate(coAuthor.delivered, coAuthor.current) : null,
          memory ? memoryContextUpdate(memory.delivered, memory.current) : null,
          this.#memoryOff.has(threadId) ? MEMORY_OFF_UPDATE : null,
          teammates ? sectionTeammatesUpdate(teammates.delivered, teammates.current) : null,
          file ? instructionsFileUpdate(file.delivered, file.current) : null,
          logins ? savedLoginsUpdate(logins.delivered, logins.current) : null,
          this.#styleReminders.has(threadId) ? NATURAL_TURN_REMINDER : null,
          this.#compacted.has(threadId) ? compactionLanguageReminder(this.#userLanguageSamples.get(threadId)) : null,
          isDynamicRecord(params) && isString(params.openBotApiReference) ? params.openBotApiReference : null,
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
    if (context) context.delivered = command ? undefined : context.current;
    if (coAuthor && !command) coAuthor.delivered = coAuthor.current;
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
    const context = this.#agentContexts.get(threadId);
    if (context) context.delivered = undefined;
    const coAuthor = this.#commitCoAuthor.get(threadId);
    if (coAuthor?.mayShowTrailer) coAuthor.delivered = undefined;
    if (this.#reminded.delete(threadId)) this.#compacted.add(threadId);
  }

  noteCompaction(threadId: string): void {
    const restored = this.#restored.get(threadId);
    this.#restored.delete(threadId);
    this.resend(threadId);
    if (restored === undefined) {
      this.#compacted.add(threadId);
      return;
    }
    this.#compacted.delete(threadId);
    this.#reminded.add(threadId);
    const file = this.#instructionsFiles.get(threadId);
    if (file) file.delivered = restored;
    const coAuthor = this.#commitCoAuthor.get(threadId);
    if (coAuthor?.mayShowTrailer && !coAuthor.current) coAuthor.delivered = false;
  }

  restoreAfterCompaction(threadId: string): string {
    const file = this.#instructionsFiles.get(threadId);
    const sent = file?.current ?? null;
    if (file) file.delivered = sent;
    if (this.#compacted.delete(threadId)) this.#reminded.add(threadId);
    else this.#restored.set(threadId, sent);
    const coAuthor = this.#commitCoAuthor.get(threadId);
    const coAuthorOff = coAuthor?.mayShowTrailer ? commitCoAuthorOffUpdate(undefined, coAuthor.current) : null;
    if (coAuthor && coAuthorOff) coAuthor.delivered = false;
    return [
      sent ? instructionsFileUpdate(undefined, sent) : null,
      coAuthorOff,
      compactionLanguageReminder(this.#userLanguageSamples.get(threadId)),
    ]
      .filter((block): block is string => block !== null)
      .join("\n\n");
  }

  forget(threadId: string): void {
    this.#memories.delete(threadId);
    this.#teammates.delete(threadId);
    this.#instructionsFiles.delete(threadId);
    this.#savedLogins.delete(threadId);
    this.#agentContexts.delete(threadId);
    this.#commitCoAuthor.delete(threadId);
    this.#styleReminders.delete(threadId);
    this.#memoryOff.delete(threadId);
    this.#stopNotes.delete(threadId);
    this.#compacted.delete(threadId);
    this.#reminded.delete(threadId);
    this.#restored.delete(threadId);
    this.#userLanguageSamples.delete(threadId);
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
