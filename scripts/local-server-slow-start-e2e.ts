import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { ServerSummary } from "@openbot/contracts/ipc";
import { Effect, Exit } from "effect";
import {
  formatLocalServerReady,
  LOCAL_SERVER_STARTING_INTERVAL_MS,
  LOCAL_SERVER_STARTING_LINE,
} from "../src/main/local-server-child";
import { LOCAL_SERVERS_FILE } from "../src/main/local-servers/local-server-registry";
import { LocalServers } from "../src/main/local-servers/local-servers";

const OUT = resolve(import.meta.dirname, "../.openbot-build/local-server-slow-start-e2e");
const READY_VARIABLE = "OPENBOT_E2E_SLOW_START_READY";
const STARTING_VARIABLE = "OPENBOT_E2E_SLOW_START_LINE";
const OLD_READY_DEADLINE_MS = 90_000;
const SLOW_START_MS = 100_000;
const STOP_DEADLINE_MS = 30_000;
const SILENT_STOP_LATEST_MS = OLD_READY_DEADLINE_MS + 10_000;

const READY = {
  serverId: "6a1d2c4e-8f3b-4b7a-9c21-5e0f7d3a1b42",
  serverName: "E2E slow start",
  apiUrl: "http://127.0.0.1:45998",
  fingerprint: "e2e-fingerprint",
  publicKey: "e2e-public-key",
  ownerMemberId: "e2e-owner-member",
};

const CHILD_PRELUDE = `import { existsSync, createReadStream, writeFileSync } from "node:fs";
import { join } from "node:path";
const flag = "--user-data-dir=";
const userData = process.argv.find((value) => value.startsWith(flag)).slice(flag.length);
const control = process.platform === "win32" ? createReadStream(null, { fd: 3 }) : process.stdin;
control.on("data", () => undefined);
control.on("end", () => process.exit(0));
control.on("close", () => process.exit(0));
setInterval(() => undefined, 1_000_000);
const marker = join(userData, "started-once");
const ready = () => {
  writeFileSync(marker, "");
  process.stdout.write(process.env.${READY_VARIABLE} + "\\n");
};
`;

const SLOW_CHILD = `${CHILD_PRELUDE}
if (existsSync(marker)) ready();
else {
  const startedAt = Date.now();
  const report = () => process.stdout.write(process.env.${STARTING_VARIABLE} + "\\n");
  report();
  const timer = setInterval(() => {
    if (Date.now() - startedAt < ${SLOW_START_MS}) return report();
    clearInterval(timer);
    ready();
  }, ${LOCAL_SERVER_STARTING_INTERVAL_MS});
}
`;

const SILENT_CHILD = CHILD_PRELUDE;

interface Scenario {
  name: string;
  passed: boolean;
  detail?: unknown;
  error?: string;
}

const report: { passed: boolean; platform: NodeJS.Platform; scenarios: Scenario[]; unverified: string[] } = {
  passed: false,
  platform: process.platform,
  scenarios: [],
  unverified: [
    "The child is a small process that writes the same lines as the real child. The real database open, migrations and integrity check are not run.",
    "The renderer is not started: the check reads the connecting state call, not the notice on the screen.",
  ],
};

function summary(serverId: string): ServerSummary {
  return {
    notificationsMuted: false,
    notificationsMutedUntil: null,
    notificationLevel: "all",
    id: serverId,
    kind: "remote",
    apiUrl: READY.apiUrl,
    remoteDesktopAvailable: false,
    logoUrl: null,
    name: READY.serverName,
    role: "owner",
    state: "online",
    active: false,
    thisComputer: true,
  };
}

