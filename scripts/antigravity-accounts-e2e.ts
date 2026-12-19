import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, readFile, realpath, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AccountUsageLimit, ProviderAccountStatus } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Cause, Effect, Exit } from "effect";
import { ConversationRuntime } from "../src/backend/agent/conversation-runtime";
import { ProviderAccountStore } from "../src/backend/agent/provider-account-store";
import { ProviderRuntime } from "../src/backend/agent/provider-runtime";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { BUILT_IN_PROVIDER_DRIVERS, NO_PROVIDER_CREDENTIALS } from "../src/backend/provider-drivers";
import { completeLines } from "./complete-lines";

const OUT = resolve(import.meta.dirname, "../.openbot-build/antigravity-accounts-e2e");
const SAVED_KEY = "fake-gemini-key-for-the-first-account";
const GOOGLE_PAGE = "https://accounts.google.com/o/oauth2/auth?client_id=fake&state=fake&prompt=consent";
const GOOGLE_PAGE_WITH_CHOOSER =
  "https://accounts.google.com/o/oauth2/auth?client_id=fake&state=fake&prompt=consent+select_account";
const TOKEN_FILE = "antigravity-oauth-token";
const LEGACY_TOKEN_FILE = "acp_token.json";
const MARKER = "openbot-token-imported";
const SAME_EMAIL = "same.person@example.com";
const FAR_RESET = "2099-01-01T00:00:00Z";
const NEAR_RESET_MS = 2_000;
const ACCOUNT_KEY = "fake-gemini-key-of-a-key-account";
const REFUSED_KEY = "fake-gemini-key-that-google-refuses";

const fakeAntigravity = (version: string) => `#!/usr/bin/env node
if (process.argv[2] === "--version") {
  process.stdout.write("${version}\\n");
  process.exit(0);
}
if (process.argv[2] === "-p") {
  const fs = require("node:fs");
  const link = require("node:path").join(process.env.HOME, ".gemini", "antigravity-cli", "${TOKEN_FILE}");
  let target = null;
  try {
    target = fs.realpathSync(link);
  } catch {}
  fs.appendFileSync(process.env.FAKE_AGY_LOG, JSON.stringify({
    pid: process.pid, home: null, key: process.env.GEMINI_API_KEY ?? null, event: "usage", target,
  }) + String.fromCharCode(10));
  const resetIn = fs.existsSync(process.env.FAKE_AGY_RESET_IN) ? Number(fs.readFileSync(process.env.FAKE_AGY_RESET_IN, "utf8")) : 0;
  const resetTime = resetIn > 0 ? new Date(Date.now() + resetIn).toISOString() : "${FAR_RESET}";
  process.stdout.write(JSON.stringify({
    status: "SUCCESS", num_turns: 0, conversation_id: "",
    command: { name: "usage", data: { groups: process.env.FAKE_AGY_NO_USAGE ? [] : [{ name: "Gemini Models", buckets: [
      { id: "gemini-weekly", window: "weekly", remaining_fraction: 0.5, reset_time: resetTime },
    ] }] } },
  }) + String.fromCharCode(10));
  process.exit(0);
}
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const NL = String.fromCharCode(10);
const flag = (name) => {
  const value = process.argv.find((arg) => arg.startsWith("--" + name + "="));
  return value === undefined ? null : value.slice(name.length + 3);
};
const geminiDir = flag("gemini-dir");
const appDataDir = flag("app-data-dir");
const home = geminiDir === null ? null : path.resolve(os.homedir(), geminiDir);
const token = home && appDataDir ? path.join(home, appDataDir, "${TOKEN_FILE}") : null;
const log = (entry) => fs.appendFileSync(process.env.FAKE_AGY_LOG, JSON.stringify({
  pid: process.pid, home, key: process.env.GEMINI_API_KEY ?? null, ...entry,
}) + NL);
log({
  event: "start",
  argv: process.argv.slice(2),
  wsl: process.env.WSL_DISTRO_NAME ?? null,
  tokenAtStart: token !== null && fs.existsSync(token),
});
let keyAuthenticated = false;
const write = (message) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + NL);
function openPage(id) {
  const first = (process.env.PATH || "").split(path.delimiter)[0] || "";
  const program = path.join(first, process.platform === "darwin" ? "open" : "xdg-open");
  if (!path.basename(first).startsWith("openbot-sign-in-") || !fs.existsSync(program)) {
    write({ id, error: { code: -32603, message: "OpenBot's open command is not first on PATH." } });
    return false;
  }
  require("node:child_process").execFileSync(program, ["${GOOGLE_PAGE}"]);
  return true;
}
function handle(message) {
  if (message.id === undefined) return;
  if (message.method) log({ event: message.method, methodId: message.params?.methodId ?? null });
  switch (message.method) {
    case "initialize":
      return write({ id: message.id, result: {
        protocolVersion: 1,
        agentCapabilities: { auth: { logout: {} } },
        authMethods: [{ id: "oauth-personal", name: "Google" }, { id: "gemini-api-key", name: "Key" }],
      } });
    case "logout":
      if (token) fs.rmSync(token, { force: true });
      return write({ id: message.id, result: {} });
    case "authenticate":
      if (message.params.methodId === "gemini-api-key") {
        keyAuthenticated = Boolean(process.env.GEMINI_API_KEY);
        return write({ id: message.id, result: {} });
      }
      if (process.env.FAKE_AGY_INELIGIBLE)
        return write({ id: message.id, error: { code: -32000, message: process.env.FAKE_AGY_INELIGIBLE } });
      if (!token || !openPage(message.id)) return;
      const wait = setInterval(() => {
        if (!fs.existsSync(process.env.FAKE_AGY_APPROVE)) return;
        clearInterval(wait);
        fs.rmSync(process.env.FAKE_AGY_APPROVE);
        fs.mkdirSync(path.dirname(token), { recursive: true });
        fs.writeFileSync(token, JSON.stringify({
          token: {
            access_token: "access:" + home, token_type: "Bearer", refresh_token: "fake",
            expiry: new Date(Date.now() + 3600000).toISOString(),
          },
          auth_method: "consumer",
          id_token_email: process.env.FAKE_AGY_EMAIL ?? "",
        }), { mode: 0o600 });
        write({ id: message.id, result: {} });
      }, 20);
      return;
    case "session/new":
      if (!keyAuthenticated && !(token && fs.existsSync(token)))
        return write({ id: message.id, error: { code: -32000, message: "Authentication required" } });
      return write({ id: message.id, result: {
        sessionId: "s-" + message.id,
        models: {
          availableModels: [
            { modelId: "gemini-fake", name: "Gemini Fake" },
            ...(home === process.env.FAKE_AGY_FREE_HOME ? [] : [{ modelId: "gemini-fake-pro", name: "Gemini Fake Pro" }]),
          ],
          currentModelId: "gemini-fake",
        },
      } });
    case "session/prompt":
      return write({ id: message.id, result: { stopReason: "end_turn" } });
    default:
      return write({ id: message.id, result: {} });
  }
}
let buffer = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  let index;
  while ((index = buffer.indexOf(NL)) >= 0) {
    const line = buffer.slice(0, index);
    buffer = buffer.slice(index + 1);
    if (line.trim()) handle(JSON.parse(line));
  }
});
process.stdin.on("end", () => process.exit(0));
`;

