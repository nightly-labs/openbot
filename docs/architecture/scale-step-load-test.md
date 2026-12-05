# Scale step load test

The 10x step test of the account Worker (F1 of the 100x plan). Run it after each production switch
of a mode var. It runs the account Worker on this computer only: local workerd, local D1 and local
Durable Objects. It does not deploy, call or change a Cloudflare Worker or a remote D1.

## Commands

```sh
node apps/auth-api/scripts/scale-step-load-e2e.ts run
node apps/auth-api/scripts/scale-step-load-e2e.ts run --set SESSION_TRUTH_SOURCE=object --set HOST_TRUTH_SOURCE=object
node apps/auth-api/scripts/scale-step-load-e2e.ts run --steps=10,20,40 --step-seconds=15 --users=200
node apps/auth-api/scripts/scale-step-load-e2e.ts cleanup
```

Use Node, not Bun. Under Bun, Wrangler cannot send requests to the local Worker and every request
gets 503.

| Option | Default | Meaning |
| --- | --- | --- |
| `--set KEY=VALUE` | none | Changes one var of the `candidate` profile. Repeat it for more vars. |
| `--steps=<rps,...>` | `10,20,40` | Request rate of each step. |
| `--step-seconds=<n>` | `15` | Length of each step. |
| `--users=<n>` | `200` | Synthetic users. Hosts are users / 5; each user has up to 3 memberships. |

The report is `.openbot-build/scale-step-load/report.json`. The exit code is 1 when a projection
criterion fails, or when the `peak` run or the `candidate` run has an error response or a Worker
error log: then the counts are not valid.

## Method

1. **Profiles.** Both profiles start from the top-level `vars` of `apps/auth-api/wrangler.jsonc`.
   - The `peak` profile replaces the mode vars with `PEAK_VARS` in the script: the values that
     production had at the 2026-12-03 peak. The remainder comes from this profile.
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
   an access token for each user. Then it sends `GET /v1/me` and `GET /v2/remote/hosts/` once for each
   user, so the session truth objects are filled as in production, and waits until the counts stop
   changing. Each step resets the counters first.
4. **Ramp.** Each step sends requests at a fixed rate, open loop. Each request picks a route from the
   weights below. After each step, the script waits until the counts stop changing, then takes them.
5. **Cleanup.** At the end the script stops the local Worker and deletes
   `.openbot-build/scale-step-load/work`. The `cleanup` command deletes it after a failed run.

### Route weights

The weights are the request shares of the production tail sample of 2026-12-03 (10,355 events). The
D1-log weights of the [session truth load test](session-truth-load-test.md) are for reference only.
The eight routes are 43.5 % of the production requests. The table is `WEIGHTS` in the script.

| Route | Request | Tail events | Share | Production req/min at peak | D1-log weight |
| --- | --- | ---: | ---: | ---: | ---: |
| issue | `POST /v1/auth/access-token` | 1,353 | 13.1 % | 1,725 | 32 |
| sessionTicket | `POST /v2/remote/sessions/<id>/ticket` | 1,332 | 12.9 % | 1,698 | 30 |
| hosts | `GET /v2/remote/hosts/` | 845 | 8.2 % | 1,077 | 17 |
| credits | `GET /v1/me/credits` | 300 | 2.9 % | 382 | none |
| live | `GET /v1/live` (WebSocket, held 2 s) | 293 | 2.8 % | 374 | 3 |
| hostTicket | `POST /v2/remote/hosts/<id>/ticket` | 200 | 1.9 % | 255 | 4 |
| me | `GET /v1/me` | 171 | 1.7 % | 218 | 9 |
| creditsActivity | `GET /v1/me/credits/activity` | 8 | 0.1 % | 10 | none |

### Roles

| Role | D1 queries |
| --- | --- |
| primary | all writes, reads on the binding without a session, reads in a `first-primary` session |
| replica | reads in a `first-unconstrained` session (also the default of a GET without a bookmark) |
| bookmark | reads in a session that starts from a bookmark (counted in "all roles", shown apart) |

### Projection

The production weekday peak is 13,200 req/min, 14,350 main-D1 primary q/min and 23,200 main-D1 q/min
for all roles.

1. Production rate of route r: `13,200 × tail events(r) / 10,355` per minute.
2. Covered q/min: the sum over the routes of `rate(r) × queries per request(r)`, plus the D1 queries
   with no route (inside objects) spread over the covered requests.
3. Remainder: the production peak minus the covered q/min of the `peak` profile. It holds the
   routes that the mix does not send, the crons and the queues.
4. Projected q/min at 10x: `10 × (covered q/min of the candidate + remainder)`.
5. The billing D1 has no known production peak, so its remainder is 0.

When the `candidate` vars are the same as `PEAK_VARS`, the projection is `10 × peak` by
construction. A candidate passes only when it removes enough queries from the covered routes.

### Criteria

| Criterion | Limit | Kind |
| --- | ---: | --- |
| Main D1 primary q/min at 10x | < 11,500 (50 % of plateau) | pass or fail |
| Main D1 all roles q/min at 10x | < 22,000 (50 % of plateau) | pass or fail |
| Billing D1 primary q/min at 10x | < 11,500 | pass or fail |
| Billing D1 all roles q/min at 10x | < 22,000 | pass or fail |
| Local p99 | < 1 s | regression signal only |
| Local `overloaded` responses | 0 | regression signal only |
| Error responses, each run | 0 | pass or fail: the counts are valid |
| Worker error logs, each run | 0 | pass or fail: the counts are valid |

## Result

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
- The probe counts a query by the session that the code asks for. Production counts a query by the
  D1 instance that served it, and a part of the replica reads runs on the primary there. So the
  per-route primary counts here are a low estimate for replica routes. Not confirmed: the size of
  that part comes from the 2026-12-02 production data only.
- Synthetic billing users have no credit rows and no Stripe customer.
- The remainder comes from the 2026-12-03 production peak. When you measure a new peak, update
  `WEIGHTS`, `TAIL_EVENTS`, `PRODUCTION_PEAK` and `PEAK_VARS` in the script together.
