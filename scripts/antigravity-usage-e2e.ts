import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, readFile, realpath, rm, stat, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { accountUsageHasReading, isAccountUsage, usageQuotaForModel } from "@openbot/contracts/ipc";
import { teeLogLines } from "@openbot/logging";
import { planLimitRows } from "@openbot/team-client/plan-limits";
import { normalizeAccountUsage, UsageReadFailed } from "../src/backend/agent/account-usage";
import type { AgentClient } from "../src/backend/agent-client";
import { type AgentCliInfo, resolveAntigravityCli } from "../src/backend/cli";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { type AccountRateLimitsReadResult, decodeAccountRateLimitsReadResult } from "../src/backend/protocol";
import {
  NO_PROVIDER_CREDENTIALS,
  type ProviderClientContext,
  requireProviderDriver,
} from "../src/backend/provider-drivers";
import { completeLines } from "./complete-lines";

const OUT = resolve(import.meta.dirname, "../.openbot-build/antigravity-usage-e2e");
const TOKEN_FILE = "antigravity-oauth-token";
const FIRST = "first@example.com";
const SECOND = "second@example.com";
const SIGNED_OUT = "signed-out@example.com";
const PROMPTED = "prompted@example.com";
const CLAUDE_ONLY = "claude-only@example.com";
const ARGON_ONLY = "argon-only@example.com";
const UNVERIFIED = "unverified@example.com";
const LOCATION = "location@example.com";
const QUOTA_DOWN = "quota-down@example.com";
const VERIFY_LINK_TOKEN = "fake-one-time-token";
const USAGE_COMMAND = "usage-command@example.com";
const SAVED_KEY = "fake-gemini-key";
const PROVIDER_PROXY = "http://proxy.example.test:3128";
const PROVIDER_VARIABLES: Readonly<Record<string, string>> = {
  HTTPS_PROXY: PROVIDER_PROXY,
  AGY_CLI_FORCE_FILE_TOKEN_STORAGE: "0",
  SSH_CONNECTION: "10.0.0.1 22 10.0.0.2 22",
};
const WEEK_RESET = "2026-12-03T09:37:26Z";
const FIVE_HOUR_RESET = "2026-12-01T20:37:26Z";
const ARGON_RESET = "2026-12-04T10:00:00Z";

const usageAnswer = (groups: unknown[]) => ({
  conversation_id: "",
  status: "SUCCESS",
  duration_seconds: 0,
  num_turns: 0,
  command: { name: "usage", data: { groups } },
});

const RECORDED_USAGE_COMMAND_1_5_22 = {
  conversation_id: "",
  status: "SUCCESS",
  response: "",
  command: {
    name: "usage",
    data: {
      groups: [
        {
          name: "Gemini Models",
          buckets: [
            {
              id: "gemini-weekly",
              name: "Weekly Limit Remaining",
              window: "weekly",
              remaining_fraction: 0.4327886402606964,
              reset_time: "2026-12-08T06:54:52Z",
            },
            {
              id: "gemini-5h",
              name: "Five Hour Limit Remaining",
              window: "5h",
              remaining_fraction: 0,
              reset_time: "2026-12-02T20:37:12Z",
            },
          ],
        },
        {
          name: "Claude and GPT models",
          buckets: [
            {
              id: "3p-5h",
              name: "Five Hour Limit Remaining",
              window: "5h",
              remaining_fraction: 1,
              reset_time: "1970-01-01T00:00:00Z",
            },
          ],
        },
      ],
    },
  },
};

