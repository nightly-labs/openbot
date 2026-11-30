import { type ChildProcess, spawn } from "node:child_process";
import { createHash, createHmac, randomBytes, randomUUID } from "node:crypto";
import { createSocket, type Socket } from "node:dgram";
import { mkdirSync, writeFileSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type Server } from "node:http";
import { createServer as createNetServer } from "node:net";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { IngressHomeRequest, IngressTicketRoute } from "@openbot/contracts/remote-control-plane";
import { decodeSignalServerMessage } from "@openbot/contracts/signal-protocol/decode";
import type { SignalClientMessage } from "@openbot/contracts/signal-protocol/messages";
import { TELEGRAM_UPDATES_PATH } from "@openbot/contracts/signal-protocol/telegram-route";
import { STANDARD_WEBHOOKS_FORMAT, WEBHOOK_EVENTS_PATH } from "@openbot/contracts/signal-protocol/webhook-route";
import { createOpenBotLogger } from "@openbot/logging";
import { Cause, Effect, Exit } from "effect";
import { decodeJwt } from "jose";
import { RemoteControlPlane } from "../src/server/remote-control-plane";
import { sqliteD1 } from "./sqlite-d1";

const ROOT = resolve(import.meta.dirname, "../../..");
const OUT = resolve(ROOT, ".openbot-build/signal-host-home-ingress");
const MIGRATIONS = join(ROOT, "apps", "auth-api", "migrations");
const WAIT_MS = 20_000;
const ENTRY_HOST = "signal.entry.test";
const ENTRY_IPV4 = "192.0.2.1";
const OTHER_IPV4 = "192.0.2.2";
const OWNER = "owner-host-home";
const HOST_ID = "host-home-ingress";
const MACHINE_TOKEN = randomBytes(32).toString("base64url");
const ROUTE_ID = "route-host-home";
const BOT_ID = "7000000001";
const BOT_TOKEN = `${BOT_ID}:host-home-bot-secret`;
const CHAT_ID = "-1009000001";
const DIRECT_CHAT_ID = "-1009000002";
const SIGNAL_START_RESUME_WINDOW_MS = 6_000;

const logger = createOpenBotLogger("signal-host-home-ingress-e2e");

const SESSION_SECRET = randomBytes(32).toString("base64url");
const AUTH_WEBHOOK_SECRET = randomBytes(32).toString("base64url");
const TURN_SECRET = randomBytes(32).toString("base64url");
const METRICS_TOKEN = randomBytes(32).toString("base64url");
const TELEGRAM_WEBHOOK_SECRET = randomBytes(32).toString("base64url");
const STANDARD_WEBHOOK_SECRET = randomBytes(32);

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

async function until(predicate: () => boolean | Promise<boolean>, label: string, limit = WAIT_MS): Promise<void> {
  const deadline = Date.now() + limit;
  while (!(await predicate())) {
    if (Date.now() > deadline) throw new Error(`Timed out: ${label}.`);
    await new Promise((wake) => setTimeout(wake, 50));
  }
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

function hmac(secret: string | Buffer, text: string) {
  return createHmac("sha256", secret).update(text).digest("base64url");
}

function readBody(request: IncomingMessage): Promise<string> {
  return new Promise((resolveBody, reject) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => resolveBody(Buffer.concat(chunks).toString()));
    request.on("error", reject);
  });
}

function startTurnServer(): Promise<Socket> {
  const socket = createSocket("udp4");
  socket.on("message", (request, sender) => {
    if (request.length < 20 || request.readUInt32BE(4) !== 0x2112a442) return;
    const header = Buffer.alloc(20);
    header.writeUInt16BE(request.readUInt16BE(0) | 0x0100, 0);
    request.copy(header, 4, 4, 20);
    socket.send(header, sender.port, sender.address);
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
          Buffer.from(ENTRY_IPV4.split(".").map(Number)),
        ])
      : Buffer.alloc(0);
    socket.send(Buffer.concat([header, query.subarray(12, questionEnd), answer]), sender.port, sender.address);
  });
  return new Promise((resolveSocket) => socket.bind(0, "127.0.0.1", () => resolveSocket(socket)));
}

