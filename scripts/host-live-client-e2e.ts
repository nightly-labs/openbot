import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { ACCOUNT_LIVE_PING, ACCOUNT_LIVE_PONG, hostLivePath } from "@openbot/contracts/account-live";
import type { ServerWebSocket } from "bun";
import { Effect, ManagedRuntime } from "effect";
import { HostLiveConnection, type HostLiveStatus, type HostLiveTarget } from "../src/main/host-live-connection";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", "host-live-client");
const HOST_ID = "host-live-client-e2e";
const FIRST_CREDENTIAL = "host-live-client-first-credential-0123456789";
const SECOND_CREDENTIAL = "host-live-client-second-credential-0123456789";
const OFFLINE_DELAY_MS = 3_000;
const QUIET_WINDOW_MS = 5_000;
const WAIT_LIMIT_MS = 10_000;
const POLL_MS = 20;
const PING_INTERVAL_MS = 300;
const PONG_TIMEOUT_MS = 400;
const STABLE_MS = 100;
const HELD_MS = 250;
const FAILURE_BASE_MS = 200;
const FAILURE_ATTEMPTS = 5;
const TIMER_SLACK_MS = 150;

type Mode = "accept" | 401 | 403 | 404 | 503;

interface Attempt {
  readonly at: number;
  readonly path: string;
  readonly authorization: string | null;
  readonly status: number;
}

interface Closed {
  readonly at: number;
  readonly code: number;
}

const steps: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  steps.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
  process.stdout.write(`${passed ? "ok" : "FAIL"} ${name}${passed ? "" : ` ${JSON.stringify(detail ?? null)}`}\n`);
}

let mode: Mode = "accept";
let answerPings = true;
let pings = 0;
const attempts: Attempt[] = [];
const closes: Closed[] = [];
let socket: ServerWebSocket<undefined> | null = null;

const server = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  fetch(request, bunServer) {
    const url = new URL(request.url);
    const authorization = request.headers.get("authorization");
    if (mode !== "accept") {
      attempts.push({ at: Date.now(), path: url.pathname, authorization, status: mode });
      return new Response("refused", { status: mode });
    }
    attempts.push({ at: Date.now(), path: url.pathname, authorization, status: 101 });
    if (bunServer.upgrade(request)) return undefined;
    return new Response("upgrade required", { status: 426 });
  },
  websocket: {
    open(opened) {
      socket = opened;
    },
    message(target, message) {
      if (message !== ACCOUNT_LIVE_PING) return;
      pings += 1;
      if (answerPings) target.send(ACCOUNT_LIVE_PONG);
    },
    close(closed, code) {
      if (socket === closed) socket = null;
      closes.push({ at: Date.now(), code });
    },
  },
});

let target: HostLiveTarget | null = null;
const warnings: string[] = [];
const runtime = ManagedRuntime.make(
  HostLiveConnection.layer({
    apiUrl: () => `http://127.0.0.1:${server.port}/`,
    target: () => target,
    resolveProxy: () => Effect.succeed("DIRECT"),
    warn: (message) => warnings.push(message),
    timings: {
      pingIntervalMs: PING_INTERVAL_MS,
      pongTimeoutMs: PONG_TIMEOUT_MS,
      stableMs: STABLE_MS,
      failureBaseMs: FAILURE_BASE_MS,
    },
  }),
);

const refresh = (restart: boolean) => runtime.runPromise(HostLiveConnection.use((live) => live.refresh(restart)));
const status = () => runtime.runPromise(HostLiveConnection.use((live) => live.status));

async function waitFor(name: string, condition: () => boolean | Promise<boolean>): Promise<boolean> {
  const deadline = Date.now() + WAIT_LIMIT_MS;
  while (Date.now() < deadline) {
    if (await condition()) return true;
    await Bun.sleep(POLL_MS);
  }
  check(`wait: ${name}`, false, { attempts: attempts.length, closes: closes.length });
  return false;
}

const waitStatus = (expected: HostLiveStatus) =>
  waitFor(`status ${expected}`, async () => (await status()) === expected);

async function waitLive(): Promise<number> {
  const before = attempts.length;
  await waitFor("live socket", async () => socket !== null && (await status()) === "live");
  return before;
}

async function quiet(): Promise<number> {
  const before = attempts.length;
  await Bun.sleep(QUIET_WINDOW_MS);
  return attempts.length - before;
}

async function closeFromServer(code: number): Promise<{ closedAt: number; nextAttempt: Attempt | undefined }> {
  await Bun.sleep(HELD_MS);
  const before = attempts.length;
  const current = socket;
  const closedAt = Date.now();
  current?.close(code, "server close");
  await waitFor("next attempt", () => attempts.length > before);
  return { closedAt, nextAttempt: attempts[before] };
}

