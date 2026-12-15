import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { ProviderAccountStatus } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Cause, Effect, Exit, Scope } from "effect";
import { ProviderAccountStore } from "../src/backend/agent/provider-account-store";
import { ProviderAccounts, type ProviderAccountsHost } from "../src/backend/agent/provider-accounts";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { decodeAccountReadResult } from "../src/backend/protocol";
import { BUILT_IN_PROVIDER_DRIVERS, NO_PROVIDER_CREDENTIALS } from "../src/backend/provider-drivers";
import { ProviderCredentialStore } from "../src/main/provider-credential-store";
import { readJsonl } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/claude-key-accounts-e2e");
const GOOD_KEY = "sk-ant-e2e-good-41c7d2";
const SECOND_GOOD_KEY = "sk-ant-e2e-second-9e10aa";
const BAD_KEY = "sk-ant-e2e-refused-77f0";
const SETTINGS_KEY = "sk-ant-e2e-provider-settings-5b21";
const SAVED_KEY = "sk-ant-e2e-saved-provider-key-3d90";
const PLAN_TOKEN = "sk-ant-oat01-e2e-plan-6c3f";
const REFUSED_PLAN_TOKEN = "sk-ant-oat01-e2e-refused-2b8e";
const VERSION = "2.1.310";

const root = await mkdtemp(join(tmpdir(), "openbot-claude-key-accounts-"));
const executable = join(root, "claude.cjs");
const log = join(root, "claude.jsonl");
const credentialPath = join(root, "profile", "provider-credentials.json");
delete process.env.ANTHROPIC_API_KEY;
delete process.env.ANTHROPIC_AUTH_TOKEN;
process.env.CLAUDE_CONFIG_DIR = join(root, "own-sign-in");
process.env.FAKE_CLAUDE_LOG = log;

const FAKE_CLAUDE = `#!${process.execPath}
const fs = require("node:fs");
const key = process.env.ANTHROPIC_API_KEY;
const planToken = process.env.CLAUDE_CODE_OAUTH_TOKEN;
const known = ${JSON.stringify({ [GOOD_KEY]: "good", [SECOND_GOOD_KEY]: "second", [SETTINGS_KEY]: "settings", [SAVED_KEY]: "saved", [PLAN_TOKEN]: "plan" })};
fs.appendFileSync(process.env.FAKE_CLAUDE_LOG, JSON.stringify({
  args: process.argv.slice(2, 5),
  configDir: process.env.CLAUDE_CONFIG_DIR ?? null,
  key: key === undefined ? "absent" : known[key] ?? "other",
  authToken: process.env.ANTHROPIC_AUTH_TOKEN === undefined ? "absent" : "present",
  planToken: planToken === undefined ? "absent" : known[planToken] ?? "other",
}) + String.fromCharCode(10));
if (process.argv.includes("--version")) { process.stdout.write("${VERSION} (Claude Code)\\n"); process.exit(0); }
if (process.argv.slice(2).join(" ") === "auth status --json") {
  process.stdout.write(JSON.stringify(key
    ? { loggedIn: true, authMethod: "api_key", apiProvider: "firstParty", apiKeySource: "ANTHROPIC_API_KEY" }
    : planToken
      ? { loggedIn: true, authMethod: "oauth_token", apiProvider: "firstParty" }
      : { loggedIn: false, authMethod: "none", apiProvider: "firstParty" }));
  process.exit(0);
}
if (process.argv.slice(2).join(" ") === "auth logout") process.exit(0);
process.exit(2);
`;

interface Start {
  args: string[];
  configDir: string | null;
  key: "absent" | "good" | "second" | "settings" | "saved" | "other";
  authToken: "absent" | "present";
  planToken: "absent" | "plan" | "other";
}

