import { FEEDBACK_CHECK_CAPABILITY } from "@openbot/contracts/feedback";
import type { ConversationMessage, ConversationSnapshot } from "@openbot/contracts/ipc";
import { guardedDecoder } from "@openbot/contracts/ipc-decoding";
import { AGENT_ARCHIVED_THREADS_CAPABILITY } from "@openbot/contracts/team-protocol/agent-archived-threads-v1";
import { AGENT_IDLE_THREAD_ACTIONS_CAPABILITY } from "@openbot/contracts/team-protocol/agent-idle-thread-actions-v1";
import { AGENT_QUEUE_TASK_CAPABILITY } from "@openbot/contracts/team-protocol/agent-queue-task-v1";
import { AGENT_TASKS_CAPABILITY } from "@openbot/contracts/team-protocol/agent-tasks-v1";
import {
  AGENT_THREAD_BRANCHES_CAPABILITY,
  withAgentThreadBranches,
} from "@openbot/contracts/team-protocol/agent-thread-branches-v1";
import { AGENT_THREAD_FILES_CAPABILITY } from "@openbot/contracts/team-protocol/agent-thread-files-v1";
import { AGENT_THREAD_PAGES_CAPABILITY } from "@openbot/contracts/team-protocol/agent-thread-pages-v1";
import {
  AGENT_THREAD_QUEUE_CAPABILITY,
  AGENT_THREAD_QUEUE_ROUTES,
  isAgentThreadQueues,
  withAgentThreadQueues,
} from "@openbot/contracts/team-protocol/agent-thread-queue-v1";
import { AGENT_THREAD_READS_CAPABILITY } from "@openbot/contracts/team-protocol/agent-thread-reads-v1";
import { AGENT_THREAD_REPLIES_CAPABILITY } from "@openbot/contracts/team-protocol/agent-thread-replies-v1";
import {
  AGENT_THREAD_REQUESTS_CAPABILITY,
  AGENT_THREAD_REQUESTS_ROUTES,
  isAgentThreadRequests,
  withAgentThreadRequests,
} from "@openbot/contracts/team-protocol/agent-thread-requests-v1";
import { AGENT_THREADS_CAPABILITY } from "@openbot/contracts/team-protocol/agent-threads-v1";
import { MESSAGE_DELETE_CAPABILITY, MESSAGE_DELETE_ROUTES } from "@openbot/contracts/team-protocol/message-delete-v1";
import { MESSAGE_PINS_CAPABILITY } from "@openbot/contracts/team-protocol/message-pins-v1";
import { ROUTINE_CARDS_CAPABILITY } from "@openbot/contracts/team-protocol/routine-cards-v1";
import { runTeamEffect } from "@openbot/team-client";
import {
  agentTaskControl,
  archiveIdleAgentThread,
  branchAgentThread,
  cancelQueuedMessage,
  deleteIdleAgentThread,
  listAgentTasks,
  listAgentThreadBranches,
  listArchivedAgentTasks,
  markAgentThreadRead,
  readAgentTask,
  readAgentThreadAround,
  readAgentThreadPage,
  renameAgentThread,
  runQueuedMessageAsAgentTask,
  sendAgentTaskMessage,
  startAgentTask,
  steerQueuedMessage,
  stopRoutineRun,
  type TeamApiRequest,
  type TeamRequestError,
} from "@openbot/team-client/team-api-requests";
import { Effect } from "effect";
import { onCleanup, untrack } from "solid-js";
import type { AgentTasksPort } from "../agent-tasks/agent-tasks-port";
import { createAgentTasks, isAgentTaskEvent } from "../agent-tasks/agent-tasks-state";
import { createAgentThreadTabs } from "../agent-threads/agent-thread-tabs";
import type { WebWorkspace } from "./web-client-context";

export function withoutPreviewUrls(snapshot: ConversationSnapshot): ConversationSnapshot {
  return {
    ...snapshot,
    messages: snapshot.messages.map(withoutMessagePreviewUrls),
  };
}

