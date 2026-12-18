import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { CustomProviderReasoningEffort } from "@openbot/contracts/ipc";
import { Effect, Semaphore } from "effect";
import {
  type CustomProviderConfig,
  customModelOutputLimit,
  customProviderSecretValues,
  isMistralApi,
} from "./opencode-config";
import {
  isOpenRouterHost,
  OPENROUTER_ANTHROPIC_MODEL,
  OPENROUTER_OPENAI_MODEL,
  OPENROUTER_PROMPT_CACHE_EXTENSION_HELPERS,
  openRouterBaseModel,
} from "./openrouter-prompt-cache";
import type { PiMcpExtension } from "./pi-mcp";
import { providerCall } from "./provider-client-effects";

const FOLDER_PREFIX = "openbot-pi-endpoints-";
const EXTENSION_FILE = "custom-endpoints.mjs";
const PAYLOAD_FILE = "endpoints.json";
const CHILD_EXTENSION_ID = "openbot-custom-endpoints";

const DEFAULT_CONTEXT_WINDOW = 128_000;

interface EndpointPayload {
  readonly id: string;
  readonly name: string;
  readonly api: "openai-completions" | "mistral-conversations" | "google-generative-ai";
  readonly baseUrl: string;
  readonly apiKey: string | null;
  readonly authHeader: boolean;
  readonly headers: Readonly<Record<string, string>>;
  readonly models: readonly PiModelPayload[];
  readonly compat?: PiCompat;
  readonly openRouter?: true;
}

interface PiCompat {
  readonly supportsStore: false;
  readonly supportsDeveloperRole: false;
  readonly supportsLongCacheRetention: false;
}

interface PiModelCompat {
  readonly cacheControlFormat?: "anthropic";
  readonly promptCacheKeyMode?: "enabled";
}

function keepsPiCompat(baseUrl: string): boolean {
  const host = URL.parse(baseUrl)?.hostname ?? "";
  return (
    host === "api.openai.com" ||
    host.endsWith(".openai.azure.com") ||
    host.endsWith(".cognitiveservices.azure.com") ||
    host.endsWith(".services.ai.azure.com") ||
    isOpenRouterHost(baseUrl)
  );
}

function piModelCompat(baseUrl: string, modelId: string): PiModelCompat | undefined {
  if (!isOpenRouterHost(baseUrl)) return undefined;
  const baseModel = openRouterBaseModel(modelId);
  if (!baseModel) return undefined;
  if (OPENROUTER_ANTHROPIC_MODEL.test(baseModel)) return { cacheControlFormat: "anthropic" };
  if (OPENROUTER_OPENAI_MODEL.test(baseModel)) return { promptCacheKeyMode: "enabled" };
  return undefined;
}

