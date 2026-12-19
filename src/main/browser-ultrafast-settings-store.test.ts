import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  DEFAULT_BROWSER_ULTRAFAST_TEXT_SOURCE,
  DEFAULT_BROWSER_ULTRAFAST_TYPESAFE_BASE_URL,
  DEFAULT_BROWSER_ULTRAFAST_TYPESAFE_MODEL,
  parseUpdateBrowserUltrafastSettingsInput,
} from "@openbot/contracts/ipc";
import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { Effect } from "effect";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { getUltrafastRuntimeConfig, setUltrafastRuntimeConfig } from "../backend/ultrafast/ultrafast-runtime-config";
import { BROWSER_ULTRAFAST_SETTINGS_FILE, BrowserUltrafastSettingsStore } from "./browser-ultrafast-settings-store";
import type { SecretStorageCipher } from "./secret-storage-cipher";

const sampleTextKey = ["sample", "text", "key"].join("-");

const cipher: SecretStorageCipher = {
  canPersist: () => true,
  encrypt: (value) => Buffer.from(value, "utf8").reverse(),
  decrypt: (value) => Buffer.from(value).reverse().toString("utf8"),
};

let directory: string;
let path: string;
const decisionEnvVars = ["TYPESAFE_API_KEY", "ULTRAFAST_FALLBACK_BASE_URL", "ULTRAFAST_FALLBACK_MODEL"] as const;
const savedEnv = new Map<string, string | undefined>();

function storedKey(text: string): string | undefined {
  const parsed = JSON.parse(text);
  if (!isDynamicRecord(parsed)) return undefined;
  return isString(parsed.typesafeApiKey) ? parsed.typesafeApiKey : undefined;
}

beforeEach(async () => {
  for (const name of decisionEnvVars) {
    savedEnv.set(name, process.env[name]);
    delete process.env[name];
  }
  directory = await mkdtemp(join(tmpdir(), "openbot-browser-ultrafast-settings-"));
  path = join(directory, BROWSER_ULTRAFAST_SETTINGS_FILE);
});

