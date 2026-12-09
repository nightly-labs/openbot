import { type ChildProcess, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { createSocket, type Socket } from "node:dgram";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";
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
const OUT = join(ROOT, ".openbot-build", "signal-home-stop-gate");
const ENTRY_HOST = "signal.entry.test";
const ENTRY_IPV4 = "192.0.2.1";
const OTHER_IPV4 = "192.0.2.2";
const COUNTRY = "PL";
const HOST_ID = "host-stop-gate";
const TELEGRAM_BOT_ID = "777000333";
const WAIT_MS = 30_000;
const DELIVERY_LIMIT_MS = 60_000;
const SEND_INTERVAL_MS = 500;
const STEADY_DELIVERIES = 3;
const QUIET_MS = 3_000;
const STALE_HOME_LIMIT_MS = 3_000;
const SESSION_SECRET = randomBytes(32).toString("base64url");
const AUTH_WEBHOOK_SECRET = randomBytes(32).toString("base64url");
const TURN_SECRET = randomBytes(32).toString("base64url");
const METRICS_TOKEN = randomBytes(32).toString("base64url");

interface Check {
  name: string;
  passed: boolean;
  detail?: unknown;
}

const checks: Check[] = [];
const check = (name: string, passed: boolean, detail?: unknown) =>
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });

const SeededRoutes = Schema.Struct({ webhookRouteId: Schema.String });
const decodeSeeded = Schema.decodeUnknownSync(Schema.fromJsonString(SeededRoutes));
const IssuedTicket = Schema.Struct({ signalUrl: Schema.String });
const decodeIssued = Schema.decodeUnknownSync(Schema.fromJsonString(IssuedTicket));

type HomeId = "a" | "b" | "c";

interface Home {
  id: HomeId;
  signalPort: number;
  healthPort: number;
  url: string;
  child: ChildProcess;
  exited: Promise<string>;
}

interface Delivered {
  deliveryId: string;
  at: number;
}

interface Attempt {
  at: number;
  status: number | string;
}

interface SenderResult {
  home: HomeId;
  firstDeliveryId: string;
  attempts: Attempt[];
  statuses: Record<string, number>;
  firstAcceptedAfterStopMs: number | null;
  steadyAccepted: number;
}

const output: string[] = [];
const children: ChildProcess[] = [];

const heldPorts: Server[] = [];

