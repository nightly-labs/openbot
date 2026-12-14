import { createHash, randomUUID } from "node:crypto";
import { isAbsolute } from "node:path";
import type { GoogleAppsStopEvent } from "@openbot/contracts/google-apps-stop-events";
import type {
  McpServerConfig,
  McpSignInAppInput,
  McpSignInAppState,
  McpSignInState,
  RemoveMcpServerInput,
  SaveMcpServerInput,
  SaveMcpSignInAppInput,
  SetMcpServerEnabledInput,
  SignOutMcpServerInput,
  TestMcpServerInput,
} from "@openbot/contracts/ipc";
import { GITHUB_CONNECTOR_MCP_SERVER_ID, mcpConfigErrors, normalizeMcpConfig } from "@openbot/contracts/ipc";
import { mcpAccountFragment, mcpAccountUrl, withoutMcpAccountFragment } from "@openbot/contracts/mcp-accounts";
import { matchingSourceKeys, sourceText, sourceTextValues } from "@openbot/i18n/source";
import { type Logger, redactSecrets, toLogValue } from "@openbot/logging";
import { Deferred, Effect, Exit, Option, Result, Schema, Scope } from "effect";
import type { AgentProvider } from "../agent-client";
import { causeHelpers } from "../effect-boundary";
import { GoogleMcpUsage, type McpToolMeter } from "../google-mcp-usage";
import { OPENCODE_SENDS_MCP_FORMS_SINCE, openCodeHidesMcpForms } from "../mcp-approval-filter";
import type { McpOperationError } from "../mcp-effects";
import { McpHandoffLog } from "../mcp-handoff-log";
import {
  type McpOAuthAuthority,
  type McpSignInAddressOutcome,
  type McpSignInOffer,
  type McpSignInOpener,
  mcpOAuthAccountKey,
  normalizeResource,
} from "../mcp-oauth-provider";
import { McpOAuthProxy, type McpOAuthProxyTarget, mcpOAuthProxyAgentKey, mcpOAuthProxyRoute } from "../mcp-oauth-proxy";
import {
  callMcpServerTool,
  hasCredentialHeader,
  inspectMcpServer,
  listsToolsClaudeRefuses,
  type McpProbeOutcome,
  type McpSignInPlace,
  type McpToolArguments,
} from "../mcp-probe";
import {
  type McpEndpoint,
  type McpEndpointRefusal,
  type McpServerDrop,
  type McpToolRuntimeSource,
  type McpToolRuntimes,
  mcpFingerprintValues,
  NO_MCP_TOOL_RUNTIMES,
} from "../mcp-provider-shapes";
import {
  type ModelTextMask,
  mcpModelTextValues,
  mcpSecretValues,
  modelTextMask,
  redactMcpModelText,
  redactMcpValues,
} from "../mcp-redaction";
import { McpServerError, type McpServerStore } from "../mcp-server-store";
import type { ProviderClientContext } from "../provider-drivers";
import { providerLabel } from "./thread-items";
import type { RuntimeRefreshTiming } from "./thread-lifecycle";

const SIGN_IN_FAILURE_CHECK_MS = 5_000;

export interface TestMcpServerOptions {
  interactive?: boolean;
  storedCredentials?: boolean;
  signInPlace?: McpSignInPlace;
  open?: McpSignInOpener;
  deepLinkRedirectUrl?: string;
}

export interface McpServiceSignIn {
  id: string;
  name: string | null;
  url: string;
  token: () => Effect.Effect<string | null, McpOperationError>;
  refresh: (rejected: string) => Effect.Effect<string | null, McpOperationError>;
}

export interface McpGatewayHooks {
  emitError(code: string, error: unknown): void;
  googleAppsStopped?(agentId: string, stop: GoogleAppsStopEvent): void;
  refreshAllAgentRuntimes(timing: RuntimeRefreshTiming): Effect.Effect<void, McpGatewayFailed>;
}

export interface GitHubConnectorSource {
  mcpServer(): McpServerConfig | null;
  mcpAuthorization(): Effect.Effect<string | null, McpGatewayFailed>;
}

export interface McpGatewayOptions {
  servers: McpServerStore;
  credentials: ProviderClientContext;
  computerUseMcpServer: (agentId?: string) => McpServerConfig | null;
  githubConnector?: GitHubConnectorSource | null;
  agents?: () => ReadonlyArray<{ id: string; name: string; provider?: AgentProvider }>;
  providerVersion?: (provider: AgentProvider) => string | null;
  openCodeSendsMcpFormsSince?: string | null;
  logger: Logger;
  hooks: McpGatewayHooks;
}

const TOOL_LIST_CHECK_WAIT_MS = 5_000;
const TOOL_LIST_CHECK_LIMIT_MS = 30_000;
const TOOL_LIST_CHECK_KEEP_MS = 30 * 60_000;
const TOOL_LIST_CHECK_RETRY_MS = 5 * 60_000;

