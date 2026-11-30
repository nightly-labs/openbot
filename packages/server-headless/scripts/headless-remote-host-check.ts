// headless-remote-host-check — proves the publish wiring without touching the account.
//
// It runs the REAL `HeadlessRemoteHost` (which builds the REAL `TeamWebRtcHostGateway`
// over the Bun bridge and the REAL `TeamStore` from a scratch userData) against a fake
// account and a fake Signal server. What it checks:
//   1. register is called once with the store's hostId + owner membership + public key
//   2. a ticket is requested for that host and its signalUrl is used
//   3. the Signal socket says hello as `host` with the ticket, multiplexed
//   4. `ready` moves the status to online; `stop()` returns it to idle
//   5. the bridge reconnects when the socket drops (no manual restart)
//
// Run: bun packages/server-headless/scripts/headless-remote-host-check.ts

import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Effect } from "effect";
import { TeamStore } from "../../../src/main/team-store";
import { HeadlessRemoteHost } from "../src/headless-remote-host";

function log(message: string): void {
  console.log(message);
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

function waitFor<T>(promise: Promise<T>, milliseconds: number, label: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`${label} timed out after ${milliseconds} ms`)), milliseconds),
    ),
  ]);
}

const SIGNAL_TICKET = "host-ticket-from-fake-account";
const hostIdByAccount = deferred<string>();
const hellos: Array<Record<string, unknown>> = [];
let registerCalls = 0;
let ticketRequests: Array<{ hostId: string; home: unknown }> = [];
let socketClose: (() => void) | null = null;

// --- fake Signal server: accepts the host hello and answers `ready` ---------------------
const server = Bun.serve({
  port: 0,
  fetch(request, bunServer) {
    if (bunServer.upgrade(request)) return undefined;
    return new Response("signal", { status: 200 });
  },
  websocket: {
    open() {
      // The role is decided by the hello message, like the real gateway.
    },
    message(socket, raw) {
      const message = JSON.parse(String(raw)) as Record<string, unknown>;
      if (message.type !== "hello") return;
      hellos.push(message);
      socket.send(
        JSON.stringify({ type: "ready", version: 1, connectionId: null, resumeToken: "resume", iceServers: [] }),
      );
      socketClose = () => socket.close(1006, "test drop");
    },
  },
});

// --- scratch team identity (real store, real host keys) -------------------------------
const userData = mkdtempSync(join(tmpdir(), "openbot-remote-host-"));
const store = new TeamStore(join(userData, "openbot-team-server-v2.json"), null);
await Effect.runPromise(store.initialize() as never);
await Effect.runPromise(store.configure("Headless Test Host", "owner", "password-1234") as never);
const identity = store.getIdentity();
if (!identity) throw new Error("the scratch team store has no identity");
if (!store.getOwnerMemberId()) throw new Error("the scratch team store has no owner membership");

// --- fake account ----------------------------------------------------------------------
const account = {
  getState: () => ({ status: "signed_in", user: { email: "owner@example.test" } }),
  registerRemoteHost: (input: {
    hostId: string;
    name: string;
    ownerMembershipId: string;
    devicePublicKey?: string | null;
    automatic?: boolean;
  }) => {
    registerCalls += 1;
    if (input.hostId !== identity.serverId) throw new Error("register used the wrong hostId");
    if (input.ownerMembershipId !== store.getOwnerMemberId()) throw new Error("register used the wrong owner");
    if (input.devicePublicKey !== identity.publicKey) throw new Error("register used the wrong public key");
    hostIdByAccount.resolve(input.hostId);
    return Effect.void;
  },
  issueRemoteHostTicket: (hostId: string, home?: { failedSignalUrl?: string }) => {
    ticketRequests.push({ hostId, home: home ?? null });
    return Effect.succeed({ signalUrl: `ws://127.0.0.1:${server.port}/signal`, ticket: SIGNAL_TICKET });
  },
  verifyRemoteSessionTicket: () => Effect.die(new Error("no client connects in this check")),
};

const remote = new HeadlessRemoteHost({
  userData,
  appVersion: "0.0.0-check",
  store: store as never,
  account: account as never,
  localApiPort: () => 4567,
});

log(`host=${identity.serverId} owner=${store.getOwnerMemberId()?.slice(0, 8)}`);

const startedAt = Date.now();
await remote.start();
await waitFor(hostIdByAccount.promise, 5_000, "registration");
const readyMs = Date.now() - startedAt;

const status = remote.status();
if (status.phase !== "online" || !status.signalReady) throw new Error(`the host is not online: ${status.phase}`);
if (registerCalls !== 1) throw new Error(`register ran ${registerCalls} times`);
if (ticketRequests.length !== 1) throw new Error(`the ticket was requested ${ticketRequests.length} times`);
if (ticketRequests[0]?.hostId !== identity.serverId) throw new Error("the ticket used the wrong hostId");
const hello = hellos[0];
if (!hello || hello.type !== "hello" || hello.peer !== "host") throw new Error("the host did not say hello as host");
if (hello.token !== SIGNAL_TICKET) throw new Error("the host sent the wrong ticket");
if (hello.multiplex !== true) throw new Error("the host did not ask for multiplexing");
log(`publish=online register=${registerCalls} ticket=1 hello=host ready=${readyMs} ms`);

// --- reconnect: drop the socket and wait for another hello -----------------------------
if (!socketClose) throw new Error("the Signal socket was not tracked");
const before = hellos.length;
socketClose();
const reconnectStart = Date.now();
while (hellos.length === before) {
  if (Date.now() - reconnectStart > 10_000) throw new Error("the bridge did not reconnect");
  await new Promise((resolve) => setTimeout(resolve, 50));
}
log(`reconnect=ok after ${Date.now() - reconnectStart} ms hellos=${hellos.length}`);

await remote.stop();
const stopped = remote.status();
if (stopped.phase !== "idle" || stopped.signalReady) throw new Error(`stop left ${stopped.phase}`);
log("REMOTE HOST PASS");

server.stop(true);
rmSync(userData, { recursive: true, force: true });
process.exit(0);