const accepted = new Set([GOOD_KEY, SECOND_GOOD_KEY, PLAN_TOKEN]);
let serverError = false;
const checks: string[] = [];
const anthropic = createServer((request, response) => {
  const bearer = String(request.headers.authorization ?? "").replace(/^Bearer /, "");
  const key =
    request.headers["anthropic-beta"] === "oauth-2025-04-20" && bearer.startsWith("sk-ant-oat")
      ? bearer
      : String(request.headers["x-api-key"] ?? "").replace(/^sk-ant-oat.*/, "");
  checks.push(
    `${request.method} ${request.url} ${accepted.has(key) ? "good" : "other"} ${request.headers["anthropic-version"]}`,
  );
  request.resume();
  if (request.method !== "GET" || !request.url?.startsWith("/v1/models")) response.writeHead(404).end();
  else if (serverError) response.writeHead(503).end();
  else if (accepted.has(key)) response.writeHead(200, { "Content-Type": "application/json" }).end('{"data":[]}');
  else response.writeHead(401).end();
});
await new Promise<void>((listening) => anthropic.listen(0, "127.0.0.1", listening));
const address = anthropic.address();
assert.ok(address && typeof address === "object", "the fake of Anthropic did not get a port");
process.env.ANTHROPIC_BASE_URL = "http://127.0.0.1:9/";
const PROVIDER_VARIABLES = {
  ANTHROPIC_API_KEY: SETTINGS_KEY,
  ANTHROPIC_AUTH_TOKEN: "e2e-provider-settings-token-5b21",
  ANTHROPIC_BASE_URL: `http://127.0.0.1:${address.port}/`,
};

const cipher = {
  encrypt: (value: string) => Buffer.from([...Buffer.from(value, "utf8")].map((byte) => byte ^ 0x5a)),
  decrypt: (value: Buffer) => Buffer.from([...value].map((byte) => byte ^ 0x5a)).toString("utf8"),
};

const driver = BUILT_IN_PROVIDER_DRIVERS.find((item) => item.id === "claude");
assert.ok(driver, "no Claude driver");
const claude = driver;
const scope = Scope.makeUnsafe();
const environments: Readonly<Record<string, string>>[] = [];
const usageReads: string[] = [];
let planUsage = false;

function unused(name: string) {
  return () => {
    throw new Error(`unexpected call: ${name}`);
  };
}

function host(credentials: ProviderCredentialStore): ProviderAccountsHost {
  return {
    scope: () => scope,
    cli: () => ({ executable, version: VERSION }),
    defaultLogin: () => null,
    apiKey: () => null,
    accountKey: (provider, accountId) => credentials.accountKey(provider, accountId),
    saveAccountKey: (provider, accountId, key) =>
      credentials.setAccountKey(provider, accountId, key).pipe(Effect.orDie),
    defaultUsesApiKey: () => false,
    signInTemp: () => undefined,
    signInVariables: () => ({}),
    providerVariables: () => PROVIDER_VARIABLES,
    authenticate: (_provider, cli, accountEnvironment) =>
      Effect.gen(function* () {
        environments.push(accountEnvironment);
        const client = claude.createClient(cli, 5_000, {
          ...NO_PROVIDER_CREDENTIALS,
          accountEnvironment,
          providerEnvironment: () => PROVIDER_VARIABLES,
        });
        client.start();
        const read = yield* client.request("account/read", {}, decodeAccountReadResult).pipe(Effect.orDie);
        if (!read.account) {
          yield* client.stop().pipe(Effect.ignore);
          return yield* Effect.die(new Error("Claude did not sign in with the key."));
        }
        return { client, account: read.account };
      }),
    stopClient: (client) => client.stop().pipe(Effect.ignore),
    agentClient: () => null,
    isAccountBusy: () => false,
    stopAgentClients: () => Effect.void,
    readUsage: () =>
      Effect.suspend(() => {
        usageReads.push(planUsage ? "plan" : "read");
        return planUsage ? Effect.succeed({ limits: [] }) : Effect.die(new Error("A key account read the plan usage."));
      }),
    readModels: () => Effect.succeed(null),
    resetCredits: () => undefined,
    consumeUsageReset: unused("consumeUsageReset"),
    changed: () => {},
    usageChanged: () => {},
    redact: (text) => text,
  };
}

async function failureOf(effect: Effect.Effect<unknown, { readonly cause: unknown }>): Promise<string | null> {
  const exit = await Effect.runPromiseExit(effect);
  if (Exit.isSuccess(exit)) return null;
  const error = Cause.squash(exit.cause);
  const cause = error instanceof Error && error.cause instanceof Error ? error.cause : error;
  return cause instanceof Error ? cause.message : String(cause);
}

