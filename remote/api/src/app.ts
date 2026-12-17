import { randomUUID } from "node:crypto";
import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import {
  AUTH_EVENT_STORE_HEADER,
  AUTH_EVENT_STORE_VERSION,
  AUTH_EVENT_STORED_HEADER,
  type RemoteAuthEvent,
} from "@openbot/contracts/signal-protocol/auth-events";
import {
  DISCORD_UPLOAD_BYTES_LIMIT,
  type DiscordApiErrorBody,
  type DiscordApiErrorCode,
  type DiscordApiRequest,
} from "@openbot/contracts/signal-protocol/discord-api";
import { DISCORD_API_PATH } from "@openbot/contracts/signal-protocol/discord-route";
import {
  GITHUB_DELIVERY_BODY_BYTES_LIMIT,
  GITHUB_DELIVERY_HEADER,
  GITHUB_DELIVERY_ID_PATTERN,
  GITHUB_EVENT_HEADER,
  GITHUB_EVENT_PATTERN,
  GITHUB_EVENTS_PATH,
  GITHUB_SIGNATURE_HEADER,
  GITHUB_SIGNATURE_PATTERN,
} from "@openbot/contracts/signal-protocol/github-route";
import {
  GOOGLE_MCP_DAILY_UNITS_HEADER,
  GOOGLE_MCP_UNITS_TODAY_HEADER,
  GOOGLE_OAUTH_TOKEN_PATH,
} from "@openbot/contracts/signal-protocol/google-oauth";
import type { IngressRoute } from "@openbot/contracts/signal-protocol/ingress-queue";
import {
  SIGNAL_MESSAGE_BYTES_LIMIT,
  SIGNAL_TEAM_RELAY_PATH,
  WEBHOOK_DELIVERY_BODY_BYTES_LIMIT,
  type WebhookDeliveryStatus,
} from "@openbot/contracts/signal-protocol/messages";
import { SLACK_EVENTS_PATH } from "@openbot/contracts/signal-protocol/slack-route";
import {
  TELEGRAM_BOT_ID_PATTERN,
  TELEGRAM_CHAT_ID_PATTERN,
  TELEGRAM_FILE_BYTES_LIMIT,
  TELEGRAM_FILES_PATH,
  TELEGRAM_LINK_CODE_PATTERN,
  TELEGRAM_UPDATE_BYTES_LIMIT,
  TELEGRAM_UPDATES_PATH,
  TELEGRAM_UPLOADS_PATH,
  type TelegramUploadAnswer,
} from "@openbot/contracts/signal-protocol/telegram-route";
import {
  decodeWatchRelayHttpRequest,
  WATCH_RELAY_BODY_BYTES_LIMIT,
  WATCH_RELAY_PATH,
  WATCH_RELAY_VERSION,
  type WatchRelayHttpReply,
} from "@openbot/contracts/signal-protocol/watch-relay";
import {
  STANDARD_WEBHOOK_HEADER_SETS,
  STANDARD_WEBHOOK_SIGNATURE_PATTERN,
  STANDARD_WEBHOOKS_FORMAT,
  URL_TOKEN_WEBHOOK_FORMAT,
  WEBHOOK_DELIVERY_ID_HEADER,
  WEBHOOK_DELIVERY_ID_PATTERN,
  WEBHOOK_EVENTS_PATH,
  WEBHOOK_FORM_BODY,
  WEBHOOK_ROUTE_ID_PATTERN,
  WEBHOOK_SIGNATURE_HEADER,
  WEBHOOK_SIGNATURE_PATTERN,
  WEBHOOK_TIMESTAMP_HEADER,
  WEBHOOK_TIMESTAMP_PATTERN,
  WEBHOOK_URL_TOKEN_PATTERN,
  type WebhookSignatureFormat,
} from "@openbot/contracts/signal-protocol/webhook-route";
import { Effect, type ManagedRuntime, Result } from "effect";
import { Elysia } from "elysia";
import { z } from "zod";
import type { RemoteApiConfig } from "./config";
import { type DiscordApi, type DiscordUpload, decodeDiscordApiRequest } from "./discord-api";
import type { SignalEntry } from "./entry";
import {
  decodeGoogleOAuthTokenRequest,
  exchangeGoogleToken,
  GOOGLE_OAUTH_REQUEST_BYTES_LIMIT,
  googleAppsOverLimit,
  googleOAuthError,
} from "./google-oauth";
import { type ForwardCheck, forwardRefusedResponse, type IngressForward } from "./ingress-forward";
import type { IngressHome } from "./ingress-queue";
import { SLACK_DELIVERY_BODY_BYTES_LIMIT, type SlackDeliveryKind } from "./protocol";
import {
  AUTHENTICATION_FAILURE_REASONS,
  AUTHENTICATION_UNAVAILABLE_REASONS,
  type SignalService,
  type SignalSocket,
  SignalTokens,
  type SlackDeliveryResponse,
  type TelegramLinkFailure,
  type WatchRelayAnswer,
  type WatchRelayErrorCode,
  WEBHOOK_ANSWER_STATUSES,
  type WebhookAnswerStatus,
  type WebhookDelivery,
} from "./signal-service";
import { telegramFailure } from "./telegram";
import { verifyGitHubSignature, verifySlackSignature, verifyWebhookSignature } from "./tokens";
import type { TurnRelays } from "./turn-relays";

const SLACK_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/u;
const SLACK_BOT_ID_PATTERN = /^B[A-Z0-9]{1,127}$/u;
const SLACK_BLOCK_DEPTH_LIMIT = 4;
const SLACK_RETRY_REASON_PATTERN = /^[a-z0-9_]{1,64}$/u;
const DISCORD_SESSION_PATTERN = /^Bearer ([A-Za-z0-9_-]{43})$/u;
const TICKET_BEARER_PATTERN = /^Bearer ([A-Za-z0-9_-]{1,2048}\.[A-Za-z0-9_-]{1,2048}\.[A-Za-z0-9_-]{1,512})$/u;
const DISCORD_JSON_BODY_BYTES_LIMIT = 512 * 1024;
const DISCORD_UPLOAD_BODY_BYTES_LIMIT = DISCORD_UPLOAD_BYTES_LIMIT + 64 * 1024;
const AUTH_EVENT_BODY_BYTES_LIMIT = 64 * 1024;
const WATCH_TICKET_PATTERN = /^Bearer ([A-Za-z0-9._-]{1,8192})$/u;
const DIRECT_REQUEST: ForwardCheck = { kind: "direct" };

const githubRequestSchema = z.object({
  installation: z.object({ id: z.int().positive() }),
  repository: z.object({ id: z.int().positive() }),
});

const slackRequestSchema = z.object({
  type: z.string().optional(),
  api_app_id: z.string().optional(),
  challenge: z.string().max(1_024).optional(),
  team_id: z.string().optional(),
  team: z.object({ id: z.string() }).nullish(),
  authorizations: z.array(z.object({ team_id: z.string() })).optional(),
  event_time: z.int().positive().optional().catch(undefined),
  event: z
    .object({
      type: z.string().optional(),
      channel_type: z.string().optional(),
      thread_ts: z.string().optional(),
      bot_id: z.string().optional(),
      subtype: z.string().optional(),
      blocks: z.unknown().optional(),
    })
    .optional()
    .catch(undefined),
});

