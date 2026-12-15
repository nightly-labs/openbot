import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chmod, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { CLAUDE_API_KEY_ACCOUNT_ID } from "@openbot/contracts/team-protocol/claude-api-key-v1";
import { Effect } from "effect";
import { ProviderAccountStore } from "../src/backend/agent/provider-account-store";
import { ProviderAccounts, type ProviderAccountsHost } from "../src/backend/agent/provider-accounts";
import { forgetClaudePlanSignIns } from "../src/backend/claude-plan-sign-in";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { CLAUDE_API_KEY_ACCOUNT_TYPE, CLAUDE_PLAN_SIGN_IN_LOST_ACCOUNT_TYPE } from "../src/backend/protocol";
import { BUILT_IN_PROVIDER_DRIVERS, NO_PROVIDER_CREDENTIALS } from "../src/backend/provider-drivers";
import { ProviderAccountsHost as PeerAccountsHost } from "../src/main/provider-accounts-host";
import { completeLines } from "./complete-lines";

const OUT = resolve(import.meta.dirname, "../.openbot-build/claude-api-key-e2e");
const KEY = "sk-ant-e2e-0f3c9a71";
const root = await mkdtemp(join(tmpdir(), "openbot-claude-api-key-"));
const executable = join(root, "claude.cjs");
const logPath = join(root, "claude.jsonl");
delete process.env.ANTHROPIC_API_KEY;
process.env.CLAUDE_CONFIG_DIR = join(root, "own-sign-in");
process.env.FAKE_CLAUDE_LOG = logPath;

const FAKE_CLAUDE = `#!${process.execPath}
const fs = require("node:fs");
const NL = String.fromCharCode(10);
const key = process.env.ANTHROPIC_API_KEY;
fs.appendFileSync(process.env.FAKE_CLAUDE_LOG, JSON.stringify({
  args: process.argv.slice(2).slice(0, 3),
  configDir: process.env.CLAUDE_CONFIG_DIR ?? null,
  key: key === undefined ? "absent" : key === ${JSON.stringify(KEY)} ? "saved" : "other",
}) + NL);
if (process.argv.includes("--version")) { process.stdout.write("2.1.310 (Claude Code)" + NL); process.exit(0); }
if (process.argv.slice(2).join(" ") === "auth status --json") {
  process.stdout.write(JSON.stringify(key
    ? { loggedIn: true, authMethod: "api_key", apiProvider: "firstParty", apiKeySource: "ANTHROPIC_API_KEY" }
    : process.env.FAKE_CLAUDE_SIGNED_OUT === "1"
      ? { loggedIn: false, authMethod: "none", apiProvider: "firstParty" }
      : { loggedIn: true, authMethod: "claude.ai", apiProvider: "firstParty", email: "owner@example.invalid", orgId: "org-owner", subscriptionType: "max" }));
  process.exit(0);
}
process.exit(2);
`;

interface LogEntry {
  readonly args: readonly string[];
  readonly configDir: string | null;
  readonly key: "absent" | "saved" | "other";
}

