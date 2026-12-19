import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdir, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { join } from "node:path";
import type { Duplex } from "node:stream";
import { setTimeout as sleep } from "node:timers/promises";
import {
  ACCOUNT_LIVE_PATH,
  ACCOUNT_LIVE_PING,
  ACCOUNT_LIVE_PONG,
  ACCOUNT_LIVE_REPLACED_CLOSE_CODE,
  ACCOUNT_LIVE_SIGN_IN_REQUESTS,
  decodeAccountLiveHostsRequest,
  decodeAccountLiveTicketRequest,
  encodeAccountLiveHostsReply,
  encodeAccountLiveTicketReply,
} from "@openbot/contracts/account-live";
import {
  ACCOUNT_LIVE_PING_INTERVAL_MS,
  ACCOUNT_LIVE_PONG_LIMIT_MS,
  ACCOUNT_LIVE_RECONNECT_SPREAD_MS,
  ACCOUNT_LIVE_RETRY_MIN_MS,
} from "@openbot/team-client/account-live";
import { Effect, ManagedRuntime } from "effect";
import { type WebSocket, WebSocketServer } from "ws";
import { createAccountLiveConnection } from "../src/main/account-live-connection";
import { HostLiveConnection, type HostLiveTarget } from "../src/main/host-live-connection";

const output = join(import.meta.dirname, "..", ".openbot-build", "live-connection-recovery");
const checks: { name: string; passed: boolean }[] = [];
const tunnels = new Set<Duplex>();
let proxyStatus = 403;
let originStatus = 101;
let connections = 0;
let upgrades = 0;
let proxyAuthorizations = 0;
let ticketStatus = 403;
let ignorePing = false;
let pings = 0;
let accountUpgrades = 0;
let accountSocket: WebSocket | undefined;
const server = createServer();
const sockets = new WebSocketServer({ noServer: true });
server.on("connect", (request, socket) => {
  connections += 1;
  if (request.headers.authorization) proxyAuthorizations += 1;
  socket.on("error", () => undefined);
  socket.on("end", () => socket.end());
  socket.on("close", () => tunnels.delete(socket));
  tunnels.add(socket);
  if (proxyStatus === 200) {
    socket.write("HTTP/1.1 200 Connection Established\r\n\r\n");
    server.emit("connection", socket);
    return;
  }
  if (proxyStatus !== 0) socket.end(`HTTP/1.1 ${proxyStatus} Refused\r\nContent-Length: 0\r\n\r\n`);
  else socket.resume();
});
server.on("upgrade", (request, socket, head) => {
  if (originStatus !== 101) {
    socket.end(`HTTP/1.1 ${originStatus} Refused\r\nContent-Length: 0\r\n\r\n`);
    return;
  }
  sockets.handleUpgrade(request, socket, head, (client) => {
    upgrades += 1;
    if (!request.url?.startsWith(ACCOUNT_LIVE_PATH)) {
      client.on("message", (text) => {
        if (text.toString() === ACCOUNT_LIVE_PING) client.send(ACCOUNT_LIVE_PONG);
      });
      return;
    }
    accountSocket = client;
    accountUpgrades += 1;
    client.send(JSON.stringify({ type: "state", version: 1, features: ["tickets", "hosts"] }));
    client.on("message", (text) => {
      const data = text.toString();
      if (data === ACCOUNT_LIVE_PING) {
        pings += 1;
        client.send(ignorePing ? ACCOUNT_LIVE_SIGN_IN_REQUESTS : ACCOUNT_LIVE_PONG);
        return;
      }
      const ticket = decodeAccountLiveTicketRequest(data);
      if (ticket) {
        client.send(
          encodeAccountLiveTicketReply({ type: "ticket-error", id: "unknown", status: 401, code: "sign_in_required" }),
        );
        client.send(
          encodeAccountLiveTicketReply({ type: "ticket-error", id: ticket.id, status: ticketStatus, code: "refused" }),
        );
      }
      const hosts = decodeAccountLiveHostsRequest(data);
      if (hosts)
        client.send(
          encodeAccountLiveHostsReply({ type: "hosts-error", id: hosts.id, status: 401, code: "unauthorized" }),
        );
    });
  });
});
server.listen(0, "127.0.0.1");
await once(server, "listening");
const address = server.address();
assert.ok(address && typeof address !== "string");
const apiUrl = () => `http://127.0.0.1:${address.port}`;
const proxy = `PROXY 127.0.0.1:${address.port}`;

async function check(name: string, ready: () => boolean | Promise<boolean>, limitMs = 2_500) {
  const until = Date.now() + limitMs;
  while (!(await ready()) && Date.now() < until) await sleep(20);
  const passed = await ready();
  checks.push({ name, passed });
  process.stdout.write(`${passed ? "ok" : "FAIL"} ${name}\n`);
}

