import { type ChildProcess, spawn } from "node:child_process";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";
import type { MessagingPlatform } from "@openbot/contracts/ipc";
import type { RemoteAuthEvent } from "@openbot/contracts/signal-protocol/auth-events";
import { INGRESS_RESUME_CAPABILITY } from "@openbot/contracts/signal-protocol/ingress-resume";
import { SLACK_EVENTS_PATH } from "@openbot/contracts/signal-protocol/slack-route";
import { TELEGRAM_UPDATES_PATH } from "@openbot/contracts/signal-protocol/telegram-route";
import {
  WEBHOOK_DELIVERY_ID_HEADER,
  WEBHOOK_EVENTS_PATH,
  WEBHOOK_SIGNATURE_HEADER,
  WEBHOOK_TIMESTAMP_HEADER,
} from "@openbot/contracts/signal-protocol/webhook-route";
import { Effect, Schema } from "effect";
import { CentralAuthManager } from "../src/main/central-auth-manager";
import { RemoteWorkflowError, toRemoteWorkflowError } from "../src/main/remote-service-effects";
import { SignalIngress } from "../src/main/signal-ingress";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", "signal-ingress-resume");
const BOT_ID = "777000333";
const SLACK_APP_ID = "A0INGRESS1";
const SLACK_SIGNING_SECRET = randomBytes(24).toString("base64url");
const TELEGRAM_WEBHOOK_SECRET = randomBytes(32).toString("base64url");
const AUTH_WEBHOOK_SECRET = randomBytes(32).toString("base64url");
const SESSION_SECRET = randomBytes(32).toString("base64url");
const HANDOFF_TOKEN = randomBytes(32).toString("base64url");
const TURN_SECRET = randomBytes(32).toString("base64url");
const HANDOFF_TOKEN_HEADER = "OpenBot-Handoff-Token";
const HANDOFF_CLOSE_CODE = 1012;
const POLICY_VIOLATION_CLOSE_CODE = 1008;
const WAIT_MS = 20_000;
const MOVE_WAIT_MS = 45_000;
const SIGNAL_START_WINDOW_MS = 6_000;
const QUIET_MS = 2_000;

interface Check {
  name: string;
  passed: boolean;
  detail?: unknown;
}

const checks: Check[] = [];
const check = (name: string, passed: boolean, detail?: unknown) =>
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });

const ShimStats = Schema.Struct({
  requests: Schema.Array(Schema.String),
  d1: Schema.Struct({ roundTrips: Schema.Number, statements: Schema.Number, batches: Schema.Number }),
});
const decodeStats = Schema.decodeUnknownSync(Schema.fromJsonString(ShimStats));
const SeededRoutes = Schema.Struct({
  slackTeamId: Schema.String,
  telegramChatId: Schema.String,
  webhookRouteId: Schema.String,
});
type SeededRoutes = typeof SeededRoutes.Type;
const decodeSeeded = Schema.decodeUnknownSync(Schema.fromJsonString(SeededRoutes));
const IssuedTicket = Schema.Struct({ ticket: Schema.String });
const decodeIssued = Schema.decodeUnknownSync(Schema.fromJsonString(IssuedTicket));
const Frame = Schema.Struct({
  type: Schema.String,
  resumeToken: Schema.optional(Schema.String),
  token: Schema.optional(Schema.String),
  expiresAt: Schema.optional(Schema.Number),
  capabilities: Schema.optional(Schema.Array(Schema.String)),
  requestId: Schema.optional(Schema.String),
  routeId: Schema.optional(Schema.String),
  message: Schema.optional(Schema.String),
});
type Frame = typeof Frame.Type;
const decodeFrame = Schema.decodeUnknownSync(Schema.fromJsonString(Frame));
const RouteId = Schema.Struct({ id: Schema.String });
const ControlBody = Schema.Struct({
  claims: Schema.optional(Schema.Array(Schema.Struct({}))),
  teams: Schema.optional(Schema.Array(RouteId)),
  routes: Schema.optional(Schema.Array(RouteId)),
  guilds: Schema.optional(Schema.Array(RouteId)),
  chats: Schema.optional(
    Schema.Array(Schema.Struct({ id: Schema.String, botId: Schema.String, linkedAt: Schema.Number })),
  ),
  after: Schema.optional(Schema.Struct({ attemptedAt: Schema.Number, eventId: Schema.String })),
});
const decodeControlBody = Schema.decodeUnknownSync(Schema.fromJsonString(ControlBody));

