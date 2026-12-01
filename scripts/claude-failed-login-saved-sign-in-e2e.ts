import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentProviderStatus } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { ConversationRuntime } from "../src/backend/agent/conversation-runtime";
import { ProviderRuntime } from "../src/backend/agent/provider-runtime";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { BUILT_IN_PROVIDER_DRIVERS, NO_PROVIDER_CREDENTIALS } from "../src/backend/provider-drivers";

const OUT = resolve(import.meta.dirname, "../.openbot-build/claude-failed-login-saved-sign-in-e2e");
const SETTLE_TIMEOUT_MS = 30_000;

const FAKE_CLAUDE = `#!${process.execPath}
const fs = require("node:fs");
const args = process.argv.slice(2);
fs.appendFileSync(process.env.FAKE_CLAUDE_LOG, JSON.stringify({ args: args.slice(0, 3) }) + String.fromCharCode(10));
if (args[0] === "--version") {
  process.stdout.write("2.1.318 (Claude Code)\\n");
  process.exit(0);
}
if (args[0] === "auth" && args[1] === "status") {
  process.stdout.write(JSON.stringify({ loggedIn: false, authMethod: "none", apiProvider: "firstParty" }));
  process.exit(1);
}
if (args[0] === "auth" && args[1] === "login") {
  process.stderr.write("Login interrupted.\\n");
  process.exit(1);
}
process.exit(2);
`;

interface CaseReport {
  readonly before: Pick<AgentProviderStatus, "state" | "message"> | null;
  readonly after: Pick<AgentProviderStatus, "state" | "message" | "email" | "connectionState"> | null;
  readonly loginStarts: number;
}

interface Report {
  passed: boolean;
  signedInOnComputer?: CaseReport;
  signedOut?: CaseReport;
  error?: string;
}

const root = await mkdtemp(join(tmpdir(), "openbot-claude-failed-login-e2e-"));
const configDirectory = join(root, "claude-config");
const executable = join(root, "bin", "claude");
const logPath = join(root, "claude.jsonl");
const report: Report = { passed: false };

for (const name of ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "CLAUDE_CODE_OAUTH_TOKEN", "ANTHROPIC_BASE_URL"])
  delete process.env[name];
process.env.HOME = join(root, "home");
process.env.CLAUDE_CONFIG_DIR = configDirectory;
process.env.PATH = "/usr/bin:/bin";
process.env.OPENBOT_CLAUDE_PATH = executable;
process.env.FAKE_CLAUDE_LOG = logPath;

const now = Date.now();
const savedCredentials = {
  claudeAiOauth: {
    accessToken: "access-e2e",
    refreshToken: "refresh-e2e",
    expiresAt: now + 3_600_000,
    refreshTokenExpiresAt: now + 86_400_000,
    scopes: ["user:inference"],
    subscriptionType: "max",
  },
};
const savedSettings = {
  oauthAccount: { emailAddress: "owner@example.invalid", organizationUuid: "org-owner", organizationName: "Owner" },
};

async function loginStarts(): Promise<number> {
  const text = await readFile(logPath, "utf8").catch(() => "");
  return text
    .split("\n")
    .filter(Boolean)
    .filter((line) => {
      const args = JSON.parse(line).args;
      return args[0] === "auth" && args[1] === "login";
    }).length;
}

const store = new AgentStore(join(root, "profile"), join(root, "home"), new OpenBotDatabase(join(root, "profile")));