const FIRST_USAGE = usageAnswer([
  {
    name: "Gemini Models",
    buckets: [
      {
        id: "gemini-weekly",
        name: "Weekly Limit Remaining",
        description: "You have used some of your weekly limit.",
        window: "weekly",
        remaining_fraction: 0.75,
        reset_time: WEEK_RESET,
      },
      {
        id: "gemini-5h",
        name: "Five Hour Limit Remaining",
        description: "You have used some of your 5-hour limit.",
        window: "5h",
        remaining_fraction: 0.5,
        reset_time: FIVE_HOUR_RESET,
      },
      { id: "gemini-unmetered", name: "Unmetered", window: "weekly", remaining_fraction: 0, disabled: true },
    ],
  },
  {
    name: "Claude and GPT models",
    buckets: [
      { id: "3p-weekly", window: "weekly", remaining_fraction: 1, reset_time: "1970-01-01T00:00:00Z" },
      { id: "3p-5h", window: "5h", remaining_fraction: 1, reset_time: "1970-01-01T00:00:00Z" },
    ],
  },
]);

const SECOND_USAGE = usageAnswer([
  {
    name: "Gemini Models",
    buckets: [{ id: "gemini-weekly", window: "weekly", remaining_fraction: 0.1, reset_time: WEEK_RESET }],
  },
  {
    name: "Gemini 4 Argon",
    buckets: [{ id: "gemini-argon-weekly", window: "weekly", remaining_fraction: 0, reset_time: ARGON_RESET }],
  },
]);

const CLAUDE_GROUP = {
  name: "Claude Sonnet 5.5",
  buckets: [
    { id: "3p-5h", window: "5h", remaining_fraction: 0, reset_time: FIVE_HOUR_RESET, description: "Used up." },
    { id: "3p-weekly", window: "weekly", remaining_fraction: 0.5, reset_time: WEEK_RESET, description: "Used." },
  ],
};

const CLAUDE_ONLY_USAGE = usageAnswer([
  {
    name: "Gemini Models",
    buckets: [{ id: "gemini-weekly", window: "weekly", remaining_fraction: 1, disabled: true }],
  },
  CLAUDE_GROUP,
]);

const ARGON_ONLY_USAGE = usageAnswer([
  CLAUDE_GROUP,
  {
    name: "Gemini 4 Argon",
    buckets: [{ id: "gemini-argon-weekly", window: "weekly", remaining_fraction: 0.75, reset_time: ARGON_RESET }],
  },
]);