function freePort(): Promise<number> {
  return new Promise((resolvePort, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      heldPorts.push(server);
      const address = server.address();
      if (typeof address === "object" && address) resolvePort(address.port);
      else reject(new Error("No port."));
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

function track(child: ChildProcess, label: string) {
  child.stdout?.on("data", (chunk: Buffer) => output.push(`[${label}] ${chunk.toString()}`));
  child.stderr?.on("data", (chunk: Buffer) => output.push(`[${label}] ${chunk.toString()}`));
  children.push(child);
}

const ports = {
  a: { signal: await freePort(), health: await freePort() },
  b: { signal: await freePort(), health: await freePort() },
  c: { signal: await freePort(), health: await freePort() },
};
await Promise.all(heldPorts.map((server) => new Promise((closed) => server.close(closed))));
const homeUrl = (id: HomeId) => `ws://127.0.0.1:${ports[id].signal}/v1/signal`;
const turnServer = await startTurnServer();
const dnsServer = await startEntryDns();
const sessionRoot = mkdtempSync(join(tmpdir(), "signal-home-stop-gate-"));

const shim = spawn("bun", [resolve(ROOT, "apps/auth-api/scripts/ingress-tickets-worker.ts")], {
  cwd: ROOT,
  env: {
    PATH: process.env.PATH ?? "",
    HOME: process.env.HOME ?? "",
    INGRESS_E2E_SIGNAL_URL: homeUrl("a"),
    INGRESS_E2E_TELEGRAM_BOT_ID: TELEGRAM_BOT_ID,
    INGRESS_E2E_SIGNAL_HOMES: (["a", "b", "c"] as const).map((id) => `${id}=${homeUrl(id)}`).join(","),
    INGRESS_E2E_SIGNAL_HOME_COUNTRIES: `${COUNTRY}=b+c`,
    INGRESS_E2E_SIGNAL_SERVICE: "on",
  },
  stdio: ["ignore", "pipe", "pipe"],
});
children.push(shim);
shim.stderr?.on("data", (chunk: Buffer) => output.push(`[account] ${chunk.toString()}`));
const shimReady = await new Promise<{ port: number; publicJwk: unknown }>((resolveReady, reject) => {
  if (!shim.stdout) return reject(new Error("No account service output."));
  const lines = createInterface({ input: shim.stdout });
  lines.once("line", (line) => resolveReady(JSON.parse(line)));
  shim.once("exit", (code) => reject(new Error(`The account service shim exited with code ${code}.`)));
});
const accountUrl = `http://127.0.0.1:${shimReady.port}`;
const shimCall = async (path: string, body: { hostId: string; machineToken: string }) =>
  (await fetch(`${accountUrl}${path}`, { method: "POST", body: JSON.stringify(body) })).text();

function startHome(id: HomeId, publicIpv4: string): Home {
  const child = spawn("bun", [resolve(ROOT, "remote/api/src/index.ts")], {
    cwd: resolve(ROOT, "remote/api"),
    env: {
      PATH: process.env.PATH ?? "",
      HOME: process.env.HOME ?? "",
      REMOTE_SIGNAL_HOST: "127.0.0.1",
      REMOTE_SIGNAL_PORT: String(ports[id].signal),
      REMOTE_HEALTH_HOST: "127.0.0.1",
      REMOTE_HEALTH_PORT: String(ports[id].health),
      REMOTE_TLS_DISABLED: "true",
      REMOTE_TICKET_PUBLIC_KEYS: JSON.stringify({ keys: [shimReady.publicJwk] }),
      REMOTE_CONTROL_PLANE_URL: accountUrl,
      REMOTE_SESSION_SECRET: SESSION_SECRET,
      REMOTE_AUTH_WEBHOOK_SECRET: AUTH_WEBHOOK_SECRET,
      TURN_SHARED_SECRET: TURN_SECRET,
      TURN_HOST: "127.0.0.1",
      TURN_PORT: String(turnServer.address().port),
      REMOTE_METRICS_TOKEN: METRICS_TOKEN,
      REMOTE_DRAIN_SECONDS: "2",
      SIGNAL_ID: id,
      SIGNAL_ENTRY_HOST: ENTRY_HOST,
      SIGNAL_PUBLIC_IPV4: publicIpv4,
      SIGNAL_ENTRY_TEST_DNS_SERVER: `127.0.0.1:${dnsServer.address().port}`,
      SIGNAL_ENTRY_TEST_CHECK_SECONDS: "1",
      SIGNAL_INGRESS_FORWARD_TEST_LOOPBACK: "true",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  track(child, id);
  const exited = new Promise<string>((resolveExit) =>
    child.once("exit", (code, signal) => resolveExit(signal ?? String(code))),
  );
  return { id, signalPort: ports[id].signal, healthPort: ports[id].health, url: homeUrl(id), child, exited };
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
  const text = await metrics(home).catch(() => "");
  return {
    forwarded: metric(text, 'openbot_remote_ingress_forwards_total{result="forwarded"}'),
    failed: metric(text, 'openbot_remote_ingress_forwards_total{result="failed"}'),
    received: metric(text, 'openbot_remote_ingress_forwards_received_total{result="accepted"}'),
  };
}

async function waitForEntryState(home: Home, isEntry: boolean) {
  await waitFor(async () => {
    if (home.child.exitCode !== null) {
      const homeOutput = output.filter((chunk) => chunk.startsWith(`[${home.id}] `)).join("");
      throw new Error(`Signal ${home.id} exited with code ${home.child.exitCode}: ${homeOutput.slice(-800)}`);
    }
    const ready = await fetch(`http://127.0.0.1:${home.healthPort}/health/ready`).then(
      (response) => response.ok,
      () => false,
    );
    if (!ready) return false;
    const text = await metrics(home).catch(() => "");
    return metric(text, `openbot_remote_signal_entry{signal="${home.id}"}`) === (isEntry ? 1 : 0);
  }, `Signal ${home.id} entry state ${isEntry}`);
}

const machineToken = randomBytes(24).toString("base64url");
const delivered: Delivered[] = [];
const ingressStates: Array<{ at: number; state: string }> = [];
const accountCalls: Array<{ at: number; call: string; home: string; signalUrl: string }> = [];

interface HostPeerPlacement {
  country: string;
  preferredSignalHome?: HomeId;
  failedSignalUrl?: string;
}

const hostPeerTicket = async (placement: HostPeerPlacement) => {
  const response = await fetch(`${accountUrl}/v2/remote/hosts/${HOST_ID}/ticket`, {
    method: "POST",
    body: JSON.stringify({ machineToken, signalHome: true, ...placement }),
  });
  return decodeIssued(await response.text()).signalUrl;
};

function homeOfUrl(url: string): HomeId | "unknown" {
  for (const id of ["a", "b", "c"] as const) if (url === homeUrl(id)) return id;
  return "unknown";
}

let deliveryNumber = 0;

async function postWebhook(home: Home, routeId: string, deliveryId: string): Promise<number | string> {
  return fetch(`http://127.0.0.1:${home.signalPort}${WEBHOOK_EVENTS_PATH}/${routeId}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      [WEBHOOK_TIMESTAMP_HEADER]: String(Math.floor(Date.now() / 1_000)),
      [WEBHOOK_DELIVERY_ID_HEADER]: deliveryId,
      [WEBHOOK_SIGNATURE_HEADER]: `sha256=${"0".repeat(64)}`,
    },
    body: JSON.stringify({ deliveryId }),
    signal: AbortSignal.timeout(10_000),
  }).then(
    async (response) => {
      await response.arrayBuffer();
      return response.status;
    },
    (error: unknown) => (error instanceof Error ? error.name : "error"),
  );
}

function nextDeliveryId(label: string) {
  deliveryNumber += 1;
  return `stop-gate-${label}-${deliveryNumber}`;
}

async function retryingSender(home: Home, routeId: string, label: string, stoppedAt: number): Promise<SenderResult> {
  const attempts: Attempt[] = [];
  const firstDeliveryId = nextDeliveryId(`${label}-${home.id}`);
  const deadline = stoppedAt + DELIVERY_LIMIT_MS;
  let firstAcceptedAfterStopMs: number | null = null;
  while (Date.now() < deadline) {
    const status = await postWebhook(home, routeId, firstDeliveryId);
    attempts.push({ at: Date.now() - stoppedAt, status });
    if (status === 202) {
      firstAcceptedAfterStopMs = Date.now() - stoppedAt;
      break;
    }
    await Bun.sleep(SEND_INTERVAL_MS);
  }
  let steadyAccepted = 0;
  if (firstAcceptedAfterStopMs !== null)
    for (let index = 0; index < STEADY_DELIVERIES; index += 1) {
      const status = await postWebhook(home, routeId, nextDeliveryId(`${label}-${home.id}-steady`));
      if (status === 202) steadyAccepted += 1;
    }
  const statuses: Record<string, number> = {};
  for (const attempt of attempts) statuses[String(attempt.status)] = (statuses[String(attempt.status)] ?? 0) + 1;
  return { home: home.id, firstDeliveryId, attempts, statuses, firstAcceptedAfterStopMs, steadyAccepted };
}

async function sendOnce(home: Home, routeId: string, label: string): Promise<SentOnce> {
  const deliveryId = nextDeliveryId(`${label}-${home.id}`);
  const status = await postWebhook(home, routeId, deliveryId);
  await waitFor(() => delivered.some((entry) => entry.deliveryId === deliveryId), deliveryId, 5_000).catch(
    () => undefined,
  );
  return { home: home.id, status, reached: delivered.some((entry) => entry.deliveryId === deliveryId) };
}

function duplicates() {
  const counts = new Map<string, number>();
  for (const entry of delivered) counts.set(entry.deliveryId, (counts.get(entry.deliveryId) ?? 0) + 1);
  return [...counts].filter(([, count]) => count > 1).map(([deliveryId, count]) => ({ deliveryId, count }));
}

interface SentOnce {
  home: HomeId;
  status: number | string;
  reached: boolean;
}

type CaseReport = Awaited<ReturnType<typeof stopCase>>["summary"];

interface Scenarios {
  baseline?: SentOnce[];
  sigterm?: CaseReport;
  restartedB?: SentOnce;
  sigkill?: CaseReport;
  deliveries?: { total: number; duplicates: Array<{ deliveryId: string; count: number }> };
}

const scenarios: Scenarios = {};
const homes: Home[] = [];
let ingress: SignalIngress | null = null;
let releaseWebhooks: (() => void) | null = null;

async function stopCase(options: {
  label: string;
  stop: Home;
  signal: "SIGTERM" | "SIGKILL";
  senders: Home[];
  routeId: string;
  hostPeerMove: boolean;
}) {
  const { label, stop, signal, senders, routeId } = options;
  const counters = Object.fromEntries(
    await Promise.all(homes.map(async (home) => [home.id, await forwardCounters(home)] as const)),
  );
  const deliveredBefore = delivered.length;
  const stoppedAt = Date.now();
  stop.child.kill(signal);
  const exited = await Promise.race([stop.exited, Bun.sleep(WAIT_MS).then(() => "still running")]);
  const exitMs = Date.now() - stoppedAt;
  const moved = options.hostPeerMove
    ? homeOfUrl(await hostPeerTicket({ failedSignalUrl: stop.url, country: COUNTRY }))
    : null;
  const results = await Promise.all(senders.map((home) => retryingSender(home, routeId, label, stoppedAt)));
  const firstHostDelivery = delivered.slice(deliveredBefore)[0];
  const stopToFirstDeliveryMs = firstHostDelivery ? firstHostDelivery.at - stoppedAt : null;
  const onlineAt = ingressStates.find((entry) => entry.at > stoppedAt && entry.state === "online")?.at ?? null;
  await Bun.sleep(QUIET_MS);
  const after = Object.fromEntries(
    await Promise.all(homes.map(async (home) => [home.id, await forwardCounters(home)] as const)),
  );
  const calls = accountCalls.filter((entry) => entry.at > stoppedAt);
  const summary = {
    signal,
    stopped: stop.id,
    exit: exited,
    exitMs,
    hostPeerMovedTo: moved,
    ingressStates: ingressStates
      .filter((entry) => entry.at >= stoppedAt)
      .map((entry) => ({ afterStopMs: entry.at - stoppedAt, state: entry.state })),
    ingressBackOnlineAfterStopMs: onlineAt === null ? null : onlineAt - stoppedAt,
    ingressTicketCalls: calls.map((entry) => ({
      afterStopMs: entry.at - stoppedAt,
      ingressHome: entry.home,
      signalHome: homeOfUrl(entry.signalUrl),
    })),
    stopToFirstDeliveryMs,
    limitMs: DELIVERY_LIMIT_MS,
    senders: results,
    forwardCountersBefore: counters,
    forwardCountersAfter: after,
  };
  return { summary, results, stopToFirstDeliveryMs, calls };
}

try {
  const homeA = startHome("a", ENTRY_IPV4);
  const homeB = startHome("b", OTHER_IPV4);
  const homeC = startHome("c", OTHER_IPV4);
  homes.push(homeA, homeB, homeC);
  await waitForEntryState(homeA, true);
  await waitForEntryState(homeB, false);
  await waitForEntryState(homeC, false);

  const seeded = decodeSeeded(await shimCall("/__host", { hostId: HOST_ID, machineToken }));
  const routeId = seeded.webhookRouteId;
  const placedHome = homeOfUrl(await hostPeerTicket({ preferredSignalHome: "b", country: COUNTRY }));
  check("Setup: the account service places the host on home b, not on the entry a", placedHome === "b", {
    placedHome,
  });

  const centralAuth = new CentralAuthManager({
    apiUrl: accountUrl,
    storagePath: join(sessionRoot, `${HOST_ID}.bin`),
    encrypt: (value) => Buffer.from(value),
    decrypt: (value) => value.toString(),
  });
  centralAuth.useHostCredential(HOST_ID, machineToken);
  const unused = () => Effect.fail(new RemoteWorkflowError({ cause: new Error("This route is not used.") }));
  const desktop = new SignalIngress({
    hostId: () => HOST_ID,
    signedIn: () => true,
    issueTicket: (id) => centralAuth.issueRemoteHostTicket(id).pipe(toRemoteWorkflowError),
    issueSlackRoute: unused,
    issueDiscordRoute: unused,
    issueWebhookRoute: (id) => centralAuth.issueWebhookRoute(id).pipe(toRemoteWorkflowError),
    issueGitHubRoute: unused,
    issueIngressTickets: (id, routes, ingressHome) =>
      centralAuth.issueIngressTickets(id, routes, ingressHome).pipe(
        Effect.tap((issued) =>
          Effect.sync(() =>
            accountCalls.push({
              at: Date.now(),
              call: "ingress-tickets",
              home: ingressHome,
              signalUrl: issued === "unsupported" ? "" : issued.signalUrl,
            }),
          ),
        ),
        toRemoteWorkflowError,
      ),
  });
  ingress = desktop;
  desktop.onState((state) => ingressStates.push({ at: Date.now(), state }));
  desktop.handleWebhooks((delivery) =>
    Effect.sync(() => {
      delivered.push({ deliveryId: delivery.deliveryId, at: Date.now() });
      return { status: 202 as const };
    }),
  );
  releaseWebhooks = desktop.acquireWebhooks();
  await waitFor(() => desktop.state() === "online" && desktop.webhookReady(), "the desktop ingress online");
  const firstHome = homeOfUrl(accountCalls.at(-1)?.signalUrl ?? "");
  check(
    "Setup: the real desktop SignalIngress asks for a placed home and opens its socket on home b",
    firstHome === "b",
    {
      accountCalls,
    },
  );

  const baseline = [await sendOnce(homeA, routeId, "baseline"), await sendOnce(homeC, routeId, "baseline")];
  scenarios.baseline = baseline;
  check(
    "Baseline: a webhook sent to the entry a and a webhook sent to home c reach the host on home b",
    baseline.every((entry) => entry.status === 202 && entry.reached),
    baseline,
  );

  const term = await stopCase({
    label: "sigterm",
    stop: homeB,
    signal: "SIGTERM",
    senders: [homeA, homeC],
    routeId,
    hostPeerMove: true,
  });
  scenarios.sigterm = term.summary;
  check("SIGTERM: home b stops", term.summary.exit !== "still running", { exit: term.summary.exit });
  check(
    "SIGTERM: the account service moves the host peer from home b to home c",
    term.summary.hostPeerMovedTo === "c",
    { hostPeerMovedTo: term.summary.hostPeerMovedTo },
  );
  check(
    "SIGTERM: the desktop SignalIngress opens its socket again on home c",
    desktop.state() === "online" &&
      term.calls.at(-1) !== undefined &&
      homeOfUrl(term.calls.at(-1)?.signalUrl ?? "") === "c",
    { ingressTicketCalls: term.summary.ingressTicketCalls, states: term.summary.ingressStates },
  );
  check(
    `SIGTERM: a webhook sent after the stop reaches the host in ${DELIVERY_LIMIT_MS / 1_000} s or less`,
    term.stopToFirstDeliveryMs !== null && term.stopToFirstDeliveryMs <= DELIVERY_LIMIT_MS,
    { stopToFirstDeliveryMs: term.stopToFirstDeliveryMs },
  );
  check(
    "SIGTERM: each retrying sender (entry a and home c) gets 202, and its next webhooks also get 202",
    term.results.every(
      (entry) => entry.firstAcceptedAfterStopMs !== null && entry.steadyAccepted === STEADY_DELIVERIES,
    ),
    term.results.map(({ attempts: _attempts, ...rest }) => rest),
  );
  check(
    `SIGTERM: each sender gets 202 in ${STALE_HOME_LIMIT_MS / 1_000} s or less after the ingress is online again on home c`,
    term.summary.ingressBackOnlineAfterStopMs !== null &&
      term.results.every(
        (entry) =>
          entry.firstAcceptedAfterStopMs !== null &&
          entry.firstAcceptedAfterStopMs - (term.summary.ingressBackOnlineAfterStopMs ?? 0) <= STALE_HOME_LIMIT_MS,
      ),
    {
      ingressBackOnlineAfterStopMs: term.summary.ingressBackOnlineAfterStopMs,
      senders: term.results.map((entry) => ({
        home: entry.home,
        firstAcceptedAfterStopMs: entry.firstAcceptedAfterStopMs,
      })),
    },
  );
  check(
    "SIGTERM: a webhook sent during the gap gets 503 and is not kept for later",
    term.results.every((entry) => Object.keys(entry.statuses).every((status) => status === "202" || status === "503")),
    term.results.map((entry) => ({ home: entry.home, statuses: entry.statuses })),
  );

  const homeB2 = startHome("b", OTHER_IPV4);
  homes.splice(homes.indexOf(homeB), 1, homeB2);
  await waitForEntryState(homeB2, false);
  const restartedBaseline = await sendOnce(homeB2, routeId, "restarted");
  scenarios.restartedB = restartedBaseline;
  check(
    "After the restart of home b: a webhook sent to home b reaches the host on home c",
    restartedBaseline.status === 202 && restartedBaseline.reached,
    restartedBaseline,
  );

  const kill = await stopCase({
    label: "sigkill",
    stop: homeC,
    signal: "SIGKILL",
    senders: [homeA, homeB2],
    routeId,
    hostPeerMove: false,
  });
  scenarios.sigkill = kill.summary;
  check("SIGKILL: home c stops at once", kill.summary.exit === "SIGKILL", { exit: kill.summary.exit });
  check(
    "SIGKILL: with no host peer move, the desktop SignalIngress falls back to the entry a",
    desktop.state() === "online" &&
      kill.calls.at(-1)?.home === "entry" &&
      homeOfUrl(kill.calls.at(-1)?.signalUrl ?? "") === "a",
    { ingressTicketCalls: kill.summary.ingressTicketCalls, states: kill.summary.ingressStates },
  );
  check(
    `SIGKILL: a webhook sent after the crash reaches the host in ${DELIVERY_LIMIT_MS / 1_000} s or less`,
    kill.stopToFirstDeliveryMs !== null && kill.stopToFirstDeliveryMs <= DELIVERY_LIMIT_MS,
    { stopToFirstDeliveryMs: kill.stopToFirstDeliveryMs },
  );
  check(
    "SIGKILL: each retrying sender (entry a and home b) gets 202, and its next webhooks also get 202",
    kill.results.every(
      (entry) => entry.firstAcceptedAfterStopMs !== null && entry.steadyAccepted === STEADY_DELIVERIES,
    ),
    kill.results.map(({ attempts: _attempts, ...rest }) => rest),
  );
  check(
    `SIGKILL: each sender gets 202 in ${STALE_HOME_LIMIT_MS / 1_000} s or less after the ingress is online again on the entry a`,
    kill.summary.ingressBackOnlineAfterStopMs !== null &&
      kill.results.every(
        (entry) =>
          entry.firstAcceptedAfterStopMs !== null &&
          entry.firstAcceptedAfterStopMs - (kill.summary.ingressBackOnlineAfterStopMs ?? 0) <= STALE_HOME_LIMIT_MS,
      ),
    {
      ingressBackOnlineAfterStopMs: kill.summary.ingressBackOnlineAfterStopMs,
      senders: kill.results.map((entry) => ({
        home: entry.home,
        firstAcceptedAfterStopMs: entry.firstAcceptedAfterStopMs,
      })),
    },
  );
  check(
    "SIGKILL: a webhook sent during the gap gets 503 and is not kept for later",
    kill.results.every((entry) => Object.keys(entry.statuses).every((status) => status === "202" || status === "503")),
    kill.results.map((entry) => ({ home: entry.home, statuses: entry.statuses })),
  );

  const repeated = duplicates();
  scenarios.deliveries = { total: delivered.length, duplicates: repeated };
  check("No webhook delivery ID reaches the host two times", repeated.length === 0, scenarios.deliveries);
} catch (error) {
  check("The scenarios ran to the end", false, error instanceof Error ? error.message : String(error));
} finally {
  releaseWebhooks?.();
  if (ingress) await Effect.runPromise(ingress.dispose());
  for (const child of children) if (child.exitCode === null && child.signalCode === null) child.kill("SIGKILL");
  turnServer.close();
  dnsServer.close();
  rmSync(sessionRoot, { recursive: true, force: true });
}

const passed = checks.length > 0 && checks.every((entry) => entry.passed);
const report = {
  generatedAt: new Date().toISOString(),
  modelled: {
    hostPeerMove:
      "After the SIGTERM, the test calls /v2/remote/hosts/:id/ticket with failedSignalUrl, as the host peer (TeamWebRtcHostGateway renewSignal) does when its Signal socket closes. After the SIGKILL, the test does not make this call, to model an ingress that asks before the host peer moves.",
    accountService:
      "The real RemoteControlPlane runs on a local SQLite D1 in apps/auth-api/scripts/ingress-tickets-worker.ts. It answers ingress-tickets, ticket and route-wake. Its Signal service endpoints accept every signature.",
    webhookSender: `A sender sends the same delivery ID again every ${SEND_INTERVAL_MS} ms until it gets 202.`,
  },
  scenarios,
  checks,
  passed,
  ...(passed ? {} : { serviceOutput: output.join("").slice(-12_000) }),
};
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
for (const entry of checks)
  process.stdout.write(
    entry.passed ? `PASS ${entry.name}\n` : `FAIL ${entry.name}: ${JSON.stringify(entry.detail ?? null)}\n`,
  );
process.exit(passed ? 0 : 1);
