import type { ChannelMessage, ChannelTask, ChannelTaskState } from "@openbot/contracts/ipc";
import { Cause, Effect } from "effect";
import { isTaskAnswer } from "./channel-history";
import {
  type ChannelService,
  channelHandoffSenderAgentId,
  channelHandoffSenderTaskId,
  channelResultId,
} from "./channel-service";
import type { MailboxStore } from "./mailbox-store";

const RETURN_KEY_PREFIX = "channel-request-result:";
const RECENT_MESSAGES = 400;
const ERROR_CHARACTERS = 2_000;
const ANSWER_CHARACTERS = 90_000;
const RETURNED_STATES: ReadonlySet<ChannelTaskState> = new Set(["completed", "failed", "cancelled", "paused"]);
const OPEN_STATES: readonly ChannelTaskState[] = ["queued", "running", "waiting"];

export interface ChannelRequestReturnHooks {
  agentExists(agentId: string): boolean;
  taskOpen(taskId: string): boolean;
  delivered(recipientAgentId: string, deliveryIds: readonly string[]): Effect.Effect<void>;
  error(error: unknown): void;
}

interface PendingReturn {
  key: string;
  task: ChannelTask;
  request: ChannelMessage;
  requesterId: string;
}

export class ChannelRequestReturns {
  readonly #channels: ChannelService;
  readonly #mailbox: MailboxStore;
  readonly #hooks: ChannelRequestReturnHooks;
  readonly #handled = new Set<string>();
  readonly #noted = new Set<string>();
  #restored = false;

  constructor(channels: ChannelService, mailbox: MailboxStore, hooks: ChannelRequestReturnHooks) {
    this.#channels = channels;
    this.#mailbox = mailbox;
    this.#hooks = hooks;
  }

  restore(): void {
    for (const channelId of this.#channels.store.ids())
      for (const task of this.#channels.store.tasks(channelId))
        if (returned(task)) {
          this.#handled.add(returnKey(task));
          this.#noted.add(task.id);
        }
    this.#restored = true;
  }

  awaitsResult(agentId: string, taskId: string | null, turnIds: ReadonlySet<string> | null): boolean {
    return this.#channels.store.ids().some((channelId) =>
      this.#channels.store.tasksInStates(channelId, OPEN_STATES).some((task) => {
        if (task.parentTaskId !== null) return false;
        const request = this.#handoffRequest(channelId, task);
        return (
          request !== null &&
          channelHandoffSenderAgentId(request) === agentId &&
          this.#returnTaskId(request) === taskId &&
          (turnIds === null || turnIds.has(this.#channels.handoffTurnId(request.id) ?? ""))
        );
      }),
    );
  }

  #returnTaskId(request: ChannelMessage): string | null {
    const requesterTaskId = channelHandoffSenderTaskId(request);
    return requesterTaskId && this.#hooks.taskOpen(requesterTaskId) ? requesterTaskId : null;
  }

  readonly reconcile = Effect.fn("ChannelRequestReturns.reconcile")(function* (
    this: ChannelRequestReturns,
    channelId: string,
  ) {
    if (!this.#restored || !this.#channels.store.exists(channelId)) return;
    const pending = this.#pending(channelId);
    if (!pending.length) return;
    const channel = this.#channels.store.get(channelId);
    const recent = this.#channels.store.messages(channelId, Number.MAX_SAFE_INTEGER, RECENT_MESSAGES);
    for (const item of pending)
      yield* this.#send(item, channelId, channel.name, channel.leadAgentId, recent).pipe(
        Effect.catchCause((cause) =>
          Cause.hasInterruptsOnly(cause)
            ? Effect.failCause(cause)
            : Effect.sync(() => this.#hooks.error(Cause.squash(cause))),
        ),
      );
  });

  #pending(channelId: string): PendingReturn[] {
    return this.#channels.store.tasks(channelId).flatMap((task) => {
      if (!returned(task)) {
        this.#noted.delete(task.id);
        return [];
      }
      const key = returnKey(task);
      if (this.#handled.has(key)) return [];
      this.#handled.add(key);
      if (task.state === "paused" && this.#noted.has(task.id)) return [];
      if (task.state === "failed" && this.#failureReturnedBefore(task)) return [];
      this.#noted.add(task.id);
      const routed = this.#channels.store.message(channelId, task.requestMessageId);
      if (routed && movedToOpenTask(task, routed)) return [];
      const request = this.#handoffRequest(channelId, task);
      const requesterId = request ? channelHandoffSenderAgentId(request) : null;
      if (!request || !requesterId) return [];
      return [{ key, task, request, requesterId }];
    });
  }

  #failureReturnedBefore(task: ChannelTask): boolean {
    for (let revision = 0; revision < task.revision; revision += 1)
      if (this.#mailbox.hasIdempotencyKey(returnKey({ ...task, revision }))) return true;
    return false;
  }

  #handoffRequest(channelId: string, task: ChannelTask): ChannelMessage | null {
    for (const id of new Set([task.requestMessageId, ...task.sourceMessageIds.toReversed()])) {
      const message = this.#channels.store.message(channelId, id);
      if (message && channelHandoffSenderAgentId(message)) return message;
    }
    return null;
  }

