import { AGENT_MEMORY_CONTEXT_BUDGET_BYTES, essentialMemoryBytes } from "@openbot/contracts/agent-memory-context";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import type {
  AgentEvent,
  AgentMemory,
  AgentMemoryArchiveInput,
  AgentMemorySelectionState,
  ArchivedAgentMemory,
  ConversationMemoryChange,
  CreateAgentMemoryInput,
  DeleteAgentMemoryInput,
  SetAgentMemoryInclusionInput,
  UpdateAgentMemoryInput,
} from "@openbot/contracts/ipc";
import { isString } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { redactSecrets } from "@openbot/logging";
import { z } from "zod";
import { type AgentMemorySearchResult, AgentMemorySelectionError, AgentMemoryStore } from "../agent-memory-store";
import type { AgentStore } from "../agent-store";
import { normalizeMemorySite, normalizeMemoryText } from "../memory-store";
import { type DynamicToolCallParams, isRecord } from "../protocol";
import type { ConversationRuntime } from "./conversation-runtime";
import type { MemoryReviewOperation } from "./memory-review-prompt";
import { listMemoriesInput, searchMemoriesArguments, setMemoryInclusionInput } from "./memory-tool-inputs";
import { MemoryReferenceExpired, MemoryToolReferences } from "./memory-tool-references";
import { type OpenBotToolResponse, openBotToolFailure, openBotToolResult } from "./routine-tools";

type PendingMemoryMutation =
  | {
      callId: string;
      type: "selection";
      agentId: string;
      epoch: number;
      memoryId?: never;
      changes: SetAgentMemoryInclusionInput["changes"];
    }
  | {
      callId: string;
      type: "remember";
      agentId: string;
      epoch: number;
      memoryId?: string;
      text: string;
      sourceTurnId: string;
      expectedUpdatedAt?: string | null;
      expectedSelectionRevision?: number;
      duplicate?: { memoryId: string; expectedRevision: number };
      inclusion: "essential" | "searchable";
      site?: string;
    }
  | {
      callId: string;
      type: "forget";
      agentId: string;
      epoch: number;
      memoryId: string;
      expectedUpdatedAt: string;
      expectedSelectionRevision: number;
    };

interface StagedMemoryFields {
  memoryId?: string | null;
  inclusion?: "essential" | "searchable";
  site?: string;
  note?: string;
}

export interface MemoryReviewBase {
  epoch: number;
  limit: number;
  essentialBytes: number;
  memories: { memory: AgentMemory; inclusion: "essential" | "searchable"; userControlled: boolean }[];
}

export interface AgentMemoriesOptions {
  store: AgentStore;
  conversation: ConversationRuntime;
  emit(event: AgentEvent): void;
  emitError(code: string, error: unknown, agentId?: string): void;
  limit?: () => number;
}

export class AgentMemories {
  readonly #conversation: ConversationRuntime;
  readonly #emit: (event: AgentEvent) => void;
  readonly #emitError: (code: string, error: unknown, agentId?: string) => void;
  readonly #memories: AgentMemoryStore;
  readonly #references = new MemoryToolReferences();
  readonly #pending = new Map<string, PendingMemoryMutation[]>();
  readonly #epochs = new Map<string, number>();

  constructor(options: AgentMemoriesOptions) {
    this.#conversation = options.conversation;
    this.#emit = options.emit;
    this.#emitError = options.emitError;
    this.#memories = new AgentMemoryStore(options.store.database, options.limit);
  }

  limit(): number {
    return this.#memories.limit();
  }

  list(agentId: string): AgentMemory[] {
    this.#conversation.requireKnownAgent(agentId);
    return this.#memories.list(agentId);
  }

  listFor(agentId: string): AgentMemory[] {
    return this.#memories.list(agentId);
  }

  essentialFor(agentId: string): AgentMemory[] {
    const ids = new Set(
      this.#memories
        .listSelections(agentId)
        .filter((entry) => entry.inclusion === "essential")
        .map((entry) => entry.memoryId),
    );
    return this.#memories.list(agentId).filter((memory) => ids.has(memory.id));
  }

  selectionState(agentId: string): AgentMemorySelectionState {
    this.#conversation.requireKnownAgent(agentId);
    return this.#memories.selectionState(agentId);
  }

  setInclusions(input: SetAgentMemoryInclusionInput): AgentMemorySelectionState {
    this.#conversation.requireKnownAgent(input.agentId);
    const result = this.#memories.setInclusions(input.agentId, input.changes, "user");
    this.stateChanged(input.agentId);
    return result;
  }

  initializeSelection(agentId: string): void {
    this.#conversation.requireKnownAgent(agentId);
    this.#memories.initializeSelection(agentId);
    this.stateChanged(agentId);
  }

