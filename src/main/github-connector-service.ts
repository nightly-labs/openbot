import { randomBytes } from "node:crypto";
import { chmod, lstat, mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import {
  GITHUB_CONNECTOR_MCP_SERVER_ID,
  GITHUB_CONNECTOR_MCP_SERVER_NAME,
  GITHUB_CONNECTOR_MCP_SERVER_URL,
  type GitHubConnectorAccount,
  type GitHubConnectorRepositories,
  type GitHubConnectorRepository,
  type GitHubConnectorState,
  type GitHubConnectorStatus,
  MAX_GITHUB_CONNECTOR_ACCOUNTS,
  type McpServerConfig,
  type WorkflowGitHubCatalog,
} from "@openbot/contracts/ipc";
import { GITHUB_ROUTE_EVENTS } from "@openbot/contracts/signal-protocol/github-route";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger, redactText, registerSecretValue, toLogValue } from "@openbot/logging";
import { Deferred, Effect, Exit, type Layer, Result, Scope, Semaphore } from "effect";
import { z } from "zod";
import { writeFileAtomically } from "../backend/atomic-json-file";
import { isMissingFileError } from "../backend/file-errors";
import type { AgentGitConfigForm } from "../backend/provider-drivers";
import { GitHubBotTokens } from "./github-bot-tokens";
import type { GitHubAppConfig } from "./github-connector-config";
import type { GitHubConnectorRecord, GitHubConnectorStore } from "./github-connector-store";
import {
  GITHUB_REQUEST_TIMEOUT_MS,
  type GitHubDeviceCode,
  GitHubDeviceFlowError,
  type GitHubFetch,
  type GitHubTokenSet,
  githubUnreachable,
  pollGitHubDeviceToken,
  refreshGitHubToken,
  requestGitHubDeviceCode,
} from "./github-device-flow";
import { GitHubOperationError, GitHubPlatform, githubCall, toGitHubOperationError } from "./github-effects";
import { GitHubMcpProxy } from "./github-mcp-proxy";

const logger = createOpenBotLogger("github-connector");

const REFRESH_MARGIN_MS = 10 * 60_000;
const REFRESH_CHECK_MS = 60_000;
const GIT_CREDENTIAL_KEY = "credential.https://github.com.helper";
const GIT_USE_HTTP_PATH_KEY = "credential.https://github.com.useHttpPath";
const githubUserSchema = z.object({
  login: z.string().min(1),
  id: z.number(),
  avatar_url: z.string().nullish(),
});
const GITHUB_PAGE_SIZE = 100;
const MAX_LISTED_REPOSITORIES = 500;
const PUBLIC_REPOSITORIES_CACHE_MS = 60_000;
const githubInstallationsSchema = z.object({
  installations: z.array(z.object({ id: z.number(), events: z.array(z.string()).optional() })),
});

interface InstallationRepository extends GitHubConnectorRepository {
  events: boolean;
}
const githubRepositoriesSchema = z.object({
  total_count: z.number(),
  repositories: z.array(z.object({ full_name: z.string().min(1), private: z.boolean() })),
});
const publicRepositoriesSchema = z.object({
  repositories: z.array(z.object({ installationId: z.number(), fullName: z.string().min(1) })),
});

export interface GitHubConnectorServiceOptions {
  app: GitHubAppConfig | null;
  store: GitHubConnectorStore;
  toolDirectory: string;
  apiUrl: string;
  openExternal: (url: string) => Promise<void>;
  fetch?: GitHubFetch;
  now?: () => number;
}

interface PendingSignIn {
  controller: AbortController;
  device: GitHubDeviceCode | null;
}

interface AccountRuntime {
  readonly botTokens: GitHubBotTokens;
  refreshing: Deferred.Deferred<GitHubConnectorRecord | null, GitHubOperationError> | null;
  renewing: Deferred.Deferred<void, GitHubOperationError> | null;
  refreshFailures: number;
  lastRefreshFailure: unknown;
  listedRepositories: string | null;
}

type PublicRepositories = z.infer<typeof publicRepositoriesSchema>["repositories"];

export class GitHubConnectorService {
  readonly #app: GitHubAppConfig | null;
  readonly #store: GitHubConnectorStore;
  readonly #toolDirectory: string;
  readonly #platform: Layer.Layer<GitHubPlatform>;
  readonly #scope = Scope.makeUnsafe();
  readonly #operations = new Set<Deferred.Deferred<void>>();
  readonly #fetch: GitHubFetch;
  readonly #apiUrl: string;
  readonly #now: () => number;
  readonly #statusListeners = new Set<(status: GitHubConnectorStatus) => void>();
  readonly #accessListeners = new Set<() => void>();
  readonly #runtimes = new Map<number, AccountRuntime>();
  readonly #expired = new Set<number>();
  #pending: PendingSignIn | null = null;
  #error: string | null = null;
  #refreshCheck: ReturnType<typeof setInterval> | null = null;
  #generation = 0;
  #disposed = false;
  #disposal: Deferred.Deferred<void, GitHubOperationError> | null = null;
  #queue = Semaphore.makeUnsafe(1);
  #agentAccess = false;
  #repositoriesWritten: string | null = null;
  #ownersWritten: string | null = null;
  #mcpProxy: GitHubMcpProxy | null = null;
  #mcpProxySecret = randomBytes(32).toString("base64url");
  readonly #publicRepositoriesCache = new Map<string, { at: number; repositories: PublicRepositories }>();

