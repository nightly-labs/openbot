import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { type Feedback, parseFeedback } from "@openbot/contracts/feedback";
import type { HostStatus, ServerSummary } from "@openbot/contracts/ipc";
import { Effect } from "effect";

Bun.plugin({
  name: "electron-outside-the-app",
  setup(build) {
    build.module("electron", () => ({
      loader: "js",
      contents: "export const app = { isPackaged: false, getVersion: () => '0.0.0', getPath: () => '' };",
    }));
  },
});

const { AuthApiError } = await import("../src/main/central-auth-manager");
const { feedbackSender } = await import("../src/main/feedback");
const { LocalServerMarketplace, LocalServerMembers, startLocalServerChild, takeLocalServerChildEnvironment } =
  await import("../src/main/local-server-child");
const { LOCAL_SERVERS_FILE } = await import("../src/main/local-servers/local-server-registry");
const { LocalServers } = await import("../src/main/local-servers/local-servers");
const { RemoteWorkflowError } = await import("../src/main/remote-service-effects");

const OUT = resolve(import.meta.dirname, "../.openbot-build/local-server-feedback-e2e");
const API_ORIGIN = "https://api.openbot.run";
const DEADLINE_MS = 60_000;
const SIGNED_IN_FILE = "signed-in.json";
const SIGNED_OUT_FILE = "signed-out.json";
const EXCHANGE_DIRECTORY = "OPENBOT_FEEDBACK_E2E_EXCHANGE";

interface AccountCall {
  path: string;
  body: unknown;
}

async function until(what: string, check: () => boolean): Promise<void> {
  const deadline = Date.now() + DEADLINE_MS;
  while (!check()) {
    assert.ok(Date.now() < deadline, `${what} did not happen within ${DEADLINE_MS} ms.`);
    await new Promise((done) => setTimeout(done, 50));
  }
}

function report(): Feedback {
  const feedback = parseFeedback({
    kind: "bug",
    title: "Feedback from a server on this computer",
    platform: "macOS",
    installSource: "Other",
    version: "0.81.1",
    os: "macOS 27.0.1 (arm64)",
    provider: "Gemini (Antigravity)",
    description: "The agent sent a report from a server on this computer.",
  });
  assert.ok(feedback);
  return feedback;
}

async function attempt<T>(operation: Effect.Effect<T, { readonly cause: unknown }>): Promise<T | { failed: string }> {
  const result = await Effect.runPromise(Effect.result(operation));
  if (result._tag === "Success") return result.success;
  const cause = result.failure.cause;
  return { failed: cause instanceof Error ? cause.message : String(cause) };
}

function childIdentity(serverName: string) {
  return {
    serverId: "server-feedback-e2e",
    serverName,
    fingerprint: "fingerprint-feedback-e2e",
    publicKey: "public-key-feedback-e2e",
    enabledOnLaunch: true,
    logoVersion: null,
    appearance: null,
  };
}

function childHostStatus(serverName: string): HostStatus {
  return {
    phase: "online",
    configured: true,
    enabledOnLaunch: true,
    serverId: "server-feedback-e2e",
    serverName,
    apiUrl: "http://127.0.0.1:1",
    logoUrl: null,
    appearance: null,
    apiOnline: true,
    remoteDesktopReady: false,
    remoteDesktopScreenRecordingDenied: false,
    remoteDesktopNeedsX11Session: false,
    remoteDesktopUnattended: false,
    remoteDesktopActiveSessions: 0,
    remoteDesktopMaxSessions: 0,
    message: null,
  };
}

