import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import type {
  DetectedAcpAgent,
  DetectedModelServer,
  DiscoverModelsInput,
  DiscoverModelsResult,
  ProviderDetectionSettings,
} from "@openbot/contracts/ipc";
import {
  customProviderEndpointKey,
  DEFAULT_MODEL_SERVERS,
  detectedModelServerKey,
  isNewCustomProviderId,
  sameCustomProviderOrigin,
} from "@openbot/contracts/ipc";
import { Context, Effect, Exit, Fiber, Layer, ManagedRuntime, Result, Scope } from "effect";
import { scanAcpAgents } from "../backend/acp-agent-scan";
import type { CustomProviderConfig } from "../backend/opencode-config";
import { ModelServerProbe, type ProbeError } from "./model-server-probe";
import type { ModelReleaseCatalog } from "./model-visibility";

const SCAN_TIMEOUT_MS = 1_500;
const DISCOVER_TIMEOUT_MS = 8_000;

interface KnownServer {
  id: string;
  name: string;
  baseUrl: string;
}

export interface ProviderDetectionDependencies {
  settings: { get(): ProviderDetectionSettings };
  customProviders: { configs(): readonly CustomProviderConfig[] };
  customAgents: { configs(): readonly { id: string }[] };
  probe?: Context.Service.Shape<typeof ModelServerProbe>["probe"];
  catalog?: ModelReleaseCatalog;
  scanAgents?: typeof scanAcpAgents;
}

export type ProviderDetection = Context.Service.Shape<typeof ProviderDiscovery>;

function suggestServerId(base: string, taken: ReadonlySet<string>): string {
  const limit = INPUT_LIMITS.identifier - 4;
  const stem =
    base
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, limit)
      .replace(/-+$/, "") || "server";
  if (!taken.has(stem) && isNewCustomProviderId(stem)) return stem;
  for (let suffix = 2; ; suffix += 1) {
    const candidate = `${stem}-${suffix}`;
    if (!taken.has(candidate) && isNewCustomProviderId(candidate)) return candidate;
  }
}

function versionedAddress(baseUrl: string): string | null {
  const url = URL.parse(baseUrl.trim());
  if (url?.pathname.replace(/\/+$/, "") !== "") return null;
  url.pathname = "/v1";
  return url.toString();
}

function scanTargets(addresses: readonly string[]): KnownServer[] {
  const targets: KnownServer[] = [];
  const keys = new Set<string>();
  const add = (server: KnownServer) => {
    const key = customProviderEndpointKey(server.baseUrl);
    if (!key || keys.has(key)) return;
    keys.add(key);
    targets.push(server);
  };
  for (const [id, server] of Object.entries(DEFAULT_MODEL_SERVERS)) add({ id, ...server });
  for (const address of addresses) {
    const baseUrl = address.trim();
    if (!baseUrl) continue;
    let url: URL;
    try {
      url = new URL(baseUrl);
    } catch {
      continue;
    }
    if ((url.protocol !== "http:" && url.protocol !== "https:") || url.username || url.password) continue;
    add({ id: `server-${url.hostname}-${url.port || url.protocol.slice(0, -1)}`, name: url.host, baseUrl });
  }
  return targets;
}

class ProviderDiscovery extends Context.Service<
  ProviderDiscovery,
  {
    scanModelServers(): Effect.Effect<DetectedModelServer[]>;
    scanAgents(): Effect.Effect<DetectedAcpAgent[]>;
    discoverModels(input: DiscoverModelsInput): Effect.Effect<DiscoverModelsResult, ProbeError>;
  }
