import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Clock, Duration, Effect, Option, Schema } from "effect";

export const STUCK_SETUP_RESTART_FILE = "openbot-stuck-setup-restart-v1.json";
export const STUCK_SETUP_RESTART_DELAY = Duration.minutes(15);

const StuckSetupRestartRecord = Schema.Struct({
  version: Schema.Literal(1),
  restartedAt: Schema.Finite,
});
const decodeStuckSetupRestart = Schema.decodeUnknownOption(StuckSetupRestartRecord);

class StuckSetupRestartFileFailure extends Schema.TaggedError<StuckSetupRestartFileFailure>()(
  "StuckSetupRestartFileFailure",
  { cause: Schema.Defect() },
) {}

export interface StuckSetupRestartOptions {
  userDataPath: string;
  bootedAt: number;
  delay: Duration.Input;
  setupSucceeded: () => boolean;
  restart: Effect.Effect<void>;
  onDiagnostic: (message: string) => void;
}

const restartedThisBoot = (path: string, bootedAt: number) =>
  Effect.try({
    try: () => decodeStuckSetupRestart(JSON.parse(readFileSync(path, "utf8"))),
    catch: (cause) => new StuckSetupRestartFileFailure({ cause }),
  }).pipe(
    Effect.map(Option.exists((record) => record.restartedAt > bootedAt)),
    Effect.orElseSucceed(() => false),
  );

const recordRestart = (path: string, restartedAt: number) =>
  Effect.try({
    try: () => {
      const temporaryPath = `${path}.tmp`;
      writeFileSync(temporaryPath, `${JSON.stringify({ version: 1, restartedAt })}\n`, { mode: 0o600 });
      renameSync(temporaryPath, path);
    },
    catch: (cause) => new StuckSetupRestartFileFailure({ cause }),
  });

export const restartWhenSetupIsStuck = Effect.fn("restartWhenSetupIsStuck")(function* (
  options: StuckSetupRestartOptions,
) {
  yield* Effect.sleep(options.delay);
  if (options.setupSucceeded()) return;
  const waited = Duration.format(Duration.fromInputUnsafe(options.delay));
  const path = join(options.userDataPath, STUCK_SETUP_RESTART_FILE);
  if (yield* restartedThisBoot(path, options.bootedAt)) {
    options.onDiagnostic(
      `Agent setup did not finish after ${waited}. OpenBot already restarted once since the computer started, so it does not restart again.`,
    );
    return;
  }
  const recorded = yield* recordRestart(path, yield* Clock.currentTimeMillis).pipe(
    Effect.as(true),
    Effect.orElseSucceed(() => false),
  );
  if (!recorded) {
    options.onDiagnostic(
      `Agent setup did not finish after ${waited}. OpenBot cannot record a restart, so it does not restart.`,
    );
    return;
  }
  options.onDiagnostic(
    `Agent setup did not finish after ${waited}. OpenBot stops, and the service starts it again. This occurs once at most until the computer starts again.`,
  );
  yield* options.restart;
});
