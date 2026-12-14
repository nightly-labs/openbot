import { removeAttachmentReferences, serializeAttachmentReference } from "@openbot/contracts/attachment-references";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import {
  type AgentTask,
  type ClientAgentModelOption,
  type ConversationMessage,
  type ConversationSnapshot,
  type DraftAttachment,
  splitWorkflowBuilderText,
  WORKFLOW_BUILDER_AGENT_ID,
  WORKFLOW_BUILDER_STEP_LIMIT,
  WORKFLOW_STEP_NAME_FIELD,
  type WorkflowBuilderRuntime,
  type WorkflowBuilderSession,
  type WorkflowGraph,
  type WorkflowNode,
  type WorkflowNodeKind,
} from "@openbot/contracts/ipc";
import { toast } from "@openbot/ui";
import type { AgentMessage } from "@openbot/ui/data";
import type { ComposerPendingImage } from "@openbot/ui/features/conversation/ComposerAttachmentRow";
import {
  type ComposerPasteResult,
  type ComposerSelection,
  insertAtSelection,
} from "@openbot/ui/features/conversation/ComposerEditor";
import { composerFilePreview } from "@openbot/ui/features/conversation/composer-file-preview";
import { KIND_LABEL } from "@openbot/ui/features/workflows/WorkflowAddMenu";
import { customStepName } from "@openbot/ui/features/workflows/workflow-board";
import { currentText } from "@openbot/ui/text";
import { createEffect, createMemo, createSignal, createStore, onCleanup, untrack } from "solid-js";
import { toAgentMessages } from "../../app-message-projection";
import type { TaskEvent } from "../tasks/tasks-port";
import {
  type BuilderChangeItem,
  graphChangeItems,
  onCanvas,
  patchGraph,
  pickChanges,
  touchedIds,
} from "./workflow-builder-changes";
import type { OwnSaveListener } from "./workflows-controller";
import type { WorkflowHost } from "./workflows-port";

const FLASH_MS = 2400;
const NODE_WAIT_FRAMES = 120;

export interface BuilderStep {
  id: string;
  name: string;
  kind: WorkflowNodeKind;
}

export interface BuilderCard {
  id: string;
  anchorId: string | null;
  items: BuilderChangeItem[];
  undone: boolean;
}

interface BuilderNote {
  id: string;
  anchorId: string | null;
  model: string;
}

export interface BuilderCursorRun {
  id: number;
  focus: string[];
  edits: BuilderChangeItem[];
  items: BuilderChangeItem[];
  state: "working" | "applied" | "stopped";
}

export interface BuilderEntry {
  key: string;
  message?: AgentMessage | undefined;
  steps: BuilderStep[];
  card?: BuilderCard | undefined;
  note?: BuilderNote | undefined;
}

interface BuilderState {
  runtime: WorkflowBuilderRuntime | null;
  task: AgentTask | null;
  conversation: ConversationSnapshot | null;
  sending: boolean;
  draft: string;
  attachments: DraftAttachment[];
  unread: number;
  panelOpen: boolean;
  cards: BuilderCard[];
  notes: BuilderNote[];
  undoing: string[];
  cursor: BuilderCursorRun | null;
}

interface Turn {
  run: number;
  before: WorkflowGraph | null;
  focus: string[];
  edits: BuilderChangeItem[];
  userIds: Set<string>;
  seen: WorkflowGraph | null;
}

const RUNNING_STATES = new Set<AgentTask["state"]>(["running", "queued"]);

function errorToast(error: unknown) {
  const { t, errorMessage } = currentText();
  toast.error(errorMessage(error, t("workflow.builder.failed")));
}

function stepName(node: WorkflowNode): string {
  return customStepName(node.fields[WORKFLOW_STEP_NAME_FIELD]) ?? currentText().t(KIND_LABEL[node.kind]);
}

function builderStep(node: WorkflowNode): BuilderStep {
  return { id: node.id, name: stepName(node), kind: node.kind };
}

export function builderItemName(item: BuilderChangeItem): string {
  return item.name ?? currentText().t(KIND_LABEL[item.kind]);
}

function shownText(message: ConversationMessage): { message: ConversationMessage; stepIds: string[] } {
  if (message.author !== "user") return { message, stepIds: [] };
  const split = splitWorkflowBuilderText(message.text);
  return { message: { ...message, text: split.text }, stepIds: split.stepIds };
}

