import { TEAM_API_ROUTES } from "../team-api-routes";
import { withQueueResponseWelcome } from "./queue-welcome-v1";
import { decodeTeamProtocolV9WebRtcHttpResponse } from "./v9-webrtc-adapter";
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
