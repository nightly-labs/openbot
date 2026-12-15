import assert from "node:assert/strict";
import { type ChildProcess, spawn, spawnSync } from "node:child_process";
import { generateKeyPairSync, randomBytes } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage, type Server } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createOpenBotLogger } from "@openbot/logging";
import { exportJWK } from "jose";

const logger = createOpenBotLogger("signal-capacity-report-smoke");
const root = resolve(import.meta.dirname, "..");
const outputDirectory = resolve(root, ".openbot-build/signal-capacity-report");
const reporterPath = resolve(root, "remote/api/src/capacity-report.ts");
const metricsToken = randomBytes(24).toString("hex");
const clientSecret = `sec_${randomBytes(16).toString("hex")}`;
const OPEN_SOCKETS = 2;
const REPORT_INTERVAL_MS = 1_500;

const TURN_PAGE = [
  "# TYPE turn_total_allocations gauge",
  'turn_total_allocations{type="UDP"} 1343',
  'turn_total_allocations{type="TCP"} 710',
  'turn_total_allocations{type="TLS/TCP"} 616',
].join("\n");

const ROUTE_PAGE = [
  "Iface\tDestination\tGateway \tFlags\tRefCnt\tUse\tMetric\tMask\t\tMTU\tWindow\tIRTT",
  "docker0\t000011AC\t00000000\t0001\t0\t0\t0\t0000FFFF\t0\t0\t0",
  "eth0\t00000000\t0100A8C0\t0003\t0\t0\t100\t00000000\t0\t0\t0",
  "eth0\t0000A8C0\t00000000\t0001\t0\t0\t100\t00FFFFFF\t0\t0\t0",
].join("\n");
const NETWORK_BASE = { received: 7_000_000_000_000, sent: 6_500_000_000_000 };
const NETWORK_ADDED = { received: 123_456_789, sent: 987_654_321 };
const NETWORK_ADDED_LATER = { received: 5_000_000, sent: 7_000_000 };
const devicePage = (received: number, sent: number) =>
  [
    "Inter-|   Receive                                                |  Transmit",
    " face |bytes    packets errs drop fifo frame compressed multicast|bytes    packets errs drop fifo colls carrier compressed",
    `    lo: ${received * 3} 100 0 0 0 0 0 0 ${received * 3} 100 0 0 0 0 0 0`,
    `  eth0: ${received} 2000 0 0 0 0 0 0 ${sent} 1500 0 0 0 0 0 0`,
    `docker0: ${received * 2} 500 0 0 0 0 0 0 ${sent * 2} 400 0 0 0 0 0 0`,
  ].join("\n");
const networkDirectory = mkdtempSync(join(tmpdir(), "openbot-capacity-network-"));
const networkRoutePath = join(networkDirectory, "route");
const networkDevicePath = join(networkDirectory, "dev");
writeFileSync(networkRoutePath, ROUTE_PAGE);
writeFileSync(networkDevicePath, devicePage(NETWORK_BASE.received, NETWORK_BASE.sent));

const listen = (server: Server) =>
  new Promise<number>((done) =>
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      assert.ok(address && typeof address === "object");
      done(address.port);
    }),
  );

async function freePort() {
  const server = createServer();
  const port = await listen(server);
  await new Promise((done) => server.close(done));
  return port;
}

async function portIsFree(port: number) {
  const server = createServer();
  const bound = await new Promise<boolean>((done) => {
    server.once("error", () => done(false));
    server.listen(port, "127.0.0.1", () => done(true));
  });
  if (bound) await new Promise((done) => server.close(done));
  return bound;
}

async function freePortRun(count: number) {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const first = await freePort();
    if (first + count > 65_535) continue;
    let free = true;
    for (let offset = 1; offset < count && free; offset += 1) free = await portIsFree(first + offset);
    if (free) return first;
  }
  throw new Error(`No ${count} free ports in a row.`);
}

const body = (request: IncomingMessage) =>
  new Promise<string>((done) => {
    let text = "";
    request.on("data", (chunk) => {
      text += chunk;
    });
    request.on("end", () => done(text));
  });

