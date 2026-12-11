import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { CustomProviderReasoningEffort } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import {
  type CustomProviderConfig,
  customModelOutputLimit,
  customProviderSecretValues,
  isMistralApi,
} from "./opencode-config";
import type { PiMcpExtension } from "./pi-mcp";
import { providerCall } from "./provider-client-effects";

const VARIABLE = "OPENBOT_PI_CUSTOM_ENDPOINTS";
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
}

interface PiCompat {
  readonly supportsStore: false;
  readonly supportsDeveloperRole: false;
  readonly supportsLongCacheRetention: false;
}

function keepsPiCompat(baseUrl: string): boolean {
  const host = URL.parse(baseUrl)?.hostname ?? "";
  return (
    host === "api.openai.com" ||
    host.endsWith(".openai.azure.com") ||
    host.endsWith(".cognitiveservices.azure.com") ||
    host.endsWith(".services.ai.azure.com") ||
    host === "openrouter.ai"
  );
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

export default function (pi) {
  const extensionPath = ownPath();
  const slot = Symbol.for("openbot.pi.customEndpoints");
  globalThis[slot] ??= process.env.${VARIABLE} ?? savedPayload(extensionPath);
  delete process.env.${VARIABLE};
  const payload = globalThis[slot];
  if (!payload) return;
  loadInSubagents(pi, extensionPath);
  const literal = (value) => value.replaceAll("$", "$$$$").replace(/^!/, "$$!");
  for (const endpoint of JSON.parse(payload)) {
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
        ...(endpoint.compat ? { compat: endpoint.compat } : {}),
        cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
        contextWindow: model.contextWindow,
        maxTokens: model.maxTokens,
      })),
    });
  }
}
`;

function payload(endpoint: CustomProviderConfig): EndpointPayload {
  const piApi = piEndpoint(endpoint);
  return {
    id: endpoint.id,
    name: endpoint.name,
    ...piApi,
    apiKey: endpoint.apiKey,
    authHeader: piApi.api === "openai-completions" && Boolean(endpoint.apiKey),
    headers: Object.fromEntries(endpoint.headers.map((header) => [header.name, header.value])),
    models: endpoint.models.map((model) => {
      const contextWindow = model.contextWindow ?? DEFAULT_CONTEXT_WINDOW;
      return {
        id: model.id,
        name: model.name,
        contextWindow,
        maxTokens: customModelOutputLimit(model, contextWindow),
        ...(model.reasoningEfforts?.length
          ? { thinkingLevelMap: thinkingLevelMap(model.reasoningEfforts, piApi.api) }
          : {}),
        input: model.inputs?.includes("image") ? ["text", "image"] : ["text"],
      };
    }),
  };
}

export function piCustomEndpointSecrets(endpoints: readonly CustomProviderConfig[]): string[] {
  return customProviderSecretValues(endpoints.filter((endpoint) => endpoint.models.length > 0));
}

function ownerRuns(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error instanceof Error && "code" in error && error.code === "EPERM";
  }
}

const removeLeftoverFolders = Effect.fn("PiCustomEndpoints.removeLeftovers")(function* (root: string) {
  const names = yield* providerCall(() => readdir(root)).pipe(Effect.orElseSucceed((): string[] => []));
  for (const name of names) {
    if (!name.startsWith(FOLDER_PREFIX)) continue;
    const owner = Number(name.slice(FOLDER_PREFIX.length).split("-")[0]);
    if (!Number.isSafeInteger(owner) || owner <= 0 || owner === process.pid || ownerRuns(owner)) continue;
    yield* providerCall(() => rm(join(root, name), { recursive: true, force: true })).pipe(Effect.ignore);
  }
});

export const createPiCustomEndpointExtension = Effect.fn("PiCustomEndpoints.createExtension")(function* (
  endpoints: readonly CustomProviderConfig[],
  directory?: string,
) {
  const usable = endpoints.filter((endpoint) => endpoint.models.length > 0);
  if (usable.length === 0) return null;
  const root = directory ?? tmpdir();
  yield* providerCall(() => mkdir(root, { recursive: true, mode: 0o700 }));
  yield* removeLeftoverFolders(root);
  const folder = yield* providerCall(() => mkdtemp(join(root, `${FOLDER_PREFIX}${process.pid}-`)));
  const path = join(folder, EXTENSION_FILE);
  const json = JSON.stringify(usable.map(payload));
  yield* providerCall(async () => {
    await writeFile(path, SOURCE, { mode: 0o600 });
    await writeFile(join(folder, PAYLOAD_FILE), json, { mode: 0o600 });
  }).pipe(Effect.onError(() => providerCall(() => rm(folder, { recursive: true, force: true })).pipe(Effect.orDie)));
  return {
    path,
    environment: { [VARIABLE]: json },
    secrets: piCustomEndpointSecrets(usable),
    close: () => providerCall(() => rm(folder, { recursive: true, force: true })),
  } satisfies PiMcpExtension;
});
