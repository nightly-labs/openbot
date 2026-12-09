import { execFile, spawn } from "node:child_process";
import { constants } from "node:fs";
import { access, lstat, open, realpath, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, delimiter, dirname, extname, isAbsolute, join, posix, resolve, win32 } from "node:path";
import { promisify, stripVTControlCharacters } from "node:util";
import { olderVersion } from "@openbot/contracts/cli-version";
import { type AgentProviderId, agentProviderName } from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger } from "@openbot/logging";
import { Deferred, Effect, Fiber, Option, Result, type Scope } from "effect";
import { providerCheckTimeoutMs } from "./disk-restore";
import type { SignInRegion } from "./kimi-region";
import type { ProcessLaunch } from "./process-launch";
import { launchedProcessOutput } from "./process-launch-output";
import { type ProviderClientOperationError, providerCall, providerFailure } from "./provider-client-effects";
import { PROVIDER_PROCESS_GROUP, readProcessGroupOutput } from "./provider-process-group";

export { compareReleases, isVersion, olderVersion } from "@openbot/contracts/cli-version";

const execFileAsync = promisify(execFile);
const logger = createOpenBotLogger("provider-runtime");
const loggedStartFailures = new Set<string>();
const MINIMUM_CODEX_VERSION = [0, 156, 0] as const;
const MINIMUM_CLAUDE_VERSION = [2, 1, 232] as const;
const MINIMUM_GROK_VERSION = [1, 0, 5] as const;
const MINIMUM_CLINE_VERSION = [3, 0, 68] as const;
const MINIMUM_KIMI_VERSION = [1, 52, 0] as const;
const OLDEST_CURSOR_ACP_BUILD = "2026.09.28-64d2043";

interface ResolvedCli {
  executable: string;
  version: string;
  launchPath?: string;
  incomplete?: true;
}

export interface CodexCliInfo extends ResolvedCli {
  source: "system" | "managed";
}

export interface ClaudeCliInfo extends ResolvedCli {
  source?: "system" | "managed";
}

export interface GrokCliInfo extends ResolvedCli {
  source?: "system" | "managed";
}

export interface OpencodeCliInfo extends ResolvedCli {
  source?: "system" | "managed";
}

export interface AntigravityCliInfo extends ResolvedCli {
  source?: "system" | "managed";
}

export interface CursorCliInfo extends ResolvedCli {
  source?: "system" | "managed";
}

export interface ClineCliInfo extends ResolvedCli {
  source?: "system" | "managed";
}

export interface KimiCliInfo extends ResolvedCli {
  source?: "system" | "managed";
}

export interface HermesCliInfo extends ResolvedCli {
  source?: "system" | "managed";
}

export type AgentCliInfo =
  | CodexCliInfo
  | ClaudeCliInfo
  | GrokCliInfo
  | OpencodeCliInfo
  | AntigravityCliInfo
  | CursorCliInfo
  | ClineCliInfo
  | KimiCliInfo
  | HermesCliInfo;

export class CodexCliError extends Error {
  constructor(
    message: string,
    readonly code: "missing" | "invalid" | "outdated" | "timeout",
  ) {
    super(message);
    this.name = "CodexCliError";
  }
}

export interface CliResolveInput {
  systemCandidates?: string[];
  bundledExecutable?: string | null | undefined;
  launchProcess?: ProcessLaunch | undefined;
}

export type HermesCliResolveInput = Omit<CliResolveInput, "bundledExecutable">;

type CliResolver<Info extends AgentCliInfo, Input = CliResolveInput> = (
  input?: Input,
) => Effect.Effect<Info, ProviderClientOperationError>;

export type BundledProviderExecutables = Partial<Record<AgentProviderId, string | null | undefined>>;

export const resolveCodexCli: CliResolver<CodexCliInfo> = Effect.fn("Cli.resolveCodexCli")(
  function* (input: CliResolveInput = {}): Effect.fn.Return<CodexCliInfo, ProviderClientOperationError> {
    const bundledExecutable =
      input.bundledExecutable === undefined ? bundledCodexExecutable() : input.bundledExecutable;
    const candidates = yield* cliCandidates("codex", input.systemCandidates, bundledExecutable, input.launchProcess);
    const failures: CodexCliError[] = [];
    let firstFailedSource: "system" | "managed" | undefined;
    const configured = input.systemCandidates === undefined ? configuredCliPath("codex") : null;
    let incomplete: CodexCliInfo | undefined;

    for (const candidate of candidates) {
      if (!(yield* isExecutable(candidate.executable))) continue;

      const attempt = yield* Effect.result(
        Effect.gen(function* () {
          const { stdout, launch } = yield* readCliVersion(candidate, "codex", input.launchProcess);
          const version = parseCodexVersion(stdout);
          if (!isMinimumVersion(version, MINIMUM_CODEX_VERSION)) {
            throw new CodexCliError(sourceText("error.provider.codexOutdated", { version }), "outdated");
          }

          return { executable: candidate.executable, version, source: candidate.source, ...launch };
        }).pipe(Effect.catchDefect((cause) => Effect.fail(providerFailure(cause)))),
      );
      if (Result.isSuccess(attempt)) {
        const cli = attempt.success;
        if (cli.source === "managed" || cli.executable === configured || (yield* hasCodeModeHost(cli.executable))) {
          return cli;
        }
        incomplete ??= { ...cli, incomplete: true };
        continue;
      }
      const error = attempt.failure.cause;

      if (isCliTimeout(error)) {
        if (incomplete) return incomplete;
        throw error;
      }
      firstFailedSource ??= candidate.source;
      failures.push(
        error instanceof CodexCliError
          ? error
          : new CodexCliError(sourceText("error.provider.codexNotStarted"), "invalid"),
      );
    }

    if (incomplete) return incomplete;
    const outdated = failures.find((failure) => failure.code === "outdated");
    if (outdated) throw outdated;
    if (failures.length > 0) {
      throw new CodexCliError(
        sourceText(
          firstFailedSource === "managed"
            ? "error.provider.codexManagedNotStarted"
            : "error.provider.codexNotStartedHint",
        ),
        "invalid",
      );
    }

    throw new CodexCliError(sourceText("error.provider.codexMissing"), "missing");
  },
  Effect.catchDefect((cause) => Effect.fail(providerFailure(cause))),
);

function bundledCodexExecutable(
  platform = process.platform,
  architecture = process.arch,
  resourcesPath: string | null | undefined = process.resourcesPath,
): string | null {
  return bundledProviderExecutable("codex", platform, architecture, resourcesPath);
}

const CODEX_LAUNCHER = /^(?:volta-shim|mise|aqua-proxy)(?:\.exe)?$/iu;
const CODE_MODE_HOST = process.platform === "win32" ? "codex-code-mode-host.exe" : "codex-code-mode-host";
const LAUNCHER_HOPS = 4;
const LAUNCHER_HEAD_BYTES = 8192;
const SHELL_SCRIPT = /^#!\s*\S*\/(?:env\s+)?(?:ba|da|z)?sh\b/u;
const EXEC_LINE = /^\s*exec\s+(?:-a\s+(?:"[^"]*"|'[^']*'|\S+)\s+)?(["']?)(\/[^"'\s]+)\1(?:\s|$)/u;
const NPM_SHIM_ENTRY = /(?:%~?dp0%?|\$basedir)[\\/]+([^"%\r\n]*?@openai[\\/]codex[\\/]bin[\\/]codex\.js)/iu;
const BUN_SHIM_ENTRY = /@openai[\\/]codex[\\/]bin[\\/]codex\.js/u;
const SCOOP_SHIM_PATH = /^\s*path\s*=\s*"?([^"\r\n]+?)"?\s*$/mu;
const NPM_CODEX_TARGETS: Partial<Record<string, string>> = {
  "linux-x64": "x86_64-unknown-linux-musl",
  "linux-arm64": "aarch64-unknown-linux-musl",
  "darwin-x64": "x86_64-apple-darwin",
  "darwin-arm64": "aarch64-apple-darwin",
  "win32-x64": "x86_64-pc-windows-msvc",
  "win32-arm64": "aarch64-pc-windows-msvc",
};

const isFile = (path: string) =>
  stat(path).then(
    (info) => info.isFile(),
    () => false,
  );

async function readHead(path: string): Promise<Buffer> {
  const file = await open(path, "r");
  try {
    const { buffer, bytesRead } = await file.read(Buffer.alloc(LAUNCHER_HEAD_BYTES), 0, LAUNCHER_HEAD_BYTES, 0);
    return buffer.subarray(0, bytesRead);
  } finally {
    await file.close();
  }
}

function npmPackageFolders(codexRoot: string, name: string): string[] {
  const folders: string[] = [];
  for (let folder = join(codexRoot, "bin"); ; folder = dirname(folder)) {
    if (basename(folder) !== "node_modules") folders.push(join(folder, "node_modules", "@openai", name));
    if (dirname(folder) === folder) return folders;
  }
}

async function npmCodexProgram(entry: string): Promise<string | null> {
  const codexRoot = dirname(dirname(entry));
  if (basename(codexRoot) !== "codex" || basename(dirname(codexRoot)) !== "@openai") return null;
  const platform = `${process.platform}-${process.arch}`;
  const target = NPM_CODEX_TARGETS[platform];
  if (!target) return null;
  let vendorRoot = join(codexRoot, "vendor");
  for (const folder of npmPackageFolders(codexRoot, `codex-${platform}`)) {
    if (await isFile(join(folder, "package.json"))) {
      vendorRoot = join(folder, "vendor");
      break;
    }
  }
  const program = join(vendorRoot, target, "bin", process.platform === "win32" ? "codex.exe" : "codex");
  return (await isFile(program)) ? program : null;
}

