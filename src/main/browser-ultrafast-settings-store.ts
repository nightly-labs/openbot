import {
  type AgentProviderId,
  type AgentReasoningEffort,
  BROWSER_ULTRAFAST_ACCOUNT_ID_MAX,
  BROWSER_ULTRAFAST_MODEL_MAX,
  BROWSER_ULTRAFAST_URL_MAX,
  type BrowserUltrafastProviderKind,
  type BrowserUltrafastSettings,
  type BrowserUltrafastTextSource,
  DEFAULT_BROWSER_ULTRAFAST_SETTINGS,
  DEFAULT_BROWSER_ULTRAFAST_TEXT_SOURCE,
  DEFAULT_BROWSER_ULTRAFAST_TYPESAFE_BASE_URL,
  DEFAULT_BROWSER_ULTRAFAST_TYPESAFE_MODEL,
  isAgentProvider,
  isBrowserUltrafastProviderKind,
  isBrowserUltrafastTextSource,
  isReasoningEffort,
  type UpdateBrowserUltrafastSettingsInput,
} from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { registerSecretValue } from "@openbot/logging";
import { Effect, Result, Semaphore } from "effect";
import { isMissingFileError } from "../backend/file-errors";
import { setUltrafastRuntimeConfig, type UltrafastRuntimeConfig } from "../backend/ultrafast/ultrafast-runtime-config";
import { ULTRAFAST_ENV_VAR } from "../backend/ultrafast/ultrafast-types";
import { PreferenceFileFailure, readPreferenceFile, writePreferenceFile } from "./preference-file";
import type { SecretStorageCipher } from "./secret-storage-cipher";

export const BROWSER_ULTRAFAST_SETTINGS_FILE = "openbot-browser-ultrafast-settings-v1.json";

const SEALED_KEY_MAX = 16_384;

