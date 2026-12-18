import { type AgentProviderId, isAgentProvider } from "./agent-providers";
import { INPUT_LIMITS } from "./input-limits";
import { type AgentReasoningEffort, isReasoningEffort } from "./ipc-agent-identity";
import { isBoolean, isDynamicRecord, isOneOf, isString } from "./runtime-values";

export const BROWSER_ULTRAFAST_PROVIDER_KINDS = ["typesafe-jev", "openai-compatible"] as const;
export type BrowserUltrafastProviderKind = (typeof BROWSER_ULTRAFAST_PROVIDER_KINDS)[number];

export const BROWSER_ULTRAFAST_TEXT_SOURCES = ["agent", "openbot-provider", "openai-compatible"] as const;
export type BrowserUltrafastTextSource = (typeof BROWSER_ULTRAFAST_TEXT_SOURCES)[number];

export const DEFAULT_BROWSER_ULTRAFAST_TYPESAFE_MODEL = "jev-latest";
export const DEFAULT_BROWSER_ULTRAFAST_TYPESAFE_BASE_URL = "https://api.typesafe.ai/v1/systemone";
export const DEFAULT_BROWSER_ULTRAFAST_TEXT_SOURCE: BrowserUltrafastTextSource = "agent";
export const BROWSER_ULTRAFAST_URL_MAX = INPUT_LIMITS.mcpUrl;
export const BROWSER_ULTRAFAST_MODEL_MAX = INPUT_LIMITS.modelName;
export const BROWSER_ULTRAFAST_ACCOUNT_ID_MAX = INPUT_LIMITS.identifier;
export const BROWSER_ULTRAFAST_API_KEY_MAX = 4_096;

export function isBrowserUltrafastProviderKind(value: unknown): value is BrowserUltrafastProviderKind {
  return isOneOf(BROWSER_ULTRAFAST_PROVIDER_KINDS, value);
}

export function isBrowserUltrafastTextSource(value: unknown): value is BrowserUltrafastTextSource {
  return isOneOf(BROWSER_ULTRAFAST_TEXT_SOURCES, value);
}

export interface BrowserUltrafastSettings {
  readonly enabled: boolean;
  readonly envOverride: boolean;
  readonly provider: BrowserUltrafastProviderKind;
  readonly typesafeModel: string;
  readonly typesafeBaseUrl: string;
  readonly hasTypesafeApiKey: boolean;
  readonly fallbackBaseUrl: string;
  readonly fallbackModel: string;
  readonly hasFallbackApiKey: boolean;
  readonly textSource: BrowserUltrafastTextSource;
  readonly textProvider: AgentProviderId | null;
  readonly textProviderModel: string;
  readonly textProviderAccountId: string | null;
  readonly textProviderReasoningEffort: AgentReasoningEffort | null;
  readonly textBaseUrl: string;
  readonly textModel: string;
  readonly hasTextApiKey: boolean;
  readonly decisionConfigured: boolean;
}

export const DEFAULT_BROWSER_ULTRAFAST_SETTINGS: BrowserUltrafastSettings = {
  enabled: false,
  envOverride: false,
  provider: "typesafe-jev",
  typesafeModel: DEFAULT_BROWSER_ULTRAFAST_TYPESAFE_MODEL,
  typesafeBaseUrl: DEFAULT_BROWSER_ULTRAFAST_TYPESAFE_BASE_URL,
  hasTypesafeApiKey: false,
  fallbackBaseUrl: "",
  fallbackModel: "",
  hasFallbackApiKey: false,
  textSource: DEFAULT_BROWSER_ULTRAFAST_TEXT_SOURCE,
  textProvider: null,
  textProviderModel: "",
  textProviderAccountId: null,
  textProviderReasoningEffort: null,
  textBaseUrl: "",
  textModel: "",
  hasTextApiKey: false,
  decisionConfigured: false,
};

export interface UpdateBrowserUltrafastSettingsInput {
  readonly enabled?: boolean;
  readonly provider?: BrowserUltrafastProviderKind;
  readonly typesafeModel?: string;
  readonly typesafeBaseUrl?: string;
  readonly typesafeApiKey?: string | null;
  readonly fallbackBaseUrl?: string;
  readonly fallbackModel?: string;
  readonly fallbackApiKey?: string | null;
  readonly textSource?: BrowserUltrafastTextSource;
  readonly textProvider?: AgentProviderId | null;
  readonly textProviderModel?: string;
  readonly textProviderAccountId?: string | null;
  readonly textProviderReasoningEffort?: AgentReasoningEffort | null;
  readonly textBaseUrl?: string;
  readonly textModel?: string;
  readonly textApiKey?: string | null;
}

