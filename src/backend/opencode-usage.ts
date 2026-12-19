import { existsSync, readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { gunzipSync } from "node:zlib";
import type { DynamicRecord } from "@openbot/contracts/runtime-values";
import { Effect, Option, Schema } from "effect";
import { OPENCODE_GO_PROVIDER } from "./opencode-config";
import { openCodeDataDirectory } from "./process-confinement";
import {
  type AccountRateLimitsReadResult,
  type AccountRateLimitWindowResult,
  bindingWindow,
  getRecord,
  getString,
} from "./protocol";

const OPENCODE_GO_USAGE_URL = "https://opencode.ai/zen/go/v1/usage";

const OPENCODE_GO_USAGE_TIMEOUT_MS = 10_000;
const ROLLING_WINDOW_MINS = 300;
const WEEKLY_WINDOW_MINS = 10_080;
const MONTHLY_WINDOW_MINS = 43_200;

const NO_USAGE: AccountRateLimitsReadResult = { rateLimits: null, rateLimitsByLimitId: null };

class OpenCodeUsageFailed extends Schema.TaggedError<OpenCodeUsageFailed>()("OpenCodeUsageFailed", {
  cause: Schema.Defect(),
}) {}

const OPENCODE_CONSOLE_URL = "https://opencode.ai/console";
const OPENCODE_DB_BUSY_TIMEOUT_MS = 100;

export function openCodeDatabasePath(env: NodeJS.ProcessEnv, home?: string): string | null {
  const databaseFile = env.OPENCODE_DB || "opencode.db";
  return databaseFile === ":memory:" ? null : resolve(openCodeDataDirectory(env, home), databaseFile);
}

export function readOpenCodeDatabase<A>(databasePath: string, read: (database: DatabaseSync) => A): A {
  const database = new DatabaseSync(databasePath, { readOnly: true });
  try {
    database.exec(`PRAGMA busy_timeout = ${OPENCODE_DB_BUSY_TIMEOUT_MS}`);
    return read(database);
  } finally {
    database.close();
  }
}

const AuthFileKey = Schema.Struct({ type: Schema.Literal("api"), key: Schema.String });
const AuthFile = Schema.Struct({
  "opencode-go": Schema.optionalKey(Schema.Unknown),
  opencode: Schema.optionalKey(Schema.Unknown),
});
const StoredMetadata = Schema.optionalKey(
  Schema.NullOr(
    Schema.Struct({ server: Schema.optionalKey(Schema.Unknown), orgID: Schema.optionalKey(Schema.Unknown) }),
  ),
);
const StoredKey = Schema.Struct({ type: Schema.Literal("key"), key: Schema.String, metadata: StoredMetadata });
const StoredSignIn = Schema.Struct({
  type: Schema.Literal("oauth"),
  access: Schema.String,
  expires: Schema.Finite,
  metadata: StoredMetadata,
});
const StoredCredential = Schema.Union([StoredKey, StoredSignIn]);
type StoredCredential = typeof StoredCredential.Type;

interface GoUsageCredential {
  readonly token: string;
  readonly workspace?: string;
}

export const readOpenCodeGoUsage = Effect.fn("OpenCode.readGoUsage")(function* (apiKey: string | null) {
  const credentials = apiKey ? [{ token: apiKey }] : yield* readOwnCredentials();
  for (const credential of credentials) {
    const usage = yield* readGoUsage(credential);
    if (usage) return usage;
  }
  return NO_USAGE;
});

function distinctCredentials(candidates: readonly (GoUsageCredential | undefined)[]): GoUsageCredential[] {
  const credentials: GoUsageCredential[] = [];
  for (const candidate of candidates) {
    if (candidate && !credentials.some((credential) => credential.token === candidate.token))
      credentials.push(candidate);
  }
  return credentials;
}

function keyCredential(key: string | undefined): GoUsageCredential | undefined {
  return key ? { token: key } : undefined;
}

const readOwnCredentials = Effect.fn("OpenCode.readOwnCredentials")(function* () {
  const env = process.env;
  const dataDirectory = openCodeDataDirectory(env);
  const inlineAuth = env.OPENCODE_AUTH_CONTENT;
  const authText =
    inlineAuth ||
    (yield* Effect.tryPromise({
      try: () => readFile(join(dataDirectory, "auth.json"), "utf8"),
      catch: (cause) => new OpenCodeUsageFailed({ cause }),
    }).pipe(Effect.orElseSucceed(() => "")));
  const authFile = Option.getOrUndefined(Schema.decodeUnknownOption(Schema.fromJsonString(AuthFile))(authText));
  const goKey = (authFileApiKey(authFile, "opencode-go")?.key ?? env.OPENCODE_API_KEY)?.trim();
  const consoleFile = authFileApiKey(authFile, "opencode");
  const consoleFileKey = consoleFile?.servedByConsole ? consoleFile.key.trim() : undefined;
  const databasePath = openCodeDatabasePath(env);
  const storedKeysPath = inlineAuth ? null : databasePath;
  const consoleCredential = storedKeysPath ? yield* readConsoleServedCredential(storedKeysPath, "opencode") : undefined;
  const storedGoCredential = storedKeysPath
    ? yield* readConsoleServedCredential(storedKeysPath, OPENCODE_GO_PROVIDER)
    : undefined;
  return distinctCredentials([
    consoleCredential,
    storedGoCredential,
    keyCredential(goKey),
    keyCredential(consoleFileKey),
  ]);
});

const AuthFileEntries = Schema.Record(Schema.String, Schema.Unknown);
const AuthFileEntry = Schema.Struct({ type: Schema.String });

const readAuthFileProviders = Effect.fn("OpenCode.readAuthFileProviders")(function* (env: NodeJS.ProcessEnv) {
  const authText =
    env.OPENCODE_AUTH_CONTENT ||
    (yield* Effect.try({
      try: () => readFileSync(join(openCodeDataDirectory(env), "auth.json"), "utf8"),
      catch: (cause) => new OpenCodeUsageFailed({ cause }),
    }).pipe(Effect.orElseSucceed(() => "")));
  const entries = Schema.decodeUnknownOption(Schema.fromJsonString(AuthFileEntries))(authText);
  if (Option.isNone(entries)) return [];
  return Object.entries(entries.value)
    .filter(([, entry]) => Option.isSome(Schema.decodeUnknownOption(AuthFileEntry)(entry)))
    .map(([provider]) => provider);
});

const PROVIDER_CREDENTIAL_QUERY = "SELECT 1 FROM credential WHERE integration_id = ? AND active IS NOT 0 LIMIT 1";
const ACTIVE_CREDENTIAL_PROVIDERS_QUERY = "SELECT DISTINCT integration_id FROM credential WHERE active IS NOT 0";

const hasStoredCredential = Effect.fn("OpenCode.hasStoredCredential")(function* (
  env: NodeJS.ProcessEnv,
  query: string,
  provider: string,
) {
  const databasePath = openCodeDatabasePath(env);
  if (env.OPENCODE_AUTH_CONTENT || !databasePath) return false;
  return yield* Effect.try({
    try: () => readOpenCodeDatabase(databasePath, (database) => database.prepare(query).get(provider) !== undefined),
    catch: (cause) => new OpenCodeUsageFailed({ cause }),
  }).pipe(Effect.orElseSucceed(() => false));
});

export const hasOpenCodeProviderKey = Effect.fn("OpenCode.hasProviderKey")(function* (
  provider: string,
  env: NodeJS.ProcessEnv,
) {
  if ((yield* readAuthFileProviders(env)).includes(provider)) return true;
  return yield* hasStoredCredential(env, PROVIDER_CREDENTIAL_QUERY, provider);
});

const readStoredCredentialProviders = Effect.fn("OpenCode.readStoredCredentialProviders")(function* (
  env: NodeJS.ProcessEnv,
) {
  const databasePath = openCodeDatabasePath(env);
  if (env.OPENCODE_AUTH_CONTENT || !databasePath) return [];
  return yield* Effect.try({
    try: () =>
      readOpenCodeDatabase(databasePath, (database) =>
        database
          .prepare(ACTIVE_CREDENTIAL_PROVIDERS_QUERY)
          .all()
          .flatMap((row) => (typeof row.integration_id === "string" ? [row.integration_id] : [])),
      ),
    catch: (cause) => new OpenCodeUsageFailed({ cause }),
  }).pipe(Effect.orElseSucceed((): string[] => []));
});

export interface OpenCodeMediaProviders {
  readonly fromCatalog: boolean;
  readonly paysForMedia: (provider: string) => boolean;
  readonly paysForMediaKey: (variable: string) => boolean;
}

const CATALOG_KEY = /^models-dev:v(\d+):catalog$/;

const catalogKeyVersion = (key: string) => Number(CATALOG_KEY.exec(key)?.[1] ?? 0);

const MEDIA_PROVIDERS_WITHOUT_CATALOG: OpenCodeMediaProviders = {
  fromCatalog: false,
  paysForMedia: (provider) => provider !== OPENCODE_GO_PROVIDER,
  paysForMediaKey: () => true,
};

const CatalogMeta = Schema.fromJsonString(Schema.Struct({ digest: Schema.String }));
const CatalogBody = Schema.Record(Schema.String, Schema.Unknown);
const Catalog = Schema.fromJsonString(
  Schema.Struct({
    digest: Schema.String,
    body: Schema.optionalKey(Schema.Union([CatalogBody, Schema.fromJsonString(CatalogBody)])),
    base: Schema.optionalKey(Schema.String),
  }),
);
const decodeCatalogProvider = Schema.decodeUnknownOption(
  Schema.Struct({
    env: Schema.optionalKey(Schema.Array(Schema.String)),
    models: Schema.optionalKey(Schema.Record(Schema.String, Schema.Unknown)),
  }),
);
const decodeSnapshot = Schema.decodeUnknownOption(Schema.Array(Schema.Unknown));
const decodeSnapshotProvider = Schema.decodeUnknownOption(
  Schema.Struct({
    info: Schema.Struct({ id: Schema.String }),
    environment: Schema.optionalKey(Schema.Array(Schema.String)),
    models: Schema.optionalKey(Schema.Array(Schema.Unknown)),
  }),
);
const isMediaModel = Schema.is(Schema.Struct({ type: Schema.Literals(["image", "video"]) }));

const unzippedJson = Option.liftThrowable((base: string): unknown =>
  JSON.parse(gunzipSync(Buffer.from(base, "base64")).toString("utf8")),
);

interface CatalogProvider {
  readonly id: string;
  readonly env: readonly string[];
  readonly models: readonly unknown[];
}

let catalogCache: { readonly source: string; readonly media: OpenCodeMediaProviders } | null = null;

function bodyProviders(body: typeof CatalogBody.Type): CatalogProvider[] {
  return Object.entries(body).flatMap(([id, entry]) => {
    const provider = decodeCatalogProvider(entry);
    if (Option.isNone(provider)) return [];
    return [{ id, env: provider.value.env ?? [], models: Object.values(provider.value.models ?? {}) }];
  });
}

function snapshotProviders(base: string): CatalogProvider[] | null {
  const snapshot = Option.flatMap(unzippedJson(base), decodeSnapshot);
  if (Option.isNone(snapshot)) return null;
  return snapshot.value.flatMap((entry) => {
    const provider = decodeSnapshotProvider(entry);
    if (Option.isNone(provider)) return [];
    return [{ id: provider.value.info.id, env: provider.value.environment ?? [], models: provider.value.models ?? [] }];
  });
}

function catalogProviders(catalog: typeof Catalog.Type): CatalogProvider[] | null {
  if (catalog.body !== undefined) return bodyProviders(catalog.body);
  return catalog.base === undefined ? null : snapshotProviders(catalog.base);
}

function mediaProvidersOf(catalog: readonly CatalogProvider[]): OpenCodeMediaProviders {
  const providers = new Set(["opencode"]);
  const keys = new Set(["OPENCODE_API_KEY"]);
  for (const provider of catalog) {
    if (!provider.models.some(isMediaModel)) continue;
    providers.add(provider.id);
    for (const name of provider.env) keys.add(name.toUpperCase());
  }
  return {
    fromCatalog: true,
    paysForMedia: (provider) => providers.has(provider),
    paysForMediaKey: (variable) => keys.has(variable),
  };
}

function catalogKeys(database: DatabaseSync): string[] {
  return database
    .prepare("SELECT key FROM kv WHERE key GLOB 'models-dev:v[0-9]*:catalog'")
    .all()
    .flatMap((row) => (typeof row.key === "string" && CATALOG_KEY.test(row.key) ? [row.key] : []))
    .sort((left, right) => catalogKeyVersion(right) - catalogKeyVersion(left));
}

function readCatalogMediaProviders(database: DatabaseSync, databasePath: string): OpenCodeMediaProviders {
  const select = database.prepare("SELECT value FROM kv WHERE key = ?");
  for (const key of catalogKeys(database)) {
    const meta = Schema.decodeUnknownOption(CatalogMeta)(select.get(`${key}:meta`)?.value);
    if (Option.isNone(meta)) continue;
    const source = `${databasePath}\n${key}\n${meta.value.digest}`;
    if (catalogCache?.source === source) return catalogCache.media;
    const catalog = Schema.decodeUnknownOption(Catalog)(select.get(key)?.value);
    if (Option.isNone(catalog)) return mediaProvidersOf([]);
    const providers = catalogProviders(catalog.value);
    const media = mediaProvidersOf(providers ?? []);
    if (providers && catalog.value.digest === meta.value.digest) catalogCache = { source, media };
    return media;
  }
  return MEDIA_PROVIDERS_WITHOUT_CATALOG;
}

export const readOpenCodeMediaProviders = Effect.fn("OpenCode.readMediaProviders")(function* (env: NodeJS.ProcessEnv) {
  const databasePath = openCodeDatabasePath(env);
  if (!databasePath || !existsSync(databasePath)) return MEDIA_PROVIDERS_WITHOUT_CATALOG;
  return yield* Effect.try({
    try: () => readOpenCodeDatabase(databasePath, (database) => readCatalogMediaProviders(database, databasePath)),
    catch: (cause) => new OpenCodeUsageFailed({ cause }),
  }).pipe(Effect.orElseSucceed(() => MEDIA_PROVIDERS_WITHOUT_CATALOG));
});

function hasMediaKeyVariable(env: NodeJS.ProcessEnv, media: OpenCodeMediaProviders): boolean {
  return Object.entries(env).some(([name, value]) => {
    const variable = name.toUpperCase();
    return variable.endsWith("_API_KEY") && media.paysForMediaKey(variable) && Boolean(value?.trim());
  });
}

export const hasOpenCodeMediaSignIn = Effect.fn("OpenCode.hasMediaSignIn")(function* (
  env: NodeJS.ProcessEnv,
  media: OpenCodeMediaProviders,
) {
  if (hasMediaKeyVariable(env, media)) return true;
  if ((yield* readAuthFileProviders(env)).some(media.paysForMedia)) return true;
  return (yield* readStoredCredentialProviders(env)).some(media.paysForMedia);
});

const RefusedTurn = Schema.Struct({
  error: Schema.Struct({ type: Schema.Literal("provider.auth"), status: Schema.Finite }),
});

export const readOpenCodeRefusalStatus = Effect.fn("OpenCode.readRefusalStatus")(function* (
  sessionId: string,
  env: NodeJS.ProcessEnv,
) {
  const databasePath = openCodeDatabasePath(env);
  if (!databasePath) return null;
  const row = yield* Effect.try({
    try: () =>
      readOpenCodeDatabase(databasePath, (database) =>
        database
          .prepare("SELECT data FROM session_message WHERE session_id = ? ORDER BY seq DESC LIMIT 1")
          .get(sessionId),
      ),
    catch: (cause) => new OpenCodeUsageFailed({ cause }),
  }).pipe(Effect.orElseSucceed(() => undefined));
  const refused = Schema.decodeUnknownOption(Schema.fromJsonString(RefusedTurn))(row?.data);
  return Option.isSome(refused) ? refused.value.error.status : null;
});

interface AuthFileApiKey {
  readonly key: string;
  readonly servedByConsole: boolean;
}

function authFileApiKey(
  file: typeof AuthFile.Type | undefined,
  integration: "opencode" | "opencode-go",
): AuthFileApiKey | undefined {
  const entry = file?.[integration];
  const decoded = Schema.decodeUnknownOption(AuthFileKey)(entry);
  if (Option.isNone(decoded)) return undefined;
  return {
    key: decoded.value.key,
    servedByConsole: servedByOpenCodeConsole(getRecord(entry, "metadata")?.server),
  };
}

function servedByOpenCodeConsole(server: unknown): boolean {
  if (typeof server !== "string") return true;
  const url = URL.parse(server);
  return url !== null && `${url.origin}${url.pathname.replace(/\/+$/u, "")}` === OPENCODE_CONSOLE_URL;
}

function newestStoredCredential(databasePath: string, integration: string) {
  const row = readOpenCodeDatabase(databasePath, (database) =>
    database
      .prepare(
        `SELECT value FROM credential
         WHERE integration_id = ? AND active IS NOT 0
         ORDER BY active DESC, time_created DESC, id DESC LIMIT 1`,
      )
      .get(integration),
  );
  return Schema.decodeUnknownOption(Schema.fromJsonString(StoredCredential))(row?.value);
}

function signInExpired(expires: number, now: number): boolean {
  return expires !== 0 && expires <= now;
}

function usageCredential(stored: StoredCredential, now: number): GoUsageCredential | undefined {
  if (stored.type === "key") return keyCredential(stored.key.trim());
  const orgID = stored.metadata?.orgID;
  const workspace = typeof orgID === "string" ? orgID.trim() : "";
  const token = stored.access.trim();
  if (!token || !workspace || signInExpired(stored.expires, now)) return undefined;
  return { token, workspace };
}

export const readOpenCodeStoredKey = Effect.fn("OpenCode.readStoredKey")(function* (
  integration: string,
  env: NodeJS.ProcessEnv,
) {
  const databasePath = openCodeDatabasePath(env);
  if (!databasePath) return null;
  return yield* Effect.try({
    try: () => {
      const stored = newestStoredCredential(databasePath, integration);
      return Option.isSome(stored) && stored.value.type === "key" ? stored.value.key.trim() || null : null;
    },
    catch: (cause) => new OpenCodeUsageFailed({ cause }),
  }).pipe(Effect.orElseSucceed(() => null));
});

const readConsoleServedCredential = Effect.fn("OpenCode.readConsoleServedCredential")(function* (
  databasePath: string,
  integration: "opencode" | typeof OPENCODE_GO_PROVIDER,
) {
  return yield* Effect.try({
    try: () => {
      const stored = newestStoredCredential(databasePath, integration);
      if (Option.isNone(stored) || !servedByOpenCodeConsole(stored.value.metadata?.server)) return undefined;
      return usageCredential(stored.value, Date.now());
    },
    catch: (cause) => new OpenCodeUsageFailed({ cause }),
  }).pipe(Effect.orElseSucceed(() => undefined));
});

function goUsageHeaders(credential: GoUsageCredential): Record<string, string> {
  const authorization = { Authorization: `Bearer ${credential.token}` };
  return credential.workspace ? { ...authorization, "x-opencode-org-id": credential.workspace } : authorization;
}

const readGoUsage = Effect.fn("OpenCode.readGoUsageWithKey")(function* (credential: GoUsageCredential) {
  return yield* Effect.acquireUseRelease(
    Effect.sync(() => new AbortController()),
    (controller) =>
      Effect.gen(function* () {
        const response = yield* Effect.tryPromise({
          try: () =>
            fetch(OPENCODE_GO_USAGE_URL, {
              headers: goUsageHeaders(credential),
              signal: AbortSignal.any([controller.signal, AbortSignal.timeout(OPENCODE_GO_USAGE_TIMEOUT_MS)]),
            }),
          catch: (cause) => new OpenCodeUsageFailed({ cause }),
        });
        if (response.status === 401 || response.status === 403) return null;
        if (!response.ok)
          return yield* new OpenCodeUsageFailed({
            cause: new Error(`OpenCode Go usage returned HTTP ${response.status}.`),
          });
        const body = yield* Effect.tryPromise({
          try: (): Promise<unknown> => response.json(),
          catch: (cause) => new OpenCodeUsageFailed({ cause }),
        });
        return openCodeGoRateLimits(body);
      }),
    (controller) => Effect.sync(() => controller.abort()),
  );
});

const UsageWindow = Schema.Struct({ percent: Schema.Finite, resetsAt: Schema.NullOr(Schema.String) });

function openCodeGoRateLimits(value: unknown): AccountRateLimitsReadResult {
  const usage = getRecord(value, "usage");
  const rolling = usageWindow(getRecord(usage, "rolling"), ROLLING_WINDOW_MINS);
  const weekly = usageWindow(getRecord(usage, "weekly"), WEEKLY_WINDOW_MINS);
  const monthly = usageWindow(getRecord(usage, "monthly"), MONTHLY_WINDOW_MINS);
  const secondary = weekly && monthly ? bindingWindow(weekly, monthly) : (weekly ?? monthly);
  if (!rolling && !secondary) return NO_USAGE;
  const tertiary = weekly && monthly ? (secondary === weekly ? monthly : weekly) : undefined;
  return {
    rateLimits: { limitId: "opencode", primary: rolling, secondary },
    ...(tertiary ? { tertiary } : {}),
    rateLimitsByLimitId: null,
  };
}

function usageWindow(
  window: DynamicRecord | null,
  windowDurationMins: number,
): (AccountRateLimitWindowResult & { usedPercent: number }) | null {
  if (!window) return null;
  const decoded = Schema.decodeUnknownOption(UsageWindow)({
    percent: window.percent,
    resetsAt: getString(window, "resetsAt"),
  });
  if (Option.isNone(decoded)) return null;
  const resetsAt = Date.parse(decoded.value.resetsAt ?? "");
  return {
    usedPercent: Math.max(0, Math.min(100, decoded.value.percent)),
    windowDurationMins,
    resetsAt: Number.isFinite(resetsAt) ? resetsAt / 1_000 : null,
  };
}
