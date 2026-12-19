import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  DEFAULT_MODEL_SERVERS,
  PROVIDER_MODEL_SOURCE_NAME_LIMIT,
  type ProviderModelSource,
} from "@openbot/contracts/ipc";
import { createOpenBotLogger } from "@openbot/logging";
import { Effect } from "effect";
import { parse as parseToml, type TomlTable } from "smol-toml";
import type { AgentClient } from "../agent-client";
import { decodeRecordResponse, getRecord, getString, isRecord } from "../protocol";

const logger = createOpenBotLogger("provider-runtime");

const OPENAI_PROVIDER_ID = "openai";

export const CODEX_VARIABLE_PROVIDER = "openbot_environment";

const SHARED_PROVIDER_SETTINGS: ReadonlySet<string> = new Set([
  "name",
  "base_url",
  "wire_api",
  "env_key",
  "env_key_instructions",
  "requires_openai_auth",
  "request_max_retries",
  "stream_max_retries",
  "stream_idle_timeout_ms",
]);

const ACCOUNT_ROUTE_SETTINGS = ["model_provider", "openai_base_url", "model_catalog_json"] as const;

const PROVIDER_ID = /^[A-Za-z0-9_-]+$/;

function addressWithoutSignIn(value: unknown): value is string {
  if (typeof value !== "string" || !value.trim()) return false;
  const url = URL.parse(value.trim());
  return url !== null && !url.username && !url.password && !url.search && !url.hash;
}

function tomlValue(value: unknown): string | null {
  if (typeof value === "string") return JSON.stringify(value);
  if (typeof value === "boolean" || Number.isSafeInteger(value)) return String(value);
  return null;
}

function catalogFile(value: string, home: string): string | null {
  try {
    if (value.startsWith("file:")) return fileURLToPath(value);
  } catch {
    return null;
  }
  if (value === "~" || value.startsWith("~/") || value.startsWith("~\\")) return join(homedir(), value.slice(2));
  return resolve(home, value);
}

function sharedProviderRoute(config: TomlTable): string[] {
  const providerId = getString(config, "model_provider")?.trim();
  if (!providerId || providerId === OPENAI_PROVIDER_ID || providerId === CODEX_VARIABLE_PROVIDER) return [];
  if (!PROVIDER_ID.test(providerId)) return [];
  const provider = getRecord(getRecord(config, "model_providers"), providerId);
  if (provider?.requires_openai_auth !== true) return [];
  if (provider.base_url !== undefined && !addressWithoutSignIn(provider.base_url)) return [];
  const settings = Object.entries(provider).flatMap(([setting, value]) => {
    const shared = SHARED_PROVIDER_SETTINGS.has(setting) ? tomlValue(value) : null;
    return shared === null ? [] : [`model_providers.${providerId}.${setting}=${shared}`];
  });
  if (settings.length !== Object.keys(provider).length) return [];
  return [`model_provider=${JSON.stringify(providerId)}`, ...settings];
}

function readCodexConfig(home: string): TomlTable | null {
  try {
    return parseToml(readFileSync(join(home, "config.toml"), "utf8"));
  } catch (error) {
    if (isRecord(error) && error.code === "ENOENT") return {};
    logger.warn("OpenBot could not read the Codex model route for an added account.");
    return null;
  }
}

export function codexSharedRouteOverrides(home: string, accountHome: string): string[] {
  const account = readCodexConfig(accountHome);
  if (!account || ACCOUNT_ROUTE_SETTINGS.some((setting) => account[setting] !== undefined)) return [];
  const config = readCodexConfig(home);
  if (!config) return [];
  const catalog = getString(config, "model_catalog_json")?.trim();
  const catalogPath = catalog ? catalogFile(catalog, home) : null;
  const baseUrl = getString(config, "openai_base_url");
  return [
    ...(catalogPath && existsSync(catalogPath) ? [`model_catalog_json=${JSON.stringify(catalogPath)}`] : []),
    ...(addressWithoutSignIn(baseUrl) ? [`openai_base_url=${JSON.stringify(baseUrl.trim())}`] : []),
    ...sharedProviderRoute(config),
  ];
}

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
  const baseUrl = getString(config, "openai_base_url")?.trim() || null;
  const key = (catalogHash: string | null) => JSON.stringify([providerId, provider, catalog, catalogHash, baseUrl]);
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

const REALTIME_ROUTE_SETTINGS = ["experimental_realtime_ws_base_url", "experimental_realtime_webrtc_call_base_url"];

function codexVoiceChatgptRoute(config: unknown) {
  const providerId = getString(config, "model_provider")?.trim();
  if (!providerId || providerId === OPENAI_PROVIDER_ID) return null;
  if (getRecord(getRecord(config, "model_providers"), providerId)?.requires_openai_auth !== true) return null;
  if (REALTIME_ROUTE_SETTINGS.some((setting) => getString(config, setting)?.trim())) return null;
  return { model_provider: OPENAI_PROVIDER_ID };
}

export const readCodexVoiceChatgptRoute = Effect.fn("Agent.readCodexVoiceChatgptRoute")(function* (
  client: AgentClient,
) {
  const response = yield* client.request("config/read", { includeLayers: false }, decodeRecordResponse);
  return codexVoiceChatgptRoute(getRecord(response, "config"));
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
