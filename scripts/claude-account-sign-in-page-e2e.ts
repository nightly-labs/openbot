import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { ProviderAccountCodeLoginStart } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Cause, Effect, Exit, Scope } from "effect";
import { ProviderAccountStore } from "../src/backend/agent/provider-account-store";
import {
  ProviderAccountFailed,
  ProviderAccounts,
  type ProviderAccountsHost,
} from "../src/backend/agent/provider-accounts";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { decodeAccountReadResult } from "../src/backend/protocol";
import { BUILT_IN_PROVIDER_DRIVERS, NO_PROVIDER_CREDENTIALS } from "../src/backend/provider-drivers";

const OUT = resolve(import.meta.dirname, "../.openbot-build/claude-account-sign-in-page-e2e");
const VERSION = "2.1.337";
const PAGE = "https://claude.com/cai/oauth/authorize?code=true&state=e2e";

Object.defineProperty(process, "platform", { value: "darwin" });
const root = await mkdtemp(join(tmpdir(), "openbot-claude-sign-in-page-"));
const executable = join(root, "claude.cjs");
process.env.FAKE_CLAUDE_ROOT = root;

const FAKE_CLAUDE = `#!${process.execPath}
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const root = process.env.FAKE_CLAUDE_ROOT;
const args = process.argv.slice(2).join(" ");
const marker = path.join(process.env.CLAUDE_CONFIG_DIR, "signed-in");
if (args === "--version") { process.stdout.write("${VERSION} (Claude Code)\\n"); process.exit(0); }
if (args === "auth status --json") {
  process.stdout.write(JSON.stringify({ loggedIn: fs.existsSync(marker), authMethod: "claude.ai" }));
  process.exit(0);
}
if (args === "auth logout") process.exit(0);
if (args === "auth login --claudeai") {
  const mode = fs.readFileSync(path.join(root, "mode"), "utf8");
  if (mode !== "silent") spawnSync(process.env.BROWSER, [${JSON.stringify(PAGE)}]);
  setInterval(() => {
    if (!fs.existsSync(path.join(root, "approve"))) return;
    if (mode === "browser-fail") process.exit(1);
    fs.mkdirSync(process.env.CLAUDE_CONFIG_DIR, { recursive: true });
    fs.writeFileSync(marker, "yes");
    process.exit(0);
  }, 20);
} else process.exit(2);
`;

const driver = BUILT_IN_PROVIDER_DRIVERS.find((item) => item.id === "claude");
assert.ok(driver, "no Claude driver");
const claude = driver;
const { account: signedIn } = decodeAccountReadResult({
  account: { type: "claudeAi", email: "second@example.com", planType: "max" },
});
assert.ok(signedIn, "the fake account did not decode");
const fakeAccount = signedIn;
const scope = Scope.makeUnsafe();
let openFails = false;
const opened: string[] = [];

function host(): ProviderAccountsHost {
  return {
    scope: () => scope,
    cli: () => ({ executable, version: VERSION }),
    defaultLogin: () => null,
    defaultSignedOut: () => false,
    apiKey: () => null,
    accountKey: () => null,
    saveAccountKey: () => Effect.void,
    defaultUsesApiKey: () => false,
    signInTemp: () => undefined,
    signInVariables: () => ({}),
    providerVariables: () => ({}),
    authenticate: (_provider, cli) =>
      Effect.sync(() => ({
        client: claude.createClient(cli, 5_000, NO_PROVIDER_CREDENTIALS),
        account: fakeAccount,
      })),
    stopClient: () => Effect.void,
    agentClient: () => null,
    isAccountBusy: () => false,
    stopAgentClients: () => Effect.void,
    readUsage: () => Effect.fail(new ProviderAccountFailed({ cause: new Error("The fake reads no usage.") })),
    readModels: () => Effect.succeed(null),
    resetCredits: () => undefined,
    consumeUsageReset: () => {
      throw new Error("unexpected usage reset");
    },
    changed: () => {},
    usageChanged: () => {},
    redact: (text) => text,
  };
}

const openPage = async (url: string) => {
  opened.push(url);
  if (openFails) throw new Error("The default browser did not start.");
};

async function outcome<T>(effect: Effect.Effect<T, { readonly cause: unknown }>) {
  const exit = await Effect.runPromiseExit(effect);
  if (Exit.isSuccess(exit)) return { value: exit.value, error: null };
  const error = Cause.squash(exit.cause);
  const cause = error instanceof Error && error.cause instanceof Error ? error.cause : error;
  return { value: null, error: cause instanceof Error ? cause.message : String(cause) };
}

async function startAccount(accounts: ProviderAccounts, mode: "browser" | "browser-fail" | "silent") {
  await writeFile(join(root, "mode"), mode);
  await rm(join(root, "approve"), { force: true });
  const signIn = await runCauseEffect(accounts.connect("claude", null, openPage, false));
  return signIn;
}