afterEach(async () => {
  for (const name of decisionEnvVars) {
    const value = savedEnv.get(name);
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
  savedEnv.clear();
  setUltrafastRuntimeConfig(null);
  await rm(directory, { recursive: true, force: true });
});

describe("BrowserUltrafastSettingsStore", () => {
  it("publishes the default runtime config when the file is missing", async () => {
    const store = new BrowserUltrafastSettingsStore(path, cipher);

    await Effect.runPromise(store.load());

    expect(store.getPublic()).toMatchObject({
      enabled: false,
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
      textBaseUrl: "",
      textModel: "",
      hasTextApiKey: false,
    });
    expect(getUltrafastRuntimeConfig()).toEqual({ enabled: false, textSource: "agent" });
  });

  it("encrypts the API key on disk, hides it from the public settings and publishes the decrypted runtime config", async () => {
    const store = new BrowserUltrafastSettingsStore(path, cipher);
    await Effect.runPromise(store.load());

    const publicSettings = await Effect.runPromise(
      store.update({
        enabled: true,
        provider: "typesafe-jev",
        typesafeApiKey: "ts_secret_123",
        typesafeModel: "jev-latest",
      }),
    );

    expect(publicSettings).toMatchObject({
      enabled: true,
      provider: "typesafe-jev",
      hasTypesafeApiKey: true,
      typesafeModel: "jev-latest",
    });
    expect(JSON.stringify(publicSettings)).not.toContain("ts_secret_123");
    expect(JSON.stringify(store.getPublic())).not.toContain("ts_secret_123");

    const raw = await readFile(path, "utf8");
    expect(raw).not.toContain("ts_secret_123");
    expect(JSON.parse(raw)).toMatchObject({
      version: 1,
      enabled: true,
      provider: "typesafe-jev",
      typesafeModel: "jev-latest",
      typesafeApiKey: cipher.encrypt("ts_secret_123").toString("base64"),
    });
    expect(getUltrafastRuntimeConfig()).toEqual({
      enabled: true,
      provider: "typesafe-jev",
      typesafeApiKey: "ts_secret_123",
      typesafeModel: "jev-latest",
      textSource: "agent",
    });
  });

  it("restores and decrypts the saved settings in a fresh store instance", async () => {
    const store = new BrowserUltrafastSettingsStore(path, cipher);
    await Effect.runPromise(store.load());
    await Effect.runPromise(
      store.update({
        enabled: true,
        provider: "typesafe-jev",
        typesafeApiKey: "ts_secret_123",
        typesafeModel: "jev-latest",
        typesafeBaseUrl: "https://api.typesafe.ai/v1/systemone",
      }),
    );

    const restored = new BrowserUltrafastSettingsStore(path, cipher);
    await Effect.runPromise(restored.load());

    expect(restored.getPublic()).toMatchObject({
      enabled: true,
      provider: "typesafe-jev",
      hasTypesafeApiKey: true,
      typesafeModel: "jev-latest",
      typesafeBaseUrl: "https://api.typesafe.ai/v1/systemone",
    });
    expect(getUltrafastRuntimeConfig()).toMatchObject({
      enabled: true,
      provider: "typesafe-jev",
      typesafeApiKey: "ts_secret_123",
      typesafeModel: "jev-latest",
      typesafeBaseUrl: "https://api.typesafe.ai/v1/systemone",
    });
  });

  it("preserves the saved key when an update omits it and clears it on null", async () => {
    const store = new BrowserUltrafastSettingsStore(path, cipher);
    await Effect.runPromise(store.load());
    await Effect.runPromise(
      store.update({
        enabled: true,
        provider: "typesafe-jev",
        typesafeApiKey: "ts_secret_123",
        typesafeModel: "jev-latest",
      }),
    );
    const sealed = storedKey(await readFile(path, "utf8"));
    expect(typeof sealed).toBe("string");

    await Effect.runPromise(store.update({ typesafeModel: "jev-v2" }));

    expect(store.getPublic().hasTypesafeApiKey).toBe(true);
    expect(store.getPublic().typesafeModel).toBe("jev-v2");
    expect(getUltrafastRuntimeConfig()).toMatchObject({
      enabled: true,
      typesafeApiKey: "ts_secret_123",
      typesafeModel: "jev-v2",
    });
    expect(storedKey(await readFile(path, "utf8"))).toBe(sealed);

    await Effect.runPromise(store.update({ typesafeApiKey: null }));

    expect(store.getPublic().hasTypesafeApiKey).toBe(false);
    expect(getUltrafastRuntimeConfig()?.typesafeApiKey).toBeUndefined();
    expect(storedKey(await readFile(path, "utf8"))).toBeUndefined();

    const restored = new BrowserUltrafastSettingsStore(path, cipher);
    await Effect.runPromise(restored.load());
    expect(restored.getPublic().hasTypesafeApiKey).toBe(false);
    expect(getUltrafastRuntimeConfig()?.typesafeApiKey).toBeUndefined();
  });

  it("rejects enabling without a configured decision API", async () => {
    const store = new BrowserUltrafastSettingsStore(path, cipher);
    await Effect.runPromise(store.load());

    await expect(Effect.runPromise(store.update({ enabled: true }))).rejects.toBeDefined();

    expect(store.getPublic()).toMatchObject({ enabled: false, decisionConfigured: false });
    expect(getUltrafastRuntimeConfig()).toEqual({ enabled: false, textSource: "agent" });
  });

  it("allows enabling after saving the typesafe API key", async () => {
    const store = new BrowserUltrafastSettingsStore(path, cipher);
    await Effect.runPromise(store.load());

    const saved = await Effect.runPromise(store.update({ typesafeApiKey: "ts_secret_123" }));
    expect(saved).toMatchObject({ enabled: false, hasTypesafeApiKey: true, decisionConfigured: true });

    const enabled = await Effect.runPromise(store.update({ enabled: true }));
    expect(enabled).toMatchObject({ enabled: true, decisionConfigured: true });
    expect(getUltrafastRuntimeConfig()).toMatchObject({ enabled: true, typesafeApiKey: "ts_secret_123" });
  });

  it("auto-disables when the active typesafe API key is cleared", async () => {
    const store = new BrowserUltrafastSettingsStore(path, cipher);
    await Effect.runPromise(store.load());
    await Effect.runPromise(store.update({ enabled: true, typesafeApiKey: "ts_secret_123" }));
    expect(store.getPublic()).toMatchObject({ enabled: true, decisionConfigured: true });

    const cleared = await Effect.runPromise(store.update({ typesafeApiKey: null }));

    expect(cleared).toMatchObject({ enabled: false, hasTypesafeApiKey: false, decisionConfigured: false });
    expect(getUltrafastRuntimeConfig()).toEqual({ enabled: false, textSource: "agent" });
  });

  it("requires the fallback base URL and model for the openai-compatible provider", async () => {
    const store = new BrowserUltrafastSettingsStore(path, cipher);
    await Effect.runPromise(store.load());

    await expect(
      Effect.runPromise(store.update({ enabled: true, provider: "openai-compatible" })),
    ).rejects.toBeDefined();
    expect(store.getPublic()).toMatchObject({ enabled: false, decisionConfigured: false });

    await expect(
      Effect.runPromise(store.update({ provider: "openai-compatible", fallbackBaseUrl: "http://127.0.0.1:11434/v1" })),
    ).resolves.toMatchObject({ enabled: false, decisionConfigured: false });

    const configured = await Effect.runPromise(
      store.update({
        provider: "openai-compatible",
        fallbackBaseUrl: "http://127.0.0.1:11434/v1",
        fallbackModel: "qwen2.5:7b-instruct",
      }),
    );
    expect(configured).toMatchObject({ enabled: false, decisionConfigured: true });

    const enabled = await Effect.runPromise(store.update({ enabled: true }));
    expect(enabled).toMatchObject({ enabled: true, decisionConfigured: true });

    const cleared = await Effect.runPromise(store.update({ fallbackModel: "" }));
    expect(cleared).toMatchObject({ enabled: false, decisionConfigured: false });
  });

  it("disables a stored enabled setting when no decision API is configured", async () => {
    await writeFile(path, JSON.stringify({ version: 1, enabled: true }), "utf8");
    const store = new BrowserUltrafastSettingsStore(path, cipher);

    await Effect.runPromise(store.load());

    expect(store.getPublic()).toMatchObject({ enabled: false, decisionConfigured: false });
    expect(getUltrafastRuntimeConfig()).toEqual({ enabled: false, textSource: "agent" });
  });

  it("migrates a legacy stored file with text fields to the openai-compatible text source", async () => {
    await writeFile(
      path,
      JSON.stringify({
        version: 1,
        enabled: false,
        provider: "typesafe-jev",
        typesafeModel: "jev-latest",
        typesafeApiKey: cipher.encrypt("ts_secret_123").toString("base64"),
        textBaseUrl: "http://127.0.0.1:11434/v1",
        textModel: "qwen2.5:7b-instruct",
        textApiKey: cipher.encrypt(sampleTextKey).toString("base64"),
      }),
      "utf8",
    );
    const store = new BrowserUltrafastSettingsStore(path, cipher);

    await Effect.runPromise(store.load());

    expect(store.getPublic()).toMatchObject({
      textSource: "openai-compatible",
      textBaseUrl: "http://127.0.0.1:11434/v1",
      textModel: "qwen2.5:7b-instruct",
      hasTextApiKey: true,
    });
    expect(getUltrafastRuntimeConfig()).toMatchObject({
      textSource: "openai-compatible",
      textBaseUrl: "http://127.0.0.1:11434/v1",
      textModel: "qwen2.5:7b-instruct",
      textApiKey: sampleTextKey,
    });
  });

  it("saves, restores and clears OpenBot provider text helper settings", async () => {
    const store = new BrowserUltrafastSettingsStore(path, cipher);
    await Effect.runPromise(store.load());

    const saved = await Effect.runPromise(
      store.update({
        typesafeApiKey: "ts_secret_123",
        textSource: "openbot-provider",
        textProvider: "codex",
        textProviderModel: "gpt-5-mini",
        textProviderAccountId: "account-1",
        textProviderReasoningEffort: "low",
        textBaseUrl: "https://ignored.example.test/v1",
        textModel: "ignored-model",
      }),
    );

    expect(saved).toMatchObject({
      textSource: "openbot-provider",
      textProvider: "codex",
      textProviderModel: "gpt-5-mini",
      textProviderAccountId: "account-1",
      textProviderReasoningEffort: "low",
    });
    expect(JSON.parse(await readFile(path, "utf8"))).toMatchObject({
      textSource: "openbot-provider",
      textProvider: "codex",
      textProviderModel: "gpt-5-mini",
      textProviderAccountId: "account-1",
      textProviderReasoningEffort: "low",
    });
    expect(getUltrafastRuntimeConfig()).toMatchObject({
      textSource: "openbot-provider",
      textProvider: "codex",
      textProviderModel: "gpt-5-mini",
      textProviderAccountId: "account-1",
      textProviderReasoningEffort: "low",
    });

    const restored = new BrowserUltrafastSettingsStore(path, cipher);
    await Effect.runPromise(restored.load());
    expect(restored.getPublic()).toMatchObject({
      textSource: "openbot-provider",
      textProvider: "codex",
      textProviderModel: "gpt-5-mini",
      textProviderAccountId: "account-1",
      textProviderReasoningEffort: "low",
    });

    const cleared = await Effect.runPromise(
      restored.update({
        textSource: "agent",
        textProvider: null,
        textProviderModel: "",
        textProviderAccountId: null,
        textProviderReasoningEffort: null,
      }),
    );
    expect(cleared).toMatchObject({
      textSource: "agent",
      textProvider: null,
      textProviderModel: "",
      textProviderAccountId: null,
      textProviderReasoningEffort: null,
    });
    expect(getUltrafastRuntimeConfig()).not.toHaveProperty("textProvider");
    expect(getUltrafastRuntimeConfig()).not.toHaveProperty("textProviderReasoningEffort");
  });

  it("validates text helper source, provider and account fields in settings updates", () => {
    expect(
      parseUpdateBrowserUltrafastSettingsInput({
        textSource: "openbot-provider",
        textProvider: "codex",
        textProviderModel: "gpt-5-mini",
        textProviderAccountId: "account-1",
      }),
    ).toMatchObject({
      textSource: "openbot-provider",
      textProvider: "codex",
      textProviderModel: "gpt-5-mini",
      textProviderAccountId: "account-1",
    });
    expect(parseUpdateBrowserUltrafastSettingsInput({ textProvider: null, textProviderAccountId: null })).toMatchObject(
      {
        textProvider: null,
        textProviderAccountId: null,
      },
    );
    expect(() => parseUpdateBrowserUltrafastSettingsInput({ textSource: "invalid" })).toThrow(
      "Invalid browser ultrafast settings update.",
    );
    expect(() => parseUpdateBrowserUltrafastSettingsInput({ textProvider: "not-a-provider" })).toThrow(
      "Invalid browser ultrafast settings update.",
    );
    expect(() => parseUpdateBrowserUltrafastSettingsInput({ textProviderAccountId: "x".repeat(129) })).toThrow(
      "Invalid browser ultrafast settings update.",
    );
    expect(parseUpdateBrowserUltrafastSettingsInput({ textProviderReasoningEffort: "none" })).toMatchObject({
      textProviderReasoningEffort: "none",
    });
    expect(() => parseUpdateBrowserUltrafastSettingsInput({ textProviderReasoningEffort: "turbo" })).toThrow(
      "Invalid browser ultrafast settings update.",
    );
  });
});
