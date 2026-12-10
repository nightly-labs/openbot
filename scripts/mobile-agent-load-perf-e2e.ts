import { execFile } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { type DynamicRecord, isDynamicRecord, isNumber, isString } from "@openbot/contracts/runtime-values";
import { createOpenBotLogger } from "@openbot/logging";
import WebSocket from "ws";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", "mobile-agent-load-perf");
const APP_IDS = new Set(["run.openbot.mobile", "run.openbot.mobile.dev"]);
const PROBE = "__openbotWorkload";
const READY_TIMEOUT_MS = 180_000;
const CALL_TIMEOUT_MS = 300_000;
const POLL_MS = 500;
const IDLE_WINDOW_MS = 5_000;

const logger = createOpenBotLogger("mobile-agent-load-perf-e2e");
const run = promisify(execFile);

interface StormCase {
  name: string;
  agents: number;
  events: number;
  batch: number;
  fromEnd?: boolean;
}

const STORMS: StormCase[] = [
  { name: "one-agent-streams", agents: 1, events: 120, batch: 1 },
  { name: "ten-agents-stream", agents: 10, events: 600, batch: 1 },
  { name: "all-agents-burst", agents: 100, events: 2_400, batch: 24 },
  { name: "shown-agents-stream", agents: 10, events: 600, batch: 1, fromEnd: true },
];

function option(name: string): string | null {
  const prefix = `--${name}=`;
  return process.argv.find((arg) => arg.startsWith(prefix))?.slice(prefix.length) || null;
}

class Inspector {
  private nextId = 1;
  private readonly pending = new Map<
    number,
    { resolve: (value: DynamicRecord) => void; reject: (error: Error) => void }
  >();

  private constructor(private readonly socket: WebSocket) {
    socket.on("message", (data) => this.receive(String(data)));
    socket.on("close", () => {
      for (const waiter of this.pending.values()) waiter.reject(new Error("The inspector socket closed."));
      this.pending.clear();
    });
  }

  static async connect(url: string, metro: string): Promise<Inspector> {
    const socket = new WebSocket(url, { headers: { origin: new URL(metro).origin }, perMessageDeflate: false });
    await new Promise<void>((done, fail) => {
      socket.once("open", () => done());
      socket.once("error", fail);
    });
    return new Inspector(socket);
  }

  private receive(text: string) {
    const reply = JSON.parse(text);
    if (!isDynamicRecord(reply) || !isNumber(reply.id)) return;
    const waiter = this.pending.get(reply.id);
    if (!waiter) return;
    this.pending.delete(reply.id);
    if (isDynamicRecord(reply.error)) {
      waiter.reject(new Error(isString(reply.error.message) ? reply.error.message : "Inspector error."));
      return;
    }
    waiter.resolve(isDynamicRecord(reply.result) ? reply.result : {});
  }

  send(method: string, params: DynamicRecord = {}): Promise<DynamicRecord> {
    const id = this.nextId++;
    const reply = new Promise<DynamicRecord>((done, fail) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        fail(new Error(`No answer for ${method} after ${CALL_TIMEOUT_MS} ms.`));
      }, CALL_TIMEOUT_MS);
      this.pending.set(id, {
        resolve: (value) => {
          clearTimeout(timer);
          done(value);
        },
        reject: (error) => {
          clearTimeout(timer);
          fail(error);
        },
      });
    });
    this.socket.send(JSON.stringify({ id, method, params }));
    return reply;
  }

  async evaluate(expression: string): Promise<unknown> {
    const result = await this.send("Runtime.evaluate", { expression, returnByValue: true });
    const exception = isDynamicRecord(result.exceptionDetails) ? result.exceptionDetails : null;
    if (exception) {
      const thrown = isDynamicRecord(exception.exception) ? exception.exception : null;
      throw new Error(isString(thrown?.description) ? thrown.description : "The expression threw.");
    }
    return isDynamicRecord(result.result) ? result.result.value : undefined;
  }

  async json(expression: string): Promise<DynamicRecord> {
    const slot = `__openbotPerfResult${this.nextId}`;
    await this.evaluate(
      `(globalThis.${slot} = null, Promise.resolve(${expression}).then((value) => { globalThis.${slot} = { value }; }, (error) => { globalThis.${slot} = { error: String(error) }; }), 0)`,
    );
    const deadline = Date.now() + CALL_TIMEOUT_MS;
    while (Date.now() < deadline) {
      const raw = await this.evaluate(`JSON.stringify(globalThis.${slot})`);
      const settled = isString(raw) ? JSON.parse(raw) : null;
      if (isDynamicRecord(settled)) {
        await this.evaluate(`delete globalThis.${slot}`);
        if (isString(settled.error)) throw new Error(settled.error);
        const parsed = isString(settled.value) ? JSON.parse(settled.value) : null;
        if (!isDynamicRecord(parsed)) throw new Error(`${expression} returned no JSON record.`);
        return parsed;
      }
      await new Promise((done) => setTimeout(done, 100));
    }
    throw new Error(`${expression} did not settle.`);
  }

  close() {
    this.socket.close();
  }
}

