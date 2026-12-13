import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { type IngressRoute, ROUTE_HOST_STATES } from "@openbot/contracts/signal-protocol/ingress-queue";
import type { Server } from "bun";
import { Context, Effect, Layer, ManagedRuntime, Option, Schema, Semaphore } from "effect";
import { goAwayRoute } from "./admin-go-away";
import {
  applyAuthEvent,
  createRemoteApiApp,
  decodeAuthEvent,
  prometheusMetrics,
  type SlackWorkspaceRemoval,
} from "./app";
import { AuthEventJournal } from "./auth-event-journal";
import { readRemoteApiConfig } from "./config";
import type { DiscordApi } from "./discord-api";
import { DiscordGateway, type DiscordGatewayHandoff } from "./discord-gateway";
import { SignalEntry } from "./entry";
import { SignalHandoff } from "./handoff";
import { IngressForward } from "./ingress-forward";
import type { RouteWake } from "./ingress-queue";
import { processLoadMetrics, startProcessLoad } from "./process-load";
import { makeResumeBatcher } from "./resume-batch";
import { sameSecret } from "./same-secret";
import { type SignalHostSocket, SignalService } from "./signal-service";
import {
  eachInTurns,
  openSnapshotInTurns,
  readSnapshotFile,
  type SignalStatePayload,
  type SnapshotPart,
  sealSnapshotInTurns,
  writeSnapshotFile,
} from "./state-snapshot";
import { TelegramBotApi } from "./telegram";
import {
  RemoteTokenError,
  RemoteTokenService,
  RemoteTokenUnavailableError,
  signServiceRequest,
  TELEGRAM_LINK_REFUSALS,
  TelegramFileTokens,
  type TelegramLinkAnswer,
} from "./tokens";
import { TurnRelays } from "./turn-relays";

const config = readRemoteApiConfig();
const ingressForward = new IngressForward(config.sessionSecret, config.ingressForwardTestLoopback);
const turnRelays = new TurnRelays(config);
const entry = new SignalEntry(config);
const turnRuntime = ManagedRuntime.make(turnRelays.watch());
await turnRuntime.runPromise(Effect.void);
class ControlPlaneError extends Schema.TaggedError<ControlPlaneError>()("ControlPlaneError", {
  message: Schema.String,
}) {}

const RESUME_CHECK_CONCURRENCY = 64;
const RESUME_CHECK_DEADLINE = "15 seconds";
const RESUME_BATCH_WAIT = "25 millis";
const RESUME_BATCH_CONCURRENCY = 128;
const RESUME_BATCH_RETRY_AFTER_MILLISECONDS = 10 * 60_000;
const HOST_WAKE_DEADLINE_MILLISECONDS = 10_000;
const HOST_HOME_BATCH_LIMIT = 100;
const HOST_HOME_RETRY_AFTER_MILLISECONDS = 30 * 60_000;
const HOST_HOME_SETTLE_MILLISECONDS = 2 * 60_000;
const HOST_HOME_REFUSE_MILLISECONDS = 5 * 60_000;

const ResumeValidation = Schema.Struct({ valid: Schema.Boolean });
const ResumeBatchValidation = Schema.Struct({ valid: Schema.Array(Schema.Boolean) });
const SlackValidation = Schema.Struct({ teams: Schema.Array(Schema.String) });
const TelegramValidation = Schema.Struct({
  chats: Schema.Array(Schema.Struct({ id: Schema.String, botId: Schema.String, linkedAt: Schema.Int })),
});
const TelegramLink = Schema.Struct({ hostId: Schema.String, linkedAt: Schema.Int });
const TelegramLinkRefused = Schema.Struct({
  error: Schema.Struct({ code: Schema.Literals(TELEGRAM_LINK_REFUSALS) }),
});
const DiscordValidation = Schema.Struct({ guilds: Schema.Array(Schema.String) });
const HostsHomedElsewhere = Schema.Struct({ hostIds: Schema.Array(Schema.String) });
const WebhookValidation = Schema.Struct({ routes: Schema.Array(Schema.String) });
const AuthEventPage = Schema.Struct({
  events: Schema.Array(Schema.Struct({ eventId: Schema.String, attemptedAt: Schema.Number, payload: Schema.String })),
  more: Schema.Boolean,
});
type AuthEventCursor = { attemptedAt: number; eventId: string };
const AUTH_EVENT_PAGE_LIMIT = 500;
const AUTH_EVENT_CATCH_UP_MILLISECONDS = 15_000;
const AUTH_EVENT_CATCH_UP_OVERLAP_MILLISECONDS = 120_000;
const SIGTERM_DRAIN_SLACK_MILLISECONDS = 15_000;
const RouteWakeAnswer = Schema.Struct({
  hostId: Schema.NullOr(Schema.String),
  state: Schema.Literals(ROUTE_HOST_STATES),
  home: Schema.optionalKey(Schema.Unknown),
});
const decodeIngressHome = Schema.decodeUnknownOption(
  Schema.Struct({ id: Schema.NullOr(Schema.String), url: Schema.String }),
);

function routeWakeOf({ home, ...wake }: typeof RouteWakeAnswer.Type): RouteWake {
  const decoded = home === undefined ? Option.none() : decodeIngressHome(home);
  return Option.isSome(decoded) ? { ...wake, home: decoded.value } : wake;
}

