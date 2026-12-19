import { isBoundedString } from "./ipc-bounded-values";
import { isDynamicRecord } from "./runtime-values";

export const MCP_SIGN_IN_RETURN_CLIENTS = ["web", "app"] as const;
export type McpSignInReturnClient = (typeof MCP_SIGN_IN_RETURN_CLIENTS)[number];

export const MCP_SIGN_IN_RETURN_ORIGIN = "https://openbot.run";

export const MCP_SIGN_IN_RETURN_PATHS = {
  web: "/mcp-sign-in/web",
  app: "/mcp-sign-in/app",
} as const satisfies Record<McpSignInReturnClient, string>;

export const MCP_SIGN_IN_RETURN_URLS = {
  web: `${MCP_SIGN_IN_RETURN_ORIGIN}${MCP_SIGN_IN_RETURN_PATHS.web}`,
  app: `${MCP_SIGN_IN_RETURN_ORIGIN}${MCP_SIGN_IN_RETURN_PATHS.app}`,
} as const satisfies Record<McpSignInReturnClient, string>;

export const MOBILE_MCP_SIGN_IN_RETURN = "openbot://mcp-sign-in";

export const LOOPBACK_RETURN_MCP_RESOURCES: readonly string[] = [
  "https://gmailmcp.googleapis.com/mcp/v1",
  "https://drivemcp.googleapis.com/mcp/v1",
  "https://docsmcp.googleapis.com/mcp/v1",
  "https://sheetsmcp.googleapis.com/mcp/v1",
  "https://slidesmcp.googleapis.com/mcp/v1",
  "https://calendarmcp.googleapis.com/mcp/v1",
];

export function mcpSignInReturnsToLoopback(resource: string): boolean {
  return LOOPBACK_RETURN_MCP_RESOURCES.includes(resource);
}

export const WEB_MCP_SIGN_IN_CHANNEL = "openbot:mcp-sign-in";

const RETURN_QUERY_LIMIT = 8_192;
const RETURN_STATE_LIMIT = 1_024;

export function mcpSignInReturnUrl(siteOrigin: string, client: McpSignInReturnClient): string {
  return `${siteOrigin}${MCP_SIGN_IN_RETURN_PATHS[client]}`;
}

function isPrivateIpv4(hostname: string): boolean {
  const octets = hostname.split(".").map(Number);
  if (octets.length !== 4 || octets.some((octet) => !Number.isInteger(octet) || octet < 0 || octet > 255)) return false;
  const [first = 0, second = 0] = octets;
  return (
    first === 10 ||
    (first === 172 && second >= 16 && second <= 31) ||
    (first === 192 && second === 168) ||
    (first === 100 && second >= 64 && second <= 127)
  );
}

function isReturnOrigin(url: URL): boolean {
  if (url.protocol === "https:") return true;
  if (url.protocol !== "http:") return false;
  return url.hostname === "127.0.0.1" || url.hostname === "localhost" || isPrivateIpv4(url.hostname);
}

function parsedUrl(address: string | null): URL | null {
  if (address === null) return null;
  try {
    return new URL(address);
  } catch {
    return null;
  }
}

export function mcpSignInReturnClient(address: string | null): McpSignInReturnClient | null {
  const url = parsedUrl(address);
  if (!url || url.search || url.hash || !isReturnOrigin(url)) return null;
  return MCP_SIGN_IN_RETURN_CLIENTS.find((client) => MCP_SIGN_IN_RETURN_PATHS[client] === url.pathname) ?? null;
}

export function isMcpSignInReturnUrl(address: string): boolean {
  return mcpSignInReturnClient(address) !== null;
}

export function isMobileMcpSignInReturn(path: string): boolean {
  return (
    path === MOBILE_MCP_SIGN_IN_RETURN ||
    path.startsWith(`${MOBILE_MCP_SIGN_IN_RETURN}?`) ||
    path.startsWith(`${MOBILE_MCP_SIGN_IN_RETURN}/`)
  );
}

export function mobileMcpSignInReturnUrl(query: string): string {
  return `${MOBILE_MCP_SIGN_IN_RETURN}?${query}`;
}

export function mcpSignInReturnQuery(address: string): string | null {
  const at = address.indexOf("?");
  if (at < 0) return null;
  const query = address.slice(at + 1).split("#")[0] ?? "";
  if (!query || query.length > RETURN_QUERY_LIMIT) return null;
  const params = new URLSearchParams(query);
  return params.get("state") && (params.has("code") || params.has("error")) ? query : null;
}

export interface WebMcpSignInReturn {
  state: string;
  query: string;
}

export function webMcpSignInReturn(query: string): WebMcpSignInReturn | null {
  const state = new URLSearchParams(query).get("state");
  return state && state.length <= RETURN_STATE_LIMIT && query.length <= RETURN_QUERY_LIMIT ? { state, query } : null;
}

export function decodeWebMcpSignInReturn(value: unknown): WebMcpSignInReturn | null {
  return isDynamicRecord(value) &&
    isBoundedString(value.state, RETURN_STATE_LIMIT) &&
    isBoundedString(value.query, RETURN_QUERY_LIMIT) &&
    new URLSearchParams(value.query).get("state") === value.state
    ? { state: value.state, query: value.query }
    : null;
}

export function webMcpSignInReceipt(state: string): { received: string } {
  return { received: state };
}

export function decodeWebMcpSignInReceipt(value: unknown): string | null {
  return isDynamicRecord(value) && isBoundedString(value.received, RETURN_STATE_LIMIT) ? value.received : null;
}