function readLog(): LogEntry[] {
  let text = "";
  try {
    text = readFileSync(logPath, "utf8");
  } catch {
    return [];
  }
  return completeLines(text)
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

const driver = BUILT_IN_PROVIDER_DRIVERS.find((item) => item.id === "claude");
assert.ok(driver, "no Claude driver");
const claudeDriver = driver;

interface CaseResult {
  readonly name: string;
  readonly account: unknown;
  readonly starts: readonly LogEntry[];
  readonly turnRefusal?: string | null;
}

async function runCase(
  name: string,
  apiKey: string | null,
  options: {
    accountEnvironment?: Readonly<Record<string, string>>;
    signedOut?: boolean;
    providerStateDirectory?: string;
    tryTurn?: boolean;
  } = {},
): Promise<CaseResult> {
  const { accountEnvironment, signedOut = false, providerStateDirectory, tryTurn = false } = options;
  if (signedOut) process.env.FAKE_CLAUDE_SIGNED_OUT = "1";
  else delete process.env.FAKE_CLAUDE_SIGNED_OUT;
  const before = readLog().length;
  const client = claudeDriver.createClient({ executable, version: "2.1.310" }, 5_000, {
    ...NO_PROVIDER_CREDENTIALS,
    apiKey: (provider) => (provider === "claude" ? apiKey : null),
    ...(accountEnvironment ? { accountEnvironment } : {}),
    ...(providerStateDirectory ? { providerStateDirectory } : {}),
  });
  client.start();
  try {
    const account = await runCauseEffect(client.request("account/read", {}, (value) => value));
    await runCauseEffect(Effect.ignore(client.request("model/list", {}, (value) => value, 5_000)));
    const starts = readLog().slice(before);
    assert.ok(
      starts.some((entry) => entry.args[0] !== "auth"),
      `${name}: the model probe started no Claude process`,
    );
    if (!tryTurn) return { name, account, starts };
    const turnRefusal = await runCauseEffect(
      client
        .request("turn/start", { threadId: "e2e-thread", input: [] }, (value) => value)
        .pipe(
          Effect.match({
            onFailure: (failure) => (failure.cause instanceof Error ? failure.cause.message : String(failure.cause)),
            onSuccess: () => null,
          }),
        ),
    );
    return { name, account, starts, turnRefusal };
  } finally {
    await runCauseEffect(client.stop());
  }
}

function unused(name: string) {
  return () => {
    throw new Error(`unexpected call: ${name}`);
  };
}

function accountsHost(
  key: Pick<ProviderAccountsHost, "apiKey" | "defaultUsesApiKey" | "defaultSignedOut">,
): ProviderAccountsHost {
  return {
    ...key,
    accountKey: () => null,
    saveAccountKey: unused("saveAccountKey"),
    scope: unused("scope"),
    cli: () => ({ executable, version: "2.1.310" }),
    defaultLogin: () => null,
    signInTemp: () => undefined,
    signInVariables: () => ({}),
    authenticate: unused("authenticate"),
    stopClient: unused("stopClient"),
    agentClient: () => null,
    isAccountBusy: () => false,
    stopAgentClients: unused("stopAgentClients"),
    readUsage: unused("readUsage"),
    readModels: unused("readModels"),
    resetCredits: () => undefined,
    consumeUsageReset: unused("consumeUsageReset"),
    changed: () => {},
    usageChanged: () => {},
    redact: (text) => text,
  };
}

const report: {
  cases: CaseResult[];
  keyAccountSignIn?: "refused";
  keyAccountRemoval?: "refused";
  result?: "pass" | "fail";
  error?: string;
} = { cases: [] };
try {
  await writeFile(executable, FAKE_CLAUDE);
  await chmod(executable, 0o755);

  const plan = await runCase("plan-and-key", KEY);
  report.cases.push(plan);
  assert.deepEqual(plan.account, {
    account: { type: "claude", email: "owner@example.invalid", planType: "max", organization: "org-owner" },
    requiresOpenaiAuth: false,
  });
  assert.ok(
    plan.starts.every((entry) => entry.key === "absent"),
    "the own sign-in with a claude.ai login got the key",
  );

  const keyOnly = await runCase("key-only", KEY, { signedOut: true });
  report.cases.push(keyOnly);
  assert.deepEqual(keyOnly.account, {
    account: { type: CLAUDE_API_KEY_ACCOUNT_TYPE, email: null, planType: null, organization: null },
    requiresOpenaiAuth: false,
  });
  const keyOnlyStatus = keyOnly.starts.filter((entry) => entry.args[0] === "auth");
  assert.deepEqual(
    keyOnlyStatus.map((entry) => entry.key),
    ["absent", "saved"],
    "the account check did not try the login first, then the key",
  );
  assert.ok(
    keyOnly.starts.filter((entry) => entry.args[0] !== "auth").every((entry) => entry.key === "saved"),
    "SDK process with no login did not get the key",
  );

  const providerStateDirectory = join(root, "provider-state");
  const remembered = await runCase("plan-remembered", KEY, { providerStateDirectory });
  report.cases.push(remembered);
  assert.deepEqual(remembered.account, plan.account, "the plan sign-in was not read");
  const lostPlan = await runCase("lost-plan-sign-in", KEY, { signedOut: true, providerStateDirectory, tryTurn: true });
  report.cases.push(lostPlan);
  assert.deepEqual(
    lostPlan.account,
    {
      account: { type: CLAUDE_PLAN_SIGN_IN_LOST_ACCOUNT_TYPE, email: null, planType: null, organization: null },
      requiresOpenaiAuth: false,
    },
    "a lost plan sign-in did not keep Claude available as a lost plan sign-in",
  );
  assert.ok(
    lostPlan.starts.filter((entry) => entry.args[0] !== "auth").every((entry) => entry.key === "absent"),
    "a Claude process of the default account got the saved key after a lost plan sign-in",
  );
  assert.equal(
    lostPlan.turnRefusal,
    "Your Claude sign-in expired. Sign in again to continue.",
    "a default-account turn was not refused with the sign-in text after a lost plan sign-in",
  );
  await runCauseEffect(forgetClaudePlanSignIns(providerStateDirectory));
  const signedOutOnPurpose = await runCase("signed-out-on-purpose", KEY, { signedOut: true, providerStateDirectory });
  report.cases.push(signedOutOnPurpose);
  assert.deepEqual(signedOutOnPurpose.account, keyOnly.account, "a sign-out on purpose did not move to the key");
  assert.ok(
    signedOutOnPurpose.starts.filter((entry) => entry.args[0] !== "auth").every((entry) => entry.key === "saved"),
    "a Claude process did not get the key after a sign-out on purpose",
  );

  const none = await runCase("no-key", null);
  report.cases.push(none);
  assert.deepEqual(none.account, {
    account: { type: "claude", email: "owner@example.invalid", planType: "max", organization: "org-owner" },
    requiresOpenaiAuth: false,
  });
  assert.ok(
    none.starts.every((entry) => entry.key === "absent"),
    "key without a saved key",
  );

  let defaultUsesApiKey = false;
  let defaultSignedOut = false;
  const store = new ProviderAccountStore(join(root, "accounts.json"), join(root, "accounts"));
  const accounts = new ProviderAccounts(
    store,
    accountsHost({
      apiKey: () => KEY,
      defaultUsesApiKey: () => defaultUsesApiKey,
      defaultSignedOut: () => defaultSignedOut,
    }),
  );
  const keyAccount = await runCauseEffect(store.ensure("claude", CLAUDE_API_KEY_ACCOUNT_ID));
  const added = await runCauseEffect(store.create("claude"));
  assert.ok(keyAccount && added, "the store made no account");
  const keyHome = store.home(keyAccount);
  const keyCase = await runCase("key-account", KEY, { accountEnvironment: accounts.environment(keyAccount) });
  report.cases.push(keyCase);
  assert.ok(
    keyCase.starts.every((entry) => entry.key === "saved" && entry.configDir === keyHome),
    "the key account did not get the key in its own folder",
  );
  const addedHome = store.home(added);
  const addedCase = await runCase("added-account", KEY, { accountEnvironment: accounts.environment(added) });
  report.cases.push(addedCase);
  assert.ok(
    addedCase.starts.every((entry) => entry.key === "absent" && entry.configDir === addedHome),
    "the added account got the key or another folder",
  );

  const rowIds = () => accounts.rows("claude", null, null)?.map((row) => row.id) ?? [];
  assert.deepEqual(rowIds(), ["default", CLAUDE_API_KEY_ACCOUNT_ID, added.id], "the key account row is missing");
  defaultSignedOut = true;
  assert.deepEqual(
    accounts.rows("claude", null, null)?.map((row) => [row.id, row.state]),
    [
      ["default", "signed-out"],
      [CLAUDE_API_KEY_ACCOUNT_ID, "checking"],
      [added.id, "checking"],
    ],
    "after a lost plan sign-in the default row is not signed out or the key account row is missing",
  );
  assert.equal(
    accounts.connected("claude", "default"),
    false,
    "a default account with a lost plan sign-in is connected",
  );
  defaultSignedOut = false;
  defaultUsesApiKey = true;
  assert.deepEqual(rowIds(), ["default", added.id], "the key account row shows while the own sign-in uses the key");

  const startsBeforeSignIn = readLog().length;
  const refusal = await runCauseEffect(
    accounts
      .connect("claude", CLAUDE_API_KEY_ACCOUNT_ID, async () => {}, true)
      .pipe(Effect.match({ onFailure: (failure) => failure.cause, onSuccess: () => null })),
  );
  assert.ok(
    refusal instanceof Error && refusal.message.includes("saved API key"),
    "a sign-in on the key account was not refused",
  );
  assert.equal(readLog().length, startsBeforeSignIn, "a refused sign-in on the key account started Claude");
  assert.ok(store.get("claude", CLAUDE_API_KEY_ACCOUNT_ID), "a refused sign-in removed the key account");
  report.keyAccountSignIn = "refused";

  const peerAccounts = new PeerAccountsHost({
    service: {
      getStatus: unused("getStatus"),
      getProviderAccountUsage: unused("getProviderAccountUsage"),
      listAgents: unused("listAgents"),
      updateAgent: unused("updateAgent"),
      signInProviderAccountOnHost: unused("signInProviderAccountOnHost"),
      connectProviderAccountKey: unused("connectProviderAccountKey"),
      startProviderAccountCodeLogin: unused("startProviderAccountCodeLogin"),
      submitProviderAccountCodeLogin: unused("submitProviderAccountCodeLogin"),
      providerAccountCodeLoginStatus: unused("providerAccountCodeLoginStatus"),
      cancelProviderAccountSignIn: unused("cancelProviderAccountSignIn"),
      renameProviderAccount: unused("renameProviderAccount"),
      removeProviderAccount: unused("removeProviderAccount"),
      setProviderAccountPool: unused("setProviderAccountPool"),
      setLiveVoiceAccount: unused("setLiveVoiceAccount"),
      liveVoiceAccount: () => null,
    },
    browser: { openPrivate: unused("openPrivate"), privateTab: unused("privateTab"), close: unused("close") },
  });
  const removal = await runCauseEffect(
    peerAccounts
      .remove("claude", CLAUDE_API_KEY_ACCOUNT_ID)
      .pipe(Effect.match({ onFailure: (failure) => failure.cause, onSuccess: () => null })),
  );
  assert.ok(
    removal instanceof Error && removal.message.includes("saved API key"),
    "a peer removal of the key account was not refused",
  );
  report.keyAccountRemoval = "refused";
  report.result = "pass";
} catch (error) {
  report.result = "fail";
  report.error = error instanceof Error ? error.message : String(error);
  throw error;
} finally {
  await rm(root, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
}
process.stdout.write(`PASS claude-api-key-e2e: ${join(OUT, "report.json")}\n`);