interface ShimBody {
  hostId?: string;
  machineToken?: string;
}

interface RawHelloFields {
  token: string;
  webhookRoute?: string;
  ingressResume?: boolean;
}

interface Scenarios {
  handoff?: unknown;
  revokedRoute?: unknown;
  coldStart?: unknown;
}

function freePort(): Promise<number> {
  return new Promise((resolvePort, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      server.close(() =>
        typeof address === "object" && address ? resolvePort(address.port) : reject(new Error("No port.")),
      );
    });
  });
}

async function waitFor(condition: () => boolean | Promise<boolean>, label: string, timeoutMs = WAIT_MS) {
  const deadline = Date.now() + timeoutMs;
  while (!(await condition())) {
    if (Date.now() > deadline) throw new Error(`Timed out: ${label}.`);
    await Bun.sleep(25);
  }
}

const hmac = (secret: string, text: string) => createHmac("sha256", secret).update(text).digest("hex");

const output: string[] = [];
const children: ChildProcess[] = [];
const stateDirs: string[] = [];

const botApi = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  fetch: () =>
    Response.json({ ok: true, result: { id: Number(BOT_ID), is_bot: true, username: "resume_bot", message_id: 1 } }),
});

const controlCalls: string[] = [];
const authEvents: Array<{ eventId: string; attemptedAt: number; payload: string }> = [];
const validateCalls = () => controlCalls.filter((path) => path.includes("validate")).length;

const controlPlane = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  async fetch(request) {
    const path = new URL(request.url).pathname;
    const text = await request.text();
    const body = decodeControlBody(text || "{}");
    controlCalls.push(path);
    const ids = (entries: readonly { id: string }[] | undefined) => (entries ?? []).map((entry) => entry.id);
    if (path === "/v2/remote/resume/validate") return Response.json({ valid: true });
    if (path === "/v2/remote/resume/validate-batch")
      return Response.json({ valid: (body.claims ?? []).map(() => true) });
    if (path === "/v2/remote/slack-route/validate") return Response.json({ teams: ids(body.teams) });
    if (path === "/v2/remote/webhook-route/validate") return Response.json({ routes: ids(body.routes) });
    if (path === "/v2/remote/telegram-route/validate") return Response.json({ chats: body.chats ?? [] });
    if (path === "/v2/remote/discord-route/validate") return Response.json({ guilds: ids(body.guilds) });
    if (path === "/v2/remote/auth-events") {
      const after = body.after ?? { attemptedAt: 0, eventId: "" };
      const events = authEvents.filter(
        (event) =>
          event.attemptedAt > after.attemptedAt ||
          (event.attemptedAt === after.attemptedAt && event.eventId > after.eventId),
      );
      return Response.json({ events, more: false });
    }
    return new Response("not found", { status: 404 });
  },
});