function execWrapperTarget(script: string): string | null {
  if (!SHELL_SCRIPT.test(script)) return null;
  const targets = script.split(/\r?\n/u).flatMap((line) => EXEC_LINE.exec(line)?.[2] ?? []);
  const target = targets.length === 1 ? targets[0] : undefined;
  return target && /codex/iu.test(basename(target)) ? target : null;
}

async function windowsLauncherTarget(program: string): Promise<string | null | undefined> {
  const extension = extname(program).toLowerCase();
  if (extension === ".cmd" || extension === ".ps1") {
    const entry = NPM_SHIM_ENTRY.exec((await readHead(program)).toString("utf8"))?.[1];
    return entry ? join(dirname(program), entry) : null;
  }
  if (extension !== ".exe") return null;
  const stem = program.slice(0, -".exe".length);
  if (await isFile(`${stem}.shim`))
    return SCOOP_SHIM_PATH.exec((await readHead(`${stem}.shim`)).toString("utf8"))?.[1] ?? null;
  if (await isFile(`${stem}.bunx`)) {
    if (!BUN_SHIM_ENTRY.test((await readHead(`${stem}.bunx`)).toString("utf16le"))) return null;
    const entry = join(
      dirname(program),
      "..",
      "install",
      "global",
      "node_modules",
      "@openai",
      "codex",
      "bin",
      "codex.js",
    );
    return (await isFile(entry)) ? entry : null;
  }
  return undefined;
}

async function launcherTarget(program: string): Promise<string | null | undefined> {
  if (CODEX_LAUNCHER.test(basename(program))) return null;
  if (basename(program) === "codex.js") return npmCodexProgram(program);
  if (process.platform === "win32") return windowsLauncherTarget(program);
  const head = (await readHead(program)).toString("utf8");
  return head.startsWith("#!") ? execWrapperTarget(head) : undefined;
}

const hasCodeModeHost = Effect.fn("Cli.hasCodeModeHost")((executable: string) =>
  providerCall(async () => {
    let program = await realpath(executable);
    for (let hop = 0; hop <= LAUNCHER_HOPS; hop++) {
      const target = await launcherTarget(program);
      if (target === null) return true;
      if (target === undefined) {
        const folder = dirname(program);
        return (
          (await isFile(join(folder, CODE_MODE_HOST))) ||
          (await isFile(join(folder, "..", "codex-resources", CODE_MODE_HOST)))
        );
      }
      program = await realpath(target);
    }
    return true;
  }).pipe(Effect.orElseSucceed(() => true)),
);

export const resolveClaudeCli: CliResolver<ClaudeCliInfo> = Effect.fn("Cli.resolveClaudeCli")(
  function* (input: CliResolveInput = {}): Effect.fn.Return<ClaudeCliInfo, ProviderClientOperationError> {
    const bundledExecutable =
      input.bundledExecutable === undefined ? bundledClaudeExecutable() : input.bundledExecutable;
    const candidates = yield* cliCandidates("claude", input.systemCandidates, bundledExecutable, input.launchProcess);
    const failures: CodexCliError[] = [];
    let firstFailedSource: "system" | "managed" | undefined;

    for (const candidate of candidates) {
      if (!(yield* isExecutable(candidate.executable))) continue;

      const attempt = yield* Effect.result(
        Effect.gen(function* () {
          const { stdout, launch } = yield* readCliVersion(candidate, "claude", input.launchProcess);
          const version = parseClaudeVersion(stdout);
          if (!isMinimumVersion(version, MINIMUM_CLAUDE_VERSION)) {
            throw new CodexCliError(sourceText("error.provider.claudeOutdated", { version }), "outdated");
          }
          return { executable: candidate.executable, version, source: candidate.source, ...launch };
        }).pipe(Effect.catchDefect((cause) => Effect.fail(providerFailure(cause)))),
      );
      if (Result.isSuccess(attempt)) return attempt.success;
      const error = attempt.failure.cause;

      if (isCliTimeout(error)) throw error;
      firstFailedSource ??= candidate.source;
      failures.push(
        error instanceof CodexCliError
          ? error
          : new CodexCliError(sourceText("error.provider.claudeNotStarted"), "invalid"),
      );
    }

    const outdated = failures.find((failure) => failure.code === "outdated");
    if (outdated) throw outdated;
    if (failures.length > 0) {
      throw new CodexCliError(
        sourceText(
          firstFailedSource === "managed"
            ? "error.provider.claudeManagedNotStarted"
            : "error.provider.claudeNotStartedHint",
        ),
        "invalid",
      );
    }

    throw new CodexCliError(sourceText("error.provider.claudeMissing"), "missing");
  },
  Effect.catchDefect((cause) => Effect.fail(providerFailure(cause))),
);

function bundledClaudeExecutable(
  platform = process.platform,
  architecture = process.arch,
  resourcesPath: string | null | undefined = process.resourcesPath,
): string | null {
  return bundledProviderExecutable("claude", platform, architecture, resourcesPath);
}

export const resolveGrokCli: CliResolver<GrokCliInfo> = Effect.fn("Cli.resolveGrokCli")(
  function* (input: CliResolveInput = {}): Effect.fn.Return<GrokCliInfo, ProviderClientOperationError> {
    const bundledExecutable = input.bundledExecutable === undefined ? bundledGrokExecutable() : input.bundledExecutable;
    const candidates = yield* cliCandidates("grok", input.systemCandidates, bundledExecutable, input.launchProcess);
    const failures: CodexCliError[] = [];

    for (const candidate of candidates) {
      if (!(yield* isExecutable(candidate.executable))) continue;

      const attempt = yield* Effect.result(
        Effect.gen(function* () {
          const { stdout, launch } = yield* readCliVersion(candidate, "grok", input.launchProcess);
          const version = parseGrokVersion(stdout);
          if (!isMinimumVersion(version, MINIMUM_GROK_VERSION)) {
            throw new CodexCliError(sourceText("error.provider.grokOutdated", { version }), "outdated");
          }
          return { executable: candidate.executable, version, source: candidate.source, ...launch };
        }).pipe(Effect.catchDefect((cause) => Effect.fail(providerFailure(cause)))),
      );
      if (Result.isSuccess(attempt)) return attempt.success;
      const error = attempt.failure.cause;

      if (isCliTimeout(error)) throw error;
      failures.push(
        error instanceof CodexCliError
          ? error
          : new CodexCliError(sourceText("error.provider.grokNotStarted"), "invalid"),
      );
    }

    const outdated = failures.find((failure) => failure.code === "outdated");
    if (outdated) throw outdated;
    if (failures.length > 0) {
      throw new CodexCliError(sourceText("error.provider.grokNotStartedHint"), "invalid");
    }

    throw new CodexCliError(sourceText("error.provider.grokMissing"), "missing");
  },
  Effect.catchDefect((cause) => Effect.fail(providerFailure(cause))),
);

export const resolveOpencodeCli: CliResolver<OpencodeCliInfo> = Effect.fn("Cli.resolveOpencodeCli")(
  function* (input: CliResolveInput = {}): Effect.fn.Return<OpencodeCliInfo, ProviderClientOperationError> {
    const bundledExecutable =
      input.bundledExecutable === undefined ? bundledOpencodeExecutable() : input.bundledExecutable;
    const candidates = yield* cliCandidates("opencode", input.systemCandidates, bundledExecutable, input.launchProcess);
    let found = false;
    for (const candidate of candidates) {
      if (!(yield* isExecutable(candidate.executable))) continue;
      found = true;
      const attempt = yield* Effect.result(
        Effect.gen(function* () {
          const { stdout, launch } = yield* readCliVersion(candidate, "opencode", input.launchProcess);
          const version = parseOpencodeVersion(stdout);
          return { executable: candidate.executable, version, source: candidate.source, ...launch };
        }).pipe(Effect.catchDefect((cause) => Effect.fail(providerFailure(cause)))),
      );
      if (Result.isSuccess(attempt)) return attempt.success;
      const error = attempt.failure.cause;

      if (isCliTimeout(error)) throw error;
    }
    throw new CodexCliError(
      found ? sourceText("error.provider.opencodeNotStarted") : sourceText("error.provider.opencodeMissing"),
      found ? "invalid" : "missing",
    );
  },
  Effect.catchDefect((cause) => Effect.fail(providerFailure(cause))),
);

export const resolveAntigravityCli: CliResolver<AntigravityCliInfo> = Effect.fn("Cli.resolveAntigravityCli")(
  function* (input: CliResolveInput = {}): Effect.fn.Return<AntigravityCliInfo, ProviderClientOperationError> {
    const override = input.systemCandidates ?? [configuredCliPath("antigravity")].filter((path) => path !== null);
    const candidates =
      override.length > 0
        ? override.map((executable) => ({ executable, source: "system" as const }))
        : input.bundledExecutable
          ? [{ executable: input.bundledExecutable, source: "managed" as const }]
          : [];
    let found = false;
    for (const candidate of candidates) {
      if (!(yield* isExecutable(candidate.executable))) continue;
      found = true;
      const attempt = yield* Effect.result(
        Effect.gen(function* () {
          const { stdout, launch } = yield* readCliVersion(candidate, "antigravity", input.launchProcess);
          return {
            executable: candidate.executable,
            version: parseAntigravityVersion(stdout),
            source: candidate.source,
            ...launch,
          };
        }).pipe(Effect.catchDefect((cause) => Effect.fail(providerFailure(cause)))),
      );
      if (Result.isSuccess(attempt)) return attempt.success;
      if (isCliTimeout(attempt.failure.cause)) return yield* Effect.fail(attempt.failure);
    }
    if (!found && override.length > 0)
      throw new CodexCliError(sourceText("error.provider.antigravityOverrideInvalid"), "invalid");
    throw new CodexCliError(
      found ? sourceText("error.provider.antigravityNotStarted") : sourceText("error.provider.antigravityMissing"),
      found ? "invalid" : "missing",
    );
  },
  Effect.catchDefect((cause) => Effect.fail(providerFailure(cause))),
);

