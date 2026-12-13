import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import type { ServerWebSocket } from "bun";
import { MobileAnalytics } from "../apps/mobile/src/features/analytics/analytics-core";
import { MobileConnectionAnalytics } from "../apps/mobile/src/features/analytics/connection";
import type { SafeProperties } from "../apps/mobile/src/features/analytics/events";
import {
  createRemoteTeamPeer,
  type RemoteSignalHomes,
  type RemoteTeamPeerActions,
} from "../packages/team-client/src/remote-peer";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", "remote-peer-signal-home-e2e");
const SIGNAL_CONNECT_DELAY_MS = 300;
const STEP_LIMIT_MS = 10_000;
const HOST_ID = "host-e2e";

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

function settled<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolve: (value: T) => void = () => {};
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

async function within<T>(promise: Promise<T>): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<null>((done) => {
    timer = setTimeout(() => done(null), STEP_LIMIT_MS);
  });
  const reached = await Promise.race([promise, limit]);
  clearTimeout(timer);
  return reached;
}

interface SocketData {
  readonly id: number;
  readonly home: string;
}

interface SignalEvent {
  readonly kind: "open" | "hello" | "close";
  readonly socket: number;
  readonly home: string;
  readonly at: number;
}

const events: SignalEvent[] = [];
const eventWaiters = new Set<{ test: (event: SignalEvent) => boolean; resolve: (event: SignalEvent) => void }>();
let nextSocket = 0;

function record(event: SignalEvent) {
  events.push(event);
  for (const waiter of eventWaiters)
    if (waiter.test(event)) {
      eventWaiters.delete(waiter);
      waiter.resolve(event);
    }
}

function nextEvent(test: (event: SignalEvent) => boolean, after: number): Promise<SignalEvent> {
  const seen = events.slice(after).find(test);
  if (seen) return Promise.resolve(seen);
  const waiter = settled<SignalEvent>();
  eventWaiters.add({ test, resolve: waiter.resolve });
  return waiter.promise;
}

const server = Bun.serve<SocketData>({
  port: 0,
  hostname: "127.0.0.1",
  async fetch(request, bunServer) {
    await Bun.sleep(SIGNAL_CONNECT_DELAY_MS);
    const home = new URL(request.url).pathname.slice(1);
    nextSocket += 1;
    if (bunServer.upgrade(request, { data: { id: nextSocket, home } })) return undefined;
    return new Response("upgrade required", { status: 426 });
  },
  websocket: {
    open(socket: ServerWebSocket<SocketData>) {
      record({ kind: "open", socket: socket.data.id, home: socket.data.home, at: performance.now() });
    },
    message(socket: ServerWebSocket<SocketData>, message) {
      const hello = JSON.parse(String(message));
      if (hello.type !== "hello") return;
      record({ kind: "hello", socket: socket.data.id, home: socket.data.home, at: performance.now() });
      if (socket.data.home === "moved" || socket.data.home === "changed") return;
      if (socket.data.home === "closed") {
        socket.close(1011);
        return;
      }
      if (socket.data.home.startsWith("refused/")) {
        const code = socket.data.home.slice("refused/".length);
        if (code === "permission_denied")
          socket.send(JSON.stringify({ type: "host-waiting", version: 1, resumeToken: "private-token" }));
        socket.send(JSON.stringify({ type: "error", version: 1, code, message: "private rejection text" }));
        return;
      }
      socket.send(
        JSON.stringify({
          type: "ready",
          version: 1,
          connectionId: `connection-${socket.data.id}`,
          resumeToken: `resume-${socket.data.id}`,
          iceServers: [{ urls: "stun:127.0.0.1:9" }],
        }),
      );
    },
    close(socket: ServerWebSocket<SocketData>) {
      record({ kind: "close", socket: socket.data.id, home: socket.data.home, at: performance.now() });
    },
  },
});

const homeUrl = (home: string) => `ws://127.0.0.1:${server.port}/${home}`;

interface CaseResult {
  readonly name: string;
  readonly savedHome: string | null;
  readonly ticketHome: string;
  readonly opensBeforeTicket: number;
  readonly helloSocketOpenedBeforeTicket: boolean;
  readonly ticketToHelloMs: number | null;
  readonly sockets: number;
  readonly closedSockets: number;
  readonly saved: { hostId: string; signalUrl: string }[];
}

