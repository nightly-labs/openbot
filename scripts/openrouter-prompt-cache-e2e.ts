import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { runCauseEffect } from "../src/backend/effect-boundary";
import type { CustomProviderConfig } from "../src/backend/opencode-config";
import { createPiCustomEndpointExtension } from "../src/backend/pi-custom-endpoints";
import { createPiKeyExtension, writePiServiceTier } from "../src/backend/pi-key-providers";

const OUT = resolve(import.meta.dirname, "../.openbot-build/openrouter-prompt-cache-e2e");

const CHILD_RUNNER = `const [extensionPath, casesJson] = process.argv.slice(2);
const cases = JSON.parse(casesJson);
const registered = [];
const handlers = {};
const pi = {
  registerProvider: (id, config) =>
    registered.push({
      id,
      baseUrl: config.baseUrl ?? null,
      api: config.api ?? null,
      models: Array.isArray(config.models)
        ? config.models.map((model) => ({ id: model.id, compat: model.compat ?? null }))
        : [],
    }),
  on: (event, handler) => {
    handlers[event] ??= [];
    handlers[event].push(handler);
  },
};
const extension = await import(extensionPath);
extension.default(pi);
const hookResults = {};
for (const entry of cases) {
  const previousRetention = process.env.PI_CACHE_RETENTION;
  if (entry.cacheRetention === undefined) delete process.env.PI_CACHE_RETENTION;
  else process.env.PI_CACHE_RETENTION = entry.cacheRetention;
  const ctx = entry.omitCtx
    ? undefined
    : {
        model: entry.provider
          ? {
              provider: entry.provider,
              id: entry.modelId ?? entry.payload.model,
              ...(entry.cost ? { cost: entry.cost } : {}),
            }
          : undefined,
        sessionManager: entry.throwSessionId
          ? {
              getSessionId: () => {
                throw new Error("session unavailable");
              },
            }
          : { getSessionId: () => entry.sessionId },
      };
  let result = null;
  for (const handler of handlers.before_provider_request ?? []) {
    const next = handler({ payload: entry.payload }, ctx);
    if (next !== undefined) result = next;
  }
  hookResults[entry.name] = result;
  if (previousRetention === undefined) delete process.env.PI_CACHE_RETENTION;
  else process.env.PI_CACHE_RETENTION = previousRetention;
}
process.stdout.write(
  JSON.stringify({
    registered,
    hasBeforeProviderRequest: Boolean(handlers.before_provider_request?.length),
    hookResults,
  }),
);
`;

interface CacheControl {
  readonly type: "ephemeral";
  readonly ttl?: "1h";
}

interface TextPart {
  readonly type: "text";
  readonly text: string;
  readonly cache_control?: CacheControl;
}

interface ImagePart {
  readonly type: "image_url";
  readonly image_url: { readonly url: string };
}

type MessagePart = TextPart | ImagePart;

interface ChatMessage {
  readonly role: "system" | "developer" | "user" | "assistant" | "tool";
  readonly content: string | readonly MessagePart[];
  readonly cache_control?: CacheControl;
}

interface RequestPayload {
  readonly model: string;
  readonly prompt?: string;
  readonly max_tokens?: number;
  readonly service_tier?: string;
  readonly prompt_cache_key?: string;
  readonly cache_control?: CacheControl;
  readonly system?: readonly TextPart[];
  readonly tools?: readonly { readonly type: "function"; readonly cache_control?: CacheControl }[];
  readonly messages?: readonly ChatMessage[];
}

interface ModelCostFixture {
  readonly input: number;
  readonly output: number;
  readonly cacheRead: number;
  readonly cacheWrite: number;
  readonly tiers?: readonly { readonly inputTokensAbove: number; readonly cacheWrite: number }[];
}

interface HookCase {
  readonly name: string;
  readonly provider?: string;
  readonly modelId?: string;
  readonly cost?: ModelCostFixture;
  readonly sessionId?: string;
  readonly cacheRetention?: "short" | "long" | "none";
  readonly omitCtx?: true;
  readonly throwSessionId?: true;
  readonly payload: RequestPayload;
}

interface RegisteredCompat {
  readonly cacheControlFormat?: string;
  readonly promptCacheKeyMode?: string;
  readonly supportsStore?: boolean;
  readonly supportsDeveloperRole?: boolean;
  readonly supportsLongCacheRetention?: boolean;
}