function servers(root: string, child: string, starting: Array<[string, boolean]>): LocalServers {
  return new LocalServers({
    registryPath: join(root, LOCAL_SERVERS_FILE),
    userDataRoot: join(root, "local-servers"),
    agentRoot: join(root, "OpenBot", "Servers"),
    runtimeRoot: join(root, "provider-runtimes"),
    cipher: {
      encrypt: (value) => Buffer.from(`sealed:${value}`).reverse(),
      decrypt: (value) => Buffer.from(value).reverse().toString().slice("sealed:".length),
    },
    remoteServers: {
      setThisComputerServers: () => undefined,
      setRegisteredThisComputerServers: () => undefined,
      setLocalServerStarting: (serverId, value) => {
        starting.push([serverId, value]);
      },
      attachLocalServer: (input) => Effect.succeed(summary(input.serverId)),
      detachLocalServer: () => Effect.void,
    },
    account: {
      accountId: () => null,
      accountPending: () => false,
      register: () => Effect.void,
      registerRetryAfterMs: () => null,
      credential: () => null,
      listMembers: () => Effect.succeed([]),
      remove: () => Effect.void,
      apiOrigin: "https://api.openbot.run",
      requestAuthorized: () => Effect.succeed(null),
      downloadAuthorized: () => Effect.succeed(new Uint8Array()),
    },
    command: { executable: process.execPath, args: [child] },
    trash: () => Promise.resolve(),
    log: { info: () => undefined, warn: () => undefined },
    platform: process.platform,
  });
}

async function until(label: string, check: () => boolean): Promise<void> {
  const deadline = Date.now() + STOP_DEADLINE_MS;
  while (!check()) {
    if (Date.now() > deadline) throw new Error(`Timed out: ${label}`);
    await new Promise((done) => setTimeout(done, 50));
  }
}

async function scenario(
  name: string,
  childSource: string,
  run: (local: LocalServers, starting: Array<[string, boolean]>) => Promise<unknown>,
): Promise<void> {
  const root = mkdtempSync(join(tmpdir(), "openbot-slow-start-"));
  const child = join(root, "fake-local-server-child.mjs");
  writeFileSync(child, childSource);
  const starting: Array<[string, boolean]> = [];
  const local = servers(root, child, starting);
  try {
    await Effect.runPromise(local.load());
    const detail = await run(local, starting);
    report.scenarios.push({ name, passed: true, detail });
  } catch (error) {
    report.scenarios.push({ name, passed: false, error: error instanceof Error ? error.message : String(error) });
  } finally {
    await Effect.runPromise(local.stop());
    rmSync(root, { recursive: true, force: true });
  }
  process.stdout.write(`- ${name}: ${report.scenarios.at(-1)?.passed ? "passed" : "failed"}\n`);
}

async function main(): Promise<void> {
  mkdirSync(OUT, { recursive: true });
  process.env[READY_VARIABLE] = formatLocalServerReady(READY).trim();
  process.env[STARTING_VARIABLE] = LOCAL_SERVER_STARTING_LINE;

  await Promise.all([
    scenario("a child that reports starting for longer than 90 s comes online", SLOW_CHILD, async (local, starting) => {
      const startedAt = Date.now();
      const created = await Effect.runPromise(local.create(READY.serverName));
      const startMs = Date.now() - startedAt;
      assert.equal(created.state, "online");
      assert.ok(startMs > OLD_READY_DEADLINE_MS, `the start took only ${startMs} ms`);
      assert.equal(local.pids().size, 1);
      await Effect.runPromise(local.restart(READY.serverId));
      assert.deepEqual(starting, [[READY.serverId, true]]);
      assert.equal(local.pids().size, 1);
      return { startMs, startingCalls: starting };
    }),
    scenario("a silent child is stopped after 90 s", SILENT_CHILD, async (local, starting) => {
      const startedAt = Date.now();
      const exit = await Effect.runPromiseExit(local.create(READY.serverName));
      const failedAfterMs = Date.now() - startedAt;
      assert.ok(Exit.isFailure(exit), "the silent child was reported as started");
      assert.ok(
        failedAfterMs >= OLD_READY_DEADLINE_MS && failedAfterMs < SILENT_STOP_LATEST_MS,
        `the start failed after ${failedAfterMs} ms`,
      );
      await until("the silent child exits", () => local.pids().size === 0);
      assert.deepEqual(local.list().servers, []);
      return { failedAfterMs, startingCalls: starting };
    }),
  ]);

  report.passed = report.scenarios.length === 2 && report.scenarios.every((entry) => entry.passed);
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${report.passed ? "passed" : "failed"}: ${join(OUT, "report.json")}\n`);
  if (!report.passed) process.exitCode = 1;
}

await main();