function start(command: string, env: Record<string, string>, cwd = ROOT): ChildProcess {
  const child = spawn("bun", [command], {
    cwd,
    env: { PATH: process.env.PATH ?? "", HOME: process.env.HOME ?? "", ...env },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout?.on("data", (chunk: Buffer) => output.push(chunk.toString()));
  child.stderr?.on("data", (chunk: Buffer) => output.push(chunk.toString()));
  children.push(child);
  return child;
}

const [signalPort, healthA, healthB, turnPort] = await Promise.all([freePort(), freePort(), freePort(), freePort()]);
const signalUrl = `ws://127.0.0.1:${signalPort}/v1/signal`;
const signalHttp = `http://127.0.0.1:${signalPort}`;

const shim = spawn("bun", [resolve(ROOT, "apps/auth-api/scripts/ingress-tickets-worker.ts")], {
  cwd: ROOT,
  env: {
    PATH: process.env.PATH ?? "",
    HOME: process.env.HOME ?? "",
    INGRESS_E2E_SIGNAL_URL: signalUrl,
    INGRESS_E2E_TELEGRAM_BOT_ID: BOT_ID,
  },
  stdio: ["ignore", "pipe", "pipe"],
});
children.push(shim);
shim.stderr?.on("data", (chunk: Buffer) => output.push(chunk.toString()));
const shimReady = await new Promise<{ port: number; publicJwk: unknown }>((resolveReady, reject) => {
  if (!shim.stdout) return reject(new Error("No shim output."));
  const lines = createInterface({ input: shim.stdout });
  lines.once("line", (line) => resolveReady(JSON.parse(line)));
  shim.once("exit", (code) => reject(new Error(`The Worker shim exited with code ${code}.`)));
});
const accountUrl = `http://127.0.0.1:${shimReady.port}`;
const shimCall = async (path: string, body: ShimBody = {}) =>
  (await fetch(`${accountUrl}${path}`, { method: "POST", body: JSON.stringify(body) })).text();
const shimRequests = async () => [...decodeStats(await shimCall("/__stats")).requests];

interface SignalProcess {
  name: string;
  child: ChildProcess;
  healthPort: number;
  exited: Promise<number | null>;
}

function startSignal(name: string, healthPort: number, peerPort: number, stateDir: string): SignalProcess {
  const child = start(
    resolve(ROOT, "remote/api/src/index.ts"),
    {
      REMOTE_SIGNAL_HOST: "127.0.0.1",
      REMOTE_SIGNAL_PORT: String(signalPort),
      REMOTE_HEALTH_PORT: String(healthPort),
      REMOTE_TLS_DISABLED: "true",
      REMOTE_TICKET_PUBLIC_KEYS: JSON.stringify({ keys: [shimReady.publicJwk] }),
      REMOTE_CONTROL_PLANE_URL: `http://127.0.0.1:${controlPlane.port}`,
      REMOTE_SESSION_SECRET: SESSION_SECRET,
      REMOTE_AUTH_WEBHOOK_SECRET: AUTH_WEBHOOK_SECRET,
      TURN_SHARED_SECRET: TURN_SECRET,
      TURN_HOST: "127.0.0.1",
      TURN_PORT: String(turnPort),
      REMOTE_HANDOFF_TOKEN: HANDOFF_TOKEN,
      REMOTE_HANDOFF_PEER_PORT: String(peerPort),
      REMOTE_STATE_DIR: stateDir,
      REMOTE_DRAIN_SECONDS: "2",
      REMOTE_STATE_SNAPSHOT_SECONDS: "1",
      SIGNAL_ID: "a",
      TELEGRAM_BOT_TOKENS: `${BOT_ID}:${randomBytes(24).toString("base64url")}`,
      TELEGRAM_WEBHOOK_SECRET,
      SLACK_SIGNING_SECRET: `${SLACK_APP_ID}:${SLACK_SIGNING_SECRET}`,
      TELEGRAM_TEST_API_ORIGIN: `http://127.0.0.1:${botApi.port}`,
    },
    resolve(ROOT, "remote/api"),
  );
  const exited = new Promise<number | null>((resolveExit) => child.once("exit", (code) => resolveExit(code)));
  return { name, child, healthPort, exited };
}

async function waitReady(signal: SignalProcess) {
  await waitFor(
    () =>
      fetch(`http://127.0.0.1:${signal.healthPort}/health/ready`).then(
        (response) => response.ok,
        () => false,
      ),
    `${signal.name} ready`,
    30_000,
  );
}

function drain(signal: SignalProcess) {
  return fetch(`http://127.0.0.1:${signal.healthPort}/handoff/drain`, {
    method: "POST",
    headers: { "Content-Type": "application/json", [HANDOFF_TOKEN_HEADER]: HANDOFF_TOKEN },
    body: "{}",
  });
}

function newStateDir() {
  const dir = mkdtempSync(join(tmpdir(), "openbot-ingress-resume-"));
  stateDirs.push(dir);
  return dir;
}

async function postAuthEvent(event: RemoteAuthEvent) {
  const body = JSON.stringify(event);
  authEvents.push({ eventId: randomUUID(), attemptedAt: Date.now(), payload: body });
  const timestamp = String(Math.floor(Date.now() / 1_000));
  return fetch(`${signalHttp}/internal/auth-events`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "OpenBot-Timestamp": timestamp,
      "OpenBot-Signature": createHmac("sha256", AUTH_WEBHOOK_SECRET).update(`${timestamp}.${body}`).digest("base64url"),
    },
    body,
  });
}