function row(accounts: ProviderAccounts, accountId: string): ProviderAccountStatus | undefined {
  return accounts.rows("claude", null, null)?.find((candidate) => candidate.id === accountId);
}

async function rowState(accounts: ProviderAccounts, accountId: string, state: string): Promise<ProviderAccountStatus> {
  const deadline = Date.now() + 15_000;
  for (;;) {
    const current = row(accounts, accountId);
    if (current?.state === state) return current;
    assert.ok(Date.now() < deadline, `the account did not get the state ${state}: ${JSON.stringify(current)}`);
    await new Promise((later) => setTimeout(later, 10));
  }
}

const starts = () => readJsonl<Start>(log);

interface Report {
  result?: "pass" | "fail";
  error?: string;
  refusedKey?: { error: string | null; accounts: number; keyStarts: number };
  unreachable?: { error: string | null; accounts: number };
  accepted?: { row: ProviderAccountStatus | undefined; environmentKeys: string[]; starts: Start[] };
  storage?: { keyInCredentialFile: boolean; keyInAccountList: boolean; entry: string[] };
  browserSignIn?: { reconnect: string | null; opened: string[] };
  replaceRefused?: { error: string | null; keyKept: boolean };
  restart?: { usesApiKey: boolean | undefined; state: string };
  revoked?: { state: string; message: string | null };
  newKey?: { state: string; key: boolean };
  removed?: { accounts: number; key: string | null; rows: string[] | undefined; logout: number };
  usageReads?: string[];
  checks?: string[];
  legacyKey?: { key: Start["key"]; authToken: Start["authToken"] };
  refusedPlanToken?: { error: string | null; accounts: number };
  planToken?: {
    usesApiKey: boolean | undefined;
    environmentKeys: string[];
    starts: Start[];
    planAccounts: string[];
    usageReads: string[];
  };
  planTokenRemoved?: { accounts: number; key: string | null };
}

