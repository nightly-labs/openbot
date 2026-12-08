import { readFile, rm } from "node:fs/promises";
import { Effect, Option, Schema } from "effect";
import { type AtomicFileWriteError, writeJsonFileAtomically } from "../backend/atomic-json-file";

const decodeHeld = Schema.decodeUnknownOption(
  Schema.fromJsonString(Schema.Struct({ version: Schema.Literal(1), heldAt: Schema.Number })),
);

export interface GitHubRouteHeldFile {
  read: Effect.Effect<number | null>;
  write(heldAt: number): Effect.Effect<void, AtomicFileWriteError>;
  clear: Effect.Effect<void>;
}

export function githubRouteHeldFile(path: string): GitHubRouteHeldFile {
  return {
    read: Effect.promise(() => readFile(path, "utf8").catch(() => "")).pipe(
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
    clear: Effect.promise(() => rm(path, { force: true }).catch(() => undefined)),
  };
}
