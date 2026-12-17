import { spawn } from "node:child_process";
import { link, mkdir, mkdtemp, rm, stat, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import type { Readable } from "node:stream";
import { usageGroupForModel } from "@openbot/contracts/agent-providers";
import { createOpenBotLogger } from "@openbot/logging";
import { Effect, Option, Schema } from "effect";
import { UsageReadFailed } from "./agent/account-usage";
import {
  ANTIGRAVITY_UNIFIED_SESSION_FILE,
  type AntigravitySignInFile,
  antigravitySignInFile,
} from "./antigravity-token-import";
import { antigravityHasUsageCommand, antigravityReportsUsage, cliSpawnTarget } from "./cli";
import { isCrossDeviceError } from "./file-errors";
import { type ProcessLaunch, type RunningProcess, stopUnspawned } from "./process-launch";
import {
  type AccountRateLimitGroupResult,
  type AccountRateLimitsReadResult,
  type AccountRateLimitWindowResult,
  bindingWindow,
} from "./protocol";
import { stopProcessTree } from "./windows-process-tree";

const logger = createOpenBotLogger("antigravity-usage");

const NO_USAGE: AccountRateLimitsReadResult = { rateLimits: null, rateLimitsByLimitId: null };
const USAGE_RUN_TIMEOUT_MS = 25_000;
const KEPT_READING_MS = 60_000;
const MAX_OUTPUT_BYTES = 512 * 1024;
const FIVE_HOUR_WINDOW_MINS = 300;
const WEEKLY_WINDOW_MINS = 10_080;
const EARLIEST_RESET_MS = Date.UTC(2000, 0, 1);
const UNTOUCHED_RESET_TOLERANCE_MS = 60_000;
const SIGN_IN_PROMPTS = ["Authentication required", "Please sign in"];
const VERIFICATION_PROMPT = /Eligibility check failed|Verify your account/u;
const CLI_STATE_FOLDER = "antigravity-cli";
const TEMP_HOME_PREFIX = "openbot-agy-usage-";
const TOKEN_DRIVE_HOME_PREFIX = ".openbot-agy-usage-";
const LINK_ONLY_SSH_CONNECTION = "127.0.0.1 0 127.0.0.1 0";
const USAGE_COMMAND_ARGS = ["usage", "--json"];
const PROMPT_USAGE_ARGS = ["-p", "/usage", "--output-format", "json", "--print-timeout", "20s"];
const PROMPT_USAGE_LOG_FILE = "agy-usage.log";
const DROPPED_VARIABLE = /^(?:AGY_|ANTIGRAVITY_|GEMINI_|GOOGLE_|GCLOUD_|CLOUDSDK_|SSH_)/u;
const DROPPED_VARIABLES = new Set([
  "BROWSER",
  "ELECTRON_RUN_AS_NODE",
  "WSL_DISTRO_NAME",
  "USERPROFILE",
  "XDG_CONFIG_HOME",
  "XDG_DATA_HOME",
  "XDG_CACHE_HOME",
  "XDG_STATE_HOME",
]);

const UsageBucket = Schema.Struct({
  id: Schema.optional(Schema.String),
  description: Schema.optional(Schema.String),
  window: Schema.optional(Schema.String),
  remaining_fraction: Schema.optional(Schema.Number),
  reset_time: Schema.optional(Schema.String),
  disabled: Schema.optional(Schema.Boolean),
});
type UsageBucket = typeof UsageBucket.Type;

const UsageGroup = Schema.Struct({
  name: Schema.optional(Schema.String),
  buckets: Schema.optional(Schema.Array(UsageBucket)),
});
type UsageGroup = typeof UsageGroup.Type;

const UsageAnswer = Schema.Struct({
  status: Schema.Literal("SUCCESS"),
  command: Schema.Struct({
    name: Schema.Literal("usage"),
    data: Schema.Struct({ groups: Schema.Array(UsageGroup) }),
  }),
});

const PromptAnswer = Schema.Struct({
  num_turns: Schema.optional(Schema.Number),
  conversation_id: Schema.optional(Schema.String),
});

const decodeUsageAnswer = Schema.decodeUnknownOption(Schema.fromJsonString(UsageAnswer));
const decodePromptAnswer = Schema.decodeUnknownOption(Schema.fromJsonString(PromptAnswer));

type UsageExitListener = (code: number | null, signal: NodeJS.Signals | null) => void;

interface UsageProcess extends RunningProcess {
  readonly stdout: Readable;
  readonly stderr: Readable;
  once(event: "exit" | "close", listener: UsageExitListener): this;
  once(event: "error", listener: (error: Error) => void): this;
  off(event: "exit" | "close", listener: UsageExitListener): this;
  off(event: "error", listener: (error: Error) => void): this;
}

interface UsageRun {
  readonly stdout: string;
  readonly stderr: string;
  readonly exitCode: number | null;
}

type UsageFailureReason = "sign-in" | "verify-account" | "other";

type UsageWindow = AccountRateLimitWindowResult & { usedPercent: number };
type QuotaGroup = AccountRateLimitGroupResult & { primary: UsageWindow | null; secondary: UsageWindow | null };

interface Family {
  readonly key: string;
  readonly fallbackName: string;
  readonly models: readonly string[];
}

const keptReadings = new Map<string, { readonly at: number; readonly groups: readonly QuotaGroup[] }>();
const executablesThatPrompt = new Set<string>();

export const readAntigravityUsage = Effect.fn("AntigravityUsage.read")(function* (options: {
  readonly executable: string;
  readonly version: string;
  readonly appDataDir: string;
  readonly model: string | null;
  readonly providerVariables: Readonly<Record<string, string>>;
  readonly launchProcess?: ProcessLaunch | undefined;
}) {
  if (!antigravityReportsUsage(options.version) || executablesThatPrompt.has(options.executable)) return NO_USAGE;
  const signIn = antigravitySignInFile(options.appDataDir, { ...process.env, ...options.providerVariables });
  const { tokenFile } = signIn;
  const token = yield* Effect.tryPromise(() => stat(tokenFile)).pipe(Effect.option);
  if (Option.isNone(token) || !token.value.isFile()) return NO_USAGE;
  const key = `${tokenFile}:${token.value.ino}:${token.value.mtimeMs}`;
  const kept = keptReadings.get(key);
  if (kept && Date.now() - kept.at < KEPT_READING_MS && !windowResetSince(kept.groups, kept.at))
    return antigravityRateLimits(kept.groups, options.model);
  const requestedAt = Date.now();
  const run = yield* runUsageCommand(
    options.executable,
    options.version,
    signIn,
    options.providerVariables,
    options.launchProcess,
  );
  const output = run.stdout;
  if (answerRanPrompt(output)) {
    executablesThatPrompt.add(options.executable);
    logger.warn("The Antigravity CLI ran /usage as a prompt, so OpenBot stops reading the Gemini plan usage with it.");
    return NO_USAGE;
  }
  const groups = usageGroups(output, requestedAt);
  if (!groups) return yield* usageFailure(run);
  keptReadings.set(key, { at: requestedAt, groups });
  return antigravityRateLimits(groups, options.model);
});

function windowResetSince(groups: readonly QuotaGroup[], sinceMs: number): boolean {
  const now = Date.now() / 1_000;
  const since = sinceMs / 1_000;
  return groups.some((group) =>
    [group.primary, group.secondary].some(
      (window) => window?.resetsAt != null && window.resetsAt > since && window.resetsAt <= now,
    ),
  );
}

class AntigravityUsageFailed extends Schema.TaggedError<AntigravityUsageFailed>()("AntigravityUsageFailed", {
  cause: Schema.Defect(),
}) {}

function usageFailureReason(run: UsageRun): UsageFailureReason {
  const text = `${run.stderr}\n${run.stdout}`;
  if (VERIFICATION_PROMPT.test(text)) return "verify-account";
  return asksForSignIn(run.stderr) || asksForSignIn(run.stdout) ? "sign-in" : "other";
}

function usageFailure(run: UsageRun): Effect.Effect<never, AntigravityUsageFailed> {
  const reason = usageFailureReason(run);
  logger.warn("The Antigravity usage command gave no usage.", { reason, exitCode: run.exitCode });
  const cause =
    reason === "sign-in"
      ? new Error("The Gemini account is not signed in.")
      : reason === "verify-account"
        ? new UsageReadFailed("Google must verify the Gemini account.", "accountVerification")
        : new UsageReadFailed("The Antigravity CLI gave no usage answer.", null);
  return Effect.fail(new AntigravityUsageFailed({ cause }));
}

const runUsageCommand = Effect.fn("AntigravityUsage.run")(function* (
  executable: string,
  version: string,
  signIn: AntigravitySignInFile,
  providerVariables: Readonly<Record<string, string>>,
  launchProcess: ProcessLaunch | undefined,
) {
  return yield* Effect.acquireUseRelease(
    privateHome(signIn),
    (home) => collectUsageOutput(executable, usageArgs(version, home), home, providerVariables, launchProcess),
    (home) => Effect.promise(() => rm(home, { recursive: true, force: true })),
  );
});

function privateHome(signIn: AntigravitySignInFile): Effect.Effect<string, AntigravityUsageFailed> {
  return Effect.tryPromise({
    try: async () => {
      try {
        return await linkedHome(join(tmpdir(), TEMP_HOME_PREFIX), signIn);
      } catch (error) {
        if (process.platform !== "win32" || !isCrossDeviceError(error)) throw error;
        return await linkedHome(join(dirname(signIn.tokenFile), TOKEN_DRIVE_HOME_PREFIX), signIn);
      }
    },
    catch: (cause) => new AntigravityUsageFailed({ cause }),
  });
}

async function linkedHome(prefix: string, signIn: AntigravitySignInFile): Promise<string> {
  const home = await mkdtemp(prefix);
  try {
    const state = join(home, ".gemini", CLI_STATE_FOLDER);
    await mkdir(state, { recursive: true, mode: 0o700 });
    await linkTokenFile(signIn.tokenFile, join(state, basename(signIn.tokenFile)));
    if (signIn.unified) await writeFile(join(state, ANTIGRAVITY_UNIFIED_SESSION_FILE), "", { mode: 0o600 });
    return home;
  } catch (error) {
    await rm(home, { recursive: true, force: true });
    throw error;
  }
}

async function linkTokenFile(tokenFile: string, target: string): Promise<void> {
  try {
    await symlink(tokenFile, target, "file");
  } catch (error) {
    if (process.platform !== "win32") throw error;
    await link(tokenFile, target);
  }
}

function usageArgs(version: string, home: string): readonly string[] {
  return antigravityHasUsageCommand(version)
    ? USAGE_COMMAND_ARGS
    : [...PROMPT_USAGE_ARGS, "--log-file", join(home, PROMPT_USAGE_LOG_FILE)];
}

function asksForSignIn(output: string): boolean {
  return SIGN_IN_PROMPTS.some((prompt) => output.includes(prompt));
}

function usageEnvironment(home: string, providerVariables: Readonly<Record<string, string>>): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {};
  for (const [name, value] of Object.entries({ ...process.env, ...providerVariables })) {
    const upper = name.toUpperCase();
    if (value === undefined || DROPPED_VARIABLE.test(upper) || DROPPED_VARIABLES.has(upper)) continue;
    env[name] = value;
  }
  return {
    ...env,
    HOME: home,
    ...(process.platform === "win32" ? { USERPROFILE: home } : {}),
    AGY_CLI_FORCE_FILE_TOKEN_STORAGE: "1",
    AGY_CLI_DISABLE_AUTO_UPDATE: "true",
    SSH_CONNECTION: LINK_ONLY_SSH_CONNECTION,
  };
}

