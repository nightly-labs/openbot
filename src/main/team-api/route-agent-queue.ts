import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import {
  canAdministerServer,
  isAgentModelChoice,
  type QueueChannelRequest,
  type QueueDelivery,
  type QueueSnapshot,
  type ReorderQueueInput,
  type RetryTurnInput,
  type SteerQueuedMessageInput,
  type TeamRole,
  type UpdateQueuedMessageInput,
} from "@openbot/contracts/ipc";
import { AGENT_CHANNEL_REQUESTS_CAPABILITY } from "@openbot/contracts/team-protocol/agent-channel-requests-v1";
import { TEAM_QUEUE_WINDOW_CAPABILITY } from "@openbot/contracts/team-protocol/current";
import {
  decodeQueueEditRequest,
  QueueEditRejectedError,
  TEAM_QUEUE_EDIT_CAPABILITY,
} from "@openbot/contracts/team-protocol/queue-edit-v1";
import { SYNC_LIMITS } from "@openbot/contracts/team-protocol/sync-v1";
import { sourceText } from "@openbot/i18n/source";
import { SteerUnsupportedError } from "../../backend/agent/queue-controls";
import type { ChannelService } from "../../backend/channel-service";
import { runCauseEffect } from "../../backend/effect-boundary";
import type { TeamApiAgents } from "./dependencies";
import { HttpError } from "./http-error";
import type { AgentRouteTarget, RouteOutcome, TeamApiRequestContext } from "./request-context";
import {
  memberSender,
  readJson,
  requireListedAgent,
  stringArray,
  stringField,
  WEBRTC_FRAME_BODY_BUDGET,
} from "./request-helpers";
import { visiblePeerChannels } from "./route-channels";

export interface AgentQueueRouteDependencies {
  channelRequestView: ChannelRequestView;
  agents: Pick<
    TeamApiAgents,
    | "listQueue"
    | "acknowledgeFailedTurn"
    | "cancelQueuedMessage"
    | "steerQueuedMessage"
    | "updateQueuedMessage"
    | "editQueuedMessage"
    | "reorderQueue"
    | "interrupt"
    | "retryTurn"
    | "listAgents"
  >;
}

export function queueResponse(
  protocol: number,
  capabilities: ReadonlySet<string>,
  value: QueueSnapshot,
  channelRequestView: ChannelRequestView,
): QueueSnapshot {
  const snapshot = withVisibleChannelRequests(value, capabilities, channelRequestView);
  return protocol >= 7 && capabilities.has(TEAM_QUEUE_WINDOW_CAPABILITY) ? queueWindow(snapshot) : snapshot;
}

function withVisibleChannelRequests(
  snapshot: QueueSnapshot,
  capabilities: ReadonlySet<string>,
  channelRequestView: ChannelRequestView,
): QueueSnapshot {
  if (!snapshot.channelRequests) return snapshot;
  const { channelRequests, ...queue } = snapshot;
  if (!capabilities.has(AGENT_CHANNEL_REQUESTS_CAPABILITY)) return queue;
  const shown = channelRequestView(channelRequests);
  return shown.length ? { ...queue, channelRequests: shown } : queue;
}

export type ChannelRequestView = (requests: readonly QueueChannelRequest[]) => QueueChannelRequest[];

export function channelRequestViewFor(
  channels: Pick<ChannelService, "store"> | undefined,
  member: { readonly id: string; readonly role: TeamRole | null },
  hiddenAgentIds: ReadonlySet<string>,
): ChannelRequestView {
  return (requests) => {
    if (!channels) return [];
    const visible = new Set(visiblePeerChannels(channels, member, hiddenAgentIds).map(({ id }) => id));
    const hidden: ReadonlySet<string> = canAdministerServer(member.role) ? new Set() : hiddenAgentIds;
    return requests.flatMap((request) =>
      visible.has(request.channelId)
        ? [{ ...request, agentIds: request.agentIds.filter((agentId) => !hidden.has(agentId)) }]
        : [],
    );
  };
}