function parseAntigravityVersion(output: string): string {
  const version = /^\s*(\d+\.\d+\.\d+)\s*$/u.exec(output)?.[1];
  if (!version) throw new CodexCliError(sourceText("error.provider.antigravityVersionUnreadable"), "invalid");
  return version;
}

export const CURSOR_MANIFEST = "cursor-package.json";

export const resolveCursorCli: CliResolver<CursorCliInfo> = Effect.fn("Cli.resolveCursorCli")(
  function* (input: CliResolveInput = {}): Effect.fn.Return<CursorCliInfo, ProviderClientOperationError> {
    const candidates = yield* cliCandidates(
      "cursor",
      input.systemCandidates,
      input.bundledExecutable ?? null,
      input.launchProcess,
    );
    let found = false;
    for (const candidate of candidates) {
      if (!(yield* isExecutable(candidate.executable))) continue;
      const attempt = yield* Effect.result(
        Effect.gen(function* () {
          const { stdout, launch } = yield* readCliVersion(candidate, "cursor", input.launchProcess);
          const version = parseCursorVersion(stdout);
          return { executable: candidate.executable, version, source: candidate.source, ...launch };
        }).pipe(Effect.catchDefect((cause) => Effect.fail(providerFailure(cause)))),
      );
      if (Result.isSuccess(attempt)) {
        if (olderVersion(attempt.success.version, OLDEST_CURSOR_ACP_BUILD)) continue;
        return attempt.success;
      }
      found = true;
      const error = attempt.failure.cause;

      if (isCliTimeout(error)) throw error;
    }
    throw new CodexCliError(
      found ? sourceText("error.provider.cursorNotStarted") : sourceText("error.provider.cursorMissing"),
      found ? "invalid" : "missing",
    );
  },
  Effect.catchDefect((cause) => Effect.fail(providerFailure(cause))),
);

export const resolveHermesCli: CliResolver<HermesCliInfo, HermesCliResolveInput> = Effect.fn("Cli.resolveHermesCli")(
  function* (input: HermesCliResolveInput = {}): Effect.fn.Return<HermesCliInfo, ProviderClientOperationError> {
    const candidates = yield* cliCandidates("hermes", input.systemCandidates, null, input.launchProcess);
    let found = false;
    for (const candidate of candidates) {
      if (!(yield* isExecutable(candidate.executable))) continue;
      found = true;
      const read = (args: readonly string[]) =>
        Effect.gen(function* () {
          const { stdout, launch } = yield* readCliVersion(candidate, "hermes", input.launchProcess, args);
          return {
            executable: candidate.executable,
            version: parseHermesVersion(stdout),
            source: "system" as const,
            ...launch,
          };
        }).pipe(Effect.catchDefect((cause) => Effect.fail(providerFailure(cause))));
      const quick = yield* Effect.result(read(["acp", "--version"]));
      const attempt =
        Result.isSuccess(quick) || isCliTimeout(quick.failure.cause)
          ? quick
          : yield* Effect.result(read(["--version"]));
      if (Result.isSuccess(attempt)) return attempt.success;
      const error = attempt.failure.cause;

      if (isCliTimeout(error)) throw error;
    }
    throw new CodexCliError(
      found ? sourceText("error.provider.hermesNotStarted") : sourceText("error.provider.hermesMissing"),
      found ? "invalid" : "missing",
    );
  },
  Effect.catchDefect((cause) => Effect.fail(providerFailure(cause))),
);

function parseHermesVersion(output: string): string {
  const version = output.match(/^(?:Hermes Agent v)?(\d+\.\d+\.\d+)\b/mu)?.[1];
  if (!version) throw new CodexCliError(sourceText("error.provider.hermesVersionUnreadable"), "invalid");
  return version;
}

function parseCursorVersion(output: string): string {
  const version = output.trim();
  if (!/^\d{4}\.\d{2}\.\d{2}(?:-\d{2}-\d{2}-\d{2})?-[0-9a-f]{7,40}$/u.test(version)) {
    throw new CodexCliError(sourceText("error.provider.cursorVersionUnreadable"), "invalid");
  }
  return version;
}

export function parseCursorManifestVersion(manifest: string): string {
  let version: unknown = null;
  try {
    const value = JSON.parse(manifest);
    if (isDynamicRecord(value)) version = value.version;
  } catch {}
  if (typeof version !== "string") {
    throw new CodexCliError(sourceText("error.provider.cursorVersionUnreadable"), "invalid");
  }
  return parseCursorVersion(version);
}

export const resolveClineCli: CliResolver<ClineCliInfo> = Effect.fn("Cli.resolveClineCli")(
  function* (input: CliResolveInput = {}): Effect.fn.Return<ClineCliInfo, ProviderClientOperationError> {
    const candidates = yield* cliCandidates(
      "cline",
      input.systemCandidates,
      input.bundledExecutable ?? null,
      input.launchProcess,
    );
    const failures: CodexCliError[] = [];
    for (const candidate of candidates) {
      if (!(yield* isExecutable(candidate.executable))) continue;
      const attempt = yield* Effect.result(
        Effect.gen(function* () {
          const { stdout, launch } = yield* readCliVersion(candidate, "cline", input.launchProcess);
          const version = parseClineVersion(stdout);
          if (!isMinimumVersion(version, MINIMUM_CLINE_VERSION)) {
            throw new CodexCliError(sourceText("error.provider.clineOutdated", { version }), "outdated");
          }
          return { executable: candidate.executable, version, source: candidate.source, ...launch };
        }).pipe(Effect.catchDefect((cause) => Effect.fail(providerFailure(cause)))),
      );
      if (Result.isSuccess(attempt)) return attempt.success;
      const error = attempt.failure.cause;

      if (isCliTimeout(error)) throw error;
      failures.push(
        error instanceof CodexCliError
          ? error
          : new CodexCliError(sourceText("error.provider.clineNotStarted"), "invalid"),
      );
    }
    throw (
      failures.find((failure) => failure.code === "outdated") ??
      failures[0] ??
      new CodexCliError(sourceText("error.provider.clineMissing"), "missing")
    );
  },
  Effect.catchDefect((cause) => Effect.fail(providerFailure(cause))),
);

export const resolveKimiCli: CliResolver<KimiCliInfo> = Effect.fn("Cli.resolveKimiCli")(
  function* (input: CliResolveInput = {}): Effect.fn.Return<KimiCliInfo, ProviderClientOperationError> {
    const candidates = yield* cliCandidates(
      "kimi",
      input.systemCandidates,
      input.bundledExecutable ?? null,
      input.launchProcess,
    );
    const failures: CodexCliError[] = [];
    for (const candidate of candidates) {
      if (!(yield* isExecutable(candidate.executable))) continue;
      const attempt = yield* Effect.result(
        Effect.gen(function* () {
          const { stdout, launch } = yield* readCliVersion(candidate, "kimi", input.launchProcess);
          const version = parseKimiVersion(stdout);
          if (!isMinimumVersion(version, MINIMUM_KIMI_VERSION)) {
            throw new CodexCliError(sourceText("error.provider.kimiOutdated", { version }), "outdated");
          }
          return { executable: candidate.executable, version, source: candidate.source, ...launch };
        }).pipe(Effect.catchDefect((cause) => Effect.fail(providerFailure(cause)))),
      );
      if (Result.isSuccess(attempt)) return attempt.success;
      const error = attempt.failure.cause;

      if (isCliTimeout(error)) throw error;
      failures.push(
        error instanceof CodexCliError
          ? error
          : new CodexCliError(sourceText("error.provider.kimiNotStarted"), "invalid"),
      );
    }
    throw (
      failures.find((failure) => failure.code === "outdated") ??
      failures[0] ??
      new CodexCliError(sourceText("error.provider.kimiMissing"), "missing")
    );
  },
  Effect.catchDefect((cause) => Effect.fail(providerFailure(cause))),
);

