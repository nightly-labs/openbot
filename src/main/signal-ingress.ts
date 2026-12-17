import type { MessagingPlatform } from "@openbot/contracts/ipc";
import {
  INGRESS_TICKET_ROUTES,
  type IngressHomeRequest,
  type IngressRouteResult,
  type IngressRouteTicket,
  type IngressTicketRoute,
  type IngressTickets,
} from "@openbot/contracts/remote-control-plane";
import { isDynamicRecord, isNumber, isString } from "@openbot/contracts/runtime-values";
import { decodeSignalServerMessage } from "@openbot/contracts/signal-protocol/decode";
import { type DiscordApiRequest, decodeDiscordApiError } from "@openbot/contracts/signal-protocol/discord-api";
import { DISCORD_API_PATH } from "@openbot/contracts/signal-protocol/discord-route";
import type { GitHubDeliveryStatus } from "@openbot/contracts/signal-protocol/github-route";
import {
  INGRESS_QUEUE_CAPABILITY,
  openQueuedDelivery,
  type QueuedSignalMessage,
} from "@openbot/contracts/signal-protocol/ingress-queue";
import {
  INGRESS_RESUME_CAPABILITY,
  INGRESS_RESUME_ROUTE_KINDS,
  type IngressResumeRouteKind,
} from "@openbot/contracts/signal-protocol/ingress-resume";
import {
  INGRESS_ROUTES_CAPABILITY,
  SIGNAL_PROTOCOL_VERSION,
  type SignalClientMessage,
  type SignalServerMessage,
  SLACK_DELIVERY_RESPONSE_BYTES_LIMIT,
  type WebhookDeliveryStatus,
} from "@openbot/contracts/signal-protocol/messages";
import {
  TELEGRAM_CAPABILITY,
  type TelegramCallMethod,
  type TelegramCallParams,
  type TelegramCallResult,
} from "@openbot/contracts/signal-protocol/telegram-route";
import type { WatchRelayHostStatus } from "@openbot/contracts/signal-protocol/watch-relay";
import {
  WEBHOOK_SIGNATURE_FORMATS,
  type WebhookBodyType,
  type WebhookSignatureFormat,
} from "@openbot/contracts/signal-protocol/webhook-route";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import { Context, Deferred, Effect, Exit, Layer, ManagedRuntime, Option, Result, Scope, Semaphore } from "effect";
import { HttpsProxyAgent } from "https-proxy-agent";
import { decodeJwt } from "jose";
import WebSocket from "ws";
import {
  DiscordApiError,
  type DiscordUploadFile,
  type IngressAnswer,
  type IngressFailure,
  type IngressHandler,
  type IngressState,
  isSignalTelegramRefusal,
  type LinkedRoutePlatform,
  MessagingAdapterError,
  type MessagingIngress,
  TelegramCallError,
  type TelegramGateway,
} from "../backend/messaging/messaging-types";
import type { IngressQueueKey } from "./ingress-queue-key";
import { RemoteWorkflowError, remoteDecode } from "./remote-service-effects";
import { downloadTelegramFile, signalHttpOrigin, uploadTelegramFile } from "./telegram-files";

const logger = createOpenBotLogger("signal-ingress");

const CERTIFICATE_ERROR_CODES: ReadonlySet<string> = new Set([
  "CERT_CHAIN_TOO_LONG",
  "CERT_HAS_EXPIRED",
  "CERT_NOT_YET_VALID",
  "CERT_REJECTED",
  "CERT_REVOKED",
  "CERT_SIGNATURE_FAILURE",
  "CERT_UNTRUSTED",
  "DEPTH_ZERO_SELF_SIGNED_CERT",
  "ERR_TLS_CERT_ALTNAME_INVALID",
  "INVALID_CA",
  "SELF_SIGNED_CERT_IN_CHAIN",
  "UNABLE_TO_GET_ISSUER_CERT",
  "UNABLE_TO_GET_ISSUER_CERT_LOCALLY",
  "UNABLE_TO_DECRYPT_CERT_SIGNATURE",
  "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
]);

function queuedRoute(message: QueuedSignalMessage): string {
  if (message.type === "slack-delivery") return `slack:${message.teamId}`;
  if (message.type === "discord-delivery") return `discord:${message.guildId}`;
  return `telegram:${message.chatId}`;
}

type LinkedRouteTicket = IngressRouteTicket;

interface RouteFailure {
  error: string;
  cause: unknown;
}

type RouteIssue = IngressRouteTicket | RouteFailure;

type IssuedRoutes = Partial<Record<IngressTicketRoute, RouteIssue>>;

interface IngressBootstrap {
  ticket: string;
  signalUrl: string;
}

interface RouteRequest {
  requestId: string;
  socket: WebSocket;
  webhook: boolean;
  github: boolean;
  telegram: LinkedRouteTicket | null;
}

const TELEGRAM_NOT_CONFIGURED = "telegram_not_configured";

function routeFailure(cause: unknown): RouteFailure {
  return { error: isDynamicRecord(cause) && isString(cause.code) ? cause.code : "unavailable", cause };
}

function issuedRoute(result: IngressRouteResult): RouteIssue {
  return "error" in result ? { error: result.error, cause: { code: result.error } } : result;
}

function routeTicket(issue: RouteIssue | null | undefined): LinkedRouteTicket | null {
  return issue && "ticket" in issue ? issue : null;
}

function routeError(issue: RouteIssue | null | undefined): RouteFailure | null {
  return issue && "error" in issue ? issue : null;
}

function requiredRoute(issue: RouteIssue | undefined): Effect.Effect<LinkedRouteTicket | null, RemoteWorkflowError> {
  const failure = routeError(issue);
  return failure ? Effect.fail(new RemoteWorkflowError({ cause: failure.cause })) : Effect.succeed(routeTicket(issue));
}

type LinkedRouteIds = Record<LinkedRoutePlatform, ReadonlySet<string> | null>;

function linkedRouteIds(route: LinkedRouteTicket | null): ReadonlySet<string> | null {
  return route?.ids ? new Set(route.ids) : null;
}

type HelloRoutes = Partial<
  Pick<
    Extract<SignalClientMessage, { type: "hello" }>,
    "slackRoute" | "discordRoute" | "webhookRoute" | "telegramRoute" | "githubRoute"
  >
>;

interface IngressOpening {
  signalUrl: string;
  token: string;
  routes: HelloRoutes;
  resumed: boolean;
  placed: boolean;
  webhookMissing: boolean;
  githubMissing: boolean;
  githubIncomplete: boolean;
  telegramMissing: boolean;
  telegramIssued: boolean;
  linkedRoutes: LinkedRouteIds;
}

interface IngressResumeGrant {
  hostId: string;
  signalUrl: string;
  placed: boolean;
  token: string;
  expiresAt: number;
  kinds: Set<IngressResumeRouteKind>;
  linkedRoutes: LinkedRouteIds;
}

type IngressRouteWants = Record<IngressResumeRouteKind, boolean>;

function resumeGrantRoutes(token: string): Pick<IngressResumeGrant, "kinds" | "linkedRoutes"> | null {
  const routes = Result.getOrNull(Result.try(() => decodeJwt(token).routes));
  if (!isDynamicRecord(routes)) return null;
  return {
    kinds: new Set(INGRESS_RESUME_ROUTE_KINDS.filter((kind) => Array.isArray(routes[kind]))),
    linkedRoutes: { slack: resumeRouteIds(routes.slack), telegram: resumeRouteIds(routes.telegram) },
  };
}