function isBoundedString(value: unknown, maximum: number): value is string {
  return isString(value) && value.length <= maximum;
}

function isOptionalApiKey(value: unknown): value is string | null | undefined {
  return value === undefined || value === null || isBoundedString(value, BROWSER_ULTRAFAST_API_KEY_MAX);
}

function isOptionalTextProvider(value: unknown): value is AgentProviderId | null | undefined {
  return value === undefined || value === null || isAgentProvider(value);
}

function isOptionalAccountId(value: unknown): value is string | null | undefined {
  return value === undefined || value === null || isBoundedString(value, BROWSER_ULTRAFAST_ACCOUNT_ID_MAX);
}

function isOptionalReasoningEffort(value: unknown): value is AgentReasoningEffort | null | undefined {
  return value === undefined || value === null || isReasoningEffort(value);
}

export function decodeBrowserUltrafastSettings(value: unknown): BrowserUltrafastSettings {
  if (
    !isDynamicRecord(value) ||
    !isBoolean(value.enabled) ||
    !isBoolean(value.envOverride) ||
    !isBrowserUltrafastProviderKind(value.provider) ||
    !isBoundedString(value.typesafeModel, BROWSER_ULTRAFAST_MODEL_MAX) ||
    !isBoundedString(value.typesafeBaseUrl, BROWSER_ULTRAFAST_URL_MAX) ||
    !isBoolean(value.hasTypesafeApiKey) ||
    !isBoundedString(value.fallbackBaseUrl, BROWSER_ULTRAFAST_URL_MAX) ||
    !isBoundedString(value.fallbackModel, BROWSER_ULTRAFAST_MODEL_MAX) ||
    !isBoolean(value.hasFallbackApiKey) ||
    !isBrowserUltrafastTextSource(value.textSource) ||
    !isOptionalTextProvider(value.textProvider) ||
    !isBoundedString(value.textProviderModel, BROWSER_ULTRAFAST_MODEL_MAX) ||
    !isOptionalAccountId(value.textProviderAccountId) ||
    !isOptionalReasoningEffort(value.textProviderReasoningEffort) ||
    !isBoundedString(value.textBaseUrl, BROWSER_ULTRAFAST_URL_MAX) ||
    !isBoundedString(value.textModel, BROWSER_ULTRAFAST_MODEL_MAX) ||
    !isBoolean(value.hasTextApiKey) ||
    !isBoolean(value.decisionConfigured)
  )
    throw new Error("Invalid browser ultrafast settings.");
  return {
    enabled: value.enabled,
    envOverride: value.envOverride,
    provider: value.provider,
    typesafeModel: value.typesafeModel,
    typesafeBaseUrl: value.typesafeBaseUrl,
    hasTypesafeApiKey: value.hasTypesafeApiKey,
    fallbackBaseUrl: value.fallbackBaseUrl,
    fallbackModel: value.fallbackModel,
    hasFallbackApiKey: value.hasFallbackApiKey,
    textSource: value.textSource,
    textProvider: value.textProvider ?? null,
    textProviderModel: value.textProviderModel,
    textProviderAccountId: value.textProviderAccountId ?? null,
    textProviderReasoningEffort: value.textProviderReasoningEffort ?? null,
    textBaseUrl: value.textBaseUrl,
    textModel: value.textModel,
    hasTextApiKey: value.hasTextApiKey,
    decisionConfigured: value.decisionConfigured,
  };
}

