# Scale step load test

The 10x step test of the account Worker (F1 of the 100x plan). Run it after each production switch
of a mode var. It runs the account Worker on this computer only: local workerd, local D1 and local
Durable Objects. It does not deploy, call or change a Cloudflare Worker or a remote D1.

## Commands

```sh
node_modules/.bin/tsx apps/auth-api/scripts/scale-step-load-e2e.ts run
node_modules/.bin/tsx apps/auth-api/scripts/scale-step-load-e2e.ts run --set SESSION_TRUTH_SOURCE=object --set HOST_TRUTH_SOURCE=object
node_modules/.bin/tsx apps/auth-api/scripts/scale-step-load-e2e.ts run --steps=10,20,40 --step-seconds=15 --users=200
node_modules/.bin/tsx apps/auth-api/scripts/scale-step-load-e2e.ts run --replica-primary-share=0.13
node_modules/.bin/tsx apps/auth-api/scripts/scale-step-load-e2e.ts cleanup
```

Use Node through `tsx`, not Bun. Under Bun, Wrangler cannot send requests to the local Worker and
every request gets 503. Plain `node` cannot load the shared module `scale-step-stack.ts`.

[Truth switch add-backs](truth-switch-add-backs.md) uses the same local stack to measure the D1
queries that the truth switches add.

