# Gate A — SQLite schema — `src/backend/migrations/`

Triggered by a change to `src/backend/migrations/`, `src/backend/openbot-database-schema.ts`,
`src/backend/openbot-database-schema-history.json`, `src/backend/database/`, or to one of the files
that enforce this gate: `scripts/check-frozen-migrations.ts`, `scripts/frozen-migrations.ts` and the
`check:migrations` step in `.github/workflows/ci.yml`.

Each migration is one frozen file `src/backend/migrations/<4-digit version>-<name>.ts`.
`migrations/registry.ts` lists them in order, and `openbot-database-schema.ts` imports `MIGRATIONS`
from it. [src/backend/AGENTS.md](../../../../src/backend/AGENTS.md#frozen-migrations) has the rules.

## The mechanical half: `check:migrations`

```bash
bun run check:migrations -- --tag <tag>
```

It compares the folder with the release tag and stops on each of these:

- a file that the tag has and that changed, moved or went away (`registry.ts` and `migration.ts`
  are the only exceptions; `runtime-values.ts` and the helpers in a migration file are frozen);
- a new migration with a version at or below the newest released version, a gap or a repeated
  version, or a file name and `version`/`name` fields that do not agree;
- an import other than `node:*`, `@openbot/logging`, `./runtime-values`, an earlier migration, or
  `import type` from `./migration`.

A green result prints `Migrations are frozen: <tag>, <n> released files unchanged.`. Make sure
that `<tag>` is the last released tag, and that `<n>` is the number of files in the folder at the
tag (`git ls-tree --name-only <tag> -- src/backend/migrations/ | wc -l`; 69 at v0.84.0). The text
`no frozen files in the tag yet` means that the check compared with a tag from before the frozen
files (v0.72.0 or older).

Because a migration can import only frozen code, a change to live code cannot change a released
migration. You do not have to find the helpers that a migration calls.

**A change to the checker is a change to this gate.** When the range changes
`scripts/frozen-migrations.ts`, `scripts/check-frozen-migrations.ts`, their test, or the CI step,
read each hunk. Make sure that the check still stops on a changed released file: a weakened check
stays green, and after the tag every later audit starts from the weakened version.

## The human half

- **`registry.ts` is not frozen.** Read its hunks. A removed or reordered entry is a migration that
  never runs on a new database, or that runs in the wrong order. `validateMigrationRegistry` throws
  only on a gap.
- **A migration that runs DDL needs its entry in `openbot-database-schema-history.json` in the same
  change.** A new database runs each `MIGRATIONS` entry from the v8 baseline, so there is no second
  schema to update. Older releases built a new database from a separate `LATEST_SCHEMA_SQL`; those
  databases are in `src/backend/released-schemas/releases.json`, and
  `released-schema-upgrade-migration.test.ts` upgrades them.
- **A new migration needs tests.** Data-preservation fixtures for each released source schema, and
  failure, rollback, retry, downgrade, missing-version, foreign-key and integrity coverage, as
  `src/backend/AGENTS.md` says.
- **A migration that deletes or rewrites rows** runs on each installed database, with no backup.
  Read its body for a `DELETE`, a table rebuild or a `VACUUM` (`vacuumAfterCommit`). An empty test
  database does not show the effect.
- Make sure that the downgrade guard still names the new `LATEST_SCHEMA_VERSION`. The test is
  "rejects a database created by a newer application" in `src/backend/openbot-database.test.ts`.

```bash
bun run test:desktop -- src/backend/openbot-database-schema-parity.test.ts
bun run test:desktop -- src/backend/openbot-database.test.ts
```

The parity test makes a new database from an empty file, compares its normalised `sqlite_master`
with the schema that the history records, and checks each recorded entry. If it is green and you
added DDL, make sure that the new file is in `registry.ts`.

**Quote the whole `<rev>:<path>` argument, also when the tag is in a variable.** In zsh,
`$T:src/...` is the `:s` modifier and stops with `bad substitution` before git runs. The command
prints nothing, which looks like a clean result. Write `"${T}:src/..."`.