function startBotApi(port: number): Promise<Server> {
  const server = createServer(async (request, response) => {
    await readBody(request);
    response.writeHead(200, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ ok: true, result: { message_id: 1 } }));
  });
  return new Promise((resolveServer) => server.listen(port, "127.0.0.1", () => resolveServer(server)));
}

async function migratedDatabase(): Promise<DatabaseSync> {
  const database = new DatabaseSync(":memory:");
  database.exec("PRAGMA foreign_keys = ON");
  for (const name of (await readdir(MIGRATIONS)).sort()) database.exec(await readFile(join(MIGRATIONS, name), "utf8"));
  const now = Date.now();
  database
    .prepare(
      "INSERT INTO users(id, identity_key, email, created_at, updated_at) VALUES (?, 'email:host-home', ?, 1, 1)",
    )
    .run(OWNER, "host-home-owner@example.test");
  database
    .prepare(
      `INSERT INTO remote_hosts(host_id, owner_user_id, name, machine_token_hash, signal_home, created_at, updated_at)
       VALUES (?, ?, 'Host home ingress', ?, 'b', 1, 1)`,
    )
    .run(HOST_ID, OWNER, createHash("sha256").update(MACHINE_TOKEN).digest("base64url"));
  database
    .prepare("INSERT INTO webhook_routes(route_id, host_id, account_id, connected_at) VALUES (?, ?, ?, ?)")
    .run(ROUTE_ID, HOST_ID, OWNER, now);
  return database;
}

async function signingKeys() {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const privateJwk = JSON.stringify({ ...(await crypto.subtle.exportKey("jwk", pair.privateKey)), kid: "home-1" });
  const publicJwk = { ...(await crypto.subtle.exportKey("jwk", pair.publicKey)), kid: "home-1", alg: "ES256" };
  return {
    publicJwk,
    bindings: {
      REMOTE_TICKET_PRIVATE_JWK: privateJwk,
      REMOTE_TICKET_PUBLIC_JWKS: JSON.stringify({ keys: [publicJwk] }),
      REMOTE_TICKET_KEY_ID: "home-1",
    },
  };
}

async function run<A>(operation: Effect.Effect<A, unknown>): Promise<A> {
  const exit = await Effect.runPromiseExit(operation);
  if (Exit.isSuccess(exit)) return exit.value;
  throw Cause.squash(exit.cause);
}

type HomeId = "a" | "b";

interface Home {
  id: HomeId;
  signalPort: number;
  healthPort: number;
  child: ChildProcess;
}

const serviceOutput: string[] = [];
const routeWakes: Array<{ platform: string; home: unknown }> = [];

