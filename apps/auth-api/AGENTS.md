# `apps/auth-api`

The Cloudflare Worker behind accounts, avatars, host configuration, memberships, invitations and
logical sessions. It never holds chats, files or commands.

## Mobile development over LAN

`dev-network-access.ts` restricts which routes a phone can reach through the Vite dev server.
When wiring mobile account features, check this allowlist as well as the API handler. Profile,
avatar reads/writes and account-session list/revocation must be reachable; their handlers still
enforce authentication. Keep desktop-only sign-in/ticket routes blocked and extend
`test/dev-network-access.test.ts` with both allowed paths and nearby paths that must stay denied.

## D1 migrations run before the Worker that needs them

`migrations/` is a second, unrelated database to the user's SQLite in `src/backend`. CI applies
these migrations **before** deploying the new Worker, so for the length of that gap the old Worker
is running against the new schema. Every migration must be backward compatible with it: adding a
`NOT NULL` column without a default, renaming one, or dropping one the deployed Worker still reads
takes production down between the two steps.

One that cannot be backward compatible needs a test proving the old Worker tolerates the new schema,
or a two-step release — expand the schema, deploy the Worker that uses it, then contract in a later
change.

This is a different rule from the one in `src/backend/AGENTS.md`. There, migrations are irreversible
because they run on the user's own machine with no backup; here they are reversible but *raced*.

## Worker runtime callbacks

Wrap global `fetch` when storing it in a service or dependency object:
`(input, init) => fetch(input, init)`. Passing the bare function and later calling
`dependencies.fetch(...)` changes its receiver and throws `Illegal invocation` in workerd,
even when Node tests pass. The remote account-event outbox covers this receiver constraint;
keep profile and session notifications on the signed Signal path without polling.

Profile writes await only the durable outbox insert. Schedule Signal delivery with Worker
`waitUntil`, and bound each webhook request with a timeout so a slow Signal cannot turn a
successful profile save into a client timeout. Failed delivery stays in the existing retry outbox.

## Durable Objects

These rules apply to each change to a Durable Object (`AccountLive`, `HostState`, and new objects)
and to its clients. Decided by the developer on 2026-11-29.

- **Rows written.** Write as few SQLite rows as possible. Do not write on a ping, a pong, a
  reconnect, a token refresh or a read. Write a `last_seen` value at most once in 24 h. Add an
  index only when a query needs it.
- **Write budget tests.** A change to a handler of an object needs an E2E check of the exact rows
  that each frequent action writes: 0 for a connect or a reconnect, 0 or 1 for a presence change.
  `MeasuredAccountLive` in `scripts/account-live-worker.ts` shows how to count them. A lazy
  `CREATE TABLE` counts as 2 rows.
- **Retries.** Each retry, on a client or in the Worker, uses exponential backoff with jitter and a
  maximum number of tries.
- **Concurrency.** Do not `await` while you change state. Run the SQL synchronously before a
  `fetch` or a call to another object. After an `await`, read the state again.
- **Messages between objects.** Each message has an idempotency key or a version that only
  increases. Do not send critical state without a retry: use Queues, or an outbox table with an
  Alarm. A notification that D1 or a later check can repair is not critical state; write the
  reason in `docs/architecture/`.
- **Hibernation.** Use `acceptWebSocket`, the WebSocket handlers and `setWebSocketAutoResponse`
  for ping and pong. Do not use `setInterval`. Keep each `serializeAttachment` value under 1 KB.
  Keep the socket code apart from the business logic: a deploy of the objects Worker closes all
  sockets.
- **Limits.** Send at most 6 outgoing requests at the same time; put push notifications in batches.
  Bind at most 100 parameters in one query. Delete old rows with an Alarm, and keep each object
  under a few hundred KB.
- **Schema.** Make each schema change lazy, idempotent and additive: `CREATE TABLE IF NOT EXISTS`,
  and `PRAGMA user_version` in `blockConcurrencyWhile`.
- **Data.** An object keeps only control-plane state: no chats, files or commands.

### Objects Worker

`AccountLive`, `HostState`, `ApnsProviderToken`, `TruthCounterSink` and `HostCopySink` run in a separate small Worker,
`<main Worker name>-objects` (`openbot-auth-api-objects`, `openbot-auth-api-test-objects`). Its
entry is `src/objects-entry.ts`. `scripts/auth-api-objects-worker.ts` makes its config from the
built main config, and the main Worker binds the objects with `script_name`. Measured on
2026-12-03: an object in the 51 MB main Worker started in 1-2 s; in the 1 MB objects Worker it
starts in about 50 ms. A deploy of the main Worker does not close the live sockets.