interface LogEntry {
  pid: number;
  home: string | null;
  key: string | null;
  event: string;
  methodId?: string | null;
  argv?: string[];
  wsl?: string | null;
  tokenAtStart?: boolean;
  target?: string | null;
}

interface Report {
  passed: boolean;
  oldRuntime?: { accounts: boolean; connectError: string };
  tokenImport?: {
    tokenAtFirstStart: boolean | undefined;
    mode: string;
    refreshTokenKept: boolean;
    accessToken: string;
    authState: unknown;
    marker: boolean;
    legacyKept: boolean;
  };
  signIn?: { pageOpened: string[]; accountState: string | undefined; tokenInAccount: boolean };
  models?: { firstAccount: string[]; account: string[] };
  processes?: {
    firstAccountHasKey: boolean;
    accountProcesses: number;
    accountProcessesWithKey: number;
    argv: string[][];
    wsl: (string | null | undefined)[];
  };
  accountUsage?: { googleRequests: string[]; reading: boolean; tokenLinks: (string | null | undefined)[] };
  pool?: { error: string; savedPoolIgnored: boolean; turnedOff: boolean };
  idleUsage?: { processesStarted: number };
  idleReset?: { resetPassed: boolean; usageReads: number; processesStarted: number; freshReading: boolean };
  busyReconnect?: { error: string; loggedOut: boolean; agentProcessKept: boolean };
  reconnect?: { logoutFirst: boolean; agentProcessStopped: boolean; accountState: string | undefined };
  remove?: { folderLeft: boolean; rows: number };
  signInAgain?: { googleRequests: string[]; stored: number; accountState: string | undefined };
  unreadAccount?: { accountState: string | undefined; limit: AccountUsageLimit | null; otherReading: boolean };
  firstAccountTokens?: { legacyUnchanged: boolean; importedUnchanged: boolean };
  noSecondImport?: { tokenAtStart: boolean | undefined; tokenFile: boolean; legacyUnchanged: boolean };
  otherSignIn?: { tokenFile: boolean; marker: boolean; legacyUnchanged: boolean; started: boolean };
  sameLogin?: { ownEmailAtStart: string | null; error: string; stored: number; rows: number };
  keyAccount?: {
    refused: string;
    storedAfterRefused: number;
    row: ProviderAccountStatus | undefined;
    accountProcesses: number;
    accountProcessesWithKey: number;
    keyAuthenticate: boolean;
    firstAccountKeys: (string | null)[];
    usageReads: number;
    keyChecks: string[];
    removed: { key: string | null; rows: number };
  };
  ineligible?: {
    error: string;
    stored: number;
    replacedFirst: boolean;
    state: string | null;
    message: string | null;
  };
}