function whenNodes(find: () => HTMLElement[], apply: (elements: HTMLElement[]) => void) {
  let frames = 0;
  const attempt = () => {
    const elements = find();
    if (elements.length === 0 && frames < NODE_WAIT_FRAMES) {
      frames += 1;
      requestAnimationFrame(attempt);
      return;
    }
    apply(elements);
  };
  requestAnimationFrame(attempt);
}

const markTimers = new WeakMap<HTMLElement, number>();

function restartMark(elements: readonly HTMLElement[], attribute: string) {
  for (const element of elements) {
    window.clearTimeout(markTimers.get(element));
    element.removeAttribute(attribute);
    void element.offsetWidth;
    element.setAttribute(attribute, "");
    markTimers.set(
      element,
      window.setTimeout(() => element.removeAttribute(attribute), FLASH_MS),
    );
  }
}

export function createWorkflowBuilderSession(options: {
  host: WorkflowHost;
  onOwnSave: (listener: OwnSaveListener) => () => void;
  workflowId: string;
  name: () => string;
  graph: () => WorkflowGraph | undefined;
  models: () => readonly ClientAgentModelOption[];
}) {
  const { host, workflowId } = options;
  const [state, setState] = createStore<BuilderState>({
    runtime: null,
    task: null,
    conversation: null,
    sending: false,
    draft: "",
    attachments: [],
    unread: 0,
    panelOpen: false,
    cards: [],
    notes: [],
    undoing: [],
    cursor: null,
  });
  const [stage, setStage] = createSignal<HTMLElement | null>(null);
  const graphs = new Map<string, { before: WorkflowGraph; after: WorkflowGraph }>();
  let turn: Turn | undefined;
  let runs = 0;
  let disposed = false;
  let reads = 0;
  let saving = Promise.resolve();
  let fitCanvas: (() => void) | undefined;

  const working = createMemo(() => state.sending || (state.task !== null && RUNNING_STATES.has(state.task.state)));

  const readConversation = (task: AgentTask) => {
    reads += 1;
    const ticket = reads;
    void host.builder
      .read({ agentId: task.agentId, taskId: task.id })
      .then((snapshot) => {
        if (disposed || ticket !== reads) return;
        applyConversation(snapshot);
      })
      .catch(() => undefined);
  };

  const applySession = (session: WorkflowBuilderSession) => {
    setState((draft) => {
      draft.runtime = { provider: session.provider, model: session.model, reasoningEffort: session.reasoningEffort };
      draft.task = session.task;
    });
    if (session.task) readConversation(session.task);
  };

  const open = () => {
    void host.workflows
      .builderOpen({ workflowId })
      .then((session) => {
        if (disposed) return;
        applySession(session);
      })
      .catch(errorToast);
  };

  const applyConversation = (snapshot: ConversationSnapshot) => {
    const stored = untrack(() => state.conversation);
    if (stored && snapshot.revision < stored.revision) return;
    setState((draft) => {
      draft.conversation = snapshot;
    });
  };

  const applyTask = (task: AgentTask) => {
    setState((draft) => {
      draft.task = task;
    });
  };

  const ownTask = (taskId: string) => untrack(() => state.task?.id) === taskId;

  const checkedThreadIds = new Set<string>();
  const lookForOtherClientThread = (tasks: readonly AgentTask[]) => {
    const unchecked = tasks.filter((task) => !checkedThreadIds.has(task.id));
    for (const task of unchecked) checkedThreadIds.add(task.id);
    if (unchecked.length > 0 && !untrack(() => state.sending)) open();
  };

  const applyEvent = (event: TaskEvent) => {
    if (event.type === "agent-tasks-changed") {
      if (event.snapshot.agentId !== WORKFLOW_BUILDER_AGENT_ID) return;
      const id = untrack(() => state.task?.id);
      if (!id) {
        lookForOtherClientThread(event.snapshot.tasks);
        return;
      }
      const task = event.snapshot.tasks.find((entry) => entry.id === id);
      if (task) applyTask(task);
      return;
    }
    if (!ownTask(event.taskId)) return;
    if (event.type === "agent-task-conversation") {
      applyConversation(event.snapshot);
      return;
    }
    const stored = untrack(() => state.conversation);
    if (!stored || event.revision <= stored.revision) return;
    setState((draft) => {
      const conversation = draft.conversation;
      if (!conversation) return;
      conversation.revision = event.revision;
      const existing = conversation.messages.find((message) => message.id === event.messageId);
      if (existing) {
        existing.text += event.delta;
        existing.status = "streaming";
        return;
      }
      conversation.messages.push({
        id: event.messageId,
        turnId: event.turnId,
        author: "assistant",
        text: event.delta,
        createdAt: event.createdAt,
        status: "streaming",
      });
    });
  };

  const reload = () => {
    if (disposed) return;
    open();
  };

  const stopEvents = host.builder.onEvent(applyEvent, reload);
  let follows = Promise.resolve();
  const stopChanges = host.onChanged((changed, agentId, fromSync) => {
    if (changed !== workflowId || fromSync || !turn) return;
    const current = turn;
    const fromBuilder = agentId === WORKFLOW_BUILDER_AGENT_ID;
    follows = follows.then(() => (fromBuilder ? followChange(current) : followOtherChange(current)));
  });
  const stopOwnSaves = options.onOwnSave((saved, from, to) => {
    if (saved !== workflowId || !turn) return;
    for (const id of touchedIds({ before: from, after: to })) turn.userIds.add(id);
    turn.seen = to;
  });
  onCleanup(() => {
    disposed = true;
    stopEvents();
    stopChanges();
    stopOwnSaves();
    if (turn) mark(turn.focus, false);
  });
  open();

  const readGraph = async () => {
    try {
      return (await host.workflows.get(workflowId)).graph;
    } catch {
      return null;
    }
  };

  const nodes = (ids: readonly string[]) => {
    const root = stage();
    if (!root) return [];
    return ids.flatMap((id) => [...root.querySelectorAll<HTMLElement>(`.wfn-node[data-node-id="${CSS.escape(id)}"]`)]);
  };

  const outsideView = (elements: readonly HTMLElement[]) => {
    const root = stage();
    if (!root) return false;
    const view = root.getBoundingClientRect();
    const right = root.querySelector(".wfb-panel:not([data-minimized])")?.getBoundingClientRect().left ?? view.right;
    return elements.some((element) => {
      const box = element.getBoundingClientRect();
      return box.top < view.top || box.bottom > view.bottom || box.left < view.left || box.right > right;
    });
  };

  const flash = (ids: readonly string[]) => {
    if (ids.length === 0) return;
    whenNodes(
      () => nodes(ids),
      (elements) => {
        if (outsideView(elements)) fitCanvas?.();
        restartMark(elements, "data-wfb-changed");
      },
    );
  };

  const mark = (ids: readonly string[], on: boolean) => {
    if (ids.length === 0) return;
    whenNodes(
      () => nodes(ids),
      (elements) => {
        for (const element of elements) element.toggleAttribute("data-wfb-working", on);
      },
    );
  };

  const setCursor = (run: BuilderCursorRun | null) => {
    setState((draft) => {
      draft.cursor = run;
    });
  };

  const startTurn = (before: WorkflowGraph | null, focus: string[]) => {
    runs += 1;
    turn = { run: runs, before, focus, edits: [], userIds: new Set(), seen: before };
    mark(focus, true);
    setCursor({ id: runs, focus, edits: [], items: [], state: "working" });
  };

  const builderGraph = (current: Turn, before: WorkflowGraph, after: WorkflowGraph) =>
    pickChanges(before, after, new Set([...touchedIds({ before, after })].filter((id) => !current.userIds.has(id))));

  const followChange = async (current: Turn) => {
    if (!current.before) return;
    const after = await readGraph();
    if (disposed || turn !== current || !after) return;
    current.seen = after;
    const listed = new Set(current.edits.map((item) => item.id));
    const fresh = graphChangeItems(current.before, builderGraph(current, current.before, after)).filter(
      (item) => item.change !== "removed" && !listed.has(item.id),
    );
    if (fresh.length === 0) return;
    current.edits = [...current.edits, ...fresh];
    setCursor({ id: current.run, focus: current.focus, edits: current.edits, items: [], state: "working" });
  };

  const followOtherChange = async (current: Turn) => {
    const after = await readGraph();
    if (disposed || !after || !current.seen) return;
    const builderIds = new Set(current.edits.map((item) => item.id));
    for (const id of touchedIds({ before: current.seen, after })) if (!builderIds.has(id)) current.userIds.add(id);
    current.seen = after;
  };

  const lastAgentMessageId = () => {
    const list = untrack(messages);
    for (let index = list.length - 1; index >= 0; index -= 1) {
      const entry = list[index];
      if (entry?.author === "agent") return entry.id;
    }
    return null;
  };

  const settle = async (current: Turn) => {
    turn = undefined;
    mark(current.focus, false);
    if (!untrack(() => state.panelOpen)) {
      setState((draft) => {
        draft.unread += 1;
      });
    }
    await follows;
    const read = current.before ? await readGraph() : null;
    if (disposed) return;
    const after = current.before && read ? builderGraph(current, current.before, read) : null;
    const items = current.before && after ? graphChangeItems(current.before, after) : [];
    if (!current.before || !after || items.length === 0) {
      setCursor({ id: current.run, focus: [], edits: [], items: [], state: "stopped" });
      return;
    }
    const id = `change-${current.run}-${crypto.randomUUID()}`;
    graphs.set(id, { before: current.before, after });
    const card: BuilderCard = { id, anchorId: lastAgentMessageId(), items, undone: false };
    setState((draft) => {
      draft.cards.push(card);
    });
    const shown = items.filter((item) => item.change !== "removed");
    setCursor({ id: current.run, focus: [], edits: current.edits, items: shown, state: "applied" });
    flash(shown.map((item) => item.id));
  };

  const followTurn = async () => {
    const before = await readGraph();
    if (disposed || turn || !untrack(working)) return;
    startTurn(before, []);
  };

  createEffect(working, (busy) => {
    if (busy) {
      if (!turn && !untrack(() => state.sending)) void followTurn();
      return;
    }
    if (turn) void settle(turn);
  });

  const messages = createMemo(() => {
    const conversation = state.conversation;
    if (!conversation) return [];
    return toAgentMessages(
      conversation.messages.map((message) => shownText(message).message),
      WORKFLOW_BUILDER_AGENT_ID,
    ).filter((message) => message.kind === undefined || message.kind === "text");
  });

  const stepIdsByMessage = createMemo(() => {
    const ids = new Map<string, string[]>();
    for (const message of state.conversation?.messages ?? []) {
      const { stepIds } = shownText(message);
      if (stepIds.length > 0) ids.set(message.id, stepIds);
    }
    return ids;
  });

  const stepsOf = (ids: readonly string[]): BuilderStep[] => {
    const graph = options.graph();
    return ids.map((id) => {
      const node = graph?.nodes.find((entry) => entry.id === id);
      return node ? builderStep(node) : { id, name: id, kind: "prompt" };
    });
  };

  const entries = createMemo((): BuilderEntry[] => {
    const list = messages();
    const known = new Set(list.map((message) => message.id));
    const cards = state.cards;
    const notes = state.notes;
    const after = (anchorId: string | null): BuilderEntry[] => [
      ...cards
        .filter(
          (card) =>
            card.anchorId === anchorId || (anchorId === null && card.anchorId !== null && !known.has(card.anchorId)),
        )
        .map((card) => ({ key: card.id, card, steps: [] })),
      ...notes
        .filter(
          (note) =>
            note.anchorId === anchorId || (anchorId === null && note.anchorId !== null && !known.has(note.anchorId)),
        )
        .map((note) => ({ key: note.id, note, steps: [] })),
    ];
    return [
      ...list.flatMap((message) => [
        { key: message.id, message, steps: stepsOf(stepIdsByMessage().get(message.id) ?? []) },
        ...after(message.id),
      ]),
      ...after(null),
    ];
  });

  const status = () => state.task?.progress?.trim() || currentText().t("workflow.builder.thinking");

  const modelName = (runtime: WorkflowBuilderRuntime) =>
    options.models().find((option) => option.provider === runtime.provider && option.id === runtime.model)?.name ??
    runtime.model;

  const setRuntime = (next: WorkflowBuilderRuntime) => {
    const previous = untrack(() => state.runtime);
    if (
      previous?.provider === next.provider &&
      previous.model === next.model &&
      previous.reasoningEffort === next.reasoningEffort
    )
      return;
    const input = {
      workflowId,
      provider: next.provider,
      model: next.model,
      reasoningEffort: next.reasoningEffort,
    };
    setState((draft) => {
      draft.runtime = { provider: next.provider, model: next.model, reasoningEffort: next.reasoningEffort };
    });
    void host.workflows
      .builderRuntime(input)
      .then((session) => {
        if (disposed) return;
        setState((draft) => {
          draft.runtime = {
            provider: session.provider,
            model: session.model,
            reasoningEffort: session.reasoningEffort,
          };
        });
        if (previous && (previous.provider !== next.provider || previous.model !== next.model)) addNote(next);
      })
      .catch((error: unknown) => {
        if (disposed) return;
        setState((draft) => {
          draft.runtime = previous;
        });
        errorToast(error);
      });
  };

  const addNote = (runtime: WorkflowBuilderRuntime) => {
    if (untrack(messages).length === 0) return;
    const anchorId = lastAgentMessageId();
    const note: BuilderNote = { id: `note-${crypto.randomUUID()}`, anchorId, model: modelName(runtime) };
    setState((draft) => {
      const last = draft.notes.at(-1);
      if (last && last.anchorId === anchorId) draft.notes[draft.notes.length - 1] = note;
      else draft.notes.push(note);
    });
  };

  const [pendingImages, setPendingImages] = createSignal<ComposerPendingImage[]>([]);
  const addFiles = async (
    files: readonly File[],
    selection?: ComposerSelection,
  ): Promise<ComposerPasteResult | undefined> => {
    const room = INPUT_LIMITS.attachments - untrack(() => state.attachments.length);
    if (room <= 0) {
      toast.error(currentText().t("composer.error.attachmentLimit", { limit: INPUT_LIMITS.attachments }));
      return undefined;
    }
    const chosen = files.slice(0, room);
    const previews: ComposerPendingImage[] = chosen.flatMap((file) => {
      const preview = composerFilePreview(file);
      return preview ? [{ id: crypto.randomUUID(), name: file.name, preview }] : [];
    });
    if (previews.length) setPendingImages((list) => [...list, ...previews]);
    try {
      const imported = await host.builder.importFiles(chosen);
      if (disposed) {
        for (const file of imported) void host.builder.discardFile(file.id).catch(() => undefined);
        return undefined;
      }
      const before = untrack(() => state.draft);
      const references = imported.map((file) => serializeAttachmentReference(file.name, file.id)).join(" ");
      const result = insertAtSelection(before, references, selection && { before, selection });
      setState((draft) => {
        draft.attachments.push(...imported);
        draft.draft = result.value;
      });
      return result;
    } catch (error) {
      errorToast(error);
      return undefined;
    } finally {
      if (!disposed && previews.length) setPendingImages((list) => list.filter((image) => !previews.includes(image)));
    }
  };

  const removeAttachment = (id: string) => {
    setState((draft) => {
      draft.attachments = draft.attachments.filter((file) => file.id !== id);
      draft.draft = removeAttachmentReferences(draft.draft, id);
    });
    void host.builder.discardFile(id).catch(() => undefined);
  };

  const canSend = () => pendingImages().length === 0 && (state.draft.trim().length > 0 || state.attachments.length > 0);

  const send = async (steps: readonly BuilderStep[]) => {
    if (!untrack(canSend) || untrack(working)) return;
    const text = untrack(() => state.draft);
    const files = untrack(() => state.attachments.map((file) => file.id));
    const stepIds = steps.slice(0, WORKFLOW_BUILDER_STEP_LIMIT).map((step) => step.id);
    setState((draft) => {
      draft.sending = true;
    });
    const before = await readGraph();
    if (disposed) return;
    startTurn(before, stepIds);
    const started = turn;
    try {
      const task = await host.workflows.builderSend({
        workflowId,
        text,
        ...(stepIds.length ? { stepIds } : {}),
        ...(files.length ? { attachmentDraftIds: files } : {}),
        clientMessageId: crypto.randomUUID(),
      });
      if (disposed) return;
      const known = untrack(() => state.task?.id);
      setState((draft) => {
        draft.task = task;
        draft.sending = false;
        if (draft.draft === text) draft.draft = "";
        draft.attachments = draft.attachments.filter((file) => !files.includes(file.id));
      });
      if (known !== task.id) readConversation(task);
    } catch (error) {
      if (disposed) return;
      setState((draft) => {
        draft.sending = false;
      });
      if (turn === started && started) {
        turn = undefined;
        mark(started.focus, false);
        setCursor({ id: started.run, focus: [], edits: [], items: [], state: "stopped" });
      }
      errorToast(error);
    }
  };

  const stop = () => {
    const task = untrack(() => state.task);
    if (!task) return;
    void host.builder.stop({ agentId: task.agentId, taskId: task.id }).catch(errorToast);
  };

  const cardIndex = (id: string) => state.cards.findIndex((card) => card.id === id);

  const undoBlocked = (id: string) => {
    const index = cardIndex(id);
    const target = graphs.get(id);
    if (index < 0 || !target) return true;
    const touched = touchedIds(target);
    return state.cards.slice(index + 1).some((card) => {
      const later = graphs.get(card.id);
      return !card.undone && later !== undefined && [...touchedIds(later)].some((entry) => touched.has(entry));
    });
  };

  const save = (change: (graph: WorkflowGraph) => WorkflowGraph) => {
    const run = saving.then(async () => {
      const detail = await host.workflows.get(workflowId);
      const result = await host.workflows.saveGraph({
        workflowId,
        baseRevision: detail.revision,
        graph: change(detail.graph),
      });
      if (result.ok) return;
      const retry = await host.workflows.saveGraph({
        workflowId,
        baseRevision: result.conflict.revision,
        graph: change(result.conflict.graph),
      });
      if (!retry.ok) throw new Error(currentText().t("workflow.builder.failed"));
    });
    saving = run.catch(() => undefined);
    return run;
  };

  const toggleUndo = async (id: string) => {
    const card = untrack(() => state.cards.find((entry) => entry.id === id));
    const target = graphs.get(id);
    if (
      !card ||
      !target ||
      untrack(working) ||
      untrack(() => state.undoing.includes(id)) ||
      untrack(() => undoBlocked(id))
    )
      return;
    const undone = card.undone;
    setState((draft) => {
      draft.undoing.push(id);
    });
    try {
      await save((graph) => {
        const next = undone
          ? patchGraph(graph, target.before, target.after)
          : patchGraph(graph, target.after, target.before);
        if (!next) throw new Error(currentText().t("workflow.builder.undoStale"));
        return next;
      });
      if (disposed) return;
      setState((draft) => {
        const entry = draft.cards.find((value) => value.id === id);
        if (entry) entry.undone = !undone;
      });
      const next = { ...card, undone: !undone };
      flash(card.items.filter((item) => onCanvas(next, item)).map((item) => item.id));
    } catch (error) {
      if (!disposed) errorToast(error);
    } finally {
      if (!disposed) {
        setState((draft) => {
          draft.undoing = draft.undoing.filter((value) => value !== id);
        });
      }
    }
  };

  const show = (id: string) => {
    const [element] = nodes([id]);
    if (!element) return;
    element.focus({ preventScroll: true });
    flash([id]);
  };

  return {
    name: options.name,
    entries,
    hasMessages: () => messages().length > 0,
    status,
    working,
    runtime: () => state.runtime,
    setRuntime,
    draft: () => state.draft,
    setDraft: (value: string) => {
      setState((draft) => {
        draft.draft = value;
      });
    },
    attachments: () => state.attachments,
    pendingImages,
    addFiles,
    removeAttachment,
    canSend,
    send,
    stop,
    unread: () => state.unread,
    setPanelOpen: (open: boolean) => {
      setState((draft) => {
        draft.panelOpen = open;
        if (open) draft.unread = 0;
      });
    },
    stage,
    setStage,
    cursor: () => state.cursor,
    toggleUndo,
    undoBusy: (id: string) => state.undoing.includes(id),
    undoBlocked,
    show,
    setFit: (next: () => void) => {
      fitCanvas = next;
    },
    openUrl: (url: string) => {
      void host.openUrl(url).catch(errorToast);
    },
    openAttachment: (attachmentId: string) => {
      void host.downloadMedia?.(attachmentId).catch(errorToast);
    },
  };
}

export type WorkflowBuilderSessionApi = ReturnType<typeof createWorkflowBuilderSession>;
