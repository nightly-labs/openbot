import { createHmac, timingSafeEqual } from "node:crypto";
import { GOOGLE_APPS_MONTH_PATTERN } from "@openbot/contracts/google-apps-usage";
import {
  DISCORD_ROUTE_AUDIENCE,
  DISCORD_ROUTE_GUILDS_LIMIT,
  type DiscordRouteGuild,
} from "@openbot/contracts/signal-protocol/discord-route";
import {
  GITHUB_ROUTE_AUDIENCE,
  GITHUB_ROUTE_REPOSITORIES_LIMIT,
  type GitHubRouteRepository,
} from "@openbot/contracts/signal-protocol/github-route";
import {
  GOOGLE_APPS_MAXIMUM_MONTHLY_CALLS,
  GOOGLE_APPS_RECEIPT_AUDIENCE,
  GOOGLE_MCP_MAXIMUM_DAILY_UNITS,
} from "@openbot/contracts/signal-protocol/google-oauth";
import {
  INGRESS_RESUME_AUDIENCE,
  INGRESS_RESUME_TTL_SECONDS,
  type IngressResumeRoutes,
} from "@openbot/contracts/signal-protocol/ingress-resume";
import {
  SLACK_ROUTE_AUDIENCE,
  SLACK_ROUTE_TEAMS_LIMIT,
  type SlackRouteTeam,
} from "@openbot/contracts/signal-protocol/slack-route";
import {
  TELEGRAM_BOT_ID_PATTERN,
  TELEGRAM_CHAT_ID_PATTERN,
  TELEGRAM_FILE_TOKEN_TTL_SECONDS,
  TELEGRAM_ROUTE_AUDIENCE,
  TELEGRAM_ROUTE_CHATS_LIMIT,
  type TelegramReplyParameters,
  type TelegramRouteChat,
} from "@openbot/contracts/signal-protocol/telegram-route";
import {
  WATCH_TICKET_AUDIENCE,
  WATCH_TICKET_TTL_SECONDS,
  type WatchTicketClaims,
} from "@openbot/contracts/signal-protocol/watch-relay";
import {
  WEBHOOK_ROUTE_AUDIENCE,
  WEBHOOK_ROUTES_LIMIT,
  type WebhookRoute,
} from "@openbot/contracts/signal-protocol/webhook-route";
import { Effect, Result, Schema } from "effect";
import {
  createLocalJWKSet,
  createRemoteJWKSet,
  customFetch,
  decodeJwt,
  type FetchImplementation,
  type JSONWebKeySet,
  type JWTVerifyGetKey,
  errors as joseErrors,
  jwtVerify,
  type RemoteJWKSet,
  SignJWT,
} from "jose";
import { z } from "zod";
import type { RemoteApiConfig } from "./config";
import {
  type IceServer,
  REMOTE_TICKET_AUDIENCE,
  REMOTE_TICKET_PROTOCOL_VERSION,
  type RemoteTicketClaims,
  SIGNAL_TURN_CREDENTIAL_TTL_SECONDS,
} from "./protocol";
import type { TrustedResumeTokenEntry } from "./state-snapshot";

const RESUME_AUDIENCE = "openbot-remote-resume";
const RESUME_TTL_SECONDS = 10 * 60;
const MAXIMUM_STALE_RESUME_SECONDS = 24 * 60 * 60;
const MAXIMUM_TRUSTED_RESUME_TOKENS = 100_000;
const TRUSTED_RESUME_PRUNE_SECONDS = 10;
const FULL_TRUSTED_RESUME_PRUNE_SECONDS = 1;
const jwksSchema = z.object({ keys: z.array(z.object({ kty: z.string() }).loose()).min(1) });
const remoteTicketClaimsSchema = z.object({
  aud: z.literal(REMOTE_TICKET_AUDIENCE),
  jti: z.string().min(1).max(256),
  sessionId: z.string().min(1).max(256),
  hostId: z.string().min(1).max(256),
  userId: z.string().min(1).max(256),
  membershipId: z.string().min(1).max(256),
  role: z.enum(["host", "owner", "admin", "member", "peer"]),
  authEpoch: z.number().int().nonnegative(),
  protocolMinimum: z.number().int().nonnegative(),
  protocolMaximum: z.number().int().nonnegative(),
  sessionExpiresAt: z.number().int().nonnegative(),
  clientPublicKey: z.string().min(1).max(8_192).optional(),
  peerHostId: z.string().min(1).max(256).optional(),
  signal: z.string().min(1).max(64).optional(),
  googleMcpDailyUnits: z.number().int().positive().max(GOOGLE_MCP_MAXIMUM_DAILY_UNITS).optional(),
  iat: z.number().int().nonnegative(),
  exp: z.number().int().nonnegative(),
});
const watchTicketClaimsSchema = z.object({
  aud: z.literal(WATCH_TICKET_AUDIENCE),
  jti: z.string().min(1).max(256),
  watchSessionId: z.string().min(1).max(256),
  hostId: z.string().min(1).max(256),
  userId: z.string().min(1).max(256),
  membershipId: z.string().min(1).max(256),
  role: z.enum(["owner", "admin", "member"]),
  authEpoch: z.number().int().nonnegative(),
  clientPublicKey: z.string().min(1).max(256),
  signal: z.string().min(1).max(64).optional(),
  iat: z.number().int().nonnegative(),
  exp: z.number().int().nonnegative(),
}) satisfies z.ZodType<WatchTicketClaims>;
const identifierSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9_-]+$/u);
const slackRouteTeamsSchema = z
  .array(z.object({ id: identifierSchema, appId: identifierSchema, linkedAt: z.number().int().nonnegative() }))
  .max(SLACK_ROUTE_TEAMS_LIMIT);