interface RegisteredModel {
  readonly id: string;
  readonly compat: RegisteredCompat | null;
}

interface RegisteredProvider {
  readonly id: string;
  readonly baseUrl: string | null;
  readonly api: string | null;
  readonly models: readonly RegisteredModel[];
}

interface ChildRun {
  readonly registered: readonly RegisteredProvider[];
  readonly hasBeforeProviderRequest: boolean;
  readonly hookResults: Readonly<Record<string, RequestPayload | null>>;
}

interface Report {
  passed: boolean;
  custom?: ChildRun;
  nonOpenRouterOnlyHook?: boolean;
  builtIn?: ChildRun;
  error?: string;
}

function runChild(runner: string, extensionPath: string, cases: readonly HookCase[]): Promise<ChildRun> {
  return new Promise((done, fail) => {
    const child = spawn(process.execPath, [runner, extensionPath, JSON.stringify(cases)], {
      stdio: ["ignore", "pipe", "pipe"],
    });
    let output = "";
    let errors = "";
    child.stdout.on("data", (chunk: Buffer) => {
      output += chunk.toString();
    });
    child.stderr.on("data", (chunk: Buffer) => {
      errors += chunk.toString();
    });
    child.on("error", fail);
    child.on("close", (code) =>
      code === 0 ? done(JSON.parse(output)) : fail(new Error(`The child exited with ${code}: ${errors}`)),
    );
  });
}

const CUSTOM_ENDPOINTS: readonly CustomProviderConfig[] = [
  {
    id: "custom-openrouter",
    name: "Custom OpenRouter",
    baseUrl: "https://openrouter.ai/api/v1",
    apiKey: "sk-or-test-key",
    headers: [],
    harness: "pi",
    models: [
      { id: "anthropic/claude-sonnet-4.6", name: "Claude Sonnet 4.6" },
      { id: "~anthropic/claude-sonnet-latest", name: "Claude Sonnet Latest" },
      { id: "anthropic/claude-opus-4.6:nitro", name: "Claude Opus 4.6 Nitro" },
      { id: "anthropic/claude-opus-4.6:batch", name: "Claude Opus 4.6 Batch" },
      { id: "openai/gpt-5.4", name: "GPT-5.4" },
      { id: "~openai/gpt-5-latest", name: "GPT-5 Latest" },
      { id: "qwen/qwen4-max", name: "Qwen4 Max" },
      { id: "google/gemini-4-neon", name: "Gemini 4 Neon" },
    ],
  },
  {
    id: "us-openrouter",
    name: "US OpenRouter",
    baseUrl: "https://us.openrouter.ai/api/v1",
    apiKey: "sk-or-test-key",
    headers: [],
    harness: "pi",
    models: [
      { id: "anthropic/claude-sonnet-4.6", name: "Claude Sonnet 4.6" },
      { id: "openai/gpt-5.4", name: "GPT-5.4" },
    ],
  },
  {
    id: "upper-openrouter",
    name: "Uppercase OpenRouter",
    baseUrl: "https://OpenRouter.ai/api/v1/",
    apiKey: "sk-or-test-key",
    headers: [],
    harness: "pi",
    models: [{ id: "anthropic/claude-sonnet-4.6", name: "Claude Sonnet 4.6" }],
  },
  {
    id: "local-proxy",
    name: "Local Proxy",
    baseUrl: "http://127.0.0.1:9/v1",
    apiKey: "local-test-key",
    headers: [],
    harness: "pi",
    models: [{ id: "anthropic/claude-sonnet-4.6", name: "Claude Sonnet 4.6" }],
  },
  {
    id: "spoofed-host",
    name: "Spoofed Host",
    baseUrl: "https://openrouter.ai.example.com/v1",
    apiKey: "spoofed-test-key",
    headers: [],
    harness: "pi",
    models: [{ id: "anthropic/claude-sonnet-4.6", name: "Claude Sonnet 4.6" }],
  },
  {
    id: "prefix-host",
    name: "Prefix Host",
    baseUrl: "https://not-openrouter.ai/api/v1",
    apiKey: "prefix-test-key",
    headers: [],
    harness: "pi",
    models: [{ id: "anthropic/claude-sonnet-4.6", name: "Claude Sonnet 4.6" }],
  },
];

const NON_OPENROUTER_COMPAT: RegisteredCompat = {
  supportsStore: false,
  supportsDeveloperRole: false,
  supportsLongCacheRetention: false,
};