const GEMINI_API_HOST = "generativelanguage.googleapis.com";
const GEMINI_OPENAI_SUFFIX = /\/openai\/*$/u;

function geminiNativeBaseUrl(baseUrl: string): string | null {
  const url = URL.parse(baseUrl);
  if (url?.protocol !== "https:" || url.hostname !== GEMINI_API_HOST || url.search || url.hash) return null;
  if (!GEMINI_OPENAI_SUFFIX.test(url.pathname)) return null;
  return `${url.origin}${url.pathname.replace(GEMINI_OPENAI_SUFFIX, "")}`;
}

function piEndpoint(endpoint: CustomProviderConfig): Pick<EndpointPayload, "api" | "baseUrl" | "compat"> {
  const { baseUrl } = endpoint;
  if (isMistralApi(baseUrl)) return { api: "mistral-conversations", baseUrl: baseUrl.replace(/\/v1\/*$/u, "") };
  const geminiBaseUrl = endpoint.apiKey ? geminiNativeBaseUrl(baseUrl) : null;
  if (geminiBaseUrl) return { api: "google-generative-ai", baseUrl: geminiBaseUrl };
  return {
    api: "openai-completions",
    baseUrl,
    ...(keepsPiCompat(baseUrl)
      ? {}
      : { compat: { supportsStore: false, supportsDeveloperRole: false, supportsLongCacheRetention: false } }),
  };
}

interface PiModelPayload {
  readonly id: string;
  readonly name: string;
  readonly contextWindow: number;
  readonly maxTokens: number;
  readonly thinkingLevelMap?: PiThinkingLevelMap;
  readonly input: readonly ("text" | "image")[];
  readonly compat?: PiModelCompat;
}

type PiThinkingLevelMap = Readonly<
  Record<"off" | "minimal" | "low" | "medium" | "high" | "xhigh" | "max", CustomProviderReasoningEffort | null>
>;

function thinkingLevelMap(
  efforts: readonly CustomProviderReasoningEffort[],
  api: EndpointPayload["api"],
): PiThinkingLevelMap {
  const accepted = (effort: CustomProviderReasoningEffort) => (efforts.includes(effort) ? effort : null);
  const acceptedAboveHigh = (effort: CustomProviderReasoningEffort) =>
    api === "google-generative-ai" ? null : accepted(effort);
  return {
    off: accepted("none"),
    minimal: accepted("minimal"),
    low: accepted("low"),
    medium: accepted("medium"),
    high: accepted("high"),
    xhigh: acceptedAboveHigh("xhigh"),
    max: acceptedAboveHigh("max"),
  };
}

const SOURCE = `import { readFileSync, realpathSync } from "node:fs";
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

function savedPayload(extensionPath) {
  if (!extensionPath) return undefined;
  try {
    return readFileSync(join(dirname(extensionPath), "${PAYLOAD_FILE}"), "utf8");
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

function loadInSubagents(pi, extensionPath) {
  let registered;
  pi.on("session_start", (_event, ctx) => {
    try {
      const sessionId = ctx.sessionManager.getSessionId();
      const registry = childRegistry();
      if (!extensionPath || !sessionId || !registry || registry.bySession.has(sessionId)) return;
      const snapshot = Object.freeze([Object.freeze({ id: "${CHILD_EXTENSION_ID}", path: extensionPath })]);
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

${OPENROUTER_PROMPT_CACHE_EXTENSION_HELPERS}
export default function (pi) {
  const extensionPath = ownPath();
  const slot = Symbol.for("openbot.pi.customEndpoints");
  globalThis[slot] ??= savedPayload(extensionPath);
  const payload = globalThis[slot];
  if (!payload) return;
  loadInSubagents(pi, extensionPath);
  const literal = (value) => value.replaceAll("$", "$$$$").replace(/^!/, "$$!");
  const openRouterEndpoints = new Set();
  for (const endpoint of JSON.parse(payload)) {
    if (endpoint.openRouter) openRouterEndpoints.add(endpoint.id);
    pi.registerProvider(endpoint.id, {
      name: endpoint.name,
      baseUrl: endpoint.baseUrl,
      api: endpoint.api,
      apiKey: endpoint.apiKey ? literal(endpoint.apiKey) : "openbot",
      ...(endpoint.authHeader ? { authHeader: true } : {}),
      headers: Object.fromEntries(Object.entries(endpoint.headers).map(([name, value]) => [name, literal(value)])),
      models: endpoint.models.map((model) => ({
        type: "chat",
        id: model.id,
        name: model.name,
        reasoning: model.thinkingLevelMap !== undefined,
        ...(model.thinkingLevelMap ? { thinkingLevelMap: model.thinkingLevelMap } : {}),
        input: model.input,
        ...(endpoint.compat || model.compat ? { compat: { ...endpoint.compat, ...model.compat } } : {}),
        cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
        contextWindow: model.contextWindow,
        maxTokens: model.maxTokens,
      })),
    });
  }
  if (openRouterEndpoints.size === 0) return;
  pi.on("before_provider_request", (event, ctx) => {
    const provider = ctx?.model?.provider;
    if (!provider || !openRouterEndpoints.has(provider)) return undefined;
    const request = event.payload;
    if (!request || typeof request !== "object") return undefined;
    const patch = openRouterPromptCachePatch(request, ctx);
    return patch ? { ...request, ...patch } : undefined;
  });
}
`;

function payload(endpoint: CustomProviderConfig): EndpointPayload {
  const piApi = piEndpoint(endpoint);
  const openRouter = piApi.api === "openai-completions" && isOpenRouterHost(piApi.baseUrl);
  return {
    id: endpoint.id,
    name: endpoint.name,
    ...piApi,
    ...(openRouter ? { openRouter: true } : {}),
    apiKey: endpoint.apiKey,
    authHeader: piApi.api === "openai-completions" && Boolean(endpoint.apiKey),
    headers: Object.fromEntries(endpoint.headers.map((header) => [header.name, header.value])),
    models: endpoint.models.map((model) => {
      const contextWindow = model.contextWindow ?? DEFAULT_CONTEXT_WINDOW;
      const compat = piApi.api === "openai-completions" ? piModelCompat(piApi.baseUrl, model.id) : undefined;
      return {
        id: model.id,
        name: model.name,
        contextWindow,
        maxTokens: customModelOutputLimit(model, contextWindow),
        ...(model.reasoningEfforts?.length
          ? { thinkingLevelMap: thinkingLevelMap(model.reasoningEfforts, piApi.api) }
          : {}),
        input: model.inputs?.includes("image") ? ["text", "image"] : ["text"],
        ...(compat ? { compat } : {}),
      };
    }),
  };
}

export function piCustomEndpointSecrets(endpoints: readonly CustomProviderConfig[]): string[] {
  return customProviderSecretValues(endpoints.filter((endpoint) => endpoint.models.length > 0));
}

const ownFolders = new Set<string>();
const folderGate = Semaphore.makeUnsafe(1);

const removeLeftoverFolders = Effect.fn("PiCustomEndpoints.removeLeftovers")(function* (root: string) {
  const names = yield* providerCall(() => readdir(root)).pipe(Effect.orElseSucceed((): string[] => []));
  for (const name of names) {
    const folder = join(root, name);
    if (!name.startsWith(FOLDER_PREFIX) || ownFolders.has(folder)) continue;
    yield* providerCall(() => rm(folder, { recursive: true, force: true })).pipe(Effect.ignore);
  }
});

const makeFolder = Effect.fn("PiCustomEndpoints.makeFolder")(function* (directory: string | undefined) {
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

export const createPiCustomEndpointExtension = Effect.fn("PiCustomEndpoints.createExtension")(function* (
  endpoints: readonly CustomProviderConfig[],
  directory?: string,
) {
  const usable = endpoints.filter((endpoint) => endpoint.models.length > 0);
  if (usable.length === 0) return null;
  const folder = yield* makeFolder(directory);
  const path = join(folder, EXTENSION_FILE);
  const json = JSON.stringify(usable.map(payload));
  yield* providerCall(async () => {
    await writeFile(path, SOURCE, { mode: 0o600 });
    await writeFile(join(folder, PAYLOAD_FILE), json, { mode: 0o600 });
  }).pipe(Effect.onError(() => removeFolder(folder).pipe(Effect.orDie)));
  return {
    path,
    environment: {},
    secrets: piCustomEndpointSecrets(usable),
    close: () => removeFolder(folder),
  } satisfies PiMcpExtension;
});
