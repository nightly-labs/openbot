import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import {
  type CustomProviderHarness,
  type CustomProviderHeader,
  type CustomProviderModel,
  customModelKey,
} from "@openbot/contracts/ipc";
import type { Schema } from "effect";

export interface CustomProviderConfig {
  readonly id: string;
  readonly name: string;
  readonly baseUrl: string;
  readonly apiKey: string | null;
  readonly models: readonly CustomProviderModel[];
  readonly headers: readonly CustomProviderHeader[];
  readonly harness?: CustomProviderHarness;
  readonly withoutReasoning?: readonly string[];
}

export interface OpenCodeUserModel {
  readonly id: string;
  readonly name: string;
  readonly reasoningEfforts: readonly string[];
}

export type CustomProviderSource = () => readonly CustomProviderConfig[];

export function customProvidersOn(source: CustomProviderSource, harness: CustomProviderHarness): CustomProviderSource {
  return () => source().filter((provider) => (provider.harness ?? "opencode") === harness);
}

const PUBLIC_HEADER_NAMES = new Set([
  "accept",
  "accept-encoding",
  "accept-language",
  "anthropic-beta",
  "anthropic-version",
  "api-version",
  "content-type",
  "http-referer",
  "origin",
  "referer",
  "user-agent",
  "x-title",
]);

const SECRET_HEADER_NAME_PARTS = new Set([
  "apikey",
  "auth",
  "authorization",
  "cookie",
  "credential",
  "credentials",
  "key",
  "password",
  "secret",
  "session",
  "signature",
  "token",
]);
const PLAIN_WORD = /^[a-z]+(?:[-_.][a-z]+)*$/u;

function isSecretHeader(header: { readonly name: string; readonly value: string }): boolean {
  const name = header.name.trim().toLowerCase();
  if (PUBLIC_HEADER_NAMES.has(name)) return false;
  const secretName = name.split(/[-_]/u).some((part) => SECRET_HEADER_NAME_PARTS.has(part));
  return secretName || !PLAIN_WORD.test(header.value);
}

export function customProviderSecretValues(
  providers: readonly Pick<CustomProviderConfig, "id" | "name" | "apiKey" | "headers">[],
): string[] {
  return providers.flatMap((provider) => {
    const names = new Set([provider.id.toLowerCase(), provider.name.toLowerCase()]);
    return [provider.apiKey ?? "", ...provider.headers.filter(isSecretHeader).map((header) => header.value)].filter(
      (value) => value.length > 0 && !names.has(value.toLowerCase()),
    );
  });
}

export const CUSTOM_ENDPOINT_SILENCE_MS = 30 * 60_000;

interface OpenCodeProviderOptions {
  readonly baseURL: string;
  readonly headerTimeout: number;
  readonly chunkTimeout: number;
  readonly apiKey?: string;
  readonly headers?: Readonly<Record<string, string>>;
}

interface OpenCodeModelEntry {
  readonly id?: string;
  readonly name: string;
  readonly limit?: { readonly context: number; readonly output: number };
  readonly variants?: Readonly<Record<string, { readonly reasoningEffort: string }>>;
  readonly modalities?: { readonly input: readonly string[]; readonly output: readonly string[] };
  readonly provider?: { readonly npm: string };
}

interface OpenCodeProviderEntry {
  readonly npm: string;
  readonly name: string;
  readonly options: OpenCodeProviderOptions;
  readonly models: Readonly<Record<string, OpenCodeModelEntry>>;
}

interface OpenCodeNativeModelEntry {
  readonly modelID?: string;
  readonly name: string;
  readonly limit?: { readonly context: number; readonly output: number };
  readonly capabilities?: { readonly input: readonly string[]; readonly output: readonly string[] };
  readonly variants?: readonly { readonly id: string; readonly settings: { readonly reasoningEffort: string } }[];
}

interface OpenCodeNativeProviderEntry {
  readonly package: string;
  readonly name: string;
  readonly compatibility: { readonly reasoningField?: "reasoning"; readonly requireReasoning: false };
  readonly settings: Omit<OpenCodeProviderOptions, "headers">;
  readonly headers?: Readonly<Record<string, string>>;
  readonly models: Readonly<Record<string, OpenCodeNativeModelEntry>>;
}

interface OpenCodeKeyEntry {
  readonly options: { readonly apiKey: string };
}