async function inspectorUrl(metro: string, deviceName: string | null): Promise<string | null> {
  const response = await fetch(`${metro}/json/list`).catch(() => null);
  if (!response?.ok) return null;
  const targets = await response.json();
  const found = (Array.isArray(targets) ? targets : [])
    .filter(isDynamicRecord)
    .findLast(
      (entry) =>
        isString(entry.appId) &&
        APP_IDS.has(entry.appId) &&
        isString(entry.webSocketDebuggerUrl) &&
        (!deviceName || entry.deviceName === deviceName),
    );
  return found && isString(found.webSocketDebuggerUrl) ? found.webSocketDebuggerUrl : null;
}

async function connectReady(metro: string, deviceName: string | null, after: number): Promise<Inspector> {
  const deadline = Date.now() + READY_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const url = await inspectorUrl(metro, deviceName);
    if (url) {
      const inspector = await Inspector.connect(url, metro).catch(() => null);
      if (inspector) {
        const info = await inspector.json(`typeof ${PROBE} === "object" ? ${PROBE}.info() : "null"`).catch(() => null);
        if (
          info &&
          isNumber(info.sinks) &&
          info.sinks > 0 &&
          isNumber(info.agents) &&
          info.agents > 0 &&
          isNumber(info.firstListAt) &&
          isNumber(info.bootAt) &&
          info.bootAt >= after
        ) {
          return inspector;
        }
        inspector.close();
      }
    }
    await new Promise((done) => setTimeout(done, POLL_MS));
  }
  throw new Error("The app has no ready workload probe with a shown agent list. Sign in and open the agent list.");
}

async function connectBooted(metro: string, deviceName: string | null, after: number): Promise<Inspector> {
  const deadline = Date.now() + READY_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const url = await inspectorUrl(metro, deviceName);
    const inspector = url ? await Inspector.connect(url, metro).catch(() => null) : null;
    if (inspector) {
      const bootAt = await inspector
        .evaluate(`typeof ${PROBE} === "object" ? JSON.parse(${PROBE}.info()).bootAt : 0`)
        .catch(() => 0);
      if (isNumber(bootAt) && bootAt >= after) return inspector;
      inspector.close();
    }
    await new Promise((done) => setTimeout(done, 100));
  }
  throw new Error("The relaunched app did not attach to Metro.");
}

async function waitForStartup(inspector: Inspector): Promise<DynamicRecord> {
  const deadline = Date.now() + READY_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const info = await inspector.json(`${PROBE}.info()`);
    if (isDynamicRecord(info.startup) && info.startup.done === true) return info;
    await new Promise((done) => setTimeout(done, 1_000));
  }
  throw new Error("The startup window did not end.");
}

async function heapBytes(inspector: Inspector): Promise<number | null> {
  const value = await inspector
    .evaluate("typeof HermesInternal === 'object' ? HermesInternal.getInstrumentedStats().js_heapSize : null")
    .catch(() => null);
  return isNumber(value) ? value : null;
}

interface ProfileNode {
  id: number;
  callFrame: { functionName: string; url: string; lineNumber: number };
  children?: number[];
}

interface CpuProfile {
  nodes: ProfileNode[];
  samples: number[];
  timeDeltas: number[];
}

interface ProfileSummary {
  busyMs: number;
  sampledMs: number;
  selfTop: { name: string; ms: number }[];
  totalTop: { name: string; ms: number }[];
}

const IDLE_FRAMES = new Set(["[root]", "(root)", "(idle)", "[Idle]", "(program)"]);

function isCpuProfile(value: unknown): value is CpuProfile {
  return (
    isDynamicRecord(value) &&
    Array.isArray(value.nodes) &&
    Array.isArray(value.samples) &&
    Array.isArray(value.timeDeltas)
  );
}

function frameName(node: ProfileNode): string {
  const file = node.callFrame.url.split(/[/?]/).filter(Boolean).at(-1) ?? "";
  return `${node.callFrame.functionName || "(anonymous)"} ${file}:${node.callFrame.lineNumber + 1}`;
}