function withoutMessagePreviewUrls(message: ConversationMessage): ConversationMessage {
  const { voiceRecording, ...rest } = message;
  if (!message.attachments && !voiceRecording) return message;
  return {
    ...rest,
    ...(message.attachments
      ? { attachments: message.attachments.map((attachment) => ({ ...attachment, previewUrl: null })) }
      : {}),
    ...(voiceRecording ? { voiceRecording: { ...voiceRecording, previewUrl: null } } : {}),
  };
}

const decodeThreadQueues = guardedDecoder(isAgentThreadQueues, "agent thread queue response");
const decodeThreadRequests = guardedDecoder(isAgentThreadRequests, "agent thread requests response");

function webAgentTasksPort(
  request: () => TeamApiRequest,
  branchable: () => boolean,
  queued: () => boolean,
  requested: () => boolean,
  supportsOpeningChat: () => boolean,
): AgentTasksPort {
  const run = async <A>(call: (request: TeamApiRequest) => Effect.Effect<A, TeamRequestError>) =>
    runTeamEffect(call(request()).pipe(Effect.mapError((error) => error.cause)));
  const queue: NonNullable<AgentTasksPort["queue"]> = {
    cancelQueuedMessage: (input) => run((host) => cancelQueuedMessage(host, input)),
    steerQueuedMessage: (input) => run((host) => steerQueuedMessage(host, input)),
    reorderQueue: async ({ agentId, taskId, deliveryIds }) => {
      if (taskId === undefined) return;
      await request()("POST", AGENT_THREAD_QUEUE_ROUTES.reorder, () => undefined, { agentId, taskId, deliveryIds });
    },
  };
  return {
    listTasks: async (agentId) => {
      const api = request();
      const withRequests = untrack(requested);
      const withQueues = untrack(queued);
      const [snapshot, branches] = await Promise.all([
        run((host) => listAgentTasks(host, agentId)),
        untrack(branchable) ? run((host) => listAgentThreadBranches(host, agentId)) : null,
      ]);
      const withBranches = branches ? withAgentThreadBranches(snapshot, branches) : snapshot;
      if (snapshot.readOnly) return withBranches;
      const [requests, queues] = await Promise.all([
        withRequests ? api("POST", AGENT_THREAD_REQUESTS_ROUTES.list, decodeThreadRequests, { agentId }) : null,
        withQueues ? api("POST", AGENT_THREAD_QUEUE_ROUTES.list, decodeThreadQueues, { agentId }) : null,
      ]);
      const tasks = requests ? withAgentThreadRequests(withBranches, requests) : withBranches;
      return queues ? withAgentThreadQueues(tasks, queues) : tasks;
    },
    get queue() {
      return queued() ? queue : undefined;
    },
    listArchivedTasks: (input) => run((host) => listArchivedAgentTasks(host, input)),
    readTask: (input) =>
      run((host) =>
        readAgentTask(host, input, input.openingChat === true && untrack(supportsOpeningChat)).pipe(
          Effect.map(withoutPreviewUrls),
        ),
      ),
    readTaskPage: (input) =>
      run((host) =>
        readAgentThreadPage(host, input).pipe(
          Effect.map((page) => ({ ...page, conversation: withoutPreviewUrls(page.conversation) })),
        ),
      ),
    readTaskAround: (input) =>
      run((host) =>
        readAgentThreadAround(host, input).pipe(
          Effect.map((part) => ({ ...part, conversation: withoutPreviewUrls(part.conversation) })),
        ),
      ),
    startTask: (input) => run((host) => startAgentTask(host, input)),
    sendToTask: (input) => run((host) => sendAgentTaskMessage(host, input)),
    stopRoutineRun: (input) => run((host) => stopRoutineRun(host, input)),
    stopTask: (input) => run((host) => agentTaskControl(host, "stop", input)),
    archiveIdleTask: (input) => run((host) => archiveIdleAgentThread(host, input)),
    reopenTask: (input) => run((host) => agentTaskControl(host, "reopen", input)),
    renameTask: (input) => run((host) => renameAgentThread(host, input)),
    deleteIdleTask: (input) => run((host) => deleteIdleAgentThread(host, input)),
    markTaskRead: (input) => run((host) => markAgentThreadRead(host, input)),
    branchTask: (input) => run((host) => branchAgentThread(host, input)),
    runQueuedMessageAsTask: (input) => run((host) => runQueuedMessageAsAgentTask(host, input)),
    deleteTaskMessage: async ({ agentId, taskId, messageId }) => {
      await request()("POST", MESSAGE_DELETE_ROUTES.task, () => undefined, { agentId, taskId, messageId });
    },
  };
}