  readonly #send = Effect.fn("ChannelRequestReturns.send")(function* (
    this: ChannelRequestReturns,
    { key, task, request, requesterId }: PendingReturn,
    channelId: string,
    channelName: string,
    leadAgentId: string | null,
    recent: readonly ChannelMessage[],
  ) {
    const senderAgentId = task.ownerAgentId ?? leadAgentId;
    if (!senderAgentId || !this.#hooks.agentExists(senderAgentId) || !this.#hooks.agentExists(requesterId)) return;
    const answer = task.state === "completed" ? this.#answer(channelId, task, request, recent) : null;
    const sourcePaths = answer ? yield* this.#attachmentPaths(answer) : [];
    const taskId = this.#returnTaskId(request);
    const receipt = yield* this.#mailbox.enqueue({
      sender: { kind: "agent", agentId: senderAgentId },
      recipientAgentIds: [requesterId],
      text: returnText(task, channelId, channelName, answer),
      sourcePaths,
      replyToMessageId: request.id,
      ...(taskId ? { taskId } : {}),
      expectsReply: false,
      idempotencyKey: key,
    });
    yield* this.#hooks.delivered(
      requesterId,
      receipt.deliveries.map((delivery) => delivery.id),
    );
  });

  #answer(
    channelId: string,
    task: ChannelTask,
    request: ChannelMessage,
    recent: readonly ChannelMessage[],
  ): ChannelMessage | null {
    const [latest] = this.#channels.store
      .assignments(channelId)
      .filter((assignment) => assignment.taskId === task.id)
      .sort((left, right) => right.taskRevision - left.taskRevision);
    const result = latest ? this.#channels.store.message(channelId, channelResultId(latest)) : null;
    if (result && !result.superseded && result.message.text.trim()) return result;
    return (
      recent.findLast(
        (message) => message.sequence > request.sequence && !message.superseded && isTaskAnswer(message, task.id),
      ) ?? null
    );
  }

  #attachmentPaths(answer: ChannelMessage): Effect.Effect<string[]> {
    return Effect.forEach(answer.message.attachments ?? [], (item) => this.#mailbox.resolveAttachment(item.id)).pipe(
      Effect.map((resolved) => resolved.flatMap((item) => (item ? [item.path] : []))),
      Effect.orElseSucceed(() => []),
    );
  }
}

function returned(task: ChannelTask): boolean {
  return task.parentTaskId === null && RETURNED_STATES.has(task.state);
}

function movedToOpenTask(task: ChannelTask, request: ChannelMessage): boolean {
  return (
    task.state === "cancelled" && task.ownerAgentId === null && request.taskId !== null && request.taskId !== task.id
  );
}

function returnKey(task: ChannelTask): string {
  return `${RETURN_KEY_PREFIX}${task.id}:${task.revision}:${task.state}`;
}

function returnText(task: ChannelTask, channelId: string, channelName: string, answer: ChannelMessage | null): string {
  const origin = `Channel: ${channelName} (${channelId}). This answers your openbot.send_to_channel request.`;
  if (task.state === "completed")
    return [
      origin,
      answer?.message.text.trim().slice(0, ANSWER_CHARACTERS) || "The member finished without a written result.",
    ].join("\n");
  const reason = (task.error ?? "").trim().slice(0, ERROR_CHARACTERS);
  const continueNext =
    "Next: Do not send the request again. A person can continue the task in the channel, and its result then comes back here.";
  if (task.state === "paused")
    return [
      origin,
      "Status: paused",
      `Result: OpenBot note, not written by this member: the channel task stopped before it finished. ${reason}`.trim(),
      continueNext,
    ].join("\n");
  if (task.state === "failed")
    return [
      origin,
      "Status: blocked",
      `Result: OpenBot note, not written by this member: the channel task failed before it finished. ${reason}`.trim(),
      continueNext,
    ].join("\n");
  return [
    origin,
    "Status: blocked",
    `Result: OpenBot note, not written by this member: the channel task was cancelled before it finished. ${reason}`.trim(),
    "Unblock: Read the channel, then send the request again if you still need the result.",
  ].join("\n");
}