function topOf(totals: Map<string, number>): { name: string; ms: number }[] {
  return [...totals]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 25)
    .map(([name, micros]) => ({ name, ms: Math.round(micros / 100) / 10 }));
}

function summarizeProfile(profile: CpuProfile): ProfileSummary {
  const byId = new Map(profile.nodes.map((node) => [node.id, node]));
  const parentOf = new Map<number, number>();
  for (const node of profile.nodes) for (const child of node.children ?? []) parentOf.set(child, node.id);
  const self = new Map<string, number>();
  const total = new Map<string, number>();
  let busy = 0;
  let sampled = 0;
  profile.samples.forEach((sample, index) => {
    const micros = profile.timeDeltas[index + 1] ?? 0;
    sampled += micros;
    const node = byId.get(sample);
    if (!node || IDLE_FRAMES.has(node.callFrame.functionName)) return;
    busy += micros;
    self.set(frameName(node), (self.get(frameName(node)) ?? 0) + micros);
    const seen = new Set<string>();
    for (let current: number | undefined = sample; current !== undefined; current = parentOf.get(current)) {
      const ancestor = byId.get(current);
      if (!ancestor || IDLE_FRAMES.has(ancestor.callFrame.functionName)) continue;
      const name = frameName(ancestor);
      if (seen.has(name)) continue;
      seen.add(name);
      total.set(name, (total.get(name) ?? 0) + micros);
    }
  });
  return {
    busyMs: Math.round(busy / 100) / 10,
    sampledMs: Math.round(sampled / 100) / 10,
    selfTop: topOf(self),
    totalTop: topOf(total),
  };
}

async function profiled<T>(
  inspector: Inspector,
  file: string,
  work: () => Promise<T>,
): Promise<{ result: T; profile: ProfileSummary | null }> {
  await inspector.send("Profiler.start");
  const outcome = await work().then(
    (value) => ({ value }),
    (error: unknown) => ({ error }),
  );
  const stopped = await inspector.send("Profiler.stop");
  writeFileSync(file, JSON.stringify(stopped.profile ?? null));
  if ("error" in outcome) throw outcome.error;
  const result = outcome.value;
  const raw = stopped.profile;
  return { result, profile: isCpuProfile(raw) ? summarizeProfile(raw) : null };
}

async function commit(): Promise<string | null> {
  const result = await run("git", ["rev-parse", "--short", "HEAD"], { cwd: ROOT }).catch(() => null);
  return result?.stdout.trim() || null;
}

interface ControlWaiter {
  resolve: (value: DynamicRecord) => void;
  reject: (error: Error) => void;
}

class ControlChannel {
  private nextId = 1;
  private readonly queue: { id: number; method: string; args: unknown[] }[] = [];
  private readonly waiters = new Map<number, ControlWaiter>();
  private poll: ServerResponse | null = null;
  private listed: { bootAt: number; resolve: () => void } | null = null;
  bootAt = 0;

  private constructor(private readonly server: ReturnType<typeof createServer>) {}

  static async listen(port: number): Promise<ControlChannel> {
    let channel: ControlChannel | null = null;
    const server = createServer((request, response) => channel?.receive(request, response));
    channel = new ControlChannel(server);
    await new Promise<void>((done) => server.listen(port, "0.0.0.0", done));
    return channel;
  }

  private async receive(request: IncomingMessage, response: ServerResponse) {
    const url = new URL(request.url ?? "/", "http://control");
    const bootAt = Number(url.searchParams.get("bootAt") ?? "0");
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(Buffer.from(chunk));
    const body = Buffer.concat(chunks).toString("utf8");
    if (url.pathname === "/listed") {
      const info = JSON.parse(body);
      this.adopt(isDynamicRecord(info) && isNumber(info.bootAt) ? info.bootAt : 0);
      response.end();
      return;
    }
    if (url.pathname === "/result") {
      const waiter = this.waiters.get(Number(url.searchParams.get("id")));
      response.end();
      if (!waiter || bootAt !== this.bootAt) return;
      this.waiters.delete(Number(url.searchParams.get("id")));
      const parsed = JSON.parse(body);
      if (isDynamicRecord(parsed) && isString(parsed.error)) waiter.reject(new Error(parsed.error));
      else waiter.resolve(isDynamicRecord(parsed) ? parsed : {});
      return;
    }
    if (url.pathname === "/command") {
      if (bootAt > this.bootAt) this.adopt(bootAt);
      if (bootAt !== this.bootAt) {
        response.statusCode = 204;
        response.end();
        return;
      }
      this.poll?.writeHead(204).end();
      this.poll = response;
      response.on("close", () => {
        if (this.poll === response) this.poll = null;
      });
      this.flush();
      return;
    }
    response.statusCode = 404;
    response.end();
  }

