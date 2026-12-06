import { Effect, Schema } from "effect";
import { APPS_D1, appsD1QueryTables } from "./apps-d1-tables";
import { tickD1Split } from "./d1-split-copy";
import { type D1SplitMode, d1SplitMain, d1SplitMode, positiveSetting } from "./d1-split-mode";
import { d1SplitReadsDatabase } from "./d1-split-reads";
import { routedD1Split } from "./d1-split-route";
import { d1FailureClass, primaryD1 } from "./observed-d1";
import type { WorkerBindings } from "./types";

export type AppsD1Mode = D1SplitMode;

export type AppsD1ModeBindings = Partial<
  Pick<WorkerBindings, "APPS_DB" | "APPS_D1_MODE" | "APPS_D1_COMPARE_SAMPLE" | "APPS_D1_REPLICA_READS">
>;

export type AppsD1Bindings = Pick<WorkerBindings, "DB"> & AppsD1ModeBindings;

export type AppsD1CopyBindings = AppsD1Bindings & Partial<Pick<WorkerBindings, "APPS_D1_BACKFILL_ROWS">>;

const DEFAULT_BACKFILL_ROWS = 400;
const HOST_CHANGES_PER_RUN = 50;

export class AppsD1Error extends Schema.TaggedError<AppsD1Error>()("AppsD1Error", {
  stage: Schema.String,
  failure: Schema.String,
}) {}

function appsCall<A>(stage: string, operation: () => Promise<A>): Effect.Effect<A, AppsD1Error> {
  return Effect.tryPromise({
    try: operation,
    catch: (error) => new AppsD1Error({ stage, failure: d1FailureClass(error) }),
  });
}

export function appsD1Mode(bindings: AppsD1ModeBindings): AppsD1Mode {
  return d1SplitMode(bindings.APPS_DB, bindings.APPS_D1_MODE);
}

export function appsD1(bindings: AppsD1Bindings): D1Database {
  const mode = appsD1Mode(bindings);
  if (mode === "off" || !bindings.APPS_DB) return bindings.DB;
  const main = d1SplitMain(
    "apps",
    appsD1QueryTables,
    mode,
    bindings.DB,
    bindings.APPS_DB,
    bindings.APPS_D1_COMPARE_SAMPLE,
  );
  return routedD1Split("apps", main, bindings.APPS_DB, mode === "write" ? null : "main");
}

export function appsD1Main(bindings: AppsD1Bindings): D1Database | null {
  return appsD1Mode(bindings) === "off" ? null : bindings.DB;
}

export function appsD1Reads(bindings: AppsD1Bindings): D1Database | null {
  if (appsD1Mode(bindings) !== "read" || !bindings.APPS_DB) return null;
  return d1SplitReadsDatabase(
    APPS_D1,
    bindings.APPS_DB,
    appsD1(bindings),
    bindings.APPS_D1_REPLICA_READS?.trim() === "on",
  );
}

export const tickAppsD1 = Effect.fn("AppsD1.tick")(function* (bindings: AppsD1CopyBindings, now: number) {
  return yield* tickD1Split(
    APPS_D1,
    {
      main: bindings.DB,
      split: bindings.APPS_DB,
      mode: appsD1Mode(bindings),
      backfillRows: positiveSetting(bindings.APPS_D1_BACKFILL_ROWS, DEFAULT_BACKFILL_ROWS),
    },
    now,
  );
});

const CREATOR_PROFILE_SQL = "SELECT id AS user_id, name, avatar_url FROM users WHERE id = ?";

const UPSERT_CREATOR_PROFILE_SQL = `INSERT INTO apps_user_profiles (user_id, name, avatar_url) VALUES (?1, ?2, ?3)
ON CONFLICT (user_id) DO UPDATE SET name = excluded.name, avatar_url = excluded.avatar_url`;

interface CreatorProfileRow {
  user_id: string;
  name: string | null;
  avatar_url: string | null;
}

export const copyAppsCreatorProfile = Effect.fn("AppsD1.copyCreatorProfile")(function* (
  bindings: AppsD1Bindings,
  userId: string,
) {
  const mode = appsD1Mode(bindings);
  if (mode === "write") return yield* copyCreatorProfile(bindings, userId);
  if (mode === "read") yield* copyCreatorProfileWhileAppsTruth(bindings, userId).pipe(Effect.ignore);
});

