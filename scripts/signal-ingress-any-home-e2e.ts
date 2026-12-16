import { type ChildProcess, spawn } from "node:child_process";
import { createHash, createHmac, generateKeyPairSync, randomBytes, randomUUID } from "node:crypto";
import { createSocket, type Socket } from "node:dgram";
import { mkdirSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage, type Server } from "node:http";
import { createServer as createNetServer } from "node:net";
import { resolve } from "node:path";
import { REMOTE_TICKET_AUDIENCE, REMOTE_TICKET_PROTOCOL_VERSION } from "@openbot/contracts/signal-protocol/ticket";
import {
  STANDARD_WEBHOOKS_FORMAT,
  WEBHOOK_EVENTS_PATH,
  WEBHOOK_ROUTE_AUDIENCE,
} from "@openbot/contracts/signal-protocol/webhook-route";
import { createOpenBotLogger } from "@openbot/logging";
import { exportJWK, type JWTPayload, SignJWT } from "jose";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = resolve(ROOT, ".openbot-build/signal-ingress-any-home");
const WAIT_MS = 20_000;
const FALLBACK_LIMIT_MS = 5_000;
const ENTRY_HOST = "signal.entry.test";
const ENTRY_IPV4 = "192.0.2.1";
const OTHER_IPV4 = "192.0.2.2";
const HOST_ID = "host-any-home";
const ROUTE_FORWARD = "route-forward";
const ROUTE_REPLAY = "route-replay";
const ROUTE_NO_HOME = "route-no-home";
const ROUTE_DEAD_HOME = "route-dead-home";
const ROUTE_STOPPED_HOME = "route-stopped-home";
const ROUTE_NOT_HELD = "route-not-held";
const ROUTE_WORKER = "route-worker";
const ROUTE_TWIN = "route-twin";
const ROUTE_TWIN_RELINKED = "route-twin-relinked";
const WORKER_ID = "a-2";
const DISCORD_APPLICATION_ID = "123456789012345678";
const DISCORD_BOT_TOKEN = `${randomBytes(18).toString("base64url")}.${randomBytes(6).toString("base64url")}.${randomBytes(27).toString("base64url")}`;
const HELD_ROUTES = [ROUTE_FORWARD, ROUTE_REPLAY, ROUTE_NO_HOME, ROUTE_DEAD_HOME, ROUTE_STOPPED_HOME];
const FORWARD_KEY_DOMAIN = "openbot-signal-ingress-forward-key-v1";
const FORWARD_SIGNATURE_DOMAIN = "openbot-signal-ingress-forward-v1";

const logger = createOpenBotLogger("signal-ingress-any-home-e2e");

const SESSION_SECRET = randomBytes(32).toString("base64url");
const AUTH_WEBHOOK_SECRET = randomBytes(32).toString("base64url");
const TURN_SECRET = randomBytes(32).toString("base64url");
const METRICS_TOKEN = randomBytes(32).toString("base64url");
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

function hmac(secret: string | Buffer, text: string, encoding: "base64url" | "base64" = "base64url") {
  return createHmac("sha256", secret).update(text).digest(encoding);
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

const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
const publicJwk = { ...(await exportJWK(publicKey)), kid: "any-home-1", alg: "ES256", use: "sig" };

async function sign(claims: JWTPayload, audience: string) {
  const now = Math.floor(Date.now() / 1_000);
  return new SignJWT(claims)
    .setProtectedHeader({ alg: "ES256", kid: "any-home-1" })
    .setAudience(audience)
    .setIssuedAt(now - 5)
    .setExpirationTime(now + 300)
    .sign(privateKey);
}

function hostTicket(signal?: string) {
  const now = Math.floor(Date.now() / 1_000);
  return sign(
    {
      ...(signal ? { signal } : {}),
      jti: randomUUID(),
      sessionId: `session-${randomUUID()}`,
      hostId: HOST_ID,
      userId: "owner-any-home",
      membershipId: `${HOST_ID}:host`,
      role: "host",
      authEpoch: 1,
      protocolMinimum: REMOTE_TICKET_PROTOCOL_VERSION,
      protocolMaximum: REMOTE_TICKET_PROTOCOL_VERSION,
      sessionExpiresAt: now + 86_400,
    },
    REMOTE_TICKET_AUDIENCE,
  );
}

interface IngressHomeAnswer {
  id: string | null;
  url: string;
}

const routeHomes = new Map<string, IngressHomeAnswer>();
const routeWakes: Array<{ routeId: string; wake: boolean; home: IngressHomeAnswer | null }> = [];

function listen(server: Server): Promise<{ server: Server; port: number }> {
  return new Promise((resolveServer, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") return reject(new Error("No port."));
      resolveServer({ server, port: address.port });
    });
  });
}

