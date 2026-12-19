import { type ChildProcess, spawn } from "node:child_process";
import { createHmac, generateKeyPairSync, randomBytes, randomUUID, sign as signBytes, verify } from "node:crypto";
import { createSocket, type Socket } from "node:dgram";
import { mkdirSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage, type Server } from "node:http";
import { createServer as createNetServer } from "node:net";
import { resolve } from "node:path";
import { createHostGrantKeyPair } from "@openbot/contracts/host-grant";
import { decodeSignalServerMessage } from "@openbot/contracts/signal-protocol/decode";
import {
  GITHUB_DELIVERY_BODY_BYTES_LIMIT,
  GITHUB_DELIVERY_HEADER,
  GITHUB_EVENT_HEADER,
  GITHUB_EVENTS_PATH,
  GITHUB_ROUTE_AUDIENCE,
  GITHUB_SIGNATURE_HEADER,
} from "@openbot/contracts/signal-protocol/github-route";
import { GOOGLE_OAUTH_TOKEN_PATH } from "@openbot/contracts/signal-protocol/google-oauth";
import {
  createIngressQueueKeyPair,
  importIngressQueuePrivateKey,
  openQueuedDelivery,
} from "@openbot/contracts/signal-protocol/ingress-queue";
import {
  SIGNAL_TEAM_RELAY_CAPABILITY,
  SIGNAL_TEAM_RELAY_FRAME_LIMIT,
  SIGNAL_TEAM_RELAY_PATH,
  SIGNAL_TEAM_RELAY_READY,
  SLACK_DELIVERY_BODY_BYTES_LIMIT,
  SLACK_LEGACY_DELIVERY_BODY_BYTES_LIMIT,
  WEBHOOK_DELIVERY_BODY_BYTES_LIMIT,
  WEBHOOK_LEGACY_DELIVERY_BODY_BYTES_LIMIT,
} from "@openbot/contracts/signal-protocol/messages";
import { SLACK_EVENTS_PATH, SLACK_ROUTE_AUDIENCE } from "@openbot/contracts/signal-protocol/slack-route";
import { TELEGRAM_ROUTE_AUDIENCE, TELEGRAM_UPDATES_PATH } from "@openbot/contracts/signal-protocol/telegram-route";
import {
  REMOTE_TICKET_AUDIENCE,
  REMOTE_TICKET_PROTOCOL_VERSION,
  type RemoteTicketClaims,
} from "@openbot/contracts/signal-protocol/ticket";
import {
  openWatchReply,
  openWatchRequest,
  sealWatchReply,
  sealWatchRequest,
  WATCH_RELAY_BODY_BYTES_LIMIT,
  WATCH_RELAY_PATH,
  WATCH_TICKET_AUDIENCE,
  type WatchTicketClaims,
  watchProofMessage,
  watchSealedDigest,
} from "@openbot/contracts/signal-protocol/watch-relay";
import {
  STANDARD_WEBHOOKS_FORMAT,
  URL_TOKEN_WEBHOOK_FORMAT,
  WEBHOOK_DELIVERY_ID_HEADER,
  WEBHOOK_EVENTS_PATH,
  WEBHOOK_ROUTE_AUDIENCE,
  WEBHOOK_SIGNATURE_HEADER,
  WEBHOOK_TIMESTAMP_HEADER,
} from "@openbot/contracts/signal-protocol/webhook-route";
import {
  decodeTeamProtocolV2AuthFrame,
  encodeTeamProtocolV2Frame,
  teamProtocolV2AuthenticationTranscript,
} from "@openbot/contracts/team-protocol";
import type { WatchCommand } from "@openbot/contracts/watch-protocol";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger } from "@openbot/logging";
import { createRemoteTeamPeer } from "@openbot/team-client/remote-peer";
import { TeamRelay } from "@openbot/team-client/team-relay";
import { decodeJwt, exportJWK, type JWTPayload, SignJWT } from "jose";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = resolve(ROOT, ".openbot-build/signal-security-e2e");
const WAIT_MS = 10_000;

const logger = createOpenBotLogger("signal-security-e2e");

const BOT_ID = "777000111";
const BOT_TOKEN_SECRET = `AAH-${randomBytes(18).toString("base64url")}`;
const BOT_TOKEN = `${BOT_ID}:${BOT_TOKEN_SECRET}`;
const TELEGRAM_WEBHOOK_SECRET = randomBytes(32).toString("base64url");
const AUTH_WEBHOOK_SECRET = randomBytes(32).toString("base64url");
const SLACK_APP_ID = "A0E2ETEST";
const SLACK_SECRET = randomBytes(32).toString("hex");
const HOST_ID = "host-e2e";
const ROUTED_CHAT = "-100";
const SECOND_CHAT = "-300";
const WEBHOOK_ROUTE = "route-e2e";
const STANDARD_HOST_ID = "host-standard-e2e";
const STANDARD_ROUTE = "route-standard-e2e";
const LATE_HOST_ID = "host-late-answer-e2e";
const LATE_ROUTE = "route-late-answer-e2e";
const SENDER_HOST_ID = "host-sender-e2e";
const SENDER_ROUTE = "route-sender-e2e";
const SENDER_URL_TOKEN = randomBytes(32).toString("base64url");
const GITHUB_WEBHOOK_SECRET = randomBytes(32).toString("hex");
const GITHUB_HOST_ID = "host-github-e2e";
const GITHUB_INSTALLATION = 7;
const GITHUB_REPOSITORY = 77;
const LINK_HOST_ID = "host-link-e2e";
const LINK_CHAT = "-500";
const LINK_CODE = randomBytes(32).toString("base64url");
const GOOGLE_CLIENT_ID = "123456789012-e2etest.apps.googleusercontent.com";
const GOOGLE_CLIENT_SECRET = `GOCSPX-${randomBytes(18).toString("base64url")}`;
const GOOGLE_CODE = `4/0e2e-${randomBytes(12).toString("base64url")}`;
const GOOGLE_REFRESH_TOKEN = `1//e2e-${randomBytes(12).toString("base64url")}`;
const GOOGLE_ACCESS_TOKEN = `ya29.e2e-${randomBytes(12).toString("base64url")}`;
const GOOGLE_VERIFIER = randomBytes(32).toString("base64url");
const REFUSED_LINKS = [
  {
    chatId: "880001",
    code: randomBytes(32).toString("base64url"),
    status: 409,
    error: "telegram_chat_taken",
    text: "status.messaging.telegramLinkTaken",
  },
  {
    chatId: "880002",
    code: randomBytes(32).toString("base64url"),
    status: 409,
    error: "telegram_chat_limit",
    text: "status.messaging.telegramLinkLimit",
  },
  {
    chatId: "880003",
    code: randomBytes(32).toString("base64url"),
    status: 404,
    error: "telegram_link_invalid",
    text: "status.messaging.telegramLinkExpired",
  },
  {
    chatId: "880004",
    code: randomBytes(32).toString("base64url"),
    status: 503,
    error: "internal_error",
    text: "status.messaging.telegramLinkFailed",
  },
  {
    chatId: "-880005",
    code: randomBytes(32).toString("base64url"),
    status: 409,
    error: "telegram_chat_taken",
    text: "status.messaging.telegramLinkRefusedGroup",
  },
  {
    chatId: "-880006",
    code: randomBytes(32).toString("base64url"),
    status: 503,
    error: "internal_error",
    text: "status.messaging.telegramLinkFailed",
  },
  {
    chatId: "880001",
    code: randomBytes(32).toString("base64url"),
    status: 404,
    error: "telegram_link_invalid",
    text: "status.messaging.telegramLinkExpired",
  },
] as const;
const OFFLINE_LINKED_CHAT = "-700";
const FAILED_LOOKUP_CHAT = "-701";
const TELEGRAM_WAKE_CHECK_HOST_ID = "host-telegram-wake-check";
const TELEGRAM_WAKE_CHECK_CHATS = new Set(["-600", "-601", "-602", "-603", "-604", "-605", "606", "-607", "-608"]);
const UNLINKED_CHAT = "-702";
const LAST_UNLINKED_CHAT = "-709";
const UNAVAILABLE_HOST_ID = "host-unavailable-e2e";
const INACTIVE_HOST_ID = "host-inactive-e2e";
const BURST_HOST_PREFIX = "host-burst-e2e-";
const BURST_PEERS = 100;
const BURST_CHECK_MILLISECONDS = 300;
const RESUME_CHECK_CONCURRENCY = 64;
const RESUME_BATCH_LIMIT = 100;
const SIGNAL_START_CLOCK_SKEW_MILLISECONDS = 5_000;
const FRESH_HOST_ID = "host-fresh-e2e";
const OLD_HOST_ID = "host-old-e2e";
const burstChecks = { active: 0, maximum: 0 };
const resumeBatches: number[] = [];
let resumeBatchSupported = true;
const LIVE_RELAYS = ["127.0.0.1", "localhost"];
const DOWN_RELAY = "turn-down.invalid";
const RELAY_HOST_IDS = Array.from({ length: 12 }, (_, index) => `host-relay-e2e-${index}`);
const METRICS_TOKEN = randomBytes(32).toString("base64url");
const SIGNAL_ID = "a";
const ENTRY_HOST = "signal.entry.test";
const ENTRY_IPV4 = "192.0.2.1";
const OTHER_IPV4 = "192.0.2.2";
const entryDns = { address: ENTRY_IPV4 };
const WATCH_HOST_ID = "host-watch-e2e";
const WATCH_SILENT_HOST_ID = "host-watch-silent-e2e";
const WATCH_OFFLINE_HOST_ID = "host-watch-offline-e2e";
const WATCH_SLEEPING_HOST_ID = "host-watch-sleeping-e2e";
const WATCH_REVOKED_HOST_ID = "host-watch-revoked-e2e";
const WATCH_COMMAND_TEXT = `watch-plaintext-${randomBytes(12).toString("hex")}`;
const WATCH_REPLY_TEXT = `watch-reply-${randomBytes(12).toString("hex")}`;

interface Check {
  name: string;
  passed: boolean;
  evidence: string;
}
const checks: Check[] = [];

function record(name: string, passed: boolean, evidence: string) {
  checks.push({ name, passed, evidence });
  if (passed) logger.info(`PASS ${name}`);
  else logger.error(`FAIL ${name}: ${evidence}`);
}

async function check(name: string, run: () => Promise<string>) {
  try {
    record(name, true, await run());
  } catch (error) {
    record(name, false, error instanceof Error ? error.message : String(error));
  }
}

function expect(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function startTurnServer(): Promise<Socket> {
  const socket = createSocket("udp4");
  const attribute = (type: number, value: Buffer) => {
    const header = Buffer.alloc(4);
    header.writeUInt16BE(type, 0);
    header.writeUInt16BE(value.length, 2);
    return Buffer.concat([header, value, Buffer.alloc((4 - (value.length % 4)) % 4)]);
  };
  socket.on("message", (request, sender) => {
    if (request.length < 20 || request.readUInt32BE(4) !== 0x2112a442) return;
    const method = request.readUInt16BE(0);
    let credentials = false;
    for (let offset = 20; offset + 4 <= request.length; ) {
      if (request.readUInt16BE(offset) === 0x0006) credentials = true;
      offset += 4 + Math.ceil(request.readUInt16BE(offset + 2) / 4) * 4;
    }
    const body =
      method === 0x0003 && !credentials
        ? Buffer.concat([
            attribute(0x0009, Buffer.from([0, 0, 4, 1])),
            attribute(0x0014, Buffer.from("e2e")),
            attribute(0x0015, Buffer.from("nonce")),
          ])
        : Buffer.alloc(0);
    const header = Buffer.alloc(20);
    header.writeUInt16BE(method | (method === 0x0003 && !credentials ? 0x0110 : 0x0100), 0);
    header.writeUInt16BE(body.length, 2);
    request.copy(header, 4, 4, 20);
    socket.send(Buffer.concat([header, body]), sender.port, sender.address);
  });
  return new Promise((resolveSocket) => socket.bind(0, "127.0.0.1", () => resolveSocket(socket)));
}

function startEntryDns(): Promise<Socket> {
  const socket = createSocket("udp4");
  socket.on("message", (query, sender) => {
    if (query.length < 12) return;
    const labels: string[] = [];
    let offset = 12;
    while (offset < query.length && query[offset] !== 0) {
      const length = query[offset] ?? 0;
      labels.push(query.subarray(offset + 1, offset + 1 + length).toString());
      offset += 1 + length;
    }
    const questionEnd = offset + 5;
    if (questionEnd > query.length) return;
    const matches = labels.join(".").toLowerCase() === ENTRY_HOST && query.readUInt16BE(offset + 1) === 1;
    const header = Buffer.alloc(12);
    query.copy(header, 0, 0, 2);
    header.writeUInt16BE(matches ? 0x8180 : 0x8183, 2);
    header.writeUInt16BE(1, 4);
    header.writeUInt16BE(matches ? 1 : 0, 6);
    const answer = matches
      ? Buffer.concat([
          Buffer.from([0xc0, 0x0c, 0, 1, 0, 1, 0, 0, 0, 0, 0, 4]),
          Buffer.from(entryDns.address.split(".").map(Number)),
        ])
      : Buffer.alloc(0);
    socket.send(Buffer.concat([header, query.subarray(12, questionEnd), answer]), sender.port, sender.address);
  });
  return new Promise((resolveSocket) => socket.bind(0, "127.0.0.1", () => resolveSocket(socket)));
}

function relayHosts(ready: { iceServers?: Array<{ urls: string | string[] }> }): string[] {
  const urls = (ready.iceServers ?? []).flatMap((server) => [server.urls].flat());
  return [...new Set(urls.map((url) => url.replace(/^(?:stun|turns?):/u, "").replace(/:[0-9]+(?:\?.*)?$/u, "")))];
}

function freePort(): Promise<number> {
  return new Promise((resolvePort, reject) => {
    const server = createNetServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      server.close(() =>
        typeof address === "object" && address ? resolvePort(address.port) : reject(new Error("No port.")),
      );
    });
  });
}

function hmac(secret: string, text: string, encoding: "hex" | "base64url") {
  return createHmac("sha256", secret).update(text).digest(encoding);
}

const controlPlaneCalls: Array<{ path: string; signed: boolean; hostIds: string[] }> = [];
const callsFor = (hostId: string) => controlPlaneCalls.filter((call) => call.hostIds.includes(hostId));
const routeWakes: Array<{ chatId: string; wake: boolean }> = [];
const botApiCalls: Array<{ method: string; body: string; chatId: number | null }> = [];
const SLEEPING_WEBHOOK_ROUTES: Record<string, string> = {
  "route-sleeping-a1": "host-sleeping-a",
  "route-sleeping-a2": "host-sleeping-a",
  "route-sleeping-b": "host-sleeping-b",
  "route-sleeping-c": "host-sleeping-c",
};
const STARTING_WEBHOOK_ROUTES: Record<string, string> = { "route-starting-d": "host-starting-d" };
let failNextWebhookWake = "route-sleeping-c";
const webhookWakes: Array<{ routeId: string; wake: boolean }> = [];
const hostWakes: Array<{ hostId: string; wake: boolean }> = [];
const slackWakes: Array<{ teamId: string; wake: boolean }> = [];
const SLEEPING_SLACK_TEAM = "T0E2ESLEEPS";
const SLEEPING_SLACK_HOST_ID = "host-slack-sleeping";
const slackRemovals: Array<{ appId: string; teamId: string; removedAt: number }> = [];
const FAILED_SLACK_REMOVAL_TEAM = "T0E2EKEEPS";
function readBody(request: IncomingMessage): Promise<string> {
  return new Promise((resolveBody, reject) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => resolveBody(Buffer.concat(chunks).toString()));
    request.on("error", reject);
  });
}
function startControlPlane(port: number): Promise<Server> {
  const server = createServer(async (request, response) => {
    const body = await readBody(request);
    const timestamp = String(request.headers["openbot-timestamp"] ?? "");
    const signature = String(request.headers["openbot-signature"] ?? "");
    const signed =
      signature === hmac(AUTH_WEBHOOK_SECRET, `${timestamp}.${body}`, "base64url") &&
      Math.abs(Date.now() / 1_000 - Number(timestamp)) < 300;
    const path = request.url ?? "";
    const payload = body ? JSON.parse(body) : {};
    const claims: Array<{ hostId: string }> = Array.isArray(payload.claims) ? payload.claims : [];
    controlPlaneCalls.push({
      path,
      signed,
      hostIds: typeof payload.hostId === "string" ? [payload.hostId] : claims.map((claim) => String(claim.hostId)),
    });
    const answer = (status: number, value?: unknown) => {
      response.writeHead(status, { "Content-Type": "application/json" });
      response.end(value === undefined ? "" : JSON.stringify(value));
    };
    if (!signed) return answer(401);
    if (path === "/v2/remote/resume/validate-batch") {
      if (!resumeBatchSupported) return answer(404);
      resumeBatches.push(claims.length);
      if (claims.some((claim) => claim.hostId === UNAVAILABLE_HOST_ID)) return answer(503);
      if (claims.some((claim) => String(claim.hostId).startsWith(BURST_HOST_PREFIX)))
        await new Promise((wake) => setTimeout(wake, BURST_CHECK_MILLISECONDS));
      return answer(200, { valid: claims.map((claim) => claim.hostId !== INACTIVE_HOST_ID) });
    }
    if (path === "/v2/remote/resume/validate") {
      if (payload.hostId === UNAVAILABLE_HOST_ID) return answer(503);
      if (String(payload.hostId).startsWith(BURST_HOST_PREFIX)) {
        burstChecks.active += 1;
        burstChecks.maximum = Math.max(burstChecks.maximum, burstChecks.active);
        await new Promise((wake) => setTimeout(wake, BURST_CHECK_MILLISECONDS));
        burstChecks.active -= 1;
        return answer(200, { valid: true });
      }
      return answer(200, { valid: payload.hostId !== INACTIVE_HOST_ID });
    }
    if (path === "/v2/remote/telegram-route/validate") return answer(200, { chats: payload.chats });
    const refusedLink = REFUSED_LINKS.find((link) => link.code === payload.code);
    if (path === "/v2/remote/telegram-route/link" && refusedLink)
      return answer(refusedLink.status, { error: { code: refusedLink.error, message: "refused" } });
    if (path === "/v2/remote/slack-route/validate")
      return answer(200, { teams: payload.teams.map((team: { id: string }) => team.id) });
    if (path === "/v2/remote/slack-route/removed") {
      slackRemovals.push({ appId: payload.appId, teamId: payload.teamId, removedAt: payload.removedAt });
      return answer(payload.teamId === FAILED_SLACK_REMOVAL_TEAM ? 500 : 204);
    }
    if (path === "/v2/remote/telegram-route/link")
      return payload.code === LINK_CODE ? answer(200, { hostId: LINK_HOST_ID, linkedAt: Date.now() }) : answer(404);
    if (path === "/v2/remote/route-wake") {
      if (payload.route?.platform === "telegram") {
        routeWakes.push({ chatId: payload.route.chatId, wake: payload.wake });
        if (payload.route.chatId === OFFLINE_LINKED_CHAT) return answer(200, { hostId: HOST_ID, state: "not_hosted" });
        if (payload.route.chatId === FAILED_LOOKUP_CHAT) return answer(500);
        if (TELEGRAM_WAKE_CHECK_CHATS.has(payload.route.chatId))
          return answer(200, { hostId: TELEGRAM_WAKE_CHECK_HOST_ID, state: payload.wake ? "starting" : "sleeping" });
      }
      if (payload.route?.platform === "slack") {
        slackWakes.push({ teamId: payload.route.teamId, wake: payload.wake });
        if (payload.route.teamId === SLEEPING_SLACK_TEAM)
          return answer(200, { hostId: SLEEPING_SLACK_HOST_ID, state: payload.wake ? "starting" : "sleeping" });
      }
      if (payload.route?.platform === "webhook") {
        webhookWakes.push({ routeId: payload.route.routeId, wake: payload.wake });
        const hostId = SLEEPING_WEBHOOK_ROUTES[payload.route.routeId];
        if (payload.wake && payload.route.routeId === failNextWebhookWake) {
          failNextWebhookWake = "";
          return answer(500);
        }
        if (hostId) return answer(200, { hostId, state: payload.wake ? "starting" : "sleeping" });
        const startingHostId = STARTING_WEBHOOK_ROUTES[payload.route.routeId];
        if (startingHostId) return answer(200, { hostId: startingHostId, state: "starting" });
      }
      return answer(200, { hostId: null, state: "not_hosted" });
    }
    if (path === "/v2/remote/host-wake") {
      hostWakes.push({ hostId: payload.hostId, wake: payload.wake });
      if (payload.hostId === WATCH_SLEEPING_HOST_ID)
        return answer(200, { hostId: WATCH_SLEEPING_HOST_ID, state: payload.wake ? "starting" : "sleeping" });
      return answer(200, { hostId: null, state: "not_hosted" });
    }
    if (path === "/v2/remote/webhook-route/validate")
      return answer(200, { routes: payload.routes.map((route: { id: string }) => route.id) });
    return answer(404);
  });
  return new Promise((resolveServer) => server.listen(port, "127.0.0.1", () => resolveServer(server)));
}

