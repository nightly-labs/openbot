import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { ServerSummary } from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { Effect } from "effect";
import { formatLocalServerIdentity, formatLocalServerReady } from "../src/main/local-server-child";
import { LOCAL_SERVERS_FILE } from "../src/main/local-servers/local-server-registry";
import { LocalServers } from "../src/main/local-servers/local-servers";
import { RemoteWorkflowError } from "../src/main/remote-service-effects";
import { completeLines } from "./complete-lines";

const OUT = resolve(import.meta.dirname, "../.openbot-build/local-server-publish-retry-e2e");
const CHILD = join(OUT, "fake-local-server-child.mjs");
const READY_VARIABLE = "OPENBOT_E2E_PUBLISH_READY";
const IDENTITY_VARIABLE = "OPENBOT_E2E_PUBLISH_IDENTITY";
const LOGO_VERSION = "5b0f7a52-6f0e-4d1c-9f7e-2a7f8c3d4e10";
const LOGO_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
const MACHINE_TOKEN = "machine-token-of-the-e2e-server";
const ACCOUNT = "account-1";
const STATE_DEADLINE_MS = 30_000;
const NO_RETRY_WINDOW_MS = 4_000;
const RETRY_AFTER_MS = 2_500;

const READY = {
  serverId: "0f3b7c1e-5a52-4d8e-9a43-2f4f1d6c9b10",
  serverName: "E2E publish retry",
  apiUrl: "http://127.0.0.1:45999",
  fingerprint: "e2e-fingerprint",
  publicKey: "e2e-public-key",
  ownerMemberId: "e2e-owner-member",
};

const CHILD_SOURCE = `import { appendFileSync, createReadStream } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
const flag = "--user-data-dir=";
const userData = process.argv.find((value) => value.startsWith(flag)).slice(flag.length);
const control = process.platform === "win32" ? createReadStream(null, { fd: 3 }) : process.stdin;
createInterface({ input: control }).on("line", (line) => {
  appendFileSync(join(userData, "commands.ndjson"), line + "\\n");
  if (line.includes('"type":"publish"')) process.stdout.write(process.env.${IDENTITY_VARIABLE} + "\\n");
});
control.on("end", () => process.exit(0));
control.on("close", () => process.exit(0));
process.stdout.write(process.env.${READY_VARIABLE} + "\\n");
`;

type Outcome = { retryAfterMs: number | null } | "registered";

interface Account {
  id: string | null;
  pending: boolean;
  outcomes: Outcome[];
  calls: number[];
  identityOutcomes: Outcome[];
  identityCalls: string[];
}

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
    "The account service answers: the account adapter gives each outcome. The classifier in application-services.ts (isFinalClientError and authApiRateLimit) is not run.",
    "The child here is a small process that records its control pipe. A real child server and its Signal connection are not started.",
  ],
};

class RegisterRefused extends Error {
  constructor(readonly retryAfterMs: number | null) {
    super("The account service refused the registration.");
  }
}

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

function identityWrite(account: Account, call: string) {
  return Effect.suspend(() => {
    account.identityCalls.push(call);
    const outcome = account.identityOutcomes.shift() ?? "registered";
    return outcome === "registered"
      ? Effect.void
      : Effect.fail(new RemoteWorkflowError({ cause: new RegisterRefused(outcome.retryAfterMs) }));
  });
}