const copyCreatorProfileWhileAppsTruth = Effect.fn("AppsD1.copyCreatorProfileWhileAppsTruth")(function* (
  bindings: AppsD1Bindings,
  userId: string,
) {
  const split = bindings.APPS_DB;
  if (!split) return;
  const state = yield* appsCall("profile", () =>
    split.prepare("SELECT truth FROM apps_d1_state WHERE id = 1").first<{ truth: string }>(),
  );
  if (state?.truth === "apps") yield* copyCreatorProfile(bindings, userId);
});

const copyCreatorProfile = Effect.fn("AppsD1.copyCreatorProfileRow")(function* (
  bindings: AppsD1Bindings,
  userId: string,
) {
  const split = bindings.APPS_DB;
  if (!split) return;
  const profile = yield* appsCall("profile", () =>
    primaryD1(bindings.DB).prepare(CREATOR_PROFILE_SQL).bind(userId).first<CreatorProfileRow>(),
  );
  if (!profile) return;
  yield* appsCall("profile", () =>
    split.prepare(UPSERT_CREATOR_PROFILE_SQL).bind(profile.user_id, profile.name, profile.avatar_url).run(),
  );
});

interface HostChangeRow {
  change_id: string;
  kind: "transfer" | "remove";
  host_id: string;
  from_user_id: string | null;
  to_user_id: string | null;
  attempts: number;
}

function hostChangeStatements(apps: D1Database, change: HostChangeRow): D1PreparedStatement[] {
  if (change.kind === "remove") {
    return [
      apps
        .prepare("UPDATE hosted_sites SET server_id = NULL WHERE server_id = ? AND user_id = ?")
        .bind(change.host_id, change.from_user_id),
    ];
  }
  return [
    apps
      .prepare("UPDATE server_site_limits SET owner_user_id = ? WHERE server_id = ? AND owner_user_id = ?")
      .bind(change.to_user_id, change.host_id, change.from_user_id),
    apps
      .prepare("UPDATE hosted_sites SET user_id = ? WHERE server_id = ? AND user_id = ?")
      .bind(change.to_user_id, change.host_id, change.from_user_id),
  ];
}

const hostRegisteredAgain = Effect.fn("AppsD1.hostRegisteredAgain")(function* (
  main: D1Database,
  change: HostChangeRow,
) {
  const row = yield* appsCall("host-change-apply", () =>
    main
      .prepare("SELECT 1 FROM remote_hosts WHERE host_id = ? AND owner_user_id = ? AND machine_token_hash IS NOT NULL")
      .bind(change.host_id, change.from_user_id)
      .first(),
  );
  return row !== null;
});

export const applyAppsHostChanges = Effect.fn("AppsD1.applyHostChanges")(function* (bindings: AppsD1Bindings) {
  const main = primaryD1(bindings.DB);
  const changes = yield* appsCall("host-changes", () =>
    main
      .prepare(
        `SELECT change_id, kind, host_id, from_user_id, to_user_id, attempts FROM apps_host_changes
          ORDER BY created_at, change_id LIMIT ?`,
      )
      .bind(HOST_CHANGES_PER_RUN)
      .all<HostChangeRow>(),
  );
  if (changes.results.length === 0) return { applied: 0, pending: false };
  const apps = appsD1(bindings);
  let applied = 0;
  for (const change of changes.results) {
    const claimed = yield* appsCall("host-change-claim", () =>
      main
        .prepare(
          "UPDATE apps_host_changes SET attempts = attempts + 1 WHERE change_id = ? AND attempts = ? RETURNING change_id",
        )
        .bind(change.change_id, change.attempts)
        .all(),
    );
    if (claimed.results.length !== 1) return { applied, pending: true };
    const registeredAgain = change.kind === "remove" && (yield* hostRegisteredAgain(main, change));
    const apply = registeredAgain
      ? Effect.void
      : appsCall("host-change-apply", () => apps.batch(hostChangeStatements(apps, change)));
    const done = yield* apply.pipe(
      Effect.andThen(
        appsCall("host-change-apply", () =>
          main.prepare("DELETE FROM apps_host_changes WHERE change_id = ?").bind(change.change_id).run(),
        ),
      ),
      Effect.as(true),
      Effect.catch(() => Effect.succeed(false)),
    );
    if (!done) return { applied, pending: true };
    applied += 1;
  }
  return { applied, pending: changes.results.length === HOST_CHANGES_PER_RUN };
});