function spawnHome(
  id: HomeId,
  publicIpv4: string,
  publicJwk: JsonWebKey,
  ports: { signal: number; health: number; controlPlane: number; turn: number; dns: number; botApi: number },
) {
  const child = spawn("bun", [resolve(ROOT, "remote/api/src/index.ts")], {
    cwd: resolve(ROOT, "remote/api"),
    env: {
      PATH: process.env.PATH ?? "",
      HOME: process.env.HOME ?? "",
      REMOTE_SIGNAL_HOST: "127.0.0.1",
      REMOTE_SIGNAL_PORT: String(ports.signal),
      REMOTE_HEALTH_HOST: "127.0.0.1",
      REMOTE_HEALTH_PORT: String(ports.health),
      REMOTE_TLS_DISABLED: "true",
      REMOTE_TICKET_PUBLIC_KEYS: JSON.stringify({ keys: [{ ...publicJwk, use: "sig" }] }),
      REMOTE_CONTROL_PLANE_URL: `http://127.0.0.1:${ports.controlPlane}`,
      REMOTE_SESSION_SECRET: SESSION_SECRET,
      REMOTE_AUTH_WEBHOOK_SECRET: AUTH_WEBHOOK_SECRET,
      TURN_SHARED_SECRET: TURN_SECRET,
      TURN_HOST: "127.0.0.1",
      TURN_PORT: String(ports.turn),
      REMOTE_METRICS_TOKEN: METRICS_TOKEN,
      SIGNAL_ID: id,
      SIGNAL_ENTRY_HOST: ENTRY_HOST,
      SIGNAL_PUBLIC_IPV4: publicIpv4,
      SIGNAL_ENTRY_TEST_DNS_SERVER: `127.0.0.1:${ports.dns}`,
      SIGNAL_ENTRY_TEST_CHECK_SECONDS: "1",
      SIGNAL_INGRESS_FORWARD_TEST_LOOPBACK: "true",
      TELEGRAM_BOT_TOKENS: BOT_TOKEN,
      TELEGRAM_WEBHOOK_SECRET,
      TELEGRAM_TEST_API_ORIGIN: `http://127.0.0.1:${ports.botApi}`,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout?.on("data", (chunk: Buffer) => serviceOutput.push(`[${id}] ${chunk.toString()}`));
  child.stderr?.on("data", (chunk: Buffer) => serviceOutput.push(`[${id}] ${chunk.toString()}`));
  return child;
}

async function metrics(home: Home): Promise<string> {
  const response = await fetch(`http://127.0.0.1:${home.healthPort}/metrics`, {
    headers: { Authorization: `Bearer ${METRICS_TOKEN}` },
  });
  return response.text();
}

function metric(text: string, name: string): number {
  const line = text.split("\n").find((value) => value.startsWith(`${name} `));
  return line ? Number(line.slice(name.length + 1)) : Number.NaN;
}

async function forwardCounters(home: Home) {
  const text = await metrics(home);
  return {
    forwarded: metric(text, 'openbot_remote_ingress_forwards_total{result="forwarded"}'),
    received: metric(text, 'openbot_remote_ingress_forwards_received_total{result="accepted"}'),
  };
}

async function waitForEntryState(home: Home, isEntry: boolean) {
  await until(
    async () => {
      if (home.child.exitCode !== null) throw new Error(`Signal ${home.id} exited with code ${home.child.exitCode}.`);
      const text = await metrics(home).catch(() => "");
      return metric(text, `openbot_remote_signal_entry{signal="${home.id}"}`) === (isEntry ? 1 : 0);
    },
    `Signal ${home.id} entry state ${isEntry}`,
    30_000,
  );
}

interface IngressHost {
  url: string;
  socket: WebSocket;
  resumeTokens: string[];
  webhooks: string[];
  telegram: Array<{ chatId: string; linked: boolean }>;
  closed: Promise<number>;
  ready: Promise<void>;
}

type IngressHello = Extract<SignalClientMessage, { type: "hello" }>;

function openIngressHost(url: string, hello: IngressHello): IngressHost {
  const socket = new WebSocket(url);
  const resumeTokens: string[] = [];
  const webhooks: string[] = [];
  const telegram: IngressHost["telegram"] = [];
  let markReady: () => void = () => {};
  let failReady: (error: Error) => void = () => {};
  const ready = new Promise<void>((resolveReady, rejectReady) => {
    markReady = resolveReady;
    failReady = rejectReady;
  });
  const closed = new Promise<number>((resolveClosed) =>
    socket.addEventListener("close", (event) => {
      failReady(new Error(`The ingress socket closed with ${event.code} before ready.`));
      resolveClosed(event.code);
    }),
  );
  ready.catch(() => {});
  socket.addEventListener("open", () => socket.send(JSON.stringify(hello)));
  socket.addEventListener("message", (event) => {
    const frame = decodeSignalServerMessage(JSON.parse(String(event.data)));
    if (frame?.type === "ready") markReady();
    if (frame?.type === "ingress-resume") resumeTokens.push(frame.token);
    if (frame?.type === "telegram-delivery") telegram.push({ chatId: frame.chatId, linked: frame.linked === true });
    if (frame?.type !== "webhook-delivery") return;
    webhooks.push(frame.deliveryId);
    socket.send(
      JSON.stringify({ type: "webhook-delivery-result", version: 1, requestId: frame.requestId, status: 202 }),
    );
  });
  return { url, socket, resumeTokens, webhooks, telegram, closed, ready };
}

async function readyWithin(host: IngressHost) {
  await Promise.race([
    host.ready,
    new Promise((_, reject) => setTimeout(() => reject(new Error("The ingress host got no ready.")), WAIT_MS)),
  ]);
}

function standardHeaders(deliveryId: string, body: string) {
  const timestamp = String(Math.floor(Date.now() / 1_000));
  const signed = Buffer.concat([Buffer.from(`${deliveryId}.${timestamp}.`), Buffer.from(body)]);
  return {
    "Content-Type": "application/json",
    "webhook-id": deliveryId,
    "webhook-timestamp": timestamp,
    "webhook-signature": `v1,${createHmac("sha256", STANDARD_WEBHOOK_SECRET).update(signed).digest("base64")}`,
  };
}

async function postWebhook(home: Home, deliveryId: string) {
  const body = JSON.stringify({ type: "e2e.host-home", deliveryId, at: randomUUID() });
  const response = await fetch(`http://127.0.0.1:${home.signalPort}${WEBHOOK_EVENTS_PATH}/${ROUTE_ID}`, {
    method: "POST",
    headers: standardHeaders(deliveryId, body),
    body,
    signal: AbortSignal.timeout(30_000),
  });
  await response.arrayBuffer();
  return response.status;
}

async function postTelegram(home: Home, text: string, chatId = CHAT_ID) {
  const body = JSON.stringify({
    update_id: Date.now(),
    message: { message_id: 1, date: 0, chat: { id: Number(chatId), type: "private" }, text },
  });
  const response = await fetch(`http://127.0.0.1:${home.signalPort}${TELEGRAM_UPDATES_PATH}/${BOT_ID}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-telegram-bot-api-secret-token": hmac(TELEGRAM_WEBHOOK_SECRET, `telegram-webhook:${BOT_ID}`),
    },
    body,
    signal: AbortSignal.timeout(30_000),
  });
  await response.arrayBuffer();
  return response.status;
}

mkdirSync(OUT, { recursive: true });

const database = await migratedDatabase();
const DB = sqliteD1(database);
const keys = await signingKeys();
const [aSignal, aHealth, bSignal, bHealth, controlPlanePort, botApiPort] = await Promise.all([
  freePort(),
  freePort(),
  freePort(),
  freePort(),
  freePort(),
  freePort(),
]);
const ENTRY_URL = `ws://127.0.0.1:${aSignal}/v1/signal`;
const HOME_B_URL = `ws://127.0.0.1:${bSignal}/v1/signal`;
const planes = new Map<string, RemoteControlPlane>();
let switchValue: string | undefined;

function plane(): RemoteControlPlane {
  const key = switchValue ?? "<absent>";
  const existing = planes.get(key);
  if (existing) return existing;
  const created = new RemoteControlPlane({
    DB,
    ...keys.bindings,
    REMOTE_SIGNAL_URL: ENTRY_URL,
    REMOTE_SIGNAL_HOMES: `a=${ENTRY_URL}, b=${HOME_B_URL}`,
    TELEGRAM_BOT_ID: BOT_ID,
    TELEGRAM_BOT_USERNAME: "openbot_host_home_e2e_bot",
    ...(switchValue === undefined ? {} : { SIGNAL_INGRESS_HOME_MODE: switchValue }),
  });
  planes.set(key, created);
  return created;
}

function storedIngressHome(): string | null {
  const row = database.prepare("SELECT ingress_signal_home FROM remote_hosts WHERE host_id = ?").get(HOST_ID);
  return typeof row?.ingress_signal_home === "string" ? row.ingress_signal_home : null;
}

function startControlPlane(port: number): Promise<Server> {
  const server = createServer(async (request, response) => {
    const body = await readBody(request);
    const timestamp = String(request.headers["openbot-timestamp"] ?? "");
    const signed =
      String(request.headers["openbot-signature"] ?? "") === hmac(AUTH_WEBHOOK_SECRET, `${timestamp}.${body}`);
    const path = request.url ?? "";
    const payload = body ? JSON.parse(body) : {};
    const answer = (status: number, value?: unknown) => {
      response.writeHead(status, { "Content-Type": "application/json" });
      response.end(value === undefined ? "" : JSON.stringify(value));
    };
    if (!signed) return answer(401);
    try {
      if (path === "/v2/remote/resume/validate") return answer(200, { valid: true });
      if (path === "/v2/remote/webhook-route/validate")
        return answer(200, { routes: payload.routes.map((route: { id: string }) => route.id) });
      if (path === "/v2/remote/telegram-route/validate") return answer(200, { chats: payload.chats });
      if (path === "/v2/remote/telegram-route/link") return answer(200, await run(plane().linkTelegramChat(payload)));
      if (path === "/v2/remote/route-wake") {
        const remote = plane();
        const hostId = await run(remote.routeHost(payload.route));
        const home = await run(remote.ingressHome(hostId));
        routeWakes.push({ platform: String(payload.route?.platform), home });
        const located = home ? { home } : {};
        return answer(200, { hostId, state: "not_hosted", ...located });
      }
    } catch (error) {
      return answer(500, { error: { code: "e2e_failure", message: String(error) } });
    }
    return answer(404);
  });
  return new Promise((resolveServer) => server.listen(port, "127.0.0.1", () => resolveServer(server)));
}

async function ingressTickets(request: IngressHomeRequest | null, routes: readonly IngressTicketRoute[]) {
  const issued = await run(plane().issueIngressTickets(HOST_ID, MACHINE_TOKEN, new Set(routes), request));
  const claim = decodeJwt(issued.ticket).signal;
  const routeTicket = (route: IngressTicketRoute) => {
    const result = issued.routes[route];
    return result && "ticket" in result ? result.ticket : null;
  };
  return {
    signalUrl: issued.signalUrl,
    claim: typeof claim === "string" ? claim : null,
    ticket: issued.ticket,
    webhookRoute: routeTicket("webhook"),
    telegramRoute: routeTicket("telegram"),
  };
}

type Tickets = Awaited<ReturnType<typeof ingressTickets>>;

function ingressHello(tickets: Tickets): IngressHello {
  return {
    type: "hello",
    version: 1,
    peer: "ingress",
    token: tickets.ticket,
    ...(tickets.webhookRoute ? { webhookRoute: tickets.webhookRoute } : {}),
    ...(tickets.telegramRoute ? { telegramRoute: tickets.telegramRoute } : {}),
    webhookFormats: [STANDARD_WEBHOOKS_FORMAT],
    ingressResume: true,
  };
}

async function connectIngress(tickets: Tickets, url = tickets.signalUrl) {
  const host = openIngressHost(url, ingressHello(tickets));
  await readyWithin(host);
  return host;
}

async function closeIngress(host: IngressHost | null) {
  if (!host || host.socket.readyState === WebSocket.CLOSED) return;
  host.socket.close();
  await host.closed;
}

const turnServer = await startTurnServer();
const dnsServer = await startEntryDns();
const botApi = await startBotApi(botApiPort);
const controlPlane = await startControlPlane(controlPlanePort);
const ports = {
  controlPlane: controlPlanePort,
  turn: turnServer.address().port,
  dns: dnsServer.address().port,
  botApi: botApiPort,
};
const signalsStartedAt = Date.now();
const homeA: Home = {
  id: "a",
  signalPort: aSignal,
  healthPort: aHealth,
  child: spawnHome("a", ENTRY_IPV4, keys.publicJwk, { ...ports, signal: aSignal, health: aHealth }),
};
const homeB: Home = {
  id: "b",
  signalPort: bSignal,
  healthPort: bHealth,
  child: spawnHome("b", OTHER_IPV4, keys.publicJwk, { ...ports, signal: bSignal, health: bHealth }),
};
const ROUTES: readonly IngressTicketRoute[] = ["webhook", "telegram"];
const opened: IngressHost[] = [];
let current: IngressHost | null = null;
const remember = (host: IngressHost) => {
  opened.push(host);
  current = host;
  return host;
};

try {
  await waitForEntryState(homeA, true);
  await waitForEntryState(homeB, false);
  logger.info("Signal a is the entry and Signal b is not. The host's Signal home is b.");

  for (const value of [undefined, "off"]) {
    switchValue = value;
    const label = value ?? "absent";
    await check(
      `With the switch ${value === undefined ? "absent" : `"${value}"`}, a desktop that asks for its home gets the entry, as before`,
      async () => {
        const tickets = await ingressTickets("place", ROUTES);
        expect(tickets.signalUrl === ENTRY_URL, `signalUrl ${tickets.signalUrl}`);
        expect(tickets.claim === null, `claim ${tickets.claim}`);
        expect(storedIngressHome() === null, `stored ${storedIngressHome()}`);
        const host = remember(await connectIngress(tickets));
        try {
          const before = { a: await forwardCounters(homeA), b: await forwardCounters(homeB) };
          const direct = await postWebhook(homeA, `msg_off_a_${label}`);
          const throughB = await postWebhook(homeB, `msg_off_b_${label}`);
          const after = { a: await forwardCounters(homeA), b: await forwardCounters(homeB) };
          expect(
            direct === 202 && throughB === 202,
            `a ${direct}, b ${throughB}, ${JSON.stringify({ before, after })}`,
          );
          expect(host.webhooks.includes(`msg_off_a_${label}`), "The host on a did not get the event sent to a.");
          expect(host.webhooks.includes(`msg_off_b_${label}`), "The host on a did not get the event sent to b.");
        } finally {
          await closeIngress(host);
        }
        return "entry URL, no signal claim, no stored home; the socket opened on a; events to a and b reached it";
      },
    );
  }

  await check("A non-entry home refuses an ingress ticket with no home claim, as an old Signal does", async () => {
    switchValue = undefined;
    const tickets = await ingressTickets("place", ROUTES);
    const host = openIngressHost(HOME_B_URL, ingressHello(tickets));
    const code = await host.closed;
    expect(code === 1013, `close code ${code}`);
    return "b closed the socket with 1013, so the switch must stay off until each home runs the new Signal";
  });

  switchValue = "on";
  let homeTickets: Tickets | null = null;

  await check("With the switch on, a desktop that asks for its home gets home b, its claim and its URL", async () => {
    homeTickets = await ingressTickets("place", ROUTES);
    expect(homeTickets.signalUrl === HOME_B_URL, `signalUrl ${homeTickets.signalUrl}`);
    expect(homeTickets.claim === "b", `claim ${homeTickets.claim}`);
    expect(storedIngressHome() === "b", `stored ${storedIngressHome()}`);
    return `signalUrl ${HOME_B_URL}, claim b, ingress_signal_home b`;
  });

  await check("The entry refuses a ticket made for home b", async () => {
    expect(homeTickets !== null, "No tickets.");
    const host = openIngressHost(ENTRY_URL, ingressHello(await ingressTickets("place", ROUTES)));
    const code = await host.closed;
    expect(code === 1008, `close code ${code}`);
    return "a closed the socket with 1008";
  });

  await check("The host socket opens on home b, and webhooks sent to the entry reach it there", async () => {
    await until(() => Date.now() > signalsStartedAt + SIGNAL_START_RESUME_WINDOW_MS, "Signal start resume window");
    const tickets = await ingressTickets("place", ROUTES);
    const host = remember(await connectIngress(tickets));
    const before = { a: await forwardCounters(homeA), b: await forwardCounters(homeB) };
    const throughEntry = await postWebhook(homeA, "msg_on_entry");
    const direct = await postWebhook(homeB, "msg_on_b");
    expect(throughEntry === 202 && direct === 202, `entry ${throughEntry}, b ${direct}`);
    expect(host.webhooks.includes("msg_on_entry"), "The host on b did not get the event sent to the entry.");
    expect(host.webhooks.includes("msg_on_b"), "The host on b did not get the event sent to b.");
    const after = { a: await forwardCounters(homeA), b: await forwardCounters(homeB) };
    expect(after.a.forwarded === before.a.forwarded + 1, `a forwarded ${before.a.forwarded} -> ${after.a.forwarded}`);
    expect(after.b.received === before.b.received + 1, `b received ${before.b.received} -> ${after.b.received}`);
    const wake = routeWakes.at(-1);
    expect(
      JSON.stringify(wake?.home) === JSON.stringify({ id: "b", url: `http://127.0.0.1:${bSignal}` }),
      JSON.stringify(wake),
    );
    return "socket ready on b; entry 202 through one forward (a forwarded +1, b received +1); b 202 direct; route-wake answered home b";
  });

  await check("A Telegram /start link sent to the entry links the chat to the host on home b", async () => {
    const host = current;
    expect(host !== null && host.url === HOME_B_URL, "No host on b.");
    const { code } = await run(plane().issueTelegramLinkCode(HOST_ID, MACHINE_TOKEN));
    const linked = await postTelegram(homeA, `/start ${code}`);
    expect(linked === 200, `link status ${linked}`);
    await until(() => host.telegram.some((value) => value.chatId === CHAT_ID && value.linked), "linked delivery on b");
    const message = await postTelegram(homeA, "hello after the link");
    expect(message === 200, `message status ${message}`);
    await until(() => host.telegram.filter((value) => value.chatId === CHAT_ID).length >= 2, "second delivery on b");
    return "the link update to a reached b as a linked delivery; the next message to a reached b too";
  });

  await check(
    "A Telegram /start link sent to home b for a new chat links and delivers on b with no forward",
    async () => {
      const host = current;
      expect(host !== null && host.url === HOME_B_URL, "No host on b.");
      const { code } = await run(plane().issueTelegramLinkCode(HOST_ID, MACHINE_TOKEN));
      const before = { a: await forwardCounters(homeA), b: await forwardCounters(homeB) };
      const linked = await postTelegram(homeB, `/start ${code}`, DIRECT_CHAT_ID);
      expect(linked === 200, `link status ${linked}`);
      await until(
        () => host.telegram.some((value) => value.chatId === DIRECT_CHAT_ID && value.linked),
        "linked delivery of the new chat on b",
      );
      const message = await postTelegram(homeA, "hello to the new chat", DIRECT_CHAT_ID);
      expect(message === 200, `message status ${message}`);
      await until(
        () => host.telegram.filter((value) => value.chatId === DIRECT_CHAT_ID).length >= 2,
        "second delivery of the new chat on b",
      );
      const after = { a: await forwardCounters(homeA), b: await forwardCounters(homeB) };
      expect(after.b.forwarded === before.b.forwarded, `b forwarded ${before.b.forwarded} -> ${after.b.forwarded}`);
      return `the link update to b was delivered on b with linked true; b forwarded nothing; a forwarded ${after.a.forwarded - before.a.forwarded} for the next message`;
    },
  );

  await check("The socket on home b resumes on b with its resume token, and events still reach it", async () => {
    const host = current;
    expect(host !== null && host.url === HOME_B_URL, "No host on b.");
    await until(() => host.resumeTokens.length > 0, "resume token from b");
    const resumeToken = host.resumeTokens.at(-1);
    expect(resumeToken !== undefined, "No resume token.");
    await closeIngress(host);
    const resumed = remember(
      openIngressHost(HOME_B_URL, {
        type: "hello",
        version: 1,
        peer: "ingress",
        token: resumeToken,
        webhookFormats: [STANDARD_WEBHOOKS_FORMAT],
        ingressResume: true,
      }),
    );
    await readyWithin(resumed);
    const status = await postWebhook(homeA, "msg_resumed");
    expect(status === 202, `status ${status}`);
    expect(resumed.webhooks.includes("msg_resumed"), "The resumed host did not get the event.");
    return "resume hello on b got ready with no new tickets; an event sent to the entry reached it";
  });

  await check("Adding routes keeps the stored home", async () => {
    const tickets = await ingressTickets("keep", ["webhook"]);
    expect(storedIngressHome() === "b", `stored ${storedIngressHome()}`);
    expect(tickets.claim === "b", `claim ${tickets.claim}`);
    return "keep request: claim b, stored home b";
  });

  await check("In drain mode, events reach the host on b until it opens again on the entry", async () => {
    switchValue = "drain";
    const host = current;
    expect(host !== null && host.url === HOME_B_URL, "No host on b.");
    const held = await postWebhook(homeB, "msg_drain_b");
    expect(held === 202 && host.webhooks.includes("msg_drain_b"), `held ${held}`);
    const tickets = await ingressTickets("place", ROUTES);
    expect(tickets.signalUrl === ENTRY_URL && tickets.claim === null, `${tickets.signalUrl} ${tickets.claim}`);
    expect(storedIngressHome() === null, `stored ${storedIngressHome()}`);
    await closeIngress(host);
    const moved = remember(await connectIngress(tickets));
    const throughB = await postWebhook(homeB, "msg_drain_after_b");
    const direct = await postWebhook(homeA, "msg_drain_after_a");
    expect(throughB === 202 && direct === 202, `b ${throughB}, a ${direct}`);
    expect(moved.webhooks.includes("msg_drain_after_b") && moved.webhooks.includes("msg_drain_after_a"), "lost event");
    return "b kept delivering while the host was on b; new tickets named the entry and cleared the stored home; after the move, events to a and b reached the host on a";
  });

  await check(
    "With the switch on, a desktop with Discord, GitHub or the watch relay asks for the entry and stays there",
    async () => {
      await closeIngress(current);
      switchValue = "on";
      await ingressTickets("place", ROUTES);
      expect(storedIngressHome() === "b", `stored ${storedIngressHome()}`);
      const tickets = await ingressTickets("entry", ROUTES);
      expect(tickets.signalUrl === ENTRY_URL && tickets.claim === null, `${tickets.signalUrl} ${tickets.claim}`);
      expect(storedIngressHome() === null, `stored ${storedIngressHome()}`);
      const released = await ingressTickets(null, ROUTES);
      expect(released.signalUrl === ENTRY_URL && released.claim === null, "A released desktop left the entry.");
      const host = remember(await connectIngress(tickets));
      const status = await postWebhook(homeB, "msg_entry_request");
      expect(status === 202 && host.webhooks.includes("msg_entry_request"), `status ${status}`);
      return "entry request and released desktop (no field): entry URL, no claim, stored home cleared; events reach the host on a";
    },
  );
} catch (error) {
  record("scenario", false, error instanceof Error ? error.message : String(error));
} finally {
  for (const host of opened) host.socket.close();
  homeA.child.kill("SIGTERM");
  homeB.child.kill("SIGTERM");
  controlPlane.close();
  botApi.close();
  turnServer.close();
  dnsServer.close();
}

const passed = checks.length > 0 && checks.every((entry) => entry.passed);
const report = {
  generatedAt: new Date().toISOString(),
  passed,
  checks,
  routeWakes,
  serviceOutput: passed ? [] : serviceOutput.slice(-80),
};
writeFileSync(resolve(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
logger.info(`Report: ${resolve(OUT, "report.json")}`);
process.exit(passed ? 0 : 1);
