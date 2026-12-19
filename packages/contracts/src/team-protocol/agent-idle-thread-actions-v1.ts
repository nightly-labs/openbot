import { isDynamicRecord } from "../runtime-values";
import { type AdminDecoder, adminRoute, empty, fields, identifier, type OptionalRouteCodec } from "./admin-wire";

export const AGENT_IDLE_THREAD_ACTIONS_CAPABILITY = "agent-idle-thread-actions-v1";
export const AGENT_IDLE_THREAD_ACTIONS_ROUTES = {
  archive: "/v1/agent-threads/archive-idle",
  delete: "/v1/agent-threads/delete-idle",
} as const;

export function decodeThreadArchive(value: unknown): { closedAt: string } {
  if (!isDynamicRecord(value)) throw new Error("Invalid thread archive.");
  return { closedAt: identifier(value.closedAt) };
}

const decodeFields = fields({ agentId: identifier, taskId: identifier });
const request: AdminDecoder = (input) => {
  if (!isDynamicRecord(input) || Object.keys(input).some((key) => key !== "agentId" && key !== "taskId"))
    throw new Error("Invalid idle thread request.");
  return decodeFields(input);
};

export const AGENT_IDLE_THREAD_ACTIONS_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [AGENT_IDLE_THREAD_ACTIONS_ROUTES.archive, adminRoute(request, decodeThreadArchive)],
  [
    AGENT_IDLE_THREAD_ACTIONS_ROUTES.delete,
    adminRoute((value) => {
      if (!isDynamicRecord(value)) throw new Error("Invalid idle thread deletion.");
      const { closedAt, ...rest } = value;
      request(rest);
      return {
        agentId: identifier(rest.agentId),
        taskId: identifier(rest.taskId),
        closedAt: closedAt === null ? null : identifier(closedAt),
      };
    }, empty),
  ],
]);