function resumeRouteIds(value: unknown): ReadonlySet<string> | null {
  if (!Array.isArray(value)) return null;
  return new Set(value.flatMap((entry: unknown) => (isDynamicRecord(entry) && isString(entry.id) ? [entry.id] : [])));
}

function resumedOpening(grant: IngressResumeGrant): IngressOpening {
  return {
    signalUrl: grant.signalUrl,
    token: grant.token,
    routes: {},
    resumed: true,
    placed: grant.placed,
    webhookMissing: false,
    githubMissing: false,
    githubIncomplete: false,
    telegramMissing: false,
    telegramIssued: grant.kinds.has("telegram"),
    linkedRoutes: grant.linkedRoutes,
  };
}

const BACKOFF_START_MS = 2_000;
const BACKOFF_LIMIT_MS = 5 * 60_000;
const GITHUB_BACKOFF_LIMIT_MS = 60_000;
const ONLINE_CLOSE_SPREAD_MS = 14_000;
const PING_INTERVAL_MS = 30_000;
const PONG_TIMEOUT_MS = 10_000;
const READY_TIMEOUT_MS = 15_000;
const INGRESS_RESUME_MARGIN_MS = 30_000;
const INGRESS_HOME_FAILURE_MS = 30 * 60_000;
const INGRESS_RESUME_REFUSAL_CLOSE_CODES: ReadonlySet<number> = new Set([1003, 1008, 1009]);
const SIGNAL_TRY_AGAIN_LATER_CLOSE_CODE = 1013;
const DISCORD_SESSION_WAIT_MS = 15_000;
const DISCORD_CALL_TIMEOUT_MS = 60_000;
const TELEGRAM_READY_TIMEOUT_MS = 10_000;
const TELEGRAM_CALL_TIMEOUT_MS = 20_000;

export interface SignalIngressOptions {
  hostId(): string | null;
  signedIn(): boolean;
  issueTicket(hostId: string): Effect.Effect<{ ticket: string; signalUrl: string }, RemoteWorkflowError>;
  issueSlackRoute(hostId: string): Effect.Effect<LinkedRouteTicket, RemoteWorkflowError>;
  issueDiscordRoute(hostId: string): Effect.Effect<string, RemoteWorkflowError>;
  issueWebhookRoute(hostId: string): Effect.Effect<string, RemoteWorkflowError>;
  issueGitHubRoute(hostId: string): Effect.Effect<GitHubRouteIssue, RemoteWorkflowError>;
  issueTelegramRoute?(hostId: string): Effect.Effect<LinkedRouteTicket, RemoteWorkflowError>;
  issueIngressTickets?(
    hostId: string,
    routes: readonly IngressTicketRoute[],
    ingressHome: IngressHomeRequest,
  ): Effect.Effect<IngressTickets | "unsupported", RemoteWorkflowError>;
  queueKey?(): Effect.Effect<IngressQueueKey | null>;
  resolveProxy?(url: string): Effect.Effect<string>;
}

const CHROMIUM_PROXY_RULE = /^(PROXY|HTTPS)\s+(\S+)$/u;

export function proxyUrlFromRules(rules: string): string | null {
  for (const rule of rules.split(";").map((entry) => entry.trim())) {
    if (rule === "DIRECT") return null;
    const match = CHROMIUM_PROXY_RULE.exec(rule);
    const url = match ? `${match[1] === "HTTPS" ? "https" : "http"}://${match[2]}` : null;
    if (url && URL.canParse(url)) return url;
  }
  return null;
}

class SignalIngressAccount extends Context.Service<
  SignalIngressAccount,
  {
    ticket(hostId: string): Effect.Effect<{ ticket: string; signalUrl: string }, RemoteWorkflowError>;
    slackRoute(hostId: string): Effect.Effect<LinkedRouteTicket, RemoteWorkflowError>;
    discordRoute(hostId: string): Effect.Effect<string, RemoteWorkflowError>;
    webhookRoute(hostId: string): Effect.Effect<string, RemoteWorkflowError>;
    githubRoute(hostId: string): Effect.Effect<GitHubRouteIssue, RemoteWorkflowError>;
    telegramRoute(hostId: string): Effect.Effect<LinkedRouteTicket, RemoteWorkflowError>;
    ingressTickets(
      hostId: string,
      routes: readonly IngressTicketRoute[],
      ingressHome: IngressHomeRequest,
    ): Effect.Effect<IngressTickets | "unsupported", RemoteWorkflowError>;
  }
>()("openbot/main/SignalIngressAccount") {
  static layer(options: SignalIngressOptions) {
    return Layer.succeed(
      SignalIngressAccount,
      SignalIngressAccount.of({
        ticket: (hostId) => options.issueTicket(hostId),
        slackRoute: (hostId) => options.issueSlackRoute(hostId),
        discordRoute: (hostId) => options.issueDiscordRoute(hostId),
        webhookRoute: (hostId) => options.issueWebhookRoute(hostId),
        githubRoute: (hostId) => options.issueGitHubRoute(hostId),
        telegramRoute: (hostId) =>
          options.issueTelegramRoute
            ? options.issueTelegramRoute(hostId)
            : Effect.fail(new RemoteWorkflowError({ cause: { code: TELEGRAM_NOT_CONFIGURED } })),
        ingressTickets: (hostId, routes, ingressHome) =>
          options.issueIngressTickets
            ? options.issueIngressTickets(hostId, routes, ingressHome)
            : Effect.succeed("unsupported" as const),
      }),
    );
  }
}

interface DiscordSession {
  token: string;
  url: string;
}

export interface WebhookIngressDelivery {
  routeId: string;
  deliveryId: string;
  timestamp: string;
  signature: string;
  body: Uint8Array;
  format?: WebhookSignatureFormat;
  bodyType?: WebhookBodyType;
}

interface WebhookIngressAnswer {
  status: WebhookDeliveryStatus;
}

export type WebhookIngressHandler = (delivery: WebhookIngressDelivery) => Effect.Effect<WebhookIngressAnswer, unknown>;

export interface GitHubIngressDelivery {
  event: string;
  deliveryId: string;
  body: Uint8Array;
}

export interface GitHubRouteIssue {
  ticket: string;
  complete: boolean;
}

export interface GitHubIngressHandler {
  deliver(delivery: GitHubIngressDelivery): Effect.Effect<{ status: GitHubDeliveryStatus }, unknown>;
  offline(from: number, to: number): Effect.Effect<void>;
}

export interface WatchIngressDelivery {
  ticket: string;
  ts: number;
  proof: string;
  sealed: string;
}

export interface WatchIngressAnswer {
  status: WatchRelayHostStatus;
  sealed?: string;
}

export type WatchIngressHandler = (delivery: WatchIngressDelivery) => Effect.Effect<WatchIngressAnswer>;

function ticketAuthEpoch(ticket: string): number | null {
  const epoch = Result.getOrNull(Result.try(() => decodeJwt(ticket).authEpoch));
  return isNumber(epoch) && Number.isSafeInteger(epoch) ? epoch : null;
}