function startControlPlane() {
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
    if (path === "/v2/remote/resume/validate") return answer(200, { valid: true });
    if (path === "/v2/remote/webhook-route/validate")
      return answer(200, { routes: payload.routes.map((route: { id: string }) => route.id) });
    if (path === "/v2/remote/route-wake") {
      if (payload.route?.platform !== "webhook") return answer(200, { hostId: null, state: "not_hosted" });
      const routeId = String(payload.route.routeId);
      const home = routeHomes.get(routeId) ?? null;
      routeWakes.push({ routeId, wake: payload.wake === true, home });
      return answer(200, { hostId: HOST_ID, state: "starting", ...(home ? { home } : {}) });
    }
    return answer(404);
  });
  return listen(server);
}

type HomeId = "a" | "b" | typeof WORKER_ID;

interface Home {
  id: HomeId;
  signalPort: number;
  healthPort: number;
  child: ChildProcess;
}

const serviceOutput: string[] = [];

const discordRequests: Record<string, number> = {};

function startDiscordRecorder(label: string) {
  discordRequests[label] = 0;
  const server = createServer((request, response) => {
    discordRequests[label] = (discordRequests[label] ?? 0) + 1;
    request.resume();
    response.writeHead(503, { "Content-Type": "application/json" });
    response.end("{}");
  });
  return listen(server);
}

function spawnHome(
  id: HomeId,
  publicIpv4: string,
  ports: { signal: number; health: number; controlPlane: number; turn: number; dns: number; discord: number },
  extra: Record<string, string> = {},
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
      REMOTE_TICKET_PUBLIC_KEYS: JSON.stringify({ keys: [publicJwk] }),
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
      DISCORD_BOT_TOKEN,
      DISCORD_APPLICATION_ID,
      DISCORD_TEST_API_ORIGIN: `http://127.0.0.1:${ports.discord}`,
      ...extra,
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
    failed: metric(text, 'openbot_remote_ingress_forwards_total{result="failed"}'),
    received: metric(text, 'openbot_remote_ingress_forwards_received_total{result="accepted"}'),
    refused: metric(text, 'openbot_remote_ingress_forwards_received_total{result="refused"}'),
  };
}

async function waitForEntryState(home: Home, isEntry: boolean) {
  await until(
    async () => {
      if (home.child.exitCode !== null) throw new Error(`Signal ${home.id} exited with code ${home.child.exitCode}.`);
      const ready = await fetch(`http://127.0.0.1:${home.healthPort}/health/ready`).then(
        (response) => response.ok,
        () => false,
      );
      if (!ready) return false;
      const text = await metrics(home).catch(() => "");
      return metric(text, `openbot_remote_signal_entry{signal="${home.id}"}`) === (isEntry ? 1 : 0);
    },
    `Signal ${home.id} entry state ${isEntry}`,
    30_000,
  );
}

interface Delivery {
  routeId: string;
  deliveryId: string;
  verified: boolean;
  bodySha256: string;
}

interface IngressHost {
  socket: WebSocket;
  frames: string[];
  deliveries: Delivery[];
  ready: Promise<void>;
  closed: Promise<{ code: number; reason: string }>;
}

function standardSignature(deliveryId: string, timestamp: string, body: string | Uint8Array) {
  const signed = Buffer.concat([Buffer.from(`${deliveryId}.${timestamp}.`), Buffer.from(body)]);
  return `v1,${createHmac("sha256", STANDARD_WEBHOOK_SECRET).update(signed).digest("base64")}`;
}