function collectUsageOutput(
  executable: string,
  args: readonly string[],
  home: string,
  providerVariables: Readonly<Record<string, string>>,
  launchProcess: ProcessLaunch | undefined,
): Effect.Effect<UsageRun, AntigravityUsageFailed> {
  const target = cliSpawnTarget(executable, args);
  const env = usageEnvironment(home, providerVariables);
  return Effect.acquireUseRelease(
    Effect.try({
      try: (): UsageProcess => {
        if (!launchProcess)
          return spawn(target.command, target.args, {
            cwd: home,
            env,
            stdio: ["ignore", "pipe", "pipe"],
            shell: false,
            windowsHide: process.platform === "win32",
            windowsVerbatimArguments: target.windowsVerbatimArguments,
          });
        const child = launchProcess({
          command: target.command,
          args: target.args,
          cwd: home,
          env,
          windowsVerbatimArguments: target.windowsVerbatimArguments,
        });
        child.stdin.end();
        return child;
      },
      catch: (cause) => new AntigravityUsageFailed({ cause }),
    }),
    (child) =>
      Effect.callback<UsageRun, AntigravityUsageFailed>((resume) => {
        let stdout = "";
        let stderr = "";
        const readStdout = (chunk: Buffer) => {
          if (stdout.length < MAX_OUTPUT_BYTES) stdout += chunk.toString("utf8");
          if (stopsRun(stdout)) child.kill();
        };
        const readStderr = (chunk: Buffer) => {
          if (stderr.length < MAX_OUTPUT_BYTES) stderr += chunk.toString("utf8");
          if (stopsRun(stderr)) child.kill();
        };
        const failed = (cause: Error) => resume(Effect.fail(new AntigravityUsageFailed({ cause })));
        const closed = (exitCode: number | null) => resume(Effect.succeed({ stdout, stderr, exitCode }));
        child.stdout.on("data", readStdout);
        child.stderr.on("data", readStderr);
        child.once("error", failed);
        child.once("close", closed);
        return Effect.sync(() => {
          child.stdout.off("data", readStdout);
          child.stderr.off("data", readStderr);
          child.off("error", failed);
          child.off("close", closed);
        });
      }).pipe(
        Effect.timeoutOrElse({
          duration: USAGE_RUN_TIMEOUT_MS,
          orElse: () => Effect.fail(new AntigravityUsageFailed({ cause: new Error("The usage command timed out.") })),
        }),
      ),
    (child) => (stopUnspawned(child) ? Effect.void : stopProcessTree(child).pipe(Effect.ignore)),
  );
}

