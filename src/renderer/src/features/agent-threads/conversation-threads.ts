import type { AgentApproval, AgentContextState, AgentEvent, AgentTask } from "@openbot/contracts/ipc";
import { isAgentTaskActive, isAgentTaskOpen, plainTaskTitle, taskApproval } from "@openbot/team-client/agent-tasks";
import type { AgentThreadOlderMessages } from "@openbot/ui/features/conversation/threads/AgentThreadView";
import {
  activeThreadId,
  type ThreadListsInput,
  threadLists,
} from "@openbot/ui/features/conversation/threads/thread-items";
import { DRAFT_THREAD_ID, MAIN_THREAD_ID } from "@openbot/ui/features/conversation/threads/thread-types";
import type { SidebarWaitReason } from "@openbot/ui/features/sidebar/sidebar-types";
import type { AgentTasks } from "../agent-tasks/agent-tasks-state";
import type {
  BrowserTakeoverRequest,
  ConversationBranchSource,
  ConversationThreads,
  PromptAnswerOptions,
  SideThread,
  WaitingThread,
} from "../conversation/conversation-types";
import type { AgentThreadTabsState } from "./agent-thread-tabs";

type PromptEvent = Extract<AgentEvent, { type: "prompt" }>;

export interface ConversationThreadsInput {
  agent: { id: string; updatedAt: string };
  tasks: AgentTasks;
  tabs: AgentThreadTabsState;
  approvals: readonly AgentApproval[];
  prompts: readonly PromptEvent[];
  takeovers: readonly BrowserTakeoverRequest[];
  newThreadTitle: string;
  onRespondApproval: (
    approval: AgentApproval,
    decision: "accept" | "decline",
    options?: PromptAnswerOptions,
  ) => Promise<boolean>;
  contextStates?: (() => Readonly<Record<string, AgentContextState>>) | undefined;
  onCompactContext?: ((taskId: string) => Promise<void>) | undefined;
  onOpenMainMessage?: ((messageId: string) => Promise<boolean>) | undefined;
}