function openIngressHost(url: string, hello: string): IngressHost {
  const socket = new WebSocket(url);
  const frames: string[] = [];
  const deliveries: Delivery[] = [];
  let markReady: () => void = () => {};
  const ready = new Promise<void>((resolveReady) => {
    markReady = resolveReady;
  });
  const closed = new Promise<{ code: number; reason: string }>((resolveClosed) =>
    socket.addEventListener("close", (event) => resolveClosed({ code: event.code, reason: event.reason })),
  );
  socket.addEventListener("open", () => socket.send(hello));
  socket.addEventListener("message", (event) => {
    const text = String(event.data);
    frames.push(text);
    const frame = JSON.parse(text);
    if (frame.type === "ready") markReady();
    if (frame.type !== "webhook-delivery") return;
    const body = Buffer.from(frame.bodyBase64, "base64");
    const expected = standardSignature(frame.deliveryId, frame.timestamp, body);
    const verified = frame.format === STANDARD_WEBHOOKS_FORMAT && frame.signature === expected;
    deliveries.push({
      routeId: frame.routeId,
      deliveryId: frame.deliveryId,
      verified,
      bodySha256: createHash("sha256").update(body).digest("hex"),
    });
    socket.send(
      JSON.stringify({
        type: "webhook-delivery-result",
        version: 1,
        requestId: frame.requestId,
        status: verified ? 202 : 401,
      }),
    );
  });
  return { socket, frames, deliveries, ready, closed };
}

async function refusal(host: IngressHost) {
  const outcome = await Promise.race([
    host.closed,
    host.ready.then(() => ({ code: 0, reason: "ready" })),
    new Promise<{ code: number; reason: string }>((resolveTimeout) =>
      setTimeout(() => resolveTimeout({ code: -1, reason: "no close" }), WAIT_MS),
    ),
  ]);
  host.socket.close();
  return outcome;
}

function webhookBody(label: string) {
  return JSON.stringify({ type: "e2e.any-home", label, padding: "é ✓ \u0000 tail", at: randomUUID() });
}

function standardHeaders(deliveryId: string, body: string) {
  const timestamp = String(Math.floor(Date.now() / 1_000));
  return {
    "Content-Type": "application/json",
    "webhook-id": deliveryId,
    "webhook-timestamp": timestamp,
    "webhook-signature": standardSignature(deliveryId, timestamp, body),
  };
}

function forwardHeaders(
  path: string,
  body: string,
  address: string,
  seconds: number,
  home: string,
  key = SESSION_SECRET,
) {
  const forwardKey = createHmac("sha256", key).update(FORWARD_KEY_DOMAIN).digest();
  const bodyHash = createHash("sha256").update(body).digest("hex");
  const time = String(seconds);
  const signature = createHmac("sha256", forwardKey)
    .update([FORWARD_SIGNATURE_DOMAIN, time, "POST", path, address, home, bodyHash].join("\n"))
    .digest("base64url");
  return {
    "OpenBot-Signal-Forward-Time": time,
    "OpenBot-Signal-Forward-Address": address,
    "OpenBot-Signal-Forward-Home": home,
    "OpenBot-Signal-Forward-Signature": signature,
  };
}

async function post(home: Home, routeId: string, body: string, headers: Record<string, string>) {
  const started = Date.now();
  const response = await fetch(`http://127.0.0.1:${home.signalPort}${WEBHOOK_EVENTS_PATH}/${routeId}`, {
    method: "POST",
    headers,
    body,
    signal: AbortSignal.timeout(30_000),
  });
  await response.arrayBuffer();
  return {
    status: response.status,
    refusedMarker: response.headers.get("OpenBot-Signal-Forward"),
    milliseconds: Date.now() - started,
  };
}

async function revokeWebhookRoute(home: Home, routeId: string, through: number) {
  const body = JSON.stringify({ type: "webhook-route-revoked", routeId, through });
  const timestamp = String(Math.floor(Date.now() / 1_000));
  const response = await fetch(`http://127.0.0.1:${home.signalPort}/internal/auth-events`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "OpenBot-Timestamp": timestamp,
      "OpenBot-Signature": hmac(AUTH_WEBHOOK_SECRET, `${timestamp}.${body}`),
    },
    body,
  });
  await response.arrayBuffer();
  return response.status;
}

mkdirSync(OUT, { recursive: true });