- **Deploy order.** The objects Worker deploys first, then the main Worker. CI ("Deploy objects
  Worker") and `scripts/deploy-auth-api.ts` both do this.
- **Size.** The objects bundle must stay under 3 MB. Do not import the translation catalogs or
  other large packages into object code.
- **Secrets.** The objects Worker gets only the secrets that the objects read
  (`objectSecrets` in `scripts/auth-api-objects-worker.ts`). A new secret that object code reads
  must go into that list.
- **A new class.** Add it to `OBJECT_CLASSES` and to `src/objects-entry.ts`, and add a
  `new_sqlite_classes` migration with a new tag in `objectsWorkerConfig`. Do not add it to the migrations in
  `wrangler.jsonc`.
- **Migrations.** The first objects deploy moved the 3 classes and their data from the main Worker
  (`transferred_classes`, tag `objects-transfer-v1`). Do not remove or change the old migrations in
  `wrangler.jsonc`: the main Worker keeps its migration tag, so a main deploy applies none.
- **Rollback.** Roll back the main Worker with `wrangler rollback <version>`: an older version
  reaches the objects in the objects Worker. Tested on the test Worker on 2026-12-03. Do not merge a
  revert of the split, and do not deploy a branch from before it: that build binds the classes in
  the main Worker, where they are no longer. A move back to the main Worker needs a new
  `transferred_classes` migration in `wrangler.jsonc`. Do it only in an emergency: wrangler applies
  all migrations again when the deployed tag is not in the config, so each older config then fails.

## Production limits and diagnosis

- **Worker size.** Keep the main Worker modules at or under 57,000,000 bytes. Above about 60 MB, the
  objects failed with `exceededMemory` and the version showed `startup_time_ms` 0.
  `scripts/auth-api-server-size.ts` checks the limit after each build: in `api:build:check` on a pull
  request, in the CI deploy job, and in `scripts/deploy-auth-api.ts`.
- **Deploy and rollback.** CI deploys first and verifies after, and it does not roll back. To roll
  back, read `wrangler deployments list` and run `wrangler rollback <version>` after approval. Each
  later push to `main` deploys again, so merge the fix before that.
- **Vars.** Deploys use `wrangler deploy --keep-vars`, so a var that you remove from `wrangler.jsonc`
  stays on the live Worker. To retire a var, set it to `""` and merge, or remove it in the Worker
  settings.
- **Text bindings.** Cloudflare refuses a deploy with more than 128 text bindings (vars and
  secrets, code 10055). `scripts/auth-api-text-bindings.ts` runs in `api:build:check` and counts the
  production vars plus the live secrets. Before you add a production var, find a var that has the
  same effect when it is unset. A var removed from `wrangler.jsonc` still counts until it is deleted
  from the live Worker. Change `LIVE_SECRET_BINDINGS` when a secret is added or deleted.
- **Logs.** Workers Logs are off (`observability.enabled: false`). Use `wrangler tail` and the GraphQL
  analytics: `workersInvocationsAdaptive` by `httpResponseStatus` and `scriptVersion`,
  `d1AnalyticsAdaptiveGroups` by `databaseRole`, and `d1QueriesAdaptiveGroups` by query. Tail
  samples the requests, so it gives a mix, not a count. Count it in memory and keep no raw lines.
- **Failure lines.** `auth/<16 hex>` in an error answer is a log reference from
  `requestFailureReference()`. `observed-d1.ts` logs `D1 call failed: <class> <operation>
  retry=<outcome>`.
- **D1 capacity.** The primary refuses queries with 7429 (`overloaded`) at about 23,000 queries a
  minute, also with fast queries. A load test on one database stopped at about 395 requests a second.
  The limit is D1 concurrency for each database, not query time or Worker CPU. When 7429 starts,
  look first at a release and a Signal restart in the same minutes.
- **Overload answer.** Keep the overload answer at 500 with `Retry-After` (`withOverloadRetryAfter`).
  A 503 clears the GitHub token cache of the desktop (`src/main/github-bot-tokens.ts`).
- **Fewer queries.** Measure the D1 writes of a client change for each installed client: a client
  that retries must keep its session (`HostConnection.abandon()` in the extension), not end it and
  start a new one. A cache in one isolate gets almost no hits, and `batch()` does not lower the
  query count.
- **Writes.** D1 `meta.changes` counts the rows that triggers change too. Use `RETURNING` to know the
  changed rows. Delete many rows in batches of 1,000 with a pause.
- **Production queries.** Run an ad-hoc query on the production D1 only when it uses an index, with
  no `lower()` join, one query at a time, and print aggregates only.
- **Sessions.** `mobile_auth_sessions.platform` `unknown` is the browser extension.
- **Cache.** The Worker cache key has no host and no scheme, so `canonicalHostRedirect` runs only on a
  cache miss. Do host and scheme redirects for `openbot.run` in zone rules, not in the Worker.
- **Test database.** Keep read replication `auto` on the test D1, as on production. Without it, a
  load test gets 500s at the normal load.