  constructor(options: GitHubConnectorServiceOptions) {
    this.#app = options.app;
    this.#store = options.store;
    this.#toolDirectory = options.toolDirectory;
    this.#fetch = options.fetch ?? ((url, init) => fetch(url, init));
    this.#platform = GitHubPlatform.layer(this.#fetch, options.openExternal);
    this.#now = options.now ?? Date.now;
    this.#apiUrl = options.apiUrl;
    registerSecretValue(this.#mcpProxySecret);
  }

  #owned<A>(operation: Effect.Effect<A, GitHubOperationError, GitHubPlatform>): Effect.Effect<A, GitHubOperationError> {
    return Effect.suspend(() => {
      const done = Deferred.makeUnsafe<void>();
      this.#operations.add(done);
      return operation.pipe(
        Effect.provide(this.#platform),
        Effect.ensuring(
          Effect.gen({ self: this }, function* () {
            this.#operations.delete(done);
            yield* Deferred.succeed(done, undefined);
          }),
        ),
      );
    });
  }

  readonly load = Effect.fn("GitHubConnector.load")(
    function* (this: GitHubConnectorService): Effect.fn.Return<void, GitHubOperationError, GitHubPlatform> {
      const error = yield* this.#store.load();
      if (error) logger.warn("The GitHub connection file could not be read.", { cause: toLogValue(error) });
      const records = this.#store.read();
      if (this.#app) yield* this.#startMcpProxyEffect(records[0] ?? null);
      yield* this.#serialize(() =>
        Effect.gen({ self: this }, function* () {
          if (!records.length || !this.#app) {
            yield* this.#removeToolFiles();
            return;
          }
          for (const record of records) {
            registerTokenSecrets(record);
            if (!this.#canRefresh(record) && this.#accessTokenExpired(record)) this.#expired.add(record.userId);
          }
          yield* this.#syncToolFilesEffect();
        }),
      );
      this.#agentAccess = this.#agentConnected();
      if (!this.#app || this.#disposed) return;
      this.#refreshCheck = setInterval(() => {
        void Effect.runPromise(this.#owned(this.#checkRefresh()).pipe(Effect.catch(() => Effect.void)));
      }, REFRESH_CHECK_MS);
      this.#refreshCheck.unref?.();
      yield* this.#checkRefresh();
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  status(): GitHubConnectorStatus {
    const records = this.#app ? this.#store.read() : [];
    const shown = this.#connectedRecords()[0] ?? records[0] ?? null;
    const device = this.#pending?.device ?? null;
    return {
      available: this.#app !== null,
      state: this.#state(),
      login: shown?.login ?? null,
      avatarUrl: shown?.avatarUrl ?? null,
      userCode: device?.userCode ?? null,
      verificationUri: device?.verificationUri ?? null,
      error: this.#error,
      accounts: records.map(
        (record): GitHubConnectorAccount => ({
          login: record.login,
          avatarUrl: record.avatarUrl,
          state: this.#expired.has(record.userId) ? "expired" : "connected",
        }),
      ),
    };
  }

  onChanged(listener: (status: GitHubConnectorStatus) => void): () => void {
    this.#statusListeners.add(listener);
    return () => this.#statusListeners.delete(listener);
  }

  onAgentAccessChanged(listener: () => void): () => void {
    this.#accessListeners.add(listener);
    return () => this.#accessListeners.delete(listener);
  }

  readonly connect = Effect.fn("GitHubConnector.connect")(
    function* (
      this: GitHubConnectorService,
      opensPage: boolean,
    ): Effect.fn.Return<GitHubConnectorStatus, GitHubOperationError, GitHubPlatform> {
      const app = this.#app;
      if (!app)
        return yield* new GitHubOperationError({ cause: new Error(sourceText("error.connector.githubUnavailable")) });
      this.#pending?.controller.abort();
      const pending: PendingSignIn = { controller: new AbortController(), device: null };
      this.#pending = pending;
      this.#error = null;
      this.#emitStatus();
      const attempt0 = yield* Effect.gen({ self: this }, function* () {
        return yield* requestGitHubDeviceCode({
          clientId: app.clientId,
          fetch: this.#fetch,
          now: this.#now,
          signal: pending.controller.signal,
        });
      }).pipe(Effect.result);
      if (Result.isFailure(attempt0)) {
        const error = attempt0.failure.cause;
        if (this.#pending === pending && !pending.controller.signal.aborted) this.#fail(pending, error);
        return this.status();
      }
      pending.device = attempt0.success;
      if (this.#pending !== pending) return this.status();
      this.#emitStatus();
      if (opensPage) yield* Effect.forkIn(this.openVerification(), this.#scope);
      yield* Effect.forkIn(this.#owned(this.#finishSignIn(app, pending, pending.device)), this.#scope);
      return this.status();
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  cancel(): GitHubConnectorStatus {
    this.#pending?.controller.abort();
    this.#pending = null;
    this.#error = null;
    this.#emitStatus();
    return this.status();
  }

  readonly disconnect = Effect.fn("GitHubConnector.disconnect")(
    function* (
      this: GitHubConnectorService,
      opensPage: boolean,
    ): Effect.fn.Return<GitHubConnectorStatus, GitHubOperationError, GitHubPlatform> {
      this.#pending?.controller.abort();
      this.#pending = null;
      this.#generation += 1;
      const hadRecord = this.#store.read().length > 0;
      yield* this.#serialize(() =>
        Effect.gen({ self: this }, function* () {
          yield* this.#store.clear();
          for (const runtime of this.#runtimes.values()) runtime.botTokens.clear();
          this.#runtimes.clear();
          this.#expired.clear();
          if (this.#mcpProxy) yield* this.#mcpProxy.retain(new Set());
          yield* this.#removeToolFiles();
        }),
      );
      this.#error = null;
      this.#emitStatus();
      this.#syncAgentAccess();
      const { revokeUrl } = this.pages();
      if (hadRecord && revokeUrl && opensPage) yield* Effect.forkIn(this.#owned(this.#open(revokeUrl)), this.#scope);
      return this.status();
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  readonly disconnectAccount = Effect.fn("GitHubConnector.disconnectAccount")(
    function* (
      this: GitHubConnectorService,
      login: string,
      opensPage: boolean,
    ): Effect.fn.Return<GitHubConnectorStatus, GitHubOperationError, GitHubPlatform> {
      const records = this.#store.read();
      const target = records.find((record) => sameLogin(record.login, login));
      if (!target) return this.status();
      if (records.every((record) => record.userId === target.userId)) return yield* this.disconnect(opensPage);
      yield* this.#serialize(() =>
        Effect.gen({ self: this }, function* () {
          yield* this.#writeRecordsEffect(this.#store.read().filter((record) => record.userId !== target.userId));
          this.#runtimes.get(target.userId)?.botTokens.clear();
          this.#runtimes.delete(target.userId);
          this.#expired.delete(target.userId);
          yield* this.#syncToolFilesEffect();
        }),
      );
      yield* this.#retainProxyTokens();
      if (this.#state() !== "expired") this.#error = null;
      this.#emitStatus();
      this.#syncAgentAccess();
      const { revokeUrl } = this.pages();
      if (revokeUrl && opensPage) yield* Effect.forkIn(this.#owned(this.#open(revokeUrl)), this.#scope);
      return this.status();
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  readonly openVerification = Effect.fn("GitHubConnector.openVerification")(
    function* (this: GitHubConnectorService): Effect.fn.Return<void, GitHubOperationError, GitHubPlatform> {
      const uri = this.#pending?.device?.verificationUri;
      if (uri) yield* this.#open(uri);
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  readonly repositories = Effect.fn("GitHubConnector.repositories")(
    function* (
      this: GitHubConnectorService,
    ): Effect.fn.Return<GitHubConnectorRepositories, GitHubOperationError, GitHubPlatform> {
      const listed = yield* this.#accountRepositories();
      if (!listed.length) return { repositories: [], total: 0 };
      yield* this.#checkRefresh();
      let changed = false;
      for (const { userId, repositories } of listed) {
        const runtime = this.#runtimes.get(userId);
        if (!runtime || !listedRepositoriesChanged(runtime, repositories)) continue;
        runtime.botTokens.invalidate();
        changed = true;
      }
      if (changed) yield* this.#checkRefresh();
      const { repositories, total } = mergeRepositories(listed);
      return {
        repositories: repositories.map((repository) => ({
          fullName: repository.fullName,
          private: repository.private,
        })),
        total,
      };
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  readonly workflowCatalog = Effect.fn("GitHubConnector.workflowCatalog")(
    function* (
      this: GitHubConnectorService,
    ): Effect.fn.Return<WorkflowGitHubCatalog, GitHubOperationError, GitHubPlatform> {
      if (!this.#agentConnected()) return { connected: false, repositories: [] };
      yield* this.#renewDueBotTokens();
      const listed = yield* this.#accountRepositories();
      if (!listed.length) return { connected: false, repositories: [] };
      const { repositories } = mergeRepositories(listed);
      return {
        connected: true,
        repositories: repositories.map((repository) => {
          const [owner = "", name = ""] = repository.fullName.split("/");
          return {
            fullName: repository.fullName,
            private: repository.private,
            canWrite: this.#botTokenFor(owner, name) !== null,
            events: repository.events,
          };
        }),
      };
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  readonly #accountRepositories = Effect.fn("GitHubConnector.accountRepositories")(function* (
    this: GitHubConnectorService,
  ): Effect.fn.Return<AccountRepositories[], GitHubOperationError, GitHubPlatform> {
    const results = yield* Effect.forEach(
      this.#connectedRecords(),
      (record) =>
        Effect.gen({ self: this }, function* () {
          const token = yield* this.#connectedAccessTokenFor(record.userId);
          if (!token) return null;
          const listed = yield* this.#installationRepositories(token);
          return { userId: record.userId, ...listed };
        }).pipe(Effect.result),
      { concurrency: "unbounded" },
    );
    const listed = results.flatMap((result) => (Result.isSuccess(result) && result.success ? [result.success] : []));
    const failure = results.find(Result.isFailure);
    if (!listed.length && failure) return yield* failure.failure;
    return listed;
  });

  pages(): { installUrl: string | null; revokeUrl: string | null } {
    const app = this.#app;
    if (!app) return { installUrl: null, revokeUrl: null };
    return {
      installUrl: `https://github.com/apps/${app.slug}/installations/new`,
      revokeUrl: `https://github.com/settings/connections/applications/${encodeURIComponent(app.clientId)}`,
    };
  }

  readonly openInstall = Effect.fn("GitHubConnector.openInstall")(
    function* (this: GitHubConnectorService): Effect.fn.Return<void, GitHubOperationError, GitHubPlatform> {
      const { installUrl } = this.pages();
      if (installUrl) yield* this.#open(installUrl);
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  readonly accessToken = Effect.fn("GitHubConnector.accessToken")(
    function* (this: GitHubConnectorService): Effect.fn.Return<string | null, GitHubOperationError, GitHubPlatform> {
      const primary = this.#connectedRecords()[0];
      return primary ? yield* this.#accessTokenFor(primary.userId) : null;
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  readonly accessTokens = Effect.fn("GitHubConnector.accessTokens")(
    function* (this: GitHubConnectorService): Effect.fn.Return<string[], GitHubOperationError, GitHubPlatform> {
      const tokens = yield* Effect.forEach(
        this.#connectedRecords(),
        (record) => this.#accessTokenFor(record.userId).pipe(Effect.orElseSucceed(() => null)),
        { concurrency: "unbounded" },
      );
      return tokens.filter((token) => token !== null);
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  readonly #accessTokenFor = Effect.fn("GitHubConnector.accessTokenFor")(function* (
    this: GitHubConnectorService,
    userId: number,
  ): Effect.fn.Return<string | null, GitHubOperationError, GitHubPlatform> {
    const record = this.#record(userId);
    if (!record || !this.#accountConnected(userId)) return null;
    if (!this.#needsRefresh(record)) return record.accessToken;
    const current = (yield* this.#refresh(userId)) ?? this.#record(userId);
    return current && this.#accountConnected(userId) && !this.#accessTokenExpired(current) ? current.accessToken : null;
  });

  readonly #connectedAccessTokenFor = Effect.fn("GitHubConnector.connectedAccessToken")(function* (
    this: GitHubConnectorService,
    userId: number,
  ): Effect.fn.Return<string | null, GitHubOperationError, GitHubPlatform> {
    const token = yield* this.#accessTokenFor(userId);
    if (token || !this.#accountConnected(userId)) return token;
    return yield* new GitHubOperationError({
      cause:
        this.#runtimes.get(userId)?.lastRefreshFailure ??
        new GitHubDeviceFlowError("unreachable", sourceText("error.connector.githubOffline")),
    });
  });

  readonly repositoryTokens = Effect.fn("GitHubConnector.repositoryTokens")(
    function* (
      this: GitHubConnectorService,
      fullName: string,
    ): Effect.fn.Return<{ user: string; bot: string | null } | null, GitHubOperationError, GitHubPlatform> {
      yield* this.#renewDueBotTokens();
      const [owner = "", name = ""] = fullName.split("/");
      const account = this.#accountFor(owner, name);
      if (!account) return null;
      const user = yield* this.#accessTokenFor(account.userId);
      if (!user) return null;
      return { user, bot: this.#runtimes.get(account.userId)?.botTokens.forRepository(owner, name) ?? null };
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  readonly mcpAuthorization = Effect.fn("GitHubConnector.mcpAuthorization")(
    function* (this: GitHubConnectorService): Effect.fn.Return<string | null, GitHubOperationError, GitHubPlatform> {
      if (!this.#agentConnected()) return null;
      return this.#mcpProxy ? this.#mcpProxySecret : yield* this.accessToken();
    },
    (operation) => this.#owned(operation),
  ).bind(this);

  mcpServer(): McpServerConfig | null {
    if (!this.#agentConnected()) return null;
    return {
      id: GITHUB_CONNECTOR_MCP_SERVER_ID,
      name: GITHUB_CONNECTOR_MCP_SERVER_NAME,
      transport: "http",
      enabled: true,
      command: "",
      args: [],
      env: [],
      envPassthrough: [],
      workingDirectory: "",
      url: this.#mcpProxy?.url() ?? GITHUB_CONNECTOR_MCP_SERVER_URL,
      headers: [],
    };
  }

  agentEnvironment(
    inherited: NodeJS.ProcessEnv = process.env,
    gitConfig: AgentGitConfigForm = "parameters",
  ): Record<string, string> {
    if (!this.#agentConnected()) return {};
    const tokenFile = shellQuote(this.#credentialFile().replaceAll("\\", "/"));
    const repositoriesFile = shellQuote(this.#repositoriesFile().replaceAll("\\", "/"));
    const ownersFile = shellQuote(this.#ownersFile().replaceAll("\\", "/"));
    const inheritedGitConfig = inherited.GIT_CONFIG_PARAMETERS;
    const first = gitConfigCount(inherited.GIT_CONFIG_COUNT);
    const ownGhConfig =
      inherited.GH_CONFIG_DIR === undefined
        ? "unset GH_CONFIG_DIR"
        : `GH_CONFIG_DIR=${shellQuote(inherited.GH_CONFIG_DIR)}; export GH_CONFIG_DIR`;
    const ownGitConfig =
      gitConfig === "count"
        ? `GIT_CONFIG_COUNT=${first}; export GIT_CONFIG_COUNT`
        : ownGitConfigParameters(inheritedGitConfig);
    const helper = [
      '!f() { test "$1" = get || exit 0; p=; s=; h=; u=',
      "while IFS='=' read -r k v; do case $k in (path) p=$v;; (protocol) s=$v;; (host) h=$v;; (username) u=$v;; esac; done",
      `t=; test -n "$p" && t=$(awk -F '\\t' -v r="$p" 'BEGIN { sub(/\\/+$/, "", r); sub(/\\.git$/, "", r) } tolower($1) == tolower(r) { print $2; exit }' ${repositoriesFile} 2>/dev/null)`,
      `test -n "$t" || { o=$({ printf 'protocol=%s\\nhost=%s\\n' "$s" "$h"; test -z "$p" || printf 'path=%s\\n' "$p"; test -z "$u" || printf 'username=%s\\n' "$u"; echo; } | (${ownGhConfig}; ${ownGitConfig}; GIT_ASKPASS= SSH_ASKPASS= GIT_TERMINAL_PROMPT=0 GCM_INTERACTIVE=never exec git credential fill) 2>/dev/null) || o=`,
      "c=$(printf '%s\\n' \"$o\" | while IFS= read -r l; do case $l in (username=?*|password=?*) printf '%s\\n' \"$l\";; esac; done)",
      "case $c in (*password=*) printf '%s\\n' \"$c\"; exit 0;; esac; }",
      `test -n "$t" || { test -z "$p" || t=$(awk -F '\\t' -v r="\${p%%/*}" 'tolower($1) == tolower(r) { print $2; exit }' ${ownersFile} 2>/dev/null); }`,
      "echo username=x-access-token; printf 'password='",
      `if test -n "$t"; then printf '%s' "$t"; else cat ${tokenFile}; fi; echo; }; f`,
    ].join("; ");
    const settings: readonly (readonly [string, string])[] = [
      [GIT_CREDENTIAL_KEY, ""],
      [GIT_CREDENTIAL_KEY, helper],
      [GIT_USE_HTTP_PATH_KEY, "true"],
    ];
    if (gitConfig === "count")
      return {
        GH_CONFIG_DIR: this.#ghConfigDirectory(),
        GIT_CONFIG_COUNT: String(first + settings.length),
        ...Object.fromEntries(
          settings.flatMap(([key, value], offset) => [
            [`GIT_CONFIG_KEY_${first + offset}`, key],
            [`GIT_CONFIG_VALUE_${first + offset}`, value],
          ]),
        ),
      };
    return {
      GH_CONFIG_DIR: this.#ghConfigDirectory(),
      GIT_CONFIG_PARAMETERS: [
        ...(inheritedGitConfig ? [inheritedGitConfig] : []),
        ...settings.map(([key, value]) => gitConfigParameter(key, value)),
      ].join(" "),
    };
  }

  readonly dispose = Effect.fn("GitHubConnector.disposeOwned")(function* (this: GitHubConnectorService) {
    if (this.#disposal) return yield* Deferred.await(this.#disposal);
    const done = Deferred.makeUnsafe<void, GitHubOperationError>();
    this.#disposal = done;
    return yield* this.#disposeWork().pipe(
      Effect.provide(this.#platform),
      Effect.ensuring(
        Effect.gen({ self: this }, function* () {
          yield* Scope.close(this.#scope, Exit.void);
          while (this.#operations.size)
            yield* Effect.forEach([...this.#operations], Deferred.await, { concurrency: "unbounded" });
        }),
      ),
      Effect.onExit((exit) => Deferred.done(done, exit)),
    );
  }).bind(this);
  readonly #disposeWork = Effect.fn("GitHubConnector.dispose")(function* (
    this: GitHubConnectorService,
  ): Effect.fn.Return<void, GitHubOperationError, GitHubPlatform> {
    this.#disposed = true;
    this.#generation += 1;
    this.#pending?.controller.abort();
    this.#pending = null;
    if (this.#refreshCheck) clearInterval(this.#refreshCheck);
    this.#refreshCheck = null;
    this.#statusListeners.clear();
    this.#accessListeners.clear();
    for (const runtime of this.#runtimes.values()) runtime.botTokens.clear();
    const proxy = this.#mcpProxy;
    if (proxy) yield* proxy.stop();
    yield* this.#serialize(() => this.#removeToolFiles());
  });

  #record(userId: number): GitHubConnectorRecord | null {
    return this.#store.read().find((record) => record.userId === userId) ?? null;
  }

  #accountConnected(userId: number): boolean {
    return this.#app !== null && !this.#expired.has(userId) && this.#record(userId) !== null;
  }

  #connectedRecords(): GitHubConnectorRecord[] {
    if (!this.#app) return [];
    return this.#store.read().filter((record) => !this.#expired.has(record.userId));
  }

  #agentConnected(): boolean {
    return this.#connectedRecords().length > 0;
  }

  #runtime(userId: number): AccountRuntime {
    const existing = this.#runtimes.get(userId);
    if (existing) return existing;
    const runtime: AccountRuntime = {
      botTokens: new GitHubBotTokens({ apiUrl: this.#apiUrl, fetch: this.#fetch, now: this.#now }),
      refreshing: null,
      renewing: null,
      refreshFailures: 0,
      lastRefreshFailure: null,
      listedRepositories: null,
    };
    this.#runtimes.set(userId, runtime);
    return runtime;
  }

  #accountFor(owner: string, name: string): GitHubConnectorRecord | null {
    const connected = this.#connectedRecords();
    const botTokens = (record: GitHubConnectorRecord) => this.#runtimes.get(record.userId)?.botTokens;
    return (
      connected.find((record) => botTokens(record)?.forRepository(owner, name)) ??
      connected.find((record) => sameLogin(record.login, owner)) ??
      connected.find((record) => botTokens(record)?.reachesOwner(owner)) ??
      connected[0] ??
      null
    );
  }

  #botTokenFor(owner: string, name: string): string | null {
    for (const record of this.#connectedRecords()) {
      const token = this.#runtimes.get(record.userId)?.botTokens.forRepository(owner, name);
      if (token) return token;
    }
    return null;
  }

  #repositoryToken(owner: string, name: string): string | null {
    const bot = this.#botTokenFor(owner, name);
    if (bot) return bot;
    const account = this.#accountFor(owner, name);
    if (!account || account.userId === this.#connectedRecords()[0]?.userId) return null;
    return this.#accessTokenExpired(account) ? null : account.accessToken;
  }

  #state(): GitHubConnectorState {
    if (!this.#app) return "disconnected";
    if (this.#pending) return "pending";
    if (!this.#store.read().length) return "disconnected";
    return this.#agentConnected() ? "connected" : "expired";
  }

  readonly #finishSignIn = Effect.fn("GitHubConnector.finishSignIn")(function* (
    this: GitHubConnectorService,
    app: GitHubAppConfig,
    pending: PendingSignIn,
    device: GitHubDeviceCode,
  ): Effect.fn.Return<void, GitHubOperationError, GitHubPlatform> {
    return yield* Effect.gen({ self: this }, function* () {
      const tokens = yield* pollGitHubDeviceToken({
        clientId: app.clientId,
        device,
        fetch: this.#fetch,
        now: this.#now,
        signal: pending.controller.signal,
      });
      registerTokenSecrets(tokens);
      const user = yield* this.#readUserEffect(tokens.accessToken, pending.controller.signal);
      const record: GitHubConnectorRecord = { ...tokens, ...user, mcpProxy: this.#mcpProxySettings() };
      const committed = yield* this.#serialize(() =>
        Effect.gen({ self: this }, function* () {
          if (this.#pending !== pending || this.#disposed) return "stale";
          const records = this.#store.read();
          const known = records.some((existing) => existing.userId === record.userId);
          if (!known && records.length >= MAX_GITHUB_CONNECTOR_ACCOUNTS) return "full";
          yield* this.#writeRecordsEffect(
            known
              ? records.map((existing) => (existing.userId === record.userId ? record : existing))
              : [...records, record],
          );
          this.#pending = null;
          this.#expired.delete(record.userId);
          this.#error = null;
          this.#runtimes.get(record.userId)?.botTokens.clear();
          this.#runtimes.delete(record.userId);
          yield* this.#syncToolFilesEffect();
          return "committed";
        }),
      );
      if (committed === "full")
        return yield* new GitHubOperationError({
          cause: new GitHubDeviceFlowError(
            "unexpected",
            sourceText("error.connector.githubTooManyAccounts", { limit: MAX_GITHUB_CONNECTOR_ACCOUNTS }),
          ),
        });
      if (committed === "stale") return;
      this.#emitStatus();
      this.#syncAgentAccess();
      yield* this.#checkRefresh();
    }).pipe(
      Effect.catch(({ cause: error }) =>
        Effect.sync(() => {
          if (pending.controller.signal.aborted || this.#pending !== pending) return;
          this.#fail(pending, error);
        }),
      ),
    );
  });

  #fail(pending: PendingSignIn, error: unknown): void {
    pending.controller.abort();
    this.#pending = null;
    this.#error = redactText(error instanceof Error ? error.message : String(error));
    if (!(error instanceof GitHubDeviceFlowError)) {
      logger.warn("The GitHub sign-in failed.", { cause: toLogValue(error) });
    }
    this.#emitStatus();
  }

  readonly #readUserEffect = Effect.fn("GitHubConnector.readUser")(function* (
    this: GitHubConnectorService,
    accessToken: string,
    signal: AbortSignal,
  ): Effect.fn.Return<
    Pick<GitHubConnectorRecord, "login" | "userId" | "avatarUrl">,
    GitHubOperationError,
    GitHubPlatform
  > {
    const user = yield* this.#getGitHubEffect("https://api.github.com/user", accessToken, githubUserSchema, signal);
    return { login: user.login, userId: user.id, avatarUrl: user.avatar_url ?? null };
  });

  readonly #installationRepositories = Effect.fn("GitHubConnector.installationRepositories")(function* (
    this: GitHubConnectorService,
    token: string,
  ): Effect.fn.Return<{ repositories: InstallationRepository[]; total: number }, GitHubOperationError, GitHubPlatform> {
    const [{ installations }, publicRepositories] = yield* Effect.all(
      [
        this.#getGitHubEffect(
          `https://api.github.com/user/installations?per_page=${GITHUB_PAGE_SIZE}`,
          token,
          githubInstallationsSchema,
        ),
        this.#publicRepositories(token).pipe(Effect.orElseSucceed(() => [])),
      ],
      { concurrency: "unbounded" },
    );
    const repositories: InstallationRepository[] = [];
    const eventsByInstallation = new Map(
      installations.map((installation) => {
        const subscribed = installation.events ?? [];
        return [installation.id, GITHUB_ROUTE_EVENTS.every((event) => subscribed.includes(event))] as const;
      }),
    );
    let total = 0;
    for (const installation of installations) {
      const events = eventsByInstallation.get(installation.id) ?? false;
      for (let page = 1; ; page += 1) {
        const answer = yield* this.#getGitHubEffect(
          `https://api.github.com/user/installations/${installation.id}/repositories?per_page=${GITHUB_PAGE_SIZE}&page=${page}`,
          token,
          githubRepositoriesSchema,
        );
        if (page === 1) total += answer.total_count;
        for (const repository of answer.repositories) {
          repositories.push({ fullName: repository.full_name, private: repository.private, events });
        }
        const listedAll = page * GITHUB_PAGE_SIZE >= answer.total_count || answer.repositories.length === 0;
        if (listedAll || repositories.length >= MAX_LISTED_REPOSITORIES) break;
      }
      if (repositories.length >= MAX_LISTED_REPOSITORIES) break;
    }
    const listed = new Set(repositories.map((repository) => repository.fullName.toLowerCase()));
    for (const repository of publicRepositories) {
      if (repositories.length >= MAX_LISTED_REPOSITORIES) break;
      const events = eventsByInstallation.get(repository.installationId);
      if (events === undefined || listed.has(repository.fullName.toLowerCase())) continue;
      listed.add(repository.fullName.toLowerCase());
      repositories.push({ fullName: repository.fullName, private: false, events });
      total += 1;
    }
    repositories.sort(byFullName);
    return {
      repositories: repositories.slice(0, MAX_LISTED_REPOSITORIES),
      total: Math.max(total, repositories.length),
    };
  });

  readonly #publicRepositories = Effect.fn("GitHubConnector.publicRepositories")(function* (
    this: GitHubConnectorService,
    token: string,
  ): Effect.fn.Return<PublicRepositories, GitHubOperationError, GitHubPlatform> {
    const now = this.#now();
    for (const [cachedToken, entry] of this.#publicRepositoriesCache) {
      if (now - entry.at >= PUBLIC_REPOSITORIES_CACHE_MS) this.#publicRepositoriesCache.delete(cachedToken);
    }
    const cached = this.#publicRepositoriesCache.get(token);
    if (cached) return cached.repositories;
    const response = yield* GitHubPlatform.use((platform) =>
      platform.fetch(new URL("/v1/github/public-repositories", this.#apiUrl).toString(), {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
        signal: AbortSignal.timeout(GITHUB_REQUEST_TIMEOUT_MS),
      }),
    );
    if (!response.ok) {
      void response.body?.cancel();
      return [];
    }
    const answer = publicRepositoriesSchema.safeParse(yield* githubCall(() => response.json().catch(() => null)));
    if (!answer.success) return [];
    this.#publicRepositoriesCache.set(token, { at: this.#now(), repositories: answer.data.repositories });
    return answer.data.repositories;
  });

  readonly #canRead = Effect.fn("GitHubConnector.canRead")(
    function* (
      this: GitHubConnectorService,
      owner: string,
      name: string,
      signal: AbortSignal,
    ): Effect.fn.Return<boolean | null, GitHubOperationError, GitHubPlatform> {
      const account = this.#accountFor(owner, name);
      const token = account ? yield* this.#accessTokenFor(account.userId) : null;
      if (!token) return null;
      const response = yield* GitHubPlatform.use((platform) =>
        platform.fetch(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`, {
          signal: AbortSignal.any([signal, AbortSignal.timeout(GITHUB_REQUEST_TIMEOUT_MS)]),
          headers: githubApiHeaders(token),
        }),
      );
      void response.body?.cancel();
      if (response.status === 404) return false;
      return response.ok ? true : null;
    },
    (operation) => this.#owned(operation).pipe(Effect.catch(() => Effect.succeed(null))),
  ).bind(this);

  readonly #getGitHubEffect = Effect.fn("GitHubConnector.getGitHub")(function* <T>(
    this: GitHubConnectorService,
    url: string,
    accessToken: string,
    schema: z.ZodType<T>,
    signal?: AbortSignal,
  ): Effect.fn.Return<T, GitHubOperationError, GitHubPlatform> {
    const timeout = AbortSignal.timeout(GITHUB_REQUEST_TIMEOUT_MS);
    const attempt2 = yield* Effect.gen({ self: this }, function* () {
      return yield* GitHubPlatform.use((platform) =>
        platform.fetch(url, {
          signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
          headers: githubApiHeaders(accessToken),
        }),
      );
    }).pipe(Effect.result);
    if (Result.isFailure(attempt2)) {
      const cause = attempt2.failure.cause;
      if (signal?.aborted) return yield* new GitHubOperationError({ cause: signal.reason });
      return yield* new GitHubOperationError({ cause: githubUnreachable(cause) });
    }
    const response = attempt2.success;
    const answer = schema.safeParse(yield* githubCall(() => response.json().catch(() => null)));
    if (response.status === 401) yield* this.#refused(accessToken);
    if (!response.ok || !answer.success) {
      const path = new URL(url).pathname;
      return yield* new GitHubOperationError({
        cause: new GitHubDeviceFlowError(
          "unexpected",
          sourceText("error.connector.githubUnexpected", { detail: `${path} HTTP ${response.status}` }),
        ),
      });
    }
    return answer.data;
  });

  #needsRefresh(record: GitHubConnectorRecord): boolean {
    return record.accessTokenExpiresAt !== null && record.accessTokenExpiresAt - this.#now() < REFRESH_MARGIN_MS;
  }

  #accessTokenExpired(record: GitHubConnectorRecord): boolean {
    return record.accessTokenExpiresAt !== null && record.accessTokenExpiresAt <= this.#now();
  }

  #canRefresh(record: GitHubConnectorRecord): boolean {
    return (
      record.refreshToken !== null &&
      (record.refreshTokenExpiresAt === null || record.refreshTokenExpiresAt > this.#now())
    );
  }

  readonly #checkRefresh = Effect.fn("GitHubConnector.checkRefresh")(function* (this: GitHubConnectorService) {
    if (this.#disposed) return;
    for (const record of this.#connectedRecords()) {
      if (this.#needsRefresh(record)) yield* Effect.forkIn(this.#owned(this.#refresh(record.userId)), this.#scope);
      if (this.#runtime(record.userId).botTokens.due())
        yield* Effect.forkIn(this.#owned(this.#renewBotTokens(record.userId)), this.#scope);
    }
  });

  readonly #renewDueBotTokens = Effect.fn("GitHubConnector.renewDueBotTokens")(function* (
    this: GitHubConnectorService,
  ) {
    yield* Effect.forEach(
      this.#connectedRecords().filter((record) => this.#runtime(record.userId).botTokens.due()),
      (record) => this.#renewBotTokens(record.userId).pipe(Effect.catch(() => Effect.void)),
      { concurrency: "unbounded", discard: true },
    );
  });

  readonly #repositoryChanged = Effect.fn("GitHubConnector.repositoryChanged")(
    function* (
      this: GitHubConnectorService,
      repository: { owner: string; name: string } | null,
    ): Effect.fn.Return<void, GitHubOperationError, GitHubPlatform> {
      yield* Effect.forEach(
        this.#connectedRecords(),
        (record) =>
          Effect.gen({ self: this }, function* () {
            const runtime = this.#runtime(record.userId);
            const invalidation = runtime.botTokens.invalidate();
            const joinsEarlierRenewal = runtime.renewing !== null;
            yield* this.#renewBotTokens(record.userId).pipe(Effect.catch(() => Effect.void));
            if (this.#disposed || this.#runtimes.get(record.userId) !== runtime) return;
            if (joinsEarlierRenewal && !runtime.botTokens.renewedSince(invalidation))
              yield* this.#renewBotTokens(record.userId).pipe(Effect.catch(() => Effect.void));
            if (runtime.botTokens.renewedSince(invalidation) || !repository) return;
            runtime.botTokens.forget(repository.owner, repository.name);
            yield* this.#serialize(() =>
              this.#disposed || this.#runtimes.get(record.userId) !== runtime
                ? Effect.void
                : this.#writeRoutingFilesEffect(),
            );
          }),
        { concurrency: "unbounded", discard: true },
      );
    },
    (operation) => this.#owned(operation).pipe(Effect.catch(() => Effect.void)),
  ).bind(this);

  readonly #renewBotTokens = Effect.fn("GitHubConnector.renewBotTokensAdmission")(function* (
    this: GitHubConnectorService,
    userId: number,
  ) {
    const runtime = this.#runtime(userId);
    if (runtime.renewing) return yield* Deferred.await(runtime.renewing);
    const done = Deferred.makeUnsafe<void, GitHubOperationError>();
    runtime.renewing = done;
    return yield* this.#runBotTokenRenewal(userId, runtime).pipe(
      Effect.ensuring(
        Effect.sync(() => {
          if (runtime.renewing === done) runtime.renewing = null;
        }),
      ),
      Effect.onExit((exit) => Deferred.done(done, exit)),
    );
  });

  readonly #runBotTokenRenewal = Effect.fn("GitHubConnector.runBotTokenRenewal")(function* (
    this: GitHubConnectorService,
    userId: number,
    runtime: AccountRuntime,
  ): Effect.fn.Return<void, GitHubOperationError, GitHubPlatform> {
    const generation = this.#generation;
    const userToken = yield* this.#accessTokenFor(userId);
    if (!userToken) return;
    if (yield* runtime.botTokens.renew(userToken)) yield* this.#refused(userToken);
    const current = yield* this.#serialize(() =>
      Effect.gen({ self: this }, function* () {
        if (
          this.#disposed ||
          this.#generation !== generation ||
          this.#runtimes.get(userId) !== runtime ||
          !this.#accountConnected(userId)
        )
          return false;
        yield* this.#writeRoutingFilesEffect();
        return true;
      }),
    );
    if (current) yield* this.#retainProxyTokens();
  });

  readonly #retainProxyTokens = Effect.fn("GitHubConnector.retainProxyTokens")(function* (
    this: GitHubConnectorService,
  ) {
    if (!this.#mcpProxy) return;
    const connected = this.#connectedRecords();
    yield* this.#mcpProxy.retain(
      new Set([
        ...connected.map((record) => record.accessToken),
        ...connected.flatMap(
          (record) =>
            this.#runtimes
              .get(record.userId)
              ?.botTokens.entries()
              .map(([, token]) => token) ?? [],
        ),
      ]),
    );
  });

  readonly #refused = Effect.fn("GitHubConnector.refused")(function* (this: GitHubConnectorService, token: string) {
    const record = this.#store.read().find((candidate) => candidate.accessToken === token);
    if (this.#disposed || !record || !this.#accountConnected(record.userId)) return;
    yield* Effect.forkIn(this.#owned(this.#refresh(record.userId)), this.#scope);
  });

  readonly #refresh = Effect.fn("GitHubConnector.refreshAdmission")(function* (
    this: GitHubConnectorService,
    userId: number,
  ) {
    const runtime = this.#runtime(userId);
    if (runtime.refreshing) return yield* Deferred.await(runtime.refreshing);
    const done = Deferred.makeUnsafe<GitHubConnectorRecord | null, GitHubOperationError>();
    runtime.refreshing = done;
    return yield* this.#runRefresh(userId, runtime).pipe(
      Effect.onExit((exit) => Deferred.done(done, exit)),
      Effect.ensuring(
        Effect.sync(() => {
          if (runtime.refreshing === done) runtime.refreshing = null;
        }),
      ),
    );
  });

  readonly #runRefresh = Effect.fn("GitHubConnector.runRefresh")(function* (
    this: GitHubConnectorService,
    userId: number,
    runtime: AccountRuntime,
  ): Effect.fn.Return<GitHubConnectorRecord | null, GitHubOperationError, GitHubPlatform> {
    const generation = this.#generation;
    const record = this.#record(userId);
    const app = this.#app;
    if (!record || !app || this.#expired.has(userId)) return null;
    const current = () => {
      const latest = this.#record(userId);
      return (
        !this.#disposed &&
        this.#generation === generation &&
        latest?.accessToken === record.accessToken &&
        latest.refreshToken === record.refreshToken
      );
    };
    return yield* Effect.gen({ self: this }, function* () {
      if (!record.refreshToken || !this.#canRefresh(record)) {
        yield* this.#serialize(() =>
          Effect.gen({ self: this }, function* () {
            if (current()) yield* this.#expireEffect(userId);
          }),
        );
        return null;
      }
      const refreshToken = record.refreshToken;
      const attempt4 = yield* Effect.gen({ self: this }, function* () {
        return yield* refreshGitHubToken({
          clientId: app.clientId,
          refreshToken,
          fetch: this.#fetch,
          now: this.#now,
        });
      }).pipe(Effect.result);
      if (Result.isFailure(attempt4)) {
        const error = attempt4.failure.cause;
        if (!(error instanceof GitHubDeviceFlowError && error.failure === "refresh_rejected"))
          return yield* new GitHubOperationError({ cause: error });
        yield* this.#serialize(() =>
          Effect.gen({ self: this }, function* () {
            if (!current()) return;
            const now = this.#now();
            yield* this.#replaceRecordEffect({
              ...record,
              accessTokenExpiresAt: Math.min(record.accessTokenExpiresAt ?? now, now),
              refreshToken: null,
              refreshTokenExpiresAt: null,
            });
            yield* this.#expireEffect(userId);
          }),
        );
        return null;
      }
      const tokens = attempt4.success;
      registerTokenSecrets(tokens);
      const next: GitHubConnectorRecord = {
        ...record,
        ...tokens,
        refreshToken: tokens.refreshToken ?? record.refreshToken,
        refreshTokenExpiresAt: tokens.refreshToken ? tokens.refreshTokenExpiresAt : record.refreshTokenExpiresAt,
      };
      const committed = yield* this.#serialize(() =>
        Effect.gen({ self: this }, function* () {
          if (!current()) return null;
          const saved = yield* this.#replaceRecordEffect(next);
          yield* this.#writeToolFilesEffect();
          return saved;
        }),
      );
      runtime.refreshFailures = 0;
      runtime.lastRefreshFailure = null;
      if (committed) yield* this.#retainProxyTokens();
      return committed;
    }).pipe(
      Effect.catch(({ cause: error }) =>
        Effect.sync(() => {
          runtime.refreshFailures += 1;
          runtime.lastRefreshFailure = error;
          if (runtime.refreshFailures === 1) {
            logger.warn("The GitHub token could not be refreshed. OpenBot tries again each minute.", {
              cause: toLogValue(error),
            });
          }
          return record;
        }),
      ),
    );
  });

  readonly #expireEffect = Effect.fn("GitHubConnector.expire")(function* (
    this: GitHubConnectorService,
    userId: number,
  ): Effect.fn.Return<void, GitHubOperationError, GitHubPlatform> {
    this.#expired.add(userId);
    this.#runtimes.get(userId)?.botTokens.clear();
    if (!this.#agentConnected()) this.#error = sourceText("error.connector.githubExpired");
    yield* this.#syncToolFilesEffect();
    yield* this.#retainProxyTokens();
    this.#emitStatus();
    this.#syncAgentAccess();
  });

  #serialize<T>(change: () => Effect.Effect<T, GitHubOperationError, GitHubPlatform>) {
    return this.#queue.withPermit(Effect.suspend(change)).pipe(Effect.uninterruptible);
  }

  readonly #writeRecordsEffect = Effect.fn("GitHubConnector.writeRecords")(function* (
    this: GitHubConnectorService,
    records: readonly GitHubConnectorRecord[],
  ): Effect.fn.Return<void, GitHubOperationError, GitHubPlatform> {
    const [first, ...others] = records;
    const settings = this.#mcpProxySettings();
    const withProxy =
      first && settings && (first.mcpProxy?.port !== settings.port || first.mcpProxy.secret !== settings.secret)
        ? [{ ...first, mcpProxy: settings }, ...others]
        : records;
    yield* this.#store.write(withProxy);
  });

  readonly #replaceRecordEffect = Effect.fn("GitHubConnector.replaceRecord")(function* (
    this: GitHubConnectorService,
    next: GitHubConnectorRecord,
  ): Effect.fn.Return<GitHubConnectorRecord | null, GitHubOperationError, GitHubPlatform> {
    const records = this.#store.read();
    if (!records.some((record) => record.userId === next.userId)) return null;
    yield* this.#writeRecordsEffect(records.map((record) => (record.userId === next.userId ? next : record)));
    return this.#record(next.userId);
  });

  #ghConfigDirectory(): string {
    return join(this.#toolDirectory, "gh");
  }

  #credentialFile(): string {
    return join(this.#toolDirectory, "token");
  }

  #repositoriesFile(): string {
    return join(this.#toolDirectory, "repositories");
  }

  #ownersFile(): string {
    return join(this.#toolDirectory, "owners");
  }

  readonly #writeRoutingFilesEffect = Effect.fn("GitHubConnector.writeRoutingFiles")(function* (
    this: GitHubConnectorService,
  ): Effect.fn.Return<void, GitHubOperationError, GitHubPlatform> {
    const connected = this.#connectedRecords();
    const repositories = new Map<string, string>();
    const owners = new Map<string, string>();
    for (const record of connected) owners.set(record.login.toLowerCase(), record.accessToken);
    for (const record of connected) {
      const botTokens = this.#runtimes.get(record.userId)?.botTokens;
      if (!botTokens) continue;
      for (const [repository, token] of botTokens.entries()) {
        if (!repositories.has(repository)) repositories.set(repository, token);
      }
      for (const owner of botTokens.owners()) {
        if (!owners.has(owner)) owners.set(owner, record.accessToken);
      }
    }
    const repositoriesContent = [...repositories].map(([repository, token]) => `${repository}\t${token}\n`).join("");
    if (repositoriesContent !== this.#repositoriesWritten) {
      yield* writeFileAtomically(this.#repositoriesFile(), repositoriesContent).pipe(toGitHubOperationError);
      this.#repositoriesWritten = repositoriesContent;
    }
    const ownersContent = [...owners].map(([owner, token]) => `${owner}\t${token}\n`).join("");
    if (ownersContent !== this.#ownersWritten) {
      yield* writeFileAtomically(this.#ownersFile(), ownersContent).pipe(toGitHubOperationError);
      this.#ownersWritten = ownersContent;
    }
  });

  readonly #startMcpProxyEffect = Effect.fn("GitHubConnector.startMcpProxy")(function* (
    this: GitHubConnectorService,
    record: GitHubConnectorRecord | null,
  ): Effect.fn.Return<void, GitHubOperationError, GitHubPlatform> {
    if (record?.mcpProxy) {
      this.#mcpProxySecret = record.mcpProxy.secret;
      registerSecretValue(this.#mcpProxySecret);
    }
    const proxy = new GitHubMcpProxy({
      upstreamUrl: GITHUB_CONNECTOR_MCP_SERVER_URL,
      fetch: this.#fetch,
      secret: () => this.#mcpProxySecret,
      userToken: () => this.accessToken(),
      repositoryToken: (owner, name) => this.#repositoryToken(owner, name),
      canRead: (owner, name, signal) => this.#canRead(owner, name, signal),
      repositoryChanged: (repository) => this.#repositoryChanged(repository),
      refused: (token) => this.#refused(token),
    });
    const attempt5 = yield* Effect.gen({ self: this }, function* () {
      return yield* proxy.start(record?.mcpProxy?.port ?? null);
    }).pipe(Effect.result);
    if (Result.isFailure(attempt5)) {
      const error = attempt5.failure.cause;
      logger.warn("The GitHub MCP server of this computer did not start.", { cause: toLogValue(error) });
      return;
    }
    const port = attempt5.success;
    this.#mcpProxy = proxy;
    if (!record || record.mcpProxy?.port === port) return;
    if (record.mcpProxy) {
      this.#mcpProxySecret = randomBytes(32).toString("base64url");
      registerSecretValue(this.#mcpProxySecret);
    }
    const [, ...others] = this.#store.read();
    yield* this.#store.write([{ ...record, mcpProxy: this.#mcpProxySettings() }, ...others]).pipe(
      Effect.catch((error) =>
        Effect.sync(() => {
          logger.warn("The GitHub MCP server port could not be saved.", { cause: toLogValue(error.cause) });
        }),
      ),
    );
  });

  #mcpProxySettings(): GitHubConnectorRecord["mcpProxy"] {
    const url = this.#mcpProxy?.url();
    const port = url ? Number(new URL(url).port) : null;
    return port ? { port, secret: this.#mcpProxySecret } : null;
  }

  readonly #syncToolFilesEffect = Effect.fn("GitHubConnector.syncToolFiles")(function* (
    this: GitHubConnectorService,
  ): Effect.fn.Return<void, GitHubOperationError, GitHubPlatform> {
    if (!this.#agentConnected()) return yield* this.#removeToolFiles();
    yield* this.#writeToolFilesEffect().pipe(
      Effect.catch(({ cause: error }) =>
        Effect.sync(() => {
          logger.warn("The GitHub token files could not be written.", { cause: toLogValue(error) });
        }),
      ),
    );
  });

  readonly #writeToolFilesEffect = Effect.fn("GitHubConnector.writeToolFiles")(function* (
    this: GitHubConnectorService,
  ): Effect.fn.Return<void, GitHubOperationError, GitHubPlatform> {
    const connected = this.#connectedRecords();
    const [primary] = connected;
    if (!primary) return;
    yield* githubCall(() => mkdir(this.#ghConfigDirectory(), { recursive: true, mode: 0o700 }));
    yield* githubCall(() => chmod(this.#toolDirectory, 0o700));
    yield* githubCall(() => chmod(this.#ghConfigDirectory(), 0o700));
    const hosts = [
      "github.com:",
      "    users:",
      ...connected.flatMap((record) => [`        ${record.login}:`, `            oauth_token: ${record.accessToken}`]),
      "    git_protocol: https",
      `    oauth_token: ${primary.accessToken}`,
      `    user: ${primary.login}`,
      "",
    ].join("\n");
    const ghConfigFile = join(this.#ghConfigDirectory(), "config.yml");
    const ghConfigMissing = yield* githubCall(() => lstat(ghConfigFile)).pipe(
      Effect.as(false),
      Effect.catchIf(
        ({ cause }) => isMissingFileError(cause),
        () => Effect.succeed(true),
      ),
    );
    if (ghConfigMissing) yield* writeFileAtomically(ghConfigFile, 'version: "1"\n').pipe(toGitHubOperationError);
    yield* writeFileAtomically(join(this.#ghConfigDirectory(), "hosts.yml"), hosts).pipe(toGitHubOperationError);
    yield* writeFileAtomically(this.#credentialFile(), primary.accessToken).pipe(toGitHubOperationError);
    yield* this.#writeRoutingFilesEffect();
  });

  readonly #removeToolFiles = Effect.fn("GitHubConnector.removeToolFiles")(function* (
    this: GitHubConnectorService,
  ): Effect.fn.Return<void, GitHubOperationError, GitHubPlatform> {
    this.#repositoriesWritten = null;
    this.#ownersWritten = null;
    yield* githubCall(() =>
      rm(this.#toolDirectory, { recursive: true, force: true }).catch((error: unknown) => {
        logger.warn("The GitHub token files could not be removed.", { cause: toLogValue(error) });
      }),
    );
  });

  readonly #open = Effect.fn("GitHubConnector.open")(function* (
    this: GitHubConnectorService,
    url: string,
  ): Effect.fn.Return<void, GitHubOperationError, GitHubPlatform> {
    yield* GitHubPlatform.use((platform) => platform.openPage(url)).pipe(
      Effect.catch(({ cause: error }) =>
        Effect.sync(() => {
          logger.warn("The GitHub page could not be opened.", { cause: toLogValue(error) });
        }),
      ),
    );
  });

  #emitStatus(): void {
    const status = this.status();
    for (const listener of this.#statusListeners) listener(status);
  }

  #syncAgentAccess(): void {
    const access = this.#agentConnected();
    if (access === this.#agentAccess) return;
    this.#agentAccess = access;
    for (const listener of this.#accessListeners) listener();
  }
}

interface AccountRepositories {
  userId: number;
  repositories: InstallationRepository[];
  total: number;
}

function listedRepositoriesChanged(
  runtime: AccountRuntime,
  repositories: readonly GitHubConnectorRepository[],
): boolean {
  const listed = repositories
    .map((repository) => repository.fullName.toLowerCase())
    .sort()
    .join("\n");
  const changed = runtime.listedRepositories !== listed;
  runtime.listedRepositories = listed;
  return changed;
}

function mergeRepositories(listed: readonly AccountRepositories[]): {
  repositories: InstallationRepository[];
  total: number;
} {
  const merged = new Map<string, InstallationRepository>();
  let duplicates = 0;
  for (const { repositories } of listed) {
    for (const repository of repositories) {
      const key = repository.fullName.toLowerCase();
      const existing = merged.get(key);
      if (!existing) {
        merged.set(key, repository);
        continue;
      }
      duplicates += 1;
      if (repository.events && !existing.events) merged.set(key, { ...existing, events: true });
    }
  }
  const repositories = [...merged.values()].sort(byFullName).slice(0, MAX_LISTED_REPOSITORIES);
  const total = listed.reduce((sum, account) => sum + account.total, 0) - duplicates;
  return { repositories, total: Math.max(total, repositories.length) };
}

function byFullName(left: GitHubConnectorRepository, right: GitHubConnectorRepository): number {
  return left.fullName.localeCompare(right.fullName, "en", { sensitivity: "base" });
}

function sameLogin(left: string, right: string): boolean {
  return left.toLowerCase() === right.toLowerCase();
}

function registerTokenSecrets(tokens: Pick<GitHubTokenSet, "accessToken" | "refreshToken">): void {
  registerSecretValue(tokens.accessToken);
  if (tokens.refreshToken) registerSecretValue(tokens.refreshToken);
}

function ownGitConfigParameters(inherited: string | undefined): string {
  return [
    `m=$(printf '\\047%s\\047' ${GIT_USE_HTTP_PATH_KEY}=true)`,
    `case $GIT_CONFIG_PARAMETERS in (*"$m"*) a=\${GIT_CONFIG_PARAMETERS##*"$m"};; (*) a=;; esac`,
    `a=${shellQuote(inherited ?? "")}$a; GIT_CONFIG_PARAMETERS=\${a# }; export GIT_CONFIG_PARAMETERS`,
  ].join("; ");
}

function gitConfigCount(value: string | undefined): number {
  return value && /^\d+$/u.test(value) ? Number(value) : 0;
}

function gitConfigParameter(key: string, value: string): string {
  return shellQuote(`${key}=${value}`);
}

function shellQuote(value: string): string {
  return `'${value.replaceAll("'", `'\\''`)}'`;
}

function githubApiHeaders(accessToken: string): Record<string, string> {
  return {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${accessToken}`,
    "User-Agent": "OpenBot",
    "X-GitHub-Api-Version": "2022-11-28",
  };
}