  create(input: CreateAgentMemoryInput): AgentMemory {
    this.#conversation.requireKnownAgent(input.agentId);
    const memory = this.#memories.createManual(input.agentId, input.text);
    this.stateChanged(input.agentId);
    return memory;
  }

  update(input: UpdateAgentMemoryInput): AgentMemory {
    this.#conversation.requireKnownAgent(input.agentId);
    const memory = this.#memories.updateManual(input.agentId, input.memoryId, input.text);
    this.stateChanged(input.agentId);
    return memory;
  }

  delete(input: DeleteAgentMemoryInput): void {
    this.#conversation.requireKnownAgent(input.agentId);
    if (!this.#memories.delete(input.agentId, input.memoryId)) {
      throw new Error(sourceText("error.backend.memoryGone"));
    }
    this.stateChanged(input.agentId);
  }

  listArchived(agentId: string): ArchivedAgentMemory[] {
    this.#conversation.requireKnownAgent(agentId);
    return this.#memories.listArchived(agentId);
  }

  importArchived(agentId: string, texts: readonly string[]): void {
    this.#conversation.requireKnownAgent(agentId);
    const created = this.#memories.withMemoryTransaction(
      () => texts.filter((text) => this.#memories.createArchived(agentId, text) !== null).length,
    );
    if (created > 0) this.stateChanged(agentId);
  }

