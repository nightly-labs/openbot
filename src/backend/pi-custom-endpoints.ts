import { randomUUID } from "node:crypto";
import { access, mkdir, mkdtemp, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { CustomProviderReasoningEffort } from "@openbot/contracts/ipc";
import { createOpenBotLogger } from "@openbot/logging";
import { Effect } from "effect";
import {
  type CustomProviderConfig,
  customModelOutputLimit,
  customProviderSecretValues,
  isMistralApi,
} from "./opencode-config";
import type { PiMcpExtension } from "./pi-mcp";
import { setPiSubagentChildExtension } from "./pi-subagent-settings";
import { type ProviderClientOperationError, providerCall } from "./provider-client-effects";

const logger = createOpenBotLogger("provider-runtime");

const VARIABLE = "OPENBOT_PI_CUSTOM_ENDPOINTS";
const FILE_VARIABLE = "OPENBOT_PI_CUSTOM_ENDPOINTS_FILE";
const FOLDER = "pi-custom-endpoints";
const EXTENSION_FILE = "custom-endpoints.mjs";
const PAYLOAD_FILE = "endpoints.json";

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

const SOURCE = `import { readFileSync } from "node:fs";

function savedPayload() {
  const path = process.env.${FILE_VARIABLE};
  if (!path) return undefined;
  try {
    return readFileSync(path, "utf8");
  } catch {
    return undefined;
  }
}

export default function (pi) {
  const slot = Symbol.for("openbot.pi.customEndpoints");
  globalThis[slot] ??= process.env.${VARIABLE} ?? savedPayload();
  delete process.env.${VARIABLE};
  const payload = globalThis[slot];
  if (!payload) return;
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

function writePrivateFile(path: string, text: string) {
  const draft = `${path}.${randomUUID()}.tmp`;
  return providerCall(() => writeFile(draft, text, { mode: 0o600 })).pipe(
    Effect.andThen(providerCall(() => rename(draft, path))),
    Effect.onError(() => providerCall(() => rm(draft, { force: true })).pipe(Effect.ignore)),
  );
}

function warnSavedEndpointsFailure(failure: ProviderClientOperationError) {
  const cause = failure.cause;
  const reason = cause instanceof Error ? ("code" in cause ? String(cause.code) : cause.name) : "unknown";
  logger.warn("OpenBot could not update the saved Pi custom endpoints for subagents.", { reason });
}

const listForSubagents = (agentDirectory: string, extension: string, listed: boolean) =>
  setPiSubagentChildExtension(agentDirectory, extension, listed).pipe(
    Effect.as(true),
    Effect.catch((failure) =>
      Effect.sync(() => {
        warnSavedEndpointsFailure(failure);
        return false;
      }),
    ),
  );

const removeSavedEndpoints = Effect.fn("PiCustomEndpoints.removeSaved")(function* (
  folder: string,
  agentDirectory: string,
) {
  const saved = yield* providerCall(() => access(folder)).pipe(
    Effect.as(true),
    Effect.orElseSucceed(() => false),
  );
  if (!saved) return;
  yield* providerCall(() => rm(join(folder, PAYLOAD_FILE), { force: true }));
  if (yield* listForSubagents(agentDirectory, join(folder, EXTENSION_FILE), false))
    yield* providerCall(() => rm(folder, { recursive: true, force: true }));
});

const temporaryExtension = Effect.fn("PiCustomEndpoints.temporaryExtension")(function* (
  json: string,
  secrets: string[],
) {
  const folder = yield* providerCall(() => mkdtemp(join(tmpdir(), "openbot-pi-")));
  const path = join(folder, EXTENSION_FILE);
  yield* providerCall(() => writeFile(path, SOURCE, { mode: 0o600 })).pipe(
    Effect.onError(() => providerCall(() => rm(folder, { recursive: true, force: true })).pipe(Effect.orDie)),
  );
  return {
    path,
    environment: { [VARIABLE]: json },
    secrets,
    close: () => providerCall(() => rm(folder, { recursive: true, force: true })),
  } satisfies PiMcpExtension;
});

const savedExtension = Effect.fn("PiCustomEndpoints.savedExtension")(function* (
  folder: string,
  agentDirectory: string,
  json: string,
  secrets: string[],
) {
  yield* providerCall(() => mkdir(folder, { recursive: true, mode: 0o700 }));
  const path = join(folder, EXTENSION_FILE);
  const saved = join(folder, PAYLOAD_FILE);
  yield* writePrivateFile(path, SOURCE);
  yield* writePrivateFile(saved, json);
  yield* listForSubagents(agentDirectory, path, true);
  return {
    path,
    environment: { [VARIABLE]: json, [FILE_VARIABLE]: saved },
    secrets,
    close: () => Effect.void,
  } satisfies PiMcpExtension;
});

export const forgetUnusedPiCustomEndpoints = Effect.fn("PiCustomEndpoints.forgetUnused")(function* (
  endpoints: readonly CustomProviderConfig[],
  agentDirectory: string,
  directory: string,
) {
  if (endpoints.some((endpoint) => endpoint.models.length > 0)) return;
  yield* removeSavedEndpoints(join(directory, FOLDER), agentDirectory).pipe(
    Effect.catch((failure) => Effect.sync(() => warnSavedEndpointsFailure(failure))),
  );
});

export const createPiCustomEndpointExtension = Effect.fn("PiCustomEndpoints.createExtension")(function* (
  endpoints: readonly CustomProviderConfig[],
  agentDirectory: string,
  directory?: string,
) {
  const usable = endpoints.filter((endpoint) => endpoint.models.length > 0);
  const folder = directory ? join(directory, FOLDER) : null;
  if (usable.length === 0) {
    if (directory) yield* forgetUnusedPiCustomEndpoints(usable, agentDirectory, directory);
    return null;
  }
  const json = JSON.stringify(usable.map(payload));
  const secrets = piCustomEndpointSecrets(usable);
  if (!folder) return yield* temporaryExtension(json, secrets);
  return yield* savedExtension(folder, agentDirectory, json, secrets).pipe(
    Effect.catch((failure) => {
      warnSavedEndpointsFailure(failure);
      return temporaryExtension(json, secrets);
    }),
  );
});
