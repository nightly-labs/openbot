import { isIdentifier } from "../ipc-bounded-values";
import { isChannelParallelLimit } from "../ipc-chat-channels";
import { isDynamicRecord } from "../runtime-values";
import { CHANNEL_ROUTES } from "./channels-v1";
import { teamRoutePathname } from "./route-pathname";
import type { TeamProtocolV2Json } from "./webrtc-framing";

function limit(value: unknown): number {
  if (isChannelParallelLimit(value)) return value;
  throw new Error("Invalid channel parallel limit.");
}

export function channelParallelLimitRequest(path: string, value: unknown): TeamProtocolV2Json | null {
  if (teamRoutePathname(path) !== CHANNEL_ROUTES.command || !isDynamicRecord(value)) return null;
  if (value.type !== "set-parallel-limit") return null;
  const { operationId, channelId } = value;
  if (!isIdentifier(channelId) || !isIdentifier(operationId))
    throw new Error("Invalid channel parallel limit command.");
  return { type: value.type, operationId, channelId, limit: limit(value.limit) };
}

function channel(base: TeamProtocolV2Json, source: unknown): TeamProtocolV2Json {
  if (!isDynamicRecord(base) || !isDynamicRecord(source) || source.parallelLimit === undefined) return base;
  return { ...base, parallelLimit: limit(source.parallelLimit) };
}

export function withChannelParallelLimit(path: string, base: TeamProtocolV2Json, source: unknown): TeamProtocolV2Json {
  const route = teamRoutePathname(path);
  if (route === CHANNEL_ROUTES.command) return channel(base, source);
  if (route === CHANNEL_ROUTES.list && Array.isArray(base) && Array.isArray(source))
    return base.map((item, index) => channel(item, source[index]));
  if (route !== CHANNEL_ROUTES.read || !isDynamicRecord(base) || !isDynamicRecord(source)) return base;
  return { ...base, channel: channel(base.channel ?? null, source.channel) };
}