const telegramChatSchema = z.object({ id: z.int(), type: z.string().optional().catch(undefined) });
const telegramEntitiesSchema = z
  .array(z.object({ type: z.string() }))
  .optional()
  .catch(undefined);
const telegramUpdateSchema = z.object({
  message: z
    .object({
      chat: telegramChatSchema,
      text: z.string().optional(),
      entities: telegramEntitiesSchema,
      caption_entities: telegramEntitiesSchema,
      reply_to_message: z.unknown().optional(),
      message_thread_id: z.unknown().optional(),
      new_chat_title: z.unknown().optional(),
      left_chat_member: z.unknown().optional(),
      migrate_to_chat_id: z.unknown().optional(),
    })
    .optional(),
  edited_message: z.object({ chat: telegramChatSchema }).optional(),
  callback_query: z.object({ id: z.string(), message: z.object({ chat: telegramChatSchema }).optional() }).optional(),
  my_chat_member: z.object({ chat: telegramChatSchema }).optional(),
});
const TELEGRAM_START_PATTERN = new RegExp(
  `^/start(?:@[A-Za-z0-9_]{1,64})?\\s+(${TELEGRAM_LINK_CODE_PATTERN.source.slice(1, -1)})$`,
  "u",
);

const authEventSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("account-profile-changed"), userId: z.string().min(1) }),
  z.object({ type: z.literal("account-servers-changed"), userId: z.string().min(1) }),
  z.object({
    type: z.literal("remote-auth-changed"),
    hostId: z.string().min(1),
    authEpoch: z.number().int().positive(),
  }),
  z.object({
    type: z.literal("remote-session-ended"),
    hostId: z.string().min(1),
    sessionId: z.string().min(1),
  }),
  z.object({
    type: z.literal("remote-membership-revoked"),
    hostId: z.string().min(1),
    membershipId: z.string().min(1),
    revokedAt: z.number().int().nonnegative(),
  }),
  z.object({
    type: z.literal("slack-route-revoked"),
    appId: z.string().min(1),
    teamId: z.string().min(1),
    through: z.number().int().nonnegative(),
  }),
  z.object({
    type: z.literal("discord-route-revoked"),
    guildId: z.string().min(1),
    through: z.number().int().nonnegative(),
  }),
  z.object({
    type: z.literal("webhook-route-revoked"),
    routeId: z.string().min(1),
    through: z.number().int().nonnegative(),
  }),
  z.object({
    type: z.literal("telegram-route-revoked"),
    botId: z.string().regex(TELEGRAM_BOT_ID_PATTERN),
    chatId: z.string().regex(TELEGRAM_CHAT_ID_PATTERN),
    through: z.number().int().nonnegative(),
  }),
]) satisfies z.ZodType<RemoteAuthEvent>;

export const HANDOFF_NOT_HELD_HEADER = "OpenBot-Handoff";
export const HANDOFF_NOT_HELD = "not-held";

export interface AppHandoff {
  linked(): boolean;
  isOld(): boolean;
  forwarded(request: Request): boolean;
  address(request: Request): string | null;
  forward(request: Request, body: Uint8Array<ArrayBuffer>, remoteAddress: string | undefined): Promise<Response | null>;
  authEvent(body: string): Promise<boolean>;
  discordCall(contentType: string, body: Uint8Array<ArrayBuffer>): Promise<Response | null>;
}

export interface RemoteApiAppOptions {
  handoff?: AppHandoff | null;
  ingressForward?: IngressForward | null;
  authEventApplied?: () => void;
  slackWorkspaceRemoved?: (removal: SlackWorkspaceRemoval) => Effect.Effect<void, { readonly message: string }>;
  authEventStore?: AuthEventStore | null;
}

export interface SlackWorkspaceRemoval {
  appId: string;
  teamId: string;
  removedAt: number;
}

export interface AuthEventStore {
  append(body: string): Effect.Effect<boolean>;
}

export function applyAuthEvent(signal: SignalService, event: RemoteAuthEvent): void {
  if (event.type === "remote-auth-changed") signal.revoke(event.hostId, event.authEpoch);
  else if (event.type === "account-profile-changed") signal.profileChanged(event.userId);
  else if (event.type === "account-servers-changed") signal.serversChanged(event.userId);
  else if (event.type === "slack-route-revoked") signal.revokeSlackRoute(event.appId, event.teamId, event.through);
  else if (event.type === "telegram-route-revoked")
    signal.revokeTelegramRoute(event.botId, event.chatId, event.through);
  else if (event.type === "discord-route-revoked") signal.revokeDiscordRoute(event.guildId, event.through);
  else if (event.type === "webhook-route-revoked") signal.revokeWebhookRoute(event.routeId, event.through);
  else if (event.type === "remote-membership-revoked")
    signal.revokeMembership(event.hostId, event.membershipId, event.revokedAt);
  else signal.revokeSession(event.sessionId, event.hostId);
}

function notHeldResponse(): Response {
  return new Response(null, {
    status: 421,
    headers: { "Cache-Control": "no-store", [HANDOFF_NOT_HELD_HEADER]: HANDOFF_NOT_HELD },
  });
}

