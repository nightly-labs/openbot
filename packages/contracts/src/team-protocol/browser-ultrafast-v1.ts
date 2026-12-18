import { AGENT_PROVIDERS } from "../agent-providers";
import { AGENT_REASONING_EFFORTS } from "../ipc-agent-identity";
import {
  BROWSER_ULTRAFAST_ACCOUNT_ID_MAX,
  BROWSER_ULTRAFAST_API_KEY_MAX,
  BROWSER_ULTRAFAST_MODEL_MAX,
  BROWSER_ULTRAFAST_PROVIDER_KINDS,
  BROWSER_ULTRAFAST_TEXT_SOURCES,
  BROWSER_ULTRAFAST_URL_MAX,
  type BrowserUltrafastSettings,
  type BrowserUltrafastTestResult,
  decodeBrowserUltrafastSettings,
  decodeBrowserUltrafastTestResult,
} from "../ipc-browser-ultrafast";
import {
  type AdminDecoder,
  adminRoute,
  boolean,
  count,
  empty,
  fields,
  nullable,
  type OptionalRouteCodec,
  oneOf,
  string,
} from "./admin-wire";

export const BROWSER_ULTRAFAST_CAPABILITY = "browser-ultrafast-v1";

export const BROWSER_ULTRAFAST_ROUTES = {
  settings: "/v1/admin/host/browser-ultrafast",
  update: "/v1/admin/host/browser-ultrafast/update",
  test: "/v1/admin/host/browser-ultrafast/test",
} as const;

const WIRE_MESSAGE_MAX = 4_096;

const providerKind: AdminDecoder = oneOf(...BROWSER_ULTRAFAST_PROVIDER_KINDS);
const textSource: AdminDecoder = oneOf(...BROWSER_ULTRAFAST_TEXT_SOURCES);
const agentProvider: AdminDecoder = oneOf(...AGENT_PROVIDERS);
const reasoningEffort: AdminDecoder = oneOf(...AGENT_REASONING_EFFORTS);

const updateRequest: AdminDecoder = fields(
  {},
  {
    enabled: boolean,
    provider: providerKind,
    typesafeModel: string(BROWSER_ULTRAFAST_MODEL_MAX),
    typesafeBaseUrl: string(BROWSER_ULTRAFAST_URL_MAX),
    typesafeApiKey: nullable(string(BROWSER_ULTRAFAST_API_KEY_MAX)),
    fallbackBaseUrl: string(BROWSER_ULTRAFAST_URL_MAX),
    fallbackModel: string(BROWSER_ULTRAFAST_MODEL_MAX),
    fallbackApiKey: nullable(string(BROWSER_ULTRAFAST_API_KEY_MAX)),
    textSource,
    textProvider: nullable(agentProvider),
    textProviderModel: string(BROWSER_ULTRAFAST_MODEL_MAX),
    textProviderAccountId: nullable(string(BROWSER_ULTRAFAST_ACCOUNT_ID_MAX)),
    textProviderReasoningEffort: nullable(reasoningEffort),
    textBaseUrl: string(BROWSER_ULTRAFAST_URL_MAX),
    textModel: string(BROWSER_ULTRAFAST_MODEL_MAX),
    textApiKey: nullable(string(BROWSER_ULTRAFAST_API_KEY_MAX)),
  },
);

const settingsSnapshot: AdminDecoder = fields({
  enabled: boolean,
  envOverride: boolean,
  provider: providerKind,
  typesafeModel: string(BROWSER_ULTRAFAST_MODEL_MAX),
  typesafeBaseUrl: string(BROWSER_ULTRAFAST_URL_MAX),
  hasTypesafeApiKey: boolean,
  fallbackBaseUrl: string(BROWSER_ULTRAFAST_URL_MAX),
  fallbackModel: string(BROWSER_ULTRAFAST_MODEL_MAX),
  hasFallbackApiKey: boolean,
  textSource,
  textProvider: nullable(agentProvider),
  textProviderModel: string(BROWSER_ULTRAFAST_MODEL_MAX),
  textProviderAccountId: nullable(string(BROWSER_ULTRAFAST_ACCOUNT_ID_MAX)),
  textProviderReasoningEffort: nullable(reasoningEffort),
  textBaseUrl: string(BROWSER_ULTRAFAST_URL_MAX),
  textModel: string(BROWSER_ULTRAFAST_MODEL_MAX),
  hasTextApiKey: boolean,
  decisionConfigured: boolean,
});

const testCheck: AdminDecoder = fields(
  {
    ok: boolean,
    message: string(WIRE_MESSAGE_MAX),
  },
  {
    skipped: boolean,
    provider: string(BROWSER_ULTRAFAST_MODEL_MAX),
    model: string(BROWSER_ULTRAFAST_MODEL_MAX),
    latencyMs: count,
  },
);

const testResultSnapshot: AdminDecoder = fields({
  ok: boolean,
  decision: testCheck,
  textHelper: testCheck,
});

export const BROWSER_ULTRAFAST_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [BROWSER_ULTRAFAST_ROUTES.settings, adminRoute(empty, settingsSnapshot)],
  [BROWSER_ULTRAFAST_ROUTES.update, adminRoute(updateRequest, settingsSnapshot)],
  [BROWSER_ULTRAFAST_ROUTES.test, adminRoute(updateRequest, testResultSnapshot)],
]);

export function decodeBrowserUltrafastSettingsResponse(value: unknown): BrowserUltrafastSettings {
  return decodeBrowserUltrafastSettings(value);
}

export function decodeBrowserUltrafastTestResultResponse(value: unknown): BrowserUltrafastTestResult {
  return decodeBrowserUltrafastTestResult(value);
}