export function parseUpdateBrowserUltrafastSettingsInput(value: unknown): UpdateBrowserUltrafastSettingsInput {
  if (!isDynamicRecord(value)) throw new Error("Invalid browser ultrafast settings update.");
  const invalid = () => new Error("Invalid browser ultrafast settings update.");
  if (value.enabled !== undefined && !isBoolean(value.enabled)) throw invalid();
  if (value.provider !== undefined && !isBrowserUltrafastProviderKind(value.provider)) throw invalid();
  if (value.typesafeModel !== undefined && !isBoundedString(value.typesafeModel, BROWSER_ULTRAFAST_MODEL_MAX))
    throw invalid();
  if (value.typesafeBaseUrl !== undefined && !isBoundedString(value.typesafeBaseUrl, BROWSER_ULTRAFAST_URL_MAX))
    throw invalid();
  if (!isOptionalApiKey(value.typesafeApiKey)) throw invalid();
  if (value.fallbackBaseUrl !== undefined && !isBoundedString(value.fallbackBaseUrl, BROWSER_ULTRAFAST_URL_MAX))
    throw invalid();
  if (value.fallbackModel !== undefined && !isBoundedString(value.fallbackModel, BROWSER_ULTRAFAST_MODEL_MAX))
    throw invalid();
  if (!isOptionalApiKey(value.fallbackApiKey)) throw invalid();
  if (value.textSource !== undefined && !isBrowserUltrafastTextSource(value.textSource)) throw invalid();
  if (!isOptionalTextProvider(value.textProvider)) throw invalid();
  if (value.textProviderModel !== undefined && !isBoundedString(value.textProviderModel, BROWSER_ULTRAFAST_MODEL_MAX))
    throw invalid();
  if (!isOptionalAccountId(value.textProviderAccountId)) throw invalid();
  if (!isOptionalReasoningEffort(value.textProviderReasoningEffort)) throw invalid();
  if (value.textBaseUrl !== undefined && !isBoundedString(value.textBaseUrl, BROWSER_ULTRAFAST_URL_MAX))
    throw invalid();
  if (value.textModel !== undefined && !isBoundedString(value.textModel, BROWSER_ULTRAFAST_MODEL_MAX)) throw invalid();
  if (!isOptionalApiKey(value.textApiKey)) throw invalid();
  return {
    ...(value.enabled !== undefined ? { enabled: value.enabled } : {}),
    ...(value.provider !== undefined ? { provider: value.provider } : {}),
    ...(value.typesafeModel !== undefined ? { typesafeModel: value.typesafeModel } : {}),
    ...(value.typesafeBaseUrl !== undefined ? { typesafeBaseUrl: value.typesafeBaseUrl } : {}),
    ...(value.typesafeApiKey !== undefined ? { typesafeApiKey: value.typesafeApiKey } : {}),
    ...(value.fallbackBaseUrl !== undefined ? { fallbackBaseUrl: value.fallbackBaseUrl } : {}),
    ...(value.fallbackModel !== undefined ? { fallbackModel: value.fallbackModel } : {}),
    ...(value.fallbackApiKey !== undefined ? { fallbackApiKey: value.fallbackApiKey } : {}),
    ...(value.textSource !== undefined ? { textSource: value.textSource } : {}),
    ...(value.textProvider !== undefined ? { textProvider: value.textProvider } : {}),
    ...(value.textProviderModel !== undefined ? { textProviderModel: value.textProviderModel } : {}),
    ...(value.textProviderAccountId !== undefined ? { textProviderAccountId: value.textProviderAccountId } : {}),
    ...(value.textProviderReasoningEffort !== undefined
      ? { textProviderReasoningEffort: value.textProviderReasoningEffort }
      : {}),
    ...(value.textBaseUrl !== undefined ? { textBaseUrl: value.textBaseUrl } : {}),
    ...(value.textModel !== undefined ? { textModel: value.textModel } : {}),
    ...(value.textApiKey !== undefined ? { textApiKey: value.textApiKey } : {}),
  };
}

export interface BrowserUltrafastTestCheck {
  readonly ok: boolean;
  readonly skipped?: boolean;
  readonly provider?: string;
  readonly model?: string;
  readonly latencyMs?: number;
  readonly message: string;
}

export interface BrowserUltrafastTestResult {
  readonly ok: boolean;
  readonly decision: BrowserUltrafastTestCheck;
  readonly textHelper: BrowserUltrafastTestCheck;
}

function decodeTestCheck(value: unknown): BrowserUltrafastTestCheck {
  if (
    !isDynamicRecord(value) ||
    !isBoolean(value.ok) ||
    (value.skipped !== undefined && !isBoolean(value.skipped)) ||
    (value.provider !== undefined && !isString(value.provider)) ||
    (value.model !== undefined && !isString(value.model)) ||
    (value.latencyMs !== undefined && (typeof value.latencyMs !== "number" || !Number.isFinite(value.latencyMs))) ||
    !isString(value.message)
  ) {
    throw new Error("Invalid browser ultrafast test result.");
  }
  return {
    ok: value.ok,
    ...(value.skipped !== undefined ? { skipped: value.skipped } : {}),
    ...(value.provider !== undefined ? { provider: value.provider } : {}),
    ...(value.model !== undefined ? { model: value.model } : {}),
    ...(value.latencyMs !== undefined ? { latencyMs: value.latencyMs } : {}),
    message: value.message,
  };
}

export function decodeBrowserUltrafastTestResult(value: unknown): BrowserUltrafastTestResult {
  if (!isDynamicRecord(value) || !isBoolean(value.ok)) {
    throw new Error("Invalid browser ultrafast test result.");
  }
  return {
    ok: value.ok,
    decision: decodeTestCheck(value.decision),
    textHelper: decodeTestCheck(value.textHelper),
  };
}