export const kimiLoginArgs = Effect.fn("Cli.kimiLoginArgs")(function* (
  cli: { executable: string; launchPath?: string },
  env: Readonly<Record<string, string>>,
  options: { code: boolean; region: SignInRegion },
): Effect.fn.Return<readonly string[], ProviderClientOperationError> {
  const target = cliSpawnTarget(cli.executable, ["login", "--help"]);
  const probe = Effect.tryPromise({
    try: (signal) =>
      execFileAsync(target.command, target.args, {
        signal,
        timeout: CLI_VERSION_TIMEOUT_MS,
        maxBuffer: 64 * 1024,
        windowsHide: process.platform === "win32",
        windowsVerbatimArguments: target.windowsVerbatimArguments,
        env: { ...process.env, ...cliPathEnvironment(cli), ...env },
      }),
    catch: (cause) => {
      const timedOut = isDynamicRecord(cause) && cause.killed === true;
      return providerFailure(
        new CodexCliError(
          timedOut
            ? sourceText("error.provider.cliTimedOutRefresh", { provider: agentProviderName("kimi") })
            : sourceText("error.provider.noCodeSignIn", { provider: agentProviderName("kimi") }),
          timedOut ? "timeout" : "invalid",
        ),
      );
    },
  });
  const output = options.code ? yield* probe : yield* Effect.orElseSucceed(probe, () => ({ stdout: "", stderr: "" }));
  const help = stripVTControlCharacters(`${output.stdout}\n${output.stderr}`);
  if (/\bkimi\b/i.test(help)) {
    if (/--json(?:\s|[,=]|$)/u.test(help)) return options.code ? ["login", "--json"] : ["login"];
    if (/--region\b/u.test(help) && /device-code/u.test(help)) return ["login", "--region", options.region];
  }
  if (!options.code) return ["login"];
  return yield* providerFailure(
    new CodexCliError(sourceText("error.provider.noCodeSignIn", { provider: agentProviderName("kimi") }), "invalid"),
  );
});

function bundledOpencodeExecutable(
  platform = process.platform,
  architecture = process.arch,
  resourcesPath: string | null | undefined = process.resourcesPath,
): string | null {
  return bundledProviderExecutable("opencode", platform, architecture, resourcesPath);
}

function bundledGrokExecutable(
  platform = process.platform,
  architecture = process.arch,
  resourcesPath: string | null | undefined = process.resourcesPath,
): string | null {
  return bundledProviderExecutable("grok", platform, architecture, resourcesPath);
}

function bundledProviderExecutable(
  provider: AgentProviderId,
  platform: NodeJS.Platform,
  architecture: string,
  resourcesPath: string | null | undefined,
): string | null {
  const targetPlatform =
    platform === "darwin" && (architecture === "arm64" || architecture === "x64")
      ? "mac"
      : platform === "linux" && (architecture === "x64" || architecture === "arm64")
        ? "linux"
        : platform === "win32" && architecture === "x64"
          ? "win"
          : null;
  if (!targetPlatform) return null;

  const executable = platform === "win32" ? `${provider}.exe` : provider;
  if (!resourcesPath) {
    return resolve("build", provider, targetPlatform, architecture, "bin", executable);
  }

  const targetPath = platform === "win32" ? win32 : posix;
  return targetPath.join(resourcesPath, provider, targetPlatform, architecture, "bin", executable);
}

export function parseCodexVersion(output: string): string {
  const match = output.match(/(?:codex-cli\s+)?(\d+)\.(\d+)\.(\d+)/i);
  if (!match) throw new CodexCliError(sourceText("error.provider.codexVersionUnreadable"), "invalid");
  return `${Number(match[1])}.${Number(match[2])}.${Number(match[3])}`;
}

export function parseClaudeVersion(output: string): string {
  const match = output.match(/(\d+)\.(\d+)\.(\d+)(?:\s+\(Claude Code\))?/i);
  if (!match) throw new CodexCliError(sourceText("error.provider.claudeVersionUnreadable"), "invalid");
  return `${Number(match[1])}.${Number(match[2])}.${Number(match[3])}`;
}

export function parseGrokVersion(output: string): string {
  const match = output.match(/(?:grok(?:-cli)?\s+)?v?(\d+)\.(\d+)\.(\d+)/i);
  if (!match) throw new CodexCliError(sourceText("error.provider.grokVersionUnreadable"), "invalid");
  return `${Number(match[1])}.${Number(match[2])}.${Number(match[3])}`;
}

export function parseOpencodeVersion(output: string): string {
  const match = output.trim().match(/^(?:opencode\s+)?v?(\d+)\.(\d+)\.(\d+)(?:[-+][\w.-]+)?$/i);
  if (!match) throw new CodexCliError(sourceText("error.provider.opencodeVersionUnreadable"), "invalid");
  return `${Number(match[1])}.${Number(match[2])}.${Number(match[3])}`;
}

export function parseClineVersion(output: string): string {
  const match = output.trim().match(/^(?:cline\s+)?v?(\d+)\.(\d+)\.(\d+)(?:[-+][\w.-]+)?$/i);
  if (!match) throw new CodexCliError(sourceText("error.provider.clineVersionUnreadable"), "invalid");
  return `${Number(match[1])}.${Number(match[2])}.${Number(match[3])}`;
}

export function parseKimiVersion(output: string): string {
  const match = output.trim().match(/^(?:kimi,?\s+version\s+)?v?(\d+)\.(\d+)\.(\d+)(?:[-+.][\w.-]+)?$/i);
  if (!match) throw new CodexCliError(sourceText("error.provider.kimiVersionUnreadable"), "invalid");
  return `${Number(match[1])}.${Number(match[2])}.${Number(match[3])}`;
}

export function parseBunVersion(output: string): string {
  const match = output.trim().match(/^v?(\d+)\.(\d+)\.(\d+)(?:[-+][\w.-]+)?$/);
  if (!match) throw new CodexCliError(sourceText("error.provider.bunVersionUnreadable"), "invalid");
  return `${Number(match[1])}.${Number(match[2])}.${Number(match[3])}`;
}

export function claudeTakesPromptSnapshotFlag(version: string): boolean {
  return isMinimumVersion(version, [2, 1, 263]);
}

export function codexTakesDynamicSubagentTools(version: string): boolean {
  return isMinimumVersion(version, [0, 162, 0]);
}

export function codexTakesMcpToolListChanged(version: string): boolean {
  return isMinimumVersion(version, [0, 164, 0]);
}

export function antigravityTakesStateFolders(version: string): boolean {
  return isMinimumVersion(version, [1, 5, 3]);
}

export function antigravityReportsUsage(version: string): boolean {
  return isMinimumVersion(version, [1, 5, 16]);
}

export function antigravityHasUsageCommand(version: string): boolean {
  return isMinimumVersion(version, [1, 5, 22]);
}

function isMinimumVersion(version: string, minimum: readonly number[]): boolean {
  const parts = version.split(".").map(Number);
  for (const [index, required] of minimum.entries()) {
    const part = parts[index] ?? Number.NaN;
    if (part > required) return true;
    if (part < required) return false;
  }
  return true;
}

const resolveNativeCli = Effect.fn("Cli.resolveNativeCli")(function* (
  provider: NativeCliProvider,
  input: CliResolveInput = {},
): Effect.fn.Return<AgentCliInfo, ProviderClientOperationError> {
  const candidates = yield* cliCandidates(
    provider,
    input.systemCandidates,
    input.bundledExecutable ?? null,
    input.launchProcess,
  );
  let found = false;
  let outdated: CodexCliError | undefined;
  let failedSource: "system" | "managed" | undefined;
  let windowsBlocked = false;
  for (const candidate of candidates) {
    if (provider === "muse" && isWindowsLauncherScript(candidate.executable)) continue;
    if (!(yield* isExecutable(candidate.executable))) continue;
    found = true;
    const attempt = yield* Effect.result(
      Effect.gen(function* () {
        const { stdout, launch } = yield* readCliVersion(candidate, provider, input.launchProcess);
        const version = NATIVE_VERSION_PARSERS[provider](stdout);
        if (provider === "pi" && !isMinimumVersion(version, [1, 1, 0]))
          throw new CodexCliError(sourceText("error.provider.piOutdated", { version }), "outdated");
        return { executable: candidate.executable, version, source: candidate.source, ...launch };
      }).pipe(Effect.catchDefect((cause) => Effect.fail(providerFailure(cause)))),
    );
    if (Result.isSuccess(attempt)) return attempt.success;
    const cause = attempt.failure.cause;
    if (cause instanceof CodexCliError && cause.code === "outdated") outdated = cause;
    else if (isCliTimeout(cause)) return yield* Effect.fail(attempt.failure);
    else {
      failedSource ??= candidate.source;
      windowsBlocked ||= isWindowsSpawnBlock(cause);
      const failure = startFailure(cause);
      const logged = `${candidate.executable}\0${failure.code}\0${failure.signal ?? ""}`;
      if (!loggedStartFailures.has(logged)) {
        loggedStartFailures.add(logged);
        logger.warn("Provider CLI did not start.", { provider, source: candidate.source, ...failure });
      }
    }
  }
  if (outdated) return yield* Effect.fail(providerFailure(outdated));
  const key = !found
    ? "error.provider.nativeMissing"
    : windowsBlocked
      ? "error.provider.windowsBlocked"
      : failedSource === "managed"
        ? "error.provider.nativeManagedNotStarted"
        : "error.provider.nativeNotStarted";
  return yield* Effect.fail(
    providerFailure(
      new CodexCliError(sourceText(key, { provider: agentProviderName(provider) }), found ? "invalid" : "missing"),
    ),
  );
});

function isWindowsSpawnBlock(cause: unknown): boolean {
  return (
    process.platform === "win32" &&
    isDynamicRecord(cause) &&
    cause.code === "UNKNOWN" &&
    typeof cause.syscall === "string" &&
    cause.syscall.startsWith("spawn")
  );
}

function startFailure(cause: unknown): { code: string | number | null; signal?: string } {
  if (cause instanceof CodexCliError) return { code: cause.code };
  if (!isDynamicRecord(cause)) return { code: null };
  const code = typeof cause.code === "string" || typeof cause.code === "number" ? cause.code : null;
  return typeof cause.signal === "string" ? { code, signal: cause.signal } : { code };
}