const discordRouteGuildsSchema = z
  .array(z.object({ id: z.string().regex(/^[0-9]{1,20}$/u), linkedAt: z.number().int().nonnegative() }))
  .max(DISCORD_ROUTE_GUILDS_LIMIT);
const webhookRoutesSchema = z
  .array(z.object({ id: identifierSchema, linkedAt: z.number().int().nonnegative() }))
  .max(WEBHOOK_ROUTES_LIMIT);
const githubRouteRepositoriesSchema = z
  .array(z.object({ id: z.int().positive(), installationId: z.int().positive() }))
  .max(GITHUB_ROUTE_REPOSITORIES_LIMIT);
const telegramRouteChatsSchema = z
  .array(
    z.object({
      id: z.string().regex(TELEGRAM_CHAT_ID_PATTERN),
      botId: z.string().regex(TELEGRAM_BOT_ID_PATTERN),
      linkedAt: z.int().nonnegative(),
    }),
  )
  .max(TELEGRAM_ROUTE_CHATS_LIMIT);
const slackRouteClaimsSchema = z.object({
  hid: identifierSchema,
  iat: z.number().int().nonnegative().optional(),
  teams: slackRouteTeamsSchema,
});
const discordRouteClaimsSchema = z.object({
  hid: identifierSchema,
  iat: z.number().int().nonnegative().optional(),
  guilds: discordRouteGuildsSchema,
});
const webhookRouteClaimsSchema = z.object({
  hid: identifierSchema,
  iat: z.number().int().nonnegative().optional(),
  routes: webhookRoutesSchema,
});
const googleAppsReceiptClaimsSchema = z.object({
  hid: identifierSchema,
  month: z.string().regex(GOOGLE_APPS_MONTH_PATTERN),
  paid: z.number().int().nonnegative().max(GOOGLE_APPS_MAXIMUM_MONTHLY_CALLS),
});
const githubRouteClaimsSchema = z.object({
  hid: identifierSchema,
  repositories: githubRouteRepositoriesSchema,
});
const telegramRouteClaimsSchema = z.object({
  hid: identifierSchema,
  iat: z.number().int().nonnegative().optional(),
  chats: telegramRouteChatsSchema,
});
const ingressResumeRoutesSchema = z.object({
  slack: slackRouteTeamsSchema.optional(),
  discord: discordRouteGuildsSchema.optional(),
  webhook: webhookRoutesSchema.optional(),
  github: githubRouteRepositoriesSchema.optional(),
  telegram: telegramRouteChatsSchema.optional(),
}) satisfies z.ZodType<IngressResumeRoutes>;
const SLACK_SIGNATURE_TOLERANCE_SECONDS = 5 * 60;

const RemoteTokenFailureReason = Schema.Literals(["expired", "inactive"]);

export class RemoteTokenError extends Schema.TaggedError<RemoteTokenError>()("RemoteTokenError", {
  message: Schema.String,
  reason: Schema.optionalKey(RemoteTokenFailureReason),
}) {}

class RemoteSessionExpiredError extends Error {}

const isExpiry = (error: unknown) =>
  error instanceof joseErrors.JWTExpired || error instanceof RemoteSessionExpiredError;

export class RemoteTokenUnavailableError extends Schema.TaggedError<RemoteTokenUnavailableError>()(
  "RemoteTokenUnavailableError",
  {
    message: Schema.String,
    hostId: Schema.String,
    sessionId: Schema.String,
    role: Schema.String,
    authEpoch: Schema.Number,
  },
) {}

const tokenError = (error: unknown) =>
  new RemoteTokenError({
    message: error instanceof Error ? error.message : "Remote token operation failed.",
    ...(isExpiry(error) ? { reason: "expired" as const } : {}),
  });
const tokenCall = <A>(operation: () => Promise<A>) => Effect.tryPromise({ try: operation, catch: tokenError });
const tokenDecode = <A>(operation: () => A) => Effect.try({ try: operation, catch: tokenError });

