import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import {
  DEFAULT_MODEL_SERVERS,
  PROVIDER_MODEL_SOURCE_NAME_LIMIT,
  type ProviderModelSource,
} from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentClient } from "../agent-client";
import { decodeRecordResponse, getRecord, getString, isRecord } from "../protocol";

export const OPENAI_PROVIDER_ID = "openai";

export const CODEX_VARIABLE_PROVIDER = "openbot_environment";

function codexModelSource(config: unknown): ProviderModelSource | null {
  const providerId = getString(config, "model_provider")?.trim() || OPENAI_PROVIDER_ID;
  if (providerId !== OPENAI_PROVIDER_ID && providerId !== CODEX_VARIABLE_PROVIDER) {
    const name = getString(getRecord(getRecord(config, "model_providers"), providerId), "name")?.trim();
    return { kind: "provider", name: (name || builtInName(providerId)).slice(0, PROVIDER_MODEL_SOURCE_NAME_LIMIT) };
  }
  return getString(config, "model_catalog_json")?.trim() ? { kind: "catalog" } : null;
}

const BUILT_IN_NAMES: ReadonlyMap<string, string> = new Map(
  Object.entries(DEFAULT_MODEL_SERVERS).map(([id, server]) => [id, server.name]),
);

function builtInName(providerId: string): string {
  return BUILT_IN_NAMES.get(providerId) ?? providerId;
}

function codexStartSettings(config: unknown, timeoutMs: number) {
  const providerId = getString(config, "model_provider")?.trim() || OPENAI_PROVIDER_ID;
  const provider = getRecord(getRecord(config, "model_providers"), providerId);
  const catalog = getString(config, "model_catalog_json")?.trim() || null;
  const key = (catalogHash: string | null) => JSON.stringify([providerId, provider, catalog, catalogHash]);
  if (!catalog) return Effect.succeed(key(null));
  return Effect.tryPromise({
    try: async (signal) =>
      createHash("sha256")
        .update(await readFile(catalog.startsWith("file:") ? fileURLToPath(catalog) : catalog, { signal }))
        .digest("hex"),
    catch: (cause) => cause,
  }).pipe(
    Effect.timeout(timeoutMs),
    Effect.map(key),
    Effect.catch((cause) => Effect.succeed(isRecord(cause) && cause.code === "ENOENT" ? key("missing") : null)),
  );
}

const OPENAI_HOSTS: ReadonlySet<string> = new Set(["api.openai.com", "chatgpt.com"]);

function codexRouteBaseUrl(config: unknown): string | null | undefined {
  const providerId = getString(config, "model_provider")?.trim() || OPENAI_PROVIDER_ID;
  if (providerId === OPENAI_PROVIDER_ID) return getString(config, "openai_base_url")?.trim() || null;
  const provider = getRecord(getRecord(config, "model_providers"), providerId);
  return provider ? getString(provider, "base_url")?.trim() || null : undefined;
}

function codexRoutesToOpenai(config: unknown): boolean {
  const baseUrl = codexRouteBaseUrl(config);
  if (baseUrl === undefined) return false;
  if (baseUrl === null) return true;
  const url = URL.parse(baseUrl);
  return url?.protocol === "https:" && OPENAI_HOSTS.has(url.hostname);
}

const OPENAI_API_ADDRESS = "https://api.openai.com/v1";

export function codexOpenaiModelsUrl(config: unknown): string | null {
  const providerId = getString(config, "model_provider")?.trim() || OPENAI_PROVIDER_ID;
  if (providerId !== OPENAI_PROVIDER_ID) return null;
  const baseUrl = (getString(config, "openai_base_url")?.trim() || OPENAI_API_ADDRESS).replace(/\/+$/, "");
  const url = URL.parse(`${baseUrl}/models`);
  return url && (url.protocol === "https:" || url.protocol === "http:") ? url.href : null;
}

export const readCodexRoutesToOpenai = Effect.fn("Agent.readCodexRoutesToOpenai")(function* (
  client: AgentClient,
  timeoutMs: number,
) {
  const response = yield* client.request("config/read", { includeLayers: false }, decodeRecordResponse, timeoutMs);
  return codexRoutesToOpenai(getRecord(response, "config"));
});

const WEBSOCKET_PROTOCOLS: ReadonlyMap<string, string> = new Map([
  ["wss:", "https:"],
  ["ws:", "http:"],
]);

function realtimeAddress(...addresses: (string | null)[]): string | null {
  const address = addresses.map((candidate) => candidate?.trim()).find(Boolean) ?? OPENAI_API_ADDRESS;
  const url = URL.parse(address);
  if (!url) return null;
  const protocol = WEBSOCKET_PROTOCOLS.get(url.protocol) ?? url.protocol;
  return `${protocol}//${url.host}${url.pathname.replace(/\/+$/, "")}`;
}

function codexRealtimeOnOpenai(config: unknown): boolean {
  const openaiBaseUrl = getString(config, "openai_base_url");
  const openai = realtimeAddress(openaiBaseUrl);
  return (
    openai !== null &&
    realtimeAddress(getString(config, "experimental_realtime_webrtc_call_base_url"), openaiBaseUrl) === openai &&
    realtimeAddress(getString(config, "experimental_realtime_ws_base_url")) === openai
  );
}

export const readCodexRealtimeOnOpenai = Effect.fn("Agent.readCodexRealtimeOnOpenai")(function* (client: AgentClient) {
  const response = yield* client.request("config/read", { includeLayers: false }, decodeRecordResponse);
  return codexRealtimeOnOpenai(getRecord(response, "config"));
});

const AZURE_ROUTE_MARKERS = [
  "openai.azure.",
  "cognitiveservices.azure.",
  "aoai.azure.",
  "azure-api.",
  "azurefd.",
  "windows.net/openai",
] as const;

function codexRoutesToAzure(config: unknown): boolean {
  const providerId = getString(config, "model_provider")?.trim() ?? "";
  const name = getString(getRecord(getRecord(config, "model_providers"), providerId), "name")?.trim() ?? "";
  if (name.toLowerCase() === "azure") return true;
  const baseUrl = codexRouteBaseUrl(config)?.toLowerCase();
  return baseUrl !== undefined && baseUrl !== null && AZURE_ROUTE_MARKERS.some((marker) => baseUrl.includes(marker));
}

const WEB_SEARCH_FEATURES = ["web_search_request", "web_search_cached"] as const;

function codexWebSearchChosen(config: unknown): boolean {
  const features = getRecord(config, "features");
  return (
    getString(config, "web_search") !== null || WEB_SEARCH_FEATURES.some((feature) => features?.[feature] === true)
  );
}

function codexKeepsHostedWebSearch(config: unknown): boolean {
  return codexWebSearchChosen(config) || codexRoutesToOpenai(config) || codexRoutesToAzure(config);
}

export const readCodexKeepsHostedWebSearch = Effect.fn("Agent.readCodexKeepsHostedWebSearch")(function* (
  client: AgentClient,
  timeoutMs: number,
) {
  const response = yield* client.request("config/read", { includeLayers: false }, decodeRecordResponse, timeoutMs);
  return codexKeepsHostedWebSearch(getRecord(response, "config"));
});

export const readCodexModelSource = Effect.fn("Agent.readCodexModelSource")(function* (
  client: AgentClient,
  timeoutMs: number,
) {
  const response = yield* client.request("config/read", { includeLayers: false }, decodeRecordResponse, timeoutMs);
  const config = getRecord(response, "config");
  return { source: codexModelSource(config), startSettings: yield* codexStartSettings(config, timeoutMs) };
});