interface ToolListCheck {
  refuses: Deferred.Deferred<boolean>;
  answerBy: number;
  until: number;
  answeredDirect: boolean;
  previous: boolean;
  refused?: boolean;
}

function toolListCheckKey(config: McpServerConfig): string {
  return createHash("sha256")
    .update(JSON.stringify([config.id, config.url, config.headers]))
    .digest("hex");
}

export class McpGateway {
  readonly #servers: McpServerStore;
  readonly #computerUseMcpServer: (agentId?: string) => McpServerConfig | null;
  readonly #githubConnector: GitHubConnectorSource | null;
  readonly #toolRuntimes: McpToolRuntimeSource;
  readonly #oauth: McpOAuthAuthority | null;
  readonly #handoff = new McpHandoffLog();
  readonly #reportedDrops = new Set<string>();
  readonly #reportedMissingCommands = new Map<string, string>();
  readonly #testedTools = new Map<string, string>();
  readonly #providerFailedStarts = new Set<string>();
  readonly #reconnects = new Map<string, number>();
  #reconnectSequence = 0;
  readonly #signInFailures = new Map<string, string>();
  readonly #proxy: McpOAuthProxy;
  readonly #googleUsage = new GoogleMcpUsage();
  readonly #logger: Logger;
  readonly #hooks: McpGatewayHooks;
  readonly #scope = Scope.makeUnsafe();
  readonly #agents: NonNullable<McpGatewayOptions["agents"]>;
  readonly #toolListChecks = new Map<string, ToolListCheck>();
  readonly #repairRoutes = new Set<string>();