export class RemoteTokenService {
  readonly #ticketKey: JWTVerifyGetKey;
  readonly #remoteTicketKey: RemoteJWKSet | null;
  readonly #sessionSecret: Uint8Array;
  readonly #signalId: string | null;
  readonly #turnSecret: string;
  readonly #turnHost: (hostId: string) => string;
  readonly #turnPort: number;
  readonly #turnTlsPort: number;
  readonly #validateResumeClaims: (claims: RemoteTicketClaims) => Effect.Effect<boolean, RemoteTokenUnavailableError>;
  readonly #validateSlackRoute: (hostId: string, teams: SlackRouteTeam[]) => Effect.Effect<string[], RemoteTokenError>;
  readonly #validateTelegramRoute: (
    hostId: string,
    chats: TelegramRouteChat[],
  ) => Effect.Effect<TelegramRouteChat[], RemoteTokenError>;
  readonly #linkTelegramChat: (
    botId: string,
    chatId: string,
    code: string,
  ) => Effect.Effect<TelegramLinkAnswer, RemoteTokenError>;
  readonly #validateDiscordRoute: (
    hostId: string,
    guilds: DiscordRouteGuild[],
  ) => Effect.Effect<string[], RemoteTokenError>;
  readonly #validateWebhookRoute: (hostId: string, routes: WebhookRoute[]) => Effect.Effect<string[], RemoteTokenError>;
  readonly #trustedResumeTokens = new Map<
    string,
    { expiresAt: number; hostId: string; sessionId: string; authEpoch: number }
  >();
  #trusted: ((entry: TrustedResumeTokenEntry) => void) | null = null;
  #trustedResumeTokensPrunedAt = Number.NEGATIVE_INFINITY;
  #trustedResumeTokenOrder: MapIterator<string> | null = null;

  constructor(
    config: Pick<
      RemoteApiConfig,
      | "ticketJwks"
      | "ticketJwksUrl"
      | "sessionSecret"
      | "turnSecret"
      | "turnHosts"
      | "turnPort"
      | "turnTlsPort"
      | "signalId"
    >,
    validateResumeClaims: (claims: RemoteTicketClaims) => Effect.Effect<boolean, RemoteTokenUnavailableError> = () =>
      Effect.succeed(false),
    options: {
      fetch?: FetchImplementation;
      turnHost?: (hostId: string) => string;
      validateSlackRoute?: (hostId: string, teams: SlackRouteTeam[]) => Effect.Effect<string[], RemoteTokenError>;
      validateTelegramRoute?: (
        hostId: string,
        chats: TelegramRouteChat[],
      ) => Effect.Effect<TelegramRouteChat[], RemoteTokenError>;
      linkTelegramChat?: (
        botId: string,
        chatId: string,
        code: string,
      ) => Effect.Effect<TelegramLinkAnswer, RemoteTokenError>;
      validateDiscordRoute?: (hostId: string, guilds: DiscordRouteGuild[]) => Effect.Effect<string[], RemoteTokenError>;
      validateWebhookRoute?: (hostId: string, routes: WebhookRoute[]) => Effect.Effect<string[], RemoteTokenError>;
    } = {},
  ) {
    if (config.ticketJwks) {
      this.#remoteTicketKey = null;
      this.#ticketKey = createLocalJWKSet(parseJwks(config.ticketJwks));
    } else {
      const remoteTicketKey = createRemoteJWKSet(
        new URL(config.ticketJwksUrl ?? invalidJwksConfiguration()),
        options.fetch ? { [customFetch]: options.fetch } : undefined,
      );
      this.#remoteTicketKey = remoteTicketKey;
      this.#ticketKey = remoteTicketKey;
    }
    this.#sessionSecret = new TextEncoder().encode(config.sessionSecret);
    this.#signalId = config.signalId;
    this.#turnSecret = config.turnSecret;
    const localTurnHost = config.turnHosts[0] ?? "";
    this.#turnHost = options.turnHost ?? (() => localTurnHost);
    this.#turnPort = config.turnPort;
    this.#turnTlsPort = config.turnTlsPort;
    this.#validateResumeClaims = validateResumeClaims;
    this.#validateSlackRoute = options.validateSlackRoute ?? (() => Effect.succeed([]));
    this.#validateTelegramRoute = options.validateTelegramRoute ?? (() => Effect.succeed([]));
    this.#linkTelegramChat = options.linkTelegramChat ?? (() => Effect.succeed(null));
    this.#validateDiscordRoute = options.validateDiscordRoute ?? (() => Effect.succeed([]));
    this.#validateWebhookRoute = options.validateWebhookRoute ?? (() => Effect.succeed([]));
  }

  readonly initialize = Effect.fn("RemoteTokens.initialize")(() =>
    Effect.gen({ self: this }, function* () {
      const key = this.#remoteTicketKey;
      if (!key) return;
      yield* tokenCall(() => key.reload());
      const jwks = key.jwks();
      if (!jwks) return yield* new RemoteTokenError({ message: "Ticket JWKS did not load." });
      yield* tokenDecode(() => parseJwks(JSON.stringify(jwks)));
    }),
  );

  readonly verifyTicket = Effect.fn("RemoteTokens.verifyTicket")((token: string, now = new Date()) =>
    Effect.gen({ self: this }, function* () {
      const { payload } = yield* tokenCall(() =>
        jwtVerify(token, this.#ticketKey, {
          audience: REMOTE_TICKET_AUDIENCE,
          algorithms: ["ES256"],
          currentDate: now,
        }),
      );
      return yield* tokenDecode(() => decodeTicketClaims(payload, now, this.#signalId));
    }),
  );

  readonly verifyWatchTicket = Effect.fn("RemoteTokens.verifyWatchTicket")((token: string, now = new Date()) =>
    Effect.gen({ self: this }, function* () {
      const { payload } = yield* tokenCall(() =>
        jwtVerify(token, this.#ticketKey, {
          audience: WATCH_TICKET_AUDIENCE,
          algorithms: ["ES256"],
          requiredClaims: ["exp", "iat", "jti"],
          currentDate: now,
        }),
      );
      const claims = yield* tokenDecode(() => watchTicketClaimsSchema.parse(payload));
      if (this.#signalId && claims.signal !== undefined && claims.signal !== this.#signalId)
        return yield* new RemoteTokenError({ message: "The ticket belongs to another Signal." });
      if (
        claims.iat > Math.floor(now.getTime() / 1_000) + 60 ||
        claims.exp <= claims.iat ||
        claims.exp - claims.iat > WATCH_TICKET_TTL_SECONDS
      )
        return yield* new RemoteTokenError({ message: "The watch ticket timestamps are invalid." });
      return claims;
    }),
  );

  readonly verifySlackRoute = Effect.fn("RemoteTokens.verifySlackRoute")(
    (token: string, hostId: string, now = new Date()) =>
      Effect.gen({ self: this }, function* () {
        const { payload } = yield* tokenCall(() =>
          jwtVerify(token, this.#ticketKey, {
            audience: SLACK_ROUTE_AUDIENCE,
            algorithms: ["ES256"],
            requiredClaims: ["exp"],
            currentDate: now,
          }),
        );
        const claims = yield* tokenDecode(() => slackRouteClaimsSchema.parse(payload));
        if (claims.hid !== hostId)
          return yield* new RemoteTokenError({ message: "The Slack route belongs to another host." });
        return { teams: claims.teams, issuedAt: claims.iat };
      }),
  );

  readonly validateSlackRoute = Effect.fn("RemoteTokens.validateSlackRoute")(
    (hostId: string, teams: SlackRouteTeam[]) => this.#validateSlackRoute(hostId, teams),
  );

  readonly verifyDiscordRoute = Effect.fn("RemoteTokens.verifyDiscordRoute")(
    (token: string, hostId: string, now = new Date()) =>
      Effect.gen({ self: this }, function* () {
        const { payload } = yield* tokenCall(() =>
          jwtVerify(token, this.#ticketKey, {
            audience: DISCORD_ROUTE_AUDIENCE,
            algorithms: ["ES256"],
            requiredClaims: ["exp"],
            currentDate: now,
          }),
        );
        const claims = yield* tokenDecode(() => discordRouteClaimsSchema.parse(payload));
        if (claims.hid !== hostId)
          return yield* new RemoteTokenError({ message: "The Discord route belongs to another host." });
        return { guilds: claims.guilds, issuedAt: claims.iat };
      }),
  );

  readonly validateDiscordRoute = Effect.fn("RemoteTokens.validateDiscordRoute")(
    (hostId: string, guilds: DiscordRouteGuild[]) => this.#validateDiscordRoute(hostId, guilds),
  );

  readonly verifyWebhookRoute = Effect.fn("RemoteTokens.verifyWebhookRoute")(
    (token: string, hostId: string, now = new Date()) =>
      Effect.gen({ self: this }, function* () {
        const { payload } = yield* tokenCall(() =>
          jwtVerify(token, this.#ticketKey, {
            audience: WEBHOOK_ROUTE_AUDIENCE,
            algorithms: ["ES256"],
            requiredClaims: ["exp"],
            currentDate: now,
          }),
        );
        const claims = yield* tokenDecode(() => webhookRouteClaimsSchema.parse(payload));
        if (claims.hid !== hostId)
          return yield* new RemoteTokenError({ message: "The webhook route belongs to another host." });
        return { routes: claims.routes, issuedAt: claims.iat };
      }),
  );

  readonly verifyGoogleAppsReceipt = Effect.fn("RemoteTokens.verifyGoogleAppsReceipt")(
    (token: string, hostId: string, month: string, now = new Date()) =>
      Effect.gen({ self: this }, function* () {
        const { payload } = yield* tokenCall(() =>
          jwtVerify(token, this.#ticketKey, {
            audience: GOOGLE_APPS_RECEIPT_AUDIENCE,
            algorithms: ["ES256"],
            requiredClaims: ["exp"],
            currentDate: now,
          }),
        );
        const claims = yield* tokenDecode(() => googleAppsReceiptClaimsSchema.parse(payload));
        if (claims.hid !== hostId || claims.month !== month)
          return yield* new RemoteTokenError({ message: "The Google apps receipt belongs to another host or month." });
        return claims.paid;
      }),
  );

  readonly validateWebhookRoute = Effect.fn("RemoteTokens.validateWebhookRoute")(
    (hostId: string, routes: WebhookRoute[]) => this.#validateWebhookRoute(hostId, routes),
  );

  readonly verifyGitHubRoute = Effect.fn("RemoteTokens.verifyGitHubRoute")(
    (token: string, hostId: string, now = new Date()) =>
      Effect.gen({ self: this }, function* () {
        const { payload } = yield* tokenCall(() =>
          jwtVerify(token, this.#ticketKey, {
            audience: GITHUB_ROUTE_AUDIENCE,
            algorithms: ["ES256"],
            requiredClaims: ["exp"],
            currentDate: now,
          }),
        );
        const claims = yield* tokenDecode(() => githubRouteClaimsSchema.parse(payload));
        if (claims.hid !== hostId)
          return yield* new RemoteTokenError({ message: "The GitHub route belongs to another host." });
        return { repositories: claims.repositories satisfies GitHubRouteRepository[] };
      }),
  );

  readonly verifyTelegramRoute = Effect.fn("RemoteTokens.verifyTelegramRoute")(
    (token: string, hostId: string, now = new Date()) =>
      Effect.gen({ self: this }, function* () {
        const { payload } = yield* tokenCall(() =>
          jwtVerify(token, this.#ticketKey, {
            audience: TELEGRAM_ROUTE_AUDIENCE,
            algorithms: ["ES256"],
            requiredClaims: ["exp"],
            currentDate: now,
          }),
        );
        const claims = yield* tokenDecode(() => telegramRouteClaimsSchema.parse(payload));
        if (claims.hid !== hostId)
          return yield* new RemoteTokenError({ message: "The Telegram route belongs to another host." });
        return { chats: claims.chats, issuedAt: claims.iat };
      }),
  );

  readonly validateTelegramRoute = Effect.fn("RemoteTokens.validateTelegramRoute")(
    (hostId: string, chats: TelegramRouteChat[]) => this.#validateTelegramRoute(hostId, chats),
  );

  readonly linkTelegramChat = Effect.fn("RemoteTokens.linkTelegramChat")(
    (botId: string, chatId: string, code: string) => this.#linkTelegramChat(botId, chatId, code),
  );

  readonly validateClaims = Effect.fn("RemoteTokens.validateClaims")((claims: RemoteTicketClaims) =>
    this.#validateResumeClaims(claims),
  );

  readonly verifyResumeToken = Effect.fn("RemoteTokens.verifyResumeToken")((token: string, now = new Date()) =>
    Effect.gen({ self: this }, function* () {
      this.#pruneTrustedResumeTokensOnSchedule(Math.floor(now.getTime() / 1_000));
      const current = yield* Effect.gen({ self: this }, function* () {
        const { payload } = yield* tokenCall(() =>
          jwtVerify(token, this.#sessionSecret, {
            audience: RESUME_AUDIENCE,
            algorithms: ["HS256"],
            currentDate: now,
          }),
        );
        const claims = yield* tokenDecode(() =>
          decodeTicketClaims({ ...payload, aud: REMOTE_TICKET_AUDIENCE }, now, this.#signalId),
        );
        if (this.#trustedResumeTokens.has(claims.jti)) return claims;
        if (!(yield* this.validateClaims(claims)))
          return yield* new RemoteTokenError({ message: "The remote session is not active.", reason: "inactive" });
        this.#trustResumeToken(claims);
        return claims;
      }).pipe(Effect.result);
      if (Result.isSuccess(current)) return current.success;
      const stale = yield* this.#verifyStaleResumeToken(token, now).pipe(Effect.result);
      if (Result.isFailure(stale) || !(yield* this.validateClaims(stale.success))) return yield* current.failure;
      return stale.success;
    }),
  );

  readonly verifyContinuity = Effect.fn("RemoteTokens.verifyContinuity")(
    (token: string, ticket: RemoteTicketClaims, now = new Date()) =>
      Effect.gen({ self: this }, function* () {
        const expiresAt = yield* tokenDecode(() => z.number().int().safe().parse(decodeJwt(token).exp));
        const nowSeconds = Math.floor(now.getTime() / 1_000);
        if (nowSeconds - expiresAt > MAXIMUM_STALE_RESUME_SECONDS) return false;
        const { payload } = yield* tokenCall(() =>
          jwtVerify(token, this.#sessionSecret, {
            audience: RESUME_AUDIENCE,
            algorithms: ["HS256"],
            currentDate: expiresAt > nowSeconds ? now : new Date((expiresAt - 1) * 1_000),
          }),
        );
        const previous = yield* tokenDecode(() =>
          decodeTicketClaims({ ...payload, aud: REMOTE_TICKET_AUDIENCE }, now, null),
        );
        return (
          previous.iat <= nowSeconds &&
          previous.sessionId === ticket.sessionId &&
          previous.hostId === ticket.hostId &&
          previous.userId === ticket.userId &&
          previous.membershipId === ticket.membershipId &&
          previous.authEpoch === ticket.authEpoch &&
          previous.clientPublicKey === ticket.clientPublicKey
        );
      }).pipe(Effect.orElseSucceed(() => false)),
  );

  readonly issueResumeToken = Effect.fn("RemoteTokens.issueResumeToken")(
    (claims: RemoteTicketClaims, nowSeconds = Math.floor(Date.now() / 1_000)) =>
      Effect.gen({ self: this }, function* () {
        const jti = crypto.randomUUID();
        const expiresAt = Math.min(claims.sessionExpiresAt, nowSeconds + RESUME_TTL_SECONDS);
        const token = yield* tokenCall(() =>
          new SignJWT(sessionClaims(claims))
            .setProtectedHeader({ alg: "HS256", typ: "JWT" })
            .setJti(jti)
            .setIssuedAt(nowSeconds)
            .setAudience(RESUME_AUDIENCE)
            .setExpirationTime(expiresAt)
            .sign(this.#sessionSecret),
        );
        this.#trustResumeToken({ ...claims, jti, iat: nowSeconds, exp: expiresAt });
        return token;
      }),
  );

  readonly issueIngressResumeToken = Effect.fn("RemoteTokens.issueIngressResumeToken")(
    (claims: RemoteTicketClaims, routes: IngressResumeRoutes, nowSeconds = Math.floor(Date.now() / 1_000)) =>
      Effect.gen({ self: this }, function* () {
        const expiresAt = Math.min(claims.sessionExpiresAt, nowSeconds + INGRESS_RESUME_TTL_SECONDS);
        const token = yield* tokenCall(() =>
          new SignJWT({ ...sessionClaims(claims), routes })
            .setProtectedHeader({ alg: "HS256", typ: "JWT" })
            .setJti(crypto.randomUUID())
            .setIssuedAt(nowSeconds)
            .setAudience(INGRESS_RESUME_AUDIENCE)
            .setExpirationTime(expiresAt)
            .sign(this.#sessionSecret),
        );
        return { token, expiresAt };
      }),
  );

  readonly verifyIngressResumeToken = Effect.fn("RemoteTokens.verifyIngressResumeToken")(
    (token: string, now = new Date()) =>
      Effect.gen({ self: this }, function* () {
        const { payload } = yield* tokenCall(() =>
          jwtVerify(token, this.#sessionSecret, {
            audience: INGRESS_RESUME_AUDIENCE,
            algorithms: ["HS256"],
            requiredClaims: ["exp", "iat", "jti"],
            currentDate: now,
          }),
        );
        const claims = yield* tokenDecode(() =>
          decodeTicketClaims({ ...payload, aud: REMOTE_TICKET_AUDIENCE }, now, this.#signalId),
        );
        const routes = yield* tokenDecode(() => ingressResumeRoutesSchema.parse(payload.routes));
        return { claims, routes };
      }),
  );

  revokeHost(hostId: string, authEpoch: number): void {
    for (const [jti, token] of this.#trustedResumeTokens) {
      if (token.hostId === hostId && token.authEpoch < authEpoch) this.#trustedResumeTokens.delete(jti);
    }
  }

  revokeSession(sessionId: string): void {
    for (const [jti, token] of this.#trustedResumeTokens) {
      if (token.sessionId === sessionId) this.#trustedResumeTokens.delete(jti);
    }
  }

  revokeRefusedTrust(refused: (token: TrustedResumeTokenEntry[1]) => boolean): void {
    for (const [jti, token] of this.#trustedResumeTokens) if (refused(token)) this.#trustedResumeTokens.delete(jti);
  }

  #trustResumeToken(claims: RemoteTicketClaims): void {
    const token = {
      expiresAt: claims.exp,
      hostId: claims.hostId,
      sessionId: claims.sessionId,
      authEpoch: claims.authEpoch,
    };
    this.#storeTrustedResumeToken(claims.jti, token);
    this.#trusted?.([claims.jti, token]);
  }

  #storeTrustedResumeToken(jti: string, token: TrustedResumeTokenEntry[1]): void {
    this.#pruneTrustedResumeTokensOnSchedule(Math.floor(Date.now() / 1_000));
    this.#setTrustedResumeToken(jti, token);
  }

  #setTrustedResumeToken(jti: string, token: TrustedResumeTokenEntry[1]): void {
    while (this.#trustedResumeTokens.size >= MAXIMUM_TRUSTED_RESUME_TOKENS) {
      const oldest = this.#oldestTrustedResumeToken();
      if (!oldest) break;
      this.#trustedResumeTokens.delete(oldest);
    }
    this.#trustedResumeTokens.set(jti, token);
  }

  #oldestTrustedResumeToken(): string | undefined {
    const next = this.#trustedResumeTokenOrder?.next();
    if (next && !next.done) return next.value;
    this.#trustedResumeTokenOrder = this.#trustedResumeTokens.keys();
    return this.#trustedResumeTokenOrder.next().value;
  }

  exportTrustedResumeTokens(): TrustedResumeTokenEntry[] {
    this.#pruneTrustedResumeTokens();
    return [...this.#trustedResumeTokens];
  }

  importTrustedResumeTokens(
    entries: readonly TrustedResumeTokenEntry[],
    refused: (entry: TrustedResumeTokenEntry[1]) => boolean,
  ): number {
    const nowSeconds = Math.floor(Date.now() / 1_000);
    this.#pruneTrustedResumeTokensOnSchedule(nowSeconds);
    let imported = 0;
    for (const [jti, token] of entries) {
      if (token.expiresAt <= nowSeconds || refused(token) || this.#trustedResumeTokens.has(jti)) continue;
      this.#setTrustedResumeToken(jti, { ...token });
      imported += 1;
    }
    return imported;
  }

  forgetTrustedResumeTokens(): void {
    this.#trustedResumeTokens.clear();
  }

  onTrustedResumeToken(listener: ((entry: TrustedResumeTokenEntry) => void) | null): void {
    this.#trusted = listener;
  }

  #pruneTrustedResumeTokensOnSchedule(nowSeconds: number): void {
    const interval =
      this.#trustedResumeTokens.size >= MAXIMUM_TRUSTED_RESUME_TOKENS
        ? FULL_TRUSTED_RESUME_PRUNE_SECONDS
        : TRUSTED_RESUME_PRUNE_SECONDS;
    if (nowSeconds >= this.#trustedResumeTokensPrunedAt && nowSeconds - this.#trustedResumeTokensPrunedAt < interval)
      return;
    this.#pruneTrustedResumeTokens(nowSeconds);
  }

  #pruneTrustedResumeTokens(nowSeconds = Math.floor(Date.now() / 1_000)): void {
    this.#trustedResumeTokensPrunedAt = nowSeconds;
    for (const [jti, token] of this.#trustedResumeTokens) {
      if (token.expiresAt <= nowSeconds) this.#trustedResumeTokens.delete(jti);
    }
  }

  readonly #verifyStaleResumeToken = Effect.fn("RemoteTokens.verifyStaleResumeToken")((token: string, now: Date) =>
    Effect.gen({ self: this }, function* () {
      const expiresAt = yield* tokenDecode(() => z.number().int().safe().parse(decodeJwt(token).exp));
      const nowSeconds = Math.floor(now.getTime() / 1_000);
      if (expiresAt >= nowSeconds || nowSeconds - expiresAt > MAXIMUM_STALE_RESUME_SECONDS) {
        return yield* new RemoteTokenError({ message: "The resume token cannot be renewed." });
      }
      const { payload } = yield* tokenCall(() =>
        jwtVerify(token, this.#sessionSecret, {
          audience: RESUME_AUDIENCE,
          algorithms: ["HS256"],
          currentDate: new Date((expiresAt - 1) * 1_000),
        }),
      );
      const claims = yield* tokenDecode(() =>
        decodeTicketClaims({ ...payload, aud: REMOTE_TICKET_AUDIENCE }, now, this.#signalId),
      );
      if (claims.iat > nowSeconds || claims.exp <= claims.iat) {
        return yield* new RemoteTokenError({ message: "The resume token timestamps are invalid." });
      }
      return claims;
    }),
  );

  iceServers(claims: RemoteTicketClaims, nowSeconds = Math.floor(Date.now() / 1_000)): IceServer[] {
    const expiration = Math.min(claims.sessionExpiresAt, nowSeconds + SIGNAL_TURN_CREDENTIAL_TTL_SECONDS);
    if (expiration <= nowSeconds) throw new Error("The remote session has expired.");
    const username = `${expiration}:${claims.sessionId}`;
    const credential = createHmac("sha1", this.#turnSecret).update(username).digest("base64");
    const host = this.#turnHost(claims.hostId);
    return [
      { urls: `stun:${host}:${this.#turnPort}` },
      {
        urls: [
          `turn:${host}:${this.#turnPort}?transport=udp`,
          `turn:${host}:${this.#turnPort}?transport=tcp`,
          `turns:${host}:${this.#turnTlsPort}?transport=tcp`,
        ],
        username,
        credential,
      },
    ];
  }
}

