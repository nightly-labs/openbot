import { type DynamicRecord, isDynamicRecord, isString } from "../runtime-values";
import { CHANNEL_ROUTES } from "./channels-v1";
import { teamRoutePathname } from "./route-pathname";
import type { TeamProtocolV2Json } from "./webrtc-framing";

export const CHANNEL_TASK_WAITS_V2_CAPABILITY = "channel-task-waits-v2";

const IDENTIFIER_LIMIT = 128;
const CHANNEL_NAME_LIMIT = 80;
const FOLDER_NAME_LIMIT = 255;
const AGENT_LIMIT = 16;

function identifier(value: unknown): value is string {
  return isString(value) && value.length > 0 && value.length <= IDENTIFIER_LIMIT;
}

function boundedName(value: unknown, limit: number): value is string {
  return isString(value) && value.length > 0 && value.length <= limit;
}

function invalid(): never {
  throw new Error("Invalid channel task waits.");
}

function projectWait(wait: DynamicRecord, taskId: string, agentId: string, agentWorking: boolean): TeamProtocolV2Json {
  if (agentWorking && wait.reason === "agent-working") return { taskId, agentId, reason: "agent-working" };
  if (wait.reason === "channel-full") {
    const working = wait.workingAgentIds;
    if (working === undefined) return { taskId, agentId, reason: "channel-full" };
    if (!Array.isArray(working) || working.length > AGENT_LIMIT || !working.every(identifier)) invalid();
    return { taskId, agentId, reason: "channel-full", workingAgentIds: [...working] };
  }
  if (wait.reason === "resource") {
    const holder = wait.holderAgentId;
    if (holder !== undefined && !identifier(holder)) invalid();
    const place: { [key: string]: TeamProtocolV2Json } =
      wait.resource === "browser" && wait.folderName === undefined
        ? { resource: "browser" }
        : wait.resource === "folder" && boundedName(wait.folderName, FOLDER_NAME_LIMIT)
          ? { resource: "folder", folderName: wait.folderName }
          : invalid();
    const projected = { taskId, agentId, reason: "resource", ...place };
    return holder === undefined ? projected : { ...projected, holderAgentId: holder };
  }
  if (wait.reason !== "agent-busy" || !identifier(wait.channelId) || !boundedName(wait.channelName, CHANNEL_NAME_LIMIT))
    invalid();
  return { taskId, agentId, reason: "agent-busy", channelId: wait.channelId, channelName: wait.channelName };
}

export function withChannelTaskWaitsV2(
  path: string,
  projected: TeamProtocolV2Json,
  source: unknown,
  agentWorking = false,
): TeamProtocolV2Json {
  if (teamRoutePathname(path) !== CHANNEL_ROUTES.read) return projected;
  if (!isDynamicRecord(projected) || !isDynamicRecord(source) || source.waits === undefined) return projected;
  const tasks = Array.isArray(projected.tasks)
    ? projected.tasks.flatMap((task) => (isDynamicRecord(task) ? [task] : []))
    : [];
  const waits = source.waits;
  if (!Array.isArray(waits) || waits.length > tasks.length) invalid();
  const seen = new Set<string>();
  return {
    ...projected,
    waits: waits.map((wait): TeamProtocolV2Json => {
      if (!isDynamicRecord(wait) || !identifier(wait.taskId) || !identifier(wait.agentId) || seen.has(wait.taskId))
        invalid();
      seen.add(wait.taskId);
      const task = tasks.find((item) => item.id === wait.taskId);
      if (task?.state !== "queued" || task.ownerAgentId !== wait.agentId) invalid();
      return projectWait(wait, wait.taskId, wait.agentId, agentWorking);
    }),
  };
}