function createRuntime(onStatus: () => void): ProviderRuntime {
  return new ProviderRuntime({
    offProviders: BUILT_IN_PROVIDER_DRIVERS.map((driver) => driver.id).filter((id) => id !== "claude"),
    conversation: new ConversationRuntime(
      store,
      () => undefined,
      () => store.list(),
    ),
    hooks: {
      bindClient: () => undefined,
      onProvidersReady: () => Effect.void,
      onProviderLost: () => undefined,
      onClientStopped: () => Effect.void,
      isStopping: () => false,
      isProviderBusy: () => false,
      isAgentBusy: () => false,
      isProviderAssigned: () => true,
      onAgentClientLost: () => Effect.void,
      sharedRoot: () => join(root, "shared"),
      onProviderResumed: () => undefined,
      onProviderActivated: () => Effect.void,
      captureConfigRevision: () => 0,
    },
    emit: (event) => {
      if (event.type === "status") onStatus();
    },
    emitError: () => undefined,
    requestTimeoutMs: 5_000,
    preferredProvider: "claude",
    clientFactory: null,
    bundledExecutables: { claude: executable },
    credentials: NO_PROVIDER_CREDENTIALS,
    redactMcp: (text) => text,
  });
}

function claudeRow(runtime: ProviderRuntime): AgentProviderStatus | undefined {
  return runtime.status().providers?.find((row) => row.id === "claude");
}

function waitForSettledLogin(runtime: ProviderRuntime, listen: (check: () => void) => void): Promise<void> {
  return new Promise((resolveWait, reject) => {
    let started = false;
    const timer = setTimeout(() => reject(new Error("The Claude login did not settle.")), SETTLE_TIMEOUT_MS);
    const check = () => {
      const row = claudeRow(runtime);
      if (row?.connectionState === "connecting") started = true;
      if (!started || row?.connectionState === "connecting") return;
      clearTimeout(timer);
      resolveWait();
    };
    listen(check);
    check();
  });
}

async function runCase(savedOnComputerAfterLaunch: boolean): Promise<CaseReport> {
  await rm(configDirectory, { recursive: true, force: true });
  await mkdir(configDirectory, { recursive: true });
  await rm(logPath, { force: true });
  let onStatus = () => {};
  const runtime = createRuntime(() => onStatus());
  try {
    await runCauseEffect(runtime.start());
    const launched = claudeRow(runtime);
    const before = launched ? { state: launched.state, message: launched.message } : null;
    assert.equal(before?.state, "sign-in-required", "Precondition: Claude starts signed out.");
    if (savedOnComputerAfterLaunch) {
      await writeFile(join(configDirectory, ".credentials.json"), JSON.stringify(savedCredentials));
      await writeFile(join(configDirectory, ".claude.json"), JSON.stringify(savedSettings));
    }
    const settled = waitForSettledLogin(runtime, (check) => {
      onStatus = check;
    });
    await runCauseEffect(runtime.connectProvider("claude", () => Promise.resolve()));
    await settled;
    const row = claudeRow(runtime);
    return {
      before,
      after: row
        ? { state: row.state, message: row.message, email: row.email, connectionState: row.connectionState }
        : null,
      loginStarts: await loginStarts(),
    };
  } finally {
    for (const client of await runCauseEffect(runtime.dispose())) await runCauseEffect(client.stop());
  }
}

let passed = false;
try {
  await mkdir(join(root, "bin"), { recursive: true });
  await writeFile(executable, FAKE_CLAUDE);
  await chmod(executable, 0o755);

  const signedIn = await runCase(true);
  report.signedInOnComputer = signedIn;
  assert.equal(signedIn.loginStarts, 1, "The browser login did not start once.");
  assert.equal(signedIn.after?.state, "available", "A failed login did not use the Claude sign-in on this computer.");
  assert.equal(signedIn.after?.email, "owner@example.invalid");

  const signedOut = await runCase(false);
  report.signedOut = signedOut;
  assert.equal(signedOut.loginStarts, 1, "The browser login did not start once.");
  assert.equal(
    signedOut.after?.state,
    "sign-in-required",
    "A failed login with no saved sign-in did not stay signed out.",
  );
  assert.equal(signedOut.after?.message, "OpenBot could not connect Claude. Try again.");
  passed = true;
} catch (error) {
  report.error = error instanceof Error ? error.message : String(error);
} finally {
  await rm(root, { recursive: true, force: true });
}

report.passed = passed;
await mkdir(OUT, { recursive: true });
await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
process.exit(passed ? 0 : 1);
