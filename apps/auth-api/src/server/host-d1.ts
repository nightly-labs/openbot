import { Effect } from "effect";
import { tickD1Split } from "./d1-split-copy";
import { d1SplitMode, positiveSetting } from "./d1-split-mode";
import { HOST_D1 } from "./host-d1-tables";
import type { WorkerBindings } from "./types";

export type HostD1Mode = "off" | "shadow";

type HostD1ModeBindings = Partial<Pick<WorkerBindings, "HOST_DB" | "HOST_D1_MODE">>;

export type HostD1CopyBindings = Pick<WorkerBindings, "DB"> &
  HostD1ModeBindings &
  Partial<Pick<WorkerBindings, "HOST_D1_BACKFILL_ROWS">>;

const DEFAULT_BACKFILL_ROWS = 400;

export function hostD1(bindings: Pick<WorkerBindings, "DB">): D1Database {
  return bindings.DB;
}

function hostD1Mode(bindings: HostD1ModeBindings): HostD1Mode {
  return d1SplitMode(bindings.HOST_DB, bindings.HOST_D1_MODE) === "shadow" ? "shadow" : "off";
}

export const tickHostD1 = Effect.fn("HostD1.tick")(function* (bindings: HostD1CopyBindings, now: number) {
  return yield* tickD1Split(
    HOST_D1,
    {
      main: bindings.DB,
      split: bindings.HOST_DB,
      mode: hostD1Mode(bindings),
      backfillRows: positiveSetting(bindings.HOST_D1_BACKFILL_ROWS, DEFAULT_BACKFILL_ROWS),
    },
    now,
  );
});