function stopsRun(text: string): boolean {
  return asksForSignIn(text) || VERIFICATION_PROMPT.test(text);
}

function jsonTexts(output: string): string[] {
  const lines = output
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter((line) => line.startsWith("{"));
  return [output.trim(), ...lines];
}

function answerRanPrompt(output: string): boolean {
  return jsonTexts(output).some((text) => {
    const answer = decodePromptAnswer(text);
    if (Option.isNone(answer)) return false;
    return (answer.value.num_turns ?? 0) > 0 || (answer.value.conversation_id?.trim() ?? "") !== "";
  });
}

function usageGroups(output: string, requestedAt: number): QuotaGroup[] | null {
  for (const text of jsonTexts(output)) {
    const answer = decodeUsageAnswer(text);
    if (Option.isSome(answer)) return quotaGroups(answer.value.command.data.groups, requestedAt);
  }
  return null;
}

function bucketFamily(id: string, groupName: string | undefined): Family {
  if (id.startsWith("gemini-argon-"))
    return { key: "gemini-argon", fallbackName: "Gemini Argon", models: ["gemini argon"] };
  if (id.startsWith("gemini-carbon-"))
    return { key: "gemini-carbon", fallbackName: "Gemini Carbon", models: ["gemini carbon"] };
  if (id.startsWith("gemini-")) return { key: "gemini", fallbackName: "Gemini", models: ["gemini"] };
  if (id.startsWith("3p-")) return { key: "3p", fallbackName: "Claude & GPT", models: ["claude", "gpt"] };
  const name = groupName?.trim() || id;
  return { key: `other:${name}`, fallbackName: name, models: [] };
}