function collect(child: ChildProcess) {
  const output = { text: "" };
  child.stdout?.on("data", (chunk) => {
    output.text += chunk;
  });
  child.stderr?.on("data", (chunk) => {
    output.text += chunk;
  });
  return output;
}

const exitOf = (child: ChildProcess) => new Promise<number | null>((done) => child.on("exit", done));

async function waitForMetrics(url: string, signal: ChildProcess, check: (page: string) => boolean) {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (signal.exitCode !== null) throw new Error(`Signal exited with code ${signal.exitCode}.`);
    const page = await fetch(url, { headers: { Authorization: `Bearer ${metricsToken}` } }).then(
      (response) => (response.ok ? response.text() : ""),
      () => "",
    );
    if (check(page)) return;
    await new Promise((wake) => setTimeout(wake, 200));
  }
  throw new Error("The Signal metrics did not reach the expected state.");
}

let turnRequests = 0;
const turnServer = createServer((_request, response) => {
  turnRequests += 1;
  response.end(TURN_PAGE);
});

interface Capture {
  headers: IncomingMessage["headers"];
  text: string;
}
const captures: Capture[] = [];
const captureWaiters: { count: number; done: (capture: Capture) => void }[] = [];
const captured = (count: number) =>
  new Promise<Capture>((done) => {
    const capture = captures[count - 1];
    if (capture) done(capture);
    else captureWaiters.push({ count, done });
  });
const captureServer = createServer(async (request, response) => {
  const capture = { headers: request.headers, text: await body(request) };
  captures.push(capture);
  response.writeHead(202).end();
  for (const waiter of captureWaiters.filter((item) => item.count === captures.length)) waiter.done(capture);
});

async function webhookRequest(routeId: string, headers: Record<string, string>) {
  const response = await fetch(`http://127.0.0.1:${signalPort}/v1/webhooks/${routeId}`, {
    method: "POST",
    headers,
    body: JSON.stringify({ type: "smoke", data: {} }),
  });
  await response.body?.cancel();
  return response.status;
}

const [turnPort, capturePort, signalPort, healthPort, controlPlanePort] = await Promise.all([
  listen(turnServer),
  listen(captureServer),
  freePort(),
  freePortRun(4),
  freePort(),
]);

const { publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
const publicJwk = { ...(await exportJWK(publicKey)), kid: "capacity-smoke", alg: "ES256", use: "sig" };
const signal = spawn("bun", [resolve(root, "remote/api/src/index.ts")], {
  cwd: resolve(root, "remote/api"),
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
    REMOTE_SESSION_SECRET: randomBytes(32).toString("base64url"),
    REMOTE_AUTH_WEBHOOK_SECRET: randomBytes(32).toString("base64url"),
    REMOTE_METRICS_TOKEN: metricsToken,
    TURN_SHARED_SECRET: randomBytes(32).toString("base64url"),
    TURN_HOST: "127.0.0.1",
  },
  stdio: ["ignore", "pipe", "pipe"],
});
const signalOutput = collect(signal);
const signalExited = exitOf(signal);
const signalMetricsUrl = `http://127.0.0.1:${healthPort}/metrics`;