class ControlPlane extends Context.Service<
  ControlPlane,
  {
    validateResume(claims: import("./protocol").RemoteTicketClaims): Effect.Effect<boolean, ControlPlaneError>;
    validateSlackRoute(
      hostId: string,
      teams: import("@openbot/contracts/signal-protocol/slack-route").SlackRouteTeam[],
    ): Effect.Effect<string[], ControlPlaneError>;
    validateTelegramRoute(
      hostId: string,
      chats: import("@openbot/contracts/signal-protocol/telegram-route").TelegramRouteChat[],
    ): Effect.Effect<
      import("@openbot/contracts/signal-protocol/telegram-route").TelegramRouteChat[],
      ControlPlaneError
    >;
    linkTelegramChat(botId: string, chatId: string, code: string): Effect.Effect<TelegramLinkAnswer, ControlPlaneError>;
    validateDiscordRoute(
      hostId: string,
      guilds: import("@openbot/contracts/signal-protocol/discord-route").DiscordRouteGuild[],
    ): Effect.Effect<string[], ControlPlaneError>;
    validateWebhookRoute(
      hostId: string,
      routes: import("@openbot/contracts/signal-protocol/webhook-route").WebhookRoute[],
    ): Effect.Effect<string[], ControlPlaneError>;
    discordGuildRemoved(guildId: string): Effect.Effect<void, ControlPlaneError>;
    slackWorkspaceRemoved(removal: SlackWorkspaceRemoval): Effect.Effect<void, ControlPlaneError>;
    routeWake(route: IngressRoute, wake: boolean): Effect.Effect<RouteWake, ControlPlaneError>;
    supportsRouteWake(): Effect.Effect<boolean>;
    hostWake(hostId: string): Effect.Effect<RouteWake, ControlPlaneError>;
    reconcileDiscordGuilds(guildIds: string[], before: number): Effect.Effect<void, ControlPlaneError>;
    hostsHomedElsewhere(
      signalId: string,
      hostIds: readonly string[],
    ): Effect.Effect<readonly string[] | "unsupported", ControlPlaneError>;
    authEventsAfter(
      cursor: AuthEventCursor,
      timeoutMilliseconds: number,
    ): Effect.Effect<typeof AuthEventPage.Type, ControlPlaneError>;
  }
