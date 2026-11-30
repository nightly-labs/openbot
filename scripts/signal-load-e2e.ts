import { type ChildProcess, execFileSync, spawn } from "node:child_process";
import { createHmac, generateKeyPairSync, randomBytes, randomUUID } from "node:crypto";
import { createSocket, type Socket } from "node:dgram";
import { mkdirSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage, type Server } from "node:http";
import { createServer as createNetServer } from "node:net";
import { resolve } from "node:path";
import { decodeSignalServerMessage } from "@openbot/contracts/signal-protocol/decode";
import { REMOTE_TICKET_AUDIENCE, REMOTE_TICKET_PROTOCOL_VERSION } from "@openbot/contracts/signal-protocol/ticket";
import { createOpenBotLogger } from "@openbot/logging";
import { exportJWK, SignJWT } from "jose";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = resolve(ROOT, ".openbot-build/signal-load");
const DEFAULT_SIZES = [1_000, 10_000];
const MAXIMUM_SIZE = 14_000;
const WAVE_SOCKETS = 1_000;
const OPEN_BATCH = 250;
const CONNECT_TIMEOUT_MS = 60_000;
const TICKET_CUTOFF_WAIT_MS = 7_000;
const MAXIMUM_RSS_BYTES = 3 * 1024 ** 3;
const FLAT_P99_RATIO = 3;

const logger = createOpenBotLogger("signal-load-e2e");

const SESSION_SECRET = randomBytes(32).toString("base64url");
const AUTH_WEBHOOK_SECRET = randomBytes(32).toString("base64url");
const TURN_SECRET = randomBytes(32).toString("base64url");
const METRICS_TOKEN = randomBytes(32).toString("base64url");

const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
const publicJwk = { ...(await exportJWK(publicKey)), kid: "signal-load-1", alg: "ES256", use: "sig" };

