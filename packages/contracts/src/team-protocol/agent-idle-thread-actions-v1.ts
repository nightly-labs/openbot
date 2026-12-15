import { isDynamicRecord } from "../runtime-values";
import { type AdminDecoder, adminRoute, empty, fields, identifier, type OptionalRouteCodec } from "./admin-wire";

export const AGENT_IDLE_THREAD_ACTIONS_CAPABILITY = "agent-idle-thread-actions-v1";
export const AGENT_IDLE_THREAD_ACTIONS_ROUTES = {
  archive: "/v1/agent-threads/archive-idle",
  delete: "/v1/agent-threads/delete-idle",
} as const;

const decodeFields = fields({ agentId: identifier, taskId: identifier });
const request: AdminDecoder = (input) => {
  if (!isDynamicRecord(input) || Object.keys(input).some((key) => key !== "agentId" && key !== "taskId"))
    throw new Error("Invalid idle thread request.");
  return decodeFields(input);
};

export const AGENT_IDLE_THREAD_ACTIONS_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [AGENT_IDLE_THREAD_ACTIONS_ROUTES.archive, adminRoute(request, empty)],
  [AGENT_IDLE_THREAD_ACTIONS_ROUTES.delete, adminRoute(request, empty)],
]);