function link(page: ProviderAccountCodeLoginStart | null): string | null {
  return page?.start.kind === "link" ? page.start.verificationUrl : null;
}

interface Report {
  result?: "pass" | "fail";
  error?: string;
  openFailed?: {
    link: string | null;
    accountId: boolean;
    statusWhileWaiting: unknown;
    end: string | null;
    statusAfter: unknown;
  };
  opened?: {
    plainAdd: ProviderAccountCodeLoginStart | null;
    showLink: string | null;
    afterCancel: unknown;
    accountKept: boolean;
  };
  shownThenFailed?: { link: string | null; end: string | null; statusAfter: unknown; accountKept: boolean };
  noPage?: { page: unknown; seconds: number; end: string | null; accountKept: boolean };
  openedPages?: number;
}

const report: Report = {};
try {
  await mkdir(join(root, "profile"), { recursive: true });
  await writeFile(executable, FAKE_CLAUDE);
  await chmod(executable, 0o755);
  const store = new ProviderAccountStore(join(root, "profile", "accounts.json"), join(root, "profile", "accounts"));
  await runCauseEffect(store.load());
  const accounts = new ProviderAccounts(store, host());

  openFails = true;
  const failed = await startAccount(accounts, "browser");
  const failedPage = await outcome(accounts.signInPage("claude", null, false));
  const failedStatus = accounts.codeSignInStatus("claude", failed.accountId);
  await writeFile(join(root, "approve"), "yes");
  const failedEnd = await runCauseEffect(failed.ended);
  report.openFailed = {
    link: link(failedPage.value),
    accountId: failedPage.value?.accountId === failed.accountId,
    statusWhileWaiting: failedStatus,
    end: failedEnd,
    statusAfter: accounts.codeSignInStatus("claude", failed.accountId),
  };
  assert.deepEqual(report.openFailed, {
    link: PAGE,
    accountId: true,
    statusWhileWaiting: { result: null },
    end: null,
    statusAfter: { result: { error: null } },
  });

  openFails = false;
  const working = await startAccount(accounts, "browser");
  const workingPage = await outcome(accounts.signInPage("claude", null, false));
  const shownPage = await outcome(accounts.signInPage("claude", working.accountId, true));
  await runCauseEffect(accounts.cancel("claude", working.accountId, working.signIn));
  report.opened = {
    plainAdd: workingPage.value,
    showLink: link(shownPage.value),
    afterCancel: (await outcome(accounts.signInPage("claude", working.accountId, true))).value,
    accountKept: store.list("claude").some((account) => account.id === working.accountId),
  };
  assert.deepEqual(report.opened, { plainAdd: null, showLink: PAGE, afterCancel: null, accountKept: false });

  openFails = true;
  const broken = await startAccount(accounts, "browser-fail");
  const brokenPage = await outcome(accounts.signInPage("claude", null, false));
  await writeFile(join(root, "approve"), "yes");
  const brokenEnd = await runCauseEffect(broken.ended);
  const brokenStatus = accounts.codeSignInStatus("claude", broken.accountId);
  report.shownThenFailed = {
    link: link(brokenPage.value),
    end: brokenEnd,
    statusAfter: brokenStatus,
    accountKept: store.list("claude").some((account) => account.id === broken.accountId),
  };
  assert.equal(report.shownThenFailed.link, PAGE);
  assert.equal(
    report.shownThenFailed.end,
    null,
    "the link screen reports the failure, so the sign-in event stays empty",
  );
  assert.ok(
    brokenStatus.result !== null && typeof brokenStatus.result.error === "string",
    "the link screen gets the failure",
  );
  assert.equal(report.shownThenFailed.accountKept, false);

  const silentStart = Date.now();
  const silent = await startAccount(accounts, "silent");
  const silentPage = await outcome(accounts.signInPage("claude", null, false));
  report.noPage = {
    page: silentPage.value ?? silentPage.error,
    seconds: Math.round((Date.now() - silentStart) / 1000),
    end: await runCauseEffect(silent.ended),
    accountKept: store.list("claude").some((account) => account.id === silent.accountId),
  };
  assert.equal(report.noPage.page, null);
  assert.equal(report.noPage.end, sourceText("error.provider.codeLoginNoLink"));
  assert.ok(report.noPage.seconds < 60, "the sign-in stopped within a minute");
  assert.equal(report.noPage.accountKept, false);
  report.openedPages = opened.length;
  report.result = "pass";
} catch (error) {
  report.result = "fail";
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await Effect.runPromise(Scope.close(scope, Exit.void));
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}
process.stdout.write(`${report.result === "pass" ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