export function createRemoteApiApp(
  config: RemoteApiConfig,
  signal: SignalService,
  runtime: ManagedRuntime.ManagedRuntime<SignalTokens, never>,
  turnRelays: TurnRelays,
  entry: SignalEntry,
  discordApi: () => DiscordApi | null = () => null,
  options: RemoteApiAppOptions = {},
) {
  const handoff = options.handoff ?? null;
  const handOff = async (
    request: Request,
    body: Uint8Array<ArrayBuffer>,
    remoteAddress: string | undefined,
  ): Promise<Response | null> => {
    if (!handoff?.linked()) return null;
    if (handoff.forwarded(request)) return handoff.isOld() ? notHeldResponse() : null;
    return handoff.forward(request, body, handoff.address(request) ?? remoteAddress);
  };
  const clientAddress = (request: Request, remoteAddress: string | undefined) =>
    signalClientIp(
      handoff?.address(request) ?? remoteAddress,
      request.headers.get("x-forwarded-for"),
      config.trustProxy,
    );
  const ingressForward = options.ingressForward ?? null;
  const checkForward = (request: Request, body: Uint8Array): ForwardCheck =>
    ingressForward?.check(request, body) ?? DIRECT_REQUEST;
  const isThisHome = (id: string | null) => (id === null ? entry.isEntry : id === config.signalId);
  const forwardToHome = async (
    route: IngressRoute,
    request: Request,
    body: Uint8Array<ArrayBuffer>,
    address: string,
    forward: ForwardCheck,
  ): Promise<Response | null> => {
    if (!ingressForward || forward.kind !== "direct") return null;
    const sendTo = async (home: IngressHome | null): Promise<Response | null> => {
      if (!home || isThisHome(home.id)) return null;
      const origin = ingressForward.origin(home);
      if (!origin) return null;
      return runtime.runPromise(ingressForward.forward(origin, home, request, body, address), {
        signal: request.signal,
      });
    };
    const locate = () => runtime.runPromise(signal.locateIngressHome(route, address), { signal: request.signal });
    const home = await locate();
    const sent = await sendTo(home);
    if (sent || !home || isThisHome(home.id)) return sent;
    signal.retryIngressHomeSoon(route);
    const moved = await locate();
    if (!moved || isThisHome(moved.id)) return null;
    const resent = moved.id === home.id ? null : await sendTo(moved);
    if (!resent) signal.retryIngressHomeSoon(route);
    return resent;
  };
  const receiveWebhook = async (
    request: Request,
    routeId: string,
    pathToken: string | null,
    remoteAddress: string | undefined,
  ): Promise<Response> => {
    const answer = (status: WebhookAnswerStatus) => {
      signal.recordWebhookAnswer(status);
      return webhookResponse(status);
    };
    if (!WEBHOOK_ROUTE_ID_PATTERN.test(routeId)) return answer(404);
    const declaredLength = Number(request.headers.get("content-length") ?? "0");
    if (!Number.isFinite(declaredLength) || declaredLength > WEBHOOK_DELIVERY_BODY_BYTES_LIMIT) {
      return answer(413);
    }
    const mediaType = request.headers.get("content-type")?.split(";", 1)[0]?.trim().toLowerCase();
    const form = mediaType === FORM_MEDIA_TYPE;
    if (mediaType !== "application/json" && !form) return answer(415);
    const signed = webhookSignedHeaders(request.headers, pathToken);
    if (form && signed?.format !== URL_TOKEN_WEBHOOK_FORMAT) return answer(415);
    if (!signed) return answer(401);
    let address = clientAddress(request, remoteAddress);
    let body: Uint8Array<ArrayBuffer> | null = null;
    let forward = DIRECT_REQUEST;
    if (ingressForward?.marked(request)) {
      body = await readBounded(request, WEBHOOK_DELIVERY_BODY_BYTES_LIMIT);
      if (!body) return answer(413);
      forward = checkForward(request, body);
      if (forward.kind === "refused") return forwardRefusedResponse();
      if (forward.kind === "forwarded") address = forward.address;
    }
    if (!signal.holdsWebhookRoute(routeId)) {
      if (handoff?.linked() || ingressForward) {
        body ??= await readBounded(request, WEBHOOK_DELIVERY_BODY_BYTES_LIMIT);
        if (!body) return answer(413);
        const moved = await handOff(request, body, remoteAddress);
        if (moved) return moved;
        const forwarded = await forwardToHome({ platform: "webhook", routeId }, request, body, address, forward);
        if (forwarded) return forwarded;
      }
      const kept = keepLocally(forward);
      if (kept === "refuse") return forwardRefusedResponse();
      if (kept === "unavailable") return answer(503);
      signal.wakeWebhookRoute(routeId, address);
      return answer(503);
    }
    if (signed.format && !signal.webhookRouteAccepts(routeId, signed.format)) return answer(401);
    if (!signal.acceptWebhookRequest(`${routeId}:${address}`)) return answer(429);
    body ??= await readBounded(request, WEBHOOK_DELIVERY_BODY_BYTES_LIMIT);
    if (!body) return answer(413);
    const delivery: WebhookDelivery = { ...signed, body, ...(form ? { bodyType: WEBHOOK_FORM_BODY } : {}) };
    const result = await runtime.runPromise(signal.deliverWebhook(routeId, delivery), { signal: request.signal });
    const senderAccepted = signed.format !== undefined && result.status === 202;
    return answer(senderAccepted ? 200 : result.status);
  };
  const releaseSlackWorkspace = (workspace: { appId: string; teamId: string }, removedAt: number): Promise<boolean> => {
    const removed = options.slackWorkspaceRemoved;
    if (!removed) return Promise.resolve(true);
    return runtime.runPromise(
      removed({ appId: workspace.appId, teamId: workspace.teamId, removedAt }).pipe(
        Effect.as(true),
        Effect.catch(() => Effect.succeed(false)),
      ),
    );
  };
  const keepLocally = (forward: ForwardCheck): "keep" | "refuse" | "unavailable" => {
    if (forward.kind === "forwarded") return isThisHome(forward.home) ? "keep" : "refuse";
    return entry.isEntry ? "keep" : "unavailable";
  };
  const app = new Elysia({
    websocket: {
      idleTimeout: 120,
      maxPayloadLength: SIGNAL_MESSAGE_BYTES_LIMIT,
      backpressureLimit: 1024 * 1024,
      closeOnBackpressureLimit: true,
      perMessageDeflate: false,
      sendPings: true,
    },
  })
    .get("/health/live", () => ({ service: "openbot-remote-api", status: "live", commit: config.sourceCommit }))
    .get("/health/ready", () => ({ service: "openbot-remote-api", status: "ready" }))
    .get("/health/turn", async ({ set }) => {
      const result = await runtime.runPromise(turnRelays.localProbe.pipe(Effect.result));
      if (Result.isSuccess(result)) return { service: "openbot-turn", status: "ready" };
      set.status = 503;
      return result.failure.reason === "full"
        ? { error: { code: "turn_full", message: "The TURN relay has no free allocation." } }
        : { error: { code: "turn_unavailable", message: "The TURN relay did not allocate a relay address." } };
    })
    .post("/internal/auth-events", async ({ request, set }) => {
      const timestamp = request.headers.get("OpenBot-Timestamp") ?? "";
      const signature = request.headers.get("OpenBot-Signature") ?? "";
      const bytes = await readBody(request, AUTH_EVENT_BODY_BYTES_LIMIT);
      if (!bytes) {
        set.status = 413;
        return { error: { code: "event_too_large", message: "The auth event is too large." } };
      }
      const body = new TextDecoder().decode(bytes);
      if (!verifyWebhookSignature(body, timestamp, signature, config.authWebhookSecret)) {
        set.status = 401;
        return { error: { code: "invalid_signature", message: "The auth event signature is invalid." } };
      }
      const event = decodeAuthEvent(body);
      if (!event) {
        set.status = 400;
        return { error: { code: "invalid_event", message: "The auth event is invalid." } };
      }
      const stored =
        options.authEventStore && request.headers.get(AUTH_EVENT_STORE_HEADER) === AUTH_EVENT_STORE_VERSION
          ? await runtime.runPromise(options.authEventStore.append(body))
          : false;
      applyAuthEvent(signal, event);
      options.authEventApplied?.();
      if (handoff?.linked() && !(await handoff.authEvent(body))) {
        set.status = 503;
        return { error: { code: "handoff_unavailable", message: "The other Signal process did not take the event." } };
      }
      return new Response(null, {
        status: 204,
        ...(stored ? { headers: { [AUTH_EVENT_STORED_HEADER]: AUTH_EVENT_STORE_VERSION } } : {}),
      });
    })
    .post(
      SLACK_EVENTS_PATH,
      async ({ request, server }) => {
        if (config.slackSigningSecrets.length === 0) return slackResponse({ status: 503 });
        const declaredLength = Number(request.headers.get("content-length") ?? "0");
        if (!Number.isFinite(declaredLength) || declaredLength > SLACK_DELIVERY_BODY_BYTES_LIMIT) {
          return slackResponse({ status: 413 });
        }
        const kind = slackDeliveryKind(request.headers.get("content-type"));
        if (!kind) return slackResponse({ status: 415 });
        const body = await readBounded(request, SLACK_DELIVERY_BODY_BYTES_LIMIT);
        if (!body) return slackResponse({ status: 413 });
        const forward = checkForward(request, body);
        if (forward.kind === "refused") return forwardRefusedResponse();
        const remoteAddress = server?.requestIP(request)?.address;
        const address = forward.kind === "forwarded" ? forward.address : clientAddress(request, remoteAddress);
        const timestamp = request.headers.get("x-slack-request-timestamp") ?? "";
        const signature = request.headers.get("x-slack-signature") ?? "";
        const signer = config.slackSigningSecrets.find(({ secret }) =>
          verifySlackSignature(body, timestamp, signature, secret),
        );
        if (!signer) {
          return slackResponse({ status: signal.acceptSlackRequest(`address:${address}`) ? 401 : 429 });
        }
        const slack = slackRequest(kind, body);
        if (!slack) return slackResponse({ status: 400 });
        if ("challenge" in slack) {
          return slackResponse({ status: 200, contentType: "text/plain", body: slack.challenge });
        }
        if (slack.appId !== signer.appId) return slackResponse({ status: 401 });
        const deliver = async (): Promise<Response> => {
          if (!signal.holdsSlackRoute(slack.appId, slack.teamId)) {
            const moved = await handOff(request, body, remoteAddress);
            if (moved) return moved;
            const route: IngressRoute = { platform: "slack", appId: slack.appId, teamId: slack.teamId };
            const forwarded = await forwardToHome(route, request, body, address, forward);
            if (forwarded) return forwarded;
            const kept = keepLocally(forward);
            if (kept === "refuse") return forwardRefusedResponse();
            if (kept === "unavailable") return slackResponse({ status: 503 });
          }
          if (!signal.acceptSlackRequest(`team:${slack.teamId}`)) return slackResponse({ status: 429 });
          const retryNum = Number(request.headers.get("x-slack-retry-num") ?? "");
          const retryReason = request.headers.get("x-slack-retry-reason");
          return slackResponse(
            await runtime.runPromise(
              signal.deliverSlack(slack.appId, slack.teamId, {
                kind,
                retryNum: Number.isInteger(retryNum) && retryNum >= 0 && retryNum < 100 ? retryNum : null,
                retryReason: retryReason && SLACK_RETRY_REASON_PATTERN.test(retryReason) ? retryReason : null,
                body,
                wakes: slack.wakes,
                chatter: slack.chatter,
              }),
              { signal: request.signal },
            ),
          );
        };
        const delivered = await deliver();
        if (slack.removedAt === null) return delivered;
        return (await releaseSlackWorkspace(slack, slack.removedAt)) ? delivered : slackResponse({ status: 503 });
      },
      { parse: "none" },
    )
    .post(
      `${WEBHOOK_EVENTS_PATH}/:routeId`,
      ({ request, params, server }) =>
        receiveWebhook(request, params.routeId, null, server?.requestIP(request)?.address),
      { parse: "none" },
    )
    .post(
      `${WEBHOOK_EVENTS_PATH}/:routeId/:token`,
      ({ request, params, server }) =>
        receiveWebhook(request, params.routeId, params.token, server?.requestIP(request)?.address),
      { parse: "none" },
    )
    .post(
      GITHUB_EVENTS_PATH,
      async ({ request, server }) => {
        const secret = config.githubWebhookSecret;
        if (!secret || !entry.isEntry) return emptyResponse(503);
        const declaredLength = Number(request.headers.get("content-length") ?? "0");
        if (!Number.isFinite(declaredLength) || declaredLength > GITHUB_DELIVERY_BODY_BYTES_LIMIT) {
          await request.body?.cancel();
          return emptyResponse(413);
        }
        const mediaType = request.headers.get("content-type")?.split(";", 1)[0]?.trim().toLowerCase();
        if (mediaType !== "application/json") return emptyResponse(415);
        const event = request.headers.get(GITHUB_EVENT_HEADER) ?? "";
        const deliveryId = request.headers.get(GITHUB_DELIVERY_HEADER) ?? "";
        const signature = request.headers.get(GITHUB_SIGNATURE_HEADER) ?? "";
        const address = () => clientAddress(request, server?.requestIP(request)?.address);
        if (
          !GITHUB_EVENT_PATTERN.test(event) ||
          !GITHUB_DELIVERY_ID_PATTERN.test(deliveryId) ||
          !GITHUB_SIGNATURE_PATTERN.test(signature)
        ) {
          await request.body?.cancel();
          return emptyResponse(signal.acceptGitHubRequest(`address:${address()}`) ? 401 : 429);
        }
        const body = await readBounded(request, GITHUB_DELIVERY_BODY_BYTES_LIMIT);
        if (!body) return emptyResponse(413);
        if (!verifyGitHubSignature(body, signature, secret))
          return emptyResponse(signal.acceptGitHubRequest(`address:${address()}`) ? 401 : 429);
        const github = githubRequest(body);
        if (!github) return emptyResponse(204);
        if (!signal.holdsGitHubRepository(github.installationId, github.repositoryId)) {
          const moved = await handOff(request, body, server?.requestIP(request)?.address);
          if (moved) return moved;
        }
        if (!signal.acceptGitHubRequest(`installation:${github.installationId}`)) return emptyResponse(429);
        const result = await runtime.runPromise(signal.deliverGitHub({ ...github, event, deliveryId, body }), {
          signal: request.signal,
        });
        return emptyResponse(result.status);
      },
      { parse: "none" },
    )
    .post(
      WATCH_RELAY_PATH,
      async ({ request, server }) => {
        const declaredLength = Number(request.headers.get("content-length") ?? "0");
        if (!Number.isFinite(declaredLength) || declaredLength > WATCH_RELAY_BODY_BYTES_LIMIT) {
          await request.body?.cancel();
          return watchError(413, "too_large");
        }
        const address = clientAddress(request, server?.requestIP(request)?.address);
        if (!signal.acceptWatchRequest(address)) {
          await request.body?.cancel();
          return watchError(429, "rate_limited");
        }
        const ticket = WATCH_TICKET_PATTERN.exec(request.headers.get("authorization") ?? "")?.[1];
        if (!ticket) {
          await request.body?.cancel();
          return watchError(401, "unauthorized");
        }
        const body = await readBounded(request, WATCH_RELAY_BODY_BYTES_LIMIT);
        if (!body) return watchError(413, "too_large");
        const relay = watchRelayRequest(body);
        if (!relay) return watchError(400, "invalid_request");
        return watchResponse(await runtime.runPromise(signal.relayWatch(ticket, relay), { signal: request.signal }));
      },
      { parse: "none" },
    )
    .post(
      DISCORD_API_PATH,
      async ({ request, server }) => {
        const discord = discordApi();
        if (!discord && !handoff?.linked()) return discordError(503, "unavailable");
        const token = DISCORD_SESSION_PATTERN.exec(request.headers.get("authorization") ?? "")?.[1];
        const session = token ? signal.discordCaller(token, null) : null;
        if (!token || !session?.ok) {
          if (!handoff?.linked()) return discordError(401, "unauthorized");
          const raw = await readDiscordBytes(request);
          if ("status" in raw) return discordError(raw.status, "invalid_request");
          return (
            (await handOff(request, raw.body, server?.requestIP(request)?.address)) ?? discordError(401, "unauthorized")
          );
        }
        const retryAfterMs = signal.acceptDiscordCall(session.hostId);
        if (retryAfterMs !== null) return discordError(429, "rate_limited", retryAfterMs);
        const raw = await readDiscordBytes(request);
        if ("status" in raw) return discordError(raw.status, "invalid_request");
        const input = await parseDiscordCall(raw.contentType, raw.body);
        if ("status" in input) return discordError(input.status, "invalid_request");
        const caller = signal.discordCaller(token, input.request.guildId);
        if (!caller.ok) return discordError(caller.code === "unauthorized" ? 401 : 403, caller.code);
        if (!discord)
          return (await handoff?.discordCall(raw.contentType, raw.body)) ?? discordError(503, "unavailable");
        return discordCallResponse(signal, runtime, discord, input, request.signal);
      },
      { parse: "none" },
    )
    .post(
      GOOGLE_OAUTH_TOKEN_PATH,
      async ({ request }) => {
        const ticket = TICKET_BEARER_PATTERN.exec(request.headers.get("authorization") ?? "")?.[1];
        const verified = ticket
          ? await runtime.runPromise(
              Effect.gen(function* () {
                const tokens = yield* SignalTokens;
                return yield* tokens.verifyTicket(ticket);
              }).pipe(Effect.result),
            )
          : null;
        const claims = verified && Result.isSuccess(verified) ? verified.success : null;
        const caller = claims ? signal.acceptGoogleTokenRequest(claims) : "unauthorized";
        if (!claims || caller !== "ok") {
          await request.body?.cancel();
          return caller === "rate_limited" ? googleOAuthError(429, caller) : googleOAuthError(401, "unauthorized");
        }
        const google = config.google;
        if (!google) {
          await request.body?.cancel();
          return googleOAuthError(503, "unavailable");
        }
        if ((request.headers.get("content-type") ?? "").split(";", 1)[0]?.trim().toLowerCase() !== "application/json") {
          await request.body?.cancel();
          return googleOAuthError(400, "invalid_request");
        }
        const body = await readBody(request, GOOGLE_OAUTH_REQUEST_BYTES_LIMIT);
        const input = body ? decodeGoogleOAuthTokenRequest(body) : null;
        if (!input) return googleOAuthError(400, "invalid_request");
        const quota = signal.googleMcpQuota(claims, input.usage);
        const apps = input.apps;
        const receipt = apps?.receipt;
        const paidCredits =
          apps && receipt
            ? await runtime.runPromise(
                Effect.gen(function* () {
                  const tokens = yield* SignalTokens;
                  if (!tokens.verifyGoogleAppsReceipt) return 0;
                  return yield* tokens.verifyGoogleAppsReceipt(receipt, claims.hostId, apps.month);
                }).pipe(Effect.orElseSucceed(() => 0)),
              )
            : 0;
        const answer = quota.overLimit
          ? googleOAuthError(429, "daily_limit")
          : apps && googleAppsOverLimit(apps.calls, paidCredits)
            ? googleOAuthError(429, "monthly_limit")
            : await exchangeGoogleToken(google, input, request.signal);
        answer.headers.set(GOOGLE_MCP_DAILY_UNITS_HEADER, String(quota.dailyUnits));
        if (quota.unitsToday !== null) answer.headers.set(GOOGLE_MCP_UNITS_TODAY_HEADER, String(quota.unitsToday));
        return answer;
      },
      { parse: "none" },
    )
    .post(
      `${TELEGRAM_UPDATES_PATH}/:botId`,
      async ({ params, request, server }) => {
        const telegram = signal.telegram;
        const botId = params.botId;
        if (!telegram?.bot.hasBot(botId)) return emptyResponse(404);
        if (!telegram.bot.verifyWebhook(botId, request.headers.get("x-telegram-bot-api-secret-token") ?? "")) {
          await request.body?.cancel();
          const address = clientAddress(request, server?.requestIP(request)?.address);
          return emptyResponse(signal.acceptTelegramRequest(`address:${address}`) ? 401 : 429);
        }
        const body = await readBody(request, TELEGRAM_UPDATE_BYTES_LIMIT);
        const forward = body ? checkForward(request, body) : DIRECT_REQUEST;
        if (forward.kind === "refused") return forwardRefusedResponse();
        const update = body ? telegramUpdate(body) : null;
        if (!body || !update || !signal.acceptTelegramRequest(`chat:${botId}:${update.chatId}`))
          return emptyResponse(200);
        const remoteAddress = server?.requestIP(request)?.address;
        const route: IngressRoute = { platform: "telegram", botId, chatId: update.chatId };
        const senderAddress = () =>
          forward.kind === "forwarded" ? forward.address : clientAddress(request, remoteAddress);
        const holdsChat = () => signal.holdsTelegramChat(botId, update.chatId);
        const linkChat = async () =>
          update.linkCode
            ? await runtime.runPromise(signal.linkTelegramChat(botId, update.chatId, update.linkCode))
            : false;
        const refuseLink = (failure: TelegramLinkFailure) => {
          signal.refuseTelegramLink(botId, update.chatId, failure);
          return emptyResponse(200);
        };
        let linked: boolean | TelegramLinkFailure | null = null;
        if (!holdsChat()) {
          const moved = await handOff(request, body, remoteAddress);
          if (moved) return moved;
          if (forward.kind === "direct") linked = await linkChat();
          if (typeof linked === "string") return refuseLink(linked);
          if (!holdsChat()) {
            const forwarded = await forwardToHome(route, request, body, senderAddress(), forward);
            if (forwarded) return forwarded;
            const kept = keepLocally(forward);
            if (kept === "refuse") return forwardRefusedResponse();
            if (kept === "unavailable") return emptyResponse(503);
          }
        }
        if (linked === null) {
          linked = await linkChat();
          if (typeof linked === "string") return refuseLink(linked);
          if (linked && !holdsChat()) {
            const forwarded = await forwardToHome(route, request, body, senderAddress(), forward);
            if (forwarded) return forwarded;
          }
        }
        signal.deliverTelegram(
          botId,
          update.chatId,
          body,
          update.callbackQueryId,
          linked,
          update.wakes,
          update.addresses,
        );
        return emptyResponse(200);
      },
      { parse: "none" },
    )
    .get(`${TELEGRAM_FILES_PATH}/:token`, async ({ params }) => {
      const telegram = signal.telegram;
      const grant = telegram?.files.verifyFile(params.token);
      if (!telegram || !grant) return emptyResponse(404);
      const response = await runtime.runPromise(telegram.bot.download(grant.botId, grant.filePath)).catch(() => null);
      const declaredLength = Number(response?.headers.get("content-length") ?? "0");
      if (
        !response?.ok ||
        !response.body ||
        !Number.isFinite(declaredLength) ||
        declaredLength > TELEGRAM_FILE_BYTES_LIMIT
      ) {
        await response?.body?.cancel();
        return emptyResponse(502);
      }
      return new Response(limitStream(response.body, TELEGRAM_FILE_BYTES_LIMIT), {
        headers: {
          "Cache-Control": "no-store",
          "Content-Type": "application/octet-stream",
          ...(declaredLength > 0 ? { "Content-Length": String(declaredLength) } : {}),
        },
      });
    })
    .post(
      `${TELEGRAM_UPLOADS_PATH}/:token`,
      async ({ params, request }) => {
        const telegram = signal.telegram;
        const grant = telegram?.files.consumeUpload(params.token);
        if (!telegram || !grant) {
          await request.body?.cancel();
          return emptyResponse(404);
        }
        const body = await readBody(request, TELEGRAM_FILE_BYTES_LIMIT);
        if (!body) return uploadResponse(telegramFailure(413, "Request Entity Too Large"), 413);
        return uploadResponse(await runtime.runPromise(telegram.bot.sendDocument(grant, body)));
      },
      { parse: "none" },
    )
    .ws(SIGNAL_TEAM_RELAY_PATH, {
      open(ws) {
        signal.openTeamRelay(
          ws,
          signalClientIp(ws.remoteAddress, ws.data.request.headers.get("x-forwarded-for"), config.trustProxy),
        );
      },
      message(ws, message) {
        signal.teamRelays.receive(ws.id, message);
      },
      close(ws) {
        signal.teamRelays.disconnect(ws.id);
      },
    })
    .ws("/v1/signal", {
      open(ws) {
        signal.connect(socketAdapter(ws, config.trustProxy));
      },
      async message(ws, message) {
        const socket = socketAdapter(ws, config.trustProxy);
        const textMessage = z.string().safeParse(message);
        const input = textMessage.success
          ? textMessage.data
          : message instanceof Uint8Array
            ? message
            : JSON.stringify(message);
        await runtime.runPromise(signal.receive(socket, input));
      },
      async close(ws) {
        await runtime.runPromise(signal.disconnect(socketAdapter(ws, config.trustProxy)));
      },
      error({ error }) {
        console.error("Remote signal WebSocket failed.", error instanceof Error ? error.message : "Unknown error");
      },
    });
  return app;
}