  private adopt(bootAt: number) {
    if (bootAt === this.bootAt) return;
    this.bootAt = bootAt;
    this.poll?.writeHead(204).end();
    this.poll = null;
    if (this.listed && this.bootAt >= this.listed.bootAt) this.listed.resolve();
  }

  private flush() {
    const command = this.queue.shift();
    if (!command || !this.poll) {
      if (command) this.queue.unshift(command);
      return;
    }
    const poll = this.poll;
    this.poll = null;
    if (poll.writableEnded || poll.destroyed) {
      this.queue.unshift(command);
      return;
    }
    poll.setHeader("content-type", "application/json");
    poll.end(JSON.stringify(command));
  }

  waitListed(after: number): Promise<void> {
    if (this.bootAt >= after) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("The app did not show its agent list.")), READY_TIMEOUT_MS);
      this.listed = {
        bootAt: after,
        resolve: () => {
          clearTimeout(timer);
          this.listed = null;
          resolve();
        },
      };
    });
  }

  call(method: string, ...args: unknown[]): Promise<DynamicRecord> {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.waiters.delete(id);
        reject(new Error(`No answer for ${method} after ${CALL_TIMEOUT_MS} ms.`));
      }, CALL_TIMEOUT_MS);
      this.waiters.set(id, {
        resolve: (value) => {
          clearTimeout(timer);
          resolve(value);
        },
        reject: (error) => {
          clearTimeout(timer);
          reject(error);
        },
      });
      this.queue.push({ id, method, args });
      this.flush();
    });
  }

  close() {
    this.poll?.writeHead(204).end();
    this.server.close();
  }
}

async function controlMain(port: number, label: string, relaunch: string | null, startups: number, storms: boolean) {
  const channel = await ControlChannel.listen(port);
  logger.info(`Control channel on port ${port}. Start the app with EXPO_PUBLIC_OPENBOT_WORKLOAD_CONTROL set.`);
  const startupSamples: DynamicRecord[] = [];
  for (let index = 0; index < startups && relaunch; index += 1) {
    const startedAt = Date.now();
    await run("/bin/sh", ["-c", relaunch]);
    await channel.waitListed(startedAt - 1_000);
    const deadline = Date.now() + READY_TIMEOUT_MS;
    let info = await channel.call("info");
    while (!(isDynamicRecord(info.startup) && info.startup.done === true) && Date.now() < deadline) {
      await new Promise((done) => setTimeout(done, 1_000));
      info = await channel.call("info");
    }
    startupSamples.push({ bootToListMs: info.bootToListMs, ...(isDynamicRecord(info.startup) ? info.startup : {}) });
    logger.info(`Startup ${index + 1}: ${JSON.stringify(startupSamples.at(-1))}`);
  }
  await channel.waitListed(1);
  const info = await channel.call("info");
  logger.info(`Probe ready with ${info.agents} agents.`);
  await new Promise((done) => setTimeout(done, 3_000));
  const idle = await channel.call("frames", IDLE_WINDOW_MS);
  logger.info(`Idle: ${JSON.stringify(idle)}`);
  const results: DynamicRecord[] = [];
  for (const storm of storms ? STORMS : []) {
    const result = await channel.call("storm", {
      agents: storm.agents,
      events: storm.events,
      batch: storm.batch,
      fromEnd: storm.fromEnd === true,
    });
    results.push({ name: storm.name, ...result });
    logger.info(
      `${storm.name}: wall ${result.totalMs} ms, blocked ${result.blockedMs} ms, batch p90 ${result.batchP90Ms} ms, max ${result.batchMaxMs} ms`,
    );
    await new Promise((done) => setTimeout(done, 2_000));
  }
  const idleAfter = await channel.call("frames", IDLE_WINDOW_MS);
  channel.close();
  const report = {
    label,
    mode: "release",
    createdAt: new Date().toISOString(),
    commit: await commit(),
    agents: info.agents,
    startup: startupSamples,
    idle,
    idleAfter,
    storms: results,
  };
  const file = join(OUT, `${label}.json`);
  writeFileSync(file, `${JSON.stringify(report, null, 2)}\n`);
  logger.info(`Report: ${file}`);
  process.exit(0);
}

