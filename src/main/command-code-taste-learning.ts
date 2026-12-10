import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { CommandCodeTasteLearningSetting } from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { Effect } from "effect";
import { COMMANDCODE_ENV, cliSpawnTarget, resolveCommandCodeCli } from "../backend/cli";
import { ProviderClientOperationError } from "../backend/provider-client-effects";

const execFileAsync = promisify(execFile);
const CONFIG_TIMEOUT_MS = 15_000;
const CONFIG_MAX_BUFFER = 1 << 20;
const TASTE_LEARNING_KEY = "taste-learning";

type RunConfigCommand = (argv: readonly string[]) => Effect.Effect<string, ProviderClientOperationError>;

export function commandCodeTasteLearningReadArgv(): string[] {
  return ["config", "get", TASTE_LEARNING_KEY, "--scope", "user", "--json"];
}

export function commandCodeTasteLearningWriteArgv(enabled: boolean): string[] {
  return ["config", "set", TASTE_LEARNING_KEY, String(enabled), "--scope", "user", "--json"];
}

export function decodeCommandCodeTasteLearningOutput(stdout: string): CommandCodeTasteLearningSetting {
  let parsed: unknown;
  try {
    parsed = JSON.parse(stdout);
  } catch {
    throw new Error("Command Code returned an unreadable taste learning setting.");
  }
  if (!isDynamicRecord(parsed) || parsed.id !== TASTE_LEARNING_KEY || typeof parsed.value !== "boolean")
    throw new Error("Command Code returned an invalid taste learning setting.");
  return { enabled: parsed.value };
}

const runCommandCodeConfig: RunConfigCommand = Effect.fn("CommandCode.runConfig")(function* (argv: readonly string[]) {
  const cli = yield* resolveCommandCodeCli();
  const target = cliSpawnTarget(cli.executable, argv);
  const { stdout } = yield* Effect.tryPromise({
    try: () =>
      execFileAsync(target.command, target.args, {
        timeout: CONFIG_TIMEOUT_MS,
        maxBuffer: CONFIG_MAX_BUFFER,
        env: { ...process.env, ...COMMANDCODE_ENV },
        windowsHide: true,
        ...(target.windowsVerbatimArguments ? { windowsVerbatimArguments: true } : {}),
      }),
    catch: (cause) => new ProviderClientOperationError({ cause }),
  });
  return stdout;
});

export type CommandCodeTasteLearningControl = ReturnType<typeof createCommandCodeTasteLearningControl>;

export function createCommandCodeTasteLearningControl(options: { run?: RunConfigCommand; changed?: () => void } = {}) {
  const run = options.run ?? runCommandCodeConfig;
  return {
    get: Effect.fn("CommandCodeTasteLearning.get")(function* () {
      const stdout = yield* run(commandCodeTasteLearningReadArgv());
      return yield* Effect.try({
        try: () => decodeCommandCodeTasteLearningOutput(stdout),
        catch: (cause) => new ProviderClientOperationError({ cause }),
      });
    }),
    set: Effect.fn("CommandCodeTasteLearning.set")(function* (enabled: boolean) {
      yield* run(commandCodeTasteLearningWriteArgv(enabled));
      yield* Effect.sync(() => options.changed?.());
      return { enabled };
    }),
  };
}