| Option | Default | Meaning |
| --- | --- | --- |
| `--set KEY=VALUE` | none | Changes one var of the `candidate` profile. Repeat it for more vars. |
| `--steps=<rps,...>` | `10,20,40` | Request rate of each step. |
| `--step-seconds=<n>` | `15` | Length of each step. |
| `--users=<n>` | `200` | Synthetic users. Hosts are users / 5; each user has up to 3 memberships. |
| `--replica-primary-share=<0..1>` | `0.13` | Part of the `replica` reads that the primary serves in production. See [Replica share](#replica-share). |

The report is `.openbot-build/scale-step-load/report.json`. The exit code is 1 when a projection
criterion fails, or when the `peak` run or the `candidate` run has an error response or a Worker
error log: then the counts are not valid.

## Method

1. **Profiles.** Both profiles start from the top-level `vars` of `apps/auth-api/wrangler.jsonc`.
   - The `peak` profile replaces the mode vars with `PEAK_VARS` in the script: the values that
     production had at the 2026-12-11 peak (13:50-14:50Z, Worker version `8c20d52e`). The remainder
     comes from this profile.
   - The `candidate` profile is the current `vars` plus each `--set` value. So a production switch
     that is in `wrangler.jsonc` lowers the projection.
   - When the two profiles have the same vars, the script runs one profile only.

   Each var that holds a URL, and each `*_HOST` and `*_DOMAIN` var, points to `scale-step.invalid`.
   The required secrets (ticket keys, `SITE_REPORT_HASH_SECRET`, `EMAIL_SMTP_PASSWORD`,
   `SKILLS_ADMIN_TOKEN`, `REMOTE_AUTH_WEBHOOK_SECRET`) are random values of the run. The report
   does not contain them. `STRIPE_SECRET_KEY` is `sk_test_scale_step`, so the billing service
   starts. The script runs the `peak` profile first and then the `candidate` profile, each on a new
   local state.
2. **Probe Worker.** `apps/auth-api/scripts/scale-step-worker.ts` is a test entry point. It does not
   change the Worker code. It wraps the `DB` and `BILLING_DB` bindings and the four Durable Object
   namespaces, and gives the wrapped env to the routes through `withEnv`. It counts each D1 query by
   route, database, session and read or write, and each Durable Object call by route and method. The
   Durable Object classes get the wrapped bindings too, so a D1 query inside an object is counted
   with `origin: "object"`. The probe blocks all outbound `fetch` and counts it, and counts each
   Worker error log.
3. **Seed.** Both migration folders are applied to a new local state. The seed has synthetic users,
   sessions, hosts, memberships and remote sessions with the prefix `scale-<run>-`. The script gets
   an access token for each user. Then it sends `GET /v1/me`, `GET /v2/remote/hosts/`,
   `GET /v1/me/credits` and one session ticket once for each user, and one host ticket once for each
   host. So the session truth objects, the `HostState` copies and the welcome credit grant of each
   user are done before the steps, as in production. Then the script waits until the counts stop
   changing. Each step resets the counters first.
4. **Ramp.** Each step sends requests at a fixed rate, open loop. Each request picks a route from the
   weights below. After each step, the script waits until the counts stop changing, then takes them.
5. **Cleanup.** At the end the script stops the local Worker and deletes
   `.openbot-build/scale-step-load/work`. The `cleanup` command deletes it after a failed run.

### Route weights

The weights are the request shares of the production tail sample of 2026-12-03 (10,355 events). The
production rate of each route is this share of the 2026-12-11 peak (17,760 req/min). The D1-log weights of the [session truth load test](session-truth-load-test.md) are for reference only.
The eight routes are 43.5 % of the production requests. The table is `WEIGHTS` in the script.

| Route | Request | Tail events | Share | Production req/min at peak | D1-log weight |
| --- | --- | ---: | ---: | ---: | ---: |
| issue | `POST /v1/auth/access-token` | 1,353 | 13.1 % | 2,321 | 32 |
| sessionTicket | `POST /v2/remote/sessions/<id>/ticket` | 1,332 | 12.9 % | 2,285 | 30 |
| hosts | `GET /v2/remote/hosts/` | 845 | 8.2 % | 1,449 | 17 |
| credits | `GET /v1/me/credits` | 300 | 2.9 % | 515 | none |
| live | `GET /v1/live` (WebSocket, held 2 s) | 293 | 2.8 % | 503 | 3 |
| hostTicket | `POST /v2/remote/hosts/<id>/ticket` | 200 | 1.9 % | 343 | 4 |
| me | `GET /v1/me` | 171 | 1.7 % | 293 | 9 |
| creditsActivity | `GET /v1/me/credits/activity` | 8 | 0.1 % | 14 | none |

### Roles

| Role | D1 queries |
| --- | --- |
| primary | all writes, reads on the binding without a session, reads in a `first-primary` session |
| replica | reads in a `first-unconstrained` session (also the default of a GET without a bookmark) |
| bookmark | reads in a session that starts from a bookmark (counted in "all roles", shown apart) |

### Replica share

The roles above are the session labels that the code asks for. Production D1 counts a query by the
instance that served it. In the per-query data of the 2026-12-11 peak hour
(`d1QueriesAdaptiveGroups` by query and role), about 13 % of the reads of the query texts that ran
on both roles ran on the primary (2,053 of 16,074 q/min). In the 2026-12-02 production role data,
the share was about 40 %. Local D1 has no replica and marks each query as
served by the primary (`served_by_primary: true`), so the probe cannot read the instance.

The primary criteria count each `replica` read as `DEFAULT_REPLICA_PRIMARY_SHARE` (0.13, or
`--replica-primary-share`) of a primary query: `primary + share × replica`. The `peak` profile and
the `candidate` profile use the same share, so the remainder gets smaller by the share of the peak
replica reads. The report also gives the primary values with share 0 (session label only) in
`sessionLabelCriteria`. They do not gate.

So a candidate that moves a primary read into a `first-unconstrained` session saves 0.87 of a
primary query, not 1. A candidate that removes a replica read saves 0.13 of a primary query.
Bookmark reads keep their own role: the share is not applied to them.

The runs of 2026-12-05 and earlier used the share 0.4 with the 2026-12-02 baseline. Use the share
of the same day as the baseline: the remainder subtracts the covered `peak` value from the measured
primary, and a share that is too high makes the remainder too small.

### Projection

The production weekday peak is 17,760 req/min, 4,039 main-D1 primary q/min and 19,372 main-D1 q/min
for all roles (4,039 primary and 15,333 replica). Source: Cloudflare GraphQL analytics
(`workersInvocationsAdaptive` and `d1QueriesAdaptiveGroups`) for 2026-12-11 13:50-14:50Z. The
Worker version `8c20d52e` (`79c9f123fb`) served this hour until 14:47Z, then `4f6275e3`
(`33e8365284`). Both have the same mode vars, and neither has #28869. From 14:35Z the
request rate was higher (up to 21,400 req/min). The peak of 2026-12-03 was 13,200 req/min, 14,350
primary q/min and 23,200 q/min for all roles.

1. Production rate of route r: `17,760 × tail events(r) / 10,355` per minute.
2. Covered q/min: the sum over the routes of `rate(r) × queries per request(r)`, plus the D1 queries
   with no route (inside objects) spread over the covered requests. For the primary values, the
   queries of a request are `primary + share × replica`.
3. Remainder: the production peak minus the covered q/min of the `peak` profile. It holds the
   routes that the mix does not send, the crons and the queues.
4. Projected q/min at 10x: `10 × (covered q/min of the candidate + remainder)`.
5. The billing D1 has no known production peak, so its remainder is 0.

When the `candidate` vars are the same as `PEAK_VARS`, the projection is `10 × peak` by
construction. A candidate passes only when it removes enough queries from the covered routes.

### Criteria

| Criterion | Limit | Kind |
| --- | ---: | --- |
| Main D1 primary q/min at 10x, with the replica share | < 11,500 (50 % of plateau) | pass or fail |
| Main D1 primary q/min at 10x, session label only | < 11,500 | info only |
| Main D1 all roles q/min at 10x | < 22,000 (50 % of plateau) | pass or fail |
| Billing D1 primary q/min at 10x, with the replica share | < 11,500 | pass or fail |
| Billing D1 primary q/min at 10x, session label only | < 11,500 | info only |
| Billing D1 all roles q/min at 10x | < 22,000 | pass or fail |
| Local p99 | < 1 s | regression signal only |
| Local `overloaded` responses | 0 | regression signal only |
| Error responses, each run | 0 | pass or fail: the counts are valid |
| Worker error logs, each run | 0 | pass or fail: the counts are valid |

## Result

### Run with the 2026-12-11 baseline

Local run of 2026-12-12 on `main` at `75886bf4c8` with this change, steps 10, 20 and 40 rps of 15 s,
200 users, `--replica-primary-share=0.13`, 1,050 requests for each profile, 0 error responses and 0
Worker error logs in each run. Run A: the `candidate` profile is the `wrangler.jsonc` vars of that
day (`MEMBERSHIP_TRUTH_MODE` `compare`, `BILLING_OBJECT_MODE` `compare`). Run B: run A plus
`HOST_TRUTH_MODE`, `TICKET_TRUTH_MODE` and `MEMBERSHIP_TRUTH_MODE` `read`, `HOST_TRUTH_SOURCE` and
`SESSION_TRUTH_SOURCE` `object`, `ACTIVITY_TRUTH_MODE` `object` and all 10 `TRUTH_ADD_BACK_CUTS`.

| Value | Run | Covered q/min (`peak`) | Covered q/min (`candidate`) | Remainder q/min | Projected q/min at 10x | Limit | Result |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- |
| Main D1 primary, share 0.13 | A | 719 | 709 | 3,320 | 40,289 | 11,500 | fail |
| Main D1 primary, share 0.13 | B | 730 | 426 | 3,309 | 37,351 | 11,500 | fail |
| Main D1 primary, session label only | A | 53 | 38 | 3,986 | 40,232 | 11,500 | fail (info) |
| Main D1 primary, session label only | B | 45 | 8 | 3,994 | 40,021 | 11,500 | fail (info) |
| Main D1 all roles | A | 5,179 | 5,209 | 14,193 | 194,015 | 22,000 | fail |
| Main D1 all roles | B | 5,320 | 3,229 | 14,052 | 172,814 | 22,000 | fail |
| Billing D1 primary, share 0.13 | A | 114 | 184 | 0 | 1,843 | 11,500 | pass |
| Billing D1 primary, share 0.13 | B | 120 | 156 | 0 | 1,562 | 11,500 | pass |

Main D1 primary queries for each 1k requests (session label), `candidate` profile:

| Route | Run A | Run B |
| --- | ---: | ---: |
| issue | 0 | 0 |
| sessionTicket | 9.7 | 0 |
| hosts | 4.8 | 0 |
| credits | 0 | 0 |
| live | 0 | 16.1 |
| hostTicket | 24.4 | 0 |
| me | 0 | 0 |
| creditsActivity | 0 | 0 |

The covered routes send only about 18 % of the measured main-D1 primary queries (719 of 4,039 q/min
with share 0.13). So the projection at 10x is almost 10 × the remainder. Run B removes about 280
covered primary q/min and 2,000 covered q/min for all roles, but adds 4,455 Durable Object calls a
minute (6,941 against 2,486). With 0 queries on all eight routes, the remainder at 10x is about
33,000 primary q/min, 2.9 times the limit. The crons, queues and the routes outside the mix must
change before a candidate can pass.

With share 0.4, the remainder is about 1,900 q/min and the projection at 10x is 40,394 (run A) and
31,805 (run B) primary q/min.

In run B, `sessionTicket` makes no D1 query, and `hostTicket` makes 1 replica read of `remote_hosts`
for each request.

#### Before the warm-up

The first run of the 2026-12-11 baseline did not warm the `credits` route or the tickets. The
`credits` route then gave about 3.5 primary and 5.6 replica queries for each request: the welcome
grant of each synthetic user (`credit_grants`, `credit_ledger` and `credit_welcome_inboxes` writes)
at the first request. These tables are not in the production query list of the peak hour. In run B,
the first ticket of each host ran `HostState.syncTruth` (29, 5 and 0 primary queries in the three
steps). With share 0.4, that run gave 40,056 (run A) and 45,264 (run B) primary q/min at 10x and a
remainder of 0, because the covered `peak` value (4,277) was more than the measured primary.

### Run with the replica share

Local run of 2026-12-05 on `main` at `096fea51fa` with this change, default options (steps 10, 20
and 40 rps of 15 s, 200 users, share 0.4), 1,050 requests for each profile, 0 error responses, 0
Worker error logs. The `candidate` profile is the `wrangler.jsonc` vars of that day:
`SESSION_TRUTH_MODE` `read`, `TICKET_TRUTH_MODE` `compare`, `TRUTH_COUNTER_SINK` `object`,
`HOST_TRUTH_SAMPLE` `100`, `SESSION_DIRECTORY_FILL` `on`.

| Value | Covered q/min (`peak`) | Covered q/min (`candidate`) | Remainder q/min | Projected q/min at 10x | Limit | Result |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Main D1 primary, share 0.4 | 3,429 | 3,284 | 10,921 | 142,048 | 11,500 | fail |
| Main D1 primary, session label only | 1,443 | 1,301 | 12,907 | 142,076 | 11,500 | fail (info) |
| Main D1 all roles | 6,576 | 6,400 | 16,624 | 230,235 | 22,000 | fail |
| Billing D1 primary, share 0.4 | 279 | 304 | 0 | 3,039 | 11,500 | pass |
| Billing D1 primary, session label only | 279 | 304 | 0 | 3,039 | 11,500 | pass (info) |

With the share, the covered routes make about 24 % of the main-D1 primary queries at peak (3,429 of
14,350), not 10 %. The `sessionTicket`, `hosts` and `credits` routes have 1,000, 1,000 and 5,657
replica reads per 1k requests. The two primary values differ by `10 × 0.4 × (candidate replica −
peak replica)`. In this run the `candidate` has about 7 fewer replica q/min, so they are almost the same.
With 0 queries on all eight routes, the remainder at 10x is 109,210 primary q/min, 9.5 times the
limit.

### Run of #24305

Local run of 2026-12-05 on the branch of #24305, steps 10, 20 and 40 rps of 15 s, 200 users, 1,050
requests for each profile, 0 error responses, 0 Worker error logs. The `candidate` profile is the
`wrangler.jsonc` vars of that day: `SESSION_TRUTH_MODE` `read`, `TICKET_TRUTH_MODE` `compare`,
`TRUTH_COUNTER_SINK` `object`, `HOST_TRUTH_SAMPLE` `100`.

### Queries per 1k requests, `peak` profile

| Route | Requests | Main primary | Main replica | Main bookmark | Billing primary | DO calls |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| issue | 326 | 0 | 0 | 3.1 | 0 | 0 |
| sessionTicket | 296 | 0 | 1,000 | 0 | 0 | 0 |
| hosts | 184 | 0 | 1,000 | 0 | 0 | 3,000 |
| credits | 71 | 3,154.9 | 5,577.5 | 0 | 704.2 | 788.7 |
| live | 78 | 0 | 0 | 0 | 0 | 1,000 |
| hostTicket | 52 | 538.5 | 0 | 538.5 | 0 | 3,076.9 |
| me | 43 | 0 | 0 | 0 | 0 | 0 |
| creditsActivity | 0 | 0 | 0 | 0 | 0 | 0 |

### Queries per 1k requests, `candidate` profile

| Route | Requests | Main primary | Main replica | Main bookmark | Billing primary | DO calls |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| issue | 318 | 0 | 0 | 0 | 0 | 0 |
| sessionTicket | 299 | 6.7 | 1,000 | 0 | 0 | 20.1 |
| hosts | 198 | 0 | 1,000 | 0 | 0 | 3,000 |
| credits | 69 | 3,594.2 | 5,797.1 | 0 | 550.7 | 898.6 |
| live | 83 | 0 | 0 | 0 | 0 | 1,000 |
| hostTicket | 51 | 0 | 0 | 549 | 0 | 1,549 |
| me | 31 | 0 | 0 | 32.3 | 0 | 0 |
| creditsActivity | 1 | 0 | 2,000 | 0 | 1,000 | 0 |

No billing replica reads (`BILLING_D1_REPLICA_READS` is `off`). No D1 query ran inside a Durable
Object (the probe saw 389 object instances in the `candidate` run). The `credits` route tried
138 Stripe calls in the `candidate` run; the probe blocked them.

Without the warm-up, each first read of a user in `read` mode repairs the session truth object from
the main-D1 primary. An earlier run without it showed 2 to 9 times more primary queries on `hosts`,
`live` and `me` for the `candidate` profile.

### Projection at 10x

| Value | Covered q/min (`peak`) | Covered q/min (`candidate`) | Remainder q/min | Projected q/min at 10x | Limit | Result |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Main D1 primary | 1,344 | 1,386 | 13,006 | 143,921 | 11,500 | fail |
| Main D1 all roles | 6,394 | 6,545 | 16,806 | 233,509 | 22,000 | fail |
| Billing D1 primary | 269 | 221 | 0 | 2,208 | 11,500 | pass |
| Billing D1 all roles | 269 | 221 | 0 | 2,208 | 22,000 | pass |
| DO calls | not used | 4,378 | not known | 43,776 | none | info |

| Local signal | Value | Limit | Result |
| --- | ---: | ---: | --- |
| p50 / p99 at 10, 20, 40 rps (`candidate`) | 7 / 17, 6 / 19, 5 / 16 ms | p99 < 1,000 ms | pass |
| `overloaded` responses | 0 | 0 | pass |
| Error responses, each run | 0 | 0 | pass |
| Worker error logs, each run | 0 | 0 | pass |

The main-D1 criteria fail. The switches of 2026-12-03 to 2026-12-05 do not change the covered
primary queries much (1,344 and 1,386 q/min). The covered routes make only about 9 % of the main-D1
primary queries at peak. Even with 0 queries on all eight routes, the remainder at 10x is
130,060 primary q/min, 11.3 times the limit. The crons, queues and the routes outside the mix must also
change before a candidate can pass.

## Limits

- Real D1 latency, `overloaded` errors, replica lag and placement are not measured. Local D1 is
  SQLite in workerd.
- Local p50 and p99 are a regression signal only, not production latency.
- One isolate serves all requests. Per-isolate caches stay warm, so a cached route (for example
  `issue`, which makes 0 queries here and has D1-log weight 32 in production) costs less than in
  production. The projection is a low estimate for these routes.
- Crons and queues do not run. Their queries are in the remainder.
- The load clients send no D1 bookmark header.
- The probe counts a query by the session that the code asks for. The [replica share](#replica-share)
  corrects the primary criteria with one fixed share for all routes. Not confirmed: the share of 0.13
  comes from the 2026-12-11 peak hour only, and the real share can change with the
  load, the region of the client and replica lag. The per-route tables show the session labels.
- Synthetic billing users have no Stripe customer. Their credit rows come from the welcome grant in
  the warm-up.
- The remainder comes from the 2026-12-11 production peak. `WEIGHTS` and `TAIL_EVENTS` are still
  from the tail sample of 2026-12-03, so the route shares are not of the same hour. When you measure
  a new peak, update `WEIGHTS`, `TAIL_EVENTS`, `PRODUCTION_PEAK` and `PEAK_VARS` in the script
  together.
- The probe runs the code of the branch. The production code of the peak hour can be different: for
  example, #28869 changes the compare reads of `TICKET_TRUTH_MODE` `compare`, and production got it
  after the peak hour. A lower covered `peak` value gives a higher remainder.