async function main() {
  const metro = option("metro") ?? "http://127.0.0.1:8081";
  const deviceName = option("device");
  const label = option("label") ?? "current";
  const relaunch = option("relaunch");
  const startups = Number(option("startups") ?? (relaunch ? "3" : "0"));
  mkdirSync(OUT, { recursive: true });
  const control = option("control");
  if (control)
    return controlMain(Number(control), label, relaunch, startups, !process.argv.includes("--startups-only"));

  const startupSamples: DynamicRecord[] = [];
  for (let index = 0; index < startups && relaunch; index += 1) {
    const startedAt = Date.now();
    const launched = run("/bin/sh", ["-c", relaunch]).then(
      () => null,
      (error: unknown) => error,
    );
    const inspector = await connectBooted(metro, deviceName, startedAt - 1_000);
    const { result: info, profile } = await profiled(
      inspector,
      join(OUT, `${label}-startup-${index + 1}.cpuprofile`),
      () => waitForStartup(inspector),
    );
    const launchError = await launched;
    if (launchError) throw launchError;
    inspector.close();
    startupSamples.push({
      bootToListMs: info.bootToListMs,
      ...(isDynamicRecord(info.startup) ? info.startup : {}),
      busyMs: profile?.busyMs ?? null,
      profile,
    });
    const { profile: _summary, ...shown } = startupSamples.at(-1) ?? {};
    logger.info(`Startup ${index + 1}: ${JSON.stringify(shown)}`);
  }

  const inspector = await connectReady(metro, deviceName, 0);
  const info = await inspector.json(`${PROBE}.info()`);
  logger.info(`Probe ready with ${info.agents} agents.`);
  await new Promise((done) => setTimeout(done, 3_000));
  const heapIdleBefore = await heapBytes(inspector);
  const idleRun = await profiled(inspector, join(OUT, `${label}-idle.cpuprofile`), () =>
    inspector.json(`${PROBE}.frames(${IDLE_WINDOW_MS})`),
  );
  const idle = { ...idleRun.result, busyMs: idleRun.profile?.busyMs ?? null, profile: idleRun.profile };
  logger.info(`Idle: frames ${String(idleRun.result.frames)}, JS busy ${idle.busyMs} ms in ${IDLE_WINDOW_MS} ms`);

  const storms: DynamicRecord[] = [];
  for (const storm of STORMS) {
    const expression = `${PROBE}.storm(${JSON.stringify({ agents: storm.agents, events: storm.events, batch: storm.batch, fromEnd: storm.fromEnd === true })})`;
    const { result, profile } = await profiled(inspector, join(OUT, `${label}-${storm.name}.cpuprofile`), () =>
      inspector.json(expression),
    );
    const busyMs = profile?.busyMs ?? null;
    const busyPerEventMs =
      busyMs !== null && isNumber(result.events) ? Math.round((busyMs / result.events) * 1000) / 1000 : null;
    storms.push({ name: storm.name, ...result, busyMs, busyPerEventMs, profile });
    logger.info(
      `${storm.name}: wall ${result.totalMs} ms, JS busy ${busyMs} ms, ${busyPerEventMs} ms per event, batch p90 ${result.batchP90Ms} ms, max ${result.batchMaxMs} ms`,
    );
    await new Promise((done) => setTimeout(done, 2_000));
  }
  const idleAfter = await inspector.json(`${PROBE}.frames(${IDLE_WINDOW_MS})`);
  const heapIdleAfter = await heapBytes(inspector);
  inspector.close();

  const report = {
    label,
    createdAt: new Date().toISOString(),
    commit: await commit(),
    metro,
    device: deviceName,
    agents: info.agents,
    startup: startupSamples,
    heapIdleBefore,
    heapIdleAfter,
    idle,
    idleAfter,
    storms,
  };
  const file = join(OUT, `${label}.json`);
  writeFileSync(file, `${JSON.stringify(report, null, 2)}\n`);
  logger.info(`Report: ${file}`);
  const baseline = option("baseline");
  if (baseline) {
    const before = JSON.parse(readFileSync(baseline, "utf8"));
    for (const storm of storms) {
      const previous = (before.storms ?? []).find((item: DynamicRecord) => item.name === storm.name);
      if (isNumber(previous?.busyMs) && isNumber(storm.busyMs) && storm.busyMs > 0) {
        logger.info(`${storm.name}: JS busy ${(previous.busyMs / storm.busyMs).toFixed(1)}x lower`);
      }
    }
  }
  process.exit(0);
}

main().catch((error: unknown) => {
  logger.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
