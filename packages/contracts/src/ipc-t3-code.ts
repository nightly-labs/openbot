import { isBoundedString } from "./ipc-bounded-values";
import { isDynamicRecord } from "./runtime-values";

export interface T3CodeFoundFromMain {
  mcpUrl: string;
  version: string | null;
}

const T3_CODE_MCP_URL_LIMIT = 256;
const T3_CODE_VERSION_LIMIT = 64;
const T3_CODE_LOOPBACK_HOSTS: ReadonlySet<string> = new Set(["127.0.0.1", "localhost", "[::1]"]);

function isLoopbackMcpUrl(value: unknown): value is string {
  if (!isBoundedString(value, T3_CODE_MCP_URL_LIMIT) || !URL.canParse(value)) return false;
  const url = new URL(value);
  return (
    (url.protocol === "http:" || url.protocol === "https:") &&
    T3_CODE_LOOPBACK_HOSTS.has(url.hostname) &&
    url.pathname === "/mcp" &&
    !url.username &&
    !url.password &&
    !url.search &&
    !url.hash
  );
}

export function decodeT3CodeFoundFromMain(value: unknown): T3CodeFoundFromMain | null {
  if (value === null) return null;
  if (
    !isDynamicRecord(value) ||
    !isLoopbackMcpUrl(value.mcpUrl) ||
    (value.version !== null && !isBoundedString(value.version, T3_CODE_VERSION_LIMIT))
  )
    throw new Error("Invalid T3 Code runtime.");
  return { mcpUrl: value.mcpUrl, version: value.version };
}