export function conversationThreads(input: ConversationThreadsInput): ConversationThreads {
  const { agent, tasks, tabs, approvals, prompts, takeovers, onCompactContext } = input;
  const agentId = agent.id;
  const snapshot = tasks.snapshot(agentId);
  const list = snapshot?.tasks ?? [];
  const listInput: Omit<ThreadListsInput, "open" | "draft"> = {
    mainUpdatedAt: agent.updatedAt,
    tasks: list,
    draftTitle: input.newThreadTitle,
    hidden: tabs.hidden(),
    waitsFor: (task) => taskWaitsFor(task, { approvals, prompts, takeovers }),
    unread: (task) => tasks.unreadCount(task),
  };
  const lists = threadLists({ ...listInput, open: tabs.openIds(agentId), draft: tabs.hasDraft(agentId) });
  const activeId = activeThreadId(lists.tabs, tabs.activeId(agentId));
  const open =
    activeId === MAIN_THREAD_ID
      ? undefined
      : activeId === DRAFT_THREAD_ID
        ? null
        : list.find((task) => task.id === activeId);
  const approval = open ? taskApproval(open, approvals) : undefined;
  const editable = tasks.editable();
  const olderMessages = (taskId: string): AgentThreadOlderMessages | undefined => {
    const older = tasks.olderMessages(taskId);
    return older ? { loading: older.loading, onLoad: () => void tasks.loadOlderMessages(agentId, taskId) } : undefined;
  };
  const newerMessages = (taskId: string): AgentThreadOlderMessages | undefined => {
    const newer = tasks.newerMessages(taskId);
    return newer ? { loading: newer.loading, onLoad: () => void tasks.loadLatest(agentId, taskId) } : undefined;
  };
  const focus = tabs.messageFocus();
  const sideThread = (id: string): SideThread | undefined => {
    const task = list.find((entry) => entry.id === id);
    if (!task) return undefined;
    const sideApproval = taskApproval(task, approvals);
    return {
      task,
      conversation: tasks.conversation(task.id),
      olderMessages: olderMessages(task.id),
      newerMessages: newerMessages(task.id),
      focusMessage: focus?.taskId === task.id ? focus : undefined,
      approval: sideApproval,
      onSend: (text, attachmentDraftIds, replyToMessageId) =>
        tabs.send(agentId, task.id, text, attachmentDraftIds, replyToMessageId),
      onStop: () => tasks.stopTask(agentId, task.id),
      onRead: (messageId) => tasks.markTaskRead(agentId, task.id, messageId),
      onRespondApproval: (decision, options) =>
        sideApproval ? input.onRespondApproval(sideApproval, decision, options) : Promise.resolve(false),
      get contextState() {
        return input.contextStates?.()[task.threadId];
      },
      onCompactContext: onCompactContext ? () => onCompactContext(task.id) : undefined,
    };
  };
  const branchSource = (task: AgentTask): ConversationBranchSource | undefined => {
    const branch = task.branch;
    if (!branch) return undefined;
    const { sourceTaskId, sourceMessageId, throughMessageId } = branch;
    if (sourceTaskId === null)
      return {
        throughMessageId,
        title: null,
        deleted: false,
        onOpen: () => {
          tabs.open(agentId, MAIN_THREAD_ID);
          void input.onOpenMainMessage?.(sourceMessageId);
        },
      };
    const title = list.find((entry) => entry.id === sourceTaskId)?.title ?? branch.sourceTitle;
    return {
      throughMessageId,
      title,
      deleted: title === null,
      onOpen: () => void tabs.openAt(agentId, sourceTaskId, sourceMessageId),
    };
  };
  return {
    header: {
      ...lists,
      activeId,
      canStartNew: true,
      onOpen: (id) => tabs.open(agentId, id),
      onNew: () => tabs.startNew(agentId),
      onClose: (id) => tabs.close(agentId, id),
      onCloseOthers: (id) => tabs.closeOthers(agentId, id),
      onCloseToTheRight: (id) => tabs.closeToTheRight(agentId, id),
      onMove: (id, index) => tabs.move(agentId, id, index),
      onArchive: (id) => void tabs.archive(agentId, id),
      onRestore: (id) => void tabs.restore(agentId, id),
      olderArchived: tasks.olderArchived(agentId),
      onShowOlderArchived: () => tasks.loadArchivedPage(agentId),
      onRename: editable ? (id, title) => void tabs.rename(agentId, id, title) : undefined,
      onDelete: editable ? (id) => void tabs.remove(agentId, id) : undefined,
    },
    side: {
      tabs: threadLists({ ...listInput, open: tabs.sideIds(agentId), draft: false }).tabs,
      thread: sideThread,
      onToSide: (id) => tabs.toSide(agentId, id),
      onToChat: (id) => tabs.toChat(agentId, id),
      onClose: (id) => tabs.closeSide(agentId, id),
      onMove: (id, index) => tabs.moveSide(agentId, id, index),
    },
    open,
    tasks: list,
    limit: snapshot?.limit ?? 1,
    running: list.filter(isAgentTaskActive).length,
    conversation: open ? tasks.conversation(open.id) : undefined,
    olderMessages: open ? olderMessages(open.id) : undefined,
    newerMessages: open ? newerMessages(open.id) : undefined,
    approval,
    acceptsFiles: tasks.filesAccepted(),
    acceptsReplies: tasks.repliable(),
    onSend: (text, attachmentDraftIds, replyToMessageId) =>
      open
        ? tabs.send(agentId, open.id, text, attachmentDraftIds, replyToMessageId)
        : tabs.sendDraft(agentId, text, attachmentDraftIds),
    onStop: () => {
      if (open) tasks.stopTask(agentId, open.id);
    },
    onRead: (messageId) => {
      if (open) tasks.markTaskRead(agentId, open.id, messageId);
    },
    onRespondApproval: (decision, options) =>
      approval ? input.onRespondApproval(approval, decision, options) : Promise.resolve(false),
    get contextState() {
      return open ? input.contextStates?.()[open.threadId] : undefined;
    },
    onCompactContext: open && onCompactContext ? () => onCompactContext(open.id) : undefined,
    onRunQueuedMessage: tasks.queuedMessageMovable()
      ? (deliveryId) => void tabs.runQueuedMessage(agentId, deliveryId)
      : undefined,
    queueActions: tasks.queueActions()
      ? {
          cancel: (deliveryId) => tasks.cancelQueuedMessage(agentId, deliveryId),
          steer: (task, deliveryId) => {
            if (task.activeTurnId) tasks.steerQueuedMessage(agentId, task.id, deliveryId, task.activeTurnId);
          },
          reorder: (taskId, deliveryIds) => tasks.reorderQueue(agentId, taskId, deliveryIds),
        }
      : undefined,
    onBranch: tasks.canBranch()
      ? (sourceTaskId, messageId) => tabs.branch(agentId, sourceTaskId, messageId)
      : undefined,
    onDeleteMessage: tasks.canDeleteMessage()
      ? (taskId, messageId) => tasks.deleteTaskMessage(agentId, taskId, messageId)
      : undefined,
    branchSource,
    routineThread: (routineId) => {
      const task = routineTask(list, routineId);
      return task ? () => tabs.open(agentId, task.id) : undefined;
    },
    onOpenRoutineThread: async (routineId) => {
      const listed = () => routineTask(tasks.snapshot(agentId)?.tasks ?? [], routineId);
      if (!listed()) await tasks.loadTasks(agentId);
      const task = listed();
      if (task) tabs.open(agentId, task.id);
      return task !== undefined;
    },
    onOpenRoutineRun: async (routineId, messageId) => {
      const listed = () =>
        (tasks.snapshot(agentId)?.tasks ?? [])
          .filter((task) => task.routineId === routineId)
          .sort((left, right) => Number(left.state === "closed") - Number(right.state === "closed"));
      if (listed().length === 0) await tasks.loadTasks(agentId);
      for (const task of listed()) {
        if (!(await tasks.taskHasMessage(agentId, task.id, messageId))) continue;
        await tabs.openAt(agentId, task.id, messageId);
        await tasks.loadMessage(agentId, task.id, messageId).catch(() => false);
        return true;
      }
      return false;
    },
    focusMessage: focus && list.some((task) => task.id === focus.taskId) ? focus : null,
    onOpenMessage: async (taskId, messageId) => {
      if (taskId === null) {
        tabs.open(agentId, MAIN_THREAD_ID);
        return (await input.onOpenMainMessage?.(messageId)) ?? false;
      }
      if (tabs.hidden().has(taskId)) return false;
      if (!(await tasks.loadMessage(agentId, taskId, messageId).catch(() => false))) return false;
      await tabs.openAt(agentId, taskId, messageId);
      return true;
    },
    waiting: waitingThread(list, { approvals, prompts, takeovers }, tabs, agentId),
  };
}

