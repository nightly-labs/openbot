import { readFile } from "node:fs/promises";
import { Effect, Option, Schedule, Schema } from "effect";

const SCHEMA_VERSION = 4;
const SAMPLE_INTERVAL_MILLISECONDS = 5 * 60 * 1_000;
const FETCH_TIMEOUT_MILLISECONDS = 5_000;
const DEFAULT_WORKER_HEALTH_PORT_BASE = 9650;
const WEBHOOK_ANSWER_STATUSES = ["200", "202", "400", "401", "404", "413", "415", "429", "503", "504"] as const;
const WEBHOOK_COUNTERS = [
  ["webhook_waits", "openbot_remote_webhook_waits_total"],
  ["webhook_wait_ms", "openbot_remote_webhook_wait_milliseconds_total"],
  ["webhook_slow_waits", "openbot_remote_webhook_slow_waits_total"],
] as const;
const ALLOCATION_TYPES = new Map([
  ["UDP", "udp"],
  ["TCP", "tcp"],
  ["TLS/TCP", "tls"],
]);

class CapacityReportError extends Schema.TaggedError<CapacityReportError>()("CapacityReportError", {
  source: Schema.Literals(["turn", "signal", "openpanel"]),
}) {}

interface Sample {
  type: string;
  status: string;
  value: number;
}

const label = (labels: string, name: string) => new RegExp(`(?:^|,)${name}="([^"]*)"`, "u").exec(labels)?.[1] ?? "";

function samples(page: string, name: string): Sample[] {
  const result: Sample[] = [];
  for (const line of page.split("\n")) {
    const match = /^([a-z_]+)(?:\{([^}]*)\})? ([0-9.e+-]+)$/u.exec(line);
    if (!match || match[1] !== name) continue;
    const value = Number(match[3]);
    if (!Number.isFinite(value) || value < 0) continue;
    const labels = match[2] ?? "";
    result.push({ type: label(labels, "type"), status: label(labels, "status"), value });
  }
  return result;
}

function webhookCounters(page: string): Map<string, number> {
  const counters = new Map<string, number>();
  for (const status of WEBHOOK_ANSWER_STATUSES) counters.set(`webhook_answers_${status}`, 0);
  for (const sample of samples(page, "openbot_remote_webhook_answers_total")) {
    const key = `webhook_answers_${sample.status}`;
    if (counters.has(key)) counters.set(key, sample.value);
  }
  for (const [property, name] of WEBHOOK_COUNTERS) counters.set(property, total(page, name));
  return counters;
}

function webhookInterval(page: string, previous: Map<string, number>, current: Map<string, number>) {
  if (!page.includes("openbot_remote_webhook_answers_total")) return {};
  const restarted = [...current].some(([key, value]) => value < (previous.get(key) ?? 0));
  const delta = (key: string) => (current.get(key) ?? 0) - (restarted ? 0 : (previous.get(key) ?? 0));
  const properties: Record<string, number> = {};
  for (const status of WEBHOOK_ANSWER_STATUSES)
    properties[`webhook_answers_${status}`] = delta(`webhook_answers_${status}`);
  const waits = delta("webhook_waits");
  properties.webhook_waits = waits;
  properties.webhook_slow_waits = delta("webhook_slow_waits");
  if (waits > 0) properties.webhook_wait_ms_avg = Math.round(delta("webhook_wait_ms") / waits);
  return properties;
}

interface NetworkSample {
  name: string;
  received: number;
  sent: number;
}

function defaultInterface(routes: string) {
  for (const line of routes.split("\n").slice(1)) {
    const [name, destination, , , , , , mask] = line.trim().split(/\s+/u);
    if (name && destination === "00000000" && mask === "00000000") return name;
  }
  return null;
}

function interfaceBytes(page: string, name: string): NetworkSample | null {
  for (const line of page.split("\n")) {
    const separator = line.indexOf(":");
    if (separator < 0 || line.slice(0, separator).trim() !== name) continue;
    const fields = line
      .slice(separator + 1)
      .trim()
      .split(/\s+/u)
      .map(Number);
    const [received, sent] = [fields[0], fields[8]];
    if (received === undefined || sent === undefined) return null;
    if (!(Number.isSafeInteger(received) && Number.isSafeInteger(sent) && received >= 0 && sent >= 0)) return null;
    return { name, received, sent };
  }
  return null;
}

const readNetwork = (config: ReporterConfig) =>
  Effect.tryPromise(async () => {
    const name = defaultInterface(await readFile(config.networkRoutePath, "utf8"));
    return name ? interfaceBytes(await readFile(config.networkDevicePath, "utf8"), name) : null;
  }).pipe(Effect.catch(() => Effect.succeed(null)));