const FAKE_ANTIGRAVITY = (version: string) => `#!/usr/bin/env node
if (process.argv[2] === "--version") {
  process.stdout.write("${version}\\n");
  process.exit(0);
}
const fs = require("node:fs");
const path = require("node:path");
const NL = String.fromCharCode(10);
const log = (entry) => fs.appendFileSync(process.env.FAKE_AGY_LOG, JSON.stringify({ pid: process.pid, ...entry }) + NL);
const env = {
  force: process.env.AGY_CLI_FORCE_FILE_TOKEN_STORAGE ?? null,
  update: process.env.AGY_CLI_DISABLE_AUTO_UPDATE ?? null,
  ssh: process.env.SSH_CONNECTION ?? null,
  key: process.env.GEMINI_API_KEY ?? null,
  geminiHome: process.env.GEMINI_HOME ?? null,
  wsl: process.env.WSL_DISTRO_NAME ?? null,
};
if (process.argv[2] === "-p" || process.argv[2] === "usage") {
  const command = process.argv[2] === "usage";
  const home = process.env.HOME;
  const link = path.join(home, ".gemini", "antigravity-cli", "${TOKEN_FILE}");
  let symlinked = false;
  let target = null;
  let email = null;
  try {
    symlinked = fs.lstatSync(link).isSymbolicLink();
    target = fs.realpathSync(link);
    email = JSON.parse(fs.readFileSync(link, "utf8")).id_token_email;
  } catch {}
  const proxy = process.env.HTTPS_PROXY ?? null;
  log({ event: "usage", argv: process.argv.slice(2), home, cwd: process.cwd(), symlinked, target, email, env, proxy });
  const answers = JSON.parse(fs.readFileSync(process.env.FAKE_AGY_ANSWERS, "utf8"));
  const answer = answers[email ?? ""];
  const logFile = process.argv[process.argv.indexOf("--log-file") + 1] ?? "";
  if (!command && path.dirname(logFile) !== home) {
    process.stderr.write("mkdir " + path.dirname(logFile) + ": The system cannot find the path specified." + NL);
    process.exit(1);
  } else if (answer === "verify") {
    process.stderr.write("Error: Eligibility check failed: Your current account is not eligible for Antigravity. Verify your account to continue." + NL);
    process.stderr.write("https://accounts.google.com/v3/signin/continue?plt=${VERIFY_LINK_TOKEN}" + NL);
    if (command) process.exit(1);
    setInterval(() => {}, 1000);
  } else if (answer === "location") {
    process.stderr.write(
      "Error: Eligibility check failed: Your current account is not eligible for Antigravity, " +
        "because it is not currently available in your location." + NL,
    );
    process.exit(1);
  } else if (command && (answer === undefined || answer === "signin")) {
    process.stderr.write("Error: Please sign in to view account usage. Launch the CLI without arguments to sign in." + NL);
    process.exit(1);
  } else if (answer === undefined || answer === "signin") {
    process.stderr.write("Authentication required. Please visit the URL to sign in: https://accounts.google.com/o/oauth2/auth" + NL);
    setInterval(() => {}, 1000);
  } else if (command) {
    process.stdout.write(JSON.stringify(answer) + NL);
    process.exit(0);
  } else if (answer === "prompt") {
    process.stdout.write(JSON.stringify({ conversation_id: "c-1", status: "SUCCESS", num_turns: 1, result: "Hi" }) + NL);
    process.exit(0);
  } else {
    process.stdout.write("Checking usage" + NL + JSON.stringify(answer) + NL);
    process.exit(0);
  }
} else {
  log({ event: "start", argv: process.argv.slice(2), env });
  const write = (message) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + NL);
  const handle = (message) => {
    if (message.id === undefined) return;
    if (message.method === "initialize")
      return write({ id: message.id, result: { protocolVersion: 1, agentCapabilities: {}, authMethods: [] } });
    if (message.method === "session/new")
      return write({ id: message.id, result: {
        sessionId: "s-" + message.id,
        models: { availableModels: [{ modelId: "gemini-fake", name: "Gemini Fake" }], currentModelId: "gemini-fake" },
      } });
    if (message.method === "session/prompt") log({ event: "prompt" });
    write({ id: message.id, result: {} });
  };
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
}
`;

interface FakeEnvironment {
  force: string | null;
  update: string | null;
  ssh: string | null;
  key: string | null;
  geminiHome: string | null;
  wsl: string | null;
}

interface LogEntry {
  pid: number;
  event: "usage" | "start" | "prompt";
  argv?: string[];
  home?: string;
  cwd?: string;
  symlinked?: boolean;
  target?: string | null;
  email?: string | null;
  env?: FakeEnvironment;
  proxy?: string | null;
}

interface UsageCase {
  name: string;
  readings: (AccountRateLimitsReadResult & { model: string | null; failed?: boolean; failedReason?: string | null })[];
  usageRuns: LogEntry[];
  acpStarts: LogEntry[];
  elapsedMs: number;
}

interface Report {
  passed: boolean;
  cli?: AgentCliInfo;
  firstAccount?: UsageCase & { homeRemoved: boolean; tokenUnchanged: boolean };
  secondAccount?: UsageCase;
  claudeOnly?: UsageCase;
  argonOnly?: UsageCase;
  providerVariables?: UsageCase;
  savedKey?: UsageCase;
  noToken?: UsageCase;
  signedOut?: UsageCase & { processStopped: boolean };
  usageCommand?: UsageCase & { signedOut: UsageCase };
  oldCli?: UsageCase;
  prompted?: UsageCase & { later: UsageCase };
  unverified?: UsageCase & { logged: boolean };
  unverifiedOldCli?: UsageCase;
  locationRefusal?: UsageCase;
  quotaSummaryDown?: UsageCase;
  signedOutCommand?: UsageCase;
}

