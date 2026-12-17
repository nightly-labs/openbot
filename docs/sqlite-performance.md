# Measure OpenBot user storage

Run these commands from the repository root with Node 24 and the installed workspace dependencies.
Each command creates a new directory in `.openbot-build/sqlite/` and prints the path to its JSON report.
Each run uses synthetic data. It does not open a user's database or send messages to a provider.

## Trace the statements

```sh
node --require ./scripts/sqlite-profile.ts --import tsx scripts/sqlite-operations-e2e.ts
```

The preload measures the worker connections. The script measures the main connection.
It runs the stores, the Team API sync logic, the query workers, startup, upgrades, and maintenance.
The duplicate agent case causes one intentional constraint error. The script checks rollback.
After it writes the report, the script checks that each application SQL template it prepared
ran at least once. This check covers the templates that the scenarios reached. It cannot detect
a new code path that no scenario calls.

Each entry in `statements` gives the phase, SQL hash, source location, callers, method,
elapsed times in milliseconds, row count, and failure count. The hash identifies the SQL template
without recording SQL text, parameter values, or results. A cached statement keeps its first
preparation location. The callers show where the statement ran.

Preparation and execution have separate entries. Iterator time includes SQLite steps and excludes
work between steps. Each `exec` call has one duration, even if it executes a batch. Trigger work
is part of the parent statement. The worker entries include checkpoints and checks that ran
inside a worker. Fixture entries include synthetic data setup and verification.

## Compare operations

```sh
node --import tsx scripts/sqlite-operations-e2e.ts --benchmark
```

This command disables the trace. Use the same script and Node version on both revisions.
Alternate the revisions on the same host. Compare the median and 95th percentile in `actions`.
Each action has five warm-up calls and 31 timed calls. Each time includes the store call and its
result check. The history test after a write includes the write. Other history reads reuse an
unchanged chat. The data includes 4,096 chat messages, 2,048 routine triggers, and 256 memories.
The last two write tests add 4,096 and then 50,000 total deleted message IDs to the same chat.
The `sizes` field gives database file sizes in bytes after close.

These results measure the storage layer. They do not measure screen rendering, the network,
provider response time, or arbitrary SQL that an agent sends to its separate database.