interface ElysiaSocketLike {
  id: string;
  data?: { request?: Request };
  remoteAddress?: string;
  send(data: string): unknown;
  close(code?: number, reason?: string): void;
}

function socketAdapter(ws: ElysiaSocketLike, trustProxy: boolean): SignalSocket {
  return {
    id: ws.id,
    ip: signalClientIp(ws.remoteAddress, ws.data?.request?.headers.get("x-forwarded-for"), trustProxy),
    send: (message) => {
      ws.send(message);
    },
    close: (code, reason) => ws.close(code, reason.slice(0, 123)),
  };
}

function signalClientIp(
  remoteAddress: string | undefined,
  forwardedFor: string | null | undefined,
  trustProxy: boolean,
) {
  if (!trustProxy) return remoteAddress ?? "unknown";
  const forwarded = forwardedFor?.split(",", 1)[0]?.trim();
  return forwarded || remoteAddress || "unknown";
}

function slackDeliveryKind(contentType: string | null): SlackDeliveryKind | null {
  const mediaType = contentType?.split(";", 1)[0]?.trim().toLowerCase();
  if (mediaType === "application/json") return "events";
  if (mediaType === "application/x-www-form-urlencoded") return "interactivity";
  return null;
}

function slackRequest(
  kind: SlackDeliveryKind,
  body: Uint8Array,
):
  | { challenge: string }
  | { appId: string; teamId: string; wakes: boolean; chatter: boolean; removedAt: number | null }
  | null {
  let value: unknown;
  try {
    const text = new TextDecoder().decode(body);
    value = kind === "events" ? JSON.parse(text) : JSON.parse(new URLSearchParams(text).get("payload") ?? "null");
  } catch {
    return null;
  }
  const parsed = slackRequestSchema.safeParse(value);
  if (!parsed.success) return null;
  if (kind === "events" && parsed.data.type === "url_verification" && parsed.data.challenge) {
    return { challenge: parsed.data.challenge };
  }
  const teamId = parsed.data.team_id ?? parsed.data.team?.id ?? parsed.data.authorizations?.[0]?.team_id;
  const appId = parsed.data.api_app_id;
  const event = parsed.data.event;
  const wakes =
    kind === "interactivity" ||
    event?.type === "app_mention" ||
    (event?.type === "message" &&
      !event.bot_id &&
      event.subtype !== "message_changed" &&
      event.subtype !== "message_deleted" &&
      (event.channel_type === "im" || event.thread_ts !== undefined || mentionsAppBotId(event.blocks)));
  const removed = kind === "events" && event?.type === "app_uninstalled";
  const eventTime = parsed.data.event_time;
  return teamId && appId && SLACK_ID_PATTERN.test(teamId) && SLACK_ID_PATTERN.test(appId)
    ? {
        appId,
        teamId,
        wakes,
        chatter: kind === "events" && event?.type === "message" && !wakes,
        removedAt: removed && eventTime !== undefined ? eventTime * 1_000 : null,
      }
    : null;
}