export class SignalIngress implements MessagingIngress {
  readonly #options: SignalIngressOptions;
  readonly #runtime: ManagedRuntime.ManagedRuntime<SignalIngressAccount, never>;
  readonly #scope = Scope.makeUnsafe();
  #disposing = false;
  readonly #listeners = new Set<(state: IngressState) => void>();
  readonly #holders = new Map<MessagingPlatform, number>();
  #state: IngressState = "unavailable";
  #failure: IngressFailure | null = null;
  #handler: IngressHandler | null = null;
  #socket: WebSocket | null = null;
  #retry: ReturnType<typeof setTimeout> | null = null;
  #ping: ReturnType<typeof setInterval> | null = null;
  #readyDeadline: ReturnType<typeof setTimeout> | null = null;
  #backoffMs = BACKOFF_START_MS;
  #generation = 0;
  #apiUrl: string | null = null;
  #discordSession: DiscordSession | null = null;
  #webhookHolders = 0;
  #webhookHandler: WebhookIngressHandler | null = null;
  #webhookReady = false;
  #webhookMissing = false;
  #webhookBackoffMs = BACKOFF_START_MS;
  #githubHolders = 0;
  #githubHandler: GitHubIngressHandler | null = null;
  #githubReady = false;
  #githubMissing = false;
  #githubIncomplete = false;
  #githubBackoffMs = BACKOFF_START_MS;
  #githubLostAt: number | null = null;
  #telegramMissing = false;
  #telegramBackoffMs = BACKOFF_START_MS;
  #combinedTickets = true;
  #routeRequest: RouteRequest | null = null;
  #watchHolders = 0;
  #watchHandler: WatchIngressHandler | null = null;
  #authEpoch: number | null = null;
  #directNext = false;
  #signalUrl: string | null = null;
  #placed = false;
  #entryOnlyUntil = 0;
  #resumeGrant: IngressResumeGrant | null = null;
  readonly #sessionListeners = new Set<(session: DiscordSession | null) => void>();
  readonly #routeListeners = new Set<(guildIds: ReadonlySet<string>) => void>();
  #discordGuilds: ReadonlySet<string> | null = null;
  readonly #linkedRouteListeners: Record<LinkedRoutePlatform, Set<(ids: ReadonlySet<string> | null) => void>> = {
    slack: new Set(),
    telegram: new Set(),
  };
  #pendingLinkedRoutes: LinkedRouteIds = { slack: null, telegram: null };
  #linkedRoutes: LinkedRouteIds = { slack: null, telegram: null };
  #capabilities = new Set<string>();
  #signalOrigin: string | null = null;
  readonly #telegramCalls = new Map<string, (answer: TelegramCallAnswer) => void>();
  #queueKey: IngressQueueKey | null = null;
  readonly #queuedOrder = Semaphore.makeUnsafe(1);
  readonly #queuedRoutes = new Map<string, Deferred.Deferred<void>>();

  readonly #loadQueueKey: Effect.Effect<IngressQueueKey | null>;

  constructor(options: SignalIngressOptions) {
    this.#options = options;
    this.#loadQueueKey = Effect.runSync(Effect.cached(options.queueKey?.() ?? Effect.succeed(null)));
    this.#runtime = ManagedRuntime.make(SignalIngressAccount.layer(options));
  }

  queueReady(): boolean {
    return Boolean(this.#queueKey) && this.#capabilities.has(INGRESS_QUEUE_CAPABILITY);
  }

  acquire(platform: MessagingPlatform): () => void {
    const before = this.#holders.get(platform) ?? 0;
    this.#holders.set(platform, before + 1);
    if (this.#holderTotal() === 1) this.#run(this.#open());
    else if (before === 0) this.reconnect();
    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.#holders.set(platform, (this.#holders.get(platform) ?? 1) - 1);
      if (this.#unheld()) this.#close();
    };
  }

  acquireWebhooks(): () => void {
    this.#webhookHolders += 1;
    if (this.#holderTotal() === 1) this.#run(this.#open());
    else if (this.#webhookHolders === 1) this.reconnect();
    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.#webhookHolders = Math.max(0, this.#webhookHolders - 1);
      if (this.#unheld()) this.#close();
    };
  }

  acquireGitHub(): () => void {
    this.#githubHolders += 1;
    if (this.#holderTotal() === 1) this.#run(this.#open());
    else if (this.#githubHolders === 1) this.reconnect();
    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.#githubHolders = Math.max(0, this.#githubHolders - 1);
      if (this.#githubHolders === 0) this.#githubLostAt = null;
      if (this.#unheld()) this.#close();
    };
  }

  acquireWatchRelay(): () => void {
    this.#watchHolders += 1;
    if (this.#holderTotal() === 1) this.#run(this.#open());
    else if (this.#watchHolders === 1) this.reconnect();
    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.#watchHolders = Math.max(0, this.#watchHolders - 1);
      if (this.#unheld()) this.#close();
      else if (this.#watchHolders === 0) this.reconnect();
    };
  }

  handleWatch(handler: WatchIngressHandler | null): void {
    this.#watchHandler = handler;
  }

  authEpoch(): number | null {
    return this.#state === "online" ? this.#authEpoch : null;
  }

  #unheld(): boolean {
    return this.#holderTotal() === 0;
  }

  #holderTotal(): number {
    return this.#held() + this.#webhookHolders + this.#githubHolders + this.#watchHolders;
  }

  #held(): number {
    let total = 0;
    for (const count of this.#holders.values()) total += count;
    return total;
  }

  #holds(platform: MessagingPlatform): boolean {
    return (this.#holders.get(platform) ?? 0) > 0;
  }

  state(): IngressState {
    return this.#state;
  }

  failure(): IngressFailure | null {
    return this.#failure;
  }

  onState(listener: (state: IngressState) => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  handle(handler: IngressHandler | null): void {
    this.#handler = handler;
  }

  handleWebhooks(handler: WebhookIngressHandler | null): void {
    this.#webhookHandler = handler;
  }

  readonly telegram: TelegramGateway = {
    available: () => this.#state === "online" && this.#capabilities.has(TELEGRAM_CAPABILITY),
    call: <M extends TelegramCallMethod>(botId: string, method: M, params: TelegramCallParams[M]) =>
      this.#telegramCall(botId, method, params),
    download: (fileToken, destination, maxBytes) =>
      Effect.suspend(() =>
        this.#signalOrigin
          ? downloadTelegramFile(this.#signalOrigin, fileToken, destination, maxBytes)
          : Effect.fail(telegramUnavailable()),
      ),
    upload: (uploadToken, path) =>
      Effect.suspend(() =>
        this.#signalOrigin
          ? uploadTelegramFile(this.#signalOrigin, uploadToken, path)
          : Effect.fail(telegramUnavailable()),
      ),
  };

  handleGitHub(handler: GitHubIngressHandler | null): void {
    this.#githubHandler = handler;
  }

  githubReady(): boolean {
    return this.#githubReady;
  }

  webhookReady(): boolean {
    return this.#webhookReady;
  }

  reconnect(): void {
    if (this.#unheld()) return;
    this.#close();
    this.#run(this.#open());
  }

  readonly discord = Effect.fn("SignalIngress.discord")(function* <A>(
    this: SignalIngress,
    request: DiscordApiRequest,
    decode: (value: unknown) => A,
    file?: DiscordUploadFile,
  ): Effect.fn.Return<A, MessagingAdapterError> {
    const session = yield* this.#awaitSession().pipe(
      Effect.timeoutOption(DISCORD_SESSION_WAIT_MS),
      Effect.map(Option.getOrNull),
    );
    if (!session) return yield* new MessagingAdapterError({ cause: new DiscordApiError(request.op, "unavailable") });
    const { token, url } = session;
    let body: string | FormData = JSON.stringify(request);
    if (file) {
      const form = new FormData();
      form.set("request", body);
      form.set("file", new Blob([new Uint8Array(file.bytes)], { type: file.mimeType }), "file");
      body = form;
    }
    const sent = body;
    const { status, text } = yield* Effect.tryPromise({
      try: async (signal) => {
        const response = await fetch(url, {
          method: "POST",
          headers: {
            authorization: `Bearer ${token}`,
            ...(typeof sent === "string" ? { "content-type": "application/json" } : {}),
          },
          body: sent,
          redirect: "error",
          signal: AbortSignal.any([signal, AbortSignal.timeout(DISCORD_CALL_TIMEOUT_MS)]),
        });
        return { status: response.status, text: await response.text() };
      },
      catch: () => new MessagingAdapterError({ cause: new DiscordApiError(request.op, "unreachable") }),
    });
    if (status >= 200 && status < 300)
      return yield* Effect.try({
        try: () => decode(JSON.parse(text)),
        catch: () => new MessagingAdapterError({ cause: new DiscordApiError(request.op, "invalid_answer") }),
      });
    const refused = Result.getOrNull(Result.try(() => decodeDiscordApiError(JSON.parse(text))));
    if (
      refused?.code === "unknown_guild" &&
      this.#discordSession === session &&
      this.#discordGuilds?.has(request.guildId)
    )
      this.#setDiscordGuilds(new Set([...this.#discordGuilds].filter((guildId) => guildId !== request.guildId)));
    return yield* new MessagingAdapterError({
      cause: new DiscordApiError(request.op, refused?.code ?? `http_${status}`, refused?.retryAfterMs),
    });
  });

  onDiscordRoutes(listener: (guildIds: ReadonlySet<string>) => void): () => void {
    this.#routeListeners.add(listener);
    return () => this.#routeListeners.delete(listener);
  }

  #setDiscordGuilds(guildIds: ReadonlySet<string>): void {
    this.#discordGuilds = guildIds;
    for (const listener of [...this.#routeListeners]) listener(guildIds);
  }

  onLinkedRoutes(platform: LinkedRoutePlatform, listener: (ids: ReadonlySet<string> | null) => void): () => void {
    const listeners = this.#linkedRouteListeners[platform];
    listeners.add(listener);
    const ids = this.#linkedRoutes[platform];
    if (ids) listener(ids);
    return () => listeners.delete(listener);
  }

  #setLinkedRoutes(routes: LinkedRouteIds): void {
    this.#linkedRoutes = routes;
    for (const platform of ["slack", "telegram"] as const)
      for (const listener of [...this.#linkedRouteListeners[platform]]) listener(routes[platform]);
  }

  #awaitSession(): Effect.Effect<DiscordSession | null> {
    return Effect.callback<DiscordSession | null>((resume) => {
      const current = this.#discordSession;
      if (current || this.#disposing || !this.#holds("discord")) {
        resume(Effect.succeed(current));
        return;
      }
      const listener = (session: DiscordSession | null) => {
        this.#sessionListeners.delete(listener);
        resume(Effect.succeed(session));
      };
      this.#sessionListeners.add(listener);
      return Effect.sync(() => this.#sessionListeners.delete(listener));
    });
  }

  readonly dispose = Effect.fn("SignalIngress.dispose")(function* (this: SignalIngress) {
    this.#disposing = true;
    this.#holders.clear();
    this.#close();
    this.#listeners.clear();
    this.#routeListeners.clear();
    this.#linkedRouteListeners.slack.clear();
    this.#linkedRouteListeners.telegram.clear();
    this.#webhookHandler = null;
    this.#webhookHolders = 0;
    this.#githubHandler = null;
    this.#githubHolders = 0;
    this.#watchHandler = null;
    this.#watchHolders = 0;
    yield* Scope.close(this.#scope, Exit.void);
    yield* this.#runtime.disposeEffect;
  }, Effect.uninterruptible);

  readonly #open = Effect.fn("SignalIngress.open")(function* (this: SignalIngress) {
    if (this.#disposing) return;
    const generation = ++this.#generation;
    this.#clearRetry();
    const hostId = this.#options.hostId();
    if (!this.#options.signedIn()) {
      this.#resumeGrant = null;
      return this.#wait("signed_out");
    }
    if (!hostId) return this.#wait("no_host");
    this.#setState("connecting");
    const telegram = this.#holds("telegram");
    const webhooks = this.#webhookHolders > 0;
    const github = this.#githubHolders > 0;
    const watchRelay = this.#watchHolders > 0;
    const wants: IngressRouteWants = {
      slack: this.#holds("slack"),
      discord: this.#holds("discord"),
      webhook: webhooks,
      github,
      telegram,
    };
    const grant = this.#usableResumeGrant(hostId, wants, watchRelay);
    const opening = grant ? resumedOpening(grant) : yield* this.#issueOpening(generation, hostId, wants, watchRelay);
    if (!opening) return;
    const proxyUrl = this.#directNext ? null : yield* this.#proxyFor(opening.signalUrl);
    const queueKey = yield* this.#loadQueueKey;
    this.#queueKey = queueKey;
    if (generation !== this.#generation || this.#unheld()) return;
    this.#webhookMissing = opening.webhookMissing;
    this.#githubMissing = opening.githubMissing || (opening.resumed && github && this.#githubMissing);
    this.#githubIncomplete = opening.githubIncomplete || (opening.resumed && github && this.#githubIncomplete);
    this.#telegramMissing = opening.telegramMissing;
    if (telegram && opening.telegramIssued) this.#telegramBackoffMs = BACKOFF_START_MS;
    this.#routeRequest = null;
    this.#pendingLinkedRoutes = opening.linkedRoutes;
    const socket = new WebSocket(opening.signalUrl, proxyUrl ? { agent: new HttpsProxyAgent(proxyUrl) } : {});
    this.#socket = socket;
    this.#clearReadyDeadline();
    this.#readyDeadline = setTimeout(() => {
      this.#readyDeadline = null;
      if (socket === this.#socket) socket.terminate();
    }, READY_TIMEOUT_MS);
    this.#authEpoch = ticketAuthEpoch(opening.token);
    this.#signalUrl = opening.signalUrl;
    this.#placed = opening.placed;
    this.#apiUrl = discordApiUrl(opening.signalUrl);
    this.#signalOrigin = signalHttpOrigin(opening.signalUrl);
    let opened = false;
    socket.on("open", () => {
      opened = true;
      if (socket === this.#socket) this.#failure = null;
      const hello: SignalClientMessage = {
        type: "hello",
        version: SIGNAL_PROTOCOL_VERSION,
        peer: "ingress",
        token: opening.token,
        ...opening.routes,
        ...(queueKey ? { queueKey: queueKey.publicKey } : {}),
        webhookFormats: [...WEBHOOK_SIGNATURE_FORMATS],
        ...(watchRelay ? { watchRelay: true } : {}),
        ingressResume: true,
        largeSlackBodies: true,
        largeWebhookBodies: true,
      };
      socket.send(JSON.stringify(hello));
    });
    socket.on("message", (data) => this.#run(this.#receive(socket, hostId, data.toString())));
    socket.on("pong", () => pongs.set(socket, true));
    socket.on("close", (code) => {
      if (socket !== this.#socket) return;
      const wasOnline = this.#state === "online";
      const refused = INGRESS_RESUME_REFUSAL_CLOSE_CODES.has(code);
      const resumeRefused = opening.resumed && !wasOnline && refused;
      logger.info("The Signal ingress socket closed.", { code, opened, resumed: opening.resumed });
      if (refused || code === SIGNAL_TRY_AGAIN_LATER_CLOSE_CODE || (opening.resumed && !wasOnline))
        this.#resumeGrant = null;
      if (opening.placed && !opening.resumed && !wasOnline) this.#entryOnlyUntil = Date.now() + INGRESS_HOME_FAILURE_MS;
      this.#socket = null;
      this.#directNext = proxyUrl !== null && !opened;
      this.#discordSession = null;
      this.#discordGuilds = null;
      this.#linkedRoutes = { slack: null, telegram: null };
      this.#endTelegram();
      this.#stopPing();
      this.#clearReadyDeadline();
      this.#webhookReady = false;
      this.#loseGitHub();
      if (this.#unheld()) return;
      if (resumeRefused) {
        this.#failure = null;
        this.#run(this.#open());
      } else this.#wait("unavailable", wasOnline ? ONLINE_CLOSE_SPREAD_MS : 0);
    });
    socket.on("error", (error: NodeJS.ErrnoException) => {
      const code = error.code ?? null;
      logger.warn("The Signal ingress socket failed.", { code, message: error.message });
      if (socket === this.#socket) this.#failure = code && CERTIFICATE_ERROR_CODES.has(code) ? "certificate" : null;
    });
  });

  readonly #issueOpening = Effect.fn("SignalIngress.issueOpening")(function* (
    this: SignalIngress,
    generation: number,
    hostId: string,
    wants: IngressRouteWants,
    watchRelay: boolean,
  ) {
    const account = yield* SignalIngressAccount;
    const { slack, discord, telegram, webhook: webhooks, github } = wants;
    let githubTicket: Effect.Effect<GitHubRouteIssue | null, RemoteWorkflowError> = github
      ? account.githubRoute(hostId)
      : Effect.succeed(null);
    if (github && (slack || discord || telegram || webhooks || watchRelay))
      githubTicket = githubTicket.pipe(
        Effect.catch((failure) =>
          Effect.sync(() => {
            logger.warn(
              "The GitHub route ticket is not available. The socket opens again later for GitHub.",
              toLogValue(failure.cause),
            );
            return null;
          }),
        ),
      );
    const ticketWants: Record<IngressTicketRoute, boolean> = { slack, discord, telegram, webhook: webhooks };
    const webhookOptional = slack || discord || telegram || github || watchRelay;
    const ingressHome = this.#ingressHomeRequest(wants, watchRelay);
    const issued = yield* Effect.all(
      [
        this.#issueRoutes(
          account,
          hostId,
          INGRESS_TICKET_ROUTES.filter((route) => ticketWants[route]),
          ingressHome,
        ),
        githubTicket,
      ],
      { concurrency: "unbounded" },
    ).pipe(
      Effect.flatMap(([tickets, githubRoute]) =>
        Effect.all([
          requiredRoute(tickets.routes.slack),
          requiredRoute(tickets.routes.discord),
          webhookOptional ? this.#optionalWebhook(tickets.routes.webhook) : requiredRoute(tickets.routes.webhook),
        ]).pipe(
          Effect.map(([slackRoute, discordRoute, webhookRoute]) => ({
            bootstrap: tickets.bootstrap,
            slackRoute,
            discordRoute,
            webhookRoute,
            telegramIssue: tickets.routes.telegram,
            githubRoute,
          })),
        ),
      ),
      Effect.result,
    );
    if (Result.isFailure(issued)) {
      logger.warn("The Signal ticket for the ingress socket is not available.", toLogValue(issued.failure.cause));
      if (generation !== this.#generation) return null;
      this.#failure = null;
      this.#wait("unavailable");
      return null;
    }
    const { bootstrap, slackRoute, discordRoute, webhookRoute, telegramIssue, githubRoute } = issued.success;
    const telegramRoute = routeTicket(telegramIssue);
    const telegramFailure = routeError(telegramIssue);
    if (telegramFailure) this.#logTelegramFailure(telegramFailure);
    const opening: IngressOpening = {
      signalUrl: bootstrap.signalUrl,
      token: bootstrap.ticket,
      placed: ingressHome === "place",
      routes: {
        ...(slackRoute === null ? {} : { slackRoute: slackRoute.ticket }),
        ...(discordRoute === null ? {} : { discordRoute: discordRoute.ticket }),
        ...(webhookRoute === null ? {} : { webhookRoute: webhookRoute.ticket }),
        ...(telegramRoute === null ? {} : { telegramRoute: telegramRoute.ticket }),
        ...(githubRoute === null ? {} : { githubRoute: githubRoute.ticket }),
      },
      resumed: false,
      webhookMissing: webhooks && webhookRoute === null,
      githubMissing: github && githubRoute?.complete !== true,
      githubIncomplete: githubRoute?.complete === false,
      telegramMissing: telegram && telegramRoute === null && telegramFailure?.error !== TELEGRAM_NOT_CONFIGURED,
      telegramIssued: telegramRoute !== null,
      linkedRoutes: { slack: linkedRouteIds(slackRoute), telegram: linkedRouteIds(telegramRoute) },
    };
    return opening;
  });

  #ingressHomeRequest(wants: IngressRouteWants, watchRelay: boolean): IngressHomeRequest {
    if (wants.discord || wants.github || watchRelay || Date.now() < this.#entryOnlyUntil) return "entry";
    return "place";
  }

  #usableResumeGrant(hostId: string, wants: IngressRouteWants, watchRelay: boolean): IngressResumeGrant | null {
    const grant = this.#resumeGrant;
    if (!grant) return null;
    const usable =
      grant.hostId === hostId &&
      grant.expiresAt * 1_000 - Date.now() > INGRESS_RESUME_MARGIN_MS &&
      INGRESS_RESUME_ROUTE_KINDS.every((kind) => wants[kind] === grant.kinds.has(kind)) &&
      (!grant.placed || this.#ingressHomeRequest(wants, watchRelay) === "place");
    if (!usable) this.#resumeGrant = null;
    return usable ? grant : null;
  }

  #keepResumeGrant(token: string, expiresAt: number): void {
    const hostId = this.#options.hostId();
    const signalUrl = this.#signalUrl;
    const routes = resumeGrantRoutes(token);
    if (!hostId || !signalUrl || !routes || !this.#capabilities.has(INGRESS_RESUME_CAPABILITY)) return;
    if (this.#holds("telegram") && !this.#telegramMissing) routes.kinds.add("telegram");
    this.#resumeGrant = { hostId, signalUrl, placed: this.#placed, token, expiresAt, ...routes };
  }

  readonly #receive = Effect.fn("SignalIngress.receive")(function* (
    this: SignalIngress,
    socket: WebSocket,
    hostId: string,
    text: string,
  ) {
    if (this.#disposing) return;
    const decoded = yield* remoteDecode(() => decodeSignalServerMessage(JSON.parse(text))).pipe(Effect.result);
    if (Result.isFailure(decoded)) {
      if (socket === this.#socket) socket.close(1002);
      return;
    }
    const message = decoded.success;
    if (!message) return;
    if (message.type !== "queued-delivery") {
      if (socket === this.#socket) yield* this.#dispatch(socket, message, false);
      return;
    }
    const { id, sealed } = message;
    const turn = yield* this.#queuedOrder.withPermit(
      Effect.gen({ self: this }, function* () {
        const key = this.#queueKey;
        const opened = key
          ? yield* Effect.tryPromise(() => openQueuedDelivery(key.privateKey, hostId, sealed)).pipe(
              Effect.catch(() => Effect.succeed(null)),
            )
          : null;
        if (!opened) return null;
        const route = queuedRoute(opened);
        const previous = this.#queuedRoutes.get(route);
        const done = Deferred.makeUnsafe<void>();
        this.#queuedRoutes.set(route, done);
        return { opened, route, previous, done };
      }),
    );
    yield* Effect.gen({ self: this }, function* () {
      if (turn) {
        if (turn.previous) yield* Deferred.await(turn.previous);
        yield* this.#dispatch(socket, turn.opened, true);
      } else logger.warn("A kept delivery from Signal could not be opened, and is dropped.");
      const current = this.#socket;
      if (current?.readyState !== WebSocket.OPEN || !this.#capabilities.has(INGRESS_QUEUE_CAPABILITY)) return;
      const ack: SignalClientMessage = { type: "queued-delivery-ack", version: SIGNAL_PROTOCOL_VERSION, id };
      current.send(JSON.stringify(ack));
    }).pipe(
      Effect.ensuring(
        Effect.sync(() => {
          if (!turn) return;
          Deferred.doneUnsafe(turn.done, Effect.void);
          if (this.#queuedRoutes.get(turn.route) === turn.done) this.#queuedRoutes.delete(turn.route);
        }),
      ),
    );
  });

  readonly #dispatch = Effect.fn("SignalIngress.dispatch")(function* (
    this: SignalIngress,
    socket: WebSocket,
    message: Exclude<SignalServerMessage, { type: "queued-delivery" }>,
    queued: boolean,
  ) {
    if (message.type === "ready") {
      this.#clearReadyDeadline();
      this.#failure = null;
      this.#capabilities = new Set(message.capabilities ?? []);
      this.#backoffMs = BACKOFF_START_MS;
      this.#startPing(socket);
      this.#setLinkedRoutes(this.#pendingLinkedRoutes);
      this.#setState("online");
      if (this.#telegramMissing && !this.#capabilities.has(TELEGRAM_CAPABILITY)) this.#telegramMissing = false;
      if (this.#githubIncomplete && !this.#capabilities.has(INGRESS_ROUTES_CAPABILITY)) this.#githubMissing = false;
      if (this.#routesMissing()) this.#retryRoutes();
      return;
    }
    if (message.type === "ingress-routes-result") {
      const request = this.#routeRequest;
      if (request?.requestId !== message.requestId || request.socket !== socket) return;
      this.#routeRequest = null;
      if (message.status === "accepted") {
        if (request.webhook) this.#webhookMissing = false;
        if (request.github) this.#githubMissing = false;
        if (request.telegram) {
          this.#telegramMissing = false;
          this.#telegramBackoffMs = BACKOFF_START_MS;
          this.#setLinkedRoutes({ ...this.#linkedRoutes, telegram: linkedRouteIds(request.telegram) });
        }
      } else logger.warn("Signal refused the missing route tickets. OpenBot tries again later.");
      if (this.#routesMissing()) this.#retryRoutes();
      return;
    }
    if (message.type === "ingress-resume") {
      this.#keepResumeGrant(message.token, message.expiresAt);
      return;
    }
    if (message.type === "webhook-ready") {
      this.#webhookReady = true;
      this.#webhookBackoffMs = BACKOFF_START_MS;
      return;
    }
    if (message.type === "github-ready") {
      this.#githubReady = true;
      if (!this.#githubMissing) this.#githubBackoffMs = BACKOFF_START_MS;
      const lostAt = this.#githubLostAt;
      this.#githubLostAt = null;
      const handler = this.#githubHandler;
      if (lostAt !== null && handler) yield* handler.offline(lostAt, Date.now());
      return;
    }
    if (message.type === "github-delivery") {
      const handler = this.#githubHandler;
      const answer = handler
        ? yield* handler
            .deliver({
              event: message.event,
              deliveryId: message.deliveryId,
              body: Buffer.from(message.bodyBase64, "base64"),
            })
            .pipe(Effect.catch(() => Effect.succeed({ status: 503 as const })))
        : { status: 503 as const };
      if (socket.readyState !== WebSocket.OPEN) return;
      const result: SignalClientMessage = {
        type: "github-delivery-result",
        version: SIGNAL_PROTOCOL_VERSION,
        requestId: message.requestId,
        status: answer.status,
      };
      socket.send(JSON.stringify(result));
      return;
    }
    if (message.type === "watch-delivery") {
      const handler = this.#watchHandler;
      const answer: WatchIngressAnswer = handler
        ? yield* handler({ ticket: message.ticket, ts: message.ts, proof: message.proof, sealed: message.sealed })
        : { status: 503 };
      if (socket.readyState !== WebSocket.OPEN) return;
      const result: SignalClientMessage = {
        type: "watch-delivery-result",
        version: SIGNAL_PROTOCOL_VERSION,
        requestId: message.requestId,
        status: answer.status,
        ...(answer.sealed === undefined ? {} : { sealed: answer.sealed }),
      };
      socket.send(JSON.stringify(result));
      return;
    }
    if (message.type === "error") {
      logger.warn("Signal refused the ingress socket.", { code: message.code });
      if (socket === this.#socket && this.#state !== "online") this.#failure = "refused";
      return;
    }
    if (message.type === "discord-session") {
      const url = this.#apiUrl;
      if (!url) return;
      const session = { token: message.token, url };
      this.#discordSession = session;
      for (const listener of [...this.#sessionListeners]) listener(session);
      this.#setDiscordGuilds(new Set(message.guilds));
      return;
    }
    if (message.type === "discord-delivery") {
      const handler = this.#handler;
      if (handler)
        yield* handler(message.guildId, { platform: "discord", delivery: message.delivery, queued }).pipe(
          Effect.catch(() => Effect.void),
        );
      return;
    }
    if (message.type === "telegram-call-result") {
      this.#telegramCalls.get(message.requestId)?.(message);
      return;
    }
    if (message.type === "telegram-delivery") {
      const chats = this.#linkedRoutes.telegram;
      if (message.linked === true && chats && !chats.has(message.chatId))
        this.#linkedRoutes = { ...this.#linkedRoutes, telegram: new Set([...chats, message.chatId]) };
      const handler = this.#handler;
      if (handler)
        yield* handler(message.chatId, {
          platform: "telegram",
          botId: message.botId,
          body: Buffer.from(message.bodyBase64, "base64"),
          linked: message.linked === true,
          queued,
        }).pipe(Effect.catch(() => Effect.void));
      return;
    }
    if (message.type === "webhook-delivery") {
      const handler = this.#webhookHandler;
      const answer = handler
        ? yield* handler({
            routeId: message.routeId,
            deliveryId: message.deliveryId,
            timestamp: message.timestamp,
            signature: message.signature,
            body: Buffer.from(message.bodyBase64, "base64"),
            ...(message.format ? { format: message.format } : {}),
            ...(message.bodyType ? { bodyType: message.bodyType } : {}),
          }).pipe(Effect.catch(() => Effect.succeed<WebhookIngressAnswer>({ status: 503 })))
        : { status: 503 as const };
      if (socket.readyState !== WebSocket.OPEN) return;
      const result: SignalClientMessage = {
        type: "webhook-delivery-result",
        version: SIGNAL_PROTOCOL_VERSION,
        requestId: message.requestId,
        status: answer.status,
      };
      socket.send(JSON.stringify(result));
      return;
    }
    if (message.type !== "slack-delivery") return;
    const handler = this.#handler;
    const answer: IngressAnswer = handler
      ? yield* handler(message.teamId, {
          platform: "slack",
          kind: message.kind,
          retryNum: message.retryNum,
          body: Buffer.from(message.bodyBase64, "base64"),
          queued,
        }).pipe(Effect.catch(() => Effect.succeed<IngressAnswer>({ status: 503 })))
      : { status: 503 };
    if (queued || socket.readyState !== WebSocket.OPEN) return;
    const body =
      answer.contentType && answer.body !== undefined && answer.body.length <= SLACK_DELIVERY_RESPONSE_BYTES_LIMIT
        ? { contentType: answer.contentType, body: answer.body }
        : {};
    const result: SignalClientMessage = {
      type: "slack-delivery-result",
      version: SIGNAL_PROTOCOL_VERSION,
      requestId: message.requestId,
      status: answer.status,
      ...body,
    };
    socket.send(JSON.stringify(result));
  });

  #run(operation: Effect.Effect<void, never, SignalIngressAccount>): void {
    if (this.#disposing) return;
    this.#runtime.runFork(
      operation.pipe(Effect.uninterruptible, Effect.forkIn(this.#scope, { startImmediately: true })),
    );
  }

  #wait(state: Exclude<IngressState, "online" | "connecting">, spreadMs = 0): void {
    this.#setState(state);
    if (this.#unheld() || this.#retry) return;
    const delay = this.#backoffMs * (0.5 + Math.random() / 2) + Math.random() * spreadMs;
    this.#backoffMs = Math.min(this.#backoffMs * 2, BACKOFF_LIMIT_MS);
    this.#retry = setTimeout(() => {
      this.#retry = null;
      this.#run(this.#open());
    }, delay);
  }

  #proxyFor(signalUrl: string): Effect.Effect<string | null> {
    const resolveProxy = this.#options.resolveProxy;
    if (!resolveProxy) return Effect.succeed(null);
    return resolveProxy(signalUrl.replace(/^ws/u, "http")).pipe(Effect.map(proxyUrlFromRules));
  }

  #retryRoutes(): void {
    if (this.#retry) return;
    let delay: number;
    if (this.#webhookMissing) {
      delay = this.#webhookBackoffMs * (0.5 + Math.random() / 2);
      this.#webhookBackoffMs = Math.min(this.#webhookBackoffMs * 2, BACKOFF_LIMIT_MS);
    } else if (this.#githubMissing) {
      delay = this.#githubBackoffMs * (0.5 + Math.random() / 2);
      this.#githubBackoffMs = Math.min(
        this.#githubBackoffMs * 2,
        this.#githubIncomplete ? GITHUB_BACKOFF_LIMIT_MS : BACKOFF_LIMIT_MS,
      );
    } else {
      delay = this.#telegramBackoffMs * (0.5 + Math.random() / 2);
      this.#telegramBackoffMs = Math.min(this.#telegramBackoffMs * 2, BACKOFF_LIMIT_MS);
    }
    this.#retry = setTimeout(() => {
      this.#retry = null;
      if (this.#capabilities.has(INGRESS_ROUTES_CAPABILITY)) this.#run(this.#addRoutes());
      else this.reconnect();
    }, delay);
  }

  #routesMissing(): boolean {
    return this.#webhookMissing || this.#githubMissing || this.#telegramMissing;
  }

  #issueRoutes(
    account: Context.Service.Shape<typeof SignalIngressAccount>,
    hostId: string,
    routes: readonly IngressTicketRoute[],
    ingressHome: IngressHomeRequest,
  ): Effect.Effect<{ bootstrap: IngressBootstrap; routes: IssuedRoutes }, RemoteWorkflowError> {
    const separate = Effect.suspend(() => this.#issueSeparateRoutes(account, hostId, routes));
    if (!this.#combinedTickets) return separate;
    return account.ingressTickets(hostId, routes, ingressHome).pipe(
      Effect.flatMap((issued) => {
        if (issued !== "unsupported") {
          const decoded: IssuedRoutes = {};
          for (const route of routes) {
            const result = issued.routes[route];
            if (result) decoded[route] = issuedRoute(result);
          }
          return Effect.succeed({ bootstrap: issued, routes: decoded });
        }
        this.#combinedTickets = false;
        logger.info("The account service has no combined ingress ticket route. OpenBot asks for each ticket.");
        return separate;
      }),
    );
  }

  #issueSeparateRoutes(
    account: Context.Service.Shape<typeof SignalIngressAccount>,
    hostId: string,
    routes: readonly IngressTicketRoute[],
  ): Effect.Effect<{ bootstrap: IngressBootstrap; routes: IssuedRoutes }, RemoteWorkflowError> {
    const issuers: Record<IngressTicketRoute, Effect.Effect<LinkedRouteTicket, RemoteWorkflowError>> = {
      slack: account.slackRoute(hostId),
      discord: account.discordRoute(hostId).pipe(Effect.map((ticket) => ({ ticket, ids: null }))),
      telegram: account.telegramRoute(hostId),
      webhook: account.webhookRoute(hostId).pipe(Effect.map((ticket) => ({ ticket, ids: null }))),
    };
    return Effect.all(
      [
        account.ticket(hostId),
        Effect.forEach(
          routes,
          (route) =>
            issuers[route].pipe(
              Effect.map((ticket): RouteIssue => ticket),
              Effect.catch((failure) => Effect.succeed(routeFailure(failure.cause))),
              Effect.map((issue) => [route, issue] as const),
            ),
          { concurrency: "unbounded" },
        ),
      ],
      { concurrency: "unbounded" },
    ).pipe(
      Effect.map(([bootstrap, issued]) => {
        const decoded: IssuedRoutes = {};
        for (const [route, issue] of issued) decoded[route] = issue;
        return { bootstrap, routes: decoded };
      }),
    );
  }

  #optionalWebhook(issue: RouteIssue | undefined): Effect.Effect<LinkedRouteTicket | null> {
    const failure = routeError(issue);
    if (!failure) return Effect.succeed(routeTicket(issue));
    return Effect.sync(() => {
      logger.warn(
        "The webhook route ticket is not available. The socket opens again later for webhooks.",
        toLogValue(failure.cause),
      );
      return null;
    });
  }

  #logTelegramFailure(failure: RouteFailure): void {
    if (failure.error === TELEGRAM_NOT_CONFIGURED)
      logger.warn("Telegram routing is not configured on the account service. OpenBot does not ask again now.");
    else
      logger.warn(
        "The Telegram route ticket is not available. OpenBot asks for it again later.",
        toLogValue(failure.cause),
      );
  }

  readonly #addRoutes = Effect.fn("SignalIngress.addRoutes")(function* (this: SignalIngress) {
    const socket = this.#socket;
    const generation = this.#generation;
    const hostId = this.#options.hostId();
    if (!socket || socket.readyState !== WebSocket.OPEN || !hostId || this.#disposing) return;
    const account = yield* SignalIngressAccount;
    const github = this.#githubMissing;
    const routes: IngressTicketRoute[] = [
      ...(this.#webhookMissing ? (["webhook"] as const) : []),
      ...(this.#telegramMissing ? (["telegram"] as const) : []),
    ];
    const issued = yield* Effect.all(
      [
        routes.length > 0
          ? this.#issueRoutes(account, hostId, routes, "keep").pipe(Effect.map((tickets) => tickets.routes))
          : Effect.succeed<IssuedRoutes>({}),
        github
          ? account
              .githubRoute(hostId)
              .pipe(
                Effect.catch(
                  (failure): Effect.Effect<GitHubRouteIssue | RouteFailure> =>
                    Effect.succeed(routeFailure(failure.cause)),
                ),
              )
          : Effect.succeed(null),
      ],
      { concurrency: "unbounded" },
    ).pipe(Effect.result);
    if (generation !== this.#generation || socket !== this.#socket) return;
    if (Result.isFailure(issued)) {
      logger.warn("The missing route tickets are not available.", toLogValue(issued.failure.cause));
      this.#retryRoutes();
      return;
    }
    const [issuedRoutes, githubIssue] = issued.success;
    const webhookRoute = routeTicket(issuedRoutes.webhook);
    const telegramRoute = routeTicket(issuedRoutes.telegram);
    const githubRoute = githubIssue && "ticket" in githubIssue ? githubIssue : null;
    if (github) this.#githubIncomplete = githubRoute?.complete === false;
    const telegramFailure = routeError(issuedRoutes.telegram);
    if (telegramFailure) {
      this.#logTelegramFailure(telegramFailure);
      if (telegramFailure.error === TELEGRAM_NOT_CONFIGURED) this.#telegramMissing = false;
    }
    if (!webhookRoute && !telegramRoute && !githubRoute) {
      if (this.#routesMissing()) this.#retryRoutes();
      return;
    }
    const requestId = crypto.randomUUID().replaceAll("-", "");
    this.#routeRequest = {
      requestId,
      socket,
      webhook: webhookRoute !== null,
      github: githubRoute?.complete === true,
      telegram: telegramRoute,
    };
    const request: SignalClientMessage = {
      type: "ingress-routes",
      version: SIGNAL_PROTOCOL_VERSION,
      requestId,
      ...(webhookRoute ? { webhookRoute: webhookRoute.ticket } : {}),
      ...(githubRoute ? { githubRoute: githubRoute.ticket } : {}),
      ...(telegramRoute ? { telegramRoute: telegramRoute.ticket } : {}),
    };
    socket.send(JSON.stringify(request));
  });

  #telegramCall<M extends TelegramCallMethod>(
    botId: string,
    method: M,
    params: TelegramCallParams[M],
  ): Effect.Effect<TelegramCallResult, MessagingAdapterError> {
    return Effect.gen({ self: this }, function* () {
      yield* this.#telegramReady();
      const socket = this.#socket;
      if (!socket || socket.readyState !== WebSocket.OPEN) return yield* telegramUnavailable();
      const requestId = crypto.randomUUID().replaceAll("-", "");
      const linkedChats = this.#linkedRoutes.telegram;
      const answer = yield* Effect.callback<TelegramCallAnswer>((resume) => {
        this.#telegramCalls.set(requestId, (value) => resume(Effect.succeed(value)));
        const request: SignalClientMessage = {
          type: "telegram-call",
          version: SIGNAL_PROTOCOL_VERSION,
          requestId,
          botId,
          method,
          params,
        };
        socket.send(JSON.stringify(request));
      }).pipe(
        Effect.timeoutOrElse({ duration: TELEGRAM_CALL_TIMEOUT_MS, orElse: () => Effect.succeed(TELEGRAM_TIMED_OUT) }),
        Effect.ensuring(Effect.sync(() => this.#telegramCalls.delete(requestId))),
      );
      if (answer.ok) return answer.result;
      const refused = new TelegramCallError(answer.errorCode, answer.description, answer.retryAfter ?? null);
      if (isSignalTelegramRefusal(refused) && "chat_id" in params)
        this.#forgetTelegramChat(socket, linkedChats, String(params.chat_id));
      return yield* new MessagingAdapterError({ cause: refused });
    });
  }

  #forgetTelegramChat(socket: WebSocket, linkedChats: ReadonlySet<string> | null, chatId: string): void {
    if (this.#socket !== socket || this.#linkedRoutes.telegram !== linkedChats || !linkedChats?.has(chatId)) return;
    this.#setLinkedRoutes({
      ...this.#linkedRoutes,
      telegram: new Set([...linkedChats].filter((linkedChatId) => linkedChatId !== chatId)),
    });
  }

  #telegramReady(): Effect.Effect<void, MessagingAdapterError> {
    if (this.telegram.available()) return Effect.void;
    if (this.#state === "online") return Effect.fail(telegramUnavailable());
    return Effect.callback<void>((resume) => {
      const stop = this.onState(() => {
        if (!this.telegram.available()) return;
        stop();
        resume(Effect.void);
      });
      return Effect.sync(stop);
    }).pipe(
      Effect.timeoutOrElse({ duration: TELEGRAM_READY_TIMEOUT_MS, orElse: () => Effect.fail(telegramUnavailable()) }),
    );
  }

  #endTelegram(): void {
    this.#capabilities = new Set();
    for (const settle of [...this.#telegramCalls.values()]) settle(TELEGRAM_UNAVAILABLE_ANSWER);
    this.#telegramCalls.clear();
  }

  #close(): void {
    this.#generation += 1;
    this.#resumeGrant = null;
    this.#clearRetry();
    this.#stopPing();
    this.#clearReadyDeadline();
    this.#endTelegram();
    const socket = this.#socket;
    this.#socket = null;
    this.#discordSession = null;
    this.#discordGuilds = null;
    this.#linkedRoutes = { slack: null, telegram: null };
    this.#webhookReady = false;
    this.#loseGitHub();
    if (this.#unheld()) for (const listener of [...this.#sessionListeners]) listener(null);
    socket?.close(1000);
    this.#backoffMs = BACKOFF_START_MS;
    this.#failure = null;
    this.#setState("unavailable");
  }

  #loseGitHub(): void {
    if (this.#githubReady && this.#githubHolders > 0) this.#githubLostAt ??= Date.now();
    this.#githubReady = false;
  }

  #setState(state: IngressState): void {
    if (state === this.#state) return;
    this.#state = state;
    for (const listener of this.#listeners) listener(state);
  }

  #clearRetry(): void {
    if (this.#retry) clearTimeout(this.#retry);
    this.#retry = null;
  }

  #clearReadyDeadline(): void {
    if (this.#readyDeadline) clearTimeout(this.#readyDeadline);
    this.#readyDeadline = null;
  }

  #startPing(socket: WebSocket): void {
    this.#stopPing();
    this.#ping = setInterval(() => {
      if (socket !== this.#socket) return;
      pongs.set(socket, false);
      socket.ping();
      setTimeout(() => {
        if (pongs.get(socket) === false) socket.terminate();
      }, PONG_TIMEOUT_MS);
    }, PING_INTERVAL_MS);
  }

  #stopPing(): void {
    if (this.#ping) clearInterval(this.#ping);
    this.#ping = null;
  }
}

const pongs = new WeakMap<WebSocket, boolean>();

type TelegramCallAnswer =
  | { ok: true; result: TelegramCallResult }
  | { ok: false; errorCode: number; description: string; retryAfter?: number };

const TELEGRAM_UNAVAILABLE_ANSWER: TelegramCallAnswer = { ok: false, errorCode: 503, description: "relay_unavailable" };
const TELEGRAM_TIMED_OUT: TelegramCallAnswer = { ok: false, errorCode: 504, description: "timeout" };

function telegramUnavailable(): MessagingAdapterError {
  return new MessagingAdapterError({ cause: new TelegramCallError(503, "relay_unavailable", null) });
}

function discordApiUrl(signalUrl: string): string {
  const url = new URL(signalUrl);
  url.protocol = url.protocol === "ws:" ? "http:" : "https:";
  url.pathname = DISCORD_API_PATH;
  url.search = "";
  url.hash = "";
  return url.toString();
}