const discordRecorders = await Promise.all([
  startDiscordRecorder("a"),
  startDiscordRecorder("b"),
  startDiscordRecorder(WORKER_ID),
]);
const [aDiscord, bDiscord, workerDiscord] = discordRecorders;
const { server: plane, port: controlPlanePort } = await startControlPlane();
const [aSignal, aHealth, bSignal, bHealth, deadPort, workerSignal, workerHealth] = await Promise.all([
  freePort(),
  freePort(),
  freePort(),
  freePort(),
  freePort(),
  freePort(),
  freePort(),
]);
const turnServer = await startTurnServer();
const dnsServer = await startEntryDns();
const turnPort = turnServer.address().port;
const dnsPort = dnsServer.address().port;
const homeA: Home = {
  id: "a",
  signalPort: aSignal,
  healthPort: aHealth,
  child: spawnHome("a", ENTRY_IPV4, {
    signal: aSignal,
    health: aHealth,
    controlPlane: controlPlanePort,
    turn: turnPort,
    dns: dnsPort,
    discord: aDiscord.port,
  }),
};
const homeB: Home = {
  id: "b",
  signalPort: bSignal,
  healthPort: bHealth,
  child: spawnHome("b", OTHER_IPV4, {
    signal: bSignal,
    health: bHealth,
    controlPlane: controlPlanePort,
    turn: turnPort,
    dns: dnsPort,
    discord: bDiscord.port,
  }),
};
const workerHome: Home = {
  id: WORKER_ID,
  signalPort: workerSignal,
  healthPort: workerHealth,
  child: spawnHome(
    WORKER_ID,
    ENTRY_IPV4,
    {
      signal: workerSignal,
      health: workerHealth,
      controlPlane: controlPlanePort,
      turn: turnPort,
      dns: dnsPort,
      discord: workerDiscord.port,
    },
    { SIGNAL_ENTRY_ROLE: "never" },
  ),
};
routeHomes.set(ROUTE_WORKER, { id: WORKER_ID, url: `http://127.0.0.1:${workerSignal}` });
const homeAAnswer: IngressHomeAnswer = { id: "a", url: `http://127.0.0.1:${aSignal}` };
routeHomes.set(ROUTE_FORWARD, homeAAnswer);
routeHomes.set(ROUTE_REPLAY, homeAAnswer);
routeHomes.set(ROUTE_DEAD_HOME, { id: "c", url: `http://127.0.0.1:${deadPort}` });
routeHomes.set(ROUTE_STOPPED_HOME, homeAAnswer);
routeHomes.set(ROUTE_NOT_HELD, homeAAnswer);

let host: IngressHost | null = null;
const workerHosts: IngressHost[] = [];

async function ingressHello(routes: string[], signal?: string, linkedAt: Record<string, number> = {}) {
  return JSON.stringify({
    type: "hello",
    version: 1,
    peer: "ingress",
    token: await hostTicket(signal),
    webhookRoute: await sign(
      { hid: HOST_ID, routes: routes.map((id) => ({ id, linkedAt: linkedAt[id] ?? 1_000 })) },
      WEBHOOK_ROUTE_AUDIENCE,
    ),
    webhookFormats: [STANDARD_WEBHOOKS_FORMAT],
  });
}

async function openReadyHost(
  url: string,
  routes: string[],
  signal?: string,
  linkedAt: Record<string, number> = {},
): Promise<IngressHost> {
  const opened = openIngressHost(url, await ingressHello(routes, signal, linkedAt));
  await Promise.race([
    opened.ready,
    opened.closed.then(({ code, reason }) => {
      throw new Error(`The ingress host was closed before ready: ${code} "${reason}".`);
    }),
    new Promise((_, reject) => setTimeout(() => reject(new Error("The ingress host got no ready.")), WAIT_MS)),
  ]);
  return opened;
}

