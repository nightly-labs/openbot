import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import type { ServerWebSocket } from "bun";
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
