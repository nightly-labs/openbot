import type {
  AgentProviderId,
  AgentReasoningEffort,
  BrowserUltrafastProviderKind,
  BrowserUltrafastTextSource,
} from "@openbot/contracts/ipc";

export interface UltrafastRuntimeConfig {
  readonly enabled?: boolean;
  readonly provider?: BrowserUltrafastProviderKind;
  readonly typesafeApiKey?: string;
  readonly typesafeModel?: string;
  readonly typesafeBaseUrl?: string;
  readonly fallbackBaseUrl?: string;
  readonly fallbackModel?: string;
  readonly fallbackApiKey?: string;
  readonly textSource?: BrowserUltrafastTextSource;
  readonly textProvider?: AgentProviderId;
  readonly textProviderModel?: string;
  readonly textProviderAccountId?: string;
  readonly textProviderReasoningEffort?: AgentReasoningEffort;
  readonly textBaseUrl?: string;
  readonly textModel?: string;
  readonly textApiKey?: string;
}

let currentConfig: UltrafastRuntimeConfig | null = null;
let configVersion = 0;

export function getUltrafastRuntimeConfig(): UltrafastRuntimeConfig | null {
  return currentConfig;
}

export function setUltrafastRuntimeConfig(config: UltrafastRuntimeConfig | null): void {
  currentConfig = config;
  configVersion += 1;
}

export function getUltrafastConfigVersion(): number {
  return configVersion;
}