>()("@openbot/remote-api/ControlPlane") {
  static layer = Layer.effect(
    ControlPlane,
    Effect.gen(function* () {
      const scope = yield* Effect.scope;
      const ask = Effect.fn("ControlPlane.request")((path: string, payload: unknown, timeoutMilliseconds = 5_000) =>
        Effect.tryPromise({
          try: (signal) => {
            const body = JSON.stringify(payload);
            const timestamp = Math.floor(Date.now() / 1_000).toString();
            return fetch(new URL(path, config.controlPlaneUrl), {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "OpenBot-Timestamp": timestamp,
                "OpenBot-Signature": signServiceRequest(body, timestamp, config.authWebhookSecret),
              },
              body,
              signal: AbortSignal.any([signal, AbortSignal.timeout(timeoutMilliseconds)]),
            });
          },
          catch: () => new ControlPlaneError({ message: "The account service request failed." }),
        }),
      );
      const readJson = (response: Response) =>
        Effect.tryPromise({
          try: () => response.json(),
          catch: () => new ControlPlaneError({ message: "The account service response is invalid." }),
        });
      const releaseResponse = (response: Response) => {
        const body = response.body;
        return body
          ? Effect.tryPromise({ try: () => body.cancel(), catch: () => undefined }).pipe(
              Effect.catch(() => Effect.void),
            )
          : Effect.void;
      };
      const resumeChecks = Semaphore.makeUnsafe(RESUME_CHECK_CONCURRENCY);
      const unavailable = () => new ControlPlaneError({ message: "The account service is unavailable." });
      const invalidAnswer = () => new ControlPlaneError({ message: "The account service response is invalid." });
      const validateOne = (claims: import("./protocol").RemoteTicketClaims) =>
        Effect.acquireUseRelease(
          ask("/v2/remote/resume/validate", claims),
          (response) =>
            Effect.gen(function* () {
              if (response.status >= 500 || response.status === 429) return yield* unavailable();
              if (!response.ok) return false;
              const result = yield* readJson(response).pipe(
                Effect.flatMap(Schema.decodeUnknownEffect(ResumeValidation)),
                Effect.mapError(invalidAnswer),
              );
              return result.valid;
            }),
          releaseResponse,
        ).pipe(resumeChecks.withPermit);
      let batchUnsupportedUntil = 0;
      const validateBatch = (claims: readonly import("./protocol").RemoteTicketClaims[]) =>
        Date.now() < batchUnsupportedUntil
          ? Effect.succeed("unsupported" as const)
          : Effect.acquireUseRelease(
              ask("/v2/remote/resume/validate-batch", { claims }),
              (response) =>
                Effect.gen(function* () {
                  if (response.status >= 500 || response.status === 429) return yield* unavailable();
                  if (response.status === 404 || response.status === 405)
                    batchUnsupportedUntil = Date.now() + RESUME_BATCH_RETRY_AFTER_MILLISECONDS;
                  if (!response.ok) return "unsupported" as const;
                  const result = yield* readJson(response).pipe(
                    Effect.flatMap(Schema.decodeUnknownEffect(ResumeBatchValidation)),
                    Effect.mapError(invalidAnswer),
                  );
                  if (result.valid.length !== claims.length) return yield* invalidAnswer();
                  return { valid: result.valid };
                }),
              releaseResponse,
            );
      const validateInBatch = makeResumeBatcher({
        scope,
        wait: RESUME_BATCH_WAIT,
        concurrency: RESUME_BATCH_CONCURRENCY,
        batch: validateBatch,
        single: validateOne,
      });
      let hostHomesUnsupportedUntil = 0;
      return ControlPlane.of({
        hostsHomedElsewhere: Effect.fn("ControlPlane.hostsHomedElsewhere")((signalId, hostIds) =>
          Date.now() < hostHomesUnsupportedUntil
            ? Effect.succeed("unsupported" as const)
            : Effect.acquireUseRelease(
                ask("/v2/remote/signal-hosts/homed-elsewhere", { signal: signalId, hostIds }),
                (response) =>
                  Effect.gen(function* () {
                    if (response.status === 404 || response.status === 405) {
                      hostHomesUnsupportedUntil = Date.now() + HOST_HOME_RETRY_AFTER_MILLISECONDS;
                      return "unsupported" as const;
                    }
                    if (!response.ok) return yield* unavailable();
                    const result = yield* readJson(response).pipe(
                      Effect.flatMap(Schema.decodeUnknownEffect(HostsHomedElsewhere)),
                      Effect.mapError(invalidAnswer),
                    );
                    return result.hostIds;
                  }),
                releaseResponse,
              ),
        ),
        validateResume: Effect.fn("ControlPlane.validateResume")(
          (claims) => validateInBatch(claims),
          Effect.timeoutOrElse({
            duration: RESUME_CHECK_DEADLINE,
            orElse: () => Effect.fail(unavailable()),
          }),
        ),
        validateSlackRoute: Effect.fn("ControlPlane.validateSlackRoute")((hostId, teams) =>
          Effect.acquireUseRelease(
            ask("/v2/remote/slack-route/validate", { hostId, teams }),
            (response) =>
              Effect.gen(function* () {
                if (!response.ok)
                  return yield* new ControlPlaneError({
                    message: "The account service did not confirm the Slack route.",
                  });
                const result = yield* readJson(response).pipe(
                  Effect.flatMap(Schema.decodeUnknownEffect(SlackValidation)),
                  Effect.mapError(() => new ControlPlaneError({ message: "The account service response is invalid." })),
                );
                return [...result.teams];
              }),
            releaseResponse,
          ),
        ),
        validateDiscordRoute: Effect.fn("ControlPlane.validateDiscordRoute")((hostId, guilds) =>
          Effect.acquireUseRelease(
            ask("/v2/remote/discord-route/validate", { hostId, guilds }),
            (response) =>
              Effect.gen(function* () {
                if (!response.ok)
                  return yield* new ControlPlaneError({
                    message: "The account service did not confirm the Discord route.",
                  });
                const result = yield* readJson(response).pipe(
                  Effect.flatMap(Schema.decodeUnknownEffect(DiscordValidation)),
                  Effect.mapError(() => new ControlPlaneError({ message: "The account service response is invalid." })),
                );
                return [...result.guilds];
              }),
            releaseResponse,
          ),
        ),
        validateWebhookRoute: Effect.fn("ControlPlane.validateWebhookRoute")((hostId, routes) =>
          Effect.acquireUseRelease(
            ask("/v2/remote/webhook-route/validate", { hostId, routes }),
            (response) =>
              Effect.gen(function* () {
                if (!response.ok)
                  return yield* new ControlPlaneError({
                    message: "The account service did not confirm the webhook route.",
                  });
                const result = yield* readJson(response).pipe(
                  Effect.flatMap(Schema.decodeUnknownEffect(WebhookValidation)),
                  Effect.mapError(() => new ControlPlaneError({ message: "The account service response is invalid." })),
                );
                return [...result.routes];
              }),
            releaseResponse,
          ),
        ),
        reconcileDiscordGuilds: Effect.fn("ControlPlane.reconcileDiscordGuilds")((guildIds, before) =>
          Effect.acquireUseRelease(
            ask("/v2/remote/discord-route/reconcile", { guilds: guildIds, before }),
            (response) =>
              response.ok
                ? Effect.void
                : Effect.fail(
                    new ControlPlaneError({ message: "The account service did not reconcile the Discord guilds." }),
                  ),
            releaseResponse,
          ),
        ),
        routeWake: Effect.fn("ControlPlane.routeWake")((route, wake) =>
          Effect.acquireUseRelease(
            ask("/v2/remote/route-wake", { route, wake }, 30_000),
            (response) =>
              Effect.gen(function* () {
                if (response.status === 404) return { hostId: null, state: "not_hosted" as const };
                if (!response.ok)
                  return yield* new ControlPlaneError({
                    message: "The account service did not answer the route wake.",
                  });
                return yield* readJson(response).pipe(
                  Effect.flatMap(Schema.decodeUnknownEffect(RouteWakeAnswer)),
                  Effect.map(routeWakeOf),
                  Effect.mapError(() => new ControlPlaneError({ message: "The account service response is invalid." })),
                );
              }),
            releaseResponse,
          ),
        ),
        hostWake: Effect.fn("ControlPlane.hostWake")((hostId) =>
          Effect.acquireUseRelease(
            ask("/v2/remote/host-wake", { hostId, wake: true }, HOST_WAKE_DEADLINE_MILLISECONDS),
            (response) =>
              Effect.gen(function* () {
                if (response.status === 404) return { hostId: null, state: "not_hosted" as const };
                if (!response.ok)
                  return yield* new ControlPlaneError({ message: "The account service did not answer the host wake." });
                return yield* readJson(response).pipe(
                  Effect.flatMap(Schema.decodeUnknownEffect(RouteWakeAnswer)),
                  Effect.map(routeWakeOf),
                  Effect.mapError(() => new ControlPlaneError({ message: "The account service response is invalid." })),
                );
              }),
            releaseResponse,
          ),
        ),
        supportsRouteWake: Effect.fn("ControlPlane.supportsRouteWake")(() =>
          Effect.acquireUseRelease(
            ask("/v2/remote/route-wake", { route: { platform: "slack", appId: "A0", teamId: "T0" }, wake: false }),
            (response) => Effect.succeed(response.ok),
            releaseResponse,
          ).pipe(Effect.catch(() => Effect.succeed(false))),
        ),
        authEventsAfter: Effect.fn("ControlPlane.authEventsAfter")((cursor, timeoutMilliseconds) =>
          Effect.acquireUseRelease(
            ask("/v2/remote/auth-events", { after: cursor, limit: AUTH_EVENT_PAGE_LIMIT }, timeoutMilliseconds),
            (response) =>
              Effect.gen(function* () {
                if (!response.ok)
                  return yield* new ControlPlaneError({
                    message: "The account service did not return the auth events.",
                  });
                return yield* readJson(response).pipe(
                  Effect.flatMap(Schema.decodeUnknownEffect(AuthEventPage)),
                  Effect.mapError(() => new ControlPlaneError({ message: "The account service response is invalid." })),
                );
              }),
            releaseResponse,
          ),
        ),
        discordGuildRemoved: Effect.fn("ControlPlane.discordGuildRemoved")((guildId) =>
          Effect.acquireUseRelease(
            ask("/v2/remote/discord-route/removed", { guildId }),
            (response) =>
              response.ok
                ? Effect.void
                : Effect.fail(
                    new ControlPlaneError({ message: "The account service did not unlink the Discord guild." }),
                  ),
            releaseResponse,
          ),
        ),
        slackWorkspaceRemoved: Effect.fn("ControlPlane.slackWorkspaceRemoved")((removal) =>
          Effect.acquireUseRelease(
            ask("/v2/remote/slack-route/removed", removal),
            (response) =>
              response.ok || response.status === 404
                ? Effect.void
                : Effect.fail(
                    new ControlPlaneError({ message: "The account service did not unlink the Slack workspace." }),
                  ),
            releaseResponse,
          ),
        ),
        validateTelegramRoute: Effect.fn("ControlPlane.validateTelegramRoute")((hostId, chats) =>
          Effect.acquireUseRelease(
            ask("/v2/remote/telegram-route/validate", {
              hostId,
              chats: chats.map(({ id, botId, linkedAt }) => ({ id, botId, linkedAt })),
            }),
            (response) =>
              Effect.gen(function* () {
                if (!response.ok)
                  return yield* new ControlPlaneError({
                    message: "The account service did not confirm the Telegram route.",
                  });
                const result = yield* readJson(response).pipe(
                  Effect.flatMap(Schema.decodeUnknownEffect(TelegramValidation)),
                  Effect.mapError(() => new ControlPlaneError({ message: "The account service response is invalid." })),
                );
                return [...result.chats];
              }),
            releaseResponse,
          ),
        ),
        linkTelegramChat: Effect.fn("ControlPlane.linkTelegramChat")((botId, chatId, code) =>
          Effect.acquireUseRelease(
            ask("/v2/remote/telegram-route/link", { botId, chatId, code }),
            (response) =>
              Effect.gen(function* () {
                if (response.status === 404) return "telegram_link_invalid";
                if (response.status === 409)
                  return yield* readJson(response).pipe(
                    Effect.flatMap(Schema.decodeUnknownEffect(TelegramLinkRefused)),
                    Effect.map((refused) => refused.error.code),
                    Effect.mapError(
                      () => new ControlPlaneError({ message: "The account service response is invalid." }),
                    ),
                  );
                if (!response.ok)
                  return yield* new ControlPlaneError({
                    message: "The account service did not link the Telegram chat.",
                  });
                const result = yield* readJson(response).pipe(
                  Effect.flatMap(Schema.decodeUnknownEffect(TelegramLink)),
                  Effect.mapError(() => new ControlPlaneError({ message: "The account service response is invalid." })),
                );
                return { hostId: result.hostId, linkedAt: result.linkedAt };
              }),
            releaseResponse,
          ),
        ),
      });
    }),
  );
}

