import { isIdentifier } from "../ipc-bounded-values";
import { isDynamicRecord } from "../runtime-values";
import { CHANNEL_ROUTES } from "./channels-v1";
import { teamRoutePathname } from "./route-pathname";
import type { TeamProtocolV2Json } from "./webrtc-framing";

function rule(value: unknown) {
  if (value === "wait" || value === "backup" || value === "lead") return value;
  throw new Error("Invalid channel retry rule.");
}

export function channelRetryRequest(path: string, value: unknown): TeamProtocolV2Json | null {
  if (teamRoutePathname(path) !== CHANNEL_ROUTES.command || !isDynamicRecord(value)) return null;
  const { type, operationId, channelId, taskId, revision } = value;
  if (type !== "set-retry" && type !== "retry-now" && type !== "pause-retry") return null;
  if (!isIdentifier(channelId) || !isIdentifier(operationId)) throw new Error("Invalid channel retry command.");
  if (type === "set-retry") return { type, operationId, channelId, rule: rule(value.rule) };
  if (!isIdentifier(taskId) || typeof revision !== "number" || !Number.isSafeInteger(revision) || revision < 0)
    throw new Error("Invalid channel retry task.");
  return { type, operationId, channelId, taskId, revision };
}

function channel(base: TeamProtocolV2Json, source: unknown): TeamProtocolV2Json {
  if (!isDynamicRecord(base) || !isDynamicRecord(source) || source.retryRule === undefined) return base;
  return { ...base, retryRule: rule(source.retryRule) };
}

function task(base: TeamProtocolV2Json, source: unknown): TeamProtocolV2Json {
  if (!isDynamicRecord(base) || !isDynamicRecord(source) || source.retry === undefined) return base;
  if (!isDynamicRecord(source.retry)) throw new Error("Invalid channel retry.");
  const { attempt, limit, at, fallback } = source.retry;
  if (
    (limit !== 1 && limit !== 3) ||
    typeof attempt !== "number" ||
    !Number.isInteger(attempt) ||
    attempt < 1 ||
    attempt > limit ||
    !(at === null || (typeof at === "number" && Number.isSafeInteger(at) && at >= 0)) ||
    !(fallback === undefined || (at === null && (fallback === "backup" || fallback === "lead")))
  )
    throw new Error("Invalid channel retry.");
  return { ...base, retry: { attempt, limit, at, ...(fallback === undefined ? {} : { fallback }) } };
}

export function withChannelRetry(path: string, base: TeamProtocolV2Json, source: unknown): TeamProtocolV2Json {
  const route = teamRoutePathname(path);
  if (route === CHANNEL_ROUTES.command) return channel(base, source);
  if (route === CHANNEL_ROUTES.list && Array.isArray(base) && Array.isArray(source))
    return base.map((item, index) => channel(item, source[index]));
  if (route !== CHANNEL_ROUTES.read || !isDynamicRecord(base) || !isDynamicRecord(source)) return base;
  const tasks = source.tasks;
  if (!Array.isArray(base.tasks) || !Array.isArray(tasks)) throw new Error("Invalid channel tasks.");
  return {
    ...base,
    channel: channel(base.channel ?? null, source.channel),
    tasks: base.tasks.map((item, index) => task(item, tasks[index])),
  };
}