export const resolvePiCli = (input?: CliResolveInput) => resolveNativeCli("pi", input);
export const resolveMuseCli = (input?: CliResolveInput) => resolveNativeCli("muse", input);
export const resolveDevinCli = (input?: CliResolveInput) => resolveNativeCli("devin", input);
export const resolveCopilotCli = (input?: CliResolveInput) => resolveNativeCli("copilot", input);
export const resolveMistralCli = (input?: CliResolveInput) => resolveNativeCli("mistral", input);

export const resolveCommandCodeCli = (input?: CliResolveInput) => resolveNativeCli("commandcode", input);

function parsePiVersion(output: string): string {
  const match = output.trim().match(/(?:^|\s)v?(\d+\.\d+\.\d+)(?:[-+][\w.-]+)?(?:\s|$)/u);
  if (!match?.[1])
    throw new CodexCliError(sourceText("error.provider.nativeVersionUnreadable", { provider: "Pi" }), "invalid");
  return match[1];
}
function parseMuseVersion(output: string): string {
  const match = output.match(/\b\d+\.\d+\.\d+-R\d+(?:\.\d+)?\b/u) ?? output.match(/\b\d+\.\d+\.\d+\b/u);
  if (!match)
    throw new CodexCliError(sourceText("error.provider.nativeVersionUnreadable", { provider: "Muse" }), "invalid");
  return match[0];
}

function parseDevinVersion(output: string): string {
  const match = output.match(/\bdevin[ \t]+v?(\d+\.\d+\.\d+)\b/iu) ?? output.match(/\b\d+\.\d+\.\d+\b/u);
  if (!match)
    throw new CodexCliError(sourceText("error.provider.nativeVersionUnreadable", { provider: "Devin" }), "invalid");
  return match[1] ?? match[0];
}

function parseCopilotVersion(output: string): string {
  const match = output.match(/\bCopilot CLI[ \t]+v?(\d+\.\d+\.\d+)\b/iu) ?? output.match(/\b\d+\.\d+\.\d+\b/u);
  if (!match)
    throw new CodexCliError(
      sourceText("error.provider.nativeVersionUnreadable", { provider: "GitHub Copilot" }),
      "invalid",
    );
  return match[1] ?? match[0];
}

function parseMistralVersion(output: string): string {
  const match = output.match(/\bvibe-acp[ \t]+v?(\d+\.\d+\.\d+)\b/iu) ?? output.match(/\b\d+\.\d+\.\d+\b/u);
  if (!match)
    throw new CodexCliError(
      sourceText("error.provider.nativeVersionUnreadable", { provider: "Mistral Vibe" }),
      "invalid",
    );
  return match[1] ?? match[0];
}

export const COPILOT_ENV: Readonly<Record<string, string>> = { COPILOT_AUTO_UPDATE: "false" };

export const ANTIGRAVITY_UPDATE_ENV: Readonly<Record<string, string>> = { AGY_CLI_DISABLE_AUTO_UPDATE: "true" };

export const COMMANDCODE_ENV: Readonly<Record<string, string>> = {
  COMMANDCODE_SKIP_UPDATES: "1",
  DO_NOT_TRACK: "1",
};

const VERSION_READ_ENV: Partial<Record<AgentProviderId, Readonly<Record<string, string>>>> = {
  copilot: COPILOT_ENV,
  antigravity: ANTIGRAVITY_UPDATE_ENV,
  commandcode: COMMANDCODE_ENV,
};

type NativeCliProvider = "pi" | "muse" | "devin" | "copilot" | "mistral" | "antigravity" | "commandcode";

export const NATIVE_VERSION_PARSERS: Readonly<Record<NativeCliProvider, (output: string) => string>> = {
  pi: parsePiVersion,
  muse: parseMuseVersion,
  devin: parseDevinVersion,
  copilot: parseCopilotVersion,
  mistral: parseMistralVersion,
  antigravity: parseAntigravityVersion,
  commandcode: (output) => {
    const match = output.match(/\b(\d+\.\d+\.\d+)\b/u);
    if (!match?.[1])
      throw new CodexCliError(
        sourceText("error.provider.nativeVersionUnreadable", { provider: "Command Code CLI" }),
        "invalid",
      );
    return match[1];
  },
};

export function resolveInstalledFirst<Cli extends AgentCliInfo, E>(
  resolve: (input: { bundledExecutable?: string | null }) => Effect.Effect<Cli, E>,
  bundledExecutable: string | null | undefined,
  preferInstalled: boolean,
  installedChosen = false,
): Effect.Effect<Cli, E> {
  return chooseInstalledFirst(resolve, bundledExecutable, preferInstalled, installedChosen).pipe(
    Effect.map((choice) => choice.cli),
  );
}

export interface InstalledFirstChoice<Cli> {
  readonly cli: Cli;
  readonly passedOver: {
    readonly source: "system" | "managed";
    readonly version: string;
    readonly incomplete?: boolean;
  } | null;
}

const OPTIONAL_INSTALLED_CLI_WAIT_MS = 20_000;
const SKIP_HUNG_INSTALLED_CLI_MS = 10 * 60_000;

interface InstalledCliCheck {
  waitedOut: boolean;
  hungAt: number | null;
}

const installedCliChecks = new Map<string, InstalledCliCheck>();

function isTimeoutFailure(failure: unknown): boolean {
  return isDynamicRecord(failure) && isCliTimeout(failure.cause);
}

function settleInstalledCliCheck(key: string, check: InstalledCliCheck, hung: boolean): void {
  if (installedCliChecks.get(key) !== check) return;
  if (hung && check.waitedOut) check.hungAt = Date.now();
  else installedCliChecks.delete(key);
}

function skipsInstalledCli(key: string): boolean {
  const hungAt = installedCliChecks.get(key)?.hungAt ?? null;
  return hungAt !== null && Date.now() - hungAt < SKIP_HUNG_INSTALLED_CLI_MS;
}

function optionalInstalledCli<Cli, E>(
  installed: Effect.Effect<Cli, E>,
  key: string,
  backgroundScope: Scope.Closeable | undefined,
) {
  const withinWait = <A>(effect: Effect.Effect<A>) =>
    effect.pipe(Effect.timeoutOption(providerCheckTimeoutMs(OPTIONAL_INSTALLED_CLI_WAIT_MS)));
  return Effect.gen(function* () {
    if (skipsInstalledCli(key)) return null;
    const running = installedCliChecks.get(key);
    if (running && running.hungAt === null) {
      if (running.waitedOut) return null;
      const own = yield* withinWait(Effect.result(installed));
      return Option.isSome(own) && Result.isSuccess(own.value) ? own.value.success : null;
    }
    const check: InstalledCliCheck = { waitedOut: false, hungAt: null };
    installedCliChecks.set(key, check);
    const read = installed.pipe(
      Effect.result,
      Effect.tap((result) =>
        Effect.sync(() =>
          settleInstalledCliCheck(key, check, Result.isFailure(result) && isTimeoutFailure(result.failure)),
        ),
      ),
      Effect.onInterrupt(() => Effect.sync(() => settleInstalledCliCheck(key, check, false))),
    );
    const fiber = yield* backgroundScope && backgroundScope.state._tag !== "Closed"
      ? Effect.forkIn(read, backgroundScope)
      : Effect.forkChild(read);
    const answer = yield* withinWait(Fiber.join(fiber));
    if (Option.isNone(answer)) {
      check.waitedOut = true;
      return null;
    }
    return Result.isSuccess(answer.value) ? answer.value.success : null;
  });
}

export function chooseInstalledFirst<Cli extends AgentCliInfo, E>(
  resolve: (input: { bundledExecutable?: string | null }) => Effect.Effect<Cli, E>,
  bundledExecutable: string | null | undefined,
  preferInstalled: boolean,
  installedChosen = false,
  backgroundScope?: Scope.Closeable,
): Effect.Effect<InstalledFirstChoice<Cli>, E> {
  const copy = resolve(bundledExecutable === undefined ? {} : { bundledExecutable });
  const installed = resolve({ bundledExecutable: null });
  const installedCli = installed.pipe(Effect.orElseSucceed(() => null));
  const choose = (resolved: Cli, installed: Cli | null): InstalledFirstChoice<Cli> => {
    if (resolved.source !== "managed" || installed?.source !== "system") return { cli: resolved, passedOver: null };
    const asNew = installed.version === resolved.version || olderVersion(resolved.version, installed.version);
    if (preferInstalled && (installedChosen || (asNew && !installed.incomplete))) {
      const copyOffered = installed.incomplete || olderVersion(installed.version, resolved.version);
      return { cli: installed, passedOver: copyOffered ? { source: "managed", version: resolved.version } : null };
    }
    return {
      cli: resolved,
      passedOver: {
        source: "system",
        version: installed.version,
        ...(installed.incomplete ? { incomplete: true } : {}),
      },
    };
  };
  return Effect.gen(function* () {
    if (bundledExecutable) {
      const installedCheck = installedChosen
        ? installedCli
        : optionalInstalledCli(installed, bundledExecutable, backgroundScope);
      const [resolved, installedFound] = yield* Effect.all([copy, installedCheck], { concurrency: 2 });
      return choose(resolved, installedFound);
    }
    const resolved = yield* copy;
    return resolved.source === "managed" ? choose(resolved, yield* installedCli) : { cli: resolved, passedOver: null };
  });
}