const controlPlane = ManagedRuntime.make(ControlPlane.layer);
const controlPlaneService = await controlPlane.runPromise(ControlPlane);
const tokens = new RemoteTokenService(
  config,
  (claims) =>
    controlPlaneService.validateResume(claims).pipe(
      Effect.mapError(
        (error) =>
          new RemoteTokenUnavailableError({
            message: error.message,
            hostId: claims.hostId,
            sessionId: claims.sessionId,
            role: claims.role,
            authEpoch: claims.authEpoch,
          }),
      ),
    ),
  {
    turnHost: (hostId) => turnRelays.pick(hostId),
    validateSlackRoute: (hostId, teams) =>
      controlPlaneService
        .validateSlackRoute(hostId, teams)
        .pipe(Effect.mapError((error) => new RemoteTokenError({ message: error.message }))),
    validateTelegramRoute: (hostId, chats) =>
      controlPlaneService
        .validateTelegramRoute(hostId, chats)
        .pipe(Effect.mapError((error) => new RemoteTokenError({ message: error.message }))),
    linkTelegramChat: (botId, chatId, code) =>
      controlPlaneService
        .linkTelegramChat(botId, chatId, code)
        .pipe(Effect.mapError((error) => new RemoteTokenError({ message: error.message }))),
    validateDiscordRoute: (hostId, guilds) =>
      controlPlaneService
        .validateDiscordRoute(hostId, guilds)
        .pipe(Effect.mapError((error) => new RemoteTokenError({ message: error.message }))),
    validateWebhookRoute: (hostId, routes) =>
      controlPlaneService
        .validateWebhookRoute(hostId, routes)
        .pipe(Effect.mapError((error) => new RemoteTokenError({ message: error.message }))),
  },
);
await controlPlane.runPromise(tokens.initialize());
const signal = new SignalService(
  tokens,
  config.maximumConnectionsPerUser,
  config.maximumConnectionsPerIp,
  config.maximumMessagesPerMinute,
  undefined,
  {
    discord: config.discord !== null,
    telegram: config.telegram
      ? { bot: new TelegramBotApi(config.telegram), files: new TelegramFileTokens(config.sessionSecret) }
      : null,
    routeWaker: (await controlPlane.runPromise(controlPlaneService.supportsRouteWake()))
      ? (route, wake) => controlPlaneService.routeWake(route, wake).pipe(Effect.catch(() => Effect.succeed(null)))
      : null,
    hostWaker: (hostId) => controlPlaneService.hostWake(hostId).pipe(Effect.catch(() => Effect.succeed(null))),
    fork: (work) => void signalRuntime.runFork(work),
    isEntry: () => entry.isEntry,
    homeWatch: config.signalId !== null,
  },
);
const tlsPaths =
  config.tlsCertificatePath && config.tlsPrivateKeyPath
    ? { certificate: config.tlsCertificatePath, privateKey: config.tlsPrivateKeyPath }
    : undefined;