function mentionsAppBotId(elements: unknown, depth = 0): boolean {
  if (depth > SLACK_BLOCK_DEPTH_LIMIT || !Array.isArray(elements)) return false;
  return elements.some(
    (element: unknown) =>
      isDynamicRecord(element) &&
      ((element.type === "user" && isString(element.user_id) && SLACK_BOT_ID_PATTERN.test(element.user_id)) ||
        mentionsAppBotId(element.elements, depth + 1)),
  );
}

function githubRequest(body: Uint8Array): { installationId: number; repositoryId: number } | null {
  let value: unknown;
  try {
    value = JSON.parse(new TextDecoder().decode(body));
  } catch {
    return null;
  }
  const parsed = githubRequestSchema.safeParse(value);
  return parsed.success
    ? { installationId: parsed.data.installation.id, repositoryId: parsed.data.repository.id }
    : null;
}

function slackResponse(response: SlackDeliveryResponse | { status: 413 | 415 | 429 | 401 | 400 | 503 }): Response {
  const headers: Record<string, string> = { "Cache-Control": "no-store" };
  if ("contentType" in response && response.contentType && response.body !== undefined) {
    headers["Content-Type"] = response.contentType;
    return new Response(response.body, { status: response.status, headers });
  }
  return new Response(null, { status: response.status, headers });
}