function networkInterval(previous: NetworkSample | null, current: NetworkSample | null) {
  if (!previous || !current || previous.name !== current.name) return {};
  const reset = current.received < previous.received || current.sent < previous.sent;
  return {
    network_in_bytes: current.received - (reset ? 0 : previous.received),
    network_out_bytes: current.sent - (reset ? 0 : previous.sent),
  };
}

const total = (page: string, name: string) => samples(page, name).reduce((sum, sample) => sum + sample.value, 0);

interface CpuSample {
  seconds: number;
  at: number;
  startedAt: number;
}

function cpuCorePct(previous: CpuSample | null, current: CpuSample | null) {
  if (!previous || !current || current.startedAt !== previous.startedAt || current.at <= previous.at) return null;
  if (current.seconds < previous.seconds) return null;
  const elapsedSeconds = (current.at - previous.at) / 1_000;
  return Math.round((1_000 * (current.seconds - previous.seconds)) / elapsedSeconds) / 10;
}

const eventLoopLag = (page: string) =>
  page.includes("openbot_remote_event_loop_lag_max_milliseconds")
    ? total(page, "openbot_remote_event_loop_lag_max_milliseconds")
    : null;

function processInterval(page: string, previous: CpuSample | null, current: CpuSample | null) {
  const properties: Record<string, number> = {};
  const lag = eventLoopLag(page);
  if (lag !== null) properties.signal_event_loop_lag_max_ms = lag;
  const cpu = cpuCorePct(previous, current);
  if (cpu !== null) properties.signal_cpu_core_pct = cpu;
  return properties;
}

function cpuSample(page: string): CpuSample | null {
  return page.includes("openbot_remote_process_cpu_seconds_total")
    ? {
        seconds: total(page, "openbot_remote_process_cpu_seconds_total"),
        at: Date.now(),
        startedAt: total(page, "openbot_remote_process_start_time_seconds"),
      }
    : null;
}

const request = (url: string, source: CapacityReportError["source"], init: RequestInit = {}) =>
  Effect.tryPromise({
    try: async (signal) => {
      const response = await fetch(url, {
        ...init,
        signal: AbortSignal.any([signal, AbortSignal.timeout(FETCH_TIMEOUT_MILLISECONDS)]),
      });
      if (!response.ok) {
        await response.body?.cancel();
        throw new Error(`HTTP ${response.status}`);
      }
      return response.text();
    },
    catch: () => new CapacityReportError({ source }),
  });

interface CapacityBase {
  webhook: Map<string, number> | null;
  network: NetworkSample | null;
  cpu: CpuSample | null;
  workerCpu: Map<string, CpuSample | null>;
}

interface SignalWorker {
  id: string;
  metricsUrls: string[];
}

interface ReporterConfig {
  trackUrl: string;
  clientId: string;
  clientSecret: string;
  turnMetricsUrl: string;
  signalMetricsUrls: string[];
  workers: SignalWorker[];
  signalMetricsToken: string;
  turnHost: string;
  intervalMilliseconds: number;
  networkRoutePath: string;
  networkDevicePath: string;
}

const urlList = (value: string) =>
  value
    .split(",")
    .map((url) => url.trim())
    .filter(Boolean);

const WORKER_ID = /^[a-z0-9-]{1,32}$/u;
const MAX_WORKERS = 24;

function readWorkers(list: string, healthPortBase: number): SignalWorker[] {
  const ids = list
    .split(",")
    .map((entry) => entry.trim().split("=")[0] ?? "")
    .filter((id) => WORKER_ID.test(id))
    .slice(0, MAX_WORKERS);
  return ids.map((id, index) => {
    const healthPort = healthPortBase + 2 * (index + 1);
    return {
      id,
      metricsUrls: [`http://127.0.0.1:${healthPort}/metrics`, `http://127.0.0.1:${healthPort + 1}/metrics`],
    };
  });
}

function readConfig(environment: Record<string, string | undefined>): ReporterConfig | null {
  const clientId = environment.OPENPANEL_CLIENT_ID?.trim();
  const clientSecret = environment.OPENPANEL_CLIENT_SECRET?.trim();
  const signalMetricsToken = environment.REMOTE_METRICS_TOKEN?.trim();
  const turnHost = environment.TURN_DOMAIN?.trim();
  if (!clientId || !clientSecret || !signalMetricsToken || !turnHost) return null;
  return {
    trackUrl: environment.OPENPANEL_TRACK_URL ?? "https://analytics.openbot.run/api/track",
    clientId,
    clientSecret,
    turnMetricsUrl: environment.TURN_METRICS_URL ?? "http://127.0.0.1:9641/metrics",
    signalMetricsUrls: urlList(environment.SIGNAL_METRICS_URL?.trim() || "http://127.0.0.1:9642/metrics"),
    workers: readWorkers(
      environment.SIGNAL_WORKERS ?? "",
      Number(environment.SIGNAL_WORKER_HEALTH_PORT_BASE) || DEFAULT_WORKER_HEALTH_PORT_BASE,
    ),
    signalMetricsToken,
    turnHost,
    intervalMilliseconds: Number(environment.CAPACITY_REPORT_INTERVAL_MS) || SAMPLE_INTERVAL_MILLISECONDS,
    networkRoutePath: environment.NETWORK_ROUTE_PATH ?? "/proc/net/route",
    networkDevicePath: environment.NETWORK_DEVICE_PATH ?? "/proc/net/dev",
  };
}