const signalRuntime = ManagedRuntime.make(signal.dependencies);
const discordConfig = config.discord;
if (!discordConfig) {
  console.log("OpenBot Discord is off: DISCORD_BOT_TOKEN and DISCORD_APPLICATION_ID are not both set and valid.");
}
let discordApi: DiscordApi | null = null;
let discordGateway: DiscordGateway["Service"] | null = null;
let takeOverDiscord: (handoff: DiscordGatewayHandoff | null) => void = () => undefined;
let discordTakeover: Promise<DiscordGatewayHandoff | null> = Promise.resolve(null);
let discordReleased = false;
let discordStopped = false;
const discordWhileEntry: Effect.Effect<void> = discordConfig
  ? Effect.scoped(
      Effect.gen(function* () {
        const takeover = yield* Effect.promise(() => discordTakeover);
        discordTakeover = Promise.resolve(null);
        if (discordReleased) return yield* Effect.never;
        const services = yield* Layer.build(
          DiscordGateway.layer(
            discordConfig,
            signal,
            {
              removed: (guildId) => controlPlaneService.discordGuildRemoved(guildId),
              reconcile: (guildIds, before) => controlPlaneService.reconcileDiscordGuilds(guildIds, before),
            },
            takeover,
          ),
        );
        const gateway = Context.get(services, DiscordGateway);
        discordGateway = gateway;
        discordApi = gateway.api;
        if (discordReleased) yield* gateway.handOver;
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            discordApi = null;
            discordGateway = null;
          }),
        );
        return yield* Effect.never;
      }),
    )
  : Effect.void;
const startedAt = Date.now();
const processLoad = startProcessLoad();
let lastAuthEventAt: number | null = null;
const stateDirectory = config.stateDirectory;
const authEventJournal = stateDirectory
  ? new AuthEventJournal(join(stateDirectory, "auth-events"), config.sessionSecret)
  : null;
const servers = new Set<Server<unknown>>();
const statePayload = (): SignalStatePayload => {
  const cutoffs = signal.cutoffs;
  return {
    version: 1,
    signalId: config.signalId ?? "",
    writtenAt: Date.now(),
    lastAuthEventAt,
    ticketCutoff: cutoffs.ticket,
    routeCutoff: cutoffs.route,
    trusted: tokens.exportTrustedResumeTokens(),
    refusals: signal.exportRefusals(),
  };
};
const writeSnapshotNow = (directory: string) =>
  controlPlane.runPromise(
    Effect.tryPromise(() => sealSnapshotInTurns(statePayload(), config.sessionSecret)).pipe(
      Effect.flatMap((sealed) => writeSnapshotFile(directory, sealed)),
      Effect.catch(() => Effect.sync(() => console.error("OpenBot Signal could not write its state snapshot."))),
    ),
  );
