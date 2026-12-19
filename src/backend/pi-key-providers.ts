import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import type { KeyOnlyProviderId } from "@openbot/contracts/agent-providers";
import { Effect, Semaphore } from "effect";
import { isOpenRouterServiceTier, OPENROUTER_SERVICE_TIERS } from "./openrouter-service-tiers";
import type { PiMcpExtension } from "./pi-mcp";
import { providerCall } from "./provider-client-effects";

const FOLDER_PREFIX = "openbot-pi-key-";
const KEY_FILE = "key";
const SERVICE_TIER_FILE = "service-tier";

const KEY_FILE_READER = `import { readFileSync, realpathSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const CHILD_REGISTRY = Symbol.for("pi-subagents.required-child-extensions.v1");

function ownPath() {
  try {
    return realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return undefined;
  }
}

function savedKey(extensionPath) {
  if (!extensionPath) return undefined;
  try {
    return readFileSync(join(dirname(extensionPath), "${KEY_FILE}"), "utf8");
  } catch {
    return undefined;
  }
}

function childRegistry() {
  const existing = globalThis[CHILD_REGISTRY];
  if (existing === undefined) {
    const created = { version: 1, bySession: new Map() };
    globalThis[CHILD_REGISTRY] = created;
    return created;
  }
  return existing?.version === 1 && existing.bySession instanceof Map ? existing : undefined;
}

function loadInSubagents(pi, id, extensionPath) {
  let registered;
  pi.on("session_start", (_event, ctx) => {
    try {
      const sessionId = ctx.sessionManager.getSessionId();
      const registry = childRegistry();
      if (!extensionPath || !sessionId || !registry || registry.bySession.has(sessionId)) return;
      const snapshot = Object.freeze([Object.freeze({ id, path: extensionPath })]);
      registry.bySession.set(sessionId, snapshot);
      registered = { registry, sessionId, snapshot };
    } catch {
      registered = undefined;
    }
  });
  pi.on("session_shutdown", () => {
    if (registered && registered.registry.bySession.get(registered.sessionId) === registered.snapshot)
      registered.registry.bySession.delete(registered.sessionId);
    registered = undefined;
  });
}
`;

const readKey = (provider: KeyOnlyProviderId) => `
  const extensionPath = ownPath();
  const slot = Symbol.for("openbot.pi.${provider}ApiKey");
  globalThis[slot] ??= savedKey(extensionPath);
  const key = globalThis[slot];
  if (!key) return;
  loadInSubagents(pi, "openbot-${provider}-key", extensionPath);
  const literal = key.replaceAll("$", "$$$$");
  const apiKey = literal.replace(/^!/, "$$!");`;