const EXPLICIT_WRITE_COST: ModelCostFixture = { input: 1.425, output: 4.275, cacheRead: 0.07125, cacheWrite: 1.78125 };
const IMPLICIT_ONLY_COST: ModelCostFixture = { input: 0.26, output: 1.56, cacheRead: 0.026, cacheWrite: 0 };
const TIERED_WRITE_COST: ModelCostFixture = {
  input: 0.5,
  output: 1.5,
  cacheRead: 0.05,
  cacheWrite: 0,
  tiers: [{ inputTokensAbove: 256_000, cacheWrite: 0.625 }],
};

const BASE_MESSAGES: readonly ChatMessage[] = [
  { role: "system", content: "System instructions." },
  { role: "user", content: "First question." },
  { role: "assistant", content: "First answer." },
  { role: "tool", content: "Tool output." },
  { role: "user", content: "Follow-up question." },
];

const LONG_UNICODE_SESSION = "𐐀".repeat(70);
const CLAMPED_UNICODE_SESSION = "𐐀".repeat(64);

const CUSTOM_HOOK_CASES: readonly HookCase[] = [
  {
    name: "customExplicitWriteLongRetentionKeeps5m",
    provider: "us-openrouter",
    cost: EXPLICIT_WRITE_COST,
    sessionId: "sess-1",
    cacheRetention: "long",
    payload: { model: "qwen/qwen4-max:nitro", messages: BASE_MESSAGES },
  },
  {
    name: "customOpenAiPromptCacheKey",
    provider: "custom-openrouter",
    cost: EXPLICIT_WRITE_COST,
    sessionId: LONG_UNICODE_SESSION,
    payload: { model: "openai/gpt-5.6-sol", messages: BASE_MESSAGES },
  },
  {
    name: "customLocalUntouched",
    provider: "local-proxy",
    cost: EXPLICIT_WRITE_COST,
    sessionId: "sess-local",
    payload: { model: "qwen/qwen4-max", messages: BASE_MESSAGES },
  },
  {
    name: "customAnthropicExistingMarkerUntouched",
    provider: "custom-openrouter",
    cost: EXPLICIT_WRITE_COST,
    sessionId: "sess-2",
    payload: {
      model: "anthropic/claude-sonnet-4.6",
      messages: [
        { role: "system", content: [{ type: "text", text: "System.", cache_control: { type: "ephemeral" } }] },
        { role: "user", content: "Hi." },
      ],
    },
  },
];