const sessionRoot = mkdtempSync(join(tmpdir(), "ingress-resume-"));

interface Probe {
  hostId: string;
  ingress: SignalIngress;
  seeded: SeededRoutes;
  webhooks: boolean;
  delivered: string[];
  slackBodyBytes: number[];
  states: string[];
  onlineCount: () => number;
  release: () => void;
}

async function probe(hostId: string, platforms: readonly MessagingPlatform[], webhooks: boolean): Promise<Probe> {
  const machineToken = randomBytes(24).toString("base64url");
  const centralAuth = new CentralAuthManager({
    apiUrl: accountUrl,
    storagePath: join(sessionRoot, `${hostId}.bin`),
    encrypt: (value) => Buffer.from(value),
    decrypt: (value) => value.toString(),
  });
  centralAuth.useHostCredential(hostId, machineToken);
  const seeded = decodeSeeded(await shimCall("/__host", { hostId, machineToken }));
  const ingress = new SignalIngress({
    hostId: () => hostId,
    signedIn: () => true,
    issueTicket: (id) => centralAuth.issueRemoteHostTicket(id).pipe(toRemoteWorkflowError),
    issueSlackRoute: (id) => centralAuth.issueSlackRoute(id).pipe(toRemoteWorkflowError),
    issueDiscordRoute: (id) => centralAuth.issueDiscordRoute(id).pipe(toRemoteWorkflowError),
    issueWebhookRoute: (id) => centralAuth.issueWebhookRoute(id).pipe(toRemoteWorkflowError),
    issueTelegramRoute: (id) => centralAuth.issueTelegramRoute(id).pipe(toRemoteWorkflowError),
    issueIngressTickets: (id, routes, ingressHome) =>
      centralAuth.issueIngressTickets(id, routes, ingressHome).pipe(toRemoteWorkflowError),
    issueGitHubRoute: () => Effect.fail(new RemoteWorkflowError({ cause: new Error("GitHub is not used.") })),
  });
  const states: string[] = [];
  const delivered: string[] = [];
  const slackBodyBytes: number[] = [];
  ingress.onState((state) => states.push(state));
  ingress.handle((workspaceId, delivery) =>
    Effect.sync(() => {
      delivered.push(`${delivery.platform}:${workspaceId}`);
      if (delivery.platform === "slack") slackBodyBytes.push(delivery.body.byteLength);
      return { status: 200 as const };
    }),
  );
  ingress.handleWebhooks((delivery) =>
    Effect.sync(() => {
      delivered.push(`webhook:${delivery.routeId}`);
      return { status: 202 as const };
    }),
  );
  const releases = [
    ...platforms.map((platform) => ingress.acquire(platform)),
    ...(webhooks ? [ingress.acquireWebhooks()] : []),
  ];
  return {
    hostId,
    ingress,
    seeded,
    webhooks,
    delivered,
    slackBodyBytes,
    states,
    onlineCount: () => states.filter((state) => state === "online").length,
    release: () => {
      for (const release of releases) release();
    },
  };
}

let updateId = 0;

const LARGE_SLACK_BODY_BYTES = 300 * 1024;