const sockets: WebSocket[] = [];
try {
  await waitForMetrics(signalMetricsUrl, signal, (page) => page.includes("openbot_remote_signal_sockets 0"));
  for (let index = 0; index < OPEN_SOCKETS; index += 1) {
    sockets.push(new WebSocket(`ws://127.0.0.1:${signalPort}/v1/signal`));
  }
  await waitForMetrics(signalMetricsUrl, signal, (page) =>
    page.includes(`openbot_remote_signal_sockets ${OPEN_SOCKETS}`),
  );

  const reporterEnvironment = {
    PATH: process.env.PATH ?? "",
    CAPACITY_REPORT_INTERVAL_MS: String(REPORT_INTERVAL_MS),
    OPENPANEL_TRACK_URL: `http://127.0.0.1:${capturePort}/track`,
    REMOTE_METRICS_TOKEN: metricsToken,
    TURN_DOMAIN: "turn.example.com",
    TURN_METRICS_URL: `http://127.0.0.1:${turnPort}/metrics`,
    SIGNAL_METRICS_URL: signalMetricsUrl,
    NETWORK_ROUTE_PATH: networkRoutePath,
    NETWORK_DEVICE_PATH: networkDevicePath,
  };
  const reporter = spawn("bun", [reporterPath], {
    cwd: root,
    env: { ...reporterEnvironment, OPENPANEL_CLIENT_ID: "smoke-client", OPENPANEL_CLIENT_SECRET: clientSecret },
    stdio: ["ignore", "pipe", "pipe"],
  });
  const reporterOutput = collect(reporter);
  const reporterExited = exitOf(reporter);
  const reporterFailed = reporterExited.then((code) => {
    throw new Error(`The reporter exited with ${code} before it sent its events: ${reporterOutput.text}`);
  });
  const capture = await Promise.race([captured(1), reporterFailed]);
  writeFileSync(
    networkDevicePath,
    devicePage(NETWORK_BASE.received + NETWORK_ADDED.received, NETWORK_BASE.sent + NETWORK_ADDED.sent),
  );
  const networkEvent = JSON.parse((await Promise.race([captured(2), reporterFailed])).text);
  rmSync(networkDevicePath);
  const unreadEvent = JSON.parse((await Promise.race([captured(3), reporterFailed])).text);
  writeFileSync(
    networkDevicePath,
    devicePage(
      NETWORK_BASE.received + NETWORK_ADDED.received + NETWORK_ADDED_LATER.received,
      NETWORK_BASE.sent + NETWORK_ADDED.sent + NETWORK_ADDED_LATER.sent,
    ),
  );
  const restoredEvent = JSON.parse((await Promise.race([captured(4), reporterFailed])).text);

  const json = { "content-type": "application/json" };
  const signed = {
    ...json,
    "x-openbot-timestamp": String(Math.floor(Date.now() / 1000)),
    "x-openbot-delivery-id": "smoke-delivery-1",
    "x-openbot-signature": `sha256=${"0".repeat(64)}`,
  };
  const webhookStatuses = [
    await webhookRequest("a".repeat(129), json),
    await webhookRequest("smoke-route", { "content-type": "text/plain" }),
    await webhookRequest("smoke-route", json),
    await webhookRequest("smoke-route", signed),
    await webhookRequest("smoke-route", signed),
  ];
  assert.deepEqual(webhookStatuses, [404, 415, 401, 503, 503]);
  let webhookEvent: { payload: { properties: Record<string, string | number> } } | null = null;
  for (let count = 5; count <= 7 && !webhookEvent; count += 1) {
    const next = JSON.parse((await Promise.race([captured(count), reporterFailed])).text);
    if (next.payload.properties.webhook_answers_503 === 2) webhookEvent = next;
  }
  reporter.kill("SIGTERM");
  await reporterExited;
  assert.ok(webhookEvent, "An event counts the webhook answers.");
  const networkProperties = networkEvent.payload.properties;
  assert.equal(networkProperties.network_in_bytes, NETWORK_ADDED.received, "The second event has the traffic in.");
  assert.equal(networkProperties.network_out_bytes, NETWORK_ADDED.sent, "The second event has the traffic out.");
  assert.ok(
    !("network_in_bytes" in unreadEvent.payload.properties || "network_out_bytes" in unreadEvent.payload.properties),
    "An event with no counters has no traffic.",
  );
  assert.equal(restoredEvent.payload.properties.network_in_bytes, NETWORK_ADDED_LATER.received);
  assert.equal(restoredEvent.payload.properties.network_out_bytes, NETWORK_ADDED_LATER.sent);
  const webhookProperties = webhookEvent.payload.properties;
  assert.deepEqual(
    Object.fromEntries(Object.entries(webhookProperties).filter(([key]) => key.startsWith("webhook_"))),
    {
      webhook_answers_200: 0,
      webhook_answers_202: 0,
      webhook_answers_400: 0,
      webhook_answers_401: 1,
      webhook_answers_404: 1,
      webhook_answers_413: 0,
      webhook_answers_415: 1,
      webhook_answers_429: 0,
      webhook_answers_503: 2,
      webhook_answers_504: 0,
      webhook_waits: 0,
      webhook_slow_waits: 0,
    },
  );
  const eventsBeforeOff = captures.length;

  const event = JSON.parse(capture.text);
  const { signal_event_loop_lag_max_ms: firstLag, ...firstProperties } = event.payload.properties;
  event.payload.properties = firstProperties;
  assert.ok(Number.isFinite(firstLag) && firstLag >= 0, `The first event has the event loop lag: ${firstLag}`);
  assert.ok(!("signal_cpu_core_pct" in firstProperties), "The first event has no CPU interval.");
  const cpu = webhookProperties.signal_cpu_core_pct;
  assert.ok(typeof cpu === "number" && Number.isFinite(cpu) && cpu >= 0, `A later event has the Signal CPU: ${cpu}`);
  assert.equal(capture.headers["openpanel-client-id"], "smoke-client");
  assert.equal(capture.headers["openpanel-client-secret"], clientSecret);
  assert.deepEqual(event, {
    type: "track",
    payload: {
      name: "signal_capacity",
      properties: {
        surface: "signal",
        environment: "production",
        event_schema_version: 4,
        turn_host: "turn.example.com",
        turn_allocations: 2669,
        turn_allocations_udp: 1343,
        turn_allocations_tcp: 710,
        turn_allocations_tls: 616,
        signal_sockets: OPEN_SOCKETS,
        signal_peer_connections: 0,
      },
    },
  });
  assert.ok(!capture.text.includes(metricsToken), "The event has no metrics token.");
  assert.ok(!capture.text.includes(clientSecret), "The event has no client secret.");
  assert.ok(
    !reporterOutput.text.includes(metricsToken) && !reporterOutput.text.includes(clientSecret),
    "The log has no secret.",
  );

  const turnRequestsBefore = turnRequests;
  const off = spawn("bun", [reporterPath], { cwd: root, env: reporterEnvironment, stdio: ["ignore", "pipe", "pipe"] });
  const offOutput = collect(off);
  assert.equal(await exitOf(off), 0, `The reporter without a client exits with 0: ${offOutput.text}`);
  assert.match(offOutput.text, /Capacity report off/u);
  assert.equal(captures.length, eventsBeforeOff, "The reporter without a client sends no event.");
  assert.equal(turnRequests, turnRequestsBefore, "The reporter without a client reads no metrics.");

  const workerFirstIndex = captures.length + 1;
  const workerReporter = spawn("bun", [reporterPath], {
    cwd: root,
    env: {
      ...reporterEnvironment,
      SIGNAL_WORKERS: "smoke-up=signal-smoke-up.example.com,smoke-down=signal-smoke-down.example.com,Bad=x",
      SIGNAL_WORKER_HEALTH_PORT_BASE: String(healthPort - 2),
      OPENPANEL_CLIENT_ID: "smoke-client",
      OPENPANEL_CLIENT_SECRET: clientSecret,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  const workerOutput = collect(workerReporter);
  const workerExited = exitOf(workerReporter);
  const workerFailed = workerExited.then((code) => {
    throw new Error(`The worker reporter exited with ${code}: ${workerOutput.text}`);
  });
  const workerFirst = JSON.parse((await Promise.race([captured(workerFirstIndex), workerFailed])).text).payload
    .properties;
  const workerSecond = JSON.parse((await Promise.race([captured(workerFirstIndex + 1), workerFailed])).text).payload
    .properties;
  workerReporter.kill("SIGTERM");
  await workerExited;
  assert.equal(workerFirst.signal_workers, 2, "The report counts the valid workers of SIGNAL_WORKERS.");
  assert.equal(workerFirst.signal_workers_up, 1, "A worker with no metrics is not up.");
  assert.equal(workerFirst.signal_worker_sockets, OPEN_SOCKETS, "The report counts the sockets of the workers.");
  assert.equal(workerFirst.signal_sockets, OPEN_SOCKETS, "The main worker count does not change.");
  assert.equal(workerFirst.signal_worker_peer_connections, 0);
  assert.ok(Number.isFinite(workerFirst.signal_worker_event_loop_lag_max_ms));
  assert.ok(!("signal_worker_cpu_core_pct_max" in workerFirst), "The first worker event has no CPU interval.");
  assert.ok(
    typeof workerSecond.signal_worker_cpu_core_pct_max === "number" && workerSecond.signal_worker_cpu_core_pct_max >= 0,
    "A later event has the worker CPU.",
  );
  assert.ok(
    Object.keys(event.payload.properties).every((key) => !key.startsWith("signal_worker")),
    "With no SIGNAL_WORKERS, the report has no worker property.",
  );

  const nginxScript = resolve(root, "remote/scripts/signal-workers-nginx.sh");
  const nginx = spawnSync("sh", [nginxScript], {
    env: {
      PATH: process.env.PATH ?? "",
      SIGNAL_DOMAIN: "signal-smoke.example.com",
      SIGNAL_ID: "smoke",
      SIGNAL_WORKERS: "smoke2=signal-smoke2.example.com, smoke3=signal-smoke3.example.com",
    },
    encoding: "utf8",
  });
  assert.equal(nginx.status, 0, `The nginx render exits with 0: ${nginx.stderr}`);
  const nginxRoutes = [...nginx.stdout.matchAll(/server_name (\S+);[\s\S]*?proxy_pass (\S+);/gu)].map((match) => [
    match[1],
    match[2],
  ]);
  assert.deepEqual(nginxRoutes, [
    ["signal-smoke2.example.com", "http://127.0.0.1:8101"],
    ["signal-smoke3.example.com", "http://127.0.0.1:8102"],
  ]);
  assert.ok(!nginx.stdout.includes("${"), "The nginx render replaces each value.");
  assert.ok(
    nginx.stdout.includes("/certificates/signal-smoke.example.com.crt;"),
    "The workers use the certificate of the main name.",
  );
  const refused = spawnSync("sh", [nginxScript], {
    env: {
      PATH: process.env.PATH ?? "",
      SIGNAL_DOMAIN: "signal-smoke.example.com",
      SIGNAL_ID: "smoke",
      SIGNAL_WORKERS: "smoke2=a.example.com,smoke2=b.example.com",
    },
    encoding: "utf8",
  });
  assert.notEqual(refused.status, 0, "The nginx render refuses a worker ID that is two times in SIGNAL_WORKERS.");
  assert.equal(refused.stdout, "", "A refused render writes no configuration.");
  const workerScript = resolve(root, "remote/scripts/signal-worker.sh");
  for (const command of [["up", "-d"], ["up", "-d", "coturn", "remote-api-worker-blue"], ["restart"]]) {
    const start = spawnSync("sh", [workerScript, "smoke2", ...command], {
      env: { PATH: process.env.PATH ?? "", SIGNAL_ID: "smoke", SIGNAL_WORKERS: "smoke2=signal-smoke2.example.com" },
      encoding: "utf8",
    });
    assert.equal(start.status, 1, `signal-worker.sh refuses ${command.join(" ")}.`);
    assert.match(start.stderr, /remote-api-worker-blue or remote-api-worker-green/u);
  }

  mkdirSync(outputDirectory, { recursive: true });
  const reportPath = resolve(outputDirectory, "report.json");
  writeFileSync(
    reportPath,
    `${JSON.stringify(
      {
        passed: true,
        event: event.payload,
        webhookStatuses,
        webhookEvent: webhookEvent.payload,
        networkEvent: networkEvent.payload,
        unreadEvent: unreadEvent.payload,
        restoredEvent: restoredEvent.payload,
        workerEvents: [workerFirst, workerSecond],
        nginxRoutes,
        offPathExitCode: 0,
        eventsSent: captures.length,
      },
      null,
      2,
    )}\n`,
  );
  logger.info(`Passed. Report: ${reportPath}`);
} catch (error) {
  logger.error(`Signal output: ${signalOutput.text}`);
  throw error;
} finally {
  for (const socket of sockets) socket.close();
  signal.kill("SIGTERM");
  await signalExited;
  for (const server of [turnServer, captureServer]) server.close();
  rmSync(networkDirectory, { recursive: true, force: true });
}