  archive(input: AgentMemoryArchiveInput): void {
    this.#conversation.requireKnownAgent(input.agentId);
    if (!this.#memories.archive(input.agentId, input.memoryId))
      throw new AgentMemorySelectionError({ code: "missing", message: sourceText("error.backend.memoryGone") });
    this.stateChanged(input.agentId);
  }

  restore(input: AgentMemoryArchiveInput): void {
    this.#conversation.requireKnownAgent(input.agentId);
    const outcome = this.#memories.restore(input.agentId, input.memoryId);
    if (outcome === "missing")
      throw new AgentMemorySelectionError({ code: "missing", message: sourceText("error.backend.memoryGone") });
    if (outcome === "full")
      throw new AgentMemorySelectionError({
        code: "full",
        message: sourceText("error.backend.agentMemoryArchiveFull", { limit: this.#memories.limit() }),
      });
    this.stateChanged(input.agentId);
  }

  clear(agentId: string): void {
    this.#conversation.requireKnownAgent(agentId);
    this.#epochs.set(agentId, this.#epoch(agentId) + 1);
    if (this.#memories.clear(agentId) > 0) this.stateChanged(agentId);
  }

  duplicate(sourceAgentId: string, targetAgentId: string): void {
    this.#memories.duplicate(sourceAgentId, targetAgentId);
  }

  reviewBase(agentId: string): MemoryReviewBase {
    const selections = new Map(this.#memories.listSelections(agentId).map((entry) => [entry.memoryId, entry]));
    const memories = this.#memories.list(agentId).map((memory) => ({
      memory,
      inclusion: selections.get(memory.id)?.inclusion ?? ("searchable" as const),
      userControlled: selections.get(memory.id)?.userControlled ?? false,
    }));
    return {
      epoch: this.#epoch(agentId),
      limit: this.#memories.limit(),
      essentialBytes: essentialMemoryBytes(
        memories.filter((entry) => entry.inclusion === "essential").map((entry) => entry.memory),
      ),
      memories,
    };
  }

  applyReview(
    agentId: string,
    base: MemoryReviewBase,
    operations: readonly MemoryReviewOperation[],
    turnId: string,
  ): ConversationMemoryChange[] {
    if (base.epoch !== this.#epoch(agentId)) return [];
    const read = new Map(base.memories.map((entry) => [entry.memory.id, entry]));
    const reviewed = (memoryId: string) => {
      const entry = read.get(memoryId);
      return (
        entry !== undefined &&
        !entry.userControlled &&
        entry.memory.origin !== "manual" &&
        !this.#memories.isArchived(agentId, memoryId) &&
        !this.#memories.getSelection(agentId, memoryId)?.userControlled &&
        this.#memories.get(agentId, memoryId)?.updatedAt === entry.memory.updatedAt
      );
    };
    const archived = operations.filter(
      (operation) =>
        operation.type === "archive" &&
        reviewed(operation.memoryId) &&
        this.#memories.archive(agentId, operation.memoryId),
    ).length;
    const ordered = [
      ...operations.filter((operation) => operation.type === "forget"),
      ...operations.filter((operation) => operation.type === "update"),
      ...operations.filter((operation) => operation.type === "add"),
    ];
    const changed = new Set(operations.flatMap((operation) => (operation.type === "add" ? [] : [operation.memoryId])));
    const saved = new Set(
      this.#memories
        .list(agentId)
        .filter((memory) => !changed.has(memory.id))
        .map((memory) => memory.text),
    );
    ordered.forEach((operation, index) => {
      if (operation.type === "add" && saved.has(normalizeMemoryText(operation.text))) return;
      if (operation.type !== "add" && !reviewed(operation.memoryId)) return;
      this.handleTool(
        {
          threadId: "",
          turnId,
          callId: `${turnId}:${index}`,
          namespace: null,
          tool: operation.type === "forget" ? "forget_memory" : "remember",
          arguments:
            operation.type === "forget"
              ? { memoryId: operation.memoryId }
              : operation.type === "update"
                ? { memoryId: operation.memoryId, text: operation.text, ...reviewSite(operation.site) }
                : { text: operation.text, inclusion: operation.inclusion, ...reviewSite(operation.site) },
        },
        agentId,
      );
    });
    const changes = this.finishTurn(turnId, "completed").get(agentId) ?? [];
    if (archived > 0) this.stateChanged(agentId);
    return changes;
  }

  handleTool(
    params: DynamicToolCallParams,
    senderAgentId: string,
    redact: (value: string) => string = redactSecrets,
    turnRunning = true,
  ): OpenBotToolResponse | null {
    try {
      return this.#handleTool(params, senderAgentId, redact, turnRunning);
    } catch (error) {
      if (error instanceof MemoryReferenceExpired)
        return openBotToolFailure(
          "This memory reference is no longer available. Call list_memories or search_memories for a current ID before you retry.",
        );
      const message =
        error instanceof AgentMemorySelectionError ? error.message : sourceText("error.backend.memoryOperationFailed");
      return openBotToolFailure(message);
    }
  }

  #handleTool(
    params: DynamicToolCallParams,
    senderAgentId: string,
    redact: (value: string) => string,
    turnRunning: boolean,
  ): OpenBotToolResponse | null {
    const turnId = turnRunning ? params.turnId : null;
    const receiptId = (id: string) => {
      if (turnId === null) return redact(id) === id ? id : null;
      return this.#references.show(turnId, senderAgentId, id, redact);
    };
    const resolveId = (id: string) => this.#references.resolve(turnId, senderAgentId, id);
    if (params.tool === "search_memories") {
      const parsed = searchMemoriesArguments.safeParse(params.arguments);
      if (!parsed.success)
        return openBotToolFailure(
          parsed.error.issues.every(({ path }) => path[0] === "query")
            ? sourceText("error.backend.memorySearchQuery")
            : `${z.prettifyError(parsed.error)}\nCorrect the arguments and retry.`,
        );
      const result = this.#references.recall(
        turnId,
        senderAgentId,
        this.#restoreFound(senderAgentId, this.#memories.search(senderAgentId, parsed.data.query, parsed.data.limit)),
        redact,
      );
      this.#emitRecallProgress(params, senderAgentId, result.count);
      return result.response;
    }
    if (params.tool === "list_memories") {
      const parsed = listMemoriesInput.safeParse(params.arguments);
      if (!parsed.success) return openBotToolFailure("after must be a memory ID or null.");
      const after = parsed.data.after ? resolveId(parsed.data.after) : null;
      const result = this.#references.recall(
        turnId,
        senderAgentId,
        this.#memories.listPage(senderAgentId, after),
        redact,
      );
      this.#emitRecallProgress(params, senderAgentId, result.count);
      return result.response;
    }
    if (params.tool === "set_memory_inclusion") {
      const parsed = setMemoryInclusionInput.safeParse(params.arguments);
      if (!parsed.success) return openBotToolFailure("Provide 1 to 25 memory selections with their current revisions.");
      const ids = new Set<string>();
      const planned = this.#plannedContext(senderAgentId, params.turnId, params.callId);
      const essentials = planned.essential;
      const changes = parsed.data.changes.map((change) => ({ ...change, memoryId: resolveId(change.memoryId) }));
      for (const change of changes) {
        const selection = this.#memories.getSelection(senderAgentId, change.memoryId);
        const memory = this.#memories.get(senderAgentId, change.memoryId);
        if (
          !selection ||
          !memory ||
          this.#memories.isArchived(senderAgentId, change.memoryId) ||
          selection.revision !== change.expectedRevision ||
          ids.has(change.memoryId)
        )
          return openBotToolFailure(sourceText("error.backend.memorySelectionConflict"));
        if (selection.userControlled)
          return openBotToolFailure(sourceText("error.backend.memorySelectionUserControlled"));
        ids.add(change.memoryId);
        if (change.inclusion === "essential") essentials.set(memory.id, planned.all.get(memory.id) ?? memory);
        else essentials.delete(memory.id);
      }
      if (essentialMemoryBytes([...essentials.values()]) > AGENT_MEMORY_CONTEXT_BUDGET_BYTES)
        return openBotToolFailure(sourceText("error.backend.memoryEssentialBudget"));
      this.#stage(params.turnId, {
        callId: params.callId,
        type: "selection",
        agentId: senderAgentId,
        epoch: this.#epoch(senderAgentId),
        changes,
      });
      return this.#stagedResult(params.turnId, senderAgentId, turnRunning, "saved", {});
    }
    if (params.tool === "remember") {
      const args = params.arguments;
      if (!isRecord(args) || !isString(args.text))
        return openBotToolFailure(sourceText("error.backend.memoryTextRequired"));
      const text = args.text.trim();
      if (!text) return openBotToolFailure(sourceText("error.backend.memoryTextRequired"));
      if (text.length > INPUT_LIMITS.agentMemoryText)
        return openBotToolFailure(
          `${sourceText("error.backend.memoryTextTooLong")} A memory has at most ${INPUT_LIMITS.agentMemoryText} characters, and this text has ${text.length}. Save each fact as its own shorter memory.`,
        );
      if (args.inclusion !== undefined && args.inclusion !== "essential" && args.inclusion !== "searchable")
        return openBotToolFailure("inclusion must be essential or searchable.");
      const site = isString(args.site) ? normalizeMemorySite(args.site) : undefined;
      if ((args.site !== undefined && !isString(args.site)) || site === null)
        return openBotToolFailure("site must be a host name or a URL.");
      const inputId = args.memoryId;
      if (
        inputId !== undefined &&
        (!isString(inputId) || inputId.length === 0 || inputId.length > INPUT_LIMITS.identifier)
      ) {
        return openBotToolFailure("memoryId is invalid.");
      }
      const memoryId = inputId === undefined ? undefined : resolveId(inputId);
      const current =
        memoryId && !this.#memories.isArchived(senderAgentId, memoryId)
          ? this.#memories.get(senderAgentId, memoryId)
          : null;
      if (memoryId && !current)
        return openBotToolFailure(
          `${sourceText("error.backend.memoryGone")} Call list_memories to read your current memories. To keep the fact, save it without memoryId.`,
        );
      const planned = this.#plannedContext(senderAgentId, params.turnId, params.callId);
      const normalizedText = normalizeMemoryText(text);
      const duplicateEntry = [...planned.all].find(([key, memory]) => key !== memoryId && memory.text === text);
      const activeDuplicate = duplicateEntry?.[1];
      const archivedDuplicate = !activeDuplicate
        ? this.#memories
            .listArchived(senderAgentId)
            .find((memory) => memory.id !== memoryId && normalizeMemoryText(memory.text) === normalizedText)
        : undefined;
      const duplicate = activeDuplicate ?? archivedDuplicate;
      const sourceSelection = current ? this.#memories.getSelection(senderAgentId, current.id) : null;
      const duplicateSelection = duplicate ? this.#memories.getSelection(senderAgentId, duplicate.id) : null;
      const selectedId = duplicate?.id ?? current?.id;
      const selectedKey = duplicateEntry?.[0] ?? current?.id;
      const selection = duplicateSelection ?? sourceSelection;
      if (duplicate && sourceSelection?.userControlled)
        return openBotToolFailure(sourceText("error.backend.memorySelectionUserControlled"));
      if (selection?.userControlled && args.inclusion !== undefined && args.inclusion !== selection.inclusion)
        return openBotToolFailure(sourceText("error.backend.memorySelectionUserControlled"));
      if (!current && activeDuplicate && selection?.userControlled)
        return openBotToolResult({
          status: "unchanged",
          memoryId: receiptId(activeDuplicate.id),
          inclusion: selection.inclusion,
        });
      const plannedEssentials = planned.essential;
      const intendedInclusion =
        args.inclusion ??
        (selection?.userControlled
          ? selection.inclusion
          : selectedKey && plannedEssentials.has(selectedKey)
            ? "essential"
            : "searchable");
      let inclusion: "essential" | "searchable" = intendedInclusion;
      if (inclusion === "essential") {
        const others = [...plannedEssentials]
          .filter(([key, memory]) => key !== current?.id && key !== duplicateEntry?.[0] && memory.text !== text)
          .map(([, memory]) => memory);
        const candidate = {
          id: selectedId ?? "00000000-0000-0000-0000-000000000000",
          text,
          origin: duplicate?.origin ?? ("automatic" as const),
          ...((site ?? current?.site) ? { site: site ?? current?.site } : {}),
        };
        if (essentialMemoryBytes([...others, candidate]) > AGENT_MEMORY_CONTEXT_BUDGET_BYTES) {
          if (current && (sourceSelection?.inclusion === "essential" || duplicateSelection?.userControlled))
            return openBotToolFailure(sourceText("error.backend.memoryEssentialBudget"));
          inclusion = "searchable";
        }
      }
      let archiveNote: string | undefined;
      if (!memoryId) {
        const projected = this.#projectedMemories(senderAgentId, params.turnId, params.callId);
        const normalized = normalizeMemoryText(text);
        const limit = this.#memories.limit();
        const saved = projected.size;
        if (saved >= limit && ![...projected.values()].some((memory) => memory.text === normalized)) {
          if (this.#memories.archiveCandidateCount(senderAgentId) <= saved - limit) {
            const key =
              saved > limit ? "error.backend.agentMemoryLimitExceeded" : "error.backend.agentMemoryLimitReached";
            return openBotToolFailure(sourceText(key, { saved, limit }));
          }
          archiveNote = sourceText("error.backend.agentMemoryArchivesLeastUsed", { saved, limit });
        }
      }
      const resultId = memoryId ? receiptId(memoryId) : null;
      this.#stage(params.turnId, {
        callId: params.callId,
        type: "remember",
        agentId: senderAgentId,
        epoch: this.#epoch(senderAgentId),
        ...(memoryId ? { memoryId } : {}),
        text,
        sourceTurnId: params.turnId,
        ...(memoryId ? { expectedUpdatedAt: current?.updatedAt ?? null } : {}),
        ...(sourceSelection ? { expectedSelectionRevision: sourceSelection.revision } : {}),
        ...(duplicate && duplicateSelection
          ? { duplicate: { memoryId: duplicate.id, expectedRevision: duplicateSelection.revision } }
          : {}),
        inclusion,
        ...(site ? { site } : {}),
      });
      return this.#stagedResult(params.turnId, senderAgentId, turnRunning, "saved", {
        memoryId: resultId,
        inclusion,
        ...(site ? { site } : {}),
        ...(inclusion !== intendedInclusion
          ? { note: sourceText("error.backend.memoryEssentialBudget") }
          : archiveNote
            ? { note: archiveNote }
            : {}),
      });
    }

    if (params.tool === "forget_memory") {
      const args = params.arguments;
      if (
        !isRecord(args) ||
        !isString(args.memoryId) ||
        args.memoryId.length === 0 ||
        args.memoryId.length > INPUT_LIMITS.identifier
      ) {
        return openBotToolFailure("memoryId is required.");
      }
      const current = this.#memories.get(senderAgentId, resolveId(args.memoryId));
      if (!current)
        return openBotToolFailure(
          `${sourceText("error.backend.memoryGone")} There is nothing to delete. Call list_memories if you need your current memory IDs.`,
        );
      const selection = this.#memories.getSelection(senderAgentId, current.id);
      if (selection?.userControlled)
        return openBotToolFailure(
          `${sourceText("error.backend.memorySelectionUserControlled")} You cannot delete it. If the user asked to delete it, tell them in one sentence to delete it in your Memories settings: Settings, Memories, then Delete on this memory. Do not try another memory tool.`,
        );
      const resultId = receiptId(current.id);
      this.#stage(params.turnId, {
        callId: params.callId,
        type: "forget",
        agentId: senderAgentId,
        epoch: this.#epoch(senderAgentId),
        memoryId: current.id,
        expectedUpdatedAt: current.updatedAt,
        expectedSelectionRevision: selection?.revision ?? -1,
      });
      return this.#stagedResult(params.turnId, senderAgentId, turnRunning, "forgotten", { memoryId: resultId });
    }

    return null;
  }

  #stagedResult(
    turnId: string,
    agentId: string,
    turnRunning: boolean,
    applied: "saved" | "forgotten",
    fields: StagedMemoryFields,
  ): OpenBotToolResponse {
    if (turnRunning) return openBotToolResult({ status: "staged", ...fields });
    const before = this.#storedState(agentId);
    this.finishTurn(turnId, "completed");
    return openBotToolResult({ status: this.#storedState(agentId) === before ? "unchanged" : applied, ...fields });
  }

  finishTurn(turnId: string, status: string): Map<string, ConversationMemoryChange[]> {
    const pending = this.#pending.get(turnId) ?? [];
    this.#pending.delete(turnId);
    this.dropReferences(turnId);
    const changes = new Map<string, ConversationMemoryChange[]>();
    if (status !== "completed" || pending.length === 0) return changes;

    const affectedAgents = new Set<string>();
    const createdMemories = new Set<string>();
    const ownRevisions = new Map<string, Map<number, number>>();
    const revisionAfterOwnChanges = (agentId: string, memoryId: string, revision: number): number => {
      const changes = ownRevisions.get(`${agentId}:${memoryId}`);
      let next = revision;
      while (changes?.has(next)) next = changes.get(next) ?? next;
      return next;
    };
    for (const mutation of pending) {
      if (mutation.epoch !== this.#epoch(mutation.agentId)) continue;
      const before = this.#storedState(mutation.agentId);
      const previousSelections = this.#memories.listSelections(mutation.agentId);
      const previousMemory =
        mutation.type === "selection" || !mutation.memoryId
          ? null
          : this.#memories.get(mutation.agentId, mutation.memoryId);
      const previousIds =
        mutation.type === "remember" && !mutation.memoryId
          ? new Set(this.#memories.list(mutation.agentId).map((memory) => memory.id))
          : null;
      try {
        if (mutation.type === "selection")
          this.#memories.setInclusions(
            mutation.agentId,
            mutation.changes.map((change) => ({
              ...change,
              expectedRevision: revisionAfterOwnChanges(mutation.agentId, change.memoryId, change.expectedRevision),
            })),
            "agent",
          );
        else if (mutation.type === "remember")
          this.#commitRemember(
            {
              ...mutation,
              ...(mutation.duplicate
                ? {
                    duplicate: {
                      ...mutation.duplicate,
                      expectedRevision: revisionAfterOwnChanges(
                        mutation.agentId,
                        mutation.duplicate.memoryId,
                        mutation.duplicate.expectedRevision,
                      ),
                    },
                  }
                : {}),
              ...(mutation.memoryId && mutation.expectedSelectionRevision !== undefined
                ? {
                    expectedSelectionRevision: revisionAfterOwnChanges(
                      mutation.agentId,
                      mutation.memoryId,
                      mutation.expectedSelectionRevision,
                    ),
                  }
                : {}),
            },
            createdMemories,
          );
        else if (
          !this.#memories.getSelection(mutation.agentId, mutation.memoryId)?.userControlled &&
          this.#memories.getSelection(mutation.agentId, mutation.memoryId)?.revision ===
            revisionAfterOwnChanges(mutation.agentId, mutation.memoryId, mutation.expectedSelectionRevision)
        )
          this.#memories.delete(mutation.agentId, mutation.memoryId, mutation.expectedUpdatedAt);
      } catch (error) {
        this.#emitError("memory_commit_failed", error, mutation.agentId);
        addChanges(changes, mutation.agentId, this.#refusedChanges(mutation, previousMemory));
        continue;
      }
      for (const selection of this.#memories.listSelections(mutation.agentId)) {
        const previous = previousSelections.find((entry) => entry.memoryId === selection.memoryId);
        if (!previous) {
          createdMemories.add(selection.memoryId);
          continue;
        }
        if (previous.revision === selection.revision) continue;
        const key = `${mutation.agentId}:${selection.memoryId}`;
        const revisions = ownRevisions.get(key) ?? new Map<number, number>();
        revisions.set(previous.revision, selection.revision);
        ownRevisions.set(key, revisions);
      }
      if (this.#storedState(mutation.agentId) === before) {
        addChanges(changes, mutation.agentId, this.#refusedChanges(mutation, previousMemory));
        continue;
      }
      affectedAgents.add(mutation.agentId);
      addChanges(changes, mutation.agentId, this.#committedChanges(mutation, previousMemory, previousIds));
    }
    for (const agentId of affectedAgents) this.stateChanged(agentId);
    return changes;
  }

  #refusedChanges(mutation: PendingMemoryMutation, previous: AgentMemory | null): ConversationMemoryChange[] {
    if (mutation.type === "selection") return [];
    if (mutation.type === "forget") {
      if (!previous || !this.#memories.get(mutation.agentId, mutation.memoryId)) return [];
      return [{ memoryId: previous.id, action: "notChanged", text: previous.text }];
    }
    if (this.#memories.list(mutation.agentId).some((memory) => memory.text === mutation.text)) return [];
    const memoryId = mutation.memoryId ?? mutation.duplicate?.memoryId ?? `unsaved-${mutation.callId}`;
    return [{ memoryId: memoryId.slice(0, INPUT_LIMITS.identifier), action: "notChanged", text: mutation.text }];
  }

  #committedChanges(
    mutation: PendingMemoryMutation,
    previous: AgentMemory | null,
    previousIds: ReadonlySet<string> | null,
  ): ConversationMemoryChange[] {
    if (mutation.type === "selection") return [];
    if (mutation.type === "forget") {
      if (!previous || this.#memories.get(mutation.agentId, mutation.memoryId)) return [];
      return [{ memoryId: previous.id, action: "forgotten", text: previous.text }];
    }
    if (previous) {
      const current = this.#memories.get(mutation.agentId, previous.id);
      if (!current || current.text === previous.text) return [];
      return [{ memoryId: current.id, action: "updated", text: current.text, previousText: previous.text }];
    }
    return this.#memories
      .list(mutation.agentId)
      .filter((memory) => !previousIds?.has(memory.id))
      .map((memory) => ({ memoryId: memory.id, action: "saved" as const, text: memory.text }));
  }

  #plannedContext(agentId: string, turnId: string, exceptCallId: string) {
    const all = new Map<string, Pick<AgentMemory, "id" | "text" | "origin">>(
      this.#memories.list(agentId).map((memory) => [memory.id, memory]),
    );
    const selected = new Map<string, Pick<AgentMemory, "id" | "text" | "origin">>(
      this.essentialFor(agentId).map((memory) => [memory.id, memory]),
    );
    for (const pending of this.#pending.get(turnId) ?? []) {
      if (pending.agentId !== agentId || pending.callId === exceptCallId || pending.epoch !== this.#epoch(agentId))
        continue;
      if (pending.type === "selection") {
        for (const change of pending.changes) {
          const memory = all.get(change.memoryId);
          if (change.inclusion === "essential" && memory) selected.set(memory.id, memory);
          else selected.delete(change.memoryId);
        }
      } else if (pending.type === "forget") {
        selected.delete(pending.memoryId);
        all.delete(pending.memoryId);
      } else {
        const duplicate = [...all].find(([, memory]) => memory.text === pending.text && memory.id !== pending.memoryId);
        const key = duplicate?.[0] ?? pending.memoryId ?? `pending:${pending.callId}`;
        if (duplicate && pending.memoryId) {
          selected.delete(pending.memoryId);
          all.delete(pending.memoryId);
        }
        const memory = duplicate?.[1] ?? {
          id: pending.memoryId ?? "00000000-0000-0000-0000-000000000000",
          text: pending.text,
          origin: "automatic" as const,
        };
        all.set(key, memory);
        if (pending.inclusion === "essential") selected.set(key, memory);
        else selected.delete(key);
      }
    }
    return { all, essential: selected };
  }

  #storedState(agentId: string): string {
    return JSON.stringify({
      memories: this.#memories.list(agentId),
      selection: this.#memories.listSelections(agentId),
    });
  }

  #commitRemember(mutation: Extract<PendingMemoryMutation, { type: "remember" }>, createdMemories: Set<string>): void {
    this.#memories.withMemoryTransaction(() => {
      const normalized = normalizeMemoryText(mutation.text);
      const activeDuplicate = this.#memories
        .list(mutation.agentId)
        .find((memory) => memory.id !== mutation.memoryId && memory.text === mutation.text);
      const archivedDuplicate = !activeDuplicate
        ? this.#memories
            .listArchived(mutation.agentId)
            .find((memory) => memory.id !== mutation.memoryId && normalizeMemoryText(memory.text) === normalized)
        : undefined;
      const duplicate = activeDuplicate ?? archivedDuplicate;
      const duplicateSelection = duplicate ? this.#memories.getSelection(mutation.agentId, duplicate.id) : null;
      if (mutation.duplicate) {
        if (
          duplicate?.id !== mutation.duplicate.memoryId ||
          duplicateSelection?.revision !== mutation.duplicate.expectedRevision
        )
          return;
      } else if (duplicate && !createdMemories.has(duplicate.id)) return;
      const archivedEssentialRestore =
        archivedDuplicate !== undefined &&
        !mutation.memoryId &&
        duplicateSelection?.inclusion === "essential" &&
        mutation.inclusion === "searchable";
      if (
        duplicateSelection?.userControlled &&
        duplicateSelection.inclusion !== mutation.inclusion &&
        !archivedEssentialRestore
      )
        return;
      if (mutation.memoryId) {
        const current = this.#memories.get(mutation.agentId, mutation.memoryId);
        const selection = this.#memories.getSelection(mutation.agentId, mutation.memoryId);
        if (
          !current ||
          !selection ||
          this.#memories.isArchived(mutation.agentId, mutation.memoryId) ||
          selection.revision !== mutation.expectedSelectionRevision ||
          (duplicate && selection.userControlled)
        )
          return;
        if (mutation.inclusion === "searchable" && selection.inclusion === "essential") {
          this.#memories.setInclusions(
            mutation.agentId,
            [{ memoryId: current.id, inclusion: "searchable", expectedRevision: selection.revision }],
            "agent",
          );
        }
      }
      const memory = this.#memories.saveAutomatic({
        agentId: mutation.agentId,
        ...(mutation.memoryId ? { memoryId: mutation.memoryId } : {}),
        text: mutation.text,
        sourceTurnId: mutation.sourceTurnId,
        ...(mutation.site ? { site: mutation.site } : {}),
      });
      if (!memory) return;
      const selection = this.#memories.getSelection(mutation.agentId, memory.id);
      if (!selection || selection.inclusion === mutation.inclusion || selection.userControlled) return;
      const next = [...this.essentialFor(mutation.agentId), memory];
      if (mutation.inclusion === "essential" && essentialMemoryBytes(next) > AGENT_MEMORY_CONTEXT_BUDGET_BYTES) return;
      this.#memories.setInclusions(
        mutation.agentId,
        [{ memoryId: memory.id, inclusion: mutation.inclusion, expectedRevision: selection.revision }],
        "agent",
      );
    });
  }

  dropReferences(turnId: string): void {
    this.#references.finishTurn(turnId);
  }

  clearPending(): void {
    this.#pending.clear();
    this.#references.clear();
  }

  stateChanged(agentId: string): void {
    const agent = this.#conversation.requireKnownAgent(agentId);
    this.#conversation.unloadAgentThreads(agent.id);
    this.#emit({ type: "memories-changed", agentId });
  }

  #projectedMemories(
    agentId: string,
    turnId: string,
    exceptCallId: string,
  ): Map<string, { text: string | null; updatedAt: string | null }> {
    const epoch = this.#epoch(agentId);
    const counts = (mutation: PendingMemoryMutation) =>
      mutation.agentId === agentId && mutation.epoch === epoch && mutation.callId !== exceptCallId;
    const others = [...this.#pending]
      .filter(([pendingTurnId]) => pendingTurnId !== turnId)
      .flatMap(([, pending]) => pending.filter(counts));
    const changedElsewhere = new Set(others.flatMap((mutation) => (mutation.memoryId ? [mutation.memoryId] : [])));
    const memories = new Map<string, { text: string | null; updatedAt: string | null }>(
      this.#memories
        .list(agentId)
        .map((memory) => [
          memory.id,
          changedElsewhere.has(memory.id)
            ? { text: null, updatedAt: null }
            : { text: normalizeMemoryText(memory.text), updatedAt: memory.updatedAt },
        ]),
    );
    for (const mutation of (this.#pending.get(turnId) ?? []).filter(counts)) {
      if (mutation.type === "selection") continue;
      if (mutation.type === "forget") {
        if (memories.get(mutation.memoryId)?.updatedAt === mutation.expectedUpdatedAt)
          memories.delete(mutation.memoryId);
        continue;
      }
      const text = normalizeMemoryText(mutation.text);
      const same = [...memories].find(([, memory]) => memory.text === text)?.[0];
      if (!mutation.memoryId) {
        if (same === undefined) memories.set(`staged:${mutation.callId}`, { text, updatedAt: null });
        continue;
      }
      const current = memories.get(mutation.memoryId);
      if (
        !current ||
        changedElsewhere.has(mutation.memoryId) ||
        (current.updatedAt !== null &&
          mutation.expectedUpdatedAt !== undefined &&
          current.updatedAt !== mutation.expectedUpdatedAt)
      )
        continue;
      if (same !== undefined && same !== mutation.memoryId) memories.delete(mutation.memoryId);
      else memories.set(mutation.memoryId, { text, updatedAt: null });
    }
    for (const mutation of others) {
      if (mutation.type === "remember" && !mutation.memoryId)
        memories.set(`reserved:${mutation.callId}`, { text: null, updatedAt: null });
    }
    return memories;
  }

  #restoreFound(agentId: string, found: AgentMemorySearchResult): AgentMemorySearchResult {
    const keep = new Set(found.memories.map((memory) => memory.id));
    let restored = false;
    const memories = found.memories.map((memory) => {
      if (!memory.archived || this.#memories.restore(agentId, memory.id, keep) !== "restored") return memory;
      restored = true;
      const { archived: _archived, ...active } = memory;
      const selection = this.#memories.getSelection(agentId, memory.id);
      return selection
        ? {
            ...active,
            inclusion: selection.inclusion,
            userControlled: selection.userControlled,
            revision: selection.revision,
          }
        : active;
    });
    this.#memories.markUsed(agentId, [...keep]);
    if (restored) this.#emit({ type: "memories-changed", agentId });
    return { ...found, memories };
  }

  #emitRecallProgress(params: DynamicToolCallParams, agentId: string, count: number): void {
    this.#emit({
      type: "turn-progress",
      agentId,
      threadId: this.#conversation.publicThreadId(agentId, params.threadId),
      turnId: params.turnId,
      detail: sourceText("status.agent.memoriesSearched", { count }),
    });
  }

  #stage(turnId: string, mutation: PendingMemoryMutation): void {
    const pending = this.#pending.get(turnId) ?? [];
    if (!pending.some((candidate) => candidate.callId === mutation.callId)) pending.push(mutation);
    this.#pending.set(turnId, pending);
  }

  #epoch(agentId: string): number {
    return this.#epochs.get(agentId) ?? 0;
  }
}

function addChanges(
  changes: Map<string, ConversationMemoryChange[]>,
  agentId: string,
  added: readonly ConversationMemoryChange[],
): void {
  if (added.length === 0) return;
  changes.set(agentId, [...(changes.get(agentId) ?? []), ...added]);
}

function reviewSite(site: string | null | undefined): { site?: string } {
  const normalized = site ? normalizeMemorySite(site) : null;
  return normalized ? { site: normalized } : {};
}