async function connectCase(name: string, savedHome: string | null, ticketHome: string): Promise<CaseResult> {
  const start = events.length;
  const saved: { hostId: string; signalUrl: string }[] = [];
  const savedOnce = settled<void>();
  const signalHomes: RemoteSignalHomes = {
    get: (hostId) => (hostId === HOST_ID && savedHome ? homeUrl(savedHome) : undefined),
    set: (hostId, signalUrl) => {
      saved.push({ hostId, signalUrl });
      savedOnce.resolve();
    },
  };
  let ticketAt = 0;
  let opensBeforeTicket = 0;
  const actions: { current: RemoteTeamPeerActions } = {
    current: {
      async getBootstrap() {
        if (savedHome) await within(nextEvent((event) => event.kind === "open", start));
        opensBeforeTicket = events.slice(start).filter((event) => event.kind === "open").length;
        ticketAt = performance.now();
        return { sessionId: `session-${name}`, signalUrl: homeUrl(ticketHome), ticket: `ticket-${name}` };
      },
      async endSession() {},
      async onConnectionUpdate() {},
      async onTeamEvent() {},
    },
  };
  const peer = createRemoteTeamPeer(actions, { clientKind: "phone", signalHomes });
  const connecting = peer
    .execute({ id: `connect-${name}`, type: "connect", hostId: HOST_ID, hostPublicKey: "host-key" })
    .catch(() => null);
  const hello = await within(nextEvent((event) => event.kind === "hello", start));
  await within(savedOnce.promise);
  await peer.dispose();
  await within(connecting);
  const mine = events.slice(start);
  const helloOpen = hello ? mine.find((event) => event.kind === "open" && event.socket === hello.socket) : undefined;
  return {
    name,
    savedHome,
    ticketHome,
    opensBeforeTicket,
    helloSocketOpenedBeforeTicket: helloOpen !== undefined && helloOpen.at <= ticketAt,
    ticketToHelloMs: hello ? Math.round(hello.at - ticketAt) : null,
    sockets: new Set(mine.filter((event) => event.kind === "open").map((event) => event.socket)).size,
    closedSockets: mine.filter((event) => event.kind === "close" && event.home !== ticketHome).length,
    saved,
  };
}

async function mobileFailures() {
  const sent: SafeProperties[] = [];
  const analytics = new MobileAnalytics(() => ({
    track(name, properties) {
      if (name === "mobile_connection_action") sent.push(properties);
      return undefined;
    },
    identify: () => undefined,
    clear: () => undefined,
  }));
  analytics.setEnabled(true);
  analytics.setUser({ id: "phone-test", email: "phone@example.test" });
  const started = performance.now();
  const trace = new MobileConnectionAnalytics(
    analytics,
    () => "off",
    () => started,
  );
  let first = true;
  for (const [home, phase, cause] of [
    ["ticket/401", "before_signal", "authentication"],
    ["ticket/429", "before_signal", "rate_limit"],
    ["directory", "before_signal", "network"],
    ["moved", "signal", "network"],
    ["changed", "signal", "network"],
    ["refused/host_unavailable", "host_unavailable", "unknown"],
    ["refused/authentication_required", "signal", "authentication"],
    ["refused/permission_denied", "signal", "permission"],
    ["refused/host_busy", "signal", "conflict"],
    ["refused/protocol_error", "signal", "invalid_request"],
    ["refused/rate_limited", "signal", "rate_limit"],
    ["refused/session_revoked", "signal", "authentication"],
    ["refused/private_code", "signal", "unknown"],
    ["closed", "signal", "network"],
  ] as const) {
    const limited = settled<void>();
    const actions: RemoteTeamPeerActions = {
      async getBootstrap() {
        if (home.startsWith("ticket/"))
          throw Object.assign(new Error("private ticket error"), { status: Number(home.slice("ticket/".length)) });
        if (home === "directory")
          throw Object.assign(new Error("private directory error"), { reference: "network/directory" });
        trace.phase("ticket");
        return { sessionId: "private-session", signalUrl: homeUrl(home), ticket: "private-ticket" };
      },
      async endSession() {},
      async onConnectionUpdate(update) {
        if (update.reference === "signal/rate_limited") limited.resolve();
      },
      async onTeamEvent() {},
      async onDiagnostic({ step, detail }) {
        trace.diagnostic(step, detail);
      },
    };
    const peer = createRemoteTeamPeer({ current: actions }, { clientKind: "phone" });
    const finish = trace.attempt();
    try {
      const start = events.length;
      const attempt = peer.execute({ id: "connect", type: "connect", hostId: HOST_ID, hostPublicKey: "host-key" });
      if (home === "moved" || home === "changed") {
        const hello = await within(nextEvent((event) => event.kind === "hello" && event.home === home, start));
        if (!hello) throw new Error("The phone did not open Signal before the network changed.");
        if (home === "moved") peer.networkMoved();
        else peer.networkChanged();
      }
      if (home === "refused/rate_limited") {
        if ((await within(limited.promise)) === null) throw new Error("Signal did not report the rate limit.");
        await peer.execute({ id: "disconnect", type: "disconnect" });
      }
      const result = await within(attempt);
      if (!result || result.ok) throw new Error(`Expected a failed phone connection for ${home}.`);
      finish("failed", "connection", result.reference);
      await analytics.settled();
      const event = sent.shift();
      check(
        `phone connection for ${home} reports the failure without the server text or reference`,
        event?.failure_phase === phase &&
          event.cause_code === cause &&
          (event.launch_ms !== undefined) === first &&
          (event.signal_socket_ms !== undefined) === (phase === "signal" || phase === "host_unavailable") &&
          event.signal_ms === undefined &&
          !/private|signal\/|http\/|network\/|host-e2e|phone@example/u.test(JSON.stringify(event)),
        { phase: event?.failure_phase, cause: event?.cause_code },
      );
      first = false;
    } finally {
      await peer.dispose();
    }
  }
}