function cliCommandName(provider: AgentProviderId, platform: NodeJS.Platform = process.platform): string {
  if (provider === "cursor") return "cursor-agent";
  if (provider === "mistral") return "vibe-acp";
  if (provider === "commandcode") return platform === "win32" ? "cmdc" : "cmd";
  return provider;
}

/** The sign-in command as the user must type it on this platform, for hints built from CLI text. */
export function providerLoginCommand(provider: AgentProviderId, platform: NodeJS.Platform = process.platform): string {
  return `${cliCommandName(provider, platform)} login`;
}

const LOGIN_HINT = /`\s*(?:cmd|cmdc|command-code|commandcode)\s+login([^`]*)`/gu;

/**
 * Command Code's own text says "Run `cmd login` in a terminal", which on Windows names the shell's
 * `cmd.exe` rather than the `cmdc` CLI. Rewrite the hint to the command that actually works here.
 */
export function rewriteLoginHint(
  text: string,
  provider: AgentProviderId,
  platform: NodeJS.Platform = process.platform,
): string {
  if (provider !== "commandcode") return text;
  return text.replace(LOGIN_HINT, (_hint, rest: string) => `\`${providerLoginCommand(provider, platform)}${rest}\``);
}

export function configuredCliPath(provider: AgentProviderId): string | null {
  return process.env[`OPENBOT_${provider.toUpperCase()}_PATH`]?.trim() || null;
}

const cliCandidates = Effect.fn("Cli.candidates")(function* (
  provider: AgentProviderId,
  systemCandidates: string[] | undefined,
  bundledExecutable: string | null,
  launchProcess: ProcessLaunch | undefined,
) {
  const override = systemCandidates === undefined ? configuredCliPath(provider) : null;
  const system = (systemCandidates ?? (yield* collectCandidates(provider, override ?? undefined, launchProcess))).map(
    (executable) => ({
      executable,
      source: "system" as const,
    }),
  );
  const managed = bundledExecutable ? [{ executable: bundledExecutable, source: "managed" as const }] : [];
  return (override ? [...system, ...managed] : [...managed, ...system]).filter(
    (candidate, index, all) => all.findIndex((other) => other.executable === candidate.executable) === index,
  );
});

const collectCandidates = Effect.fn("Cli.collectCandidates")(function* (
  provider: AgentProviderId,
  configuredPath: string | undefined,
  launchProcess: ProcessLaunch | undefined,
) {
  const candidates: string[] = [];
  const override = configuredPath?.trim();
  if (override) return [override];
  const command = cliCommandName(provider);
  if (process.platform === "win32") {
    const searchPath = windowsPathWithRegistry(process.env, yield* windowsRegistryPathFolders());
    const commands = provider === "commandcode" ? commandCodePathCommands("win32") : [command];
    for (const candidateCommand of commands) {
      const stdout = yield* providerCall(() => windowsWhere(candidateCommand, searchPath, launchProcess)).pipe(
        Effect.catch(() => Effect.succeed("")),
      );
      candidates.push(
        ...stdout
          .split(/\r?\n/u)
          .map((path) => path.trim())
          .filter((path) => isWindowsRunnable(path, process.env.PATHEXT)),
      );
    }
    candidates.push(...windowsFallbackPaths(provider));
  } else {
    const folders = yield* loginSearchPath();
    const commands = provider === "commandcode" ? commandCodePathCommands(process.platform) : [command];
    for (const candidateCommand of commands) {
      for (const folder of folders) {
        if (isAbsolute(folder)) candidates.push(join(folder, candidateCommand));
      }
    }
    candidates.push(...posixFallbackPaths(provider));
  }
  return [...new Set(candidates)];
});

export function commandCodePathCommands(platform: NodeJS.Platform = process.platform): string[] {
  return platform === "win32"
    ? ["cmdc", "command-code.cmd", "commandcode.cmd", "command-code", "commandcode"]
    : ["cmd", "command-code", "commandcode"];
}

const WINDOWS_PATH_KEYS = [
  "HKCU\\Environment",
  "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Environment",
];

const REGISTRY_PATH_REUSE_MS = 5 * 60_000;
const WINDOWS_LOOKUP_REUSE_MS = 10 * 60_000;
const WINDOWS_LOOKUP_MISS_REUSE_MS = 60_000;
const WHERE_NOT_FOUND_EXIT_CODE = 1;

interface WindowsLookup {
  readonly stdout: Promise<string>;
  settledAt: number | null;
  found: boolean;
}

const windowsLookups = new Map<string, WindowsLookup>();

function windowsLookupFresh(lookup: WindowsLookup, now: number): boolean {
  if (lookup.settledAt === null) return true;
  return now - lookup.settledAt < (lookup.found ? WINDOWS_LOOKUP_REUSE_MS : WINDOWS_LOOKUP_MISS_REUSE_MS);
}

export function sharedWindowsLookup(key: string, read: () => Promise<string>): Promise<string> {
  const now = Date.now();
  const kept = windowsLookups.get(key);
  if (kept && windowsLookupFresh(kept, now)) return kept.stdout;
  for (const [otherKey, other] of windowsLookups) {
    if (!windowsLookupFresh(other, now)) windowsLookups.delete(otherKey);
  }
  const lookup: WindowsLookup = {
    stdout: read().then(
      (stdout) => {
        lookup.settledAt = Date.now();
        lookup.found = stdout.trim().length > 0;
        return stdout;
      },
      (cause: unknown) => {
        lookup.settledAt = Date.now();
        const notFound = isDynamicRecord(cause) && cause.code === WHERE_NOT_FOUND_EXIT_CODE;
        if (!notFound && windowsLookups.get(key) === lookup) windowsLookups.delete(key);
        return "";
      },
    ),
    settledAt: null,
    found: false,
  };
  windowsLookups.set(key, lookup);
  return lookup.stdout;
}

export function forgetWindowsLookups(): void {
  windowsLookups.clear();
  keptWindowsVersionReads.clear();
  registryPathRead = null;
}

export function windowsSystemTool(name: string): string {
  return win32.join(process.env.SystemRoot ?? "C:\\Windows", "System32", name);
}

const WHERE_TIMEOUT_MS = 5_000;
const WHERE_MAX_BUFFER_BYTES = 64 * 1024;

function launchedWhereOutput(launchProcess: ProcessLaunch, command: string, path: string | null): Promise<string> {
  return Effect.runPromise(
    launchedProcessOutput(launchProcess, {
      command: windowsSystemTool("where.exe"),
      args: [command],
      cwd: process.cwd(),
      env: path === null ? process.env : withWindowsPath(process.env, path),
      timeoutMs: WHERE_TIMEOUT_MS,
      maxBuffer: WHERE_MAX_BUFFER_BYTES,
    }).pipe(
      Effect.map(({ stdout }) => stdout),
      Effect.mapError((failure) => failure.cause),
    ),
  );
}

function execFileWhereOutput(command: string, path: string | null): Promise<string> {
  return execFileAsync(windowsSystemTool("where.exe"), [command], {
    timeout: WHERE_TIMEOUT_MS,
    maxBuffer: WHERE_MAX_BUFFER_BYTES,
    windowsHide: true,
    ...(path === null ? {} : { env: withWindowsPath(process.env, path) }),
  }).then(({ stdout }) => stdout);
}

export function windowsWhere(command: string, path: string | null, launchProcess?: ProcessLaunch): Promise<string> {
  const searchPath = path ?? windowsPathValue(process.env);
  const key = ["where", command, searchPath, process.env.PATHEXT ?? "", process.cwd()].join("\u0000");
  return sharedWindowsLookup(key, () =>
    launchProcess ? launchedWhereOutput(launchProcess, command, path) : execFileWhereOutput(command, path),
  );
}

let registryPathRead: { folders: Promise<string[]>; settledAt: number | null } | null = null;

async function readWindowsRegistryPathFolders(): Promise<string[]> {
  const reg = windowsSystemTool("reg.exe");
  const values = await Promise.all(
    WINDOWS_PATH_KEYS.map(
      (key) =>
        new Promise<string>((resolve) => {
          execFile(reg, ["query", key, "/v", "Path"], { timeout: 5_000, windowsHide: true }, (error, stdout) => {
            resolve(error ? "" : (/^\s*Path\s+REG_(?:EXPAND_)?SZ\s+(.*)$/imu.exec(stdout)?.[1] ?? ""));
          });
        }),
    ),
  );
  return values
    .flatMap((value) => value.split(";"))
    .map((folder) => folder.trim().replace(/%([^%]+)%/gu, (text, name: string) => process.env[name] ?? text))
    .filter((folder) => folder.length > 0);
}

export const windowsRegistryPathFolders = Effect.fn("Cli.windowsRegistryPathFolders")(function* () {
  const kept = registryPathRead;
  if (kept && (kept.settledAt === null || Date.now() - kept.settledAt < REGISTRY_PATH_REUSE_MS)) {
    return yield* Effect.promise(() => kept.folders);
  }
  const read: { folders: Promise<string[]>; settledAt: number | null } = {
    folders: readWindowsRegistryPathFolders().finally(() => {
      read.settledAt = Date.now();
    }),
    settledAt: null,
  };
  registryPathRead = read;
  return yield* Effect.promise(() => read.folders);
});

function windowsPathKey(folder: string): string {
  return folder.trim().replace(/\\+$/u, "").toLowerCase();
}

