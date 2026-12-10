import { execFile } from "node:child_process";
import { chmodSync, constants, copyFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { promisify } from "node:util";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger } from "@openbot/logging";
import { Effect, Schema, Semaphore } from "effect";
import { cliPathEnvironment, cliSpawnTarget } from "./cli";
import { kimiCodeHomeDirectory, kimiHomeDirectory } from "./process-confinement";
import { ProviderClientOperationError } from "./provider-client-effects";

const execFileAsync = promisify(execFile);
const logger = createOpenBotLogger("kimi-code-carry-over");

const KIMI_MIGRATE_TIMEOUT_MS = 5 * 60_000;
const KIMI_CLI_SESSION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/u;
const KIMI_CODE_SESSION_PREFIX = "ses_";
const KIMI_SIGN_IN_CARRIED_MARKER = ".openbot-sign-in-carried";

class KimiCodeCarryOverFailed extends Schema.TaggedError<KimiCodeCarryOverFailed>()("KimiCodeCarryOverFailed", {
  step: Schema.Literals(["sign-in", "migrate"]),
  cause: Schema.Defect(),
}) {}

function kimiCredentialsFile(home: string): string {
  return join(home, "credentials", "kimi-code.json");
}

const copyKimiSignIn = Effect.fn("KimiCodeCarryOver.copySignIn")(function* (env: NodeJS.ProcessEnv) {
  const kimiCodeHome = kimiCodeHomeDirectory(env);
  const carried = join(kimiCodeHome, KIMI_SIGN_IN_CARRIED_MARKER);
  const target = kimiCredentialsFile(kimiCodeHome);
  const source = kimiCredentialsFile(kimiHomeDirectory(env));
  if (existsSync(carried)) return false;
  const copy = !existsSync(target) && existsSync(source);
  yield* Effect.try({
    try: () => {
      mkdirSync(dirname(target), { recursive: true, mode: 0o700 });
      if (copy) {
        copyFileSync(source, target, constants.COPYFILE_EXCL);
        if (process.platform !== "win32") chmodSync(target, 0o600);
      }
      writeFileSync(carried, "");
    },
    catch: (cause) => new KimiCodeCarryOverFailed({ step: "sign-in", cause }),
  });
  return copy;
});

export function carryKimiSignIn(env: NodeJS.ProcessEnv): void {
  Effect.runSync(
    copyKimiSignIn(env).pipe(
      Effect.tap((copied) =>
        Effect.sync(() => {
          if (copied) logger.info("Kept the Kimi sign-in for Kimi Code.");
        }),
      ),
      Effect.catch((failure) =>
        Effect.sync(() => logger.warn("Could not keep the Kimi sign-in for Kimi Code.", { error: failure.cause })),
      ),
    ),
  );
}

const runKimiMigrate = Effect.fn("KimiCodeCarryOver.migrate")(function* (
  cli: { readonly executable: string; readonly launchPath?: string },
  env: NodeJS.ProcessEnv,
) {
  const target = cliSpawnTarget(cli.executable, ["migrate", "--run"]);
  yield* Effect.tryPromise({
    try: (signal) =>
      execFileAsync(target.command, target.args, {
        signal,
        timeout: KIMI_MIGRATE_TIMEOUT_MS,
        maxBuffer: 4 * 1024 * 1024,
        windowsHide: true,
        windowsVerbatimArguments: target.windowsVerbatimArguments,
        env: { ...env, ...cliPathEnvironment(cli) },
      }),
    catch: (cause) => new KimiCodeCarryOverFailed({ step: "migrate", cause }),
  });
});

export function kimiCodeCarriedSessionId(
  cli: { readonly executable: string; readonly launchPath?: string },
  env: () => NodeJS.ProcessEnv,
): (sessionId: string) => Effect.Effect<string | null, ProviderClientOperationError> {
  const lock = Semaphore.makeUnsafe(1);
  let migrated = false;
  const migrateOnce = lock.withPermit(
    Effect.gen(function* () {
      if (migrated) return;
      yield* runKimiMigrate(cli, env()).pipe(
        Effect.mapError(
          () => new ProviderClientOperationError({ cause: new Error(sourceText("error.provider.tryAgain")) }),
        ),
      );
      migrated = true;
      logger.info("Moved Kimi CLI chats to Kimi Code.");
    }),
  );
  return (sessionId) =>
    KIMI_CLI_SESSION_ID.test(sessionId)
      ? migrateOnce.pipe(Effect.as(`${KIMI_CODE_SESSION_PREFIX}${sessionId}`))
      : Effect.succeed(null);
}
