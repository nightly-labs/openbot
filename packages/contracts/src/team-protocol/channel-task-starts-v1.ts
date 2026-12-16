import { isDynamicRecord, isString } from "../runtime-values";
import { CHANNEL_ROUTES } from "./channels-v1";
import { teamRoutePathname } from "./route-pathname";
import type { TeamProtocolV2Json } from "./webrtc-framing";

export const CHANNEL_TASK_STARTS_CAPABILITY = "channel-task-starts-v1";

const IDENTIFIER_LIMIT = 128;

function invalid(): never {
  throw new Error("Invalid channel task starts.");
}

export function withChannelTaskStarts(
  path: string,
  projected: TeamProtocolV2Json,
  source: unknown,
): TeamProtocolV2Json {
  if (teamRoutePathname(path) !== CHANNEL_ROUTES.read) return projected;
  if (!isDynamicRecord(projected) || !isDynamicRecord(source) || source.startingTaskIds === undefined) return projected;
  const tasks = Array.isArray(projected.tasks)
    ? projected.tasks.flatMap((task) => (isDynamicRecord(task) ? [task] : []))
    : [];
  const ids = source.startingTaskIds;
  if (!Array.isArray(ids) || ids.length > tasks.length) invalid();
  const seen = new Set<string>();
  for (const id of ids) {
    if (!isString(id) || id.length === 0 || id.length > IDENTIFIER_LIMIT || seen.has(id)) invalid();
    const task = tasks.find((item) => item.id === id);
    if (task?.state !== "queued" || !isString(task.ownerAgentId)) invalid();
    seen.add(id);
  }
  return { ...projected, startingTaskIds: [...seen] };
}