function quotaGroups(entries: readonly UsageGroup[], requestedAt: number): QuotaGroup[] {
  const groups = new Map<string, QuotaGroup>();
  for (const entry of entries) {
    for (const bucket of entry.buckets ?? []) {
      const id = bucket.id?.trim();
      const window = id && !bucket.disabled ? usageWindow(bucket, requestedAt) : null;
      if (!id || !window) continue;
      const family = bucketFamily(id, entry.name);
      const group = groups.get(family.key) ?? {
        name: entry.name?.trim() || family.fallbackName,
        models: [...family.models],
        primary: null,
        secondary: null,
      };
      if (window.windowDurationMins === FIVE_HOUR_WINDOW_MINS)
        group.primary = group.primary ? bindingWindow(group.primary, window) : window;
      else group.secondary = group.secondary ? bindingWindow(group.secondary, window) : window;
      groups.set(family.key, group);
    }
  }
  return [...groups.values()];
}

function usageWindow(bucket: UsageBucket, requestedAt: number): UsageWindow | null {
  const remaining = bucket.remaining_fraction;
  if (remaining === undefined || !Number.isFinite(remaining)) return null;
  const windowDurationMins =
    bucket.window === "5h" ? FIVE_HOUR_WINDOW_MINS : bucket.window === "weekly" ? WEEKLY_WINDOW_MINS : null;
  if (windowDurationMins === null) return null;
  const reset = bucket.reset_time ? Date.parse(bucket.reset_time) : Number.NaN;
  const untouched =
    remaining === 1 &&
    bucket.description === undefined &&
    Math.abs(reset - requestedAt - windowDurationMins * 60_000) <= UNTOUCHED_RESET_TOLERANCE_MS;
  return {
    usedPercent: Math.max(0, Math.min(100, 100 - remaining * 100)),
    windowDurationMins,
    resetsAt: Number.isFinite(reset) && reset >= EARLIEST_RESET_MS && !untouched ? reset / 1_000 : null,
  };
}

function antigravityRateLimits(groups: readonly QuotaGroup[], model: string | null): AccountRateLimitsReadResult {
  const shown = groups.filter((group) => group.primary || group.secondary);
  const group = model ? usageGroupForModel(shown, model) : geminiGroup(shown);
  if (shown.length === 0 || (model && !group)) return NO_USAGE;
  return {
    rateLimits: { limitId: "antigravity", primary: group?.primary ?? null, secondary: group?.secondary ?? null },
    rateLimitsByLimitId: null,
    groups: shown.map((entry) => ({ ...entry, models: [...entry.models] })),
  };
}

function geminiGroup(groups: readonly QuotaGroup[]): QuotaGroup | undefined {
  return (
    groups.find((group) => group.models.includes("gemini")) ??
    groups.find((group) => group.models.some((model) => model.startsWith("gemini")))
  );
}
