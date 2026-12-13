import type {
  AgentApproval,
  AgentRuntimePrompt,
  AgentTask,
  AttachmentSummary,
  BrowserTakeoverRequest,
  ConversationMessage,
} from "@openbot/contracts/ipc";
import { markdownPreviewSource, markdownPreviewText } from "@openbot/contracts/markdown-preview-text";
import {
  ATTENTION_QUEUE_ITEM_LIMIT,
  ATTENTION_QUEUE_PICTURE_LIMIT,
  ATTENTION_QUEUE_SUMMARY_LIMIT,
  ATTENTION_QUEUE_TITLE_LIMIT,
  type AttentionQueueItem,
  type AttentionQueueKind,
  type AttentionQueuePicture,
} from "@openbot/contracts/team-protocol/attention-queue-v1";

export const AGENT_ATTACHMENT_ITEM_TYPE = "agent_attachment";
const TURN_ATTACHMENT_MESSAGES = 8;

export interface AttentionQueueSources {
  agents: readonly { id: string; threadId: string | null }[];
  tasks: (agentId: string) => readonly AgentTask[];
  pending: {
    prompts: readonly AgentRuntimePrompt[];
    approvals: readonly AgentApproval[];
    takeovers: readonly BrowserTakeoverRequest[];
  };
  unread: (task: AgentTask) => boolean;
  latestReply: (agentId: string, threadId: string) => ConversationMessage | null;
  turnAttachments: (agentId: string, threadId: string, turnId: string, limit: number) => ConversationMessage[];
}

interface AgentContext {
  mainThreadId: string | null;
  tasks: readonly AgentTask[];
}

function clip(text: string, limit: number): string {
  const trimmed = text.trim();
  if (trimmed.length <= limit) return trimmed;
  let kept = "";
  for (const character of trimmed) {
    if (kept.length + character.length > limit - 1) break;
    kept += character;
  }
  return `${kept}…`;
}

const plain = (text: string, limit: number) => clip(markdownPreviewText(markdownPreviewSource(text)), limit);

const finishedThread = (task: AgentTask) => task.state === "idle" && task.outcome !== null;

function picture(attachment: AttachmentSummary): AttentionQueuePicture {
  return {
    id: attachment.id,
    name: attachment.name,
    size: attachment.size,
    mimeType: attachment.mimeType,
    width: attachment.width ?? null,
    height: attachment.height ?? null,
  };
}

function replyPictures(
  sources: AttentionQueueSources,
  agentId: string,
  threadId: string,
  reply: ConversationMessage,
): AttentionQueuePicture[] {
  const own = reply.attachments ?? [];
  const generated = reply.turnId
    ? sources
        .turnAttachments(agentId, threadId, reply.turnId, TURN_ATTACHMENT_MESSAGES)
        .flatMap((message) => message.attachments ?? [])
    : [];
  const seen = new Set<string>();
  const pictures: AttentionQueuePicture[] = [];
  for (const attachment of [...own, ...generated]) {
    if (attachment.kind !== "image" || seen.has(attachment.id)) continue;
    seen.add(attachment.id);
    pictures.push(picture(attachment));
    if (pictures.length === ATTENTION_QUEUE_PICTURE_LIMIT) break;
  }
  return pictures;
}

function threadItem(sources: AttentionQueueSources, task: AgentTask): AttentionQueueItem {
  const failed = task.outcome === "failed";
  const reply = sources.latestReply(task.agentId, task.threadId);
  const replyText = reply ? plain(reply.text, ATTENTION_QUEUE_SUMMARY_LIMIT) : "";
  const errorText = task.error ? clip(task.error, ATTENTION_QUEUE_SUMMARY_LIMIT) : "";
  return {
    id: `thread:${task.id}`,
    kind: failed ? "failed" : "reply",
    agentId: task.agentId,
    taskId: task.id,
    messageId: reply?.id ?? null,
    title: clip(task.title, ATTENTION_QUEUE_TITLE_LIMIT),
    summary: (failed && errorText) || replyText || clip(task.progress ?? "", ATTENTION_QUEUE_SUMMARY_LIMIT),
    pictures: reply ? replyPictures(sources, task.agentId, task.threadId, reply) : [],
    updatedAt: task.updatedAt,
  };
}

