import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { isAgentModel } from "@openbot/contracts/ipc";
import { registerSecretValue } from "@openbot/logging";
import { Effect, Schema } from "effect";
import type { AgentClient } from "../agent-client";
import { CodexAppServerClient } from "../app-server-client";
import { decodeCodexAccountReadResult, decodeRecordResponse, getArray, getRecord, getString } from "../protocol";
import { codexOpenaiModelsUrl } from "./codex-model-source";

const CODEX_API_KEY_ACCOUNT_TYPE = "apiKey";
const API_MODELS_TIMEOUT_MS = 5_000;
const API_MODEL_LIMIT = 200;
const API_MODELS_KEEP_MS = 15 * 60_000;
const AGENT_MODEL_FAMILY = /^(?:gpt-|chatgpt-|codex-|o\d)/u;
const OTHER_MODEL_KINDS =
  /(?:embedding|tts|whisper|transcribe|audio|realtime|image|dall-e|moderation|search|instruct|davinci|babbage|sora)/u;
const DATED_SNAPSHOT = /-(?:\d{4}-\d{2}-\d{2}|\d{4})$/u;
const RETIRED_FAMILY = /^gpt-(?:3\.5|4(?:\.5)?)(?:-|$)/u;
const WITHOUT_REASONING = /^(?:gpt-4|chatgpt-)/u;

class CodexApiModelsFailed extends Schema.TaggedError<CodexApiModelsFailed>()("CodexApiModelsFailed", {
  cause: Schema.Defect(),
}) {}

const listedModels = new Map<string, { at: number; models: CodexApiModel[] }>();

export interface CodexApiModel {
  readonly id: string;
  readonly name: string;
  readonly reasoning: boolean;
}

export function codexApiModelIds(response: unknown): CodexApiModel[] {
  const ids = getArray(response, "data")
    .map((item) => getString(item, "id")?.trim() ?? "")
    .filter(
      (id) =>
        isAgentModel(id) &&
        AGENT_MODEL_FAMILY.test(id) &&
        !OTHER_MODEL_KINDS.test(id) &&
        !DATED_SNAPSHOT.test(id) &&
        !RETIRED_FAMILY.test(id),
    );
  return [...new Set(ids)]
    .slice(0, API_MODEL_LIMIT)
    .map((id) => ({ id, name: id.replace(/^gpt-/u, "GPT-"), reasoning: !WITHOUT_REASONING.test(id) }));
}

const readSavedKey = Effect.fn("Codex.readSavedApiKey")(function* (home: string) {
  const text = yield* Effect.tryPromise({
    try: (signal) => readFile(join(home, "auth.json"), { encoding: "utf8", signal }),
    catch: (cause) => new CodexApiModelsFailed({ cause }),
  });
  const saved = yield* Effect.try({
    try: (): unknown => JSON.parse(text),
    catch: (cause) => new CodexApiModelsFailed({ cause }),
  });
  return getString(saved, "OPENAI_API_KEY")?.trim() || null;
});

const fetchModels = Effect.fn("Codex.fetchApiModels")(function* (url: string, key: string) {
  const response = yield* Effect.tryPromise({
    try: (signal) =>
      fetch(url, {
        headers: { Authorization: `Bearer ${key}`, Accept: "application/json" },
        redirect: "error",
        signal: AbortSignal.any([signal, AbortSignal.timeout(API_MODELS_TIMEOUT_MS)]),
      }),
    catch: (cause) => new CodexApiModelsFailed({ cause }),
  });
  if (!response.ok) {
    yield* Effect.tryPromise({
      try: () => response.body?.cancel() ?? Promise.resolve(),
      catch: (cause) => new CodexApiModelsFailed({ cause }),
    }).pipe(Effect.ignore);
    return yield* new CodexApiModelsFailed({ cause: new Error(`The OpenAI API answered ${response.status}.`) });
  }
  return yield* Effect.tryPromise({
    try: (): Promise<unknown> => response.json(),
    catch: (cause) => new CodexApiModelsFailed({ cause }),
  });
});

export const readCodexApiModels = Effect.fn("Agent.readCodexApiModels")(function* (
  client: AgentClient,
  timeoutMs: number,
) {
  if (!(client instanceof CodexAppServerClient)) return [];
  const account = yield* client.request(
    "account/read",
    { refreshToken: false },
    decodeCodexAccountReadResult,
    timeoutMs,
  );
  if (account.account?.type !== CODEX_API_KEY_ACCOUNT_TYPE) return [];
  const settings = yield* client.request("config/read", { includeLayers: false }, decodeRecordResponse, timeoutMs);
  const url = codexOpenaiModelsUrl(getRecord(settings, "config"));
  if (!url) return [];
  const key = yield* readSavedKey(client.homeDirectory());
  if (!key) return [];
  registerSecretValue(key);
  const listing = createHash("sha256").update(url).update("\n").update(key).digest("hex");
  const kept = listedModels.get(listing);
  if (kept && Date.now() - kept.at < API_MODELS_KEEP_MS) return kept.models;
  return yield* fetchModels(url, key).pipe(
    Effect.map(codexApiModelIds),
    Effect.tap((models) => Effect.sync(() => listedModels.set(listing, { at: Date.now(), models }))),
    Effect.catch((failure) => (kept ? Effect.succeed(kept.models) : Effect.fail(failure))),
  );
});
