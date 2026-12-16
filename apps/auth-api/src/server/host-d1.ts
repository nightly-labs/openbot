import { Effect } from "effect";
import { tickD1Split } from "./d1-split-copy";
import { d1SplitMain, d1SplitMode, positiveSetting } from "./d1-split-mode";
import { d1SplitSettledReads } from "./d1-split-reads";
import { HOST_D1, hostD1QueryTables } from "./host-d1-tables";
import { truthAddBackHostD1Mode } from "./truth-add-back-cuts";
import type { WorkerBindings } from "./types";

export type HostD1Mode = "off" | "shadow" | "compare" | "read";

export type HostD1ModeBindings = Partial<
  Pick<WorkerBindings, "HOST_DB" | "HOST_D1_MODE" | "HOST_D1_COMPARE_SAMPLE" | "TRUTH_ADD_BACK_CUTS">
>;

export type HostD1CopyBindings = Pick<WorkerBindings, "DB"> &
  HostD1ModeBindings &
  Partial<Pick<WorkerBindings, "HOST_D1_BACKFILL_ROWS">>;

const DEFAULT_BACKFILL_ROWS = 2000;

export function hostD1(bindings: Pick<WorkerBindings, "DB">): D1Database {
  return bindings.DB;
}

export function hostD1DisplayReads(bindings: Pick<WorkerBindings, "DB"> & HostD1ModeBindings): D1Database {
  const split = bindings.HOST_DB;
  if (!split || hostD1Mode(bindings) !== "read") return bindings.DB;
  return d1SplitSettledReads(HOST_D1, split, bindings.DB);
}

function hostD1Setting(bindings: HostD1ModeBindings): string | undefined {
  const own = bindings.HOST_D1_MODE?.trim();
  if (own) return own;
  return truthAddBackHostD1Mode(bindings) ?? undefined;
}

export function hostD1Mode(bindings: HostD1ModeBindings): HostD1Mode {
  const mode = d1SplitMode(bindings.HOST_DB, hostD1Setting(bindings));
  return mode === "shadow" || mode === "compare" || mode === "read" ? mode : "off";
}

export function hostD1WriteTruth(bindings: HostD1ModeBindings): D1Database | null {
  if (bindings.HOST_D1_MODE?.trim()) return null;
  const named = (bindings.TRUTH_ADD_BACK_CUTS ?? "").split(",").map((name) => name.trim());
  return named.includes("host-d1-write") ? (bindings.HOST_DB ?? null) : null;
}

export function hostD1Rows(bindings: Pick<WorkerBindings, "DB"> & HostD1ModeBindings): D1Database {
  return hostD1WriteTruth(bindings) ?? hostD1(bindings);
}

interface SampledMain {
  readonly split: D1Database;
  readonly sample: string | undefined;
  readonly database: D1Database;
}

const sampledMains = new WeakMap<D1Database, SampledMain>();

export function hostD1Main(bindings: Pick<WorkerBindings, "DB"> & HostD1ModeBindings): D1Database {
  const split = bindings.HOST_DB;
  const mode = hostD1Mode(bindings);
  if ((mode !== "compare" && mode !== "read") || !split) return bindings.DB;
  const sample = bindings.HOST_D1_COMPARE_SAMPLE;
  const known = sampledMains.get(bindings.DB);
  if (known && known.split === split && known.sample === sample) return known.database;
  const database = d1SplitMain(HOST_D1.prefix, hostD1QueryTables, mode, bindings.DB, split, sample);
  sampledMains.set(bindings.DB, { split, sample, database });
  return database;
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