function waitingThread(
  list: readonly AgentTask[],
  waits: ThreadWaits,
  tabs: AgentThreadTabsState,
  agentId: string,
): WaitingThread | undefined {
  const besideChat = tabs.sideIds(agentId);
  const waiting = list
    .filter((task) => isAgentTaskOpen(task) && !tabs.hidden().has(task.id) && !besideChat.includes(task.id))
    .flatMap((task) => {
      const reason = taskWaitsFor(task, waits);
      return reason ? [{ task, reason }] : [];
    })
    .sort((left, right) => right.task.updatedAt.localeCompare(left.task.updatedAt))[0];
  if (!waiting) return undefined;
  return {
    title: plainTaskTitle(waiting.task.title),
    reason: waiting.reason,
    onOpen: () => tabs.open(agentId, waiting.task.id),
  };
}

function routineTask(list: readonly AgentTask[], routineId: string): AgentTask | undefined {
  return list.find((task) => task.routineId === routineId && task.state !== "closed");
}

type TaskThread = { agentId: string; threadId: string };

export interface ThreadWaits {
  approvals: readonly AgentApproval[];
  prompts: readonly PromptEvent[];
  takeovers: readonly BrowserTakeoverRequest[];
}

export function taskWaitsFor(task: AgentTask, waits: ThreadWaits): SidebarWaitReason | undefined {
  if (taskApproval(task, waits.approvals) !== undefined) return "approval";
  if (ofTaskThread(task, waits.prompts) !== undefined) return "question";
  if (ofTaskThread(task, waits.takeovers) !== undefined) return "takeover";
  return undefined;
}

function ofTaskThread<Request extends TaskThread>(task: TaskThread, requests: readonly Request[]): Request | undefined {
  return requests.find((request) => request.agentId === task.agentId && request.threadId === task.threadId);
}