const root = await mkdtemp(join(tmpdir(), "openbot-antigravity-accounts-e2e-"));
const log = join(root, "agy.jsonl");
const approve = join(root, "approve");
const resetIn = join(root, "reset-in");
const defaultHome = join(root, "default-gemini");
const defaultData = join(defaultHome, "antigravity-acp");
const report: Report = { passed: false };
const savedEnvironment = { GEMINI_HOME: process.env.GEMINI_HOME };
process.env.FAKE_AGY_LOG = log;
process.env.FAKE_AGY_APPROVE = approve;
process.env.FAKE_AGY_RESET_IN = resetIn;
process.env.FAKE_AGY_FREE_HOME = defaultHome;
process.env.GEMINI_HOME = defaultHome;
delete process.env.OPENBOT_ANTIGRAVITY_PATH;

const googleRequests: string[] = [];
const keyChecks: string[] = [];
const sendRequest = globalThis.fetch;
globalThis.fetch = Object.assign(
  (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (!url.hostname.endsWith("googleapis.com")) return sendRequest(input, init);
    if (url.hostname === "generativelanguage.googleapis.com" && url.pathname === "/v1beta/models") {
      const key = new Headers(init?.headers).get("x-goog-api-key");
      keyChecks.push(key === ACCOUNT_KEY ? "good" : "other");
      return Promise.resolve(new Response("{}", { status: key === ACCOUNT_KEY ? 200 : 400 }));
    }
    googleRequests.push(url.origin + url.pathname);
    return Promise.reject(new Error("This check sends nothing to Google."));
  },
  { preconnect: sendRequest.preconnect },
);