export function verifySlackSignature(
  body: Uint8Array,
  timestamp: string,
  signature: string,
  secret: string,
  now = Date.now(),
): boolean {
  if (!/^[0-9]{1,12}$/u.test(timestamp)) return false;
  if (Math.abs(now / 1_000 - Number(timestamp)) > SLACK_SIGNATURE_TOLERANCE_SECONDS) return false;
  const expected = `v0=${createHmac("sha256", secret).update(`v0:${timestamp}:`).update(body).digest("hex")}`;
  const actualBytes = Buffer.from(signature);
  const expectedBytes = Buffer.from(expected);
  return actualBytes.length === expectedBytes.length && timingSafeEqual(actualBytes, expectedBytes);
}

export function verifyGitHubSignature(body: Uint8Array, signature: string, secret: string): boolean {
  const expected = `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;
  const actualBytes = Buffer.from(signature.toLowerCase());
  const expectedBytes = Buffer.from(expected);
  return actualBytes.length === expectedBytes.length && timingSafeEqual(actualBytes, expectedBytes);
}

interface TelegramChatLink {
  hostId: string;
  linkedAt: number;
}

export const TELEGRAM_LINK_REFUSALS = ["telegram_chat_taken", "telegram_chat_limit", "telegram_link_invalid"] as const;

export type TelegramLinkRefusal = (typeof TELEGRAM_LINK_REFUSALS)[number];

export type TelegramLinkAnswer = TelegramChatLink | TelegramLinkRefusal | null;

export function telegramWebhookSecret(webhookSecret: string, botId: string): string {
  return createHmac("sha256", webhookSecret).update(`telegram-webhook:${botId}`).digest("base64url");
}

export function verifyTelegramWebhookSecret(actual: string, expected: string): boolean {
  const actualBytes = Buffer.from(actual);
  const expectedBytes = Buffer.from(expected);
  return actualBytes.length === expectedBytes.length && timingSafeEqual(actualBytes, expectedBytes);
}

export interface TelegramFileGrant {
  botId: string;
  filePath: string;
}

export interface TelegramUploadGrant {
  botId: string;
  chatId: number;
  fileName: string;
  messageThreadId?: number;
  replyParameters?: TelegramReplyParameters;
}

const telegramFileGrantSchema = z.object({
  botId: z.string().regex(TELEGRAM_BOT_ID_PATTERN),
  filePath: z.string().min(1).max(1_024),
  exp: z.int(),
});
const telegramUploadGrantSchema = z.object({
  botId: z.string().regex(TELEGRAM_BOT_ID_PATTERN),
  chatId: z.int(),
  fileName: z.string().min(1).max(255),
  messageThreadId: z.int().positive().optional(),
  replyParameters: z
    .object({ message_id: z.int().positive(), allow_sending_without_reply: z.boolean().optional() })
    .optional(),
  exp: z.int(),
  nonce: z.string().min(1).max(64),
});

export class TelegramFileTokens {
  readonly #fileKey: Buffer;
  readonly #uploadKey: Buffer;
  readonly #usedUploads = new Map<string, number>();

  constructor(sessionSecret: string) {
    this.#fileKey = createHmac("sha256", sessionSecret).update("openbot-telegram-file-token").digest();
    this.#uploadKey = createHmac("sha256", sessionSecret).update("openbot-telegram-upload-token").digest();
  }

  issueFile(grant: TelegramFileGrant, nowSeconds = Math.floor(Date.now() / 1_000)): string {
    return signGrant(this.#fileKey, { ...grant, exp: nowSeconds + TELEGRAM_FILE_TOKEN_TTL_SECONDS });
  }

  verifyFile(token: string, nowSeconds = Math.floor(Date.now() / 1_000)): TelegramFileGrant | null {
    const claims = verifyGrant(this.#fileKey, token, telegramFileGrantSchema);
    if (!claims || claims.exp <= nowSeconds) return null;
    return { botId: claims.botId, filePath: claims.filePath };
  }

  issueUpload(grant: TelegramUploadGrant, nowSeconds = Math.floor(Date.now() / 1_000)): string {
    return signGrant(this.#uploadKey, {
      ...grant,
      exp: nowSeconds + TELEGRAM_FILE_TOKEN_TTL_SECONDS,
      nonce: crypto.randomUUID(),
    });
  }

  consumeUpload(token: string, nowSeconds = Math.floor(Date.now() / 1_000)): TelegramUploadGrant | null {
    for (const [nonce, expiresAt] of this.#usedUploads) {
      if (expiresAt > nowSeconds) break;
      this.#usedUploads.delete(nonce);
    }
    const claims = verifyGrant(this.#uploadKey, token, telegramUploadGrantSchema);
    if (!claims || claims.exp <= nowSeconds || this.#usedUploads.has(claims.nonce)) return null;
    const { exp, nonce, ...grant } = claims;
    this.#usedUploads.set(nonce, exp);
    return grant;
  }
}

function signGrant(
  key: Buffer,
  claims: (TelegramFileGrant | TelegramUploadGrant) & { exp: number; nonce?: string },
): string {
  const payload = Buffer.from(JSON.stringify(claims)).toString("base64url");
  return `${payload}.${createHmac("sha256", key).update(payload).digest("base64url")}`;
}

function verifyGrant<S extends z.ZodType>(key: Buffer, token: string, schema: S): z.output<S> | null {
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra !== undefined) return null;
  const actualBytes = Buffer.from(signature);
  const expectedBytes = Buffer.from(createHmac("sha256", key).update(payload).digest("base64url"));
  if (actualBytes.length !== expectedBytes.length || !timingSafeEqual(actualBytes, expectedBytes)) return null;
  let value: unknown;
  try {
    value = JSON.parse(Buffer.from(payload, "base64url").toString());
  } catch {
    return null;
  }
  const claims = schema.safeParse(value);
  return claims.success ? claims.data : null;
}

export function verifyWebhookSignature(
  body: string,
  timestamp: string,
  signature: string,
  secret: string,
  now = Date.now(),
): boolean {
  const timestampSeconds = Number(timestamp);
  if (!Number.isSafeInteger(timestampSeconds) || Math.abs(now - timestampSeconds * 1_000) > 5 * 60_000) return false;
  const expected = createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("base64url");
  const actualBytes = Buffer.from(signature);
  const expectedBytes = Buffer.from(expected);
  return actualBytes.length === expectedBytes.length && timingSafeEqual(actualBytes, expectedBytes);
}

export function signServiceRequest(body: string, timestamp: string, secret: string): string {
  return createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("base64url");
}

function parseJwks(value: string): JSONWebKeySet {
  return jwksSchema.parse(JSON.parse(value));
}

function sessionClaims(claims: RemoteTicketClaims) {
  return {
    sessionId: claims.sessionId,
    hostId: claims.hostId,
    userId: claims.userId,
    membershipId: claims.membershipId,
    role: claims.role,
    authEpoch: claims.authEpoch,
    protocolMinimum: claims.protocolMinimum,
    protocolMaximum: claims.protocolMaximum,
    sessionExpiresAt: claims.sessionExpiresAt,
    ...(claims.clientPublicKey ? { clientPublicKey: claims.clientPublicKey } : {}),
    ...(claims.peerHostId ? { peerHostId: claims.peerHostId } : {}),
    ...(claims.signal ? { signal: claims.signal } : {}),
  };
}

export function isIngressResumeToken(token: string): boolean {
  try {
    return decodeJwt(token).aud === INGRESS_RESUME_AUDIENCE;
  } catch {
    return false;
  }
}

function decodeTicketClaims(value: unknown, now: Date, signalId: string | null): RemoteTicketClaims {
  const claims = remoteTicketClaimsSchema.parse(value);
  if (signalId && claims.signal !== undefined && claims.signal !== signalId)
    throw new Error("The ticket belongs to another Signal.");
  if (claims.protocolMinimum > claims.protocolMaximum) throw new Error("Invalid protocol range.");
  if ((claims.role === "peer") !== (claims.peerHostId !== undefined) || claims.peerHostId === claims.hostId)
    throw new Error("Invalid peer host.");
  if (
    claims.protocolMinimum > REMOTE_TICKET_PROTOCOL_VERSION ||
    claims.protocolMaximum < REMOTE_TICKET_PROTOCOL_VERSION
  ) {
    throw new Error("Unsupported protocol range.");
  }
  if (claims.sessionExpiresAt <= Math.floor(now.getTime() / 1_000))
    throw new RemoteSessionExpiredError("The remote session expired.");
  return claims;
}

function invalidJwksConfiguration(): never {
  throw new Error("Missing ticket JWKS configuration.");
}
