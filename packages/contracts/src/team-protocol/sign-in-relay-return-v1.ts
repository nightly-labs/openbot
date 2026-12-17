import { MCP_SIGN_IN_RETURN_CLIENTS } from "../mcp-sign-in-return";
import { type OptionalRouteCodec, oneOf } from "./admin-wire";
import { signInRelayMcpStartCodec } from "./sign-in-relay-v1";

export const SIGN_IN_RELAY_RETURN_CAPABILITY = "sign-in-relay-return-v1";

export const SIGN_IN_RELAY_RETURN_ROUTES = {
  mcpStart: "/v1/admin/sign-in-relay/mcp/start-return",
} as const;

export const SIGN_IN_RELAY_RETURN_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [SIGN_IN_RELAY_RETURN_ROUTES.mcpStart, signInRelayMcpStartCodec({ client: oneOf(...MCP_SIGN_IN_RETURN_CLIENTS) })],
]);