const signalPage = (config: ReporterConfig, urls: string[]) =>
  Effect.firstSuccessOf(
    urls.map((url) => request(url, "signal", { headers: { Authorization: `Bearer ${config.signalMetricsToken}` } })),
  );

function workerProperties(config: ReporterConfig, pages: Option.Option<string>[], base: CapacityBase) {
  const properties: Record<string, number> = { signal_workers: config.workers.length };
  let up = 0;
  let sockets = 0;
  let peerConnections = 0;
  const cpu: number[] = [];
  const lag: number[] = [];
  config.workers.forEach((worker, index) => {
    const page = pages[index];
    if (!page || Option.isNone(page)) {
      base.workerCpu.set(worker.id, null);
      return;
    }
    up += 1;
    sockets += total(page.value, "openbot_remote_signal_sockets");
    peerConnections += total(page.value, "openbot_remote_peer_connections");
    const sample = cpuSample(page.value);
    const pct = cpuCorePct(base.workerCpu.get(worker.id) ?? null, sample);
    base.workerCpu.set(worker.id, sample);
    if (pct !== null) cpu.push(pct);
    const workerLag = eventLoopLag(page.value);
    if (workerLag !== null) lag.push(workerLag);
  });
  properties.signal_workers_up = up;
  properties.signal_worker_sockets = sockets;
  properties.signal_worker_peer_connections = peerConnections;
  if (cpu.length > 0) properties.signal_worker_cpu_core_pct_max = Math.max(...cpu);
  if (lag.length > 0) properties.signal_worker_event_loop_lag_max_ms = Math.max(...lag);
  return properties;
}

const report = Effect.fn("CapacityReport.report")(function* (config: ReporterConfig, base: CapacityBase) {
  const [network, turn, signal, workerPages] = yield* Effect.all(
    [
      readNetwork(config),
      request(config.turnMetricsUrl, "turn"),
      signalPage(config, config.signalMetricsUrls),
      Effect.all(
        config.workers.map((worker) => signalPage(config, worker.metricsUrls).pipe(Effect.option)),
        { concurrency: "unbounded" },
      ),
    ],
    { concurrency: "unbounded" },
  );
  const properties: Record<string, string | number> = {
    surface: "signal",
    environment: "production",
    event_schema_version: SCHEMA_VERSION,
    turn_host: config.turnHost,
    turn_allocations: total(turn, "turn_total_allocations"),
    signal_sockets: total(signal, "openbot_remote_signal_sockets"),
    signal_peer_connections: total(signal, "openbot_remote_peer_connections"),
  };
  const counters = webhookCounters(signal);
  const previous = base.webhook;
  base.webhook = counters;
  if (previous) Object.assign(properties, webhookInterval(signal, previous, counters));
  Object.assign(properties, networkInterval(base.network, network));
  if (network) base.network = network;
  const cpu = cpuSample(signal);
  Object.assign(properties, processInterval(signal, base.cpu, cpu));
  base.cpu = cpu;
  if (config.workers.length > 0) Object.assign(properties, workerProperties(config, workerPages, base));
  for (const type of ALLOCATION_TYPES.values()) properties[`turn_allocations_${type}`] = 0;
  for (const sample of samples(turn, "turn_total_allocations")) {
    const type = ALLOCATION_TYPES.get(sample.type);
    if (type) properties[`turn_allocations_${type}`] = sample.value;
  }
  yield* request(config.trackUrl, "openpanel", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "openpanel-client-id": config.clientId,
      "openpanel-client-secret": config.clientSecret,
    },
    body: JSON.stringify({ type: "track", payload: { name: "signal_capacity", properties } }),
  });
});

const main = Effect.gen(function* () {
  const config = readConfig(process.env);
  if (!config) {
    console.info(
      "Capacity report off: OPENPANEL_CLIENT_ID, OPENPANEL_CLIENT_SECRET, REMOTE_METRICS_TOKEN or TURN_DOMAIN is missing.",
    );
    return;
  }
  const base: CapacityBase = { webhook: null, network: null, cpu: null, workerCpu: new Map() };
  yield* Effect.suspend(() => report(config, base)).pipe(
    Effect.catch((error) => Effect.sync(() => console.warn("Capacity report failed.", { source: error.source }))),
    Effect.repeat(Schedule.spaced(config.intervalMilliseconds)),
  );
});

Effect.runFork(main);