async function entries(): Promise<LogEntry[]> {
  const text = await readFile(log, "utf8").catch(() => "");
  return completeLines(text)
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

async function exists(path: string): Promise<boolean> {
  return stat(path).then(
    () => true,
    () => false,
  );
}

async function cli(version: string): Promise<string> {
  const executable = join(root, "antigravity", version, "bin", "antigravity");
  await mkdir(join(root, "antigravity", version, "bin"), { recursive: true });
  await writeFile(executable, fakeAntigravity(version));
  await chmod(executable, 0o755);
  return executable;
}

async function legacyFolder(folder: string, refreshToken: string, signIn?: string): Promise<string> {
  await mkdir(folder, { recursive: true });
  const legacy = JSON.stringify({
    access_token: "old-access",
    refresh_token: refreshToken,
    token_type: "Bearer",
    expiry: "2026-10-01T00:00:00Z",
  });
  await writeFile(join(folder, LEGACY_TOKEN_FILE), legacy, { mode: 0o600 });
  if (signIn) await writeFile(join(folder, "settings.json"), JSON.stringify({ auth: { type: signIn } }));
  return legacy;
}

const database = new OpenBotDatabase(join(root, "profile"));
const agents = new AgentStore(join(root, "profile"), join(root, "home"), database);

const busyAgents = new Set<string>();
const accountKeys = new Map<string, string>();

function createRuntime(
  executable: string,
  accounts: ProviderAccountStore,
  savedKey: string | null = SAVED_KEY,
): ProviderRuntime {
  return new ProviderRuntime({
    offProviders: BUILT_IN_PROVIDER_DRIVERS.map((driver) => driver.id).filter((id) => id !== "antigravity"),
    conversation: new ConversationRuntime(
      agents,
      () => undefined,
      () => agents.list(),
    ),
    hooks: {
      bindClient: () => undefined,
      onProvidersReady: () => Effect.void,
      onProviderLost: () => undefined,
      onClientStopped: () => Effect.void,
      isStopping: () => false,
      isProviderBusy: () => false,
      isAgentBusy: (agentId) => busyAgents.has(agentId),
      isProviderAssigned: () => true,
      onAgentClientLost: () => Effect.void,
      sharedRoot: () => join(root, "shared"),
      onProviderResumed: () => undefined,
      onProviderActivated: () => Effect.void,
      captureConfigRevision: () => 0,
    },
    emit: () => undefined,
    emitError: () => undefined,
    requestTimeoutMs: 5_000,
    preferredProvider: "antigravity",
    clientFactory: null,
    bundledExecutables: { antigravity: executable },
    credentials: {
      ...NO_PROVIDER_CREDENTIALS,
      apiKey: (provider) => (provider === "antigravity" ? savedKey : null),
      accountKeys: {
        get: (provider, accountId) => accountKeys.get(`${provider}:${accountId}`) ?? null,
        set: (provider, accountId, key) =>
          Effect.sync(() => {
            if (key) accountKeys.set(`${provider}:${accountId}`, key);
            else accountKeys.delete(`${provider}:${accountId}`);
          }),
      },
    },
    accounts,
    redactMcp: (text) => text,
  });
}

function accountRows(runtime: ProviderRuntime): ProviderAccountStatus[] | undefined {
  return runtime.status().providers?.find((row) => row.id === "antigravity")?.accounts;
}

async function stop(runtime: ProviderRuntime): Promise<void> {
  for (const client of await runCauseEffect(runtime.dispose())) await runCauseEffect(client.stop());
}

const pageOpened: string[] = [];
async function openPage(url: string): Promise<void> {
  pageOpened.push(url);
  await writeFile(approve, "");
}

function startedIn(entry: LogEntry, home: string): boolean {
  const geminiDir = entry.argv?.find((arg) => arg.startsWith("--gemini-dir="))?.slice("--gemini-dir=".length);
  return (
    entry.argv?.[0] === "acp" &&
    geminiDir !== undefined &&
    geminiDir === home &&
    entry.argv.includes("--app-data-dir=antigravity-acp") &&
    entry.wsl === "OpenBot"
  );
}

let runtime: ProviderRuntime | undefined;
try {
  const defaultLegacy = await legacyFolder(defaultData, "first-account", "oauth-personal");

  const oldStore = new ProviderAccountStore(join(root, "old-accounts.json"), join(root, "old-accounts"));
  await runCauseEffect(oldStore.load());
  runtime = createRuntime(await cli("1.5.2"), oldStore);
  await runCauseEffect(runtime.ensureProvider("antigravity"));
  assert.equal(runtime.status().providers?.find((row) => row.id === "antigravity")?.state, "available");
  const oldExit = await Effect.runPromiseExit(runtime.connectProviderAccount("antigravity", null, openPage));
  assert.ok(Exit.isFailure(oldExit));
  const oldError = Cause.squash(oldExit.cause);
  const connectError = oldError instanceof Error && oldError.cause instanceof Error ? oldError.cause.message : "";
  report.oldRuntime = { accounts: accountRows(runtime) !== undefined, connectError };
  assert.equal(report.oldRuntime.accounts, false);
  assert.equal(connectError, sourceText("error.provider.accountsUnsupported", { provider: "Gemini" }));
  assert.equal(oldStore.list().length, 0);

  const imported = await readFile(join(defaultData, TOKEN_FILE), "utf8");
  const importedToken = JSON.parse(imported);
  report.tokenImport = {
    tokenAtFirstStart: (await entries()).find((entry) => entry.event === "start")?.tokenAtStart,
    mode: ((await stat(join(defaultData, TOKEN_FILE))).mode & 0o777).toString(8),
    refreshTokenKept: importedToken.token?.refresh_token === "first-account",
    accessToken: importedToken.token?.access_token,
    authState: JSON.parse(await readFile(join(defaultData, "cache", "acp-auth-state.json"), "utf8")),
    marker: await exists(join(defaultData, MARKER)),
    legacyKept: (await readFile(join(defaultData, LEGACY_TOKEN_FILE), "utf8")) === defaultLegacy,
  };
  assert.equal(report.tokenImport.tokenAtFirstStart, true, "the copy is made before the CLI starts");
  assert.equal(report.tokenImport.mode, "600");
  assert.ok(report.tokenImport.refreshTokenKept, "the same refresh token");
  assert.deepEqual(importedToken, {
    token: { access_token: "", token_type: "Bearer", refresh_token: "first-account", expiry: "2000-01-01T00:00:00Z" },
    auth_method: "consumer",
    id_token_email: "",
  });
  assert.deepEqual(report.tokenImport.authState, { methodId: "oauth-personal" });
  assert.ok(report.tokenImport.marker, "the marker is written");
  assert.ok(report.tokenImport.legacyKept, "the old token file stays");
  await stop(runtime);
  runtime = undefined;

  await rm(log, { force: true });
  const store = new ProviderAccountStore(join(root, "accounts.json"), join(root, "accounts"));
  await runCauseEffect(store.load());
  runtime = createRuntime(await cli("1.5.20"), store);
  await runCauseEffect(runtime.ensureProvider("antigravity"));
  assert.equal(accountRows(runtime)?.length, 1, "the first account only");
  await runCauseEffect(runtime.signInProviderAccountOnHost("antigravity", null, openPage));
  const [account] = store.list("antigravity");
  assert.ok(account);
  const accountHome = store.home(account);
  const tokenInAccount = await exists(join(accountHome, "antigravity-acp", TOKEN_FILE));
  report.signIn = { pageOpened: [...pageOpened], accountState: accountRows(runtime)?.[1]?.state, tokenInAccount };
  assert.deepEqual(pageOpened, [GOOGLE_PAGE_WITH_CHOOSER], "Google shows the account chooser for a new account");
  assert.equal(report.signIn.accountState, "connected");
  assert.ok(tokenInAccount);
  assert.equal(await readFile(join(defaultData, TOKEN_FILE), "utf8"), imported);
  assert.equal(await readFile(join(defaultData, LEGACY_TOKEN_FILE), "utf8"), defaultLegacy);

  report.models = {
    firstAccount: runtime
      .listModels()
      .filter((model) => model.provider === "antigravity")
      .map((model) => model.id),
    account: accountRows(runtime)?.[1]?.models?.map((model) => model.id) ?? [],
  };
  assert.deepEqual(report.models.account, ["gemini-fake-pro"], "the row carries only the account's own model");
  assert.ok(!report.models.firstAccount.includes("gemini-fake-pro"), "the first account does not list it");
  assert.deepEqual(
    runtime.accountModels("antigravity", account.id).map((model) => model.id),
    ["gemini-fake", "gemini-fake-pro"],
  );

  const starts = (await entries()).filter((entry) => entry.event === "start");
  const firstAccount = starts.filter((entry) => entry.home === defaultHome);
  const accountProcesses = starts.filter((entry) => entry.home === accountHome);
  report.processes = {
    firstAccountHasKey: firstAccount.length > 0 && firstAccount.every((entry) => entry.key === SAVED_KEY),
    accountProcesses: accountProcesses.length,
    accountProcessesWithKey: accountProcesses.filter((entry) => entry.key !== null).length,
    argv: starts.map((entry) => entry.argv ?? []),
    wsl: starts.map((entry) => entry.wsl),
  };
  assert.ok(report.processes.firstAccountHasKey);
  assert.ok(accountProcesses.length >= 2, "a sign-in process and a check process");
  assert.equal(report.processes.accountProcessesWithKey, 0);
  assert.equal(starts.length, firstAccount.length + accountProcesses.length, "no process in another folder");
  assert.ok(
    firstAccount.every((entry) => startedIn(entry, defaultHome)),
    "the first account's flags",
  );
  assert.ok(
    accountProcesses.every((entry) => startedIn(entry, accountHome)),
    "the account's flags",
  );
  assert.ok(
    !(await entries()).some((entry) => entry.home === accountHome && entry.methodId === "gemini-api-key"),
    "an account process never authenticates with the key",
  );

  const usage = await runCauseEffect(runtime.accountUsage());
  report.accountUsage = {
    googleRequests: [...googleRequests],
    reading: usage.limits.some((limit) => limit.accountId === account.id && (limit.primary || limit.secondary)),
    tokenLinks: (await entries()).filter((entry) => entry.event === "usage").map((entry) => entry.target),
  };
  assert.deepEqual(report.accountUsage.googleRequests, [], "the usage read sends nothing to Google");
  assert.equal(report.accountUsage.reading, true, "the account shows its Gemini plan usage");
  assert.equal(runtime.remainingForBackground("antigravity", account.id, "gemini-fake"), 50);
  const realNow = Date.now;
  try {
    Date.now = () => realNow() + 11 * 60_000;
    const cached = await runCauseEffect(runtime.accountUsage());
    assert.ok(cached.limits.some((limit) => limit.accountId === account.id && limit.secondary?.usedPercent === 50));
    assert.equal(
      runtime.remainingForBackground("antigravity", account.id, "gemini-fake"),
      null,
      "an idle usage poll cannot renew the quota for a background check",
    );
  } finally {
    Date.now = realNow;
  }
  const accountToken = await realpath(join(accountHome, "antigravity-acp", TOKEN_FILE));
  assert.ok(report.accountUsage.tokenLinks.length > 0, "the Antigravity CLI read the usage");
  assert.ok(
    report.accountUsage.tokenLinks.every((target) => target === accountToken),
    "the usage command reads only the account's own token",
  );

  const poolExit = await Effect.runPromiseExit(runtime.setProviderAccountPool("antigravity", true, []));
  const poolError = Exit.isFailure(poolExit) ? Cause.squash(poolExit.cause) : null;
  await runCauseEffect(store.setPool("antigravity", { leftOut: [] }));
  const savedPoolIgnored = runtime.accountPool("antigravity") === null;
  await runCauseEffect(runtime.setProviderAccountPool("antigravity", false, []));
  report.pool = {
    error: poolError instanceof Error && poolError.cause instanceof Error ? poolError.cause.message : "",
    savedPoolIgnored,
    turnedOff: store.pool("antigravity") === null,
  };
  assert.equal(report.pool.error, sourceText("error.provider.accountPoolUnsupported", { provider: "Gemini" }));
  assert.ok(report.pool.savedPoolIgnored, "a Gemini pool from an older version does not move agents");
  assert.ok(report.pool.turnedOff, "the user can still turn the old pool off");

  await runCauseEffect(agents.initialize());
  const created = await runCauseEffect(
    agents.createAgent({ name: "Second", description: "", avatarSeed: "second", avatarHue: null }),
  );
  const agent = { ...created, provider: "antigravity" as const, providerAccountId: account.id };
  await runCauseEffect(runtime.ensureAgentClient(agent));
  assert.ok(runtime.runsOnOwnProcess(agent.id), "the agent runs on the account's own process");
  await rm(log, { force: true });
  busyAgents.add(agent.id);
  const busyExit = await Effect.runPromiseExit(
    runtime.signInProviderAccountOnHost("antigravity", account.id, openPage),
  );
  busyAgents.delete(agent.id);
  const busyError = Exit.isFailure(busyExit) ? Cause.squash(busyExit.cause) : null;
  report.busyReconnect = {
    error: busyError instanceof Error && busyError.cause instanceof Error ? busyError.cause.message : "",
    loggedOut: (await entries()).some((entry) => entry.event === "logout"),
    agentProcessKept: runtime.runsOnOwnProcess(agent.id),
  };
  assert.equal(report.busyReconnect.error, sourceText("error.provider.cliBusyReconnect", { provider: "Gemini" }));
  assert.equal(report.busyReconnect.loggedOut, false);
  assert.ok(report.busyReconnect.agentProcessKept);

  await writeFile(resetIn, String(NEAR_RESET_MS));
  await runCauseEffect(runtime.signInProviderAccountOnHost("antigravity", account.id, openPage));
  const reconnect = (await entries()).filter(
    (entry) => entry.home === accountHome && (entry.event === "logout" || entry.event === "authenticate"),
  );
  report.reconnect = {
    logoutFirst: reconnect[0]?.event === "logout" && reconnect[1]?.methodId === "oauth-personal",
    agentProcessStopped: !runtime.runsOnOwnProcess(agent.id),
    accountState: accountRows(runtime)?.[1]?.state,
  };
  assert.ok(report.reconnect.logoutFirst);
  assert.ok(report.reconnect.agentProcessStopped);
  assert.equal(report.reconnect.accountState, "connected");
  assert.deepEqual(pageOpened, [GOOGLE_PAGE_WITH_CHOOSER, GOOGLE_PAGE_WITH_CHOOSER]);

  const startsBeforeUsage = (await entries()).filter((entry) => entry.event === "start").length;
  const idleReading = await runCauseEffect(runtime.accountUsage());
  report.idleUsage = {
    processesStarted: (await entries()).filter((entry) => entry.event === "start").length - startsBeforeUsage,
  };
  assert.equal(report.idleUsage.processesStarted, 0);

  await writeFile(resetIn, "0");
  const nearReset = idleReading.limits.find((limit) => limit.accountId === account.id)?.secondary?.resetsAt;
  assert.ok(
    nearReset && nearReset * 1_000 < Date.parse(FAR_RESET),
    "the idle account keeps a reading with a near reset",
  );
  await new Promise((resolve) => setTimeout(resolve, Math.max(0, nearReset * 1_000 - Date.now() + 1)));
  const beforeReset = await entries();
  const afterReset = await runCauseEffect(runtime.accountUsage());
  const afterEntries = await entries();
  const count = (list: LogEntry[], event: string) => list.filter((entry) => entry.event === event).length;
  report.idleReset = {
    resetPassed: nearReset * 1_000 <= Date.now(),
    usageReads: count(afterEntries, "usage") - count(beforeReset, "usage"),
    processesStarted: count(afterEntries, "start") - count(beforeReset, "start"),
    freshReading:
      afterReset.limits.find((limit) => limit.accountId === account.id)?.secondary?.resetsAt ===
      Date.parse(FAR_RESET) / 1_000,
  };
  assert.ok(report.idleReset.resetPassed);
  assert.equal(report.idleReset.usageReads, 1, "an idle account reads its usage again after a window reset");
  assert.equal(report.idleReset.processesStarted, 0, "the read starts no agent process");
  assert.ok(report.idleReset.freshReading, "the ring shows the new reading, not the expired one");

  await runCauseEffect(runtime.removeProviderAccount("antigravity", account.id));
  report.remove = { folderLeft: await exists(accountHome), rows: accountRows(runtime)?.length ?? 0 };
  assert.equal(report.remove.folderLeft, false);
  assert.equal(report.remove.rows, 1);

  await rm(log, { force: true });
  await runCauseEffect(runtime.signInProviderAccountOnHost("antigravity", null, openPage));
  report.signInAgain = {
    googleRequests: [...googleRequests],
    stored: store.list("antigravity").length,
    accountState: accountRows(runtime)?.[1]?.state,
  };
  assert.deepEqual(report.signInAgain.googleRequests, [], "the sign-in check sends nothing to Google");
  assert.equal(report.signInAgain.stored, 1);
  assert.equal(report.signInAgain.accountState, "connected");

  const [readAccount] = store.list("antigravity");
  process.env.FAKE_AGY_NO_USAGE = "1";
  await runCauseEffect(runtime.signInProviderAccountOnHost("antigravity", null, openPage));
  delete process.env.FAKE_AGY_NO_USAGE;
  const unread = store.list("antigravity").find((stored) => stored.id !== readAccount?.id);
  assert.ok(readAccount && unread);
  const unreadUsage = await runCauseEffect(runtime.accountUsage());
  report.unreadAccount = {
    accountState: accountRows(runtime)?.find((row) => row.id === unread.id)?.state,
    limit: unreadUsage.limits.find((limit) => limit.accountId === unread.id) ?? null,
    otherReading: unreadUsage.limits.some(
      (limit) => limit.accountId === readAccount.id && (limit.primary || limit.secondary),
    ),
  };
  assert.equal(report.unreadAccount.accountState, "connected");
  assert.deepEqual(
    report.unreadAccount.limit,
    { id: "antigravity", accountId: unread.id, primary: null, secondary: null, readFailed: true },
    "a connected account with no usage reading stays in Usage as not read",
  );
  assert.ok(report.unreadAccount.otherReading, "the other account keeps its reading");

  report.firstAccountTokens = {
    legacyUnchanged: (await readFile(join(defaultData, LEGACY_TOKEN_FILE), "utf8")) === defaultLegacy,
    importedUnchanged: (await readFile(join(defaultData, TOKEN_FILE), "utf8")) === imported,
  };
  assert.ok(report.firstAccountTokens.legacyUnchanged);
  assert.ok(report.firstAccountTokens.importedUnchanged);
  await stop(runtime);
  runtime = undefined;

  await rm(join(defaultData, TOKEN_FILE));
  await rm(log, { force: true });
  runtime = createRuntime(await cli("1.5.4"), store);
  await runCauseEffect(runtime.ensureProvider("antigravity"));
  const restart = (await entries()).find((entry) => entry.event === "start" && entry.home === defaultHome);
  report.noSecondImport = {
    tokenAtStart: restart?.tokenAtStart,
    tokenFile: await exists(join(defaultData, TOKEN_FILE)),
    legacyUnchanged: (await readFile(join(defaultData, LEGACY_TOKEN_FILE), "utf8")) === defaultLegacy,
  };
  assert.equal(report.noSecondImport.tokenAtStart, false, "the process started");
  assert.equal(report.noSecondImport.tokenFile, false, "no second copy");
  assert.ok(report.noSecondImport.legacyUnchanged);
  await stop(runtime);
  runtime = undefined;

  const keyHome = join(root, "key-gemini");
  const keyData = join(keyHome, "antigravity-acp");
  const keyLegacy = await legacyFolder(keyData, "not-a-google-sign-in", "gemini-api-key");
  process.env.GEMINI_HOME = keyHome;
  await rm(log, { force: true });
  runtime = createRuntime(await cli("1.5.4"), store);
  await runCauseEffect(runtime.ensureProvider("antigravity"));
  report.otherSignIn = {
    tokenFile: await exists(join(keyData, TOKEN_FILE)),
    marker: await exists(join(keyData, MARKER)),
    legacyUnchanged: (await readFile(join(keyData, LEGACY_TOKEN_FILE), "utf8")) === keyLegacy,
    started: (await entries()).some((entry) => entry.event === "start" && startedIn(entry, keyHome)),
  };
  assert.ok(report.otherSignIn.started, "a process started in the folder");
  assert.equal(report.otherSignIn.tokenFile, false, "another sign-in is not copied");
  assert.equal(report.otherSignIn.marker, false);
  assert.ok(report.otherSignIn.legacyUnchanged);
  await stop(runtime);
  runtime = undefined;

  const sameHome = join(root, "same-gemini");
  const sameData = join(sameHome, "antigravity-acp");
  const ownToken = (email: string) =>
    JSON.stringify({
      token: { access_token: "own", token_type: "Bearer", refresh_token: "own", expiry: "2099-01-01T00:00:00Z" },
      auth_method: "consumer",
      id_token_email: email,
    });
  await mkdir(sameData, { recursive: true });
  await writeFile(join(sameData, MARKER), "");
  await writeFile(join(sameData, TOKEN_FILE), ownToken(""), { mode: 0o600 });
  process.env.GEMINI_HOME = sameHome;
  process.env.FAKE_AGY_EMAIL = SAME_EMAIL;
  const sameStore = new ProviderAccountStore(join(root, "same-accounts.json"), join(root, "same-accounts"));
  await runCauseEffect(sameStore.load());
  runtime = createRuntime(await cli("1.5.4"), sameStore, null);
  await runCauseEffect(runtime.ensureProvider("antigravity"));
  const ownEmailAtStart = accountRows(runtime)?.[0]?.email ?? null;
  await writeFile(join(sameData, TOKEN_FILE), ownToken(SAME_EMAIL), { mode: 0o600 });
  const sameExit = await Effect.runPromiseExit(runtime.signInProviderAccountOnHost("antigravity", null, openPage));
  delete process.env.FAKE_AGY_EMAIL;
  const sameError = Exit.isFailure(sameExit) ? Cause.squash(sameExit.cause) : null;
  report.sameLogin = {
    ownEmailAtStart,
    error: sameError instanceof Error && sameError.cause instanceof Error ? sameError.cause.message : "",
    stored: sameStore.list("antigravity").length,
    rows: accountRows(runtime)?.length ?? 0,
  };
  assert.equal(report.sameLogin.ownEmailAtStart, null, "the first account had no email when Gemini started");
  assert.equal(report.sameLogin.error, sourceText("error.provider.accountAlreadyAdded", { provider: "Gemini" }));
  assert.equal(report.sameLogin.stored, 0, "the second sign-in with the same Google account is not kept");
  assert.equal(report.sameLogin.rows, 1);

  await rm(log, { force: true });
  const refusedExit = await Effect.runPromiseExit(runtime.connectProviderAccountKey("antigravity", null, REFUSED_KEY));
  const refusedError = Exit.isFailure(refusedExit) ? Cause.squash(refusedExit.cause) : null;
  const storedAfterRefused = sameStore.list("antigravity").length;
  await runCauseEffect(runtime.connectProviderAccountKey("antigravity", null, ACCOUNT_KEY));
  const [keyAccount] = sameStore.list("antigravity");
  assert.ok(keyAccount, "the key account is saved");
  const keyAccountHome = sameStore.home(keyAccount);
  const keyEntries = await entries();
  const keyAccountProcesses = keyEntries.filter((entry) => entry.event === "start" && entry.home === keyAccountHome);
  const keyAccountRow = accountRows(runtime)?.find((row) => row.id === keyAccount.id);
  await runCauseEffect(runtime.removeProviderAccount("antigravity", keyAccount.id));
  report.keyAccount = {
    refused: refusedError instanceof Error && refusedError.cause instanceof Error ? refusedError.cause.message : "",
    storedAfterRefused,
    row: keyAccountRow,
    accountProcesses: keyAccountProcesses.length,
    accountProcessesWithKey: keyAccountProcesses.filter((entry) => entry.key === ACCOUNT_KEY).length,
    keyAuthenticate: keyEntries.some(
      (entry) => entry.home === keyAccountHome && entry.event === "authenticate" && entry.methodId === "gemini-api-key",
    ),
    firstAccountKeys: keyEntries.filter((entry) => entry.home === sameHome).map((entry) => entry.key),
    usageReads: keyEntries.filter((entry) => entry.event === "usage").length,
    keyChecks: [...keyChecks],
    removed: { key: accountKeys.get(`antigravity:${keyAccount.id}`) ?? null, rows: accountRows(runtime)?.length ?? 0 },
  };
  assert.equal(report.keyAccount.refused, sourceText("error.provider.accountKeyRefused", { provider: "Gemini" }));
  assert.equal(report.keyAccount.storedAfterRefused, 0, "a refused key leaves no account");
  assert.equal(report.keyAccount.row?.state, "connected");
  assert.equal(report.keyAccount.row?.usesApiKey, true, "the row shows that the account uses an API key");
  assert.ok(report.keyAccount.accountProcesses > 0, "the account check started Gemini in the account folder");
  assert.equal(report.keyAccount.accountProcessesWithKey, report.keyAccount.accountProcesses);
  assert.ok(report.keyAccount.keyAuthenticate, "the account signs in with its key");
  assert.ok(
    report.keyAccount.firstAccountKeys.every((key) => key === null),
    "the first account does not get the key of the key account",
  );
  assert.equal(report.keyAccount.usageReads, 0, "a key account does not read the plan usage");
  assert.deepEqual(report.keyAccount.keyChecks, ["other", "good"]);
  assert.deepEqual(report.keyAccount.removed, { key: null, rows: 1 });

  const googleRefusal = "Account ineligible: This account is not eligible for Antigravity.";
  process.env.FAKE_AGY_INELIGIBLE = googleRefusal;
  await Effect.runPromiseExit(runtime.signInProviderAccountOnHost("antigravity", null, openPage));
  const [firstRefused] = sameStore.list("antigravity");
  const ineligibleExit = await Effect.runPromiseExit(
    runtime.signInProviderAccountOnHost("antigravity", null, openPage),
  );
  delete process.env.FAKE_AGY_INELIGIBLE;
  const ineligibleError = Exit.isFailure(ineligibleExit) ? Cause.squash(ineligibleExit.cause) : null;
  const [ineligibleAccount] = sameStore.list("antigravity");
  const ineligibleRow = accountRows(runtime)?.find((row) => row.id === ineligibleAccount?.id);
  const ineligibleText = sourceText("error.provider.geminiAccountRefused", {
    reason: sourceText("error.provider.acpSignInFailedReason", { reason: googleRefusal }),
  });
  report.ineligible = {
    error:
      ineligibleError instanceof Error && ineligibleError.cause instanceof Error ? ineligibleError.cause.message : "",
    stored: sameStore.list("antigravity").length,
    replacedFirst: firstRefused !== undefined && firstRefused.id !== ineligibleAccount?.id,
    state: ineligibleRow?.state ?? null,
    message: ineligibleRow?.message ?? null,
  };
  assert.equal(report.ineligible.error, ineligibleText, "the host sign-in reports the plain Google refusal");
  assert.equal(report.ineligible.stored, 1, "only the newest account that Google refuses stays in the list");
  assert.ok(report.ineligible.replacedFirst, "the second refusal replaces the first refused row");
  assert.equal(report.ineligible.state, "error");
  assert.equal(report.ineligible.message, ineligibleText, "the account row keeps the reason");
  if (ineligibleAccount) await runCauseEffect(runtime.removeProviderAccount("antigravity", ineligibleAccount.id));

  report.passed = true;
} finally {
  if (runtime) await stop(runtime);
  for (const [name, value] of Object.entries(savedEnvironment)) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  database.close();
}
process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