function emptyResponse(status: number): Response {
  return new Response(null, { status, headers: { "Cache-Control": "no-store" } });
}

function uploadResponse(answer: TelegramUploadAnswer, status = 200): Response {
  return Response.json(answer, { status, headers: { "Cache-Control": "no-store" } });
}

async function readBody(request: Request, limit: number): Promise<Uint8Array<ArrayBuffer> | null> {
  const declaredLength = Number(request.headers.get("content-length") ?? "0");
  if (!Number.isFinite(declaredLength) || declaredLength > limit) {
    await request.body?.cancel();
    return null;
  }
  return readBounded(request, limit);
}

const FORM_MEDIA_TYPE = "application/x-www-form-urlencoded";
const BEARER_PATTERN = /^Bearer\s+(\S+)$/iu;

interface WebhookHeaderSet {
  deliveryId: string;
  timestamp: string;
  signature: string;
  pattern: RegExp;
  format?: WebhookSignatureFormat;
}

const WEBHOOK_HEADER_SETS: readonly WebhookHeaderSet[] = [
  {
    deliveryId: WEBHOOK_DELIVERY_ID_HEADER,
    timestamp: WEBHOOK_TIMESTAMP_HEADER,
    signature: WEBHOOK_SIGNATURE_HEADER,
    pattern: WEBHOOK_SIGNATURE_PATTERN,
  },
  ...STANDARD_WEBHOOK_HEADER_SETS.map(
    (names): WebhookHeaderSet => ({
      ...names,
      pattern: STANDARD_WEBHOOK_SIGNATURE_PATTERN,
      format: STANDARD_WEBHOOKS_FORMAT,
    }),
  ),
];