let pendingSnapshotWrite: Promise<void> | null = null;
const writeSnapshot = (): Promise<void> => {
  if (!stateDirectory) return Promise.resolve();
  const run = () => writeSnapshotNow(stateDirectory);
  const write = (pendingSnapshotWrite ?? Promise.resolve()).then(run, run);
  pendingSnapshotWrite = write;
  const settle = () => {
    if (pendingSnapshotWrite === write) pendingSnapshotWrite = null;
  };
  void write.then(settle, settle);
  return write;
};
const writeSnapshotWhenIdle = () => {
  if (pendingSnapshotWrite === null && handoff.role === null && handoff.state !== "draining") void writeSnapshot();
};
const handoff = new SignalHandoff({
  healthPort: config.healthPort,
  mainPort: config.port,
  peerPort: config.handoffPeerPort,
  token: config.handoffToken,
  drainSeconds: config.drainSeconds,
  drainIngressPerSecond: config.drainIngressPerSecond,
  signal,
  tokens,
  runtime: signalRuntime,
  discordApi: () => discordApi,
  sealedState: () => sealSnapshotInTurns(statePayload(), config.sessionSecret),
  writeSnapshot,
  handle: (request) => app.handle(request),
  stopListening: () => {
    for (const server of servers) void server.stop(false);
  },
  discordHandOver: async () => {
    discordReleased = true;
    const handedOver = discordGateway ? await Effect.runPromise(discordGateway.handOver) : null;
    discordStopped = true;
    return handedOver;
  },
  discordTakeOver: (takeover) => takeOverDiscord(takeover),
  holdsDiscord: () => discordConfig !== null && !discordStopped,
  authEventApplied: () => {
    lastAuthEventAt = Date.now();
  },
  exit: () => shutdown(),
});
const healthServer = Bun.serve({
  hostname: config.healthHost,
  port: config.healthPort,
  routes: {
    "/health/live": () =>
      Response.json({
        service: "openbot-remote-api",
        status: "live",
        state: handoff.state,
        commit: config.sourceCommit,
      }),
    "/health/ready": () =>
      handoff.state === "ready"
        ? Response.json({ service: "openbot-remote-api", status: "ready", state: handoff.state })
        : Response.json({ service: "openbot-remote-api", status: "not_ready", state: handoff.state }, { status: 503 }),
    "/metrics": (request) => {
      const authorization = request.headers.get("Authorization") ?? "";
      if (!config.metricsToken || !sameSecret(authorization, `Bearer ${config.metricsToken}`))
        return new Response("Not found", { status: 404 });
      const processLines = processLoadMetrics(processLoad, handoff.peerAnswerMilliseconds());
      return new Response(prometheusMetrics(signal, turnRelays, entry, ingressForward, processLines), {
        headers: { "Content-Type": "text/plain; version=0.0.4" },
      });
    },
    ...handoff.routes(),
    "/admin/go-away": { POST: goAwayRoute(signal, config.adminToken) },
  },
  fetch: () => new Response("Not found", { status: 404 }),
});

type AuthEventCatchUp = "complete" | "late" | "unavailable";

const catchUpAuthEvents = async (since: number): Promise<AuthEventCatchUp> => {
  const deadline = Date.now() + AUTH_EVENT_CATCH_UP_MILLISECONDS;
  let cursor: AuthEventCursor = {
    attemptedAt: Math.max(0, since - AUTH_EVENT_CATCH_UP_OVERLAP_MILLISECONDS),
    eventId: "",
  };
  for (;;) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) return "late";
    const page = await controlPlane.runPromise(
      controlPlaneService.authEventsAfter(cursor, remaining).pipe(Effect.catch(() => Effect.succeed(null))),
    );
    if (!page) return Date.now() >= deadline ? "late" : "unavailable";
    for (const row of page.events) {
      const event = decodeAuthEvent(row.payload);
      if (event) applyAuthEvent(signal, event);
      cursor = { attemptedAt: row.attemptedAt, eventId: row.eventId };
    }
    if (page.events.length > 0) lastAuthEventAt = Date.now();
    if (!page.more) return "complete";
  }
};

const AUTH_EVENT_CATCH_UP_FAILURES: Record<Exclude<AuthEventCatchUp, "complete">, string> = {
  late: `the account service did not send them in ${AUTH_EVENT_CATCH_UP_MILLISECONDS} ms`,
  unavailable: "the account service did not answer",
};

const replayAuthEventJournal = async (since: number): Promise<boolean> => {
  if (!authEventJournal) return true;
  const journal = await Effect.runPromise(
    authEventJournal.read(Math.max(0, since - AUTH_EVENT_CATCH_UP_OVERLAP_MILLISECONDS)),
  );
  for (const body of journal.bodies) {
    const event = decodeAuthEvent(body);
    if (event) applyAuthEvent(signal, event);
  }
  if (journal.bodies.length > 0) lastAuthEventAt = Date.now();
  if (!journal.complete) console.error("OpenBot Signal could not read its auth event journal.");
  return journal.complete;
};

const laterTime = (first: number | null, second: number | null): number | null =>
  first === null ? second : second === null ? first : Math.max(first, second);

const importRefusalsInTurns = (parts: readonly SnapshotPart[]) =>
  eachInTurns(signal.importRefusalSteps(parts.map((part) => part.refusals)), () => undefined);

const importTrustedInTurns = (parts: readonly SnapshotPart[]) =>
  eachInTurns(parts, (part) => tokens.importTrustedResumeTokens(part.trusted, (token) => signal.refusesTrust(token)));