type OpenCodePermissionLayer = Readonly<Record<string, "allow" | "ask" | "deny">>;

interface OpenCodeConfig {
  readonly agent?: { readonly title: { readonly disable: true } };
  readonly permission?: OpenCodePermissionLayer;
  readonly provider?: Readonly<Record<string, OpenCodeProviderEntry | OpenCodeKeyEntry>>;
  readonly providers?: Readonly<Record<string, OpenCodeNativeProviderEntry>>;
  readonly experimental?: Schema.JsonObject;
}

export type OpenCodeConfigBase = Omit<OpenCodeConfig, "agent" | "provider" | "providers">;

const OPENCODE_TITLE_OFF = { title: { disable: true } } as const;

export const OPENCODE_PROFILE_CONFIG: OpenCodeConfigBase = { permission: { "*": "deny", bash: "ask", read: "ask" } };

const OPENCODE_AGENT_CONFIG: OpenCodeConfigBase = {
  permission: {
    "opencode_session_*": "deny",
    "opencode_worktree_*": "deny",
    automation_create: "deny",
    automation_resume: "deny",
  },
};

const OPENCODE_MEDIA_TOOLS_OFF = { image_generate: false, video_generate: false } as const;

export function openCodeAgentConfig(mediaSignIn: boolean, userExperimental: Schema.JsonObject): OpenCodeConfigBase {
  return mediaSignIn
    ? OPENCODE_AGENT_CONFIG
    : { ...OPENCODE_AGENT_CONFIG, experimental: { todo: true, ...userExperimental, ...OPENCODE_MEDIA_TOOLS_OFF } };
}

const OPENCODE_CONFIG_ENV = "OPENCODE_CONFIG_CONTENT";

const OPENCODE_CONFIG_FILES = ["config.json", "opencode.json", "opencode.jsonc"] as const;

function stripJsonc(text: string): string {
  let output = "";
  let index = 0;
  while (index < text.length) {
    const char = text[index];
    if (char === '"') {
      let end = index + 1;
      while (end < text.length && text[end] !== '"') end += text[end] === "\\" ? 2 : 1;
      output += text.slice(index, end + 1);
      index = end + 1;
    } else if (char === "/" && text[index + 1] === "/") {
      while (index < text.length && text[index] !== "\n") index += 1;
    } else if (char === "/" && text[index + 1] === "*") {
      const end = text.indexOf("*/", index + 2);
      index = end === -1 ? text.length : end + 2;
    } else {
      output += char;
      index += 1;
    }
  }
  return output.replace(/,(\s*[}\]])/gu, "$1");
}

function openCodeUserConfigPaths(env: NodeJS.ProcessEnv, home: string): string[] {
  const folder = env.XDG_CONFIG_HOME?.trim() || join(home, ".config");
  const paths = OPENCODE_CONFIG_FILES.map((name) => join(folder, "opencode", name));
  const explicit = env.OPENCODE_CONFIG?.trim();
  if (explicit && !paths.includes(explicit)) paths.push(explicit);
  return paths;
}

