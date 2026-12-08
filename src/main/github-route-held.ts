import { readFile, rm } from "node:fs/promises";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import { Effect, Option, Schema } from "effect";
import { type AtomicFileWriteError, writeJsonFileAtomically } from "../backend/atomic-json-file";

const logger = createOpenBotLogger("github-route-held");

const decodeHeld = Schema.decodeUnknownOption(
  Schema.fromJsonString(Schema.Struct({ version: Schema.Literal(1), heldAt: Schema.Number })),
);

function isMissingFile(cause: unknown): boolean {
  return cause instanceof Error && "code" in cause && cause.code === "ENOENT";
}

export interface GitHubRouteHeldFile {
  read: Effect.Effect<number | null>;
  write(heldAt: number): Effect.Effect<void, AtomicFileWriteError>;
  clear: Effect.Effect<void>;
}

export function githubRouteHeldFile(path: string): GitHubRouteHeldFile {
  return {
    read: Effect.tryPromise({ try: () => readFile(path, "utf8"), catch: (cause) => cause }).pipe(
      Effect.catch((cause) =>
        Effect.sync(() => {
          if (!isMissingFile(cause)) logger.warn("The time of the GitHub route was not read.", toLogValue(cause));
          return "";
        }),
      ),
      Effect.map((contents) =>
        Option.getOrNull(
          Option.filter(
            Option.map(decodeHeld(contents), (held) => held.heldAt),
            (heldAt) => Number.isSafeInteger(heldAt) && heldAt > 0,
          ),
        ),
      ),
    ),
    write: (heldAt) => writeJsonFileAtomically(path, { version: 1, heldAt }),
    clear: Effect.tryPromise({ try: () => rm(path, { force: true }), catch: (cause) => cause }).pipe(
      Effect.catch((cause) =>
        Effect.sync(() => logger.warn("The time of the GitHub route was not deleted.", toLogValue(cause))),
      ),
    ),
  };
}