const googleCalls: Array<Record<string, string>> = [];
function startGoogle(port: number): Promise<Server> {
  const server = createServer(async (request, response) => {
    const form = Object.fromEntries(new URLSearchParams(await readBody(request)));
    googleCalls.push(form);
    const answer = (status: number, value: unknown) => {
      response.writeHead(status, { "Content-Type": "application/json" });
      response.end(JSON.stringify(value));
    };
    if (request.method !== "POST" || request.url !== "/token") return answer(404, { error: "not_found" });
    if (form.client_id !== GOOGLE_CLIENT_ID || form.client_secret !== GOOGLE_CLIENT_SECRET)
      return answer(401, { error: "invalid_client" });
    const tokens = { access_token: GOOGLE_ACCESS_TOKEN, expires_in: 3599, token_type: "Bearer", scope: "e2e" };
    if (form.grant_type === "authorization_code" && form.code === GOOGLE_CODE && form.code_verifier === GOOGLE_VERIFIER)
      return answer(200, { ...tokens, refresh_token: GOOGLE_REFRESH_TOKEN });
    if (form.grant_type === "refresh_token" && form.refresh_token === GOOGLE_REFRESH_TOKEN) return answer(200, tokens);
    return answer(400, { error: "invalid_grant", error_description: "Bad Request" });
  });
  return new Promise((resolveServer) => server.listen(port, "127.0.0.1", () => resolveServer(server)));
}

type MessageFields = { text: string; entities?: Array<{ type: string; offset: number; length: number }> };

function startBotApi(port: number): Promise<Server> {
  const server = createServer(async (request, response) => {
    const body = await readBody(request);
    const method = (request.url ?? "").match(/^\/bot([^/]+)\/([A-Za-z]+)$/u);
    response.writeHead(200, { "Content-Type": "application/json" });
    if (method?.[1] !== BOT_TOKEN)
      return response.end(JSON.stringify({ ok: false, error_code: 401, description: "Unauthorized" }));
    const chatId = body.match(/"chat_id":(-?[0-9]+)/u)?.[1];
    botApiCalls.push({ method: method[2] ?? "", body, chatId: chatId === undefined ? null : Number(chatId) });
    response.end(JSON.stringify({ ok: true, result: { message_id: botApiCalls.length } }));
  });
  return new Promise((resolveServer) => server.listen(port, "127.0.0.1", () => resolveServer(server)));
}

const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
const { privateKey: foreignKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
const publicJwk = { ...(await exportJWK(publicKey)), kid: "e2e-1", alg: "ES256", use: "sig" };

async function sign(claims: JWTPayload, audience: string, key = privateKey, issuedAt?: number) {
  const now = Math.floor(Date.now() / 1_000);
  return new SignJWT(claims)
    .setProtectedHeader({ alg: "ES256", kid: "e2e-1" })
    .setAudience(audience)
    .setIssuedAt(issuedAt ?? now - 5)
    .setExpirationTime(now + 300)
    .sign(key);
}

function remoteTicket(
  overrides: Partial<
    Pick<
      RemoteTicketClaims,
      | "hostId"
      | "userId"
      | "membershipId"
      | "role"
      | "sessionId"
      | "sessionExpiresAt"
      | "clientPublicKey"
      | "protocolMinimum"
      | "protocolMaximum"
      | "signal"
    >
  > = {},
  key = privateKey,
  issuedAt?: number,
) {
  const now = Math.floor(Date.now() / 1_000);
  return sign(
    {
      jti: randomUUID(),
      sessionId: `session-${randomUUID()}`,
      hostId: HOST_ID,
      userId: "owner-e2e",
      membershipId: `${HOST_ID}:host`,
      role: "host",
      authEpoch: 1,
      protocolMinimum: REMOTE_TICKET_PROTOCOL_VERSION,
      protocolMaximum: REMOTE_TICKET_PROTOCOL_VERSION,
      sessionExpiresAt: now + 86_400,
      ...overrides,
    },
    REMOTE_TICKET_AUDIENCE,
    key,
    issuedAt,
  );
}

interface WatchKeys {
  privateKey: CryptoKey;
  publicKey: string;
}

async function watchKeys(): Promise<WatchKeys> {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, false, ["sign", "verify"]);
  const raw = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
  return { privateKey: pair.privateKey, publicKey: Buffer.from(raw).toString("base64url") };
}

function watchTicket(
  hostId: string,
  keys: WatchKeys,
  overrides: Partial<Pick<WatchTicketClaims, "authEpoch" | "watchSessionId" | "membershipId">> = {},
  audience: string = WATCH_TICKET_AUDIENCE,
  issuedAt?: number,
) {
  return sign(
    {
      jti: randomUUID(),
      watchSessionId: `watch-${randomUUID()}`,
      hostId,
      userId: "member-e2e",
      membershipId: `${hostId}:member`,
      role: "member",
      authEpoch: 1,
      clientPublicKey: keys.publicKey,
      ...overrides,
    },
    audience,
    privateKey,
    issuedAt,
  );
}

async function watchProof(keys: WatchKeys, hostId: string, ticket: string, sealed: string, ts: number) {
  const message = watchProofMessage(hostId, String(decodeJwt(ticket).jti), await watchSealedDigest(sealed), ts);
  const signature = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    keys.privateKey,
    new TextEncoder().encode(message),
  );
  return Buffer.from(signature).toString("base64url");
}

async function watchBody(
  hostWatchKey: string,
  hostId: string,
  ticket: string,
  keys: WatchKeys,
  command: WatchCommand,
  ts = Date.now(),
) {
  const id = randomUUID().replaceAll("-", "");
  const responseKey = randomBytes(32).toString("base64url");
  const jti = String(decodeJwt(ticket).jti);
  const sealed = await sealWatchRequest(hostWatchKey, hostId, jti, { id, ts, responseKey, command });
  const proof = await watchProof(keys, hostId, ticket, sealed, ts);
  return { id, responseKey, sealed, proof, body: JSON.stringify({ v: 1, ts, sealed, proof }) };
}

interface Peer {
  frames: string[];
  socket: WebSocket;
  closed: Promise<number>;
  next(predicate: (frame: string) => boolean, label: string): Promise<string>;
}

const allFrames: string[] = [];
function connect(signalUrl: string): Promise<Peer> {
  return new Promise((resolvePeer, reject) => {
    const socket = new WebSocket(signalUrl);
    const frames: string[] = [];
    const waiters: Array<{ predicate: (frame: string) => boolean; resolve: (frame: string) => void }> = [];
    const closed = new Promise<number>((resolveClose) => socket.addEventListener("close", (e) => resolveClose(e.code)));
    socket.addEventListener("message", (event) => {
      const frame = event.data instanceof ArrayBuffer ? Buffer.from(event.data).toString() : String(event.data);
      frames.push(frame);
      allFrames.push(frame);
      for (const waiter of waiters.splice(0)) {
        if (waiter.predicate(frame)) waiter.resolve(frame);
        else waiters.push(waiter);
      }
    });
    socket.addEventListener("error", () => reject(new Error("The WebSocket failed.")));
    socket.addEventListener("open", () =>
      resolvePeer({
        frames,
        socket,
        closed,
        next: (predicate, label) => {
          const seen = frames.find(predicate);
          if (seen) return Promise.resolve(seen);
          return new Promise((resolveFrame, rejectFrame) => {
            const timer = setTimeout(() => rejectFrame(new Error(`No frame: ${label}.`)), WAIT_MS);
            waiters.push({
              predicate,
              resolve: (frame) => {
                clearTimeout(timer);
                resolveFrame(frame);
              },
            });
          });
        },
      }),
    );
  });
}

function withDeadline<T>(promise: Promise<T>, label: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error(`Timed out: ${label}.`)), WAIT_MS)),
  ]);
}

async function waitForReady(url: string, child: ChildProcess) {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`Signal exited with code ${child.exitCode}.`);
    const ready = await fetch(url).then(
      (response) => response.ok,
      () => false,
    );
    if (ready) return;
    await new Promise((wake) => setTimeout(wake, 200));
  }
  throw new Error("Signal did not become ready.");
}

const [signalPort, healthPort, controlPlanePort, botApiPort, googlePort] = await Promise.all([
  freePort(),
  freePort(),
  freePort(),
  freePort(),
  freePort(),
]);
const controlPlane = await startControlPlane(controlPlanePort);
const google = await startGoogle(googlePort);
const botApi = await startBotApi(botApiPort);
const turnServer = await startTurnServer();
const serviceOutput: string[] = [];
const ISSUED_BEFORE_START = Math.floor(Date.now() / 1_000) - 5;
const child = spawn("bun", [resolve(ROOT, "remote/api/src/index.ts")], {
  cwd: resolve(ROOT, "remote/api"),
  env: {
    PATH: process.env.PATH ?? "",
    HOME: process.env.HOME ?? "",
    REMOTE_SIGNAL_HOST: "127.0.0.1",
    REMOTE_SIGNAL_PORT: String(signalPort),
    REMOTE_HEALTH_PORT: String(healthPort),
    REMOTE_TLS_DISABLED: "true",
    REMOTE_TICKET_PUBLIC_KEYS: JSON.stringify({ keys: [publicJwk] }),
    REMOTE_CONTROL_PLANE_URL: `http://127.0.0.1:${controlPlanePort}`,
    REMOTE_SESSION_SECRET: randomBytes(32).toString("base64url"),
    REMOTE_AUTH_WEBHOOK_SECRET: AUTH_WEBHOOK_SECRET,
    TURN_SHARED_SECRET: randomBytes(32).toString("base64url"),
    TURN_HOST: LIVE_RELAYS[0],
    TURN_EXTRA_HOSTS: [...LIVE_RELAYS.slice(1), DOWN_RELAY].join(","),
    TURN_PORT: String(turnServer.address().port),
    REMOTE_METRICS_TOKEN: METRICS_TOKEN,
    SIGNAL_ID,
    SLACK_SIGNING_SECRET: `${SLACK_APP_ID}:${SLACK_SECRET}`,
    GITHUB_WEBHOOK_SECRET,
    TELEGRAM_BOT_TOKENS: BOT_TOKEN,
    TELEGRAM_WEBHOOK_SECRET,
    GOOGLE_OAUTH_CLIENTS: `${GOOGLE_CLIENT_ID}:${GOOGLE_CLIENT_SECRET}`,
    GOOGLE_OAUTH_TOKEN_URL: `http://127.0.0.1:${googlePort}/token`,
    TELEGRAM_TEST_API_ORIGIN: `http://127.0.0.1:${botApiPort}`,
    REMOTE_MAX_CONNECTIONS_PER_IP: String(BURST_PEERS * 3),
    REMOTE_MAX_MESSAGES_PER_MINUTE: String(BURST_PEERS * 20),
  },
  stdio: ["ignore", "pipe", "pipe"],
});
child.stdout?.on("data", (chunk: Buffer) => serviceOutput.push(chunk.toString()));
child.stderr?.on("data", (chunk: Buffer) => serviceOutput.push(chunk.toString()));

let entryChild: ChildProcess | null = null;
let entryDnsServer: Socket | null = null;

const base = `http://127.0.0.1:${signalPort}`;
const signalUrl = `ws://127.0.0.1:${signalPort}/v1/signal`;
const telegramSecret = hmac(TELEGRAM_WEBHOOK_SECRET, `telegram-webhook:${BOT_ID}`, "base64url");
const postUpdate = (body: string, secret = telegramSecret, botId = BOT_ID) =>
  fetch(`${base}${TELEGRAM_UPDATES_PATH}/${botId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Telegram-Bot-Api-Secret-Token": secret },
    body,
  });
const update = (chatId: string, text: string) =>
  JSON.stringify({ update_id: 1, message: { chat: { id: Number(chatId) }, text } });
const postAuthEvent = (body: string, timestamp: string, signature: string) =>
  fetch(`${base}/internal/auth-events`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "OpenBot-Timestamp": timestamp, "OpenBot-Signature": signature },
    body,
  });
const postSlack = (body: string, timestamp: string, signature: string) =>
  fetch(`${base}${SLACK_EVENTS_PATH}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Slack-Request-Timestamp": timestamp,
      "X-Slack-Signature": signature,
    },
    body,
  });
const slackSignature = (body: string, timestamp: string, secret = SLACK_SECRET) =>
  `v0=${hmac(secret, `v0:${timestamp}:${body}`, "hex")}`;
const nowSeconds = () => String(Math.floor(Date.now() / 1_000));
const postGitHub = (
  body: string,
  deliveryId: string,
  signature = `sha256=${hmac(GITHUB_WEBHOOK_SECRET, body, "hex")}`,
) =>
  fetch(`${base}${GITHUB_EVENTS_PATH}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      [GITHUB_EVENT_HEADER]: "issues",
      [GITHUB_DELIVERY_HEADER]: deliveryId,
      [GITHUB_SIGNATURE_HEADER]: signature,
    },
    body,
  });
const githubEvent = (installation: number, repository: number) =>
  JSON.stringify({ action: "opened", installation: { id: installation }, repository: { id: repository } });

async function githubIngress(hostId: string, routeHostId = hostId): Promise<Peer> {
  const peer = await connect(signalUrl);
  peer.socket.send(
    JSON.stringify({
      type: "hello",
      version: 1,
      peer: "ingress",
      token: await remoteTicket({ hostId, membershipId: `${hostId}:host` }),
      githubRoute: await sign(
        { hid: routeHostId, repositories: [{ id: GITHUB_REPOSITORY, installationId: GITHUB_INSTALLATION }] },
        GITHUB_ROUTE_AUDIENCE,
      ),
    }),
  );
  return peer;
}

function answerGitHub(peer: Peer, status: number) {
  peer.socket.addEventListener("message", (event) => {
    const frame = JSON.parse(String(event.data));
    if (frame.type === "github-delivery")
      peer.socket.send(
        JSON.stringify({ type: "github-delivery-result", version: 1, requestId: frame.requestId, status }),
      );
  });
}

async function hello(url: string, token: string): Promise<Peer> {
  const peer = await connect(url);
  peer.socket.send(JSON.stringify({ type: "hello", version: 1, peer: "host", token }));
  return peer;
}

async function helloReady(url: string, token: string): Promise<{ peer: Peer; ready: { resumeToken?: string } }> {
  const peer = await hello(url, token);
  const ready = JSON.parse(await peer.next((frame) => frame.includes('"type":"ready"'), "ready after hello"));
  return { peer, ready };
}

async function metricShows(port: number, sample: string): Promise<string> {
  const deadline = Date.now() + WAIT_MS;
  let lines: string[] = [];
  while (Date.now() < deadline) {
    const page = await fetch(`http://127.0.0.1:${port}/metrics`, {
      headers: { Authorization: `Bearer ${METRICS_TOKEN}` },
    }).then((response) => response.text());
    lines = page.split("\n").filter((line) => line.startsWith("openbot_remote_signal_entry"));
    if (lines.includes(sample)) return sample;
    await new Promise((wake) => setTimeout(wake, 200));
  }
  throw new Error(`metric: ${lines.join(", ") || "absent"}`);
}

async function signalMetric(port: number, name: string): Promise<number> {
  const page = await fetch(`http://127.0.0.1:${port}/metrics`, {
    headers: { Authorization: `Bearer ${METRICS_TOKEN}` },
  }).then((response) => response.text());
  const value = page
    .split("\n")
    .find((line) => line.startsWith(`${name} `))
    ?.split(" ")[1];
  if (value === undefined) throw new Error(`metric: ${name} absent`);
  return Number(value);
}

function signalSockets(port: number) {
  return signalMetric(port, "openbot_remote_signal_sockets");
}

async function closeOnSignal(port: number, peer: Peer, label: string): Promise<void> {
  const before = await signalSockets(port);
  peer.socket.close();
  await withDeadline(peer.closed, label);
  const deadline = Date.now() + WAIT_MS;
  let now = await signalSockets(port);
  while (now >= before) {
    if (Date.now() > deadline) throw new Error(`Timed out: Signal still counts ${now} sockets after ${label}.`);
    await new Promise((wake) => setTimeout(wake, 50));
    now = await signalSockets(port);
  }
}

async function authFailureReasons(port: number): Promise<Map<string, number>> {
  const page = await fetch(`http://127.0.0.1:${port}/metrics`, {
    headers: { Authorization: `Bearer ${METRICS_TOKEN}` },
  }).then((response) => response.text());
  const reasons = new Map<string, number>();
  for (const match of page.matchAll(/^openbot_remote_auth_failure_reasons_total\{reason="([a-z]+)"\} (\d+)$/gm)) {
    const [, reason, value] = match;
    if (reason && value) reasons.set(reason, Number(value));
  }
  return reasons;
}

async function helloFails(name: string, ticket: string) {
  await check(name, async () => {
    const peer = await connect(signalUrl);
    peer.socket.send(JSON.stringify({ type: "hello", version: 1, peer: "host", token: ticket }));
    const code = await withDeadline(peer.closed, "close after a refused hello");
    expect(!peer.frames.some((frame) => frame.includes('"type":"ready"')), "Signal sent ready for a refused ticket.");
    return `closed with ${code}; frames: ${peer.frames.join(" ").slice(0, 200)}`;
  });
}

const teamRelayUrl = new URL(SIGNAL_TEAM_RELAY_PATH, signalUrl).href;
const teamRelaySecrets: string[] = [];

async function teamRelayPeer(hostId: string, peer: "host" | "client", optIn: boolean, sessionId = randomUUID()) {
  const control = await connect(signalUrl);
  const token = await remoteTicket({
    hostId,
    sessionId,
    membershipId: `${hostId}:${peer}`,
    role: peer === "host" ? "host" : "member",
  });
  control.socket.send(
    JSON.stringify({ type: "hello", version: 1, peer, token, multiplex: true, ...(optIn ? { teamRelay: true } : {}) }),
  );
  const ready = decodeSignalServerMessage(
    JSON.parse(await control.next((frame) => frame.includes('"type":"ready"'), "Team peer ready")),
  );
  expect(ready?.type === "ready", "Signal did not accept the Team peer.");
  return { ...control, ready, sessionId };
}

async function teamRelayGrant(peer: Peer, connectionId: string) {
  const frame = await peer.next(
    (value) => value.includes('"type":"team-relay-grant"') && value.includes(connectionId),
    "Team relay grant",
  );
  const message = decodeSignalServerMessage(JSON.parse(frame));
  expect(message?.type === "team-relay-grant" && message.connectionId === connectionId, "Incorrect relay grant.");
  teamRelaySecrets.push(message.grant);
  return message.grant;
}