async function deliverSlackBody(entry: Probe, bytes: number) {
  entry.slackBodyBytes.length = 0;
  const timestamp = String(Math.floor(Date.now() / 1_000));
  updateId += 1;
  const empty = JSON.stringify({
    type: "event_callback",
    api_app_id: SLACK_APP_ID,
    team_id: entry.seeded.slackTeamId,
    event_id: `Ev${updateId}`,
    event: { type: "app_mention", user: "U0SENDER", channel: "C0INGRESS", text: "", ts: `${updateId}.000001` },
  });
  const body = empty.replace('"text":""', `"text":"${"x".repeat(bytes - empty.length)}"`);
  const response = await fetch(`${signalHttp}${SLACK_EVENTS_PATH}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-slack-request-timestamp": timestamp,
      "x-slack-signature": `v0=${hmac(SLACK_SIGNING_SECRET, `v0:${timestamp}:${body}`)}`,
    },
    body,
  });
  return { status: response.status, bodyBytes: [...entry.slackBodyBytes] };
}

async function deliver(entry: Probe) {
  entry.delivered.length = 0;
  const timestamp = String(Math.floor(Date.now() / 1_000));
  updateId += 1;
  const slackBody = JSON.stringify({
    type: "event_callback",
    api_app_id: SLACK_APP_ID,
    team_id: entry.seeded.slackTeamId,
    event_id: `Ev${updateId}`,
    event: { type: "app_mention", user: "U0SENDER", channel: "C0INGRESS", text: "ping", ts: `${updateId}.000001` },
  });
  const slack = await fetch(`${signalHttp}${SLACK_EVENTS_PATH}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-slack-request-timestamp": timestamp,
      "x-slack-signature": `v0=${hmac(SLACK_SIGNING_SECRET, `v0:${timestamp}:${slackBody}`)}`,
    },
    body: slackBody,
  });
  const telegramSecret = createHmac("sha256", TELEGRAM_WEBHOOK_SECRET)
    .update(`telegram-webhook:${BOT_ID}`)
    .digest("base64url");
  const telegram = await fetch(`${signalHttp}${TELEGRAM_UPDATES_PATH}/${BOT_ID}`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-telegram-bot-api-secret-token": telegramSecret },
    body: JSON.stringify({
      update_id: updateId,
      message: {
        message_id: updateId,
        chat: { id: Number(entry.seeded.telegramChatId), type: "supergroup" },
        text: "ping",
      },
    }),
  });
  const webhook = await fetch(`${signalHttp}${WEBHOOK_EVENTS_PATH}/${entry.seeded.webhookRouteId}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      [WEBHOOK_TIMESTAMP_HEADER]: timestamp,
      [WEBHOOK_DELIVERY_ID_HEADER]: `delivery-${updateId}`,
      [WEBHOOK_SIGNATURE_HEADER]: `sha256=${"0".repeat(64)}`,
    },
    body: JSON.stringify({ ping: updateId }),
  });
  const expected = [`slack:${entry.seeded.slackTeamId}`, `telegram:${entry.seeded.telegramChatId}`];
  if (entry.webhooks) expected.push(`webhook:${entry.seeded.webhookRouteId}`);
  await waitFor(() => expected.every((key) => entry.delivered.includes(key)), "deliveries", 5_000).catch(
    () => undefined,
  );
  return {
    status: { slack: slack.status, telegram: telegram.status, webhook: webhook.status },
    delivered: [...entry.delivered],
    expected,
    passed: expected.every((key) => entry.delivered.includes(key)),
  };
}

interface RawPeer {
  socket: WebSocket;
  frames: Frame[];
  closed: Promise<number>;
  next(type: string, timeoutMs?: number): Promise<Frame | null>;
}

function connect(): Promise<RawPeer> {
  return new Promise((resolvePeer, reject) => {
    const socket = new WebSocket(signalUrl);
    const frames: Frame[] = [];
    const closed = new Promise<number>((resolveClose) =>
      socket.addEventListener("close", (event) => resolveClose(event.code)),
    );
    socket.addEventListener("message", (event) => {
      const frame = decodeFrame(String(event.data));
      frames.push(frame);
      if (frame.type === "webhook-delivery" && frame.requestId)
        socket.send(
          JSON.stringify({ type: "webhook-delivery-result", version: 1, requestId: frame.requestId, status: 202 }),
        );
    });
    socket.addEventListener("error", () => reject(new Error("The WebSocket failed.")));
    socket.addEventListener("open", () =>
      resolvePeer({
        socket,
        frames,
        closed,
        next: async (type, timeoutMs = WAIT_MS) => {
          await Promise.race([
            waitFor(() => frames.some((frame) => frame.type === type), type, timeoutMs).catch(() => undefined),
            closed,
          ]);
          return frames.find((frame) => frame.type === type) ?? null;
        },
      }),
    );
  });
}

async function rawHello(hello: RawHelloFields) {
  const peer = await connect();
  peer.socket.send(JSON.stringify({ type: "hello", version: 1, peer: "ingress", ...hello }));
  const outcome = await Promise.race([
    peer.next("ready").then((ready) => ({ ready, code: null })),
    peer.closed.then((code) => ({ ready: null, code })),
  ]);
  return { peer, ...outcome };
}

async function rawHost(hostId: string) {
  const machineToken = randomBytes(24).toString("base64url");
  const seeded = decodeSeeded(await shimCall("/__host", { hostId, machineToken }));
  const issue = async (action: string) => {
    const response = await fetch(`${accountUrl}/v2/remote/hosts/${hostId}/${action}`, {
      method: "POST",
      body: JSON.stringify({ machineToken }),
    });
    return decodeIssued(await response.text()).ticket;
  };
  return { seeded, issue };
}

const deliveredRaw = (peer: RawPeer, routeId: string) =>
  peer.frames.some((frame) => frame.type === "webhook-delivery" && frame.routeId === routeId);

function postRawWebhook(routeId: string) {
  return fetch(`${signalHttp}${WEBHOOK_EVENTS_PATH}/${routeId}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      [WEBHOOK_TIMESTAMP_HEADER]: String(Math.floor(Date.now() / 1_000)),
      [WEBHOOK_DELIVERY_ID_HEADER]: randomUUID(),
      [WEBHOOK_SIGNATURE_HEADER]: `sha256=${"0".repeat(64)}`,
    },
    body: "{}",
  }).then((response) => response.status);
}