async function runChild(): Promise<void> {
  const exchange = process.env[EXCHANGE_DIRECTORY];
  assert.ok(exchange);
  const environment = takeLocalServerChildEnvironment(process.env, exchange);
  assert.ok(environment);
  const marketplace = new LocalServerMarketplace(
    (line) => process.stdout.write(line),
    (path) => new URL(path, API_ORIGIN).toString(),
  );
  await Effect.runPromise(
    startLocalServerChild({
      environment,
      teamStore: {
        configured: true,
        configure: (serverName) => Effect.succeed(childIdentity(serverName)),
        getIdentity: () => childIdentity(environment.serverName),
        getOwnerMemberId: () => "owner-member-feedback-e2e",
      },
      host: {
        startLoopbackOnly: () => Effect.succeed(childHostStatus(environment.serverName)),
        applyAccountDirectory: () => Effect.void,
      },
      members: new LocalServerMembers(() => undefined),
      marketplace,
      writeReady: (line) => process.stdout.write(line),
      readCommands: (onLine) => createInterface({ input: process.stdin }).on("line", onLine),
      publisher: { publish: () => Effect.void, unpublish: () => Effect.void },
      warn: (message) => process.stderr.write(`${message}\n`),
    }),
  );
  const sender = feedbackSender(marketplace);
  await until("The sign-in state reaching the server", () => marketplace.signedIn());
  const feedback = report();
  const signedIn = {
    signedIn: sender.signedIn(),
    similar: await Effect.runPromise(sender.similar(feedback.title)),
    limited: await attempt(sender.send(feedback)),
    sent: await attempt(sender.send(feedback)),
    notYours: await attempt(sender.withdraw(42)),
    query: await attempt(
      marketplace.requestAuthorized(
        "/v1/feedback?force=1",
        { method: "POST", body: JSON.stringify(feedback) },
        (value) => value,
      ),
    ),
    invalidBody: await attempt(
      marketplace.requestAuthorized("/v1/feedback", { method: "POST", body: '{"title":"x"}' }, (value) => value),
    ),
    extraField: await attempt(
      marketplace.requestAuthorized(
        "/v1/feedback",
        { method: "POST", body: JSON.stringify({ ...feedback, labels: ["security"] }) },
        (value) => value,
      ),
    ),
    getRead: await attempt(marketplace.requestAuthorized("/v1/feedback", { method: "GET" }, (value) => value)),
  };
  writeFileSync(join(exchange, SIGNED_IN_FILE), JSON.stringify(signedIn));
  await until("The sign-out reaching the server", () => !marketplace.signedIn());
  const signedOut = { signedIn: sender.signedIn(), send: await attempt(sender.send(feedback)) };
  writeFileSync(join(exchange, SIGNED_OUT_FILE), JSON.stringify(signedOut));
}

