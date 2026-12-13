import {
  type AgentTask,
  type ConversationMessage,
  type ConversationSnapshot,
  WORKFLOW_BUILDER_AGENT_ID,
  type WorkflowFields,
  type WorkflowGraph,
} from "@openbot/contracts/ipc";
import type { TaskEvent } from "../src/features/tasks/tasks-port";
import type { WorkflowHost } from "../src/features/workflows/workflows-port";
import type { StoryWorkflow } from "./workflow-story-data";
import { storyWorkflowHost } from "./workflow-story-host";

interface StoryBuilderEdit {
  after: number;
  node: string;
  fields: WorkflowFields;
}

export interface StoryBuilderScript {
  reply: string;
  edits: readonly StoryBuilderEdit[];
}

const TASK_LIMIT = 10;

const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

function editNode(graph: WorkflowGraph, edit: StoryBuilderEdit): WorkflowGraph {
  return {
    ...graph,
    nodes: graph.nodes.map((node) =>
      node.id === edit.node ? { ...node, fields: { ...node.fields, ...edit.fields } } : node,
    ),
  };
}

export function storyBuilderHost(workflows: readonly StoryWorkflow[], script: StoryBuilderScript): WorkflowHost {
  const base = storyWorkflowHost(workflows);
  const listeners = new Set<(event: TaskEvent) => void>();
  const conversations = new Map<string, ConversationSnapshot>();

  const emit = (event: TaskEvent) => {
    for (const listener of listeners) listener(event);
  };

  const publishTask = (task: AgentTask) =>
    emit({
      type: "agent-tasks-changed",
      snapshot: { agentId: WORKFLOW_BUILDER_AGENT_ID, tasks: [task], limit: TASK_LIMIT },
    });

  const append = (task: AgentTask, message: ConversationMessage) => {
    const stored = conversations.get(task.id);
    const snapshot: ConversationSnapshot = {
      agentId: WORKFLOW_BUILDER_AGENT_ID,
      threadId: task.threadId,
      activeTurnId: task.activeTurnId,
      revision: (stored?.revision ?? 0) + 1,
      messages: [...(stored?.messages ?? []), message],
    };
    conversations.set(task.id, snapshot);
    emit({ type: "agent-task-conversation", taskId: task.id, snapshot });
  };

  const message = (author: ConversationMessage["author"], text: string, turnId: string): ConversationMessage => ({
    id: crypto.randomUUID(),
    turnId,
    author,
    text,
    createdAt: new Date().toISOString(),
    status: "completed",
  });

  let builderSaving = false;

  const play = async (workflowId: string, task: AgentTask, turnId: string) => {
    for (const edit of script.edits) {
      await wait(edit.after);
      const detail = await base.workflows.get(workflowId);
      builderSaving = true;
      try {
        await base.workflows.saveGraph({
          workflowId,
          baseRevision: detail.revision,
          graph: editNode(detail.graph, edit),
        });
      } finally {
        builderSaving = false;
      }
    }
    await wait(600);
    append(task, message("assistant", script.reply, turnId));
    publishTask({ ...task, state: "idle", activeTurnId: null, updatedAt: new Date().toISOString() });
  };

  return {
    ...base,
    onChanged: (changed) =>
      base.onChanged((changedId, agentId, fromSync) =>
        changed(changedId, builderSaving ? WORKFLOW_BUILDER_AGENT_ID : agentId, fromSync),
      ),
    builderSupported: () => true,
    workflows: {
      ...base.workflows,
      builderSend: async (input) => {
        const idle = await base.workflows.builderSend(input);
        const turnId = crypto.randomUUID();
        const task: AgentTask = { ...idle, state: "running", activeTurnId: turnId };
        append(task, message("user", input.text, turnId));
        publishTask(task);
        void play(input.workflowId, task, turnId);
        return task;
      },
    },
    builder: {
      read: async ({ taskId }) =>
        conversations.get(taskId) ?? {
          agentId: WORKFLOW_BUILDER_AGENT_ID,
          threadId: null,
          activeTurnId: null,
          revision: 0,
          messages: [],
        },
      stop: async () => undefined,
      onEvent: (apply) => {
        listeners.add(apply);
        return () => listeners.delete(apply);
      },
      importFiles: async () => [],
      discardFile: async () => undefined,
    },
  };
}