const KEY_EXTENSIONS = {
  inception: {
    source: `${KEY_FILE_READER}
export default function (pi) {${readKey("inception")}
  const levels = { off: "instant", minimal: null, low: "low", medium: "medium", high: "high", xhigh: null, max: null };
  const model = (id, name, contextWindow, maxTokens, cost) => ({
    id, name, reasoning: true, input: ["text"], contextWindow, maxTokens, cost, thinkingLevelMap: levels,
  });
  pi.registerProvider("inception", {
    baseUrl: "https://api.inceptionlabs.ai/v1",
    api: "openai-completions",
    apiKey,
    models: [
      model("mercury-3", "Mercury 3", 1000000, 131072, { input: 0.1, output: 0.35, cacheRead: 0.01, cacheWrite: 0 }),
      model("mercury-2.5", "Mercury 2.5", 260000, 65536, { input: 0.2, output: 0.75, cacheRead: 0.02, cacheWrite: 0 }),
      model("mercury-2", "Mercury 2", 128000, 50000, { input: 0.25, output: 0.75, cacheRead: 0.025, cacheWrite: 0 }),
    ],
  });
}
`,
  },
  deepseek: {
    source: String.raw`${KEY_FILE_READER}
export default function (pi) {${readKey("deepseek")}
  pi.registerProvider("deepseek", { apiKey, headers: { Authorization: "Bearer " + literal } });
  const nestsClass = (pattern) => {
    let inClass = false;
    for (let index = 0; index < pattern.length; index++) {
      if (pattern[index] === "\\") index++;
      else if (pattern[index] === "[") {
        if (inClass) return true;
        inClass = true;
      } else if (pattern[index] === "]") inClass = false;
    }
    return false;
  };
  const DATA = new Set(["const", "default", "enum", "examples"]);
  const NAMES = new Set(["properties", "patternProperties", "$defs", "definitions", "dependentSchemas"]);
  const portable = (value, names = false) => {
    if (Array.isArray(value)) return value.map((item) => portable(item));
    if (value === null || typeof value !== "object") return value;
    return Object.fromEntries(
      Object.entries(value).flatMap(([key, item]) => {
        if (names) return [[key, portable(item)]];
        if (key === "pattern" && typeof item === "string" && nestsClass(item)) return [];
        return [[key, DATA.has(key) ? item : portable(item, NAMES.has(key))]];
      }),
    );
  };
  pi.on("before_provider_request", (event) =>
    Array.isArray(event.payload?.tools) ? { ...event.payload, tools: portable(event.payload.tools) } : undefined,
  );
}
`,
  },
  openrouter: {
    source: `${KEY_FILE_READER}
const AFFORDABLE_RETRY = Symbol.for("openbot.pi.openrouterAffordableRetry");
const MIN_AFFORDABLE_OUTPUT = 1024;
const OUTPUT_FIELDS = ["max_tokens", "max_completion_tokens"];
const HOLD_STEPS = [32000, 8000];
const MAX_AFFORDABLE_RETRIES = 2;
const HOLD_REFUSAL = /weight_exceeds_budget|in_flight_budget|maximum cost exceeds your available credits|current in-flight requests/i;

function affordableOutput(text) {
  const match = /can only afford ([0-9]+)/i.exec(text);
  return match ? Number(match[1]) : 0;
}

function retryOutput(text, payload) {
  const affordable = affordableOutput(text);
  if (affordable >= MIN_AFFORDABLE_OUTPUT || !HOLD_REFUSAL.test(text)) return affordable;
  const requested = Math.max(...OUTPUT_FIELDS.map((name) => Number(payload?.[name]) || 0));
  return HOLD_STEPS.find((step) => step < requested) ?? 0;
}

function retryWithAffordableOutput(key) {
  if (globalThis[AFFORDABLE_RETRY]) return;
  globalThis[AFFORDABLE_RETRY] = true;
  const send = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    let response = await send(input, init);
    if (response.status !== 402 || typeof init?.body !== "string") return response;
    if (new Headers(init.headers).get("authorization") !== "Bearer " + key) return response;
    let body = init.body;
    for (let retry = 0; retry < MAX_AFFORDABLE_RETRIES && response.status === 402; retry += 1) {
      let payload;
      try {
        payload = JSON.parse(body);
      } catch {
        return response;
      }
      const affordable = retryOutput(await response.clone().text(), payload);
      if (affordable < MIN_AFFORDABLE_OUTPUT) return response;
      const lowered = withAffordableOutput(payload, affordable);
      if (!lowered) return response;
      await response.body?.cancel();
      body = JSON.stringify(lowered);
      response = await send(input, { ...init, body });
    }
    return response;
  };
}

function withAffordableOutput(payload, affordable) {
  const lowered = OUTPUT_FIELDS.filter((name) => payload?.[name] > affordable);
  if (lowered.length === 0) return undefined;
  const budget = payload.thinking?.budget_tokens ?? 0;
  const thinkingRoom = affordable - MIN_AFFORDABLE_OUTPUT;
  const lowerBudget = budget > thinkingRoom;
  if (lowerBudget && thinkingRoom < MIN_AFFORDABLE_OUTPUT) return undefined;
  return {
    ...payload,
    ...Object.fromEntries(lowered.map((name) => [name, affordable])),
    ...(lowerBudget ? { thinking: { ...payload.thinking, budget_tokens: thinkingRoom } } : {}),
  };
}

export default function (pi) {${readKey("openrouter")}
  pi.registerProvider("openrouter", { apiKey, headers: { Authorization: "Bearer " + literal, "x-api-key": literal } });
  retryWithAffordableOutput(key);
  const OUTPUT_CAP = 128000;
  const tierPath = extensionPath ? join(dirname(extensionPath), "${SERVICE_TIER_FILE}") : undefined;
  const serviceTier = () => {
    try {
      const tier = readFileSync(tierPath, "utf8");
      return ${JSON.stringify(OPENROUTER_SERVICE_TIERS)}.includes(tier) ? tier : undefined;
    } catch {
      return undefined;
    }
  };
  pi.on("before_provider_request", (event) => {
    const payload = event.payload;
    if (!payload || typeof payload !== "object") return undefined;
    const tier = serviceTier();
    const field = ["max_tokens", "max_completion_tokens"].find((name) => payload[name] > OUTPUT_CAP);
    const capped = field && (payload.thinking?.budget_tokens ?? 0) < OUTPUT_CAP ? { [field]: OUTPUT_CAP } : undefined;
    if (!capped && !tier) return undefined;
    return { ...payload, ...capped, ...(tier ? { service_tier: tier } : {}) };
  });
}
`,
  },
  martllm: {
    source: `${KEY_FILE_READER}
const BASE_URL = "https://api.martllm.com/v1";
const LIST_TIMEOUT_MS = 5000;
const FALLBACK = [
  { id: "anthropic/claude-sonnet-5.5", name: "Claude Sonnet 5.5", contextWindow: 1000000, maxTokens: 128000, images: true },
  { id: "anthropic/claude-opus-5.5", name: "Claude Opus 5.5", contextWindow: 1000000, maxTokens: 128000, images: true },
  { id: "moonshotai/kimi-k3.1-pro", name: "Kimi K3.1 Pro", contextWindow: 1048576, maxTokens: 128000, images: true },
  { id: "z-ai/glm-5.3", name: "GLM 5.3", contextWindow: 1000000, maxTokens: 128000, images: false },
  { id: "deepseek/deepseek-v4.1-flash", name: "DeepSeek V4.1 Flash", contextWindow: 1048576, maxTokens: 128000, images: true },
].map((model) => ({ ...model, effort: true, cost: {} }));

function usable(model) {
  return (
    typeof model?.id === "string" && model.available !== false && model.nsfw !== true && model.supports_tools === true &&
    model.context_length > 0 && model.max_output_tokens > 0
  );
}

async function listModels() {
  try {
    const response = await fetch(BASE_URL + "/models", { signal: AbortSignal.timeout(LIST_TIMEOUT_MS) });
    if (!response.ok) return FALLBACK;
    const models = (await response.json()).data.filter(usable).map((model) => ({
      id: model.id,
      name: model.display_name || model.id,
      contextWindow: model.context_length,
      maxTokens: Math.min(model.max_output_tokens, 128000),
      images: model.supports_vision === true,
      effort: model.supported_parameters?.includes("reasoning_effort") === true,
      cost: {
        input: model.pricing?.input_usd, output: model.pricing?.output_usd,
        cacheRead: model.pricing?.cache_read_usd, cacheWrite: model.pricing?.cache_write_usd,
      },
    }));
    return models.length > 0 ? models : FALLBACK;
  } catch {
    return FALLBACK;
  }
}

export default async function (pi) {${readKey("martllm")}
  const listSlot = Symbol.for("openbot.pi.martllmModels");
  globalThis[listSlot] ??= listModels();
  const models = await globalThis[listSlot];
  const levels = { off: null, minimal: null, low: "low", medium: "medium", high: "high", xhigh: null, max: null };
  pi.registerProvider("martllm", {
    baseUrl: BASE_URL,
    api: "openai-completions",
    apiKey,
    models: models.map(({ id, name, contextWindow, maxTokens, images, effort, cost }) => ({
      id, name, contextWindow, maxTokens, reasoning: effort, input: images ? ["text", "image"] : ["text"],
      cost: {
        input: cost.input ?? 0, output: cost.output ?? 0,
        cacheRead: cost.cacheRead ?? cost.input ?? 0, cacheWrite: cost.cacheWrite ?? cost.input ?? 0,
      },
      ...(effort ? { thinkingLevelMap: levels } : {}),
    })),
  });
}
`,
  },
} as const satisfies Record<KeyOnlyProviderId, { source: string }>;