let target: HostLiveTarget | null = { hostId: "local", credential: "local-host" };
let rules: Effect.Effect<string> = Effect.never;
let lookups = 0;
let refused = 0;
const resolveProxy = () => {
  lookups += 1;
  const next = rules;
  rules = Effect.succeed("DIRECT");
  return next;
};
const runtime = ManagedRuntime.make(
  HostLiveConnection.layer({
    apiUrl,
    target: () => target,
    resolveProxy,
    warn: () => {
      refused += 1;
    },
    timings: { handshakeTimeoutMs: 300, failureBaseMs: 100 },
  }),
);
const refresh = () => runtime.runPromise(HostLiveConnection.use((host) => host.refresh(true)));
const status = () => runtime.runPromise(HostLiveConnection.use((host) => host.status));
const account = createAccountLiveConnection({
  apiUrl,
  bearer: () => Effect.succeed("local-account"),
  resolveProxy,
  refused: () => {
    refused += 1;
  },
  changed: () => undefined,
  presence: () => undefined,
  presenceLost: () => undefined,
  signInRequests: () => undefined,
});
const signIn = () =>
  account.authChanged({
    status: "signed_in",
    user: { id: "local", email: "local@example.com", name: null, avatarUrl: null },
  });

try {
  for (const [name, code] of [
    ["a stalled proxy lookup", null],
    ["an unanswered CONNECT", 0],
    ["a proxy 403", 403],
    ["a proxy 404", 404],
  ] as const) {
    proxyStatus = code ?? 0;
    rules = code === null ? Effect.never : Effect.succeed(proxy);
    lookups = 0;
    const before = upgrades;
    const previous = connections;
    await refresh();
    await check(
      `The host recovers after ${name}.`,
      async () =>
        lookups === 2 &&
        upgrades === before + 1 &&
        connections === previous + Number(code !== null) &&
        tunnels.size === 0 &&
        (await status()) === "live",
    );
  }
  await check("A proxy refusal does not invalidate the host credential.", () => refused === 0);
  proxyStatus = 0;
  const pending = connections;
  rules = Effect.succeed(proxy);
  await refresh();
  await check("The proxy has a pending connection.", () => connections === pending + 1 && tunnels.size === 1);
  target = null;
  await refresh();
  await check("Sign-out cancels a pending proxy connection.", () => tunnels.size === 0);
  originStatus = 403;
  proxyStatus = 200;
  rules = Effect.succeed(proxy);
  target = { hostId: "local", credential: "refused" };
  await refresh();
  await check("The host stops after an origin 403 through a proxy.", async () => (await status()) === "refused");
  originStatus = 101;
  proxyStatus = 401;
  const before = refused;
  rules = Effect.succeed(proxy);
  signIn();
  await check("The account reconnects after a proxy 401.", () => account.live, 5_000);
  await check("A proxy 401 does not expire the account token.", () => refused === before);
  account.authChanged({ status: "signed_out" });
  proxyStatus = 200;
  originStatus = 401;
  rules = Effect.succeed(proxy);
  signIn();
  await check(
    "The client expires the account token after an origin 401 through a proxy.",
    () => refused === before + 1,
  );
  originStatus = 101;
  await check("The account recovers after an origin 401.", () => account.live, 5_000);
  await check("The proxy does not get the origin credentials.", () => proxyAuthorizations === 0);

  const retryLimit = ACCOUNT_LIVE_RETRY_MIN_MS + ACCOUNT_LIVE_RECONNECT_SPREAD_MS + 5_000;
  const ticket = () => Effect.runPromise(account.requestTicket("session", "key"));
  for (ticketStatus of [403, 429, 503]) {
    const previous = refused;
    const reply = await ticket();
    await check(
      `An unrelated 401 and a ticket ${ticketStatus} keep the socket open for other requests.`,
      () => reply === null && account.live && refused === previous,
    );
  }
  ticketStatus = 401;
  for (const [name, request] of [
    ["ticket", ticket],
    ["hosts", () => Effect.runPromise(account.requestHosts())],
  ] as const) {
    const previous = accountUpgrades;
    const expired = refused;
    const reply = await request();
    await check(
      `A ${name} 401 uses HTTP fallback and expires only the current bearer.`,
      () => reply === null && !account.live && refused === expired + 1,
    );
    await check(`The account recovers after a ${name} 401.`, () => account.live, retryLimit);
    await check("The client opens one new socket.", () => accountUpgrades === previous + 1);
  }
  ignorePing = true;
  const initialPings = pings;
  const notices = setInterval(() => accountSocket?.send(ACCOUNT_LIVE_SIGN_IN_REQUESTS), 1_000);
  try {
    await check(
      "Other messages do not delay the ping.",
      () => pings > initialPings,
      ACCOUNT_LIVE_PING_INTERVAL_MS + 3_000,
    );
    await check("A notice cannot take the place of a pong.", () => !account.live, ACCOUNT_LIVE_PONG_LIMIT_MS + 3_000);
  } finally {
    clearInterval(notices);
  }
  ignorePing = false;
  await check("The account recovers after a lost pong.", () => account.live, retryLimit);
  const recoveredPings = pings;
  await check(
    "The new socket starts the heartbeat.",
    () => pings > recoveredPings,
    ACCOUNT_LIVE_PING_INTERVAL_MS + 3_000,
  );
  accountSocket?.close(ACCOUNT_LIVE_REPLACED_CLOSE_CODE);
  await check("The client detects that a newer connection replaced this socket.", () => !account.live);
  const attempts = lookups;
  account.wake();
  await check("Window focus respects the replacement delay.", () => lookups === attempts);
} finally {
  account.stop();
  await runtime.dispose();
  for (const socket of tunnels) socket.destroy();
  for (const socket of sockets.clients) socket.terminate();
  sockets.close();
  server.close();
  await mkdir(output, { recursive: true });
  await writeFile(join(output, "report.json"), `${JSON.stringify({ checks }, null, 2)}\n`);
}
assert.ok(checks.every((item) => item.passed));
