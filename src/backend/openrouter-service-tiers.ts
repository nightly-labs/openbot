import { createOpenBotLogger } from "@openbot/logging";
import { Effect, Schema } from "effect";

const logger = createOpenBotLogger("provider-runtime");

export const OPENROUTER_TIER_ENDPOINTS_URL = "https://openrouter.ai/api/v1/endpoints/zdr";

const FETCH_TIMEOUT_MS = 5_000;
const FRESH_FOR_MS = 60 * 60 * 1_000;

export const OPENROUTER_SERVICE_TIERS = ["fast", "ultrafast"] as const;
export type OpenRouterServiceTier = (typeof OPENROUTER_SERVICE_TIERS)[number];

export function isOpenRouterServiceTier(value: unknown): value is OpenRouterServiceTier {
  return OPENROUTER_SERVICE_TIERS.some((tier) => tier === value);
}

export interface ModelServiceTier {
  readonly id: OpenRouterServiceTier;
  readonly name: OpenRouterServiceTier;
}

export type ModelServiceTiers = ReadonlyMap<string, readonly ModelServiceTier[]>;

const Endpoint = Schema.Struct({
  model_id: Schema.String,
  service_tier: Schema.optional(Schema.NullOr(Schema.String)),
});

const EndpointList = Schema.Struct({ data: Schema.Array(Endpoint) });

const ENDPOINT_TIERS: Readonly<Record<string, OpenRouterServiceTier>> = { priority: "fast", ultrafast: "ultrafast" };

function tiersByModel(endpoints: readonly (typeof Endpoint.Type)[]): ModelServiceTiers {
  const found = new Map<string, Set<OpenRouterServiceTier>>();
  for (const { model_id: model, service_tier: endpointTier } of endpoints) {
    const tier = endpointTier ? ENDPOINT_TIERS[endpointTier] : undefined;
    if (!tier) continue;
    const tiers = found.get(model) ?? new Set();
    tiers.add(tier);
    found.set(model, tiers);
  }
  const result = new Map<string, readonly ModelServiceTier[]>();
  for (const [model, tiers] of found)
    if (tiers.has("fast"))
      result.set(
        model,
        OPENROUTER_SERVICE_TIERS.filter((tier) => tiers.has(tier)).map((tier) => ({ id: tier, name: tier })),
      );
  return result;
}

export function openRouterServiceTiers(url = OPENROUTER_TIER_ENDPOINTS_URL): () => Effect.Effect<ModelServiceTiers> {
  let last: ModelServiceTiers = new Map();
  let readAt = Number.NEGATIVE_INFINITY;
  return Effect.fn("OpenRouterServiceTiers.read")(
    function* () {
      if (Date.now() - readAt < FRESH_FOR_MS) return last;
      const body = yield* Effect.tryPromise({
        try: async (signal) => {
          const response = await fetch(url, { signal, headers: { accept: "application/json" } });
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          return await response.json();
        },
        catch: (cause) => cause,
      }).pipe(Effect.timeout(FETCH_TIMEOUT_MS));
      const { data } = yield* Schema.decodeUnknownEffect(EndpointList)(body);
      last = tiersByModel(data);
      readAt = Date.now();
      return last;
    },
    Effect.catch((cause) => {
      logger.warn("OpenRouter's speed tiers could not be read.", { error: String(cause) });
      return Effect.succeed(last);
    }),
  );
}