function readSizes(): number[] {
  const argument = process.argv.find((value) => value.startsWith("--sizes="));
  if (!argument) return DEFAULT_SIZES;
  const sizes = argument
    .slice("--sizes=".length)
    .split(",")
    .map((value) => Number.parseInt(value, 10));
  if (sizes.some((size) => !Number.isInteger(size) || size < 2 || size > MAXIMUM_SIZE))
    throw new Error(`Each size must be an integer from 2 to ${MAXIMUM_SIZE}.`);
  return sizes.toSorted((left, right) => left - right);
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

function hmac(secret: string, text: string) {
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

function startControlPlane(port: number): Promise<Server> {
  const server = createServer(async (request, response) => {
    const body = await readBody(request);
    const timestamp = String(request.headers["openbot-timestamp"] ?? "");
    const signed =
      String(request.headers["openbot-signature"] ?? "") === hmac(AUTH_WEBHOOK_SECRET, `${timestamp}.${body}`);
    const answer = (status: number, value?: unknown) => {
      response.writeHead(status, { "Content-Type": "application/json" });
      response.end(value === undefined ? "" : JSON.stringify(value));
    };
    if (!signed) return answer(401);
    const payload = body ? JSON.parse(body) : {};
    if (request.url === "/v2/remote/resume/validate-batch") {
      const claims: unknown[] = Array.isArray(payload.claims) ? payload.claims : [];
      return answer(200, { valid: claims.map(() => true) });
    }
    if (request.url === "/v2/remote/resume/validate") return answer(200, { valid: true });
    return answer(404);
  });
  return new Promise((resolveServer) => server.listen(port, "127.0.0.1", () => resolveServer(server)));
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

const serviceOutput: string[] = [];

function spawnSignal(signalPort: number, healthPort: number, controlPlanePort: number, turnPort: number) {
  const child = spawn("bun", [resolve(ROOT, "remote/api/src/index.ts")], {
    cwd: resolve(ROOT, "remote/api"),
    env: {
      PATH: process.env.PATH ?? "",
      HOME: process.env.HOME ?? "",
      REMOTE_SIGNAL_HOST: "127.0.0.1",
      REMOTE_SIGNAL_PORT: String(signalPort),
      REMOTE_HEALTH_HOST: "127.0.0.1",
      REMOTE_HEALTH_PORT: String(healthPort),
      REMOTE_TLS_DISABLED: "true",
      REMOTE_TICKET_PUBLIC_KEYS: JSON.stringify({ keys: [publicJwk] }),
      REMOTE_CONTROL_PLANE_URL: `http://127.0.0.1:${controlPlanePort}`,
      REMOTE_SESSION_SECRET: SESSION_SECRET,
      REMOTE_AUTH_WEBHOOK_SECRET: AUTH_WEBHOOK_SECRET,
      TURN_SHARED_SECRET: TURN_SECRET,
      TURN_HOST: "127.0.0.1",
      TURN_PORT: String(turnPort),
      REMOTE_METRICS_TOKEN: METRICS_TOKEN,
      REMOTE_MAX_CONNECTIONS_PER_IP: String(MAXIMUM_SIZE * 4),
      REMOTE_MAX_MESSAGES_PER_MINUTE: "65535",
      SIGNAL_ID: "a",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout?.on("data", (chunk: Buffer) => serviceOutput.push(chunk.toString()));
  child.stderr?.on("data", (chunk: Buffer) => serviceOutput.push(chunk.toString()));
  return child;
}

async function waitForReady(child: ChildProcess, signalPort: number) {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`Signal exited with code ${child.exitCode}.`);
    const ready = await fetch(`http://127.0.0.1:${signalPort}/health/ready`).then(
      (response) => response.ok,
      () => false,
    );
    if (ready) return;
    await new Promise((wake) => setTimeout(wake, 200));
  }
  throw new Error("Signal did not become ready.");
}

function rssBytes(pid: number | undefined): number {
  if (pid === undefined) return 0;
  try {
    return (
      Number(
        execFileSync("ps", ["-o", "rss=", "-p", String(pid)])
          .toString()
          .trim(),
      ) * 1024
    );
  } catch {
    return 0;
  }
}

interface Pair {
  index: number;
  hostId: string;
  multiplex: boolean;
  host: WebSocket | null;
  client: WebSocket | null;
}

interface Ticket {
  sessionId: string;
  hostId: string;
  userId: string;
  role: "host" | "member";
}

function ticketFor(ticket: Ticket): Promise<string> {
  const now = Math.floor(Date.now() / 1_000);
  return new SignJWT({
    jti: randomUUID(),
    sessionId: ticket.sessionId,
    hostId: ticket.hostId,
    userId: ticket.userId,
    membershipId: `${ticket.hostId}:${ticket.userId}`,
    role: ticket.role,
    authEpoch: 1,
    protocolMinimum: REMOTE_TICKET_PROTOCOL_VERSION,
    protocolMaximum: REMOTE_TICKET_PROTOCOL_VERSION,
    sessionExpiresAt: now + 86_400,
    signal: "a",
  })
    .setProtectedHeader({ alg: "ES256", kid: "signal-load-1" })
    .setAudience(REMOTE_TICKET_AUDIENCE)
    .setIssuedAt(now - 1)
    .setExpirationTime(now + 600)
    .sign(privateKey);
}

function hostTicket(pair: Pair) {
  return ticketFor({
    sessionId: `host-session-${pair.index}`,
    hostId: pair.hostId,
    userId: `owner-${pair.index}`,
    role: "host",
  });
}

function clientTicket(pair: Pair) {
  return ticketFor({
    sessionId: `client-session-${pair.index}`,
    hostId: pair.hostId,
    userId: `member-${pair.index}`,
    role: "member",
  });
}

type Outcome = "ready" | "error" | "closed" | "timeout";

interface Opened {
  socket: WebSocket;
  outcome: Outcome;
  milliseconds: number;
}

type Hello =
  | { peer: "host"; token: string; multiplex: boolean; goAway: true }
  | { peer: "client"; token: string; waitForHost: true; goAway: true };

function open(url: string, hello: Hello): Promise<Opened> {
  return new Promise((resolveOpen) => {
    const socket = new WebSocket(url);
    let sentAt = 0;
    let settled = false;
    const settle = (outcome: Outcome) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolveOpen({ socket, outcome, milliseconds: sentAt === 0 ? Number.NaN : performance.now() - sentAt });
    };
    const timer = setTimeout(() => settle("timeout"), CONNECT_TIMEOUT_MS);
    socket.addEventListener("open", () => {
      sentAt = performance.now();
      socket.send(JSON.stringify({ type: "hello", version: 1, ...hello }));
    });
    socket.addEventListener("message", (event) => {
      if (settled) return;
      const frame = decodeSignalServerMessage(JSON.parse(String(event.data)));
      if (frame?.type === "ready" || frame?.type === "host-waiting") settle("ready");
      else if (frame?.type === "error") settle("error");
    });
    socket.addEventListener("close", () => settle("closed"));
    socket.addEventListener("error", () => socket.close());
  });
}

function openHost(url: string, pair: Pair, token: string) {
  return open(url, { peer: "host", token, multiplex: pair.multiplex, goAway: true });
}

function openClient(url: string, token: string) {
  return open(url, { peer: "client", token, waitForHost: true, goAway: true });
}

interface Summary {
  count: number;
  failed: number;
  p50: number;
  p99: number;
  max: number;
  mean: number;
}

function summarize(results: readonly Opened[]): Summary {
  const times = results
    .filter((result) => result.outcome === "ready")
    .map((result) => result.milliseconds)
    .toSorted((left, right) => left - right);
  const at = (quantile: number) =>
    times.length === 0 ? Number.NaN : (times[Math.min(times.length - 1, Math.ceil(quantile * times.length) - 1)] ?? 0);
  const round = (value: number) => Math.round(value * 100) / 100;
  return {
    count: results.length,
    failed: results.length - times.length,
    p50: round(at(0.5)),
    p99: round(at(0.99)),
    max: round(times.at(-1) ?? Number.NaN),
    mean: round(times.reduce((sum, value) => sum + value, 0) / Math.max(1, times.length)),
  };
}

interface SizeReport {
  sockets: number;
  pairs: number;
  completed: boolean;
  stoppedReason: string | null;
  fill: Summary | null;
  waveSockets: number;
  storm: Summary | null;
  stormHosts: Summary | null;
  stormClients: Summary | null;
  stormWallMs: number | null;
  peakRssBytes: { signal: number; load: number };
}

async function runSize(sockets: number): Promise<SizeReport> {
  const signalPort = await freePort();
  const healthPort = await freePort();
  const controlPlanePort = await freePort();
  const controlPlane = await startControlPlane(controlPlanePort);
  const turn = await startTurnServer();
  const child = spawnSignal(signalPort, healthPort, controlPlanePort, turn.address().port);
  const url = `ws://127.0.0.1:${signalPort}/v1/signal`;
  const pairs: Pair[] = Array.from({ length: Math.floor(sockets / 2) }, (_, index) => ({
    index,
    hostId: `load-host-${index}`,
    multiplex: index % 2 === 0,
    host: null,
    client: null,
  }));
  const peak = { signal: 0, load: 0 };
  const report: SizeReport = {
    sockets: pairs.length * 2,
    pairs: pairs.length,
    completed: false,
    stoppedReason: null,
    fill: null,
    waveSockets: 0,
    storm: null,
    stormHosts: null,
    stormClients: null,
    stormWallMs: null,
    peakRssBytes: peak,
  };
  const memoryHigh = () => {
    peak.signal = Math.max(peak.signal, rssBytes(child.pid));
    peak.load = Math.max(peak.load, process.memoryUsage().rss);
    return rssBytes(child.pid) + process.memoryUsage().rss > MAXIMUM_RSS_BYTES;
  };
  try {
    await waitForReady(child, signalPort);
    await new Promise((wake) => setTimeout(wake, TICKET_CUTOFF_WAIT_MS));
    const fill: Opened[] = [];
    for (const role of ["host", "client"] as const) {
      for (let start = 0; start < pairs.length; start += OPEN_BATCH) {
        const batch = pairs.slice(start, start + OPEN_BATCH);
        const tokens = await Promise.all(
          batch.map((pair) => (role === "host" ? hostTicket(pair) : clientTicket(pair))),
        );
        const opened = await Promise.all(
          batch.map((pair, offset) => {
            const token = tokens[offset] ?? "";
            return role === "host" ? openHost(url, pair, token) : openClient(url, token);
          }),
        );
        batch.forEach((pair, offset) => {
          const result = opened[offset];
          if (!result) return;
          if (role === "host") pair.host = result.socket;
          else pair.client = result.socket;
        });
        fill.push(...opened);
        if (memoryHigh()) {
          report.stoppedReason = `Memory passed ${MAXIMUM_RSS_BYTES} bytes during the fill.`;
          report.fill = summarize(fill);
          return report;
        }
      }
    }
    report.fill = summarize(fill);
    const wave = pairs.slice(0, Math.min(pairs.length, Math.floor(WAVE_SOCKETS / 2)));
    report.waveSockets = wave.length * 2;
    const hostTokens = await Promise.all(wave.map(hostTicket));
    const clientTokens = await Promise.all(wave.map(clientTicket));
    const stormStartedAt = performance.now();
    const [hostResults, clientResults] = await Promise.all([
      Promise.all(wave.map((pair, offset) => openHost(url, pair, hostTokens[offset] ?? ""))),
      Promise.all(clientTokens.map((token) => openClient(url, token))),
    ]);
    report.stormWallMs = Math.round(performance.now() - stormStartedAt);
    report.stormHosts = summarize(hostResults);
    report.stormClients = summarize(clientResults);
    report.storm = summarize([...hostResults, ...clientResults]);
    wave.forEach((pair, offset) => {
      pair.host = hostResults[offset]?.socket ?? pair.host;
      pair.client = clientResults[offset]?.socket ?? pair.client;
    });
    memoryHigh();
    report.completed = true;
    return report;
  } finally {
    for (const pair of pairs) {
      pair.host?.close();
      pair.client?.close();
    }
    child.kill("SIGTERM");
    await new Promise((done) => (child.exitCode === null ? child.once("exit", done) : done(undefined)));
    turn.close();
    await new Promise((done) => controlPlane.close(done));
  }
}

const sizes = readSizes();
const reports: SizeReport[] = [];
let failure: string | null = null;
try {
  for (const sockets of sizes) {
    logger.info(`Size ${sockets}: fill, then a reconnect wave of up to ${WAVE_SOCKETS} sockets.`);
    const report = await runSize(sockets);
    reports.push(report);
    logger.info(
      `Size ${report.sockets}: fill p50 ${report.fill?.p50} ms p99 ${report.fill?.p99} ms; wave ${report.waveSockets} p50 ${report.storm?.p50} ms p99 ${report.storm?.p99} ms; failed ${report.storm?.failed ?? "n/a"}.`,
    );
    if (!report.completed) break;
  }
} catch (error) {
  failure = error instanceof Error ? error.message : String(error);
}

const completed = reports.filter((report) => report.completed && report.storm);
const smallest = completed.at(0);
const largest = completed.at(-1);
const p99Ratio =
  smallest?.storm && largest?.storm && largest !== smallest ? largest.storm.p99 / smallest.storm.p99 : null;
const failedConnects = completed.reduce(
  (sum, report) => sum + (report.fill?.failed ?? 0) + (report.storm?.failed ?? 0),
  0,
);
const passed =
  failure === null &&
  completed.length === sizes.length &&
  failedConnects === 0 &&
  (p99Ratio === null || p99Ratio <= FLAT_P99_RATIO);
mkdirSync(OUT, { recursive: true });
const reportPath = resolve(OUT, "report.json");
writeFileSync(
  reportPath,
  `${JSON.stringify(
    {
      status: passed ? "passed" : "failed",
      measuredAt: new Date().toISOString(),
      platform: process.platform,
      sizes,
      waveSockets: WAVE_SOCKETS,
      gate: { stormP99Ratio: p99Ratio, maximumRatio: FLAT_P99_RATIO, failedConnects },
      failure,
      reports,
      signalOutput: serviceOutput.slice(-20),
    },
    null,
    2,
  )}\n`,
);
logger.info(
  `Wrote ${reportPath}: ${passed ? "passed" : "failed"}; wave p99 ratio ${p99Ratio?.toFixed(2) ?? "n/a"} (limit ${FLAT_P99_RATIO}).`,
);
process.exit(passed ? 0 : 1);