async function moved(entries: Probe[], label: string) {
  const before = entries.map((entry) => entry.onlineCount());
  return () =>
    waitFor(
      () =>
        entries.every(
          (entry, index) => entry.onlineCount() > (before[index] ?? 0) && entry.ingress.state() === "online",
        ),
      label,
      MOVE_WAIT_MS,
    );
}

const scenarios: Scenarios = {};
const probes: Probe[] = [];
const resumeCounts = (requests: string[], hostIds: string[]) =>
  requests.filter((path) => hostIds.some((hostId) => path.includes(`/${hostId}/`))).length;

try {
  const signalA = startSignal("A", healthA, healthB, newStateDir());
  await waitReady(signalA);
  await Bun.sleep(SIGNAL_START_WINDOW_MS);

  const full = await probe("host-resume-full", ["slack", "telegram"], true);
  const partial = await probe("host-resume-partial", ["slack", "telegram"], false);
  probes.push(full, partial);
  await waitFor(
    () => probes.every((entry) => entry.ingress.state() === "online") && full.ingress.webhookReady(),
    "desktops online on A",
  );
  const firstDeliveries = await Promise.all(probes.map(deliver));
  check(
    "Before the move: Signal delivers Slack, Telegram and webhook events to the real SignalIngress",
    firstDeliveries.every((entry) => entry.passed),
    firstDeliveries,
  );
  const largeSlack = await deliverSlackBody(full, LARGE_SLACK_BODY_BYTES);
  const largeSlackThen = await deliver(full);
  check(
    "A Slack event of 300 KiB reaches the real SignalIngress, and the socket stays open for the next event",
    largeSlack.status === 200 && largeSlack.bodyBytes.includes(LARGE_SLACK_BODY_BYTES) && largeSlackThen.passed,
    { large: largeSlack, next: largeSlackThen },
  );

  const oldHost = await rawHost("host-resume-old-hello");
  const oldWebhookRoute = await oldHost.issue("webhook-route");
  const oldHello = await rawHello({ token: await oldHost.issue("ticket"), webhookRoute: oldWebhookRoute });
  const oldReady = oldHello.ready;
  const oldGotToken = await oldHello.peer.next("ingress-resume", QUIET_MS);
  check(
    "An old hello (no ingressResume) is admitted and gets no ingress-resume message",
    oldReady !== null && oldGotToken === null,
    { capabilities: oldReady?.capabilities, ingressResume: oldGotToken !== null },
  );
  check(
    "Signal advertises the ingress-resume capability in ready",
    oldReady?.capabilities?.includes(INGRESS_RESUME_CAPABILITY) === true,
    oldReady?.capabilities,
  );

  const rawResumeHost = await rawHost("host-resume-raw");
  const optIn = await rawHello({
    token: await rawResumeHost.issue("ticket"),
    webhookRoute: await rawResumeHost.issue("webhook-route"),
    ingressResume: true,
  });
  const issuedFrame = await optIn.peer.next("ingress-resume");
  const preCutoffToken = issuedFrame?.token ?? null;
  check(
    "An ingressResume hello gets an ingress-resume token with an expiry of 10 minutes or less",
    preCutoffToken !== null &&
      typeof issuedFrame?.expiresAt === "number" &&
      issuedFrame.expiresAt - Math.floor(Date.now() / 1_000) <= 600,
    {
      expiresAt: issuedFrame?.expiresAt,
      length: preCutoffToken?.length,
      admitted: optIn.ready !== null,
      close: optIn.code,
      frames: optIn.peer.frames.map((frame) => frame.message ?? frame.type),
    },
  );

  await shimCall("/__reset");
  const validateBeforeMove = validateCalls();
  const controlBeforeMove = controlCalls.length;
  const signalB = startSignal("B", healthB, healthA, newStateDir());
  await waitReady(signalB);
  const firstMove = await moved(probes, "desktops back online on B");
  const drained = await drain(signalA);
  const oldClose = await oldHello.peer.closed;
  const oldRejoin = await rawHello({ token: oldReady?.resumeToken ?? "", webhookRoute: oldWebhookRoute });
  await firstMove();
  const exitA = await signalA.exited;
  const moveRequests = await shimRequests();
  const moveValidate = validateCalls() - validateBeforeMove;
  scenarios.handoff = {
    drain: drained.status,
    exitA,
    accountRequests: moveRequests,
    validateCalls: moveValidate,
    controlCalls: controlCalls.slice(controlBeforeMove),
  };
  check(
    "Handoff: the desktop ingress sockets move to the new process with 0 ingress-tickets calls",
    drained.status === 202 && resumeCounts(moveRequests, [full.hostId, partial.hostId]) === 0,
    scenarios.handoff,
  );
  check("Handoff: the moved ingress sockets make 0 validate calls", moveValidate === 0, scenarios.handoff);
  const movedDeliveries = await Promise.all(probes.map(deliver));
  check(
    "Handoff: Slack, Telegram and webhook events reach the hosts after the move",
    movedDeliveries.every((entry) => entry.passed),
    movedDeliveries,
  );
  const oldWebhookStatus = await postRawWebhook(oldHost.seeded.webhookRouteId);
  await waitFor(() => deliveredRaw(oldRejoin.peer, oldHost.seeded.webhookRouteId), "old hello webhook", 5_000).catch(
    () => undefined,
  );
  check(
    "Handoff: an old hello closes with 1012, resumes with its resume token and gets its webhook as today",
    oldClose === HANDOFF_CLOSE_CODE &&
      oldRejoin.ready !== null &&
      deliveredRaw(oldRejoin.peer, oldHost.seeded.webhookRouteId) &&
      (await oldRejoin.peer.next("ingress-resume", QUIET_MS)) === null,
    { close: oldClose, admitted: oldRejoin.ready !== null, webhook: oldWebhookStatus },
  );

  const revoked = await postAuthEvent({
    type: "webhook-route-revoked",
    routeId: full.seeded.webhookRouteId,
    through: Date.now(),
  });
  await shimCall("/__reset");
  const validateBeforeSecond = validateCalls();
  const signalA2 = startSignal("A2", healthA, healthB, newStateDir());
  await waitReady(signalA2);
  const secondMove = await moved(probes, "desktops back online on A2");
  await drain(signalB);
  await secondMove();
  await signalB.exited;
  const secondRequests = await shimRequests();
  const afterRevoke = await deliver(full);
  const partialAfterRevoke = await deliver(partial);
  scenarios.revokedRoute = {
    authEvent: revoked.status,
    accountRequests: secondRequests,
    validateCalls: validateCalls() - validateBeforeSecond,
    deliveries: afterRevoke,
  };
  check(
    "Revocation: a webhook route revoked before the move is dropped from the resumed socket",
    revoked.status === 204 &&
      afterRevoke.status.webhook >= 400 &&
      !afterRevoke.delivered.includes(`webhook:${full.seeded.webhookRouteId}`) &&
      afterRevoke.delivered.includes(`slack:${full.seeded.slackTeamId}`) &&
      afterRevoke.delivered.includes(`telegram:${full.seeded.telegramChatId}`),
    scenarios.revokedRoute,
  );
  check(
    "Revocation: the second move also makes 0 ingress-tickets and 0 validate calls",
    resumeCounts(secondRequests, [full.hostId, partial.hostId]) === 0 &&
      validateCalls() === validateBeforeSecond &&
      partialAfterRevoke.passed,
    { accountRequests: secondRequests, deliveries: partialAfterRevoke },
  );

  await shimCall("/__reset");
  const before = probes.map((entry) => entry.onlineCount());
  signalA2.child.kill("SIGKILL");
  await signalA2.exited;
  const signalC = startSignal("C", healthB, healthA, newStateDir());
  await waitReady(signalC);
  const refusal = preCutoffToken
    ? await rawHello({ token: preCutoffToken, ingressResume: true })
    : { ready: null, code: null, peer: null };
  check(
    "Cold start: a token from before the cutoff is refused with 1008",
    refusal.ready === null && refusal.code === POLICY_VIOLATION_CLOSE_CODE,
    { code: refusal.code },
  );
  await waitFor(
    () =>
      probes.every((entry, index) => entry.onlineCount() > (before[index] ?? 0) && entry.ingress.state() === "online"),
    "desktops back online on C",
    MOVE_WAIT_MS,
  );
  const coldRequests = await shimRequests();
  const coldDeliveries = await deliver(partial);
  scenarios.coldStart = { accountRequests: coldRequests, deliveries: coldDeliveries, refusal: refusal.code };
  check(
    "Cold start: the desktop drops the refused token, asks the account service for tickets and delivers again",
    coldRequests.some((path) => path.includes(`/${partial.hostId}/ingress-tickets`)) && coldDeliveries.passed,
    scenarios.coldStart,
  );
} catch (error) {
  check("the scenarios ran to the end", false, error instanceof Error ? error.message : String(error));
} finally {
  for (const entry of probes) {
    entry.release();
    await Effect.runPromise(entry.ingress.dispose());
  }
  for (const child of children) child.kill("SIGTERM");
  botApi.stop(true);
  controlPlane.stop(true);
  rmSync(sessionRoot, { recursive: true, force: true });
  for (const dir of stateDirs) rmSync(dir, { recursive: true, force: true });
}

const passed = checks.length > 0 && checks.every((entry) => entry.passed);
const report = {
  generatedAt: new Date().toISOString(),
  scenarios,
  checks,
  passed,
  ...(passed ? {} : { serviceOutput: output.join("").slice(-8_000) }),
};
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
for (const entry of checks) process.stdout.write(`${entry.passed ? "PASS" : "FAIL"} ${entry.name}\n`);
process.exit(passed ? 0 : 1);
