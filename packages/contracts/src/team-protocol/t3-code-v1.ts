import { isDynamicRecord, isString } from "../runtime-values";
import { type AdminDecoder, adminRoute, empty, fields, type OptionalRouteCodec } from "./admin-wire";

export const T3_CODE_CAPABILITY = "t3-code-v1" as const;

export const T3_CODE_ROUTES = { find: "/v1/admin/t3-code/find" } as const;

export interface T3CodeRuntime {
  mcpUrl: string;
  version: string | null;
}

const T3_CODE_LIMITS = { mcpUrl: 256, version: 64 } as const;
const LOOPBACK_HOSTS: ReadonlySet<string> = new Set(["127.0.0.1", "localhost", "[::1]"]);

function invalidRuntime(): never {
  throw new Error("Invalid T3 Code runtime.");
}

function loopbackMcpUrl(value: unknown): string {
  if (!isString(value) || value.length > T3_CODE_LIMITS.mcpUrl || !URL.canParse(value)) invalidRuntime();
  const url = new URL(value);
  if (
    (url.protocol !== "http:" && url.protocol !== "https:") ||
    !LOOPBACK_HOSTS.has(url.hostname) ||
    url.pathname !== "/mcp" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.href !== value
  )
    invalidRuntime();
  return value;
}

function runtimeVersion(value: unknown): string | null {
  if (value === null) return null;
  if (!isString(value) || !value.length || value.length > T3_CODE_LIMITS.version) invalidRuntime();
  return value;
}

export function decodeT3CodeRuntime(value: unknown): T3CodeRuntime | null {
  if (value === null) return null;
  if (!isDynamicRecord(value)) invalidRuntime();
  return { mcpUrl: loopbackMcpUrl(value.mcpUrl), version: runtimeVersion(value.version) };
}

export function decodeT3CodeFindResponse(value: unknown): T3CodeRuntime | null {
  if (!isDynamicRecord(value)) invalidRuntime();
  return decodeT3CodeRuntime(value.runtime);
}

const runtime: AdminDecoder = (value) => {
  const decoded = decodeT3CodeRuntime(value);
  return decoded && { mcpUrl: decoded.mcpUrl, version: decoded.version };
};

export const T3_CODE_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [T3_CODE_ROUTES.find, adminRoute(empty, fields({ runtime }))],
]);