>()("openbot/main/ProviderDiscovery") {
  static layer(dependencies: ProviderDetectionDependencies) {
    return Layer.effect(
      ProviderDiscovery,
      Effect.gen(function* () {
        const scope = yield* Scope.Scope;
        let modelScan: Fiber.Fiber<DetectedModelServer[]> | null = null;
        let agentScan: Fiber.Fiber<DetectedAcpAgent[]> | null = null;
        const modelProbe = yield* ModelServerProbe;
        const injectedProbe = dependencies.probe;
        const injectedScanAgents = dependencies.scanAgents;
        const probe = injectedProbe ?? modelProbe.probe;
        const probeAddress = Effect.fn("ProviderDiscovery.probeAddress")(function* (
          target: Parameters<typeof probe>[0],
          timeoutMs: number,
          keepAddress: boolean,
        ) {
          const versioned = keepAddress ? null : versionedAddress(target.baseUrl);
          if (!versioned) return { baseUrl: target.baseUrl, models: yield* probe(target, timeoutMs) };
          const [typed, prefixed] = yield* Effect.all(
            [
              Effect.result(probe(target, timeoutMs)),
              Effect.result(probe({ ...target, baseUrl: versioned }, timeoutMs)),
            ],
            { concurrency: 2 },
          );
          if (Result.isSuccess(prefixed)) return { baseUrl: versioned, models: prefixed.success };
          if (Result.isSuccess(typed)) return { baseUrl: target.baseUrl, models: typed.success };
          return yield* Effect.fail(typed.failure._tag === "ModelListNotFound" ? prefixed.failure : typed.failure);
        });
        const scan = Effect.fn("ProviderDiscovery.scanModelServers")(function* () {
          if (modelScan) return yield* Fiber.join(modelScan);
          const fiber = yield* Effect.forkIn(
            Effect.gen(function* () {
              const current = dependencies.settings.get();
              if (!current.enabled) return [];
              const targets = scanTargets(current.addresses);
              const saved = dependencies.customProviders.configs();
              const savedKeys = new Set(saved.map((config) => customProviderEndpointKey(config.baseUrl)));
              const hidden = new Set(current.hiddenIds);
              const keepAddress = (baseUrl: string) =>
                savedKeys.has(customProviderEndpointKey(baseUrl)) || hidden.has(detectedModelServerKey(baseUrl));
              const results = yield* Effect.forEach(
                targets,
                (target) =>
                  probeAddress(
                    { baseUrl: target.baseUrl, apiKey: null, headers: [] },
                    SCAN_TIMEOUT_MS,
                    keepAddress(target.baseUrl),
                  ).pipe(
                    Effect.map((server) => ({ target, server })),
                    Effect.catch(() => Effect.succeed(null)),
                  ),
                { concurrency: "unbounded" },
              );
              const taken = new Set(saved.map((config) => config.id));
              const foundKeys = new Set<string>();
              const found: DetectedModelServer[] = [];
              for (const result of results) {
                if (!result) continue;
                const key = customProviderEndpointKey(result.server.baseUrl) ?? result.server.baseUrl;
                if (foundKeys.has(key)) continue;
                foundKeys.add(key);
                const id = suggestServerId(result.target.id, taken);
                taken.add(id);
                found.push({ id, name: result.target.name, ...result.server });
              }
              return found;
            }),
            scope,
            { startImmediately: true },
          );
          modelScan = fiber;
          fiber.addObserver(() => {
            if (modelScan === fiber) modelScan = null;
          });
          return yield* Fiber.join(fiber);
        });
        const scanAgents = Effect.fn("ProviderDiscovery.scanAgents")(function* () {
          if (agentScan) return yield* Fiber.join(agentScan);
          const fiber = yield* Effect.forkIn(
            Effect.gen(function* () {
              const current = dependencies.settings.get();
              if (!current.enabled) return [];
              const input = {
                folders: current.folders,
                takenIds: new Set(dependencies.customAgents.configs().map((config) => config.id)),
              };
              return yield* (injectedScanAgents ?? scanAcpAgents)(input);
            }),
            scope,
            { startImmediately: true },
          );
          agentScan = fiber;
          fiber.addObserver(() => {
            if (agentScan === fiber) agentScan = null;
          });
          return yield* Fiber.join(fiber);
        });
        const discoverModels = Effect.fn("ProviderDiscovery.discoverModels")(function* (input: DiscoverModelsInput) {
          let apiKey = input.apiKey;
          let headers = input.headers;
          const saved = input.savedProviderId
            ? dependencies.customProviders.configs().find((config) => config.id === input.savedProviderId)
            : undefined;
          if (saved && sameCustomProviderOrigin(saved.baseUrl, input.baseUrl)) {
            if (!apiKey) apiKey = saved.apiKey;
            headers = headers.map((header) =>
              header.value ? header : (saved.headers.find((entry) => entry.name === header.name) ?? header),
            );
          }
          headers = headers.filter((header) => header.value);
          const request = yield* Effect.forkIn(
            probeAddress({ baseUrl: input.baseUrl, apiKey, headers }, DISCOVER_TIMEOUT_MS, false),
            scope,
            { startImmediately: true },
          );
          const { baseUrl, models } = yield* Fiber.join(request);
          const catalog = dependencies.catalog;
          if (!catalog) return { baseUrl, models };
          const lookup = yield* catalog.lookup();
          return {
            baseUrl,
            models: models.map((model) =>
              model.contextWindow === undefined ? { ...model, ...lookup.limits(model.id) } : model,
            ),
          };
        });
        return ProviderDiscovery.of({
          scanModelServers: scan,
          scanAgents,
          discoverModels,
        });
      }),
    ).pipe(Layer.provide(ModelServerProbe.layer));
  }
}

export const createProviderDetection = Effect.fn("ProviderDiscovery.create")(function* (
  dependencies: ProviderDetectionDependencies,
) {
  const runtime = ManagedRuntime.make(ProviderDiscovery.layer(dependencies));
  const context = yield* runtime.contextEffect.pipe(
    Effect.onExit((exit) => (Exit.isFailure(exit) ? runtime.disposeEffect : Effect.void)),
  );
  return { ...Context.get(context, ProviderDiscovery), close: () => runtime.disposeEffect };
});