function windowsPathValue(environment: NodeJS.ProcessEnv): string {
  return Object.entries(environment).find(([key]) => key.toUpperCase() === "PATH")?.[1] ?? "";
}

function windowsPathWithRegistry(environment: NodeJS.ProcessEnv, registryFolders: string[]): string | null {
  const current = windowsPathValue(environment);
  const known = new Set(current.split(";").map(windowsPathKey));
  const added: string[] = [];
  for (const folder of registryFolders) {
    const key = windowsPathKey(folder);
    if (!key || known.has(key)) continue;
    known.add(key);
    added.push(folder);
  }
  if (added.length === 0) return null;
  return [current, ...added].filter((part) => part.length > 0).join(";");
}

function withWindowsPath(environment: NodeJS.ProcessEnv, path: string): NodeJS.ProcessEnv {
  const rest = Object.fromEntries(Object.entries(environment).filter(([key]) => key.toUpperCase() !== "PATH"));
  return { ...rest, Path: path };
}

const DEFAULT_PATHEXT = ".COM;.EXE;.BAT;.CMD";

export function windowsPathExtensions(pathext: string | undefined): string[] {
  return (pathext?.trim() || DEFAULT_PATHEXT)
    .split(";")
    .map((entry) => entry.trim().toLowerCase())
    .filter((entry) => entry.length > 0);
}

export function isWindowsRunnable(path: string, pathext: string | undefined): boolean {
  const dot = path.lastIndexOf(".");
  if (dot <= Math.max(path.lastIndexOf("\\"), path.lastIndexOf("/"))) return false;
  return windowsPathExtensions(pathext).includes(path.slice(dot).toLowerCase());
}

function windowsFallbackPaths(
  provider: AgentProviderId,
  userHome = homedir(),
  environment: NodeJS.ProcessEnv = process.env,
): string[] {
  const command = cliCommandName(provider);
  const paths: string[] = [];
  const appData = environment.APPDATA?.trim();
  const localAppData = environment.LOCALAPPDATA?.trim();

  if (command === "codex" && localAppData) {
    paths.push(win32.join(localAppData, "Programs", "OpenAI", "Codex", "bin", "codex.exe"));
  }
  if (command === "claude" && localAppData) {
    paths.push(win32.join(localAppData, "Microsoft", "WinGet", "Links", "claude.exe"));
  }
  if (command === "cursor-agent" && localAppData) {
    paths.push(win32.join(localAppData, "cursor-agent", "cursor-agent.cmd"));
  }
  if (command === "grok") {
    paths.push(win32.join(userHome, ".grok", "bin", "grok.exe"));
    if (localAppData) paths.push(win32.join(localAppData, "Microsoft", "WinGet", "Links", "grok.exe"));
  }
  if (command === "opencode") {
    paths.push(win32.join(userHome, ".opencode", "bin", "opencode.exe"));
    if (localAppData) paths.push(win32.join(localAppData, "Microsoft", "WinGet", "Links", "opencode.exe"));
  }
  if (command === "kimi") paths.push(win32.join(userHome, ".kimi-code", "bin", "kimi.exe"));
  if (command === "hermes") {
    const configuredRoot = environment.HERMES_HOME?.trim();
    const hermesRoots = [
      ...(configuredRoot ? [configuredRoot] : []),
      ...(localAppData ? [win32.join(localAppData, "hermes")] : []),
    ];
    for (const hermesRoot of hermesRoots) {
      paths.push(win32.join(hermesRoot, "bin", "hermes.exe"), win32.join(hermesRoot, "bin", "hermes.cmd"));
    }
  }
  if (appData) paths.push(win32.join(appData, "npm", `${command}.cmd`));
  if (provider === "commandcode") {
    if (appData)
      paths.push(win32.join(appData, "npm", "command-code.cmd"), win32.join(appData, "npm", "commandcode.cmd"));
    paths.push(win32.join(userHome, ".npm-global", "bin", "command-code.cmd"));
    paths.push(win32.join(userHome, ".npm-global", "bin", "commandcode.cmd"));
  }
  paths.push(
    win32.join(userHome, ".local", "bin", `${command}.exe`),
    win32.join(userHome, ".bun", "bin", `${command}.exe`),
    win32.join(userHome, ".bun", "bin", `${command}.cmd`),
  );
  if (localAppData) {
    paths.push(win32.join(localAppData, "pnpm", `${command}.exe`), win32.join(localAppData, "pnpm", `${command}.cmd`));
  }

  return paths;
}

const MAC_LOGIN_SHELLS = new Set(["bash", "fish", "ksh", "sh", "zsh"]);

function loginShellCommand(
  platform: NodeJS.Platform = process.platform,
  environment: NodeJS.ProcessEnv = process.env,
): { command: string; args: string[] } {
  const preferred = environment.SHELL?.trim();
  if (platform !== "linux") {
    if (!preferred || !isAbsolute(preferred) || !MAC_LOGIN_SHELLS.has(basename(preferred))) {
      return { command: "/bin/zsh", args: ["-lic"] };
    }
  } else if (!preferred) {
    return { command: "/bin/sh", args: ["-lc"] };
  }
  return { command: preferred, args: preferred.endsWith("/sh") ? ["-lc"] : ["-lic"] };
}

const LOGIN_SHELL_TIMEOUT_MS = 5_000;
const LOGIN_SHELL_MAX_OUTPUT_BYTES = 64 * 1024;

export function runInLoginShell(
  script: string,
  shell = loginShellCommand(),
): Effect.Effect<string, ProviderClientOperationError> {
  return Effect.callback<string, ProviderClientOperationError>((resume) => {
    const resolve = (value: string) => resume(Effect.succeed(value));
    const reject = (cause: unknown) => resume(Effect.fail(providerFailure(cause)));
    let finished = false;
    const child = spawn(shell.command, [...shell.args, script], {
      detached: true,
      stdio: ["ignore", "pipe", "pipe"],
    });
    const chunks: Buffer[] = [];
    let size = 0;
    let failure: Error | null = null;
    const stop = (error: Error) => {
      if (failure) return;
      failure = error;
      child.stdout.destroy();
      child.stderr.destroy();
      try {
        if (child.pid !== undefined) process.kill(-child.pid, "SIGKILL");
      } catch {}
    };
    const timer = setTimeout(
      () => stop(new Error(`The login shell did not finish in ${LOGIN_SHELL_TIMEOUT_MS / 1000} seconds.`)),
      LOGIN_SHELL_TIMEOUT_MS,
    );
    child.stdout.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > LOGIN_SHELL_MAX_OUTPUT_BYTES) stop(new Error("The login shell printed too much output."));
      else chunks.push(chunk);
    });
    child.stderr.resume();
    child.once("error", (error) => {
      finished = true;
      clearTimeout(timer);
      reject(error);
    });
    child.once("close", (code, signal) => {
      finished = true;
      clearTimeout(timer);
      if (failure) reject(failure);
      else if (code !== 0) reject(new Error(`The login shell exited with ${signal ?? `code ${code}`}.`));
      else resolve(Buffer.concat(chunks).toString("utf8"));
    });
    return Effect.sync(() => {
      clearTimeout(timer);
      if (!finished) stop(new Error("Login shell interrupted."));
    });
  });
}

const LOGIN_PATH_TTL_MS = 60_000;

let loginPath: { value: Deferred.Deferred<readonly string[]>; readAt: number } | null = null;

export const loginSearchPath = Effect.fn("Cli.loginSearchPath")(function* () {
  if (loginPath && Date.now() - loginPath.readAt < LOGIN_PATH_TTL_MS) return yield* Deferred.await(loginPath.value);
  const value = Deferred.makeUnsafe<readonly string[]>();
  loginPath = { value, readAt: Date.now() };
  const exit = yield* Effect.exit(
    runInLoginShell('printf %s "$PATH"').pipe(
      Effect.catch(() => Effect.succeed("")),
      Effect.map((stdout) => stdout.split(/\r?\n/u).pop()?.trim() ?? ""),
      Effect.map((shellPath) => [
        ...new Set([...shellPath.split(delimiter), ...(process.env.PATH ?? "").split(delimiter)].filter(Boolean)),
      ]),
    ),
  );
  yield* Deferred.done(value, exit);
  return yield* exit;
}, Effect.uninterruptible);

export const agentLaunchPath = Effect.fn("Cli.agentLaunchPath")(function* (
  platform: NodeJS.Platform = process.platform,
) {
  if (platform === "win32") return null;
  const folders = (yield* loginSearchPath()).filter((folder) => isAbsolute(folder));
  return folders.length > 0 ? folders.join(delimiter) : null;
});

export const cliLaunchPath = Effect.fn("Cli.launchPath")(function* (
  executable: string,
  source: "system" | "managed" | undefined,
  platform: NodeJS.Platform = process.platform,
) {
  if (platform === "win32") return null;
  const folders = (yield* agentLaunchPath(platform))?.split(delimiter) ?? [];
  const own = dirname(executable);
  if (source === "system" && !folders.includes(own)) folders.push(own);
  return folders.length > 0 ? folders.join(delimiter) : null;
});

export function cliPathEnvironment(cli: { readonly launchPath?: string }): Record<string, string> {
  return cli.launchPath ? { PATH: cli.launchPath } : {};
}

