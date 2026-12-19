import { isDynamicRecord } from "../runtime-values";
import { TEAM_API_ROUTES } from "../team-api-routes";
import { decodeApprovalAnswerScope } from "./approval-request-scope-v1";
import { withQueueResponseWelcome } from "./queue-welcome-v1";
import {
  decodeTeamProtocolV9WebRtcHttpRequest,
  decodeTeamProtocolV9WebRtcHttpResponse,
  encodeTeamProtocolV9WebRtcHttpRequest,
} from "./v9-webrtc-adapter";
import { decodeTeamProtocolSupportV10, hasTeamProtocolV10Lists } from "./v10";
import { decodeTeamProtocolV2Json } from "./webrtc-framing";

export function decodeTeamProtocolV10WebRtcHttpResponse(
  method: string,
  path: string,
  status: number,
  value: unknown,
  queueWelcome = false,
) {
  if (method === "GET" && path === TEAM_API_ROUTES.compatibility && status === 200 && hasTeamProtocolV10Lists(value))
    return decodeTeamProtocolV2Json({ ...decodeTeamProtocolSupportV10(value) });
  const decoded = decodeTeamProtocolV9WebRtcHttpResponse(method, path, status, value);
  return queueWelcome ? withQueueResponseWelcome(method, path, status, decoded, value) : decoded;
}

type RequestOptions = { preserveSemanticTags?: boolean; agentCreateModel?: boolean };

export function encodeTeamProtocolV10WebRtcHttpRequest(
  method: string,
  path: string,
  value: unknown,
  options: RequestOptions = {},
) {
  const encoded = encodeTeamProtocolV9WebRtcHttpRequest(method, path, value, options);
  const scope = decodeApprovalAnswerScope(method, path, value);
  if (!scope.scope || !isDynamicRecord(encoded)) return encoded;
  return decodeTeamProtocolV2Json({ ...encoded, ...scope });
}

export function decodeTeamProtocolV10WebRtcHttpRequest(
  method: string,
  path: string,
  value: unknown,
  options: RequestOptions = {},
) {
  const decoded = decodeTeamProtocolV9WebRtcHttpRequest(method, path, value, options);
  const scope = decodeApprovalAnswerScope(method, path, value);
  if (!scope.scope || !isDynamicRecord(decoded)) return decoded;
  return decodeTeamProtocolV2Json({ ...decoded, ...scope });
}