export async function routeAgentQueue(
  context: TeamApiRequestContext,
  { agentId, action }: AgentRouteTarget,
  { agents, channelRequestView }: AgentQueueRouteDependencies,
): Promise<RouteOutcome> {
  const { method, request, member, json, empty } = context;
  const snapshot = (value: QueueSnapshot) =>
    json(200, queueResponse(context.protocol, context.capabilities, value, channelRequestView));

  if (method === "POST" && action === "queue/edit") {
    if (context.protocol < 3 || !context.capabilities.has(TEAM_QUEUE_EDIT_CAPABILITY))
      throw new HttpError(400, sourceText("error.team.queueEditUnsupported"));
    try {
      return snapshot(
        await runCauseEffect(
          agents.editQueuedMessage(agentId, decodeQueueEditRequest(await readJson(request)), memberSender(member)),
        ),
      );
    } catch (error) {
      if (error instanceof QueueEditRejectedError) throw new HttpError(409, error.message);
      throw error;
    }
  }
  if (method === "GET" && action === "queue") {
    return snapshot(agents.listQueue(agentId));
  }
  if (method === "POST" && action === "failures/acknowledge") {
    const body = await readJson(request);
    agents.acknowledgeFailedTurn(agentId, stringField(body, "turnId"));
    return empty(204);
  }
  if (method === "POST" && action === "queue/cancel") {
    const body = await readJson(request);
    await runCauseEffect(agents.cancelQueuedMessage(agentId, stringField(body, "deliveryId")));
    return empty(204);
  }
  if (method === "POST" && action === "queue/steer") {
    const body = await readJson(request);
    requireListedAgent(agents, agentId);
    try {
      await runCauseEffect(
        agents.steerQueuedMessage({
          agentId,
          deliveryId: stringField(body, "deliveryId"),
          expectedTurnId: stringField(body, "expectedTurnId"),
        } satisfies SteerQueuedMessageInput),
      );
    } catch (error) {
      if (error instanceof SteerUnsupportedError) throw new HttpError(409, error.message);
      throw error;
    }
    return empty(204);
  }
  if (method === "POST" && action === "queue/update") {
    const body = await readJson(request);
    await runCauseEffect(
      agents.updateQueuedMessage(
        {
          agentId,
          deliveryId: stringField(body, "deliveryId"),
          text: stringField(body, "text", true, INPUT_LIMITS.messageText),
          keepAttachmentIds: stringArray(body, "keepAttachmentIds"),
          attachmentDraftIds: stringArray(body, "attachmentDraftIds"),
        } satisfies UpdateQueuedMessageInput,
        memberSender(member),
      ),
    );
    return empty(204);
  }
  if (method === "POST" && action === "queue/reorder") {
    const body = await readJson(request);
    await runCauseEffect(
      agents.reorderQueue({
        agentId,
        deliveryIds: stringArray(body, "deliveryIds", INPUT_LIMITS.queueReorder),
      } satisfies ReorderQueueInput),
    );
    return empty(204);
  }
  if (method === "POST" && action === "interrupt") {
    const body = await readJson(request);
    requireListedAgent(agents, agentId);
    await runCauseEffect(agents.interrupt(agentId, stringField(body, "turnId")));
    return empty(204);
  }
  if (method === "POST" && (action === "retry-turn" || action === "retry-turn/model")) {
    const body = await readJson(request);
    requireListedAgent(agents, agentId);
    const model = action === "retry-turn/model" ? body.model : undefined;
    if (action === "retry-turn/model" && !isAgentModelChoice(model))
      throw new HttpError(400, sourceText("error.team.retryModelInvalid"));
    await runCauseEffect(
      agents.retryTurn({
        agentId,
        turnId: stringField(body, "turnId"),
        ...(isAgentModelChoice(model) ? { model } : {}),
      } satisfies RetryTurnInput),
    );
    return empty(204);
  }

  return "unmatched";
}

const QUEUE_WINDOW_COMPLETED_LIMIT = 100;
const QUEUE_SYNC_ROW_BODY_BUDGET = Math.floor(SYNC_LIMITS.rowBytes * 0.75);
const QUEUE_WINDOW_BYTES = Math.min(WEBRTC_FRAME_BODY_BUDGET, QUEUE_SYNC_ROW_BODY_BUDGET);
const ACTIVE_STATUSES = new Set<QueueDelivery["status"]>(["queued", "starting", "running"]);

function queueWindow(snapshot: QueueSnapshot): QueueSnapshot {
  const newestFirst = snapshot.deliveries
    .map((delivery, index) => ({ delivery, index }))
    .filter(({ delivery }) => !ACTIVE_STATUSES.has(delivery.status))
    .sort((a, b) => b.delivery.createdAt.localeCompare(a.delivery.createdAt) || b.index - a.index)
    .map(({ delivery }) => delivery);
  if (newestFirst.length === 0) return snapshot;
  const kept = new Set<QueueDelivery>();
  let bytes = Buffer.byteLength(
    JSON.stringify({
      ...snapshot,
      deliveries: snapshot.deliveries.filter(({ status }) => ACTIVE_STATUSES.has(status)),
    }),
  );
  const keep = (deliveries: QueueDelivery[]) => {
    for (const delivery of deliveries) {
      const next = bytes + Buffer.byteLength(JSON.stringify(delivery)) + 1;
      if (next > QUEUE_WINDOW_BYTES) return;
      bytes = next;
      kept.add(delivery);
    }
  };
  keep(newestFirst.filter(({ status }) => status !== "completed"));
  keep(newestFirst.filter(({ status }) => status === "completed").slice(0, QUEUE_WINDOW_COMPLETED_LIMIT));
  return {
    ...snapshot,
    deliveries: snapshot.deliveries.filter((delivery) => ACTIVE_STATUSES.has(delivery.status) || kept.has(delivery)),
  };
}
