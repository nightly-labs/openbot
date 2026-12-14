import { decodeAgentAnalytics } from "../ipc-agent-analytics";
import { BROWSER_SECRET_RESPONSE_PATH, parseBrowserSecretResponse } from "../ipc-browser-secret";
import { decodeHostAnalytics } from "../ipc-host-analytics";
import { copyJsonValue, parseJsonObject, parseJsonValue } from "../json-value";
import { isBoolean, isDynamicRecord, isOneOf, isString, isValueArray } from "../runtime-values";
import { decodeAnalyticsV1Response } from "./analytics-v1";
import {
  decodeBrowserDisplayResponse,
  decodeBrowserLoadRequest,
  isBrowserDisplayRoute,
  isBrowserLoadRoute,
} from "./browser-navigation-v1";
import {
  decodeBrowserViewSessionRequest,
  decodeBrowserViewSessionResponse,
  isBrowserViewSessionRoute,
  isBrowserViewSessionsRoute,
} from "./browser-view-v1";
import { withConversationPlans } from "./conversation-plan-v4";
import {
  isAgentAnalyticsRoute,
  isAgentCreateRoute,
  isAgentProfileRoute,
  isConversationRoute,
  isConversationUnreadRoute,
  isHostAnalyticsRoute,
  isQueueSnapshotRoute,
} from "./current";
import {
  currentProfileRoutes,
  decodeScopedUsageRequest,
  decodeUnreadRequest,
  duplicateRoute,
  readPath,
  scopedUsageRoute,
} from "./current-adapter-routes";
import { toCurrentAgentKeys, toCurrentAgentKeysObjectForPath, toWireAgentKeys } from "./current-agent-keys";
import { decodeHostAnalyticsV1Response } from "./host-analytics-v1";
import { decodeProfileV4Request, decodeProfileV4Response } from "./profile-v4";
import { decodeQueueEditRequest, isQueueEditRoute } from "./queue-edit-v1";
import {
  decodeRemoteDesktopSetupRequest,
  decodeRemoteDesktopSetupResponse,
  isRemoteDesktopSetupRoute,
} from "./remote-desktop-setup-v1";
import { decodeTeamProtocolV4HttpRequest, decodeTeamProtocolV4HttpResponse } from "./v4";
import type { TeamProtocolV4BaseJsonObject, TeamProtocolV4BaseJsonValue } from "./v4-base";
import {
  decodeTeamProtocolV4BaseCurrentHttpRequest,
  decodeTeamProtocolV4BaseCurrentHttpResponse,
  encodeTeamProtocolV4BaseCurrentHttpRequest,
  encodeTeamProtocolV4BaseCurrentHttpResponse,
} from "./v4-base-adapter";

const QUEUE_MARKS = { editing: "Invalid queue edit mark.", expectsReply: "Invalid queue reply mark." } as const;

function withQueueMarks(projected: TeamProtocolV4BaseJsonValue, source: unknown): TeamProtocolV4BaseJsonValue {
  if (!isDynamicRecord(projected) || !Array.isArray(projected.deliveries)) return projected;
  if (!isDynamicRecord(source) || !Array.isArray(source.deliveries)) return projected;
  const marks = new Map<string, TeamProtocolV4BaseJsonObject>();
  for (const delivery of source.deliveries) {
    if (!isDynamicRecord(delivery)) continue;
    const present: TeamProtocolV4BaseJsonObject = {};
    for (const [key, error] of Object.entries(QUEUE_MARKS)) {
      const mark = delivery[key];
      if (mark === undefined) continue;
      if (!isBoolean(mark)) throw new Error(error);
      present[key] = mark;
    }
    if (isString(delivery.id) && Object.keys(present).length > 0) marks.set(delivery.id, present);
  }
  if (marks.size === 0) return projected;
  return {
    ...projected,
    deliveries: projected.deliveries.map((delivery) =>
      isDynamicRecord(delivery) && isString(delivery.id) && marks.has(delivery.id)
        ? { ...delivery, ...marks.get(delivery.id) }
        : delivery,
    ),
  };
}