function servers(root: string, account: Account): LocalServers {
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
      attachLocalServer: (input) => Effect.succeed(summary(input.serverId)),
      detachLocalServer: () => Effect.void,
    },
    account: {
      accountId: () => account.id,
      accountPending: () => account.pending,
      register: () =>
        Effect.suspend(() => {
          account.calls.push(Date.now());
          const outcome = account.outcomes.shift() ?? "registered";
          return outcome === "registered"
            ? Effect.void
            : Effect.fail(new RemoteWorkflowError({ cause: new RegisterRefused(outcome.retryAfterMs) }));
        }),
      registerRetryAfterMs: (cause) => (cause instanceof RegisterRefused ? cause.retryAfterMs : null),
      credential: () => MACHINE_TOKEN,
      listMembers: () => Effect.succeed([]),
      remove: () => Effect.void,
      updateLogo: (hostId, logo) =>
        identityWrite(account, `logo ${hostId} ${logo?.version ?? "none"} ${logo?.image.bytes.byteLength ?? 0}`),
      updateAppearance: (hostId, appearance) =>
        identityWrite(account, `appearance ${hostId} ${JSON.stringify(appearance)}`),
      apiOrigin: "https://api.openbot.run",
      requestAuthorized: () => Effect.succeed(null),
      downloadAuthorized: () => Effect.succeed(new Uint8Array()),
    },
    command: { executable: process.execPath, args: [CHILD] },
    trash: () => Promise.resolve(),
    log: { info: () => undefined, warn: () => undefined },
    platform: process.platform,
  });
}

function commands(root: string): string[] {
  const registry = join(root, LOCAL_SERVERS_FILE);
  const folder = existsSync(registry) ? readFileSync(registry, "utf8").match(/"id":"([0-9a-f-]{36})"/u)?.[1] : null;
  const log = folder ? join(root, "local-servers", folder, "commands.ndjson") : null;
  if (!log || !existsSync(log)) return [];
  return completeLines(readFileSync(log, "utf8"))
    .filter(Boolean)
    .flatMap((line) => {
      const command = JSON.parse(line.slice(line.indexOf("{")));
      return isDynamicRecord(command) && typeof command.type === "string" ? [command.type] : [];
    });
}

async function until(label: string, check: () => boolean): Promise<void> {
  const deadline = Date.now() + STATE_DEADLINE_MS;
  while (!check()) {
    if (Date.now() > deadline) throw new Error(`Timed out: ${label}`);
    await new Promise((done) => setTimeout(done, 50));
  }
}

async function scenario(
  name: string,
  outcomes: Outcome[],
  run: (context: Context) => Promise<unknown>,
  identityOutcomes: Outcome[] = [],
) {
  process.stdout.write(`- ${name}\n`);
  const root = mkdtempSync(join(tmpdir(), "openbot-publish-retry-"));
  const account: Account = { id: ACCOUNT, pending: false, outcomes, calls: [], identityOutcomes, identityCalls: [] };
  const local = servers(root, account);
  try {
    await Effect.runPromise(local.load());
    await Effect.runPromise(local.create(READY.serverName));
    const detail = await run({ root, account, local });
    report.scenarios.push({ name, passed: true, detail });
  } catch (error) {
    report.scenarios.push({ name, passed: false, error: error instanceof Error ? error.message : String(error) });
  } finally {
    await Effect.runPromise(local.stop());
    rmSync(root, { recursive: true, force: true });
  }
}

interface Context {
  root: string;
  account: Account;
  local: LocalServers;
}

const published = ({ local }: Context) => local.list().servers[0]?.published === true;