function waitItem(
  context: AgentContext | undefined,
  wait: { id: string; kind: AttentionQueueKind; agentId: string; threadId: string; title: string; summary: string },
): AttentionQueueItem {
  const task =
    wait.threadId === context?.mainThreadId
      ? undefined
      : context?.tasks.find((entry) => entry.threadId === wait.threadId);
  return {
    id: wait.id,
    kind: wait.kind,
    agentId: wait.agentId,
    taskId: task?.id ?? null,
    messageId: null,
    title: clip(wait.title, ATTENTION_QUEUE_TITLE_LIMIT),
    summary: clip(wait.summary, ATTENTION_QUEUE_SUMMARY_LIMIT),
    pictures: [],
    updatedAt: task?.updatedAt ?? null,
  };
}

function promptText(prompt: AgentRuntimePrompt): { title: string; summary: string } {
  const [first] = prompt.questions;
  if (!first) return { title: "", summary: "" };
  const header = first.header.trim();
  return header ? { title: header, summary: first.question } : { title: first.question, summary: first.detail ?? "" };
}

function approvalText(approval: AgentApproval): { title: string; summary: string } {
  const command = approval.command?.trim() ?? "";
  const reason = approval.reason?.trim() ?? "";
  if (command) return { title: command, summary: reason || (approval.cwd ?? "") };
  return { title: reason, summary: approval.cwd ?? "" };
}

const newestFirst = (left: AttentionQueueItem, right: AttentionQueueItem) =>
  (right.updatedAt ?? "").localeCompare(left.updatedAt ?? "");

export function buildAttentionQueue(sources: AttentionQueueSources): AttentionQueueItem[] {
  const contexts = new Map<string, AgentContext>(
    sources.agents.map((agent) => [agent.id, { mainThreadId: agent.threadId, tasks: sources.tasks(agent.id) }]),
  );
  const waits: AttentionQueueItem[] = [
    ...sources.pending.prompts.flatMap((prompt) =>
      contexts.has(prompt.agentId)
        ? [
            waitItem(contexts.get(prompt.agentId), {
              id: `prompt:${prompt.agentId}:${prompt.requestId}`,
              kind: "question",
              agentId: prompt.agentId,
              threadId: prompt.threadId,
              ...promptText(prompt),
            }),
          ]
        : [],
    ),
    ...sources.pending.approvals.flatMap((approval) =>
      contexts.has(approval.agentId)
        ? [
            waitItem(contexts.get(approval.agentId), {
              id: `approval:${approval.agentId}:${approval.requestId}`,
              kind: "approval",
              agentId: approval.agentId,
              threadId: approval.threadId,
              ...approvalText(approval),
            }),
          ]
        : [],
    ),
    ...sources.pending.takeovers.flatMap((takeover) =>
      contexts.has(takeover.agentId)
        ? [
            waitItem(contexts.get(takeover.agentId), {
              id: `takeover:${takeover.agentId}:${takeover.requestId}`,
              kind: "takeover",
              agentId: takeover.agentId,
              threadId: takeover.threadId,
              title: "",
              summary: "",
            }),
          ]
        : [],
    ),
  ];
  const waitingThreads = new Set(
    [...sources.pending.prompts, ...sources.pending.approvals, ...sources.pending.takeovers].map(
      (pending) => `${pending.agentId}:${pending.threadId}`,
    ),
  );
  const candidates = [...contexts.values()]
    .flatMap((context) =>
      context.tasks.filter((task) => finishedThread(task) && !waitingThreads.has(`${task.agentId}:${task.threadId}`)),
    )
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
  const threads: AttentionQueueItem[] = [];
  for (const task of candidates) {
    if (waits.length + threads.length >= ATTENTION_QUEUE_ITEM_LIMIT) break;
    if (sources.unread(task)) threads.push(threadItem(sources, task));
  }
  return [...waits.sort(newestFirst), ...threads].slice(0, ATTENTION_QUEUE_ITEM_LIMIT);
}