function withExchangeExpectsReply(
  projected: TeamProtocolV4BaseJsonValue,
  source: unknown,
): TeamProtocolV4BaseJsonValue {
  if (!isDynamicRecord(projected) || !isDynamicRecord(source)) return projected;
  const marks = new Map<string, boolean>();
  for (const message of [
    ...(isValueArray(source.messages) ? source.messages : []),
    ...(isDynamicRecord(source.references) ? Object.values(source.references) : []),
  ]) {
    if (!isDynamicRecord(message) || !isDynamicRecord(message.exchange)) continue;
    const mark = message.exchange.expectsReply;
    if (mark === undefined) continue;
    if (!isBoolean(mark)) throw new Error("Invalid exchange reply mark.");
    if (isString(message.id)) marks.set(message.id, mark);
  }
  if (marks.size === 0) return projected;
  const withMark = (message: TeamProtocolV4BaseJsonValue): TeamProtocolV4BaseJsonValue => {
    if (!isDynamicRecord(message) || !isString(message.id) || !isDynamicRecord(message.exchange)) return message;
    const value = marks.get(message.id);
    return value === undefined ? message : { ...message, exchange: { ...message.exchange, expectsReply: value } };
  };
  const result: TeamProtocolV4BaseJsonObject = { ...projected };
  if (Array.isArray(result.messages)) result.messages = result.messages.map(withMark);
  if (isDynamicRecord(result.references)) {
    result.references = Object.fromEntries(
      Object.entries(result.references).map(([id, value]) => [id, withMark(value)]),
    );
  }
  return result;
}

function encodeQueueSnapshot(json: string, source: unknown): string {
  return JSON.stringify(withQueueMarks(parseJsonValue(json), source));
}

const profile = currentProfileRoutes({
  decodeRequest: decodeProfileV4Request,
  decodeResponse: decodeProfileV4Response,
});

export function encodeTeamProtocolV4CurrentHttpRequest(
  method: string,
  path: string,
  value: unknown,
  options: { preserveSemanticTags?: boolean; agentCreateModel?: boolean } = {},
): string {
  if (isRemoteDesktopSetupRoute(method, path)) return JSON.stringify(decodeRemoteDesktopSetupRequest(path, value));
  if (method === "POST" && path === BROWSER_SECRET_RESPONSE_PATH)
    return JSON.stringify(parseBrowserSecretResponse(value));
  if (isBrowserLoadRoute(method, path)) return JSON.stringify(decodeBrowserLoadRequest(value));
  if (isBrowserViewSessionsRoute(method, path)) return JSON.stringify(decodeBrowserViewSessionRequest(value));
  if (isQueueEditRoute(method, path)) return JSON.stringify(decodeQueueEditRequest(value));
  if (isAgentAnalyticsRoute(method, path) || isHostAnalyticsRoute(method, path))
    return JSON.stringify(decodeScopedUsageRequest(value));
  if (isAgentProfileRoute(method, path)) return JSON.stringify(profile.encodeRequest(path, value));
  if (isConversationUnreadRoute(method, path)) return JSON.stringify(decodeUnreadRequest(value));
  if (scopedUsageRoute(method, path)) {
    return JSON.stringify(decodeScopedUsageRequest(value));
  }
  if (!duplicateRoute(method, path)) {
    if (isAgentCreateRoute(method, path) && options.agentCreateModel) {
      const projected = parseJsonObject(
        encodeTeamProtocolV4BaseCurrentHttpRequest(method, path, value, {
          preserveSemanticTags: options.preserveSemanticTags,
        }),
      );
      return JSON.stringify({ ...projected, ...decodeAgentCreateModel(value) });
    }
    return encodeTeamProtocolV4BaseCurrentHttpRequest(method, path, value, options);
  }
  const currentValue: TeamProtocolV4BaseJsonValue = copyJsonValue(value ?? null);
  return JSON.stringify(decodeTeamProtocolV4HttpRequest(method, path, toWireAgentKeys(currentValue)));
}

