import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Duration, Effect, Option, Schema } from "effect";
import { blockersAfterMaximumWait } from "./update-readiness";

export const STUCK_SETUP_RESTART_FILE = "openbot-stuck-setup-restart-v1.json";
export const STUCK_SETUP_RESTART_DELAY = Duration.minutes(15);
export const STUCK_SETUP_RECHECK_INTERVAL = Duration.minutes(1);
export const LINUX_BOOT_ID_PATH = "/proc/sys/kernel/random/boot_id";

const WORK_THAT_WAITS_FOR_SETUP = new Set(["queued-delivery"]);
const WORK_THAT_WAITS_FOR_SETUP_WITHOUT_TURNS = new Set(["queued-delivery", "agent-turn"]);

export function workBlockingStuckSetupRestart(reasons: readonly string[], turnRunning: boolean): string[] {
  const waiting = turnRunning ? WORK_THAT_WAITS_FOR_SETUP : WORK_THAT_WAITS_FOR_SETUP_WITHOUT_TURNS;
  return blockersAfterMaximumWait(reasons, false).filter((reason) => !waiting.has(reason));
}

const StuckSetupRestartRecord = Schema.Struct({
  version: Schema.Literal(1),
  bootId: Schema.NonEmptyString,
});
const decodeStuckSetupRestart = Schema.decodeUnknownOption(StuckSetupRestartRecord);

class StuckSetupRestartFileFailure extends Schema.TaggedError<StuckSetupRestartFileFailure>()(
  "StuckSetupRestartFileFailure",
  { cause: Schema.Defect() },
) {}

export interface StuckSetupRestartOptions {
  userDataPath: string;
  bootIdPath: string;
  delay: Duration.Input;
  recheckInterval: Duration.Input;
  setupPending: () => boolean;
  workBlockingRestart: () => readonly string[];
  restart: Effect.Effect<void>;
  onDiagnostic: (message: string) => void;
}

const readBootId = (path: string) =>
  Effect.try({
    try: () => readFileSync(path, "utf8").trim(),
    catch: (cause) => new StuckSetupRestartFileFailure({ cause }),
  }).pipe(
    Effect.map(Option.liftPredicate((bootId) => bootId.length > 0)),
    Effect.orElseSucceed(() => Option.none<string>()),
  );

const restartedInBoot = (path: string, bootId: string) =>
  Effect.try({
    try: () => decodeStuckSetupRestart(JSON.parse(readFileSync(path, "utf8"))),
    catch: (cause) => new StuckSetupRestartFileFailure({ cause }),
  }).pipe(
    Effect.map(Option.exists((record) => record.bootId === bootId)),
    Effect.orElseSucceed(() => false),
  );

const recordRestart = (path: string, bootId: string) =>
  Effect.try({
    try: () => {
      const temporaryPath = `${path}.tmp`;
      writeFileSync(temporaryPath, `${JSON.stringify({ version: 1, bootId })}\n`, { mode: 0o600 });
      renameSync(temporaryPath, path);
    },
    catch: (cause) => new StuckSetupRestartFileFailure({ cause }),
  }).pipe(
    Effect.as(true),
    Effect.orElseSucceed(() => false),
  );

export const restartWhenSetupIsStuck = Effect.fn("restartWhenSetupIsStuck")(function* (
  options: StuckSetupRestartOptions,
) {
  yield* Effect.sleep(options.delay);
  const stuck = `Agent setup did not finish after ${Duration.format(Duration.fromInputUnsafe(options.delay))}.`;
  let loggedWork = "";
  while (true) {
    if (!options.setupPending()) return;
    const work = options.workBlockingRestart().join(", ");
    if (work === "") break;
    if (work !== loggedWork) options.onDiagnostic(`${stuck} OpenBot waits to restart until this stops: ${work}.`);
    loggedWork = work;
    yield* Effect.sleep(options.recheckInterval);
  }
  const bootId = yield* readBootId(options.bootIdPath);
  if (Option.isNone(bootId)) {
    options.onDiagnostic(`${stuck} OpenBot cannot read the boot ID, so it does not restart.`);
    return;
  }
  const path = join(options.userDataPath, STUCK_SETUP_RESTART_FILE);
  if (yield* restartedInBoot(path, bootId.value)) {
    options.onDiagnostic(
      `${stuck} OpenBot already restarted once since the computer started, so it does not restart again.`,
    );
    return;
  }
  if (!(yield* recordRestart(path, bootId.value))) {
    options.onDiagnostic(`${stuck} OpenBot cannot record a restart, so it does not restart.`);
    return;
  }
  options.onDiagnostic(
    `${stuck} OpenBot stops, and the service starts it again. This occurs once at most until the computer starts again.`,
  );
  yield* options.restart;
});