try {
  await waitForEntryState(homeA, true);
  await waitForEntryState(homeB, false);
  logger.info("Signal a is the entry and Signal b is not.");

  host = await openReadyHost(`ws://127.0.0.1:${aSignal}/v1/signal`, HELD_ROUTES);
  const ingress = host;

  await check("A worker on the entry machine is never the entry", async () => {
    await waitForEntryState(workerHome, false);
    const text = await metrics(workerHome);
    const entryA = metric(await metrics(homeA), 'openbot_remote_signal_entry{signal="a"}');
    expect(entryA === 1, `a entry ${entryA}`);
    expect(
      serviceOutput.some((line) => line.startsWith(`[${WORKER_ID}]`) && line.includes("never the entry")),
      "The worker did not log its role.",
    );
    return `DNS names ${ENTRY_IPV4} for both; a entry 1, ${WORKER_ID} entry ${metric(text, `openbot_remote_signal_entry{signal="${WORKER_ID}"}`)}`;
  });

  await check("A webhook to the entry reaches a host on a worker of the same machine", async () => {
    const target = await openReadyHost(`ws://127.0.0.1:${workerSignal}/v1/signal`, [ROUTE_WORKER], WORKER_ID);
    workerHosts.push(target);
    const before = { a: await forwardCounters(homeA), worker: await forwardCounters(workerHome) };
    const body = webhookBody("worker");
    const deliveryId = "msg_worker";
    const result = await post(homeA, ROUTE_WORKER, body, standardHeaders(deliveryId, body));
    expect(result.status === 200, `status ${result.status}`);
    await until(() => target.deliveries.some((delivery) => delivery.deliveryId === deliveryId), "worker delivery");
    const delivery = target.deliveries.find((item) => item.deliveryId === deliveryId);
    expect(delivery?.verified === true, "The signature did not verify on the worker host.");
    const after = { a: await forwardCounters(homeA), worker: await forwardCounters(workerHome) };
    expect(after.a.forwarded === before.a.forwarded + 1, `a forwarded ${before.a.forwarded} -> ${after.a.forwarded}`);
    expect(
      after.worker.received === before.worker.received + 1,
      `${WORKER_ID} received ${before.worker.received} -> ${after.worker.received}`,
    );
    expect(
      !ingress.deliveries.some((item) => item.deliveryId === deliveryId),
      "The host on a got the delivery for the worker.",
    );
    return `200; a forwarded +1; ${WORKER_ID} received +1; delivered once on ${WORKER_ID}`;
  });

  await check("A ticket for the worker is refused on the entry worker", async () => {
    const refused = openIngressHost(
      `ws://127.0.0.1:${aSignal}/v1/signal`,
      await ingressHello([ROUTE_WORKER], WORKER_ID),
    );
    const closed = await refusal(refused);
    expect(closed.code > 0, `a accepted the ticket of a-2: ${closed.reason}.`);
    return `closed ${closed.code} "${closed.reason}"`;
  });

  await check("A ticket for the entry is refused on the worker", async () => {
    const refused = openIngressHost(`ws://127.0.0.1:${workerSignal}/v1/signal`, await ingressHello([ROUTE_WORKER]));
    const closed = await refusal(refused);
    expect(
      closed.code === 1013 && closed.reason === "This Signal is not the entry.",
      `closed ${closed.code} "${closed.reason}"`,
    );
    return `closed ${closed.code} "${closed.reason}"`;
  });

  await check("Only the entry worker calls Discord; the worker and the other home never do", async () => {
    await until(() => (discordRequests.a ?? 0) > 0, "a Discord call from the entry");
    expect(discordRequests[WORKER_ID] === 0, `${WORKER_ID} Discord calls ${discordRequests[WORKER_ID]}`);
    expect(discordRequests.b === 0, `b Discord calls ${discordRequests.b}`);
    return `a ${discordRequests.a}, b 0, ${WORKER_ID} 0`;
  });

  await check("A webhook to the non-entry home b reaches the host on a, and the signature verifies", async () => {
    const before = { a: await forwardCounters(homeA), b: await forwardCounters(homeB) };
    const body = webhookBody("forward");
    const deliveryId = "msg_forward_b";
    const result = await post(homeB, ROUTE_FORWARD, body, standardHeaders(deliveryId, body));
    expect(result.status === 200, `status ${result.status}`);
    const delivery = ingress.deliveries.find((value) => value.deliveryId === deliveryId);
    expect(delivery !== undefined, "The host got no delivery.");
    expect(delivery.verified, "The Standard Webhooks signature did not verify on the host.");
    const sentHash = createHash("sha256").update(body).digest("hex");
    expect(delivery.bodySha256 === sentHash, "The body changed on the way.");
    const after = { a: await forwardCounters(homeA), b: await forwardCounters(homeB) };
    expect(after.b.forwarded === before.b.forwarded + 1, `b forwarded ${before.b.forwarded} -> ${after.b.forwarded}`);
    expect(after.a.received === before.a.received + 1, `a received ${before.a.received} -> ${after.a.received}`);
    return `200 from b in ${result.milliseconds} ms; host verified v1 signature; body sha256 ${sentHash.slice(0, 16)} same; b forwarded +1, a received +1`;
  });

  await check("A forward with a bad HMAC or an old time is refused with 401 and reaches no host", async () => {
    const path = `${WEBHOOK_EVENTS_PATH}/${ROUTE_FORWARD}`;
    const now = Math.floor(Date.now() / 1_000);
    const before = await forwardCounters(homeA);
    const deliveredBefore = ingress.deliveries.length;
    const badBody = webhookBody("bad-hmac");
    const bad = await post(homeA, ROUTE_FORWARD, badBody, {
      ...standardHeaders("msg_bad_hmac", badBody),
      ...forwardHeaders(path, badBody, "203.0.113.7", now, "a", randomBytes(32).toString("base64url")),
    });
    const oldBody = webhookBody("old-time");
    const old = await post(homeA, ROUTE_FORWARD, oldBody, {
      ...standardHeaders("msg_old_time", oldBody),
      ...forwardHeaders(path, oldBody, "203.0.113.7", now - 120, "a"),
    });
    const changedBody = webhookBody("changed-body");
    const changed = await post(homeA, ROUTE_FORWARD, changedBody, {
      ...standardHeaders("msg_changed_body", changedBody),
      ...forwardHeaders(path, webhookBody("other"), "203.0.113.7", now, "a"),
    });
    const goodBody = webhookBody("good-forward");
    const good = await post(homeA, ROUTE_FORWARD, goodBody, {
      ...standardHeaders("msg_good_forward", goodBody),
      ...forwardHeaders(path, goodBody, "203.0.113.7", now, "a"),
    });
    for (const [label, result] of [
      ["bad HMAC", bad],
      ["old time", old],
      ["changed body", changed],
    ] as const) {
      expect(result.status === 401, `${label}: status ${result.status}`);
      expect(result.refusedMarker === "refused", `${label}: no refused marker`);
    }
    expect(good.status === 200, `correct forward: status ${good.status}`);
    const refusedIds = ["msg_bad_hmac", "msg_old_time", "msg_changed_body"];
    const leaked = ingress.deliveries.slice(deliveredBefore).filter((value) => refusedIds.includes(value.deliveryId));
    expect(leaked.length === 0, `refused requests reached the host: ${leaked.map((value) => value.deliveryId)}`);
    const after = await forwardCounters(homeA);
    expect(after.refused === before.refused + 3, `a refused ${before.refused} -> ${after.refused}`);
    return "bad HMAC 401, 120 s old time 401, changed body 401, all with the refused marker; a correct forward 200; a refused +3";
  });

  await check("A forwarded request is never forwarded again", async () => {
    const path = `${WEBHOOK_EVENTS_PATH}/${ROUTE_REPLAY}`;
    const before = { a: await forwardCounters(homeA), b: await forwardCounters(homeB) };
    const deliveredBefore = ingress.deliveries.length;
    const body = webhookBody("replay");
    const result = await post(homeB, ROUTE_REPLAY, body, {
      ...standardHeaders("msg_replay_b", body),
      ...forwardHeaders(path, body, "203.0.113.8", Math.floor(Date.now() / 1_000), "b"),
    });
    expect(result.status === 503, `status ${result.status}`);
    const after = { a: await forwardCounters(homeA), b: await forwardCounters(homeB) };
    expect(after.b.received === before.b.received + 1, `b received ${before.b.received} -> ${after.b.received}`);
    expect(after.b.forwarded === before.b.forwarded, `b forwarded ${before.b.forwarded} -> ${after.b.forwarded}`);
    expect(after.b.failed === before.b.failed, `b failed ${before.b.failed} -> ${after.b.failed}`);
    expect(after.a.received === before.a.received, `a received ${before.a.received} -> ${after.a.received}`);
    expect(ingress.deliveries.length === deliveredBefore, "The host got the request.");
    return "b accepted the forward marker, sent nothing on (forwarded and failed unchanged), answered 503; a got nothing";
  });

  await check(
    "A forward that names another home is refused, so the sender answers 503 and the event is not lost",
    async () => {
      const path = `${WEBHOOK_EVENTS_PATH}/${ROUTE_NOT_HELD}`;
      const now = Math.floor(Date.now() / 1_000);
      const before = await forwardCounters(homeB);
      const deliveredBefore = ingress.deliveries.length;
      const results = [];
      for (const { label, target } of [
        { label: "a", target: "a" },
        { label: "entry", target: "@entry" },
      ]) {
        const body = webhookBody(`wrong-home-${label}`);
        results.push({
          target,
          result: await post(homeB, ROUTE_NOT_HELD, body, {
            ...standardHeaders(`msg_wrong_home_${label}`, body),
            ...forwardHeaders(path, body, "203.0.113.9", now, target),
          }),
        });
      }
      for (const { target, result } of results) {
        expect(result.status === 401, `${target}: status ${result.status}`);
        expect(result.refusedMarker === "refused", `${target}: no refused marker`);
      }
      const after = await forwardCounters(homeB);
      expect(after.received === before.received + 2, `b received ${before.received} -> ${after.received}`);
      expect(after.forwarded === before.forwarded, `b forwarded ${before.forwarded} -> ${after.forwarded}`);
      expect(ingress.deliveries.length === deliveredBefore, "The host got the request.");
      return "b refused forwards named for a and for the entry with 401 and the refused marker, kept nothing";
    },
  );

  await check("With no home in the route-wake answer, each home acts as before", async () => {
    const before = await forwardCounters(homeB);
    const deliveredBefore = ingress.deliveries.length;
    const body = webhookBody("no-home");
    const onB = await post(homeB, ROUTE_NO_HOME, body, standardHeaders("msg_no_home_b", body));
    expect(onB.status === 503, `b status ${onB.status}`);
    const after = await forwardCounters(homeB);
    expect(after.forwarded === before.forwarded && after.failed === before.failed, "b tried a forward.");
    expect(ingress.deliveries.length === deliveredBefore, "The host got the request through b.");
    const direct = await post(homeA, ROUTE_NO_HOME, body, standardHeaders("msg_no_home_a", body));
    expect(direct.status === 200, `a status ${direct.status}`);
    expect(
      routeWakes.some((wake) => wake.routeId === ROUTE_NO_HOME && wake.home === null),
      "Signal b did not ask the control plane.",
    );
    return `b 503 with no forward (as before: only the entry takes webhooks), a 200 direct`;
  });

  await check("A home that does not answer gives 503 at once and no hang", async () => {
    const before = await forwardCounters(homeB);
    const body = webhookBody("dead-home");
    const result = await post(homeB, ROUTE_DEAD_HOME, body, standardHeaders("msg_dead_home", body));
    expect(result.status === 503, `status ${result.status}`);
    expect(result.milliseconds < FALLBACK_LIMIT_MS, `${result.milliseconds} ms`);
    const after = await forwardCounters(homeB);
    expect(after.failed === before.failed + 1, `b failed ${before.failed} -> ${after.failed}`);
    expect(!ingress.deliveries.some((value) => value.deliveryId === "msg_dead_home"), "The host got the request.");
    return `503 in ${result.milliseconds} ms; b failed +1`;
  });

  await check("The entry wakes the host and answers 503 for a route that no socket holds", async () => {
    const body = webhookBody("not-held");
    const result = await post(homeA, ROUTE_NOT_HELD, body, standardHeaders("msg_not_held", body));
    expect(result.status === 503, `status ${result.status}`);
    expect(result.milliseconds < FALLBACK_LIMIT_MS, `${result.milliseconds} ms`);
    await until(
      () => routeWakes.some((wake) => wake.routeId === ROUTE_NOT_HELD && wake.wake),
      "wake for the route that is not held",
    );
    return `503 in ${result.milliseconds} ms and a wake call, as before`;
  });

  const twinUrl = `ws://127.0.0.1:${aSignal}/v1/signal`;
  const idleCopy = await openReadyHost(twinUrl, [ROUTE_TWIN]);
  const olderCopy = await openReadyHost(twinUrl, [ROUTE_TWIN, ROUTE_TWIN_RELINKED]);
  const relinkRevoked = await revokeWebhookRoute(homeA, ROUTE_TWIN_RELINKED, 1_000);
  const newerCopy = await openReadyHost(twinUrl, [ROUTE_TWIN, ROUTE_TWIN_RELINKED], undefined, {
    [ROUTE_TWIN_RELINKED]: 2_000,
  });
  workerHosts.push(idleCopy, olderCopy, newerCopy);

  await check("A copy of a host that does not hold a webhook route quits, and the holder keeps the route", async () => {
    expect(relinkRevoked === 204, `revoke status ${relinkRevoked}`);
    idleCopy.socket.close();
    await idleCopy.closed;
    const body = webhookBody("twin-newer");
    const deliveryId = "msg_twin_newer";
    const result = await post(homeA, ROUTE_TWIN, body, standardHeaders(deliveryId, body));
    expect(result.status === 200, `status ${result.status}`);
    expect(
      newerCopy.deliveries.some((delivery) => delivery.deliveryId === deliveryId && delivery.verified),
      "The newest copy did not get the delivery.",
    );
    expect(
      !olderCopy.deliveries.some((delivery) => delivery.deliveryId === deliveryId),
      "The older copy got the delivery.",
    );
    return "three copies of one host; the oldest copy quit; the newest copy that connected last got the webhook";
  });

  await check(
    "When the copy that holds a webhook route quits, the other live copy gets the route at once",
    async () => {
      newerCopy.socket.close();
      await newerCopy.closed;
      let attempts = 0;
      await until(async () => {
        attempts += 1;
        const body = webhookBody(`twin-older-${attempts}`);
        const result = await post(homeA, ROUTE_TWIN, body, standardHeaders(`msg_twin_older_${attempts}`, body));
        return result.status === 200;
      }, "the older copy takes the webhook route");
      const deliveryId = `msg_twin_older_${attempts}`;
      expect(
        olderCopy.deliveries.some((delivery) => delivery.deliveryId === deliveryId && delivery.verified),
        "The older copy did not get the delivery.",
      );
      return `the newest copy quit; the older copy got webhook ${deliveryId} with a verified signature, with no reconnect`;
    },
  );

  await check("A copy with a revoked link of a webhook route does not take the route", async () => {
    const body = webhookBody("twin-relinked");
    const deliveryId = "msg_twin_relinked";
    const result = await post(homeA, ROUTE_TWIN_RELINKED, body, standardHeaders(deliveryId, body));
    expect(result.status === 503, `status ${result.status}`);
    expect(
      !olderCopy.deliveries.some((delivery) => delivery.deliveryId === deliveryId),
      "The older copy got a delivery for a link that was revoked.",
    );
    return "the route was revoked through 1000 and linked again at 2000 on the newest copy; after it quit, the copy with link 1000 got nothing and the sender got 503";
  });

  await check("When the target home is stopped, b answers 503 at once and no hang", async () => {
    ingress.socket.close();
    homeA.child.kill("SIGTERM");
    await until(() => homeA.child.exitCode !== null || homeA.child.signalCode !== null, "Signal a stopped");
    const before = await forwardCounters(homeB);
    const body = webhookBody("stopped-home");
    const result = await post(homeB, ROUTE_STOPPED_HOME, body, standardHeaders("msg_stopped_home", body));
    expect(result.status === 503, `status ${result.status}`);
    expect(result.milliseconds < FALLBACK_LIMIT_MS, `${result.milliseconds} ms`);
    const after = await forwardCounters(homeB);
    expect(after.failed === before.failed + 1, `b failed ${before.failed} -> ${after.failed}`);
    return `a stopped; b 503 in ${result.milliseconds} ms; b failed +1`;
  });
} catch (error) {
  record("scenario", false, error instanceof Error ? error.message : String(error));
} finally {
  host?.socket.close();
  for (const opened of workerHosts) opened.socket.close();
  homeA.child.kill("SIGTERM");
  homeB.child.kill("SIGTERM");
  workerHome.child.kill("SIGTERM");
  for (const recorder of discordRecorders) recorder.server.close();
  plane.close();
  turnServer.close();
  dnsServer.close();
}

const passed = checks.length > 0 && checks.every((entry) => entry.passed);
const report = {
  generatedAt: new Date().toISOString(),
  passed,
  checks,
  routeWakes,
  discordRequests,
  deliveries: host?.deliveries ?? [],
  workerDeliveries: workerHosts.flatMap((opened) => opened.deliveries),
  serviceOutput: passed ? [] : serviceOutput.slice(-80),
};
writeFileSync(resolve(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
logger.info(`Report: ${resolve(OUT, "report.json")}`);
process.exit(passed ? 0 : 1);