const BUILTIN_HOOK_CASES: readonly HookCase[] = [
  {
    name: "qwen4MaxMarksSystemAndLastUser",
    provider: "openrouter",
    cost: EXPLICIT_WRITE_COST,
    sessionId: "sess-qwen",
    cacheRetention: "long",
    payload: { model: "qwen/qwen4-max", max_tokens: 200_000, messages: BASE_MESSAGES },
  },
  {
    name: "futureExplicitModelUsesLiveMetadata",
    provider: "openrouter",
    cost: TIERED_WRITE_COST,
    sessionId: "sess-future",
    payload: { model: "future-vendor/model-x:floor", messages: BASE_MESSAGES },
  },
  {
    name: "explicitWriteImageOnlyTailFallsBackToPriorUser",
    provider: "openrouter",
    cost: EXPLICIT_WRITE_COST,
    sessionId: "sess-img",
    payload: {
      model: "qwen/qwen3.8-flash",
      messages: [
        { role: "developer", content: "Dev instructions." },
        { role: "user", content: [{ type: "text", text: "Earlier prompt." }] },
        { role: "user", content: [{ type: "image_url", image_url: { url: "https://example.com/a.png" } }] },
      ],
    },
  },
  {
    name: "implicitCachingModelUntouched",
    provider: "openrouter",
    cost: IMPLICIT_ONLY_COST,
    sessionId: "sess-implicit",
    payload: { model: "qwen/qwen3.5-plus-02-15", messages: BASE_MESSAGES },
  },
  {
    name: "googleExplicitWriteSkippedForImplicitCaching",
    provider: "openrouter",
    cost: EXPLICIT_WRITE_COST,
    sessionId: "sess-gemini",
    payload: { model: "google/gemini-4-neon", messages: BASE_MESSAGES },
  },
  {
    name: "googleAliasSkippedForImplicitCaching",
    provider: "openrouter",
    cost: EXPLICIT_WRITE_COST,
    sessionId: "sess-gemini-alias",
    payload: { model: "~google/gemini-flash-latest", messages: BASE_MESSAGES },
  },
  {
    name: "mismatchedActiveModelSkipped",
    provider: "openrouter",
    modelId: "qwen/qwen4-max",
    cost: EXPLICIT_WRITE_COST,
    sessionId: "sess-mismatch",
    payload: { model: "deepseek/deepseek-v3.2", messages: BASE_MESSAGES },
  },
  {
    name: "batchUntouched",
    provider: "openrouter",
    cost: EXPLICIT_WRITE_COST,
    sessionId: "sess-batch",
    payload: { model: "qwen/qwen4-max:batch", messages: BASE_MESSAGES },
  },
  {
    name: "openAiWithWriteCostSetsKeyOnly",
    provider: "openrouter",
    cost: EXPLICIT_WRITE_COST,
    sessionId: LONG_UNICODE_SESSION,
    payload: { model: "openai/gpt-5.6-sol", messages: BASE_MESSAGES },
  },
  {
    name: "openAiPreservesExistingKey",
    provider: "openrouter",
    cost: IMPLICIT_ONLY_COST,
    sessionId: "sess-new",
    payload: { model: "openai/gpt-5.4", prompt_cache_key: "existing-key", messages: BASE_MESSAGES },
  },
  {
    name: "openAiImageGenerationUntouched",
    provider: "openrouter",
    cost: IMPLICIT_ONLY_COST,
    sessionId: "sess-image",
    payload: { model: "openai/gpt-image-1", prompt: "Draw a lighthouse." },
  },
  {
    name: "anthropicAliasFallback5m",
    provider: "openrouter",
    cost: EXPLICIT_WRITE_COST,
    sessionId: "sess-ant-5m",
    payload: { model: "~anthropic/claude-sonnet-latest", messages: BASE_MESSAGES },
  },
  {
    name: "anthropicAliasFallback1h",
    provider: "openrouter",
    cost: EXPLICIT_WRITE_COST,
    sessionId: "sess-ant-1h",
    cacheRetention: "long",
    payload: { model: "~anthropic/claude-sonnet-latest", messages: BASE_MESSAGES },
  },
  {
    name: "anthropicExistingSystemBlockUntouched",
    provider: "openrouter",
    cost: EXPLICIT_WRITE_COST,
    sessionId: "sess-ant-sys",
    payload: {
      model: "anthropic/claude-sonnet-4.6",
      system: [{ type: "text", text: "System.", cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: "Hi." }],
    },
  },
  {
    name: "anthropicExistingToolBlockUntouched",
    provider: "openrouter",
    cost: EXPLICIT_WRITE_COST,
    sessionId: "sess-ant-tool",
    payload: {
      model: "anthropic/claude-sonnet-4.6",
      tools: [{ type: "function", cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: "Hi." }],
    },
  },
  {
    name: "cacheRetentionNoneDisablesPatch",
    provider: "openrouter",
    cost: EXPLICIT_WRITE_COST,
    sessionId: "sess-none",
    cacheRetention: "none",
    payload: { model: "qwen/qwen4-max", messages: BASE_MESSAGES },
  },
  {
    name: "foreignProviderIgnored",
    provider: "local-proxy",
    cost: EXPLICIT_WRITE_COST,
    sessionId: "sess-foreign",
    payload: { model: "qwen/qwen4-max", max_tokens: 200_000, messages: BASE_MESSAGES },
  },
  {
    name: "throwingSessionIdDoesNotFailHook",
    provider: "openrouter",
    cost: IMPLICIT_ONLY_COST,
    throwSessionId: true,
    payload: { model: "openai/gpt-5.4", max_tokens: 200_000, messages: BASE_MESSAGES },
  },
  {
    name: "omittedCtxStillCapsAndMarksAnthropic",
    omitCtx: true,
    payload: { model: "~anthropic/claude-sonnet-latest", max_tokens: 200_000, messages: BASE_MESSAGES },
  },
];

const report: Report = { passed: false };
const root = await mkdtemp(join(tmpdir(), "openbot-openrouter-cache-e2e-"));