interface StoredBrowserUltrafastSettings {
  readonly version: 1;
  readonly enabled: boolean;
  readonly provider?: BrowserUltrafastProviderKind;
  readonly typesafeModel?: string;
  readonly typesafeBaseUrl?: string;
  readonly typesafeApiKey?: string;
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

interface SettingsState {
  readonly enabled: boolean;
  readonly provider: BrowserUltrafastProviderKind | null;
  readonly typesafeModel: string;
  readonly typesafeBaseUrl: string;
  readonly typesafeApiKey: string | null;
  readonly fallbackBaseUrl: string;
  readonly fallbackModel: string;
  readonly fallbackApiKey: string | null;
  readonly textSource: BrowserUltrafastTextSource | null;
  readonly textProvider: AgentProviderId | null;
  readonly textProviderModel: string;
  readonly textProviderAccountId: string | null;
  readonly textProviderReasoningEffort: AgentReasoningEffort | null;
  readonly textBaseUrl: string;
  readonly textModel: string;
  readonly textApiKey: string | null;
}

interface SealedKeys {
  readonly typesafe: string | null;
  readonly fallback: string | null;
  readonly text: string | null;
}

const EMPTY_STATE: SettingsState = {
  enabled: false,
  provider: null,
  typesafeModel: "",
  typesafeBaseUrl: "",
  typesafeApiKey: null,
  fallbackBaseUrl: "",
  fallbackModel: "",
  fallbackApiKey: null,
  textSource: null,
  textProvider: null,
  textProviderModel: "",
  textProviderAccountId: null,
  textProviderReasoningEffort: null,
  textBaseUrl: "",
  textModel: "",
  textApiKey: null,
};

const EMPTY_SEALED_KEYS: SealedKeys = { typesafe: null, fallback: null, text: null };

function boundedString(value: unknown, maximum: number): string | undefined | null {
  if (value === undefined) return undefined;
  return typeof value === "string" && value.length <= maximum ? value : null;
}

function boundedSealedKey(value: unknown): string | undefined | null {
  if (value === undefined) return undefined;
  return typeof value === "string" && value.length <= SEALED_KEY_MAX ? value : null;
}

function decodeStoredSettings(parsed: unknown): StoredBrowserUltrafastSettings | null {
  if (!isDynamicRecord(parsed) || parsed.version !== 1 || typeof parsed.enabled !== "boolean") return null;
  const provider =
    parsed.provider === undefined || parsed.provider === null
      ? undefined
      : isBrowserUltrafastProviderKind(parsed.provider)
        ? parsed.provider
        : null;
  const typesafeModel = boundedString(parsed.typesafeModel, BROWSER_ULTRAFAST_MODEL_MAX);
  const typesafeBaseUrl = boundedString(parsed.typesafeBaseUrl, BROWSER_ULTRAFAST_URL_MAX);
  const typesafeApiKey = boundedSealedKey(parsed.typesafeApiKey);
  const fallbackBaseUrl = boundedString(parsed.fallbackBaseUrl, BROWSER_ULTRAFAST_URL_MAX);
  const fallbackModel = boundedString(parsed.fallbackModel, BROWSER_ULTRAFAST_MODEL_MAX);
  const fallbackApiKey = boundedSealedKey(parsed.fallbackApiKey);
  const textSource =
    parsed.textSource === undefined || parsed.textSource === null
      ? undefined
      : isBrowserUltrafastTextSource(parsed.textSource)
        ? parsed.textSource
        : null;
  const textProvider =
    parsed.textProvider === undefined || parsed.textProvider === null
      ? undefined
      : isAgentProvider(parsed.textProvider)
        ? parsed.textProvider
        : null;
  const textProviderModel = boundedString(parsed.textProviderModel, BROWSER_ULTRAFAST_MODEL_MAX);
  const textProviderAccountId = boundedString(parsed.textProviderAccountId, BROWSER_ULTRAFAST_ACCOUNT_ID_MAX);
  const textProviderReasoningEffort =
    parsed.textProviderReasoningEffort === undefined || parsed.textProviderReasoningEffort === null
      ? undefined
      : isReasoningEffort(parsed.textProviderReasoningEffort)
        ? parsed.textProviderReasoningEffort
        : null;
  const textBaseUrl = boundedString(parsed.textBaseUrl, BROWSER_ULTRAFAST_URL_MAX);
  const textModel = boundedString(parsed.textModel, BROWSER_ULTRAFAST_MODEL_MAX);
  const textApiKey = boundedSealedKey(parsed.textApiKey);
  if (
    provider === null ||
    typesafeModel === null ||
    typesafeBaseUrl === null ||
    typesafeApiKey === null ||
    fallbackBaseUrl === null ||
    fallbackModel === null ||
    fallbackApiKey === null ||
    textSource === null ||
    textProvider === null ||
    textProviderModel === null ||
    textProviderAccountId === null ||
    textProviderReasoningEffort === null ||
    textBaseUrl === null ||
    textModel === null ||
    textApiKey === null
  )
    return null;
  return {
    version: 1,
    enabled: parsed.enabled,
    ...(provider !== undefined ? { provider } : {}),
    ...(typesafeModel !== undefined ? { typesafeModel } : {}),
    ...(typesafeBaseUrl !== undefined ? { typesafeBaseUrl } : {}),
    ...(typesafeApiKey !== undefined ? { typesafeApiKey } : {}),
    ...(fallbackBaseUrl !== undefined ? { fallbackBaseUrl } : {}),
    ...(fallbackModel !== undefined ? { fallbackModel } : {}),
    ...(fallbackApiKey !== undefined ? { fallbackApiKey } : {}),
    ...(textSource !== undefined ? { textSource } : {}),
    ...(textProvider !== undefined ? { textProvider } : {}),
    ...(textProviderModel !== undefined ? { textProviderModel } : {}),
    ...(textProviderAccountId !== undefined ? { textProviderAccountId } : {}),
    ...(textProviderReasoningEffort !== undefined ? { textProviderReasoningEffort } : {}),
    ...(textBaseUrl !== undefined ? { textBaseUrl } : {}),
    ...(textModel !== undefined ? { textModel } : {}),
    ...(textApiKey !== undefined ? { textApiKey } : {}),
  };
}

function decryptKey(cipher: SecretStorageCipher, sealed: string | undefined): string | null {
  if (sealed === undefined || sealed === "") return null;
  try {
    const key = cipher.decrypt(Buffer.from(sealed, "base64"));
    if (key === "") return null;
    registerSecretValue(key);
    return key;
  } catch {
    return null;
  }
}

function nextApiKey(value: string | null | undefined, current: string | null): string | null {
  if (value === undefined) return current;
  if (value === null) return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

function nextOptionalText(value: string | null | undefined, current: string | null): string | null {
  if (value === undefined) return current;
  if (value === null) return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

function nonEmpty(value: string | undefined): boolean {
  return value !== undefined && value.trim() !== "";
}

function isDecisionConfigured(state: SettingsState, env: NodeJS.ProcessEnv = process.env): boolean {
  const provider = state.provider ?? DEFAULT_BROWSER_ULTRAFAST_SETTINGS.provider;
  if (provider === "typesafe-jev") return state.typesafeApiKey !== null || nonEmpty(env.TYPESAFE_API_KEY);
  const fallbackBaseUrl = nonEmpty(state.fallbackBaseUrl) || nonEmpty(env.ULTRAFAST_FALLBACK_BASE_URL);
  const fallbackModel = nonEmpty(state.fallbackModel) || nonEmpty(env.ULTRAFAST_FALLBACK_MODEL);
  return fallbackBaseUrl && fallbackModel;
}

function resolvedTextSource(state: SettingsState): BrowserUltrafastTextSource {
  if (state.textSource !== null) return state.textSource;
  if (nonEmpty(state.textBaseUrl) || nonEmpty(state.textModel)) return "openai-compatible";
  return DEFAULT_BROWSER_ULTRAFAST_TEXT_SOURCE;
}

function nextText(value: string | undefined, current: string): string {
  if (value === undefined) return current;
  return value.trim();
}

export class BrowserUltrafastSettingsStore {
  readonly #path: string;
  readonly #cipher: SecretStorageCipher;
  #state: SettingsState = { ...EMPTY_STATE };
  #sealed: SealedKeys = { ...EMPTY_SEALED_KEYS };
  readonly #writes = Semaphore.makeUnsafe(1);
  readonly #listeners = new Set<(settings: BrowserUltrafastSettings) => void>();

  constructor(path: string, cipher: SecretStorageCipher) {
    this.#path = path;
    this.#cipher = cipher;
  }

  load(): Effect.Effect<void, PreferenceFileFailure> {
    return Effect.gen({ self: this }, function* () {
      const loaded = yield* Effect.result(readPreferenceFile(this.#path, decodeStoredSettings));
      if (Result.isSuccess(loaded)) {
        if (loaded.success !== null) this.#restore(loaded.success);
        this.#publish();
        return;
      }
      if (isMissingFileError(loaded.failure.cause) || loaded.failure.cause instanceof SyntaxError) {
        this.#publish();
        return;
      }
      return yield* loaded.failure;
    });
  }

  getPublic(): BrowserUltrafastSettings {
    const state = this.#state;
    return {
      enabled: state.enabled,
      envOverride: process.env[ULTRAFAST_ENV_VAR] === "1",
      provider: state.provider ?? DEFAULT_BROWSER_ULTRAFAST_SETTINGS.provider,
      typesafeModel: state.typesafeModel || DEFAULT_BROWSER_ULTRAFAST_TYPESAFE_MODEL,
      typesafeBaseUrl: state.typesafeBaseUrl || DEFAULT_BROWSER_ULTRAFAST_TYPESAFE_BASE_URL,
      hasTypesafeApiKey: state.typesafeApiKey !== null,
      fallbackBaseUrl: state.fallbackBaseUrl,
      fallbackModel: state.fallbackModel,
      hasFallbackApiKey: state.fallbackApiKey !== null,
      textSource: resolvedTextSource(state),
      textProvider: state.textProvider,
      textProviderModel: state.textProviderModel,
      textProviderAccountId: state.textProviderAccountId,
      textProviderReasoningEffort: state.textProviderReasoningEffort,
      textBaseUrl: state.textBaseUrl,
      textModel: state.textModel,
      hasTextApiKey: state.textApiKey !== null,
      decisionConfigured: isDecisionConfigured(state),
    };
  }

  onChange(listener: (settings: BrowserUltrafastSettings) => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  /**
   * 合併未儲存的草稿與現有設定（包含已解密的金鑰），用於設定頁即時測試連線而不寫入磁碟。
   */
  previewRuntimeConfig(input?: UpdateBrowserUltrafastSettingsInput): UltrafastRuntimeConfig {
    const current = this.#state;
    if (!input) return runtimeConfig(current);
    const merged: SettingsState = {
      enabled: input.enabled !== undefined ? input.enabled : current.enabled,
      provider: input.provider !== undefined ? input.provider : current.provider,
      typesafeModel: nextText(input.typesafeModel, current.typesafeModel),
      typesafeBaseUrl: nextText(input.typesafeBaseUrl, current.typesafeBaseUrl),
      typesafeApiKey: nextApiKey(input.typesafeApiKey, current.typesafeApiKey),
      fallbackBaseUrl: nextText(input.fallbackBaseUrl, current.fallbackBaseUrl),
      fallbackModel: nextText(input.fallbackModel, current.fallbackModel),
      fallbackApiKey: nextApiKey(input.fallbackApiKey, current.fallbackApiKey),
      textSource: input.textSource !== undefined ? input.textSource : current.textSource,
      textProvider: input.textProvider !== undefined ? input.textProvider : current.textProvider,
      textProviderModel: nextText(input.textProviderModel, current.textProviderModel),
      textProviderAccountId: nextOptionalText(input.textProviderAccountId, current.textProviderAccountId),
      textProviderReasoningEffort:
        input.textProviderReasoningEffort !== undefined
          ? input.textProviderReasoningEffort
          : current.textProviderReasoningEffort,
      textBaseUrl: nextText(input.textBaseUrl, current.textBaseUrl),
      textModel: nextText(input.textModel, current.textModel),
      textApiKey: nextApiKey(input.textApiKey, current.textApiKey),
    };
    return runtimeConfig(merged);
  }

  readonly update = Effect.fn("BrowserUltrafastSettings.update")(function* (
    this: BrowserUltrafastSettingsStore,
    input: UpdateBrowserUltrafastSettingsInput,
  ) {
    yield* this.#writes.withPermit(
      Effect.uninterruptible(
        Effect.gen({ self: this }, function* () {
          const current = this.#state;
          const next: SettingsState = {
            enabled: input.enabled !== undefined ? input.enabled : current.enabled,
            provider: input.provider !== undefined ? input.provider : current.provider,
            typesafeModel: nextText(input.typesafeModel, current.typesafeModel),
            typesafeBaseUrl: nextText(input.typesafeBaseUrl, current.typesafeBaseUrl),
            typesafeApiKey: nextApiKey(input.typesafeApiKey, current.typesafeApiKey),
            fallbackBaseUrl: nextText(input.fallbackBaseUrl, current.fallbackBaseUrl),
            fallbackModel: nextText(input.fallbackModel, current.fallbackModel),
            fallbackApiKey: nextApiKey(input.fallbackApiKey, current.fallbackApiKey),
            textSource: input.textSource !== undefined ? input.textSource : current.textSource,
            textProvider: input.textProvider !== undefined ? input.textProvider : current.textProvider,
            textProviderModel: nextText(input.textProviderModel, current.textProviderModel),
            textProviderAccountId: nextOptionalText(input.textProviderAccountId, current.textProviderAccountId),
            textProviderReasoningEffort:
              input.textProviderReasoningEffort !== undefined
                ? input.textProviderReasoningEffort
                : current.textProviderReasoningEffort,
            textBaseUrl: nextText(input.textBaseUrl, current.textBaseUrl),
            textModel: nextText(input.textModel, current.textModel),
            textApiKey: nextApiKey(input.textApiKey, current.textApiKey),
          };
          const decisionConfigured = isDecisionConfigured(next);
          if (input.enabled === true && !decisionConfigured) {
            return yield* new PreferenceFileFailure({
              cause: new Error(sourceText("error.app.browserUltrafastDecisionApiRequired")),
            });
          }
          const effective: SettingsState = {
            ...next,
            enabled: decisionConfigured ? next.enabled : false,
          };
          const sealed: SealedKeys = {
            typesafe:
              effective.typesafeApiKey === current.typesafeApiKey
                ? this.#sealed.typesafe
                : yield* this.#seal(effective.typesafeApiKey),
            fallback:
              effective.fallbackApiKey === current.fallbackApiKey
                ? this.#sealed.fallback
                : yield* this.#seal(effective.fallbackApiKey),
            text:
              effective.textApiKey === current.textApiKey ? this.#sealed.text : yield* this.#seal(effective.textApiKey),
          };
          yield* writePreferenceFile(this.#path, storedSettings(effective, sealed));
          this.#state = effective;
          this.#sealed = sealed;
          this.#publish();
          const currentPublic = this.getPublic();
          for (const listener of this.#listeners) listener(currentPublic);
        }),
      ),
    );
    return this.getPublic();
  });

  #seal(key: string | null): Effect.Effect<string | null, PreferenceFileFailure> {
    if (key === null) return Effect.succeed(null);
    if (!this.#cipher.canPersist()) {
      return Effect.fail(
        new PreferenceFileFailure({ cause: new Error(sourceText("error.app.secretStorageUnavailable")) }),
      );
    }
    return Effect.try({
      try: () => {
        registerSecretValue(key);
        return this.#cipher.encrypt(key).toString("base64");
      },
      catch: (cause) => new PreferenceFileFailure({ cause }),
    });
  }

  #restore(stored: StoredBrowserUltrafastSettings): void {
    const sealed: SealedKeys = {
      typesafe: stored.typesafeApiKey ?? null,
      fallback: stored.fallbackApiKey ?? null,
      text: stored.textApiKey ?? null,
    };
    const restored: SettingsState = {
      enabled: stored.enabled,
      provider: stored.provider ?? null,
      typesafeModel: stored.typesafeModel ?? "",
      typesafeBaseUrl: stored.typesafeBaseUrl ?? "",
      typesafeApiKey: decryptKey(this.#cipher, sealed.typesafe ?? undefined),
      fallbackBaseUrl: stored.fallbackBaseUrl ?? "",
      fallbackModel: stored.fallbackModel ?? "",
      fallbackApiKey: decryptKey(this.#cipher, sealed.fallback ?? undefined),
      textSource: stored.textSource ?? null,
      textProvider: stored.textProvider ?? null,
      textProviderModel: stored.textProviderModel ?? "",
      textProviderAccountId: stored.textProviderAccountId ?? null,
      textProviderReasoningEffort: stored.textProviderReasoningEffort ?? null,
      textBaseUrl: stored.textBaseUrl ?? "",
      textModel: stored.textModel ?? "",
      textApiKey: decryptKey(this.#cipher, sealed.text ?? undefined),
    };
    this.#state = restored.enabled && !isDecisionConfigured(restored) ? { ...restored, enabled: false } : restored;
    this.#sealed = sealed;
  }

  #publish(): void {
    setUltrafastRuntimeConfig(runtimeConfig(this.#state));
  }
}

function storedSettings(state: SettingsState, sealed: SealedKeys): StoredBrowserUltrafastSettings {
  return {
    version: 1,
    enabled: state.enabled,
    ...(state.provider !== null ? { provider: state.provider } : {}),
    ...(state.typesafeModel !== "" ? { typesafeModel: state.typesafeModel } : {}),
    ...(state.typesafeBaseUrl !== "" ? { typesafeBaseUrl: state.typesafeBaseUrl } : {}),
    ...(sealed.typesafe !== null ? { typesafeApiKey: sealed.typesafe } : {}),
    ...(state.fallbackBaseUrl !== "" ? { fallbackBaseUrl: state.fallbackBaseUrl } : {}),
    ...(state.fallbackModel !== "" ? { fallbackModel: state.fallbackModel } : {}),
    ...(sealed.fallback !== null ? { fallbackApiKey: sealed.fallback } : {}),
    textSource: resolvedTextSource(state),
    ...(state.textProvider !== null ? { textProvider: state.textProvider } : {}),
    ...(state.textProviderModel !== "" ? { textProviderModel: state.textProviderModel } : {}),
    ...(state.textProviderAccountId !== null ? { textProviderAccountId: state.textProviderAccountId } : {}),
    ...(state.textProviderReasoningEffort !== null
      ? { textProviderReasoningEffort: state.textProviderReasoningEffort }
      : {}),
    ...(state.textBaseUrl !== "" ? { textBaseUrl: state.textBaseUrl } : {}),
    ...(state.textModel !== "" ? { textModel: state.textModel } : {}),
    ...(sealed.text !== null ? { textApiKey: sealed.text } : {}),
  };
}

function runtimeConfig(state: SettingsState): UltrafastRuntimeConfig {
  return {
    enabled: state.enabled,
    ...(state.provider !== null ? { provider: state.provider } : {}),
    ...(state.typesafeApiKey !== null ? { typesafeApiKey: state.typesafeApiKey } : {}),
    ...(state.typesafeModel !== "" ? { typesafeModel: state.typesafeModel } : {}),
    ...(state.typesafeBaseUrl !== "" ? { typesafeBaseUrl: state.typesafeBaseUrl } : {}),
    ...(state.fallbackBaseUrl !== "" ? { fallbackBaseUrl: state.fallbackBaseUrl } : {}),
    ...(state.fallbackModel !== "" ? { fallbackModel: state.fallbackModel } : {}),
    ...(state.fallbackApiKey !== null ? { fallbackApiKey: state.fallbackApiKey } : {}),
    textSource: resolvedTextSource(state),
    ...(state.textProvider !== null ? { textProvider: state.textProvider } : {}),
    ...(state.textProviderModel !== "" ? { textProviderModel: state.textProviderModel } : {}),
    ...(state.textProviderAccountId !== null ? { textProviderAccountId: state.textProviderAccountId } : {}),
    ...(state.textProviderReasoningEffort !== null
      ? { textProviderReasoningEffort: state.textProviderReasoningEffort }
      : {}),
    ...(state.textBaseUrl !== "" ? { textBaseUrl: state.textBaseUrl } : {}),
    ...(state.textModel !== "" ? { textModel: state.textModel } : {}),
    ...(state.textApiKey !== null ? { textApiKey: state.textApiKey } : {}),
  };
}
