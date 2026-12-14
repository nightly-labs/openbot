import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import {
  isAgentModelChoice,
  type QueueDelivery,
  type QueueSnapshot,
  type ReorderQueueInput,
  type RetryTurnInput,
  type SteerQueuedMessageInput,
  type UpdateQueuedMessageInput,
} from "@openbot/contracts/ipc";
import {
  AGENT_BACKGROUND_WORK_STOP_CAPABILITY,
  AGENT_BACKGROUND_WORK_STOP_ROUTE,
} from "@openbot/contracts/team-protocol/agent-background-work-v1";
import { TEAM_QUEUE_WINDOW_CAPABILITY } from "@openbot/contracts/team-protocol/current";
import {
  decodeQueueEditRequest,
  QueueEditRejectedError,
  TEAM_QUEUE_EDIT_CAPABILITY,
} from "@openbot/contracts/team-protocol/queue-edit-v1";
import { SYNC_LIMITS } from "@openbot/contracts/team-protocol/sync-v1";
import { sourceText } from "@openbot/i18n/source";
import { SteerUnsupportedError } from "../../backend/agent/queue-controls";
import { runCauseEffect } from "../../backend/effect-boundary";
import type { TeamApiAgents } from "./dependencies";
import { HttpError } from "./http-error";
import type { AgentRouteTarget, RouteOutcome, TeamApiRequestContext } from "./request-context";
import {
  memberSender,
  readJson,
  requireAgentLevel,
  requireListedAgent,
  stringArray,
  stringField,
  WEBRTC_FRAME_BODY_BUDGET,
} from "./request-helpers";

export interface AgentQueueRouteDependencies {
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
  snapshot: QueueSnapshot,
): QueueSnapshot {
  return protocol >= 7 && capabilities.has(TEAM_QUEUE_WINDOW_CAPABILITY) ? queueWindow(snapshot) : snapshot;
}

export async function routeAgentBackgroundWorkStop(
  context: TeamApiRequestContext,
  agents: Pick<TeamApiAgents, "stopBackgroundWork" | "listAgents">,
  hiddenAgentIds: ReadonlySet<string>,
): Promise<RouteOutcome> {
  const { method, url, capabilities, request, empty } = context;
  if (
    method !== "POST" ||
    url.pathname !== AGENT_BACKGROUND_WORK_STOP_ROUTE ||
    !capabilities.has(AGENT_BACKGROUND_WORK_STOP_CAPABILITY)
  )
    return "unmatched";
  const agentId = stringField(await readJson(request), "agentId");
  if (hiddenAgentIds.has(agentId)) throw new HttpError(404, sourceText("error.team.agentNotFound"));
  requireListedAgent(agents, agentId);
  requireAgentLevel(context, agentId, "chat");
  await runCauseEffect(agents.stopBackgroundWork(agentId));
  return empty(204);
}

export async function routeAgentQueue(
  context: TeamApiRequestContext,
  { agentId, action }: AgentRouteTarget,
  { agents }: AgentQueueRouteDependencies,
): Promise<RouteOutcome> {
  const { method, request, member, json, empty } = context;
  const snapshot = (value: QueueSnapshot) => json(200, queueResponse(context.protocol, context.capabilities, value));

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
    await runCauseEffect(agents.interrupt(agentId, stringField(body, "turnId"), undefined, { dropsQueued: true }));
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