try {
  const stateDirectory = join(root, "state");
  const runner = join(root, "child-runner.mjs");
  await writeFile(runner, CHILD_RUNNER);

  const customExtension = await runCauseEffect(createPiCustomEndpointExtension(CUSTOM_ENDPOINTS, stateDirectory));
  assert.ok(customExtension, "Custom endpoints with models must create a Pi extension.");
  try {
    const custom = await runChild(runner, customExtension.path, CUSTOM_HOOK_CASES);
    report.custom = custom;
    assert.equal(custom.hasBeforeProviderRequest, true);

    const byId = new Map(custom.registered.map((provider) => [provider.id, provider]));
    assert.deepEqual(byId.get("custom-openrouter")?.models, [
      { id: "anthropic/claude-sonnet-4.6", compat: { cacheControlFormat: "anthropic" } },
      { id: "~anthropic/claude-sonnet-latest", compat: { cacheControlFormat: "anthropic" } },
      { id: "anthropic/claude-opus-4.6:nitro", compat: { cacheControlFormat: "anthropic" } },
      { id: "anthropic/claude-opus-4.6:batch", compat: null },
      { id: "openai/gpt-5.4", compat: { promptCacheKeyMode: "enabled" } },
      { id: "~openai/gpt-5-latest", compat: { promptCacheKeyMode: "enabled" } },
      { id: "qwen/qwen4-max", compat: null },
      { id: "google/gemini-4-neon", compat: null },
    ]);
    assert.deepEqual(byId.get("us-openrouter")?.models, [
      { id: "anthropic/claude-sonnet-4.6", compat: { cacheControlFormat: "anthropic" } },
      { id: "openai/gpt-5.4", compat: { promptCacheKeyMode: "enabled" } },
    ]);
    assert.deepEqual(byId.get("upper-openrouter")?.models, [
      { id: "anthropic/claude-sonnet-4.6", compat: { cacheControlFormat: "anthropic" } },
    ]);
    assert.deepEqual(byId.get("local-proxy")?.models, [
      { id: "anthropic/claude-sonnet-4.6", compat: NON_OPENROUTER_COMPAT },
    ]);
    assert.deepEqual(byId.get("spoofed-host")?.models, [
      { id: "anthropic/claude-sonnet-4.6", compat: NON_OPENROUTER_COMPAT },
    ]);
    assert.deepEqual(byId.get("prefix-host")?.models, [
      { id: "anthropic/claude-sonnet-4.6", compat: NON_OPENROUTER_COMPAT },
    ]);

    const qwenCustom = custom.hookResults.customExplicitWriteLongRetentionKeeps5m;
    assert.deepEqual(qwenCustom?.messages?.[0], {
      role: "system",
      content: [{ type: "text", text: "System instructions.", cache_control: { type: "ephemeral" } }],
    });
    assert.equal(qwenCustom?.messages?.[2]?.content, "First answer.");
    assert.equal(qwenCustom?.messages?.[3]?.content, "Tool output.");
    assert.deepEqual(qwenCustom?.messages?.[4], {
      role: "user",
      content: [{ type: "text", text: "Follow-up question.", cache_control: { type: "ephemeral" } }],
    });
    assert.equal(custom.hookResults.customOpenAiPromptCacheKey?.prompt_cache_key, CLAMPED_UNICODE_SESSION);
    assert.equal(custom.hookResults.customOpenAiPromptCacheKey?.cache_control, undefined);
    assert.deepEqual(custom.hookResults.customOpenAiPromptCacheKey?.messages, BASE_MESSAGES);
    assert.equal(custom.hookResults.customLocalUntouched, null);
    assert.equal(custom.hookResults.customAnthropicExistingMarkerUntouched, null);
  } finally {
    await customExtension.close().pipe(runCauseEffect);
  }

  const nonOpenRouterExtension = await runCauseEffect(
    createPiCustomEndpointExtension(
      CUSTOM_ENDPOINTS.filter((endpoint) => endpoint.id === "local-proxy"),
      stateDirectory,
    ),
  );
  assert.ok(nonOpenRouterExtension);
  try {
    const localOnly = await runChild(runner, nonOpenRouterExtension.path, []);
    report.nonOpenRouterOnlyHook = localOnly.hasBeforeProviderRequest;
    assert.equal(localOnly.hasBeforeProviderRequest, false);
  } finally {
    await nonOpenRouterExtension.close().pipe(runCauseEffect);
  }

  const keyExtension = await runCauseEffect(createPiKeyExtension("openrouter", "sk-or-test-key", stateDirectory));
  try {
    await runCauseEffect(writePiServiceTier(keyExtension.path, "fast"));
    const builtIn = await runChild(runner, keyExtension.path, BUILTIN_HOOK_CASES);
    report.builtIn = builtIn;

    const qwenBuiltIn = builtIn.hookResults.qwen4MaxMarksSystemAndLastUser;
    assert.equal(qwenBuiltIn?.max_tokens, 128_000);
    assert.equal(qwenBuiltIn?.service_tier, "fast");
    assert.deepEqual(qwenBuiltIn?.messages?.[0], {
      role: "system",
      content: [{ type: "text", text: "System instructions.", cache_control: { type: "ephemeral" } }],
    });
    assert.deepEqual(qwenBuiltIn?.messages?.[4], {
      role: "user",
      content: [{ type: "text", text: "Follow-up question.", cache_control: { type: "ephemeral" } }],
    });

    assert.deepEqual(builtIn.hookResults.futureExplicitModelUsesLiveMetadata?.messages?.[4], {
      role: "user",
      content: [{ type: "text", text: "Follow-up question.", cache_control: { type: "ephemeral" } }],
    });
    assert.deepEqual(builtIn.hookResults.explicitWriteImageOnlyTailFallsBackToPriorUser?.messages?.[1], {
      role: "user",
      content: [{ type: "text", text: "Earlier prompt.", cache_control: { type: "ephemeral" } }],
    });
    assert.deepEqual(builtIn.hookResults.implicitCachingModelUntouched?.messages, BASE_MESSAGES);
    assert.equal(builtIn.hookResults.implicitCachingModelUntouched?.cache_control, undefined);
    assert.deepEqual(builtIn.hookResults.googleExplicitWriteSkippedForImplicitCaching?.messages, BASE_MESSAGES);
    assert.equal(builtIn.hookResults.googleExplicitWriteSkippedForImplicitCaching?.cache_control, undefined);
    assert.deepEqual(builtIn.hookResults.googleAliasSkippedForImplicitCaching?.messages, BASE_MESSAGES);
    assert.deepEqual(builtIn.hookResults.mismatchedActiveModelSkipped?.messages, BASE_MESSAGES);
    assert.equal(builtIn.hookResults.batchUntouched?.cache_control, undefined);
    assert.equal(builtIn.hookResults.openAiWithWriteCostSetsKeyOnly?.prompt_cache_key, CLAMPED_UNICODE_SESSION);
    assert.equal(builtIn.hookResults.openAiWithWriteCostSetsKeyOnly?.cache_control, undefined);
    assert.deepEqual(builtIn.hookResults.openAiWithWriteCostSetsKeyOnly?.messages, BASE_MESSAGES);
    assert.equal(builtIn.hookResults.openAiPreservesExistingKey?.prompt_cache_key, "existing-key");
    assert.equal(builtIn.hookResults.openAiImageGenerationUntouched?.prompt_cache_key, undefined);
    assert.deepEqual(builtIn.hookResults.anthropicAliasFallback5m?.cache_control, { type: "ephemeral" });
    assert.deepEqual(builtIn.hookResults.anthropicAliasFallback1h?.cache_control, { type: "ephemeral", ttl: "1h" });
    assert.equal(builtIn.hookResults.anthropicExistingSystemBlockUntouched?.cache_control, undefined);
    assert.equal(builtIn.hookResults.anthropicExistingToolBlockUntouched?.cache_control, undefined);
    assert.equal(builtIn.hookResults.cacheRetentionNoneDisablesPatch?.cache_control, undefined);
    assert.deepEqual(builtIn.hookResults.cacheRetentionNoneDisablesPatch?.messages, BASE_MESSAGES);
    assert.equal(builtIn.hookResults.foreignProviderIgnored, null);
    assert.equal(builtIn.hookResults.throwingSessionIdDoesNotFailHook?.max_tokens, 128_000);
    assert.equal(builtIn.hookResults.throwingSessionIdDoesNotFailHook?.prompt_cache_key, undefined);
    assert.equal(builtIn.hookResults.omittedCtxStillCapsAndMarksAnthropic?.max_tokens, 128_000);
    assert.deepEqual(builtIn.hookResults.omittedCtxStillCapsAndMarksAnthropic?.cache_control, { type: "ephemeral" });
  } finally {
    await keyExtension.close().pipe(runCauseEffect);
  }

  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await rm(root, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify({ passed: report.passed, error: report.error ?? null }, null, 2)}\n`);
}