  constructor(options: McpGatewayOptions) {
    const { credentials } = options;
    this.#servers = options.servers;
    this.#computerUseMcpServer = options.computerUseMcpServer;
    this.#githubConnector = options.githubConnector ?? null;
    this.#toolRuntimes = () => credentials.mcpToolRuntimes?.() ?? NO_MCP_TOOL_RUNTIMES;
    this.#oauth = credentials.mcpOAuth ?? null;
    this.#logger = options.logger;
    this.#hooks = options.hooks;
    this.#agents = options.agents ?? (() => []);
    const oauth = this.#oauth;
    const agentOf = (agentKey: string) =>
      options.agents?.().find((agent) => mcpOAuthProxyAgentKey(agent.id) === agentKey);
    const sendsFormsSince =
      options.openCodeSendsMcpFormsSince === undefined
        ? OPENCODE_SENDS_MCP_FORMS_SINCE
        : options.openCodeSendsMcpFormsSince;
    this.#proxy = new McpOAuthProxy({
      settings: credentials.mcpOAuthProxySettings ?? null,
      target: (route) => this.#proxyTarget(route),
      refresh: (url, rejected) => (oauth ? oauth.refreshAccessToken(url, rejected) : Effect.succeed(null)),
      scopeRefused: (url, rejected, scope) => (oauth ? oauth.recordScopeRefusal(url, rejected, scope) : Effect.void),
      signInEnded: (url) => !oauth?.signedIn(url),
      googleAppsStopped: (agentKey, stop) => {
        const agentId = agentOf(agentKey)?.id;
        if (agentId) this.#hooks.googleAppsStopped?.(agentId, stop);
      },
      hidesElicitation: (agentKey) =>
        agentOf(agentKey)?.provider === "opencode" &&
        openCodeHidesMcpForms(options.providerVersion?.("opencode") ?? null, sendsFormsSince),
      repairsToolLists: (agentKey) => agentOf(agentKey)?.provider === "claude",
      ...(credentials.appVersion
        ? {
            client: {
              version: credentials.appVersion,
              agentName: (agentKey) => agentOf(agentKey)?.name ?? null,
            },
          }
        : {}),
    });
  }

  handoffLog(): McpHandoffLog {
    return this.#handoff;
  }

  toolRuntimes(): McpToolRuntimes {
    return this.#toolRuntimes();
  }

  readonly endpoint = Effect.fnUntraced(function* (
    this: McpGateway,
    config: McpServerConfig,
    agentId: string | null = null,
  ): Effect.fn.Return<McpEndpoint | McpEndpointRefusal, McpGatewayFailed> {
    if (config.id === GITHUB_CONNECTOR_MCP_SERVER_ID)
      return { url: config.url, authorization: yield* this.#githubAuthorization(), proxied: false };
    const direct = { url: withoutMcpAccountFragment(config.url), authorization: null, proxied: false };
    const repairs = !this.#proxied(config);
    if (repairs && !(yield* this.#claudeRefusesToolList(config, agentId))) return direct;
    const proxyRoute = mcpOAuthProxyRoute(config.id, config.url);
    const route = yield* this.#proxy
      .route(proxyRoute, agentId === null ? null : mcpOAuthProxyAgentKey(agentId))
      .pipe(Effect.result);
    if (Result.isFailure(route)) {
      this.#logger.warn("The MCP sign-in proxy did not start.", { cause: toLogValue(route.failure.cause) });
      return repairs ? direct : { error: sourceText("error.backend.mcpOAuthProxyUnavailable") };
    }
    if (repairs) this.#repairRoutes.add(proxyRoute);
    this.#handoff.recordSecret(route.success.bearer);
    return { url: route.success.url, authorization: route.success.bearer, proxied: true };
  });

  repairsToolLists(agentId: string): boolean {
    return this.#agents().find((agent) => agent.id === agentId)?.provider === "claude";
  }

  repairsToolListOf(agentId: string, config: McpServerConfig, justSaved = false): boolean {
    if (!this.repairsToolLists(agentId) || config.transport !== "http") return false;
    if (config.id === GITHUB_CONNECTOR_MCP_SERVER_ID) return false;
    return justSaved || this.#proxied(config) || this.#repairRoutes.has(mcpOAuthProxyRoute(config.id, config.url));
  }

  readonly #claudeRefusesToolList = Effect.fnUntraced(function* (
    this: McpGateway,
    config: McpServerConfig,
    agentId: string | null,
  ) {
    if (config.transport !== "http" || agentId === null || !this.repairsToolLists(agentId)) return false;
    const key = toolListCheckKey(config);
    const known = this.#toolListChecks.get(key);
    const check =
      known && known.until > Date.now()
        ? known
        : {
            refuses: Deferred.makeUnsafe<boolean>(),
            answerBy: Date.now() + TOOL_LIST_CHECK_WAIT_MS,
            until: Infinity,
            answeredDirect: false,
            previous: known?.refused === true,
          };
    if (check !== known) {
      this.#toolListChecks.set(key, check);
      const server = {
        config,
        command: "",
        args: [],
        workingDirectory: "",
        path: null,
        url: withoutMcpAccountFragment(config.url),
        authorization: null,
        proxied: false,
      };
      yield* Effect.forkIn(
        listsToolsClaudeRefuses(server, TOOL_LIST_CHECK_LIMIT_MS).pipe(
          Effect.onExit((done) => {
            if (Exit.hasInterrupts(done)) {
              if (this.#toolListChecks.get(key) === check) this.#toolListChecks.delete(key);
              return Deferred.interrupt(check.refuses);
            }
            const refuses = Exit.isSuccess(done) ? done.value : undefined;
            check.refused = refuses ?? check.previous;
            check.until = Date.now() + (refuses === undefined ? TOOL_LIST_CHECK_RETRY_MS : TOOL_LIST_CHECK_KEEP_MS);
            if (refuses) this.#logger.warn("Claude Code refuses the tool list of an MCP server. OpenBot repairs it.");
            const answered = Deferred.succeed(check.refuses, check.refused);
            if (!refuses || !check.answeredDirect) return answered;
            return answered.pipe(
              Effect.andThen(this.#hooks.refreshAllAgentRuntimes("after-background-work")),
              Effect.ignore,
            );
          }),
        ),
        this.#scope,
        { startImmediately: true },
      );
    }
    if (Deferred.isDoneUnsafe(check.refuses)) return yield* Deferred.await(check.refuses);
    if (check.previous) return true;
    const answer = yield* Deferred.await(check.refuses).pipe(
      Effect.timeoutOption(Math.max(0, check.answerBy - Date.now())),
    );
    if (Option.isNone(answer)) check.answeredDirect = true;
    return Option.getOrElse(answer, () => false);
  });

  readonly #githubAuthorization = Effect.fnUntraced(function* (this: McpGateway) {
    const github = this.#githubConnector;
    const token = github ? yield* github.mcpAuthorization().pipe(toMcpGatewayFailed) : null;
    if (token) this.#handoff.recordSecret(token);
    return token;
  });

  readonly proxyFingerprint = Effect.fnUntraced(function* (
    this: McpGateway,
    configs: readonly McpServerConfig[],
  ): Effect.fn.Return<string | null, McpGatewayFailed> {
    const proxied = this.proxiedServerIds(configs);
    if (proxied.length === 0) return null;
    const identity = yield* this.#proxy.identity().pipe(Effect.result);
    if (Result.isFailure(identity)) return JSON.stringify([null, proxied]);
    return JSON.stringify([identity.success, proxied]);
  });

  proxiedServerIds(configs: readonly McpServerConfig[]): string[] {
    return configs
      .filter((config) => config.enabled && this.#proxied(config))
      .map((config) => config.id)
      .sort();
  }

  awaitsSignIn(config: McpServerConfig): boolean {
    return this.#awaitsSignIn(config);
  }

  recordFailedStart(config: McpServerConfig): void {
    this.#providerFailedStarts.add(config.id);
  }

  readonly close = Effect.fnUntraced(function* (this: McpGateway) {
    yield* Scope.close(this.#scope, Exit.void);
    yield* this.#proxy.close();
  });

  #proxied(config: McpServerConfig): boolean {
    const oauth = this.#oauth;
    return (
      oauth !== null &&
      config.transport === "http" &&
      config.id !== GITHUB_CONNECTOR_MCP_SERVER_ID &&
      !config.headers.some((pair) => pair.key.trim().toLowerCase() === "authorization") &&
      oauth.hasSignIn(config.url)
    );
  }

  #awaitsSignIn(config: McpServerConfig): boolean {
    return this.#proxied(config) && this.#oauth?.needsSignIn(config.url) === true;
  }

  #proxyTarget(route: string): Effect.Effect<McpOAuthProxyTarget | null, McpOperationError> {
    const oauth = this.#oauth;
    const config = this.#servers
      .listEnabled()
      .find(
        (row) =>
          row.transport === "http" &&
          row.id !== GITHUB_CONNECTOR_MCP_SERVER_ID &&
          mcpOAuthProxyRoute(row.id, row.url) === route,
      );
    if (config && !this.#proxied(config))
      return Effect.succeed(
        this.#repairRoutes.has(route) ? { url: config.url, headers: config.headers, token: null } : null,
      );
    if (!config || !oauth) return Effect.succeed(null);
    const meter = this.#googleMeter(config);
    return oauth
      .accessToken(config.url)
      .pipe(
        Effect.map((token) =>
          token ? { url: config.url, headers: config.headers, token, ...(meter ? { meter } : {}) } : null,
        ),
      );
  }

  #googleMeter(config: McpServerConfig): McpToolMeter | null {
    if (config.transport !== "http" || !this.#proxied(config)) return null;
    const usage = this.#oauth?.googleMcpUsage ?? this.#googleUsage;
    const account = mcpOAuthAccountKey(config.url) ?? config.url;
    return usage.meter(config.url, account, this.#oauth?.signInApp(config.url) === null);
  }

  readonly accountTokens = Effect.fn("McpGateway.accountTokens")(function* (this: McpGateway, url: string) {
    const oauth = this.#oauth;
    const server = normalizeResource(url);
    if (!oauth || !server) return [];
    const rows = this.#servers
      .listEnabled()
      .filter((row) => this.#proxied(row) && normalizeResource(withoutMcpAccountFragment(row.url)) === server);
    const tokens: { name: string; token: string }[] = [];
    for (const row of rows) {
      const token = yield* oauth.accessToken(row.url);
      if (token) tokens.push({ name: row.name, token });
    }
    return tokens;
  });

  record(configs: readonly McpServerConfig[]): McpServerConfig[] {
    return this.#handoff.record(configs);
  }

  reconnects(mcpServerId: string): number {
    return this.#reconnects.get(mcpServerId) ?? 0;
  }

  #reconnect(mcpServerId: string): void {
    this.#reconnectSequence += 1;
    this.#reconnects.set(mcpServerId, this.#reconnectSequence);
  }

  list(): McpServerConfig[] {
    return this.#servers.list();
  }

  readonly save = Effect.fn("McpGateway.save")(function* (this: McpGateway, input: SaveMcpServerInput) {
    const previous = this.#servers.list().find((config) => config.id === input.config.id);
    const saved = yield* Effect.try({
      try: () => this.#servers.save(this.accountConfig(input.config)),
      catch: (cause) => new McpGatewayFailed({ cause }),
    });
    this.#reconnect(saved.id);
    return yield* this.changed(previous ? "now" : "after-background-work", [input.config.name, previous?.name]);
  }, Effect.uninterruptible);

  accountConfig(config: McpServerConfig): McpServerConfig {
    if (config.transport !== "http") return config;
    const account = mcpOAuthAccountKey(config.url);
    if (account === null) return config;
    const signsInAs = (row: McpServerConfig) => row.transport === "http" && mcpOAuthAccountKey(row.url) === account;
    const rows = this.#servers.list();
    const saved = rows.find((row) => row.id === config.id);
    if (saved && signsInAs(saved)) return config;
    if (!rows.some((row) => row.id !== config.id && signsInAs(row))) return config;
    return { ...config, url: mcpAccountUrl(config.url, randomUUID()) };
  }

  readonly remove = Effect.fn("McpGateway.remove")(function* (this: McpGateway, input: RemoveMcpServerInput) {
    const removed = this.#servers.list().find((config) => config.id === input.mcpServerId);
    yield* Effect.try({
      try: () => this.#servers.remove(input.mcpServerId),
      catch: (cause) => new McpGatewayFailed({ cause }),
    });
    this.#providerFailedStarts.delete(input.mcpServerId);
    this.#reconnects.delete(input.mcpServerId);
    const list = yield* this.changed("now", [removed?.name]);
    const removedResource = removed?.transport === "http" ? mcpOAuthAccountKey(removed.url) : null;
    if (
      removed &&
      removedResource &&
      !list.some((config) => config.transport === "http" && mcpOAuthAccountKey(config.url) === removedResource)
    ) {
      this.#signInFailures.delete(removedResource);
      if (this.#oauth) yield* this.#oauth.forget(removed.url).pipe(toMcpGatewayFailed);
    }
    return list;
  }, Effect.uninterruptible);

  readonly setEnabled = Effect.fn("McpGateway.setEnabled")(function* (
    this: McpGateway,
    input: SetMcpServerEnabledInput,
  ) {
    const changed = this.#servers.list().find((config) => config.id === input.mcpServerId);
    yield* Effect.try({
      try: () => this.#servers.setEnabled(input.mcpServerId, input.enabled),
      catch: (cause) => new McpGatewayFailed({ cause }),
    });
    if (input.enabled) this.#reconnect(input.mcpServerId);
    return yield* this.changed(input.enabled ? "after-background-work" : "now", [changed?.name]);
  }, Effect.uninterruptible);

  readonly changed = Effect.fn("McpGateway.changed")(function* (
    this: McpGateway,
    timing: RuntimeRefreshTiming,
    changedServers: readonly (string | undefined)[] = [],
  ) {
    this.#reportedDrops.clear();
    for (const name of changedServers) if (name !== undefined) this.#reportedMissingCommands.delete(name);
    yield* this.#hooks.refreshAllAgentRuntimes(timing);
    return this.list();
  });

  migrateCatalogRows(): void {
    this.#servers.migrateCatalogRows();
  }

  readonly test = Effect.fnUntraced(function* (
    this: McpGateway,
    input: TestMcpServerInput,
    options: TestMcpServerOptions = {},
  ) {
    const config = normalizeMcpConfig(input.config);
    const errors = mcpConfigErrors(config);
    const firstError = errors.name ?? errors.command ?? errors.url ?? errors.headers;
    if (firstError) return yield* new McpGatewayFailed({ cause: new Error(firstError) });
    const stored = this.#oauth;
    const silent: Pick<McpOAuthAuthority, "accessToken" | "signIn"> | undefined =
      !options.interactive && options.storedCredentials && stored
        ? { accessToken: (url) => stored.accessToken(url), signIn: () => null }
        : undefined;
    const open = options.open;
    const opened: Pick<McpOAuthAuthority, "accessToken" | "signIn"> | undefined =
      stored && open
        ? {
            accessToken: (url) => stored.accessToken(url),
            signIn: (url) => stored.signIn(url, open, options.deepLinkRedirectUrl),
          }
        : (stored ?? undefined);
    if (options.interactive) {
      const outcome = yield* inspectMcpServer(
        config,
        undefined,
        this.#toolRuntimes(),
        opened,
        options.signInPlace ?? null,
      ).pipe(toMcpGatewayFailed);
      return { toolCount: outcome.toolCount, error: outcome.error };
    }
    const outcome = yield* this.#probeStoredSignIn(config, silent, options.signInPlace ?? null);
    yield* this.#refreshForTestedTools(config, outcome);
    const refused =
      (outcome.error === null || outcome.needs === "sign_in") && (yield* this.signInOffer(config)) === "refused";
    const error = refused
      ? sourceText("error.backend.mcpSignInAppNeeded")
      : outcome.error === null && this.#awaitsSignIn(config)
        ? sourceText(
            options.signInPlace === "host" ? "error.backend.mcpSignInOnHost" : "error.backend.mcpSignInRequired",
          )
        : outcome.error;
    return { toolCount: outcome.toolCount, error };
  });

  readonly #probeStoredSignIn = Effect.fnUntraced(function* (
    this: McpGateway,
    config: McpServerConfig,
    oauth: Pick<McpOAuthAuthority, "accessToken" | "signIn"> | undefined,
    signInPlace: McpSignInPlace | null,
  ) {
    const probe = inspectMcpServer(config, undefined, this.#toolRuntimes(), oauth, signInPlace).pipe(
      toMcpGatewayFailed,
    );
    const outcome = yield* probe;
    const stored = this.#oauth;
    if (outcome.needs !== "sign_in" || !oauth || !stored || config.transport !== "http") return outcome;
    const rejected = yield* stored.accessToken(config.url).pipe(toMcpGatewayFailed);
    if (rejected === null) return outcome;
    const renewed = yield* stored.refreshAccessToken(config.url, rejected).pipe(toMcpGatewayFailed);
    if (renewed === null) return outcome;
    const retried = yield* probe;
    if (retried.needs !== "sign_in") return retried;
    if (yield* stored.endRefusedSignIn(config.url, renewed).pipe(toMcpGatewayFailed))
      yield* this.#hooks.refreshAllAgentRuntimes("now");
    return retried;
  });

  readonly #refreshForTestedTools = Effect.fnUntraced(function* (
    this: McpGateway,
    config: McpServerConfig,
    outcome: McpProbeOutcome,
  ) {
    if (outcome.error !== null) return;
    const saved = this.#servers.listEnabled().find((row) => row.id === config.id);
    const [key] = saved ? mcpFingerprintValues([saved]) : [];
    if (key === undefined || key !== mcpFingerprintValues([{ ...config, enabled: true }])[0]) return;
    const tools = [String(outcome.toolCount), ...[...outcome.tools].sort()].join("\u0000");
    const route = saved !== undefined && this.#proxied(saved) ? mcpOAuthProxyRoute(saved.id, saved.url) : null;
    const failedStart = (route !== null && this.#proxy.failedStart(route)) || this.#providerFailedStarts.has(config.id);
    if (this.#testedTools.get(key) === tools && !failedStart) return;
    this.#reconnect(config.id);
    yield* this.#hooks.refreshAllAgentRuntimes("after-background-work");
    if (failedStart) {
      if (route !== null) this.#proxy.reportedFailedStart(route);
      this.#providerFailedStarts.delete(config.id);
    }
    this.#testedTools.set(key, tools);
  });

  readonly inspect = Effect.fnUntraced(function* (this: McpGateway, config: McpServerConfig, tested = false) {
    const normalized = normalizeMcpConfig(config);
    const errors = mcpConfigErrors(normalized);
    const firstError = errors.name ?? errors.command ?? errors.url;
    if (firstError) return yield* new McpGatewayFailed({ cause: new Error(firstError) });
    const stored = this.#oauth;
    const silent: Pick<McpOAuthAuthority, "accessToken" | "signIn"> | undefined = stored
      ? { accessToken: (url) => stored.accessToken(url), signIn: () => null }
      : undefined;
    const outcome = yield* this.#probeStoredSignIn(normalized, silent, "here");
    if (tested) yield* this.#refreshForTestedTools(normalized, outcome);
    return outcome;
  });

  readonly callTool = Effect.fnUntraced(function* (
    this: McpGateway,
    config: McpServerConfig,
    name: string,
    args: McpToolArguments,
    agentId?: string,
  ) {
    const meter = this.#googleMeter(config);
    const overLimit = meter ? yield* meter.take([name]) : null;
    if (overLimit) {
      this.#logger.warn("An MCP server reached a tool call limit of this server.");
      if (overLimit.stop && agentId) this.#hooks.googleAppsStopped?.(agentId, overLimit.stop);
      return { error: overLimit.message };
    }
    const github = config.id === GITHUB_CONNECTOR_MCP_SERVER_ID ? yield* this.#githubAuthorization() : null;
    const stored = this.#oauth;
    const sent: { token: string | null } = { token: null };
    const outcome = yield* callMcpServerTool(
      config,
      name,
      args,
      this.#toolRuntimes(),
      config.id === GITHUB_CONNECTOR_MCP_SERVER_ID
        ? { accessToken: () => Effect.succeed(github) }
        : stored
          ? {
              accessToken: (url) =>
                stored.accessToken(url).pipe(
                  Effect.tap((token) =>
                    Effect.sync(() => {
                      sent.token = token;
                    }),
                  ),
                ),
            }
          : undefined,
    ).pipe(
      Effect.tapError(() => (meter ? meter.give([name]) : Effect.void)),
      toMcpGatewayFailed,
    );
    if (meter && "error" in outcome && (outcome.status === 429 || outcome.answered !== true)) yield* meter.give([name]);
    if (meter && "status" in outcome && outcome.status === 429) {
      this.#logger.warn("Google limited the tool calls of an MCP server.");
      return { error: meter.limitedMessage };
    }
    const refusedScope = "refusedScope" in outcome ? outcome.refusedScope : undefined;
    if (refusedScope === undefined || !stored || sent.token === null) return outcome;
    yield* stored.recordScopeRefusal(config.url, sent.token, refusedScope).pipe(toMcpGatewayFailed);
    return { error: sourceText("error.backend.mcpOAuthScopeNeeded") };
  });

  readonly signIn = Effect.fnUntraced(function* (
    this: McpGateway,
    input: TestMcpServerInput,
    open?: McpSignInOpener,
    deepLinkRedirectUrl?: string,
  ) {
    const result = yield* this.test(input, {
      interactive: true,
      signInPlace: "here",
      ...(open ? { open } : {}),
      ...(open && deepLinkRedirectUrl !== undefined ? { deepLinkRedirectUrl } : {}),
    });
    const resource = mcpOAuthAccountKey(input.config.url);
    const signedIn =
      resource === null
        ? []
        : this.#servers
            .listEnabled()
            .filter((config) => config.transport === "http" && mcpOAuthAccountKey(config.url) === resource);
    if (result.error === null && signedIn.length > 0) {
      for (const config of signedIn) this.#reconnect(config.id);
      yield* this.#hooks.refreshAllAgentRuntimes("after-background-work");
    }
    if (resource !== null) {
      if (result.error === null) this.#signInFailures.delete(resource);
      else if (matchingSourceKeys(result.error)[0] !== "error.backend.mcpSignInCancelled")
        this.#signInFailures.set(resource, result.error);
    }
    return result;
  });

  signInFailure(url: string): string | null {
    const resource = mcpOAuthAccountKey(url);
    return (resource !== null && this.#signInFailures.get(resource)) || null;
  }

  cancelSignIn(url: string): void {
    this.#oauth?.cancelSignIn(url);
  }

  signInLink(url: string): string | null {
    return this.#oauth?.signInLink(url) ?? null;
  }

  receiveSignInAddress(url: string, address: string): McpSignInAddressOutcome {
    return this.#oauth?.receiveSignInAddress(url, address) ?? "ended";
  }

  readonly signOut = Effect.fn("McpGateway.signOut")(function* (this: McpGateway, input: SignOutMcpServerInput) {
    const config = this.#httpRow(input.mcpServerId);
    if (config && this.#oauth) {
      this.#oauth.cancelSignIn(config.url);
      const resource = mcpOAuthAccountKey(config.url);
      if (resource !== null) this.#signInFailures.delete(resource);
      yield* this.#oauth.signOut(config.url).pipe(toMcpGatewayFailed);
      yield* this.#hooks.refreshAllAgentRuntimes("now");
    }
    return this.signIns();
  }, Effect.uninterruptible);

  signInApp(input: McpSignInAppInput): McpSignInAppState {
    const config = this.#httpRow(input.mcpServerId);
    const oauth = this.#oauth;
    return {
      redirectUrl: oauth && config ? oauth.signInAppRedirectUrl(config.url) : (oauth?.redirectUrl ?? null),
      app: config && oauth ? oauth.signInApp(config.url) : null,
    };
  }

  readonly saveSignInApp = Effect.fn("McpGateway.saveSignInApp")(function* (
    this: McpGateway,
    input: SaveMcpSignInAppInput,
  ) {
    const { config, oauth } = yield* this.#signInAppTarget(input.mcpServerId);
    if (!input.clientId.trim())
      return yield* new McpGatewayFailed({
        cause: new McpServerError(sourceText("error.backend.mcpSignInAppClientId")),
      });
    const proxied = this.#proxied(config);
    const dropped = yield* oauth
      .saveSignInApp(config.url, { clientId: input.clientId, clientSecret: input.clientSecret, scope: input.scope })
      .pipe(toMcpGatewayFailed);
    if (dropped || this.#proxied(config) !== proxied) yield* this.#hooks.refreshAllAgentRuntimes("now");
    return this.signInApp(input);
  }, Effect.uninterruptible);

  readonly removeSignInApp = Effect.fn("McpGateway.removeSignInApp")(function* (
    this: McpGateway,
    input: McpSignInAppInput,
  ) {
    const { config, oauth } = yield* this.#signInAppTarget(input.mcpServerId);
    if (yield* oauth.removeSignInApp(config.url).pipe(toMcpGatewayFailed))
      yield* this.#hooks.refreshAllAgentRuntimes("now");
    return this.signInApp(input);
  }, Effect.uninterruptible);

  #signInAppTarget(
    mcpServerId: string,
  ): Effect.Effect<{ config: McpServerConfig; oauth: McpOAuthAuthority }, McpGatewayFailed> {
    const config = this.#httpRow(mcpServerId);
    if (!config)
      return new McpGatewayFailed({ cause: new McpServerError(sourceText("error.backend.mcpSignInAppNoServer")) });
    if (!this.#oauth)
      return new McpGatewayFailed({ cause: new McpServerError(sourceText("error.backend.mcpSignInAppUnavailable")) });
    return Effect.succeed({ config, oauth: this.#oauth });
  }

  #httpRow(mcpServerId: string): McpServerConfig | undefined {
    return this.#servers.list().find((row) => row.id === mcpServerId && row.transport === "http");
  }

  signIns(): McpSignInState[] {
    const oauth = this.#oauth;
    return this.#servers
      .list()
      .filter((config) => config.transport === "http")
      .map((config) => {
        const needsSignIn = this.#awaitsSignIn(config);
        return {
          mcpServerId: config.id,
          signedIn: !needsSignIn && (oauth?.signedIn(config.url) ?? false),
          needsSignIn,
        };
      });
  }

  serviceSignIns(host: string): McpServiceSignIn[] {
    const oauth = this.#oauth;
    if (!oauth) return [];
    const rows = this.#servers.listEnabled().filter((row) => {
      if (!this.#proxied(row) || !oauth.signedIn(row.url)) return false;
      try {
        return new URL(row.url).hostname === host;
      } catch {
        return false;
      }
    });
    return [
      ...rows.filter((row) => mcpAccountFragment(row.url) === null),
      ...rows.filter((row) => mcpAccountFragment(row.url) !== null),
    ].map((config) => ({
      id: config.id,
      name: mcpAccountFragment(config.url) === null ? null : config.name,
      url: withoutMcpAccountFragment(config.url),
      token: () => oauth.accessToken(config.url),
      refresh: (rejected: string) => oauth.refreshAccessToken(config.url, rejected),
    }));
  }

  serviceSignIn(host: string, accountId: string | null = null): McpServiceSignIn | null {
    const accounts = this.serviceSignIns(host);
    return (accountId === null ? accounts[0] : accounts.find((account) => account.id === accountId)) ?? null;
  }

  signInOffer(config: McpServerConfig): Effect.Effect<McpSignInOffer> {
    const oauth = this.#oauth;
    if (!oauth || config.transport !== "http" || hasCredentialHeader(config)) return Effect.succeed("none");
    return oauth.signInOffer(config.url);
  }

  enabled(): McpServerConfig[] {
    const configured = this.#servers.listEnabled();
    return this.#handoff.record([...configured, ...this.#builtIn(configured)]);
  }

  builtIn(): McpServerConfig[] {
    return this.#builtIn(this.#servers.listEnabled());
  }

  #builtIn(configured: readonly McpServerConfig[]): McpServerConfig[] {
    const builtIn: McpServerConfig[] = [];
    const computerUse = this.#computerUseMcpServer();
    if (computerUse) builtIn.push(computerUse);
    const github = this.#githubConnector?.mcpServer() ?? null;
    if (github && !configured.some((config) => config.name === github.name)) builtIn.push(github);
    return builtIn;
  }

  reportDrops(provider: AgentProvider, drops: readonly McpServerDrop[]): void {
    for (const drop of drops) {
      if (!this.#claimDropReport(provider, drop)) continue;
      this.#logger.warn("An MCP server was not given to a provider.", {
        provider,
        server: drop.name,
        reason: drop.reason,
        detail: this.redact(drop.detail),
      });
      if (drop.signIn) {
        this.reportSignInFailure(provider, drop.name, drop.detail);
        continue;
      }
      this.#hooks.emitError("mcp_server_not_started", this.redact(dropText(provider, drop)));
    }
  }

  #claimDropReport(provider: AgentProvider, drop: McpServerDrop): boolean {
    if (drop.reason === "command_not_found") {
      if (this.#reportedMissingCommands.get(drop.name) === drop.detail) return false;
      this.#reportedMissingCommands.set(drop.name, drop.detail);
      return true;
    }
    const key = [provider, drop.name, drop.reason, drop.detail].join("\u0000");
    if (this.#reportedDrops.has(key)) return false;
    this.#reportedDrops.add(key);
    return true;
  }

  reportSignInFailure(provider: AgentProvider, name: string, signInText: string): void {
    const config = this.#servers.listEnabled().find((row) => row.transport === "http" && row.name === name);
    const emit = (text: string) => this.#hooks.emitError("mcp_server_not_started", text);
    if (!config) {
      emit(signInText);
      return;
    }
    const keyText = sourceText("error.backend.mcpServerKeyForProvider", { provider: providerLabel(provider), name });
    Effect.runFork(
      this.inspect(config).pipe(
        Effect.timeoutOrElse({ duration: SIGN_IN_FAILURE_CHECK_MS, orElse: () => Effect.succeed(null) }),
        Effect.exit,
        Effect.flatMap((exit) =>
          Effect.sync(() => emit(Exit.isSuccess(exit) && exit.value?.needs === "key" ? keyText : signInText)),
        ),
        Effect.forkIn(this.#scope),
      ),
    );
  }

  redact(text: string): string {
    return redactMcpValues(text, this.#secretValues());
  }

  redactForAgent(text: string): string {
    return redactMcpValues(text, this.#secretValues(), redactSecrets);
  }

  redactModelText(text: string): string {
    return redactMcpModelText(text, this.#modelTextValues());
  }

  modelTextMask(): ModelTextMask {
    return modelTextMask(this.#modelTextValues());
  }

  #secretValues(): string[] {
    return [...mcpSecretValues(this.#servers.list()), ...this.#handoff.values()];
  }

  #modelTextValues(): string[] {
    return [...mcpModelTextValues(this.#servers.list()), ...this.#handoff.modelTextValues()];
  }
}

function dropText(provider: AgentProvider, drop: McpServerDrop): string {
  if (drop.reason === "failed_in_provider") return drop.detail;
  if (drop.reason === "unsupported_schema")
    return sourceText("error.backend.mcpServerToolSchemaUnsupported", {
      provider: providerLabel(provider),
      name: drop.name,
      tool: drop.detail,
    });
  if (drop.reason === "schema_check_pending")
    return sourceText("error.backend.mcpServerToolCheckPending", {
      provider: providerLabel(provider),
      name: drop.name,
    });
  if (drop.reason === "command_not_found" && isProgramPath(drop.detail))
    return sourceText("error.backend.mcpServerProgramMissing", { name: drop.name });
  return `${providerLabel(provider)} did not get the MCP server "${drop.name}". ${drop.detail}`;
}

function isProgramPath(detail: string): boolean {
  const command = sourceTextValues(detail, "error.backend.mcpCommandNotFound")?.command?.trim() ?? "";
  return command.startsWith("~") || isAbsolute(command);
}

export class McpGatewayFailed extends Schema.TaggedError<McpGatewayFailed>()("McpGatewayFailed", {
  cause: Schema.Defect(),
}) {}

export const { rewrap: toMcpGatewayFailed } = causeHelpers(McpGatewayFailed);
