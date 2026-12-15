import {
  decodeMcpLinkResult,
  decodeMcpManagementState,
  parseMcpLinkRequest,
  parseMcpManagementInput,
} from "../openbot-mcp";
import { adminRoute, type OptionalRouteCodec } from "./admin-wire";

export const OPENBOT_MCP_CAPABILITY = "openbot-mcp-v1";
export const OPENBOT_MCP_ROUTE = "/v1/openbot-mcp";
export const OPENBOT_MCP_LINK_ROUTE = "/v1/openbot-mcp/link";
export const OPENBOT_MCP_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [OPENBOT_MCP_ROUTE, adminRoute(parseMcpManagementInput, decodeMcpManagementState)],
  [OPENBOT_MCP_LINK_ROUTE, adminRoute(parseMcpLinkRequest, decodeMcpLinkResult)],
]);
