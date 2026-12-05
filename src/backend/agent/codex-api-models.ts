import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { isAgentModel } from "@openbot/contracts/ipc";
import { createOpenBotLogger, registerSecretValue } from "@openbot/logging";
import { Effect, Schema } from "effect";
import type { AgentClient } from "../agent-client";
import { CodexAppServerClient } from "../app-server-client";
import { isMissingFileError } from "../file-errors";
import { decodeCodexAccountReadResult, decodeRecordResponse, getArray, getRecord, getString } from "../protocol";
import { codexOpenaiModelsUrl } from "./codex-model-source";

const logger = createOpenBotLogger("codex-api-models");
const CODEX_API_KEY_ACCOUNT_TYPE = "apiKey";
export const CODEX_LOGIN_FILE = "auth.json";
const API_MODELS_TIMEOUT_MS = 5_000;
const API_MODEL_LIMIT = 200;
const API_MODELS_KEEP_MS = 15 * 60_000;
const REFUSED_KEY_STATUSES = new Set([401, 403]);
const AGENT_MODEL_FAMILY = /^(?:gpt-|codex-|o\d)/u;
const OTHER_MODEL_KINDS =
  /(?:embedding|tts|whisper|transcribe|audio|realtime|image|dall-e|moderation|search|instruct|davinci|babbage|sora|chat-latest)/u;
const DATED_SNAPSHOT = /-(?:\d{4}-\d{2}-\d{2}|\d{4})$/u;
const RETIRED_FAMILY = /^gpt-(?:3\.5|4(?:\.5)?)(?:-|$)/u;
const WITHOUT_REASONING = /^gpt-4/u;

class CodexApiModelsFailed extends Schema.TaggedError<CodexApiModelsFailed>()("CodexApiModelsFailed", {
  cause: Schema.Defect(),
}) {}

class CodexApiKeyRefused extends Schema.TaggedError<CodexApiKeyRefused>()("CodexApiKeyRefused", {
  status: Schema.Number,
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

function savedKeyIn(text: string): string | null {
  try {
    return getString(JSON.parse(text), "OPENAI_API_KEY")?.trim() || null;
  } catch {
    return null;
  }
}

export function codexHomeUsesApiKey(home: string): boolean {
  try {
    return savedKeyIn(readFileSync(join(home, CODEX_LOGIN_FILE), "utf8")) !== null;
  } catch {
    return false;
  }
}

const readSavedKey = Effect.fn("Codex.readSavedApiKey")(function* (home: string) {
  const text = yield* Effect.tryPromise({
    try: (signal) =>
      readFile(join(home, CODEX_LOGIN_FILE), { encoding: "utf8", signal }).catch((error: unknown) => {
        if (isMissingFileError(error)) return null;
        throw error;
      }),
    catch: (cause) => new CodexApiModelsFailed({ cause }),
  });
  return text === null ? null : savedKeyIn(text);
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
    if (REFUSED_KEY_STATUSES.has(response.status)) return yield* new CodexApiKeyRefused({ status: response.status });
    return yield* new CodexApiModelsFailed({ cause: new Error(`The OpenAI API answered ${response.status}.`) });
  }
  return yield* Effect.tryPromise({
    try: (): Promise<unknown> => response.json(),
    catch: (cause) => new CodexApiModelsFailed({ cause }),
  });
});

const readKeyListing = Effect.fn("Codex.readApiKeyListing")(function* (client: AgentClient, timeoutMs: number) {
  if (!(client instanceof CodexAppServerClient)) return null;
  const account = yield* client.request(
    "account/read",
    { refreshToken: false },
    decodeCodexAccountReadResult,
    timeoutMs,
  );
  if (account.account?.type !== CODEX_API_KEY_ACCOUNT_TYPE) return null;
  const settings = yield* client.request("config/read", { includeLayers: false }, decodeRecordResponse, timeoutMs);
  const url = codexOpenaiModelsUrl(getRecord(settings, "config"));
  if (!url) return null;
  const key = yield* readSavedKey(client.homeDirectory());
  if (!key) return null;
  registerSecretValue(key);
  return { url, key, listing: createHash("sha256").update(url).update("\n").update(key).digest("hex") };
});

function keepModels(listing: string, models: CodexApiModel[]): void {
  const now = Date.now();
  for (const [kept, entry] of listedModels) if (now - entry.at >= API_MODELS_KEEP_MS) listedModels.delete(kept);
  listedModels.set(listing, { at: now, models });
}

const listModels = (url: string, key: string, listing: string) =>
  fetchModels(url, key).pipe(
    Effect.map(codexApiModelIds),
    Effect.tap((models) => Effect.sync(() => keepModels(listing, models))),
  );

export const readCodexApiModels = Effect.fn("Agent.readCodexApiModels")(function* (
  client: AgentClient,
  timeoutMs: number,
) {
  const found = yield* readKeyListing(client, timeoutMs);
  if (!found) return [];
  const kept = listedModels.get(found.listing);
  if (kept && Date.now() - kept.at < API_MODELS_KEEP_MS) return kept.models;
  return yield* listModels(found.url, found.key, found.listing).pipe(
    Effect.catch((failure) => (kept ? Effect.succeed(kept.models) : Effect.fail(failure))),
  );
});

export const checkCodexApiKey = Effect.fn("Agent.checkCodexApiKey")(function* (client: AgentClient, timeoutMs: number) {
  return yield* readKeyListing(client, timeoutMs).pipe(
    Effect.flatMap((found) => (found ? listModels(found.url, found.key, found.listing) : Effect.succeed([]))),
    Effect.as(true),
    Effect.catchTag("CodexApiKeyRefused", () => Effect.succeed(false)),
    Effect.catch(() =>
      Effect.sync(() => {
        logger.warn("Codex did not answer an API key check.");
        return true;
      }),
    ),
  );
});