const report: Report = {};
try {
  await mkdir(join(root, "profile"), { recursive: true });
  await writeFile(executable, FAKE_CLAUDE);
  await chmod(executable, 0o755);
  const accountsFile = join(root, "profile", "accounts.json");
  const store = new ProviderAccountStore(accountsFile, join(root, "profile", "accounts"));
  await runCauseEffect(store.load());
  const credentials = new ProviderCredentialStore(credentialPath, cipher);
  assert.equal(await Effect.runPromise(credentials.load()), null);
  let accounts = new ProviderAccounts(store, host(credentials));
  assert.deepEqual(
    accounts.rows("claude", null, null)?.map((candidate) => candidate.id),
    ["default"],
  );

  let seen = (await starts()).length;
  const refused = await failureOf(accounts.connectKey("claude", null, BAD_KEY));
  report.refusedKey = {
    error: refused,
    accounts: store.list("claude").length,
    keyStarts: (await starts()).slice(seen).length,
  };
  assert.deepEqual(report.refusedKey, {
    error: sourceText("error.provider.accountKeyRefused", { provider: "Claude" }),
    accounts: 0,
    keyStarts: 0,
  });

  serverError = true;
  const unreachable = await failureOf(accounts.connectKey("claude", null, GOOD_KEY));
  serverError = false;
  report.unreachable = { error: unreachable, accounts: store.list("claude").length };
  assert.deepEqual(report.unreachable, {
    error: sourceText("error.provider.accountKeyUnreachable", { provider: "Claude" }),
    accounts: 0,
  });

  seen = (await starts()).length;
  await runCauseEffect(accounts.connectKey("claude", null, GOOD_KEY));
  const [account] = store.list("claude");
  assert.ok(account, "the account is saved");
  const added = await rowState(accounts, account.id, "connected");
  const accountStarts = (await starts()).slice(seen);
  const environment = environments.at(-1) ?? {};
  report.accepted = { row: added, environmentKeys: Object.keys(environment).sort(), starts: accountStarts };
  assert.equal(added.usesApiKey, true, "the account shows that it uses an API key");
  assert.equal(added.email, null);
  assert.equal(environment.ANTHROPIC_API_KEY, GOOD_KEY);
  assert.equal(environment.CLAUDE_CONFIG_DIR, store.home(account));
  assert.ok(accountStarts.length > 0, "the account check started Claude");
  for (const start of accountStarts) {
    assert.equal(start.key, "good", "the account key wins over the provider settings key");
    assert.equal(start.authToken, "absent", "the account process does not get the provider settings token");
    assert.equal(start.configDir, store.home(account), "the account process uses its own folder");
  }

  const credentialFile = await readFile(credentialPath, "utf8");
  const accountFile = await readFile(accountsFile, "utf8");
  report.storage = {
    keyInCredentialFile: credentialFile.includes(GOOD_KEY),
    keyInAccountList: accountFile.includes(GOOD_KEY),
    entry: Object.keys(JSON.parse(credentialFile).credentials),
  };
  assert.deepEqual(report.storage, {
    keyInCredentialFile: false,
    keyInAccountList: false,
    entry: [`claude:${account.id}`],
  });

  const opened: string[] = [];
  report.browserSignIn = {
    reconnect: await failureOf(accounts.connect("claude", account.id, async (url) => void opened.push(url), true)),
    opened,
  };
  assert.deepEqual(report.browserSignIn, {
    reconnect: sourceText("error.provider.accountUsesKey", { provider: "Claude" }),
    opened: [],
  });

  const replaceRefused = await failureOf(accounts.connectKey("claude", account.id, BAD_KEY));
  await rowState(accounts, account.id, "connected");
  report.replaceRefused = {
    error: replaceRefused,
    keyKept: credentials.accountKey("claude", account.id) === GOOD_KEY,
  };
  assert.deepEqual(report.replaceRefused, {
    error: sourceText("error.provider.accountKeyRefused", { provider: "Claude" }),
    keyKept: true,
  });

  const restartedStore = new ProviderAccountStore(accountsFile, join(root, "profile", "accounts"));
  await runCauseEffect(restartedStore.load());
  const restartedCredentials = new ProviderCredentialStore(credentialPath, cipher);
  assert.equal(await Effect.runPromise(restartedCredentials.load()), null);
  accounts = new ProviderAccounts(restartedStore, host(restartedCredentials));
  const beforeCheck = row(accounts, account.id)?.usesApiKey;
  await runCauseEffect(accounts.checkAll("claude"));
  report.restart = { usesApiKey: beforeCheck, state: (await rowState(accounts, account.id, "connected")).state };
  assert.equal(beforeCheck, true, "the account is a key account at once after a restart");

  accepted.delete(GOOD_KEY);
  accounts = new ProviderAccounts(restartedStore, host(restartedCredentials));
  await runCauseEffect(accounts.checkAll("claude"));
  const signedOut = await rowState(accounts, account.id, "signed-out");
  report.revoked = { state: signedOut.state, message: signedOut.message };
  assert.equal(signedOut.message, sourceText("error.provider.accountKeySignedOut", { provider: "Claude" }));

  seen = (await starts()).length;
  await runCauseEffect(accounts.connectKey("claude", account.id, SECOND_GOOD_KEY));
  report.newKey = {
    state: (await rowState(accounts, account.id, "connected")).state,
    key: restartedCredentials.accountKey("claude", account.id) === SECOND_GOOD_KEY,
  };
  assert.deepEqual(report.newKey, { state: "connected", key: true });
  assert.ok((await starts()).slice(seen).every((start) => start.key === "second"));

  seen = (await starts()).length;
  await runCauseEffect(accounts.remove("claude", account.id));
  report.removed = {
    accounts: restartedStore.list("claude").length,
    key: restartedCredentials.accountKey("claude", account.id),
    rows: accounts.rows("claude", null, null)?.map((candidate) => candidate.id),
    logout: (await starts()).slice(seen).filter((start) => start.args[0] === "auth").length,
  };
  assert.deepEqual(report.removed, { accounts: 0, key: null, rows: ["default"], logout: 0 });

  seen = (await starts()).length;
  const legacy = claude.createClient({ executable, version: VERSION }, 5_000, {
    ...NO_PROVIDER_CREDENTIALS,
    apiKey: (provider) => (provider === "claude" ? SAVED_KEY : null),
    accountEnvironment: { CLAUDE_CONFIG_DIR: join(root, "legacy-key"), ANTHROPIC_API_KEY: SAVED_KEY },
    providerEnvironment: () => PROVIDER_VARIABLES,
  });
  legacy.start();
  await runCauseEffect(legacy.request("account/read", {}, decodeAccountReadResult).pipe(Effect.orDie));
  await Effect.runPromise(legacy.stop().pipe(Effect.ignore));
  const legacyStart = (await starts()).slice(seen).find((start) => start.args[0] === "auth");
  assert.ok(legacyStart, "the legacy key account started Claude");
  report.legacyKey = { key: legacyStart.key, authToken: legacyStart.authToken };
  assert.deepEqual(
    report.legacyKey,
    { key: "settings", authToken: "present" },
    "the provider settings still win over the saved provider key",
  );

  report.usageReads = [...usageReads];
  assert.deepEqual(usageReads, [], "a key account does not read the plan usage");

  planUsage = true;
  report.refusedPlanToken = {
    error: await failureOf(accounts.connectKey("claude", null, REFUSED_PLAN_TOKEN)),
    accounts: restartedStore.list("claude").length,
  };
  assert.deepEqual(report.refusedPlanToken, {
    error: sourceText("error.provider.accountKeyRefused", { provider: "Claude" }),
    accounts: 0,
  });

  seen = (await starts()).length;
  await runCauseEffect(accounts.connectKey("claude", null, PLAN_TOKEN));
  const [tokenAccount] = restartedStore.list("claude");
  assert.ok(tokenAccount, "the subscription token account is saved");
  const tokenRow = await rowState(accounts, tokenAccount.id, "connected");
  const tokenEnvironment = environments.at(-1) ?? {};
  const tokenStarts = (await starts()).slice(seen);
  report.planToken = {
    usesApiKey: tokenRow.usesApiKey,
    environmentKeys: Object.keys(tokenEnvironment).sort(),
    starts: tokenStarts,
    planAccounts: accounts.planAccounts("claude"),
    usageReads: [...usageReads],
  };
  assert.notEqual(tokenRow.usesApiKey, true, "a subscription token account is a plan account");
  assert.equal(tokenEnvironment.CLAUDE_CODE_OAUTH_TOKEN, PLAN_TOKEN);
  assert.equal(tokenEnvironment.ANTHROPIC_API_KEY, undefined);
  assert.equal(tokenEnvironment.CLAUDE_CONFIG_DIR, restartedStore.home(tokenAccount));
  assert.ok(tokenStarts.length > 0, "the subscription token check started Claude");
  for (const start of tokenStarts) {
    assert.equal(start.planToken, "plan", "the account process gets the subscription token");
    assert.equal(start.key, "absent", "the provider settings key does not win over the subscription token");
    assert.equal(start.authToken, "absent", "the provider settings token does not win over the subscription token");
    assert.equal(start.configDir, restartedStore.home(tokenAccount));
  }
  assert.deepEqual(report.planToken.planAccounts, [tokenAccount.id], "the token account joins the account pool");
  assert.ok(report.planToken.usageReads.includes("plan"), "the token account reads the plan usage");
  assert.equal((await readFile(accountsFile, "utf8")).includes(PLAN_TOKEN), false);

  await runCauseEffect(accounts.remove("claude", tokenAccount.id));
  report.planTokenRemoved = {
    accounts: restartedStore.list("claude").length,
    key: restartedCredentials.accountKey("claude", tokenAccount.id),
  };
  assert.deepEqual(report.planTokenRemoved, { accounts: 0, key: null });
  report.checks = checks;
  assert.ok(
    checks.every((check) => check.startsWith("GET /v1/models?limit=1 ") && check.endsWith(" 2023-06-01")),
    "the key check asks the Anthropic models list",
  );
  report.result = "pass";
} catch (error) {
  report.result = "fail";
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await Effect.runPromise(Scope.close(scope, Exit.void));
  await new Promise((closed) => anthropic.close(closed));
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}
process.stdout.write(`${report.result === "pass" ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