const ownFolders = new Set<string>();
const folderGate = Semaphore.makeUnsafe(1);

const removeLeftoverFolders = Effect.fn("PiKeyProviders.removeLeftovers")(function* (root: string) {
  const names = yield* providerCall(() => readdir(root)).pipe(Effect.orElseSucceed((): string[] => []));
  for (const name of names) {
    const folder = join(root, name);
    if (!name.startsWith(FOLDER_PREFIX) || ownFolders.has(folder)) continue;
    yield* providerCall(() => rm(folder, { recursive: true, force: true })).pipe(Effect.ignore);
  }
});

const makeFolder = Effect.fn("PiKeyProviders.makeFolder")(function* (directory: string | undefined) {
  if (!directory) return yield* providerCall(() => mkdtemp(join(tmpdir(), FOLDER_PREFIX)));
  yield* providerCall(() => mkdir(directory, { recursive: true, mode: 0o700 }));
  return yield* folderGate.withPermit(
    Effect.gen(function* () {
      yield* removeLeftoverFolders(directory);
      const folder = yield* providerCall(() => mkdtemp(join(directory, FOLDER_PREFIX)));
      ownFolders.add(folder);
      return folder;
    }),
  );
});

const removeFolder = (folder: string) =>
  providerCall(() => rm(folder, { recursive: true, force: true })).pipe(
    Effect.tap(() => Effect.sync(() => ownFolders.delete(folder))),
  );

export const createPiKeyExtension = Effect.fn("PiKeyProviders.createExtension")(function* (
  provider: KeyOnlyProviderId,
  key: string,
  directory?: string,
) {
  const { source } = KEY_EXTENSIONS[provider];
  const folder = yield* makeFolder(directory);
  const path = join(folder, `${provider}.mjs`);
  yield* providerCall(async () => {
    await writeFile(path, source, { mode: 0o600 });
    await writeFile(join(folder, KEY_FILE), key, { mode: 0o600 });
  }).pipe(Effect.onError(() => removeFolder(folder).pipe(Effect.orDie)));
  return {
    path,
    environment: {},
    secrets: [key],
    close: () => removeFolder(folder),
  } satisfies PiMcpExtension;
});

export const writePiServiceTier = Effect.fn("PiKeyProviders.writeServiceTier")(function* (
  extensionPath: string,
  tier: unknown,
) {
  const path = join(dirname(extensionPath), SERVICE_TIER_FILE);
  yield* providerCall(() =>
    isOpenRouterServiceTier(tier) ? writeFile(path, tier, { mode: 0o600 }) : rm(path, { force: true }),
  );
});
