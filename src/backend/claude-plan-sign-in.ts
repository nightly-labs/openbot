import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import { Effect, Option, Schema } from "effect";

const logger = createOpenBotLogger("claude-plan-sign-in");

const PLAN_SIGN_IN_FILE = "claude-plan-sign-in.json";

const PlanSignInFolders = Schema.Struct({ folders: Schema.Array(Schema.String) });

class ClaudePlanSignInWriteFailed extends Schema.TaggedError<ClaudePlanSignInWriteFailed>()(
  "ClaudePlanSignInWriteFailed",
  { cause: Schema.Defect() },
) {}

const planSignInFile = (stateDirectory: string) => join(stateDirectory, PLAN_SIGN_IN_FILE);

const readPlanSignInFolders = Effect.fn("ClaudePlanSignIn.readFolders")(function* (stateDirectory: string) {
  const text = yield* Effect.tryPromise(() => readFile(planSignInFile(stateDirectory), "utf8")).pipe(Effect.option);
  const record = Option.flatMap(text, Schema.decodeUnknownOption(Schema.fromJsonString(PlanSignInFolders)));
  return Option.isSome(record) ? record.value.folders : [];
});

export const hadClaudePlanSignIn = Effect.fn("ClaudePlanSignIn.had")(function* (
  stateDirectory: string | undefined,
  claudeFolder: string,
) {
  if (!stateDirectory) return false;
  return (yield* readPlanSignInFolders(stateDirectory)).includes(claudeFolder);
});

export const rememberClaudePlanSignIn = Effect.fn("ClaudePlanSignIn.remember")(function* (
  stateDirectory: string | undefined,
  claudeFolder: string,
) {
  if (!stateDirectory) return;
  const folders = yield* readPlanSignInFolders(stateDirectory);
  if (folders.includes(claudeFolder)) return;
  yield* Effect.tryPromise({
    try: async () => {
      await mkdir(stateDirectory, { recursive: true });
      await writeFile(planSignInFile(stateDirectory), JSON.stringify({ folders: [...folders, claudeFolder] }));
    },
    catch: (cause) => new ClaudePlanSignInWriteFailed({ cause }),
  }).pipe(
    Effect.catch((failure) =>
      Effect.sync(() => logger.warn("OpenBot could not save the Claude plan sign-in.", toLogValue(failure.cause))),
    ),
  );
});

export const forgetClaudePlanSignIns = Effect.fn("ClaudePlanSignIn.forget")(function* (
  stateDirectory: string | undefined,
) {
  if (!stateDirectory) return;
  yield* Effect.tryPromise({
    try: () => rm(planSignInFile(stateDirectory), { force: true }),
    catch: (cause) => new ClaudePlanSignInWriteFailed({ cause }),
  }).pipe(
    Effect.catch((failure) =>
      Effect.sync(() => logger.warn("OpenBot could not forget the Claude plan sign-in.", toLogValue(failure.cause))),
    ),
  );
});
