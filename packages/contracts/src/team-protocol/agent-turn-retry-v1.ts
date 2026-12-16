import { isAgentModelChoice } from "../ipc-agents";
import { isTurnRetryOffer } from "../ipc-turn-retry";
import { copyJsonValue } from "../json-value";
import { isDynamicRecord } from "../runtime-values";
import { type AdminDecoder, adminRoute, fields, identifier, type OptionalRouteCodec } from "./admin-wire";
import { teamRoutePathname } from "./route-pathname";
import type { TeamProtocolV8BaseJsonValue } from "./v8-base";

export const AGENT_TURN_RETRY_CAPABILITY = "agent-turn-retry-v1";

export function withAgentTurnRetry(
  projected: TeamProtocolV8BaseJsonValue,
  source: unknown,
  sending = false,
): TeamProtocolV8BaseJsonValue {
  if (!isDynamicRecord(projected) || projected.type !== "error") return projected;
  if (!isDynamicRecord(source) || source.retry === undefined) return projected;
  if (isTurnRetryOffer(source.retry)) return { ...projected, retry: copyJsonValue(source.retry) };
  if (sending) return projected;
  throw new Error("Invalid agent turn retry.");
}

export function isAgentTurnRetryRoute(path: string): boolean {
  return /^\/v1\/agents\/[^/]+\/retry-turn(?:\/model)?$/u.test(teamRoutePathname(path));
}

const model: AdminDecoder = (value) => {
  if (!isAgentModelChoice(value)) throw new Error("Invalid retry model.");
  return {
    provider: value.provider,
    model: value.model,
    ...(value.providerAccountId ? { providerAccountId: value.providerAccountId } : {}),
  };
};

const noContent: AdminDecoder = (value) => {
  if (value === undefined || value === null) return null;
  if (isDynamicRecord(value) && Object.keys(value).length === 0) return {};
  throw new Error("Invalid turn retry response.");
};

export const AGENT_TURN_RETRY_CODEC: OptionalRouteCodec = adminRoute(
  fields({ turnId: identifier }, { model }),
  noContent,
);