function webhookSignedHeaders(headers: Headers, pathToken: string | null): Omit<WebhookDelivery, "body"> | null {
  for (const names of WEBHOOK_HEADER_SETS) {
    const timestamp = headers.get(names.timestamp);
    const deliveryId = headers.get(names.deliveryId);
    const signature = headers.get(names.signature);
    if (timestamp === null && deliveryId === null && signature === null) continue;
    if (
      timestamp === null ||
      deliveryId === null ||
      signature === null ||
      !WEBHOOK_TIMESTAMP_PATTERN.test(timestamp) ||
      !WEBHOOK_DELIVERY_ID_PATTERN.test(deliveryId) ||
      !names.pattern.test(signature)
    )
      return null;
    return { timestamp, deliveryId, signature, ...(names.format ? { format: names.format } : {}) };
  }
  const token = pathToken ?? bearerToken(headers.get("authorization"));
  if (token !== null) return senderDelivery(URL_TOKEN_WEBHOOK_FORMAT, token, WEBHOOK_URL_TOKEN_PATTERN);
  return null;
}

function bearerToken(authorization: string | null): string | null {
  const match = authorization === null ? null : BEARER_PATTERN.exec(authorization);
  return match?.[1] ?? null;
}

function senderDelivery(
  format: WebhookSignatureFormat,
  signature: string,
  pattern: RegExp,
): Omit<WebhookDelivery, "body"> | null {
  if (!pattern.test(signature)) return null;
  return { timestamp: String(Math.floor(Date.now() / 1000)), deliveryId: randomUUID(), signature, format };
}

function webhookResponse(status: WebhookDeliveryStatus | 415): Response {
  return new Response(null, { status, headers: { "Cache-Control": "no-store" } });
}

export async function discordCallResponse(
  signal: SignalService,
  runtime: ManagedRuntime.ManagedRuntime<SignalTokens, never>,
  discord: DiscordApi,
  input: { request: DiscordApiRequest; file: DiscordUpload | null },
  abort: AbortSignal,
): Promise<Response> {
  const result = await runtime.runPromise(discord.call(input.request, input.file).pipe(Effect.result), {
    signal: abort,
  });
  signal.recordDiscordCall(Result.isSuccess(result));
  if (Result.isFailure(result)) {
    return discordError(result.failure.status, result.failure.code, result.failure.retryAfterMs);
  }
  return Response.json(result.success, { headers: { "Cache-Control": "no-store" } });
}

export { discordError };

function discordMediaType(contentType: string): "multipart" | "json" | null {
  const mediaType = contentType.split(";", 1)[0]?.trim().toLowerCase();
  if (mediaType === "multipart/form-data") return "multipart";
  return mediaType === "application/json" ? "json" : null;
}

export async function readDiscordBytes(
  request: Request,
): Promise<{ contentType: string; body: Uint8Array<ArrayBuffer> } | { status: 400 | 413 }> {
  const contentType = request.headers.get("content-type") ?? "";
  const media = discordMediaType(contentType);
  if (!media) return { status: 400 };
  const limit = media === "multipart" ? DISCORD_UPLOAD_BODY_BYTES_LIMIT : DISCORD_JSON_BODY_BYTES_LIMIT;
  const declaredLength = Number(request.headers.get("content-length") ?? "0");
  if (!Number.isFinite(declaredLength) || declaredLength > limit) return { status: 413 };
  try {
    const body = await readBounded(request, limit);
    return body ? { contentType, body } : { status: 413 };
  } catch {
    return { status: 400 };
  }
}

export async function parseDiscordCall(
  contentType: string,
  body: Uint8Array<ArrayBuffer>,
): Promise<{ request: DiscordApiRequest; file: DiscordUpload | null } | { status: 400 | 413 }> {
  const media = discordMediaType(contentType);
  if (!media) return { status: 400 };
  const multipart = media === "multipart";
  try {
    if (!multipart) {
      const call = decodeDiscordApiRequest(JSON.parse(new TextDecoder().decode(body)));
      return call && call.op !== "upload" ? { request: call, file: null } : { status: 400 };
    }
    const form = await new Response(body, { headers: { "Content-Type": contentType } }).formData();
    const fields = form.get("request");
    const file = form.get("file");
    if (typeof fields !== "string" || !(file instanceof Blob)) return { status: 400 };
    if (file.size > DISCORD_UPLOAD_BYTES_LIMIT) return { status: 413 };
    const call = decodeDiscordApiRequest(JSON.parse(fields));
    if (call?.op !== "upload" || file.size === 0) return { status: 400 };
    return {
      request: call,
      file: { name: call.filename, data: new Uint8Array(await file.arrayBuffer()), contentType: file.type || null },
    };
  } catch {
    return { status: 400 };
  }
}

async function readBounded(request: Request, limit: number): Promise<Uint8Array<ArrayBuffer> | null> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of request.body ?? []) {
    size += chunk.byteLength;
    if (size > limit) return null;
    chunks.push(chunk);
  }
  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

function watchRelayRequest(body: Uint8Array) {
  try {
    return decodeWatchRelayHttpRequest(JSON.parse(new TextDecoder().decode(body)));
  } catch {
    return null;
  }
}

function watchError(status: number, error: WatchRelayErrorCode): Response {
  return Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
}

function watchResponse(answer: WatchRelayAnswer): Response {
  if (answer.status !== 200) return watchError(answer.status, answer.error);
  const reply: WatchRelayHttpReply = { v: WATCH_RELAY_VERSION, sealed: answer.sealed };
  return Response.json(reply, { headers: { "Cache-Control": "no-store" } });
}

function discordError(status: number, code: DiscordApiErrorCode, retryAfterMs?: number): Response {
  const body: DiscordApiErrorBody = { error: retryAfterMs === undefined ? { code } : { code, retryAfterMs } };
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

function limitStream(body: ReadableStream<Uint8Array>, limit: number): ReadableStream<Uint8Array> {
  let total = 0;
  return body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        total += chunk.byteLength;
        if (total > limit) controller.error(new Error("The Telegram file is too large."));
        else controller.enqueue(chunk);
      },
    }),
  );
}

function telegramUpdate(body: Uint8Array): {
  chatId: string;
  callbackQueryId: string | null;
  linkCode: string | null;
  wakes: boolean;
  addresses: boolean;
} | null {
  let value: unknown;
  try {
    value = JSON.parse(new TextDecoder().decode(body));
  } catch {
    return null;
  }
  const parsed = telegramUpdateSchema.safeParse(value);
  if (!parsed.success) return null;
  const update = parsed.data;
  const chat =
    update.message?.chat ??
    update.edited_message?.chat ??
    update.callback_query?.message?.chat ??
    update.my_chat_member?.chat;
  const chatId = chat ? String(chat.id) : null;
  if (!chatId || !TELEGRAM_CHAT_ID_PATTERN.test(chatId)) return null;
  const callbackQueryId = update.callback_query?.id ?? "";
  return {
    chatId,
    callbackQueryId: callbackQueryId.length > 0 && callbackQueryId.length <= 128 ? callbackQueryId : null,
    linkCode: update.message?.text?.match(TELEGRAM_START_PATTERN)?.[1] ?? null,
    wakes:
      update.callback_query !== undefined || (update.message !== undefined && telegramMessageWakes(update.message)),
    addresses: update.message !== undefined && telegramMessageAddresses(update.message),
  };
}

const TELEGRAM_ADDRESSING_ENTITIES = new Set(["mention", "text_mention", "bot_command"]);

type TelegramMessage = NonNullable<z.output<typeof telegramUpdateSchema>["message"]>;