async function runParent(): Promise<void> {
  mkdirSync(OUT, { recursive: true });
  const root = mkdtempSync(join(tmpdir(), "openbot-local-server-feedback-"));
  const exchange = join(root, "exchange");
  mkdirSync(exchange);
  process.env[EXCHANGE_DIRECTORY] = exchange;
  let accountId: string | null = "account-feedback-e2e";
  let feedbackPosts = 0;
  const calls: AccountCall[] = [];
  const steps: Array<{ name: string; passed: boolean; detail?: unknown }> = [];
  const check = (name: string, run: () => void, detail?: unknown) => {
    try {
      run();
      steps.push({ name, passed: true, detail });
    } catch (error) {
      steps.push({ name, passed: false, detail: error instanceof Error ? error.message : String(error) });
    }
  };
  const accountFailure = (status: number, code: string, retryAfterSeconds?: number) =>
    Effect.fail(new RemoteWorkflowError({ cause: new AuthApiError(status, code, code, retryAfterSeconds) }));
  const servers = new LocalServers({
    registryPath: join(root, LOCAL_SERVERS_FILE),
    userDataRoot: join(root, "local-servers"),
    agentRoot: join(root, "agents"),
    runtimeRoot: join(root, "runtimes"),
    cipher: { encrypt: (value) => Buffer.from(value), decrypt: (value) => value.toString() },
    remoteServers: {
      setThisComputerServers: () => undefined,
      setRegisteredThisComputerServers: () => undefined,
      attachLocalServer: (input) =>
        Effect.succeed({
          notificationsMuted: false,
          notificationsMutedUntil: null,
          notificationLevel: "all",
          id: input.serverId,
          kind: "remote",
          apiUrl: input.apiUrl,
          remoteDesktopAvailable: false,
          logoUrl: null,
          name: "Feedback E2E",
          role: "owner",
          state: "online",
          active: false,
          thisComputer: true,
        } satisfies ServerSummary),
      detachLocalServer: () => Effect.void,
    },
    account: {
      accountId: () => accountId,
      register: () => Effect.void,
      credential: () => null,
      listMembers: () => Effect.succeed([]),
      remove: () => Effect.void,
      apiOrigin: API_ORIGIN,
      requestAuthorized: (path, init) => {
        const body = typeof init.body === "string" ? JSON.parse(init.body) : null;
        calls.push({ path, body });
        if (path === "/v1/feedback/similar")
          return Effect.succeed({
            issues: [{ number: 7, title: "Same problem", url: "https://github.com/o/r/issues/7", summary: "" }],
          });
        if (path === "/v1/feedback/withdraw") return accountFailure(403, "feedback_not_yours");
        if (path === "/v1/feedback") {
          feedbackPosts += 1;
          if (feedbackPosts === 1) return accountFailure(429, "feedback_daily_limit", 3600);
          return Effect.succeed({ url: "https://github.com/o/r/issues/42", number: 42, comment: false });
        }
        return Effect.succeed(null);
      },
      downloadAuthorized: () => Effect.succeed(new Uint8Array()),
    },
    command: { executable: process.execPath, args: [import.meta.filename, "--child"] },
    trash: () => Promise.resolve(),
    log: { info: () => undefined, warn: () => undefined },
    platform: process.platform,
  });
  try {
    await Effect.runPromise(servers.create("Feedback E2E"));
    await until("The signed-in checks of the server", () => existsSync(join(exchange, SIGNED_IN_FILE)));
    const signedIn = JSON.parse(readFileSync(join(exchange, SIGNED_IN_FILE), "utf8"));
    check("The server sees the desktop sign-in", () => assert.equal(signedIn.signedIn, true));
    check("Similar issues come through the desktop account", () => assert.equal(signedIn.similar.length, 1));
    check("A daily limit keeps its code and wait", () =>
      assert.deepEqual(signedIn.limited, { status: "limited", daily: true, retryAfterSeconds: 3600 }),
    );
    check("A report is sent through the desktop account", () =>
      assert.deepEqual(signedIn.sent, {
        status: "sent",
        url: "https://github.com/o/r/issues/42",
        number: 42,
        comment: false,
      }),
    );
    check("A withdrawal of another user's issue says not yours", () =>
      assert.deepEqual(signedIn.notYours, { status: "notYours" }),
    );
    check("A feedback path with a query is refused", () => assert.ok("failed" in signedIn.query));
    check("A feedback body that is not valid is refused", () => assert.ok("failed" in signedIn.invalidBody));
    check("A GET of a feedback path is refused", () => assert.ok("failed" in signedIn.getRead));
    const forwarded = calls.filter((call) => call.path === "/v1/feedback");
    check(
      "Only checked feedback bodies reach the account, without extra fields",
      () => {
        assert.equal(forwarded.length, 3);
        for (const call of forwarded) assert.deepEqual(call.body, report());
      },
      forwarded.length,
    );
    check("No refused request reaches the account", () => assert.ok(calls.every((call) => !call.path.includes("?"))));
    accountId = null;
    await Effect.runPromise(servers.accountChanged());
    await until("The signed-out checks of the server", () => existsSync(join(exchange, SIGNED_OUT_FILE)));
    const signedOut = JSON.parse(readFileSync(join(exchange, SIGNED_OUT_FILE), "utf8"));
    check("The server sees the desktop sign-out", () => assert.equal(signedOut.signedIn, false));
    check("A report after sign-out gives the signed-out answer", () =>
      assert.deepEqual(signedOut.send, { status: "signedOut" }),
    );
    check("The account gets no request after sign-out", () => assert.equal(feedbackPosts, 3));
  } finally {
    await Effect.runPromise(servers.stop());
    rmSync(root, { recursive: true, force: true });
  }
  const passed = steps.every((step) => step.passed);
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify({ passed, steps }, null, 2)}\n`);
  for (const step of steps) process.stdout.write(`${step.passed ? "PASS" : "FAIL"} ${step.name}\n`);
  process.stdout.write(`Report: ${join(OUT, "report.json")}\n`);
  if (!passed) process.exitCode = 1;
}

if (process.argv.includes("--child")) await runChild();
else await runParent();
