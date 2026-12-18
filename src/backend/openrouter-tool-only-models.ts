import { createOpenBotLogger } from "@openbot/logging";
import { Effect, Option, Schema, Semaphore } from "effect";

const logger = createOpenBotLogger("provider-runtime");

export const OPENROUTER_MODELS_URL = "https://openrouter.ai/api/v1/models";

const FETCH_TIMEOUT_MS = 5_000;
const FRESH_FOR_MS = 60 * 60 * 1_000;
const RETRY_AFTER_MS = 5 * 60 * 1_000;
const TOOL_PARAMETERS: ReadonlySet<string> = new Set(["tools", "tool_choice"]);

const ListedModel = Schema.Struct({
  id: Schema.String,
  supported_parameters: Schema.Array(Schema.String),
});

const ModelList = Schema.Struct({ data: Schema.Array(Schema.Unknown) });

const decodeListedModel = Schema.decodeUnknownOption(ListedModel);

function toolOnlyIds(entries: readonly unknown[]): ReadonlySet<string> {
  const ids = new Set<string>();
  for (const entry of entries) {
    const model = decodeListedModel(entry);
    if (Option.isNone(model)) continue;
    const parameters = model.value.supported_parameters;
    if (parameters.length > 0 && parameters.every((parameter) => TOOL_PARAMETERS.has(parameter)))
      ids.add(model.value.id);
  }
  return ids;
}

export function openRouterToolOnlyModels(url = OPENROUTER_MODELS_URL): () => Effect.Effect<ReadonlySet<string>> {
  let last: ReadonlySet<string> = new Set();
  let freshUntil = Number.NEGATIVE_INFINITY;
  const oneRead = Semaphore.makeUnsafe(1);
  const read = Effect.fn("OpenRouterToolOnlyModels.read")(
    function* () {
      if (Date.now() < freshUntil) return last;
      const body = yield* Effect.tryPromise({
        try: async (signal) => {
          const response = await fetch(url, { signal, headers: { accept: "application/json" } });
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          return await response.json();
        },
        catch: (cause) => cause,
      }).pipe(Effect.timeout(FETCH_TIMEOUT_MS));
      const { data } = yield* Schema.decodeUnknownEffect(ModelList)(body);
      last = toolOnlyIds(data);
      freshUntil = Date.now() + FRESH_FOR_MS;
      return last;
    },
    Effect.catch((cause) => {
      freshUntil = Date.now() + RETRY_AFTER_MS;
      logger.warn("OpenRouter's model capabilities could not be read.", { error: String(cause) });
      return Effect.succeed(last);
    }),
  );
  let readOnce = false;
  return () =>
    Effect.gen(function* () {
      if (Date.now() < freshUntil) return last;
      if (!readOnce) {
        readOnce = true;
        return yield* oneRead.withPermits(1)(read());
      }
      yield* Effect.forkDetach(oneRead.withPermitsIfAvailable(1)(read()));
      return last;
    });
}