const root = await mkdtemp(join(tmpdir(), "openbot-antigravity-usage-e2e-"));
const log = join(root, "agy.jsonl");
const answers = join(root, "answers.json");
const report: Report = { passed: false };
const clients: AgentClient[] = [];
const savedEnvironment = { GEMINI_HOME: process.env.GEMINI_HOME, GEMINI_API_KEY: process.env.GEMINI_API_KEY };
process.env.FAKE_AGY_LOG = log;
process.env.FAKE_AGY_ANSWERS = answers;
process.env.GEMINI_API_KEY = "a-key-in-the-app-environment";
delete process.env.OPENBOT_ANTIGRAVITY_PATH;
await writeFile(
  answers,
  JSON.stringify({
    [FIRST]: FIRST_USAGE,
    [SECOND]: SECOND_USAGE,
    [CLAUDE_ONLY]: CLAUDE_ONLY_USAGE,
    [ARGON_ONLY]: ARGON_ONLY_USAGE,
    [SIGNED_OUT]: "signin",
    [PROMPTED]: "prompt",
    [UNVERIFIED]: "verify",
    [LOCATION]: "location",
    [QUOTA_DOWN]: "location",
    [USAGE_COMMAND]: RECORDED_USAGE_COMMAND_1_5_22,
  }),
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

async function install(version: string): Promise<AgentCliInfo> {
  const executable = join(root, "antigravity", version, "bin", "antigravity");
  await mkdir(join(root, "antigravity", version, "bin"), { recursive: true });
  await writeFile(executable, FAKE_ANTIGRAVITY(version));
  await chmod(executable, 0o755);
  return await runCauseEffect(resolveAntigravityCli({ systemCandidates: [], bundledExecutable: executable }));
}

async function signedInHome(name: string, email: string): Promise<{ home: string; token: string; text: string }> {
  const home = join(root, name);
  const token = join(home, "antigravity-acp", TOKEN_FILE);
  await mkdir(join(home, "antigravity-acp"), { recursive: true });
  const text = JSON.stringify({
    token: { access_token: "fake", token_type: "Bearer", refresh_token: "fake", expiry: "2099-01-01T00:00:00Z" },
    auth_method: "consumer",
    id_token_email: email,
  });
  await writeFile(token, text, { mode: 0o600 });
  return { home, token, text };
}

async function readUsage(
  cli: AgentCliInfo,
  name: string,
  models: (string | null)[],
  context: ProviderClientContext = NO_PROVIDER_CREDENTIALS,
): Promise<UsageCase> {
  await rm(log, { force: true });
  const client = requireProviderDriver("antigravity").createClient(cli, 30_000, context);
  clients.push(client);
  client.start();
  const startedAt = Date.now();
  const readings: UsageCase["readings"] = [];
  for (const model of models) {
    const reading = await runCauseEffect(
      client.request("account/rateLimits/read", model === null ? {} : { model }, decodeAccountRateLimitsReadResult),
    ).then(
      (result) => ({ model, ...result }),
      (cause: unknown) => ({
        model,
        rateLimits: null,
        failed: true,
        failedReason: cause instanceof UsageReadFailed ? (cause.reason ?? "other") : null,
      }),
    );
    readings.push(reading);
  }
  const elapsedMs = Date.now() - startedAt;
  const logged = await entries();
  return {
    name,
    readings,
    usageRuns: logged.filter((entry) => entry.event === "usage"),
    acpStarts: logged.filter((entry) => entry.event === "start"),
    elapsedMs,
  };
}

const at = (iso: string) => Date.parse(iso) / 1_000;

function assertNoReading(reading: UsageCase, runs: number): void {
  for (const value of reading.readings) assert.equal(value.rateLimits ?? null, null, `${reading.name}: no reading`);
  assert.equal(reading.usageRuns.length, runs, `${reading.name}: usage runs`);
}

try {
  const cli = await install("1.5.20");
  report.cli = cli;

  const first = await signedInHome("first-gemini", FIRST);
  process.env.GEMINI_HOME = first.home;
  const firstCase = await readUsage(cli, "first account", [null, "claude-opus-5-5", "gemini-4-argon", null]);
  const [run] = firstCase.usageRuns;
  assert.ok(run, "the first read runs the usage command");
  report.firstAccount = {
    ...firstCase,
    homeRemoved: !(await exists(run.home ?? "")),
    tokenUnchanged: (await readFile(first.token, "utf8")) === first.text,
  };
  assert.equal(firstCase.usageRuns.length, 1, "later reads within a minute use the kept reading");
  assert.deepEqual(run.argv?.slice(0, 7), [
    "-p",
    "/usage",
    "--output-format",
    "json",
    "--print-timeout",
    "20s",
    "--log-file",
  ]);
  assert.equal(dirname(run.argv?.[7] ?? ""), run.home, "the log file is in the private home, not the null device");
  assert.notEqual(run.home, homedir(), "the command gets a private home");
  assert.equal(basename(run.cwd ?? ""), basename(run.home ?? "-"), "it runs in the private home");
  assert.equal(run.email, FIRST, "the command reads the account's own token");
  assert.equal(run.target, await realpath(first.token), "through a link to the account's token file");
  if (process.platform !== "win32") assert.equal(run.symlinked, true, "OpenBot links the token and does not copy it");
  assert.deepEqual(run.env, {
    force: "1",
    update: "true",
    ssh: "127.0.0.1 0 127.0.0.1 0",
    key: null,
    geminiHome: null,
    wsl: null,
  });
  assert.ok(report.firstAccount.homeRemoved, "the private home is deleted");
  assert.ok(report.firstAccount.tokenUnchanged, "the account's token file is unchanged");
  assert.ok(
    firstCase.acpStarts.length > 0 && firstCase.acpStarts.every((entry) => entry.env?.force === null),
    "the ACP server keeps its own token storage, so no user must sign in again",
  );

  const gemini = {
    limitId: "antigravity",
    primary: { usedPercent: 50, windowDurationMins: 300, resetsAt: at(FIVE_HOUR_RESET) },
    secondary: { usedPercent: 25, windowDurationMins: 10_080, resetsAt: at(WEEK_RESET) },
  };
  const thirdParty = {
    limitId: "antigravity",
    primary: { usedPercent: 0, windowDurationMins: 300, resetsAt: null },
    secondary: { usedPercent: 0, windowDurationMins: 10_080, resetsAt: null },
  };
  const [dock, claude, argon] = firstCase.readings;
  assert.deepEqual(dock?.rateLimits, gemini, "the dock shows the Gemini pool");
  assert.deepEqual(claude?.rateLimits, thirdParty, "a Claude model reads the Claude and GPT pool, with no 1970 reset");
  assert.deepEqual(argon?.rateLimits, gemini, "Argon with no own bucket reads the Gemini pool");
  const usage = normalizeAccountUsage(dock ?? null);
  assert.ok(isAccountUsage(usage), "the reading passes the IPC decoder");
  const limit = usage.limits[0];
  assert.ok(limit);
  assert.deepEqual(
    limit.groups?.map((group) => [group.name, group.models]),
    [
      ["Gemini Models", ["gemini"]],
      ["Claude and GPT models", ["claude", "gpt"]],
    ],
    "the disabled bucket is left out",
  );
  assert.equal(usageQuotaForModel(limit, "gpt-oss-120b")?.primary?.usedPercent, 0, "GPT reads the shared pool");
  assert.equal(usageQuotaForModel(limit, "gemini-3.8-flash")?.primary?.usedPercent, 50);

  const second = await signedInHome("second-gemini", SECOND);
  report.secondAccount = await readUsage(cli, "second account", [null, "gemini-4-argon", "claude-sonnet-5-5"], {
    ...NO_PROVIDER_CREDENTIALS,
    accountEnvironment: { GEMINI_HOME: second.home },
  });
  assert.equal(report.secondAccount.usageRuns[0]?.email, SECOND, "each account reads its own usage");
  assert.deepEqual(report.secondAccount.readings[0]?.rateLimits, {
    limitId: "antigravity",
    primary: null,
    secondary: { usedPercent: 90, windowDurationMins: 10_080, resetsAt: at(WEEK_RESET) },
  });
  assert.deepEqual(report.secondAccount.readings[1]?.rateLimits, {
    limitId: "antigravity",
    primary: null,
    secondary: { usedPercent: 100, windowDurationMins: 10_080, resetsAt: at(ARGON_RESET) },
  });
  assert.equal(report.secondAccount.readings[2]?.rateLimits ?? null, null, "no Claude pool, no Claude reading");

  const claudePool = {
    primary: { usedPercent: 100, windowDurationMins: 300, resetsAt: at(FIVE_HOUR_RESET) },
    secondary: { usedPercent: 50, windowDurationMins: 10_080, resetsAt: at(WEEK_RESET) },
  };
  process.env.GEMINI_HOME = (await signedInHome("claude-only-gemini", CLAUDE_ONLY)).home;
  report.claudeOnly = await readUsage(cli, "no Gemini pool", [null, "gemini-3.8-flash", "claude-sonnet-5-5"]);
  const [claudeDock, claudeGemini, claudeAgent] = report.claudeOnly.readings;
  assert.deepEqual(
    claudeDock?.rateLimits,
    { limitId: "antigravity", primary: null, secondary: null },
    "a Claude pool never fills the Gemini ring",
  );
  assert.deepEqual(
    claudeDock?.groups?.map((group) => [group.name, group.models]),
    [["Claude Sonnet 5.5", ["claude", "gpt"]]],
    "the card still lists the Claude pool",
  );
  assert.equal(claudeGemini?.rateLimits ?? null, null, "a Gemini model has no Gemini pool to read");
  assert.deepEqual(claudeAgent?.rateLimits, { limitId: "antigravity", ...claudePool }, "a Claude model reads its pool");
  const claudeLimit = normalizeAccountUsage(claudeDock ?? null).limits[0];
  assert.ok(claudeLimit && accountUsageHasReading(claudeLimit), "a reading with only groups is kept");
  const [claudeRow] = planLimitRows({ limits: [{ ...claudeLimit, id: "antigravity" }] });
  assert.deepEqual(claudeRow?.windows, [], "the phone ring has no Claude windows");
  assert.deepEqual(
    claudeRow?.listedWindows.map((window) => [window.group?.name, window.remainingPercent]),
    [
      ["Claude Sonnet 5.5", 0],
      ["Claude Sonnet 5.5", 50],
    ],
    "the phone list still shows the Claude pool",
  );

  process.env.GEMINI_HOME = (await signedInHome("argon-only-gemini", ARGON_ONLY)).home;
  report.argonOnly = await readUsage(cli, "only a Gemini Argon pool", [null]);
  assert.deepEqual(
    report.argonOnly.readings[0]?.rateLimits,
    {
      limitId: "antigravity",
      primary: null,
      secondary: { usedPercent: 25, windowDurationMins: 10_080, resetsAt: at(ARGON_RESET) },
    },
    "a Gemini Argon pool fills the Gemini ring before a Claude pool",
  );

  process.env.GEMINI_HOME = (await signedInHome("provider-variables-gemini", FIRST)).home;
  report.providerVariables = await readUsage(cli, "provider variables", [null], {
    ...NO_PROVIDER_CREDENTIALS,
    providerEnvironment: (provider) => (provider === "antigravity" ? PROVIDER_VARIABLES : {}),
  });
  const [variablesRun] = report.providerVariables.usageRuns;
  assert.equal(variablesRun?.proxy, PROVIDER_PROXY, "the usage command gets the proxy of the Gemini provider");
  assert.deepEqual(
    variablesRun?.env,
    { force: "1", update: "true", ssh: "127.0.0.1 0 127.0.0.1 0", key: null, geminiHome: null, wsl: null },
    "provider variables do not replace the usage command's own sign-in settings",
  );
  assert.deepEqual(report.providerVariables.readings[0]?.rateLimits, gemini, "the read gives the usage");

  const keyed = await signedInHome("key-gemini", FIRST);
  process.env.GEMINI_HOME = keyed.home;
  report.savedKey = await readUsage(cli, "saved key", [null], {
    ...NO_PROVIDER_CREDENTIALS,
    apiKey: (provider) => (provider === "antigravity" ? SAVED_KEY : null),
  });
  assertNoReading(report.savedKey, 0);

  process.env.GEMINI_HOME = join(root, "empty-gemini");
  report.noToken = await readUsage(cli, "no token file", [null]);
  assertNoReading(report.noToken, 0);

  process.env.GEMINI_HOME = (await signedInHome("signed-out-gemini", SIGNED_OUT)).home;
  const signedOut = await readUsage(cli, "signed out", [null]);
  const signedOutPid = signedOut.usageRuns[0]?.pid;
  let processStopped = false;
  try {
    if (signedOutPid !== undefined) process.kill(signedOutPid, 0);
  } catch {
    processStopped = true;
  }
  report.signedOut = { ...signedOut, processStopped };
  assertNoReading(signedOut, 1);
  assert.equal(signedOut.readings[0]?.failed, true, "a sign-in prompt is a failed read, so the last reading stays");
  assert.ok(signedOut.elapsedMs < 10_000, "a sign-in prompt stops the command at once");
  assert.ok(processStopped, "the command does not wait for a sign-in");

  const usageCli = await install("1.5.23");
  process.env.GEMINI_HOME = (await signedInHome("usage-command-gemini", USAGE_COMMAND)).home;
  const usageCommand = await readUsage(usageCli, "CLI 1.5.22 and later", [null]);
  process.env.GEMINI_HOME = (await signedInHome("usage-command-signed-out-gemini", SIGNED_OUT)).home;
  report.usageCommand = { ...usageCommand, signedOut: await readUsage(usageCli, "usage command signed out", [null]) };
  assert.deepEqual(usageCommand.usageRuns[0]?.argv, ["usage", "--json"], "CLI 1.5.22 and later run agy usage --json");
  assert.equal(usageCommand.usageRuns[0]?.email, USAGE_COMMAND, "the usage command reads the account's own token");
  assert.deepEqual(
    usageCommand.readings[0]?.rateLimits,
    {
      limitId: "antigravity",
      primary: { usedPercent: 100, windowDurationMins: 300, resetsAt: at("2026-12-02T20:37:12Z") },
      secondary: {
        usedPercent: 100 - 0.4327886402606964 * 100,
        windowDurationMins: 10_080,
        resetsAt: at("2026-12-08T06:54:52Z"),
      },
    },
    "the recorded agy usage --json answer of CLI 1.5.22 gives the Gemini usage",
  );
  assertNoReading(report.usageCommand.signedOut, 1);
  assert.equal(report.usageCommand.signedOut.readings[0]?.failed, true, "a sign-in error is a failed read");

  const oldCli = await install("1.5.4");
  process.env.GEMINI_HOME = (await signedInHome("old-cli-gemini", FIRST)).home;
  report.oldCli = await readUsage(oldCli, "CLI before 1.5.16", [null]);
  assertNoReading(report.oldCli, 0);

  const promptCli = await install("1.5.21");
  process.env.GEMINI_HOME = (await signedInHome("prompted-gemini", PROMPTED)).home;
  const prompted = await readUsage(promptCli, "usage ran as a prompt", [null]);
  assertNoReading(prompted, 1);
  process.env.GEMINI_HOME = (await signedInHome("prompted-again-gemini", FIRST)).home;
  const later = await readUsage(promptCli, "after a prompt", [null]);
  report.prompted = { ...prompted, later };
  assertNoReading(later, 0);

  const commandCli = await install("1.5.22");
  const output: string[] = [];
  const stopTee = teeLogLines(["antigravity-usage"], (line) => output.push(line));
  process.env.GEMINI_HOME = (await signedInHome("unverified-gemini", UNVERIFIED)).home;
  const unverified = await readUsage(commandCli, "account that Google must verify", [null]).finally(stopTee);
  const logged = output.join("");
  report.unverified = { ...unverified, logged: logged.includes("verify-account") };
  assert.ok(report.unverified.logged, "the log names the failure category");
  assertNoReading(unverified, 1);
  assert.equal(unverified.readings[0]?.failedReason, "accountVerification", "the read fails as a verification");
  assert.ok(!logged.includes(VERIFY_LINK_TOKEN), "the log never holds the verification link");

  process.env.GEMINI_HOME = (await signedInHome("unverified-old-gemini", UNVERIFIED)).home;
  report.unverifiedOldCli = await readUsage(cli, "account that Google must verify, CLI 1.5.20", [null]);
  assertNoReading(report.unverifiedOldCli, 1);
  assert.equal(report.unverifiedOldCli.readings[0]?.failedReason, "accountVerification");
  assert.ok(report.unverifiedOldCli.elapsedMs < 10_000, "a verification prompt stops /usage at once");

  const originalFetch = globalThis.fetch;
  const quotaSummary = JSON.stringify({
    groups: [
      {
        displayName: "Gemini Models",
        buckets: [
          { bucketId: "gemini-weekly", remainingFraction: 0.25, resetTime: WEEK_RESET },
          { bucketId: "gemini-5h", remainingFraction: 1, resetTime: FIVE_HOUR_RESET },
        ],
      },
    ],
  });
  const quotaFetch = (status: number) => {
    let requests = 0;
    const mocked = async (input: string | URL | Request, init?: Parameters<typeof originalFetch>[1]) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (!url.includes("retrieveUserQuotaSummary")) return originalFetch(input, init);
      requests += 1;
      const headers = new Headers(init?.headers);
      assert.equal(headers.get("authorization"), "Bearer fake");
      assert.equal(init?.method, "POST");
      assert.equal(init?.body, "{}");
      return new Response(status === 200 ? quotaSummary : "", { status });
    };
    globalThis.fetch = Object.assign(mocked, { preconnect: originalFetch.preconnect });
    return () => requests;
  };
  process.env.GEMINI_HOME = (await signedInHome("location-gemini", LOCATION)).home;
  const locationRequests = quotaFetch(200);
  try {
    report.locationRefusal = await readUsage(commandCli, "eligibility refusal still has a quota summary", [null]);
  } finally {
    globalThis.fetch = originalFetch;
  }
  assert.equal(locationRequests(), 1, "an eligibility refusal reads the quota summary once");
  assert.equal(report.locationRefusal.readings[0]?.failed, undefined, "the quota summary is a successful read");
  assert.deepEqual(
    report.locationRefusal.readings[0]?.rateLimits,
    {
      limitId: "antigravity",
      primary: { usedPercent: 0, windowDurationMins: 300, resetsAt: at(FIVE_HOUR_RESET) },
      secondary: { usedPercent: 75, windowDurationMins: 10_080, resetsAt: at(WEEK_RESET) },
    },
    "the quota summary keeps the 5-hour and weekly Gemini rings",
  );

  process.env.GEMINI_HOME = (await signedInHome("quota-down-gemini", QUOTA_DOWN)).home;
  const downRequests = quotaFetch(401);
  try {
    report.quotaSummaryDown = await readUsage(commandCli, "eligibility refusal with no quota summary", [null]);
  } finally {
    globalThis.fetch = originalFetch;
  }
  assert.equal(downRequests(), 1, "a refused quota summary is still attempted once");
  assert.equal(report.quotaSummaryDown.readings[0]?.failedReason, "other");
  assert.notEqual(report.quotaSummaryDown.readings[0]?.failedReason, "accountVerification");

  process.env.GEMINI_HOME = (await signedInHome("signed-out-command-gemini", SIGNED_OUT)).home;
  report.signedOutCommand = await readUsage(commandCli, "signed out, CLI 1.5.22", [null]);
  assertNoReading(report.signedOutCommand, 1);
  assert.equal(report.signedOutCommand.readings[0]?.failedReason, null, "a signed-out account is not a failed reading");

  report.passed = true;
} finally {
  for (const client of clients) await runCauseEffect(client.stop()).catch(() => undefined);
  for (const [name, value] of Object.entries(savedEnvironment)) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}
process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