try {
  target = { hostId: HOST_ID, credential: FIRST_CREDENTIAL };
  await refresh(false);
  await waitLive();
  const first = attempts[0];
  check("connects to the host live path", first?.path === hostLivePath(HOST_ID), first?.path);
  check(
    "sends the machine credential as the bearer",
    first?.authorization === `Bearer ${FIRST_CREDENTIAL}`,
    first?.authorization === null ? "missing" : "other value",
  );

  await refresh(false);
  await Bun.sleep(HELD_MS);
  check("a refresh with the same target keeps the socket", attempts.length === 1, attempts.length);

  const delays: number[] = [];
  for (let round = 0; round < 3; round += 1) {
    const { closedAt, nextAttempt } = await closeFromServer(1001);
    if (nextAttempt) delays.push(nextAttempt.at - closedAt);
    await waitLive();
  }
  check(
    "reconnects in less than the 3 s offline delay after a server close",
    delays.length === 3 && delays.every((delay) => delay < OFFLINE_DELAY_MS),
    delays,
  );
  check(
    "waits at least 0.5 s before a reconnect",
    delays.every((delay) => delay >= 450),
    delays,
  );

  const pingsBefore = pings;
  const steady = attempts.length;
  await Bun.sleep(PING_INTERVAL_MS * 4);
  check("sends pings and keeps the socket while pongs come back", pings > pingsBefore && attempts.length === steady, {
    pings: pings - pingsBefore,
    reconnects: attempts.length - steady,
  });

  answerPings = false;
  const closesBefore = closes.length;
  const beforeTimeout = attempts.length;
  await waitFor("client closes after a missing pong", () => closes.length > closesBefore);
  const timeoutClose = closes[closesBefore];
  await waitFor("reconnect after a pong timeout", () => attempts.length > beforeTimeout);
  const timeoutReconnect = attempts[beforeTimeout];
  check(
    "terminates and reconnects when no pong arrives",
    timeoutClose !== undefined &&
      timeoutReconnect !== undefined &&
      timeoutReconnect.at - timeoutClose.at < OFFLINE_DELAY_MS,
    { closeCode: timeoutClose?.code, reconnectAfterMs: (timeoutReconnect?.at ?? 0) - (timeoutClose?.at ?? 0) },
  );
  answerPings = true;
  await waitLive();

  mode = 503;
  const { nextAttempt: firstFailure } = await closeFromServer(1001);
  const firstFailureIndex = firstFailure ? attempts.indexOf(firstFailure) : -1;
  await waitFor("failed opens", () => attempts.length >= firstFailureIndex + FAILURE_ATTEMPTS);
  const failureGaps = attempts
    .slice(firstFailureIndex, firstFailureIndex + FAILURE_ATTEMPTS)
    .slice(1)
    .map((attempt, index) => attempt.at - (attempts[firstFailureIndex + index]?.at ?? attempt.at));
  check(
    "backs off exponentially with jitter after failed opens",
    failureGaps.length === FAILURE_ATTEMPTS - 1 &&
      failureGaps.every((gap, index) => {
        const ceiling = FAILURE_BASE_MS * 2 ** index;
        return gap >= ceiling / 2 - TIMER_SLACK_MS && gap <= ceiling + TIMER_SLACK_MS;
      }),
    failureGaps,
  );
  mode = "accept";
  await waitLive();

  mode = 404;
  await closeFromServer(1001);
  await waitStatus("disabled");
  const afterDisabled = await quiet();
  check("does not reconnect fast after 404", afterDisabled === 0, afterDisabled);

  mode = "accept";
  const beforeSignIn = attempts.length;
  await refresh(true);
  await waitLive();
  check("tries again at once after a sign-in change", attempts.length > beforeSignIn, attempts.length - beforeSignIn);

  mode = 401;
  await closeFromServer(1001);
  await waitStatus("refused");
  const afterRefused = await quiet();
  await refresh(false);
  await Bun.sleep(HELD_MS);
  check("stops after 401 while the credential stays the same", afterRefused === 0 && (await status()) === "refused", {
    attempts: afterRefused,
  });

  mode = "accept";
  const beforeNewCredential = attempts.length;
  target = { hostId: HOST_ID, credential: SECOND_CREDENTIAL };
  await refresh(false);
  await waitLive();
  check(
    "connects again with a new credential",
    attempts[beforeNewCredential]?.authorization === `Bearer ${SECOND_CREDENTIAL}`,
  );

  mode = 403;
  await closeFromServer(1001);
  await waitStatus("refused");
  check("stops after 403", (await quiet()) === 0);

  mode = "accept";
  await refresh(true);
  await waitLive();
  const closesBeforeSignOut = closes.length;
  target = null;
  await refresh(false);
  await waitFor("socket closes at sign-out", () => closes.length > closesBeforeSignOut);
  check("closes the socket with a close frame at sign-out", closes[closesBeforeSignOut]?.code === 1000, closes.at(-1));
  check("stays idle after sign-out", (await status()) === "idle" && (await quiet()) === 0);

  target = { hostId: HOST_ID, credential: SECOND_CREDENTIAL };
  await refresh(false);
  await waitLive();
  const closesBeforeShutdown = closes.length;
  const beforeShutdown = attempts.length;
  await runtime.dispose();
  await waitFor("socket closes at shutdown", () => closes.length > closesBeforeShutdown);
  await Bun.sleep(OFFLINE_DELAY_MS);
  check("closes the socket at shutdown and does not reconnect", attempts.length === beforeShutdown, {
    attempts: attempts.length - beforeShutdown,
  });

  const leaked = warnings.some(
    (message) => message.includes(FIRST_CREDENTIAL) || message.includes(SECOND_CREDENTIAL) || message.includes(HOST_ID),
  );
  check("warnings do not contain the credential or the host ID", !leaked && warnings.length > 0, warnings);
} catch (error) {
  check("the run finishes", false, error instanceof Error ? error.message : String(error));
} finally {
  await runtime.dispose().catch(() => undefined);
  server.stop(true);
}

const passed = steps.length > 0 && steps.every((step) => step.passed);
await mkdir(OUT, { recursive: true });
await writeFile(
  join(OUT, "report.json"),
  `${JSON.stringify(
    {
      passed,
      attempts: attempts.map((attempt) => ({ at: attempt.at, path: attempt.path, status: attempt.status })),
      steps,
    },
    null,
    2,
  )}\n`,
);
process.stdout.write(
  `${passed ? "PASS" : "FAIL"} host live client (${steps.length} checks), report ${join(OUT, "report.json")}\n`,
);
process.exit(passed ? 0 : 1);