function telegramMessageWakes(message: TelegramMessage): boolean {
  return (
    telegramMessageAddresses(message) ||
    message.reply_to_message !== undefined ||
    message.message_thread_id !== undefined ||
    message.new_chat_title !== undefined ||
    message.left_chat_member !== undefined ||
    message.migrate_to_chat_id !== undefined
  );
}

function telegramMessageAddresses(message: TelegramMessage): boolean {
  return (
    message.chat.type === "private" ||
    [...(message.entities ?? []), ...(message.caption_entities ?? [])].some((entity) =>
      TELEGRAM_ADDRESSING_ENTITIES.has(entity.type),
    )
  );
}

export function decodeAuthEvent(body: string): RemoteAuthEvent | null {
  try {
    const result = authEventSchema.safeParse(JSON.parse(body));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

export function prometheusMetrics(
  signal: SignalService,
  turnRelays: TurnRelays,
  entry: SignalEntry,
  ingressForward: IngressForward | null = null,
  processLines: readonly string[] = [],
): string {
  const metrics = signal.metrics();
  const relays = turnRelays.states().filter((relay) => relay.available !== null);
  const entryLabel = entry.signalId ? `{signal="${entry.signalId}"}` : "";
  return [
    ...(entry.enabled
      ? [
          "# TYPE openbot_remote_signal_entry gauge",
          `openbot_remote_signal_entry${entryLabel} ${entry.isEntry ? 1 : 0}`,
        ]
      : []),
    "# TYPE openbot_remote_turn_relay_available gauge",
    ...relays.map((relay) => `openbot_remote_turn_relay_available{host="${relay.host}"} ${relay.available ? 1 : 0}`),
    "# TYPE openbot_remote_team_relay_pairs gauge",
    `openbot_remote_team_relay_pairs ${signal.teamRelays.reservedPairs}`,
    "# TYPE openbot_remote_team_relay_bytes_total counter",
    `openbot_remote_team_relay_bytes_total ${signal.teamRelays.forwardedBytes}`,
    "# TYPE openbot_remote_signal_sockets gauge",
    `openbot_remote_signal_sockets ${metrics.activeSockets}`,
    "# TYPE openbot_remote_peer_connections gauge",
    `openbot_remote_peer_connections ${metrics.activePeerConnections}`,
    "# TYPE openbot_remote_signal_messages_total counter",
    `openbot_remote_signal_messages_total ${metrics.relayedMessages}`,
    "# TYPE openbot_remote_auth_failures_total counter",
    `openbot_remote_auth_failures_total ${metrics.authenticationFailures}`,
    "# TYPE openbot_remote_auth_failure_reasons_total counter",
    ...AUTHENTICATION_FAILURE_REASONS.map(
      (reason) =>
        `openbot_remote_auth_failure_reasons_total{reason="${reason}"} ${metrics.authenticationFailureReasons[reason]}`,
    ),
    "# TYPE openbot_remote_auth_unavailable_total counter",
    `openbot_remote_auth_unavailable_total ${metrics.authenticationUnavailable}`,
    "# TYPE openbot_remote_auth_unavailable_reasons_total counter",
    ...AUTHENTICATION_UNAVAILABLE_REASONS.map(
      (reason) =>
        `openbot_remote_auth_unavailable_reasons_total{reason="${reason}"} ${metrics.authenticationUnavailableReasons[reason]}`,
    ),
    "# TYPE openbot_remote_protocol_failures_total counter",
    `openbot_remote_protocol_failures_total ${metrics.protocolFailures}`,
    "# TYPE openbot_remote_slack_deliveries_total counter",
    `openbot_remote_slack_deliveries_total ${metrics.slackDeliveries}`,
    "# TYPE openbot_remote_slack_deliveries_unavailable_total counter",
    `openbot_remote_slack_deliveries_unavailable_total ${metrics.slackDeliveriesUnavailable}`,
    "# TYPE openbot_remote_webhook_answers_total counter",
    ...WEBHOOK_ANSWER_STATUSES.map(
      (status) => `openbot_remote_webhook_answers_total{status="${status}"} ${metrics.webhookAnswers[status]}`,
    ),
    "# TYPE openbot_remote_webhook_waits_total counter",
    `openbot_remote_webhook_waits_total ${metrics.webhookWaits}`,
    "# TYPE openbot_remote_webhook_wait_milliseconds_total counter",
    `openbot_remote_webhook_wait_milliseconds_total ${metrics.webhookWaitMilliseconds}`,
    "# TYPE openbot_remote_webhook_slow_waits_total counter",
    `openbot_remote_webhook_slow_waits_total ${metrics.webhookSlowWaits}`,
    "# TYPE openbot_remote_github_deliveries_total counter",
    `openbot_remote_github_deliveries_total ${metrics.githubDeliveries}`,
    "# TYPE openbot_remote_github_deliveries_unavailable_total counter",
    `openbot_remote_github_deliveries_unavailable_total ${metrics.githubDeliveriesUnavailable}`,
    "# TYPE openbot_remote_telegram_deliveries_total counter",
    `openbot_remote_telegram_deliveries_total ${metrics.telegramDeliveries}`,
    "# TYPE openbot_remote_telegram_deliveries_unrouted_total counter",
    `openbot_remote_telegram_deliveries_unrouted_total ${metrics.telegramDeliveriesUnrouted}`,
    "# TYPE openbot_remote_telegram_calls_total counter",
    `openbot_remote_telegram_calls_total ${metrics.telegramCalls}`,
    "# TYPE openbot_remote_telegram_calls_refused_total counter",
    `openbot_remote_telegram_calls_refused_total ${metrics.telegramCallsRefused}`,
    "# TYPE openbot_remote_queued_deliveries_total counter",
    `openbot_remote_queued_deliveries_total ${metrics.queuedDeliveries}`,
    "# TYPE openbot_remote_queued_deliveries_flushed_total counter",
    `openbot_remote_queued_deliveries_flushed_total ${metrics.queuedDeliveriesFlushed}`,
    "# TYPE openbot_remote_discord_deliveries_total counter",
    `openbot_remote_discord_deliveries_total ${metrics.discordDeliveries}`,
    "# TYPE openbot_remote_discord_deliveries_unavailable_total counter",
    `openbot_remote_discord_deliveries_unavailable_total ${metrics.discordDeliveriesUnavailable}`,
    "# TYPE openbot_remote_discord_api_calls_total counter",
    `openbot_remote_discord_api_calls_total ${metrics.discordApiCalls}`,
    "# TYPE openbot_remote_discord_api_failures_total counter",
    `openbot_remote_discord_api_failures_total ${metrics.discordApiFailures}`,
    ...(ingressForward
      ? [
          "# TYPE openbot_remote_ingress_forwards_total counter",
          `openbot_remote_ingress_forwards_total{result="forwarded"} ${ingressForward.metrics.forwarded}`,
          `openbot_remote_ingress_forwards_total{result="failed"} ${ingressForward.metrics.failed}`,
          "# TYPE openbot_remote_ingress_forwards_received_total counter",
          `openbot_remote_ingress_forwards_received_total{result="accepted"} ${ingressForward.metrics.received}`,
          `openbot_remote_ingress_forwards_received_total{result="refused"} ${ingressForward.metrics.refused}`,
        ]
      : []),
    ...processLines,
    "",
  ].join("\n");
}