async function expectRelayUnavailable(client: Peer, connectionId: string) {
  client.socket.send(JSON.stringify({ type: "team-relay-request", version: 1, connectionId }));
  const reply = decodeSignalServerMessage(
    JSON.parse(
      await client.next(
        (frame) => frame.includes('"type":"team-relay-') || frame.includes('"type":"error"'),
        "relay refusal",
      ),
    ),
  );
  expect(
    reply?.type === "team-relay-unavailable" && reply.connectionId === connectionId,
    `Expected relay refusal, received ${reply?.type === "error" ? reply.code : reply?.type}.`,
  );
}

async function joinTeamRelay(grant: string) {
  const relay = await connect(teamRelayUrl);
  relay.socket.binaryType = "arraybuffer";
  relay.socket.send(grant);
  return relay;
}

async function requestTeamRelay() {
  const hostId = `relay-${randomUUID()}`;
  const host = await teamRelayPeer(hostId, "host", true);
  const client = await teamRelayPeer(hostId, "client", true);
  const connectionId = client.ready.connectionId;
  expect(
    Boolean(client.ready.capabilities?.includes(SIGNAL_TEAM_RELAY_CAPABILITY)) && connectionId !== null,
    "No relay capability.",
  );
  const request = JSON.stringify({ type: "team-relay-request", version: 1, connectionId });
  client.socket.send(request);
  const hostGrant = await teamRelayGrant(host, connectionId);
  const clientGrant = await teamRelayGrant(client, connectionId);
  expect(hostGrant !== clientGrant, "The peers received the same grant.");
  const hostData = await joinTeamRelay(hostGrant);
  return { hostId, host, client, hostData, clientGrant, request, connectionId };
}

async function teamRelayPair() {
  const pair = await requestTeamRelay();
  const hostData = pair.hostData;
  const clientData = await joinTeamRelay(pair.clientGrant);
  await Promise.all(
    [hostData, clientData].map((peer) => peer.next((frame) => frame === SIGNAL_TEAM_RELAY_READY, "Team relay ready")),
  );
  return { ...pair, clientData };
}

async function transferTeamFrame(sender: Peer, receiver: Peer) {
  const payload = randomBytes(SIGNAL_TEAM_RELAY_FRAME_LIMIT);
  const received = new Promise<boolean>((resolveMatch) => {
    receiver.socket.addEventListener(
      "message",
      (event) => {
        resolveMatch(event.data instanceof ArrayBuffer && payload.equals(Buffer.from(event.data)));
      },
      { once: true },
    );
  });
  sender.socket.send(payload);
  expect(await withDeadline(received, "binary Team frame"), "The binary frame changed in transit.");
}

async function checkEncryptedTeamConnection(changeBinding: boolean) {
  const hostId = randomUUID();
  const sessionId = randomUUID();
  const host = await teamRelayPeer(hostId, "host", true);
  const identity = generateKeyPairSync("ed25519");
  const hostPublicKey = identity.publicKey.export({ format: "pem", type: "spki" }).toString();
  const hostNonce = randomBytes(32).toString("base64url");
  const payload = randomBytes(1024 * 1024);
  const received = Promise.withResolvers<boolean>();
  const disconnected = Promise.withResolvers<void>();
  let route: string | undefined;
  let authenticated = false;
  let ticket = "";
  let clientKey = "";
  const phone = createRemoteTeamPeer(
    {
      current: {
        async getBootstrap(_, clientPublicKey) {
          clientKey = clientPublicKey;
          ticket = await remoteTicket({
            hostId,
            sessionId,
            clientPublicKey,
            role: "member",
            membershipId: `${hostId}-phone`,
          });
          return { signalUrl, sessionId, ticket };
        },
        async endSession() {},
        async onConnectionUpdate(update) {
          if (authenticated && update.state !== "online") disconnected.resolve();
        },
        async onDiagnostic({ step, detail }) {
          if (step === "route") route = detail;
          if (step === "authenticated") authenticated = true;
        },
        async onTeamEvent() {},
        onHostStreamData(data) {
          received.resolve(data instanceof ArrayBuffer && payload.equals(Buffer.from(data)));
        },
      },
    },
    { clientKind: "phone" },
  );
  let relay: TeamRelay | undefined;
  try {
    const connecting = phone.execute({ type: "connect", id: randomUUID(), hostId, hostPublicKey });
    const ready = decodeSignalServerMessage(
      JSON.parse(await host.next((frame) => frame.includes('"peer-ready"'), "phone peer")),
    );
    expect(ready?.type === "peer-ready" && ready.sessionId === sessionId, "The phone reached a different session.");
    expect(ready.teamRelay === true, "The host was not told that the client supports the relay.");
    const grant = await teamRelayGrant(host, ready.connectionId);
    let binding: { localFingerprint: string; remoteFingerprint: string } | undefined;
    let signed = false;
    relay = new TeamRelay({
      role: "host",
      signalUrl,
      connectionId: ready.connectionId,
      grant,
      accept: () => true,
      connected(value) {
        binding = value;
      },
      lost() {},
      data(channel, data) {
        if (channel !== "rpc") return;
        expect(binding !== undefined && typeof data === "string", "Missing relay binding.");
        const frame = decodeTeamProtocolV2AuthFrame(data);
        if (frame.type === "auth-init") {
          expect(frame.ticket === ticket && frame.clientPublicKey === clientKey, "Wrong client ticket or key.");
          const transcript = {
            hostId,
            sessionId,
            ticket,
            clientPublicKey: clientKey,
            clientNonce: frame.clientNonce,
            hostFingerprint: binding.localFingerprint,
            clientFingerprint: binding.remoteFingerprint,
          };
          expect(
            verify(
              null,
              Buffer.from(teamProtocolV2AuthenticationTranscript(transcript)),
              clientKey,
              Buffer.from(frame.signature, "base64url"),
            ),
            "Client signature failed.",
          );
          const reply = teamProtocolV2AuthenticationTranscript({
            ...transcript,
            hostNonce,
            hostFingerprint: changeBinding ? binding.remoteFingerprint : binding.localFingerprint,
          });
          const signature = signBytes(null, Buffer.from(reply), identity.privateKey).toString("base64url");
          signed = true;
          void relay
            ?.send(
              "rpc",
              encodeTeamProtocolV2Frame({
                type: "auth-ready",
                version: 2,
                clientNonce: frame.clientNonce,
                hostNonce,
                signature,
              }),
            )
            .catch(() => received.resolve(false));
        } else if (frame.type === "auth-complete") {
          expect(signed && frame.hostNonce === hostNonce, "Unexpected authentication completion.");
          void relay
            ?.send(
              "rpc",
              encodeTeamProtocolV2Frame({
                type: "auth-confirmed",
                version: 2,
                clientNonce: frame.clientNonce,
                hostNonce,
              }),
            )
            .catch(() => received.resolve(false));
        }
      },
    });
    const result = await withDeadline(connecting, "phone handshake");
    expect(signed && route === "websocket", "Phone did not use the encrypted route.");
    if (changeBinding) {
      expect(!result.ok && !authenticated, "Phone accepted a different channel binding.");
      return;
    }
    expect(result.ok && authenticated, "Phone authentication failed.");
    await withDeadline(relay.send("desktop", Uint8Array.from(payload).buffer), "encrypted stream send");
    expect(await withDeadline(received.promise, "encrypted stream receive"), "Stream data changed.");
    relay.close();
    await withDeadline(disconnected.promise, "phone detects relay loss");
    authenticated = false;
    const retry = phone.execute({ type: "connect", id: randomUUID(), hostId, hostPublicKey });
    const retryReady = decodeSignalServerMessage(
      JSON.parse(
        await host.next(
          (frame) => frame.includes('"peer-ready"') && !frame.includes(ready.connectionId),
          "phone retry",
        ),
      ),
    );
    expect(retryReady?.type === "peer-ready" && retryReady.teamRelay === true, "The retry did not get a new relay.");
    const retryHost = await joinTeamRelay(await teamRelayGrant(host, retryReady.connectionId));
    await retryHost.next((frame) => frame === SIGNAL_TEAM_RELAY_READY, "phone retry ready");
    retryHost.socket.send(new Uint8Array(32));
    const refused = await withDeadline(retry, "phone rejects an invalid relay key before the connection deadline");
    expect(!refused.ok && !authenticated, "The phone accepted an invalid relay key.");
    await withDeadline(retryHost.closed, "invalid relay key closes the socket");
  } finally {
    relay?.close();
    await phone.dispose();
    host.socket.close();
  }
}