export function createWebAgentThreads(options: {
  canChat: (agentId: string) => boolean;
  workspace: Pick<WebWorkspace, "state" | "onHostEvent" | "onHostResync">;
  hostId: string;
  request: () => TeamApiRequest;
}) {
  const { workspace, hostId } = options;
  const branchable = () => workspace.state.capabilities.includes(AGENT_THREAD_BRANCHES_CAPABILITY);
  const queued = () => workspace.state.capabilities.includes(AGENT_THREAD_QUEUE_CAPABILITY);
  const requested = () => workspace.state.capabilities.includes(AGENT_THREAD_REQUESTS_CAPABILITY);
  const routineCards = () => workspace.state.capabilities.includes(ROUTINE_CARDS_CAPABILITY);
  const port = webAgentTasksPort(
    options.request,
    branchable,
    queued,
    requested,
    () => routineCards() || workspace.state.capabilities.includes(FEEDBACK_CHECK_CAPABILITY),
  );
  const tasks = createAgentTasks({
    canChat: options.canChat,
    port: () => port,
    activeAgentId: () => workspace.state.selectedId ?? undefined,
    queuedMessageMovable: () => workspace.state.capabilities.includes(AGENT_QUEUE_TASK_CAPABILITY),
    available: () => workspace.state.capabilities.includes(AGENT_TASKS_CAPABILITY),
    routineCards,
    editable: () => workspace.state.capabilities.includes(AGENT_THREADS_CAPABILITY),
    safeActions: () => workspace.state.capabilities.includes(AGENT_IDLE_THREAD_ACTIONS_CAPABILITY),
    readable: () => workspace.state.capabilities.includes(AGENT_THREAD_READS_CAPABILITY),
    branchable,
    filesAccepted: () => workspace.state.capabilities.includes(AGENT_THREAD_FILES_CAPABILITY),
    repliable: () => workspace.state.capabilities.includes(AGENT_THREAD_REPLIES_CAPABILITY),
    messageDeletable: () => workspace.state.capabilities.includes(MESSAGE_DELETE_CAPABILITY),
    pageable: () => workspace.state.capabilities.includes(AGENT_THREAD_PAGES_CAPABILITY),
    aroundReadable: () => workspace.state.capabilities.includes(MESSAGE_PINS_CAPABILITY),
    archivedPageable: () => workspace.state.capabilities.includes(AGENT_ARCHIVED_THREADS_CAPABILITY),
    queuesListed: queued,
    reloadKey: () => null,
  });
  const tabs = createAgentThreadTabs({
    serverId: () => hostId,
    activeAgentId: () => workspace.state.selectedId ?? undefined,
    tasks,
  });
  onCleanup(
    workspace.onHostEvent((event) => {
      if (workspace.state.host?.hostId !== hostId) return;
      if (event.type === "agent-task-conversation")
        tasks.applyEvent({ ...event, snapshot: withoutPreviewUrls(event.snapshot) });
      else if (isAgentTaskEvent(event)) tasks.applyEvent(event);
    }),
  );
  onCleanup(
    workspace.onHostResync(() => {
      if (workspace.state.host?.hostId === hostId) tasks.reload();
    }),
  );
  return { tasks, tabs };
}