function posixFallbackPaths(
  provider: AgentProviderId,
  userHome = homedir(),
  platform: NodeJS.Platform = process.platform,
): string[] {
  const command = cliCommandName(provider);
  const paths = [posix.join(userHome, ".local", "bin", command)];
  if (provider === "commandcode") {
    paths.push(posix.join(userHome, ".local", "bin", "command-code"));
    paths.push(posix.join(userHome, ".local", "bin", "commandcode"));
    paths.push(posix.join(userHome, ".npm-global", "bin", "command-code"));
    paths.push(posix.join(userHome, ".npm-global", "bin", "commandcode"));
  }
  if (command === "claude") paths.push(posix.join(userHome, ".claude", "local", "claude"));
  if (command === "opencode") paths.push(posix.join(userHome, ".opencode", "bin", "opencode"));
  if (command === "grok") paths.push(posix.join(userHome, ".grok", "bin", "grok"));
  if (command === "kimi") paths.push(posix.join(userHome, ".kimi-code", "bin", "kimi"));
  paths.push(
    posix.join(userHome, ".npm-global", "bin", command),
    posix.join(userHome, ".volta", "bin", command),
    posix.join(userHome, ".bun", "bin", command),
    platform === "darwin"
      ? posix.join(userHome, "Library", "pnpm", command)
      : posix.join(userHome, ".local", "share", "pnpm", command),
    `/opt/homebrew/bin/${command}`,
    `/usr/local/bin/${command}`,
    `/usr/bin/${command}`,
  );
  return paths;
}

/**
 * Quotes one argument for a `.cmd`/`.bat` shim, which Windows runs through `cmd.exe`. The shim then
 * expands `%NAME%`, so `%` becomes an empty expansion instead of an environment variable.
 */
export function batchArgument(argument: string): string {
  if (/^[\w\-.,/:=@+\\]+$/.test(argument)) return argument;
  let quoted = '"';
  let backslashes = 0;
  for (const character of argument) {
    if (character === "\\") {
      backslashes += 1;
    } else {
      if (character === '"') quoted += `${"\\".repeat(backslashes)}"`;
      backslashes = 0;
    }
    quoted += character === "%" ? "%%cd:~,%" : character;
  }
  return `${quoted}${"\\".repeat(backslashes)}"`;
}

export function isWindowsLauncherScript(executable: string, platform: NodeJS.Platform = process.platform): boolean {
  return platform === "win32" && [".bat", ".cmd"].includes(extname(executable).toLowerCase());
}

export function cliSpawnTarget(
  executable: string,
  argv: readonly string[],
  platform: NodeJS.Platform = process.platform,
): { command: string; args: string[]; windowsVerbatimArguments: boolean } {
  if (!isWindowsLauncherScript(executable, platform)) {
    return { command: executable, args: [...argv], windowsVerbatimArguments: false };
  }

  const commandLine = [`"${executable.replaceAll("%", "%%")}"`, ...argv.map(batchArgument)].join(" ");
  return {
    command: process.env.ComSpec?.trim() || "cmd.exe",
    args: ["/d", "/s", "/c", `"${commandLine}"`],
    windowsVerbatimArguments: true,
  };
}

const CLI_VERSION_TIMEOUT_MS = 10_000;
const ANTIGRAVITY_VERSION_TIMEOUT_MS = 90_000;
const SLOW_CLI_VERSION_TIMEOUT_MS = 120_000;
const slowVersionReads = new Set<string>();
const keptWindowsVersionReads = new Map<string, { stdout: string; readAt: number }>();

function isCliTimeout(error: unknown): error is CodexCliError {
  return error instanceof CodexCliError && error.code === "timeout";
}

const windowsVersionReadKey = (candidate: string, provider: AgentProviderId, args: readonly string[]) =>
  Effect.promise(() =>
    process.platform === "win32"
      ? stat(candidate).then(
          (info) =>
            [provider, candidate, ...args, info.size, info.mtimeMs, info.ctimeMs, info.ino, info.dev].join("\u0000"),
          () => null,
        )
      : Promise.resolve(null),
  );

function keepWindowsVersionRead(key: string, stdout: string): void {
  const now = Date.now();
  for (const [otherKey, other] of keptWindowsVersionReads) {
    if (now - other.readAt >= WINDOWS_LOOKUP_REUSE_MS) keptWindowsVersionReads.delete(otherKey);
  }
  keptWindowsVersionReads.set(key, { stdout, readAt: now });
}

interface VersionTarget {
  readonly command: string;
  readonly args: readonly string[];
  readonly windowsVerbatimArguments?: boolean;
}

export function windowsLauncherScriptTarget(script: string, args: readonly string[]): VersionTarget {
  return {
    command: process.env.ComSpec?.trim() || "cmd.exe",
    args: ["/d", "/s", "/c", `""${script.replaceAll("%", "%%")}" ${args.join(" ")}"`],
    windowsVerbatimArguments: true,
  };
}

const CLI_VERSION_MAX_BUFFER_BYTES = 64 * 1024;

interface VersionReadOptions {
  readonly timeout: number;
  readonly env: NodeJS.ProcessEnv;
}

function launchedVersionOutput(
  launchProcess: ProcessLaunch,
  target: VersionTarget,
  { timeout, env }: VersionReadOptions,
): Effect.Effect<{ stdout: string }, ProviderClientOperationError> {
  return launchedProcessOutput(launchProcess, {
    ...target,
    env,
    timeoutMs: timeout,
    maxBuffer: CLI_VERSION_MAX_BUFFER_BYTES,
  }).pipe(Effect.mapError((failure) => providerFailure(failure.cause)));
}

function execFileVersionOutput(
  target: VersionTarget,
  { timeout, env }: VersionReadOptions,
): Effect.Effect<{ stdout: string }, ProviderClientOperationError> {
  return Effect.tryPromise({
    try: (signal) =>
      execFileAsync(target.command, [...target.args], {
        signal,
        timeout,
        maxBuffer: CLI_VERSION_MAX_BUFFER_BYTES,
        env,
        windowsHide: true,
        ...(target.windowsVerbatimArguments ? { windowsVerbatimArguments: true } : {}),
      }),
    catch: providerFailure,
  });
}

function versionOutput(
  candidate: string,
  args: readonly string[],
  launchPath: { launchPath?: string },
  options: VersionReadOptions,
  launchProcess: ProcessLaunch | undefined,
): Effect.Effect<{ stdout: string }, ProviderClientOperationError> {
  if (isWindowsLauncherScript(candidate)) {
    const target = windowsLauncherScriptTarget(candidate, args);
    return launchProcess
      ? launchedVersionOutput(launchProcess, target, options)
      : execFileVersionOutput(target, options);
  }
  const env = { ...options.env, ...cliPathEnvironment(launchPath) };
  if (PROVIDER_PROCESS_GROUP) {
    return Effect.tryPromise({
      try: (signal) =>
        readProcessGroupOutput(candidate, args, {
          signal,
          timeout: options.timeout,
          maxBuffer: CLI_VERSION_MAX_BUFFER_BYTES,
          env,
        }),
      catch: providerFailure,
    });
  }
  const target: VersionTarget = { command: candidate, args };
  return launchProcess
    ? launchedVersionOutput(launchProcess, target, { ...options, env })
    : execFileVersionOutput(target, { ...options, env });
}

const readCliVersion = Effect.fn("Cli.readVersion")(function* (
  { executable: candidate, source }: { executable: string; source: "system" | "managed" },
  provider: AgentProviderId,
  launchProcess: ProcessLaunch | undefined,
  args: readonly string[] = ["--version"],
) {
  const launchPath = yield* cliLaunchPath(candidate, source);
  const launch = launchPath ? { launchPath } : {};
  const keptKey = yield* windowsVersionReadKey(candidate, provider, args);
  const kept = keptKey === null ? undefined : keptWindowsVersionReads.get(keptKey);
  if (kept && Date.now() - kept.readAt < WINDOWS_LOOKUP_REUSE_MS) return { stdout: kept.stdout, launch };
  const slow = slowVersionReads.has(candidate);
  const firstTimeout = provider === "antigravity" ? ANTIGRAVITY_VERSION_TIMEOUT_MS : CLI_VERSION_TIMEOUT_MS;
  const timeout = providerCheckTimeoutMs(slow ? SLOW_CLI_VERSION_TIMEOUT_MS : firstTimeout);
  const providerEnv = VERSION_READ_ENV[provider] ?? {};
  const output = yield* versionOutput(
    candidate,
    args,
    launch,
    { timeout, env: { ...process.env, ...providerEnv } },
    launchProcess,
  ).pipe(
    Effect.mapError((failure) => {
      if (!(isDynamicRecord(failure.cause) && failure.cause.killed === true)) return failure;
      if (slow) slowVersionReads.delete(candidate);
      else slowVersionReads.add(candidate);
      return providerFailure(
        new CodexCliError(
          sourceText("error.provider.cliTimedOutRefresh", { provider: agentProviderName(provider) }),
          "timeout",
        ),
      );
    }),
  );
  if (keptKey !== null) keepWindowsVersionRead(keptKey, output.stdout);
  return { stdout: output.stdout, launch };
});

export const isExecutable = Effect.fn("Cli.isExecutable")((path: string) =>
  providerCall(async () => {
    await access(path, process.platform === "win32" ? constants.F_OK : constants.X_OK);
    return await stat(path).then(
      (info) => info.isFile(),
      async (error: unknown) => {
        if (process.platform !== "win32" || !isDynamicRecord(error) || error.code !== "EACCES") throw error;
        return (await lstat(path)).isSymbolicLink();
      },
    );
  }).pipe(Effect.match({ onSuccess: (file) => file, onFailure: () => false })),
);