try {
  await waitForReady(`${base}/health/ready`, child);
  const signalReadyAt = Date.now();
  logger.info(`Signal is ready on port ${signalPort}.`);

  await check("A phone without WebRTC verifies both relay keys and receives a large binary stream", async () => {
    await checkEncryptedTeamConnection(false);
    await checkEncryptedTeamConnection(true);
    return "The phone received 1 MiB, detected relay loss, retried and refused an invalid key and a changed binding.";
  });

  await check("An encrypted Team record cannot be sent back to its sender", async () => {
    const { host, client, hostData, clientGrant, connectionId } = await requestTeamRelay();
    const connected = Promise.withResolvers<void>();
    const lost = Promise.withResolvers<void>();
    const captured = Promise.withResolvers<ArrayBuffer>();
    let delivered = false;
    hostData.socket.addEventListener("message", ({ data }) => {
      if (!(data instanceof ArrayBuffer)) return;
      if (data.byteLength === 32) hostData.socket.send(Uint8Array.of(9, ...new Uint8Array(31)));
      else captured.resolve(data);
    });
    const relay = new TeamRelay({
      role: "client",
      signalUrl,
      connectionId,
      grant: clientGrant,
      accept: () => true,
      connected: () => connected.resolve(),
      lost: () => lost.resolve(),
      data: () => {
        delivered = true;
      },
    });
    try {
      await withDeadline(connected.promise, "relay key exchange");
      const marker = randomUUID();
      await relay.send("rpc", marker);
      const record = await withDeadline(captured.promise, "sealed record");
      expect(!Buffer.from(record).includes(marker), "Relay payload was visible.");
      hostData.socket.send(record);
      await withDeadline(lost.promise, "reflected record refused");
      expect(!delivered, "The client accepted its own record.");
      return "The payload was encrypted and reflection closed the channel.";
    } finally {
      relay.close();
      hostData.socket.close();
      host.socket.close();
      client.socket.close();
    }
  });

  await check("Both peers must support the Team relay", async () => {
    for (const hostSupports of [false, true]) {
      const hostId = `legacy-${randomUUID()}`;
      const host = await teamRelayPeer(hostId, "host", hostSupports);
      const client = await teamRelayPeer(hostId, "client", !hostSupports);
      const connectionId = client.ready.connectionId;
      expect(
        !client.ready.capabilities?.includes(SIGNAL_TEAM_RELAY_CAPABILITY),
        "A legacy pair received the relay capability.",
      );
      expect(connectionId !== null, "Missing connection for the legacy pair.");
      await expectRelayUnavailable(client, connectionId);
      client.socket.send(JSON.stringify({ type: "ice-restart", version: 1, connectionId, channel: "team" }));
      await host.next((frame) => frame.includes('"ice-restart"'), "legacy ICE restart");
      expect(
        !host.frames.some((frame) => frame.includes("team-relay") || frame.includes("teamRelay")),
        "A legacy pair received a relay frame.",
      );
      client.socket.close();
      host.socket.close();
    }
    return "Both combinations kept the WebRTC path.";
  });

  for (const timing of ["before", "after"] as const) {
    await check(`A late relay request ${timing} host resume keeps WebRTC available`, async () => {
      const hostId = `resume-${randomUUID()}`;
      const host = await teamRelayPeer(hostId, "host", true);
      const client = await teamRelayPeer(hostId, "client", true);
      const connectionId = client.ready.connectionId;
      expect(
        connectionId !== null && client.ready.capabilities?.includes(SIGNAL_TEAM_RELAY_CAPABILITY) === true,
        "No relay offer.",
      );
      await closeOnSignal(healthPort, host, "host leaves before the relay request");
      let replacement: Peer | undefined;
      try {
        if (timing === "before") await expectRelayUnavailable(client, connectionId);
        replacement = (await helloReady(signalUrl, host.ready.resumeToken)).peer;
        const ready = decodeSignalServerMessage(
          JSON.parse(
            await client.next(
              (frame) => frame.includes('"type":"ready"') && !frame.includes(connectionId),
              "resumed connection",
            ),
          ),
        );
        expect(ready?.type === "ready" && ready.connectionId !== null, "No new connection after host resume.");
        const resumedId = ready.connectionId;
        if (timing === "after") await expectRelayUnavailable(client, connectionId);
        client.socket.send(
          JSON.stringify({ type: "ice-restart", version: 1, connectionId: resumedId, channel: "team" }),
        );
        await replacement.next(
          (frame) => frame.includes('"ice-restart"') && frame.includes(resumedId),
          "resumed ICE restart",
        );
        expect(
          !replacement.frames.some((frame) => frame.includes("team-relay-grant")),
          "The new host got a stale grant.",
        );
        return "The client kept its socket. Only the new connection carried the ICE restart.";
      } finally {
        client.socket.close();
        replacement?.socket.close();
      }
    });
  }

  await check("Only the paired client can request a Team relay and each grant works once", async () => {
    const { hostId, host, client, hostData, clientData, clientGrant, request } = await teamRelayPair();
    const other = await teamRelayPeer(hostId, "client", true);
    other.socket.send(request);
    await other.next((frame) => frame.includes('"permission_denied"'), "foreign connection refused");
    host.socket.send(request);
    await host.next((frame) => frame.includes('"permission_denied"'), "host request refused");
    const replay = await joinTeamRelay(clientGrant);
    expect((await withDeadline(replay.closed, "grant replay")) === 1008, "Signal accepted a used grant.");
    const bytes = () => signalMetric(healthPort, "openbot_remote_team_relay_bytes_total");
    const pairs = () => signalMetric(healthPort, "openbot_remote_team_relay_pairs");
    expect((await pairs()) === 1, "Missing relay pair.");
    const before = await bytes();
    await transferTeamFrame(hostData, clientData);
    await transferTeamFrame(clientData, hostData);
    expect((await bytes()) - before === 2 * SIGNAL_TEAM_RELAY_FRAME_LIMIT, "Wrong relay byte count.");
    expect(!other.frames.some((frame) => frame.includes("team-relay-grant")), "A different session received a grant.");
    client.socket.close();
    await withDeadline(
      Promise.all([clientData.closed, hostData.closed]),
      "client disconnect closes both relay sockets",
    );
    expect((await pairs()) === 0, "Closed pair still reserved.");
    other.socket.close();
    host.socket.close();
    return "Both directions passed 32 KiB. Signal refused a different session and a replay.";
  });

  await check("Signal drops invalid Team relay frames and keeps the control connection", async () => {
    for (const [invalid, code] of [
      [new Uint8Array(SIGNAL_TEAM_RELAY_FRAME_LIMIT + 1), 1009],
      ["text", 1008],
    ] as const) {
      const { host, client, clientData, hostData, connectionId } = await teamRelayPair();
      clientData.socket.send(invalid);
      const closed = await withDeadline(Promise.all([hostData.closed, clientData.closed]), "invalid relay frame");
      expect(
        closed.every((status) => status === code),
        "Signal did not close both data sockets.",
      );
      expect(hostData.frames.length === 1, "The invalid frame reached the host.");
      client.socket.send(JSON.stringify({ type: "ice-restart", version: 1, connectionId, channel: "team" }));
      await host.next((frame) => frame.includes('"ice-restart"'), "control path after invalid relay data");
      client.socket.close();
      host.socket.close();
    }
    return "Signal refused text and oversized frames. ICE remained available.";
  });

  await check("A new client socket or a revoked session closes the Team relay", async () => {
    for (const replace of [true, false]) {
      const { hostId, host, client, clientData, hostData } = await teamRelayPair();
      if (replace) {
        const replacement = await teamRelayPeer(hostId, "client", true, client.sessionId);
        replacement.socket.close();
      } else {
        const event = JSON.stringify({ type: "remote-session-ended", hostId, sessionId: client.sessionId });
        const timestamp = nowSeconds();
        const result = await postAuthEvent(
          event,
          timestamp,
          hmac(AUTH_WEBHOOK_SECRET, `${timestamp}.${event}`, "base64url"),
        );
        expect(result.status === 204, "Signal rejected the signed session end.");
      }
      await withDeadline(Promise.all([clientData.closed, hostData.closed]), "Team relay teardown");
      client.socket.close();
      host.socket.close();
    }
    return "Replacement and revocation each closed both sockets.";
  });

  const ingress = await connect(signalUrl);
  ingress.socket.send(
    JSON.stringify({
      type: "hello",
      version: 1,
      peer: "ingress",
      token: await remoteTicket(),
      telegramRoute: await sign(
        {
          hid: HOST_ID,
          chats: [
            { id: ROUTED_CHAT, botId: BOT_ID, linkedAt: 1_000 },
            { id: SECOND_CHAT, botId: BOT_ID, linkedAt: 1_000 },
          ],
        },
        TELEGRAM_ROUTE_AUDIENCE,
      ),
      webhookRoute: await sign(
        { hid: HOST_ID, routes: [{ id: WEBHOOK_ROUTE, linkedAt: 1_000 }] },
        WEBHOOK_ROUTE_AUDIENCE,
      ),
    }),
  );
  const ready = await ingress.next((frame) => frame.includes('"type":"ready"'), "ingress ready");

  await check("A valid host ticket with a Telegram route is admitted", async () => {
    expect(JSON.parse(ready).capabilities?.includes("telegram") === true, `ready: ${ready.slice(0, 200)}`);
    return "ready names the telegram capability";
  });

  await check("A Telegram update with a wrong or empty secret header gets 401 and reaches no host", async () => {
    const before = ingress.frames.length;
    const wrong = await postUpdate(update(ROUTED_CHAT, "wrong secret"), "x".repeat(43));
    const empty = await postUpdate(update(ROUTED_CHAT, "empty secret"), "");
    const otherBot = await postUpdate(update(ROUTED_CHAT, "other bot"), telegramSecret, "999");
    expect(wrong.status === 401, `wrong secret: ${wrong.status}`);
    expect(empty.status === 401, `empty secret: ${empty.status}`);
    expect(otherBot.status === 404, `unknown bot: ${otherBot.status}`);
    const accepted = await postUpdate(update(ROUTED_CHAT, "right secret"));
    expect(accepted.status === 200, `right secret: ${accepted.status}`);
    const delivery = await ingress.next(
      (frame) => frame.includes('"type":"telegram-delivery"'),
      "Telegram delivery with the right secret",
    );
    const delivered = ingress.frames.slice(before).filter((frame) => frame.includes('"type":"telegram-delivery"'));
    expect(delivered.length === 1, `deliveries: ${delivered.length}`);
    const body = Buffer.from(JSON.parse(delivery).bodyBase64, "base64").toString();
    expect(body.includes("right secret"), "The delivered body is not the signed update.");
    return "wrong 401, empty 401, unknown bot 404, right secret 200 and one delivery";
  });

  await check("A host cannot call the Bot API in a chat that is not routed to its socket", async () => {
    ingress.socket.send(
      JSON.stringify({
        type: "telegram-call",
        version: 1,
        requestId: "call-unrouted",
        botId: BOT_ID,
        method: "sendMessage",
        params: { chat_id: -999, text: "hi" },
      }),
    );
    const answer = JSON.parse(await ingress.next((frame) => frame.includes('"call-unrouted"'), "telegram-call-result"));
    expect(answer.ok === false && answer.errorCode === 403, `answer: ${JSON.stringify(answer)}`);
    return `ok=false errorCode=${answer.errorCode} description=${answer.description}`;
  });

  await check("A Telegram link that lands while its host connects again reaches the next socket", async () => {
    const queueKey = await createIngressQueueKeyPair();
    const staleRoute = await sign({ hid: LINK_HOST_ID, chats: [] }, TELEGRAM_ROUTE_AUDIENCE);
    const hello = async () =>
      JSON.stringify({
        type: "hello",
        version: 1,
        peer: "ingress",
        token: await remoteTicket({ hostId: LINK_HOST_ID, membershipId: `${LINK_HOST_ID}:host` }),
        telegramRoute: staleRoute,
        queueKey: queueKey.publicKey,
      });
    const first = await connect(signalUrl);
    first.socket.send(await hello());
    await first.next((frame) => frame.includes('"type":"ready"'), "first socket of the link host ready");
    first.socket.close();
    await withDeadline(first.closed, "first socket of the link host closed");
    const linked = await postUpdate(update(LINK_CHAT, `/start ${LINK_CODE}`));
    expect(linked.status === 200, `link update: ${linked.status}`);
    const second = await connect(signalUrl);
    second.socket.send(await hello());
    const kept = JSON.parse(
      await second.next((frame) => frame.includes('"type":"queued-delivery"'), "kept link on the next socket"),
    );
    const opened = await openQueuedDelivery(
      await importIngressQueuePrivateKey(queueKey.privateKey),
      LINK_HOST_ID,
      kept.sealed,
    );
    expect(
      opened.type === "telegram-delivery" && opened.chatId === LINK_CHAT && opened.linked === true,
      `kept frame: ${opened.type}`,
    );
    second.socket.send(JSON.stringify({ type: "queued-delivery-ack", version: 1, id: kept.id }));
    await postUpdate(update(LINK_CHAT, "after link"));
    await second.next(
      (frame) => frame.includes('"type":"telegram-delivery"') && frame.includes(`"chatId":"${LINK_CHAT}"`),
      "update of the linked chat on the next socket",
    );
    second.socket.close();
    return "the next socket got the kept link with linked=true, and the next update of the chat";
  });

  await check("Only a Telegram update that can address OpenBot asks to start a hosted server", async () => {
    const message = <Fields extends object>(fields: Fields) => ({ message_id: 1, from: { id: 5 }, ...fields });
    const cases: Array<{ chatId: string; wake: boolean; body: object }> = [
      { chatId: "-600", wake: false, body: { message: message({ chat: { id: -600, type: "group" }, text: "hi" }) } },
      {
        chatId: "-601",
        wake: false,
        body: { message: message({ chat: { id: -601, type: "supergroup" }, caption: "photo", photo: [] }) },
      },
      {
        chatId: "-602",
        wake: true,
        body: {
          message: message({
            chat: { id: -602, type: "group" },
            text: "@bot hi",
            entities: [{ type: "mention", offset: 0, length: 4 }],
          }),
        },
      },
      {
        chatId: "-603",
        wake: true,
        body: {
          message: message({
            chat: { id: -603, type: "group" },
            caption: "@bot",
            caption_entities: [{ type: "mention", offset: 0, length: 4 }],
          }),
        },
      },
      {
        chatId: "-604",
        wake: true,
        body: {
          message: message({ chat: { id: -604, type: "group" }, text: "ok", reply_to_message: { message_id: 0 } }),
        },
      },
      {
        chatId: "-605",
        wake: true,
        body: { message: message({ chat: { id: -605, type: "supergroup" }, text: "ok", message_thread_id: 9 }) },
      },
      { chatId: "606", wake: true, body: { message: message({ chat: { id: 606, type: "private" }, text: "hi" }) } },
      {
        chatId: "-607",
        wake: true,
        body: { message: message({ chat: { id: -607, type: "group" }, new_chat_title: "T" }) },
      },
      {
        chatId: "-608",
        wake: true,
        body: { callback_query: { id: "q-608", data: "s:x", message: { message_id: 1, chat: { id: -608 } } } },
      },
    ];
    for (const { chatId, body } of cases) {
      const response = await postUpdate(JSON.stringify({ update_id: 1, ...body }));
      expect(response.status === 200, `chat ${chatId}: ${response.status}`);
    }
    const woke = (chatId: string) => routeWakes.some((call) => call.chatId === chatId && call.wake);
    const asked = (chatId: string) => routeWakes.some((call) => call.chatId === chatId);
    const deadline = Date.now() + 5_000;
    while (cases.some(({ chatId, wake }) => !asked(chatId) || (wake && !woke(chatId))) && Date.now() < deadline)
      await new Promise((next) => setTimeout(next, 20));
    const wrong = cases.filter(({ chatId, wake }) => woke(chatId) !== wake);
    expect(wrong.length === 0, `wrong wake: ${wrong.map(({ chatId }) => `${chatId}=${woke(chatId)}`).join(", ")}`);
    return "plain text and caption: wake=false; mention, caption mention, reply, thread, direct, rename, button: wake=true";
  });

  await check(
    "A Telegram chat with no link gets one notice; a linked chat, a failed lookup and plain text get none",
    async () => {
      const message = (chatId: string, fields: MessageFields) => ({
        update_id: 1,
        message: { message_id: 1, from: { id: 5 }, chat: { id: Number(chatId), type: "group" }, ...fields },
      });
      const mention = { text: "@bot hi", entities: [{ type: "mention", offset: 0, length: 4 }] };
      const silent = [
        message(OFFLINE_LINKED_CHAT, mention),
        message(FAILED_LOOKUP_CHAT, mention),
        message("-703", { text: "hi" }),
      ];
      for (const body of silent) expect((await postUpdate(JSON.stringify(body))).status === 200, "update refused");
      const asked = ["-700", "-701", "-703"];
      const deadline = Date.now() + 5_000;
      while (asked.some((chatId) => !routeWakes.some((call) => call.chatId === chatId)) && Date.now() < deadline)
        await new Promise((next) => setTimeout(next, 20));
      for (const fields of [
        mention,
        mention,
        { text: "/start@bot true", entities: [{ type: "bot_command", offset: 0, length: 10 }] },
      ])
        expect((await postUpdate(JSON.stringify(message(UNLINKED_CHAT, fields)))).status === 200, "update refused");
      const noticeOf = (chatId: string) =>
        botApiCalls.filter((call) => call.method === "sendMessage" && call.chatId === Number(chatId));
      while (noticeOf(UNLINKED_CHAT).length === 0 && Date.now() < deadline)
        await new Promise((next) => setTimeout(next, 20));
      expect((await postUpdate(JSON.stringify(message(LAST_UNLINKED_CHAT, mention)))).status === 200, "update refused");
      while (noticeOf(LAST_UNLINKED_CHAT).length === 0 && Date.now() < deadline)
        await new Promise((next) => setTimeout(next, 20));
      const notice = noticeOf(UNLINKED_CHAT);
      expect(notice.length === 1, `${notice.length} notices in the unlinked chat`);
      expect(
        notice[0]?.body ===
          JSON.stringify({ chat_id: Number(UNLINKED_CHAT), text: sourceText("status.messaging.telegramNotLinked") }),
        `notice: ${notice[0]?.body}`,
      );
      const noticed = [...new Set(botApiCalls.map((call) => String(call.chatId)))].sort();
      const expected = [UNLINKED_CHAT, LAST_UNLINKED_CHAT].sort();
      expect(JSON.stringify(noticed) === JSON.stringify(expected), `notices in ${noticed.join(", ")}`);
      expect(
        botApiCalls.every((call) => call.method === "sendMessage"),
        "Signal made another Bot API call",
      );
      return `one notice in ${expected.join(", ")}; none for a linked chat, a failed lookup, plain text, a reply, a thread, a rename, a button or a link`;
    },
  );

  await check("A refused Telegram link gets one reason in the chat and reaches no host", async () => {
    const start = (chatId: string, code: string) =>
      JSON.stringify({
        update_id: 1,
        message: {
          message_id: 1,
          from: { id: 5 },
          chat: { id: Number(chatId), type: chatId.startsWith("-") ? "group" : "private" },
          text: `/start ${code}`,
          entities: [{ type: "bot_command", offset: 0, length: 6 }],
        },
      });
    for (const link of REFUSED_LINKS) {
      const answer = await postUpdate(start(link.chatId, link.code));
      expect(answer.status === 200, `webhook answer ${answer.status}`);
    }
    const [taken] = REFUSED_LINKS;
    const again = await postUpdate(start(taken.chatId, taken.code));
    expect(again.status === 200, `repeated webhook answer ${again.status}`);
    const replyOf = (link: (typeof REFUSED_LINKS)[number]) =>
      JSON.stringify({ chat_id: Number(link.chatId), text: sourceText(link.text) });
    const repliesFor = (link: (typeof REFUSED_LINKS)[number]) =>
      botApiCalls.filter(
        (call) => call.method === "sendMessage" && call.chatId === Number(link.chatId) && call.body === replyOf(link),
      );
    const deadline = Date.now() + 5_000;
    while (REFUSED_LINKS.some((link) => repliesFor(link).length === 0) && Date.now() < deadline)
      await new Promise((next) => setTimeout(next, 20));
    for (const link of REFUSED_LINKS) {
      const replies = repliesFor(link);
      expect(replies.length === 1, `${replies.length} replies of ${link.text} in ${link.chatId}`);
    }
    const chats = [...new Set(REFUSED_LINKS.map((link) => Number(link.chatId)))];
    const allReplies = botApiCalls.filter((call) => call.chatId !== null && chats.includes(call.chatId));
    expect(
      allReplies.length === REFUSED_LINKS.length,
      `${allReplies.length} replies for ${REFUSED_LINKS.length} refusals`,
    );
    const passedOn = routeWakes.filter((call) => REFUSED_LINKS.some((link) => link.chatId === call.chatId));
    expect(passedOn.length === 0, `route lookups for refused links: ${passedOn.length}`);
    return "taken, limit, expired and unavailable each gave one reason; a group got the generic text, or the wait text for an outage; a repeat got none; a different reason in the same chat got its own reply; no update went on";
  });

  await check("An account event with a bad or stale signature gets 401; a signed one revokes the route", async () => {
    const body = JSON.stringify({ type: "telegram-route-revoked", botId: BOT_ID, chatId: ROUTED_CHAT, through: 2_000 });
    const bad = await postAuthEvent(body, nowSeconds(), "x".repeat(43));
    const staleTime = String(Math.floor(Date.now() / 1_000) - 600);
    const stale = await postAuthEvent(body, staleTime, hmac(AUTH_WEBHOOK_SECRET, `${staleTime}.${body}`, "base64url"));
    const otherBody = await postAuthEvent(
      body.replace(ROUTED_CHAT, SECOND_CHAT),
      nowSeconds(),
      hmac(AUTH_WEBHOOK_SECRET, `${nowSeconds()}.${body}`, "base64url"),
    );
    expect(bad.status === 401, `bad signature: ${bad.status}`);
    expect(stale.status === 401, `stale timestamp: ${stale.status}`);
    expect(otherBody.status === 401, `signature of another body: ${otherBody.status}`);
    const timestamp = nowSeconds();
    const signed = await postAuthEvent(body, timestamp, hmac(AUTH_WEBHOOK_SECRET, `${timestamp}.${body}`, "base64url"));
    expect(signed.status === 204, `signed: ${signed.status}`);
    const before = ingress.frames.length;
    await postUpdate(update(ROUTED_CHAT, "after revoke"));
    await postUpdate(update(SECOND_CHAT, "still routed"));
    await ingress.next(
      (frame) =>
        frame.includes('"type":"telegram-delivery"') &&
        Buffer.from(JSON.parse(frame).bodyBase64, "base64").toString().includes("still routed"),
      "delivery of the chat that stays routed",
    );
    const revoked = ingress.frames
      .slice(before)
      .filter((frame) => frame.includes('"type":"telegram-delivery"') && frame.includes(`"chatId":"${ROUTED_CHAT}"`));
    expect(revoked.length === 0, "The revoked chat still reached the host.");
    return "bad 401, stale 401, other body 401, signed 204, revoked chat not delivered";
  });

  await check("A generic webhook request without well-formed signed headers gets 401", async () => {
    const body = JSON.stringify({ event: "e2e" });
    const headers = (signature: string, timestamp = nowSeconds()) => ({
      "Content-Type": "application/json",
      [WEBHOOK_TIMESTAMP_HEADER]: timestamp,
      [WEBHOOK_DELIVERY_ID_HEADER]: "delivery-1",
      [WEBHOOK_SIGNATURE_HEADER]: signature,
    });
    const post = (signature: string, timestamp?: string) =>
      fetch(`${base}${WEBHOOK_EVENTS_PATH}/${WEBHOOK_ROUTE}`, {
        method: "POST",
        headers: headers(signature, timestamp),
        body,
      });
    const missing = await post("");
    const malformed = await post("sha256=not-hex");
    const badTime = await post(`sha256=${"a".repeat(64)}`, "soon");
    expect(missing.status === 401, `missing signature: ${missing.status}`);
    expect(malformed.status === 401, `malformed signature: ${malformed.status}`);
    expect(badTime.status === 401, `malformed timestamp: ${badTime.status}`);
    const unheld = await fetch(`${base}${WEBHOOK_EVENTS_PATH}/route-nobody-holds`, {
      method: "POST",
      headers: headers(`sha256=${"a".repeat(64)}`),
      body,
    });
    expect(unheld.status === 503, `route that no host holds: ${unheld.status}`);
    const delivered = ingress.frames.filter((frame) => frame.includes('"delivery-1"'));
    expect(delivered.length === 0, "A refused webhook request reached the host.");
    return "missing 401, malformed 401, bad timestamp 401, unheld route 503, nothing delivered";
  });

  await check("A generic webhook starts a sleeping hosted server once and still gets 503", async () => {
    const body = JSON.stringify({ event: "e2e-wake" });
    const post = (routeId: string) =>
      fetch(`${base}${WEBHOOK_EVENTS_PATH}/${routeId}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          [WEBHOOK_TIMESTAMP_HEADER]: nowSeconds(),
          [WEBHOOK_DELIVERY_ID_HEADER]: `wake-${routeId}`,
          [WEBHOOK_SIGNATURE_HEADER]: `sha256=${"b".repeat(64)}`,
        },
        body,
      });
    const calls = (routeId: string, wake: boolean) =>
      webhookWakes.filter((call) => call.routeId === routeId && call.wake === wake).length;
    const waitUntil = async (done: () => boolean, label: string) => {
      const deadline = Date.now() + 5_000;
      while (!done() && Date.now() < deadline) await new Promise((next) => setTimeout(next, 20));
      expect(done(), `no ${label}`);
    };
    const statuses: number[] = [];
    statuses.push((await post("route-sleeping-a1")).status);
    await waitUntil(() => calls("route-sleeping-a1", true) === 1, "wake of route-sleeping-a1");
    statuses.push((await post("route-sleeping-a1")).status);
    statuses.push((await post("route-sleeping-a2")).status);
    await waitUntil(() => calls("route-sleeping-a2", false) === 1, "lookup of route-sleeping-a2");
    statuses.push((await post("route-sleeping-b")).status);
    await waitUntil(() => calls("route-sleeping-b", true) === 1, "wake of route-sleeping-b");
    statuses.push((await post("route-sleeping-c")).status);
    await waitUntil(() => calls("route-sleeping-c", true) === 1, "failed wake of route-sleeping-c");
    const secondWakeDeadline = Date.now() + 5_000;
    while (calls("route-sleeping-c", true) < 2 && Date.now() < secondWakeDeadline) {
      statuses.push((await post("route-sleeping-c")).status);
      await new Promise((next) => setTimeout(next, 100));
    }
    await waitUntil(() => calls("route-sleeping-c", true) === 2, "second wake of route-sleeping-c");
    statuses.push((await post("route-starting-d")).status);
    await waitUntil(() => calls("route-starting-d", true) === 1, "wake of route-starting-d");
    statuses.push((await post("route-starting-d")).status);
    statuses.push((await post("route-nobody-has")).status);
    await waitUntil(() => calls("route-nobody-has", false) === 1, "lookup of route-nobody-has");
    expect(
      statuses.every((status) => status === 503),
      `statuses: ${statuses.join(", ")}`,
    );
    expect(calls("route-sleeping-a1", true) === 1, `route-sleeping-a1 wakes: ${calls("route-sleeping-a1", true)}`);
    expect(calls("route-sleeping-a2", true) === 0, "route-sleeping-a2 started its host again in the interval");
    expect(calls("route-starting-d", true) === 1, `route-starting-d wakes: ${calls("route-starting-d", true)}`);
    expect(calls("route-nobody-has", true) === 0, "a route with no host asked for a wake");
    const delivered = ingress.frames.filter((frame) => frame.includes('"wake-route-'));
    expect(delivered.length === 0, "Signal passed a webhook for a sleeping host to another socket.");
    return `503 x${statuses.length}; host-sleeping-a woke once for two routes; host-sleeping-b woke; host-sleeping-c woke again after a failed start; host-starting-d woke once; unknown route woke nothing`;
  });

  await check("A Standard Webhooks request reaches only a host that names the format", async () => {
    const body = JSON.stringify({ type: "composio.trigger.message", metadata: { trigger_slug: "E2E" } });
    const standard = (route: string, prefix: "webhook" | "svix", id: string, signature = `v1,${"A".repeat(43)}=`) =>
      fetch(`${base}${WEBHOOK_EVENTS_PATH}/${route}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          [`${prefix}-id`]: id,
          [`${prefix}-timestamp`]: nowSeconds(),
          [`${prefix}-signature`]: signature,
        },
        body,
      });
    const older = await standard(WEBHOOK_ROUTE, "webhook", "msg_older");
    expect(older.status === 401, `older host: ${older.status}`);
    expect(!ingress.frames.some((frame) => frame.includes('"msg_older"')), "The older host got the request.");
    const malformed = await standard(WEBHOOK_ROUTE, "webhook", "msg_malformed", "sha256=abc");
    expect(malformed.status === 401, `malformed v1 signature: ${malformed.status}`);

    const peer = await connect(signalUrl);
    peer.socket.send(
      JSON.stringify({
        type: "hello",
        version: 1,
        peer: "ingress",
        token: await remoteTicket({ hostId: STANDARD_HOST_ID, membershipId: `${STANDARD_HOST_ID}:host` }),
        webhookRoute: await sign(
          { hid: STANDARD_HOST_ID, routes: [{ id: STANDARD_ROUTE, linkedAt: 1_000 }] },
          WEBHOOK_ROUTE_AUDIENCE,
        ),
        webhookFormats: [STANDARD_WEBHOOKS_FORMAT],
      }),
    );
    await peer.next((frame) => frame.includes('"type":"ready"'), "Standard Webhooks ingress ready");
    const statuses: string[] = [];
    try {
      for (const prefix of ["webhook", "svix"] as const) {
        const id = `msg_${prefix}_e2e`;
        const response = standard(STANDARD_ROUTE, prefix, id);
        const frame = JSON.parse(
          await peer.next((value) => value.includes('"type":"webhook-delivery"') && value.includes(`"${id}"`), id),
        );
        expect(frame.format === STANDARD_WEBHOOKS_FORMAT, `${prefix} format: ${frame.format}`);
        expect(frame.signature.startsWith("v1,"), `${prefix} signature was not passed on.`);
        expect(Buffer.from(frame.bodyBase64, "base64").toString() === body, `${prefix} body changed.`);
        peer.socket.send(
          JSON.stringify({ type: "webhook-delivery-result", version: 1, requestId: frame.requestId, status: 202 }),
        );
        const answered = await response;
        expect(answered.status === 200, `${prefix} status: ${answered.status}`);
        statuses.push(`${prefix}-* ${answered.status}`);
      }
    } finally {
      peer.socket.close();
    }
    return `older host 401, malformed 401, ${statuses.join(", ")} with the format`;
  });

  await check("A webhook that reached the host but got no answer in time gets 504, not 503", async () => {
    const answers = () => signalMetric(healthPort, 'openbot_remote_webhook_answers_total{status="504"}');
    const answersBefore = await answers();
    const lateHost = async () => {
      const peer = await connect(signalUrl);
      peer.socket.send(
        JSON.stringify({
          type: "hello",
          version: 1,
          peer: "ingress",
          token: await remoteTicket({ hostId: LATE_HOST_ID, membershipId: `${LATE_HOST_ID}:host` }),
          webhookRoute: await sign(
            { hid: LATE_HOST_ID, routes: [{ id: LATE_ROUTE, linkedAt: 1_000 }] },
            WEBHOOK_ROUTE_AUDIENCE,
          ),
        }),
      );
      await peer.next((frame) => frame.includes('"type":"webhook-ready"'), "late host webhook ready");
      return peer;
    };
    const post = (deliveryId: string) => {
      const sentAt = Date.now();
      return fetch(`${base}${WEBHOOK_EVENTS_PATH}/${LATE_ROUTE}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          [WEBHOOK_TIMESTAMP_HEADER]: nowSeconds(),
          [WEBHOOK_DELIVERY_ID_HEADER]: deliveryId,
          [WEBHOOK_SIGNATURE_HEADER]: `sha256=${"d".repeat(64)}`,
        },
        body: JSON.stringify({ type: "late" }),
      }).then((response) => ({ status: response.status, milliseconds: Date.now() - sentAt }));
    };
    const delivery = async (peer: Peer, deliveryId: string, after?: string) =>
      JSON.parse(
        await peer.next(
          (frame) =>
            frame.includes('"type":"webhook-delivery"') &&
            frame.includes(`"${deliveryId}"`) &&
            (after === undefined || !frame.includes(`"${after}"`)),
          deliveryId,
        ),
      );
    const answer = (peer: Peer, requestId: string, status: number) =>
      peer.socket.send(JSON.stringify({ type: "webhook-delivery-result", version: 1, requestId, status }));
    const peer = await lateHost();
    try {
      const late = post("late-1");
      const first = await delivery(peer, "late-1");
      const unanswered = await late;
      expect(unanswered.status === 504, `no answer in time: ${unanswered.status}`);
      answer(peer, first.requestId, 202);
      await peer.next((frame) => frame.includes('"type":"error"'), "late answer refused");
      const retry = post("late-1");
      const second = await delivery(peer, "late-1", first.requestId);
      answer(peer, second.requestId, 200);
      const duplicate = await retry;
      expect(duplicate.status === 200, `retry with the same delivery ID: ${duplicate.status}`);
      const closing = post("late-2");
      await delivery(peer, "late-2");
      peer.socket.close();
      const closed = await closing;
      expect(closed.status === 504, `socket closed after the send: ${closed.status}`);
      const unheld = await post("late-3");
      expect(unheld.status === 503, `route that no host holds now: ${unheld.status}`);
      const counted = (await answers()) - answersBefore;
      expect(counted === 2, `504 answers counted: ${counted}`);
      return `no answer in ${unanswered.milliseconds} ms 504, late 202 refused, same-ID retry 200, closed socket 504, unheld 503, 504 metric +2`;
    } finally {
      peer.socket.close();
    }
  });

  await check("A URL token request reaches only a host that names the format", async () => {
    const token = SENDER_URL_TOKEN;
    const tallySignature = randomBytes(32).toString("base64");
    const tallyHeader = { "Tally-Signature": tallySignature };
    const jsonBody = JSON.stringify({ eventId: "tally-e2e", eventType: "FORM_RESPONSE", data: { fields: [] } });
    const formBody = "sale_id=e2e&price=100&email=buyer%40example.com";
    const post = (route: string, headers: Record<string, string>, body: string, path = "") =>
      fetch(`${base}${WEBHOOK_EVENTS_PATH}/${route}${path}`, { method: "POST", headers, body });
    const json = { "Content-Type": "application/json" };
    const form = { "Content-Type": "application/x-www-form-urlencoded" };

    const olderToken = await post(WEBHOOK_ROUTE, form, formBody, `/${token}`);
    expect(olderToken.status === 401, `URL token to an older host: ${olderToken.status}`);
    const unsignedForm = await post(WEBHOOK_ROUTE, form, formBody);
    expect(unsignedForm.status === 415, `form with no token: ${unsignedForm.status}`);
    const tallyForm = await post(WEBHOOK_ROUTE, { ...form, ...tallyHeader }, formBody);
    expect(tallyForm.status === 415, `form with only a Tally signature: ${tallyForm.status}`);
    const shortToken = await post(WEBHOOK_ROUTE, json, jsonBody, "/short");
    expect(shortToken.status === 401, `malformed URL token: ${shortToken.status}`);
    expect(!ingress.frames.some((frame) => frame.includes(token)), "The older host got a URL token request.");

    const peer = await connect(signalUrl);
    peer.socket.send(
      JSON.stringify({
        type: "hello",
        version: 1,
        peer: "ingress",
        token: await remoteTicket({ hostId: SENDER_HOST_ID, membershipId: `${SENDER_HOST_ID}:host` }),
        webhookRoute: await sign(
          { hid: SENDER_HOST_ID, routes: [{ id: SENDER_ROUTE, linkedAt: 1_000 }] },
          WEBHOOK_ROUTE_AUDIENCE,
        ),
        webhookFormats: [STANDARD_WEBHOOKS_FORMAT, URL_TOKEN_WEBHOOK_FORMAT],
      }),
    );
    await peer.next((frame) => frame.includes('"type":"ready"'), "sender ingress ready");
    const cases = [
      {
        name: "path token Tally JSON",
        headers: { ...json, ...tallyHeader },
        body: jsonBody,
        path: `/${token}`,
        format: URL_TOKEN_WEBHOOK_FORMAT,
        signature: token,
        bodyType: undefined,
      },
      {
        name: "path token form",
        headers: form,
        body: formBody,
        path: `/${token}`,
        format: URL_TOKEN_WEBHOOK_FORMAT,
        signature: token,
        bodyType: "form",
      },
      {
        name: "Bearer token JSON",
        headers: { ...json, Authorization: `Bearer ${token}` },
        body: jsonBody,
        path: "",
        format: URL_TOKEN_WEBHOOK_FORMAT,
        signature: token,
        bodyType: undefined,
      },
    ] as const;
    const results: string[] = [];
    try {
      const tallyOnly = await post(SENDER_ROUTE, { ...json, ...tallyHeader }, jsonBody);
      expect(tallyOnly.status === 401, `JSON with only a Tally signature: ${tallyOnly.status}`);
      expect(
        !peer.frames.some((frame) => frame.includes('"type":"webhook-delivery"')),
        "The host got a request with only a Tally signature.",
      );
      results.push(`only a Tally signature ${tallyOnly.status}`);
      for (const item of cases) {
        const seen = peer.frames.length;
        const response = post(SENDER_ROUTE, item.headers, item.body, item.path);
        const frame = JSON.parse(
          await peer.next(
            (value) => value.includes('"type":"webhook-delivery"') && peer.frames.indexOf(value) >= seen,
            item.name,
          ),
        );
        expect(frame.format === item.format, `${item.name} format: ${frame.format}`);
        expect(frame.signature === item.signature, `${item.name} signature was not passed on.`);
        expect(frame.bodyType === item.bodyType, `${item.name} body type: ${frame.bodyType}`);
        expect(Buffer.from(frame.bodyBase64, "base64").toString() === item.body, `${item.name} body changed.`);
        expect(/^[0-9a-f-]{36}$/u.test(frame.deliveryId), `${item.name} delivery ID: ${frame.deliveryId}`);
        expect(
          Math.abs(Number(frame.timestamp) - Number(nowSeconds())) <= 5,
          `${item.name} timestamp: ${frame.timestamp}`,
        );
        peer.socket.send(
          JSON.stringify({ type: "webhook-delivery-result", version: 1, requestId: frame.requestId, status: 202 }),
        );
        const answered = await response;
        expect(answered.status === 200, `${item.name} status: ${answered.status}`);
        results.push(`${item.name} ${answered.status}`);
      }
      const seen = peer.frames.length;
      const refused = post(SENDER_ROUTE, form, formBody, `/${token}`);
      const frame = JSON.parse(
        await peer.next(
          (value) => value.includes('"type":"webhook-delivery"') && peer.frames.indexOf(value) >= seen,
          "refused token",
        ),
      );
      peer.socket.send(
        JSON.stringify({ type: "webhook-delivery-result", version: 1, requestId: frame.requestId, status: 401 }),
      );
      const refusedStatus = (await refused).status;
      expect(refusedStatus === 401, `host refusal status: ${refusedStatus}`);
      results.push(`host refusal ${refusedStatus}`);
    } finally {
      peer.socket.close();
    }
    return `older host 401, unsigned form 415, Tally form 415, malformed 401; ${results.join(", ")}`;
  });

  await check("A webhook above 64 KiB reaches only a host that takes large webhook bodies", async () => {
    const webhookIngress = async (hostId: string, routeId: string, largeWebhookBodies: boolean) => {
      const peer = await connect(signalUrl);
      peer.socket.addEventListener("message", (event) => {
        const frame = JSON.parse(String(event.data));
        if (frame.type === "webhook-delivery")
          peer.socket.send(
            JSON.stringify({ type: "webhook-delivery-result", version: 1, requestId: frame.requestId, status: 202 }),
          );
      });
      peer.socket.send(
        JSON.stringify({
          type: "hello",
          version: 1,
          peer: "ingress",
          token: await remoteTicket({ hostId, membershipId: `${hostId}:host` }),
          webhookRoute: await sign({ hid: hostId, routes: [{ id: routeId, linkedAt: 1_000 }] }, WEBHOOK_ROUTE_AUDIENCE),
          ...(largeWebhookBodies ? { largeWebhookBodies: true } : {}),
        }),
      );
      await peer.next((frame) => frame.includes('"type":"ready"'), "ready after a webhook hello");
      return peer;
    };
    const webhookBody = (bytes: number) => {
      const empty = JSON.stringify({ event: "e2e-large", text: "" });
      return empty.replace('"text":""', `"text":"${"x".repeat(bytes - empty.length)}"`);
    };
    const post = async (routeId: string, bytes: number) =>
      (
        await fetch(`${base}${WEBHOOK_EVENTS_PATH}/${routeId}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            [WEBHOOK_TIMESTAMP_HEADER]: nowSeconds(),
            [WEBHOOK_DELIVERY_ID_HEADER]: `large-${routeId}-${bytes}`,
            [WEBHOOK_SIGNATURE_HEADER]: `sha256=${"a".repeat(64)}`,
          },
          body: webhookBody(bytes),
        })
      ).status;
    const deliveredBytes = (peer: Peer) =>
      peer.frames.flatMap((frame) => {
        const parsed = JSON.parse(frame);
        return parsed.type === "webhook-delivery" ? [Buffer.from(parsed.bodyBase64, "base64").byteLength] : [];
      });
    const large = 200 * 1024;
    const largest = WEBHOOK_DELIVERY_BODY_BYTES_LIMIT;
    const current = await webhookIngress("host-webhook-large", "route-large-e2e", true);
    const currentLarge = await post("route-large-e2e", large);
    const currentLargest = await post("route-large-e2e", largest);
    const currentOver = await post("route-large-e2e", largest + 1);
    expect(currentLarge === 202, `${large} bytes to a current host: ${currentLarge}`);
    expect(currentLargest === 202, `${largest} bytes to a current host: ${currentLargest}`);
    expect(currentOver === 413, `${largest + 1} bytes to a current host: ${currentOver}`);
    const currentBytes = deliveredBytes(current);
    expect(
      currentBytes.length === 2 && currentBytes[0] === large && currentBytes[1] === largest,
      `bodies the current host got: ${currentBytes.join(", ")}`,
    );
    const released = await webhookIngress("host-webhook-released", "route-released-e2e", false);
    const releasedLarge = await post("route-released-e2e", WEBHOOK_LEGACY_DELIVERY_BODY_BYTES_LIMIT + 1);
    const releasedSmall = await post("route-released-e2e", WEBHOOK_LEGACY_DELIVERY_BODY_BYTES_LIMIT);
    expect(releasedLarge === 413, `a large body to a released host: ${releasedLarge}`);
    expect(releasedSmall === 202, `a 64 KiB body to a released host after the refusal: ${releasedSmall}`);
    const releasedBytes = deliveredBytes(released);
    expect(
      releasedBytes.length === 1 && releasedBytes[0] === WEBHOOK_LEGACY_DELIVERY_BODY_BYTES_LIMIT,
      `bodies the released host got: ${releasedBytes.join(", ")}`,
    );
    expect(released.socket.readyState === WebSocket.OPEN, "The released host socket closed.");
    const unheld = await post("route-large-nobody-holds", large);
    expect(unheld === 503, `a large body for a route that no host holds: ${unheld}`);
    current.socket.close();
    released.socket.close();
    return `current host: ${large} B 202, ${largest} B 202, ${largest + 1} B 413; released host: large 413, 64 KiB 202, socket open; unheld route 503`;
  });

  await check("A GitHub route ticket of another host is refused", async () => {
    const peer = await githubIngress(HOST_ID, GITHUB_HOST_ID);
    const code = await withDeadline(peer.closed, "close after a GitHub route of another host");
    expect(!peer.frames.some((frame) => frame.includes('"type":"ready"')), "Signal sent ready.");
    return `closed with ${code}`;
  });

  const githubFirst = await githubIngress(HOST_ID);
  const githubSecond = await githubIngress(GITHUB_HOST_ID);
  await githubFirst.next((frame) => frame.includes('"type":"github-ready"'), "first github-ready");
  await githubSecond.next((frame) => frame.includes('"type":"github-ready"'), "second github-ready");
  answerGitHub(githubFirst, 202);
  answerGitHub(githubSecond, 404);

  await check("A GitHub event with a bad, missing or other-secret signature gets 401 and reaches no host", async () => {
    const body = githubEvent(GITHUB_INSTALLATION, GITHUB_REPOSITORY);
    const bad = await postGitHub(body, "github-bad", `sha256=${"a".repeat(64)}`);
    const missing = await postGitHub(body, "github-missing", "");
    const other = await postGitHub(body, "github-other", `sha256=${hmac("z".repeat(64), body, "hex")}`);
    expect(bad.status === 401, `bad signature: ${bad.status}`);
    expect(missing.status === 401, `missing signature: ${missing.status}`);
    expect(other.status === 401, `other secret: ${other.status}`);
    const delivered = [...githubFirst.frames, ...githubSecond.frames].filter((frame) => frame.includes("github-bad"));
    expect(delivered.length === 0, "A refused GitHub event reached a host.");
    return "bad 401, missing 401, other secret 401, nothing delivered";
  });

  await check("A signed GitHub event reaches every host of its repository, and only them", async () => {
    const otherRepository = await postGitHub(githubEvent(GITHUB_INSTALLATION, 78), "github-other-repository");
    const otherInstallation = await postGitHub(githubEvent(8, GITHUB_REPOSITORY), "github-other-installation");
    const ping = await postGitHub(JSON.stringify({ zen: "e2e", hook_id: 1 }), "github-ping");
    expect(otherRepository.status === 204, `repository that no host watches: ${otherRepository.status}`);
    expect(otherInstallation.status === 204, `same repository ID, other installation: ${otherInstallation.status}`);
    expect(ping.status === 204, `ping: ${ping.status}`);
    const routed = await postGitHub(githubEvent(GITHUB_INSTALLATION, GITHUB_REPOSITORY), "github-routed");
    expect(routed.status === 202, `routed event: ${routed.status}`);
    for (const peer of [githubFirst, githubSecond]) {
      const frame = JSON.parse(await peer.next((text) => text.includes('"github-routed"'), "routed GitHub event"));
      expect(frame.type === "github-delivery" && frame.event === "issues", `frame: ${JSON.stringify(frame)}`);
      const body = JSON.parse(Buffer.from(frame.bodyBase64, "base64").toString());
      expect(body.repository.id === GITHUB_REPOSITORY, "The body changed on the way.");
    }
    const long = JSON.stringify({
      ...JSON.parse(githubEvent(GITHUB_INSTALLATION, GITHUB_REPOSITORY)),
      issue: { body: "文".repeat(65_536) },
      comment: { body: "字".repeat(65_536) },
    });
    const large = await postGitHub(long, "github-large");
    expect(large.status === 202, `largest event: ${large.status}`);
    const largeFrame = JSON.parse(
      await githubFirst.next((text) => text.includes('"github-large"'), "large GitHub event"),
    );
    expect(Buffer.from(largeFrame.bodyBase64, "base64").toString() === long, "The large body changed on the way.");
    const tooLarge = await postGitHub(
      JSON.stringify({ ...JSON.parse(long), padding: "x".repeat(GITHUB_DELIVERY_BODY_BYTES_LIMIT) }),
      "github-too-large",
    );
    expect(tooLarge.status === 413, `event above the limit: ${tooLarge.status}`);
    const leaked = [...githubFirst.frames, ...githubSecond.frames].filter(
      (frame) => frame.includes("github-other-") || frame.includes("github-ping"),
    );
    expect(leaked.length === 0, "An event of another repository or installation reached a host.");
    return "other repository 204, other installation 204, ping 204, routed 202 with the exact body on both hosts, largest event 202, larger 413";
  });

  await check(
    "When the copy of a host that holds a GitHub route quits, the other live copy gets the events",
    async () => {
      const twin = await githubIngress(GITHUB_HOST_ID);
      await twin.next((frame) => frame.includes('"type":"github-ready"'), "twin github-ready");
      answerGitHub(twin, 202);
      const held = await postGitHub(githubEvent(GITHUB_INSTALLATION, GITHUB_REPOSITORY), "github-twin-held");
      expect(held.status === 202, `while the twin holds the route: ${held.status}`);
      await twin.next((text) => text.includes('"github-twin-held"'), "event on the copy that connected last");
      expect(
        !githubSecond.frames.some((frame) => frame.includes('"github-twin-held"')),
        "The older copy got the event while the newer copy held the route.",
      );
      twin.socket.close();
      await withDeadline(twin.closed, "twin GitHub socket closed");
      const moved = await postGitHub(githubEvent(GITHUB_INSTALLATION, GITHUB_REPOSITORY), "github-twin-moved");
      expect(moved.status === 202, `after the twin quit: ${moved.status}`);
      await githubSecond.next((text) => text.includes('"github-twin-moved"'), "event on the older copy");
      return "the newest copy of the host got the event; after it quit, the older copy got the next event with no reconnect";
    },
  );

  await check(
    "A GitHub event that every connected host refuses gets 204, so GitHub does not count a failure",
    async () => {
      await closeOnSignal(healthPort, githubFirst, "first GitHub socket closed");
      const refused = await postGitHub(githubEvent(GITHUB_INSTALLATION, GITHUB_REPOSITORY), "github-refused");
      expect(refused.status === 204, `only a host that answers 404: ${refused.status}`);
      await closeOnSignal(healthPort, githubSecond, "second GitHub socket closed");
      const gone = await postGitHub(githubEvent(GITHUB_INSTALLATION, GITHUB_REPOSITORY), "github-gone");
      expect(gone.status === 204, `after both hosts closed: ${gone.status}`);
      return "a host that answers 404 only 204, no host left 204";
    },
  );

  await check("A Slack request with a bad, stale or other-app signature gets 401", async () => {
    const challenge = JSON.stringify({ type: "url_verification", challenge: "e2e-challenge", token: "unused" });
    const bad = await postSlack(challenge, nowSeconds(), "v0=bad");
    const staleTime = String(Math.floor(Date.now() / 1_000) - 600);
    const stale = await postSlack(challenge, staleTime, slackSignature(challenge, staleTime));
    const otherSecret = await postSlack(
      challenge,
      nowSeconds(),
      slackSignature(challenge, nowSeconds(), "z".repeat(64)),
    );
    expect(bad.status === 401, `bad signature: ${bad.status}`);
    expect(stale.status === 401, `stale timestamp: ${stale.status}`);
    expect(otherSecret.status === 401, `secret of no app: ${otherSecret.status}`);
    const event = JSON.stringify({
      type: "event_callback",
      api_app_id: "A0OTHERAPP",
      team_id: "T0E2E",
      event: { type: "app_mention", channel_type: "channel" },
    });
    const time = nowSeconds();
    const otherApp = await postSlack(event, time, slackSignature(event, time));
    expect(otherApp.status === 401, `signed for one app, named another: ${otherApp.status}`);
    const okTime = nowSeconds();
    const valid = await postSlack(challenge, okTime, slackSignature(challenge, okTime));
    const answer = await valid.text();
    expect(valid.status === 200 && answer === "e2e-challenge", `valid: ${valid.status} ${answer}`);
    return "bad 401, stale 401, unknown secret 401, other app 401, valid challenge 200";
  });

  await check("A Slack event for a host with no socket gets 200 only when it is chatter", async () => {
    const mentionBlocks = (userId: string) => [
      { type: "rich_text", elements: [{ type: "rich_text_section", elements: [{ type: "user", user_id: userId }] }] },
    ];
    const post = async (event: {
      type: string;
      channel_type?: string;
      thread_ts?: string;
      text?: string;
      bot_id?: string;
      blocks?: ReturnType<typeof mentionBlocks>;
    }) => {
      const body = JSON.stringify({ type: "event_callback", api_app_id: SLACK_APP_ID, team_id: "T0E2EOFF", event });
      const time = nowSeconds();
      return (await postSlack(body, time, slackSignature(body, time))).status;
    };
    const chatter = await post({ type: "message", channel_type: "channel" });
    const mention = await post({ type: "app_mention", channel_type: "channel" });
    const direct = await post({ type: "message", channel_type: "im" });
    const reply = await post({ type: "message", channel_type: "channel", thread_ts: "1.0" });
    const uninstalled = await post({ type: "app_uninstalled" });
    const botIdMention = await post({
      type: "message",
      channel_type: "channel",
      text: "<@B0E2EAPP> hi",
      blocks: mentionBlocks("B0E2EAPP"),
    });
    const botIdTextOnly = await post({ type: "message", channel_type: "channel", text: "<@B0E2EAPP> hi" });
    const personMention = await post({
      type: "message",
      channel_type: "channel",
      blocks: mentionBlocks("U0E2EPERSON"),
    });
    const botPostWithBotId = await post({
      type: "message",
      channel_type: "channel",
      bot_id: "B0E2EOTHER",
      blocks: mentionBlocks("B0E2EAPP"),
    });
    expect(chatter === 200, `channel message: ${chatter}`);
    expect(botIdMention === 503, `channel message with a bot ID mention: ${botIdMention}`);
    expect(botIdTextOnly === 200, `channel message with a bot ID only in its text: ${botIdTextOnly}`);
    expect(personMention === 200, `channel message with a person mention: ${personMention}`);
    expect(botPostWithBotId === 200, `bot post with a bot ID mention: ${botPostWithBotId}`);
    expect(mention === 503, `mention: ${mention}`);
    expect(direct === 503, `direct message: ${direct}`);
    expect(reply === 503, `thread reply: ${reply}`);
    expect(uninstalled === 503, `app_uninstalled: ${uninstalled}`);
    return "channel message, person mention, bot ID only in text, bot post 200; mention, bot ID mention block, direct message, thread reply, app_uninstalled 503";
  });

  await check(
    "A signed Slack uninstall releases the workspace in the account service with no host socket",
    async () => {
      const eventTime = Math.floor(Date.now() / 1_000);
      const post = async (
        teamId: string,
        event: { type: string; tokens?: { bot?: string[]; oauth?: string[] } },
        signed = true,
      ) => {
        const body = JSON.stringify({
          type: "event_callback",
          api_app_id: SLACK_APP_ID,
          team_id: teamId,
          event_time: eventTime,
          event,
        });
        const time = nowSeconds();
        return (await postSlack(body, time, signed ? slackSignature(body, time) : "v0=bad")).status;
      };
      const removals = () => JSON.stringify(slackRemovals);
      const slackHost = async (hostId: string, teamId: string) => {
        const peer = await connect(signalUrl);
        peer.socket.addEventListener("message", (event) => {
          const frame = JSON.parse(String(event.data));
          if (frame.type === "slack-delivery")
            peer.socket.send(
              JSON.stringify({ type: "slack-delivery-result", version: 1, requestId: frame.requestId, status: 200 }),
            );
        });
        peer.socket.send(
          JSON.stringify({
            type: "hello",
            version: 1,
            peer: "ingress",
            token: await remoteTicket({ hostId, membershipId: `${hostId}:host` }),
            slackRoute: await sign(
              { hid: hostId, teams: [{ id: teamId, appId: SLACK_APP_ID, linkedAt: 1_000 }] },
              SLACK_ROUTE_AUDIENCE,
            ),
          }),
        );
        await peer.next((frame) => frame.includes('"type":"ready"'), "ready after a Slack hello");
        return peer;
      };
      const deliveries = (peer: Peer) =>
        peer.frames.filter((frame) => frame.includes('"type":"slack-delivery"')).length;
      const unsigned = await post("T0E2EGONE", { type: "app_uninstalled" }, false);
      await post("T0E2EUSER", { type: "tokens_revoked", tokens: { oauth: ["U0E2E"] } });
      await post("T0E2EBOT", { type: "tokens_revoked", tokens: { bot: ["B0E2E"] } });
      expect(unsigned === 401, `unsigned uninstall: ${unsigned}`);
      expect(slackRemovals.length === 0, `an unsigned uninstall or a token revocation released: ${removals()}`);
      const held = await slackHost("host-slack-held", "T0E2EHELD");
      const kept = await slackHost("host-slack-keeps", FAILED_SLACK_REMOVAL_TEAM);
      const heldAnswer = await post("T0E2EHELD", { type: "app_uninstalled" });
      const uninstalled = await post("T0E2EGONE", { type: "app_uninstalled" });
      const failed = await post(FAILED_SLACK_REMOVAL_TEAM, { type: "app_uninstalled" });
      expect(heldAnswer === 200 && deliveries(held) === 1, `holder: ${heldAnswer}, ${deliveries(held)} deliveries`);
      expect(failed === 503 && deliveries(kept) === 1, `failed release: ${failed}, ${deliveries(kept)} deliveries`);
      held.socket.close();
      kept.socket.close();
      const removedAt = eventTime * 1_000;
      expect(
        removals() ===
          JSON.stringify(
            ["T0E2EHELD", "T0E2EGONE", FAILED_SLACK_REMOVAL_TEAM].map((teamId) => ({
              appId: SLACK_APP_ID,
              teamId,
              removedAt,
            })),
          ),
        `released workspaces: ${removals()}`,
      );
      expect(
        controlPlaneCalls.filter((call) => call.path === "/v2/remote/slack-route/removed").every((call) => call.signed),
        "Signal sent an unsigned Slack release.",
      );
      expect(uninstalled === 503, `app_uninstalled with no host socket: ${uninstalled}`);
      return "unsigned 401 and tokens_revoked: no release; holder gets the uninstall (200) and the workspace is released; no host socket 503 and released; failed release 503 after delivery";
    },
  );

  await check("A Slack event above 64 KiB reaches only a host that takes large Slack bodies", async () => {
    const slackIngress = async (hostId: string, teamId: string, largeSlackBodies: boolean) => {
      const peer = await connect(signalUrl);
      peer.socket.addEventListener("message", (event) => {
        const frame = JSON.parse(String(event.data));
        if (frame.type === "slack-delivery")
          peer.socket.send(
            JSON.stringify({ type: "slack-delivery-result", version: 1, requestId: frame.requestId, status: 200 }),
          );
      });
      peer.socket.send(
        JSON.stringify({
          type: "hello",
          version: 1,
          peer: "ingress",
          token: await remoteTicket({ hostId, membershipId: `${hostId}:host` }),
          slackRoute: await sign(
            { hid: hostId, teams: [{ id: teamId, appId: SLACK_APP_ID, linkedAt: 1_000 }] },
            SLACK_ROUTE_AUDIENCE,
          ),
          ...(largeSlackBodies ? { largeSlackBodies: true } : {}),
        }),
      );
      await peer.next((frame) => frame.includes('"type":"ready"'), "ready after a Slack hello");
      return peer;
    };
    const slackEvent = (teamId: string, bytes: number, eventType = "app_mention") => {
      const empty = JSON.stringify({
        type: "event_callback",
        api_app_id: SLACK_APP_ID,
        team_id: teamId,
        event: { type: eventType, channel_type: "channel", text: "" },
      });
      return empty.replace('"text":""', `"text":"${"x".repeat(bytes - empty.length)}"`);
    };
    const post = async (body: string) => {
      const time = nowSeconds();
      return (await postSlack(body, time, slackSignature(body, time))).status;
    };
    const deliveredBytes = (peer: Peer) =>
      peer.frames.flatMap((frame) => {
        const parsed = JSON.parse(frame);
        return parsed.type === "slack-delivery" ? [Buffer.from(parsed.bodyBase64, "base64").byteLength] : [];
      });
    const large = 200 * 1024;
    const largest = SLACK_DELIVERY_BODY_BYTES_LIMIT;
    const current = await slackIngress("host-slack-large", "T0E2ELARGE", true);
    const currentLarge = await post(slackEvent("T0E2ELARGE", large));
    const currentLargest = await post(slackEvent("T0E2ELARGE", largest));
    const currentOver = await post(slackEvent("T0E2ELARGE", largest + 1));
    expect(currentLarge === 200, `${large} bytes to a current host: ${currentLarge}`);
    expect(currentLargest === 200, `${largest} bytes to a current host: ${currentLargest}`);
    expect(currentOver === 413, `${largest + 1} bytes to a current host: ${currentOver}`);
    const currentBytes = deliveredBytes(current);
    expect(
      currentBytes.length === 2 && currentBytes[0] === large && currentBytes[1] === largest,
      `bodies the current host got: ${currentBytes.join(", ")}`,
    );
    const released = await slackIngress("host-slack-released", "T0E2ERELEASED", false);
    const releasedLarge = await post(slackEvent("T0E2ERELEASED", SLACK_LEGACY_DELIVERY_BODY_BYTES_LIMIT + 1));
    const releasedChatter = await post(slackEvent("T0E2ERELEASED", large, "message"));
    const releasedSmall = await post(slackEvent("T0E2ERELEASED", SLACK_LEGACY_DELIVERY_BODY_BYTES_LIMIT));
    expect(releasedLarge === 413, `a large body to a released host: ${releasedLarge}`);
    expect(releasedChatter === 200, `large chatter to a released host: ${releasedChatter}`);
    expect(releasedSmall === 200, `a 64 KiB body to a released host after the refusal: ${releasedSmall}`);
    const releasedBytes = deliveredBytes(released);
    expect(
      releasedBytes.length === 1 && releasedBytes[0] === SLACK_LEGACY_DELIVERY_BODY_BYTES_LIMIT,
      `bodies the released host got: ${releasedBytes.join(", ")}`,
    );
    expect(released.socket.readyState === WebSocket.OPEN, "The released host socket closed.");
    const offlineMention = await post(slackEvent("T0E2ELARGEOFF", large));
    const offlineChatter = await post(slackEvent("T0E2ELARGEOFF", large, "message"));
    expect(offlineMention === 503, `a large mention for a host with no socket: ${offlineMention}`);
    expect(offlineChatter === 200, `large chatter for a host with no socket: ${offlineChatter}`);
    const sleepingChatter = await post(slackEvent(SLEEPING_SLACK_TEAM, large, "message"));
    const sleepingMention = await post(slackEvent(SLEEPING_SLACK_TEAM, large));
    const woke = () => slackWakes.some((call) => call.teamId === SLEEPING_SLACK_TEAM && call.wake);
    const deadline = Date.now() + WAIT_MS;
    while (!woke() && Date.now() < deadline) await new Promise((wake) => setTimeout(wake, 50));
    expect(sleepingMention === 503, `a large mention for a sleeping host: ${sleepingMention}`);
    expect(sleepingChatter === 200, `large chatter for a sleeping host: ${sleepingChatter}`);
    expect(woke(), `Signal did not wake the sleeping host: ${JSON.stringify(slackWakes)}`);
    current.socket.close();
    released.socket.close();
    return `current host: ${large} B 200, ${largest} B 200, ${largest + 1} B 413; released host: large 413, large chatter 200, 64 KiB 200, socket open; no socket: mention 503, chatter 200; sleeping host: mention 503 and a wake`;
  });

  await check("A Slack request or an account event with a body that does not end gets 413", async () => {
    const endless = () => {
      const chunk = new Uint8Array(16 * 1024).fill(0x20);
      let sent = 0;
      return new ReadableStream<Uint8Array>({
        pull(controller) {
          if (sent >= 1024 * 1024) return new Promise<void>(() => {});
          sent += chunk.byteLength;
          controller.enqueue(chunk);
        },
      });
    };
    const post = (path: string, headers: Record<string, string>) =>
      withDeadline(fetch(`${base}${path}`, { method: "POST", headers, body: endless() }), path);
    const event = await post("/internal/auth-events", {
      "Content-Type": "application/json",
      "OpenBot-Timestamp": nowSeconds(),
      "OpenBot-Signature": "v1=bad",
    });
    const slack = await post(SLACK_EVENTS_PATH, {
      "Content-Type": "application/json",
      "X-Slack-Request-Timestamp": nowSeconds(),
      "X-Slack-Signature": "v0=bad",
    });
    expect(event.status === 413, `account event: ${event.status}`);
    expect(slack.status === 413, `Slack: ${slack.status}`);
    return "account event 413, Slack 413";
  });

  const hostWatchKey = await createHostGrantKeyPair();
  const postWatch = (ticket: string, body: string) =>
    fetch(`${base}${WATCH_RELAY_PATH}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${ticket}`, "Content-Type": "application/json" },
      body,
    });
  const watchIngress = async (hostId: string) => {
    const peer = await connect(signalUrl);
    peer.socket.send(
      JSON.stringify({
        type: "hello",
        version: 1,
        peer: "ingress",
        token: await remoteTicket({ hostId, membershipId: `${hostId}:host` }),
        watchRelay: true,
      }),
    );
    const ready = JSON.parse(await peer.next((frame) => frame.includes('"type":"ready"'), `ready of ${hostId}`));
    return { peer, ready };
  };
  const watchHost = await watchIngress(WATCH_HOST_ID);
  const watchDeliveries: string[] = [];
  watchHost.peer.socket.addEventListener("message", (event) => {
    const frame = String(event.data);
    const message = JSON.parse(frame);
    if (message.type !== "watch-delivery") return;
    watchDeliveries.push(frame);
    void (async () => {
      const jti = String(decodeJwt(message.ticket).jti);
      const request = await openWatchRequest(hostWatchKey.privateKey, WATCH_HOST_ID, jti, message.sealed);
      const reply = JSON.stringify({ ok: true, snapshot: `${WATCH_REPLY_TEXT}:${JSON.stringify(request.command)}` });
      const sealed = await sealWatchReply(request.responseKey, request.id, reply);
      watchHost.peer.socket.send(
        JSON.stringify({
          type: "watch-delivery-result",
          version: 1,
          requestId: message.requestId,
          status: 200,
          sealed,
        }),
      );
    })();
  });
  const silentHost = await watchIngress(WATCH_SILENT_HOST_ID);
  const sendCommand: WatchCommand = {
    type: "send",
    serverId: WATCH_HOST_ID,
    agentId: "agent-e2e",
    text: WATCH_COMMAND_TEXT,
  };
  const watchSecrets: string[] = [];

  await check(
    "An ingress hello with only the watch relay is admitted and names the watch-relay capability",
    async () => {
      expect(
        watchHost.ready.capabilities?.includes("watch-relay") === true,
        `ready: ${JSON.stringify(watchHost.ready).slice(0, 200)}`,
      );
      return `capabilities: ${watchHost.ready.capabilities.join(", ")}`;
    },
  );

  await check("A watch request goes to the host and back, and Signal sees only ciphertext", async () => {
    const keys = await watchKeys();
    const ticket = await watchTicket(WATCH_HOST_ID, keys);
    const request = await watchBody(hostWatchKey.publicKey, WATCH_HOST_ID, ticket, keys, sendCommand);
    watchSecrets.push(ticket, request.proof, request.sealed, request.responseKey);
    const response = await postWatch(ticket, request.body);
    const text = await response.text();
    expect(response.status === 200, `status ${response.status}: ${text.slice(0, 200)}`);
    const reply = JSON.parse(text);
    expect(reply.v === 1 && typeof reply.sealed === "string", `reply: ${text.slice(0, 200)}`);
    watchSecrets.push(reply.sealed);
    const opened = JSON.parse(await openWatchReply(request.responseKey, request.id, reply.sealed));
    expect(
      opened.ok === true &&
        String(opened.snapshot).includes(WATCH_REPLY_TEXT) &&
        opened.snapshot.includes(WATCH_COMMAND_TEXT),
      `opened: ${JSON.stringify(opened).slice(0, 200)}`,
    );
    const delivered = JSON.parse(watchDeliveries.at(-1) ?? "{}");
    expect(
      delivered.sealed === request.sealed && delivered.proof === request.proof && delivered.ticket === ticket,
      "Signal changed the sealed request, the proof or the ticket.",
    );
    const forwarded = [...watchDeliveries, text].join("\n");
    expect(!forwarded.includes(WATCH_COMMAND_TEXT), "The command text crossed Signal in clear.");
    expect(!forwarded.includes(WATCH_REPLY_TEXT), "The reply text crossed Signal in clear.");
    expect(!forwarded.includes(request.responseKey), "The response key crossed Signal in clear.");
    return `200; the watch opened the reply; ${watchDeliveries.length} delivery frame held only the sealed request`;
  });

  await check("A watch request with a ticket of another audience gets 401 and reaches no host", async () => {
    const before = watchDeliveries.length;
    const keys = await watchKeys();
    const ticket = await watchTicket(WATCH_HOST_ID, keys, {}, REMOTE_TICKET_AUDIENCE);
    const request = await watchBody(hostWatchKey.publicKey, WATCH_HOST_ID, ticket, keys, sendCommand);
    const response = await postWatch(ticket, request.body);
    const body = await response.json();
    expect(response.status === 401 && body.error === "unauthorized", `${response.status} ${JSON.stringify(body)}`);
    expect(watchDeliveries.length === before, "The host got the request.");
    return `${response.status} ${JSON.stringify(body)}`;
  });

  await check("A remote ticket on the watch route gets 401", async () => {
    const before = watchDeliveries.length;
    const keys = await watchKeys();
    const ticket = await remoteTicket({ hostId: WATCH_HOST_ID, membershipId: `${WATCH_HOST_ID}:host` });
    const request = await watchBody(hostWatchKey.publicKey, WATCH_HOST_ID, ticket, keys, sendCommand);
    const response = await postWatch(ticket, request.body);
    const body = await response.json();
    expect(response.status === 401 && body.error === "unauthorized", `${response.status} ${JSON.stringify(body)}`);
    expect(watchDeliveries.length === before, "The host got the request.");
    return `${response.status} ${JSON.stringify(body)}`;
  });

  await check("A watch ticket at hello is refused", async () => {
    const ticket = await watchTicket(WATCH_HOST_ID, await watchKeys());
    const peer = await connect(signalUrl);
    peer.socket.send(JSON.stringify({ type: "hello", version: 1, peer: "ingress", token: ticket, watchRelay: true }));
    const code = await withDeadline(peer.closed, "close after a hello with a watch ticket");
    expect(code === 1008, `close code: ${code}`);
    expect(!peer.frames.some((frame) => frame.includes('"type":"ready"')), "Signal sent ready.");
    return `closed with ${code}`;
  });

  await check("A watch request with a bad proof gets 401 and reaches no host", async () => {
    const before = watchDeliveries.length;
    const keys = await watchKeys();
    const ticket = await watchTicket(WATCH_HOST_ID, keys);
    const request = await watchBody(hostWatchKey.publicKey, WATCH_HOST_ID, ticket, keys, sendCommand);
    const otherProof = await watchProof(await watchKeys(), WATCH_HOST_ID, ticket, request.sealed, Date.now());
    const otherSealed = await watchBody(hostWatchKey.publicKey, WATCH_HOST_ID, ticket, keys, sendCommand);
    const results = await Promise.all([
      postWatch(ticket, JSON.stringify({ ...JSON.parse(request.body), proof: otherProof })),
      postWatch(ticket, JSON.stringify({ ...JSON.parse(request.body), sealed: otherSealed.sealed })),
    ]);
    const statuses = results.map((response) => response.status);
    expect(
      statuses.every((status) => status === 401),
      `statuses: ${statuses.join(", ")}`,
    );
    expect(watchDeliveries.length === before, "The host got the request.");
    return `proof of another key: ${statuses[0]}; proof of another sealed request: ${statuses[1]}`;
  });

  await check("A watch request with a stale timestamp gets 401", async () => {
    const keys = await watchKeys();
    const ticket = await watchTicket(WATCH_HOST_ID, keys);
    const request = await watchBody(
      hostWatchKey.publicKey,
      WATCH_HOST_ID,
      ticket,
      keys,
      sendCommand,
      Date.now() - 10 * 60_000,
    );
    const response = await postWatch(ticket, request.body);
    const body = await response.json();
    expect(response.status === 401 && body.error === "unauthorized", `${response.status} ${JSON.stringify(body)}`);
    return `${response.status} ${JSON.stringify(body)}`;
  });

  await check("A watch request of a revoked auth epoch gets 401", async () => {
    const event = JSON.stringify({ type: "remote-auth-changed", hostId: WATCH_REVOKED_HOST_ID, authEpoch: 2 });
    const timestamp = nowSeconds();
    const revoked = await postAuthEvent(
      event,
      timestamp,
      hmac(AUTH_WEBHOOK_SECRET, `${timestamp}.${event}`, "base64url"),
    );
    expect(revoked.status === 204, `auth event: ${revoked.status}`);
    const keys = await watchKeys();
    const ticket = await watchTicket(WATCH_REVOKED_HOST_ID, keys, { authEpoch: 1 });
    const request = await watchBody(hostWatchKey.publicKey, WATCH_REVOKED_HOST_ID, ticket, keys, sendCommand);
    const response = await postWatch(ticket, request.body);
    const body = await response.json();
    expect(response.status === 401 && body.error === "unauthorized", `${response.status} ${JSON.stringify(body)}`);
    return `${response.status} ${JSON.stringify(body)}`;
  });

  await check(
    "A revoked membership gets 401, the same member after a new join and another member reach the host",
    async () => {
      const removedMembershipId = `${WATCH_HOST_ID}:removed`;
      const revokedAt = Math.floor(Date.now() / 1_000) - 2;
      const event = JSON.stringify({
        type: "remote-membership-revoked",
        hostId: WATCH_HOST_ID,
        membershipId: removedMembershipId,
        revokedAt,
      });
      const timestamp = nowSeconds();
      const revoked = await postAuthEvent(
        event,
        timestamp,
        hmac(AUTH_WEBHOOK_SECRET, `${timestamp}.${event}`, "base64url"),
      );
      expect(revoked.status === 204, `auth event: ${revoked.status}`);
      const removedKeys = await watchKeys();
      const removedTicket = await watchTicket(WATCH_HOST_ID, removedKeys, { membershipId: removedMembershipId });
      const removedRequest = await watchBody(
        hostWatchKey.publicKey,
        WATCH_HOST_ID,
        removedTicket,
        removedKeys,
        sendCommand,
      );
      const before = watchDeliveries.length;
      const removed = await postWatch(removedTicket, removedRequest.body);
      const removedBody = await removed.json();
      expect(
        removed.status === 401 && removedBody.error === "unauthorized",
        `removed member: ${removed.status} ${JSON.stringify(removedBody)}`,
      );
      expect(watchDeliveries.length === before, "The host got the request of the removed member.");
      const keys = await watchKeys();
      const ticket = await watchTicket(WATCH_HOST_ID, keys);
      const request = await watchBody(hostWatchKey.publicKey, WATCH_HOST_ID, ticket, keys, sendCommand);
      const kept = await postWatch(ticket, request.body);
      expect(kept.status === 200, `other member: ${kept.status} ${(await kept.text()).slice(0, 200)}`);
      const rejoinedKeys = await watchKeys();
      const rejoinedTicket = await watchTicket(
        WATCH_HOST_ID,
        rejoinedKeys,
        { membershipId: removedMembershipId },
        WATCH_TICKET_AUDIENCE,
        revokedAt + 1,
      );
      const rejoinedRequest = await watchBody(
        hostWatchKey.publicKey,
        WATCH_HOST_ID,
        rejoinedTicket,
        rejoinedKeys,
        sendCommand,
      );
      const rejoined = await postWatch(rejoinedTicket, rejoinedRequest.body);
      expect(
        rejoined.status === 200,
        `member after a new join: ${rejoined.status} ${(await rejoined.text()).slice(0, 200)}`,
      );
      return `removed member ${removed.status}; other member ${kept.status}; member after a new join ${rejoined.status}`;
    },
  );

  await check("A watch request larger than the limit gets 413", async () => {
    const keys = await watchKeys();
    const ticket = await watchTicket(WATCH_HOST_ID, keys);
    const response = await postWatch(ticket, JSON.stringify({ v: 1, pad: "x".repeat(WATCH_RELAY_BODY_BYTES_LIMIT) }));
    const body = await response.json();
    expect(response.status === 413 && body.error === "too_large", `${response.status} ${JSON.stringify(body)}`);
    return `${response.status} ${JSON.stringify(body)}`;
  });

  await check("A watch request for a host with no socket gets 503 host_offline", async () => {
    const keys = await watchKeys();
    const ticket = await watchTicket(WATCH_OFFLINE_HOST_ID, keys);
    const request = await watchBody(hostWatchKey.publicKey, WATCH_OFFLINE_HOST_ID, ticket, keys, sendCommand);
    const response = await postWatch(ticket, request.body);
    const body = await response.json();
    expect(response.status === 503 && body.error === "host_offline", `${response.status} ${JSON.stringify(body)}`);
    expect(
      hostWakes.some((wake) => wake.hostId === WATCH_OFFLINE_HOST_ID),
      "Signal did not ask the account service about the host.",
    );
    return `${response.status} ${JSON.stringify(body)}`;
  });

  await check("A watch request for a sleeping hosted server wakes it and gets 503 waking", async () => {
    const keys = await watchKeys();
    const ticket = await watchTicket(WATCH_SLEEPING_HOST_ID, keys);
    const request = await watchBody(hostWatchKey.publicKey, WATCH_SLEEPING_HOST_ID, ticket, keys, sendCommand);
    const response = await postWatch(ticket, request.body);
    const body = await response.json();
    expect(response.status === 503 && body.error === "waking", `${response.status} ${JSON.stringify(body)}`);
    expect(
      hostWakes.some((wake) => wake.hostId === WATCH_SLEEPING_HOST_ID && wake.wake),
      "Signal did not ask the account service to wake the host.",
    );
    return `${response.status} ${JSON.stringify(body)}`;
  });

  await check("A host that does not answer gets 504, and a ninth request in flight gets 429", async () => {
    const keys = await watchKeys();
    const ticket = await watchTicket(WATCH_SILENT_HOST_ID, keys);
    const requests = await Promise.all(
      Array.from({ length: 8 }, () =>
        watchBody(hostWatchKey.publicKey, WATCH_SILENT_HOST_ID, ticket, keys, sendCommand),
      ),
    );
    const pending = requests.map((request) => postWatch(ticket, request.body));
    await silentHost.peer.next(
      () => silentHost.peer.frames.filter((frame) => frame.includes('"type":"watch-delivery"')).length === 8,
      "eight watch deliveries",
    );
    const ninth = await watchBody(hostWatchKey.publicKey, WATCH_SILENT_HOST_ID, ticket, keys, sendCommand);
    const refused = await postWatch(ticket, ninth.body);
    const refusedBody = await refused.json();
    expect(
      refused.status === 429 && refusedBody.error === "rate_limited",
      `ninth: ${refused.status} ${JSON.stringify(refusedBody)}`,
    );
    const answers = await Promise.all(
      pending.map(async (response) => {
        const answer = await response;
        return { status: answer.status, error: (await answer.json()).error };
      }),
    );
    expect(
      answers.every((answer) => answer.status === 504 && answer.error === "timeout"),
      `answers: ${JSON.stringify(answers)}`,
    );
    return `ninth ${refused.status}; eight answers ${answers.map((answer) => answer.status).join(",")}`;
  });

  await check("A watch session gets 429 after 60 requests in a minute", async () => {
    const keys = await watchKeys();
    const ticket = await watchTicket(WATCH_OFFLINE_HOST_ID, keys);
    const statuses: number[] = [];
    for (let index = 0; index < 61; index += 1) {
      const request = await watchBody(hostWatchKey.publicKey, WATCH_OFFLINE_HOST_ID, ticket, keys, sendCommand);
      const response = await postWatch(ticket, request.body);
      await response.body?.cancel();
      statuses.push(response.status);
    }
    expect(
      statuses.slice(0, 60).every((status) => status === 503) && statuses[60] === 429,
      `statuses: ${statuses.join(",")}`,
    );
    return `60 answers 503, the 61st ${statuses[60]}`;
  });

  await check("An address gets 429 after 120 watch requests in a minute", async () => {
    let attempts = 0;
    let last = 0;
    while (attempts < 130 && last !== 429) {
      const response = await postWatch("not-a-ticket", "{}");
      await response.body?.cancel();
      last = response.status;
      attempts += 1;
    }
    expect(last === 429, `last status ${last} after ${attempts} requests`);
    return `429 after ${attempts} more requests`;
  });

  await check("No frame and no log line holds a watch ticket, proof or sealed value", async () => {
    const logs = serviceOutput.join("\n");
    const leaked = watchSecrets.filter((secret) => logs.includes(secret));
    expect(watchSecrets.length >= 5, "No watch secret was captured.");
    expect(leaked.length === 0, `${leaked.length} watch values are in the log.`);
    expect(!logs.includes(WATCH_COMMAND_TEXT) && !logs.includes(WATCH_REPLY_TEXT), "A plaintext is in the log.");
    return `${watchSecrets.length} values checked against ${serviceOutput.length} log chunks`;
  });
  watchHost.peer.socket.close();
  silentHost.peer.socket.close();

  const reasonsBeforeRefusedTickets = await authFailureReasons(healthPort);
  await helloFails("A ticket signed by another key is refused", await remoteTicket({}, foreignKey));
  await helloFails(
    "A ticket of an expired remote session is refused",
    await remoteTicket({ sessionExpiresAt: Math.floor(Date.now() / 1_000) - 60 }),
  );
  await helloFails(
    "A ticket with an unsupported protocol range is refused",
    await remoteTicket({
      protocolMinimum: REMOTE_TICKET_PROTOCOL_VERSION + 1,
      protocolMaximum: REMOTE_TICKET_PROTOCOL_VERSION + 1,
    }),
  );
  await check("/metrics counts each refused ticket by its reason", async () => {
    const after = await authFailureReasons(healthPort);
    const growth = (reason: string) => (after.get(reason) ?? 0) - (reasonsBeforeRefusedTickets.get(reason) ?? 0);
    expect(growth("invalid") === 2, `invalid grew by ${growth("invalid")}, not 2.`);
    expect(growth("expired") === 1, `expired grew by ${growth("expired")}, not 1.`);
    return `invalid +${growth("invalid")}, expired +${growth("expired")}`;
  });
  await check("A session that the account service cannot check is closed with 1013 and no error", async () => {
    const peer = await connect(signalUrl);
    peer.socket.send(
      JSON.stringify({
        type: "hello",
        version: 1,
        peer: "host",
        token: await remoteTicket(
          { hostId: UNAVAILABLE_HOST_ID, membershipId: `${UNAVAILABLE_HOST_ID}:host` },
          privateKey,
          ISSUED_BEFORE_START,
        ),
      }),
    );
    const code = await withDeadline(peer.closed, "close after an unchecked hello");
    expect(code === 1013, `close code: ${code}`);
    expect(peer.frames.length === 0, `frames: ${peer.frames.join(" ").slice(0, 200)}`);
    return `closed with ${code} and no frame`;
  });
  await check("A revoked session that the account service cannot check is still refused", async () => {
    const body = JSON.stringify({ type: "remote-auth-changed", hostId: UNAVAILABLE_HOST_ID, authEpoch: 2 });
    const timestamp = nowSeconds();
    const revoked = await postAuthEvent(
      body,
      timestamp,
      hmac(AUTH_WEBHOOK_SECRET, `${timestamp}.${body}`, "base64url"),
    );
    expect(revoked.status === 204, `signed revoke: ${revoked.status}`);
    const peer = await connect(signalUrl);
    peer.socket.send(
      JSON.stringify({
        type: "hello",
        version: 1,
        peer: "host",
        token: await remoteTicket(
          { hostId: UNAVAILABLE_HOST_ID, membershipId: `${UNAVAILABLE_HOST_ID}:host` },
          privateKey,
          ISSUED_BEFORE_START,
        ),
      }),
    );
    const code = await withDeadline(peer.closed, "close after a revoked unchecked hello");
    expect(code === 1008, `close code: ${code}`);
    expect(
      peer.frames.some((frame) => frame.includes('"code":"authentication_required"')),
      `frames: ${peer.frames.join(" ").slice(0, 200)}`,
    );
    return `closed with ${code} and an authentication_required error`;
  });
  await check("A session that the account service calls inactive is refused", async () => {
    const peer = await connect(signalUrl);
    peer.socket.send(
      JSON.stringify({
        type: "hello",
        version: 1,
        peer: "host",
        token: await remoteTicket(
          { hostId: INACTIVE_HOST_ID, membershipId: `${INACTIVE_HOST_ID}:host` },
          privateKey,
          ISSUED_BEFORE_START,
        ),
      }),
    );
    const code = await withDeadline(peer.closed, "close after an inactive hello");
    expect(code === 1008, `close code: ${code}`);
    expect(
      peer.frames.some((frame) => frame.includes('"code":"authentication_required"')),
      `frames: ${peer.frames.join(" ").slice(0, 200)}`,
    );
    return `closed with ${code} and an authentication_required error`;
  });
  const burst = async (prefix: string) => {
    const tickets = await Promise.all(
      Array.from({ length: BURST_PEERS }, (_, index) => {
        const hostId = `${prefix}${index}`;
        return remoteTicket(
          { hostId, membershipId: `${hostId}:host`, userId: `owner-${hostId}` },
          privateKey,
          ISSUED_BEFORE_START,
        );
      }),
    );
    const peers = await Promise.all(tickets.map(() => connect(signalUrl)));
    try {
      for (const [index, peer] of peers.entries()) {
        peer.socket.send(JSON.stringify({ type: "hello", version: 1, peer: "host", token: tickets[index] }));
      }
      await Promise.all(
        peers.map((peer) => peer.next((frame) => frame.includes('"type":"ready"'), "ready after a burst hello")),
      );
    } finally {
      for (const peer of peers) peer.socket.close();
      await Promise.all(peers.map((peer) => peer.closed));
    }
    return controlPlaneCalls.filter((call) => call.hostIds.some((hostId) => hostId.startsWith(prefix)));
  };
  await check(
    `A burst of ${BURST_PEERS} hellos after a Signal start sends a few account service batch requests`,
    async () => {
      const batchesBefore = resumeBatches.length;
      const calls = await burst(`${BURST_HOST_PREFIX}batch-`);
      const batches = calls.filter((call) => call.path === "/v2/remote/resume/validate-batch");
      const single = calls.filter((call) => call.path === "/v2/remote/resume/validate");
      const sizes = resumeBatches.slice(batchesBefore);
      expect(single.length === 0, `${single.length} single checks`);
      expect(
        batches.length >= 1 && batches.length <= 3,
        `${batches.length} batch requests, expected 1 to 3 for ${BURST_PEERS} peers`,
      );
      expect(
        sizes.every((size) => size <= RESUME_BATCH_LIMIT) && sizes.reduce((sum, size) => sum + size, 0) === BURST_PEERS,
        `batch sizes: ${sizes.join(", ")}`,
      );
      return `${BURST_PEERS} peers ready with ${batches.length} batch requests (sizes ${sizes.join(", ")}) and no single check`;
    },
  );
  await check(
    `With no batch route, a burst of hellos sends at most ${RESUME_CHECK_CONCURRENCY} single checks at a time`,
    async () => {
      resumeBatchSupported = false;
      burstChecks.maximum = 0;
      const calls = await burst(`${BURST_HOST_PREFIX}single-`);
      const batches = calls.filter((call) => call.path === "/v2/remote/resume/validate-batch");
      const single = calls.filter((call) => call.path === "/v2/remote/resume/validate");
      expect(batches.length === 1, `${batches.length} refused batch requests, expected 1`);
      expect(single.length === BURST_PEERS, `${single.length} single checks, expected ${BURST_PEERS}`);
      expect(
        burstChecks.maximum === RESUME_CHECK_CONCURRENCY,
        `${burstChecks.maximum} checks at a time, expected ${RESUME_CHECK_CONCURRENCY}`,
      );
      return `${BURST_PEERS} peers ready after one 404; ${single.length} single checks, at most ${burstChecks.maximum} at a time`;
    },
  );
  await check("An ingress hello without a route ticket is refused", async () => {
    const peer = await connect(signalUrl);
    peer.socket.send(JSON.stringify({ type: "hello", version: 1, peer: "ingress", token: await remoteTicket() }));
    const code = await withDeadline(peer.closed, "close after an ingress hello with no route");
    expect(!peer.frames.some((frame) => frame.includes('"type":"ready"')), "Signal sent ready.");
    return `closed with ${code}`;
  });

  const refresh = async (): Promise<string> => {
    const before = ingress.frames.length;
    ingress.socket.send(JSON.stringify({ type: "turn-refresh", version: 1, connectionId: null }));
    const answer = JSON.parse(
      await ingress.next(
        (frame) => ingress.frames.indexOf(frame) >= before && frame.includes('"type":"ready"'),
        "ready after turn-refresh",
      ),
    );
    const usernames: unknown[] = (answer.iceServers ?? []).map((server: { username?: unknown }) => server.username);
    const username = usernames.find((value) => typeof value === "string");
    expect(typeof username === "string", `ready: ${JSON.stringify(answer).slice(0, 200)}`);
    return username;
  };
  const firstRefresh = await refresh();

  await check("A socket that sends no hello is closed after the hello deadline", async () => {
    const peer = await connect(signalUrl);
    const code = await Promise.race([
      peer.closed,
      new Promise<number>((_, reject) => setTimeout(() => reject(new Error("The idle socket stayed open.")), 45_000)),
    ]);
    expect(code === 1008, `close code: ${code}`);
    expect(
      peer.frames.some((frame) => frame.includes('"code":"authentication_required"')),
      `frames: ${peer.frames.join(" ").slice(0, 200)}`,
    );
    return `closed with ${code} and an authentication_required error`;
  });

  await check("A second turn-refresh soon after the first gets the same TURN credentials", async () => {
    const second = await refresh();
    expect(second !== "" && firstRefresh === second, "Signal made new TURN credentials for each turn-refresh.");
    return "both answers have the same TURN username";
  });

  await check(
    "After the clock skew margin, only tickets and route tickets issued before the Signal start are checked",
    async () => {
      await new Promise((wake) =>
        setTimeout(wake, Math.max(0, signalReadyAt + SIGNAL_START_CLOCK_SKEW_MILLISECONDS + 8_000 - Date.now())),
      );
      const hello = async (hostId: string, issuedAt?: number) =>
        JSON.stringify({
          type: "hello",
          version: 1,
          peer: "ingress",
          token: await remoteTicket({ hostId, membershipId: `${hostId}:host` }, privateKey, issuedAt),
          webhookRoute: await sign(
            { hid: hostId, routes: [{ id: `route-${hostId}`, linkedAt: 1_000 }] },
            WEBHOOK_ROUTE_AUDIENCE,
            privateKey,
            issuedAt,
          ),
        });
      const peers: Peer[] = [];
      try {
        for (const [hostId, issuedAt] of [
          [FRESH_HOST_ID, undefined],
          [OLD_HOST_ID, ISSUED_BEFORE_START],
        ] as const) {
          const peer = await connect(signalUrl);
          peers.push(peer);
          peer.socket.send(await hello(hostId, issuedAt));
          await peer.next((frame) => frame.includes('"type":"ready"'), `ingress ready for ${hostId}`);
        }
      } finally {
        for (const peer of peers) peer.socket.close();
      }
      const fresh = callsFor(FRESH_HOST_ID).map((call) => call.path);
      const old = callsFor(OLD_HOST_ID).map((call) => call.path);
      expect(fresh.length === 0, `new tickets: ${fresh.join(", ")}`);
      expect(
        old.some((path) => path.startsWith("/v2/remote/resume/validate")) &&
          old.includes("/v2/remote/webhook-route/validate"),
        `old tickets: ${old.join(", ")}`,
      );
      return `${Math.round((Date.now() - signalReadyAt) / 1_000)} s after the start: new tickets no check; old tickets ${old.join(", ")}`;
    },
  );

  await check("Signal signs each request to the account service", async () => {
    expect(controlPlaneCalls.length > 0, "Signal made no account service request.");
    const unsigned = controlPlaneCalls.filter((call) => !call.signed);
    expect(unsigned.length === 0, `unsigned: ${unsigned.map((call) => call.path).join(", ")}`);
    return `${controlPlaneCalls.length} requests, all signed: ${[...new Set(controlPlaneCalls.map((call) => call.path))].join(", ")}`;
  });

  const postGoogle = (body: unknown, ticket: string | null, contentType = "application/json") =>
    fetch(`${base}${GOOGLE_OAUTH_TOKEN_PATH}`, {
      method: "POST",
      headers: { "Content-Type": contentType, ...(ticket ? { Authorization: `Bearer ${ticket}` } : {}) },
      body: typeof body === "string" ? body : JSON.stringify(body),
    });
  const codeRequest = {
    grant: "authorization_code",
    clientId: GOOGLE_CLIENT_ID,
    code: GOOGLE_CODE,
    codeVerifier: GOOGLE_VERIFIER,
    redirectUri: "http://127.0.0.1:28417/mcp-auth",
  };
  await check("A Google token request without a ticket is refused", async () => {
    const calls = googleCalls.length;
    const response = await postGoogle(codeRequest, null);
    expect(response.status === 401, `status: ${response.status}`);
    expect(googleCalls.length === calls, "Signal called Google.");
    return "401, and Google got no request";
  });
  await check("A Google token request with a ticket of another key is refused", async () => {
    const response = await postGoogle(codeRequest, await remoteTicket({}, foreignKey));
    expect(response.status === 401, `status: ${response.status}`);
    return "401";
  });
  await check("A Google token request for another client is refused", async () => {
    const calls = googleCalls.length;
    const response = await postGoogle(
      { ...codeRequest, clientId: "999999999999-other.apps.googleusercontent.com" },
      await remoteTicket(),
    );
    expect(response.status === 400, `status: ${response.status}`);
    expect(googleCalls.length === calls, "Signal called Google.");
    return "400, and Google got no request";
  });
  await check("A Google token request with a redirect that is not loopback is refused", async () => {
    const response = await postGoogle(
      { ...codeRequest, redirectUri: "https://attacker.example/mcp-auth" },
      await remoteTicket(),
    );
    expect(response.status === 400, `status: ${response.status}`);
    return "400";
  });
  await check("A Google token request with an extra key, or not JSON, is refused", async () => {
    const extra = await postGoogle({ ...codeRequest, clientSecret: "x" }, await remoteTicket());
    const form = await postGoogle(
      new URLSearchParams({ grant: "refresh_token" }).toString(),
      await remoteTicket(),
      "application/x-www-form-urlencoded",
    );
    expect(extra.status === 400 && form.status === 400, `statuses: ${extra.status}, ${form.status}`);
    return "400 and 400";
  });
  await check("Signal exchanges a Google code with the client secret", async () => {
    const response = await postGoogle(codeRequest, await remoteTicket());
    const body = await response.json();
    const call = googleCalls.at(-1);
    expect(response.status === 200, `status: ${response.status}`);
    expect(response.headers.get("cache-control") === "no-store", "The answer can be cached.");
    expect(body.access_token === GOOGLE_ACCESS_TOKEN && body.refresh_token === GOOGLE_REFRESH_TOKEN, "No token set.");
    expect(
      call?.client_secret === GOOGLE_CLIENT_SECRET && call.redirect_uri === codeRequest.redirectUri,
      "Bad request to Google.",
    );
    return "200 with Google's token set; Google got the secret and the redirect";
  });
  await check("Signal refreshes a Google token, and passes Google's refusal on", async () => {
    const refreshed = await postGoogle(
      { grant: "refresh_token", clientId: GOOGLE_CLIENT_ID, refreshToken: GOOGLE_REFRESH_TOKEN },
      await remoteTicket(),
    );
    const refused = await postGoogle(
      { grant: "refresh_token", clientId: GOOGLE_CLIENT_ID, refreshToken: "1//e2e-revoked" },
      await remoteTicket(),
    );
    const refusal = await refused.json();
    expect(refreshed.status === 200, `refresh status: ${refreshed.status}`);
    expect(refused.status === 400 && refusal.error === "invalid_grant", `refusal: ${refused.status}`);
    return "200, then 400 invalid_grant as Google sent it";
  });
  await check("Google token requests of one host are rate limited", async () => {
    const ticket = await remoteTicket({ hostId: "host-google-rate-e2e" });
    const limit = (BURST_PEERS * 20) / 20;
    const statuses: number[] = [];
    while (statuses.length <= limit + 10 && !statuses.includes(429))
      statuses.push((await postGoogle({ ...codeRequest, code: "x" }, ticket)).status);
    expect(statuses.at(-1) === 429, `statuses: ${[...new Set(statuses)].join(", ")}`);
    expect(statuses.length === limit + 1, `the first 429 came at request ${statuses.length}, not ${limit + 1}`);
    return `requests 1 to ${limit} passed on, request ${statuses.length} got 429`;
  });
  await check("No log line holds the Google client secret, a code or a token", async () => {
    const values = [GOOGLE_CLIENT_SECRET, GOOGLE_CODE, GOOGLE_REFRESH_TOKEN, GOOGLE_ACCESS_TOKEN, GOOGLE_VERIFIER];
    const leaked = serviceOutput.filter((line) => values.some((value) => line.includes(value)));
    expect(leaked.length === 0, `${leaked.length} log chunks hold a Google value.`);
    return `${serviceOutput.length} log chunks checked`;
  });

  await check("Signal marks each TURN relay by its probe", async () => {
    const expected = [...LIVE_RELAYS.map((host) => `{host="${host}"} 1`), `{host="${DOWN_RELAY}"} 0`].map(
      (sample) => `openbot_remote_turn_relay_available${sample}`,
    );
    const deadline = Date.now() + WAIT_MS;
    let samples: string[] = [];
    while (Date.now() < deadline) {
      const page = await fetch(`http://127.0.0.1:${healthPort}/metrics`, {
        headers: { Authorization: `Bearer ${METRICS_TOKEN}` },
      }).then((response) => response.text());
      samples = page.split("\n").filter((line) => line.startsWith("openbot_remote_turn_relay_available{"));
      if (expected.every((sample) => samples.includes(sample))) return samples.join(", ");
      await new Promise((wake) => setTimeout(wake, 200));
    }
    throw new Error(`samples: ${samples.join(", ")}`);
  });
  const relayOf = async (hostId: string) => {
    const peer = await connect(signalUrl);
    peer.socket.send(
      JSON.stringify({
        type: "hello",
        version: 1,
        peer: "host",
        token: await remoteTicket({ hostId, membershipId: `${hostId}:host` }),
      }),
    );
    const ready = JSON.parse(await peer.next((frame) => frame.includes('"type":"ready"'), `ready of ${hostId}`));
    peer.socket.close();
    return relayHosts(ready);
  };
  await check("Each host gets one TURN relay, and only relays that allocate", async () => {
    const picks = new Map<string, string[]>();
    for (const hostId of RELAY_HOST_IDS) picks.set(hostId, await relayOf(hostId));
    const evidence = [...picks].map(([hostId, hosts]) => `${hostId}=${hosts.join("+")}`).join(", ");
    expect(
      [...picks.values()].every((hosts) => hosts.length === 1 && LIVE_RELAYS.includes(hosts[0] ?? "")),
      evidence,
    );
    const used = new Set([...picks.values()].flat());
    expect(
      LIVE_RELAYS.every((host) => used.has(host)),
      `not every live relay was used: ${evidence}`,
    );
    return evidence;
  });
  await check("Two sessions of one host get the same TURN relay", async () => {
    const [first, second] = [await relayOf(HOST_ID), await relayOf(HOST_ID)];
    expect(first.join() === second.join(), `first ${first.join()}, second ${second.join()}`);
    return `both ${first.join()}`;
  });
  await check("/health/turn reports the relay of TURN_HOST", async () => {
    const response = await fetch(`${base}/health/turn`);
    const body = await response.text();
    expect(response.status === 200 && body.includes('"status":"ready"'), `${response.status} ${body}`);
    return `${response.status} ${body}`;
  });

  await check("A ticket whose signal claim names another Signal is refused", async () => {
    const peer = await hello(signalUrl, await remoteTicket({ signal: "b" }));
    const code = await withDeadline(peer.closed, "close after a ticket of another Signal");
    expect(code === 1008, `close code: ${code}`);
    expect(
      peer.frames.some((frame) => frame.includes('"code":"authentication_required"')),
      `frames: ${peer.frames.join(" ").slice(0, 200)}`,
    );
    expect(!peer.frames.some((frame) => frame.includes('"type":"ready"')), "Signal sent ready.");
    return `closed with ${code} and an authentication_required error`;
  });
  await check("A ticket with the signal claim of this Signal works, and so does its resume token", async () => {
    const first = await helloReady(signalUrl, await remoteTicket({ signal: SIGNAL_ID }));
    const resumeToken = first.ready.resumeToken;
    expect(typeof resumeToken === "string", "The ready frame has no resume token.");
    first.peer.socket.close();
    const resumed = await helloReady(signalUrl, resumeToken);
    resumed.peer.socket.close();
    return "ready after the ticket and after its resume token";
  });
  await check("A ticket without a signal claim works on the entry", async () => {
    const { peer } = await helloReady(signalUrl, await remoteTicket());
    peer.socket.close();
    return "ready";
  });

  const dnsServer = await startEntryDns();
  entryDnsServer = dnsServer;
  const [entrySignalPort, entryHealthPort] = await Promise.all([freePort(), freePort()]);
  const secondSignal = spawn("bun", [resolve(ROOT, "remote/api/src/index.ts")], {
    cwd: resolve(ROOT, "remote/api"),
    env: {
      PATH: process.env.PATH ?? "",
      HOME: process.env.HOME ?? "",
      REMOTE_SIGNAL_HOST: "127.0.0.1",
      REMOTE_SIGNAL_PORT: String(entrySignalPort),
      REMOTE_HEALTH_PORT: String(entryHealthPort),
      REMOTE_TLS_DISABLED: "true",
      REMOTE_TICKET_PUBLIC_KEYS: JSON.stringify({ keys: [publicJwk] }),
      REMOTE_CONTROL_PLANE_URL: `http://127.0.0.1:${controlPlanePort}`,
      REMOTE_SESSION_SECRET: randomBytes(32).toString("base64url"),
      REMOTE_AUTH_WEBHOOK_SECRET: AUTH_WEBHOOK_SECRET,
      TURN_SHARED_SECRET: randomBytes(32).toString("base64url"),
      TURN_HOST: LIVE_RELAYS[0],
      TURN_PORT: String(turnServer.address().port),
      REMOTE_METRICS_TOKEN: METRICS_TOKEN,
      SIGNAL_ID,
      SIGNAL_ENTRY_HOST: ENTRY_HOST,
      SIGNAL_PUBLIC_IPV4: ENTRY_IPV4,
      SIGNAL_ENTRY_TEST_DNS_SERVER: `127.0.0.1:${dnsServer.address().port}`,
      SIGNAL_ENTRY_TEST_CHECK_SECONDS: "1",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  entryChild = secondSignal;
  secondSignal.stdout?.on("data", (chunk: Buffer) => serviceOutput.push(chunk.toString()));
  secondSignal.stderr?.on("data", (chunk: Buffer) => serviceOutput.push(chunk.toString()));
  const entryBase = `http://127.0.0.1:${entrySignalPort}`;
  const entrySignalUrl = `ws://127.0.0.1:${entrySignalPort}/v1/signal`;
  const entryTicket = (hostId: string, signal?: string) =>
    remoteTicket({ hostId, membershipId: `${hostId}:host`, ...(signal ? { signal } : {}) });
  const postEntryWebhook = () =>
    fetch(`${entryBase}${WEBHOOK_EVENTS_PATH}/${WEBHOOK_ROUTE}`, { method: "POST", body: "{}" });
  await waitForReady(`${entryBase}/health/ready`, secondSignal);

  await check("A Signal whose address the entry name has is the entry", async () => {
    const sample = await metricShows(entryHealthPort, `openbot_remote_signal_entry{signal="${SIGNAL_ID}"} 1`);
    const webhook = await postEntryWebhook();
    expect(webhook.status === 415, `webhook status: ${webhook.status}`);
    return `${sample}; webhook ${webhook.status}`;
  });
  const entryPeer = (await helloReady(entrySignalUrl, await entryTicket("host-entry-e2e"))).peer;
  const homedPeer = (await helloReady(entrySignalUrl, await entryTicket("host-homed-e2e", SIGNAL_ID))).peer;
  entryDns.address = OTHER_IPV4;
  await check("When the entry name names another machine, the Signal stops being the entry", async () => {
    const sample = await metricShows(entryHealthPort, `openbot_remote_signal_entry{signal="${SIGNAL_ID}"} 0`);
    return sample;
  });
  await check("The Signal closes the sockets without a signal claim with 1013 and no error", async () => {
    const code = await withDeadline(entryPeer.closed, "close of a socket without a signal claim");
    expect(code === 1013, `close code: ${code}`);
    expect(
      !entryPeer.frames.some((frame) => frame.includes('"type":"error"')),
      `frames: ${entryPeer.frames.join(" ").slice(0, 200)}`,
    );
    expect(homedPeer.socket.readyState === WebSocket.OPEN, "The socket with the signal claim was closed.");
    return `closed with ${code}; the socket with the signal claim stays open`;
  });
  await check("A ticket without a signal claim gets 1013 and no frame when the Signal is not the entry", async () => {
    const peer = await hello(entrySignalUrl, await entryTicket("host-entry-e2e"));
    const code = await withDeadline(peer.closed, "close after a hello without a signal claim");
    expect(code === 1013, `close code: ${code}`);
    expect(peer.frames.length === 0, `frames: ${peer.frames.join(" ").slice(0, 200)}`);
    return `closed with ${code} and no frame`;
  });
  await check("A ticket with the signal claim of the Signal works when it is not the entry", async () => {
    const { peer } = await helloReady(entrySignalUrl, await entryTicket("host-homed-e2e", SIGNAL_ID));
    peer.socket.close();
    return "ready";
  });
  await check("A Signal that is not the entry answers a signed webhook with 503 when no home takes it", async () => {
    const unsigned = await postEntryWebhook();
    expect(unsigned.status === 415, `unsigned webhook status: ${unsigned.status}`);
    const webhook = await fetch(`${entryBase}${WEBHOOK_EVENTS_PATH}/${WEBHOOK_ROUTE}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        [WEBHOOK_TIMESTAMP_HEADER]: nowSeconds(),
        [WEBHOOK_DELIVERY_ID_HEADER]: "delivery-not-entry",
        [WEBHOOK_SIGNATURE_HEADER]: `sha256=${"a".repeat(64)}`,
      },
      body: "{}",
    });
    expect(webhook.status === 503, `webhook status: ${webhook.status}`);
    const health = await fetch(`${entryBase}/health/ready`);
    expect(health.status === 200, `health status: ${health.status}`);
    return `unsigned ${unsigned.status} as on the entry; signed ${webhook.status}; health ${health.status}`;
  });
  await check("A Signal that is not the entry answers a watch request without a signal claim with 503", async () => {
    const keys = await watchKeys();
    const ticket = await watchTicket(WATCH_HOST_ID, keys);
    const request = await watchBody(hostWatchKey.publicKey, WATCH_HOST_ID, ticket, keys, sendCommand);
    const response = await fetch(`${entryBase}${WATCH_RELAY_PATH}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${ticket}`, "Content-Type": "application/json" },
      body: request.body,
    });
    const body = await response.json();
    expect(response.status === 503 && body.error === "host_offline", `${response.status} ${JSON.stringify(body)}`);
    return `${response.status} ${JSON.stringify(body)}`;
  });
  homedPeer.socket.close();
  entryDns.address = ENTRY_IPV4;
  await check("When the entry name names the Signal again, it is the entry again", async () => {
    const sample = await metricShows(entryHealthPort, `openbot_remote_signal_entry{signal="${SIGNAL_ID}"} 1`);
    const { peer } = await helloReady(entrySignalUrl, await entryTicket("host-entry-e2e"));
    peer.socket.close();
    return `${sample}; a ticket without a signal claim is ready`;
  });

  if (process.argv.includes("--desktop-relay")) {
    await check("Desktop peers select one path and close it in private mode", async () => {
      const { checkDesktopRelay } = await import("./team-relay-desktop-e2e");
      return checkDesktopRelay(signalUrl, async () => {
        const hostId = randomUUID();
        return {
          host: await remoteTicket({ hostId }),
          client: await remoteTicket({ hostId, role: "member", membershipId: randomUUID() }),
        };
      });
    });
  }

  await check("No log line holds a Team relay grant", async () => {
    const logs = serviceOutput.join("");
    expect(
      teamRelaySecrets.length > 0 && teamRelaySecrets.every((grant) => !logs.includes(grant)),
      "The log check failed.",
    );
    return `${teamRelaySecrets.length} grants checked`;
  });
  await check("No frame and no log line holds the Telegram bot token", async () => {
    const framesWithToken = allFrames.filter((frame) => frame.includes(BOT_TOKEN_SECRET));
    const logsWithToken = serviceOutput.filter((line) => line.includes(BOT_TOKEN_SECRET));
    expect(allFrames.length > 0, "No frame was captured.");
    expect(framesWithToken.length === 0, `${framesWithToken.length} frames hold the token.`);
    expect(logsWithToken.length === 0, `${logsWithToken.length} log chunks hold the token.`);
    return `${allFrames.length} frames and ${serviceOutput.length} log chunks checked`;
  });
  await check("No log line holds a webhook URL token", async () => {
    const logsWithToken = serviceOutput.filter((line) => line.includes(SENDER_URL_TOKEN));
    expect(logsWithToken.length === 0, `${logsWithToken.length} log chunks hold the URL token.`);
    return `${serviceOutput.length} log chunks checked`;
  });
} catch (error) {
  record("Signal starts and admits a host", false, error instanceof Error ? error.message : String(error));
} finally {
  child.kill("SIGTERM");
  entryChild?.kill("SIGTERM");
  entryDnsServer?.close();
  controlPlane.close();
  google.close();
  botApi.close();
  turnServer.close();
}

mkdirSync(OUT, { recursive: true });
const failed = checks.filter((item) => !item.passed);
const report = {
  service: "remote/api",
  checks,
  passed: checks.length - failed.length,
  failed: failed.length,
  skipped: [
    "Upload token works once: the first upload calls the real Bot API, whose origin Signal does not take from its configuration.",
    "File token download: it downloads from the real Bot API.",
    "Webhook acknowledgement only from the receiving socket: it needs a full delivery and commit exchange.",
    "Discord routes: they need the real Discord Gateway.",
  ],
};
writeFileSync(resolve(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
logger.info(`Wrote .openbot-build/signal-security-e2e/report.json: ${report.passed} passed, ${report.failed} failed.`);
process.exit(failed.length === 0 ? 0 : 1);