async function run() {
  const known = await connectCase("known-home", "home-a", "home-a");
  check("a saved home opens the Signal socket before the ticket arrives", known.opensBeforeTicket === 1, known);
  check("the hello goes on the socket that opened before the ticket", known.helloSocketOpenedBeforeTicket, known);
  check("a saved home that is still right opens only one socket", known.sockets === 1, known);
  check(
    "the hello does not wait for a Signal connect after the ticket",
    known.ticketToHelloMs !== null && known.ticketToHelloMs < SIGNAL_CONNECT_DELAY_MS,
    known,
  );

  const unknown = await connectCase("no-home", null, "home-a");
  check("without a saved home no socket opens before the ticket", unknown.opensBeforeTicket === 0, unknown);
  check(
    "without a saved home the hello waits for the Signal connect",
    unknown.ticketToHelloMs !== null && unknown.ticketToHelloMs >= SIGNAL_CONNECT_DELAY_MS,
    unknown,
  );
  check(
    "a ready answer saves the home of the ticket",
    unknown.saved.some((entry) => entry.hostId === HOST_ID && entry.signalUrl === homeUrl("home-a")),
    unknown,
  );

  const stale = await connectCase("stale-home", "home-b", "home-a");
  check("a stale saved home still opens early", stale.opensBeforeTicket === 1, stale);
  check("the socket to a stale home closes", stale.closedSockets === 1, stale);
  check("the hello goes to the home of the ticket", !stale.helloSocketOpenedBeforeTicket && stale.sockets === 2, stale);
  check(
    "a ready answer replaces the stale home",
    stale.saved.some((entry) => entry.signalUrl === homeUrl("home-a")),
    stale,
  );

  await mobileFailures();
  server.stop(true);
  const passed = checks.every((entry) => entry.passed);
  await mkdir(OUT, { recursive: true });
  const report = join(OUT, "report.json");
  await writeFile(
    report,
    `${JSON.stringify(
      {
        status: passed ? "passed" : "failed",
        signalConnectDelayMs: SIGNAL_CONNECT_DELAY_MS,
        ticketToHelloMs: {
          knownHome: known.ticketToHelloMs,
          noHome: unknown.ticketToHelloMs,
          staleHome: stale.ticketToHelloMs,
        },
        checks,
      },
      null,
      2,
    )}\n`,
  );
  for (const entry of checks) process.stdout.write(`${entry.passed ? "PASS" : "FAIL"} ${entry.name}\n`);
  process.stdout.write(`${report}\n`);
  process.exit(passed ? 0 : 1);
}

await run();
