# Session truth load test

Result of the 10x load test of `SESSION_TRUTH_MODE` `read` on the test account Worker, 2026-12-03.
See [Session truth copy](session-truth.md#read) for the read path. The local 10x step test that runs
after each production switch is in [Scale step load test](scale-step-load-test.md).

## Result

Read mode does not give the account Worker 10x headroom. With a warm session cache it saves no D1
query. With a cold cache it removes about 90 % of the D1 queries of the access-token check, but that
check is a small part of the D1 load. The host list, the ticket checks and the owner transfers stay
on D1.

| Value | `compare` | `read` |
| --- | --- | --- |
| D1 queries per 1k requests, warm cache, production mix | 722.9 | 720.1 |
| D1 queries per 1k `/v1/me`, cold cache (first check of a session) | 1,004 to 1,219 | 106 to 123 |
| Projected D1 queries per minute at 10x (production peak 24k/min) | 240,000 | 175,000 to 239,000 |

D1 refused queries at about 23k/min on 2026-11-27. The projection at 10x is 7 to 10 times that
value in both modes.

## Method

`scripts/session-truth-load-e2e.ts` drives the test Worker `openbot-auth-api-test` (D1
`openbot-auth-test`). It makes synthetic accounts with the prefix `load-<run>-`, then deletes them.

1. It sets `SESSION_TRUTH_MODE` on the test Worker only, first `compare`, then `read`. At the end it
   sets the mode back to the value before the run.
2. Each mode runs the same phases at a fixed rate for each minute. A minute has only one phase, so
   the per-minute GraphQL data (`d1AnalyticsAdaptiveGroups`, `workersInvocationsAdaptive`,
   `durableObjectsInvocationsAdaptiveGroups`) gives the cost of that phase.
3. The mix has the hot production reads. The weights (issue 32, session ticket 30, host list 17,
   `/v1/me` 9, host ticket 4, live 3) come from the D1 query log of 7 hours:

   | Route | Production query |
   | --- | --- |
   | `POST /v1/auth/access-token` (issue) | session read with a session token |
   | `GET /v1/me` | session read with an access token |
   | `GET /v2/remote/hosts/` (host list) | host list, memberships, owner transfers |
   | `POST /v2/remote/sessions/<id>/ticket` (session ticket) | remote session ticket check |
   | `POST /v2/remote/hosts/<id>/ticket` (host ticket) | host truth lookup |
   | `GET /v1/live` (WebSocket, held 2 s) | live object |

4. The warm run ramps the mix from 6k to 48k requests per minute with 300 users.
5. The cold run (`--only-cold`) uses 3,000 users that each call `/v1/me` one time, with a session
   that was last used 2 days ago. This is the first check of a session in an isolate.
6. The report goes to `.openbot-build/session-truth-load/report.json`.

Commands:

```sh
cd apps/auth-api
bunx dotenvx run -q -f .env.production -fk <main checkout>/.env.keys -- \
  bun ../../scripts/session-truth-load-e2e.ts run
bunx dotenvx run -q -f .env.production -fk <main checkout>/.env.keys -- \
  bun ../../scripts/session-truth-load-e2e.ts run --only-cold --cold=3000
bunx dotenvx run -q -f .env.production -fk <main checkout>/.env.keys -- \
  bun ../../scripts/session-truth-load-e2e.ts cleanup
```

The name is not `signal-load-e2e.ts`, because the test does not use Signal. It loads the account
Worker and its D1.

## Warm cache

Run `04c324c2`: 280,922 requests in 33 minutes, 300 users, 60 hosts.

D1 queries per 1k requests of each route:

| Route | `compare` | `read` |
| --- | --- | --- |
| issue | 3 | 11 |
| `/v1/me` | 61.9 | 34.7 |
| host list | 2,016.8 | 2,023.9 |
| session ticket | 1,005 | 1,002.3 |
| host ticket | 1,001.7 | 1,013.9 |
| live | 1.7 | 533.8 |

The session cache answers most access-token checks, so read mode has little to remove. In read
mode, the live route is higher because each first read of an object with no copy starts a repair
sync (`read.fallback.unsynced` 116, `read.valid` 76).

Client p50/p99 in ms at 48k requests per minute:

| Route | `compare` | `read` |
| --- | --- | --- |
| issue | 44 / 605 | 44 / 517 |
| `/v1/me` | 45 / 606 | 43 / 566 |
| host ticket | 78 / 596 | 77 / 555 |
| session ticket | 120 / 1,016 | 165 / 1,677 |
| host list | 128 / 1,126 | 176 / 1,800 |
| live | 157 / 1,890 | 156 / 674 |

At 24k per minute, the two modes are almost equal (p50 issue 45, `/v1/me` 42 to 44, session ticket
77 to 78, host list 82 to 84).

Errors: 0 in all steps up to 24k per minute. At 48k per minute, `compare` had 0.04 % (19 HTTP 500)
and `read` had 0.71 % (332 HTTP 500). All of them were on the session ticket and the host list,
which read only D1, so the cause is D1 load and not the read path. D1 reached about 33.5k queries
per minute in that step.

Durable Object requests: about 62 per 1k mix requests in both modes.

The highest rate was 47,040 Worker requests per minute. The limit was the client: its cap of 800
open requests skipped about 1,100 requests. Cloudflare did not block a request.

## Cold cache

Two runs with 3,000 new users for each mode: `65e3e6bf` (about 19k requests, values from GraphQL
only, because the report step failed) and `6ec37da4` (11,996 requests, full report). Each user
calls the route one time in one minute (3,000 per minute).

| Value | `compare` | `read` |
| --- | --- | --- |
| D1 queries per 1k `/v1/me` | 1,219 / 1,004 | 123 / 106.4 |
| Durable Object requests per 1k `/v1/me` | 99 / 80.5 | 980 / 997.7 |
| Client p50 / p99 of `/v1/me` in ms (`6ec37da4`) | 74 / 2,301 | 91 / 3,704 |
| Worker wall time p50 / p99 of `/v1/me` in ms (`65e3e6bf`) | 41 / 197 | 60 / 414 |
| D1 queries per 1k issue (first use of the day) | ~5,540 / 5,577 | ~5,540 / 5,520 |

Read mode removes about 90 % of the D1 queries of a cold access-token check. It adds one object
call for each check, about 17 ms to the p50, and a longer p99 when the object of the user is not in
memory.

In `6ec37da4`, the `compare` issue phase got 533 HTTP 500 (17.8 %), with `sync.failed.d1` 37 and
`sync.queued` 49. The 533 users got no access token, so their `/v1/me` got 401. The `read` issue
phase had 0 errors, and both modes use the same issue path. The cause is not confirmed; the
counters show D1 failures. In `65e3e6bf`, the issue phases had no such errors.

## 10x projection

The production peak is 24k D1 queries per minute, so 10x is 240k per minute in `compare`.

- Warm cache: read mode changes the D1 queries per 1k by −0.4 %, so 239k per minute.
- Cold cache, best case: the session reads with `users` and `auth_sessions` are 1.1M of the 3.64M
  queries of the 6 hot queries (30 %). If all of them were access-token checks with a cold cache,
  read mode would remove 90 % of them: 240k × (1 − 0.30 × 0.9) = 175k per minute.

The real value is between the two. Only the access-token check reads the object. The token check of
the issue route, the session ticket and the other session reads stay on D1.

## Limits

- One client on one Mac and one IP. The test Worker gets all requests in one colo, so the session
  cache is warmer than in production.
- The test D1 is small. Production D1 has more rows and slower queries.
- `HOST_STATE_MODE` and `HOST_TRUTH_MODE` are `off` on the test Worker, so the host routes read D1
  only.
- The test crons are the same as in production: `*/5 * * * *` and `*/1 * * * *`. Before
  2026-12-05 the test cron was `* * * * *`, and `worker-handler.ts` runs the session truth change
  follow, the outbox and the sweep only for `*/1 * * * *` (`SIGNAL_ENTRY_CRON`). So runs before
  that date had an empty `session_truth_progress`, and in a read-mode run the script read each
  deleted session one time, so that the repair sync deleted the copy.
- The object copies of up to 300 synthetic users of the first warm run stay in the test objects
  Worker. In `6ec37da4`, 20 of the deleted-session reads got HTTP 500, and 533 users had no access
  token, so their copies can also stay. They hold no real user data.
- The cron jobs of the test Worker make about 45 D1 queries per minute. This is in each per-minute
  value.
- The Worker wall time of the analytics includes the `waitUntil` work.
