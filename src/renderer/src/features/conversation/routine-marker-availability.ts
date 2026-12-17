import type { AgentMessage, ChatActionMarkerModel } from "@openbot/ui/data";
import { createMemo } from "solid-js";
import { remoteRoutineRecovery } from "../servers/server-capabilities";
import type { ConversationProps } from "./conversation-types";
import { createChatWebhookRoutines } from "./RoutineWebhookChatCard";
import { desktopChatEventRoutinesApi } from "./routine-webhooks-api";

type RoutineMarkerProps = Pick<ConversationProps, "agent" | "server" | "runtime" | "routines" | "availableRoutineIds">;

export function routineMarkerAvailable(
  marker: ChatActionMarkerModel,
  availableRoutineIds: readonly string[] | undefined,
): boolean {
  if (!("routineId" in marker)) return true;
  if (marker.kind === "routine-lifecycle" && marker.action === "deleted") return false;
  return availableRoutineIds?.includes(marker.routineId) === true;
}

export function createWebhookRoutineSource(props: RoutineMarkerProps, needed: () => boolean) {
  return createMemo(
    () => {
      const agentId = props.agent?.id;
      const api = needed() ? desktopChatEventRoutinesApi(props.server, props.runtime) : undefined;
      return agentId && api
        ? { api, agentId, serverId: props.server?.id, recovery: remoteRoutineRecovery(props.server) }
        : undefined;
    },
    {
      equals: (left, right) =>
        left?.agentId === right?.agentId && left?.serverId === right?.serverId && left?.recovery === right?.recovery,
    },
  );
}

export function withWebhookRoutineIds(
  availableRoutineIds: readonly string[] | undefined,
  webhookRoutines: readonly { id: string }[],
): readonly string[] | undefined {
  return availableRoutineIds ? [...availableRoutineIds, ...webhookRoutines.map((routine) => routine.id)] : undefined;
}

export function createThreadRoutineAvailability(props: RoutineMarkerProps, messages: () => readonly AgentMessage[]) {
  const webhookRoutinesNeeded = createMemo(() => {
    if (!props.routines) return false;
    const scheduled = new Set(props.routines.map((routine) => routine.id));
    return messages().some((message) => {
      const marker = message.actionMarker;
      return marker?.kind === "routine-run" && !scheduled.has(marker.routineId);
    });
  });
  const webhookRoutines = createChatWebhookRoutines(createWebhookRoutineSource(props, webhookRoutinesNeeded));
  const availableRoutineIds = createMemo(() =>
    withWebhookRoutineIds(props.availableRoutineIds, webhookRoutines.state.routines),
  );
  return (marker: ChatActionMarkerModel) => routineMarkerAvailable(marker, availableRoutineIds());
}