function isRecord(value: unknown): value is Schema.JsonObject {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function readOpenCodeUserConfig(path: string): Schema.JsonObject | null {
  try {
    const value = JSON.parse(stripJsonc(readFileSync(path, "utf8")));
    return isRecord(value) ? value : null;
  } catch {
    return null;
  }
}

function record(value: unknown): Schema.JsonObject {
  return isRecord(value) ? value : {};
}

function configuredReasoningEfforts(model: Schema.JsonObject): string[] {
  const variants = model.variants;
  if (Array.isArray(variants))
    return variants.flatMap((variant) => (isRecord(variant) && typeof variant.id === "string" ? [variant.id] : []));
  return Object.keys(record(variants));
}

export function openCodeUserModels(env: NodeJS.ProcessEnv = process.env, home = homedir()): OpenCodeUserModel[] {
  const models = new Map<string, OpenCodeUserModel>();
  for (const path of openCodeUserConfigPaths(env, home)) {
    const config = readOpenCodeUserConfig(path);
    if (!config) continue;
    for (const [providerId, providerValue] of [
      ...Object.entries(record(config.provider)),
      ...Object.entries(record(config.providers)),
    ]) {
      for (const [modelId, modelValue] of Object.entries(record(record(providerValue).models))) {
        const model = record(modelValue);
        const id = `${providerId}/${modelId}`;
        const name = typeof model.name === "string" && model.name.trim() ? model.name : modelId;
        models.set(id, { id, name, reasoningEfforts: configuredReasoningEfforts(model) });
      }
    }
  }
  return [...models.values()];
}

export const OPENCODE_GO_PROVIDER = "opencode-go";

const OPENCODE_GO_ADVICE = "OpenCode listed no model. Add an OpenCode Go key to continue.";

const OPENCODE_COMPATIBLE_NPM = "@ai-sdk/openai-compatible";

const OPENCODE_ANTHROPIC_NPM = "@ai-sdk/anthropic";

const OPENCODE_OPENAI_NPM = "@ai-sdk/openai";

function anthropicBaseUrl(baseUrl: string): string | null {
  const url = URL.parse(baseUrl);
  return url?.protocol === "https:" && url.hostname === "api.anthropic.com" ? `${url.origin}/v1` : null;
}

function usesResponsesApi(provider: CustomProviderConfig): boolean {
  const url = URL.parse(provider.baseUrl);
  if (!provider.apiKey || url?.protocol !== "https:") return false;
  if (url.hostname === "api.openai.com") return url.pathname === "/v1" || url.pathname === "/v1/";
  return (
    (url.hostname.endsWith(".openai.azure.com") || url.hostname.endsWith(".services.ai.azure.com")) &&
    (url.pathname === "/openai/v1" || url.pathname === "/openai/v1/")
  );
}

function providerEntry(provider: CustomProviderConfig): OpenCodeProviderEntry {
  const anthropic = anthropicBaseUrl(provider.baseUrl);
  const npm = anthropic
    ? OPENCODE_ANTHROPIC_NPM
    : usesResponsesApi(provider)
      ? OPENCODE_OPENAI_NPM
      : OPENCODE_COMPATIBLE_NPM;
  return {
    npm,
    name: provider.name,
    options: {
      baseURL: anthropic ?? provider.baseUrl,
      headerTimeout: CUSTOM_ENDPOINT_SILENCE_MS,
      chunkTimeout: CUSTOM_ENDPOINT_SILENCE_MS,
      ...(provider.apiKey ? { apiKey: provider.apiKey } : {}),
      ...(provider.headers.length > 0
        ? { headers: Object.fromEntries(provider.headers.map((header) => [header.name, header.value])) }
        : {}),
    },
    models: Object.fromEntries(
      provider.models.map((model) => {
        const key = customModelKey(provider.id, model.id);
        const entry = {
          ...modelEntry(model, provider.withoutReasoning?.includes(model.id) === true),
          provider: { npm },
        };
        return [key, key === model.id ? entry : { id: model.id, ...entry }];
      }),
    ),
  };
}

const DEFAULT_OUTPUT_LIMIT = 16_384;

export function customModelOutputLimit(model: CustomProviderModel, contextWindow: number): number {
  return model.maxOutput ?? Math.min(DEFAULT_OUTPUT_LIMIT, Math.floor(contextWindow / 2));
}

function modelEntry(model: CustomProviderModel, withoutReasoning: boolean): OpenCodeModelEntry {
  return {
    name: model.name,
    ...(model.contextWindow === undefined
      ? {}
      : { limit: { context: model.contextWindow, output: customModelOutputLimit(model, model.contextWindow) } }),
    ...(model.reasoningEfforts === undefined
      ? withoutReasoning
        ? { variants: {} }
        : {}
      : {
          variants: Object.fromEntries(model.reasoningEfforts.map((effort) => [effort, { reasoningEffort: effort }])),
        }),
    ...(model.inputs === undefined ? {} : { modalities: { input: ["text", ...model.inputs], output: ["text"] } }),
  };
}

export function hasCustomProviderMediaKey(
  providers: readonly CustomProviderConfig[],
  paysForMedia: (provider: string) => boolean,
): boolean {
  return providers.some(
    (provider) =>
      paysForMedia(provider.id) &&
      providerEntry(provider).npm !== OPENCODE_COMPATIBLE_NPM &&
      provider.models.length > 0 &&
      (Boolean(provider.apiKey) || provider.headers.length > 0),
  );
}

function customProviderEntries(
  providers: readonly CustomProviderConfig[],
): Readonly<Record<string, OpenCodeProviderEntry>> | null {
  const usable = providers.filter((provider) => provider.models.length > 0);
  if (usable.length === 0) return null;
  return Object.fromEntries(usable.map((provider) => [provider.id, providerEntry(provider)]));
}

export function isMistralApi(baseUrl: string): boolean {
  const url = URL.parse(baseUrl);
  return url?.protocol === "https:" && (url.hostname === "mistral.ai" || url.hostname.endsWith(".mistral.ai"));
}

const OPENCODE_MISTRAL_PACKAGE = "aisdk:@ai-sdk/mistral";

function isGroqApi(baseUrl: string): boolean {
  const url = URL.parse(baseUrl);
  return url?.protocol === "https:" && (url.hostname === "groq.com" || url.hostname.endsWith(".groq.com"));
}

function nativeProviderEntry(
  { npm, name, options, models }: OpenCodeProviderEntry,
  groq: boolean,
): OpenCodeNativeProviderEntry {
  const { headers, ...settings } = options;
  return {
    package: options.apiKey && !groq ? OPENCODE_MISTRAL_PACKAGE : `aisdk:${npm}`,
    name,
    compatibility: groq ? { reasoningField: "reasoning", requireReasoning: false } : { requireReasoning: false },
    settings,
    ...(headers ? { headers } : {}),
    models: Object.fromEntries(Object.entries(models).map(([id, model]) => [id, nativeModelEntry(model)])),
  };
}

function nativeModelEntry({ id, name, limit, modalities, variants }: OpenCodeModelEntry): OpenCodeNativeModelEntry {
  return {
    ...(id ? { modelID: id } : {}),
    name,
    ...(limit ? { limit } : {}),
    ...(modalities ? { capabilities: modalities } : {}),
    ...(variants ? { variants: Object.entries(variants).map(([id, settings]) => ({ id, settings })) } : {}),
  };
}

function nativeProviderEntries(
  providers: readonly CustomProviderConfig[],
): Readonly<Record<string, OpenCodeNativeProviderEntry>> | null {
  const usable = providers.filter(
    (provider) => provider.models.length > 0 && (isMistralApi(provider.baseUrl) || isGroqApi(provider.baseUrl)),
  );
  if (usable.length === 0) return null;
  return Object.fromEntries(
    usable.map((provider) => [provider.id, nativeProviderEntry(providerEntry(provider), isGroqApi(provider.baseUrl))]),
  );
}

function mergeOpenCodeConfig(
  base: OpenCodeConfigBase,
  providers: readonly CustomProviderConfig[],
  apiKey: string | null,
): OpenCodeConfig {
  const entries = {
    ...(apiKey ? { [OPENCODE_GO_PROVIDER]: { options: { apiKey } } } : {}),
    ...customProviderEntries(providers),
  };
  const native = nativeProviderEntries(providers);
  return {
    ...base,
    agent: OPENCODE_TITLE_OFF,
    ...(Object.keys(entries).length > 0 ? { provider: entries } : {}),
    ...(native ? { providers: native } : {}),
  };
}

export function clearedInheritedOpenCodeKeyEnv(apiKey: string | null): Record<string, string> {
  return apiKey && process.env.OPENCODE_API_KEY?.trim() ? { OPENCODE_API_KEY: "" } : {};
}

export function openCodeConfigEnv(
  base: OpenCodeConfigBase,
  source: CustomProviderSource,
  apiKey: string | null,
): Record<string, string> {
  return { [OPENCODE_CONFIG_ENV]: JSON.stringify(mergeOpenCodeConfig(base, source(), apiKey)) };
}

const OPENCODE_PROVIDER_NAMES: Readonly<Record<string, string>> = {
  opencode: "OpenCode",
  "opencode-go": "OpenCode Go",
};

export function openCodeModelName(id: string, name: string, source: CustomProviderSource): string {
  const separator = id.indexOf("/");
  if (separator <= 0) return name;
  const providerId = id.slice(0, separator);
  if (!name.startsWith(`${providerId}/`)) return name;
  const providerName =
    source().find((provider) => provider.id === providerId)?.name ?? OPENCODE_PROVIDER_NAMES[providerId];
  return providerName ? `${providerName}${name.slice(providerId.length)}` : name;
}

export function openCodeSignInMessage(customProviderCount: number): string {
  if (customProviderCount === 0) return OPENCODE_GO_ADVICE;
  return `OpenCode could not start a session. Check your custom provider's base URL and API key, or add an OpenCode Go key if you also use OpenCode's own models.`;
}