const restoreState = async (): Promise<void> => {
  const joined = await handoff.join();
  if (joined.kind === "refused") {
    console.error("OpenBot Signal could not join the running Signal process. It stops.");
    process.exit(1);
  }
  if (joined.kind === "joined") {
    const opened = await openSnapshotInTurns(joined.snapshot, config.sessionSecret, config.signalId ?? "", Date.now());
    if (!opened.ok) {
      console.error(`OpenBot Signal refused the state of the running process (${opened.reason}). It stops.`);
      process.exit(1);
    }
    discordTakeover = new Promise((resolve) => {
      takeOverDiscord = resolve;
    });
    if (!joined.discord) takeOverDiscord(null);
    handoff.link("old");
    await importRefusalsInTurns(opened.parts);
    signal.setCutoffs({ ticket: opened.head.ticketCutoff, route: opened.head.routeCutoff });
    await importTrustedInTurns(opened.parts);
    lastAuthEventAt = laterTime(lastAuthEventAt, opened.head.lastAuthEventAt);
    await replayAuthEventJournal(opened.head.writtenAt);
    const caughtUp = await catchUpAuthEvents(opened.head.writtenAt);
    if (caughtUp !== "complete")
      console.error(
        `OpenBot Signal could not read the recent auth events: ${AUTH_EVENT_CATCH_UP_FAILURES[caughtUp]}. The running process gave its state.`,
      );
    console.log("OpenBot Signal joined the running process and took its state.");
    return;
  }
  const sealed = stateDirectory ? await controlPlane.runPromise(readSnapshotFile(stateDirectory)) : null;
  if (!sealed) return;
  const opened = await openSnapshotInTurns(sealed, config.sessionSecret, config.signalId ?? "", Date.now());
  if (!opened.ok) {
    console.error(`OpenBot Signal refused its state snapshot (${opened.reason}). Each session is checked again.`);
    return;
  }
  await importRefusalsInTurns(opened.parts);
  const replayed = await replayAuthEventJournal(opened.head.writtenAt);
  const caughtUp = await catchUpAuthEvents(opened.head.writtenAt);
  if (!replayed) {
    console.error("OpenBot Signal did not restore its trusted sessions. Each session is checked again.");
    return;
  }
  if (caughtUp !== "complete") {
    console.error(
      `OpenBot Signal could not read the recent auth events: ${AUTH_EVENT_CATCH_UP_FAILURES[caughtUp]}. Each session is checked again.`,
    );
    return;
  }
  await importTrustedInTurns(opened.parts);
  signal.setCutoffs({
    ticket: signal.cutoffs.ticket,
    route: Math.min(signal.cutoffs.route, opened.head.routeCutoff),
  });
  lastAuthEventAt = laterTime(lastAuthEventAt, opened.head.lastAuthEventAt);
  console.log("OpenBot Signal restored its state snapshot.");
};
await restoreState();

const setTelegramWebhooks = () => {
  if (signal.telegram) void signalRuntime.runPromise(signal.telegram.bot.setWebhooks());
};
const entryRuntime = ManagedRuntime.make(
  entry.watch({
    whileEntry: discordWhileEntry,
    changed: (isEntry) =>
      Effect.sync(() => {
        if (!isEntry) signal.closeEntrySockets();
        else setTelegramWebhooks();
      }),
  }),
);
await entryRuntime.runPromise(Effect.void);
const app = createRemoteApiApp(config, signal, signalRuntime, turnRelays, entry, () => discordApi, {
  handoff: handoff.app,
  ingressForward,
  authEventApplied: () => {
    lastAuthEventAt = Date.now();
  },
  slackWorkspaceRemoved: (removal) => controlPlaneService.slackWorkspaceRemoved(removal),
  authEventStore: authEventJournal,
});
const listen = () => {
  app.listen({
    hostname: config.host,
    port: config.port,
    reusePort: true,
    ...(tlsPaths
      ? {
          tls: {
            cert: Bun.file(tlsPaths.certificate),
            key: Bun.file(tlsPaths.privateKey),
          },
        }
      : {}),
  });
  if (app.server) servers.add(app.server);
};
listen();
handoff.ready();
if (entry.isEntry && handoff.role === null) setTelegramWebhooks();
const snapshotTimer = stateDirectory ? setInterval(writeSnapshotWhenIdle, config.snapshotSeconds * 1_000) : null;
if (stateDirectory && handoff.role === null) void writeSnapshot();
console.log(`OpenBot Signal health is at http://${config.healthHost}:${healthServer.port} (${startedAt}).`);

const protocol = tlsPaths ? "https" : "http";
console.log(`OpenBot Remote API is ready at ${protocol}://${config.host}:${config.port}`);

const readCertificateFile = (path: string) =>
  Effect.tryPromise({
    try: (signal) => readFile(path, { signal }),
    catch: () => new ControlPlaneError({ message: "The TLS certificate could not be read." }),
  });

let certificateHash = await controlPlane.runPromise(tlsCertificateHash());
let pendingReload: Promise<void> | null = null;
let shuttingDown = false;
const certificateTimer = setInterval(() => void reloadTlsWhenChanged(), 5 * 60_000);
type HostHomeCheck = { host: SignalHostSocket } | { waitedHostId: string };

const hostHomeCheckId = (check: HostHomeCheck) => ("host" in check ? check.host.hostId : check.waitedHostId);