async function main(): Promise<void> {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(CHILD, CHILD_SOURCE);
  process.env[READY_VARIABLE] = formatLocalServerReady(READY).trim();
  process.env[IDENTITY_VARIABLE] = formatLocalServerIdentity({
    logo: { version: LOGO_VERSION, image: { mimeType: "image/png", bytes: LOGO_BYTES } },
    appearance: { shape: "galet", color: "#112233" },
  }).trim();
  const logoCall = `logo ${READY.serverId} ${LOGO_VERSION} ${LOGO_BYTES.byteLength}`;
  const appearanceCall = `appearance ${READY.serverId} {"shape":"galet","color":"#112233"}`;

  await scenario(
    "two temporary failures, then the server gets its credential",
    [{ retryAfterMs: 0 }, { retryAfterMs: 0 }],
    async (context) => {
      await until("the child receives publish", () => commands(context.root).includes("publish"));
      assert.equal(context.account.calls.length, 3);
      assert.ok(published(context));
      return { registerCalls: context.account.calls.length, commands: commands(context.root) };
    },
  );

  await scenario("a permanent failure is not retried", [{ retryAfterMs: null }], async (context) => {
    await until("the first registration", () => context.account.calls.length === 1);
    await new Promise((done) => setTimeout(done, NO_RETRY_WINDOW_MS));
    assert.equal(context.account.calls.length, 1);
    assert.deepEqual(commands(context.root), []);
    assert.ok(!published(context));
    return { registerCalls: context.account.calls.length, waitedMs: NO_RETRY_WINDOW_MS };
  });

  await scenario("Retry-After sets the wait", [{ retryAfterMs: RETRY_AFTER_MS }], async (context) => {
    await until("the child receives publish", () => commands(context.root).includes("publish"));
    const [first = 0, second = 0] = context.account.calls;
    assert.ok(second - first >= RETRY_AFTER_MS - 100, `waited ${second - first} ms`);
    return { waitedMs: second - first };
  });

  await scenario("a short sign-in state keeps the credential, a sign-out takes it back", [], async (context) => {
    await until("the child receives publish", () => commands(context.root).includes("publish"));
    context.account.id = null;
    context.account.pending = true;
    await Effect.runPromise(context.local.accountChanged());
    context.account.id = ACCOUNT;
    context.account.pending = false;
    await Effect.runPromise(context.local.accountChanged());
    assert.deepEqual(commands(context.root), ["publish"]);
    assert.equal(context.account.calls.length, 1);
    assert.ok(published(context));
    context.account.id = null;
    await Effect.runPromise(context.local.accountChanged());
    await until("the child receives unpublish", () => commands(context.root).includes("unpublish"));
    assert.ok(!published(context));
    return { commands: commands(context.root), registerCalls: context.account.calls.length };
  });

  await scenario(
    "the desktop app saves the server's logo and appearance, and tries a failed logo write again",
    [],
    async (context) => {
      await until("the logo is written again", () => context.account.identityCalls.length === 3);
      assert.deepEqual(context.account.identityCalls, [logoCall, appearanceCall, logoCall]);
      return { identityCalls: context.account.identityCalls };
    },
    [{ retryAfterMs: 0 }],
  );

  await scenario(
    "a refused logo write is not tried again",
    [],
    async (context) => {
      await until("both writes", () => context.account.identityCalls.length === 2);
      await new Promise((done) => setTimeout(done, NO_RETRY_WINDOW_MS));
      assert.deepEqual(context.account.identityCalls, [logoCall, appearanceCall]);
      return { identityCalls: context.account.identityCalls, waitedMs: NO_RETRY_WINDOW_MS };
    },
    [{ retryAfterMs: null }],
  );

  await scenario(
    "a short sign-in state keeps a failed logo write for the retry",
    [],
    async (context) => {
      await until("the first logo write", () => context.account.identityCalls.length >= 1);
      context.account.id = null;
      context.account.pending = true;
      await new Promise((done) => setTimeout(done, NO_RETRY_WINDOW_MS));
      const callsWhilePending = context.account.identityCalls.length;
      context.account.id = ACCOUNT;
      context.account.pending = false;
      await until("the logo is written after the sign-in state", () => context.account.identityCalls.length === 3);
      assert.deepEqual(context.account.identityCalls, [logoCall, appearanceCall, logoCall]);
      assert.equal(callsWhilePending, 2);
      return { identityCalls: context.account.identityCalls, callsWhilePending };
    },
    [{ retryAfterMs: 0 }],
  );

  report.passed = report.scenarios.length === 7 && report.scenarios.every((entry) => entry.passed);
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${report.passed ? "passed" : "failed"}: ${join(OUT, "report.json")}\n`);
  if (!report.passed) process.exitCode = 1;
}

await main();