export function decodeTeamProtocolV4CurrentHttpRequest(
  method: string,
  path: string,
  value: unknown,
  options: { preserveSemanticTags?: boolean; agentCreateModel?: boolean } = {},
): TeamProtocolV4BaseJsonObject {
  if (isRemoteDesktopSetupRoute(method, path)) return decodeRemoteDesktopSetupRequest(path, value);
  if (method === "POST" && path === BROWSER_SECRET_RESPONSE_PATH) return { ...parseBrowserSecretResponse(value) };
  if (isBrowserLoadRoute(method, path)) return { ...decodeBrowserLoadRequest(value) };
  if (isBrowserViewSessionsRoute(method, path)) return { ...decodeBrowserViewSessionRequest(value) };
  if (isQueueEditRoute(method, path)) return { ...decodeQueueEditRequest(value) };
  if (isAgentAnalyticsRoute(method, path) || isHostAnalyticsRoute(method, path)) return decodeScopedUsageRequest(value);
  if (isAgentProfileRoute(method, path)) return profile.decodeRequest(path, value);
  if (isConversationUnreadRoute(method, path)) return decodeUnreadRequest(value);
  if (scopedUsageRoute(method, path)) {
    return decodeScopedUsageRequest(value);
  }
  if (!duplicateRoute(method, path)) {
    const decoded = options.preserveSemanticTags
      ? decodeTeamProtocolV4BaseCurrentHttpRequest(method, path, value)
      : decodeTeamProtocolV4BaseCurrentHttpRequest(
          method,
          path,
          parseJsonValue(encodeTeamProtocolV4BaseCurrentHttpRequest(method, path, value)),
        );
    if (isAgentCreateRoute(method, path) && options.agentCreateModel) {
      return { ...decoded, ...decodeAgentCreateModel(value) };
    }
    return decoded;
  }
  return toCurrentAgentKeysObjectForPath(path, structuredClone(decodeTeamProtocolV4HttpRequest(method, path, value)));
}

export function encodeTeamProtocolV4CurrentHttpResponse(
  method: string,
  path: string,
  status: number,
  value: unknown,
  options: { preserveSemanticTags?: boolean } = {},
): string {
  if (isRemoteDesktopSetupRoute(method, path) && status < 400)
    return JSON.stringify(decodeRemoteDesktopSetupResponse(path, value));
  if (isHostAnalyticsRoute(method, path) && status < 400)
    return JSON.stringify(decodeHostAnalyticsV1Response(decodeHostAnalytics(value)));
  if (isAgentAnalyticsRoute(method, path) && status < 400)
    return JSON.stringify(decodeAnalyticsV1Response(decodeAgentAnalytics(value)));
  if (isAgentProfileRoute(method, path) && status < 400) return JSON.stringify(profile.encodeResponse(path, value));
  if (isBrowserLoadRoute(method, path) && status < 400) return "{}";
  if (path === BROWSER_SECRET_RESPONSE_PATH && status === 204) return "{}";
  if (isBrowserViewSessionRoute(method, path) && status < 400) return "{}";
  if (isBrowserViewSessionsRoute(method, path) && status < 400)
    return JSON.stringify(decodeBrowserViewSessionResponse(value));
  if (isBrowserDisplayRoute(method, path) && status < 400)
    return JSON.stringify(decodeBrowserDisplayResponse(toWireAgentKeys(copyJsonValue(value ?? null))));
  if (isQueueEditRoute(method, path) && status === 204) return "{}";
  if (isQueueEditRoute(method, path))
    return encodeQueueSnapshot(
      encodeTeamProtocolV4BaseCurrentHttpResponse("GET", "/v1/agents/queue/queue", status, value, options),
      value,
    );
  if (isQueueSnapshotRoute(method, path) && status < 400)
    return encodeQueueSnapshot(
      encodeTeamProtocolV4BaseCurrentHttpResponse(method, path, status, value, options),
      value,
    );
  if (isConversationRoute(method, path) && status < 400)
    return JSON.stringify(
      withConversationPlans(
        withExchangeExpectsReply(
          parseJsonValue(encodeTeamProtocolV4BaseCurrentHttpResponse(method, path, status, value, options)),
          value,
        ),
        value,
      ),
    );
  if (isConversationUnreadRoute(method, path))
    return encodeTeamProtocolV4BaseCurrentHttpResponse(method, readPath(path), status, value, options);
  if (scopedUsageRoute(method, path) || isAgentAnalyticsRoute(method, path) || isHostAnalyticsRoute(method, path)) {
    return encodeTeamProtocolV4BaseCurrentHttpResponse(method, "/v1/agents/usage", status, value, options);
  }
  if (!duplicateRoute(method, path)) {
    return encodeTeamProtocolV4BaseCurrentHttpResponse(method, path, status, value, options);
  }
  const currentValue: TeamProtocolV4BaseJsonValue = copyJsonValue(value ?? null);
  return JSON.stringify(decodeTeamProtocolV4HttpResponse(method, path, status, toWireAgentKeys(currentValue)));
}