const moveHostsHomedElsewhere = Effect.fn("Signal.moveHostsHomedElsewhere")(function* (signalId: string) {
  const settledBefore = Date.now() - Math.min(HOST_HOME_SETTLE_MILLISECONDS, config.hostHomeCheckSeconds * 1_000);
  const checks: HostHomeCheck[] = [
    ...signal.settledHosts(signalId, settledBefore).map((host) => ({ host })),
    ...signal.waitingClientHosts(signalId, settledBefore).map((waitedHostId) => ({ waitedHostId })),
  ];
  let moved = 0;
  let sentHome = 0;
  for (let start = 0; start < checks.length; start += HOST_HOME_BATCH_LIMIT) {
    const batch = checks.slice(start, start + HOST_HOME_BATCH_LIMIT);
    const elsewhere = yield* controlPlaneService.hostsHomedElsewhere(signalId, [
      ...new Set(batch.map(hostHomeCheckId)),
    ]);
    if (elsewhere === "unsupported") return;
    const homedElsewhere = new Set(elsewhere);
    const found = batch.filter((check) => homedElsewhere.has(hostHomeCheckId(check)));
    moved += signal.moveHostsElsewhere(
      found.flatMap((check) => ("host" in check ? [check.host] : [])),
      Date.now() + HOST_HOME_REFUSE_MILLISECONDS,
    );
    sentHome += signal.sendWaitingClientsHome(
      signalId,
      found.flatMap((check) => ("waitedHostId" in check ? [check.waitedHostId] : [])),
      settledBefore,
    );
  }
  if (moved > 0) console.log(`OpenBot Signal closed ${moved} host sockets that have another Signal home.`);
  if (sentHome > 0)
    console.log(`OpenBot Signal sent ${sentHome} waiting clients to the other Signal home of their host.`);
});
let pendingHostHomeCheck: Promise<void> | null = null;
const checkHostHomes = () => {
  const signalId = config.signalId;
  if (!signalId || shuttingDown || handoff.state === "draining" || pendingHostHomeCheck) return;
  pendingHostHomeCheck = controlPlane
    .runPromise(moveHostsHomedElsewhere(signalId))
    .catch(() => {
      console.error("OpenBot Signal could not check the Signal homes of its hosts.");
    })
    .finally(() => {
      pendingHostHomeCheck = null;
    });
};
const hostHomeTimer = setInterval(checkHostHomes, config.hostHomeCheckSeconds * 1_000);

function reloadTlsWhenChanged(): Promise<void> {
  if (!tlsPaths || shuttingDown || handoff.state === "draining") return Promise.resolve();
  pendingReload ??= controlPlane
    .runPromise(reloadTlsEffect())
    .catch(() => {
      console.error("OpenBot Remote API could not reload its TLS certificate.");
    })
    .finally(() => {
      pendingReload = null;
    });
  return pendingReload;
}

const reloadTlsEffect = Effect.fn("Signal.reloadTls")(function* () {
  const nextHash = yield* tlsCertificateHash();
  if (shuttingDown || !nextHash || nextHash === certificateHash) return;
  if (handoff.state === "draining") return;
  const previous = app.server;
  yield* Effect.try({
    try: listen,
    catch: () => new ControlPlaneError({ message: "The Signal listener could not be restarted." }),
  });
  if (previous && previous !== app.server) {
    servers.delete(previous);
    void previous.stop(false);
  }
  certificateHash = nextHash;
  console.log("OpenBot Remote API reloaded its TLS certificate.");
});

function tlsCertificateHash(): Effect.Effect<string | null> {
  const certificatePath = config.tlsCertificatePath;
  const keyPath = config.tlsPrivateKeyPath;
  if (!certificatePath || !keyPath) return Effect.succeed(null);
  return Effect.all([readCertificateFile(certificatePath), readCertificateFile(keyPath)], { concurrency: 2 }).pipe(
    Effect.map(([certificate, key]) => createHash("sha256").update(certificate).update(key).digest("hex")),
    Effect.catch(() => Effect.succeed(null)),
  );
}

let pendingShutdown: Promise<void> | null = null;
function shutdown(): Promise<void> {
  shuttingDown = true;
  pendingShutdown ??= (async () => {
    clearInterval(certificateTimer);
    clearInterval(hostHomeTimer);
    if (snapshotTimer) clearInterval(snapshotTimer);
    processLoad.stop();
    await pendingSnapshotWrite?.catch(() => undefined);
    await handoff.releaseDiscord();
    handoff.close();
    healthServer.stop(true);
    await pendingReload;
    try {
      for (const server of servers) void server.stop(true);
      servers.clear();
      if (app.server) await app.stop(true);
      if (authEventJournal) await Effect.runPromise(authEventJournal.close());
    } finally {
      try {
        await entryRuntime.dispose();
        await signalRuntime.dispose();
        signal.close();
      } finally {
        await turnRuntime.dispose();
        await controlPlane.dispose();
      }
    }
    process.exit(0);
  })();
  return pendingShutdown;
}
const drainThenStop = () => {
  if (handoff.state === "starting") {
    void shutdown();
    return;
  }
  const bound = setTimeout(() => void shutdown(), handoff.drainMilliseconds() + SIGTERM_DRAIN_SLACK_MILLISECONDS);
  bound.unref();
  void handoff.drain().catch(() => shutdown());
};
process.once("SIGINT", () => void shutdown());
process.once("SIGTERM", drainThenStop);