export function decodeTeamProtocolV4CurrentHttpResponse(
  method: string,
  path: string,
  status: number,
  value: unknown,
): TeamProtocolV4BaseJsonValue {
  if (isRemoteDesktopSetupRoute(method, path) && status < 400) return decodeRemoteDesktopSetupResponse(path, value);
  if (isHostAnalyticsRoute(method, path) && status < 400)
    return copyJsonValue(decodeHostAnalytics(decodeHostAnalyticsV1Response(value)));
  if (isAgentAnalyticsRoute(method, path) && status < 400)
    return copyJsonValue(decodeAgentAnalytics(decodeAnalyticsV1Response(value)));
  if (isAgentProfileRoute(method, path) && status < 400) return profile.decodeResponse(path, value);
  if (isBrowserLoadRoute(method, path) && status < 400) return {};
  if (path === BROWSER_SECRET_RESPONSE_PATH && status === 204) return {};
  if (isBrowserViewSessionRoute(method, path) && status < 400) return {};
  if (isBrowserViewSessionsRoute(method, path) && status < 400) return { ...decodeBrowserViewSessionResponse(value) };
  if (isBrowserDisplayRoute(method, path) && status < 400)
    return toCurrentAgentKeys(structuredClone(decodeBrowserDisplayResponse(value)));
  if (isQueueEditRoute(method, path) && status === 204) return {};
  if (isQueueEditRoute(method, path))
    return withQueueMarks(
      decodeTeamProtocolV4BaseCurrentHttpResponse("GET", "/v1/agents/queue/queue", status, value),
      value,
    );
  if (isQueueSnapshotRoute(method, path) && status < 400)
    return withQueueMarks(decodeTeamProtocolV4BaseCurrentHttpResponse(method, path, status, value), value);
  if (isConversationRoute(method, path) && status < 400)
    return withConversationPlans(
      withExchangeExpectsReply(decodeTeamProtocolV4BaseCurrentHttpResponse(method, path, status, value), value),
      value,
    );
  if (isConversationUnreadRoute(method, path))
    return decodeTeamProtocolV4BaseCurrentHttpResponse(method, readPath(path), status, value);
  if (scopedUsageRoute(method, path) || isAgentAnalyticsRoute(method, path) || isHostAnalyticsRoute(method, path)) {
    return decodeTeamProtocolV4BaseCurrentHttpResponse(method, "/v1/agents/usage", status, value);
  }
  if (!duplicateRoute(method, path)) return decodeTeamProtocolV4BaseCurrentHttpResponse(method, path, status, value);
  return toCurrentAgentKeys(structuredClone(decodeTeamProtocolV4HttpResponse(method, path, status, value)));
}

const V4_AGENT_PROVIDERS = ["codex", "claude", "grok", "opencode"] as const;
const V4_AGENT_MODEL = /^[A-Za-z0-9][A-Za-z0-9._:/[\]-]{0,159}$/u;
const V4_REASONING_EFFORTS = ["low", "medium", "high", "xhigh", "max"] as const;

function decodeAgentCreateModel(value: unknown): TeamProtocolV4BaseJsonObject {
  if (!isDynamicRecord(value)) throw new Error("Invalid agent creation request.");
  const result: TeamProtocolV4BaseJsonObject = {};
  if (value.provider !== undefined) {
    if (!isOneOf(V4_AGENT_PROVIDERS, value.provider)) throw new Error("Invalid agent provider.");
    result.provider = value.provider;
  }
  if (value.model !== undefined) {
    if (!isString(value.model) || !V4_AGENT_MODEL.test(value.model)) throw new Error("Invalid agent model.");
    result.model = value.model;
  }
  if (value.reasoningEffort !== undefined) {
    if (!isOneOf(V4_REASONING_EFFORTS, value.reasoningEffort)) throw new Error("Invalid reasoning effort.");
    result.reasoningEffort = value.reasoningEffort;
  }
  return result;
}
